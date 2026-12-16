// Safe, limited LaTeX reader for the prose and tables in the imported guides.
// Builds DOM nodes only. Never interprets source as HTML or executes LaTeX macros.
const node=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
function text(parent,value){if(value)parent.append(document.createTextNode(value));}
function escaped(s,i){let n=0;while(i>0&&s[--i]==='\\')n++;return n%2===1;}
function group(s,start){
 let i=start;while(i<s.length&&/\s/.test(s[i]))i++;
 if(s[i]!=='{')return null;
 let depth=1;
 for(let j=i+1;j<s.length;j++){
  if(escaped(s,j))continue;
  if(s[j]==='{')depth++;
  else if(s[j]==='}'&&--depth===0)return {value:s.slice(i+1,j),end:j+1};
 }
 return null;
}
function endAt(s,token,start){let i=s.indexOf(token,start);while(i>=0&&escaped(s,i))i=s.indexOf(token,i+token.length);return i;}
const plain=s=>s.replace(/\s+/g,' ').replace(/---/g,'—').replace(/--/g,'–').replace(/~/g,'\u00a0').replace(/``/g,'« ').replace(/''/g,' »');
const formatting={refQ:'strong',textbf:'strong',textit:'em',emph:'em',underline:'u',textsuperscript:'sup',textsubscript:'sub',texttt:'code',textnormal:'span',textrm:'span',textsf:'span'};
const symbols={textmu:'µ',textdegree:'°',textendash:'–',textemdash:'—',ldots:'…',dots:'…',nbsp:'\u00a0',enspace:'\u2002',quad:'\u2003',qquad:'\u2003\u2003',LaTeX:'LaTeX',TeX:'TeX',ss:'ß',oe:'œ',OE:'Œ',ae:'æ',AE:'Æ',i:'ı'};
function math(parent,source,display=false){
 const span=node(display?'div':'span',display?'guideMathDisplay':'guideMath');
 // The app's existing KaTeX renderer recognises this delimiter and has trust:false.
 text(span,'\\('+(display?'\\displaystyle ':'')+source.trim()+'\\)');parent.append(span);
}
export function appendGuideInline(parent,source,depth=0){
 const s=String(source??'');
 if(depth>32){text(parent,s);return;}
 let i=0,buffer='';
 const flush=()=>{text(parent,plain(buffer));buffer='';};
 while(i<s.length){
  if(s[i]==='$'&&!escaped(s,i)){
   const delim=s[i+1]==='$'?'$$':'$';const end=endAt(s,delim,i+delim.length);
   if(end>=0){flush();math(parent,s.slice(i+delim.length,end),delim==='$$');i=end+delim.length;continue;}
  }
  if(s[i]!=='\\'){buffer+=s[i++];continue;}
  if(s.startsWith('\\(',i)||s.startsWith('\\[',i)){
   const display=s[i+1]==='[',delimiter=display?'\\]':'\\)';
   const end=endAt(s,delimiter,i+2);
   if(end>=0){flush();math(parent,s.slice(i+2,end),display);i=end+2;continue;}
  }
  const c=s[i+1];
  if(!c){buffer+=s[i++];continue;}
  if(c==='\\'){flush();parent.append(node('br'));i+=2;continue;}
  if(',;:! '.includes(c)){buffer+=c==='!'?'':'\u00a0';i+=2;continue;}
  if('%$&#_{}~'.includes(c)){buffer+=c;i+=2;continue;}
  const match=s.slice(i+1).match(/^[a-zA-Z]+/);
  if(!match){buffer+=s.slice(i,i+2);i+=2;continue;}
  const name=match[0],end=i+1+name.length;
  if(Object.hasOwn(formatting,name)){
   const arg=group(s,end);
   if(arg){flush();const el=node(formatting[name]);appendGuideInline(el,arg.value,depth+1);parent.append(el);i=arg.end;continue;}
  }
  if(Object.hasOwn(symbols,name)){buffer+=symbols[name];i=end;if(s.slice(i,i+2)==='{}')i+=2;else if(s[i]===' ')i++;continue;}
  // Unrecognised commands remain visible rather than silently losing content.
  buffer+=s.slice(i,end);i=end;
 }
 flush();
}
function prose(parent,s){
 for(const p of s.trim().split(/\n\s*\n/)){
  if(!p.trim())continue;
  const el=node('p');appendGuideInline(el,p.trim());parent.append(el);
 }
}
function splitTop(s,delimiter){
 let depth=0,math=false,last=0,i=0;const out=[];
 while(i<s.length){
  if(s[i]==='$'&&!escaped(s,i))math=!math;
  if(!math&&!escaped(s,i)){
   if(s[i]==='{')depth++;
   if(s[i]==='}')depth=Math.max(0,depth-1);
   if(depth===0&&s.startsWith(delimiter,i)){out.push(s.slice(last,i));i+=delimiter.length;last=i;continue;}
  }
  i++;
 }
 out.push(s.slice(last));return out;
}
function table(parent,source){
 const m=/\\begin\{(tabularx|tabular)\}/.exec(source);
 if(!m)return false;
 let pos=m.index+m[0].length;
 const widthOrCols=group(source,pos);if(!widthOrCols)return false;
 pos=widthOrCols.end;
 if(m[1]==='tabularx'){const cols=group(source,pos);if(!cols)return false;pos=cols.end;}
 const end=source.indexOf('\\end{'+m[1]+'}',pos);if(end<0)return false;
 const data=source.slice(pos,end).replace(/\\(?:toprule|midrule|bottomrule|hline)\b/g,'').trim();
 const rows=splitTop(data,'\\\\').map(r=>r.trim()).filter(Boolean).map(r=>splitTop(r,'&'));
 if(!rows.length||rows.some(r=>r.length!==rows[0].length))return false;
 const wrap=node('div','guideTableWrap'),t=node('table','guideTable'),head=node('thead'),body=node('tbody');
 rows.forEach((r,i)=>{
  const tr=node('tr');for(const c of r){const cell=node(i?'td':'th');if(!i)cell.scope='col';appendGuideInline(cell,c.trim());tr.append(cell);}
  (i?body:head).append(tr);
 });
 t.append(head,body);wrap.append(t);parent.append(wrap);return true;
}
export function appendGuideLatex(parent,source){
 const s=String(source??'').replace(/\r\n?/g,'\n');
 const re=/\\begin\{(equation\*?|align\*?|gather\*?|table\*?|tabularx|tabular)\}|\\\[/g;
 let last=0,m;
 while((m=re.exec(s))){
  if(escaped(s,m.index))continue;
  const endToken=m[1]?'\\end{'+m[1]+'}':'\\]';
  const end=s.indexOf(endToken,re.lastIndex);
  if(end<0)continue;
  prose(parent,s.slice(last,m.index));
  const raw=s.slice(m.index,end+endToken.length);
  if(m[1]&&/^(?:table|tabular)/.test(m[1])){
   if(!table(parent,raw)){const pre=node('pre','guideRaw');text(pre,raw);parent.append(pre);}
  }else{
   let value=s.slice(re.lastIndex,end);
   if(m[1]?.startsWith('align'))value='\\begin{aligned}'+value+'\\end{aligned}';
   if(m[1]?.startsWith('gather'))value='\\begin{gathered}'+value+'\\end{gathered}';
   math(parent,value,true);
  }
  last=end+endToken.length;re.lastIndex=last;
 }
 prose(parent,s.slice(last));
}
