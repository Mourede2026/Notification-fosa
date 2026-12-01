/* Rapport hebdomadaire (12_BJ) : un seul bloc (comme le canevas papier), à l'écran, à l'impression et en synthèse. */
const Rapport = (function () {
  'use strict';
  const { h } = U, R = FicheSchemas.REPORT, CATS = ['S', 'D', 'C'], NC = 16; // 1 colonne de libellé + 3 groupes × (4 cases + total)

  const entier = v => { const n = Math.floor(Number(v)); return isFinite(n) && n > 0 ? n : 0; };
  const nettoyer = (e) => { const v = e.target.value.replace(/\D/g, ''); if (v !== e.target.value) e.target.value = v; return v; };
  const champNb = (valeur, label, surChange) => h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', placeholder: '0', value: valeur || '', 'aria-label': label, oninput: e => surChange(entier(nettoyer(e))) });
  const sep = (j, i) => (j === 0 && i ? '.sep' : '');

  function dateHeure(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] + ' à ' + m[4] + ':' + m[5] : U.fmtDate(s);
  }

  // ---------------------------------------------------------------- Le tableau unique
  function tableau(data, editable, onChange) {
    const GR = R.groupes.concat(['Total']);
    const thead = h('thead',
      h('tr', h('th.lib', { rowspan: 2 }, 'Maladies / événements'), CATS.map((c, i) => h('th' + (i ? '.sep' : ''), { colspan: 5 }, R.cats[c]))),
      h('tr', CATS.map((c, i) => GR.map((g, j) => h('th' + sep(j, i), g)))));
    const lignes = [];
    const band = t => h('tr.bande', h('th', { colspan: NC }, t));

    // 1. Maladies et événements
    R.maladies.forEach(m => {
      const auto = m.auto || !editable, cellTot = {};
      const tr = h('tr' + (m.auto && editable ? '.auto-ligne' : ''), h('th.lib', m.k));
      CATS.forEach((c, i) => {
        const vals = (data.mal[m.k] && data.mal[m.k][c]) || [0, 0, 0, 0];
        for (let j = 0; j < 4; j++) {
          if (auto) tr.appendChild(h('td.auto' + sep(j, i), String(vals[j] || 0)));
          else tr.appendChild(h('td.cel' + sep(j, i), champNb(vals[j], m.k + ' — ' + R.cats[c] + ' — ' + R.groupes[j], v => { data.mal[m.k][c][j] = v; cellTot[c].textContent = String(U.sommeTab(data.mal[m.k][c])); onChange && onChange(); })));
        }
        cellTot[c] = h('td.tot', String(U.sommeTab(vals))); tr.appendChild(cellTot[c]);
      });
      lignes.push(tr);
    });

    // 2. Situation des décès et des flambées
    const simple = (liste, source) => liste.forEach(x => {
      const auto = x.auto === true || !editable;
      lignes.push(h('tr', h('th.lib', { colspan: 12 }, x.l),
        h('td' + (auto ? '.auto' : '.cel') + '.simple', { colspan: 4 }, auto ? String(source[x.k] || 0) : champNb(source[x.k], x.l, v => { source[x.k] = v; onChange && onChange(); }))));
    });
    lignes.push(band('Situation des décès')); simple(R.deces, data.dec);
    lignes.push(band('Situation des flambées')); simple(R.flambees.map(x => ({ k: x.k, l: x.l })), data.fl);

    // 3. Paludisme (Décès et Confirmés sous les mêmes colonnes que ci-dessus)
    lignes.push(h('tr.bande', h('th.lib', 'Paludisme'), h('th.sans', { colspan: 5 }), h('th.sep', { colspan: 5 }, 'Décès'), h('th.sep', { colspan: 5 }, 'Confirmés')));
    lignes.push(h('tr.sous', h('th.lib', ''), h('th.sans', { colspan: 5 }), R.groupes.concat(['Total']).map((g, j) => h('th' + (j === 0 ? '.sep' : ''), g)), R.groupes.concat(['Total']).map((g, j) => h('th' + (j === 0 ? '.sep' : ''), g))));
    R.palu.filter(p => !p.enceinte).forEach(p => {
      const tr = h('tr', h('th.lib', p.l), h('td.na', { colspan: 5 }));
      ['D', 'C'].forEach((c, i) => {
        if (p.cols.indexOf(c) === -1) { tr.appendChild(h('td.na' + (i ? '.sep' : '.sep'), { colspan: 5 })); return; }
        const tab = data.pal[p.k][c]; let tot;
        for (let j = 0; j < 4; j++) {
          tr.appendChild(!editable ? h('td.auto' + (j === 0 ? '.sep' : ''), String(tab[j] || 0)) : h('td.cel' + (j === 0 ? '.sep' : ''), champNb(tab[j], p.l + ' ' + c + ' ' + R.groupes[j], v => { tab[j] = v; tot.textContent = String(U.sommeTab(tab)); onChange && onChange(); })));
        }
        tot = h('td.tot', String(U.sommeTab(tab))); tr.appendChild(tot);
      });
      lignes.push(tr);
    });
    R.palu.filter(p => p.enceinte).forEach(p => {
      const s = data.pal[p.k];
      lignes.push(h('tr', h('th.lib', p.l), h('td.na', { colspan: 5 }),
        ['D', 'C'].map(c => !editable ? h('td.auto.sep.simple', { colspan: 5 }, String(s[c] || 0)) : h('td.cel.sep.simple', { colspan: 5 }, champNb(s[c], p.l + (c === 'D' ? ' — décès' : ' — confirmés'), v => { s[c] = v; onChange && onChange(); })))));
    });
    return h('div.defil.bloc-rapport', h('table.rapport.bloc', thead, h('tbody', lignes)));
  }

  // ---------------------------------------------------------------- Entête et pied (document imprimé)
  function entete(meta) {
    const fs = meta.fs || {}, b = U.bornes(meta.annee, meta.semaine);
    return h('div.entete-rapport',
      h('div.ministere', h('b', 'MINISTÈRE DE LA SANTÉ'), h('span', 'RÉPUBLIQUE DU BÉNIN')),
      h('h2.titre-rapport', 'RAPPORT HEBDOMADAIRE DE SURVEILLANCE ÉPIDÉMIOLOGIQUE'),
      h('p.ligne-id', h('b', 'Formation sanitaire : '), fs.Nom || '', '   ', h('b', 'Commune : '), fs.Commune || '', '   ', h('b', 'Zone sanitaire : '), fs.ZoneSanitaire || '', '   ', h('b', 'Département : '), fs.Departement || ''),
      h('p.ligne-id', h('b', 'Semaine épidémiologique : '), 'S' + meta.semaine + ' / ' + meta.annee, '   ', h('b', 'Du '), U.fmtDate(b.debut), h('b', ' au '), U.fmtDate(b.fin)));
  }

  function pied(meta) {
    const s = meta.soumis, v = s && s.validateur, fs = meta.fs || {}, valide = s && s.statut === 'Validé';
    const nom = v ? ((v.Prenom || '') + ' ' + (v.Nom || '')).trim() : '';
    return h('div.pied-rapport',
      valide ? h('p', h('b', 'Rapport validé le : '), dateHeure(s.dateValidation)) : h('p.brouillon', 'BROUILLON — rapport non validé'),
      h('div.signatures',
        h('div', h('p', h('b', 'Nom et prénom : '), nom || '………………………………'), h('p', h('b', 'Qualification : '), (v && v.Qualification) || '………………………………'),
          h('p', h('b', 'Signature : '), v && v.Signature ? h('img.sceau', { src: v.Signature, alt: 'Signature' }) : '………………………………')),
        h('div.cachet', h('p', h('b', 'Cachet du centre')), fs.Cachet ? h('img.sceau.grand', { src: fs.Cachet, alt: 'Cachet' }) : h('div.cachet-vide'))));
  }

  // Document complet en lecture seule (écran de lecture / impression)
  function documentComplet(data, meta) { return h('div.feuille-rapport', entete(meta), tableau(data, false), pied(meta)); }

  function imprimer(data, meta) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    zone = h('div', { id: 'zone-impression' }, h('div.page-impression.format-rapport', documentComplet(data, meta)));
    document.body.appendChild(zone); document.body.classList.add('impr');
    setTimeout(() => window.print(), 120);
  }

  // Vue sans entête (synthèse) : le même bloc
  function vue(data, editable, onChange) { return { el: tableau(data, editable, onChange) }; }

  // Normalise les données reçues du serveur (cases manquantes → 0)
  function normaliser(d) {
    const v = R.tousVides(); d = d || {};
    Object.keys(v.mal).forEach(k => { CATS.forEach(c => { const s = d.mal && d.mal[k] && d.mal[k][c]; if (s) v.mal[k][c] = [0, 1, 2, 3].map(i => entier(s[i])); }); });
    Object.keys(v.dec).forEach(k => { if (d.dec) v.dec[k] = entier(d.dec[k]); });
    Object.keys(v.fl).forEach(k => { if (d.fl) v.fl[k] = entier(d.fl[k]); });
    R.palu.forEach(p => { const s = d.pal && d.pal[p.k]; if (!s) return; if (p.enceinte) v.pal[p.k] = { C: entier(s.C), D: entier(s.D) }; else p.cols.forEach(c => { if (s[c]) v.pal[p.k][c] = [0, 1, 2, 3].map(i => entier(s[c][i])); }); });
    return v;
  }

  // ---------------------------------------------------------------- Écran de saisie
  async function ecran(zone, opt) {
    const { annee, semaine, fsId, admin, onSemaine } = opt;
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement du rapport…'));
    let rep;
    try { rep = await U.appel('reportPrefill', { annee, semaine, fsId }); } catch (e) { zone.innerHTML = ''; zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const data = normaliser(rep.data);
    let modifie = false;
    const meta = { annee, semaine, fs: rep.fs, soumis: rep.soumis };
    const valide = rep.soumis && rep.soumis.statut === 'Validé';
    const bloc = tableau(data, true, () => { modifie = true; });
    const boutons = [];

    async function envoyer(statut, zero) {
      if (zero) {
        if (rep.nbFiches > 0) { U.toast('Des cas ont été notifiés cette semaine : utilisez « Valider le rapport ».', true); return; }
        if (!await U.confirmer('Tout sera enregistré à zéro et le rapport sera validé pour la semaine ' + semaine + ' (' + rep.fs.Nom + ').', 'Rien à signaler')) return;
        R.maladies.filter(m => !m.auto).forEach(m => { data.mal[m.k] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] }; });
        data.dec.nearMiss = 0; Object.keys(data.fl).forEach(k => { data.fl[k] = 0; });
        R.palu.forEach(p => { data.pal[p.k] = p.enceinte ? { C: 0, D: 0 } : p.cols.reduce((o, c) => { o[c] = [0, 0, 0, 0]; return o; }, {}); });
      }
      if (statut === 'Validé' && !zero && !await U.confirmer('Valider le rapport de la semaine ' + semaine + ' ? La date et l’heure de validation seront enregistrées avec votre nom, votre signature et le cachet du centre. Vous pourrez encore le modifier ensuite.', 'Valider')) return;
      boutons.forEach(b => { b.disabled = true; });
      try {
        await U.appel('saveReport', { annee, semaine, fsId, data, statut, rienASignaler: !!zero });
        U.toast(statut === 'Validé' ? 'Rapport de la semaine ' + semaine + ' validé.' : 'Brouillon enregistré.');
        modifie = false; ecran(zone, opt);
      } catch (e) { U.toast(e.message, true); boutons.forEach(b => { b.disabled = false; }); }
    }
    const btnBrouillon = valide ? null : h('button.btn.sec', { onclick: () => envoyer('Brouillon') }, 'Enregistrer en brouillon');
    const btnZero = valide ? null : h('button.btn.sec', { onclick: () => envoyer('Validé', true) }, 'Rien à signaler');
    const btnValider = h('button.btn', { onclick: () => envoyer('Validé') }, valide ? 'Enregistrer les modifications et revalider' : 'Valider le rapport');
    const btnImprimer = rep.soumis ? h('button.btn.sec', { onclick: () => { if (modifie) U.toast('Enregistrez d’abord vos modifications : l’impression reprend le rapport enregistré.', true); else imprimer(data, meta); } }, 'Imprimer / PDF') : null;
    [btnBrouillon, btnZero, btnValider].forEach(b => b && boutons.push(b));
    window.onbeforeunload = () => modifie ? 'Le rapport n’est pas enregistré.' : undefined;

    zone.innerHTML = '';
    const b = U.bornes(annee, semaine);
    const etat = !rep.soumis ? h('span.badge.ocre', 'Pas encore enregistré') : valide ? h('span.badge.vert', (rep.soumis.rienASignaler ? 'Rien à signaler — ' : 'Validé le ') + dateHeure(rep.soumis.dateValidation)) : h('span.badge.ocre', 'Brouillon');
    zone.appendChild(h('div.semaine' + (valide ? '.ok' : ''),
      h('div.num', 'S' + semaine, h('small', String(annee))),
      h('div', h('div', U.dateLongue(b.debut) + ' → ' + U.dateLongue(b.fin)), h('div.muet.petit', rep.fs.Nom + ' · ' + rep.fs.Commune)),
      h('div.etat', etat, h('span.badge' + (rep.nbFiches ? '.bleu' : ''), rep.nbFiches + (rep.nbFiches > 1 ? ' cas notifiés' : ' cas notifié'))),
      onSemaine ? h('div.barre', h('button.btn.sec.petit', { onclick: () => onSemaine(U.semainePrec(annee, semaine)) }, '‹ Semaine précédente'), h('button.btn.sec.petit', { onclick: () => onSemaine(U.semaineSuiv(annee, semaine)) }, 'Semaine suivante ›')) : null));
    if (rep.nbFiches === 0 && !rep.soumis) zone.appendChild(h('div.alerte', 'Aucun cas notifié par fiche cette semaine. Saisissez seulement les données agrégées (asthme, HTA, paludisme, flambées, near miss). Les cases vides comptent pour zéro.'));
    zone.appendChild(h('div.legende', h('span', h('i', { style: 'background:#eef6f3' }), 'Lignes calculées automatiquement à partir des fiches notifiées'), h('span', h('i'), 'Données agrégées à saisir')));
    // Le rapport tient en un seul bloc, comme le canevas
    zone.appendChild(h('div.feuille-rapport', entete(meta), bloc, pied(meta)));
    zone.appendChild(h('div.pied-form', btnImprimer, btnBrouillon, btnZero, btnValider));
  }

  return { ecran, vue, normaliser, imprimer, dateHeure };
})();
