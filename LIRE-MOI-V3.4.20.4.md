# ECO5063 — Astrophysique — V3.4.20.4
## Questions de fermeture et suivi pédagogique

Correctif incrémental pour la V3.4.20.3.1 (plein écran tuteur).

**Nom du commit GitHub :** `V3.4.20.4 - Questions de fermeture et suivi pédagogique`

### 1. Firebase — avant GitHub
Dans la console du projet Firebase actuellement utilisé par ECO5063-Astro,
ouvrir Firestore Database > Rules (Règles). Sauvegarder une copie des règles
actuelles. Si elles correspondent à la version précédente de l'application,
remplacer leur contenu par celui de `firestore.rules` et publier.
Si elles comportent des adaptations locales, conserver celles-ci et
ajouter uniquement le nouveau bloc `match /tutorProgress/{slot}` à
l'intérieur de `match /databases/{database}/documents`, sans affaiblir
les autres règles.

Aucune modification de Realtime Database, Authentication ou Storage.
Ne pas créer manuellement de collection ni réimporter les solutionnaires.
Le premier cochage crée automatiquement `tutorProgress/s1`, `s2`
ou `s3` selon la séance.

### 2. GitHub — dépôt ECO5063-Astro
Décompresser l'archive, déposer à la racine du dépôt les huit fichiers
suivants (remplacer ceux déjà présents) :
- admin.html
- admin.js
- discussion-tutor.js
- discussion-tutor.css
- tutor-guide-reader.js
- tutor-guide-import.js
- tutor-guide-latex.js
- tutor-progress.js (nouveau)

Le fichier firestore.rules peut également être conservé à la racine
pour versionner les règles ; le dépôt GitHub ne les publie PAS dans
Firebase. Le présent fichier LIRE-MOI peut rester hors du dépôt.
Ne jamais publier les fichiers .tex ni les PDF de solutionnaires dans GitHub.

Valider avec le nom de commit ci-dessus, attendre la fin du déploiement
GitHub Pages, puis actualiser le portail tuteur (Ctrl+F5).

### 3. Fonctionnement
Pendant la phase 7, lorsque les attributions des panneaux sont verrouillées :
- Les modes Synthèse collective, Mise en commun guidée et Solutionnaire
  seul sont conservés. Le quatrième mode Questions de fermeture présente
  les questions de fermeture de la séance active, dans leur ordre original.
- Les renvois Qn sont dépliables : la réponse de référence correspondante
  est accessible sans quitter le mode Questions de fermeture, même si elle
  appartient à un autre panneau. Les approfondissements et relances
  détaillés restent consultables dans les vues du solutionnaire.
- Une case Abordée est disponible pour chaque réponse Qn du solutionnaire
  et chaque question de fermeture. Une coche sur Qn se répercute sur ses
  éventuelles occurrences dans les questions de fermeture. Cocher une
  question de fermeture ne coche pas automatiquement ses références.
- Deux compteurs de progression restent en haut de l'espace de mise en
  commun, également en plein écran de travail du tuteur.
- Le suivi est sauvegardé automatiquement dans Firestore. Les cases sont
  désactivées lorsque le serveur ne confirme pas l'état, ou lors d'une
  sauvegarde. Une erreur est affichée si la sauvegarde ne peut aboutir.
- Les marques persistent après actualisation, déconnexion, changement de
  mode et retour en phase 7. Les trois séances sont indépendantes.
- Réinitialiser les coches efface seulement celles de la séance active,
  après confirmation. La réinitialisation pédagogique complète efface
  les coches des trois séances et conserve les solutionnaires privés.
- Si un guide est remplacé par une version différente, les anciennes
  coches ne s'appliquent plus à cette version. Le premier nouveau
  cochage enregistre le suivi de la version courante. Un réimport
  identique déjà reconnu ne réinitialise pas les coches.

Les coches sont manuelles : elles ne constituent ni une note ni une
mesure du niveau de compréhension des étudiants. Aucun texte étudiant,
nom d'étudiant ou résultat d'évaluation n'est ajouté à ce suivi.
Le portail étudiant, la projection Étudiants (bloc de synthèse isolé)
et les exports PDF ne contiennent pas le suivi privé ni le guide.
Le plein écran de travail du tuteur contient les éléments privés :
ne pas partager/projeter cette fenêtre entière aux étudiants.

### 4. Validation dans Chrome
A. Phase 7 séance 1, ouvrir le mode Mise en commun guidée puis cocher Q1.
Vérifier le compteur et le passage à Solutionnaire seul : Q1 reste cochée
dans son panneau.
B. Ouvrir Questions de fermeture : six questions attendues en séance 1.
Déplier la référence Q1 dans la première question et vérifier qu'elle
est cochée. Décocher Q1 ici, puis vérifier dans le solutionnaire.
C. Cocher la première question de fermeture : le compteur correspondant
augmente sans modifier celui des réponses. Actualiser le portail et
revenir au mode Questions de fermeture : la coche est conservée.
D. Passer en plein écran tuteur, naviguer entre les quatre modes et
les panneaux ; vérifier que les coches et compteurs restent accessibles.
E. Répéter pour séances 2 et 3 (8 et 9 questions respectivement).
Vérifier l'indépendance des trois séances. Revenir à une séance déjà
cochée après avoir réactivé sa phase 7.
F. Réinitialiser les coches en séance active et vérifier que les
autres séances, les réponses étudiantes et les guides restent intacts.
G. Dans un compte étudiant, vérifier que la synthèse/les exports restent
inchangés. Dans le simulateur de règles Firestore, vérifier qu'un UID
étudiant ou une requête non authentifiée ne peut ni lire ni écrire
/tutorProgress/s1, qu'un UID tuteur admin peut lire ce document.
H. Vérifier la sortie de phase 7 et le retour : les commandes spécifiques
disparaissent puis redeviennent accessibles, avec les coches conservées.

### Contrôles réalisés localement
- Syntaxe JavaScript et identifiants HTML, trois guides LaTeX réels.
- Simulation DOM/Firestore : 54 appariements équipe-panneau, les quatre
  modes, plein écran, références Qn, synchronisation des cases, persistance
  sur retours de phase, isolation des séances, état hors connexion,
  réinitialisation et changement de révision de guide.
- La simulation ne remplace pas une validation navigateur/Firebase réelle.
  Chromium ne dispose pas de son binaire d'exécution dans l'environnement
  local ; les règles Firestore n'ont pas été déployées ni testées sur
  le projet de production.
