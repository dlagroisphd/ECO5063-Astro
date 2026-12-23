// Durable, private copies of the committed collective map. No reference-map data.
import {compositeMap,partitionMap,markupOf,markupRevision,sameMarkup} from './diagram-overlay.js?v=3424';
import {db} from './common.js';
import {doc,collection,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
export const checkpointCollection=n=>collection(db,'conceptMapBackups','s'+n,'points');
export const mapRef=n=>doc(db,'conceptMaps','s'+n);
export const settingsRef=()=>doc(db,'settings','current');
export const mapPhase=(c,n)=>!!c&&c.session===n&&c.phaseSession===n&&c.phase===8&&c.resetting!==true;
export const mapCheckpointOwner=t=>t?.owner||'';
export function checkpoint(tx,n,map,reason,fromOwner,toOwner,uid){
 if(!map)return false;
 if(typeof map.xml!=='string'||!Number.isInteger(map.revision)||map.revision<1)
  throw Error('Carte enregistrée invalide : point de restauration impossible.');
 const ref=doc(checkpointCollection(n));
 tx.set(ref,{session:n,xml:map.xml,revision:map.revision,...(map.markup?{markup:map.markup}:{}),sourceAt:map.at??null,at:serverTimestamp(),
  reason,fromOwner:fromOwner||'',toOwner:toOwner||'',uid});
 return true;
}
export function checkpointLabel(p){
 const name=x=>x==='tutor'?'Tuteur':x==='closed'?'Carte terminée':/^[123]$/.test(x)?'Équipe '+x:'—';
 const why={start:'Début de la carte conceptuelle',transfer:name(p.fromOwner)+' → '+name(p.toOwner),end:'Fin de séance',close:'Carte terminée',manual:'Point manuel',beforeRestore:'Avant restauration'};
 return (why[p.reason]||'Point de restauration')+' · rév. '+p.revision;
}
export function validRestoreXml(xml){
 if(typeof xml!=='string'||!xml.length||new TextEncoder().encode(xml).length>800000)return false;
 const x=new DOMParser().parseFromString(xml,'application/xml');
 return !x.querySelector('parsererror')&&['mxfile','mxGraphModel'].includes(x.documentElement.localName);
}
// This only writes if the tutor still has the same lease. The prior XML is
// captured atomically, and the live map obtains a new revision and lease.
export async function restoreInTransaction(tx,n,pointId,turnToken,uid,newToken){
 const settings=settingsRef(),map=mapRef(n),point=doc(checkpointCollection(n),pointId);
 // An earlier session cannot be rolled back if a later cumulative map
 // has already branched from it. Restoring it alone would break continuity.
 const later=[2,3].filter(k=>k>n);
 const [cs,ms,ps,...future]=await Promise.all([tx.get(settings),tx.get(map),tx.get(point),...later.map(k=>tx.get(mapRef(k)))]);

 const c=cs.data(),old=ms.data(),p=ps.data(),t=c?.diagramTurn;
 if(!mapPhase(c,n)||t?.session!==n||t.owner!=='tutor'||t.released||t.token!==turnToken)
  throw Error('Reprenez la main : la séance ou le tour a changé.');
 if(!p||p.session!==n||!validRestoreXml(p.xml))throw Error('Point de restauration absent ou XML invalide.');
 if(!old||!validRestoreXml(old.xml)||!Number.isInteger(old.revision)||old.revision<1)
  throw Error('Carte actuelle invalide : restauration interrompue.');
 if(old.xml===p.xml&&sameMarkup(old,p))return {unchanged:true,turn:t,revision:old.revision};
 if(future.some(s=>s.exists()))throw Error('Une carte cumulative d’une séance suivante existe déjà. Restaurer cette ancienne séance seule romprait la continuité.');
 checkpoint(tx,n,old,'beforeRestore','tutor','tutor',uid);
 const revision=old.revision+1,turn={...t,token:newToken,released:false};
 const parts=await partitionMap(await compositeMap(p));
 tx.set(map,{xml:parts.base,markup:markupOf(parts,markupRevision(old)+1),revision,at:serverTimestamp()});
 tx.set(doc(db,'conceptMapLogs','s'+n),{['r'+(revision%4)]:{revision,at:serverTimestamp(),uid,tutor:true}},{merge:true});
 tx.update(settings,{diagramTurn:turn});
 return {unchanged:false,turn,revision};
}
