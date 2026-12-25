/* Service worker minimal : permet l'installation et charge l'interface hors connexion.
   Les appels à l'API (Google Apps Script) ne sont jamais mis en cache. */
const VERSION = 'notif-v78';
const COQUILLE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/apple-touch-icon.png',
  './assets/style.css?v=69',
  './assets/installer.js?v=69',
  './assets/config.js?v=69',
  './assets/geo.js?v=69',
  './assets/api.js?v=69',
  './assets/schemas.js?v=69',
  './assets/form-engine.js?v=69',
  './assets/canevas.js?v=69',
  './assets/rapport.js?v=69',
  './assets/cim-data.js?v=69',
  './assets/cim.js?v=69',
  './assets/layouts.js?v=69',
  './assets/fiche-papier.js?v=69',
  './assets/impression.js?v=69',
  './assets/labo.js?v=69',
  './assets/bord.js?v=69',
  './assets/ecran.js?v=69',
  './assets/inv-textes.js?v=69',
  './assets/inv-canevas.js?v=69',
  './assets/investigation.js?v=69',
  './assets/admin.js?v=69',
  './assets/offline.js?v=69',
  './assets/app.js?v=69',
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

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => Promise.all(COQUILLE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // API externe : réseau uniquement
  // Affichage immédiat depuis le cache, mise à jour en arrière-plan pour l'ouverture suivante
  e.respondWith(caches.open(VERSION).then(c => c.match(r).then(connu => {
    const frais = fetch(r, { cache: 'no-cache' }).then(rep => { if (rep.ok) c.put(r, rep.clone()); return rep; });
    if (connu) { e.waitUntil(frais.catch(() => {})); return connu; }
    return frais.catch(() => c.match('./index.html'));
  })));
});
