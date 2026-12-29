/* Investigations (RCSE) : regroupe plusieurs cas, photos et documents ; rapport d'investigation imprimable. */
const Investigation = (function () {
  'use strict';
  const { h } = U;
  const MAX_DOC = 4500000;

  const lireBase64 = fichier => new Promise((res, rej) => { const l = new FileReader(); l.onerror = () => rej(new Error('Lecture impossible.')); l.onload = () => res(String(l.result).split(',')[1]); l.readAsDataURL(fichier); });
  // Réduit une photo (1280 px max, JPEG) avant l'envoi
  const nomInv = e => U.nomPdf('Rapport d’investigation', e.DateDebut ? U.semaineEpi(String(e.DateDebut).slice(0, 10)) : { annee: e.Annee, semaine: '' });
  function reduirePhoto(fichier) {
    return new Promise((res, rej) => {
      const l = new FileReader(); l.onerror = () => rej(new Error('Lecture impossible.'));
      l.onload = () => { const img = new Image(); img.onerror = () => rej(new Error('Image invalide.'));
        img.onload = () => { const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.8).split(',')[1]); };
        img.src = l.result; };
      l.readAsDataURL(fichier);
    });
  }
  const cacheFichiers = {};
  async function chargerFichier(invId, f) {
    const cle = invId + f.id;
    if (!cacheFichiers[cle]) cacheFichiers[cle] = await U.appel('getFichierInv', { id: invId, fichierId: f.id });
    return cacheFichiers[cle];
  }
  function telecharger(r) { const bin = atob(r.base64), oct = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) oct[i] = bin.charCodeAt(i); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([oct], { type: r.mime })); a.download = r.nom; document.body.appendChild(a); a.click(); a.remove(); }

  // ---------------------------------------------------------------- Liste
  // Rapport de transmission : preuve de la date et de l'heure du premier envoi au département
  function rapportTransmission(i) {
    const lignes = [['Investigation', i.Titre], ['Affection', i.Maladie || '—'], ['Zone sanitaire', i.ZoneSanitaire || '—'], ['Département', i.Departement || '—'], ['Commune', i.Commune || '—'],
      ['Référence', i.ID], ['Première transmission', Rapport.dateHeure(i.DateTransmission)], ['Transmis par', i.TransmisPar]];
    Impression.canevas(h('div', { style: 'font-family:Arial;padding:24px' }, h('h2', { style: 'text-align:center' }, 'RAPPORT DE TRANSMISSION'),
      h('p', { style: 'text-align:center' }, 'Rapport d’investigation transmis au niveau départemental'),
      h('table', { style: 'width:100%;border-collapse:collapse' }, h('tbody', lignes.map(l => h('tr', h('th', { style: 'border:1px solid #000;padding:8px;text-align:left' }, l[0]), h('td', { style: 'border:1px solid #000;padding:8px' }, String(l[1])))))))); 
  }
  const boutonBordereau = i => h('button.btn.sec.petit', { type: 'button', onclick: () => rapportTransmission(i) }, 'Rapport de transmission');
  async function transmettre(i, zone) {
    if (!await U.confirmer('Transmettre « ' + i.Titre + ' » au département ? La date et l’heure seront enregistrées.', 'Transmettre')) return;
    try { await U.appel('transmettreInv', { id: i.ID }); await liste(zone); } catch (x) { U.toast(x.message, true); }
  }

  async function liste(zone) {
    const { investigations } = await U.appel('listInvestigations', {});
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Investigations'), h('p', 'Une investigation peut regrouper plusieurs cas d’un même arrondissement, avec photos et documents.')), h('a.btn', { href: '#/investigation/new' }, 'Nouvelle investigation')),
      investigations.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Titre', 'Affection', 'Lieu', 'Cas', 'Fichiers', 'État', ''].map(t => h('th', t)))),
        h('tbody', investigations.map(i => h('tr', h('td', h('b', i.Titre)), h('td', i.Maladie || '—'), h('td', [i.Arrondissement, i.Commune].filter(Boolean).join(', ') || '—'), h('td', String(i.NbCas)), h('td', String(i.NbFichiers)),
          h('td', i.Statut === 'Clôturée' ? h('span.badge.vert', 'Clôturée') : h('span.badge.ocre', 'En cours')), h('td.droite', h('a.btn.sec.petit', { href: '#/investigation/' + i.ID }, 'Ouvrir'), ' ',
            i.DateTransmission ? boutonBordereau(i) : U.Session.get().user.Portee === 'ZONE' ? h('button.btn.petit', { type: 'button', onclick: () => transmettre(i, zone) }, 'Transmettre au département') : null)))))) : h('div.carte.vide', 'Aucune investigation.'));
  }

  // ---------------------------------------------------------------- Rapport d'investigation (canevas ANSSP/DSER/SSIM)
  async function photosDe(e) {
    const photos = [];
    for (const f of (e.Fichiers || []).filter(x => x.categorie === 'photo')) { try { const r = await chargerFichier(e.ID, f); photos.push({ nom: f.nom, src: 'data:' + r.mime + ';base64,' + r.base64 }); } catch (x) { /* ignorée */ } }
    return photos;
  }
  // Données du canevas. Les textes générés ne sont conservés que s'ils ont été modifiés à la main (d.edite).
  function donneesInitiales(e) {
    const brut = e.Donnees && typeof e.Donnees === 'object' ? e.Donnees : {};
    const ancien = !('edite' in brut);            // enregistré avant la génération automatique des textes
    const d = brut;
    ['equipe', 'localites', 'actions', 'temps', 'signes'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    ['casIndex', 'classif', 'vaccin', 'sexe', 'age', 'eval', 'txt', 'edite', 'constats', 'mesuresCochees', 'recherche'].forEach(k => { if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {}; });
    if (ancien) [['intro', e.Contexte], ['objectifs', ''], ['methodes', ''], ['interpretation', e.Conclusion], ['mesures', e.Mesures]].forEach(x => { const v = typeof brut[x[0]] === 'string' ? brut[x[0]] : x[1]; if (v) { d.txt[x[0]] = v; d.edite[x[0]] = true; } });
    ['intro', 'objectifs', 'methodes', 'interpretation'].forEach(k => { if (typeof d[k] === 'string') delete d[k]; });
    return d;
  }

  // ---------------------------------------------------------------- Éditeur
  const ONGLETS = [['id', '1. Identification'], ['cas', '2. Cas'], ['constats', '3. Constats'], ['mesures', '4. Mesures prises'], ['res', '5. Résultats'], ['eval', '6. Auto-évaluation'], ['textes', '7. Textes et conclusion'], ['fichiers', '8. Photos et documents'], ['apercu', 'Aperçu du canevas']];
  const SEM = Array.from({ length: 53 }, (_, i) => i + 1);

  async function editeur(zone, id) {
    const nouveau = id === 'new', user = U.Session.get().user;
    let e = { ID: '', Titre: '', Maladie: '', Annee: U.semaineEpi(U.today()).annee, Statut: 'En cours', Departement: '', Commune: '', Arrondissement: '', Localite: '', DateDebut: '', DateFin: '', Contexte: '', Constats: '', Mesures: '', Conclusion: '', FicheIds: [], Fichiers: [], Donnees: {} };
    let fiches = [];
    if (!nouveau) { const r = await U.appel('getInvestigation', { id }); e = r.investigation; fiches = r.fiches; }
    const d = donneesInitiales(e);
    const cache = {}; fiches.forEach(f => { cache[f.ID] = f; });
    let onglet = (window.__invOnglet && !nouveau) ? window.__invOnglet : 'id';
    const panneau = h('div.inv-panneau'), nav = h('div.onglets', { role: 'tablist' });
    const refs = {};   // textes générés : { clé: { ta, badge } }

    // --- textes générés automatiquement (modifiables)
    const ctx = () => InvTexte.contexte(e, d, fiches);
    function majTextes() {
      const C = ctx();
      Object.keys(refs).forEach(k => { const r = refs[k]; if (!r.ta.isConnected) { delete refs[k]; return; } const ed = !!d.edite[k]; if (!ed) r.ta.value = InvTexte.generer(k, C); r.badge.textContent = ed ? 'Modifié à la main' : 'Généré automatiquement'; r.badge.className = 'badge ' + (ed ? 'ocre' : 'vert'); r.btn.hidden = !ed; });
    }
    function texteAuto(k, lib, rows, aide) {
      const ta = h('textarea', { rows: rows || 6, oninput: ev => { d.edite[k] = true; d.txt[k] = ev.target.value; refs[k].badge.textContent = 'Modifié à la main'; refs[k].badge.className = 'badge ocre'; refs[k].btn.hidden = false; } }, InvTexte.effectif(k, ctx()));
      const badge = h('span.badge'), btn = h('button.btn.sec.petit', { type: 'button', onclick: () => { delete d.edite[k]; delete d.txt[k]; majTextes(); } }, 'Régénérer');
      refs[k] = { ta, badge, btn }; setTimeout(majTextes, 0);
      return h('div.champ.w4', h('label', lib, ' ', badge, ' ', btn), aide ? h('span.note', aide) : null, ta);
    }
    let mt; panneau.addEventListener('input', () => { clearTimeout(mt); mt = setTimeout(majTextes, 200); }); panneau.addEventListener('change', () => { clearTimeout(mt); mt = setTimeout(majTextes, 100); });

    // --- fabriques de champs
    const lier = (obj, k, lib, o) => { o = o || {}; return h('div.champ' + (o.w ? '.w' + o.w : ''), h('label', lib), h('input', { type: o.type || 'text', value: obj[k] === undefined ? '' : obj[k], placeholder: o.ph || '', min: o.type === 'number' ? 0 : undefined, list: o.list, oninput: ev => { obj[k] = ev.target.value; if (o.apres) o.apres(); } })); };
    const zoneTxt = (obj, k, lib, aide, rows) => h('div.champ.w4', h('label', lib), aide ? h('span.note', aide) : null, h('textarea', { rows: rows || 5, oninput: ev => { obj[k] = ev.target.value; } }, obj[k] || ''));
    const oui = (obj, k, lib) => h('div.champ', h('label', lib), h('div.choix', ['Oui', 'Non'].map(x => h('label', h('input', { type: 'radio', name: 'r_' + k, checked: obj[k] === x, onchange: () => { obj[k] = x; } }), x)), h('label', h('input', { type: 'radio', name: 'r_' + k, checked: !obj[k], onchange: () => { obj[k] = ''; } }), 'Non renseigné')));
    const bloc = (titre, ...contenu) => h('section.carte', h('h2', titre), ...contenu);
    const grille = (...c) => h('div.grille', ...c);
    function tableauLignes(arr, cols, ajout, redessiner, pre) {
      const corps = h('tbody');
      const dessiner = () => {
        corps.innerHTML = '';
        arr.forEach((l, i) => corps.appendChild(h('tr', cols.map(c => h('td', h('input', { type: c[2] || 'text', value: l[c[0]] === undefined ? '' : l[c[0]], 'aria-label': c[1], oninput: ev => { l[c[0]] = ev.target.value; } }))), h('td', h('button.btn.sec.petit', { type: 'button', title: 'Retirer la ligne', onclick: () => { arr.splice(i, 1); (redessiner || dessiner)(); } }, '✕')))));
        if (!arr.length) corps.appendChild(h('tr', h('td', { colspan: cols.length + 1, class: 'muet' }, 'Aucune ligne.')));
      };
      dessiner();
      return h('div', h('div.defil.saisie-tableau', h('table.liste', h('thead', h('tr', cols.map(c => h('th', c[1])), h('th'))), corps)), h('div.barre', { style: 'margin-top:8px' }, h('button.btn.sec.petit', { type: 'button', onclick: () => { arr.push({}); (redessiner || dessiner)(); } }, ajout), pre || null));
    }
    // cases à cocher : items = [{id,l}], coche = objet {id:true}
    const cases = (items, coche) => h('div.liste-cases', items.map(i => h('label.case-inv', h('input', { type: 'checkbox', checked: !!coche[i.id], onchange: ev => { if (ev.target.checked) coche[i.id] = true; else delete coche[i.id]; } }), h('span', i.l))));

    // --- 1. Identification
    function pId() {
      const moi = ((user.Prenom || '') + ' ' + (user.Nom || '')).trim();
      return h('div',
        bloc('Page de couverture', h('p.note', 'Ces informations se remplissent aussi automatiquement à partir des cas cochés (onglet 2).'), grille(lier(e, 'Titre', 'Titre de l’investigation', { w: 2, ph: 'Facultatif : généré à partir de la maladie et du lieu' }), lier(e, 'Maladie', 'Maladie / affection', { w: 2 }), lier(e, 'Departement', 'Département (Direction départementale de la santé)'), lier(d, 'zoneSanitaire', 'Zone sanitaire'), lier(e, 'Commune', 'Commune'), lier(e, 'Arrondissement', 'Arrondissement'), lier(e, 'Localite', 'Localité de l’investigation (village, quartier)', { w: 2 }), lier(d, 'dateRapport', 'Date du rapport', { type: 'date' }),
          h('div.champ', h('label', 'État'), h('select', { onchange: ev => { e.Statut = ev.target.value; } }, ['En cours', 'Clôturée'].map(x => h('option', { value: x, selected: e.Statut === x }, x)))))),
        bloc('Identification', grille(zoneTxt(d, 'description', 'Titre / description (notamment la maladie ou l’affection faisant l’objet de l’enquête)', null, 2), lier(e, 'DateDebut', 'Période de l’investigation : du', { type: 'date' }), lier(e, 'DateFin', 'au', { type: 'date' }), lier(e, 'Annee', 'Année', { type: 'number' }), lier(d, 'lieu', 'Lieu (village, quartier, zone, département)', { w: 4, ph: 'Laissez vide pour composer automatiquement' }), zoneTxt(d, 'resume', 'Résumé exécutif', null, 6))),
        bloc('Équipe d’investigation', h('p.note', 'Ces personnes figurent dans le rapport et dans le tableau de signatures.'), tableauLignes(d.equipe, [['nom', 'Nom et prénoms'], ['qualification', 'Qualification'], ['structure', 'Structure']], 'Ajouter un membre', pId_redessiner, h('button.btn.sec.petit', { type: 'button', onclick: () => { if (!d.equipe.some(m => m.nom === moi)) { d.equipe.unshift({ nom: moi, qualification: user.Qualification || '' }); dessinerPanneau(); } } }, 'M’ajouter'))));
    }
    const pId_redessiner = () => dessinerPanneau();

    // --- 2. Cas : filtre par maladie et par semaines d'enregistrement, cases à cocher
    let chargees = null, filtre = { annee: e.Annee, maladie: e.Maladie || '', s1: '', s2: '', q: '' };
    const dateRef = f => (f.Data && f.Data.DateDebut) || f.DateNotification;
    const plusFrequent = arr => { const c = {}; arr.filter(Boolean).forEach(x => { c[x] = (c[x] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || ''; };
    function appliquerCas(force) {
      const f = fiches.filter(x => x.Statut !== 'Exclu'); if (!f.length) return;
      const mettre = (obj, k, v) => { if (v && (force || !obj[k])) obj[k] = v; };
      mettre(e, 'Maladie', plusFrequent(f.map(x => x.Maladie))); mettre(e, 'Departement', plusFrequent(f.map(x => x.Departement))); mettre(e, 'Commune', plusFrequent(f.map(x => x.Commune)));
      mettre(d, 'zoneSanitaire', plusFrequent(f.map(x => x.ZoneSanitaire))); mettre(e, 'Localite', plusFrequent(f.map(x => x.Data && x.Data.Village))); mettre(e, 'Arrondissement', plusFrequent(f.map(x => x.Data && x.Data.Arrondissement)));
      const ds = f.map(x => String(dateRef(x) || '').slice(0, 10)).filter(Boolean).sort(); mettre(e, 'DateDebut', ds[0]); mettre(e, 'DateFin', ds[ds.length - 1]);
    }
    function majSelection() { fiches = e.FicheIds.map(i => cache[i]).filter(Boolean); appliquerCas(false); majTextes(); }
    function pCas() {
      const corps = h('div'), compteur = h('b'), maladies = h('select', { 'aria-label': 'Maladie', onchange: ev => { filtre.maladie = ev.target.value; if (filtre.maladie && !e.Maladie) e.Maladie = filtre.maladie; dessiner(); } });
      const visibles = () => (chargees || []).filter(f => (!filtre.maladie || f.Maladie === filtre.maladie) && (!filtre.s1 || Number(f.Semaine) >= Number(filtre.s1)) && (!filtre.s2 || Number(f.Semaine) <= Number(filtre.s2)) && (!filtre.q || U.norm([f.Patient, f.FSNom, f.ID].join(' ')).indexOf(U.norm(filtre.q)) !== -1)).sort((a, b) => String(dateRef(a)).localeCompare(String(dateRef(b))));
      function dessiner() {
        compteur.textContent = e.FicheIds.length + ' cas cochés';
        maladies.innerHTML = ''; maladies.appendChild(h('option', { value: '' }, 'Toutes les maladies'));
        (chargees || []).map(f => f.Maladie).filter((x, i, t) => x && t.indexOf(x) === i).sort().forEach(m => maladies.appendChild(h('option', { value: m, selected: filtre.maladie === m }, m)));
        const l = visibles(); corps.innerHTML = '';
        if (!chargees) { corps.appendChild(h('p.chargement', 'Chargement des cas…')); return; }
        const horsListe = e.FicheIds.filter(i => !l.some(f => f.ID === i));
        corps.append(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['', 'Semaine', 'Début', 'Maladie', 'Patient', 'Sexe', 'Âge', 'Formation sanitaire', 'Statut'].map(t => h('th', t)))),
          h('tbody', l.map(f => h('tr', h('td', h('input', { type: 'checkbox', 'aria-label': 'Cocher ' + (f.Patient || f.ID), checked: e.FicheIds.indexOf(f.ID) !== -1, onchange: ev => { if (ev.target.checked) { if (e.FicheIds.indexOf(f.ID) === -1) e.FicheIds.push(f.ID); } else e.FicheIds = e.FicheIds.filter(x => x !== f.ID); majSelection(); compteur.textContent = e.FicheIds.length + ' cas cochés'; } })),
            h('td', 'S' + f.Semaine), h('td', U.fmtDate(dateRef(f))), h('td', f.Maladie || '—'), h('td', f.Patient || '—'), h('td', f.Sexe || ''), h('td', f.AgeAns === '' || f.AgeAns === undefined ? '' : (Number(f.AgeAns) < 1 ? Math.round(Number(f.AgeAns) * 12) + ' m' : Math.floor(Number(f.AgeAns)) + ' a')), h('td', f.FSNom + (f.Commune ? ' (' + f.Commune + ')' : '')), h('td', f.Statut + (f.Deces === 'Oui' ? ' / décès' : ''))))))) : h('div.carte.vide', 'Aucun cas ne correspond à ces filtres.'),
          horsListe.length ? h('p.note', horsListe.length + ' cas rattachés n’apparaissent pas avec ces filtres (ils restent comptés). ', h('button.btn.sec.petit', { type: 'button', onclick: () => { e.FicheIds = e.FicheIds.filter(i => l.some(f => f.ID === i)); majSelection(); dessiner(); } }, 'Retirer ces cas')) : null);
      }
      async function charger() {
        chargees = null; dessiner();
        try { const r = await U.appel('listFiches', { annee: filtre.annee, limite: 3000, avecData: true }); chargees = r.fiches; chargees.forEach(f => { cache[f.ID] = f; }); }
        catch (x) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', x.message)); return; }
        majSelection(); dessiner();
      }
      const toutCocher = oui_ => { const ids = visibles().map(f => f.ID); if (oui_) ids.forEach(i => { if (e.FicheIds.indexOf(i) === -1) e.FicheIds.push(i); }); else e.FicheIds = e.FicheIds.filter(i => ids.indexOf(i) === -1); majSelection(); dessiner(); };
      const sel = (k, lib) => h('select', { 'aria-label': lib, onchange: ev => { filtre[k] = ev.target.value; dessiner(); } }, h('option', { value: '' }, lib), SEM.map(s => h('option', { value: s, selected: String(filtre[k]) === String(s) }, 'S' + s)));
      const an = h('select', { 'aria-label': 'Année', onchange: ev => { filtre.annee = ev.target.value; charger(); } }, [0, 1, 2].map(i => U.semaineEpi(U.today()).annee - i).map(a => h('option', { value: a, selected: String(filtre.annee) === String(a) }, a)));
      charger();
      return h('div',
        h('div.alerte', 'Les cas ont déjà été notifiés par les formations sanitaires. Choisissez la maladie, la période (semaines d’enregistrement) puis cochez les cas concernés : leurs informations (âge, sexe, signes, vaccination, lieu, dates) alimentent automatiquement le rapport.'),
        h('div.carte', h('div.barre', { style: 'margin-bottom:10px' }, an, maladies, h('span.muet.petit', 'Semaines :'), sel('s1', 'De'), sel('s2', 'À'), h('input', { type: 'search', placeholder: 'Patient, formation sanitaire…', style: 'max-width:220px', oninput: ev => { filtre.q = ev.target.value; clearTimeout(pCas.t); pCas.t = setTimeout(dessiner, 250); } }), compteur),
          h('div.barre', { style: 'margin-bottom:10px' }, h('button.btn.sec.petit', { type: 'button', onclick: () => toutCocher(true) }, 'Tout cocher (liste affichée)'), h('button.btn.sec.petit', { type: 'button', onclick: () => toutCocher(false) }, 'Tout décocher'), h('button.btn.sec.petit', { type: 'button', onclick: () => { appliquerCas(true); U.toast('Couverture remplie à partir des cas cochés.'); } }, 'Remplir la couverture depuis les cas')), corps));
    }

    // --- 3. Constats
    function pConstats() {
      const m = e.Maladie, fam = InvTexte.famille(m), r = d.recherche;
      return h('div',
        h('div.alerte', 'Cochez ce qui a été constaté sur le terrain : ce sont des informations qui ne figurent pas dans les fiches de notification. Le texte « Constats de l’investigation » est généré à partir de vos choix.'),
        bloc('Définition de cas et recherche active', grille(zoneTxt(d, 'definitionCas', 'Définition de cas utilisée', InvTexte.DEF_CAS[fam] ? 'Si vide, la définition standard est utilisée : ' + InvTexte.DEF_CAS[fam] : null, 2), lier(r, 'casAdd', 'Cas additionnels trouvés (recherche active)', { type: 'number' }), lier(r, 'echantillons', 'Échantillons prélevés', { type: 'number' }), lier(r, 'positifs', 'Échantillons positifs', { type: 'number' }))),
        ...InvTexte.groupesConstats(m).map(g => bloc(g.g, cases(g.items, d.constats))),
        bloc('Autres constats', zoneTxt(d, 'constatsAutre', 'Autres constats (texte libre)', null, 3)),
        bloc('Constats de l’investigation (texte généré)', texteAuto('constats', 'Texte du rapport', 8)));
    }
    // --- 4. Mesures
    function pMesures() {
      const x = InvTexte.mesuresListe(e.Maladie);
      return h('div',
        h('div.alerte', 'Les propositions dépendent de la maladie' + (e.Maladie ? ' (' + e.Maladie + ')' : '') + '. Cochez les mesures réellement prises : le texte « Mesures prises » est généré automatiquement.'),
        x.specifiques.length ? bloc('Propositions pour ' + (InvTexte.NOMS[x.famille] || e.Maladie), cases(x.specifiques, d.mesuresCochees)) : null,
        bloc('Mesures générales de riposte', cases(x.generales, d.mesuresCochees)),
        bloc('Autres mesures', zoneTxt(d, 'mesuresAutre', 'Autres mesures prises (texte libre)', null, 3)),
        bloc('Mesures prises (texte généré)', texteAuto('mesures', 'Texte du rapport', 7)));
    }

    // --- 5. Résultats (tableaux : calcul automatique, corrigeable)
    function pRes() {
      const choixPop = h('div');
      Cibles.lire().then(c => {
        if (!c.unites.length) return choixPop.append(h('p.note', 'Importez la population cible (« Cibles et alertes ») pour obtenir les taux d’attaque par tranche d’âge.'));
        const unites = c.unites.slice().sort((x, y) => ['zone', 'commune', 'arrondissement', 'village'].indexOf(x.type) - ['zone', 'commune', 'arrondissement', 'village'].indexOf(y.type));
        const appliquer = k => { const u = unites[k]; d.tranches = Cibles.tranches(c.groupes, u); d.popNom = u.type === 'zone' ? 'zone sanitaire' : u.nom; d.age = {}; };
        if (!d.tranches) { appliquer(0); dessinerPanneau(); return; }
        choixPop.append(h('label', 'Population de référence pour les tranches d’âge ', h('select', { onchange: e => { appliquer(+e.target.value); dessinerPanneau(); } }, unites.map((u, k) => h('option', { value: k, selected: d.popNom === (u.type === 'zone' ? 'zone sanitaire' : u.nom) }, u.type + ' : ' + u.nom)))));
      }).catch(() => {});
      const a = InvCanevas.stats(fiches, d);
      const auto = (obj, k, valAuto, lib) => h('div.champ', h('label', lib), h('input', { type: 'number', min: 0, value: obj[k] === undefined ? '' : obj[k], placeholder: String(valAuto), oninput: ev => { obj[k] = ev.target.value; } }));
      const jeu = (titre, obj, defs) => bloc(titre, h('p.note', 'Calculé automatiquement à partir des cas cochés (valeur grisée). Saisissez un nombre pour le remplacer.'), grille(...defs.map(x => auto(obj, x[0], x[1], x[2]))));
      const tempsEl = h('div'), locEl = h('div');
      const dessinerLoc = () => { locEl.innerHTML = ''; locEl.append(tableauLignes(d.localites, [['nom', 'Localité'], ['population', 'Population', 'number'], ['cas', 'Cas', 'number'], ['deces', 'Décès', 'number']], 'Ajouter une localité', dessinerLoc,
        h('button.btn.sec.petit', { type: 'button', onclick: async () => { const pop = await Cibles.chercheur(); a.localites.forEach(l => { const ex = d.localites.find(x => U.norm(x.nom) === U.norm(l.nom)); if (ex) { ex.cas = l.cas; ex.deces = l.deces; if (!ex.population) ex.population = pop(l.nom); } else d.localites.push({ nom: l.nom, population: pop(l.nom), cas: l.cas, deces: l.deces }); }); dessinerLoc(); } }, 'Pré-remplir depuis les cas cochés'))); };
      const dessinerTemps = () => { tempsEl.innerHTML = ''; tempsEl.append(tableauLignes(d.temps, [['periode', 'Semaine / période (ex. S47 2026)'], ['cas', 'Cas', 'number'], ['deces', 'Décès', 'number']], 'Ajouter une période', dessinerTemps,
        h('button.btn.sec.petit', { type: 'button', onclick: () => { d.temps.length = 0; a.temps.forEach(t => d.temps.push({ periode: t.periode, cas: t.cas, deces: t.deces })); dessinerTemps(); } }, 'Copier le calcul automatique pour le modifier'))); };
      dessinerLoc(); dessinerTemps();
      const ci = d.casIndex, idx = a.index || {};
      return h('div',
        h('div.alerte', fiches.length ? fiches.length + ' cas cochés : les tableaux et la courbe sont calculés automatiquement. Seule la population des localités est à saisir.' : 'Aucun cas coché : cochez des cas (onglet 2) pour un calcul automatique, ou saisissez les effectifs à la main.'),
        bloc('Cas index (premier cas détecté)', grille(lier(ci, 'date', 'Date', { type: 'date', ph: idx.date }), lier(ci, 'lieu', 'Lieu', { w: 3, ph: idx.lieu || '' }), zoneTxt(ci, 'description', 'Description du cas index', idx.description ? 'Proposition automatique : ' + idx.description : null, 3))),
        bloc('Taux d’attaque et létalité par localité', h('p.note', 'Taux d’attaque = cas ÷ population ; létalité = décès ÷ cas.'), locEl),
        bloc('Distribution des cas dans le temps', h('p.note', 'Courbe calculée à partir de la date de début des signes (ou de notification). Modifiable.'), tempsEl),
        jeu('Classification des cas', d.classif, [['suspect', a.classif.suspect, 'Suspects'], ['probable', a.classif.probable, 'Probables'], ['confirme', a.classif.confirme, 'Confirmés']]),
        jeu('Statut vaccinal', d.vaccin, [['vaccine', a.vaccin.vaccine, 'Vaccinés'], ['non', a.vaccin.non, 'Non vaccinés'], ['inconnu', a.vaccin.inconnu, 'Statut inconnu']]),
        jeu('Sexe', d.sexe, [['M', a.sexe.M, 'Masculin'], ['F', a.sexe.F, 'Féminin'], ['inc', a.sexe.inc, 'Non précisé']]),
        choixPop, jeu('Âge', d.age, InvCanevas.agesDe(d).map(x => [x[0], a.age[x[0]], x[1]])),
        bloc('Signes cliniques', h('p.note', 'Sans saisie, les signes cochés dans les fiches sont comptés.'), (() => { const z = h('div'); const dess = () => { z.innerHTML = ''; z.append(tableauLignes(d.signes, [['signe', 'Signe / symptôme'], ['nb', 'Nombre de cas', 'number']], 'Ajouter un signe', dess, h('button.btn.sec.petit', { type: 'button', onclick: () => { d.signes.length = 0; a.signes.forEach(s => d.signes.push({ signe: s.signe, nb: s.nb })); dess(); } }, 'Copier le calcul automatique'))); }; dess(); return z; })()),
        bloc('Description des cas (1 à 3 cas) et commentaires', zoneTxt(d, 'descriptionCas', 'Description des cas (seulement s’il y a 1 à 3 cas)', null, 5), zoneTxt(d, 'resultatsCommentaire', 'Commentaires sur les résultats (facultatif)', null, 4)));
    }

    // --- 6. Auto-évaluation
    function pEval() {
      const ev = d.eval, I = InvCanevas.IND;
      const dates = liste => liste.map(i => { const x = ev[i[0]] || (ev[i[0]] = {}); const sortie = h('span.intervalle'); const maj = () => { const n = InvCanevas.intervalle(x.d1, x.d2); sortie.textContent = n === null ? '' : InvCanevas.jours(n); sortie.className = 'intervalle' + (n !== null && i[2] !== null && n > i[2] ? ' hors' : ' ok'); };
        const r = h('div.ligne-eval', h('p', i[1]), h('div.barre', lier(x, 'd1', 'Date 1', { type: 'date', apres: maj }), lier(x, 'd2', 'Date 2', { type: 'date', apres: maj }), h('div.champ', h('label', 'Intervalle'), sortie))); maj(); return r; });
      const ouis = liste => liste.map(i => h('div.ligne-eval', oui(ev, i[0], i[1])));
      return h('div', h('p.note', 'Les intervalles sont calculés automatiquement (en rouge si l’objectif n’est pas respecté) et alimentent la conclusion et les recommandations.'),
        bloc('Investigation de l’épidémie', ...ouis(I.investigation_oui), ...dates(I.investigation_dates)), bloc('Détection de l’épidémie (si applicable)', ...dates(I.detection)),
        bloc('Préparation à l’épidémie (si applicable)', ...ouis(I.preparation)), bloc('Riposte à l’épidémie (si applicable)', ...dates(I.riposte)),
        bloc('Évaluation et retour d’information (si applicable)', ...dates(I.retour_dates), ...ouis(I.retour_oui)));
    }

    // --- 7. Textes et conclusion
    function pTextes() {
      const prop = h('div'), dessProp = () => { prop.innerHTML = ''; const C = ctx(), ac = InvTexte.actions(C);
        prop.append(d.actions.filter(x => x.action).length ? tableauLignes(d.actions, [['action', 'Action / recommandation'], ['responsable', 'Responsable'], ['delai', 'Échéance']], 'Ajouter une action', dessProp, h('button.btn.sec.petit', { type: 'button', onclick: () => { d.actions.length = 0; dessProp(); } }, 'Revenir aux propositions automatiques'))
          : h('div', h('p.note', 'Propositions générées à partir des constats cochés, de l’auto-évaluation et de la maladie :'), h('div.defil', h('table.liste', h('thead', h('tr', ['Action / recommandation', 'Responsable', 'Échéance'].map(t => h('th', t)))), h('tbody', ac.map(x => h('tr', h('td', x.action), h('td', x.responsable), h('td', x.delai)))))), h('div.barre', { style: 'margin-top:8px' }, h('button.btn.sec.petit', { type: 'button', onclick: () => { InvTexte.actions(ctx()).forEach(x => d.actions.push(x)); dessProp(); } }, 'Personnaliser (copier dans un tableau modifiable)'), h('button.btn.sec.petit', { type: 'button', onclick: dessProp }, 'Actualiser')))); };
      dessProp();
      return h('div', h('div.alerte', 'Tous ces textes sont générés à partir des cas cochés, des constats, des mesures et de l’auto-évaluation. Vous pouvez les modifier ; « Régénérer » rétablit le texte automatique.'),
        bloc('I. Introduction (contexte)', texteAuto('intro', 'Introduction', 6)), bloc('II. Objectifs', texteAuto('objectifs', 'Objectifs', 8)), bloc('III. Méthodes', texteAuto('methodes', 'Méthodes', 7)),
        bloc('VI. Interprétations, discussions et conclusions', texteAuto('interpretation', 'Conclusion', 9)),
        bloc('VII. Actions de santé publique et recommandations', prop));
    }

    // --- 8. Fichiers
    const fichiersZone = h('div');
    function pFichiers() { dessinerFichiers(); return h('div.carte', fichiersZone); }
    const pApercu = () => { const z = h('div', h('p.chargement', 'Génération du canevas…')); photosDe(e).then(ph => { z.innerHTML = ''; z.append(h('div.apercu-canevas', InvCanevas.document_(e, d, fiches, user, ph))); }).catch(x => { z.innerHTML = ''; z.append(h('div.alerte.rouge', x.message)); }); return z; };

    function dessinerPanneau() {
      window.__invOnglet = onglet;
      nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.o === onglet ? 'true' : 'false'));
      panneau.innerHTML = '';
      panneau.append(({ id: pId, cas: pCas, constats: pConstats, mesures: pMesures, res: pRes, eval: pEval, textes: pTextes, fichiers: pFichiers, apercu: pApercu })[onglet]());
    }
    ONGLETS.forEach(o => nav.appendChild(h('button', { type: 'button', role: 'tab', 'data-o': o[0], onclick: () => { onglet = o[0]; dessinerPanneau(); window.scrollTo(0, 0); }, html: window.iconeOnglet('inv-' + o[0]) }, h('span', ' ' + o[1]))));

    // Version à enregistrer : les textes générés ne sont conservés que s'ils ont été modifiés
    function aEnregistrer() { const o = JSON.parse(JSON.stringify(d)); o.txt = {}; Object.keys(d.edite).forEach(k => { if (d.edite[k]) o.txt[k] = d.txt[k]; }); return o; }
    async function enregistrer(silencieux) {
      appliquerCas(false);
      if (!e.Titre) e.Titre = ['Investigation', e.Maladie, e.Localite || e.Commune].filter(Boolean).join(' – ');
      if (e.Titre === 'Investigation') throw new Error('Cochez des cas ou renseignez la maladie et le lieu (onglets 1 et 2) pour nommer l’investigation.');
      const C = ctx();
      const r = await U.appel('saveInvestigation', { id: e.ID || undefined, titre: e.Titre, maladie: e.Maladie, annee: e.Annee, statut: e.Statut, departement: e.Departement, commune: e.Commune, arrondissement: e.Arrondissement, localite: e.Localite, dateDebut: e.DateDebut, dateFin: e.DateFin, ficheIds: e.FicheIds, contexte: InvTexte.effectif('intro', C), constats: '', mesures: '', conclusion: InvTexte.effectif('interpretation', C), donnees: aEnregistrer() });
      e.ID = r.id; if (!silencieux) U.toast('Investigation enregistrée.');
      return r.id;
    }
    async function envoyerFichier(fichier, categorie) {
      if (!e.ID) { try { await enregistrer(true); } catch (x) { U.toast(x.message, true); return; } }
      try {
        let b64, mime = fichier.type;
        if (categorie === 'photo') { b64 = await reduirePhoto(await U.recadrer(fichier)); mime = 'image/jpeg'; }
        else { if (fichier.size > MAX_DOC) throw new Error('Document trop volumineux (4,5 Mo maximum).'); b64 = await lireBase64(fichier); }
        const r = await U.appel('uploadFichierInv', { id: e.ID, nom: fichier.name, mime, base64: b64 });
        e.Fichiers = r.fichiers; dessinerFichiers(); U.toast('Fichier ajouté.');
      } catch (x) { U.toast(x.message, true); }
    }
    function dessinerFichiers() {
      fichiersZone.innerHTML = '';
      const photos = e.Fichiers.filter(f => f.categorie === 'photo'), docs = e.Fichiers.filter(f => f.categorie !== 'photo');
      const supprimer = f => h('button.btn.danger.petit', { type: 'button', onclick: async () => { if (await U.confirmer('Supprimer « ' + f.nom + ' » ?', 'Supprimer', true)) { try { const r = await U.appel('deleteFichierInv', { id: e.ID, fichierId: f.id }); e.Fichiers = r.fichiers; dessinerFichiers(); } catch (x) { U.toast(x.message, true); } } } }, 'Supprimer');
      fichiersZone.append(h('div.carte-tete', h('h2', 'Photos et documents (annexes)'),
        h('div.barre', h('label.btn.sec.petit', 'Ajouter des photos', h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: async ev => { for (const f of ev.target.files) await envoyerFichier(f, 'photo'); ev.target.value = ''; } })),
          h('label.btn.sec.petit', 'Ajouter un document', h('input', { type: 'file', accept: '.pdf,.doc,.docx,.xls,.xlsx,.txt', hidden: true, onchange: async ev => { for (const f of ev.target.files) await envoyerFichier(f, 'document'); ev.target.value = ''; } })))),
        h('p.note', 'Les fichiers sont conservés dans un dossier privé de votre Google Drive. Les photos sont insérées en annexe du rapport.'),
        photos.length ? h('div.galerie', photos.map(f => { const img = h('img', { alt: f.nom }); chargerFichier(e.ID, f).then(r => { img.src = 'data:' + r.mime + ';base64,' + r.base64; }).catch(() => {}); return h('figure', img, h('figcaption', f.nom), supprimer(f)); })) : null,
        docs.length ? h('ul.docs', docs.map(f => h('li', f.nom, ' ', h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { telecharger(await chargerFichier(e.ID, f)); } catch (x) { U.toast(x.message, true); } } }, 'Télécharger'), ' ', supprimer(f)))) : null,
        !photos.length && !docs.length ? h('p.muet', 'Aucun fichier.') : null);
    }
    const imprimer = async () => { try { const ph = await photosDe(e); Impression.canevas(InvCanevas.document_(e, d, fiches, user, ph), nomInv(e)); } catch (x) { U.toast(x.message, true); } };
    const sauver = async () => { try { const nid = await enregistrer(); if (nouveau) location.hash = '#/investigation/' + nid; } catch (x) { U.toast(x.message, true); } };
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', nouveau ? 'Nouvelle investigation' : 'Investigation'), h('p', 'Cochez les cas déjà notifiés et les constats : le rapport d’investigation (canevas ANSSP/DSER/SSIM) se génère automatiquement.')),
        h('div.barre', h('button.btn', { type: 'button', onclick: sauver }, 'Enregistrer'), h('button.btn.sec', { type: 'button', onclick: imprimer }, 'Imprimer / PDF'), h('a.btn.sec', { href: '#/investigations' }, 'Retour'))),
      nav, panneau,
      h('div.pied-form', h('span.muet.petit', { style: 'margin-right:auto' }, e.ID || 'Non enregistrée'), !nouveau ? h('button.btn.danger', { type: 'button', onclick: async () => { if (await U.confirmer('Supprimer cette investigation et ses fichiers ?', 'Supprimer', true)) { try { await U.appel('deleteInvestigation', { id: e.ID }); location.hash = '#/investigations'; } catch (x) { U.toast(x.message, true); } } } }, 'Supprimer') : null,
        h('button.btn', { type: 'button', onclick: sauver }, 'Enregistrer')));
    dessinerPanneau();
  }

  async function consultation(zone, enArchives) {
    zone.innerHTML = '';
    const { investigations } = await U.appel('listInvestigations', {});
    zone.append(h('div.titre-page', h(enArchives ? 'h2' : 'h1', 'Rapports d’investigation transmis par les zones')), ...(investigations.length ? investigations.map(i => h('div.carte', h('b', i.Titre), h('p.petit.muet', [i.ZoneSanitaire, i.Maladie, i.Commune, i.Statut].filter(Boolean).join(', ')),
      h('button.btn.petit', { type: 'button', onclick: async () => { try {
        const r = await U.appel('getInvestigation', { id: i.ID }), e = r.investigation, ph = await photosDe(e);
        Impression.canevas(InvCanevas.document_(e, donneesInitiales(e), r.fiches, U.Session.get().user, ph));
      } catch (x) { U.toast(x.message, true); } } }, 'Ouvrir le rapport'), ' ', boutonBordereau(i), h('p.petit', 'Transmis le ' + Rapport.dateHeure(i.DateTransmission) + (i.TransmisPar ? ' par ' + i.TransmisPar : '')))) : [h('div.carte.vide', 'Aucune investigation.')]));
  }
  return { liste, editeur, consultation };
})();
