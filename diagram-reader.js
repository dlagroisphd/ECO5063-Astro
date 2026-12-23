// Read-only embedded Draw.io: never accepts save/autosave or writes to Firebase.
// Uses the original viewer as a fallback if embed mode fails to initialise.
import {conceptPaletteConfig,editorUrl} from './diagram-palette.js?v=3424';
import {diagramOrigin,sessionRegions,navigationLoadOptions,attachNavigation,detachNavigation,navigationUnavailable,navigationReply} from './diagram-navigation.js?v=342321';
const host=document.getElementById('mapViewer');
let n=0,frame=null,epoch=0,timer=null,ready=false,loading=false,latest='',shown='',fallback=false,loadOptions=null,paletteRequested=false,loadJob=null,firstView=true,displayCallback=null;
function clearTimer(){clearTimeout(timer);timer=null;}
function removeFrame(){clearTimer();loadJob=null;firstView=true;paletteRequested=false;if(frame)detachNavigation(frame);frame?.remove();frame=null;ready=false;loading=false;shown='';}
export function stopReader(){
 epoch++;removeFrame();n=0;latest='';fallback=false;displayCallback=null;host.replaceChildren();
}
export function readerEmpty(session,text){
 if(n!==session){stopReader();n=session;}
 epoch++;removeFrame();latest='';fallback=false;displayCallback=null;host.textContent=text;navigationUnavailable(text);
}
function send(message){frame?.contentWindow?.postMessage(JSON.stringify(message),diagramOrigin);}
async function originalViewer(xml,g){
 try{
  const bytes=new TextEncoder().encode(encodeURIComponent(xml));
  const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const compressed=new Uint8Array(await new Response(stream).arrayBuffer());let binary='';
  for(const b of compressed)binary+=String.fromCharCode(b);
  if(g!==epoch||!fallback||latest!==xml)return;
  const f=document.createElement('iframe');f.className='diagramFrame';f.title='Carte conceptuelle en lecture seule';
  f.addEventListener('load',()=>{if(g===epoch&&fallback&&latest===xml){shown=xml;displayCallback?.(true);}}, {once:true});
  f.src='https://viewer.diagrams.net/?nav=1&layers=1#R'+encodeURIComponent(btoa(binary));host.replaceChildren(f);
 }catch(e){if(g===epoch)host.textContent='Visualisation indisponible : '+e.message;}
}
function switchToFallback(){
 if(!n||!latest)return;
 removeFrame();fallback=true;navigationUnavailable('Navigation rapide indisponible : visionneuse classique en lecture seule.');
 originalViewer(latest,epoch);
}
// A background tab or a temporarily hidden pane has no usable canvas.
// Do not let an initialization timeout eject it to the fallback while hidden.
function viewport(f){
 const r=f?.getBoundingClientRect();
 return document.visibilityState==='visible'&&f?.getClientRects().length>0&&r.width>=300&&r.height>=240?r:null;
}
async function waitViewport(g,f){
 let previous='',stable=0;
 while(g===epoch&&f===frame&&!fallback){
  await new Promise(resolve=>setTimeout(resolve,100));
  if(g!==epoch||f!==frame||fallback)return null;
  const r=viewport(f),key=r?Math.round(r.width)+':'+Math.round(r.height):'';
  stable=key&&key===previous?stable+1:0;previous=key;
  if(stable>=3)return r;
 }
 return null;
}
function arm(){clearTimer();const g=epoch,f=frame;timer=setTimeout(()=>{
 if(g!==epoch||f!==frame)return;
 if(!viewport(f)){arm();return;}
 // Si la configuration personnalisée bloque l'initialisation, retenter
 // l'éditeur standard en lecture seule avant la visionneuse de secours.
 if(paletteRequested&&!ready)startReaderFrame(false);
 else switchToFallback();
},18000);}
function startReaderFrame(withPalette){
 removeFrame();paletteRequested=withPalette;
 frame=document.createElement('iframe');frame.className='diagramFrame';frame.title='Carte conceptuelle — lecture seule';
 frame.src=editorUrl(diagramOrigin,withPalette,true);
 host.replaceChildren(frame);navigationUnavailable(withPalette?'Connexion à la carte en lecture seule…':'Palette personnalisée indisponible : connexion en lecture seule…');arm();
}
// No load is sent before the iframe's viewport is stable. In particular,
// a captain may lose the hand while their tab is still in the background.
function current(job){return job===loadJob&&job.g===epoch&&job.f===frame&&!fallback;}
const tooSmall=m=>typeof m?.scale==='number'&&m.scale<=0.03;
function loadMessage(job,options){
 job.stage='load';loadOptions=job.normalOptions;shown=job.xml;
 arm();send({action:'load',xml:job.xml,autosave:0,readOnly:true,saveAndExit:0,noSaveBtn:1,noExitBtn:1,...options});
}
async function loadLatest(){
 if(!n||!frame||!ready||loading||!latest||shown===latest||fallback)return;
 loading=true;const job=loadJob={g:epoch,f:frame,stage:'waiting',xml:'',fixed:false};
 detachNavigation(frame);clearTimer();
 try{
  if(!await waitViewport(job.g,job.f)||!current(job))return;
  job.xml=latest;job.normalOptions=await navigationLoadOptions(n,job.xml);
  if(!current(job))return;
  if(!viewport(job.f)&&!await waitViewport(job.g,job.f))return;
  if(!current(job))return;
  loadMessage(job,Object.keys(job.normalOptions).length?job.normalOptions:{fit:1,maxFitScale:1});
 }catch{if(current(job))switchToFallback();}
}
function finishLoad(job){
 if(!current(job))return;
 clearTimer();loadJob=null;loading=false;firstView=false;
 attachNavigation(n,frame,()=>shown,{loadOptions});
 if(latest!==shown)loadLatest();else displayCallback?.(false);
}
// If a second fit still reports 1%, bypass automatic fitting altogether:
// use an explicit readable scale and model-space scroll position. No XML
// geometry or saved data is altered, and this retry is always read-only.
async function fixedScale(job){
 if(!current(job)||job.fixed)return;
 clearTimer();job.fixed=true;job.stage='waiting';
 try{
  const r=await waitViewport(job.g,job.f);if(!r||!current(job))return;
  let region=job.normalOptions.viewbox;
  if(!region){try{region=(await sessionRegions(job.xml,n))[n];}catch{}}
  if(!current(job))return;
  const w=Math.max(120,r.width-460),h=Math.max(120,r.height-130);
  const scale=region?Math.min(1,Math.max(0.25,Math.min(w/Math.max(1,region.width),h/Math.max(1,region.height)))):0.45;
  const options={scale,scaleBorder:24};
  if(region)options.scroll={x:region.x,y:region.y};
  loadMessage(job,options);
 }catch{if(current(job))switchToFallback();}
}
async function reframe(job,small){
 if(!current(job))return;
 clearTimer();job.stage='waiting';job.small=small;
 try{
  if(!await waitViewport(job.g,job.f)||!current(job))return;
  job.stage='reframe';
  const action=job.normalOptions.viewbox?{action:'viewbox',viewbox:job.normalOptions.viewbox}:{action:'fit',border:24,maxScale:1};
  job.expected=action.action;
  // Older editor versions may not acknowledge fit. Only force a scale if
  // the earlier load explicitly reported an anomalous scale.
  timer=setTimeout(()=>{if(!current(job)||job.stage!=='reframe')return;if(!viewport(job.f))reframe(job,job.small);else if(job.small)fixedScale(job);else finishLoad(job);},3000);
  send(action);
 }catch{if(current(job))switchToFallback();}
}
export function updateReader(session,xml,onDisplayed=null){
 if(![1,2,3].includes(session)||typeof xml!=='string'||!xml){readerEmpty(session,'En attente de la première sauvegarde du tuteur.');return;}
 if(n!==session){stopReader();n=session;}
 displayCallback=typeof onDisplayed==='function'?onDisplayed:null;
 if(xml===latest){if(shown===xml&&!loading)displayCallback?.(fallback);return;}
 latest=xml;
 if(fallback){originalViewer(xml,epoch);return;}
 if(!frame){
  startReaderFrame(true);
 }else if(ready)loadLatest();
}
window.addEventListener('message',e=>{
 if(!frame||e.origin!==diagramOrigin||e.source!==frame.contentWindow)return;
 let m;try{m=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch{return;}
 if(!m)return;
 if(m.event==='configure'&&paletteRequested&&!ready){send({action:'configure',config:conceptPaletteConfig(false)});return;}
 if(m.event==='init'&&!ready){ready=true;loadLatest();}
 else if(m.event==='load'&&loading&&loadJob?.stage==='load'){
  const job=loadJob;clearTimer();
  if(job.fixed){
   if(tooSmall(m))switchToFallback();
   else finishLoad(job);
  }else if(firstView||tooSmall(m)||!viewport(frame))reframe(job,tooSmall(m));
  else finishLoad(job);
 }else if(loading&&loadJob?.stage==='reframe'&&m.event===loadJob.expected){
  const job=loadJob;
  if(!viewport(frame))reframe(job,job.small||tooSmall(m));
  else if(tooSmall(m))fixedScale(job);
  else finishLoad(job);
 }else if(['save','autosave','exit'].includes(m.event)){
  // An unexpected edit/save event is never accepted. Use the classic
  // viewer rather than risk a misleading local editable state.
  switchToFallback();
 }else navigationReply(frame,m);
});
