/* Outils communs : appel de l'API, session, dates, petit constructeur HTML. */
const U = (function () {
  'use strict';
  const CLE = 'notif_session';
  let ecran = null;   // session d'un lien d'écran : en mémoire seulement
  const Session = {
    forcer(s) { ecran = s; },
    set(token, user, fs) { localStorage.setItem(CLE, JSON.stringify({ token, user, fs })); HorsLigne.actualiser({ token, user, fs }); },
    get() { if (ecran) return ecran; try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch (e) { return null; } },
    clear() { if (ecran) return; localStorage.removeItem(CLE); vider(); }
  };

  // Division active de la personne, jointe à chaque demande (une saisie en attente garde la sienne)
  const division = () => { const s = Session.get(); return s && s.user && s.user.Divisions && s.user.Divisions.length ? s.user.ServiceId : ''; };
  const avecDivision = (action, p) => ['login', 'inscription', 'structures', 'oubli'].indexOf(action) !== -1 || (p && '_div' in p) ? p || {} : Object.assign({ _div: division() }, p);

  // Connexion sans réseau : après une connexion réussie, l'appareil garde une empreinte du mot de passe (jamais le mot de passe).
  const HorsLigne = (function () {
    const CLE_HL = 'notif_hors_ligne';
    const lire = () => { try { return JSON.parse(localStorage.getItem(CLE_HL)) || {}; } catch (e) { return {}; } };
    const ecrire = v => { try { localStorage.setItem(CLE_HL, JSON.stringify(v)); } catch (e) { /* stockage plein */ } };
    const cle = t => String(t || '').toLowerCase().replace(/[\s.\-]/g, '');
    const hex = o => Array.from(new Uint8Array(o), x => x.toString(16).padStart(2, '0')).join('');
    async function empreinte(sel, mdp) {
      const c = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveBits']);
      return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sel), iterations: 150000 }, c, 256));
    }
    async function memoriser(identifiant, mdp, session) {
      try {
        const sel = hex(crypto.getRandomValues(new Uint8Array(16))), h = await empreinte(sel, mdp), v = lire();
        Object.keys(v).filter(k => v[k].s.user.ID === session.user.ID).forEach(k => delete v[k]);
        [identifiant, session.user.Telephone].forEach(t => { if (cle(t)) v[cle(t)] = { sel, h, s: session }; });
        ecrire(v);
      } catch (e) { /* navigateur sans chiffrement : connexion en ligne seulement */ }
    }
    async function verifier(identifiant, mdp) {
      const x = lire()[cle(identifiant)];
      if (!x) return null;
      return (await empreinte(x.sel, mdp)) === x.h ? x.s : false;
    }
    function actualiser(session) { const v = lire(); let change = false; Object.keys(v).forEach(k => { if (v[k].s.user.ID === session.user.ID) { v[k].s = session; change = true; } }); if (change) ecrire(v); }
    function oublier(id) { const v = lire(); Object.keys(v).forEach(k => { if (v[k].s.user.ID === id) delete v[k]; }); ecrire(v); }
    async function changerMdp(mdp) { const s = Session.get(); if (s && s.user) await memoriser(s.user.Telephone, mdp, { token: s.token, user: s.user, fs: s.fs }); }
    return { memoriser, verifier, actualiser, oublier, changerMdp };
  })();

  // Les listes déjà vues s'affichent tout de suite, puis sont actualisées en arrière-plan
  const LISTES = ['equipeZone', 'labListe', 'listFiches', 'listReports', 'listUsers', 'listServices', 'listFS', 'adminOverview', 'getDecoupage', 'tableauBord', 'courbe', 'carte', 'synthese', 'getProfile', 'listAgregats', 'listInvestigations', 'listZones'];
  const LECTURES = LISTES.concat(['rapportConsolide', 'attenteZone', 'ecranConfig', 'getCibles', 'analyse', 'mesAnalyses', 'me', 'cibles', 'getFiche', 'getProfile', 'getAgregat', 'listAgregats', 'reportPrefill', 'tableauBord', 'courbe', 'carte', 'synthese', 'ping', 'spsmehListe', 'spsmehArchives', 'listAgents', 'structures', 'listInvestigations', 'getInvestigation', 'mesLiens']);
  const PREFIXE = 'notif_cache:';
  let generation = 0, direct = false; // direct : affichage sur écran, toujours les données du serveur
  const enDirect = () => { direct = true; };
  function vider() { generation++; try { Object.keys(localStorage).filter(k => k.indexOf(PREFIXE) === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* stockage indisponible */ } }
  // Fiches supprimées sur le serveur : retirées des listes et des fiches gardées sur l'appareil
  function oublierFiches(ids) {
    if (!ids.length) return;
    let change = false;
    try {
      Object.keys(localStorage).filter(k => k.indexOf(PREFIXE) === 0).forEach(k => {
        if (k.indexOf(':getFiche:') !== -1) { if (ids.some(id => k.indexOf('"' + id + '"') !== -1)) { localStorage.removeItem(k); change = true; } return; }
        if (k.indexOf(':listFiches:') === -1) return;
        const v = JSON.parse(localStorage.getItem(k)), l = v.fiches.filter(f => ids.indexOf(f.ID) === -1);
        if (l.length === v.fiches.length) return;
        v.total -= v.fiches.length - l.length; v.fiches = l; localStorage.setItem(k, JSON.stringify(v)); change = true;
      });
    } catch (e) { /* stockage indisponible */ }
    if (typeof Offline !== 'undefined') Offline.oublier(ids).then(n => { if (n || change) window.dispatchEvent(new Event('donnees-maj')); });
    else if (change) window.dispatchEvent(new Event('donnees-maj'));
  }
  // Après une écriture : les anciennes réponses en cours sont écartées et les fiches ouvertes en modification sont relues,
  // mais les listes restent affichables tout de suite (elles se mettent à jour en arrière-plan).
  function perimer() { generation++; try { Object.keys(localStorage).filter(k => k.indexOf(PREFIXE) === 0 && k.indexOf(':getFiche:') !== -1).forEach(k => localStorage.removeItem(k)); } catch (e) { /* stockage indisponible */ } }
  // Préchauffe : charge en arrière-plan ce que les écrans demanderont, pour qu'ils s'ouvrent instantanément
  function prechauffer(liste) { liste.forEach(([a, p]) => { try { appel(a, p).catch(() => {}); } catch (e) { /* ignoré */ } }); }
  async function appel(action, payload) {
    if (LECTURES.indexOf(action) === -1) {
      perimer();
      try {
        const r = await reseau(action, payload); File.oublier(action, payload);
        if (action === 'changePassword' || action === 'premiereConnexion') await HorsLigne.changerMdp(payload.nouveau);
        const s = (action === 'changePassword' || (action === 'spsmehCompte' && payload.nouveau)) && Session.get();
        if (s && s.user) { s.user.Provisoire = ''; Session.set(s.token, s.user, s.fs); window.dispatchEvent(new Event('compte-maj')); }
        return r;
      }
      catch (e) { if ((e.reseau || e.session) && File.accepte(action, payload)) return File.ajouter(action, avecDivision(action, payload)); throw e; }
      finally { perimer(); }
    }
    // Indispensables à la saisie : gardés par personne, même après « Quitter »
    if (action === 'cibles' || action === 'getDecoupage') {
      const u = (Session.get() || {}).user || {}, k = 'notif_ref:' + u.ID + ':' + action;
      let connu = null; try { connu = JSON.parse(localStorage.getItem(k)); } catch (e) {}
      const frais = reseau(action, payload).then(d => { try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) {} return d; });
      if (!connu) return frais;
      frais.catch(() => {});
      return connu;
    }
    if (direct || LISTES.indexOf(action) === -1) {   // réseau d'abord, dernière réponse connue en secours
      const k = cleCache(action, payload);
      try { const d = await reseau(action, payload); try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) {} return d; }
      catch (e) { const c = (e.reseau || e.session) && localStorage.getItem(k); if (c) return JSON.parse(c); throw e; }
    }
    const s = Session.get(), cle = PREFIXE + String((s && s.token) || '').slice(-24) + division() + ':' + action + ':' + JSON.stringify(payload || {});
    let connu = null; try { connu = localStorage.getItem(cle); } catch (e) {}
    const g = generation;
    const frais = reseau(action, payload).then(data => {
      const texte = JSON.stringify(data);
      if (g === generation) { try { localStorage.setItem(cle, texte); } catch (e) {} if (connu && connu !== texte) window.dispatchEvent(new Event('donnees-maj')); }
      return data;
    });
    if (!connu) return frais;
    // Refus du serveur (fiche supprimée, accès retiré) : l'ancienne réponse gardée n'a plus lieu d'être
    frais.catch(e => { if (e.reseau || e.session) return; try { localStorage.removeItem(cle); } catch (x) {} window.dispatchEvent(new Event('donnees-maj')); });
    return JSON.parse(connu);
  }
  const cleCache = (action, payload) => PREFIXE + String((Session.get() || {}).token || '').slice(-24) + division() + ':' + action + ':' + JSON.stringify(payload || {});
  // File d'attente silencieuse : écritures faites sans réseau, rejouées dans l'ordre au retour de la connexion.
  const File = (function () {
    const CLE_FILE = 'notif_file';
    const lire = () => { try { return JSON.parse(localStorage.getItem(CLE_FILE)) || []; } catch (e) { return []; } };
    const ecrire = l => localStorage.setItem(CLE_FILE, JSON.stringify(l));
    const moi = () => { const s = Session.get(); return s && s.user ? String(s.user.ID || s.user.Telephone) : ''; };
    const ident = (a, p) => [moi(), a, p.id, p.annee, p.semaine, p.type, p.fsId, p.serviceId].join('|');
    const accepte = (a, p) => ['saveReport', 'saveAgregat', 'labSave', 'labEnvoi'].indexOf(a) !== -1 || (a === 'saveFiche' && !!p.id);
    function ajouter(action, payload) {
      const l = lire(), k = ident(action, payload), i = l.findIndex(x => x.k === k), item = { k, u: moi(), action, payload };
      if (i < 0) l.push(item); else l[i] = item;
      ecrire(l);
      if (action === 'saveAgregat') {   // l'écran relu hors connexion montre ce qui vient d'être saisi
        const { statut, data, ...cle } = payload, c = cleCache('getAgregat', cle);
        try { const v = JSON.parse(localStorage.getItem(c)); if (v) localStorage.setItem(c, JSON.stringify(Object.assign(v, { statut, data }))); } catch (e) {}
      }
      return { ok: true, attente: true };
    }
    function oublier(a, p) { if (accepte(a, p || {})) { const k = ident(a, p); ecrire(lire().filter(x => x.k !== k)); } }
    let enCours = false;
    async function vider() {
      if (enCours || !Session.get()) return;
      enCours = true;
      try {
        for (const it of lire().filter(x => x.u === moi() && !x.refus)) {
          let refus = '';
          try { await reseau(it.action, it.payload, { garder: true }); }
          catch (e) { if (e.reseau || e.session) break; refus = e.message; toast('Enregistrement refusé par le serveur : ' + refus, true); }
          const l = lire(), i = l.findIndex(x => x.k === it.k);
          if (i >= 0 && JSON.stringify(l[i].payload) === JSON.stringify(it.payload)) { if (refus) l[i].refus = refus; else l.splice(i, 1); ecrire(l); }
        }
      } finally { enCours = false; }
    }
    window.addEventListener('online', vider);
    setInterval(vider, 60000); setTimeout(vider, 3000);
    const enAttente = (a, p) => { const x = lire().find(i => i.k === ident(a, p)); return x ? x.payload : null; };
    return { accepte, ajouter, oublier, enAttente };
  })();
  // Envoi d'une écriture sans jamais déconnecter l'utilisateur ni perdre ses données (utilisé par la file hors connexion).
  // Les erreurs de réseau portent e.reseau = true ; une session expirée porte e.session = true.
  async function envoyer(action, payload) { perimer(); try { return await reseau(action, payload, { garder: true }); } finally { perimer(); } }
  async function reseau(action, payload, opts) {
    const url = window.APP.API_URL;
    if (!url || url.indexOf('COLLER_ICI') === 0) throw new Error('L’adresse du serveur n’est pas configurée (assets/config.js).');
    const s = Session.get();
    const echec = (msg, drapeau) => { const e = new Error(msg); if (drapeau) e[drapeau] = true; return e; };
    // Aucune demande n'attend sans fin : 20 s pour une lecture, 60 s pour un enregistrement
    const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), LECTURES.indexOf(action) === -1 ? 60000 : 20000);
    const tropLong = () => echec('Le serveur met trop de temps à répondre. Réessayez.', 'reseau');
    let rep, data;
    try {
      try {
        rep = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload: avecDivision(action, payload), token: s && s.token }), signal: arret.signal });
      } catch (e) { throw arret.signal.aborted ? tropLong() : echec('Connexion au serveur impossible. Vérifiez votre connexion internet.', 'reseau'); }
      try { data = await rep.json(); } catch (e) { throw arret.signal.aborted ? tropLong() : echec('Réponse du serveur invalide.', 'reseau'); }
    } finally { clearTimeout(minuteur); }
    if (data && data.classeeDans) toast('Selon l’âge, le cas est classé dans la division « ' + data.classeeDans + ' ».');
    if (data && data.reglSemaines) try { localStorage.setItem('notif-semaines', JSON.stringify(data.reglSemaines)); } catch (e) {}
    if (!data || data.ok !== true) {
      const msg = (data && data.error) || 'Erreur inconnue.';
      // Seul « Se déconnecter » ferme la session (ou la désactivation du compte par l'administrateur).
      if (/Session (expirée|invalide)/.test(msg) && action !== 'login') throw echec(msg, 'session');
      if (/Compte désactivé/.test(msg) && action !== 'login' && !(opts && opts.garder)) { if (s && s.user) HorsLigne.oublier(s.user.ID); Session.clear(); location.hash = ''; location.reload(); }
      throw echec(msg);
    }
    if (data.supprimees && data.fiches) oublierFiches(data.supprimees);
    return data;
  }

  // Constructeur HTML : h('div.classe#id', { attr: valeur, onclick: fn }, enfants…)
  function h(sel, attrs, ...enfants) {
    const m = /^([a-z0-9]+)((?:[.#][\w-]+)*)$/i.exec(sel);
    const el = document.createElement(m[1]);
    (m[2].match(/[.#][\w-]+/g) || []).forEach(t => { if (t[0] === '.') el.classList.add(t.slice(1)); else el.id = t.slice(1); });
    if (attrs && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { enfants.unshift(attrs); attrs = null; }
    Object.keys(attrs || {}).forEach(k => {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'hidden' || k === 'open') el[k] = !!v;
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    (function ajoute(l) { l.forEach(c => { if (Array.isArray(c)) return ajoute(c); if (c === null || c === undefined || c === false) return; el.appendChild(c.nodeType ? c : document.createTextNode(String(c))); }); })(enfants);
    return el;
  }

  const pad = n => String(n).padStart(2, '0');
  const dateStr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => dateStr(new Date());
  function fmtDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || '');
  }
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function dateCourte(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? (+m[3]) + ' ' + MOIS[+m[2] - 1] : ''; }
  function dateLongue(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? (+m[3]) + ' ' + MOIS[+m[2] - 1] + ' ' + m[1] : ''; }

  // Semaines ISO (52 ou 53 selon l'année), même règle que le serveur
  function debutAnnee(a) {
    let regl = {}; try { regl = JSON.parse(localStorage.getItem('notif-semaines')) || {}; } catch (e) {}
    if (regl[a]) return Date.parse(regl[a]);
    const j4 = Date.UTC(a, 0, 4);
    return j4 - ((new Date(j4).getUTCDay() + 6) % 7) * 864e5;
  }
  function semaineEpi(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const d = Date.parse(s); let annee = +s.slice(0, 4) + 1;
    while (d < debutAnnee(annee)) annee--;
    return { annee, semaine: 1 + Math.floor((d - debutAnnee(annee)) / 6048e5) };
  }
  function bornes(annee, semaine) {
    const d = debutAnnee(annee) + (semaine - 1) * 6048e5, iso = t => new Date(t).toISOString().slice(0, 10);
    return { debut: iso(d), fin: iso(semaine < nbSemaines(annee) ? d + 6 * 864e5 : debutAnnee(annee + 1) - 864e5) };
  }
  function nbSemaines(a) { return Math.round((debutAnnee(a + 1) - debutAnnee(a)) / 6048e5); }
  function semainePrec(a, s) { return s > 1 ? { annee: a, semaine: s - 1 } : { annee: a - 1, semaine: nbSemaines(a - 1) }; }
  // Semaine proposée pour les rapports : le lundi, la semaine précédente (à transmettre) ; dès le mardi, la semaine en cours
  function semaineRapport() {
    const t = today(), c = semaineEpi(t);
    return new Date(t + 'T00:00:00Z').getUTCDay() === 1 ? semainePrec(c.annee, c.semaine) : c;
  }
  function semaineSuiv(a, s) { return s < nbSemaines(a) ? { annee: a, semaine: s + 1 } : { annee: a + 1, semaine: 1 }; }

  let tToast;
  function toast(msg, erreur) {
    let t = document.getElementById('toast');
    if (!t) { t = h('div.toast', { id: 'toast', role: 'status' }); document.body.appendChild(t); }
    t.textContent = msg; t.className = 'toast' + (erreur ? ' erreur' : ''); t.hidden = false;
    clearTimeout(tToast); tToast = setTimeout(() => { t.hidden = true; }, erreur ? 6000 : 3200);
  }

  function modale(titre, contenu, boutons) {
    const voile = h('div.voile', { role: 'dialog', 'aria-modal': 'true', onmousedown: e => { if (e.target === voile) fermer(); } },
      h('div.modale', h('h2', titre), contenu, boutons ? h('div.pied', boutons(() => fermer())) : null));
    function fermer() { voile.remove(); }
    document.body.appendChild(voile);
    const premier = voile.querySelector('input,select,textarea,button'); if (premier) premier.focus();
    return { fermer };
  }
  function confirmer(msg, libelle, danger) {
    return new Promise(res => {
      modale('Confirmation', h('p', msg), fermer => [
        h('button.btn.sec', { onclick: () => { fermer(); res(false); } }, 'Annuler'),
        h('button.btn' + (danger ? '.danger' : ''), { onclick: () => { fermer(); res(true); } }, libelle || 'Confirmer')]);
    });
  }

  function csv(lignes) {
    const e = v => { v = String(v === undefined || v === null ? '' : v); if (/^0\d{7,}$/.test(v)) return '="' + v + '"';
      return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '\ufeff' + lignes.map(l => l.map(e).join(';')).join('\r\n');
  }
  function telecharger(nom, texte) {
    const a = h('a', { href: URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' })), download: nom });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  // Noms de personnes : première lettre de chaque mot en majuscule, le reste tel que saisi
  const nomPropre = s => String(s || '').replace(/(^|[\s\-'’(\/])(\p{L})/gu, (m, a, l) => a + l.toLocaleUpperCase('fr'));
  const CLES_NOM = ['nom', 'prenom', 'prenoms', 'parent', 'mere', 'pere', 'nomMere', 'nomProche', 'sageFemmeNom', 'notifNom', 'enqNom', 'auditNom'];
  const sommeTab = t => (t || []).reduce((s, x) => s + (Number(x) || 0), 0);
  const mdpAlea = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(8)); r.forEach(x => { s += c[x % c.length]; }); return s; };

  // Détourage d'une photo de signature ou de cachet : le papier est estimé zone par zone (teinte bleutée, ombres, plis),
  // seule l'encre reste ; la table ou le cuir autour de la feuille est écarté. Modifie p (RGBA) et rend le cadre de l'encre.
  function isolerEncre(p, W, H) {
    const N = W * H, lum = i => .3 * p[4 * i] + .59 * p[4 * i + 1] + .11 * p[4 * i + 2];
    const cadre = () => { let x1 = W, y1 = H, x2 = -1, y2 = -1; for (let i = 0; i < N; i++) if (p[4 * i + 3] > 80) { const x = i % W, y = (i - x) / W; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; } return x2 < 0 ? null : { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 }; };
    let vides = 0; for (let i = 0; i < N; i++) if (p[4 * i + 3] < 20) vides++;
    if (vides > N * .02) return cadre(); // image déjà détourée : on ne touche pas au dessin
    const tri = []; for (let i = 0; i < N; i += 7) tri.push(lum(i)); tri.sort((a, b) => a - b);
    const clair = tri[Math.floor(tri.length * .7)];
    const bs = Math.max(12, Math.round(Math.max(W, H) / 28)), nx = Math.ceil(W / bs), ny = Math.ceil(H / bs), fond = new Array(nx * ny).fill(null);
    for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
      const px = []; let total = 0;
      for (let y = by * bs; y < Math.min(H, (by + 1) * bs); y++) for (let x = bx * bs; x < Math.min(W, (bx + 1) * bs); x++) { total++; const i = y * W + x; if (lum(i) > clair * .68) px.push(i); }
      if (px.length < total * .15) continue; // pas du papier
      fond[by * nx + bx] = [0, 1, 2].map(k => { const v = px.map(i => p[4 * i + k]).sort((a, b) => a - b); return Math.max(1, v[Math.floor(v.length * .8)]); });
    }
    const connus = fond.filter(Boolean); if (!connus.length) return null;
    const table = new Uint8Array(nx * ny), voir = [];
    const marquer = (u, v) => { const j = v * nx + u; if (u >= 0 && v >= 0 && u < nx && v < ny && !fond[j] && !table[j]) { table[j] = 1; voir.push(j); } };
    for (let u = 0; u < nx; u++) { marquer(u, 0); marquer(u, ny - 1); }
    for (let v = 0; v < ny; v++) { marquer(0, v); marquer(nx - 1, v); }
    while (voir.length) { const j = voir.pop(), u = j % nx, v = (j - u) / nx; marquer(u - 1, v); marquer(u + 1, v); marquer(u, v - 1); marquer(u, v + 1); }
    const moyen = [0, 1, 2].map(k => connus.reduce((s, f) => s + f[k], 0) / connus.length);
    const f = (bx, by) => fond[Math.max(0, Math.min(ny - 1, by)) * nx + Math.max(0, Math.min(nx - 1, bx))] || moyen;
    const a = new Float32Array(N), hors = new Uint8Array(N), net = new Uint8ClampedArray(N * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, gx = x / bs - .5, gy = y / bs - .5, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
      hors[i] = table[Math.floor(y / bs) * nx + Math.floor(x / bs)];
      const r = [0, 1, 2].map(k => { const fd = (f(x0, y0)[k] * (1 - tx) + f(x0 + 1, y0)[k] * tx) * (1 - ty) + (f(x0, y0 + 1)[k] * (1 - tx) + f(x0 + 1, y0 + 1)[k] * tx) * ty; return Math.min(1, p[4 * i + k] / fd); });
      a[i] = hors[i] ? 0 : Math.max(0, Math.min(1, (1 - Math.min(r[0], r[1], r[2]) - .09) / .18));
      for (let k = 0; k < 3; k++) net[3 * i + k] = 255 * Math.pow(r[k], 1.25);
    }
    // On ne garde que les vrais traits : ni les poussières, ni ce qui touche le bord de la feuille
    const pres = (i, m) => { const x = i % W, y = (i - x) / W; return [[-m, 0], [m, 0], [0, -m], [0, m]].some(([dx, dy]) => { const u = x + dx, v = y + dy; return u >= 0 && v >= 0 && u < W && v < H && hors[v * W + u]; }); };
    const vu = new Uint8Array(N), garde = new Uint8Array(N), mini = Math.max(8, N / 40000);
    for (let d = 0; d < N; d++) {
      if (vu[d] || a[d] < .5) continue;
      const pile = [d], trait = []; vu[d] = 1;
      while (pile.length) {
        const i = pile.pop(), x = i % W, y = (i - x) / W; trait.push(i);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= W || v >= H) continue;
          const j = v * W + u; if (!hors[j] && !vu[j] && a[j] >= .5) { vu[j] = 1; pile.push(j); }
        }
      }
      const frange = trait.reduce((s, i) => s + (pres(i, bs) ? 1 : 0), 0) > trait.length * .6;
      if (!frange && trait.length >= mini) trait.forEach(i => { const x = i % W, y = (i - x) / W; for (let v = Math.max(0, y - 2); v <= Math.min(H - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(W - 1, x + 2); u++) garde[v * W + u] = 1; });
    }
    for (let i = 0; i < N; i++) { p[4 * i] = net[3 * i]; p[4 * i + 1] = net[3 * i + 1]; p[4 * i + 2] = net[3 * i + 2]; p[4 * i + 3] = garde[i] ? Math.round(a[i] * 255) : 0; }
    return cadre();
  }

  // Signature ou cachet, < 45 000 caractères. L'image n'est jamais refusée pour son contenu : la personne
  // choisit entre la version sans arrière-plan et son image telle quelle (dessin déjà retouché, fond coloré…).
  const reduireImage = (source, b, type, tailles) => {
    for (const l of tailles) {
      const r = Math.min(1, l / Math.max(b.w, b.h)), o = document.createElement('canvas');
      o.width = Math.max(1, Math.round(b.w * r)); o.height = Math.max(1, Math.round(b.h * r));
      o.getContext('2d').drawImage(source, b.x, b.y, b.w, b.h, 0, 0, o.width, o.height);
      const url = o.toDataURL(type, .85); if (url.length < 44000) return url;
    }
    return null;
  };
  const choisirRendu = (sansFond, origine) => new Promise((res, rej) => {
    const carte = (titre, src) => h('button.btn.sec', { type: 'button', style: 'flex:1 1 180px;display:flex;flex-direction:column;align-items:center;gap:8px', onclick: () => { m.fermer(); res(src); } },
      h('img', { src, alt: titre, style: 'max-width:100%;max-height:160px;object-fit:contain;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px' }), h('span', titre));
    const m = modale('Quelle image garder ?', h('div', h('p', 'Le damier montre les parties transparentes. Si une partie du dessin manque, gardez l’image telle quelle.'),
      h('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' }, sansFond ? carte('Sans arrière-plan', sansFond) : null, carte('Image telle quelle', origine))),
      () => [h('button.btn.sec', { type: 'button', onclick: () => { m.fermer(); rej(new Error('Image non retenue.')); } }, 'Annuler')]);
    const voiles = document.querySelectorAll('.voile'); voiles[voiles.length - 1].onmousedown = null;
  });
  // ------------------------------------------------------------ Rogner et tourner sur le même écran
  // La photo tourne sous le cadre ; on tire les coins ou les côtés du cadre. Le cadre est repéré depuis le centre.
  const recadrer = (fichier, opt = {}) => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(fichier);
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Ce format d’image ne s’ouvre pas sur cet appareil. Utilisez une image PNG ou JPEG.')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const reduit = Math.min(1, 2400 / Math.max(img.width, img.height));
      const src = document.createElement('canvas'); src.width = Math.max(1, Math.round(img.width * reduit)); src.height = Math.max(1, Math.round(img.height * reduit));
      src.getContext('2d').drawImage(img, 0, 0, src.width, src.height);
      // Image déjà transparente (cachet retouché) : sa transparence est à conserver
      const essai = document.createElement('canvas'); essai.width = essai.height = 64;
      const ex = essai.getContext('2d'); ex.drawImage(src, 0, 0, 64, 64);
      const opaque = !ex.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v < 250);
      const W = src.width, H = src.height;
      const cw = Math.max(240, Math.min(420, window.innerWidth - 76)), ch = Math.max(220, Math.round(Math.min(cw, window.innerHeight * .46)));
      const c = h('canvas', { width: cw, height: ch, role: 'img', 'aria-label': 'Photo à rogner', style: 'display:block;width:' + cw + 'px;max-width:100%;margin:0 auto 10px;background:#222;border-radius:6px;touch-action:none;cursor:crosshair' });
      const x = c.getContext('2d');
      let quart = 0, fin = 0, z, geste = null, touche = false, RW = W, RH = H, k = 1;
      const angle = () => (quart + fin + 360) % 360;
      const tout = () => { if (!opt.carre) return { x: -RW / 2, y: -RH / 2, w: RW, h: RH }; const m = Math.min(W, H); return { x: -m / 2, y: -m / 2, w: m, h: m }; };
      const mesurer = () => {
        const a = angle() * Math.PI / 180, cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
        RW = W * cos + H * sin; RH = W * sin + H * cos; k = Math.min((cw - 24) / RW, (ch - 24) / RH);
        if (!touche) { z = tout(); return; }
        z.w = Math.min(z.w, RW); z.h = Math.min(z.h, RH); if (opt.carre) z.w = z.h = Math.min(z.w, z.h);
        z.x = Math.max(-RW / 2, Math.min(RW / 2 - z.w, z.x)); z.y = Math.max(-RH / 2, Math.min(RH / 2 - z.h, z.y));
      };
      const poser = g => { g.rotate(angle() * Math.PI / 180); g.drawImage(src, -W / 2, -H / 2); };
      const dessiner = () => {
        x.clearRect(0, 0, cw, ch); x.save(); x.translate(cw / 2, ch / 2); x.scale(k, k); poser(x); x.restore();
        const a = cw / 2 + z.x * k, b = ch / 2 + z.y * k, l = z.w * k, t = z.h * k;
        x.fillStyle = 'rgba(0,0,0,.6)';
        x.fillRect(0, 0, cw, b); x.fillRect(0, b + t, cw, ch - b - t); x.fillRect(0, b, a, t); x.fillRect(a + l, b, cw - a - l, t);
        // Quadrillage dans le cadre, pour mettre l'écriture bien droite
        x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; x.beginPath();
        for (let i = 1; i < 3; i++) { x.moveTo(a + l * i / 3, b); x.lineTo(a + l * i / 3, b + t); x.moveTo(a, b + t * i / 3); x.lineTo(a + l, b + t * i / 3); }
        x.stroke();
        x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(a, b, l, t);
        if (opt.carre) { x.beginPath(); x.arc(a + l / 2, b + t / 2, l / 2, 0, 2 * Math.PI); x.stroke(); }
        // Poignées de rognage, comme dans Word : équerres aux coins, barres au milieu des côtés
        x.lineWidth = 6; x.lineCap = 'butt'; x.beginPath();
        const n = Math.min(18, l / 3, t / 3);
        [[a, b, 1, 1], [a + l, b, -1, 1], [a, b + t, 1, -1], [a + l, b + t, -1, -1]].forEach(([u, v, sx, sy]) => { x.moveTo(u + sx * n, v); x.lineTo(u, v); x.lineTo(u, v + sy * n); });
        if (!opt.carre) { [b, b + t].forEach(v => { x.moveTo(a + l / 2 - n / 2, v); x.lineTo(a + l / 2 + n / 2, v); }); [a, a + l].forEach(u => { x.moveTo(u, b + t / 2 - n / 2); x.lineTo(u, b + t / 2 + n / 2); }); }
        x.stroke();
      };
      const point = e => { const r = c.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width * cw - cw / 2) / k, y: ((e.clientY - r.top) / r.height * ch - ch / 2) / k }; };
      const borner = p => ({ x: Math.max(-RW / 2, Math.min(RW / 2, p.x)), y: Math.max(-RH / 2, Math.min(RH / 2, p.y)) });
      c.onpointerdown = e => {
        const p = point(e), pres = (u, v) => Math.hypot(p.x - u, p.y - v) * k < 28; c.setPointerCapture(e.pointerId);
        const coin = [[z.x, z.y, z.x + z.w, z.y + z.h], [z.x + z.w, z.y, z.x, z.y + z.h], [z.x, z.y + z.h, z.x + z.w, z.y], [z.x + z.w, z.y + z.h, z.x, z.y]].find(q => pres(q[0], q[1]));
        const bord = !coin && !opt.carre && [['g', z.x, z.y + z.h / 2], ['d', z.x + z.w, z.y + z.h / 2], ['h', z.x + z.w / 2, z.y], ['b', z.x + z.w / 2, z.y + z.h]].find(q => pres(q[1], q[2]));
        if (coin) geste = { fixe: { x: coin[2], y: coin[3] } };
        else if (bord) geste = { bord: bord[0] };
        else if (p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h) geste = { dx: p.x - z.x, dy: p.y - z.y };
        else geste = null;
      };
      c.onpointermove = e => {
        if (!geste) return;
        const p = borner(point(e)), f = geste.fixe, min = 30 / k; touche = true;
        if (geste.bord) {
          const b = geste.bord, droite = z.x + z.w, bas = z.y + z.h;
          if (b === 'g') { z.x = Math.min(p.x, droite - min); z.w = droite - z.x; }
          else if (b === 'd') z.w = Math.max(min, p.x - z.x);
          else if (b === 'h') { z.y = Math.min(p.y, bas - min); z.h = bas - z.y; }
          else z.h = Math.max(min, p.y - z.y);
        } else if (!f) {
          z.x = Math.max(-RW / 2, Math.min(RW / 2 - z.w, point(e).x - geste.dx)); z.y = Math.max(-RH / 2, Math.min(RH / 2 - z.h, point(e).y - geste.dy));
        } else {
          const sx = p.x < f.x ? -1 : 1, sy = p.y < f.y ? -1 : 1;
          let w = Math.abs(p.x - f.x), t = Math.abs(p.y - f.y);
          if (opt.carre) w = t = Math.min(Math.max(w, t), sx < 0 ? f.x + RW / 2 : RW / 2 - f.x, sy < 0 ? f.y + RH / 2 : RH / 2 - f.y);
          if (w < min || t < min) return;
          z = { x: sx < 0 ? f.x - w : f.x, y: sy < 0 ? f.y - t : f.y, w, h: t };
        }
        dessiner();
      };
      c.onpointerup = c.onpointercancel = () => { geste = null; };
      const degres = h('b');
      const refaire = () => { mesurer(); degres.textContent = (fin > 0 ? '+' : '') + fin + '°'; dessiner(); };
      const curseur = h('input', { type: 'range', min: -45, max: 45, step: 1, value: 0, 'aria-label': 'Incliner la photo', style: 'flex:1;min-width:0', oninput: e => { fin = Number(e.target.value); refaire(); } });
      const pencher = d => { fin = Math.max(-45, Math.min(45, fin + d)); curseur.value = fin; refaire(); };
      const bouton = (texte, action, titre) => h('button.btn.sec.petit', { type: 'button', title: titre, 'aria-label': titre, onclick: action }, texte);
      const m = modale('Rogner et tourner', h('div', c,
        h('div', { style: 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:8px' },
          bouton('↺ Quart de tour', () => { quart -= 90; refaire(); }, 'Tourner d’un quart de tour vers la gauche'),
          bouton('Quart de tour ↻', () => { quart += 90; refaire(); }, 'Tourner d’un quart de tour vers la droite')),
        h('div', { style: 'display:flex;gap:8px;align-items:center' }, bouton('−', () => pencher(-1), 'Pencher d’un degré vers la gauche'), curseur, bouton('+', () => pencher(1), 'Pencher d’un degré vers la droite')),
        h('p.petit.muet', { style: 'text-align:center;margin:6px 0 0' }, 'Inclinaison : ', degres, '. Tirez les coins', opt.carre ? '' : ' ou les côtés', ' du cadre pour rogner.')),
        () => [h('button.btn.sec', { type: 'button', onclick: () => { m.fermer(); rej(new Error('Image non retenue.')); } }, 'Annuler'),
          h('button.btn.sec', { type: 'button', onclick: () => { quart = fin = 0; curseur.value = 0; touche = false; refaire(); } }, 'Réinitialiser'),
          h('button.btn', { type: 'button', onclick: () => {
            m.fermer();
            const r = Math.min(1, 1600 / Math.max(z.w, z.h)), o = document.createElement('canvas');
            o.width = Math.max(1, Math.round(z.w * r)); o.height = Math.max(1, Math.round(z.h * r));
            const g = o.getContext('2d');
            if (opt.jpeg) { g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); }
            g.scale(r, r); g.translate(-z.x, -z.y); poser(g);
            o.toBlob(b => { if (!b) return rej(new Error('Image illisible.')); b.coinsVides = opaque && angle() % 90 !== 0; res(b); }, opt.jpeg ? 'image/jpeg' : 'image/png', .88);
          } }, 'Valider')]);
      const voiles = document.querySelectorAll('.voile'); voiles[voiles.length - 1].onmousedown = null;
      refaire();
    };
    img.src = url;
  });

  // ------------------------------------------------------------ Nom des PDF : Type_Sn_Année_Structure_Service
  function nomPdf(type, o = {}) {
    const cur = semaineEpi(today()), s = Session.get() || {}, u = s.user || {}, f = s.fs || {};
    const annee = o.annee || cur.annee, semaine = 'semaine' in o ? o.semaine : cur.semaine;
    const niveau = u.Portee === 'ZONE' ? 'Zone sanitaire ' + f.ZoneSanitaire : u.Portee === 'DEPARTEMENT' ? 'Département ' + f.Departement : u.Portee === 'COMMUNE' ? 'Commune ' + f.Commune : f.Nom;
    const structure = o.structure || niveau || 'National';
    const service = 'service' in o ? o.service : structure === f.Nom ? u.ServiceNom || (s.service || {}).Nom : '';
    const sem = semaine ? 'S' + semaine + (o.semaineFin && o.semaineFin !== semaine ? '-S' + o.semaineFin : '') : '';
    // « Médecine › Hommes » devient Service Médecine_Division Hommes
    const parties = String(service || '').split(' › ').filter(Boolean).map((n, i) => (i ? 'Division ' : /^service\b/i.test(n) ? '' : 'Service ') + n);
    return [type, sem, annee, structure, ...parties].filter(Boolean).join('_').replace(/[\\/:*?"<>|]+/g, '-');
  }
  // Le navigateur propose le titre de la page comme nom du fichier PDF
  function imprimerSous(nom, delai) {
    setTimeout(() => {
      const ancien = window.__titre || (window.__titre = document.title); document.title = nom;
      // Sur téléphone, « afterprint » arrive avant l'enregistrement : le titre n'est remis qu'au prochain toucher
      window.addEventListener('afterprint', () => setTimeout(() => window.addEventListener('pointerdown', () => { document.title = ancien; }, { once: true }), 500), { once: true });
      window.print();
    }, delai);
  }

  const detourer = source => recadrer(source).then(fichier => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(fichier);
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Ce format d’image ne s’ouvre pas sur cet appareil. Utilisez une image PNG ou JPEG (ou une capture d’écran de l’image).')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      const tailles = [500, 420, 360, 300, 240, 190, 150, 120, 80];
      const entier = { x: 0, y: 0, w: c.width, h: c.height };
      // PNG garde la transparence ; une photo trop lourde passe en JPEG sur fond blanc
      let origine = reduireImage(c, entier, 'image/png', tailles.slice(2, 5));
      if (!origine) {
        const blanc = document.createElement('canvas'); blanc.width = c.width; blanc.height = c.height;
        const g = blanc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0);
        origine = reduireImage(blanc, entier, 'image/jpeg', tailles);
      }
      const im = x.getImageData(0, 0, c.width, c.height), p = im.data, vides = [];
      if (fichier.coinsVides) {
        // Les coins sont remplis de la couleur du papier le temps du détourage, puis effacés
        const clairs = []; for (let i = 0; i < p.length; i += 4 * 7) if (p[i + 3] > 250) clairs.push([p[i], p[i + 1], p[i + 2]]);
        clairs.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
        const papier = clairs[Math.floor(clairs.length * .7)] || [255, 255, 255];
        for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 250) { vides.push(i / 4); p[i] = papier[0]; p[i + 1] = papier[1]; p[i + 2] = papier[2]; p[i + 3] = 255; }
      }
      let b = isolerEncre(p, c.width, c.height), sansFond = null;
      if (b) {
        vides.forEach(i => { const u = i % c.width, v = (i - u) / c.width; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (u + dx >= 0 && u + dx < c.width && v + dy >= 0 && v + dy < c.height) p[4 * ((v + dy) * c.width + u + dx) + 3] = 0; });
        if (vides.length) {
          let x1 = c.width, y1 = c.height, x2 = -1, y2 = -1;
          for (let i = 3; i < p.length; i += 4) if (p[i] > 80) { const u = ((i - 3) / 4) % c.width, v = Math.floor((i - 3) / 4 / c.width); if (u < x1) x1 = u; if (u > x2) x2 = u; if (v < y1) y1 = v; if (v > y2) y2 = v; }
          b = x2 < 0 ? null : { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
        }
        x.putImageData(im, 0, 0);
        if (b) sansFond = reduireImage(c, b, 'image/png', tailles.slice(2));
      }
      choisirRendu(sansFond, origine).then(res, rej);
    };
    img.src = url;
  }));

  // Visa d'un document : signature dessous, cachet par-dessus, nom et prénom sous les deux
  const visa = (signature, cachet, nom) => h('div.visa', h('div.visa-images', signature ? h('img.visa-sig', { src: signature, alt: 'Signature' }) : null, cachet ? h('img.visa-cachet', { src: cachet, alt: 'Cachet' }) : null), nom === false ? null : h('div.visa-nom', nom || '………………………………'));

  // Profession, qualification et titre : une seule information, avec des propositions
  const PROFESSIONS = ['Médecin', 'Pharmacien', 'Dentiste', 'Sage-femme', 'Infirmier', 'Aide-soignant', 'Technicien de laboratoire', 'Relais communautaire'];
  // Même règle que estMedecin_ dans Code.gs
  function estMedecin(q) {
    const t = String(q || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /\b(m[ea]d+[eiy]*[cs]+[iey]*n+e?s?)\b/.test(t) && !/infirmi|sage|aide|secretaire|assistant|technicien|etudiant/.test(t);
  }
  function champProfession(valeur, surSaisie, obligatoire) {
    return h('span', { style: 'display:block' }, h('input', { type: 'text', list: 'professions', value: valeur || '', required: !!obligatoire, style: 'width:100%', oninput: e => surSaisie(e.target.value) }),
      h('datalist', { id: 'professions' }, PROFESSIONS.map(p => h('option', { value: p }))));
  }

  // Spécialité : liste à choisir ; « Autre » ouvre une saisie libre
  const SPECIALITES = ['Aucune', 'Anesthésie-réanimation', 'Biologie médicale', 'Cardiologie', 'Chirurgie', 'Dermatologie', 'Endocrinologie', 'Épidémiologie', 'Gastro-entérologie', 'Gynécologie-obstétrique', 'Hématologie', 'Infectiologie', 'Médecine interne', 'Médecine du travail', 'Néphrologie', 'Neurologie', 'Ophtalmologie', 'ORL', 'Pédiatrie', 'Pneumologie', 'Psychiatrie / santé mentale', 'Radiologie', 'Rhumatologie', 'Santé publique', 'Stomatologie / odontologie', 'Urgences', 'Urologie'];
  function champSpecialite(valeur, surSaisie) {
    const connue = !valeur || SPECIALITES.indexOf(valeur) !== -1;
    const libre = h('input', { type: 'text', 'aria-label': 'Autre spécialité', placeholder: 'Écrivez votre spécialité', value: connue ? '' : valeur, hidden: connue, style: 'width:100%;margin-top:6px', oninput: e => surSaisie(e.target.value) });
    const liste = h('select', { style: 'width:100%', onchange: e => { const autre = e.target.value === 'Autre'; libre.hidden = !autre; surSaisie(autre ? libre.value : e.target.value); } },
      [''].concat(SPECIALITES, ['Autre']).map(o => h('option', { value: o, selected: o === (connue ? valeur || '' : 'Autre') }, o || '— Choisir —')));
    return h('span', { style: 'display:block' }, liste, libre);
  }

  // Personne : photo ronde (ou initiales) avec le nom dessous
  function personne(nom, photo) {
    const initiales = String(nom || '?').trim().split(/\s+/).slice(0, 2).map(m => m.charAt(0)).join('').toUpperCase();
    return h('span.personne', photo ? h('img.personne-photo', { src: photo, alt: '' }) : h('span.personne-photo', { 'aria-hidden': 'true' }, initiales), h('span.personne-nom', nom));
  }

  return { HorsLigne, enAttente: (a, p) => File.enAttente(a, p), visa, detourer, recadrer, nomPdf, semaineRapport, imprimerSous, enDirect, Session, appel, envoyer, prechauffer, h, today, fmtDate, dateCourte, dateLongue, semaineEpi, bornes, nbSemaines, semainePrec, semaineSuiv, toast, modale, confirmer, csv, telecharger, norm, nomPropre, CLES_NOM, sommeTab, mdpAlea, pad, personne, champProfession, champSpecialite, estMedecin };
})();
