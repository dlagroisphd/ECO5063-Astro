// Search the actual PDF text, including words split at the end of a line.
// No page numbers or annotation coordinates are stored here.
import {challengeTexts,keywordTexts} from './pdf-workbook-annotations.js?v=3522';
const compact=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]/g,'');
const clamp=x=>Math.max(0,Math.min(1,x));
const before=(a,b)=>a.page<b.page||a.page===b.page&&a.y<b.y-.0015;
function itemChars(str){
 const out=[];let offset=0;
 for(const ch of str){const norm=compact(ch);for(const c of norm)out.push({c,offset});offset+=ch.length;}
 return out;
}
function glyphMetrics(ops){
 const runs=[],widths=new Map();
 // PDF.js showText exposes the same glyph widths and TJ spacing it uses to draw
 // the page. Use these only to refine horizontal fragment positions; text
 // matching and page placement always come from the public text-content API.
 for(const args of ops?.argsArray||[]){
  const glyphs=args?.[0];
  if(!Array.isArray(glyphs)||!glyphs.some(g=>g&&typeof g==='object'&&typeof g.unicode==='string'&&Number.isFinite(g.width)))continue;
  let pos=0,text='',chars=[];
  for(const g of glyphs){
   if(typeof g==='number'){pos-=g;continue;}
   if(!g||typeof g.unicode!=='string'||!Number.isFinite(g.width))continue;
   const norm=compact(g.unicode),w=g.width;
   if(g.unicode.length===1&&w>0)widths.set(g.unicode,w);
   for(let j=0;j<norm.length;j++){chars.push({l:pos+w*j/norm.length,r:pos+w*(j+1)/norm.length});text+=norm[j];}
   pos+=w;
  }
  if(text&&pos>0)runs.push({text,chars,width:pos});
 }
 return {runs,widths};
}
function estimatedMetrics(item,widths){
 let total=0;const chars=[];
 for(const ch of item.str){
  const n=compact(ch),w=widths.get(ch)??widths.get(ch.toLowerCase())??(/[ilI.,:;!']/u.test(ch)?260:/[mwMW]/u.test(ch)?820:/\s/u.test(ch)?330:540);
  for(let j=0;j<n.length;j++)chars.push({l:total+w*j/n.length,r:total+w*(j+1)/n.length});
  total+=w;
 }
 return {chars,width:total||1};
}
function metrics(item,info){
 const txt=item.text;let best=null;
 for(const r of info.runs){
  let from=0;
  while(from<r.text.length){
   const k=r.text.indexOf(txt,from);if(k<0)break;from=k+txt.length;
   const full=k===0&&txt.length===r.text.length,start=full?0:r.chars[k].l,end=full?r.width:r.chars[k+txt.length-1].r;
   const width=end-start;if(width<=0)continue;
   const expected=item.w/item.h*1000;
   const error=Math.abs(width-expected)/Math.max(expected,1)+(full?0:.025);
   if(!best||error<best.error)best={error,width,chars:r.chars.slice(k,k+txt.length).map(x=>({l:x.l-start,r:x.r-start}))};
  }
 }
 // Reject incompatible glyph runs (e.g. a vertically transformed font).
 return best&&best.error<.22?best:estimatedMetrics(item,info.widths);
}
async function readPage(pdf,n,guard){
 const page=await pdf.getPage(n),view=page.getViewport({scale:1}),content=await page.getTextContent();guard();
 let info={runs:[],widths:new Map()};
 try{if(typeof page.getOperatorList==='function')info=glyphMetrics(await page.getOperatorList());}catch(e){guard();}guard();
 const items=[];
 for(const entry of content.items){
  if(typeof entry.str!=='string'||!Array.isArray(entry.transform)||!Number.isFinite(entry.width)||entry.width<=0)continue;
  const chars=itemChars(entry.str),text=chars.map(a=>a.c).join('');if(!text)continue;
  const [x,y]=view.convertToViewportPoint(entry.transform[4],entry.transform[5]);
  const h=Math.abs(entry.height)||Math.hypot(entry.transform[2],entry.transform[3]);
  // The running header/footer are not part of the panel text. Excluding them
  // also permits matches to continue naturally over a page break.
  if(!Number.isFinite(h)||h<=0||y/view.height<.06||y/view.height>.945)continue;
  const item={str:entry.str,text,page:n,x:x/view.width,y:y/view.height,w:Math.abs(entry.width),h,pageWidth:view.width,pageHeight:view.height};
  item.metrics=metrics(item,info);items.push(item);
 }
 return items;
}
function streamOf(items,start,end){
 let text='';const spans=[];
 for(const item of items){
  if(before(item,start)||!before(item,end))continue;
  const offset=text.length;text+=item.text;spans.push({item,offset,end:text.length});
 }
 return {text,spans};
}
function matches(stream,phrase){
 const sought=compact(phrase),found=[];if(!sought)return found;let from=0;
 while(from<stream.text.length){const i=stream.text.indexOf(sought,from);if(i<0)break;from=i+sought.length;found.push({from:i,to:from});}
 return found;
}
function rectangles(stream,range,block=false){
 const result=[];
 for(const {item,offset,end} of stream.spans){
  if(offset>=range.to||end<=range.from)continue;
  const a=Math.max(0,range.from-offset),b=Math.min(item.text.length,range.to-offset);
  const m=item.metrics,first=m.chars[a],last=m.chars[b-1];if(!first||!last)continue;
  const left=a===0?0:first.l/m.width,right=b===item.text.length?1:last.r/m.width;
  const y1=item.y-.80*item.h/item.pageHeight,y2=item.y+.21*item.h/item.pageHeight;
  const rect=[clamp(item.x+left*item.w/item.pageWidth-.0005),clamp(y1),clamp(item.x+right*item.w/item.pageWidth+.0005),clamp(y2)];
  if(rect[2]<=rect[0]||rect[3]<=rect[1])continue;
  const previous=result[result.length-1],sameLine=previous&&previous.page===item.page&&Math.abs(previous.baseline-item.y)<.003&&rect[0]>=previous.rect[0]-.005&&rect[0]-previous.rect[2]<.022;
  if(previous&&previous.page===item.page&&(block||sameLine)){
   previous.rect=[Math.min(previous.rect[0],rect[0]),Math.min(previous.rect[1],rect[1]),Math.max(previous.rect[2],rect[2]),Math.max(previous.rect[3],rect[3])];
  }else result.push({page:item.page,rect,baseline:item.y});
 }
 return result.map(({page,rect})=>({page,rect}));
}
export async function locateWorkbookAnnotations(pdf,session,found,guard){
 const first=found.starts[0].page,last=found.end.page,items=[];
 for(let n=first;n<=last;n++){guard();items.push(...await readPage(pdf,n,guard));}
 const challenges=[],triggers=[],warnings=[];
 for(let i=0;i<3;i++){
  const p=(session-1)*3+i, start=found.starts[i], next=found.starts[i+1]||found.end, mark=found.marks[i];
  const full=streamOf(items,start,next),expected=challengeTexts[p],known=matches(full,expected);
  let regions=known.length===1?rectangles(full,known[0],true):[];
  if(!regions.length){
   // A scientific text revision is allowed, but do not draw a guessed box
   // over unrelated text. Use the verified label as a navigation fallback.
   const labels=matches(full,'Le défi du comité');
   if(labels.length===1)regions=rectangles(full,labels[0],true);
   warnings.push('Défi du panneau '+(p+1)+' : texte intégral non retrouvé.');
  }
  challenges.push(regions);
  const body=streamOf(items,start,mark);
  for(const recipe of keywordTexts[p]){
   const [phrase,count=1,select]=Array.isArray(recipe)?recipe:typeof recipe==='object'?[recipe.phrase]:[recipe];
   let hits=matches(body,phrase);
   if(recipe.context){const contexts=matches(body,recipe.context);hits=hits.filter(hit=>contexts.some(c=>c.from<=hit.from&&c.to>=hit.to));}
   if(hits.length!==count){warnings.push('Panneau '+(p+1)+' : repère « '+phrase+' » '+(hits.length?'ambigu':'absent')+'.');continue;}
   const targets=select===undefined?hits:[hits[select]];
   for(const hit of targets){const rects=rectangles(body,hit);if(rects.length)triggers.push(...rects);else warnings.push('Panneau '+(p+1)+' : géométrie non retrouvée pour « '+phrase+' ».');}
  }
 }
 return {challenges,triggers,warnings};
}
