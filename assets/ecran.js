/* Compte « Affichage » (projection en boucle, lecture seule) et réglages par l'administrateur. */
const Ecran = (function () {
  'use strict';
  const { h } = U;
  const DUREE = 20000;
  let lance = false;

  async function demarrer() {
    if (lance) return; lance = true;
    let diapos = [], i = 0, pause = false, ecoule = 0;
    const scene = h('div.ecran-scene'), legende = h('div.ecran-legende', 'Chargement des informations…');
    const reserve = h('div', { style: 'position:absolute;left:-99999px;top:0;width:1200px' });
    const bouton = (t, f) => h('button.btn.sec.petit', { type: 'button', onclick: f }, t);
    const pauseBtn = bouton('Pause', () => { pause = !pause; pauseBtn.textContent = pause ? 'Reprendre' : 'Pause'; });
    document.body.innerHTML = '';
    document.body.append(h('div.ecran', h('div.ecran-barre', bouton('◀', () => montrer(i - 1)), pauseBtn, bouton('▶', () => montrer(i + 1)),
      bouton('Plein écran', () => document.documentElement.requestFullscreen && document.documentElement.requestFullscreen()),
      bouton('Quitter', () => { U.Session.clear(); location.hash = ''; location.reload(); })), scene, legende), reserve);

    // Attend que la page empruntée au tableau de bord ait fini de charger
    async function rendre(fonction) {
      const z = h('div'); reserve.appendChild(z);
      try { await fonction(z); for (let n = 0; n < 120 && z.querySelector('.chargement'); n++) await new Promise(r => setTimeout(r, 500)); } catch (e) { z.remove(); return null; }
      z.querySelectorAll('.titre-page .barre, button, select').forEach(x => x.remove());
      return z;
    }
    async function charger() {
      const l = [], tb = await rendre(Bord.tableauBord), co = await rendre(Bord.courbes), ca = await rendre(Bord.carte);
      if (tb) l.push({ titre: 'Promptitude et complétude de l’information sanitaire', el: tb });
      if (co) co.querySelectorAll('.courbe').forEach(c => { if (+c.dataset.total) { c.hidden = false; l.push({ titre: 'Cas par maladie et par semaine épidémiologique', el: c }); } });
      if (ca) ca.querySelectorAll('.carte').forEach(c => { if (c.querySelector('svg')) l.push({ titre: 'Carte sanitaire', el: c }); });
      try { (await U.appel('photos', {})).photos.forEach(p => l.push({ titre: p.legende || 'Activité', photo: p.id })); } catch (e) { /* pas de photos */ }
      return l;
    }
    async function montrer(n) {
      if (!diapos.length) return;
      i = (n + diapos.length) % diapos.length; ecoule = 0;
      const d = diapos[i];
      if (d.photo && !d.el) { try { const r = await U.appel('photo', { id: d.photo }); d.el = h('img.ecran-photo', { src: 'data:image/jpeg;base64,' + r.base64, alt: d.titre }); } catch (e) { d.el = h('p', 'Photo indisponible.'); } }
      if (diapos[i] !== d) return;
      scene.innerHTML = ''; scene.appendChild(d.el); scene.scrollTop = 0; legende.textContent = d.titre;
    }
    async function actualiser() {
      const l = await charger();
      if (l.length) { diapos = l; reserve.innerHTML = ''; montrer(0); } else { legende.textContent = 'Informations indisponibles. Nouvel essai dans un instant.'; setTimeout(actualiser, 30000); }
    }
    let enCours = false;
    setInterval(async () => {
      if (pause || !diapos.length || enCours) return;
      ecoule += 100;
      const reste = scene.scrollHeight - scene.clientHeight;
      if (reste > 4) { if (ecoule > 3000) scene.scrollTop += 2; if (scene.scrollTop < reste - 2) { ecoule = Math.min(ecoule, DUREE - 4000); return; } }
      if (ecoule < DUREE) return;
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
    zone.append(h('h1', 'Affichage'),
      h('form.carte', { style: 'max-width:460px', onsubmit: async e => { e.preventDefault();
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
