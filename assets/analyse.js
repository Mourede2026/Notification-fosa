/* Analyse des données : tableau croisé, diagrammes, export, requêtes enregistrées. */
const Analyse = (function () {
  'use strict';
  const FS = FicheSchemas;
  const COUL = ['#0f6b4f','#2e75b6','#e0a800','#d7191c','#7b4fa3','#e8702a','#17a2b8','#8c6d46','#e83e8c','#6c757d'];
  const AGES = ['0 < 1 an','1-4 ans','5-14 ans','15-24 ans','25-49 ans','50 ans et +'];
  const age = a => a === '' || a === null || a === undefined ? '' : AGES[a < 1 ? 0 : a < 5 ? 1 : a < 15 ? 2 : a < 25 ? 3 : a < 50 ? 4 : 5];
  const SECT = { mal: 'Maladies', dec: 'Décès', pal: 'Paludisme', fl: 'Flambées' }, IND = { S: 'Suspects', D: 'Décès', C: 'Confirmés' };
  const QUATRE = [['< 5 ans','M'],['< 5 ans','F'],['5 ans et +','M'],['5 ans et +','F']];
  const CLE = () => 'notif_requetes:' + U.Session.get().user.ID;
  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE())) || {}; } catch (e) { return {}; } };
  const sem = s => 'S' + String(s).padStart(2, '0');

  function preparer(source, lignes) {
    const labels = {};
    const commun = r => ({ 'Année': r.Annee, 'Semaine': r.Annee + '-' + sem(r.Semaine), 'Département': r.Departement, 'Zone sanitaire': r.ZoneSanitaire, 'Commune (structure)': r.Commune, 'Formation sanitaire': r.FSNom });
    if (source === 'rapports') {
      const out = [];
      lignes.forEach(r => (function plat(o, ch) {
        if (Array.isArray(o) && o.length === 4) return o.forEach((v, i) => ajoute(ch, v, QUATRE[i]));
        if (o && typeof o === 'object') return Object.keys(o).forEach(k => plat(o[k], ch.concat(k)));
        ajoute(ch, o);
        function ajoute(c, v, q) { if (!Number(v)) return; out.push(Object.assign(commun(r), { 'Section': SECT[c[0]] || c[0], 'Rubrique': c[1] || '', 'Indicateur': c.slice(2).map(k => IND[k] || k).join(' ') || 'Nombre', 'Tranche d’âge': q ? q[0] : '', 'Sexe': q ? q[1] : '', _n: Number(v) })); }
      })(r.Donnees, []));
      return out;
    }
    Object.values(FS.SCHEMAS).forEach(s => (s.sections || []).forEach(x => x.champs.forEach(c => { if (c.k && !labels[c.k]) labels[c.k] = c.l; })));
    return lignes.map(r => {
      const o = Object.assign(commun(r), { 'Mois': String(r.DateNotification).slice(0, 7), 'Service': r.ServiceNom, 'Type de fiche': (FS.SCHEMAS[r.Type] || {}).court || r.Type, 'Maladie / événement': r.Maladie, 'Classification': r.Statut, 'Sexe': r.Sexe, 'Tranche d’âge': age(r.AgeAns), 'Décès': r.Deces, _n: 1 });
      Object.keys(r.Donnees).forEach(k => { if (!labels[k] || /^(sexe|ageAns|ageMois|ageJours)$/.test(k)) return; let l = labels[k]; if (o[l] !== undefined) l += ' (fiche)'; o[l] = r.Donnees[k]; });
      return o;
    });
  }
  const valeurs = v => Array.isArray(v) ? (v.length ? v : ['(vide)']) : [v === '' || v === undefined || v === null ? '(vide)' : String(v)];
  const tri = l => l.sort((a, b) => AGES.indexOf(a) - AGES.indexOf(b) || a.localeCompare(b, 'fr', { numeric: true }));

  function croiser(data, q) {
    const cases = {}, L = new Set(), C = new Set(); let total = 0;
    data.filter(d => q.filtres.every(f => !f.v || !f.val || valeurs(d[f.v]).indexOf(f.val) !== -1)).forEach(d => {
      total += d._n;
      valeurs(d[q.l]).forEach(a => (q.l2 ? valeurs(d[q.l2]) : ['']).forEach(a2 => (q.c ? valeurs(d[q.c]) : ['Total']).forEach(b => {
        const k = q.l2 ? a + ' › ' + a2 : a; L.add(k); C.add(b); cases[k + '|' + b] = (cases[k + '|' + b] || 0) + d._n;
      })));
    });
    return { L: tri([...L]), C: tri([...C]), n: (a, b) => cases[a + '|' + b] || 0, total };
  }

  const svg = (w, h, corps) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="background:#fff;font:12px sans-serif">' + corps + '</svg>';
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const txt = (x, y, s, a) => '<text x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + esc(s) + '</text>';
  const rect = (x, y, w, h, i) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + COUL[i % 10] + '"/>';
  const legende = (noms, y) => noms.map((n, i) => rect(10 + (i % 3) * 240, y + Math.floor(i / 3) * 18, 10, 10, i) + txt(25 + (i % 3) * 240, y + 9 + Math.floor(i / 3) * 18, String(n).slice(0, 34))).join('');
  function graphique(type, t) {
    const somme = a => t.C.reduce((s, b) => s + t.n(a, b), 0);
    if (type === 'camembert') {
      let l = t.L.map(a => [a, somme(a)]).sort((x, y) => y[1] - x[1]);
      if (l.length > 10) l = l.slice(0, 9).concat([['Autres', l.slice(9).reduce((s, x) => s + x[1], 0)]]);
      const tot = l.reduce((s, x) => s + x[1], 0); let a = -Math.PI / 2;
      const parts = l.map((x, i) => {
        if (x[1] === tot) return '<circle cx="360" cy="150" r="140" fill="' + COUL[i] + '"/>';
        const b = a + 2 * Math.PI * x[1] / tot, pt = g => (360 + 140 * Math.cos(g)) + ' ' + (150 + 140 * Math.sin(g));
        const p = '<path d="M360 150L' + pt(a) + 'A140 140 0 ' + (b - a > Math.PI ? 1 : 0) + ' 1 ' + pt(b) + 'Z" fill="' + COUL[i] + '"/>'; a = b; return p;
      }).join('');
      return svg(720, 310 + Math.ceil(l.length / 3) * 18, parts + legende(l.map(x => x[0] + ' : ' + x[1] + ' (' + Math.round(100 * x[1] / tot) + ' %)'), 305));
    }
    const leg = Math.ceil(t.C.length / 3) * 18;
    if (type === 'courbe') {
      const max = Math.max(1, ...t.L.map(a => Math.max(...t.C.map(b => t.n(a, b))))), x = i => 50 + i * 650 / Math.max(1, t.L.length - 1), y = v => 270 - v * 250 / max, pas = Math.ceil(t.L.length / 10);
      return svg(720, 310 + leg, txt(44, 24, max, 'end') + txt(44, 274, 0, 'end') + '<path d="M50 20V270H710" fill="none" stroke="#999"/>' +
        t.C.map((b, j) => '<polyline fill="none" stroke-width="2" stroke="' + COUL[j % 10] + '" points="' + t.L.map((a, i) => x(i) + ',' + y(t.n(a, b))).join(' ') + '"/>' + t.L.map((a, i) => '<circle r="3" fill="' + COUL[j % 10] + '" cx="' + x(i) + '" cy="' + y(t.n(a, b)) + '"/>').join('')).join('') +
        t.L.map((a, i) => i % pas ? '' : txt(x(i), 288, a.slice(0, 12), 'middle')).join('') + legende(t.C, 300));
    }
    const max = Math.max(1, ...t.L.map(somme));
    return svg(720, t.L.length * 24 + 20 + leg, t.L.map((a, i) => {
      let x = 220;
      return txt(212, i * 24 + 20, a.slice(0, 34), 'end') + t.C.map((b, j) => { const w = t.n(a, b) * 450 / max, r = w ? rect(x, i * 24 + 7, w, 18, j) : ''; x += w; return r; }).join('') + txt(x + 5, i * 24 + 20, somme(a));
    }).join('') + legende(t.C, t.L.length * 24 + 14));
  }

  function ecran(zone) {
    const h = U.h, u = U.Session.get().user, an = U.semaineEpi(U.today()).annee;
    const q = { source: 'fiches', a1: an, a2: an, s1: 1, s2: 52, l: 'Maladie / événement', l2: '', c: 'Tranche d’âge', filtres: [{}, {}, {}], vue: 'tableau', pct: '' };
    let data = [], charge = '';
    const haut = h('div.carte'), res = h('div.carte');
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Analyse des données'), h('p', 'Uniquement les données auxquelles votre compte a accès.'))), haut, res);
    const sel = (lib, val, opts, fn) => { const s = h('select', { onchange: e => fn(e.target.value) }, opts.map(o => { const p = Array.isArray(o) ? o : [o, o]; return h('option', { value: p[0] }, p[1]); })); s.value = val; return h('div.champ', h('label', lib), s); };
    async function actualiser() {
      const src = q.source === 'rapports' ? 'rapports' : 'fiches', k = [src, q.a1, q.a2].join('|');
      if (k !== charge) {
        res.textContent = 'Chargement…';
        try { const r = await U.appel('analyse', { source: src, anneeDebut: q.a1, anneeFin: q.a2 }); data = preparer(src, r.lignes); charge = k; }
        catch (e) { res.textContent = e.message; return; }
      }
      dessiner();
    }
    function dessiner() {
      const type = FS.SCHEMAS[q.source] ? FS.SCHEMAS[q.source].court : '';
      const base = data.filter(d => { const s = +String(d['Semaine']).split('-S')[1]; return s >= q.s1 && s <= q.s2 && (!type || d['Type de fiche'] === type); });
      const vars = [...new Set(base.reduce((l, d) => l.concat(Object.keys(d)), []))].filter(k => k !== '_n');
      const choix = [['', '—']].concat(vars);
      const change = k => v => { q[k] = /^[as][12]$/.test(k) ? +v : v; if (k === 'source') { q.l = v === 'rapports' ? 'Rubrique' : 'Maladie / événement'; q.l2 = ''; q.filtres = v === 'rapports' ? [{ v: 'Section', val: 'Maladies' }, { v: 'Indicateur', val: 'Suspects' }, {}] : [{}, {}, {}]; } actualiser(); };
      const sources = [['fiches', 'Toutes les fiches (données détaillées)']].concat(u.Role === 'SPSMEH' ? [] : [['rapports', 'Rapports hebdomadaires validés (agrégées)']], Object.values(FS.SCHEMAS).map(s => [s.id, 'Fiche : ' + s.court]));
      const annees = [0, 1, 2, 3].map(i => an - i), semaines = Array.from({ length: 52 }, (x, i) => [i + 1, 'S' + (i + 1)]);
      const mem = lire();
      haut.innerHTML = '';
      haut.append(h('div.grille', { style: 'grid-template-columns:repeat(auto-fit,minmax(170px,1fr))' },
        sel('Source', q.source, sources, change('source')), sel('De l’année', q.a1, annees, change('a1')), sel('à l’année', q.a2, annees, change('a2')), sel('De la semaine', q.s1, semaines, change('s1')), sel('à la semaine', q.s2, semaines, change('s2')),
        sel('Lignes', q.l, vars, change('l')), sel('Sous-lignes', q.l2, choix, change('l2')), sel('Colonnes', q.c, choix, change('c')),
        q.filtres.map((f, i) => [sel('Filtre ' + (i + 1), f.v || '', choix, v => { q.filtres[i] = { v }; dessiner(); }),
          sel('Valeur ' + (i + 1), f.val || '', [['', 'Toutes']].concat(f.v ? tri([...new Set(base.reduce((l, d) => l.concat(valeurs(d[f.v])), []))]) : []), v => { f.val = v; dessiner(); })]),
        sel('Affichage', q.vue, [['tableau', 'Tableau croisé'], ['batons', 'Diagramme en bâtons'], ['courbe', 'Courbe'], ['camembert', 'Camembert']], change('vue')),
        sel('Pourcentages', q.pct, [['', 'Effectifs'], ['l', '% en ligne'], ['c', '% en colonne'], ['t', '% du total']], change('pct'))),
        h('div.barre', { style: 'margin-top:10px' },
          h('button.btn.sec.petit', { type: 'button', onclick: () => { const nom = h('input', { type: 'text' }); U.modale('Enregistrer la requête', h('div.champ', h('label', 'Nom'), nom), f => [h('button.btn', { type: 'button', onclick: () => { if (!nom.value.trim()) return; mem[nom.value.trim()] = q; try { localStorage.setItem(CLE(), JSON.stringify(mem)); } catch (e) { U.toast('Enregistrement impossible sur cet appareil.', true); } f(); dessiner(); } }, 'Enregistrer')]); } }, 'Enregistrer la requête'),
          Object.keys(mem).length ? sel('Mes requêtes', '', [['', '—']].concat(Object.keys(mem)), v => { if (v) { Object.assign(q, JSON.parse(JSON.stringify(mem[v]))); actualiser(); } }) : null));
      const t = croiser(base, q);
      res.innerHTML = '';
      if (!t.L.length) { res.append(h('div.vide', 'Aucune donnée pour ces critères.')); return; }
      const sl = a => t.C.reduce((s, b) => s + t.n(a, b), 0), sc = b => t.L.reduce((s, a) => s + t.n(a, b), 0), tout = t.L.reduce((s, a) => s + sl(a), 0);
      const fmt = (v, l, c) => q.pct ? Math.round(1000 * v / ({ l, c, t: tout }[q.pct] || 1)) / 10 + ' %' : v;
      const lignes = [[q.l + (q.l2 ? ' › ' + q.l2 : '')].concat(t.C, q.c ? ['Total'] : [])]
        .concat(t.L.map(a => [a].concat(t.C.map(b => fmt(t.n(a, b), sl(a), sc(b))), q.c ? [fmt(sl(a), sl(a), tout)] : [])))
        .concat([['Total'].concat(t.C.map(b => fmt(sc(b), tout, sc(b))), q.c ? [fmt(tout, tout, tout)] : [])]);
      const multiple = [q.l, q.l2, q.c].some(v => v && base.some(d => Array.isArray(d[v])));
      const dessin = h('div', { html: q.vue === 'tableau' ? '' : graphique(q.vue, t) });
      res.append(h('p.petit.muet', (q.source === 'rapports' ? 'Source : rapports hebdomadaires validés' : 'Source : fiches de notification (cas exclus compris, filtrables par Classification)') + ' · Total : ' + t.total + (multiple ? ' · variable à réponses multiples : les totaux peuvent dépasser le nombre de fiches' : '')),
        q.vue === 'tableau' ? h('div.defil', h('table.liste', h('tbody', lignes.map((l, i) => h('tr', l.map((v, j) => h(i && j ? 'td' : 'th', String(v)))))))) : dessin,
        h('div.barre', { style: 'margin-top:10px' }, h('button.btn', { type: 'button', onclick: () => U.telecharger('Analyse.csv', U.csv(lignes)) }, 'Télécharger (Excel)'),
          q.vue === 'tableau' ? null : h('button.btn.sec', { type: 'button', onclick: () => { const s = dessin.querySelector('svg'), v = s.viewBox.baseVal, img = new Image();
            img.onload = () => { const c = h('canvas', { width: v.width * 2, height: v.height * 2 }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); h('a', { href: c.toDataURL(), download: 'Diagramme.png' }).click(); };
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.outerHTML.replace('width="100%"', 'width="' + v.width + '" height="' + v.height + '"')); } }, 'Télécharger l’image')));
    }
    actualiser();
  }
  return { ecran };
})();
