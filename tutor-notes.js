import {auth,db,$} from './common.js';
import {doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {helpJournalRef,journalEntries,formatHelpEntry} from './help-journal.js?v=34211';
const root=$('notesSetup'),body=$('notesBody'),toggle=$('notesToggle'),fields={general:'notesGeneral',team1:'notesTeam1',team2:'notesTeam2',team3:'notesTeam3'};
const blank=()=>Object.fromEntries(Object.keys(fields).map(k=>[k,'']));
const read=d=>Object.fromEntries(Object.keys(fields).map(k=>[k,typeof d?.[k]==='string'?d[k]:'']));
const same=(a,b)=>Object.keys(fields).every(k=>a[k]===b[k]);
const records=new Map();
let uid=null,active=null,stop=null,journalStop=null,expanded=false;
const path=n=>doc(db,'tutorNotes','s'+n);
const dirty=r=>!same(r.draft,r.saved);
const valid=r=>!!r&&uid===r.uid&&auth.currentUser?.uid===r.uid&&records.get(r.n)===r;
function paint(update=false){
 root.hidden=!active;body.hidden=!expanded;toggle.textContent=expanded?'Réduire le carnet de notes':'Ouvrir le carnet de notes';toggle.setAttribute('aria-expanded',String(expanded));
 if(!active){for(const id of Object.values(fields)){$(id).value='';$(id).disabled=true;}$('notesCompactStatus').textContent='';$('notesStatus').textContent='';return;}
 const r=active;
 $('notesContext').textContent='Séance '+r.n+' — notes privées, réservées au tuteur.';
 for(const [k,id] of Object.entries(fields)){if(update)$(id).value=r.draft[k];$(id).disabled=!r.ready;}
 const message=r.error||(r.job?'Enregistrement…':!r.ready?'Vérification sur le serveur…':dirty(r)?'Modifications à sauvegarder.':'Notes enregistrées.');
 const others=[...records.values()].filter(v=>v!==r&&(dirty(v)||v.job));
 const background=others.length?' · Notes non confirmées : séance'+(others.length>1?'s ':' ')+others.map(v=>v.n).sort((a,b)=>a-b).join(', ')+'. Revenez à la séance concernée dans Configuration si le message persiste.':'';
 $('notesStatus').textContent=message+background;$('notesCompactStatus').textContent=message+background;
 $('notesSave').disabled=!r.ready||!!r.job||!dirty(r)||r.conflict;
 $('notesReload').hidden=!r.conflict;
}
function clearJournal(){
 if(journalStop)journalStop();journalStop=null;$('notesHelpRows').replaceChildren();$('notesHelpCount').textContent='';$('notesHelpStatus').textContent='';
}
function bindJournal(r){
 clearJournal();$('notesHelpStatus').textContent='Lecture du journal…';
 journalStop=onSnapshot(helpJournalRef(r.n),{includeMetadataChanges:true},s=>{
  if(!valid(r)||active!==r)return;
  if(s.metadata.fromCache||s.metadata.hasPendingWrites){$('notesHelpStatus').textContent='Journal : confirmation serveur en attente.';return;}
  const entries=journalEntries(s),host=$('notesHelpRows');host.replaceChildren();
  $('notesHelpCount').textContent=entries.length+' demande'+(entries.length===1?'':'s');
  $('notesHelpStatus').textContent=entries.length?'':'Aucune demande enregistrée.';
  for(const e of entries){const li=document.createElement('li');li.textContent=formatHelpEntry(e);host.append(li);}
 },e=>{if(valid(r)&&active===r){$('notesHelpRows').replaceChildren();$('notesHelpCount').textContent='';$('notesHelpStatus').textContent='Journal indisponible : '+(e.message||e);}});
}
function schedule(r){clearTimeout(r.timer);r.timer=setTimeout(()=>void save(r),1000);}
async function save(r){
 if(!valid(r)||!r.ready||r.conflict)return false;
 clearTimeout(r.timer);
 if(r.job){if(!await r.job)return false;return dirty(r)?save(r):true;}
 if(!dirty(r))return true;
 const value={...r.draft},rev=r.revision;
 r.error='';
 const work=runTransaction(db,async tx=>{
  const [cs,ns]=await Promise.all([tx.get(doc(db,'settings','current')),tx.get(path(r.n))]);
  if(!valid(r)||!cs.exists()||cs.data().resetting)throw Error('Réinitialisation ou connexion modifiée.');
  if((ns.data()?.revision||0)!==rev){r.conflict=true;throw Error('Version modifiée dans une autre fenêtre. Copiez le brouillon avant de recharger.');}
  tx.set(path(r.n),{session:r.n,...value,revision:rev+1,updatedAt:serverTimestamp(),updatedBy:r.uid});
 });
 r.job=work.then(()=>{if(valid(r)){r.saved=value;r.revision=rev+1;r.error='';}return true;},e=>{if(valid(r))r.error='Sauvegarde impossible : '+(e.message||e);return false;});
 if(valid(r))paint();
 const ok=await r.job;r.job=null;
 if(valid(r)&&ok&&dirty(r))schedule(r);
 if(valid(r))paint();return ok;
}
export function notesHaveDraft(){return [...records.values()].some(r=>dirty(r)||r.job);}
export async function flushTutorNotes(){
 for(const r of records.values())if(dirty(r)||r.job){if(!await save(r))return false;}
 return !notesHaveDraft();
}
// Configuration can revisit a previous session with a retained, unresolved draft.
// The active session must first be saved; archive/logout still check every record.
export async function flushActiveTutorNotes(){
 const r=active;
 if(!r||!dirty(r)&&!r.job)return true;
 return await save(r)&&!dirty(r)&&!r.job;
}
export function clearTutorNotes(){
 if(stop)stop();stop=null;clearJournal();for(const r of records.values())clearTimeout(r.timer);records.clear();uid=null;active=null;expanded=false;paint(true);
}
export function syncTutorNotes(user,c){
 if(!user||c?.resetting){clearTutorNotes();return;}
 if(uid!==user){clearTutorNotes();uid=user;}
 const n=Number(c?.session);
 if(![1,2,3].includes(n)){
  if(stop)stop();stop=null;clearJournal();
  if(active&&(dirty(active)||active.job))void save(active);
  active=null;paint(true);return;
 }
 if(active?.n===n)return;
 selectSession(n,expanded);
}
function selectSession(n,keepOpen=true){
 if(!uid||![1,2,3].includes(n)||active?.n===n)return;
 const user=uid;
 if(stop)stop();stop=null;
 if(active&&(dirty(active)||active.job))void save(active);
 let r=records.get(n);
 if(!r){r={uid:user,n,saved:blank(),draft:blank(),revision:0,ready:false,conflict:false,error:'',job:null,timer:null};records.set(n,r);}
 active=r;expanded=keepOpen;paint(true);bindJournal(r);
 stop=onSnapshot(path(n),{includeMetadataChanges:true},s=>{
  if(!valid(r)||active!==r||s.metadata.fromCache||s.metadata.hasPendingWrites)return;
  const d=s.data(),rev=d?.revision||0;
  if(r.job)return;
  if(!r.ready||!dirty(r)){r.saved=read(d);r.draft={...r.saved};r.revision=rev;r.ready=true;r.conflict=false;r.error='';paint(true);}
  else if(rev!==r.revision){r.conflict=true;r.error='Version modifiée sur le serveur. Copiez vos notes avant de recharger.';paint();}
 },e=>{if(valid(r)){r.error='Lecture indisponible : '+(e.message||e);paint();}});
}
toggle.onclick=()=>{expanded=!expanded;paint();};
for(const [k,id] of Object.entries(fields))$(id).oninput=()=>{if(!active?.ready)return;active.draft[k]=$(id).value;active.error=active.conflict?active.error:'';schedule(active);paint();};
$('notesSave').onclick=()=>{if(active)void save(active);};
$('notesReload').onclick=()=>{if(active?.conflict&&confirm('Abandonner le brouillon local et recharger les notes enregistrées ?')){const r=active;const n=r.n;clearTimeout(r.timer);records.delete(n);active=null;selectSession(n,true);paint();}};
window.addEventListener('beforeunload',e=>{if(notesHaveDraft()){e.preventDefault();e.returnValue='';}});
