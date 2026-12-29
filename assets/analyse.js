/* Analyse des données, organisée comme le visualiseur du DHIS2 :
   panneau des dimensions (volets), disposition Colonnes / Lignes / Filtres, tableau croisé dynamique, diagrammes,
   analyses enregistrées et tableaux de bord personnalisés. Le serveur limite chaque compte à sa zone de couverture. */
const Analyse = (function () {
  'use strict';
  const FS = FicheSchemas;
  const COUL = ['#0f6b4f', '#2e75b6', '#e0a800', '#d7191c', '#7b4fa3', '#e8702a', '#17a2b8', '#8c6d46', '#e83e8c', '#6c757d'];
  const AGE = 'Âge (années)', ORDRE = []; // ordre d’affichage des catégories créées par l’utilisateur
  // Catégories définies par l’utilisateur : tranches (valeurs numériques) ou regroupement de modalités
  const enAns = t => { const m = String(t).trim().replace(',', '.').match(/^(\d+(\.\d+)?)\s*(m?)/i); return m ? Math.round((m[3] ? m[1] / 12 : +m[1]) * 100) / 100 : NaN; };
  function tranches(texte, age) {
    const l = String(texte).split(/[;\/\s]+(?!m\b)|,\s+/i).map(t => ({ t: t.trim(), n: enAns(t) })).filter(x => !isNaN(x.n)).sort((a, b) => a.n - b.n).filter((x, i, t) => x.n > 0 && (!i || x.n !== t[i - 1].n));
    const nom = x => /m$/i.test(x.t) ? parseFloat(x.t) + ' mois' : String(x.n).replace('.', ',') + (age ? (x.n < 2 ? ' an' : ' ans') : '');
    return l.length ? [{ max: l[0].n, l: '< ' + nom(l[0]) }].concat(l.map((x, i) => ({ min: x.n, max: l[i + 1] ? l[i + 1].n : Infinity, l: l[i + 1] ? '[' + nom(x) + ' – ' + nom(l[i + 1]) + '[' : nom(x) + ' et +' }))) : [];
  }
  function grouper(data, q) {
    // analyses enregistrées avant : leurs anciennes tranches deviennent une catégorie modifiable
    if (q.source === 'fiches' && !(q.groupes || []).some(g => g.nom === 'Tranche d’âge') && q.lignes.concat(q.colonnes, q.filtres || [], Object.keys(q.sel)).indexOf('Tranche d’âge') !== -1)
      q.groupes = (q.groupes || []).concat({ nom: 'Tranche d’âge', base: AGE, texte: '1 5 15 25 50' });
    const g = q.groupes || [];
    if (!g.length) return data;
    ORDRE.length = 0;
    const classes = g.map(x => x.texte === undefined ? null : tranches(x.texte, x.base === AGE));
    classes.forEach((c, i) => ORDRE.push(...(c ? c.map(k => k.l) : Object.values(g[i].noms))));
    return data.map(d => {
      const o = Object.assign({}, d);
      g.forEach((x, i) => {
        const classer = v => {
          if (v === undefined || v === null || v === '') return '';
          if (!classes[i]) return x.noms[String(v)] || String(v);
          const n = Number(String(v).replace(',', '.')), c = classes[i].find(k => (k.min === undefined || n >= k.min) && n < k.max);
          return c ? c.l : '';
        };
        const v = o[x.base];
        o[x.nom] = Array.isArray(v) ? [...new Set(v.map(classer))] : classer(v);
      });
      return o;
    });
  }
  const SECT = { mal: 'Maladies', dec: 'Décès', pal: 'Paludisme', fl: 'Flambées' }, IND = { S: 'Suspects', D: 'Décès', C: 'Confirmés' };
  const QUATRE = [['< 5 ans', 'M'], ['< 5 ans', 'F'], ['5 ans et +', 'M'], ['5 ans et +', 'F']];
  const SOURCES = { fiches: 'Cas notifiés (par formulaire)', rapports: 'Rapports hebdomadaires validés', taux: 'Complétude et promptitude' };
  const TAUX = ['Complétude (%)', 'Promptitude (%)', 'Rapports attendus', 'Rapports reçus', 'Rapports à temps'];
  const TYPES = [['tableau', 'Tableau croisé dynamique'], ['colonnes', 'Diagramme en colonnes'], ['barres', 'Diagramme en barres'], ['courbe', 'Courbe'], ['camembert', 'Camembert']];
  const PERIODES = [['s4', '4 dernières semaines'], ['s12', '12 dernières semaines'], ['annee', 'Cette année'], ['prec', 'L’année dernière'], ['perso', 'Période au choix']];
  const NIVEAUX = ['Département', 'Zone sanitaire', 'Commune', 'Formation sanitaire', 'Service', 'Division'];
  const TEMPS = ['Année', 'Mois', 'Semaine'];
  const PERSONNE = ['Sexe', AGE, 'Décès', 'Classification'];
  const DONNEES = { fiches: ['Type de fiche', 'Maladie / événement'], rapports: ['Section', 'Rubrique', 'Indicateur', 'Tranche d’âge', 'Sexe'], taux: ['Indicateur'] };
  // Produits suspects (fiche MAPI) : chaque information du produit devient une dimension
  const PRODUIT = [['nom', 'Produit : nom'], ['type', 'Produit : type'], ['fabricant', 'Produit : fabricant'], ['lot', 'Produit : numéro de lot'], ['voie', 'Produit : voie d’administration'], ['site', 'Produit : site d’injection'], ['indication', 'Produit : indication'], ['condition', 'Produit : condition de prise'], ['acquisition', 'Produit : lieu d’acquisition']];
  const sem = s => 'S' + String(s).padStart(2, '0');
  const copie = o => JSON.parse(JSON.stringify(o));
  const vide = v => v === '' || v === undefined || v === null;
  const valeurs = v => Array.isArray(v) ? (v.length ? v : ['(vide)']) : [vide(v) ? '(vide)' : String(v)];
  const tri = l => l.sort((a, b) => (ORDRE.indexOf(a) - ORDRE.indexOf(b)) || a.localeCompare(b, 'fr', { numeric: true }));

  // ---------------------------------------------------------------- requête
  function nouvelle(source) {
    const an = U.semaineEpi(U.today()).annee;
    const q = { type: 'tableau', source: source || 'fiches', periode: { mode: 'annee', a1: an, s1: 1, a2: an, s2: 53 }, lignes: ['Maladie / événement'], colonnes: ['Sexe'], sel: {}, org: [], pct: '' };
    if (q.source === 'rapports') Object.assign(q, { lignes: ['Rubrique'], colonnes: ['Tranche d’âge'], sel: { 'Section': ['Maladies'], 'Indicateur': ['Suspects'] } });
    if (q.source === 'taux') Object.assign(q, { lignes: ['Zone sanitaire'], colonnes: ['Indicateur'], sel: { 'Indicateur': ['Complétude (%)', 'Promptitude (%)'] } });
    return q;
  }
  function bornesPeriode(p) {
    const cur = U.semaineEpi(U.today());
    if (p.mode === 'annee') return { a1: cur.annee, s1: 1, a2: cur.annee, s2: 53 };
    if (p.mode === 'prec') return { a1: cur.annee - 1, s1: 1, a2: cur.annee - 1, s2: 53 };
    if (p.mode === 's4' || p.mode === 's12') {
      let w = cur; for (let i = 1; i < (p.mode === 's4' ? 4 : 12); i++) w = U.semainePrec(w.annee, w.semaine);
      return { a1: w.annee, s1: w.semaine, a2: cur.annee, s2: cur.semaine };
    }
    return p;
  }

  // ---------------------------------------------------------------- données
  const commun = (r, semaine) => ({ 'Année': String(r.Annee), 'Semaine': r.Annee + '-' + sem(semaine), 'Département': r.Departement, 'Zone sanitaire': r.ZoneSanitaire, 'Commune': r.Commune, 'Formation sanitaire': r.FSNom, _ord: Number(r.Annee) * 100 + Number(semaine) });
  const moisDe = (annee, semaine) => U.bornes(annee, semaine).debut;
  const enMois = d => String(d instanceof Date ? d.toISOString() : d).slice(0, 7);

  let libelles = null;
  function etiquettes() {
    if (libelles) return libelles;
    libelles = {};
    Object.values(FS.SCHEMAS).forEach(s => (s.sections || []).forEach(x => x.champs.forEach(c => { if (c.k && !libelles[c.k]) libelles[c.k] = c.l; })));
    return libelles;
  }
  function preparerFiches(lignes) {
    const lab = etiquettes();
    return lignes.map(r => {
      const o = Object.assign(commun(r, r.Semaine), { 'Mois': String(r.DateNotification).slice(0, 7), 'Service': r.ServiceNom, 'Division': r.Division, 'Type de fiche': (FS.SCHEMAS[r.Type] || {}).court || r.Type, 'Maladie / événement': r.Maladie, 'Classification': r.Statut, 'Sexe': r.Sexe, 'Âge (années)': r.AgeAns === '' || r.AgeAns === null || r.AgeAns === undefined ? '' : String(Math.round(Number(r.AgeAns) * 100) / 100), 'Décès': r.Deces, _n: 1, _type: r.Type });
      Object.keys(r.Donnees).forEach(k => {
        if (!lab[k] || /^(sexe|ageAns|ageMois|ageJours)$/.test(k)) return;
        const v = r.Donnees[k]; if (Array.isArray(v) && v.some(x => x && typeof x === 'object')) return; // listes détaillées (produits, contacts)
        let l = lab[k]; if (o[l] !== undefined) l += ' (fiche)'; o[l] = v;
      });
      const produits = Array.isArray(r.Donnees.produits) ? r.Donnees.produits : [];
      if (produits.length) {
        o._produits = produits.map(p => PRODUIT.reduce((x, [k, l]) => { x[l] = Array.isArray(p[k]) ? p[k] : String(p[k] || '').trim(); return x; }, {}));
        PRODUIT.forEach(([, l]) => { o[l] = [...new Set([].concat(...o._produits.map(p => p[l])).filter(v => v))]; });
      }
      return o;
    });
  }
  function preparerRapports(lignes) {
    const out = [];
    lignes.forEach(r => (function plat(o, ch) {
      const ajoute = (v, q) => { if (!Number(v)) return; out.push(Object.assign(commun(r, r.Semaine), { 'Mois': enMois(moisDe(r.Annee, r.Semaine)), 'Section': SECT[ch[0]] || ch[0], 'Rubrique': ch[1] || '', 'Indicateur': ch.slice(2).map(k => IND[k] || k).join(' ') || 'Nombre', 'Tranche d’âge': q ? q[0] : '', 'Sexe': q ? q[1] : '', _n: Number(v) })); };
      if (Array.isArray(o) && o.length === 4) return o.forEach((v, i) => ajoute(v, QUATRE[i]));
      if (o && typeof o === 'object') return Object.keys(o).forEach(k => plat(o[k], ch.concat(k)));
      ajoute(o);
    })(r.Donnees, []));
    return out;
  }
  // Complétude et promptitude : mêmes règles que le tableau de bord (P = à temps, T = tardif, M = manquant, E = pas encore attendu)
  function preparerTaux(r, annee, structures) {
    const out = [], parId = {}; (structures || []).forEach(f => { parId[f.ID] = f; });
    r.lignes.forEach(l => {
      const f = l.fsNom !== undefined ? { Departement: l.dep, ZoneSanitaire: l.zs, Commune: l.commune, Nom: l.fsNom } : parId[l.fsId] || {};
      r.semaines.forEach((s, i) => {
        const c = l.cells[i];
        const v = r.parZone ? c : c === 'E' ? [0, 0, 0] : [1, c === 'M' ? 0 : 1, c === 'P' ? 1 : 0];
        if (!v[0]) return;
        const base = Object.assign(commun({ Annee: annee, Departement: r.parZone ? r.departement : f.Departement, ZoneSanitaire: r.parZone ? l.nom : f.ZoneSanitaire, Commune: r.parZone ? '' : f.Commune || l.detail, FSNom: r.parZone ? '' : f.Nom || (l.serviceId ? l.detail : l.nom) }, s),
          { 'Mois': enMois(moisDe(annee, s)), 'Service': l.serviceId ? l.nom.replace(/^Service /, '') : '', _att: v[0], _rec: v[1], _pr: v[2] });
        TAUX.forEach(ind => out.push(Object.assign({ 'Indicateur': ind }, base)));
      });
    });
    return out;
  }

  const cache = {};
  async function charger(q) {
    const b = bornesPeriode(q.periode), k = [q.source, b.a1, b.a2].join('|');
    if (cache[k]) return cache[k];
    let data;
    if (q.source === 'taux') {
      const moi = U.Session.get(), reponses = [];
      for (let a = b.a1; a <= b.a2; a++) reponses.push([a, await U.appel('tableauBord', { annee: a })]);
      let structures = [];
      // serveur pas encore mis à jour : la situation des structures vient de la liste des formations sanitaires
      if (reponses.some(([, r]) => !r.parZone && r.lignes.some(l => l.fsNom === undefined))) {
        try { structures = (await U.appel('listFS', {})).fs; } catch (e) { structures = []; }
        if (moi.fs && !structures.some(f => f.ID === moi.fs.ID)) structures.push(moi.fs);
      }
      data = [].concat(...reponses.map(([a, r]) => preparerTaux(r, a, structures)));
    } else {
      const r = await U.appel('analyse', { source: q.source, anneeDebut: b.a1, anneeFin: b.a2 });
      data = q.source === 'rapports' ? preparerRapports(r.lignes) : preparerFiches(r.lignes);
    }
    return (cache[k] = data);
  }

  // ---------------------------------------------------------------- filtrage et croisement
  const chemin = d => [d['Département'], d['Zone sanitaire'], d['Commune'], d['Formation sanitaire']].join(' › ');
  function filtrer(data, q, sauf) {
    const b = bornesPeriode(q.periode), min = b.a1 * 100 + b.s1, max = b.a2 * 100 + b.s2;
    const sel = Object.keys(q.sel).filter(k => k !== sauf && q.sel[k].length);
    const indicateur = q.source === 'taux' && q.lignes.concat(q.colonnes).indexOf('Indicateur') === -1 ? (q.sel['Indicateur'] || [])[0] || TAUX[0] : '';
    return data.filter(d => d._ord >= min && d._ord <= max
      && (!indicateur || d['Indicateur'] === indicateur)
      && (!q.org.length || q.org.some(p => (chemin(d) + ' › ').indexOf(p + ' › ') === 0))
      && sel.every(k => valeurs(d[k]).some(v => q.sel[k].indexOf(v) !== -1)));
  }
  const SEP = '\u0001';
  function croiser(data, q) {
    const cases = new Map(), L = new Map(), C = new Map();
    // Toutes les combinaisons de valeurs d'une ligne de données pour les dimensions placées (réponses multiples comprises)
    const combos = (d, dims) => dims.reduce((acc, k) => {
      let v = valeurs(d[k]); if (q.sel[k] && q.sel[k].length) v = v.filter(x => q.sel[k].indexOf(x) !== -1);
      const out = []; acc.forEach(a => v.forEach(x => out.push(a.concat(x)))); return out;
    }, [[]]);
    const ajoute = (cle, d, ind) => { let c = cases.get(cle); if (!c) cases.set(cle, c = { n: 0, att: 0, rec: 0, pr: 0, ind }); c.n += d._n || 0; c.att += d._att || 0; c.rec += d._rec || 0; c.pr += d._pr || 0; if (c.ind !== ind) c.ind = ''; };
    const parProduit = q.lignes.concat(q.colonnes).some(k => PRODUIT.some(p => p[1] === k));
    data.forEach(d => {
      // Dimensions « Produit » : les valeurs d'un même produit restent ensemble (pas de lot d'un produit face au nom d'un autre)
      const vues = parProduit && d._produits ? d._produits.map(p => Object.assign({}, d, p)) : [d];
      const paires = new Set(), ls = new Set(), cs = new Set();
      vues.forEach(v => {
        const cols = combos(v, q.colonnes).map(c => { const kc = c.join(SEP); C.set(kc, c); cs.add(kc); return kc; });
        combos(v, q.lignes).forEach(l => { const kl = l.join(SEP); L.set(kl, l); ls.add(kl); cols.forEach(kc => paires.add(kl + '|' + kc)); });
      });
      // chaque case et chaque total partiel reçoit la ligne de données une seule fois
      const ind = d['Indicateur'];
      paires.forEach(k => ajoute(k, d, ind));
      ls.forEach(kl => ajoute(kl + '|*', d, ind));
      cs.forEach(kc => ajoute('*|' + kc, d, ind));
      if (ls.size && cs.size) ajoute('*|*', d, ind);
    });
    const ordonner = m => [...m.values()].sort((a, b) => { for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) return (ORDRE.indexOf(a[i]) - ORDRE.indexOf(b[i])) || a[i].localeCompare(b[i], 'fr', { numeric: true }); } return 0; });
    const valeur = (kl, kc) => {
      const c = cases.get(kl + '|' + kc);
      if (q.source !== 'taux') return c ? c.n : 0;
      if (!c || !c.ind) return null; // total mêlant plusieurs indicateurs : sans objet
      return c.ind === TAUX[0] ? Math.round(1000 * c.rec / c.att) / 10 : c.ind === TAUX[1] ? Math.round(1000 * c.pr / c.att) / 10 : c.ind === TAUX[2] ? c.att : c.ind === TAUX[3] ? c.rec : c.pr;
    };
    return { L: ordonner(L), C: ordonner(C), valeur, total: q.source === 'taux' ? null : (cases.get('*|*') || { n: 0 }).n };
  }
  const estTaux = q => q.source === 'taux';

  // ---------------------------------------------------------------- rendu
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const svg = (w, h, corps) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="background:#fff;font:12px sans-serif;max-height:70vh">' + corps + '</svg>';
  const txt = (x, y, s, a, extra) => '<text x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + (extra || '') + '>' + esc(s) + '</text>';
  const rect = (x, y, w, h, i, titre) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + COUL[i % 10] + '">' + (titre ? '<title>' + esc(titre) + '</title>' : '') + '</rect>';
  const legende = (noms, y) => noms.map((n, i) => rect(10 + (i % 2) * 360, y + Math.floor(i / 2) * 18, 10, 10, i) + txt(25 + (i % 2) * 360, y + 9 + Math.floor(i / 2) * 18, String(n).length > 54 ? String(n).slice(0, 53) + '…' : n)).join('');
  const nomDe = v => v.length ? v.join(' · ') : 'Total';

  // Lissage qui passe par les vrais points, sans dépasser leurs valeurs (jamais de cas négatifs)
  function trace(p, lisse) {
    if (!lisse || p.length < 3) return p.map((x, i) => (i ? 'L' : 'M') + x[0] + ' ' + x[1]).join('');
    const d = p.slice(1).map((x, i) => (x[1] - p[i][1]) / (x[0] - p[i][0]));
    const m = p.map((x, i) => !i ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return p.slice(1).reduce((c, x, i) => { const a = p[i], t = (x[0] - a[0]) / 3; return c + 'C' + (a[0] + t) + ' ' + (a[1] + m[i] * t) + ' ' + (x[0] - t) + ' ' + (x[1] - m[i + 1] * t) + ' ' + x[0] + ' ' + x[1]; }, 'M' + p[0][0] + ' ' + p[0][1]);
  }

  function graphique(q, t) {
    const lignes = t.L.slice(0, 60), empile = !estTaux(q), v = (l, c) => c.v(l);
    // 10 séries au plus : au-delà, les moins importantes d'un effectif sont réunies dans « Autres » (les totaux restent justes)
    let cols = t.C.map(c => ({ nom: nomDe(c), v: l => t.valeur(l.join(SEP), c.join(SEP)) || 0 }));
    if (cols.length > 10 && empile) {
      const poids = new Map(cols.map(c => [c, t.L.reduce((s, l) => s + c.v(l), 0)])), gardees = new Set(cols.slice().sort((a, b) => poids.get(b) - poids.get(a)).slice(0, 9));
      const reste = cols.filter(c => !gardees.has(c));
      cols = cols.filter(c => gardees.has(c)).concat({ nom: 'Autres', v: l => reste.reduce((s, c) => s + c.v(l), 0) });
    } else cols = cols.slice(0, 10);
    const noms = cols.map(c => c.nom), somme = l => cols.reduce((s, c) => s + c.v(l), 0);
    const hautLeg = Math.ceil(noms.length / 2) * 18;
    if (q.type === 'camembert') {
      let p = t.L.map(l => [nomDe(l), t.valeur(l.join(SEP), '*') || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
      if (p.length > 10) p = p.slice(0, 9).concat([['Autres', p.slice(9).reduce((s, x) => s + x[1], 0)]]);
      const tot = p.reduce((s, x) => s + x[1], 0); let a = -Math.PI / 2;
      const parts = p.map((x, i) => {
        if (x[1] === tot) return '<circle cx="360" cy="150" r="140" fill="' + COUL[i] + '"/>';
        const b = a + 2 * Math.PI * x[1] / tot, pt = g => (360 + 140 * Math.cos(g)) + ' ' + (150 + 140 * Math.sin(g));
        const d = '<path d="M360 150L' + pt(a) + 'A140 140 0 ' + (b - a > Math.PI ? 1 : 0) + ' 1 ' + pt(b) + 'Z" fill="' + COUL[i] + '" stroke="#fff"><title>' + esc(x[0] + ' : ' + x[1]) + '</title></path>'; a = b; return d;
      }).join('');
      return svg(720, 310 + Math.ceil(p.length / 2) * 18, parts + legende(p.map(x => x[0] + ' : ' + x[1] + ' (' + Math.round(100 * x[1] / tot) + ' %)'), 305));
    }
    const max = Math.max(1, ...lignes.map(l => empile && q.type !== 'courbe' ? somme(l) : Math.max(0, ...cols.map(c => v(l, c)))));
    if (q.type === 'barres') {
      const h = empile ? 24 : Math.max(24, cols.length * 11 + 8);
      return svg(720, lignes.length * h + 20 + hautLeg, lignes.map((l, i) => {
        const y = i * h + 6; let x = 220;
        const barres = cols.map((c, j) => {
          const w = v(l, c) * 450 / max, titre = nomDe(l) + ' — ' + c.nom + ' : ' + v(l, c);
          if (!empile) return rect(220, y + j * 11, w, 10, j, titre) + txt(224 + w, y + j * 11 + 9, v(l, c), '', ' font-size="9"');
          const r = w ? rect(x, y, w, h - 6, j, titre) : ''; x += w; return r;
        }).join('');
        return txt(212, y + h / 2 + 1, nomDe(l).slice(0, 34), 'end') + barres + (empile ? txt(x + 5, y + h / 2 + 1, somme(l)) : '');
      }).join('') + legende(noms, lignes.length * h + 14));
    }
    const W = 720, x0 = 90, larg = 620, y0 = 250, haut = 230, Y = n => y0 - n * haut / max, pas = larg / Math.max(1, lignes.length);
    let corps = [0, .25, .5, .75, 1].map(f => '<path d="M' + x0 + ' ' + Y(max * f) + 'H' + (x0 + larg) + '" stroke="#e3e9e7"/>' + txt(x0 - 6, Y(max * f) + 4, Math.round(max * f * 10) / 10, 'end')).join('');
    if (q.type === 'courbe') corps += cols.map((c, j) => '<path fill="none" stroke-width="2" stroke="' + COUL[j] + '" d="' + trace(lignes.map((l, i) => [x0 + pas * (i + .5), Y(v(l, c))]), q.lisse) + '"/>' + lignes.map((l, i) => '<circle r="3.5" fill="' + COUL[j] + '" cx="' + (x0 + pas * (i + .5)) + '" cy="' + Y(v(l, c)) + '"><title>' + esc(nomDe(l) + ' — ' + c.nom + ' : ' + v(l, c)) + '</title></circle>').join('')).join('');
    else corps += lignes.map((l, i) => {
      const larB = Math.min(46, pas * .75), x = x0 + pas * i + (pas - larB) / 2; let y = y0;
      return cols.map((c, j) => {
        const hb = v(l, c) * haut / max, titre = nomDe(l) + ' — ' + c.nom + ' : ' + v(l, c);
        if (!empile) return rect(x + j * larB / cols.length, y0 - hb, larB / cols.length, hb, j, titre);
        y -= hb; return hb ? rect(x, y, larB, hb, j, titre) : '';
      }).join('');
    }).join('');
    const saut = Math.ceil(lignes.length / 16);
    corps += lignes.map((l, i) => i % saut ? '' : txt(x0 + pas * (i + .5), y0 + 14, nomDe(l).slice(0, 18), 'end', ' transform="rotate(-35 ' + (x0 + pas * (i + .5)) + ' ' + (y0 + 14) + ')"')).join('');
    return svg(W, 340 + hautLeg, corps + legende(noms, 340));
  }

  // Tableau croisé : lignes et colonnes à plusieurs niveaux, totaux
  function tableauCroise(q, t) {
    const h = U.h, taux = estTaux(q), nl = q.lignes.length, nc = q.colonnes.length;
    const L = t.L.slice(0, 500);
    const fmt = (kl, kc) => {
      const v = t.valeur(kl, kc);
      if (v === null) return '';
      if (taux || !q.pct) return String(v);
      const ref = t.valeur(q.pct === 'l' ? kl : '*', q.pct === 'c' ? kc : '*') || 1;
      return Math.round(1000 * v / ref) / 10 + ' %';
    };
    const totCol = nc > 0 && !taux, totLig = nl > 0 && !taux;
    const tete = [];
    for (let n = 0; n < Math.max(1, nc); n++) {
      const tr = [];
      if (!n) for (let i = 0; i < Math.max(1, nl); i++) tr.push({ t: q.lignes[i] || '', rs: Math.max(1, nc) });
      if (!nc) tr.push({ t: taux ? (q.sel['Indicateur'] || [])[0] || TAUX[0] : 'Total', rs: 1 });
      else for (let i = 0; i < t.C.length;) {
        let j = i + 1; while (j < t.C.length && t.C[j].slice(0, n + 1).join(SEP) === t.C[i].slice(0, n + 1).join(SEP)) j++;
        tr.push({ t: t.C[i][n], cs: j - i }); i = j;
      }
      if (!n && totCol) tr.push({ t: 'Total', rs: nc });
      tete.push(tr);
    }
    const corps = L.map((l, r) => {
      const tr = [];
      for (let n = 0; n < nl; n++) {
        const meme = x => x && x.slice(0, n + 1).join(SEP) === l.slice(0, n + 1).join(SEP);
        if (meme(L[r - 1])) continue;
        let j = r + 1; while (meme(L[j])) j++;
        tr.push({ t: l[n], th: true, rs: j - r });
      }
      if (!nl) tr.push({ t: 'Total', th: true });
      const kl = nl ? l.join(SEP) : '*';
      if (nc) t.C.forEach(c => tr.push({ t: fmt(kl, c.join(SEP)) })); else tr.push({ t: fmt(kl, '*') });
      if (totCol) tr.push({ t: fmt(kl, '*'), tot: true });
      return tr;
    });
    if (totLig) {
      const tr = [{ t: 'Total', th: true, cs: nl }];
      if (nc) t.C.forEach(c => tr.push({ t: fmt('*', c.join(SEP)), tot: true })); else tr.push({ t: fmt('*', '*'), tot: true });
      if (totCol) tr.push({ t: fmt('*', '*'), tot: true });
      corps.push(tr);
    }
    const cellule = (c, entete) => h((entete || c.th ? 'th' : 'td') + (c.tot ? '.tot' : ''), { colspan: c.cs > 1 ? c.cs : null, rowspan: c.rs > 1 ? c.rs : null }, String(c.t));
    return h('div.defil.an-defil', h('table.an-tcd', h('thead', tete.map(tr => h('tr', tr.map(c => cellule(c, true))))), h('tbody', corps.map(tr => h('tr', tr.map(c => cellule(c)))))),
      t.L.length > 500 ? h('p.note', 'Seules les 500 premières lignes sont affichées. Ajoutez un filtre.') : null);
  }
  function lignesCsv(q, t) {
    const taux = estTaux(q), cols = q.colonnes.length ? t.C : [[]];
    const entete = (q.lignes.length ? q.lignes : ['']).concat(cols.map(nomDe), q.colonnes.length && !taux ? ['Total'] : []);
    return [entete].concat((q.lignes.length ? t.L : [[]]).map(l => {
      const kl = q.lignes.length ? l.join(SEP) : '*';
      return (q.lignes.length ? l : ['Total']).concat(cols.map(c => { const v = t.valeur(kl, q.colonnes.length ? c.join(SEP) : '*'); return v === null ? '' : v; }), q.colonnes.length && !taux ? [t.valeur(kl, '*')] : []);
    }));
  }
  // Affiche le résultat d'une requête dans un bloc (éditeur et tableaux de bord)
  async function afficher(bloc, q) {
    const h = U.h;
    bloc.replaceChildren(h('p.chargement', 'Chargement…'));
    let data;
    try { data = grouper(await charger(q), q); } catch (e) { bloc.replaceChildren(h('div.alerte.rouge', e.message)); return null; }
    const t = croiser(filtrer(data, q), q);
    if (!t.L.length || !t.C.length) { bloc.replaceChildren(h('div.vide', 'Aucune donnée pour ces critères.')); return null; }
    const multiple = q.lignes.concat(q.colonnes).some(k => data.some(d => Array.isArray(d[k])));
    const notes = [t.total === null ? '' : 'Total : ' + t.total, multiple ? 'réponses multiples : les totaux peuvent dépasser le nombre de fiches' : '',
      q.type === 'camembert' && estTaux(q) ? 'un camembert ne convient pas à un taux : colonnes affichées à la place' : '', q.type !== 'tableau' && q.type !== 'camembert' && t.L.length > 60 ? 'diagramme limité aux 60 premières lignes' : '', q.type !== 'tableau' && q.type !== 'camembert' && t.C.length > 10 ? (estTaux(q) ? 'diagramme limité à 10 séries' : 'les plus petites séries sont réunies dans « Autres »') : ''].filter(Boolean).join(' · ');
    const type = q.type === 'camembert' && estTaux(q) ? 'colonnes' : q.type;
    bloc.replaceChildren(h('p.petit.muet', notes), type === 'tableau' ? tableauCroise(q, t) : h('div.an-graphe', { html: graphique(Object.assign({}, q, { type }), t) }));
    return t;
  }

  // ---------------------------------------------------------------- analyses et tableaux de bord enregistrés
  const cleLocale = () => 'notif_analyses:' + U.Session.get().user.ID;
  let magasin = null, magasinDe = '';
  const lireLocal = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  function anciennes() { // requêtes de l'ancienne page, reprises telles quelles
    const old = lireLocal('notif_requetes:' + U.Session.get().user.ID) || {}, out = {};
    Object.keys(old).forEach(n => {
      const o = old[n], q = nouvelle(o.source === 'rapports' ? 'rapports' : 'fiches'), k = v => v === 'Commune (structure)' ? 'Commune' : v;
      Object.assign(q, { type: o.vue === 'batons' ? 'barres' : o.vue || 'tableau', lignes: [o.l, o.l2].filter(Boolean).map(k), colonnes: [o.c].filter(Boolean).map(k), pct: o.pct || '', periode: { mode: 'perso', a1: o.a1, s1: o.s1, a2: o.a2, s2: o.s2 }, sel: {} });
      (o.filtres || []).forEach(f => { if (f.v && f.val) q.sel[k(f.v)] = [f.val]; });
      if (FS.SCHEMAS[o.source]) q.sel['Type de fiche'] = [FS.SCHEMAS[o.source].court];
      out[n] = q;
    });
    return out;
  }
  async function lireMagasin() {
    const id = U.Session.get().user.ID;
    if (magasin && magasinDe === id) return magasin;
    let m = null;
    try { m = (await U.appel('mesAnalyses', {})).contenu; } catch (e) { /* hors connexion ou serveur pas encore à jour */ }
    m = m || lireLocal(cleLocale()) || { analyses: anciennes(), tableaux: [] };
    magasinDe = id;
    return (magasin = { analyses: m.analyses || {}, tableaux: m.tableaux || [], ecran: m.ecran || {} });
  }
  async function ecrireMagasin() {
    try { localStorage.setItem(cleLocale(), JSON.stringify(magasin)); } catch (e) { /* stockage indisponible */ }
    try { await U.appel('saveAnalyses', { contenu: magasin }); U.toast('Enregistré.'); }
    catch (e) { U.toast('Enregistré sur cet appareil seulement : ' + e.message, true); }
  }
  function demander(titre, libelle, valeur, valider, extra) {
    const h = U.h, champ = h('input', { type: 'text', value: valeur || '', maxlength: 80 });
    U.modale(titre, h('div', h('div.champ', h('label', libelle), champ), extra || null), fermer => [h('button.btn', { type: 'button', onclick: () => { if (!champ.value.trim() && !extra) return; fermer(); valider(champ.value.trim()); } }, 'Enregistrer')]);
  }

  // ---------------------------------------------------------------- structures silencieuses
  const silence = { affection: '', periode: null, zone: '', duree: 4 };
  async function silencieuses(racine) {
    const h = U.h;
    if (!silence.periode) silence.periode = { mode: 's12' };
    const barre = h('div.an-barre'), resultat = h('div.carte');
    racine.replaceChildren(barre, resultat);
    let numero = 0;
    async function actualiser() {
      const n = ++numero, b = bornesPeriode(silence.periode), cur = U.semaineEpi(U.today());
      resultat.replaceChildren(h('p.chargement', 'Chargement…'));
      let rep, cas;
      try {
        rep = await U.appel('analyse', { source: 'structures', anneeDebut: b.a1, semaineDebut: b.s1, anneeFin: b.a2, semaineFin: b.s2 });
        // l'année précédente est lue aussi pour indiquer la dernière notification
        cas = (await U.appel('analyse', { source: 'fiches', anneeDebut: b.a1 - 1, anneeFin: b.a2 })).lignes;
        if (!rep.structures) throw new Error('Le serveur n’est pas à jour : déployez la nouvelle version de Code.gs.');
      } catch (e) { if (n === numero) resultat.replaceChildren(h('div.alerte.rouge', e.message)); return; }
      if (n !== numero) return;
      // Semaines terminées de la période, dans l’ordre du temps
      const semainesP = [], debut = b.a1 * 100 + b.s1;
      let w = b.s2 >= U.nbSemaines(b.a2) ? U.semainePrec(b.a2 + 1, 1) : { annee: b.a2, semaine: b.s2 };
      if (w.annee * 100 + w.semaine >= cur.annee * 100 + cur.semaine) w = U.semainePrec(cur.annee, cur.semaine);
      for (; w.annee * 100 + w.semaine >= debut; w = U.semainePrec(w.annee, w.semaine)) semainesP.unshift(w.annee * 100 + w.semaine);
      const nomType = t => (FS.SCHEMAS[t] || {}).court || t;
      const types = Object.keys(FS.SCHEMAS).map(t => ['type:' + t, 'Fiche ' + nomType(t)]);
      const maladies = tri([...new Set(cas.map(c => c.Maladie).filter(Boolean))]).map(m => ['mal:' + m, m]);
      const choix = h('select', { 'aria-label': 'Affection', onchange: e => { silence.affection = e.target.value; dessiner(); } },
        h('option', { value: '' }, 'Toutes les affections'),
        maladies.length ? h('optgroup', { label: 'Maladies et événements notifiés' }, maladies.map(([v, l]) => h('option', { value: v, selected: silence.affection === v }, l))) : null,
        h('optgroup', { label: 'Par formulaire' }, types.map(([v, l]) => h('option', { value: v, selected: silence.affection === v }, l))));
      const zones = tri([...new Set(rep.structures.map(f => f.ZoneSanitaire).filter(Boolean))]);
      if (zones.indexOf(silence.zone) === -1) silence.zone = '';
      const an = cur.annee, p = silence.periode;
      const liste = (val, opts, fn, lib) => h('select', { 'aria-label': lib, onchange: e => { fn(+e.target.value); actualiser(); } }, opts.map(o => h('option', { value: o, selected: o === val }, lib.indexOf('emaine') === -1 ? o : sem(o))));
      const semaines = Array.from({ length: 53 }, (x, i) => i + 1), annees = [0, 1, 2, 3].map(i => an - i);
      barre.replaceChildren(choix,
        h('select', { 'aria-label': 'Période', onchange: e => { silence.periode = Object.assign({}, bornesPeriode(silence.periode), { mode: e.target.value }); actualiser(); } }, PERIODES.map(([v, l]) => h('option', { value: v, selected: p.mode === v }, l))),
        ...(p.mode !== 'perso' ? [] : [h('span', 'de'), liste(p.s1, semaines, v => { p.s1 = v; }, 'Semaine de début'), liste(p.a1, annees, v => { p.a1 = v; if (p.a2 < v) p.a2 = v; }, 'Année de début'),
          h('span', 'à'), liste(Math.min(53, p.s2), semaines, v => { p.s2 = v; }, 'Semaine de fin'), liste(p.a2, annees, v => { p.a2 = v; if (p.a1 > v) p.a1 = v; }, 'Année de fin')]),
        zones.length > 1 ? h('select', { 'aria-label': 'Zone sanitaire', onchange: e => { silence.zone = e.target.value; dessiner(); } }, h('option', { value: '' }, 'Toutes les zones'), zones.map(z => h('option', { value: z, selected: silence.zone === z }, z))) : null);
      let tout = false;
      function dessiner() {
        const [genre, val] = [silence.affection.split(':')[0], silence.affection.slice(silence.affection.indexOf(':') + 1)];
        const concerne = c => !silence.affection || (genre === 'type' ? c.Type === val : c.Maladie === val);
        const nb = {}, dernier = {};
        cas.filter(concerne).forEach(c => {
          const k = Number(c.Annee) * 100 + Number(c.Semaine), x = nb[c.FSId] || (nb[c.FSId] = {});
          x[k] = (x[k] || 0) + 1;
          const d = String(c.DateNotification).slice(0, 10); if (d > (dernier[c.FSId] || '')) dernier[c.FSId] = d;
        });
        const couvertes = rep.structures.filter(f => !silence.zone || f.ZoneSanitaire === silence.zone).map(f => {
          const n = semainesP.map(k => (nb[f.fsId] || {})[k] || 0);
          let serie = 0, max = 0;
          n.forEach(v => { serie = v ? 0 : serie + 1; max = Math.max(max, serie); });
          return Object.assign({ n, max, cours: serie, total: n.reduce((a, v) => a + v, 0) }, f);
        }).sort((x, y) => y.max - x.max || x.Nom.localeCompare(y.Nom, 'fr'));
        if (!couvertes.length) return resultat.replaceChildren(h('div.vide', 'Aucune formation sanitaire dans votre zone.'));
        if (!semainesP.length) return resultat.replaceChildren(h('div.vide', 'Aucune semaine terminée sur cette période.'));
        const seuil = Math.min(silence.duree, semainesP.length);
        const muettes = couvertes.filter(f => f.max >= seuil), liste = tout ? couvertes : muettes;
        const recu = (f, k) => (f.recues || []).indexOf(k) !== -1;
        const nomS = k => sem(k % 100) + (b.a1 === b.a2 ? '' : ' ' + Math.floor(k / 100));
        const entete = ['Zone sanitaire', 'Commune', 'Formation sanitaire', 'Plus longue période sans cas (sem.)', 'Sans cas en cours (sem.)', 'Cas notifiés', 'Dernière notification'].concat(semainesP.map(nomS));
        const debutL = f => [f.ZoneSanitaire, f.Commune, f.Nom, f.max, f.cours, f.total, dernier[f.fsId] ? U.fmtDate(dernier[f.fsId]) : 'Aucune depuis ' + (b.a1 - 1)];
        const caseS = (f, i) => { const v = f.n[i], r = recu(f, semainesP[i]); return h('td', { style: 'text-align:center;color:#111;background:' + (v ? '#cdeccd' : r ? '#ffe2a8' : '#f6b9b9'), title: nomS(semainesP[i]) + ' : ' + v + ' cas, ' + (r ? 'rapport reçu' : 'pas de rapport validé') }, String(v)); };
        resultat.replaceChildren(
          h('h2', muettes.length + ' formation(s) sanitaire(s) sur ' + couvertes.length + ' restée(s) au moins ' + seuil + ' semaine(s) de suite sans notifier de cas'),
          h('p.note', 'Cases : nombre de cas notifiés par fiche chaque semaine. Vert : au moins un cas. Orange : 0 cas, rapport reçu. Rouge : 0 cas et pas de rapport validé.' + (couvertes[0].recues ? '' : ' (Déployez le nouveau Code.gs pour distinguer orange et rouge.)')),
          h('div.barre', h('label', 'Sans aucun cas pendant ', h('select', { onchange: e => { silence.duree = +e.target.value; dessiner(); } }, [1, 2, 4, 8, 12, 26, 52].map(v => h('option', { value: v, selected: v === silence.duree }, v === 4 ? '4 semaines (1 mois)' : v + ' semaine(s)'))), ' de suite '),
            h('label', h('input', { type: 'checkbox', checked: tout, onchange: e => { tout = e.target.checked; dessiner(); } }), ' Afficher tous les centres'),
            h('button.btn.sec.petit', { type: 'button', onclick: () => U.telecharger('Centres sans cas.csv', U.csv([entete].concat(liste.map(f => debutL(f).concat(f.n))))) }, 'Télécharger (Excel)')),
          liste.length ? h('div.defil.an-defil', h('table.an-tcd', h('thead', h('tr', entete.map(t => h('th', t)))), h('tbody', liste.map(f => h('tr', debutL(f).map(v => h('td.texte', String(v))), f.n.map((v, i) => caseS(f, i))))))) : h('div.vide', 'Aucun centre n’est resté aussi longtemps sans cas.'));
      }
      dessiner();
    }
    actualiser();
  }

  // ---------------------------------------------------------------- écran
  let q = null, onglet = 'editeur', tableauCourant = 0, volet = 'donnees';

  function ecran(zone) {
    const h = U.h, u = U.Session.get().user;
    if (!q || q.pour !== u.ID) { q = Object.assign(nouvelle(), { pour: u.ID }); onglet = 'editeur'; tableauCourant = 0; magasin = null; }
    Object.keys(cache).forEach(k => delete cache[k]); // données relues à chaque ouverture de la page
    const corps = h('div');
    const onglets = h('div.an-onglets', { role: 'tablist' });
    const dessinerOnglets = () => onglets.replaceChildren(...[['editeur', 'Analyse'], ['silence', 'Centres sans cas'], ['tableaux', 'Mes tableaux de bord']].filter(x => x[0] !== 'silence' || u.Role !== 'SPSMEH').map(([v, l]) =>
      h('button' + (onglet === v ? '.actif' : ''), { type: 'button', role: 'tab', 'aria-selected': String(onglet === v), onclick: () => { onglet = v; montrer(); } }, l)));
    const montrer = () => { dessinerOnglets(); corps.replaceChildren(); if (onglet === 'editeur') editeur(corps, montrer); else if (onglet === 'silence') silencieuses(corps); else tableauxDeBord(corps, montrer); };
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Analyse des données'), h('p', 'Uniquement les données de la zone que votre compte couvre.'))), onglets, corps);
    montrer();
  }

  function editeur(racine, rouvrir) {
    const h = U.h, u = U.Session.get().user;
    const panneau = h('aside.an-panneau'), barre = h('div.an-barre'), disposition = h('div.an-disposition'), resultat = h('div.carte.an-resultat');
    const volets = h('details.an-mobile', { open: window.innerWidth > 900 }, h('summary', 'Dimensions et filtres'), panneau);
    racine.append(barre, h('div.an-grille', volets, h('div.an-droite', disposition, resultat)));
    let data = [], numero = 0, resultatCourant = null, qAffiche = null, glisse = false;
    const btnMaj = h('button.btn.petit', { type: 'button', onclick: () => majAnalyse() }, 'Mettre à jour');
    async function majAnalyse() { btnMaj.textContent = 'Mettre à jour'; qAffiche = copie(q); resultatCourant = await afficher(resultat, qAffiche); }
    const deplies = new Set(); // dimensions dépliées dans le panneau

    async function actualiser() {
      const n = ++numero;
      resultat.replaceChildren(h('p.chargement', 'Chargement…'));
      try { data = grouper(await charger(q), q); } catch (e) { if (n === numero) { data = []; dessinerPanneau(); resultat.replaceChildren(h('div.alerte.rouge', e.message)); } return; }
      if (n !== numero) return;
      dessinerPanneau(); dessinerDisposition();
      await majAnalyse();
    }
    const redessiner = () => { dessinerDisposition(); btnMaj.textContent = 'Mettre à jour ●'; };
    // Glisser-déposer à la souris comme au doigt
    function glisser(el, dim) {
      el.style.touchAction = 'none'; el.style.cursor = 'grab';
      el.onpointerdown = e => {
        if (e.button) return;
        const x = e.clientX, y = e.clientY; let fantome = null;
        const cible = ev => { const c = document.elementFromPoint(ev.clientX, ev.clientY); return c && c.closest('.an-zone'); };
        const effacer = () => document.querySelectorAll('.an-zone').forEach(z => { z.style.outline = ''; });
        const bouger = ev => {
          if (!fantome) {
            if (Math.hypot(ev.clientX - x, ev.clientY - y) < 6) return;
            fantome = h('div.an-puce', { style: 'position:fixed;z-index:999;pointer-events:none;padding:6px 12px;box-shadow:0 4px 14px rgba(0,0,0,.3)' }, dim);
            document.body.append(fantome);
          }
          fantome.style.left = ev.clientX + 8 + 'px'; fantome.style.top = ev.clientY + 8 + 'px';
          effacer(); const z = cible(ev); if (z) z.style.outline = '3px dashed #0f6b4f';
          // près d'un bord, la page défile pour atteindre les cases
          if (ev.clientY < 70) window.scrollBy(0, -15); else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 15);
        };
        const finir = ev => {
          window.removeEventListener('pointermove', bouger); window.removeEventListener('pointerup', finir); window.removeEventListener('pointercancel', finir);
          if (!fantome) return;
          fantome.remove(); effacer(); glisse = true; setTimeout(() => { glisse = false; }, 50);
          const z = ev.type === 'pointerup' && cible(ev); if (z) placer(dim, z.dataset.zone);
        };
        window.addEventListener('pointermove', bouger); window.addEventListener('pointerup', finir); window.addEventListener('pointercancel', finir);
      };
      // le clic qui suit un déplacement ne doit ni déplier ni ouvrir le menu
      el.addEventListener('click', e => { if (glisse) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
      return el;
    }

    function placer(dim, ou) {
      q.lignes = q.lignes.filter(x => x !== dim); q.colonnes = q.colonnes.filter(x => x !== dim); q.filtres = (q.filtres || []).filter(x => x !== dim);
      if (ou) q[ou].push(dim);
      // la complétude et la promptitude se choisissent : une seule si l'indicateur n'est ni en ligne ni en colonne
      dessinerPanneau(); redessiner();
    }
    // Coche ou décoche une valeur à retenir
    function retenir(dim, v, oui) {
      const s = (q.sel[dim] || []).filter(x => x !== v); if (oui) s.push(v);
      if (s.length) q.sel[dim] = s; else delete q.sel[dim];
      return s;
    }
    // Clic sur une étiquette : la déplacer ou choisir ses valeurs (fonctionne aussi au doigt, sans glisser)
    function menu(dim) {
      let fermer = null;
      const ici = q.lignes.indexOf(dim) !== -1 ? 'lignes' : q.colonnes.indexOf(dim) !== -1 ? 'colonnes' : 'filtres';
      const choisies = q.sel[dim] || [];
      U.modale(dim, h('div',
        h('p', 'Placer en :'),
        h('div.an-placer', [['lignes', 'Ligne'], ['colonnes', 'Colonne'], ['filtres', 'Filtre']].map(([ou, lib]) => h('button' + (ici === ou ? '.actif' : ''), { type: 'button', 'aria-pressed': String(ici === ou), onclick: () => { fermer(); placer(dim, ou); } }, lib))),
        h('p', 'Valeurs retenues (rien de coché : toutes) :'),
        h('div.an-valeurs', valeursDe(dim).slice(0, 300).map(v => h('label', h('input', { type: 'checkbox', checked: choisies.indexOf(v) !== -1, onchange: e => { retenir(dim, v, e.target.checked); dessinerPanneau(); redessiner(); } }), ' ', v)))),
        f => { fermer = f; return [h('button.btn', { type: 'button', onclick: () => f() }, 'Fermer')]; });
    }
    const valeursDe = dim => tri([...new Set(filtrer(data, Object.assign({}, q, { lignes: q.lignes.concat(dim), sel: q.sel }), dim).reduce((l, d) => l.concat(valeurs(d[dim])), []))]);

    // Une dimension : se déplie pour choisir ses valeurs ; boutons pour la mettre en ligne ou en colonne
    function dimension(dim) {
      const liste = h('div.an-valeurs');
      const remplir = () => {
        const choisies = q.sel[dim] || [];
        liste.replaceChildren(...valeursDe(dim).slice(0, 300).map(v => h('label', h('input', { type: 'checkbox', checked: choisies.indexOf(v) !== -1, onchange: e => {
          const s = retenir(dim, v, e.target.checked);
          titre.textContent = dim + (s.length ? ' (' + s.length + ')' : '');
          if (dim === 'Type de fiche') dessinerPanneau(); // les questions proposées dépendent du formulaire coché
          redessiner();
        } }), ' ', v)));
        if (!liste.children.length) liste.append(h('span.muet.petit', 'Aucune valeur sur la période.'));
      };
      const nb = (q.sel[dim] || []).length;
      const titre = h('span', dim + (nb ? ' (' + nb + ')' : ''));
      const d = h('details.an-dim', { 'data-dim': dim, ontoggle: e => { if (!e.target.isConnected) return; if (e.target.open) { deplies.add(dim); remplir(); } else deplies.delete(dim); } },
        h('summary', glisser(h('span', { title: 'Glisser vers Colonnes, Lignes ou Filtres' }, '⠿ ', titre), dim)), liste);
      if (deplies.has(dim)) { d.open = true; remplir(); } // reste dépliée quand le panneau est redessiné
      return d;
    }
    function section(id, titre, contenu) {
      return h('details.an-volet', { open: volet === id, 'data-volet': id, ontoggle: e => { if (e.target !== e.currentTarget) return; if (e.target.open) { volet = id; panneau.querySelectorAll('.an-volet').forEach(x => { if (x !== e.target) x.open = false; }); } else if (volet === id && e.target.isConnected) volet = ''; } },
        h('summary', titre), h('div.an-contenu', contenu));
    }
    // Arbre des unités d'organisation, limité aux unités présentes dans les données du compte
    const ouverts = new Set();
    function arbre() {
      const racineArbre = {};
      data.forEach(d => { let n = racineArbre; [d['Département'], d['Zone sanitaire'], d['Commune'], d['Formation sanitaire']].forEach(x => { if (vide(x)) return; n = n[x] || (n[x] = {}); }); });
      const branche = (n, prefixe) => h('ul', Object.keys(n).sort((a, b) => a.localeCompare(b, 'fr')).map(nom => {
        const p = prefixe ? prefixe + ' › ' + nom : nom;
        const coche = h('label', h('input', { type: 'checkbox', checked: q.org.indexOf(p) !== -1, onchange: e => { q.org = q.org.filter(x => x !== p && x.indexOf(p + ' › ') !== 0); if (e.target.checked) q.org.push(p); redessiner(); } }), ' ', nom);
        if (!Object.keys(n[nom]).length) return h('li', coche);
        return h('li', h('details', { open: ouverts.has(p) || Object.keys(n).length === 1, ontoggle: e => { if (e.target.open) ouverts.add(p); else ouverts.delete(p); } }, h('summary', coche), branche(n[nom], p)));
      }));
      return h('div.an-arbre', branche(racineArbre, ''));
    }
    function dessinerPanneau() {
      const p = q.periode, an = U.semaineEpi(U.today()).annee;
      const annees = [0, 1, 2, 3, 4].map(i => an - i), semaines = Array.from({ length: 53 }, (x, i) => i + 1);
      const liste = (val, opts, fn, lib) => h('select', { 'aria-label': lib, onchange: e => fn(+e.target.value) }, opts.map(o => h('option', { value: o, selected: o === val }, lib.indexOf('emaine') === -1 ? o : sem(o))));
      const sources = Object.keys(SOURCES).filter(s => u.Role !== 'SPSMEH' || s === 'fiches');
      const dims = l => l.map(dimension);
      const donnees = [h('div.an-sources', sources.map(s => h('label', h('input', { type: 'radio', name: 'an-source', value: s, checked: q.source === s, onchange: () => { const gardee = { groupes: q.groupes, type: q.type, periode: q.periode, org: q.org, pour: q.pour }; q = Object.assign(nouvelle(s), gardee); actualiser(); } }), ' ', SOURCES[s]))),
        dims(DONNEES[q.source]),
        estTaux(q) && q.lignes.concat(q.colonnes).indexOf('Indicateur') === -1 ? h('div.champ', h('label', 'Indicateur affiché'), h('select', { onchange: e => { q.sel['Indicateur'] = [e.target.value]; redessiner(); } }, TAUX.map(x => h('option', { value: x, selected: (q.sel['Indicateur'] || [])[0] === x }, x)))) : null];
      const periode = [h('div.an-sources', PERIODES.map(([v, l]) => h('label', h('input', { type: 'radio', name: 'an-periode', value: v, checked: p.mode === v, onchange: () => { const b = bornesPeriode(p); q.periode = Object.assign({}, b, { mode: v }); actualiser(); } }), ' ', l))),
        p.mode === 'perso' ? h('div.an-perso', h('span', 'De'), liste(p.s1, semaines, v => { p.s1 = v; actualiser(); }, 'Semaine de début'), liste(p.a1, annees, v => { p.a1 = v; if (p.a2 < v) p.a2 = v; actualiser(); }, 'Année de début'),
          h('span', 'à'), liste(p.s2, semaines, v => { p.s2 = v; actualiser(); }, 'Semaine de fin'), liste(p.a2, annees, v => { p.a2 = v; if (p.a1 > v) p.a1 = v; actualiser(); }, 'Année de fin')) : null,
        dims(TEMPS)];
      const niveaux = NIVEAUX.filter(n => data.some(d => !vide(d[n])));
      const org = [h('p.note', 'Cochez les unités à retenir (rien de coché : toute votre zone).'), arbre(), h('p.an-intertitre', 'Comparer par niveau'), dims(niveaux)];
      const sections = [section('donnees', 'Données', donnees), section('periode', 'Période', periode), section('org', 'Unité d’organisation', org)];
      if (q.source === 'fiches') {
        sections.push(section('personne', 'Personne', dims(PERSONNE)));
        const types = q.sel['Type de fiche'] || [];
        const connues = new Set(TEMPS.concat(NIVEAUX, PERSONNE, DONNEES.fiches, (q.groupes || []).map(g => g.nom)));
        const autres = types.length ? [...new Set(filtrer(data, q).reduce((l, d) => l.concat(Object.keys(d)), []))].filter(k => k.charAt(0) !== '_' && !connues.has(k)).sort((a, b) => a.localeCompare(b, 'fr')) : [];
        const zoneQ = h('div');
        const chercher = t => zoneQ.replaceChildren(...autres.filter(k => U.norm(k).indexOf(U.norm(t)) !== -1).map(dimension));
        chercher('');
        sections.push(section('questions', 'Questions du formulaire', types.length ? [h('input', { type: 'search', placeholder: 'Chercher une question', 'aria-label': 'Chercher une question', oninput: e => chercher(e.target.value) }), zoneQ]
          : h('p.note', 'Ouvrez « Données », puis « Type de fiche », et cochez un formulaire : ses questions apparaîtront ici.')));
      } else if (q.source === 'rapports') sections.push(h('p.note', 'Âge et sexe se choisissent dans « Données ».'));
      sections.push(section('categories', 'Mes catégories (tranches d’âge, regroupements)', [
        ...(q.groupes || []).map(g => h('div', dimension(g.nom), h('button.btn.sec.petit', { type: 'button', onclick: () => categorie(g) }, 'Modifier'), ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => retirer(g.nom) }, 'Supprimer'))),
        h('button.btn.petit', { type: 'button', onclick: () => categorie() }, '+ Créer des catégories')]));
      panneau.replaceChildren(...sections);
    }

    function retirer(nom) {
      q.groupes = q.groupes.filter(g => g.nom !== nom);
      ['lignes', 'colonnes', 'filtres'].forEach(k => { q[k] = (q[k] || []).filter(x => x !== nom); });
      delete q.sel[nom]; actualiser();
    }
    function categorie(ancien) {
      const variables = [...new Set(data.reduce((l, d) => l.concat(Object.keys(d)), q.source === 'fiches' ? [AGE] : []))].filter(k => k.charAt(0) !== '_' && !(q.groupes || []).some(g => g.nom === k));
      const nom = h('input', { type: 'text', maxlength: 40, value: ancien ? ancien.nom : '', placeholder: 'Ex. : Groupes d’âge' });
      const zoneV = h('div'), noms = Object.assign({}, ancien && ancien.noms);
      let saisie = null;
      const base = h('select', { onchange: () => dessinerValeurs() }, variables.map(v => h('option', { value: v, selected: ancien && ancien.base === v }, v)));
      function dessinerValeurs() {
        const vals = [...new Set([].concat(...data.map(d => d[base.value])).filter(v => !vide(v)).map(String))];
        const numerique = base.value === AGE || (vals.length > 0 && vals.every(v => /^\d+([.,]\d+)?$/.test(v)));
        saisie = numerique ? h('input', { type: 'text', value: ancien && ancien.base === base.value ? ancien.texte || '' : '', placeholder: 'Ex. : 6m 1 5 15 50' }) : null;
        zoneV.replaceChildren(...(numerique
          ? [h('label', 'Début de chaque tranche, séparé par un espace (ajoutez m pour les mois)'), saisie]
          : [h('p.note', 'Donnez le même nom de catégorie aux valeurs à réunir (vide : la valeur reste telle quelle).'), h('div.an-valeurs', tri(vals).map(v => h('div.champ', h('label', v), h('input', { type: 'text', value: noms[v] || '', oninput: e => { if (e.target.value.trim()) noms[v] = e.target.value.trim(); else delete noms[v]; } }))))]));
      }
      dessinerValeurs();
      U.modale('Créer des catégories', h('div', h('div.champ', h('label', 'Nom'), nom), h('div.champ', h('label', 'Variable à regrouper'), base), zoneV),
        fermer => [h('button.btn', { type: 'button', onclick: () => {
          const n = nom.value.trim();
          if (!n || (variables.indexOf(n) !== -1 && !(ancien && ancien.nom === n))) return U.toast('Choisissez un nom nouveau.', true);
          if (saisie && !tranches(saisie.value).length) return U.toast('Indiquez au moins une limite de tranche.', true);
          const g = Object.assign({ nom: n, base: base.value }, saisie ? { texte: saisie.value } : { noms });
          const l = (q.groupes || []).slice(), i = ancien ? l.findIndex(x => x.nom === ancien.nom) : -1;
          if (i < 0) { l.push(g); q.colonnes = [n]; } else {
            l[i] = g; delete q.sel[ancien.nom];
            ['lignes', 'colonnes', 'filtres'].forEach(k => { q[k] = (q[k] || []).map(x => x === ancien.nom ? n : x); });
          }
          q.groupes = l; volet = 'categories'; fermer(); actualiser();
        } }, 'Appliquer')]);
    }

    function dessinerDisposition() {
      const zone = (ou, titre, puces) => h('div.an-zone', { 'data-zone': ou }, h('b', titre), puces);
      const puce = (dim, texte, boutons) => h('span.an-puce',
        glisser(h('button.an-nom', { type: 'button', title: 'Glisser pour déplacer, cliquer pour filtrer', onclick: () => menu(dim) }, texte), dim), boutons);
      const placees = ou => q[ou].map((d, i) => puce(d, d + ((q.sel[d] || []).length ? ' (' + q.sel[d].length + ')' : '') + ' ▾', [
        i ? h('button', { type: 'button', title: 'Avancer', 'aria-label': 'Avancer ' + d, onclick: () => { q[ou].splice(i - 1, 0, q[ou].splice(i, 1)[0]); redessiner(); } }, '‹') : null,
        h('button', { type: 'button', title: 'Retirer', 'aria-label': 'Retirer ' + d, onclick: () => placer(d, null) }, '×')]));
      const filtres = () => {
        const prises = q.lignes.concat(q.colonnes);
        const dims = [...new Set((q.filtres || []).concat(Object.keys(q.sel)))].filter(k => prises.indexOf(k) === -1 && !(k === 'Indicateur' && estTaux(q)));
        const puces = dims.map(k => { const s = q.sel[k] || [];
          return puce(k, k + ' : ' + (!s.length ? 'tout' : s.length > 2 ? s.length + ' valeurs' : s.join(', ')) + ' ▾',
            h('button', { type: 'button', 'aria-label': 'Retirer le filtre ' + k, onclick: () => { delete q.sel[k]; placer(k, null); } }, '×')); });
        if (q.org.length) puces.push(h('span.an-puce', 'Unités : ' + (q.org.length > 2 ? q.org.length : q.org.map(p => p.split(' › ').pop()).join(', ')), h('button', { type: 'button', 'aria-label': 'Retirer le filtre des unités', onclick: () => { q.org = []; dessinerPanneau(); redessiner(); } }, '×')));
        const per = PERIODES.find(x => x[0] === q.periode.mode), b = bornesPeriode(q.periode);
        puces.unshift(h('span.an-puce.fixe', q.periode.mode === 'perso' ? sem(b.s1) + ' ' + b.a1 + ' – ' + sem(b.s2) + ' ' + b.a2 : per[1]));
        return puces;
      };
      disposition.replaceChildren(zone('colonnes', 'Colonnes', placees('colonnes')), zone('lignes', 'Lignes', placees('lignes')), zone('filtres', 'Filtres', filtres()));
    }

    function dessinerBarre() {
      const bouton = (lib, fn) => h('button.btn.sec.petit', { type: 'button', onclick: fn }, lib);
      barre.replaceChildren(
        h('select.an-type', { 'aria-label': 'Type de visualisation', onchange: e => { q.type = e.target.value; dessinerBarre(); redessiner(); } }, TYPES.map(([v, l]) => h('option', { value: v, selected: q.type === v }, l))),
        h('select', { 'aria-label': 'Valeurs affichées', onchange: e => { q.pct = e.target.value; redessiner(); } }, [['', 'Effectifs'], ['l', '% en ligne'], ['c', '% en colonne'], ['t', '% du total']].map(([v, l]) => h('option', { value: v, selected: q.pct === v }, l))),
        q.type === 'courbe' ? h('label', h('input', { type: 'checkbox', checked: !!q.lisse, onchange: e => { q.lisse = e.target.checked; majAnalyse(); } }), ' Lisser') : '',
        btnMaj,
        bouton('Nouveau', () => { q = Object.assign(nouvelle(), { pour: u.ID, groupes: q.groupes }); dessinerBarre(); actualiser(); }),
        bouton('Ouvrir', async () => {
          const m = await lireMagasin(), noms = Object.keys(m.analyses).sort();
          let fermer = null;
          U.modale('Mes analyses', h('div', noms.length ? noms.map(n => h('div.an-ligne', h('button.btn.sec.petit', { type: 'button', onclick: () => { q = Object.assign(copie(m.analyses[n]), { pour: u.ID }); fermer(); dessinerBarre(); actualiser(); } }, n),
            h('button.btn.danger.petit', { type: 'button', onclick: e => { delete m.analyses[n]; e.target.closest('.an-ligne').remove(); ecrireMagasin(); } }, 'Supprimer'))) : h('p.muet', 'Aucune analyse enregistrée.')), f => { fermer = f; return []; });
        }),
        bouton('Enregistrer', async () => { const m = await lireMagasin(); demander('Enregistrer l’analyse', 'Nom', q.nom, nom => { q.nom = nom; m.analyses[nom] = copie(q); ecrireMagasin(); }); }),
        bouton('Ajouter à un tableau de bord', async () => {
          const m = await lireMagasin();
          const choix = h('select', { 'aria-label': 'Tableau de bord' }, m.tableaux.map((t, i) => h('option', { value: i }, t.nom)), h('option', { value: -1 }, 'Nouveau tableau de bord…'));
          const nomTableau = h('input', { type: 'text', placeholder: 'Nom du nouveau tableau de bord', maxlength: 80, hidden: m.tableaux.length > 0 });
          choix.addEventListener('change', () => { nomTableau.hidden = choix.value !== '-1'; });
          demander('Ajouter au tableau de bord', 'Titre de l’élément', q.nom || SOURCES[q.source], titre => {
            let i = Number(choix.value);
            if (i < 0) { m.tableaux.push({ nom: nomTableau.value.trim() || 'Mon tableau de bord', elements: [] }); i = m.tableaux.length - 1; }
            m.tableaux[i].elements.push({ titre: titre || SOURCES[q.source], q: copie(q), large: false }); tableauCourant = i; ecrireMagasin();
          }, h('div.champ', h('label', 'Tableau de bord'), choix, nomTableau));
        }),
        bouton('Télécharger (Excel)', () => { if (resultatCourant) U.telecharger('Analyse.csv', U.csv(lignesCsv(qAffiche, resultatCourant))); }),
        bouton('Image', () => {
          const s = resultat.querySelector('svg'); if (!s) return U.toast('Choisissez d’abord un diagramme.', true);
          const v = s.viewBox.baseVal, img = new Image();
          img.onload = () => { const c = h('canvas', { width: v.width * 2, height: v.height * 2 }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); h('a', { href: c.toDataURL(), download: 'Diagramme.png' }).click(); };
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.outerHTML.replace('width="100%"', 'width="' + v.width + '" height="' + v.height + '"'));
        }));
    }
    dessinerBarre(); dessinerDisposition(); actualiser();
  }

  async function tableauxDeBord(racine, rouvrir) {
    const h = U.h;
    racine.replaceChildren(h('p.chargement', 'Chargement…'));
    const m = await lireMagasin();
    if (tableauCourant >= m.tableaux.length) tableauCourant = 0;
    const t = m.tableaux[tableauCourant], maj = () => { ecrireMagasin(); tableauxDeBord(racine, rouvrir); };
    const nouveau = () => demander('Nouveau tableau de bord', 'Nom', '', nom => { m.tableaux.push({ nom, elements: [] }); tableauCourant = m.tableaux.length - 1; maj(); });
    if (!t) { racine.replaceChildren(h('div.carte', h('p', 'Aucun tableau de bord. Composez une analyse, puis « Ajouter à un tableau de bord ».'), h('button.btn', { type: 'button', onclick: nouveau }, 'Créer un tableau de bord'))); return; }
    const grille = h('div.an-tableaux');
    const barre = h('div.an-barre',
      h('select', { 'aria-label': 'Tableau de bord affiché', onchange: e => { tableauCourant = +e.target.value; tableauxDeBord(racine, rouvrir); } }, m.tableaux.map((x, i) => h('option', { value: i, selected: i === tableauCourant }, x.nom))),
      h('button.btn.sec.petit', { type: 'button', onclick: nouveau }, 'Nouveau'),
      h('button.btn.sec.petit', { type: 'button', onclick: () => demander('Renommer', 'Nom', t.nom, nom => { t.nom = nom; maj(); }) }, 'Renommer'),
      h('button.btn.sec.petit', { type: 'button', onclick: () => Impression.noeud(grille.cloneNode(true)) }, 'Imprimer / PDF'),
      h('button.btn.danger.petit', { type: 'button', onclick: () => { if (!window.confirm('Supprimer le tableau de bord « ' + t.nom + ' » ?')) return; m.tableaux.splice(tableauCourant, 1); tableauCourant = 0; maj(); } }, 'Supprimer'));
    racine.replaceChildren(barre, grille);
    if (!t.elements.length) grille.append(h('div.carte', h('p.muet', 'Ce tableau de bord est vide. Dans l’onglet « Analyse », utilisez « Ajouter à un tableau de bord ».')));
    for (let i = 0; i < t.elements.length; i++) {
      const el = t.elements[i], bloc = h('div');
      const petit = (lib, titre, fn, off) => h('button.btn.sec.petit', { type: 'button', title: titre, 'aria-label': titre, disabled: off, onclick: fn }, lib);
      const echange = j => { const x = t.elements[i]; t.elements[i] = t.elements[j]; t.elements[j] = x; maj(); };
      grille.append(h('div.carte' + (el.large ? '.large' : ''), h('div.carte-tete', h('h2', el.titre), h('div.barre.an-outils',
        petit('↑', 'Monter', () => echange(i - 1), !i), petit('↓', 'Descendre', () => echange(i + 1), i === t.elements.length - 1),
        petit('↔', 'Élargir ou réduire', () => { el.large = !el.large; maj(); }),
        petit('Modifier', 'Ouvrir dans l’analyse', () => { q = Object.assign(copie(el.q), { pour: U.Session.get().user.ID }); onglet = 'editeur'; rouvrir(); }),
        petit('×', 'Retirer', () => { t.elements.splice(i, 1); maj(); }))), bloc));
      afficher(bloc, el.q);
    }
  }
  // Affichage en boucle : analyses enregistrées, et champs des fiches qu'elles utilisent
  const vider = () => Object.keys(cache).forEach(k => delete cache[k]);
  function champs(liste) {
    const lab = etiquettes(), dims = [];
    liste.forEach(x => dims.push(...x.lignes, ...x.colonnes, ...Object.keys(x.sel || {}), ...(x.groupes || []).map(g => g.base)));
    return Object.keys(lab).filter(k => dims.indexOf(lab[k]) !== -1 || dims.indexOf(lab[k] + ' (fiche)') !== -1).concat(dims.some(d => /^Produit/.test(d)) ? ['produits'] : []);
  }
  return { ecran, afficher, vider, champs, lireMagasin, ecrireMagasin };
})();
