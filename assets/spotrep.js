/* SPOTREP : « rôles_clé|libellé ». N notificateur, C commune/chef de service, L laboratoire, Z zone. */
(function () {
  const lignes = s => s.trim().split('\n').map(l => l.split('|'));
  const FIN = 'Z_classif|Classification du cas\nNZ_evol|Évolution (et date si décès)';
  const FHV = 'N_histoire|Histoire de la maladie\nN_adresse|Localisation précise avec adresse\nN_profil|Profil socio-démographique\nN_signes|Signes cliniques\nN_expo|Risque d’exposition ou de contamination\nC_actions|Actions menées\nC_contacts|Gestion et nombre de contacts\nN_prelev|Prélèvement (type, date et heure)\nL_envoi|Réception et envoi (dates)\nL_resultat|Résultat et date\nZ_suivi|Suivi des contacts\nZ_itin|Itinéraire des cas confirmés (L1 à L5 : date, lieu, contacts, transport, événements)\n' + FIN;
  const M = {
    fhv: ['Fièvre hémorragique virale', FHV], mpox: ['Mpox', FHV + '\nN_images|Description des lésions (images à joindre)'],
    rage: ['Rage humaine', 'N_histoire|Histoire de la maladie et itinéraire thérapeutique\nN_adresse|Localisation précise, milieu, repère, téléphone, GPS\nN_profil|Profil socio-démographique\nN_signes|Signes cliniques, date de début, forme\nN_expo|Date, lieu, nature, siège, catégorie OMS de l’exposition\nN_animal|Animal : nature, statut vaccinal, comportement\nZ_devenir|Propriétaire, observation et devenir de l’animal, résultat sur la tête\nN_soins|Soins de la plaie\nN_ppe|Vaccin et sérum (dose, date, lieu, voie, lot) ou raison de l’absence\nN_pec|Prise en charge du cas\nN_prelev|Prélèvement chez le patient\nL_resultat|Envoi et résultat\nZ_exposes|Personnes exposées (animal et patient)\nZ_veto|Services vétérinaires informés\nZ_riposte|Investigation et riposte\nZ_risque|Risque dans la zone\n' + FIN],
    tetanos_neonatal: ['Tétanos néonatal', 'N_histoire|Histoire de la maladie\nN_adresse|Adresse de la famille, téléphones\nN_profil|Profil de la mère et du père\nN_signes|Signes cliniques, cordon, score de Dakar, forme\nN_vaccin|Vaccination antitétanique et CPN de la mère\nN_accouch|Accouchement : lieu, mode, accoucheur, cordon, hygiène\nN_cordon|Soins du cordon et produits appliqués\nN_portes|Autres portes d’entrée possibles\nN_inject|Injections depuis la naissance\nN_pec|Prise en charge du cas\nZ_vaccmere|Td de la mère après notification\nZ_invest|Investigation (date, investigateurs)\nN_examens|Examens et diagnostics écartés\nZ_autres|Recherche d’autres cas\nZ_riposte|Riposte communautaire et sensibilisation\nZ_risque|Couverture Td2+, accouchements à domicile, autres cas\nZ_porte|Porte d’entrée, moment et lieu probables\n' + FIN]
  };
  const facultatif = k => k[0] === 'L' || k === 'Z_itin' || k === 'N_images';
  async function registre(zone) {
    const h = U.h, { registre: r } = await U.appel('spotRegistre', {});
    const titres = ['Date et heure', 'Document', 'Fichier', 'Zone sanitaire', 'Transmis par'];
    const val = x => [String(x.le), x.type, x.fichier, x.zone, x.par];
    const excel = () => {
      const csv = [titres].concat(r.map(val)).map(l => l.map(c => '"' + String(c || '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"').join(';')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'registre-transmissions.csv'; a.click();
    };
    zone.append(h('h1', 'Registre des transmissions au département'), h('button.btn', { type: 'button', onclick: excel }, 'Télécharger pour Excel'),
      r.length ? h('div.defil', h('table.liste', h('thead', h('tr', titres.concat('').map(t => h('th', t)))),
        h('tbody', r.map(x => h('tr', val(x).map(c => h('td', c || '—')), h('td', h('a.btn.sec.petit', { href: x.lien }, 'Ouvrir')))))))
        : h('div.carte.vide', 'Aucune transmission.'));
  }
  async function page(zone, id) {
    const h = U.h;
    if (!id) {
      const { liste } = await U.appel('spotListe', {});
      zone.append(h('h1', 'SPOTREP'), liste.length ? h('div.defil', h('table.liste', h('tbody', liste.map(x => h('tr', h('td', h('b', M[x.type][0])), h('td', x.patient || ''), h('td', x.fs + ' · S' + x.semaine), h('td', x.statut), h('td', h('a.btn.petit', { href: '#/spotrep/' + x.id }, 'Ouvrir'))))))) : h('div.carte.vide', 'Aucun SPOTREP.'));
      return;
    }
    const d = await U.appel('spotLire', { id }), champs = lignes(M[d.type][1]), saisie = {};
    const droit = k => d.roles.some(r => r === 'Z' || k.split('_')[0].indexOf(r) !== -1 || (r === 'C' && k[0] === 'N'));
    const envoyer = async extra => {
      try {
        await U.appel('spotSave', Object.assign({ id, v: saisie, requis: champs.map(c => c[0]).filter(k => !facultatif(k)) }, extra));
        U.toast('Enregistré.'); zone.innerHTML = ''; await page(zone, id);
      } catch (e) { U.toast(e.message, true); }
    };
    const bouton = (t, extra) => h('button.btn', { type: 'button', onclick: () => envoyer(extra) }, t);
    let commentaire = '';
    const note = d.roles.length ? h('div.carte', h('label', h('b', 'Commentaire')),
      h('textarea', { rows: 2, style: 'width:100%', oninput: e => { commentaire = e.target.value; } }),
      h('button.btn.sec.petit', { type: 'button', onclick: () => envoyer({ commentaire }) }, 'Envoyer'),
      d.peutValider ? h('button.btn.petit', { type: 'button', onclick: () => envoyer({ commentaire, corriger: true }) }, 'Demander une correction') : null) : null;
    zone.append(h('h1', 'SpotRep : ' + M[d.type][0]),
      h('p', [d.patient, d.fs, 'Semaine S' + d.semaine, 'Notifié le ' + String(d.notif).slice(0, 10), 'Notificateur : ' + d.auteur].join(' · ')),
      h('div', champs.map(([k, t]) => {
        const zt = h('textarea', { rows: 3, style: 'width:100%', oninput: e => { saisie[k] = e.target.value; } });
        zt.value = d.v[k] || ''; zt.readOnly = !droit(k);
        return h('div.carte', h('label', h('b', t)), zt);
      })),
      h('div', d.com.map(c => h('div.carte', h('b', c.par + ' · ' + c.le), h('p', c.texte)))), note,
      h('div', { style: 'display:flex;gap:16px;flex-wrap:wrap' }, [['Rédacteur', d.marques.auteur], ['Visa', d.marques.visa], ['Lu et approuvé', d.marques.valide]].map(([t, m]) =>
        h('div', h('b', t), h('div', [m.s, m.c].filter(x => /^data:image\//.test(x || '')).map(x => h('img', { src: x, alt: t, style: 'max-height:80px;max-width:160px' })))))),
      h('p', 'Rédacteur : ' + d.auteur + ' · Visa : ' + (d.visa || '—') + ' · Lu et approuvé : ' + (d.valide ? d.valide.par + ', le ' + d.valide.le : '—')),
      h('div.pied-form', d.roles.length ? bouton('Enregistrer', {}) : null, d.peutViser ? bouton('Viser', { viser: true }) : null, d.peutValider ? bouton('Valider', { valider: true }) : null,
        h('button.btn.sec', { type: 'button', onclick: async () => { zone.innerHTML = ''; await page(zone, id); } }, 'Actualiser'),
        h('button.btn.sec', { type: 'button', onclick: () => window.print() }, 'Imprimer')));
  }
  window.Spot = { page, registre };
})();
