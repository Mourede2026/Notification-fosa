/* Espace administrateur : suivi des rapports, formations sanitaires, comptes, synthèse. */
const Admin = (function () {
  'use strict';
  const { h } = U;

  function selecteurSemaine(etat, onChange, court) {
    const cur = U.semaineEpi(U.today());
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; if (etat.semaine > U.nbSemaines(etat.annee)) etat.semaine = U.nbSemaines(etat.annee); remplir(); onChange(); } },
      [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: a === etat.annee }, a)));
    const sem = h('select', { 'aria-label': 'Semaine', onchange: e => { etat.semaine = +e.target.value; onChange(); } });
    function remplir() {
      sem.innerHTML = '';
      const max = etat.annee === cur.annee ? cur.semaine : U.nbSemaines(etat.annee);
      for (let s = max; s >= 1; s--) { const b = U.bornes(etat.annee, s); sem.appendChild(h('option', { value: s, selected: s === etat.semaine, title: U.dateCourte(b.debut) + ' → ' + U.dateCourte(b.fin) }, 'S' + s + ' · ' + U.dateCourte(b.debut) + (court ? '' : ' → ' + U.dateCourte(b.fin)))); }
      if (etat.semaine > max) etat.semaine = max;
    }
    remplir();
    return h('div.barre', an, sem);
  }

  // Filtres département / zone / commune alimentés par la liste des formations sanitaires
  function filtres(fsListe, etat, onChange, court) {
    const dep = h('select', { 'aria-label': 'Département', onchange: e => { etat.departement = e.target.value; etat.zoneSanitaire = ''; etat.commune = ''; refaire(); onChange(); } });
    const zs = h('select', { 'aria-label': 'Zone sanitaire', onchange: e => { etat.zoneSanitaire = e.target.value; etat.commune = ''; refaire(); onChange(); } });
    const com = h('select', { 'aria-label': 'Commune', onchange: e => { etat.commune = e.target.value; onChange(); } });
    const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i).sort((x, y) => x.localeCompare(y));
    function opts(sel, vals, tous, courant) { sel.innerHTML = ''; sel.appendChild(h('option', { value: '' }, tous)); vals.forEach(v => sel.appendChild(h('option', { value: v, selected: v === courant }, v))); }
    function refaire() {
      let l = fsListe; opts(dep, uniq(l.map(f => f.Departement)), (court ? 'Département' : 'Tous les départements'), etat.departement || '');
      if (etat.departement) l = l.filter(f => f.Departement === etat.departement);
      opts(zs, uniq(l.map(f => f.ZoneSanitaire)), (court ? 'Zone sanitaire' : 'Toutes les zones'), etat.zoneSanitaire || '');
      if (etat.zoneSanitaire) l = l.filter(f => f.ZoneSanitaire === etat.zoneSanitaire);
      opts(com, uniq(l.map(f => f.Commune)), (court ? 'Commune' : 'Toutes les communes'), etat.commune || '');
    }
    refaire();
    return h('div.barre', dep, zs, com);
  }

  const chargerFS = async () => (await U.appel('listFS', {})).fs;

  // ------------------------------------------------------------------ Suivi hebdomadaire
  // Barre flottante : tout tient sur une ligne ; elle se replie (titre réduit, sous-titre masqué) dès qu'on défile.
  function barreFlottante(zone, contenu) {
    const barre = h('div.barre-flottante', contenu);
    const maj = () => { if (!barre.isConnected) { window.removeEventListener('scroll', maj); if (barre._ro) barre._ro.disconnect(); return; } barre.classList.toggle('replie', window.scrollY > 24); };
    window.addEventListener('scroll', maj, { passive: true });
    if (window.ResizeObserver) { barre._ro = new ResizeObserver(() => { const p = barre.parentElement; if (p) p.style.setProperty('--haut-flot', barre.offsetHeight + 'px'); }); barre._ro.observe(barre); }
    setTimeout(maj, 0);
    return barre;
  }

  async function suivi(zone, ouvrirRapport) {
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement…'));
    const fsListe = await chargerFS();
    const cur = U.semaineEpi(U.today());
    const etat = window.__suivi || (window.__suivi = { annee: cur.annee, semaine: cur.semaine, departement: '', zoneSanitaire: '', commune: '' });
    const corps = h('div'), puces = h('div.bf-puces'), progres = h('div.progres', h('i', { style: 'width:0%' }));
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r; try { r = await U.appel('adminOverview', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const pct = r.totaux.fs ? Math.round(100 * r.totaux.soumis / r.totaux.fs) : 0;
      const lignes = r.lignes.slice().sort((a, b) => (a.Soumis - b.Soumis) || a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom));
      puces.innerHTML = '';
      puces.append(h('span.puce.ok', h('b', r.totaux.soumis + '/' + r.totaux.fs), 'validés'), h('span.puce' + (r.totaux.fs - r.totaux.soumis ? '.ko' : ''), h('b', r.totaux.fs - r.totaux.soumis), 'manquants'), h('span.puce', h('b', r.totaux.fiches), 'cas'));
      progres.firstChild.style.width = pct + '%';
      corps.innerHTML = '';
      corps.append(
        r.lignes.length ? h('div.defil.libre', h('table.liste', h('thead', h('tr', ['Formation sanitaire', 'Commune', 'Zone sanitaire', 'Cas notifiés', 'Rapport', ''].map(t => h('th' + (t === 'Cas notifiés' ? '.num' : ''), t)))),
          h('tbody', lignes.map(l => h('tr', h('td', h('b', l.Nom)), h('td', l.Commune), h('td', l.ZoneSanitaire), h('td.num', l.NbFiches),
            h('td', l.Soumis ? h('span.badge.vert', l.RienASignaler ? 'Rien à signaler' : 'Validé le ' + Rapport.dateHeure(l.DateSoumission)) : l.Brouillon ? h('span.badge.ocre', 'Brouillon') : h('span.badge.rouge', 'Manquant')),
            h('td.droite', h('button.btn.sec.petit', { onclick: () => ouvrirRapport(l.FSId, etat.annee, etat.semaine) }, l.Soumis || l.Brouillon ? 'Voir / imprimer' : 'Saisir'))))))) : h('div.carte.vide', 'Aucune formation sanitaire active dans ce périmètre. Ajoutez-en dans « Formations sanitaires ».'),
        h('p.petit.muet', { style: 'margin-top:10px' }, h('button.btn.sec.petit', { onclick: () => U.telecharger('suivi_S' + etat.semaine + '_' + etat.annee + '.csv', U.csv([['Formation sanitaire', 'Département', 'Zone sanitaire', 'Commune', 'Cas notifiés', 'Rapport', 'Date']].concat(lignes.map(l => [l.Nom, l.Departement, l.ZoneSanitaire, l.Commune, l.NbFiches, l.Soumis ? (l.RienASignaler ? 'Rien à signaler' : 'Reçu') : 'Manquant', l.DateSoumission])))) }, 'Exporter (CSV)')));
    }
    zone.innerHTML = '';
    zone.append(barreFlottante(zone, [
      h('div.bf-ligne', h('div.bf-titre', h('h1', 'Suivi hebdomadaire')), selecteurSemaine(etat, charger, true), filtres(fsListe, etat, charger, true), puces), progres]), corps);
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
      corps.appendChild(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Formation sanitaire', 'Type', 'Arrondissement', 'Commune', 'Zone sanitaire', 'Département', 'État', ''].map(t => h('th', t)))),
        h('tbody', l.map(f => h('tr', h('td', h('b', f.Nom)), h('td', f.Type), h('td', f.Arrondissement), h('td', f.Commune), h('td', f.ZoneSanitaire), h('td', f.Departement),
          h('td', f.Actif === 'Oui' ? h('span.badge.vert', 'Active') : h('span.badge', 'Désactivée')),
          h('td.droite', h('button.btn.sec.petit', { onclick: () => U.modale('Services — ' + f.Nom, servicesBloc(f.ID), fermer => [h('button.btn', { onclick: fermer }, 'Fermer')]) }, 'Services'), ' ', h('button.btn.sec.petit', { onclick: () => modifier(f) }, 'Modifier'), ' ',
            h('button.btn.sec.petit', { onclick: async () => { try { await U.appel('setFSActif', { id: f.ID, actif: f.Actif !== 'Oui' }); f.Actif = f.Actif === 'Oui' ? 'Non' : 'Oui'; dessiner(); } catch (e) { U.toast(e.message, true); } } }, f.Actif === 'Oui' ? 'Désactiver' : 'Réactiver')))))))
        : h('div.carte.vide', fsListe.length ? 'Aucun résultat.' : 'Aucune formation sanitaire. Ajoutez-en une ou importez une liste.'));
      compte.textContent = l.length + ' formation(s) sanitaire(s)';
    }
    const compte = h('span.muet.petit');
    function modifier(f) {
      const e = Object.assign({ Departement: '', ZoneSanitaire: '', Commune: '', Nom: '', Arrondissement: '', Type: APP.TYPES_FS[0], Secteur: 'Public' }, f || {});
      const dep = h('select', { onchange: () => { e.Departement = dep.value; e.Commune = ''; coms(); } }, h('option', { value: '' }, '— Choisir —'), GEO_BENIN.map(d => h('option', { value: d.d, selected: d.d === e.Departement }, d.d)));
      const com = h('select', { onchange: () => { e.Commune = com.value; } });
      function coms() { const d = GEO_BENIN.find(x => x.d === e.Departement); com.innerHTML = ''; com.appendChild(h('option', { value: '' }, '— Choisir —')); (d ? d.c : []).forEach(c => com.appendChild(h('option', { value: c, selected: c === e.Commune }, c))); }
      coms();
      const zs = h('input', { type: 'text', list: 'zs-liste', value: e.ZoneSanitaire, oninput: () => { e.ZoneSanitaire = zs.value; } });
      const nom = h('input', { type: 'text', value: e.Nom, oninput: () => { e.Nom = nom.value; } });
      const typ = h('select', { onchange: () => { e.Type = typ.value; } }, APP.TYPES_FS.map(t => h('option', { value: t, selected: t === e.Type }, t)));
      const sect = h('select', { onchange: () => { e.Secteur = sect.value; } }, APP.SECTEURS.map(t => h('option', { value: t, selected: t === e.Secteur }, t)));
      const liste = h('datalist', { id: 'zs-liste' }, [...new Set(fsListe.map(x => x.ZoneSanitaire).filter(Boolean))].sort().map(z => h('option', { value: z })));
      U.modale(f && f.ID ? 'Modifier la formation sanitaire' : 'Nouvelle formation sanitaire', h('div.grille', { style: 'grid-template-columns:1fr 1fr' },
        h('div.champ', h('label', 'Département *'), dep), h('div.champ', h('label', 'Commune *'), com), h('div.champ.w2', h('label', 'Zone sanitaire'), zs, liste), h('div.champ.w2', h('label', 'Arrondissement *'), h('input', { type: 'text', list: 'arr-fs', value: e.Arrondissement || '', onfocus: () => { const d = document.getElementById('arr-fs'); d.innerHTML = ''; ((DECOUPAGE[e.Commune] || {}).a || []).forEach(a => d.appendChild(h('option', { value: a }))); }, oninput: ev => { e.Arrondissement = ev.target.value; } })), h('div.champ.w2', h('label', 'Nom de la formation sanitaire *'), nom),
        h('datalist', { id: 'arr-fs' }), h('div.champ', h('label', 'Type'), typ), h('div.champ', h('label', 'Secteur (imposé pour CS, CHD, CHUD, CNHU)'), sect), h('div.champ.w2', h('label', 'Unités (centres CS)'), h('select', { onchange: ev => { e.unites = ev.target.value; } }, [['', 'Automatique selon le nom (ne change pas l’existant)'], ['D', 'Dispensaire seul'], ['M', 'Maternité seule'], ['DM', 'Dispensaire et maternité']].map(o => h('option', { value: o[0], selected: o[0] === (e.unites || '') }, o[1]))))),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        try { await U.appel('saveFS', { id: f && f.ID, unites: e.unites, departement: e.Departement, zoneSanitaire: e.ZoneSanitaire, commune: e.Commune, nom: e.Nom, arrondissement: e.Arrondissement, type: e.Type, secteur: e.Secteur }); fermer(); U.toast('Formation sanitaire enregistrée.'); formationsSanitaires(zone); } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer'), f && f.ID ? null : h('button.btn', { onclick: async () => {
        try {
          await U.appel('saveFS', { unites: e.unites, departement: e.Departement, zoneSanitaire: e.ZoneSanitaire, commune: e.Commune, nom: e.Nom, arrondissement: e.Arrondissement, type: e.Type, secteur: e.Secteur });
          fermer(); U.toast(e.Nom + ' enregistrée.'); formationsSanitaires(zone); modifier(Object.assign({}, e, { Nom: '' }));
        } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer et saisir la suivante')]);
    }
    function importer() {
      const COL = ['Département', 'Zone sanitaire', 'Commune', 'Arrondissement', 'Formation sanitaire', 'Type'];
      const TYPES = APP.TYPES_FS;
      const ALIAS = { 'hopital de zone': 'HZ', 'centre de sante': 'CS public', 'cs': 'CS public', 'centre de sante public': 'CS public', 'centre de sante prive': 'CS privé' };
      const lignes = [], corpsG = h('tbody'), bilan = h('div', { role: 'status', style: 'margin:8px 0' });
      function ajouterLigne() {
        const l = { champs: [], note: h('td.petit', { style: 'color:var(--rouge);min-width:200px' }) };
        const tr = h('tr');
        COL.forEach((nom, j) => {
          const c = j === 5 ? h('select', h('option', { value: '' }, ''), TYPES.map(t => h('option', { value: t }, t))) : h('input', { type: 'text' });
          c.setAttribute('aria-label', nom); c.style.minWidth = j === 4 ? '190px' : '120px';
          c.addEventListener('change', verifier);
          c.addEventListener('paste', ev => coller(ev, lignes.indexOf(l), j));
          l.champs.push(c); tr.appendChild(h('td', { style: 'padding:2px' }, c));
        });
        tr.appendChild(l.note); corpsG.appendChild(tr); lignes.push(l);
      }
      function poser(c, j, v) {
        v = v.trim();
        if (j === 5) v = TYPES.find(t => U.norm(t) === U.norm(v)) || ALIAS[U.norm(v).toLowerCase()] || '';
        c.value = v;
      }
      // Collage d'un bloc copié depuis Excel, à partir de la cellule choisie
      function coller(ev, i, j) {
        const texte = ev.clipboardData.getData('text');
        if (!/[\t\n]/.test(texte.trim())) return;
        ev.preventDefault();
        texte.replace(/\r/g, '').split('\n').filter(x => x.trim()).map(x => x.split('\t'))
          .filter((r, n) => !(n === 0 && /^d[ée]partement$/i.test(r[0].trim())))
          .forEach((r, n) => {
            while (lignes.length <= i + n) ajouterLigne();
            r.forEach((v, k) => { if (j + k < 6) poser(lignes[i + n].champs[j + k], j + k, v); });
          });
        verifier();
      }
      function verifier() {
        let bonnes = 0, fausses = 0;
        lignes.forEach(l => {
          const v = l.champs.map(c => c.value.trim()), err = [];
          l.champs.forEach(c => { c.style.background = ''; c.style.borderColor = ''; });
          l.valeurs = null; l.note.textContent = '';
          if (!v.some(x => x)) return;
          const faux = (j, m) => { l.champs[j].style.borderColor = 'var(--rouge)'; l.champs[j].style.background = 'rgba(215,48,39,.18)'; err.push(m); };
          const dep = GEO_BENIN.find(d => U.norm(d.d) === U.norm(v[0]));
          const com = dep && dep.c.find(x => U.norm(x) === U.norm(v[2]));
          if (!dep) faux(0, 'Département inconnu');
          if (!v[2] || (dep && !com)) faux(2, 'Commune absente du département');
          const arrOk = com && ((DECOUPAGE[com] || {}).a || []).find(a => U.norm(a) === U.norm(v[3]));
          if (!arrOk) faux(3, 'Arrondissement inconnu dans cette commune');
          if (!v[4]) faux(4, 'Nom manquant');
          if (!v[5]) faux(5, 'Choisir le type');
          l.note.textContent = err.join(' · ');
          if (err.length) fausses++;
          else { bonnes++; l.valeurs = { departement: dep.d, zoneSanitaire: v[1], commune: com, arrondissement: arrOk, nom: v[4], type: v[5] }; }
        });
        bilan.textContent = bonnes + ' ligne(s) prête(s) · ' + fausses + ' à corriger';
      }
      async function enregistrer(fermer) {
        verifier();
        const prêtes = lignes.filter(l => l.valeurs);
        if (!prêtes.length) return U.toast('Aucune ligne prête à enregistrer.', true);
        try {
          const r = await U.appel('importFS', { rows: prêtes.map(l => l.valeurs) });
          const refus = {};
          (r.erreurs || []).forEach(m => { const x = m.match(/^Ligne (\d+) : (.*)$/); if (x) refus[x[1] - 1] = x[2]; });
          // Les lignes enregistrées se vident, les autres restent à corriger
          prêtes.forEach((l, n) => { if (refus[n]) l.note.textContent = refus[n]; else { l.champs.forEach(c => { c.value = ''; }); l.valeurs = null; } });
          U.toast(r.ajoutes + ' ajoutée(s), ' + r.ignores + ' déjà existante(s).');
          formationsSanitaires(zone);
          if (!lignes.some(l => l.champs.some(c => c.value))) fermer(); else bilan.textContent = 'Il reste des lignes à corriger.';
        } catch (x) { U.toast(x.message, true); }
      }
      for (let i = 0; i < 10; i++) ajouterLigne();
      U.modale('Importer une liste', h('div', h('p.note', 'Copiez vos colonnes dans Excel, cliquez sur la première cellule puis collez. Les cases en rouge sont à corriger.'),
        h('div', { style: 'overflow:auto;max-height:50vh' }, h('table.liste', h('thead', h('tr', COL.concat('Erreurs').map(t => h('th', t)))), corpsG)),
        h('button.btn.sec.petit', { type: 'button', onclick: () => { for (let i = 0; i < 10; i++) ajouterLigne(); } }, 'Ajouter 10 lignes'), bilan),
        fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: () => enregistrer(fermer) }, 'Enregistrer')]);
      const m = document.querySelector('.voile:last-of-type .modale');
      if (m) { m.style.maxWidth = '96vw'; m.style.width = '1100px'; }
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Formations sanitaires'), h('p', 'Paramétrez les centres de santé de chaque commune.')), h('div.barre', h('button.btn.sec', { onclick: importer }, 'Importer une liste'), h('button.btn', { onclick: () => modifier(null) }, 'Ajouter'))),
      h('div.barre', { style: 'margin-bottom:12px' }, filtres(fsListe, etat, dessiner), h('input', { type: 'search', placeholder: 'Rechercher un nom…', style: 'max-width:220px', oninput: e => { etat.q = e.target.value; dessiner(); } }), compte), corps);
    dessiner();
  }

  // ------------------------------------------------------------------ Sigles des zones sanitaires
  function blocDecoupage() {
    const com = h('select', { 'aria-label': 'Commune', onchange: () => { const d = DECOUPAGE[com.value] || { z: '', a: [] }; zs.value = d.z; arr.value = d.a.join('\n'); } },
      h('option', { value: '' }, 'Choisir une commune…'), GEO_BENIN.map(d => h('optgroup', { label: d.d }, d.c.map(c => h('option', { value: c }, c)))));
    const zs = h('input', { type: 'text', 'aria-label': 'Zone sanitaire', placeholder: 'Zone sanitaire' });
    const arr = h('textarea', { rows: 8, 'aria-label': 'Arrondissements', placeholder: 'Un arrondissement par ligne', style: 'width:100%' });
    return h('div.carte', h('h2', 'Découpage : zone sanitaire et arrondissements'), h('p.note', 'Déjà rempli pour les 77 communes. Vérifiez et corrigez au besoin.'), com, ' ', zs, arr,
      h('button.btn', { onclick: async () => {
        const liste = arr.value.split('\n').map(x => x.trim()).filter(Boolean);
        try { await U.appel('saveDecoupage', { commune: com.value, zone: zs.value, arrondissements: liste }); DECOUPAGE[com.value] = { z: zs.value.trim(), a: liste }; U.toast('Découpage enregistré.'); } catch (e) { U.toast(e.message, true); }
      } }, 'Enregistrer la commune'));
  }

  async function zonesSanitaires(zone) {
    zone.after(blocDecoupage());
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement…'));
    let zones, departements = [];
    try { const rz = await U.appel('listZones', {}); zones = rz.zones; departements = rz.departements || []; } catch (e) { zone.innerHTML = ''; zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    // Toutes les zones sanitaires du pays, complétées par celles déjà enregistrées sur la plateforme
    const net = t => U.norm(t).toLowerCase().replace(/[^a-z0-9]/g, '');
    const cle = z => net(z.Departement) + '|' + net(z.ZoneSanitaire);
    const connues = new Set(zones.map(cle));
    GEO_BENIN.forEach(d => d.c.forEach(c => { const nomZ = (DECOUPAGE[c] || {}).z; if (!nomZ) return;
      (nomZ === 'Cotonou' ? ['Cotonou 1-4', 'Cotonou 2-3', 'Cotonou 5', 'Cotonou 6'] : [nomZ]).forEach(n => { const z = { Departement: d.d, ZoneSanitaire: n, NbFS: 0, Sigle: '', FS: [] };
        if (!connues.has(cle(z))) { connues.add(cle(z)); zones.push(z); } }); }));
    zones.sort((x, y) => x.Departement.localeCompare(y.Departement) || x.ZoneSanitaire.localeCompare(y.ZoneSanitaire));
    const valeurs = {}; zones.forEach(z => { valeurs[cle(z)] = z.Sigle || ''; });
    const modifies = {};
    const etat = { departement: '', q: '' };
    const corps = h('div'), compte = h('span.muet.petit');
    const bEnr = h('button.btn', { onclick: enregistrer }, 'Enregistrer les sigles');
    function dessiner() {
      const q = U.norm(etat.q);
      const l = zones.filter(z => (!etat.departement || z.Departement === etat.departement) && (!q || U.norm(z.ZoneSanitaire).indexOf(q) !== -1 || U.norm(valeurs[cle(z)]).indexOf(q) !== -1));
      corps.innerHTML = '';
      corps.appendChild(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Département', 'Zone sanitaire', 'Formations sanitaires enregistrées', 'Sigle', 'Compte de la zone', 'Inscription'].map(t => h('th', t)))),
        h('tbody', l.map(z => h('tr', h('td', z.Departement), h('td', h('b', z.ZoneSanitaire), ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => renommer(z) }, 'Modifier le nom'), ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => supprimer(z) }, 'Supprimer')), h('td.petit', (z.FS || []).join(', ') || (z.NbFS ? String(z.NbFS) : '—')),
          h('td', h('input', { type: 'text', maxlength: 20, value: valeurs[cle(z)], placeholder: 'ex. DAA', 'aria-label': 'Sigle de ' + z.ZoneSanitaire, style: 'max-width:140px', oninput: e => { valeurs[cle(z)] = e.target.value; modifies[cle(z)] = 1; } })), h('td', z.Compte ? [h('div.petit', z.Compte.identifiant), h('button.btn.petit', { type: 'button', onclick: () => window.copierAccesZone(z.Compte) }, 'Copier l’accès'), ' ', h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { await U.appel('zoneReinit', { departement: z.Departement, zone: z.ZoneSanitaire }); U.toast('Nouveau mot de passe créé.'); zonesSanitaires(zone); } catch (e) { U.toast(e.message, true); } } }, 'Nouveau mot de passe')] : '—'), h('td', z.Lien ? boutonLien('Zone sanitaire ' + z.ZoneSanitaire, z.Lien) : '—'))))))
        : h('div.carte.vide', 'Aucun résultat.'));
      if (departements.length) corps.appendChild(h('div.carte', h('h3', 'Liens d’inscription des départements'), departements.map(x => h('p', h('b', x.Departement), ' ', boutonLien('Département ' + x.Departement, x.Lien)))));
      compte.textContent = l.length + ' zone(s) sanitaire(s), ' + zones.filter(z => (valeurs[cle(z)] || '').trim()).length + ' sigle(s) renseigné(s)';
    }
    // Lignes copiées d'Excel : Département, Zone sanitaire, [Formation sanitaire], Sigle
    const saisie = h('textarea', { rows: 6, style: 'width:100%', placeholder: 'ZOU\tDjidja-Abomey-Agbangnizoun\t\tDAA', 'aria-label': 'Lignes copiées depuis Excel' });
    function coller() {
      let pris = 0; const rejets = [];
      saisie.value.split(/\r?\n/).filter(x => x.trim()).forEach(ligne => {
        const c = ligne.split(ligne.indexOf('\t') !== -1 ? '\t' : ';').map(x => x.trim());
        if (net(c[0]) === 'departement') return;
        const sigle = c.length > 2 ? c[c.length - 1] : '';
        const z = zones.find(z => net(z.ZoneSanitaire) === net(c[1]) && net(z.Departement) === net(c[0]));
        if (!z || !sigle) { rejets.push(ligne); return; }
        valeurs[cle(z)] = sigle; modifies[cle(z)] = 1; pris++;
      });
      saisie.value = rejets.join('\n'); dessiner();
      U.toast(pris + ' sigle(s) repris. Cliquez sur « Enregistrer les sigles ».' + (rejets.length ? ' ' + rejets.length + ' ligne(s) non reconnue(s) restent dans le cadre.' : ''), !!rejets.length);
    }
    const modele = () => U.telecharger('zones_sanitaires_sigles.csv', U.csv([['Département', 'Zone sanitaire', 'Formation sanitaire', 'Sigle']].concat(zones.map(z => [z.Departement, z.ZoneSanitaire, (z.FS || []).join(', '), valeurs[cle(z)]]))));
    const blocColler = h('details.carte', h('summary', h('b', 'Importer depuis Excel')),
      h('p.petit.muet', 'Téléchargez le tableau, remplissez la colonne Sigle, puis copiez les lignes et collez-les ici. La colonne des formations sanitaires peut rester vide.'),
      h('button.btn.sec.petit', { type: 'button', onclick: modele }, 'Télécharger le tableau'), saisie, h('button.btn.petit', { type: 'button', onclick: coller }, 'Reprendre les sigles'));
    async function renommer(z) {
      const n = (window.prompt('Nouveau nom de la zone « ' + z.ZoneSanitaire + ' » (' + z.Departement + ')', z.ZoneSanitaire) || '').trim();
      if (!n || n === z.ZoneSanitaire) return;
      if (Object.keys(modifies).length) return U.toast('Enregistrez d’abord les sigles.', true);
      try { await U.appel('renameZone', { departement: z.Departement, ancien: z.ZoneSanitaire, nouveau: n }); U.toast('Zone renommée.'); zonesSanitaires(zone); }
      catch (e) { U.toast(e.message, true); }
    }
    async function supprimer(z) {
      if (!window.confirm('Supprimer la zone « ' + z.ZoneSanitaire + ' » (' + z.Departement + ') ? Son compte sera désactivé.')) return;
      try { await U.appel('deleteZone', { departement: z.Departement, zoneSanitaire: z.ZoneSanitaire }); U.toast('Zone supprimée.'); zonesSanitaires(zone); }
      catch (e) { U.toast(e.message, true); }
    }
    async function enregistrer() {
      const liste = zones.filter(z => modifies[cle(z)]).map(z => ({ departement: z.Departement, zoneSanitaire: z.ZoneSanitaire, sigle: (valeurs[cle(z)] || '').trim() }));
      if (!liste.length) return U.toast('Aucune modification à enregistrer.');
      bEnr.disabled = true;
      try { const r = await U.appel('saveZones', { zones: liste }); Object.keys(modifies).forEach(k => delete modifies[k]); U.toast(r.modifies + ' sigle(s) enregistré(s).'); zonesSanitaires(zone); }
      catch (e) { U.toast(e.message, true); bEnr.disabled = false; }
    }
    window.onbeforeunload = () => Object.keys(modifies).length ? 'Des sigles ne sont pas enregistrés.' : undefined;
    const deps = [...new Set(zones.map(z => z.Departement))].sort();
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Zone sanitaire'), h('p', 'Paramétrez le sigle de chaque zone sanitaire. Il remplace le nom complet sur les rapports, les fiches, les courbes et les cartes ; sans sigle, le nom complet est utilisé.')), h('div.barre', bEnr)),
      blocColler,
      h('div.barre', { style: 'margin-bottom:12px' }, h('select', { 'aria-label': 'Département', onchange: e => { etat.departement = e.target.value; dessiner(); } }, h('option', { value: '' }, 'Tous les départements'), deps.map(d => h('option', { value: d }, d))),
        h('input', { type: 'search', placeholder: 'Rechercher une zone ou un sigle…', style: 'max-width:240px', oninput: e => { etat.q = e.target.value; dessiner(); } }), compte), corps);
    dessiner();
  }

  // ------------------------------------------------------------------ Comptes
  // Lien d'inscription propre à UN service (jamais plusieurs services ni plusieurs structures)
  const boutonLien = (nom, jeton) => h('button.btn.sec.petit', { type: 'button', onclick: () => {
    const lien = location.origin + location.pathname + '#/inscription/' + jeton;
    U.modale('Lien d’inscription — ' + nom, h('div', h('p', 'Envoyez ce lien aux seules personnes de ce niveau. Vous acceptez ensuite leur demande dans la liste des comptes.'), h('input', { type: 'text', readonly: true, value: lien, style: 'width:100%', onfocus: e => e.target.select() })),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(lien); U.toast('Lien copié.'); } catch (e) { U.toast('Sélectionnez le lien puis copiez-le.', true); } } }, 'Copier le lien')]);
  } }, 'Lien');
  async function lienService(sv) {
    const lien = location.origin + location.pathname + '#/inscription/S-' + sv.ID;
    if (/labo/i.test(sv.Nom)) {
      let u; try { u = (await U.appel('listUsers', {})).users.find(x => x.ServiceId === sv.ID && x.Actif === 'Oui' && x.MotDePasse); } catch (e) { return U.toast(e.message, true); }
      if (!u) return U.toast('Compte du laboratoire indisponible : il est créé à la connexion du point focal.', true);
      const message = 'Laboratoire — lien : ' + lien + '\nIdentifiant : ' + u.Telephone + '\nMot de passe provisoire : ' + u.MotDePasse;
      return U.modale('Accès du laboratoire', h('div', h('p', 'Partagez ce message aux seuls acteurs du laboratoire.'), h('textarea', { readonly: true, rows: 6, style: 'width:100%' }, message)),
        fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: async () => { try { if (navigator.share) await navigator.share({ text: message }); else { await navigator.clipboard.writeText(message); U.toast('Message copié.'); } } catch (e) { if (e.name !== 'AbortError') U.toast('Sélectionnez le texte puis copiez-le.', true); } } }, 'Partager')]);
    }
    U.modale('Lien d’inscription — ' + sv.Nom, h('div', h('p', 'Envoyez ce lien aux personnes de ce service uniquement. Il ouvre la page de connexion de ce service (celles qui ont déjà un compte se connectent, et n’entrent que dans ce service). Les autres cliquent sur « m’inscrire » : le centre et le service sont déjà fixés, elles choisissent leur fonction : ', h('b', 'surveillant de pavillon / chef de service'), ' (rapport hebdomadaire) ou ', h('b', 'agent'), ' (fiches de notification), puis créent leur compte. Vous acceptez ensuite leur demande dans la liste des comptes.'),
      h('input', { type: 'text', readonly: true, value: lien, style: 'width:100%', onfocus: e => e.target.select() })),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(lien); U.toast('Lien copié.'); } catch (e) { U.toast('Sélectionnez le lien puis copiez-le.', true); } } }, 'Copier le lien')]);
  }
  // Services d'une formation sanitaire (maternité, dispensaire, pédiatrie…)
  function servicesBloc(fsId, nomFs) {
    const cont = h('div.carte');
    async function dessiner() {
      const { services } = await U.appel('listServices', { fsId });
      let nom = '';
      const champ = h('input', { type: 'text', placeholder: 'Nouveau service (ex. Maternité, Dispensaire, Pédiatrie)', oninput: e => { nom = e.target.value; } });
      const ajouter = async () => { try { await U.appel('saveService', { fsId, nom }); dessiner(); } catch (e) { U.toast(e.message, true); } };
      cont.innerHTML = '';
      cont.append(h('h2', 'Services' + (nomFs ? ' — ' + nomFs : '')),
        h('p.note', 'Un acteur rattaché à un service ne voit que les données de son service. Le point focal voit tous les services et valide le rapport du centre.'),
        h('div', { style: 'display:flex;gap:8px;margin:10px 0' }, champ, h('button.btn', { type: 'button', onclick: ajouter }, 'Ajouter')),
        services.length ? h('div.defil', h('table.liste', h('tbody', services.map(sv => h('tr', h('td', h('b', sv.Nom)), h('td', sv.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge', 'Désactivé')),
          h('td.droite', sv.Actif === 'Oui' ? [/labo/i.test(sv.Nom) ? h('span.badge.bleu', 'Service standard') : null, ' ', h('button.btn.petit', { title: 'Lien réservé à ce service : il ne permet de s’inscrire dans aucun autre service ni aucune autre structure', onclick: () => lienService(sv) }, /labo/i.test(sv.Nom) ? 'Lien et identifiants' : 'Lien d’inscription'), ' '] : null, /labo/i.test(sv.Nom) && sv.Actif === 'Oui' ? null : [h('button.btn.sec.petit', { onclick: () => { let n = sv.Nom; U.modale('Renommer le service', h('div.champ', h('label', 'Nom du service'), h('input', { type: 'text', value: n, oninput: e => { n = e.target.value; } })),
              fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => { try { await U.appel('saveService', { id: sv.ID, fsId, nom: n }); fermer(); dessiner(); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer')]); } }, 'Renommer'), ' ',
            h('button.btn.sec.petit', { onclick: async () => { try { await U.appel('setServiceActif', { id: sv.ID, actif: sv.Actif !== 'Oui' }); dessiner(); } catch (e) { U.toast(e.message, true); } } }, sv.Actif === 'Oui' ? 'Désactiver' : 'Réactiver')]))))))
          : h('p.muet', 'Aucun service : les acteurs voient alors les données du centre entier.'));
    }
    dessiner().catch(e => { cont.innerHTML = ''; cont.append(h('div.alerte.rouge', e.message)); });
    return cont;
  }

  // Page du point focal : services et acteurs de son centre
  async function equipe(zone) {
    const fs = U.Session.get().fs || {};
    zone.innerHTML = '';
    const c = h('div');
    zone.append(h('div.titre-page', h('div', h('h1', 'Mon équipe'), h('p', 'Créez les services de votre centre et les comptes des acteurs qui notifient. Vous validez le rapport hebdomadaire du centre.'))), servicesBloc(fs.ID, fs.Nom), h('div', { style: 'height:16px' }), c);
    await comptes(c, { focal: true });
  }

  async function comptes(zone, opt) {
    const focal = !!(opt && opt.focal);
    const [{ users }, fsListe] = await Promise.all([U.appel('listUsers', {}), focal ? Promise.resolve([]) : chargerFS()]);
    const moi = U.Session.get().user;
    const NOM_ROLE = { ADMIN: 'Administrateur', FOCAL: 'Point focal', ACTEUR: 'Acteur', ECRAN: 'Affichage' };
    // Mot de passe visible (aussi dans la colonne MotDePasse du Google Sheet)
    function motDePasse(u) {
      if (u.Actif === 'Attente' && !u.MotDePasse) return h('span.muet.petit', 'Envoyé à la validation');
      if (!u.MotDePasse) return h('span.muet.petit', 'Personnel (choisi par l’utilisateur)');
      const cache = h('code.mdp', '••••••••');
      let visible = false;
      return h('span.mdp-ligne', cache, ' ', h('button.btn.sec.petit', { type: 'button', 'aria-label': 'Afficher ou masquer le mot de passe', onclick: () => { visible = !visible; cache.textContent = visible ? u.MotDePasse : '••••••••'; } }, 'Voir'),
        ' ', h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(u.MotDePasse); U.toast('Mot de passe copié.'); } catch (e) { U.toast(u.MotDePasse); } } }, 'Copier'));
    }
    function modifier(u) {
      const e = Object.assign({ Nom: '', Prenom: '', Telephone: '', Role: focal ? 'ACTEUR' : 'FOCAL', FSId: focal ? (moi.FSId || '') : '', ServiceId: '', Qualification: '', Email: '' }, u || {});
      let mdp = '';
      const champ = (lib, k, o) => h('div.champ' + (o && o.w ? '.w' + o.w : ''), h('label', lib), h('input', { type: 'text', value: e[k], oninput: ev => { e[k] = ev.target.value; } }));
      const svSel = h('select', { onchange: ev => { e.ServiceId = ev.target.value; } });
      const blocSv = h('div.champ.w2', h('label', 'Service (l’acteur ne verra que les données de ce service)'), svSel);
      async function chargerServices() {
        svSel.innerHTML = ''; svSel.appendChild(h('option', { value: '' }, '— Aucun : tout le centre —'));
        if (!e.FSId) return;
        try { const r = await U.appel('listServices', { fsId: e.FSId }); r.services.filter(x => x.Actif === 'Oui' || x.ID === e.ServiceId).forEach(x => svSel.appendChild(h('option', { value: x.ID, selected: x.ID === e.ServiceId }, x.Nom))); } catch (x) { U.toast(x.message, true); }
      }
      const fsSel = h('select', { onchange: ev => { e.FSId = ev.target.value; e.ServiceId = ''; chargerServices(); } }, h('option', { value: '' }, '— Choisir —'),
        fsListe.filter(f => f.Actif === 'Oui' || f.ID === e.FSId).sort((a, b) => a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom)).map(f => h('option', { value: f.ID, selected: f.ID === e.FSId }, f.Commune + ' — ' + f.Nom)));
      const blocFs = h('div.champ.w2', h('label', 'Formation sanitaire *'), fsSel);
      const afficher = () => { blocFs.hidden = focal || e.Role === 'ADMIN'; blocSv.hidden = e.Role !== 'ACTEUR'; };
      const role = h('select', { onchange: ev => { e.Role = ev.target.value; afficher(); } },
        ['FOCAL', 'ACTEUR', 'ADMIN'].map(r => h('option', { value: r, selected: e.Role === r }, r === 'FOCAL' ? 'Point focal d’une formation sanitaire (valide le rapport)' : r === 'ACTEUR' ? 'Acteur / notificateur (service ou centre)' : 'Administrateur')));
      afficher(); chargerServices();
      const pw = h('input', { type: 'text', autocomplete: 'off', value: u && u.MotDePasse ? u.MotDePasse : '', placeholder: u ? 'Laisser vide pour ne pas changer' : 'Laisser vide : créé automatiquement', oninput: ev => { mdp = ev.target.value; } });
      if (u && u.MotDePasse) mdp = u.MotDePasse;
      U.modale(u ? 'Modifier le compte' : 'Nouveau compte', h('div.grille', { style: 'grid-template-columns:1fr 1fr' }, champ('Nom *', 'Nom'), champ('Prénom', 'Prenom'), champ('Téléphone (identifiant) *', 'Telephone'), champ('Qualification', 'Qualification'), champ('Adresse e-mail *', 'Email'), h('label.champ.w2', h('span', h('input', { type: 'checkbox', checked: e.Portee === 'RESP', onchange: ev => { e.Portee = ev.target.checked ? 'RESP' : ''; } }), ' Surveillant de pavillon / chef de service (remplit le rapport hebdomadaire) — décoché : agent, fiches de notification seulement')),
        focal ? null : h('div.champ.w2', h('label', 'Rôle'), role), focal ? null : h('div.champ.w2', h('label', 'Portée (point focal seulement)'), h('select', { onchange: ev => { e.Portee = ev.target.value; } }, [['', 'Sa formation sanitaire'], ['COMMUNE', 'Toute sa commune'], ['ZONE', 'RCSE (toute sa zone sanitaire)'], ['DEPARTEMENT', 'Département (lecture seule)']].map(o => h('option', { value: o[0], selected: o[0] === (e.Portee || '') }, o[1])))), blocFs, blocSv,
        h('div.champ.w2', h('label', u ? 'Nouveau mot de passe provisoire' : 'Mot de passe provisoire'), h('div', { style: 'display:flex;gap:8px' }, pw, h('button.btn.sec', { type: 'button', onclick: () => { mdp = U.mdpAlea(); pw.value = mdp; } }, 'Générer')),
          h('span.note', 'Envoyé par e-mail ; la personne devra le changer à la première connexion.'))),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        try { const r = await U.appel('saveUser', { id: u && u.ID, nom: e.Nom, prenom: e.Prenom, telephone: e.Telephone, role: e.Role, portee: e.Portee || '', responsable: e.Portee === 'RESP', fsId: e.FSId, serviceId: e.ServiceId, qualification: e.Qualification, email: e.Email, motDePasse: mdp });
          fermer(); if (r.mdp && !r.envoye) U.modale('Compte créé', h('p', 'E-mail non envoyé. Communiquez : ' + e.Telephone + ' / ' + r.mdp), f => [h('button.btn', { onclick: f }, 'Fermer')]); else U.toast(r.envoye ? 'Compte enregistré. Le mot de passe provisoire a été envoyé par e-mail.' : 'Compte enregistré.'); comptes(zone, opt); } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer')]);
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', focal ? h('h2', 'Acteurs de mon centre') : h('h1', 'Comptes'), h('p', 'Identifiants et mots de passe de tous les comptes. Les modifications faites ici ou directement dans l’onglet « Utilisateurs » du Google Sheet s’appliquent dans les deux sens.')), h('button.btn', { onclick: () => modifier(null) }, 'Nouveau compte')),
      users.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Nom', 'Identifiant (téléphone)', 'Mot de passe', 'Rôle', focal ? 'Service' : 'Formation sanitaire / service', 'État', ''].map(t => h('th', t)))),
        h('tbody', users.map(u => h('tr', h('td.auteur', U.personne((u.Prenom + ' ' + u.Nom).trim(), u.Photo)), h('td', u.Telephone), h('td', motDePasse(u)), h('td', h('span.badge' + (u.Role === 'ADMIN' ? '.bleu' : ''), u.Role === 'ACTEUR' ? (u.Portee === 'RESP' ? 'Surveillant / chef de service' : 'Agent') : (NOM_ROLE[u.Role] || u.Role))),
          h('td', focal ? (u.ServiceNom || 'Tout le centre') : (u.FSNom ? u.FSNom + ' (' + u.Commune + ')' + (u.ServiceNom ? ' — ' + u.ServiceNom : '') : '—')),
          h('td', u.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge.rouge', u.Actif === 'Attente' ? 'En attente' : 'Désactivé')),
          h('td.droite', h('button.btn.sec.petit', { onclick: () => modifier(u) }, 'Modifier'), ' ',
            u.ID === moi.ID ? null : [h('button.btn.sec.petit', { onclick: async () => { try { const r = await U.appel('setUserActif', { id: u.ID, actif: u.Actif !== 'Oui' }); if (r.mdp) U.modale('Compte accepté', h('p', r.envoye ? 'Le mot de passe provisoire a été envoyé par e-mail.' : 'E-mail non envoyé. Communiquez : ' + r.identifiant + ' / ' + r.mdp), f => [h('button.btn', { onclick: f }, 'Fermer')]); comptes(zone, opt); } catch (e) { U.toast(e.message, true); } } }, u.Actif === 'Oui' ? 'Désactiver' : u.Actif === 'Attente' ? 'Accepter' : 'Réactiver'), ' ',
              h('button.btn.danger.petit', { onclick: async () => { if (await U.confirmer('Supprimer définitivement le compte de ' + u.Prenom + ' ' + u.Nom + ' ?', 'Supprimer', true)) { try { await U.appel('deleteUser', { id: u.ID }); comptes(zone, opt); } catch (e) { U.toast(e.message, true); } } } }, 'Supprimer')])))))) : h('div.carte.vide', 'Aucun compte.'));
  }

  // ------------------------------------------------------------------ Comptes des agents : désactiver / réactiver
  async function agents(zone) {
    const { agents: liste } = await U.appel('listAgents', {});
    const changer = async (u, actif) => {
      const nom = (u.Prenom + ' ' + u.Nom).trim();
      if (!actif && !await U.confirmer('Désactiver le compte de ' + nom + ' ? Il ne pourra plus se connecter ni envoyer de fiche. Ses fiches déjà envoyées sont conservées.', 'Désactiver', true)) return;
      try { await U.envoyer('setAgentActif', { id: u.ID, actif }); U.toast(actif ? 'Compte réactivé.' : 'Compte désactivé.'); await agents(zone); } catch (e) { U.toast(e.message, true); }
    };
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Comptes des agents'), h('p', 'Désactivez le compte d’un agent qui n’est plus à son poste. Vous pouvez le réactiver.'))),
      liste.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Nom', 'Téléphone', 'Rôle', 'Formation sanitaire', 'Service ou unité', 'État', ''].map(t => h('th', t)))),
        h('tbody', liste.sort((a, b) => a.FSNom.localeCompare(b.FSNom) || String(a.Nom).localeCompare(String(b.Nom))).map(u => h('tr', h('td.auteur', U.personne((u.Prenom + ' ' + u.Nom).trim(), u.Photo)), h('td', String(u.Telephone)), h('td', u.Responsable ? 'Surveillant / chef de service' : 'Agent'), h('td', u.FSNom), h('td', u.ServiceNom || 'Tout le centre'),
          h('td', u.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge.rouge', 'Désactivé')),
          h('td.droite', h('button.btn.sec.petit', { type: 'button', onclick: () => changer(u, u.Actif !== 'Oui') }, u.Actif === 'Oui' ? 'Désactiver' : 'Réactiver'))))))) : h('div.carte.vide', 'Aucun compte d’agent.'));
  }

  // ------------------------------------------------------------------ Synthèse
  async function synthese(zone) {
    const ses = U.Session.get(), admin = ses.user.Role === 'ADMIN';
    const fsListe = admin ? await chargerFS() : [];
    const cur = U.semaineEpi(U.today());
    const etat = { annee: cur.annee, semaine: cur.semaine, semaineFin: cur.semaine, departement: '', zoneSanitaire: '', commune: '' };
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
    function rapportPdf(d) {
      const u = ses.user, fs = ses.fs || {};
      const cachet = (admin || ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(u.Portee) !== -1 ? u.Cachet : fs.Cachet) || '';
      let lieu = fs;
      if (admin) {
        const l = fsListe.filter(x => (!etat.departement || x.Departement === etat.departement) && (!etat.zoneSanitaire || x.ZoneSanitaire === etat.zoneSanitaire) && (!etat.commune || x.Commune === etat.commune));
        const un = (k, tous) => { const v = Array.from(new Set(l.map(x => x[k]).filter(Boolean))); return v.length === 1 ? v[0] : tous; };
        lieu = { Departement: etat.departement || un('Departement', 'Tous'), ZoneSanitaire: etat.zoneSanitaire || un('ZoneSanitaire', 'Toutes'), ZoneSigle: un('ZoneSigle', ''), Commune: etat.commune || un('Commune', 'Toutes'), Nom: 'Toutes' };
      } else if (u.Portee === 'DEPARTEMENT') lieu = { Departement: fs.Departement, ZoneSanitaire: 'Toutes', Commune: 'Toutes', Nom: 'Toutes' };
      else if (u.Portee === 'ZONE') lieu = { Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, ZoneSigle: fs.ZoneSigle, Commune: 'Toutes', Nom: 'Toutes' };
      Rapport.imprimer(d, { annee: etat.annee, semaine: etat.semaine, semaineFin: etat.semaineFin, fs: Object.assign({}, lieu, { Cachet: cachet }), soumis: { statut: 'Validé', validateur: u } });
    }
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Calcul…'));
      let r; try { r = await U.appel('synthese', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const d = Rapport.normaliser(r.data);
      corps.innerHTML = '';
      corps.append(h('div.compteurs', h('div.compteur', h('b', String(r.rapports)), h('span', 'rapports pris en compte')), h('div.compteur', h('b', String(r.fsActives)), h('span', 'formations sanitaires actives'))),
        h('div.syn-large', Rapport.vue(d, false).el), Rapport.resume(d),
        h('div.barre', { style: 'margin-top:14px' }, h('button.btn', { type: 'button', onclick: () => rapportPdf(d) }, 'Télécharger le rapport (PDF)'),
          admin && !(ses.user.Signature && ses.user.Cachet) ? h('a.petit', { href: '#/compte' }, 'Ajoutez votre signature et votre cachet dans « Mon compte »') : null,
          h('button.btn.sec', { onclick: async () => {
          try { const x = await U.appel('exportRapports', etat); const G = FicheSchemas.REPORT.groupes;
            const ent = ['Année', 'Semaine', 'Département', 'Zone sanitaire', 'Commune', 'Formation sanitaire', 'Maladie'];
            ['Suspects', 'Décès', 'Confirmés'].forEach(c => G.forEach(g => ent.push(c + ' ' + g)));
            U.telecharger('rapports_S' + etat.semaine + '-S' + etat.semaineFin + '_' + etat.annee + '.csv', U.csv([ent].concat(x.lignes.map(l => [l.Annee, l.Semaine, l.Departement, l.ZoneSanitaire, l.Commune, l.FS, l.Maladie].concat(l.S, l.D, l.C)))));
          } catch (e) { U.toast(e.message, true); } } }, 'Exporter les lignes (CSV pour Excel)')));
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Synthèse des rapports'), h('p', 'Total des rapports hebdomadaires sur une période et un territoire.'))),
      h('div.barre', { style: 'margin-bottom:14px' }, an, h('span.muet', 'de'), debut, h('span.muet', 'à'), fin, admin ? filtres(fsListe, etat, charger) : null), corps);
    charger();
  }

  return { suivi, formationsSanitaires, zonesSanitaires, comptes, equipe, agents, synthese, selecteurSemaine, filtres };
})();
