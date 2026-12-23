import {questionById} from './workbook-questions.js?v=350';
import {splitPanelGuide} from './guide-question-layout.js?v=350';
import {focusSummaryQuestion} from './shared-summary.js?v=350';
import {$} from './common.js';
import {appendGuideInline,appendGuideLatex} from './tutor-guide-latex.js?v=34204';
import {makeProgressCheck,updateProgressGuide,resetProgressGuides} from './tutor-progress.js?v=342041';
import {typeset} from './rich-editor.js?v=57quater';

// Only server-verified guides passed by the admin-only import module are held here.
// No persistence, shared/student data, or export of the reference text.
const records=new Map();
const questions=$('guideReaderQuestions'), title=$('guideReaderTitle'), content=$('guideReaderContent'),
 status=$('guideReaderStatus'), tools=$('guideReaderTools'), expand=$('guideExpandAll'), collapse=$('guideCollapseAll');
let uid=null,renderKey=null,bound=null;
const element=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e;};
const selectedSession=()=>bound?.session;
const ensurePanel=g=>g.sections.find(s=>s.kind==='panel'&&s.panel===bound?.panel);
function clearView(){
 renderKey=null;questions.replaceChildren();title.replaceChildren();content.replaceChildren();
 tools.hidden=true;status.textContent='';
}
export function resetGuideReader(){
 resetProgressGuides();uid=null;records.clear();bound=null;clearView();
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
  bound=null;clearView();return;
 }
 if(bound?.session===next.session&&bound?.panel===next.panel)return;
 bound=next;renderGuideReader();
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
function addAnswer(target,b,relances=[]){
 const card=element('article','guideAnswer');card.dataset.guideQuestion=b.id;card.tabIndex=-1;
 const h=element('h4','guideAnswerTitle'),id=element('span','guideQuestionId',b.id);
 h.append(id);const t=element('span','guideQuestionTitle');const q=questionById(selectedSession(),b.id);if(q)t.textContent=q.text;else appendGuideInline(t,b.titleLatex);h.append(t);h.append(makeProgressCheck('a:'+b.id,selectedSession(),records.get(selectedSession()).record));
 const body=element('div','guideAnswerBody');appendGuideLatex(body,b.latex);
 card.append(h,body);
 if(relances.length){
  const follow=element('div','guideRelances'),heading=element('h5','',relances.length===1?'Relance facultative':'Relances facultatives');
  follow.append(heading);
  for(const g of relances){const part=element('div','guideRelanceBody');for(const b of g.text)appendGuideLatex(part,b.latex);follow.append(part);}
  card.append(follow);
 }
 target.append(card);
}
// Main view: Q1 ... Qn in numeric order with the original answers
// and corresponding relances expanded. Retain every other text block
// in a separate, collapsed context panel (no solution content lost).
function renderPanel(p){
 const {answers,byQuestion,context,unassigned}=splitPanelGuide(p);
 for(const a of answers)addAnswer(content,a,byQuestion.get(a.id));
 for(const g of unassigned){
  const box=element('div','guideUnassignedRelance');addHeading(box,'Relance du panneau');
  for(const b of g.text)appendGuideLatex(box,b.latex);
  content.append(box);
 }
 if(context.length){
  const box=element('details','guideDeep'),summary=element('summary','','Contexte et approfondissements du panneau');
  const details=element('div','guideDeepBody');
  for(const g of context){
   if(g.heading)addHeading(details,g.heading);
   for(const b of g.text)appendGuideLatex(details,b.latex);
  }
  box.append(summary,details);content.append(box);
 }
}
function goQuestion(id){
 const card=Array.from(content.querySelectorAll('[data-guide-question]')).find(c=>c.dataset.guideQuestion===id);
 if(!card)return;
 for(const b of questions.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===id));
 card.focus({preventScroll:true});
 const y=content.scrollTop+card.getBoundingClientRect().top-content.getBoundingClientRect().top-6;
 content.scrollTo({top:Math.max(0,y),behavior:'auto'});focusSummaryQuestion(id);
}
function renderGuideReader(){
 if(!bound||!uid){clearView();return;}
 const n=selectedSession(),state=records.get(n);
 if(!state?.record){
  clearView();status.textContent=state?.problem||'Vérification du guide sur le serveur…';return;
 }
 const record=state.record,g=record.guide,p=ensurePanel(g);
 if(!p){clearView();status.textContent='Le panneau attribué est absent de ce guide.';return;}
 const key=n+':'+p.panel+':'+record.revision+':'+record.sourceSha256;
 if(key===renderKey)return;
 clearView();renderKey=key;tools.hidden=false;

 appendGuideInline(title,p.titleLatex);
 const answers=p.blocks.filter(b=>b.type==='answer').sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
 for(const a of answers)questions.append(button(a.id,false,()=>goQuestion(a.id)));
 status.textContent='Séance '+n+' · '+answers.length+' réponses · version '+record.revision;
 renderPanel(p);
 content.scrollTop=0;
 typeset(title);typeset(content);
 expand.disabled=collapse.disabled=!content.querySelector('details');
}
expand.onclick=()=>{for(const d of content.querySelectorAll('details.guideDeep'))d.open=true;};
collapse.onclick=()=>{for(const d of content.querySelectorAll('details.guideDeep'))d.open=false;};
resetGuideReader();
