// Targets of annotations are stable cell IDs in the last saved cumulative map.
// Text extracted from Draw.io is rendered by the host as text, never as HTML.
import {graph} from './diagram-continuity.js?v=66protect2';
const cell=e=>e.localName==='mxCell'?e:e.querySelector('mxCell');
const id=e=>e.getAttribute('id')||cell(e)?.getAttribute('id');
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
const short=s=>s.slice(0,180);
const val=(e,c)=>clean(e.getAttribute('label')||e.getAttribute('value')||c.getAttribute('value')||'');
const number=(e,k)=>{const v=Number(e?.getAttribute(k)||0);return Number.isFinite(v)&&Math.abs(v)<1e7?v:null;};
const panelRE=/^((?:s[23]_)?)(zone|title)([1-3])(?:_ext\d+)?$/;
const reserved=/^(?:s[23]_)?(?:title[1-3]|legend)(?:_ext\d+)?$/;
export async function mapTargets(xml){
 const model=await graph(xml),byId=new Map(),choices=[];
 for(const e of model.querySelector('root').children){const c=cell(e),k=id(e);if(c&&k)byId.set(k,{e,c,label:val(e,c)});}
 for(const [k,{e,c,label}] of byId){
  if(k.length>200||!k||reserved.test(k))continue;
  const panel=k.match(panelRE);
  if(panel?.[2]==='zone'){
   const title=byId.get(panel[1]+'title'+panel[3])?.label||'Panneau '+((panel[1]?Number(panel[1][1])-1:0)*3+Number(panel[3]));
   choices.push({id:k,kind:'panel',label:short(title)});
  }else if(c.getAttribute('vertex')==='1'){
   // Skip labels that belong to edges. The edge itself is the target.
   if(byId.get(c.getAttribute('parent'))?.c.getAttribute('edge')==='1')continue;
   choices.push({id:k,kind:'concept',label:short(label||'Concept sans texte')});
  }else if(c.getAttribute('edge')==='1'){
   const from=byId.get(c.getAttribute('source'))?.label||'origine non raccordée';
   const to=byId.get(c.getAttribute('target'))?.label||'destination non raccordée';
   choices.push({id:k,kind:'edge',label:short((label?label+' · ':'')+from+' → '+to)});
  }
 }
 return {choices,byId};
}
function union(rs){if(!rs.length)return null;const x=Math.min(...rs.map(r=>r.x)),y=Math.min(...rs.map(r=>r.y));return {x,y,w:Math.max(...rs.map(r=>r.x+r.w))-x,h:Math.max(...rs.map(r=>r.y+r.h))-y};}
export async function targetRegion(xml,key){
 const {byId}=await mapTargets(xml),entry=byId.get(key);if(!entry)return null;
 const memo=new Map();
 function rect(k,seen=new Set()){
  if(memo.has(k))return memo.get(k);
  if(seen.has(k)||seen.size>60)return null;
  const c=byId.get(k)?.c,g=c?.querySelector('mxGeometry');if(!g||c.getAttribute('vertex')!=='1')return null;
  let x=number(g,'x'),y=number(g,'y');const w=number(g,'width'),h=number(g,'height');
  if([x,y,w,h].some(v=>v===null)||w<0||h<0)return null;
  const parent=c.getAttribute('parent'),p=byId.get(parent)?.c;
  if(p?.getAttribute('edge')==='1')return null;
  if(p?.getAttribute('vertex')==='1'){
   const offset=rect(parent,new Set([...seen,k]));if(!offset)return null;
   if(g.getAttribute('relative')==='1'){
    const off=[...g.children].find(e=>e.localName==='mxPoint'&&e.getAttribute('as')==='offset');
    x=x*offset.w+(number(off,'x')||0);y=y*offset.h+(number(off,'y')||0);
   }
   x+=offset.x;y+=offset.y;
  }else if(g.getAttribute('relative')==='1')return null;
  const r={x,y,w,h};memo.set(k,r);return r;
 }
 let r=rect(key);
 if(entry.c.getAttribute('edge')==='1'){
  const c=entry.c,g=c.querySelector('mxGeometry'),parent=c.getAttribute('parent'),p=rect(parent);
  const rs=[rect(c.getAttribute('source')),rect(c.getAttribute('target'))].filter(Boolean);
  if(g)for(const point of g.querySelectorAll('mxPoint')){
   if(point.getAttribute('as')==='offset')continue;
   const x=number(point,'x'),y=number(point,'y');
   if(x!==null&&y!==null)rs.push({x:x+(p?.x||0),y:y+(p?.y||0),w:0,h:0});
  }
  r=union(rs);
 }
 if(!r)return null;
 // Minimum extent leaves context around a single node and avoids extreme zoom.
 const width=Math.max(420,r.w+100),height=Math.max(300,r.h+100);
 return {x:Math.floor(r.x+(r.w-width)/2),y:Math.floor(r.y+(r.h-height)/2),width:Math.ceil(width),height:Math.ceil(height),border:24};
}
