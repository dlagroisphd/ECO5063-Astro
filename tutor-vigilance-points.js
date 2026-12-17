// Derive private teaching prompts from the verified guide, never from student text.
import {parseReferenceMap} from './tutor-map-tikz.js?v=342212';
export const checklistVersion=1;
const plain=s=>s.replace(/\\\(\s*\\(?:rightarrow|to)\s*\\\)/g,' → ')
 .replace(/\\(?:textbf|textit|emph|texttt)\{([^{}]*)\}/g,'$1')
 .replace(/\\(?:%|&|_|#)/g,m=>m.slice(1)).replace(/---?/g,'–')
 .replace(/~/g,' ').replace(/\s+/g,' ').trim();
const normal=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function expected(guide){
 for(const section of guide.sections||[]){
  const bs=section.blocks||[],i=bs.findIndex(b=>b.type==='heading'&&normal(b.titleLatex||'').startsWith('resultat collectif attendu'));
  if(i>=0){
   const end=bs.findIndex((b,j)=>j>i&&b.type==='heading'&&b.level<=bs[i].level);
   return bs.slice(i+1,end<0?bs.length:end).filter(b=>b.type==='text').map(b=>b.latex).join('\n');
  }
 }
 return '';
}
function items(s){
 return [...s.matchAll(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g)].flatMap(m=>
 m[1].split(/\\item(?:\s*\[[^\]]*\])?\s*/).slice(1).map(plain).filter(t=>t&&!/\\[A-Za-z]+/.test(t)&&t.length<=600));
}
function chains(guide){
 // For guides with no itemized objectives, group the actual diagram stages.
 let map;try{map=parseReferenceMap(guide);}catch{return [];}
 const byId=new Map(map.nodes.map(n=>[n.id,n])),ys=[...new Set(map.nodes.map(n=>n.y))].sort((a,b)=>a-b);
 if(!map.edges.length||ys.length<2)return [];
 const count=Math.min(3,ys.length-1),groups=Array.from({length:count},()=>[]);
 for(const edge of map.edges){
  const a=byId.get(edge.from),b=byId.get(edge.to);
  if(!a||!b)continue;
  const i=Math.min(count-1,Math.max(0,Math.floor((Math.max(ys.indexOf(a.y),ys.indexOf(b.y))-1)*count/(ys.length-1))));
  groups[i].push({a,b,edge});
 }
 return groups.filter(g=>g.length).map(g=>{
  const nodes=[...new Map(g.flatMap(v=>[[v.a.id,v.a],[v.b.id,v.b]])).values()];
  const stages=[...new Set(nodes.map(v=>v.y))].sort((a,b)=>a-b).map(y=>nodes.filter(v=>v.y===y).map(v=>v.text).join(' / '));
  const labels=[...new Set(g.map(v=>v.edge.label).filter(Boolean))];
  const prompt='Relier : '+stages.join(' → ')+'.';
  const mechanisms=labels.length?' Mécanismes à expliciter : '+labels.join(' ; ')+'.':'';
  return prompt.length+mechanisms.length<=600?prompt+mechanisms:prompt.slice(0,600);
 });
}
export function deriveVigilance(guide,session){
 const text=expected(guide);
 // Only the specific subsection about the collective outcome; no closing questions.
 const split=text.search(/Encourager les liens transversaux/i);
 const rel=items(split<0?text:text.slice(0,split)).slice(0,12);
 const specific=rel.length?rel:chains(guide);
 const points=specific.map((label,i)=>({key:'relation-'+(i+1),group:'Relations à relier',label}));
 if(split>=0){
  const crossText=text.slice(split),cross=items(crossText).slice(0,10);
  if(!cross.length){
   const m=plain(crossText.split(/\n\s*\n/)[0]);
   if(m&&!/\\[A-Za-z]+/.test(m)&&m.length<=600)cross.push(m);
  }
  cross.forEach((label,i)=>points.push({key:'cross-'+(i+1),group:'Liens transversaux',label}));
 }
 points.push(
  {key:'mechanisms',group:'Qualité de la carte',label:'Les flèches sont justifiées par des mécanismes que les étudiants savent expliquer, et non par une simple succession de concepts.'},
  {key:'integration',group:'Qualité de la carte',label:session>1?'La nouvelle section est raccordée à la carte cumulative ; les liens entre panneaux des différentes séances sont explicités.':'Les trois panneaux sont reliés entre eux ; la carte ne juxtapose pas simplement trois réponses.'},
  {key:'uncertainty',group:'Qualité de la carte',label:'Les relations établies sont distinguées des liens conditionnels ou hypothétiques ; les conditions favorables ne sont pas présentées comme des garanties.'}
 );
 return {points,specific:!!specific.length};
}
