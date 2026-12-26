/* Canevas 12_BJ « Rapport hebdomadaire des maladies ou événements sous surveillance » (V14.11.2025)
   Reproduction à l'identique du modèle papier pour l'impression : page A4 portrait, positions, largeurs de colonnes,
   couleurs (en-têtes #FBE4D5, cases grisées #D9D9D9, version en rouge #C00000) et libellés relevés sur le PDF officiel. */
const Canevas = (function () {
  'use strict';
  const R = FicheSchemas.REPORT, NS = 'http://www.w3.org/2000/svg';
  // Largeurs (pt) : libellé, puis 3 groupes × (<5 M, <5 F, ≥5 M, ≥5 F, Total)
  const W_LIB = 163.0;
  const W = [21.3, 21.2, 28.5, 28.3, 28.4, 28.3, 28.3, 28.3, 25.7, 25.0, 24.7, 24.7, 24.7, 24.7, 24.3];
  const W_TAB = W_LIB + W.reduce((a, b) => a + b, 0); // 549,4 pt

  const el = (tag, cls, attrs, kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const k in (attrs || {})) n.setAttribute(k, attrs[k]);
    (kids || []).forEach(c => { if (c !== null && c !== undefined) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  };
  const nb = v => String(Math.max(0, Math.floor(Number(v)) || 0));
  const somme = t => (t || []).reduce((s, x) => s + (Number(x) || 0), 0);
  const vide = n => Array.from({ length: n }, () => el('td', 'pe'));

  // ---------------------------------------------------------------- Tableau
  function enteteTableau(titre, classeLigne) {
    const t1 = el('tr', 'h1 ' + classeLigne), t2 = el('tr', 'h2 ' + classeLigne), t3 = el('tr', 'h3 ' + classeLigne);
    t1.appendChild(el('th', 'pe lib titre-lib', { rowspan: 3 }, [titre]));
    ['Suspect', 'Décès', 'Confirmé'].forEach(g => t1.appendChild(el('th', 'pe grp', { colspan: 5 }, [g])));
    for (let i = 0; i < 3; i++) {
      t2.appendChild(el('th', 'pe ag', { colspan: 2 }, ['<5ans']));
      t2.appendChild(el('th', 'pe ag', { colspan: 2 }, ['≥5ans']));
      t2.appendChild(el('th', 'pe tot-h', { rowspan: 2 }, ['Total']));
      ['M', 'F', 'M', 'F'].forEach(s => t3.appendChild(el('th', 'pe mf', null, [s])));
    }
    return [t1, t2, t3];
  }

  function lignesNombres(vals) { // 4 cases + total
    const a = [0, 1, 2, 3].map(i => el('td', 'num', null, [nb(vals && vals[i])]));
    a.push(el('td', 'num', null, [nb(somme(vals))]));
    return a;
  }

  function tableau(data) {
    const tbody = el('tbody');
    const lib = (t, c) => el('th', 'lib ' + (c || ''), null, [t]);

    // 1. Situation de la SIMR
    tbody.appendChild(el('tr', 'ligne', null, [el('th', 'pe lib bande-lib', null, ['Situation de la SIMR'])].concat(vide(15))));
    R.lignes(data).forEach(m => {
      const tr = el('tr', 'ligne', null, [lib(m.l)]);
      if (m.vide) { vide(15).forEach(x => tr.appendChild(x)); tbody.appendChild(tr); return; }
      ['S', 'D', 'C'].forEach(c => lignesNombres(data.mal[m.k] && data.mal[m.k][c]).forEach(x => tr.appendChild(x)));
      tbody.appendChild(tr);
    });

    // 2. Situation des décès / des flambées
    const bloc = (titre, lignes, source) => {
      tbody.appendChild(el('tr', 'ligne', null, [el('th', 'pe lib bande-lib', null, [titre]), el('th', 'pe nombre', { colspan: 3 }, ['Nombre'])].concat(vide(12))));
      lignes.forEach((l, i) => {
        const tr = el('tr', 'ligne', null, [lib(l[1]), el('td', 'num', { colspan: 3 }, [nb(source[l[0]])])]);
        if (i === 0) tr.appendChild(el('td', 'gr', { colspan: 12, rowspan: lignes.length }));
        tbody.appendChild(tr);
      });
    };
    bloc('Situation des décès', [['maternel', 'Décès maternel'], ['nearMiss', 'Near miss'], ['neonatal', 'Décès néonatal (0 à 28 jours)'], ['infantile', 'Décès infantile (<1an avec DNN)'], ['infantoJuvenile', 'Décès infanto-juvénile (0-5ans)'], ['plus5', 'Décès ≥ 5 ans']], data.dec);
    bloc('Situation des flambées', [['suspicion', 'Nouvelle suspicion de flambée'], ['investiguee', 'Nouvelle flambée investiguée'], ['confirmee', 'Nouvelle épidémie confirmée'], ['riposte', 'Nouvelle épidémie avec riposte']], data.fl);

    // 3. Situation du paludisme
    const p = data.pal;
    enteteTableau('Situation du paludisme', 'palu').forEach(r => tbody.appendChild(r));
    const pl = t => el('th', 'lib pl', null, [t]);
    const nombres = tab => lignesNombres(tab);
    const un = v => el('td', 'num pnum', null, [nb(v)]);
    // ligne 1 : Paludisme simple TDR
    tbody.appendChild(el('tr', 'ligne-p', null, [pl('Paludisme simple testé TDR (+)'), el('td', 'gr', { colspan: 5, rowspan: 6 }), el('td', 'gr', { colspan: 5, rowspan: 2 })].concat(nombres(p.simpleTDR.C))));
    tbody.appendChild(el('tr', 'ligne-p', null, [pl('Paludisme simple testé GE (+)')].concat(nombres(p.simpleGE.C))));
    tbody.appendChild(el('tr', 'ligne-p', null, [pl('Paludisme grave testé TDR (+)')].concat(nombres(p.graveTDR.D), nombres(p.graveTDR.C))));
    tbody.appendChild(el('tr', 'ligne-p', null, [pl('Paludisme grave testé GE (+)')].concat(nombres(p.graveGE.D), nombres(p.graveGE.C))));
    tbody.appendChild(el('tr', 'ligne-p', null, [pl('P. simple femme enceinte TDR ou GE (+)'), el('td', 'gr', { colspan: 4, rowspan: 2 }), un(p.simpleEnceinte.D), el('td', 'gr', { colspan: 4, rowspan: 2 }), un(p.simpleEnceinte.C)]));
    tbody.appendChild(el('tr', 'ligne-p', null, [pl('P. grave femme enceinte TDR ou GE (+)'), un(p.graveEnceinte.D), un(p.graveEnceinte.C)]));

    const colgroup = el('colgroup', null, null, [el('col', null, { style: 'width:' + W_LIB + 'pt' })].concat(W.map(w => el('col', null, { style: 'width:' + w + 'pt' }))));
    const thead = el('thead', null, null, enteteTableau('Maladies/Evénements', 'maladies'));
    return el('table', 'cv-table', { style: 'width:' + W_TAB.toFixed(1) + 'pt' }, [colgroup, thead, tbody]);
  }

  // ---------------------------------------------------------------- Titre encadré (cadre à coins creusés)
  function titre() {
    const L = 537.9, H = 24.7, i = 1.25, r = 6;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', L + 'pt'); svg.setAttribute('height', H + 'pt'); svg.setAttribute('viewBox', '0 0 ' + L + ' ' + H); svg.setAttribute('class', 'cv-titre');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `M${r + i},${i} H${L - r - i} A${r},${r} 0 0 0 ${L - i},${r + i} V${H - r - i} A${r},${r} 0 0 0 ${L - r - i},${H - i} H${r + i} A${r},${r} 0 0 0 ${i},${H - r - i} V${r + i} A${r},${r} 0 0 0 ${r + i},${i} Z`);
    path.setAttribute('fill', '#FBE4D5'); path.setAttribute('stroke', '#000'); path.setAttribute('stroke-width', '2.5');
    const txt = document.createElementNS(NS, 'text');
    txt.setAttribute('x', '6'); txt.setAttribute('y', '14.3'); txt.setAttribute('textLength', '526.1'); txt.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    txt.setAttribute('class', 'cv-titre-t');
    txt.appendChild(document.createTextNode('12_BJ_RAPPORT HEBDOMADAIRE DES MALADIES OU EVENEMENTS SOUS SURVEILLANCE_'));
    const rouge = document.createElementNS(NS, 'tspan'); rouge.setAttribute('fill', '#C00000'); rouge.appendChild(document.createTextNode('V14.11.2025'));
    txt.appendChild(rouge);
    svg.appendChild(path); svg.appendChild(txt);
    return svg;
  }

  // ---------------------------------------------------------------- Page complète
  const at = (cls, x, y, kids, extra) => el('div', 'cv-abs ' + cls, { style: 'left:' + x + 'pt;top:' + y + 'pt;' + (extra || '') }, kids);
  const jj = s => (s || '').slice(8, 10), mm = s => (s || '').slice(5, 7);

  function page(data, meta) {
    const sf = meta.semaineFin || meta.semaine, fs = meta.fs || {}, b = { debut: U.bornes(meta.annee, meta.semaine).debut, fin: U.bornes(meta.annee, sf).fin }, s = meta.soumis, v = s && s.validateur;
    const valide = s && s.statut === 'Validé';
    const racine = el('div', 'cv ' + (policeTwCen() ? 'tw' : 'fb'));
    racine.appendChild(at('arial', 23.6, 8.3, ['Ministère de la Santé']));
    racine.appendChild(el('div', 'cv-abs arial', { style: 'right:35.1pt;top:8.3pt' }, ['République du Bénin']));
    racine.appendChild(at('cv-titre-box', 23.0, 22.9, [titre()]));

    // Ligne 1 : Département / Zone sanitaire / Commune / FS
    const champ = (lab, xl, val, xv, wv) => { racine.appendChild(at('lab', xl, 47.9, [lab])); racine.appendChild(at('val fit', xv, 47.9, [val || ''], 'width:' + wv + 'pt')); };
    champ('Département :', 22.7, fs.Departement, 88.5, 55);
    champ('Zone sanitaire :', 146.9, fs.ZoneSigle || fs.ZoneSanitaire, 221.5, 59); // sigle paramétré par l'administrateur, sinon nom complet
    champ('Commune :', 283.0, fs.Commune, 338.5, 96);
    champ('FS :', 437.9, fs.Nom, 456.5, 114);

    // Ligne 2 : Semaine N°/___/ du /___/ /___/ au /___/___/_____/
    const Y2 = 59.9;
    const sl = x => racine.appendChild(at('lab', x, Y2, ['/']));
    const bl = (x, w, val) => racine.appendChild(at('blanc', x, Y2, [val || ''], 'width:' + w + 'pt'));
    racine.appendChild(at('lab', 22.7, Y2, ['Semaine']));
    racine.appendChild(at('lab', 66.0, Y2, ['N°']));
    sl(80.6); bl(84.0, 41.0, sf === meta.semaine ? String(sf) : meta.semaine + ' à ' + sf); sl(125.4);
    racine.appendChild(at('lab', 245.9, Y2, ['du']));
    sl(260.4); bl(264.1, 16.8, jj(b.debut)); sl(281.0);
    sl(287.9); bl(291.6, 16.8, mm(b.debut)); sl(308.5);
    racine.appendChild(at('lab', 315.4, Y2, ['au']));
    sl(329.9); bl(333.6, 16.8, jj(b.fin)); sl(350.4); bl(354.1, 16.8, mm(b.fin)); sl(370.9); bl(374.6, 28.0, b.fin.slice(0, 4)); sl(402.8);

    racine.appendChild(el('div', 'cv-tab', null, [tableau(data)]));

    // Pied : toujours APRÈS le tableau (position ajustée dans ajuster)
    const pied = el('div', 'cv-abs cv-pied', { style: 'left:0;top:752pt;width:595pt;height:88pt' });
    pied.appendChild(at('petit', 23.0, 1, [valide ? '' : 'BROUILLON — rapport non validé'], 'width:230pt'));
    // Le cachet est posé sur la signature ; le nom et la qualité viennent sous les deux
    pied.appendChild(at('lab-bas', 407.2, 0, ['Nom et signature du rapporteur']));
    if (v && v.Signature) pied.appendChild(at('img-sig', 407.2, 24, [el('img', null, { src: v.Signature, alt: 'Signature' })], 'width:170pt'));
    if (fs.Cachet) pied.appendChild(at('img-cachet', 407.2, 11, [el('img', null, { src: fs.Cachet, alt: 'Cachet' })], 'width:170pt'));
    const nom = v ? ((v.Prenom || '') + ' ' + (v.Nom || '')).trim() : '';
    if (nom) pied.appendChild(at('petit visa-nom', 407.2, 68, [nom], 'width:170pt;text-align:center'));
    if (v && v.Qualification) pied.appendChild(at('petit visa-nom', 407.2, 78, [v.Qualification], 'width:170pt;text-align:center'));
    racine.appendChild(pied);
    racine.querySelectorAll('td.num').forEach(td => td.classList.toggle('val', Number(td.textContent) >= 1));
    return racine;
  }

  function policeTwCen() { try { return !!(document.fonts && document.fonts.check('10pt "Tw Cen MT"')); } catch (e) { return false; } }

  // Réduit la taille du texte des champs d'en-tête (département, zone, commune, FS) pour qu'ils tiennent dans leur espace
  function ajuster(racine) {
    const tab = racine.querySelector('.cv-tab'), pied = racine.querySelector('.cv-pied');
    if (tab && pied && tab.offsetHeight) {
      const haut = tab.offsetHeight * 0.75, k = Math.min(1, (740 - 72.1) / haut); // px → pt
      tab.style.transformOrigin = 'top center'; tab.style.transform = 'scale(' + k + ')';
      pied.style.top = (72.1 + haut * k + 14) + 'pt';
    }
    racine.querySelectorAll('.fit').forEach(b => {
      b.style.whiteSpace = 'nowrap';
      let t = 12; b.style.fontSize = t + 'pt';
      while (t > 5.5 && b.scrollWidth > b.clientWidth + 0.5) { t -= 0.5; b.style.fontSize = t + 'pt'; }
      if (b.scrollWidth > b.clientWidth + 0.5) { b.style.whiteSpace = 'normal'; b.style.fontSize = '5.8pt'; b.style.lineHeight = '5.6pt'; b.style.paddingTop = '0.2pt'; }
    });
  }

  return { page, ajuster };
})();
