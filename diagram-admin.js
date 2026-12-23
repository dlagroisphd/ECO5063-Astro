import {captainPage,captainMarks,annotationPatch,verifyAnnotationPatch} from './diagram-annotation-sync.js?v=34243';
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
let previousCaptain=null, captainScienceGuard=null, syncTimer=null, markSync=null, diffReady=false, pageLoaded=false;
let fallbackRevision=null;
let writable=false, lease=null, autoKey=null, savedView=false;
// In the tutor’s passive follow view, download the current combined server XML.
export function diagramSavedView(ok){savedView=!!ok;controls();}
export function diagramAutoOpen(){const key=session+":"+lease;if(writable&&session&&!frame&&autoKey!==key){autoKey=key;$("diagramOpen").hidden=true;$("diagramOpen").onclick();}}
export function diagramPermission(ok,key,isCaptain=false,onlyMarks=false){captain=isCaptain;if(lease!==key||writable!==ok||annotationOnly!==onlyMarks){if(frame){close();status("Droit de modification changé. Rouvrez le diagramme.");}writable=ok;lease=key;annotationOnly=onlyMarks;autoKey=null;controls();}}
export const diagramOpenNow=()=>!!frame;
export async function diagramFinish(){if(frame)return guardedSave(true);return !diagramHasDraft();}
export async function diagramLeaveAnnotations(){
 // Before load, no edit can have been made: allow cancelling a slow connection.
 if(annotationOnly&&!loaded&&!diagramHasPendingChanges()){close();autoKey=null;return true;}
 return diagramFinish();
}
let session=0,frame=null,loaded=false,initial='',timer=null,generation=0;
let capture=null, requestId=0, actionBusy=false;
let initPending=false,navLoadOptions=null,navLoadTimer=null;
let paletteRequested=false,paletteConfigured=false,editorInitSeen=false;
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
  const loadXML=captain?await captainPage(initial):initial;
  if(token!==generation||frame!==target||!writable)return;
  send({action:'load',xml:loadXML,autosave:1,readOnly:false,...(captain?{diffSync:true}:{}),...navLoadOptions});loaded=true;clearTimeout(timer);controls();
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
 clearTimeout(delays.get(n));if(captain&&markSync){if(!manual)schedule(n);return false;}if(pending.has(n)){if(!manual)return pending.get(n);if(!await pending.get(n))return false;return persist(n,true);}if(!drafts.has(n)){if(manual&&session===n)status("Aucun diagramme chargé.");return false;}if(!dirty(n)&&(!manual||(revisions.get(n)||0)>0)){if(manual&&session===n)status("Dernier XML reçu déjà enregistré dans Firebase — révision "+revisions.get(n)+".");return true;}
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
   else if(current?.xml){
    const legacy=await partitionMap(current.xml);
    if(legacy.count)data.xml=await compositeMap({xml:parts.base,markup:markupOf(legacy,0)});
   }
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
 if(session===n&&lease===expectedLease){revisions.set(n,result.revision);if(!isCaptain)seenMarkup=result.markup;}
 saved.set(n,raw);if(session===n){controls();status(dirty(n)?'Modifications en attente…':(onlyMarks?'Annotations enregistrées à ':'Dernier XML reçu enregistré dans Firebase à ')+new Date().toLocaleTimeString('fr-CA'));}return true;
 }catch(e){if(session===n)status('Échec de sauvegarde : '+e.message+' — brouillon local conservé.');return false;}})();
 pending.set(n,job);const ok=await job;pending.delete(n);if(ok&&dirty(n))schedule(n);return ok;
}

const status=t=>$('diagramStatus').textContent=t;
export const diagramHasPendingChanges=()=>[...drafts.keys()].some(dirty)||pending.size>0;
export const diagramHasDraft=()=>diagramHasPendingChanges()||!!frame;
export async function diagramSaveForPublication(){return frame?guardedSave(false):!diagramHasPendingChanges();}
// Never wait for a click or for focus to leave the editor in the normal
// path. Only confirmed server snapshots advance the annotation revision.
function scheduleMarks(ms=0){
 clearTimeout(syncTimer);
 if(captain&&loaded&&pageLoaded&&observed?.markup&&markupRevision(observed)>seenMarkup&&!markSync)
  syncTimer=setTimeout(syncMarks,ms);
}
function watchMap(n,token){
 stopMapWatch?.();observed=null;
 stopMapWatch=onSnapshot(ref(n),{includeMetadataChanges:true},snap=>{
  if(token!==generation||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  observed=snap.data();scheduleMarks();
 },()=>{});
}
function releaseMarkSync(job){
 if(markSync!==job)return;
 clearTimeout(job.timer);markSync=null;job.resolve?.();
 if(frame)frame.inert=false;
 controls();
 if(dirty(session))schedule(session);
 scheduleMarks(fallbackRevision!==null?750:250);
}
function syncFailure(job,message){
 if(markSync!==job)return;
 fallbackRevision=job.rev;
 status('Annotations en attente de resynchronisation automatique — '+message);
 releaseMarkSync(job);
}
// Fallback for an editor that does not implement the patch protocol. It is
// deliberately deferred until the editor loses focus: no active text can be
// replaced by a full load. Retain the current local scientific XML.
async function reloadMarks(job){
 const active=()=>markSync===job&&job.token===generation&&frame===job.frame;
 try{
  frame.inert=true;
  const raw=await captureXml();if(!active())return;
  // A failed patch might have applied only some marks. Independently
  // validate the immutable scientific portion; discard only local marks.
  const science=(await partitionMap(raw)).base;
  const validated=await validateProtected(science,captainScienceGuard);
  const combined=await compositeMap({xml:validated,markup:job.remote.markup});
  const next=await protection(previousCaptain,await captainMarks(combined));
  if(!active())return;
  const xml=await captainPage(next.xml),options=await navigationLoadOptions(session,xml);
  if(!active())return;
  // Save neither the remote scientific XML nor a stale draft during reload.
  job.next=next;job.phase='reload';navLoadOptions=options;
  job.timer=setTimeout(()=>syncFailure(job,'chargement non confirmé.'),12000);
  send({action:'load',xml,autosave:1,readOnly:false,diffSync:true,...options,annotationRequest:job.id});
 }catch(e){if(active())syncFailure(job,e.message);}
}
async function syncMarks(){
 if(!captain||!loaded||!pageLoaded||!frame||!observed?.markup||markupRevision(observed)<=seenMarkup||markSync)return;
 if(actionBusy||capture||pending.has(session)){scheduleMarks(300);return;}
 const remote=observed,rev=markupRevision(remote),fallback=!diffReady||fallbackRevision===rev;
 if(fallback&&(document.activeElement===frame||document.visibilityState!=='visible')){
  if(fallbackRevision!==rev){fallbackRevision=rev;status('Annotations en attente — actualisation automatique à la fin de l’édition.');}
  scheduleMarks(750);return;
 }
 const job={token:generation,frame,rev,remote,id:++requestId,phase:'prepare',next:null,timer:null};
 job.done=new Promise(resolve=>job.resolve=resolve);markSync=job;controls();
 if(fallback){await reloadMarks(job);return;}
 try{
  // No export or full load before the patch: allow uninterrupted editing.
  const result=await annotationPatch(drafts.get(session)||initial,guard,previousCaptain,remote);
  if(markSync!==job||job.token!==generation)return;
  job.next=result.guard;job.removed=result.removed;
  if(result.empty){guard=job.next;seenMarkup=rev;releaseMarkSync(job);return;}
  job.phase='patch';
  job.timer=setTimeout(()=>syncFailure(job,'réponse de Draw.io non reçue.'),8000);
  send({action:'patch',patch:result.patch,annotationRequest:job.id});
 }catch(e){syncFailure(job,e.message);}
}
async function confirmPatch(job){
 if(markSync!==job)return;
 clearTimeout(job.timer);job.phase='verify';
 try{
  // Verification uses a fresh export, not the old scientific snapshot. An
  // autosave caused by a patch is held until this guard has been advanced.
  const raw=await captureXml();
  if(markSync!==job||job.token!==generation)return;
  await verifyAnnotationPatch(raw,job.next,job.removed);
  if(markSync!==job||job.token!==generation)return;
  guard=job.next;seenMarkup=job.rev;fallbackRevision=null;
  status('Annotations du tuteur mises à jour automatiquement.');
  releaseMarkSync(job);
 }catch(e){syncFailure(job,e.message);}
}
function controls(){ $('diagramOpen').disabled=!writable||!session||!!frame; $('diagramClose').disabled=!frame||(!!capture||actionBusy||!!markSync); $('diagramFull').disabled=!loaded; const download=$('diagramDownload'); download.hidden=!(writable||dirty(session)||savedView); download.disabled=(!!capture||actionBusy||!!markSync)||(!savedView&&!drafts.has(session)); }
function close(){clearTimeout(syncTimer);clearTimeout(markSync?.timer);markSync?.resolve?.();markSync=null;pageLoaded=false;diffReady=false;fallbackRevision=null;previousCaptain=null;captainScienceGuard=null;stopMapWatch?.();stopMapWatch=null;observed=null;clearTimeout(navLoadTimer);navLoadTimer=null;navLoadOptions=null;if(frame)detachNavigation(frame);if(capture){clearTimeout(capture.timeout);capture.reject(Error('Éditeur fermé avant réception du XML.'));capture=null;}generation++;initPending=false;paletteRequested=false;paletteConfigured=false;editorInitSeen=false;guard=null;clearTimeout(timer);frame?.remove();frame=null;loaded=false;initial='';controls();}
export function clearDiagrams(){setNavigationContext(0);close();for(const t of delays.values())clearTimeout(t);delays.clear();drafts.clear();saved.clear();revisions.clear();session=0;writable=false;lease=null;annotationOnly=false;savedView=false;seenMarkup=0;autoKey=null;controls();status('');$('diagramSession').textContent='';}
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
 paletteRequested=withPalette;paletteConfigured=false;editorInitSeen=false;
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
$('diagramOpen').onclick=async()=>{if(frame||!session||!writable)return;const token=++generation,n=session;$('diagramOpen').hidden=true;$('diagramOpen').disabled=true;status('Chargement du gabarit…');try{let xml=drafts.get(n);if(!dirty(n)||captain||annotationOnly){if(dirty(n))throw Error("Brouillon local non sauvegardé : téléchargez-le avant de recharger.");const snap=await getDocFromServer(ref(n));if(token!==generation||!writable)return;revisions.set(n,snap.data()?.revision||0);seenMarkup=markupRevision(snap.data());xml=snap.exists()?await compositeMap(snap.data()):null; if(xml){drafts.set(n,xml);saved.set(n,xml);}else{drafts.delete(n);saved.delete(n);}}if(!xml){if(annotationOnly)throw Error('Attendez la première sauvegarde de la carte.');const r=await fetch(new URL('diagram-templates/'+templates[n]+'?v=342323',import.meta.url));if(!r.ok)throw Error('Gabarit inaccessible : '+r.status);xml=await r.text();if(n>1){const previous=await getDocFromServer(ref(n-1));if(!previous.exists()||!previous.data()?.xml)throw Error('Carte de la séance '+(n-1)+' absente. Enregistrez-la avant de poursuivre.');xml=await extendDiagram((await partitionMap(await compositeMap(previous.data()))).base,xml,n);}}if(token!==generation||!writable)return;if(new TextEncoder().encode(xml).length>920000)throw Error('Carte cumulative trop volumineuse.');if(!validXml(xml))throw Error('Gabarit XML invalide.');if(captain){let previousXML=null;if(n>1){const previous=await getDocFromServer(ref(n-1));previousXML=previous.exists()?(await partitionMap(await compositeMap(previous.data()))).base:null;if(!previousXML)throw Error("Carte précédente absente : protection impossible.");}previousCaptain=previousXML;captainScienceGuard=await protection(previousXML,(await partitionMap(xml)).base);const g=await protection(previousXML,await captainMarks(xml));if(token!==generation||!writable)return;guard=g;xml=g.xml;}else if(annotationOnly){const g=await annotationProtection(xml);if(token!==generation||!writable)return;guard=g;xml=g.xml;}initial=xml;drafts.set(n,xml);saved.set(n,xml);startEditorFrame(n,token,true);watchMap(n,token);}catch(e){if(token===generation){close();status(e.message);$("diagramOpen").hidden=false;}}};
window.addEventListener('message',e=>{if(!writable||e.origin!==origin||!frame||e.source!==frame.contentWindow)return;let m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch{return;}if(!m)return;if(markSync?.phase==='patch'&&(m.event==='patch'&&m.message?.annotationRequest===markSync.id||m.error==='unknownMessage'&&String(m.data||'').includes('"annotationRequest":'+markSync.id))){const job=markSync;if(m.error)syncFailure(job,'mise à jour incrémentale indisponible.');else confirmPatch(job);return;}if(m.event==='configure'&&!loaded&&paletteRequested&&!editorInitSeen){send({action:'configure',config:conceptPaletteConfig(annotationOnly?'annotations':!captain)});paletteConfigured=true;return;}if(m.event==='init'&&!loaded){editorInitSeen=true;initializeView();}else if(loaded&&m.event==='load'){
 pageLoaded=true;diffReady=!!m.checksum;
 if(markSync?.phase==='reload'){
  const job=markSync;
  confirmPatch(job);
 }
 scheduleMarks();
 clearTimeout(navLoadTimer);attachNavigation(session,frame,()=>drafts.get(session)||initial,{loadOptions:navLoadOptions,busy:()=>actionBusy||!!capture||!!markSync});}else if(loaded&&(m.event==='viewbox'||m.event==='fit')){navigationReply(frame,m);}else if(loaded&&m.event==='export'&&capture){if(m.message?.requestId!==capture.id)return;const c=capture;capture=null;clearTimeout(c.timeout);const xml=validXml(m.xml)?m.xml:validXml(m.data)?m.data:null;if(xml){drafts.set(session,xml);c.resolve(xml);}else c.reject(Error('Réponse XML invalide.'));controls();}else if(loaded&&(m.event==='autosave'||m.event==='save')){if(!validXml(m.xml)){status('Brouillon XML invalide ou trop volumineux ; copie précédente conservée.');return;}drafts.set(session,m.xml);controls();status(dirty(session)?'Modifications en attente de sauvegarde…':'Diagramme à jour.');if(!markSync){if(m.event==='save')persist(session,true);else if(dirty(session))schedule(session);scheduleMarks();}}});
async function guardedSave(closeAfter=false){
 if(actionBusy||!loaded)return false;
 const n=session, token=generation;
 if(markSync){await markSync.done;if(n!==session||token!==generation||!loaded||actionBusy||markSync)return false;}
 actionBusy=true;controls();
 try{const ok=await saveCurrent();if(!ok||n!==session||token!==generation)return false;
 if(dirty(n)){status('Des modifications supplémentaires sont en attente. Réessayez de fermer après la sauvegarde automatique.');return false;}
 if(closeAfter){close();autoKey=null;status('Éditeur fermé — dernier XML reçu enregistré dans Firebase.');}return true;
 }finally{actionBusy=false;controls();}
}
$('diagramClose').onclick=()=>guardedSave(true);
$('diagramDownload').onclick=async()=>{let xml;try{
 if(savedView&&!frame&&!dirty(session)){const n=session,snap=await getDocFromServer(ref(n));if(!savedView||session!==n)return;xml=await compositeMap(snap.data());if(!savedView||session!==n)return;}
 else xml=loaded?await captureXml():drafts.get(session);
 }catch(e){const msg='Téléchargement annulé : '+e.message;if(savedView&&$('diagramPdfStatus'))$('diagramPdfStatus').textContent=msg;else status(msg);return;}if(!xml)return;const url=URL.createObjectURL(new Blob([xml],{type:'application/xml'}));const a=document.createElement('a');a.href=url;a.download=`ECO5063-seance${session}-brouillon.drawio`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('diagramFull').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('diagramHost').requestFullscreen();}catch(e){status('Plein écran indisponible : '+e.message);}};
window.addEventListener('beforeunload',e=>{if(diagramHasDraft()){e.preventDefault();e.returnValue='';}});
