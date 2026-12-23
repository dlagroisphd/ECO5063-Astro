// A map has a single scientific XML writer. The tutor-only markup field is
// independently versioned, even while a captain owns the scientific XML.
// Legacy maps without markup retain the annotations embedded in their XML.
import {graph} from './diagram-continuity.js?v=342323';
import {isTutorMark,stripTutorMarks} from './diagram-markup.js?v=342322';
const cell=e=>e?.localName==='mxCell'?e:e?.querySelector('mxCell');
const id=e=>e.getAttribute('id')||cell(e)?.getAttribute('id');
const children=m=>[...m.querySelector('root').children];
const serial=m=>new XMLSerializer().serializeToString(m);
const bytes=s=>new TextEncoder().encode(s).length;
export const markupRevision=m=>m?.markup?.revision||0;
export const sameMarkup=(a,b)=>markupRevision(a)===markupRevision(b)&&(a?.markup?.xml||'')===(b?.markup?.xml||'')&&(a?.markup?.count||0)===(b?.markup?.count||0);
export async function partitionMap(xml){
 const model=await graph(xml),base=await stripTutorMarks(xml),clean=await graph(base);
 const ordinary=new Set(children(clean).map(id)),root=model.querySelector('root');
 const count=children(model).filter(isTutorMark).length;
 for(const e of children(model))if(ordinary.has(id(e)))root.removeChild(e);
 for(const a of [...model.attributes])model.removeAttribute(a.name);
 const marks=count?serial(model):'';
 if(bytes(base)>800000||bytes(marks)>120000||count>1000)throw Error('Carte ou annotations trop volumineuses (800 ko / 120 ko).');
 return {base,marks,count};
}
export function markupOf(parts,revision){
 return {xml:parts.marks,revision,count:parts.count};
}
export async function compositeMap(data){
 if(!data?.xml)throw Error('Aucune carte enregistrée.');
 if(!data.markup)return data.xml;
 // An explicit empty markup is authoritative even if an old XML still
 // contains the legacy annotations (migration without taking the hand).
 const base=await stripTutorMarks(data.xml);
 if(data.markup.count===0&&data.markup.xml==='')return base;
 if(!data.markup.xml||!Number.isInteger(data.markup.count)||data.markup.count<1)throw Error('Calque d’annotations invalide.');
 const m=await graph(base),overlay=await graph(data.markup.xml),root=m.querySelector('root');
 const baseIds=new Set(children(m).map(id)),marks=children(overlay),markIds=new Set(marks.map(id));
 if(marks.filter(isTutorMark).length!==data.markup.count||marks.some(e=>!id(e)||baseIds.has(id(e)))||markIds.size!==marks.length)throw Error('Calque d’annotations incohérent.');
 // Accept only dedicated marks and their edge-label children.
 for(const e of marks)if(!isTutorMark(e)){
  const c=cell(e),p=marks.find(x=>id(x)===c?.getAttribute('parent'));
  if(!p||cell(p)?.getAttribute('edge')!=='1'||c?.getAttribute('vertex')!=='1'||c.querySelector('mxGeometry')?.getAttribute('relative')!=='1')throw Error('Objet non autorisé dans le calque d’annotations.');
 }
 // A concept can be removed or regrouped by the captain after the tutor
 // marks it. Keep the mark (never auto-resolve); detach missing endpoints
 // and move an orphaned annotation to the principal layer.
 const all=new Set([...baseIds,...markIds]);
 for(const e of marks){
  const copy=root.ownerDocument.importNode(e,true),c=cell(copy);
  if(!all.has(c.getAttribute('parent'))){if(!baseIds.has('1'))throw Error('Calque principal absent.');c.setAttribute('parent','1');}
  for(const attr of ['source','target'])if(c.hasAttribute(attr)&&!all.has(c.getAttribute(attr)))c.removeAttribute(attr);
  root.append(copy);
 }
 return serial(m);
}
