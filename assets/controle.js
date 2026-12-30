/* Contrôles avant enregistrement : alerte doublon, et notification de décès liée à un cas décédé. */
const Controle = (function () {
  'use strict';
  const { h } = U, FS = FicheSchemas;
  const JOUR = 864e5;
  const plein = v => v !== undefined && v !== null && v !== '';

  const aNotifier = (schema, meta) => !!meta.deces && !/^(deces_|autres_deces|pfa_contact)/.test(schema.id);

  // Fenêtre bloquante : se ferme seulement par un bouton
  function fenetre(titre, classe) {
    const corps = h('div'), pied = h('div.pied');
    const voile = h('div.voile' + (classe || ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': titre }, h('div.modale', h('h2', titre), corps, pied));
    document.body.appendChild(voile);
    return { voile, corps, pied, fermer: () => voile.remove() };
  }

  // Renvoie true (c'est un doublon), false (ce n'en est pas un) ou null (retour à la fiche)
  function doublon(liste, surDeces, peutEcarter) {
    return new Promise(res => {
      const f = fenetre(surDeces ? 'Attention : ce décès semble déjà notifié' : 'Attention : ce cas semble déjà notifié', '.voile-deces');
      const finir = v => () => { f.fermer(); res(v); };
      const age = a => !plein(a) ? 'âge non renseigné' : Number(a) < 1 / 12 ? Math.round(Number(a) * 365.25) + ' jour(s)' : Number(a) < 1 ? Math.round(Number(a) * 12) + ' mois' : Math.floor(Number(a)) + ' ans';
      f.corps.append(h('p', h('b', (surDeces ? 'Ce décès a déjà été enregistré par ' : 'Ce cas a déjà été enregistré par ') + liste[0].par + '.')), ...liste.map(d => h('div.alerte', h('b', d.patient), ' — ' + (d.sexe || 'sexe non renseigné') + ', ' + age(d.age) + (d.maladie ? ', ' + d.maladie : ''),
        h('div', 'Déjà notifié par ' + d.par + ' (' + d.fs + ', ' + d.commune + ') le ' + U.fmtDate(d.date) + ' — fiche ' + d.id))),
        h('p', surDeces ? 'Seule la fiche du cas sera enregistrée, sans seconde notification de décès.' : 'Votre saisie ne sera pas enregistrée : les doublons ne sont pas autorisés. Pour une évolution ou un décès, mettez à jour la fiche existante.'),
        ...(peutEcarter ? [] : [h('p', 'S’il s’agit d’une autre personne portant le même nom, signalez-le au point focal.')]));
      f.pied.append(h('button.btn.sec', { type: 'button', onclick: finir(null) }, 'Revenir à la fiche'),
        h('button.btn', { type: 'button', onclick: finir(true) }, surDeces ? 'Enregistrer le cas seulement' : 'Compris, ne pas enregistrer'));
      if (peutEcarter) f.pied.append(h('button.btn.danger', { type: 'button', onclick: finir(false) }, 'Autre personne (homonyme vérifié)'));
    });
  }

  // Âge au décès en jours ; null si l'âge saisi ne permet pas de savoir
  function joursAuDeces(d, dateDeces) {
    if (d.dateNaissance && !d.dateEstimee) return Math.round((Date.parse(dateDeces) - Date.parse(d.dateNaissance)) / JOUR);
    for (const k of ['ageDecesJours', 'ageJours', 'ageDebutJours']) if (plein(d[k]) && !Number(d.ageAns) && !Number(d.ageMois)) return Number(d[k]);
    if (Number(d.ageAns) > 0 || Number(d.ageMois) > 0) return Math.round((Number(d.ageAns) || 0) * 365.25 + (Number(d.ageMois) || 0) * 30.4);
    return null;
  }

  // 1re étape : date du décès, d'où le type de notification
  function choisirType(d, meta, avant, declaration) {
    return new Promise(res => {
      const f = fenetre('Cas décédé : notification de décès', '.voile-deces');
      const date = h('input', { type: 'date', max: U.today(), value: (avant && avant.data.dateDeces) || d.dateDeces || '' });
      const zone = h('div'), suite = h('button.btn', { type: 'button' }, 'Continuer');
      let nouveauNe = '', enceinte = '';
      const question = (texte, nom, fixer) => h('div.champ', h('div.lib', texte), ...['Oui', 'Non'].map(v => h('label', { style: 'display:inline-block;margin-right:16px' },
        h('input', { type: 'radio', name: nom, onchange: () => { fixer(v); maj(false); } }), ' ' + v)));
      let type = '';
      function maj(refaire) {
        const jours = date.value ? joursAuDeces(d, date.value) : null, age = FS.ageAns(d);
        const inconnu = !!date.value && jours === null;
        const neo = jours !== null ? jours >= 0 && jours <= 28 : nouveauNe === 'Oui';
        const feminin = !neo && meta.sexe === 'F' && (age === null || (age >= 10 && age <= 55));
        if (refaire) {
          zone.replaceChildren();
          if (inconnu) zone.append(question('La personne avait-elle entre 0 et 28 jours ?', 'q_neo', v => { nouveauNe = v; setTimeout(() => maj(true)); }));
          if (date.value && feminin) zone.append(question('Décès pendant la grossesse, l’accouchement ou les 42 jours qui suivent ?', 'q_mat', v => { enceinte = v; }));
          zone.append(h('div.alerte', { id: 'type_deces', role: 'status' }));
        }
        type = !date.value || (inconnu && !nouveauNe) || (feminin && !enceinte) ? '' : neo ? 'deces_neonatal' : feminin && enceinte === 'Oui' ? 'deces_maternel' : 'autres_deces';
        const info = zone.querySelector('#type_deces'); if (info) { info.hidden = !type; if (type) info.textContent = 'Notification à remplir : ' + FS.SCHEMAS[type].court + ' (fiche ' + FS.SCHEMAS[type].code + ').'; }
        suite.disabled = !type || date.value > U.today();
      }
      date.onchange = () => { nouveauNe = ''; enceinte = ''; maj(true); };
      f.corps.append(h('div.champ', h('label', 'Date du décès'), date), zone);
      suite.onclick = () => { f.fermer(); res({ type, dateDeces: date.value }); };
      f.pied.append(h('button.btn.sec', { type: 'button', onclick: () => { f.fermer(); res(null); } }, declaration ? 'Annuler' : 'Revenir à la fiche du cas'), suite);
      maj(true);
    });
  }

  // Reprend de la fiche du cas tout ce que la fiche de décès demande aussi
  function preremplir(schema, d, meta, ctx, dateDeces, modification) {
    const champs = {}; schema.sections.forEach(s => s.champs.forEach(c => { if (c.k) champs[c.k] = c; }));
    const out = {};
    const mettre = (k, v) => { const c = champs[k]; if (c && plein(v) && !(Array.isArray(c.o) && c.t !== 'multi' && c.o.indexOf(v) === -1)) out[k] = v; };
    const ident = schema.id === 'deces_neonatal' ? ['nom', 'sexeEnfant', 'nomMere'] : ['nom'];
    Object.keys(champs).forEach(k => { if (ident.indexOf(k) === -1 && !/^cause/.test(k)) mettre(k, d[k]); });
    mettre('nom', meta.nom);
    mettre('sexe', meta.sexe);
    mettre('sexeEnfant', meta.sexe === 'M' ? 'Masculin' : meta.sexe === 'F' ? 'Féminin' : '');
    mettre('nomMere', d.nomMere || d.mere);
    mettre('nomProche', d.parent);
    mettre('tel', d.tel || d.telephone);
    mettre('telProche', d.telephone || d.tel);
    mettre('dateDebutMaladie', d.dateDebut);
    mettre('dateDeces', dateDeces);
    // Date de naissance seulement estimée d'après l'âge : reprise comme telle, sauf pour un nouveau-né (date exacte exigée)
    if (d.dateEstimee) { if (schema.id === 'deces_neonatal') delete out.dateNaissance; else if (out.dateNaissance) out.dateEstimee = 'Oui'; }
    if (modification) out.dateNotification = U.today();
    // Valeurs par défaut de la fiche (date du jour, notificateur, structure)
    const u = ctx.user || {}, fs = ctx.fs || {};
    Object.values(champs).forEach(c => {
      if (c.v === undefined || out[c.k] !== undefined) return;
      const m = /^@fs\.(\w+)$/.exec(c.v);
      const v = c.v === '@today' ? U.today() : c.v === '@user.nom' ? ((u.Prenom || '') + ' ' + (u.Nom || '')).trim() : c.v === '@user.tel' ? u.Telephone : c.v === '@user.qualif' ? u.Qualification
        : c.v === '@user.titre' ? u.Qualification : c.v === '@user.specialite' ? u.Specialite || u.Qualification : c.v === '@user.adresse' ? u.Adresse
        : c.v === '@user.email' ? u.Email : m ? fs[m[1]] : c.v;
      if (plein(v)) out[c.k] = v;
    });
    const age = FS.ageAns(Object.assign({}, d, { dateNotification: dateDeces }));
    if (schema.id === 'deces_neonatal') { const j = joursAuDeces(d, dateDeces); if (j !== null) out.ageJours = j; }
    else if (age !== null) mettre('ageAns', Math.floor(age));
    return out;
  }

  // 2e étape : la fiche de décès, où seul ce qui manque est affiché
  function remplir(type, depart, ctx) {
    return new Promise(res => {
      const schema = FS.SCHEMAS[type], f = fenetre(schema.titre + ' (' + schema.code + ')', '.voile-deces');
      const moteur = FormEngine.render(schema, depart, Object.assign({}, ctx, { prefixe: 'dc_' }));
      const champs = Array.from(moteur.el.querySelectorAll('.champ[data-k]'));
      champs.forEach(c => { const k = c.getAttribute('data-k'); if ((plein(depart[k]) && !/^cause/.test(k)) || /^(dateEnquete|zoneSanitaire|adresseParent)$/.test(k)) c.classList.add('repris'); });
      // Une section dont tout est repris disparaît avec ses champs
      const sections = () => moteur.el.querySelectorAll('.section').forEach(s => s.classList.toggle('repris', !Array.from(s.querySelectorAll('.champ')).some(c => !c.hidden && !c.classList.contains('repris'))));
      const erreurs = h('div.erreurs-form', { hidden: true, role: 'alert' });
      const voir = h('button.btn.sec.petit', { type: 'button', onclick: () => { const t = moteur.el.classList.toggle('tout-voir'); voir.textContent = t ? 'Masquer les informations reprises' : 'Voir les informations reprises'; } }, 'Voir les informations reprises');
      f.corps.append(h('p', 'Les informations de la fiche du cas sont déjà reprises. Complétez ce qui manque, dont la cause du décès.'), voir, erreurs, moteur.el);
      moteur.el.addEventListener('change', sections);
      setTimeout(sections);
      f.pied.append(h('button.btn.sec', { type: 'button', onclick: () => { f.fermer(); res(null); } }, ctx.declaration ? 'Annuler' : 'Revenir à la fiche du cas'),
        h('button.btn', { type: 'button', onclick: () => {
          const v = moteur.valider();
          if (v.manque.length) {
            moteur.el.querySelectorAll('.champ.invalide').forEach(c => c.classList.remove('repris'));
            sections(); erreurs.hidden = false;
            erreurs.replaceChildren(h('b', v.manque.length + ' point(s) à compléter ou à corriger :'), h('ul', v.manque.map(m => h('li', m.l))));
            return moteur.allerAuPremierEnDefaut();
          }
          f.fermer(); res(v.donnees);
        } }, ctx.declaration ? 'Enregistrer le décès' : 'Enregistrer les deux fiches'));
    });
  }

  // Renvoie { type, data, meta, clientId } ou null si la personne revient à la fiche du cas
  async function notifierDeces(schema, d, meta, ctx, avant, modification) {
    for (;;) {
      const choix = await choisirType(d, meta, avant, ctx.declaration);
      if (!choix) return null;
      const s = FS.SCHEMAS[choix.type];
      const depart = preremplir(s, d, meta, ctx, choix.dateDeces, modification);
      if (avant && avant.type === choix.type) Object.assign(depart, avant.data, { dateDeces: choix.dateDeces });
      const data = await remplir(choix.type, depart, ctx);
      if (data) return { type: choix.type, data, meta: FS.meta(choix.type, data), clientId: (avant && avant.clientId) || Offline.nouvelId() };
    }
  }

  return { aNotifier, notifierDeces, doublon };
})();
