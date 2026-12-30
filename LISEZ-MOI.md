# Plateforme de notification des cas — Bénin

Site statique (GitHub Pages) + serveur Google Apps Script qui enregistre tout dans votre Google Sheet.

## Contenu
| Fichier | Rôle |
|---|---|
| `index.html`, `assets/` | Le site (à déposer dans GitHub) |
| `assets/config.js` | **Seule ligne à modifier** : `API_URL` |
| `Code.gs` | Le serveur (à coller dans Apps Script) |

## Installation (≈ 10 minutes)

### 1. Serveur
1. Ouvrez le Google Sheet de réception → **Extensions > Apps Script**.
2. Remplacez le contenu par `Code.gs`. Vérifiez `SPREADSHEET_ID` (déjà renseigné) et, si vous voulez, `ADMIN_INITIAL` (téléphone et mot de passe du premier administrateur).
3. Choisissez la fonction **`installer`** → **Exécuter** → acceptez les autorisations. Les onglets `Utilisateurs`, `FormationsSanitaires`, `Fiches`, `Rapports` et `F_…` (un par type de fiche) sont créés.
4. **Déployer > Nouveau déploiement > Application Web** — Exécuter en tant que : *Moi* — Accès : *Tout le monde*. Copiez l’URL qui se termine par `/exec`.
5. Collez cette URL dans `assets/config.js` (`API_URL`).

### 2. Site
Déposez tout le dossier dans un dépôt GitHub → **Settings > Pages** → branche `main`, dossier `/ (root)`.

### 3. Premier usage
1. Connectez-vous avec le compte administrateur (identifiant `0100000000`, mot de passe provisoire envoyé à anssp.gouv.bj@gmail.com) et **changez le mot de passe** (Mon compte).
2. **Formations sanitaires** : ajoutez-les une à une ou importez une liste (Département ; Zone sanitaire ; Commune ; Nom ; Type ; Secteur).
3. **Comptes** : créez un compte par agent (téléphone + mot de passe, bouton « Générer ») rattaché à sa formation sanitaire.

## Fonctionnement
- **Agent** : choisit la fiche (1_BJ à 10_BJ), la remplit ; la semaine épidémiologique est déduite de la date de notification (semaine ISO, lundi → dimanche).
- **Rapport hebdomadaire (12_BJ)** : les cas notifiés par fiche sont **comptés automatiquement** (suspects, décès, confirmés × < 5 ans / ≥ 5 ans × M / F, décès maternels, néonatals…). L’agent saisit seulement les lignes sans fiche : COVID-19, MAPI, asthme, HTA, varicelle, diphtérie, gale, bilharziose, near miss, flambées, paludisme. Cases vides = 0 ; bouton « Rien à signaler » quand il n’y a rien. Une fiche ajoutée, modifiée ou supprimée après la soumission met le rapport à jour.
- **Administrateur** : suivi des rapports reçus / manquants par semaine et par territoire, liste des notifications, synthèse (sur une ou plusieurs semaines) avec export CSV, gestion des formations sanitaires et des comptes.
- **Dans le Sheet** : `Fiches` (une ligne par fiche, résumé) ; `F_maladie`, `F_pfa`… (toutes les rubriques de chaque fiche, une colonne par rubrique) ; `Rapports` (un rapport par formation sanitaire et par semaine).

## Règles de comptage à valider
- **Suspects** = tous les cas notifiés (suspects, probables et confirmés) ; **Confirmés** = sous-ensemble confirmé ; **Décès** = cas décédés. Les fiches exclues (PFA écartée, tétanos écarté) ne sont pas comptées.
- Rage : « Cas de rage humaine » → ligne *Rage* ; morsure par un chien → *Morsure de chien* ; serpent ou insecte → *Envenimation* ; autre animal → *Autres*.
- FHV : Lassa, Ebola, Marburg, dengue, chikungunya ont leur ligne ; les autres FHV, syphilis, lèpre, pian, ulcère de Buruli et « autre maladie » vont dans *Autres*.
- Décès : maternel et néonatal viennent des fiches 3_BJ / 4_BJ ; les autres décès (02_BJ) sont répartis par âge (< 1 an, < 5 ans, ≥ 5 ans). Les décès maternels comptent aussi dans « ≥ 5 ans ».
- Paludisme, femmes enceintes : deux cases (cas confirmés, décès) par ligne.

## Nouveautés (version 2)
- **Mots de passe visibles** de l’administrateur : colonne `MotDePasse` du Sheet (onglet `Utilisateurs`) et écran *Comptes* (boutons Voir / Copier / modification). Les comptes créés avant cette version affichent « Non enregistré » : définissez-leur un nouveau mot de passe.
- **Mon compte** : icône de profil, nom, prénom, qualification, **signature** (image) et **cachet du centre** (image partagée par les agents de la formation sanitaire, colonne `Cachet` de `FormationsSanitaires`).
- **Rapport hebdomadaire** : *Brouillon* → *Validé*. À la validation, la date et l’heure, le nom, la signature et le cachet sont enregistrés. Toujours modifiable ensuite (revalidation). Bouton **Imprimer / PDF** (choisir « Enregistrer au format PDF »). Seuls les rapports validés comptent dans le suivi et la synthèse.
- **Fiche MAPI** ajoutée (calquée sur la fiche papier) ; la ligne « MAPI ou Effets Indésirable » du rapport est calculée à partir de ces fiches.
- **Fiche 1_BJ** : COVID-19, varicelle, diphtérie, gale et bilharziose urinaire s’y notifient ; leurs lignes du rapport sont calculées. Données agrégées saisies à la main : asthme, HTA, paludisme, flambées, near miss.
- **Impression des fiches** : fiche remplie ou fiche vierge à compléter à la main (champs en pointillés).
- Après avoir collé le nouveau `Code.gs`, exécutez de nouveau `installer`, puis **Déployer > Gérer les déploiements > Modifier > Nouvelle version**.

## Nouveautés (version 3)
- **Trois rôles** : Administrateur ; **Point focal** (valide le rapport du centre et crée l’équipe de son centre dans « Mon équipe ») ; **Acteur** (notifie). Les anciens comptes « agent » deviennent automatiquement points focaux.
- **Services** (maternité, dispensaire, pédiatrie…) créés par le point focal (ou l’administrateur : bouton *Services* dans Formations sanitaires). Un acteur rattaché à un service ne voit que les fiches et données de son service ; sans service, il voit le centre. Un service peut avoir plusieurs acteurs, un centre plusieurs services.
- **Rapports** : chaque service a son rapport hebdomadaire ; le rapport du centre compile tous les services. Le point focal valide celui du centre (date et heure, nom, signature, cachet).
- **Données agrégées** : saisies dans *Notifier un cas > Données agrégées* (paludisme ; asthme, HTA, near miss, flambées), au format du canevas, en brouillon puis validées. Seules les données validées entrent dans les rapports.
- **Impression du rapport sur une seule page** (A4 portrait, réduction automatique si besoin).
- Feuilles ajoutées au classeur : `Services` et `Agregats` (créées automatiquement) ; colonnes `ServiceId`/`ServiceNom` ajoutées aux feuilles existantes. Après avoir collé le nouveau `Code.gs` : exécuter `installer`, puis *Déployer > Gérer les déploiements > Nouvelle version*.

## Nouveautés (version 4)
- **Tableau de bord** : promptitude (rapport validé au plus tard le lundi suivant la semaine, avant 10 h, première validation retenue) et complétude. Le compte département voit uniquement les zones sanitaires de son département (taux par zone et par semaine, sans détail des formations sanitaires). Le RCSE voit toutes les formations sanitaires ; le point focal voit son centre et chacun de ses services.
- **Archives** : rapports et fiches dans des dossiers séparés, la plus récente en premier. RCSE : formation sanitaire puis semaine puis cas ; point focal : service puis semaine ; acteur : semaine.
- **N° EPID** : saisi par le point focal ou le RCSE dans la fiche (après la saisie dans le DHIS2).
- **Investigations** (RCSE) : regroupe plusieurs cas, avec photos et documents conservés dans un dossier privé de votre Google Drive, et un rapport d’investigation imprimable (canevas provisoire, à remplacer par le vôtre).
- **Courbes épidémiques** : histogramme hebdomadaire par affection (cas et décès), pour le centre, le point focal ou la zone sanitaire, d’après les fiches.
- Après avoir collé le nouveau `Code.gs`, exécutez `installer` : Google demandera l’autorisation d’accès à Google Drive (nécessaire aux photos et documents). Puis nouvelle version du déploiement.

## Contrôle total des comptes par l’administrateur
- L’écran *Comptes* et l’onglet `Utilisateurs` du Sheet affichent identifiant (téléphone) et mot de passe de tout le monde.
- Tout ce que vous modifiez dans le Sheet (mot de passe, téléphone, rôle, `Actif` = Oui/Non, nom, service…) est pris en compte tout de suite par la plateforme, et inversement. Vous pouvez aussi **ajouter une ligne** à la main (Nom, Telephone, Role = ADMIN / FOCAL / ACTEUR, FSId, MotDePasse) : le compte fonctionne à la première connexion.
- Les anciens comptes dont le mot de passe n’était pas visible le deviennent à leur prochaine connexion.

## Sécurité
Les mots de passe sont conservés en clair dans le Sheet à la demande de l’administration : limitez strictement le partage du classeur. 
Mots de passe stockés hachés (SHA-256 + sel), session de 12 h, blocage après 8 échecs de connexion. Un agent ne voit que sa formation sanitaire.

## Application mobile (PWA) et logo
- Le logo se trouve dans `assets/icons/` (icônes 192/512 px, icône « maskable » Android, `apple-touch-icon`, favicons, `logo.png`). Il s’affiche sur l’écran de connexion et dans l’en-tête.
- `manifest.webmanifest` et `sw.js` rendent le site **installable** comme une application : plein écran, icône sur l’écran d’accueil, interface chargée même avec un réseau instable (les envois à Google Sheets nécessitent toujours une connexion).
- **Android (Chrome)** : menu ⋮ > *Installer l’application*. **iPhone (Safari)** : Partager > *Sur l’écran d’accueil*.
- Pour changer le logo plus tard : remplacez les fichiers de `assets/icons/` en gardant les mêmes noms. Si l’ancienne icône reste affichée, augmentez `VERSION` dans `sw.js`.
- **Invitation d’installation automatique** (`assets/installer.js`) : à chaque ouverture, tant que l’application n’est pas installée, une fenêtre propose « Installer l’application » (Android, Chrome, Edge) ou explique comment l’ajouter à l’écran d’accueil (iPhone / iPad). Elle ne s’affiche plus une fois l’application installée. Les navigateurs interdisent d’installer sans un clic de l’utilisateur ; Firefox sur ordinateur ne propose pas l’installation.

## Impression du rapport hebdomadaire : canevas 12_BJ à l’identique
- **Imprimer / PDF** produit maintenant le canevas officiel *12_BJ — Rapport hebdomadaire des maladies ou événements sous surveillance (V14.11.2025)* : une page A4 portrait, mêmes libellés, mêmes colonnes, mêmes cases grisées et mêmes couleurs (en-têtes saumon, cases grises, version en rouge). Code : `assets/canevas.js` et fin de `assets/style.css`.
- L’en-tête (département, zone sanitaire, commune, formation sanitaire, semaine et dates du lundi au dimanche) est rempli automatiquement ; le nom, la qualification, la signature, le cachet et la date de validation s’ajoutent en bas, dans les espaces libres du canevas.
- Dans la fenêtre d’impression, laissez les **marges sur « Aucune »**, l’échelle à **100 %** et cochez **« Graphiques d’arrière-plan »** si le navigateur le propose (sinon les couleurs ne s’impriment pas). Police d’origine : Tw Cen MT (installée avec Office) ; à défaut, Arial est utilisée.

## Sigles des zones sanitaires
- Menu administrateur **Zones sanitaires** : la liste des zones est construite à partir des formations sanitaires ; saisissez le **sigle** de chaque zone (ex. DAA), puis *Enregistrer les sigles*. Ils sont mémorisés dans l’onglet `ZonesSanitaires` du Sheet (créé automatiquement).
- Le sigle s’imprime à la place du nom complet dans le champ **Zone sanitaire** du rapport hebdomadaire 12_BJ. Une zone sans sigle garde son nom complet.
- Mise à jour du serveur : collez le nouveau `Code.gs`, exécutez `installer`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version*.

## Nouveautés (version 5)
- **Panneau latéral gauche** : tous les onglets sont dans un menu vertical (groupes Surveillance / Investigation / Administration), réductible en icônes (bouton « < » en bas). Sur téléphone, il devient un tiroir ouvert par le bouton ☰.
- **Suivi hebdomadaire** : année, semaine, département, zone sanitaire et commune tiennent sur une seule ligne, avec les compteurs. La barre est flottante et se replie quand on défile ; l’en-tête du tableau reste visible dessous.
- **Rapport d’investigation = canevas ANSSP/DSER/SSIM (V15.03.2022)** : le formulaire d’investigation (6 onglets) collecte les champs du canevas (couverture, équipe, introduction, objectifs, méthodes, résultats, auto-évaluation, conclusions, actions) ; **Imprimer / PDF** génère le document (couverture, sections I à VII, signatures, annexes : liste linéaire et photos).
  - Calculés automatiquement à partir des cas rattachés : courbe des cas/décès par semaine, classification, statut vaccinal, sexe, âge (<1, 1-5, 6-10, 11-15, >15 ans), signes cliniques, cas index, liste linéaire. Chaque valeur peut être corrigée à la main.
  - Taux d’attaque et létalité par localité : saisir la population ; bouton « Pré-remplir depuis les cas ».
  - Auto-évaluation : intervalles calculés entre Date 1 et Date 2 (en rouge si l’objectif n’est pas respecté).
- Mise à jour du serveur : collez le nouveau `Code.gs` (colonne `Donnees` ajoutée à `Investigations`), exécutez `installer`, puis *Déployer > Gérer les déploiements > Nouvelle version*. Les anciennes investigations sont reprises (Contexte → Introduction, etc.).

### Investigation : textes générés automatiquement (v5, suite)
Le formulaire suit le déroulement réel d’une investigation :
1. **Identification** (remplie aussi à partir des cas cochés) et équipe.
2. **Cas** : les cas déjà notifiés sont filtrés par maladie et par semaines d’enregistrement, puis cochés. Âge, sexe, signes, statut vaccinal, lieu et dates sont repris des fiches.
3. **Constats** : cases à cocher pour ce qui ne figure pas dans les fiches (communauté, formation sanitaire, surveillance et laboratoire, + éléments propres à la maladie), recherche active, échantillons.
4. **Mesures prises** : propositions selon la maladie (rougeole, choléra, méningite, fièvre jaune, FHV, mpox, rage, PFA, tétanos néonatal, diphtérie, autres).
5. **Résultats** et 6. **Auto-évaluation** (tableaux calculés).
7. **Textes et conclusion** : introduction/contexte, objectifs, méthodes, constats, mesures, conclusion et recommandations/actions sont **générés automatiquement** ; chaque texte reste modifiable (« Régénérer » rétablit le texte automatique).
Les catalogues de constats, mesures et recommandations sont dans `assets/inv-textes.js` (faciles à compléter ou corriger). Mise à jour du serveur : nouveau `Code.gs` (paramètre `avecData` de `listFiches`).

## Nouveautés (version 6) — fiches rendues comme au stylo bleu sur le papier officiel
- **Chaque fiche (1_BJ, 02_BJ, 3_BJ, 4_BJ, 05_BJ, 06_BJ, 07_BJ, 08_BJ, 09_BJ, 10_BJ et MAPI)** s’affiche et s’imprime sur le **canevas officiel (PDF du Ministère)** : les données sont posées dessus en **écriture manuscrite bleue**, croix tracées à la main dans les cases, codes numériques dans les cases à code, dates dans les « /__/__/____/ ». Rendu identique à l’écran et à l’impression (A4, une page par page du canevas).
- **Boutons** : *Aperçu papier (stylo bleu)* et *Imprimer la fiche* dans la fiche ; bouton **Papier** dans les listes et les archives (ouvre la fiche telle qu’imprimée) ; *Fiche vierge (manuscrit)* imprime le canevas vide.
- **Rapport hebdomadaire 12_BJ** : valeurs (chiffres, en-tête) en écriture bleue manuscrite sur le canevas.
- **Fiche MAPI** : rendue aussi sur le scan officiel « Fiche de notification des effets indésirables… » (tableau des produits suspects compris).
- N° EPID, semaine, année, signature de l’agent et cachet du centre sont repris automatiquement.
- Fichiers ajoutés : `assets/fiches/` (fonds des canevas), `assets/layouts.js` (position des champs), `assets/fiche-papier.js` (rendu), `assets/fonts/` (police manuscrite). Aucune mise à jour du serveur (`Code.gs`) n’est nécessaire.
- Réglage d’un champ mal placé : modifier ses coordonnées (en points PDF, origine en haut à gauche) dans `assets/layouts.js`.

## Codes CIM dans les causes de décès (version 8)
- Fiche **02_BJ (autres décès)** : « Principale cause » et « Cause secondaire » deviennent un champ de **recherche CIM** : on tape le nom de la maladie (ex. *paludisme*) ou le code (ex. *B54*), on choisit dans la liste, et le **code est enregistré avec le libellé** puis **imprimé automatiquement dans la case « CIM »** de la fiche.
- La liste (`assets/cim.js`, 186 codes **CIM-10 de l’OMS** courants en surveillance au Bénin) n’est **pas la classification complète** : un code absent peut être saisi librement (ex. `K80`). Pour l’étendre, ajouter des lignes `['code','libellé']` dans ce fichier.
- Les fiches 3_BJ et 4_BJ gardent leurs codes 1 à 9 imprimés sur le canevas (causes de la liste du Ministère).

## Inscription par lien de service (version 9)
- **Un lien = un service d'une seule formation sanitaire.** Le point focal (Mon équipe > Services) ou l'administrateur (Formations sanitaires > Services) clique sur **Lien d'inscription** à côté du service et l'envoie aux personnes de ce service. Ce lien n'est pas celui du point focal et ne permet de s'inscrire dans aucun autre service ni aucune autre structure ; le formulaire n'affiche ni liste de structures ni liste de services.
- Les anciens liens (lien du point focal, lien par commune) et le bouton « Créer un compte » de l'écran de connexion sont supprimés.
- En ouvrant le lien, la personne choisit sa **fonction** :
  - **Surveillant de pavillon / chef de service** : renseigne le rapport hebdomadaire du service (données agrégées, validation) et notifie les cas ;
  - **Agent** : collecte seulement les fiches de notification.
- Le compte reste « En attente » jusqu'à son acceptation par le point focal (ou l'administrateur) dans la liste des comptes.
- Ces droits sont maintenant **contrôlés aussi par le serveur** : un agent ne peut ni saisir de données agrégées ni enregistrer ou valider le rapport, même en contournant l'écran.
- Correction : les liens par service échouaient côté serveur (erreur de variable `sv` dans `structures_`).
- Mise à jour : collez le nouveau `Code.gs`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version* ; redéposez le site dans GitHub.

## Nouveautés (version 5)
- **Lien d'un service** : chaque service a son propre lien. Il ouvre toujours la page de connexion de ce service (même si une autre personne est déjà connectée dans le navigateur). Un compte déjà créé se connecte et n'entre que dans ce service (un compte d'un autre service, un point focal ou l'administrateur sont refusés avec un message clair). Sans compte : bouton « m'inscrire », centre et service imposés par le lien.
- **Méningite — cas probable** (définition de cas), un seul critère suffit (OU) : *tout cas suspect avec LCR* : aspect trouble, opaque ou purulent, **ou** > 10 leucocytes/mm³, **ou** bactérie vue au Gram ; *chez le nourrisson (< 1 an)* : > 100 leucocytes/mm³, **ou** 10 à 100 leucocytes/mm³ avec protéines > 100 mg/dl ou glucose < 40 mg/dl. Le laboratoire saisit : aspect, leucocytes, globules rouges, protéines (mg/dl), glucose (mg/dl), Gram. Seuls les cas probables entrent dans le rapport hebdomadaire ; tant que les résultats sont incomplets, le cas reste « en attente ».
- Après avoir collé le nouveau `Code.gs` : **Déployer > Gérer les déploiements > Nouvelle version**. Le site publie ensuite la nouvelle version (`sw.js` passé à `notif-v29`).

## Notification hors connexion (version 10)
- **Chaque acteur peut notifier sans réseau** (agent, surveillant de pavillon, point focal). Si la connexion manque au moment d'« Enregistrer la fiche », la fiche est gardée **sur l'appareil** (IndexedDB) et un bandeau indique « N fiche(s) en attente d'envoi ».
- **Synchronisation automatique** : dès que le réseau revient (ou à l'ouverture / au retour sur l'application, ou toutes les 30–60 s), les fiches sont envoyées dans l'ordre de saisie. Le bouton *Envoyer maintenant* force l'envoi. Une fois reçues dans le Google Sheet, elles apparaissent chez le point focal, le RCSE et l'administrateur, et le rapport hebdomadaire est recalculé.
- **Aucun doublon** : l'identifiant de la fiche est créé sur l'appareil ; si un envoi est répété (réponse perdue), le serveur met à jour la même fiche. La date/heure de saisie enregistrée est celle de la saisie réelle, pas celle de l'envoi.
- **Fiches en attente** : liste *En attente d'envoi* sur l'écran « Notifier un cas », l'accueil et « Mes notifications » ; elles peuvent être rouvertes, corrigées ou supprimées tant qu'elles ne sont pas parties. Si le serveur en refuse une, elle reste avec la raison du refus.
- **Session (v196)** : la première connexion sur un appareil demande Internet ; ensuite la connexion fonctionne aussi sans réseau, même après « Quitter ». Les saisies partent automatiquement dès que la connexion revient, application ouverte. Seul `index.html`, `sw.js` et `assets/` changent : `Code.gs` est inchangé.
- **Limites** : la modification d'une fiche déjà envoyée, le rapport hebdomadaire, le tableau de bord et les listes demandent une connexion (ils affichent les dernières données vues). La liste des cas PFA (fiche contact) n'est pas disponible hors ligne.
- **Application hors ligne** : `sw.js` (notif-v38) précharge tous les écrans, polices et canevas. **Ouvrir l'application une fois avec du réseau après la mise à jour** (deux ouvertures pour être sûr) avant de l'utiliser hors ligne.
- Mise à jour : redéposer le site dans GitHub ; coller le nouveau `Code.gs` (`saveFiche_` accepte `clientId` et `saisieLe`, aucune nouvelle colonne), puis *Déployer > Gérer les déploiements > Nouvelle version*. Sans cette mise à jour du serveur, les fiches hors ligne restent en attente et ne risquent pas de se perdre.

## Affichage instantané (version 11)
- **Plus d'écran blanc** : un gabarit gris animé s'affiche aussitôt à l'ouverture et à chaque changement de page, et reste jusqu'à ce que la page ait du contenu.
- **Pages déjà vues = instantanées** : tableau de bord, courbes, carte, synthèse, fiches, comptes, zones, etc. s'affichent immédiatement avec les dernières données connues, puis se mettent à jour d'elles-mêmes quand le serveur répond (sans remettre la page à blanc ni perdre une saisie en cours).
- **Préchauffage** : après la connexion, l'accueil et la liste des notifications sont chargés en arrière-plan.
- Une écriture (enregistrer une fiche…) ne vide plus toute la mémoire : les listes restent affichables et se rafraîchissent aussitôt.
- Les écrans de saisie des rapports et des données agrégées restent toujours lus sur le serveur (pour ne jamais écraser un chiffre à jour).
- Un clic rapide sur plusieurs pages n'affiche plus une page ancienne par-dessus la plus récente.
- Mise à jour : redéposer le site (`sw.js` passé à `notif-v39`) ; aucune modification de `Code.gs` par rapport à la version 10.

## Affichage en boucle en plein écran (version 55)
- Cartes et courbes redessinées à la forme exacte de l’écran, avec de grands caractères. L’impression et le PDF restent en A4.
- Sur la courbe affichée à l’écran, l’échelle commence à 10 (au lieu de 50) pour que les barres soient hautes.
- Complétude et promptitude : une page par commune, toutes les lignes et toutes les semaines visibles à la fois, sans défilement.
- La bande verte du bas est retirée ; seules les photos gardent leur sous-titre, posé sur l’image.
- Les boutons apparaissent quand on bouge la souris ou qu’on touche l’écran.
- Mise à jour : redéposer le site dans GitHub (`sw.js` passé à `notif-v59`) ; `Code.gs` ne change pas.

## Âge calculé sur les fiches (version 56)
- Dès que la date de naissance est saisie, l’âge se remplit seul dans l’unité de la fiche (années, mois, jours).
- Fiches de décès : âge au jour du décès (il faut aussi la date de décès). Autres fiches : âge à la date de notification.
- Décès néonatal : « Moment du décès » (J0–J3, J4–J7, J8–J28) est aussi rempli.
- Sans date de naissance, on saisit l’âge : la date de naissance est alors estimée (version 57). Elle reste modifiable et n’est pas imprimée sur la fiche, seul l’âge l’est.

## Affichage en boucle (version 58)
- Tableau de promptitude : une page par commune, sans page d’ensemble. Correction : le compte d’affichage ne découpait pas le tableau par commune.
- Titres des cartes et des courbes en bas ; plus de nombre de cas au-dessus des barres.

## Courbes et cartes (version 59)
- Une courbe pour chaque ligne du rapport hebdomadaire, même à 0 cas, dont les six lignes de décès ; plus de « Autre ».
- Titre en bas : « Répartition des cas … dans les communes …, de la semaine 1 à la semaine … de l’année … ».
- **Mettre à jour le serveur** : coller le nouveau `Code.gs`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version*.

## Signature et cachet (v69)
- Rapport hebdomadaire : signature, cachet, puis nom et prénom dessous.
- Fiches : jamais de nom sous le visa. Signature seule : maladie, décès maternel, FHV, mpox, rage, contact PFA. Signature et cachet : autres décès, décès néonatal, MAPI. Rien : tétanos néonatal, PFA.

## v70
- Détourage des signatures et cachets refait (papier teinté, ombres, table autour de la feuille). Les images déjà enregistrées avec leur fond doivent être rechargées.
- Courbes et liste des semaines limitées à 52.

## v71
- Signature et cachet : deux images enregistrées séparément dans « Mon compte » (y compris pour l’administrateur), reprises automatiquement sur le rapport hebdomadaire. Redéployer Code.gs.

## v80
- Fiches : la signature et le cachet du notificateur sortent sur toutes les fiches (y compris PFA et tétanos néonatal), à l'écran, à l'impression et dans les PDF du laboratoire.
- Inscription : le cachet du centre est obligatoire (comptes d'un centre ou d'un service).
- Délais de correction : agent (ses fiches) dimanche 23 h 59 ; surveillant de pavillon lundi 9 h ; point focal lundi 12 h ; RCSE (compte zone) lundi 23 h 59 ; administrateur sans limite.
- Mes notifications : colonne « Notifié par » ; vue du service rangée par agent puis par fiche.
- Synthèse : ouverte au point focal, au surveillant et aux agents, sur leur centre ou leur service (rapports validés).
- Mise à jour : redéposer le site dans GitHub ; coller le nouveau `Code.gs`, exécuter `installer`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version* (colonne `CreeParId` ajoutée à `Fiches`).

## v81
- Sauts conditionnels sur les fiches (liste en tête du bloc « SAUTS CONDITIONNELS » dans `assets/schemas.js`).
- Questions ajoutées, prévues par le canevas : rage (autres symptômes), décès maternel (enfants 3 et 4), tétanos néonatal (adresse de l'investigateur).
- Mise à jour depuis la v80 : redéposer le site ; `Code.gs` ne change pas.

## v123 — Cohérence des dates et heures (fiches de décès)
- Ordre contrôlé (décès maternel) : naissance → doses Td → référence → décès → notification/enquête → audit. L'accouchement précède ou égale le décès, avant ou après la référence.
- Décès néonatal : naissance = accouchement → référence → décès → notification → audit.
- Le même jour, les heures sont comparées (l'heure du décès ne précède jamais celle de l'accouchement ou de la référence).
- Aucune date future sur les fiches de décès. Alerte sous les deux rubriques en cause ; enregistrement bloqué tant qu'elle reste.
- Mise à jour : redéposer le site dans GitHub ; `Code.gs` ne change pas.

## v124 — Zones sanitaires préétablies
- Les 34 zones sanitaires sont enregistrées par département ; leurs comptes sont créés automatiquement (page « Zone sanitaire » de l’administrateur, page des liens du département).
- L’administrateur renseigne seulement les sigles. La zone crée ses formations sanitaires.
- Mise à jour : recopier Code.gs dans Apps Script puis déployer une nouvelle version.

## Accès par e-mail
1. Déployer Apps Script depuis le compte Google de l'administrateur (les e-mails partent de cette adresse).
2. Renseigner ADRESSE_PLATEFORME dans Code.gs, exécuter une fois `testerCourriel` et accepter l'autorisation, puis déployer une nouvelle version.

## v129 — Première connexion et accès
- Correction : les comptes département, zone sanitaire, commune et SPSMEH restaient bloqués sur la page « Changez votre mot de passe ».
- Numéro de téléphone : les nouveaux comptes doivent commencer par 01 (les identifiants créés automatiquement pour zones, SPSMEH et laboratoires ne changent pas).
- Aucun lien ne contient de mot de passe.
- Les mots de passe choisis par les utilisateurs ne sont visibles de personne ; seuls les mots de passe provisoires le sont (ceci remplace les notes plus anciennes).
- Envoi d'e-mails : 100 destinataires par jour avec un compte Gmail, 1 500 avec Google Workspace.
- Mise à jour : redéposer le site dans GitHub ; coller le nouveau `Code.gs`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version*.

## v130
- CIM-10 (autres décès) : les propositions s'affichent de nouveau pendant la saisie, avec un message quand rien ne correspond ; liste complète disponible hors connexion.
- E-mail obligatoire pour tout nouveau compte. Expéditeur : anssp.gouv.bj@gmail.com (déployer le script avec ce compte, qui doit pouvoir modifier le classeur).
- Si l'onglet `Utilisateurs` est vidé (garder la ligne de titres), l'administrateur est recréé et reçoit son mot de passe provisoire par e-mail.

## Version 140 : mot de passe oublié
- Il faut le numéro (10 chiffres, avec le 01) **et** l'e-mail du même compte.
- Le mot de passe actuel est envoyé par e-mail. Pour un mot de passe choisi avant cette version et pas utilisé depuis, un provisoire (1 heure) est envoyé.
- Nouvelle colonne `Coffre` (copie chiffrée, ne pas modifier). Redéployer `Code.gs` (nouvelle version du déploiement).

## Version 141 : mot de passe provisoire dès l'inscription
- Le mot de passe provisoire est créé et envoyé par e-mail dès l'inscription. La connexion reste bloquée jusqu'à la validation du compte, qui renvoie ce même mot de passe.
- Mise à jour : collez le nouveau `Code.gs` dans Apps Script, puis Déployer > Gérer les déploiements > Modifier > Nouvelle version. Publiez ensuite les fichiers du site.


## Version 142 : guides utilisateurs 1.1
- Les neuf guides précisent le rôle sur chaque module et la nouvelle procédure de mot de passe.


## Version 143 : guides
- Police étroite (équivalent d’Arial Narrow) et PDF protégés contre la modification.


## Version 144 : mise en page des guides
- Guides en portrait, modules regroupés par page, table des matières cliquable.


## Version 145 : couverture des guides
- En-tête du ministère de la Santé et coordonnées du concepteur.

## v148 — Fiche 05_BJ (fièvres hémorragiques virales)
- Nom et prénom(s) séparés ; rubriques obligatoires ; symptômes, signes d'alerte, signes de gravité et saignements en Oui / Non ligne par ligne.
- Liste des contacts dans la fiche, avec impression / PDF en A4 paysage.
- Hôpitaux (HZ, CHD, CHUD, CNHU) : tests paludisme et dengue, date et heure d'envoi saisis par le laboratoire. Résultats LNFHV et classement final retirés de la saisie.
- Formations sanitaires : types ajoutés (CHUD, CNHU, Autres) ; secteur au choix pour HZ et Autres.
- Mise à jour : redéposer le site dans GitHub ; coller le nouveau `Code.gs`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version*.

## v149
- 05_BJ : test du paludisme = TDR, goutte épaisse ou les deux (au moins un), avec le résultat de chaque test fait.
- 05_BJ : écritures écartées du texte imprimé de la fiche.
- Mise à jour : redéposer le site ; coller le nouveau `Code.gs`, puis nouvelle version du déploiement.

## Doublons et notification de décès (version 155)
- **Doublons** : à l'enregistrement d'une nouvelle fiche, le serveur cherche dans tout le pays un cas de la même maladie (ou un décès), de même sexe, d'âge proche, au nom ressemblant, notifié à moins de 90 jours. La personne voit qui l'a notifié, puis répond « C'est un doublon » (rien n'est enregistré) ou « Ce n'est pas un doublon » (la fiche est enregistrée et comptée, la confirmation est tracée dans `doublonEcarte`).
- **Cas décédé** : avant l'enregistrement, la notification de décès s'ouvre, préremplie : 0 à 28 jours = décès néonatal (4_BJ), sinon autre décès (02_BJ) ; pour une femme de 10 à 55 ans, une question permet de choisir le décès maternel (3_BJ). Les deux fiches sont envoyées ensemble et liées (`ficheDecesId`, `ficheOrigineId`).
- Hors connexion, les doublons sont vérifiés à l'envoi : une fiche suspecte reste en attente jusqu'à la décision.
- Supprimer un cas, ou le repasser à « Vivant », ne supprime pas sa notification de décès : l'administrateur la supprime à part.
- Mise à jour : coller le nouveau `Code.gs`, **Déployer > Gérer les déploiements > Nouvelle version**, puis redéposer le site. Réglage du délai : `DOUBLON_JOURS`.

## Version 159
- **Impression des fiches de notification** : uniquement depuis les **Archives** (« Aperçu / imprimer »). La saisie et les listes permettent seulement de voir. La fiche vierge reste imprimable.
- Département, zone sanitaire et commune : les Archives contiennent maintenant les fiches de notification.
- **Fiche 1_BJ** : adresse laissée vide = « M/NOM DE FAMILLE ».
- **Notification par la hiérarchie** : choix de la zone sanitaire, de la formation sanitaire puis du service ou de l'unité. L'unité reçoit un avis ; le cas entre directement dans ses notifications et son rapport.
- Mise à jour : redéposer le site dans GitHub ; `Code.gs` ne change pas.

## Version 160
- **SPSMEH** : nouveau menu **Archives** (décès du département, par année, zone, formation et semaine, avec totaux et impression).
- **Agent** : voit la semaine en cours ; bascule **Décédé Non / Oui** sur les cas notifiés par d'autres. La notification de décès est à son nom, le cas garde son auteur. Connexion requise.
- **Fiche vierge** supprimée. À l'impression, la fiche est relue sur le serveur : les résultats du laboratoire déjà saisis y figurent.
- **Responsable du centre de santé** : compte « Surveillant / chef de service » avec « Aucun : tout le centre » ; il choisit le service ou l'unité à chaque notification.
- Mise à jour : coller le nouveau `Code.gs`, **Déployer > Gérer les déploiements > Modifier > Nouvelle version**, puis redéposer le site.

## Version 161 : décès verrouillé
- Un décès notifié ne peut être retiré que par la personne qui l'a notifié (bascule sur « Non » ou bouton « Pas un décès »), dans son délai de correction. La notification de décès quitte la plateforme et le cas redevient vivant. L'administrateur garde la suppression.
- Mise à jour : coller le nouveau `Code.gs`, déployer une nouvelle version, puis redéposer le site.

## Version 162 : désactiver un agent
- Menu **Comptes des agents** (responsable de centre ou de service, commune, zone sanitaire, département) : désactiver ou réactiver. Le point focal le fait dans « Mon équipe ».
- Mise à jour : coller le nouveau `Code.gs`, déployer une nouvelle version, puis redéposer le site.

## Version 163 : comptes et profils
- **Inscription** sans mot de passe (e-mail et téléphone obligatoires). Le mot de passe provisoire est envoyé par e-mail à la validation, puis changé obligatoirement à la première connexion.
- **Ancien compte sans e-mail** : à la connexion, la personne associe son e-mail (téléphone, e-mail, mot de passe actuel) et garde son mot de passe.
- **Mon compte** : photo de profil, profession ou qualification, spécialité, adresse. Ces informations préremplissent les fiches.
- **Photo et nom** du notificateur dans les listes de notifications et de comptes.
- Mise à jour : coller le nouveau `Code.gs`, **Déployer > Gérer les déploiements > Modifier > Nouvelle version**, puis redéposer le site.

## Version 164
- Profession, qualification et titre réunis en un seul champ « Profession ou qualification ».
- Photo de profil : tous les formats d'image lisibles par le téléphone sont proposés, puis réduits automatiquement.

## Versions 165 et 166 : fiche MAPI
- Antécédents et événements : obligatoires ; « Aucun » se coche seul et s'écrit « RAS » sur la ligne « à préciser ».
- Produits suspects sans limite (page annexe à partir du 6e) ; pour chacun : condition de prise et lieu d'acquisition, reportés par leurs numéros.
- Délai d'apparition calculé ; sexe encerclé ; cachet centré sur la signature.
- N° EPID sans code de maladie : BEN/DDD/CCC/AA/NNNN, numéro saisi par le point focal.
- Spécialité choisie à l'inscription et dans « Mon compte ».
- Signe de gravité : e-mail et avis à l'écran pour le point focal et la zone sanitaire.
- Mise à jour : coller le nouveau `Code.gs`, **Déployer > Gérer les déploiements > Modifier > Nouvelle version**, puis redéposer le site.
- Obligatoires : poids, taille, fabricant, numéro de lot, posologie. Attitude adoptée facultative.
- Site d'injection (bras ou cuisse, gauche ou droit) proposé pour toute injection, facultatif.
- N° EPID saisi par le point focal, le responsable du centre ou la zone sanitaire ; la date en haut de la fiche est celle de cette saisie.

## Version 167
- Sites d'injection de la fiche MAPI repris de la fiche PFA, avec sigles (BD, BG, ABD, ABG, FD, FG, CD, CG, JD, JG). `Code.gs` inchangé depuis la version 166.

## Version 168 : analyse des données (disposition type DHIS2)
- Volets Données, Période, Unité d'organisation, Personne, Questions du formulaire ; zones Colonnes, Lignes, Filtres.
- Tableau croisé dynamique, colonnes, barres, courbe, camembert ; complétude et promptitude.
- MAPI : les produits suspects (nom, lot, fabricant, voie, site…) sont analysables.
- Analyses enregistrées et tableaux de bord personnalisés (feuille `Analyses`, créée automatiquement).
- Mise à jour : coller le nouveau `Code.gs`, déployer une nouvelle version, puis redéposer le site.

## Version 169 : structures silencieuses
- Analyse des données, onglet « Structures silencieuses » : formations sanitaires sans aucun cas notifié pour une affection ou un formulaire sur une période, avec les rapports hebdomadaires reçus et la dernière notification.
- Mise à jour : coller le nouveau `Code.gs`, déployer une nouvelle version, puis redéposer le site.

## Version 170
- Analyse : toute rubrique se déplace entre Lignes, Colonnes et Filtres, en glissant ou en touchant son étiquette (téléphone).

## Version 178
- **Compte agent** : plus de menu « Audits de décès » ni « Synthèse » (refusés aussi par le serveur).
- **Synthèse sur téléphone** : une carte par maladie ayant des cas, sans défilement de côté. Le tableau complet reste sur ordinateur et dans le PDF.
- **Mon compte** et première connexion : « Prendre une photo » ou « Choisir dans l'album » (photo de profil, signature, cachet).
- **Photo de profil invisible** : le serveur écrit désormais chaque valeur sous le titre de colonne qui porte son nom.
- **Notification pour une autre structure** : erreur du serveur corrigée.
- Mise à jour : coller le nouveau `Code.gs`, **Déployer > Gérer les déploiements > Modifier > Nouvelle version**, puis redéposer le site.

## Version 179 : téléphone, tablette et ordinateur
- `assets/adapter.js` (nouveau) : chaque tableau reste normal s'il tient, est resserré sur ordinateur, sinon s'affiche en fiches empilées (listes, rapport hebdomadaire avec saisie, promptitude et complétude, analyses).
- Courbes, cartes et graphiques sur téléphone : toucher pour agrandir.
- Mise à jour : redéposer le site dans GitHub (`Code.gs` : celui de la version 178).


- **Rapport hebdomadaire (v197)** : la page « Synthèse » devient « Rapport hebdomadaire » à tous les niveaux ; l'ancien rapport consolidé est retiré. Aux centres et services, le bouton « Vérifier et valider la semaine » ouvre la saisie. `Code.gs` est inchangé.

- **Visibilité du rapport (v198)** : centre, commune et zone voient les cas dès la notification ; le département et l'administrateur ne voient que les semaines validées par la zone. Méningites sans résultat signalées. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v199** : S1 2027 commence le lundi 4 janvier 2027 ; page « Mon équipe » pour la zone. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v200** : années à 52 ou 53 semaines (calendrier ISO) dans les rapports, filtres et courbes. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v201** : changement de responsable d'un centre avec l'accord du titulaire. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v202** : demandes d'admission et de changement de responsable en fenêtre bloquante sur toutes les pages. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v203** : le laboratoire voit aussi les patients prélevés (rougeole, etc.) pour l'envoi au laboratoire national, sans la fiche ; hépatite exclue. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v204** : « Mon équipe » avec filtres (commune, situation), partage de la liste et du lien d'inscription. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**

- **v238** : un chef de division peut passer dans une autre division de son service (il y est agent) ; le laboratoire voit toute la fiche des cas à résultats ; méningite : la classification passe à « Probable » selon les résultats ; liste du laboratoire en tableau. **Remplacer `Code.gs` puis publier une nouvelle version du déploiement.**
