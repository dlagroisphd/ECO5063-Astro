// Append the new extension without changing the previous saved document.
// Standard template instructions are normalized only in the new cumulative copy.
const parse = xml => {
 const d=new DOMParser().parseFromString(xml,'application/xml');
 if(d.querySelector('parsererror'))throw Error('XML Draw.io invalide.');
 return d;
};
export async function graph(xml){
 const d=parse(xml);let model=d.documentElement;
 if(model.localName==='mxfile'){
  const pages=[...model.children].filter(x=>x.localName==='diagram');
  if(pages.length!==1)throw Error('La continuité exige une carte à une seule page Draw.io.');
  model=pages[0].querySelector('mxGraphModel');
  if(!model){const raw=atob(pages[0].textContent.trim());const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));model=parse(decodeURIComponent(await new Response(stream).text())).documentElement;}
 }
 if(model.localName!=='mxGraphModel'||!model.querySelector('root'))throw Error('Structure Draw.io non reconnue.');
 return model;
}
const cell=e=>e?.localName==='mxCell'?e:e?.querySelector?.('mxCell');
const id=e=>e.getAttribute('id')||cell(e)?.getAttribute('id');
const num=(e,k)=>Number(e.getAttribute(k)||0);
const legendText='Ajoutez les concepts et les liens. Indiquez le mécanisme sur chaque flèche. Trait plein : mécanisme établi ; pointillé : relation hypothétique ou conditionnelle (à préciser).';
const plain=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim();
const isTemplateLegend=e=>{
 const c=cell(e),k=id(e);
 return /^(?:s[23]_)?legend(?:_ext\d+)?$/.test(k||'')&&c?.getAttribute('vertex')==='1'&&c.getAttribute('parent')==='1'
 &&plain(e.getAttribute('label')||c.getAttribute('value'))===legendText;
};
function referenced(e,all){
 const k=id(e);
 return all.some(other=>other!==e&&['parent','source','target'].some(attr=>cell(other)?.getAttribute(attr)===k));
}
function bounds(entries){
 const byId=new Map(entries.map(e=>[id(e),e]));let bottom=0,top=Infinity;
 // Conservative bounds include nested geometry and explicit edge points.
 function offset(e,seen=new Set()){
  const p=cell(e)?.getAttribute('parent');if(!p||seen.has(p)||!byId.has(p))return 0;
  seen.add(p);const g=cell(byId.get(p))?.querySelector('mxGeometry');
  return (g?Math.abs(num(g,'y'))+Math.abs(num(g,'height')):0)+offset(byId.get(p),seen);
 }
 for(const e of entries){
  const g=cell(e)?.querySelector('mxGeometry');if(!g)continue;
  const o=offset(e),y=num(g,'y'),h=Math.abs(num(g,'height'));
  bottom=Math.max(bottom,o+y+h);top=Math.min(top,y-o);
  for(const point of g.querySelectorAll('mxPoint'))if(point.hasAttribute('y')){
   const py=num(point,'y');bottom=Math.max(bottom,o+py);top=Math.min(top,py-o);
  }
 }
 return {bottom,top:Number.isFinite(top)?top:0};
}
// When appending to an older map, deduplicate only recognizable, unreferenced
// template instructions. Never remove a custom cell or alter scientific nodes.
function normalizeLegacyLegends(root){
 const all=[...root.children],legends=all.filter(isTemplateLegend);
 const primary=legends.find(e=>id(e)==='legend');
 if(!primary||referenced(primary,all))return;
 for(const e of legends)if(e!==primary&&!referenced(e,all))root.removeChild(e);
 const g=cell(primary)?.querySelector('mxGeometry');if(!g)return;
 const others=[...root.children].filter(e=>e!==primary);
 const {top}=bounds(others);
 const y=num(g,'y'),h=Math.abs(num(g,'height'));
 const start=others.find(e=>id(e)==='start'),sg=cell(start)?.querySelector('mxGeometry');
 // The new header is already correct. A relative edge label can have y=0,
 // so do not use such geometry as a reason to move an existing header.
 if(sg&&y>=num(sg,'y'))g.setAttribute('y',String(Math.floor((top-h-20)/10)*10));
}
export async function extendDiagram(previous,extension,n){
 const base=await graph(previous), ext=await graph(extension), root=base.querySelector('root'), er=ext.querySelector('root');
 normalizeLegacyLegends(root);
 const existing=[...root.children], incoming=[...er.children].filter(e=>!isTemplateLegend(e));
 const used=new Set(existing.map(id));const anchor=n===2?'end':'s2_end', start=`s${n}_start`;
 const anchorCell=existing.find(e=>id(e)===anchor);
 if(!anchorCell||cell(anchorCell)?.getAttribute('vertex')!=='1')throw Error('Concept de transition absent : '+anchor+'. Rétablissez ce concept dans la carte précédente avant de poursuivre.');
 if(!used.has('1'))throw Error('Calque principal absent dans la carte précédente.');
 // Use the same 30-unit transition as the start-to-panel gap within a
 // session, but stay below all previous content to avoid overlaps.
 const firstPanel=incoming.find(e=>id(e)===`s${n}_zone1`);
 const panelGeometry=cell(firstPanel)?.querySelector('mxGeometry');
 if(!panelGeometry)throw Error('Premier panneau absent du gabarit de la séance '+n+'.');
 const {bottom}=bounds(existing);
 const dy=Math.ceil(bottom+30)-num(panelGeometry,'y');
 const map=new Map([['0','0'],['1','1'],[start,anchor]]);
 for(const e of incoming){const k=id(e);if(map.has(k))continue;let next=k,i=0;while(used.has(next))next=`${k}_ext${++i}`;used.add(next);map.set(k,next);}
 for(const e of incoming){const k=id(e);if(['0','1',start].includes(k))continue;const copy=root.ownerDocument.importNode(e,true),c=cell(copy);if(copy.hasAttribute('id'))copy.setAttribute('id',map.get(k));if(c.hasAttribute('id'))c.setAttribute('id',map.get(k));for(const attr of ['parent','source','target'])if(c.hasAttribute(attr)){const target=map.get(c.getAttribute(attr));if(!target)throw Error('Référence inconnue dans le gabarit.');c.setAttribute(attr,target);}const g=c.querySelector('mxGeometry');if(g&&c.getAttribute('parent')==='1'){if(c.getAttribute('vertex')==='1')g.setAttribute('y',String(num(g,'y')+dy));for(const p of g.querySelectorAll('mxPoint'))if(p.hasAttribute('y'))p.setAttribute('y',String(num(p,'y')+dy));}root.append(copy);}
 // The transition ID must remain stable for the following session.
 if(map.get(`s${n}_end`)!==`s${n}_end`&&n===2)throw Error('Identifiant de transition déjà utilisé dans la carte précédente.');
 base.setAttribute('page','0');return new XMLSerializer().serializeToString(base);
}
