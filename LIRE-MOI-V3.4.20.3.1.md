# ECO5063 — Astrophysique — V3.4.20.3.1
## Plein écran de travail du tuteur

Ce correctif incrémental suppose la V3.4.20.3 installée.

### GitHub
Remplacer à la racine du dépôt ECO5063-Astro les quatre fichiers :
- admin.html
- admin.js
- discussion-tutor.js
- discussion-tutor.css

Conserver tous les autres fichiers. Attendre le déploiement GitHub
Pages puis actualiser le portail tuteur avec Ctrl+F5.

### Firebase
Aucune modification, aucun réimport des guides.

### Utilisation
En phase 7, à côté des trois modes, le nouveau bouton « Plein écran —
tuteur » ouvre l'espace de mise en commun complet. Les trois modes,
les boutons d'équipe/panneau, les filtres, le curseur de largeur et
les commandes de lecture sont disponibles. Les commandes de mode et
de panneau restent en haut de l'espace de travail. Les changements
de mode ou de panneau ne quittent pas le plein écran. Le mode et le
panneau actifs sont conservés après retour à la page (bouton
« Quitter le plein écran » ou touche Échap).

La sortie de phase 7 ou la déconnexion ferme automatiquement le plein
écran de travail. Les contrôles reviennent à leur comportement habituel.

Le bouton précédent de plein écran de la synthèse est renommé
« Projection — étudiants » : il ouvre uniquement les contributions
du bloc de synthèse (trois équipes en mode collectif ou une équipe
en mode guidé) et n'inclut jamais le solutionnaire. Pour l'utiliser
depuis le plein écran de travail, quitter d'abord ce dernier. Cela
évite les conflits entre deux éléments en plein écran.
La projection ne doit pas être confondue avec le partage du bureau
ou de toute la fenêtre du tuteur, qui peut montrer les réponses privées.

### Vérifications à réaliser dans Chrome
1. Phase 7 : ouvrir Plein écran — tuteur en vue collective.
2. Sans quitter le plein écran, choisir Mise en commun guidée et
   sélectionner chacun des trois panneaux.
3. Passer à Solutionnaire seul puis revenir à la vue guidée :
   les commandes de navigation restent visibles.
4. Ajuster la largeur et déplier une relance ; quitter le plein écran
   par le bouton ou Échap : vérifier que la sélection est conservée.
5. Tester Projection — étudiants et confirmer l'absence du guide.
6. Vérifier la fermeture automatique en quittant la phase 7.
7. Confirmer que le portail étudiant et les exportations PDF sont inchangés.

Contrôles locaux : simulation DOM/Fullscreen, sélection des trois modes
et panneaux en plein écran, sortie par le bouton et Échap, refus d'une
demande de plein écran, fermeture sur changement de phase, projection
isolée, et test de régression des 54 appariements équipe/panneau.
Le rendu dans un navigateur réel reste à valider : Chromium local
n'était pas disponible. Aucun document privé ne figure dans ce correctif.
