import {auth,db} from './common.js';
import {doc,collection,getDocsFromServer,runTransaction} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const teams=['1','2','3'];
export const summaryRosterRef=()=>doc(db,'summaryRoster','current');
// Deliberately project only display names, not UIDs, email addresses or presence.
export function rosterNames(members){
 return Object.fromEntries(teams.map(t=>[t,members.filter(m=>m.team===t).map(m=>typeof m.name==='string'&&m.name.trim()?m.name.trim().slice(0,100):'Étudiant').sort((a,b)=>a.localeCompare(b,'fr-CA',{numeric:true}))]));
}
const fingerprint=names=>JSON.stringify(teams.map(t=>names?.[t]??null));
let wanted=null,synced='',busy=false,retryAt=0;
// Backfill existing locked classes and refresh any subsequently changed names.
export function syncSummaryRoster(uid,c,members){
 if(!uid||c?.teamsLocked!==true||c.resetting||!members.length||members.some(m=>!teams.includes(m.team))){
  wanted=null;synced='';retryAt=0;return;
 }
 const names=rosterNames(members),key=uid+'/'+fingerprint(names);
 wanted={uid,key,names};
 if(!busy&&key!==synced&&Date.now()>=retryAt)void publish();
}
async function publish(){
 if(!wanted||busy||wanted.key===synced)return;
 const target=wanted;busy=true;
 let success=false;
 try{
  const rows=await getDocsFromServer(collection(db,'members'));
  if(wanted?.key!==target.key||auth.currentUser?.uid!==target.uid)return;
  success=await runTransaction(db,async tx=>{
   const settings=await tx.get(doc(db,'settings','current'));
   if(wanted?.key!==target.key||auth.currentUser?.uid!==target.uid||settings.data()?.teamsLocked!==true||settings.data()?.resetting)return false;
   const members=await Promise.all(rows.docs.map(d=>tx.get(d.ref)));
   const data=members.filter(d=>d.exists()).map(d=>d.data());
   if(!data.length||data.some(m=>!teams.includes(m.team)))return false;
   const names=rosterNames(data);
   // Do not publish a roster from an outdated local event.
   if(fingerprint(names)!==fingerprint(target.names))return false;
   const r=summaryRosterRef(),current=await tx.get(r);
   if(wanted?.key!==target.key||auth.currentUser?.uid!==target.uid)return false;
   if(!current.exists()||fingerprint(current.data()?.names)!==fingerprint(names))tx.set(r,{names});
   return true;
  });
  if(success){synced=target.key;retryAt=0;}
 }catch(e){console.warn('Synchronisation des noms des équipes :',e);}
 finally{
  busy=false;
  if(wanted&&wanted.key!==target.key){retryAt=0;void publish();}
  else if(!success)retryAt=Date.now()+15000;
 }
}
