// Admin-only UI. Private data arrives solely from the existing server-verified
// tutor guide import subscription. No reads/writes to the collective diagram.
import {auth,$} from './common.js';
import {parseReferenceMap,createReferenceSvg} from './tutor-map-tikz.js?v=342211';
const root=$('diagramSetup'),modes=$('mapModes'),collective=$('mapCollectivePane'),reference=$('mapReferencePane'),
 canvas=$('mapReferenceCanvas'),status=$('mapReferenceStatus'),description=$('mapReferenceDescription'),
 zoomTools=$('mapReferenceZoom'),zoomIn=$('mapZoomIn'),zoomOut=$('mapZoomOut'),zoomFit=$('mapZoomFit'),
 split=$('mapSplit'),splitControl=$('mapSplitControl'),full=$('mapTutorFull'),fullStatus=$('mapFullStatus');
const records=new Map(),validModes=['collective','guided','reference'];
let guideUid=null,activeUid=null,session=0,key='',mode='collective',rendered=null,graphic=null,zoom=1,fullBusy=false;
function clearReference(message=''){
 rendered=null;graphic=null;zoom=1;canvas.replaceChildren();canvas.scrollTop=0;canvas.scrollLeft=0;
 zoomTools.hidden=true;description.textContent='';description.hidden=true;status.textContent=message;
}
export function resetReferenceGuides(){
 guideUid=null;records.clear();clearReference();
}
export function beginReferenceGuides(uid){resetReferenceGuides();guideUid=uid;}
export function updateReferenceGuide(n,record,problem=''){
 if(!guideUid||auth.currentUser?.uid!==guideUid||![1,2,3].includes(n))return;
 const old=records.get(n);
 if(record&&old?.record?.revision===record.revision&&old.record.sourceSha256===record.sourceSha256&&old.record.payload===record.payload)return;
 if(!record&&old&&!old.record&&old.problem===problem)return;
 records.set(n,{record,problem});
 if(n===session&&mode!=='collective')renderReference();
}
function available(){return !!key&&!!activeUid&&auth.currentUser?.uid===activeUid&&!$('dashboard').hidden&&!root.hidden;}
function applyZoom(){
 if(!graphic)return;
 const fit=Math.min(graphic.width,Math.max(1,canvas.clientWidth-20));
 graphic.svg.style.width=zoom===1?'min(100%, '+graphic.width+'px)':Math.round(fit*zoom)+'px';
 zoomOut.disabled=zoom<=.5;zoomIn.disabled=zoom>=4;
 zoomFit.setAttribute('aria-pressed',String(zoom===1));
}
function changeZoom(next){
 if(!graphic||!available()||mode==='collective')return;
 zoom=Math.max(.5,Math.min(4,next));applyZoom();
}
zoomIn.onclick=()=>changeZoom(zoom*1.25);
zoomOut.onclick=()=>changeZoom(zoom/1.25);
zoomFit.onclick=()=>{changeZoom(1);canvas.scrollTop=0;canvas.scrollLeft=0;};
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(graphic&&!reference.hidden)applyZoom();}).observe(canvas);
function renderReference(){
 if(!available()||mode==='collective'||guideUid!==activeUid){clearReference('');return;}
 const state=records.get(session);
 if(!state?.record){
  clearReference(state?.problem||'Vérification du guide sur le serveur…');return;
 }
 if(rendered===state){applyZoom();return;}
 clearReference();rendered=state;
 try{
  const map=parseReferenceMap(state.record.guide);graphic=createReferenceSvg(map);
  canvas.append(graphic.svg);zoomTools.hidden=false;canvas.scrollTop=0;canvas.scrollLeft=0;
  status.textContent='Séance '+session+' · version '+state.record.revision+' · Réservée au tuteur'+(map.fallbackStyles?.length?' · Mise en forme approximative (styles '+map.fallbackStyles.join(', ')+' non retrouvés)':'');
  description.textContent=map.description;description.hidden=!map.description;applyZoom();
 }catch(e){
  status.textContent='Carte de référence indisponible : '+(e.message||e)+'. Consultez l’annexe du guide LaTeX original. La carte collective reste utilisable.';
 }
}
function fullState(check=true){
 const isFull=document.fullscreenElement===root;
 full.textContent=isFull?'Quitter le plein écran':'Plein écran — tuteur';
 full.setAttribute('aria-pressed',String(isFull));
 if(check!==false&&isFull&&!available())leaveFullscreen();
}
function message(text){fullStatus.textContent=text;fullStatus.hidden=!text;}
function leaveFullscreen(){
 if(document.fullscreenElement!==root||fullBusy)return;
 fullBusy=true;
 Promise.resolve().then(()=>{if(document.fullscreenElement===root)return document.exitFullscreen();})
 .catch(e=>message('Impossible de quitter le plein écran : '+(e.message||e))).finally(()=>{fullBusy=false;fullState(false);});
}
full.onclick=async()=>{
 if(fullBusy||!available())return;
 fullBusy=true;message('');
 try{
  if(document.fullscreenElement===root)await document.exitFullscreen();
  else if(!document.fullscreenElement)await root.requestFullscreen();
 }catch(e){message('Plein écran indisponible : '+(e.message||e));}
 finally{fullBusy=false;fullState();}
};
document.addEventListener('fullscreenchange',fullState);
function render(){
 const enabled=available();
 modes.hidden=!enabled;
 root.dataset.mapMode=enabled?mode:'collective';
 for(const b of modes.querySelectorAll('[data-map-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mapMode===mode));
 const focused=enabled&&mode!=='collective';
 reference.hidden=!focused;
 splitControl.hidden=!enabled||mode!=='guided';
 // Keep the live iframe mounted (and sized) under the reference-only view.
 // Inert + CSS visibility exclude the editor from keyboard/pointer navigation.
 collective.inert=enabled&&mode==='reference';
 if(!focused)clearReference();else renderReference();
 if(!enabled){message('');leaveFullscreen();}
}
export function syncTutorMap(uid,c){
 const n=Number(c?.session);
 const enabled=!!uid&&auth.currentUser?.uid===uid&&!$('dashboard').hidden&&[1,2,3].includes(n)&&c.phase===8&&c.phaseSession===n&&c.resetting!==true&&!root.hidden;
 const next=enabled?uid+'/'+n:'';
 if(next!==key){
  key=next;activeUid=enabled?uid:null;session=enabled?n:0;mode='collective';clearReference();message('');
  leaveFullscreen();
 }
 render();
}
for(const b of modes.querySelectorAll('[data-map-mode]'))b.onclick=()=>{
 const next=b.dataset.mapMode;
 if(!available()||!validModes.includes(next))return;
 mode=next;render();
};
split.oninput=()=>{
 const pct=Math.max(35,Math.min(65,Number(split.value)||55));
 root.style.setProperty('--map-left',pct+'fr');root.style.setProperty('--map-right',(100-pct)+'fr');
 $('mapSplitValue').textContent=pct+' %';
};
split.oninput();render();fullState();
