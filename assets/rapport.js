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
  function marquer(el) {
    el.querySelectorAll('td').forEach(td => { const c = td.querySelector('input'); td.classList.toggle('val', Number(c ? c.value : td.textContent) >= 1); });
    return el;
  }
  function tableau(data, editable, onChange, filtre) {
    const el = tableauBrut(data, editable, onChange, filtre);
    el.addEventListener('input', () => marquer(el));
    return marquer(el);
  }
  function tableauBrut(data, editable, onChange, filtre) {
    const F = Object.assign({ mal: () => true, dec: () => true, fl: true, pal: true }, filtre || {});
    const GR = R.groupes.concat(['Total']);
    const thead = h('thead',
      h('tr', h('th.lib', { rowspan: 2 }, 'Maladies / événements'), CATS.map((c, i) => h('th' + (i ? '.sep' : ''), { colspan: 5 }, R.cats[c]))),
      h('tr', CATS.map((c, i) => GR.map((g, j) => h('th' + sep(j, i), g)))));
    const lignes = [];
    const band = t => h('tr.bande', h('th', { colspan: NC }, t));

    // 1. Maladies et événements
    (editable ? R.maladies : R.lignes(data)).filter(F.mal).forEach(m => {
      const auto = m.auto || !editable, cellTot = {};
      const tr = h('tr' + (m.auto && editable ? '.auto-ligne' : ''), h('th.lib', m.l || m.k));
      if (m.vide) { for (let i = 1; i < NC; i++) tr.appendChild(h('td.auto')); lignes.push(tr); return; }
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
    const decs = R.deces.filter(F.dec);
    if (decs.length) { lignes.push(band('Situation des décès')); simple(decs, data.dec); }
    if (F.fl) { lignes.push(band('Situation des flambées')); simple(R.flambees.map(x => ({ k: x.k, l: x.l })), data.fl); }

    // 3. Paludisme (Décès et Confirmés sous les mêmes colonnes que ci-dessus)
    if (F.pal) {
    lignes.push(h('tr.bande', h('th.lib', 'Paludisme'), h('th.sans', { colspan: 5 }), h('th.sep', { colspan: 5 }, 'Décès'), h('th.sep', { colspan: 5 }, 'Confirmés')));
    lignes.push(h('tr.sous', h('th.lib', ''), h('th.sans', { colspan: 5 }), R.groupes.concat(['Total']).map((g, j) => h('th' + (j === 0 ? '.sep' : ''), g)), R.groupes.concat(['Total']).map((g, j) => h('th' + (j === 0 ? '.sep' : ''), g))));
    R.palu.filter(p => !p.enceinte).forEach(p => {
      const tr = h('tr', h('th.lib', p.l), h('td.na', { colspan: 5 }));
      ['D', 'C'].forEach((c, i) => {
        if (p.cols.indexOf(c) === -1) { tr.appendChild(h('td.na' + (i ? '.sep' : '.sep'), { colspan: 5 })); return; }
        const tab = data.pal[p.k][c]; let tot;
        for (let j = 0; j < 4; j++) {
          tr.appendChild(!editable ? h('td.auto' + (j === 0 ? '.sep' : ''), String(tab[j] || 0)) : h('td.cel' + (j === 0 ? '.sep' : ''), champNb(tab[j], p.l + ' — ' + (c === 'D' ? 'Décès' : 'Cas') + ' ' + R.groupes[j], v => { tab[j] = v; tot.textContent = String(U.sommeTab(tab)); onChange && onChange(); })));
        }
        tot = h('td.tot', String(U.sommeTab(tab))); tr.appendChild(tot);
      });
      lignes.push(tr);
    });
    R.palu.filter(p => p.enceinte).forEach(p => {
      const s = data.pal[p.k];
      lignes.push(h('tr', h('th.lib', p.l), h('td.na', { colspan: 5 }),
        ['D', 'C'].map(c => !editable ? h('td.auto.sep.simple', { colspan: 5 }, String(s[c] || 0)) : h('td.cel.sep.simple', { colspan: 5 }, champNb(s[c], p.l + (c === 'D' ? ' — Décès' : ' — Cas'), v => { s[c] = v; onChange && onChange(); })))));
    });
    }
    return h('div.defil.bloc-rapport', h('table.rapport.bloc', thead, h('tbody', lignes)));
  }

  // ---------------------------------------------------------------- Entête et pied (document imprimé)
  function entete(meta) {
    const fs = meta.fs || {}, b = U.bornes(meta.annee, meta.semaine);
    return h('div.entete-rapport',
      h('div.ministere', h('b', 'MINISTÈRE DE LA SANTÉ'), h('span', 'RÉPUBLIQUE DU BÉNIN')),
      h('h2.titre-rapport', 'RAPPORT HEBDOMADAIRE DE SURVEILLANCE ÉPIDÉMIOLOGIQUE'),
      h('p.ligne-id', h('b', 'Formation sanitaire : '), fs.Nom || '', meta.service ? '   ' : null, meta.service ? h('b', 'Service : ') : null, meta.service ? meta.service.Nom : null, '   ', h('b', 'Commune : '), fs.Commune || '', '   ', h('b', 'Zone sanitaire : '), fs.ZoneSanitaire || '', '   ', h('b', 'Département : '), fs.Departement || ''),
      h('p.ligne-id', h('b', 'Semaine épidémiologique : '), 'S' + meta.semaine + ' / ' + meta.annee, '   ', h('b', 'Du '), U.fmtDate(b.debut), h('b', ' au '), U.fmtDate(b.fin)));
  }

  function pied(meta) {
    const s = meta.soumis, v = s && s.validateur, fs = meta.fs || {}, valide = s && s.statut === 'Validé';
    const nom = v ? ((v.Prenom || '') + ' ' + (v.Nom || '')).trim() : '';
    return h('div.pied-rapport',
      valide ? null : h('p.brouillon', 'BROUILLON — rapport non validé'),
      h('div.signatures', h('div', h('p', h('b', 'Nom et signature du rapporteur')), U.visa(v && v.Signature, valide && v && v.Cachet !== undefined ? v.Cachet : fs.Cachet, nom), h('p', (v && v.Qualification) || ''))));
  }

  // Document complet en lecture seule (écran de lecture / impression)
  function documentComplet(data, meta) { return h('div.feuille-rapport', entete(meta), tableau(data, false), pied(meta)); }

  // Impression : le canevas officiel 12_BJ reproduit à l'identique (voir canevas.js), une page A4 portrait, couleurs comprises.
  function imprimer(data, meta) {
    let zone = document.getElementById('zone-impression');
    if (zone) zone.remove();
    const page = h('div.page-impression.format-canevas', Canevas.page(data, meta));
    zone = h('div', { id: 'zone-impression' }, page);
    zone.style.cssText = 'display:block;position:absolute;left:-99999px;top:0;visibility:hidden';
    document.body.appendChild(zone);
    Canevas.ajuster(page);
    if (document.fonts) document.fonts.ready.then(() => Canevas.ajuster(page));
    zone.style.cssText = '';
    document.body.classList.add('impr');
    const l = meta.fs || {};
    U.imprimerSous(U.nomPdf('Rapport hebdomadaire', { annee: meta.annee, semaine: meta.semaine, semaineFin: meta.semaineFin,
      structure: l.Nom || (l.ZoneSanitaire && l.ZoneSanitaire !== 'Toutes' ? 'Zone sanitaire ' + l.ZoneSanitaire : l.Departement), service: meta.service ? meta.service.Libelle || meta.service.Nom : '' }), 150);
  }

  // Vue sans entête (synthèse) : le même bloc
  function vue(data, editable, onChange) { return { el: tableau(data, editable, onChange) }; }

  // Synthèse sur téléphone : une carte par maladie ayant des cas, sans défilement de côté
  function resume(data) {
    const GR = ['< 5 M', '< 5 F', '≥ 5 M', '≥ 5 F', 'Total'];
    const grille = lignes => h('table.syn-grille', h('thead', h('tr', h('th', ''), GR.map(g => h('th', g)))),
      h('tbody', lignes.map(([lib, v]) => h('tr', h('th', lib), v.concat(U.sommeTab(v)).map(n => h('td' + (n ? '.val' : ''), String(n || 0)))))));
    const carte = (titre, contenu) => h('div.carte.syn-carte', h('h3', titre), contenu);
    const paires = l => l.map(([lib, n]) => h('div.syn-ligne', h('span', lib), h('b', String(n || 0))));
    const liste = (titre, l) => l.length ? carte(titre, paires(l)) : null;
    const maladies = R.maladies.filter(m => CATS.some(c => U.sommeTab(data.mal[m.k][c])))
      .map(m => carte(m.k, grille(CATS.map(c => [R.cats[c], data.mal[m.k][c]]))));
    const palu = R.palu.map(p => {
      const s = data.pal[p.k];
      if (p.enceinte) return s.C || s.D ? carte(p.l, paires([['Cas', s.C], ['Décès', s.D]])) : null;
      return p.cols.some(c => U.sommeTab(s[c])) ? carte(p.l, grille(p.cols.map(c => [c === 'D' ? 'Décès' : 'Cas', s[c]]))) : null;
    });
    const tout = maladies.concat(palu, liste('Situation des décès', R.deces.filter(x => data.dec[x.k]).map(x => [x.l, data.dec[x.k]])),
      liste('Situation des flambées', R.flambees.filter(x => data.fl[x.k]).map(x => [x.l, data.fl[x.k]]))).filter(Boolean);
    return h('div.syn-tel', tout.length ? tout : h('p.muet', 'Aucun cas ni événement sur la période.'));
  }

  // Normalise les données reçues du serveur (cases manquantes → 0)
  function normaliser(d) {
    const v = R.tousVides(); d = d || {};
    Object.keys(v.mal).forEach(k => { CATS.forEach(c => { const s = d.mal && d.mal[k] && d.mal[k][c]; if (s) v.mal[k][c] = [0, 1, 2, 3].map(i => entier(s[i])); }); });
    Object.keys(v.dec).forEach(k => { if (d.dec) v.dec[k] = entier(d.dec[k]); });
    Object.keys(v.fl).forEach(k => { if (d.fl) v.fl[k] = entier(d.fl[k]); });
    R.palu.forEach(p => { const s = d.pal && d.pal[p.k]; if (!s) return; if (p.enceinte) v.pal[p.k] = { C: entier(s.C), D: entier(s.D) }; else p.cols.forEach(c => { if (s[c]) v.pal[p.k][c] = [0, 1, 2, 3].map(i => entier(s[c][i])); }); });
    return v;
  }

  // ---------------------------------------------------------------- Écran du rapport (calculé, à valider)
  async function ecran(zone, opt) {
    const { annee, semaine, fsId, serviceId, services, onSemaine, onService } = opt;
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement du rapport…'));
    let rep;
    try { rep = await U.appel('reportPrefill', { annee, semaine, fsId, serviceId }); } catch (e) { zone.innerHTML = ''; zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const data = normaliser(rep.data);
    const meta = { annee, semaine, fs: rep.fs, service: rep.service, soumis: rep.soumis };
    const valide = rep.soumis && rep.soumis.statut === 'Validé';
    const boutons = [];

    async function envoyer(statut) {
      if (statut === 'Validé' && !await U.confirmer('Valider le rapport ' + (rep.service ? 'du service ' + rep.service.Nom : 'du centre') + ' pour la semaine ' + semaine + ' ? La date et l’heure de validation seront enregistrées avec votre nom, votre signature et le cachet du centre. Vous pourrez le modifier ensuite.', 'Valider')) return;
      boutons.forEach(b => { b.disabled = true; });
      try {
        await U.appel('saveReport', { annee, semaine, fsId, serviceId, statut });
        U.toast(statut === 'Validé' ? 'Rapport de la semaine ' + semaine + ' validé.' : 'Brouillon enregistré.');
        ecran(zone, opt);
      } catch (e) { U.toast(e.message, true); boutons.forEach(b => { b.disabled = false; }); }
    }
    const btnBrouillon = !rep.peutValider || valide ? null : h('button.btn.sec', { onclick: () => envoyer('Brouillon') }, 'Enregistrer en brouillon');
    const btnValider = !rep.peutValider ? null : h('button.btn', { onclick: () => envoyer('Validé') }, valide ? 'Revalider (mettre à jour)' : 'Valider le rapport');
    const btnImprimer = h('button.btn.sec', { onclick: () => imprimer(data, meta) }, 'Imprimer / PDF');
    [btnBrouillon, btnValider].forEach(b => b && boutons.push(b));
    window.onbeforeunload = null;

    zone.innerHTML = '';
    const b = U.bornes(annee, semaine);
    const etat = !rep.soumis ? h('span.badge.ocre', 'Pas encore validé') : valide ? h('span.badge.vert', 'Validé le ' + dateHeure(rep.soumis.dateValidation)) : h('span.badge.ocre', 'Brouillon');
    const choixService = services && services.length && onService ? h('select', { 'aria-label': 'Service', onchange: e => onService(e.target.value) },
      U.Session.get().user.Role === 'ACTEUR' ? null : h('option', { value: '' }, 'Rapport du centre (tous les services)'), services.map(x => h('option', { value: x.ID, selected: x.ID === serviceId }, (x.ParentId ? '↳ Division : ' : 'Service : ') + x.Nom))) : null;
    zone.appendChild(h('div.semaine' + (valide ? '.ok' : ''),
      h('div.num', 'S' + semaine, h('small', String(annee))),
      h('div', h('div', U.dateLongue(b.debut) + ' → ' + U.dateLongue(b.fin)), h('div.muet.petit', rep.fs.Nom + ' · ' + rep.fs.Commune + (rep.service ? ' · Service ' + rep.service.Nom : ' · tous services'))),
      h('div.etat', etat, h('span.badge' + (rep.nbFiches ? '.bleu' : ''), rep.nbFiches + (rep.nbFiches > 1 ? ' cas notifiés' : ' cas notifié'))),
      onSemaine ? h('div.barre', choixService, h('button.btn.sec.petit', { onclick: () => onSemaine(U.semainePrec(annee, semaine)) }, '‹ Semaine précédente'), h('button.btn.sec.petit', { onclick: () => onSemaine(U.semaineSuiv(annee, semaine)) }, 'Semaine suivante ›')) : null));
    const brouillons = (rep.agregats || []).filter(x => x.Statut !== 'Validé');
    if (brouillons.length) zone.appendChild(h('div.alerte', brouillons.length + ' donnée(s) agrégée(s) en brouillon ne sont pas encore comptées dans ce rapport (' + brouillons.map(x => (x.Type === 'palu' ? 'paludisme' : x.Type === 'flambees' ? 'flambées' : 'autres maladies') + (x.ServiceNom ? ' — ' + x.ServiceNom : '')).join(', ') + ') : validez-les dans « Notifier un cas ».'));
    const divs = rep.divisions || [], attendues = divs.filter(d => !d.valide).map(d => d.nom);
    if (divs.length) zone.appendChild(h('div.alerte', 'Compilation automatique des divisions, sans validation du chef de service. ' + (attendues.length ? 'En attente de : ' + attendues.join(', ') + '.' : 'Toutes les divisions ont validé.')));
    else if (!rep.peutValider && ['COMMUNE', 'DEPARTEMENT'].indexOf(U.Session.get().user.Portee) !== -1) zone.appendChild(h('div.alerte', 'Rapport pour exploitation : vous pouvez le consulter et l\u2019imprimer, il n\u2019est pas à soumettre.'));
    else if (!rep.peutValider) zone.appendChild(h('div.alerte', 'Ce rapport est validé par son responsable ou par le point focal. Vous pouvez le consulter et l’imprimer.'));
    zone.appendChild(h('div.legende', h('span', 'Rapport calculé à partir des fiches notifiées et des données agrégées validées.')));
    zone.appendChild(h('div.feuille-rapport', entete(meta), tableau(data, false), pied(meta)));
    zone.appendChild(h('div.pied-form', btnImprimer, btnBrouillon, btnValider));
  }

  // ---------------------------------------------------------------- Saisie des données agrégées (même canevas que le rapport)
  const FILTRES = {
    palu: { mal: () => false, dec: () => false, fl: false, pal: true },
    autres: { mal: m => !m.auto, dec: x => !x.auto, fl: false, pal: false },
    flambees: { mal: () => false, dec: () => false, fl: true, pal: false }
  };
  const TITRES = { palu: 'Paludisme', autres: 'Autres maladies à notification agrégée (asthme, HTA, near miss)', flambees: 'Situation des flambées' };

  // Les champs du tableau, présentés en formulaire : une rubrique repliable par maladie ou événement
  function formulaire(table) {
    const groupes = new Map();
    table.querySelectorAll('input').forEach(c => {
      const th = c.closest('tr').querySelector('th.lib'), tout = c.getAttribute('aria-label') || '', nom = (th && th.textContent.trim()) || tout.split(' — ')[0];
      if (!groupes.has(nom)) groupes.set(nom, []);
      groupes.get(nom).push([tout.replace(nom, '').replace(/^[\s—]+/, '') || 'Nombre', c]);
    });
    return h('div', Array.from(groupes, ([nom, champs]) => {
      const badge = h('span.badge'), maj = () => { const n = champs.filter(x => Number(x[1].value) > 0).length; badge.textContent = n ? n + ' saisie(s)' : ''; };
      const bloc = h('details.carte', { oninput: maj }, h('summary', { style: 'cursor:pointer;font-weight:600;padding:6px 0' }, nom + ' ', badge),
        h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px' }, champs.map(([lib, c]) => h('label.petit', lib, h('span', { style: 'display:block' }, c)))));
      maj(); return bloc;
    }));
  }

  async function agregat(zone, opt) {
    const { annee, semaine, type, serviceId, fsId, onSemaine } = opt;
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement…'));
    let rep;
    const demande = { annee, semaine, type, serviceId, fsId };
    let vierge = false;
    try { rep = await U.appel('getAgregat', demande); }
    catch (e) {
      if (!e.reseau && !e.session) { zone.innerHTML = ''; zone.appendChild(h('div.alerte.rouge', e.message)); return; }
      const s = U.Session.get();   // sans réseau : tableau vierge
      vierge = true;
      rep = { data: {}, statut: '', fs: s.fs || { Nom: '' }, service: s.user.ServiceId ? { Nom: s.user.ServiceNom || '' } : null };
    }
    const attente = U.enAttente('saveAgregat', demande);   // saisie pas encore envoyée : c'est elle qu'on affiche
    if (attente) { rep = Object.assign({}, rep, { data: attente.data, statut: attente.statut }); vierge = false; }
    const data = normaliser(rep.data);
    let modifie = false;
    const valide = rep.statut === 'Validé';
    const boutons = [];
    async function envoyer(statut, zero) {
      if (zero && !await U.confirmer('Enregistrer et valider « aucun cas » (tout à zéro) pour la semaine ' + semaine + ' ?', 'Rien à signaler')) return;
      if (zero) {
        R.maladies.filter(m => !m.auto).forEach(m => { data.mal[m.k] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] }; });
        data.dec.nearMiss = 0; Object.keys(data.fl).forEach(k => { data.fl[k] = 0; });
        R.palu.forEach(p => { data.pal[p.k] = p.enceinte ? { C: 0, D: 0 } : p.cols.reduce((o, c) => { o[c] = [0, 0, 0, 0]; return o; }, {}); });
      }
      boutons.forEach(b => { b.disabled = true; });
      try {
        await U.appel('saveAgregat', { annee, semaine, type, serviceId, fsId, statut, data });
        U.toast(statut === 'Validé' ? 'Données validées : elles entrent dans le rapport hebdomadaire.' : 'Brouillon enregistré.');
        modifie = false; agregat(zone, opt);
      } catch (e) { U.toast(e.message, true); boutons.forEach(b => { b.disabled = false; }); }
    }
    const bZero = h('button.btn.sec', { onclick: () => envoyer('Validé', true) }, 'Rien à signaler');
    const bBr = h('button.btn.sec', { onclick: () => envoyer('Brouillon') }, 'Enregistrer en brouillon');
    const bVal = h('button.btn', { onclick: () => envoyer('Validé') }, valide ? 'Revalider (mettre à jour)' : 'Valider les données');
    [bZero, bBr, bVal].forEach(b => boutons.push(b));
    window.onbeforeunload = () => modifie ? 'Les données ne sont pas enregistrées.' : undefined;
    const b = U.bornes(annee, semaine);
    zone.innerHTML = '';
    zone.append(
      h('div.semaine' + (valide ? '.ok' : ''), h('div.num', 'S' + semaine, h('small', String(annee))),
        h('div', h('div', U.dateLongue(b.debut) + ' → ' + U.dateLongue(b.fin)), h('div.muet.petit', rep.fs.Nom + (rep.service ? ' · Service ' + rep.service.Nom : ''))),
        h('div.etat', !rep.statut ? h('span.badge.ocre', 'Pas encore saisi') : valide ? h('span.badge.vert', 'Validé le ' + dateHeure(rep.dateValidation)) : h('span.badge.ocre', 'Brouillon')),
        h('div.barre', h('button.btn.sec.petit', { onclick: () => onSemaine(U.semainePrec(annee, semaine)) }, '‹ Semaine précédente'), h('button.btn.sec.petit', { onclick: () => onSemaine(U.semaineSuiv(annee, semaine)) }, 'Semaine suivante ›'))),
      vierge ? h('div.alerte.rouge', 'Cette semaine n’a pas pu être chargée. Si des chiffres ont déjà été envoyés depuis un autre appareil, votre saisie les remplacera.') : '',
      h('div.alerte', 'Ces données n’entrent dans le rapport hebdomadaire du service et du centre qu’une fois validées. Les cases vides comptent pour zéro.'),
      h('div.feuille-rapport', h('h2.titre-rapport', { style: 'text-align:left' }, TITRES[type]), formulaire(tableau(data, true, () => { modifie = true; }, FILTRES[type]))),
      h('div.pied-form', bZero, bBr, bVal));
  }

  return { ecran, agregat, vue, resume, normaliser, imprimer, dateHeure };
})();
