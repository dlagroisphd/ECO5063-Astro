import {setNavigationContext} from './diagram-navigation.js?v=342321';
import {stopReader,updateReader,readerEmpty} from './diagram-reader.js?v=34242';
import {checkpoint,checkpointCollection,mapRef,mapPhase,mapCheckpointOwner,checkpointLabel,restoreInTransaction} from './diagram-checkpoints.js?v=3424';
import {syncDiagramPdf} from './diagram-pdf.js?v=34242';
import {compositeMap} from './diagram-overlay.js?v=3424';
import {auth,db} from './common.js';
import {diagramSession,diagramPermission,diagramAutoOpen,diagramFinish,diagramOpenNow,diagramHasDraft,clearDiagrams,diagramSavedView,diagramLeaveAnnotations} from './diagram-admin.js?v=34242';
import {locked,ids} from './assignments.js?v=66bis-revised2';
import {doc,onSnapshot,runTransaction} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const $=id=>document.getElementById(id), settings=doc(db,'settings','current');
const ready=c=>locked(c)&&c.phase===8&&c.phaseSession===c.session&&ids.every(t=>typeof c.captains?.[t]==='string');
const active=c=>ready(c)&&c.diagramTurn?.session===c.session?c.diagramTurn:null;
const order=c=>ids.slice().sort((a,b)=>c.panelAssignments['s'+c.session].panels[a]-c.panelAssignments['s'+c.session].panels[b]);
const sameTurn=(a,b)=>a===b||!!a&&!!b&&["session","owner","index","token","released","resumeTeam"].every(k=>a[k]===b[k]);
let cfg=null, roster=[], busy=false, startAttempt="", studentUid=null, studentMember=null;
let tutorViewKey='', tutorAnnotating=false;
const tutorCanAnnotate=t=>!!t&&ids.includes(t.owner);
function tutorLiveMessage(message){const el=$('mapLiveRevision');if(el)el.textContent=message;}
function tutorViewState(c,t){
 const key=tutorCanAnnotate(t)?c.session+':'+t.token:'';
 if(key!==tutorViewKey){tutorViewKey=key;tutorAnnotating=false;}
 return {available:!!key,annotating:!!key&&tutorAnnotating};
}
async function chooseTutorView(annotate){
 if(busy||!cfg||!tutorCanAnnotate(active(cfg))||tutorAnnotating===annotate)return;
 const key=tutorViewKey;busy=true;
 // Disable both mode controls during capture/saving. A failed save leaves the
 // annotations editor visible; it cannot be silently replaced by the viewer.
 $('mapFollowMode').disabled=true;$('mapAnnotateMode').disabled=true;
 try{
  if(!annotate&&(!await diagramLeaveAnnotations()||diagramHasDraft()))throw Error('Annotations non sauvegardées. Validez la saisie et réessayez.');
  if(!cfg||key!==tutorViewKey||!tutorCanAnnotate(active(cfg)))return;
  tutorAnnotating=annotate;$('turnNotice').textContent='';
 }catch(e){$('turnNotice').textContent=e.message;}finally{busy=false;if(cfg)syncTutorTurn(cfg,roster);}
}
function describe(c,t){if(!t)return 'Carte non ouverte.';if(t.owner==='closed')return 'Carte terminée — lecture seule.';if(t.owner==='tutor')return 'Main au tuteur.'+(t.resumeTeam?' Tour de l’équipe '+t.resumeTeam+' suspendu.':'');return `Tour de l’équipe ${t.owner} — panneau ${c.panelAssignments['s'+c.session].panels[t.owner]}${t.released?' — terminé, en attente du tuteur':''}.`;}
export function stopTutorTurn(){syncDiagramPdf(0);watchLog(0);watchCheckpoints(0);setNavigationContext(0);viewer(0,false);diagramSavedView(false);tutorViewKey="";tutorAnnotating=false;cfg=null;roster=[];startAttempt="";}
export function syncTutorTurn(c,m){
 if(!$('turnTake'))return;cfg=c;roster=m;const t=active(c), sequence=ready(c)?order(c):[], edit=t?.owner==='tutor'&&!t.released;
 const {available:canAnnotate,annotating:annotate}=tutorViewState(c,t);
 const valid=ready(c)&&ids.every(x=>m.some(y=>y.uid===c.captains[x]&&y.team===x));
 $('diagramSetup').hidden=!(c.phase===8&&c.phaseSession===c.session);
 setNavigationContext(t?c.session:0);syncDiagramPdf(t?c.session:0);watchLog(t?c.session:0);renderLog();
 diagramPermission(edit||annotate,t?.token,false,annotate);$('diagramHost').hidden=!(edit||annotate);
 diagramSavedView(canAnnotate&&!annotate);
 $('mapTutorInteraction').hidden=!canAnnotate;
 $('mapFollowMode').disabled=busy;$('mapAnnotateMode').disabled=busy;
 $('mapFollowMode').setAttribute('aria-pressed',String(canAnnotate&&!annotate));
 $('mapAnnotateMode').setAttribute('aria-pressed',String(annotate));
 if(annotate)tutorLiveMessage('Suivi en pause pendant les annotations.');
 $('diagramHint').textContent=annotate?'Mode annotations seulement : le capitaine conserve la main. Les concepts et liens sont verrouillés. Glissez un repère depuis « Annoter la carte ». Validez la saisie, puis cliquez sur « Suivi en direct » pour sauvegarder les annotations et retrouver automatiquement la dernière carte.':'Glissez les concepts, les liens et les annotations depuis la palette. Suppr pour retirer manuellement un repère. Aucun PDF tant qu’il reste des annotations. Validez la saisie avant de céder la main.';
 viewer(c.session,!!t&&!edit&&!annotate);
 if((edit||annotate)&&!busy)diagramAutoOpen();
 $('turnTake').disabled=busy||!t||edit;$('turnTake').classList.toggle('turnActive',edit);$('turnTake').setAttribute('aria-pressed',String(edit));
 sequence.concat(['','','']).slice(0,3).forEach((team,i)=>{const b=$('turnTeam'+i), name=m.find(y=>y.uid===c.captains?.[team])?.name||'Capitaine non trouvé';b.textContent=team?'Équipe '+team+' · '+name:'Équipe';b.title=b.textContent;const selected=t?.owner===team&&!t.released;b.classList.toggle('turnActive',selected);b.setAttribute('aria-pressed',String(selected));b.disabled=busy||!team||!t||t.owner==='closed'||selected||!valid;});
 $('turnEnd').disabled=busy||!t||t.owner==='closed'||(t.owner!=='tutor'&&!t.released);
 if(!ready(c)){startAttempt='';if(!$('diagramSetup').hidden)$('turnNotice').textContent='Équipes, panneaux et capitaines requis.';}
 else if(!t&&valid&&!busy&&startAttempt!==String(c.session)){startAttempt=String(c.session);change('start');}
 else if(!t&&!valid)$('turnNotice').textContent='En attente des capitaines.';
 $('turnRetry').hidden=!!t||!valid||busy;watchCheckpoints(mapPhase(c,c.session)?c.session:0);paintCheckpointButtons();

}
async function change(kind,team){if(busy||!cfg)return;busy=true;const old=active(cfg),session=cfg.session;try{
 if(kind==='take'&&old?.owner==='closed'&&!confirm('Réouvrir la carte terminée pour reprendre la main ?'))return;
 if(diagramOpenNow()&&!await diagramFinish())return;if(diagramHasDraft())throw Error('Brouillon local non sauvegardé.');
 if((kind==='take'||kind==='give')&&ids.includes(old?.owner)&&!old.released&&!confirm('Transfert forcé : le capitaine peut avoir des modifications non sauvegardées. Continuer ?'))return;
 await runTransaction(db,async tx=>{const c=(await tx.get(settings)).data(),t=active(c);if(!ready(c)||c.resetting===true||c.session!==session||!sameTurn(t,old))throw Error('État du tour modifié. Réessayez.');let owner,index=t?.index??-1,resumeTeam=null;const map=kind==='start'?null:await tx.get(mapRef(session));
 if(kind==='start'){if(t)throw Error('Carte déjà ouverte');owner='tutor';}
 else if(kind==='give'){if(!map.exists())throw Error('Attendez la première sauvegarde de la carte cumulative avant de céder la main.');if(!t||t.owner==='closed'||!ids.includes(team)||(t.owner===team&&!t.released))throw Error('Tour non autorisé');const member=await tx.get(doc(db,'members',c.captains[team]));if(!member.exists()||member.data().team!==team)throw Error('Capitaine non valide');owner=team;index=order(c).indexOf(team);}
 else if(kind==='take'){if(!t||t.owner==='tutor')throw Error('Carte non ouverte ou déjà au tuteur');owner='tutor';}
 else{if(!map.exists())throw Error('Carte non initialisée.');if(!t||(t.owner!=='tutor'&&!t.released))throw Error('Tour non terminé');owner='closed';}
 if(kind!=='start'&&map.exists()){checkpoint(tx,session,map.data(),kind==='end'?'close':'transfer',mapCheckpointOwner(t),owner,auth.currentUser.uid);}tx.update(settings,{diagramTurn:{session,owner,index,token:crypto.randomUUID(),released:false,resumeTeam}});});$('turnNotice').textContent='';
 }catch(e){$('turnNotice').textContent=e.message;}finally{busy=false;if(cfg)syncTutorTurn(cfg,roster);}}
if($('turnTake')){ $('mapFollowMode').onclick=()=>chooseTutorView(false);$('mapAnnotateMode').onclick=()=>chooseTutorView(true); $('turnRetry').onclick=()=>{startAttempt=String(cfg.session);change('start');};for(const [id,k] of [['turnTake','take'],['turnEnd','end']])$(id).onclick=()=>change(k);for(let i=0;i<3;i++)$('turnTeam'+i).onclick=()=>{if(cfg&&ready(cfg))change('give',order(cfg)[i]);};}
let viewStop=null,viewKey='',viewGeneration=0,viewSequence=0;
function viewer(n,enabled){
 const key=enabled?String(n):'';
 if(key===viewKey)return;
 viewKey=key;viewStop?.();viewStop=null;
 const g=++viewGeneration;stopReader();
 if(!enabled)return;
 tutorLiveMessage('En attente de la carte…');
 viewStop=onSnapshot(doc(db,'conceptMaps','s'+n),{includeMetadataChanges:true},async s=>{
  if(g!==viewGeneration)return;const seq=++viewSequence;
  if(s.exists()){try{const d=s.data(),xml=await compositeMap(d);if(g===viewGeneration&&seq===viewSequence){
    const revision=Number.isSafeInteger(d.revision)?d.revision:null;
    const confirmed=!s.metadata?.fromCache&&!s.metadata?.hasPendingWrites;
    if(!confirmed)tutorLiveMessage('Synchronisation en attente…');
    else if(revision!==null)tutorLiveMessage('Rév. '+revision+' reçue');
    updateReader(n,xml,fallback=>{if(g===viewGeneration&&seq===viewSequence&&confirmed&&revision!==null)tutorLiveMessage('Rév. '+revision+(fallback?' · visionneuse':' affichée'));});
   }}catch(e){if(g===viewGeneration&&seq===viewSequence){readerEmpty(n,e.message);tutorLiveMessage('Carte indisponible');}}}
  else {readerEmpty(n,'En attente de la première sauvegarde du tuteur.');tutorLiveMessage('En attente de la première sauvegarde');}
 },e=>{if(g===viewGeneration){readerEmpty(n,'Visualisation indisponible : '+e.message);tutorLiveMessage('Connexion indisponible');}});
}
export function syncStudentTurn(uid,m,c){if(!$('studentDiagram'))return;studentUid=uid;studentMember=m;cfg=c;const t=active(c),visible=!!uid&&!!t&&ids.includes(m?.team),edit=visible&&t.owner===m.team&&!t.released&&c.captains[m.team]===uid;$('studentDiagram').hidden=!visible;setNavigationContext(visible?c.session:0);syncDiagramPdf(visible?c.session:0);diagramPermission(edit,t?.token,true);if(!visible){viewer(0,false);if(!uid)clearDiagrams();return;}diagramSession(c.session);$('studentTurnStatus').textContent=describe(c,t)+(edit?' Vous êtes le capitaine actif.':' Lecture seule.');$('diagramHost').hidden=!edit;$('turnRelease').hidden=!edit;$('turnRelease').disabled=busy;viewer(c.session,!edit);if(edit&&!busy)diagramAutoOpen();}
if($('turnRelease'))$('turnRelease').onclick=async()=>{if(busy)return;busy=true;const t=active(cfg),uid=studentUid,team=studentMember?.team;try{if(!t||t.owner!==team||cfg.captains[team]!==uid)throw Error('Tour non autorisé');if(!confirm('Terminer votre tour ? Validez le texte de chaque boîte avant de continuer.'))return;if(!await diagramFinish())return;await runTransaction(db,async tx=>{const c=(await tx.get(settings)).data();if(c.diagramTurn?.token!==t.token||c.diagramTurn.released||c.captains[team]!==uid)throw Error('Tour modifié');tx.update(settings,{'diagramTurn.released':true});});$('studentTurnNotice').textContent='Tour terminé. Le tuteur peut attribuer la main.';}catch(e){$('studentTurnNotice').textContent=e.message;}finally{busy=false;syncStudentTurn(studentUid,studentMember,cfg);}};

let logStop=null,logSession=0,logData=null,logError='',logGeneration=0;
function renderLog(){const el=$('diagramLogRows');if(!el)return;el.replaceChildren();if(logError){el.textContent=logError;return;}const entries=Object.values(logData||{}).filter(e=>e?.at?.toDate&&Number.isInteger(e.revision)).sort((a,b)=>b.revision-a.revision).slice(0,4);if(!entries.length){el.textContent=logSession?'Aucune sauvegarde journalisée pour cette séance.':'En attente de l’activation de la carte.';return;}for(const e of entries){const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:minmax(145px,auto) 1fr auto;gap:12px;padding:3px 0;font-variant-numeric:tabular-nums';const name=e.tutor?'Tuteur':roster.find(m=>m.uid===e.uid)?.name||'Étudiant (nom indisponible)';for(const value of [e.at.toDate().toLocaleString('fr-CA',{timeZone:'America/Toronto',hour12:false}),name,'Rév. '+e.revision]){const span=document.createElement('span');span.textContent=value;row.append(span);}el.append(row);}}
function watchLog(n){if(n===logSession)return;const panel=$('diagramLog');if(panel)panel.open=false;logStop?.();logStop=null;logSession=n;logData=null;logError='';const g=++logGeneration;renderLog();if(!n)return;logStop=onSnapshot(doc(db,'conceptMapLogs','s'+n),{includeMetadataChanges:true},s=>{if(g!==logGeneration||s.metadata.hasPendingWrites||s.metadata.fromCache)return;logData=s.data()||{};logError='';renderLog();},e=>{if(g!==logGeneration)return;logError='Journal indisponible : '+e.message;renderLog();});}

// History is mounted only in the tutor's phase-8 panel; server confirmed
// snapshots are the sole source for selecting/downloading a restore point.
let pointStop=null,pointSession=0,pointEpoch=0,points=[],pointsVerified=false,pointNotice='';
const pointsRoot=$('mapCheckpoints');
const pointSelect=()=>$('mapCheckpointSelect');
const selectedPoint=()=>points.find(p=>p.id===pointSelect()?.value);
const pointTime=p=>p?.at?.toDate?.().toLocaleString('fr-CA',{timeZone:'America/Toronto',hour12:false})||'Date indisponible';
function pointStatus(s){pointNotice=s;const el=$('mapCheckpointStatus');if(el){el.textContent=s;el.hidden=!s;}}
function pointContext(){return !!pointsRoot&&pointSession&&mapPhase(cfg,pointSession)&&!!auth.currentUser&&!$('dashboard').hidden;}
function paintCheckpointButtons(){
 if(!pointsRoot)return;
 const active=pointContext(),p=active&&pointsVerified&&selectedPoint(),t=active&&cfg.diagramTurn;pointSelect().disabled=!active||!pointsVerified||!points.length||busy;
 $('mapCheckpointCreate').disabled=!active||!pointsVerified||busy||!t;
 $('mapCheckpointDownload').disabled=!p||busy;
 $('mapCheckpointRestore').disabled=!p||busy||t?.owner!=='tutor'||t?.released===true;
 const hint=$('mapCheckpointHint');
 hint.textContent=t?.owner==='tutor'&&!t?.released?'La restauration conserve également une copie de la carte actuelle.':'Pour restaurer, reprenez la main.';
}
function renderPoints(){
 if(!pointsRoot)return;
 const select=pointSelect(),previous=select.value;
 select.replaceChildren(new Option(pointsVerified?'Choisir un point de restauration':'Vérification sur le serveur…',''));
 for(const p of points)select.add(new Option(pointTime(p)+' — '+checkpointLabel(p),p.id));
 select.value=points.some(p=>p.id===previous)?previous:'';
 $('mapCheckpointCount').textContent=pointsVerified?' · '+points.length:'';
 select.disabled=!pointsVerified||!points.length||busy;
 paintCheckpointButtons();
}
function watchCheckpoints(n){
 if(!pointsRoot||n===pointSession)return;
 pointStop?.();pointStop=null;pointSession=n;points=[];pointsVerified=false;pointEpoch++;
 pointsRoot.hidden=!n;pointsRoot.open=false;pointStatus('');renderPoints();
 if(!n)return;
 const epoch=pointEpoch,uid=auth.currentUser?.uid;
 pointStop=onSnapshot(checkpointCollection(n),{includeMetadataChanges:true},s=>{
  if(epoch!==pointEpoch||auth.currentUser?.uid!==uid)return;
  if(s.metadata.fromCache||s.metadata.hasPendingWrites){points=[];pointsVerified=false;renderPoints();if(!busy)pointStatus('Connexion au serveur en attente.');return;}
  points=s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>(b.at?.toMillis?.()||0)-(a.at?.toMillis?.()||0)||b.revision-a.revision);
  pointsVerified=true; if(!busy&&(!pointNotice||pointNotice==='Connexion au serveur en attente.'||pointNotice==='Aucun point enregistré pour cette séance.'))pointStatus(points.length?'':'Aucun point enregistré pour cette séance.');renderPoints();
 },e=>{if(epoch!==pointEpoch)return;points=[];pointsVerified=false;pointStatus('Points indisponibles : '+e.message);renderPoints();});
}
if(pointsRoot){
 pointSelect().onchange=paintCheckpointButtons;
 $('mapCheckpointCreate').onclick=async()=>{
  if(!pointContext()||busy||!pointsVerified)return;
  const n=pointSession,epoch=pointEpoch,uid=auth.currentUser.uid;
  busy=true;renderPoints();if(cfg)syncTutorTurn(cfg,roster);pointStatus('Création du point…');
  try{
   await runTransaction(db,async tx=>{
    const [cs,ms]=await Promise.all([tx.get(settings),tx.get(mapRef(n))]);const c=cs.data(),m=ms.data();
    if(epoch!==pointEpoch||auth.currentUser?.uid!==uid||!mapPhase(c,n)||c.diagramTurn?.session!==n)throw Error('La séance ou la connexion a changé.');
    if(!m)throw Error('Aucune carte sauvegardée.');
    checkpoint(tx,n,m,'manual',mapCheckpointOwner(c.diagramTurn),mapCheckpointOwner(c.diagramTurn),uid);
   });
   if(epoch===pointEpoch)pointStatus('Point créé à partir de la dernière sauvegarde Firebase.');
  }catch(e){if(epoch===pointEpoch)pointStatus('Échec : '+e.message);}
  finally{busy=false;if(cfg)syncTutorTurn(cfg,roster);renderPoints();}
 };
 $('mapCheckpointDownload').onclick=async()=>{
  const p=selectedPoint();if(!pointContext()||busy||!pointsVerified||!p)return;
  let xml;try{xml=await compositeMap(p);}catch(e){pointStatus('Téléchargement interrompu : '+e.message);return;}
  const url=URL.createObjectURL(new Blob([xml],{type:'application/xml'})),a=document.createElement('a');
  a.href=url;a.download='ECO5063-seance'+pointSession+'-revision'+p.revision+'-'+p.reason+'.drawio';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 $('mapCheckpointRestore').onclick=async()=>{
  const p=selectedPoint(),t=cfg?.diagramTurn;
  if(!pointContext()||busy||!pointsVerified||!p||t?.owner!=='tutor'||t.released)return;
  if(!confirm('Restaurer le point du '+pointTime(p)+' ('+checkpointLabel(p)+') ? Le dernier état actuel sera sauvegardé avant le remplacement. Seule la carte de cette séance sera modifiée.'))return;
  const n=pointSession,epoch=pointEpoch,uid=auth.currentUser.uid,token=t.token,newToken=crypto.randomUUID();
  busy=true;renderPoints();if(cfg)syncTutorTurn(cfg,roster);pointStatus('Sauvegarde de la carte actuelle…');
  try{
   if(diagramOpenNow()&&!await diagramFinish())throw Error('Sauvegarde Draw.io impossible. Validez le texte et réessayez.');
   if(diagramHasDraft())throw Error('Brouillon local non sauvegardé.');
   if(epoch!==pointEpoch||auth.currentUser?.uid!==uid)throw Error('La séance ou la connexion a changé.');
   const result=await runTransaction(db,tx=>{
    if(epoch!==pointEpoch||auth.currentUser?.uid!==uid)throw Error('La séance ou la connexion a changé.');
    return restoreInTransaction(tx,n,p.id,token,uid,newToken);
   });
   if(epoch!==pointEpoch||auth.currentUser?.uid!==uid)return;
   // Avoid reopening against the old lease while the settings listener catches up.
   if(cfg?.session===n&&cfg.diagramTurn?.token===token)cfg={...cfg,diagramTurn:result.turn};
   pointStatus(result.unchanged?'Ce point correspond déjà à la carte actuelle.':'Carte restaurée — révision '+result.revision+'. Une copie de l’ancien état a été conservée.');
   // If the existing editor was closed for a no-op, enable the same lease again.
   if(result.unchanged)diagramPermission(false,null);
  }catch(e){if(epoch===pointEpoch){pointStatus('Restauration interrompue : '+e.message);if(!diagramHasDraft())diagramPermission(false,null);}}
  finally{busy=false;if(cfg)syncTutorTurn(cfg,roster);renderPoints();}
 };
}
