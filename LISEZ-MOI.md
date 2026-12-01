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
- **Administrateur** : suivi des rapports reçus / manquants par semaine et par territoire, liste des notifications, page **Évolution** (un graphique par événement avec une courbe par centre sur les semaines 1 à 52, et une grille centre × semaine qui montre les centres sans cas ou sans rapport), synthèse au format du canevas (sur une ou plusieurs semaines) avec export CSV, gestion des formations sanitaires et des comptes.
- **Dans le Sheet** : `Fiches` (une ligne par fiche, résumé) ; `F_maladie`, `F_pfa`… (toutes les rubriques de chaque fiche, une colonne par rubrique) ; `Rapports` (un rapport par formation sanitaire et par semaine).

## Règles de comptage à valider
- **Suspects** = tous les cas notifiés (suspects, probables et confirmés) ; **Confirmés** = sous-ensemble confirmé ; **Décès** = cas décédés. Les fiches exclues (PFA écartée, tétanos écarté) ne sont pas comptées.
- Rage : « Cas de rage humaine » → ligne *Rage* ; morsure par un chien → *Morsure de chien* ; serpent ou insecte → *Envenimation* ; autre animal → *Autres*.
- FHV : Lassa, Ebola, Marburg, dengue, chikungunya ont leur ligne ; les autres FHV, syphilis, lèpre, pian, ulcère de Buruli et « autre maladie » vont dans *Autres*.
- Décès : maternel et néonatal viennent des fiches 3_BJ / 4_BJ ; les autres décès (02_BJ) sont répartis par âge (< 1 an, < 5 ans, ≥ 5 ans). Les décès maternels comptent aussi dans « ≥ 5 ans ».
- Paludisme, femmes enceintes : deux cases (cas confirmés, décès) par ligne.

## Sécurité
Mots de passe stockés hachés (SHA-256 + sel), session de 12 h, blocage après 8 échecs de connexion. Un agent ne voit que sa formation sanitaire.
