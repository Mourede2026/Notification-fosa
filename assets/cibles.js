/* Populations cibles de la zone, critères d'alerte et d'épidémie définis par le RCSE */
const Cibles = (function () {
  'use strict';
  const cle = s => U.norm(String(s)).replace(/[^a-z0-9]/gi, '').toLowerCase();
  // Lecture d'un classeur .xlsx sans bibliothèque (fonctionne hors connexion)
  async function lireXlsx(fichier) {
    const o = new Uint8Array(await fichier.arrayBuffer()), v = new DataView(o.buffer), td = new TextDecoder(), parts = {};
    let e = o.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Choisissez un fichier Excel .xlsx.');
    for (let p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); n--;) {
      const nl = v.getUint16(p + 28, true), loc = v.getUint32(p + 42, true), nom = td.decode(o.subarray(p + 46, p + 46 + nl));
      const deb = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true);
      parts[nom] = { z: v.getUint16(p + 10, true), d: o.subarray(deb, deb + v.getUint32(p + 20, true)) };
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    const xml = async n => new DOMParser().parseFromString(parts[n].z ? await new Response(new Blob([parts[n].d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : td.decode(parts[n].d), 'application/xml');
    const tags = (x, t) => [...x.getElementsByTagName(t)];
    const textes = parts['xl/sharedStrings.xml'] ? tags(await xml('xl/sharedStrings.xml'), 'si').map(s => tags(s, 't').map(t => t.textContent).join('')) : [];
    const feuilles = [];
    for (const n of Object.keys(parts).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()) {
      feuilles.push(tags(await xml(n), 'row').map(r => {
        const l = [];
        tags(r, 'c').forEach(c => {
          const col = [...c.getAttribute('r').replace(/\d/g, '')].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1;
          const val = (tags(c, 'v')[0] || tags(c, 't')[0] || {}).textContent;
          l[col] = c.getAttribute('t') === 's' ? textes[val] : val;
        });
        return l;
      }));
    }
    return feuilles;
  }
  // Repère la ligne d'en-tête « Total / Masc / Fém » ; la 1re colonne contient le nom (commune, arrondissement…)
  function extraire(feuilles, communes) {
    const unites = {}; let groupes = [];
    feuilles.forEach(f => {
      const i = f.findIndex(l => l.some(x => /^total$/i.test(String(x).trim())) && l.some(x => /^masc/i.test(String(x))));
      if (i < 1) return;
      const cols = []; f[i].forEach((x, c) => { if (/^total$/i.test(String(x).trim()) && f[i - 1][c]) cols.push(c); });
      if (!groupes.length) groupes = cols.map(c => String(f[i - 1][c]).trim());
      // fichier avec préfixes « ARROND: » : les lignes sans préfixe sont des villages
      const prefixes = f.some(l => /^arr/i.test(String(l[0] || '').trim()));
      f.slice(i + 1).forEach(l => {
        const brut = String(l[0] || '').trim();
        if (!brut || /^(fs|csa?|cs)\b/i.test(brut) || !Number(l[cols[0]])) return;
        const m = brut.match(/^(zone|com(?:mune)?|arr(?:ond(?:issement)?)?)\b\s*[:.]?\s*(.*)$/i);
        const nom = m ? m[2] || 'Zone' : brut, type = m ? ({ z: 'zone', c: 'commune', a: 'arrondissement' })[m[1][0].toLowerCase()] : communes.indexOf(cle(brut)) !== -1 ? 'commune' : prefixes ? 'village' : 'arrondissement';
        unites[type + '|' + cle(nom)] = { type, nom, t: cols.map(c => Math.round(Number(l[c]) || 0)) };
      });
    });
    return { groupes, unites: Object.values(unites) };
  }
  // Compilation départementale des populations importées par les zones, avec le total
  function compiler(zones) {
    const groupes = (zones.map(z => z.contenu.groupes).find(g => g && g.length)) || [], unites = [], total = groupes.map(() => 0), manquantes = [];
    zones.forEach(z => {
      const c = z.contenu, aligner = u => groupes.map(g => u.t[(c.groupes || []).indexOf(g)] || 0);
      const ligne = (c.unites || []).find(u => u.type === 'zone');
      if (!ligne) return manquantes.push(z.zone);
      aligner(ligne).forEach((v, i) => { total[i] += v; });
      unites.push({ type: 'zone', nom: z.zone, t: aligner(ligne) });
      c.unites.filter(u => u.type !== 'zone').forEach(u => unites.push({ type: u.type, nom: u.nom, t: aligner(u) }));
    });
    if (unites.length) unites.unshift({ type: 'departement', nom: 'Département', t: total });
    return { groupes, unites, manquantes };
  }
  async function lire() {
    const r = await U.appel('getCibles', {}), d = Object.assign({ groupes: [], unites: [], criteres: [] }, r.contenu);
    if (!r.zones) return d;
    const compile = compiler(r.zones), importe = d.unites.length > 0;
    return Object.assign(importe ? d : Object.assign(d, { groupes: compile.groupes, unites: compile.unites }), { compile, importe });
  }
  async function chercheur() {
    let d; try { d = await lire(); } catch (e) { return () => ''; }
    return nom => { const x = ['village', 'arrondissement', 'commune'].map(t => d.unites.find(u => u.type === t && cle(u.nom) === cle(nom))).find(Boolean); return x ? x.t[0] : ''; };
  }
  // Niveau atteint par maladie et par unité sur les N dernières semaines
  async function evaluer(d) {
    if (!d.criteres.length) return [];
    let w = U.semaineEpi(U.today()); const fin = w;
    const max = Math.max(...d.criteres.map(c => c.sem)), rang = [];
    for (let i = 0; i < max; i++) { rang.push(w.annee * 100 + w.semaine); w = U.semainePrec(w.annee, w.semaine); }
    const cas = (await U.appel('analyse', { source: 'fiches', anneeDebut: Math.floor(rang[rang.length - 1] / 100), anneeFin: fin.annee })).lignes;
    const out = [];
    d.criteres.forEach(c => {
      const periode = rang.slice(0, c.sem), n = {};
      cas.filter(x => x.Maladie === c.m && periode.indexOf(x.Annee * 100 + Number(x.Semaine)) !== -1 && (!c.confirmes || x.Statut === 'Confirmé')).forEach(x => {
        const nom = c.niv === 'zone' ? 'Zone' : c.niv === 'commune' ? x.Donnees.comResidence || x.Commune : x.Donnees.arrondissement;
        if (!nom) return;
        const k = cle(nom); (n[k] || (n[k] = { nom, n: 0 })).n++;
      });
      Object.keys(n).forEach(k => {
        const u = d.unites.find(u => u.type === c.niv && (c.niv === 'zone' || cle(u.nom) === k)), pop = u ? u.t[0] : 0;
        const val = c.mode === '100k' ? (pop ? Math.round(n[k].n * 1e6 / pop) / 10 : null) : n[k].n;
        const etat = val === null ? 'Population absente' : c.epidemie && val >= c.epidemie ? 'ÉPIDÉMIE' : c.alerte && val >= c.alerte ? 'ALERTE' : 'Sous le seuil';
        out.push({ c, unite: n[k].nom, n: n[k].n, pop, val, etat });
      });
    });
    return out;
  }
  function messages(res) {
    const h = U.h;
    return res.filter(r => r.etat === 'ALERTE' || r.etat === 'ÉPIDÉMIE').sort((a, b) => b.etat.localeCompare(a.etat)).map(r => h('div.alerte' + (r.etat === 'ÉPIDÉMIE' ? '.rouge' : ''),
      h('b', r.etat + ' : ' + r.c.m + ' — ' + r.unite), ' : ' + r.n + ' cas en ' + r.c.sem + ' semaine(s)' + (r.c.mode === '100k' ? ', soit ' + r.val + ' pour 100 000 habitants' : '') + '. ',
      r.etat === 'ÉPIDÉMIE' ? h('span', h('b', 'Faites immédiatement l’investigation '), 'et informez le niveau supérieur. ', h('a', { href: '#/investigations' }, 'Ouvrir les investigations')) : 'Vérifiez les cas et renforcez la surveillance. ',
      ' ', h('a', { href: '#/cibles' }, 'Détails')));
  }
  async function bandeau(zone) {
    try { zone.prepend(...messages(await evaluer(await lire()))); } catch (e) { /* hors connexion ou serveur pas à jour */ }
  }
  const table = (tete, lignes) => U.h('div.defil.an-defil', U.h('table.an-tcd', U.h('thead', U.h('tr', tete.map(t => U.h('th', t)))), U.h('tbody', lignes.map(l => U.h('tr', l.map(v => U.h('td.texte', v)))))));
  function champImport(communesConnues, recu) {
    return U.h('input', { type: 'file', accept: '.xlsx', onchange: async e => {
      try {
        const geo = (await (await fetch('assets/geo/communes-benin.geojson')).json()).features.map(x => cle(x.properties.shapeName));
        const r = extraire(await lireXlsx(e.target.files[0]), geo.concat(communesConnues));
        if (!r.unites.length) throw new Error('Tableau non reconnu : il faut les colonnes Total / Masc / Fém sous chaque tranche d’âge.');
        await recu(r);
      } catch (er) { U.toast(er.message, true); }
    } });
  }
  async function pageDep(zone) {
    const h = U.h, d = await lire(), k = d.compile, an = U.semaineEpi(U.today()).annee;
    const envoyer = async contenu => { await U.appel('setCibles', { contenu }); U.toast('Enregistré.'); pageDep(zone); };
    const cas = (await U.appel('analyse', { source: 'fiches', anneeDebut: an, anneeFin: an })).lignes;
    // population de chaque zone : fichier du département s'il la contient, sinon celle de la zone
    const popZone = z => { const x = (d.importe && d.unites.find(u => u.type === 'zone' && cle(u.nom) === cle(z))) || k.unites.find(u => u.type === 'zone' && cle(u.nom) === cle(z)); return x ? x.t[0] : 0; };
    const n = {};
    cas.filter(x => x.Statut !== 'Exclu' && x.Maladie).forEach(x => { const c = x.Maladie + '|' + x.ZoneSanitaire; n[c] = (n[c] || 0) + 1; });
    const indicateurs = Object.keys(n).sort().map(c => { const [m, z] = c.split('|'), p = popZone(z); return [m, z, String(n[c]), String(p || '—'), p ? String(Math.round(n[c] * 1e6 / p) / 10) : '—']; });
    const voir = us => table(['Type', 'Nom'].concat(d.groupes), us.map(u => [u.type, u.nom].concat(u.t.map(String))));
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Populations cibles'), h('p', 'Compilation des zones sanitaires et indicateurs du département.'))),
      h('div.carte', h('h2', 'Compilation des zones'), k.manquantes.length ? h('div.alerte', 'Total incomplet. Zones sans population importée : ' + k.manquantes.join(', ')) : null,
        k.unites.length ? table(['Zone'].concat(k.groupes), k.unites.filter(u => u.type === 'departement' || u.type === 'zone').map(u => [u.nom].concat(u.t.map(String)))) : h('p.note', 'Aucune zone n’a encore importé sa population.')),
      h('div.carte', h('h2', 'Incidence ' + an + ' par zone (pour 100 000 habitants)'), indicateurs.length ? table(['Maladie', 'Zone', 'Cas notifiés', 'Population', 'Incidence'], indicateurs) : h('p.note', 'Aucun cas notifié cette année.')),
      h('div.carte', h('h2', 'Fichier du département (facultatif)'), h('p', 'S’il est importé, il remplace la compilation pour les calculs.'), champImport([], envoyer),
        d.importe ? h('div', h('button.btn.sec.petit', { type: 'button', onclick: () => envoyer({}) }, 'Revenir à la compilation des zones'), voir(d.unites)) : null));
  }

  async function page(zone) {
    if (U.Session.get().user.Portee === 'DEPARTEMENT') return pageDep(zone);
    const h = U.h, d = await lire(), res = await evaluer(d);
    const enregistrer = async () => { try { await U.appel('setCibles', { contenu: d }); U.toast('Enregistré.'); page(zone); } catch (e) { U.toast(e.message, true); } };
    const fichier = champImport(d.unites.filter(u => u.type === 'commune').map(u => cle(u.nom)), r => { Object.assign(d, r); return enregistrer(); });
    const liste = (opts) => h('select', opts.map(([v, l]) => h('option', { value: v }, l)));
    const nombre = v => h('input', { type: 'number', min: 0, step: 'any', value: v });
    const f = { m: liste(FicheSchemas.MALADIES_EPI.map(m => [m, m])), niv: liste([['arrondissement', 'Par arrondissement'], ['commune', 'Par commune'], ['zone', 'Toute la zone']]), mode: liste([['cas', 'Nombre de cas'], ['100k', 'Pour 100 000 habitants']]), confirmes: liste([['', 'Tous les cas'], ['1', 'Cas confirmés seuls']]), sem: nombre(1), alerte: nombre(''), epidemie: nombre('') };
    const libelles = { m: 'Maladie', niv: 'Unité', mode: 'Mesure', confirmes: 'Cas comptés', sem: 'Sur combien de semaines', alerte: 'Seuil d’alerte', epidemie: 'Seuil d’épidémie' };
    const ajouter = () => {
      const c = { m: f.m.value, niv: f.niv.value, mode: f.mode.value, confirmes: !!f.confirmes.value, sem: Math.min(52, Math.max(1, Math.round(+f.sem.value) || 1)), alerte: +f.alerte.value, epidemie: +f.epidemie.value };
      if (!c.alerte && !c.epidemie) return U.toast('Indiquez au moins un seuil.', true);
      d.criteres = d.criteres.filter(x => x.m !== c.m || x.niv !== c.niv).concat(c); enregistrer();
    };
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Cibles et alertes'), h('p', 'Population cible de la zone et critères définis par le RCSE.'))),
      ...messages(res),
      h('div.carte', h('h2', 'Critères d’alerte et d’épidémie'), h('div.an-barre', Object.keys(f).map(k => h('label', libelles[k] + ' ', f[k])), h('button.btn.petit', { type: 'button', onclick: ajouter }, 'Ajouter ou remplacer')),
        table(['Maladie', 'Unité', 'Mesure', 'Semaines', 'Alerte', 'Épidémie', ''], d.criteres.map(c => [c.m, c.niv, (c.mode === '100k' ? 'pour 100 000' : 'cas') + (c.confirmes ? ' confirmés' : ''), String(c.sem), String(c.alerte || '—'), String(c.epidemie || '—'), h('button.btn.sec.petit', { type: 'button', onclick: () => { d.criteres = d.criteres.filter(x => x !== c); enregistrer(); } }, 'Supprimer')]))),
      h('div.carte', h('h2', 'Niveau d’atteinte des seuils'), res.length ? table(['Maladie', 'Unité', 'Cas', 'Population', 'Valeur', '% du seuil d’alerte', '% du seuil d’épidémie', 'Situation'], res.map(r => [r.c.m, r.unite, String(r.n), String(r.pop || '—'), String(r.val === null ? '—' : r.val), r.c.alerte && r.val !== null ? Math.round(100 * r.val / r.c.alerte) + ' %' : '—', r.c.epidemie && r.val !== null ? Math.round(100 * r.val / r.c.epidemie) + ' %' : '—', r.etat])) : h('p.note', 'Aucun cas concerné par vos critères.')),
      h('div.carte', h('h2', 'Population cible'), h('p', 'Importez votre fichier Excel (.xlsx). Un nouvel import remplace le précédent.'), fichier,
        d.unites.length ? table(['Type', 'Nom'].concat(d.groupes), d.unites.map(u => [u.type, u.nom].concat(u.t.map(String)))) : h('p.note', 'Aucune population importée.')));
  }
  // Tranches d'âge du tableau importé, avec la population d'une unité (pour le rapport d'investigation)
  function tranches(groupes, unite) {
    return groupes.map((g, i) => {
      const m = g.match(/(\d+)\s*-\s*(\d+)\s*(mois|ans)/i), p = g.match(/(\d+)\s*ans\s*et/i);
      if (!m && !p) return null;
      const d = m && /mois/i.test(m[3]) ? 12 : 1;
      return { l: g, min: m ? m[1] / d : +p[1], max: m ? (+m[2] + 1) / d : 999, pop: unite.t[i] };
    }).filter(Boolean);
  }
  return { page, bandeau, chercheur, extraire, lire, tranches };
})();
