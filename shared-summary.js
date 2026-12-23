import {makeReviewBadge} from './question-review.js?v=3521';
import {questionFields,panelQuestions} from './workbook-questions.js?v=350';
import {locked,panel,label,ids} from './assignments.js?v=66bis-revised2';
import {sessions} from './session-map.js?v=65bis';
import {auth,db,$} from './common.js';
import {doc,onSnapshot,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {showRich} from './rich-editor.js?v=57quater';
let mathLoader, config, user, isTutor, key='', stops=[], generation=0, selected=0, selectedTeam=null;
const root=$('summarySetup'), grid=$('summaryGrid'), status=$('summaryStatus'), heading=$('summaryTitle');
function loadMath(){if(window.katex)return Promise.resolve(window.katex);if(!mathLoader)mathLoader=new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href='https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.css';document.head.append(css);const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/katex.min.js';script.onload=()=>window.katex?resolve(window.katex):reject(Error('KaTeX indisponible'));script.onerror=reject;document.head.append(script);});return mathLoader;}
async function renderMath(el,valid){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode())nodes.push(w.currentNode);if(!nodes.some(n=>/\\\([\s\S]*?\\\)/.test(n.data)))return;try{const k=await loadMath();if(!valid())return;for(const n of nodes){const f=document.createDocumentFragment();for(const part of n.data.split(/(\\\([\s\S]*?\\\))/g)){if(part.startsWith('\\(')&&part.endsWith('\\)')){const span=document.createElement('span');span.className='summaryMath';try{k.render(part.slice(2,-2),span,{throwOnError:true,trust:false,maxExpand:100,maxSize:10});}catch{span.textContent=part;}f.append(span);}else f.append(document.createTextNode(part));}n.replaceWith(f);}}catch{ /* Keep readable source if math library unavailable. */ }}
function element(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function download(content,type,name){const url=URL.createObjectURL(new Blob([content],{type}));const a=element('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function exportMath(el){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode())nodes.push(w.currentNode);let failures=0;for(const n of nodes){const parts=n.data.split(/(\\\([\s\S]*?\\\))/g);if(parts.length===1)continue;const frag=document.createDocumentFragment();for(const part of parts){if(part.startsWith('\\(')&&part.endsWith('\\)')){const span=element('span');try{const k=await loadMath();k.render(part.slice(2,-2),span,{output:'mathml',throwOnError:true,trust:false,maxExpand:100,maxSize:10});}catch{span.textContent=part;failures++;}frag.append(span);}else frag.append(document.createTextNode(part));}n.replaceWith(frag);}return failures;}
async function makeHtml(data){const d=document.implementation.createHTMLDocument('Les origines cosmiques du vivant');d.documentElement.lang='fr';const meta=d.createElement('meta');meta.setAttribute('charset','utf-8');d.head.prepend(meta);const style=d.createElement('style');style.textContent=`@page{size:A4;margin:18mm}body{font:16px/1.55 Arial,sans-serif;color:#17263a;max-width:850px;margin:32px auto;padding:0 20px}h1{font-size:28px}h2{border-bottom:2px solid #987740;padding-bottom:6px}h3{color:#253d57}h4{margin-bottom:6px}h2,h3,h4{break-after:avoid}article{margin-bottom:24px} .answer{white-space:pre-wrap;overflow-wrap:anywhere} .empty{color:#666;font-style:italic} math{font-size:1.1em} @media print{body{margin:0;padding:0;max-width:none}section+section{break-before:page}}`;d.head.append(style);d.body.append(element('h1','Les origines cosmiques du vivant'),element('p','ECO5063 — Contributions collectives'),element('p','Export : '+new Date(data.exportedAt).toLocaleString('fr-CA')+' · Réponses enregistrées uniquement.'));let failures=0;for(const s of data.sessions){const section=element('section');section.append(element('h2','Séance '+s.session));for(const p of s.panels){const article=element('article');article.append(element('h3',p.title+' · Équipe '+p.team));for(const [field,label] of Object.entries(questionFields(s.session,p.panel))){article.append(element('h4',label));const answer=element('div');answer.className='answer';const value=p.responses[field];if(value){showRich(answer,value);failures+=await exportMath(answer);}else{answer.classList.add('empty');answer.textContent='Aucune réponse enregistrée.';}article.append(answer);}section.append(article);}d.body.append(section);}if(failures)d.body.append(element('p','Certaines équations sont conservées sous leur forme LaTeX originale.'));return {html:'<!doctype html>\n'+d.documentElement.outerHTML,failures};}

function phaseAllowsSummary(c){return !!c && !c.resetting && Number(c.phaseSession)===Number(c.session) && Number(c.phase)>=7;}
function available(c,n){return phaseAllowsSummary(c)&&locked(c,n)&&n===Number(c.session);}
const traceToggle=$('summaryTraceToggle');
let traceEnabled=false,tutorGroups=[],tutorCells=[],roster=[],rosterSignature='',rosterReady=false,rosterError=false,contributionPalette=null;
function updateToggle(){
 if(!traceToggle)return;
 traceToggle.hidden=!isTutor||!selected;
 traceToggle.textContent=traceEnabled?'Synthèse ordinaire':'Contributions individuelles';
 traceToggle.setAttribute('aria-pressed',String(traceEnabled));
}
function stop(){
 generation++;stops.forEach(f=>f());stops=[];grid.replaceChildren();key='';
 tutorGroups=[];tutorCells=[];roster=[];rosterReady=false;rosterError=false;rosterSignature='';traceEnabled=false;selectedTeam=null;updateToggle();
}
function paintRoster(){
 const signature=JSON.stringify([rosterReady,rosterError,isTutor,traceEnabled,!!contributionPalette,roster.map(m=>[m.uid,m.team,m.name])]);
 if(signature===rosterSignature)return;rosterSignature=signature;
 for(const g of tutorGroups){
  const members=roster.filter(m=>String(m.team)===g.team);
  const uids=members.map(m=>m.uid).sort(),names=[...members].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'fr-CA',{numeric:true}));
  g.names.replaceChildren();
  if(!rosterReady){g.names.textContent=rosterError?'Noms des membres indisponibles.':'Chargement des membres…';continue;}
  if(!names.length){g.names.textContent='Aucun membre assigné.';continue;}
  for(const [i,m] of names.entries()){
   if(i)g.names.append(document.createTextNode(' · '));
   const name=element('span',m.name||'Étudiant');
   if(isTutor&&traceEnabled&&contributionPalette)name.style.color=contributionPalette[Math.max(0,uids.indexOf(m.uid))%contributionPalette.length];
   g.names.append(name);
  }
 }
}
function paintTrace(r){
 if(!r.trace)return;
 const show=isTutor&&traceEnabled&&!r.cell.hidden&&!r.group.hidden&&!!r.latest;
 r.trace.hidden=!show;r.content.hidden=show;
 if(!show){
  if(r.traceSeq!==null){r.ticket++;r.traceSeq=null;r.trace.replaceChildren();}
  return;
 }
 if(r.traceSeq===r.seq)return;
 r.traceSeq=r.seq;const ticket=++r.ticket,current=r.seq,latest=r.latest;
 const valid=()=>r.valid()&&isTutor&&traceEnabled&&r.seq===current&&r.ticket===ticket&&!r.cell.hidden&&!r.group.hidden&&!r.trace.hidden;
 if(!latest.text&&!latest.revision){r.trace.textContent='Aucune réponse enregistrée.';return;}
 r.trace.textContent='Chargement des contributions…';
 (async()=>{try{
  const m=await import('./contributions.js?v=342333');
  if(!valid())return;
  contributionPalette=m.contributionPalette;paintRoster();
  await m.inspect(r.team,r.session,r.field,latest.text||'',latest.revision||0,r.trace,valid,false,false);
  if(valid()&&!latest.text&&r.trace.firstElementChild&&!r.trace.firstElementChild.textContent)r.trace.firstElementChild.textContent='Aucune réponse enregistrée.';
 }catch(e){if(valid())r.trace.textContent='Historique indisponible : '+e.message;}})();
}
function watchCell(team,field,content,valid,session,r=null){
 let seq=0;
 stops.push(onSnapshot(doc(db,'teams',team,'workbooks','s'+session,'shared',field),{includeMetadataChanges:true},s=>{
  if(!valid()||s.metadata.fromCache||s.metadata.hasPendingWrites)return;
  const latest=s.data()||{};
  if(r&&r.latest&&r.latest.text===latest.text&&r.latest.revision===latest.revision)return;
  const current=++seq;
  if(r){r.seq=current;r.latest=latest;}
  const text=latest.text;
  if(!text)content.textContent='Aucune réponse enregistrée.';
  else{showRich(content,text);renderMath(content,()=>valid()&&seq===current);}
  if(r)paintTrace(r);
 },e=>{
  if(valid()){
   seq++;content.textContent='Lecture indisponible : '+e.code;
   if(r){r.seq=seq;r.latest=null;paintTrace(r);}
  }
 }));
}
function buildColumns(teams,c,session,valid){
 grid.dataset.panelLayout='true';
 for(const [index,team] of teams.entries()){
  const group=element('div');group.className='summaryTeam';group.dataset.summaryTeam=team;
  const head=element('div');head.className='summaryTeamHeader';head.style.gridRow='1';head.style.gridColumn=String(index+1);
  head.append(element('h3',label(c,team,session,sessions)+' · Équipe '+team));
  const names=element('div');names.className='summaryRoster';head.append(names);group.append(head);
  const g={team,group,head,names,column:index+1};tutorGroups.push(g);grid.append(group);
  for(const [i,[field,title]] of Object.entries(questionFields(session,panel(c,team,session))).entries()){
   const cell=element('article');cell.className='summaryCell';cell.dataset.field=field;cell.dataset.summaryTeam=team;
   cell.style.gridColumn=String(index+1);cell.style.gridRow=String(i+2);
   const h=element('h4',title),answer=element('div');h.append(makeReviewBadge(session,team,field));answer.className='summaryAnswer';
   const content=element('div','Chargement…');content.className='summaryText';
   const trace=isTutor?element('div'):null;
   answer.append(content);if(trace){trace.className='summaryTrace';trace.hidden=true;answer.append(trace);}cell.append(h,answer);group.append(cell);
   const r={team,session,field,cell,group,content,trace,valid,seq:0,ticket:0,traceSeq:null,latest:null,row:i+2,column:index+1};
   tutorCells.push(r);watchCell(team,field,content,valid,session,r);
  }
 }
 paintRoster();
}
// A dedicated read-only projection contains names and team numbers, not member records.
function watchStudentRoster(valid){
 const unavailable=()=>{if(valid()){roster=[];rosterReady=false;rosterError=true;paintRoster();}};
 stops.push(onSnapshot(doc(db,'summaryRoster','current'),{includeMetadataChanges:true},s=>{
  if(!valid()||s.metadata.fromCache||s.metadata.hasPendingWrites)return;
  const names=s.data()?.names;
  if(!names||!ids.every(t=>Array.isArray(names[t])&&names[t].every(n=>typeof n==='string'))){unavailable();return;}
  roster=ids.flatMap(team=>names[team].map(name=>({team,name})));
  rosterReady=true;rosterError=false;paintRoster();
 },unavailable));
}
export function syncSummary(uid,c,tutor=false,members=[]){
 user=uid;config=c;isTutor=tutor;
 const active=Number(c?.session),visible=!!uid&&[1,2,3].includes(active)&&available(c,active);
 root.hidden=!visible;
 if(!visible){
  selected=0;delete grid.dataset.panelLayout;
  if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
  stop();return;
 }
 selected=active;
 const next=uid+'/'+(tutor?'t':'s')+'/'+selected+'/'+ids.map(t=>panel(c,t,selected)).join(',');
 if(next===key){if(tutor){roster=Array.isArray(members)?members:[];rosterReady=true;}paintRoster();return;}
 stop();key=next;if(tutor){roster=Array.isArray(members)?members:[];rosterReady=true;}heading.textContent='Synthèse collective';updateToggle();
 const token=generation,valid=()=>token===generation&&auth.currentUser?.uid===uid;
 status.textContent='Réponses enregistrées — actualisation automatique.';
 const teams=[...ids].sort((a,b)=>panel(c,a,selected)-panel(c,b,selected));
 buildColumns(teams,c,selected,valid);if(!tutor)watchStudentRoster(valid);
 applyFilter();
}
function applyFilter(){
 const focused=isTutor?selectedTeam:null;
 for(const g of tutorGroups)g.group.hidden=!!(focused&&g.team!==focused);
 for(const r of tutorCells){r.cell.hidden=r.group.hidden;paintTrace(r);}
}
// The same question buttons navigate both sides in guided mode.
export function focusSummaryQuestion(id){
 if(!isTutor||!selectedTeam||$('discussionWorkspace')?.dataset.mode!=='guided')return;
 const cell=tutorCells.find(r=>r.team===selectedTeam&&r.field===String(id).toLowerCase())?.cell;
 if(!cell||cell.hidden)return;
 const y=grid.scrollTop+cell.getBoundingClientRect().top-grid.getBoundingClientRect().top-6;
 grid.scrollTo({top:Math.max(0,y),behavior:'auto'});
}
export function setSummaryTeam(team){
 const next=isTutor&&ids.includes(team)&&selected&&available(config,selected)?team:null;
 if(next!==selectedTeam){selectedTeam=next;applyFilter();}
 if(selected&&isTutor)heading.textContent=next?'Réponses étudiantes — Équipe '+next+' · Panneau '+panel(config,next,selected):'Synthèse collective';
}
if(traceToggle)traceToggle.onclick=()=>{
 if(!isTutor||!selected||!available(config,selected)||auth.currentUser?.uid!==user)return;
 traceEnabled=!traceEnabled;updateToggle();paintRoster();applyFilter();
};
if($('summaryFull'))$('summaryFull').onclick=async()=>{try{if(document.fullscreenElement===root)await document.exitFullscreen();else await root.requestFullscreen();}catch(e){status.textContent=e.message;}};
async function exportResponses(format){const uid=user,c=config,n=Number(c?.session);if(!uid||!c||c.resetting||(!(isTutor&&format!=='pdf')&&!available(c,n)))return;const popup=format==='pdf'?window.open('','_blank'):null;if(format==='pdf'&&!popup){status.textContent='Autorisez les fenêtres contextuelles pour imprimer.';return;}if(popup){popup.opener=null;popup.document.body.textContent='Préparation de la synthèse…';}try{const fresh=(await getDocFromServer(doc(db,'settings','current'))).data();if(format==='pdf'&&!available(fresh,n))throw Error('La séance ou la phase active a changé.');const numbers=format!=='pdf'&&isTutor&&$('exportScope')?.value==='all'?[1,2,3]:[n];const data={schema:'ECO5063-collective-export-2',exportedAt:new Date().toISOString(),sessions:await Promise.all(numbers.map(async session=>({session,panels:await Promise.all([...ids].sort((a,b)=>(panel(fresh,a,session)||0)-(panel(fresh,b,session)||0)).map(async team=>({team,panel:panel(fresh,team,session),title:label(fresh,team,session,sessions),questions:panelQuestions(session,panel(fresh,team,session)),responses:Object.fromEntries(await Promise.all(Object.keys(questionFields(session,panel(fresh,team,session))).map(async field=>[field,(await getDocFromServer(doc(db,'teams',team,'workbooks','s'+session,'shared',field))).data()?.text||''])))})))})))};if(auth.currentUser?.uid!==uid)throw Error('Connexion modifiée');if(format==='pdf'&&!available(config,n))throw Error('La séance ou la phase active a changé.');const name='ECO5063_Seance'+n+'_Synthese_collective';if(format==='json')download(JSON.stringify(data,null,2),'application/json',name+'.json');else{const result=await makeHtml(data);if(format==='html')download(result.html,'text/html;charset=utf-8',name+'.html');else{popup.document.open();popup.document.write(result.html);popup.document.close();popup.document.title=name;const b=popup.document.createElement('button');b.textContent='Imprimer / Enregistrer en PDF';b.onclick=()=>popup.print();popup.document.body.prepend(b);const style=popup.document.createElement('style');style.textContent='@media print{button{display:none}}';popup.document.head.append(style);popup.focus();popup.print();}}status.textContent='Export préparé — réponses enregistrées.';}catch(e){if(popup)popup.close();status.textContent='Export interrompu : '+e.message;}}
if($('summaryPdf'))$('summaryPdf').onclick=()=>exportResponses('pdf');if($('exportHtml'))$('exportHtml').onclick=()=>exportResponses('html');if($('exportJson'))$('exportJson').onclick=()=>exportResponses('json');

// Confidential tutor-only export; ordinary exports remain unchanged.
async function exportContributions(){
 const uid=user,n=Number(config?.session),button=$('summaryContributionsPdf');
 if(!isTutor||!uid||!available(config,n))return;
 const popup=window.open('','_blank');if(!popup){status.textContent='Autorisez les fenêtres contextuelles pour imprimer.';return;}
 popup.opener=null;popup.document.body.textContent='Préparation du document confidentiel…';button.disabled=true;
 const valid=()=>isTutor&&auth.currentUser?.uid===uid&&user===uid&&available(config,n)&&!popup.closed;
 try{
  const fresh=(await getDocFromServer(doc(db,'settings','current'))).data();
  if(!valid()||!available(fresh,n))throw Error('Séance modifiée');
  const {inspect}=await import('./contributions.js?v=3418');
  const d=popup.document;d.title='ECO5063_Seance'+n+'_Contributions_confidentielles';d.documentElement.lang='fr';
  const body=element('main');body.append(element('h1','ECO5063 — Séance '+n),element('h2','Document confidentiel — réservé au tuteur'),element('p','Export : '+new Date().toLocaleString('fr-CA',{timeZone:'America/Toronto'})+' (heure du Québec)'),element('p','Attribution reconstruite à partir des sauvegardes. Les passages sans attribution connue restent neutres. Les heures correspondent aux sauvegardes, non aux frappes.'));
  for(const team of [...ids].sort((a,b)=>panel(fresh,a,n)-panel(fresh,b,n))){
   const section=element('section');section.append(element('h2',label(fresh,team,n,sessions)+' · Équipe '+team));
   for(const [field,title] of Object.entries(questionFields(n,panel(fresh,team,n)))){
    const value=(await getDocFromServer(doc(db,'teams',team,'workbooks','s'+n,'shared',field))).data()||{};
    if(!valid())throw Error('Connexion ou séance modifiée');
    section.append(element('h3',title));const host=element('div');host.className='trace';
    await inspect(team,n,field,value.text||'',value.revision||0,host,valid,true);
    if(!valid())throw Error('Connexion ou séance modifiée');
    // Hover metadata is not printed: attach a visible author key to each attributed span.
    for(const span of host.querySelectorAll('span[title]')){if(span.title==='Attribution inconnue')continue;const mark=element('sup',' ['+span.title.split(' — ')[0]+']');mark.style.color=span.style.color;span.after(mark);}
    section.append(host);
   }body.append(section);
  }
  if(!valid())throw Error('Connexion ou séance modifiée');
  const style=d.createElement('style');style.textContent='@page{size:A4;margin:18mm}body{font:14px/1.5 Arial,sans-serif;color:#17263a;max-width:850px;margin:24px auto;padding:0 18px}h1,h2,h3,summary{break-after:avoid}section+section{break-before:page}.trace{overflow-wrap:anywhere}details{margin:12px 0 24px}summary{font-weight:bold}sup{font-size:9px}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}@media print{button{display:none}body{margin:0;padding:0;max-width:none}}';d.head.append(style);
  const print=element('button','Imprimer / Enregistrer en PDF');print.onclick=()=>popup.print();d.body.replaceChildren(print,body);popup.focus();popup.print();status.textContent='Export confidentiel préparé.';
 }catch(e){popup.close();status.textContent='Export confidentiel interrompu : '+e.message;}finally{button.disabled=false;}
}
if($('summaryContributionsPdf'))$('summaryContributionsPdf').onclick=exportContributions;
