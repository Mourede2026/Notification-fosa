// ============================================================
// REMISE À ZÉRO : efface toutes les données, garde les comptes administrateur.
// Dans l'éditeur Apps Script : choisir « NETTOYER_LES_DONNEES » puis « Exécuter ».
// Rien n'est effacé avant l'acceptation par le lien envoyé à EMAIL_ADMIN.
// ============================================================
const URL_APPLI = 'https://script.google.com/macros/s/AKfycbygU0s4EDG_ftxEkEcE0w97Z55n37SnhuOtakEOgF5d1dXYOLeqFj6_x3NzHDqojHViKA/exec';
const CLE_NETTOYAGE = 'NETTOYAGE_DEMANDE';

function NETTOYER_LES_DONNEES() {
  const jeton = Utilities.getUuid() + Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty(CLE_NETTOYAGE, JSON.stringify({ jeton: jeton, fin: Date.now() + 30 * 60000 }));
  const lien = URL_APPLI + '?nettoyage=' + jeton;
  MailApp.sendEmail({ to: EMAIL_ADMIN, name: 'Notification des cas', subject: 'Notification des cas : autoriser la remise à zéro ?',
    body: 'Une remise à zéro de TOUTES les données a été demandée (seuls les comptes administrateur seront gardés).\n\n' +
      'Pour l\u2019autoriser, ouvrez ce lien dans les 30 minutes puis confirmez :\n' + lien + '\n\n' +
      'Si vous n\u2019êtes pas à l\u2019origine de cette demande, ne faites rien.' });
  Logger.log('E-mail d\u2019autorisation envoyé à ' + EMAIL_ADMIN + '. Rien n\u2019est encore effacé.');
}

function demandeValide_(jeton) {
  const d = jsonSur_(PropertiesService.getScriptProperties().getProperty(CLE_NETTOYAGE), null);
  return !!d && !!jeton && d.jeton === jeton && Date.now() < d.fin;
}

// Ouvrir le lien n'efface rien (les messageries ouvrent parfois les liens seules) : il faut écrire EFFACER
function pageNettoyage_(jeton) {
  if (!demandeValide_(jeton)) return HtmlService.createHtmlOutput('<p>Lien expiré ou déjà utilisé.</p>');
  return HtmlService.createHtmlOutput(
    '<meta name="viewport" content="width=device-width"><div style="font-family:sans-serif;max-width:480px;margin:auto">' +
    '<h2>Remise à zéro des données</h2><p>Toutes les données seront effacées. Seuls les comptes administrateur resteront. Une copie de sauvegarde est faite avant.</p>' +
    '<p>Écrivez <b>EFFACER</b> pour accepter :</p><input id="m" autocomplete="off"> <button id="b">J\u2019accepte</button><p id="r" role="status"></p></div>' +
    '<script>var b=document.getElementById("b"),r=document.getElementById("r");b.onclick=function(){' +
    'if(document.getElementById("m").value.trim()!=="EFFACER"){r.textContent="Écrivez EFFACER en majuscules.";return}' +
    'b.disabled=true;r.textContent="Nettoyage en cours, patientez…";google.script.run.withSuccessHandler(function(t){r.textContent=t})' +
    '.withFailureHandler(function(e){r.textContent=e.message}).confirmerNettoyage(' + JSON.stringify(String(jeton)) + ')}</script>');
}

function confirmerNettoyage(jeton) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    if (!demandeValide_(jeton)) throw new Error('Lien expiré ou déjà utilisé. Relancez la demande.');
    const props = PropertiesService.getScriptProperties();
    props.deleteProperty(CLE_NETTOYAGE);   // une seule utilisation
    const principal = classeur_();
    const util = principal.getSheetByName(SH.USERS).getDataRange().getValues();
    const role = util[0].indexOf('Role');
    const admins = util.slice(1).filter(function (l) { return String(l[role]) === 'ADMIN'; });
    if (role === -1 || !admins.length) throw new Error('Aucun compte administrateur trouvé : rien n\u2019a été effacé.');

    // 1. Sauvegarde : si elle échoue, on s'arrête avant d'effacer
    const annuels = listeFichiers_();
    const dossier = DriveApp.createFolder('Notification - Sauvegarde avant remise à zéro ' + Utilities.formatDate(new Date(), 'Africa/Porto-Novo', 'yyyy-MM-dd HH-mm'));
    [SPREADSHEET_ID].concat(Object.keys(annuels).map(function (k) { return annuels[k]; }))
      .forEach(function (id) { const f = DriveApp.getFileById(id); f.makeCopy(f.getName() + ' (sauvegarde)', dossier); });
    const reglages = props.getProperties();
    delete reglages.SECRET;
    dossier.createFile('reglages.json', JSON.stringify(reglages));

    // 2. Feuilles du classeur principal : les titres restent
    Object.keys(COLS).forEach(function (nom) {
      const sh = principal.getSheetByName(nom);
      if (!sh || sh.getLastRow() < 2) return;
      sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
      if (nom === SH.USERS) sh.getRange(2, 1, admins.length, admins[0].length).setValues(admins);
    });

    // 3. Fichiers annuels, pièces jointes et photos : mis à la corbeille
    const corbeille = function (f) { try { f().setTrashed(true); } catch (e) { /* déjà supprimé */ } };
    Object.keys(annuels).forEach(function (k) { corbeille(function () { return DriveApp.getFileById(annuels[k]); }); });
    listePhotos_().forEach(function (p) { corbeille(function () { return DriveApp.getFileById(p.id); }); });
    if (reglages.DOSSIER_INV) corbeille(function () { return DriveApp.getFolderById(reglages.DOSSIER_INV); });
    Object.keys(reglages).forEach(function (k) {
      if (['fichiersAnnuels', 'PHOTOS', 'DOSSIER_INV', 'ZONES_RENOMMEES'].indexOf(k) !== -1 || k.indexOf('EPI_') === 0) props.deleteProperty(k);
    });
    return 'Terminé. Seuls les ' + admins.length + ' compte(s) administrateur sont gardés. La sauvegarde est dans votre Google Drive, dossier « ' + dossier.getName() + ' ».';
  } finally { verrou.releaseLock(); }
}
