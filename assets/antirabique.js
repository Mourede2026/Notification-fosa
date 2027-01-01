/* Fiche de suivi antirabique : rappels par centre, récapitulatif pour la zone */
(function () {
const NOMS = ['J0', 'J3', 'J7', 'J14 / J21', 'J28'], JOURS = [0, 3, 7, 14, 28];
const CHAMPS = ['Date', 'Formation sanitaire', 'Voie (IM / ID)', 'N° de lot', 'Observations'];
const lire = s => { try { return JSON.parse(s || '[]'); } catch (e) { return []; } };
const jour = s => Math.round(Date.parse(s) / 864e5);
const aujourdhui = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const fr = n => new Date(n * 864e5).toISOString().slice(0, 10).split('-').reverse().join('/');
// échéances comptées depuis la date réelle de J0
function etat(c) {
  const d = c.doses.map(lire), j0 = d[0][0] ? jour(d[0][0]) : null;
  const ponctualite = d.map((x, n) => !x[0] || j0 === null || !n ? '' : jour(x[0]) <= j0 + JOURS[n] ? 'à temps' : 'en retard');
  const n = d.findIndex(x => !x[0]);
  if (n < 0) return { d, ponctualite, texte: 'Schéma terminé', reste: null };
  if (j0 === null) return { d, ponctualite, texte: 'J0 non enregistrée', reste: 0 };
  const du = j0 + JOURS[n], reste = du - aujourdhui();
  return { d, ponctualite, reste, texte: NOMS[n] + ' prévue le ' + fr(du) + (reste < 0 ? ' : en retard de ' + -reste + ' j' : reste ? ' : dans ' + reste + ' j' : ' : aujourd’hui') };
}
window.Antirabique = async function (zone) {
  const h = U.h, r = await U.appel('suiviListe', {});
  const cas = r.cas.map(c => Object.assign(c, { e: etat(c) })).sort((a, b) => (a.e.reste === null ? 1e9 : a.e.reste) - (b.e.reste === null ? 1e9 : b.e.reste));
  zone.append(h('h1', r.zone ? 'Suivi antirabique : récapitulatif' : 'Suivi antirabique'), ...(cas.length ? cas.map(c =>
    h('details.carte', h('summary', h('b', c.patient || c.id), (r.zone ? ' · ' + c.fs : '') + ' · ' + c.e.texte),
      NOMS.map((nom, n) => {
        const x = c.e.d[n], titre = nom + (c.e.ponctualite[n] ? ' (' + c.e.ponctualite[n] + ')' : '');
        if (r.zone) return h('p', h('b', titre + ' : '), x[0] ? x.filter(v => v).join(' · ') : 'non reçue');
        const champs = CHAMPS.map((t, k) => { const i = h('input', { type: k ? 'text' : 'date', style: 'width:100%' }); i.value = x[k] || ''; return i; });
        return h('fieldset', h('legend', titre), champs.map((i, k) => h('label', CHAMPS[k], i)),
          h('button.btn.petit', { type: 'button', onclick: async () => {
            try { await U.appel('suiviSave', { id: c.id, n, avant: c.doses[n], dose: champs.map(i => i.value) }); U.toast(nom + ' enregistrée.'); zone.innerHTML = ''; await window.Antirabique(zone); } catch (e) { U.toast(e.message, true); }
          } }, 'Enregistrer ' + nom));
      }))) : [h('div.carte.vide', 'Aucune morsure notifiée.')]));
};
window.Antirabique.rappel = async function (zone) {
  try {
    const { cas } = await U.appel('suiviListe', {}), proches = cas.map(etat).filter(e => e.reste !== null && e.reste <= 3);
    if (proches.length) zone.prepend(U.h('div.alerte.rouge', U.h('a', { href: '#/antirabique' }, proches.length + ' patient(s) à suivre pour une dose antirabique (en retard ou attendus d’ici 3 jours).')));
  } catch (e) { /* hors connexion : pas de rappel */ }
};
})();
