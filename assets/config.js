/**
 * CONFIGURATION — seule ligne à modifier après le déploiement du backend :
 * collez ici l'URL « Application Web » obtenue dans Google Apps Script
 * (Déployer > Nouveau déploiement > Application Web). Elle se termine par /exec.
 */
window.APP = {
  API_URL: 'COLLER_ICI_L_URL_DU_DEPLOIEMENT_APPS_SCRIPT',
  NOM: 'Notification des cas',
  TYPES_FS: ['Centre de santé', 'CSA / Dispensaire', 'Maternité isolée', 'Hôpital de zone', 'CHD', 'CHU', 'Clinique / Polyclinique', 'Cabinet', 'Autre'],
  SECTEURS: ['Public', 'Privé', 'Confessionnel']
};
