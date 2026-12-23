// PDF exports must reflect a manually corrected map; never hide tutor annotations.
import {graph} from './diagram-continuity.js?v=342323';
import {isTutorMark} from './diagram-markup.js?v=342322';
export async function requireCleanMap(xml){
 if(typeof xml!=='string'||!xml)throw Error('Aucune carte enregistrée.');
 const model=await graph(xml);
 const count=[...model.querySelector('root').children].filter(isTutorMark).length;
 if(count)throw Error(count+(count===1?' annotation du tuteur reste à traiter.':' annotations du tuteur restent à traiter.')+' Le tuteur doit reprendre la main, intégrer les corrections, supprimer manuellement les repères et sauvegarder avant de créer le PDF. Si la séance est terminée, revenir à la phase de construction de la carte conceptuelle.');
 return xml;
}
