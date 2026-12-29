/* Impression des fiches de notification : mise en page papier, champs non renseignés laissés en pointillés pour l'écriture manuscrite. */
const Impression = (function () {
  'use strict';
  const { h } = U, LIB = { M: 'Masculin', F: 'Féminin' };
  const opt = o => Array.isArray(o) ? o : [o, o];
  const vide = () => h('span.pointilles', ' ');

  function valeur(f, d, ctx) {
    const v = f.k === 'dateNaissance' && d.dateEstimee ? '' : d[f.k];
    const nonVide = v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length);
    switch (f.t) {
      case 'note': return h('span.note-imp', f.l);
      case 'radio': case 'multi': {
        const coches = f.t === 'multi' ? (Array.isArray(v) ? v : []) : [v];
        return h('span.cases', f.o.map(o => { const [val, lib] = opt(o); return h('span.case', (coches.indexOf(val) !== -1 ? '☒ ' : '☐ ') + (LIB[lib] || lib)); }));
      }
      case 'ouinon': return h('span.cases', f.o.map(o => h('span.case', o + ' : ' + ((d[f.k] || []).indexOf(o) !== -1 ? '☒ Oui ☐ Non' : (d[f.k + 'Non'] || []).indexOf(o) !== -1 ? '☐ Oui ☒ Non' : '☐ Oui ☐ Non'))));
      case 'contacts': return tableContacts(d);
      case 'produits': return h('table.imp-tab', h('tbody', (d.produits || []).map((p, i) => h('tr', h('th', String(i + 1)), h('td', ['type', 'nom', 'fabricant', 'lot', 'voie', 'posologie', 'indication', 'motif', 'quantite', 'condition', 'acquisition'].map(k => p[k]).filter(x => x).join(' · '))))));
      case 'gps': return h('span', 'Longitude : ' + (d.gpsLon || '…………………') + '   Latitude : ' + (d.gpsLat || '…………………'));
      case 'matrix': {
        const m = d[f.k] || {};
        return h('table.imp-tab', h('thead', h('tr', h('th'), f.cols.map(c => h('th', c.l)))), h('tbody', f.rows.map(r => h('tr', h('th', r), f.cols.map(c => h('td', (m[r] || {})[c.k] || ''))))));
      }
      case 'table': {
        const rows = Array.isArray(v) ? v : [];
        return h('table.imp-tab', h('thead', h('tr', h('th', 'N°'), f.cols.map(c => h('th', c.l)))), h('tbody', Array.from({ length: f.nb || 5 }, (_, i) => h('tr', h('th', String(i + 1)), f.cols.map(c => { const x = (rows[i] || {})[c.k] || ''; return h('td', f.cols.length && c.type === 'date' ? U.fmtDate(x) : x); })))));
      }
      case 'date': return nonVide ? h('span.val', U.fmtDate(v)) : vide();
      case 'select': {
        if (!nonVide) return vide();
        if (f.src === 'pfaCases') { const c = (ctx.pfaCases || []).find(x => x.ID === v); return h('span.val', c ? (c.Patient || '') + ' (' + v + ')' : v); }
        const o = (f.o || []).map(opt).find(x => String(x[0]) === String(v)); return h('span.val', o ? o[1] : String(v));
      }
      default: return nonVide ? h('span.val', String(v)) : vide();
    }
  }

  function tableContacts(d) {
    const l = d.contacts || [], plus = (v, a) => v === 'Autre' && a ? a : v || '';
    return h('table.imp-tab.imp-contacts', h('thead', h('tr', ['N°', 'Nom et prénom', 'Âge', 'Sexe', 'Téléphone', 'Commune / arrondissement', 'Lien avec le patient', 'Dernier contact (jours)', 'Type(s) de contact'].map(t => h('th', t)))),
      h('tbody', Array.from({ length: Math.max(l.length, 8) }, (_, i) => { const c = l[i] || {};
        return h('tr', [String(i + 1), c.nom, c.age, c.sexe, c.tel, [c.commune, c.paysAutre || c.pays, c.arrondissement].filter(x => x).join(' / '), plus(c.lien, c.lienAutre), c.jours, (c.types || []).map(t => plus(t, c.typeAutre)).join(', ')].map(v => h('td', v === undefined || v === null ? '' : String(v)))); })));
  }
  // Liste des contacts d'un cas : document à part, A4 paysage
  function contacts(d, ctx) {
    const fs = (ctx || {}).fs || {}, u = (ctx || {}).user || {};
    let zone = document.getElementById('zone-impression'); if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-contacts',
      h('div.entete-rapport', h('div.ministere', h('b', 'MINISTÈRE DE LA SANTÉ'), h('span', 'RÉPUBLIQUE DU BÉNIN')), h('h2.titre-rapport', 'LISTE DES CONTACTS — FIÈVRE HÉMORRAGIQUE VIRALE')),
      h('p', h('b', 'Cas : '), ((d.nom || '') + ' ' + (d.prenoms || '')).trim(), '   ', h('b', 'Type de FHV : '), d.typeFhv === 'Autre FHV' ? d.typeFhvAutre || '' : d.typeFhv || '', '   ', h('b', 'Début des signes : '), d.dateDebut ? U.fmtDate(d.dateDebut) : ''),
      h('p', h('b', 'Formation sanitaire : '), fs.Nom || '', '   ', h('b', 'Commune : '), fs.Commune || '', '   ', h('b', 'Date de notification : '), d.dateNotification ? U.fmtDate(d.dateNotification) : ''),
      tableContacts(d),
      h('p', h('b', 'Établie par : '), d.notifNom || ((u.Prenom || '') + ' ' + (u.Nom || '')).trim())));
    document.body.appendChild(zone); document.body.classList.add('impr');
    U.imprimerSous(U.nomPdf('Liste des contacts', { structure: fs.Nom }), 150);
  }

  // d : données déjà saisies ({} pour une fiche vierge à remplir à la main)
  function fiche(schema, d, ctx) {
    d = d || {}; ctx = ctx || {};
    const fs = ctx.fs || {}, u = ctx.user || {};
    const sections = schema.sections.map(sec => h('section.imp-section',
      h('h3', sec.titre),
      h('div.imp-grille', sec.champs.map(f => {
        if (f.t === 'note') return h('div.imp-champ.w4', valeur(f, d, ctx));
        const large = ['radio', 'multi', 'gps', 'matrix', 'table', 'area', 'ouinon', 'contacts', 'produits'].indexOf(f.t) !== -1;
        return h('div.imp-champ.w' + (large ? 4 : (f.w || 1)), h('span.lib', f.l + (large ? '' : ' :')), ' ', valeur(f, d, ctx));
      }))));
    const nom = ((u.Prenom || '') + ' ' + (u.Nom || '')).trim();
    return h('div.fiche-imp',
      h('div.entete-rapport', h('div.ministere', h('b', 'MINISTÈRE DE LA SANTÉ'), h('span', 'RÉPUBLIQUE DU BÉNIN')),
        h('h2.titre-rapport', schema.titre.toUpperCase()), h('p.ligne-id', 'Fiche ' + schema.code + ' — À conserver au niveau de la zone sanitaire')),
      h('p.ligne-id', h('b', 'Formation sanitaire : '), fs.Nom || '………………………', '   ', h('b', 'Commune : '), fs.Commune || '………………………', '   ', h('b', 'Zone sanitaire : '), fs.ZoneSanitaire || '………………………', '   ', h('b', 'Département : '), fs.Departement || '………………………'),
      sections,
      FichePapier.resumeLabo(d) ? h('p.ligne-id', h('b', 'Laboratoire : '), FichePapier.resumeLabo(d)) : null,
      h('div.signatures', h('div', h('p', h('b', 'Notificateur : signature et cachet')), U.visa(u.Signature, fs.Cachet, false))));
  }

  function imprimer(schema, donnees, ctx) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-fiche', fiche(schema, donnees, ctx)));
    document.body.appendChild(zone); document.body.classList.add('impr');
    U.imprimerSous(U.nomPdf('Fiche de notification', { structure: (ctx.fs || {}).Nom }), 120);
  }
  // Imprime un bloc quelconque (ex. rapport d'investigation) en page A4 portrait
  function noeud(el, nom) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-fiche', el));
    document.body.appendChild(zone); document.body.classList.add('impr');
    U.imprimerSous(nom || U.nomPdf('Analyse'), 150);
  }
  // Imprime le rapport d'investigation (canevas ANSSP/DSER/SSIM) : couverture puis sections, A4 portrait
  function canevas(el, nom) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-inv', el));
    document.body.appendChild(zone); document.body.classList.add('impr');
    U.imprimerSous(nom || U.nomPdf('Rapport d’investigation'), 250);
  }
  return { imprimer, fiche, noeud, canevas, contacts };
})();
window.addEventListener('afterprint', () => { document.body.classList.remove('impr'); });
