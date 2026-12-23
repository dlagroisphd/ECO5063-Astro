import {panelQuestions} from './workbook-questions.js?v=350';
// Generic converter for the tutor's LaTeX guides. No solution content is bundled.
export const GUIDE_SCHEMA = 1;
export const MAX_GUIDE_BYTES = 200000;
const bytes = value => new TextEncoder().encode(value).length;
function ensure(condition, message) { if (!condition) throw new Error(message); }
function escaped(s, i) {
  let n=0; while(i>0 && s[--i]==='\\') n++;
  return n%2===1;
}
function uncomment(source) {
  return source.replace(/[^\r\n]+/g,line=>{
    for(let i=0;i<line.length;i++) if(line[i]==='%'&&!escaped(line,i)) return line.slice(0,i);
    return line;
  });
}
function argument(s, start) {
  let i=start;
  while(i<s.length && /\s/.test(s[i])) i++;
  ensure(s[i]==='{','Argument LaTeX manquant.');
  const begin=i+1;
  let depth=1;
  for(i=begin;i<s.length;i++){
    if(escaped(s,i))continue;
    if(s[i]==='{')depth++;
    if(s[i]==='}'){depth--;if(depth===0)return {value:s.slice(begin,i),end:i+1};}
  }
  throw new Error('Accolades LaTeX déséquilibrées.');
}
function commands(s, names) {
  const re=new RegExp('\\\\('+names.join('|')+')(?![a-zA-Z])\\*?', 'g');
  const result=[];
  let m;
  while((m=re.exec(s))){
    if(escaped(s,m.index))continue;
    const args=[];
    let end=re.lastIndex;
    const n=m[1]==='reponseprosit'?3:1;
    for(let i=0;i<n;i++){const arg=argument(s,end);args.push(arg.value.trim());end=arg.end;}
    result.push({name:m[1],start:m.index,end,args});
    re.lastIndex=end;
  }
  return result;
}
function blocks(s) {
  const result=[];
  let pos=0;
  const pushText=end=>{const latex=s.slice(pos,end).trim();if(latex)result.push({type:'text',latex});};
  for(const c of commands(s,['subsubsection','subsection','paragraph','reponseprosit'])){
    pushText(c.start);
    if(c.name==='reponseprosit')result.push({type:'answer',id:c.args[0],titleLatex:c.args[1],latex:c.args[2]});
    else result.push({type:'heading',level:{subsection:2,subsubsection:3,paragraph:4}[c.name],titleLatex:c.args[0]});
    pos=c.end;
  }
  pushText(s.length);
  return result;
}
function sectionKind(title) {
  if(/^Panneau\s+\d+\b/i.test(title))return 'panel';
  if(/^Synthèse\b/i.test(title))return 'synthesis';
  if(/^Références\b/i.test(title))return 'references';
  if(/^Annexe\b.*Carte conceptuelle/i.test(title))return 'conceptMap';
  return 'other';
}
function closureQuestions(sections) {
  const s=sections.find(s=>s.kind==='synthesis');
  if(!s)return [];
  const i=s.blocks.findIndex(b=>b.type==='heading'&&/^Questions de fermeture/i.test(b.titleLatex));
  if(i<0)return [];
  const text=s.blocks[i+1]?.latex||'';
  const m=text.match(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/);
  if(!m)return [];
  return m[1].split(/\\item(?![a-zA-Z])(?:\s*\[[^\]]*\])?/).slice(1).map(latex=>{
    latex=latex.trim();
    const refs=[];
    // Expand the Qn--Qm ranges used by these guides; retain original LaTeX too.
    for(const ref of latex.matchAll(/\\refQ\{(Q\d+)\}(?:\s*--\s*\\refQ\{(Q\d+)\})?/g)){
      const a=Number(ref[1].slice(1)),b=ref[2]?Number(ref[2].slice(1)):a;
      ensure(b>=a&&b-a<=100,'Intervalle de questions invalide.');
      for(let n=a;n<=b;n++)if(!refs.includes('Q'+n))refs.push('Q'+n);
    }
    return {latex,refs};
  });
}
export function parseTutorGuide(source,session) {
  ensure([1,2,3].includes(session),'Séance invalide.');
  ensure(typeof source==='string'&&bytes(source)<=MAX_GUIDE_BYTES,'Fichier trop volumineux.');
  const cleaned=uncomment(source.replace(/^\uFEFF/,''));
  const begin='\\begin{document}', end='\\end{document}';
  const a=cleaned.indexOf(begin), b=cleaned.lastIndexOf(end);
  ensure(a>=0&&b>a,'Document LaTeX incomplet.');
  const body=cleaned.slice(a+begin.length,b);
  const sections=[];
  const markers=commands(body,['section']);
  const add=(titleLatex,kind,latex)=>{
    const section={kind,titleLatex,blocks:blocks(latex)};
    if(kind==='panel')section.panel=Number(titleLatex.match(/^Panneau\s+(\d+)/i)[1]);
    sections.push(section);
  };
  add('Introduction','intro',body.slice(0,markers[0]?.start??body.length));
  for(let i=0;i<markers.length;i++){
    const m=markers[i],title=m.args[0];
    add(title,sectionKind(title),body.slice(m.end,markers[i+1]?.start??body.length));
  }
  // The first LaTeX guide also used a subsection for its references.
  if(!sections.some(section=>section.kind==='references')){
    const synth=sections.find(section=>section.kind==='synthesis');
    const index=synth?.blocks.findIndex(block=>block.type==='heading'&&sectionKind(block.titleLatex)==='references')??-1;
    if(index>=0){
      const [heading,...referenceBlocks]=synth.blocks.splice(index);
      sections.splice(sections.indexOf(synth)+1,0,{kind:'references',titleLatex:heading.titleLatex,blocks:referenceBlocks});
    }
  }
  const guide={schemaVersion:GUIDE_SCHEMA,session,preambleLatex:cleaned.slice(0,a).trim(),sections,closingQuestions:closureQuestions(sections)};
  const counts=validateGuide(guide,session);
  const declaration=body.slice(0,markers[0]?.start??body.length).match(/blocs\s+Q1\s+à\s+Q(\d+)/i);
  if(declaration)ensure(counts.questionCount===Number(declaration[1]),'Le nombre de réponses diffère du repérage annoncé dans le guide.');
  return guide;
}
export function validateGuide(g,session) {
  ensure(g&&g.schemaVersion===GUIDE_SCHEMA&&g.session===session&&[1,2,3].includes(session),'Format ou séance incompatible.');
  ensure(typeof g.preambleLatex==='string'&&Array.isArray(g.sections)&&Array.isArray(g.closingQuestions),'Structure du guide incomplète.');
  const panels=g.sections.filter(s=>s.kind==='panel');
  const expected=[1,2,3].map(n=>n+(session-1)*3);
  ensure(panels.length===3&&expected.every((n,i)=>panels[i].panel===n),'Les trois panneaux ne correspondent pas à cette séance.');
  for(const k of ['intro','synthesis','references','conceptMap'])ensure(g.sections.filter(s=>s.kind===k).length===1,'Section obligatoire absente ou dupliquée : '+k);
  const ids=[];
  for(const section of g.sections){
    ensure(typeof section.titleLatex==='string'&&Array.isArray(section.blocks),'Section invalide.');
    for(const block of section.blocks){
      if(block.type==='answer'){
        ensure(section.kind==='panel'&&/^Q[1-9]\d*$/.test(block.id)&&typeof block.titleLatex==='string'&&block.titleLatex.trim()&&typeof block.latex==='string'&&block.latex.trim(),'Bloc de réponse invalide.');
        ensure(!ids.includes(block.id),'Réponse dupliquée : '+block.id);ids.push(block.id);
      }else if(block.type==='heading')ensure([2,3,4].includes(block.level)&&typeof block.titleLatex==='string','Titre invalide.');
      else ensure(block.type==='text'&&typeof block.latex==='string','Bloc invalide.');
    }
  }
  ensure(panels.every(p=>{
  const expected=panelQuestions(session,p.panel).map(q=>q.id),actual=p.blocks.filter(b=>b.type==='answer').map(b=>b.id);
  return expected.length===actual.length&&expected.every(id=>actual.includes(id));
 }), 'La numérotation des réponses ne correspond pas aux questions étudiantes de ce panneau (V3.5.0).');
  ensure(ids.length>0&&ids.length<=100&&Array.from({length:ids.length},(_,i)=>'Q'+(i+1)).every(id=>ids.includes(id)),'Numérotation Q1…Qn incomplète.');
  for(const q of g.closingQuestions)ensure(typeof q.latex==='string'&&Array.isArray(q.refs)&&q.refs.every(id=>ids.includes(id)),'Référence de fermeture inconnue.');
  ensure(g.closingQuestions.length>0,'Questions de fermeture non repérées.');
  ensure(bytes(JSON.stringify(g))<=MAX_GUIDE_BYTES,'Guide structuré trop volumineux.');
  return {panelCounts:panels.map(p=>({panel:p.panel,questions:p.blocks.filter(b=>b.type==='answer').map(b=>b.id)})),questionCount:ids.length,closingCount:g.closingQuestions.length};
}
