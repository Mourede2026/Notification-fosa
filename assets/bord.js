/* Tableau de bord (promptitude / complétude), archives par semaine et courbes épidémiques. */
const Bord = (function () {
  'use strict';
  const { h } = U;
  const role = () => U.Session.get().user.Role;
  const optAnnees = (sel) => { const c = U.semaineEpi(U.today()).annee; return [c, c - 1, c - 2].map(a => h('option', { value: a, selected: a === sel }, String(a))); };
  const pct = (a, b) => b ? Math.round(100 * a / b) : null;
  const fmtPct = v => v === null ? '—' : v + ' %';

  // ------------------------------------------------------------ Tableau de bord
  async function tableauBord(zone) {
    const etat = { annee: U.semaineEpi(U.today()).annee, toute: false };
    const corps = h('div');
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r;
      try { r = await U.appel('tableauBord', { annee: etat.annee, depuis: etat.toute ? 1 : undefined }); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const t = r.total, prompt = pct(t.promptes, t.attendus), compl = pct(t.valides, t.attendus);
      const jauge = (lib, v, aide) => h('div.carte.jauge', h('div.valeur' + (v === null ? '' : v >= 80 ? '.ok' : v >= 50 ? '.moyen' : '.bas'), fmtPct(v)), h('b', lib), h('span.muet.petit', aide));
      const lib = { P: '✓', T: '◐', M: '✗', E: '·' }, titre = { P: 'Prompt', T: 'Validé en retard', M: 'Manquant', E: 'En cours' };
      corps.innerHTML = '';
      const lignes = r.lignes.map(l => h('tr', h('td', h('b', l.nom), l.detail ? h('div.muet.petit', l.detail) : null), l.cells.map(c => h('td.c', h('span.bp.' + c, { title: titre[c], 'aria-label': titre[c] }, lib[c])))));
      const ligneTotal = (nom, cle) => h('tr.total', h('td', h('b', nom)), r.resume.map(x => h('td.c', fmtPct(pct(x[cle], x.attendus)))));
      const tableau = !r.semaines.length ? h('div.carte.vide', 'Aucune semaine à afficher pour cette période.')
        : h('div.carte', h('div.defil', h('table.liste.bord', h('thead', h('tr', h('th', 'Entité'), r.semaines.map(sm => h('th.c', 'S' + sm)))), h('tbody', lignes, ligneTotal('Complétude', 'valides'), ligneTotal('Promptitude', 'promptes')))));
      const legende = h('div.legende', ['P', 'T', 'M', 'E'].map(c => h('span', h('span.bp.' + c, lib[c]), ' ' + titre[c])), h('span.muet', 'Le rapport est évalué chaque lundi suivant la semaine, avant 10 h (première validation retenue).'));
      corps.append(h('div.grille-jauges', jauge('Promptitude', prompt, t.promptes + ' sur ' + t.attendus + ' rapports validés avant le lundi 10 h'), jauge('Complétude', compl, t.valides + ' sur ' + t.attendus + ' rapports validés')), tableau, legende);
    }
    zone.append(h('div.titre-page', h('div', h('h1', 'Tableau de bord'), h('p', role() === 'ADMIN' ? 'Promptitude et complétude de la transmission des rapports par formation sanitaire.' : role() === 'FOCAL' ? 'Promptitude et complétude de votre centre et de ses services.' : 'Promptitude et complétude de votre service.')),
      h('div.barre', h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; charger(); } }, optAnnees(etat.annee)),
        h('select', { 'aria-label': 'Période', onchange: e => { etat.toute = e.target.value === 'an'; charger(); } }, h('option', { value: '12' }, '12 dernières semaines'), h('option', { value: 'an' }, 'Toute l’année')))), corps);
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
