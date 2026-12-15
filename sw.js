/* Service worker minimal : permet l'installation et charge l'interface hors connexion.
   Les appels à l'API (Google Apps Script) ne sont jamais mis en cache. */
const VERSION = 'notif-v16';
const COQUILLE = ['./', './index.html', './manifest.webmanifest', './assets/style.css', './assets/installer.js', './assets/icons/icon-192.png', './assets/icons/logo.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;   // API externe : réseau uniquement
  // Réseau d'abord (toujours la dernière version), cache en secours hors connexion
  e.respondWith(fetch(r, { cache: 'reload' }).then(rep => { const copie = rep.clone(); caches.open(VERSION).then(c => c.put(r, copie)); return rep; }).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
});
