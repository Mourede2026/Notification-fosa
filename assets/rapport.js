/* Rapport hebdomadaire (12_BJ) : tableaux de saisie et de lecture. */
const Rapport = (function () {
  'use strict';
  const { h } = U, R = FicheSchemas.REPORT, CATS = ['S', 'D', 'C'];

  const entier = v => { const n = Math.floor(Number(v)); return isFinite(n) && n > 0 ? n : 0; };

  // Tableau principal : maladies × (suspects | décès | confirmés) × (<5 M, <5 F, ≥5 M, ≥5 F, total)
  // data = { mal: {...} } ; editable = false pour la lecture seule (synthèse).
  function tableauMaladies(data, editable, onChange) {
    const tete1 = h('tr.g1', h('th.lib', { rowspan: 2 }, 'Maladies / événements'), CATS.map((c, i) => h('th' + (i ? '.sep' : ''), { colspan: 5 }, R.cats[c])));
    const tete2 = h('tr', CATS.map((c, i) => R.groupes.concat(['Total']).map((g, j) => h('th' + (j === 0 && i ? '.sep' : ''), g))));
    const cellulesTotal = {};
    const corps = R.maladies.map(m => {
      const auto = m.auto || !editable;
      const tr = h('tr' + (m.auto && editable ? '.auto-ligne' : ''), h('th.lib', m.k));
      CATS.forEach((c, i) => {
        const vals = (data.mal[m.k] && data.mal[m.k][c]) || [0, 0, 0, 0];
        for (let j = 0; j < 4; j++) {
          const cls = (j === 0 && i ? '.sep' : '');
          if (auto) tr.appendChild(h('td.auto' + cls, String(vals[j] || 0)));
          else {
            const inp = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', value: vals[j] || '', placeholder: '0', 'aria-label': m.k + ' — ' + R.cats[c] + ' — ' + R.groupes[j],
              oninput: e => { const v = e.target.value.replace(/\D/g, ''); if (v !== e.target.value) e.target.value = v; data.mal[m.k][c][j] = entier(v); totaux(m.k, c); onChange && onChange(); } });
            tr.appendChild(h('td.cel' + cls, inp));
          }
        }
        const tot = h('td.tot', String(U.sommeTab(vals))); cellulesTotal[m.k + '|' + c] = tot; tr.appendChild(tot);
      });
      return tr;
    });
    function totaux(k, c) { cellulesTotal[k + '|' + c].textContent = String(U.sommeTab(data.mal[k][c])); }
    return h('div.defil', { style: 'max-height:70vh' }, h('table.rapport', h('thead', tete1, tete2), h('tbody', corps)));
  }

  function lignesChiffres(liste, source, editable, onChange, cible) {
    return h('div.blocs-chiffres', liste.map(x => {
      const auto = x.auto === true || (!editable);
      if (auto) return h('div.ligne-chiffre.auto', h('span', x.l), h('b', String(source[x.k] || 0)));
      return h('label.ligne-chiffre', h('span', x.l), h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', placeholder: '0', value: source[x.k] || '', 'aria-label': x.l,
        oninput: e => { const v = e.target.value.replace(/\D/g, ''); if (v !== e.target.value) e.target.value = v; source[x.k] = entier(v); onChange && onChange(); } }));
    }));
  }

  function tableauPalu(data, editable, onChange) {
    const quatre = (cle, c, na) => {
      const cells = [];
      for (let j = 0; j < 4; j++) {
        if (na) { cells.push(h('td.na', { 'aria-hidden': 'true' })); continue; }
        const tab = data.pal[cle][c];
        cells.push(!editable ? h('td.auto', String(tab[j] || 0)) : h('td.cel', h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', placeholder: '0', value: tab[j] || '', 'aria-label': cle + ' ' + c + ' ' + R.groupes[j],
          oninput: e => { const v = e.target.value.replace(/\D/g, ''); if (v !== e.target.value) e.target.value = v; tab[j] = entier(v); tot.textContent = String(U.sommeTab(tab)); onChange && onChange(); } })));
      }
      const tot = na ? h('td.na', { 'aria-hidden': 'true' }) : h('td.tot', String(U.sommeTab(data.pal[cle][c])));
      cells.push(tot); return cells;
    };
    const corps = R.palu.filter(p => !p.enceinte).map(p => h('tr', h('th.lib', p.l), quatre(p.k, 'D', p.cols.indexOf('D') === -1), quatre(p.k, 'C', p.cols.indexOf('C') === -1)));
    const t1 = h('div.defil', h('table.rapport', { style: 'min-width:900px' }, h('thead', h('tr.g1', h('th.lib', { rowspan: 2 }, 'Paludisme'), h('th', { colspan: 5 }, 'Décès'), h('th.sep', { colspan: 5 }, 'Confirmés')),
      h('tr', ['Décès', 'Confirmés'].map((x, i) => R.groupes.concat(['Total']).map((g, j) => h('th' + (j === 0 && i ? '.sep' : ''), g))))), h('tbody', corps)));
    const enceintes = R.palu.filter(p => p.enceinte);
    const t2 = h('div', h('h3', { style: 'margin:16px 0 8px' }, 'Femmes enceintes'), h('div.blocs-chiffres', enceintes.map(p => {
      const s = data.pal[p.k];
      return [['C', 'cas confirmés'], ['D', 'décès']].map(([c, lib]) => editable
        ? h('label.ligne-chiffre', h('span', p.l + ' — ' + lib), h('input', { type: 'text', inputmode: 'numeric', placeholder: '0', value: s[c] || '', 'aria-label': p.l + ' ' + lib, oninput: e => { const v = e.target.value.replace(/\D/g, ''); if (v !== e.target.value) e.target.value = v; s[c] = entier(v); onChange && onChange(); } }))
        : h('div.ligne-chiffre.auto', h('span', p.l + ' — ' + lib), h('b', String(s[c] || 0))));
    })));
    return h('div', t1, t2);
  }

  // Vue complète (onglets) d'un rapport. Retourne { el }.
  function vue(data, editable, onChange, tout) {
    const panneaux = {
      mal: h('div', editable ? h('div.legende', h('span', h('i', { style: 'background:#eef6f3' }), 'Calculé automatiquement à partir des fiches notifiées cette semaine'), h('span', h('i'), 'À saisir (maladies sans fiche) — laissez vide si aucun cas')) : null, tableauMaladies(data, editable, onChange)),
      dec: h('div', h('h3', { style: 'margin-bottom:8px' }, 'Situation des décès'), lignesChiffres(R.deces, data.dec, editable, onChange),
        h('h3', { style: 'margin:18px 0 8px' }, 'Situation des flambées'), lignesChiffres(R.flambees.map(x => ({ k: x.k, l: x.l })), data.fl, editable, onChange)),
      palu: h('div', tableauPalu(data, editable, onChange))
    };
    if (tout) return { el: h('div', h('h2.canevas-titre', 'Situation de la SIMR'), panneaux.mal, h('h2.canevas-titre', 'Situation des décès et des flambées'), panneaux.dec, h('h2.canevas-titre', 'Situation du paludisme'), panneaux.palu) };
    const noms = [['mal', 'Maladies sous surveillance'], ['dec', 'Décès et flambées'], ['palu', 'Paludisme']];
    const barre = h('div.onglets', { role: 'tablist' });
    const zone = h('div');
    function choisir(k) {
      barre.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === k)));
      zone.innerHTML = ''; zone.appendChild(panneaux[k]);
    }
    noms.forEach(([k, l]) => barre.appendChild(h('button', { type: 'button', role: 'tab', 'data-k': k, onclick: () => choisir(k) }, l)));
    choisir('mal');
    return { el: h('div', barre, zone) };
  }

  // Normalise les données reçues du serveur (cases manquantes → 0)
  function normaliser(d) {
    const v = R.tousVides(); d = d || {};
    Object.keys(v.mal).forEach(k => { CATS.forEach(c => { const s = d.mal && d.mal[k] && d.mal[k][c]; if (s) v.mal[k][c] = [0, 1, 2, 3].map(i => entier(s[i])); }); });
    Object.keys(v.dec).forEach(k => { if (d.dec) v.dec[k] = entier(d.dec[k]); });
    Object.keys(v.fl).forEach(k => { if (d.fl) v.fl[k] = entier(d.fl[k]); });
    R.palu.forEach(p => { const s = d.pal && d.pal[p.k]; if (!s) return; if (p.enceinte) v.pal[p.k] = { C: entier(s.C), D: entier(s.D) }; else p.cols.forEach(c => { if (s[c]) v.pal[p.k][c] = [0, 1, 2, 3].map(i => entier(s[c][i])); }); });
    // "Autres" et lignes inconnues renvoyées par le serveur
    return v;
  }

  // Écran de saisie du rapport d'une formation sanitaire pour une semaine
  async function ecran(zone, opt) {
    const { annee, semaine, fsId, admin, onSemaine } = opt;
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement du rapport…'));
    let rep;
    try { rep = await U.appel('reportPrefill', { annee, semaine, fsId }); } catch (e) { zone.innerHTML = ''; zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const data = normaliser(rep.data);
    let modifie = false;
    const v = vue(data, true, () => { modifie = true; });
    const etat = h('div.etat');
    const btnSoumettre = h('button.btn', { onclick: () => envoyer(false) }, rep.soumis ? 'Mettre à jour le rapport' : 'Soumettre le rapport');
    const btnZero = h('button.btn.sec', { onclick: () => envoyer(true) }, 'Rien à signaler');
    async function envoyer(zero) {
      if (zero) {
        if (rep.nbFiches > 0) { U.toast('Des cas ont été notifiés cette semaine : utilisez « Soumettre le rapport ».', true); return; }
        if (!await U.confirmer('Tout sera enregistré à zéro pour la semaine ' + semaine + ' (' + rep.fs.Nom + ').', 'Rien à signaler')) return;
        R.maladies.filter(m => !m.auto).forEach(m => { data.mal[m.k] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] }; });
        data.dec.nearMiss = 0; Object.keys(data.fl).forEach(k => { data.fl[k] = 0; });
        R.palu.forEach(p => { data.pal[p.k] = p.enceinte ? { C: 0, D: 0 } : p.cols.reduce((o, c) => { o[c] = [0, 0, 0, 0]; return o; }, {}); });
      }
      btnSoumettre.disabled = btnZero.disabled = true;
      try {
        await U.appel('saveReport', { annee, semaine, fsId, data, rienASignaler: !!zero });
        U.toast(zero ? 'Rapport enregistré : rien à signaler.' : 'Rapport de la semaine ' + semaine + ' enregistré.');
        modifie = false; ecran(zone, opt);
      } catch (e) { U.toast(e.message, true); btnSoumettre.disabled = btnZero.disabled = false; }
    }
    window.onbeforeunload = () => modifie ? 'Le rapport n’est pas enregistré.' : undefined;

    zone.innerHTML = '';
    const b = U.bornes(annee, semaine);
    zone.appendChild(h('div.semaine' + (rep.soumis ? '.ok' : ''),
      h('div.num', 'S' + semaine, h('small', String(annee))),
      h('div', h('div', U.dateLongue(b.debut) + ' → ' + U.dateLongue(b.fin)), h('div.muet.petit', rep.fs.Nom + ' · ' + rep.fs.Commune)),
      h('div.etat', rep.soumis ? h('span.badge.vert', (rep.soumis.rienASignaler ? 'Rien à signaler' : 'Soumis') + ' le ' + U.fmtDate(rep.soumis.le)) : h('span.badge.ocre', 'Pas encore soumis'),
        h('span.badge' + (rep.nbFiches ? '.bleu' : ''), rep.nbFiches + (rep.nbFiches > 1 ? ' cas notifiés' : ' cas notifié'))),
      onSemaine ? h('div.barre', h('button.btn.sec.petit', { onclick: () => onSemaine(U.semainePrec(annee, semaine)) }, '‹ Semaine précédente'),
        h('button.btn.sec.petit', { onclick: () => onSemaine(U.semaineSuiv(annee, semaine)) }, 'Semaine suivante ›')) : null));
    if (rep.nbFiches === 0 && !rep.soumis) zone.appendChild(h('div.alerte', 'Aucun cas notifié cette semaine par fiche. Remplissez uniquement les maladies suivies sans fiche (HTA, asthme, paludisme…). Les cases vides comptent pour zéro.'));
    zone.appendChild(v.el);
    zone.appendChild(h('div.pied-form', btnZero, btnSoumettre));
  }

  return { ecran, vue, normaliser };
})();
