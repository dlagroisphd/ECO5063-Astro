// Local, deliberately limited TikZ reader. Never runs TeX, inserts source HTML,
// downloads images, or sends any guide text to Draw.io or another service.
const CM=64;
const maxNodes=100,maxEdges=250;
const NS='http://www.w3.org/2000/svg';
const fail=message=>{throw new Error(message);};
const esc=(s,i)=>{let n=0;while(i>0&&s[--i]==='\\')n++;return n%2===1;};
function group(s,pos,open='{',close='}'){
 while(/\s/.test(s[pos]||'')&&pos<s.length)pos++;
 if(s[pos]!==open)fail('Argument TikZ manquant.');
 let depth=1,brace=0;
 for(let i=pos+1;i<s.length;i++){
  if(esc(s,i))continue;
  if(open==='['){if(s[i]==='{')brace++;if(s[i]==='}')brace--;if(brace)continue;}
  if(s[i]===open)depth++;
  if(s[i]===close&&--depth===0)return {value:s.slice(pos+1,i),end:i+1};
 }
 fail('Délimiteurs TikZ déséquilibrés.');
}
function options(s){
 const parts=[];let brace=0,bracket=0,start=0;
 for(let i=0;i<s.length;i++){
  if(esc(s,i))continue;
  if(s[i]==='{')brace++;else if(s[i]==='}')brace--;
  else if(s[i]==='[')bracket++;else if(s[i]===']')bracket--;
  else if(s[i]===','&&!brace&&!bracket){parts.push(s.slice(start,i).trim());start=i+1;}
 }
 parts.push(s.slice(start).trim());return parts.filter(Boolean);
}
function optObject(parts){
 const result=new Map();
 for(const part of parts){const m=/^([a-zA-Z][a-zA-Z -]*)\s*=/.exec(part);result.set(m?m[1].trim():part,m?part.slice(m[0].length).trim():true);}
 return result;
}
function optAt(s,pos){
 while(pos<s.length&&/\s/.test(s[pos]))pos++;
 return s[pos]==='['?group(s,pos,'[',']'):{value:'',end:pos};
}
// Read declarations rather than running TeX. Inline picture styles take
// precedence over definitions in the preamble or preceding the picture.
function styleDeclaration(part,styles){
 const m=/^([\w -]+?)\s*\/\s*\.(style|append\s+style)\s*=\s*/.exec(part);
 if(!m)return false;
 const arg=group(part,m[0].length);
 if(part.slice(arg.end).trim())fail('Style TikZ non pris en charge.');
 const name=m[1].trim(),values=options(arg.value);
 if(values.length>100)fail('Style TikZ trop complexe.');
 styles.set(name,m[2]==='style'?values:[...(styles.get(name)||[]),...values]);
 return true;
}
function styleCommand(source,pos,styles){
 if(source.startsWith('\\tikzset',pos)&&!/[a-zA-Z]/.test(source[pos+8]||'')){
  const arg=group(source,pos+8);
  for(const part of options(arg.value))styleDeclaration(part,styles);
  return arg.end;
 }
 if(source.startsWith('\\tikzstyle',pos)&&!/[a-zA-Z]/.test(source[pos+10]||'')){
  const name=group(source,pos+10);let i=skip(source,name.end),append=false;
  if(source[i]==='+'){append=true;i=skip(source,i+1);}
  if(source[i]!=='=')fail('Déclaration tikzstyle non reconnue.');
  const arg=group(source,i+1,'[',']'),id=name.value.trim();
  if(!/^[\w -]+$/.test(id))fail('Nom de style TikZ non reconnu.');
  const values=options(arg.value);
  styles.set(id,append?[...(styles.get(id)||[]),...values]:values);
  return arg.end;
 }
 return null;
}
function externalStyles(source,styles){
 // Other preamble macros and preceding prose are irrelevant to the renderer.
 // Malformed/unrelated declarations are not executed.
 const matches=/\\(?:tikzset|tikzstyle)\b/g;
 for(let m;(m=matches.exec(source));){
  if(esc(source,m.index))continue;
  try{const end=styleCommand(source,m.index,styles);if(end!==null)matches.lastIndex=end;}catch{}
 }
}
function inherited(parts,styles,kind,fallbacks,approximateWidth){
 const out=[],stack=new Set();let steps=0;
 const defaults={
  n:kind==='node'?['draw','rounded corners','align=center','text width='+approximateWidth+'cm','minimum height=0.9cm']:null,
  e:kind==='edge'?['->','semithick']:null,
  lab:kind==='label'?['align=center','fill=white','inner sep=1pt']:null
 };
 function expand(part){
  if(++steps>3000||out.length>500||stack.size>24)fail('Style TikZ trop complexe.');
  if(styles.has(part)){
   if(stack.has(part))fail('Styles TikZ récursifs.');
   stack.add(part);for(const p of styles.get(part))expand(p);stack.delete(part);
  }else if(Object.hasOwn(defaults,part)&&defaults[part]){
   fallbacks.add(part);out.push(...defaults[part]);
  }else out.push(part);
 }
 for(const part of parts)expand(part);
 // Common arrow-tip syntax variants have the same local rendering.
 return optObject(out.map(p=>/^-(?:\{\s*(?:Stealth|Latex|stealth|latex)(?:\s*\[[^\]]*\])?\s*\}|stealth|latex)$/i.test(p)?'->':p));
}
function textLabel(source){
 let s=source.trim().replace(/\\(?:textbf|textit|emph|textrm|textnormal)\{([^{}]*)\}/g,'$1')
  .replace(/\\(?:small|footnotesize|scriptsize|normalsize)\b\s*/g,'')
  .replace(/\\(?:ldots|dots)\b/g,'…').replace(/\\textendash\b/g,'–').replace(/\\textemdash\b/g,'—')
  .replace(/\\\\/g,'\n').replace(/\\([%$&#_{}])/g,'$1').replace(/---/g,'—').replace(/--/g,'–').replace(/~/g,' ');
 if(/\\|\$|[{}]/.test(s))fail('Étiquette LaTeX complexe non prise en charge.');
 s=s.split('\n').map(t=>t.replace(/\s+/g,' ').trim()).join('\n');
 if(!s||s.length>1000)fail('Étiquette TikZ vide ou trop longue.');
 return s;
}
const palette={black:[0,0,0],white:[255,255,255],blue:[0,0,255],red:[255,0,0],green:[0,255,0],teal:[0,128,128],orange:[255,128,0],violet:[128,0,128],purple:[191,0,64],magenta:[255,0,255],cyan:[0,255,255],yellow:[255,255,0],gray:[128,128,128],grey:[128,128,128],brown:[191,128,64],lime:[191,255,0],pink:[255,191,191]};
function color(value,defaultValue){
 if(value===true||value===undefined)return defaultValue;
 if(typeof value!=='string')fail('Couleur TikZ invalide.');
 const a=value.toLowerCase().split('!').map(s=>s.trim());let rgb=palette[a[0]];
 if(!rgb)fail('Couleur TikZ non prise en charge : '+a[0]);
 for(let i=1;i<a.length;i+=2){
  const pct=Number(a[i]),other=palette[a[i+1]||'white'];
  if(!a[i]||!Number.isFinite(pct)||pct<0||pct>100||!other)fail('Mélange de couleurs TikZ non pris en charge.');
  rgb=rgb.map((v,j)=>Math.round(v*pct/100+other[j]*(1-pct/100)));
 }
 return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('');
}
function length(v,fallback){
 if(v===undefined)return fallback;
 const m=/^([\d.]+)\s*(cm|mm|pt)?$/.exec(v);
 if(!m)fail('Dimension TikZ non prise en charge.');
 const n=Number(m[1])*({cm:CM,mm:CM/10,pt:CM/28.45}[m[2]]||1);
 if(!Number.isFinite(n)||n<=0||n>1000)fail('Dimension TikZ hors limites.');
 return n;
}
const coord='([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+))';
const nodePattern=new RegExp('^\\s*\\(([A-Za-z][A-Za-z0-9_-]*)\\)\\s*at\\s*\\(\\s*'+coord+'\\s*,\\s*'+coord+'\\s*\\)\\s*');
const endpoint=/^\s*\(([A-Za-z][A-Za-z0-9_-]*)(?:\.([a-z ]+))?\)\s*/;
function skip(s,p){while(p<s.length&&/\s/.test(s[p]))p++;return p;}
function finish(s,p){p=skip(s,p);if(s[p]!==';')fail('Instruction TikZ non prise en charge ou point-virgule manquant.');return p+1;}
function parseEndpoint(s,p){
 const m=endpoint.exec(s.slice(p));if(!m)fail('Extrémité de flèche TikZ non reconnue.');
 const anchor=m[2]||'';
 if(!['','center','north','south','east','west','north east','north west','south east','south west'].includes(anchor))fail('Ancrage TikZ non pris en charge.');
 return {id:m[1],anchor,end:p+m[0].length};
}
function assertOptions(o,allowed){
 for(const key of o.keys())if(!allowed.includes(key))fail('Option TikZ non prise en charge : '+key);
}
export function parseReferenceMap(guide){
 const annex=guide?.sections?.find(s=>s.kind==='conceptMap');
 if(!annex)fail('Annexe de carte conceptuelle absente du guide.');
 const raw=annex.blocks.filter(b=>b.type==='text').map(b=>b.latex).join('\n');
 const begin='\\begin{tikzpicture}',end='\\end{tikzpicture}';
 const start=raw.indexOf(begin),stop=raw.indexOf(end,start+begin.length);
 if(start<0||stop<0)fail('Aucune carte TikZ exploitable dans l’annexe.');
 if(raw.indexOf(begin,start+begin.length)>=0)fail('Plusieurs cartes TikZ : ce lecteur attend une carte par guide.');
 const all=optAt(raw,start+begin.length);
 const styles=new Map(),fallbacks=new Set();
 externalStyles(String(guide.preambleLatex||''),styles);
 externalStyles(raw.slice(0,start),styles);
 let scaleX=CM,scaleY=CM;
 for(const part of options(all.value)){
  if(styleDeclaration(part,styles))continue;
  else if(/^x\s*=/.test(part))scaleX=length(part.split('=')[1].trim(),CM);
  else if(/^y\s*=/.test(part))scaleY=length(part.split('=')[1].trim(),CM);
  else fail('Option générale TikZ non prise en charge : '+part);
 }
 const body=raw.slice(all.end,stop);
 // A legacy guide may refer to n without retaining its declaration. Prefer
 // narrower boxes for a branching map; do not change authored coordinates.
 const xs=Array.from(body.matchAll(/\bat\s*\(\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*,/g),m=>Number(m[1]));
 const approximateWidth=new Set(xs).size>1?5.2:8;
 const nodes=[],edges=[],ids=new Set();let p=0;
 while((p=skip(body,p))<body.length){
  const next=styleCommand(body,p,styles);if(next!==null){p=skip(body,next);if(body[p]===';')p++;continue;}
  if(body.startsWith('\\node',p)){
   const o=optAt(body,p+5),opts=inherited(options(o.value),styles,'node',fallbacks,approximateWidth),m=nodePattern.exec(body.slice(o.end));
   if(!m)fail('Nœud TikZ non reconnu (coordonnées absolues requises).');
   assertOptions(opts,['draw','fill','rounded corners','align','text width','minimum height','font','inner sep','thick','semithick']);
   if(ids.has(m[1]))fail('Nœud TikZ dupliqué.');
   const x=Number(m[2])*scaleX,y=-Number(m[3])*scaleY;
   if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>CM*100||Math.abs(y)>CM*100)fail('Coordonnée TikZ hors limites.');
   const arg=group(body,o.end+m[0].length);
   const fill=color(opts.get('fill'),'#ffffff'),stroke=color(opts.get('draw'),'#273649');
   const width=length(opts.get('text width'),CM*5)+16, minH=length(opts.get('minimum height'),CM*.9);
   const rounded=opts.has('rounded corners')?Math.min(15,length(opts.get('rounded corners')===true?undefined:opts.get('rounded corners'),9)):0;
   nodes.push({id:m[1],x,y,text:textLabel(arg.value),fill,stroke,width,minH,rounded});ids.add(m[1]);if(nodes.length>maxNodes)fail('Trop de nœuds.');
   p=finish(body,arg.end);
  }else if(body.startsWith('\\draw',p)){
   const o=optAt(body,p+5),opts=inherited(options(o.value),styles,'edge',fallbacks,approximateWidth);
   assertOptions(opts,['-{Stealth[length=2mm]}','->','semithick','thick','dashed','draw','solid']);
   const a=parseEndpoint(body,o.end);p=skip(body,a.end);
   if(!body.startsWith('--',p))fail('Seules les liaisons TikZ droites sont prises en charge.');
   p=skip(body,p+2);let label='',position='',sloped=false;
   if(body.startsWith('node',p)){
    const l=optAt(body,p+4),lo=inherited(options(l.value),styles,'label',fallbacks,approximateWidth);
    assertOptions(lo,['font','align','fill','inner sep','above','below','left','right','above left','above right','below left','below right','sloped','midway']);
    position=['above left','above right','below left','below right','above','below','left','right'].find(k=>lo.has(k))||'';
    sloped=lo.has('sloped');
    const arg=group(body,l.end);label=textLabel(arg.value);p=arg.end;
   }
   const b=parseEndpoint(body,p);p=finish(body,b.end);
   edges.push({from:a.id,fromAnchor:a.anchor,to:b.id,toAnchor:b.anchor,label,position,sloped,dashed:opts.has('dashed'),arrow:opts.has('->')||opts.has('-{Stealth[length=2mm]}'),stroke:color(opts.get('draw'),'#26384d')});
   if(edges.length>maxEdges)fail('Trop de flèches.');
  }else fail('Instruction TikZ non prise en charge dans la carte.');
 }
 if(!nodes.length||!edges.length)fail('Carte TikZ vide.');
 if(edges.some(e=>!ids.has(e.from)||!ids.has(e.to)))fail('Flèche reliée à un nœud absent.');
 const intro=raw.slice(0,start).replace(/\\addcontentsline\{[^{}]*\}\{[^{}]*\}\{[^{}]*\}/g,'').replace(/\\begin\{center\}/g,'').trim();
 let description='';try{if(intro)description=textLabel(intro);}catch{} // Only optional prose; never inject raw TeX.
 return {nodes,edges,description,fallbackStyles:[...fallbacks]};
}
// Geometry is deterministic; labels grow with their text and remain inside the viewBox.
function widthOf(s,font){
 return Array.from(s).reduce((w,c)=>w+(/^[ ilI.,:;!'’]$/.test(c)?.29:/^[MW@%]$/.test(c)?.85:.55)*font,0);
}
function linesOf(s,max,font){
 const out=[];
 for(const paragraph of s.split('\n')){
  let current='';
  for(const word of paragraph.split(/\s+/)){
   if(current&&widthOf(current+' '+word,font)>max){out.push(current);current='';}
   if(widthOf(word,font)>max){
    if(current){out.push(current);current='';}
    for(const c of word){if(current&&widthOf(current+c,font)>max){out.push(current);current='';}current+=c;}
   }else current+=(current?' ':'')+word;
  }
  if(current)out.push(current);
 }
 return out.length?out:[''];
}
function point(n,anchor,other){
 const dx=other.x-n.x,dy=other.y-n.y;
 let x=0,y=0;
 if(anchor==='center')return {x:n.x,y:n.y};
 if(anchor){
  if(anchor.includes('east'))x=n.w/2;if(anchor.includes('west'))x=-n.w/2;
  if(anchor.includes('north'))y=-n.h/2;if(anchor.includes('south'))y=n.h/2;
 }else{
  const t=Math.min(dx===0?Infinity:n.w/2/Math.abs(dx),dy===0?Infinity:n.h/2/Math.abs(dy));
  if(Number.isFinite(t)){x=dx*t;y=dy*t;}
 }
 return {x:n.x+x,y:n.y+y};
}
export function referenceGeometry(map){
 const nodeFont=18,edgeFont=15;
 const nodes=map.nodes.map(n=>{
  const lines=linesOf(n.text,n.width-20,nodeFont);
  return {...n,w:n.width,h:Math.max(n.minH,lines.length*23+19),lines};
 });
 const byId=new Map(nodes.map(n=>[n.id,n]));
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const bounds=(x,y,w,h)=>{minX=Math.min(minX,x-w/2);maxX=Math.max(maxX,x+w/2);minY=Math.min(minY,y-h/2);maxY=Math.max(maxY,y+h/2);};
 nodes.forEach(n=>bounds(n.x,n.y,n.w,n.h));
 const edges=map.edges.map(e=>{
  const a=byId.get(e.from),b=byId.get(e.to),p=point(a,e.fromAnchor,b),q=point(b,e.toAnchor,a);
  const lines=e.label?linesOf(e.label,220,edgeFont):[];
  const w=Math.max(0,...lines.map(t=>widthOf(t,edgeFont)))+14,h=lines.length*19+6;
  let x=(p.x+q.x)/2,y=(p.y+q.y)/2;
  if(e.position.includes('right'))x+=w/2+8;else if(e.position.includes('left'))x-=w/2+8;
  if(e.position.includes('above'))y-=h/2+5;else if(e.position.includes('below'))y+=h/2+5;
  // For diagonal edges the midpoint is unambiguous; keep labels horizontal
  // for readability, including the authored "sloped" label.
  if(lines.length)bounds(x,y,w,h);
  return {...e,p,q,lines,x,y,w,h};
 });
 const margin=22;return {nodes,edges,nodeFont,edgeFont,minX:minX-margin,minY:minY-margin,width:Math.ceil(maxX-minX+2*margin),height:Math.ceil(maxY-minY+2*margin)};
}
// Merge only genuinely shared boundary concepts: one terminal node of the
// preceding annex and one initial node of the next, with the same label.
// Never infer a new scientific link, and never mutate the imported models.
function boundary(map,kind){
 const occupied=new Set(map.edges.map(e=>kind==='entry'?e.to:e.from));
 const candidates=map.nodes.filter(n=>!occupied.has(n.id));
 return candidates.length===1?candidates[0]:null;
}
function conceptKey(text){
 return String(text).normalize('NFC').trim().replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ').toLocaleLowerCase('fr-CA');
}
function topNode(map){return map.nodes.reduce((a,b)=>b.y<a.y?b:a);}
function sameBoundary(prior,current,exit,entry){
 if(!exit||!entry||!conceptKey(exit.text)||conceptKey(exit.text)!==conceptKey(entry.text))return false;
 // The merger is only appropriate for the vertical extension convention.
 return prior.nodes.every(n=>n.id===exit.id||n.y<exit.y)&&current.nodes.every(n=>n.id===entry.id||n.y>entry.y);
}
export function mergeReferenceMaps(parts){
 const ordered=[...parts].sort((a,b)=>a.session-b.session);
 const nodes=[],edges=[],joins=[],unjoined=[],starts={},fallbackStyles=new Set();
 let previous=null;
 for(const {session,map} of ordered){
  if(![1,2,3].includes(session)||!map?.nodes?.length||!map?.edges?.length||starts[session])fail('Référence de séance non valide.');
  const entry=boundary(map,'entry'),exit=boundary(map,'exit');
  const ids=new Map(map.nodes.map(n=>[n.id,'s'+session+':'+n.id]));
  const g=referenceGeometry(map);
  let dx=0,dy=0,shared=null;
  if(previous){
   // Preserve all earlier coordinates. Try one exact, unambiguous junction.
   if(session===previous.session+1&&sameBoundary(previous.map,map,previous.exit,entry)){
    const target=nodes.find(n=>n.id===previous.ids.get(previous.exit.id));
    if(target){
     dx=target.x-entry.x;dy=target.y-entry.y;
     // The existing boundary node is retained at its original position and size.
     // Validate the new non-boundary rectangles against the earlier layout.
     const old=referenceGeometry({nodes,edges}).nodes;
     const collision=g.nodes.some(n=>n.id!==entry.id&&old.some(a=>
      Math.abs(n.x+dx-a.x)<(n.w+a.w)/2+2&&Math.abs(n.y+dy-a.y)<(n.h+a.h)/2+2));
     if(!collision){shared=entry;ids.set(entry.id,target.id);joins.push({from:previous.session,to:session,nodeId:target.id});}
    }
   }
   // Missing/non-identical/ambiguous junctions remain distinct. Respect
   // authored concepts without inventing a connecting arrow.
   if(!shared){
    const old=referenceGeometry({nodes,edges});
    dx=old.minX+old.width/2-(g.minX+g.width/2);
    dy=old.minY+old.height+48-g.minY;
    unjoined.push({from:previous.session,to:session});
   }
  }
  for(const n of map.nodes)if(n.id!==shared?.id)nodes.push({...n,id:ids.get(n.id),x:n.x+dx,y:n.y+dy});
  for(const e of map.edges)edges.push({...e,from:ids.get(e.from),to:ids.get(e.to)});
  starts[session]=ids.get((entry||topNode(map)).id);
  for(const style of map.fallbackStyles||[])fallbackStyles.add(style);
  previous={session,map,exit,ids};
 }
 if(!nodes.length)fail('Aucune carte de référence disponible.');
 return {nodes,edges,joins,unjoined,starts,fallbackStyles:[...fallbackStyles],description:previous.map.description};
}
function svgEl(tag,attrs={},text){
 const el=document.createElementNS(NS,tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
 if(text!==undefined)el.textContent=text;return el;
}
function addLines(group,lines,x,y,font,step){
 const text=svgEl('text',{'text-anchor':'middle','font-size':font,fill:'#172233','font-family':'system-ui, sans-serif'});
 lines.forEach((line,i)=>text.append(svgEl('tspan',{x,y:y+(i-(lines.length-1)/2)*step,'dominant-baseline':'middle'},line)));group.append(text);
}
export function createReferenceSvg(map){
 const g=referenceGeometry(map);
 const svg=svgEl('svg',{viewBox:[g.minX,g.minY,g.width,g.height].join(' '),width:g.width,height:g.height,role:'img','aria-label':'Carte conceptuelle de référence du tuteur'});
 svg.append(svgEl('title',{},'Carte conceptuelle de référence — lecture seule'));
 const drawEdges=svgEl('g'),drawNodes=svgEl('g'),drawLabels=svgEl('g');
 for(const e of g.edges){
  const dx=e.q.x-e.p.x,dy=e.q.y-e.p.y,d=Math.hypot(dx,dy);
  const line=svgEl('line',{x1:e.p.x,y1:e.p.y,x2:e.q.x,y2:e.q.y,stroke:e.stroke,'stroke-width':2});
  if(e.dashed)line.setAttribute('stroke-dasharray','7 5');
  drawEdges.append(line);
  if(e.arrow&&d>0){
   const ux=dx/d,uy=dy/d,backX=e.q.x-11*ux,backY=e.q.y-11*uy;
   drawEdges.append(svgEl('polygon',{points:[e.q.x+','+e.q.y,(backX-5*uy)+','+(backY+5*ux),(backX+5*uy)+','+(backY-5*ux)].join(' '),fill:e.stroke}));
  }
  if(e.lines.length){
   const label=svgEl('g');
   label.append(svgEl('rect',{x:e.x-e.w/2,y:e.y-e.h/2,width:e.w,height:e.h,rx:3,fill:'#ffffff','fill-opacity':.96}));
   addLines(label,e.lines,e.x,e.y,g.edgeFont,19);drawLabels.append(label);
  }
 }
 for(const n of g.nodes){
  const node=svgEl('g');
  node.append(svgEl('rect',{x:n.x-n.w/2,y:n.y-n.h/2,width:n.w,height:n.h,rx:n.rounded,fill:n.fill,stroke:n.stroke,'stroke-width':2}));
  addLines(node,n.lines,n.x,n.y,g.nodeFont,23);drawNodes.append(node);
 }
 svg.append(drawEdges,drawNodes,drawLabels);
 const starts={};
 for(const [session,id] of Object.entries(map.starts||{})){
  const n=g.nodes.find(n=>n.id===id);
  if(n)starts[session]={x:n.x-g.minX,y:n.y-n.h/2-g.minY};
 }
 return {svg,width:g.width,height:g.height,starts};
}
