# ECO5063 – Astrophysique – V3.4.20.4.2
## Ajustements du tableau de bord tuteur

Correctif incrémental pour la V3.4.20.4.1.

**Nom du commit GitHub :** `V3.4.20.4.2 - Nettoyage du tableau de bord tuteur`

### GitHub
Importer à la racine du dépôt ECO5063-Astro les trois fichiers suivants
en remplaçant les versions existantes :
- admin.html
- admin.js
- tutor-guide-import.js

Ne supprimer aucun fichier du dépôt. En particulier, writing-analysis.js
est conservé pour une éventuelle réactivation ultérieure, mais le portail
tuteur ne le charge plus. Le LIRE-MOI est facultatif sur GitHub.

Attendre le déploiement GitHub Pages et actualiser le portail (Ctrl+F5).

### Firebase
Aucune modification ni réimportation nécessaire. Les données, historiques
de contributions, solutionnaires, coches et règles restent inchangés.

### Modifications
- Le bloc Analyse de la démarche rédactionnelle — confidentiel est retiré
  de l'interface et son module n'est plus initialisé. Le suivi de la
  rédaction collective et l'affichage/export des contributions restent
  disponibles.
- Solutionnaires du tuteur — importation privée est ouvert au chargement
  et à chaque nouvelle connexion. Il demeure possible de le replier
  manuellement pendant la consultation.
- Document de travail et Gestion des archives scientifiques sont étirés
  à la même hauteur lorsque côte à côte (en fonction du bloc le plus
  haut). En écran étroit, ils restent empilés et indépendants.

### Contrôles
Vérifications de syntaxe JS et HTML, simulations de connexion/import des
guides, de navigation des modes de discussion et des coches : réussies.
Le rendu de la grille dans Chrome après déploiement reste à confirmer.
