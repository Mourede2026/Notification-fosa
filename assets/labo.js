/* Laboratoire : résultats LCR (méningite) et TDR dengue (FHV), convoyage des échantillons. */
const Labo = (function () {
  'use strict';
  const { h } = U;
  const PN = ['', 'Pos', 'Nég'];
  const LCR = [['aspect', 'Aspect du liquide', ['', 'Clair (eau de roche)', 'Opalescent / louche', 'Trouble', 'Purulent', 'Hémorragique', 'Xanthochromique', 'Coagulé ou avec voile fibrineux', 'Autre']], ['aspectAutre', 'Si autre aspect, précisez'], ['gb', 'Leucocytes par mm³'], ['gr', 'Globules rouges par mm³'], ['proteino', 'Protéines (protéinorachie, mg/dl)'], ['glyco', 'Glucose (glycorachie, mg/dl)'], ['gram', 'Coloration de Gram', ['', 'Présence de germes', 'Absence de germes']]];
  const NOMBRES = ['gb', 'gr', 'proteino', 'glyco'];
  const ON = ['', 'Oui', 'Non'];
  const FHV = [['testPalu', 'Test du paludisme réalisé', ON], ['dateTestPalu', 'Date du test paludisme', 'date'], ['typeTestPalu', 'Test(s) paludisme effectué(s)', ['', 'TDR', 'Goutte épaisse', 'Les deux']], ['tdrPalu', 'Résultat du TDR paludisme', PN], ['gePalu', 'Résultat de la goutte épaisse', PN], ['tdrDengue', 'TDR dengue réalisé', ON], ['dateTdrDengue', 'Date du TDR dengue', 'date'], ['marqueTdr', 'Marque du TDR', ['', 'SD BIOLINE Dengue Duo', 'Cypress diagnostic Duo dengue', 'Autre']], ['marqueTdrAutre', 'Autre marque (précisez)'], ['ns1', 'NS1', PN], ['igm', 'IgM', PN], ['igg', 'IgG', PN], ['dateEnvoi', 'Date d’envoi de l’échantillon', 'date'], ['heureEnvoi', 'Heure d’envoi', 'time']];
  // Rubriques FHV manquantes : les détails d'un test seulement s'il est fait ; l'envoi peut être complété plus tard
  function manqueFhv(v) {
    const m = [], il = k => { if (!v[k]) m.push(FHV.find(c => c[0] === k)); };
    il('testPalu'); il('tdrDengue');
    if (v.testPalu === 'Oui') { il('dateTestPalu'); il('typeTestPalu'); if (/TDR|deux/.test(v.typeTestPalu)) il('tdrPalu'); if (/Goutte|deux/.test(v.typeTestPalu)) il('gePalu'); }
    if (v.tdrDengue === 'Oui') { ['dateTdrDengue', 'marqueTdr', 'ns1', 'igm', 'igg'].forEach(il); if (v.marqueTdr === 'Autre') il('marqueTdrAutre'); }
    if (!v.dateEnvoi !== !v.heureEnvoi) il(v.dateEnvoi ? 'heureEnvoi' : 'dateEnvoi');
    return m;
  }
  // Rubrique « Laboratoire » du canevas des maladies sous surveillance
  // Envoi au laboratoire national : qui a reçu l'échantillon, quand, et sa signature
  const reduire = fichier => new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => { const k = Math.min(1, 280 / img.width), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', .7)); };
    img.onerror = () => ko(new Error('Image non valide.')); img.src = URL.createObjectURL(fichier);
  });
  async function envoyerNational(id, envoye) {
    if (!envoye) return U.appel('labEnvoi', { id, envoye });
    let noms = [];
    try { noms = (await U.appel('labReceveurs', {})).noms; } catch (e) { /* liste indisponible : saisie libre */ }
    const h = U.h, d = new Date(), deux = n => String(n).padStart(2, '0');
    const recu = await new Promise(fin => {
      let signature = '';
      const nom = h('input', { type: 'text' }), fichier = h('input', { type: 'file', accept: 'image/*', onchange: async e => { try { signature = await reduire(e.target.files[0]); } catch (x) { U.toast(x.message, true); } } });
      const nouveau = h('div', h('div.champ', h('label', 'Nom et prénom'), nom), h('div.champ', h('label', 'Signature (photo)'), fichier));
      const choix = h('select', { onchange: () => { nouveau.hidden = !!choix.value; } }, noms.map(n => h('option', { value: n }, n)), h('option', { value: '' }, 'Autre…'));
      nouveau.hidden = !!choix.value;
      const date = h('input', { type: 'date', value: U.today() }), heure = h('input', { type: 'time', value: deux(d.getHours()) + ':' + deux(d.getMinutes()) });
      U.modale('Réception au laboratoire national', h('div', h('div.champ', h('label', 'Reçu par'), choix), nouveau, h('div.champ', h('label', 'Date de réception'), date), h('div.champ', h('label', 'Heure'), heure)),
        fermer => [h('button.btn.sec', { type: 'button', onclick: () => { fermer(); fin(null); } }, 'Annuler'),
          h('button.btn', { type: 'button', onclick: () => {
            const n = choix.value || nom.value.trim();
            if (!n || !date.value || !heure.value || (!choix.value && !signature)) return U.toast('Complétez le nom, la date, l’heure et la signature.', true);
            fermer(); fin({ nom: n, date: date.value, heure: heure.value, signature: choix.value ? '' : signature });
          } }, 'Valider')]);
      const voiles = document.querySelectorAll('.voile'); if (voiles.length) voiles[voiles.length - 1].onmousedown = null;
    });
    if (!recu) throw new Error('Envoi annulé.');
    return U.appel('labEnvoi', { id, envoye, recu });
  }
  const SECTION = [['labReception', 'Date de réception au laboratoire', 'date'], ['labHeure', 'Heure de réception', 'time'], ['labEchantillon', 'Échantillon', ['', 'Adéquat', 'Non adéquat']], ['labResultat', 'Résultat', ['', 'Positif', 'Négatif', 'En attente']], ['labAutres', 'Autres résultats'], ['labEnvoiResultats', 'Date d’envoi des résultats vers la ZS', 'date']];

  // Formulaire « Partie laboratoire », placé sous la fiche de notification
  function partie(f, r, apres) {
    const brut = f.men ? SECTION.concat(LCR) : FHV, champs = brut.filter(c => c[0] !== 'labAutres').concat(brut.filter(c => c[0] === 'labAutres')), saisies = {};
    const entrees = champs.map(c => { const fixe = c[0] === 'labReception' && f.saisi && !!f.valeurs.labReception;
      const v = String(c[0] === 'labReception' && !f.valeurs.labReception ? f.prel || U.today() : f.valeurs[c[0]] === undefined ? '' : f.valeurs[c[0]]);
      const e = Array.isArray(c[2]) ? h('select', (v && c[2].indexOf(v) === -1 ? c[2].concat([v]) : c[2]).map(o => h('option', { value: o, selected: o === v }, o || '—'))) : h('input', { type: c[2] || (NOMBRES.indexOf(c[0]) !== -1 ? 'number' : 'text'), min: 0, step: c[2] === 'time' ? 60 : 'any', value: v });
      e.disabled = !r.saisie || fixe; saisies[c[0]] = e; return h('div.champ', h('label', c[1]), e); });
    const btn = h('button.btn', { type: 'button', onclick: async () => {
      const valeurs = {}; Object.keys(saisies).forEach(k => valeurs[k] = saisies[k].value);
      // Tout est obligatoire sauf « Autres résultats » ; une précision « autre » seulement si « Autre » est choisi
      if (!f.men) { // on n'envoie que ce qui correspond aux tests faits
        if (valeurs.testPalu !== 'Oui') valeurs.dateTestPalu = valeurs.typeTestPalu = valeurs.tdrPalu = valeurs.gePalu = '';
        if (valeurs.typeTestPalu === 'TDR') valeurs.gePalu = '';
        if (valeurs.typeTestPalu === 'Goutte épaisse') valeurs.tdrPalu = '';
        if (valeurs.tdrDengue !== 'Oui') valeurs.dateTdrDengue = valeurs.marqueTdr = valeurs.marqueTdrAutre = valeurs.ns1 = valeurs.igm = valeurs.igg = '';
        if (valeurs.marqueTdr !== 'Autre') valeurs.marqueTdrAutre = '';
      }
      const manque = !f.men ? manqueFhv(valeurs) : champs.filter(c => { const k = c[0], base = saisies[k.replace(/Autre$/, '')]; return k !== 'labAutres' && !valeurs[k] && (!/Autre$/.test(k) || (base && /autre/i.test(base.value))); });
      if (manque.length) return U.toast('À renseigner : ' + manque.map(c => c[1]).join(', '), true);
      btn.disabled = true;
      try { await U.appel('labSave', { id: f.id, valeurs }); U.toast('Résultats soumis.'); apres(); }
      catch (e) { U.toast(e.message, true); btn.disabled = false; }
    } }, 'Soumettre les résultats');
    return h('div.carte', h('h2', 'Partie laboratoire'),
      f.men ? h('p.petit.muet', (f.nourrisson ? 'Nourrisson (< 1 an) : probable si > 100 leucocytes/mm³, ou 10 à 100 avec protéines > 100 mg/dl ou glucose < 40 mg/dl. ' : 'Probable si liquide trouble, opaque ou purulent, ou > 10 leucocytes/mm³, ou présence de germes au Gram. ') + (f.probable === null ? 'Résultats à compléter.' : f.probable ? 'Retenu comme cas probable (' + f.critere + ').' : 'Aucun critère rempli : cas non retenu.')) : null,
      h('div.grille', { style: 'grid-template-columns:repeat(auto-fit,minmax(220px,1fr))' }, entrees),
      r.saisie ? h('div', { style: 'margin-top:12px' }, btn) : null);
  }

  // Envoi au laboratoire national : décidé après coup, enregistré à part des résultats
  function envoi(f, apres) {
    const coche = h('input', { type: 'checkbox', checked: !!f.convoye, onchange: async e => {
      coche.disabled = true;
      try { await envoyerNational(f.id, e.target.checked); U.toast('Enregistré.'); apres(); }
      catch (x) { U.toast(x.message, true); coche.checked = !coche.checked; coche.disabled = false; }
    } });
    return h('label', { style: 'display:block;margin:10px 0' }, coche, ' Échantillon envoyé au laboratoire national' + (f.convoye ? ' (le ' + U.fmtDate(f.convoye) + ')' : ''));
  }

  const titre = f => f.maladie || (FicheSchemas.SCHEMAS[f.type] || {}).court || f.type;
  let choisie = ''; // semaine affichée, conservée d'une visite à l'autre
  const cle = f => f.annee + '-' + String(f.semaine).padStart(2, '0');

  // PDF des fiches : une seule, ou toutes celles de la semaine
  async function pdf(liste, nom) {
    U.toast('Préparation du PDF…');
    try {
      const s = U.Session.get();
      const lot = await Promise.all(liste.map(async f => {
        const r = await U.appel('getFiche', { id: f.id }), i = r.fiche, meme = s.fs && s.fs.ID === i.FSId;
        const fs = { Cachet: meme ? s.fs.Cachet : '', Type: meme ? s.fs.Type : '', Secteur: meme ? s.fs.Secteur : '', Nom: i.FSNom, Commune: i.Commune, ZoneSanitaire: i.ZoneSanitaire, Departement: i.Departement };
        // la signature et le nom portés sur la fiche sont ceux du notificateur, pas du laboratoire
        return { id: i.Type, d: r.data, c: { user: { Nom: i.CreePar, Prenom: '', Signature: i.Signature }, fs, pfaCases: [], aujourdhui: U.today(), info: { ID: i.ID, NumEpid: i.NumEpid, Semaine: i.Semaine, Annee: i.Annee, DateNotification: i.DateNotification, CreePar: i.CreePar, Auteur: i.Auteur, Signature: i.Signature, Cachet: i.Cachet } } };
      }));
      const ancien = document.title; document.title = nom;
      window.addEventListener('afterprint', () => { document.title = ancien; }, { once: true });
      if (!FichePapier.imprimerLot(lot)) U.toast('PDF indisponible pour cette fiche.', true);
    } catch (e) { U.toast(e.message, true); }
  }

  async function page(zone) {
    zone.innerHTML = '';
    let r; try { r = await U.appel('labListe', {}); } catch (e) { zone.appendChild(h('div.alerte.rouge', e.message)); return; }
    const semaines = [...new Set(r.fiches.map(cle))].sort().reverse();
    if (semaines.indexOf(choisie) === -1) choisie = semaines[0] || '';
    const corps = h('div'); let q = '';
    const bascule = f => {
      const on = !!f.convoye;
      // Bascule Non / Oui : Non par défaut, réversible
      const c = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Envoyé au laboratoire national', checked: on, disabled: !r.convoyage, onchange: async () => {
        c.disabled = true;
        try { await envoyerNational(f.id, c.checked); f.convoye = c.checked ? U.today() : ''; dessiner(); }
        catch (e) { U.toast(e.message, true); c.checked = on; c.disabled = false; }
      } });
      const b = h('label.bascule', { title: on ? 'Envoyé le ' + U.fmtDate(f.convoye) : '' }, h('span', 'Non'), c, h('i'), h('span', 'Oui'));
      return b;
    };
    const point = (nom, l) => h('tr', h('td', h('b', nom)), [l.length, l.filter(f => f.probable).length, l.filter(f => f.convoye).length, l.filter(f => f.probable && f.convoye).length].map(n => h('td', String(n))));
    function dessiner() {
      const sem = r.fiches.filter(f => cle(f) === choisie), prets = sem.filter(f => f.epid && (f.pourLabo || !r.saisie));
      const vues = sem.filter(f => U.norm([f.patient, titre(f), f.service, f.epid].join(' ')).includes(U.norm(q)));
      const [an, s] = choisie.split('-');
      corps.innerHTML = '';
      corps.append(
        h('div.barre', { style: 'margin-bottom:12px' }, h('button.btn', { type: 'button', disabled: !prets.length, onclick: () => pdf(prets, 'Fiches_S' + +s + '_' + an) }, 'PDF de toute la semaine (' + prets.length + ')'),
          sem.length > prets.length ? h('span.petit.muet', (sem.length - prets.length) + ' cas sans n° EPID, absent(s) du PDF') : ''),
        h('div.carte', h('div.defil', h('table.liste', h('thead', h('tr', ['PDF', 'Patient', 'Maladie', 'Service', 'N° EPID', 'Résultats', 'Probable', 'Envoyé au labo national'].map(t => h('th', t)))),
          h('tbody', vues.map(f => h('tr', h('td', h('button.btn.sec.petit', { type: 'button', disabled: !f.epid || (r.saisie && !f.pourLabo), onclick: () => pdf([f], 'Fiche_' + f.epid + '_' + f.patient) }, 'PDF')), h('td', h('b', f.patient)), h('td', titre(f)), h('td', f.service || '—'), h('td', f.epid || h('span.muet', 'En attente')),
            h('td', f.pourLabo ? h('a.btn.petit' + (f.saisi ? '.sec' : ''), { href: '#/fiche/' + f.id }, f.saisi ? 'Voir / modifier' : r.saisie ? 'Renseigner' : 'Voir') : '—'),
            h('td', !f.men ? '—' : f.probable === null ? 'En attente' : f.probable ? h('span.badge.rouge', 'Oui') : 'Non'),
            h('td', bascule(f)))))))),
        h('div.carte', h('h2', 'Le point'), h('div.defil', h('table.liste', h('thead', h('tr', ['Période', 'Cas', 'Probables', 'Envoyés au labo national', 'Probables envoyés'].map(t => h('th', t)))),
          h('tbody', point('Semaine S' + +s, sem), point('Année ' + an, r.fiches.filter(f => String(f.annee) === an)))))));
    }
    zone.append(h('h1', 'Laboratoire'));
    if (!semaines.length) { zone.append(h('p.muet', 'Aucune fiche reçue pour le moment.')); return; }
    zone.append(h('div.barre', { style: 'margin-bottom:12px' },
      h('select', { 'aria-label': 'Semaine', onchange: e => { choisie = e.target.value; dessiner(); } }, semaines.map(k => h('option', { value: k, selected: k === choisie }, 'Semaine S' + +k.split('-')[1] + ' · ' + k.split('-')[0]))),
      h('input', { type: 'search', placeholder: 'Patient, maladie, service, n° EPID…', style: 'max-width:280px', oninput: e => { q = e.target.value; dessiner(); } })), corps);
    dessiner();
  }
  return { page, partie, envoi };
})();
