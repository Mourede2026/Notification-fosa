/* Outils communs : appel de l'API, session, dates, petit constructeur HTML. */
const U = (function () {
  'use strict';
  const CLE = 'notif_session';
  let ecran = null;   // session d'un lien d'écran : en mémoire seulement
  const Session = {
    forcer(s) { ecran = s; },
    set(token, user, fs) { localStorage.setItem(CLE, JSON.stringify({ token, user, fs })); },
    get() { if (ecran) return ecran; try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch (e) { return null; } },
    clear() { if (ecran) return; localStorage.removeItem(CLE); vider(); }
  };

  // Les listes déjà vues s'affichent tout de suite, puis sont actualisées en arrière-plan
  const LISTES = ['labListe', 'listFiches', 'listReports', 'listUsers', 'listServices', 'listFS', 'adminOverview', 'getDecoupage', 'tableauBord', 'courbe', 'carte', 'synthese', 'getFiche', 'getProfile', 'listAgregats', 'listInvestigations', 'listZones'];
  const LECTURES = LISTES.concat(['me', 'getFiche', 'getProfile', 'getAgregat', 'listAgregats', 'reportPrefill', 'tableauBord', 'courbe', 'carte', 'synthese', 'ping', 'structures']);
  const PREFIXE = 'notif_cache:';
  let generation = 0, direct = false; // direct : affichage sur écran, toujours les données du serveur
  const enDirect = () => { direct = true; };
  function vider() { generation++; try { Object.keys(localStorage).filter(k => k.indexOf(PREFIXE) === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* stockage indisponible */ } }
  // Après une écriture : les anciennes réponses en cours sont écartées et les fiches ouvertes en modification sont relues,
  // mais les listes restent affichables tout de suite (elles se mettent à jour en arrière-plan).
  function perimer() { generation++; try { Object.keys(localStorage).filter(k => k.indexOf(PREFIXE) === 0 && k.indexOf(':getFiche:') !== -1).forEach(k => localStorage.removeItem(k)); } catch (e) { /* stockage indisponible */ } }
  // Préchauffe : charge en arrière-plan ce que les écrans demanderont, pour qu'ils s'ouvrent instantanément
  function prechauffer(liste) { liste.forEach(([a, p]) => { try { appel(a, p).catch(() => {}); } catch (e) { /* ignoré */ } }); }
  async function appel(action, payload) {
    if (LECTURES.indexOf(action) === -1) {
      perimer();
      try { const r = await reseau(action, payload); File.oublier(action, payload); return r; }
      catch (e) { if ((e.reseau || e.session) && File.accepte(action, payload)) return File.ajouter(action, payload); throw e; }
      finally { perimer(); }
    }
    if (direct || LISTES.indexOf(action) === -1) {   // réseau d'abord, dernière réponse connue en secours
      const k = cleCache(action, payload);
      try { const d = await reseau(action, payload); try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) {} return d; }
      catch (e) { const c = (e.reseau || e.session) && localStorage.getItem(k); if (c) return JSON.parse(c); throw e; }
    }
    const s = Session.get(), cle = PREFIXE + String((s && s.token) || '').slice(-24) + ':' + action + ':' + JSON.stringify(payload || {});
    let connu = null; try { connu = localStorage.getItem(cle); } catch (e) {}
    const g = generation;
    const frais = reseau(action, payload).then(data => {
      const texte = JSON.stringify(data);
      if (g === generation) { try { localStorage.setItem(cle, texte); } catch (e) {} if (connu && connu !== texte) window.dispatchEvent(new Event('donnees-maj')); }
      return data;
    });
    if (!connu) return frais;
    frais.catch(() => {});
    return JSON.parse(connu);
  }
  const cleCache = (action, payload) => PREFIXE + String((Session.get() || {}).token || '').slice(-24) + ':' + action + ':' + JSON.stringify(payload || {});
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
    return { accepte, ajouter, oublier };
  })();
  // Envoi d'une écriture sans jamais déconnecter l'utilisateur ni perdre ses données (utilisé par la file hors connexion).
  // Les erreurs de réseau portent e.reseau = true ; une session expirée porte e.session = true.
  async function envoyer(action, payload) { perimer(); try { return await reseau(action, payload, { garder: true }); } finally { perimer(); } }
  async function reseau(action, payload, opts) {
    const url = window.APP.API_URL;
    if (!url || url.indexOf('COLLER_ICI') === 0) throw new Error('L’adresse du serveur n’est pas configurée (assets/config.js).');
    const s = Session.get();
    const echec = (msg, drapeau) => { const e = new Error(msg); if (drapeau) e[drapeau] = true; return e; };
    let rep;
    try {
      rep = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload: payload || {}, token: s && s.token }) });
    } catch (e) { throw echec('Connexion au serveur impossible. Vérifiez votre connexion internet.', 'reseau'); }
    let data;
    try { data = await rep.json(); } catch (e) { throw echec('Réponse du serveur invalide.', 'reseau'); }
    if (data && data.reglSemaines) try { localStorage.setItem('notif-semaines', JSON.stringify(data.reglSemaines)); } catch (e) {}
    if (!data || data.ok !== true) {
      const msg = (data && data.error) || 'Erreur inconnue.';
      // Seul « Se déconnecter » ferme la session (ou la désactivation du compte par l'administrateur).
      if (/Session (expirée|invalide)/.test(msg) && action !== 'login') throw echec(msg, 'session');
      if (/Compte désactivé/.test(msg) && action !== 'login' && !(opts && opts.garder)) { Session.clear(); location.hash = ''; location.reload(); }
      throw echec(msg);
    }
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

  // 52 semaines par an ; début de la semaine 1 défini par l'administrateur (à défaut : lundi ISO) — identique au backend
  function debutAnnee(a) {
    let regl = {}; try { regl = JSON.parse(localStorage.getItem('notif-semaines')) || {}; } catch (e) {}
    if (regl[a]) return Date.parse(regl[a]);
    const j = new Date(Date.UTC(a, 0, 4)); return j.getTime() - ((j.getUTCDay() + 6) % 7) * 864e5;
  }
  function semaineEpi(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const d = Date.parse(s); let annee = +s.slice(0, 4) + 1;
    while (d < debutAnnee(annee)) annee--;
    return { annee, semaine: Math.min(52, 1 + Math.floor((d - debutAnnee(annee)) / 6048e5)) };
  }
  function bornes(annee, semaine) {
    const d = debutAnnee(annee) + (semaine - 1) * 6048e5, iso = t => new Date(t).toISOString().slice(0, 10);
    return { debut: iso(d), fin: iso(semaine < 52 ? d + 6 * 864e5 : debutAnnee(annee + 1) - 864e5) };
  }
  function nbSemaines() { return 52; }
  function semainePrec(a, s) { return s > 1 ? { annee: a, semaine: s - 1 } : { annee: a - 1, semaine: nbSemaines(a - 1) }; }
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
    const e = v => { v = String(v === undefined || v === null ? '' : v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '\ufeff' + lignes.map(l => l.map(e).join(';')).join('\r\n');
  }
  function telecharger(nom, texte) {
    const a = h('a', { href: URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' })), download: nom });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const sommeTab = t => (t || []).reduce((s, x) => s + (Number(x) || 0), 0);
  const mdpAlea = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(8)); r.forEach(x => { s += c[x % c.length]; }); return s; };

  // Cachet : retire le papier (clair et sans couleur), garde l'encre, recadre ; PNG transparent < 45 000 caractères
  const detourer = fichier => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(fichier);
    img.onerror = () => rej(new Error('Ce fichier n’est pas une image valide.'));
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas'), k = Math.min(1, 800 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      const im = x.getImageData(0, 0, c.width, c.height), p = im.data, lum = i => .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2];
      const clartes = []; for (let i = 0; i < p.length; i += 64) if (p[i + 3] > 200) clartes.push(lum(i));
      const papier = clartes.sort((a, b) => a - b)[Math.floor(clartes.length * .7)] || 255, borne = v => Math.max(0, Math.min(1, v));
      let x1 = c.width, y1 = c.height, x2 = -1, y2 = -1;
      for (let i = 0; i < p.length; i += 4) {
        const couleur = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
        const a = Math.max(borne((couleur - 28) / 22), borne((papier * .75 - lum(i)) / (papier * .15)));
        p[i + 3] = Math.round(p[i + 3] * a);
        if (p[i + 3] > 100) { const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); x1 = Math.min(x1, px); x2 = Math.max(x2, px); y1 = Math.min(y1, py); y2 = Math.max(y2, py); }
      }
      if (x2 < 0) return rej(new Error('Cachet introuvable. Photographiez-le sur du papier blanc bien éclairé.'));
      x.putImageData(im, 0, 0);
      const w = x2 - x1 + 1, ht = y2 - y1 + 1;
      for (const l of [360, 300, 240, 190, 150, 120]) {
        const r = Math.min(1, l / Math.max(w, ht)), o = document.createElement('canvas');
        o.width = Math.max(1, Math.round(w * r)); o.height = Math.max(1, Math.round(ht * r));
        o.getContext('2d').drawImage(c, x1, y1, w, ht, 0, 0, o.width, o.height);
        const png = o.toDataURL('image/png'); if (png.length < 44000) return res(png);
      }
      rej(new Error('Image trop complexe.'));
    };
    img.src = url;
  });

  // Visa d'un document : signature dessous, cachet par-dessus, nom et prénom sous les deux
  const visa = (signature, cachet, nom) => h('div.visa', h('div.visa-images', signature ? h('img.visa-sig', { src: signature, alt: 'Signature' }) : null, cachet ? h('img.visa-cachet', { src: cachet, alt: 'Cachet' }) : null), nom === false ? null : h('div.visa-nom', nom || '………………………………'));

  return { visa, detourer, enDirect, Session, appel, envoyer, prechauffer, h, today, fmtDate, dateCourte, dateLongue, semaineEpi, bornes, nbSemaines, semainePrec, semaineSuiv, toast, modale, confirmer, csv, telecharger, norm, sommeTab, mdpAlea, pad };
})();
