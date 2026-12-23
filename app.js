import {syncQuestionReview} from './question-review.js?v=351';
import {syncPublishedMaps} from './published-maps.js?v=34243';
import './student-pilot.js?v=34212';
import {syncAssistance} from './assistance.js?v=34211';
let presenceModule=null, presenceLoading=null, desiredPresence=null;
function syncStudentPresence(uid){
 desiredPresence=uid||null;
 if(!desiredPresence&&!presenceModule)return;
 if(presenceModule){try{presenceModule.syncStudentPresence(desiredPresence);}catch(e){console.warn('Présence portail :',e);}return;}
 if(!presenceLoading)presenceLoading=import('./portal-presence.js?v=34172').then(m=>{presenceModule=m;syncStudentPresence(desiredPresence);}).catch(e=>console.warn('Présence portail indisponible :',e)).finally(()=>{presenceLoading=null;});
}
async function stopStudentPresence(){desiredPresence=null;try{await presenceModule?.stopStudentPresence();}catch(e){console.warn('Présence portail :',e);}}
import {syncSummary} from './shared-summary.js?v=351';
import {syncStudentTurn} from "./diagram-turn.js?v=34243";
import {assignment,validAssignment,locked,panel,label,ids} from './assignments.js?v=66bis-revised2';
import {syncCollaborative,flushCollaborative} from './collaborative.js?v=351';
import {renderPhases,archiveAccess,archiveMessage} from './phases.js?v=342242';
import {syncTeachingDocuments} from './teaching-student.js?v=66quinquies4fix8';
import {auth,db,$,status,fail} from './common.js';
import {signInWithEmailAndPassword,EmailAuthProvider,reauthenticateWithCredential,updatePassword,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {doc,onSnapshot,runTransaction,getDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
let busy=false;
let metadata={}; let loadedResources={};
let stops=[],member=null,config=null,team=null,allowed=false;
function render(){ syncPublishedMaps(allowed&&member?auth.currentUser?.uid:null,config);syncPasswordControls(); syncAssistance(allowed&&member?auth.currentUser?.uid:null,config,member,false); syncStudentPresence(allowed?auth.currentUser?.uid:null); syncQuestionReview(allowed&&member?auth.currentUser?.uid:null,config);syncSummary(allowed&&member?auth.currentUser?.uid:null,config); try{syncStudentTurn(allowed&&member?auth.currentUser?.uid:null,member,config);}catch(e){console.error("Carte conceptuelle :",e);$("studentDiagram").hidden=true;status("Carte conceptuelle indisponible : "+e.message);} syncCollaborative(allowed && member ? auth.currentUser?.uid : null,member,config); renderPhases(config,!!(allowed && member)); syncTeachingDocuments(allowed && member ? auth.currentUser?.uid : null); $('registration').hidden=!allowed||!!member; $('joinForm').querySelector('button').disabled=config?.teamsLocked===true; $('dashboard').hidden=!allowed||!member; $('archives').hidden=!allowed||!member; if(member){$('identityName').textContent=member.name;$('identityCrown').hidden=!(allowed&&config?.teamsLocked===true&&!config?.resetting&&ids.includes(member.team)&&auth.currentUser?.uid&&config?.captains?.[member.team]===auth.currentUser.uid);$('assignment').textContent=!ids.includes(member.team)?"En attente de répartition par le tuteur":`Équipe ${member.team} — ${panel(config,member.team)?"Panneau "+panel(config,member.team):"Panneau en attente d’attribution"}`;$('budget').textContent=`Crédits documentaires : ${team?.credits??'…'}/3`;renderArchives();}}
// Account assistance does not send email or disclose whether a login exists.
const passwordHelp=$('passwordHelp'), passwordHelpStatus=$('passwordHelpStatus');
passwordHelp.onclick=()=>{
 passwordHelpStatus.textContent='Contactez le tuteur. Après vérification de votre identité, il pourra vous communiquer un nouveau mot de passe temporaire. Ne lui communiquez jamais votre mot de passe actuel.';
};
const passwordDialog=$('changePasswordDialog'), passwordForm=$('changePasswordForm');
const passwordOpen=$('changePasswordOpen'), passwordSubmit=$('changePasswordSubmit');
const passwordFeedback=$('changePasswordFeedback'), passwordResult=$('changePasswordResult');
let passwordOwner=null, passwordAttempt=0, passwordBusy=false, passwordResultOwner=null;
const passwordFields=[$('currentPassword'),$('newPassword'),$('confirmPassword')];
const revealFields=[$('password'),...passwordFields];
function setPasswordVisible(field,visible){
 const button=$('toggle-'+field.id);
 field.type=visible?'text':'password';
 button.setAttribute('aria-pressed',String(visible));
 const label=button.getAttribute('aria-label');
 button.title=visible?label.replace(/^Afficher/,'Masquer'):label;
}
function maskAllPasswords(){revealFields.forEach(field=>setPasswordVisible(field,false));}
revealFields.forEach(field=>{
 const button=$('toggle-'+field.id);
 button.onclick=()=>{if(!field.disabled)setPasswordVisible(field,field.type==='password');};
 field.addEventListener('invalid',()=>maskAllPasswords());
});

function clearPasswordFields(){passwordFields.forEach(field=>{field.value='';setPasswordVisible(field,false);});}
function resetPasswordDialog(){
 passwordAttempt++;
 passwordBusy=false;
 passwordSubmit.disabled=false;
 $('changePasswordClose').disabled=false;
 passwordFields.forEach(field=>{field.disabled=false;$('toggle-'+field.id).disabled=false;});
 clearPasswordFields();
 passwordFeedback.textContent='';
 passwordOwner=null;
 if(passwordDialog.open)passwordDialog.close();
}
function syncPasswordControls(){
 const user=auth.currentUser;
 const canChange=!!(allowed&&user?.email&&user.providerData.some(p=>p.providerId==='password'));
 passwordOpen.hidden=!canChange;
 if(passwordDialog.open&&(!canChange||passwordOwner!==user.uid))resetPasswordDialog();
 if(!canChange||passwordResultOwner!==user.uid){passwordResult.textContent='';passwordResultOwner=null;}
}
passwordOpen.onclick=()=>{
 const user=auth.currentUser;
 if(!allowed||!user?.email||passwordOpen.hidden||passwordDialog.open)return;
 resetPasswordDialog();
 passwordResult.textContent='';
 passwordOwner=user.uid;
 $('passwordAccountEmail').textContent=user.email;
 passwordDialog.showModal();
};
$('changePasswordClose').onclick=()=>{if(!passwordBusy)resetPasswordDialog();};
passwordDialog.addEventListener('cancel',e=>{e.preventDefault();if(!passwordBusy)resetPasswordDialog();});
passwordForm.onsubmit=async e=>{
 e.preventDefault();
 if(passwordBusy||!passwordDialog.open)return;
 const user=auth.currentUser;
 if(!allowed||!user?.email||user.uid!==passwordOwner){resetPasswordDialog();return;}
 const [current,next,confirmation]=passwordFields.map(field=>field.value);
 maskAllPasswords();
 passwordFeedback.textContent='';
 if(!current||next.length<12){passwordFeedback.textContent='Choisissez un nouveau mot de passe d’au moins 12 caractères.';return;}
 if(next!==confirmation){passwordFeedback.textContent='Les deux nouveaux mots de passe ne correspondent pas.';return;}
 if(next===current){passwordFeedback.textContent='Le nouveau mot de passe doit être différent du mot de passe actuel.';return;}
 const attempt=++passwordAttempt;
 passwordBusy=true;passwordSubmit.disabled=true;$('changePasswordClose').disabled=true;
 passwordFields.forEach(field=>{field.disabled=true;$('toggle-'+field.id).disabled=true;});
 passwordFeedback.textContent='Modification en cours…';
 const isCurrent=()=>passwordAttempt===attempt&&passwordOwner===user.uid&&auth.currentUser?.uid===user.uid&&allowed&&passwordDialog.open;
 try{
  await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,current));
  if(!isCurrent())return;
  await updatePassword(user,next);
  if(!isCurrent())return;
  resetPasswordDialog();
  passwordResultOwner=user.uid;
  passwordResult.textContent='Mot de passe modifié. Utilisez le nouveau mot de passe à votre prochaine connexion.';
 }catch(error){
  if(!isCurrent())return;
  const messages={
   'auth/invalid-credential':'Mot de passe actuel incorrect.',
   'auth/invalid-login-credentials':'Mot de passe actuel incorrect.',
   'auth/wrong-password':'Mot de passe actuel incorrect.',
   'auth/weak-password':'Le nouveau mot de passe ne satisfait pas les exigences de sécurité.',
   'auth/password-does-not-meet-requirements':'Le nouveau mot de passe ne satisfait pas les exigences de sécurité.',
   'auth/too-many-requests':'Trop de tentatives. Réessayez plus tard.',
   'auth/network-request-failed':'Connexion Internet indisponible. Réessayez.',
   'auth/requires-recent-login':'Reconnectez-vous, puis réessayez.',
   'auth/user-token-expired':'Reconnectez-vous, puis réessayez.'
  };
  passwordFeedback.textContent=messages[error.code]||'Modification impossible. Réessayez ou contactez le tuteur.';
  clearPasswordFields();
 }finally{
  if(passwordAttempt===attempt){passwordBusy=false;passwordSubmit.disabled=false;$('changePasswordClose').disabled=false;passwordFields.forEach(field=>{field.disabled=false;$('toggle-'+field.id).disabled=false;});}
 }
};
$('loginForm').onsubmit=async e=>{e.preventDefault();setPasswordVisible($('password'),false);try{await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value='';passwordHelpStatus.textContent='';status('');}catch(e){
 if(['auth/invalid-credential','auth/invalid-login-credentials','auth/user-not-found','auth/wrong-password','auth/user-disabled','auth/invalid-email'].includes(e.code))status('Connexion impossible. Vérifiez votre courriel et votre mot de passe, ou contactez le tuteur.');
 else fail(e);
}};
$('logout').onclick=async()=>{
 const button=$('logout'),uid=auth.currentUser?.uid;
 if(!uid||button.disabled)return;
 button.disabled=true;$('collaborative').inert=true;
 try{
  if(!await flushCollaborative(uid)){
   if(auth.currentUser?.uid!==uid)return;
   status('Sauvegarde non confirmée. Vérifiez les réponses collectives avant de vous déconnecter.');
   if(!confirm('La sauvegarde de toutes vos modifications n’a pas pu être confirmée. Se déconnecter quand même ? Votre brouillon reste en mémoire de cet onglet, mais pourrait être perdu si vous le fermez ou le rechargez. Annuler permet de rester connecté et de réessayer.'))return;
  }
  if(auth.currentUser?.uid!==uid)return;
  await Promise.race([stopStudentPresence(),new Promise(r=>setTimeout(r,1200))]);
  if(auth.currentUser?.uid===uid)await signOut(auth);
  status('');
 }catch(e){fail(e);}finally{button.disabled=false;$('collaborative').inert=false;}
};
onAuthStateChanged(auth,u=>{maskAllPasswords();$('password').value='';resetPasswordDialog();passwordResultOwner=null;passwordResult.textContent='';stops.forEach(f=>f());stops=[];member=null;team=null;config=null;allowed=false;metadata={};loadedResources={};$('login').hidden=!!u;$('logout').hidden=!u;render();if(!u)return;let teamStop=()=>{};stops.push(()=>teamStop());stops.push(onSnapshot(doc(db,'allowed',u.uid),s=>{allowed=s.exists();render();if(!allowed)status('Compte non autorisé.');},fail));stops.push(onSnapshot(doc(db,'settings','current'),s=>{config=s.data();render()},fail));stops.push(onSnapshot(doc(db,'members',u.uid),s=>{member=s.data()||null;metadata={};loadedResources={};teamStop();team=null;if(member&&ids.includes(member.team))teamStop=onSnapshot(doc(db,'teams',member.team),t=>{team=t.data();render()},fail);render()},fail));});
$('joinForm').onsubmit=async e=>{e.preventDefault();try{const uid=auth.currentUser.uid,name=$('name').value.trim();if(!name)throw Error('Nom requis');await runTransaction(db,async tx=>{const m=doc(db,'members',uid),c=doc(db,'settings','current');const [ms,cs]=await Promise.all([tx.get(m),tx.get(c)]);if(ms.exists())throw Error('Déjà inscrit');if(cs.data().teamsLocked||cs.data().resetting)throw Error('Inscriptions verrouillées');tx.set(m,{name,team:''});});status('Inscription enregistrée.')}catch(e){fail(e)}};

function renderArchives(){
 const root=$('archives');root.replaceChildren();
 if(!member || !team || !config||!config.teamsLocked||config.resetting)return;
 const currentUid=auth.currentUser?.uid;
 const assigned=panel(config,member.team);
 const current=document.createElement('section');root.append(current);
 const heading=document.createElement('h2');heading.textContent='Archives de la séance en cours';current.append(heading);
 const notice=document.createElement('p');notice.id='archiveNotice';notice.textContent=archiveMessage(config);current.append(notice);
 if(!assigned)notice.textContent="Attributions non verrouillées.";
 for(let n=1;assigned&&n<=3;n++){
  const key=`p${assigned}a${n}`, revealed=(team.revealed||[]).includes(key);
  const box=document.createElement('div'), title=document.createElement('p'), button=document.createElement('button');
  title.textContent=`Archive ${n} — ${metadata[key]?.label||'Chargement…'}`;box.append(title);
  if(metadata[key]){const d=document.createElement('p');d.textContent=metadata[key].description;box.append(d);}else if(!metadata[key]){metadata[key]={label:'Chargement…',description:''};getDoc(doc(db,'archiveMetadata',key)).then(s=>{if(auth.currentUser?.uid!==currentUid)return;metadata[key]=s.exists()?s.data():{label:'Non configurée'};renderArchives();}).catch(fail);}
  button.textContent=revealed?'Déjà révélée — voir les archives accessibles':'Révéler (1 crédit)';
  button.disabled=busy||revealed||team.credits<=0||!archiveAccess(config).open;
  button.onclick=()=>openArchive(key,revealed).catch(fail);box.append(button);current.append(box);
 }
 const accessible=document.createElement('section');root.append(accessible);
 const h=document.createElement('h2');h.textContent='Archives accessibles à votre équipe';accessible.append(h);
 const keys=[...new Set(team.revealed||[])].filter(k=>/^p[1-9]a[1-3]$/.test(k)).sort();
 if(!keys.length){const p=document.createElement('p');p.className='muted';p.textContent='Aucune archive révélée pour le moment.';accessible.append(p);}
 let lastSession=0;
 for(const key of keys){
  const p=Number(key[1]),n=Number(key[3]),session=Math.ceil(p/3);
  if(session!==lastSession){const sub=document.createElement('h3');sub.textContent=`Séance ${session} — Panneau ${p}`;accessible.append(sub);lastSession=session;}
  if(loadedResources[key])appendResource(accessible,loadedResources[key]);
  else{const b=document.createElement('button');b.textContent=`Consulter — Panneau ${p}, archive ${n}`;b.disabled=busy;b.onclick=()=>openArchive(key,true).catch(fail);accessible.append(b);}
 }
}
async function openArchive(key,revealed){
 if(busy)return;
 if(!revealed&&!confirm('Utiliser un crédit commun à votre équipe ?'))return;
 busy=true;renderArchives();
 try{
 const uid=auth.currentUser.uid,id=member.team,t=doc(db,'teams',id);
 if(!revealed)await runTransaction(db,async tx=>{
  const [ts,ms,cs]=await Promise.all([tx.get(t),tx.get(doc(db,'members',uid)),tx.get(doc(db,'settings','current'))]);
  const d=ts.data(),list=d.revealed||[],assigned=panel(cs.data(),id);
  if(ms.data().team!==id||!['1','2','3'].some(n=>key===`p${assigned}a${n}`))throw Error('Équipe ou séance modifiée');
  if(list.includes(key))return;
  if(!archiveAccess(cs.data()).open)throw Error('Archives verrouillées');
  if(d.credits<=0)throw Error('Aucun crédit restant');
  tx.update(t,{credits:d.credits-1,revealed:[...list,key],lastEvent:{key,uid,name:ms.data().name,session:cs.data().session,at:serverTimestamp()}});
  tx.set(doc(db,'teams',id,'history',key),{key,uid,name:ms.data().name,session:cs.data().session,at:serverTimestamp()});
 });
 const snap=await getDoc(doc(db,'archiveResources',key));if(!snap.exists())throw Error('Ressource non configurée : '+key);loadedResources[key]=snap.data();status('Archive accessible à votre équipe.');
 }finally{busy=false;renderArchives();}
}

function appendResource(root,r){const box=document.createElement('div'),a=document.createElement('a'),d=document.createElement('p');a.textContent=r.title+' — '+r.source;const url=new URL(r.url);if(url.protocol!=='https:')return;a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';d.textContent=r.reading;box.append(a,d);root.append(box);}

let lastArchiveOpen=null;
setInterval(()=>{if(!allowed||!member||!team||!config){lastArchiveOpen=null;return;}const a=archiveAccess(config);if(a.open!==lastArchiveOpen){lastArchiveOpen=a.open;renderArchives();}const notice=$('archiveNotice');if(notice)notice.textContent=archiveMessage(config);},250);
