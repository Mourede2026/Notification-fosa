/**
 * CONFIGURATION — seule ligne à modifier après le déploiement du backend :
 * collez ici l'URL « Application Web » obtenue dans Google Apps Script
 * (Déployer > Nouveau déploiement > Application Web). Elle se termine par /exec.
 */
window.APP = {
  API_URL: 'https://script.google.com/macros/s/AKfycbygU0s4EDG_ftxEkEcE0w97Z55n37SnhuOtakEOgF5d1dXYOLeqFj6_x3NzHDqojHViKA/exec',
  NOM: 'Notification des cas',
  ARRONDISSEMENTS: {
    'Abomey': ['Agbokpa', 'Dètohou', 'Djègbé', 'Hounli', 'Sèhoun', 'Vidolé', 'Zounzounmè'],
    'Agbangnizoun': ['Adahondjigon', 'Adingnigon', 'Agbangnizoun', 'Kinta', 'Kpota', 'Lissazounmè', 'Sahé', 'Siwé', 'Tanvé', 'Zoungoundo'],
    'Djidja': ['Agondji', 'Agouna', 'Dan', 'Djidja', 'Dohouimè', 'Gobaix', 'Houto', 'Monsourou', 'Mougnon', 'Oungbègamè', 'Setto', 'Zoukon']
  },
  TYPES_FS: ['CS public', 'CS privé', 'HZ', 'CHD', 'CHUD', 'CHU', 'CNHU', 'Autres'],
  SECTEURS: ['Public', 'Privé', 'Confessionnel']
};
