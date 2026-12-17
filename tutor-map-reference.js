// Admin-only UI. Private data arrives solely from the existing server-verified
// tutor guide import subscription. No reads/writes to the collective diagram.
import {auth,$} from './common.js';
import {parseReferenceMap,mergeReferenceMaps,createReferenceSvg} from './tutor-map-tikz.js?v=342212';
import {syncMapVigilance,updateVigilanceGuide,resetVigilanceGuides} from './tutor-map-vigilance.js?v=34222';
const root=$('diagramSetup'),modes=$('mapModes'),collective=$('mapCollectivePane'),reference=$('mapReferencePane'),
 canvas=$('mapReferenceCanvas'),status=$('mapReferenceStatus'),description=$('mapReferenceDescription'),
 zoomTools=$('mapReferenceZoom'),zoomIn=$('mapZoomIn'),zoomOut=$('mapZoomOut'),zoomFit=$('mapZoomFit'),jump=$('mapJumpActive'),
 split=$('mapSplit'),splitControl=$('mapSplitControl'),full=$('mapTutorFull'),fullStatus=$('mapFullStatus');
const records=new Map(),validModes=['collective','guided','reference'];
let guideUid=null,activeUid=null,session=0,key='',mode='collective',rendered=null,graphic=null,zoom=1,fullBusy=false;
function clearReference(message=''){
 rendered=null;graphic=null;zoom=1;canvas.replaceChildren();canvas.scrollTop=0;canvas.scrollLeft=0;
 zoomTools.hidden=true;jump.hidden=true;description.textContent='';description.hidden=true;status.textContent=message;
}
export function resetReferenceGuides(){
 guideUid=null;records.clear();clearReference();resetVigilanceGuides();
}
export function beginReferenceGuides(uid){resetReferenceGuides();guideUid=uid;}
export function updateReferenceGuide(n,record,problem=''){
 if(!guideUid||auth.currentUser?.uid!==guideUid||![1,2,3].includes(n))return;
 const old=records.get(n);
 if(record&&old?.record?.revision===record.revision&&old.record.sourceSha256===record.sourceSha256&&old.record.payload===record.payload)return;
 if(!record&&old&&!old.record&&old.problem===problem)return;
 records.set(n,{record,problem});updateVigilanceGuide(n,record,problem);
 if(n<=session&&mode!=='collective')renderReference();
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
jump.onclick=()=>{
 if(!available()||mode==='collective'||!graphic?.starts?.[session])return;
 const offset=graphic.starts[session],svgRect=graphic.svg.getBoundingClientRect(),canvasRect=canvas.getBoundingClientRect();
 const scale=svgRect.width/graphic.width;
 canvas.scrollTop=Math.max(0,canvas.scrollTop+svgRect.top-canvasRect.top+offset.y*scale-12);
 canvas.scrollLeft=Math.max(0,canvas.scrollLeft+svgRect.left-canvasRect.left+offset.x*scale-canvas.clientWidth/2);
};
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(graphic&&!reference.hidden)applyZoom();}).observe(canvas);
function renderReference(){
 if(!available()||mode==='collective'||guideUid!==activeUid){clearReference('');return;}
 // Rebuild if any server-confirmed guide up to the active session changes.
 // Future sessions are excluded even if their guides have already been imported.
 const states=Array.from({length:session},(_,i)=>records.get(i+1));
 if(rendered?.length===states.length&&states.every((state,i)=>state===rendered[i])){applyZoom();return;}
 clearReference();rendered=states;
 const parts=[],problems=[],approx=[];
 for(let i=0;i<states.length;i++){
  const n=i+1,state=states[i];
  if(!state?.record){problems.push('Séance '+n+' : '+(state?.problem||'vérification du guide sur le serveur…'));continue;}
  try{
   const map=parseReferenceMap(state.record.guide);parts.push({session:n,map});
   if(map.fallbackStyles?.length)approx.push('S'+n+' ('+map.fallbackStyles.join(', ')+')');
  }catch(e){problems.push('Séance '+n+' : '+(e.message||e));}
 }
 if(!parts.length){
  status.textContent='Carte de référence indisponible — '+problems.join(' · ')+'. La carte collective reste utilisable.';
  return;
 }
 try{
  const map=mergeReferenceMaps(parts);graphic=createReferenceSvg(map);
  canvas.append(graphic.svg);zoomTools.hidden=false;jump.hidden=session===1||!graphic.starts?.[session];
  canvas.scrollTop=0;canvas.scrollLeft=0;
  const included=parts.map(p=>'S'+p.session).join(' + ');
  const warnings=[...problems];
  if(approx.length)warnings.push('Mise en forme approximative : '+approx.join(', '));
  for(const b of map.unjoined)warnings.push('Jonction S'+b.from+' → S'+b.to+' non reconnue : cartes juxtaposées sans lien ajouté');
  status.textContent='Référence '+included+' · Réservée au tuteur'+(warnings.length?' · '+warnings.join(' · '):'');
  const current=parts.find(p=>p.session===session);
  description.textContent=current?.map.description||'';description.hidden=!description.textContent;applyZoom();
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
 syncMapVigilance(enabled?uid:null,enabled?n:null);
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
