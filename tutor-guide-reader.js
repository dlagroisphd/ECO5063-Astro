import {$} from './common.js';
import {appendGuideInline,appendGuideLatex} from './tutor-guide-latex.js?v=34204';
import {makeProgressCheck,updateProgressGuide,resetProgressGuides} from './tutor-progress.js?v=34204';
import {typeset} from './rich-editor.js?v=57quater';

// Only server-verified guides passed by the admin-only import module are held here.
// No persistence, shared/student data, or export of the reference text.
const records=new Map();
const details=$('guideReaderDetails'), selector=$('guideReaderSession'), panels=$('guideReaderPanels'),
 questions=$('guideReaderQuestions'), title=$('guideReaderTitle'), content=$('guideReaderContent'),
 status=$('guideReaderStatus'), tools=$('guideReaderTools'), expand=$('guideExpandAll'), collapse=$('guideCollapseAll');
let activeSession=1,sessionMode='active',panelNumber=null,uid=null,renderKey=null,bound=null;
const element=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e;};
const selectedSession=()=>bound?bound.session:(sessionMode==='active'?activeSession:Number(sessionMode));
const ensurePanel=g=>{
 const list=g.sections.filter(s=>s.kind==='panel');
 return bound?list.find(p=>p.panel===bound.panel):(list.find(p=>p.panel===panelNumber)||list[0]);
};
function clearView(){
 renderKey=null;panels.replaceChildren();questions.replaceChildren();title.replaceChildren();content.replaceChildren();
 tools.hidden=true;status.textContent='';
}
export function resetGuideReader(){
 resetProgressGuides();uid=null;records.clear();activeSession=1;sessionMode='active';panelNumber=null;bound=null;
 details.open=false;selector.value='active';clearView();
}
export function beginGuideReader(userId){resetGuideReader();uid=userId;}
export function updateGuideReader(n,record,problem=''){
 if(!uid)return;
 const old=records.get(n);
 // Do not rerender the reader after unrelated snapshots or identical metadata changes.
 if(record&&old?.record?.revision===record.revision&&old.record.payload===record.payload&&old.record.sourceSha256===record.sourceSha256)return;
 if(!record&&old&&!old.record&&old.problem===problem)return;
 records.set(n,{record,problem});updateProgressGuide(n,record);
 if(n===selectedSession()){renderGuideReader();}
}
export function bindGuideReaderPanel(session,panel){
 const n=Number(session),p=Number(panel);
 const next=uid&&[1,2,3].includes(n)&&Number.isInteger(p)&&p>=3*(n-1)+1&&p<=3*n?{session:n,panel:p}:null;
 if(!next){
  if(!bound)return;
  bound=null;sessionMode='active';selector.value='active';panelNumber=null;details.open=false;clearView();return;
 }
 if(bound?.session===next.session&&bound?.panel===next.panel&&details.open)return;
 bound=next;details.open=true;renderGuideReader();
}
export function syncGuideReaderSession(n){
 if(![1,2,3].includes(Number(n))||Number(n)===activeSession)return;
 activeSession=Number(n);
 if(sessionMode==='active'&&!bound){panelNumber=null;renderGuideReader();}
}
function button(label,pressed,handler){
 const b=element('button','guideNavButton',label);b.type='button';b.setAttribute('aria-pressed',String(pressed));b.onclick=handler;return b;
}
function addHeading(target,label){
 const h=element('h4','guideContextHeading');appendGuideInline(h,label);target.append(h);
}
function addDetails(target,label,blocks){
 if(!blocks.length)return;
 const box=element('details','guideDeep'),summary=element('summary');
 appendGuideInline(summary,label||'Approfondissement');
 const body=element('div','guideDeepBody');for(const b of blocks)appendGuideLatex(body,b.latex);
 box.append(summary,body);target.append(box);
}
function addAnswer(target,b){
 const card=element('article','guideAnswer');card.dataset.guideQuestion=b.id;card.tabIndex=-1;
 const h=element('h4','guideAnswerTitle'),id=element('span','guideQuestionId',b.id);
 h.append(id);const t=element('span','guideQuestionTitle');appendGuideInline(t,b.titleLatex);h.append(t);h.append(makeProgressCheck('a:'+b.id,selectedSession(),records.get(selectedSession()).record));
 const body=element('div','guideAnswerBody');appendGuideLatex(body,b.latex);
 card.append(h,body);target.append(card);
}
// Preserve the authored order and headings, including text before the first Q,
// instead of guessing which answer an intervening scientific explanation belongs to.
function renderPanel(p){
 const groups=[];let g={heading:null,items:[]};groups.push(g);
 for(const b of p.blocks){
  if(b.type==='heading'){g={heading:b,items:[]};groups.push(g);}
  else g.items.push(b);
 }
 for(const {heading,items} of groups){
  if(!items.length){if(heading)addHeading(content,heading.titleLatex);continue;}
  const hasAnswer=items.some(b=>b.type==='answer');
  if(!hasAnswer){addDetails(content,heading?.titleLatex||'Contexte et approfondissement',items);continue;}
  // Avoid duplicate heading when a guide uses identical titles for the answer and subsection.
  if(heading&&!items.some(b=>b.type==='answer'&&b.titleLatex.trim()===heading.titleLatex.trim()))addHeading(content,heading.titleLatex);
  let pending=[];
  const flush=()=>{if(pending.length){addDetails(content,'Approfondissement',pending);pending=[];}};
  for(const b of items){if(b.type==='answer'){flush();addAnswer(content,b);}else pending.push(b);}
  flush();
 }
}
function goQuestion(id){
 const card=Array.from(content.querySelectorAll('[data-guide-question]')).find(c=>c.dataset.guideQuestion===id);
 if(!card)return;
 for(const b of questions.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===id));
 card.focus({preventScroll:true});
 const y=content.scrollTop+card.getBoundingClientRect().top-content.getBoundingClientRect().top-6;
 content.scrollTo({top:Math.max(0,y),behavior:'auto'});
}
function renderGuideReader(){
 if(!details.open||!uid){clearView();return;}
 const n=selectedSession(),state=records.get(n);
 if(!state?.record){
  clearView();status.textContent=state?.problem||'Vérification du guide sur le serveur…';return;
 }
 const record=state.record,g=record.guide,p=ensurePanel(g);
 if(!p){clearView();status.textContent='Le panneau attribué est absent de ce guide.';return;}
 if(!bound)panelNumber=p.panel;
 const key=n+':'+p.panel+':'+record.revision+':'+record.sourceSha256+':'+(bound?'bound':'free');
 if(key===renderKey)return;
 clearView();renderKey=key;tools.hidden=false;
 if(!bound)for(const section of g.sections.filter(s=>s.kind==='panel')){
  const b=button('Panneau '+section.panel,section.panel===panelNumber,()=>{panelNumber=section.panel;renderGuideReader();});
  b.title=section.titleLatex;panels.append(b);
 }
 appendGuideInline(title,p.titleLatex);
 const answers=p.blocks.filter(b=>b.type==='answer').sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
 for(const a of answers)questions.append(button(a.id,false,()=>goQuestion(a.id)));
 status.textContent='Séance '+n+' · '+answers.length+' réponses · version '+record.revision;
 renderPanel(p);
 content.scrollTop=0;
 typeset(title);typeset(content);
 expand.disabled=collapse.disabled=!content.querySelector('details');
}
selector.onchange=()=>{if(bound)return;sessionMode=selector.value;panelNumber=null;renderGuideReader();};
details.addEventListener('toggle',()=>{if(bound&&!details.open){details.open=true;return;}if(details.open)renderGuideReader();else clearView();});
expand.onclick=()=>{for(const d of content.querySelectorAll('details.guideDeep'))d.open=true;};
collapse.onclick=()=>{for(const d of content.querySelectorAll('details.guideDeep'))d.open=false;};
resetGuideReader();
