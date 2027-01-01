/* Espace administrateur : suivi des rapports, formations sanitaires, comptes, synthèse. */
const Admin = (function () {
  'use strict';
  const { h } = U, FS = FicheSchemas;

  function selecteurSemaine(etat, onChange, court) {
    const cur = U.semaineEpi(U.today());
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; if (etat.semaine > U.nbSemaines(etat.annee)) etat.semaine = U.nbSemaines(etat.annee); remplir(); onChange(); } },
      [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: a === etat.annee }, a)));
    const sem = h('select', { 'aria-label': 'Semaine', onchange: e => { etat.semaine = +e.target.value; onChange(); } });
    function remplir() {
      sem.innerHTML = '';
      const max = etat.annee === cur.annee ? cur.semaine : U.nbSemaines(etat.annee);
      for (let s = max; s >= 1; s--) { const b = U.bornes(etat.annee, s); sem.appendChild(h('option', { value: s, selected: s === etat.semaine, title: U.dateCourte(b.debut) + ' → ' + U.dateCourte(b.fin) }, 'S' + s + ' · ' + U.dateCourte(b.debut) + (court ? '' : ' → ' + U.dateCourte(b.fin)))); }
      if (etat.semaine > max) etat.semaine = max;
    }
    remplir();
    return h('div.barre', an, sem);
  }

  // Filtres département / zone / commune alimentés par la liste des formations sanitaires
  function filtres(fsListe, etat, onChange, court) {
    const dep = h('select', { 'aria-label': 'Département', onchange: e => { etat.departement = e.target.value; etat.zoneSanitaire = ''; etat.commune = ''; refaire(); onChange(); } });
    const zs = h('select', { 'aria-label': 'Zone sanitaire', onchange: e => { etat.zoneSanitaire = e.target.value; etat.commune = ''; refaire(); onChange(); } });
    const com = h('select', { 'aria-label': 'Commune', onchange: e => { etat.commune = e.target.value; onChange(); } });
    const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i).sort((x, y) => x.localeCompare(y));
    function opts(sel, vals, tous, courant) { sel.innerHTML = ''; sel.appendChild(h('option', { value: '' }, tous)); vals.forEach(v => sel.appendChild(h('option', { value: v, selected: v === courant }, v))); }
    function refaire() {
      let l = fsListe; opts(dep, uniq(l.map(f => f.Departement)), (court ? 'Département' : 'Tous les départements'), etat.departement || '');
      if (etat.departement) l = l.filter(f => f.Departement === etat.departement);
      opts(zs, uniq(l.map(f => f.ZoneSanitaire)), (court ? 'Zone sanitaire' : 'Toutes les zones'), etat.zoneSanitaire || '');
      if (etat.zoneSanitaire) l = l.filter(f => f.ZoneSanitaire === etat.zoneSanitaire);
      opts(com, uniq(l.map(f => f.Commune)), (court ? 'Commune' : 'Toutes les communes'), etat.commune || '');
    }
    refaire();
    return h('div.barre', dep, zs, com);
  }

  const chargerFS = async () => (await U.appel('listFS', {})).fs;

  // ------------------------------------------------------------------ Suivi hebdomadaire
  // Barre flottante : tout tient sur une ligne ; elle se replie (titre réduit, sous-titre masqué) dès qu'on défile.
  function barreFlottante(zone, contenu) {
    const barre = h('div.barre-flottante', contenu);
    const maj = () => { if (!barre.isConnected) { window.removeEventListener('scroll', maj); if (barre._ro) barre._ro.disconnect(); return; } barre.classList.toggle('replie', window.scrollY > 24); };
    window.addEventListener('scroll', maj, { passive: true });
    if (window.ResizeObserver) { barre._ro = new ResizeObserver(() => { const p = barre.parentElement; if (p) p.style.setProperty('--haut-flot', barre.offsetHeight + 'px'); }); barre._ro.observe(barre); }
    setTimeout(maj, 0);
    return barre;
  }

  async function suivi(zone, ouvrirRapport) {
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement…'));
    const fsListe = await chargerFS();
    const cur = U.semaineEpi(U.today());
    const etat = window.__suivi || (window.__suivi = { annee: cur.annee, semaine: cur.semaine, departement: '', zoneSanitaire: '', commune: '' });
    const corps = h('div'), puces = h('div.bf-puces'), progres = h('div.progres', h('i', { style: 'width:0%' }));
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      let r; try { r = await U.appel('adminOverview', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const pct = r.totaux.fs ? Math.round(100 * r.totaux.soumis / r.totaux.fs) : 0;
      const lignes = r.lignes.slice().sort((a, b) => (a.Soumis - b.Soumis) || a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom));
      puces.innerHTML = '';
      puces.append(h('span.puce.ok', h('b', r.totaux.soumis + '/' + r.totaux.fs), 'validés'), h('span.puce' + (r.totaux.fs - r.totaux.soumis ? '.ko' : ''), h('b', r.totaux.fs - r.totaux.soumis), 'manquants'), h('span.puce', h('b', r.totaux.fiches), 'cas'));
      progres.firstChild.style.width = pct + '%';
      corps.innerHTML = '';
      corps.append(
        r.lignes.length ? h('div.defil.libre', h('table.liste', h('thead', h('tr', ['Formation sanitaire', 'Commune', 'Zone sanitaire', 'Cas notifiés', 'Rapport', ''].map(t => h('th' + (t === 'Cas notifiés' ? '.num' : ''), t)))),
          h('tbody', lignes.map(l => h('tr', h('td', h('b', l.Nom)), h('td', l.Commune), h('td', l.ZoneSanitaire), h('td.num', l.NbFiches),
            h('td', l.Soumis ? h('span.badge.vert', l.RienASignaler ? 'Rien à signaler' : 'Validé le ' + Rapport.dateHeure(l.DateSoumission)) : l.Brouillon ? h('span.badge.ocre', 'Brouillon') : h('span.badge.rouge', 'Manquant')),
            h('td.droite', h('button.btn.sec.petit', { onclick: () => ouvrirRapport(l.FSId, etat.annee, etat.semaine) }, l.Soumis || l.Brouillon ? 'Voir / imprimer' : 'Saisir'))))))) : h('div.carte.vide', 'Aucune formation sanitaire active dans ce périmètre. Ajoutez-en dans « Formations sanitaires ».'),
        h('p.petit.muet', { style: 'margin-top:10px' }, h('button.btn.sec.petit', { onclick: () => U.telecharger('suivi_S' + etat.semaine + '_' + etat.annee + '.csv', U.csv([['Formation sanitaire', 'Département', 'Zone sanitaire', 'Commune', 'Cas notifiés', 'Rapport', 'Date']].concat(lignes.map(l => [l.Nom, l.Departement, l.ZoneSanitaire, l.Commune, l.NbFiches, l.Soumis ? (l.RienASignaler ? 'Rien à signaler' : 'Reçu') : 'Manquant', l.DateSoumission])))) }, 'Exporter (CSV)')));
    }
    zone.innerHTML = '';
    zone.append(barreFlottante(zone, [
      h('div.bf-ligne', h('div.bf-titre', h('h1', 'Suivi hebdomadaire')), selecteurSemaine(etat, charger, true), filtres(fsListe, etat, charger, true), puces), progres]), corps);
    charger();
  }

  // ------------------------------------------------------------------ Formations sanitaires
  const estZone = () => U.Session.get().user.Portee === 'ZONE';
  async function formationsSanitaires(zone) {
    const fsListe = await chargerFS();
    const etat = { departement: '', zoneSanitaire: '', commune: '', q: '' };
    const corps = h('div');
    function dessiner() {
      const q = U.norm(etat.q);
      const l = fsListe.filter(f => (!etat.departement || f.Departement === etat.departement) && (!etat.zoneSanitaire || f.ZoneSanitaire === etat.zoneSanitaire) && (!etat.commune || f.Commune === etat.commune) && (!q || U.norm(f.Nom).indexOf(q) !== -1))
        .sort((a, b) => a.Departement.localeCompare(b.Departement) || a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom));
      corps.innerHTML = '';
      corps.appendChild(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Formation sanitaire', 'Type', 'Secteur', 'Arrondissement', 'Commune', 'Zone sanitaire', 'Département', 'État', ''].map(t => h('th', t)))),
        h('tbody', l.map(f => h('tr', h('td', h('b', f.Nom)), h('td', f.Type), h('td', f.Secteur || '—'), h('td', f.Arrondissement), h('td', f.Commune), h('td', f.ZoneSanitaire), h('td', f.Departement),
          h('td', f.Actif === 'Oui' ? h('span.badge.vert', 'Active') : h('span.badge', 'Désactivée')),
          h('td.droite', estZone() ? (FS.estHopital(f.Type) ? h('button.btn.sec.petit', { onclick: () => window.Tranches(f.ID) }, 'Tranches d’âge') : null) : h('button.btn.sec.petit', { onclick: () => U.modale('Services — ' + f.Nom, servicesBloc(f.ID), fermer => [h('button.btn', { onclick: fermer }, 'Fermer')]) }, 'Services'), ' ', estZone() ? h('button.btn.sec.petit', { onclick: () => modifier(f) }, 'Modifier') : null, ' ',
            estZone() ? h('button.btn.sec.petit', { onclick: async () => { try { await U.appel('setFSActif', { id: f.ID, actif: f.Actif !== 'Oui' }); f.Actif = f.Actif === 'Oui' ? 'Non' : 'Oui'; dessiner(); } catch (e) { U.toast(e.message, true); } } }, f.Actif === 'Oui' ? 'Désactiver' : 'Réactiver') : null))))))
        : h('div.carte.vide', fsListe.length ? 'Aucun résultat.' : 'Aucune formation sanitaire. Ajoutez-en une ou importez une liste.'));
      compte.textContent = l.length + ' formation(s) sanitaire(s)';
    }
    const compte = h('span.muet.petit');
    function modifier(f) {
      const e = Object.assign({ Departement: '', ZoneSanitaire: '', Commune: '', Nom: '', Arrondissement: '', Type: APP.TYPES_FS[0], Secteur: 'Public' }, f || {});
      const dep = h('select', { onchange: () => { e.Departement = dep.value; e.Commune = ''; coms(); } }, h('option', { value: '' }, '— Choisir —'), GEO_BENIN.map(d => h('option', { value: d.d, selected: d.d === e.Departement }, d.d)));
      const com = h('select', { onchange: () => { e.Commune = com.value; } });
      function coms() { const d = GEO_BENIN.find(x => x.d === e.Departement); com.innerHTML = ''; com.appendChild(h('option', { value: '' }, '— Choisir —')); (d ? d.c : []).forEach(c => com.appendChild(h('option', { value: c, selected: c === e.Commune }, c))); }
      coms();
      const zs = h('input', { type: 'text', list: 'zs-liste', value: e.ZoneSanitaire, oninput: () => { e.ZoneSanitaire = zs.value; } });
      const nom = h('input', { type: 'text', value: e.Nom, oninput: () => { e.Nom = nom.value; } });
      const typ = h('select', { onchange: () => { e.Type = typ.value; secteurs(); } }, APP.TYPES_FS.map(t => h('option', { value: t, selected: t === e.Type }, t)));
      const sect = h('select', { onchange: () => { e.Secteur = sect.value; } }, APP.SECTEURS.map(t => h('option', { value: t, selected: t === e.Secteur }, t)));
      // secteurs possibles selon le type ; le serveur applique la même règle
      function secteurs() {
        const permis = e.Type === 'CS privé' ? ['Privé', 'Confessionnel'] : ['HZ', 'Autres'].indexOf(e.Type) !== -1 ? APP.SECTEURS : ['Public'];
        if (permis.indexOf(e.Secteur) === -1) e.Secteur = permis[0];
        [...sect.options].forEach(o => { o.disabled = permis.indexOf(o.value) === -1; });
        sect.value = e.Secteur;
      }
      secteurs();
      const liste = h('datalist', { id: 'zs-liste' }, [...new Set(fsListe.map(x => x.ZoneSanitaire).filter(Boolean))].sort().map(z => h('option', { value: z })));
      U.modale(f && f.ID ? 'Modifier la formation sanitaire' : 'Nouvelle formation sanitaire', h('div.grille', { style: 'grid-template-columns:1fr 1fr' },
        h('div.champ', h('label', 'Département *'), dep), h('div.champ', h('label', 'Commune *'), com), h('div.champ.w2', h('label', 'Zone sanitaire'), zs, liste), h('div.champ.w2', h('label', 'Arrondissement *'), h('input', { type: 'text', list: 'arr-fs', value: e.Arrondissement || '', onfocus: () => { const d = document.getElementById('arr-fs'); d.innerHTML = ''; ((DECOUPAGE[e.Commune] || {}).a || []).forEach(a => d.appendChild(h('option', { value: a }))); }, oninput: ev => { e.Arrondissement = ev.target.value; } })), h('div.champ.w2', h('label', 'Nom de la formation sanitaire *'), nom),
        h('datalist', { id: 'arr-fs' }), h('div.champ', h('label', 'Type'), typ), h('div.champ', h('label', 'Secteur'), sect), h('div.champ.w2', h('label', 'Unités (centres CS)'), h('select', { onchange: ev => { e.unites = ev.target.value; } }, [['', 'Automatique selon le nom (ne change pas l’existant)'], ['D', 'Dispensaire seul'], ['M', 'Maternité seule'], ['DM', 'Dispensaire et maternité']].map(o => h('option', { value: o[0], selected: o[0] === (e.unites || '') }, o[1]))))),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        try { await U.appel('saveFS', { id: f && f.ID, unites: e.unites, departement: e.Departement, zoneSanitaire: e.ZoneSanitaire, commune: e.Commune, nom: e.Nom, arrondissement: e.Arrondissement, type: e.Type, secteur: e.Secteur }); fermer(); U.toast('Formation sanitaire enregistrée.'); formationsSanitaires(zone); } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer'), f && f.ID ? null : h('button.btn', { onclick: async () => {
        try {
          await U.appel('saveFS', { unites: e.unites, departement: e.Departement, zoneSanitaire: e.ZoneSanitaire, commune: e.Commune, nom: e.Nom, arrondissement: e.Arrondissement, type: e.Type, secteur: e.Secteur });
          fermer(); U.toast(e.Nom + ' enregistrée.'); formationsSanitaires(zone); modifier(Object.assign({}, e, { Nom: '' }));
        } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer et saisir la suivante')]);
    }
    // Canevas de la zone : à télécharger, remplir dans Excel, puis importer
    const COL = ['Commune', 'Arrondissement', 'Formation sanitaire', 'Type', 'Secteur'];
    const net = v => U.norm(v || '').toLowerCase();
    const maZone = () => U.Session.get().fs || {};
    // Classeur Excel avec listes déroulantes (Type, puis Secteur selon le type), écrit sans bibliothèque (hors connexion)
    function classeurCanevas(lignes) {
      const enc = new TextEncoder(), esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const ns = 'http://schemas.openxmlformats.org/', main = ns + 'spreadsheetml/2006/main', rel = ns + 'officeDocument/2006/relationships';
      const cel = (col, n, v, s) => '<c r="' + col + n + '" t="inlineStr"' + (s ? ' s="1"' : '') + '><is><t>' + esc(v) + '</t></is></c>';
      const feuille = (rangs, avant, apres) => '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="' + main + '">' + (avant || '') + '<sheetData>' + rangs.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((v, c) => v ? cel('ABCDE'[c], i + 1, v, avant && !i) : '').join('') + '</row>').join('') + '</sheetData>' + (apres || '') + '</worksheet>';
      const max = Math.max(500, lignes.length + 100), T = APP.TYPES_FS, S = APP.SECTEURS;
      const liste = (col, f) => '<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Valeur non permise" error="Choisissez dans la liste." sqref="' + col + '2:' + col + max + '"><formula1>' + esc(f) + '</formula1></dataValidation>';
      const tous = 'Listes!$B$1:$B$' + S.length;
      const fichiers = {
        '[Content_Types].xml': '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + [['workbook', 'sheet.main'], ['styles', 'styles'], ['worksheets/sheet1', 'worksheet'], ['worksheets/sheet2', 'worksheet']].map(x => '<Override PartName="/xl/' + x[0] + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.' + x[1] + '+xml"/>').join('') + '</Types>',
        '_rels/.rels': '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="r1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml': '<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets><sheet name="Formations" sheetId="1" r:id="r1"/><sheet name="Listes" sheetId="2" state="hidden" r:id="r2"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + ns + 'package/2006/relationships">' + [['r1', 'worksheet', 'worksheets/sheet1'], ['r2', 'worksheet', 'worksheets/sheet2'], ['r3', 'styles', 'styles']].map(x => '<Relationship Id="' + x[0] + '" Type="' + rel + '/' + x[1] + '" Target="' + x[2] + '.xml"/>').join('') + '</Relationships>',
        'xl/styles.xml': '<styleSheet xmlns="' + main + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>',
        'xl/worksheets/sheet1.xml': feuille([COL].concat(lignes), '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="2" width="24" customWidth="1"/><col min="3" max="3" width="42" customWidth="1"/><col min="4" max="5" width="18" customWidth="1"/></cols>',
          '<dataValidations count="2">' + liste('D', 'Listes!$A$1:$A$' + T.length) + liste('E', 'IF($D2="CS privé",Listes!$B$2:$B$3,IF(OR($D2="HZ",$D2="Autres"),' + tous + ',Listes!$B$1:$B$1))') + '</dataValidations>'),
        'xl/worksheets/sheet2.xml': feuille(T.map((t, i) => [t, S[i] || '']))
      };
      return zipper(fichiers);
    }
    // Archive ZIP sans compression (format des classeurs Excel)
    function zipper(fichiers) {
      const enc = new TextEncoder();
      const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
      const crc = d => (d.reduce((c, b) => table[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
      const bloc = (taille, champs) => { const v = new DataView(new ArrayBuffer(taille)); champs.forEach(c => v['setUint' + c[2]](c[0], c[1], true)); return new Uint8Array(v.buffer); };
      const corps = [], index = []; let pos = 0;
      Object.keys(fichiers).forEach(nom => {
        const n = enc.encode(nom), d = enc.encode(fichiers[nom]), c = crc(d);
        const loc = bloc(30, [[0, 0x04034b50, 32], [4, 20, 16], [12, 33, 16], [14, c, 32], [18, d.length, 32], [22, d.length, 32], [26, n.length, 16]]);
        index.push(bloc(46, [[0, 0x02014b50, 32], [4, 20, 16], [6, 20, 16], [14, 33, 16], [16, c, 32], [20, d.length, 32], [24, d.length, 32], [28, n.length, 16], [42, pos, 32]]), n);
        corps.push(loc, n, d); pos += 30 + n.length + d.length;
      });
      const nb = index.length / 2, taille = index.reduce((s, x) => s + x.length, 0);
      return corps.concat(index, bloc(22, [[0, 0x06054b50, 32], [8, nb, 16], [10, nb, 16], [12, taille, 32], [16, pos, 32]]));
    }
    function enregistrer(morceaux, nom) {
      const url = URL.createObjectURL(new Blob(morceaux, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const lien = U.h('a', { href: url, download: nom });
      document.body.appendChild(lien); lien.click(); lien.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    // Classeur des formations sanitaires enregistrées : une feuille par commune
    function classeurCommunes(liste) {
      const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const ns = 'http://schemas.openxmlformats.org/', main = ns + 'spreadsheetml/2006/main', rel = ns + 'officeDocument/2006/relationships';
      const titres = ['N°', 'Arrondissement', 'Formation sanitaire', 'Type', 'Secteur', 'État'];
      const cel = (c, n, v, s) => '<c r="' + 'ABCDEF'[c] + n + '" t="inlineStr" s="' + s + '"><is><t>' + esc(v) + '</t></is></c>';
      const communes = [...new Set(liste.map(f => f.Commune || 'Sans commune'))].sort((a, b) => a.localeCompare(b));
      const pris = {};
      const noms = communes.map(c => {   // nom de feuille Excel : 31 caractères au plus, sans [ ] : * ? / \, unique
        const base = c.replace(/[\[\]:*?\/\\]/g, ' ').replace(/^'+|'+$/g, '').slice(0, 28) || 'Commune';
        let n = base, i = 1; while (pris[n.toLowerCase()]) n = base + ' ' + ++i;
        pris[n.toLowerCase()] = true; return n;
      });
      const feuille = c => {
        const rangs = liste.filter(f => (f.Commune || 'Sans commune') === c)
          .sort((a, b) => String(a.Arrondissement).localeCompare(String(b.Arrondissement)) || String(a.Nom).localeCompare(String(b.Nom)))
          .map((f, i) => [i + 1, f.Arrondissement, f.Nom, f.Type, f.Secteur, f.Actif === 'Oui' ? 'Active' : 'Désactivée']);
        return '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="' + main + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'
          + [6, 24, 42, 14, 16, 12].map((l, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + l + '" customWidth="1"/>').join('') + '</cols><sheetData>'
          + [titres].concat(rangs).map((r, i) => '<row r="' + (i + 1) + '">' + r.map((v, k) => cel(k, i + 1, v, i ? 2 : 1)).join('') + '</row>').join('')
          + '</sheetData><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>';
      };
      const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
      const fichiers = {
        '[Content_Types].xml': '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + type + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + type + 'styles+xml"/>' + noms.map((n, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + type + 'worksheet+xml"/>').join('') + '</Types>',
        '_rels/.rels': '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="r1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml': '<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets>' + noms.map((n, i) => '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="r' + (i + 1) + '"/>').join('') + '</sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + ns + 'package/2006/relationships">' + noms.map((n, i) => '<Relationship Id="r' + (i + 1) + '" Type="' + rel + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rs" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml': '<styleSheet xmlns="' + main + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9EAD3"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/><xf borderId="1" applyBorder="1"/></cellXfs></styleSheet>'
      };
      communes.forEach((c, i) => { fichiers['xl/worksheets/sheet' + (i + 1) + '.xml'] = feuille(c); });
      return zipper(fichiers);
    }
    // Respecte les filtres Département / Zone / Commune (la recherche par nom est ignorée)
    function telechargerExcel(tout) {
      const l = tout.filter(f => (!etat.departement || f.Departement === etat.departement) && (!etat.zoneSanitaire || f.ZoneSanitaire === etat.zoneSanitaire) && (!etat.commune || f.Commune === etat.commune));
      if (!l.length) return U.toast('Aucune formation sanitaire à télécharger.', true);
      const lieu = etat.commune || etat.zoneSanitaire || (estZone() && maZone().ZoneSanitaire) || etat.departement || '';
      enregistrer(classeurCommunes(l), ['formations_sanitaires', lieu.replace(/[^A-Za-zÀ-ÿ0-9]+/g, '_')].filter(Boolean).join('_') + '.xlsx');
    }
    function canevas() {
      const lignes = [];
      Object.keys(DECOUPAGE).filter(c => net(DECOUPAGE[c].z) === net(maZone().ZoneSanitaire))
        .forEach(c => (DECOUPAGE[c].a || []).forEach(a => lignes.push([c, a, '', '', ''])));
      enregistrer(classeurCanevas(lignes), 'canevas_formations_sanitaires.xlsx');
    }
    async function lireFichier(f) {
      if (/\.xlsx$/i.test(f.name)) return (await Cibles.lireXlsx(f))[0] || [];
      const o = await f.arrayBuffer();
      let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(o); } catch (e) { t = new TextDecoder('windows-1252').decode(o); }
      t = t.replace(/^\ufeff/, '');
      const sep = [';', '\t', ','].find(x => t.split('\n')[0].indexOf(x) !== -1) || ';';
      return t.split(/\r?\n/).map(l => l.split(sep).map(x => x.replace(/^"(.*)"$/, '$1').replace(/""/g, '"')));
    }
    async function importer(f) {
      const ALIAS = { 'hopital de zone': 'HZ', 'centre de sante': 'CS public', 'cs': 'CS public', 'centre de sante public': 'CS public', 'centre de sante prive': 'CS privé', 'cht': 'CHD' };
      try {
        const t = (await lireFichier(f)).map(r => COL.map((c, k) => String(r[k] || '').trim()));
        if (!t.length || net(t[0][0]) !== 'commune' || net(t[0][2]) !== 'formation sanitaire') throw new Error('Utilisez le canevas téléchargé, sans changer les titres des colonnes.');
        const dep = GEO_BENIN.find(d => net(d.d) === net(maZone().Departement)) || { d: maZone().Departement, c: [] };
        const rows = [], numeros = [], erreurs = [];
        t.forEach((v, n) => {
          if (!n || !v[2]) return;   // titres, ou ligne du canevas laissée sans formation sanitaire
          const com = dep.c.find(x => net(x) === net(v[0])), arr = com && ((DECOUPAGE[com] || {}).a || []).find(a => net(a) === net(v[1]));
          const type = APP.TYPES_FS.find(x => net(x) === net(v[3])) || ALIAS[net(v[3])], secteur = APP.SECTEURS.find(x => net(x) === net(v[4]));
          const err = [!com && 'commune inconnue', com && !arr && 'arrondissement inconnu', !type && 'type à corriger', v[4] && !secteur && 'secteur à corriger'].filter(Boolean);
          if (err.length) return erreurs.push('Ligne ' + (n + 1) + ' (' + v[2] + ') : ' + err.join(', '));
          rows.push({ departement: dep.d, zoneSanitaire: maZone().ZoneSanitaire, commune: com, arrondissement: arr, nom: v[2], type, secteur: secteur || '' });
          numeros.push(n + 1);
        });
        if (!rows.length && !erreurs.length) throw new Error('Le fichier ne contient aucune formation sanitaire.');
        // Aperçu par commune : rien n'est enregistré avant « Ajouter »
        const h = U.h, aCorriger = liste => liste.length ? h('div.alerte', h('b', liste.length + ' ligne(s) à corriger puis réimporter :'), h('ul', liste.map(m => h('li', m)))) : null;
        const ajouter = async (fermer, bouton) => {
          bouton.disabled = true;
          try {
            const r = await U.appel('importFS', { rows });
            const refus = (r.erreurs || []).map(m => m.replace(/^Ligne (\d+)/, (x, n) => 'Ligne ' + numeros[n - 1]));
            fermer(); await formationsSanitaires(zone);
            U.modale('Résultat de l’ajout', h('div', h('p', r.ajoutes + ' formation(s) sanitaire(s) ajoutée(s), ' + r.ignores + ' déjà enregistrée(s).'), aCorriger(refus)),
              f => [h('button.btn.sec', { onclick: f }, 'Fermer'), h('button.btn', { onclick: async () => { try { telechargerExcel(await chargerFS()); } catch (e) { U.toast(e.message, true); } } }, 'Télécharger en Excel (par commune)')]);
          } catch (e) { bouton.disabled = false; U.toast(e.message, true); }
        };
        U.modale(rows.length + ' formation(s) sanitaire(s) dans le fichier', h('div',
          [...new Set(rows.map(x => x.commune))].sort().map(c => h('div', h('h3', c), h('ul', rows.filter(x => x.commune === c).map(x => h('li', h('b', x.nom), ' (' + x.arrondissement + ', ' + x.type + ')'))))),
          aCorriger(erreurs)),
          fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), rows.length ? h('button.btn', { onclick: ev => ajouter(fermer, ev.currentTarget) }, 'Ajouter') : null]);
      } catch (e) { U.toast(e.message, true); }
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Formations sanitaires'), h('p', estZone() ? 'Paramétrez les centres de santé de chaque commune.' : 'Consultation. Le paramétrage est fait par chaque zone sanitaire.')), h('div.barre', h('button.btn.sec', { onclick: () => telechargerExcel(fsListe) }, 'Télécharger en Excel (par commune)'), estZone() ? [ h('button.btn.sec', { onclick: canevas }, 'Télécharger le canevas'), h('label.btn.sec', 'Importer le fichier rempli', h('input', { type: 'file', accept: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) importer(f); } })), h('button.btn', { onclick: () => modifier(null) }, 'Ajouter')] : null)),
      h('div.barre', { style: 'margin-bottom:12px' }, filtres(fsListe, etat, dessiner), h('input', { type: 'search', placeholder: 'Rechercher un nom…', style: 'max-width:220px', oninput: e => { etat.q = e.target.value; dessiner(); } }), compte), corps);
    dessiner();
  }

  // ------------------------------------------------------------------ Sigles des zones sanitaires
  function blocDecoupage() {
    const com = h('select', { 'aria-label': 'Commune', onchange: () => { const d = DECOUPAGE[com.value] || { z: '', a: [] }; zs.value = d.z; arr.value = d.a.join('\n'); } },
      h('option', { value: '' }, 'Choisir une commune…'), GEO_BENIN.map(d => h('optgroup', { label: d.d }, d.c.map(c => h('option', { value: c }, c)))));
    const zs = h('input', { type: 'text', 'aria-label': 'Zone sanitaire', placeholder: 'Zone sanitaire' });
    const arr = h('textarea', { rows: 8, 'aria-label': 'Arrondissements', placeholder: 'Un arrondissement par ligne', style: 'width:100%' });
    return h('div.carte', h('h2', 'Découpage : zone sanitaire et arrondissements'), h('p.note', 'Déjà rempli pour les 77 communes. Vérifiez et corrigez au besoin.'), com, ' ', zs, arr,
      h('button.btn', { onclick: async () => {
        const liste = arr.value.split('\n').map(x => x.trim()).filter(Boolean);
        try { await U.appel('saveDecoupage', { commune: com.value, zone: zs.value, arrondissements: liste }); DECOUPAGE[com.value] = { z: zs.value.trim(), a: liste }; U.toast('Découpage enregistré.'); } catch (e) { U.toast(e.message, true); }
      } }, 'Enregistrer la commune'));
  }

  async function zonesSanitaires(zone) {
    zone.after(blocDecoupage());
    zone.innerHTML = ''; zone.appendChild(h('p.chargement', 'Chargement…'));
    let zones, departements = [];
    try { const rz = await U.appel('listZones', {}); zones = rz.zones; departements = rz.departements || []; } catch (e) { zone.innerHTML = ''; zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    // Toutes les zones sanitaires du pays, complétées par celles déjà enregistrées sur la plateforme
    const net = t => U.norm(t).toLowerCase().replace(/[^a-z0-9]/g, '');
    const cle = z => net(z.Departement) + '|' + net(z.ZoneSanitaire);
    const connues = new Set(zones.map(cle));
    GEO_BENIN.forEach(d => d.c.forEach(c => { const nomZ = (DECOUPAGE[c] || {}).z; if (!nomZ) return;
      (nomZ === 'Cotonou' ? ['Cotonou 1-4', 'Cotonou 2-3', 'Cotonou 5', 'Cotonou 6'] : [nomZ]).forEach(n => { const z = { Departement: d.d, ZoneSanitaire: n, NbFS: 0, Sigle: '', FS: [] };
        if (!connues.has(cle(z))) { connues.add(cle(z)); zones.push(z); } }); }));
    zones.sort((x, y) => x.Departement.localeCompare(y.Departement) || x.ZoneSanitaire.localeCompare(y.ZoneSanitaire));
    const valeurs = {}; zones.forEach(z => { valeurs[cle(z)] = z.Sigle || ''; });
    const modifies = {};
    const etat = { departement: '', q: '' };
    const corps = h('div'), compte = h('span.muet.petit');
    const bEnr = h('button.btn', { onclick: enregistrer }, 'Enregistrer les sigles');
    function dessiner() {
      const q = U.norm(etat.q);
      const l = zones.filter(z => (!etat.departement || z.Departement === etat.departement) && (!q || U.norm(z.ZoneSanitaire).indexOf(q) !== -1 || U.norm(valeurs[cle(z)]).indexOf(q) !== -1));
      corps.innerHTML = '';
      corps.appendChild(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Département', 'Zone sanitaire', 'Formations sanitaires enregistrées', 'Sigle'].map(t => h('th', t)))),
        h('tbody', l.map(z => h('tr', h('td', z.Departement), h('td', h('b', z.ZoneSanitaire), ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => renommer(z) }, 'Modifier le nom'), ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => supprimer(z) }, 'Supprimer')), h('td.petit', (z.FS || []).join(', ') || (z.NbFS ? String(z.NbFS) : '—')),
          h('td', h('input', { type: 'text', maxlength: 40, autocapitalize: 'none', value: valeurs[cle(z)], placeholder: 'ex. DAA', 'aria-label': 'Sigle de ' + z.ZoneSanitaire, style: 'width:280px;max-width:none', oninput: e => { valeurs[cle(z)] = e.target.value; modifies[cle(z)] = 1; } })))))))
        : h('div.carte.vide', 'Aucun résultat.'));
      if (departements.length) corps.appendChild(h('div.carte', h('h3', 'Liens d’inscription des départements'), departements.map(x => h('p', h('b', x.Departement), ' ', boutonLien('Département ' + x.Departement, x.Lien)))));
      compte.textContent = l.length + ' zone(s) sanitaire(s), ' + zones.filter(z => (valeurs[cle(z)] || '').trim()).length + ' sigle(s) renseigné(s)';
    }
    // Lignes copiées d'Excel : Département, Zone sanitaire, [Formation sanitaire], Sigle
    const saisie = h('textarea', { rows: 6, style: 'width:100%', placeholder: 'ZOU\tDjidja-Abomey-Agbangnizoun\t\tDAA', 'aria-label': 'Lignes copiées depuis Excel' });
    function coller() {
      let pris = 0; const rejets = [];
      saisie.value.split(/\r?\n/).filter(x => x.trim()).forEach(ligne => {
        const c = ligne.split(ligne.indexOf('\t') !== -1 ? '\t' : ';').map(x => x.trim());
        if (net(c[0]) === 'departement') return;
        const sigle = c.length > 2 ? c[c.length - 1] : '';
        const z = zones.find(z => net(z.ZoneSanitaire) === net(c[1]) && net(z.Departement) === net(c[0]));
        if (!z || !sigle) { rejets.push(ligne); return; }
        valeurs[cle(z)] = sigle; modifies[cle(z)] = 1; pris++;
      });
      saisie.value = rejets.join('\n'); dessiner();
      U.toast(pris + ' sigle(s) repris. Cliquez sur « Enregistrer les sigles ».' + (rejets.length ? ' ' + rejets.length + ' ligne(s) non reconnue(s) restent dans le cadre.' : ''), !!rejets.length);
    }
    const modele = () => U.telecharger('zones_sanitaires_sigles.csv', U.csv([['Département', 'Zone sanitaire', 'Formation sanitaire', 'Sigle']].concat(zones.map(z => [z.Departement, z.ZoneSanitaire, (z.FS || []).join(', '), valeurs[cle(z)]]))));
    const blocColler = h('details.carte', h('summary', h('b', 'Importer depuis Excel')),
      h('p.petit.muet', 'Téléchargez le tableau, remplissez la colonne Sigle, puis copiez les lignes et collez-les ici. La colonne des formations sanitaires peut rester vide.'),
      h('button.btn.sec.petit', { type: 'button', onclick: modele }, 'Télécharger le tableau'), saisie, h('button.btn.petit', { type: 'button', onclick: coller }, 'Reprendre les sigles'));
    async function renommer(z) {
      const n = (window.prompt('Nouveau nom de la zone « ' + z.ZoneSanitaire + ' » (' + z.Departement + ')', z.ZoneSanitaire) || '').trim();
      if (!n || n === z.ZoneSanitaire) return;
      if (Object.keys(modifies).length) return U.toast('Enregistrez d’abord les sigles.', true);
      try { await U.appel('renameZone', { departement: z.Departement, ancien: z.ZoneSanitaire, nouveau: n }); U.toast('Zone renommée.'); zonesSanitaires(zone); }
      catch (e) { U.toast(e.message, true); }
    }
    async function supprimer(z) {
      if (!window.confirm('Supprimer la zone « ' + z.ZoneSanitaire + ' » (' + z.Departement + ') ? Son compte sera désactivé.')) return;
      try { await U.appel('deleteZone', { departement: z.Departement, zoneSanitaire: z.ZoneSanitaire }); U.toast('Zone supprimée.'); zonesSanitaires(zone); }
      catch (e) { U.toast(e.message, true); }
    }
    async function enregistrer() {
      const liste = zones.filter(z => modifies[cle(z)]).map(z => ({ departement: z.Departement, zoneSanitaire: z.ZoneSanitaire, sigle: (valeurs[cle(z)] || '').trim() }));
      if (!liste.length) return U.toast('Aucune modification à enregistrer.');
      bEnr.disabled = true;
      try { const r = await U.appel('saveZones', { zones: liste }); Object.keys(modifies).forEach(k => delete modifies[k]); U.toast(r.modifies + ' sigle(s) enregistré(s).'); zonesSanitaires(zone); }
      catch (e) { U.toast(e.message, true); bEnr.disabled = false; }
    }
    window.onbeforeunload = () => Object.keys(modifies).length ? 'Des sigles ne sont pas enregistrés.' : undefined;
    const deps = [...new Set(zones.map(z => z.Departement))].sort();
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Zone sanitaire'), h('p', 'Paramétrez le sigle de chaque zone sanitaire. Il remplace le nom complet sur les rapports, les fiches, les courbes et les cartes ; sans sigle, le nom complet est utilisé.')), h('div.barre', bEnr)),
      blocColler,
      h('div.barre', { style: 'margin-bottom:12px' }, h('select', { 'aria-label': 'Département', onchange: e => { etat.departement = e.target.value; dessiner(); } }, h('option', { value: '' }, 'Tous les départements'), deps.map(d => h('option', { value: d }, d))),
        h('input', { type: 'search', placeholder: 'Rechercher une zone ou un sigle…', style: 'max-width:240px', oninput: e => { etat.q = e.target.value; dessiner(); } }), compte), corps);
    dessiner();
  }

  // ------------------------------------------------------------------ Comptes
  // Lien d'inscription propre à UN service (jamais plusieurs services ni plusieurs structures)
  const boutonLien = (nom, jeton) => h('button.btn.sec.petit', { type: 'button', onclick: () => {
    const lien = location.origin + location.pathname + '#/inscription/' + jeton;
    U.modale('Lien d’inscription — ' + nom, h('div', h('p', 'Envoyez ce lien aux seules personnes de ce niveau. Vous acceptez ensuite leur demande dans la liste des comptes.'), h('input', { type: 'text', readonly: true, value: lien, style: 'width:100%', onfocus: e => e.target.select() })),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(lien); U.toast('Lien copié.'); } catch (e) { U.toast('Sélectionnez le lien puis copiez-le.', true); } } }, 'Copier le lien')]);
  } }, 'Lien');
  async function lienService(sv) {
    const lien = location.origin + location.pathname + '#/inscription/S-' + sv.ID;
    if (/labo/i.test(sv.Nom)) {
      let u; try { u = (await U.appel('listUsers', {})).users.find(x => x.ServiceId === sv.ID && x.Actif === 'Oui' && x.MotDePasse); } catch (e) { return U.toast(e.message, true); }
      if (!u) return U.toast('Compte du laboratoire indisponible : il est créé à la connexion du point focal.', true);
      const message = 'Laboratoire — lien : ' + lien + '\nIdentifiant : ' + u.Telephone + '\nMot de passe provisoire : ' + u.MotDePasse;
      return U.modale('Accès du laboratoire', h('div', h('p', 'Partagez ce message aux seuls acteurs du laboratoire.'), h('textarea', { readonly: true, rows: 6, style: 'width:100%' }, message)),
        fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: async () => { try { if (navigator.share) await navigator.share({ text: message }); else { await navigator.clipboard.writeText(message); U.toast('Message copié.'); } } catch (e) { if (e.name !== 'AbortError') U.toast('Sélectionnez le texte puis copiez-le.', true); } } }, 'Partager')]);
    }
    U.modale('Lien d’inscription — ' + sv.Nom, h('div', h('p', 'Envoyez ce lien aux personnes de ' + (sv.ParentId ? 'cette division' : 'ce service') + ' uniquement. Il ouvre sa page de connexion (celles qui ont déjà un compte se connectent). Les autres cliquent sur « m’inscrire » : le centre et ' + (sv.ParentId ? 'la division' : 'le service') + ' sont déjà fixés, elles choisissent leur fonction : ', h('b', sv.ParentId ? 'chef de division' : 'surveillant de pavillon / chef de service'), ' (rapport hebdomadaire) ou ', h('b', 'agent'), ' (fiches de notification), puis créent leur compte. Vous acceptez ensuite leur demande dans la liste des comptes.'),
      h('input', { type: 'text', readonly: true, value: lien, style: 'width:100%', onfocus: e => e.target.select() })),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer'), h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(lien); U.toast('Lien copié.'); } catch (e) { U.toast('Sélectionnez le lien puis copiez-le.', true); } } }, 'Copier le lien')]);
  }
  // Services d'une formation sanitaire (maternité, dispensaire, pédiatrie…)
  function servicesBloc(fsId, nomFs) {
    const cont = h('div.carte');
    async function dessiner() {
      const { services, hopital } = await U.appel('listServices', { fsId });
      let nom = '', parentId = '', division = false;
      const principaux = services.filter(x => !x.ParentId && x.Actif === 'Oui' && !/labo/i.test(x.Nom));
      const champ = h('input', { type: 'text', 'aria-label': 'Nom', placeholder: 'Nom du nouveau service (ex. Pédiatrie)', style: 'flex:1;min-width:200px', oninput: e => { nom = e.target.value; } });
      const choixParent = h('select', { 'aria-label': 'Service existant', onchange: e => { parentId = e.target.value; } }, h('option', { value: '' }, '— Choisir le service —'), principaux.map(x => h('option', { value: x.ID }, x.Nom)));
      const blocParent = h('div', { style: 'margin-top:10px' }, choixParent);
      blocParent.hidden = true;
      const mode = (val, texte) => h('label', { style: 'margin-right:18px;cursor:pointer' }, h('input', { type: 'radio', name: 'ajout-' + fsId, checked: division === val, onchange: () => basculer(val) }), ' ' + texte);
      const radioService = mode(false, 'Créer un nouveau service'), radioDivision = mode(true, 'Ajouter une division à un service existant');
      const basculer = val => { division = val; blocParent.hidden = !val; champ.placeholder = val ? 'Nom de la division (ex. Néonatologie)' : 'Nom du nouveau service (ex. Pédiatrie)'; };
      // Raccourci depuis la ligne d’un service : le formulaire est prêt pour sa division
      const preparerDivision = id => { radioDivision.querySelector('input').checked = true; basculer(true); parentId = choixParent.value = id; champ.focus(); champ.scrollIntoView({ block: 'center' }); };
      const ajouter = async () => {
        if (division && !parentId) return U.toast('Choisissez le service auquel rattacher la division.', true);
        try { await U.appel('saveService', { fsId, nom, parentId: division ? parentId : '' }); U.toast(division ? 'Division ajoutée. Envoyez son lien d’inscription à son chef et à ses agents.' : 'Service créé.'); dessiner(); } catch (e) { U.toast(e.message, true); }
      };
      cont.innerHTML = '';
      cont.append(h('h2', 'Services' + (nomFs ? ' — ' + nomFs : '')),
        h('p.note', 'Un acteur rattaché à un service ne voit que les données de son service. Le chef d’un service voit aussi ses divisions, qui ont chacune leur lien, leur chef et leurs agents. Le point focal voit tout et valide le rapport du centre.'),
        hopital ? h('button.btn.sec.petit', { type: 'button', onclick: () => window.Tranches(fsId) }, 'Tranches d’âge des divisions') : null,
        h('div', { style: 'margin:10px 0' },
          hopital ? h('div', { style: 'margin-bottom:4px' }, radioService, radioDivision) : null, blocParent,
          h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px' }, champ, h('button.btn', { type: 'button', onclick: ajouter }, 'Ajouter'))),
        services.length ? h('div.defil', h('table.liste', h('tbody', services.map(sv => h('tr', h('td', sv.ParentId ? h('span', { style: 'padding-left:22px' }, '↳ ' + sv.Nom) : h('b', sv.Nom)), h('td', sv.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge', 'Désactivé')),
          h('td.droite', sv.Actif === 'Oui' ? [/labo/i.test(sv.Nom) ? h('span.badge.bleu', 'Service standard') : null, ' ', h('button.btn.petit', { title: 'Lien réservé à ce service : il ne permet de s’inscrire dans aucun autre service ni aucune autre structure', onclick: () => lienService(sv) }, /labo/i.test(sv.Nom) ? 'Lien et identifiants' : 'Lien d’inscription'), ' '] : null, hopital && !sv.ParentId && sv.Actif === 'Oui' && !/labo/i.test(sv.Nom) ? [h('button.btn.sec.petit', { type: 'button', onclick: () => preparerDivision(sv.ID) }, '+ Division'), ' '] : null, /labo/i.test(sv.Nom) && sv.Actif === 'Oui' ? null : [h('button.btn.sec.petit', { onclick: () => { let n = sv.Nom; U.modale(sv.ParentId ? 'Renommer la division' : 'Renommer le service', h('div.champ', h('label', sv.ParentId ? 'Nom de la division' : 'Nom du service'), h('input', { type: 'text', value: n, oninput: e => { n = e.target.value; } })),
              fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => { try { await U.appel('saveService', { id: sv.ID, fsId, nom: n }); fermer(); dessiner(); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer')]); } }, 'Renommer'), ' ',
            h('button.btn.sec.petit', { onclick: async () => { try { await U.appel('setServiceActif', { id: sv.ID, actif: sv.Actif !== 'Oui' }); dessiner(); } catch (e) { U.toast(e.message, true); } } }, sv.Actif === 'Oui' ? 'Désactiver' : 'Réactiver'), ' ',
            h('button.btn.danger.petit', { type: 'button', onclick: async () => {
              if (!await U.confirmer('Supprimer définitivement ' + (sv.ParentId ? 'la division' : 'le service') + ' « ' + sv.Nom + ' » ?', 'Supprimer', true)) return;
              try { await U.appel('deleteService', { id: sv.ID }); U.toast(sv.ParentId ? 'Division supprimée.' : 'Service supprimé.'); dessiner(); } catch (e) { U.toast(e.message, true); }
            } }, 'Supprimer')]))))))
          : h('p.muet', 'Aucun service : les acteurs voient alors les données du centre entier.'));
    }
    dessiner().catch(e => { cont.innerHTML = ''; cont.append(h('div.alerte.rouge', e.message)); });
    return cont;
  }

  // Zone sanitaire : valider toute la liste d’attente en une fois
  async function validerTout(personnes, apres) {
    const liste = personnes.filter(p => !p.remplacement);
    if (!liste.length || !await U.confirmer('Valider les ' + liste.length + ' personne(s) en attente dans la zone ? Chacune recevra son mot de passe provisoire par e-mail.', 'Valider tout')) return;
    const valides = [];
    let erreur = '';
    U.toast('Validation en cours : ne fermez pas la page…');
    for (let i = 0; i < liste.length; i += 15) {
      try { valides.push(...(await U.appel('validerAttente', { ids: liste.slice(i, i + 15).map(p => p.id) })).valides); }
      catch (e) { erreur = e.message; break; }
      if (liste.length > 15) U.toast(valides.length + ' sur ' + liste.length + ' validé(s)…');
    }
    // Sans e-mail parti, la zone doit pouvoir transmettre elle-même les accès
    const aDire = valides.filter(v => v.mdp && !v.envoye);
    const texte = aDire.map(v => v.nom + ' : identifiant ' + v.tel + ', mot de passe provisoire ' + v.mdp).join('\n');
    U.modale('Validation terminée', h('div', h('p', valides.length + ' compte(s) validé(s).'),
      erreur ? h('div.alerte.rouge', 'La validation s’est arrêtée : ' + erreur + ' Rouvrez « Mon équipe » pour valider ceux qui restent.') : null,
      aDire.length ? h('div', h('p', aDire.length + ' e-mail(s) non parti(s). Copiez ces accès et transmettez à chacun le sien :'), h('textarea', { readonly: true, rows: 10, style: 'width:100%' }, texte)) : null),
      f => [aDire.length ? h('button.btn.sec', { onclick: async () => { try { await navigator.clipboard.writeText(texte); U.toast('Accès copiés.'); } catch (e) { U.toast('Sélectionnez le texte pour le copier.', true); } } }, 'Copier') : null,
        h('button.btn', { onclick: f }, 'Fermer')]);
    if (apres) apres();
  }

  // Zone sanitaire : la liste des personnes selon l’état de leur compte, et des centres sans compte
  async function equipeZone(zone) {
    const { centres } = await U.appel('equipeZone', {});
    const blocAttente = h('div');
    // Affectation d'un agent d'un centre de santé public vers un autre
    function affecter() {
      const publics = centres.filter(c => c.affectable), f = { id: '', fsId: '', fonction: 'AGENT', serviceId: '' };
      const gens = publics.flatMap(c => c.comptes.filter(u => u.etat === 'Connecté' || u.etat === 'Pas encore connecté').map(u => ({ u, c })))
        .sort((x, y) => x.u.nom.localeCompare(y.u.nom));
      const sv = h('select', { onchange: e => { f.serviceId = e.target.value; } }), blocSv = h('div.champ', { hidden: true }, h('label', 'Service dans le nouveau centre *'), sv);
      const voirServices = () => { const c = publics.find(x => x.id === f.fsId), l = c && f.fonction === 'AGENT' ? c.services : []; blocSv.hidden = !l.length; f.serviceId = '';
        sv.replaceChildren(h('option', { value: '' }, '— Choisir —'), ...l.map(s => h('option', { value: s.id }, s.nom))); };
      const liste = (lib, cle, options) => h('div.champ', h('label', lib), h('select', { onchange: e => { f[cle] = e.target.value; voirServices(); } }, options.map(o => h('option', { value: o[0] }, o[1]))));
      U.modale('Affecter un agent', h('div',
        liste('Personne *', 'id', [['', '— Choisir —']].concat(gens.map(g => [g.u.id, g.u.nom + ' (' + g.u.role + ', ' + g.c.nom + ')']))),
        liste('Nouveau centre *', 'fsId', [['', '— Choisir —']].concat(publics.map(c => [c.id, c.nom + ' (' + c.commune + ')']))),
        liste('Fonction *', 'fonction', [['AGENT', 'Agent'], ['CHEF', 'Chef poste']]), blocSv,
        h('p.muet.petit', 'Les données déjà saisies restent à l’ancien centre, ainsi que son cachet.')),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        if (!f.id || !f.fsId) { U.toast('Choisissez la personne et le nouveau centre.', true); return; }
        try {
          let r = await U.appel('affecter', f);
          if (r.posteOccupe) {
            if (!await U.confirmer(r.posteOccupe + ' est déjà chef poste de ce centre. En confirmant, cette personne devient agent du centre.', 'Confirmer')) return;
            r = await U.appel('affecter', Object.assign({ remplacer: true }, f));
          }
          fermer(); U.toast('Affectation enregistrée.'); equipeZone(zone);
        } catch (e) { U.toast(e.message, true); }
      } }, 'Affecter')]);
    }
    async function chargerAttente() {
      let p;
      try { p = (await U.appel('attenteZone', {})).personnes; }
      catch (e) { blocAttente.replaceChildren(h('div.alerte.rouge', 'Liste d’attente indisponible : ' + e.message)); return; }
      if (!p.length) { blocAttente.replaceChildren(); return; }
      const enBloc = p.filter(x => !x.remplacement);
      const accepter = async x => { try { const r = await U.appel('setUserActif', { id: x.id, actif: true });
        if (r.mdp && !r.envoye) U.modale('Accès à transmettre', h('p', 'L’e-mail n’est pas parti. Identifiant : ' + r.identifiant + ' ; mot de passe provisoire : ' + r.mdp), f => [h('button.btn', { onclick: f }, 'Fermer')]);
        else U.toast('Compte accepté.');
        equipeZone(zone); } catch (e) { U.toast(e.message, true); } };
      blocAttente.replaceChildren(h('div.carte', { style: 'margin-bottom:12px' }, h('h3', 'En attente de validation (' + p.length + ')'),
        enBloc.length ? h('button.btn', { type: 'button', onclick: () => validerTout(p, () => equipeZone(zone)) }, 'Valider tout (' + enBloc.length + ')') : null,
        h('ol', p.map(x => h('li', { style: 'margin-top:6px' }, x.nom + ' (' + x.tel + ') – ' + x.fonction + (x.lieu ? ', ' + x.lieu : ''),
          x.remplacement ? h('div', h('span.muet.petit', 'Demande à remplacer le responsable actuel : non comprise dans « Valider tout ». '),
            h('button.btn.sec.petit', { type: 'button', onclick: async () => { if (await U.confirmer('Valider ' + x.nom + ' comme responsable ? Le responsable actuel deviendra agent.', 'Valider')) accepter(x); } }, 'Valider')) : null)))));
    }
    const etat = { commune: '', secteur: '', situation: '' }, corps = h('div');
    const SITUATIONS = [['Connecté', 'Vraiment connectés'], ['Pas encore connecté', 'Compte créé, jamais connecté'],
      ['En attente', 'Inscrits, en attente de validation'], ['Désactivé', 'Comptes désactivés'], ['sans', 'Centres sans compte']];
    const lignes = (cle, l) => cle === 'sans' ? l.filter(c => !c.comptes.length).map(c => c.nom + ' (' + c.commune + ')')
      : l.flatMap(c => c.comptes.filter(u => u.etat === cle).map(u => u.nom + ' – ' + c.nom));
    // Le confessionnel est compté avec le privé
    const SECTEURS = [['public', 'Public'], ['prive', 'Privé']];
    const secteurDe = c => /^pub/i.test(c.secteur || 'Public') ? 'public' : 'prive';
    const partager = async message => {
      try {
        if (navigator.share) await navigator.share({ text: message });
        else { await navigator.clipboard.writeText(message); U.toast('Liste copiée : collez-la dans WhatsApp ou un e-mail.'); }
      } catch (e) {
        if (e.name !== 'AbortError') U.modale('Liste à partager', h('textarea', { readonly: true, rows: 10, style: 'width:100%' }, message), f => [h('button.btn', { onclick: f }, 'Fermer')]);
      }
    };
    function dessiner() {
      const l = centres.filter(c => (!etat.commune || c.commune === etat.commune) && (!etat.secteur || secteurDe(c) === etat.secteur));
      const groupes = SITUATIONS.map(([cle, titre]) => ({ cle, titre, total: lignes(cle, l).length,
        parts: SECTEURS.filter(x => !etat.secteur || x[0] === etat.secteur).map(([k, nom]) => ({ nom, noms: lignes(cle, l.filter(c => secteurDe(c) === k)) })) }));
      const vus = groupes.filter(g => !etat.situation || g.cle === etat.situation);
      const texte = vus.filter(g => g.total).map(g => g.titre + (etat.commune ? ' — ' + etat.commune : '') + ' (' + g.total + ')\n' +
        g.parts.filter(x => x.noms.length).map(x => x.nom + ' (' + x.noms.length + ') :\n' + x.noms.map((n, i) => (i + 1) + '. ' + n).join('\n')).join('\n')).join('\n\n');
      corps.innerHTML = '';
      corps.append(h('div.compteurs', groupes.map(g => h('div.compteur', h('b', String(g.total)), h('span', g.titre)))),
        h('div.barre', { style: 'margin-bottom:12px' }, h('button.btn.petit', { type: 'button', disabled: !texte, onclick: () => partager(texte) }, 'Partager la liste')),
        ...vus.map(g => h('div.carte', h('h3', g.titre + ' (' + g.total + ')'),
          g.parts.map(x => h('div', h('h4', x.nom + ' (' + x.noms.length + ')'),
            x.noms.length ? h('ol', x.noms.map(n => h('li', n))) : h('p.muet', 'Personne dans cette liste.'))))));
    }
    const choix = (lib, cle, options) => h('select', { 'aria-label': lib, onchange: e => { etat[cle] = e.target.value; dessiner(); } }, options.map(o => h('option', { value: o[0] }, o[1])));
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Mon équipe'), h('p', 'Qui est connecté, qui ne l’est pas encore.'))),
      h('div.barre', { style: 'margin-bottom:10px' },
        choix('Commune', 'commune', [['', 'Toutes les communes']].concat(Array.from(new Set(centres.map(c => c.commune))).sort().map(c => [c, c]))),
        choix('Secteur', 'secteur', [['', 'Public et privé']].concat(SECTEURS)),
        choix('Situation', 'situation', [['', 'Toutes les situations']].concat(SITUATIONS)),
        h('button.btn', { type: 'button', onclick: affecter }, 'Affecter un agent')), blocAttente, corps);
    dessiner();
    chargerAttente();
  }

  async function equipe(zone) {
    const fs = U.Session.get().fs || {};
    zone.innerHTML = '';
    const c = h('div');
    zone.append(h('div.titre-page', h('div', h('h1', 'Mon équipe'), h('p', 'Créez les services de votre centre et les comptes des acteurs qui notifient. Vous validez le rapport hebdomadaire du centre.'))), servicesBloc(fs.ID, fs.Nom), h('div', { style: 'height:16px' }), c);
    await comptes(c, { focal: true });
  }

  async function comptes(zone, opt) {
    const focal = !!(opt && opt.focal);
    const [{ users }, fsListe] = await Promise.all([U.appel('listUsers', {}), focal ? Promise.resolve([]) : chargerFS()]);
    const moi = U.Session.get().user;
    const NOM_ROLE = { ADMIN: 'Administrateur', FOCAL: 'Point focal', ACTEUR: 'Acteur', ECRAN: 'Affichage' };
    // Mot de passe visible (aussi dans la colonne MotDePasse du Google Sheet)
    function motDePasse(u) {
      if (u.Actif === 'Attente' && !u.MotDePasse) return h('span.muet.petit', 'Envoyé à la validation');
      if (!u.MotDePasse) return h('span.muet.petit', 'Personnel (choisi par l’utilisateur)');
      const cache = h('code.mdp', '••••••••');
      let visible = false;
      return h('span.mdp-ligne', cache, ' ', h('button.btn.sec.petit', { type: 'button', 'aria-label': 'Afficher ou masquer le mot de passe', onclick: () => { visible = !visible; cache.textContent = visible ? u.MotDePasse : '••••••••'; } }, 'Voir'),
        ' ', h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(u.MotDePasse); U.toast('Mot de passe copié.'); } catch (e) { U.toast(u.MotDePasse); } } }, 'Copier'));
    }
    function modifier(u) {
      const e = Object.assign({ Nom: '', Prenom: '', Telephone: '', Role: focal ? 'ACTEUR' : 'FOCAL', FSId: focal ? (moi.FSId || '') : '', ServiceId: '', Qualification: '', Email: '' }, u || {});
      let mdp = '';
      const champ = (lib, k, o) => h('div.champ' + (o && o.w ? '.w' + o.w : ''), h('label', lib), h('input', { type: 'text', value: e[k], oninput: ev => { e[k] = ev.target.value; } }));
      const svSel = h('select', { onchange: ev => { e.ServiceId = ev.target.value; } });
      const blocSv = h('div.champ.w2', h('label', 'Service ou division (l’acteur ne verra que ses données)'), svSel);
      async function chargerServices() {
        svSel.innerHTML = ''; svSel.appendChild(h('option', { value: '' }, '— Aucun : tout le centre —'));
        if (!e.FSId) return;
        try { const r = await U.appel('listServices', { fsId: e.FSId }); const noms = {}; r.services.forEach(x => { noms[x.ID] = x.Nom; }); r.services.filter(x => x.Actif === 'Oui' || x.ID === e.ServiceId).forEach(x => svSel.appendChild(h('option', { value: x.ID, selected: x.ID === e.ServiceId }, x.ParentId && noms[x.ParentId] ? noms[x.ParentId] + ' › ' + x.Nom : x.Nom))); } catch (x) { U.toast(x.message, true); }
      }
      const fsSel = h('select', { onchange: ev => { e.FSId = ev.target.value; e.ServiceId = ''; chargerServices(); } }, h('option', { value: '' }, '— Choisir —'),
        fsListe.filter(f => f.Actif === 'Oui' || f.ID === e.FSId).sort((a, b) => a.Commune.localeCompare(b.Commune) || a.Nom.localeCompare(b.Nom)).map(f => h('option', { value: f.ID, selected: f.ID === e.FSId }, f.Commune + ' — ' + f.Nom)));
      const blocFs = h('div.champ.w2', h('label', 'Formation sanitaire *'), fsSel);
      const afficher = () => { blocFs.hidden = focal || e.Role === 'ADMIN'; blocSv.hidden = e.Role !== 'ACTEUR'; };
      const role = h('select', { onchange: ev => { e.Role = ev.target.value; afficher(); } },
        ['FOCAL', 'ACTEUR', 'ADMIN'].map(r => h('option', { value: r, selected: e.Role === r }, r === 'FOCAL' ? 'Point focal d’une formation sanitaire (valide le rapport)' : r === 'ACTEUR' ? 'Acteur / notificateur (service ou centre)' : 'Administrateur')));
      afficher(); chargerServices();
      const pw = h('input', { type: 'text', autocomplete: 'off', value: u && u.MotDePasse ? u.MotDePasse : '', placeholder: u ? 'Laisser vide pour ne pas changer' : 'Laisser vide : créé automatiquement', oninput: ev => { mdp = ev.target.value; } });
      if (u && u.MotDePasse) mdp = u.MotDePasse;
      U.modale(u ? 'Modifier le compte' : 'Nouveau compte', h('div.grille', { style: 'grid-template-columns:1fr 1fr' }, champ('Nom *', 'Nom'), champ('Prénom', 'Prenom'), champ('Téléphone (identifiant) *', 'Telephone'), champ('Qualification', 'Qualification'), champ('Adresse e-mail *', 'Email'), h('label.champ.w2', h('span', h('input', { type: 'checkbox', checked: e.Portee === 'RESP', onchange: ev => { e.Portee = ev.target.checked ? 'RESP' : ''; } }), ' Surveillant de pavillon / chef de service ou de division (remplit le rapport hebdomadaire) — décoché : agent, fiches de notification seulement')),
        e.Role === 'ACTEUR' && U.estMedecin(e.Qualification) ? h('div.champ.w2', h('label', 'Médecin : passe-t-il d’un service à l’autre à l’hôpital ?'), h('select', { onchange: ev => { e.ServicesMultiples = ev.target.value; } }, [['', 'Oui (par défaut)'], ['Oui', 'Oui'], ['Non', 'Non']].map(o => h('option', { value: o[0], selected: o[0] === (e.ServicesMultiples || '') }, o[1])))) : null,
        focal ? null : h('div.champ.w2', h('label', 'Rôle'), role), focal ? null : h('div.champ.w2', h('label', 'Portée (point focal seulement)'), h('select', { onchange: ev => { e.Portee = ev.target.value; } }, [['', 'Sa formation sanitaire'], ['COMMUNE', 'Toute sa commune'], ['ZONE', 'RCSE (toute sa zone sanitaire)'], ['DEPARTEMENT', 'Département (lecture seule)']].map(o => h('option', { value: o[0], selected: o[0] === (e.Portee || '') }, o[1])))), blocFs, blocSv,
        h('div.champ.w2', h('label', u ? 'Nouveau mot de passe provisoire' : 'Mot de passe provisoire'), h('div', { style: 'display:flex;gap:8px' }, pw, h('button.btn.sec', { type: 'button', onclick: () => { mdp = U.mdpAlea(); pw.value = mdp; } }, 'Générer')),
          h('span.note', 'Envoyé par e-mail ; la personne devra le changer à la première connexion.'))),
      fermer => [h('button.btn.sec', { onclick: fermer }, 'Annuler'), h('button.btn', { onclick: async () => {
        try { const r = await U.appel('saveUser', { id: u && u.ID, nom: e.Nom, prenom: e.Prenom, telephone: e.Telephone, role: e.Role, portee: e.Portee || '', responsable: e.Portee === 'RESP', fsId: e.FSId, serviceId: e.ServiceId, qualification: e.Qualification, multiples: e.ServicesMultiples, email: e.Email, motDePasse: mdp });
          fermer(); if (r.mdp && !r.envoye) U.modale('Compte créé', h('p', 'E-mail non envoyé. Communiquez : ' + e.Telephone + ' / ' + r.mdp), f => [h('button.btn', { onclick: f }, 'Fermer')]); else U.toast(r.envoye ? 'Compte enregistré. Le mot de passe provisoire a été envoyé par e-mail.' : 'Compte enregistré.'); comptes(zone, opt); } catch (x) { U.toast(x.message, true); }
      } }, 'Enregistrer')]);
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', focal ? h('h2', 'Acteurs de mon centre') : h('h1', 'Comptes'), h('p', 'Identifiants et mots de passe de tous les comptes. Les modifications faites ici ou directement dans l’onglet « Utilisateurs » du Google Sheet s’appliquent dans les deux sens.')), h('button.btn', { onclick: () => modifier(null) }, 'Nouveau compte')),
      users.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Nom', 'Identifiant (téléphone)', 'Mot de passe', 'Rôle', focal ? 'Service' : 'Formation sanitaire / service', 'État', ''].map(t => h('th', t)))),
        h('tbody', users.map(u => h('tr', h('td.auteur', U.personne((u.Prenom + ' ' + u.Nom).trim(), u.Photo)), h('td', u.Telephone), h('td', motDePasse(u)), h('td', h('span.badge' + (u.Role === 'ADMIN' ? '.bleu' : ''), u.Role === 'ACTEUR' ? (u.Portee === 'RESP' ? (/ › /.test(u.ServiceNom || '') ? 'Chef de division' : 'Surveillant / chef de service') : 'Agent') : (NOM_ROLE[u.Role] || u.Role))),
          h('td', focal ? (u.ServiceNom || 'Tout le centre') : (u.FSNom ? u.FSNom + ' (' + u.Commune + ')' + (u.ServiceNom ? ' — ' + u.ServiceNom : '') : '—')),
          h('td', u.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge.rouge', u.Actif === 'Attente' ? 'En attente' : 'Désactivé')),
          h('td.droite', h('button.btn.sec.petit', { onclick: () => modifier(u) }, 'Modifier'), ' ',
            u.ID === moi.ID ? null : [h('button.btn.sec.petit', { onclick: async () => { try { const r = await U.appel('setUserActif', { id: u.ID, actif: u.Actif !== 'Oui' }); if (r.mdp) U.modale('Compte accepté', h('p', r.envoye ? 'Le mot de passe provisoire a été envoyé par e-mail.' : 'E-mail non envoyé. Communiquez : ' + r.identifiant + ' / ' + r.mdp), f => [h('button.btn', { onclick: f }, 'Fermer')]); comptes(zone, opt); } catch (e) { U.toast(e.message, true); } } }, u.Actif === 'Oui' ? 'Désactiver' : u.Actif === 'Attente' ? 'Accepter' : 'Réactiver'), ' ',
              h('button.btn.danger.petit', { onclick: async () => { if (await U.confirmer('Supprimer définitivement le compte de ' + u.Prenom + ' ' + u.Nom + ' ?', 'Supprimer', true)) { try { await U.appel('deleteUser', { id: u.ID }); comptes(zone, opt); } catch (e) { U.toast(e.message, true); } } } }, 'Supprimer')])))))) : h('div.carte.vide', 'Aucun compte.'));
  }

  // ------------------------------------------------------------------ Comptes des agents : désactiver / réactiver
  async function agents(zone) {
    const { agents: liste } = await U.appel('listAgents', {});
    const changer = async (u, actif) => {
      const nom = (u.Prenom + ' ' + u.Nom).trim();
      if (!actif && !await U.confirmer('Désactiver le compte de ' + nom + ' ? Il ne pourra plus se connecter ni envoyer de fiche. Ses fiches déjà envoyées sont conservées.', 'Désactiver', true)) return;
      try { await U.envoyer('setAgentActif', { id: u.ID, actif }); U.toast(actif ? 'Compte réactivé.' : 'Compte désactivé.'); await agents(zone); } catch (e) { U.toast(e.message, true); }
    };
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Comptes des agents'), h('p', 'Désactivez le compte d’un agent qui n’est plus à son poste. Vous pouvez le réactiver.'))),
      liste.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['Nom', 'Téléphone', 'Rôle', 'Formation sanitaire', 'Service ou unité', 'État', ''].map(t => h('th', t)))),
        h('tbody', liste.sort((a, b) => a.FSNom.localeCompare(b.FSNom) || String(a.Nom).localeCompare(String(b.Nom))).map(u => h('tr', h('td.auteur', U.personne((u.Prenom + ' ' + u.Nom).trim(), u.Photo)), h('td', String(u.Telephone)), h('td', u.Responsable ? 'Surveillant / chef de service' : 'Agent'), h('td', u.FSNom), h('td', u.ServiceNom || 'Tout le centre'),
          h('td', u.Actif === 'Oui' ? h('span.badge.vert', 'Actif') : h('span.badge.rouge', 'Désactivé')),
          h('td.droite', h('button.btn.sec.petit', { type: 'button', onclick: () => changer(u, u.Actif !== 'Oui') }, u.Actif === 'Oui' ? 'Désactiver' : 'Réactiver'))))))) : h('div.carte.vide', 'Aucun compte d’agent.'));
  }

  // ------------------------------------------------------------------ Synthèse
  async function synthese(zone) {
    const ses = U.Session.get(), admin = ses.user.Role === 'ADMIN';
    const fsListe = admin ? await chargerFS() : [];
    const cur = U.semaineEpi(U.today());
    const etat = { annee: cur.annee, semaine: cur.semaine, semaineFin: cur.semaine, departement: '', zoneSanitaire: '', commune: '' };
    const corps = h('div');
    const debut = h('select', { 'aria-label': 'Première semaine', onchange: e => { etat.semaine = +e.target.value; if (etat.semaineFin < etat.semaine) { etat.semaineFin = etat.semaine; fin.value = etat.semaine; } charger(); } });
    const fin = h('select', { 'aria-label': 'Dernière semaine', onchange: e => { etat.semaineFin = +e.target.value; if (etat.semaine > etat.semaineFin) { etat.semaine = etat.semaineFin; debut.value = etat.semaine; } charger(); } });
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = +e.target.value; semaines(); charger(); } }, [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: a === etat.annee }, a)));
    function semaines() {
      const max = etat.annee === cur.annee ? cur.semaine : U.nbSemaines(etat.annee);
      [debut, fin].forEach(s => { s.innerHTML = ''; for (let i = 1; i <= max; i++) s.appendChild(h('option', { value: i }, 'S' + i)); });
      etat.semaine = Math.min(etat.semaine, max); etat.semaineFin = Math.min(etat.semaineFin, max); debut.value = etat.semaine; fin.value = etat.semaineFin;
    }
    semaines();
    function rapportPdf(d) {
      const u = ses.user, fs = ses.fs || {};
      const cachet = (admin || ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(u.Portee) !== -1 ? u.Cachet : fs.Cachet) || '';
      let lieu = fs;
      if (admin) {
        const l = fsListe.filter(x => (!etat.departement || x.Departement === etat.departement) && (!etat.zoneSanitaire || x.ZoneSanitaire === etat.zoneSanitaire) && (!etat.commune || x.Commune === etat.commune));
        const un = (k, tous) => { const v = Array.from(new Set(l.map(x => x[k]).filter(Boolean))); return v.length === 1 ? v[0] : tous; };
        lieu = { Departement: etat.departement || un('Departement', 'Tous'), ZoneSanitaire: etat.zoneSanitaire || un('ZoneSanitaire', 'Toutes'), ZoneSigle: un('ZoneSigle', ''), Commune: etat.commune || un('Commune', 'Toutes'), Nom: 'Toutes' };
      } else if (u.Portee === 'DEPARTEMENT') lieu = { Departement: fs.Departement, ZoneSanitaire: 'Toutes', Commune: 'Toutes', Nom: 'Toutes' };
      else if (u.Portee === 'ZONE') lieu = { Departement: fs.Departement, ZoneSanitaire: fs.ZoneSanitaire, ZoneSigle: fs.ZoneSigle, Commune: 'Toutes', Nom: 'Toutes' };
      Rapport.imprimer(d.data, { annee: etat.annee, semaine: etat.semaine, semaineFin: etat.semaineFin, fs: Object.assign({}, lieu, { Cachet: cachet }), soumis: d.valide ? { statut: 'Validé', validateur: Object.assign({}, u, { Cachet: cachet }) } : { statut: 'Brouillon' } });
    }
    // Zone : validation de la semaine ; département : zones qui n'ont pas encore validé
    function etatZone(r) {
      if (r.zones) {
        const m = r.zones.filter(z => z.manque.length);
        return h('div.alerte', 'Seules les semaines validées par les zones sanitaires sont comptées. ' + (m.length ? 'Non validé : ' + m.map(z => z.zone + ' (' + z.manque.map(s => 'S' + s).join(', ') + ')').join(' ; ') : 'Toutes les zones ont validé.'));
      }
      if (ses.user.Portee !== 'ZONE') return null;
      if (etat.semaine !== etat.semaineFin) return h('div.alerte', r.zoneValidee ? 'Toutes les semaines de la période sont validées.' : 'Pour valider, choisissez une seule semaine.');
      return h('div.alerte', r.zoneValidee ? 'Rapport de la zone validé : le département le voit. ' : 'Pas encore validé : le département ne le voit pas. ',
        r.zoneValidee ? null : h('button.btn.petit', { type: 'button', onclick: async () => {
          if (!await U.confirmer('Valider le rapport de la zone pour la semaine ' + etat.semaine + ' ?')) return;
          try { await U.appel('validerZone', { annee: etat.annee, semaine: etat.semaine }); U.toast('Rapport de la zone validé.'); charger(); } catch (e) { U.toast(e.message, true); }
        } }, 'Valider le rapport de la zone'));
    }
    function attente(l) {
      return l.length ? h('div.alerte.rouge', h('b', 'Méningite : ' + l.length + ' résultat(s) de laboratoire en attente'),
        l.slice(0, 30).map(x => h('p', 'S' + x.semaine + ' · ' + x.fs + ' · ' + x.patient))) : null;
    }
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Calcul…'));
      let r; try { r = await U.appel('synthese', etat); } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); return; }
      const d = Rapport.normaliser(r.data);
      corps.innerHTML = '';
      corps.append(h('div.compteurs', h('div.compteur', h('b', String(r.rapports)), h('span', 'rapports de centres validés')), h('div.compteur', h('b', String(r.fsActives)), h('span', 'formations sanitaires actives'))),
        etatZone(r), attente(r.attente || []),
        h('div.syn-large', Rapport.vue(d, false).el), Rapport.resume(d),
        h('div.barre', { style: 'margin-top:14px' }, h('button.btn', { type: 'button', onclick: () => rapportPdf({ data: d, valide: r.valide }) }, 'Télécharger le rapport (PDF)'),
          admin && !(ses.user.Signature && ses.user.Cachet) ? h('a.petit', { href: '#/compte' }, 'Ajoutez votre signature et votre cachet dans « Mon compte »') : null,
          h('button.btn.sec', { onclick: async () => {
          try { const x = await U.appel('exportRapports', etat); const G = FicheSchemas.REPORT.groupes;
            const ent = ['Année', 'Semaine', 'Département', 'Zone sanitaire', 'Commune', 'Formation sanitaire', 'Maladie'];
            ['Suspects', 'Décès', 'Confirmés'].forEach(c => G.forEach(g => ent.push(c + ' ' + g)));
            U.telecharger('rapports_S' + etat.semaine + '-S' + etat.semaineFin + '_' + etat.annee + '.csv', U.csv([ent].concat(x.lignes.map(l => [l.Annee, l.Semaine, l.Departement, l.ZoneSanitaire, l.Commune, l.FS, l.Maladie].concat(l.S, l.D, l.C)))));
          } catch (e) { U.toast(e.message, true); } } }, 'Exporter les lignes (CSV pour Excel)')));
    }
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Rapport hebdomadaire'), h('p', 'Total des rapports hebdomadaires sur une période et un territoire.'))),
      h('div.barre', { style: 'margin-bottom:14px' }, an, h('span.muet', 'de'), debut, h('span.muet', 'à'), fin, admin ? filtres(fsListe, etat, charger) : null,
        !admin && ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(ses.user.Portee) === -1 ? h('a.btn', { href: '#/rapport' }, 'Vérifier et valider la semaine') : null), corps);
    charger();
  }

  return { suivi, formationsSanitaires, zonesSanitaires, comptes, equipe, equipeZone, validerTout, agents, synthese, selecteurSemaine, filtres };
})();
