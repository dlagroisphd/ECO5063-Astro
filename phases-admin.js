import {checkpoint,mapRef,mapCheckpointOwner} from './diagram-checkpoints.js?v=352';
import {diagramOpenNow,diagramFinish,diagramHasDraft} from './diagram-admin.js?v=352';
import {assignment,validAssignment,locked,panel,label,ids} from './assignments.js?v=66bis-revised2';
import {auth,db,$,fail,status} from './common.js';
import {doc,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {phases,phaseOf,phaseDefinition,phaseNumber,nextPhase,preserveWorkbook} from './phase-plan.js?v=352';
let latest=null,busy=false;
const validTimer=c=>!!c?.timer&&c.timer.planVersion===2&&c.timer.session===c.session && c.timer.phase===phaseOf(c) && Number.isFinite(c.timer.remainingMs);
const remaining=(t,now=Date.now())=>t.remainingMs-(t.running&&t.anchor?.toMillis?Math.max(0,now-t.anchor.toMillis()):0);
function tick(){const n=phaseOf(latest),el=$('timerDisplay');if(!el)return;const active=!!latest&&!!phaseDefinition(n); $('timerBox').hidden=!active;if(!active)return;const t=validTimer(latest)?latest.timer:null;const ms=t?remaining(t):phaseDefinition(n).minutes*60000;const sec=Math.ceil(Math.abs(ms)/1000);el.textContent=(ms<0?'+':'')+`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;el.style.color=ms<=0?'#ffadad':'#e4c68b';$('timerState').textContent=!t?'Chronomètre non démarré':(ms<=0?'Temps prévu écoulé — ':'')+(t.running?'En cours':'En pause');}
setInterval(tick,250);
export function archiveAccess(c,now=Date.now()){
 const t=c?.timer; const active=phaseOf(c)===6 && validTimer(c) && t?.session===c.session && t.phase===6 && Number.isFinite(t.researchMs);
 const elapsed=active?t.researchMs+(t.running&&t.anchor?.toMillis?Math.max(0,now-t.anchor.toMillis()):0):0;
 const left=Math.max(0,600000-elapsed);
 const auto=locked(c)&&active&&c.teamsLocked===true&&c.archiveMode==='auto';
 return {open:auto&&left===0,waiting:auto&&left>0,left};
}
export function archiveMessage(c){const a=archiveAccess(c);const sec=Math.ceil(a.left/1000);return a.open?'Nouvelles révélations autorisées.':a.waiting?`Archives accessibles dans ${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}.`:'Nouvelles révélations verrouillées.';}
const fresh=(session,phase,running=true)=>({session,phase,planVersion:2,remainingMs:phaseDefinition(phase).minutes*60000,researchMs:0,running,anchor:serverTimestamp()});
const clock=m=>`${Math.floor(m/60)}h${String(m%60).padStart(2,'0')}`;
export function renderPhases(config,visible,admin=false){
 const root=$('phasePanel');root.hidden=!visible;if(!visible){latest=null;tick();return;}latest=config;tick();
 const n=phaseOf(config);$('phaseHeading').textContent=!config?'Chargement…':`Séance ${config.session} — ${n===0?'En attente du démarrage':n===9?'Séance terminée':`Phase ${phaseNumber(n)}/${phases.length} : ${phaseDefinition(n).name}`}`;
 $('phaseInstruction').textContent=!!phaseDefinition(n)?phaseDefinition(n).instruction:n===9?'La séance est terminée.':'Le tuteur donnera le signal de départ.';
 const list=$('phaseList');list.replaceChildren();let minute=750;
 phases.forEach(({id,name,minutes:duration},i)=>{const p=document.createElement('div'),done=phaseNumber(n)>i+1;p.className='phaseRow'+(n===id?' phaseActive':done?' phaseDone':'');const a=document.createElement('span'),b=document.createElement('span');a.textContent=`${done?'✓ ':''}${i+1}. ${name}`;b.textContent=`${clock(minute)}–${clock(minute+duration)} · ${duration} min`;minute+=duration;p.append(a,b);if(n===id)p.setAttribute('aria-current','step');list.append(p);});
 if(admin){const active=!!phaseDefinition(n);for(const id of ['timerToggle','timerPlus1','timerPlus5','timerMinus1','timerReset'])$(id).disabled=busy||!active;$('timerToggle').textContent=validTimer(config)&&config.timer.running?'Mettre en pause':validTimer(config)?'Reprendre':'Démarrer le chronomètre';$('phasePrev').disabled=busy||!config||n===0;$('phaseNext').disabled=busy||!config||n===9;$('phaseReset').disabled=busy||!config||n===0;$('phaseNext').textContent=n===0?'Démarrer la séance':n===8?'Terminer la séance':'Phase suivante';}
}
export function initPhaseControls(){
 async function change(delta){$('phaseLocal').textContent='';if(busy||!latest||!auth.currentUser)return;const session=latest.session,old=phaseOf(latest),turnToken=latest.diagramTurn?.token,target=nextPhase(old,delta);if(target===null)return;if(delta===0&&!confirm('Revenir à l’état avant démarrage ? Les crédits et documents sont conservés.'))return;if(old===6&&target===5&&!confirm('Les réponses sont-elles toutes sauvegardées ? La rédaction sera suspendue pendant la pause, puis reprendra pour la mise en commun.'))return;if(old===7&&target===8&&!confirm("Toutes les équipes ont-elles terminé et sauvegardé leurs corrections ? La rédaction sera verrouillée."))return;busy=true;renderPhases(latest,true,true);try{if(old===8&&target!==8){const turn=latest.diagramTurn;if(target===9&&turn&&ids.includes(turn.owner)&&!turn.released&&!confirm('Un capitaine a encore la main. Terminer la séance avec la dernière carte enregistrée ?'))return;if(diagramOpenNow()&&!await diagramFinish())throw Error('Impossible de sauvegarder la carte : validez les modifications dans Draw.io, puis réessayez.');if(diagramHasDraft())throw Error('Un brouillon Draw.io local doit être sauvegardé avant de terminer.');}await runTransaction(db,async tx=>{const ref=doc(db,'settings','current'),s=await tx.get(ref),c=s.data();if(c.session!==session||phaseOf(c)!==old)throw Error('La séance ou la phase a changé. Réessayez.');if(c.resetting||target===6&&!locked(c))throw Error("Verrouillez les attributions des panneaux avant la recherche.");if(old===8&&target===9&&c.diagramTurn?.token!==turnToken)throw Error('Le tour a changé. Réessayez.');if(target===8||old===8&&target===9){const map=(await tx.get(mapRef(session))).data();if(map)checkpoint(tx,session,map,target===8?'start':'end',mapCheckpointOwner(c.diagramTurn),target===8?(mapCheckpointOwner(c.diagramTurn)||'tutor'):'',auth.currentUser.uid);}tx.update(ref,{phase:target,phaseSession:session,...(target===7||target===8?{summaryReleased:{...(c.summaryReleased||{}),["s"+session]:true}}:{}),...(!preserveWorkbook(old,target)?{workbookOpen:false}:{}),timer:phaseDefinition(target)?fresh(session,target):null,archivesOpen:false,archiveMode:target===6?'auto':'locked',...(target===6?{teamsLocked:true,helpEpoch:serverTimestamp()}:{})});});status('Phase enregistrée.');}catch(e){$('phaseLocal').textContent=e.message||String(e);fail(e);}finally{busy=false;if(latest)renderPhases(latest,true,true);}}
 async function edit(action){$('phaseLocal').textContent='';if(busy||!latest||!auth.currentUser)return;const session=latest.session,n=phaseOf(latest);if(!phaseDefinition(n))return;busy=true;renderPhases(latest,true,true);try{await runTransaction(db,async tx=>{const ref=doc(db,'settings','current'),snap=await tx.get(ref),c=snap.data();if(c.session!==session||phaseOf(c)!==n)throw Error('La phase a changé. Réessayez.');const t=validTimer(c)?c.timer:null;const now=Date.now();let ms=t?remaining(t,now):phaseDefinition(n).minutes*60000;
 // researchMs is the effective archive clock, including the tutor's time adjustments.
 // Preserve an already reached reveal threshold; only manual locking may suspend new reveals.
 let researchMs=n===6&&t?(Number.isFinite(t.researchMs)?t.researchMs:0)+(t.running&&t.anchor?.toMillis?Math.max(0,now-t.anchor.toMillis()):0):0;
 let running=t?.running===true;
 if(action==='toggle')running=!running;
 else if(action==='reset'){
  ms=phaseDefinition(n).minutes*60000;
  if(n===6&&researchMs<600000)researchMs=0;
 }else{
  const delta=action*60000;ms+=delta;
  if(n===6&&researchMs<600000)researchMs-=delta;
 }
 tx.update(ref,{timer:{session,phase:n,planVersion:2,remainingMs:ms,researchMs,running,anchor:serverTimestamp()}});});status('Chronomètre enregistré.');}catch(e){$('phaseLocal').textContent=e.message||String(e);fail(e);}finally{busy=false;if(latest)renderPhases(latest,true,true);}}
 $('timerToggle').onclick=()=>edit('toggle');$('timerPlus1').onclick=()=>edit(1);$('timerPlus5').onclick=()=>edit(5);$('timerMinus1').onclick=()=>edit(-1);$('timerReset').onclick=()=>edit('reset');
 $('phasePrev').onclick=()=>change(-1);$('phaseNext').onclick=()=>change(1);$('phaseReset').onclick=()=>change(0);
}
