# ECO5063 – Astrophysique — V3.4.20.2
## Étape 2 : lecteur interactif des solutionnaires

### Prérequis
Installer et valider la V3.4.20.1 (importation privée des guides) avant
ce paquet incrémental. Les documents existants tutorGuides/s1, s2, s3
et leur format schemaVersion=1 restent inchangés.

### GitHub
Décompresser l'archive et importer à la racine du dépôt ECO5063-Astro
les six fichiers suivants, en remplaçant les anciens si nécessaire :
- admin.html
- admin.js
- tutor-guide-import.js
- tutor-guide-reader.js
- tutor-guide-latex.js
- tutor-guide-reader.css

Ne pas supprimer les autres fichiers du dépôt. Le présent mode d'emploi
n'est pas requis par le site. Attendre le déploiement GitHub Pages.
Actualiser le portail tuteur avec Ctrl+F5.

### Firebase
Aucune modification supplémentaire des règles Firestore, RTDB, Auth ou
Storage. Conserver les règles de la V3.4.20.1. Les fichiers .tex déjà
importés n'ont pas besoin d'être réimportés. Les données sont transmises
au lecteur par le module d'importation exclusivement côté tuteur, après
vérification du serveur. Aucun contenu des guides n'est dans ce ZIP ou
le dépôt public. Ne jamais y téléverser les .tex ou les PDF des guides.

### Utilisation
Dans le portail tuteur, ouvrir « Solutionnaire de référence — tuteur »,
juste après la synthèse collective. La section est repliée par défaut,
et son contenu n'est affiché que lorsqu'elle est ouverte.

- Le sélecteur « Séance active » suit la séance configurée. Il est
  également possible de consulter explicitement une autre séance.
- Les trois boutons Panneau sélectionnent une partie du guide.
- Tous les blocs de réponse du panneau apparaissent sur fond jaune, dans
  l'ordre du document source. Les boutons Q1, Q2… sont numériques et
  permettent de se déplacer directement à la réponse correspondante.
- Les objectifs, explications détaillées, repères scientifiques et
  relances facultatives sont repliés par défaut, à leur position d'origine.
  Les ouvrir individuellement ou avec « Déplier les approfondissements ».
- Les formules sont préparées pour le moteur KaTeX déjà utilisé par le
  portail. Si le moteur n'est pas disponible, le code LaTeX reste affiché.
- Les tableaux des panneaux sont convertis en tableaux HTML. Il ne s'agit
  pas d'un compilateur LaTeX général : aucune commande du guide n'est
  exécutée. Les commandes inconnues restent visibles.
- La synthèse et ses exportations PDF ne sont pas modifiées. Le lecteur
  est également masqué à l'impression générale du portail.
- À la déconnexion, à la fermeture du lecteur ou à la perte de la
  confirmation serveur, le contenu affiché est retiré de l'interface.
  Aucun stockage permanent du lecteur n'est ajouté dans le navigateur.

### Validations à réaliser sur votre site
1. Importer les guides de la V3.4.20.1 si nécessaires et vérifier qu'une
   actualisation ne demande pas de les importer à nouveau.
2. Ouvrir le lecteur en séance active 1. Vérifier les panneaux 1–3,
   respectivement 3, 4 et 5 réponses (12 au total).
3. Séance 2 : panneaux 4–6, 3, 4 et 4 réponses (11 au total).
4. Séance 3 : panneaux 7–9, 3, 6 et 4 réponses (13 au total).
5. Cliquer sur les Q, déplier les relances et équations. Vérifier
   particulièrement les deux tableaux des panneaux 1 et 3.
6. Modifier la séance active dans Configuration, puis vérifier que le
   lecteur suit automatiquement cette séance si « Séance active » est choisi.
7. Consulter une autre séance sans changer Configuration : la phase
   et la séance des étudiants doivent rester inchangées.
8. Ouvrir un portail étudiant dans une autre session de navigateur :
   il ne doit contenir aucun lecteur de solutionnaire. Le refus de
   lecture Firestore de tutorGuides par un UID étudiant doit persister.
9. Vérifier les exportations PDF habituelles et la phase 7 (aucune
   réponse du tuteur dans le PDF de synthèse ou son plein écran).

### Contrôles locaux
Syntaxe JavaScript; simulation DOM et Firestore avec les trois guides
fournis : 9 panneaux, 36 réponses, 2 tableaux, navigation et relances,
changement de séance, absence de duplication, import et remplacement,
refus du mauvais guide, effacement sur cache/erreur/suppression de
document ou déconnexion. Les 33 expressions mathématiques distinctes
extraites ont aussi été compilées par la version locale de KaTeX
0.16.47 (l'application utilise son moteur existant 0.16.22).

Le navigateur Chromium de l'environnement de test n'était pas disponible :
aucune validation visuelle dans un navigateur réel ni validation sur le
projet Firebase déployé n'a pu être effectuée ici.

### Étapes suivantes
V3.4.20.3 : mode de mise en commun à deux colonnes synchronisé avec les
équipes et panneaux. V3.4.20.4 : questions de fermeture et suivi pédagogique.
V3.4.20.5 : carte conceptuelle de référence. Ces éléments, ainsi que les
images externes et l'annexe TikZ, ne sont pas encore rendus dans ce lecteur.
