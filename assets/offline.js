/* Notification hors connexion : les fiches saisies sans réseau sont gardées sur l'appareil (IndexedDB),
   puis envoyées automatiquement au serveur dès que la connexion revient. Chaque fiche porte un identifiant
   créé sur l'appareil : si l'envoi est répété (réponse perdue), le serveur ne crée jamais de doublon. */
const Offline = (function () {
  'use strict';
  const { h } = U;
  const BD = 'notif_offline', STORE = 'fiches', CLE_SECOURS = 'notif_offline_secours';
  let dbp = null, enCours = false, minuterie = null;

  // ---------------------------------------------------------------- Stockage (IndexedDB, localStorage en secours)
  function ouvrir() {
    if (dbp) return dbp;
    dbp = new Promise((ok, ko) => {
      if (!window.indexedDB) return ko(new Error('IndexedDB indisponible'));
      let r; try { r = indexedDB.open(BD, 1); } catch (e) { return ko(e); }
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'cid' }); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
      r.onblocked = () => ko(new Error('IndexedDB bloquée'));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  const secours = {
    lire() { try { return JSON.parse(localStorage.getItem(CLE_SECOURS)) || []; } catch (e) { return []; } },
    ecrire(l) { localStorage.setItem(CLE_SECOURS, JSON.stringify(l)); }
  };
  async function op(mode, fn) {
    const db = await ouvrir();
    return new Promise((ok, ko) => {
      const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE));
      t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = t.onabort = () => ko(t.error);
    });
  }
  async function tous() {
    let l;
    try { l = await op('readonly', s => s.getAll()); } catch (e) { l = []; }
    const autres = secours.lire(), ids = {};
    l.forEach(x => { ids[x.cid] = 1; });
    return l.concat(autres.filter(x => !ids[x.cid]));
  }
  async function mettre(item) {
    try { await op('readwrite', s => s.put(item)); return; } catch (e) { /* repli ci-dessous */ }
    const l = secours.lire().filter(x => x.cid !== item.cid); l.push(item); secours.ecrire(l);
  }
  async function retirer(cid) {
    try { await op('readwrite', s => s.delete(cid)); } catch (e) { /* ignoré */ }
    try { const l = secours.lire(); if (l.some(x => x.cid === cid)) secours.ecrire(l.filter(x => x.cid !== cid)); } catch (e) { /* ignoré */ }
  }

  // ---------------------------------------------------------------- Identité de l'appareil / de la personne
  const utilisateur = () => { const s = U.Session.get(); return s && s.user ? String(s.user.ID || s.user.Telephone || '') : ''; };
  function nouvelId() {
    const o = new Uint8Array(4); crypto.getRandomValues(o);
    return 'F-' + Array.from(o, x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  // Heure du Bénin (UTC+1), au même format que le serveur
  const maintenant = () => new Date(Date.now() + 36e5).toISOString().slice(0, 19).replace('T', ' ');
  const enLigne = () => navigator.onLine !== false;

  async function mesFiches() { const u = utilisateur(); return (await tous()).filter(x => x.userId === u).sort((a, b) => (a.cree || 0) - (b.cree || 0)); }
  async function obtenir(cid) { return (await mesFiches()).find(x => x.cid === cid) || null; }
  async function ajouter(item) { await mettre(item); changement(); }
  async function supprimer(cid) { await retirer(cid); changement(); }
  async function oublier(ids) {
    const l = (await tous()).filter(x => ids.indexOf(x.cid) !== -1);
    for (const x of l) await retirer(x.cid);
    if (l.length) changement();
    return l.length;
  }
  async function nombre() { return (await mesFiches()).length; }

  // ---------------------------------------------------------------- Synchronisation
  // Envoie les fiches en attente, une par une, dans l'ordre de saisie. S'arrête à la première coupure de réseau.
  async function synchroniser(manuel) {
    if (enCours || !U.Session.get()) return { envoyees: 0, restantes: await nombre() };
    if (!enLigne()) { if (manuel) U.toast('Pas de connexion : les fiches restent sur l’appareil.', true); return { envoyees: 0, restantes: await nombre() }; }
    enCours = true; changement();
    let envoyees = 0, erreurs = 0, coupure = false, expire = false;
    try {
      for (const it of await mesFiches()) {
        if (it.doublon) continue;   // en attente de la décision de la personne
        try {
          const r = await U.envoyer('saveFiche', { _div: it.div || '', controleDoublon: true, confirme: it.confirme, deces: it.deces, decesExistant: it.decesExistant, clientId: it.cid, type: it.type, data: it.data, meta: it.meta, saisieLe: it.saisieLe, origine: it.origine, cible: it.cible ? { fsId: it.cible.fsId, serviceId: it.cible.serviceId } : undefined });
          if (r.doublons) { it.doublon = true; it.erreur = 'Déjà enregistré par ' + r.doublons[0].par + ' : fiche non envoyée. Ouvrez-la puis « Enregistrer ».'; await mettre(it); erreurs++; continue; }
          await retirer(it.cid); envoyees++;
        } catch (e) {
          if (e.reseau) { coupure = true; break; }
          if (e.session) { expire = true; break; }
          it.erreur = e.message; await mettre(it); erreurs++;   // refus du serveur : la fiche reste, avec la raison
        }
      }
    } finally { enCours = false; }
    const restantes = await nombre();
    changement();
    if (envoyees) { window.dispatchEvent(new Event('donnees-maj')); }
    if (manuel || erreurs || expire) {
      if (erreurs) U.toast(erreurs + ' fiche(s) refusée(s) par le serveur : ouvrez-les pour corriger.', true);
      else if (coupure) U.toast('Connexion instable : nouvelle tentative automatique.', true);
      else if (!envoyees && !restantes) U.toast('Rien à envoyer.');
    }
    if (restantes && !erreurs) planifier();
    return { envoyees, restantes, erreurs, coupure, expire };
  }
  function planifier() { clearTimeout(minuterie); minuterie = setTimeout(() => synchroniser(false), 30000); }

  // ---------------------------------------------------------------- Bandeau d'état (hors ligne / en attente)
  function changement() { window.dispatchEvent(new Event('offline-etat')); }
  // Aucun message sur l'état du réseau : l'envoi se fait en arrière-plan.
  function bandeau() { return h('div', { hidden: true }); }

  // Tableau des fiches en attente (accueil, « Mes notifications »)
  async function carteAttente(nomType) {
    const l = await mesFiches(); if (!l.length) return null;
    const lib = it => (it.meta && (it.meta.maladie || (it.meta.deces ? 'Décès' : ''))) || '—';
    return h('div.carte.attente', h('div.carte-tete', h('h2', 'Fiches récemment enregistrées (' + l.length + ')')),
      h('div.defil', h('table.liste', h('thead', h('tr', ['Date', 'Fiche', 'Maladie / événement', 'Patient', 'État', ''].map(t => h('th', t)))),
        h('tbody', l.map(it => h('tr', h('td', U.fmtDate(it.data && it.data.dateNotification)), h('td', nomType(it.type)), h('td', lib(it)), h('td', (it.meta && it.meta.nom) || '—'),
          h('td', it.erreur ? h('span.badge.rouge', { title: it.erreur }, it.doublon ? 'Doublon ?' : 'Refusée') : h('span.badge', 'Enregistrée'), it.erreur ? h('div.petit.muet', it.erreur) : null),
          h('td.droite', h('a.btn.sec.petit', { href: '#/fiche/local/' + it.cid }, 'Ouvrir'), ' ',
            h('button.btn.danger.petit', { type: 'button', onclick: async () => { if (await U.confirmer('Supprimer cette fiche ? Elle sera définitivement perdue.', 'Supprimer', true)) { await supprimer(it.cid); window.dispatchEvent(new Event('donnees-maj')); } } }, 'Supprimer'))))))));
  }

  // ---------------------------------------------------------------- Démarrage
  function demarrer() {
    if (demarrer.fait) { synchroniser(false); return; }
    demarrer.fait = true;
    window.addEventListener('online', () => setTimeout(() => synchroniser(false), 1500));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) synchroniser(false); });
    setInterval(() => { if (!document.hidden) nombre().then(n => { if (n) synchroniser(false); }); }, 60000);
    synchroniser(false);
  }

  return { nouvelId, maintenant, enLigne, utilisateur, ajouter, obtenir, supprimer, oublier, mesFiches, nombre, synchroniser, bandeau, carteAttente, demarrer };
})();
