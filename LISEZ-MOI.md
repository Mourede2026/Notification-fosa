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
1. Connectez-vous avec le compte administrateur (par défaut : `0100000000` / `Admin2026!`) et **changez le mot de passe** (Mon compte).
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

## Sécurité
Les mots de passe sont conservés en clair dans le Sheet à la demande de l’administration : limitez strictement le partage du classeur. 
Mots de passe stockés hachés (SHA-256 + sel), session de 12 h, blocage après 8 échecs de connexion. Un agent ne voit que sa formation sanitaire.
