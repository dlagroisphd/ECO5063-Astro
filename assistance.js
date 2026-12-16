import {auth,db,$} from './common.js';
import {locked,ids} from './assignments.js?v=66bis-revised2';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const rootTutor=$('helpSetup'), rootStudent=$('studentHelp');
let context=null,stops=[],records=new Map(),verified=new Set(),jobs=new Set(),notice='';
const epoch=c=>c?.helpEpoch??null;
const millis=t=>t?.toMillis?.()??null;
const epochKey=t=>t==null?'none':Number.isInteger(t.seconds)&&Number.isInteger(t.nanoseconds)?t.seconds+':'+t.nanoseconds:String(millis(t));
export const sameEpoch=(a,b)=>epochKey(a)===epochKey(b);
export const helpActive=c=>locked(c)&&c.phase===6&&c.phaseSession===c.session;
const ref=(n,t)=>doc(db,'helpRequests','s'+n+'-t'+t);
const pending=(d,ctx)=>d?.state==='pending'&&sameEpoch(d.epoch,ctx.epoch);
function current(ctx){return !!ctx&&context===ctx&&auth.currentUser?.uid===ctx.uid;}
function duration(d){const m=millis(d.requestedAt);return m===null?'heure non confirmée':Math.max(0,Math.floor((Date.now()-m)/60000))+' min';}
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function paint(){
 if(rootTutor)rootTutor.hidden=!context;
 if(rootStudent)rootStudent.hidden=!context;
 if(!context)return;
 if(rootStudent){
  const t=context.team,d=records.get(t),ready=verified.has(t),open=pending(d,context),b=$('helpRequest');
  b.disabled=!ready||jobs.has(t);b.textContent=open?'Annuler la demande d’aide':'Demander l’aide du tuteur';
  $('helpStudentStatus').textContent=notice||(jobs.has(t)?'Enregistrement…':!ready?'Vérification de la connexion…':open?'Demande transmise au tuteur.':d?.state==='closed'&&sameEpoch(d.epoch,context.epoch)?'Demande terminée.':'');
 }else if(rootTutor){
  const host=$('helpTeams'),count=ids.filter(t=>verified.has(t)&&pending(records.get(t),context)).length;
  $('helpCount').textContent=verified.size===3?count+' en attente':'Vérification…';
  // Keep the controls stable while the elapsed time changes.
  for(const t of ids){
   let box=host.querySelector('[data-help-team="'+t+'"]');
   if(!box){box=el('div','');box.dataset.helpTeam=t;box.className='helpCard';box.append(el('strong','Équipe '+t),el('p',''),el('button','Marquer comme traitée'));box.lastChild.type='button';box.lastChild.onclick=()=>void change(t,'closed');host.append(box);}
   const ready=verified.has(t),d=records.get(t),open=ready&&pending(d,context);
   box.classList.toggle('pending',open);box.children[1].textContent=!ready?'État non confirmé':open?'En attente · '+duration(d):'Aucune demande en attente';
   box.lastChild.hidden=!open;box.lastChild.disabled=jobs.has(t)||!open;
  }
  $('helpTutorStatus').textContent=notice;$('helpTutorStatus').hidden=!notice;
 }
}
export function syncAssistance(uid,c,member=null,tutor=false){
 const team=tutor?null:member?.team;
 const valid=!!uid&&helpActive(c)&&(tutor||ids.includes(team));
 const key=valid?[uid,c.session,epochKey(epoch(c)),team,tutor].join('/'):'';
 if(context?.key===key)return;
 if(!context&&!key){paint();return;}
 stops.forEach(f=>f());stops=[];context=null;records=new Map();verified=new Set();jobs=new Set();notice='';
 if(rootTutor)$('helpTeams').replaceChildren();
 if(!valid){paint();return;}
 const ctx={key,uid,n:c.session,team,tutor,epoch:epoch(c)};context=ctx;paint();
 for(const t of tutor?ids:[team]){
  stops.push(onSnapshot(ref(ctx.n,t),{includeMetadataChanges:true},s=>{
   if(!current(ctx))return;
   if(s.metadata.fromCache||s.metadata.hasPendingWrites)verified.delete(t);
   else{verified.add(t);records.set(t,s.data()||null);}
   paint();
  },e=>{if(current(ctx)){verified.delete(t);notice='Assistance indisponible : '+(e.message||e);paint();}}));
 }
}
async function change(t,state){
 const ctx=context;if(!current(ctx)||jobs.has(t)||!verified.has(t))return;
 if(!ctx.tutor&&ctx.team!==t)return;
 jobs.add(t);notice='';paint();
 try{
  await runTransaction(db,async tx=>{
   const path=ref(ctx.n,t);
   const [cs,rs]=await Promise.all([tx.get(doc(db,'settings','current')),tx.get(path)]);
   const c=cs.data(),old=rs.data();
   if(!current(ctx)||!helpActive(c)||c.session!==ctx.n||!sameEpoch(epoch(c),ctx.epoch))throw Error('La phase de recherche a changé.');
   if(state==='pending'){
    if(ctx.tutor||pending(old,ctx))return;
    tx.set(path,{session:ctx.n,team:t,epoch:ctx.epoch,state:'pending',requestedAt:serverTimestamp(),resolvedAt:null});
   }else if(pending(old,ctx))tx.set(path,{...old,state:'closed',resolvedAt:serverTimestamp()});
  });
 }catch(e){if(current(ctx))notice='Demande non enregistrée : '+(e.message||e);}
 finally{if(current(ctx)){jobs.delete(t);paint();}}
}
if(rootStudent)$('helpRequest').onclick=()=>{if(context)void change(context.team,pending(records.get(context.team),context)?'closed':'pending');};
if(rootTutor)setInterval(paint,5000);
