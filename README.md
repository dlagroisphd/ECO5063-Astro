# ECO5063 — Astrophysique

**Version actuelle : V3.4.22.4.6**

Portail d'apprentissage par problèmes (APP / PROSIT) pour le cours ECO5063 à l'Université du Québec en Outaouais : trois séances, trois équipes, neuf panneaux de recherche et une carte conceptuelle cumulative. Le site est hébergé sur GitHub Pages et utilise Firebase pour l'authentification, les documents, les échanges collaboratifs et les présences.

- [Portail étudiant](https://dlagroisphd.github.io/ECO5063-Astro/)
- [Portail tuteur](https://dlagroisphd.github.io/ECO5063-Astro/admin.html)

## 1. Déploiement et mises à jour

Le dépôt `ECO5063-Astro` contient les fichiers du site, à sa racine, ainsi que le dossier `diagram-templates`. Dans GitHub, **Settings → Pages**, sélectionner le déploiement depuis la branche `main`, dossier `/ (root)` (si ce mode est utilisé). Aucun serveur applicatif, compilation ou installation Node.js n'est nécessaire.

Pour une mise à jour incrémentale, ajouter/remplacer uniquement les fichiers livrés dans le ZIP, sans effacer les autres fichiers de l'application. Faire un commit, attendre la fin du déploiement GitHub Pages, puis actualiser le portail avec Ctrl+F5. Les règles Firebase doivent être publiées séparément lorsqu'une version les modifie ; un commit GitHub ne les publie pas.

**V3.4.22.4.6 :** l'outil Python privé génère des mots de passe temporaires de 12 caractères aléatoires (majuscule, minuscule, chiffre et caractère spécial), aussi bien lors de la création que lors d'une réinitialisation. Le mot de passe personnel choisi par l'étudiant conserve son minimum de 12 caractères. Une icône œil permet d'afficher ou de masquer chacun des quatre champs de mot de passe (connexion, actuel, nouveau, confirmation). La saisie est masquée par défaut, et de nouveau lors de la soumission, de la fermeture du formulaire de modification ou d'un changement de compte. Les mots de passe existants restent valides, même ceux générés dans la version précédente.

**Mise à jour depuis V3.4.22.4.5 :** remplacer les trois fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.4.6 - Mots de passe de 12 caracteres et visibilite`. Attendre GitHub Pages puis Ctrl+F5 côté étudiant. Aucune modification Firebase requise ; remplacer aussi l'utilitaire Python local par la version du ZIP privé distinct, **sans l'ajouter à GitHub**.

**V3.4.22.4.5 :** les étudiants conservent leur courriel UQO comme identifiant. Le tuteur distribue des mots de passe temporaires individuels avant le cours. Après connexion, le bouton « Modifier mon mot de passe » permet de choisir un mot de passe personnel (au moins 12 caractères), avec vérification du mot de passe actuel et confirmation du nouveau. « Mot de passe oublié ? » renvoie au tuteur, sans envoi de courriel automatique. Le changement est conseillé à la première connexion, mais non imposé automatiquement. Aucun mot de passe n'est enregistré dans Firestore, Realtime Database ou GitHub. Les comptes, UID et autorisations existants sont inchangés.

**Mise à jour depuis V3.4.22.4.4 :** remplacer les trois fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.4.5 - Mots de passe temporaires et modification autonome`. Attendre GitHub Pages puis Ctrl+F5 côté étudiant. Aucune modification des règles Firebase, aucun changement à la composition des équipes. Un utilitaire privé séparé permet au tuteur de générer les mots de passe temporaires et, après configuration IAM, de réinitialiser un compte existant sans changer son UID. **Ne jamais déposer cet utilitaire, une clé administrative ou un mot de passe dans GitHub.**

**V3.4.22.4.4 :** le suivi en direct du tuteur suit l'ordre croissant des panneaux de la séance consultée, comme la synthèse collective (1–2–3, 4–5–6 ou 7–8–9). Les en-têtes présentent le panneau puis l'équipe responsable. Les colonnes sont réordonnées automatiquement dès la mise à jour des attributions verrouillées ; sans attribution verrouillée, l'ordre initial des équipes est conservé. Les écouteurs des réponses, des curseurs et des présences restent attachés aux équipes d'origine.

**Mise à jour depuis V3.4.22.4.3 :** remplacer les quatre fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.4.4 - Ordre des panneaux dans le suivi en direct`. Attendre GitHub Pages puis Ctrl+F5 côté tuteur. Aucune modification Firebase ; aucune réattribution nécessaire.

**V3.4.22.4.3 (historique, récupération par courriel remplacée à partir de V3.4.22.4.5) :** connexion étudiante par courriel UQO ; choix et récupération du mot de passe par le bouton « Choisir / réinitialiser mon mot de passe ». Firebase Authentication envoie le lien officiel de réinitialisation, en français lorsque la langue est disponible, puis l'étudiant choisit son mot de passe sur la page hébergée de Firebase. Le portail n'envoie ni ne stocke de mot de passe par courriel et n'autorise pas d'inscription publique automatique. Les comptes précréés et l'autorisation par UID restent nécessaires.

**Mise à jour depuis V3.4.22.4.2 :** remplacer les trois fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.4.3 - Courriels UQO et reinitialisation des mots de passe`. Attendre GitHub Pages puis Ctrl+F5 sur le portail étudiant. Aucune modification des règles Firestore ou Realtime Database. Pour préparer les comptes réels, suivre le paragraphe ci-dessous.

**V3.4.22.4.2 :** en phase 6, le compteur de révélation des archives suit les ajustements du chronomètre de séance : +1 min ou +5 min retarde la révélation d'autant, −1 min l'avance d'autant, jusqu'à zéro. Le seuil initial reste de 10 minutes de recherche ; les pauses suspendent les deux compteurs. Réinitialiser le chronomètre avant la révélation ramène le délai à 10 minutes. Une fois le seuil atteint, les ajustements de temps ne verrouillent pas de nouveau les archives ; le tuteur conserve la commande de verrouillage explicite. Les deux portails lisent le même état Firestore, modifié avec le chronomètre dans une seule transaction. Les crédits, archives déjà révélées, autorisations et contrôles serveur ne changent pas.

**Mise à jour depuis V3.4.22.4.1 :** remplacer les sept fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.4.2 - Synchronisation du chrono des archives`. Attendre GitHub Pages et actualiser les deux portails (Ctrl+F5). Aucune modification Firebase, aucune réinitialisation nécessaire.

**V3.4.22.4.1 :** interface compacte de la phase 8. Le tuteur dispose d'un bandeau horizontal unique (sur écran suffisamment large) avec les trois modes, les quatre boutons de transfert de main et le plein écran. Les noms des capitaines restent visibles dans les boutons ; le bouton actif conserve sa couleur dorée. Le réglage de largeur demeure disponible en construction guidée. « Dernières sauvegardes » et « Points de restauration » sont deux volets côte à côte, fermés par défaut. Les boutons PDF et « Brouillon (.drawio) » sont alignés dans les deux portails : ce dernier reste une copie de secours modifiable, accessible en édition ou si un brouillon local non enregistré subsiste. L'export PDF reste indépendant.

**Mise à jour depuis V3.4.22.4 :** remplacer les onze fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.4.1 - Interface compacte de la phase 8`. Attendre le déploiement GitHub Pages puis Ctrl+F5 dans les deux portails. Aucune modification Firebase, aucune réinitialisation ni réimportation. Vérifier les trois modes, le plein écran, le transfert de main, l'ouverture indépendante des journaux, les deux exports et le retour à une autre séance.

**V3.4.22.4 :** navigation visuelle de la carte conceptuelle cumulative, en phase 8, dans les deux portails. Les quatre boutons du cadrage (**Vue d’ensemble**, **Séance 1**, **Séance 2**, **Séance 3**) ajustent le zoom et le recentrage de la carte collective actuellement ouverte, sans charger une autre séance, modifier le XML ou changer les droits. Les séances futures sont désactivées. Lors de la première ouverture en S2 ou S3, le cadrage cible la portion active ; en S1, la vue globale. Le dernier cadrage choisi est conservé localement au cours de la séance lors d'un transfert de main et des actualisations de la carte en lecture seule. Les zones sont calculées à partir des repères et de la géométrie actuels du document, avec inclusion des concepts voisins. La carte de référence privée conserve ses commandes actuelles.

**Mise à jour depuis V3.4.22.3 :**
1. Importer les 12 fichiers du ZIP à la racine du dépôt GitHub. Commit : `V3.4.22.4 - Navigation dans la carte conceptuelle cumulative`. Attendre GitHub Pages puis Ctrl+F5 dans les deux portails.
2. **Aucune modification Firebase** (ni Firestore, ni Realtime Database, ni Authentication) si V3.4.22.3 est installée. Aucun reset, aucune réimportation de PDF, guides ou gabarits.
3. Le cadrage utilise les actions documentées `fit` et `viewbox` du protocole JSON officiel Draw.io (https://www.drawio.com/docs/reference/embed-mode/). En édition, aucun rechargement de la carte n'est effectué lors d'un changement de cadrage. En lecture seule, l'intégration utilise le mode `readOnly` sans autosave, avec le même iframe actualisé uniquement lorsque le XML enregistré change. Les messages de sauvegarde provenant du lecteur ne sont pas acceptés. Si l'initialisation du lecteur échoue, la visionneuse classique reprend le relais (cadrage rapide indisponible). Si une commande de cadrage n'est pas confirmée ou les repères ont été supprimés, utiliser les commandes natives de zoom de Draw.io, sans perte de données.
4. La continuité, les protections de cellules, les transferts de main, le journal, les points de restauration et les PDF restent inchangés.

**V3.4.22.3 :** points de restauration automatiques de la carte conceptuelle collective. Copies privées, horodatées, de la version effectivement enregistrée dans Firebase : début de phase 8 (première sauvegarde de la carte ou retour en phase 8 avec une carte existante), chaque transfert de main, fin de séance (passage de la phase 8 à la phase 9). Le volet repliable « Points de restauration » permet de créer un point manuel du dernier état enregistré, télécharger une copie Draw.io et restaurer un point. Il est réservé au tuteur et visible en phase 8, y compris en plein écran. Les sauvegardes automatiques ordinaires et le journal des quatre dernières sauvegardes restent inchangés.

**Mise à jour depuis V3.4.22.2 :**
1. Firebase Console → Firestore Database → Rules : publier le contenu de `firestore.rules` livré (préserver toute règle personnalisée). Les documents `conceptMapBackups/sN/points/<id>` sont créés automatiquement ; lecture/création réservées au tuteur, copies immuables sauf réinitialisation globale. Aucune modification de Realtime Database ou d'Authentication.
2. Importer tous les fichiers du ZIP à la racine du dépôt GitHub. Commit : `V3.4.22.3 - Points de restauration automatiques de la carte conceptuelle`. Attendre le déploiement puis Ctrl+F5 dans les deux portails. Aucun reset ni réimportation de documents.
3. Les points ne sont pas rétroactifs. Si la phase 8 est déjà ouverte au déploiement, créer un point manuel pour conserver l'état existant avant le premier transfert.
4. Restaurer uniquement en phase 8 après avoir repris la main. L'éditeur sauvegarde et ferme le brouillon en cours ; la transaction conserve d'abord le dernier état (point « Avant restauration »), remplace l'XML par celui du point choisi, augmente la révision, écrit le journal et renouvelle le tour du tuteur pour recharger Draw.io. Si le point est déjà identique, aucun remplacement n'est effectué. Un transfert forcé inclut uniquement le dernier XML sauvegardé côté serveur, jamais les modifications non encore transmises.
5. Les points sont séparés par séance. La restauration ne remplace pas les autres séances et est bloquée si une séance ultérieure possède déjà une carte cumulative, pour éviter la divergence entre les versions. Pour consulter/télécharger les points après la phase 9, revenir à la phase 8 ; le changement de phase conserve les documents. Les points sont conservés jusqu'à la réinitialisation globale du PROSIT. L'export PDF et le ZIP d'archivage final restent inchangés.

**V3.4.22.2 :** points de vigilance pédagogiques de la carte conceptuelle (phase 8), privés et repliables, accessibles dans les trois modes et en plein écran. Les critères proviennent de la section « Résultat collectif attendu » du guide actif ou, à défaut de liste, des relations de son annexe TikZ. Trois critères de qualité de carte complètent ces relations. Les coches ne sont pas une évaluation automatique du contenu étudiant.

**Mise à jour depuis V3.4.22.1.2 :**
1. Dans Firebase Console → Firestore Database → Rules, publier le contenu de `firestore.rules` livré (préserver toute règle personnalisée). La collection `tutorMapProgress/s1`, `s2`, `s3` est créée automatiquement à la première coche ; lecture et écriture réservées au tuteur, écriture uniquement pendant la phase 8 de la séance active. Ne rien créer manuellement.
2. Décompresser le ZIP et remplacer/ajouter tous les fichiers livrés à la racine du dépôt GitHub. Commit : `V3.4.22.2 - Points de vigilance de la carte conceptuelle`. Attendre GitHub Pages puis Ctrl+F5 dans le portail tuteur.
3. Aucun changement Realtime Database ou Authentication, aucune réimportation des guides déjà enregistrés, aucun effacement de données.
4. Les coches sont enregistrées par séance et par révision du guide. Une nouvelle révision du guide remet logiquement ses cases à zéro ; la réinitialisation globale du PROSIT supprime également cette collection. Le PDF de la carte collective et le ZIP d'archivage de séance restent inchangés.

**V3.4.22.1.2 :** référence cumulative en phase 8 (S1, S1+S2, S1+S2+S3), fusion des concepts de jonction identiques et bouton « Séance en cours » pour se déplacer dans la référence. Correctif incrémental depuis V3.4.22.1.1 : remplacer les six fichiers livrés, commit `V3.4.22.1.2 - Carte de référence cumulative`. Après le déploiement, Ctrl+F5 dans le portail tuteur ; aucune modification Firebase ni réimportation nécessaire.

**V3.4.22.1.1 :** correctif du lecteur de référence pour l'erreur « Option TikZ non prise en charge : n ». Reconnaît les styles définis par `\tikzset` et `\tikzstyle` dans le préambule, avant ou dans le dessin, et les définitions locales. Si les styles usuels `n`, `e` ou `lab` sont introuvables, applique une mise en forme de secours signalée dans le volet, sans modifier les labels, positions, couleurs explicites ni relations. Correctif incrémental depuis V3.4.22.1 : remplacer les six fichiers livrés, commit `V3.4.22.1.1 - Correctif des styles TikZ`. Après le déploiement, Ctrl+F5 dans le portail tuteur ; aucune modification Firebase ni réimportation nécessaire.

**V3.4.22.1 :** carte conceptuelle de référence du tuteur, construction guidée et référence seule, réglage de largeur et zoom, modes disponibles en plein écran. Mise à jour incrémentale depuis V3.4.21.2 : remplacer/ajouter les sept fichiers du ZIP à la racine de GitHub. Commit : `V3.4.22.1 - Carte conceptuelle guidée et référence privée`. Attendre le déploiement puis Ctrl+F5 sur le portail tuteur. **Aucune modification Firebase** si les mises à jour précédentes sont installées ; aucune réimportation des guides si leur annexe TikZ est déjà présente. Le portail étudiant ne change pas.

**V3.4.21.2 :** chronomètre étudiant compact et bandeau d’assistance visible pendant le défilement, horaires détaillés repliables, titre « Synthèse collective » sur les deux portails. Mise à jour incrémentale depuis V3.4.21.1 : remplacer/ajouter les fichiers livrés à la racine du dépôt. Commit : `V3.4.21.2 - Bandeau étudiant et synthèse simplifiée`. Attendre le déploiement GitHub Pages puis Ctrl+F5. Aucune modification Firebase si V3.4.21.1 est déjà installée.

**V3.4.21.1 :** intégration des demandes d'assistance au panneau fixe de déroulement (y compris en mode réduit), identification de l'étudiant pour le tuteur et journal automatique privé dans le carnet. Correctif incrémental depuis V3.4.21 ; conserver les autres fichiers et les données existantes.

**Mise à jour V3.4.21.1 (projet existant) :**
1. Firebase Console → Firestore Database → Rules : remplacer les règles par le contenu de `firestore.rules` livré, puis **Publish** (fusionner d'éventuelles règles personnalisées avant publication). La nouvelle collection `helpJournal` est créée à la première demande ; aucun document à créer manuellement. Les anciens portails ne peuvent plus ouvrir une demande sans l'entrée correspondante : actualiser les deux portails après déploiement.
2. Aucune modification des règles Realtime Database, aucun changement d'Authentication, aucune réimportation de PDF ni de guide, aucune réinitialisation nécessaire.
3. Décompresser le ZIP de mise à jour et remplacer/ajouter à la racine de GitHub les fichiers livrés, dont le README unique. Commit : `V3.4.21.1 - Assistance intégrée et journal nominatif`. Attendre GitHub Pages, puis Ctrl+F5 sur les deux portails.
4. Exécuter les validations ci-dessous avec des profils de navigateur distincts ; le simulateur de règles Firebase ou un projet Firebase de validation est recommandé avant la première utilisation en classe.

### Installation initiale (nouveau projet uniquement)

Si le portail fonctionne déjà, conserver le projet Firebase, les comptes et les données existants. Le nom public du dépôt GitHub peut différer de l'identifiant technique du projet Firebase (`eco5063-app` pour Astro actuellement).

1. Créer ou utiliser le projet Firebase prévu pour le cours et y enregistrer une application Web. Vérifier que `firebase-config.js` pointe vers ce projet, y compris l'URL de Realtime Database. Ne jamais publier de mot de passe ni de clé de compte de service.
2. Dans Authentication, activer le fournisseur courriel/mot de passe et autoriser le domaine GitHub Pages `dlagroisphd.github.io`.
3. Activer Cloud Firestore et Realtime Database. Publier les règles de `firestore.rules` dans Firestore et celles de `database.rules.json` dans Realtime Database. Le fichier `portal-presence-rules.json` est un fragment de référence déjà inclus dans les règles complètes de Realtime Database, pas un remplacement complet. Si le projet existant comporte des règles personnalisées, les préserver.
4. Créer le compte tuteur dans Authentication. Dans Firestore, créer `admins/<UID du tuteur>` (par exemple champ chaîne `role: tuteur`). Dans Realtime Database, ajouter `presenceAdmins/<UID du tuteur>` avec la valeur booléenne `true` pour la gestion des présences.
5. Initialiser Firestore (nouveau projet seulement) :

   | Document | Champs initiaux |
   |---|---|
   | `settings/current` | `total` : 12 (nombre), `session` : 1, `phase` : 0, `phaseSession` : 1, `teamsLocked` : false, `workbookOpen` : false, `archivesOpen` : false, `archiveMode` : locked (chaîne) |
   | `teams/1`, `teams/2`, `teams/3` | `count` : 0 (nombre), `credits` : 3 (nombre), `revealed` : tableau vide |

6. Créer les comptes étudiants autorisés selon la procédure « Comptes étudiants réels » ci-dessous. L'autorisation repose sur l'existence du document `allowed/<UID étudiant>`. Ne pas ajouter les UID étudiants à `admins`.
7. Importer les documents et archives privés depuis le portail tuteur, puis effectuer les vérifications de la section 6 avant le début des séances.

Pour vérifier plusieurs rôles sur un même ordinateur, utiliser des profils de navigateur distincts (ou une session privée séparée). Les onglets ordinaires d'un même profil peuvent partager la session Firebase et provoquer des changements de compte. Les étudiants n'ont pas besoin d'une fenêtre privée pour leur utilisation habituelle.

### Comptes étudiants réels (avant le début de la session)

La procédure concerne les comptes Authentication et Firestore du projet existant, pas le dépôt GitHub. Ne jamais déposer une liste de courriels ou de mots de passe dans GitHub.

1. Si seuls des essais ont été réalisés, exporter/sauvegarder tout travail à conserver, fermer les portails étudiants, puis effectuer la réinitialisation pédagogique depuis le portail tuteur. Elle conserve les inscriptions et les comptes : il faut donc gérer séparément les anciennes identités. Ne pas effectuer cette réinitialisation sur une classe en activité.
2. Dans **Firebase Console → Authentication → Users**, utiliser **Add user** pour créer chaque compte avec son adresse institutionnelle réelle et un mot de passe initial individuel et aléatoire, suffisamment robuste. Ne pas réutiliser de mot de passe de l'UQO. Générer un mot de passe individuel de 12 caractères par étudiant avec l'utilitaire privé et le transmettre uniquement à son destinataire vérifié via un canal institutionnel privé approuvé. Si un compte réel existe déjà, conserver son UID.
3. Copier l'UID exact créé pour chaque étudiant. Dans **Firestore Database → Data → allowed**, ajouter un document dont l'identifiant est cet UID (champ chaîne `role: etudiant`). Ne pas mettre l'adresse courriel comme identifiant du document. Le tutorat conserve son UID et son document `admins`.
4. Pour préinscrire un prénom réel, créer facultativement `members/<le même UID>`, avec deux champs chaîne : `name` (prénom réel), `team` (chaîne vide). Sinon l'étudiant choisira son prénom à la première connexion, tant que les équipes ne sont pas verrouillées.
5. Conserver les comptes fictifs pendant les essais. Avant l'arrivée des vrais étudiants, retirer les autorisations des comptes fictifs en supprimant leurs seuls documents `allowed/<ancien UID>` ; désactiver leurs comptes dans Authentication. Si les anciennes inscriptions sont uniquement des données d'essai et que l'export/réinitialisation a été fait, supprimer également leurs seuls documents `members/<ancien UID>` pour éviter de les retrouver dans la constitution d'équipes. Ne pas toucher à l'identité du tuteur. Conserver le nombre attendu d'étudiants dans `settings/current.total`.
6. Vérifier dans **Authentication → Settings → Authorized domains** que `dlagroisphd.github.io` est autorisé. Conserver Email/Password actif. Ne pas changer les règles de messagerie de l'université ni activer d'inscription publique. Vérifier la configuration Firebase Password Policy si une politique particulière est en vigueur.
7. Transmettre individuellement à chaque étudiant l'URL du portail et son mot de passe temporaire, via un canal institutionnel privé approuvé. À sa première connexion, l'étudiant clique sur « Modifier mon mot de passe », fournit l'actuel puis choisit et confirme son nouveau mot de passe propre à ECO5063. Il ne doit pas réutiliser son mot de passe UQO.
8. Valider avec un compte fictif autorisé : connexion initiale, refus d'un mot de passe actuel incorrect, refus de deux nouveaux mots de passe différents, changement valide, déconnexion/reconnexion avec le nouveau mot de passe, refus de l'ancien. Le bouton « Mot de passe oublié ? » indique de contacter le tuteur, sans envoyer de courriel. Un compte sans autorisation `allowed` ne voit aucun document pédagogique ni bouton de modification dans le portail.
9. En cas d'oubli, vérifier l'identité de l'étudiant et utiliser l'utilitaire privé de réinitialisation, fourni séparément avec son guide de configuration. Le tuteur communique le nouveau mot de passe temporaire en privé. Ne pas supprimer/recréer le compte : l'UID doit rester le même.

Documentation Firebase : https://firebase.google.com/docs/auth/web/manage-users ; https://firebase.google.com/docs/auth/admin/manage-users

## 2. Préparation des séances

Dans le portail tuteur :

- Choisir la séance active (1, 2 ou 3), le nombre de places et les équipes, puis verrouiller les équipes. Choisir les capitaines et attribuer les panneaux de la séance ; verrouiller ces attributions. Les panneaux sont numérotés 1–3, 4–6, 7–9 selon la séance.
- Dans **Documents pédagogiques — importation et publication**, importer/ remplacer le PDF de chaque séance puis cocher **Rendre disponible**. Une nouvelle version est privée jusqu'à sa publication. Vérifier la disponibilité du PDF actif avant de déverrouiller le document de travail.
- Dans **Solutionnaires du tuteur — importation privée**, importer les guides LaTeX (`.tex`) correspondants. Ce bloc est ouvert par défaut. Les guides sont enregistrés dans `tutorGuides/s1`, `s2`, `s3` et ne sont pas publiés aux étudiants. Une importation identique n'ajoute pas de révision ; un fichier différent demande une confirmation. Réimporter uniquement en cas de changement du document source.
- Dans **Gestion des archives scientifiques**, importer le catalogue JSON privé des 27 archives dans **Catalogue privé et historique**. Vérifier les crédits, les autorisations et la synchronisation des permissions collaboratives après verrouillage des équipes.

Repères pour les trois guides Astro actuels :

| Séance | Panneaux | Réponses du guide |
|---|---|---:|
| 1 | 1, 2, 3 | 12 |
| 2 | 4, 5, 6 | 11 |
| 3 | 7, 8, 9 | 13 |

Le guide importé est interprété en blocs et formules ; ce n'est pas une compilation LaTeX complète. Le texte source reste la référence éditoriale. Les questions de fermeture demeurent dans les guides, sans mode d'affichage dédié dans le portail.

## 3. Déroulement pédagogique

Le tuteur pilote la séance et son chronomètre, les documents disponibles et les différentes phases. Le portail étudiant suit la phase active. Un bandeau compact reste en haut de la fenêtre pendant le défilement : phase active et chronomètre synchronisé (lecture seule), et bouton d’assistance en phase 6 pour l’équipe autorisée. Le détail des horaires est replié par défaut, accessible sous le bandeau. Le bandeau reste également dans les pleins écrans internes de la synthèse et de la carte ; un plein écran lancé directement dans un contenu externe (iframe) peut le masquer.

- **Phase 6 — Recherche en équipe :** document de travail interactif, rédaction collaborative, archives scientifiques et sauvegarde automatique. Le tuteur dispose d'un suivi de la rédaction collective.
- **Phase 7 — Mise en commun :** synthèse affichée automatiquement sur le portail étudiant et accessible côté tuteur. Le tuteur peut autoriser les corrections du document de travail ; les changements sauvegardés se répercutent dans la synthèse. Sur le portail tuteur, cliquer sur **Ouvrir la synthèse collective** pour déplier le bloc unique (replié par défaut à chaque nouvelle séance ou connexion). Les modes, le suivi et le contenu sont réunis dans ce bloc ; le bouton **Réduire la synthèse collective** le replie sans arrêter les mises à jour. Trois modes :
  - **Synthèse collective** : les réponses des trois équipes.
  - **Mise en commun guidée** : réponses de l'équipe sélectionnée et solutionnaire du panneau réellement attribué.
  - **Solutionnaire seul** : lecture du guide et de ses approfondissements.
  
  Le plein écran tuteur conserve les modes de consultation et les boutons de panneau. L’ouverture et le repli sont propres au portail tuteur, sans modification de la phase ou de la synthèse étudiante. Les cases **Abordée** et leur compteur sont sauvegardés par séance dans `tutorProgress`, liés à la révision du guide. Une nouvelle révision du guide entraîne un nouveau suivi.
  
  Le bouton **Exporter PDF** du tuteur prépare le PDF confidentiel des contributions individuelles de toute la séance active ; le portail étudiant propose son propre PDF de synthèse ordinaire, sans attribution individuelle ni guide. L'analyse de la démarche rédactionnelle est actuellement désactivée dans l'interface.
- **Phase 8 — Carte conceptuelle :** éditeur Draw.io intégré, carte cumulative d'une séance à l'autre et transfert de la main entre le tuteur et les capitaines. Les portions des séances antérieures sont protégées pour les capitaines ; le tuteur conserve la possibilité de les corriger. Vérifier le journal des dernières sauvegardes et utiliser l'export PDF de la carte lorsqu'il est disponible. Trois modes privés au portail tuteur :
  - **Carte collective** (par défaut à chaque entrée en phase 8) : Draw.io éditable lorsque le tuteur a la main, sinon visualisation de la carte enregistrée.
  - **Construction guidée** : carte collective à gauche et référence cumulative jusqu’à la séance active à droite. Une glissière règle la répartition des largeurs sur ordinateur ; sur petit écran les deux vues sont empilées. Le zoom de la référence est indépendant de Draw.io.
  - **Référence seule** : la référence occupe toute la largeur, sans fermer ni recharger l'éditeur collectif. Les modes ne changent pas les droits, les tours ou les sauvegardes ; la carte collective continue à se synchroniser. Le plein écran tuteur conserve les modes et les commandes de transfert ; l'export PDF demeure celui de la carte collective enregistrée.

  La référence est obtenue directement à partir des annexes « Carte conceptuelle de référence » des guides LaTeX déjà vérifiés et importés dans `tutorGuides/sN`, depuis la séance 1 jusqu'à la séance active. Le lecteur fusionne uniquement le concept terminal unique d'une séance avec le concept initial unique de la suivante si leurs intitulés correspondent et que leurs positions permettent une extension sans superposition. La boîte de jonction de la séance précédente est conservée, avec les flèches originales des deux cartes. Si la jonction est ambiguë ou différente, les cartes restent juxtaposées verticalement sans lien inventé ; un message l'indique. Si un guide est manquant, inaccessible ou non interprétable, les autres portions confirmées restent consultables, avec un avertissement. Les guides futurs ne sont jamais affichés. Le bouton **Séance en cours**, à partir de S2, déplace la vue vers le début de la portion active sans changer la carte ni le zoom.  Le lecteur SVG local prend en charge les cartes TikZ avec nœuds à coordonnées absolues, styles usuels, couleurs mélangées, flèches droites et étiquettes. Il reconstruit le dessin : tailles de texte et placement des étiquettes peuvent différer du PDF LaTeX, et les étiquettes inclinées restent horizontales pour la lisibilité. Il ne compile pas LaTeX et n'exécute aucun code du guide. Une syntaxe TikZ non reconnue produit un message dans le volet privé, sans perturber la carte collective ; consulter alors l'annexe PDF originale. Si aucun guide n'est importé, utiliser la rubrique d'importation privée existante. En cas de guide remplacé, le volet se met à jour après confirmation serveur. La référence n'est jamais envoyée à Draw.io, à un service externe ou au portail étudiant ; elle ne figure pas dans les exports ni les archives.

### Outils de conduite et de suivi (V3.4.21)

- **Mode séance :** à l'entrée dans les phases 1 à 8, le repli local « Préparation et configuration » masque les panneaux administratifs (préparation, configuration, équipes, capitaines, attributions et importations) ; le compteur de présences reste visible. La maintenance est aussi repliée. Un clic permet de rouvrir les blocs, sans changer la phase partagée. Retour de la préparation dépliée à l'attente ou à la fin de séance. Les contrôles de travail, le suivi, la synthèse et la carte restent disponibles selon leurs règles habituelles.
- **Carnet de notes pédagogiques :** bloc repliable avec notes générales et trois zones par équipe, limitées à 10 000 caractères chacune. Le sélecteur du carnet permet de consulter/modifier les notes d'une autre séance sans modifier la séance du cours. Sauvegarde après environ une seconde sans saisie, avec état de la sauvegarde et bouton de reprise. Le changement de séance via Configuration attend les notes en attente. Les brouillons locaux restent en mémoire tant que la connexion est ouverte ; en cas de conflit avec un autre onglet, copier le brouillon avant de recharger la version serveur. Les notes sont uniquement accessibles au tuteur via `tutorNotes/s1…s3`.
- **Assistance :** lors de la phase 6, un étudiant d'une équipe verrouillée peut appeler le tuteur. L'état collectif est partagé uniquement avec son équipe et le tuteur ; un seul appel par équipe. Tout membre de l'équipe peut annuler son appel ; le tuteur peut le marquer comme traité. Le panneau fixe de déroulement affiche les trois équipes même en mode réduit, et, pour chaque demande active, le nom affiché à l'inscription, l'heure de la demande (Québec), le temps d'attente indicatif et le bouton Traitée. Le formulaire étudiant indique que le prénom et l'heure sont enregistrés.
  Chaque nouvelle demande acceptée crée dans la même transaction un document partagé `helpRequests/sN-tT` (sans nom ni UID) et une entrée immuable du journal privé `helpJournal/sN/entries/<ID>` (nom, UID, équipe, heure serveur et séance). Les étudiants ne peuvent pas lire les entrées du journal, même les leurs, ni en modifier une ; la création est autorisée uniquement pour leur propre demande et liée à l'écriture valide de l'état collectif. Le carnet affiche ce journal par séance, séparément des notes saisies manuellement, et le PDF/TXT du carnet de l'archive de fin de séance l'inclut. Les entrées restent après traitement ou annulation. Une ancienne demande sans identité peut toujours être close ; aucune identité historique n'est inventée. En quittant la phase 6 les demandes cessent d'être affichées ; un retour en phase 6 crée une nouvelle époque, sans réactiver les anciens appels.
- **Archivage de fin de séance :** en phase 9 (après « Terminer la séance »), un clic télécharge un ZIP confidentiel pour la séance active. Attendre la fin des sauvegardes, demander au capitaine de terminer son tour si nécessaire, puis utiliser le bouton. Le portail vérifie les notes et les brouillons locaux avant de lire les versions serveur, et annule si la séance change. Contenu : synthèse ordinaire PDF/TXT et réponses source JSON, synthèse avec attribution PDF/TXT et historique des sauvegardes TXT, carte cumulative au format .drawio et PDF, questions abordées et carnet privé au format PDF/TXT, LISEZ-MOI de l'archive. Les PDF générés par cet archivage utilisent des pages image (non sélectionnables) avec les équations en notation source ; les TXT/JSON permettent de récupérer le texte. Les boutons PDF interactifs existants conservent leur format actuel. Le PDF de la carte utilise l'export PNG de Draw.io (https://www.drawio.com/docs/reference/embed-mode/). Si Draw.io est indisponible ou si aucune carte n'a été sauvegardée, le ZIP est néanmoins livré avec un avertissement explicite dans l'interface et son LISEZ-MOI, et le .drawio si disponible. Ce n'est pas une sauvegarde complète de Firebase. Conserver le ZIP dans un emplacement privé. Aucun solutionnaire n'est exporté, seulement les titres et états de suivi des questions.

## 4. Confidentialité

Le dépôt GitHub Pages contient uniquement le code et les ressources publiques nécessaires au site. Ne pas y placer les fichiers .tex ou PDF de solutionnaires, le catalogue privé des archives, les données étudiantes, les exports confidentiels ou les identifiants personnels. Importer les documents privés depuis le portail tuteur dans Firebase.

Les règles Firestore distinguent les UID tuteurs et étudiants. Les guides, le suivi Qn, le carnet pédagogique et les journaux de contributions sont réservés au tuteur. L’état collectif des demandes d’assistance est accessible au tuteur et uniquement à l’équipe concernée pendant la phase 6 ; le journal nominatif est réservé au tuteur. Les documents pédagogiques étudiants sont accessibles selon leur publication et les droits configurés. Vérifier les règles avec les deux types de comptes avant emploi réel ; l'absence d'un bouton dans une interface ne suffit pas à assurer la confidentialité. Le suivi des contributions reconstruit les attributions à partir des sauvegardes, et non de chaque frappe ; ce n'est pas une preuve indépendante d'utilisation d'une IA. Informer les étudiants des données collectées et respecter les exigences institutionnelles de conservation et de confidentialité.

Le plein écran tuteur peut montrer des réponses privées ou la carte de référence : ne pas projeter ni partager ce mode à toute la classe. Les exports PDF du tuteur comportant les contributions sont également confidentiels.

## 5. Maintenance et archivage

Le bouton **Sauvegarder les réponses des 3 séances (JSON)** télécharge les réponses collectives enregistrées, par équipe, panneau et champ (faits, hypothèses, résultats), même hors phase 7. Il ne constitue pas une sauvegarde intégrale de Firebase : aucun compte, solutionnaire, historique individuel ou fichier Draw.io n'est inclus. Attendre la fin des sauvegardes avant de télécharger l'archive. Conserver aussi les PDF confidentiels et cartes nécessaires avant toute réinitialisation.

**Réinitialisation pédagogique complète** : opération volontaire et destructive sur le travail des trois séances (équipes, capitaines, attributions, réponses, cartes, journaux, coches pédagogiques, notes, demandes d’assistance et révélations). Les comptes, gabarits et ressources importées sont conservés, et les PDF étudiants sont dépubliés. Fermer les portails étudiants, sauvegarder le travail utile et confirmer uniquement si une remise à zéro complète est souhaitée.

Ne pas recréer `settings/current` ou `teams/*` lors d'une simple mise à jour du code.

## 6. Vérifications avant chaque utilisation réelle

- Connexion tuteur et étudiant avec deux profils ; contrôle des droits et de la présence.
- PDF actif et guide de la bonne séance ; refus de lecture du guide/tutorProgress avec un UID étudiant ou sans authentification dans le simulateur de règles Firestore.
- Équipes, capitaines et panneaux verrouillés ; bon appariement panneau/équipe.
- Phase 6, sauvegarde et réouverture du travail ; phase 7, synchronisation des corrections, trois modes tuteur, plein écran, coches et réouverture.
- PDF étudiant sans guide ni attribution ; PDF tuteur confidentiel avec contributions ; export JSON des trois séances.
- Phase 8, transmission et reprise de la main, centrage de l'éditeur, protection des portions précédentes, continuité de la carte, sauvegardes et export.

**Validations spécifiques V3.4.22.4 :**
- En phase 8 de la séance 1, vérifier « Vue d’ensemble » et « Séance 1 ». Les boutons des séances 2 et 3 doivent être désactivés.
- En phase 8 de la séance 3, vérifier que les quatre boutons cadrent successivement toute la carte, puis chacune des trois portions (sans changer la séance de Configuration). La séance 3 doit être ciblée à la première ouverture.
- Pendant que le tuteur édite, changer de cadrage et vérifier que le diagramme n'est ni rechargé ni remplacé et que les modifications validées sont conservées. Sans modification du contenu, le cadrage seul ne doit pas déclencher de nouvelle révision.
- Donner la main à un capitaine : celui-ci peut recadrer son éditeur, tandis que le tuteur et les autres étudiants peuvent recadrer la carte en lecture seule. Vérifier la protection des séances antérieures, et le retour de la main au tuteur.
- En construction guidée puis plein écran tuteur, vérifier que les quatre boutons restent disponibles dans le volet de la carte collective. En cas de repère absent ou de commande non reconnue, vérifier que la carte est toujours utilisable grâce à son zoom natif.
- Vérifier les points de restauration, les sauvegardes automatiques et le PDF sans changer les règles Firebase.

**Validations spécifiques V3.4.22.3 :**
- Entrer en phase 8, attendre la sauvegarde du gabarit, puis ouvrir le volet « Points de restauration » : un point de début avec révision et horodatage doit apparaître. Avec une séance déjà en phase 8 au déploiement, créer un point manuel.
- Modifier la carte, attendre la sauvegarde, transférer la main à un capitaine, puis la reprendre. Un point doit apparaître pour chaque changement de main. En cas de transfert forcé, il ne contient que le dernier état enregistré.
- Avec la main au tuteur, choisir un point antérieur, télécharger sa copie Draw.io, puis restaurer après confirmation. Vérifier la nouvelle révision et le rechargement de la carte sur le portail des étudiants. Restaurer ensuite le point « Avant restauration » pour annuler cette opération.
- Vérifier que le bouton Restaurer est désactivé lorsque le capitaine a la main, que les points de la séance précédente sont séparés, et qu'une restauration ancienne est refusée si une carte cumulative ultérieure existe déjà.
- Terminer la séance (phase 9), puis revenir en phase 8 pour confirmer que le point « Fin de séance » a bien été enregistré.
- Dans le simulateur Firestore, vérifier le refus de lecture/création d'un point par un UID étudiant ainsi que le refus d'une modification d'un point existant. Ne pas effectuer de réinitialisation globale sur une classe en activité.

**Validations spécifiques V3.4.22.2 :**
- En phase 7, les points de vigilance de la carte ne s'affichent pas. En phase 8, ouvrir « Points de vigilance » : les relations et critères de la séance active apparaissent. Vérifier S1, S2 et S3.
- Cocher un point, actualiser la page après enregistrement : la coche est conservée. Basculer entre les séances : chacune a ses propres coches. Vérifier également la réinitialisation des seules coches.
- Tester les trois modes, puis le plein écran tuteur ; le volet de vigilance reste accessible et n'interrompt pas Draw.io ni le transfert de la main. Les étudiants ne voient ni les points ni les coches.
- Dans le simulateur des règles Firestore, un UID étudiant ne doit pouvoir ni lire ni écrire `tutorMapProgress/s1`. Un tuteur doit pouvoir lire ; les écritures sont refusées hors phase 8, lors de la réinitialisation ou si la révision du guide ne correspond plus.
- Vérifier que les règles de phase 7, la carte collective et son export PDF sont inchangés.

**Validations spécifiques V3.4.22.1.2 :**
- En phase 8, vérifier que chaque référence contient toutes les portions attendues (S1, S1+S2, S1+S2+S3). Aucun contenu des séances futures ne doit apparaître.
- Les concepts « Une planète habitable » et « Apparition possible de la vie » ne doivent pas être dupliqués dans la carte cumulative. Vérifier la continuité des flèches et le bouton « Séance en cours » dans les deux modes avec référence.
- Si un guide manque, vérifier que les portions confirmées restent disponibles avec l'avertissement. La carte collective reste indépendante et le portail étudiant inchangé.

**Validations spécifiques V3.4.22.1 :**
- Pour chacune des trois séances, passer en phase 8 et vérifier que « Carte collective » est sélectionné initialement. Ouvrir « Construction guidée » et vérifier l'orientation, les couleurs, les flèches pleines/pointillées et les séances incluses dans la référence cumulative.
- Avec Draw.io éditable, modifier et valider une boîte, basculer vers « Référence seule », puis revenir à la carte collective. Vérifier la conservation de la modification et la sauvegarde. Essayer le zoom de la référence et la glissière de largeur.
- En mode guidé et en plein écran, céder la main au capitaine, vérifier que le volet collectif est en lecture seule et que la référence reste présente ; reprendre la main. Vérifier que le capitaine et les autres étudiants ne voient que la carte collective.
- Vérifier que l'export PDF n'inclut jamais la référence. Changer de séance, quitter la phase 8 et se déconnecter : la référence doit disparaître ; le mode doit revenir à « Carte collective » à la prochaine ouverture. En l'absence de guide, les fonctions collectives doivent rester utilisables.
- Vérifier qu'un compte étudiant n'a pas accès à `tutorGuides/s1`, `s2`, `s3` avec les règles Firestore déjà en vigueur. Ne publier aucun guide ou corrigé dans GitHub.

**Validations spécifiques V3.4.21 et V3.4.21.1 :**
- Carnet : écrire dans les quatre zones, attendre « Notes enregistrées », actualiser, changer la séance consultée dans le carnet et revenir ; vérifier que les notes restent privées. Tester hors connexion, reprise et conflit de deux fenêtres (aucune écriture ne doit écraser une révision concurrente).
- Assistance : trois étudiants de deux équipes, phase 6. Demander avec un étudiant et vérifier l'état avec l'autre membre de la même équipe ; l'autre équipe conserve son propre état. Traiter côté tuteur, demander de nouveau, annuler côté étudiant. Passer en phase 7 puis revenir en 6 ; anciennes demandes non réactivées. Les droits Firestore doivent refuser les lectures/écritures sur `tutorNotes/s1` pour un UID étudiant, sur `helpRequests/s1-t2` pour un membre de l'équipe 1 et les écritures sur les demandes hors de la phase 6 ; un UID non authentifié doit être refusé. Tester la création et résolution légitime dans le simulateur avec les données de configuration/équipe présentes.
- Journal : en phase 6, vérifier que l'appel apparaît avec le prénom et l'heure dans le panneau fixe, ouvert et réduit. Vérifier que le journal du carnet contient l'entrée avec équipe, nom, date et heure, y compris après traitement et actualisation, sans altération des notes manuelles. Faire une nouvelle demande avec un autre membre de la même équipe ; deux entrées distinctes doivent exister. Le sélecteur du carnet sépare les séances. Vérifier l'export du carnet de fin de séance. Les règles doivent refuser un GET/LIST étudiant sur `helpJournal/s1/entries` (y compris sa propre entrée), une création isolée sans l'écriture correspondante de `helpRequests`, une usurpation du nom ou UID ou un appel sans son entrée de journal. Vérifier aussi la fermeture d'une ancienne demande créée en V3.4.21.
- Mode séance : démarrer, vérifier que la préparation est réduite, rouvrir manuellement, changer de phase, vérifier qu'elle reste ouverte si choisie ; vérifier le compteur de présence et les commandes de phase. Terminer et vérifier que la préparation se rouvre.
- Archivage : terminer une séance de démonstration contenant réponses, notes, coches et carte ; ouvrir le ZIP, vérifier chaque PDF et chaque compagnon texte, la révision de carte et les noms/horaires des contributions. Vérifier que les réponses ne comportent ni solutionnaire ni données de l'autre séance. Si Draw.io ne répond pas, vérifier l'avertissement et la présence du .drawio. Vérifier le blocage ou l'annulation en cas de changement de session ou notes non enregistrées.
- Sur des données de démonstration uniquement, effectuer la réinitialisation pédagogique complète et confirmer que les notes, demandes et journaux d’assistance des trois séances sont supprimés avec les autres données de travail. Ne jamais utiliser ce test en présence de données étudiantes à conserver.

Les correctifs sont vérifiés localement par des contrôles de syntaxe et des simulations lorsque cela est possible. Valider le fonctionnement dans Chrome avec le projet Firebase réel après chaque déploiement.

## 7. Documentation

Ce README est la documentation de référence de la version actuelle. Les anciens fichiers `LIRE-MOI-V3.4.20.*.md` peuvent être supprimés du dépôt ; leur historique reste consultable dans les anciens commits. À chaque mise à jour, mettre à jour ce README plutôt que créer un nouvel historique de fichiers LIRE-MOI.
