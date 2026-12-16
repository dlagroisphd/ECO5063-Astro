# ECO5063 – Astrophysique – V3.4.20.4.1
## Simplification du portail tuteur

Correctif incrémental pour la V3.4.20.4.

**Nom du commit GitHub :** `V3.4.20.4.1 - Simplification du portail tuteur`

### GitHub
Décompresser puis importer à la racine du dépôt ECO5063-Astro les onze
fichiers suivants (remplacer ceux déjà présents) :
- admin.html
- admin.js
- discussion-tutor.js
- discussion-tutor.css
- shared-summary.js
- tutor-guide-reader.js
- tutor-guide-reader.css
- tutor-guide-import.js
- tutor-progress.js
- teaching-import.js
- document-import.css (nouveau)

Le présent LIRE-MOI peut rester hors du dépôt. Faire le commit, attendre
la fin du déploiement GitHub Pages, puis actualiser avec Ctrl+F5.

### Firebase
Aucune nouvelle règle, collection ni migration manuelle. Conserver les
règles Firestore de la V3.4.20.4 ; si cette version n'est pas encore
installée, publier d'abord ses règles et installer ses fichiers.
Aucun réimport des guides ou PDF. Realtime Database et Authentication
restent inchangés.

### Changements
- En phase 7, trois modes : Synthèse collective, Mise en commun guidée
  et Solutionnaire seul. Le mode Questions de fermeture disparaît.
  Ces questions restent dans les .tex privés et dans le contenu importé.
- Les cases Abordée et le compteur Qn restent disponibles, ainsi que
  leur réinitialisation par séance et leur sauvegarde Firebase.
  Les anciennes coches des réponses Qn sont maintenues. Les coches
  associées aux questions de fermeture ne sont plus prises en compte ;
  la prochaine écriture de suivi élimine ces seuls anciens marqueurs
  du document de suivi correspondant.
- Le lecteur de référence autonome hors des modes guidé et solutionnaire
  seul est supprimé. Le solutionnaire reste consultable dans ces deux
  modes de la phase 7, y compris en plein écran tuteur.
- Le bloc de synthèse du tuteur ne contient plus Projection — étudiants
  ni le bouton d'export de la synthèse ordinaire. Exporter PDF correspond
  maintenant à l'ancien export confidentiel avec contributions
  individuelles. Les filtres restent disponibles. Les commandes du
  portail étudiant restent identiques.
- Documents pédagogiques et Solutionnaires du tuteur sont deux blocs
  distincts côte à côte. Styles, champs de sélection, intitulés et
  boutons harmonisés. En dessous de 900 px, ils s'empilent pour éviter
  les débordements. La case Rendre disponible reste réservée aux PDF.

### Validation
1. Dans le portail tuteur, vérifier les deux blocs d'importation alignés,
   les trois lignes dans chacun et les boutons identiques.
2. Vérifier les PDF et guides déjà importés, les cases de publication
   et l'ouverture/repli indépendant des blocs.
3. Avant la phase 7, vérifier l'absence du lecteur autonome.
4. Phase 7 : vérifier les trois modes et le plein écran ; le solutionnaire
   est absent du mode collectif et réapparaît dans les deux autres.
5. Cocher une réponse, changer de mode puis actualiser : la coche et le
   compteur sont conservés. Les anciennes coches Qn sont également reprises.
6. Exporter PDF doit ouvrir un document avec les contributions individuelles.
7. Dans le portail étudiant, vérifier que les anciens boutons de synthèse,
   y compris Exporter en PDF, sont inchangés.

Tests locaux : syntaxe JS, HTML, simulation DOM/Firestore de 54
appariements équipe-panneau, modes, plein écran et suivi compatible avec
l'ancienne version. Les trois guides ont été importés dans la simulation ;
36 réponses et les deux tableaux ont été lus. Les deux listes de fichiers
et leurs contrôles ont été vérifiés dans la simulation.
Aucun déploiement ni accès à Firebase de production. Le rendu visuel réel
et les exports PDF restent à valider dans Chrome.
