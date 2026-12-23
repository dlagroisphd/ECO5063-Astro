// ECO5063 Astrophysique — catalogue public des seules questions étudiantes.
// Les solutions et les relances restent dans les guides privés Firestore.
// Numérotation par séance, panneaux cumulatifs. Le PDF narratif ne change pas.
const prompts = {
 1:[
  ['Si l’Univers primordial était constitué presque exclusivement d’hydrogène et d’hélium, d’où proviennent les autres éléments qui constituent le vivant ?',
   'Une planète chimiquement semblable à la Terre aurait-elle pu exister durant les premières centaines de millions d’années de l’Univers ?',
   'Comment les éléments produits par les étoiles se sont-ils retrouvés dans la matière à partir de laquelle la Terre s’est formée ?'],
  ['Comment un nuage de gaz et de poussières peut-il donner naissance à une étoile et à un système planétaire ?',
   'Pourquoi la matière qui entoure une jeune étoile forme-t-elle un disque ?',
   'Comment expliquer que la Terre, formée à proximité du Soleil, contienne aujourd’hui autant d’eau ?',
   'Par quels mécanismes une planète rocheuse comme la Terre a-t-elle pu acquérir et conserver son eau ?'],
  ['Pourquoi Vénus et Mars ont-elles des températures si différentes alors que leurs atmosphères sont toutes deux principalement constituées de CO₂ ?',
   'Pourquoi Vénus est-elle si chaude alors qu’elle réfléchit une grande fraction du rayonnement solaire ?',
   'Comment expliquer les grandes différences de pression atmosphérique entre Vénus, la Terre et Mars ?',
   'Pourquoi de l’eau liquide a-t-elle pu circuler sur Mars autrefois alors que les conditions actuelles sont si différentes ?',
   'Quelles conditions permettent à la Terre de posséder de l’eau liquide en abondance à sa surface, contrairement à Vénus et à Mars ?']
 ],
 2:[
  ['Quelles étaient les principales caractéristiques de la Terre primitive et en quoi différait-elle de la Terre actuelle ?',
   'Pourquoi le Soleil jeune était-il moins lumineux qu’aujourd’hui ?',
   'Comment de l’eau liquide a-t-elle pu exister sur la Terre primitive malgré un Soleil moins lumineux ?'],
  ['Comment la Lune s’est-elle formée et comment expliquer la parenté isotopique des roches lunaires et terrestres ?',
   'Quels mécanismes physiques sont à l’origine des marées terrestres ?',
   'Pourquoi la Lune s’éloigne-t-elle de la Terre et quel est le lien avec le ralentissement de la rotation terrestre ?',
   'Comment les marées et les cycles d’immersion et d’exposition auraient-ils pu différer lorsque la Lune était plus proche ? Qu’en serait-il sur une planète sans satellite naturel ?'],
  ['Que nous apprennent les molécules organiques de la météorite de Murchison et les expériences de chimie prébiotique ? Peut-on en conclure que l’on sait fabriquer la vie ?',
   'Comment des processus prébiotiques auraient-ils pu disposer d’énergie dans l’obscurité, notamment près de sources hydrothermales ?',
   'Pourquoi l’alternance entre périodes humides et sèches pourrait-elle favoriser certaines étapes de la chimie prébiotique ?',
   'Quels avantages et quelles limites présentent les bassins peu profonds et les sources hydrothermales profondes comme environnements propices à l’apparition du vivant ?']
 ],
 3:[
  ['Pourquoi les deux hémisphères connaissent-ils des saisons opposées et comment expliquer les variations de photopériode selon la latitude et la saison ?',
   'Comment expliquer le maximum printanier de chlorophylle en mer de Barents à partir des observations et des conditions du milieu ?',
   'Les organismes réagissent-ils uniquement aux cycles astronomiques ou peuvent-ils également les anticiper ? Comment le déterminer ?'],
  ['Monde A — Quelles conséquences physiques aurait l’absence de satellite naturel, notamment sur les marées et les cycles astronomiques ?',
   'Monde B — Quelles seraient les conséquences d’une inclinaison nulle de l’axe de rotation sur les saisons et la photopériode ?',
   'Monde C — Quelles seraient les conséquences d’une rotation prograde lente (30 jours terrestres) sur l’alternance jour-nuit et les conditions environnementales ?',
   'Monde D — Quelles seraient les conséquences d’une rotation synchrone sur la distribution de la lumière et les conditions environnementales ?',
   'Monde E — Quelles seraient les conséquences d’une excentricité orbitale de 0.20 sur l’irradiation et les cycles environnementaux ?',
   'Pour deux mondes choisis avec le tuteur, quelles sources d’énergie et quelles adaptations biologiques seraient plausibles ? Distinguez les conséquences physiques robustes des hypothèses climatiques ou biologiques.'],
  ['Que nous apprennent les archives climatiques sur les cycles glaciaires et quels changements orbitaux peuvent être associés à ces cycles ?',
   'Comment de faibles variations des paramètres orbitaux peuvent-elles être associées à de grands changements climatiques ?',
   'Comment l’impact de Chicxulub, survenu en un seul endroit de la planète, a-t-il pu perturber les écosystèmes à l’échelle mondiale ?',
   'Comment les variations environnementales lentes, cycliques ou brutales peuvent-elles influencer les réseaux trophiques, les pressions de sélection et l’évolution du vivant ?']
 ]
};
const bySession = Object.fromEntries(Object.entries(prompts).map(([session,panels])=>{
 let n=0;
 return [session,Object.freeze(panels.flatMap((qs,i)=>qs.map(text=>{
  const number=++n,id='Q'+number;
  return Object.freeze({id,field:id.toLowerCase(),panel:(Number(session)-1)*3+i+1,text,label:id+' — '+text});
 })))];
}));
export const legacyFields=Object.freeze({facts:'Faits, observations et termes à clarifier',hypotheses:'Hypothèses et questions de recherche',results:'Résultats — réponse au défi du comité'});
export function sessionQuestions(session){return bySession[session]||[];}
export function panelQuestions(session,panel){return sessionQuestions(session).filter(q=>q.panel===Number(panel));}
export function questionFields(session,panel){return Object.fromEntries(panelQuestions(session,panel).map(q=>[q.field,q.label]));}
export function allWorkbookFields(session){return [...sessionQuestions(session).map(q=>q.field),...Object.keys(legacyFields)];}
export function questionById(session,id){return sessionQuestions(session).find(q=>q.id===String(id).toUpperCase())||null;}
