// The requesting student's identity is only in the private per-session journal.
// The shared helpRequest contains an opaque eventId but no name or UID.
import {db} from './common.js';
import {collection,doc,getDocsFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
export const helpJournalRef=n=>collection(db,'helpJournal','s'+n,'entries');
export const helpEntryRef=(n,id)=>doc(helpJournalRef(n),id);
export const newHelpEntry=n=>doc(helpJournalRef(n));
const seconds=t=>t?.seconds??0,nanos=t=>t?.nanoseconds??0;
export function journalEntries(snapshot){
 return snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>seconds(b.at)-seconds(a.at)||nanos(b.at)-nanos(a.at)||a.id.localeCompare(b.id));
}
export function formatHelpTime(ts,full=true){
 if(!ts?.toDate)return 'Heure non confirmée';
 const options={timeZone:'America/Toronto',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'};
 if(full)Object.assign(options,{year:'numeric',month:'2-digit',day:'2-digit'});
 return new Intl.DateTimeFormat('fr-CA',options).format(ts.toDate());
}
export function formatHelpEntry(e){return formatHelpTime(e.at)+' — Équipe '+e.team+' — '+e.name+' a demandé l’aide du tuteur.';}
export async function readHelpJournal(n){return journalEntries(await getDocsFromServer(helpJournalRef(n)));}
