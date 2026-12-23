import {auth,db,$} from './common.js';
import {locked,panel,ids} from './assignments.js?v=66bis-revised2';
import {sessionQuestions} from './workbook-questions.js?v=350';
import {effectiveReview,reviewChanged,reviewLabels} from './question-review-state.js?v=351';
import {showRich} from './rich-editor.js?v=57quater';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

// A single confirmed server model for the pilot, summary, document and guided controls.
let active=null,config=null,stops=[],busy=false,notice='',pilotUid=null;
const rows=new Map();
const answerRef=(n,t,f)=>doc(db,'teams',t,'workbooks','s'+n,'shared',f);
const reviewRef=(n,f)=>doc(db,'questionReviews','s'+n,'entries',f);
const current=ctx=>!!ctx&&active===ctx&&auth.currentUser?.uid===ctx.uid;
const editable=()=>current(active)&&active.tutor&&config.phase===7&&config.phaseSession===active.n&&locked(config,active.n)&&!busy;
const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
function hasContent(answer){
 if(!answer?.text)return false;
 const div=element('div');showRich(div,answer.text);
 return !!div.textContent.replace(/[\s\u200b\ufeff]/g,'');
}
function reviewVisible(){
 return !!active&&(active.tutor?config?.phase>=7||config?.summaryReleased?.['s'+active.n]===true: true);
}
function match(el){return current(active)&&Number(el.dataset.reviewSession)===active.n?rows.get(el.dataset.reviewField):null;}
function state(row){return effectiveReview(row.mark,row.answer,row.team);}
function paintBadge(el){
 const row=match(el);
 const visible=reviewVisible()&&row&&row.team===el.dataset.reviewTeam;
 el.hidden=!visible;
 if(!visible)return;
 const known=row.answerReady&&row.reviewReady;
 const value=known?state(row):'unknown';
 el.dataset.state=value;
 el.textContent=known?reviewLabels[value]:'Suivi indisponible';
 el.title=known&&reviewChanged(row.mark,row.answer,row.team)?'La réponse a été modifiée depuis sa validation.':'';
}
function paintControl(el){
 const row=match(el),valid=!!row&&active.tutor;
 el.hidden=!valid;
 if(!valid)return;
 const known=row.answerReady&&row.reviewReady;
 el.disabled=!known||!editable();
 el.value=known?state(row):'unknown';
 el.dataset.state=el.value;
 const option=Array.from(el.options).find(o=>o.value==='valid');
 if(option)option.disabled=!row.answerReady||!row.filled;
 el.title=known&&reviewChanged(row.mark,row.answer,row.team)?'La réponse a été modifiée depuis sa validation.':'Validation pédagogique de la réponse collective';
}
function paintPilot(){
 const root=$('questionPilot');if(!root)return;
 // The tutor's three cards occupy the same space in every phase.
 root.hidden=!pilotUid||auth.currentUser?.uid!==pilotUid;
 if(root.hidden){root.replaceChildren();return;}
 const live=current(active)&&active.tutor&&config.phase===6;
 root.dataset.dormant=String(!live);
 root.setAttribute('aria-label',live?'Questions renseignées par panneau':'Questions par panneau — en veille hors recherche documentaire');
 const n=[1,2,3].includes(Number(config?.session))?Number(config.session):1;
 const questions=sessionQuestions(n);
 root.replaceChildren();
 for(const p of [3*n-2,3*n-1,3*n]){
  const t=ids.find(t=>panel(config,t,n)===p);
  const total=questions.filter(q=>q.panel===p).length;
  const list=live?[...rows.values()].filter(r=>r.team===t):[],ready=live&&list.length===total&&list.every(r=>r.answerReady),filled=live?list.filter(r=>r.answerReady&&r.filled).length:0;
  const card=element('div','questionPilotTeam'),head=element('div','questionPilotHead');
  const name='Panneau '+p+' · Équipe '+(t||'—');
  const label=element('span','',name);label.title=name;
  head.append(label,element('strong','',(ready?filled:'—')+' / '+total+' réponses'));
  const track=element('progress','questionPilotTrack');track.max=total||1;track.value=filled;
  track.setAttribute('aria-label',name+' : '+(!live?'en veille hors recherche documentaire':ready?filled+' réponses renseignées sur '+total:'progression non confirmée'));
  card.append(head,track);root.append(card);
 }
}
function paint(){
 for(const el of document.querySelectorAll('[data-review-badge]'))paintBadge(el);
 for(const el of document.querySelectorAll('[data-review-control]'))paintControl(el);
 paintPilot();
 const count=$('progressCount'),reset=$('progressReset'),status=$('progressStatus');if(!count)return;
 const visible=current(active)&&active.tutor&&config.phase===7;
 const ready=visible&&[...rows.values()].every(r=>r.answerReady&&r.reviewReady);
 const values=ready?[...rows.values()].map(state):[],addressed=values.filter(s=>s!=='none').length,validated=values.filter(s=>s==='valid').length;
 count.textContent=visible?(ready?addressed+' / '+rows.size+' abordées · '+validated+' validées':'Validation — vérification des réponses…'):'';
 reset.disabled=!ready||!editable()||![...rows.values()].some(r=>r.mark);
 status.textContent=visible?(notice||(busy?'Enregistrement…':'')):'';
 status.hidden=!status.textContent;
}
function stop(){
 for(const f of stops)f();stops=[];rows.clear();active=null;busy=false;notice='';
}
export function syncQuestionReview(uid,c,tutor=false){
 config=c;pilotUid=tutor&&uid?uid:null;const n=Number(c?.session),phase=c?.phase;
 const allowed=!!uid&&locked(c,n)&&c.phaseSession===n&&Number.isInteger(phase)&&phase>=6&&phase<=9&&(tutor||phase>=7||c.summaryReleased?.['s'+n]===true);
 const key=allowed?uid+'/'+n+'/'+(tutor?'t':'s')+'/'+ids.map(t=>panel(c,t,n)).join(','):'';
 if(key===active?.key){paint();return;}
 stop();
 if(!allowed){paint();return;}
 const ctx={uid,n,tutor,key};active=ctx;
 for(const q of sessionQuestions(n)){
  const team=ids.find(t=>panel(c,t,n)===q.panel);
  rows.set(q.field,{team,field:q.field,answer:null,mark:null,answerReady:false,reviewReady:false,filled:false});
 }
 const watch=(ref,row,kind)=>stops.push(onSnapshot(ref,{includeMetadataChanges:true},s=>{
  if(!current(ctx))return;
  if(s.metadata.fromCache){row[kind+'Ready']=false;paint();return;}
  if(s.metadata.hasPendingWrites)return;
  const value=s.data()||null;
  if(kind==='answer'){row.answer=value;row.answerReady=true;row.filled=hasContent(value);}
  else{row.mark=value;row.reviewReady=true;}
  paint();
 },()=>{if(current(ctx)){row[kind+'Ready']=false;paint();}}));
 for(const row of rows.values()){
  watch(answerRef(n,row.team,row.field),row,'answer');
  watch(reviewRef(n,row.field),row,'review');
 }
 paint();
}
export function makeReviewBadge(n,team,field){
 const el=element('span','questionReviewBadge');el.dataset.reviewBadge='1';el.dataset.reviewSession=String(n);el.dataset.reviewTeam=team;el.dataset.reviewField=field;paintBadge(el);return el;
}
export function makeReviewControl(n,field){
 const el=element('select','questionReviewControl');el.dataset.reviewControl='1';el.dataset.reviewSession=String(n);el.dataset.reviewField=field;
 el.setAttribute('aria-label','Validation — '+field.toUpperCase());
 for(const [value,label] of [...Object.entries(reviewLabels),['unknown','Vérification…']]){
  const opt=element('option','',label);opt.value=value;if(value==='unknown')opt.disabled=true;el.append(opt);
 }
 el.onchange=()=>{const row=match(el),next=el.value;paintControl(el);if(row&&Object.hasOwn(reviewLabels,next))void write(row,next);};
 paintControl(el);return el;
}
async function write(row,next){
 if(!editable()||!row.answerReady||!row.reviewReady||next==='valid'&&!row.filled)return;
 const ctx=active,revision=row.answer?.revision||0;
 busy=true;notice='';paint();
 try{
  await runTransaction(db,async tx=>{
   const [settings,answer]=await Promise.all([tx.get(doc(db,'settings','current')),tx.get(answerRef(ctx.n,row.team,row.field))]);
   const c=settings.data(),data=answer.data();
   if(!current(ctx)||!locked(c,ctx.n)||c.session!==ctx.n||c.phaseSession!==ctx.n||c.phase!==7||panel(c,row.team,ctx.n)!==sessionQuestions(ctx.n).find(q=>q.field===row.field)?.panel)throw Error('La séance, la phase ou le panneau a changé.');
   if((data?.revision||0)!==revision)throw Error('La réponse a changé. Relisez-la avant de valider.');
   if(next==='valid'&&!hasContent(data))throw Error('La réponse est vide.');
   const ref=reviewRef(ctx.n,row.field);
   if(next==='none')tx.delete(ref);else tx.set(ref,{team:row.team,status:next,revision,at:serverTimestamp()});
  });
 }catch(err){if(current(ctx))notice='Validation non enregistrée : '+(err.message||err);}
 finally{if(current(ctx)){busy=false;paint();}}
}
const reset=$('progressReset');
if(reset)reset.onclick=async()=>{
 if(!editable()||![...rows.values()].every(r=>r.answerReady&&r.reviewReady)||!confirm('Réinitialiser les statuts de validation de la séance '+active.n+' ? Les réponses collectives restent intactes.'))return;
 const ctx=active;busy=true;notice='';paint();
 try{
  await runTransaction(db,async tx=>{
   const c=(await tx.get(doc(db,'settings','current'))).data();
   if(!current(ctx)||!locked(c,ctx.n)||c.session!==ctx.n||c.phaseSession!==ctx.n||c.phase!==7)throw Error('La phase a changé.');
   for(const q of sessionQuestions(ctx.n))tx.delete(reviewRef(ctx.n,q.field));
  });
 }catch(err){if(current(ctx))notice='Réinitialisation impossible : '+(err.message||err);}
 finally{if(current(ctx)){busy=false;paint();}}
};
