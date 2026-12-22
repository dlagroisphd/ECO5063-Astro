// Read-only embedded Draw.io: never accepts save/autosave or writes to Firebase.
// Uses the original viewer as a fallback if embed mode fails to initialise.
import {conceptPaletteConfig,editorUrl} from './diagram-palette.js?v=342311';
import {diagramOrigin,navigationLoadOptions,attachNavigation,detachNavigation,navigationUnavailable,navigationReply} from './diagram-navigation.js?v=34224';
const host=document.getElementById('mapViewer');
let n=0,frame=null,epoch=0,timer=null,ready=false,loading=false,latest='',shown='',fallback=false,loadOptions=null,paletteRequested=false;
function clearTimer(){clearTimeout(timer);timer=null;}
function removeFrame(){clearTimer();paletteRequested=false;if(frame)detachNavigation(frame);frame?.remove();frame=null;ready=false;loading=false;shown='';}
export function stopReader(){
 epoch++;removeFrame();n=0;latest='';fallback=false;host.replaceChildren();
}
export function readerEmpty(session,text){
 if(n!==session){stopReader();n=session;}
 epoch++;removeFrame();latest='';fallback=false;host.textContent=text;navigationUnavailable(text);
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
  f.src='https://viewer.diagrams.net/?nav=1&layers=1#R'+encodeURIComponent(btoa(binary));host.replaceChildren(f);
 }catch(e){if(g===epoch)host.textContent='Visualisation indisponible : '+e.message;}
}
function switchToFallback(){
 if(!n||!latest)return;
 removeFrame();fallback=true;navigationUnavailable('Navigation rapide indisponible : visionneuse classique en lecture seule.');
 originalViewer(latest,epoch);
}
function arm(){clearTimer();const g=epoch,f=frame;timer=setTimeout(()=>{
 if(g!==epoch||f!==frame)return;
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
async function loadLatest(){
 if(!n||!frame||!ready||loading||!latest||shown===latest||fallback)return;
 loading=true;const g=epoch,f=frame,xml=latest;
 detachNavigation(f);arm();
 const options=await navigationLoadOptions(n,xml);
 if(g!==epoch||f!==frame||fallback)return;
 shown=xml;loadOptions=options;
 try{send({action:'load',xml,autosave:0,readOnly:true,saveAndExit:0,noSaveBtn:1,noExitBtn:1,...options});}
 catch{switchToFallback();}
}
export function updateReader(session,xml){
 if(![1,2,3].includes(session)||typeof xml!=='string'||!xml){readerEmpty(session,'En attente de la première sauvegarde du tuteur.');return;}
 if(n!==session){stopReader();n=session;}
 if(xml===latest)return;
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
 if(m.event==='configure'&&paletteRequested&&!ready){send({action:'configure',config:conceptPaletteConfig()});return;}
 if(m.event==='init'&&!ready){ready=true;loadLatest();}
 else if(m.event==='load'&&loading){
  loading=false;clearTimer();attachNavigation(n,frame,()=>shown,{loadOptions});
  if(latest!==shown)loadLatest();
 }else if(['save','autosave','exit'].includes(m.event)){
  // An unexpected edit/save event is never accepted. Use the classic
  // viewer rather than risk a misleading local editable state.
  switchToFallback();
 }else navigationReply(frame,m);
});
