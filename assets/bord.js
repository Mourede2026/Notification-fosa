/* Tableau de bord (promptitude / complétude), archives par semaine et courbes épidémiques. */
const Bord = (function () {
  'use strict';
  const { h } = U;
  const role = () => U.Session.get().user.Role;
  const optAnnees = (sel) => { const c = U.semaineEpi(U.today()).annee; return [c, c - 1, c - 2, c - 3].map(a => h('option', { value: a, selected: a === sel }, 'Année ' + a + (a === c ? ' (en cours)' : ''))); };
  // ‹ année ▾ › : l'année affichée reste visible, les flèches mènent aux années antérieures
  function choixAnnee(annee, changer) {
    const sel = h('select', { 'aria-label': 'Année', onchange: e => aller(+e.target.value) }, optAnnees(annee));
    const prec = h('button.fleche', { type: 'button', 'aria-label': 'Année précédente', onclick: () => aller(+sel.value - 1) }, '‹');
    const suiv = h('button.fleche', { type: 'button', 'aria-label': 'Année suivante', onclick: () => aller(+sel.value + 1) }, '›');
    const bornes = () => { const l = [...sel.options].map(o => +o.value); prec.disabled = +sel.value <= Math.min(...l); suiv.disabled = +sel.value >= Math.max(...l); };
    function aller(a) { sel.value = a; bornes(); changer(a); }
    sel.value = annee; bornes();
    return h('div.choix-annee', prec, sel, suiv);
  }
  const pct = (a, b) => b ? Math.round(100 * a / b) : null;
  const fmtPct = v => v === null ? '—' : v + ' %';

  // ------------------------------------------------------------ Tableau de bord
  // Export Excel : bibliothèque chargée à la demande
  async function chargerExcel() {
    if (!window.ExcelJS) await new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'; sc.onload = ok; sc.onerror = () => ko(new Error('Connexion internet requise pour créer le fichier Excel.')); document.head.appendChild(sc); });
  }
  async function telecharger(wb, nom) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()])); a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  }

  // Export Excel avec couleurs et mise en forme (bibliothèque chargée à la demande)
  async function excel(semaines, groupes) {
    await chargerExcel();
    const annee = +(document.querySelector('[aria-label="Année"]') || {}).value || new Date().getFullYear();
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Promptitude', { views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
    const n = semaines.length, fin = n + 4, CODE = { P: ['T', 'FF00B050'], T: ['R', 'FFFFFF00'], M: ['N', 'FFFF0000'], E: ['', 'FFC9CED1'] };
    const fond = (c, a) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: a } }; };
    const col = i => ws.getColumn(i).letter;
    ws.getColumn(1).width = 5; ws.getColumn(2).width = 34; for (let i = 3; i <= n + 2; i++) ws.getColumn(i).width = 5; ws.getColumn(n + 3).width = ws.getColumn(fin).width = 16;
    const titre = (l, texte) => { ws.mergeCells(l, 1, l, fin); const c = ws.getCell(l, 1); c.value = texte; c.font = { bold: true, size: 13 }; c.alignment = { horizontal: 'center' }; };
    titre(1, 'TABLEAU DE PROMPTITUDE ET DE COMPLÉTUDE ' + annee); titre(2, 'Semaine Epidémiologique');
    const mois = semaines.map(s => new Date(new Date(U.bornes(annee, s).debut).getTime() + 3 * 864e5).toLocaleDateString('fr-FR', { month: 'long' }));
    for (let i = 0, d = 0; i <= n; i++) if (i === n || mois[i] !== mois[d]) { if (i - d > 1) ws.mergeCells(3, d + 3, 3, i + 2); ws.getCell(3, d + 3).value = mois[d]; d = i; }
    ws.getRow(4).values = ['N°', 'FORMATIONS SANITAIRES', ...semaines, 'Promptitude (%)', 'Complétude (%)'];
    const rang = (vals, gras) => { const row = ws.addRow(vals); row.font = { bold: !!gras }; return row; };
    const taux = (ls, k, i) => { const c = [].concat(...ls.map(l => i === undefined ? l.cells : [l.cells[i]])).filter(x => x !== 'E'); return c.length ? Math.round(c.filter(x => x === 'P' || (k && x === 'T')).length * 100 / c.length) : ''; };
    const totaux = (nom, ls) => [0, 1].forEach(k => { const row = rang(['', (k ? 'Complétude ' : 'Promptitude ') + nom, ...semaines.map((s, i) => taux(ls, k, i))], true); row.getCell(n + 3 + k).value = taux(ls, k); row.eachCell({ includeEmpty: true }, c => fond(c, 'FFFBE3D5')); });
    let num = 0;
    groupes.forEach(g => {
      if (g.nom) { const row = rang(['', g.nom.toUpperCase()], true); fond(row.getCell(2), 'FFF1F1F1'); }
      g.lignes.forEach(l => {
        const row = rang([++num, l.nom, ...l.cells.map(c => CODE[c][0])]), plage = col(3) + row.number + ':' + col(n + 2) + row.number;
        l.cells.forEach((c, i) => { const cel = row.getCell(i + 3); fond(cel, CODE[c][1]); cel.font = { color: { argb: CODE[c][1] } }; }); // lettre de la couleur du fond : invisible, les calculs restent
        row.getCell(n + 3).value = { formula: 'IFERROR(ROUND(COUNTIF(' + plage + ',"T")*100/COUNTA(' + plage + '),0),"")', result: taux([l], 0) };
        row.getCell(fin).value = { formula: 'IFERROR(ROUND((COUNTIF(' + plage + ',"T")+COUNTIF(' + plage + ',"R"))*100/COUNTA(' + plage + '),0),"")', result: taux([l], 1) };
      });
      if (g.nom) totaux(g.nom, g.lignes);
    });
    totaux('globale', [].concat(...groupes.map(g => g.lignes)));
    ws.eachRow(row => { if (row.number > 2) for (let i = 1; i <= fin; i++) { const c = row.getCell(i); c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }; if (i !== 2) c.alignment = { horizontal: 'center' }; if (row.number < 5) { fond(c, 'FFFBE3D5'); c.font = { bold: true }; } } });
    ws.addRow([]); rang(['', 'SYNTHÈSE PAR COMMUNE', 'Prompt. (%)', '', '', 'Compl. (%)'], true);
    groupes.filter(g => g.nom).concat({ nom: 'GLOBAL', lignes: [].concat(...groupes.map(g => g.lignes)) }).forEach(g => { const row = rang(['', g.nom, taux(g.lignes, 0), '', '', taux(g.lignes, 1)]); ws.mergeCells(row.number, 3, row.number, 5); ws.mergeCells(row.number, 6, row.number, 8); });
    await telecharger(wb, 'Promptitude_Completude_' + annee + '.xlsx');
  }

  // ------------------------------------------------------------ Compte département : par zone sanitaire
  const INDIC = ['Promptitude', 'Complétude'];
  const somme = cases => cases.reduce((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]);
  const tauxZone = (c, k) => pct(c[k ? 1 : 2], c[0]); // k = 0 : promptitude ; 1 : complétude
  const niveau = v => v === null ? 'vide' : v >= 80 ? 'ok' : v >= 50 ? 'moyen' : 'bas';
  const COUL_NIVEAU = { ok: '#00b050', moyen: '#ffff00', bas: '#ff0000', vide: '#c9ced1' };
  // Deux rangs par zone (promptitude, complétude), puis deux rangs pour le département
  function rangsZones(r) {
    const total = { nom: 'Département', total: true, cells: r.semaines.map((s, i) => somme(r.lignes.map(l => l.cells[i]))) };
    return r.lignes.concat(total).map((l, z) => ({ nom: l.nom, total: !!l.total, n: l.total ? '' : z + 1,
      rangs: [0, 1].map(k => ({ lib: INDIC[k], semaines: l.cells.map(c => tauxZone(c, k)), cumul: tauxZone(somme(l.cells), k) })) }));
  }
  async function excelZones(r, annee) {
    await chargerExcel();
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Zones sanitaires', { views: [{ state: 'frozen', xSplit: 2, ySplit: 3 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
    const n = r.semaines.length, fin = n + 4;
    ws.getColumn(1).width = 5; ws.getColumn(2).width = 40; for (let i = 3; i <= n + 2; i++) ws.getColumn(i).width = 5; ws.getColumn(n + 3).width = ws.getColumn(fin).width = 16;
    [['TABLEAU DE PROMPTITUDE ET DE COMPLÉTUDE ' + annee + ' — DÉPARTEMENT ' + r.departement], ['Zones sanitaires, par semaine épidémiologique (%)']].forEach(([t], i) => { ws.mergeCells(i + 1, 1, i + 1, fin); const c = ws.getCell(i + 1, 1); c.value = t; c.font = { bold: true, size: 13 }; c.alignment = { horizontal: 'center' }; });
    ws.getRow(3).values = ['N°', 'ZONES SANITAIRES', ...r.semaines, 'Promptitude (%)', 'Complétude (%)'];
    ws.getRow(3).font = { bold: true };
    rangsZones(r).forEach(z => z.rangs.forEach((g, k) => {
      const row = ws.addRow([z.n, z.nom + ' — ' + g.lib, ...g.semaines.map(v => v === null ? '' : v), k ? '' : (g.cumul === null ? '' : g.cumul), k ? (g.cumul === null ? '' : g.cumul) : '']);
      if (z.total) row.font = { bold: true };
      g.semaines.forEach((v, i) => { row.getCell(i + 3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COUL_NIVEAU[niveau(v)].slice(1).toUpperCase() } }; });
    }));
    ws.eachRow(row => { if (row.number > 2) for (let i = 1; i <= fin; i++) { const c = row.getCell(i); c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }; if (i !== 2) c.alignment = { horizontal: 'center' }; } });
    await telecharger(wb, 'Promptitude_Completude_Zones_' + annee + '.xlsx');
  }
  const mort = t => t === 'ds' || t === 'dc';
  const centre = (st, t) => st[t === 'ds' ? 'suspect' : t === 'dc' ? 'confirme' : t];
  function pagesZones(r, annee) {
    const net = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'), zones = rangsZones(r), w = 700 / r.semaines.length, pages = [], PAR = 13;
    const t = (x, y, v, s, a) => '<text x="' + x + '" y="' + y + '" font-size="' + s + '" ' + (a || '') + '>' + net(v) + '</text>';
    const rc = (x, y, l, h2, f) => '<rect x="' + x + '" y="' + y + '" width="' + l + '" height="' + h2 + '" fill="' + f + '" stroke="#555" stroke-width=".6"/>';
    const c = 'text-anchor="middle" font-weight="bold"', val = v => v === null ? '' : String(v);
    for (let p = 0; p < zones.length; p += PAR) {
      const lot = zones.slice(p, p + PAR), ht = Math.min(30, 640 / (lot.length * 2));
      let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" font-family="Arial, sans-serif"><rect width="1123" height="794" fill="#fff"/>';
      s += t(561, 32, 'TABLEAU DE PROMPTITUDE ET DE COMPLÉTUDE ' + annee, 22, c) + t(561, 58, 'Département ' + r.departement + ' — zones sanitaires (%)', 15, c);
      s += t(14, 92, 'Zones sanitaires', 12, 'font-weight="bold"') + r.semaines.map((x, i) => t(302 + (i + .5) * w, 92, x, Math.min(12, w * .7), c)).join('') + t(1032, 92, 'Prompt.', 12, c) + t(1084, 92, 'Compl.', 12, c);
      lot.forEach((z, j) => z.rangs.forEach((g, k) => { const y = 100 + (j * 2 + k) * ht, base = y + ht / 2 + 4;
        s += rc(12, y, 290, ht, z.total ? '#dbe9f4' : '#fff') + t(18, base, (String(z.nom).slice(0, 30) + ' — ' + g.lib), 11, z.total ? 'font-weight="bold"' : '');
        s += g.semaines.map((v, i) => rc(302 + i * w, y, w, ht, COUL_NIVEAU[niveau(v)]) + t(302 + (i + .5) * w, base, val(v), Math.min(11, w * .42), 'text-anchor="middle"')).join('');
        s += rc(1002, y, 108, ht, '#fff') + t(k ? 1084 : 1032, base, g.cumul === null ? '—' : g.cumul + ' %', 11, c);
      }));
      [['ok', '80 % et plus'], ['moyen', '50 à 79 %'], ['bas', 'Moins de 50 %'], ['vide', 'Aucun rapport attendu']].forEach(([k, lib], i) => { s += rc(200 + i * 190, 758, 16, 16, COUL_NIVEAU[k]) + t(222 + i * 190, 771, lib, 13); });
      pages.push(s + t(1110, 789, 'Page ' + (pages.length + 1), 10, 'text-anchor="end"') + '</svg>');
    }
    return pages;
  }
  function dessinerZones(corps, r, annee) {
    corps.innerHTML = '';
    if (!r.lignes.length) { corps.appendChild(h('div.carte.vide', 'Aucune zone sanitaire enregistrée dans ce département.')); return; }
    const n = r.semaines.length, fmtZ = v => v === null ? '—' : v + ' %';
    const carte = (nom, cells) => h('div.carte.jauge', { style: 'padding:8px 12px;min-width:150px' }, h('b', nom),
      INDIC.map((lib, k) => { const v = tauxZone(somme(cells), k), nv = niveau(v); return h('div.petit', lib + ' ', h('b' + (nv === 'vide' ? '' : '.' + nv), fmtZ(v))); }));
    const cartes = h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px' }, r.lignes.map(l => carte(l.nom, l.cells)), carte('Département', [].concat(...r.lignes.map(l => l.cells))));
    if (!n) { corps.append(cartes, h('div.carte.vide', 'Aucune semaine à afficher pour cette période.')); return; }
    const mois = r.semaines.map(x => new Date(new Date(U.bornes(annee, x).debut).getTime() + 3 * 864e5).toLocaleDateString('fr-FR', { month: 'long' }));
    const bandeMois = mois.reduce((l, m) => { if (l.length && l[l.length - 1][0] === m) l[l.length - 1][1]++; else l.push([m, 1]); return l; }, []);
    const rangs = [].concat(...rangsZones(r).map(z => z.rangs.map((g, k) => h('tr' + (z.total ? '.total' : ''), h('td', String(z.n)), h('td.nom', z.nom + ' — ' + g.lib),
      g.semaines.map(v => h('td.pc.' + niveau(v), v === null ? '' : String(v))), h('td', k ? '' : fmtZ(g.cumul)), h('td', k ? fmtZ(g.cumul) : '')))));
    corps.append(cartes, h('div.carte', h('button.btn.petit', { style: 'margin-bottom:8px', onclick: () => excelZones(r, annee).catch(e => U.toast(e.message, true)) }, 'Télécharger en Excel'), ' ',
      h('button.btn.sec.petit', { style: 'margin-bottom:8px', onclick: () => sortir(pagesZones(r, annee), 'Promptitude_Zones_' + annee) }, 'Imprimer le tableau'),
      h('div.defil', h('table.xl.zones', h('thead',
        h('tr', h('th.grand', { colspan: n + 4 }, 'TABLEAU DE PROMPTITUDE ET DE COMPLÉTUDE ' + annee)),
        h('tr', h('th.grand', { colspan: n + 4 }, 'Zones sanitaires — Département ' + r.departement)),
        h('tr', h('th', { colspan: 2 }), bandeMois.map(([m, c]) => h('th.mois', { colspan: c }, m)), h('th', { colspan: 2 })),
        h('tr', h('th', 'N°'), h('th', 'ZONES SANITAIRES'), r.semaines.map(x => h('th', String(x))), h('th', 'Promptitude (%)'), h('th', 'Complétude (%)'))),
        h('tbody', rangs)))),
      h('div.legende', [['ok', '80 % et plus'], ['moyen', '50 à 79 %'], ['bas', 'Moins de 50 %'], ['vide', 'Aucun rapport attendu']].map(([k, lib]) => h('span', h('span.bp.' + k), ' ' + lib))));
  }

  // ------------------------------------------------------------ Carte des cas par arrondissement de résidence
  const cleNom = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const TEINTES = ['#ffffff', '#fee5d9', '#fcae91', '#fb6a4a', '#cb181d'];
  // Titre sur une seule ligne tant qu'il tient dans la largeur ; sinon retour à la ligne
  const mesure = document.createElement('canvas').getContext('2d');
  function couper(texte, largeur, taille, police) {
    mesure.font = 'bold ' + taille + 'px ' + (police || 'Arial');
    return String(texte).split(' ').reduce((l, m) => { const essai = l.length ? l[l.length - 1] + ' ' + m : m;
      if (l.length && mesure.measureText(essai).width <= largeur) l[l.length - 1] = essai; else l.push(m); return l; }, []);
  }

  // Lignes de décès du rapport hebdomadaire
  const PHRASE_DECES = { maternel: 'des décès maternels', nearMiss: 'des near miss', neonatal: 'des décès néonatals (0 à 28 jours)', infantile: 'des décès infantiles (moins de 1 an)', infantoJuvenile: 'des décès infanto-juvéniles (0 à 5 ans)', plus5: 'des décès de 5 ans et plus' };
  const de = t => (/^[aeiouyàâéèêîôûh]/i.test(t) ? 'd’' : 'de ') + t;
  const lignesDeces = c => { if (c.nearMiss) return ['nearMiss']; const age = c.age === '' || c.age === undefined || c.age === null ? null : Number(c.age);
    if (c.deces === 'maternel') return ['maternel', 'plus5'];
    if (c.deces === 'neonatal') return ['neonatal', 'infantile', 'infantoJuvenile'];
    if (c.deces !== 'autre' || c.age === undefined) return [];
    return age !== null && age < 1 ? ['infantile', 'infantoJuvenile'] : age !== null && age < 5 ? ['infantoJuvenile'] : ['plus5'];
  };
  const cleDep = t => cleNom(t).replace('atakora', 'atacora').replace('kouffo', 'couffo');
  const DEPS = { alibori: 'de l’Alibori', atacora: 'de l’Atacora', atlantique: 'de l’Atlantique', borgou: 'du Borgou', collines: 'des Collines', couffo: 'du Couffo', donga: 'de la Donga', littoral: 'du Littoral', mono: 'du Mono', oueme: 'de l’Ouémé', plateau: 'du Plateau', zou: 'du Zou' };
  const nomDep = d => 'le département ' + (DEPS[cleDep(d)] || 'de ' + d);
  const piedDep = d => 'Surveillance épidémiologique — Département ' + (DEPS[cleDep(d)] || d).replace(/^(du|des|de la|de l’|de) ?/, '');
  function titreCourbe(sr, nb, lieu, annee, courante) {
    const communes = lieu.communes || Object.keys(APP.ARRONDISSEMENTS), noms = communes.map(de);
    const ou = lieu.departement ? 'enregistrés dans ' + nomDep(lieu.departement) : lieu.structure ? 'enregistrés ' + lieu.structure : lieu.centre ? 'dans la commune ' + de(lieu.commune) + ' (' + lieu.centre + ')'
      : !noms.length || noms.length > 6 ? 'dans la zone sanitaire ' + (lieu.zone || '')
      : noms.length === 1 ? 'dans la commune ' + noms[0] : 'dans les communes ' + noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1];
    return 'Répartition ' + (sr.phrase || 'des cas ' + de(sr.maladie)) + ' ' + ou + ', de la semaine 1 à la semaine ' + (courante || nb) + ' de l’année ' + annee;
  }

  async function carte(zone) {
    const etat = { annee: U.semaineEpi(U.today()).annee, maladie: '', cas: [], geo: null, style: null, nomsArr: true, nomsCom: true, zone: '', lieu: '', routes1: false, routes2: false, eau: false, points: false, itineraire: true, siege: null, reseaux: {}, attente: {} };
    // Routes et cours d'eau (OpenStreetMap) : fichier local, sinon copie gardée sur l'appareil, sinon téléchargement
    const RESEAUX = { routes1: { lib: 'Routes principales', fichier: 'routes-principales', q: 'way["highway"~"^(motorway|trunk|primary)$"]', couleur: '#b35900', ep: 2.2 },
      routes2: { lib: 'Routes secondaires', fichier: 'routes-secondaires', q: 'way["highway"~"^(secondary|tertiary)$"]', couleur: '#7a7a7a', ep: 1.1 },
      eau: { lib: 'Cours d’eau', fichier: 'cours-eau', q: 'way["waterway"="river"]', couleur: '#1f6fd6', ep: 1.8 } };
    async function lireReseau(k) {
      const d = RESEAUX[k], cle = 'assets/geo/' + d.fichier + '.geojson';
      try { const r = await fetch(cle); if (r.ok) { const j = await r.json(); return [].concat(...j.features.map(f => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []).map(pts => ({ nom: (f.properties || {}).name || '', pts })))); } } catch (e) { /* pas de fichier local */ }
      let coffre = null;
      try { coffre = await caches.open('fonds-carto'); const r = await coffre.match(cle + '?osm'); if (r) return await r.json(); } catch (e) { /* cache indisponible */ }
      const rep = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: '[out:json][timeout:120];' + d.q + '(6.1,0.7,12.5,3.9);out tags geom;' }) });
      if (!rep.ok) throw new Error('serveur ' + rep.status);
      const j = await rep.json();
      if (j.remark) throw new Error('réponse incomplète');
      const l = j.elements.filter(e => e.geometry).map(e => ({ nom: (e.tags || {}).name || '', pts: e.geometry.filter((p, i, t) => !i || i === t.length - 1 || Math.abs(p.lon - t[i - 1].lon) + Math.abs(p.lat - t[i - 1].lat) > .0004).map(p => [p.lon, p.lat]) }));
      try { if (coffre) await coffre.put(cle + '?osm', new Response(JSON.stringify(l))); } catch (e) { /* non gardé */ }
      return l;
    }
    function chargerReseau(k) {
      if (etat.reseaux[k] || etat.attente[k]) return;
      etat.attente[k] = true; U.toast('Chargement : ' + RESEAUX[k].lib + '…');
      lireReseau(k).then(l => { etat.reseaux[k] = l; }).catch(e => { etat[k] = false; U.toast(RESEAUX[k].lib + ' indisponibles (' + e.message + '). Vérifiez la connexion puis recochez.', true); }).then(() => { etat.attente[k] = false; dessiner(); });
    }
    let numDecoupe = 0;
    const actifs = () => Object.keys(RESEAUX).filter(k => etat[k] && etat.reseaux[k]);
    // Tracés limités à la surface de la carte (contour) ; xy convertit longitude/latitude en position
    // Couloirs d'environ 8 km : de chaque lieu de cas vers la structure ; sans structure unique, lieux reliés au plus proche
    function couloirs(lieux, siege, r) {
      const liens = [];
      if (siege) lieux.forEach(p => liens.push([siege, p]));
      else { const faits = lieux.slice(0, 1), reste = lieux.slice(1);
        while (reste.length) { let m = null; faits.forEach(a => reste.forEach((b, i) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!m || d < m.d) m = { d, a, b, i }; })); liens.push([m.a, m.b]); faits.push(m.b); reste.splice(m.i, 1); } }
      const rond = p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '"/>';
      return lieux.concat(siege ? [siege] : []).map(rond).join('') + liens.map(([a, b]) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / d * r, y = (b[0] - a[0]) / d * r;
        return '<path d="M' + (a[0] + x) + ' ' + (a[1] + y) + 'L' + (b[0] + x) + ' ' + (b[1] + y) + 'L' + (b[0] - x) + ' ' + (b[1] - y) + 'L' + (a[0] - x) + ' ' + (a[1] - y) + 'Z"/>'; }).join('');
    }
    function reseauxSVG(xy, contour, lieux, siege) {
      if (!actifs().length) return '';
      const id = 'decoupe' + (++numDecoupe) + '_' + Date.now(), net = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const rayon = Math.abs(xy([2, 7.072])[1] - xy([2, 7])[1]);
      let s = '<clipPath id="' + id + '">' + (etat.itineraire ? couloirs(lieux, siege, rayon) || '<path d="M0 0Z"/>' : '<path d="' + contour + '"/>') + '</clipPath><g clip-path="url(#' + id + ')" fill="none" stroke-linejoin="round" stroke-linecap="round">', noms = '';
      ['eau', 'routes2', 'routes1'].filter(k => actifs().indexOf(k) !== -1).forEach(k => {
        const d = RESEAUX[k], grands = {};
        s += '<path d="' + etat.reseaux[k].map(l => { const p = l.pts.map(xy); if (k === 'eau' && l.nom && (!grands[l.nom] || p.length > grands[l.nom].length)) grands[l.nom] = p; return 'M' + p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L'); }).join('') + '" stroke="' + d.couleur + '" stroke-width="' + d.ep + '"/>';
        Object.keys(grands).forEach(n => { const p = grands[n], m = p[Math.floor(p.length / 2)]; if (p.length > 8) noms += '<text x="' + m[0] + '" y="' + m[1] + '" font-size="10" font-style="italic" fill="#0b4a99" stroke="#fff" stroke-width="2" paint-order="stroke" text-anchor="middle">' + net(n) + '</text>'; });
      });
      return s + noms + '</g>';
    }
    const legendeReseaux = (x, y) => actifs().map((k, i) => '<line x1="' + x + '" x2="' + (x + 22) + '" y1="' + (y + i * 18) + '" y2="' + (y + i * 18) + '" stroke="' + RESEAUX[k].couleur + '" stroke-width="' + RESEAUX[k].ep * 1.5 + '"/><text x="' + (x + 28) + '" y="' + (y + i * 18 + 4) + '" font-size="12">' + RESEAUX[k].lib + '</text>').join('') + (actifs().length ? '<text x="' + x + '" y="' + (y + actifs().length * 18 + 4) + '" font-size="9" fill="#555">© contributeurs OpenStreetMap</text>' : '');
    const siegeEcran = (arrs, xy) => { const s = etat.siege, o = s && arrs.find(o => o.com === cleNom(s.commune) && cleNom(o.nom) === cleNom(s.arrondissement)); return o ? xy(o.m) : null; };
    const VOISINS = [['TOGO', 1.15, 8.3], ['TOGO', 1.45, 6.7], ['TOGO', .6, 10.4], ['NIGERIA', 3.35, 8.6], ['NIGERIA', 3.2, 6.8], ['NIGERIA', 4.15, 10.4], ['NIGER', 3.6, 12.2], ['BURKINA FASO', 1.25, 11.65], ['OCÉAN ATLANTIQUE', 2.15, 6.12]];
    const texteSVG = (x, y, t, o) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" stroke="#fff" stroke-width="2.5" paint-order="stroke" ' + o + '>' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</text>';
    const paysSVG = (xy, x0, y0, x1, y1) => VOISINS.map(([n, lon, lat]) => { const [x, y] = xy([lon, lat]), m = n.length * 5; return x > x0 + m && x < x1 - m && y > y0 + 12 && y < y1 - 4 ? texteSVG(x, y, n, 'font-size="14" font-weight="bold" letter-spacing="2" fill="' + (n[0] === 'O' ? '#1f6fd6' : '#555') + '"') : ''; }).join('');
    // Nom d'une commune limitrophe, placé sur sa partie visible
    const nomVoisin = (anneau, xy, x0, y0, x1, y1, nom) => { const dans = p => p[0] > x0 + 25 && p[0] < x1 - 25 && p[1] > y0 + 10 && p[1] < y1 - 5; let p = xy(milieuDe(anneau)); if (!dans(p)) { const v = anneau.map(xy).filter(dans); if (v.length < 3) return ''; p = [0, 1].map(i => v.reduce((s, q) => s + q[i], 0) / v.length); } return texteSVG(p[0], p[1], nom, 'font-size="10" fill="#666"'); };
    const nordSVG = (x, y) => '<path d="M' + x + ' ' + y + 'l12 34l-12 -9l-12 9z" fill="#000"/>' + texteSVG(x, y + 52, 'N', 'font-size="16" font-weight="bold"');
    const echelleSVG = (x, y, parKm, maxi) => { const km = [200, 100, 50, 20, 10, 5, 2, 1].find(v => v * parKm <= maxi) || 1, L = km * parKm; return [0, 1].map(i => '<rect x="' + (x + i * L / 2) + '" y="' + y + '" width="' + L / 2 + '" height="7" fill="' + (i ? '#fff' : '#000') + '" stroke="#000"/>').join('') + [0, km / 2, km].map((v, i) => texteSVG(x + i * L / 2, y - 5, v + (i === 2 ? ' km' : ''), 'font-size="11"')).join(''); };
    const ajouterSVG = (parent, texte) => { if (texte) new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + texte + '</svg>', 'image/svg+xml').documentElement.childNodes.forEach(n => parent.appendChild(document.importNode(n, true))); };
    let territoire = {};
    const corps = h('div'), choix = h('select', { 'aria-label': 'Affection', onchange: e => { etat.maladie = e.target.value; dessiner(); } });
    const liste = [].concat(...Object.keys(APP.ARRONDISSEMENTS).map(c => APP.ARRONDISSEMENTS[c].map(a => ({ commune: c, nom: a }))));
    const POLICE = "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif";
    // format : absent pour la page et l'impression (A4) ; { L, H } pour l'affichage en boucle (forme de l'écran)
    const NEAR = (FicheSchemas.REPORT.deces.find(d => d.k === 'nearMiss') || {}).l;
    function uneCarte(evt, cas, format) {
      const tous_cas = cas;
      const LARG = format ? format.L : 1123, HAUT = format ? format.H : 794, e = format ? 1.5 : 1;
      const NS = 'http://www.w3.org/2000/svg', points = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
      const st = etat.style, [niveau, com, arr] = etat.lieu.split('|');
      const choisis = liste.filter(z => !niveau || (z.commune === com && (niveau === 'c' || z.nom === arr)));
      if (niveau) cas = cas.filter(c => cleNom(c.commune) === cleNom(com) && (niveau === 'c' || cleNom(c.arrondissement) === cleNom(arr)));
      const zones = choisis.map(z => { const l = cas.filter(c => cleNom(c.commune) === cleNom(z.commune) && cleNom(c.arrondissement) === cleNom(z.nom)); return Object.assign({ n: l.length, l }, z); });
      const pas = Math.ceil(Math.max(1, ...zones.map(z => z.n)) / 4), noms = {};
      const mortel = FicheSchemas.REPORT.deces.some(d => d.l === evt && d.k !== 'nearMiss'), bleus = ['#deebf7', '#9ecae1', '#6baed6', '#3182bd', '#08519c'];
      const base = st.classes.length ? st.classes : TEINTES.map((t, i) => ({ couleur: t, min: i ? (i - 1) * pas + 1 : 0, max: i * pas }));
      const classes = mortel ? base.map((c, i) => Object.assign({}, c, { couleur: i || c.min > 0 ? bleus[Math.min(i, 4)] : '#fff' })) : base;
      zones.forEach(z => { const c = classes.find(c => z.n >= c.min && (c.max === '' || z.n <= c.max)); z.couleur = st.mode !== 'points' && c ? c.couleur : '#fff'; noms[cleNom(z.nom)] = z; });
      const fs = etat.geo.features.map(f => ({ f, z: noms[cleNom(f.properties.shapeName || f.properties.adm3_name || f.properties.ADM3_FR)] })).filter(x => { if (!x.z) return false; const p = points(x.f)[0][0][0]; return p[0] > 1.5 && p[0] < 2.4 && p[1] > 6.8 && p[1] < 7.8; });
      if (!fs.length) return h('div.alerte.rouge', 'Aucun arrondissement de la zone trouvé dans ce fichier.');
      const tous = [].concat(...fs.map(x => [].concat(...points(x.f).map(p => p[0])))), xs = tous.map(p => p[0]), ys = tous.map(p => p[1]);
      const x0 = Math.min(...xs), y1 = Math.max(...ys), T = format ? 12 : 30, zoneL = format ? LARG - 320 : 870, zoneH = format ? HAUT - T - 108 : 670, k = .84 * Math.min(zoneL / (Math.max(...xs) - x0), zoneH / (y1 - Math.min(...ys))), H = (y1 - Math.min(...ys)) * k;
      const W = (Math.max(...xs) - x0) * k;
      const svg = document.createElementNS(NS, 'svg');
      const creer = (nom, att, texte, p) => { const e = document.createElementNS(NS, nom); Object.keys(att).forEach(c => e.setAttribute(c, att[c])); if (texte !== undefined) e.textContent = texte; (p || svg).appendChild(e); return e; };
      svg.setAttribute('viewBox', '0 0 ' + LARG + ' ' + HAUT); svg.setAttribute('style', format ? 'display:block;width:100%;height:100%;background:#fff' : 'width:100%;height:auto;background:#fff'); svg.setAttribute('font-family', POLICE);
      creer('rect', { width: '100%', height: '100%', fill: '#fff' });
      const cur = U.semaineEpi(U.today()), fin = etat.annee === cur.annee ? cur.semaine : 52;
      const territoire = niveau === 'a' ? 'dans l’arrondissement de ' + arr : niveau === 'c' ? 'dans la commune de ' + com : etat.structure || 'dans la zone sanitaire ' + etat.zone;
      const ligneD = FicheSchemas.REPORT.deces.find(d => d.l === evt), quoi = ligneD ? PHRASE_DECES[ligneD.k] : 'des cas ' + de(evt);
      const taille = format ? 26 : 19, titres = couper('Répartition ' + quoi + ' enregistrés ' + territoire + ', de la semaine 1 à la semaine ' + fin + ' de l’année ' + etat.annee, LARG - 63, taille, POLICE);
      titres.forEach((t, i) => creer('text', { x: LARG / 2, y: format ? HAUT - 30 - (titres.length - 1 - i) * 31 : 732 + i * 23, 'text-anchor': 'middle', 'font-size': taille, 'font-weight': 'bold', fill: '#111' }, t));
      creer('text', { x: LARG - 23, y: HAUT - 7, 'text-anchor': 'end', 'font-size': format ? 14 : 10, fill: '#111' }, (st.pied || '') + ' ' + etat.zone);
      const g = creer('g', { transform: 'translate(' + ((format ? 10 : 30) + (zoneL - W) / 2) + ',' + (T + (zoneH - H) / 2) + ')' });
      const pos = p => ((p[0] - x0) * k).toFixed(1) + ' ' + ((y1 - p[1]) * k).toFixed(1);
      const chemin = f => points(f).map(poly => poly.map(r => 'M' + r.map(pos).join('L') + 'Z').join('')).join('');
      if (etat.benin) {
        const xy = p => [(p[0] - x0) * k, (y1 - p[1]) * k], gx = -(zoneL - W) / 2, gy = -(zoneH - H) / 2, gx1 = gx + zoneL, gy1 = gy + zoneH, ici = choisis.map(z => cleNom(z.commune));
        let fondV = '', nomsV = '';
        etat.benin.features.forEach(f => { const nom = f.properties.shapeName || f.properties.commune; fondV += '<path d="' + chemin(f) + '" fill="#f1f1f1" stroke="#999" stroke-width=".8"/>'; if (ici.indexOf(cleNom(nom)) === -1) nomsV += nomVoisin(points(f).map(p => p[0]).sort((a, b) => b.length - a.length)[0], xy, gx, gy, gx1, gy1, nom); });
        const id = 'cadre' + (++numDecoupe) + '_' + Date.now();
        ajouterSVG(g, '<clipPath id="' + id + '"><rect x="' + gx + '" y="' + gy + '" width="' + zoneL + '" height="' + zoneH + '"/></clipPath><g clip-path="url(#' + id + ')">' + fondV + nomsV + paysSVG(xy, gx, gy, gx1, gy1) + '</g>');
      }
      fs.forEach(x => creer('path', { d: chemin(x.f), fill: x.z.couleur, stroke: '#555', 'stroke-width': .7, 'fill-rule': 'evenodd' }, undefined, g));
      if (!niveau) etat.communes.features.forEach(f => creer('path', { d: chemin(f), fill: 'none', stroke: '#000', 'stroke-width': 3, 'stroke-linejoin': 'round' }, undefined, g));
      const ecran = p => [(p[0] - x0) * k, (y1 - p[1]) * k];
      const milieu = x => ecran(milieuDe(points(x.f).map(p => p[0]).sort((a, b) => b.length - a.length)[0]));
      const lieux = fs.filter(x => x.z.l.length).map(milieu);
      cas.filter(c => !fs.some(x => x.z.l.indexOf(c) !== -1)).forEach(c => { const l = fs.filter(x => cleNom(x.z.commune) === cleNom(c.commune)).map(milieu); if (l.length) lieux.push([0, 1].map(i => l.reduce((s, p) => s + p[i], 0) / l.length)); });
      const chez = etat.siege && fs.find(x => cleNom(x.z.commune) === cleNom(etat.siege.commune) && cleNom(x.z.nom) === cleNom(etat.siege.arrondissement));
      ajouterSVG(g, reseauxSVG(ecran, fs.map(x => chemin(x.f)).join(''), lieux, chez ? milieu(chez) : null));
      // Noms sans chevauchement : on décale jusqu'à trouver une place libre
      const milieuNom = f => { const r = points(f).map(p => p[0]).sort((a, b) => b.length - a.length)[0]; let A = 0, X = 0, Y = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], d = p[0] * q[1] - q[0] * p[1]; A += d; X += (p[0] + q[0]) * d; Y += (p[1] + q[1]) * d; }); return pos([X / (3 * A), Y / (3 * A)]).split(' ').map(Number); };
      const centres = fs.map(x => ({ x, c: milieuNom(x.f) })), pris = [];
      const poser = (texte, c, taille, gras) => {
        taille *= format ? (gras ? 1.35 : 1.2) : 1; const w = texte.length * taille * (gras ? .55 : .47), ht = taille;
        const gene = (x, y) => pris.reduce((s, b) => s + Math.max(0, Math.min(x + w / 2, b[2]) - Math.max(x - w / 2, b[0])) * Math.max(0, Math.min(y + ht / 2, b[3]) - Math.max(y - ht / 2, b[1])), 0);
        let best = c, min = gene(c[0], c[1]);
        for (let r = 1; r <= 5 && min; r++) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, 1], [1, -1], [-1, 1]]) { const x = c[0] + dx * r * 14 * e, y = c[1] + dy * r * 9 * e, v = gene(x, y); if (v < min) { min = v; best = [x, y]; } }
        pris.push([best[0] - w / 2, best[1] - ht / 2, best[0] + w / 2, best[1] + ht / 2]);
        creer('text', { x: best[0], y: best[1] + taille / 3, 'text-anchor': 'middle', 'font-size': taille, 'font-weight': gras ? 'bold' : 'normal', fill: '#111', stroke: '#fff', 'stroke-width': 2.5, 'paint-order': 'stroke' }, texte, g);
      };
      const type = c => c.mort ? (c.confirme ? 'dc' : 'ds') : c.confirme ? 'confirme' : 'suspect';
      // Les cas sont toujours matérialisés, y compris ceux dont l'arrondissement n'est pas reconnu (centre de la commune)
      const connus = new Set([].concat(...zones.map(z => z.l))), aPlacer = centres.map(o => ({ l: o.x.z.l, c: o.c }));
      let places = fs.reduce((s, x) => s + x.z.n, 0);
      Object.keys(APP.ARRONDISSEMENTS).forEach(nc => { const l = cas.filter(k => !connus.has(k) && cleNom(k.commune) === cleNom(nc)), o = centres.filter(o => o.x.z.commune === nc);
        if (l.length && o.length) { places += l.length; aPlacer.push({ l, c: [0, 1].map(i => o.reduce((s, q) => s + q.c[i], 0) / o.length + (i ? 25 : 0)) }); } });
      const voirPoints = etat.points || st.mode === 'points';
      if (voirPoints) aPlacer.forEach(({ l: cs, c }) => {
        const l = [];
        ['dc', 'ds', 'confirme', 'suspect'].forEach(t => { for (let i = 0; i < Math.ceil(cs.filter(k => type(k) === t).length / st.valeurPoint); i++) l.push(t); });
        const n = Math.ceil(Math.sqrt(l.length));
        l.forEach((t, i) => creer('circle', { cx: c[0] + (i % n - (n - 1) / 2) * 10 * e, cy: c[1] + (13 + Math.floor(i / n) * 10) * e, r: 4.5 * e, fill: mortel ? st.deces : centre(st, t), stroke: mort(t) ? st.deces : '#000', 'stroke-width': mort(t) ? 3 * e : .5 }, undefined, g));
      });
      if (etat.nomsCom) Object.keys(APP.ARRONDISSEMENTS).forEach(com => { const l = centres.filter(o => o.x.z.commune === com); if (l.length) poser(com.toUpperCase(), [0, 1].map(i => l.reduce((s, o) => s + o.c[i], 0) / l.length), 15, true); });
      if (etat.nomsArr) centres.forEach(o => poser(o.x.z.nom, o.c, 10.5));
      // Légende à droite
      const X = 920; let y = T + 90;
      const cote = format ? creer('g', { transform: 'translate(' + (LARG - 295 - X * 1.45) + ',' + (T - T * 1.45 + 10) + ') scale(1.45)' }) : svg;
      const ajoute = (nom, att, texte) => creer(nom, att, texte, cote);
      const ecrire = (x, y, t, o) => ajoute('text', Object.assign({ x, y, 'font-size': 13, fill: '#111' }, o), t);
      // Nord
      ajoute('path', { d: 'M960 ' + (T + 8) + 'l12 34l-12 -9l-12 9z', fill: '#000' });
      ecrire(960, T + 60, 'N', { 'text-anchor': 'middle', 'font-weight': 'bold', 'font-size': 16 });
      if (st.mode !== 'points') {
        ecrire(X, y, mortel ? 'Nombre de décès' : 'Nombre de cas', { 'font-weight': 'bold' });
        classes.filter(c => c.max === '' || Number(c.max) > 0).forEach(c => { y += 22; ajoute('rect', { x: X, y: y - 12, width: 20, height: 14, fill: c.couleur, stroke: '#555' }); ecrire(X + 28, y, c.max === '' ? c.min + ' et plus' : c.min === c.max ? String(c.min) : c.min + ' – ' + c.max); });
        y += 30;
      }
      if (voirPoints) {
        ecrire(X, y, '1 point = ' + st.valeurPoint + (mortel ? ' décès' : ' cas'), { 'font-weight': 'bold' });
        (mortel ? [['ds', 'Décès']] : evt === NEAR ? [['suspect', 'Near miss']] : [['suspect', 'Cas suspect'], ['confirme', 'Cas confirmé'], ['ds', 'Suspect décédé'], ['dc', 'Confirmé décédé']]).forEach(([t, lib]) => { y += 20; ajoute('circle', { cx: X + 8, cy: y - 4, r: 5, fill: mortel ? st.deces : centre(st, t), stroke: mort(t) ? st.deces : '#000', 'stroke-width': mort(t) ? 3 : 1 }); ecrire(X + 28, y, lib); });
        y += 30;
      }
      const sans = cas.length - zones.reduce((t, z) => t + z.n, 0);
      if (sans && !voirPoints) ecrire(X, y, sans + ' cas sans arrondissement précisé', { 'font-size': 11 });
      ajouterSVG(cote, legendeReseaux(X, y + 24));
      // Échelle de distance
      const parKm = k / (111.32 * Math.cos(y1 * Math.PI / 180)), km = [50, 20, 10, 5, 2, 1].find(v => v * parKm <= (format ? 230 : 160)) || 1, L = km * parKm / (format ? 1.45 : 1), ye = format ? T + (HAUT - 130 - T) / 1.45 : 690;
      [0, 1].forEach(i => ajoute('rect', { x: X + i * L / 2, y: ye, width: L / 2, height: 7, fill: i ? '#fff' : '#000', stroke: '#000' }));
      [0, km / 2, km].forEach((v, i) => ecrire(X + i * L / 2, ye - 5, v + (i === 2 ? ' km' : ''), { 'text-anchor': 'middle', 'font-size': 11 }));
      if (format) return svg;
      const source = () => new XMLSerializer().serializeToString(svg);
      const bloc = h('div.carte.graphe', svg, h('div.barre', h('button.btn.sec.petit', { onclick: () => sortir([source()], 'Carte_' + evt + '_' + etat.annee) }, 'Imprimer cette carte'), h('button.btn.sec.petit', { onclick: () => exporter(svg, evt) }, 'Exporter en image (PNG)')));
      bloc.source = source; bloc.dataset.nom = evt;
      bloc.pourEcran = f => uneCarte(evt, tous_cas, f);
      return bloc;
    }
    function exporter(svg, evt) {
      const v = svg.viewBox.baseVal, copie = svg.cloneNode(true), img = new Image();
      copie.setAttribute('width', v.width); copie.setAttribute('height', v.height);
      img.onload = () => { const c = document.createElement('canvas'); c.width = v.width * 3; c.height = v.height * 3; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Carte_' + evt.replace(/[^\p{L}\d]+/gu, '_') + '_' + etat.annee + '.png'; document.body.appendChild(a); a.click(); a.remove(); }); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copie));
    }
    function reglage() {
      const st = JSON.parse(JSON.stringify(etat.style));
      const champ = (lib, o, k, type) => h('label', { style: 'display:inline-flex;gap:4px;align-items:center;margin:4px 12px 4px 0' }, lib, h('input', { type, value: o[k], style: type === 'number' ? 'width:80px' : '', oninput: e => { o[k] = e.target.value; } }));
      const lignes = h('div');
      const classes = () => { lignes.innerHTML = ''; st.classes.forEach((c, i) => lignes.appendChild(h('div', champ('De', c, 'min', 'number'), champ('à (vide = et plus)', c, 'max', 'number'), champ('Couleur', c, 'couleur', 'color'), h('button.btn.sec.petit', { type: 'button', onclick: () => { st.classes.splice(i, 1); classes(); } }, 'Retirer')))); };
      classes();
      const pied = h('div', h('label', 'Texte en bas des cartes et courbes (suivi du sigle de la zone) '), h('input', { type: 'text', maxlength: 150, value: st.pied || '', style: 'width:100%', oninput: e => { st.pied = e.target.value; } }));
      const mode = h('select', { onchange: e => { st.mode = e.target.value; } }, [['zones', 'Zones colorées'], ['points', 'Points'], ['deux', 'Zones et points']].map(([v, t]) => h('option', { value: v }, t)));
      mode.value = st.mode;
      return h('details.carte', h('summary', role() === 'ADMIN' ? 'Paramétrer les légendes et couleurs (par défaut pour tous)' : 'Paramétrer mes légendes et couleurs'), pied,
        h('div', champ('Cas suspects', st, 'suspect', 'color'), champ('Cas confirmés', st, 'confirme', 'color'), champ('Décès', st, 'deces', 'color'), mode, champ(' 1 point =', st, 'valeurPoint', 'number')),
        h('p', 'Valeurs de la légende (sans valeur : calcul automatique)'), lignes,
        h('button.btn.sec.petit', { type: 'button', onclick: () => { st.classes.push({ min: 0, max: '', couleur: '#fcae91' }); classes(); } }, 'Ajouter une valeur'), ' ',
        h('button.btn.petit', { type: 'button', onclick: async () => { try { etat.style = (await U.appel('setStyle', { style: st })).style; dessiner(); U.toast('Réglages enregistrés'); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer'));
    }
    // Événements du rapport hebdomadaire pour lesquels il y a des cas : maladies, puis lignes de décès
    const evenements = () => FicheSchemas.REPORT.maladies.map(m => ({ nom: m.k, cas: etat.cas.filter(c => c.maladie === m.k) }))
      .concat(FicheSchemas.REPORT.deces.map(d => ({ nom: d.l, cas: etat.cas.filter(c => lignesDeces(c).indexOf(d.k) !== -1).map(c => Object.assign({}, c, { mort: d.k !== 'nearMiss', confirme: false })) })))
      ;
    // Encadré d'agrandissement du Littoral, relié à son emplacement sur la carte du pays
    function zoomLittoral(P, lit, total, teinte) {
      const anneaux = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]);
      const pts = [].concat(...anneaux(lit)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const o = Math.min(...xs), e = Math.max(...xs), bas = Math.min(...ys), ht = Math.max(...ys), k = Math.min(380 / (e - o), 190 / (ht - bas));
      const Z = p => [845 + (p[0] - (o + e) / 2) * k, 440 - (p[1] - (bas + ht) / 2) * k];
      const d = (f, xy) => anneaux(f).map(r => 'M' + r.map(p => xy(p).join(' ')).join('L') + 'Z').join('');
      const [rx0, ry0] = P([o, ht]), [rx1, ry1] = P([e, bas]), id = 'zoom' + (++numDecoupe) + '_' + Date.now();
      let t = '<path d="M' + (rx1 + 3) + ' ' + (ry0 - 3) + 'L600 290M' + (rx1 + 3) + ' ' + (ry1 + 3) + 'L600 590" stroke="#333" stroke-width=".8" stroke-dasharray="5 3" fill="none"/>'
        + '<rect x="' + (rx0 - 3) + '" y="' + (ry0 - 3) + '" width="' + (rx1 - rx0 + 6) + '" height="' + (ry1 - ry0 + 6) + '" fill="none" stroke="#000" stroke-width="1.5"/>'
        + '<clipPath id="' + id + '"><rect x="600" y="290" width="490" height="300"/></clipPath><g clip-path="url(#' + id + ')"><rect x="600" y="290" width="490" height="300" fill="#d6ebf8"/>';
      etat.deps.features.filter(f => f !== lit).forEach(f => { t += '<path d="' + d(f, Z) + '" fill="#efefef" stroke="#777"/>'; });
      t += '<path d="' + d(lit, Z) + '" fill="' + teinte(total) + '" stroke="#000" stroke-width="1.6"/>';
      etat.deps.features.forEach(f => { const nom = f.properties.departement; if (nom === 'ATLANTIQUE' || nom === 'OUEME') t += texteSVG(nom === 'OUEME' ? 1040 : 660, 335, nom, 'font-size="12" fill="#555"'); });
      return t + texteSVG(845, 445, 'COTONOU', 'font-size="16" font-weight="bold"') + texteSVG(845, 575, 'OCÉAN ATLANTIQUE', 'font-size="12" letter-spacing="2" fill="#1f6fd6"')
        + echelleSVG(615, 575, k / (111.32 * Math.cos(6.4 * Math.PI / 180)), 100) + '</g><rect x="600" y="290" width="490" height="300" fill="none" stroke="#000" stroke-width="1.5"/>'
        + texteSVG(845, 280, 'Zoom sur le département du Littoral', 'font-size="15" font-weight="bold"');
    }
    // Niveau national : les 12 départements, avec un agrandissement du Littoral
    function carteNationale(evt, cas) {
      const cle = t => cleNom(String(t).toUpperCase().replace('ATAKORA', 'ATACORA').replace('KOUFFO', 'COUFFO'));
      const n = {}; cas.forEach(c => { const d = GEO_BENIN.find(d => d.c.some(x => cleNom(x) === cleNom(c.commune))); if (d) n[cle(d.d)] = (n[cle(d.d)] || 0) + 1; });
      const total = Object.values(n).reduce((s, v) => s + v, 0), max = Math.max(1, ...Object.values(n));
      const teinte = v => v ? ['#fcbba1', '#fc9272', '#fb6a4a', '#de2d26'][Math.ceil(v * 4 / max) - 1] : '#fff';
      const anneaux = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]);
      const dessin = (f, x0, y1, k, ox, oy, nom) => {
        const v = n[cle(f.properties.departement)] || 0, pts = anneaux(f).sort((a, b) => b.length - a.length);
        const xy = p => [ox + (p[0] - x0) * k, oy + (y1 - p[1]) * k];
        const c = [0, 1].map(i => { const l = pts[0].map(p => xy(p)[i]); return (Math.min(...l) + Math.max(...l)) / 2; });
        return '<path d="' + pts.map(r => 'M' + r.map(p => xy(p).join(' ')).join('L') + 'Z').join('') + '" fill="' + teinte(v) + '" stroke="#333"/>'
          + (nom ? '<text x="' + c[0] + '" y="' + c[1] + '" text-anchor="middle" font-size="12" stroke="#fff" stroke-width="3" paint-order="stroke">' + f.properties.departement + '</text>' : '');
      };
      const lit = etat.deps.features.find(f => f.properties.departement === 'LITTORAL');
      const P = p => [40 + (p[0] - .75) * 112, 10 + (12.42 - p[1]) * 112];
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" style="width:100%;height:auto;background:#fff" font-family="Arial, sans-serif">'
        + etat.deps.features.map(f => dessin(f, 0.75, 12.42, 112, 40, 10, f !== lit)).join('')
        + reseauxSVG(p => [40 + (p[0] - .75) * 112, 10 + (12.42 - p[1]) * 112], etat.deps.features.map(f => anneaux(f).map(r => 'M' + r.map(p => (40 + (p[0] - .75) * 112) + ' ' + (10 + (12.42 - p[1]) * 112)).join('L') + 'Z').join('')).join(''), etat.deps.features.filter(f => n[cle(f.properties.departement)]).map(f => { const r = anneaux(f).sort((a, b) => b.length - a.length)[0]; return [40 + (milieuDe(r)[0] - .75) * 112, 10 + (12.42 - milieuDe(r)[1]) * 112]; }), null) + legendeReseaux(620, 80)
        + paysSVG(P, 0, 0, 600, 760) + nordSVG(1060, 30) + echelleSVG(430, 735, 112 / (111.32 * Math.cos(9 * Math.PI / 180)), 130)
        + '<text x="430" y="600" font-size="13" font-weight="bold">' + (FicheSchemas.REPORT.deces.some(d => d.l === evt && d.k !== 'nearMiss') ? 'Nombre de décès' : 'Nombre de cas') + '</text>' + [0, 1, 2, 3, 4].map(i => { const de0 = Math.floor((i - 1) * max / 4) + 1, a0 = Math.floor(i * max / 4); return i && a0 < de0 ? '' : '<rect x="' + (430 + i * 75) + '" y="610" width="20" height="14" fill="' + teinte(i ? a0 : 0) + '" stroke="#555"/><text x="' + (454 + i * 75) + '" y="622" font-size="12">' + (!i ? '0' : de0 === a0 ? a0 : de0 + '–' + a0) + '</text>'; }).join('')
        + zoomLittoral(P, lit, n[cle('LITTORAL')] || 0, teinte)
        + '<text data-titre="1" x="561" y="775" text-anchor="middle" font-size="17" font-weight="bold"></text></svg>';
      const bloc = U.h('div');
      bloc.innerHTML = svg;
      bloc.querySelector('[data-titre]').textContent = 'Répartition ' + quoiDe(evt) + ' enregistrés au Bénin, année ' + etat.annee + ' (' + total + ' cas localisés sur ' + cas.length + ')';
      bloc.source = () => new XMLSerializer().serializeToString(bloc.firstChild);
      return bloc;
    }
    const quoiDe = evt => { const d = FicheSchemas.REPORT.deces.find(x => x.l === evt); return d ? PHRASE_DECES[d.k] : evt === 'Tous les événements' ? 'des cas' : 'des cas ' + de(evt); };
    // Communes de résidence reconnues hors du territoire couvert
    const horsZone = cas => { const ici = Object.keys(APP.ARRONDISSEMENTS).map(cleNom), benin = [].concat(...GEO_BENIN.map(d => d.c.map(cleNom))); return cas.some(c => ici.indexOf(cleNom(c.commune)) === -1 && benin.indexOf(cleNom(c.commune)) !== -1); };
    // Compte département : une carte par commune ; elle s'étend aux communes extérieures d'où viennent des cas
    function carteDepartement(evt, cas) {
      const st = etat.style, dep = GEO_BENIN.find(d => cleDep(d.d) === cleDep(etat.dep));
      const du = etat.dep ? (dep ? dep.c.map(cleNom) : []) : etat.autreZone || Object.keys(APP.ARRONDISSEMENTS).map(cleNom), par = {};
      cas.forEach(c => { const k = cleNom(c.commune); if (k) (par[k] = par[k] || []).push(c); });
      const tout = etat.benin.features.map(f => ({ f, nom: f.properties.shapeName || f.properties.commune, r: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]) })).map(x => Object.assign(x, { k: cleNom(x.nom) }));
      const utiles = tout.filter(x => du.indexOf(x.k) !== -1 || par[x.k]);
      if (!utiles.length) return h('div.alerte.rouge', 'Communes du département introuvables dans le fond de carte.');
      const pts = [].concat(...utiles.map(x => [].concat(...x.r))), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const x0 = Math.min(...xs), y1 = Math.max(...ys), k = Math.min(840 / (Math.max(...xs) - x0), 660 / (y1 - Math.min(...ys)));
      const xy = p => [30 + (p[0] - x0) * k, 30 + (y1 - p[1]) * k];
      const vus = utiles.map(x => x.k), arrs = (etat.formes || []).filter(o => vus.indexOf(o.com) !== -1);
      const casArr = o => o.nom ? (par[o.com] || []).filter(c => norme(c.arrondissement) === norme(o.nom)) : [];
      const max = Math.max(1, ...(arrs.length ? arrs.map(o => casArr(o).length) : utiles.map(x => (par[x.k] || []).length))), pas = Math.ceil(max / 4);
      const classes = st.classes.length ? st.classes : TEINTES.map((t, i) => ({ couleur: t, min: i ? (i - 1) * pas + 1 : 0, max: i * pas }));
      const mortel = FicheSchemas.REPORT.deces.some(d => d.l === evt && d.k !== 'nearMiss');
      const txt = (x, y, t, o) => '<text x="' + x + '" y="' + y + '" ' + (o || 'font-size="13"') + '>' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</text>';
      let fond = '', noms = '', contours = '', titresCom = '';
      const lieux = []; let sansArr = 0;
      tout.forEach(x => {
        const n = (par[x.k] || []).length, ici = du.indexOf(x.k) !== -1, c = classes.find(c => n >= c.min && (c.max === '' || n <= c.max));
        const siens = arrs.filter(o => o.com === x.k);
        const trace = r => r.map(q => 'M' + q.map(p => xy(p).join(' ')).join('L') + 'Z').join('');
        const teinte = v => { const c = classes.find(c => v >= c.min && (c.max === '' || v <= c.max)); return st.mode !== 'points' && c ? c.couleur : '#fff'; };
        const semer = (liste, m) => {
          if (liste.length) lieux.push(m);
          if (!(etat.points || st.mode === 'points')) return;
          const points = [];
          ['dc', 'ds', 'confirme', 'suspect'].forEach(t => { const q = liste.filter(c => (c.mort ? (c.confirme ? 'dc' : 'ds') : c.confirme ? 'confirme' : 'suspect') === t).length; for (let i = 0; i < Math.ceil(q / st.valeurPoint); i++) points.push(t); });
          const col = Math.ceil(Math.sqrt(points.length));
          points.forEach((t, i) => { noms += '<circle cx="' + (m[0] + (i % col - (col - 1) / 2) * 7) + '" cy="' + (m[1] + 9 + Math.floor(i / col) * 7) + '" r="3.2" fill="' + (mortel ? st.deces : centre(st, t)) + '" stroke="' + (mort(t) ? st.deces : '#000') + '" stroke-width="' + (mort(t) ? 2.4 : .5) + '"/>'; });
        };
        if (siens.length) {
          siens.forEach(o => {
            const l = casArr(o), m = xy(o.m);
            fond += '<path d="' + trace(o.r) + '" fill="' + teinte(l.length) + '" stroke="#666" stroke-width=".6"/>';
            if (etat.nomsArr && (ici || l.length)) noms += txt(m[0], m[1], o.nom || o.brut, 'text-anchor="middle" font-size="9" stroke="#fff" stroke-width="2" paint-order="stroke"');
            semer(l, m);
          });
          contours += '<path d="' + trace(x.r) + '" fill="none" stroke="#000" stroke-width="' + (ici ? 2.6 : 1.8) + '" stroke-linejoin="round"/>';
          if (!ici && !n) return;
          const g = x.r.slice().sort((a, b) => b.length - a.length)[0].map(xy), h2 = Math.min(...g.map(p => p[1])), c0 = (Math.min(...g.map(p => p[0])) + Math.max(...g.map(p => p[0]))) / 2;
          if (etat.nomsCom) titresCom += txt(c0, h2 + 14, x.nom.toUpperCase(), 'text-anchor="middle" font-size="13" font-weight="bold" stroke="#fff" stroke-width="3" paint-order="stroke"');
          const reste = (par[x.k] || []).filter(c => !siens.some(o => o.nom && norme(o.nom) === norme(c.arrondissement)));
          sansArr += reste.length;
          semer(reste, [c0, (h2 + Math.max(...g.map(p => p[1]))) / 2]);
          return;
        }
        fond += '<path d="' + x.r.map(r => 'M' + r.map(p => xy(p).join(' ')).join('L') + 'Z').join('') + '" fill="' + (ici || n ? (st.mode !== 'points' && c ? c.couleur : '#fff') : '#eee') + '" stroke="' + (ici ? '#000' : '#999') + '" stroke-width="' + (ici ? 1.6 : .8) + '"/>';
        if (!ici && !n) { titresCom += nomVoisin(x.r.slice().sort((a, b) => b.length - a.length)[0], xy, 0, 0, 900, 715, x.nom); return; }
        const r = x.r.slice().sort((a, b) => b.length - a.length)[0].map(xy), m = [0, 1].map(i => (Math.min(...r.map(p => p[i])) + Math.max(...r.map(p => p[i]))) / 2);
        if (n) lieux.push(m);
        if (etat.nomsCom) noms += txt(m[0], m[1], x.nom, 'text-anchor="middle" font-size="13" font-weight="bold" stroke="#fff" stroke-width="3" paint-order="stroke"');
        const points = [];
        if (etat.points || st.mode === 'points') ['dc', 'ds', 'confirme', 'suspect'].forEach(t => { const q = (par[x.k] || []).filter(c => (c.mort ? (c.confirme ? 'dc' : 'ds') : c.confirme ? 'confirme' : 'suspect') === t).length; for (let i = 0; i < Math.ceil(q / st.valeurPoint); i++) points.push(t); });
        const col = Math.ceil(Math.sqrt(points.length));
        points.forEach((t, i) => { noms += '<circle cx="' + (m[0] + (i % col - (col - 1) / 2) * 10) + '" cy="' + (m[1] + 13 + Math.floor(i / col) * 10) + '" r="4.5" fill="' + (mortel ? st.deces : centre(st, t)) + '" stroke="' + (mort(t) ? st.deces : '#000') + '" stroke-width="' + (mort(t) ? 2.4 : .5) + '"/>'; });
      });
      let y = 80, leg = txt(920, y, mortel ? 'Nombre de décès' : 'Nombre de cas', 'font-size="14" font-weight="bold"');
      if (st.mode !== 'points') classes.filter(c => c.max === '' || Number(c.max) > 0).forEach(c => { y += 22; leg += '<rect x="920" y="' + (y - 12) + '" width="20" height="14" fill="' + c.couleur + '" stroke="#555"/>' + txt(948, y, c.max === '' ? c.min + ' et plus' : c.min === c.max ? c.min : c.min + ' – ' + c.max); });
      y += 30;
      if (etat.points || st.mode === 'points') { leg += txt(920, y, '1 point = ' + st.valeurPoint + (mortel ? ' décès' : ' cas'), 'font-size="13" font-weight="bold"');
      (mortel ? [['ds', 'Décès']] : evt === NEAR ? [['suspect', 'Near miss']] : [['suspect', 'Cas suspect'], ['confirme', 'Cas confirmé'], ['ds', 'Suspect décédé'], ['dc', 'Confirmé décédé']]).forEach(([t, lib]) => { y += 20; leg += '<circle cx="928" cy="' + (y - 4) + '" r="5" fill="' + (mortel ? st.deces : centre(st, t)) + '" stroke="' + (mort(t) ? st.deces : '#000') + '" stroke-width="' + (mort(t) ? 3 : 1) + '"/>' + txt(948, y, lib); }); }
      else if (sansArr) leg += txt(920, y, sansArr + ' cas sans arrondissement', 'font-size="11"');
      const connues = tout.map(x => x.k), perdus = cas.filter(c => connues.indexOf(cleNom(c.commune)) === -1).length;
      const cur = U.semaineEpi(U.today()), fin = etat.annee === cur.annee ? cur.semaine : 52;
      const titres = couper('Répartition ' + quoiDe(evt) + ' enregistrés ' + (etat.dep ? 'dans ' + nomDep(etat.dep) : etat.structure || 'dans la zone sanitaire ' + etat.zone) + ', de la semaine 1 à la semaine ' + fin + ' de l’année ' + etat.annee, 1060, 18);
      const bloc = U.h('div');
      bloc.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" style="width:100%;height:auto;background:#fff" font-family="Arial, sans-serif"><svg x="0" y="0" width="900" height="715" viewBox="0 0 900 715">' + fond + contours + reseauxSVG(xy, utiles.map(x => x.r.map(r => 'M' + r.map(p => xy(p).join(' ')).join('L') + 'Z').join('')).join(''), lieux, siegeEcran(arrs, xy)) + noms + titresCom + paysSVG(xy, 0, 0, 900, 715) + '</svg>' + nordSVG(875, 30) + echelleSVG(920, 690, k / (111.32 * Math.cos(y1 * Math.PI / 180)), 160) + leg + legendeReseaux(920, y + 30)
        + titres.map((t, i) => txt(561, 735 + i * 22, t, 'text-anchor="middle" font-size="18" font-weight="bold"')).join('')
        + txt(1100, 788, (etat.dep ? piedDep(etat.dep) : (st.pied || '') + ' ' + etat.zone) + (perdus ? ' · ' + perdus + ' cas sans commune reconnue' : ''), 'text-anchor="end" font-size="10"') + '</svg>';
      bloc.source = () => new XMLSerializer().serializeToString(bloc.firstChild);
      bloc.dataset.nom = evt;
      bloc.pourEcran = () => { const d = U.h('div'); d.innerHTML = bloc.source(); d.firstChild.setAttribute('style', 'width:100%;height:100%;background:#fff'); return d.firstChild; };
      return bloc;
    }
    // Arrondissements de tout le pays : commune trouvée par le centre du polygone, nom officiel par ressemblance
    const anneauxDe = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]);
    const milieuDe = r => { let A = 0, X = 0, Y = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], d = p[0] * q[1] - q[0] * p[1]; A += d; X += (p[0] + q[0]) * d; Y += (p[1] + q[1]) * d; }); return A ? [X / (3 * A), Y / (3 * A)] : r[0]; };
    const dedans = (p, r) => r.reduce((d, a, i) => { const b = r[(i + 1) % r.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !d : d; }, false);
    const norme = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const ecart = (a, b) => { let l = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let coin = l[0]; l[0] = i; for (let j = 1; j <= b.length; j++) { const v = Math.min(l[j] + 1, l[j - 1] + 1, coin + (a[i - 1] === b[j - 1] ? 0 : 1)); coin = l[j]; l[j] = v; } } return l[b.length]; };
    function rattacher(arr, communes, locaux) {
      const coms = communes.features.map(f => ({ k: cleNom(f.properties.shapeName || f.properties.commune), r: anneauxDe(f) })), par = {};
      const formes = arr.features.map(f => { const r = anneauxDe(f).sort((a, b) => b.length - a.length), m = milieuDe(r[0]), c = f.properties.commune ? { k: cleNom(f.properties.commune) } : coms.find(c => c.r.some(x => dedans(m, x))); const o = { r, m, com: c ? c.k : '', brut: f.properties.shapeName || f.properties.adm3_name || '', nom: '' }; (par[o.com] = par[o.com] || []).push(o); return o; });
      Object.keys(DECOUPAGE).forEach(com => {
        const l = par[cleNom(com)] || [], paires = [];
        l.forEach(o => DECOUPAGE[com].a.forEach(n => { const e = ecart(norme(o.brut), norme(n)); if (e <= Math.max(2, n.length * .4)) paires.push({ o, n, e }); }));
        const pris = new Set();
        // Noms déjà vérifiés dans le fichier local de la zone
        l.forEach(o => { const x = locaux && locaux.features.find(f => anneauxDe(f).some(r => dedans(o.m, r))); const n = x && DECOUPAGE[com].a.find(n => norme(n) === norme(x.properties.shapeName)); if (n && !pris.has(n)) { o.nom = n; pris.add(n); } });
        paires.sort((a, b) => a.e - b.e).forEach(p => { if (!p.o.nom && !pris.has(p.n)) { p.o.nom = p.n; pris.add(p.n); } });
      });
      Object.keys(DECOUPAGE).forEach(com => {
        const l = (par[cleNom(com)] || []).filter(o => !o.nom), libres = DECOUPAGE[com].a.filter(n => !(par[cleNom(com)] || []).some(o => o.nom === n)), reste = [];
        l.forEach(o => libres.forEach(n => { const a = norme(o.brut), b = norme(n), e = a.includes(b) || b.includes(a) ? 0 : ecart(a, b) / Math.max(a.length, b.length); if (a && e < .6) reste.push({ o, n, e }); }));
        reste.sort((a, b) => a.e - b.e).forEach(p => { const i = libres.indexOf(p.n); if (!p.o.nom && i !== -1) { p.o.nom = p.n; libres.splice(i, 1); } });
      });
      return formes;
    }
    async function fondArrondissements() {
      for (const url of ['assets/geo/arrondissements-benin.geojson', 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/9469f09/releaseData/gbOpen/BEN/ADM3/geoBoundaries-BEN-ADM3_simplified.geojson']) {
        try { const r = await fetch(url); if (r.ok) return await r.json(); } catch (e) { /* source suivante */ }
      }
      return null;
    }
    async function fondBenin() {
      for (const url of ['assets/geo/communes-benin.geojson', 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/9469f09/releaseData/gbOpen/BEN/ADM2/geoBoundaries-BEN-ADM2_simplified.geojson']) {
        try { const r = await fetch(url); if (r.ok) return await r.json(); } catch (e) { /* source suivante */ }
      }
      return null;
    }
    function dessiner() {
      corps.innerHTML = '';
      territoire.hidden = !!(etat.dep || etat.autreZone);
      const coche = (lib, k) => h('label', { style: 'margin-right:14px' }, h('input', Object.assign({ type: 'checkbox', onchange: e => { etat[k] = e.target.checked; dessiner(); } }, etat[k] ? { checked: 'checked' } : {})), ' ' + lib);
      corps.appendChild(h('div', coche('Noms des arrondissements', 'nomsArr'), coche('Noms des communes', 'nomsCom'), Object.keys(RESEAUX).map(k => coche(RESEAUX[k].lib, k)), coche('Points des cas', 'points'), coche('Seulement entre les lieux des cas', 'itineraire')));
      Object.keys(RESEAUX).forEach(k => { if (etat[k]) chargerReseau(k); });
      if (etat.style) corps.appendChild(reglage());
      if (!etat.formes && etat.benin) corps.appendChild(h('div.alerte', 'Découpage national des arrondissements indisponible : la carte élargie reste par commune. Vérifiez la connexion ou ajoutez arrondissements-benin.geojson dans assets/geo.'));
      if (etat.dep || etat.autreZone ? !etat.benin : !etat.geo || !etat.communes) { corps.appendChild(h('div.alerte.rouge', etat.dep || etat.autreZone ? 'Fond des communes indisponible : vérifiez la connexion ou placez communes-benin.geojson dans assets/geo.' : 'Fond de carte absent (dossier assets/geo).')); return; }
      const evts = evenements().filter(x => !etat.maladie || x.nom === etat.maladie);
      const tracer = x => etat.dep || etat.autreZone ? carteDepartement(x.nom, x.cas) : role() === 'ADMIN' && !etat.lieu && etat.deps ? carteNationale(x.nom, x.cas) : !etat.lieu && etat.benin && horsZone(x.cas) ? carteDepartement(x.nom, x.cas) : uneCarte(x.nom, x.cas);
      const blocs = evts.map(x => { try { return tracer(x); } catch (e) { console.error(e); return h('div.alerte.rouge', 'Carte « ' + x.nom + ' » : ' + e.message + ''); } });
      let choisi = Math.max(0, evts.findIndex(x => x.cas.length));
      const montrer = () => blocs.forEach((b, i) => { b.hidden = i !== choisi; });
      const sel = h('select', { 'aria-label': 'Carte affichée', onchange: e => { choisi = +e.target.value; montrer(); } }, evts.map((x, i) => h('option', { value: i }, x.nom + ' (' + x.cas.length + ')')));
      sel.value = choisi; montrer();
      corps.append(h('div.barre', sel, h('button.btn.sec.petit', { onclick: () => sortir(blocs.filter(b => b.source).map(b => b.source()), 'Cartes_' + etat.annee) }, 'Imprimer toutes (une par page)')), ...blocs);
    }
    // Communes de la zone du compte lorsqu'il ne s'agit pas de Djidja-Abomey-Agbangnizoun (seule zone au fond détaillé local)
    function autreZone(rep) {
      if (rep.departement || role() === 'ADMIN' || role() === 'ECRAN') return null;
      let l = (rep.communes || []).map(cleNom).filter(x => x);
      if (!l.length && rep.siege) {   // serveur pas encore mis à jour : zone déduite de la commune du centre
        const c = Object.keys(DECOUPAGE).find(k => cleNom(k) === cleNom(rep.siege.commune));
        if (c) l = Object.keys(DECOUPAGE).filter(k => DECOUPAGE[k].z === DECOUPAGE[c].z).map(cleNom);
      }
      const ici = Object.keys(APP.ARRONDISSEMENTS).map(cleNom);
      return l.length && !l.some(x => ici.indexOf(x) !== -1) ? l : null;
    }
    async function charger() {
      try { const rep = await U.appel('carte', { annee: etat.annee }); etat.cas = rep.cas; etat.style = rep.style; etat.zone = rep.zone || ''; etat.dep = rep.departement || ''; etat.structure = rep.structure || ''; etat.siege = rep.siege || null; etat.autreZone = autreZone(rep); if (!etat.benin) etat.benin = await fondBenin(); if (etat.benin && !etat.formes) { const a = await fondArrondissements(); if (a) etat.formes = rattacher(a, etat.benin, etat.geo); } } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      choix.innerHTML = ''; choix.appendChild(h('option', { value: '' }, 'Tous les événements'));
      evenements().forEach(x => choix.appendChild(h('option', { value: x.nom }, x.nom)));
      etat.maladie = ''; dessiner();
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Carte des cas'), h('p', 'Selon le lieu de résidence du patient.')),
      h('div.barre', choix, territoire = h('select', { 'aria-label': 'Territoire', onchange: e => { etat.lieu = e.target.value; dessiner(); } }, h('option', { value: '' }, role() === 'ADMIN' ? 'Tout le Bénin' : 'Toute la zone sanitaire'), Object.keys(APP.ARRONDISSEMENTS).map(c => h('optgroup', { label: c }, h('option', { value: 'c|' + c }, 'Commune de ' + c), APP.ARRONDISSEMENTS[c].map(a => h('option', { value: 'a|' + c + '|' + a }, a))))), h('select', { 'aria-label': 'Année de la carte', onchange: e => { etat.annee = +e.target.value; charger(); } }, [0, 1, 2].map(i => h('option', { value: etat.annee - i }, String(etat.annee - i)))))), corps);
    try { const r = await fetch('assets/geo/arrondissements.geojson'); if (r.ok) etat.geo = await r.json(); const c = await fetch('assets/geo/communes.geojson'); if (c.ok) etat.communes = await c.json(); } catch (e) { /* fichier non fourni */ }
    try { const r = await fetch('assets/geo/departements.geojson'); if (r.ok) etat.deps = await r.json(); } catch (e) { /* carte de zone */ }
    await charger();
  }

  async function tableauBord(zone) {
    const etat = { annee: U.semaineEpi(U.today()).annee, toute: false };
    const corps = h('div');
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r;
      try { r = await U.appel('tableauBord', { annee: etat.annee, depuis: etat.toute ? 1 : undefined }); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const departement = role() === 'FOCAL' && U.Session.get().user.Portee === 'DEPARTEMENT';
      if (r.parZone) { dessinerZones(corps, r, etat.annee); return; }
      // Ancien serveur : on n'affiche jamais les formations sanitaires au département
      if (departement) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', 'Mettez à jour Code.gs sur le serveur pour afficher le tableau par zone sanitaire.')); return; }
      const t = r.total, prompt = pct(t.promptes, t.attendus), compl = pct(t.valides, t.attendus);
      const jauge = (lib, v, aide) => h('div.carte.jauge', h('div.valeur' + (v === null ? '' : v >= 80 ? '.ok' : v >= 50 ? '.moyen' : '.bas'), fmtPct(v)), h('b', lib), h('span.muet.petit', aide));
      const titre = { P: 'Envoyé à temps', T: 'Envoyé en retard', M: 'Non envoyé', E: 'Délai non échu' };
      const admin = role() === 'ADMIN';
      // Taux d’un ensemble de cases : [promptitude, complétude]
      const taux = cells => { const n = cells.filter(c => c !== 'E').length, p = cells.filter(c => c === 'P').length, t = cells.filter(c => c === 'T').length; return [pct(p, n), pct(p + t, n)]; };
      const groupes = [];
      r.lignes.forEach(l => { const nom = admin || r.territoire || role() === 'ECRAN' ? l.detail : ''; let g = groupes.find(x => x.nom === nom); if (!g) groupes.push(g = { nom, lignes: [] }); g.lignes.push(l); });
      const tous = ls => [].concat(...ls.map(l => l.cells));
      const parSemaine = (ls, k) => r.semaines.map((s, i) => taux(ls.map(l => l.cells[i]))[k]);
      const couleur = v => v === null ? '' : v >= 80 ? '.ok' : v >= 50 ? '.moyen' : '.bas';
      const carte = (nom, ls) => { const t = taux(tous(ls)); return h('div.carte.jauge', { style: 'padding:8px 12px;min-width:150px' }, h('b', nom),
        ['Promptitude', 'Complétude'].map((lib, k) => h('div.petit', lib + ' ', h('b' + couleur(t[k]), fmtPct(t[k]))))); };
      const n = r.semaines.length;
      const mois = r.semaines.map(x => new Date(new Date(U.bornes(etat.annee, x).debut).getTime() + 3 * 864e5).toLocaleDateString('fr-FR', { month: 'long' }));
      const bandeMois = mois.reduce((l, m) => { if (l.length && l[l.length - 1][0] === m) l[l.length - 1][1]++; else l.push([m, 1]); return l; }, []);
      const rangTotal = (lib, ls, k) => h('tr.total', h('td'), h('td.nom', lib), parSemaine(ls, k).map(v => h('td', v === null ? '' : String(Math.round(v)))),
        h('td', k === 0 ? fmtPct(taux(tous(ls))[0]) : ''), h('td', k === 1 ? fmtPct(taux(tous(ls))[1]) : ''));
      const rangs = []; let num = 0;
      groupes.forEach(g => {
        if (g.nom) rangs.push(h('tr.groupe', h('td'), h('td.nom', g.nom.toUpperCase()), h('td', { colspan: n + 2 })));
        g.lignes.forEach(l => { const t = taux(l.cells); rangs.push(h('tr', h('td', String(++num)), h('td.nom', l.nom),
          l.cells.map(c => h('td.x.' + c, { title: titre[c], 'aria-label': titre[c] })), h('td', fmtPct(t[0])), h('td', fmtPct(t[1])))); });
        if (g.nom) rangs.push(rangTotal('Promptitude ' + g.nom, g.lignes, 0), rangTotal('Complétude ' + g.nom, g.lignes, 1));
      });
      const toutes = [].concat(...groupes.map(g => g.lignes));
      rangs.push(rangTotal('Promptitude globale', toutes, 0), rangTotal('Complétude globale', toutes, 1));
      corps.innerHTML = '';
      const tableau = !n ? h('div.carte.vide', 'Aucune semaine à afficher pour cette période.')
        : h('div.carte', h('button.btn.petit', { style: 'margin-bottom:8px', onclick: () => excel(r.semaines, groupes).catch(e => U.toast(e.message, true)) }, 'Télécharger en Excel'), ' ', h('button.btn.sec.petit', { style: 'margin-bottom:8px', onclick: () => sortir(pagesTableau(r.semaines, groupes, etat.annee), 'Promptitude_' + etat.annee) }, 'Imprimer le tableau'),
          h('div.defil', h('table.xl', h('thead',
            h('tr', h('th.grand', { colspan: n + 4 }, 'TABLEAU DE PROMPTITUDE ET DE COMPLÉTUDE ' + etat.annee)),
            h('tr', h('th.grand', { colspan: n + 4 }, 'Semaine Épidémiologique')),
            h('tr', h('th', { colspan: 2 }), bandeMois.map(([m, c]) => h('th.mois', { colspan: c }, m)), h('th', { colspan: 2 })),
            h('tr', h('th', 'N°'), h('th', 'FORMATIONS SANITAIRES'), r.semaines.map(x => h('th', String(x))), h('th', 'Promptitude (%)'), h('th', 'Complétude (%)'))),
            h('tbody', rangs))));
      const legende = h('div.legende', ['P', 'T', 'M', 'E'].map(c => h('span', h('span.bp.' + c), ' ' + titre[c])), h('span.muet', 'Le rapport est évalué chaque lundi suivant la semaine, avant 10 h (première validation retenue).'));
      if (r.transmissions) corps.append(h('div.carte', h('h2', 'Transmission au département'),
        h('p.petit.muet', 'À valider chaque semaine au plus tard le lundi à 23 h 59. Seule la première transmission est enregistrée.'),
        r.transmissions.length ? r.transmissions.map(t => h('div.ligne-archive',
          h('span', h('b', 'S' + t.semaine + ' ' + t.annee), ' · ', t.date ? (t.code === 'P' ? 'Prompt' : 'En retard') + ', transmis le ' + Rapport.dateHeure(t.date) + ' par ' + t.par : (t.code === 'M' ? 'Non transmis (délai dépassé)' : 'À transmettre avant le ' + Rapport.dateHeure(t.echeance))),
          t.date ? null : h('button.btn.petit', { type: 'button', onclick: async () => {
            if (!await U.confirmer('Valider et transmettre la semaine ' + t.semaine + ' au département ?', 'Transmettre')) return;
            try { await U.appel('transmettreZone', { annee: t.annee, semaine: t.semaine }); await charger(); } catch (x) { U.toast(x.message, true); }
          } }, 'Valider et transmettre'))) : h('p.muet', 'Aucune semaine à transmettre pour le moment.')));
      corps.append(h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px' }, admin ? groupes.map(g => carte(g.nom, g.lignes)) : null, carte('Global', r.lignes)), tableau, legende);
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Tableau de bord'), h('p', U.Session.get().user.Portee === 'DEPARTEMENT' ? 'Transmission des rapports par zone sanitaire : prompte si validée par la zone au plus tard le lundi à 23 h 59.' : role() === 'ADMIN' ? 'Promptitude et complétude de la transmission des rapports par formation sanitaire.' : role() === 'FOCAL' ? 'Promptitude et complétude de votre centre et de ses services.' : 'Promptitude et complétude de votre service.')),
      h('div.barre', h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; charger(); } }, optAnnees(etat.annee)))), corps);
    await charger();
  }

  // ------------------------------------------------------------ Archives
  // Seul endroit d'où une fiche de notification s'imprime
  const boutonImprimer = f => U.h('button.btn.petit', { type: 'button', onclick: () => window.ouvrirPapier(f.ID, true) }, 'Aperçu / imprimer');

  async function archives(zone) {
    const portee = U.Session.get().user.Portee;
    if (role() === 'FOCAL' && ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(portee) !== -1) return archivesZones(zone);
    const r0 = role(), cur = U.semaineEpi(U.today());
    let annee = cur.annee;
    const corps = h('div');
    const groupe = (items, cle) => { const m = {}; items.forEach(x => { const k = cle(x); (m[k.id] = m[k.id] || { nom: k.nom, items: [] }).items.push(x); }); return Object.keys(m).map(k => m[k]).sort((a, b) => a.nom.localeCompare(b.nom)); };
    const parSemaine = (items) => { const m = {}; items.forEach(x => { (m[x.Semaine] = m[x.Semaine] || []).push(x); }); return Object.keys(m).map(Number).sort((a, b) => b - a).map(s => ({ semaine: s, items: m[s] })); }; // la dernière semaine d'abord
    const entete = s => { const b = U.bornes(annee, s); return 'S' + s + ' · ' + U.dateCourte(b.debut) + ' → ' + U.dateCourte(b.fin); };

    function dossierSemaines(items, ligne) {
      return parSemaine(items).map(w => h('details.semaine-dossier', h('summary', entete(w.semaine), h('span.badge', String(w.items.length))), h('div.contenu-dossier', w.items.map(ligne))));
    }
    function lienRapport(x) { return '#/rapport/' + x.Annee + '/' + x.Semaine + '/' + (r0 === 'ADMIN' ? x.FSId : '_') + '/' + (x.ServiceId || ''); }
    const ligneRapport = x => h('div.ligne-archive', h('span', (x.ServiceNom ? 'Service ' + x.ServiceNom : 'Rapport du centre') + ' — ', x.Statut === 'Validé' ? h('span.badge.vert', 'Validé le ' + Rapport.dateHeure(x.DateValidation)) : h('span.badge.ocre', 'Brouillon')), h('a.btn.sec.petit', { href: lienRapport(x) }, 'Ouvrir / imprimer'));
    const ligneFiche = f => h('div.ligne-archive', h('span', h('b', (FicheSchemas.SCHEMAS[f.Type] || {}).court || f.Type), ' · ', f.Maladie || '', f.Patient ? ' · ' + f.Patient : '', ' · ' + U.fmtDate(f.DateNotification), f.NumEpid ? h('span.badge.bleu', 'EPID ' + f.NumEpid) : null, f.Deces === 'Oui' ? h('span.badge.rouge', 'Décès') : null), h('span', boutonImprimer(f), ' ', h('a.btn.sec.petit', { href: '#/fiche/' + f.ID }, 'Ouvrir')));

    function section(titreSec, items, cleDossier, ligne, vide) {
      const contenu = !items.length ? h('p.muet', vide) : cleDossier
        ? groupe(items, cleDossier).map(g => h('details.dossier', { open: false }, h('summary', '📁 ' + g.nom, h('span.badge', String(g.items.length))), h('div.contenu-dossier', dossierSemaines(g.items, ligne))))
        : dossierSemaines(items, ligne);
      return h('div.carte', h('h2', titreSec), contenu);
    }
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let lf, lr;
      try { [lf, lr] = await Promise.all([U.appel('listFiches', { annee, limite: 5000 }), U.appel('listReports', { annee, tous: true })]); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const rapports = lr.rapports, fiches = lf.fiches;
      let cleR = null, cleF = null;
      if (r0 === 'ADMIN') { cleR = x => ({ id: x.FSId, nom: x.FSNom + ' (' + x.Commune + ')' }); cleF = x => ({ id: x.FSId, nom: x.FSNom + ' (' + x.Commune + ')' }); }
      else if (r0 === 'FOCAL') { cleR = x => ({ id: x.ServiceId || '_', nom: x.ServiceNom ? 'Service ' + x.ServiceNom : 'Centre (tous services)' }); cleF = x => ({ id: x.ServiceId || '_', nom: x.ServiceNom ? 'Service ' + x.ServiceNom : 'Centre (hors service)' }); }
      corps.innerHTML = '';
      if (lf.total > fiches.length) corps.appendChild(h('div.alerte', 'Seules les ' + fiches.length + ' fiches les plus récentes sont affichées (sur ' + lf.total + ').'));
      corps.append(section('Rapports hebdomadaires', rapports, cleR, ligneRapport, 'Aucun rapport enregistré cette année.'), section('Fiches de notification', fiches, cleF, ligneFiche, 'Aucune fiche notifiée cette année.'));
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Archives'), h('p', r0 === 'ADMIN' ? 'Par formation sanitaire, puis par semaine épidémiologique ; rapports et fiches séparés. La plus récente en premier.' : r0 === 'FOCAL' ? 'Par service, puis par semaine épidémiologique ; rapports et fiches séparés. La plus récente en premier.' : 'Par semaine épidémiologique ; rapports et fiches séparés. La plus récente en premier.')),
      choixAnnee(annee, a => { annee = a; charger(); })), corps);
    await charger();
  }

  // Département, zone, commune : rapports compilés, par zone sanitaire puis par semaine
  async function archivesZones(zone) {
    const s = U.Session.get(), u = s.user, fs = s.fs || {};
    let annee = U.semaineEpi(U.today()).annee;
    const corps = h('div');
    function semaine(z, w) {
      const b = U.bornes(annee, w.semaine), boite = h('div.contenu-dossier');
      let charge = false;
      return h('details.semaine-dossier', { ontoggle: async e => {
        if (!e.target.open || charge) return;
        charge = true; boite.innerHTML = ''; boite.appendChild(h('p.chargement', 'Chargement…'));
        const an = annee;
        try {
          const d = Rapport.normaliser((await U.appel('archivesZones', { annee: an, semaine: w.semaine, zone: z.nom })).data);
          const lieu = { Departement: fs.Departement, ZoneSanitaire: z.nom, Commune: u.Portee === 'COMMUNE' ? fs.Commune : 'Toutes', Nom: 'Toutes', Cachet: u.Cachet || '' };
          boite.innerHTML = '';
          boite.append(h('button.btn.petit', { type: 'button', onclick: () => Rapport.imprimer(d, { annee: an, semaine: w.semaine, semaineFin: w.semaine, fs: lieu, soumis: { statut: 'Validé', validateur: u } }) }, 'Télécharger le rapport (PDF)'), Rapport.vue(d, false).el);
        } catch (x) { charge = false; boite.innerHTML = ''; boite.appendChild(h('div.alerte.rouge', x.message)); }
      } }, h('summary', 'S' + w.semaine + ' · ' + U.dateCourte(b.debut) + ' → ' + U.dateCourte(b.fin), h('span.badge', w.rapports + ' rapport(s)')), boite);
    }
    async function charger() {
      const an = annee;
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r, lf;
      try { [r, lf] = await Promise.all([U.appel('archivesZones', { annee: an }), U.appel('listFiches', { annee: an, limite: 5000 })]); } catch (e) { if (an === annee) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); } return; }
      if (an !== annee) return;   // une autre année a été choisie entre-temps
      corps.innerHTML = '';
      // Fiches : toutes celles de la zone pour la zone sanitaire ; ses propres notifications pour la commune et le département
      const parFs = {};
      lf.fiches.forEach(f => { (parFs[f.FSId] = parFs[f.FSId] || []).push(f); });
      const dossiersFiches = Object.values(parFs).sort((a, b) => a[0].FSNom.localeCompare(b[0].FSNom)).map(l => h('details.dossier', h('summary', '📁 ' + l[0].FSNom, h('span.badge', String(l.length))),
        h('div.contenu-dossier', l.map(f => h('div.ligne-archive', h('span', h('b', (FicheSchemas.SCHEMAS[f.Type] || {}).court || f.Type), ' · S' + f.Semaine, f.Patient ? ' · ' + f.Patient : '', ' · ' + U.fmtDate(f.DateNotification)), boutonImprimer(f))))));
      const blocFiches = h('div.carte', h('h2', 'Fiches de notification'), lf.total > lf.fiches.length ? h('div.alerte', 'Seules les ' + lf.fiches.length + ' fiches les plus récentes sont affichées (sur ' + lf.total + ').') : null,
        dossiersFiches.length ? dossiersFiches : h('p.muet', 'Aucune fiche en ' + an + '.'));
      if (!r.zones || !r.zones.length) return corps.append(h('div.carte.vide', 'Aucun rapport validé en ' + an + '.'), blocFiches);
      corps.appendChild(h('div.carte', r.zones.map(z => h('details.dossier', { open: r.zones.length === 1 }, h('summary', '📁 Zone sanitaire ' + z.nom, h('span.badge', z.semaines.length + ' semaine(s)')), h('div.contenu-dossier', z.semaines.map(w => semaine(z, w)))))));
      corps.appendChild(blocFiches);
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Archives'), h('p', 'Rapports validés, par zone sanitaire puis par semaine ; fiches de notification par formation sanitaire. La plus récente en premier.')),
      choixAnnee(annee, a => { annee = a; charger(); })), corps);
    await charger();
  }

  // ------------------------------------------------------------ Courbes épidémiques
  // Fiche « courbe de notification hebdomadaire » (A4 paysage), un carreau = un cas
  // En-tête selon le modèle « courbe de notification hebdomadaire des MPE », et titre de l'axe des ordonnées
  function entete(sr, lieu, annee, W, k, g, haut, bas) {
    const net = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const communes = lieu.communes || [], commune = lieu.commune || (communes.length && communes.length <= 3 ? communes.join(', ') : 'Toutes');
    const champ = (x, y, lib, v, taille, a) => '<text x="' + x + '" y="' + y + '" font-size="' + taille * k + '" ' + (a || '') + '><tspan font-weight="bold">' + net(lib) + ' : </tspan>' + net(v) + '</text>';
    const milieu = (bas + haut) / 2;
    return '<rect x="10" y="8" width="' + (W - 20) + '" height="' + 28 * k + '" fill="#d9d9d9" stroke="#000" stroke-width="2"/>' +
      '<text x="' + W / 2 + '" y="' + (8 + 20 * k) + '" font-size="' + 18 * k + '" font-weight="bold" text-anchor="middle">COURBE DE NOTIFICATION HEBDOMADAIRE DES MPE</text>' +
      champ(12, 8 + 50 * k, lieu.departement ? 'DÉPARTEMENT' : 'ZONE SANITAIRE', lieu.departement || lieu.zone, 13) + '<text x="' + W / 2 + '" y="' + (8 + 50 * k) + '" font-size="' + 13 * k + '" text-anchor="middle">(Histogramme)</text>' + champ(W - 12, 8 + 50 * k, 'ANNÉE', annee, 13, 'text-anchor="end"') +
      champ(12, 8 + 75 * k, 'Commune', commune, 13) + champ(W * .37, 8 + 75 * k, 'Formation sanitaire', lieu.centre || 'Toutes', 13) +
      champ(W - 12, 8 + 75 * k, FicheSchemas.REPORT.maladies.some(m => m.k === sr.maladie) ? 'Maladie' : 'Événement', sr.maladie, 16, 'text-anchor="end"') +
      '<text transform="translate(' + 16 * k + ' ' + milieu + ') rotate(-90)" font-size="' + 13 * k + '" text-anchor="middle">Nombre de cas</text>' +
      '<path d="M' + 24 * k + ' ' + (milieu + 45 * k) + 'V' + (milieu - 75 * k) + '" stroke="#000" stroke-width="1.5"/><path d="M' + 24 * k + ' ' + (milieu - 85 * k) + 'l-5 12h10z"/>';
  }
  function histogramme(sr, nb, st, lieu, annee, courante) {
    const W = 1120, H = 790, g = 58, haut = 100, zw = 1032, zh = 490, bas = haut + zh, w = zw / nb;
    const ech = Math.max(25, Math.ceil(Math.max(0, ...sr.cas) / 5) * 5), u = zh / ech;
    const net = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const txt = (x, y, t, taille, a) => '<text x="' + x + '" y="' + y + '" font-size="' + taille + '" ' + (a || '') + '>' + net(t) + '</text>';
    const ligne = (x1, y1, x2, y2, c, e) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (c || '#000') + '" stroke-width="' + (e || .6) + '"/>';
    const gras = 'font-weight="bold"', milieu = 'text-anchor="middle" font-weight="bold"';
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;background:#fff" font-family="Arial, sans-serif" fill="#000">';
    s += '<rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    const uid = 'r' + Math.random().toString(36).slice(2, 8), raye = t => 'url(#' + uid + t + ')';
    s += '<defs>' + [['ds', st.suspect], ['dc', st.confirme]].map(([t, fond]) => '<pattern id="' + uid + t + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="' + fond + '"/><rect width="2.5" height="6" fill="' + st.deces + '"/></pattern>').join('') + '</defs>';
    s += entete(sr, lieu, annee, W, 1, haut, haut, bas);
    for (let v = 0; v <= ech; v++) { s += ligne(g, bas - v * u, g + zw, bas - v * u, '#000', v % 5 ? .5 : 1.4); if (v && !(v % 5)) s += txt(g - 8, bas - v * u + 4, v, 11, 'text-anchor="end" font-weight="bold"'); }
    for (let i = 0; i <= nb; i++) s += ligne(g + i * w, haut, g + i * w, bas);
    sr.cas.forEach((n, i) => {
      const x = g + i * w, d = sr.decesSem[i], c = sr.confSem[i], dc = (sr.decConf || [])[i] || 0;
      for (let k = 0; k < n; k++) s += '<rect x="' + x + '" y="' + (bas - (k + 1) * u) + '" width="' + w + '" height="' + u + '" fill="' + (k < dc ? raye('dc') : k < d ? raye('ds') : k < d + c ? st.confirme : st.suspect) + '" stroke="#000" stroke-width=".5"/>';
      if (!n && i < courante) s += ligne(x - .3, bas - 2.5, x + w + .3, bas - 2.5, st.suspect, 5);
      s += txt(x + w / 2, bas + 16, i + 1, 10, 'text-anchor="middle"');
    });
    s += txt(g - 8, bas + 16, 0, 10, 'text-anchor="end"') + txt(985, bas + 40, 'Semaines épidémiologiques', 13, 'text-anchor="end"') + ligne(995, bas + 36, 1078, bas + 36, '#000', 1.5) + '<path d="M1090 ' + (bas + 36) + 'l-12 -5v10z"/>';
    let x = 120; s += txt(30, bas + 58, 'Légende :', 13, gras);
    (sr.legende || [['suspect', 'Suspect'], ['confirme', 'Confirmé'], ['ds', 'Suspect décédé'], ['dc', 'Confirmé décédé']]).forEach(([k, t]) => { s += '<rect x="' + x + '" y="' + (bas + 47) + '" width="14" height="14" fill="' + (k === 'ds' || k === 'dc' ? raye(k) : st[k]) + '" stroke="#000"/>' + txt(x + 20, bas + 59, t, 13); x += 48 + t.length * 8; });
    couper(titreCourbe(sr, nb, lieu, annee, courante), 1060, 19).forEach((t, i) => { s += txt(560, bas + 108 + i * 24, t, 19, milieu); });
    return s + txt(1090, H - 8, lieu.departement ? piedDep(lieu.departement) : (st.pied || 'Centre de la Surveillance Épidémiologique de la Zone Sanitaire') + ' ' + (lieu.zone || ''), 12, 'text-anchor="end"') + '</svg>';
  }
  // La même courbe, dessinée à la forme de l'écran avec de grands caractères (affichage en boucle)
  function histogrammeEcran(sr, nb, st, lieu, annee, courante, f) {
    const W = f.L, H = f.H, g = 80, haut = 150, bas = H - 194, zw = W - g - 20, w = zw / nb;
    const max = Math.max(0, ...sr.cas), ech = Math.max(10, Math.ceil(max / 5) * 5), u = (bas - haut) / ech;
    const pas = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(p => p * u >= 28) || 10000;
    const net = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const txt = (x, y, t, taille, a) => '<text x="' + x + '" y="' + y + '" font-size="' + taille + '" ' + (a || '') + '>' + net(t) + '</text>';
    const ligne = (x1, y1, x2, y2, c, e) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="' + e + '"/>';
    const gras = 'font-weight="bold"', milieu = 'text-anchor="middle" font-weight="bold"';
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" style="display:block;width:100%;height:100%;background:#fff" font-family="Arial, sans-serif" fill="#000">';
    s += '<rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    const uid = 'r' + Math.random().toString(36).slice(2, 8), raye = t => 'url(#' + uid + t + ')';
    s += '<defs>' + [['ds', st.suspect], ['dc', st.confirme]].map(([t, fond]) => '<pattern id="' + uid + t + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="' + fond + '"/><rect width="2.5" height="6" fill="' + st.deces + '"/></pattern>').join('') + '</defs>';
    s += entete(sr, lieu, annee, W, 1.45, haut, haut, bas);
    for (let v = 0; v <= ech; v += pas) s += ligne(g, bas - v * u, g + zw, bas - v * u, v ? '#bbb' : '#000', v ? 1 : 2) + txt(g - 10, bas - v * u + 7, v, 20, 'text-anchor="end" font-weight="bold"');
    s += ligne(g, haut, g, bas, '#000', 2);
    sr.cas.forEach((n, i) => {
      const x = g + i * w, d = sr.decesSem[i], c = sr.confSem[i], dc = (sr.decConf || [])[i] || 0;
      [[0, dc, raye('dc')], [dc, d - dc, raye('ds')], [d, c, st.confirme], [d + c, n - d - c, st.suspect]].forEach(([de, nombre, couleur]) => { if (nombre > 0) s += '<rect x="' + x + '" y="' + (bas - (de + nombre) * u) + '" width="' + w + '" height="' + (nombre * u) + '" fill="' + couleur + '" stroke="#000" stroke-width="1"/>'; });
      if (!n && i < courante) s += ligne(x - .3, bas - 3, x + w + .3, bas - 3, st.suspect, 6);
      s += txt(x + w / 2, bas + 22, i + 1, Math.min(17, w * .72), 'text-anchor="middle"');
    });
    s += txt(W - 20, bas + 48, 'Semaines épidémiologiques  ⟶', 18, 'text-anchor="end"');
    let x = 20; (sr.legende || [['suspect', 'Suspect'], ['confirme', 'Confirmé'], ['ds', 'Suspect décédé'], ['dc', 'Confirmé décédé']]).forEach(([k, t]) => { s += '<rect x="' + x + '" y="' + (bas + 48) + '" width="22" height="22" fill="' + (k === 'ds' || k === 'dc' ? raye(k) : st[k]) + '" stroke="#000"/>' + txt(x + 30, bas + 66, t, 21, gras); x += 64 + t.length * 13; });
    const titres = couper(titreCourbe(sr, nb, lieu, annee, courante), W - 60, 27);
    titres.forEach((t, i) => { s += txt(W / 2, H - 40 - (titres.length - 1 - i) * 33, t, 27, milieu); });
    return s + txt(W - 20, H - 8, lieu.departement ? piedDep(lieu.departement) : (st.pied || 'Centre de la Surveillance Épidémiologique de la Zone Sanitaire') + ' ' + (lieu.zone || ''), 14, 'text-anchor="end"') + '</svg>';
  }
  // Une seule courbe ou carte par feuille A4 paysage, en pleine page
  function imprimer(svgs) {
    const f = window.open('', '_blank');
    if (!f) return U.toast('Autorisez les fenêtres pour imprimer.', true);
    f.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Impression</title><style>@page{size:A4 landscape;margin:6mm}html,body{margin:0;padding:0}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}div{width:283mm;height:196mm;overflow:hidden;break-after:page}div:last-child{break-after:auto}svg{display:block;width:100%!important;height:100%!important;max-width:none!important}</style>' + svgs.map(x => '<div>' + x + '</div>').join(''));
    f.document.close(); setTimeout(() => f.print(), 400);
  }
  // Ordinateur : boîte d'impression en paysage. Téléphone ou tablette : fichier PDF en paysage.
  function sortir(sources, nom) {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) return imprimer(sources);
    pdfPaysage(sources, nom).catch(() => U.toast('PDF impossible à créer.', true));
  }
  async function pdfPaysage(sources, nom) {
    const images = [];
    for (const source of sources) {
      const d = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement, v = d.getAttribute('viewBox').split(' ').map(Number), img = new Image();
      d.setAttribute('width', v[2]); d.setAttribute('height', v[3]); d.removeAttribute('style');
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(d));
      await img.decode();
      const c = document.createElement('canvas'); c.width = 2526; c.height = 1786;
      const x = c.getContext('2d'), k = Math.min((c.width - 40) / v[2], (c.height - 40) / v[3]);
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, (c.width - v[2] * k) / 2, (c.height - v[3] * k) / 2, v[2] * k, v[3] * k);
      images.push(atob(c.toDataURL('image/jpeg', .92).split(',')[1]));
    }
    const flux = (tete, corps) => '<<' + tete + '/Length ' + corps.length + '>>stream\n' + corps + '\nendstream';
    const objets = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[' + images.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + ']/Count ' + images.length + '>>'];
    images.forEach((jpg, i) => { const n = 3 + i * 3;
      objets.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</XObject<</I ' + (n + 1) + ' 0 R>>>>/Contents ' + (n + 2) + ' 0 R>>',
        flux('/Type/XObject/Subtype/Image/Width 2526/Height 1786/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode', jpg), flux('', 'q 842 0 0 595 0 0 cm /I Do Q')); });
    let pdf = '%PDF-1.4\n'; const pos = objets.map((o, i) => { const p = pdf.length; pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; return p; });
    const xref = pdf.length, n = objets.length + 1;
    pdf += 'xref\n0 ' + n + '\n0000000000 65535 f \n' + pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<</Size ' + n + '/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Uint8Array.from(pdf, ch => ch.charCodeAt(0))], { type: 'application/pdf' }));
    a.download = nom.replace(/[^\p{L}\d]+/gu, '_') + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
  }
  // Tableau de promptitude dessiné en pages A4 paysage
  function pagesTableau(semaines, groupes, annee) {
    const net = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'), COUL = { P: '#00b050', T: '#ffff00', M: '#ff0000', E: '#c9ced1' };
    const pc = (cells, ok) => { const n = cells.filter(c => c !== 'E').length; return n ? Math.round(100 * cells.filter(c => ok.indexOf(c) !== -1).length / n) + ' %' : ''; };
    const rangs = []; let num = 0;
    groupes.forEach(g => { if (g.nom) rangs.push({ titre: g.nom.toUpperCase() }); g.lignes.forEach(l => rangs.push({ n: ++num, nom: l.nom, cells: l.cells })); });
    const tout = [].concat(...groupes.map(g => [].concat(...g.lignes.map(l => l.cells))));
    const w = 730 / semaines.length, pages = [], PAR = 28;
    for (let p = 0; p < rangs.length; p += PAR) {
      const lot = rangs.slice(p, p + PAR), ht = Math.min(34, 640 / lot.length);
      const t = (x, y, v, s, a) => '<text x="' + x + '" y="' + y + '" font-size="' + s + '" ' + (a || '') + '>' + net(v) + '</text>';
      const r = (x, y, l, h2, f) => '<rect x="' + x + '" y="' + y + '" width="' + l + '" height="' + h2 + '" fill="' + f + '" stroke="#555" stroke-width=".6"/>';
      const c = 'text-anchor="middle" font-weight="bold"';
      let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1123 794" font-family="Arial, sans-serif"><rect width="1123" height="794" fill="#fff"/>';
      s += t(561, 32, 'TABLEAU DE PROMPTITUDE ET DE COMPLÉTUDE ' + annee, 22, c) + t(561, 58, 'Promptitude globale : ' + pc(tout, 'P') + '   ·   Complétude globale : ' + pc(tout, 'PT'), 15, c);
      s += t(14, 92, 'Formations sanitaires', 12, 'font-weight="bold"') + semaines.map((x, i) => t(272 + (i + .5) * w, 92, x, Math.min(12, w * .7), c)).join('') + t(1032, 92, 'Prompt.', 12, c) + t(1084, 92, 'Compl.', 12, c);
      lot.forEach((l, i) => { const y = 100 + i * ht, base = y + ht / 2 + 4;
        if (l.titre) { s += r(12, y, 1098, ht, '#dbe9f4') + t(20, base, l.titre, 12, 'font-weight="bold"'); return; }
        s += r(12, y, 260, ht, '#fff') + t(18, base, l.n + '. ' + String(l.nom).slice(0, 38), 11) + l.cells.map((v, k) => r(272 + k * w, y, w, ht, COUL[v])).join('') + r(1002, y, 108, ht, '#fff') + t(1032, base, pc(l.cells, 'P'), 11, c) + t(1084, base, pc(l.cells, 'PT'), 11, c);
      });
      [['P', 'Envoyé à temps'], ['T', 'Envoyé en retard'], ['M', 'Non envoyé'], ['E', 'Délai non échu']].forEach(([k, lib], i) => { s += r(200 + i * 190, 758, 16, 16, COUL[k]) + t(222 + i * 190, 771, lib, 13); });
      s += t(1110, 789, 'Page ' + (pages.length + 1), 10, 'text-anchor="end"');
      pages.push(s + '</svg>');
    }
    return pages;
  }

  async function courbes(zone) {
    const r0 = role(), etat = { annee: U.semaineEpi(U.today()).annee, fsId: '', serviceId: '', aire: '' };
    const corps = h('div'), filtres = h('div.barre');
    if (r0 === 'ADMIN') { const l = (await U.appel('listFS', {})).fs.filter(f => f.Actif === 'Oui').sort((a, b) => a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom)); filtres.appendChild(h('select', { 'aria-label': 'Formation sanitaire', onchange: e => { etat.fsId = e.target.value; charger(); } }, h('option', { value: '' }, 'Toute la zone sanitaire'), l.map(f => h('option', { value: f.ID }, f.Commune + ' — ' + f.Nom)))); }
    else if (r0 === 'FOCAL' && !U.Session.get().user.Portee) { const sv = (await U.appel('listServices', {})).services; if (sv.length) filtres.appendChild(h('select', { 'aria-label': 'Service', onchange: e => { etat.serviceId = e.target.value; charger(); } }, h('option', { value: '' }, 'Tout le centre'), sv.map(x => h('option', { value: x.ID }, 'Service ' + x.Nom)))); }
    filtres.appendChild(h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; charger(); } }, optAnnees(etat.annee)));
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r; try { r = await U.appel('courbe', { annee: etat.annee, fsId: etat.fsId || undefined, serviceId: etat.serviceId || undefined, aire: etat.aire || undefined }); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      corps.innerHTML = '';
      const L = r.lieu;
      if (L.aire) corps.appendChild(h('p.petit.muet', 'Courbe : seuls les cas résidant dans ' + L.aire + ' sont comptés' + (L.ailleurs ? ' (' + L.ailleurs + ' cas d’ailleurs ou sans résidence reconnue, hors courbe)' : '') + '.'));
      if (L.choix) { const s = h('select', { 'aria-label': 'Aire de santé', onchange: e => { etat.aire = e.target.value; charger(); } }, h('option', { value: 'arrondissement' }, 'Aire de santé : arrondissement'), h('option', { value: 'commune' }, 'Aire de santé : commune')); s.value = L.choix; corps.appendChild(h('div.barre', s)); }
      else if (!L.structure && !L.departement) corps.appendChild(h('div.alerte', 'Mettez à jour Code.gs sur le serveur pour les nouveaux titres et l’aire de santé.'));
      // Jamais de semaine 53, même si le serveur en renvoie une : ses cas sont comptés en semaine 52
      const a52 = t => { if (t && t.length > 52) t.splice(51, t.length - 51, t.slice(51).reduce((s, v) => s + v, 0)); };
      r.series.forEach(x => [x.cas, x.decesSem, x.confSem].forEach(a52)); Object.values(r.deces || {}).forEach(a52);
      r.nbSemaines = Math.min(52, r.nbSemaines); r.semaineCourante = Math.min(52, r.semaineCourante);
      // Toutes les lignes du rapport hebdomadaire, même à 0 cas ; une seule courbe par page
      const zeros = () => new Array(r.nbSemaines).fill(0);
      const series = FicheSchemas.REPORT.maladies.map(m => r.series.find(x => x.maladie === m.k) || { maladie: m.k, total: 0, deces: 0, cas: zeros(), decesSem: zeros(), confSem: zeros() });
      if (r.deces) FicheSchemas.REPORT.deces.forEach(d => {
        const cas = r.deces[d.k] || zeros(), mort = d.k !== 'nearMiss', total = cas.reduce((s, v) => s + v, 0);
        series.push({ maladie: d.l, phrase: PHRASE_DECES[d.k], total, deces: mort ? total : 0, cas, decesSem: zeros(), confSem: zeros(), legende: [['suspect', mort ? 'Décès' : 'Near miss']] });
      });
      else corps.appendChild(h('div.alerte', 'Courbes des décès indisponibles : mettez à jour Code.gs sur le serveur.'));
      const dessin = x => histogramme(x, r.nbSemaines, r.style, r.lieu, r.annee, r.semaineCourante);
      const cartes = series.map(x => h('div.carte.courbe.graphe', { 'data-total': x.total, 'data-nom': x.maladie }, h('div', { html: dessin(x) })));
      cartes.forEach((c, i) => { c.pourEcran = f => h('div', { html: histogrammeEcran(series[i], r.nbSemaines, r.style, r.lieu, r.annee, r.semaineCourante, f) }).firstChild; });
      let choisi = Math.max(0, series.findIndex(x => x.total));
      const montrer = () => cartes.forEach((c, i) => { c.hidden = i !== choisi; });
      const select = h('select', { 'aria-label': 'Affection', onchange: e => { choisi = +e.target.value; montrer(); } }, series.map((x, i) => h('option', { value: i }, x.maladie + ' (' + x.total + ')')));
      select.value = choisi; montrer();
      corps.append(h('div.barre', select, h('button.btn.sec.petit', { onclick: () => sortir([dessin(series[choisi])], 'Courbe_' + series[choisi].maladie + '_' + etat.annee) }, 'Imprimer cette courbe'), h('button.btn.sec.petit', { onclick: () => sortir(series.map(dessin), 'Courbes_' + etat.annee) }, 'Imprimer toutes (une par page)')), h('div', cartes));
    }
    // Calendrier épidémiologique : l'administrateur fixe la date de début de chaque année
    const corpsSem = h('div'), calendrier = h('div');
    const jour = t => t.split('-').reverse().join('/');
    const voir = a => {
      calendrier.innerHTML = '';
      calendrier.append(h('h3', 'Calendrier ' + a), h('div.defil', h('table.liste', h('tbody', Array.from({ length: 52 }, (x, i) => { const w = U.bornes(a, i + 1); return h('tr', h('td', h('b', 'S' + (i + 1))), h('td', 'du ' + jour(w.debut) + ' au ' + jour(w.fin))); })))));
    };
    function dessinerSemaines() {
      const an = +U.today().slice(0, 4), dernier = Math.max(2029, an + 3);
      corpsSem.innerHTML = '';
      corpsSem.append(...Array.from({ length: dernier - 2025 }, (x, i) => {
        const a = 2026 + i, debut = U.bornes(a, 1).debut, champ = h('input', { type: 'date', value: debut, 'aria-label': 'Début de la semaine 1 de ' + a });
        const nb = Math.round((Date.parse(U.bornes(a + 1, 1).debut) - Date.parse(debut)) / 6048e5 * 10) / 10;
        return h('div', h('div.barre', h('b', String(a)), champ,
          h('button.btn.petit', { type: 'button', onclick: async () => { try { await U.appel('setSemaines', { annee: a, debut: champ.value }); U.toast('Calendrier ' + a + ' enregistré.'); dessinerSemaines(); voir(a); charger(); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer'),
          h('button.btn.sec.petit', { type: 'button', onclick: () => voir(a) }, 'Voir le calendrier')),
          nb === 52 ? null : h('div.alerte', 'Entre le début de ' + a + ' et celui de ' + (a + 1) + ', il y a ' + String(nb).replace('.', ',') + ' semaines au lieu de 52. Vérifiez les deux dates.'));
      }));
    }
    if (r0 === 'ADMIN') dessinerSemaines();
    const reglageSem = r0 !== 'ADMIN' ? '' : h('details.carte', h('summary', 'Calendrier épidémiologique'), h('p', 'Pour chaque année, saisissez la date de début de la semaine 1 puis enregistrez. Une année non saisie commence 52 semaines après la précédente.'), corpsSem, calendrier);
    zone.append(h('p', h('a', { href: '#/carte' }, 'Régler les couleurs et les échelles de cas (page Carte)')), h('div.titre-page', h('div', h('h1', 'Courbes épidémiques'), h('p', 'Histogramme du nombre de cas notifiés par semaine, pour chaque affection, sur les semaines de l’année.')), filtres), reglageSem, corps);
    await charger();
  }

  async function epidemies(zone) {
    const h = U.h, rep = await U.appel('getEpidemies', {}), actives = new Set(rep.liste);
    const cases = FicheSchemas.MALADIES_EPI.map(m => { const c = h('input', { type: 'checkbox', value: m }); c.checked = actives.has(m); return h('label', { style: 'display:block;padding:6px 0' }, c, ' ' + m); });
    const btn = h('button.btn', { onclick: async () => { btn.disabled = true; try { await U.appel('setEpidemies', { liste: cases.map(l => l.querySelector('input')).filter(c => c.checked).map(c => c.value) }); U.toast('Statut épidémiologique enregistré.'); } catch (e) { U.toast(e.message, true); } btn.disabled = false; } }, 'Enregistrer');
    zone.innerHTML = '';
    zone.appendChild(h('div', h('h1', 'Statut épidémiologique'), h('p', 'Cochez les maladies actuellement en épidémie dans la zone sanitaire.'), ...cases, btn));
  }
  return { epidemies, carte, tableauBord, archives, courbes };
})();
