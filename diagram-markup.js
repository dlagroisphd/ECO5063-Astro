// Remove ONLY dedicated annotation palette objects from exported / inherited XML.
// No color-based heuristics: scientifically significant red/orange cells survive.
import {graph} from './diagram-continuity.js?v=66protect2';
const names=new Set(['correct','clarify','note','link']);
const cell=e=>e?.localName==='mxCell'?e:e?.querySelector('mxCell');
const id=e=>e.getAttribute('id')||cell(e)?.getAttribute('id');
export function isTutorMark(e){
 const c=cell(e);
 if(!c||(!c.hasAttribute('vertex')&&!c.hasAttribute('edge')))return false;
 if(names.has(e.getAttribute('eco5063Annotation')))return true;
 return (c.getAttribute('style')||'').split(';').some(s=>s.startsWith('eco5063Annotation=')&&names.has(s.slice('eco5063Annotation='.length)));
}
export async function stripTutorMarks(xml){
 const m=await graph(xml),root=m.querySelector('root'),entries=[...root.children];
 const removed=new Set(entries.filter(isTutorMark).map(id));
 if(!removed.size)return xml;
 const byId=new Map(entries.map(e=>[id(e),e]));
 // Edge labels belong to the suggested link and must not survive its removal.
 // Other dependencies are not silently deleted: ask for an explicit correction.
 let changed=true;
 while(changed){
  changed=false;
  for(const e of entries){
   const k=id(e),c=cell(e),parent=c?.getAttribute('parent');
   if(!removed.has(k)&&removed.has(parent)){
    const p=cell(byId.get(parent));
    if(p?.getAttribute('edge')==='1'&&c?.getAttribute('vertex')==='1'&&c.querySelector('mxGeometry')?.getAttribute('relative')==='1'){
     removed.add(k);changed=true;
    }
   }
  }
 }
 for(const e of entries){
  if(removed.has(id(e)))continue;
  const c=cell(e);
  if(['parent','source','target'].some(k=>removed.has(c?.getAttribute(k)))){
   throw Error('Un concept ou un lien ordinaire est attaché à une annotation. Dissociez-le du repère dans Draw.io avant l’export ou la séance suivante.');
  }
 }
 for(const e of entries)if(removed.has(id(e)))root.removeChild(e);
 return new XMLSerializer().serializeToString(m);
}
