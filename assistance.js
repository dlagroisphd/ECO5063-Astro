import {auth,db,$} from './common.js';
import {locked,ids} from './assignments.js?v=66bis-revised2';
import {doc,onSnapshot,runTransaction,serverTimestamp,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {newHelpEntry,helpEntryRef,formatHelpTime} from './help-journal.js?v=34211';
const rootTutor=$('helpSetup'), rootStudent=$('studentHelp');
let context=null,stops=[],records=new Map(),verified=new Set(),jobs=new Set(),authors=new Map(),notice='',tutorUid=null;
const epoch=c=>c?.helpEpoch??null;
const millis=t=>t?.toMillis?.()??null;
const epochKey=t=>t==null?'none':Number.isInteger(t.seconds)&&Number.isInteger(t.nanoseconds)?t.seconds+':'+t.nanoseconds:String(millis(t));
export const sameEpoch=(a,b)=>epochKey(a)===epochKey(b);
export const helpActive=c=>locked(c)&&c.phase===6&&c.phaseSession===c.session;
const ref=(n,t)=>doc(db,'helpRequests','s'+n+'-t'+t);
const pending=(d,ctx)=>d?.state==='pending'&&sameEpoch(d.epoch,ctx.epoch);
function current(ctx){return !!ctx&&context===ctx&&auth.currentUser?.uid===ctx.uid;}
function duration(d){const m=millis(d.requestedAt);return m===null?'heure non confirmée':Math.max(0,Math.floor((Date.now()-m)/60000))+' min';}
function lookupAuthor(ctx,d){
 if(!ctx.tutor||!d?.eventId||authors.has(d.eventId))return;
 const id=d.eventId;authors.set(id,{loading:true});
 getDocFromServer(helpEntryRef(ctx.n,id)).then(s=>{
  if(!current(ctx))return;
  const entry=s.data();authors.set(id,entry&&entry.team===d.team&&entry.session===ctx.n&&sameEpoch(entry.at,d.requestedAt)&&typeof entry.name==='string'?{name:entry.name}:{error:true});paint();
 }).catch(()=>{if(current(ctx)){authors.set(id,{error:true});paint();}});
}
function author(d){
 if(!d.eventId)return 'Auteur non enregistré';
 const a=authors.get(d.eventId);
 return a?.name|| (a?.error?'Auteur non confirmé':'Nom en cours de lecture…');
}
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function paint(){
 if(rootTutor){
  rootTutor.hidden=!tutorUid||auth.currentUser?.uid!==tutorUid;
  rootTutor.dataset.dormant=String(!current(context));
  rootTutor.title=current(context)?'':'Assistance disponible uniquement pendant la phase 3 : recherche documentaire.';
 }
 if(rootStudent)rootStudent.hidden=!context;
 if(rootStudent&&context){
  const t=context.team,d=records.get(t),ready=verified.has(t),open=pending(d,context),b=$('helpRequest');
  b.disabled=!ready||jobs.has(t);b.textContent=open?'Annuler la demande d’aide':'Demander l’aide du tuteur';
  $('helpStudentStatus').textContent=notice||(jobs.has(t)?'Enregistrement…':!ready?'Vérification de la connexion…':open?'Demande transmise au tuteur.':d?.state==='closed'&&sameEpoch(d.epoch,context.epoch)?'Demande terminée.':'');
 }else if(rootTutor&&!rootTutor.hidden){
  const live=current(context),host=$('helpTeams'),count=live?ids.filter(t=>verified.has(t)&&pending(records.get(t),context)).length:0;
  $('helpCount').textContent=!live?'En veille':verified.size===3?count+' en attente':'Vérification…';
  // Keep the three cards in place during the whole session, but never expose
  // an obsolete request or an actionable control outside research.
  for(const t of ids){
   let box=host.querySelector('[data-help-team="'+t+'"]');
   if(!box){box=el('div','');box.dataset.helpTeam=t;box.className='helpCard';box.append(el('strong','Équipe '+t),el('p',''),el('button','Traitée'));box.lastChild.type='button';box.lastChild.setAttribute('aria-label','Marquer la demande de l’équipe '+t+' comme traitée');box.lastChild.onclick=()=>void change(t,'closed');host.append(box);}
   const ready=live&&verified.has(t),d=records.get(t),open=ready&&pending(d,context);
   box.classList.toggle('pending',open);
   const message=!live?'En veille':!ready?'État non confirmé':open?author(d)+' · '+formatHelpTime(d.requestedAt,false)+' · '+duration(d):'Aucune demande';
   box.children[1].textContent=message;box.children[1].title=message;
   box.lastChild.hidden=!open;box.lastChild.disabled=jobs.has(t)||!open;
  }
  $('helpTutorStatus').textContent=live?notice:'';$('helpTutorStatus').hidden=!live||!notice;
 }
}
export function syncAssistance(uid,c,member=null,tutor=false){
 tutorUid=tutor&&uid?uid:null;
 const team=tutor?null:member?.team;
 const valid=!!uid&&helpActive(c)&&(tutor||ids.includes(team));
 const key=valid?[uid,c.session,epochKey(epoch(c)),team,tutor].join('/'):'';
 if(context?.key===key)return;
 if(!context&&!key){paint();return;}
 stops.forEach(f=>f());stops=[];context=null;records=new Map();verified=new Set();jobs=new Set();authors=new Map();notice='';
 if(rootTutor)$('helpTeams').replaceChildren();
 if(!valid){paint();return;}
 const ctx={key,uid,n:c.session,team,tutor,epoch:epoch(c)};context=ctx;paint();
 for(const t of tutor?ids:[team]){
  stops.push(onSnapshot(ref(ctx.n,t),{includeMetadataChanges:true},s=>{
   if(!current(ctx))return;
   if(s.metadata.fromCache||s.metadata.hasPendingWrites)verified.delete(t);
   else{verified.add(t);const d=s.data()||null;records.set(t,d);if(ctx.tutor&&pending(d,ctx))lookupAuthor(ctx,d);}
   paint();
  },e=>{if(current(ctx)){verified.delete(t);notice='Assistance indisponible : '+(e.message||e);paint();}}));
 }
}
async function change(t,state){
 const ctx=context;if(!current(ctx)||jobs.has(t)||!verified.has(t))return;
 if(!ctx.tutor&&ctx.team!==t)return;
 const expected=records.get(t);const entry=state==='pending'?newHelpEntry(ctx.n):null;
 jobs.add(t);notice='';paint();
 try{
  await runTransaction(db,async tx=>{
   const path=ref(ctx.n,t);
   const [cs,rs,ms]=await Promise.all([tx.get(doc(db,'settings','current')),tx.get(path),state==='pending'?tx.get(doc(db,'members',ctx.uid)):Promise.resolve(null)]);
   const c=cs.data(),old=rs.data();
   if(!current(ctx)||!helpActive(c)||c.session!==ctx.n||!sameEpoch(epoch(c),ctx.epoch))throw Error('La phase de recherche a changé.');
   if(state==='pending'){
    if(ctx.tutor||pending(old,ctx))return;
    const member=ms?.data();
    if(member?.team!==t||typeof member.name!=='string'||!member.name)throw Error('Identité ou équipe modifiée.');
    tx.set(path,{session:ctx.n,team:t,epoch:ctx.epoch,state:'pending',requestedAt:serverTimestamp(),resolvedAt:null,eventId:entry.id});
    tx.set(entry,{session:ctx.n,team:t,epoch:ctx.epoch,at:serverTimestamp(),uid:ctx.uid,name:member.name});
   }else if(pending(old,ctx)){
    if(old.eventId!==expected?.eventId||!sameEpoch(old.requestedAt,expected?.requestedAt))throw Error('Une nouvelle demande est arrivée. Réessayez.');
    tx.set(path,{...old,state:'closed',resolvedAt:serverTimestamp()});
   }
  });
 }catch(e){if(current(ctx))notice='Demande non enregistrée : '+(e.message||e);}
 finally{if(current(ctx)){jobs.delete(t);paint();}}
}
if(rootStudent)$('helpRequest').onclick=()=>{if(context)void change(context.team,pending(records.get(context.team),context)?'closed':'pending');};
if(rootTutor)setInterval(paint,5000);
