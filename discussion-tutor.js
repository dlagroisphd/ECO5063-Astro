// Display modes do not change the classroom phase. Private checklist persists independently.
import {auth,$} from './common.js';
import {locked,panel,ids} from './assignments.js?v=66bis-revised2';
import {setSummaryTeam} from './shared-summary.js?v=342044';
import {bindGuideReaderPanel} from './tutor-guide-reader.js?v=342041';

import {syncTutorProgress} from './tutor-progress.js?v=342041';

const workspace=$('discussionWorkspace'), toggle=$('discussionToggle'), body=$('discussionBody'), controls=$('discussionModes'), teamRow=$('discussionTeamRow'),
 teamButtons=$('discussionTeams'), resize=$('discussionResize'), width=$('discussionWidth'),
 widthValue=$('discussionWidthValue'), grid=$('summaryGrid'),
 full=$('discussionFull'), fullStatus=$('discussionFullStatus'), reader=$('guideReaderSetup');
let config=null, user=null, contextKey='', mode='collective', team=null, buttonKey='', expanded=false, visibleKey='';
const modes=['collective','guided','solution'];
let fullBusy=false;
function showFullStatus(message){
 fullStatus.textContent=message;fullStatus.hidden=!message;
}
function fullscreenState(checkAvailability=true){
 const working=document.fullscreenElement===workspace;
 full.textContent=working?'Quitter le plein écran':'Plein écran — tuteur';
 full.setAttribute('aria-pressed',String(working));
 // An async request may complete just after a session/phase change.
 if(checkAvailability!==false&&working&&(!available()||!expanded))leaveWorkFullscreen();
}
function leaveWorkFullscreen(){
 if(document.fullscreenElement!==workspace||fullBusy)return;
 fullBusy=true;
 Promise.resolve().then(()=>{
  if(document.fullscreenElement===workspace)return document.exitFullscreen();
 }).catch(e=>showFullStatus('Impossible de quitter le plein écran : '+(e.message||e))).finally(()=>{fullBusy=false;fullscreenState(false);});
}
full.onclick=async()=>{
 if(fullBusy||!available()||!expanded)return;
 fullBusy=true;showFullStatus('');
 try{
  if(document.fullscreenElement===workspace)await document.exitFullscreen();
  else if(!document.fullscreenElement){
   if(typeof workspace.requestFullscreen!=='function')throw Error('Plein écran non disponible dans ce navigateur.');
   await workspace.requestFullscreen();
  }
 }catch(e){showFullStatus('Plein écran indisponible : '+(e.message||e));}
 finally{fullBusy=false;fullscreenState();}
};
document.addEventListener('fullscreenchange',fullscreenState);

function summaryAvailable(){
 const n=Number(config?.session);
 return !!user&&auth.currentUser?.uid===user&&!$('dashboard').hidden&&[1,2,3].includes(n)&&Number(config.phaseSession)===n&&Number(config.phase)>=7&&config.resetting!==true&&locked(config,n);
}
function available(){return summaryAvailable()&&Number(config.phase)===7;}
function renderDisclosure(){
 const visible=summaryAvailable();
 const key=visible?user+'/'+Number(config.session):'';
 // Reset expansion only on a new session, sign-out or loss of availability.
 if(key!==visibleKey){visibleKey=key;expanded=false;}
 workspace.hidden=!visible;
 body.hidden=!visible||!expanded;
 toggle.textContent=expanded?'Réduire la synthèse collective':'Ouvrir la synthèse collective';
 toggle.setAttribute('aria-expanded',String(visible&&expanded));
 if(!visible||!expanded)leaveWorkFullscreen();
}
toggle.onclick=()=>{
 if(!summaryAvailable())return;
 expanded=!expanded;
 render();
};
function orderedTeams(){return [...ids].sort((a,b)=>panel(config,a)-panel(config,b));}
function activate(next){
 if(!available()||!expanded||!modes.includes(next))return;
 mode=next;render();
}
function selectTeam(next){
 if(!available()||!expanded||mode==='collective'||!ids.includes(next))return;
 if(next!==team){team=next;grid.scrollTop=0;}
 render();
}
function renderTeamButtons(){
 const list=orderedTeams(), key=list.map(t=>t+':'+panel(config,t)).join('|');
 if(key!==buttonKey){
  buttonKey=key;teamButtons.replaceChildren();
  for(const t of list){
   const b=document.createElement('button');b.type='button';b.dataset.discussionTeam=t;
   b.textContent='Panneau '+panel(config,t)+' · Équipe '+t;
   b.onclick=()=>selectTeam(t);teamButtons.append(b);
  }
 }
 for(const b of teamButtons.children)b.setAttribute('aria-pressed',String(b.dataset.discussionTeam===team));
}
function render(){
 renderDisclosure();
 const enabled=available();
 if(!enabled){
  mode='collective';team=null;contextKey='';buttonKey='';teamButtons.replaceChildren();
 }
 if(!enabled){showFullStatus('');leaveWorkFullscreen();}
 controls.hidden=!enabled;
 workspace.dataset.mode=enabled?mode:'collective';
 for(const b of controls.querySelectorAll('[data-discussion-mode]'))b.setAttribute('aria-pressed',String(b.dataset.discussionMode===mode));
 syncTutorProgress(enabled?user:null,enabled?Number(config.session):null);
 const focused=enabled&&(mode==='guided'||mode==='solution');
 reader.hidden=!focused;teamRow.hidden=!focused;resize.hidden=!enabled||mode!=='guided';
 if(focused){
  const list=orderedTeams();if(!list.includes(team))team=list[0];
  renderTeamButtons();
  const p=panel(config,team);
  setSummaryTeam(team);
  // The reference panel is the actual locked assignment, never the team number.
  bindGuideReaderPanel(Number(config.session),p);
 }else{
  setSummaryTeam(null);
  bindGuideReaderPanel(null,null);
 }
}
export function syncTutorDiscussion(uid,c){
 user=uid;config=c;
 if(available()){
  const key=user+'/'+Number(c.session)+'/'+ids.map(t=>panel(c,t)).join(',');
  if(key!==contextKey){
   contextKey=key;team=orderedTeams()[0];mode='collective';grid.scrollTop=0;
  }
 }
 render();
}
for(const b of controls.querySelectorAll('[data-discussion-mode]'))b.onclick=()=>activate(b.dataset.discussionMode);
function updateWidth(){
 const value=Math.max(35,Math.min(65,Number(width.value)||50));
 workspace.style.setProperty('--discussion-left-track',value+'fr');
 workspace.style.setProperty('--discussion-right-track',(100-value)+'fr');
 widthValue.textContent=value+' / '+(100-value)+' %';
}
width.oninput=updateWidth;updateWidth();renderDisclosure();fullscreenState();
