/* Compte « Affichage » (projection en boucle, lecture seule) et réglages par l'administrateur. */
const Ecran = (function () {
  'use strict';
  const { h } = U;
  const DUREE = 20000;

  // Dessin (carte, courbe) refait à la forme exacte de la zone d'affichage
  const dessinPlein = source => { const el = h('div.ecran-plein'); el.ajuster = () => { const k = el.clientWidth / el.clientHeight; el.replaceChildren(source.pourEcran({ L: Math.round(720 * Math.max(k, 1.25)), H: 720 })); }; return el; };

  // Tableau d'une commune : toutes les lignes et toutes les semaines à la fois, sur toute la page
  function tableauPlein(table) {
    table.classList.add('plein');
    const semaines = table.tHead.rows[3].cells.length - 4;
    const cg = h('colgroup', [3, 20].concat(new Array(semaines).fill(65 / Math.max(1, semaines)), [6, 6]).map(l => h('col', { style: 'width:' + l + '%' })));
    table.insertBefore(cg, table.firstChild);
    const fin = [...table.tHead.rows[3].cells].slice(-2); fin[0].textContent = 'Prompt. %'; fin[1].textContent = 'Compl. %';
    const cadre = h('div.ecran-cadre', table);
    const el = h('div.ecran-plein', cadre, h('div.legende', (table.classList.contains('zones') ? [['ok', '80 % et plus'], ['moyen', '50 à 79 %'], ['bas', 'Moins de 50 %'], ['vide', 'Aucun rapport attendu']] : [['P', 'Envoyé à temps'], ['T', 'Envoyé en retard'], ['M', 'Non envoyé'], ['E', 'Délai non échu']]).map(([c, t]) => h('span', h('span.bp.' + c), ' ' + t))));
    el.ajuster = () => {
      const L = cadre.clientWidth, H = cadre.clientHeight;
      table.style.cssText = 'width:' + L + 'px';
      // La plus grande taille de caractères qui tient en largeur et en hauteur
      let bas = 3, haut = 40;
      for (let n = 0; n < 9; n++) { const m = (bas + haut) / 2; table.style.fontSize = m + 'px'; if (table.offsetHeight <= H && [...table.querySelectorAll('th, td')].every(c => c.scrollWidth <= c.clientWidth + 1)) bas = m; else haut = m; }
      table.style.fontSize = bas + 'px'; table.style.height = H + 'px';
      // Très grande commune : on réduit l'ensemble plutôt que de cacher des lignes
      const k = Math.min(1, H / table.offsetHeight, L / table.offsetWidth);
      if (k < 1) { table.style.transformOrigin = 'top left'; table.style.transform = 'scale(' + k + ')'; }
    };
    return el;
  }

  // Indicateurs : agrandis jusqu'à remplir la page
  function blocAgrandi(bloc) {
    const el = h('div.ecran-plein.ecran-centre', bloc);
    el.ajuster = () => {
      const L = el.clientWidth, H = el.clientHeight, essai = l => { bloc.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;justify-content:center;flex:none;width:' + l + 'px'; return Math.min(L / l, H / bloc.offsetHeight); };
      let mieux = [0, L];
      for (let l = 200; l <= L; l += 40) { const k = essai(l); if (k > mieux[0] && bloc.scrollWidth <= l + 1) mieux = [k, l]; }
      essai(mieux[1]); bloc.style.transform = 'scale(' + mieux[0] * .96 + ')';
    };
    return el;
  }
  let lance = false;

  async function demarrer() {
    if (lance) return; lance = true;
    U.enDirect();
    const compteEcran = (U.Session.get() || {}).user.Role === 'ECRAN';
    // Lancé depuis un compte ordinaire : « Précédent » recharge l'application
    if (!compteEcran) window.addEventListener('hashchange', () => location.reload());
    let diapos = [], i = 0, pause = false, ecoule = 0;
    const scene = h('div.ecran-scene'), legende = h('div.ecran-legende', 'Chargement des informations…');
    const reserve = h('div', { style: 'position:absolute;left:-99999px;top:0;width:1200px' });
    const bouton = (t, f) => h('button.btn.sec.petit', { type: 'button', onclick: f }, t);
    const pauseBtn = bouton('Pause', () => { pause = !pause; pauseBtn.textContent = pause ? 'Reprendre' : 'Pause'; });
    const pages = h('select', { 'aria-label': 'Aller à la page', style: 'max-width:320px', onchange: e => montrer(+e.target.value) });
    document.body.innerHTML = '';
    document.body.append(h('div.ecran', h('div.ecran-barre', bouton('◀', () => montrer(i - 1)), pauseBtn, bouton('▶', () => montrer(i + 1)), pages,
      bouton('Plein écran', () => document.documentElement.requestFullscreen && document.documentElement.requestFullscreen()),
      bouton('Quitter', () => { if (compteEcran) { U.Session.clear(); location.hash = ''; location.reload(); } else location.hash = '#/accueil'; })), scene, legende), reserve);

    // Attend que la page empruntée au tableau de bord ait fini de charger
    async function rendre(fonction) {
      const z = h('div'); reserve.appendChild(z);
      try { await fonction(z); for (let n = 0; n < 120 && z.querySelector('.chargement'); n++) await new Promise(r => setTimeout(r, 500)); } catch (e) { z.remove(); return null; }
      z.querySelectorAll('.titre-page .barre, button, select').forEach(x => x.remove());
      return z;
    }
    async function charger() {
      let cfg = { masques: [], analyses: {} };
      try { cfg = await U.appel('ecranConfig', {}); } catch (e) { /* serveur pas à jour : tout s'affiche */ }
      const oui = k => cfg.masques.indexOf(k) === -1;
      const l = [], tb = oui('indicateurs') || oui('tableaux') ? await rendre(Bord.tableauBord) : null, co = oui('courbes') ? await rendre(Bord.courbes) : null, ca = oui('cartes') ? await rendre(Bord.carte) : null;
      Analyse.vider();
      for (const [nom, q] of Object.entries(cfg.analyses)) {
        const z = h('div', { style: 'background:#fff;color:#111;padding:12px' }); reserve.appendChild(z);
        try { if (await Analyse.afficher(z, q)) l.push({ titre: nom, el: blocAgrandi(h('div', h('h2', nom), z)) }); } catch (e) { z.remove(); }
      }
      if (tb) {
        // Une diapositive pour les indicateurs, puis le tableau découpé par groupe (commune ou formation sanitaire)
        const titreTb = 'Promptitude et complétude de l’information sanitaire';
        const jauges = tb.querySelector('.jauge');
        if (jauges && oui('indicateurs')) l.push({ titre: 'Indicateurs de promptitude et de complétude', el: blocAgrandi(jauges.parentNode) });
        const table = oui('tableaux') ? tb.querySelector('table.xl') : null, debuts = table ? [...table.tBodies[0].rows].filter(r => r.classList.contains('groupe')) : [];
        debuts.forEach(debut => {
          const t = table.cloneNode(false), corps = document.createElement('tbody');
          t.appendChild(table.tHead.cloneNode(true)); t.appendChild(corps);
          for (let r = debut; r && (r === debut || !r.classList.contains('groupe')); r = r.nextElementSibling) {
            if (/globale/.test(r.textContent) && r.classList.contains('total')) break;
            corps.appendChild(r.cloneNode(true));
          }
          l.push({ titre: titreTb + ' — ' + debut.cells[1].textContent, el: tableauPlein(t) });
        });
        // Sans découpage par commune (compte d'un seul centre) : le tableau du centre
        if (!debuts.length && oui('tableaux')) l.push({ titre: titreTb, el: table ? tableauPlein(table.cloneNode(true)) : tb });
      }
      if (co) co.querySelectorAll('.courbe').forEach(c => { c.hidden = false; l.push({ titre: c.dataset.nom, el: dessinPlein(c) }); });
      if (ca) ca.querySelectorAll('.carte').forEach(c => { c.hidden = false; if (c.querySelector('svg')) l.push({ titre: 'Carte sanitaire', el: dessinPlein(c) }); });
      if (oui('photos')) try { (await U.appel('photos', {})).photos.forEach(p => l.push({ titre: p.legende || 'Activité', photo: p.id })); } catch (e) { /* pas de photos */ }
      const u = U.Session.get().user;
      if (oui('investigations') && (u.Role === 'ADMIN' || u.Portee === 'DEPARTEMENT')) try {
        for (const inv of (await U.appel('listInvestigations', {})).investigations.filter(x => x.NbFichiers).slice(0, 10)) {
          const e = (await U.appel('getInvestigation', { id: inv.ID })).investigation;
          (e.Fichiers || []).filter(x => String(x.mime).indexOf('image/') === 0).forEach(x => l.push({ titre: 'Investigation — ' + inv.Titre, photo: x.id, inv: inv.ID, mime: x.mime }));
        }
      } catch (e) { /* investigations indisponibles */ }
      return l;
    }
    async function montrer(n) {
      if (!diapos.length) return;
      i = (n + diapos.length) % diapos.length; ecoule = 0;
      if (pages.options.length !== diapos.length) pages.replaceChildren(...diapos.map((x, k) => h('option', { value: k }, (k + 1) + '. ' + x.titre)));
      pages.value = i;
      const d = diapos[i];
      if (d.photo && !d.el) { try { const r = await (d.inv ? U.appel('getFichierInv', { id: d.inv, fichierId: d.photo }) : U.appel('photo', { id: d.photo })); d.el = h('img.ecran-photo', { src: 'data:' + (d.mime || 'image/jpeg') + ';base64,' + r.base64, alt: d.titre }); } catch (e) { d.el = h('p', 'Photo indisponible.'); } }
      if (diapos[i] !== d) return;
      scene.innerHTML = ''; scene.appendChild(d.el); legende.textContent = d.titre; legende.hidden = !d.photo; if (d.el.ajuster) d.el.ajuster();
    }
    // Les chiffres sont relus chaque minute, sans attendre la fin du défilement ; la page affichée reste la même
    let enCours = false;
    async function actualiser() {
      if (enCours) return;
      enCours = true;
      try {
        const l = await charger();
        if (l.length) {
          l.forEach(d => { const a = d.photo && diapos.find(x => x.photo === d.photo); if (a) d.el = a.el; });
          const titre = diapos[i] && diapos[i].titre, reste = ecoule, k = l[i] && l[i].titre === titre ? i : Math.max(0, l.findIndex(x => x.titre === titre));
          diapos = l; pages.replaceChildren(); await montrer(k); ecoule = reste;
        } else {
          diapos = []; pages.replaceChildren(); scene.innerHTML = ''; legende.hidden = false; legende.textContent = 'Rien à afficher pour le moment. Vérifiez les éléments cochés dans « Lien pour écran ».'; }
      } finally { reserve.innerHTML = ''; enCours = false; }
    }
    // Plein écran ou fenêtre redimensionnée : la page affichée est recalculée
    let attente;
    window.addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(() => { const d = diapos[i]; if (d && d.el && d.el.ajuster && d.el.isConnected) d.el.ajuster(); }, 150); });
    // Les boutons ne prennent pas de place : ils apparaissent quand on bouge la souris ou touche l'écran
    let cache;
    const montrerBarre = () => { const barre = document.querySelector('.ecran-barre'); if (!barre) return; barre.classList.add('visible'); clearTimeout(cache); cache = setTimeout(() => barre.classList.remove('visible'), 4000); };
    ['mousemove', 'touchstart', 'keydown'].forEach(t => document.addEventListener(t, montrerBarre, { passive: true }));
    montrerBarre();
    setInterval(() => {
      if (pause || !diapos.length) return;
      ecoule += 100;
      if (ecoule < DUREE) return;
      montrer(i + 1);
    }, 100);
    setInterval(actualiser, 60000);
    window.addEventListener('online', actualiser);
    actualiser();
  }

  // Choix de ce qui passe en boucle : enregistré sur le compte, le lien ne change pas
  async function choix(zone) {
    const m = await Analyse.lireMagasin(), masques = new Set(m.ecran.masques || []), choisies = new Set(m.ecran.analyses || []);
    const coche = (lib, on, fn) => h('label', { style: 'display:block;padding:5px 0' }, h('input', { type: 'checkbox', checked: on, onchange: e => fn(e.target.checked) }), ' ' + lib);
    const noms = Object.keys(m.analyses).sort();
    zone.append(h('div.carte', h('h2', 'Ce qui passe en boucle'),
      ...[['indicateurs', 'Indicateurs de promptitude et complétude'], ['tableaux', 'Tableaux de promptitude et complétude'], ['courbes', 'Courbes épidémiques'], ['cartes', 'Cartes'], ['photos', 'Photos d’activités'], ['investigations', 'Photos des investigations']]
        .map(([k, lib]) => coche(lib, !masques.has(k), on => on ? masques.delete(k) : masques.add(k))),
      h('h3', 'Mes analyses enregistrées'),
      ...(noms.length ? noms.map(n => coche(n, choisies.has(n), on => on ? choisies.add(n) : choisies.delete(n))) : [h('p.note', 'Dans « Analyse des données », faites votre requête puis cliquez sur « Enregistrer » : elle apparaîtra ici.')]),
      h('button.btn', { type: 'button', onclick: () => {
        const liste = noms.filter(n => choisies.has(n));
        m.ecran = { masques: [...masques], analyses: liste, champs: Analyse.champs(liste.map(n => m.analyses[n])) };
        Analyse.ecrireMagasin();
      } }, 'Enregistrer mon choix')));
  }

  // Réduit la photo avant l'envoi
  const reduire = fic => new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(fic);
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .82).split(',')[1]); };
    img.onerror = () => rej(new Error('Ce fichier n’est pas une image valide.')); img.src = url;
  });

  async function reglages(zone) {
    const f = {}, photos = (await U.appel('photos', {})).photos;
    const champ = (lib, k, type) => h('div.champ', h('label', lib), h('input', { type: type || 'text', required: true, oninput: e => { f[k] = e.target.value; } }));
    let fichier, legende;
    const redessiner = () => { zone.innerHTML = ''; reglages(zone); };
    const admin = U.Session.get().user.Role === 'ADMIN';
    zone.append(h('h1', 'Affichage'), h('p', h('a.btn', { href: '#/boucle' }, 'Lancer l’affichage en boucle')),
      !admin ? '' : h('form.carte', { style: 'max-width:460px', onsubmit: async e => { e.preventDefault();
        try { await U.appel('saveUser', { role: 'ECRAN', nom: f.nom, telephone: f.tel, motDePasse: f.mdp }); U.toast('Compte d’affichage créé.'); e.target.reset(); } catch (x) { U.toast(x.message, true); } } },
        h('h2', 'Créer un compte d’affichage'), h('p.petit.muet', 'Lecture seule. Il se gère ensuite dans « Comptes ».'),
        champ('Nom du compte', 'nom'), champ('Téléphone (identifiant)', 'tel', 'tel'), champ('Mot de passe', 'mdp', 'password'), h('button.btn', { type: 'submit', style: 'margin-top:12px' }, 'Créer')),
      h('form.carte', { style: 'max-width:460px', onsubmit: async e => { e.preventDefault(); const b = e.submitter; b.disabled = true;
        try { await U.appel('addPhoto', { base64: await reduire(await U.recadrer(fichier.files[0])), legende: legende.value }); U.toast('Photo ajoutée.'); redessiner(); } catch (x) { U.toast(x.message, true); b.disabled = false; } } },
        h('h2', 'Photos d’activités'), fichier = h('input', { type: 'file', accept: 'image/*', required: true }),
        h('div.champ', h('label', 'Sous-titre'), legende = h('input', { type: 'text', maxlength: 160, required: true })), h('button.btn', { type: 'submit', style: 'margin-top:12px' }, 'Ajouter')),
      h('div.carte', h('h2', 'Photos affichées (' + photos.length + ')'), photos.length ? photos.map(p => h('div', { style: 'display:flex;gap:10px;margin-bottom:6px' }, h('span', p.legende),
        h('button.btn.danger.petit', { type: 'button', onclick: async () => { if (await U.confirmer('Retirer cette photo ?', 'Retirer', true)) { try { await U.appel('deletePhoto', { id: p.id }); redessiner(); } catch (x) { U.toast(x.message, true); } } } }, 'Retirer'))) : h('p.muet', 'Aucune photo.')));
  }
  return { choix, demarrer, reglages };
})();
