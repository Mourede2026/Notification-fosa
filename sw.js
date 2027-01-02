/* Service worker minimal : permet l'installation et charge l'interface hors connexion.
   Les appels à l'API (Google Apps Script) ne sont jamais mis en cache. */
const VERSION = 'notif-v268';
const COQUILLE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/apple-touch-icon.png',
  './assets/style.css?v=238',
  './assets/installer.js?v=130',
  './assets/config.js?v=185',
  './assets/geo.js?v=130',
  './assets/api.js?v=256',
  './assets/schemas.js?v=219',
  './assets/form-engine.js?v=167',
  './assets/canevas.js?v=130',
  './assets/rapport.js?v=219',
  './assets/cim-data.js?v=130',
  './assets/cim.js?v=130',
  './assets/layouts.js?v=185',
  './assets/fiche-papier.js?v=219',
  './assets/impression.js?v=165',
  './assets/labo.js?v=239',
  './assets/bord.js?v=200',
  './assets/ecran.js?v=175',
  './assets/inv-textes.js?v=173',
  './assets/inv-canevas.js?v=173',
  './assets/investigation.js?v=200',
  './assets/admin.js?v=256',
  './assets/controle.js?v=164',
  './assets/offline.js?v=256',
  './assets/spsmeh.js?v=200',
  './assets/export.js?v=200',
  './assets/audit.js?v=212',
  './assets/spotrep-word.js?v=268', './assets/spotrep/rage.docx',
  './assets/spotrep.js?v=268',
  './assets/antirabique.js?v=259',
  './assets/spotrep-canevas.js?v=248',
  './assets/analyse.js?v=200',
  './assets/cibles.js?v=200',
  './assets/app.js?v=259',
  './assets/adapter.js?v=238',
  './assets/icons/icon-192.png',
  './assets/icons/logo.png',
  './assets/icons/favicon-32.png',
  './assets/fonts/caveat-500.woff2',
  './assets/fonts/caveat-ext-500.woff2',
  './assets/geo/communes.geojson',
  './assets/geo/arrondissements.geojson',
  './assets/fiches/f01-1.png',
  './assets/fiches/f02-1.png',
  './assets/fiches/f03-1.png',
  './assets/fiches/f04-1.png',
  './assets/fiches/f05-1.png',
  './assets/fiches/f05-2.png',
  './assets/fiches/f06-1.png',
  './assets/fiches/f07-1.png',
  './assets/fiches/f07-2.png',
  './assets/fiches/f08-1.png',
  './assets/fiches/f09-1.png',
  './assets/fiches/f09-2.png',
  './assets/fiches/f10-1.png',
  './assets/fiches/f11-1.jpg',
  './assets/fiches/f12-1.png'
];

// Indispensables à l'ouverture : tous doivent être enregistrés, sinon l'ancienne version reste en place.
// Le reste (liste CIM, fiches papier, cartes, polices) est enregistré ensuite, sans bloquer.
const indispensable = u => u === './' || /index\.html|manifest|style\.css|logo\.png|icon-192|\.js\?/.test(u) && !/cim-data/.test(u);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => {
    const ajouter = u => c.add(new Request(u, { cache: 'no-cache' }));
    return Promise.all(COQUILLE.filter(indispensable).map(ajouter))
      .then(() => Promise.all(COQUILLE.filter(u => !indispensable(u)).map(u => ajouter(u).catch(() => {}))));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'fonds-carto').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // API externe : réseau uniquement
  // La page d'accueil vient d'abord du réseau (4 s au plus) : une nouvelle version s'applique dès l'ouverture
  if (r.mode === 'navigate') {
    e.respondWith(caches.open(VERSION).then(c => {
      const secours = () => c.match(r).then(x => x || c.match('./index.html'));
      const frais = fetch(r.url, { cache: 'no-cache' }).then(rep => { if (rep.ok) { c.put(r, rep.clone()); return rep; } return secours().then(x => x || rep); }).catch(secours);
      return Promise.race([frais, new Promise(ok => setTimeout(ok, 4000)).then(() => secours().then(x => x || frais))]);
    }));
    return;
  }
  // Affichage immédiat depuis le cache, mise à jour en arrière-plan pour l'ouverture suivante
  e.respondWith(caches.open(VERSION).then(c => c.match(r).then(connu => {
    const frais = fetch(r, { cache: 'no-cache' }).then(rep => { if (rep.ok) c.put(r, rep.clone()); return rep; });
    if (connu) { e.waitUntil(frais.catch(() => {})); return connu; }
    // La page d'accueil ne remplace qu'une page : jamais un script (l'application resterait bloquée)
    return frais.catch(() => r.mode === 'navigate' ? c.match('./index.html') : Response.error());
  })));
});
