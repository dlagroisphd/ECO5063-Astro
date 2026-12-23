// Student-only incremental updates. Never send a replacement scientific graph
// while the captain is editing. Page ID is fixed only inside the student editor.
import {graph} from './diagram-continuity.js?v=342323';
import {isTutorMark} from './diagram-markup.js?v=342322';
import {partitionMap,compositeMap} from './diagram-overlay.js?v=3424';
import {protection,validateProtected} from './diagram-protection.js?v=3424';

const serial=e=>new XMLSerializer().serializeToString(e);
const cell=e=>e.localName==='mxCell'?e:e.querySelector('mxCell');
const id=e=>e.getAttribute('id')||cell(e)?.getAttribute('id');
const entries=m=>[...m.querySelector('root').children];
const page='eco5063-captain';
export async function captainPage(xml){
 return '<mxfile><diagram id="'+page+'" name="Carte conceptuelle">'+serial(await graph(xml))+'</diagram></mxfile>';
}

// The palette uses object wrappers for tutor metadata. In the captain's
// temporary copy the same visible label and explicit style marker are enough;
// the authoritative tutor XML (including metadata) remains in Firebase.
export async function captainMarks(xml){
 const m=await graph(xml),root=m.querySelector('root');
 const marks=await markIndex(xml);
 const normalized=[];
 for(const e of entries(m)){
  if(!marks.has(id(e))||e.localName==='mxCell'){normalized.push(e);continue;}
  const c=cell(e).cloneNode(true);
  c.setAttribute('id',id(e));c.setAttribute('value',e.getAttribute('label')||'');
  const mark=e.getAttribute('eco5063Annotation');
  if(mark&&!(c.getAttribute('style')||'').includes('eco5063Annotation='))c.setAttribute('style',(c.getAttribute('style')||'')+';eco5063Annotation='+mark+';');
  // Keep connectability in style, independent of the cell codec's defaults.
  if(c.getAttribute('connectable')==='0'){
   c.removeAttribute('connectable');
   if(!(c.getAttribute('style')||'').includes('connectable='))c.setAttribute('style',(c.getAttribute('style')||'')+';connectable=0;');
  }
  normalized.push(c);
 }
 // Preserve original order (in particular, parent edges before labels).
 for(const e of entries(m))root.removeChild(e);
 for(const e of normalized)root.append(e);
 return serial(m);
}
async function markIndex(xml){
 const parts=await partitionMap(xml);
 return parts.marks?new Map(entries(await graph(parts.marks)).map(e=>[id(e),e])):new Map();
}
function props(e){
 const c=cell(e),g=c.querySelector('mxGeometry'),p={id:id(e)};
 for(const k of ['parent','source','target','style','value'])if(c.hasAttribute(k))p[k]=c.getAttribute(k);
 for(const k of ['vertex','edge','connectable','visible','collapsed'])if(c.hasAttribute(k))p[k]=Number(c.getAttribute(k));
 if(g)p.geometry=serial(g);
 return p;
}
export async function annotationPatch(raw,oldGuard,previous,remote){
 // Reuse the last local scientific copy, NOT the scientific XML in the remote
 // snapshot. Only cells belonging to the tutor markup are diffed.
 const clean=await validateProtected(raw,oldGuard);
 return await preparePatch(raw,clean,previous,remote);
}
async function preparePatch(raw,clean,previous,remote){
 const combined=await compositeMap({xml:clean,markup:remote.markup});
 const next=await protection(previous,await captainMarks(combined));
 const before=await markIndex(raw),after=await markIndex(next.xml);
 const changes={u:Object.create(null),i:[],r:[]};
 const model=await graph(next.xml),siblings=entries(model);
 for(const [k,e] of after){
  const p=props(e);
  if(!before.has(k)){
   const pos=siblings.findIndex(x=>id(x)===k);
   const prior=siblings.slice(0,pos).reverse().find(x=>cell(x).getAttribute('parent')===p.parent);
   if(prior)p.previous=id(prior);
   changes.i.push(p);
  }else{
   const orig=props(before.get(k)),delta=Object.create(null);
   for(const key of new Set([...Object.keys(orig),...Object.keys(p)])){
    if(key!=='id'&&orig[key]!==p[key])delta[key]=Object.hasOwn(p,key)?p[key]:null;
   }
   if(Object.keys(delta).length)changes.u[k]=delta;
  }
 }
 // Delete child labels before their parent edge.
 changes.r=[...before.keys()].filter(k=>!after.has(k)).reverse();
 return {guard:next,removed:changes.r,patch:{u:{[page]:{cells:changes}}},empty:!changes.i.length&&!changes.r.length&&!Object.keys(changes.u).length};
}

// A positive patch acknowledgement is not sufficient: check that every
// removed ID has really disappeared, even if a faulty editor dropped its
// marker while leaving the cell behind.
export async function verifyAnnotationPatch(xml,next,removed=[]){
 await validateProtected(xml,next);
 const ids=new Set(entries(await graph(xml)).map(id));
 if(removed.some(k=>ids.has(k)))throw Error('Suppression d’annotation non confirmée.');
}
