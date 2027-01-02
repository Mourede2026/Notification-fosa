/**
 * PLATEFORME DE NOTIFICATION DES CAS ET RAPPORT HEBDOMADAIRE — BÉNIN
 * Backend Google Apps Script : API JSON appelée par le site (GitHub Pages).
 * Toutes les données sont enregistrées dans le Google Sheet ci-dessous.
 *
 * INSTALLATION : voir LISEZ-MOI.md (5 minutes).
 *   1. Coller ce fichier dans Extensions > Apps Script du classeur.
 *   2. Exécuter une fois la fonction  installer()  et accepter les autorisations.
 *   3. Déployer > Nouveau déploiement > Application Web (Exécuter en tant que : Moi / Accès : Tout le monde).
 *   4. Copier l'URL /exec dans  assets/config.js  (API_URL).
 *
 * COMPTES : ADMIN (gère tout) et AGENT (une formation sanitaire).
 */

// ============================================================
// CONFIGURATION
// ============================================================
const SPREADSHEET_ID = '1JdrATQErJi_M47DYyAaHjnmMd8HQUf0x7eeSdH5IIQg';
const FUSEAU = 'Africa/Lagos'; // heure du Bénin (UTC+1)
const SESSION_MS = 100 * 365 * 24 * 60 * 60 * 1000; // connecté jusqu'à « Se déconnecter » (ou compte désactivé)

// Compte administrateur créé automatiquement à la première installation.
// Son mot de passe provisoire est envoyé à EMAIL_ADMIN (et visible dans l'onglet Utilisateurs jusqu'à son changement).
const EMAIL_ADMIN = 'anssp.gouv.bj@gmail.com';   // tous les messages partent de ce compte
const ADMIN_INITIAL = { nom: 'Administrateur', prenom: '', telephone: '0100000000' };

const SH = { CIBLES: 'Cibles', USERS: 'Utilisateurs', FS: 'FormationsSanitaires', FICHES: 'Fiches', RAPPORTS: 'Rapports', SERVICES: 'Services', AGREGATS: 'Agregats', INVESTIGATIONS: 'Investigations', TRANSMISSIONS: 'Transmissions', RAPPORTS_ZONES: 'RapportsZones', ZONES: 'ZonesSanitaires', AUDITS: 'Audits', REFERENCES: 'References', ANALYSES: 'Analyses', SUPPRIMEES: 'Supprimees', VISAS: 'Visas' };
const COLS = {
  // Signature et cachet tels qu'ils étaient avant un changement de centre ou de fonction (anciens rapports inchangés)
  Visas: ['UserId', 'FSId', 'Nom', 'Prenom', 'Qualification', 'Signature', 'Cachet', 'Le'],
  Supprimees: ['ID', 'Le', 'Par'],
  RapportsZones: ['ID', 'Annee', 'Semaine', 'Departement', 'ZoneSanitaire', 'ValidePar', 'ValideParId', 'DateValidation'],
  Utilisateurs: ['ID', 'Nom', 'Prenom', 'Telephone', 'Role', 'FSId', 'Qualification', 'Actif', 'Sel', 'Hash', 'DateCreation', 'MotDePasse', 'Signature', 'ServiceId', 'Portee', 'Cachet', 'Email', 'Provisoire', 'ConnecteLe', 'Secours', 'SecoursFin', 'Coffre', 'Photo', 'Profession', 'ProfessionAutre', 'Specialite', 'Titre', 'Adresse', 'Remplace', 'ServicesMultiples'],
  FormationsSanitaires: ['ID', 'Departement', 'ZoneSanitaire', 'Commune', 'Nom', 'Type', 'Secteur', 'Actif', 'DateCreation', 'Cachet', 'Arrondissement'],
  Fiches: ['ID', 'Type', 'Maladie', 'Annee', 'Semaine', 'DateNotification', 'FSId', 'FSNom', 'Departement', 'ZoneSanitaire', 'Commune',
    'Patient', 'Sexe', 'AgeAns', 'Statut', 'Deces', 'DecesType', 'CreePar', 'DateSaisie', 'ModifiePar', 'DateModification', 'Donnees', 'ServiceId', 'ServiceNom', 'NumEpid', 'CreeParId'],
  Rapports: ['ID', 'Annee', 'Semaine', 'FSId', 'FSNom', 'Departement', 'ZoneSanitaire', 'Commune', 'NbFiches', 'RienASignaler',
    'SoumisPar', 'DateSoumission', 'DateModification', 'Donnees', 'Statut', 'DateValidation', 'ValidePar', 'ValideParId', 'ServiceId', 'ServiceNom', 'PremiereValidation'],
  Receveurs: ['ID', 'Nom', 'Signature', 'Date'],
  Services: ['ID', 'FSId', 'Nom', 'Actif', 'DateCreation', 'ParentId', 'AgeMin', 'AgeMax'],
  ZonesSanitaires: ['ID', 'Departement', 'ZoneSanitaire', 'Sigle'],
  Agregats: ['ID', 'Annee', 'Semaine', 'FSId', 'FSNom', 'ServiceId', 'ServiceNom', 'Type', 'Statut', 'SaisiPar', 'DateSaisie', 'DateModification', 'DateValidation', 'ValidePar', 'ValideParId', 'Donnees'],
  Transmissions: ['ID', 'Annee', 'Semaine', 'Departement', 'ZoneSanitaire', 'TransmisPar', 'DateTransmission'],
  References: ['ID', 'Fichiers', 'Auteur', 'DateMaj'],
  Audits: ['ID', 'DateAudit', 'Fichiers', 'Auteur', 'DateMaj'],
  Analyses: ['ID', 'Donnees', 'DateModification'],
  Cibles: ['ID', 'Donnees', 'DateModification'],
  Investigations: ['ID', 'Titre', 'Maladie', 'Annee', 'Statut', 'Departement', 'Commune', 'Arrondissement', 'Localite', 'DateDebut', 'DateFin', 'FicheIds', 'Contexte', 'Constats', 'Mesures', 'Conclusion', 'Fichiers', 'CreePar', 'DateCreation', 'DateModification', 'Donnees', 'ZoneSanitaire', 'DateTransmission', 'TransmisPar']
};

const TYPES_FICHES = ['mapi', 'maladie', 'autres_deces', 'deces_maternel', 'deces_neonatal', 'fhv', 'tetanos_neonatal', 'mpox', 'rage', 'pfa', 'pfa_contact'];

// Lignes du rapport hebdomadaire SANS fiche (saisie manuelle). Les autres lignes sont calculées à partir des fiches.
// À garder identique à REPORT.manuelles dans assets/schemas.js.
const LIGNES_MANUELLES = ['Asthme', 'HTA'];
const DECES_MANUELS = ['nearMiss'];
const FLAMBEES = ['suspicion', 'investiguee', 'confirmee', 'riposte'];
// Paludisme : { clé: [cas confirmés (4 cases) ?, décès (4 cases) ?] } ou { clé: 'enceinte' }
const PALU_4 = { simpleTDR: ['C'], simpleGE: ['C'], graveTDR: ['D', 'C'], graveGE: ['D', 'C'] };
const PALU_ENCEINTE = ['simpleEnceinte', 'graveEnceinte'];

// ============================================================
// POINTS D'ENTRÉE WEB
// ============================================================
function doGet(e) { if (e && e.parameter && e.parameter.nettoyage) return pageNettoyage_(e.parameter.nettoyage);
  return json_({ ok: true, message: 'API de notification — en ligne.' }); }

function doPost(e) {
  appliquerRenommages_();
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Requête invalide.' }); }
  try {
    return json_(route_(req.action, req.payload || {}, req.token));
  } catch (err) {
    return json_({ ok: false, error: (err && err.message) || String(err) });
  }
}

let CLASSEE = '';
function json_(obj) { if (CLASSEE && obj.ok) obj.classeeDans = CLASSEE; obj.reglSemaines = reglSemaines_(); return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function fail_(msg) { throw new Error(msg); }

const ACTIONS_PUBLIQUES = { oubli: oubli_, login: login_, structures: structures_, inscription: inscription_, ping: () => ({ ok: true }) };
const ACTIONS_CONNECTE = {
  saveTranche: saveTranche_,
  getDecoupage: getDecoupage_, mesLiens: mesLiens_,
  photos: photos_, photo: photo_, addPhoto: addPhoto_, deletePhoto: deletePhoto_,
  me: a => ({ ok: true, user: a.user, fs: a.fs ? publicFSPour_(a.raw, a.fs) : null, service: a.service ? publicService_(a.service) : null }),
  premiereConnexion: premiereConnexion_, changePassword: changePassword_, getProfile: getProfile_, saveProfile: saveProfile_, savePhoto: savePhoto_, saveCachet: saveCachet_,
  listFS: listFS_, listFiches: listFiches_, labListe: labListe_, labSave: labSave_, labEnvoi: labEnvoi_, labReceveurs: labReceveurs_, carte: carte_, setStyle: setStyle_, setSemaines: setSemaines_, getFiche: getFiche_, suiviListe: suiviListe_, suiviSave: suiviSave_, photoListe: photoListe_, photoSave: photoSave_, saveFiche: saveFiche_,
  reportPrefill: reportPrefill_, saveReport: saveReport_, listReports: listReports_, synthese: synthese_, exportRapports: exportRapports_,
  listAgents: listAgents_, setAgentActif: setAgentActif_, declarerDeces: declarerDeces_, annulerDeces: annulerDeces_, cibles: cibles_, listServices: listServices_, tableauBord: tableauBord_, courbe: courbe_, listAgregats: listAgregats_, getAgregat: getAgregat_, saveAgregat: saveAgregat_
};
// Réservé à l'administrateur et au point focal (qui gère l'équipe de sa formation sanitaire)
const ACTIONS_GESTION = { setEpid: setEpid_, saveService: saveService_, setServiceActif: setServiceActif_, deleteService: deleteService_, listUsers: listUsers_, saveUser: saveUser_, setUserActif: setUserActif_, deleteUser: deleteUser_ };
const ACTIONS_ADMIN = {
  listPurge: listPurge_, purger: purger_,
  saveFS: saveFS_, importFS: importFS_, setFSActif: setFSActif_, saveDecoupage: saveDecoupage_, listZones: listZones_, saveZones: saveZones_, renameZone: renameZone_, deleteZone: deleteZone_, zoneReinit: zoneReinit_,
  deleteFiche: deleteFiche_, adminOverview: adminOverview_,
  listInvestigations: listInvestigations_, getInvestigation: getInvestigation_, saveInvestigation: saveInvestigation_, deleteInvestigation: deleteInvestigation_,
  uploadFichierInv: uploadFichierInv_, getFichierInv: getFichierInv_, deleteFichierInv: deleteFichierInv_
};

// Pendant une simple lecture, chaque feuille n'est lue qu'une fois
let MEMO = null;
const SANS_ECRITURE = ['analyse', 'me', 'listFiches', 'labListe', 'getFiche', 'listReports', 'listUsers', 'listFS', 'cibles', 'listAgents', 'rapportConsolide', 'equipeZone', 'remplacement'];
function route_(action, payload, token) {
  MEMO = null;
  migrer_();
  if (SANS_ECRITURE.indexOf(action) !== -1) MEMO = {};
  if (ACTIONS_PUBLIQUES[action]) return ACTIONS_PUBLIQUES[action](payload);
  // Lien d'écran : lecture seule des chiffres et photos, dans le périmètre du compte qui l'a créé
  if (String(token).indexOf('E.') === 0) {
    if (['photos', 'photo', 'getDecoupage', 'tableauBord', 'courbe', 'carte', 'ecranConfig', 'analyse'].indexOf(action) === -1) fail_('Ce lien sert uniquement à l\u2019affichage.');
    const u = compteEcran_(token), ac = acteurDe_(u);
    definirPortee_(u, action, payload);
    ac.terr = perimetre_(u);
    if (action === 'ecranConfig') return ecranConfig_(ac);
    if (action === 'analyse') return analyseEcran_(ac, payload || {});
    return ACTIONS_CONNECTE[action](ac, payload || {});
  }
  const compte = verifierToken_(token);
  marquerUtilise_(compte);
  let user;
  // « me » et l'envoi d'une fiche saisie avant une affectation restent possibles si le service demandé n'est plus ouvert
  try { user = dansDivision_(compte, String(payload._div || '')); }
  catch (e) { if (action !== 'me' && !(action === 'saveFiche' && payload.origine)) throw e; user = compte; }
  definirPortee_(user, action, payload);
  const actor = { user: publicUser_(user), raw: user, role: roleDe_(user), fs: user.FSId ? fsParId_(user.FSId) : null, service: user.ServiceId ? serviceParId_(user.ServiceId) : null };
  if (['tableauBord', 'courbe', 'carte', 'synthese', 'exportRapports', 'archivesZones', 'analyse'].indexOf(action) !== -1) actor.terr = perimetre_(user);
  if (action === 'lienEcran') {
    if (actor.role === 'ECRAN') fail_('Ce compte sert uniquement à l\u2019affichage.');
    const corps = Utilities.base64EncodeWebSafe(user.ID);
    return { ok: true, token: 'E.' + corps + '.' + signer_(corps + '|' + user.Hash) };
  }
  // Première connexion : ouverte à tous les comptes (y compris coordination et SPSMEH, sinon en lecture seule),
  // et seulement tant que le mot de passe est provisoire ou que l'e-mail manque
  if (action === 'premiereConnexion') {
    if (user.Provisoire !== 'Oui' && user.Email) fail_('Pour changer votre mot de passe, passez par « Mon compte ».');
    return premiereConnexion_(actor, payload || {});
  }
  // Ancien compte sans e-mail : la personne l'associe sans changer de mot de passe (ouvert à tous les types de compte)
  if (action === 'associerEmail') return associerEmail_(actor, payload || {});
  if (action === 'remplacement') return remplacement_(actor);
  if (action === 'repondreRemplacement') return repondreRemplacement_(actor, payload || {});
  if (action === 'analyse') return analyse_(actor, payload || {});
  if (action === 'exportBase') return exportBase_(actor, payload || {});
  if (/^spot/.test(action)) return spot_(actor, action, payload || {});
  if (/^(audit(Liste|Save|Fichier)|ref(Liste|Ajouter|Fichier))$/.test(action)) return audits_(actor, action, payload || {});
  // SPSMEH : consultation des seules fiches de décès maternels et néonatals de son département
  if (actor.role === 'SPSMEH') {
    if (action === 'me') return ACTIONS_CONNECTE.me(actor, payload);
    if (action === 'spsmehListe') return spsmehListe_(actor, payload || {});
    if (action === 'spsmehArchives') return spsmehArchives_(actor, payload || {});
    if (action === 'spsmehCompte') return spsmehCompte_(actor, payload);
    if (action === 'getFiche') {
      const dep = cleDep_(actor.fs.Departement), f = lire_(SH.FICHES).find(x => x.ID === payload.id);
      if (!f || !suiviSPSMEH_(f) || cleDep_(f.Departement) !== dep) fail_('Fiche non accessible.');
      actor.terr = [f.FSId];
      return getFiche_(actor, payload);
    }
    fail_('Ce compte est en consultation seule.');
  }
  // Comptes de coordination (département, zone, commune) : lecture seule, liste fermée d'actions
  const portee = actor.role === 'FOCAL' ? user.Portee : '';
  if (action === 'ecranConfig') return ecranConfig_(actor);
  if (action === 'validerZone') return validerZone_(actor, payload);
  if (action === 'equipeZone') return equipeZone_(actor);
  if (action === 'attenteZone') return attenteZone_(actor);
  if (action === 'affecter') return affecter_(actor, payload);
  if (action === 'validerAttente') return validerAttente_(actor, payload);
  if (action === 'setStyle') return setStyle_(actor, payload);
  if (action === 'rapportConsolide') {
    if (!portee) fail_('Rapport consolidé réservé aux comptes commune, zone sanitaire et département.');
    actor.terr = perimetre_(user);
    return rapportConsolide_(actor, payload);
  }
  // Analyses et tableaux de bord personnels : chaque compte ne lit et n'écrit que les siens
  if (action === 'mesAnalyses' || action === 'saveAnalyses') {
    if (actor.role === 'ECRAN' || estAgent_(actor) || estLabo_(actor)) fail_('L\u2019analyse n\u2019est pas ouverte à ce compte.');
    return action === 'mesAnalyses' ? mesAnalyses_(actor) : saveAnalyses_(actor, payload || {});
  }
  // N° EPID : point focal, responsable du centre de santé, zone sanitaire (RCSE) et administrateur
  if (action === 'setEpid' && (respCentre_(actor) || estZone_(actor))) {
    if (estZone_(actor)) actor.terr = perimetre_(user);
    return setEpid_(actor, payload || {});
  }
  if (['suiviListe', 'suiviSave', 'photoListe', 'photoSave'].indexOf(action) !== -1) return ACTIONS_CONNECTE[action](actor, payload);
  if (['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(portee) !== -1) {
    const lecture = ['me', 'changePassword', 'getProfile', 'saveProfile', 'savePhoto', 'getDecoupage', 'photos', 'photo', 'tableauBord', 'courbe', 'carte', 'mesLiens'];
    if (portee === 'DEPARTEMENT' && action === 'zoneReinit') return zoneReinit_(actor, payload);
    if (portee === 'DEPARTEMENT' && action === 'spsmehReinit') return creerSPSMEH_(actor.fs.Departement, true);
    if (lecture.indexOf(action) !== -1) return ACTIONS_CONNECTE[action](actor, payload);
    // Désactivation d'un agent qui n'est plus à son poste
    if (action === 'listAgents' || action === 'setAgentActif') return ACTIONS_CONNECTE[action](actor, payload);
    // Retrait d'un décès par la personne qui l'a notifié
    if (action === 'annulerDeces') { actor.terr = perimetre_(user); return ACTIONS_CONNECTE[action](actor, payload); }
    // Notification d'un cas pour le compte d'une formation sanitaire couverte
    if (action === 'cibles' || (action === 'saveFiche' && !payload.id)) return ACTIONS_CONNECTE[action](actor, payload);
    // Commune et département : relisent et corrigent seulement les cas qu'ils ont eux-mêmes notifiés
    if (portee !== 'ZONE' && ['listFiches', 'getFiche', 'saveFiche'].indexOf(action) !== -1) { actor.terr = perimetre_(user); return ACTIONS_CONNECTE[action](actor, payload); }
    if (action === 'synthese') return synthese_(actor, payload);
    if (action === 'exportRapports') return exportRapports_(actor, payload);
    if (action === 'archivesZones') return archivesZones_(actor, payload);
    if (portee !== 'COMMUNE' && ['listUsers', 'setUserActif', 'deleteUser'].indexOf(action) !== -1) return ACTIONS_GESTION[action](actor, payload);
    if (portee === 'DEPARTEMENT' && action === 'saveZoneDep') return saveZoneDep_(actor, payload);
    if (portee === 'DEPARTEMENT' && (action === 'zonesDep' || action === 'sigleDep')) {
      const dep = fsParId_(actor.raw.FSId).Departement, noms = zonesDuDep_(dep);
      if (action === 'zonesDep') { const s = siglesZones_(); return { ok: true, zones: noms.map(z => ({ zone: z, sigle: s[cleZone_(dep, z)] || '' })) }; }
      const zs = noms.find(z => cleZS_(dep, z) === cleZS_(dep, payload.zoneSanitaire));
      if (!zs) fail_('Zone sanitaire introuvable dans votre département.');
      return saveZones_(actor, { zones: [{ departement: dep, zoneSanitaire: zs, sigle: payload.sigle }] });
    }
    if (portee === 'ZONE' && ['saveFS', 'importFS', 'setFSActif', 'listFS'].indexOf(action) !== -1) return fsDeZone_(actor, action, payload);
    if (portee === 'DEPARTEMENT' && ['listInvestigations', 'getInvestigation', 'getFichierInv'].indexOf(action) !== -1) return investigationsDep_(actor, action, payload);
    if ((portee === 'ZONE' || portee === 'DEPARTEMENT') && (action === 'getCibles' || action === 'setCibles')) return populationCibles_(actor, action, payload);
  if (portee === 'ZONE' && (action === 'getEpidemies' || action === 'setEpidemies')) return epidemies_(actor, action, payload);
    if (portee === 'ZONE') {   // seule la zone écrit : flambées, investigations, envoi au laboratoire national, photos à afficher
      if (action === 'transmettreZone') return transmettreZone_(actor, payload);
      if (INV_ZONE.indexOf(action) !== -1) return investigationsZone_(actor, action, payload);
      if (action === 'listFiches') { actor.terr = perimetre_(user); return listFiches_(actor, payload); }
      // RCSE : consulte et corrige les fiches existantes de sa zone (ni création ni suppression)
      if (action === 'getFiche' || (action === 'saveFiche' && payload.id)) { actor.terr = perimetre_(user); return ACTIONS_CONNECTE[action](actor, payload); }
      if (['saveAgregat', 'getAgregat'].indexOf(action) !== -1 && payload.type !== 'flambees') fail_('La zone sanitaire saisit uniquement les flambées.');
      if (['saveAgregat', 'getAgregat', 'labListe', 'labEnvoi', 'labReceveurs', 'addPhoto', 'deletePhoto'].indexOf(action) !== -1) return ACTIONS_CONNECTE[action](actor, payload);
    }
    fail_('Ce compte de coordination est en lecture seule.');
  }
  // Compte d'affichage : lecture seule de chiffres agrégés et de photos, rien d'autre
  if (actor.role === 'ECRAN') {
    if (['me', 'changePassword', 'getDecoupage', 'photos', 'photo'].indexOf(action) !== -1) return ACTIONS_CONNECTE[action](actor, payload);
    if (['tableauBord', 'courbe', 'carte'].indexOf(action) !== -1) return ACTIONS_CONNECTE[action]({ user: actor.user, raw: { ID: user.ID, Role: 'ADMIN' }, role: 'ADMIN' }, {});
    fail_('Ce compte sert uniquement à l\u2019affichage.');
  }
  if ((action === 'addPhoto' || action === 'deletePhoto') && user.Role !== 'ADMIN' && !(actor.role === 'FOCAL' && user.Portee === 'ZONE')) fail_('Action réservée à l\u2019administrateur.');
  if (user.Role === 'ADMIN' && ['saveFiche', 'deleteFiche', 'saveReport', 'saveAgregat', 'saveInvestigation', 'deleteInvestigation', 'uploadFichierInv', 'deleteFichierInv', 'declarerDeces', 'annulerDeces', 'labSave', 'labEnvoi'].indexOf(action) !== -1)
    fail_('Niveau national : consultation seulement, sans modification des données.');
  // Le niveau national ne reçoit que les investigations transmises par les zones
  if (user.Role === 'ADMIN' && action === 'listInvestigations') return { ok: true, investigations: listInvestigations_().investigations.filter(function (i) { return i.DateTransmission; }) };
  if (ACTIONS_CONNECTE[action]) return ACTIONS_CONNECTE[action](actor, payload);
  if (ACTIONS_GESTION[action]) {
    if (actor.role !== 'ADMIN' && actor.role !== 'FOCAL') fail_('Action réservée à l\u2019administrateur et au point focal.');
    return ACTIONS_GESTION[action](actor, payload);
  }
  if (ACTIONS_ADMIN[action]) {
    if (user.Role !== 'ADMIN') fail_('Action réservée à l\u2019administrateur.');
    return ACTIONS_ADMIN[action](actor, payload);
  }
  fail_('Action inconnue : ' + action);
}

// ============================================================
// OUTILS FEUILLES
// ============================================================
function classeur_() { return SpreadsheetApp.openById(SPREADSHEET_ID); }

function feuille_(nom, entetes, fichier) {
  const ss = fichier ? ouvrir_(fichier) : classeur_();
  let sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    const h = entetes || COLS[nom];
    if (h.length > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, sh.getMaxRows(), Math.max(sh.getMaxColumns(), h.length)).setNumberFormat('@'); // tout en texte (garde les 0 des téléphones)
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

// Titres de colonnes de la feuille ; ceux qui manquent sont ajoutés à la suite
function entetes_(sh, attendu) {
  const h = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
  while (h.length && h[h.length - 1] === '') h.pop();
  const manque = attendu.filter(c => h.indexOf(c) === -1);
  if (manque.length) {
    const debut = h.length + 1, fin = h.length + manque.length;
    if (fin > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), fin - sh.getMaxColumns());
    sh.getRange(1, debut, sh.getMaxRows(), manque.length).setNumberFormat('@');
    sh.getRange(1, debut, 1, manque.length).setValues([manque]).setFontWeight('bold');
  }
  return h.concat(manque);
}

// Ajoute aux feuilles existantes les colonnes introduites par les nouvelles versions (une seule fois, mémorisé en cache).
// Une fois : les cas du 28/12/2026 au 03/01/2027 sont replacés en S53 2026
function recaler2027_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('recalage53')) return;
  avecVerrou_(() => {
    if (props.getProperty('recalage53')) return;
    DEP_VU = ''; ANNEES_VUES = null; MEMO = null;
    lire_(SH.FICHES).filter(f => { const d = String(f.DateNotification).slice(0, 10); return d >= '2026-12-28' && d <= '2027-01-03' && (Number(f.Annee) !== 2026 || Number(f.Semaine) !== 53); })
      .reverse()   // de bas en haut : une ligne déplacée ne décale pas les suivantes
      .forEach(f => { const w = semaineEpi_(String(f.DateNotification).slice(0, 10)); f.Annee = w.annee; f.Semaine = w.semaine; ecrireLigne_(SH.FICHES, f, f._row); });
    props.setProperty('recalage53', '1');
  });
}
function migrer_() {
  recaler2027_();
  const cache = CacheService.getScriptCache();
  if (cache.get('migre_v19')) return;
  const ss = classeur_();
  Object.keys(COLS).forEach(nom => {
    const sh = ss.getSheetByName(nom);
    if (!sh) return;
    entetes_(sh, COLS[nom]);
  });
  cache.put('migre_v19', '1', 21600);
}

// Lit une feuille en objets { colonne: valeur, _row: n° de ligne }.
function lire_(nom) {
  if (MEMO && MEMO[nom]) return MEMO[nom].map(o => Object.assign({}, o));
  // Fiches et rapports : classeur principal (données déjà saisies) + un fichier par année et par département
  let out = lireDans_(nom, '');
  if (PARTAGEES.indexOf(nom) !== -1) fichiersVisibles_().forEach(f => { out = out.concat(lireDans_(nom, f)); });
  if (MEMO) MEMO[nom] = out.map(o => Object.assign({}, o));
  return out;
}
function lireDans_(nom, fichier) {
  const sh = feuille_(nom, null, fichier);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  const h = vals[0];
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const o = { _row: fichier ? fichier + '!' + (i + 1) : i + 1 };
    for (let j = 0; j < h.length; j++) o[h[j]] = vals[i][j] === undefined ? '' : vals[i][j];
    if (nom === SH.USERS && o.Telephone !== '') o.Telephone = normTel_(o.Telephone);
    out.push(o);
  }
  if (MEMO) MEMO[nom] = out.map(o => Object.assign({}, o));
  return out;
}

function ecrireLigne_(nom, obj, ligne) {
  if (nom === SH.USERS && obj.ServiceCompte) obj = Object.assign({}, obj, { ServiceId: obj.ServiceCompte, Portee: obj.PorteeCompte === undefined ? obj.Portee : obj.PorteeCompte });
  let fichier = '';
  if (PARTAGEES.indexOf(nom) !== -1) {
    if (ligne) {
      const r = reperer_(ligne); fichier = r.fichier; ligne = r.ligne;
      const voulu = fichier && fichierAnnuel_(obj.Annee, obj.Departement);
      if (voulu && voulu !== fichier) { feuille_(nom, null, fichier).deleteRow(ligne); fichier = voulu; ligne = 0; }   // l'année a été corrigée
    } else fichier = fichierAnnuel_(obj.Annee, obj.Departement);
  }
  const sh = feuille_(nom, null, fichier);
  // Chaque valeur va sous le titre de colonne qui porte son nom, quel que soit l'ordre des colonnes de la feuille
  const h = entetes_(sh, COLS[nom]);
  const ancien = ligne && h.some(c => COLS[nom].indexOf(c) === -1) ? sh.getRange(ligne, 1, 1, h.length).getValues()[0] : [];
  const vals = h.map((c, i) => COLS[nom].indexOf(c) === -1 && obj[c] === undefined ? (ancien[i] === undefined ? '' : ancien[i]) : (obj[c] === undefined || obj[c] === null) ? '' : obj[c]);
  if (nom === SH.USERS) {   // la cellule est mise en texte avant l'écriture : le 0 reste
    if (!ligne) { ligne = sh.getLastRow() + 1; if (ligne > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1); }
    sh.getRange(ligne, h.indexOf('Telephone') + 1).setNumberFormat('@');
  }
  if (ligne) sh.getRange(ligne, 1, 1, h.length).setValues([vals]);
  else sh.appendRow(vals);
}

// Met la colonne Telephone en texte et remet tous les numéros à 10 chiffres
function corrigerTelephones() {
  const sh = feuille_(SH.USERS), col = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf('Telephone') + 1;
  if (!col) return;
  sh.getRange(1, col, sh.getMaxRows(), 1).setNumberFormat('@');
  const n = sh.getLastRow() - 1;
  if (n < 1) return;
  const plage = sh.getRange(2, col, n, 1);
  plage.setValues(plage.getValues().map(l => [l[0] === '' ? '' : normTel_(l[0])]));
}

// Numéro tapé à la main dans le Sheet : le 0 est rétabli aussitôt
function onEdit(e) {
  const r = e && e.range;
  if (!r) return;
  const sh = r.getSheet();
  if (sh.getName() !== 'Utilisateurs') return;
  const col = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf('Telephone') + 1;
  if (!col || col < r.getColumn() || col > r.getLastColumn()) return;
  for (let i = Math.max(2, r.getRow()); i <= r.getLastRow(); i++) {
    const c = sh.getRange(i, col), v = c.getValue();
    if (v !== '') c.setNumberFormat('@').setValue(normTel_(v));
  }
}

function supprimerLigne_(nom, ligne) { const r = reperer_(ligne); feuille_(nom, null, r.fichier).deleteRow(r.ligne); }

// ============================================================
// UN GOOGLE SHEET PAR ANNÉE ET PAR DÉPARTEMENT (fiches et rapports), créé à la première saisie
// ============================================================
const PARTAGEES = ['Fiches', 'Rapports'];
let DEP_VU = '', ANNEES_VUES = null, OUVERTS = {};
function ouvrir_(id) { return OUVERTS[id] || (OUVERTS[id] = SpreadsheetApp.openById(id)); }
function reperer_(ligne) { const p = String(ligne).split('!'); return p.length === 2 ? { fichier: p[0], ligne: Number(p[1]) } : { fichier: '', ligne: Number(ligne) }; }
const listeFichiers_ = () => jsonSur_(PropertiesService.getScriptProperties().getProperty('fichiersAnnuels'), {}) || {};
function fichierAnnuel_(annee, departement) {
  if (!Number(annee) || !departement) return '';
  const cle = Number(annee) + '|' + cleDep_(departement);
  const connu = listeFichiers_()[cle];
  if (connu) return connu;
  const verrou = LockService.getScriptLock(), deja = verrou.hasLock();
  if (!deja) verrou.waitLock(25000);
  try {
    const liste = listeFichiers_();
    if (!liste[cle]) {
      liste[cle] = SpreadsheetApp.create('Notification ' + Number(annee) + ' - ' + cleDep_(departement)).getId();
      PropertiesService.getScriptProperties().setProperty('fichiersAnnuels', JSON.stringify(liste));
    }
    return liste[cle];
  } finally { if (!deja) verrou.releaseLock(); }
}
// Seuls les fichiers du département du compte sont ouverts (tous pour l'administrateur)
function fichiersVisibles_() {
  const l = listeFichiers_();
  return Object.keys(l).filter(k => { const p = k.split('|'); return (!DEP_VU || p[1] === DEP_VU) && (!ANNEES_VUES || ANNEES_VUES.indexOf(Number(p[0])) !== -1); }).map(k => l[k]);
}
function definirPortee_(u, action, p) {
  const fs = u.Role !== 'ADMIN' && u.Role !== 'ECRAN' && u.FSId ? fsParId_(u.FSId) : null;
  DEP_VU = fs ? cleDep_(fs.Departement) : '';
  p = p || {};
  const cur = semaineEpi_(aujourdhui_()).annee, annees = [cur - 1, cur];   // par défaut : année en cours et précédente
  if (p.annee) annees.push(Number(p.annee));
  for (let a = Number(p.anneeDebut) || 0; a && a <= Number(p.anneeFin) && a < 2100; a++) annees.push(a);
  // Recherche d'une fiche précise ou investigation : toutes les années
  ANNEES_VUES = p.id || /Investigation|getFichierInv/.test(action) ? null : annees;
}

function avecVerrou_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function maintenant_() { return Utilities.formatDate(new Date(), FUSEAU, 'yyyy-MM-dd HH:mm:ss'); }
function aujourdhui_() { return Utilities.formatDate(new Date(), FUSEAU, 'yyyy-MM-dd'); }
function nouvelId_(prefixe) { return prefixe + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(); }
function txt_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 200); }
function entier_(v) { const n = Math.floor(Number(v)); return isFinite(n) && n > 0 ? n : 0; }

// ============================================================
// SEMAINE ÉPIDÉMIOLOGIQUE (semaine ISO : du lundi au dimanche)
// ============================================================
function dateDepuisStr_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return (d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]) ? d : null;
}
function strDepuisDate_(d) { return d.toISOString().slice(0, 10); }
// Semaines ISO (52 ou 53 selon l'année) ; l'administrateur peut fixer le début de la semaine 1 d'une année
let REGL_SEM = null;
function reglSemaines_() { return REGL_SEM || (REGL_SEM = JSON.parse(PropertiesService.getScriptProperties().getProperty('SEMAINES') || '{}')); }
function debutAnnee_(a) {
  if (reglSemaines_()[a]) return dateDepuisStr_(reglSemaines_()[a]).getTime();
  const j4 = Date.UTC(a, 0, 4);   // la semaine 1 est celle qui contient le 4 janvier (lundi à dimanche)
  return j4 - ((new Date(j4).getUTCDay() + 6) % 7) * 86400000;
}
function nbSemaines_(a) { return Math.round((debutAnnee_(a + 1) - debutAnnee_(a)) / 604800000); }
function semaineEpi_(s) {
  const d = dateDepuisStr_(s);
  if (!d) return null;
  let annee = d.getUTCFullYear() + 1;
  while (d.getTime() < debutAnnee_(annee)) annee--;
  return { annee: annee, semaine: 1 + Math.floor((d.getTime() - debutAnnee_(annee)) / 604800000) };
}
function bornesSemaine_(annee, semaine) {
  const d = debutAnnee_(annee) + (semaine - 1) * 604800000;
  const fin = semaine < nbSemaines_(annee) ? d + 6 * 86400000 : debutAnnee_(annee + 1) - 86400000;
  return { debut: strDepuisDate_(new Date(d)), fin: strDepuisDate_(new Date(fin)) };
}
function setSemaines_(a, p) {
  if (a.raw.Role !== 'ADMIN') fail_('Réservé à l’administrateur.');
  const an = Number(p.annee), d = dateDepuisStr_(String(p.debut || ''));
  if (!an || !d || Math.abs(d.getTime() - Date.UTC(an, 0, 1)) > 40 * 86400000) fail_('La semaine 1 doit commencer à 40 jours au plus du 1er janvier.');
  REGL_SEM = null;
  const r = reglSemaines_();
  r[an] = p.debut;
  PropertiesService.getScriptProperties().setProperty('SEMAINES', JSON.stringify(r));
  return { ok: true };
}
function cleSemaine_(a, s) { return a * 100 + s; }

// ============================================================
// AUTHENTIFICATION
// ============================================================
function secret_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SECRET', s); }
  return s;
}
function hex_(bytes) { return bytes.map(b => ('0' + ((b < 0 ? b + 256 : b)).toString(16)).slice(-2)).join(''); }
function hash_(sel, mdp) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sel + '|' + mdp, Utilities.Charset.UTF_8)); }
function normTel_(t) {
  let d = String(t || '').replace(/\D/g, '');
  d = d.replace(/^00229/, '');
  if (d.length > 8 && d.indexOf('229') === 0) d = d.slice(3);
  if (d.length === 9 && d.charAt(0) === '1') d = '0' + d;   // 0 de tête effacé par le tableur
  if (d.length === 8) d = '01' + d;                          // ancien numéro à 8 chiffres
  return d;
}
function signer_(msg) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(msg, secret_())); }
function creerToken_(userId) {
  const corps = Utilities.base64EncodeWebSafe(JSON.stringify({ u: userId, e: Date.now() + SESSION_MS }));
  return corps + '.' + signer_(corps);
}
// Agent d'une division : il peut passer dans toute division active du même service (lien ou bouton)
function divisionsSoeurs_(u) {
  const id = u.ServiceCompte || u.ServiceId;
  const s = u.Role === 'ACTEUR' && id ? serviceParId_(id) : null;
  return s && s.ParentId ? divisionsDe_(s.ParentId).filter(d => d.FSId === u.FSId && !estNomLabo_(d.Nom)) : [];
}
// Médecin : profession ou qualification, même mal orthographiée (« medcin », « medecin », « medicin »…)
function estMedecin_(u) {
  const t = [u.Qualification, u.Profession, u.ProfessionAutre].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\b(m[ea]d+[eiy]*[cs]+[iey]*n+e?s?)\b/.test(t) && !/infirmi|sage|aide|secretaire|assistant|technicien|etudiant/.test(t);
}
// Médecin d'un hôpital qui peut passer d'un service à l'autre
function peutTourner_(u) {
  const chezLui = u.ServiceCompte || u.ServiceId, s = chezLui ? serviceParId_(chezLui) : null;
  return u.Role === 'ACTEUR' && !!s && !estNomLabo_(s.Nom) && u.ServicesMultiples !== 'Non' && estMedecin_(u) && estHopital_(fsParId_(u.FSId));
}
// Services et divisions où le compte peut travailler : tout l'hôpital pour un médecin, sinon les divisions de son service
function servicesOuverts_(u) {
  if (!peutTourner_(u)) return divisionsSoeurs_(u).map(d => ({ ID: d.ID, Nom: d.Nom, Groupe: '' }));
  const chezLui = u.ServiceCompte || u.ServiceId;
  const l = servicesNotifiables_(u.FSId).map(x => ({ ID: x.ID, Nom: x.Nom, Groupe: x.ParentId ? (serviceParId_(x.ParentId) || {}).Nom || '' : '' }));
  // Chef d'un service à divisions : son service reste proposé, pour y revenir
  if (!l.some(x => x.ID === chezLui)) l.unshift({ ID: chezLui, Nom: serviceParId_(chezLui).Nom, Groupe: '' });
  return l;
}
// Compte vu dans la division demandée ; ServiceCompte garde la division d'origine, seule écrite dans le Sheet
function dansDivision_(u, id) {
  if (!id || id === u.ServiceId) return u;
  if (!servicesOuverts_(u).some(d => d.ID === id)) fail_('Vous ne pouvez pas travailler dans cette division : elle n\\u2019appartient pas à votre service.');
  // Un chef de division n'est chef que chez lui : ailleurs, il est agent
  return Object.assign({}, u, { ServiceId: id, ServiceCompte: u.ServiceId, Portee: u.Portee === 'RESP' ? '' : u.Portee, PorteeCompte: u.Portee });
}
function acteurDe_(u) { return { user: publicUser_(u), raw: u, role: roleDe_(u), fs: u.FSId ? fsParId_(u.FSId) : null, service: u.ServiceId ? serviceParId_(u.ServiceId) : null }; }
function perimetre_(u) { return roleDe_(u) === 'FOCAL' && ['COMMUNE', 'ZONE', 'DEPARTEMENT'].indexOf(u.Portee) !== -1 ? couvertes_(u).map(f => f.ID) : null; }
// Le lien est annulé si le mot de passe change ou si le compte est désactivé
function compteEcran_(token) {
  const p = String(token).split('.');
  let id = ''; try { id = Utilities.newBlob(Utilities.base64DecodeWebSafe(p[1])).getDataAsString(); } catch (e) { /* lien abîmé */ }
  const u = lire_(SH.USERS).find(x => x.ID === id);
  if (!u || String(u.Actif) !== 'Oui' || signer_(p[1] + '|' + u.Hash) !== p[2]) fail_('Lien d\u2019écran invalide ou annulé.');
  return u;
}
const INV_ZONE = ['listInvestigations', 'getInvestigation', 'getFichierInv', 'saveInvestigation', 'deleteInvestigation', 'uploadFichierInv', 'deleteFichierInv', 'transmettreInv'];
// Investigations de la zone : la zone ne voit et ne modifie que les siennes (ou celles qui portent sur ses cas)
function investigationsZone_(a, action, p) {
  const zs = fsParId_(a.raw.FSId), ids = couvertes_(a.raw).map(f => f.ID), fiches = lire_(SH.FICHES).filter(f => ids.indexOf(f.FSId) !== -1).map(f => f.ID);
  const visible = r => (cleDep_(r.Departement) === cleDep_(zs.Departement) && r.ZoneSanitaire === zs.ZoneSanitaire) || jsonSur_(r.FicheIds, []).some(x => fiches.indexOf(x) !== -1);
  const toutes = lire_(SH.INVESTIGATIONS).filter(visible).sort((x, y) => String(y.DateCreation).localeCompare(String(x.DateCreation)));
  if (action === 'listInvestigations') return { ok: true, investigations: toutes.map(resumeInv_) };
  if (p.id && !toutes.some(r => r.ID === p.id)) fail_('Investigation hors de votre zone sanitaire.');
  if (action === 'saveInvestigation') p = Object.assign({}, p, { departement: zs.Departement, zoneSanitaire: zs.ZoneSanitaire, ficheIds: (p.ficheIds || []).filter(x => fiches.indexOf(x) !== -1) });
  return { getInvestigation: getInvestigation_, getFichierInv: getFichierInv_, saveInvestigation: saveInvestigation_, deleteInvestigation: deleteInvestigation_, uploadFichierInv: uploadFichierInv_, deleteFichierInv: deleteFichierInv_, transmettreInv: transmettreInv_ }[action](a, p);
}
// Investigations du département : lecture seule
function investigationsDep_(a, action, p) {
  const dep = cleDep_(fsParId_(a.raw.FSId).Departement);
  const ids = couvertes_(a.raw).map(f => f.ID), fiches = lire_(SH.FICHES).filter(f => ids.indexOf(f.FSId) !== -1).map(f => f.ID);
  const visible = r => !!r.DateTransmission && (cleDep_(r.Departement) === dep || jsonSur_(r.FicheIds, []).some(x => fiches.indexOf(x) !== -1));
  const toutes = lire_(SH.INVESTIGATIONS).filter(visible);
  if (action === 'listInvestigations') return { ok: true, investigations: toutes.map(resumeInv_) };
  if (!toutes.some(r => r.ID === p.id)) fail_('Investigation hors de votre département.');
  return action === 'getInvestigation' ? getInvestigation_(a, p) : getFichierInv_(a, p);
}

function verifierToken_(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || signer_(parts[0]) !== parts[1]) fail_('Session invalide. Reconnectez-vous.');
  let p;
  try { p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString()); } catch (e) { fail_('Session invalide. Reconnectez-vous.'); }
  if (!p || p.e < Date.now()) fail_('Session expirée. Reconnectez-vous.');
  const u = lire_(SH.USERS).find(x => x.ID === p.u);
  if (!u || String(u.Actif) !== 'Oui') fail_('Compte désactivé ou introuvable.');
  return u;
}
// Rôles : ADMIN (zone sanitaire / niveau central), FOCAL (point focal d'une formation sanitaire : valide le rapport et gère son équipe), ACTEUR (notificateur, éventuellement rattaché à un service). 'AGENT' = ancien nom du point focal.
function roleDe_(u) { return u.Role === 'ADMIN' ? 'ADMIN' : u.Role === 'ECRAN' ? 'ECRAN' : u.Role === 'ACTEUR' ? 'ACTEUR' : u.Role === 'SPSMEH' ? 'SPSMEH' : 'FOCAL'; }
function serviceParId_(id) { return id ? (lire_(SH.SERVICES).find(s => s.ID === id) || null) : null; }
function publicService_(s) { return { ID: s.ID, FSId: s.FSId, Nom: s.Nom, Actif: s.Actif, ParentId: s.ParentId || '', AgeMin: s.AgeMin || '', AgeMax: s.AgeMax || '' }; }
// Un service et ses sous-services
// Table parent → sous-services, gardée tant que la lecture des services n'a pas changé (évite de relire à chaque fiche)
let FAM_SRC = null, FAM = null;
function famille_(id) {
  if (!FAM || !MEMO || MEMO[SH.SERVICES] !== FAM_SRC) {
    FAM = {};
    lire_(SH.SERVICES).forEach(s => { if (s.ParentId) (FAM[s.ParentId] || (FAM[s.ParentId] = [])).push(s.ID); });
    FAM_SRC = MEMO && MEMO[SH.SERVICES];
  }
  return [id].concat(FAM[id] || []);
}
// Divisions actives d'un service. S'il en a, son rapport n'est validé par personne : il se compile à partir des leurs.
const divisionsDe_ = id => id ? lire_(SH.SERVICES).filter(s => s.ParentId === id && String(s.Actif) === 'Oui') : [];
const chefAvecDivisions_ = u => u.Role === 'ACTEUR' && u.Portee === 'RESP' && divisionsDe_(u.ServiceId).length > 0;
// Nom affiché : « Service › Division » pour une division
function libelleService_(s) { const p = s && s.ParentId ? serviceParId_(s.ParentId) : null; return !s ? '' : p ? p.Nom + ' › ' + s.Nom : s.Nom; }
// Services qu'un acteur voit : le sien ; le responsable voit aussi les sous-services
const vus_ = a => a.raw.Portee === 'RESP' ? famille_(a.raw.ServiceId) : [a.raw.ServiceId];
const photoDe_ = u => String(u.Photo || '').indexOf('data:image/') === 0 ? u.Photo : '';
const estCoord_ = u => ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(u.Portee) !== -1;
// CACHET. Point focal (ou responsable du centre) : le sien. Chef de service ou de division : le sien.
// Agent : celui de sa division, sinon de son service ; hors hôpital, à défaut, celui du centre. Il n'en dépose jamais.
const estAgentSimple_ = u => u.Role === 'ACTEUR' && u.Portee !== 'RESP' && !estNomLabo_((serviceParId_(u.ServiceId) || {}).Nom || '');
function cachetService_(serviceId, fs, comptes) {
  comptes = comptes || lire_(SH.USERS);
  let s = serviceId ? serviceParId_(serviceId) : null;
  while (s) {
    const id = s.ID, chef = comptes.find(x => x.Role === 'ACTEUR' && x.Portee === 'RESP' && x.ServiceId === id && String(x.Actif) === 'Oui' && x.Cachet);
    if (chef) return chef.Cachet;
    s = s.ParentId ? serviceParId_(s.ParentId) : null;
  }
  // Hôpital : jamais le cachet du point focal à la place de celui du service
  return fs && !estHopital_(fs) ? fs.Cachet || '' : '';
}
function cachetPour_(u, fs, comptes) {
  if (u.Role !== 'ACTEUR') return estCoord_(u) || u.Role === 'ADMIN' ? u.Cachet || '' : u.Cachet || (fs && fs.Cachet) || '';
  if (estAgentSimple_(u)) return cachetService_(u.ServiceId, fs, comptes);
  return u.Cachet || (fs && !estHopital_(fs) ? fs.Cachet || '' : '');
}
const publicFSPour_ = (u, fs) => Object.assign(publicFS_(fs), { Cachet: cachetPour_(u, fs) });
const trancheDe_ = s => ({ ID: s.ID, Nom: s.Nom, ParentId: s.ParentId || '', AgeMin: s.AgeMin || '', AgeMax: s.AgeMax || '' });
function tranchesDe_(u) {
  const s = u.ServiceId ? serviceParId_(u.ServiceId) : null;
  return s && s.ParentId ? divisionsDe_(s.ParentId).map(trancheDe_) : [];
}
function publicUser_(u) {
  return { Portee: u.Portee || '', ID: u.ID, Nom: u.Nom, Prenom: u.Prenom, Telephone: u.Telephone, Role: roleDe_(u), ServiceId: u.ServiceId || '', FSId: u.FSId, Qualification: u.Qualification, Signature: u.Signature || '', Cachet: estAgentSimple_(u) ? '' : u.Cachet || '', Email: u.Email || '', Provisoire: u.Provisoire || '', AvecDivisions: chefAvecDivisions_(u),
    Tranches: tranchesDe_(u), ChefDe: (u.PorteeCompte || u.Portee) === 'RESP' ? u.ServiceCompte || u.ServiceId || '' : '', Divisions: servicesOuverts_(u), Mobile: peutTourner_(u), ServicesMultiples: u.ServicesMultiples || '',
    Photo: photoDe_(u), Profession: u.Profession || '', ProfessionAutre: u.ProfessionAutre || '', Specialite: u.Specialite || '', Titre: u.Titre || '', Adresse: u.Adresse || '' };
}

function installer() {
  secret_();
  CacheService.getScriptCache().remove('migre_v15');
  Object.keys(COLS).forEach(n => feuille_(n));
  migrer_();
  creerAdminSiVide_();
  corrigerTelephones();
  TYPES_FICHES.forEach(t => feuille_('F_' + t, ['ID']));
  return 'Installation terminée. Compte administrateur : ' + ADMIN_INITIAL.telephone;
}

function creerAdminSiVide_() {
  if (lire_(SH.USERS).length) return;
  avecVerrou_(() => {
    if (lire_(SH.USERS).length) return;
    const mdp = mdpProvisoire_();
    const admin = Object.assign({ ID: nouvelId_('U'), Nom: ADMIN_INITIAL.nom, Prenom: ADMIN_INITIAL.prenom, Telephone: normTel_(ADMIN_INITIAL.telephone),
      Role: 'ADMIN', FSId: '', Qualification: 'Administrateur', Actif: 'Oui', Email: EMAIL_ADMIN, DateCreation: maintenant_(), Signature: '' }, champsProvisoires_(mdp));
    ecrireLigne_(SH.USERS, admin);
    envoyerAcces_(admin, mdp);
  });
}

// Le Google Sheet est la référence : si l'administrateur modifie la colonne MotDePasse (ou ajoute une ligne), la connexion en tient compte immédiatement.
function motDePasseOk_(u, mdp) {
  if (!mdp) return false;
  const direct = String(u.MotDePasse === undefined || u.MotDePasse === null ? '' : u.MotDePasse);
  if (direct !== '') return mdp === direct;
  return !!u.Sel && hash_(u.Sel, mdp) === u.Hash;
}
// Après une connexion réussie : complète une ligne créée à la main dans le Sheet (ID, actif) et aligne l'empreinte et le mot de passe visible.
function synchroniserCompte_(u, mdp) {
  if (u.Role === 'SPSMEH' && u.ID) return u;   // son nouveau mot de passe reste secret
  const enClair = String(u.MotDePasse || '') !== '';   // vide : mot de passe personnel, jamais réécrit en clair
  const besoin = !u.ID || u.Actif === '' || u.Actif === undefined || (enClair && (!u.Sel || hash_(u.Sel, mdp) !== u.Hash));
  if (!besoin) return u;
  return avecVerrou_(() => {
    const m = Object.assign({}, u);
    if (!m.ID) m.ID = nouvelId_('U');
    if (m.Actif === '' || m.Actif === undefined) m.Actif = 'Oui';
    if (!m.Role) m.Role = 'ACTEUR';
    if (!m.DateCreation) m.DateCreation = maintenant_();
    m.Sel = Utilities.getUuid(); m.Hash = hash_(m.Sel, mdp); m.MotDePasse = mdp;
    ecrireLigne_(SH.USERS, m, u._row);
    return m;
  });
}

function login_(p) {
  creerAdminSiVide_();
  const tel = normTel_(p.telephone);
  const cache = CacheService.getScriptCache();
  const cle = 'echecs_' + tel;
  if (Number(cache.get(cle) || 0) >= 8) fail_('Trop de tentatives. Réessayez dans 10 minutes.');
  let u = lire_(SH.USERS).find(x => normTel_(x.Telephone) === tel);
  // Code de récupération reçu par e-mail : il ne remplace l'ancien mot de passe que s'il est utilisé
  if (u && u.Secours && !motDePasseOk_(u, String(p.motDePasse || '')) && Number(u.SecoursFin) > Date.now()) {
    const s = String(u.Secours).split(':');
    if (hash_(s[0], String(p.motDePasse || '')) === s[1]) {
      u = Object.assign({}, u, { Sel: s[0], Hash: s[1], MotDePasse: '', Provisoire: 'Oui', Secours: '', SecoursFin: '' });
      ecrireLigne_(SH.USERS, u, u._row);
    }
  }
  if (u && String(u.Actif) === 'Attente' && !u.Hash && !String(u.MotDePasse || '')) fail_('Votre inscription attend la validation. Vous recevrez ensuite votre mot de passe par e-mail.');
  if (!u || !motDePasseOk_(u, String(p.motDePasse || ''))) {
    cache.put(cle, String(Number(cache.get(cle) || 0) + 1), 600);
    fail_('Téléphone ou mot de passe incorrect.');
  }
  u = synchroniserCompte_(u, String(p.motDePasse));
  // Mot de passe choisi avant cette version : sa copie chiffrée est créée à la connexion
  if (!u.MotDePasse && u.Role !== 'SPSMEH' && String(u.Actif) === 'Oui' && !dechiffrer_(u)) {
    const coffre = chiffrer_(String(p.motDePasse));
    avecVerrou_(() => {
      const frais = lire_(SH.USERS).find(x => x.ID === u.ID);
      if (frais && frais.Hash === u.Hash) ecrireLigne_(SH.USERS, Object.assign({}, frais, { Coffre: coffre }), frais._row);
    });
  }
  if (String(u.Actif) === 'Attente') fail_('Votre inscription attend la validation du point focal ou de l\u2019administrateur.');
  if (String(u.Actif) !== 'Oui') fail_('Ce compte est désactivé. Contactez l\u2019administrateur.');
  cache.remove(cle);
  marquerUtilise_(u);
  if (roleDe_(u) === 'FOCAL') assurerCompteLabo_(u.FSId);
  const fs = u.FSId ? fsParId_(u.FSId) : null;
  if (roleDe_(u) !== 'ADMIN' && (!fs || String(fs.Actif) !== 'Oui')) fail_('Votre formation sanitaire est désactivée. Contactez l\u2019administrateur.');
  let svc = u.ServiceId ? serviceParId_(u.ServiceId) : null;
  if (u.ServiceId && (!svc || String(svc.Actif) !== 'Oui')) fail_('Votre service est désactivé. Contactez le point focal.');
  // Connexion par le lien d'un service : on entre dans CE service, jamais dans un autre service ni en tant que centre
  const inv = String((p && p.invitation) || '');
  if (/^[ZDFC]-/.test(inv)) {
    const v = niveau_(inv);
    if (roleDe_(u) !== 'FOCAL' || (v.portee === 'CENTRE' ? !!u.Portee || u.FSId !== v.fs.ID : u.Portee !== v.portee) || !fs || cleDep_(fs.Departement) !== cleDep_(v.dep) || (v.portee === 'ZONE' && fs.ZoneSanitaire !== v.zs) || (v.portee === 'COMMUNE' && fs.Commune !== v.commune)) fail_('Ce lien est réservé aux comptes : ' + v.nom + '.');
  } else if (inv) {
    const cible = inv.indexOf('S-') === 0 ? serviceParId_(inv.slice(2)) : null;
    if (!cible || String(cible.Actif) !== 'Oui') fail_('Ce lien de service n\u2019est plus valable.');
    if (servicesOuverts_(u).some(d => d.ID === cible.ID)) { u = dansDivision_(u, cible.ID); svc = cible; }
    else if (roleDe_(u) !== 'ACTEUR' || u.ServiceId !== cible.ID) fail_('Ce lien est celui du service \u00ab ' + cible.Nom + ' \u00bb. Votre compte n\u2019est pas rattaché à ce service : utilisez le lien de votre propre service.');
  }
  return { ok: true, token: creerToken_(u.ID), user: publicUser_(u), fs: fs ? publicFSPour_(u, fs) : null, service: svc ? publicService_(svc) : null };
}

// ============================================================
// E-MAILS ET MOTS DE PASSE PROVISOIRES
// Les messages partent du compte Google qui a déployé ce script (l'adresse de l'administrateur).
// Indiquez ci-dessous l'adresse de la plateforme pour qu'elle figure dans les messages.
// ============================================================
const ADRESSE_PLATEFORME = '';
function testerCourriel() {
  const moi = String(Session.getEffectiveUser().getEmail()).toLowerCase();
  if (moi !== EMAIL_ADMIN) fail_('Vous êtes connecté avec ' + moi + '. Ouvrez et déployez ce script avec ' + EMAIL_ADMIN + '.');
  MailApp.sendEmail(EMAIL_ADMIN, 'Notification des cas : essai', 'L\u2019envoi des e-mails fonctionne.');
}
function emailValide_(v) {
  const e = txt_(v, 120).toLowerCase();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/.test(e)) fail_('Adresse e-mail invalide.');
  return e;
}
function courriel_(email, sujet, lignes, pieces) {
  if (!email) return false;
  try {
    MailApp.sendEmail({ to: email, subject: 'Notification des cas : ' + sujet, name: 'Notification des cas', attachments: pieces || [],
      body: lignes.concat(ADRESSE_PLATEFORME ? ['', 'Plateforme : ' + ADRESSE_PLATEFORME] : []).join('\n') });
    return true;
  } catch (e) { console.error(e); return false; }
}
const mdpProvisoire_ = () => 'Nc-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
function champsProvisoires_(mdp) { const sel = Utilities.getUuid(); return { Sel: sel, Hash: hash_(sel, mdp), MotDePasse: mdp, Provisoire: 'Oui', ConnecteLe: '', Secours: '', SecoursFin: '' }; }
const envoyerAcces_ = (u, mdp) => courriel_(u.Email, 'votre accès', ['Bonjour ' + u.Prenom + ' ' + u.Nom + ',', '', 'Nom d\u2019utilisateur : ' + u.Telephone, 'Mot de passe provisoire : ' + mdp, '', 'Vous pouvez vous connecter directement avec ce mot de passe. Changez ensuite ce mot de passe et ajoutez votre signature (et le cachet du service si vous en êtes responsable) : sans cela votre compte n\u2019est pas sécurisé.']);
const envoyerAdmission_ = (u, mdp) => courriel_(u.Email, 'votre compte est accepté', ['Bonjour ' + u.Prenom + ' ' + u.Nom + ',', '', 'Votre inscription est validée : vous êtes admis sur la plateforme.', '',
  'Numéro de téléphone : ' + u.Telephone, 'Mot de passe provisoire : ' + mdp, '', 'Connectez-vous avec ces deux informations, puis, dans « Mon compte », changez votre mot de passe et ajoutez votre signature (et le cachet du service si vous en êtes responsable).']);
const confirmerChangement_ = u => courriel_(u.Email, 'mot de passe modifié', ['Bonjour ' + u.Prenom + ' ' + u.Nom + ',', '', 'Le mot de passe du compte ' + u.Telephone + ' vient d\u2019être modifié.', 'Si ce n\u2019est pas vous, prévenez votre responsable.']);

// Première connexion : nouveau mot de passe, e-mail, signature et cachet
function premiereConnexion_(a, p) {
  const mdp = String(p.nouveau || '');
  motDePasseValide_(mdp);
  if (a.raw.Provisoire === 'Oui' && motDePasseOk_(a.raw, mdp)) fail_('Choisissez un mot de passe différent du mot de passe provisoire.');
  const email = emailValide_(p.email);
  const signature = p.signature ? imageValide_(p.signature) : a.raw.Signature || '';
  const cachet = p.cachet && !estAgentSimple_(a.raw) ? imageValide_(p.cachet) : '';
  const collectif = a.raw.Role === 'SPSMEH' || a.role === 'ADMIN' || (a.service && estNomLabo_(a.service.Nom));
  if (!signature && !collectif) fail_('La signature est obligatoire.');
  const centre = !estCoord_(a.raw) && a.raw.Role !== 'SPSMEH' && a.raw.FSId ? lire_(SH.FS).find(x => x.ID === a.raw.FSId) : null;
  const chef = a.raw.Role === 'ACTEUR' && a.raw.Portee === 'RESP';
  const manque = chef ? !cachet && !cachetPour_(a.raw, centre) : !!centre && a.raw.Role !== 'ACTEUR' && !centre.Cachet && !a.raw.Cachet && !cachet;
  if (manque && !collectif) fail_(chef ? 'Votre cachet de responsable est obligatoire.' : 'Le cachet est obligatoire.');
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === a.raw.ID), sel = Utilities.getUuid();
    const maj = Object.assign({}, u, { Sel: sel, Hash: hash_(sel, mdp), MotDePasse: '', Coffre: u.Role === 'SPSMEH' ? '' : chiffrer_(mdp), Provisoire: '', Email: email, Signature: signature, Secours: '', SecoursFin: '' }, cachet ? { Cachet: cachet } : {});
    ecrireLigne_(SH.USERS, maj, u._row);
    if (centre && a.raw.Role !== 'ACTEUR' && !centre.Cachet && cachet) ecrireLigne_(SH.FS, Object.assign({}, centre, { Cachet: cachet }), centre._row);
    confirmerChangement_(maj);
    return { ok: true, user: publicUser_(maj) };
  });
}
// Compte créé avant l'obligation de l'e-mail : numéro + mot de passe actuel confirment la personne, qui garde son mot de passe
function associerEmail_(a, p) {
  const cache = CacheService.getScriptCache(), cle = 'associer_' + a.raw.ID, essais = Number(cache.get(cle) || 0);
  if (essais >= 8) fail_('Trop de tentatives. Réessayez dans 10 minutes.');
  const mdp = String(p.motDePasse || ''), email = emailValide_(p.email);
  if (normTel_(p.telephone) !== normTel_(a.raw.Telephone) || !motDePasseOk_(a.raw, mdp)) {
    cache.put(cle, String(essais + 1), 600);
    fail_('Numéro de téléphone ou mot de passe incorrect.');
  }
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === a.raw.ID);
    if (u.Email) fail_('Une adresse e-mail est déjà associée à ce compte.');
    const maj = Object.assign({}, u, { Email: email }, !u.MotDePasse && u.Role !== 'SPSMEH' ? { Coffre: chiffrer_(mdp) } : {});
    ecrireLigne_(SH.USERS, maj, u._row);
    courriel_(email, 'adresse e-mail associée', ['Bonjour ' + u.Prenom + ' ' + u.Nom + ',', '', 'Cette adresse est maintenant associée au compte ' + u.Telephone + '.', 'Votre mot de passe ne change pas.']);
    return { ok: true, user: publicUser_(maj) };
  });
}
// Copie chiffrée du mot de passe personnel : illisible dans le Sheet, elle permet seulement de le renvoyer à son propriétaire.
function masque_(iv, octets) {
  let cle = [];
  for (let i = 0; cle.length < octets.length; i++) cle = cle.concat(Utilities.computeHmacSha256Signature('coffre|' + iv + '|' + i, secret_()));
  return octets.map((b, i) => b ^ cle[i]);
}
function chiffrer_(mdp) { const iv = Utilities.getUuid(); return iv + ':' + Utilities.base64EncodeWebSafe(masque_(iv, Utilities.newBlob(mdp).getBytes())); }
// Renvoie '' si la copie manque ou ne correspond plus au mot de passe actuel
function dechiffrer_(u) {
  const c = String(u.Coffre || '').split(':');
  if (c.length !== 2) return '';
  try {
    const mdp = Utilities.newBlob(masque_(c[0], Utilities.base64DecodeWebSafe(c[1]))).getDataAsString();
    return hash_(u.Sel, mdp) === u.Hash ? mdp : '';
  } catch (e) { return ''; }
}
// Mot de passe oublié : le numéro (avec le 01) ET l'e-mail doivent être ceux du même compte
function oubli_(p) {
  const tel = String(p.telephone || '').replace(/[\s.\-()]/g, '').replace(/^(\+|00)?229(?=01)/, '');
  if (!/^01\d{8}$/.test(tel)) fail_('Saisissez votre numéro à 10 chiffres, commençant par 01.');
  const email = emailValide_(p.email);
  const cache = CacheService.getScriptCache(), cle = 'oubli_' + tel, essais = Number(cache.get(cle) || 0);
  if (essais >= 5) fail_('Trop de tentatives. Réessayez dans une heure.');
  cache.put(cle, String(essais + 1), 3600);
  const u = lire_(SH.USERS).find(x => (String(x.Actif) === 'Oui' || (String(x.Actif) === 'Attente' && String(x.MotDePasse || '') !== '')) && normTel_(x.Telephone) === tel && String(x.Email || '').trim().toLowerCase() === email);
  if (!u) fail_('Ce numéro et cet e-mail ne correspondent pas à un même compte. Vérifiez-les ou contactez votre responsable.');
  const bas = ['', 'Si vous n\u2019avez rien demandé, prévenez votre responsable.'];
  let mdp = String(u.MotDePasse || '') || dechiffrer_(u);
  const provisoire = !mdp;
  if (provisoire) {   // ancien mot de passe non récupérable : un provisoire, sans annuler l'actuel
    mdp = mdpProvisoire_();
    const sel = Utilities.getUuid();
    avecVerrou_(() => {
      const frais = lire_(SH.USERS).find(x => x.ID === u.ID);
      ecrireLigne_(SH.USERS, Object.assign({}, frais, { Secours: sel + ':' + hash_(sel, mdp), SecoursFin: String(Date.now() + 3600000) }), frais._row);
    });
  }
  if (!courriel_(u.Email, 'mot de passe oublié', ['Nom d\u2019utilisateur : ' + u.Telephone, (provisoire ? 'Mot de passe provisoire (valable 1 heure) : ' : 'Votre mot de passe : ') + mdp].concat(bas))) fail_('L\u2019e-mail n\u2019a pas pu être envoyé. Réessayez plus tard.');
  return { ok: true, provisoire: provisoire };
}
function changePassword_(a, p) {
  const u = a.raw;
  if (!motDePasseOk_(u, String(p.ancien || ''))) fail_('Ancien mot de passe incorrect.');
  motDePasseValide_(p.nouveau);
  return avecVerrou_(() => {
    const sel = Utilities.getUuid();
    ecrireLigne_(SH.USERS, Object.assign({}, u, { Sel: sel, Hash: hash_(sel, String(p.nouveau)), MotDePasse: '', Coffre: u.Role === 'SPSMEH' ? '' : chiffrer_(String(p.nouveau)), Provisoire: '' }), u._row);
    confirmerChangement_(u);
    return { ok: true };
  });
}
function motDePasseValide_(m) { if (String(m || '').length < 6) fail_('Le mot de passe doit contenir au moins 6 caractères.'); }

// ============================================================
// PROFIL (nom, qualification, signature) ET CACHET DU CENTRE
// ============================================================
function imageValide_(v) {
  v = String(v || '');
  if (!v) return '';
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+\/=]+$/.test(v)) fail_('Image invalide (PNG ou JPEG attendu).');
  if (v.length > 45000) fail_('Image trop volumineuse. Choisissez une image plus petite.');
  return v;
}
function getProfile_(a) {
  return { ok: true, user: publicUser_(a.raw), fs: a.fs ? publicFSPour_(a.raw, a.fs) : null };
}
function saveProfile_(a, p) {
  const nom = txt_(p.nom, 60), prenom = txt_(p.prenom, 60);
  if (!nom) fail_('Le nom est obligatoire.');
  const signature = p.signature === undefined ? a.raw.Signature : imageValide_(p.signature);
  // Compte sans formation sanitaire (administrateur) : son cachet est conservé sur le compte lui-même
  const cachet = p.cachet === undefined || (a.raw.FSId && !estCoord_(a.raw)) ? undefined : imageValide_(p.cachet);
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === a.raw.ID);
    const tel = p.telephone === undefined ? '' : normTel_(p.telephone), change = tel && tel !== normTel_(u.Telephone);
    if (change && !/^01\d{8}$/.test(tel)) fail_('Le numéro doit comporter 10 chiffres et commencer par 01.');
    if (change && lire_(SH.USERS).some(x => x.ID !== u.ID && normTel_(x.Telephone) === tel)) fail_('Ce numéro de téléphone est déjà utilisé par un autre compte.');
    const maj = Object.assign({}, u, change ? { Telephone: tel } : {}, { Nom: nom, Prenom: prenom, Qualification: txt_(p.qualification, 80), Signature: signature }, champsMetier_(p), cachet === undefined ? {} : { Cachet: cachet }, p.email ? { Email: emailValide_(p.email) } : {});
    ecrireLigne_(SH.USERS, maj, u._row);
    return { ok: true, user: publicUser_(maj) };
  });
}
// Informations reprises dans les fiches ; un champ non envoyé reste tel quel
function champsMetier_(p) {
  const out = {};
  [['profession', 'Profession', 60], ['professionAutre', 'ProfessionAutre', 60], ['specialite', 'Specialite', 80], ['titre', 'Titre', 80], ['adresse', 'Adresse', 160]]
    .forEach(c => { if (p[c[0]] !== undefined) out[c[1]] = txt_(p[c[0]], c[2]); });
  return out;
}
// Photo de profil : petite vignette carrée préparée par l'application
function savePhoto_(a, p) {
  const photo = imageValide_(p.photo);
  if (photo.length > 20000) fail_('Photo trop volumineuse. Choisissez une autre image.');
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === a.raw.ID);
    const maj = Object.assign({}, u, { Photo: photo });
    ecrireLigne_(SH.USERS, maj, u._row);
    return { ok: true, user: publicUser_(maj) };
  });
}
function saveCachet_(a, p) {
  const fsId = a.raw.Role === 'ADMIN' ? p.fsId : a.raw.FSId;
  if (!fsId) fail_('Aucune formation sanitaire rattachée à ce compte.');
  if (a.raw.Role === 'ACTEUR' && estAgentSimple_(a.raw)) fail_('Le cachet est déposé par votre responsable : votre signature suffit.');
  const cachet = imageValide_(p.cachet);
  return avecVerrou_(() => {
    const f = lire_(SH.FS).find(x => x.ID === fsId);
    if (!f) fail_('Formation sanitaire introuvable.');
    // Le cachet d'un chef de service ou de division reste sur son compte : il ne remplace pas celui du centre
    if (a.raw.Role !== 'ACTEUR') ecrireLigne_(SH.FS, Object.assign({}, f, { Cachet: cachet }), f._row);
    // Le cachet choisi est aussi celui qui accompagne la signature de cette personne sur ses fiches
    if (a.raw.Role !== 'ADMIN') { const u = lire_(SH.USERS).find(x => x.ID === a.raw.ID); if (u) ecrireLigne_(SH.USERS, Object.assign({}, u, { Cachet: cachet }), u._row); }
    return { ok: true, fs: Object.assign(publicFS_(f), { Cachet: cachet }) };
  });
}

// ============================================================
// FORMATIONS SANITAIRES (paramétrage par commune)
// ============================================================
function publicFS_(f) { return { ID: f.ID, Arrondissement: f.Arrondissement, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, ZoneSigle: siglesZones_()[cleZone_(f.Departement, f.ZoneSanitaire)] || '', Commune: f.Commune, Nom: f.Nom, Type: f.Type, Secteur: f.Secteur, Actif: f.Actif, Cachet: f.Cachet || '' }; }
const DEPARTEMENTS = ['ALIBORI', 'ATACORA', 'ATLANTIQUE', 'BORGOU', 'COLLINES', 'COUFFO', 'DONGA', 'LITTORAL', 'MONO', 'OUEME', 'PLATEAU', 'ZOU'];
const cleDep_ = t => String(t).trim().toUpperCase().replace(/[ÉÈ]/g, 'E').replace('ATAKORA', 'ATACORA').replace('KOUFFO', 'COUFFO');
// Un compte département existe même avant l'enregistrement des formations sanitaires : rattachement virtuel « DEP:NOM »
function fsDep_(dep) { return { ID: 'DEP:' + cleDep_(dep), Departement: cleDep_(dep), ZoneSanitaire: '', Commune: '', Arrondissement: '', Nom: 'Département ' + cleDep_(dep), Actif: 'Oui' }; }
const cleZS_ = (dep, zs) => cleZone_(cleDep_(dep), zs);
// Compte zone sanitaire : rattaché à la zone elle-même (« ZS:DEP|zone »), même sans formation sanitaire
function fsZone_(dep, zs) { return { ID: 'ZS:' + dep + '|' + zs, Departement: dep, ZoneSanitaire: zs, Commune: '', Arrondissement: '', Nom: 'Zone sanitaire ' + zs, Actif: 'Oui' }; }
function zonesDuDep_(dep) {
  const z = {};
  lire_(SH.ZONES).concat(lire_(SH.FS)).forEach(x => { if (x.ZoneSanitaire && cleDep_(x.Departement) === cleDep_(dep)) z[cleZS_(dep, x.ZoneSanitaire)] = String(x.ZoneSanitaire); });
  (ZONES_PAYS[cleDep_(dep)] || []).forEach(n => { const k = cleZS_(dep, n); if (!z[k]) z[k] = n; });
  return Object.keys(z).map(k => z[k]).sort();
}
function saveZoneDep_(a, p) {
  const dep = fsParId_(a.raw.FSId).Departement, zs = txt_(p.zoneSanitaire, 80).replace(/\|/g, ' ');
  if (!zs) fail_('Indiquez le nom de la zone sanitaire.');
  return avecVerrou_(() => {
    if (zonesDuDep_(dep).some(z => cleZS_(dep, z) === cleZS_(dep, zs))) fail_('Cette zone sanitaire existe déjà.');
    ecrireLigne_(SH.ZONES, { ID: nouvelId_('ZS'), Departement: dep, ZoneSanitaire: zs, Sigle: '' });
    return { ok: true };
  });
}
// La zone crée et désactive ses seules formations sanitaires ; département et zone sont imposés par son compte
function fsDeZone_(a, action, p) {
  if (action === 'listFS') return { ok: true, fs: couvertes_(a.raw).map(publicFS_) };
  if (p.id && !couvertes_(a.raw).some(f => f.ID === p.id)) fail_('Formation sanitaire hors de votre zone.');
  if (action === 'setFSActif') return setFSActif_(a, p);
  const z = fsParId_(a.raw.FSId);
  if (action === 'importFS') return importFS_(a, { rows: (p.rows || []).map(r => Object.assign({}, r, { departement: z.Departement, zoneSanitaire: z.ZoneSanitaire })) });
  return saveFS_(a, Object.assign({}, p, { departement: cleDep_(p.departement) === cleDep_(z.Departement) ? p.departement : z.Departement, zoneSanitaire: z.ZoneSanitaire }));
}
function refuserAdminFS_(a) { if (a.raw.Role === 'ADMIN') fail_('Le paramétrage des formations sanitaires est réservé à la zone sanitaire.'); }
function fsParId_(id) { if (String(id).indexOf('ZS:') === 0) { const v = String(id).slice(3).split('|'); return fsZone_(v[0], v[1]); }
  return String(id).indexOf('DEP:') === 0 ? fsDep_(String(id).slice(4)) : lire_(SH.FS).find(f => f.ID === id) || null; }

// ============================================================
// SIGLES DES ZONES SANITAIRES (paramétrage par l'administrateur)
// Le sigle remplace le nom complet de la zone dans le champ « Zone sanitaire » du rapport imprimé (canevas 12_BJ).
// ============================================================
// Comparaison sans accents, tirets ni espaces : « Cové-Zagnanado » et « COVE ZAGNANADO » désignent la même zone
const cleZone_ = (dep, zs) => [dep, zs].map(t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')).join('|');

// Les 34 zones sanitaires du pays, par département
const ZONES_PAYS = {
  ALIBORI: ['Banikoara', 'Kandi-Gogounou-Segbana', 'Malanville-Karimama'],
  ATACORA: ['Kouande-Pehunco-Kerou', 'Natitingou-Boukoumbe-Toucountouna', 'Tanguieta-Materi-Cobly'],
  ATLANTIQUE: ['Abomey-Calavi-So-Ava', 'Allada-Toffo-Ze', 'Ouidah-Kpomasse-Tori-Bossito'],
  BORGOU: ['Bembereke-Sinende', 'Nikki-Kalale-Perere', "Parakou-N'Dali", 'Tchaourou'],
  COLLINES: ['Dassa-Glazoue', 'Savalou-Bante', 'Save-Ouesse'],
  COUFFO: ['Aplahoue-Djakotomey-Dogbo', 'Klouekanme-Toviklin-Lalo'],
  DONGA: ['Bassila', 'Djougou-Copargo-Ouake'],
  LITTORAL: ['Cotonou 1-4', 'Cotonou 2-3', 'Cotonou 5', 'Cotonou 6'],
  MONO: ['Come-Bopa-Grand-Popo-Houeyogbe', 'Lokossa-Athieme'],
  OUEME: ['Adjohoun-Bonou-Dangbo', 'Akpro-Misserete-Avrankou-Adjarra', 'Porto-Novo-Aguegues-Seme-Podji'],
  PLATEAU: ['Pobe-Adja-Ouere-Ketou', 'Sakete-Ifangni'],
  ZOU: ['Bohicon-Zakpota-Zogbodomey', 'Cove-Zagnanado-Ouinhi', 'Djidja-Abomey-Agbangnizoun']
};
const COMPTE_ZONE = 'Compte de la zone';

// Crée en une fois les comptes manquants des zones des départements demandés ; rend leurs identifiants
function comptesZones_(deps, zoneReinit) {
  return avecVerrou_(() => {
    const tous = lire_(SH.USERS), pris = tous.map(u => normTel_(u.Telephone)), r = [];
    deps.map(cleDep_).forEach(dep => zonesDuDep_(dep).forEach(zs => {
      const k = cleZS_(dep, zs);
      const memes = tous.filter(x => roleDe_(x) === 'FOCAL' && x.Portee === 'ZONE' && posteDe_(x) === 'ZONE|' + k);
      let u = memes.find(x => String(x.Actif) !== 'Non' && !libre_(x)) || memes.find(x => String(x.Actif) !== 'Non') || memes[0];
      const reinit = u && zoneReinit && cleZS_(dep, zoneReinit) === k;
      if (!u || reinit) {
        let ident = u && u.Telephone;
        if (!ident) { do { ident = '97' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'); } while (pris.indexOf(ident) !== -1); pris.push(ident); }
        const mdp = 'Zs-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8), sel = Utilities.getUuid();
        const o = Object.assign({ ID: nouvelId_('U'), Nom: 'Zone sanitaire', Prenom: zs, Role: 'FOCAL', Portee: 'ZONE', FSId: 'ZS:' + dep + '|' + zs, ServiceId: '', Qualification: COMPTE_ZONE, Signature: '', Actif: 'Oui', DateCreation: maintenant_() }, u || {}, { Telephone: ident, Sel: sel, Hash: hash_(sel, mdp), MotDePasse: mdp, Provisoire: 'Oui' });
        ecrireLigne_(SH.USERS, o, u && u._row);
        u = o;
      }
      r.push({ departement: dep, zone: zs, identifiant: String(u.Telephone), motDePasse: String(u.MotDePasse || ''), actif: u.Actif });
    }));
    return r;
  });
}
function zoneReinit_(a, p) {
  const dep = a.role === 'ADMIN' ? p.departement : a.fs.Departement;
  comptesZones_([dep], txt_(p.zone, 80));
  return { ok: true };
}
let SIGLES_ZONES_ = null; // lu une seule fois par exécution
function siglesZones_() {
  if (!SIGLES_ZONES_) {
    SIGLES_ZONES_ = {};
    lire_(SH.ZONES).forEach(z => { if (String(z.Sigle || '').trim()) SIGLES_ZONES_[cleZone_(z.Departement, z.ZoneSanitaire)] = String(z.Sigle).trim(); });
  }
  return SIGLES_ZONES_;
}

// Corrections du découpage faites par l'administrateur (une propriété par commune)
function getDecoupage_() {
  const p = PropertiesService.getScriptProperties().getProperties(), communes = {};
  Object.keys(p).filter(c => c.indexOf('DEC_') === 0).forEach(c => { communes[c.slice(4)] = JSON.parse(p[c]); });
  // Sigle de chaque zone, avec ses majuscules et minuscules (retrouvé aussi sous un ancien nom)
  const net = s => String(s || '').normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, ''), sigles = {};
  lire_(SH.ZONES).forEach(z => { if (String(z.Sigle || '').trim()) sigles[net(z.ZoneSanitaire)] = String(z.Sigle).trim(); });
  jsonSur_(p.ZONES_RENOMMEES, []).reverse().forEach(([d, ancien, n]) => { if (n && sigles[net(n)]) sigles[net(ancien)] = sigles[net(n)]; });
  const fs = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && /^pub/i.test(String(f.Secteur))).map(f => ({ n: f.Nom, c: f.Commune, a: f.Arrondissement }));
  return { ok: true, communes: communes, sigles: sigles, fsPubliques: fs };
}
function saveDecoupage_(a, p) {
  if (a.role !== 'ADMIN') fail_('Réservé à l\u2019administrateur.');
  const commune = txt_(p.commune, 60), liste = (Array.isArray(p.arrondissements) ? p.arrondissements : []).map(x => txt_(x, 60)).filter(x => x).slice(0, 40);
  if (!commune || !liste.length) fail_('Indiquez la commune et ses arrondissements.');
  PropertiesService.getScriptProperties().setProperty('DEC_' + commune, JSON.stringify({ z: txt_(p.zone, 80), a: liste }));
  return { ok: true };
}

function listZones_() {
  const sig = siglesZones_(), zones = {};
  lire_(SH.ZONES).forEach(z => { if (z.ZoneSanitaire) zones[cleZone_(z.Departement, z.ZoneSanitaire)] = { Departement: z.Departement, ZoneSanitaire: z.ZoneSanitaire, NbFS: 0, Sigle: String(z.Sigle || ''), FS: [] }; });
  lire_(SH.FS).forEach(f => {
    if (!f.ZoneSanitaire) return;
    const k = cleZone_(f.Departement, f.ZoneSanitaire);
    if (!zones[k]) zones[k] = { Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, NbFS: 0, Sigle: sig[k] || '', FS: [] };
    zones[k].NbFS++; zones[k].FS.push(f.Nom);
  });
  DEPARTEMENTS.forEach(d => ZONES_PAYS[d].forEach(n => { const k = cleZone_(d, n); if (!zones[k]) zones[k] = { Departement: d, ZoneSanitaire: n, NbFS: 0, Sigle: sig[k] || '', FS: [] }; }));
  const comptes = {};
  comptesZones_(DEPARTEMENTS).forEach(c => { comptes[cleZS_(c.departement, c.zone)] = c; });
  Object.keys(zones).forEach(k => { const z = zones[k]; z.Compte = comptes[cleZS_(z.Departement, z.ZoneSanitaire)] || null; });
  const l = Object.keys(zones).map(k => zones[k]).sort((a, b) => String(a.Departement).localeCompare(String(b.Departement)) || String(a.ZoneSanitaire).localeCompare(String(b.ZoneSanitaire)));
  const actives = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui');
  l.forEach(z => { z.Lien = lienNiveau_('Z', z.Departement, z.ZoneSanitaire); });
  const departements = Array.from(new Set(actives.map(f => f.Departement).filter(Boolean))).sort().map(d => ({ Departement: d, Lien: lienNiveau_('D', d, '') }));
  return { ok: true, zones: l, departements: departements };
}

function saveZones_(a, p) {
  const l = Array.isArray(p.zones) ? p.zones : [];
  if (!l.length) fail_('Aucun sigle à enregistrer.');
  if (l.length > 500) fail_('Maximum 500 zones par enregistrement.');
  return avecVerrou_(() => {
    const exist = {};
    lire_(SH.ZONES).forEach(z => { exist[cleZone_(z.Departement, z.ZoneSanitaire)] = z; });
    let modifies = 0;
    l.forEach(z => {
      const dep = txt_(z.departement, 60), zs = txt_(z.zoneSanitaire, 80), sg = txt_(z.sigle, 40), cellule = /^[\d\s.,\/-]+$/.test(sg) ? "'" + sg : sg;   // un sigle en chiffres reste du texte
      if (!zs) return;
      const e = exist[cleZone_(dep, zs)];
      if (e) { if (String(e.Sigle || '') !== sg) { ecrireLigne_(SH.ZONES, Object.assign({}, e, { Sigle: cellule }), e._row); modifies++; } }
      else if (sg) { ecrireLigne_(SH.ZONES, { ID: nouvelId_('ZS'), Departement: dep, ZoneSanitaire: zs, Sigle: cellule }); modifies++; }
    });
    SIGLES_ZONES_ = null;
    return { ok: true, modifies: modifies };
  });
}

// Renommage d'une zone : toutes les lignes et les comptes rattachés suivent le nouveau nom
function renameZone_(a, p) {
  const dep = txt_(p.departement, 60), ancien = txt_(p.ancien, 80), nouveau = txt_(p.nouveau, 80).replace(/\|/g, ' ');
  if (!ancien || !nouveau) fail_('Indiquez le nouveau nom de la zone.');
  return avecVerrou_(() => {
    const kA = cleZS_(dep, ancien);
    if (cleZS_(dep, nouveau) !== kA && zonesDuDep_(dep).some(z => cleZS_(dep, z) === cleZS_(dep, nouveau))) fail_('Une zone porte déjà ce nom.');
    Object.keys(SH).forEach(n => lire_(SH[n]).forEach(x => {
      const o = Object.assign({}, x); let change = false;
      if (x.ZoneSanitaire && cleDep_(x.Departement) === cleDep_(dep) && cleZS_(dep, x.ZoneSanitaire) === kA) { o.ZoneSanitaire = nouveau; change = true; }
      const m = String(x.FSId || '').match(/^ZS:([^|]+)\|(.+)$/);
      if (m && cleDep_(m[1]) === cleDep_(dep) && cleZS_(dep, m[2]) === kA) { o.FSId = 'ZS:' + m[1] + '|' + nouveau; change = true; }
      if (change) ecrireLigne_(SH[n], o, x._row);
    }));
    // La liste préétablie ne doit pas faire réapparaître l'ancien nom
    const pr = PropertiesService.getScriptProperties(), r = jsonSur_(pr.getProperty('ZONES_RENOMMEES'), []);
    r.push([cleDep_(dep), ancien, nouveau]); pr.setProperty('ZONES_RENOMMEES', JSON.stringify(r));
    appliquerRenommages_(); SIGLES_ZONES_ = null;
    return { ok: true };
  });
}
// Suppression d'une zone sans formation sanitaire ni fiche : son compte est désactivé
function deleteZone_(a, p) {
  if (a.role !== 'ADMIN') fail_('Réservé à l\u2019administrateur.');
  const dep = txt_(p.departement, 60), zs = txt_(p.zoneSanitaire, 80), k = cleZS_(dep, zs);
  if (!zs) fail_('Zone non précisée.');
  return avecVerrou_(() => {
    const ici = x => x.ZoneSanitaire && cleZS_(x.Departement, x.ZoneSanitaire) === k;
    if (lire_(SH.FS).some(ici)) fail_('Cette zone a des formations sanitaires : elle ne peut pas être supprimée.');
    if (lire_(SH.FICHES).some(ici) || lire_(SH.RAPPORTS).some(ici)) fail_('Cette zone a des fiches ou des rapports : elle ne peut pas être supprimée.');
    lire_(SH.USERS).forEach(u => {
      const m = String(u.FSId || '').match(/^ZS:([^|]+)\|(.+)$/);
      if (m && cleZS_(m[1], m[2]) === k) ecrireLigne_(SH.USERS, Object.assign({}, u, { Actif: 'Non' }), u._row);
    });
    lire_(SH.ZONES).filter(ici).map(x => x._row).sort((x, y) => y - x).forEach(r => feuille_(SH.ZONES).deleteRow(r));
    const pr = PropertiesService.getScriptProperties(), l = jsonSur_(pr.getProperty('ZONES_RENOMMEES'), []);
    l.push([cleDep_(dep), zs, null]); pr.setProperty('ZONES_RENOMMEES', JSON.stringify(l));
    appliquerRenommages_(); SIGLES_ZONES_ = null;
    return { ok: true };
  });
}
function appliquerRenommages_() {
  jsonSur_(PropertiesService.getScriptProperties().getProperty('ZONES_RENOMMEES'), []).forEach(([dep, a, n]) => {
    const l = ZONES_PAYS[dep] || [], i = l.indexOf(a);
    if (i !== -1) { if (n) l[i] = n; else l.splice(i, 1); }
  });
}

function listFS_(a, p) {
  let l = lire_(SH.FS);
  if (p && p.zone && estZone_(a)) l = couvertes_(a.raw).filter(f => String(f.Actif) === 'Oui');
  else if (a.raw.Role !== 'ADMIN') l = l.filter(f => f.ID === a.raw.FSId);
  return { ok: true, fs: l.map(publicFS_) };
}

function validerFS_(p) {
  const o = { Departement: txt_(p.departement, 60), ZoneSanitaire: txt_(p.zoneSanitaire, 80), Commune: txt_(p.commune, 60), Nom: txt_(p.nom, 120), Type: txt_(p.type, 40), Secteur: txt_(p.secteur, 30), Arrondissement: txt_(p.arrondissement, 60) };
  // Types de formation sanitaire ; le secteur se choisit pour HZ et « Autres », il se déduit pour les autres types
  const types = ['CHD', 'HZ', 'CS public', 'CS privé', 'CHUD', 'CHU', 'CNHU', 'Autres'], sansAccent = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  o.Type = types.find(t => sansAccent(t) === sansAccent(o.Type));
  if (!o.Type) fail_('Type obligatoire : ' + types.join(', ') + '.');
  o.Secteur = o.Type === 'CS privé' ? (o.Secteur === 'Confessionnel' ? o.Secteur : 'Privé') : ['HZ', 'Autres'].indexOf(o.Type) !== -1 && ['Privé', 'Confessionnel'].indexOf(o.Secteur) !== -1 ? o.Secteur : 'Public';
  if (!o.Arrondissement) fail_('L\u2019arrondissement est obligatoire.');
  if (!o.Departement || !o.Commune || !o.Nom) fail_('Département, commune et nom de la formation sanitaire sont obligatoires.');
  return o;
}
const cleFS_ = o => [o.Departement, o.Commune, o.Nom].join('|').toUpperCase();

function saveFS_(a, p) {
  refuserAdminFS_(a);
  const o = validerFS_(p);
  return avecVerrou_(() => {
    const tous = lire_(SH.FS);
    if (tous.some(f => f.ID !== p.id && cleFS_(f) === cleFS_(o))) fail_('Cette formation sanitaire existe déjà dans cette commune.');
    if (p.id) {
      const f = tous.find(x => x.ID === p.id);
      if (!f) fail_('Formation sanitaire introuvable.');
      ecrireLigne_(SH.FS, Object.assign({}, f, o), f._row);
      servicesParDefaut_(f.ID, o.Type, o.Nom, p.unites);
      return { ok: true, id: f.ID };
    }
    const id = nouvelId_('FS');
    ecrireLigne_(SH.FS, Object.assign({ ID: id, Actif: 'Oui', DateCreation: maintenant_() }, o));
    servicesParDefaut_(id, o.Type, o.Nom, p.unites);
    return { ok: true, id: id };
  });
}

// Unités (CS) et services (HZ, CHD) créés d'office ; modifiables ensuite
function unitesSelonNom_(nom) {
  if (/^\s*csi\b/i.test(nom)) return ['Dispensaire'];
  if (/gyn|accouch|maternit/i.test(nom)) return ['Maternité'];
  return ['Dispensaire', 'Maternité'];
}
// choix : '' (selon le nom), 'D', 'M' ou 'DM' ; un choix explicite met à jour les unités existantes
function servicesParDefaut_(fsId, type, nom, choix) {
  const tous = lire_(SH.SERVICES).filter(x => x.FSId === fsId), cs = /^CS /.test(type);
  const voulu = cs && { D: ['Dispensaire'], M: ['Maternité'], DM: ['Dispensaire', 'Maternité'] }[choix];
  if (tous.length && !voulu) return;
  const noms = voulu || (cs ? unitesSelonNom_(nom) : ['Médecine', 'Pédiatrie', 'Maternité', 'Chirurgie', 'Urgences', 'Laboratoire']);
  if (voulu) tous.filter(x => x.Nom === 'Dispensaire' || x.Nom === 'Maternité').forEach(x => ecrireLigne_(SH.SERVICES, Object.assign({}, x, { Actif: noms.indexOf(x.Nom) === -1 ? 'Non' : 'Oui' }), x._row));
  noms.filter(n => !tous.some(x => x.Nom === n)).forEach(n => ecrireLigne_(SH.SERVICES, { ID: nouvelId_('SV'), FSId: fsId, Nom: n, Actif: 'Oui', DateCreation: maintenant_() }));
}

function importFS_(a, p) {
  refuserAdminFS_(a);
  const lignes = Array.isArray(p.rows) ? p.rows : [];
  if (!lignes.length) fail_('Aucune ligne à importer.');
  if (lignes.length > 1500) fail_('Maximum 1500 lignes par import.');
  return avecVerrou_(() => {
    const existantes = {};
    lire_(SH.FS).forEach(f => { existantes[cleFS_(f)] = true; });
    let ajoutes = 0, ignores = 0; const erreurs = [];
    const sh = feuille_(SH.FS);
    const aAjouter = [];
    lignes.forEach((r, i) => {
      let o;
      try { o = validerFS_(r); } catch (e) { erreurs.push('Ligne ' + (i + 1) + ' : ' + e.message); return; }
      if (existantes[cleFS_(o)]) { ignores++; return; }
      existantes[cleFS_(o)] = true;
      aAjouter.push(COLS.FormationsSanitaires.map(c => c === 'ID' ? nouvelId_('FS') : c === 'Actif' ? 'Oui' : c === 'DateCreation' ? maintenant_() : o[c] || ''));
      ajoutes++;
    });
    const titres = entetes_(sh, COLS.FormationsSanitaires);
    aAjouter.forEach(v => sh.appendRow(titres.map(c => { const i = COLS.FormationsSanitaires.indexOf(c); return i === -1 || v[i] === undefined ? '' : v[i]; })));
    aAjouter.forEach(v => servicesParDefaut_(v[COLS.FormationsSanitaires.indexOf('ID')], v[COLS.FormationsSanitaires.indexOf('Type')], v[COLS.FormationsSanitaires.indexOf('Nom')]));
    return { ok: true, ajoutes: ajoutes, ignores: ignores, erreurs: erreurs };
  });
}

function setFSActif_(a, p) {
  refuserAdminFS_(a);
  return avecVerrou_(() => {
    const f = lire_(SH.FS).find(x => x.ID === p.id);
    if (!f) fail_('Formation sanitaire introuvable.');
    f.Actif = p.actif ? 'Oui' : 'Non';
    ecrireLigne_(SH.FS, f, f._row);
    return { ok: true };
  });
}

// ============================================================
// SERVICES (d'une formation sanitaire : maternité, dispensaire, pédiatrie, urgences…)
// ============================================================
// Le laboratoire est un service standard des hôpitaux (HZ, CHD), transversal : ni créé ni désactivé à la main
const estNomLabo_ = n => /labo/i.test(String(n || ''));
const estHopital_ = fs => !!fs && ['HZ', 'CHD', 'CHUD', 'CHU', 'CNHU'].indexOf(fs.Type) !== -1;
function assurerLabo_(fsId) {
  if (!fsId || !estHopital_(fsParId_(fsId))) return;
  const actif = () => lire_(SH.SERVICES).some(x => x.FSId === fsId && estNomLabo_(x.Nom) && String(x.Actif) === 'Oui');
  if (actif()) return;
  avecVerrou_(() => {
    if (actif()) return;
    const x = lire_(SH.SERVICES).find(s => s.FSId === fsId && estNomLabo_(s.Nom));
    if (x) { x.Actif = 'Oui'; ecrireLigne_(SH.SERVICES, x, x._row); }
    else ecrireLigne_(SH.SERVICES, { ID: nouvelId_('SV'), FSId: fsId, Nom: 'Laboratoire', Actif: 'Oui', DateCreation: maintenant_() });
  });
}
// Compte du laboratoire : créé d'office avec le point focal d'un hôpital ; identifiants visibles par le point focal
function assurerCompteLabo_(fsId) {
  if (!fsId || !estHopital_(fsParId_(fsId))) return;
  assurerLabo_(fsId);
  const sv = lire_(SH.SERVICES).find(s => s.FSId === fsId && estNomLabo_(s.Nom) && String(s.Actif) === 'Oui');
  const existe = () => lire_(SH.USERS).some(u => u.ServiceId === sv.ID);
  if (!sv || existe()) return;
  avecVerrou_(() => {
    if (existe()) return;
    const pris = lire_(SH.USERS).map(u => normTel_(u.Telephone));
    let ident; do { ident = '99' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'); } while (pris.indexOf(ident) !== -1);
    const mdp = 'Lab-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8), sel = Utilities.getUuid();
    ecrireLigne_(SH.USERS, { ID: nouvelId_('U'), Nom: 'Laboratoire', Prenom: '', Telephone: ident, Role: 'ACTEUR', Portee: '', FSId: fsId, ServiceId: sv.ID,
      Qualification: 'Laboratoire', Signature: '', Actif: 'Oui', Sel: sel, Hash: hash_(sel, mdp), MotDePasse: mdp, Provisoire: 'Oui', DateCreation: maintenant_() });
  });
}
function listServices_(a, p) {
  assurerCompteLabo_(a.raw.Role === 'ADMIN' ? p.fsId : a.raw.FSId);
  let l = lire_(SH.SERVICES);
  const deZone = a.raw.Portee === 'ZONE' && couvertes_(a.raw).some(f => f.ID === p.fsId);
  if (a.raw.Role !== 'ADMIN' && !deZone) {
    l = l.filter(x => x.FSId === a.raw.FSId);
    if (a.role === 'ACTEUR' && a.raw.ServiceId) { const ids = vus_(a); l = l.filter(x => ids.indexOf(x.ID) !== -1); }
  } else if (p.fsId) l = l.filter(x => x.FSId === p.fsId);
  const noms = {}; l.forEach(x => { noms[x.ID] = String(x.Nom); });
  const cle = x => noms[x.ParentId] ? noms[x.ParentId] + '\u0001' + x.Nom : String(x.Nom);
  l.sort((x, y) => cle(x).localeCompare(cle(y)));
  const fs = fsParId_(a.raw.Role === 'ADMIN' ? p.fsId : a.raw.FSId);
  return { ok: true, hopital: !!(fs && estHopital_(fs)), services: l.map(publicService_) };
}
// Tranches d'âge des divisions : borne basse incluse, borne haute exclue. Saisie « 28 j », « 6 m » ou « 15 a ».
function jours_(v, defaut) {
  const m = String(v || '').match(/^(\d{1,4}) ([jma])$/);
  return m ? Math.round(Number(m[1]) * { j: 1, m: 30.4375, a: 365.25 }[m[2]]) : defaut;
}
function saveTranche_(a, p) {
  return avecVerrou_(() => {
    const tous = lire_(SH.SERVICES), x = tous.find(s => s.ID === p.id);
    if (!x || !x.ParentId) fail_('Choisissez une division.');
    const droit = a.role === 'ADMIN' || (a.raw.Portee === 'ZONE' && couvertes_(a.raw).some(f => f.ID === x.FSId)) || (a.raw.FSId === x.FSId && ((a.role === 'FOCAL' && !a.raw.Portee) || (a.raw.Portee === 'RESP' && a.raw.ServiceId === x.ParentId)));
    if (!droit) fail_('Réservé à l\u2019administrateur, au point focal et au chef du service.');
    const min = txt_(p.min, 8), max = txt_(p.max, 8), bas = jours_(min, 0), haut = jours_(max, 1e9);
    if (bas >= haut) fail_('La borne basse doit être inférieure à la borne haute.');
    if (min || max) {
      const autre = tous.find(s => s.ID !== x.ID && s.ParentId === x.ParentId && String(s.Actif) === 'Oui' && (s.AgeMin || s.AgeMax) && bas < jours_(s.AgeMax, 1e9) && jours_(s.AgeMin, 0) < haut);
      if (autre) fail_('Cette tranche chevauche celle de la division « ' + autre.Nom + ' ».');
    }
    ecrireLigne_(SH.SERVICES, Object.assign({}, x, { AgeMin: min, AgeMax: max }), x._row);
    return { ok: true };
  });
}
// Âge du cas en jours ; null s'il n'est pas connu assez précisément
function ageJoursCas_(d, dn) {
  const n = Date.parse(String(d.dateNaissance || '').slice(0, 10)), t = Date.parse(dn);
  if (n && t >= n) return Math.floor((t - n) / 864e5);
  const v = k => d[k] === '' || d[k] === undefined || d[k] === null ? null : Number(d[k]);
  const ans = v('ageAns'), mois = v('ageMois'), j = v('ageJours') !== null ? v('ageJours') : v('ageDecesJours') !== null ? v('ageDecesJours') : v('ageDebutJours');
  if (ans >= 1) return Math.round(ans * 365.25 + (mois || 0) * 30.4375);
  if (mois >= 1) return Math.round(mois * 30.4375 + (j || 0));
  return j;
}
// La fiche va dans la division du même service dont la tranche contient l'âge du cas
function divisionSelonAge_(svc, data, dn) {
  const s = svc && serviceParId_(svc.ID), age = ageJoursCas_(data, dn);
  if (!s || !s.ParentId || age === null || !isFinite(age)) return svc;
  const c = divisionsDe_(s.ParentId).find(x => (x.AgeMin || x.AgeMax) && age >= jours_(x.AgeMin, 0) && age < jours_(x.AgeMax, 1e9));
  if (c) return { ID: c.ID, Nom: c.Nom };
  // Âge hors de la tranche de la division choisie : la division sans tranche (s'il n'y en a qu'une)
  const libres = divisionsDe_(s.ParentId).filter(x => x.ID !== s.ID && !x.AgeMin && !x.AgeMax && !estNomLabo_(x.Nom));
  return (s.AgeMin || s.AgeMax) && !(age >= jours_(s.AgeMin, 0) && age < jours_(s.AgeMax, 1e9)) && libres.length === 1 ? { ID: libres[0].ID, Nom: libres[0].Nom } : svc;
}
function saveService_(a, p) {
  const fsId = a.role === 'ADMIN' ? p.fsId : a.raw.FSId;
  if (!fsParId_(fsId)) fail_('Choisissez la formation sanitaire.');
  const nom = txt_(p.nom, 80);
  if (!nom) fail_('Le nom du service est obligatoire.');
  return avecVerrou_(() => {
    const tous = lire_(SH.SERVICES);
    if (tous.some(x => x.ID !== p.id && x.FSId === fsId && String(x.Nom).toUpperCase() === nom.toUpperCase())) fail_('Ce service existe déjà.');
    if (p.id) {
      const x = tous.find(y => y.ID === p.id);
      if (!x || x.FSId !== fsId) fail_('Service introuvable.');
      if (estNomLabo_(x.Nom) || estNomLabo_(nom)) fail_('Le laboratoire est un service standard : il ne se crée pas et ne se renomme pas.');
      ecrireLigne_(SH.SERVICES, Object.assign({}, x, { Nom: nom }), x._row);
      return { ok: true, id: x.ID };
    }
    if (estNomLabo_(nom)) fail_('Le laboratoire est un service standard, créé automatiquement dans les hôpitaux.');
    const parentId = txt_(p.parentId, 40);
    if (parentId) {
      const m = tous.find(y => y.ID === parentId && y.FSId === fsId && String(y.Actif) === 'Oui');
      if (!estHopital_(fsParId_(fsId))) fail_('Les divisions sont réservées aux hôpitaux.');
      if (!m || m.ParentId || estNomLabo_(m.Nom)) fail_('Choisissez un service principal actif (hors laboratoire).');
    }
    const id = nouvelId_('SV');
    ecrireLigne_(SH.SERVICES, { ID: id, FSId: fsId, Nom: nom, Actif: 'Oui', DateCreation: maintenant_(), ParentId: parentId });
    return { ok: true, id: id };
  });
}
function setServiceActif_(a, p) {
  return avecVerrou_(() => {
    const x = lire_(SH.SERVICES).find(y => y.ID === p.id);
    if (!x || (a.role !== 'ADMIN' && x.FSId !== a.raw.FSId)) fail_('Service introuvable.');
    if (!p.actif && estNomLabo_(x.Nom) && estHopital_(fsParId_(x.FSId))) fail_('Le laboratoire est un service standard : il ne peut pas être désactivé.');
    if (!p.actif && lire_(SH.SERVICES).some(y => y.ParentId === x.ID && String(y.Actif) === 'Oui')) fail_('Désactivez d\u2019abord ses divisions.');
    x.Actif = p.actif ? 'Oui' : 'Non';
    ecrireLigne_(SH.SERVICES, x, x._row);
    return { ok: true };
  });
}

// Suppression définitive : seulement un service ou une division sans divisions, sans compte et sans donnée
function deleteService_(a, p) {
  return avecVerrou_(() => {
    const tous = lire_(SH.SERVICES), x = tous.find(y => y.ID === p.id);
    if (!x || (a.role !== 'ADMIN' && x.FSId !== a.raw.FSId)) fail_('Service introuvable.');
    const quoi = x.ParentId ? 'cette division' : 'ce service';
    if (estNomLabo_(x.Nom)) fail_('Le laboratoire est un service standard : il ne peut pas être supprimé.');
    if (tous.some(y => y.ParentId === x.ID)) fail_('Supprimez d\u2019abord ses divisions.');
    const lie = nom => lire_(nom).some(r => r.ServiceId === x.ID);
    if (lie(SH.USERS)) fail_('Des comptes sont rattachés à ' + quoi + ' : changez leur service ou supprimez-les d\u2019abord.');
    if (lie(SH.FICHES) || lie(SH.RAPPORTS) || lie(SH.AGREGATS)) fail_('Des fiches ou des rapports sont enregistrés pour ' + quoi + ' : désactivez au lieu de supprimer, pour les conserver.');
    supprimerLigne_(SH.SERVICES, x._row);
    return { ok: true };
  });
}

// ============================================================
// COMPTES
// ============================================================
// Formations couvertes par un point focal : son centre, sa commune ou sa zone sanitaire
function couvertes_(focal) {
  const toutes = lire_(SH.FS), base = fsParId_(focal.FSId);
  if (!base) return [];
  return toutes.filter(f => focal.Portee === 'DEPARTEMENT' ? cleDep_(f.Departement) === cleDep_(base.Departement) : focal.Portee === 'COMMUNE' ? f.Departement === base.Departement && f.Commune === base.Commune
    : focal.Portee === 'ZONE' ? cleZS_(f.Departement, f.ZoneSanitaire) === cleZS_(base.Departement, base.ZoneSanitaire) : f.ID === base.ID);
}
function libelleNiveau_(u) {
  const f = ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(u.Portee) !== -1 && fsParId_(u.FSId);
  return !f ? '' : u.Portee === 'DEPARTEMENT' ? 'Département ' + f.Departement : u.Portee === 'ZONE' ? 'Zone sanitaire ' + f.ZoneSanitaire : 'Commune ' + f.Commune;
}
function peutGererUser_(a, u) {
  if (a.role === 'FOCAL' && a.raw.Portee === 'DEPARTEMENT') return roleDe_(u) === 'FOCAL' && u.Portee === 'ZONE' && cleDep_((fsParId_(u.FSId) || {}).Departement) === cleDep_(fsParId_(a.raw.FSId).Departement);
  if (estZone_(a)) return roleDe_(u) === 'FOCAL' && (!u.Portee || u.Portee === 'COMMUNE') && couvertes_(a.raw).some(f => f.ID === u.FSId);
  return a.role === 'ADMIN' || (roleDe_(u) === 'ACTEUR' && couvertes_(a.raw).some(f => f.ID === u.FSId));
}

// UN SEUL COMPTE PAR POSTE de point focal (centre, commune, zone, département).
// Les services et les agents peuvent, eux, avoir plusieurs comptes.
function posteDe_(u) {
  const f = fsParId_(u.FSId), n = u.Portee || 'CENTRE';
  if (!f || n === 'CENTRE') return 'CENTRE|' + u.FSId;
  return n + '|' + (n === 'DEPARTEMENT' ? cleDep_(f.Departement) : n === 'ZONE' ? cleZS_(f.Departement, f.ZoneSanitaire) : cleDep_(f.Departement) + '|' + f.Commune);
}
// Un compte utilisé avec son mot de passe provisoire n'est plus « libre » : on retient sa première utilisation
function marquerUtilise_(u) {
  if (String(u.Provisoire) !== 'Oui' || u.ConnecteLe) return;
  u.ConnecteLe = maintenant_();
  avecVerrou_(() => {
    const frais = lire_(SH.USERS).find(x => x.ID === u.ID);
    if (frais && !frais.ConnecteLe) ecrireLigne_(SH.USERS, Object.assign({}, frais, { ConnecteLe: u.ConnecteLe }), frais._row);
  });
}
// Compte « libre » : créé d'office, jamais utilisé ni personnalisé (ni e-mail, ni mot de passe choisi, ni connexion)
const libre_ = u => !String(u.Email || '').trim() && String(u.Provisoire) === 'Oui' && !u.ConnecteLe;
// Renvoie la ligne libre à réutiliser pour ce poste ; refuse si le poste a déjà son titulaire
function lignePoste_(tous, neuf) {
  const memes = tous.filter(u => roleDe_(u) === 'FOCAL' && String(u.Actif) !== 'Non' && !u.Remplace && posteDe_(u) === posteDe_(neuf));
  const libre = memes.find(libre_);
  if (memes.length && !libre) fail_('Ce poste a déjà un compte. Connectez-vous avec ce compte (ou « Mot de passe oublié »). En cas de changement de titulaire, l\u2019ancien compte doit d\u2019abord être désactivé.');
  return libre || null;
}
// À exécuter UNE FOIS depuis l'éditeur Apps Script : retire les comptes créés d'office devenus des doublons
function supprimerComptesDoublons() {
  return avecVerrou_(() => {
    const focaux = lire_(SH.USERS).filter(u => roleDe_(u) === 'FOCAL' && String(u.Actif) !== 'Non');
    const occupes = focaux.filter(u => !libre_(u)).map(posteDe_);
    const doublons = focaux.filter(u => libre_(u) && occupes.indexOf(posteDe_(u)) !== -1).sort((a, b) => b._row - a._row);
    doublons.forEach(u => { Logger.log('Supprimé : ' + u.Nom + ' ' + u.Prenom + ' (' + u.Telephone + ')'); supprimerLigne_(SH.USERS, u._row); });
    occupes.filter((k, i) => occupes.indexOf(k) !== i).forEach(k => Logger.log('À vérifier à la main (deux titulaires) : ' + k));
    Logger.log(doublons.length + ' doublon(s) supprimé(s).');
  });
}

// Inscription : UNIQUEMENT par le lien d'un service (envoyé par le point focal ou l'administrateur).
// Un lien = un service d'une formation sanitaire ; il ne donne jamais le choix d'une autre structure ou d'un autre service.
// Le compte reste « Attente » jusqu'à son acceptation.
function structures_(p) {
  const inv = String((p && p.invitation) || '');
  if (/^[ZDFC]-/.test(inv)) { const v = niveau_(inv); return { ok: true, niveau: v.portee, structures: [{ id: v.fs.ID, nom: v.nom, services: [{ id: '', nom: v.portee === 'ZONE' ? 'Niveau zone sanitaire' : v.portee === 'COMMUNE' ? 'Niveau commune' : 'Niveau département' }] }] }; }
  if (inv.indexOf('S-') !== 0) fail_('L\u2019inscription se fait avec le lien de votre service, envoyé par votre point focal.');
  const s = lire_(SH.SERVICES).find(x => x.ID === inv.slice(2) && String(x.Actif) === 'Oui');
  const f = s && fsParId_(s.FSId);
  if (!f || String(f.Actif) !== 'Oui') fail_('Ce lien d\u2019inscription n\u2019est plus valable.');
  return { ok: true, structures: [{ id: f.ID, hopital: estHopital_(f), nom: f.Nom + ' (' + f.Commune + ')', services: [{ id: s.ID, nom: s.Nom, parent: s.ParentId ? (serviceParId_(s.ParentId) || {}).Nom || '' : '' }] }] };
}
// fonction : 'RESP' = surveillant de pavillon / chef de service (renseigne le rapport hebdomadaire du service)
//            'AGENT' = collecte seulement les fiches de notification
function inscription_(p) {
  const nom = txt_(p.nom, 60), prenom = txt_(p.prenom, 60), tel = normTel_(p.telephone);
  const fonction = p.fonction === 'RESP' ? 'RESP' : p.fonction === 'AGENT' ? 'AGENT' : '';
  if (!nom || !prenom) fail_('Le nom et le prénom sont obligatoires.');
  if (!/^01\d{8}$/.test(tel)) fail_('Le numéro doit comporter 10 chiffres et commencer par 01.');
  const lien = structures_(p), portee = lien.niveau || '';
  const labo = !portee && estNomLabo_(lien.structures[0].services[0].nom);
  if (!fonction && !labo && !portee) fail_('Choisissez votre fonction : surveillant de pavillon / chef de service, ou agent.');
  if (!portee && fonction !== 'RESP' && divisionsDe_(lien.structures[0].services[0].id).length) fail_('Ce service a des divisions : inscrivez-vous avec le lien de votre division.');
  const email = emailValide_(p.email);
  const st = structures_(p).structures[0]; // formation sanitaire et service imposés par le lien, jamais par le formulaire
  const signature = p.signature ? imageValide_(p.signature) : '';
  const cachet = p.cachet ? imageValide_(p.cachet) : '';
  if (!txt_(p.qualification, 80)) fail_('La qualification est obligatoire.');
  const resultat = avecVerrou_(() => {
    const tous = lire_(SH.USERS);
    if (tous.filter(u => String(u.Actif) === 'Attente').length >= 200) fail_('Trop d\u2019inscriptions en attente. Contactez l\u2019administrateur.');
    const neuf = (Object.assign({ Email: email, ID: nouvelId_('U'), Nom: nom, Prenom: prenom, Telephone: tel, Role: portee ? 'FOCAL' : 'ACTEUR', Portee: portee === 'CENTRE' ? '' : portee || (!labo && fonction === 'RESP' ? 'RESP' : ''), FSId: st.id, ServiceId: st.services[0].id,
      Qualification: txt_(p.qualification, 80) || (labo ? 'Laboratoire' : fonction === 'RESP' ? (lien.structures[0].services[0].parent ? 'Chef de division' : 'Surveillant de pavillon / chef de service') : 'Agent'), Signature: signature, Cachet: cachet, Specialite: txt_(p.specialite, 80), ServicesMultiples: p.multiples === 'Oui' || p.multiples === 'Non' ? p.multiples : '', Actif: 'Attente', DateCreation: maintenant_(), Sel: '', Hash: '', MotDePasse: '', Provisoire: 'Oui' }));
    // Centre qui a déjà son responsable : le nouveau peut lui demander de passer agent
    const titulaire = portee === 'CENTRE' ? titulairePoste_(tous, neuf) : null;
    if (titulaire) {
      const nomT = (titulaire.Prenom + ' ' + titulaire.Nom).trim();
      if (!p.demanderRemplacement) return { ok: true, posteOccupe: nomT };
      if (tous.some(u => u.Remplace === titulaire.ID && String(u.Actif) === 'Attente')) fail_('Une demande est déjà en attente auprès de ' + nomT + '.');
      if (tous.some(u => normTel_(u.Telephone) === tel)) fail_('Ce numéro de téléphone a déjà un compte.');
      ecrireLigne_(SH.USERS, Object.assign(neuf, { Remplace: titulaire.ID }));
      courriel_(titulaire.Email, 'demande de changement de responsable', ['Bonjour ' + nomT + ',', '', prenom + ' ' + nom + ' demande à être responsable de votre centre et à vous admettre comme agent, et non plus comme responsable.', 'Connectez-vous à la plateforme pour accepter ou refuser.']);
      return { ok: true, demande: nomT };
    }
    const cible = portee ? lignePoste_(tous, neuf) : labo ? tous.find(u => u.ServiceId === neuf.ServiceId && u.Nom === 'Laboratoire' && libre_(u) && String(u.Actif) !== 'Non') : null;
    if (tous.some(u => (!cible || u.ID !== cible.ID) && normTel_(u.Telephone) === tel)) fail_('Ce numéro de téléphone a déjà un compte.');
    // Poste déjà créé d'office : la même ligne du Sheet reçoit les informations de la personne
    if (cible) ecrireLigne_(SH.USERS, Object.assign({}, cible, neuf, { ID: cible.ID, Coffre: '', Photo: '', Secours: '', SecoursFin: '' }), cible._row);
    else ecrireLigne_(SH.USERS, neuf);
    // Cachet : enregistré seulement si la formation sanitaire n'en a pas encore (jamais remplacé à l'inscription)
    const centre = neuf.Role === 'FOCAL' && portee === 'CENTRE' && cachet && lire_(SH.FS).find(x => x.ID === st.id);
    if (centre && !centre.Cachet) ecrireLigne_(SH.FS, Object.assign({}, centre, { Cachet: cachet }), centre._row);
    return { ok: true };
  });
  if (resultat.posteOccupe) return resultat;
  // Accusé de réception : le mot de passe provisoire n'est créé et envoyé qu'à la validation
  resultat.envoye = courriel_(email, 'inscription reçue', ['Bonjour ' + prenom + ' ' + nom + ',', '', 'Votre inscription est enregistrée avec le numéro ' + tel + '.',
    'Après validation par votre responsable, vous recevrez à cette adresse votre mot de passe provisoire.']);
  return resultat;
}

function listUsers_(a) {
  const fsMap = {}, svMap = {};
  lire_(SH.FS).forEach(f => { fsMap[f.ID] = f; });
  const coord = a.role === 'FOCAL' && estCoord_(a.raw);
  if (a.role === 'FOCAL' && !coord) assurerCompteLabo_(a.raw.FSId);
  lire_(SH.SERVICES).forEach(x => { svMap[x.ID] = x; });
  let l = lire_(SH.USERS);
  if (a.role === 'FOCAL') l = l.filter(u => peutGererUser_(a, u));
  return { ok: true, users: l.map(u => Object.assign(publicUser_(u), { Cachet: '', MotDePasse: coord ? '' : u.MotDePasse || '', Actif: u.Actif, DateCreation: u.DateCreation, FSNom: libelleNiveau_(u) || (u.FSId && fsMap[u.FSId] ? fsMap[u.FSId].Nom : ''), Commune: u.FSId && fsMap[u.FSId] ? fsMap[u.FSId].Commune : '', ServiceNom: u.ServiceId ? libelleService_(svMap[u.ServiceId]) : '' })) };
}

// Mon équipe (zone sanitaire) : tous les comptes des formations sanitaires, centre par centre, sans mot de passe
function equipeZone_(a) {
  if (!estZone_(a)) fail_('Réservé à la zone sanitaire.');
  const sv = {}; lire_(SH.SERVICES).forEach(x => { sv[x.ID] = x.Nom; });
  const users = lire_(SH.USERS).filter(u => (roleDe_(u) === 'ACTEUR' || (roleDe_(u) === 'FOCAL' && !u.Portee)) && !estNomLabo_(sv[u.ServiceId] || ''));
  const affectable = f => !estHopital_(f) && /^pub/i.test(f.Secteur || 'Public');
  const centres = couvertes_(a.raw).filter(f => String(f.Actif) === 'Oui').map(f => ({ id: f.ID, affectable: affectable(f), services: affectable(f) ? servicesNotifiables_(f.ID).map(s => ({ id: s.ID, nom: s.Libelle })) : [], nom: f.Nom, commune: f.Commune, secteur: String(f.Secteur || 'Public'), lien: lienNiveau_('F', f.Departement, f.ID),
    comptes: users.filter(u => u.FSId === f.ID).map(u => ({ id: u.ID, nom: (u.Prenom + ' ' + u.Nom).trim(), tel: String(u.Telephone),
      role: roleDe_(u) === 'FOCAL' ? 'Point focal' : u.Portee === 'RESP' ? 'Responsable' : 'Agent', service: sv[u.ServiceId] || '',
      etat: u.Actif === 'Attente' ? 'En attente' : u.Actif !== 'Oui' ? 'Désactivé' : u.Provisoire === 'Oui' && !u.ConnecteLe ? 'Pas encore connecté' : 'Connecté' })) }));
  return { ok: true, centres: centres.sort((x, y) => String(x.commune).localeCompare(String(y.commune)) || String(x.nom).localeCompare(String(y.nom))) };
}

// Liste d'attente de toute la zone sanitaire : agents, responsables, points focaux et communes,
// même quand leur responsable direct ne s'est pas connecté pour les valider.
function enAttenteZone_(a, users) {
  const ids = couvertes_(a.raw).map(f => f.ID);
  return users.filter(u => String(u.Actif) === 'Attente' && ids.indexOf(u.FSId) !== -1 && ['ACTEUR', 'FOCAL'].indexOf(roleDe_(u)) !== -1 && u.Portee !== 'ZONE' && u.Portee !== 'DEPARTEMENT');
}
function attenteZone_(a) {
  if (!estZone_(a)) fail_('Réservé à la zone sanitaire.');
  const sv = {}, fs = {};
  lire_(SH.SERVICES).forEach(x => { sv[x.ID] = x.Nom; });
  lire_(SH.FS).forEach(x => { fs[x.ID] = x.Nom; });
  return { ok: true, personnes: enAttenteZone_(a, lire_(SH.USERS)).map(u => ({ id: u.ID, nom: (u.Prenom + ' ' + u.Nom).trim(), tel: String(u.Telephone),
    fonction: roleDe_(u) === 'ACTEUR' ? (u.Portee === 'RESP' ? 'Responsable' : 'Agent') : u.Portee === 'COMMUNE' ? 'Compte commune' : 'Point focal',
    lieu: [fs[u.FSId], sv[u.ServiceId]].filter(Boolean).join(', '), remplacement: !!u.Remplace })) };
}
// Validation en bloc, par lots de 15 (l'application enchaîne les lots).
// Les demandes de changement de responsable sont exclues : elles retirent son poste à quelqu'un et se traitent une par une.
function validerAttente_(a, p) {
  if (!estZone_(a)) fail_('Réservé à la zone sanitaire.');
  const ids = (Array.isArray(p.ids) ? p.ids : []).slice(0, 15);
  const acceptes = avecVerrou_(() => enAttenteZone_(a, lire_(SH.USERS)).filter(u => ids.indexOf(u.ID) !== -1 && !u.Remplace).map(u => {
    let mdp = String(u.MotDePasse || '');
    if (!u.Hash && !mdp) { mdp = mdpProvisoire_(); Object.assign(u, champsProvisoires_(mdp)); }
    u.Actif = 'Oui';
    ecrireLigne_(SH.USERS, u, u._row);
    return { u: u, mdp: mdp };
  }));
  // Les e-mails partent après avoir libéré le verrou, pour ne pas bloquer les autres utilisateurs
  return { ok: true, valides: acceptes.map(x => ({ id: x.u.ID, nom: (x.u.Prenom + ' ' + x.u.Nom).trim(), tel: String(x.u.Telephone), mdp: x.mdp,
    envoye: x.mdp ? envoyerAdmission_(x.u, x.mdp) : false })) };
}

// Affectation d'un agent d'un centre de santé public vers un autre : même compte, mêmes identifiants.
// Les données déjà saisies restent au centre de départ ; le cachet du centre y reste aussi.
function poserVisa_(u) {
  const fs = u.FSId ? fsParId_(u.FSId) : null;
  ecrireLigne_(SH.VISAS, { UserId: u.ID, FSId: u.FSId, Nom: u.Nom, Prenom: u.Prenom, Qualification: u.Qualification, Signature: u.Signature || '', Cachet: cachetPour_(u, fs), Le: maintenant_() });
}
function affecter_(a, p) {
  if (!estZone_(a)) fail_('Réservé à la zone sanitaire.');
  const r = avecVerrou_(() => {
    const tous = lire_(SH.USERS), u = tous.find(x => x.ID === p.id), zone = couvertes_(a.raw);
    const depart = u && zone.find(f => f.ID === u.FSId), arrivee = zone.find(f => f.ID === p.fsId && String(f.Actif) === 'Oui');
    const ok = f => f && !estHopital_(f) && /^pub/i.test(f.Secteur || 'Public');
    if (!u || String(u.Actif) !== 'Oui' || !(roleDe_(u) === 'ACTEUR' || (roleDe_(u) === 'FOCAL' && !u.Portee)) || estNomLabo_((serviceParId_(u.ServiceId) || {}).Nom || '')) fail_('Ce compte ne peut pas être affecté.');
    if (!ok(depart) || !ok(arrivee)) fail_('L\u2019affectation se fait entre centres de santé publics de votre zone.');
    if (depart.ID === arrivee.ID) fail_('Choisissez un autre centre.');
    const chef = p.fonction === 'CHEF', services = servicesNotifiables_(arrivee.ID);
    const serviceId = !chef && services.some(s => s.ID === p.serviceId) ? p.serviceId : '';
    if (!chef && services.length && !serviceId) fail_('Choisissez le service dans le nouveau centre.');
    const neuf = { ID: u.ID, Role: 'FOCAL', Portee: '', FSId: arrivee.ID };
    const titulaire = chef ? titulairePoste_(tous, neuf) : null;
    if (titulaire && !p.remplacer) return { posteOccupe: (titulaire.Prenom + ' ' + titulaire.Nom).trim() };
    poserVisa_(u);
    // Le centre garde son cachet, même s'il n'était enregistré que sur le compte du chef poste qui part
    if (roleDe_(u) === 'FOCAL' && u.Cachet && !depart.Cachet) ecrireLigne_(SH.FS, Object.assign({}, depart, { Cachet: u.Cachet }), depart._row);
    ecrireLigne_(SH.USERS, Object.assign({}, u, { FSId: arrivee.ID, Role: chef ? 'FOCAL' : 'ACTEUR', Portee: '', ServiceId: serviceId, Cachet: '' }), u._row);
    if (titulaire) retrograder_(titulaire.ID);
    // Compte de chef poste créé d'office et jamais utilisé : retiré pour éviter un doublon
    if (chef) tous.filter(x => x.ID !== u.ID && roleDe_(x) === 'FOCAL' && String(x.Actif) !== 'Non' && libre_(x) && posteDe_(x) === posteDe_(neuf))
      .forEach(x => ecrireLigne_(SH.USERS, Object.assign({}, x, { Actif: 'Non' }), x._row));
    return { u: u, centre: arrivee.Nom, chef: chef };
  });
  if (r.posteOccupe) return { ok: true, posteOccupe: r.posteOccupe };
  courriel_(r.u.Email, 'nouvelle affectation', ['Bonjour ' + r.u.Prenom + ' ' + r.u.Nom + ',', '', 'Vous êtes désormais affecté(e) à ' + r.centre + ' comme ' + (r.chef ? 'chef poste' : 'agent') + '.', 'Gardez le même numéro et le même mot de passe. Envoyez vos fiches en attente, appuyez sur « Quitter », puis reconnectez-vous.']);
  return { ok: true };
}

function saveUser_(a, p) {
  const nom = txt_(p.nom, 60), prenom = txt_(p.prenom, 60), tel = normTel_(p.telephone);
  let role = p.role === 'ADMIN' ? 'ADMIN' : p.role === 'ACTEUR' ? 'ACTEUR' : 'FOCAL';
  let fsId = p.fsId, serviceId = txt_(p.serviceId, 40);
  if (a.role === 'FOCAL') { role = 'ACTEUR'; fsId = a.raw.FSId; }
  const ancien = p.id ? lire_(SH.USERS).find(u => u.ID === p.id) : null;
  if (a.role === 'ADMIN' && (p.role === 'ECRAN' || (ancien && ancien.Role === 'ECRAN'))) role = 'ECRAN';
  if (!nom) fail_('Le nom est obligatoire.');
  if (!/^01\d{8}$/.test(tel) && !(ancien && normTel_(ancien.Telephone) === tel)) fail_('Le numéro doit comporter 10 chiffres et commencer par 01.');
  if (role === 'ADMIN' || role === 'ECRAN') { fsId = ''; serviceId = ''; }
  else if (!fsParId_(fsId)) fail_('Choisissez la formation sanitaire.');
  if (role !== 'ACTEUR') serviceId = '';
  if (serviceId) { const sv = serviceParId_(serviceId); if (!sv || sv.FSId !== fsId) fail_('Ce service n\u2019appartient pas à cette formation sanitaire.'); }
  if (role === 'ACTEUR' && !p.responsable && divisionsDe_(serviceId).length) fail_('Ce service a des divisions : rattachez l\u2019agent à l\u2019une d\u2019elles.');
  return avecVerrou_(() => {
    const tous = lire_(SH.USERS);
    if (tous.some(u => u.ID !== p.id && normTel_(u.Telephone) === tel)) fail_('Ce numéro de téléphone est déjà utilisé par un autre compte.');
    const champs = { Nom: nom, Prenom: prenom, Telephone: tel, Role: role, FSId: fsId || '', ServiceId: serviceId, Qualification: txt_(p.qualification, 80) };
    if (role === 'ACTEUR') champs.Portee = p.responsable ? 'RESP' : '';
    if (p.multiples === 'Oui' || p.multiples === 'Non') champs.ServicesMultiples = p.multiples;
    else if (a.role === 'ADMIN') champs.Portee = role === 'FOCAL' && ['COMMUNE', 'ZONE', 'DEPARTEMENT'].indexOf(p.portee) !== -1 ? p.portee : '';
    // E-mail obligatoire pour tout nouveau compte (sauf l'écran d'affichage, qui n'est pas une personne)
    if (p.email) champs.Email = emailValide_(p.email);
    else if (!p.id && role !== 'ECRAN') fail_('L\u2019adresse e-mail est obligatoire.');
    if (p.id) {
      const u = tous.find(x => x.ID === p.id);
      if (!u || !peutGererUser_(a, u)) fail_('Compte introuvable.');
      if (a.role === 'FOCAL') champs.FSId = u.FSId; // ne pas déplacer un acteur d'un autre centre
      if (u.ID === a.raw.ID && role !== 'ADMIN') fail_('Vous ne pouvez pas retirer votre propre rôle d\u2019administrateur.');
      const nouveau = p.motDePasse && String(p.motDePasse) !== String(u.MotDePasse || '');
      if (nouveau) { motDePasseValide_(p.motDePasse); Object.assign(champs, champsProvisoires_(String(p.motDePasse)), u.ID === a.raw.ID ? { Provisoire: '' } : {}); }
      const maj = Object.assign({}, u, champs);
      ecrireLigne_(SH.USERS, maj, u._row);
      return { ok: true, id: u.ID, envoye: nouveau ? envoyerAcces_(maj, String(p.motDePasse)) : false };
    }
    const mdp = String(p.motDePasse || '') || mdpProvisoire_();
    motDePasseValide_(mdp);
    const cible = role === 'FOCAL' ? lignePoste_(tous, champs) : null;
    const id = cible ? cible.ID : nouvelId_('U');
    const neuf = Object.assign({ ID: id, Actif: 'Oui', DateCreation: maintenant_() }, champsProvisoires_(mdp), champs);
    if (cible) ecrireLigne_(SH.USERS, Object.assign({}, cible, neuf, { Coffre: '', Photo: '' }), cible._row);
    else ecrireLigne_(SH.USERS, neuf);
    return { ok: true, id: id, mdp: mdp, envoye: envoyerAcces_(neuf, mdp) };
  });
}

// Changement de responsable d'un centre
function titulairePoste_(tous, neuf) {
  return tous.find(u => roleDe_(u) === 'FOCAL' && String(u.Actif) !== 'Non' && !u.Remplace && !libre_(u) && posteDe_(u) === posteDe_(neuf)) || null;
}
function retrograder_(id) {
  const t = lire_(SH.USERS).find(x => x.ID === id);
  if (t) poserVisa_(t);
  if (t) ecrireLigne_(SH.USERS, Object.assign(t, { Role: 'ACTEUR', Portee: '', ServiceId: '' }), t._row);
}
const demandeur_ = a => lire_(SH.USERS).find(u => u.Remplace === a.raw.ID && String(u.Actif) === 'Attente');
function remplacement_(a) {
  const d = a.role === 'FOCAL' && !a.raw.Portee ? demandeur_(a) : null;
  const sv = {}, fsNom = {}; lire_(SH.SERVICES).forEach(x => { sv[x.ID] = x.Nom; }); lire_(SH.FS).forEach(x => { fsNom[x.ID] = x.Nom; });
  // Admissions : seulement celles que ce compte doit lui-même autoriser (le niveau juste au-dessus)
  const direct = u => {
    if (roleDe_(u) === 'ACTEUR') return a.role === 'FOCAL' && !a.raw.Portee && u.FSId === a.raw.FSId;
    if (u.Portee === 'DEPARTEMENT') return a.raw.Role === 'ADMIN';
    if (u.Portee === 'ZONE') return a.raw.Portee === 'DEPARTEMENT' && peutGererUser_(a, u);
    return !u.Portee && estZone_(a) && peutGererUser_(a, u);
  };
  const admissions = a.role === 'ACTEUR' ? [] : lire_(SH.USERS).filter(u => String(u.Actif) === 'Attente' && !u.Remplace && direct(u))
    .map(u => ({ id: u.ID, nom: (u.Prenom + ' ' + u.Nom).trim(), tel: String(u.Telephone), qualification: u.Qualification,
      fonction: roleDe_(u) === 'ACTEUR' ? (u.Portee === 'RESP' ? 'Responsable' : 'Agent') : u.Portee === 'DEPARTEMENT' ? 'Compte département' : u.Portee === 'ZONE' ? 'Compte zone sanitaire' : 'Point focal du centre',
      lieu: [fsNom[u.FSId], sv[u.ServiceId]].filter(Boolean).join(', ') }));
  return { ok: true, demande: d ? { id: d.ID, nom: (d.Prenom + ' ' + d.Nom).trim(), tel: String(d.Telephone) } : null, admissions: admissions };
}
function repondreRemplacement_(a, p) {
  return avecVerrou_(() => {
    const d = demandeur_(a);
    if (a.role !== 'FOCAL' || a.raw.Portee || !d || d.ID !== p.id) fail_('Cette demande n\u2019est plus en attente.');
    if (!p.accepter) {
      feuille_(SH.USERS).deleteRow(d._row);
      courriel_(d.Email, 'demande refusée', ['Bonjour ' + d.Prenom + ' ' + d.Nom + ',', '', 'Le responsable actuel du centre a refusé votre demande. Voyez avec lui ou avec votre zone sanitaire.']);
      return { ok: true };
    }
    let mdp = String(d.MotDePasse || '');
    if (!d.Hash && !mdp) { mdp = mdpProvisoire_(); Object.assign(d, champsProvisoires_(mdp)); }
    Object.assign(d, { Actif: 'Oui', Remplace: '' });
    ecrireLigne_(SH.USERS, d, d._row);
    retrograder_(a.raw.ID);
    envoyerAdmission_(d, mdp);
    return { ok: true };
  });
}

function setUserActif_(a, p) {
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === p.id);
    if (!u || !peutGererUser_(a, u)) fail_('Compte introuvable.');
    if (u.ID === a.raw.ID) fail_('Vous ne pouvez pas désactiver votre propre compte.');
    const enAttente = String(u.Actif) === 'Attente';
    u.Actif = p.actif ? 'Oui' : 'Non';
    let mdp = p.actif && !u.Hash && !u.MotDePasse ? mdpProvisoire_() : '';
    if (mdp) Object.assign(u, champsProvisoires_(mdp));
    else if (p.actif && enAttente && u.Provisoire === 'Oui') mdp = String(u.MotDePasse || '');
    const remplace = p.actif && enAttente && u.Remplace;   // validation par la hiérarchie (responsable absent)
    if (remplace) { retrograder_(u.Remplace); u.Remplace = ''; }
    ecrireLigne_(SH.USERS, u, u._row);
    return mdp ? { ok: true, identifiant: u.Telephone, mdp: mdp, envoye: (enAttente ? envoyerAdmission_ : envoyerAcces_)(u, mdp) } : { ok: true };
  });
}

// Comptes d'agents qu'un responsable peut désactiver (agent muté ou parti) :
// point focal, commune, zone, département : les acteurs de leur ressort ; responsable de centre ou de service : ses agents
function agentsGeres_(a) {
  const resp = a.role === 'ACTEUR' && a.raw.Portee === 'RESP';
  if (a.role !== 'FOCAL' && !resp) fail_('Action réservée aux responsables.');
  const ids = resp ? [a.raw.FSId] : couvertes_(a.raw).map(f => f.ID);
  const labos = lire_(SH.SERVICES).filter(s => estNomLabo_(s.Nom)).map(s => s.ID);
  return lire_(SH.USERS).filter(u => u.Role === 'ACTEUR' && u.ID !== a.raw.ID && String(u.Actif) !== 'Attente' && ids.indexOf(u.FSId) !== -1 && labos.indexOf(u.ServiceId) === -1
    && (!resp || !a.raw.ServiceId && u.Portee !== 'RESP' || vus_(a).indexOf(u.ServiceId) !== -1 && (u.Portee !== 'RESP' || u.ServiceId !== a.raw.ServiceId)));
}
function listAgents_(a) {
  const fsMap = {}, svMap = {};
  lire_(SH.FS).forEach(f => { fsMap[f.ID] = f.Nom; });
  lire_(SH.SERVICES).forEach(s => { svMap[s.ID] = s.Nom; });
  return { ok: true, agents: agentsGeres_(a).map(u => ({ ID: u.ID, Nom: u.Nom, Prenom: u.Prenom, Telephone: u.Telephone, Photo: photoDe_(u), Responsable: u.Portee === 'RESP', Actif: u.Actif, FSNom: fsMap[u.FSId] || '', ServiceNom: libelleService_(serviceParId_(u.ServiceId)) })) };
}
function setAgentActif_(a, p) {
  return avecVerrou_(() => {
    const u = agentsGeres_(a).find(x => x.ID === p.id);
    if (!u) fail_('Compte introuvable.');
    u.Actif = p.actif ? 'Oui' : 'Non';
    ecrireLigne_(SH.USERS, u, u._row);
    return { ok: true };
  });
}

function deleteUser_(a, p) {
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === p.id);
    if (!u || !peutGererUser_(a, u)) fail_('Compte introuvable.');
    if (u.ID === a.raw.ID) fail_('Vous ne pouvez pas supprimer votre propre compte.');
    supprimerLigne_(SH.USERS, u._row);
    return { ok: true };
  });
}

// ============================================================
// FICHES DE NOTIFICATION
// ============================================================
function aplatir_(obj, prefixe, out) {
  out = out || {};
  Object.keys(obj || {}).forEach(k => {
    const v = obj[k], cle = prefixe ? prefixe + '_' + k : k;
    if (Array.isArray(v) && v.some(x => x && typeof x === 'object')) v.forEach((x, i) => { if (x && typeof x === 'object') aplatir_(x, cle + '_' + (i + 1), out); });
    else if (Array.isArray(v)) out[cle] = v.join('; ');
    else if (v && typeof v === 'object') aplatir_(v, cle, out);
    else out[cle] = (v === undefined || v === null) ? '' : v;
  });
  return out;
}

// Écrit (ou met à jour) la ligne de la fiche dans la feuille F_<type> : une colonne par rubrique du formulaire.
function ecrireFicheDetail_(type, id, data, fichier) {
  const sh = feuille_('F_' + type, ['ID'], fichier);
  const flat = aplatir_(data);
  let h = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
  const nouvelles = Object.keys(flat).filter(k => h.indexOf(k) === -1);
  if (nouvelles.length) {
    const besoin = h.length + nouvelles.length;
    if (besoin > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), besoin - sh.getMaxColumns());
    sh.getRange(1, h.length + 1, sh.getMaxRows(), nouvelles.length).setNumberFormat('@');
    sh.getRange(1, h.length + 1, 1, nouvelles.length).setValues([nouvelles]).setFontWeight('bold');
    h = h.concat(nouvelles);
  }
  const ligne = h.map(c => c === 'ID' ? id : (flat[c] === undefined ? '' : flat[c]));
  const last = sh.getLastRow();
  let cible = 0;
  if (last >= 2) {
    const ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) { cible = i + 2; break; }
  }
  if (cible) sh.getRange(cible, 1, 1, h.length).setValues([ligne]); else sh.appendRow(ligne);
}

function supprimerFicheDetail_(type, id, fichier) {
  const sh = (fichier ? ouvrir_(fichier) : classeur_()).getSheetByName('F_' + type);
  if (!sh || sh.getLastRow() < 2) return;
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (ids[i][0] === id) sh.deleteRow(i + 2);
}

// Une fiche supprimée disparaît partout. Son identifiant est retenu pour qu'un appareil qui la garde encore
// (envoi en attente, liste en mémoire) ne la recrée pas et ne l'affiche plus.
const idsSupprimes_ = () => lire_(SH.SUPPRIMEES).map(x => x.ID);
function effacerFiche_(f, a) {
  supprimerLigne_(SH.FICHES, f._row);
  supprimerFicheDetail_(f.Type, f.ID, reperer_(f._row).fichier);
  ecrireLigne_(SH.SUPPRIMEES, { ID: f.ID, Le: maintenant_(), Par: a && a.user ? (a.user.Prenom + ' ' + a.user.Nom).trim() : '' }, 0);
  lire_(SH.INVESTIGATIONS).forEach(r => {   // retirée aussi des cas cochés dans les investigations
    const ids = jsonSur_(r.FicheIds, []);
    if (ids.indexOf(f.ID) === -1) return;
    r.FicheIds = JSON.stringify(ids.filter(x => x !== f.ID));
    ecrireLigne_(SH.INVESTIGATIONS, r, r._row);
  });
}

function resumeFiche_(f) {
  const o = {};
  COLS.Fiches.forEach(c => { if (c !== 'Donnees') o[c] = f[c]; });
  const d = jsonSur_(f.Donnees, {}) || {};
  o.LaboRecu = !!(d.labo || {}).par;
  o.PourCompte = d.pourCompte || null;
  o.CodeEpid = codeEpid_(f);
  o.DateEpid = d.dateEpid || '';
  o.SignesGravite = f.Type === 'mapi' ? [].concat(d.gravite || []) : [];
  o.NumEpid = formatEpid_(o.NumEpid, o.CodeEpid);
  return o;
}

function peutVoirFiche_(a, f) { return filtrerFS_(a, {}, f) || (estLabo_(a) && f.FSId === a.raw.FSId && ficheLabo_(f)); }

// Délai de correction d'une fiche :
//  agent : dimanche 23 h 59 (fin de la semaine épidémiologique) ; surveillant de pavillon : lundi suivant 9 h ;
//  point focal : lundi 12 h ; RCSE (compte zone sanitaire) : lundi 23 h 59 ; l'administrateur n'est pas limité.
const estAgent_ = a => a.role === 'ACTEUR' && a.raw.Portee !== 'RESP';
// Niveaux qui peuvent notifier pour une formation sanitaire et un service : point focal, commune, zone, département
const niveauSup_ = a => a.role === 'FOCAL' && ['COMMUNE', 'ZONE', 'DEPARTEMENT'].indexOf(a.raw.Portee) !== -1;
const coordSansCorrection_ = a => niveauSup_(a) && a.raw.Portee !== 'ZONE';
// Un service à divisions n'est pas proposé : on choisit l'une de ses divisions
const servicesNotifiables_ = fsId => lire_(SH.SERVICES).filter(s => s.FSId === fsId && String(s.Actif) === 'Oui' && !estNomLabo_(s.Nom) && !divisionsDe_(s.ID).length).map(s => Object.assign(trancheDe_(s), { Libelle: libelleService_(s) }));
// Responsable d'un centre à plusieurs divisions : surveillant / chef de service sans service particulier
const respCentre_ = a => a.role === 'ACTEUR' && a.raw.Portee === 'RESP' && !a.raw.ServiceId;
const choisitCible_ = a => a.role === 'FOCAL' || respCentre_(a) || chefAvecDivisions_(a.raw);
function cibles_(a) {
  if (!choisitCible_(a)) fail_('Action réservée au point focal et aux niveaux supérieurs.');
  // chef d'un service à divisions : seulement ses propres divisions
  if (chefAvecDivisions_(a.raw)) return { ok: true, fs: [{ fs: publicFS_(a.fs), services: divisionsDe_(a.raw.ServiceId).map(trancheDe_) }] };
  return { ok: true, fs: couvertes_(a.raw).filter(f => String(f.Actif) === 'Oui').map(f => ({ fs: publicFS_(f), services: servicesNotifiables_(f.ID) })) };
}
// Formation sanitaire et service choisis par le notificateur, contrôlés côté serveur
function cibleNotification_(a, p) {
  // Fiche saisie hors connexion à l'ancien centre, envoyée après l'affectation : elle reste à l'ancien centre
  const o = p.origine;
  if (o && o.fsId && a.fs && o.fsId !== a.fs.ID && !p.cible) {
    const le = String(p.saisieLe || '').replace('T', ' ').slice(0, 19);
    const fs = le && lire_(SH.VISAS).some(v => v.UserId === a.raw.ID && v.FSId === o.fsId && String(v.Le) >= le) ? fsParId_(o.fsId) : null;
    if (!fs) fail_('Cette fiche a été saisie dans un autre centre : elle ne peut pas être envoyée avec votre affectation actuelle.');
    const s = o.serviceId ? serviceParId_(o.serviceId) : null;
    return { fs: fs, svc: s && s.FSId === fs.ID ? s : null, ancien: true };
  }
  if (estAgent_(a) && divisionsDe_(a.raw.ServiceId).length) fail_('Votre compte doit être rattaché à une division. Contactez votre point focal.');
  if (chefAvecDivisions_(a.raw)) {
    const div = divisionsDe_(a.raw.ServiceId).find(s => s.ID === (p.cible || {}).serviceId);
    if (!div) fail_('Choisissez la division concernée.');
    return { fs: a.fs, svc: div };
  }
  if ((a.role !== 'FOCAL' && !respCentre_(a)) || !p.cible) {
    if (niveauSup_(a)) fail_('Choisissez la formation sanitaire et le service concernés.');
    if (a.role === 'FOCAL' && a.fs && lire_(SH.SERVICES).some(s => s.FSId === a.fs.ID && divisionsDe_(s.ID).length)) fail_('Choisissez le service ou la division concerné(e).');
    return null;
  }
  const fs = couvertes_(a.raw).find(f => f.ID === p.cible.fsId && String(f.Actif) === 'Oui');
  if (!fs) fail_('Cette formation sanitaire n\u2019est pas dans votre ressort.');
  const liste = servicesNotifiables_(fs.ID), svc = liste.find(s => s.ID === p.cible.serviceId);
  if (liste.length && !svc) fail_('Choisissez le service concerné.');
  return { fs: fs, svc: svc || null };
}
const nomCle_ = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
// Les fiches d'avant la colonne CreeParId sont reconnues par le nom de leur auteur
function estAuteur_(a, f) { return f.CreeParId ? f.CreeParId === a.raw.ID : nomCle_(f.CreePar) === nomCle_(a.raw.Prenom + ' ' + a.raw.Nom); }
function modifiable_(a, annee, semaine) {
  if (a.raw.Role === 'ADMIN') return true;
  const fin = String(bornesSemaine_(Number(annee), Number(semaine)).fin).slice(0, 10);
  const lundi = new Date(new Date(fin + 'T00:00:00Z').getTime() + 86400000).toISOString().slice(0, 10);
  if (estAgent_(a)) return maintenant_() <= fin + ' 23:59:59';
  return maintenant_() <= lundi + ' ' + (a.role !== 'FOCAL' ? '09:00:00' : a.raw.Portee === 'ZONE' ? '23:59:59' : '12:00:00');
}
const MSG_CLOS = 'Le délai de correction de votre compte est dépassé.';

// ============================================================
// DOUBLONS : même maladie (ou décès), même sexe, âge proche, noms qui se ressemblent
// ============================================================
const DOUBLON_JOURS = 7;   // écart maximal entre les deux dates de notification
const TYPES_NOTIF_DECES = ['autres_deces', 'deces_maternel', 'deces_neonatal'];
const motsNom_ = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/[^A-Z]+/).filter(m => m && m !== 'BEBE' && m !== 'M');
function distance_(a, b) {
  let l = []; for (let j = 0; j <= b.length; j++) l.push(j);
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let j = 1; j <= b.length; j++) n.push(Math.min(n[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    l = n;
  }
  return l[b.length];
}
const motsProches_ = (a, b) => a === b || distance_(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 4 ? 1 : 0);
// L'ordre nom / prénoms ne compte pas ; un prénom en plus d'un côté non plus
function nomsProches_(x, y) {
  const court = motsNom_(x), long = motsNom_(y);
  if (court.length > long.length) return nomsProches_(y, x);
  if (!court.length || (court.length === 1 && long.length > 1)) return false;
  return court.every(m => { const i = long.findIndex(n => motsProches_(m, n)); if (i < 0) return false; long.splice(i, 1); return true; });
}
function agesProches_(a, b) {
  if (a === '' || b === '' || a === undefined || b === undefined) return true;
  const x = Number(a), y = Number(b), max = Math.max(x, y);
  return Math.abs(x - y) <= (max < 1 / 12 ? 5 / 365 : max < 2 ? 2 / 12 : max < 15 ? 1 : 2) + 0.005;
}
// Cherche dans tout le pays : le même cas peut être saisi par une autre formation sanitaire
function chercherDoublons_(c, exclus) {
  const dep = DEP_VU, annees = ANNEES_VUES;
  let fiches;
  DEP_VU = ''; ANNEES_VUES = [c.Annee - 1, c.Annee];
  try { fiches = lire_(SH.FICHES); } finally { DEP_VU = dep; ANNEES_VUES = annees; }
  const deces = TYPES_NOTIF_DECES.indexOf(c.Type) !== -1, jour = v => Date.parse(v instanceof Date ? Utilities.formatDate(v, FUSEAU, 'yyyy-MM-dd') : String(v).slice(0, 10));
  return fiches.filter(f => {
    if (exclus.indexOf(f.ID) !== -1) return false;
    if (deces ? TYPES_NOTIF_DECES.indexOf(f.Type) === -1 : f.Type !== c.Type || nomCle_(f.Maladie) !== nomCle_(c.Maladie)) return false;
    if (c.Sexe && f.Sexe && c.Sexe !== f.Sexe) return false;
    if (Math.abs(jour(f.DateNotification) - jour(c.DateNotification)) > DOUBLON_JOURS * 864e5) return false;
    if (!agesProches_(c.AgeAns, f.AgeAns)) return false;
    if (c.Type === 'deces_neonatal' && f.Type === 'deces_neonatal') {   // nouveau-nés : souvent « Bébé X », la mère fait foi
      const mere = (jsonSur_(f.Donnees, {}) || {}).nomMere;
      if (c.nomMere && mere) return nomsProches_(c.nomMere, mere);
    }
    return nomsProches_(c.Patient, f.Patient);
  }).slice(-5).reverse().map(f => ({ id: f.ID, type: f.Type, maladie: f.Maladie, patient: f.Patient, sexe: f.Sexe, age: f.AgeAns,
    date: String(f.DateNotification).slice(0, 10), par: f.CreePar, fs: f.FSNom, commune: f.Commune }));
}

// Enregistre la fiche et, pour un cas décédé, la notification de décès : sous un seul verrou, après tous les contrôles
function saveFiche_(a, p) {
  if (!p.deces) {
    const seule = preparerFiche_(a, p, {});
    return avecVerrou_(() => seule(true) || seule(false));
  }
  const d = p.deces;
  if (TYPES_NOTIF_DECES.indexOf(d.type) === -1 || TYPES_NOTIF_DECES.indexOf(p.type) !== -1 || p.type === 'pfa_contact' || !(p.meta || {}).deces) fail_('Notification de décès non valide pour cette fiche.');
  const idCas = txt_(p.id || p.clientId, 20), idDeces = txt_(d.clientId, 20);
  if (!idCas || !/^F-[0-9A-F]{8}$/.test(idDeces) || idDeces === idCas) fail_('Identifiant de synchronisation invalide.');
  const cas = preparerFiche_(a, p, { ficheDecesId: idDeces });
  const deces = preparerFiche_(a, { type: d.type, data: d.data, meta: d.meta, clientId: idDeces, saisieLe: p.saisieLe, cible: p.cible, origine: p.origine, confirme: d.confirme },
    { ficheOrigineId: idCas, parentId: p.id || '' });
  return avecVerrou_(() => {
    if (!p.id && idsSupprimes_().indexOf(idCas) !== -1) return cas(false);   // cas supprimé : son décès n'est pas recréé
    // droits, délais et doublons vérifiés avant d'écrire
    const x = cas(true); if (x) return x;
    const y = deces(true, [idCas]); if (y) return Object.assign(y, { surDeces: true });
    const r = cas(false), rd = deces(false);
    return Object.assign(r, { deces: { id: rd.id, type: d.type } });
  });
}

// MAPI grave : le corps du message reste sans nom de patient ; la fiche jointe (PDF) est réservée aux destinataires
const LIB_MAPI = {"dateNotification": "Date de notification", "nom": "Nom", "prenoms": "Prénoms", "sexe": "Sexe", "dateNaissance": "Date de naissance (non imprimée)", "ageAns": "Âge : années", "ageMois": "Âge : mois", "ageJours": "Âge : jours", "poids": "Poids (kg)", "taille": "Taille (cm)", "geoDep": "depResidence", "geoCom": "comResidence", "arrondissement": "Arrondissement", "village": "Quartier / village", "maison": "Maison", "telephone": "Téléphone du patient ou d’un parent", "produitPrisPar": "Produit pris", "trimestre": "Trimestre de la grossesse", "produitPrisAutre": "Autre manière (précisez)", "antecedents": "Cochez ce qui s’applique", "antecedentsAutre": "Autres (précisez)", "evenements": "Événements observés", "evenementAutre": "Si autres, décrire", "datePrise": "Date de prise / vaccination", "heurePrise": "Heure de prise (facultatif)", "dateApparition": "Date d’apparition de l’événement", "heureApparition": "Heure d’apparition (facultatif)", "delaiMois": "Mois", "delaiJours": "Jours", "delaiHeures": "Heures", "delaiMinutes": "Minutes", "produits": "produits", "gravite": "Signes de gravité", "evolution": "Évolution", "arretMedicament": "Arrêt du médicament", "arretEffet": "Si oui, l’effet indésirable a", "diminutionDose": "Diminution de la dose du médicament", "diminutionEffet": "Si oui, l’effet indésirable a", "readministre": "Le médicament a-t-il été réadministré ?", "reapparu": "Si réadministré, l’effet indésirable est-il réapparu ?", "notifNom": "Nom et prénom", "notifProfession": "Qualification", "notifProfessionAutre": "Autre qualification (précisez)", "notifSpecialite": "Spécialité", "notifTel": "Téléphone", "notifEmail": "Email"};
function fichePdf_(fs, ligne) {
  const e = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const d = aplatir_(jsonSur_(ligne.Donnees, {}) || {});
  const libelle = k => { const p = k.split('_'), n = p.filter(x => /^\d+$/.test(x)).join('.'); const c = p.filter(x => !/^\d+$/.test(x)).pop(); return (LIB_MAPI[c] || c) + (n ? ' (' + n + ')' : ''); };
  const date = v => String(v).replace(/^(\d{4})-(\d\d)-(\d\d)$/, '$3/$2/$1');
  const rangs = Object.keys(d).filter(k => d[k] !== '' && !/signature|cachet|photo|pourCompte|^labo/i.test(k) && String(d[k]).indexOf('data:') !== 0)
    .map(k => '<tr><th align="left" width="40%">' + e(libelle(k)) + '</th><td>' + e(date(d[k])) + '</td></tr>').join('');
  const html = '<html><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:10pt"><h2>Fiche de notification MAPI</h2><p>' + e(fs.Nom) + (ligne.ServiceNom ? ' · ' + e(ligne.ServiceNom) : '') +
    '<br>Notifiée le ' + e(date(ligne.DateNotification)) + ' (S' + e(ligne.Semaine) + ') · Réf. ' + e(ligne.ID) + '</p><table border="1" cellspacing="0" cellpadding="4" width="100%">' + rangs + '</table></body></html>';
  return Utilities.newBlob(html, 'text/html', 'fiche.html').getAs('application/pdf').setName(['Fiche MAPI', 'S' + ligne.Semaine, ligne.Annee, ligne.FSNom, ligne.ServiceNom].filter(Boolean).join('_').replace(/[\\/:*?"<>|]+/g, '-') + '.pdf');
}
function alerterGravite_(a, fs, ligne, signes) {
  let pieces = [];
  try { pieces = [fichePdf_(fs, ligne)]; } catch (e) { console.error(e); }   // l'alerte part même sans la pièce jointe
  const qui = fs.Nom + (ligne.ServiceNom ? ' (service ' + ligne.ServiceNom + ')' : '');
  lire_(SH.USERS).filter(u => String(u.Actif) === 'Oui' && u.Email && u.ID !== a.raw.ID && roleDe_(u) === 'FOCAL' &&
    ((!u.Portee && u.FSId === fs.ID) || (u.Portee === 'ZONE' && couvertes_(u).some(f => f.ID === fs.ID))))
    .forEach(u => courriel_(u.Email, 'ALERTE MAPI GRAVE - ' + qui, ['Bonjour ' + u.Prenom + ' ' + u.Nom + ',', '', qui + ' a notifié un cas de MAPI grave.',
      'Date de notification : ' + String(ligne.DateNotification).split('-').reverse().join('/') + ' (semaine S' + ligne.Semaine + ')',
      'Critère(s) de gravité : ' + signes.join(', '), '', pieces.length ? 'La fiche de notification est jointe. Document confidentiel.' : 'La fiche est consultable sur la plateforme.'], pieces));
}
// Contrôle une fiche et renvoie la fonction qui la vérifie (verification = true : rien n'est écrit) ou l'enregistre
function preparerFiche_(a, p, lien) {
  if (TYPES_FICHES.indexOf(p.type) === -1) fail_('Type de fiche inconnu.');
  const data = p.data && typeof p.data === 'object' ? p.data : fail_('Données manquantes.');
  if (!p.id && a.role !== 'ADMIN') data.notifNom = (a.user.Nom + ' ' + a.user.Prenom).trim();
  const pourQui = p.id || lien.parentId ? null : cibleNotification_(a, p);
  if (!p.id && a.role !== 'ADMIN') {   // partie notificateur et enquêteur : reprise de l'inscription si vide
    const moi = { notifQualif: a.raw.Qualification, notifTel: a.raw.Telephone, enqNom: data.notifNom, enqTitre: a.raw.Qualification, enqTel: a.raw.Telephone, enqStructure: niveauSup_(a) ? libelleNiveau_(a.raw) : a.fs && a.fs.Nom };
    Object.keys(moi).forEach(k => { if (!data[k] && moi[k]) data[k] = String(moi[k]); });
  }
  if (estLabo_(a)) fail_('Le laboratoire ne notifie pas de cas : il saisit ses résultats dans la page Laboratoire.');
  const dn = txt_(data.dateNotification, 10);
  const sem = semaineEpi_(dn);
  if (!sem) fail_('La date de notification est obligatoire (format valide).');
  if (dn > aujourdhui_()) fail_('La date de notification ne peut pas être dans le futur.');
  const m = p.meta || {};
  const meta = {
    Maladie: txt_(m.maladie, 60), Patient: txt_(m.nom, 120), Sexe: m.sexe === 'M' || m.sexe === 'F' ? m.sexe : '',
    AgeAns: isFinite(Number(m.ageAns)) && m.ageAns !== null && m.ageAns !== '' ? Math.round(Number(m.ageAns) * 100) / 100 : '',
    Statut: ['Suspect', 'Confirmé', 'Exclu'].indexOf(m.statut) === -1 ? 'Suspect' : m.statut,
    Deces: m.deces ? 'Oui' : 'Non', DecesType: ['maternel', 'neonatal', 'autre'].indexOf(m.decesType) === -1 ? '' : m.decesType
  };
  const json = JSON.stringify(data);
  if (json.length > 45000) fail_('La fiche est trop volumineuse.');
  // Notification hors connexion : l'identifiant est créé sur l'appareil (clientId) et la fiche est envoyée plus tard.
  // Un nouvel envoi du même clientId (réponse perdue, réseau instable) met à jour la fiche au lieu d'en créer une seconde.
  let cid = '';
  if (!p.id && p.clientId) { cid = txt_(p.clientId, 20); if (!/^F-[0-9A-F]{8}$/.test(cid)) fail_('Identifiant de synchronisation invalide.'); }
  const saisieLe = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(p.saisieLe || '')) && String(p.saisieLe) <= maintenant_() ? String(p.saisieLe) : '';   // heure réelle de saisie sur l'appareil

  return (verification, exclus) => {
    let existante = null, fs, svc = null;
    if (!p.id && cid) {
      existante = lire_(SH.FICHES).find(f => f.ID === cid) || null;
      if (existante && !peutVoirFiche_(a, existante)) fail_('Identifiant de synchronisation déjà utilisé.');
    }
    // Envoi tardif d'une fiche supprimée : accusé de réception, rien n'est écrit, l'appareil l'efface
    if (!existante && !p.id && cid && idsSupprimes_().indexOf(cid) !== -1) return verification ? null : { ok: true, id: cid, supprimee: true, annee: sem.annee, semaine: sem.semaine };
    if (p.id) {
      existante = lire_(SH.FICHES).find(f => f.ID === p.id);
      if (!existante) fail_('Fiche introuvable.');
      if (!peutVoirFiche_(a, existante)) fail_('Cette fiche appartient à une autre formation sanitaire.');
      // Modification concurrente : la saisie faite sur une ancienne version ne remplace rien
      const m = (jsonSur_(existante.Donnees, {}) || {}).modif;
      if (m && m.n !== Number(p.base || 0)) return { ok: true, conflit: m };
    }
    if (existante && coordSansCorrection_(a) && !estAuteur_(a, existante)) fail_('Vous ne pouvez corriger que les cas que vous avez notifiés.');
    if (existante && estAgent_(a) && !estAuteur_(a, existante)) fail_('Vous pouvez consulter cette fiche, mais seul l\u2019agent qui l\u2019a notifiée peut la modifier.');
    if (existante) {
      fs = fsParId_(existante.FSId);
      svc = existante.ServiceId ? { ID: existante.ServiceId, Nom: existante.ServiceNom } : null;
    } else if (lien.parentId) {   // cas déjà notifié puis décédé : la notification de décès suit la même structure
      const parent = lire_(SH.FICHES).find(f => f.ID === lien.parentId);
      if (!parent || !peutVoirFiche_(a, parent)) fail_('Fiche du cas introuvable.');
      fs = fsParId_(parent.FSId);
      svc = parent.ServiceId ? { ID: parent.ServiceId, Nom: parent.ServiceNom } : null;
    } else {
      if (a.raw.Role === 'ADMIN') fail_('Les fiches sont saisies par les agents des formations sanitaires.');
      fs = pourQui ? pourQui.fs : a.fs;
      svc = pourQui ? pourQui.svc : a.service ? { ID: a.service.ID, Nom: a.service.Nom } : null;
    }
    if (!fs) fail_('Formation sanitaire introuvable pour ce compte.');
    if (existante && (!modifiable_(a, existante.Annee, existante.Semaine) || !modifiable_(a, sem.annee, sem.semaine))) {
      // Renvoi d'une fiche hors connexion déjà reçue à l'identique : on confirme sans rien écrire
      const recu = jsonSur_(existante.Donnees, {}) || {};
      if (!p.id && Object.keys(data).every(k => k === 'labo' || JSON.stringify(data[k]) === JSON.stringify(recu[k]))) return verification ? null : { ok: true, id: existante.ID, annee: existante.Annee, semaine: existante.Semaine };
      fail_(MSG_CLOS);
    }
    // Décès verrouillé : une modification ne peut l'effacer que si elle vient de la personne qui l'a notifié
    const retrait = !!existante && existante.Deces === 'Oui' && meta.Deces === 'Non' && !!CHAMP_DECES[existante.Type];
    const decesNotifie = retrait ? ficheDuDeces_(existante, lire_(SH.FICHES)) : null;
    if (retrait && !peutRetirerDeces_(a, decesNotifie)) fail_('Ce cas est notifié décédé : seule la personne qui a notifié le décès peut le retirer.');
    // Doublon : toute nouvelle fiche est refusée ; seul un point focal (ou niveau supérieur) peut écarter un homonyme
    if (verification) {
      const peutEcarter = a.role === 'FOCAL';
      if (existante || (p.confirme === true && peutEcarter)) return null;
      const doublons = chercherDoublons_({ Type: p.type, Maladie: meta.Maladie, Patient: meta.Patient, Sexe: meta.Sexe, AgeAns: meta.AgeAns,
        Annee: sem.annee, DateNotification: dn, nomMere: data.nomMere }, (exclus || []).concat(cid || []));
      return doublons.length ? { ok: true, doublons: doublons, peutEcarter: peutEcarter } : null;
    }
    const id = existante ? existante.ID : (cid || nouvelId_('F'));
    const d2 = Object.assign({}, data); delete d2.labo;
    const av = existante ? jsonSur_(existante.Donnees, {}) || {} : {};
    // À l'hôpital, les tests (paludisme, dengue) et l'envoi des échantillons d'une FHV sont réservés au laboratoire
    if (p.type === 'fhv' && estHopital_(fs)) CHAMPS_LABO_FHV.forEach(k => { delete d2[k]; if (av[k] !== undefined) d2[k] = av[k]; });
    // Mention « notifié pour le compte de » : posée par le serveur à la création, puis conservée
    delete d2.pourCompte;
    delete d2.decesDeclare; if (av.decesDeclare) d2.decesDeclare = av.decesDeclare;
    delete d2.dateEpid; if (av.dateEpid) d2.dateEpid = av.dateEpid;
    if (existante) { if (av.pourCompte) d2.pourCompte = av.pourCompte; }
    else if (pourQui && !pourQui.ancien && !chefAvecDivisions_(a.raw)) d2.pourCompte = { par: (a.user.Prenom + ' ' + a.user.Nom).trim(), niveau: niveauSup_(a) ? libelleNiveau_(a.raw) : respCentre_(a) ? 'Responsable du centre de santé' : 'Point focal' };
    // Liens entre le cas et sa notification de décès, et trace du « ce n'est pas un doublon » : posés ici puis conservés
    delete d2.ficheDecesId; delete d2.ficheOrigineId; delete d2.doublonEcarte;
delete d2.modif;
if (existante) d2.modif = { n: ((av.modif || {}).n || 0) + 1, par: (a.user.Prenom + ' ' + a.user.Nom).trim(), le: maintenant_() };
    const decesDeja = /^F-[0-9A-F]{8}$/.test(String(p.decesExistant || '')) ? p.decesExistant : '';
    const liens = { ficheDecesId: av.ficheDecesId || lien.ficheDecesId || decesDeja, ficheOrigineId: av.ficheOrigineId || lien.ficheOrigineId,
      doublonEcarte: av.doublonEcarte || (p.confirme === true ? 'Confirmé non-doublon par ' + (a.user.Prenom + ' ' + a.user.Nom).trim() + ' le ' + maintenant_() : '') };
    if (retrait) { liens.ficheDecesId = ''; delete d2.decesDeclare; }
    Object.keys(liens).forEach(k => { if (liens[k]) d2[k] = liens[k]; });
    if (av.labo) { d2.labo = av.labo; Object.assign(d2, av.labo.champs || {}); if (p.type === 'maladie' && d2.maladie === 'Méningite') classerLcr_(d2, meta.AgeAns); }
    const avantSvc = svc ? svc.ID : '';
    svc = divisionSelonAge_(svc, data, dn);
    const classee = svc && svc.ID !== avantSvc;
    if (classee) CLASSEE = svc.Nom;
    const ligne = Object.assign({
      ID: id, Type: p.type, Annee: sem.annee, Semaine: sem.semaine, DateNotification: dn,
      FSId: fs.ID, FSNom: fs.Nom, Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, Commune: fs.Commune,
      CreePar: existante ? existante.CreePar : a.user.Prenom + ' ' + a.user.Nom, DateSaisie: existante ? existante.DateSaisie : (saisieLe || maintenant_()),
      ModifiePar: existante ? a.user.Prenom + ' ' + a.user.Nom : '', DateModification: existante ? maintenant_() : '', Donnees: JSON.stringify(d2),
      ServiceId: svc ? svc.ID : '', ServiceNom: svc ? svc.Nom : '', NumEpid: existante ? existante.NumEpid : '', CreeParId: existante ? existante.CreeParId || '' : a.raw.ID
    }, meta);
    if (existante && existante.Type !== p.type) fail_('Le type d\u2019une fiche ne peut pas être modifié.');
    ecrireLigne_(SH.FICHES, ligne, existante ? existante._row : 0);
    const avant = existante ? reperer_(existante._row).fichier : null;
    const cible = avant === '' ? '' : fichierAnnuel_(sem.annee, fs.Departement);
    if (avant && avant !== cible) supprimerFicheDetail_(p.type, id, avant);
    ecrireFicheDetail_(p.type, id, Object.assign({ fsNom: fs.Nom, commune: fs.Commune, annee: sem.annee, semaine: sem.semaine }, d2), cible);
    // Tient à jour les rapports déjà soumis (parties automatiques)
    rafraichirTout_(fs.ID, sem.annee, sem.semaine, svc ? svc.ID : '');
    if (classee) rafraichirTout_(fs.ID, sem.annee, sem.semaine, avantSvc);
    if (existante && (Number(existante.Annee) !== sem.annee || Number(existante.Semaine) !== sem.semaine)) rafraichirTout_(fs.ID, Number(existante.Annee), Number(existante.Semaine), svc ? svc.ID : '');
    if (retrait && TYPES_NOTIF_DECES.indexOf(decesNotifie.Type) !== -1) retirerDeces_(decesNotifie.ID);
    // Premier signe de gravité sur cette fiche : e-mail au point focal et à la zone sanitaire
    if (p.type === 'mapi' && [].concat(d2.gravite || []).length && ![].concat(av.gravite || []).length) alerterGravite_(a, fs, ligne, [].concat(d2.gravite));
    return { ok: true, id: id, annee: sem.annee, semaine: sem.semaine };
  };
}

// Un cas notifié par quelqu'un d'autre décède : la personne de garde remplit la notification de décès.
// La fiche de décès est à son nom ; la fiche du cas garde son auteur et passe seulement à « décédé ».
const CHAMP_DECES = { maladie: ['evolution', 'Décédé'], fhv: ['evolution', 'Décédé'], mpox: ['evolution', 'Décédé'], rage: ['evolution', 'Décédé'], tetanos_neonatal: ['decede', 'Oui'], pfa: ['resultatSuivi', 'Décès avant le suivi'], mapi: ['evolution', 'Décès'] };
function declarerDeces_(a, p) {
  if ((a.role !== 'ACTEUR' && a.role !== 'FOCAL') || niveauSup_(a)) fail_('Action réservée aux notificateurs de la formation sanitaire.');
  const lireCas = () => {
    const f = lire_(SH.FICHES).find(x => x.ID === p.id);
    if (!f || !peutVoirFiche_(a, f)) fail_('Fiche du cas introuvable.');
    if (!CHAMP_DECES[f.Type]) fail_('Cette fiche ne permet pas de déclarer un décès.');
    return f;
  };
  lireCas();
  const idDeces = txt_(p.clientId, 20), existant = /^F-[0-9A-F]{8}$/.test(String(p.decesExistant || '')) ? p.decesExistant : '';
  if (!existant && (TYPES_NOTIF_DECES.indexOf(p.type) === -1 || !/^F-[0-9A-F]{8}$/.test(idDeces) || idDeces === p.id)) fail_('Notification de décès non valide.');
  const deces = existant ? null : preparerFiche_(a, { type: p.type, data: p.data, meta: p.meta, clientId: idDeces, confirme: p.confirme }, { ficheOrigineId: p.id, parentId: p.id });
  return avecVerrou_(() => {
    let cas = lireCas();
    const d = jsonSur_(cas.Donnees, {}) || {};
    if (cas.Deces === 'Oui' || d.ficheDecesId) {
      if (d.ficheDecesId === idDeces) return { ok: true, id: cas.ID };   // réponse perdue puis renvoi
      fail_('Ce cas est déjà déclaré décédé.');
    }
    if (deces) { const x = deces(true, [cas.ID]); if (x) return x; deces(false); }
    cas = lireCas();
    const champ = CHAMP_DECES[cas.Type];
    d[champ[0]] = champ[1];
    d.ficheDecesId = existant || idDeces;
    d.decesDeclare = { par: (a.user.Prenom + ' ' + a.user.Nom).trim(), le: maintenant_() };
    Object.assign(cas, { Deces: 'Oui', Donnees: JSON.stringify(d), ModifiePar: d.decesDeclare.par, DateModification: d.decesDeclare.le });
    ecrireLigne_(SH.FICHES, cas, cas._row);
    ecrireFicheDetail_(cas.Type, cas.ID, Object.assign({ fsNom: cas.FSNom, commune: cas.Commune, annee: cas.Annee, semaine: cas.Semaine }, d), reperer_(cas._row).fichier);
    rafraichirTout_(cas.FSId, Number(cas.Annee), Number(cas.Semaine), cas.ServiceId || '');
    return { ok: true, id: cas.ID };
  });
}

// Un décès notifié est verrouillé : seule la personne qui l'a notifié peut le retirer (l'administrateur garde la main).
// Le notificateur du décès est l'auteur de la notification de décès liée ; à défaut, l'auteur de la fiche du cas.
const donneesDe_ = f => jsonSur_(f.Donnees, {}) || {};
function ficheDuDeces_(cas, fiches) {
  const id = donneesDe_(cas).ficheDecesId;
  return (id && fiches.find(f => f.ID === id)) || cas;
}
const peutRetirerDeces_ = (a, deces) => a.raw.Role === 'ADMIN' || (estAuteur_(a, deces) && modifiable_(a, deces.Annee, deces.Semaine));
function remettreVivant_(cas) {
  const d = donneesDe_(cas), champ = CHAMP_DECES[cas.Type];
  if (champ) { if (cas.Type === 'tetanos_neonatal') d[champ[0]] = 'Non'; else if (cas.Type === 'pfa' || cas.Type === 'mapi') delete d[champ[0]]; else d[champ[0]] = 'Vivant'; }
  if (cas.Type === 'mapi' && Array.isArray(d.gravite)) d.gravite = d.gravite.filter(x => x !== 'Décès');
  delete d.ficheDecesId; delete d.decesDeclare;
  Object.assign(cas, { Deces: 'Non', Donnees: JSON.stringify(d), DateModification: maintenant_() });
  ecrireLigne_(SH.FICHES, cas, cas._row);
  ecrireFicheDetail_(cas.Type, cas.ID, Object.assign({ fsNom: cas.FSNom, commune: cas.Commune, annee: cas.Annee, semaine: cas.Semaine }, d), reperer_(cas._row).fichier);
  rafraichirTout_(cas.FSId, Number(cas.Annee), Number(cas.Semaine), cas.ServiceId || '');
}
// Retire une notification de décès de la plateforme ; les cas qui y étaient liés redeviennent vivants
function retirerDeces_(id, a) {
  lire_(SH.FICHES).filter(f => donneesDe_(f).ficheDecesId === id).forEach(remettreVivant_);
  const f = lire_(SH.FICHES).find(x => x.ID === id);
  if (!f) return;
  effacerFiche_(f, a);
  rafraichirTout_(f.FSId, Number(f.Annee), Number(f.Semaine), f.ServiceId || '');
}
function annulerDeces_(a, p) {
  if (a.role !== 'ACTEUR' && a.role !== 'FOCAL') fail_('Action réservée à la personne qui a notifié le décès.');
  return avecVerrou_(() => {
    const fiches = lire_(SH.FICHES), f = fiches.find(x => x.ID === p.id);
    const estNotifDeces = !!f && TYPES_NOTIF_DECES.indexOf(f.Type) !== -1;
    if (!f) fail_('Fiche introuvable.');
    if (!estNotifDeces && f.Deces !== 'Oui') return { ok: true };
    const deces = estNotifDeces ? f : ficheDuDeces_(f, fiches);
    if (!estAuteur_(a, deces)) fail_('Seule la personne qui a notifié ce décès peut le retirer.');
    if (!modifiable_(a, deces.Annee, deces.Semaine)) fail_(MSG_CLOS);
    if (TYPES_NOTIF_DECES.indexOf(deces.Type) !== -1) retirerDeces_(deces.ID); else remettreVivant_(f);
    return { ok: true };
  });
}

// SUPPRESSION SÉLECTIVE des données, réservée à l'administrateur
const PURGEABLES = () => ({ fiches: SH.FICHES, rapports: SH.RAPPORTS, agregats: SH.AGREGATS, investigations: SH.INVESTIGATIONS });
function listPurge_(a) {
  if (a.role !== 'ADMIN') fail_('Réservé à l\u2019administrateur.');
  const fsNoms = {}; lire_(SH.FS).forEach(f => { fsNoms[f.ID] = f.Nom; });
  const items = [], sem = r => r.Semaine ? 'S' + r.Semaine + ' ' + r.Annee : String(r.Annee || '');
  Object.keys(PURGEABLES()).forEach(k => lire_(PURGEABLES()[k]).forEach(r => items.push({ famille: k, id: r.ID, semaine: sem(r), structure: r.FSNom || fsNoms[r.FSId] || r.Commune || '',
    detail: k === 'fiches' ? [r.Maladie || r.Type, r.Patient, r.CreePar].filter(String).join(' - ') : k === 'investigations' ? r.Titre : [r.Type, r.ServiceNom, r.Statut].filter(Boolean).join(' - ') })));
  return { ok: true, items: items };
}
function purger_(a, p) {
  if (a.role !== 'ADMIN') fail_('Réservé à l\u2019administrateur.');
  const choix = (p.choix || []).slice(0, 50);
  if (!choix.length) fail_('Sélectionnez au moins une ligne.');
  return avecVerrou_(() => {
    const aRecalculer = {};
    let n = 0;
    ['fiches', 'agregats', 'investigations', 'rapports'].forEach(famille => choix.filter(c => c.famille === famille).forEach(c => {
      const nom = PURGEABLES()[famille], r = lire_(nom).find(x => x.ID === c.id);   // relu à chaque fois : les lignes se décalent
      if (!r) return;
      if (famille === 'fiches' && TYPES_NOTIF_DECES.indexOf(r.Type) !== -1) { retirerDeces_(r.ID, a); n++; return; }
      if (famille !== 'fiches') { supprimerLigne_(nom, r._row); n++; return; }
      const idDeces = donneesDe_(r).ficheDecesId;
      effacerFiche_(r, a);
      aRecalculer[[r.FSId, r.Annee, r.Semaine, r.ServiceId || ''].join('|')] = r;
      // La notification de décès de ce seul cas part avec lui : sinon le décès resterait compté
      if (idDeces && !lire_(SH.FICHES).some(x => donneesDe_(x).ficheDecesId === idDeces)) retirerDeces_(idDeces, a);
      n++;
    }));
    // Les rapports concernés sont recalculés (un rapport supprimé n'est pas recréé)
    Object.values(aRecalculer).forEach(f => rafraichirTout_(f.FSId, Number(f.Annee), Number(f.Semaine), f.ServiceId || ''));
    return { ok: true, supprimees: n };
  });
}

function deleteFiche_(a, p) {
  return avecVerrou_(() => {
    const f = lire_(SH.FICHES).find(x => x.ID === p.id);
    if (!f) fail_('Fiche introuvable.');
    if (!modifiable_(a, f.Annee, f.Semaine)) fail_(MSG_CLOS);
    if (TYPES_NOTIF_DECES.indexOf(f.Type) !== -1) { retirerDeces_(f.ID); return { ok: true }; }
    effacerFiche_(f, a);
    rafraichirTout_(f.FSId, Number(f.Annee), Number(f.Semaine), f.ServiceId || '');
    return { ok: true };
  });
}

function filtrerFS_(a, p, o) {
  if (a.terr) return a.terr.indexOf(o.FSId) !== -1 && (!p.fsId || o.FSId === p.fsId);
  if (a.raw.Role !== 'ADMIN') {
    if (o.FSId !== a.raw.FSId) return false;
    if (a.role === 'ACTEUR' && a.raw.ServiceId && vus_(a).indexOf(o.ServiceId) === -1) return false;
    if (p.serviceId && famille_(p.serviceId).indexOf(o.ServiceId) === -1) return false;
    return true;
  }
  if (p.fsId && o.FSId !== p.fsId) return false;
  if (p.serviceId && famille_(p.serviceId).indexOf(o.ServiceId) === -1) return false;
  if (p.departement && o.Departement !== p.departement) return false;
  if (p.zoneSanitaire && o.ZoneSanitaire !== p.zoneSanitaire) return false;
  if (p.commune && o.Commune !== p.commune) return false;
  return true;
}

function listFiches_(a, p) {
  const q = txt_(p.q, 60).toLowerCase();
  const toutes = lire_(SH.FICHES);
  let l = toutes.filter(f => filtrerFS_(a, p, f));
  // Commune et département : leurs propres notifications (et les cas PFA d'un centre, pour rattacher un contact)
  if (coordSansCorrection_(a) && !(p.type === 'pfa' && p.fsId)) l = l.filter(f => estAuteur_(a, f));
  if (p.annee) l = l.filter(f => Number(f.Annee) === Number(p.annee));
  if (p.semaine) l = l.filter(f => Number(f.Semaine) === Number(p.semaine));
  if (p.type) l = l.filter(f => f.Type === p.type);
  if (q) l = l.filter(f => (f.Patient + ' ' + f.Maladie + ' ' + f.ID).toLowerCase().indexOf(q) !== -1);
  l.sort((x, y) => (String(y.DateNotification) + y.DateSaisie).localeCompare(String(x.DateNotification) + x.DateSaisie));
  const total = l.length;
  const page = l.slice(0, Math.min(5000, Number(p.limite) || 600)), auteurs = {}, photos = {};
  page.forEach(f => { if (f.CreeParId) auteurs[f.CreeParId] = true; });
  lire_(SH.USERS).forEach(u => { if (auteurs[u.ID] && photoDe_(u)) photos[u.ID] = photoDe_(u); });
  return { ok: true, supprimees: idsSupprimes_().slice(-500), total: total, photos: photos, fiches: page.map(f => {
    const o = p.avecData ? Object.assign(resumeFiche_(f), { Data: donneesFicheInv_(f) }) : resumeFiche_(f);
    if (f.Deces === 'Oui' && a.raw.Role !== 'ADMIN') o.PeutRetirerDeces = peutRetirerDeces_(a, TYPES_NOTIF_DECES.indexOf(f.Type) !== -1 ? f : ficheDuDeces_(f, toutes));
    return o;
  }) };
}

// Style des cartes et courbes : réglé par l'administrateur, appliqué à tous
const STYLE_DEF = { suspect: '#2e75b6', confirme: '#d7191c', deces: '#000000', mode: 'zones', valeurPoint: 1, classes: [], pied: 'Centre de la Surveillance Épidémiologique de la Zone Sanitaire' };
// Réglage commun de l'administrateur, puis réglage personnel du compte s'il en a un
function style_(a) {
  const p = PropertiesService.getScriptProperties(), lire = k => jsonSur_(p.getProperty(k), {});
  return Object.assign({}, STYLE_DEF, lire('STYLE_CARTE'), a && a.raw.Role !== 'ADMIN' ? lire('STYLE_CARTE_' + a.raw.ID) : {});
}
// Maladies déclarées en épidémie, par zone sanitaire : réglées par la zone, vues du point focal seulement
const cleEpi_ = fs => 'EPI_' + cleZS_(fs.Departement, fs.ZoneSanitaire);
const lireEpi_ = fs => (fs ? jsonSur_(PropertiesService.getScriptProperties().getProperty(cleEpi_(fs)), []) : []) || [];
function epidemies_(a, action, p) {
  if (!a.fs) fail_('Zone sanitaire introuvable.');
  if (action === 'setEpidemies') PropertiesService.getScriptProperties().setProperty(cleEpi_(a.fs), JSON.stringify((p.liste || []).slice(0, 80).map(x => txt_(x, 80))));
  return { ok: true, liste: lireEpi_(a.fs) };
}
function setStyle_(a, p) {
  const s = p.style || {}, coul = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const st = { suspect: coul(s.suspect, STYLE_DEF.suspect), confirme: coul(s.confirme, STYLE_DEF.confirme), deces: coul(s.deces, STYLE_DEF.deces),
    pied: txt_(s.pied, 150) || STYLE_DEF.pied,
    mode: ['zones', 'points', 'deux'].indexOf(s.mode) >= 0 ? s.mode : 'zones', valeurPoint: Math.max(1, Math.round(Number(s.valeurPoint)) || 1),
    classes: (s.classes || []).slice(0, 8).map(c => ({ min: Math.max(0, Number(c.min) || 0), max: c.max === '' || c.max === null ? '' : Number(c.max) || 0, couleur: coul(c.couleur, '#ffffff') })) };
  PropertiesService.getScriptProperties().setProperty(a.raw.Role === 'ADMIN' ? 'STYLE_CARTE' : 'STYLE_CARTE_' + a.raw.ID, JSON.stringify(st));
  return { ok: true, style: st };
}
// Un cas confirmé ou un décès reste un cas suspect : ce sont des sous-ensembles
function confirme_(d) { return /^confirm/i.test(d.classification || '') || d.labResultat === 'Positif' || (d.labo || {}).labResultat === 'Positif'; }
// N° EPID : BEN/ZOU/DJI/26/0393/MEN. Un événement absent de cette liste n'a pas de numéro.
const CODES_EPID = { 'cholera': 'CHL', 'meningite': 'MEN', 'fievre jaune': 'FJA', 'tetanos neonatal': 'TNN', 'pfa': 'POL', 'rougeole': 'ROU', 'shigellose': 'SHI', 'rage': 'RAG', 'charbon bacteridien': 'CHA',
  'intoxication alimentaire': 'INTOX', 'fievre lassa': 'FHV', 'fievre ebola': 'FHV', 'dengue': 'FHV', 'fievre marburg': 'FHV', 'chikungunya': 'FHV', 'grippe': 'GRIP', 'ver de guinee': 'VDG', 'peste': 'PEST',
  'fievre typhoide': 'TYPH', 'mpox': 'MPOX', 'covid-19': 'COVID', 'morsure de chien': 'RAG', 'hepatites': 'HEP', 'noma': 'NOMA', 'envenimation': 'RAG', 'pian': 'PIAN', 'lepre': 'LEPRE',
  'ulcere de buruli': 'BUR', 'syphilis endemique': 'SYPH' };
function codeEpid_(f) {
  const deces = { deces_maternel: 'DMA', autres_deces: 'DAU', deces_neonatal: 'DNN' }[f.Type];
  if (deces) return deces;
  return CODES_EPID[String(f.Maladie || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*\)/, '').trim().toLowerCase()] || '';
}
// Les anciens numéros (Ben/Zou/Dji/26/000393) sont présentés au nouveau format
function formatEpid_(n, code) {
  const s = String(n || '').trim().toUpperCase();
  const m = s.replace(/-/g, '/').match(/^(BEN\/[A-Z]{1,3}\/[A-Z]{1,3}\/\d\d)\/(\d+)(?:\/([A-Z]+))?$/);
  return m ? m[1] + '/' + String(Number(m[2])).padStart(4, '0') + ((m[3] || code) ? '/' + (m[3] || code) : '') : s;
}
// Sigle(s) des zones sanitaires (nom complet à défaut de sigle)
function nomZones_(liste) {
  const sig = siglesZones_();
  return Array.from(new Set(liste.filter(f => f && f.ZoneSanitaire).map(f => sig[cleZone_(f.Departement, f.ZoneSanitaire)] || f.ZoneSanitaire))).join(', ');
}

// Carte : répartition des cas selon la RÉSIDENCE du patient (sans aucun nom)
// ---------- Structure (titres) et aire de santé (courbe) ----------
const COMMUNES_DEP = {"alibori": ["BANIKOARA", "GOGOUNOU", "KANDI", "KARIMAMA", "MALANVILLE", "SEGBANA"], "atacora": ["BOUKOUMBE", "COBLY", "KEROU", "KOUANDE", "MATERI", "NATITINGOU", "PEHUNCO", "TANGUIETA", "TOUCOUNTOUNA"], "atlantique": ["ABOMEY-CALAVI", "ALLADA", "KPOMASSE", "OUIDAH", "SO-AVA", "TOFFO", "TORI-BOSSITO", "ZE"], "borgou": ["BEMBEREKE", "KALALE", "N'DALI", "NIKKI", "PARAKOU", "PERERE", "SINENDE", "TCHAOUROU"], "collines": ["BANTE", "DASSA-ZOUME", "GLAZOUE", "OUESSE", "SAVALOU", "SAVE"], "couffo": ["APLAHOUE", "DJAKOTOME", "DOGBO", "KLOUEKANME", "LALO", "TOVIKLIN"], "donga": ["BASSILA", "COPARGO", "DJOUGOU", "OUAKE"], "littoral": ["COTONOU"], "mono": ["ATHIEME", "BOPA", "COME", "GRAND-POPO", "HOUEYOGBE", "LOKOSSA"], "oueme": ["ADJARRA", "ADJOHOUN", "AGUEGUES", "AKPRO-MISSERETE", "AVRANKOU", "BONOU", "DANGBO", "PORTO-NOVO", "SEME-KPODJI"], "plateau": ["ADJA-OUERE", "IFANGNI", "KETOU", "POBE", "SAKETE"], "zou": ["ABOMEY", "AGBANGNIZOUN", "BOHICON", "COVE", "DJIDJA", "OUINHI", "ZAGNANADO", "ZA-KPOTA", "ZOGBODOMEY"]};
const cleLieu_ = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '').replace('atakora', 'atacora').replace('kouffo', 'couffo');
const de_ = t => (/^[aeiouyàâéèêîôûh]/i.test(t) ? 'd\u2019' : 'de ') + t;
function structure_(a, fs) {
  if (a.raw.Portee === 'DEPARTEMENT') return '';
  if (!fs) return a.raw.Portee === 'COMMUNE' && a.fs ? 'dans la commune ' + de_(a.fs.Commune) : 'dans la zone sanitaire ' + nomZones_(a.terr ? lire_(SH.FS).filter(x => a.terr.indexOf(x.ID) !== -1) : a.fs ? [a.fs] : lire_(SH.FS));
  const nom = String(fs.Nom || '').trim(), m = nom.match(/^(chd|hz|h[oô]pital de zone|csc|cs|centre de sant[ée])(\s+|$)(de |d[’'])?/i), reste = m ? nom.slice(m[0].length) : nom;
  if (fs.Type === 'CHD') return 'au ' + (/^chd/i.test(nom) ? nom : 'CHD ' + de_(nom));
  if (fs.Type === 'CHUD' || fs.Type === 'CHU' || fs.Type === 'CNHU') return 'au ' + (/^(chud|chu|cnhu)/i.test(nom) ? nom : fs.Type + ' ' + de_(nom));
  if (fs.Type === 'HZ') return 'à l\u2019hôpital de zone' + (reste ? ' ' + de_(reste) : '');
  if (fs.Type === 'CS privé' && !m) return 'à la formation sanitaire ' + nom;
  return 'au centre de santé' + (reste ? ' ' + de_(reste) : '');
}
// Aire de santé : CHD = département ; HZ = zone sanitaire ; centre de santé = arrondissement ou commune
function aire_(a, fs, choix) {
  const dep = d => ({ communes: (COMMUNES_DEP[cleLieu_(d)] || []).map(cleLieu_), nom: 'le département ' + d });
  const zone = z => ({ communes: lire_(SH.FS).filter(x => cleZS_(x.Departement, x.ZoneSanitaire) === cleZS_(z.Departement, z.ZoneSanitaire)).map(x => cleLieu_(x.Commune)), nom: 'la zone sanitaire ' + z.ZoneSanitaire });
  const commune = c => ({ communes: [cleLieu_(c.Commune)], nom: 'la commune ' + de_(c.Commune) });
  if (a.raw.Portee === 'DEPARTEMENT' && a.fs) return dep(a.fs.Departement);
  if (!fs) { const b = a.fs || lire_(SH.FS)[0]; return !b ? null : a.raw.Portee === 'COMMUNE' ? commune(b) : zone(b); }
  if (['CHD', 'CHUD', 'CHU', 'CNHU'].indexOf(fs.Type) !== -1) return dep(fs.Departement);
  if (fs.Type === 'HZ') return zone(fs);
  const parCommune = choix === 'commune' || (!choix && /^csc\b|commun/i.test(fs.Nom)) || !fs.Arrondissement;
  return Object.assign(commune(fs), { choix: parCommune ? 'commune' : 'arrondissement' }, parCommune ? {} : { arr: cleLieu_(fs.Arrondissement), nom: 'l\u2019arrondissement ' + de_(fs.Arrondissement) });
}
const dansAire_ = (x, c, arr) => !x || (x.communes.indexOf(cleLieu_(c)) !== -1 && (!x.arr || cleLieu_(arr) === x.arr));

function carte_(a, p) {
  const annee = Number(p.annee) || Number(aujourdhui_().slice(0, 4));
  const cas = lire_(SH.FICHES).filter(f => Number(f.Annee) === annee && f.Statut !== 'Exclu' && peutVoirFiche_(a, f)).map(f => {
    const d = jsonSur_(f.Donnees, {}) || {};
    return { maladie: f.Maladie, age: f.AgeAns, mort: f.Deces === 'Oui', confirme: f.Statut === 'Confirmé' || confirme_(d), deces: f.DecesType, commune: d.comResidence || '', arrondissement: d.arrondissement || '' };
  });
  const centres = lire_(SH.FS);
  lire_(SH.AGREGATS).filter(r => Number(r.Annee) === annee && r.Statut === 'Validé' && filtrerFS_(a, {}, r)).forEach(r => {
    const d = jsonSur_(r.Donnees, {}) || {}, f = centres.find(x => x.ID === r.FSId) || {};
    const lieu = { commune: f.Commune || r.Commune || '', arrondissement: f.Arrondissement || '' };
    for (let i = 0; i < entier_((d.dec || {}).nearMiss); i++) cas.push(Object.assign({ nearMiss: true }, lieu));
    LIGNES_MANUELLES.forEach(k => {
      const x = (d.mal || {})[k]; if (!x) return;
      const total = q => nombres4_(x[q]).reduce((s, v) => s + v, 0), n = total('S'), m = Math.min(n, total('D')), c = Math.min(n - m, total('C'));
      for (let i = 0; i < n; i++) cas.push(Object.assign({ maladie: k, mort: i < m, confirme: i >= m && i < m + c }, lieu));
    });
  });
  const duCompte = a.terr ? centres.filter(x => a.terr.indexOf(x.ID) !== -1) : a.fs ? centres.filter(x => cleZS_(x.Departement, x.ZoneSanitaire) === cleZS_(a.fs.Departement, a.fs.ZoneSanitaire)) : [];
  return { ok: true, communes: Array.from(new Set(duCompte.map(x => x.Commune).filter(x => x))), siege: !a.terr && a.fs && a.fs.Commune ? { commune: a.fs.Commune, arrondissement: a.fs.Arrondissement || '' } : null, structure: structure_(a, a.terr ? null : a.fs), cas: cas, style: style_(a), departement: a.raw.Portee === 'DEPARTEMENT' && a.fs ? a.fs.Departement : '', zone: nomZones_(a.terr ? lire_(SH.FS).filter(x => a.terr.indexOf(x.ID) !== -1) : a.fs ? [a.fs] : lire_(SH.FS)) };
}

function getFiche_(a, p) {
  const f = lire_(SH.FICHES).find(x => x.ID === p.id);
  if (!f) fail_('Fiche introuvable.');
  if (!peutVoirFiche_(a, f)) fail_('Cette fiche appartient à une autre formation sanitaire.');
  let data = {};
  try { data = JSON.parse(f.Donnees); } catch (e) {}
  if (f.Type === 'maladie' && estMeningite_(f)) classerLcr_(data, f.AgeAns);
  const comptes = lire_(SH.USERS);
  const auteur = comptes.find(u => f.CreeParId && u.ID === f.CreeParId) || comptes.find(u => u.FSId === f.FSId && nomCle_(u.Prenom + ' ' + u.Nom) === nomCle_(f.CreePar));
  const centre = lire_(SH.FS).find(x => x.ID === f.FSId) || {};
  if (coordSansCorrection_(a) && !estAuteur_(a, f) && f.Type !== 'pfa') fail_('Vous ne pouvez ouvrir que les cas que vous avez notifiés.');
  const proprietaire = !(estAgent_(a) || coordSansCorrection_(a)) || estAuteur_(a, f);
  const centreEpi = a.role === 'FOCAL' ? lire_(SH.FS).find(x => x.ID === f.FSId) : null, dEpi = jsonSur_(f.Donnees, {}) || {};
  const nomEpi = f.Type === 'maladie' ? (dEpi.maladie === 'Autre' ? dEpi.maladieAutre : dEpi.maladie) : ({ mpox: 'Mpox', rage: 'Rage', fhv: 'Fièvres hémorragiques virales', pfa: 'PFA (poliomyélite)', tetanos_neonatal: 'Tétanos néonatal' })[f.Type];
  return { ok: true, fiche: Object.assign(resumeFiche_(f), { FSType: centre.Type || '', FSSecteur: centre.Secteur || '', Receveur: receveur_(f), EnEpidemie: centreEpi && lireEpi_(centreEpi).indexOf(nomEpi) !== -1 ? nomEpi : '', Signature: auteur ? auteur.Signature || '' : '', Cachet: auteur ? cachetPour_(auteur, centre, comptes) : (estHopital_(centre) ? '' : centre.Cachet || ''), Proprietaire: proprietaire, Auteur: auteur ? { nom: (auteur.Prenom + ' ' + auteur.Nom).trim(), tel: String(auteur.Telephone || ''), qualif: auteur.Qualification || '', Signature: auteur.Signature || '' } : null, Modifiable: proprietaire && modifiable_(a, f.Annee, f.Semaine) }), data: data };
}

// ============================================================
// RAPPORT HEBDOMADAIRE
// ============================================================
// Calcule, à partir des fiches d'une formation sanitaire, les parties « automatiques » du rapport d'une semaine.
// Cases : [<5 ans M, <5 ans F, ≥5 ans M, ≥5 ans F]
function agreger_(fiches) {
  const mal = {};
  const dec = { maternel: 0, neonatal: 0, infantile: 0, infantoJuvenile: 0, plus5: 0 };
  let nb = 0;
  fiches.forEach(f => {
    if (f.Statut === 'Exclu') return;
    nb++;
    const age = f.AgeAns === '' || f.AgeAns === undefined ? null : Number(f.AgeAns);
    if (f.Maladie && (!estMeningite_(f) || probable_(f) !== false)) {
      const r = mal[f.Maladie] || (mal[f.Maladie] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] });
      const i = (age !== null && age < 5 ? 0 : 2) + (f.Sexe === 'F' ? 1 : 0);
      r.S[i]++;
      if (f.Deces === 'Oui') r.D[i]++;
      if (f.Statut === 'Confirmé') r.C[i]++;
    }
    if (f.DecesType === 'maternel') { dec.maternel++; dec.plus5++; }
    else if (f.DecesType === 'neonatal') { dec.neonatal++; dec.infantile++; dec.infantoJuvenile++; }
    else if (f.DecesType === 'autre') {
      if (age !== null && age < 1) { dec.infantile++; dec.infantoJuvenile++; }
      else if (age !== null && age < 5) dec.infantoJuvenile++;
      else dec.plus5++;
    }
  });
  return { mal: mal, dec: dec, nbFiches: nb };
}

function fichesSemaine_(fsId, annee, semaine, serviceId) {
  const fam = serviceId ? famille_(serviceId) : null;
  return lire_(SH.FICHES).filter(f => f.FSId === fsId && Number(f.Annee) === annee && Number(f.Semaine) === semaine && (!fam || fam.indexOf(f.ServiceId) !== -1));
}

function nombres4_(v) { const a = Array.isArray(v) ? v : []; return [0, 1, 2, 3].map(i => entier_(a[i])); }

// Assemble les données du rapport : automatique (fiches) + manuel (saisie de l'agent)
function composerRapport_(agg, saisie) {
  saisie = saisie || {};
  const data = { mal: {}, dec: {}, fl: {}, pal: {} };
  Object.keys(agg.mal).forEach(k => { data.mal[k] = agg.mal[k]; });
  LIGNES_MANUELLES.forEach(k => {
    const s = (saisie.mal || {})[k] || {};
    data.mal[k] = { S: nombres4_(s.S), D: nombres4_(s.D), C: nombres4_(s.C) };
  });
  Object.keys(agg.dec).forEach(k => { data.dec[k] = agg.dec[k]; });
  DECES_MANUELS.forEach(k => { data.dec[k] = entier_((saisie.dec || {})[k]); });
  FLAMBEES.forEach(k => { data.fl[k] = entier_((saisie.fl || {})[k]); });
  Object.keys(PALU_4).forEach(k => {
    const s = (saisie.pal || {})[k] || {};
    data.pal[k] = {};
    PALU_4[k].forEach(c => { data.pal[k][c] = nombres4_(s[c]); });
  });
  PALU_ENCEINTE.forEach(k => { const s = (saisie.pal || {})[k] || {}; data.pal[k] = { C: entier_(s.C), D: entier_(s.D) }; });
  return data;
}

function statutRapport_(r) { return r && r.Statut === 'Brouillon' ? 'Brouillon' : 'Validé'; } // anciens rapports sans statut = validés
function infoRapport_(ex) {
  if (!ex) return null;
  const valide = statutRapport_(ex) === 'Validé';
  let validateur = null;
  if (valide) {
    const uid = ex.ValideParId;
    const u = uid ? lire_(SH.USERS).find(x => x.ID === uid) : null;
    // Validé avant un changement de centre ou de fonction : signature et cachet de l'époque
    const le = String(ex.DateValidation || ex.DateSoumission);
    const visa = uid ? lire_(SH.VISAS).filter(v => v.UserId === uid && v.FSId === ex.FSId && String(v.Le) >= le).sort((x, y) => String(x.Le).localeCompare(String(y.Le)))[0] : null;
    validateur = visa ? { Nom: visa.Nom, Prenom: visa.Prenom, Qualification: visa.Qualification, Signature: visa.Signature || '', Cachet: visa.Cachet || '' } : u ? { Nom: u.Nom, Prenom: u.Prenom, Qualification: u.Qualification, Signature: u.Signature || '', Cachet: cachetPour_(u, fsParId_(u.FSId)) } : { Nom: ex.ValidePar || ex.SoumisPar || '', Prenom: '', Qualification: '', Signature: '', Cachet: '' };
  }
  return { statut: statutRapport_(ex), par: ex.SoumisPar, le: ex.DateSoumission, modifieLe: ex.DateModification, rienASignaler: ex.RienASignaler === 'Oui',
    dateValidation: valide ? (ex.DateValidation || ex.DateSoumission) : '', validateur: validateur };
}
function rapportId_(annee, semaine, fsId, serviceId) { return annee + '-S' + semaine + '-' + fsId + (serviceId ? '-' + serviceId : ''); }

function fsCible_(a, p) {
  if (a.raw.Role === 'ADMIN') { const f = fsParId_(p.fsId); if (!f) fail_('Choisissez une formation sanitaire.'); return f; }
  if (!a.fs) fail_('Aucune formation sanitaire rattachée à ce compte.');
  return a.fs;
}

function semaineValide_(p) {
  const annee = Number(p.annee), semaine = Number(p.semaine);
  if (!annee || !semaine || semaine < 1 || semaine > nbSemaines_(annee)) fail_('Semaine épidémiologique invalide.');
  const cur = semaineEpi_(aujourdhui_());
  if (cleSemaine_(annee, semaine) > cleSemaine_(cur.annee, cur.semaine)) fail_('Impossible de saisir le rapport d\u2019une semaine qui n\u2019a pas encore commencé.');
  return { annee: annee, semaine: semaine };
}

// Contexte d'un rapport : formation sanitaire, semaine et service (vide = rapport du centre, tous services compilés)
function serviceCible_(a, p) {
  if (a.role === 'ACTEUR' && a.raw.ServiceId) return p.serviceId && vus_(a).indexOf(p.serviceId) !== -1 ? p.serviceId : a.raw.ServiceId;
  return txt_(p.serviceId, 40);
}
function contexte_(a, p) {
  const flambees = p.type === 'flambees';
  if (flambees && !estZone_(a)) fail_('Les flambées sont saisies uniquement par le niveau zone sanitaire.');
  const fs = flambees ? couvertes_(a.raw).find(f => f.ID === p.fsId) : fsCible_(a, p);
  if (!fs) fail_('Choisissez une formation sanitaire de votre zone.');
  const w = semaineValide_(p), serviceId = flambees ? '' : serviceCible_(a, p);
  let service = null;
  if (serviceId) { service = serviceParId_(serviceId); if (!service || service.FSId !== fs.ID) fail_('Service introuvable pour cette formation sanitaire.'); }
  if (service && estNomLabo_(service.Nom)) fail_('Le laboratoire n\u2019a pas de rapport hebdomadaire.');
  return { fs: fs, w: w, serviceId: serviceId, service: service };
}
function peutValiderRapport_(a, serviceId) {
  if (divisionsDe_(serviceId).length) return false;   // compilation automatique
  if (coordSansCorrection_(a)) return false;          // commune et département : rapport pour exploitation, jamais soumis
  if (a.role === 'ADMIN' || a.role === 'FOCAL') return true;
  // un acteur ne renseigne le rapport que s'il est surveillant de pavillon / chef de service (Portee RESP) ; l'agent collecte seulement les fiches
  return a.raw.Portee === 'RESP' && !!serviceId && a.raw.ServiceId === serviceId; // le rapport du centre est validé par le point focal
}

// Rapport d'un service à divisions : validé automatiquement dès que toutes ses divisions ont validé le leur
function compilerService_(fsId, annee, semaine, serviceId) {
  const divs = divisionsDe_(serviceId);
  if (!divs.length) return;
  const tous = lire_(SH.RAPPORTS);
  const id = rapportId_(annee, semaine, fsId, serviceId);
  const ex = tous.find(r => r.ID === id);
  const recus = divs.map(d => tous.find(r => r.ID === rapportId_(annee, semaine, fsId, d.ID))).filter(Boolean);
  const valides = recus.filter(r => statutRapport_(r) === 'Validé');
  const complet = valides.length === divs.length;
  if (!recus.length && !ex) return;
  // un rapport validé à la main avant cette règle reste tel quel tant que les divisions n'ont pas tout validé
  if (!complet && ex && ex.ValideParId && statutRapport_(ex) === 'Validé') return;
  const fs = fsParId_(fsId), sv = serviceParId_(serviceId);
  const agg = agreger_(fichesSemaine_(fsId, annee, semaine, serviceId));
  const dernier = champ => valides.map(r => String(r[champ] || r.DateValidation)).sort().pop();
  ecrireLigne_(SH.RAPPORTS, {
    ID: id, Annee: annee, Semaine: semaine, FSId: fs.ID, FSNom: fs.Nom, Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, Commune: fs.Commune,
    NbFiches: agg.nbFiches, RienASignaler: complet && !agg.nbFiches && valides.every(r => r.RienASignaler === 'Oui') ? 'Oui' : 'Non',
    SoumisPar: 'Compilation des divisions', DateSoumission: ex ? ex.DateSoumission : maintenant_(), DateModification: ex ? maintenant_() : '',
    Donnees: JSON.stringify(composerRapport_(agg, saisieAgregats_(fsId, annee, semaine, serviceId))),
    Statut: complet ? 'Validé' : 'Brouillon', DateValidation: complet ? dernier('DateValidation') : '',
    ValidePar: complet ? 'Compilation des divisions' : '', ValideParId: '', ServiceId: serviceId, ServiceNom: sv.Nom,
    PremiereValidation: ex && ex.PremiereValidation ? ex.PremiereValidation : (complet ? dernier('PremiereValidation') : '')
  }, ex ? ex._row : 0);
}

// Somme des données agrégées VALIDÉES (paludisme, asthme, HTA, near miss, flambées) d'une formation sanitaire ou d'un service
function saisieAgregats_(fsId, annee, semaine, serviceId, enCours) {
  const t = { mal: {}, dec: { nearMiss: 0 }, fl: {}, pal: {} };
  const fam = serviceId ? famille_(serviceId) : null;
  lire_(SH.AGREGATS).filter(r => (fsId.has ? fsId.has(r.FSId) : r.FSId === fsId) && Number(r.Annee) === annee && Number(r.Semaine) === semaine && (enCours || r.Statut === 'Validé') && (!fam || fam.indexOf(r.ServiceId) !== -1)).forEach(r => {
    let d; try { d = JSON.parse(r.Donnees); } catch (e) { return; }
    LIGNES_MANUELLES.forEach(k => { const x = (d.mal || {})[k]; if (!x) return; const c = t.mal[k] || (t.mal[k] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] }); ['S', 'D', 'C'].forEach(q => { c[q] = somme4_(c[q], nombres4_(x[q])); }); });
    t.dec.nearMiss += entier_((d.dec || {}).nearMiss);
    FLAMBEES.forEach(k => { t.fl[k] = (t.fl[k] || 0) + entier_((d.fl || {})[k]); });
    Object.keys(PALU_4).forEach(k => { const x = (d.pal || {})[k] || {}; const c = t.pal[k] || (t.pal[k] = {}); PALU_4[k].forEach(q => { c[q] = somme4_(c[q] || [0, 0, 0, 0], nombres4_(x[q])); }); });
    PALU_ENCEINTE.forEach(k => { const x = (d.pal || {})[k] || {}; const c = t.pal[k] || (t.pal[k] = { C: 0, D: 0 }); c.C += entier_(x.C); c.D += entier_(x.D); });
  });
  return t;
}

function reportPrefill_(a, p) {
  const c = contexte_(a, p), fs = c.fs, w = c.w;
  const divs = divisionsDe_(c.serviceId);
  if (divs.length) avecVerrou_(() => compilerService_(fs.ID, w.annee, w.semaine, c.serviceId));
  const agg = agreger_(fichesSemaine_(fs.ID, w.annee, w.semaine, c.serviceId));
  const ex = lire_(SH.RAPPORTS).find(r => r.ID === rapportId_(w.annee, w.semaine, fs.ID, c.serviceId));
  const b = bornesSemaine_(w.annee, w.semaine);
  const agregats = lire_(SH.AGREGATS).filter(r => r.FSId === fs.ID && Number(r.Annee) === w.annee && Number(r.Semaine) === w.semaine && (!c.serviceId || r.ServiceId === c.serviceId))
    .map(r => ({ Type: r.Type, ServiceNom: r.ServiceNom, Statut: r.Statut }));
  return {
    ok: true, annee: w.annee, semaine: w.semaine, debut: b.debut, fin: b.fin, fs: c.service ? Object.assign(publicFS_(fs), { Cachet: cachetService_(c.service.ID, fs) }) : publicFSPour_(a.raw, fs), service: c.service ? Object.assign(publicService_(c.service), { Libelle: libelleService_(c.service) }) : null,
    data: composerRapport_(agg, saisieAgregats_(fs.ID, w.annee, w.semaine, c.serviceId, !ex || statutRapport_(ex) !== 'Validé')), nbFiches: agg.nbFiches, agregats: agregats,
    divisions: divs.map(d => { const x = lire_(SH.RAPPORTS).find(y => y.ID === rapportId_(w.annee, w.semaine, fs.ID, d.ID)); return { nom: d.Nom, valide: !!x && statutRapport_(x) === 'Validé' }; }),
    peutValider: peutValiderRapport_(a, c.serviceId), soumis: infoRapport_(ex)
  };
}

// Valide (ou enregistre en brouillon) le rapport. Son contenu est toujours recalculé : fiches + données agrégées validées.
function saveReport_(a, p) {
  const c = contexte_(a, p), fs = c.fs, w = c.w;
  if (!peutValiderRapport_(a, c.serviceId)) fail_('Le rapport est renseigné par le surveillant de pavillon / chef de service de ce service, et celui du centre par le point focal.');
  const valider = p.statut === 'Validé';
  return avecVerrou_(() => {
    const agg = agreger_(fichesSemaine_(fs.ID, w.annee, w.semaine, c.serviceId));
    const data = composerRapport_(agg, saisieAgregats_(fs.ID, w.annee, w.semaine, c.serviceId));
    const id = rapportId_(w.annee, w.semaine, fs.ID, c.serviceId);
    const ex = lire_(SH.RAPPORTS).find(r => r.ID === id);
    const nomAgent = (a.user.Prenom + ' ' + a.user.Nom).trim();
    const ligne = {
      ID: id, Annee: w.annee, Semaine: w.semaine, FSId: fs.ID, FSNom: fs.Nom, Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, Commune: fs.Commune,
      NbFiches: agg.nbFiches, RienASignaler: valider && p.rienASignaler ? 'Oui' : 'Non',
      SoumisPar: ex ? ex.SoumisPar : nomAgent, DateSoumission: ex ? ex.DateSoumission : maintenant_(),
      DateModification: ex ? maintenant_() : '', Donnees: JSON.stringify(data),
      Statut: valider ? 'Validé' : 'Brouillon',
      DateValidation: valider ? maintenant_() : '', ValidePar: valider ? nomAgent : '', ValideParId: valider ? a.raw.ID : '',
      ServiceId: c.serviceId, ServiceNom: c.service ? c.service.Nom : '',
      PremiereValidation: ex && ex.PremiereValidation ? ex.PremiereValidation : (valider ? maintenant_() : '')
    };
    ecrireLigne_(SH.RAPPORTS, ligne, ex ? ex._row : 0);
    if (c.service && c.service.ParentId) compilerService_(fs.ID, w.annee, w.semaine, c.service.ParentId);
    return { ok: true, id: id, data: data, statut: ligne.Statut, dateValidation: ligne.DateValidation };
  });
}

// Met à jour le contenu d'un rapport déjà enregistré quand une fiche ou une donnée agrégée change.
function rafraichirRapport_(fsId, annee, semaine, serviceId) {
  const ex = lire_(SH.RAPPORTS).find(r => r.ID === rapportId_(annee, semaine, fsId, serviceId));
  if (!ex) return;
  const agg = agreger_(fichesSemaine_(fsId, annee, semaine, serviceId));
  ex.NbFiches = agg.nbFiches;
  ex.Donnees = JSON.stringify(composerRapport_(agg, saisieAgregats_(fsId, annee, semaine, serviceId)));
  ex.DateModification = maintenant_();
  ecrireLigne_(SH.RAPPORTS, ex, ex._row);
}
// Rapport du centre (tous services compilés) + rapport du service concerné
function rafraichirTout_(fsId, annee, semaine, serviceId) {
  rafraichirRapport_(fsId, annee, semaine, '');
  if (!serviceId) return;
  rafraichirRapport_(fsId, annee, semaine, serviceId);
  const sv = serviceParId_(serviceId);
  if (sv && sv.ParentId) rafraichirRapport_(fsId, annee, semaine, sv.ParentId);
}

function listReports_(a, p) {
  const sid = serviceCible_(a, p);
  let l = lire_(SH.RAPPORTS).filter(r => (p.tous || (r.ServiceId || '') === sid) && filtrerFS_(a, p, r));
  if (p.annee) l = l.filter(r => Number(r.Annee) === Number(p.annee));
  l.sort((x, y) => cleSemaine_(Number(y.Annee), Number(y.Semaine)) - cleSemaine_(Number(x.Annee), Number(x.Semaine)));
  return { ok: true, rapports: l.slice(0, 800).map(r => ({ ID: r.ID, Annee: r.Annee, Semaine: r.Semaine, FSId: r.FSId, FSNom: r.FSNom, Commune: r.Commune, NbFiches: r.NbFiches, ServiceId: r.ServiceId || '', ServiceNom: r.ServiceNom || '', RienASignaler: r.RienASignaler, SoumisPar: r.SoumisPar, DateSoumission: r.DateSoumission, Statut: statutRapport_(r), DateValidation: statutRapport_(r) === 'Validé' ? (r.DateValidation || r.DateSoumission) : '' })) };
}

// ============================================================
// NUMÉRO EPID (saisi par le point focal ou le RCSE après saisie dans le DHIS2)
// ============================================================
function setEpid_(a, p) {
  let num = txt_(p.numEpid, 40);
  return avecVerrou_(() => {
    const f = lire_(SH.FICHES).find(x => x.ID === p.id);
    if (!f || !peutVoirFiche_(a, f)) fail_('Fiche introuvable.');
    // Seul le numéro de cas DHIS2 est saisi : BEN/DEP/COM/AA/numéro/CODE
    const code = codeEpid_(f);
    const mapi = f.Type === 'mapi';   // MAPI : numéro sans code de maladie
    if (num && !code && !mapi) fail_('Pas de numéro EPID pour cet événement.');
    if (num && mapi && !/^(\d{1,4}|BEN\/[A-Za-z]{1,3}\/[A-Za-z]{1,3}\/\d\d\/\d{1,4})$/i.test(num)) fail_('MAPI : saisissez seulement le numéro (4 chiffres au plus).');
    if (/^\d+$/.test(num)) {
      const abr = s => { const t = String(s || '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3); return t.toUpperCase(); };
      num = ['BEN', abr(f.Departement), abr(f.Commune), String(f.Annee).slice(-2), num].join('/');
    }
    num = formatEpid_(num, code);
    f.NumEpid = num;
    // La date en haut de la fiche est celle du jour où le numéro est saisi (gardée si le numéro est corrigé)
    const d = jsonSur_(f.Donnees, {}) || {};
    if (!num) delete d.dateEpid; else if (!d.dateEpid) d.dateEpid = aujourdhui_();
    f.Donnees = JSON.stringify(d);
    ecrireLigne_(SH.FICHES, f, f._row);
    return { ok: true, numEpid: num, dateEpid: d.dateEpid || '' };
  });
}

// ============================================================
// TABLEAU DE BORD : PROMPTITUDE ET COMPLÉTUDE
// Un rapport est PROMPT s'il est validé au plus tard le lundi suivant la semaine, à 10 h (première validation retenue).
// Complétude = rapports validés / rapports attendus.
// ============================================================
// Zone -> département : la zone valide son rapport de la semaine au plus tard le lundi suivant à 23 h 59.
// Les semaines antérieures à TRANSMISSION_DEPUIS gardent l'ancien calcul (par formation sanitaire).
const TRANSMISSION_DEPUIS = { annee: 2026, semaine: 52 };
const transmissionRequise_ = (annee, semaine) => cleSemaine_(annee, semaine) >= cleSemaine_(TRANSMISSION_DEPUIS.annee, TRANSMISSION_DEPUIS.semaine);
function echeanceZone_(annee, semaine) { return echeance_(annee, semaine).slice(0, 10) + ' 23:59:59'; }
function codeTransmission_(t, annee, semaine, maintenant) {
  const ech = echeanceZone_(annee, semaine);
  if (t) return String(t.DateTransmission) <= ech ? 'P' : 'T';
  return maintenant <= ech ? 'E' : 'M';
}
function idTransmission_(annee, semaine, dep, zs) { return annee + '-S' + semaine + '-' + cleZS_(dep, zs); }
// Première transmission seule conservée : une nouvelle validation ne change pas la date.
function transmettreZone_(a, p) {
  const z = fsParId_(a.raw.FSId), w = semaineValide_(p);
  if (bornesSemaine_(w.annee, w.semaine).fin >= aujourdhui_()) fail_('La semaine n\u2019est pas encore terminée.');
  return avecVerrou_(() => {
    const id = idTransmission_(w.annee, w.semaine, z.Departement, z.ZoneSanitaire);
    let t = lire_(SH.TRANSMISSIONS).find(x => x.ID === id);
    if (!t) {
      t = { ID: id, Annee: w.annee, Semaine: w.semaine, Departement: z.Departement, ZoneSanitaire: z.ZoneSanitaire, TransmisPar: (a.user.Prenom + ' ' + a.user.Nom).trim(), DateTransmission: maintenant_() };
      ecrireLigne_(SH.TRANSMISSIONS, t, 0);
    }
    return { ok: true, date: t.DateTransmission };
  });
}
// Les 4 dernières semaines terminées, avec leur état de transmission (compte zone)
function mesTransmissions_(a) {
  const z = fsParId_(a.raw.FSId), liste = lire_(SH.TRANSMISSIONS), maint = maintenant_(), auj = aujourdhui_(), vus = {}, out = [];
  for (let k = 1; k <= 4; k++) {
    const w = semaineEpi_(strDepuisDate_(new Date(dateDepuisStr_(auj).getTime() - k * 604800000)));
    const id = idTransmission_(w.annee, w.semaine, z.Departement, z.ZoneSanitaire);
    if (vus[id] || !transmissionRequise_(w.annee, w.semaine) || bornesSemaine_(w.annee, w.semaine).fin >= auj) continue;
    vus[id] = true;
    const t = liste.find(x => x.ID === id);
    out.push({ annee: w.annee, semaine: w.semaine, code: codeTransmission_(t, w.annee, w.semaine, maint), date: t ? t.DateTransmission : '', par: t ? t.TransmisPar : '', echeance: echeanceZone_(w.annee, w.semaine) });
  }
  return out;
}
function transmettreInv_(a, p) {
  return avecVerrou_(() => {
    const r = lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id);
    if (!r) fail_('Investigation introuvable.');
    if (!r.DateTransmission) {
      r.DateTransmission = maintenant_();
      r.TransmisPar = (a.user.Prenom + ' ' + a.user.Nom).trim();
      ecrireLigne_(SH.INVESTIGATIONS, r, r._row);
    }
    return { ok: true, date: r.DateTransmission, par: r.TransmisPar };
  });
}
function echeance_(annee, semaine) {
  const b = bornesSemaine_(annee, semaine);
  return strDepuisDate_(new Date(dateDepuisStr_(b.fin).getTime() + 86400000)) + ' 10:00:00';
}
function codePromptitude_(r, annee, semaine, maintenant) {
  const ech = echeance_(annee, semaine);
  if (r && statutRapport_(r) === 'Validé') return String(r.PremiereValidation || r.DateValidation || r.DateSoumission) <= ech ? 'P' : 'T';
  return maintenant <= ech ? 'E' : 'M'; // P prompt, T en retard, M manquant, E en cours
}
// Compte département : une ligne par zone sanitaire de SON département, jamais le détail des formations sanitaires.
// Chaque case vaut [rapports attendus, rapports transmis, rapports transmis à temps] pour la zone et la semaine.
function tableauZones_(a, annee, semaines, index, maint) {
  const dep = (fsParId_(a.raw.FSId) || {}).Departement || '';
  const actives = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && cleDep_(f.Departement) === cleDep_(dep));
  const transmissions = {}; lire_(SH.TRANSMISSIONS).forEach(t => { transmissions[t.ID] = t; });
  const lignes = zonesDuDep_(dep).map(zone => {
    const fs = actives.filter(f => f.ZoneSanitaire && cleZS_(dep, f.ZoneSanitaire) === cleZS_(dep, zone));
    const cells = semaines.map(sem => {
      if (transmissionRequise_(annee, sem)) {
        const c = codeTransmission_(transmissions[idTransmission_(annee, sem, dep, zone)], annee, sem, maint);
        return c === 'E' ? [0, 0, 0] : [1, c === 'M' ? 0 : 1, c === 'P' ? 1 : 0];
      }
      const codes = fs.map(f => codePromptitude_(index[f.ID + '||' + sem], annee, sem, maint)).filter(c => c !== 'E');
      return [codes.length, codes.filter(c => c !== 'M').length, codes.filter(c => c === 'P').length];
    });
    return { nom: zone, nbFS: fs.length, cells: cells };
  });
  return { ok: true, parZone: true, departement: dep, annee: annee, semaines: semaines, lignes: lignes, nbSemainesAnnee: nbSemaines_(annee) };
}
function tableauBord_(a, p) {
  const cur = semaineEpi_(aujourdhui_());
  const annee = Number(p.annee) || cur.annee;
  const maxS = annee === cur.annee ? cur.semaine - 1 : (annee < cur.annee ? nbSemaines_(annee) : 0);
  const depuis = 1;
  const semaines = []; for (let i = depuis; i <= maxS; i++) semaines.push(i);
  const maint = maintenant_();
  const rapports = lire_(SH.RAPPORTS).filter(r => Number(r.Annee) === annee);
  const index = {}; rapports.forEach(r => { index[r.FSId + '|' + (r.ServiceId || '') + '|' + r.Semaine] = r; });
  if (a.role === 'FOCAL' && a.raw.Portee === 'DEPARTEMENT') return tableauZones_(a, annee, semaines, index, maint);
  let entites = [];
  if (a.raw.Role === 'ADMIN' || a.terr) {
    lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && filtrerFS_(a, p, { FSId: f.ID, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune }))
      .sort((x, y) => String(x.Commune).localeCompare(y.Commune) || String(x.Nom).localeCompare(y.Nom)).forEach(f => entites.push({ fsId: f.ID, serviceId: '', nom: f.Nom, detail: f.Commune }));
  } else if (a.role === 'ACTEUR' && a.raw.ServiceId) {
    if (!estLabo_(a)) { const ids = vus_(a); lire_(SH.SERVICES).filter(x => ids.indexOf(x.ID) !== -1 && String(x.Actif) === 'Oui').forEach(x => entites.push({ fsId: x.FSId, serviceId: x.ID, nom: 'Service ' + x.Nom, detail: '' })); }
  } else {
    if (a.role !== 'FOCAL' || !lire_(SH.SERVICES).some(x => x.FSId === a.raw.FSId && String(x.Actif) === 'Oui' && !estNomLabo_(x.Nom))) entites.push({ fsId: a.raw.FSId, serviceId: '', nom: 'Centre (tous services)', detail: a.fs ? a.fs.Nom : '' });
    if (a.role === 'FOCAL') lire_(SH.SERVICES).filter(x => x.FSId === a.raw.FSId && String(x.Actif) === 'Oui' && !estNomLabo_(x.Nom)).sort((x, y) => String(x.Nom).localeCompare(y.Nom)).forEach(x => entites.push({ fsId: x.FSId, serviceId: x.ID, nom: 'Service ' + x.Nom, detail: '' }));
  }
  const resume = semaines.map(() => ({ attendus: 0, valides: 0, promptes: 0 }));
  const total = { attendus: 0, valides: 0, promptes: 0 };
  const lieux = {}; lire_(SH.FS).forEach(f => { lieux[f.ID] = f; });
  const lignes = entites.map(en => {
    const cells = semaines.map((sem, i) => {
      const code = codePromptitude_(index[en.fsId + '|' + en.serviceId + '|' + sem], annee, sem, maint);
      if (code !== 'E') { resume[i].attendus++; total.attendus++; if (code === 'P' || code === 'T') { resume[i].valides++; total.valides++; } if (code === 'P') { resume[i].promptes++; total.promptes++; } }
      return code;
    });
    // Situation de la structure : sert à l’analyse par département, zone et commune
    const f = lieux[en.fsId] || a.fs || {};
    return { fsId: en.fsId, serviceId: en.serviceId, nom: en.nom, detail: en.detail, cells: cells, dep: f.Departement || '', zs: f.ZoneSanitaire || '', commune: f.Commune || '', fsNom: f.Nom || '' };
  });
  return { transmissions: a.role === 'FOCAL' && a.raw.Portee === 'ZONE' ? mesTransmissions_(a) : null, territoire: !!a.terr,  ok: true, annee: annee, depuis: depuis, semaines: semaines, lignes: lignes, resume: resume, total: total, nbSemainesAnnee: nbSemaines_(annee) };
}

// ============================================================
// COURBES ÉPIDÉMIQUES (nombre de cas notifiés par semaine, par affection)
// ============================================================
// Lignes « Situation des décès » du rapport dans lesquelles compte une fiche (mêmes règles que agreger_)
function lignesDeces_(f) {
  const age = f.AgeAns === '' || f.AgeAns === undefined ? null : Number(f.AgeAns);
  if (f.DecesType === 'maternel') return ['maternel', 'plus5'];
  if (f.DecesType === 'neonatal') return ['neonatal', 'infantile', 'infantoJuvenile'];
  if (f.DecesType !== 'autre') return [];
  return age !== null && age < 1 ? ['infantile', 'infantoJuvenile'] : age !== null && age < 5 ? ['infantoJuvenile'] : ['plus5'];
}
function courbe_(a, p) {
  const cur = semaineEpi_(aujourdhui_());
  const annee = Number(p.annee) || cur.annee, nb = nbSemaines_(annee);
  const series = {}, deces = {};
  const vide = k => ({ maladie: k, total: 0, deces: 0, cas: new Array(nb).fill(0), decesSem: new Array(nb).fill(0), confSem: new Array(nb).fill(0), decConf: new Array(nb).fill(0) });
  ['maternel', 'nearMiss', 'neonatal', 'infantile', 'infantoJuvenile', 'plus5'].forEach(k => { deces[k] = new Array(nb).fill(0); });
  const lf = lire_(SH.FS).filter(x => !a.terr || a.terr.indexOf(x.ID) !== -1), fs = a.raw.Role === 'ADMIN' || a.terr ? lf.find(x => x.ID === p.fsId) : a.fs;
  const aire = aire_(a, fs, p.aire); let ailleurs = 0;
  lire_(SH.FICHES).filter(f => Number(f.Annee) === annee && f.Statut !== 'Exclu' && filtrerFS_(a, p, f)).forEach(f => {
    const r = jsonSur_(f.Donnees, {}) || {};
    if (!dansAire_(aire, r.comResidence, r.arrondissement)) { ailleurs++; return; }
    const i = Math.min(nb, Number(f.Semaine)) - 1; if (i < 0 || i >= nb) return;
    lignesDeces_(f).forEach(k => { deces[k][i]++; });
    const k = f.Maladie; if (!k) return;
    const sr = series[k] || (series[k] = vide(k));
    sr.cas[i]++; sr.total++; if (f.Deces === 'Oui') { sr.decesSem[i]++; sr.deces++; }
    const conf = f.Statut === 'Confirmé' || confirme_(jsonSur_(f.Donnees, {}) || {});
    if (conf) { sr.confirmes = (sr.confirmes || 0) + 1; if (f.Deces !== 'Oui') sr.confSem[i]++; else sr.decConf[i]++; }
  });
  // Asthme, HTA et near miss n'ont pas de fiche : ils viennent des données agrégées validées
  lire_(SH.AGREGATS).filter(r => Number(r.Annee) === annee && r.Statut === 'Validé' && filtrerFS_(a, p, r)).forEach(r => {
    const i = Number(r.Semaine) - 1, d = jsonSur_(r.Donnees, {}) || {}; if (i < 0 || i >= nb) return;
    // Données agrégées : sans résidence individuelle, situées au lieu de la formation sanitaire
    const s = lf.find(x => x.ID === r.FSId); if (s && !dansAire_(aire, s.Commune, s.Arrondissement)) return;
    deces.nearMiss[i] += entier_((d.dec || {}).nearMiss);
    LIGNES_MANUELLES.forEach(k => {
      const x = (d.mal || {})[k]; if (!x) return;
      const total = q => nombres4_(x[q]).reduce((s, v) => s + v, 0), n = total('S'); if (!n) return;
      const sr = series[k] || (series[k] = vide(k)), m = Math.min(n, total('D'));
      sr.cas[i] += n; sr.total += n; sr.decesSem[i] += m; sr.deces += m; sr.confSem[i] += Math.min(n - m, total('C'));
    });
  });
  const communes = Array.from(new Set((fs ? [fs] : a.raw.Role === 'ADMIN' || a.terr ? lf.filter(x => String(x.Actif) === 'Oui') : [a.fs]).map(x => x.Commune).filter(Boolean))).sort();
  const lieu = { structure: structure_(a, fs), aire: aire ? aire.nom : '', choix: aire ? aire.choix || '' : '', ailleurs: ailleurs, zone: nomZones_(fs ? [fs] : lf), commune: fs ? fs.Commune : '', centre: fs ? fs.Nom : '', communes: communes, departement: a.raw.Portee === 'DEPARTEMENT' && a.fs ? a.fs.Departement : '' };
  return { ok: true, lieu: lieu, deces: deces, style: style_(a), annee: annee, nbSemaines: nb, semaineCourante: annee === cur.annee ? cur.semaine : (annee < cur.annee ? nb : 0), series: Object.keys(series).map(k => series[k]).sort((x, y) => y.total - x.total) };
}

// ============================================================
// INVESTIGATIONS (RCSE / zone sanitaire) : regroupent plusieurs cas, avec photos et documents (stockés dans Google Drive)
// ============================================================
const TYPES_FICHIERS = { 'image/jpeg': 'photo', 'image/png': 'photo', 'image/webp': 'photo', 'application/pdf': 'document', 'text/plain': 'document', 'application/msword': 'document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document', 'application/vnd.ms-excel': 'document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document' };
function dossierInv_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DOSSIER_INV');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* recréé */ } }
  const d = DriveApp.createFolder('Notification - Investigations');
  props.setProperty('DOSSIER_INV', d.getId());
  return d;
}
function jsonSur_(v, def) { try { const x = JSON.parse(v); return x === null ? def : x; } catch (e) { return def; } }
function resumeInv_(r) {
  return { ID: r.ID, ZoneSanitaire: r.ZoneSanitaire || '', Titre: r.Titre, Maladie: r.Maladie, Annee: r.Annee, Statut: r.Statut || 'En cours', Departement: r.Departement, Commune: r.Commune, Arrondissement: r.Arrondissement, Localite: r.Localite, DateDebut: r.DateDebut, DateFin: r.DateFin,
    NbCas: jsonSur_(r.FicheIds, []).length, NbFichiers: jsonSur_(r.Fichiers, []).length, DateModification: r.DateModification || r.DateCreation,
    DateTransmission: r.DateTransmission || '', TransmisPar: r.TransmisPar || '' };
}
function listInvestigations_() {
  const l = lire_(SH.INVESTIGATIONS).sort((x, y) => String(y.DateCreation).localeCompare(String(x.DateCreation)));
  return { ok: true, investigations: l.map(resumeInv_) };
}
// Extrait d'une fiche utile au rapport d'investigation (signes, statut vaccinal, lieu de résidence, date de début…)
function donneesFicheInv_(f) {
  const d = jsonSur_(f.Donnees, {});
  return { Signes: Array.isArray(d.signes) ? d.signes : [], SignesAutre: d.signesAutre || '', Vaccinal: d.vaccinal || '', NbDoses: d.nbDoses === undefined ? '' : d.nbDoses, DateDebut: d.dateDebut || '',
    Classification: d.classification || '', Evolution: d.evolution || '', Village: d.village || '', Arrondissement: d.arrondissement || '', ComResidence: d.comResidence || '', DepResidence: d.depResidence || '' };
}
function getInvestigation_(a, p) {
  const r = lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id);
  if (!r) fail_('Investigation introuvable.');
  const ids = jsonSur_(r.FicheIds, []);
  const fiches = lire_(SH.FICHES).filter(f => ids.indexOf(f.ID) !== -1).map(f => Object.assign(resumeFiche_(f), { Data: donneesFicheInv_(f) }));
  return { ok: true, investigation: Object.assign(resumeInv_(r), { Contexte: r.Contexte, Constats: r.Constats, Mesures: r.Mesures, Conclusion: r.Conclusion, FicheIds: ids, Fichiers: jsonSur_(r.Fichiers, []), CreePar: r.CreePar, DateCreation: r.DateCreation, Donnees: jsonSur_(r.Donnees, {}) }), fiches: fiches };
}
function saveInvestigation_(a, p) {
  const titre = txt_(p.titre, 150);
  if (!titre) fail_('Le titre de l\u2019investigation est obligatoire.');
  const ids = (Array.isArray(p.ficheIds) ? p.ficheIds : []).map(x => txt_(x, 40)).filter(Boolean).slice(0, 300);
  const donnees = p.donnees && typeof p.donnees === 'object' ? JSON.stringify(p.donnees) : '';
  if (donnees.length > 48000) fail_('Le rapport est trop volumineux pour une cellule du Google Sheet (' + donnees.length + ' caractères, 48 000 maximum). Raccourcissez les textes.');
  return avecVerrou_(() => {
    const ex = p.id ? lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id) : null;
    if (p.id && !ex) fail_('Investigation introuvable.');
    const ligne = Object.assign({}, ex || { ID: nouvelId_('INV'), Fichiers: '[]', CreePar: (a.user.Prenom + ' ' + a.user.Nom).trim(), DateCreation: maintenant_() }, {
      Titre: titre, Maladie: txt_(p.maladie, 80), Annee: Number(p.annee) || semaineEpi_(aujourdhui_()).annee, Statut: p.statut === 'Clôturée' ? 'Clôturée' : 'En cours',
      Departement: txt_(p.departement, 60), Commune: txt_(p.commune, 80), Arrondissement: txt_(p.arrondissement, 80), Localite: txt_(p.localite, 120), DateDebut: txt_(p.dateDebut, 10), DateFin: txt_(p.dateFin, 10),
      FicheIds: JSON.stringify(ids), Contexte: txt_(p.contexte, 20000), Constats: txt_(p.constats, 20000), Mesures: txt_(p.mesures, 20000), Conclusion: txt_(p.conclusion, 20000), Donnees: donnees || (ex ? ex.Donnees : ''), DateModification: ex ? maintenant_() : '',
      ZoneSanitaire: txt_(p.zoneSanitaire, 80) || (ex ? ex.ZoneSanitaire : '')
    });
    ecrireLigne_(SH.INVESTIGATIONS, ligne, ex ? ex._row : 0);
    return { ok: true, id: ligne.ID };
  });
}
function deleteInvestigation_(a, p) {
  return avecVerrou_(() => {
    const r = lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id);
    if (!r) fail_('Investigation introuvable.');
    jsonSur_(r.Fichiers, []).forEach(f => { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { /* déjà supprimé */ } });
    supprimerLigne_(SH.INVESTIGATIONS, r._row);
    return { ok: true };
  });
}
function uploadFichierInv_(a, p) {
  const mime = txt_(p.mime, 120), cat = TYPES_FICHIERS[mime];
  if (!cat) fail_('Type de fichier non accepté (photos JPEG/PNG/WebP, PDF, Word, Excel, texte).');
  const b64 = String(p.base64 || '');
  if (!b64 || b64.length > 9000000) fail_('Fichier vide ou trop volumineux (6 Mo maximum).');
  return avecVerrou_(() => {
    const r = lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id);
    if (!r) fail_('Enregistrez d\u2019abord l\u2019investigation.');
    const nom = txt_(p.nom, 120).replace(/[\\/:*?"<>|]/g, '_') || 'fichier';
    const fic = dossierInv_().createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, r.ID + '_' + nom));
    const liste = jsonSur_(r.Fichiers, []);
    liste.push({ id: fic.getId(), nom: nom, mime: mime, categorie: cat, date: maintenant_() });
    r.Fichiers = JSON.stringify(liste);
    ecrireLigne_(SH.INVESTIGATIONS, r, r._row);
    return { ok: true, fichiers: liste };
  });
}
function getFichierInv_(a, p) {
  const r = lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id);
  const f = r && jsonSur_(r.Fichiers, []).find(x => x.id === p.fichierId);
  if (!f) fail_('Fichier introuvable.');
  return { ok: true, nom: f.nom, mime: f.mime, base64: Utilities.base64Encode(DriveApp.getFileById(f.id).getBlob().getBytes()) };
}
function deleteFichierInv_(a, p) {
  return avecVerrou_(() => {
    const r = lire_(SH.INVESTIGATIONS).find(x => x.ID === p.id);
    if (!r) fail_('Investigation introuvable.');
    const liste = jsonSur_(r.Fichiers, []), f = liste.find(x => x.id === p.fichierId);
    if (!f) fail_('Fichier introuvable.');
    try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { /* déjà supprimé */ }
    r.Fichiers = JSON.stringify(liste.filter(x => x.id !== p.fichierId));
    ecrireLigne_(SH.INVESTIGATIONS, r, r._row);
    return { ok: true, fichiers: JSON.parse(r.Fichiers) };
  });
}

// ============================================================
// DONNÉES AGRÉGÉES (paludisme ; asthme, HTA, near miss, flambées) — saisies par les acteurs, puis validées
// Une fois validées, elles entrent dans le rapport hebdomadaire du service et du centre.
// ============================================================
const TYPES_AGREGATS = ['palu', 'autres', 'flambees']; // flambees : niveau zone sanitaire uniquement
const estZone_ = a => a.role === 'FOCAL' && a.raw.Portee === 'ZONE';

// Liens d'inscription par zone sanitaire (Z-) et par département (D-), signés : impossibles à deviner
// Liens en cascade : national → départements → zones sanitaires → formations sanitaires
function mesLiens_(a) {
  const r = liensNiveaux_(a);
  const deps = a.role === 'ADMIN' ? DEPARTEMENTS : a.raw.Portee === 'DEPARTEMENT' ? [a.fs.Departement] : [];
  r.spsmeh = deps.map(d => creerSPSMEH_(d, false));
  if (a.role !== 'ADMIN' && a.raw.Portee === 'DEPARTEMENT') r.comptesZones = comptesZones_(deps);
  return r;
}
function liensNiveaux_(a) {
  const actives = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui');
  const uniques = l => Array.from(new Set(l.filter(Boolean))).sort();
  if (a.role === 'ADMIN') return { ok: true, titre: 'Départements', liens: DEPARTEMENTS.map(d => { const f = actives.find(x => cleDep_(x.Departement) === d); return { nom: d, lien: lienNiveau_('D', f ? f.Departement : d, '') }; }) };
  const base = a.fs, p = a.raw.Portee;
  if (a.role !== 'FOCAL' || !base || (p !== 'DEPARTEMENT' && p !== 'ZONE')) fail_('Aucun lien à distribuer pour ce compte.');
  const dep = actives.filter(f => f.Departement === base.Departement);
  if (p === 'DEPARTEMENT') return { ok: true, titre: 'Zones sanitaires — ' + base.Departement, liens: zonesDuDep_(base.Departement).map(z => ({ nom: z, lien: lienNiveau_('Z', base.Departement, z) })) };
  const deLaZone = actives.filter(f => cleZS_(f.Departement, f.ZoneSanitaire) === cleZS_(base.Departement, base.ZoneSanitaire));
  const communes = uniques(deLaZone.map(f => f.Commune)).map(c => ({ nom: 'Niveau commune — ' + c, lien: lienNiveau_('C', base.Departement, c) }));
  return { ok: true, titre: 'Communes et formations sanitaires — zone ' + base.ZoneSanitaire, liens: communes.concat(deLaZone.map(f => ({ nom: f.Nom + ' (' + f.Commune + ')', lien: lienNiveau_('F', f.Departement, f.ID) }))) };
}
function lienNiveau_(n, dep, zs) {
  const cle = n + '|' + dep + '|' + (zs || '');
  return n + '-' + Utilities.base64EncodeWebSafe(cle, Utilities.Charset.UTF_8).replace(/=/g, '') + '.' + signer_(cle);
}
function niveau_(inv) {
  let b = inv.slice(2).split('.')[0]; while (b.length % 4) b += '=';
  let t; try { t = Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString('UTF-8').split('|'); } catch (e) { t = []; }
  const n = t[0], dep = t[1], zs = t[2];
  const valide = (n === 'Z' || n === 'D' || n === 'F' || n === 'C') && lienNiveau_(n, dep, zs) === inv;
  const fs = valide && n === 'Z' ? (zonesDuDep_(dep).some(z => cleZS_(dep, z) === cleZS_(dep, zs)) ? fsZone_(dep, zs) : null) : valide && n === 'D' ? lire_(SH.FS).find(f => String(f.Actif) === 'Oui' && cleDep_(f.Departement) === cleDep_(dep)) || fsDep_(dep) : valide && lire_(SH.FS).find(f => String(f.Actif) === 'Oui' && f.Departement === dep && (n === 'F' ? f.ID === zs : n === 'C' ? f.Commune === zs : f.ZoneSanitaire === zs));
  if (!fs) fail_('Ce lien d\u2019inscription n\u2019est plus valable.');
  if (n === 'C') return { portee: 'COMMUNE', dep: dep, commune: zs, fs: fs, nom: 'Commune ' + zs };
  if (n === 'F') return { portee: 'CENTRE', dep: dep, fs: fs, nom: fs.Nom + ' (point focal)' };
  return { portee: n === 'Z' ? 'ZONE' : 'DEPARTEMENT', dep: dep, zs: zs, fs: fs, nom: n === 'Z' ? 'Zone sanitaire ' + zs + ' (' + dep + ')' : 'Département ' + dep };
}
function nettoyerAgregat_(type, d) {
  const plein = composerRapport_({ mal: {}, dec: {}, nbFiches: 0 }, d || {});
  if (type === 'palu') return { pal: plein.pal };
  if (type === 'flambees') return { fl: plein.fl };
  const mal = {}; LIGNES_MANUELLES.forEach(k => { mal[k] = plein.mal[k]; });
  return { mal: mal, dec: { nearMiss: plein.dec.nearMiss } };
}
function agregatId_(annee, semaine, fsId, serviceId, type) { return 'AG-' + annee + '-S' + semaine + '-' + fsId + '-' + (serviceId || 'C') + '-' + type; }

function listAgregats_(a, p) {
  let l = lire_(SH.AGREGATS).filter(r => filtrerFS_(a, p, r));
  if (p.annee) l = l.filter(r => Number(r.Annee) === Number(p.annee));
  if (p.semaine) l = l.filter(r => Number(r.Semaine) === Number(p.semaine));
  return { ok: true, agregats: l.map(r => ({ ID: r.ID, Annee: r.Annee, Semaine: r.Semaine, Type: r.Type, ServiceId: r.ServiceId, ServiceNom: r.ServiceNom, Statut: r.Statut, DateValidation: r.DateValidation, ValidePar: r.ValidePar })) };
}

function getAgregat_(a, p) {
  if (TYPES_AGREGATS.indexOf(p.type) === -1) fail_('Type de données inconnu.');
  const c = contexte_(a, p);
  const ex = lire_(SH.AGREGATS).find(r => r.ID === agregatId_(c.w.annee, c.w.semaine, c.fs.ID, c.serviceId, p.type));
  let data = null; if (ex) { try { data = JSON.parse(ex.Donnees); } catch (e) {} }
  const b = bornesSemaine_(c.w.annee, c.w.semaine);
  return { ok: true, annee: c.w.annee, semaine: c.w.semaine, debut: b.debut, fin: b.fin, type: p.type, fs: publicFS_(c.fs), service: c.service ? publicService_(c.service) : null,
    data: nettoyerAgregat_(p.type, data), statut: ex ? ex.Statut : '', dateValidation: ex ? ex.DateValidation : '', validePar: ex ? ex.ValidePar : '', peutModifier: a.role !== 'ADMIN' };
}

function saveAgregat_(a, p) {
  if (a.role === 'ADMIN') fail_('Les données agrégées sont saisies par les acteurs de la formation sanitaire.');
  if (coordSansCorrection_(a)) fail_('La commune et le département n\u2019intègrent aucune donnée agrégée : ils peuvent seulement notifier des cas.');
  if (a.role === 'ACTEUR' && a.raw.Portee !== 'RESP') fail_('Les données du rapport hebdomadaire sont saisies par le surveillant de pavillon / chef de service. L\u2019agent notifie seulement les cas.');
  if (TYPES_AGREGATS.indexOf(p.type) === -1) fail_('Type de données inconnu.');
  const c = contexte_(a, p), valider = p.statut === 'Validé';
  if (chefAvecDivisions_(a.raw) && c.serviceId === a.raw.ServiceId) fail_('Ces données sont saisies par les chefs de division.');
  return avecVerrou_(() => {
    const id = agregatId_(c.w.annee, c.w.semaine, c.fs.ID, c.serviceId, p.type);
    const ex = lire_(SH.AGREGATS).find(r => r.ID === id);
    const nom = (a.user.Prenom + ' ' + a.user.Nom).trim();
    ecrireLigne_(SH.AGREGATS, {
      ID: id, Annee: c.w.annee, Semaine: c.w.semaine, FSId: c.fs.ID, FSNom: c.fs.Nom, ServiceId: c.serviceId, ServiceNom: c.service ? c.service.Nom : '', Type: p.type,
      Statut: valider ? 'Validé' : 'Brouillon', SaisiPar: ex ? ex.SaisiPar : nom, DateSaisie: ex ? ex.DateSaisie : maintenant_(), DateModification: ex ? maintenant_() : '',
      DateValidation: valider ? maintenant_() : '', ValidePar: valider ? nom : '', ValideParId: valider ? a.raw.ID : '', Donnees: JSON.stringify(nettoyerAgregat_(p.type, p.data))
    }, ex ? ex._row : 0);
    rafraichirTout_(c.fs.ID, c.w.annee, c.w.semaine, c.serviceId);
    return { ok: true, id: id };
  });
}

// ============================================================
// ADMINISTRATEUR : SUIVI DE LA COMPLÉTUDE, SYNTHÈSE, EXPORT
// ============================================================
function adminOverview_(a, p) {
  const w = { annee: Number(p.annee), semaine: Number(p.semaine) };
  if (!w.annee || !w.semaine) fail_('Semaine épidémiologique invalide.');
  const fiches = lire_(SH.FICHES).filter(f => Number(f.Annee) === w.annee && Number(f.Semaine) === w.semaine);
  const rapports = {};
  lire_(SH.RAPPORTS).filter(r => !r.ServiceId && Number(r.Annee) === w.annee && Number(r.Semaine) === w.semaine).forEach(r => { rapports[r.FSId] = r; });
  const nbParFS = {};
  fiches.forEach(f => { if (f.Statut !== 'Exclu') nbParFS[f.FSId] = (nbParFS[f.FSId] || 0) + 1; });
  const lignes = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && filtrerFS_(a, p, { FSId: f.ID, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune }))
    .map(f => ({ FSId: f.ID, Nom: f.Nom, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune, NbFiches: nbParFS[f.ID] || 0,
      Soumis: !!rapports[f.ID] && statutRapport_(rapports[f.ID]) === 'Validé', Brouillon: !!rapports[f.ID] && statutRapport_(rapports[f.ID]) === 'Brouillon', DateSoumission: rapports[f.ID] ? (rapports[f.ID].DateValidation || rapports[f.ID].DateSoumission) : '', RienASignaler: rapports[f.ID] ? rapports[f.ID].RienASignaler === 'Oui' : false }));
  const b = bornesSemaine_(w.annee, w.semaine);
  return { ok: true, annee: w.annee, semaine: w.semaine, debut: b.debut, fin: b.fin, lignes: lignes,
    totaux: { fs: lignes.length, soumis: lignes.filter(l => l.Soumis).length, fiches: lignes.reduce((s, l) => s + l.NbFiches, 0) } };
}

function rapportsPeriode_(a, p) {
  const annee = Number(p.annee), s1 = Number(p.semaine), s2 = Number(p.semaineFin || p.semaine);
  if (!annee || !s1 || s2 < s1) fail_('Période invalide.');
  return lire_(SH.RAPPORTS).filter(r => Number(r.Annee) === annee && Number(r.Semaine) >= s1 && Number(r.Semaine) <= s2 && (a.role === 'ACTEUR' && a.raw.ServiceId ? r.ServiceId === a.raw.ServiceId : !r.ServiceId) && statutRapport_(r) === 'Validé' && filtrerFS_(a, p, r));
}

function somme4_(x, y) { return [0, 1, 2, 3].map(i => (x ? x[i] : 0) + (y ? y[i] : 0)); }

// Rapport hebdomadaire consolidé (commune, zone, département) : en cours, dès l'enregistrement des cas
function rapportConsolide_(a, p) {
  const w = semaineValide_(p), b = bornesSemaine_(w.annee, w.semaine);
  const liste = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && filtrerFS_(a, {}, { FSId: f.ID, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune }));
  const ids = new Set(liste.map(f => f.ID));
  const fiches = lire_(SH.FICHES).filter(f => ids.has(f.FSId) && Number(f.Annee) === w.annee && Number(f.Semaine) === w.semaine);
  const valides = new Set(lire_(SH.RAPPORTS).filter(r => !r.ServiceId && Number(r.Annee) === w.annee && Number(r.Semaine) === w.semaine && statutRapport_(r) === 'Validé').map(r => r.FSId));
  return { ok: true, annee: w.annee, semaine: w.semaine, debut: b.debut, fin: b.fin,
    data: composerRapport_(agreger_(fiches), saisieAgregats_(ids, w.annee, w.semaine, '', true)),
    centres: liste.map(f => ({ nom: f.Nom, zone: f.ZoneSanitaire, cas: fiches.filter(x => x.FSId === f.ID && x.Statut !== 'Exclu').length, valide: valides.has(f.ID) })) };
}

// Règles du rapport hebdomadaire :
//  - centre, service, commune, zone : en direct, dès la notification (validé ou non) ;
//  - département et administrateur : seulement les semaines validées par la zone sanitaire.
// Les cas de méningite non probables sont retirés par agreger_ ; en attente de résultat, ils restent comptés.
function voitToutDirect_(a) { return a.raw.Role !== 'ADMIN' && a.raw.Portee !== 'DEPARTEMENT'; }
function idZone_(annee, semaine, dep, zs) { return annee + '-S' + semaine + '-' + cleZS_(dep, zs); }
function fsPerimetre_(a, p) {
  return lire_(SH.FS).filter(f => filtrerFS_(a, p, { FSId: f.ID, ServiceId: a.raw.ServiceId, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune }));
}
function lignesRapport_(a, p) {
  const annee = Number(p.annee), s1 = Number(p.semaine), s2 = Number(p.semaineFin || p.semaine);
  if (!annee || !s1 || s2 < s1) fail_('Période invalide.');
  const fsDe = {}; fsPerimetre_(a, p).forEach(f => { fsDe[f.ID] = f; });
  const direct = voitToutDirect_(a), valZ = new Set(lire_(SH.RAPPORTS_ZONES).map(r => r.ID));
  const service = a.role === 'ACTEUR' && a.raw.ServiceId ? a.raw.ServiceId : '';
  const groupes = {};
  const retenir = r => {
    const f = fsDe[r.FSId], w = Number(r.Semaine);
    if (!f || Number(r.Annee) !== annee || w < s1 || w > s2 || (service && r.ServiceId !== service)) return null;
    if (!direct && !valZ.has(idZone_(annee, w, f.Departement, f.ZoneSanitaire))) return null;
    const k = f.ID + '|' + w;
    return groupes[k] || (groupes[k] = { fs: f, semaine: w, fiches: [], agregats: false });
  };
  lire_(SH.FICHES).forEach(x => { const g = retenir(x); if (g) g.fiches.push(x); });
  lire_(SH.AGREGATS).forEach(x => { if (direct || x.Statut === 'Validé') { const g = retenir(x); if (g) g.agregats = true; } });
  return Object.keys(groupes).map(k => {
    const g = groupes[k], saisie = g.agregats ? saisieAgregats_(g.fs.ID, annee, g.semaine, service, direct) : {};
    return { Annee: annee, Semaine: g.semaine, FS: g.fs, data: composerRapport_(agreger_(g.fiches), saisie) };
  });
}

// Méningites dont le laboratoire n'a pas encore donné le résultat (année en cours d'examen, jusqu'à la semaine choisie)
function meningiteEnAttente_(a, p) {
  const annee = Number(p.annee), s2 = Number(p.semaineFin || p.semaine), ids = new Set(fsPerimetre_(a, p).map(f => f.ID));
  return lire_(SH.FICHES).filter(f => ids.has(f.FSId) && Number(f.Annee) === annee && Number(f.Semaine) <= s2 && f.Statut !== 'Exclu' && estMeningite_(f) && probable_(f) === null)
    .map(f => ({ semaine: Number(f.Semaine), fs: f.FSNom, patient: f.Patient, date: f.DateNotif }));
}

// Semaines (une par zone) non encore validées par la zone, pour la période et le périmètre demandés
function zonesPeriode_(a, p) {
  const annee = Number(p.annee), s1 = Number(p.semaine), s2 = Number(p.semaineFin || p.semaine);
  const val = new Set(lire_(SH.RAPPORTS_ZONES).map(r => r.ID)), zones = {};
  fsPerimetre_(a, p).forEach(f => { if (f.ZoneSanitaire) zones[cleZS_(f.Departement, f.ZoneSanitaire)] = f; });
  return Object.keys(zones).map(k => {
    const f = zones[k], manque = [];
    for (let s = s1; s <= s2; s++) if (!val.has(idZone_(annee, s, f.Departement, f.ZoneSanitaire))) manque.push(s);
    return { zone: f.ZoneSanitaire, manque: manque };
  });
}

function validerZone_(a, p) {
  if (!estZone_(a)) fail_('Seule la zone sanitaire valide le rapport de la zone.');
  const w = semaineValide_(p), f = a.fs, id = idZone_(w.annee, w.semaine, f.Departement, f.ZoneSanitaire);
  return avecVerrou_(() => {
    const ex = lire_(SH.RAPPORTS_ZONES).find(r => r.ID === id);
    ecrireLigne_(SH.RAPPORTS_ZONES, { ID: id, Annee: w.annee, Semaine: w.semaine, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire,
      ValidePar: (a.user.Prenom + ' ' + a.user.Nom).trim(), ValideParId: a.raw.ID, DateValidation: maintenant_() }, ex ? ex._row : 0);
    return { ok: true };
  });
}

function synthese_(a, p) {
  if (estAgent_(a)) fail_('Le rapport de période n\u2019est pas ouvert au compte agent.');
  const rapports = lignesRapport_(a, p);
  const total = { mal: {}, dec: {}, fl: {}, pal: {} };
  rapports.forEach(r => {
    const d = r.data;
    Object.keys(d.mal || {}).forEach(k => {
      const t = total.mal[k] || (total.mal[k] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] });
      ['S', 'D', 'C'].forEach(c => { t[c] = somme4_(t[c], d.mal[k][c]); });
    });
    Object.keys(d.dec || {}).forEach(k => { total.dec[k] = (total.dec[k] || 0) + d.dec[k]; });
    Object.keys(d.fl || {}).forEach(k => { total.fl[k] = (total.fl[k] || 0) + d.fl[k]; });
    Object.keys(d.pal || {}).forEach(k => {
      const t = total.pal[k] || (total.pal[k] = {});
      Object.keys(d.pal[k]).forEach(c => { t[c] = Array.isArray(d.pal[k][c]) ? somme4_(t[c], d.pal[k][c]) : (t[c] || 0) + d.pal[k][c]; });
    });
  });
  const nbFS = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && filtrerFS_(a, p, { FSId: f.ID, ServiceId: a.raw.ServiceId, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune })).length;
  const zones = zonesPeriode_(a, p), direct = voitToutDirect_(a);
  const zone = a.raw.Portee === 'ZONE', centre = direct && !a.terr;
  const valides = rapportsPeriode_(a, p);
  const nbSem = Number(p.semaineFin || p.semaine) - Number(p.semaine) + 1;
  return { ok: true, data: total, rapports: valides.length, fsActives: nbFS, direct: direct,
    zones: a.raw.Role === 'ADMIN' || a.raw.Portee === 'DEPARTEMENT' ? zones : null,
    zoneValidee: zone ? zones.every(z => !z.manque.length) : null,
    valide: zone ? zones.every(z => !z.manque.length) : centre ? valides.length >= nbSem : a.raw.Portee !== 'COMMUNE',
    attente: direct ? meningiteEnAttente_(a, p) : [] };
}

// Lignes à plat (un rapport × une maladie), uniquement les maladies avec au moins un cas : prêtes pour Excel / tableau croisé.
function archivesZones_(a, p) {
  if (!a.terr) fail_('Archives réservées aux comptes département, zone et commune.');
  const fs = lire_(SH.FS).filter(x => a.terr.indexOf(x.ID) !== -1), zoneDe = {};
  fs.forEach(x => { zoneDe[x.ID] = x.ZoneSanitaire; });
  if (p.zone && p.semaine) return synthese_(Object.assign({}, a, { terr: fs.filter(x => x.ZoneSanitaire === p.zone).map(x => x.ID) }), { annee: p.annee, semaine: p.semaine });
  const zones = {};
  const valZ = new Set(lire_(SH.RAPPORTS_ZONES).map(r => r.ID));
  rapportsPeriode_(a, { annee: p.annee, semaine: 1, semaineFin: 53 }).filter(r => voitToutDirect_(a) || valZ.has(idZone_(Number(r.Annee), Number(r.Semaine), r.Departement, r.ZoneSanitaire))).forEach(r => {
    const z = zones[zoneDe[r.FSId]] || (zones[zoneDe[r.FSId]] = {});
    z[r.Semaine] = (z[r.Semaine] || 0) + 1;
  });
  return { ok: true, zones: Object.keys(zones).sort().map(nom => ({ nom: nom, semaines: Object.keys(zones[nom]).map(Number).sort((x, y) => y - x).map(s => ({ semaine: s, rapports: zones[nom][s] })) })) };
}

function exportRapports_(a, p) {
  if (estAgent_(a)) fail_('La synthèse n\u2019est pas ouverte au compte agent.');
  const lignes = [];
  lignesRapport_(a, p).forEach(r => {
    const d = r.data;
    Object.keys(d.mal || {}).forEach(k => {
      const m = d.mal[k];
      const tot = m.S.concat(m.D, m.C).reduce((s, x) => s + x, 0);
      if (!tot) return;
      lignes.push({ Annee: r.Annee, Semaine: r.Semaine, Departement: r.FS.Departement, ZoneSanitaire: r.FS.ZoneSanitaire, Commune: r.FS.Commune, FS: r.FS.Nom, Maladie: k, S: m.S, D: m.D, C: m.C });
    });
  });
  return { ok: true, lignes: lignes };
}

// ============================================================
// LABORATOIRE (service dont le nom contient « labo »)
// ============================================================
function estMeningite_(f) { return /m[ée]ningite/i.test(String(f.Maladie)); }
// Cas probable de méningite (définition de cas) : on retient le cas dès qu'UN critère est rempli (OU).
//  Tout cas suspect avec LCR : aspect opalescent ou louche / trouble / purulent, OU > 10 leucocytes/mm³, OU bactérie vue au Gram.
//  Chez le nourrisson (< 1 an) : > 100 leucocytes/mm³, OU 10 à 100 leucocytes/mm³ avec protéines > 100 mg/dl ou glucose < 40 mg/dl.
//  Retour : { probable: true | false | null (résultat incomplet / en attente), critere: texte }
function nombreLabo_(v) { return v === undefined || v === null || String(v).trim() === '' || isNaN(Number(String(v).replace(',', '.'))) ? null : Number(String(v).replace(',', '.')); }
function evaluerLcr_(lcr, ageAns) {
  lcr = lcr || {};
  const nourrisson = ageAns !== '' && ageAns !== null && ageAns !== undefined && isFinite(Number(ageAns)) && Number(ageAns) < 1;
  const aspect = String(lcr.aspect || ''), gram = String(lcr.gram || '');
  const gb = nombreLabo_(lcr.gb), prot = nombreLabo_(lcr.proteino), glu = nombreLabo_(lcr.glyco);
  const raisons = [];
  if (/trouble|opalescent|louche|opaque|purulent/i.test(aspect)) raisons.push('liquide ' + aspect.toLowerCase());
  if (/^(pos|bact|pr[ée]sence)/i.test(gram.trim())) raisons.push('présence de germes au Gram');
  if (nourrisson) {
    if (gb !== null && gb > 100) raisons.push('LCR > 100 leucocytes/mm\u00b3');
    else if (gb !== null && gb >= 10 && gb <= 100) {
      if (prot !== null && prot > 100) raisons.push('10 à 100 leucocytes/mm\u00b3 avec protéines > 100 mg/dl');
      if (glu !== null && glu < 40) raisons.push('10 à 100 leucocytes/mm\u00b3 avec glucose < 40 mg/dl');
    }
  } else if (gb !== null && gb > 10) raisons.push('> 10 leucocytes/mm\u00b3');
  if (raisons.length) return { probable: true, critere: raisons.join(' ; '), nourrisson: nourrisson };
  const bandeIncomplete = nourrisson && gb !== null && gb >= 10 && gb <= 100 && (prot === null || glu === null);
  if (gb === null || bandeIncomplete) return { probable: null, critere: 'résultats incomplets', nourrisson: nourrisson };
  return { probable: false, critere: 'aucun critère rempli', nourrisson: nourrisson };
}
// La classification de la fiche suit le laboratoire (une confirmation déjà portée n'est jamais touchée)
function classerLcr_(d, ageAns) {
  const l = d.labo || {}; if (!l.lcr) return d;
  const pr = evaluerLcr_(l.lcr, ageAns).probable;
  if (pr === true && (!d.classification || d.classification === 'Suspect')) { d.classification = 'Probable'; l.classeParLabo = true; }
  else if (pr !== true && l.classeParLabo) { d.classification = 'Suspect'; delete l.classeParLabo; }
  return d;
}
function probable_(f) { // null = résultat en attente ou incomplet
  const l = (jsonSur_(f.Donnees, {}) || {}).labo || {};
  return evaluerLcr_(l.lcr, f.AgeAns).probable;
}
const CHAMPS_LABO_FHV = ['testPalu', 'dateTestPalu', 'typeTestPalu', 'tdrPalu', 'gePalu', 'tdrDengue', 'dateTdrDengue', 'marqueTdr', 'marqueTdrAutre', 'ns1', 'igm', 'igg', 'dateEnvoi', 'heureEnvoi'];
const CHAMPS_LCR = ['aspect', 'aspectAutre', 'gb', 'gr', 'proteino', 'glyco', 'gram'];
const CHAMPS_LABO = ['labReception', 'labHeure', 'labEchantillon', 'labTest', 'labResultat', 'labAutres', 'labEnvoiResultats'];
// Le laboratoire n'accède qu'aux fiches de méningite et de fièvre hémorragique virale
const ficheLabo_ = f => f.Type === 'fhv' || (f.Type === 'maladie' && estMeningite_(f));
// Un échantillon de sang ou de LCR prélevé (toute fiche), ou déjà analysé : son envoi au laboratoire national peut être coché
function echantillon_(f) {
  const d = jsonSur_(f.Donnees, {}) || {}, l = d.labo || {};
  return /sang|lcr|selle/i.test([].concat(d.prelevements || [], d.prelType || []).join(' ')) || !!(l.par || l.convoye);
}
function estLabo_(a) { return !!(a.service && /labo/i.test(a.service.Nom)); }
function fichesLabo_(a) {
  if (a.raw.Role !== 'ADMIN' && !estLabo_(a) && a.role !== 'FOCAL') fail_('Page réservée au laboratoire, au point focal et à l\u2019administrateur.');
  // Laboratoire : méningite et FHV (résultats), plus les autres fiches avec échantillon (envoi au national seulement), jamais l'hépatite
  return lire_(SH.FICHES).filter(f => f.Statut !== 'Exclu' && (a.raw.Role === 'ADMIN' || (estZone_(a) ? couvertes_(a.raw).some(x => x.ID === f.FSId) : f.FSId === a.raw.FSId)) && (ficheLabo_(f) || (echantillon_(f) && !(estLabo_(a) && /h[ée]patite/i.test(String(f.Maladie))))));
}
function labListe_(a, p) {
  const annee = Number(aujourdhui_().slice(0, 4)), syn = {};
  // Service notificateur en entier : « Service, Division » quand la fiche vient d'une division
  const services = {}; lire_(SH.SERVICES).forEach(s => { services[s.ID] = s; });
  const notificateur = f => { const s = services[f.ServiceId], p = s && s.ParentId ? services[s.ParentId] : null; return p ? p.Nom + ', ' + s.Nom : s ? s.Nom : f.ServiceNom || ''; };
  const fiches = fichesLabo_(a).filter(f => Number(f.Annee) >= annee - 1).map(f => {
    const d = jsonSur_(f.Donnees, {}) || {}, l = d.labo || {}, men = estMeningite_(f), ev = men ? evaluerLcr_(l.lcr, f.AgeAns) : null, pr = ev ? ev.probable : null;
    if (Number(f.Annee) === annee) {
      const s = syn[f.FSId] || (syn[f.FSId] = { fs: f.FSNom, recues: 0, renseignees: 0, suspects: 0, probables: 0, attente: 0, convoyes: 0 });
      if (ficheLabo_(f)) { s.recues++; if (l.par) s.renseignees++; }
      if (men) { s.suspects++; if (pr) s.probables++; if (pr === null) s.attente++; }
      if (l.convoye) s.convoyes++;
    }
    const deja = CHAMPS_LABO.reduce((o, k) => { if (d[k]) o[k] = d[k]; return o; }, {});
    return { id: f.ID, annee: f.Annee, semaine: f.Semaine, epid: formatEpid_(f.NumEpid, codeEpid_(f)), age: f.AgeAns, men: men, patient: f.Patient, date: f.DateNotification, fs: f.FSNom, service: notificateur(f), probable: pr, critere: ev ? ev.critere : '', nourrisson: ev ? ev.nourrisson : false, convoye: l.convoye || '', type: f.Type, maladie: f.Maladie, saisi: !!l.par, pourLabo: ficheLabo_(f), echantillon: echantillon_(f), prel: d.datePrelevement || '', valeurs: men ? Object.assign(deja, l.champs, l.lcr) : l.champs || {} };
  });
  // Fiche sans résultat à saisir : le laboratoire ne reçoit que l'identité du patient et de quoi repérer l'échantillon
  if (estLabo_(a)) fiches.forEach(f => { if (!f.pourLabo) Object.assign(f, { age: '', prel: '', valeurs: {}, critere: '' }); });
  fiches.sort((x, y) => (x.saisi - y.saisi) || String(y.date).localeCompare(String(x.date)));
  return { ok: true, fiches: fiches, synthese: Object.keys(syn).map(k => syn[k]), saisie: estLabo_(a), convoyage: estLabo_(a) || a.role === 'FOCAL' };
}
function labSave_(a, p) {
  if (!estLabo_(a)) fail_('Saisie réservée au laboratoire.');
  return avecVerrou_(() => {
    const f = fichesLabo_(a).find(x => x.ID === p.id);
    if (!f) fail_('Fiche introuvable.');
    const d = jsonSur_(f.Donnees, {}) || {}, l = d.labo || {}, v = p.valeurs || {};
    const garder = cles => cles.reduce((o, k) => { if (v[k] !== undefined && v[k] !== '') o[k] = txt_(v[k], k === 'labAutres' ? 200 : 80); return o; }, {});
    if (estMeningite_(f)) {
      const recu = (l.champs || {}).labReception; // la date de réception ne change plus une fois enregistrée
      l.lcr = garder(CHAMPS_LCR);
      CHAMPS_LABO.forEach(k => delete d[k]);
      l.champs = garder(CHAMPS_LABO);
      if (recu) l.champs.labReception = recu;
      Object.assign(d, l.champs);
      d.labo = l; classerLcr_(d, f.AgeAns);
    } else {
      l.champs = garder(CHAMPS_LABO_FHV);
      ['dateTestPalu', 'dateTdrDengue', 'dateEnvoi'].forEach(k => { const x = l.champs[k]; if (x && (x > aujourdhui_() || (d.dateConsultation && x < d.dateConsultation))) fail_('Les dates du laboratoire vont de la date de consultation à aujourd\u2019hui.'); });
      CHAMPS_LABO_FHV.forEach(k => delete d[k]); Object.assign(d, l.champs);
    }
    l.par = a.user.Prenom + ' ' + a.user.Nom; l.le = aujourdhui_();
    ecrireLabo_(f, d, l);
    return { ok: true };
  });
}
function ecrireLabo_(f, d, l) {
  d.labo = l; f.Donnees = JSON.stringify(d);
  ecrireLigne_(SH.FICHES, f, f._row);
  ecrireFicheDetail_(f.Type, f.ID, Object.assign({ fsNom: f.FSNom, commune: f.Commune, annee: f.Annee, semaine: f.Semaine }, d), reperer_(f._row).fichier);
  rafraichirTout_(f.FSId, Number(f.Annee), Number(f.Semaine), f.ServiceId);
}
function labReceveurs_(a) {
  if (!estLabo_(a) && a.role !== 'FOCAL') fail_('Réservé au laboratoire et au point focal.');
  return { ok: true, noms: lire_('Receveurs').map(v => v.Nom).sort() };
}
function receveur_(f) {
  const r = ((jsonSur_(f.Donnees, {}) || {}).labo || {}).recu;
  if (!r) return null;
  const v = lire_('Receveurs').find(x => nomCle_(x.Nom) === nomCle_(r.nom));
  return { nom: r.nom, date: r.date, heure: r.heure, signature: v ? v.Signature : '' };
}
function labEnvoi_(a, p) {
  if (!estLabo_(a) && a.role !== 'FOCAL') fail_('Réservé au laboratoire et au point focal.');
  return avecVerrou_(() => {
    const f = fichesLabo_(a).find(x => x.ID === p.id);
    if (!f || !(ficheLabo_(f) || echantillon_(f))) fail_('Aucun échantillon de sang ou de LCR pour cette fiche.');
    const d = jsonSur_(f.Donnees, {}) || {}, l = d.labo || {};
    l.convoye = p.envoye ? l.convoye || aujourdhui_() : '';
    delete l.recu;
    if (p.envoye) {
      const x = p.recu || {}, nom = txt_(x.nom, 100);
      if (!nom || !/^\d{4}-\d{2}-\d{2}$/.test(x.date) || !/^\d{2}:\d{2}$/.test(x.heure)) fail_('Indiquez le réceptionnaire, la date et l\u2019heure de réception.');
      const connu = lire_('Receveurs').find(v => nomCle_(v.Nom) === nomCle_(nom));
      if (!connu) { if (!x.signature) fail_('La signature du réceptionnaire est obligatoire.'); ecrireLigne_('Receveurs', { ID: nouvelId_('RC'), Nom: nom, Signature: imageValide_(x.signature), Date: maintenant_() }); }
      l.recu = { nom: connu ? connu.Nom : nom, date: x.date, heure: x.heure };
    }
    ecrireLabo_(f, d, l);
    return { ok: true };
  });
}

// ============================================================
// PHOTOS D'ACTIVITÉS (compte d'affichage)
// ============================================================
function listePhotos_() { return jsonSur_(PropertiesService.getScriptProperties().getProperty('PHOTOS'), []); }
function photos_() { return { ok: true, photos: listePhotos_() }; }
function photo_(a, p) {
  if (!listePhotos_().some(x => x.id === p.id)) fail_('Photo introuvable.');
  return { ok: true, base64: Utilities.base64Encode(DriveApp.getFileById(p.id).getBlob().getBytes()) };
}
function addPhoto_(a, p) {
  const b64 = String(p.base64 || '');
  if (!b64 || b64.length > 9000000) fail_('Photo vide ou trop volumineuse.');
  return avecVerrou_(() => {
    const l = listePhotos_();
    if (l.length >= 40) fail_('40 photos au maximum : retirez-en une.');
    const fic = dossierInv_().createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', 'affichage_' + nouvelId_('PH') + '.jpg'));
    l.push({ id: fic.getId(), legende: txt_(p.legende, 160) });
    PropertiesService.getScriptProperties().setProperty('PHOTOS', JSON.stringify(l));
    return { ok: true };
  });
}
function deletePhoto_(a, p) {
  return avecVerrou_(() => {
    const l = listePhotos_();
    if (!l.some(x => x.id === p.id)) fail_('Photo introuvable.');
    try { DriveApp.getFileById(p.id).setTrashed(true); } catch (e) { /* déjà supprimée */ }
    PropertiesService.getScriptProperties().setProperty('PHOTOS', JSON.stringify(l.filter(x => x.id !== p.id)));
    return { ok: true };
  });
}

// À exécuter une fois depuis l'éditeur Apps Script pour autoriser l'enregistrement des photos dans Drive
function autoriserDrive() {
  DriveApp.createFolder('Test autorisation (à supprimer)').setTrashed(true);
}

// ============================================================
// COMPTE SPSMEH : un par département, créé d'office avec identifiant et mot de passe
// ============================================================
const TYPES_DECES = ['deces_maternel', 'deces_neonatal'];
const suiviSPSMEH_ = f => TYPES_DECES.indexOf(f.Type) !== -1 || (f.Type === 'autres_deces' && jsonSur_(f.Donnees, {}).decesAudite === 'Oui');
function creerSPSMEH_(departement, reinit) {
  const fsId = 'DEP:' + cleDep_(departement);
  return avecVerrou_(() => {
    const tous = lire_(SH.USERS);
    let u = tous.find(x => x.Role === 'SPSMEH' && x.FSId === fsId);
    if (!u || reinit) {
      let ident = u && u.Telephone;
      if (!ident) do { ident = '98' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'); } while (tous.some(x => normTel_(x.Telephone) === ident));
      const mdp = 'Sps-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8), sel = Utilities.getUuid();
      const o = Object.assign({ ID: nouvelId_('U'), Nom: 'SPSMEH', Prenom: '', Role: 'SPSMEH', Portee: '', FSId: fsId, ServiceId: '', Qualification: 'SPSMEH', Signature: '', Actif: 'Oui', DateCreation: maintenant_() }, u || {}, { Telephone: ident, Sel: sel, Hash: hash_(sel, mdp), MotDePasse: mdp, Provisoire: 'Oui' });
      ecrireLigne_(SH.USERS, o, u && u._row);
      u = o;
    }
    return { ok: true, departement: cleDep_(departement), identifiant: String(u.Telephone), motDePasse: String(u.MotDePasse || '') };
  });
}
function spsmehListe_(a, p) {
  const dep = a.fs.Departement, cur = semaineEpi_(aujourdhui_());
  const annee = Number(p.annee) || cur.annee, semaine = Number(p.semaine) || cur.semaine;
  const fs = lire_(SH.FS).filter(f => cleDep_(f.Departement) === cleDep_(dep));
  const toutes = lire_(SH.FICHES).filter(f => suiviSPSMEH_(f) && cleDep_(f.Departement) === cleDep_(dep));
  const deSemaine = toutes.filter(f => Number(f.Annee) === annee && Number(f.Semaine) === semaine);
  const zones = zonesDuDep_(dep).map(z => ({ nom: z, structures: fs.filter(x => cleZS_(dep, x.ZoneSanitaire) === cleZS_(dep, z))
    .map(x => ({ id: x.ID, nom: x.Nom, actif: x.Actif, fiches: deSemaine.filter(f => f.FSId === x.ID).map(f => ({ id: f.ID, type: f.Type, patient: f.Patient, date: f.DateNotification })) }))
    .filter(x => x.fiches.length).sort((x, y) => String(x.nom).localeCompare(String(y.nom))) }));
  const recents = toutes.sort((x, y) => String(x.DateSaisie).localeCompare(String(y.DateSaisie))).slice(-200).map(f => ({ id: f.ID, type: f.Type, fs: f.FSNom, zs: f.ZoneSanitaire, semaine: f.Semaine }));
  return { ok: true, departement: cleDep_(dep), courante: { annee: cur.annee, semaine: cur.semaine }, zones: zones, recents: recents };
}
// Archives SPSMEH : toutes les notifications de décès suivies du département pour une année
function spsmehArchives_(a, p) {
  const dep = cleDep_(a.fs.Departement), annee = Number(p.annee) || semaineEpi_(aujourdhui_()).annee;
  const fiches = lire_(SH.FICHES).filter(f => suiviSPSMEH_(f) && cleDep_(f.Departement) === dep && Number(f.Annee) === annee)
    .sort((x, y) => String(y.DateNotification).localeCompare(String(x.DateNotification)))
    .map(f => ({ id: f.ID, type: f.Type, patient: f.Patient, date: f.DateNotification, semaine: Number(f.Semaine), fs: f.FSNom, zs: f.ZoneSanitaire }));
  return { ok: true, departement: dep, annee: annee, fiches: fiches };
}
function spsmehCompte_(a, p) {
  if (!motDePasseOk_(a.raw, String(p.ancien || ''))) fail_('Mot de passe actuel incorrect.');
  const ident = normTel_(p.identifiant);
  if (ident.length !== 10) fail_('L\u2019identifiant doit comporter 10 chiffres.');
  if (p.nouveau) motDePasseValide_(p.nouveau);
  return avecVerrou_(() => {
    if (lire_(SH.USERS).some(x => x.ID !== a.raw.ID && normTel_(x.Telephone) === ident)) fail_('Cet identifiant est déjà utilisé.');
    const u = Object.assign({}, a.raw, { Telephone: ident });
    if (p.nouveau) { u.Sel = Utilities.getUuid(); u.Hash = hash_(u.Sel, String(p.nouveau)); u.MotDePasse = ''; u.Provisoire = ''; }
    ecrireLigne_(SH.USERS, u, a.raw._row);
    if (p.nouveau) confirmerChangement_(u);
    return { ok: true, identifiant: ident };
  });
}

// Export de la base sur une période, limité au périmètre du compte
function exportBase_(a, p) {
  const role = a.role, portee = a.raw.Portee || '';
  if (['ADMIN', 'SPSMEH'].indexOf(role) === -1 && !(role === 'FOCAL' && ['', 'DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(portee) !== -1)) fail_('Export non autorisé pour ce compte.');
  const debut = Number(p.anneeDebut) * 100 + Number(p.semaineDebut), fin = Number(p.anneeFin) * 100 + Number(p.semaineFin);
  if (!debut || !fin || debut > fin) fail_('Période invalide.');
  const periode = x => { const k = Number(x.Annee) * 100 + Number(x.Semaine); return k >= debut && k <= fin; };
  let dans;
  if (role === 'ADMIN') dans = () => true;
  else if (role === 'SPSMEH') { const dep = cleDep_(a.fs.Departement); dans = x => cleDep_(x.Departement) === dep; }
  else {
    let fs = portee ? couvertes_(a.raw) : [{ ID: a.raw.FSId }];
    if (portee === 'COMMUNE') fs = fs.filter(f => !estHopital_(f));
    const ids = {}; fs.forEach(f => { ids[f.ID] = true; });
    dans = x => !!ids[x.FSId];
  }
  const fiches = lire_(SH.FICHES).filter(f => periode(f) && dans(f) && (role !== 'SPSMEH' || suiviSPSMEH_(f)))
    .map(f => Object.assign(resumeFiche_(f), { Data: jsonSur_(f.Donnees, {}) }));
  const rapports = [], somme = l => (l || []).reduce((s, x) => s + (Number(x) || 0), 0);
  if (role !== 'SPSMEH') lire_(SH.RAPPORTS).filter(r => periode(r) && !r.ServiceId && statutRapport_(r) === 'Validé' && dans(r)).forEach(r => {
    const d = jsonSur_(r.Donnees, {}) || {};
    Object.keys(d.mal || {}).forEach(k => {
      const m = d.mal[k], tot = [somme(m.S), somme(m.D), somme(m.C)];
      if (!tot[0] && !tot[1] && !tot[2]) return;
      rapports.push({ Annee: r.Annee, Semaine: r.Semaine, Departement: r.Departement, ZoneSanitaire: r.ZoneSanitaire, Commune: r.Commune, FSNom: r.FSNom, ServiceNom: r.ServiceNom, Maladie: k,
        S: (m.S || []).join(' / '), D: (m.D || []).join(' / '), C: (m.C || []).join(' / '), totS: tot[0], totD: tot[1], totC: tot[2], Statut: r.Statut });
    });
  });
  return { ok: true, fiches: fiches, rapports: rapports };
}

// ============================================================
// AUDITS DES DÉCÈS MATERNELS : le service dépose, la hiérarchie consulte
// ============================================================
function audits_(a, action, p) {
  if (a.role === 'ECRAN') fail_('Accès non autorisé.');
  const portee = a.role === 'FOCAL' ? String(a.raw.Portee || '') : '';
  const coord = ['COMMUNE', 'ZONE', 'DEPARTEMENT'].indexOf(portee) !== -1;
  if (/^audit/.test(action) && estAgent_(a)) fail_('Les audits de décès ne sont pas ouverts au compte agent.');
  const depose = a.role === 'ACTEUR' || (a.role === 'FOCAL' && !coord);
  if (coord) a.terr = perimetre_(a.raw);
  const dep = a.role === 'SPSMEH' ? cleDep_(a.fs.Departement) : '';
  const fiches = lire_(SH.FICHES).filter(f => suiviSPSMEH_(f) && (dep ? cleDep_(f.Departement) === dep : filtrerFS_(a, {}, f)));
  // Fiche de référence : pièce jointe facultative, jamais imprimée avec la notification
  if (/^ref/.test(action)) return references_(a, action, p, fiches.find(f => f.ID === p.id), depose);
  feuille_(SH.AUDITS, COLS[SH.AUDITS]);
  const audits = lire_(SH.AUDITS);
  const vue = f => {
    const r = audits.find(x => x.ID === f.ID), res = resumeFiche_(f);
    return { id: f.ID, type: f.Type, patient: f.Patient, semaine: f.Semaine, annee: f.Annee, fs: (fsParId_(f.FSId) || {}).Nom || '', dateNotification: res.DateNotification || f.DateNotification,
      dateAudit: r ? String(r.DateAudit).slice(0, 10) : '', fichiers: r ? jsonSur_(r.Fichiers, []) : [] };
  };
  if (action === 'auditListe') return { ok: true, depose: depose, audits: fiches.map(vue) };
  const f = fiches.find(x => x.ID === p.id);
  if (!f) fail_('Fiche non accessible.');
  if (action === 'auditFichier') {
    const x = vue(f).fichiers.find(y => y.id === p.fichierId);
    if (!x) fail_('Fichier introuvable.');
    return { ok: true, nom: x.nom, mime: x.mime, base64: Utilities.base64Encode(DriveApp.getFileById(x.id).getBlob().getBytes()) };
  }
  if (!depose) fail_('Ce compte est en consultation seule.');
  return avecVerrou_(() => {
    const ancien = lire_(SH.AUDITS).find(x => x.ID === f.ID);
    const r = ancien || { ID: f.ID, DateAudit: '', Fichiers: '[]' };
    const liste = jsonSur_(r.Fichiers, []);
    if (!/^\d{4}-\d\d-\d\d$/.test(p.dateAudit || '')) fail_('Indiquez la date de l\u2019audit.');
    r.DateAudit = p.dateAudit;
    (p.fichiers || []).forEach(x => {
      if (!TYPES_FICHIERS[x.mime] || !x.base64 || x.base64.length > 9000000) fail_('Fichier refusé (PDF, Word, Excel ou photo, 6 Mo maximum).');
      const genre = x.genre === 'presence' ? 'presence' : 'rapport';
      const nom = txt_(x.nom, 120).replace(/[\\/:*?"<>|]/g, '_') || 'fichier';
      const fic = dossierInv_().createFile(Utilities.newBlob(Utilities.base64Decode(x.base64), x.mime, 'audit_' + f.ID + '_' + nom));
      liste.push({ id: fic.getId(), nom: nom, mime: x.mime, genre: genre });
    });
    r.Fichiers = JSON.stringify(liste);
    r.Auteur = (a.user.Prenom || '') + ' ' + (a.user.Nom || '');
    r.DateMaj = maintenant_();
    ecrireLigne_(SH.AUDITS, r, r._row);
    return { ok: true };
  });
}

function references_(a, action, p, f, depose) {
  if (!f) fail_('Fiche non accessible.');
  feuille_(SH.REFERENCES, COLS[SH.REFERENCES]);
  const lire = () => lire_(SH.REFERENCES).find(x => x.ID === f.ID);
  const fichiers = r => r ? jsonSur_(r.Fichiers, []) : [];
  if (action === 'refListe') return { ok: true, depose: depose, fichiers: fichiers(lire()) };
  if (action === 'refFichier') {
    const x = fichiers(lire())[0];
    if (!x) fail_('Fichier introuvable.');
    return { ok: true, nom: x.nom, mime: x.mime, base64: Utilities.base64Encode(DriveApp.getFileById(x.id).getBlob().getBytes()) };
  }
  if (!depose) fail_('Ce compte est en consultation seule.');
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(p.mime || '') || !p.base64 || p.base64.length > 9000000) fail_('Joignez une photo ou un PDF de 6 Mo maximum.');
  return avecVerrou_(() => {
    const r = lire() || { ID: f.ID, Fichiers: '[]' };
    const nom = txt_(p.nom, 120).replace(/[\\/:*?"<>|]/g, '_') || 'fiche_de_reference';
    const fic = dossierInv_().createFile(Utilities.newBlob(Utilities.base64Decode(p.base64), p.mime, 'reference_' + f.ID + '_' + nom));
    fichiers(r).forEach(x => { try { DriveApp.getFileById(x.id).setTrashed(true); } catch (e) { /* déjà supprimé */ } });
    r.Fichiers = JSON.stringify([{ id: fic.getId(), nom: nom, mime: p.mime }]);
    r.Auteur = (a.user.Prenom || '') + ' ' + (a.user.Nom || '');
    r.DateMaj = maintenant_();
    ecrireLigne_(SH.REFERENCES, r, r._row);
    return { ok: true };
  });
}

// ============================================================
// ANALYSE DES DONNÉES : lignes du périmètre du compte, sans noms ni contacts
// ============================================================
const ANALYSE_MASQUE = /^(nom|prenom|parent|mere|pere|tel|adresse|notif|enq|gps|signature|cachet|labo$)|phone|Tel|Nom$|Prenom/;
function analyse_(a, p) {
  if (a.role === 'ECRAN' || estAgent_(a) || estLabo_(a)) fail_('L\u2019analyse n\u2019est pas ouverte \u00e0 ce compte.');
  const d1 = Number(p.anneeDebut), d2 = Number(p.anneeFin);
  if (!d1 || !d2 || d2 < d1) fail_('P\u00e9riode invalide.');
  const dans = r => Number(r.Annee) >= d1 && Number(r.Annee) <= d2;
  const garder = (r, cles) => cles.reduce((o, k) => { o[k] = r[k]; return o; }, {});
  const base = ['Annee', 'Semaine', 'Departement', 'ZoneSanitaire', 'Commune', 'FSNom'];
  const mort = a.role === 'SPSMEH';
  if (p.source === 'structures') return structuresCouvertes_(a, p);
  if (p.source === 'rapports') {
    if (mort) fail_('Ce compte analyse uniquement les d\u00e9c\u00e8s maternels et n\u00e9onatals.');
    const service = a.role === 'ACTEUR' && a.raw.ServiceId;
    return { ok: true, lignes: lire_(SH.RAPPORTS).filter(r => dans(r) && statutRapport_(r) === 'Valid\u00e9' && (service ? r.ServiceId === service : !r.ServiceId) && filtrerFS_(a, {}, r))
      .map(r => Object.assign(garder(r, base), { Donnees: jsonSur_(r.Donnees, {}) || {} })) };
  }
  const visible = f => mort ? cleDep_(f.Departement) === cleDep_(a.fs.Departement) && suiviSPSMEH_(f) : filtrerFS_(a, {}, f);
  const svcs = {}; lire_(SH.SERVICES).forEach(s => { svcs[s.ID] = s; });
  return { ok: true, lignes: lire_(SH.FICHES).filter(f => dans(f) && visible(f)).map(f => {
    const d = jsonSur_(f.Donnees, {}) || {}, propre = {};
    Object.keys(d).forEach(k => { if (!ANALYSE_MASQUE.test(k) && (typeof d[k] !== 'object' || Array.isArray(d[k]))) propre[k] = d[k]; });
    return Object.assign(garder(f, base.concat(['FSId', 'Type', 'Maladie', 'DateNotification', 'ServiceNom', 'Statut', 'Sexe', 'AgeAns', 'Deces'])), { Donnees: propre }, svcs[f.ServiceId] && svcs[svcs[f.ServiceId].ParentId] ? { ServiceNom: svcs[svcs[f.ServiceId].ParentId].Nom, Division: svcs[f.ServiceId].Nom } : {});
  }) };
}

// Formations sanitaires couvertes par le compte, avec les semaines où leur rapport validé est parvenu :
// sert à repérer les structures silencieuses (aucun cas notifié pour une affection sur la période)
function structuresCouvertes_(a, p) {
  if (a.role === 'SPSMEH') fail_('Ce compte analyse uniquement les d\u00e9c\u00e8s maternels et n\u00e9onatals.');
  const service = a.role === 'ACTEUR' && a.raw.ServiceId ? a.raw.ServiceId : '';
  const d1 = Number(p.anneeDebut) * 100 + Number(p.semaineDebut), d2 = Number(p.anneeFin) * 100 + Number(p.semaineFin);
  const recus = {};
  lire_(SH.RAPPORTS).forEach(r => {
    const k = Number(r.Annee) * 100 + Number(r.Semaine);
    if (k < d1 || k > d2 || (r.ServiceId || '') !== service || statutRapport_(r) !== 'Valid\u00e9') return;
    (recus[r.FSId] || (recus[r.FSId] = {}))[k] = 1;
  });
  return { ok: true, structures: lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && filtrerFS_(a, {}, { FSId: f.ID, ServiceId: service, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune }))
    .map(f => ({ fsId: f.ID, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune, Nom: f.Nom, semaines: Object.keys(recus[f.ID] || {}).length, recues: Object.keys(recus[f.ID] || {}).map(Number) })) };
}

// Population cible et critères d'alerte : une ligne par zone sanitaire
function populationCibles_(a, action, p) {
  const id = cleEpi_(a.fs), trouver = () => lire_(SH.CIBLES).find(x => x.ID === id);
  if (action === 'getCibles') { const l = trouver(); const res = { ok: true, contenu: l ? jsonSur_(l.Donnees, {}) : {} };
    // le département reçoit aussi la population importée par chacune de ses zones
    if (a.raw.Portee === 'DEPARTEMENT') {
      const lignes = lire_(SH.CIBLES);
      res.zones = zonesDuDep_(a.fs.Departement).map(z => { const x = lignes.find(y => y.ID === 'EPI_' + cleZS_(a.fs.Departement, z)); return { zone: z, contenu: x ? jsonSur_(x.Donnees, {}) : {} }; });
    }
    return res;
  }
  const json = JSON.stringify(p.contenu || {});
  if (json.length > 48000) fail_('Tableau de population trop grand.');
  return avecVerrou_(() => { const l = trouver(); ecrireLigne_(SH.CIBLES, { ID: id, Donnees: json, DateModification: maintenant_() }, l ? l._row : 0); return { ok: true }; });
}

// Ce que le propriétaire du lien a coché pour l'affichage en boucle
function ecranConfig_(a) {
  const m = mesAnalyses_(a).contenu || {}, e = m.ecran || {}, analyses = {};
  (e.analyses || []).forEach(n => { if (m.analyses && m.analyses[n]) analyses[n] = m.analyses[n]; });
  return { ok: true, masques: e.masques || [], analyses: analyses, champs: e.champs || [] };
}
// Par le lien d'écran : seulement les données utiles aux analyses cochées
function analyseEcran_(a, p) {
  const c = ecranConfig_(a);
  if (!Object.keys(c.analyses).length || ['fiches', 'rapports'].indexOf(p.source) === -1) fail_('Aucune analyse choisie pour l\u2019écran.');
  const res = analyse_(a, p);
  if (p.source === 'fiches') res.lignes.forEach(l => {
    const d = {};
    c.champs.forEach(k => { if (l.Donnees[k] !== undefined) d[k] = l.Donnees[k]; });
    l.Donnees = d;
  });
  return res;
}

function mesAnalyses_(a) {
  const l = lire_(SH.ANALYSES).find(x => x.ID === a.raw.ID);
  return { ok: true, contenu: l ? jsonSur_(l.Donnees, null) : null };
}
function saveAnalyses_(a, p) {
  const json = JSON.stringify(p.contenu || {});
  if (json.length > 45000) fail_('Trop d\u2019analyses enregistrées : supprimez-en quelques-unes.');
  return avecVerrou_(() => {
    const l = lire_(SH.ANALYSES).find(x => x.ID === a.raw.ID);
    ecrireLigne_(SH.ANALYSES, { ID: a.raw.ID, Donnees: json, DateModification: maintenant_() }, l ? l._row : 0);
    return { ok: true };
  });
}

// Diagnostic, à exécuter depuis l'éditeur : dans quel classeur se trouvent les fiches (lecture seule)
function ouSontLesFiches() {
  const fichiers = [''].concat(Object.values(listeFichiers_()));
  fichiers.forEach(id => {
    const classeur = id ? ouvrir_(id) : classeur_();
    const fiches = lireDans_(SH.FICHES, id);
    Logger.log(classeur.getName() + ' : ' + fiches.length + ' fiche(s) - ' + classeur.getUrl());
    fiches.slice(-3).forEach(f => Logger.log('    ' + f.DateSaisie + ' | ' + f.Type + ' | ' + f.FSNom + ' | ' + f.CreePar));
  });
}

// ============================================================
// EFFACER LES DONNÉES DE TEST avant le démarrage réel (à exécuter depuis l'éditeur).
// Gardés : comptes, formations sanitaires, services, divisions, zones, cibles, références.
// Mettez 'OUI' ci-dessous, exécutez, puis remettez 'NON'.
// ============================================================
const CONFIRMER_EFFACEMENT = 'NON';
function effacerDonneesDeTest() {
  if (CONFIRMER_EFFACEMENT !== 'OUI') throw new Error('Rien n’a été effacé. Mettez CONFIRMER_EFFACEMENT = \'OUI\', enregistrez, puis relancez.');
  const aVider = [SH.FICHES, SH.RAPPORTS, SH.AGREGATS, SH.INVESTIGATIONS, SH.TRANSMISSIONS, SH.RAPPORTS_ZONES, SH.AUDITS].concat(TYPES_FICHES.map(t => 'F_' + t));
  const ids = [SPREADSHEET_ID].concat(Object.values(listeFichiers_()));
  const jour = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH-mm');
  avecVerrou_(() => {
    // Toutes les sauvegardes d'abord : si l'une échoue, rien n'est effacé
    ids.forEach(id => {
      const f = DriveApp.getFileById(id);
      Logger.log('Sauvegarde : ' + f.makeCopy('SAUVEGARDE ' + jour + ' - ' + f.getName()).getUrl());
    });
    ids.forEach(id => {
      const classeur = ouvrir_(id);
      aVider.forEach(nom => {
        const sh = classeur.getSheetByName(nom);
        if (!sh || sh.getLastRow() < 2) return;
        Logger.log(classeur.getName() + ' / ' + nom + ' : ' + (sh.getLastRow() - 1) + ' ligne(s) effacée(s)');
        sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
      });
    });
  });
}

// ===== SPOTREP : notificateur, commune/chef de service, laboratoire, zone ; département après validation =====
function spot_(a, action, p) {
  if (a.role === 'ECRAN' || a.role === 'SPSMEH') fail_('Accès non autorisé.');
  const portee = a.role === 'FOCAL' ? String(a.raw.Portee || '') : '';
  const coord = ['COMMUNE', 'ZONE', 'DEPARTEMENT'].indexOf(portee) !== -1;
  if (coord) a.terr = perimetre_(a.raw);
  const labo = a.role === 'ACTEUR' && /labo/i.test(String((lire_(SH.SERVICES).find(s => s.ID === a.raw.ServiceId) || {}).Nom || ''));
  const types = ['fhv', 'mpox', 'rage', 'tetanos_neonatal'];
  const fiches = lire_(SH.FICHES).filter(f => types.indexOf(f.Type) !== -1 && (labo ? cleDep_(f.Departement) === cleDep_(a.fs.Departement) : filtrerFS_(a, {}, f)))
    .filter(f => f.Type !== 'rage' || String(f.Donnees).indexOf('Cas de rage humaine') !== -1);
  return avecVerrou_(function () {
    const ss = classeur_();
    const sh = ss.getSheetByName('SpotReps') || ss.insertSheet('SpotReps');
    if (!sh.getLastRow()) sh.appendRow(['ID', 'Etat']);
    const lignes = sh.getDataRange().getValues();
    const etat = id => { const l = lignes.find(x => x[0] === id); return l ? JSON.parse(l[1]) : { v: {}, visa: '', valide: null }; };
    const groupe = f => { const z = fsParId_(f.FSId) || {}; return [f.Type, f.Annee, cleZone_(z.Departement, z.ZoneSanitaire)].join('|'); };
    const humains = lire_(SH.FICHES).filter(f => types.indexOf(f.Type) !== -1 && (f.Type !== 'rage' || String(f.Donnees).indexOf('Cas de rage humaine') !== -1));
    const ecrire = (id, e) => {
      const n = lignes.findIndex(x => x[0] === id);
      if (n < 0) { sh.appendRow([id, JSON.stringify(e)]); lignes.push([id, JSON.stringify(e)]); }
      else { sh.getRange(n + 1, 2).setValue(JSON.stringify(e)); lignes[n][1] = JSON.stringify(e); }
    };
    const numero = f => {
      if (!etat(f.ID).num) {
        const g = humains.filter(x => groupe(x) === groupe(f)).sort((a, b) => new Date(a.DateSaisie) - new Date(b.DateSaisie));
        let max = Math.max.apply(null, [0].concat(g.map(x => etat(x.ID).num || 0)));
        g.forEach(x => { const e = etat(x.ID); if (!e.num) { e.num = ++max; ecrire(x.ID, e); } });
      }
      return etat(f.ID).num;
    };
    if (action === 'spotRegistre') {
      if (portee !== 'ZONE' && portee !== 'DEPARTEMENT') fail_('Registre réservé à la zone et au département.');
      const z = fsParId_(a.raw.FSId);
      const ici = (dep, zs) => cleDep_(dep) === cleDep_(z.Departement) && (portee === 'DEPARTEMENT' || cleZone_(dep, zs) === cleZone_(z.Departement, z.ZoneSanitaire));
      const reg = [];
      lignes.slice(1).forEach(l => (JSON.parse(l[1]).envois || []).forEach(x => {
        if (ici(x.dep, x.zs)) reg.push({ le: x.le, type: 'SPOTREP', fichier: x.titre, zone: x.zs, par: x.par, lien: '#/spotrep/' + l[0] });
      }));
      lire_(SH.INVESTIGATIONS).filter(r => r.DateTransmission && ici(r.Departement, r.ZoneSanitaire)).forEach(r => reg.push({
        le: r.DateTransmission, type: 'Rapport d’investigation', fichier: r.Titre, zone: r.ZoneSanitaire, par: r.TransmisPar, lien: '#/investigation/' + r.ID }));
      return { ok: true, registre: reg.sort((x, y) => String(y.le).localeCompare(String(x.le))) };
    }
    if (action === 'spotListe') return { ok: true, liste: fiches.filter(f => portee !== 'DEPARTEMENT' || etat(f.ID).valide).map(f => {
      const num = numero(f), e = etat(f.ID);
      return { num: num, id: f.ID, type: f.Type, patient: f.Patient, semaine: f.Semaine, fs: (fsParId_(f.FSId) || {}).Nom || '',
        statut: (e.corr ? 'Corrections demandées' : e.valide ? (e.modifie ? 'Modifié, à revalider' : 'Validé') : e.visa ? 'À valider par la zone' : 'En cours') + (e.maj && portee !== 'DEPARTEMENT' ? ' · ' + e.maj : '') };
    }) };
    const f = fiches.find(x => x.ID === p.id);
    if (!f) fail_('Fiche non accessible.');
    numero(f);
    const e = etat(f.ID), centre = fsParId_(f.FSId) || {};
    const hopital = /h[oô]pital|CHD|CHU|HZ/i.test(String(centre.Type || ''));
    const roles = [];
    if (labo) roles.push('L');
    else if (portee === 'ZONE') roles.push('Z');
    else if (portee === 'COMMUNE') roles.push('C');
    else if (portee !== 'DEPARTEMENT') { roles.push('N'); if (hopital && !estAgent_(a)) roles.push('C'); }
    const visa = roles.indexOf('C') !== -1;
    if (action === 'spotSave') {
      let change = false;
      Object.keys(p.v || {}).forEach(k => {
        // la clé commence par les rôles autorisés, ex. « Z_riposte » ou « NC_clinique »
        const droit = k.split('_')[0];
        // en périphérie, la commune peut corriger la saisie du centre
        if (roles.indexOf('Z') === -1 && !roles.some(r => droit.indexOf(r) !== -1 || (r === 'C' && !hopital && droit === 'N'))) return;
        const val = String(p.v[k]).slice(0, 4000);
        if ((e.v[k] || '') !== val) { e.v[k] = val; change = true; }
      });
      if (change) { e.modifie = !!e.valide; if (!visa && portee !== 'ZONE' && !labo) e.visa = ''; }
      const nom = a.raw.Prenom + ' ' + a.raw.Nom;
      if (change) { e.maj = nom + ', ' + maintenant_(); if (portee !== 'ZONE') e.corr = false; }
      const texte = String(p.commentaire || '').trim().slice(0, 1000);
      if (p.corriger && (portee !== 'ZONE' || !texte)) fail_('La zone doit écrire la correction demandée.');
      if (texte) e.com = (e.com || []).concat({ par: nom, le: maintenant_(), texte: texte }).slice(-30);
      if (p.corriger) { e.corr = true; e.visa = ''; }
      if (p.numero !== undefined) {
        const num = Number(p.numero);
        if (portee !== 'ZONE') fail_('Seule la zone sanitaire définit le numéro.');
        if (!(num >= 1) || num % 1) fail_('Le numéro doit être un entier à partir de 1.');
        if (humains.some(x => x.ID !== f.ID && groupe(x) === groupe(f) && etat(x.ID).num === num)) fail_('Le numéro ' + num + ' est déjà pris par un autre cas.');
        e.num = num;
      }
      if (p.viser) { if (!visa) fail_('Visa réservé à la commune ou au chef de service.'); e.visa = nom; e.visaId = a.raw.ID; }
      if (p.valider) {
        if (portee !== 'ZONE') fail_('Seule la zone sanitaire valide.');
        if (!e.visa) fail_('Le visa de la commune ou du chef de service manque.');
        const vide = (p.requis || []).filter(k => !e.v[k]);
        if (vide.length) fail_(vide.length + ' rubrique(s) vide(s) : saisir « Inconnu » ou « Non applicable ».');
        e.valide = { id: a.raw.ID, visaId: e.visaId, par: nom, le: new Date().toISOString().slice(0, 10), visa: e.visa, v: Object.assign({}, e.v) };
        e.modifie = false; e.corr = false;
        e.envois = (e.envois || []).concat({ le: maintenant_(), par: nom, dep: centre.Departement, zs: centre.ZoneSanitaire,
          titre: 'SpotRep ' + f.Type + ' – ' + (f.Patient || f.ID) + ' (version ' + ((e.envois || []).length + 1) + ')' });
      }
      ecrire(f.ID, e);
    }
    const dep = portee === 'DEPARTEMENT';
    if (dep && !e.valide) fail_('Document pas encore validé par la zone.');
    const comptes = lire_(SH.USERS);
    const marque = id => { const u = comptes.find(x => x.ID === id); return u ? { s: u.Signature || '', c: estAgentSimple_(u) ? '' : u.Cachet || (fsParId_(u.FSId) || {}).Cachet || '' } : {}; };
    const marques = { auteur: marque(f.CreeParId), visa: e.visa || dep ? marque(dep ? e.valide.visaId : e.visaId) : {}, valide: e.valide && !e.modifie || dep ? marque(e.valide.id) : {} };
    return { ok: true, numero: e.num, marques: marques, type: f.Type, patient: f.Patient, semaine: f.Semaine, fs: centre.Nom || '', notif: f.DateNotification,
      auteur: f.CreePar, epid: f.NumEpid ? formatEpid_(f.NumEpid, codeEpid_(f)) : '', fiche: jsonSur_(f.Donnees, {}) || {}, v: dep ? e.valide.v : e.v, visa: dep ? e.valide.visa : e.visa, valide: e.valide, roles: roles,
      peutViser: visa, peutValider: portee === 'ZONE', com: dep ? [] : e.com || [] };
  });
}

// À exécuter depuis l'éditeur Apps Script : montre pourquoi les deux dernières fiches sont, ou non, reconnues comme doublons
function diagnosticDoublons() {
  DEP_VU = ''; ANNEES_VUES = null; MEMO = null;
  const l = lire_(SH.FICHES).sort((a, b) => String(a.DateSaisie).localeCompare(String(b.DateSaisie))).slice(-2);
  l.forEach(f => Logger.log([f.ID, f.Type, f.Maladie, f.Patient, f.Sexe, f.AgeAns, f.DateNotification, f.DateNotification instanceof Date ? '(date convertie par Sheets)' : '(texte)', f.CreePar, f.Donnees && (jsonSur_(f.Donnees, {}) || {}).doublonEcarte || ''].join(' | ')));
  if (l.length < 2) return;
  const b = l[1];
  const trouves = chercherDoublons_({ Type: b.Type, Maladie: b.Maladie, Patient: b.Patient, Sexe: b.Sexe, AgeAns: b.AgeAns, Annee: Number(b.Annee),
    DateNotification: b.DateNotification instanceof Date ? Utilities.formatDate(b.DateNotification, FUSEAU, 'yyyy-MM-dd') : String(b.DateNotification).slice(0, 10),
    nomMere: (jsonSur_(b.Donnees, {}) || {}).nomMere }, [b.ID]);
  Logger.log(trouves.some(d => d.id === l[0].ID) ? 'Résultat : DOUBLON reconnu.' : 'Résultat : NON reconnu comme doublon.');
}

// ===== SUIVI ANTIRABIQUE : tous les agents du centre ; les doses alimentent aussi le SpotRep =====
function fichesMorsure_(a) {
  return lire_(SH.FICHES).filter(function (f) { const terr = perimetre_(a.raw); return f.Type === 'rage' && (terr ? terr.indexOf(f.FSId) !== -1 : f.FSId === a.raw.FSId); });
}
function feuilleSpot_() {
  const ss = classeur_(), sh = ss.getSheetByName('SpotReps') || ss.insertSheet('SpotReps');
  if (!sh.getLastRow()) sh.appendRow(['ID', 'Etat']);
  return sh;
}
function suiviListe_(a) {
  const etats = {};
  feuilleSpot_().getDataRange().getValues().slice(1).forEach(function (l) { etats[l[0]] = JSON.parse(l[1]); });
  return { ok: true, zone: !!perimetre_(a.raw), cas: fichesMorsure_(a).map(function (f) {
    let d = {}; try { d = JSON.parse(f.Donnees); } catch (e) {}
    const v = (etats[f.ID] || {}).v || {};
    return { id: f.ID, fs: (fsParId_(f.FSId) || {}).Nom || '', patient: [d.nom, d.prenom || d.prenoms].filter(String).join(' ').trim(), le: String(f.DateNotification).slice(0, 15),
      doses: [0, 1, 2, 3, 4].map(function (n) { return v['NCZ_dose' + n] || ''; }) };
  }).reverse() };
}
function suiviSave_(a, p) {
  const n = Number(p.n);
  if (perimetre_(a.raw)) fail_('Les doses sont saisies par le centre de santé.');
  if ([0, 1, 2, 3, 4].indexOf(n) === -1) fail_('Dose inconnue.');
  if (!fichesMorsure_(a).some(function (f) { return f.ID === p.id; })) fail_('Ce cas n’appartient pas à votre centre.');
  return avecVerrou_(function () {
    const sh = feuilleSpot_(), lignes = sh.getDataRange().getValues(), i = lignes.findIndex(function (l) { return l[0] === p.id; });
    const e = i < 0 ? { v: {}, visa: '', valide: null } : JSON.parse(lignes[i][1]);
    if (String(e.v['NCZ_dose' + n] || '') !== String(p.avant || '')) fail_((e.v['NCZ_par' + n] || 'Un collègue') + ' a déjà modifié cette dose. Votre saisie n’a rien remplacé : rechargez la page.');
    e.v['NCZ_par' + n] = (a.user.Prenom + ' ' + a.user.Nom).trim();
    e.v['NCZ_dose' + n] = JSON.stringify([].concat(p.dose).slice(0, 5).map(function (x) { return String(x).slice(0, 200); }));
    if (i < 0) sh.appendRow([p.id, JSON.stringify(e)]); else sh.getRange(i + 1, 2).setValue(JSON.stringify(e));
    return { ok: true };
  });
}

// ===== PHOTOS DES LÉSIONS (Mpox) : 3 au plus par cas, une ligne par photo =====
function photos_(a, id) {
  const f = lire_(SH.FICHES).find(function (x) { return x.ID === id; }), terr = perimetre_(a.raw);
  if (!f || !(terr ? terr.indexOf(f.FSId) !== -1 : peutVoirFiche_(a, f))) fail_('Accès refusé à ce cas.');
  const ss = classeur_(), sh = ss.getSheetByName('SpotPhotos') || ss.insertSheet('SpotPhotos');
  if (!sh.getLastRow()) sh.appendRow(['ID', 'N', 'Photo', 'Par']);
  return sh;
}
function photoListe_(a, p) {
  const l = photos_(a, p.id).getDataRange().getValues(), res = ['', '', ''];
  l.forEach(function (x) { if (x[0] === p.id) res[x[1]] = x[2]; });
  return { ok: true, photos: res };
}
function photoSave_(a, p) {
  const n = Number(p.n), img = String(p.photo || '');
  if ([0, 1, 2].indexOf(n) === -1 || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(img) || img.length > 48000) fail_('Photo non valide ou trop lourde.');
  return avecVerrou_(function () {
    const sh = photos_(a, p.id), l = sh.getDataRange().getValues(), i = l.findIndex(function (x) { return x[0] === p.id && x[1] === n; });
    const ligne = [p.id, n, img, (a.user.Prenom + ' ' + a.user.Nom).trim()];
    if (i < 0) sh.appendRow(ligne); else fail_('Une photo existe déjà à cet emplacement.');
    return { ok: true };
  });
}
