// PDF mapping is independent of the published file's bytes and pagination.
// The old hand-mapped PDFs retain their exact coordinates. Recompiled PDFs
// carry named destinations; unmarked revisions can be recognized by their
// exact, unique full headings, never by guessed page numbers.
import {sessions} from './session-map.js?v=3162';
import {locateWorkbookAnnotations} from './pdf-workbook-geometry.js?v=3522';
const headingNames=[
 "Panneau 1 -- D'où vient la matière qui nous constitue ?","Panneau 2 -- Comment construire une planète ?","Panneau 3 -- Pourquoi la Terre plutôt que Vénus ou Mars ?",
 'Panneau 4 -- Une Terre méconnaissable',"Panneau 5 -- Une planète sous l'influence de la Lune",'Panneau 6 -- Quand la matière devient vivante',
 'Panneau 7 -- Une planète rythmée par les astres','Panneau 8 -- Une Terre aux caractéristiques différentes','Panneau 9 -- Un environnement qui évolue'
];
const END="Votre contribution à l'exposition : carte conceptuelle";
const challenge='Le défi du comité';
const normalize=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
const compare=(a,b)=>a.page-b.page||a.y-b.y;
const clamp=x=>Math.max(0,Math.min(1,x));
const validPoint=p=>p&&Number.isInteger(p.page)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=-.025&&p.x<=1.025&&p.y>=-.025&&p.y<=1.025;
async function pointForDestination(pdf,dest){
 if(!Array.isArray(dest)||dest[1]?.name!=='XYZ'||!Number.isFinite(dest[2])||!Number.isFinite(dest[3]))throw Error('Destination PDF sans coordonnées XYZ exploitables.');
 const index=Number.isInteger(dest[0])?dest[0]:await pdf.getPageIndex(dest[0]);
 if(!Number.isInteger(index)||index<0||index>=pdf.numPages)throw Error('Destination PDF hors document.');
 const page=await pdf.getPage(index+1),v=page.getViewport({scale:1});
 const [px,py]=v.convertToViewportPoint(dest[2],dest[3]);
 const p={page:index+1,x:px/v.width,y:py/v.height};
 if(!validPoint(p))throw Error('Destination PDF hors page.');
 return {...p,x:clamp(p.x),y:clamp(p.y)};
}
function checkOrder(starts,end,marks){
 if(starts.some(p=>!validPoint(p))||!validPoint(end)||starts.some((p,i)=>compare(p,starts[i+1]||end)>=0))throw Error('Les trois panneaux et la fin du dossier ne sont pas dans l’ordre attendu.');
 if(marks.some((p,i)=>!validPoint(p)||compare(starts[i],p)>0||compare(p,starts[i+1]||end)>=0))throw Error('Un défi du comité se trouve hors de son panneau.');
}
async function extractTextPositions(pdf,guard){
 const pages=[];
 for(let i=1;i<=pdf.numPages;i++){
  guard();const page=await pdf.getPage(i),view=page.getViewport({scale:1}),content=await page.getTextContent();guard();
  let full='';const spans=[];
  for(const item of content.items){
   if(typeof item.str!=='string'||!Array.isArray(item.transform))continue;
   const txt=normalize(item.str);if(!txt)continue;
   const [x,y]=view.convertToViewportPoint(item.transform[4],item.transform[5]);
   if(!Number.isFinite(x)||!Number.isFinite(y))continue;
   if(full)full+=' ';const offset=full.length;full+=txt;
   spans.push({offset,end:full.length,page:i,x:clamp(x/view.width),y:clamp(y/view.height)});
  }
  pages.push({full,spans,page:i});
 }
 return pages;
}
function textMatches(pages,title){
 const wanted=normalize(title),matches=[];
 for(const p of pages){
  let search=0;
  while(search<p.full.length){
   const at=p.full.indexOf(wanted,search);if(at<0)break;search=at+wanted.length;
   if(at>0&&p.full[at-1]!==' '||search<p.full.length&&p.full[search]!==' ')continue;
   const span=p.spans.find(s=>s.offset<=at&&s.end>at);if(span)matches.push({page:span.page,x:span.x,y:span.y});
  }
 }
 return matches;
}
const unique=(matches,label)=>{if(matches.length!==1)throw Error('Titre absent ou ambigu : '+label+'.');return matches[0];};
async function namedMap(pdf,session,base,guard){
 const keys=base.questions.flatMap((q,i)=>{const root='eco5063-s'+session+'-p'+((session-1)*3+i+1);return [root+'-start',root+'-challenge'];});
 keys.push('eco5063-s'+session+'-end');
 const dests=await Promise.all(keys.map(k=>pdf.getDestination(k)));guard();
 if(dests.every(d=>d===null||d===undefined))return null;
 // A partially marked file is not automatically accepted via previous coordinates.
 if(dests.some(d=>!d))throw Error('Repères nommés incomplets.');
 const points=[];for(const d of dests){points.push(await pointForDestination(pdf,d));guard();}
 const starts=[points[0],points[2],points[4]],marks=[points[1],points[3],points[5]],end=points[6];checkOrder(starts,end,marks);
 return {starts,marks,end,mode:'named'};
}
async function headingMap(pdf,session,base,guard){
 const pages=await extractTextPositions(pdf,guard);
 const starts=base.questions.map((q,i)=>unique(textMatches(pages,headingNames[(session-1)*3+i]),headingNames[(session-1)*3+i]));
 // The title is also referenced in the instructions; select the unique
 // occurrence after the last panel start, not the reference in the introduction.
 const end=unique(textMatches(pages,END).filter(p=>compare(p,starts[2])>0),END);
 const candidates=textMatches(pages,challenge);
 const marks=starts.map((p,i)=>{
  const inside=candidates.filter(q=>compare(p,q)<0&&compare(q,starts[i+1]||end)<0);
  return inside.length===1?inside[0]:p; // ambiguous challenge: jump to the verified heading, never guess
 });
 checkOrder(starts,end,marks);
 return {starts,marks,end,mode:'text'};
}
export async function resolveWorkbookMap(pdf,session,hash,guard=()=>{}){
 const base=sessions[session];
 if(!base||!Number.isInteger(pdf?.numPages)||pdf.numPages<1)throw Error('Séance ou PDF non valide.');
 guard();
 if(hash===base.hash&&pdf.numPages===base.pages)return {questions:base.questions.map(q=>({...q})),triggers:base.triggers,anchors:base.anchors,pages:pdf.numPages,mode:'legacy'};
 try{
  const found=await namedMap(pdf,session,base,guard)||await headingMap(pdf,session,base,guard);
  guard();
  const annotations=await locateWorkbookAnnotations(pdf,session,found,guard);guard();
  const questions=base.questions.map((q,i)=>{const regions=annotations.challenges[i];return regions.length?{...q,...regions[0],regions}:{...q,page:found.marks[i].page,rect:null,regions:[]};});
  const anchors=found.starts.map((p,i)=>[p.page,Math.max(0,p.y-.017),questions[i].id]);
  anchors.push([found.end.page,Math.max(0,found.end.y-.017),null]);
  return {questions,anchors,triggers:annotations.triggers,pages:pdf.numPages,mode:found.mode,annotationWarnings:annotations.warnings};
 }catch(e){guard();throw Error('Cartographie de la séance '+session+' non vérifiée. '+(e.message||e)+' Utilisez le PDF étudiant de la bonne séance, compilé à partir du fichier TeX révisé.');}
}
export async function openWorkbookPdf(bytes){
 const lib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
 lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
 // Copy the input: PDF.js can transfer the buffer to its worker.
 return lib.getDocument({data:bytes.slice(),isEvalSupported:false});
}
