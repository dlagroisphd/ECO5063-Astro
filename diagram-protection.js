import {graph} from './diagram-continuity.js?v=66protect2';
import {isTutorMark,stripTutorMarks as stripForAnnotations} from './diagram-markup.js?v=342322';
const cell=e=>e?.localName==='mxCell'?e:e?.querySelector('mxCell');
const id=e=>e.getAttribute('id')||cell(e)?.getAttribute('id');
const entries=m=>[...m.querySelector('root').children];
const content=e=>cell(e)?.hasAttribute('vertex')||cell(e)?.hasAttribute('edge')||!['0','1'].includes(id(e))&&cell(e)?.getAttribute('parent')!=='0';
const keys=['editable','movable','resizable','deletable','rotatable','bendable','disconnectable','cloneable','locked'];
const styleMap=s=>new Map(s.split(';').filter(Boolean).map(x=>{const i=x.indexOf('=');return i<0?[x,null]:[x.slice(0,i),x.slice(i+1)];}));
const styleString=m=>[...m].map(([k,v])=>v===null?k:k+'='+v).join(';')+';';
const serial=m=>new XMLSerializer().serializeToString(m);
function canonical(e){return JSON.stringify([e.localName,[...e.attributes].map(a=>[a.name,a.name==='style'?[...styleMap(a.value)].sort():a.value]).sort((a,b)=>a[0].localeCompare(b[0])),[...e.childNodes].filter(n=>n.nodeType===1||n.nodeType===3&&n.textContent.trim()).map(n=>n.nodeType===1?canonical(n):n.textContent)]);}
function index(model){
 const all=new Map();
 for(const e of entries(model)){const k=id(e);if(!k||all.has(k))throw Error('Identifiant Draw.io absent ou dupliqué.');all.set(k,e);}
 return all;
}
// Every captain receives a fresh server-based guard. In session 1 previous=null:
// tutor marks are still protected; no ordinary concepts from this session are locked.
export async function protection(previous,current){
 const old=previous?await graph(previous):null,model=await graph(current),all=index(model);
 const inherited=new Set(old?entries(old).filter(content).map(id):[]);
 const annotationIds=new Set([...all].filter(([,e])=>isTutorMark(e)).map(([k])=>k));
 // Include any child label or grouped content of the marks, recursively.
 const children=new Map();
 for(const [k,e] of all){const parent=cell(e)?.getAttribute('parent');if(!children.has(parent))children.set(parent,[]);children.get(parent).push(k);}
 const queue=[...annotationIds];
 for(let i=0;i<queue.length;i++)for(const k of children.get(queue[i])||[])if(!annotationIds.has(k)){annotationIds.add(k);queue.push(k);}
 const baseline=new Map([...all].filter(([k])=>inherited.has(k)||annotationIds.has(k)).map(([k,e])=>[k,e.cloneNode(true)]));
 // Preserve ancestors, including layers, so a mark cannot be indirectly moved,
 // hidden, removed or regrouped. The ordinary main layer remains editable.
 const annotationAncestors=new Set(annotationIds);
 for(const k of annotationIds){let p=cell(all.get(k))?.getAttribute('parent');while(p&&p!=='0'&&all.has(p)&&!annotationAncestors.has(p)){annotationAncestors.add(p);p=cell(all.get(p))?.getAttribute('parent');}}
 for(const e of baseline.values()){let p=cell(e)?.getAttribute('parent');while(p&&p!=='0'&&all.has(p)&&!baseline.has(p)){const a=all.get(p);baseline.set(p,a.cloneNode(true));p=cell(a)?.getAttribute('parent');}}
 const locked=new Set([...baseline].filter(([,e])=>content(e)).map(([k])=>k));
 // The flags only exist in the captain's local editor. Saving strips them.
 for(const [k,e] of all){if(!locked.has(k))continue;const c=cell(e),s=styleMap(c.getAttribute('style')||'');for(const key of keys)s.set(key,key==='locked'?'1':'0');c.setAttribute('style',styleString(s));}
 return {baseline,locked,annotationIds,annotationAncestors,xml:locked.size?serial(model):current};
}
export async function validateProtected(xml,p){
 const model=await graph(xml),all=index(model);
 const message=(k,missing=false)=>p.annotationAncestors?.has(k)
   ? 'Annotation du tuteur '+(missing?'supprimée':'modifiée')+' — annulez cette modification dans Draw.io (Ctrl+Z).'
   : (missing?'Élément antérieur supprimé : ':'Modification d’un élément protégé : ')+k;
 for(const [k,original] of p.baseline){
  const e=all.get(k);if(!e)throw Error(message(k,true));
  if(p.locked.has(k)){
   const c=cell(e),o=cell(original),s=styleMap(c.getAttribute('style')||''),before=styleMap(o.getAttribute('style')||'');
   for(const key of keys){if(before.has(key))s.set(key,before.get(key));else s.delete(key);}
   if(s.size||o.hasAttribute('style'))c.setAttribute('style',s.size?styleString(s):'');else c.removeAttribute('style');
  }
  if(canonical(e)!==canonical(original))throw Error(message(k));
 }
 for(const [k,e] of all){
  if(!p.baseline.has(k)&&p.locked.has(cell(e)?.getAttribute('parent')))throw Error('Ajout dans un groupe protégé interdit. Créez le concept à l’extérieur du groupe.');
  if(isTutorMark(e)&&!p.annotationIds?.has(k))throw Error('Seul le tuteur peut ajouter une annotation dédiée. Annulez cet ajout (Ctrl+Z).');
 }
 return p.locked.size?serial(model):xml;
}

// In annotation-only mode every ordinary cell is protected, not the marks.
// Validate the scientific content against the exact starting snapshot; only
// the extracted marks are ever committed by this editor.
export async function annotationProtection(current){
 const model=await graph(current),base=await graph(await stripForAnnotations(current)),all=index(model),baseline=index(base);
 const locked=new Set([...baseline].filter(([,e])=>content(e)).map(([k])=>k));
 for(const k of locked){const c=cell(all.get(k)),s=styleMap(c.getAttribute('style')||'');for(const key of keys)s.set(key,key==='locked'?'1':'0');c.setAttribute('style',styleString(s));}
 return {baseline,locked,xml:serial(model),annotationOnly:true};
}
export async function validateAnnotationOnly(xml,p){
 const model=await graph(xml),all=index(model);
 for(const k of p.locked){
  const e=all.get(k);if(!e)throw Error('Concept supprimé : annulez cette modification (Ctrl+Z).');
  const c=cell(e),o=cell(p.baseline.get(k)),s=styleMap(c.getAttribute('style')||''),before=styleMap(o.getAttribute('style')||'');
  for(const key of keys){if(before.has(key))s.set(key,before.get(key));else s.delete(key);}
  if(s.size||o.hasAttribute('style'))c.setAttribute('style',s.size?styleString(s):'');else c.removeAttribute('style');
 }
 const base=index(await graph(await stripForAnnotations(serial(model))));
 if(base.size!==p.baseline.size||[...p.baseline].some(([k,e])=>!base.has(k)||canonical(e)!==canonical(base.get(k))))throw Error('Mode annotations : seuls les repères du tuteur sont modifiables. Annulez les changements aux concepts ou flèches (Ctrl+Z).');
 return serial(model);
}
