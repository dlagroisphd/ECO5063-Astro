// The displayed order is independent of the persistent activity IDs.
// Retain 6 (research), 5 (pause), 7 (discussion), 8 (map), 9 (finished)
// to preserve all existing permissions, saved data and diagram lease semantics.
export const phases=Object.freeze([
 {id:1,name:'Lecture individuelle du PROSIT',minutes:15,instruction:'Lire les trois panneaux et noter les termes ou phénomènes inconnus.'},
 {id:2,name:'Discussion exploratoire collective',minutes:20,instruction:'Identifier les termes inconnus, mobiliser les connaissances acquises, formuler de premières hypothèses et préciser les besoins de recherche.'},
 {id:6,name:'Recherche documentaire en équipes',minutes:50,instruction:'Répartir les questions du panneau, rechercher, citer les sources et préparer les réponses collectives.'},
 {id:5,name:'Pause',minutes:10,instruction:'Pause collective — rédaction suspendue.'},
 {id:7,name:'Mise en commun des connaissances',minutes:35,instruction:'Présenter les résultats, discuter et valider les réponses des équipes.'},
 {id:8,name:'Construction et correction de la carte conceptuelle',minutes:50,instruction:'Construire les liens, corriger la carte collectivement, finaliser et publier le PDF corrigé.'}
]);
export const phaseOrder=Object.freeze([0,...phases.map(p=>p.id),9]);
export function phaseOf(c){
 if(c?.phaseSession!==c?.session||!Number.isInteger(c?.phase))return 0;
 // Older, separate hypothesis/objective phases fold into the new discussion.
 if(c.phase===3||c.phase===4)return 2;
 return phaseOrder.includes(c.phase)?c.phase:0;
}
export function phaseDefinition(id){return phases.find(p=>p.id===id);}
export function phaseNumber(id){return phaseOrder.indexOf(id);}
export function nextPhase(id,delta){if(delta===0)return 0;return phaseOrder[phaseNumber(id)+delta]??null;}
export function preserveWorkbook(old,target){return [6,5,7,8].includes(old)&&[6,5,7,8].includes(target);}
