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
const SESSION_MS = 12 * 60 * 60 * 1000;

// Compte administrateur créé automatiquement à la première installation.
// CHANGEZ le mot de passe dès la première connexion (menu « Mon compte »).
const ADMIN_INITIAL = { nom: 'Administrateur', prenom: '', telephone: '0100000000', motDePasse: 'Admin2026!' };

const SH = { USERS: 'Utilisateurs', FS: 'FormationsSanitaires', FICHES: 'Fiches', RAPPORTS: 'Rapports' };
const COLS = {
  Utilisateurs: ['ID', 'Nom', 'Prenom', 'Telephone', 'Role', 'FSId', 'Qualification', 'Actif', 'Sel', 'Hash', 'DateCreation', 'MotDePasse', 'Signature'],
  FormationsSanitaires: ['ID', 'Departement', 'ZoneSanitaire', 'Commune', 'Nom', 'Type', 'Secteur', 'Actif', 'DateCreation', 'Cachet'],
  Fiches: ['ID', 'Type', 'Maladie', 'Annee', 'Semaine', 'DateNotification', 'FSId', 'FSNom', 'Departement', 'ZoneSanitaire', 'Commune',
    'Patient', 'Sexe', 'AgeAns', 'Statut', 'Deces', 'DecesType', 'CreePar', 'DateSaisie', 'ModifiePar', 'DateModification', 'Donnees'],
  Rapports: ['ID', 'Annee', 'Semaine', 'FSId', 'FSNom', 'Departement', 'ZoneSanitaire', 'Commune', 'NbFiches', 'RienASignaler',
    'SoumisPar', 'DateSoumission', 'DateModification', 'Donnees', 'Statut', 'DateValidation', 'ValidePar', 'ValideParId']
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
function doGet() { return json_({ ok: true, message: 'API de notification — en ligne.' }); }

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Requête invalide.' }); }
  try {
    return json_(route_(req.action, req.payload || {}, req.token));
  } catch (err) {
    return json_({ ok: false, error: (err && err.message) || String(err) });
  }
}

function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function fail_(msg) { throw new Error(msg); }

const ACTIONS_PUBLIQUES = { login: login_, ping: () => ({ ok: true }) };
const ACTIONS_CONNECTE = {
  me: a => ({ ok: true, user: a.user, fs: a.fs ? publicFS_(a.fs) : null }),
  changePassword: changePassword_, getProfile: getProfile_, saveProfile: saveProfile_, saveCachet: saveCachet_,
  listFS: listFS_, listFiches: listFiches_, getFiche: getFiche_, saveFiche: saveFiche_,
  reportPrefill: reportPrefill_, saveReport: saveReport_, listReports: listReports_
};
const ACTIONS_ADMIN = {
  saveFS: saveFS_, importFS: importFS_, setFSActif: setFSActif_,
  listUsers: listUsers_, saveUser: saveUser_, setUserActif: setUserActif_, deleteUser: deleteUser_,
  deleteFiche: deleteFiche_, adminOverview: adminOverview_, synthese: synthese_, exportRapports: exportRapports_
};

function route_(action, payload, token) {
  migrer_();
  if (ACTIONS_PUBLIQUES[action]) return ACTIONS_PUBLIQUES[action](payload);
  const user = verifierToken_(token);
  const actor = { user: publicUser_(user), raw: user, fs: user.FSId ? fsParId_(user.FSId) : null };
  if (ACTIONS_CONNECTE[action]) return ACTIONS_CONNECTE[action](actor, payload);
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

function feuille_(nom, entetes) {
  const ss = classeur_();
  let sh = ss.getSheetByName(nom);
  if (!sh) {
    sh = ss.insertSheet(nom);
    const h = entetes || COLS[nom];
    sh.getRange(1, 1, sh.getMaxRows(), Math.max(sh.getMaxColumns(), h.length)).setNumberFormat('@'); // tout en texte (garde les 0 des téléphones)
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

// Ajoute aux feuilles existantes les colonnes introduites par les nouvelles versions (une seule fois, mémorisé en cache).
function migrer_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('migre_v3')) return;
  const ss = classeur_();
  Object.keys(COLS).forEach(nom => {
    const sh = ss.getSheetByName(nom);
    if (!sh) return;
    const attendu = COLS[nom];
    const actuel = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
    const manque = attendu.filter(c => actuel.indexOf(c) === -1);
    if (!manque.length) return;
    const debut = actuel.filter(String).length + 1;
    if (debut + manque.length - 1 > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), debut + manque.length - 1 - sh.getMaxColumns());
    sh.getRange(1, debut, sh.getMaxRows(), manque.length).setNumberFormat('@');
    sh.getRange(1, debut, 1, manque.length).setValues([manque]).setFontWeight('bold');
  });
  cache.put('migre_v3', '1', 21600);
}

// Lit une feuille en objets { colonne: valeur, _row: n° de ligne }.
function lire_(nom) {
  const sh = feuille_(nom);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  const h = vals[0];
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const o = { _row: i + 1 };
    for (let j = 0; j < h.length; j++) o[h[j]] = vals[i][j] === undefined ? '' : vals[i][j];
    out.push(o);
  }
  return out;
}

function ecrireLigne_(nom, obj, ligne) {
  const sh = feuille_(nom);
  const h = COLS[nom];
  const vals = h.map(c => (obj[c] === undefined || obj[c] === null) ? '' : obj[c]);
  if (ligne) sh.getRange(ligne, 1, 1, h.length).setValues([vals]);
  else sh.appendRow(vals);
}

function supprimerLigne_(nom, ligne) { feuille_(nom).deleteRow(ligne); }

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
function semaineEpi_(s) {
  const d = dateDepuisStr_(s);
  if (!d) return null;
  const jour = (d.getUTCDay() + 6) % 7; // lundi = 0
  const jeudi = new Date(d.getTime() + (3 - jour) * 86400000);
  const annee = jeudi.getUTCFullYear();
  const jan1 = new Date(Date.UTC(annee, 0, 1));
  return { annee: annee, semaine: 1 + Math.floor(((jeudi - jan1) / 86400000) / 7) };
}
function bornesSemaine_(annee, semaine) {
  const jan4 = new Date(Date.UTC(annee, 0, 4));
  const lundi1 = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86400000);
  const debut = new Date(lundi1.getTime() + (semaine - 1) * 7 * 86400000);
  return { debut: strDepuisDate_(debut), fin: strDepuisDate_(new Date(debut.getTime() + 6 * 86400000)) };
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
  if (d.length > 8 && d.indexOf('229') === 0) d = d.slice(3);
  return d;
}
function signer_(msg) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(msg, secret_())); }
function creerToken_(userId) {
  const corps = Utilities.base64EncodeWebSafe(JSON.stringify({ u: userId, e: Date.now() + SESSION_MS }));
  return corps + '.' + signer_(corps);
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
function publicUser_(u) {
  return { ID: u.ID, Nom: u.Nom, Prenom: u.Prenom, Telephone: u.Telephone, Role: u.Role, FSId: u.FSId, Qualification: u.Qualification, Signature: u.Signature || '' };
}

function installer() {
  secret_();
  CacheService.getScriptCache().remove('migre_v3');
  Object.keys(COLS).forEach(n => feuille_(n));
  migrer_();
  creerAdminSiVide_();
  TYPES_FICHES.forEach(t => feuille_('F_' + t, ['ID']));
  return 'Installation terminée. Compte administrateur : ' + ADMIN_INITIAL.telephone;
}

function creerAdminSiVide_() {
  if (lire_(SH.USERS).length) return;
  const sel = Utilities.getUuid();
  ecrireLigne_(SH.USERS, {
    ID: nouvelId_('U'), Nom: ADMIN_INITIAL.nom, Prenom: ADMIN_INITIAL.prenom, Telephone: normTel_(ADMIN_INITIAL.telephone),
    Role: 'ADMIN', FSId: '', Qualification: 'Administrateur', Actif: 'Oui', Sel: sel, Hash: hash_(sel, ADMIN_INITIAL.motDePasse), DateCreation: maintenant_(), MotDePasse: ADMIN_INITIAL.motDePasse, Signature: ''
  });
}

function login_(p) {
  creerAdminSiVide_();
  const tel = normTel_(p.telephone);
  const cache = CacheService.getScriptCache();
  const cle = 'echecs_' + tel;
  if (Number(cache.get(cle) || 0) >= 8) fail_('Trop de tentatives. Réessayez dans 10 minutes.');
  const u = lire_(SH.USERS).find(x => normTel_(x.Telephone) === tel);
  if (!u || hash_(u.Sel, String(p.motDePasse || '')) !== u.Hash) {
    cache.put(cle, String(Number(cache.get(cle) || 0) + 1), 600);
    fail_('Téléphone ou mot de passe incorrect.');
  }
  if (String(u.Actif) !== 'Oui') fail_('Ce compte est désactivé. Contactez l\u2019administrateur.');
  cache.remove(cle);
  const fs = u.FSId ? fsParId_(u.FSId) : null;
  if (u.Role === 'AGENT' && (!fs || String(fs.Actif) !== 'Oui')) fail_('Votre formation sanitaire est désactivée. Contactez l\u2019administrateur.');
  return { ok: true, token: creerToken_(u.ID), user: publicUser_(u), fs: fs ? publicFS_(fs) : null };
}

function changePassword_(a, p) {
  const u = a.raw;
  if (hash_(u.Sel, String(p.ancien || '')) !== u.Hash) fail_('Ancien mot de passe incorrect.');
  motDePasseValide_(p.nouveau);
  return avecVerrou_(() => {
    const sel = Utilities.getUuid();
    ecrireLigne_(SH.USERS, Object.assign({}, u, { Sel: sel, Hash: hash_(sel, String(p.nouveau)), MotDePasse: String(p.nouveau) }), u._row);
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
  return { ok: true, user: publicUser_(a.raw), fs: a.fs ? publicFS_(a.fs) : null };
}
function saveProfile_(a, p) {
  const nom = txt_(p.nom, 60), prenom = txt_(p.prenom, 60);
  if (!nom) fail_('Le nom est obligatoire.');
  const signature = p.signature === undefined ? a.raw.Signature : imageValide_(p.signature);
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === a.raw.ID);
    ecrireLigne_(SH.USERS, Object.assign({}, u, { Nom: nom, Prenom: prenom, Qualification: txt_(p.qualification, 80), Signature: signature }), u._row);
    return { ok: true, user: publicUser_(Object.assign({}, u, { Nom: nom, Prenom: prenom, Qualification: txt_(p.qualification, 80), Signature: signature })) };
  });
}
function saveCachet_(a, p) {
  const fsId = a.raw.Role === 'ADMIN' ? p.fsId : a.raw.FSId;
  if (!fsId) fail_('Aucune formation sanitaire rattachée à ce compte.');
  const cachet = imageValide_(p.cachet);
  return avecVerrou_(() => {
    const f = lire_(SH.FS).find(x => x.ID === fsId);
    if (!f) fail_('Formation sanitaire introuvable.');
    ecrireLigne_(SH.FS, Object.assign({}, f, { Cachet: cachet }), f._row);
    return { ok: true, fs: publicFS_(Object.assign({}, f, { Cachet: cachet })) };
  });
}

// ============================================================
// FORMATIONS SANITAIRES (paramétrage par commune)
// ============================================================
function publicFS_(f) { return { ID: f.ID, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune, Nom: f.Nom, Type: f.Type, Secteur: f.Secteur, Actif: f.Actif, Cachet: f.Cachet || '' }; }
function fsParId_(id) { return lire_(SH.FS).find(f => f.ID === id) || null; }

function listFS_(a) {
  let l = lire_(SH.FS);
  if (a.raw.Role !== 'ADMIN') l = l.filter(f => f.ID === a.raw.FSId);
  return { ok: true, fs: l.map(publicFS_) };
}

function validerFS_(p) {
  const o = { Departement: txt_(p.departement, 60), ZoneSanitaire: txt_(p.zoneSanitaire, 80), Commune: txt_(p.commune, 60), Nom: txt_(p.nom, 120), Type: txt_(p.type, 40), Secteur: txt_(p.secteur, 30) };
  if (!o.Departement || !o.Commune || !o.Nom) fail_('Département, commune et nom de la formation sanitaire sont obligatoires.');
  return o;
}
const cleFS_ = o => [o.Departement, o.Commune, o.Nom].join('|').toUpperCase();

function saveFS_(a, p) {
  const o = validerFS_(p);
  return avecVerrou_(() => {
    const tous = lire_(SH.FS);
    if (tous.some(f => f.ID !== p.id && cleFS_(f) === cleFS_(o))) fail_('Cette formation sanitaire existe déjà dans cette commune.');
    if (p.id) {
      const f = tous.find(x => x.ID === p.id);
      if (!f) fail_('Formation sanitaire introuvable.');
      ecrireLigne_(SH.FS, Object.assign({}, f, o), f._row);
      return { ok: true, id: f.ID };
    }
    const id = nouvelId_('FS');
    ecrireLigne_(SH.FS, Object.assign({ ID: id, Actif: 'Oui', DateCreation: maintenant_() }, o));
    return { ok: true, id: id };
  });
}

function importFS_(a, p) {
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
    aAjouter.forEach(v => sh.appendRow(v));
    return { ok: true, ajoutes: ajoutes, ignores: ignores, erreurs: erreurs };
  });
}

function setFSActif_(a, p) {
  return avecVerrou_(() => {
    const f = lire_(SH.FS).find(x => x.ID === p.id);
    if (!f) fail_('Formation sanitaire introuvable.');
    f.Actif = p.actif ? 'Oui' : 'Non';
    ecrireLigne_(SH.FS, f, f._row);
    return { ok: true };
  });
}

// ============================================================
// COMPTES
// ============================================================
function listUsers_() {
  const fsMap = {};
  lire_(SH.FS).forEach(f => { fsMap[f.ID] = f; });
  return { ok: true, users: lire_(SH.USERS).map(u => Object.assign(publicUser_(u), { MotDePasse: u.MotDePasse || '', Actif: u.Actif, DateCreation: u.DateCreation, FSNom: u.FSId && fsMap[u.FSId] ? fsMap[u.FSId].Nom : '', Commune: u.FSId && fsMap[u.FSId] ? fsMap[u.FSId].Commune : '' })) };
}

function saveUser_(a, p) {
  const nom = txt_(p.nom, 60), prenom = txt_(p.prenom, 60), tel = normTel_(p.telephone), role = p.role === 'ADMIN' ? 'ADMIN' : 'AGENT';
  if (!nom) fail_('Le nom est obligatoire.');
  if (tel.length < 8) fail_('Numéro de téléphone invalide (8 chiffres minimum).');
  if (role === 'AGENT' && !fsParId_(p.fsId)) fail_('Choisissez la formation sanitaire de cet agent.');
  return avecVerrou_(() => {
    const tous = lire_(SH.USERS);
    if (tous.some(u => u.ID !== p.id && normTel_(u.Telephone) === tel)) fail_('Ce numéro de téléphone est déjà utilisé par un autre compte.');
    const champs = { Nom: nom, Prenom: prenom, Telephone: tel, Role: role, FSId: role === 'AGENT' ? p.fsId : '', Qualification: txt_(p.qualification, 80) };
    if (p.id) {
      const u = tous.find(x => x.ID === p.id);
      if (!u) fail_('Compte introuvable.');
      if (u.ID === a.raw.ID && role !== 'ADMIN') fail_('Vous ne pouvez pas retirer votre propre rôle d\u2019administrateur.');
      if (p.motDePasse) { motDePasseValide_(p.motDePasse); champs.Sel = Utilities.getUuid(); champs.Hash = hash_(champs.Sel, String(p.motDePasse)); champs.MotDePasse = String(p.motDePasse); }
      ecrireLigne_(SH.USERS, Object.assign({}, u, champs), u._row);
      return { ok: true, id: u.ID };
    }
    motDePasseValide_(p.motDePasse);
    const sel = Utilities.getUuid();
    const id = nouvelId_('U');
    ecrireLigne_(SH.USERS, Object.assign({ ID: id, Actif: 'Oui', Sel: sel, Hash: hash_(sel, String(p.motDePasse)), MotDePasse: String(p.motDePasse), DateCreation: maintenant_() }, champs));
    return { ok: true, id: id };
  });
}

function setUserActif_(a, p) {
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === p.id);
    if (!u) fail_('Compte introuvable.');
    if (u.ID === a.raw.ID) fail_('Vous ne pouvez pas désactiver votre propre compte.');
    u.Actif = p.actif ? 'Oui' : 'Non';
    ecrireLigne_(SH.USERS, u, u._row);
    return { ok: true };
  });
}

function deleteUser_(a, p) {
  return avecVerrou_(() => {
    const u = lire_(SH.USERS).find(x => x.ID === p.id);
    if (!u) fail_('Compte introuvable.');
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
function ecrireFicheDetail_(type, id, data) {
  const sh = feuille_('F_' + type, ['ID']);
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

function supprimerFicheDetail_(type, id) {
  const sh = classeur_().getSheetByName('F_' + type);
  if (!sh || sh.getLastRow() < 2) return;
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (ids[i][0] === id) sh.deleteRow(i + 2);
}

function resumeFiche_(f) {
  const o = {};
  COLS.Fiches.forEach(c => { if (c !== 'Donnees') o[c] = f[c]; });
  return o;
}

function peutVoirFiche_(a, f) { return a.raw.Role === 'ADMIN' || f.FSId === a.raw.FSId; }

function saveFiche_(a, p) {
  if (TYPES_FICHES.indexOf(p.type) === -1) fail_('Type de fiche inconnu.');
  const data = p.data && typeof p.data === 'object' ? p.data : fail_('Données manquantes.');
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

  return avecVerrou_(() => {
    let existante = null, fs;
    if (p.id) {
      existante = lire_(SH.FICHES).find(f => f.ID === p.id);
      if (!existante) fail_('Fiche introuvable.');
      if (!peutVoirFiche_(a, existante)) fail_('Cette fiche appartient à une autre formation sanitaire.');
      fs = fsParId_(existante.FSId);
    } else {
      if (a.raw.Role === 'ADMIN') fail_('Les fiches sont saisies par les agents des formations sanitaires.');
      fs = a.fs;
    }
    if (!fs) fail_('Formation sanitaire introuvable pour ce compte.');
    const id = existante ? existante.ID : nouvelId_('F');
    const ligne = Object.assign({
      ID: id, Type: p.type, Annee: sem.annee, Semaine: sem.semaine, DateNotification: dn,
      FSId: fs.ID, FSNom: fs.Nom, Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, Commune: fs.Commune,
      CreePar: existante ? existante.CreePar : a.user.Prenom + ' ' + a.user.Nom, DateSaisie: existante ? existante.DateSaisie : maintenant_(),
      ModifiePar: existante ? a.user.Prenom + ' ' + a.user.Nom : '', DateModification: existante ? maintenant_() : '', Donnees: json
    }, meta);
    if (existante && existante.Type !== p.type) fail_('Le type d\u2019une fiche ne peut pas être modifié.');
    ecrireLigne_(SH.FICHES, ligne, existante ? existante._row : 0);
    ecrireFicheDetail_(p.type, id, Object.assign({ fsNom: fs.Nom, commune: fs.Commune, annee: sem.annee, semaine: sem.semaine }, data));
    // Tient à jour les rapports déjà soumis (parties automatiques)
    rafraichirRapport_(fs.ID, sem.annee, sem.semaine);
    if (existante && (Number(existante.Annee) !== sem.annee || Number(existante.Semaine) !== sem.semaine)) rafraichirRapport_(fs.ID, Number(existante.Annee), Number(existante.Semaine));
    return { ok: true, id: id, annee: sem.annee, semaine: sem.semaine };
  });
}

function deleteFiche_(a, p) {
  return avecVerrou_(() => {
    const f = lire_(SH.FICHES).find(x => x.ID === p.id);
    if (!f) fail_('Fiche introuvable.');
    supprimerLigne_(SH.FICHES, f._row);
    supprimerFicheDetail_(f.Type, f.ID);
    rafraichirRapport_(f.FSId, Number(f.Annee), Number(f.Semaine));
    return { ok: true };
  });
}

function filtrerFS_(a, p, o) {
  if (a.raw.Role !== 'ADMIN') return o.FSId === a.raw.FSId;
  if (p.fsId && o.FSId !== p.fsId) return false;
  if (p.departement && o.Departement !== p.departement) return false;
  if (p.zoneSanitaire && o.ZoneSanitaire !== p.zoneSanitaire) return false;
  if (p.commune && o.Commune !== p.commune) return false;
  return true;
}

function listFiches_(a, p) {
  const q = txt_(p.q, 60).toLowerCase();
  let l = lire_(SH.FICHES).filter(f => filtrerFS_(a, p, f));
  if (p.annee) l = l.filter(f => Number(f.Annee) === Number(p.annee));
  if (p.semaine) l = l.filter(f => Number(f.Semaine) === Number(p.semaine));
  if (p.type) l = l.filter(f => f.Type === p.type);
  if (q) l = l.filter(f => (f.Patient + ' ' + f.Maladie + ' ' + f.ID).toLowerCase().indexOf(q) !== -1);
  l.sort((x, y) => (String(y.DateNotification) + y.DateSaisie).localeCompare(String(x.DateNotification) + x.DateSaisie));
  const total = l.length;
  return { ok: true, total: total, fiches: l.slice(0, 600).map(resumeFiche_) };
}

function getFiche_(a, p) {
  const f = lire_(SH.FICHES).find(x => x.ID === p.id);
  if (!f) fail_('Fiche introuvable.');
  if (!peutVoirFiche_(a, f)) fail_('Cette fiche appartient à une autre formation sanitaire.');
  let data = {};
  try { data = JSON.parse(f.Donnees); } catch (e) {}
  return { ok: true, fiche: resumeFiche_(f), data: data };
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
    if (f.Maladie) {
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

function fichesSemaine_(fsId, annee, semaine) {
  return lire_(SH.FICHES).filter(f => f.FSId === fsId && Number(f.Annee) === annee && Number(f.Semaine) === semaine);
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
    validateur = u ? { Nom: u.Nom, Prenom: u.Prenom, Qualification: u.Qualification, Signature: u.Signature || '' } : { Nom: ex.ValidePar || ex.SoumisPar || '', Prenom: '', Qualification: '', Signature: '' };
  }
  return { statut: statutRapport_(ex), par: ex.SoumisPar, le: ex.DateSoumission, modifieLe: ex.DateModification, rienASignaler: ex.RienASignaler === 'Oui',
    dateValidation: valide ? (ex.DateValidation || ex.DateSoumission) : '', validateur: validateur };
}
function rapportId_(annee, semaine, fsId) { return annee + '-S' + semaine + '-' + fsId; }

function fsCible_(a, p) {
  if (a.raw.Role === 'ADMIN') { const f = fsParId_(p.fsId); if (!f) fail_('Choisissez une formation sanitaire.'); return f; }
  if (!a.fs) fail_('Aucune formation sanitaire rattachée à ce compte.');
  return a.fs;
}

function semaineValide_(p) {
  const annee = Number(p.annee), semaine = Number(p.semaine);
  if (!annee || !semaine || semaine < 1 || semaine > 53) fail_('Semaine épidémiologique invalide.');
  const cur = semaineEpi_(aujourdhui_());
  if (cleSemaine_(annee, semaine) > cleSemaine_(cur.annee, cur.semaine)) fail_('Impossible de saisir le rapport d\u2019une semaine qui n\u2019a pas encore commencé.');
  return { annee: annee, semaine: semaine };
}

function reportPrefill_(a, p) {
  const fs = fsCible_(a, p);
  const w = semaineValide_(p);
  const agg = agreger_(fichesSemaine_(fs.ID, w.annee, w.semaine));
  const ex = lire_(SH.RAPPORTS).find(r => r.ID === rapportId_(w.annee, w.semaine, fs.ID));
  let saisie = null;
  if (ex) { try { saisie = JSON.parse(ex.Donnees); } catch (e) {} }
  const b = bornesSemaine_(w.annee, w.semaine);
  return {
    ok: true, annee: w.annee, semaine: w.semaine, debut: b.debut, fin: b.fin, fs: publicFS_(fs),
    data: composerRapport_(agg, saisie), nbFiches: agg.nbFiches,
    soumis: infoRapport_(ex)
  };
}

function saveReport_(a, p) {
  const fs = fsCible_(a, p);
  const w = semaineValide_(p);
  const valider = p.statut === 'Validé';
  return avecVerrou_(() => {
    const agg = agreger_(fichesSemaine_(fs.ID, w.annee, w.semaine));
    const data = composerRapport_(agg, p.data);
    const id = rapportId_(w.annee, w.semaine, fs.ID);
    const ex = lire_(SH.RAPPORTS).find(r => r.ID === id);
    const nomAgent = (a.user.Prenom + ' ' + a.user.Nom).trim();
    const ligne = {
      ID: id, Annee: w.annee, Semaine: w.semaine, FSId: fs.ID, FSNom: fs.Nom, Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, Commune: fs.Commune,
      NbFiches: agg.nbFiches, RienASignaler: valider && p.rienASignaler ? 'Oui' : 'Non',
      SoumisPar: ex ? ex.SoumisPar : nomAgent, DateSoumission: ex ? ex.DateSoumission : maintenant_(),
      DateModification: ex ? maintenant_() : '', Donnees: JSON.stringify(data),
      Statut: valider ? 'Validé' : 'Brouillon',
      DateValidation: valider ? maintenant_() : '', ValidePar: valider ? nomAgent : '', ValideParId: valider ? a.raw.ID : ''
    };
    ecrireLigne_(SH.RAPPORTS, ligne, ex ? ex._row : 0);
    return { ok: true, id: id, data: data, statut: ligne.Statut, dateValidation: ligne.DateValidation };
  });
}

// Met à jour la partie automatique d'un rapport déjà soumis quand une fiche est ajoutée, modifiée ou supprimée.
function rafraichirRapport_(fsId, annee, semaine) {
  const ex = lire_(SH.RAPPORTS).find(r => r.ID === rapportId_(annee, semaine, fsId));
  if (!ex) return;
  let saisie = null;
  try { saisie = JSON.parse(ex.Donnees); } catch (e) {}
  const agg = agreger_(fichesSemaine_(fsId, annee, semaine));
  ex.NbFiches = agg.nbFiches;
  ex.Donnees = JSON.stringify(composerRapport_(agg, saisie));
  ex.DateModification = maintenant_();
  ecrireLigne_(SH.RAPPORTS, ex, ex._row);
}

function listReports_(a, p) {
  let l = lire_(SH.RAPPORTS).filter(r => filtrerFS_(a, p, r));
  if (p.annee) l = l.filter(r => Number(r.Annee) === Number(p.annee));
  l.sort((x, y) => cleSemaine_(Number(y.Annee), Number(y.Semaine)) - cleSemaine_(Number(x.Annee), Number(x.Semaine)));
  return { ok: true, rapports: l.slice(0, 800).map(r => ({ ID: r.ID, Annee: r.Annee, Semaine: r.Semaine, FSId: r.FSId, FSNom: r.FSNom, Commune: r.Commune, NbFiches: r.NbFiches, RienASignaler: r.RienASignaler, SoumisPar: r.SoumisPar, DateSoumission: r.DateSoumission, Statut: statutRapport_(r), DateValidation: statutRapport_(r) === 'Validé' ? (r.DateValidation || r.DateSoumission) : '' })) };
}

// ============================================================
// ADMINISTRATEUR : SUIVI DE LA COMPLÉTUDE, SYNTHÈSE, EXPORT
// ============================================================
function adminOverview_(a, p) {
  const w = { annee: Number(p.annee), semaine: Number(p.semaine) };
  if (!w.annee || !w.semaine) fail_('Semaine épidémiologique invalide.');
  const fiches = lire_(SH.FICHES).filter(f => Number(f.Annee) === w.annee && Number(f.Semaine) === w.semaine);
  const rapports = {};
  lire_(SH.RAPPORTS).filter(r => Number(r.Annee) === w.annee && Number(r.Semaine) === w.semaine).forEach(r => { rapports[r.FSId] = r; });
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
  return lire_(SH.RAPPORTS).filter(r => Number(r.Annee) === annee && Number(r.Semaine) >= s1 && Number(r.Semaine) <= s2 && statutRapport_(r) === 'Validé' && filtrerFS_(a, p, r));
}

function somme4_(x, y) { return [0, 1, 2, 3].map(i => (x ? x[i] : 0) + (y ? y[i] : 0)); }

function synthese_(a, p) {
  const rapports = rapportsPeriode_(a, p);
  const total = { mal: {}, dec: {}, fl: {}, pal: {} };
  rapports.forEach(r => {
    let d; try { d = JSON.parse(r.Donnees); } catch (e) { return; }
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
  const nbFS = lire_(SH.FS).filter(f => String(f.Actif) === 'Oui' && filtrerFS_(a, p, { FSId: f.ID, Departement: f.Departement, ZoneSanitaire: f.ZoneSanitaire, Commune: f.Commune })).length;
  return { ok: true, data: total, rapports: rapports.length, fsActives: nbFS };
}

// Lignes à plat (un rapport × une maladie), uniquement les maladies avec au moins un cas : prêtes pour Excel / tableau croisé.
function exportRapports_(a, p) {
  const lignes = [];
  rapportsPeriode_(a, p).forEach(r => {
    let d; try { d = JSON.parse(r.Donnees); } catch (e) { return; }
    Object.keys(d.mal || {}).forEach(k => {
      const m = d.mal[k];
      const tot = m.S.concat(m.D, m.C).reduce((s, x) => s + x, 0);
      if (!tot) return;
      lignes.push({ Annee: r.Annee, Semaine: r.Semaine, Departement: r.Departement, ZoneSanitaire: r.ZoneSanitaire, Commune: r.Commune, FS: r.FSNom, Maladie: k, S: m.S, D: m.D, C: m.C });
    });
  });
  return { ok: true, lignes: lignes };
}
