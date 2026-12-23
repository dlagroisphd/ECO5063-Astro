import {conceptPaletteConfig,editorUrl} from './diagram-palette.js?v=3424';
import {navigationLoadOptions,attachNavigation,detachNavigation,navigationUnavailable,navigationReply,setNavigationContext} from './diagram-navigation.js?v=342321';
import {checkpoint} from './diagram-checkpoints.js?v=3424';
import {protection,validateProtected,annotationProtection,validateAnnotationOnly} from './diagram-protection.js?v=3424';
import {compositeMap,partitionMap,markupOf,markupRevision} from './diagram-overlay.js?v=3424';
import {extendDiagram} from './diagram-continuity.js?v=342323';
import {auth,db} from './common.js';
import {doc,getDocFromServer,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const $=id=>document.getElementById(id);
const origin='https://embed.diagrams.net';
const templates={1:'Seance1_carte_conceptuelle.drawio',2:'Seance2_extension.drawio',3:'Seance3_extension.drawio'};
let guard=null, captain=false, annotationOnly=false;
let seenMarkup=0, observed=null, stopMapWatch=null;
let writable=false, lease=null, autoKey=null;
export function diagramAutoOpen(){const key=session+":"+lease;if(writable&&session&&!frame&&autoKey!==key){autoKey=key;$("diagramOpen").hidden=true;$("diagramOpen").onclick();}}
export function diagramPermission(ok,key,isCaptain=false,onlyMarks=false){captain=isCaptain;if(lease!==key||writable!==ok||annotationOnly!==onlyMarks){if(frame){close();status("Droit de modification changé. Rouvrez le diagramme.");}writable=ok;lease=key;annotationOnly=onlyMarks;autoKey=null;controls();}}
export const diagramOpenNow=()=>!!frame;
export async function diagramFinish(){if(followPromise)await followPromise;if(frame)return guardedSave(true);return !diagramHasDraft();}
let session=0,frame=null,loaded=false,initial='',timer=null,generation=0;
let capture=null, requestId=0, actionBusy=false;
let initPending=false,navLoadOptions=null,navLoadTimer=null;
let paletteRequested=false,paletteConfigured=false,editorInitSeen=false,editorReady=false;
// Only the tutor's annotation editor follows scientific saves automatically.
// A cross-origin iframe does not report an uncommitted text edit; if it
// has focus, do not replace its XML. Resume as soon as focus leaves it.
let followTimer=null,followRetryAt=0,followJob=null,followPromise=null;
const newerBase=()=>!!observed&&Number(observed.revision)>(revisions.get(session)||0);
const focusedEditor=()=>document.activeElement===frame;
const visibleEditor=()=>frame&&document.visibilityState==='visible'&&frame.getClientRects().length>0&&frame.getBoundingClientRect().width>=240&&frame.getBoundingClientRect().height>=240;
function stopFollowing(){clearTimeout(followTimer);followTimer=null;followRetryAt=0;if(followJob){const j=followJob;followJob=null;clearTimeout(j.timeout);j.reject(Error('Actualisation interrompue.'));}}
function scheduleFollow(){
 if(followTimer!==null||!writable||!annotationOnly||!newerBase()||!frame)return;
 followTimer=setTimeout(()=>{
  followTimer=null;
  if(!writable||!annotationOnly||!newerBase()||!frame)return;
  if(!loaded||!editorReady||actionBusy||capture||dirty(session)||pending.has(session)||!visibleEditor()||focusedEditor()||Date.now()<followRetryAt){scheduleFollow();return;}
  refreshTutor(false);
 },700);
}
// Freeze a non-focused iframe for the short capture/load transaction. Both
// inert and pointer-events are restored in finally; no keystrokes/drag can
// begin after the safety test, while a new XML is being prepared.
function lockFrame(f){
 const old={inert:f.inert,tabIndex:f.tabIndex,pointerEvents:f.style.pointerEvents};
 f.inert=true;f.tabIndex=-1;f.style.pointerEvents='none';
 return ()=>{f.inert=old.inert;f.tabIndex=old.tabIndex;f.style.pointerEvents=old.pointerEvents;};
}
function refreshTutor(manual){
 if(followPromise)return followPromise;
 if(!annotationOnly||!writable||!frame||!loaded||!editorReady||actionBusy||capture||!visibleEditor()||focusedEditor())return Promise.resolve(false);
 if(!manual&&(!newerBase()||dirty(session)||pending.has(session)))return Promise.resolve(false);
 const n=session,token=generation,target=frame,restore=lockFrame(frame);
 actionBusy=true;controls();
 const active=()=>token===generation&&frame===target&&writable&&annotationOnly;
 const job=(async()=>{
  try{
   // Even a seemingly clean editor is captured, validated and committed.
   if(!await saveCurrent()||!active()||dirty(n))throw Error('Sauvegarde incomplète : le brouillon reste ouvert.');
   const snap=await getDocFromServer(ref(n)),d=snap.data();
   if(!active())return false;
   if(!d||!Number.isFinite(d.revision)||d.revision<(revisions.get(n)||0)||markupRevision(d)<seenMarkup)throw Error('Version distante non confirmée.');
   const xml=await compositeMap(d),g=await annotationProtection(xml);
   if(!active()||dirty(n))return false;
   if(!visibleEditor())return false;
   if(!validXml(g.xml)||new TextEncoder().encode(g.xml).length>920000)throw Error('Carte distante invalide ou trop volumineuse.');
   // Keep the same iframe and palette (no remote reconnect). Use the
   // current section's view options, and wait for the load acknowledgment.
   const options=await navigationLoadOptions(n,g.xml);
   if(!active()||dirty(n)||!visibleEditor())return false;
   status('Actualisation de la carte du capitaine…');
   await new Promise((resolve,reject)=>{
    followJob={n,token,target,d,g,options,resolve,reject,timeout:setTimeout(()=>{
     followJob=null;
     // The saved tutor marks are safe. Do not permit editing an editor
     // whose new XML was not acknowledged; recover through the normal open.
     if(active()){close();autoKey=null;diagramAutoOpen();}
     reject(Error('Actualisation non confirmée par Draw.io.'));
    },12000)};
    send({action:'load',xml:g.xml,autosave:1,readOnly:false,...options});
   });
   if(!active())return false;
   status('Carte du capitaine actualisée — révision '+d.revision+'. Les annotations restent disponibles.');
   return true;
  }catch(e){
   if(active()){followRetryAt=Date.now()+5000;status('Actualisation différée : '+e.message);}
   return false;
  }finally{
   restore();actionBusy=false;controls();
  }
 })();
 followPromise=job;
 job.finally(()=>{if(followPromise===job)followPromise=null;scheduleFollow();});
 return job;
}

// Wait for the actual iframe viewport, not merely the visibility of its host.
async function waitViewport(token, target){
 let previous='', stable=0;
 while(token===generation && frame===target && writable){
  await new Promise(resolve=>setTimeout(resolve,100));
  if(token!==generation || frame!==target || !writable)return false;
  const r=target.getBoundingClientRect();
  const visible=target.getClientRects().length>0 && r.width>=240 && r.height>=240 && document.visibilityState==='visible';
  const key=visible?`${Math.round(r.width)}:${Math.round(r.height)}`:'';
  stable=key && key===previous?stable+1:0;previous=key;
  if(stable>=3)return true;
 }
 return false;
}
async function initializeView(){
 if(initPending||loaded||!frame)return;
 initPending=true;const token=generation,target=frame;
 try{
  if(!await waitViewport(token,target))return;
  if(token!==generation||frame!==target||!writable)return;
  navLoadOptions=await navigationLoadOptions(session,initial);
  if(token!==generation||frame!==target||!writable)return;
  send({action:'load',xml:initial,autosave:1,readOnly:false,...navLoadOptions});loaded=true;clearTimeout(timer);controls();
  navLoadTimer=setTimeout(()=>{if(token===generation&&frame===target)navigationUnavailable('Navigation rapide non confirmée. Utilisez le zoom de Draw.io.');},10000);
  status(annotationOnly?'Mode annotations — le capitaine conserve la main. Sauvegarde automatique après 2 secondes.'+(paletteConfigured?'':' Palette d’annotations indisponible : réessayez Draw.io.'):(guard?(session>1?'Concepts antérieurs et annotations du tuteur protégés.':'Annotations du tuteur protégées.')+' Sauvegarde automatique après 2 secondes.':'Éditeur connecté — sauvegarde automatique du texte validé après 2 secondes.')+(paletteConfigured?'':' Palette classique disponible.'));
  if(!annotationOnly&&!(revisions.get(session)||0))persist(session,true);
 }finally{if(token===generation)initPending=false;}
}
const drafts=new Map(), revisions=new Map(), saved=new Map(), pending=new Map(), delays=new Map();
const ref=n=>doc(db,'conceptMaps','s'+n);
const dirty=n=>drafts.has(n)&&drafts.get(n)!==saved.get(n);
function schedule(n){clearTimeout(delays.get(n));delays.set(n,setTimeout(()=>persist(n),2000));}
async function persist(n,manual=false){
 clearTimeout(delays.get(n));if(pending.has(n)){if(!manual)return pending.get(n);if(!await pending.get(n))return false;return persist(n,true);}if(!drafts.has(n)){if(manual&&session===n)status("Aucun diagramme chargé.");return false;}if(!dirty(n)&&(!manual||(revisions.get(n)||0)>0)){if(manual&&session===n)status("Dernier XML reçu déjà enregistré dans Firebase — révision "+revisions.get(n)+".");return true;}
 if(!writable)return false;const expectedLease=lease;
 const raw=drafts.get(n), activeGuard=guard, revision=revisions.get(n)||0, onlyMarks=annotationOnly, isCaptain=captain, expectedMarkup=seenMarkup;
 if(session===n)status("Enregistrement dans Firebase…");
 const job=(async()=>{try{
 const xml=activeGuard?(onlyMarks?await validateAnnotationOnly(raw,activeGuard):await validateProtected(raw,activeGuard)):raw;
 const parts=await partitionMap(xml);
 const result=await runTransaction(db,async tx=>{
  const r=ref(n),snap=await tx.get(r),cfg=(await tx.get(doc(db,"settings","current"))).data(),current=snap.data(),t=cfg?.diagramTurn;
  if(!writable||lease!==expectedLease||cfg.resetting||cfg.session!==n||cfg.phaseSession!==n||cfg.phase!==8||t?.session!==n||t.token!==expectedLease||(!onlyMarks&&t.released===true))throw Error("Tour de modification terminé.");
  if(onlyMarks){
   if(!current||t.owner==='tutor'&&!t.released)throw Error('Mode annotations interrompu : la main a changé.');
   if(markupRevision(current)!==expectedMarkup)throw Error('Les annotations ont changé dans un autre onglet. Fermez ce dernier avant de réessayer.');
   // No write to xml/revision/at; a captain's concurrent save is untouched.
   if(current.markup?.xml===parts.marks&&current.markup?.count===parts.count)return {markup:expectedMarkup,revision};
   const next=expectedMarkup+1;tx.update(r,{markup:markupOf(parts,next)});return {markup:next,revision};
  }
  if((current?.revision||0)!==revision)throw Error('Une autre version de la carte existe sur le serveur. Téléchargez votre brouillon avant de recharger.');
  const next=revision+1, data={xml:isCaptain&&!current?.markup?xml:parts.base,revision:next,at:serverTimestamp()};
  if(isCaptain){
   // A captain may be working with old marks. Never replace the independent
   // markup, even if a tutor added or removed marks during this edit.
   if(current?.markup)data.markup=current.markup;
  }else{
   if(markupRevision(current)!==expectedMarkup)throw Error('Les annotations ont changé dans un autre onglet. Réessayez après actualisation.');
   data.markup=current?.markup?.xml===parts.marks&&current?.markup?.count===parts.count?current.markup:markupOf(parts,expectedMarkup+1);
  }
  if(new TextEncoder().encode(data.xml).length>800000)throw Error('Diagramme trop volumineux (800 ko).');
  tx.set(r,data);
  if(revision===0&&t.owner==='tutor')checkpoint(tx,n,data,'start','','tutor',auth.currentUser.uid);
  tx.set(doc(db,"conceptMapLogs","s"+n),{["r"+(next%4)]:{revision:next,at:serverTimestamp(),uid:auth.currentUser.uid,tutor:t.owner==="tutor"}},{merge:true});
  return {revision:next,markup:isCaptain?expectedMarkup:markupRevision(data)};
 });
 if(session===n&&lease===expectedLease){revisions.set(n,result.revision);seenMarkup=result.markup;}
 saved.set(n,raw);if(session===n){controls();status(dirty(n)?'Modifications en attente…':(onlyMarks?'Annotations enregistrées à ':'Dernier XML reçu enregistré dans Firebase à ')+new Date().toLocaleTimeString('fr-CA'));}return true;
 }catch(e){if(session===n)status('Échec de sauvegarde : '+e.message+' — brouillon local conservé.');return false;}})();
 pending.set(n,job);const ok=await job;pending.delete(n);if(ok&&dirty(n))schedule(n);return ok;
}

const status=t=>$('diagramStatus').textContent=t;
export const diagramHasPendingChanges=()=>[...drafts.keys()].some(dirty)||pending.size>0;
export const diagramHasDraft=()=>diagramHasPendingChanges()||!!frame;
export async function diagramSaveForPublication(){if(followPromise)await followPromise;return frame?guardedSave(false):!diagramHasPendingChanges();}
function watchMap(n,token){
 stopMapWatch?.();observed=null;
 stopMapWatch=onSnapshot(ref(n),{includeMetadataChanges:true},snap=>{
  if(token!==generation||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  observed=snap.data();controls();scheduleFollow();
 },()=>{});
}
function controls(){ $('diagramOpen').disabled=!writable||!session||!!frame; $('diagramClose').disabled=!frame; $('diagramFull').disabled=!loaded; $('diagramClose').disabled=!frame||(!!capture||actionBusy); const download=$('diagramDownload'); download.hidden=!(writable||dirty(session)); download.disabled=(!!capture||actionBusy)||!drafts.has(session); const refresh=$('diagramRefresh');if(refresh){const newer=!!observed&&(annotationOnly?newerBase():captain&&markupRevision(observed)!==seenMarkup);refresh.hidden=!loaded||!newer;refresh.disabled=!!capture||actionBusy;refresh.textContent=annotationOnly?'Actualiser la carte du capitaine':'Afficher les nouvelles annotations';refresh.title=annotationOnly?'Le suivi reprend automatiquement lorsque vous sortez de la zone d’annotation.':'';} }
function close(){stopFollowing();editorReady=false;stopMapWatch?.();stopMapWatch=null;observed=null;clearTimeout(navLoadTimer);navLoadTimer=null;navLoadOptions=null;if(frame)detachNavigation(frame);if(capture){clearTimeout(capture.timeout);capture.reject(Error('Éditeur fermé avant réception du XML.'));capture=null;}generation++;initPending=false;paletteRequested=false;paletteConfigured=false;editorInitSeen=false;guard=null;clearTimeout(timer);frame?.remove();frame=null;loaded=false;initial='';controls();}
export function clearDiagrams(){setNavigationContext(0);close();for(const t of delays.values())clearTimeout(t);delays.clear();drafts.clear();saved.clear();revisions.clear();session=0;writable=false;lease=null;annotationOnly=false;seenMarkup=0;autoKey=null;controls();status('');$('diagramSession').textContent='';}
export function diagramSession(n){n=Number(n);if(!templates[n]||n===session)return;const old=session;if(old&&dirty(old))persist(old);close();session=n;$('diagramSession').textContent=`Séance ${n} — ${n===1?'gabarit initial':'carte cumulative'}`;status(drafts.has(n)?'Diagramme local disponible.':'Gabarit prêt à ouvrir.');controls();}
function validXml(xml){if(typeof xml!=='string'||xml.length>5000000)return false;const d=new DOMParser().parseFromString(xml,'application/xml');return !d.querySelector('parsererror')&&['mxfile','mxGraphModel'].includes(d.documentElement.localName);}
function captureXml(){if(!loaded||!frame)return Promise.reject(Error('Éditeur non prêt.'));if(capture)return capture.promise;const id=++requestId;let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});capture={id,promise,resolve,reject,timeout:setTimeout(()=>{capture=null;controls();reject(Error('Draw.io ne répond pas à la demande XML. Utilisez son bouton Enregistrer.'));},12000)};controls();status('Récupération du diagramme actuel…');send({action:'export',format:'xml',requestId:id});return promise;}
async function saveCurrent(){const n=session;try{await captureXml();if(n!==session)return false;return await persist(n,true);}catch(e){if(n===session)status('Échec : '+e.message);return false;}}
function send(message){frame?.contentWindow?.postMessage(JSON.stringify(message),origin);}
// Si le dialogue configure/init du service distant ne répond pas, essayer
// l'éditeur natif sans configuration. Aucun XML n'est écrit avant init/load.
function startEditorFrame(n,token,withPalette){
 if(token!==generation||!writable)return;
 clearTimeout(timer);
 if(frame){detachNavigation(frame);frame.remove();frame=null;}
 paletteRequested=withPalette;paletteConfigured=false;editorInitSeen=false;editorReady=false;
 const target=document.createElement('iframe');
 frame=target;target.className='diagramFrame';target.title='Éditeur Draw.io — séance '+n;
 target.src=editorUrl(origin,withPalette);
 $('diagramMount').append(target);controls();
 status(withPalette?'Connexion à diagrams.net — Outils de construction…':'Palette personnalisée indisponible. Connexion aux outils classiques…');
 timer=setTimeout(()=>{
  if(loaded||token!==generation||frame!==target||!writable)return;
  if(withPalette&&!editorInitSeen&&!annotationOnly){startEditorFrame(n,token,false);return;}
  close();status(annotationOnly?'Palette d’annotations indisponible. Réessayez Draw.io.':'Éditeur inaccessible ou bloqué. Réessayez.');$('diagramOpen').hidden=false;
 },30000);
}
$('diagramOpen').onclick=async()=>{if(frame||!session||!writable)return;const token=++generation,n=session;$('diagramOpen').hidden=true;$('diagramOpen').disabled=true;status('Chargement du gabarit…');try{let xml=drafts.get(n);if(!dirty(n)||captain||annotationOnly){if(dirty(n))throw Error("Brouillon local non sauvegardé : téléchargez-le avant de recharger.");const snap=await getDocFromServer(ref(n));if(token!==generation||!writable)return;revisions.set(n,snap.data()?.revision||0);seenMarkup=markupRevision(snap.data());xml=snap.exists()?await compositeMap(snap.data()):null; if(xml){drafts.set(n,xml);saved.set(n,xml);}else{drafts.delete(n);saved.delete(n);}}if(!xml){if(annotationOnly)throw Error('Attendez la première sauvegarde de la carte.');const r=await fetch(new URL('diagram-templates/'+templates[n]+'?v=342323',import.meta.url));if(!r.ok)throw Error('Gabarit inaccessible : '+r.status);xml=await r.text();if(n>1){const previous=await getDocFromServer(ref(n-1));if(!previous.exists()||!previous.data()?.xml)throw Error('Carte de la séance '+(n-1)+' absente. Enregistrez-la avant de poursuivre.');xml=await extendDiagram((await partitionMap(await compositeMap(previous.data()))).base,xml,n);}}if(token!==generation||!writable)return;if(new TextEncoder().encode(xml).length>920000)throw Error('Carte cumulative trop volumineuse.');if(!validXml(xml))throw Error('Gabarit XML invalide.');if(captain){let previousXML=null;if(n>1){const previous=await getDocFromServer(ref(n-1));previousXML=previous.exists()?(await partitionMap(await compositeMap(previous.data()))).base:null;if(!previousXML)throw Error("Carte précédente absente : protection impossible.");}const g=await protection(previousXML,xml);if(token!==generation||!writable)return;guard=g;xml=g.xml;}else if(annotationOnly){const g=await annotationProtection(xml);if(token!==generation||!writable)return;guard=g;xml=g.xml;}initial=xml;drafts.set(n,xml);saved.set(n,xml);startEditorFrame(n,token,true);watchMap(n,token);}catch(e){if(token===generation){close();status(e.message);$("diagramOpen").hidden=false;}}};
window.addEventListener('message',e=>{if(!writable||e.origin!==origin||!frame||e.source!==frame.contentWindow)return;let m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch{return;}if(!m)return;if(m.event==='configure'&&!loaded&&paletteRequested&&!editorInitSeen){send({action:'configure',config:conceptPaletteConfig(annotationOnly?'annotations':!captain)});paletteConfigured=true;return;}if(m.event==='init'&&!loaded){editorInitSeen=true;initializeView();}else if(loaded&&m.event==='load'){
 clearTimeout(navLoadTimer);editorReady=true;
 if(followJob){
  const j=followJob;followJob=null;clearTimeout(j.timeout);
  if(j.token!==generation||j.target!==frame||!annotationOnly){j.reject(Error('Tour modifié.'));return;}
  // This is the confirmed new model. All subsequent autosaves must validate
  // against its protected scientific cells, never against the old guard.
  guard=j.g;initial=j.g.xml;drafts.set(j.n,initial);saved.set(j.n,initial);
  revisions.set(j.n,j.d.revision);seenMarkup=markupRevision(j.d);
  navLoadOptions=j.options;j.resolve();
 }
 attachNavigation(session,frame,()=>drafts.get(session)||initial,{loadOptions:navLoadOptions,busy:()=>actionBusy||!!capture});
 controls();scheduleFollow();
}else if(loaded&&(m.event==='viewbox'||m.event==='fit')){navigationReply(frame,m);}else if(loaded&&m.event==='export'&&capture){if(m.message?.requestId!==capture.id)return;const c=capture;capture=null;clearTimeout(c.timeout);const xml=validXml(m.xml)?m.xml:validXml(m.data)?m.data:null;if(xml){drafts.set(session,xml);c.resolve(xml);}else c.reject(Error('Réponse XML invalide.'));controls();}else if(loaded&&(m.event==='autosave'||m.event==='save')){if(followJob)return;if(!validXml(m.xml)){status('Brouillon XML invalide ou trop volumineux ; copie précédente conservée.');return;}drafts.set(session,m.xml);controls();status(dirty(session)?'Modifications en attente de sauvegarde…':'Diagramme à jour.');if(m.event==='save')persist(session,true);else if(dirty(session))schedule(session);}});
async function guardedSave(closeAfter=false){
 if(actionBusy||!loaded)return false;
 const n=session, token=generation;actionBusy=true;controls();
 try{const ok=await saveCurrent();if(!ok||n!==session||token!==generation)return false;
 if(dirty(n)){status('Des modifications supplémentaires sont en attente. Réessayez de fermer après la sauvegarde automatique.');return false;}
 if(closeAfter){close();autoKey=null;status('Éditeur fermé — dernier XML reçu enregistré dans Firebase.');}return true;
 }finally{actionBusy=false;controls();}
}
$('diagramClose').onclick=()=>guardedSave(true);
if($('diagramRefresh'))$('diagramRefresh').onclick=async()=>{
 if(!loaded||actionBusy)return;
 if(annotationOnly&&editorReady){$('diagramRefresh').focus();await refreshTutor(true);return;}
 // Explicit, user-initiated reload after capturing and committing current XML.
 // No automatic iframe load during a student's active editing session.
 if(!await guardedSave(true))return;
 if(writable){autoKey=null;diagramAutoOpen();}
};
$('diagramDownload').onclick=async()=>{let xml;try{xml=loaded?await captureXml():drafts.get(session);}catch(e){status('Téléchargement annulé : '+e.message);return;}if(!xml)return;const url=URL.createObjectURL(new Blob([xml],{type:'application/xml'}));const a=document.createElement('a');a.href=url;a.download=`ECO5063-seance${session}-brouillon.drawio`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('diagramFull').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('diagramHost').requestFullscreen();}catch(e){status('Plein écran indisponible : '+e.message);}};
window.addEventListener('beforeunload',e=>{if(diagramHasDraft()){e.preventDefault();e.returnValue='';}});
