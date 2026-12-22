// View-only navigation for the single cumulative graph. Nothing is persisted.
import {graph} from './diagram-continuity.js?v=66protect2';
import {targetRegion} from './diagram-targets.js?v=34232';
export const diagramOrigin='https://embed.diagrams.net';
const root=document.getElementById('mapNavigation'),status=document.getElementById('mapNavigationStatus');
const buttons=root?[...root.querySelectorAll('[data-map-focus]')]:[];
const number=(e,k)=>{const v=Number(e?.getAttribute(k)||0);return Number.isFinite(v)&&Math.abs(v)<1e7?v:null;};
function union(rs){
 if(!rs.length)return null;
 const x=Math.min(...rs.map(r=>r.x)),y=Math.min(...rs.map(r=>r.y));
 return {x,y,w:Math.max(...rs.map(r=>r.x+r.w))-x,h:Math.max(...rs.map(r=>r.y+r.h))-y};
}
function pad(r){
 const width=Math.max(280,r.w+52),height=Math.max(220,r.h+52);
 return {x:Math.floor(r.x+(r.w-width)/2),y:Math.floor(r.y+(r.h-height)/2),width:Math.ceil(width),height:Math.ceil(height),border:24};
}
// Geometry is computed from the currently loaded XML, not hard-coded offsets
// or from another session's separate Firebase document.
export async function sessionRegions(xml,n){
 const model=await graph(xml),entries=[...model.querySelector('root').children],byId=new Map();
 for(const e of entries){
  const c=e.localName==='mxCell'?e:e.querySelector('mxCell'),id=e.getAttribute('id')||c?.getAttribute('id');
  if(id&&c)byId.set(id,c);
 }
 const memo=new Map();
 function rectangle(id,seen=new Set()){
  if(memo.has(id))return memo.get(id);
  if(seen.has(id)||seen.size>60)return null;
  const c=byId.get(id),g=c?.querySelector('mxGeometry');
  if(!g||c.getAttribute('vertex')!=='1')return null;
  const w=number(g,'width'),h=number(g,'height');let x=number(g,'x'),y=number(g,'y');
  if([x,y,w,h].some(v=>v===null)||w<0||h<0)return null;
  const parentId=c.getAttribute('parent'),parent=byId.get(parentId);
  if(parent?.getAttribute('edge')==='1')return null; // edge labels are not model-coordinate boxes
  if(parent?.getAttribute('vertex')==='1'){
   const p=rectangle(parentId,new Set([...seen,id]));if(!p)return null;
   if(g.getAttribute('relative')==='1'){x*=p.w;y*=p.h;const off=[...g.children].find(e=>e.localName==='mxPoint'&&e.getAttribute('as')==='offset');x+=number(off,'x')||0;y+=number(off,'y')||0;}
   x+=p.x;y+=p.y;
  }else if(g.getAttribute('relative')==='1')return null;
  const r={x,y,w,h};memo.set(id,r);return r;
 }
 const all=[...byId.keys()].map(id=>({id,r:rectangle(id)})).filter(e=>e.r&&e.r.w+e.r.h>0);
 const result={};
 for(let s=1;s<=Math.min(3,n);s++){
  const prefix=s===1?'':'s'+s+'_',ids=[];
  for(let i=1;i<=3;i++)for(const key of ['zone','title','a','b','c'])ids.push(prefix+key+i);
  // Anchors are shared when an extension is appended. Do not consider a lone
  // anchor a recognizable section if its three panels were all deleted.
  const own=all.filter(e=>ids.some(id=>e.id===id||e.id.startsWith(id+'_ext')));
  if(!own.length)continue;
  const anchor=s===1?'start':s===2?'end':'s2_end';
  const terminal=prefix+'end',legend=prefix+'legend';
  const markers=[...own,...all.filter(e=>[anchor,terminal,legend].includes(e.id))];
  const b=union(markers.map(e=>e.r));
  // Include nearby added concepts (including ones outside the panel outline).
  // The template landmarks delimit the portion vertically.
  const nearby=all.filter(e=>e.r.y+e.r.h/2>=b.y&&e.r.y+e.r.h/2<=b.y+b.h);
  result[s]=pad(union([...markers,...nearby].map(e=>e.r)));
 }
 return result;
}
let context=0,choice=0,requested=0,target=null,sequence=0,ack=null;
function note(text=''){if(status){status.textContent=text;status.hidden=!text;}}
function paint(){if(!root)return;root.hidden=!context;for(const b of buttons){const k=Number(b.dataset.mapFocus);b.disabled=!target||k>context;b.setAttribute('aria-pressed',String(k===choice));b.classList.toggle('mapCurrentSession',k===context&&k>0);}}
function cancel(){sequence++;if(ack){clearTimeout(ack.timer);ack=null;}}
export function setNavigationContext(n){
 n=[1,2,3].includes(n)?n:0;
 if(n===context)return;
 cancel();target=null;context=n;choice=requested=n>1?n:0;note();paint();
}
export function detachNavigation(frame,message=''){
 if(frame&&target?.frame!==frame)return;
 cancel();target=null;note(message);paint();
}
export function navigationUnavailable(message){detachNavigation(null,message);}
export async function navigationLoadOptions(n,xml){
 // A supported initial view improves centering without altering the XML.
 if(context!==n)return {};
 const section=requested;
 if(!section)return {fit:1,maxFitScale:1};
 try{const region=(await sessionRegions(xml,n))[section];if(region)return {viewbox:region};}
 catch{}
 return {fit:1,maxFitScale:1};
}
export function attachNavigation(n,frame,xmlGetter,options={}){
 if(!root||context!==n||!frame)return;
 cancel();target={n,frame,xmlGetter,busy:options.busy||(()=>false)};
 // Load was acknowledged; the supplied option determines the actual focus.
 if(options.loadOptions?.viewbox)choice=requested;
 else if(options.loadOptions?.fit){choice=0;requested=0;}
 note();paint();
}
export async function focusSection(section){
 const current=target,serial=++sequence;
 if(!current||![0,1,2,3].includes(section)||section>context)return;
 if(ack){clearTimeout(ack.timer);ack=null;}
 if(current.busy()){note('Une opération sur la carte est en cours. Réessayez ensuite.');return;}
 let action;
 if(section===0)action={action:'fit',border:24,maxScale:1};
 else {
  try{
   const r=(await sessionRegions(current.xmlGetter(),current.n))[section];
   if(!r)throw Error('Repères de séance absents.');
   action={action:'viewbox',viewbox:r};
  }catch{
   if(target===current&&sequence===serial)note('Impossible de repérer cette portion. Utilisez la vue d’ensemble ou le zoom de Draw.io.');
   return;
  }
 }
 if(target!==current||sequence!==serial||current.busy())return;
 note('Recentrage…');
 ack={event:action.action,section,timer:setTimeout(()=>{
  ack=null;note('Recentrage non confirmé par Draw.io. Utilisez ses commandes de zoom.');
 },4000)};
 try{current.frame.contentWindow.postMessage(JSON.stringify(action),diagramOrigin);}
 catch{clearTimeout(ack.timer);ack=null;note('Recentrage indisponible. Utilisez les commandes de Draw.io.');}
}
// Locate the same cell in the currently displayed (possibly newer) XML.
export async function focusMapTarget(id){
 if(!id)return focusSection(0);
 const current=target,serial=++sequence;
 if(!current){note('Carte en cours de chargement. Réessayez.');return;}
 if(ack){clearTimeout(ack.timer);ack=null;}
 if(current.busy()){note('Une opération sur la carte est en cours. Réessayez ensuite.');return;}
 let region;
 try{region=await targetRegion(current.xmlGetter(),id);}catch{}
 if(target!==current||sequence!==serial||current.busy())return;
 if(!region){note('Élément supprimé ou non localisable dans cette version de la carte.');return;}
 note('Localisation…');
 ack={event:'viewbox',section:null,timer:setTimeout(()=>{ack=null;note('Localisation non confirmée par Draw.io.');},4000)};
 try{current.frame.contentWindow.postMessage(JSON.stringify({action:'viewbox',viewbox:region}),diagramOrigin);}
 catch{clearTimeout(ack.timer);ack=null;note('Localisation indisponible.');}
}
export function navigationReply(frame,m){
 if(target?.frame!==frame||!ack||m?.event!==ack.event)return;
 clearTimeout(ack.timer);if(ack.section===null)choice=-1;else choice=requested=ack.section;ack=null;note();paint();
}
for(const b of buttons)b.onclick=()=>focusSection(Number(b.dataset.mapFocus));
paint();
