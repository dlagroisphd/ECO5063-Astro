// Tutor-only phase-8 checklist, independent of Draw.io and phase-7 progress.
import {auth,db,$} from './common.js';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {deriveVigilance,checklistVersion} from './tutor-vigilance-points.js?v=34222';
const root=$('mapVigilance'),list=$('mapVigilanceList'),status=$('mapVigilanceStatus'),count=$('mapVigilanceCount'),reset=$('mapVigilanceReset');
const guides=new Map();
let active=null,stop=null,snapshot=null,verified=false,busy=false,notice='',built='',inputs=[],derived=null;
const path=n=>doc(db,'tutorMapProgress','s'+n);
const current=ctx=>!!ctx&&ctx===active&&auth.currentUser?.uid===ctx.uid&&!$('dashboard').hidden&&!$('diagramSetup').hidden;
const record=()=>active?guides.get(active.n)?.record:null;
const identity=r=>r?r.revision+':'+r.sourceSha256:'';
const same=(d,r)=>!!d&&!!r&&d.guideRevision===r.revision&&d.guideSha256===r.sourceSha256&&d.checklistVersion===checklistVersion;
const eligible=()=>current(active)&&!!record()&&verified&&!busy;
const keys=()=>new Set(derived?.points.map(p=>p.key)||[]);
const marks=(d,r)=>same(d,r)&&Array.isArray(d.checked)?new Set(d.checked.filter(k=>keys().has(k))):new Set();
const e=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
function paint(){
 const r=record(),valid=current(active);
 root.hidden=!valid;
 const next=valid&&r?active.n+':'+identity(r):'';
 if(next!==built){
  built=next;inputs=[];list.replaceChildren();derived=null;
  if(next){
   derived=deriveVigilance(r.guide,active.n);
   for(const group of [...new Set(derived.points.map(p=>p.group))]){
    const box=e('div','mapVigilanceGroup');box.append(e('h4','',group));
    for(const p of derived.points.filter(p=>p.group===group)){
     const label=e('label','mapVigilanceCheck'),input=e('input');input.type='checkbox';
     input.dataset.key=p.key;input.onchange=()=>{const value=input.checked;if(eligible()&&inputs.includes(input))void write(p.key,value);else paint();};
     label.append(input,e('span','',p.label));box.append(label);inputs.push(input);
    }
    list.append(box);
   }
  }
 }
 const checked=marks(snapshot,r);
 for(const input of inputs){input.disabled=!eligible();input.checked=verified&&checked.has(input.dataset.key);}
 count.textContent=valid&&r?(verified?checked.size+' / '+inputs.length:'…'):'';
 reset.disabled=!eligible()||checked.size===0;
 status.textContent=!valid?'':notice||(busy?'Enregistrement…':!r?(guides.get(active.n)?.problem||'Aucun solutionnaire vérifié pour cette séance.') :!verified?'Vérification sur le serveur…':snapshot&&!same(snapshot,r)?'Nouvelle version du guide ou du suivi : coches remises à zéro.':!derived?.specific?'Relations propres à la séance indisponibles : seuls les critères généraux sont affichés.':'');
 status.hidden=!status.textContent;
}
export function resetVigilanceGuides(){guides.clear();syncMapVigilance(null,null);}
export function updateVigilanceGuide(n,record,problem=''){guides.set(n,{record,problem});if(active?.n===n)paint();}
export function syncMapVigilance(uid,n){
 if(active?.uid===uid&&active?.n===n)return;
 if(stop)stop();stop=null;active=null;snapshot=null;verified=false;busy=false;notice='';root.open=false;
 if(!uid||![1,2,3].includes(n)){paint();return;}
 const ctx={uid,n};active=ctx;paint();
 stop=onSnapshot(path(n),{includeMetadataChanges:true},s=>{
  if(!current(ctx))return;
  verified=!s.metadata.fromCache&&!s.metadata.hasPendingWrites;
  if(verified){snapshot=s.exists()?s.data():null;if(!busy)notice='';}
  else if(!busy)notice='Connexion serveur non confirmée. Les cases sont désactivées.';
  paint();
 },()=>{if(current(ctx)){verified=false;notice='Suivi indisponible. Vérifier les règles Firestore V3.4.22.2 puis actualiser.';paint();}});
}
async function write(key,value){
 if(!eligible()||(key!==null&&!keys().has(key)))return;
 const ctx=active,r=record(),allowed=keys();busy=true;notice='';paint();
 try{
  await runTransaction(db,async tx=>{
   const [g,c,p]=await Promise.all([tx.get(doc(db,'tutorGuides','s'+ctx.n)),tx.get(doc(db,'settings','current')),tx.get(path(ctx.n))]);
   const d=g.data(),conf=c.data();
   if(!current(ctx)||identity(record())!==identity(r)||!d||d.revision!==r.revision||d.sourceSha256!==r.sourceSha256)throw Error('Le guide a changé.');
   if(!conf||conf.session!==ctx.n||conf.phaseSession!==ctx.n||conf.phase!==8||conf.resetting===true)throw Error('La phase de construction de la carte n’est plus active.');
   const checked=key===null?new Set():new Set(same(p.data(),r)&&Array.isArray(p.data().checked)?p.data().checked.filter(k=>allowed.has(k)):[]);
   if(key!==null){if(value)checked.add(key);else checked.delete(key);}
   tx.set(path(ctx.n),{session:ctx.n,guideRevision:r.revision,guideSha256:r.sourceSha256,checklistVersion,checked:[...checked].sort(),updatedAt:serverTimestamp(),updatedBy:ctx.uid});
  });
 }catch(err){if(current(ctx))notice='Sauvegarde impossible : '+(err.message||err);}
 finally{if(current(ctx)){busy=false;paint();}}
}
reset.onclick=()=>{if(eligible()&&confirm('Réinitialiser les points de vigilance de la séance '+active.n+' ? La carte collective est conservée.'))void write(null,false);};
