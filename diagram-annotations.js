// Shared, tutor-authored remarks independent of the Draw.io editing lease.
// The annotation document never contains XML or modifies a conceptMaps document.
import {auth,db} from './common.js';
import {collection,doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {mapTargets} from './diagram-targets.js?v=34232';
import {focusMapTarget} from './diagram-navigation.js?v=34232';
const $=id=>document.getElementById(id);
const root=$('mapAnnotations'),form=$('annotationForm'),list=$('annotationList'),status=$('annotationStatus');
const target=$('annotationTarget'),kind=$('annotationKind'),message=$('annotationText'),submit=$('annotationSubmit'),cancel=$('annotationCancel'),resolved=$('annotationShowResolved');
const typeLabel={map:'Carte entière',panel:'Panneau',concept:'Concept',edge:'Flèche'};
const kindLabel={correct:'À corriger',clarify:'À préciser'};
const entries=n=>collection(db,'conceptMapAnnotations','s'+n,'entries');
const mapRef=n=>doc(db,'conceptMaps','s'+n);
const setting=doc(db,'settings','current');
let ctx=null,stopNotes=null,stopMap=null,rows=[],targets=[],mapRevision=0,mapXML='',mapEpoch=0,notesReady=false,mapReady=false,editing=null,busy=false,errorNotes='',errorMap='';
const general={id:'',kind:'map',label:'Carte entière'};
const alive=c=>ctx===c&&auth.currentUser?.uid===c.uid;
const currentTargets=()=>[general,...targets];
const date=t=>t?.toDate?.().toLocaleTimeString('fr-CA',{timeZone:'America/Toronto',hour:'2-digit',minute:'2-digit'})||'';
function note(s){if(status)status.textContent=s;}
function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
function resetForm(){
 editing=null;if(!form)return;
 message.value='';kind.value='correct';target.value='';cancel.hidden=true;submit.textContent='Publier la remarque';refreshTargets();controls();
}
function refreshTargets(){
 if(!form)return;
 const saved=editing?editing.targetId:target.value;
 target.replaceChildren(new Option(general.label,''));
 for(const [k,label] of [['panel','Panneaux'],['concept','Concepts'],['edge','Flèches']]){
  const group=document.createElement('optgroup');group.label=label;
  for(const t of targets.filter(t=>t.kind===k))group.append(new Option(t.label,t.id));
  if(group.children.length)target.append(group);
 }
 if(saved&&!targets.some(t=>t.id===saved)){
  target.append(new Option(editing?.targetLabel||'Élément absent de la dernière carte',saved));
 }
 target.value=saved||'';
}
function controls(){
 if(!form)return;
 const enabled=!!ctx?.tutor&&notesReady&&mapReady&&!busy;
 target.disabled=!enabled||!!editing;kind.disabled=!enabled;message.disabled=!enabled;submit.disabled=!enabled||!message.value.trim()||(!editing&&!currentTargets().some(t=>t.id===target.value));cancel.disabled=busy;
 for(const el of list.querySelectorAll('[data-annotation-write]'))el.disabled=!ctx?.tutor||busy||!notesReady;
}
function writeButton(text,fn){const b=button(text,fn);b.dataset.annotationWrite='1';return b;}
function render(){
 if(!root)return;
 const open=rows.filter(x=>x.state==='open'),closed=rows.length-open.length;
 $('annotationCount').textContent=' · '+open.length+' à traiter'+(closed?' · '+closed+' résolue(s)':'');
 list.replaceChildren();
 const show=resolved.checked?rows:open;
 for(const a of show){
  const row=document.createElement('div');row.className='annotationRow '+(a.state==='resolved'?'resolved':a.kind);
  const body=document.createElement('div'),h=document.createElement('p');h.className='annotationHeading';
  const t=currentTargets().find(t=>t.id===a.targetId&&t.kind===a.targetKind);
  h.textContent=(a.state==='resolved'?'Résolue · ':kindLabel[a.kind]+' · ')+typeLabel[a.targetKind]+(a.targetKind==='map'?'':' — '+(t?.label||a.targetLabel));
  const p=document.createElement('p');p.className='annotationMessage';p.textContent=a.text;
  const meta=document.createElement('p');meta.className='annotationMeta';
  meta.textContent=[date(a.updatedAt),a.targetId&&mapReady&&!t?'Élément absent de la carte actuelle':a.targetId&&t&&t.label!==a.targetLabel?'Initialement : '+a.targetLabel:''].filter(Boolean).join(' · ');
  body.append(h,p,meta);row.append(body);
  const actions=document.createElement('div');actions.className='annotationActions';
  const loc=button('Localiser',()=>locate(a));loc.disabled=!!a.targetId&&(!mapReady||!t);actions.append(loc);
  if(ctx?.tutor){
   actions.append(writeButton('Modifier',()=>edit(a)),writeButton(a.state==='open'?'Résoudre':'Rouvrir',()=>mutate(a,a.state==='open'?'resolved':'open')),writeButton('Supprimer',()=>{if(confirm('Supprimer cette remarque partagée ?'))mutate(a,'delete');}));
  }
  row.append(actions);list.append(row);
 }
 if(!show.length){const p=document.createElement('p');p.className='annotationMeta';p.textContent=notesReady?(closed?'Aucune remarque à traiter.':'Aucune remarque du tuteur.'):'Chargement des remarques…';list.append(p);}
 $('annotationResolvedCount').textContent='('+closed+')';controls();
}
async function locate(a){
 // If the tutor was viewing only the private reference, show the collective map.
 const setup=$('diagramSetup');
 if(setup?.dataset.mapMode==='reference'){
  setup.querySelector('[data-map-mode="collective"]')?.click();
  await new Promise(r=>setTimeout(r,300));
 }
 await focusMapTarget(a.targetId);
}
function edit(a){
 if(!ctx?.tutor||busy)return;
 editing=a;root.open=true;kind.value=a.kind;message.value=a.text;refreshTargets();target.value=a.targetId;submit.textContent='Enregistrer la modification';cancel.hidden=false;controls();message.focus();
}
function stop(){
 stopNotes?.();stopMap?.();stopNotes=stopMap=null;ctx=null;mapEpoch++;rows=[];targets=[];mapRevision=0;mapXML='';notesReady=mapReady=false;busy=false;errorNotes=errorMap='';
 if(root){root.hidden=true;root.open=false;resolved.checked=false;resetForm();render();note('');}
}
function listenerStatus(){
 if(errorNotes||errorMap)note([errorNotes,errorMap].filter(Boolean).join(' · '));
 else if(!notesReady||!mapReady)note('Connexion et dernière sauvegarde en attente…');
 else if(!busy)note('');
}
export function syncMapAnnotations(n,isTutor,uid){
 if(!root)return;
 const key=[1,2,3].includes(n)&&uid?uid+'/'+n+'/'+isTutor:'';
 if(key===(ctx?.key||''))return;
 stop();if(!key)return;
 const c=ctx={n,tutor:isTutor,uid,key};root.hidden=false;if(form)form.hidden=!isTutor;render();
 stopNotes=onSnapshot(entries(n),{includeMetadataChanges:true},s=>{
  if(!alive(c))return;
  if(s.metadata.fromCache||s.metadata.hasPendingWrites){notesReady=false;controls();listenerStatus();return;}
  const previousOpen=new Set(rows.filter(a=>a.state==='open').map(a=>a.id));
  rows=s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>(a.state==='open'?0:1)-(b.state==='open'?0:1)||(b.updatedAt?.toMillis?.()||0)-(a.updatedAt?.toMillis?.()||0));
  notesReady=true;errorNotes='';if(!c.tutor&&rows.some(a=>a.state==='open'&&!previousOpen.has(a.id)))root.open=true;
  render();listenerStatus();
 },e=>{if(alive(c)){notesReady=false;rows=[];errorNotes='Remarques indisponibles : '+e.message;render();listenerStatus();}});
 stopMap=onSnapshot(mapRef(n),{includeMetadataChanges:true},async s=>{
  if(!alive(c))return;
  if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;
  const data=s.data();if(data?.xml===mapXML&&mapReady&&data.revision===mapRevision)return;
  mapReady=false;controls();const gen=++mapEpoch;errorMap='';
  try{
   if(!data?.xml){targets=[];mapRevision=0;mapXML='';mapReady=false;}
   else{const t=await mapTargets(data.xml);if(!alive(c)||gen!==mapEpoch)return;targets=t.choices;mapRevision=data.revision;mapXML=data.xml;mapReady=Number.isInteger(mapRevision)&&mapRevision>0;}
  }catch(e){if(!alive(c)||gen!==mapEpoch)return;targets=[];errorMap='Repères de carte indisponibles : '+e.message;}
  if(!alive(c)||gen!==mapEpoch)return;
  refreshTargets();render();listenerStatus();
 },e=>{if(alive(c)){mapEpoch++;mapReady=false;targets=[];errorMap='Carte indisponible : '+e.message;refreshTargets();render();listenerStatus();}});
}
function verifyContext(c,snap){
 const cfg=snap.data();
 if(!alive(c)||!c.tutor||cfg?.resetting||cfg?.phase!==8||cfg?.phaseSession!==c.n||cfg?.session!==c.n||cfg?.diagramTurn?.session!==c.n||cfg.teamsLocked!==true)throw Error('La séance ou la connexion a changé.');
}
async function publish(ev){
 ev.preventDefault();if(!ctx?.tutor||busy||!mapReady||!notesReady)return;
 const c=ctx,old=editing,t=old?{id:old.targetId,kind:old.targetKind,label:old.targetLabel}:currentTargets().find(t=>t.id===target.value);
 const text=message.value.trim(),category=kind.value,rev=mapRevision;
 if(!t||!text||text.length>600||!kindLabel[category])return;
 const ref=old?doc(entries(c.n),old.id):doc(entries(c.n));
 busy=true;controls();note('Enregistrement de la remarque…');
 try{
  await runTransaction(db,async tx=>{
   const s=await tx.get(setting);verifyContext(c,s);
   if(old){
    const snap=await tx.get(ref);if(!snap.exists()||snap.data().revision!==old.revision)throw Error('Cette remarque a changé. Annulez la modification et réessayez.');
    tx.update(ref,{text,kind:category,revision:old.revision+1,updatedAt:serverTimestamp()});
   }else{
    const snap=await tx.get(mapRef(c.n));if(!snap.exists()||snap.data().revision<rev)throw Error('La carte a changé.');
    tx.set(ref,{session:c.n,targetId:t.id,targetKind:t.kind,targetLabel:t.label,text,kind:category,state:'open',mapRevision:rev,revision:1,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   }
  });
  if(alive(c)){resetForm();note('Remarque enregistrée.');}
 }catch(e){if(alive(c))note('Échec : '+e.message);}
 finally{if(alive(c)){busy=false;controls();}}
}
async function mutate(a,state){
 if(!ctx?.tutor||busy||!notesReady)return;
 const c=ctx,ref=doc(entries(c.n),a.id);busy=true;controls();note('Mise à jour…');
 try{
  await runTransaction(db,async tx=>{
   const s=await tx.get(setting);verifyContext(c,s);
   const snap=await tx.get(ref);if(!snap.exists()||snap.data().revision!==a.revision)throw Error('Cette remarque a changé. Réessayez.');
   if(state==='delete')tx.delete(ref);
   else tx.update(ref,{state,revision:a.revision+1,updatedAt:serverTimestamp()});
  });
  if(alive(c)){if(editing?.id===a.id)resetForm();note(state==='delete'?'Remarque supprimée.':'Remarque mise à jour.');}
 }catch(e){if(alive(c))note('Échec : '+e.message);}
 finally{if(alive(c)){busy=false;controls();}}
}
if(root){resolved.onchange=render;if(form){form.onsubmit=publish;cancel.onclick=resetForm;message.oninput=controls;target.onchange=controls;}}
