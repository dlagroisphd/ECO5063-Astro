import {allWorkbookFields,sessionQuestions,panelQuestions,legacyFields} from './workbook-questions.js?v=350';
// Tutor-only archive of the saved collective answers for all three sessions.
// It deliberately does not export private guides, names, or contribution history.
import {auth,db,$} from './common.js';
import {panel,label,ids} from './assignments.js?v=66bis-revised2';
import {sessions} from './session-map.js?v=65bis';
import {doc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const button=$('maintenanceJson'),status=$('maintenanceExportStatus');
const settingsRef=doc(db,'settings','current');
let busy=false;
function message(text){status.textContent=text;status.hidden=!text;}
function valid(uid){return !!uid&&auth.currentUser?.uid===uid&&!$('dashboard').hidden;}
function assertReady(c){if(!c||c.resetting)throw Error('Paramètres indisponibles ou réinitialisation en cours.');}
function settingsKey(c){return JSON.stringify([c.session,c.phase,c.phaseSession,c.teamsLocked,c.panelAssignments]);}
function downloadJson(data){
 const name='ECO5063_Seances1-3_Reponses_collectives_'+data.exportedAt.replace(/[:.]/g,'-')+'.json';
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
button.onclick=async()=>{
 const uid=auth.currentUser?.uid;
 if(busy||!valid(uid))return;
 busy=true;button.disabled=true;message('Préparation de l’archive des trois séances…');
 try{
  const before=(await getDocFromServer(settingsRef)).data();assertReady(before);
  if(!valid(uid))throw Error('Connexion modifiée.');
  const exported=[];
  for(const session of [1,2,3]){
   const panels=[];
   for(const team of [...ids].sort((a,b)=>(panel(before,a,session)||0)-(panel(before,b,session)||0))){
    if(!valid(uid))throw Error('Connexion modifiée.');
    const saved=Object.fromEntries(await Promise.all(allWorkbookFields(session).map(async field=>{
     const answer=await getDocFromServer(doc(db,'teams',team,'workbooks','s'+session,'shared',field));
     return [field,answer.exists()?answer.data():null];
    })));
    const assigned=panel(before,team,session),questions=panelQuestions(session,assigned);
    const responses=Object.fromEntries(questions.map(q=>[q.field,saved[q.field]?.text||'']));
    const legacyResponses=Object.fromEntries(Object.keys(legacyFields).filter(f=>saved[f]).map(f=>[f,saved[f]]));
    const unassignedResponses=Object.fromEntries(sessionQuestions(session).filter(q=>q.panel!==assigned&&saved[q.field]).map(q=>[q.field,saved[q.field]]));
    panels.push({team,panel:assigned,title:label(before,team,session,sessions),questions,responses,legacyResponses,unassignedResponses});
   }
   exported.push({session,panels});
  }
  const after=(await getDocFromServer(settingsRef)).data();assertReady(after);
  if(!valid(uid))throw Error('Connexion modifiée.');
  if(settingsKey(before)!==settingsKey(after))throw Error('La configuration a changé pendant l’export. Réessayer.');
  downloadJson({schema:'ECO5063-collective-export-2',exportedAt:new Date().toISOString(),sessions:exported});
  message('Fichier JSON préparé — réponses collectives enregistrées des trois séances.');
 }catch(e){message('Export interrompu : '+(e.message||e));}
 finally{busy=false;button.disabled=false;}
};
