// Local display mode only: no writes, no change to the active classroom phase.
import {auth,$} from './common.js';
import {locked,panel,ids} from './assignments.js?v=66bis-revised2';
import {setSummaryTeam} from './shared-summary.js?v=34203';
import {bindGuideReaderPanel} from './tutor-guide-reader.js?v=34203';

const workspace=$('discussionWorkspace'), controls=$('discussionModes'), teamRow=$('discussionTeamRow'),
 teamButtons=$('discussionTeams'), resize=$('discussionResize'), width=$('discussionWidth'),
 widthValue=$('discussionWidthValue'), grid=$('summaryGrid');
let config=null, user=null, contextKey='', mode='collective', team=null, buttonKey='';
const modes=['collective','guided','solution'];
function available(){
 const n=Number(config?.session);
 return !!user&&auth.currentUser?.uid===user&&!$('dashboard').hidden&&[1,2,3].includes(n)&&Number(config.phaseSession)===n&&Number(config.phase)===7&&locked(config,n);
}
function orderedTeams(){return [...ids].sort((a,b)=>panel(config,a)-panel(config,b));}
function activate(next){
 if(!available()||!modes.includes(next))return;
 mode=next;render();
}
function selectTeam(next){
 if(!available()||mode==='collective'||!ids.includes(next))return;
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
 const enabled=available();
 if(!enabled){
  mode='collective';team=null;contextKey='';buttonKey='';teamButtons.replaceChildren();
 }
 controls.hidden=!enabled;
 workspace.dataset.mode=enabled?mode:'collective';
 for(const b of controls.querySelectorAll('[data-discussion-mode]'))b.setAttribute('aria-pressed',String(b.dataset.discussionMode===mode));
 const focused=enabled&&mode!=='collective';
 teamRow.hidden=!focused;resize.hidden=!enabled||mode!=='guided';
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
width.oninput=updateWidth;updateWidth();
