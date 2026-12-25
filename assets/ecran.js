/* Compte « Affichage » (projection en boucle, lecture seule) et réglages par l'administrateur. */
const Ecran = (function () {
  'use strict';
  const { h } = U;
  const DUREE = 20000;
  let lance = false;

  async function demarrer() {
    if (lance) return; lance = true;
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
      const z = h('div'); z.dataset.ecran = '1'; reserve.appendChild(z);
      try { await fonction(z); for (let n = 0; n < 120 && z.querySelector('.chargement'); n++) await new Promise(r => setTimeout(r, 500)); } catch (e) { z.remove(); return null; }
      z.querySelectorAll('.titre-page .barre, button, select').forEach(x => x.remove());
      return z;
    }
    async function charger() {
      const l = [], tb = await rendre(Bord.tableauBord), co = await rendre(Bord.courbes), ca = await rendre(Bord.carte);
      if (tb) {
        // Une diapositive pour les indicateurs, puis le tableau découpé par groupe (commune ou formation sanitaire)
        const titreTb = 'Promptitude et complétude de l’information sanitaire';
        const jauges = tb.querySelector('.jauge');
        if (jauges) l.push({ titre: 'Indicateurs de promptitude et de complétude', el: jauges.parentNode });
        const table = tb.querySelector('table.xl'), debuts = table ? [...table.tBodies[0].rows].filter(r => r.classList.contains('groupe')) : [];
        if (debuts.length > 1) debuts.forEach(debut => {
          const t = table.cloneNode(false), corps = document.createElement('tbody');
          t.appendChild(table.tHead.cloneNode(true)); t.appendChild(corps);
          for (let r = debut; r && (r === debut || !r.classList.contains('groupe')); r = r.nextElementSibling) {
            if (/globale/.test(r.textContent) && r.classList.contains('total')) break;
            corps.appendChild(r.cloneNode(true));
          }
          l.push({ titre: titreTb + ' — ' + debut.cells[1].textContent, el: h('div.carte', h('div.defil', t)) });
        });
        if (table) l.push({ titre: titreTb + ' — ensemble', el: table.closest('.carte') });
        else l.push({ titre: titreTb, el: tb });
      }
      if (co) co.querySelectorAll('.courbe').forEach(c => { if (+c.dataset.total || !c.dataset.hors) { c.hidden = false; l.push({ titre: c.dataset.nom, el: c, duree: +c.dataset.total ? DUREE : 8000 }); } });
      if (ca) ca.querySelectorAll('.carte').forEach(c => { if (c.querySelector('svg')) l.push({ titre: 'Carte sanitaire', el: c }); });
      try { (await U.appel('photos', {})).photos.forEach(p => l.push({ titre: p.legende || 'Activité', photo: p.id })); } catch (e) { /* pas de photos */ }
      const u = U.Session.get().user;
      if (u.Role === 'ADMIN' || u.Portee === 'DEPARTEMENT') try {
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
      scene.innerHTML = ''; scene.appendChild(d.el); scene.scrollTop = 0; legende.textContent = d.titre;
      // Tableaux : agrandis pour occuper toute la largeur de l'écran
      const t = d.el.querySelector && d.el.querySelector('table');
      if (t) { d.el.style.zoom = 1; const k = (scene.clientWidth - 40) / t.scrollWidth; d.el.style.zoom = Math.max(1, Math.min(2.6, k)); }
    }
    async function actualiser() {
      const l = await charger();
      if (l.length) { diapos = l; pages.replaceChildren(); reserve.innerHTML = ''; montrer(0); } else { legende.textContent = 'Informations indisponibles. Nouvel essai dans un instant.'; setTimeout(actualiser, 30000); }
    }
    let enCours = false;
    setInterval(async () => {
      if (pause || !diapos.length || enCours) return;
      ecoule += 100;
      const reste = scene.scrollHeight - scene.clientHeight;
      if (reste > 4) { if (ecoule > 3000) scene.scrollTop += 2; if (scene.scrollTop < reste - 2) { ecoule = Math.min(ecoule, DUREE - 4000); return; } }
      if (ecoule < (diapos[i].duree || DUREE)) return;
      if (i === diapos.length - 1) { enCours = true; await actualiser(); enCours = false; } else montrer(i + 1);
    }, 100);
    actualiser();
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
      !admin ? null : h('form.carte', { style: 'max-width:460px', onsubmit: async e => { e.preventDefault();
        try { await U.appel('saveUser', { role: 'ECRAN', nom: f.nom, telephone: f.tel, motDePasse: f.mdp }); U.toast('Compte d’affichage créé.'); e.target.reset(); } catch (x) { U.toast(x.message, true); } } },
        h('h2', 'Créer un compte d’affichage'), h('p.petit.muet', 'Lecture seule. Il se gère ensuite dans « Comptes ».'),
        champ('Nom du compte', 'nom'), champ('Téléphone (identifiant)', 'tel', 'tel'), champ('Mot de passe', 'mdp', 'password'), h('button.btn', { type: 'submit', style: 'margin-top:12px' }, 'Créer')),
      h('form.carte', { style: 'max-width:460px', onsubmit: async e => { e.preventDefault(); const b = e.submitter; b.disabled = true;
        try { await U.appel('addPhoto', { base64: await reduire(fichier.files[0]), legende: legende.value }); U.toast('Photo ajoutée.'); redessiner(); } catch (x) { U.toast(x.message, true); b.disabled = false; } } },
        h('h2', 'Photos d’activités'), fichier = h('input', { type: 'file', accept: 'image/*', required: true }),
        h('div.champ', h('label', 'Sous-titre'), legende = h('input', { type: 'text', maxlength: 160, required: true })), h('button.btn', { type: 'submit', style: 'margin-top:12px' }, 'Ajouter')),
      h('div.carte', h('h2', 'Photos affichées (' + photos.length + ')'), photos.length ? photos.map(p => h('div', { style: 'display:flex;gap:10px;margin-bottom:6px' }, h('span', p.legende),
        h('button.btn.danger.petit', { type: 'button', onclick: async () => { if (await U.confirmer('Retirer cette photo ?', 'Retirer', true)) { try { await U.appel('deletePhoto', { id: p.id }); redessiner(); } catch (x) { U.toast(x.message, true); } } } }, 'Retirer'))) : h('p.muet', 'Aucune photo.')));
  }
  return { demarrer, reglages };
})();
