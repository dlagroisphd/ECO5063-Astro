// Official files are independent of the collaborative XML and its revisions.
import {compositeMap,sameMarkup} from './diagram-overlay.js?v=3424';
import {requireCleanMap} from './diagram-pdf-validation.js?v=342331';
import {auth,db} from './common.js';
import {doc,getDocFromServer,runTransaction,serverTimestamp,Bytes} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
export const CHUNK=800000, MAX=CHUNK*6;
export const publishedRef=n=>doc(db,'publishedConceptMaps','s'+n);
const chunkRef=(n,v,i)=>doc(db,'publishedConceptMaps','s'+n,'chunks','v'+v+'-'+i);
export const samePublication=(a,b)=>!!a&&!!b&&a.version===b.version&&a.sha256===b.sha256&&a.publishedAt?.isEqual(b.publishedAt);
export const sameSource=(a,b)=>!!a&&!!b&&a.revision===b.revision&&a.xml===b.xml&&sameMarkup(a,b)&&a.at?.isEqual(b.at);
export function canPublish(c,n){
 if(!c||c.resetting||!c.teamsLocked||![1,2,3].includes(n)||c.session!==n||c.phaseSession!==n)return false;
 const t=c.diagramTurn;
 return c.phase===9||(c.phase===8&&t?.session===n&&(t.owner==='closed'||(t.owner==='tutor'&&!t.released)));
}
export const publicationContext=c=>JSON.stringify([c?.session,c?.phase,c?.phaseSession,c?.resetting||false,c?.teamsLocked,c?.diagramTurn?.owner,c?.diagramTurn?.token,c?.diagramTurn?.released||false]);
export async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');}
export function validHeader(h,n){
 return h?.session===n&&Number.isSafeInteger(h.version)&&h.version>0&&Number.isSafeInteger(h.size)&&h.size>0&&h.size<=MAX&&h.chunkCount===Math.ceil(h.size/CHUNK)&&/^[0-9a-f]{64}$/.test(h.sha256)&&!!h.publishedAt;
}
export async function publishPdf(n,source,blob,expected,uid,context,check){
 if(!source?.xml||!source.at||!Number.isSafeInteger(source.revision))throw Error('Aucune carte sauvegardée.');
 if(blob.size>MAX||blob.size===0)throw Error('PDF trop volumineux ou vide (maximum 4,8 Mo).');
 const data=new Uint8Array(await blob.arrayBuffer()), sha256=await digest(data);
 const chunkCount=Math.ceil(data.length/CHUNK), version=(expected?.version||0)+1;
 await runTransaction(db,async tx=>{
  const [cfg,snap,header]=await Promise.all([tx.get(doc(db,'settings','current')),tx.get(doc(db,'conceptMaps','s'+n)),tx.get(publishedRef(n))]);
  if(!check()||auth.currentUser?.uid!==uid||!canPublish(cfg.data(),n)||publicationContext(cfg.data())!==context)throw Error('La séance ou la main a changé.');
  if(!sameSource(source,snap.data()))throw Error('Le brouillon ou les annotations ont changé. Vérifiez la carte et relancez la publication.');
  await requireCleanMap(await compositeMap(snap.data()));
  if(expected?!samePublication(expected,header.data()):header.exists())throw Error('Une autre publication existe. Réessayez.');
  tx.set(publishedRef(n),{session:n,version,sourceRevision:source.revision,sourceAt:source.at,publishedAt:serverTimestamp(),size:data.length,chunkCount,sha256});
  for(let i=0;i<chunkCount;i++)tx.set(chunkRef(n,version,i),{version,index:i,data:Bytes.fromUint8Array(data.slice(i*CHUNK,(i+1)*CHUNK))});
 });
 return version;
}
export async function readPublishedPdf(n,expected,check){
 const h=(await getDocFromServer(publishedRef(n))).data();
 if(!check()||!validHeader(h,n)||!samePublication(h,expected))throw Error('La publication a changé ou n’est plus disponible. Réessayez.');
 const data=new Uint8Array(h.size);
 for(let i=0;i<h.chunkCount;i++){
  const d=(await getDocFromServer(chunkRef(n,h.version,i))).data();
  if(!check())throw Error('Téléchargement annulé.');
  const bytes=d?.data?.toUint8Array();
  if(d?.version!==h.version||d.index!==i||!bytes||bytes.length!==Math.min(CHUNK,h.size-i*CHUNK))throw Error('PDF incomplet.');
  data.set(bytes,i*CHUNK);
 }
 if(await digest(data)!==h.sha256)throw Error('PDF endommagé.');
 const after=(await getDocFromServer(publishedRef(n))).data();
 if(!check()||!samePublication(h,after))throw Error('La publication a changé. Réessayez.');
 return new Blob([data],{type:'application/pdf'});
}
