/* Application : connexion, navigation et écrans des agents. */
(function () {
  'use strict';
  const { h } = U, FS = FicheSchemas;
  const racine = document.getElementById('racine');
  let session = U.Session.get();

  const NAV_AGENT = [['#/accueil', 'Accueil'], ['#/notifier', 'Notifier un cas'], ['#/fiches', 'Mes notifications'], ['#/rapport', 'Rapport hebdomadaire'], ['#/compte', 'Mon compte']];
  const NAV_ADMIN = [['#/suivi', 'Suivi hebdo'], ['#/fiches', 'Notifications'], ['#/evolution', 'Évolution'], ['#/synthese', 'Synthèse'], ['#/fs', 'Formations sanitaires'], ['#/comptes', 'Comptes'], ['#/compte', 'Mon compte']];
  const estAdmin = () => session && session.user.Role === 'ADMIN';

  // ---------------------------------------------------------------- Connexion
  function ecranConnexion() {
    window.onbeforeunload = null;
    const tel = h('input', { type: 'tel', id: 'tel', inputmode: 'tel', autocomplete: 'username', required: true });
    const mdp = h('input', { type: 'password', id: 'mdp', autocomplete: 'current-password', required: true });
    const msg = h('div.alerte.rouge', { hidden: true, role: 'alert' });
    const btn = h('button.btn.bloc', { type: 'submit' }, 'Se connecter');
    racine.innerHTML = '';
    racine.appendChild(h('div.connexion', h('form.connexion-carte', { onsubmit: async e => {
      e.preventDefault(); msg.hidden = true; btn.disabled = true; btn.textContent = 'Connexion…';
      try { const r = await U.appel('login', { telephone: tel.value, motDePasse: mdp.value }); U.Session.set(r.token, r.user, r.fs); session = U.Session.get(); location.hash = r.user.Role === 'ADMIN' ? '#/suivi' : '#/accueil'; demarrer(); }
      catch (err) { msg.textContent = err.message; msg.hidden = false; btn.disabled = false; btn.textContent = 'Se connecter'; }
    } },
      h('div.drapeau', h('i'), h('i'), h('i')), h('h1', 'Notification des cas'), h('p.sous', 'Surveillance épidémiologique — Bénin'), msg,
      h('div.champ', h('label', { for: 'tel' }, 'Numéro de téléphone'), tel), h('div.champ', { style: 'margin:12px 0 18px' }, h('label', { for: 'mdp' }, 'Mot de passe'), mdp), btn,
      h('p.petit.muet.centre', { style: 'margin-top:14px' }, 'Mot de passe oublié ? Contactez l’administrateur.'))));
    tel.focus();
  }

  // ---------------------------------------------------------------- Structure
  function structure() {
    const nav = estAdmin() ? NAV_ADMIN : NAV_AGENT;
    const contenu = h('main.contenu', { id: 'contenu' });
    racine.innerHTML = '';
    racine.append(h('header.entete', h('div.entete-in', h('div.marque', 'Notification des cas', h('small', estAdmin() ? 'Administration' : (session.fs ? session.fs.Nom : ''))),
      h('nav', { 'aria-label': 'Navigation' }, nav.map(n => h('a', { href: n[0], 'data-r': n[0] }, n[1]))),
      h('div.moi', h('span', (session.user.Prenom + ' ' + session.user.Nom).trim()), h('button', { onclick: () => { U.Session.clear(); session = null; location.hash = ''; ecranConnexion(); } }, 'Quitter')))), contenu);
    return contenu;
  }

  // ---------------------------------------------------------------- Routeur
  async function route() {
    if (!session) return;
    window.onbeforeunload = null;
    const contenu = document.getElementById('contenu'); if (!contenu) return;
    const p = (location.hash || '').replace(/^#\/?/, '').split('/');
    const defaut = estAdmin() ? 'suivi' : 'accueil';
    const page = p[0] || defaut;
    document.querySelectorAll('.entete nav a').forEach(a => { const ok = a.dataset.r === '#/' + page || (page === 'fiche' && a.dataset.r === '#/fiches') || (page === 'notifier' && a.dataset.r === '#/notifier'); if (ok) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    contenu.innerHTML = ''; contenu.appendChild(h('p.chargement', 'Chargement…')); window.scrollTo(0, 0);
    const zone = h('div'); const pret = () => { contenu.innerHTML = ''; contenu.appendChild(zone); };
    try {
      const admin = estAdmin();
      if (admin && ['suivi', 'fs', 'comptes', 'synthese', 'evolution'].indexOf(page) !== -1) {
        pret();
        if (page === 'suivi') await Admin.suivi(zone, (fsId, a, s) => { location.hash = '#/rapport/' + a + '/' + s + '/' + fsId; });
        if (page === 'fs') await Admin.formationsSanitaires(zone);
        if (page === 'comptes') await Admin.comptes(zone);
        if (page === 'synthese') await Admin.synthese(zone);
        if (page === 'evolution') await Admin.evolution(zone);
      }
      else if (page === 'accueil' && !admin) { pret(); await accueil(zone); }
      else if (page === 'notifier' && !admin) { pret(); choixFiche(zone); }
      else if (page === 'fiche') { pret(); await ficheEcran(zone, p[1], p[2]); }
      else if (page === 'fiches') { pret(); await listeFiches(zone); }
      else if (page === 'rapport') { pret(); await rapportEcran(zone, p); }
      else if (page === 'compte') { pret(); compte(zone); }
      else location.hash = '#/' + defaut;
    } catch (e) { contenu.innerHTML = ''; contenu.appendChild(h('div.alerte.rouge', e.message)); }
  }

  // ---------------------------------------------------------------- Accueil agent
  async function accueil(zone) {
    const cur = U.semaineEpi(U.today()), b = U.bornes(cur.annee, cur.semaine);
    const [lf, lr] = await Promise.all([U.appel('listFiches', { annee: cur.annee, semaine: cur.semaine }), U.appel('listReports', { annee: cur.annee })]);
    const recus = {}; lr.rapports.forEach(r => { recus[r.Annee + '-' + r.Semaine] = r; });
    const courant = recus[cur.annee + '-' + cur.semaine];
    zone.append(
      h('div.semaine' + (courant ? '.ok' : ''), h('div.num', 'S' + cur.semaine, h('small', String(cur.annee))), h('div', h('div', U.dateLongue(b.debut) + ' → ' + U.dateLongue(b.fin)), h('div.muet.petit', 'Semaine épidémiologique en cours')),
        h('div.etat', courant ? h('span.badge.vert', 'Rapport transmis') : h('span.badge.ocre', 'Rapport à transmettre'), h('span.badge' + (lf.total ? '.bleu' : ''), lf.total + ' cas notifié(s) cette semaine'))),
      h('div.actions-rapides', h('a.action', { href: '#/notifier' }, h('b', 'Notifier un cas'), h('span', 'Ouvrir la fiche correspondant à la maladie ou au décès')), h('a.action', { href: '#/rapport' }, h('b', 'Rapport hebdomadaire'), h('span', 'Vérifier les cas comptés et saisir HTA, asthme, paludisme, flambées'))),
      h('div.carte', h('h2', 'Rapports des dernières semaines'), h('div.defil', h('table.liste', h('tbody', [0, 1, 2, 3].reduce((a, i) => { a.push(a.length ? U.semainePrec(a[a.length - 1].annee, a[a.length - 1].semaine) : cur); return a; }, []).map(w => {
        const r = recus[w.annee + '-' + w.semaine], bb = U.bornes(w.annee, w.semaine);
        return h('tr', h('td', h('b', 'S' + w.semaine)), h('td.muet', U.dateCourte(bb.debut) + ' → ' + U.dateCourte(bb.fin)), h('td', r ? h('span.badge.vert', r.RienASignaler === 'Oui' ? 'Rien à signaler' : 'Transmis le ' + U.fmtDate(r.DateSoumission)) : (w.semaine === cur.semaine ? h('span.badge.ocre', 'En cours') : h('span.badge.rouge', 'Manquant'))), h('td.droite', h('a.btn.sec.petit', { href: '#/rapport/' + w.annee + '/' + w.semaine }, r ? 'Voir / modifier' : 'Remplir')));
      }))))),
      h('div.carte', h('div.carte-tete', h('h2', 'Cas notifiés cette semaine'), h('a.btn.sec.petit', { href: '#/fiches' }, 'Toutes mes notifications')), tableauFiches(lf.fiches, false)));
  }

  // ---------------------------------------------------------------- Choix de la fiche
  function choixFiche(zone) {
    zone.append(h('div.titre-page', h('div', h('h1', 'Notifier un cas'), h('p', 'Choisissez la fiche qui correspond au cas. La semaine épidémiologique est calculée à partir de la date de notification.'))),
      h('div.actions-rapides', FS.types().map(s => h('a.action', { href: '#/fiche/new/' + s.id }, h('b', s.court), h('span', s.aide), h('span.petit.muet', { style: 'display:block;margin-top:6px' }, 'Fiche ' + s.code)))));
  }

  // ---------------------------------------------------------------- Fiche : saisie / modification
  async function ficheEcran(zone, a, b) {
    const nouveau = a === 'new';
    let schema, donnees = {}, info = null, fsCtx = session.fs;
    if (nouveau) { if (estAdmin()) { location.hash = '#/fiches'; return; } schema = FS.SCHEMAS[b]; if (!schema) { location.hash = '#/notifier'; return; } }
    else { const r = await U.appel('getFiche', { id: a }); info = r.fiche; donnees = r.data; schema = FS.SCHEMAS[info.Type]; fsCtx = { Nom: info.FSNom, Commune: info.Commune, ZoneSanitaire: info.ZoneSanitaire, Departement: info.Departement }; }
    const ctx = { user: session.user, fs: fsCtx, pfaCases: [] };
    if (schema.id === 'pfa_contact') ctx.pfaCases = (await U.appel('listFiches', { type: 'pfa', fsId: info && info.FSId })).fiches.filter(f => f.Statut !== 'Exclu');
    const moteur = FormEngine.render(schema, donnees, ctx);
    const erreurs = h('div.erreurs-form', { hidden: true, role: 'alert' });
    const btn = h('button.btn', { onclick: async () => {
      const v = moteur.valider();
      if (v.manque.length) { erreurs.hidden = false; erreurs.innerHTML = ''; erreurs.append(h('b', v.manque.length + ' information(s) obligatoire(s) à renseigner :'), h('ul', v.manque.map(m => h('li', m.l)))); moteur.allerAuPremierEnDefaut(); return; }
      erreurs.hidden = true; btn.disabled = true; btn.textContent = 'Enregistrement…';
      const m = FS.meta(schema.id, v.donnees);
      try { const r = await U.appel('saveFiche', { id: info && info.ID, type: schema.id, data: v.donnees, meta: m });
        U.toast('Fiche enregistrée — semaine S' + r.semaine + '.'); window.onbeforeunload = null; location.hash = '#/fiches'; }
      catch (e) { U.toast(e.message, true); btn.disabled = false; btn.textContent = 'Enregistrer la fiche'; }
    } }, 'Enregistrer la fiche');
    window.onbeforeunload = null;
    zone.append(...[h('div.titre-page', h('div', h('h1', schema.titre), h('p', 'Fiche ' + schema.code + (info ? ' · ' + info.ID : ''))), h('div.barre', h('button.btn.sec', { onclick: () => window.print() }, 'Imprimer'), h('a.btn.sec', { href: nouveau ? '#/notifier' : '#/fiches' }, 'Retour'))),
      h('div.bandeau-fs', h('b', 'Formation sanitaire : '), (fsCtx.Nom || '') + ' — commune de ' + (fsCtx.Commune || '') + (fsCtx.ZoneSanitaire ? ', zone sanitaire ' + fsCtx.ZoneSanitaire : '') + (fsCtx.Departement ? ', ' + fsCtx.Departement : '')),
      info ? h('div.alerte', 'Notifiée le ' + U.fmtDate(info.DateNotification) + ' (semaine S' + info.Semaine + ') par ' + info.CreePar + '. Toute modification met à jour automatiquement le rapport hebdomadaire de cette semaine.') : null,
      erreurs, moteur.el, h('div.pied-form', h('a.btn.sec', { href: nouveau ? '#/notifier' : '#/fiches' }, 'Annuler'), btn)].filter(Boolean));
  }

  // ---------------------------------------------------------------- Liste des fiches
  function tableauFiches(fiches, avecFS, onSupprimer) {
    if (!fiches.length) return h('div.vide', 'Aucune fiche.');
    const nomType = t => (FS.SCHEMAS[t] || {}).court || t;
    return h('div.defil', h('table.liste', h('thead', h('tr', ['Semaine', 'Date', 'Fiche', 'Maladie / événement', 'Patient', 'Sexe', 'Âge', 'État'].concat(avecFS ? ['Formation sanitaire'] : [], ['']).map(t => h('th', t)))),
      h('tbody', fiches.map(f => h('tr', h('td', 'S' + f.Semaine), h('td', U.fmtDate(f.DateNotification)), h('td', nomType(f.Type)), h('td', f.Maladie || (f.DecesType ? 'Décès' : '—')), h('td', f.Patient || '—'), h('td', f.Sexe || '—'),
        h('td', f.AgeAns === '' ? '—' : (Number(f.AgeAns) < 1 ? Math.round(Number(f.AgeAns) * 12) + ' mois' : Math.floor(Number(f.AgeAns)) + ' ans')),
        h('td', f.Statut === 'Confirmé' ? h('span.badge.bleu', 'Confirmé') : f.Statut === 'Exclu' ? h('span.badge', 'Exclu') : h('span.badge.ocre', 'Suspect'), ' ', f.Deces === 'Oui' ? h('span.badge.rouge', 'Décès') : null),
        avecFS ? h('td', f.FSNom + ' (' + f.Commune + ')') : null,
        h('td.droite', h('a.btn.sec.petit', { href: '#/fiche/' + f.ID }, 'Ouvrir'), onSupprimer ? [' ', h('button.btn.danger.petit', { onclick: () => onSupprimer(f) }, 'Supprimer')] : null))))));
  }

  async function listeFiches(zone) {
    const admin = estAdmin(), cur = U.semaineEpi(U.today());
    const etat = window.__fiches || (window.__fiches = { annee: cur.annee, semaine: '', type: '', q: '', departement: '', zoneSanitaire: '', commune: '' });
    const corps = h('div'), compteur = h('span.muet.petit');
    let derniere = [];
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      try {
        const r = await U.appel('listFiches', etat); derniere = r.fiches;
        compteur.textContent = r.total + ' fiche(s)' + (r.total > r.fiches.length ? ' — affichage limité aux ' + r.fiches.length + ' plus récentes, affinez les filtres' : '');
        corps.innerHTML = ''; corps.appendChild(tableauFiches(r.fiches, admin, admin ? async f => { if (await U.confirmer('Supprimer la fiche ' + f.ID + ' (' + (f.Patient || f.Maladie) + ') ? Le rapport de la semaine sera recalculé.', 'Supprimer', true)) { try { await U.appel('deleteFiche', { id: f.ID }); charger(); } catch (e) { U.toast(e.message, true); } } } : null));
      } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); }
    }
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = e.target.value; charger(); } }, h('option', { value: '' }, 'Toutes les années'), [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: String(etat.annee) === String(a) }, a)));
    const sem = h('select', { 'aria-label': 'Semaine', onchange: e => { etat.semaine = e.target.value; charger(); } }, h('option', { value: '' }, 'Toutes les semaines'), Array.from({ length: 53 }, (_, i) => i + 1).map(s => h('option', { value: s, selected: String(etat.semaine) === String(s) }, 'S' + s)));
    const typ = h('select', { 'aria-label': 'Type de fiche', onchange: e => { etat.type = e.target.value; charger(); } }, h('option', { value: '' }, 'Toutes les fiches'), FS.types().map(s => h('option', { value: s.id, selected: etat.type === s.id }, s.court)));
    const q = h('input', { type: 'search', placeholder: 'Patient, maladie, n° de fiche…', value: etat.q, style: 'max-width:240px', oninput: e => { clearTimeout(q._t); q._t = setTimeout(() => { etat.q = e.target.value; charger(); }, 350); } });
    const exp = h('button.btn.sec', { onclick: () => U.telecharger('notifications.csv', U.csv([['Fiche', 'Type', 'Maladie', 'Année', 'Semaine', 'Date notification', 'Formation sanitaire', 'Commune', 'Zone sanitaire', 'Département', 'Patient', 'Sexe', 'Âge (ans)', 'Statut', 'Décès']].concat(derniere.map(f => [f.ID, f.Type, f.Maladie, f.Annee, f.Semaine, f.DateNotification, f.FSNom, f.Commune, f.ZoneSanitaire, f.Departement, f.Patient, f.Sexe, f.AgeAns, f.Statut, f.Deces])))) }, 'Exporter (CSV)');
    zone.append(h('div.titre-page', h('div', h('h1', admin ? 'Notifications' : 'Mes notifications'), h('p', admin ? 'Toutes les fiches reçues. Le détail complet de chaque fiche se trouve aussi dans le Google Sheet.' : 'Fiches de ma formation sanitaire.')), h('div.barre', admin ? exp : h('a.btn', { href: '#/notifier' }, 'Notifier un cas'))),
      h('div.barre', { style: 'margin-bottom:12px' }, an, sem, typ, q, admin ? Admin.filtres(await U.appel('listFS', {}).then(r => r.fs), etat, charger) : null, compteur), corps);
    charger();
  }

  // ---------------------------------------------------------------- Rapport hebdomadaire
  async function rapportEcran(zone, p) {
    const cur = U.semaineEpi(U.today());
    const annee = +p[1] || cur.annee, semaine = +p[2] || cur.semaine, fsId = p[3] || undefined;
    if (estAdmin() && !fsId) { location.hash = '#/suivi'; return; }
    zone.append(h('div.titre-page', h('div', h('h1', 'Rapport hebdomadaire'), h('p', estAdmin() ? 'Saisie ou consultation du rapport d’une formation sanitaire.' : 'Les cas notifiés par fiche sont comptés automatiquement. Complétez les autres maladies, puis soumettez.')),
      estAdmin() ? h('a.btn.sec', { href: '#/suivi' }, 'Retour au suivi') : null));
    const z = h('div'); zone.appendChild(z);
    await Rapport.ecran(z, { annee, semaine, fsId, admin: estAdmin(), onSemaine: w => { location.hash = '#/rapport/' + w.annee + '/' + w.semaine + (fsId ? '/' + fsId : ''); } });
  }

  // ---------------------------------------------------------------- Mon compte
  function compte(zone) {
    const u = session.user, f = {};
    const champ = (lib, k, auto) => h('div.champ', h('label', lib), h('input', { type: 'password', autocomplete: auto, oninput: e => { f[k] = e.target.value; } }));
    zone.append(h('div.titre-page', h('h1', 'Mon compte')),
      h('div.carte', h('h2', (u.Prenom + ' ' + u.Nom).trim()), h('p.muet', 'Identifiant : ' + u.Telephone + (u.Qualification ? ' · ' + u.Qualification : '') + (session.fs ? ' · ' + session.fs.Nom + ' (' + session.fs.Commune + ')' : ' · Administrateur'))),
      h('form.carte', { style: 'max-width:420px', onsubmit: async e => {
        e.preventDefault();
        if (f.nouveau !== f.confirmation) return U.toast('La confirmation ne correspond pas au nouveau mot de passe.', true);
        try { await U.appel('changePassword', { ancien: f.ancien, nouveau: f.nouveau }); U.toast('Mot de passe modifié.'); e.target.reset(); } catch (x) { U.toast(x.message, true); }
      } }, h('h2', 'Changer mon mot de passe'), champ('Mot de passe actuel', 'ancien', 'current-password'), h('div', { style: 'height:10px' }), champ('Nouveau mot de passe (6 caractères minimum)', 'nouveau', 'new-password'), h('div', { style: 'height:10px' }), champ('Confirmer le nouveau mot de passe', 'confirmation', 'new-password'),
        h('button.btn', { type: 'submit', style: 'margin-top:14px' }, 'Modifier')));
  }

  // ---------------------------------------------------------------- Démarrage
  async function demarrer() {
    session = U.Session.get();
    if (!session) return ecranConnexion();
    structure(); route();
    try { const r = await U.appel('me'); U.Session.set(session.token, r.user, r.fs); session = U.Session.get(); } catch (e) { /* géré dans appel */ }
  }
  window.addEventListener('hashchange', route);
  demarrer();
})();
