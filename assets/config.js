/**
 * CONFIGURATION — seule ligne à modifier après le déploiement du backend :
 * collez ici l'URL « Application Web » obtenue dans Google Apps Script
 * (Déployer > Nouveau déploiement > Application Web). Elle se termine par /exec.
 */
window.APP = {
  API_URL: 'https://script.google.com/macros/s/AKfycbygU0s4EDG_ftxEkEcE0w97Z55n37SnhuOtakEOgF5d1dXYOLeqFj6_x3NzHDqojHViKA/exec',
  NOM: 'Notification des cas',
  TYPES_FS: ['Centre de santé', 'CSA / Dispensaire', 'Maternité isolée', 'Hôpital de zone', 'CHD', 'CHU', 'Clinique / Polyclinique', 'Cabinet', 'Autre'],
  SECTEURS: ['Public', 'Privé', 'Confessionnel']
};
