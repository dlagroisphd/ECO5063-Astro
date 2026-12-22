import {auth,db,$} from './common.js';
import {onSnapshot,doc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {publishedRef,canPublish,publicationContext,validHeader,samePublication,sameSource,publishPdf,readPublishedPdf} from './map-publication.js?v=34233';
import {diagramSaveForPublication,diagramHasPendingChanges} from './diagram-admin.js?v=34233';
import {graph} from './diagram-continuity.js?v=342323';
import {isTutorMark,stripTutorMarks} from './diagram-markup.js?v=342322';
import {pngFromDrawio} from './diagram-pdf-render.js?v=34233';
import {mapPdf} from './archive-formats.js?v=3421';
const root=$('publishedMaps'), publish=$('publishMap'), links=$('publishedMapLinks'), status=$('publishedMapStatus'), hint=$('publishedMapHint');
let identity=null,cfg=null,stops=[],headers=new Map(),errors=new Set(),epoch=0,busy=false,downloads=new Set();
const tutor=!!publish, sessions=[1,2,3];
const tell=s=>{status.textContent=s;status.hidden=!s;};
function paint(){
 const available=sessions.filter(n=>validHeader(headers.get(n),n));
 const stage=cfg?.phaseSession===cfg?.session&&[8,9].includes(cfg?.phase);
 root.hidden=!identity||!!cfg?.resetting||(!available.length&&!(tutor&&(stage||errors.size)));
 if(publish){
  publish.hidden=!stage;publish.disabled=busy||!canPublish(cfg,cfg?.session)||!headers.has(cfg?.session)||errors.has(cfg?.session);
  publish.textContent=headers.get(cfg?.session)?'Valider et republier la carte':'Valider et publier la carte';
  hint.textContent=stage&&!canPublish(cfg,cfg?.session)?'Reprenez la main pour publier la carte.':(errors.size?'Publications indisponibles : vérifiez la connexion et les règles Firestore.':'');
  hint.hidden=!hint.textContent;
 }
 links.replaceChildren();
 for(const n of available){
  const h=headers.get(n),b=document.createElement('button');b.type='button';b.textContent='Séance '+n+' · PDF v'+h.version;
  b.title='Carte corrigée publiée le '+h.publishedAt.toDate().toLocaleString('fr-CA',{timeZone:'America/Toronto'});
  b.disabled=downloads.has(n);b.onclick=()=>download(n,h);links.append(b);
 }
}
export function syncPublishedMaps(uid,c){
 cfg=c;const key=uid&&c&&!c.resetting?uid:null;
 if(key!==identity){
  epoch++;identity=key;stops.forEach(f=>f());stops=[];headers.clear();errors.clear();tell('');
  if(key)for(const n of sessions){
   const token=epoch;
   stops.push(onSnapshot(publishedRef(n),{includeMetadataChanges:true},snap=>{
    if(token!==epoch)return;
    if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)headers.delete(n);
    else {headers.set(n,snap.exists()?snap.data():null);errors.delete(n);}
    paint();
   },()=>{if(token!==epoch)return;headers.delete(n);errors.add(n);paint();}));
  }
 }
 paint();
}
async function download(n,h){
 if(!identity||downloads.has(n))return;
 const uid=identity,token=epoch,check=()=>uid===identity&&token===epoch&&auth.currentUser?.uid===uid&&!cfg?.resetting&&samePublication(headers.get(n),h);
 downloads.add(n);paint();tell('Téléchargement de la carte corrigée…');
 try{
  const pdf=await readPublishedPdf(n,h,check);if(!check())throw Error('Téléchargement annulé.');
  const url=URL.createObjectURL(pdf),a=document.createElement('a');a.href=url;a.download='ECO5063-Seance'+n+'-carte-corrigee-v'+h.version+'.pdf';document.body.append(a);
  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  tell('');
 }catch(e){if(uid===identity&&token===epoch)tell('Téléchargement interrompu : '+e.message);}
 finally{downloads.delete(n);paint();}
}
if(publish)publish.onclick=async()=>{
 const n=cfg?.session;
 if(busy||!identity||!canPublish(cfg,n)||!headers.has(n)||errors.has(n))return;
 const expected=headers.get(n),uid=identity,token=epoch,context=publicationContext(cfg);
 const check=()=>identity===uid&&epoch===token&&auth.currentUser?.uid===uid&&canPublish(cfg,n)&&publicationContext(cfg)===context;
 const requireContext=()=>{if(!check())throw Error('La séance ou la main a changé.');};
 busy=true;paint();tell('Vérification de la dernière sauvegarde…');
 try{
  if(!await diagramSaveForPublication())throw Error('La carte n’est pas encore sauvegardée. Réessayez.');
  requireContext();
  const source=(await getDocFromServer(doc(db,'conceptMaps','s'+n))).data();
  if(!source?.xml)throw Error('Aucune carte enregistrée pour cette séance.');
  const model=await graph(source.xml),count=[...model.querySelector('root').children].filter(isTutorMark).length;
  const clean=await stripTutorMarks(source.xml);requireContext();
  const question=(expected?'Remplacer la carte corrigée publiée de la séance '+n+' par une nouvelle version ?':'Valider et publier la carte cumulative de la séance '+n+' pour tous les étudiants ?')+(count?'\n\nAttention : '+count+' annotation(s) du tuteur subsistent. Elles seront retirées du PDF. Vérifiez que les corrections scientifiques ont bien été intégrées aux concepts et aux liens.':'\n\nLe PDF sera indépendant des changements ultérieurs du brouillon.');
  if(!confirm(question)){tell('Publication annulée.');return;}
  tell('Préparation du PDF corrigé…');
  const png=await pngFromDrawio(clean,check);requireContext();
  const pdf=await mapPdf(png);requireContext();
  // Capture once again, so edits made during rendering cannot be mistaken for the validated source.
  if(!await diagramSaveForPublication()||diagramHasPendingChanges())throw Error('Des modifications sont en attente. Réessayez.');
  requireContext();
  const fresh=(await getDocFromServer(doc(db,'conceptMaps','s'+n))).data();
  if(!sameSource(source,fresh)){
   // Draw.io can rewrite mxfile metadata on each export. Only an identical model is acceptable.
   const serialize=xml=>graph(xml).then(m=>new XMLSerializer().serializeToString(m));
   if(!fresh?.xml||await serialize(source.xml)!==await serialize(fresh.xml))throw Error('La carte a changé pendant l’export. Vérifiez-la avant de publier.');
  }
  tell('Publication du PDF dans Firebase…');
  const version=await publishPdf(n,fresh,pdf,expected,uid,context,()=>check()&&!diagramHasPendingChanges());
  if(check())tell('Carte corrigée de la séance '+n+' publiée — version '+version+'.');
 }catch(e){if(check())tell('Publication interrompue : '+e.message);}
 finally{busy=false;paint();}
};
