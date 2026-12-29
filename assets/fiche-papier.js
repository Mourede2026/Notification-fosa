/* Fiches papier : chaque fiche officielle (PDF du Ministère) sert de fond de page, et les données saisies sont posées dessus
   « au stylo bleu » (écriture manuscrite, croix tracées à la main). Rendu à l'écran et à l'impression identique au papier rempli à la main.
   Positions des champs : assets/layouts.js (FP_LAYOUTS), mesurées sur les PDF officiels (unité : point PDF, origine en haut à gauche). */
const FichePapier = (function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', ENCRE = '#1b3a9c', DIR = 'assets/fiches/', TAILLE = 13;   // une seule taille pour tout ce qui est rempli
  const L = () => (typeof window !== 'undefined' ? window : globalThis).FP_LAYOUTS || {};
  const FICHES = { maladie: 'f01', autres_deces: 'f02', deces_maternel: 'f03', deces_neonatal: 'f04', fhv: 'f05', tetanos_neonatal: 'f06', mpox: 'f07', rage: 'f08', pfa: 'f09', pfa_contact: 'f10', mapi: 'f11' };
  const dispo = id => !!(FICHES[id] && L()[FICHES[id]]);

  // ---- valeurs
  const dateIso = v => /^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : '';
  const pad = n => String(n).padStart(2, '0');
  function semaineIso(iso) {
    return U.semaineEpi(iso);
  }
  function special(k, d, c) {
    const fs = c.fs || {}, u = c.user || {}, info = c.info || {};
    const dn = dateIso(d.dateNotification) || dateIso(info.DateNotification) || (c.aujourdhui || '');
    const se = dn ? semaineIso(dn) : null;
    switch (k) {
      case '@fs.Nom': return fs.Nom; case '@fs.Departement': return fs.Departement; case '@fs.Commune': return fs.Commune; case '@fs.ZoneSanitaire': return fs.ZoneSigle || fs.ZoneSanitaire;
      case '@fs.Type': return fs.Type; case '@fs.Secteur': return fs.Secteur;
      case '@user.nom': return ((u.Prenom || '') + ' ' + (u.Nom || '')).trim(); case '@user.tel': return u.Telephone; case '@user.qualif': return u.Qualification;
      case '@annee': return info.Annee || (se && se.annee) || ''; case '@semaine': return info.Semaine || (se && se.semaine) || '';
      case '@epid': return info.NumEpid || d.numEpid || '';
      case '@epidPfa': return info.NumEpid || d.numEpid || '';
      case '@enqStructure': return d.enqStructure || fs.Nom;
      case '@recu': return dateIso(info.DateReception) || '';
      case '@tdrPalu.fait': return d.tdrPalu ? 'Oui' : ''; case '@gePalu.fait': return d.gePalu ? 'Oui' : '';
      case '@gps': return (d.gpsLon || d.gpsLat) ? (d.gpsLon || '') + ' ; ' + (d.gpsLat || '') : '';
      case '@rage.autres': return (d.symptomes || []).indexOf('Autres') !== -1 ? (d.symptomesAutres || '') : '';
      case '@age2': return (d.ageAns !== undefined && d.ageAns !== '' || d.ageMois !== undefined && d.ageMois !== '') ? (d.ageAns || '') + '/' + (d.ageMois || '') : '';
      case '@dateEpid': return dateIso(info.DateEpid);
      case '@saisie': return info.NumEpid ? 'Oui' : 'Non';
      case '@maladie.autre': { const m = d.maladie; if (!m) return ''; if (m === 'Autre') return d.maladieAutre || ''; return ['COVID-19', 'Varicelle', 'Diphtérie', 'Gale', 'Bilharziose urinaire'].indexOf(m) !== -1 ? m : ''; }
      case '@lab.texte': return [d.labTest, d.labAutres].filter(x => x).join(' — ');
    }
    if (k.startsWith('@age.')) { // âge calculé : @age.ans / @age.mois
      const a = d.ageAns, m = d.ageMois; if (k === '@age.ans') return (a !== undefined && a !== '') ? a : ''; return (m !== undefined && m !== '') ? m : '';
    }
    return undefined;
  }
  const val = (k, d, c) => {
    if (k[0] === '@' && !/^@(milieuAutre|marqueAutre|enterrement|graviteAutre)$/.test(k)) return special(k, d, c);
    if (k.indexOf('|') !== -1) { let x = d; for (const s of k.split('|')) { if (x === undefined || x === null) return undefined; x = x[s]; } return x; }
    if (k === 'dateNaissance' && d.dateEstimee) return '';
    if (k === 'zoneSanitaire' && d[k] && typeof FicheSchemas === 'object') return FicheSchemas.sigleZone(d[k]);
    // « Aucune » prise en charge n'a pas de case : écrite sur la ligne « à préciser »
    if (k === 'priseEnChargeAutre' && [].concat(d.priseEnCharge || []).indexOf('Aucune') !== -1) return 'Aucun';
    if (id05(d)) { // « Autre » : on écrit la précision à la place
      if (k === 'renseigneLien' && d[k] === 'Autre') return d.renseigneLienAutre;
      if (k === 'voyageLieu') return d[k] === 'Autre lieu (hors Bénin)' ? d.voyageLieuAutre : d[k];
      if (k === 'typeFhv' && d[k] === 'Autre FHV') return d.typeFhvAutre;
      if (k === 'vaccFhvTypes' && Array.isArray(d[k])) return d[k].map(x => x.replace('Fièvre de la vallée du ', '').replace('Fièvre de ', ''));
      if (k === '@milieuAutre') return d.milieu === 'Autres' ? d.milieuAutre : '';
      if (k === '@marqueAutre') return d.marqueTdr === 'Autre' ? d.marqueTdrAutre : '';
      if (k === '@enterrement') return d.enterrement === 'Non' ? 'pas encore enterré' : d.lieuEnterrement;
      if (k === '@graviteAutre') return (d.gravite || []).indexOf('Autres atteintes organiques') !== -1 ? d.graviteAutre : (d.graviteNon || []).indexOf('Autres atteintes organiques') !== -1 ? 'Non' : '';
    }
    return d[k];
  };
  const id05 = d => d.typeFhv !== undefined || d.symptomes !== undefined;
  const vide = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
  const fmtTexte = (v, fmt) => {
    if (Array.isArray(v)) return v.join(', ');
    if (fmt === 'jmy') { const i = dateIso(v); return i ? i.slice(8, 10) + ' ' + i.slice(5, 7) + ' ' + i.slice(2, 4) : ''; }
    if (fmt === 'dash') return String(v).replace(/-/g, '/');
    if (fmt === 'cim') return (typeof window !== 'undefined' && window.CIM ? window.CIM.code(v) : String(v).split(' ')[0]);
    if (fmt === 'w1') return String(v).trim().split(/\s+/)[0];
    if (fmt === 'rest') return String(v).trim().split(/\s+/).slice(1).join(' ');
    if (fmt === 'date') { const i = dateIso(v); return i ? i.slice(8, 10) + '/' + i.slice(5, 7) + '/' + i.slice(0, 4) : ''; }
    return String(v);
  };
  // petit générateur pseudo-aléatoire stable (même fiche = même écriture)
  function alea(graine) { let h = 2166136261; for (let i = 0; i < graine.length; i++) { h ^= graine.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }

  // Ce que chaque fiche demande à l'emplacement du visa : 's' signature seule, 'sc' signature et cachet, absent = rien.
  // Jamais de nom sous le visa : les fiches ont leurs propres lignes « Nom et prénom ».
  const VISA = { f01: 'sc', f02: 'sc', f03: 'sc', f04: 'sc', f05: 's', f06: 'sc', f07: 'sc', f08: 'sc', f10: 'sc', f11: 'sc' };
  // Le laboratoire fait foi pour l'aspect du LCR ; les résultats partent le jour où il remplit la fiche
  function avecLabo(d) {
    const l = d && d.labo; if (!l) return d || {};
    const x = Object.assign({}, d), lcr = l.lcr || {};
    if (lcr.aspect) { x.aspectLcr = lcr.aspect; x.aspectLcrAutre = lcr.aspectAutre || ''; }
    if (l.le) ['labReceptionZS', 'labResultatsZS', 'labEnvoiClinicien'].forEach(k => { x[k] = String(l.le).slice(0, 10); });
    return x;
  }
  // La signature se pose sur la ligne « Signature », juste après le libellé : [début, milieu de la ligne] en points.
  // Les fiches sans libellé « Signature » gardent leur emplacement.
  const LIGNE_SIG = { f01: [467, 492], f02: [229, 804], f03: [308, 801], f04: [237, 746], f05: [371, 357, 36], f07: [426, 172], f08: [389, 576, 52], f10: [173, 661], f11: [228, 750] };
  const EXPOSANT = { dx: 36, dy: -2.5 };   // place du type d'hépatite par rapport à la case
  // ---- MAPI : valeurs propres au canevas (numéros des produits, RAS, numéro EPID sans code)
  const MAPI_VOIE = { 'Intramusculaire (IM)': 'IM', 'Intraveineuse (IV)': 'IV', 'Perfusion intraveineuse': 'Perf. IV', 'Sous-cutanée (SC)': 'SC', 'Intradermique (ID)': 'ID' };
  const MAPI_MOTIF = { 'Prévention (vaccination)': 'Vaccination', 'Prévention (chimioprophylaxie)': 'Prévention', 'Traitement d\u2019une maladie': 'Traitement', 'Soulagement de symptômes': 'Symptômes', 'Supplémentation / nutrition': 'Supplément' };
  const dateCourte = v => { const i = dateIso(v); return i ? i.slice(8, 10) + '/' + i.slice(5, 7) + '/' + i.slice(2, 4) : String(v || ''); };
  function preparerMapi(d, c) {
    const x = Object.assign({}, d), l = (d.produits || []).filter(p => p && Object.keys(p).length);
    const nums = test => l.map((p, i) => test(p) ? i + 1 : 0).filter(n => n).join(',');
    // Anciennes fiches : la réponse valait pour toute la fiche (case cochée d'une croix)
    const ancien = (liste, v) => [].concat(liste || []).indexOf(v) !== -1 ? 'X' : '';
    ['Automédication', 'Pharmacodépendance', 'Erreur thérapeutique', 'Prescription médicale'].forEach(v => { x['m_cond_' + v] = nums(p => p.condition === v) || ancien(d.contexte, v); });
    ['Pharmacie', 'Formation sanitaire', 'Rue', 'Autres'].forEach(v => { x['m_acq_' + v] = nums(p => p.acquisition === v) || ancien(d.lieuAcquisition, v); });
    ['Racine', 'Écorce', 'Feuille', 'Fleur'].forEach(v => { x['m_part_' + v] = nums(p => (p.parties || []).indexOf(v) !== -1) || ancien(d.partiePlante, v); });
    x.m_acqAutre = l.filter(p => p.acquisition === 'Autres').map(p => p.acquisitionAutre).filter(v => v).join(', ') || d.lieuAcquisitionAutre || '';
    const site = p => p.siteInjection === 'Autre' ? p.siteAutre : FicheSchemas.sigleSite(p.siteInjection);
    const parProduit = l.map(p => ({ lieuVaccination: p.lieuVaccination, siteInjection: site(p) }));
    const vaccins = k => { const v = parProduit.map((p, i) => p[k] ? [i + 1, p[k]] : null).filter(y => y); return v.length === 1 ? v[0][1] : v.map(y => y[0] + ' : ' + y[1]).join(' ; '); };
    x.m_lieuVacc = vaccins('lieuVaccination') || d.lieuVaccination || '';
    x.m_site = vaccins('siteInjection') || d.siteInjection || '';
    x.produits = l.map(p => Object.assign({}, p, {
      achat: p.achat || (p.acquisition === 'Autres' ? p.acquisitionAutre : p.acquisition === 'Formation sanitaire' ? 'FS' : p.acquisition) || '',
      peremption: [p.peremption ? dateCourte(p.peremption) : '', p.stade ? 'st.' + p.stade : ''].filter(v => v).join(' '),
      voie: p.voie === 'Autre' ? p.voieAutre : MAPI_VOIE[p.voie] || p.voie || '',
      indication: p.motif || MAPI_MOTIF[p.indication] || p.indication || '' }));
    const ras = (liste, precision) => [].concat(d[liste] || []).indexOf('Aucun') !== -1 ? 'RAS' : [].concat(d[liste] || []).indexOf('Autres') !== -1 ? d[precision] || '' : '';
    x.antecedentsAutre = ras('antecedents', 'antecedentsAutre'); x.evenementAutre = ras('evenements', 'evenementAutre');
    x.trimestre = [d.trimestre, [].concat(d.produitPrisPar || []).indexOf('Autre') !== -1 ? 'Autre : ' + (d.produitPrisAutre || '') : ''].filter(v => v).join(' ; ');
    ['delaiMois', 'delaiJours', 'delaiHeures', 'delaiMinutes'].forEach(k => { if (x[k] !== undefined && x[k] !== '') x[k] = pad(x[k]); });
    // N° EPID : numéro du point focal ; sinon département, commune et année déjà écrits
    const info = c.info || {}, fs = c.fs || {};
    const abr = s => String(s || '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    const an = String(info.Annee || (dateIso(d.dateNotification) || c.aujourdhui || '').slice(0, 4)).slice(-2);
    x.m_epid = c.vierge ? '' : info.NumEpid || ['BEN', d.epidDdd || abr(fs.Departement), d.epidCcc || abr(fs.Commune), d.epidAa || an, d.epidNnnn || ''].join('/');
    return x;
  }
  // Produits au-delà de la 5e ligne : page annexe au même format
  const MAPI_COLS = [['', 'N°', 18], ['nom', 'Nom du produit', 92], ['fabricant', 'Fabricant', 48], ['achat', 'Lieu d’achat', 48], ['lot', 'N° de lot', 36], ['peremption', 'Péremption', 42], ['voie', 'Voie', 34], ['posologie', 'Posologie', 42], ['indication', 'Indication', 54], ['debut', 'Début', 40], ['fin', 'Fin', 40], ['quantite', 'Quantité', 38]];
  function annexeMapi(d, lay, out) {
    const reste = (d.produits || []).slice(5), pages = lay.pages.slice(), PAR = 34;
    for (let n = 0; n * PAR < reste.length; n++) {
      const p = pages.length, lot = reste.slice(n * PAR, (n + 1) * PAR), haut = 70, pas = 20, X0 = 31;
      pages.push({ w: 595.2, h: 841.68 });
      const imp = (x, y, txt, taille) => out.push({ p, a: 'imp', x, y, txt, s: taille });
      const trait = (x1, y1, x2, y2) => out.push({ p, a: 'trait', segs: [[x1, y1, x2, y2]] });
      imp(X0, 45, 'PRODUITS SUSPECTS (suite) — ' + [d.nom, d.prenoms].filter(v => v).join(' '), 11);
      let x = X0; const bas = haut + pas * (lot.length + 1);
      MAPI_COLS.forEach(col => { trait(x, haut, x, bas); imp(x + 2, haut + 13, col[1], 6.5); x += col[2]; });
      trait(x, haut, x, bas);
      for (let i = 0; i <= lot.length + 1; i++) trait(X0, haut + pas * i, x, haut + pas * i);
      lot.forEach((prod, i) => {
        let cx = X0; const y = haut + pas * (i + 1) + 14;
        MAPI_COLS.forEach(col => {
          const v = col[0] ? (col[0] === 'debut' || col[0] === 'fin' ? dateCourte(prod[col[0]]) : prod[col[0]] || '') : 6 + n * PAR + i;
          if (v !== '') out.push({ p, a: 'text', x: cx + 2, y, w: col[2] - 4, s: 10, txt: String(v), rot: 0, ancre: 'start' });
          cx += col[2];
        });
      });
    }
    return pages;
  }

  // ---- opérations de dessin (indépendantes du moteur d'affichage)
  function ops(id, d, c) {
    d = d || {}; c = c || {};
    const lay = L()[FICHES[id]]; if (!lay) return null;
    const out = [], R = alea(id + (c.info && c.info.ID || ''));
    const texte = (p, x, y, w, s, txt, ancre, nom, cadran) => { if (txt === '' || txt === undefined || txt === null) return; R();
      if (nom && U.CLES_NOM.concat('@user.nom', '@nomVisa').indexOf(nom) !== -1) txt = U.nomPropre(txt);
      if (s >= 8) s = TAILLE;   // seul le code après le n° EPID, sans cadran, reste petit
      const penche = Math.min(1.6, 90 / Math.max(1, String(txt).length * s * .42));   // texte long = presque droit, pour ne pas descendre de la ligne
      out.push({ p, a: 'text', x, y: y + (R() - .5) * .5, w, s, txt: String(txt), rot: (R() - .5) * penche, ancre: ancre || 'start', cadran }); };
    // 2e emplacement du notificateur, non prévu dans le calage d'origine
    const a = c.info && c.info.ID ? (c.info.Auteur || { nom: c.info.CreePar, Signature: c.info.Signature }) : { nom: (((c.user || {}).Prenom || '') + ' ' + ((c.user || {}).Nom || '')).trim(), tel: (c.user || {}).Telephone, qualif: (c.user || {}).Qualification };
    const defauts = { auditStructure: id === 'deces_neonatal' ? (c.fs || {}).Nom : '', notifNom: a.nom, notifTel: a.tel, notifQualif: a.qualif, notifSpecialite: id === 'mapi' ? '' : a.qualif, notifEmail: id === 'mapi' && !(c.info && c.info.ID) ? (c.user || {}).Email : '', enqNom: a.nom, enqTel: a.tel, enqTitre: a.qualif, enqStructure: (c.fs || {}).Nom };
    d = Object.assign({}, avecLabo(d));
    if (d.aspectLcr === 'Autre' && d.aspectLcrAutre) d.aspectLcr = d.aspectLcrAutre;
    if (!c.vierge) Object.keys(defauts).forEach(k => { if (!d[k] && defauts[k]) d[k] = defauts[k]; });
    // PFA : l'enquêteur est le notificateur, adresse = commune de notification
    if (!c.vierge && id === 'pfa') Object.assign(d, { enqNom: d.notifNom, enqTitre: d.notifQualif, enqTel: d.notifTel, enqStructure: d.pourCompte && ['Point focal', 'Responsable du centre de santé'].indexOf(d.pourCompte.niveau) === -1 ? d.pourCompte.niveau : (c.fs || {}).Nom, enqAdresse: (c.fs || {}).Commune });
    // PFA : sur le papier, le contact s'écrit entre parenthèses après le nom du parent
    if (id === 'pfa' && d.parent && d.telParent) d.parent = d.parent + ' (' + d.telParent + ')';
    // Bas des fiches de décès : ce sont les informations du notificateur, avec sa structure
    if (!c.vierge && /deces/.test(id)) Object.assign(d, { auditNom: d.notifNom, auditTitre: d.notifQualif, auditTel: d.notifTel, auditStructure: (c.fs || {}).Nom || d.auditStructure });
    if (id === 'mapi') d = preparerMapi(d, c);
    const t = (k, x, y, w) => ({ k, t: 't', p: 0, x, y, w, s: 10, a: 'start' });
    const EXTRA = { f02: [t('@nomVisa', 340, 807, 175)], f04: [t('@nomVisa', 345, 749, 170)] };
    lay.f.concat(EXTRA[FICHES[id]] || []).forEach(f => {
      // 05_BJ : « Nom et prénom et signature de l'agent » sur une seule ligne : le nom, puis la signature devant
      if (FICHES[id] === 'f05' && f.k === 'notifNom') f = Object.assign({}, f, { w: 68 });
      const v = f.k === '@nomVisa' ? (c.vierge ? '' : d.notifNom) : val(f.k, d, c);
      if (f.t === 'img') { // quand la fiche demande les deux, le cachet est posé sur la signature
        if (f.what === 'cachet' || c.vierge || !VISA[FICHES[id]]) return;
        const saisie = c.info && c.info.ID, sig = (saisie ? c.info : c.user || {}).Signature, cachet = VISA[FICHES[id]] === 'sc' ? (saisie ? c.info.Cachet : (c.user || {}).Cachet) || (c.fs || {}).Cachet : '', ligne = LIGNE_SIG[FICHES[id]], cx = ligne ? ligne[0] + 34 : f.x + f.w / 2, bas = f.y + f.h;
        const milieu = id === 'mapi' && ligne ? ligne[0] + (ligne[2] || 75) / 2 : cx;
        const haut = Math.max(38, Math.min(48, f.h * 1.6)), large = Math.max(f.w, haut * 1.8);
        if (sig) out.push(ligne ? { p: f.p, a: 'img', href: sig, sig: true, x: ligne[0], y: ligne[1] - 11, w: ligne[2] || 75, h: 22, cale: id === 'mapi' ? 'xMidYMid meet' : 'xMinYMid meet' }
          : { p: f.p, a: 'img', href: sig, sig: true, x: f.x + f.w * .15, y: bas - f.h * .7, w: f.w * .7, h: f.h * .7 });
        if (cachet) out.push({ p: f.p, a: 'img', href: cachet, x: milieu - large * .4, y: bas - haut * .8, w: large * .8, h: haut * .8 });
        return;
      }
      if (vide(v)) return;
      // 3_BJ : nom trop long pour sa case = nom de famille au-dessus, prénoms en dessous
      if (id === 'deces_maternel' && f.k === 'nom' && String(v || '').trim().length > 12 && /\s/.test(String(v).trim())) {
        const mots = U.nomPropre(String(v).trim()).split(/\s+/);
        let n = 1; while (n < mots.length - 1 && mots[n] === mots[n].toUpperCase()) n++;
        [[mots.slice(0, n), -6.5], [mots.slice(n), 1.5]].forEach(l => out.push({ p: f.p, a: 'text', x: f.x, y: f.y + l[1] + .8, w: f.w, s: 7.5, txt: l[0].join(' '), rot: 0, ancre: 'start' }));
        return;
      }
      if (f.t === 't') { const centre = f.a !== 'start' && (f.w > 20 || f.c); texte(f.p, centre ? f.x + f.w / 2 : f.x, f.y, f.w, f.s, fmtTexte(v, f.fmt), centre ? 'middle' : 'start', f.k); }
      else if (f.t === 'd' || f.t === 'h' || f.t === 'e') {
        let parts;
        if (f.t === 'd') { const i = dateIso(v); if (!i) return; parts = [i.slice(8, 10), i.slice(5, 7), i.slice(0, 4)]; }
        else if (f.t === 'h') parts = String(v).split(':').slice(0, 2);
        else { parts = String(v).split(f.k.indexOf('@epid') === 0 ? /[\/-]/ : '/').map(x => x.trim()); if (f.k !== '@epidPfa' && parts[0].toUpperCase() === 'BEN') parts.shift(); }
        f.segs.forEach((sg, i) => { if (parts[i] !== undefined && parts[i] !== '') texte(f.p, (sg[0] + sg[1]) / 2, f.y, sg[1] - sg[0] + 1, f.s, parts[i], 'middle', f.k, true); });
        // Le code de la maladie n'a pas de cadran : serré juste après celui du numéro
        if (f.k === '@epid' && parts[4]) texte(f.p, f.segs[3][1] + 5, f.y, 24, 7.5, parts[4], 'start', f.k);
      } else if (f.t === 'c') { // code numérique (profession, statut matrimonial…)
        const i = Array.isArray(f.codes) ? f.codes.map(String).indexOf(String(v)) : -1;
        const code = Array.isArray(f.codes) ? (i < 0 ? '' : (f.base || 1) + i) : f.codes[v];
        if (code !== '' && code !== undefined) texte(f.p, f.x + f.w / 2, f.y, f.w, f.s, code, 'middle', f.k);
      } else if (f.t === 'o') { // réponse encerclée
        if (String(v) !== f.v) return;
        const pt = i => { const t = i / 18 * 2.15 * Math.PI - 2; return [f.x + f.rx * Math.cos(t) + (R() - .5) * .3, f.y + f.ry * Math.sin(t) + (R() - .5) * .3]; };
        out.push({ p: f.p, a: 'x', segs: Array.from({ length: 18 }, (_, i) => pt(i).concat(pt(i + 1))) });
      } else if (f.t === 'x') {
        const nm = x => (f.map && f.map[x] !== undefined) ? f.map[x] : x, ok = Array.isArray(v) ? v.map(nm).indexOf(f.v) !== -1 : String(nm(v)) === String(f.v);
        if (!ok) return;
        if (f.k === 'maladie' && f.v === 'Hépatites' && d.typeHepatite) {   // type en exposant, en couleur, après le mot
          const type = d.typeHepatite === 'Autre' ? d.typeHepatiteAutre || '' : d.typeHepatite === 'Indéterminé' ? '?' : d.typeHepatite === 'Cirrhose hépatique' ? 'Cirrhose' : d.typeHepatite;
          out.push({ p: f.p, a: 'exposant', x: f.x + EXPOSANT.dx, y: f.y + EXPOSANT.dy, txt: type });
        }
        const j = () => (R() - .5) * .4, s = f.s / 12 * 3.3;
        out.push({ p: f.p, a: 'x', segs: [[f.x - s + j(), f.y - s + j(), f.x + s + j(), f.y + s + j()], [f.x + s + j(), f.y - s + j(), f.x - s + j(), f.y + s + j()]] });
      }
    });
    return { pages: id === 'mapi' ? annexeMapi(d, lay, out) : lay.pages, ops: out };
  }

  // ---- rendu SVG (écran + impression)
  const el = (n, a, kids) => { const e = document.createElementNS(NS, n); for (const k in (a || {})) e.setAttribute(k, a[k]); (kids || []).forEach(x => e.appendChild(x)); return e; };
  function pages(id, d, c) {
    const r = ops(id, d, c); if (!r) return null;
    return r.pages.map((pg, i) => {
      const svg = el('svg', { viewBox: '0 0 ' + pg.w + ' ' + pg.h, class: 'fp-svg', xmlns: NS, preserveAspectRatio: 'xMidYMin meet', 'data-w': pg.w, 'data-h': pg.h });
      if (pg.img) svg.appendChild(el('image', { href: DIR + pg.img, x: 0, y: 0, width: pg.w, height: pg.h }));
      else svg.appendChild(el('rect', { x: 0, y: 0, width: pg.w, height: pg.h, fill: '#fff' }));
      const g = el('g', { class: 'fp-encre', fill: ENCRE, stroke: ENCRE });
      r.ops.filter(o => o.p === i).forEach(o => {
        if (o.a === 'text') {
          const t = el('text', { class: o.cadran ? 'fp-cadran' : 'fp-texte', x: o.x, y: o.y, 'font-size': o.s.toFixed(1), 'text-anchor': o.ancre, 'data-w': o.w, transform: 'rotate(' + o.rot.toFixed(2) + ' ' + o.x + ' ' + o.y + ')', 'stroke-width': '.25' });
          t.textContent = o.txt; g.appendChild(t);
        } else if (o.a === 'exposant') {
          g.appendChild(Object.assign(el('text', { class: 'fp-exposant', x: o.x, y: o.y, style: 'font-family:Arial,sans-serif;font-size:7px;font-weight:bold;fill:#d6001c;stroke:none' }), { textContent: o.txt }));
        } else if (o.a === 'imp') {
          g.appendChild(Object.assign(el('text', { x: o.x, y: o.y, style: 'font-family:Arial,sans-serif;font-size:' + o.s + 'px;font-weight:bold;fill:#111;stroke:none' }), { textContent: o.txt }));
        } else if (o.a === 'trait') {
          o.segs.forEach(s => g.appendChild(el('line', { x1: s[0], y1: s[1], x2: s[2], y2: s[3], stroke: '#222', 'stroke-width': '.6' })));
        } else if (o.a === 'x') {
          o.segs.forEach(s => g.appendChild(el('line', { x1: s[0].toFixed(1), y1: s[1].toFixed(1), x2: s[2].toFixed(1), y2: s[3].toFixed(1), 'stroke-width': '1.25', 'stroke-linecap': 'round', fill: 'none' })));
        } else if (o.a === 'nom') g.appendChild(Object.assign(el('text', { x: o.x, y: o.y, 'text-anchor': 'middle', style: "font-family:'Arial Narrow','Roboto Condensed','Liberation Sans Narrow',sans-serif-condensed,Arial;font-size:9px;fill:#111;stroke:none" }), { textContent: o.txt }));
        else if (o.a === 'img') g.appendChild(el('image', { class: o.sig ? 'fp-sig' : 'fp-cachet', href: o.href, x: o.x, y: o.y, width: o.w, height: o.h, preserveAspectRatio: o.cale || 'xMidYMid meet' }));
      });
      svg.appendChild(g);
      const page = document.createElement('div'); page.className = 'fp-page'; page.appendChild(svg); return page;
    });
  }
  // Ramène le trait d'une signature à une épaisseur fine et régulière : un trait trop maigre est renforcé, un trait trop gros est aminci
  const TRAIT = .9;   // points : baisser pour une signature plus fine
  function epaissir(noeud) {
    const img = new Image();
    img.onload = () => {
      const K = 6, W = Math.round(+noeud.getAttribute('width') * K), H = Math.round(+noeud.getAttribute('height') * K);
      const toile = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
      const k = Math.min(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
      const x = (noeud.getAttribute('preserveAspectRatio') || '').indexOf('xMin') === 0 ? 0 : (W - w) / 2, y = (H - h) / 2;
      const base = toile(), b = base.getContext('2d'); b.drawImage(img, x, y, w, h);
      const p = b.getImageData(0, 0, W, H).data, plein = (i, j) => i >= 0 && j >= 0 && i < W && j < H && p[4 * (j * W + i) + 3] > 60;
      let aire = 0, bord = 0;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (plein(i, j)) { aire++; if (!plein(i - 1, j) || !plein(i + 1, j) || !plein(i, j - 1) || !plein(i, j + 1)) bord++; }
      if (!aire || aire > W * H * .4) return;   // vide, ou image avec un fond
      const largeur = 2 * aire / bord, r = Math.max(0, (TRAIT * K - largeur) / 2);
      const retrait = Math.min(largeur * .15, Math.max(0, (largeur - TRAIT * K) / 2));   // jamais plus de 15 %, pour ne pas couper le trait
      const res = toile(), c = res.getContext('2d'); c.drawImage(base, 0, 0);
      if (r > 0) for (let n = 0; n < 16; n++) c.drawImage(base, r * Math.cos(n * Math.PI / 8), r * Math.sin(n * Math.PI / 8));
      if (retrait > 0) { c.globalCompositeOperation = 'destination-in'; for (let n = 0; n < 8; n++) c.drawImage(base, retrait * Math.cos(n * Math.PI / 4), retrait * Math.sin(n * Math.PI / 4)); c.globalCompositeOperation = 'source-over'; }
      const d = c.getImageData(0, 0, W, H); for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.min(255, d.data[i] * (retrait > 0 ? 1.7 : 1.2));   // encre franche
      c.putImageData(d, 0, 0);
      noeud.setAttribute('href', res.toDataURL('image/png'));
    };
    img.src = noeud.getAttribute('href');
  }
  // Réduit les textes trop longs pour leur case (après insertion dans le document)
  function ajuster(racine) {
    racine.querySelectorAll('image.fp-sig').forEach(epaissir);
    racine.querySelectorAll('text[data-w]').forEach(t => {
      const w = parseFloat(t.getAttribute('data-w')), L = t.getComputedTextLength ? t.getComputedTextLength() : 0;
      if (t.classList.contains('fp-cadran')) { if (L > w + 4) { t.setAttribute('textLength', w + 4); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } return; }
      if (w > 0 && L > w) { let s = parseFloat(t.getAttribute('font-size')); const k = w / L; if (k > .72) t.setAttribute('font-size', (s * k).toFixed(2)); else { t.setAttribute('font-size', (s * .72).toFixed(2)); t.setAttribute('textLength', w); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } }
    });
  }
  function resumeLabo(d) {
    const l = d && d.labo; if (!l) return '';
    const x = Object.assign({}, l.lcr, l.champs), date = v => String(v).replace(/^(\d{4})-(\d\d)-(\d\d)$/, '$3/$2/$1');
    const lib = [['labReception', 'reçu le'], ['labHeure', 'à'], ['labEchantillon', 'échantillon'], ['labTest', 'test'], ['labResultat', 'résultat'], ['aspect', 'LCR'], ['gb', 'leucocytes/mm³'], ['gr', 'globules rouges/mm³'], ['proteino', 'protéinorachie (mg/dl)'], ['glyco', 'glycorachie (mg/dl)'], ['gram', 'Gram'], ['dateReceptionLabo', 'reçu le'], ['idLabo', 'n° labo'], ['conditionSelles', 'selles'], ['typeTest', 'type de test'], ['resPcr', 'PCR'], ['resSero', 'sérologie'], ['elisa', 'ELISA réalisé'], ['elisaResultat', 'résultat ELISA'], ['pcr', 'PCR réalisée'], ['pcrResultat', 'résultat PCR'], ['autreTest', 'autre test'], ['autreTestResultat', 'résultat autre test'], ['p1', 'P1'], ['p2', 'P2'], ['p3', 'P3'], ['npev', 'NPEV'], ['dateResultats', 'résultats envoyés le'], ['commentaires', 'commentaires'], ['dateTdrDengue', 'TDR dengue du'], ['marqueTdr', 'marque'], ['ns1', 'NS1'], ['igm', 'IgM'], ['igg', 'IgG'], ['labAutres', 'autres résultats'], ['labEnvoiResultats', 'résultats envoyés à la ZS le']];
    const t = lib.filter(c => x[c[0]]).map(c => c[1] + ' : ' + date(x[c[0]]));
    if (l.convoye) t.push('échantillon envoyé au laboratoire national le ' + date(l.convoye));
    return t.join(' ; ');
  }
  function document_(id, d, c) { // bloc complet (toutes les pages)
    const ps = pages(id, d, c); if (!ps) return null;
    const racine = document.createElement('div'); racine.className = 'fp'; ps.forEach(p => racine.appendChild(p));
    // Résultats du laboratoire dans le blanc du bas de la dernière page, séparés par des points-virgules
    const lcr = (d && d.labo && d.labo.lcr) || {};
    const texte = id === 'maladie' ? [['gb', 'Leucocytes/mm³'], ['gr', 'Globules rouges/mm³'], ['proteino', 'Protéines (mg/dl)'], ['glyco', 'Glucose (mg/dl)'], ['gram', 'Gram']].filter(k => lcr[k[0]]).map(k => k[1] + ' : ' + lcr[k[0]]).join(' ; ') : resumeLabo(d);
    const rec = c && c.info && c.info.Receveur;
    if ((texte || rec) && ps.length) {
      const svg = ps[ps.length - 1].querySelector('svg'), W = +svg.getAttribute('data-w'), H = +svg.getAttribute('data-h');
      // hauteur du blanc au bas de chaque canevas (points), mesurée sur l'image
      const BLANC = { f01: 70, f02: 26, f03: 29, f04: 74, f05: 55, f06: 31, f07: 90, f08: 65, f09: 90, f10: 68, f11: 53 };
      const m = BLANC[(svg.querySelector('image').getAttribute('href').match(/(f\d\d)-/) || [])[1]] || 26;
      const zone = el('foreignObject', { x: 36, y: H - m + 1, width: W - 72, height: m - 2 }), b = document.createElement('div');
      b.style.cssText = 'font:' + (m < 40 ? 10 : texte.length > 330 ? 12.5 : TAILLE) + 'px/1.05 Caveat,cursive;color:' + ENCRE;
      b.textContent = !texte ? '' : id === 'maladie' ? texte : 'Laboratoire : ' + texte;
      if (rec) {
        const ligne = document.createElement('div');
        ligne.textContent = 'Reçu au laboratoire national par ' + rec.nom + ' ; le ' + rec.date.split('-').reverse().join('/') + ' à ' + rec.heure + ' ; signature : ';
        if (rec.signature) { const img = document.createElement('img'); img.src = rec.signature; img.style.cssText = 'height:14px;vertical-align:middle'; ligne.appendChild(img); }
        if (!texte) b.textContent = '';
        b.appendChild(ligne);
      }
      zone.appendChild(b); svg.appendChild(zone);
    }
    return racine;
  }
  // Une ou plusieurs fiches dans le même travail d'impression (ou le même PDF)
  function imprimerLot(liste) {
    const racines = liste.map(x => document_(x.id, x.d, x.c)).filter(Boolean); if (!racines.length) return false;
    const racine = racines[0]; racines.slice(1).forEach(r => { while (r.firstChild) racine.appendChild(r.firstChild); });
    let zone = document.getElementById('zone-impression'); if (zone) zone.remove();
    zone = document.createElement('div'); zone.id = 'zone-impression';
    const page = document.createElement('div'); page.className = 'page-impression format-papier'; page.appendChild(racine); zone.appendChild(page);
    zone.style.cssText = 'display:block;position:absolute;left:-99999px;top:0;visibility:hidden;width:595pt';
    document.body.appendChild(zone); ajuster(racine); zone.style.cssText = '';
    document.body.classList.add('impr');
    const c = liste[0].c || {}, i = c.info || {}, noms = [...new Set(liste.map(x => ((x.c || {}).fs || {}).Nom))];
    U.imprimerSous(U.nomPdf(liste.length > 1 ? 'Fiches de notification' : 'Fiche de notification' + (i.NumEpid ? ' ' + i.NumEpid : ''),
      Object.assign({ structure: noms.length === 1 ? noms[0] : undefined }, i.Semaine ? { semaine: Number(i.Semaine), annee: Number(i.Annee) } : {})), 600);
    return true;
  }
  const imprimer = (id, d, c) => imprimerLot([{ id, d, c }]);
  return { ops, pages, resumeLabo, document_: document_, ajuster, imprimer, imprimerLot, dispo, FICHES, ENCRE, semaineIso };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = FichePapier;
