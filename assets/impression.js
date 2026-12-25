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

  // d : données déjà saisies ({} pour une fiche vierge à remplir à la main)
  function fiche(schema, d, ctx) {
    d = d || {}; ctx = ctx || {};
    const fs = ctx.fs || {}, u = ctx.user || {};
    const sections = schema.sections.map(sec => h('section.imp-section',
      h('h3', sec.titre),
      h('div.imp-grille', sec.champs.map(f => {
        if (f.t === 'note') return h('div.imp-champ.w4', valeur(f, d, ctx));
        const large = ['radio', 'multi', 'gps', 'matrix', 'table', 'area'].indexOf(f.t) !== -1;
        return h('div.imp-champ.w' + (large ? 4 : (f.w || 1)), h('span.lib', f.l + (large ? '' : ' :')), ' ', valeur(f, d, ctx));
      }))));
    const nom = ((u.Prenom || '') + ' ' + (u.Nom || '')).trim();
    return h('div.fiche-imp',
      h('div.entete-rapport', h('div.ministere', h('b', 'MINISTÈRE DE LA SANTÉ'), h('span', 'RÉPUBLIQUE DU BÉNIN')),
        h('h2.titre-rapport', schema.titre.toUpperCase()), h('p.ligne-id', 'Fiche ' + schema.code + ' — À conserver au niveau de la zone sanitaire')),
      h('p.ligne-id', h('b', 'Formation sanitaire : '), fs.Nom || '………………………', '   ', h('b', 'Commune : '), fs.Commune || '………………………', '   ', h('b', 'Zone sanitaire : '), fs.ZoneSanitaire || '………………………', '   ', h('b', 'Département : '), fs.Departement || '………………………'),
      sections,
      FichePapier.resumeLabo(d) ? h('p.ligne-id', h('b', 'Laboratoire : '), FichePapier.resumeLabo(d)) : null,
      h('div.signatures', h('div', h('p', h('b', 'Nom et prénom du notificateur : '), d.notifNom || nom || '………………………………'), h('p', h('b', 'Signature : '), u.Signature ? h('img.sceau', { src: u.Signature, alt: 'Signature' }) : '………………………………')),
        h('div.cachet', h('p', h('b', 'Cachet du centre')), fs.Cachet ? h('img.sceau.grand', { src: fs.Cachet, alt: 'Cachet' }) : h('div.cachet-vide'))));
  }

  function imprimer(schema, donnees, ctx) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-fiche', fiche(schema, donnees, ctx)));
    document.body.appendChild(zone); document.body.classList.add('impr');
    setTimeout(() => window.print(), 120);
  }
  // Imprime un bloc quelconque (ex. rapport d'investigation) en page A4 portrait
  function noeud(el) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-fiche', el));
    document.body.appendChild(zone); document.body.classList.add('impr');
    setTimeout(() => window.print(), 150);
  }
  // Imprime le rapport d'investigation (canevas ANSSP/DSER/SSIM) : couverture puis sections, A4 portrait
  function canevas(el) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-inv', el));
    document.body.appendChild(zone); document.body.classList.add('impr');
    setTimeout(() => window.print(), 250);
  }
  return { imprimer, fiche, noeud, canevas };
})();
window.addEventListener('afterprint', () => { document.body.classList.remove('impr'); });
