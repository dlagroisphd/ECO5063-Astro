import {resolveWorkbookMap,openWorkbookPdf} from './pdf-workbook-map.js?v=3522';
import {makeReviewBadge} from './question-review.js?v=3521';
import {panelQuestions} from './workbook-questions.js?v=350';
import {assignment,validAssignment,locked,panel,label,ids} from './assignments.js?v=66bis-revised2';
import {attachPresence} from './presence-student.js?v=34172';
import {merge} from './merge.js?v=60';
import {editor,showRich,typeset} from './rich-editor.js?v=57quater';
import {sessions} from './session-map.js?v=3162';
import {auth,db,$} from './common.js';
import {doc,onSnapshot,getDocFromServer,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const root=$('collaborative'), body=$('collabBody'), status=$('collabStatus'), open=$('collabOpen');
let currentQuestion=null, panels=new Map(), markers=[], pdfUrl=null;
let stopNavigation=null;
let key='', context=null, stop=null, generation=0, pdf=null, task=null, active=false, sections=new Map();
const AUTO_DELAY=5000;
const drafts=new Map();
window.addEventListener('beforeunload',e=>{if([...sections.values()].some(ui=>ui.pending?.())||drafts.size){e.preventDefault();e.returnValue='';}});
function close(){stopNavigation?.();stopNavigation=null;for(const ui of sections.values())ui.dispose?.();generation++;stop?.();stop=null;task?.destroy().catch(()=>{});task=null;pdf=null;active=false;sections.clear();panels.clear();markers=[];currentQuestion=null;if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=null;body.replaceChildren();status.textContent='';open.hidden=false;}
export function syncCollaborative(uid,member,config){const permitted=locked(config)&&config?.workbookOpen===true && config?.phaseSession===config?.session && config?.phase>=6 && config?.phase<=8;const next=uid&&member&&config&&permitted?`${uid}/${member.team}/${config.session}/${ids.map(t=>assignment(config).panels[t]).join(',')}`:'';if(next===key&&(!context||context.editable===(config.phase<=7)))return;if(context?.editable&&uid===context.uid&&[...sections.values()].some(ui=>ui.pending?.()))alert('Des modifications non confirmées restent en mémoire de cet onglet. Demandez au tuteur de rouvrir le document de la séance pour récupérer votre brouillon.');close();key=next;context=next?{uid,team:member.team,session:config.session,editable:config.phase<=7,name:member.name,assignment:assignment(config).panels}:null;root.hidden=!context||!sessions[context.session];}
// Wait for confirmed writes, including ones already in progress.
async function flushFields(){
 const token=generation,uis=[...sections.values()];
 const results=await Promise.allSettled(uis.filter(ui=>ui.pending?.()).map(ui=>Promise.resolve().then(()=>ui.flush())));
 return token===generation&&results.every(r=>r.status==='fulfilled'&&r.value===true)&&!uis.some(ui=>ui.pending?.());
}
export async function flushCollaborative(uid){
 if(!uid||auth.currentUser?.uid!==uid)return false;
 if(context?.uid===uid&&!await flushFields())return false;
 return auth.currentUser?.uid===uid&&![...drafts.keys()].some(k=>k.startsWith(uid+'/'));
}
open.onclick=async()=>{if(!context||!sessions[context.session]||active)return;active=true;open.hidden=true;const token=++generation,c={...context};const guard=()=>{if(token!==generation||auth.currentUser?.uid!==c.uid)throw Error('Contexte modifié.');};try{
 status.textContent='Chargement du document publié…';const ref=doc(db,'teachingFiles',`s${c.session}-pdf`);const meta=(await getDocFromServer(ref)).data();guard();if(!meta?.published)throw Error(`Le PDF de la séance ${c.session} doit être publié.`);
 const bytes=new Uint8Array(meta.size);let offset=0;for(let i=0;i<meta.count;i++){guard();const d=(await getDocFromServer(doc(ref,'versions',meta.version,'chunks',String(i).padStart(4,'0')))).data();const part=atob(d.data);for(let j=0;j<part.length;j++)bytes[offset++]=part.charCodeAt(j);}
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(offset!==meta.size||hash!==meta.sha256)throw Error('Intégrité du PDF non vérifiée.');guard();
 pdfUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const loading=await openWorkbookPdf(bytes);try{guard();}catch(e){await loading.destroy().catch(()=>{});throw e;}task=loading;const loaded=await loading.promise;guard();pdf=loaded;
 const {questions:original,triggers,anchors,pages:expectedPages,annotationWarnings=[]}=await resolveWorkbookMap(pdf,c.session,hash,guard);guard();
 const questions=original.map((q,i)=>({...q,panel:(c.session-1)*3+i+1,team:ids.find(t=>c.assignment[t]===(c.session-1)*3+i+1)}));
 const latest=(await getDocFromServer(ref)).data();guard();if(!latest?.published||latest.version!==meta.version)throw Error('Publication modifiée.');
 stop=onSnapshot(ref,s=>{if(token===generation&&(!s.data()?.published||s.data()?.version!==meta.version)){const pending=[...sections.values()].some(ui=>ui.pending?.());close();status.textContent='Document retiré ou remplacé.'+(pending?' Votre brouillon non confirmé reste en mémoire de cet onglet.':'');}},()=>{if(token===generation){const pending=[...sections.values()].some(ui=>ui.pending?.());close();status.textContent='Accès au document retiré.'+(pending?' Votre brouillon non confirmé reste en mémoire de cet onglet.':'');}});
 const toolbar=document.createElement('div');toolbar.className='workToolbar';const download=document.createElement('a');download.href=pdfUrl;download.download=meta.name;download.textContent='Télécharger le PDF original';const select=document.createElement('select');select.setAttribute('aria-label','Panneau actif');const empty=new Option('Choisir un panneau','');select.add(empty);for(const q of questions)select.add(new Option(q.label,q.id));const zoom=document.createElement('select');zoom.setAttribute('aria-label','Zoom PDF');for(const v of [50,75,100,125,150,200,250,300])zoom.add(new Option(v+' %',String(v)));zoom.value='100';const fit=document.createElement('button');fit.type='button';fit.textContent='Ajuster à la largeur';const pin=document.createElement('button');pin.type='button';pin.setAttribute('aria-pressed','false');const navStatus=document.createElement('span');navStatus.className='navStatus';navStatus.setAttribute('role','status');toolbar.append(download,zoom,fit,select,pin,navStatus);body.append(toolbar);
 const layout=document.createElement('div');layout.className='workLayout';const reader=document.createElement('div');reader.className='pdfReader';const side=document.createElement('div');side.className='workSide';const hint=document.createElement('p');hint.textContent='Sélectionnez un défi du comité dans le PDF.';side.append(hint);const divider=document.createElement('div');divider.className='workDivider';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-orientation','vertical');divider.setAttribute('aria-label','Largeur du PDF et de la rédaction');divider.setAttribute('aria-valuemin','30');divider.setAttribute('aria-valuemax','70');divider.title='Glisser pour redimensionner ; double-clic pour réinitialiser';layout.append(reader,divider,side);body.append(layout);
 let disposeDivider=()=>{},resizing=false,pinned=false,navTimer=null,manualUntil=0,ready=false,scrolling=false,changing=false;
 function protectedWriting(){return changing||!!document.querySelector('dialog[open]')||side.contains(document.activeElement)||[...sections.values()].some(ui=>ui.pending?.());}
 function activate(id){if(currentQuestion===id)return;currentQuestion=id;select.value=id;hint.hidden=!!id;for(const [k,p] of panels)p.hidden=k!==id;for(const m of markers)m.el.classList.toggle('selected',m.q.id===id);side.scrollTop=0;}
 function mode(){pin.textContent=pinned?'📌 Panneau épinglé':'↻ Mode automatique';pin.setAttribute('aria-pressed',String(pinned));navStatus.textContent=pinned?'Panneau fixe — navigation PDF libre.':'Le panneau suit la lecture du PDF.';}
 function choose(id){if(id===currentQuestion)return true;if(protectedWriting()){navStatus.textContent='Changement différé : terminez la rédaction ou la sauvegarde.';select.value=currentQuestion||'';return false;}activate(id);return true;}
 // An explicit panel change commits immediately instead of waiting for the debounce.
 async function chooseManual(id,scroll=false){
  if(changing||id===currentQuestion){select.value=currentQuestion||'';return;}
  select.value=currentQuestion||'';
  if(document.querySelector('dialog[open]'))return;
  changing=true;manualUntil=Date.now()+1200;select.disabled=true;
  try{
   if([...sections.values()].some(ui=>ui.pending?.())){
    navStatus.textContent='Sauvegarde des réponses avant le changement de panneau…';
    if(!await flushFields()){
     if(token===generation)navStatus.textContent='Changement suspendu : sauvegarde non confirmée. Vérifiez les messages sous les réponses.';
     return;
    }
   }
   if(token!==generation||auth.currentUser?.uid!==c.uid)return;
   activate(id);manualUntil=Date.now()+1200;if(scroll)jump(id);mode();
  }finally{changing=false;select.disabled=false;}
 }
 function follow(){if(changing||resizing||!ready||token!==generation||pinned||Date.now()<manualUntil)return;const r=reader.getBoundingClientRect();const y=r.top+reader.clientHeight*.35;let candidate=null;for(const [n,f,id] of anchors){const p=pages[n-1]?.wrap.getBoundingClientRect();if(p&&p.top+p.height*f<=y)candidate=id;}if(!candidate){navStatus.textContent='Hors des panneaux — panneau conservé.';return;}if(candidate===currentQuestion){mode();return;}if(choose(candidate))mode();}
 function queueFollow(){clearTimeout(navTimer);navTimer=setTimeout(()=>{scrolling=false;follow();},220);scrolling=true;}
 function jump(id){const m=markers.find(m=>m.q.id===id);manualUntil=Date.now()+1200;const r=reader.getBoundingClientRect();let top;if(m)top=m.el.getBoundingClientRect().top;else{const a=anchors.find(a=>a[2]===id),b=a&&pages[a[0]-1]?.wrap.getBoundingClientRect();if(!b)return;top=b.top+b.height*a[1];}reader.scrollTo({top:reader.scrollTop+top-r.top-reader.clientHeight*.35,behavior:'auto'});}
 select.onchange=()=>{const id=select.value;if(!id){select.value=currentQuestion||'';return;}void chooseManual(id,true);};
 pin.onclick=()=>{pinned=!pinned;mode();if(!pinned)follow();};mode();
 reader.addEventListener('scroll',queueFollow,{passive:true});
 const retry=setInterval(()=>{if(!scrolling&&navStatus.textContent.startsWith('Changement différé'))follow();},500);
 stopNavigation=()=>{disposeDivider();clearTimeout(navTimer);clearInterval(retry);reader.removeEventListener('scroll',queueFollow);};
 for(const q of questions){const panel=document.createElement('div');panel.hidden=true;const h=document.createElement('h3');h.textContent=q.label;panel.append(h);side.append(panel);panels.set(q.id,panel);const own=q.team===String(c.team)&&c.editable;const info=document.createElement('p');info.className=own?'ownChallenge':'otherChallenge';info.textContent=own?'Votre équipe — mode édition':'Équipe '+q.team+' — lecture seule';panel.append(info);if(q.panel===8){const tip=document.createElement('p');tip.className='questionPanelHint';tip.textContent='Q4 à Q8 : une réponse physique brève par monde. Q9 : approfondissez deux mondes avec le tuteur.';panel.append(tip);}for(const item of panelQuestions(c.session,q.panel)){add(q,item.field,c,panel,item.label,own);}}
 const pages=[];let zoomRun=0;async function redraw(){const run=++zoomRun;const width=Math.max(100,reader.clientWidth-18)*Number(zoom.value)/100;for(const item of pages){if(run!==zoomRun||token!==generation)return;item.wrap.style.width=width+'px';const vp=item.page.getViewport({scale:width/item.page.getViewport({scale:1}).width*Math.min(devicePixelRatio||1,2)});const next=document.createElement('canvas');next.width=Math.ceil(vp.width);next.height=Math.ceil(vp.height);await item.page.render({canvasContext:next.getContext('2d'),viewport:vp}).promise;if(run!==zoomRun||token!==generation)return;item.wrap.querySelector('canvas').replaceWith(next);}}function refresh(){redraw().catch(e=>{if(token===generation)status.textContent=e.message;});}zoom.onchange=refresh;fit.onclick=()=>{zoom.value='100';refresh();};
 let ratio=.6,dragId=null,resizeTimer=null,lastWidth=0,anchor=null;
 function rememberAnchor(){const y=reader.getBoundingClientRect().top+reader.clientHeight*.35;const item=pages.find(p=>p.wrap.getBoundingClientRect().bottom>=y);if(item){const r=item.wrap.getBoundingClientRect();return {item,f:(y-r.top)/Math.max(1,r.height)};}return null;}
 function restoreAnchor(a){if(!a)return;const r=a.item.wrap.getBoundingClientRect();reader.scrollTop+=r.top+r.height*a.f-reader.getBoundingClientRect().top-reader.clientHeight*.35;}
 function setRatio(v){ratio=Math.max(.3,Math.min(.7,v));layout.style.setProperty('--pdf-ratio',String(ratio));divider.setAttribute('aria-valuenow',String(Math.round(ratio*100)));}
 function previewWidth(){if(!ready)return;const width=Math.max(100,reader.clientWidth-18)*Number(zoom.value)/100;for(const item of pages)item.wrap.style.width=width+'px';restoreAnchor(anchor);}
 function settle(){clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(token!==generation||!ready||dragId!==null)return;manualUntil=Date.now()+1200;refresh();resizing=false;anchor=null;},250);}
 function adjust(v){if(!anchor)anchor=rememberAnchor();resizing=true;setRatio(v);previewWidth();settle();}
 setRatio(.6);
 divider.addEventListener('pointerdown',e=>{if(e.button!==0||dragId!==null)return;e.preventDefault();dragId=e.pointerId;anchor=rememberAnchor();resizing=true;layout.classList.add('resizing');divider.setPointerCapture(e.pointerId);});
 divider.addEventListener('pointermove',e=>{if(e.pointerId!==dragId)return;const r=layout.getBoundingClientRect();adjust((e.clientX-r.left-6)/Math.max(1,r.width-12));});
 function endDrag(e){if(e.pointerId!==dragId)return;dragId=null;layout.classList.remove('resizing');settle();}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])divider.addEventListener(event,endDrag);
 divider.addEventListener('dblclick',()=>adjust(.6));
 divider.addEventListener('keydown',e=>{const v={ArrowLeft:ratio-.025,ArrowRight:ratio+.025,Home:.3,End:.7}[e.key];if(v===undefined)return;e.preventDefault();adjust(v);});
 const resizeObserver=new ResizeObserver(()=>{const w=reader.clientWidth;if(w===lastWidth)return;lastWidth=w;if(!ready||dragId!==null)return;if(!anchor)anchor=rememberAnchor();resizing=true;previewWidth();settle();});resizeObserver.observe(reader);
 disposeDivider=()=>{resizeObserver.disconnect();clearTimeout(resizeTimer);};
 for(let i=1;i<=expectedPages;i++){guard();const page=await pdf.getPage(i);guard();const wrap=document.createElement('div');wrap.className='pdfPage';const canvas=document.createElement('canvas'),viewport=page.getViewport({scale:1.5});canvas.width=viewport.width;canvas.height=viewport.height;wrap.append(canvas);reader.append(wrap);pages.push({page,wrap});await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;guard();for(const q of questions)for(const region of (q.regions||[q]).filter(r=>r.page===i)){const el=document.createElement('button');el.type='button';el.className='questionMark '+(q.team===String(c.team)?'ownMark':'otherMark');el.title=q.label;el.setAttribute('aria-label',q.label);const [x,y,x2,y2]=region.rect;Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:(x2-x)*100+'%',height:(y2-y)*100+'%'});el.onclick=()=>{void chooseManual(q.id);};wrap.append(el);markers.push({q,el});}for(const t of triggers.filter(t=>t.page===i)){const el=document.createElement('span');el.className='triggerMark';el.setAttribute('aria-hidden','true');const [x,y,x2,y2]=t.rect;Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:(x2-x)*100+'%',height:(y2-y)*100+'%'});wrap.append(el);}}
 refresh();
 activate(questions.find(q=>q.team===String(c.team))?.id||'');ready=true;
 const oldStop=stop;const listeners=[];stop=()=>{oldStop?.();for(const unsubscribe of listeners)unsubscribe();};
 for(const ui of sections.values())listeners.push(onSnapshot(ui.ref,{includeMetadataChanges:true},snap=>{if(token!==generation||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;const data=snap.data()||{text:'',revision:0};ui.receive(data);},e=>{if(token===generation)ui.error(e.message);}));
 status.textContent=annotationWarnings.length?'Certains repères visuels du PDF ont changé. La navigation par panneau et la rédaction restent utilisables. Signalez-le au tuteur.':'';
 }catch(e){if(token===generation){close();status.textContent=e.code==='permission-denied'?'Accès au document refusé. Vérifiez auprès du tuteur que le PDF de la séance est disponible et que le document interactif est déverrouillé.':e.message;}}};
function add(q,f,c,parent,label,own){
 const box=document.createElement('section'),h=document.createElement('h3'),msg=document.createElement('p'),preview=document.createElement('div');h.textContent=label;h.append(makeReviewBadge(c.session,q.team,f));msg.setAttribute('role','status');preview.className='richPreview';box.append(h);parent.append(box);
 const ref=doc(db,'teams',q.team,'workbooks',`s${c.session}`,'shared',f);
 const draftKey=`${c.uid}/${q.team}/s${c.session}/${f}`;
 if(!own){box.append(preview,msg);msg.textContent='Chargement…';sections.set(q.id+'_'+f,{ref,receive(data){showRich(preview,data.text);typeset(preview);msg.textContent=data.text?'Lecture seule — réponse collective':'Aucune réponse enregistrée.';},error(e){preview.replaceChildren();msg.textContent='Lecture indisponible : '+e;}});return;}
 const rich=editor(),input=rich.area,retry=document.createElement('button'),reload=document.createElement('button'),remote=document.createElement('div'),remoteTitle=document.createElement('p'),saveRow=document.createElement('div');
 saveRow.className='collectiveSaveRow';msg.className='collectiveSaveState';retry.className='collectiveRetry';retry.type=reload.type='button';retry.textContent='Réessayer';retry.hidden=true;reload.textContent='Charger la version enregistrée';reload.hidden=true;remoteTitle.textContent='Dernière version enregistrée par votre équipe (pour comparaison)';remoteTitle.hidden=true;remote.hidden=true;
 input.contentEditable='false';rich.wrap.inert=true;input.setAttribute('aria-label',label+' — réponse collective');saveRow.append(msg,retry);box.append(rich.wrap,saveRow,reload,remoteTitle,remote,preview);
 let composing=false,latest=null,base=0,baseText='',dirty=false,saving=false,blocked=false,disposed=false,timer=null,inFlight=null,detachedDraft=null,syncError=false;
 const disposePresence=attachPresence(input,box,c,f);
 function announce(state,text,canRetry=false){
  msg.dataset.state=state;if(msg.textContent!==text)msg.textContent=text;
  retry.hidden=!canRetry;
 }
 announce('pending','Chargement…');
 function cancel(){clearTimeout(timer);timer=null;}
 function schedule(){
  cancel();
  if(!disposed&&dirty&&!blocked&&!saving&&latest&&!composing)timer=setTimeout(()=>{timer=null;void save(true);},AUTO_DELAY);
 }
 function unlock(){input.contentEditable=String(!!latest&&!disposed&&!saving);rich.wrap.inert=!latest||disposed||saving;}
 function display(data){
  cancel();blocked=false;base=data.revision;baseText=data.text||'';input.value=baseText;dirty=false;
  reload.hidden=remote.hidden=remoteTitle.hidden=true;showRich(preview,baseText);typeset(preview);
  announce(syncError?'error':'saved',syncError?'✓ Réponse enregistrée — synchronisation indisponible. Rechargez le portail.':'✓ Réponse enregistrée.');
 }
 function conflict(){
  cancel();blocked=true;reload.hidden=remote.hidden=remoteTitle.hidden=false;
  showRich(remote,latest?.text||'');typeset(remote);
  announce('error','Une autre modification a été enregistrée. Votre brouillon est conservé. Copiez vos ajouts, chargez la version enregistrée puis réintégrez-les.');
 }
 function receive(data){
  if(disposed||latest&&data.revision<latest.revision)return;
  const first=!latest;latest=data;syncError=false;
  if(saving)return;
  unlock();
  if(blocked){conflict();return;}
  if(!dirty){
   if(first||base!==data.revision)display(data);
   const draft=drafts.get(draftKey);
   if(draft){
    drafts.delete(draftKey);base=draft.base;baseText=draft.baseText;input.value=draft.text;dirty=true;
    announce('pending','Brouillon récupéré — sauvegarde automatique en attente.');schedule();
   }
  }else if(base!==data.revision){
   announce('pending','Une version plus récente existe. Fusion tentée à la sauvegarde.',!timer&&!composing);
  }
 }
 const pending=()=>dirty||saving||composing;
 sections.set(q.id+'_'+f,{ref,receive,pending,flush:()=>save(false),dispose(){
  disposePresence();disposed=true;cancel();unlock();
  if(dirty||saving||composing){detachedDraft={base,baseText,text:input.value};drafts.set(draftKey,detachedDraft);}
 },error(e){
  cancel();syncError=true;
  if(blocked)return;
  if(!saving)announce('error','Synchronisation indisponible : '+e,dirty&&!!latest);
 }});
 input.addEventListener('compositionstart',()=>{composing=true;cancel();});
 input.addEventListener('compositionend',()=>{composing=false;schedule();});
 input.oninput=()=>{if(disposed)return;dirty=true;if(blocked)return;announce('pending','Modifications en attente…');schedule();};
 reload.onclick=()=>{if(latest&&!saving&&confirm('Remplacer votre brouillon par la dernière version enregistrée ? Copiez vos ajouts avant de continuer.'))display(latest);};
 retry.onclick=()=>{void save(false);};
 function save(auto){
  if(inFlight)return inFlight;
  cancel();
  if(disposed||auth.currentUser?.uid!==c.uid||blocked||!latest)return Promise.resolve(!pending());
  if(composing||document.querySelector('dialog[open]')){
   if(auto)schedule();
   return Promise.resolve(!pending());
  }
  if(!dirty)return Promise.resolve(true);
  const text=input.value,original=baseText,expected=base;
  let committed=null,conflictVersion=null;
  saving=true;announce('saving','Sauvegarde en cours…');unlock();
  inFlight=(async()=>{
   try{
    committed=await runTransaction(db,async tx=>{
     if(auth.currentUser?.uid!==c.uid)throw Error('Connexion modifiée.');
     const snap=await tx.get(ref),data=snap.data()||{text:'',revision:0};
     if(auth.currentUser?.uid!==c.uid)throw Error('Connexion modifiée.');
     const combined=data.revision===expected?text:merge(original,text,data.text);
     if(combined===null){conflictVersion=data;throw Error('CONFLIT');}
     if(combined.length>12000)throw Error('Réponse trop longue (12 000 caractères).');
     if(combined===data.text)return {text:data.text,revision:data.revision,merged:false};
     const revision=data.revision+1;
     tx.set(ref,{text:combined,revision,at:serverTimestamp()});
     tx.set(doc(db,...ref.path.split('/').slice(0,-2),'contributions',ref.id+'_'+revision),{field:ref.id,revision,uid:c.uid,before:data.text,after:combined,at:serverTimestamp()});
     return {text:combined,revision,merged:data.revision!==expected};
    });
    if(disposed){
     if(detachedDraft&&drafts.get(draftKey)===detachedDraft)drafts.delete(draftKey);
     return true;
    }
    display(committed);if(!latest||latest.revision<=base)latest=committed;
    if(committed.merged&&!syncError)announce('saved','✓ Modifications indépendantes fusionnées et enregistrées.');
    return true;
   }catch(e){
    if(disposed)return false;
    if(e.message==='CONFLIT'){
     if(conflictVersion&&(!latest||conflictVersion.revision>=latest.revision))latest=conflictVersion;
     conflict();
    }else announce('error','⚠ Sauvegarde non confirmée : '+e.message,true);
    return false;
   }
  })().finally(()=>{
   saving=false;inFlight=null;
   if(!disposed&&committed&&latest.revision>base)display(latest);
   unlock();
  });
  return inFlight;
 }
}
