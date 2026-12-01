/* Investigations (RCSE) : regroupe plusieurs cas, photos et documents ; rapport d'investigation imprimable. */
const Investigation = (function () {
  'use strict';
  const { h } = U;
  const MAX_DOC = 4500000;

  const lireBase64 = fichier => new Promise((res, rej) => { const l = new FileReader(); l.onerror = () => rej(new Error('Lecture impossible.')); l.onload = () => res(String(l.result).split(',')[1]); l.readAsDataURL(fichier); });
  // Réduit une photo (1280 px max, JPEG) avant l'envoi
  function reduirePhoto(fichier) {
    return new Promise((res, rej) => {
      const l = new FileReader(); l.onerror = () => rej(new Error('Lecture impossible.'));
      l.onload = () => { const img = new Image(); img.onerror = () => rej(new Error('Image invalide.'));
        img.onload = () => { const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.8).split(',')[1]); };
        img.src = l.result; };
      l.readAsDataURL(fichier);
    });
  }
  const cacheFichiers = {};
  async function chargerFichier(invId, f) {
    const cle = invId + f.id;
    if (!cacheFichiers[cle]) cacheFichiers[cle] = await U.appel('getFichierInv', { id: invId, fichierId: f.id });
    return cacheFichiers[cle];
  }
  function telecharger(r) { const bin = atob(r.base64), oct = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) oct[i] = bin.charCodeAt(i); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([oct], { type: r.mime })); a.download = r.nom; document.body.appendChild(a); a.click(); a.remove(); }

  // ---------------------------------------------------------------- Liste
  async function liste(zone) {
    const { investigations } = await U.appel('listInvestigations', {});
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Investigations'), h('p', 'Une investigation peut regrouper plusieurs cas d’un même arrondissement, avec photos et documents.')), h('a.btn', { href: '#/investigation/new' }, 'Nouvelle investigation')),
      investigations.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Titre', 'Affection', 'Lieu', 'Cas', 'Fichiers', 'État', ''].map(t => h('th', t)))),
        h('tbody', investigations.map(i => h('tr', h('td', h('b', i.Titre)), h('td', i.Maladie || '—'), h('td', [i.Arrondissement, i.Commune].filter(Boolean).join(', ') || '—'), h('td', String(i.NbCas)), h('td', String(i.NbFichiers)),
          h('td', i.Statut === 'Clôturée' ? h('span.badge.vert', 'Clôturée') : h('span.badge.ocre', 'En cours')), h('td.droite', h('a.btn.sec.petit', { href: '#/investigation/' + i.ID }, 'Ouvrir'))))))) : h('div.carte.vide', 'Aucune investigation.'));
  }

  // ---------------------------------------------------------------- Choix des cas
  async function choisirCas(e, apres) {
    const sel = new Set(e.FicheIds); let q = '';
    const corps = h('div.liste-choix');
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      try {
        const r = await U.appel('listFiches', { annee: e.Annee, q, limite: 500 });
        corps.innerHTML = '';
        corps.append(...r.fiches.filter(f => !e.Maladie || !f.Maladie || U.norm(f.Maladie).indexOf(U.norm(e.Maladie)) !== -1 || sel.has(f.ID)).map(f => h('label.choix', h('input', { type: 'checkbox', checked: sel.has(f.ID), onchange: ev => { if (ev.target.checked) sel.add(f.ID); else sel.delete(f.ID); } }),
          h('span', h('b', f.Maladie || (FicheSchemas.SCHEMAS[f.Type] || {}).court), ' · ', f.Patient || '—', ' · S' + f.Semaine + ' · ' + U.fmtDate(f.DateNotification) + ' · ' + f.FSNom + (f.Commune ? ' (' + f.Commune + ')' : '')))));
        if (!corps.children.length) corps.appendChild(h('p.muet', 'Aucun cas trouvé.'));
      } catch (x) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', x.message)); }
    }
    U.modale('Ajouter des cas à l’investigation', h('div', h('input', { type: 'search', placeholder: 'Rechercher (patient, maladie, n° de fiche)…', style: 'width:100%;margin-bottom:8px', oninput: ev => { q = ev.target.value; clearTimeout(choisirCas.t); choisirCas.t = setTimeout(charger, 350); } }), h('p.note', 'Le filtre « Affection » de l’investigation limite la liste. Année ' + e.Annee + '.'), corps),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: () => { e.FicheIds = Array.from(sel); fermer(); apres(); } }, 'Valider la sélection')]);
    charger();
  }

  // ---------------------------------------------------------------- Rapport d'investigation (canevas provisoire)
  async function rapportImprimable(e, fiches, user) {
    const photos = [];
    for (const f of (e.Fichiers || []).filter(x => x.categorie === 'photo')) { try { const r = await chargerFichier(e.ID, f); photos.push({ nom: f.nom, src: 'data:' + r.mime + ';base64,' + r.base64 }); } catch (x) { /* ignorée */ } }
    const bloc = (t, v) => h('section.imp-section', h('h3', t), h('p', { style: 'white-space:pre-wrap;font-size:.85rem' }, v || '…………………………………………………………………………………………'));
    const nom = ((user.Prenom || '') + ' ' + (user.Nom || '')).trim();
    return h('div.fiche-imp',
      h('div.entete-rapport', h('div.ministere', h('b', 'MINISTÈRE DE LA SANTÉ'), h('span', 'RÉPUBLIQUE DU BÉNIN')), h('h2.titre-rapport', 'RAPPORT D’INVESTIGATION'), h('p.ligne-id', h('b', e.Titre))),
      h('p.ligne-id', h('b', 'Affection : '), e.Maladie || '—', '   ', h('b', 'Lieu : '), [e.Localite, e.Arrondissement, e.Commune, e.Departement].filter(Boolean).join(', ') || '—'),
      h('p.ligne-id', h('b', 'Période : '), (e.DateDebut ? U.fmtDate(e.DateDebut) : '…') + ' au ' + (e.DateFin ? U.fmtDate(e.DateFin) : '…'), '   ', h('b', 'État : '), e.Statut),
      bloc('1. Contexte', e.Contexte),
      h('section.imp-section', h('h3', '2. Cas notifiés concernés (' + fiches.length + ')'),
        fiches.length ? h('table.imp-tab', h('thead', h('tr', ['Fiche', 'N° EPID', 'Patient', 'Sexe', 'Âge', 'Date', 'Formation sanitaire', 'Statut'].map(t => h('th', t)))),
          h('tbody', fiches.map(f => h('tr', h('td', f.ID), h('td', f.NumEpid || ''), h('td', f.Patient || ''), h('td', f.Sexe || ''), h('td', f.AgeAns === '' ? '' : (Number(f.AgeAns) < 1 ? Math.round(Number(f.AgeAns) * 12) + ' m' : Math.floor(Number(f.AgeAns)) + ' a')), h('td', U.fmtDate(f.DateNotification)), h('td', f.FSNom), h('td', f.Statut + (f.Deces === 'Oui' ? ' / décès' : '')))))) : h('p', 'Aucun cas rattaché.')),
      bloc('3. Constats de l’investigation', e.Constats), bloc('4. Mesures prises', e.Mesures), bloc('5. Conclusion et recommandations', e.Conclusion),
      photos.length ? h('section.imp-section', h('h3', 'Annexes — photos'), h('div.photos-imp', photos.map(p => h('figure', h('img', { src: p.src, alt: p.nom }), h('figcaption', p.nom))))) : null,
      h('div.signatures', h('div', h('p', h('b', 'Établi par : '), nom), h('p', h('b', 'Qualification : '), user.Qualification || ''), h('p', h('b', 'Signature : '), user.Signature ? h('img.sceau', { src: user.Signature, alt: 'Signature' }) : '………………………………'))));
  }

  // ---------------------------------------------------------------- Éditeur
  async function editeur(zone, id) {
    const nouveau = id === 'new', user = U.Session.get().user;
    let e = { ID: '', Titre: '', Maladie: '', Annee: U.semaineEpi(U.today()).annee, Statut: 'En cours', Departement: '', Commune: '', Arrondissement: '', Localite: '', DateDebut: U.today(), DateFin: '', Contexte: '', Constats: '', Mesures: '', Conclusion: '', FicheIds: [], Fichiers: [] };
    let fiches = [];
    if (!nouveau) { const r = await U.appel('getInvestigation', { id }); e = r.investigation; fiches = r.fiches; }
    const txt = (lib, k, o) => h('div.champ' + (o && o.w ? '.w' + o.w : ''), h('label', lib), h('input', { type: o && o.type || 'text', value: e[k] || '', oninput: ev => { e[k] = ev.target.value; } }));
    const area = (lib, k) => h('div.champ.w4', h('label', lib), h('textarea', { rows: 5, oninput: ev => { e[k] = ev.target.value; } }, e[k] || ''));
    const casZone = h('div'), fichiersZone = h('div');

    function dessinerCas() {
      casZone.innerHTML = '';
      const ids = e.FicheIds, connus = {}; fiches.forEach(f => { connus[f.ID] = f; });
      casZone.append(h('div.carte-tete', h('h2', 'Cas rattachés (' + ids.length + ')'), h('button.btn.sec.petit', { type: 'button', onclick: () => choisirCas(e, dessinerCas) }, 'Ajouter des cas')),
        ids.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Patient', 'Affection', 'Semaine', 'Formation sanitaire', 'N° EPID', ''].map(t => h('th', t)))),
          h('tbody', ids.map(i => { const f = connus[i]; return h('tr', h('td', f ? f.Patient || '—' : i), h('td', f ? f.Maladie : ''), h('td', f ? 'S' + f.Semaine : ''), h('td', f ? f.FSNom : ''), h('td', f ? f.NumEpid || '' : ''), h('td.droite', f ? h('a.btn.sec.petit', { href: '#/fiche/' + i }, 'Ouvrir') : null, ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => { e.FicheIds = e.FicheIds.filter(x => x !== i); dessinerCas(); } }, 'Retirer'))); })))) : h('p.muet', 'Aucun cas rattaché.'));
    }
    async function enregistrer(silencieux) {
      const r = await U.appel('saveInvestigation', { id: e.ID || undefined, titre: e.Titre, maladie: e.Maladie, annee: e.Annee, statut: e.Statut, departement: e.Departement, commune: e.Commune, arrondissement: e.Arrondissement, localite: e.Localite, dateDebut: e.DateDebut, dateFin: e.DateFin, ficheIds: e.FicheIds, contexte: e.Contexte, constats: e.Constats, mesures: e.Mesures, conclusion: e.Conclusion });
      e.ID = r.id; if (!silencieux) U.toast('Investigation enregistrée.');
      return r.id;
    }
    async function envoyerFichier(fichier, categorie) {
      if (!e.ID) { if (!e.Titre) { U.toast('Donnez d’abord un titre à l’investigation.', true); return; } await enregistrer(true); }
      try {
        let b64, mime = fichier.type;
        if (categorie === 'photo') { b64 = await reduirePhoto(fichier); mime = 'image/jpeg'; }
        else { if (fichier.size > MAX_DOC) throw new Error('Document trop volumineux (4,5 Mo maximum).'); b64 = await lireBase64(fichier); }
        const r = await U.appel('uploadFichierInv', { id: e.ID, nom: fichier.name, mime, base64: b64 });
        e.Fichiers = r.fichiers; dessinerFichiers(); U.toast('Fichier ajouté.');
      } catch (x) { U.toast(x.message, true); }
    }
    function dessinerFichiers() {
      fichiersZone.innerHTML = '';
      const photos = e.Fichiers.filter(f => f.categorie === 'photo'), docs = e.Fichiers.filter(f => f.categorie !== 'photo');
      const supprimer = f => h('button.btn.danger.petit', { type: 'button', onclick: async () => { if (await U.confirmer('Supprimer « ' + f.nom + ' » ?', 'Supprimer', true)) { try { const r = await U.appel('deleteFichierInv', { id: e.ID, fichierId: f.id }); e.Fichiers = r.fichiers; dessinerFichiers(); } catch (x) { U.toast(x.message, true); } } } }, 'Supprimer');
      fichiersZone.append(h('div.carte-tete', h('h2', 'Photos et documents'),
        h('div.barre', h('label.btn.sec.petit', 'Ajouter des photos', h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: async ev => { for (const f of ev.target.files) await envoyerFichier(f, 'photo'); ev.target.value = ''; } })),
          h('label.btn.sec.petit', 'Ajouter un document', h('input', { type: 'file', accept: '.pdf,.doc,.docx,.xls,.xlsx,.txt', hidden: true, onchange: async ev => { for (const f of ev.target.files) await envoyerFichier(f, 'document'); ev.target.value = ''; } })))),
        h('p.note', 'Les fichiers sont conservés dans un dossier privé de votre Google Drive.'),
        photos.length ? h('div.galerie', photos.map(f => { const img = h('img', { alt: f.nom }); chargerFichier(e.ID, f).then(r => { img.src = 'data:' + r.mime + ';base64,' + r.base64; }).catch(() => {}); return h('figure', img, h('figcaption', f.nom), supprimer(f)); })) : null,
        docs.length ? h('ul.docs', docs.map(f => h('li', f.nom, ' ', h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { telecharger(await chargerFichier(e.ID, f)); } catch (x) { U.toast(x.message, true); } } }, 'Télécharger'), ' ', supprimer(f)))) : null,
        !photos.length && !docs.length ? h('p.muet', 'Aucun fichier.') : null);
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', nouveau ? 'Nouvelle investigation' : 'Investigation'), h('p', e.ID ? e.ID : 'Renseignez le contexte, rattachez les cas, ajoutez photos et documents.')),
        h('div.barre', h('button.btn.sec', { type: 'button', onclick: async () => { try { const r = await rapportImprimable(e, fiches, user); Impression.noeud(r); } catch (x) { U.toast(x.message, true); } } }, 'Rapport d’investigation (PDF)'), h('a.btn.sec', { href: '#/investigations' }, 'Retour'))),
      h('form.carte', { onsubmit: async ev => { ev.preventDefault(); try { const nid = await enregistrer(); if (nouveau) location.hash = '#/investigation/' + nid; } catch (x) { U.toast(x.message, true); } } },
        h('div.grille', { style: 'grid-template-columns:repeat(4,1fr)' }, txt('Titre *', 'Titre', { w: 2 }), txt('Affection', 'Maladie', { w: 2 }), txt('Département', 'Departement'), txt('Commune', 'Commune'), txt('Arrondissement', 'Arrondissement'), txt('Village / quartier', 'Localite'),
          txt('Début', 'DateDebut', { type: 'date' }), txt('Fin', 'DateFin', { type: 'date' }), txt('Année', 'Annee', { type: 'number' }),
          h('div.champ', h('label', 'État'), h('select', { onchange: ev => { e.Statut = ev.target.value; } }, ['En cours', 'Clôturée'].map(x => h('option', { value: x, selected: e.Statut === x }, x)))),
          area('Contexte (alerte, circonstances)', 'Contexte'), area('Constats de l’investigation', 'Constats'), area('Mesures prises', 'Mesures'), area('Conclusion et recommandations', 'Conclusion')),
        h('div.pied-form', h('button.btn', { type: 'submit' }, 'Enregistrer'))),
      h('div.carte', casZone), h('div.carte', fichiersZone),
      nouveau ? null : h('div', { style: 'margin-top:12px' }, h('button.btn.danger', { type: 'button', onclick: async () => { if (await U.confirmer('Supprimer cette investigation et ses fichiers ?', 'Supprimer', true)) { try { await U.appel('deleteInvestigation', { id: e.ID }); location.hash = '#/investigations'; } catch (x) { U.toast(x.message, true); } } } }, 'Supprimer l’investigation')));
    dessinerCas(); dessinerFichiers();
  }

  return { liste, editeur };
})();
