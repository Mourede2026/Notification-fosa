/* Adapte chaque tableau à la place disponible (téléphone, tablette, ordinateur), sans toucher à ses données :
   tableau normal s'il tient, sinon resserré, sinon présenté en fiches empilées. L'impression n'est pas concernée. */
(function () {
  'use strict';
  const TABLES = 'table.liste, table.an-tcd, table.xl, table.rapport';
  const poser = (el, k, v) => { if (el.getAttribute(k) !== v) el.setAttribute(k, v); };

  // Listes : chaque valeur garde le titre de sa colonne
  function titrer(t) {
    const tete = t.tHead && t.tHead.rows[t.tHead.rows.length - 1];
    const titres = tete ? [...tete.cells].map(c => c.textContent.trim()) : [];
    [...t.tBodies].forEach(b => [...b.rows].forEach(l => { let i = 0; [...l.cells].forEach(c => { poser(c, 'data-t', c.colSpan > 1 ? '' : titres[i] || ''); i += c.colSpan; }); }));
    return true;
  }
  // Promptitude et complétude : chaque case porte le numéro de sa semaine
  function numeroter(t) {
    const tete = t.tHead && t.tHead.rows[t.tHead.rows.length - 1];
    if (!tete) return false;
    const titres = [...tete.cells].map(c => c.textContent.trim()), n = titres.length;
    [...t.tBodies].forEach(b => [...b.rows].forEach(l => { if (l.cells.length !== n) return;
      [...l.cells].forEach((c, i) => { if (i >= 2) poser(c, 'data-t', i >= n - 2 ? (i === n - 2 ? 'Promptitude' : 'Complétude') : 'S' + titres[i]); }); }));
    return true;
  }
  // Rapport hebdomadaire : intitulés (catégorie, tranche d'âge) répétés au-dessus des cases pour l'affichage en fiches
  function intituler(t) {
    if (t.dataset.intitule) return true;
    const R = FicheSchemas.REPORT, GR = ['< 5 M', '< 5 F', '≥ 5 M', '≥ 5 F', 'Total'], cats = ['Suspects', 'Décès', 'Confirmés'];
    const rep = (classe, texte) => { const e = document.createElement('th'); e.className = 'rep ' + classe; e.textContent = texte; return e; };
    let palu = false;
    [...t.tBodies[0].rows].forEach(l => {
      if (l.classList.contains('bande')) { palu = palu || l.cells[0].textContent === 'Paludisme'; return; }
      if (l.classList.contains('sous')) return;
      const c = [...l.cells].slice(1);
      let groupes = null;
      if (c.length === 15) groupes = cats.map((nom, i) => [nom, c[i * 5]]);
      else if (palu) groupes = [['Décès', c[1]], ['Confirmés', c[c.length === 3 ? 2 : c.length - (c[c.length - 1].colSpan === 5 && c.length === 7 ? 1 : 5)]]];
      if (!groupes) return;
      if (!(palu && c.length === 3)) { l.insertBefore(rep('coin', ''), c[0]); GR.forEach(g => l.insertBefore(rep('age', g), c[0])); }
      groupes.forEach(([nom, debut]) => { if (debut && !debut.classList.contains('na')) l.insertBefore(rep('cat', nom), debut); else if (debut) debut.classList.add('vide-tel'); });
    });
    t.dataset.intitule = R ? '1' : '';
    return true;
  }

  // En mode resserré, les largeurs des colonnes sont données explicitement (la première ligne est un titre)
  function colonnes(t, oui) {
    const ancien = t.querySelector(':scope > colgroup.adapte');
    if (ancien) ancien.remove();
    const tete = t.tHead && t.tHead.rows[t.tHead.rows.length - 1];
    if (!oui || !tete) return;
    const n = tete.cells.length, g = document.createElement('colgroup'); g.className = 'adapte';
    for (let i = 0; i < n; i++) { const c = document.createElement('col'); c.style.width = i === 0 ? '26px' : i === 1 ? '170px' : i >= n - 2 ? '64px' : ''; g.appendChild(c); }
    t.insertBefore(g, t.firstChild);
  }

  function ajuster(t) {
    const boite = t.parentElement;
    if (!boite || !boite.clientWidth) return;
    t.classList.remove('serre', 'fiches'); boite.classList.remove('sans-cadre');
    if (t.matches('table.xl')) colonnes(t, false);
    const deborde = () => t.scrollWidth > boite.clientWidth + 2;
    if (!deborde() || t.classList.contains('en-ligne')) return;   // en-ligne : une ligne par cas, on fait défiler
    const large = boite.clientWidth >= 900;
    const pret = t.matches('table.xl') ? numeroter(t) : t.matches('table.rapport') ? intituler(t) : titrer(t);
    if (large) {
      t.classList.add('serre'); if (t.matches('table.xl')) colonnes(t, true);
      if (!deborde()) return;
      t.classList.remove('serre'); if (t.matches('table.xl')) colonnes(t, false);
    }
    if (pret) { t.classList.add('fiches'); boite.classList.add('sans-cadre'); }
  }

  // Courbes, cartes et graphiques réduits sur petit écran : on touche pour agrandir, on glisse pour parcourir
  function graphe(svg) {
    const v = svg.viewBox && svg.viewBox.baseVal, boite = svg.parentElement;
    if (!v || v.width < 500 || !boite) return;
    boite.classList.toggle('graphe-zoom', boite.clientWidth > 0 && boite.clientWidth < 600);
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.graphe-zoom'); if (b) b.classList.toggle('zoom'); });

  let prevu = 0;
  const tout = () => { prevu = 0; const z = document.getElementById('contenu'); if (z) { z.querySelectorAll(TABLES).forEach(ajuster); z.querySelectorAll('svg[viewBox]').forEach(graphe); } };
  const demander = () => { if (!prevu) prevu = setTimeout(tout, 60); };
  // Nouvel écran, liste rechargée ou dossier ouvert : on réajuste
  new MutationObserver(l => { if (l.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !n.matches('.rep, colgroup')))) demander(); }).observe(document.body, { childList: true, subtree: true });
  let largeur = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== largeur) { largeur = innerWidth; demander(); } });
  document.addEventListener('toggle', demander, true);
  // Menu de gauche réduit ou agrandi : la place disponible change
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.lat-bascule')) setTimeout(demander, 300); });
})();
