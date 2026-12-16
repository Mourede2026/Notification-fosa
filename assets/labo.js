/* Laboratoire : résultats LCR (méningite) et TDR dengue (FHV), convoyage des échantillons. */
const Labo = (function () {
  'use strict';
  const { h } = U;
  const PN = ['', 'Pos', 'Nég'];
  const LCR = [['aspect', 'Aspect du liquide', ['', 'Clair', 'Trouble', 'Opaque', 'Purulent', 'Hématique', 'Xanthochromique']], ['gb', 'Leucocytes par mm³'], ['gr', 'Globules rouges par mm³'], ['proteino', 'Protéines (protéinorachie, mg/dl)'], ['glyco', 'Glucose (glycorachie, mg/dl)'], ['gram', 'Coloration de Gram', ['', 'Bactérie vue (positif)', 'Aucune bactérie (négatif)']]];
  const NOMBRES = ['gb', 'gr', 'proteino', 'glyco'];
  const DENGUE = [['dateTdrDengue', 'Date du TDR dengue', 'date'], ['marqueTdr', 'Marque du TDR', ['', 'SD BIOLINE Dengue Duo', 'Cypress diagnostic Duo dengue', 'Autre']], ['ns1', 'NS1', PN], ['igm', 'IgM', PN], ['igg', 'IgG', PN]];
  async function page(zone) {
    zone.innerHTML = '';
    let r; try { r = await U.appel('labListe', {}); } catch (e) { zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const carte = f => {
      const champs = f.men ? LCR : DENGUE, saisies = {};
      const entrees = champs.map(c => { const v = String(f.valeurs[c[0]] === undefined ? '' : f.valeurs[c[0]]);
        const e = Array.isArray(c[2]) ? h('select', (v && c[2].indexOf(v) === -1 ? c[2].concat([v]) : c[2]).map(o => h('option', { value: o, selected: o === v }, o || '—'))) : h('input', { type: c[2] || (NOMBRES.indexOf(c[0]) !== -1 ? 'number' : 'text'), min: 0, step: 'any', value: v });
        e.disabled = !r.saisie; saisies[c[0]] = e; return h('label', { style: 'display:block' }, c[1], e); });
      const conv = h('input', { type: 'checkbox', checked: !!f.convoye });
      conv.disabled = !r.convoyage;
      return h('details.carte', h('summary', (f.men ? 'Méningite' : 'FHV') + ' · ' + f.patient + ' · ' + U.fmtDate(f.date) + ' · ' + f.fs + (f.service ? ' · ' + f.service : '') + (f.men ? (f.probable === null ? ' · en attente' : f.probable ? ' · PROBABLE' : ' · suspect') : '') + (f.convoye ? ' · convoyé' : '')),
        f.men ? h('p.petit.muet', (f.nourrisson ? 'Nourrisson (< 1 an) : probable si > 100 leucocytes/mm³, ou 10 à 100 avec protéines > 100 mg/dl ou glucose < 40 mg/dl. ' : 'Probable si liquide trouble, opaque ou purulent, ou > 10 leucocytes/mm³, ou bactérie vue au Gram. ') + (f.probable === null ? 'Résultats à compléter.' : f.probable ? 'Retenu comme cas probable (' + f.critere + ').' : 'Aucun critère rempli : cas non retenu.')) : null,
        h('p', h('a.btn.sec.petit', { href: '#/fiche/' + f.id }, 'Voir la fiche de notification')),
        entrees, h('label', { style: 'display:block' }, conv, ' Échantillon convoyé au laboratoire national'),
        r.convoyage ? h('button.btn', { onclick: async () => { const valeurs = {}; Object.keys(saisies).forEach(k => valeurs[k] = saisies[k].value);
          try { await U.appel('labSave', { id: f.id, valeurs, convoye: conv.checked }); U.toast('Enregistré.'); page(zone); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer') : null);
    };
    zone.append(h('h1', 'Laboratoire'), h('div.carte', h('h2', 'Synthèse par centre (année en cours)'), h('table.liste', h('thead', h('tr', ['Centre', 'Méningite : cas suspects', 'dont probables (retenus au rapport)', 'En attente', 'Échantillons convoyés'].map(t => h('th', t)))),
      h('tbody', r.synthese.map(s => h('tr', [s.fs, s.suspects, s.probables, s.attente, s.convoyes].map(v => h('td', String(v)))))))), r.fiches.length ? r.fiches.map(carte) : h('p.muet', 'Aucune fiche méningite ou FHV.'));
  }
  return { page };
})();
