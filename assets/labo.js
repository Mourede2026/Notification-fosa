/* Laboratoire : résultats LCR (méningite) et TDR dengue (FHV), convoyage des échantillons. */
const Labo = (function () {
  'use strict';
  const { h } = U;
  const PN = ['', 'Pos', 'Nég'];
  const LCR = [['aspect', 'Aspect du liquide', ['', 'Clair', 'Trouble', 'Hématique', 'Xanthochromique']], ['gb', 'GB par mm³'], ['gr', 'GR par mm³'], ['proteino', 'Protéinorachie'], ['glyco', 'Glycorachie'], ['gram', 'Gram']];
  const DENGUE = [['dateTdrDengue', 'Date du TDR dengue', 'date'], ['marqueTdr', 'Marque du TDR', ['', 'SD BIOLINE Dengue Duo', 'Cypress diagnostic Duo dengue', 'Autre']], ['ns1', 'NS1', PN], ['igm', 'IgM', PN], ['igg', 'IgG', PN]];
  async function page(zone) {
    zone.innerHTML = '';
    let r; try { r = await U.appel('labListe', {}); } catch (e) { zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const carte = f => {
      const champs = f.men ? LCR : DENGUE, saisies = {};
      const entrees = champs.map(c => { const v = String(f.valeurs[c[0]] === undefined ? '' : f.valeurs[c[0]]);
        const e = Array.isArray(c[2]) ? h('select', c[2].map(o => h('option', { value: o, selected: o === v }, o || '—'))) : h('input', { type: c[2] || (c[0] === 'gb' || c[0] === 'gr' ? 'number' : 'text'), min: 0, value: v });
        e.disabled = !r.saisie; saisies[c[0]] = e; return h('label', { style: 'display:block' }, c[1], e); });
      const conv = h('input', { type: 'checkbox', checked: !!f.convoye });
      conv.disabled = !r.convoyage;
      return h('details.carte', h('summary', (f.men ? 'Méningite' : 'FHV') + ' · ' + f.patient + ' · ' + U.fmtDate(f.date) + ' · ' + f.fs + (f.men ? (f.probable === null ? ' · en attente' : f.probable ? ' · PROBABLE' : ' · suspect') : '') + (f.convoye ? ' · convoyé' : '')),
        entrees, h('label', { style: 'display:block' }, conv, ' Échantillon convoyé au laboratoire national'),
        r.convoyage ? h('button.btn', { onclick: async () => { const valeurs = {}; Object.keys(saisies).forEach(k => valeurs[k] = saisies[k].value);
          try { await U.appel('labSave', { id: f.id, valeurs, convoye: conv.checked }); U.toast('Enregistré.'); page(zone); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer') : null);
    };
    zone.append(h('h1', 'Laboratoire'), h('div.carte', h('h2', 'Synthèse par centre (année en cours)'), h('table.liste', h('thead', h('tr', ['Centre', 'Méningite : cas suspects', 'dont probables (GB ≥ 10)', 'En attente', 'Échantillons convoyés'].map(t => h('th', t)))),
      h('tbody', r.synthese.map(s => h('tr', [s.fs, s.suspects, s.probables, s.attente, s.convoyes].map(v => h('td', String(v)))))))), r.fiches.length ? r.fiches.map(carte) : h('p.muet', 'Aucune fiche méningite ou FHV.'));
  }
  return { page };
})();
