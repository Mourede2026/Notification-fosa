// Export Excel de la base : fiches et rapports hebdomadaires d'une période, dans le périmètre du compte
const Exporter = (function () {
  const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  const charger = () => window.XLSX ? Promise.resolve() : new Promise((ok, ko) => document.head.appendChild(U.h('script', { src: XLSX_URL, onload: ok, onerror: e => { e.target.remove(); ko(new Error('Module Excel indisponible : vérifiez la connexion.')); } })));
  // Libellés des questions, pris dans le canevas de la fiche
  function libelles(schema) {
    const o = {}, voir = x => { if (Array.isArray(x)) x.forEach(voir); else if (x && typeof x === 'object') { if (x.k && x.l) o[x.k] = x.l; Object.values(x).forEach(voir); } };
    voir((schema || {}).sections); return o;
  }
  const cellule = v => { if (v === null || v === undefined) return ''; if (typeof v === 'number') return v; const t = typeof v === 'object' ? JSON.stringify(v) : String(v); return t.indexOf('data:') === 0 ? '' : t.slice(0, 32000); };

  function classeur(r) {
    const wb = XLSX.utils.book_new();
    const ajouter = (nom, lignes) => { if (lignes.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lignes), nom.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)); };
    const commun = f => ({ 'Année': f.Annee, 'Semaine': f.Semaine, 'Date de notification': cellule(f.DateNotification), 'Département': f.Departement, 'Zone sanitaire': f.ZoneSanitaire, 'Commune': f.Commune, 'Formation sanitaire': f.FSNom, 'Service': f.ServiceNom || '' });
    const types = Array.from(new Set(r.fiches.map(f => f.Type)));
    types.forEach(t => {
      const s = FicheSchemas.SCHEMAS[t], l = libelles(s);
      ajouter((s && s.court) || t, r.fiches.filter(f => f.Type === t).map(f => {
        const o = Object.assign(commun(f), { 'N° EPID': f.NumEpid || '', 'Maladie': f.Maladie || '', 'Patient': f.Patient || '', 'Sexe': f.Sexe || '', 'Âge (ans)': f.AgeAns, 'Statut': f.Statut || '', 'Décès': f.Deces || '', 'Notifié par': f.CreePar || '' });
        Object.keys(f.Data || {}).forEach(k => { let nom = l[k] || k; if (nom in o) nom += ' (' + k + ')'; o[nom] = cellule(f.Data[k]); });
        return o;
      }));
    });
    ajouter('Rapports hebdomadaires', r.rapports.map(x => Object.assign(commun(x), { 'Maladie': x.Maladie, 'Cas (détail)': x.S, 'Décès (détail)': x.D, 'Confirmés (détail)': x.C, 'Cas': x.totS, 'Décès': x.totD, 'Confirmés': x.totC, 'État du rapport': x.Statut })));
    return wb;
  }

  async function page(zone) {
    const h = U.h, cur = U.semaineEpi(U.today()), an = (cur && cur.annee) || new Date().getFullYear();
    const num = (v, max) => h('input', { type: 'number', value: v, min: 1, max, style: 'max-width:110px' });
    const a1 = num(an, 2100), s1 = num(1, 52), a2 = num(an, 2100), s2 = num((cur && cur.semaine) || 52, 52);
    const champ = (l, c) => h('div.champ', h('label', l), c);
    const btn = h('button.btn', { type: 'button', onclick: async () => {
      btn.disabled = true; btn.textContent = 'Préparation…';
      try {
        const r = await U.appel('exportBase', { anneeDebut: a1.value, semaineDebut: s1.value, anneeFin: a2.value, semaineFin: s2.value });
        if (!r.fiches.length && !r.rapports.length) U.toast('Aucune donnée sur cette période.', true);
        else { await charger(); XLSX.writeFile(classeur(r), 'base_' + a1.value + '-S' + s1.value + '_' + a2.value + '-S' + s2.value + '.xlsx'); }
      } catch (e) { U.toast(e.message, true); }
      btn.disabled = false; btn.textContent = 'Télécharger (Excel)';
    } }, 'Télécharger (Excel)');
    zone.innerHTML = '';
    zone.append(h('h1', 'Exporter la base de données'), h('div.carte', h('div.grille', { style: 'grid-template-columns:1fr 1fr' }, champ('De l’année', a1), champ('Semaine', s1), champ('À l’année', a2), champ('Semaine', s2)), btn,
      h('p.petit.muet', 'Le fichier contient des données de patients : conservez-le en lieu sûr.')));
  }
  return { page };
})();
