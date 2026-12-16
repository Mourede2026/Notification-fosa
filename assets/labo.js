/* Laboratoire : résultats LCR (méningite) et TDR dengue (FHV), convoyage des échantillons. */
const Labo = (function () {
  'use strict';
  const { h } = U;
  const PN = ['', 'Pos', 'Nég'];
  const LCR = [['aspect', 'Aspect du liquide', ['', 'Clair', 'Trouble', 'Opaque', 'Purulent', 'Hématique', 'Xanthochromique']], ['gb', 'Leucocytes par mm³'], ['gr', 'Globules rouges par mm³'], ['proteino', 'Protéines (protéinorachie, mg/dl)'], ['glyco', 'Glucose (glycorachie, mg/dl)'], ['gram', 'Coloration de Gram', ['', 'Bactérie vue (positif)', 'Aucune bactérie (négatif)']]];
  const NOMBRES = ['gb', 'gr', 'proteino', 'glyco'];
  const DENGUE = [['dateTdrDengue', 'Date du TDR dengue', 'date'], ['marqueTdr', 'Marque du TDR', ['', 'SD BIOLINE Dengue Duo', 'Cypress diagnostic Duo dengue', 'Autre']], ['ns1', 'NS1', PN], ['igm', 'IgM', PN], ['igg', 'IgG', PN]];
  // Rubrique « Laboratoire » du canevas des maladies sous surveillance
  const SECTION = [['labReception', 'Date de réception au laboratoire', 'date'], ['labHeure', 'Heure de réception', 'time'], ['labEchantillon', 'Échantillon', ['', 'Adéquat', 'Non adéquat']], ['labTest', 'Maladie / type de test'], ['labResultat', 'Résultat', ['', 'Positif', 'Négatif', 'En attente']], ['labAutres', 'Autres résultats'], ['labEnvoiResultats', 'Date d’envoi des résultats vers la ZS', 'date']];

  // Formulaire « Partie laboratoire », placé sous la fiche de notification
  function partie(f, r, apres) {
    // Rubriques propres à la fiche (mêmes listes que CHAMPS_PAR_TYPE dans Code.gs)
    const propres = cles => { const tous = [].concat(...FicheSchemas.SCHEMAS[f.type].sections.map(s => s.champs || []));
      return cles.map(k => { const c = tous.find(x => x.k === k); if (!c) return SECTION.find(x => x[0] === k) || [k, 'Autres résultats'];
        return [k, c.l, c.o ? [''].concat(c.o.map(o => Array.isArray(o) ? o[0] : o)) : c.t]; }); };
    const PROPRES = { mpox: ['dateReceptionLabo', 'typeTest', 'resPcr', 'resSero', 'labAutres'], rage: ['labReception', 'labHeure', 'labEchantillon', 'elisa', 'elisaResultat', 'pcr', 'pcrResultat', 'autreTest', 'autreTestResultat', 'labAutres'], pfa_contact: ['dateReceptionLabo', 'idLabo', 'conditionSelles', 'p1', 'p2', 'p3', 'npev', 'dateResultats', 'commentaires'] };
    const base = PROPRES[f.type] ? propres(PROPRES[f.type]) : f.type === 'fhv' ? DENGUE.concat(SECTION) : SECTION;
    const champs = f.men ? base.concat(LCR) : base, saisies = {};
    const entrees = champs.map(c => { const v = String(f.valeurs[c[0]] === undefined ? '' : f.valeurs[c[0]]);
      const e = Array.isArray(c[2]) ? h('select', (v && c[2].indexOf(v) === -1 ? c[2].concat([v]) : c[2]).map(o => h('option', { value: o, selected: o === v }, o || '—'))) : h('input', { type: c[2] || (NOMBRES.indexOf(c[0]) !== -1 ? 'number' : 'text'), min: 0, step: c[2] === 'time' ? 60 : 'any', value: v });
      e.disabled = !r.saisie; saisies[c[0]] = e; return h('div.champ', h('label', c[1]), e); });
    const conv = h('input', { type: 'checkbox', checked: !!f.convoye });
    conv.disabled = !r.convoyage;
    const btn = h('button.btn', { type: 'button', onclick: async () => {
      const valeurs = {}; Object.keys(saisies).forEach(k => valeurs[k] = saisies[k].value);
      btn.disabled = true;
      try { await U.appel('labSave', { id: f.id, valeurs, convoye: conv.checked }); U.toast('Résultats soumis.'); apres(); }
      catch (e) { U.toast(e.message, true); btn.disabled = false; }
    } }, 'Soumettre les résultats');
    return h('div.carte', h('h2', 'Partie laboratoire'),
      f.men ? h('p.petit.muet', (f.nourrisson ? 'Nourrisson (< 1 an) : probable si > 100 leucocytes/mm³, ou 10 à 100 avec protéines > 100 mg/dl ou glucose < 40 mg/dl. ' : 'Probable si liquide trouble, opaque ou purulent, ou > 10 leucocytes/mm³, ou bactérie vue au Gram. ') + (f.probable === null ? 'Résultats à compléter.' : f.probable ? 'Retenu comme cas probable (' + f.critere + ').' : 'Aucun critère rempli : cas non retenu.')) : null,
      h('div.grille', { style: 'grid-template-columns:repeat(auto-fit,minmax(220px,1fr))' }, entrees),
      h('label', { style: 'display:block;margin:12px 0' }, conv, ' Échantillon convoyé au laboratoire national'),
      r.saisie ? btn : null);
  }

  async function page(zone) {
    zone.innerHTML = '';
    let r; try { r = await U.appel('labListe', {}); } catch (e) { zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const convoyer = async (f, coche) => { try { await U.appel('labSave', { id: f.id, valeurs: {}, convoye: coche }); U.toast('Enregistré.'); page(zone); } catch (e) { U.toast(e.message, true); } };
    const titre = f => f.maladie || (FicheSchemas.SCHEMAS[f.type] || {}).court || f.type;
    const carte = f => h('div.carte',
      h('b', titre(f) + ' · ' + f.patient), h('div.petit.muet', U.fmtDate(f.date) + ' · ' + f.fs + (f.service ? ' · ' + f.service : '')),
      h('p', h('span.badge' + (f.saisi ? '.vert' : '.ocre'), f.saisi ? 'Résultats soumis' : 'À renseigner'), f.men && f.probable ? [' ', h('span.badge.rouge', 'Cas probable')] : null, f.convoye ? [' ', h('span.badge.bleu', 'Convoyé')] : null),
      !r.saisie && r.convoyage ? h('label', { style: 'display:block;margin-bottom:10px' }, h('input', { type: 'checkbox', checked: !!f.convoye, onchange: e => convoyer(f, e.target.checked) }), ' Échantillon convoyé au laboratoire national') : null,
      h('a.btn' + (r.saisie && !f.saisi ? '' : '.sec'), { href: '#/fiche/' + f.id }, r.saisie ? (f.saisi ? 'Ouvrir la fiche / modifier' : 'Ouvrir la fiche et renseigner') : 'Voir la fiche'));
    const liste = h('div', r.fiches.length ? r.fiches.map(carte) : h('p.muet', 'Aucune fiche reçue pour le moment.'));
    zone.append(h('h1', 'Laboratoire'), h('h2', 'Fiches de notification reçues'),
      h('input', { type: 'search', placeholder: 'Rechercher : patient, maladie, service…', style: 'max-width:340px;margin-bottom:12px', oninput: e => { const q = U.norm(e.target.value); liste.innerHTML = ''; liste.append(...r.fiches.filter(f => U.norm([f.patient, titre(f), f.service, f.fs].join(' ')).includes(q)).map(carte)); } }),
      liste,
      h('div.carte', h('h2', 'Synthèse par centre (année en cours)'), h('div.defil', h('table.liste', h('thead', h('tr', ['Centre', 'Fiches reçues', 'Renseignées', 'Méningite : cas suspects', 'dont probables (retenus au rapport)', 'En attente', 'Échantillons convoyés'].map(t => h('th', t)))),
      h('tbody', r.synthese.map(s => h('tr', [s.fs, s.recues, s.renseignees, s.suspects, s.probables, s.attente, s.convoyes].map(v => h('td', String(v))))))))));
  }
  return { page, partie };
})();
