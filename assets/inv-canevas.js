/* Rapport d'investigation : calculs automatiques à partir des cas rattachés + génération du canevas
   CANEVAS_ANSSP_DSER_SSIM_V15.03.2022 (couverture, sections I à VII, annexes). */
const InvCanevas = (function () {
  'use strict';
  const { h } = U;
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const AGES = [['<1', 'Moins de 1 an'], ['1-5', '1 – 5 ans'], ['6-10', '6 – 10 ans'], ['11-15', '11 – 15 ans'], ['15+', 'Plus de 15 ans'], ['inc', 'Âge inconnu']];
  const num = v => (v === '' || v === undefined || v === null || isNaN(Number(v))) ? null : Number(v);
  const eff = (man, auto) => { const m = num(man); return m === null ? auto : m; };
  const pct = (a, b) => b ? (Math.round(1000 * a / b) / 10).toString().replace('.', ',') + ' %' : '—';
  const dateRef = f => (f.Data && f.Data.DateDebut) || f.DateNotification;
  const lieuFiche = f => (f.Data && (f.Data.Village || f.Data.Arrondissement || f.Data.ComResidence)) || f.Commune || f.FSNom || 'Non précisé';
  function classeAge(a) { const n = num(a); if (n === null) return 'inc'; if (n < 1) return '<1'; const e = Math.floor(n); return e <= 5 ? '1-5' : e <= 10 ? '6-10' : e <= 15 ? '11-15' : '15+'; }
  const nomMois = s => { const m = /^(\d{4})-(\d{2})/.exec(s || ''); return m ? MOIS[+m[2] - 1].replace(/^./, c => c.toUpperCase()) + ' ' + m[1] : ''; };

  // ---------------------------------------------------------------- Calculs automatiques
  const agesDe = d => d && d.tranches ? d.tranches.map(t => [t.l, t.l]).concat([['inc', 'Âge inconnu']]) : AGES;
  function stats(fiches, d0) {
    const tr = d0 && d0.tranches, ages = agesDe(d0);
    const classer = a => { if (!tr) return classeAge(a); const t = a === '' || a === null || a === undefined ? null : tr.find(t => Number(a) >= t.min && Number(a) < t.max); return t ? t.l : 'inc'; };
    const f = (fiches || []).filter(x => x.Statut !== 'Exclu');
    const o = { n: f.length, deces: f.filter(x => x.Deces === 'Oui').length };
    o.classif = { suspect: 0, probable: 0, confirme: 0 };
    o.vaccin = { vaccine: 0, non: 0, inconnu: 0 }; o.sexe = { M: 0, F: 0, inc: 0 };
    o.age = {}; ages.forEach(a => { o.age[a[0]] = 0; });
    const signes = {}, sem = {}, loc = {};
    f.forEach(x => {
      const d = x.Data || {};
      if (x.Statut === 'Confirmé') o.classif.confirme++; else if (d.Classification === 'Probable') o.classif.probable++; else o.classif.suspect++;
      if (d.Vaccinal === 'Vacciné') o.vaccin.vaccine++; else if (d.Vaccinal === 'Non vacciné') o.vaccin.non++; else o.vaccin.inconnu++;
      if (x.Sexe === 'M') o.sexe.M++; else if (x.Sexe === 'F') o.sexe.F++; else o.sexe.inc++;
      o.age[classer(x.AgeAns)]++;
      (d.Signes || []).forEach(s => { signes[s] = (signes[s] || 0) + 1; });
      const se = U.semaineEpi(String(dateRef(x) || '').slice(0, 10));
      if (se) { const k = se.annee + '-' + U.pad(se.semaine); const r = sem[k] || (sem[k] = { periode: 'S' + se.semaine + (se.annee ? ' ' + se.annee : ''), cle: k, cas: 0, deces: 0 }); r.cas++; if (x.Deces === 'Oui') r.deces++; }
      const l = lieuFiche(x), r2 = loc[l] || (loc[l] = { nom: l, cas: 0, deces: 0 }); r2.cas++; if (x.Deces === 'Oui') r2.deces++;
    });
    o.signes = Object.keys(signes).map(k => ({ signe: k, nb: signes[k] })).sort((a, b) => b.nb - a.nb);
    o.temps = Object.keys(sem).sort().map(k => sem[k]);
    o.localites = Object.keys(loc).map(k => loc[k]).sort((a, b) => b.cas - a.cas);
    const tri = f.slice().sort((a, b) => String(dateRef(a)).localeCompare(String(dateRef(b))))[0];
    o.index = tri ? { date: String(dateRef(tri)).slice(0, 10), lieu: [lieuFiche(tri), tri.FSNom ? 'notifié à ' + tri.FSNom : ''].filter(Boolean).join(' — '), description: [tri.Patient, tri.Sexe === 'M' ? 'sexe masculin' : tri.Sexe === 'F' ? 'sexe féminin' : '', tri.AgeAns !== '' && tri.AgeAns !== undefined ? (Number(tri.AgeAns) < 1 ? Math.round(Number(tri.AgeAns) * 12) + ' mois' : Math.floor(Number(tri.AgeAns)) + ' ans') : '', tri.Maladie || ''].filter(Boolean).join(', ') } : null;
    return o;
  }

  // Valeurs retenues (saisie manuelle si renseignée, sinon calcul automatique)
  function valeurs(d, a) {
    const m = k => d[k] || {};
    const v = { n: a.n, deces: a.deces };
    v.classif = { suspect: eff(m('classif').suspect, a.classif.suspect), probable: eff(m('classif').probable, a.classif.probable), confirme: eff(m('classif').confirme, a.classif.confirme) };
    v.vaccin = { vaccine: eff(m('vaccin').vaccine, a.vaccin.vaccine), non: eff(m('vaccin').non, a.vaccin.non), inconnu: eff(m('vaccin').inconnu, a.vaccin.inconnu) };
    v.sexe = { M: eff(m('sexe').M, a.sexe.M), F: eff(m('sexe').F, a.sexe.F), inc: eff(m('sexe').inc, a.sexe.inc) };
    v.age = {}; agesDe(d).forEach(x => { v.age[x[0]] = eff(m('age')[x[0]], a.age[x[0]]); });
    const tot = o => Object.keys(o).reduce((s, k) => s + o[k], 0);
    v.totClassif = tot(v.classif);
    v.signes = (d.signes || []).filter(s => s.signe).length ? d.signes.filter(s => s.signe).map(s => ({ signe: s.signe, nb: num(s.nb) || 0 })) : a.signes;
    v.temps = (d.temps || []).filter(t => t.periode).length ? d.temps.filter(t => t.periode).map(t => ({ periode: t.periode, cas: num(t.cas) || 0, deces: num(t.deces) || 0 })) : a.temps;
    v.localites = (d.localites || []).filter(l => l.nom);
    return v;
  }

  // Intervalle en jours entre deux dates AAAA-MM-JJ
  function intervalle(d1, d2) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d1 || '') || !/^\d{4}-\d{2}-\d{2}$/.test(d2 || '')) return null;
    return Math.round((Date.UTC(+d2.slice(0, 4), +d2.slice(5, 7) - 1, +d2.slice(8)) - Date.UTC(+d1.slice(0, 4), +d1.slice(5, 7) - 1, +d1.slice(8))) / 864e5);
  }
  const jours = n => n === null ? '' : n + (n > 1 || n < -1 ? ' jours' : ' jour');

  // Indicateurs de la section V : [clé, libellé, objectif (jours max, null si aucun)]
  const IND = {
    investigation_oui: [['formulaires', 'Les formulaires/listes de cas ont-ils été remplis ?'], ['echantillons', 'Des échantillons ont-ils été prélevés pour le laboratoire (en cas de besoin) ?']],
    investigation_dates: [['notifInvest', 'Intervalle entre la notification à la zone sanitaire [date 1] et l’investigation sur le terrain [date 2] (objectif : dans les 48 heures)', 2], ['envoiLabo', 'Intervalle entre l’envoi des échantillons au laboratoire [date 1] et la réception des résultats par la zone sanitaire [date 2] (objectif : 3 à 7 jours, selon le type d’analyse)', 7]],
    detection: [['detect1', 'Intervalle entre l’apparition du cas index (ou d’un groupe de cas inhabituel dans la communauté) [date 1] et l’arrivée du premier cas à la formation sanitaire [date 2] (objectif : ≤ 3 jours)', 3], ['detect2', 'Intervalle entre le moment où le premier cas a été vu à la formation sanitaire (ou la date de franchissement du seuil épidémique) [date 1] et la notification à l’équipe de la zone sanitaire [date 2] (objectif : dans les 24 heures)', 1], ['detect3', 'Intervalle cumulatif entre l’apparition du cas index (ou d’un groupe de cas inhabituel dans la communauté) [date 1] et la notification à la zone sanitaire [date 2] (objectif : ≤ 7 jours)', 7]],
    preparation: [['prep1', 'Les médicaments et les fournitures étaient-ils disponibles dès l’apparition de l’épidémie ?'], ['prep2', 'Les agents de santé disposaient-ils de protocoles de traitement ?'], ['prep3', 'Le comité de la zone sanitaire de gestion des urgences sanitaires s’est-il réuni régulièrement dans le cadre de la préparation aux épidémies ?']],
    riposte: [['riposte', 'Intervalle entre la notification de l’épidémie à la zone sanitaire [date 1] et la réponse concrète de la zone sanitaire [date 2] (objectif : dans les 48 heures après la notification)', 2]],
    retour_dates: [['retourRapport', 'Intervalle entre la fin de l’épidémie [date 1] et la finalisation du rapport sur l’épidémie et l’envoi des fiches/listes de cas au niveau national [date 2] (objectif : 2 semaines)', 14]],
    retour_oui: [['comite', 'Le comité de gestion des urgences sanitaires s’est-il réuni pour examiner les résultats de l’investigation ?'], ['retourInfo', 'Les établissements de soins et la population ont-ils reçu un retour d’information ?']]
  };

  // ---------------------------------------------------------------- Rendu
  function courbe(rows) {
    if (!rows.length) return h('p.imp-vide', 'Aucune donnée : rattachez des cas ou saisissez les effectifs par semaine.');
    const W = 640, H = 230, ml = 34, mb = 40, mt = 14, mr = 10, max = Math.max(1, ...rows.map(r => r.cas)), top = Math.max(2, Math.ceil(max / 2) * 2);
    const bw = Math.min(46, (W - ml - mr) / rows.length * .72), pas = (W - ml - mr) / rows.length, y = v => mt + (H - mt - mb) * (1 - v / top);
    let g = '';
    for (let t = 0; t <= top; t += top / 2) g += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="#bbb" stroke-width=".6"/><text x="' + (ml - 5) + '" y="' + (y(t) + 3) + '" font-size="9" text-anchor="end">' + t + '</text>';
    rows.forEach((r, i) => {
      const x = ml + pas * i + (pas - bw) / 2;
      g += '<rect x="' + x + '" y="' + y(r.cas) + '" width="' + bw + '" height="' + (y(0) - y(r.cas)) + '" fill="#2f6f9f"/>';
      if (r.deces) g += '<rect x="' + (x + bw * .25) + '" y="' + y(r.deces) + '" width="' + bw * .5 + '" height="' + (y(0) - y(r.deces)) + '" fill="#c0392b"/>';
      g += '<text x="' + (x + bw / 2) + '" y="' + (y(r.cas) - 3) + '" font-size="9" text-anchor="middle">' + r.cas + '</text><text x="' + (x + bw / 2) + '" y="' + (H - mb + 12) + '" font-size="8.5" text-anchor="middle">' + String(r.periode).replace(/ (\d{4})$/, '</text><text x="' + (x + bw / 2) + '" y="' + (H - mb + 22) + '" font-size="7.5" text-anchor="middle" fill="#555">$1') + '</text>';
    });
    g += '<rect x="' + (ml + 6) + '" y="' + (H - 12) + '" width="9" height="9" fill="#2f6f9f"/><text x="' + (ml + 19) + '" y="' + (H - 4) + '" font-size="9">Cas</text><rect x="' + (ml + 56) + '" y="' + (H - 12) + '" width="9" height="9" fill="#c0392b"/><text x="' + (ml + 69) + '" y="' + (H - 4) + '" font-size="9">Décès</text>';
    return h('div.courbe-inv', { html: '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Cas et décès par semaine" style="font-family:Arial,sans-serif">' + g + '</svg>' });
  }

  const tab = (entetes, lignes, o) => h('table.imp-tab' + (o && o.cls ? '.' + o.cls : ''), h('thead', h('tr', entetes.map(t => h('th', t)))), h('tbody', lignes.length ? lignes.map(l => h('tr', l.map(c => h('td', c === null ? '' : String(c))))) : h('tr', h('td', { colspan: entetes.length, style: 'text-align:center;color:#666' }, 'Aucune donnée'))));
  const texte = t => t ? h('div.imp-texte', t) : h('div.imp-texte.vide', '…………………………………………………………………………………………………………………………');
  const titreSec = (num, t) => h('h2.inv-titre', h('span', num), h('span', t));
  const sousTitre = (t, rouge) => h('h3.inv-sous', h('span.puce-inv', '◆'), t, rouge ? [' ', h('span.rouge', rouge)] : null);
  const ligneDef = (lib, val) => h('p.inv-def', h('b', lib + ' : '), val || '');
  const ouiNon = (rep) => [rep === 'Oui' ? 'X' : '', rep === 'Non' ? 'X' : ''];

  function tableauOuiNon(liste, ev) { return h('table.imp-tab.ind', h('thead', h('tr', h('th', 'Indicateurs'), h('th.c', 'Oui'), h('th.c', 'Non'))), h('tbody', liste.map(i => { const r = ouiNon(ev[i[0]]); return h('tr', h('td', i[1]), h('td.c', r[0]), h('td.c', r[1])); }))); }
  function tableauDates(liste, ev) {
    return h('table.imp-tab.ind', h('thead', h('tr', h('th', 'Indicateurs'), h('th.c', 'Date 1'), h('th.c', 'Date 2'), h('th.c', 'Intervalle'))), h('tbody', liste.map(i => {
      const x = ev[i[0]] || {}, n = intervalle(x.d1, x.d2), hors = n !== null && i[2] !== null && n > i[2];
      return h('tr', h('td', i[1]), h('td.c', U.fmtDate(x.d1)), h('td.c', U.fmtDate(x.d2)), h('td.c' + (hors ? '.hors' : ''), jours(n)));
    })));
  }

  // Document complet. e = investigation (colonnes), d = données du canevas, fiches = cas rattachés
  function document_(e, d, fiches, user, photos) {
    const a = stats(fiches, d), v = valeurs(d, a), ev = d.eval || {}, C = InvTexte.contexte(e, d, fiches), T = k => InvTexte.effectif(k, C);
    const dep = (e.Departement || '').toUpperCase(), zs = (d.zoneSanitaire || '').toUpperCase();
    const maladie = e.Maladie || 'XXX', loc = e.Localite || e.Arrondissement || 'XXX', com = (e.Commune || 'XXX').toUpperCase();
    const dateRapport = d.dateRapport || U.today();
    const lieu = d.lieu || [e.Localite, e.Arrondissement, e.Commune, d.zoneSanitaire ? 'ZS ' + d.zoneSanitaire : '', e.Departement].filter(Boolean).join(', ');
    const periode = e.DateDebut || e.DateFin ? 'du ' + (U.fmtDate(e.DateDebut) || '…') + ' au ' + (U.fmtDate(e.DateFin) || '…') : '';
    const equipe = (d.equipe || []).filter(m => m.nom);
    const pctTab = (lib, lignes, tot) => tab([lib, 'Effectif', '%'], lignes.map(l => [l[0], l[1], pct(l[1], tot)]).concat([['Total', tot, tot ? '100 %' : '—']]));
    const nbCas = v.n;

    // Couverture
    const couverture = h('section.inv-page.inv-couv',
      h('div.couv-tete', h('img', { src: 'assets/icons/entete-ministere.png', alt: 'Ministère de la Santé — République du Bénin' }), h('div.couv-adr', h('p', h('b', 'Adresse :'), ' 01 BP 882 - COTONOU'), h('p', 'Tél. : +229 21 33 21 78 / 21 33 21 63'), h('p.lien', 'info@sante.gouv.bj'), h('p.lien', 'www.sante.gouv.bj'))),
      h('div.couv-dir', h('p', 'DIRECTION DÉPARTEMENTALE DE LA SANTÉ ' + (dep || 'XXXX')), h('p.tirets', '- - - - - - - - - - - - - - - - - - - - - - - -'), h('p', 'ZONE SANITAIRE ' + (zs || 'XXXX'))),
      h('div.couv-titre', h('p', 'RAPPORT D’INVESTIGATION DE ' + maladie.toUpperCase() + '   DANS LA LOCALITÉ DE ' + loc.toUpperCase()), h('p.rouge', 'COMMUNE DE ' + com)),
      h('p.couv-ref', 'CANEVAS_ANSSP_DSER_SSIM_V15.03.2022'),
      h('p.couv-date', nomMois(dateRapport)));

    // Corps
    const tempsTab = v.temps.length ? tab(['Période', 'Cas', 'Décès'], v.temps.map(t => [t.periode, t.cas, t.deces])) : null;
    const locs = v.localites;
    const index = d.casIndex || {}, idx = a.index || {};
    const petit = nbCas >= 1 && nbCas <= 3;
    const corps = h('section.inv-page.inv-corps',
      ligneDef('Titre/Description (notamment maladie/affection faisant l’objet de l’enquête)', d.description || (e.Titre || '')),
      ligneDef('Période', periode), ligneDef('Lieu (village, quartier, zone, département)', lieu),
      h('p.inv-def', h('b', 'Résumé exécutif : ')), texte(d.resume),
      h('p.inv-def', h('b', 'Équipe d’investigation : ')), equipe.length ? h('ul.inv-equipe', equipe.map(m => h('li', m.nom + (m.qualification ? ' — ' + m.qualification : '') + (m.structure ? ' (' + m.structure + ')' : '')))) : texte(''),
      titreSec('I.', 'INTRODUCTION'), texte(T('intro')),
      titreSec('II.', 'OBJECTIFS'), texte(T('objectifs')),
      titreSec('III.', 'MÉTHODES'), texte(T('methodes')),
      titreSec('IV.', 'RÉSULTATS'),
      sousTitre('Date et lieu du premier cas détecté (cas index)'),
      h('div.imp-texte', ligneDef('Date', U.fmtDate(index.date || idx.date)), ligneDef('Lieu', index.lieu || idx.lieu), index.description || idx.description ? ligneDef('Description', index.description || idx.description) : null),
      sousTitre('Distribution des cas dans le temps (cas et décès par semaine)'), courbe(v.temps), tempsTab,
      sousTitre('Distribution des taux d’attaque par localité'),
      tab(['Localité', 'Population', 'Cas', 'Taux d’attaque'], locs.map(l => [l.nom, num(l.population) === null ? '' : num(l.population).toLocaleString('fr-FR'), num(l.cas) || 0, pct(num(l.cas) || 0, num(l.population) || 0)]).concat(locs.length ? [['Total', locs.reduce((s, l) => s + (num(l.population) || 0), 0).toLocaleString('fr-FR'), locs.reduce((s, l) => s + (num(l.cas) || 0), 0), pct(locs.reduce((s, l) => s + (num(l.cas) || 0), 0), locs.reduce((s, l) => s + (num(l.population) || 0), 0))]] : [])),
      sousTitre('Distribution de la létalité par localité'),
      tab(['Localité', 'Cas', 'Décès', 'Létalité'], locs.map(l => [l.nom, num(l.cas) || 0, num(l.deces) || 0, pct(num(l.deces) || 0, num(l.cas) || 0)]).concat(locs.length ? [['Total', locs.reduce((s, l) => s + (num(l.cas) || 0), 0), locs.reduce((s, l) => s + (num(l.deces) || 0), 0), pct(locs.reduce((s, l) => s + (num(l.deces) || 0), 0), locs.reduce((s, l) => s + (num(l.cas) || 0), 0))]] : [])),
      sousTitre('Classification des cas'), pctTab('Classification', [['Suspects', v.classif.suspect], ['Probables', v.classif.probable], ['Confirmés', v.classif.confirme]], v.totClassif),
      sousTitre('Distribution des cas selon le statut vaccinal'), pctTab('Statut vaccinal', [['Vaccinés', v.vaccin.vaccine], ['Non vaccinés', v.vaccin.non], ['Statut inconnu', v.vaccin.inconnu]], v.vaccin.vaccine + v.vaccin.non + v.vaccin.inconnu),
      sousTitre('Distribution des cas selon le sexe'), pctTab('Sexe', [['Masculin', v.sexe.M], ['Féminin', v.sexe.F], ['Non précisé', v.sexe.inc]].filter(r => r[1] || r[0] !== 'Non précisé'), v.sexe.M + v.sexe.F + v.sexe.inc),
      sousTitre('Distribution des cas selon l’âge'), d.tranches
        ? tab(['Tranche d’âge', 'Cas', '%', 'Population (' + d.popNom + ')', 'Taux d’attaque pour 100 000'], agesDe(d).filter(x => x[0] !== 'inc' || v.age.inc).map(x => { const t = d.tranches.find(t => t.l === x[0]), p = t ? t.pop : 0; return [x[1], v.age[x[0]], pct(v.age[x[0]], Object.values(v.age).reduce((s, n) => s + n, 0)), p || '—', p ? String(Math.round(v.age[x[0]] * 1e6 / p) / 10).replace('.', ',') : '—']; }))
        : pctTab('Tranche d’âge', AGES.filter(x => x[0] !== 'inc' || v.age.inc).map(x => [x[1], v.age[x[0]]]), Object.keys(v.age).reduce((s, k) => s + v.age[k], 0)),
      sousTitre('Distribution des cas en fonction des signes'), tab(['Signe / symptôme', 'Cas', '% des cas'], v.signes.map(s => [s.signe, s.nb, pct(s.nb, nbCas)])),
      T('constats') ? h('div', sousTitre('Constats de l’investigation'), texte(T('constats'))) : null,
      petit || d.descriptionCas ? h('div', sousTitre('Description des cas', '(1 à 3 cas)'), texte(d.descriptionCas)) : null,
      d.resultatsCommentaire ? h('div', sousTitre('Commentaires sur les résultats'), texte(d.resultatsCommentaire)) : null,

      titreSec('V.', 'AUTO-ÉVALUATION DE LA PROMPTITUDE ET DE LA QUALITÉ DE LA PRÉPARATION, DE LA DÉTECTION, DE L’INVESTIGATION ET DE LA RIPOSTE À L’ÉPIDÉMIE'),
      sousTitre('Investigation de l’épidémie'), tableauOuiNon(IND.investigation_oui, ev), tableauDates(IND.investigation_dates, ev),
      sousTitre('Détection de l’épidémie', 'si applicable'), tableauDates(IND.detection, ev),
      sousTitre('Préparation à l’épidémie', 'si applicable'), tableauOuiNon(IND.preparation, ev),
      sousTitre('Riposte à l’épidémie', 'si applicable'), tableauDates(IND.riposte, ev),
      sousTitre('Évaluation et retour d’information', 'si applicable'), tableauDates(IND.retour_dates, ev), tableauOuiNon(IND.retour_oui, ev),

      titreSec('VI.', 'INTERPRÉTATIONS, DISCUSSIONS ET CONCLUSIONS'), texte(T('interpretation')),
      titreSec('VII.', 'ACTIONS DE SANTÉ PUBLIQUE'),
      T('mesures') ? h('div', sousTitre('Mesures prises'), texte(T('mesures'))) : null,
      sousTitre('Actions et recommandations'),
      (() => { const ac = InvTexte.actionsEffectives(C); return ac.length ? tab(['Action / recommandation', 'Responsable', 'Échéance'], ac.map(x => [x.action, x.responsable, x.delai])) : texte(''); })(),
      h('table.imp-tab.signatures-inv', h('thead', h('tr', ['Nom', 'Qualification', 'Signature'].map(t => h('th', t)))),
        h('tbody', Array.from({ length: Math.max(3, equipe.length) }, (_, i) => h('tr', h('td', (equipe[i] || {}).nom || ''), h('td', (equipe[i] || {}).qualification || ''), h('td', ''))))),
      h('p.inv-date', 'Date du rapport : ' + U.fmtDate(dateRapport)),
      h('p.inv-annexes', h('b', 'ANNEXES : Liste linéaire et photos de terrain')));

    // Annexes
    const liste = fiches.map((f, i) => [i + 1, f.NumEpid || f.ID, f.Patient || '', f.Sexe || '', f.AgeAns === '' || f.AgeAns === undefined ? '' : (Number(f.AgeAns) < 1 ? Math.round(Number(f.AgeAns) * 12) + ' m' : Math.floor(Number(f.AgeAns)) + ' a'), U.fmtDate(dateRef(f)), lieuFiche(f), f.FSNom || '', f.Statut + (f.Deces === 'Oui' ? ' / décédé' : '')]);
    const annexes = h('section.inv-page.inv-annexe', h('h2.inv-titre', h('span', 'ANNEXE 1'), h('span', 'Liste linéaire des cas')), tab(['N°', 'N° EPID / fiche', 'Patient', 'Sexe', 'Âge', 'Début', 'Localité', 'Formation sanitaire', 'Statut'], liste, { cls: 'liste-lin' }),
      photos && photos.length ? h('div', h('h2.inv-titre', h('span', 'ANNEXE 2'), h('span', 'Photos de terrain')), h('div.photos-imp', photos.map(p => h('figure', h('img', { src: p.src, alt: p.nom }), h('figcaption', p.nom))))) : null);
    return h('div.inv-doc', couverture, corps, annexes);
  }

  return { stats, valeurs, document_, intervalle, jours, IND, AGES, agesDe, num, nomMois };
})();
