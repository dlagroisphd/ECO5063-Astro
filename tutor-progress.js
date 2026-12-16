// Private phase-7 teaching checklist, keyed by verified guide revision and digest.
import {auth,db,$} from './common.js';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {appendGuideInline,appendGuideLatex} from './tutor-guide-latex.js?v=34204';
import {typeset} from './rich-editor.js?v=57quater';

const guides=new Map();
let active=null,stop=null,snapshot=null,verified=false,busy=false,notice='',viewKey=null;
const root=$('closureContent'),status=$('progressStatus'),count=$('progressCount'),reset=$('progressReset');
const e=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const guide=()=>active?guides.get(active.n):null;
const identity=r=>r?r.revision+':'+r.sourceSha256:'';
const path=n=>doc(db,'tutorProgress','s'+n);
function current(ctx){return ctx===active&&!!ctx&&auth.currentUser?.uid===ctx.uid&&!$('dashboard').hidden;}
function answers(r){return r.guide.sections.filter(s=>s.kind==='panel').flatMap(s=>s.blocks.filter(b=>b.type==='answer').map(b=>({...b,panel:s.panel})));}
function allowedKeys(r){return new Set([...answers(r).map(b=>'a:'+b.id),...r.guide.closingQuestions.map((_,i)=>'c:'+(i+1))]);}
function sameGuide(d,r){return d&&d.guideRevision===r.revision&&d.guideSha256===r.sourceSha256;}
function marks(d,r){return sameGuide(d,r)&&Array.isArray(d.checked)?new Set(d.checked.filter(k=>allowedKeys(r).has(k))):new Set();}
function eligible(){return current(active)&&!!guide()&&verified&&!busy;}
function checkMatches(input,r){return !!r&&String(active.n)===input.dataset.progressSession&&identity(r)===input.dataset.progressGuide;}
function paint(){
 const r=guide(),checked=r?marks(snapshot,r):new Set();
 for(const input of $('discussionWorkspace').querySelectorAll('[data-progress-key]')){
  const valid=current(active)&&checkMatches(input,r);
  input.parentElement.hidden=!valid;
  input.disabled=!valid||!eligible();
  input.checked=valid&&verified&&checked.has(input.dataset.progressKey);
 }
 count.textContent=r?(verified?answers(r).filter(b=>checked.has('a:'+b.id)).length+' / '+answers(r).length+' réponses abordées · '+r.guide.closingQuestions.filter((_,i)=>checked.has('c:'+(i+1))).length+' / '+r.guide.closingQuestions.length+' questions de fermeture':'Suivi pédagogique — vérification…'):'Suivi pédagogique — aucun guide vérifié';
 reset.disabled=!eligible()||checked.size===0;
 status.textContent=notice||(busy?'Enregistrement…':!verified?'Vérification sur le serveur…':r&&snapshot&&!sameGuide(snapshot,r)?'Nouvelle version du guide : suivi remis à zéro.':'');
 status.hidden=!status.textContent;
}
export function makeProgressCheck(key,n,record,label='Abordée'){
 const l=e('label','progressCheck'),input=e('input');input.type='checkbox';
 input.dataset.progressKey=key;input.dataset.progressSession=String(n);input.dataset.progressGuide=identity(record);
 input.setAttribute('aria-label',label+' — '+key.replace(/^a:/,'').replace(/^c:/,'question de fermeture '));
 input.onchange=()=>{const next=input.checked;if(!eligible()||!checkMatches(input,guide())){paint();return;}void write(key,next);};
 l.append(input,e('span','',label));l.hidden=!current(active)||!checkMatches(input,guide());
 input.disabled=!eligible()||l.hidden;input.checked=!l.hidden&&verified&&marks(snapshot,guide()).has(key);
 return l;
}
function renderClosure(){
 const r=guide(),key=active?active.n+':'+identity(r):null;
 if(key===viewKey)return;
 viewKey=key;root.replaceChildren();
 if(!active)return;
 if(!r){root.append(e('p','muted','Aucun solutionnaire vérifié pour cette séance. Vérifier son importation privée.'));return;}
 const byId=new Map(answers(r).map(a=>[a.id,a]));
 for(const [i,q] of r.guide.closingQuestions.entries()){
  const card=e('article','closureCard'),title=e('div','closureTitle');
  title.append(e('strong','','Question '+(i+1)),makeProgressCheck('c:'+(i+1),active.n,r));
  const prose=e('div','closureText');appendGuideLatex(prose,q.latex);
  card.append(title,prose);
  for(const id of q.refs){
   const a=byId.get(id);if(!a)continue;
   const details=e('details','closureReference'),summary=e('summary');summary.append(e('strong','',id+' · Panneau '+a.panel+' — '));appendGuideInline(summary,a.titleLatex);
   const body=e('div','guideAnswer'),header=e('div','closureTitle');
   header.append(e('strong','',id+' — Réponse de référence'),makeProgressCheck('a:'+id,active.n,r));
   body.append(header);appendGuideLatex(body,a.latex);details.append(summary,body);card.append(details);
  }
  root.append(card);
 }
 typeset(root);
}
function refresh(){renderClosure();paint();}
export function updateProgressGuide(n,record){
 if(record)guides.set(n,record);else guides.delete(n);
 if(active?.n===n)refresh();
}
export function resetProgressGuides(){guides.clear();syncTutorProgress(null,null);}
export function syncTutorProgress(uid,n){
 if(active?.uid===uid&&active?.n===n)return;
 if(stop)stop();stop=null;active=null;snapshot=null;verified=false;busy=false;notice='';viewKey=null;
 root.replaceChildren();
 if(!uid||![1,2,3].includes(n)){paint();return;}
 const ctx={uid,n};active=ctx;refresh();
 stop=onSnapshot(path(n),{includeMetadataChanges:true},s=>{
  if(!current(ctx))return;
  verified=!s.metadata.fromCache&&!s.metadata.hasPendingWrites;
  if(verified){snapshot=s.exists()?s.data():null;if(!busy)notice='';}
  else if(!busy)notice='Connexion serveur non confirmée. Les cases sont désactivées.';
  paint();
 },()=>{if(current(ctx)){verified=false;notice='Suivi indisponible. Publier les règles Firestore V3.4.20.4 puis actualiser.';paint();}});
}
async function write(key,next){
 if(!eligible())return;
 const ctx=active,r=guide(),keys=allowedKeys(r);
 if(key!==null&&!keys.has(key))return;
 busy=true;notice='';paint();
 try{
  await runTransaction(db,async tx=>{
   const [g,c,p]=await Promise.all([tx.get(doc(db,'tutorGuides','s'+ctx.n)),tx.get(doc(db,'settings','current')),tx.get(path(ctx.n))]);
   const d=g.data(),conf=c.data();
   if(!current(ctx)||identity(guide())!==identity(r)||!d||d.revision!==r.revision||d.sourceSha256!==r.sourceSha256)throw Error('Le guide a changé.');
   if(!conf||Number(conf.session)!==ctx.n||Number(conf.phaseSession)!==ctx.n||Number(conf.phase)!==7||conf.resetting===true)throw Error('La phase 7 n’est plus active.');
   const checked=key===null?new Set():marks(p.data(),r);
   if(key!==null){if(next)checked.add(key);else checked.delete(key);}
   tx.set(path(ctx.n),{session:ctx.n,guideRevision:r.revision,guideSha256:r.sourceSha256,checked:[...checked].sort(),updatedAt:serverTimestamp(),updatedBy:ctx.uid});
  });
 }catch(err){if(current(ctx))notice='Sauvegarde impossible : '+(err.message||err);}
 finally{if(current(ctx)){busy=false;paint();}}
}
reset.onclick=()=>{if(eligible()&&confirm('Effacer toutes les coches pédagogiques de la séance '+active.n+' ? Les réponses étudiantes et les solutionnaires seront conservés.'))void write(null,false);};
