# ECO5063 — Astrophysique — V3.4.20.3
## Mise en commun guidée pendant la phase 7

### Prérequis
Installer les versions V3.4.20.1 (importation privée) et V3.4.20.2
(lecteur interactif) avant ce paquet incrémental. Les guides déjà
importés sont compatibles.

### GitHub
Décompresser l'archive et déposer les sept fichiers suivants à la
racine du dépôt ECO5063-Astro (branche main) :
- admin.html (remplacer)
- admin.js (remplacer)
- shared-summary.js (remplacer)
- tutor-guide-import.js (remplacer)
- tutor-guide-reader.js (remplacer)
- discussion-tutor.js (ajouter)
- discussion-tutor.css (ajouter)

Ne pas supprimer les autres fichiers. Le présent document d'installation
n'est pas requis par le portail. Attendre le déploiement GitHub Pages,
puis actualiser le portail tuteur avec Ctrl+F5.

### Firebase
Aucune modification des règles Firestore ou Realtime Database.
Conserver les règles précédentes, notamment le bloc tutorGuides réservé
aux administrateurs. Aucun réimport des solutionnaires n'est nécessaire.

### Utilisation en phase 7
Les commandes de mise en commun apparaissent si la séance est active,
la phase est 7 et les équipes et leurs attributions sont verrouillées.

Trois modes, réservés à la page tuteur :
1. **Synthèse collective** : vue existante des trois équipes. C'est le
   mode par défaut. Le lecteur indépendant reste accessible, repliable.
2. **Mise en commun guidée** : à gauche, les faits, hypothèses et résultats
   de l'équipe choisie, actualisés en direct par les abonnements existants ;
   à droite, uniquement le panneau correspondant du guide privé. Les
   réponses restent en jaune et les relances dépliables. Le filtre
   Faits / Hypothèses / Résultats et les contributions individuelles
   restent disponibles. Les boutons de panneau sont classés par numéro
   de panneau, non par numéro d'équipe.
3. **Solutionnaire seul** : même panneau et même navigation, sans les
   réponses étudiantes. Pour reprendre le comparatif, revenir au mode guidé.

Le tuteur peut utiliser les trois boutons Panneau / Équipe à tout moment
dans les modes guidé et solutionnaire seul. L'appariement suit strictement
l'attribution verrouillée en Configuration, y compris une attribution
aléatoire (par exemple, panneau 2 attribué à l'équipe 3).

Les deux zones de lecture ont un défilement vertical indépendant.
Le curseur règle le rapport de largeur entre 35/65 et 65/35, par pas de
5 points. Sur un écran étroit (900 px ou moins), les zones s'empilent
et le curseur est masqué. Les commandes ne changent pas de phase,
de séance ni d'attribution dans Firebase. Un changement de phase,
de séance ou de correspondance des équipes remet la vue en collectif.
Les mises à jour ordinaires de Firebase ne replient pas le guide.

### Confidentialité et export
- Le guide reste en dehors du bloc de synthèse. Le bouton Plein écran
  n'affiche que les contributions : en mode collectif, les trois équipes ;
  en mode guidé, l'équipe choisie. Les réponses du solutionnaire ne
  figurent jamais dans ce plein écran.
- Les exports PDF habituels conservent exactement leur périmètre :
  toute la synthèse de la séance active, même lorsque le mode guidé
  affiche une équipe. Ils ne contiennent pas le solutionnaire.
- Le guide est exclu de l'impression générale de la page. Le mode
  ne modifie pas le portail étudiant et ne publie aucune référence.
- Le partage de tout l'écran ou du navigateur peut néanmoins montrer
  le guide : utiliser la vue collective ou le bouton Plein écran de
  la synthèse si l'on projette la page.
- Si le guide n'a pas été importé, l'interface l'indique ; elle ne montre
  jamais un panneau ou une séance de substitution.

### Validation sur le projet
1. En phase 6, vérifier que les commandes des trois modes sont absentes.
2. Passer à la phase 7 avec équipes et panneaux verrouillés. La synthèse
   collective habituelle apparaît.
3. Choisir Mise en commun guidée. Vérifier les trois boutons, notamment
   avec une attribution non identique à l'ordre des équipes.
4. Pour chaque bouton, vérifier que l'équipe à gauche correspond exactement
   au panneau à droite. Déplier une relance et modifier une contribution
   depuis le portail étudiant : la colonne gauche doit s'actualiser
   sans faire disparaître l'approfondissement affiché à droite.
5. Régler la largeur, naviguer entre les panneaux, passer à Solutionnaire
   seul puis revenir à la vue guidée. Vérifier le défilement indépendant.
6. Tester Plein écran et les deux exports PDF, puis revenir à la vue collective.
7. Passer à la phase 8 : les commandes guidées disparaissent, la synthèse
   collective est restaurée et le lecteur privé se replie.
8. Confirmer que les étudiants voient toujours les trois équipes en phase 7
   et aucune réponse du guide.

### Contrôles effectués
Simulation DOM et Firestore : les six permutations des trois équipes
pour chacune des trois séances, soit 54 appariements équipe/panneau,
mises à jour en direct, conservation des approfondissements, filtres,
navigation, rapport de largeur, mode solutionnaire seul, plein écran
limité au bloc étudiant, transition phase 6/7/8, cache/absence du guide,
déconnexion, et retour à la synthèse. Les tests V3.4.20.2 passent
également avec les 36 réponses des trois véritables guides.
Syntaxe JS et unicité des identifiants HTML vérifiées.

La vérification visuelle dans Chrome ainsi que les validations réelles
sur Firebase restent à effectuer. Le navigateur Chromium local
n'était pas disponible dans cet environnement. Aucun contenu des
solutionnaires ni fichier .tex n'est inclus dans l'archive publique.

### Prochaine étape
V3.4.20.4 : suivi des questions de fermeture et points à aborder.
