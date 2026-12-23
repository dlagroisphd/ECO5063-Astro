import {effectiveReview,reviewLabels,reviewChanged} from './question-review-state.js?v=351';
import {questionFields,panelQuestions,sessionQuestions,legacyFields} from './workbook-questions.js?v=350';
import {pngFromDrawio} from './diagram-pdf-render.js?v=34233';
import {compositeMap,sameMarkup} from './diagram-overlay.js?v=3424';
import {requireCleanMap} from './diagram-pdf-validation.js?v=342331';
// End-of-session export: all reads come from Firebase server, no write and no guide payload exported.
import {auth,db,$} from './common.js';
import {locked,ids,label,panel} from './assignments.js?v=66bis-revised2';
import {sessions} from './session-map.js?v=65bis';
import {doc,getDocFromServer,collection,getDocsFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {inspect,plain} from './contributions.js?v=3418';
import {makeZip,textPdf,mapPdf} from './archive-formats.js?v=3421';
import {flushTutorNotes,notesHaveDraft} from './tutor-notes.js?v=342337';
import {diagramHasDraft} from './diagram-admin.js?v=34243';
import {readHelpJournal,formatHelpEntry} from './help-journal.js?v=34211';
const root=$('sessionArchiveSetup'),button=$('sessionArchiveDownload'),message=$('sessionArchiveStatus');
let ctx=null,busy=false,epoch=0;
const eligible=c=>locked(c)&&c.phase===9&&c.phaseSession===c.session;
const status=s=>{message.textContent=s;message.hidden=!s;};
const get=async(...parts)=>(await getDocFromServer(doc(db,...parts))).data()||null;
export function syncSessionArchive(uid,c){
 const key=uid&&eligible(c)?uid+'/'+c.session:'';
 if(key!==(ctx?.key||'')){epoch++;ctx=key?{uid,n:c.session,key}:null;status('');}
 root.hidden=!ctx;button.disabled=!ctx||busy;
 if(ctx)$('sessionArchiveHint').textContent='Séance '+ctx.n+' · archive confidentielle réservée au tuteur. Les documents enregistrés sont exportés.';
}
function addText(blocks,text,heading=false,color){blocks.push({text,heading,color});}
const flatten=blocks=>blocks.map(b=>b.text).join('\n\n')+'\n';
const keyConfig=c=>JSON.stringify([c.session,c.phase,c.phaseSession,c.resetting||false,c.teamsLocked,c.panelAssignments]);
function progressReport(guide,old,panels,reviews){
 const records=panels.flatMap(p=>p.questions.map(q=>{
  const answer=p.responses[q.field],mark=reviews[q.field],source={text:answer?.raw,revision:answer?.revision};
  const status=effectiveReview(mark,source,p.team);
  return {status,line:'Panneau '+p.panel+' · Équipe '+p.team+' · '+q.id+' — '+reviewLabels[status]+(reviewChanged(mark,source,p.team)?' (réponse modifiée depuis validation)':'')+' — '+q.text};
 }));
 const legacy=old&&Array.isArray(old.checked)&&old.checked.length?'\nAncien suivi privé (coches V3.5.0, non converties en validations) : '+old.checked.join(', ')+'\n':'';
 return (guide?'Révision du guide : '+guide.revision+'\n':'')+records.filter(r=>r.status!=='none').length+' / '+records.length+' réponses abordées · '+records.filter(r=>r.status==='valid').length+' validées.\n'+legacy+'\n'+records.map(r=>r.line).join('\n');
}
async function getReviews(n){
 return Object.fromEntries(await Promise.all(sessionQuestions(n).map(async q=>[q.field,await get('questionReviews','s'+n,'entries',q.field)])));
}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
button.onclick=async()=>{
 if(!ctx||busy)return;
 const start=ctx,gen=epoch,n=start.n,uid=start.uid;
 const valid=()=>ctx===start&&gen===epoch&&auth.currentUser?.uid===uid&&!$('dashboard').hidden;
 const check=()=>{if(!valid())throw Error('La séance ou la connexion a changé.');};
 busy=true;button.disabled=true;status('Vérification des sauvegardes…');
 const files=[],warnings=[],stamp=new Date();
 const add=(name,data)=>files.push({name,data});
 const addPdf=async(name,head,blocks)=>{check();const pdf=await textPdf(head,'ECO5063 · Séance '+n+' · '+stamp.toLocaleDateString('fr-CA'),blocks,valid);add(name,new Uint8Array(await pdf.arrayBuffer()));};
 try{
  if(!await flushTutorNotes())throw Error('Des notes ne sont pas sauvegardées. Vérifiez le carnet.');
  if(diagramHasDraft())throw Error('Un brouillon Draw.io subsiste. Conservez-le et validez les sauvegardes avant l’archivage.');
  const c=await get('settings','current');check();if(!eligible(c)||c.session!==n)throw Error('La séance doit être terminée.');
  const ordinary=[],confidential=[],history=[];
  addText(confidential,'Confidentiel — réservé au tuteur. Attribution estimée d’après les sauvegardes, pas les frappes. Les passages sans attribution connue sont signalés.');
  const panels=[],legacyArchive=[],names=[...ids].sort((a,b)=>panel(c,a,n)-panel(c,b,n));
  for(const t of names){
   check();const heading=label(c,t,n,sessions)+' · Équipe '+t;
   addText(ordinary,heading,true);addText(confidential,heading,true);const responses={};
   for(const [f,title] of Object.entries(questionFields(n,panel(c,t,n)))){
    status('Lecture des contributions : équipe '+t+'…');
    const d=await get('teams',t,'workbooks','s'+n,'shared',f);check();
    const text=plain(d?.text||'');responses[f]={text,raw:d?.text||'',revision:d?.revision||0};
    addText(ordinary,title,true);addText(ordinary,text||'Aucune réponse enregistrée.');
    addText(confidential,title,true);
    if(!text)addText(confidential,'Aucune réponse enregistrée.');
    if(text||d?.revision){
     const host=document.createElement('div');
     await inspect(t,n,f,d?.text||'',d?.revision||0,host,valid,true);check();
     const view=host.firstElementChild;
     if(!view)throw Error('Attribution non reconstruite.');
     for(const span of view.querySelectorAll('span'))addText(confidential,span.textContent+' ['+span.title+']',false,span.style.color||'#172233');
     const details=host.querySelector('details');if(details)history.push(heading+' — '+title+'\n'+[...details.children].map(row=>[...row.children].map(n=>n.textContent).join('\n')||row.textContent).join('\n\n'));
    }
   }
   // Preserve archived generic fields and any orphaned question fields
   // separately; do not misrepresent them as an answer to a specific Q.
   const assigned=panel(c,t,n),legacyResponses={},unassignedResponses={};
   const archivedFields={...legacyFields,...Object.fromEntries(sessionQuestions(n).filter(q=>q.panel!==assigned).map(q=>[q.field,q.label]))};
   for(const [f,title] of Object.entries(archivedFields)){
    const old=await get('teams',t,'workbooks','s'+n,'shared',f);check();
    if(!old)continue;
    (Object.hasOwn(legacyFields,f)?legacyResponses:unassignedResponses)[f]={raw:old.text||'',revision:old.revision||0};
    legacyArchive.push('Équipe '+t+' — '+title+'\n'+plain(old.text||''));
    if(old.revision||old.text){
     const host=document.createElement('div');await inspect(t,n,f,old.text||'',old.revision||0,host,valid,true);check();
     const details=host.querySelector('details');if(details)history.push('Ancien champ — Équipe '+t+' — '+title+'\n'+[...details.children].map(row=>[...row.children].map(el=>el.textContent).join('\n')||row.textContent).join('\n\n'));
    }
   }
   panels.push({team:t,panel:assigned,title:heading,questions:panelQuestions(n,assigned),responses,legacyResponses,unassignedResponses});
  }
  status('Préparation des PDF de synthèse…');
  await addPdf('01_Synthese_collective.pdf','Synthèse collective',ordinary);
  await addPdf('02_Contributions_confidentielles.pdf','Contributions individuelles',confidential);
  add('01_Synthese_collective.txt',flatten(ordinary));add('02_Contributions_confidentielles.txt',flatten(confidential));add('02_Historique_sauvegardes_confidentiel.txt',history.join('\n\n'));
  add('01_Reponses_source.json',JSON.stringify({schema:'ECO5063-collective-export-2',session:n,exportedAt:stamp.toISOString(),panels},null,2));
  if(legacyArchive.length)add('Anciennes_reponses_confidentielles.txt',legacyArchive.join('\n\n'));
  const [notes,guide,progress,map,journal,reviews]=await Promise.all([get('tutorNotes','s'+n),get('tutorGuides','s'+n),get('tutorProgress','s'+n),get('conceptMaps','s'+n),readHelpJournal(n),getReviews(n)]);check();
  const summary=progressReport(guide,progress,panels,reviews);
  add('04_Questions_abordees.txt',summary);await addPdf('04_Questions_abordees.pdf','Questions abordées',[{text:summary}]);
  const noteBlocks=[];for(const [k,title] of Object.entries({general:'Notes générales',team1:'Équipe 1',team2:'Équipe 2',team3:'Équipe 3'})){addText(noteBlocks,title,true);addText(noteBlocks,notes?.[k]||'Aucune note.');}
  addText(noteBlocks,'Journal des demandes d’assistance',true);addText(noteBlocks,journal.length?journal.map(formatHelpEntry).join('\n'):'Aucune demande enregistrée.');
  add('05_Notes_pedagogiques_privees.txt',flatten(noteBlocks));await addPdf('05_Notes_pedagogiques_privees.pdf','Carnet pédagogique',noteBlocks);
  try{
   const snapshot=await getDocsFromServer(collection(db,'conceptMapAnnotations','s'+n,'entries'));check();
   const remarks=snapshot.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>(a.createdAt?.toMillis?.()||0)-(b.createdAt?.toMillis?.()||0));
   const labels={correct:'À corriger',clarify:'À préciser'};
   add('03_Remarques_du_tuteur.txt',remarks.length?remarks.map(a=>[
    (a.state==='resolved'?'Résolue':'À traiter')+' — '+labels[a.kind]+' — '+a.targetLabel+' (rév. carte '+a.mapRevision+')',
    a.updatedAt?.toDate?.().toLocaleString('fr-CA',{timeZone:'America/Toronto'})||'',a.text
   ].join('\n')).join('\n\n'):'Aucune remarque enregistrée.');
  }catch(e){check();warnings.push('Remarques de la carte non archivées : '+e.message);}
  if(map?.xml){
   const xml=await compositeMap(map);check();
   add('03_Carte_conceptuelle.drawio',xml);
   try{status('Conversion de la carte cumulative en PDF…');const png=await pngFromDrawio(await requireCleanMap(xml),valid);check();const pdf=await mapPdf(png);add('03_Carte_conceptuelle.pdf',new Uint8Array(await pdf.arrayBuffer()));}
   catch(e){check();warnings.push('PDF de la carte indisponible : '+e.message+' Le fichier Draw.io enregistré est inclus.');}
  }else warnings.push('Aucune carte conceptuelle enregistrée pour cette séance : fichiers carte absents.');
  const [after,afterNotes,afterMap,afterGuide,afterProgress,afterReviews]=await Promise.all([get('settings','current'),get('tutorNotes','s'+n),get('conceptMaps','s'+n),get('tutorGuides','s'+n),get('tutorProgress','s'+n),getReviews(n)]);check();
  if(notesHaveDraft()||!eligible(after)||keyConfig(c)!==keyConfig(after)||(notes?.revision||0)!==(afterNotes?.revision||0)||(map?.revision||0)!==(afterMap?.revision||0)||!sameMarkup(map,afterMap)||(guide?.revision||0)!==(afterGuide?.revision||0)||JSON.stringify(progress)!==JSON.stringify(afterProgress)||JSON.stringify(reviews)!==JSON.stringify(afterReviews))throw Error('Les données ont changé pendant l’export. Réessayez.');
  add('LISEZ-MOI.txt',['ECO5063 — Astrophysique','Archive CONFIDENTIELLE du tuteur, séance '+n,stamp.toISOString(),'Réponses enregistrées sur Firebase ; PDF de synthèse en pages image, texte et données source également fournis. Les équations conservent leur notation source. Le brouillon Draw.io conserve les repères du tuteur ; le PDF de la carte est inclus seulement si aucun repère du tuteur ne subsiste. La carte correspond à la révision '+(map?.revision||'absente')+'.','Les solutions du guide ne sont pas incluses. L’archive contient les statuts de validation ainsi que l’ancien suivi privé, s’il existe. Ne pas communiquer cette archive aux étudiants.',...warnings].join('\n\n'));
  check();download(makeZip(files,stamp),'ECO5063_Seance'+n+'_Archive_confidentielle_'+stamp.toISOString().slice(0,10)+'.zip');
  status(warnings.length?'Archive préparée avec réserve : '+warnings.join(' '):'Archive préparée — '+files.length+' fichiers. Vérifiez le téléchargement.');
 }catch(e){if(valid())status('Archivage interrompu : '+(e.message||e));}
 finally{busy=false;button.disabled=!ctx;}
};
