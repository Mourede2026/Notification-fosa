/* Tableau de bord (promptitude / complétude), archives par semaine et courbes épidémiques. */
const Bord = (function () {
  'use strict';
  const { h } = U;
  const role = () => U.Session.get().user.Role;
  const optAnnees = (sel) => { const c = U.semaineEpi(U.today()).annee; return [c, c - 1, c - 2].map(a => h('option', { value: a, selected: a === sel }, String(a))); };
  const pct = (a, b) => b ? Math.round(100 * a / b) : null;
  const fmtPct = v => v === null ? '—' : v + ' %';

  // ------------------------------------------------------------ Tableau de bord
  // Export Excel avec couleurs et mise en forme (bibliothèque chargée à la demande)
  async function excel(semaines, groupes) {
    if (!window.ExcelJS) await new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'; sc.onload = ok; sc.onerror = () => ko(new Error('Connexion internet requise pour créer le fichier Excel.')); document.head.appendChild(sc); });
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
        l.cells.forEach((c, i) => { fond(row.getCell(i + 3), CODE[c][1]); });
        row.getCell(n + 3).value = { formula: 'IFERROR(ROUND(COUNTIF(' + plage + ',"T")*100/COUNTA(' + plage + '),0),"")', result: taux([l], 0) };
        row.getCell(fin).value = { formula: 'IFERROR(ROUND((COUNTIF(' + plage + ',"T")+COUNTIF(' + plage + ',"R"))*100/COUNTA(' + plage + '),0),"")', result: taux([l], 1) };
      });
      if (g.nom) totaux(g.nom, g.lignes);
    });
    totaux('globale', [].concat(...groupes.map(g => g.lignes)));
    ws.eachRow(row => { if (row.number > 2) for (let i = 1; i <= fin; i++) { const c = row.getCell(i); c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }; if (i !== 2) c.alignment = { horizontal: 'center' }; if (row.number < 5) { fond(c, 'FFFBE3D5'); c.font = { bold: true }; } } });
    ws.addRow([]); rang(['', 'SYNTHÈSE PAR COMMUNE', 'Prompt. (%)', '', '', 'Compl. (%)'], true);
    groupes.filter(g => g.nom).concat({ nom: 'GLOBAL', lignes: [].concat(...groupes.map(g => g.lignes)) }).forEach(g => { const row = rang(['', g.nom, taux(g.lignes, 0), '', '', taux(g.lignes, 1)]); ws.mergeCells(row.number, 3, row.number, 5); ws.mergeCells(row.number, 6, row.number, 8); });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()])); a.download = 'Promptitude_Completude_' + annee + '.xlsx'; document.body.appendChild(a); a.click(); a.remove();
  }

  async function tableauBord(zone) {
    const etat = { annee: U.semaineEpi(U.today()).annee, toute: false };
    const corps = h('div');
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r;
      try { r = await U.appel('tableauBord', { annee: etat.annee, depuis: etat.toute ? 1 : undefined }); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const t = r.total, prompt = pct(t.promptes, t.attendus), compl = pct(t.valides, t.attendus);
      const jauge = (lib, v, aide) => h('div.carte.jauge', h('div.valeur' + (v === null ? '' : v >= 80 ? '.ok' : v >= 50 ? '.moyen' : '.bas'), fmtPct(v)), h('b', lib), h('span.muet.petit', aide));
      const titre = { P: 'Envoyé à temps', T: 'Envoyé en retard', M: 'Non envoyé', E: 'Délai non échu' };
      const admin = role() === 'ADMIN';
      // Taux d’un ensemble de cases : [promptitude, complétude]
      const taux = cells => { const n = cells.filter(c => c !== 'E').length, p = cells.filter(c => c === 'P').length, t = cells.filter(c => c === 'T').length; return [pct(p, n), pct(p + t, n)]; };
      const groupes = [];
      r.lignes.forEach(l => { const nom = admin ? l.detail : ''; let g = groupes.find(x => x.nom === nom); if (!g) groupes.push(g = { nom, lignes: [] }); g.lignes.push(l); });
      const tous = ls => [].concat(...ls.map(l => l.cells));
      const parSemaine = (ls, k) => r.semaines.map((s, i) => taux(ls.map(l => l.cells[i]))[k]);
      const couleur = v => v === null ? '' : v >= 80 ? '.ok' : v >= 50 ? '.moyen' : '.bas';
      const carte = (nom, ls) => { const t = taux(tous(ls)); return h('div.carte.jauge', { style: 'padding:8px 12px;min-width:150px' }, h('b', nom),
        ['Promptitude', 'Complétude'].map((lib, k) => h('div.petit', lib + ' ', h('b' + couleur(t[k]), fmtPct(t[k]))))); };
      const rangTotal = (lib, ls, k) => h('tr.total', h('td', h('b', lib)), parSemaine(ls, k).map(v => h('td.c', fmtPct(v))), h('td.c', k === 0 ? h('b', fmtPct(taux(tous(ls))[0])) : ''), h('td.c', k === 1 ? h('b', fmtPct(taux(tous(ls))[1])) : ''));
      const rangs = [];
      groupes.forEach(g => {
        if (g.nom) rangs.push(h('tr.total', h('td', h('b', g.nom.toUpperCase())), h('td', { colspan: r.semaines.length + 2 })));
        g.lignes.forEach(l => { const t = taux(l.cells); rangs.push(h('tr', h('td', h('b', l.nom)), l.cells.map(c => h('td.c', h('span.bp.' + c, { title: titre[c], 'aria-label': titre[c] }))), h('td.c', fmtPct(t[0])), h('td.c', fmtPct(t[1])))); });
        if (g.nom) rangs.push(rangTotal('Promptitude ' + g.nom, g.lignes, 0), rangTotal('Complétude ' + g.nom, g.lignes, 1));
      });
      corps.innerHTML = '';
      const tableau = !r.semaines.length ? h('div.carte.vide', 'Aucune semaine à afficher pour cette période.')
        : h('div.carte', h('button.btn.sec.petit', { style: 'margin-bottom:8px', onclick: () => excel(r.semaines, groupes).catch(e => U.toast(e.message, true)) }, 'Télécharger en Excel'),
          h('div.defil', h('table.liste.bord', h('thead', h('tr', h('th', 'Formations sanitaires'), r.semaines.map(sm => h('th.c', 'S' + sm)), h('th.c', 'Promptitude'), h('th.c', 'Complétude'))), h('tbody', rangs, rangTotal('Promptitude globale', r.lignes, 0), rangTotal('Complétude globale', r.lignes, 1)))));
      const legende = h('div.legende', ['P', 'T', 'M', 'E'].map(c => h('span', h('span.bp.' + c), ' ' + titre[c])), h('span.muet', 'Le rapport est évalué chaque lundi suivant la semaine, avant 10 h (première validation retenue).'));
      corps.append(h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px' }, admin ? groupes.map(g => carte(g.nom, g.lignes)) : null, carte('Global', r.lignes)), tableau, legende);
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Tableau de bord'), h('p', role() === 'ADMIN' ? 'Promptitude et complétude de la transmission des rapports par formation sanitaire.' : role() === 'FOCAL' ? 'Promptitude et complétude de votre centre et de ses services.' : 'Promptitude et complétude de votre service.')),
      h('div.barre', h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; charger(); } }, optAnnees(etat.annee)))), corps);
    await charger();
  }

  // ------------------------------------------------------------ Archives
  async function archives(zone) {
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
    const ligneFiche = f => h('div.ligne-archive', h('span', h('b', (FicheSchemas.SCHEMAS[f.Type] || {}).court || f.Type), ' · ', f.Maladie || '', f.Patient ? ' · ' + f.Patient : '', ' · ' + U.fmtDate(f.DateNotification), f.NumEpid ? h('span.badge.bleu', 'EPID ' + f.NumEpid) : null, f.Deces === 'Oui' ? h('span.badge.rouge', 'Décès') : null), h('a.btn.sec.petit', { href: '#/fiche/' + f.ID }, 'Ouvrir'));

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
      h('select', { 'aria-label': 'Année', onchange: e => { annee = +e.target.value; charger(); } }, optAnnees(annee))), corps);
    await charger();
  }

  // ------------------------------------------------------------ Courbes épidémiques
  function histogramme(sr, nb, courante) {
    const L = 560, Hh = 150, mg = { g: 30, d: 6, h: 8, b: 22 }, w = (L - mg.g - mg.d) / nb;
    const max = Math.max(1, Math.max.apply(null, sr.cas)), ech = max <= 4 ? max : Math.ceil(max / 4) * 4;
    const y = v => mg.h + (Hh - mg.h - mg.b) * (1 - v / ech);
    let svg = '<svg viewBox="0 0 ' + L + ' ' + Hh + '" role="img" aria-label="Histogramme ' + sr.maladie.replace(/[<>&"]/g, '') + '" style="width:100%;height:auto">';
    [0, 0.5, 1].forEach(f => { const v = Math.round(ech * f * 10) / 10; svg += '<line x1="' + mg.g + '" x2="' + (L - mg.d) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#d9e2de" stroke-width="1"/><text x="' + (mg.g - 4) + '" y="' + (y(v) + 3) + '" font-size="9" text-anchor="end" fill="#5b6b65">' + v + '</text>'; });
    sr.cas.forEach((v, i) => {
      const x = mg.g + i * w, top = y(v);
      if (v) svg += '<rect x="' + (x + 0.6) + '" y="' + top + '" width="' + Math.max(1, w - 1.2) + '" height="' + (y(0) - top) + '" fill="' + (courante && i + 1 === courante ? '#c8741a' : '#1f6f5b') + '"><title>S' + (i + 1) + ' : ' + v + ' cas</title></rect>';
      const d = sr.decesSem[i]; if (d) svg += '<rect x="' + (x + 0.6) + '" y="' + y(d) + '" width="' + Math.max(1, w - 1.2) + '" height="' + (y(0) - y(d)) + '" fill="#b3261e"><title>S' + (i + 1) + ' : ' + d + ' décès</title></rect>';
      if ((i + 1) % 4 === 1 || i + 1 === nb) svg += '<text x="' + (x + w / 2) + '" y="' + (Hh - 8) + '" font-size="8.5" text-anchor="middle" fill="#5b6b65">' + (i + 1) + '</text>';
    });
    return svg + '<line x1="' + mg.g + '" x2="' + (L - mg.d) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="#5b6b65"/></svg>';
  }

  async function courbes(zone) {
    const r0 = role(), etat = { annee: U.semaineEpi(U.today()).annee, fsId: '', serviceId: '' };
    const corps = h('div'), filtres = h('div.barre');
    if (r0 === 'ADMIN') { const l = (await U.appel('listFS', {})).fs.filter(f => f.Actif === 'Oui').sort((a, b) => a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom)); filtres.appendChild(h('select', { 'aria-label': 'Formation sanitaire', onchange: e => { etat.fsId = e.target.value; charger(); } }, h('option', { value: '' }, 'Toute la zone sanitaire'), l.map(f => h('option', { value: f.ID }, f.Commune + ' — ' + f.Nom)))); }
    else if (r0 === 'FOCAL') { const sv = (await U.appel('listServices', {})).services; if (sv.length) filtres.appendChild(h('select', { 'aria-label': 'Service', onchange: e => { etat.serviceId = e.target.value; charger(); } }, h('option', { value: '' }, 'Tout le centre'), sv.map(x => h('option', { value: x.ID }, 'Service ' + x.Nom)))); }
    filtres.appendChild(h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; charger(); } }, optAnnees(etat.annee)));
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r; try { r = await U.appel('courbe', { annee: etat.annee, fsId: etat.fsId || undefined, serviceId: etat.serviceId || undefined }); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      corps.innerHTML = '';
      if (!r.series.length) { corps.appendChild(h('div.carte.vide', 'Aucun cas notifié par fiche en ' + r.annee + '.')); return; }
      corps.append(h('div.legende', h('span', h('i', { style: 'background:#1f6f5b' }), 'Cas notifiés'), h('span', h('i', { style: 'background:#b3261e' }), 'Décès'), h('span', h('i', { style: 'background:#c8741a' }), 'Semaine en cours'), h('span.muet', 'Semaines du lundi au dimanche — d’après les fiches de notification.')),
        h('div.grille-courbes', r.series.map(sr => h('div.carte.courbe', h('div.carte-tete', h('h2', sr.maladie), h('span.muet.petit', sr.total + ' cas' + (sr.deces ? ' · ' + sr.deces + ' décès' : ''))), h('div', { html: histogramme(sr, r.nbSemaines, r.semaineCourante) })))));
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Courbes épidémiques'), h('p', 'Histogramme du nombre de cas notifiés par semaine, pour chaque affection, sur les semaines de l’année.')), filtres), corps);
    await charger();
  }

  return { tableauBord, archives, courbes };
})();
