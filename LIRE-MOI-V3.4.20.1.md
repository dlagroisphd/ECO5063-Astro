# ECO5063 — Astrophysique — V3.4.20.1
## Étape 1 : importation confidentielle des solutionnaires

Ce paquet incrémental repose sur le ZIP complet ECO5063-Astro-main reçu
(état V3.4.18) et réintègre les quatre fichiers V3.4.19 (analyse de la
démarche rédactionnelle). Il ne contient aucun guide ni aucune réponse privée.

### 1. Firebase
Dans le **projet existant**, Firestore Database > Règles, sauvegarder une copie
des règles actuelles. Remplacer par le contenu intégral de `firestore.rules`,
puis publier. Si des règles personnalisées ont été ajoutées après le ZIP
du dépôt, conserver ces modifications en intégrant seulement le nouveau
bloc `match /tutorGuides/{guideId}` à la place indiquée.

Aucun changement dans Authentication, Realtime Database ou Storage. Aucun
nouveau compte, aucun champ à créer manuellement. Les documents
`tutorGuides/s1`, `tutorGuides/s2`, `tutorGuides/s3` seront créés à
l'import. Les règles les réservent aux comptes dont l'UID est dans
`admins`. Aucune publication vers le portail étudiant n'existe.

### 2. GitHub
Décompresser le ZIP. Dans ECO5063-Astro, branche main, ajouter/remplacer
les fichiers suivants à la racine :
- admin.html
- admin.js
- writing-analysis.js
- contributions.js
- tutor-guide-parser.js
- tutor-guide-import.js
- firestore.rules (copie des règles, pour garder le dépôt synchronisé)

Ne pas effacer les autres fichiers du dépôt. Le présent mode d'emploi
n'est pas nécessaire au site. Attendre le déploiement de GitHub Pages.
NE JAMAIS placer les fichiers .tex, les PDF tuteur ou les données de
solutionnaires dans GitHub. Les guides étudiants habituels restent inchangés.

### 3. Importation depuis le portail tuteur
Ouvrir admin.html, actualiser avec Ctrl+F5, se connecter.
Dans « Solutionnaires du tuteur — importation privée », près des
documents pédagogiques, sélectionner le fichier .tex de la séance
correspondante, puis cliquer sur « Importer / remplacer ».
Les trois guides peuvent être importés indépendamment, dans n'importe
quel ordre. Le convertisseur local vérifie le numéro des panneaux,
les IDs Q, les références de fermeture et la taille du guide. La
structure est stockée avec la date serveur, le SHA-256 du fichier
source et un numéro de révision. La réussite est indiquée après
relecture du document sur le serveur.

Contrôles avec les trois sources fournies :
| Séance | Panneaux | Réponses | Questions de fermeture |
|--------|----------|----------|-----------------------|
| 1 | 1, 2, 3 | 12 | 6 |
| 2 | 4, 5, 6 | 11 | 8 |
| 3 | 7, 8, 9 | 13 | 9 |

Le bouton n'est actif qu'après vérification de l'accès serveur et
sélection du fichier. Le même fichier n'est pas réenregistré. Un
remplacement différent demande confirmation et remplace le contenu
actuel (pas d'archive d'anciennes révisions dans cette étape). Les
solutionnaires sont indépendants de la réinitialisation pédagogique.

### 4. Validation en ligne (à effectuer sur votre projet)
- Vérifier les trois comptages ci-dessus et l'affichage après
  actualisation.
- Essayer de sélectionner le fichier de séance 2 dans la ligne de
  séance 1 : l'import doit être refusé, le guide existant conservé.
- Réimporter un fichier identique : l'interface doit le signaler, sans
  créer une nouvelle révision.
- S'assurer que le portail étudiant n'a aucune rubrique solutionnaire.
  Utiliser un autre profil Chrome ou une fenêtre privée pour éviter
  le partage de session Firebase avec le tuteur.
- Vérifier la sécurité réelle dans le simulateur de règles Firestore
  (opération get sur /tutorGuides/s1, avec l'UID d'un étudiant
  authentifié, puis avec l'UID du tuteur : refus / autorisation).
  Répéter pour s2 et s3 si souhaité. Une lecture sans authentification
  doit également être refusée.
- Vérifier que la phase 7, la phase 8 et l'analyse rédactionnelle
  existantes continuent de fonctionner normalement.

### Portée
Le guide structuré est prêt pour V3.4.20.2 : les réponses, titres,
paragraphes, relances, questions de fermeture, références et annexe
TikZ sont conservés sous forme LaTeX structurée. Cette V3.4.20.1
n'affiche pas encore les réponses pendant la phase 7 et ne rend pas
les images externes ou le TikZ. Les commentaires LaTeX ne sont pas
conservés. Les originaux .tex restent la référence éditoriale.

Contrôles locaux réalisés : syntaxe JS, extraction exacte des 36
blocs de réponse, correspondance des panneaux et des 23 questions
de fermeture, refus du mauvais fichier, transactions et remplacement
dans une simulation du module d'import, nettoyage à la déconnexion.
Le déploiement et la compilation/exécution des règles Firebase réelles
n'ont pas été effectués ici.
