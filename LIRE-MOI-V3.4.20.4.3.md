# ECO5063 – Astrophysique – V3.4.20.4.3
## Simplification de Maintenance : export JSON

Correctif incrémental pour la V3.4.20.4.2.

**Nom du commit GitHub :** `V3.4.20.4.3 - Simplification de Maintenance et export JSON`

### GitHub
Importer à la racine du dépôt ECO5063-Astro :
- admin.html (remplacer)
- admin.js (remplacer)
- maintenance-export.js (nouveau)

Ne supprimer aucun fichier du dépôt. Le LIRE-MOI est facultatif sur
GitHub. Attendre le déploiement GitHub Pages puis actualiser (Ctrl+F5).

### Firebase
Aucune modification des règles, aucune migration ni réimportation.

### Utilisation
Dans Maintenance, le sélecteur de séance et l'ancien bouton d'export
HTML imprimable sont retirés. Le seul bouton d'archive est :
« Sauvegarder les réponses des 3 séances (JSON) ».

Il télécharge les réponses collectives enregistrées des trois séances,
par équipe, panneau et champ (faits, hypothèses, résultats). Disponible
au tuteur connecté même avant la phase 7. Le fichier est horodaté et
conserve le schéma JSON ECO5063-collective-export-1.

L'export est en lecture seule. Il n'inclut ni les contributions individuelles,
ni les historiques, guides, comptes ou cartes. Ce n'est pas une sauvegarde
complète de Firebase. Avant une réinitialisation, attendre la fin de la
rédaction et télécharger le JSON ainsi que les PDF confidentiels utiles.
Les lectures ne constituent pas un instantané transactionnel.

Le bouton Exporter PDF de la mise en commun (avec contributions), les
commandes étudiantes et la réinitialisation pédagogique restent inchangés.

### Vérification
Tests JS et simulation : lecture de 27 documents de réponse dès la phase
1, ordre des panneaux, contenu JSON, nom du fichier, gestion des erreurs
de lecture, déconnexion et interruption en cas de réinitialisation ou
changement de configuration. Réussis. Le téléchargement dans Chrome et
l'accès à Firebase de production restent à vérifier après déploiement.
