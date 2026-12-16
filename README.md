# ECO5063 — Astrophysique

**Version actuelle : V3.4.20.4.6**

Portail d'apprentissage par problèmes (APP / PROSIT) pour le cours ECO5063 à l'Université du Québec en Outaouais : trois séances, trois équipes, neuf panneaux de recherche et une carte conceptuelle cumulative. Le site est hébergé sur GitHub Pages et utilise Firebase pour l'authentification, les documents, les échanges collaboratifs et les présences.

- [Portail étudiant](https://dlagroisphd.github.io/ECO5063-Astro/)
- [Portail tuteur](https://dlagroisphd.github.io/ECO5063-Astro/admin.html)

## 1. Déploiement et mises à jour

Le dépôt `ECO5063-Astro` contient les fichiers du site, à sa racine, ainsi que le dossier `diagram-templates`. Dans GitHub, **Settings → Pages**, sélectionner le déploiement depuis la branche `main`, dossier `/ (root)` (si ce mode est utilisé). Aucun serveur applicatif, compilation ou installation Node.js n'est nécessaire.

Pour une mise à jour incrémentale, ajouter/remplacer uniquement les fichiers livrés dans le ZIP, sans effacer les autres fichiers de l'application. Faire un commit, attendre la fin du déploiement GitHub Pages, puis actualiser le portail avec Ctrl+F5. Les règles Firebase doivent être publiées séparément lorsqu'une version les modifie ; un commit GitHub ne les publie pas.

**V3.4.20.4.6 :** le bloc de synthèse repliable côté tuteur reprend exactement le titre, le bouton et les espacements du bloc de suivi de la rédaction collective. Aucun changement Firebase par rapport à V3.4.20.4.5, aucune réimportation de document. Cette livraison est un correctif incrémental et ne remplace pas à elle seule toutes les versions antérieures.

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

6. Créer les comptes étudiants autorisés dans Authentication avec leur courriel institutionnel et un mot de passe individuel. Pour chaque compte, créer le document `allowed/<UID étudiant>` dans Firestore (par exemple champ chaîne `role: etudiant`). L'autorisation repose sur l'existence de ce document ; ne pas ajouter les UID étudiants à `admins`. Le prénom/nom affiché à l'inscription est stocké dans `members/<UID>` (champs `name`, `team`).
7. Importer les documents et archives privés depuis le portail tuteur, puis effectuer les vérifications de la section 6 avant le début des séances.

Pour vérifier plusieurs rôles sur un même ordinateur, utiliser des profils de navigateur distincts (ou une session privée séparée). Les onglets ordinaires d'un même profil peuvent partager la session Firebase et provoquer des changements de compte. Les étudiants n'ont pas besoin d'une fenêtre privée pour leur utilisation habituelle.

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

Le tuteur pilote la séance et son chronomètre, les documents disponibles et les différentes phases. Le portail étudiant suit la phase active.

- **Phase 6 — Recherche en équipe :** document de travail interactif, rédaction collaborative, archives scientifiques et sauvegarde automatique. Le tuteur dispose d'un suivi de la rédaction collective.
- **Phase 7 — Mise en commun :** synthèse affichée automatiquement sur le portail étudiant et accessible côté tuteur. Le tuteur peut autoriser les corrections du document de travail ; les changements sauvegardés se répercutent dans la synthèse. Sur le portail tuteur, cliquer sur **Ouvrir la synthèse collective** pour déplier le bloc unique (replié par défaut à chaque nouvelle séance ou connexion). Les modes, le suivi et le contenu sont réunis dans ce bloc ; le bouton **Réduire la synthèse collective** le replie sans arrêter les mises à jour. Trois modes :
  - **Synthèse collective** : les réponses des trois équipes.
  - **Mise en commun guidée** : réponses de l'équipe sélectionnée et solutionnaire du panneau réellement attribué.
  - **Solutionnaire seul** : lecture du guide et de ses approfondissements.
  
  Le plein écran tuteur conserve les modes de consultation et les boutons de panneau. L’ouverture et le repli sont propres au portail tuteur, sans modification de la phase ou de la synthèse étudiante. Les cases **Abordée** et leur compteur sont sauvegardés par séance dans `tutorProgress`, liés à la révision du guide. Une nouvelle révision du guide entraîne un nouveau suivi.
  
  Le bouton **Exporter PDF** du tuteur prépare le PDF confidentiel des contributions individuelles de toute la séance active ; le portail étudiant propose son propre PDF de synthèse ordinaire, sans attribution individuelle ni guide. L'analyse de la démarche rédactionnelle est actuellement désactivée dans l'interface.
- **Phase 8 — Carte conceptuelle :** éditeur Draw.io intégré, carte cumulative d'une séance à l'autre et transfert de la main entre le tuteur et les capitaines. Les portions des séances antérieures sont protégées pour les capitaines ; le tuteur conserve la possibilité de les corriger. Vérifier le journal des dernières sauvegardes et utiliser l'export PDF de la carte lorsqu'il est disponible.

## 4. Confidentialité

Le dépôt GitHub Pages contient uniquement le code et les ressources publiques nécessaires au site. Ne pas y placer les fichiers .tex ou PDF de solutionnaires, le catalogue privé des archives, les données étudiantes, les exports confidentiels ou les identifiants personnels. Importer les documents privés depuis le portail tuteur dans Firebase.

Les règles Firestore distinguent les UID tuteurs et étudiants. Les guides, le suivi Qn et les journaux de contributions sont réservés au tuteur. Les documents pédagogiques étudiants sont accessibles selon leur publication et les droits configurés. Vérifier les règles avec les deux types de comptes avant emploi réel ; l'absence d'un bouton dans une interface ne suffit pas à assurer la confidentialité. Le suivi des contributions reconstruit les attributions à partir des sauvegardes, et non de chaque frappe ; ce n'est pas une preuve indépendante d'utilisation d'une IA. Informer les étudiants des données collectées et respecter les exigences institutionnelles de conservation et de confidentialité.

Le plein écran tuteur peut montrer des réponses privées : ne pas projeter ni partager ce mode à toute la classe. Les exports PDF du tuteur comportant les contributions sont également confidentiels.

## 5. Maintenance et archivage

Le bouton **Sauvegarder les réponses des 3 séances (JSON)** télécharge les réponses collectives enregistrées, par équipe, panneau et champ (faits, hypothèses, résultats), même hors phase 7. Il ne constitue pas une sauvegarde intégrale de Firebase : aucun compte, solutionnaire, historique individuel ou fichier Draw.io n'est inclus. Attendre la fin des sauvegardes avant de télécharger l'archive. Conserver aussi les PDF confidentiels et cartes nécessaires avant toute réinitialisation.

**Réinitialisation pédagogique complète** : opération volontaire et destructive sur le travail des trois séances (équipes, capitaines, attributions, réponses, cartes, journaux, coches pédagogiques et révélations). Les comptes, gabarits et ressources importées sont conservés, et les PDF étudiants sont dépubliés. Fermer les portails étudiants, sauvegarder le travail utile et confirmer uniquement si une remise à zéro complète est souhaitée.

Ne pas recréer `settings/current` ou `teams/*` lors d'une simple mise à jour du code.

## 6. Vérifications avant chaque utilisation réelle

- Connexion tuteur et étudiant avec deux profils ; contrôle des droits et de la présence.
- PDF actif et guide de la bonne séance ; refus de lecture du guide/tutorProgress avec un UID étudiant ou sans authentification dans le simulateur de règles Firestore.
- Équipes, capitaines et panneaux verrouillés ; bon appariement panneau/équipe.
- Phase 6, sauvegarde et réouverture du travail ; phase 7, synchronisation des corrections, trois modes tuteur, plein écran, coches et réouverture.
- PDF étudiant sans guide ni attribution ; PDF tuteur confidentiel avec contributions ; export JSON des trois séances.
- Phase 8, transmission et reprise de la main, centrage de l'éditeur, protection des portions précédentes, continuité de la carte, sauvegardes et export.

Les correctifs sont vérifiés localement par des contrôles de syntaxe et des simulations lorsque cela est possible. Valider le fonctionnement dans Chrome avec le projet Firebase réel après chaque déploiement.

## 7. Documentation

Ce README est la documentation de référence de la version actuelle. Les anciens fichiers `LIRE-MOI-V3.4.20.*.md` peuvent être supprimés du dépôt ; leur historique reste consultable dans les anciens commits. À chaque mise à jour, mettre à jour ce README plutôt que créer un nouvel historique de fichiers LIRE-MOI.
