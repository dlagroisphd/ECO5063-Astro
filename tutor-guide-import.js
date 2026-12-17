import {auth,db,$} from './common.js';
import {beginGuideReader,resetGuideReader,updateGuideReader} from './tutor-guide-reader.js?v=342041';
import {beginReferenceGuides,resetReferenceGuides,updateReferenceGuide} from './tutor-map-reference.js?v=342211';
import {doc,onSnapshot,getDocFromServer,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {parseTutorGuide,validateGuide,GUIDE_SCHEMA,MAX_GUIDE_BYTES} from './tutor-guide-parser.js?v=34201';

const slots=[];
let activeUid=null, generation=0, stops=[], busy=false;
const root=$('tutorGuideSlots'), status=$('tutorGuideStatus');
function element(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function ref(n){return doc(db,'tutorGuides','s'+n);}
function valid(token,uid){return token===generation && activeUid===uid && !!uid && auth.currentUser?.uid===uid && !$('dashboard').hidden;}
function refreshButtons(){for(const s of slots){s.input.disabled=busy||!activeUid;s.button.disabled=busy||!activeUid||!s.ready||!s.input.files.length;}}
function readData(d,n){
 if(!d||d.schemaVersion!==GUIDE_SCHEMA||d.session!==n||typeof d.payload!=='string'||d.payload.length>MAX_GUIDE_BYTES||!Number.isInteger(d.revision)||d.revision<1||typeof d.sourceName!=='string'||typeof d.sourceSha256!=='string'||! /^[a-f0-9]{64}$/.test(d.sourceSha256))throw Error('Format de guide non reconnu.');
 const guide=JSON.parse(d.payload);return {guide,counts:validateGuide(guide,n)};
}
function updateReaders(n,record,problem){updateGuideReader(n,record,problem);updateReferenceGuide(n,record,problem);}
function paint(s,d){
 if(!d){s.info.textContent='Aucun guide importé';s.ready=true;updateReaders(s.n,null,'Aucun guide importé pour cette séance. Utiliser la rubrique d’importation privée.');return;}
 try{
  const {counts,guide}=readData(d,s.n);
  updateReaders(s.n,{guide,revision:d.revision,payload:d.payload,sourceSha256:d.sourceSha256});
  const date=d.uploadedAt?.toDate?.();
  s.info.textContent=counts.questionCount+' réponses · v'+d.revision+(date?' · '+date.toLocaleString('fr-CA',{timeZone:'America/Toronto'}):'')+' — '+d.sourceName;
  s.ready=true;
 }catch(e){s.info.textContent='Guide incompatible : '+e.message;s.ready=true;updateReaders(s.n,null,'Guide incompatible. Vérifier son importation.');}
}
function message(s){status.textContent=s;}
export function stopTutorGuides(){
 resetGuideReader();resetReferenceGuides();generation++;activeUid=null;busy=false;stops.forEach(stop=>stop());stops=[];
 for(const s of slots){s.ready=false;s.input.value='';s.info.textContent='État non vérifié';}
 message('');refreshButtons();
}
export function startTutorGuides(uid){
 stopTutorGuides();$('tutorGuideDetails').open=true;activeUid=uid;beginGuideReader(uid);beginReferenceGuides(uid);const token=generation;
 for(const s of slots){
  stops.push(onSnapshot(ref(s.n),{includeMetadataChanges:true},snap=>{
   if(!valid(token,uid))return;
   if(snap.metadata.fromCache||snap.metadata.hasPendingWrites){s.ready=false;s.info.textContent='Vérification serveur…';updateReaders(s.n,null,'Vérification du guide sur le serveur…');}
   else paint(s,snap.exists()?snap.data():null);
   refreshButtons();
  },()=>{if(!valid(token,uid))return;s.ready=false;s.info.textContent='Accès non confirmé. Vérifier les règles Firestore et actualiser.';updateReaders(s.n,null,'Accès non confirmé. Vérifier les règles Firestore et actualiser.');refreshButtons();}));
 }
 refreshButtons();
}
async function upload(s){
 if(busy||!s.ready||!s.input.files.length)return;
 const uid=activeUid, token=generation;
 if(!valid(token,uid))return;
 busy=true;refreshButtons();
 const file=s.input.files[0];
 try{
  if(!/\.tex$/i.test(file.name)||file.name.length>200||!file.size||file.size>MAX_GUIDE_BYTES)throw Error('Choisir un fichier LaTeX (.tex) UTF-8 de moins de 200 ko.');
  message('Séance '+s.n+' : validation du guide…');
  const bytes=await file.arrayBuffer();
  const source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  const guide=parseTutorGuide(source,s.n), counts=validateGuide(guide,s.n);
  const payload=JSON.stringify(guide);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const target=ref(s.n), old=await getDocFromServer(target);
  if(!valid(token,uid))return;
  if(old.exists()&&old.data().sourceSha256===digest){
   // Never mistake an older/incompatible document for a verified import.
   try{readData(old.data(),s.n);if(old.data().payload===payload){message('Séance '+s.n+' : ce guide est déjà importé.');s.input.value='';return;}}catch{}
  }
  if(old.exists()&&!confirm('Remplacer le guide confidentiel de la séance '+s.n+' ? La nouvelle version remplacera le contenu existant et remettra à zéro le suivi des questions de cette séance.')){message('Remplacement annulé.');return;}
  if(!valid(token,uid))return;
  const revision=old.exists()?old.data().revision+1:1;
  if(!Number.isInteger(revision)||revision<1)throw Error('Révision existante invalide.');
  const record={schemaVersion:GUIDE_SCHEMA,session:s.n,sourceName:file.name,sourceSha256:digest,payload,revision,uploadedBy:uid,uploadedAt:serverTimestamp()};
  message('Séance '+s.n+' : enregistrement dans Firestore…');
  await runTransaction(db,async tx=>{
   const current=await tx.get(target);
   if(!valid(token,uid))throw Error('Connexion modifiée.');
   if(current.exists()!==old.exists()||(old.exists()&&current.data().revision!==old.data().revision))throw Error('Guide modifié ailleurs : actualiser et réessayer.');
   tx.set(target,record);
  });
  if(!valid(token,uid))return;
  const check=await getDocFromServer(target);
  if(!valid(token,uid))return;
  const d=check.data();
  if(!d||d.sourceSha256!==digest||d.payload!==payload||d.revision!==revision)throw Error('La version serveur diffère de la version importée. Veuillez vérifier.');
  readData(d,s.n);paint(s,d);s.input.value='';
  message('Séance '+s.n+' : '+counts.questionCount+' réponses importées et vérifiées.');
 }catch(e){if(valid(token,uid))message('Séance '+s.n+' — '+(e.message||String(e)));}
 finally{if(valid(token,uid)){busy=false;refreshButtons();}}
}
for(const n of [1,2,3]){
 const row=element('div');row.className='documentImportRow';
 const label=element('strong','Séance '+n);label.className='documentImportSession';
 const input=element('input');input.type='file';input.accept='.tex';input.setAttribute('aria-label','Guide LaTeX du tuteur — séance '+n);
 const button=element('button','Importer / remplacer');button.type='button';
 const info=element('small','État non vérifié');info.setAttribute('aria-live','polite');info.className='documentImportInfo';
 row.append(label,input,button,info);root.append(row);
 const s={n,input,button,info,ready:false};slots.push(s);
 input.onchange=refreshButtons;button.onclick=()=>upload(s);
}
refreshButtons();
