/* Service worker minimal : permet l'installation et charge l'interface hors connexion.
   Les appels à l'API (Google Apps Script) ne sont jamais mis en cache. */
const VERSION = 'notif-v37';
const COQUILLE = ['./', './index.html', './manifest.webmanifest', './assets/style.css', './assets/installer.js', './assets/icons/icon-192.png', './assets/icons/logo.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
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
