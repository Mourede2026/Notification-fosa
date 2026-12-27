/* Moteur de formulaire : construit un formulaire à partir d'un schéma de FicheSchemas. */
const FormEngine = (function () {
  'use strict';
  // Liste CIM-10 qui s'affiche et se réduit au fil de la frappe (sans accents ni majuscules à respecter).
  function saisieCim(id, valeur, fixer) {
    // même normalisation que la liste CIM (minuscules, sans accents ni ponctuation)
    const net = t => window.CIM.norm(t).replace(/['’(),\[\]-]/g, ' ');
    const liste = U.h('div.cim-liste', { role: 'listbox', hidden: true });
    let actif = -1;
    const champ = U.h('input', { id, type: 'text', autocomplete: 'off', role: 'combobox', placeholder: 'Tapez la maladie ou le code (ex. palu, B54)', value: valeur });
    const fermer = () => { liste.hidden = true; actif = -1; };
    const choisir = txt => { champ.value = txt; fixer(txt); fermer(); };
    function montrer() {
      const mots = net(champ.value).split(' ').filter(Boolean);
      liste.innerHTML = ''; actif = -1;
      if (!mots.length) return fermer();
      const q = ' ' + mots.join(' ');
      const tous = window.CIM.items.filter(x => mots.every(m => x.net.indexOf(' ' + m) !== -1))
        .sort((a, b) => (b.net.indexOf(q) !== -1) - (a.net.indexOf(q) !== -1) || a.code.length - b.code.length);
      const trouves = tous.slice(0, 60).map(x => x.txt);
      trouves.forEach(t => liste.appendChild(U.h('button', { type: 'button', role: 'option', tabindex: '-1', onmousedown: e => e.preventDefault(), onclick: () => choisir(t) }, t)));
      if (tous.length > 60) liste.appendChild(U.h('div.note', (tous.length - 60) + ' autres résultats : précisez la saisie.'));
      if (!trouves.length) liste.appendChild(U.h('div.note', { style: 'padding:10px 12px' }, 'Aucune affection de la CIM-10 ne correspond à votre saisie.'));
      liste.hidden = false;
    }
    champ.addEventListener('input', () => { fixer(champ.value); montrer(); });
    champ.addEventListener('focus', montrer);
    champ.addEventListener('blur', () => { fermer(); const v = window.CIM.normaliser(champ.value); if (v !== champ.value) { champ.value = v; fixer(v); } });
    champ.addEventListener('keydown', e => {
      const o = liste.querySelectorAll('button'); if (e.key === 'Escape') return fermer(); if (liste.hidden || !o.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); actif = (actif + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; Array.from(o).forEach((b, i) => b.classList.toggle('actif', i === actif)); o[actif].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter' && actif >= 0) { e.preventDefault(); choisir(o[actif].textContent); }
      else if (e.key === 'Escape') fermer();
    });
    return U.h('div.cim', champ, liste);
  }
  const { h } = U, FS = FicheSchemas;
  const LIB = { M: 'Masculin', F: 'Féminin' };
  const L_INJ = FS.PRODUIT.injections;
  const opt = o => Array.isArray(o) ? o : [o, o];

  // Rapproche la profession saisie de la liste des fiches
  function professionDe(qualification) {
    const q = U.norm(qualification || '');
    if (!q) return '';
    return /sage/i.test(q) ? 'Sage-femme' : /infirm|^ide\b/i.test(q) ? 'Infirmier' : /pharma/i.test(q) ? 'Pharmacien' : /dentiste/i.test(q) ? 'Dentiste' : /medecin|docteur/i.test(q) ? 'Médecin' : 'Autre';
  }

  function valeurDefaut(v, ctx) {
    if (typeof v !== 'string' || v[0] !== '@') return v;
    const u = ctx.user || {}, f = ctx.fs || {};
    switch (v) {
      case '@today': return U.today();
      case '@user.nom': return ((u.Prenom || '') + ' ' + (u.Nom || '')).trim();
      case '@user.tel': return u.Telephone || '';
      case '@user.profession': return professionDe(u.Qualification);
      case '@user.professionAutre': return professionDe(u.Qualification) === 'Autre' ? u.Qualification : '';
      case '@user.specialite': return u.Specialite || u.Qualification || '';
      case '@user.spec': return u.Specialite && u.Specialite !== 'Aucune' ? u.Specialite : '';
      case '@user.titre': return u.Qualification || '';
      case '@user.adresse': return u.Adresse || '';
      case '@user.email': return u.Email || '';
      case '@user.qualif': return u.Qualification || '';
      default: { const m = /^@fs\.(\w+)$/.exec(v); return m ? (f[m[1]] || '') : ''; }
    }
  }

  // Âge calculé à partir de la date de naissance, dans les unités demandées par la fiche.
  // Renvoie { champ: valeur } ; '' vide un champ sans objet ; null si le calcul est impossible.
  function calculerAges(champs, naissance, reference) {
    const lire = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m && +m[1] > 1880 ? { a: +m[1], m: +m[2] - 1, j: +m[3], t: Date.UTC(+m[1], +m[2] - 1, +m[3]) } : null; };
    const n = lire(naissance), r = lire(reference);
    if (!n || !r || r.t < n.t) return null;
    const jours = Math.round((r.t - n.t) / 864e5);
    const mois = (r.a - n.a) * 12 + r.m - n.m - (r.j < n.j && r.j < new Date(Date.UTC(r.a, r.m + 1, 0)).getUTCDate() ? 1 : 0);
    const ans = Math.floor(mois / 12), aDesJours = champs.ageJours, aDesMois = champs.ageMois;
    const out = {};
    if (champs.ageAns && aDesMois && aDesJours) { // années, mois et jours
      const total = n.m + mois, fin = new Date(Date.UTC(n.a, total + 1, 0)).getUTCDate();
      out.ageAns = ans; out.ageMois = mois % 12; out.ageJours = Math.round((r.t - Date.UTC(n.a, total, Math.min(n.j, fin))) / 864e5);
    } else if (champs.ageAns && aDesMois && /<\s*1 an/.test(aDesMois.l)) { // mois seulement avant 1 an
      out.ageAns = ans ? ans : ''; out.ageMois = ans ? '' : mois;
    } else if (champs.ageAns && aDesMois) { out.ageAns = ans; out.ageMois = mois % 12; }
    else if (champs.ageAns) out.ageAns = ans;
    else if (aDesJours) out.ageJours = jours;
    return out;
  }

  // Date de naissance déduite de l'âge : date de référence moins les années, les mois et les jours
  function estimerNaissance(ages, reference) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(reference || ''));
    const [a, mo, j] = ages.map(v => v === undefined || v === null || v === '' ? null : Number(v));
    if (!m || (a === null && mo === null && j === null) || [a, mo, j].some(v => v !== null && !(v >= 0 && v <= 40000)) || a > 120) return '';
    const total = +m[1] * 12 + (+m[2] - 1) - Math.floor(a || 0) * 12 - Math.floor(mo || 0);
    const an = Math.floor(total / 12), mois = total - an * 12;
    const jour = Math.min(+m[3], new Date(Date.UTC(an, mois + 1, 0)).getUTCDate());
    return new Date(Date.UTC(an, mois, jour - Math.floor(j || 0))).toISOString().slice(0, 10);
  }

  function render(schema, donnees, ctx) {
    const etat = Object.assign({}, donnees || {});
    U.CLES_NOM.forEach(k => { if (typeof etat[k] === 'string') etat[k] = U.nomPropre(etat[k]); });
    const nouveau = !donnees || !Object.keys(donnees).length;
    const racine = h('form.formulaire', { novalidate: true, onsubmit: e => e.preventDefault() });
    const lignes = []; // { f, sec, el }

    // Noms : première lettre de chaque mot en majuscule ; une saisie tout en majuscules est conservée
    racine.addEventListener('focusout', e => {
      const c = e.target, l = lignes.find(x => x.el.contains(c));
      if (!l || l.f.t !== 'text' || !/^(nom|prenoms|parent|mere|pere|nomMere|nomProche|notifNom|enqNom)$/.test(l.f.k) || c.value === c.value.toUpperCase()) return;
      const v = c.value.replace(/(^|[\s\-\/'’])(\p{Ll})/gu, (t, a, b) => a + b.toUpperCase());
      if (v !== c.value) { c.value = v; maj(l.f.k, v); }
    });
    // Rubriques recopiées d'une autre (grisées)
    const recopier = () => lignes.forEach(l => {
      const liste = l.f.src === 'fsProches' && l.el.querySelector('select');
      if (liste) {
        const noms = FicheSchemas.fsProches(etat);
        if (etat[l.f.k] && noms.indexOf(etat[l.f.k]) === -1) etat[l.f.k] = '';
        liste.innerHTML = ''; [''].concat(noms).forEach(n => liste.appendChild(h('option', { value: n }, n || '— Choisir —'))); if (noms.length === 1) etat[l.f.k] = noms[0];
        liste.value = etat[l.f.k] || '';
      }
      const i = l.f.copie && l.el.querySelector('input'); if (!i) return; etat[l.f.k] = etat[l.f.copie] || ''; i.value = etat[l.f.k]; i.readOnly = true; l.el.classList.add('estime'); });
    setTimeout(recopier, 0);
    function maj(k, v) {
      etat[k] = v;
      if (k === 'datePrise') racine.querySelectorAll('[data-p="debut"]').forEach((e, i) => { e.value = v; if (etat.produits && etat.produits[i]) etat.produits[i].debut = v; });
      recopier();
      if (k === 'dateNaissance') delete etat.dateEstimee; // date saisie : elle fait foi
      const age = ['ageAns', 'ageMois', 'ageJours', 'ageDebutJours'].indexOf(k) !== -1;
      // Âge retapé alors qu'une date exacte existe : l'âge saisi remplace la date
      if (age && etat.dateNaissance && !etat.dateEstimee) { etat.dateEstimee = 'Oui'; calcules.forEach(x => { if (x !== k) { etat[x] = ''; const i = lignes.find(y => y.f.k === x); if (i) i.el.querySelector('input,select').value = ''; } }); calcules.clear(); }
      const sansDate = !etat.dateNaissance && ['ageAns', 'ageMois', 'ageJours', 'ageDebutJours'].some(x => etat[x] !== undefined && etat[x] !== '');
      if (age || ((etat.dateEstimee || sansDate) && ['dateDeces', 'dateDebut', 'dateNotification', 'dateConsultation'].indexOf(k) !== -1)) estimer();
      else if (['dateNaissance', 'dateDeces', 'dateDebut', 'dateNotification', 'dateConsultation'].indexOf(k) !== -1) ages();
      // PFA écartée après enquête : le canevas demande la classification « N'est pas un cas de PFA »
      if (schema.id === 'pfa' && k === 'reellementPfa') {
        const l = lignes.find(x => x.f.k === 'classification'), el = l && l.el.querySelector('select'), ecarte = 'N\u2019est pas un cas de PFA';
        if (el && v === 'Non') etat.classification = el.value = ecarte;
        else if (el && etat.classification === ecarte) etat.classification = el.value = '';
      }
      rafraichir();
      pfaAuto();
      alerteNeonatal();
      deduire(k);
      if (['datePrise', 'heurePrise', 'dateApparition', 'heureApparition'].indexOf(k) !== -1) delai();
      chrono();
    }
    // MAPI : délai d'apparition calculé ; heures et minutes restent saisissables si une heure manque
    function delai(initial) {
      if (schema.id !== 'mapi') return;
      const r = FS.delaiApparition(etat);
      ['delaiMois', 'delaiJours', 'delaiHeures', 'delaiMinutes'].forEach(k => {
        const l = lignes.find(x => x.f.k === k), el = l && l.el.querySelector('input'); if (!el) return;
        if (r && k in r) { etat[k] = el.value = r[k]; el.readOnly = true; }
        else { if (el.readOnly && !initial) etat[k] = el.value = ''; el.readOnly = false; }
      });
    }
    // MAPI : un bloc par produit suspect, sans limite de nombre
    function blocProduits(f, effacer) {
      const L = f.listes;
      if (!Array.isArray(etat[f.k]) || !etat[f.k].length) etat[f.k] = [{}];
      const liste = h('div');
      const dessiner = () => {
        liste.innerHTML = '';
        etat[f.k].forEach((p, i) => {
          const saisie = (k, lib, type) => {
            const e = h('input', { type: type || 'text', 'data-p': k, value: p[k] || '', oninput: () => { p[k] = e.value; }, onchange: () => { p[k] = e.value; } });
            return h('div.champ', h('label', lib), e);
          };
          const choix = (k, lib, options, redessine) => {
            const e = h('select', { 'data-p': k, onchange: () => { p[k] = e.value; effacer(); if (redessine) dessiner(); } }, h('option', { value: '' }, '— Choisir —'), options.map(o => h('option', { value: o, selected: p[k] === o }, k === 'siteInjection' && o !== 'Autre' ? o + ' (' + FS.sigleSite(o) + ')' : o)));
            return h('div.champ', h('label', lib), e);
          };
          const vaccin = p.type === 'Vaccin', plante = p.type === 'Plante médicinale', injection = L.injections.indexOf(p.voie) !== -1;
          const sites = p.siteInjection && L.sites.indexOf(p.siteInjection) === -1 ? [p.siteInjection].concat(L.sites) : L.sites;
          if (etat.datePrise) p.debut = etat.datePrise;
          const debut = saisie('debut', 'Date de début (= date de prise)', 'date'); debut.querySelector('input').readOnly = true;
          liste.appendChild(h('div.contact',
            h('div.contact-titre', h('b', 'Produit n° ' + (i + 1)), etat[f.k].length > 1 ? h('button.btn.danger.petit', { type: 'button', onclick: () => { etat[f.k].splice(i, 1); dessiner(); } }, 'Retirer') : null),
            h('div.grille',
              choix('type', 'Type de produit *', L.types, true), saisie('nom', 'Nom du produit *'), saisie('fabricant', 'Nom du fabricant * (ou « Inconnu »)'), saisie('lot', 'N° de lot * (ou « Inconnu »)'),
              saisie('peremption', 'Date de péremption', 'date'), vaccin ? choix('stade', 'Stade de la PCV (pastille de contrôle)', L.stades) : null,
              choix('voie', 'Voie d’administration *', L.voies, true), p.voie === 'Autre' ? saisie('voieAutre', 'Autre voie *') : null,
              saisie('posologie', 'Posologie prescrite * (ou « Inconnu »)'),
              choix('indication', 'Indication / motif de la prise *', L.indications, true), saisie('motif', p.indication === 'Autre' ? 'Motif *' : 'Maladie ou précision'),
              debut, saisie('fin', 'Date de fin (vide : même jour)', 'date'), saisie('quantite', 'Quantité totale prise (ex. 2 doses)'),
              choix('condition', 'Pris dans quelle condition ? *', L.conditions),
              choix('acquisition', 'Lieu d’acquisition *', L.acquisitions, true), p.acquisition === 'Autres' ? saisie('acquisitionAutre', 'Autre lieu *') : null,
              saisie('achat', 'Nom du lieu d’achat'),
              vaccin ? saisie('lieuVaccination', 'Lieu de la vaccination') : null, injection ? choix('siteInjection', 'Site d’injection', sites, true) : null, injection && p.siteInjection === 'Autre' ? saisie('siteAutre', 'Autre site (précisez)') : null),
            plante ? h('div.champ', h('span.lib', 'Partie utilisée'), h('div.choix', L.parties.map(t => h('label', h('input', { type: 'checkbox', checked: (p.parties || []).indexOf(t) !== -1, onchange: e => { p.parties = (p.parties || []).filter(x => x !== t); if (e.target.checked) p.parties.push(t); } }), t)))) : null));
        });
      };
      dessiner();
      liste.redessiner = dessiner;
      return h('div', liste, h('button.btn.sec', { type: 'button', onclick: () => { etat[f.k].push({}); dessiner(); effacer(); } }, 'Ajouter un produit'));
    }
    // 09_BJ : asymétrie calculée d'après les sites ; source = Carte dès qu'une date de vaccin est saisie
    let sourceAuto = false;
    function pfaAuto() {
      if (schema.id !== 'pfa') return;
      const ligne = k => lignes.find(x => x.f.k === k);
      const asym = ligne('asymetrique');
      if (asym) {
        etat.asymetrique = FS.asymetrie(etat.sitesParalysie);
        asym.el.querySelectorAll('input').forEach(i => { i.checked = i.value === etat.asymetrique; i.disabled = true; });
        if (etat.asymetrique) { asym.el.classList.remove('invalide'); const e = asym.el.querySelector('.erreur'); if (e) e.remove(); }
      }
      const source = ligne('sourceVacc'), liste = source && source.el.querySelector('select');
      if (!liste) return;
      const datee = FS.DATES_VACCIN.some(k => { const l = ligne(k); return etat[k] && l && !l.el.hidden; });
      if (datee) { etat.sourceVacc = liste.value = 'Carte'; sourceAuto = true; }
      else if (sourceAuto) { etat.sourceVacc = liste.value = ''; sourceAuto = false; }
      liste.disabled = datee;
    }
    // Durée d'un séjour : répartie en mois et jours quand l'agent quitte la case
    racine.addEventListener('change', e => {
      const l = lignes.find(x => x.el.contains(e.target)), m = l && schema.id === 'pfa' && /^jours(\d)$/.exec(l.f.k);
      if (!m || !FS.repartirDuree(etat, m[1])) return;
      ['mois', 'jours'].forEach(p => { const x = lignes.find(y => y.f.k === p + m[1]); if (x) x.el.querySelector('input').value = etat[p + m[1]]; });
    });
    // Plus de 28 jours : ce n'est pas un décès néonatal
    function alerteNeonatal() {
      if (schema.id !== 'deces_neonatal') return;
      const l = lignes.find(x => x.f.k === 'ageJours'); if (!l) return;
      l.el.querySelectorAll('.alerte-neo').forEach(e => e.remove());
      if (!(Number(etat.ageJours) > 28)) return;
      const b = document.createElement('div'); b.className = 'alerte rouge alerte-neo'; b.setAttribute('role', 'alert');
      b.textContent = 'Ce cas n’est pas un décès néonatal. Corrigez l’âge ou utilisez la fiche des autres décès. ';
      const a = document.createElement('a'); a.href = '#/fiche/new/autres_deces'; a.textContent = 'Ouvrir la fiche des autres décès';
      b.appendChild(a); l.el.appendChild(b);
    }
    // Valeurs déduites à l'écran : zone sanitaire (grisée), « M/nom » et « Bébé nom » (modifiables), date d'accouchement
    const auto = {};
    function deduire(source) {
      const ligne = k => lignes.find(x => x.f.k === k), champDe = k => { const l = ligne(k); return l && l.el.querySelector('input'); };
      const mettre = (k, v) => { const el = champDe(k); if (el) { etat[k] = el.value = v; if (v) { const l = ligne(k).el; l.classList.remove('invalide'); const e = l.querySelector('.erreur'); if (e) e.remove(); } } };
      const zone = champDe('zoneSanitaire');
      if (zone && ligne('comResidence')) {
        const net = s => String(s || '').normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '');
        const liste = typeof DECOUPAGE === 'object' ? DECOUPAGE : {}, com = PAYS_HORS(etat.pays) ? '' : Object.keys(liste).find(k => net(k) === net(etat.comResidence));
        zone.readOnly = !PAYS_HORS(etat.pays);
        if (com) {
          const z = liste[com].z;
          mettre('zoneSanitaire', FicheSchemas.sigleZone(z));
        } else if (zone.readOnly && source === 'comResidence') mettre('zoneSanitaire', '');
      }
      const mere = schema.id === 'deces_neonatal' ? 'nomMere' : schema.id === 'deces_maternel' ? 'nom' : '';
      if (mere) {
        const famille = String(etat[mere] || '').trim().split(/\s+/)[0].toUpperCase();
        [['adresseParent', 'M/'], ['nom', 'Bébé ']].forEach(([k, prefixe]) => {
          if (k === mere) return;
          const v = famille ? prefixe + famille : '';
          // On ne remplace jamais ce que l'agent a écrit lui-même
          if (source === mere && (!etat[k] || etat[k] === auto[k])) mettre(k, v);
          auto[k] = v;
        });
      }
      if (schema.id === 'deces_neonatal') {
        const acc = champDe('dateAccouchement');
        if (acc) { acc.readOnly = true; if (etat.dateNaissance || source) mettre('dateAccouchement', etat.dateNaissance || ''); }
      }
    }
    // Chronologie : alerte sous les deux rubriques qui se contredisent
    function chrono() {
      lignes.forEach(l => { l.el.classList.remove('chrono-ko'); l.el.querySelectorAll('.alerte-chrono').forEach(e => e.remove()); });
      FS.incoherences(schema.id, etat).forEach(x => [x.k, x.autre].forEach(k => {
        const l = k && lignes.find(y => y.f.k === k); if (!l) return;
        l.el.classList.add('chrono-ko'); l.el.appendChild(h('div.alerte.rouge.alerte-chrono', { role: 'alert' }, x.l));
      }));
    }
    const PAYS_HORS = p => !!p && p !== 'Bénin';
    const estDeces = schema.id.indexOf('deces') !== -1;
    // FHV : l'âge et la date de naissance se calculent à la date de consultation
    const referenceAge = () => estDeces ? etat.dateDeces : (schema.id === 'fhv' && etat.dateConsultation) || etat.dateNotification || (nouveau ? U.today() : '');

    // On a saisi l'âge et pas la date de naissance : on l'estime
    function estimer() {
      const l = lignes.find(x => x.f.k === 'dateNaissance');
      if (!l || (etat.dateNaissance && !etat.dateEstimee)) return;
      const tetanos = lignes.some(x => x.f.k === 'ageDebutJours');
      const d = tetanos ? estimerNaissance([null, null, etat.ageDebutJours], etat.dateDebut) : estimerNaissance([etat.ageAns, etat.ageMois, etat.ageJours], referenceAge());
      etat.dateNaissance = d; l.el.querySelector('input').value = d;
      if (d) etat.dateEstimee = 'Oui'; else delete etat.dateEstimee;
      marquerEstimee(); momentDeces(etat.ageJours);
    }
    function marquerEstimee() {
      const l = lignes.find(x => x.f.k === 'dateNaissance'); if (!l) return;
      l.el.querySelector('label').textContent = l.f.l + (etat.dateEstimee ? ' (estimée d’après l’âge)' : '') + (l.f.r ? ' *' : '');
      l.el.classList.toggle('estime', !!etat.dateEstimee);
      l.el.querySelector('input').readOnly = !!etat.dateEstimee;
      if (etat.dateEstimee) { l.el.classList.remove('invalide'); l.el.querySelectorAll('.erreur, .alerte-age').forEach(e => e.remove()); }
    }
    // Décès néonatal : la tranche « moment du décès » découle de l'âge
    function momentDeces(j) {
      if (schema.id !== 'deces_neonatal' || j === undefined || j === null || j === '' || !(j >= 0 && j <= 28)) return;
      const l = lignes.find(x => x.f.k === 'momentDeces'), el = l && l.el.querySelector('select');
      if (el) etat.momentDeces = el.value = j <= 3 ? 'J0–J3' : j <= 7 ? 'J4–J7' : 'J8–J28';
    }

    // Remplit et verrouille les champs d'âge tant que les dates permettent de les calculer
    const calcules = new Set();
    function ages() {
      const champs = {}; lignes.forEach(l => { if (l.f.k) champs[l.f.k] = l; });
      if (!champs.dateNaissance && !champs.ageDebutJours) return;
      if (etat.dateEstimee) return marquerEstimee(); // l'âge saisi reste modifiable
      marquerEstimee();
      const F = {}; Object.keys(champs).forEach(k => { F[k] = champs[k].f; });
      const poser = (k, v) => {
        const l = champs[k], el = l && l.el.querySelector('input,select'); if (!el) return;
        if (v === null) { if (calcules.delete(k)) { etat[k] = ''; el.value = ''; el.readOnly = false; l.el.querySelector('label').textContent = l.f.l + (l.f.r ? ' *' : ''); } return; }
        calcules.add(k); etat[k] = v; el.value = v; el.readOnly = true;
        l.el.querySelector('label').textContent = l.f.l + ' (calculé)' + (l.f.r ? ' *' : '');
        l.el.classList.remove('invalide'); const e = l.el.querySelector('.erreur'); if (e) e.remove();
      };
      // Fiche de décès : l'âge est celui au jour du décès ; sinon à la date de notification
      const r = calculerAges(F, etat.dateNaissance, referenceAge());
      ['ageAns', 'ageMois', 'ageJours'].forEach(k => poser(k, r && k in r ? r[k] : null));
      if (champs.ageDebutJours) { const d = calculerAges({ ageJours: true }, etat.dateNaissance, etat.dateDebut); poser('ageDebutJours', d ? d.ageJours : null); }
      if (champs.ageDecesJours) { const d = calculerAges({ ageJours: true }, etat.dateNaissance, etat.dateDeces); poser('ageDecesJours', d ? d.ageJours : null); }
      momentDeces(r ? r.ageJours : null);
      // Dates incohérentes : on le signale sous la date de naissance
      const n = champs.dateNaissance;
      if (n) {
        const ancien = n.el.querySelector('.alerte-age'); if (ancien) ancien.remove();
        const msg = schema.id === 'deces_neonatal' && r && r.ageJours > 28 ? 'Plus de 28 jours : vérifiez les dates (décès néonatal : 0 à 28 jours).' : '';
        if (msg) n.el.appendChild(h('span.alerte-age', { style: 'color:var(--rouge);font-size:.85rem' }, msg));
      }
    }

    function champ(f, sec) {
      const wrap = h('div.champ' + (f.w ? '.w' + f.w : ''), { 'data-k': f.k });
      const effacer = () => { wrap.classList.remove('invalide'); const e = wrap.querySelector('.erreur'); if (e) e.remove(); };
      wrap.addEventListener('input', effacer); wrap.addEventListener('change', effacer);
      if (f.t === 'note') { wrap.appendChild(h('p.note', f.l)); return wrap; }
      const lib = h('label', f.l, f.r ? h('span.req', { 'aria-hidden': 'true' }, ' *') : null);
      const id = 'c_' + (ctx.prefixe || '') + f.k;
      let ctrl;
      if (nouveau && f.v !== undefined && f.k && etat[f.k] === undefined) etat[f.k] = valeurDefaut(f.v, ctx);
      switch (f.k === 'arrondissement' ? 'text_arr' : f.t) {
        case 'tel': {
          const net = v => { let n = v.replace(/\D/g, ''); if (n.startsWith('0101') && n.length > 10) n = n.slice(2); return n.slice(0, 10); };
          ctrl = h('input', { id, type: 'tel', inputmode: 'numeric', value: etat[f.k] || '', oninput: e => { e.target.value = net(e.target.value); maj(f.k, e.target.value); },
            onfocus: e => { if (!e.target.value) e.target.value = '01'; },
            onblur: e => { let n = e.target.value; if (n.length === 8 && !n.startsWith('01')) n = '01' + n; if (n === '01') n = ''; e.target.value = n; maj(f.k, n); } });
          break;
        }
        case 'text': ctrl = h('input', { id, type: f.t === 'tel' ? 'tel' : 'text', inputmode: f.t === 'tel' ? 'tel' : null, value: etat[f.k] || '', oninput: e => maj(f.k, e.target.value), onchange: U.CLES_NOM.indexOf(f.k) === -1 ? null : e => { e.target.value = U.nomPropre(e.target.value); maj(f.k, e.target.value); } }); break;
        case 'cim': {
        ctrl = saisieCim(id, etat[f.k] || '', v => maj(f.k, v));
        break;
        }
        case 'number': ctrl = h('input', { id, type: 'number', inputmode: 'decimal', min: f.min, max: f.max, step: f.step || 1, value: etat[f.k] === undefined ? '' : etat[f.k], oninput: e => maj(f.k, e.target.value) }); break;
        case 'date': ctrl = h('input', { id, type: 'date', max: U.today(), value: etat[f.k] || '', onchange: e => maj(f.k, e.target.value) }); break;
        case 'time': ctrl = h('input', { id, type: 'time', value: etat[f.k] || '', onchange: e => maj(f.k, e.target.value) }); break;
        case 'area': ctrl = h('textarea', { id, oninput: e => maj(f.k, e.target.value) }, etat[f.k] || ''); break;
        case 'select': {
          const options = f.src === 'pfaCases' ? (ctx.pfaCases || []).map(c => [c.ID, (c.Patient || 'Sans nom') + ' — ' + U.fmtDate(c.DateNotification) + ' (' + c.ID + ')']) : f.o.map(opt);
          if (f.k === 'aspectLcr' && etat[f.k] && !options.some(o => String(o[0]) === String(etat[f.k]))) options.push([etat[f.k], etat[f.k]]);
          ctrl = h('select', { id, onchange: e => maj(f.k, e.target.value) }, h('option', { value: '' }, '— Choisir —'), options.map(o => h('option', { value: o[0], selected: String(etat[f.k]) === String(o[0]) }, o[1])));
          if (f.src === 'pfaCases' && !options.length) wrap.appendChild(h('p.note', 'Aucun cas de PFA notifié par cette formation sanitaire. Notifiez d’abord le cas index (fiche 09_BJ).'));
          break;
        }
        case 'geoDep':
          ctrl = h('select', { id, onchange: e => { etat[f.k] = e.target.value; const dep = lignes.find(l => l.f.dep === f.k); if (dep) { etat[dep.f.k] = ''; remplirCommunes(dep); } rafraichir(); } },
            h('option', { value: '' }, '— Choisir —'), GEO_BENIN.map(d => h('option', { value: d.d, selected: etat[f.k] === d.d }, d.d)));
          break;
        case 'text_arr': ctrl = h('select', { id, onchange: e => maj(f.k, e.target.value) }); break;
        case 'geoCom': ctrl = h('select', { id, onchange: e => maj(f.k, e.target.value) }); break;
        case 'radio': case 'multi': {
          const multi = f.t === 'multi';
          if (multi && !Array.isArray(etat[f.k])) etat[f.k] = [];
          ctrl = h('div.choix', { role: multi ? 'group' : 'radiogroup', 'aria-label': f.l }, f.o.map(o => {
            const [v, l] = opt(o);
            return h('label', h('input', { type: multi ? 'checkbox' : 'radio', name: 'r_' + f.k, value: v, checked: multi ? etat[f.k].indexOf(v) !== -1 : etat[f.k] === v,
              onchange: e => { if (multi && f.exclusif) { // « Aucun » se coche toujours seul
                const boites = Array.from(e.target.closest('.choix').querySelectorAll('input'));
                if (e.target.checked) boites.forEach(x => { if (x !== e.target && (v === f.exclusif || x.value === f.exclusif)) x.checked = false; });
                maj(f.k, boites.filter(x => x.checked).map(x => x.value));
              } else if (multi && f.unique) { if (e.target.checked) e.target.closest('.choix').querySelectorAll('input').forEach(x => { if (x !== e.target) x.checked = false; }); maj(f.k, e.target.checked ? [v] : []); } else if (multi) { const a = etat[f.k].filter(x => x !== v); if (e.target.checked) a.push(v); maj(f.k, a); } else maj(f.k, v); } }), LIB[l] || l);
          }));
          break;
        }
        case 'ouinon': {
          const non = f.k + 'Non';
          if (!Array.isArray(etat[f.k])) etat[f.k] = [];
          if (!Array.isArray(etat[non])) etat[non] = [];
          const repondre = (o, oui) => {
            const sans = k => etat[k].filter(x => x !== o);
            etat[non] = oui ? sans(non) : sans(non).concat([o]);
            maj(f.k, oui ? sans(f.k).concat([o]) : sans(f.k));
          };
          const radios = [];
          const rangees = f.o.map((o, i) => h('div.oui-non', { role: 'radiogroup', 'aria-label': o }, h('span', o), ['Oui', 'Non'].map(v => {
            const r = h('input', { type: 'radio', name: 'on_' + f.k + '_' + i, value: v, checked: etat[v === 'Oui' ? f.k : non].indexOf(o) !== -1, onchange: () => { repondre(o, v === 'Oui'); effacer(); } });
            if (v === 'Non') radios.push([o, r, i]);
            return h('label', r, v);
          })));
          ctrl = h('div', rangees, h('button.btn.sec.petit', { type: 'button', onclick: () => {
            radios.forEach(([o, r]) => { if (etat[f.k].indexOf(o) === -1 && etat[non].indexOf(o) === -1) { r.checked = true; repondre(o, false); } });
            effacer();
          } }, 'Cocher « Non » pour les lignes restantes'));
          break;
        }
        case 'produits': ctrl = blocProduits(f, effacer); break;
        case 'contacts': {
          if (!Array.isArray(etat[f.k])) etat[f.k] = [];
          const liste = h('div');
          const dessiner = () => {
            liste.innerHTML = '';
            etat[f.k].forEach((c, i) => {
              const saisie = (k, l, type, o) => {
                let e;
                if (o) e = h('select', { onchange: () => { c[k] = e.value; if (k === 'lien' || k === 'pays') dessiner(); } }, h('option', { value: '' }, '— Choisir —'), o.map(x => h('option', { value: x, selected: c[k] === x }, x)));
                else e = h('input', { type: type || 'text', min: 0, value: c[k] === undefined ? '' : c[k], oninput: () => { if (type === 'tel') e.value = e.value.replace(/\D/g, '').slice(0, 10); c[k] = e.value; } });
                return h('div.champ', h('label', l), e);
              };
              if (!Array.isArray(c.types)) c.types = [];
              const hors = c.commune === 'Hors Bénin';
              // Commune de résidence : elle décide de la liste des arrondissements (ou du pays, hors du Bénin)
              const commune = saisie('commune', 'Commune de résidence', null, GEO_BENIN.reduce((l, d) => l.concat(d.c), []).sort().concat(['Hors Bénin']));
              commune.querySelector('select').addEventListener('change', () => { ['arrondissement', 'pays', 'paysAutre'].forEach(k => delete c[k]); if (c.commune === 'Hors Bénin' || hors) delete c.tel; dessiner(); });
              const arrondissements = ((DECOUPAGE[c.commune] || {}).a || []).slice();
              if (c.arrondissement && arrondissements.indexOf(c.arrondissement) === -1) arrondissements.push(c.arrondissement);
              const lieu = hors ? [saisie('pays', 'Pays', null, FS.PAYS_ETR), c.pays === 'Autre pays' ? saisie('paysAutre', 'Nom du pays') : null, saisie('arrondissement', 'Ville / localité')]
                : [saisie('arrondissement', c.commune ? 'Arrondissement' : 'Arrondissement (choisir d’abord la commune)', null, arrondissements)];
              // Téléphone : « 01 » déjà écrit pour le Bénin
              const tel = h('input', { type: 'tel', inputmode: hors ? 'tel' : 'numeric', value: c.tel || (hors ? '' : '01'),
                oninput: e => { let n = e.target.value.replace(hors ? /[^\d+]/g : /\D/g, ''); if (!hors && n.startsWith('0101') && n.length > 10) n = n.slice(2); n = n.slice(0, hors ? 16 : 10); e.target.value = n; c.tel = !hors && n === '01' ? '' : n; },
                onblur: e => { let n = e.target.value; if (!hors && n.length === 8 && !n.startsWith('01')) n = '01' + n; if (!hors && !n) n = '01'; e.target.value = n; c.tel = !hors && n === '01' ? '' : n; } });
              liste.appendChild(h('div.contact',
                h('div.contact-titre', h('b', 'Contact n° ' + (i + 1)), h('button.btn.danger.petit', { type: 'button', onclick: () => { etat[f.k].splice(i, 1); dessiner(); compter(); } }, 'Retirer')),
                h('div.grille', saisie('nom', 'Nom et prénom *'), saisie('age', 'Âge (ans)', 'number'), saisie('sexe', 'Sexe *', null, ['M', 'F']), h('div.champ', h('label', 'Téléphone'), tel),
                  commune, lieu,
                  saisie('lien', 'Lien avec le patient *', null, f.liens), c.lien === 'Autre' ? saisie('lienAutre', 'Autre lien (précisez)') : null, saisie('jours', 'Dernier contact : il y a (jours) *', 'number')),
                h('div.champ', h('span.lib', 'Type(s) de contact *'), h('div.choix', f.types.map(t => h('label', h('input', { type: 'checkbox', checked: c.types.indexOf(t) !== -1, onchange: e => { c.types = c.types.filter(x => x !== t); if (e.target.checked) c.types.push(t); if (t === 'Autre') dessiner(); } }), t)))),
                c.types.indexOf('Autre') !== -1 ? saisie('typeAutre', 'Autre type de contact (précisez)') : null));
            });
          };
          // Le nombre de contacts suit la liste dès qu'elle est remplie
          const compter = () => {
            const l = lignes.find(x => x.f.k === 'nbContacts'), e = l && l.el.querySelector('input'); if (!e) return;
            e.readOnly = !!etat[f.k].length; if (etat[f.k].length) etat.nbContacts = e.value = etat[f.k].length;
          };
          dessiner(); setTimeout(compter, 0);
          ctrl = h('div', h('p.note', 'À remplir après la notification, au fur et à mesure du recensement.'), liste, h('div.barre',
            h('button.btn.sec', { type: 'button', onclick: () => { etat[f.k].push({ types: [] }); dessiner(); compter(); effacer(); } }, 'Ajouter un contact'),
            h('button.btn.sec', { type: 'button', onclick: () => { const d = donneesVisibles(); if (!d.contacts) return U.toast('Ajoutez d’abord un contact.', true); Impression.contacts(d, ctx); } }, 'Liste des contacts (PDF)')));
          break;
        }
        case 'gps': {
          if (schema.id === 'pfa') {
            const auto = {}, cases = {};
            FS.completerGps(etat, auto);
            const afficher = sauf => Object.keys(cases).forEach(k => { if (k !== sauf) cases[k].value = etat[k] || ''; });
            const saisir = (k, v) => { etat[k] = v; FS.completerGps(etat, auto, k); afficher(k); maj(k, etat[k]); };
            const creer = (k, ex) => (cases[k] = h('input', { type: 'text', 'data-gps': k, placeholder: ex, value: etat[k] || '', 'aria-label': ex, oninput: e => saisir(k, e.target.value) }));
            const colonne = (titre, k, exD, exG) => h('div', { style: 'display:grid;gap:6px;align-content:start' }, h('span', titre), creer(k, exD), creer(k + 'Dms', exG));
            ctrl = h('div', h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px' },
              colonne('Longitude', 'gpsLon', 'Décimale : 2.3912', 'Degrés : 2°23\'28" E'), colonne('Latitude', 'gpsLat', 'Décimale : 6.3654', 'Degrés : 6°21\'55" N')),
              h('button.btn.sec', { type: 'button', style: 'margin-top:8px', onclick: () => {
                if (!navigator.geolocation) return U.toast('La position n’est pas disponible sur cet appareil.', true);
                navigator.geolocation.getCurrentPosition(p => { etat.gpsLonDms = etat.gpsLatDms = ''; saisir('gpsLon', p.coords.longitude.toFixed(6)); saisir('gpsLat', p.coords.latitude.toFixed(6)); afficher(); }, () => U.toast('Position refusée ou indisponible.', true), { enableHighAccuracy: true, timeout: 15000 });
              } }, 'Ma position'));
            break;
          }
          const lon = h('input', { type: 'text', placeholder: 'Longitude (2,3912 ou 2°23\'28" E)', value: etat.gpsLon || '', oninput: e => maj('gpsLon', e.target.value), 'aria-label': 'Longitude' });
          const lat = h('input', { type: 'text', placeholder: 'Latitude (6,3654 ou 6°21\'55" N)', value: etat.gpsLat || '', oninput: e => maj('gpsLat', e.target.value), 'aria-label': 'Latitude' });
          ctrl = h('div', { style: 'display:grid;grid-template-columns:1fr 1fr auto;gap:8px' }, lon, lat,
            h('button.btn.sec', { type: 'button', onclick: () => {
              if (!navigator.geolocation) return U.toast('La position n’est pas disponible sur cet appareil.', true);
              navigator.geolocation.getCurrentPosition(p => { lon.value = etat.gpsLon = p.coords.longitude.toFixed(6); lat.value = etat.gpsLat = p.coords.latitude.toFixed(6); }, () => U.toast('Position refusée ou indisponible.', true), { enableHighAccuracy: true, timeout: 15000 });
            } }, 'Ma position'));
          break;
        }
        case 'matrix': {
          if (!etat[f.k] || typeof etat[f.k] !== 'object') etat[f.k] = {};
          ctrl = h('div.defil', h('table.matrice', h('thead', h('tr', h('th', ''), f.cols.map(c => h('th', c.l)))),
            h('tbody', f.rows.map(r => h('tr', h('th', r), f.cols.map(c => h('td', h('select', { 'aria-label': r + ' — ' + c.l, onchange: e => { (etat[f.k][r] = etat[f.k][r] || {})[c.k] = e.target.value; } },
              h('option', { value: '' }, '—'), c.o.map(o => h('option', { value: o, selected: ((etat[f.k][r] || {})[c.k]) === o }, o))))))))));
          break;
        }
        case 'table': {
          if (!Array.isArray(etat[f.k])) etat[f.k] = [];
          const lignesTab = Array.from({ length: f.nb || 5 }, (_, i) => i);
          ctrl = h('div.defil', h('table.matrice.saisie-tableau', h('thead', h('tr', h('th', 'N°'), f.cols.map(c => h('th', c.l)))),
            h('tbody', lignesTab.map(i => h('tr', h('th', String(i + 1)), f.cols.map(c => h('td', h('input', { type: c.type || 'text', 'aria-label': c.l + ' — ligne ' + (i + 1), value: (etat[f.k][i] || {})[c.k] || '',
              oninput: e => { (etat[f.k][i] = etat[f.k][i] || {})[c.k] = e.target.value; }, onchange: e => { (etat[f.k][i] = etat[f.k][i] || {})[c.k] = e.target.value; } }))))))));
          break;
        }
        default: ctrl = h('input', { id, type: 'text' });
      }
      if (f.t === 'radio' || f.t === 'multi' || f.t === 'gps' || f.t === 'matrix' || f.t === 'table' || f.t === 'ouinon' || f.t === 'contacts' || f.t === 'produits') { lib.removeAttribute('for'); lib.className = 'lib'; } else lib.setAttribute('for', id);
      wrap.append(lib, ctrl);
      return wrap;
    }

    function remplirCommunes(l) {
      const sel = l.el.querySelector('select'), dep = GEO_BENIN.find(d => d.d === etat[l.f.dep]);
      sel.innerHTML = '';
      sel.appendChild(h('option', { value: '' }, dep ? '— Choisir —' : '— Choisir d’abord le département —'));
      const groupes = {};
      (dep ? dep.c : []).forEach(c => { const z = (DECOUPAGE[c] || {}).z || 'Zone non renseignée'; (groupes[z] = groupes[z] || []).push(c); });
      Object.keys(groupes).sort().forEach(z => sel.appendChild(h('optgroup', { label: 'ZS ' + z }, groupes[z].map(c => h('option', { value: c, selected: etat[l.f.k] === c }, c)))));
      if (dep && etat[l.f.k] && dep.c.indexOf(etat[l.f.k]) === -1) etat[l.f.k] = '';
    }

    const sections = schema.sections.map(sec => {
      const grille = h('div.grille');
      sec.champs.forEach(f => { const el = champ(f, sec); lignes.push({ f, sec, el }); grille.appendChild(el); });
      const noeud = sec.repli ? h('details.section', h('summary', sec.titre + ' (facultatif)'), grille) : h('section.section', h('h2', sec.titre), grille);
      racine.appendChild(noeud);
      return { sec, noeud };
    });
    lignes.filter(l => l.f.t === 'geoCom').forEach(remplirCommunes);
    ages();
    deduire();
    delai(true);
    chrono();

    function rafraichir() {
      lignes.filter(l => l.f.k === 'arrondissement').forEach(l => {
        const com = etat.comResidence || '', sel = l.el.querySelector('select');
        if (!sel || sel.dataset.com === com) return;
        if (sel.dataset.com !== undefined) etat.arrondissement = ''; // la commune a changé
        sel.dataset.com = com; sel.innerHTML = '';
        const liste = ((DECOUPAGE[com] || {}).a || []).slice();
        if (etat.arrondissement && liste.indexOf(etat.arrondissement) === -1) liste.push(etat.arrondissement);
        sel.appendChild(h('option', { value: '' }, com ? '— Choisir —' : '— Choisir d’abord la commune —'));
        liste.forEach(a => sel.appendChild(h('option', { value: a, selected: etat.arrondissement === a }, a)));
      });
      sections.forEach(s => {
        s.noeud.hidden = !FS.cond(s.sec.si, etat) || !s.sec.champs.some(f => f.t !== 'note' && FS.cond(f.si, etat));
      });
      lignes.forEach(l => { l.el.hidden = !FS.cond(l.f.si, etat); const etoile = typeof l.f.r === 'function' && l.el.querySelector('.req'); if (etoile) etoile.hidden = !l.f.r(etat); });
    }
    rafraichir();
    pfaAuto();
    chrono(); // fiche rouverte : les incohérences déjà enregistrées s'affichent tout de suite

    function donneesVisibles() {
      const out = {};
      lignes.forEach(l => {
        if (l.f.t === 'note' || !FS.cond(l.sec.si, etat) || !FS.cond(l.f.si, etat)) return;
        const cles = l.f.t === 'gps' ? (schema.id === 'pfa' ? ['gpsLon', 'gpsLat', 'gpsLonDms', 'gpsLatDms'] : ['gpsLon', 'gpsLat']) : l.f.t === 'ouinon' ? [l.f.k, l.f.k + 'Non'] : [l.f.k];
        cles.forEach(k => {
          let v = etat[k];
          if (l.f.t === 'contacts') v = (v || []).filter(c => Object.keys(c).some(x => [].concat(c[x]).join('').trim()));
          // un bloc où seule la date de début automatique est remplie ne compte pas
          if (l.f.t === 'produits') v = (v || []).filter(p => Object.keys(p).some(x => x !== 'debut' && [].concat(p[x]).join('').trim())).map(p => {
            const o = Object.assign({}, p);
            if (o.type !== 'Vaccin') ['stade', 'lieuVaccination'].forEach(x => delete o[x]);
            if (L_INJ.indexOf(o.voie) === -1) delete o.siteInjection;
            if (o.siteInjection !== 'Autre') delete o.siteAutre;
            if (o.type !== 'Plante médicinale') delete o.parties;
            return o; });
          if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return;
          if (l.f.t === 'number' && isFinite(Number(v))) v = Number(v);
          if (l.f.t === 'table') { const rows = (v || []).map(r => { const o = {}; Object.keys(r || {}).forEach(x => { if (String(r[x] || '').trim()) o[x] = String(r[x]).trim(); }); return o; }).filter(r => Object.keys(r).length); if (!rows.length) return; v = rows; }
          if (l.f.t === 'matrix') { const o = {}; Object.keys(v).forEach(r => { const c = {}; Object.keys(v[r]).forEach(x => { if (v[r][x]) c[x] = v[r][x]; }); if (Object.keys(c).length) o[r] = c; }); if (!Object.keys(o).length) return; v = o; }
          out[k] = typeof v === 'string' ? v.trim() : v;
        });
      });
      if (etat.dateEstimee && out.dateNaissance) out.dateEstimee = 'Oui';
      if (schema.id === 'fhv' && FS.estHopital((ctx.fs || {}).Type)) out.labHopital = 'Oui';
      if (schema.completer) schema.completer(out);
      return out;
    }

    function valider() {
      const d = donneesVisibles();
      lignes.forEach(l => { l.el.classList.remove('invalide'); const e = l.el.querySelector('.erreur'); if (e) e.remove(); });
      const manque = FS.manquantsDetail(schema.id, d);
      manque.forEach(m => {
        const l = lignes.find(x => x.f.k === m.k || (x.f.t === 'gps' && /^gps/.test(m.k)));
        if (l) { l.el.classList.add('invalide'); if (!m.chrono) l.el.appendChild(h('span.erreur', m.erreur ? m.l : 'À renseigner')); }
        if (m.k === 'ageAns') ['dateNaissance', 'ageAns'].forEach(k => { const x = lignes.find(y => y.f.k === k); if (x) x.el.classList.add('invalide'); });
      });
      chrono();
      return { donnees: d, manque };
    }

    function allerAuPremierEnDefaut() {
      const el = racine.querySelector('.champ.invalide'); if (!el) return;
      const det = el.closest('details'); if (det) det.open = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const i = el.querySelector('input,select,textarea'); if (i) i.focus({ preventScroll: true });
    }
    return { el: racine, valider, allerAuPremierEnDefaut, donnees: donneesVisibles };
  }

  return { render };
})();
