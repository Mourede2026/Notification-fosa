/* Espace administrateur : suivi des rapports, formations sanitaires, comptes, synthèse. */
const Admin = (function () {
  'use strict';
  const { h } = U;

  function selecteurSemaine(etat, onChange) {
    const cur = U.semaineEpi(U.today());
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; if (etat.semaine > U.nbSemaines(etat.annee)) etat.semaine = U.nbSemaines(etat.annee); remplir(); onChange(); } },
      [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: a === etat.annee }, a)));
    const sem = h('select', { 'aria-label': 'Semaine', onchange: e => { etat.semaine = +e.target.value; onChange(); } });
    function remplir() {
      sem.innerHTML = '';
      const max = etat.annee === cur.annee ? cur.semaine : U.nbSemaines(etat.annee);
      for (let s = max; s >= 1; s--) { const b = U.bornes(etat.annee, s); sem.appendChild(h('option', { value: s, selected: s === etat.semaine }, 'S' + s + ' (' + U.dateCourte(b.debut) + ' → ' + U.dateCourte(b.fin) + ')')); }
      if (etat.semaine > max) etat.semaine = max;
    }
    remplir();
    return h('div.barre', an, sem);
  }

  // Filtres département / zone / commune alimentés par la liste des formations sanitaires
  function filtres(fsListe, etat, onChange) {
    const dep = h('select', { 'aria-label': 'Département', onchange: e => { etat.departement = e.target.value; etat.zoneSanitaire = ''; etat.commune = ''; refaire(); onChange(); } });
    const zs = h('select', { 'aria-label': 'Zone sanitaire', onchange: e => { etat.zoneSanitaire = e.target.value; etat.commune = ''; refaire(); onChange(); } });
    const com = h('select', { 'aria-label': 'Commune', onchange: e => { etat.commune = e.target.value; onChange(); } });
    const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i).sort((x, y) => x.localeCompare(y));
    function opts(sel, vals, tous, courant) { sel.innerHTML = ''; sel.appendChild(h('option', { value: '' }, tous)); vals.forEach(v => sel.appendChild(h('option', { value: v, selected: v === courant }, v))); }
    function refaire() {
      let l = fsListe; opts(dep, uniq(l.map(f => f.Departement)), 'Tous les départements', etat.departement || '');
      if (etat.departement) l = l.filter(f => f.Departement === etat.departement);
      opts(zs, uniq(l.map(f => f.ZoneSanitaire)), 'Toutes les zones', etat.zoneSanitaire || '');
      if (etat.zoneSanitaire) l = l.filter(f => f.ZoneSanitaire === etat.zoneSanitaire);
      opts(com, uniq(l.map(f => f.Commune)), 'Toutes les communes', etat.commune || '');
    }
    refaire();
    return h('div.barre', dep, zs, com);
  }

  const chargerFS = async () => (await U.appel('listFS', {})).fs;

  // ------------------------------------------------------------------ Suivi hebdomadaire
  async function suivi(zone, ouvrirRapport) {
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement…'));
    const fsListe = await chargerFS();
    const cur = U.semaineEpi(U.today());
    const etat = window.__suivi || (window.__suivi = { annee: cur.annee, semaine: cur.semaine, departement: '', zoneSanitaire: '', commune: '' });
    const corps = h('div');
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r; try { r = await U.appel('adminOverview', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const pct = r.totaux.fs ? Math.round(100 * r.totaux.soumis / r.totaux.fs) : 0;
      const lignes = r.lignes.slice().sort((a, b) => (a.Soumis - b.Soumis) || a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom));
      corps.innerHTML = '';
      corps.append(
        h('div.compteurs', h('div.compteur', h('b', r.totaux.soumis + ' / ' + r.totaux.fs), h('span', 'rapports reçus (' + pct + ' %)')), h('div.compteur', h('b', r.totaux.fs - r.totaux.soumis), h('span', 'rapports manquants')), h('div.compteur', h('b', r.totaux.fiches), h('span', 'cas notifiés par fiche'))),
        h('div.progres', { style: 'margin-bottom:14px' }, h('i', { style: 'width:' + pct + '%' })),
        r.lignes.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Formation sanitaire', 'Commune', 'Zone sanitaire', 'Cas notifiés', 'Rapport', ''].map(t => h('th' + (t === 'Cas notifiés' ? '.num' : ''), t)))),
          h('tbody', lignes.map(l => h('tr', h('td', h('b', l.Nom)), h('td', l.Commune), h('td', l.ZoneSanitaire), h('td.num', l.NbFiches),
            h('td', l.Soumis ? h('span.badge.vert', l.RienASignaler ? 'Rien à signaler' : 'Reçu le ' + U.fmtDate(l.DateSoumission)) : h('span.badge.rouge', 'Manquant')),
            h('td.droite', h('button.btn.sec.petit', { onclick: () => ouvrirRapport(l.FSId, etat.annee, etat.semaine) }, l.Soumis ? 'Voir' : 'Saisir'))))))) : h('div.carte.vide', 'Aucune formation sanitaire active dans ce périmètre. Ajoutez-en dans « Formations sanitaires ».'),
        h('p.petit.muet', { style: 'margin-top:10px' }, h('button.btn.sec.petit', { onclick: () => U.telecharger('suivi_S' + etat.semaine + '_' + etat.annee + '.csv', U.csv([['Formation sanitaire', 'Département', 'Zone sanitaire', 'Commune', 'Cas notifiés', 'Rapport', 'Date']].concat(lignes.map(l => [l.Nom, l.Departement, l.ZoneSanitaire, l.Commune, l.NbFiches, l.Soumis ? (l.RienASignaler ? 'Rien à signaler' : 'Reçu') : 'Manquant', l.DateSoumission])))) }, 'Exporter (CSV)')));
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page.mince', h('h1', 'Suivi hebdomadaire'), h('div.compact', selecteurSemaine(etat, charger), filtres(fsListe, etat, charger))), corps);
    charger();
  }

  // ------------------------------------------------------------------ Formations sanitaires
  async function formationsSanitaires(zone) {
    const fsListe = await chargerFS();
    const etat = { departement: '', zoneSanitaire: '', commune: '', q: '' };
    const corps = h('div');
    function dessiner() {
      const q = U.norm(etat.q);
      const l = fsListe.filter(f => (!etat.departement || f.Departement === etat.departement) && (!etat.zoneSanitaire || f.ZoneSanitaire === etat.zoneSanitaire) && (!etat.commune || f.Commune === etat.commune) && (!q || U.norm(f.Nom).indexOf(q) !== -1))
        .sort((a, b) => a.Departement.localeCompare(b.Departement) || a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom));
      corps.innerHTML = '';
      corps.appendChild(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Formation sanitaire', 'Type', 'Secteur', 'Commune', 'Zone sanitaire', 'Département', 'État', ''].map(t => h('th', t)))),
        h('tbody', l.map(f => h('tr', h('td', h('b', f.Nom)), h('td', f.Type), h('td', f.Secteur), h('td', f.Commune), h('td', f.ZoneSanitaire), h('td', f.Departement),
          h('td', f.Actif === 'Oui' ? h('span.badge.vert', 'Active') : h('span.badge', 'Désactivée')),
          h('td.droite', h('button.btn.sec.petit', { onclick: () => modifier(f) }, 'Modifier'), ' ',
            h('button.btn.sec.petit', { onclick: async () => { try { await U.appel('setFSActif', { id: f.ID, actif: f.Actif !== 'Oui' }); f.Actif = f.Actif === 'Oui' ? 'Non' : 'Oui'; dessiner(); } catch (e) { U.toast(e.message, true); } } }, f.Actif === 'Oui' ? 'Désactiver' : 'Réactiver')))))))
        : h('div.carte.vide', fsListe.length ? 'Aucun résultat.' : 'Aucune formation sanitaire. Ajoutez-en une ou importez une liste.'));
      compte.textContent = l.length + ' formation(s) sanitaire(s)';
    }
    const compte = h('span.muet.petit');
    function modifier(f) {
      const e = Object.assign({ Departement: '', ZoneSanitaire: '', Commune: '', Nom: '', Type: APP.TYPES_FS[0], Secteur: 'Public' }, f || {});
      const dep = h('select', { onchange: () => { e.Departement = dep.value; e.Commune = ''; coms(); } }, h('option', { value: '' }, '— Choisir —'), GEO_BENIN.map(d => h('option', { value: d.d, selected: d.d === e.Departement }, d.d)));
      const com = h('select', { onchange: () => { e.Commune = com.value; } });
      function coms() { const d = GEO_BENIN.find(x => x.d === e.Departement); com.innerHTML = ''; com.appendChild(h('option', { value: '' }, '— Choisir —')); (d ? d.c : []).forEach(c => com.appendChild(h('option', { value: c, selected: c === e.Commune }, c))); }
      coms();
      const zs = h('input', { type: 'text', list: 'zs-liste', value: e.ZoneSanitaire, oninput: () => { e.ZoneSanitaire = zs.value; } });
      const nom = h('input', { type: 'text', value: e.Nom, oninput: () => { e.Nom = nom.value; } });
      const typ = h('select', { onchange: () => { e.Type = typ.value; } }, APP.TYPES_FS.map(t => h('option', { value: t, selected: t === e.Type }, t)));
      const sect = h('select', { onchange: () => { e.Secteur = sect.value; } }, APP.SECTEURS.map(t => h('option', { value: t, selected: t === e.Secteur }, t)));
      const liste = h('datalist', { id: 'zs-liste' }, [...new Set(fsListe.map(x => x.ZoneSanitaire).filter(Boolean))].sort().map(z => h('option', { value: z })));
      U.modale(f ? 'Modifier la formation sanitaire' : 'Nouvelle formation sanitaire', h('div.grille', { style: 'grid-template-columns:1fr 1fr' },
        h('div.champ', h('label', 'Département *'), dep), h('div.champ', h('label', 'Commune *'), com), h('div.champ.w2', h('label', 'Zone sanitaire'), zs, liste), h('div.champ.w2', h('label', 'Nom de la formation sanitaire *'), nom),
        h('div.champ', h('label', 'Type'), typ), h('div.champ', h('label', 'Secteur'), sect)),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        try { await U.appel('saveFS', { id: f && f.ID, departement: e.Departement, zoneSanitaire: e.ZoneSanitaire, commune: e.Commune, nom: e.Nom, type: e.Type, secteur: e.Secteur }); fermer(); U.toast('Formation sanitaire enregistrée.'); formationsSanitaires(zone); } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer')]);
    }
    // Convertit un tableau de lignes (CSV ou feuille Excel) en formations sanitaires valides + erreurs.
    function analyserTable(rows) {
      const lignes = [], erreurs = [];
      rows = rows.map(r => r.map(x => String(x === undefined || x === null ? '' : x).trim())).filter(r => r.some(x => x));
      let idx = { dep: 0, zs: 1, com: 2, nom: 3, type: 4, sect: 5 }, debut = 0;
      const ent = rows[0] ? rows[0].map(U.norm) : [];
      if (ent.some(x => /^DEPARTEMENT/.test(x))) {
        debut = 1;
        const trouve = (re, defaut) => { const i = ent.findIndex(x => re.test(x)); return i === -1 ? defaut : i; };
        idx = { dep: trouve(/^DEPARTEMENT/, 0), zs: trouve(/ZONE|^ZS$/, -1), com: trouve(/^COMMUNE/, 2), nom: trouve(/FORMATION|^NOM|STRUCTURE|CENTRE|^FS$/, 3), type: trouve(/^TYPE/, -1), sect: trouve(/SECTEUR/, -1) };
      }
      rows.slice(debut).forEach((c, i) => {
        const n = i + 1 + debut, g = k => idx[k] >= 0 ? (c[idx[k]] || '') : '';
        const dep = GEO_BENIN.find(d => U.norm(d.d) === U.norm(g('dep')));
        if (!dep) { erreurs.push('Ligne ' + n + ' : département « ' + g('dep') + ' » inconnu'); return; }
        const com = dep.c.find(x => U.norm(x) === U.norm(g('com')));
        if (!com) { erreurs.push('Ligne ' + n + ' : commune « ' + g('com') + ' » absente du département ' + dep.d); return; }
        if (!g('nom')) { erreurs.push('Ligne ' + n + ' : nom de la formation sanitaire manquant'); return; }
        lignes.push({ departement: dep.d, zoneSanitaire: g('zs'), commune: com, nom: g('nom'), type: g('type'), secteur: g('sect') });
      });
      return { lignes, erreurs };
    }
    function chargerXlsx() {
      return window.XLSX ? Promise.resolve() : new Promise((ok, ko) => { const sc = h('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', onload: ok, onerror: () => ko(new Error('Lecture Excel indisponible (connexion). Enregistrez le fichier en CSV ou collez la liste.')) }); document.head.appendChild(sc); });
    }
    function importer() {
      const zoneTexte = h('textarea', { rows: 6, placeholder: 'Collez ici les lignes copiées depuis Excel :\nDépartement ; Zone sanitaire ; Commune ; Formation sanitaire ; Type ; Secteur', style: 'font-family:monospace;font-size:.85rem' });
      const apercu = h('div.petit');
      let lignes = [];
      function montrer(r) {
        lignes = r.lignes; apercu.innerHTML = '';
        apercu.append(h('p', h('b', lignes.length + ' ligne(s) valide(s)'), r.erreurs.length ? ' · ' + r.erreurs.length + ' à corriger' : ''));
        if (r.erreurs.length) apercu.append(h('ul', { style: 'color:var(--rouge);max-height:120px;overflow:auto' }, r.erreurs.slice(0, 30).map(x => h('li', x))));
      }
      zoneTexte.addEventListener('input', () => montrer(analyserTable(zoneTexte.value.replace(/^\ufeff/, '').split(/\r?\n/).filter(x => x.trim()).map(l => l.split(l.indexOf('\t') !== -1 ? '\t' : l.indexOf(';') !== -1 ? ';' : ',')))));
      const fichier = h('input', { type: 'file', accept: '.xlsx,.xls,.csv,.txt', onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          if (/\.xlsx?$/i.test(f.name)) { await chargerXlsx(); const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); montrer(analyserTable(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }))); }
          else { zoneTexte.value = await f.text(); zoneTexte.dispatchEvent(new Event('input')); }
        } catch (x) { U.toast(x.message, true); }
      } });
      U.modale('Importer des formations sanitaires', h('div', h('p.note', 'Choisissez le fichier Excel (.xlsx) ou CSV, ou collez la liste. Colonnes attendues : Département, Zone sanitaire, Commune, Formation sanitaire, Type, Secteur (avec ou sans ligne d’en-tête). Les doublons sont ignorés ; les lignes en erreur sont listées pour correction.'), fichier, h('div', { style: 'height:8px' }), zoneTexte, apercu),
        fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
          if (!lignes.length) return U.toast('Aucune ligne valide à importer.', true);
          try { let aj = 0, ig = 0; for (let i = 0; i < lignes.length; i += 1000) { const r = await U.appel('importFS', { rows: lignes.slice(i, i + 1000) }); aj += r.ajoutes; ig += r.ignores; } fermer(); U.toast(aj + ' ajoutée(s), ' + ig + ' déjà existante(s).'); formationsSanitaires(zone); } catch (x) { U.toast(x.message, true); }
        } }, 'Importer')]);
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Formations sanitaires'), h('p', 'Paramétrez les centres de santé de chaque commune.')), h('div.barre', h('button.btn.sec', { onclick: importer }, 'Importer une liste'), h('button.btn', { onclick: () => modifier(null) }, 'Ajouter'))),
      h('div.barre', { style: 'margin-bottom:12px' }, filtres(fsListe, etat, dessiner), h('input', { type: 'search', placeholder: 'Rechercher un nom…', style: 'max-width:220px', oninput: e => { etat.q = e.target.value; dessiner(); } }), compte), corps);
    dessiner();
  }

  // ------------------------------------------------------------------ Comptes
  async function comptes(zone) {
    const [{ users }, fsListe] = await Promise.all([U.appel('listUsers', {}), chargerFS()]);
    const moi = U.Session.get().user;
    function modifier(u) {
      const e = Object.assign({ Nom: '', Prenom: '', Telephone: '', Role: 'AGENT', FSId: '', Qualification: '' }, u || {});
      let mdp = '';
      const champ = (lib, k, o) => h('div.champ' + (o && o.w ? '.w' + o.w : ''), h('label', lib), h('input', { type: 'text', value: e[k], oninput: ev => { e[k] = ev.target.value; } }));
      const fsSel = h('select', { onchange: ev => { e.FSId = ev.target.value; } }, h('option', { value: '' }, '— Choisir —'),
        fsListe.filter(f => f.Actif === 'Oui' || f.ID === e.FSId).sort((a, b) => a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom)).map(f => h('option', { value: f.ID, selected: f.ID === e.FSId }, f.Commune + ' — ' + f.Nom)));
      const blocFs = h('div.champ.w2', h('label', 'Formation sanitaire *'), fsSel);
      const role = h('select', { onchange: ev => { e.Role = ev.target.value; blocFs.hidden = e.Role !== 'AGENT'; } },
        h('option', { value: 'AGENT', selected: e.Role === 'AGENT' }, 'Agent d’une formation sanitaire'), h('option', { value: 'ADMIN', selected: e.Role === 'ADMIN' }, 'Administrateur'));
      blocFs.hidden = e.Role !== 'AGENT';
      const pw = h('input', { type: 'text', autocomplete: 'off', placeholder: u ? 'Laisser vide pour ne pas changer' : 'Au moins 6 caractères', oninput: ev => { mdp = ev.target.value; } });
      U.modale(u ? 'Modifier le compte' : 'Nouveau compte', h('div.grille', { style: 'grid-template-columns:1fr 1fr' }, champ('Nom *', 'Nom'), champ('Prénom', 'Prenom'), champ('Téléphone (identifiant) *', 'Telephone'), champ('Qualification', 'Qualification'),
        h('div.champ.w2', h('label', 'Rôle'), role), blocFs,
        h('div.champ.w2', h('label', u ? 'Nouveau mot de passe' : 'Mot de passe *'), h('div', { style: 'display:flex;gap:8px' }, pw, h('button.btn.sec', { type: 'button', onclick: () => { mdp = U.mdpAlea(); pw.value = mdp; } }, 'Générer')),
          h('span.note', 'Communiquez-le à l’agent : il pourra le changer dans « Mon compte ».'))),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        try { await U.appel('saveUser', { id: u && u.ID, nom: e.Nom, prenom: e.Prenom, telephone: e.Telephone, role: e.Role, fsId: e.FSId, qualification: e.Qualification, motDePasse: mdp });
          fermer(); U.toast(mdp ? 'Compte enregistré. Mot de passe : ' + mdp : 'Compte enregistré.'); comptes(zone); } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer')]);
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Comptes'), h('p', 'Chaque agent se connecte avec son numéro de téléphone et son mot de passe.')), h('button.btn', { onclick: () => modifier(null) }, 'Nouveau compte')),
      users.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Nom', 'Téléphone', 'Rôle', 'Formation sanitaire', 'État', ''].map(t => h('th', t)))),
        h('tbody', users.map(u => h('tr', h('td', h('b', (u.Prenom + ' ' + u.Nom).trim())), h('td', u.Telephone), h('td', u.Role === 'ADMIN' ? h('span.badge.bleu', 'Administrateur') : h('span.badge', 'Agent')), h('td', u.FSNom ? u.FSNom + ' (' + u.Commune + ')' : '—'),
          h('td', u.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge.rouge', 'Désactivé')),
          h('td.droite', h('button.btn.sec.petit', { onclick: () => modifier(u) }, 'Modifier'), ' ',
            u.ID === moi.ID ? null : [h('button.btn.sec.petit', { onclick: async () => { try { await U.appel('setUserActif', { id: u.ID, actif: u.Actif !== 'Oui' }); comptes(zone); } catch (e) { U.toast(e.message, true); } } }, u.Actif === 'Oui' ? 'Désactiver' : 'Réactiver'), ' ',
              h('button.btn.danger.petit', { onclick: async () => { if (await U.confirmer('Supprimer définitivement le compte de ' + u.Prenom + ' ' + u.Nom + ' ?', 'Supprimer', true)) { try { await U.appel('deleteUser', { id: u.ID }); comptes(zone); } catch (e) { U.toast(e.message, true); } } } }, 'Supprimer')])))))) : h('div.carte.vide', 'Aucun compte.'));
  }

  // ------------------------------------------------------------------ Synthèse (au format du canevas 12_BJ)
  async function synthese(zone) {
    const fsListe = await chargerFS();
    const cur = U.semaineEpi(U.today());
    const etat = { annee: cur.annee, semaine: 1, semaineFin: cur.semaine, departement: '', zoneSanitaire: '', commune: '', fsId: '' };
    const corps = h('div');
    const debut = h('select', { 'aria-label': 'Première semaine', onchange: e => { etat.semaine = +e.target.value; if (etat.semaineFin < etat.semaine) { etat.semaineFin = etat.semaine; fin.value = etat.semaine; } charger(); } });
    const fin = h('select', { 'aria-label': 'Dernière semaine', onchange: e => { etat.semaineFin = +e.target.value; if (etat.semaine > etat.semaineFin) { etat.semaine = etat.semaineFin; debut.value = etat.semaine; } charger(); } });
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; semaines(); charger(); } }, [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: a === etat.annee }, a)));
    function semaines() {
      const max = etat.annee === cur.annee ? cur.semaine : U.nbSemaines(etat.annee);
      [debut, fin].forEach(s => { s.innerHTML = ''; for (let i = 1; i <= max; i++) s.appendChild(h('option', { value: i }, 'S' + i)); });
      etat.semaine = Math.min(etat.semaine, max); etat.semaineFin = Math.min(etat.semaineFin, max); debut.value = etat.semaine; fin.value = etat.semaineFin;
    }
    semaines();
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Calcul…'));
      let r; try { r = await U.appel('synthese', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const d = Rapport.normaliser(r.data), b1 = U.bornes(etat.annee, etat.semaine), b2 = U.bornes(etat.annee, etat.semaineFin);
      const champ = (l, v) => h('span', l + ' : ', h('b', v || 'Tous'));
      corps.innerHTML = '';
      corps.append(
        h('div.canevas-tete', champ('Département', etat.departement), champ('Zone sanitaire', etat.zoneSanitaire), champ('Commune', etat.commune),
          h('span', 'Semaine N° ', h('b', 'S' + etat.semaine + (etat.semaineFin !== etat.semaine ? ' à S' + etat.semaineFin : '')), ' du ', h('b', U.fmtDate(b1.debut)), ' au ', h('b', U.fmtDate(b2.fin))),
          h('span', 'Rapports pris en compte : ', h('b', r.rapports), ' (', r.fsActives, ' formations sanitaires actives × ', etat.semaineFin - etat.semaine + 1, ' semaine(s))')),
        Rapport.vue(d, false, null, true).el,
        h('div.barre', { style: 'margin-top:14px' }, h('button.btn.sec', { onclick: async () => {
          try { const x = await U.appel('exportRapports', etat); const G = FicheSchemas.REPORT.groupes;
            const ent = ['Année', 'Semaine', 'Département', 'Zone sanitaire', 'Commune', 'Formation sanitaire', 'Maladie'];
            ['Suspects', 'Décès', 'Confirmés'].forEach(c => G.forEach(g => ent.push(c + ' ' + g)));
            U.telecharger('rapports_S' + etat.semaine + '-S' + etat.semaineFin + '_' + etat.annee + '.csv', U.csv([ent].concat(x.lignes.map(l => [l.Annee, l.Semaine, l.Departement, l.ZoneSanitaire, l.Commune, l.FS, l.Maladie].concat(l.S, l.D, l.C)))));
          } catch (e) { U.toast(e.message, true); } } }, 'Exporter les lignes (CSV pour Excel)')));
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page.mince', h('h1', 'Synthèse des rapports'), h('div.compact', an, h('span.muet', 'de'), debut, h('span.muet', 'à'), fin, filtres(fsListe, etat, charger))), corps);
    charger();
  }

  // ------------------------------------------------------------------ Évolution par centre (semaines 1 à 52)
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COULEURS = ['#0d5c46', '#b42318', '#1b5aa6', '#a35a00', '#7a3fa0', '#008b8b', '#c2185b', '#5c6b00', '#455a64', '#e65100', '#2e7d32', '#6d4c41', '#00695c', '#ad1457', '#37474f'];

  async function evolution(zone) {
    const fsListe = await chargerFS();
    const cur = U.semaineEpi(U.today());
    const etat = { annee: cur.annee, ligne: '*', cat: 'S', departement: '', zoneSanitaire: '', commune: '' };
    const corps = h('div');
    const R = FicheSchemas.REPORT;
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; charger(); } }, [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: a === etat.annee }, a)));
    const cat = h('select', { 'aria-label': 'Indicateur', onchange: e => { etat.cat = e.target.value; charger(); } }, [['S', 'Cas (suspects)'], ['D', 'Décès'], ['C', 'Confirmés']].map(x => h('option', { value: x[0] }, x[1])));
    const lig = h('select', { 'aria-label': 'Événement', onchange: e => { etat.ligne = e.target.value; cat.hidden = etat.ligne.indexOf('dec:') === 0; charger(); } },
      h('option', { value: '*' }, 'Tous les événements'), h('optgroup', { label: 'Maladies et événements' }, R.maladies.map(m => h('option', { value: m.k }, m.k))),
      h('optgroup', { label: 'Décès' }, R.deces.filter(d => d.auto).map(d => h('option', { value: 'dec:' + d.k }, d.l))));
    let masquees = {};

    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r; try { r = await U.appel('evolution', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      masquees = {};
      const n = r.semaines, courant = r.semaineCourante, C = r.centres.map(c => {
        const recus = c.valeurs.filter(v => v !== null).length, total = c.valeurs.reduce((s, v) => s + (v || 0), 0);
        return Object.assign(c, { recus, total });
      }).sort((x, y) => x.Commune.localeCompare(y.Commune) || x.Nom.localeCompare(y.Nom));
      const avec = C.filter(c => c.total > 0), sans = C.filter(c => c.total === 0), sansRapport = C.filter(c => c.recus === 0);
      const libelle = lig.options[lig.selectedIndex].text + (etat.ligne.indexOf('dec:') === 0 ? '' : ' — ' + cat.options[cat.selectedIndex].text);
      const couleur = {}; avec.slice().sort((x, y) => y.total - x.total).forEach((c, i) => { couleur[c.FSId] = COULEURS[i % COULEURS.length]; });
      const graphe = h('div'), legende = h('div.legende-centres');

      function dessinerGraphe() {
        const vis = avec.filter(c => !masquees[c.FSId]);
        let max = 1; vis.forEach(c => c.valeurs.forEach(v => { if (v > max) max = v; }));
        const pas = max <= 5 ? 1 : max <= 10 ? 2 : Math.pow(10, Math.floor(Math.log10(max / 4))) * (max / 4 > 5 * Math.pow(10, Math.floor(Math.log10(max / 4))) ? 5 : max / 4 > 2 * Math.pow(10, Math.floor(Math.log10(max / 4))) ? 2 : 1);
        const top = Math.ceil(max / pas) * pas, W = 1000, H = 300, L = 44, Rr = 12, T = 12, B = 30;
        const x = i => L + (i / (n - 1)) * (W - L - Rr), y = v => T + (1 - v / top) * (H - T - B);
        let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Évolution hebdomadaire par centre">';
        for (let v = 0; v <= top; v += pas) svg += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e1e9e6"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="#4a5a54">' + v + '</text>';
        for (let i = 0; i < n; i++) if ((i + 1) % 4 === 0 || i === 0) svg += '<text x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" fill="#4a5a54">' + (i + 1) + '</text>';
        svg += '<text x="' + (W - Rr) + '" y="' + (H - 1) + '" text-anchor="end" font-size="10" fill="#7a8883">Semaine épidémiologique</text>';
        if (courant < n) svg += '<rect x="' + x(courant) + '" y="' + T + '" width="' + (W - Rr - x(courant)) + '" height="' + (H - T - B) + '" fill="#f4f4f2"/>';
        vis.forEach(c => {
          let d = '', pts = '';
          c.valeurs.forEach((v, i) => { if (v === null || i >= courant) { d += ' '; return; } d += (d.trim() === '' || d.slice(-1) === ' ' ? ' M' : ' L') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); if (v > 0) pts += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3" fill="' + couleur[c.FSId] + '"><title>' + esc(c.Nom) + ' — S' + (i + 1) + ' : ' + v + '</title></circle>'; });
          svg += '<path d="' + d.trim() + '" fill="none" stroke="' + couleur[c.FSId] + '" stroke-width="2" stroke-linejoin="round"/>' + pts;
        });
        graphe.innerHTML = vis.length ? svg + '</svg>' : '<p class="vide">Cochez au moins un centre.</p>';
      }
      legende.append(...avec.slice().sort((x, y) => y.total - x.total).map(c => h('label', h('input', { type: 'checkbox', checked: true, onchange: e => { masquees[c.FSId] = !e.target.checked; dessinerGraphe(); } }), h('i', { style: 'background:' + couleur[c.FSId] }), c.Nom + ' (' + c.total + ')')));
      dessinerGraphe();

      // Grille centre × semaine
      let seulSans = false;
      const grille = h('div.defil', { style: 'max-height:65vh' });
      const maxCel = Math.max(1, ...C.map(c => Math.max(0, ...c.valeurs.map(v => v || 0))));
      function dessinerGrille() {
        const l = seulSans ? C.filter(c => c.total === 0) : C;
        const semaines = Array.from({ length: n }, (_, i) => i + 1);
        grille.innerHTML = '';
        grille.appendChild(h('table.grille-sem', h('thead', h('tr', h('th.lib', 'Formation sanitaire'), semaines.map(s => h('th', s)), h('th', { style: 'min-width:44px' }, 'Total'), h('th', { style: 'min-width:56px' }, 'Rapports'))),
          h('tbody', l.map(c => h('tr', h('td.lib', { title: c.Nom + ' — ' + c.Commune }, c.Nom, h('span.muet', { style: 'font-weight:400' }, ' · ' + c.Commune)),
            c.valeurs.map((v, i) => {
              if (v === null) return h('td' + (i < courant ? '.nr' : ''), { title: i < courant ? 'S' + (i + 1) + ' : aucun rapport reçu' : '' });
              const t = v / maxCel;
              return h('td' + (v === 0 ? '.zero' : ''), { title: 'S' + (i + 1) + ' : ' + v, style: v > 0 ? 'background:rgba(13,92,70,' + (0.18 + 0.82 * t).toFixed(2) + ');color:' + (t > 0.45 ? '#fff' : '#0a4636') + ';font-weight:700' : '' }, v > 0 ? String(v) : '·');
            }), h('td.tot', String(c.total)), h('td.tot', { style: c.recus === 0 ? 'color:var(--rouge)' : '' }, c.recus + '/' + courant))))));
        if (!l.length) grille.appendChild(h('div.vide', 'Aucun centre.'));
      }
      dessinerGrille();

      corps.innerHTML = '';
      corps.append(
        h('div.compteurs', h('div.compteur', h('b', C.length), h('span', 'centres actifs')), h('div.compteur', h('b', avec.length), h('span', 'ont notifié au moins un cas')), h('div.compteur', h('b', sans.length), h('span', 'aucun cas notifié')), h('div.compteur', h('b', { style: sansRapport.length ? 'color:var(--rouge)' : '' }, sansRapport.length), h('span', 'sans aucun rapport reçu'))),
        h('div.graphique', h('div.carte-tete', h('h3', libelle + ' — ' + etat.annee), h('span.muet.petit', 'Une courbe par centre · les semaines sans rapport ne sont pas tracées')), graphe, legende,
          sans.length ? h('p.petit.muet', { style: 'margin:8px 0 0' }, h('b', 'Aucun cas notifié : '), sans.map(c => c.Nom).join(', ')) : null),
        h('div.carte-tete', { style: 'margin-bottom:8px' }, h('h3', 'Détail par centre et par semaine'), h('label.petit', h('input', { type: 'checkbox', onchange: e => { seulSans = e.target.checked; dessinerGrille(); } }), ' Centres sans cas seulement')),
        h('div.legende', h('span', h('i', { style: 'background:rgba(13,92,70,.6)' }), 'Cas notifiés'), h('span', h('i'), '· = rapport reçu, zéro cas'), h('span', h('i', { style: 'background:repeating-linear-gradient(45deg,#f1f1ee,#f1f1ee 4px,#e0e0dc 4px,#e0e0dc 8px)' }), 'Aucun rapport reçu')), grille,
        h('p', { style: 'margin-top:10px' }, h('button.btn.sec.petit', { onclick: () => U.telecharger('evolution_' + etat.annee + '.csv', U.csv([['Formation sanitaire', 'Commune', 'Zone sanitaire', 'Département'].concat(Array.from({ length: n }, (_, i) => 'S' + (i + 1)), ['Total', 'Rapports reçus'])].concat(C.map(c => [c.Nom, c.Commune, c.ZoneSanitaire, c.Departement].concat(c.valeurs.map(v => v === null ? '' : v), [c.total, c.recus]))))) }, 'Exporter (CSV)')));
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page.mince', h('h1', 'Évolution par centre'), h('div.compact', an, lig, cat, filtres(fsListe, etat, charger))), corps);
    charger();
  }

  return { suivi, formationsSanitaires, comptes, synthese, evolution, selecteurSemaine, filtres };
})();
