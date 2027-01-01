/* Application : connexion, navigation et écrans des agents. */
(function () {
  'use strict';
  const { h } = U, FS = FicheSchemas;
  const racine = document.getElementById('racine');

  // Œil pour afficher ou masquer chaque mot de passe, sur tous les écrans
  const OEIL = barre => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>' + (barre ? '<path d="M4 4l16 16"/>' : '') + '</svg>';
  function ajouterYeux() {
    document.querySelectorAll('input[type=password]:not([data-oeil])').forEach(champ => {
      champ.dataset.oeil = '1';
      const boite = document.createElement('span'), oeil = document.createElement('button');
      boite.className = 'champ-mdp'; oeil.type = 'button'; oeil.className = 'oeil';
      const maj = () => {
        const visible = champ.type === 'text', lib = visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe';
        oeil.innerHTML = OEIL(visible); oeil.title = lib; oeil.setAttribute('aria-label', lib);
      };
      oeil.onclick = e => { e.preventDefault(); champ.type = champ.type === 'password' ? 'text' : 'password'; maj(); };
      champ.replaceWith(boite); boite.append(champ, oeil); maj();
    });
  }
  new MutationObserver(ajouterYeux).observe(document.body, { childList: true, subtree: true });
  ajouterYeux();
  let session = U.Session.get();

  // Panneau latéral : [adresse, libellé] ; une simple chaîne = titre de groupe
  const NAV_AGENT = [['#/audits', 'Audits de décès'], ['#/accueil', 'Accueil'], ['#/antirabique', 'Suivi antirabique'], ['#/notifier', 'Notifier un cas'], ['#/fiches', 'Mes notifications'], ['#/rapport', 'Rapport hebdomadaire'], ['#/labo', 'Laboratoire'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']];
  const NAV_FOCAL = ['Saisie', ['#/accueil', 'Accueil'], ['#/antirabique', 'Suivi antirabique'], ['#/notifier', 'Notifier un cas'], ['#/fiches', 'Notifications'], ['#/audits', 'Audits de décès'], ['#/synthese', 'Rapport hebdomadaire'], 'Suivi', ['#/bord', 'Tableau de bord'], ['#/archives', 'Archives'], ['#/export', 'Exporter la base'], ['#/courbes', 'Courbes'], ['#/carte', 'Carte'], ['#/boucle', 'Affichage en boucle'], ['#/lien', 'Lien pour écran'], 'Gestion', ['#/equipe', 'Mon équipe'], ['#/labo', 'Laboratoire'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']];
  const NAV_ACTEUR = ['Saisie', ['#/accueil', 'Accueil'], ['#/antirabique', 'Suivi antirabique'], ['#/notifier', 'Notifier un cas'], ['#/fiches', 'Mes notifications'], ['#/synthese', 'Rapport hebdomadaire'], ['#/audits', 'Audits de décès'], 'Suivi', ['#/bord', 'Tableau de bord'], ['#/archives', 'Archives'], ['#/courbes', 'Courbes'], ['#/carte', 'Carte'], 'Mon profil', ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte'], ['#/boucle', 'Affichage en boucle'], ['#/lien', 'Lien pour écran']];
  const NAV_COLLECTE = [['#/notifier', 'Notifier un cas'], ['#/fiches', 'Mes notifications']];
  const NAV_LABO = [['#/labo', 'Laboratoire'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']];
  const labo = () => !!session && session.user.Role === 'ACTEUR' && /labo/i.test(session.user.ServiceNom || '');
  const collecteur = () => !!session && session.user.Role === 'ACTEUR' && session.user.Portee !== 'RESP';
  const NAV_ADMIN = ['Surveillance', ['#/liens', 'Liens des départements'], ['#/suivi', 'Suivi hebdomadaire'], ['#/bord', 'Tableau de bord'], ['#/fiches', 'Notifications'], ['#/audits', 'Audits de décès'], ['#/archives', 'Archives'], ['#/supprimer', 'Supprimer des données'], ['#/export', 'Exporter la base'], ['#/courbes', 'Courbes'], ['#/carte', 'Carte'], ['#/affichage', 'Affichage'], ['#/boucle', 'Affichage en boucle'], ['#/lien', 'Lien pour écran'], 'Investigation', ['#/investigations', 'Investigations'], ['#/synthese', 'Rapport hebdomadaire'], 'Administration', ['#/fs', 'Formations sanitaires'], ['#/zones', 'Zones sanitaires'], ['#/comptes', 'Comptes'], ['#/labo', 'Laboratoire'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']];
  const ICONES = {
    supprimer: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    guide: '<path d="M12 6c-2-1.500-5-2-9-1.500v14c4-.5 7 0 9 1.500 2-1.500 5-2 9-1.500v-14c-4-.5-7 0-9 1.500zM12 6v14"/>',
    'audits': '<path d="M9 4H6v17h6M15 4h3v6M9 3h6v3H9z"/><circle cx="16" cy="16" r="3.5"/><path d="M19 19l2.500 2.500"/>',
    'labo': '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 15h9"/>',
    'export': '<path d="M12 3v12M7 10l5 5 5-5M4 19v2h16v-2"/>',
    'carte': '<path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
    'boucle': '<path d="M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 0 1-2 2H3"/>',
    'lien': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M9 12l6-5M11 7h4v4"/>',
    'liens': '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    'affichage': '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="M21 16l-5-5-9 9"/>',
    'epidemies': '<path d="M12 3L2 20h20zM12 10v4M12 17v.5"/>',
    'agregat/flambees': '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-2 2-5 1-8z"/>',
    'spsmeh': '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
    'inv-id': '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="11" r="2"/><path d="M6 16c.5-3 4.500-3 5 0M14 10h4M14 14h4"/>',
    'inv-cas': '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M17 8h5M17 12h5"/>',
    'inv-constats': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'inv-mesures': '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5"/>',
    'inv-res': '<path d="M4 20V10M10 20V4M16 20v-7M2 20h20"/>',
    'inv-eval': '<path d="M9 6h11M9 12h11M9 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
    'inv-textes': '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>',
    'inv-fichiers': '<path d="M20 11l-8.500 8.500a5 5 0 0 1-7-7L13 4a3.500 3.500 0 0 1 5 5l-8.500 8.500a2 2 0 0 1-3-3L14 7"/>',
    'inv-apercu': '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7"/>',
    analyse: '<path d="M3 3v18h18M7 17v-5M12 17V7M17 17v-9"/>',
    tranches: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 7h5M16 12h5M16 17h5"/>',
    accueil: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    notifier: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    fiches: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
    rapport: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
    bord: '<path d="M4 20V10M10 20V4M16 20v-7M2 20h20"/>',
    archives: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>',
    courbes: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    equipe: '<circle cx="9" cy="8" r="3.5"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6"/><path d="M16 5a3.500 3.500 0 0 1 0 7M18 14c2 .8 3.200 2.700 3.500 6"/>',
    compte: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
    suivi: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
    investigations: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    consolide: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 17v-3M12 17v-6M15 17v-4"/>',
    synthese: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
    fs: '<path d="M4 21V5l8-2 8 2v16M2 21h20M12 8v6M9 11h6"/>',
    zones: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    agents: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M17 8h5"/>',
    comptes: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'
  };
  // Icônes ajoutées (seulement si l'entrée n'en a pas déjà une)
  Object.entries({"spotrep": "<path d=\"M6 3h8l4 4v14H6zM14 3v4h4M12 10v5M12 18h.01\"/>", "transmissions": "<path d=\"M22 2L11 13M22 2l-7 20-4-9-9-4z\"/>", "cibles": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>", "synthese": "<path d=\"M5 3h14v18H5zM9 8h6M9 12h6M9 16h4\"/>", "rapport": "<path d=\"M5 3h14v18H5zM9 8h6M9 12h6M9 16h4\"/>", "bord": "<path d=\"M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z\"/>", "courbes": "<path d=\"M3 3v18h18M6 15l4-5 4 3 6-7\"/>", "archives": "<path d=\"M3 4h18v4H3zM5 8v12h14V8M10 12h4\"/>", "suivi": "<path d=\"M4 6h16v15H4zM8 3v6M16 3v6M8 15l3 3 5-6\"/>", "agents": "<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3 20c0-4 3-6 6-6s6 2 6 6M18 8v6M15 11h6\"/>", "equipe": "<circle cx=\"8\" cy=\"9\" r=\"3\"/><circle cx=\"17\" cy=\"10\" r=\"2.5\"/><path d=\"M2 20c0-4 3-6 6-6s6 2 6 6M15 15c4 0 7 2 7 5\"/>", "comptes": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-5 4-7 8-7s8 2 8 7\"/>", "compte": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/><path d=\"M6 18c2-4 10-4 12 0\"/>", "fs": "<path d=\"M4 21V5h16v16M2 21h20M12 8v6M9 11h6M10 21v-4h4v4\"/>", "zones": "<path d=\"M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15\"/>", "investigations": "<circle cx=\"10\" cy=\"10\" r=\"7\"/><path d=\"M15 15l6 6\"/>"}).forEach(([k, v]) => { if (!ICONES[k]) ICONES[k] = v; });
  // Menu rangé par catégories repliables, une couleur par catégorie
  const CATEGORIES = [['Cas et investigations', '#ffd166', 'fiches spotrep audits investigations labo spsmeh'],
    ['Rapports et transmissions', '#ffb088', 'synthese rapport transmissions archives export'],
    ['Épidémies et alertes', '#ff9d9d', 'epidemies agregat/flambees cibles'],
    ['Analyses et cartes', '#7ee0ff', 'bord courbes carte analyse suivi'],
    ['Équipes et structures', '#c9b6ff', 'equipe agents comptes fs zones liens tranches supprimer'],
    ['Affichage et mon compte', '#a8f0a0', 'affichage boucle lien guide compte']];
  function menu(nav, lien) {
    const h = U.h, liens = nav.filter(n => typeof n !== 'string'), cle = n => n[0].replace('#/', '');
    const tete = liens.filter(n => ['accueil', 'notifier'].indexOf(cle(n)) !== -1).map(n => lien(n, '#ffffff'));
    const classes = CATEGORIES.map(c => c[2].split(' ')), reste = liens.filter(n => ['accueil', 'notifier'].indexOf(cle(n)) === -1);
    const groupes = CATEGORIES.map(([titre, couleur], i) => {
      const dedans = reste.filter(n => classes[i].indexOf(cle(n)) !== -1 || (i === 0 && !classes.some(c => c.indexOf(cle(n)) !== -1)));
      if (!dedans.length) return null;
      const corps = h('div.lat-corps.ferme', dedans.map(n => lien(n, couleur)));
      const b = h('button.lat-cat.lat-txt', { type: 'button', 'aria-expanded': 'false', onclick: () => b.setAttribute('aria-expanded', String(!corps.classList.toggle('ferme'))) }, titre);
      return [b, corps];
    }).filter(Boolean);
    return tete.concat(...groupes);
  }
  const icone = href => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONES[href.replace('#/', '')] || '') + '</svg>';
  window.iconeOnglet = icone;
  const AVATAR_MINI = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#9aa9a3"/><circle cx="32" cy="24" r="11" fill="#fff"/><path d="M10 54c2-12 11-18 22-18s20 6 22 18a32 32 0 0 1-44 0z" fill="#fff"/></svg>';
  const estAdmin = () => session && session.user.Role === 'ADMIN';

  // ---------------------------------------------------------------- Connexion
  // Lien d'un service : #/inscription/S-<id> (un lien par service). Il ouvre TOUJOURS la page de connexion de ce service,
  // même si quelqu'un est déjà connecté dans ce navigateur ; de là, on se connecte ou on crée son compte.
  const lienService = () => (location.hash.match(/^#\/inscription\/(S-[\w-]+|[ZDFC]-[\w.=-]+)/) || [])[1] || '';
  const autreLien = () => !!lienService() && !(session && session.user.ServiceId === lienService());
  async function ecranInscription() {
    const invitation = lienService();
    const retour = () => ecranConnexion();   // on reste sur le lien du service : retour à SA page de connexion
    const f = { signature: '', cachet: '', invitation, fonction: '' }, msg = h('div.alerte.rouge', { hidden: true, role: 'alert' });
    const dire = t => { msg.textContent = t; msg.hidden = false; msg.scrollIntoView(); };
    const champ = (lib, ctrl) => h('div.champ', { style: 'margin-bottom:10px' }, h('label', lib), ctrl);
    const saisie = (k, type, req) => h('input', { type, required: req, oninput: e => { f[k] = e.target.value; }, onchange: k === 'nom' || k === 'prenom' ? e => { f[k] = e.target.value = U.nomPropre(e.target.value); } : null });
    const lieu = h('div.alerte', 'Chargement du service…');
    const fonction = (v, titre, detail) => h('label', { style: 'display:block;border:1px solid #cfd8d3;border-radius:8px;padding:10px;margin-bottom:8px;cursor:pointer' },
      h('input', { type: 'radio', name: 'fonction', required: true, onchange: () => { f.fonction = v; } }), ' ', h('b', titre), h('div.petit.muet', detail));
    const apercu = h('div.apercu-image');
    const signer = img => { f.signature = img; apercu.innerHTML = ''; apercu.appendChild(h('img', { src: img, alt: 'Votre signature' })); };
    const apercuCachet = h('div.apercu-image');
    const btn = h('button.btn.bloc', { type: 'submit', disabled: true }, 'Envoyer ma demande');
    const reponse = (v) => h('label', { style: 'margin-right:18px' }, h('input', { type: 'radio', name: 'multiples', onchange: () => { f.multiples = v; } }), ' ' + v);
    const blocMultiples = h('div.champ', { style: 'margin-bottom:10px', hidden: true }, h('label', 'Travaillez-vous souvent dans d’autres services de l’hôpital ? *'), h('div', reponse('Oui'), reponse('Non')));
    let hopital = false;
    const voirMultiples = () => { blocMultiples.hidden = !(hopital && U.estMedecin(f.qualification)); blocMultiples.querySelectorAll('input').forEach(i => { i.required = !blocMultiples.hidden; }); };
    racine.innerHTML = '';
    racine.appendChild(h('div.connexion', h('form.connexion-carte', { onsubmit: async e => {
      e.preventDefault(); msg.hidden = true; btn.disabled = true;
      if (!f.fonction) { dire('Choisissez votre fonction.'); btn.disabled = false; return; }
      try { let r = await U.appel('inscription', f);
        if (r.posteOccupe) {
          if (!await U.confirmer(r.posteOccupe + ' est déjà responsable de votre centre. Voulez-vous lui demander de passer agent, pour que vous soyez responsable ? Rien ne change sans son accord.', 'Oui, lui demander')) { btn.disabled = false; return; }
          r = await U.appel('inscription', Object.assign({}, f, { demanderRemplacement: true }));
        }
        if (r.demande) { U.toast('Demande envoyée à ' + r.demande + '. Vous recevrez votre mot de passe par e-mail s’il accepte.'); retour(); return; }
        U.toast((r.envoye ? 'Inscription enregistrée. Après validation, votre mot de passe provisoire arrivera par e-mail. ' : 'Inscription enregistrée, mais l’e-mail n’a pas pu partir : vérifiez votre adresse avec votre responsable. ') + ({ D: 'L’administrateur', Z: 'Le département', F: 'La zone sanitaire', C: 'La zone sanitaire' }[invitation[0]] || 'L’administrateur ou le point focal') + ' doit l’accepter avant votre première connexion.'); retour(); }
      catch (x) { dire(x.message); btn.disabled = false; }
    } }, h('h1', 'Créer mon compte'), msg, lieu,
      h('div.champ', { style: 'margin-bottom:10px' }, h('label', 'Ma fonction dans ce service *'),
        fonction('RESP', 'Surveillant de pavillon / chef de service', 'Remplit le rapport hebdomadaire du service et notifie les cas.'),
        fonction('AGENT', 'Agent', 'Collecte seulement les fiches de notification.')),
      champ('Nom *', saisie('nom', 'text', true)), champ('Prénom(s) *', saisie('prenom', 'text', true)), champ('Profession ou qualification *', U.champProfession('', v => { f.qualification = v; voirMultiples(); }, true)),
      blocMultiples,
      champ('Spécialité', U.champSpecialite('', v => { f.specialite = v; })),
      champ('Téléphone * (10 chiffres, commençant par 01)', saisie('telephone', 'tel', true)), champ('Adresse e-mail * (le mot de passe y sera envoyé après validation)', saisie('email', 'email', true)),
      btn,
      h('button.btn.sec.bloc', { type: 'button', style: 'margin-top:8px', onclick: retour }, 'Retour à la connexion'))));
    // Le lien désigne un seul service d'une seule formation sanitaire : rien à choisir
    try {
      if (!invitation) throw new Error('L’inscription se fait avec le lien de votre service, envoyé par votre point focal.');
      const st = (await U.appel('structures', { invitation })).structures[0];
      f.fsId = st.id; f.serviceId = st.services[0].id;
      hopital = !!st.hopital; voirMultiples();
      const niveau = /^[ZDFC]-/.test(invitation);
      if (niveau) { [...racine.querySelectorAll('label')].filter(l => /^Ma fonction/.test(l.textContent)).forEach(l => l.parentNode.remove()); f.fonction = 'AGENT'; }
      if (/labo/i.test(st.services[0].nom)) { const bloc = [...racine.querySelectorAll('label')].find(l => l.textContent.indexOf('Ma fonction') === 0); if (bloc) bloc.parentNode.remove(); f.fonction = 'AGENT'; }
      lieu.className = 'alerte'; lieu.textContent = ''; lieu.append(...(niveau ? ['Inscription : ', h('b', st.nom)] : [st.services[0].parent ? 'Division : ' : 'Service : ', h('b', st.services[0].nom), st.services[0].parent ? ' (service ' + st.services[0].parent + ')' : '', h('br'), 'Formation sanitaire : ', h('b', st.nom)]));
      // Lien d'une division : les libellés parlent de division
      const radio = st.services[0].parent && racine.querySelector('input[name="fonction"]');
      if (radio) { const choix = radio.parentNode; choix.querySelector('b').textContent = 'Chef de division'; choix.querySelector('div').textContent = 'Remplit le rapport hebdomadaire de la division et notifie les cas.'; choix.parentNode.querySelector('label').textContent = 'Ma fonction dans cette division *'; }
      btn.disabled = false;
    } catch (x) { lieu.remove(); dire(x.message); }
  }

  function oublie() {
    const tel = U.h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', placeholder: '01XXXXXXXX', style: 'width:100%' });
    const mail = U.h('input', { type: 'email', autocomplete: 'email', style: 'width:100%' });
    U.modale('Mot de passe oublié', U.h('div', U.h('p', 'Saisissez le numéro de téléphone et l’adresse e-mail enregistrés sur votre compte. Les deux sont obligatoires.'),
      U.h('div.champ', { style: 'margin-bottom:10px' }, U.h('label', 'Téléphone (10 chiffres, avec le 01)'), tel), U.h('div.champ', U.h('label', 'Adresse e-mail'), mail)),
      fermer => [U.h('button.btn.sec', { onclick: fermer }, 'Annuler'), U.h('button.btn', { onclick: async e => {
        if (!tel.value.trim() || !mail.value.trim()) return U.toast('Saisissez le numéro et l’e-mail.', true);
        const b = e.currentTarget; b.disabled = true;
        try {
          const r = await U.appel('oubli', { telephone: tel.value, email: mail.value }); fermer();
          U.toast(r.provisoire ? 'Un mot de passe provisoire vient d’être envoyé à votre e-mail.' : 'Votre mot de passe vient d’être envoyé à votre e-mail.');
        } catch (x) { b.disabled = false; U.toast(x.message, true); }
      } }, 'Envoyer')]);
  }
  // Compte à compléter : un rappel en rouge, qui n'empêche jamais de travailler
  function majRappel() {
    const zone = document.getElementById('rappel-compte'); if (!zone || !session) return;
    const u = session.user, admin = u.Role === 'ADMIN', collectif = admin || u.Role === 'SPSMEH' || labo();
    const agent = u.Role === 'ACTEUR' && u.Portee !== 'RESP';
    const manque = [];
    if (u.Provisoire === 'Oui') manque.push('Votre compte n’est pas sécurisé : des informations peuvent fuiter et vous en serez seul responsable. Changez votre mot de passe.');
    const pieces = [!collectif && !u.Signature ? 'signature' : '', !collectif && !agent && !(u.Cachet || (session.fs && session.fs.Cachet)) ? 'cachet' : ''].filter(Boolean);
    if (pieces.length) manque.push('Ajoutez votre ' + pieces.join(' et votre ') + ', sinon vos notifications risquent d’être rejetées.');
    if (u.Email === '') manque.push('Ajoutez votre e-mail pour récupérer un mot de passe oublié.');
    zone.replaceChildren(...(manque.length ? [U.h('div.alerte.rouge.rappel-compte', { role: 'alert' }, manque.join(' '), ' ', U.h('a', { href: '#/compte' }, U.h('b', 'Compléter mon compte')))] : []));
  }
  window.addEventListener('compte-maj', () => { if (session) { session = U.Session.get(); majRappel(); } });
  function ecranConnexion() {
    const invitation = lienService();
    window.onbeforeunload = null;
    const lieu = invitation ? h('div.alerte', 'Chargement du service…') : null;
    const tel = h('input', { type: 'tel', id: 'tel', inputmode: 'tel', autocomplete: 'username', required: true });
    const mdp = h('input', { type: 'password', id: 'mdp', autocomplete: 'current-password', required: true });
    const msg = h('div.alerte.rouge', { hidden: true, role: 'alert' });
    const btn = h('button.btn.bloc', { type: 'submit' }, 'Se connecter');
    racine.innerHTML = '';
    racine.appendChild(h('div.connexion', h('form.connexion-carte', { onsubmit: async e => {
      e.preventDefault(); msg.hidden = true; btn.disabled = true; btn.textContent = 'Connexion…';
      const entrer = () => { session = U.Session.get(); location.hash = session.user.Role === 'ADMIN' ? '#/suivi' : '#/accueil'; demarrer(); };
      try {
        const r = await U.appel('login', { telephone: tel.value, motDePasse: mdp.value, invitation }); if (r.service) r.user.ServiceNom = r.service.Nom; U.Session.set(r.token, r.user, r.fs);
        await U.HorsLigne.memoriser(tel.value, mdp.value, { token: r.token, user: r.user, fs: r.fs }); entrer();
      }
      catch (err) {
        if (err.reseau) {   // pas de réseau : vérification sur l'appareil
          const s = await U.HorsLigne.verifier(tel.value, mdp.value).catch(() => null);
          const sv = invitation.indexOf('S-') === 0 ? invitation.slice(2) : '', d = s && sv && (s.user.Divisions || []).find(x => x.ID === sv);
          if (d) Object.assign(s.user, { ServiceId: d.ID, Portee: d.ID === s.user.ChefDe ? 'RESP' : '', ServiceNom: nomService(s.user, d) });
          if (s && !(sv && s.user.ServiceId !== sv)) { U.Session.set(s.token, s.user, s.fs); return entrer(); }
          err = new Error(s === false ? 'Mot de passe incorrect.' : 'Pas de connexion. La première connexion de ce compte sur cet appareil demande Internet.');
        }
        msg.textContent = err.message; msg.hidden = false; btn.disabled = false; btn.textContent = 'Se connecter'; }
    } },
      h('img.logo-connexion', { src: 'assets/icons/logo.png', alt: 'Logo de la plateforme', width: 96, height: 96 }), h('div.drapeau', h('i'), h('i'), h('i')), h('h1', 'Notification des cas'), h('p.sous', 'Surveillance épidémiologique — Bénin'), lieu, msg,
      h('div.champ', h('label', { for: 'tel' }, 'Numéro de téléphone ou identifiant'), tel), h('div.champ', { style: 'margin:12px 0 18px' }, h('label', { for: 'mdp' }, 'Mot de passe'), mdp), btn,
      invitation ? h('button.btn.sec.bloc', { type: 'button', style: 'margin-top:12px', onclick: ecranInscription }, 'Je n’ai pas encore de compte : m’inscrire') : null,
      h('button.btn.sec.bloc', { type: 'button', style: 'margin-top:12px', onclick: oublie }, 'Mot de passe oublié ?'),
      h('p.petit.muet.centre', { style: 'margin-top:14px' }, invitation ? '' : 'Pas encore de compte ? Utilisez le lien envoyé par votre responsable.'))));
    tel.focus();
    if (invitation) U.appel('structures', { invitation }).then(r => { const st = r.structures[0];
      lieu.textContent = ''; lieu.append(...(/^[ZDFC]-/.test(invitation) ? ['Connexion : ', h('b', st.nom)] : ['Connexion au service : ', h('b', st.services[0].nom), h('br'), 'Formation sanitaire : ', h('b', st.nom)])); })
      .catch(x => { lieu.className = 'alerte rouge'; lieu.textContent = x.message; });
  }

  // ---------------------------------------------------------------- Structure
  function structure() {
    if (session.user.Role === 'ECRAN') return;
    let nav = session.user.Role === 'SPSMEH' ? [['#/spsmeh', 'Notifications de décès'], ['#/archives', 'Archives'], ['#/audits', 'Audits de décès'], ['#/export', 'Exporter la base'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']] : coord() ? navCoord() : estAdmin() ? NAV_ADMIN : labo() ? NAV_LABO : collecteur() ? NAV_COLLECTE.concat([['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']]) : session.user.Role === 'ACTEUR' ? NAV_ACTEUR.concat([['#/agents', 'Comptes des agents']]) : NAV_FOCAL;
    if (session.user.Role !== 'SPSMEH' && session.user.Role !== 'ECRAN') nav = nav.concat([['#/spotrep', 'SPOTREP']]);
    if (session.user.Role === 'FOCAL' && ['ZONE', 'DEPARTEMENT'].indexOf(session.user.Portee) !== -1) nav = nav.concat([['#/transmissions', 'Transmissions']]);
    if (!labo() && !collecteur()) { const i = nav.findIndex(n => n[0] === '#/guide'); nav = nav.slice(); nav.splice(i < 0 ? nav.length : i, 0, ['#/analyse', 'Analyse des données']); }
    if (droitTranches()) { const i = nav.findIndex(n => n[0] === '#/guide'); nav = nav.slice(); nav.splice(i < 0 ? nav.length : i, 0, ['#/tranches', 'Tranches d’âge']); }
    const contenu = h('main.contenu', { id: 'contenu' });
    const sousTitre = estAdmin() ? 'Administration' : coord() ? libelle().replace(/^Zone sanitaire /, '') : (session.fs ? session.fs.Nom : '') + (session.user.ServiceNom ? ' · ' + session.user.ServiceNom : '');
    const fermer = () => document.body.classList.remove('lat-ouvert');
    try { document.body.classList.toggle('lat-reduit', localStorage.getItem('notif_lat_reduit') === '1'); } catch (e) { /* stockage indisponible */ }
    const basculer = () => { const r = document.body.classList.toggle('lat-reduit'); try { localStorage.setItem('notif_lat_reduit', r ? '1' : '0'); } catch (e) { /* ignoré */ } };
    const quitter = () => { fermer(); U.Session.clear(); session = null; location.hash = ''; ecranConnexion(); };
    const nom = (session.user.Prenom + ' ' + session.user.Nom).trim();
    racine.innerHTML = '';
    racine.append(h('div.appli',
      h('aside.lateral', { id: 'lateral', 'aria-label': 'Menu principal' },
        h('div.lat-marque', h('img.logo-entete', { src: 'assets/icons/logo.png', alt: '', width: 36, height: 36 }), h('div.marque.lat-txt', 'Notification des cas', h('small', sousTitre))),
        h('nav', { 'aria-label': 'Navigation' }, menu(nav, (n, couleur) => h('a', { href: n[0], 'data-r': n[0], title: n[1], style: '--ic:' + couleur, onclick: fermer, html: icone(n[0]) }, h('span.lat-txt', n[1])))),
        h('div.lat-pied', h('a.moi-lat', { href: '#/compte', title: 'Mon compte', onclick: fermer }, h('span.avatar-mini', session.user.Photo ? h('img', { src: session.user.Photo, alt: '' }) : h('span', { html: AVATAR_MINI })), h('span.lat-txt', h('b', nom || 'Mon compte'), h('small', estAdmin() ? 'Administrateur' : session.user.Role === 'ACTEUR' ? 'Acteur' : session.user.Role === 'SPSMEH' ? 'SPSMEH' : 'Point focal'))),
          h('button.lat-quitter', { type: 'button', onclick: quitter, title: 'Quitter' }, h('span.lat-txt', 'Quitter')),
          h('button.lat-bascule', { type: 'button', onclick: basculer, title: 'Réduire / agrandir le panneau', 'aria-label': 'Réduire ou agrandir le panneau', html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>' }))),
      h('div.voile-lat', { onclick: fermer }),
      h('div.principal',
        h('header.barre-mobile', h('button.burger', { type: 'button', 'aria-label': 'Ouvrir le menu', onclick: () => document.body.classList.add('lat-ouvert'), html: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>' }), h('img.logo-entete', { src: 'assets/icons/logo.png', alt: '', width: 32, height: 32 }), h('div.marque', 'Notification des cas')),
        choixDivision(), h('div', { id: 'rappel-compte' }), Offline.bandeau(), contenu)));
    majRappel();
    return contenu;
  }

  // Administrateur : choisir les données à retirer définitivement du Google Sheet
  async function ecranSupprimer(zone) {
    const h = U.h, FAM = { fiches: 'Notification', agregats: 'Données agrégées', rapports: 'Rapport', investigations: 'Investigation' };
    const corps = h('div.carte'), choisis = new Map();
    let items = [], famille = '', q = '';
    const cle = x => x.famille + '|' + x.id;
    const bouton = h('button.btn.danger', { type: 'button', disabled: true, onclick: async () => {
      if (!await U.confirmer('Supprimer définitivement ' + choisis.size + ' ligne(s) du Google Sheet ? Cette action est irréversible.', 'Supprimer', true)) return;
      bouton.disabled = true;
      try { const r = await U.appel('purger', { choix: [...choisis.values()] }); U.toast(r.supprimees + ' ligne(s) supprimée(s).'); choisis.clear(); await charger(); }
      catch (e) { U.toast(e.message, true); majBouton(); }
    } }, 'Supprimer la sélection');
    const majBouton = () => { bouton.disabled = !choisis.size; bouton.textContent = 'Supprimer la sélection' + (choisis.size ? ' (' + choisis.size + ')' : ''); };
    const visibles = () => items.filter(x => (!famille || x.famille === famille) && (!q || U.norm([x.structure, x.detail, x.semaine].join(' ')).indexOf(q) !== -1));
    const cocher = (x, oui) => { if (!oui) choisis.delete(cle(x)); else if (choisis.size < 50) choisis.set(cle(x), { famille: x.famille, id: x.id }); else { U.toast('50 lignes au maximum à la fois.', true); return false; } return true; };
    function dessiner() {
      const l = visibles().slice(0, 300);
      corps.innerHTML = '';
      corps.appendChild(l.length ? h('div.defil', h('table.liste', h('thead', h('tr', ['', 'Nature', 'Semaine', 'Structure', 'Détail'].map(t => h('th', t)))),
        h('tbody', l.map(x => h('tr', h('td', h('input', { type: 'checkbox', checked: choisis.has(cle(x)), 'aria-label': 'Choisir', onchange: e => { if (!cocher(x, e.target.checked)) e.target.checked = false; majBouton(); } })),
          h('td', FAM[x.famille]), h('td', x.semaine), h('td', x.structure), h('td', x.detail)))))) : h('p.muet', 'Aucune donnée.'));
      majBouton();
    }
    async function charger() { items = (await U.appel('listPurge', {})).items.reverse(); dessiner(); }
    zone.append(h('div.titre-page', h('div', h('h1', 'Supprimer des données'), h('p', 'Cochez les lignes à retirer du Google Sheet. Les comptes ne sont pas touchés.'))),
      h('div.barre', { style: 'margin-bottom:12px' },
        h('select', { 'aria-label': 'Nature', onchange: e => { famille = e.target.value; dessiner(); } }, h('option', { value: '' }, 'Toutes les données'), Object.keys(FAM).map(k => h('option', { value: k }, FAM[k]))),
        h('input', { type: 'search', placeholder: 'Rechercher (structure, patient, maladie)', oninput: e => { q = U.norm(e.target.value); dessiner(); } }),
        h('button.btn.sec', { type: 'button', onclick: () => { visibles().slice(0, 50).forEach(x => cocher(x, true)); dessiner(); } }, 'Cocher les 50 premières'), bouton),
      corps);
    await charger();
  }

  // Tranches d'âge des divisions (administrateur, point focal, chef de service)
  window.Tranches = async (fsId, cible) => {
    let l; try { l = (await U.appel('listServices', { fsId })).services.filter(x => x.ParentId && x.Actif === 'Oui'); } catch (e) { return U.toast(e.message, true); }
    const borne = v => {
      const [n, u] = String(v || '').split(' ');
      const nb = h('input', { type: 'number', min: 0, value: n || '', style: 'width:80px' });
      const un = h('select', null, [['j', 'jours'], ['m', 'mois'], ['a', 'ans']].map(([k, t]) => h('option', { value: k, selected: k === (u || 'j') }, t)));
      return { el: h('span', { style: 'display:inline-flex;gap:4px' }, nb, un), val: () => nb.value === '' ? '' : Math.round(Number(nb.value)) + ' ' + un.value };
    };
    const bloc = h('div', h('p', 'La borne « à partir de » est comprise, la borne « moins de » ne l’est pas. Vide : pas de limite.'), l.map(d => {
      const a = borne(d.AgeMin), b = borne(d.AgeMax);
      return h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px' }, h('b', d.Nom), 'à partir de', a.el, 'moins de', b.el,
        h('button.btn.petit', { type: 'button', onclick: async () => { try { await U.appel('saveTranche', { id: d.ID, min: a.val(), max: b.val() }); U.toast('Tranche enregistrée : ' + d.Nom); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer'));
    }), l.length ? null : h('p', 'Aucune division pour le moment : créez d’abord les divisions du service, puis fixez leurs tranches d’âge ici.'));
    if (cible) { cible.innerHTML = ''; cible.appendChild(bloc); }
    else U.modale('Tranches d’âge des divisions', bloc, fermer => [h('button.btn.sec', { onclick: fermer }, 'Fermer')]);
  };

  // Onglet « Tranches d'âge » : chef d'un service à divisions, point focal d'un hôpital, zone sanitaire, administrateur
  const droitTranches = () => { const u = session.user;
    if (u.Role === 'ADMIN') return true;
    if (u.Role === 'ACTEUR') return u.Portee === 'RESP' && !!u.AvecDivisions;
    return u.Role === 'FOCAL' && (u.Portee === 'ZONE' || (!u.Portee && !!session.fs && FS.estHopital(session.fs.Type))); };
  async function ecranTranches(zone) {
    const h = U.h, u = session.user, large = u.Role === 'ADMIN' || u.Portee === 'ZONE', corps = h('div.carte');
    zone.append(h('div.titre-page', h('div', h('h1', 'Tranches d’âge des divisions'), h('p', 'Fixez l’âge des patients que chaque division reçoit.'))));
    if (!large) { zone.append(corps); return window.Tranches(session.fs.ID, corps); }
    const liste = (await U.appel('listFS', { zone: true })).fs.filter(f => FS.estHopital(f.Type));
    zone.append(h('div.champ', { style: 'max-width:420px;margin-bottom:12px' }, h('label', 'Hôpital'),
      h('select', { onchange: e => { corps.innerHTML = ''; if (e.target.value) window.Tranches(e.target.value, corps); } },
        h('option', { value: '' }, liste.length ? '— Choisir l’hôpital —' : 'Aucun hôpital enregistré'), liste.map(f => h('option', { value: f.ID }, f.Nom + ' (' + f.Commune + ')')))), corps);
  }

  // Service ou division en cours, et passage dans un autre (divisions du service ; tout l'hôpital pour un médecin)
  const nomService = (u, d) => d.Groupe ? d.Groupe + ' › ' + d.Nom : u.Mobile ? d.Nom : (u.ServiceNom || '').split(' › ')[0] + ' › ' + d.Nom;
  const cleChoix = () => 'notif_choix:' + session.user.ID;
  const choixRecent = () => { try { return Date.now() - Number(localStorage.getItem(cleChoix())) < 5 * 60000; } catch (e) { return false; } };
  const noterChoix = () => { try { localStorage.setItem(cleChoix(), String(Date.now())); } catch (e) { /* stockage indisponible */ } };
  async function passer(d) {
    const nom = nomService(session.user, d);
    Object.assign(session.user, { ServiceId: d.ID, ServiceNom: nom, Portee: d.ID === session.user.ChefDe ? 'RESP' : '' });
    U.Session.set(session.token, session.user, session.fs);
    noterChoix();
    try { const m = await U.appel('me', {}); m.user.ServiceNom = nom; U.Session.set(session.token, m.user, m.fs); } catch (x) { /* hors connexion : le rôle ci-dessus suffit */ }
  }
  // Écran entier : renvoie une promesse tenue quand l'écran est fermé
  function pleinEcran(construire) {
    const h = U.h;
    return new Promise(resolve => {
      const corps = h('div.carte', { style: 'max-width:480px;width:100%;margin:auto;text-align:center' });
      const voile = h('div', { id: 'choix-service', role: 'alertdialog', 'aria-modal': 'true', style: 'position:fixed;inset:0;z-index:99998;background:var(--fond,#fff);display:flex;padding:16px;overflow:auto' }, corps);
      const finir = v => { window.removeEventListener('hashchange', quitter); voile.remove(); racine.inert = false; resolve(v); };
      const quitter = () => finir(false);
      window.addEventListener('hashchange', quitter);
      racine.inert = true; document.body.appendChild(voile);
      construire(corps, finir);
    });
  }
  // Liste des services ; un service à plusieurs divisions demande ensuite la division
  function listeServices(corps, finir) {
    const h = U.h, u = session.user, groupes = new Map();
    (u.Divisions || []).forEach(d => { const g = d.Groupe || d.Nom; if (!groupes.has(g)) groupes.set(g, []); groupes.get(g).push(d); });
    const bouton = (texte, clic) => h('button.btn.sec.bloc', { type: 'button', style: 'margin-top:8px', onclick: clic }, texte);
    const choisir = async d => { corps.querySelectorAll('button').forEach(b => { b.disabled = true; }); await passer(d); finir(true); };
    corps.replaceChildren(h('h2', 'Dans quel service travaillez-vous ?'),
      ...[...groupes].map(([g, l]) => bouton(g, () => {
        if (l.length === 1) return choisir(l[0]);
        corps.replaceChildren(h('h2', g + ' : quelle division ?'), ...l.map(d => bouton(d.Nom, () => choisir(d))), bouton('Retour', () => listeServices(corps, finir)));
      })), bouton('Annuler', () => finir(false)));
  }
  // Avant d'ouvrir une fiche : le médecin confirme le service où il notifie
  let confirmation = null;
  function confirmerService() {
    const u = session.user;
    if (!u.Mobile || (u.Divisions || []).length < 2 || choixRecent()) return Promise.resolve(true);
    if (confirmation) return confirmation;
    confirmation = pleinEcran((corps, finir) => {
      const h = U.h, ici = u.Divisions.find(d => d.ID === u.ServiceId);
      corps.replaceChildren(h('p', 'Vous notifiez pour'), h('h1', ici && ici.Groupe ? 'la division ' + ici.Nom : 'le service ' + (ici ? ici.Nom : u.ServiceNom || '')),
        ici && ici.Groupe ? h('p', 'Service ' + ici.Groupe) : '',
        h('button.btn.bloc', { type: 'button', style: 'margin-top:16px', onclick: () => { noterChoix(); finir(true); } }, 'Oui, j’y suis'),
        h('button.btn.sec.bloc', { type: 'button', style: 'margin-top:8px', onclick: () => listeServices(corps, ok => finir(ok ? 'change' : false)) }, 'Non, je suis ailleurs'));
    }).then(v => { confirmation = null; return v; });
    return confirmation;
  }

  function choixDivision() {
    const l = session.user.Divisions || [];
    if (l.length < 2) return null;
    const h = U.h, ici = l.find(x => x.ID === session.user.ServiceId);
    return h('div.alerte', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' },
      h('b', 'Vous travaillez dans : ' + (ici ? (ici.Groupe ? ici.Groupe + ' › ' : '') + ici.Nom : session.user.ServiceNom || '')),
      h('button.btn.petit', { type: 'button', onclick: async () => { if (await pleinEcran(listeServices)) { location.hash = '#/accueil'; location.reload(); } } }, 'Changer'));
  }

  // ---------------------------------------------------------------- Demandes de compte à valider (administrateur, point focal)
  async function alerteDemandes() {
    if (!session || ['ADMIN', 'FOCAL'].indexOf(session.user.Role) === -1 || (coord() && !dep() && !zs())) return;
    let users; try { users = (await U.appel('listUsers', {})).users; } catch (e) { return; }
    // Zone sanitaire : toute la liste d’attente (agents compris), pas seulement les comptes qu’elle gère un par un
    let tous = [];
    if (zs() && location.hash !== '#/equipe') try { tous = (await U.appel('attenteZone', {})).personnes.filter(p => !p.remplacement); } catch (e) { /* hors connexion */ }
    const contenu = document.getElementById('contenu'); if (!contenu) return;
    const ancien = document.getElementById('demandes'); if (ancien) ancien.remove();
    const attente = users.filter(u => u.Actif === 'Attente'); if (!attente.length && !tous.length) return;
    const agir = async (action, donnees) => { try { await U.appel(action, donnees); route(); } catch (e) { U.toast(e.message, true); } };
    contenu.prepend(h('div.alerte', { id: 'demandes', role: 'alert' }, h('b', (tous.length || attente.length) + ' demande(s) de création de compte à valider'),
      tous.length ? h('div.barre', { style: 'margin-top:8px' }, h('button.btn.petit', { onclick: () => Admin.validerTout(tous, route) }, 'Valider tout (' + tous.length + ')'), h('a.btn.sec.petit', { href: '#/equipe' }, 'Voir la liste')) : null,
      attente.map(u => h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px' },
        U.personne((u.Prenom + ' ' + u.Nom).trim(), u.Photo), h('span', u.Telephone + ' · ' + (u.ServiceNom || 'sans service') + (u.FSNom ? ' · ' + u.FSNom : '')),
        h('button.btn.petit', { onclick: () => agir('setUserActif', { id: u.ID, actif: true }) }, 'Accepter'),
        h('button.btn.danger.petit', { onclick: async () => { if (await U.confirmer('Refuser et supprimer la demande de ' + u.Prenom + ' ' + u.Nom + ' ?', 'Refuser', true)) agir('deleteUser', { id: u.ID }); } }, 'Refuser')))));
  }
  setInterval(() => { if (!document.hidden) alerteDemandes(); }, 60000);

  // ---------------------------------------------------------------- Routeur
  // Données plus récentes reçues : la page se redessine, sauf si une saisie est en cours
  let saisie = false, tMaj;
  ['input', 'change'].forEach(t => document.addEventListener(t, () => { saisie = true; }, true));
  window.addEventListener('donnees-maj', () => { clearTimeout(tMaj); tMaj = setTimeout(() => { if (session && !saisie && !document.querySelector('.voile, .voile-papier') && !/^#\/?(rapport|agregat|investigation)/.test(location.hash)) route(true); }, 300); });
  // Gabarit gris animé affiché à la place du blanc pendant qu'une page se prépare
  function squelette() {
    const bloc = (cl, st) => h('div.sq' + (cl ? '.' + cl : ''), st ? { style: st } : null);
    return h('div.squelette', { 'aria-busy': 'true', 'aria-label': 'Chargement' }, bloc('titre'), bloc('ligne', 'width:55%'),
      h('div.carte', bloc('ligne'), bloc('ligne', 'width:92%'), bloc('ligne', 'width:80%'), bloc('ligne', 'width:88%')),
      h('div.carte', bloc('ligne'), bloc('ligne', 'width:70%'), bloc('ligne', 'width:85%')));
  }
  let numRoute = 0;
  // doux = redessin silencieux (données plus récentes) : la page reste affichée jusqu'à ce que la nouvelle soit prête
  const dep = () => session.user.Role === 'FOCAL' && session.user.Portee === 'DEPARTEMENT';
  const coord = () => session.user.Role === 'FOCAL' && ['DEPARTEMENT', 'ZONE', 'COMMUNE'].indexOf(session.user.Portee) !== -1;
  const zs = () => coord() && session.user.Portee === 'ZONE';
  const libelle = () => !session.fs ? '' : dep() ? 'Département ' + session.fs.Departement : zs() ? 'Zone sanitaire ' + session.fs.ZoneSanitaire : 'Commune ' + session.fs.Commune;
  const navCoord = () => [['#/notifier', 'Notifier un cas'], ['#/agents', 'Comptes des agents']].concat(dep() ? [['#/fiches', 'Mes notifications']].concat(NAV_DEP) : [zs() ? 'Zone sanitaire' : 'Commune'].concat(zs() ? [['#/equipe', 'Mon équipe'], ['#/cibles', 'Cibles et alertes'], ['#/fs', 'Formations sanitaires'], ['#/fiches', 'Notifications'], ['#/liens', 'Formations sanitaires et liens'], ['#/epidemies', 'Statut épidémiologique'], ['#/audits', 'Audits de décès']] : [], [['#/synthese', 'Rapport hebdomadaire'], ['#/bord', 'Tableau de bord'], ['#/courbes', 'Courbes'], ['#/carte', 'Carte'], ['#/archives', 'Archives']],
    zs() ? [['#/investigations', 'Investigations'], ['#/agregat/flambees', 'Flambées'], ['#/labo', 'Laboratoire'], ['#/affichage', 'Photos à afficher']] : [], [['#/export', 'Exporter la base'], ['#/boucle', 'Affichage en boucle'], ['#/lien', 'Lien pour écran'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']], zs() ? [] : [['#/fiches', 'Mes notifications']]));
  // Département : avis à l'écran pour chaque investigation enregistrée par une zone (vérifié chaque minute)
  async function alerteInvestigations() {
    if (!session || !coord() || !dep()) return;
    const cle = 'notif_inv_vues:' + session.user.ID;
    let l, vues = [];
    try { l = (await U.appel('listInvestigations', {})).investigations; } catch (e) { return; }
    try { vues = JSON.parse(localStorage.getItem(cle)) || []; } catch (e) { /* première fois */ }
    const contenu = document.getElementById('contenu'); if (!contenu) return;
    const ancien = document.getElementById('avis-inv'); if (ancien) ancien.remove();
    const neuves = l.filter(i => vues.indexOf(i.ID) === -1); if (!neuves.length) return;
    const h = U.h, marquer = () => { try { localStorage.setItem(cle, JSON.stringify(l.map(i => i.ID))); } catch (e) { /* ignoré */ } document.getElementById('avis-inv').remove(); };
    contenu.prepend(h('div.alerte', { id: 'avis-inv', role: 'alert' }, h('b', neuves.length + ' nouvelle(s) investigation(s)'),
      neuves.slice(0, 5).map(i => h('p', (i.ZoneSanitaire ? 'La zone sanitaire ' + i.ZoneSanitaire + ' a enregistré : ' : 'Investigation enregistrée : ') + i.Titre)),
      h('a.btn.petit', { href: '#/investigations' }, 'Voir les rapports'), ' ', h('button.btn.sec.petit', { type: 'button', onclick: marquer }, 'Marquer comme vu')));
  }
  setInterval(() => { if (!document.hidden) alerteInvestigations(); }, 60000);
  const NAV_DEP = ['Département', ['#/liens', 'Zones sanitaires et liens'], ['#/cibles', 'Populations cibles'], ['#/synthese', 'Rapport hebdomadaire'], ['#/bord', 'Tableau de bord'], ['#/courbes', 'Courbes'], ['#/carte', 'Carte'], ['#/archives', 'Archives'], ['#/investigations', 'Investigations'], ['#/audits', 'Audits de décès'], ['#/export', 'Exporter la base'], ['#/boucle', 'Affichage en boucle'], ['#/lien', 'Lien pour écran'], ['#/guide', 'Guide utilisateur'], ['#/compte', 'Mon compte']];
  function copierAccesZone(c) {
    const lien = location.href.split('#')[0];
    const message = 'Zone sanitaire ' + c.zone + ' (' + c.departement + ')' + (lien ? '\nLien : ' + lien : '') + '\nIdentifiant : ' + c.identifiant + (c.motDePasse ? '\nMot de passe provisoire : ' + c.motDePasse : '');
    navigator.clipboard.writeText(message).then(() => U.toast('Accès copié.'), () => U.modale('Accès de la zone', U.h('textarea', { readonly: true, rows: 6, style: 'width:100%' }, message), f => [U.h('button.btn', { onclick: f }, 'Fermer')]));
  }
  window.copierAccesZone = copierAccesZone;
  async function mesLiens(zone) {
    const h = U.h, r = await U.appel('mesLiens', {});
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Liens d’inscription'), h('p', r.titre))), h('div.carte', r.liens.map(x => {
      const url = location.href.split('#')[0] + '#/inscription/' + x.lien;
      return h('p', h('b', x.nom), ' ', x.lien ? h('button.btn.sec.petit', { type: 'button', onclick: () => navigator.clipboard.writeText(url).then(() => U.toast('Lien copié.'), () => U.toast(url)) }, 'Copier le lien') : h('span.muet', 'Ajoutez d’abord une formation sanitaire'));
    })));
    (r.spsmeh || []).forEach(c => {
      const lien = c.motDePasse ? location.href.split('#')[0] : '';
      const message = 'SPSMEH ' + c.departement + (lien ? '\nLien : ' + lien + '\nIdentifiant : ' + c.identifiant + '\nMot de passe provisoire : ' + c.motDePasse : '\nIdentifiant : ' + c.identifiant + '\nMot de passe modifié par le SPSMEH');
      zone.append(h('div.carte', h('h2', 'Compte SPSMEH — ' + c.departement), h('textarea', { readonly: true, rows: 5, style: 'width:100%' }, message),
        h('button.btn.petit', { type: 'button', onclick: () => navigator.clipboard.writeText(message).then(() => U.toast('Message copié.'), () => U.toast('Copiez le texte à la main.', true)) }, 'Copier le message'), ' ',
        dep() ? h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { await U.appel('spsmehReinit', {}); mesLiens(zone); } catch (e) { U.toast(e.message, true); } } }, 'Nouveau mot de passe') : ''));
    });
    if (r.comptesZones) zone.append(h('div.carte', h('h2', 'Comptes des zones sanitaires'), h('p.note', 'Créés automatiquement. Transmettez à chaque zone son accès.'),
      h('div.defil', h('table.liste', h('tbody', r.comptesZones.map(c => h('tr', h('td', h('b', c.zone)), h('td.petit', c.identifiant), h('td.droite',
        h('button.btn.petit', { type: 'button', onclick: () => copierAccesZone(c) }, 'Copier l’accès'), ' ',
        h('button.btn.sec.petit', { type: 'button', onclick: async () => { try { await U.appel('zoneReinit', { zone: c.zone }); U.toast('Nouveau mot de passe créé.'); mesLiens(zone); } catch (e) { U.toast(e.message, true); } } }, 'Nouveau mot de passe'))))))))); 
    if (dep() || zs()) await gererStructures(zone);
  }
  // Sous les liens : le département ajoute ses zones, la zone ajoute et désactive ses formations sanitaires
  async function gererStructures(zone) {
    const h = U.h, refaire = () => mesLiens(zone);
    const envoyer = async (action, donnees, message) => { try { await U.appel(action, donnees); U.toast(message); refaire(); } catch (e) { U.toast(e.message, true); } };
    const champ = (lib, el) => h('div.champ', h('label', lib), el);
    if (dep()) {   // le département ajoute une zone manquante et renseigne les sigles
      const zones = (await U.appel('zonesDep', {})).zones;
      const saisie = (v, lib) => h('input', { type: 'text', value: v, maxlength: 40, autocapitalize: 'none', autocomplete: 'off', 'aria-label': lib, style: 'width:100%;max-width:320px' });
      const nouvelle = saisie('', 'Nom de la zone sanitaire');
      zone.append(h('div.carte', h('h2', 'Zones sanitaires et sigles'),
        zones.map(z => { const s = saisie(z.sigle, 'Sigle de ' + z.zone); return h('div.barre', h('b', z.zone), s, h('button.btn.sec.petit', { type: 'button', onclick: () => envoyer('sigleDep', { zoneSanitaire: z.zone, sigle: s.value }, 'Sigle enregistré.') }, 'Enregistrer le sigle')); }),
        h('h3', 'Ajouter une zone sanitaire'), h('div.barre', nouvelle, h('button.btn.petit', { type: 'button', onclick: () => envoyer('saveZoneDep', { zoneSanitaire: nouvelle.value }, 'Zone sanitaire ajoutée.') }, 'Ajouter'))));
      return;
    }
    const fs = (await U.appel('listFS', {})).fs;   // un seul formulaire, avec type et secteur
    zone.append(h('div.carte', h('h2', 'Formations sanitaires'), h('p', fs.length + ' formation(s) sanitaire(s). Précisez pour chacune le type et le secteur.'),
      h('a.btn', { href: '#/fs' }, 'Ajouter ou modifier une formation sanitaire')));
  }
  async function lienEcran(zone) {
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('h1', 'Lien pour écran')));
    try {
      const url = location.href.split('#')[0] + '#/ecran/' + (await U.appel('lienEcran', {})).token;
      const champ = h('input', { type: 'text', readonly: true, value: url, style: 'width:100%', onclick: e => e.target.select() });
      zone.append(h('div.carte', h('p', 'Ouvrez ce lien sur l’appareil branché à l’écran : vos données défilent sans connexion à votre compte.'), champ,
        h('button.btn', { type: 'button', style: 'margin-top:8px', onclick: () => navigator.clipboard.writeText(url).then(() => U.toast('Lien copié.'), () => champ.select()) }, 'Copier le lien'),
        h('p.petit.muet', 'Toute personne qui a ce lien voit ces chiffres. Changer votre mot de passe l’annule.')));
      await Ecran.choix(zone);
    } catch (e) { zone.append(h('div.alerte.rouge', e.message)); }
  }

  // Chaque compte n'a que le guide de son niveau
  function guide(zone) {
    const h = U.h, url = 'assets/guides/Guide_complet.pdf';
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('h1', 'Guide utilisateur')), h('div.carte', h('p', 'Guide unique pour tous les acteurs : lisez-le, imprimez-le ou gardez-le sur votre appareil.'),
      h('a.btn', { href: url, target: '_blank', rel: 'noopener' }, 'Ouvrir et imprimer'), ' ', h('a.btn.sec', { href: url, download: 'Guide_utilisateur.pdf' }, 'Télécharger (PDF)')));
  }

  async function route(doux) {
    if (!session) return;
    if (session.user.Role === 'ECRAN') return Ecran.demarrer();
    if (!session.decoupage) { session.decoupage = true; U.appel('getDecoupage', {}).then(r => { Object.assign(DECOUPAGE, r.communes); try { localStorage.setItem('notif_sigles', JSON.stringify(r.sigles || {})); localStorage.setItem('notif_fs', JSON.stringify(r.fsPubliques || [])); } catch (e) { /* stockage indisponible */ } }).catch(() => { /* valeurs de départ */ }); } // sans bloquer l'affichage
    saisie = false;
    window.onbeforeunload = null;
    const contenu = document.getElementById('contenu'); if (!contenu) return;
    const p = (location.hash || '').replace(/^#\/?/, '').split('/');
    const defaut = estAdmin() ? 'suivi' : 'accueil';
    let page = p[0] || defaut;
    if (labo()) { if (['labo', 'compte', 'fiche', 'guide', 'spotrep'].indexOf(page) === -1 || (page === 'fiche' && p[1] === 'new')) page = 'labo'; }
    else if (collecteur() && ['notifier', 'fiche', 'fiches', 'compte', 'labo', 'guide'].indexOf(page) === -1) page = 'notifier';
    if (session.user.Role === 'AGENT' && (page === 'boucle' || page === 'lien')) page = 'accueil';
    document.querySelectorAll('.lateral nav a').forEach(a => { const ok = a.dataset.r === '#/' + page || (page === 'fiche' && a.dataset.r === '#/fiches') || (page === 'notifier' && a.dataset.r === '#/notifier') || (page === 'agregat' && a.dataset.r === '#/notifier') || (page === 'investigation' && a.dataset.r === '#/investigations'); if (ok) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const actif = document.querySelector('.lateral nav a[aria-current="page"]'), corps = actif && actif.closest('.lat-corps');
    if (corps) { corps.classList.remove('ferme'); corps.previousElementSibling.setAttribute('aria-expanded', 'true'); }
    const moi = ++numRoute;
    if (!doux) { contenu.innerHTML = ''; contenu.appendChild(squelette()); window.scrollTo(0, 0); }
    document.body.classList.remove('lat-ouvert');
    if (!doux) setTimeout(() => {
      const attente = moi === numRoute && contenu.querySelector(':scope > .squelette');
      if (attente) attente.prepend(h('div.alerte', { role: 'status' }, 'La connexion est lente, les données arrivent… ', h('button.btn.sec.petit', { type: 'button', onclick: () => route() }, 'Réessayer')));
    }, 4000);
    // Le gabarit de chargement reste affiché jusqu'à ce que la page ait de quoi s'afficher (plus d'écran blanc) ;
    // une navigation plus récente annule l'affichage d'une page plus ancienne
    const zone = h('div'); let affichee = false, redirige = false;
    const montrer = () => { if (affichee || moi !== numRoute) return; affichee = true; contenu.innerHTML = ''; contenu.appendChild(zone); };
    const pret = () => { if (doux) return; const mo = new MutationObserver(() => { if (zone.firstChild) { mo.disconnect(); montrer(); } }); mo.observe(zone, { childList: true }); };
    try {
      const admin = estAdmin();
      if (page === 'export' && (session.user.Role === 'FOCAL' || session.user.Role === 'ADMIN' || session.user.Role === 'SPSMEH')) { montrer(); await Exporter.page(zone); return; }
      if (page === 'guide') { montrer(); guide(zone); return; }
      if (page === 'analyse' && !labo() && !collecteur()) { montrer(); Analyse.ecran(zone); return; }
      if (page === 'audits' && !collecteur()) { montrer(); await Audit.page(zone); return; }
      if (page === 'transmissions') { montrer(); await Spot.registre(zone); return; }
      if (page === 'spotrep' && !(session.user.Role === 'SPSMEH')) { montrer(); await Spot.page(zone, p[1]); return; }
      if (session.user.Role === 'SPSMEH') { montrer(); await Spsmeh.page(zone, page); return; }
      if (page === 'boucle') return Ecran.demarrer();
      if (page === 'lien') { pret(); await lienEcran(zone); }
      else if (page === 'tranches' && droitTranches()) { pret(); await ecranTranches(zone); }
      else if (coord() && !['bord', 'archives', 'courbes', 'carte', 'compte', 'synthese', 'consolide', 'liens'].concat(['notifier', 'fiches', 'fiche', 'agents'], dep() ? ['investigations', 'cibles'] : zs() ? ['equipe', 'fs', 'cibles', 'investigations', 'investigation', 'agregat', 'epidemies', 'labo', 'affichage'] : []).includes(page)) location.hash = '#/synthese';
      else if (coord() && page === 'liens') { pret(); await mesLiens(zone); }
      else if (zs() && page === 'equipe') { pret(); await Admin.equipeZone(zone); }
      else if (zs() && page === 'fs') { pret(); await Admin.formationsSanitaires(zone); }
      else if ((zs() || dep()) && page === 'cibles') { pret(); await Cibles.page(zone); }
    else if (zs() && page === 'epidemies') { pret(); await Bord.epidemies(zone); }
      else if (zs() && page === 'investigations') { pret(); await Investigation.liste(zone); }
      else if (zs() && page === 'investigation') { pret(); await Investigation.editeur(zone, p[1] || 'new'); }
      else if (zs() && page === 'agregat') { pret(); await agregatEcran(zone, ['agregat', 'flambees', p[2], p[3]]); }
      else if (coord() && page === 'synthese') { pret(); await Admin.synthese(zone); }
      else if (dep() && page === 'investigations') { pret(); await Investigation.consultation(zone); }
      else if (page === 'affichage' && session.user.Role === 'FOCAL' && session.user.Portee === 'ZONE') { pret(); await Ecran.reglages(zone); }
      else if (admin && page === 'supprimer') { pret(); await ecranSupprimer(zone); }
      else if (admin && ['liens', 'suivi', 'fs', 'zones', 'comptes', 'synthese', 'affichage'].indexOf(page) !== -1) {
        pret();
        if (page === 'suivi') await Admin.suivi(zone, (fsId, a, s) => { location.hash = '#/rapport/' + a + '/' + s + '/' + fsId; });
        if (page === 'fs') await Admin.formationsSanitaires(zone);
        if (page === 'liens') await mesLiens(zone);
        else if (page === 'zones') await Admin.zonesSanitaires(zone);
        if (page === 'comptes') await Admin.comptes(zone);
        if (page === 'synthese') await Admin.synthese(zone);
        if (page === 'affichage') await Ecran.reglages(zone);
      }
      else if (page === 'accueil' && !admin) { pret(); await accueil(zone); window.Antirabique.rappel(zone); if (zs()) Cibles.bandeau(zone); }
      else if (page === 'notifier' && !admin) { pret(); await choixFiche(zone); }
      else if (page === 'synthese' && !admin && !labo()) { pret(); await Admin.synthese(zone); }
      else if (page === 'bord') { pret(); await Bord.tableauBord(zone); }
      else if (page === 'archives') {
        pret(); await Bord.archives(zone);
        if (admin || dep()) { const bloc = h('div'); zone.append(bloc); await Investigation.consultation(bloc, true); }
      }
      else if (page === 'labo') { pret(); await Labo.page(zone); }
      else if (page === 'carte') { pret(); await Bord.carte(zone); }
      else if (page === 'courbes') { pret(); await Bord.courbes(zone); }
      else if (page === 'investigations' && admin) { pret(); await Investigation.consultation(zone); }
      else if (page === 'agents' && (coord() || (session.user.Role === 'ACTEUR' && session.user.Portee === 'RESP'))) { pret(); await Admin.agents(zone); }
      else if (page === 'equipe' && session.user.Role === 'FOCAL') { pret(); await Admin.equipe(zone); }
      else if (page === 'agregat' && !admin) { pret(); await agregatEcran(zone, p); }
      else if (page === 'antirabique' && !admin) { pret(); await window.Antirabique(zone); }
      else if (page === 'fiche') { pret(); await ficheEcran(zone, p[1], p[2], p[3], p[4]); }
      else if (page === 'fiches') { pret(); await listeFiches(zone); }
      else if (page === 'consolide') location.hash = '#/synthese';
      else if (page === 'rapport') { pret(); await rapportEcran(zone, p); }
      else if (page === 'compte') { pret(); compte(zone); }
      else { redirige = true; location.hash = '#/' + defaut; }
      if (!redirige) montrer();
      alerteDemandes(); alerteInvestigations(); alertePourCompte(); alerteGravite();
    } catch (e) { if (moi !== numRoute) return; affichee = true; contenu.innerHTML = ''; contenu.appendChild(h('div.alerte.rouge', e.message)); }
  }

  // ---------------------------------------------------------------- Accueil agent
  // Demandes à valider (remplacement du responsable, admissions) : fenêtre bloquante sur toutes les pages
  let verifEnCours = false;
  async function verifierDemandes() {
    if (verifEnCours || !session || session.user.Role === 'ECRAN' || !navigator.onLine || document.getElementById('blocage')) return;
    verifEnCours = true;
    let r; try { r = await U.appel('remplacement', {}); } catch (e) { return; } finally { verifEnCours = false; }
    if (!session || document.getElementById('blocage')) return;
    const h = U.h, d = r.demande, u = (r.admissions || [])[0];
    if (!d && !u) return;
    const fermer = () => { voile.remove(); racine.inert = false; };
    const repondre = async (oui, bouton) => {
      bouton.parentNode.querySelectorAll('button').forEach(b => { b.disabled = true; });
      try {
        const x = d ? await U.appel('repondreRemplacement', { id: d.id, accepter: oui }) : await U.appel('setUserActif', { id: u.id, actif: oui });
        fermer();
        if (d && oui) { const m = await U.appel('me', {}); U.Session.set(session.token, m.user, m.fs); location.hash = '#/accueil'; location.reload(); return; }
        U.toast(oui ? 'Compte accepté.' : 'Demande refusée.');
        if (oui && x.mdp && !x.envoye) U.modale('Accès à transmettre', h('p', 'L’e-mail n’est pas parti. Identifiant : ' + x.identifiant + ' ; mot de passe provisoire : ' + x.mdp), f => [h('button.btn', { onclick: f }, 'Fermer')]);
        else verifierDemandes();
      } catch (e) { fermer(); U.toast(e.message, true); }
    };
    const texte = d
      ? [h('h2', 'Demande de changement de responsable'), h('p', h('b', d.nom + ' (' + d.tel + ')'), ' demande à vous admettre comme agent et non plus comme responsable. Si vous acceptez, cette personne devient le responsable du centre.')]
      : [h('h2', 'Demande d’admission' + (r.admissions.length > 1 ? ' (1 sur ' + r.admissions.length + ')' : '')), h('p', h('b', u.nom), ' (' + u.tel + ')'), h('p', u.fonction + (u.lieu ? ' · ' + u.lieu : '')), h('p.muet', u.qualification)];
    const voile = h('div', { id: 'blocage', role: 'alertdialog', 'aria-modal': 'true', style: 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto' },
      h('div.carte', { style: 'max-width:440px;width:100%;margin:auto' }, ...texte,
        h('div.barre', h('button.btn', { type: 'button', onclick: e => repondre(true, e.currentTarget) }, 'Accepter'), h('button.btn.sec', { type: 'button', onclick: e => repondre(false, e.currentTarget) }, 'Refuser'),
          !d && zs() ? h('button.btn.sec', { type: 'button', onclick: async () => {
            let l; try { l = (await U.appel('attenteZone', {})).personnes; } catch (e) { U.toast(e.message, true); return; }
            fermer(); await Admin.validerTout(l, route);
          } }, 'Valider toute la liste') : null)));
    racine.inert = true;
    document.body.appendChild(voile);
  }
  setInterval(() => { if (!document.hidden) verifierDemandes(); }, 30000);
  window.addEventListener('hashchange', () => verifierDemandes());
  setTimeout(verifierDemandes, 2500);

  async function accueil(zone) {
    const cur = U.semaineRapport(), b = U.bornes(cur.annee, cur.semaine), prec = cur.semaine !== U.semaineEpi(U.today()).semaine;
    let lf, lr;
    // Les boutons principaux s'affichent tout de suite ; les chiffres arrivent ensuite
    zone.append(h('div.actions-rapides', h('a.action', { href: '#/notifier' }, h('b', 'Notifier un cas'), h('span', 'Ouvrir la fiche correspondant à la maladie ou au décès')), h('a.action', { href: '#/rapport' }, h('b', session.user.Role === 'ACTEUR' ? 'Rapport du service' : 'Rapport hebdomadaire'), h('span', 'Consulter, valider et imprimer le rapport de la semaine'))),
      h('p.muet', { role: 'status' }, 'Chargement des données de la semaine…'));
    try { [lf, lr] = await Promise.all([U.appel('listFiches', { annee: cur.annee, semaine: cur.semaine }), U.appel('listReports', { annee: cur.annee })]); }
    catch (e) {
      if (!e.reseau) throw e;
      const att = await Offline.carteAttente(t => (FS.SCHEMAS[t] || {}).court || t);

      zone.lastChild.textContent = 'Les données ne sont pas disponibles pour le moment. Vous pouvez tout de même notifier un cas.';
      zone.append(att || '');
      return;
    }
    const recus = {}; lr.rapports.forEach(r => { recus[r.Annee + '-' + r.Semaine] = r; });
    const attenteAccueil = await Offline.carteAttente(t => (FS.SCHEMAS[t] || {}).court || t);
    const courant = recus[cur.annee + '-' + cur.semaine], courantValide = courant && courant.Statut === 'Validé';
    zone.innerHTML = '';
    zone.append(avisPourCompte(lf.fiches) || '',
      h('div.semaine' + (courantValide ? '.ok' : ''), h('div.num', 'S' + cur.semaine, h('small', String(cur.annee))), h('div', h('div', U.dateLongue(b.debut) + ' → ' + U.dateLongue(b.fin)), h('div.muet.petit', prec ? 'Semaine précédente : rapport à transmettre ce lundi' : 'Semaine épidémiologique en cours')),
        h('div.etat', courantValide ? h('span.badge.vert', 'Rapport validé') : courant ? h('span.badge.ocre', 'Rapport en brouillon') : h('span.badge.ocre', session.user.AvecDivisions ? 'En attente des divisions' : 'Rapport à transmettre'), h('span.badge' + (lf.total ? '.bleu' : ''), lf.total + ' cas notifié(s) ' + (prec ? 'en S' + cur.semaine : 'cette semaine')))),
      h('div.actions-rapides', h('a.action', { href: '#/notifier' }, h('b', 'Notifier un cas'), h('span', 'Ouvrir la fiche correspondant à la maladie ou au décès')), h('a.action', { href: '#/rapport' }, h('b', session.user.Role === 'ACTEUR' ? 'Rapport du service' : 'Rapport hebdomadaire'), h('span', session.user.AvecDivisions ? 'Consulter et imprimer la compilation de vos divisions' : 'Consulter, valider et imprimer le rapport de la semaine'))),
      session.user.AvecDivisions ? h('button.btn.sec', { type: 'button', onclick: () => Tranches() }, 'Tranches d’âge des divisions') : '',
      h('div.carte', h('h2', 'Rapports des dernières semaines'), h('div.defil', h('table.liste', h('tbody', [0, 1, 2, 3].reduce((a, i) => { a.push(a.length ? U.semainePrec(a[a.length - 1].annee, a[a.length - 1].semaine) : cur); return a; }, []).map(w => {
        const r = recus[w.annee + '-' + w.semaine], bb = U.bornes(w.annee, w.semaine);
        return h('tr', h('td', h('b', 'S' + w.semaine)), h('td.muet', U.dateCourte(bb.debut) + ' → ' + U.dateCourte(bb.fin)), h('td', r ? (r.Statut !== 'Validé' && session.user.AvecDivisions ? h('span.badge.ocre', 'En attente des divisions') : r.Statut === 'Validé' ? h('span.badge.vert', r.RienASignaler === 'Oui' ? 'Rien à signaler' : 'Validé le ' + Rapport.dateHeure(r.DateValidation)) : h('span.badge.ocre', 'Brouillon')) : (w.semaine === cur.semaine ? h('span.badge.ocre', 'En cours') : h('span.badge.rouge', 'Manquant'))), h('td.droite', h('a.btn.sec.petit', { href: '#/rapport/' + w.annee + '/' + w.semaine }, 'Ouvrir')));
      }))))),
      attenteAccueil || '',
      h('div.carte', h('div.carte-tete', h('h2', 'Cas notifiés cette semaine'), h('a.btn.sec.petit', { href: '#/fiches' }, 'Toutes mes notifications')), tableauFiches(lf.fiches, false)));
  }

  // ---------------------------------------------------------------- Choix de la fiche
  async function choixFiche(zone) {
    zone.append(h('div.titre-page', h('div', h('h1', 'Notifier un cas'), h('p', 'Choisissez la fiche qui correspond au cas. La semaine épidémiologique est calculée à partir de la date de notification.'))),
      h('div.actions-rapides', FS.types().map(s => h('a.action', { href: '#/fiche/new/' + s.id }, h('b', s.court), h('span', s.aide), h('span.petit.muet', { style: 'display:block;margin-top:6px' }, 'Fiche ' + s.code)))),
      h('div.titre-page', { style: 'margin-top:26px' }, h('div', h('h2', 'Données agrégées'), h('p', 'Pour le paludisme et les maladies notifiées en effectifs (asthme, HTA…), remplissez le tableau de la semaine puis validez : les chiffres entrent alors dans le rapport hebdomadaire.'))),
      h('div.actions-rapides', h('a.action', { href: '#/agregat/palu' }, h('b', 'Paludisme'), h('span', 'Cas suspects, confirmés et décès par groupe d’âge, femmes enceintes')),
        h('a.action', { href: '#/agregat/autres' }, h('b', 'Autres maladies agrégées'), h('span', 'Asthme, HTA et near miss'))));
    if (collecteur() || coord() || session.user.AvecDivisions) while (zone.children.length > 2) zone.lastChild.remove(); // pas de données agrégées
    const att = await Offline.carteAttente(t => (FS.SCHEMAS[t] || {}).court || t);   // fiches saisies hors connexion, pas encore envoyées
    if (att) zone.append(att);
  }

  async function agregatEcran(zone, p) {
    const type = p[1] === 'flambees' ? 'flambees' : p[1] === 'autres' ? 'autres' : 'palu', cur = U.semaineRapport();
    const annee = +p[2] || cur.annee, semaine = +p[3] || cur.semaine;
    zone.append(h('div.titre-page', h('div', h('h1', type === 'palu' ? 'Paludisme — données agrégées' : type === 'flambees' ? 'Flambées — niveau zone sanitaire' : 'Autres maladies — données agrégées'), h('p', 'Même canevas que le rapport hebdomadaire.')), h('a.btn.sec', { href: '#/notifier' }, 'Retour')));
    const z = h('div'); zone.appendChild(z);
    if (type === 'flambees') {
      let liste; try { liste = (await U.appel('listFS', { zone: true })).fs; } catch (e) { z.appendChild(h('div.alerte.rouge', e.message)); return; }
      const corps = h('div');
      const voir = fsId => { corps.innerHTML = ''; if (fsId) Rapport.agregat(corps, { annee, semaine, type, fsId, onSemaine: w => { location.hash = '#/agregat/flambees/' + w.annee + '/' + w.semaine; } }); };
      z.append(h('select', { 'aria-label': 'Formation sanitaire', onchange: e => voir(e.target.value) }, h('option', { value: '' }, 'Choisissez la formation sanitaire concernée'), liste.map(x => h('option', { value: x.ID }, x.Nom))), corps);
      return;
    }
    await Rapport.agregat(z, { annee, semaine, type, onSemaine: w => { location.hash = '#/agregat/' + type + '/' + w.annee + '/' + w.semaine; } });
  }

  // ---------------------------------------------------------------- Laboratoire : l'essentiel du cas et la partie à remplir
  async function ficheLabo(zone, id) {
    const r = await U.appel('labListe', {}), f = r.fiches.find(x => x.id === id);
    if (!f) { zone.append(h('div.alerte.rouge', 'Fiche introuvable.'), h('a.btn.sec', { href: '#/labo' }, 'Retour')); return; }
    const age = f.age === '' || f.age === undefined ? '—' : Number(f.age) < 1 ? Math.round(Number(f.age) * 12) + ' mois' : Math.floor(Number(f.age)) + ' ans';
    const info = (lib, v) => h('div', h('div.petit.muet', lib), h('b', v || '—'));
    zone.append(h('div.titre-page', h('div', h('h1', f.maladie || 'Fièvre hémorragique virale'), h('p', 'Notifiée le ' + U.fmtDate(f.date))), h('a.btn.sec', { href: '#/labo' }, 'Retour')),
      h('div.carte', h('div.grille', { style: 'grid-template-columns:repeat(auto-fit,minmax(160px,1fr))' }, info('Nom et prénom', f.patient), info('Âge', age), info('Service notificateur', f.service))),
      Labo.partie(f, r, () => route()), '');
  }

  // Nouvelle fiche : envoyée tout de suite si le réseau répond, sinon gardée sur l'appareil puis envoyée automatiquement.
  // Un refus du serveur (champ invalide…) est affiché normalement : seule une absence de réseau ou une session expirée met en attente.
  // deces : notification de décès envoyée dans la même demande que la fiche du cas
  // Division dans laquelle le serveur classera le cas selon son âge (même règle que divisionSelonAge_ dans Code.gs)
  function divisionPrevue(d, id, liste) {
    const jours = (v, def) => { const m = String(v || '').match(/^(\d+) ([jma])$/); return m ? Math.round(m[1] * { j: 1, m: 30.4375, a: 365.25 }[m[2]]) : def; };
    const v = k => d[k] === '' || d[k] === undefined || d[k] === null ? null : Number(d[k]);
    const n = Date.parse(String(d.dateNaissance || '').slice(0, 10)), t = Date.parse(d.dateNotification || U.today());
    const ans = v('ageAns'), mois = v('ageMois'), j = v('ageJours') !== null ? v('ageJours') : v('ageDecesJours') !== null ? v('ageDecesJours') : v('ageDebutJours');
    const age = n && t >= n ? Math.floor((t - n) / 864e5) : ans >= 1 ? Math.round(ans * 365.25 + (mois || 0) * 30.4375) : mois >= 1 ? Math.round(mois * 30.4375 + (j || 0)) : j;
    const ici = (liste || []).find(x => x.ID === id);
    if (!ici || age === null) return null;
    const borne = x => x.AgeMin || x.AgeMax, dedans = x => age >= jours(x.AgeMin, 0) && age < jours(x.AgeMax, 1e9);
    const autre = liste.find(x => borne(x) && dedans(x)), libres = liste.filter(x => x.ID !== id && !borne(x) && !/labo/i.test(x.Nom));
    const hors = borne(ici) && !dedans(ici);
    const vers = autre || (hors && libres.length === 1 ? libres[0] : ici);
    return vers.ID !== id || hors ? { ici, vers } : null;
  }
  async function enregistrerFiche(schema, donnees, meta, info, itemLocal, cible, deces, decesExistant) {
    const envoi = { type: schema.id, data: donnees, meta, controleDoublon: true, deces: deces || undefined, decesExistant: decesExistant || undefined };
    const cid = info ? null : itemLocal ? itemLocal.cid : Offline.nouvelId(), saisieLe = itemLocal ? itemLocal.saisieLe : Offline.maintenant();
    if (info) { envoi.id = info.ID; envoi.base = info.base; }
    else Object.assign(envoi, { clientId: cid, saisieLe, confirme: itemLocal ? itemLocal.confirme : undefined, cible: cible ? { fsId: cible.fsId, serviceId: cible.serviceId } : undefined });
    if (!info && !itemLocal) {
      const p = divisionPrevue(donnees, cible ? cible.serviceId : session.user.ServiceId, cible ? cible.freres : session.user.Tranches);
      if (p && !await U.confirmer('Attention : l’âge de ce patient ne correspond pas à la tranche prévue. ' + (p.vers.ID === p.ici.ID
        ? 'Il est hors de la tranche de « ' + p.ici.Nom + ' » et aucune autre division ne correspond : le cas y restera. Annulez pour vérifier l’âge ou changer de division.'
        : 'Ce cas n’ira pas dans « ' + p.ici.Nom + ' » : il ira dans « ' + p.vers.Nom + ' ». Continuez pour l’envoyer, ou annulez pour vérifier l’âge ou changer de division.'), 'Continuer')) return { annule: true };
    }
    for (;;) {
      let r = null;
      if (info) r = await (envoi.deces ? U.envoyer : U.appel)('saveFiche', envoi);   // modification d'une fiche déjà envoyée : connexion requise
      else if (Offline.enLigne()) {
        try { r = await U.envoyer('saveFiche', envoi); }
        catch (e) { if (!e.reseau && !e.session) throw e; }
      }
      if (!r) break;
      if (r.conflit) { await U.confirmer(r.conflit.par + ' a déjà modifié ce cas le ' + r.conflit.le + '. Votre saisie n’a rien remplacé : rouvrez la fiche pour voir sa version.'); return { annule: true }; }
      if (!r.doublons) { if (itemLocal) await Offline.supprimer(cid); return r; }
      const est = await Controle.doublon(r.doublons, r.surDeces, r.peutEcarter);
      if (est === null) return { annule: true };
      if (!est) { if (r.surDeces) envoi.deces.confirme = true; else envoi.confirme = true; }
      else if (r.surDeces) { envoi.decesExistant = r.doublons[0].id; delete envoi.deces; }   // décès déjà notifié : seul le cas est enregistré
      else { if (itemLocal) await Offline.supprimer(cid); return { doublon: true }; }
    }
    await Offline.ajouter({ cid, userId: Offline.utilisateur(), div: itemLocal ? itemLocal.div : (session.user.Divisions || []).length ? session.user.ServiceId : '', type: schema.id, data: donnees, meta, saisieLe, cible, origine: itemLocal ? itemLocal.origine : cible || !session.fs ? undefined : { fsId: session.fs.ID, serviceId: session.user.ServiceId || '' }, deces: envoi.deces, decesExistant: envoi.decesExistant, confirme: envoi.confirme, cree: itemLocal ? itemLocal.cree : Date.now(), erreur: '' });
    return { attente: true };
  }

  // ---------------------------------------------------------------- Point focal et niveaux supérieurs : structure concernée
  const peutChoisirCible = () => session.user.Role === 'FOCAL' ? coord() || !session.user.Portee : session.user.Role === 'ACTEUR' && session.user.Portee === 'RESP' && (!session.user.ServiceId || !!session.user.AvecDivisions);
  async function choixCible(zone, type) {
    const schema = FS.SCHEMAS[type];
    zone.append(h('div.titre-page', h('div', h('h1', 'Pour quelle structure ?'), h('p', schema.court + ' : le cas sera compté dans le rapport de la formation sanitaire et du service choisis.')), h('a.btn.sec', { href: '#/notifier' }, 'Retour')));
    let liste; try { liste = (await U.appel('cibles', {})).fs; } catch (e) { zone.append(h('div.alerte.rouge', e.message)); return; }
    if (!liste.length) { zone.append(h('div.alerte.rouge', 'Aucune formation sanitaire active dans votre ressort.')); return; }
    const sel = (lib, el) => h('div.champ', h('label', lib), el);
    const options = (el, l) => el.replaceChildren(h('option', { value: '' }, '— Choisir —'), ...l.map(([v, t]) => h('option', { value: v }, t)));
    const zs_ = h('select', { 'aria-label': 'Zone sanitaire' }), centre = h('select', { 'aria-label': 'Formation sanitaire' }), service = h('select', { 'aria-label': 'Service ou unité' });
    const champZone = sel('Zone sanitaire concernée', zs_), champService = sel('Service ou unité concerné(e)', service);
    const choisie = () => liste.find(x => x.fs.ID === centre.value);
    const centres = () => { options(centre, liste.filter(x => x.fs.ZoneSanitaire === zs_.value).sort((a, b) => a.fs.Nom.localeCompare(b.fs.Nom)).map(x => [x.fs.ID, x.fs.Nom + ' (' + x.fs.Commune + ')'])); services(); };
    const services = () => { const c = choisie(); champService.hidden = !c || !c.services.length; options(service, c ? c.services.map(s => [s.ID, s.Libelle || s.Nom]) : []); };
    const zones = Array.from(new Set(liste.map(x => x.fs.ZoneSanitaire))).sort();
    options(zs_, zones.map(z => [z, z]));
    if (zones.length === 1) zs_.value = zones[0];
    zs_.onchange = centres; centre.onchange = services; centres();
    if (liste.length === 1) { centre.value = liste[0].fs.ID; services(); }
    zone.append(h('div.carte', h('div.grille', champZone, sel('Formation sanitaire concernée', centre), champService), h('button.btn', { onclick: () => {
      const c = choisie();
      if (!c) return U.toast('Choisissez la formation sanitaire.', true);
      if (c.services.length && !service.value) return U.toast('Choisissez le service ou l’unité concerné(e).', true);
      location.hash = '#/fiche/new/' + type + '/' + c.fs.ID + '/' + (service.value || '_');
    } }, 'Continuer')));
  }

  // ---------------------------------------------------------------- Fiche : saisie / modification
  async function ficheEcran(zone, a, b, fsChoisi, svChoisi) {
    const local = a === 'local', nouveau = a === 'new' || local;
    // Cas à résultats : le laboratoire voit toute la fiche ; simple envoi au national : identité seule
    if (labo()) { const f = (await U.appel('labListe', {})).fiches.find(x => x.id === a); if (!f || !f.pourLabo) return ficheLabo(zone, a); }
    if (a === 'new' && !estAdmin()) {
      const ok = await confirmerService();
      if (ok === 'change') { location.reload(); return; }   // l'adresse reste la même : la fiche s'ouvre dans le nouveau service
      if (!ok) { if (location.hash.indexOf('#/fiche/new/') === 0) location.hash = '#/accueil'; return; }
    }
    let schema, donnees = {}, info = null, fsCtx = session.fs, itemLocal = null;
    if (local) { itemLocal = await Offline.obtenir(b); if (!itemLocal) { location.hash = '#/fiches'; return; } donnees = itemLocal.data || {}; }   // fiche gardée sur l'appareil
    if (nouveau) { if (estAdmin()) { location.hash = '#/fiches'; return; } schema = FS.SCHEMAS[local ? itemLocal.type : b]; if (!schema) { location.hash = '#/notifier'; return; } }
    let cible = local ? itemLocal.cible || null : null;
    if (nouveau && !local && peutChoisirCible()) {
      if (!fsChoisi) return choixCible(zone, b);
      const c = (await U.appel('cibles', {})).fs.find(x => x.fs.ID === fsChoisi);
      if (!c) { location.hash = '#/fiche/new/' + b; return; }
      const s = c.services.find(x => x.ID === svChoisi);
      if (c.services.length && !s) { location.hash = '#/fiche/new/' + b; return; }
      cible = { fsId: c.fs.ID, serviceId: s ? s.ID : '', serviceNom: s ? s.Nom : '', fs: c.fs, freres: s && s.ParentId ? c.services.filter(x => x.ParentId === s.ParentId) : [] };
    }
    if (cible) fsCtx = cible.fs;
    if (nouveau) { /* fiche vide */ }
    else { const r = await U.appel('getFiche', { id: a }); info = r.fiche; info.base = (r.data.modif || {}).n || 0; donnees = r.data; schema = FS.SCHEMAS[info.Type];
      const lcr = (donnees.labo || {}).lcr || {}; if (lcr.aspect) { donnees.aspectLcr = lcr.aspect; donnees.aspectLcrAutre = lcr.aspectAutre || ''; } fsCtx = { Cachet: session.fs && session.fs.ID === info.FSId ? session.fs.Cachet : '', Type: info.FSType || (session.fs && session.fs.ID === info.FSId ? session.fs.Type : ''), Secteur: info.FSSecteur || (session.fs && session.fs.ID === info.FSId ? session.fs.Secteur : ''), ZoneSigle: session.fs && session.fs.ID === info.FSId ? session.fs.ZoneSigle : '', Nom: info.FSNom, Commune: info.Commune, ZoneSanitaire: info.ZoneSanitaire, Departement: info.Departement }; }
    const ctx = { user: session.user, fs: fsCtx, pfaCases: [] };
    if (schema.id === 'pfa_contact') { try { ctx.pfaCases = (await U.appel('listFiches', { type: 'pfa', fsId: info ? info.FSId : cible ? cible.fsId : undefined })).fiches.filter(f => f.Statut !== 'Exclu'); } catch (e) { ctx.pfaCases = []; } }   // hors connexion : liste des cas PFA indisponible
    const moteur = FormEngine.render(schema, donnees, ctx);
    const erreurs = h('div.erreurs-form', { hidden: true, role: 'alert' });
    const btn = h('button.btn', { onclick: async () => {
      const v = moteur.valider();
      if (v.manque.length) { erreurs.hidden = false; erreurs.innerHTML = ''; erreurs.append(h('b', v.manque.length + ' point(s) à compléter ou à corriger avant d’enregistrer :'), h('ul', v.manque.map(m => h('li', m.l)))); moteur.allerAuPremierEnDefaut(); return; }
      erreurs.hidden = true; btn.disabled = true; btn.textContent = 'Enregistrement…';
      const m = FS.meta(schema.id, v.donnees);
      const reprendre = () => { btn.disabled = false; btn.textContent = 'Enregistrer la fiche'; };
      try {
      // Cas décédé : la notification de décès est remplie avant l'enregistrement des deux fiches
      let deces = null;
      const dejaLie = donnees.ficheDecesId || (itemLocal && itemLocal.decesExistant);
      if (Controle.aNotifier(schema, m) && !dejaLie) {
        deces = await Controle.notifierDeces(schema, v.donnees, m, { user: session.user, fs: fsCtx, pfaCases: [] }, itemLocal && itemLocal.deces, !!info);
        if (!deces) return reprendre();
      }
      const r = await enregistrerFiche(schema, v.donnees, m, info, itemLocal, cible, deces, itemLocal && itemLocal.decesExistant);
      if (r.annule) return reprendre();
      if (r.doublon) U.toast('Doublon : la fiche n’a pas été enregistrée.');
      else if (r.attente) U.toast(deces ? 'Fiche du cas et notification de décès enregistrées.' : 'Fiche enregistrée.');
        else U.toast((r.deces ? 'Fiche du cas et notification de décès enregistrées' : 'Fiche enregistrée') + ' — semaine S' + r.semaine + '.');
        if (schema.id === 'deces_maternel' && !info && v.donnees.femmeReferee === 'Oui') U.toast('Fiche enregistrée. Pour joindre la fiche de référence (facultatif), ouvrez-la dans les notifications.');
        if (schema.id === 'fhv' && Number(v.donnees.nbContacts) > (v.donnees.contacts || []).length) U.toast('N’oubliez pas la liste des contacts : ouvrez la fiche, rubrique « Liste des contacts ».');
        window.onbeforeunload = null; location.hash = '#/fiches'; }
      catch (e) { U.toast(e.message, true); reprendre(); }
    } }, 'Enregistrer la fiche');
    // Partie laboratoire : saisie par le laboratoire, lecture pour les autres
    if (info && info.EnEpidemie) zone.appendChild(h('div.alerte.rouge', info.EnEpidemie + ' : maladie en épidémie dans la zone sanitaire.'));
    let partieLabo = null;
    if (info && (labo() || session.user.Role === 'FOCAL' && (!coord() || zs()))) {
      try {
        const r = await U.appel('labListe', {}), f = r.fiches.find(x => x.id === info.ID);
        if (f) partieLabo = h('div', labo() ? Labo.partie(f, r, () => route()) : null);
      } catch (e) { U.toast(e.message, true); }
    }
    const resumeLabo = FichePapier.resumeLabo(donnees);
    const blocResume = resumeLabo ? h('div.carte', h('h2', 'Résultats du laboratoire'), h('p', resumeLabo), donnees.labo.par ? h('p.petit.muet', 'Renseigné par ' + donnees.labo.par + (donnees.labo.le ? ' le ' + U.fmtDate(donnees.labo.le) : '')) : null) : null;
    const saisies = () => donnees.labo ? Object.assign({}, moteur.donnees(), donnees.labo.champs, { labo: donnees.labo }) : moteur.donnees();
    Object.keys((donnees.labo && donnees.labo.champs) || {}).forEach(k => { const c = moteur.el.querySelector('[data-k="' + k + '"]'); if (c) c.querySelectorAll('input,select,textarea').forEach(e => e.disabled = true); });
    window.onbeforeunload = null;
    const clos = !!info && info.Modifiable === false;
    if (clos) { moteur.el.querySelectorAll('input,select,textarea,button').forEach(e => e.disabled = true); btn.hidden = true; }
    if (labo()) { moteur.el.querySelectorAll('input,select,textarea,button').forEach(e => e.disabled = true); btn.hidden = true; }
    else if (schema.id === 'fhv' && FS.estHopital(fsCtx.Type)) ['testPalu', 'dateTestPalu', 'typeTestPalu', 'tdrPalu', 'gePalu', 'tdrDengue', 'dateTdrDengue', 'marqueTdr', 'marqueTdrAutre', 'ns1', 'igm', 'igg', 'dateEnvoi', 'heureEnvoi'].forEach((k, i) => {
      const c = moteur.el.querySelector('[data-k="' + k + '"]'); if (!c) return;
      c.querySelectorAll('input,select').forEach(e => e.disabled = true); c.querySelectorAll('.req').forEach(e => e.remove());
      if (!i) c.appendChild(h('p.note', 'Tests et envoi des échantillons : renseignés par le laboratoire.'));
    });
    zone.append(...[h('div.titre-page', h('div', h('h1', schema.titre), h('p', 'Fiche ' + schema.code + (info ? ' · ' + info.ID : ''))), h('div.barre', FichePapier.dispo(schema.id) ? h('button.btn.sec', { onclick: () => apercuPapier(schema, saisies(), ctx, info) }, 'Aperçu papier (stylo bleu)') : null, h('a.btn.sec', { href: labo() ? '#/labo' : nouveau ? '#/notifier' : '#/fiches' }, 'Retour'))),
      h('div.bandeau-fs', h('b', 'Formation sanitaire : '), (fsCtx.Nom || '') + ' — commune de ' + (fsCtx.Commune || '') + (fsCtx.ZoneSanitaire ? ', zone sanitaire ' + fsCtx.ZoneSanitaire : '') + (fsCtx.Departement ? ', ' + fsCtx.Departement : '') + (fsCtx.Type ? ' · ' + fsCtx.Type + (fsCtx.Secteur ? ', secteur ' + fsCtx.Secteur.toLowerCase() : '') : '')),
      local ? h('div.alerte', 'Fiche enregistrée sur cet appareil, pas encore envoyée. Vous pouvez la corriger ; elle partira automatiquement dès que le réseau sera disponible.' + (itemLocal.erreur ? ' Dernier refus du serveur : ' + itemLocal.erreur : '')) : null,
      info ? h('div.alerte', 'Notifiée le ' + U.fmtDate(info.DateNotification) + ' (semaine S' + info.Semaine + ') par ' + info.CreePar + '. Toute modification met à jour automatiquement le rapport hebdomadaire de cette semaine.') : null,
      cible ? h('div.alerte', 'Cas notifié pour : ' + cible.fs.Nom + (cible.serviceNom ? ', service ' + cible.serviceNom : '') + '. Il entrera dans leur rapport hebdomadaire.') : null,
      info && info.PourCompte ? h('div.alerte', 'Cas notifié par ' + info.PourCompte.par + ' (' + info.PourCompte.niveau + ') pour le compte de ' + info.FSNom + (info.ServiceNom ? ', service ' + info.ServiceNom : '') + '.') : null,
      info ? epidBloc(info) : null,
      clos && !labo() ? h('div.alerte', info.Proprietaire === false ? 'Consultation seule : seul ' + info.CreePar + ' peut modifier cette fiche.' : 'Fiche clôturée : le délai de correction est passé.' + (collecteur() ? ' Adressez-vous à votre point focal.' : ' Adressez-vous au RCSE (jusqu’au lundi 23 h 59).')) : null,
      erreurs, moteur.el, Audit.reference(info, donnees), blocResume, partieLabo, h('div.pied-form', h('a.btn.sec', { href: labo() ? '#/labo' : nouveau ? '#/notifier' : '#/fiches' }, labo() ? 'Retour' : 'Annuler'), btn)].filter(Boolean));
  }


  // ---------------------------------------------------------------- Fiche papier : rendu « écrit au stylo bleu » sur le canevas officiel
  function ctxPapier(ctx, info) { return Object.assign({}, ctx, { info: info ? { ID: info.ID, NumEpid: info.NumEpid, DateEpid: info.DateEpid, Semaine: info.Semaine, Annee: info.Annee, DateNotification: info.DateNotification, CreePar: info.CreePar, Auteur: info.Auteur, Signature: info.Signature, Cachet: info.Cachet, Receveur: info.Receveur } : {}, aujourdhui: U.today() }); }
  function imprimerFiche(schema, donnees, ctx, info, vierge) {
    const c = Object.assign(ctxPapier(ctx, vierge ? null : info), { vierge: !!vierge });
    if (!FichePapier.imprimer(schema.id, vierge ? {} : donnees, c)) Impression.imprimer(schema, donnees, ctx);
  }
  function apercuPapier(schema, donnees, ctx, info, imprimable) {   // imprimable : ouvert depuis les Archives
    const c = ctxPapier(ctx, info), page = FichePapier.document_(schema.id, donnees, c);
    if (!page) return U.toast('Aperçu papier indisponible pour cette fiche.', true);
    const fond = h('div.voile-papier', { onclick: e => { if (e.target === fond) fond.remove(); } },
      h('div.boite-papier', h('div.barre-papier', h('b', 'Fiche ' + schema.code + ' — aperçu tel qu’imprimé'),
        h('div.barre', imprimable ? h('button.btn', { onclick: () => imprimerFiche(schema, donnees, ctx, info, false) }, 'Imprimer') : null, h('button.btn.sec', { onclick: () => fond.remove() }, 'Fermer'))), Audit.reference(info, donnees), h('div.feuilles-papier', page)));
    document.body.appendChild(fond); FichePapier.ajuster(page);
  }
  // Ouvre une fiche enregistrée en aperçu papier ; l'impression n'est proposée que depuis les Archives
  window.ouvrirPapier = (id, imprimable) => ouvrirPapier(id, imprimable);
  async function ouvrirPapier(id, imprimable) {
    try {
      // Pour imprimer, la fiche est relue sur le serveur : un résultat du laboratoire déjà saisi y figure forcément
      const r = await (imprimable ? U.envoyer : U.appel)('getFiche', { id }), info = r.fiche, schema = FS.SCHEMAS[info.Type];
      const fsCtx = { Cachet: session.fs && session.fs.ID === info.FSId ? session.fs.Cachet : '', Type: info.FSType || (session.fs && session.fs.ID === info.FSId ? session.fs.Type : ''), Secteur: info.FSSecteur || (session.fs && session.fs.ID === info.FSId ? session.fs.Secteur : ''), ZoneSigle: session.fs && session.fs.ID === info.FSId ? session.fs.ZoneSigle : '', Nom: info.FSNom, Commune: info.Commune, ZoneSanitaire: info.ZoneSanitaire, Departement: info.Departement };
      const ctx = { user: session.user, fs: fsCtx, pfaCases: [] };
      if (!FichePapier.dispo(schema.id)) { if (imprimable) imprimerFiche(schema, r.data, ctx, info, false); else location.hash = '#/fiche/' + id; return; }
      apercuPapier(schema, r.data, ctx, info, imprimable);
    } catch (e) { U.toast(e.message, true); }
  }

  // Numéro EPID : saisi par le point focal ou le RCSE une fois la fiche enregistrée dans le DHIS2
  function epidBloc(info) {
    // point focal, responsable du centre, zone sanitaire (RCSE)
    const peut = session.user.Role === 'ADMIN' || (session.user.Role === 'FOCAL' && (!coord() || zs())) || (session.user.Role === 'ACTEUR' && session.user.Portee === 'RESP' && !session.user.ServiceId);
    if (!peut) return info.NumEpid ? h('div.bandeau-fs', h('b', 'N° EPID : '), info.NumEpid) : null;
    if (info.CodeEpid === '' && info.Type !== 'mapi') return h('div.bandeau-fs', 'Pas de numéro EPID pour cet événement.');
    let v = info.NumEpid || '';
    return h('div.carte.epid', h('label', { for: 'epid' }, h('b', 'N° de cas généré par le DHIS2')), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px' },
      h('input', { id: 'epid', type: 'text', value: v, inputmode: 'numeric', placeholder: 'ex. 723', style: 'max-width:280px', oninput: e => { v = e.target.value; } }),
      h('button.btn.sec', { type: 'button', onclick: async () => { try { const r = await U.appel('setEpid', { id: info.ID, numEpid: v }); info.NumEpid = r.numEpid; info.DateEpid = r.dateEpid; document.getElementById('epid').value = r.numEpid; v = r.numEpid; U.toast('N° EPID : ' + r.numEpid); } catch (e) { U.toast(e.message, true); } } }, 'Enregistrer le n° EPID')));
  }

  // ---------------------------------------------------------------- Liste des fiches
  const nomNet = t => String(t || '').replace(/\s+/g, ' ').trim();
  const estMienne = f => f.CreeParId ? f.CreeParId === session.user.ID : nomNet(f.CreePar).toLowerCase() === nomNet((session.user.Prenom || '') + ' ' + (session.user.Nom || '')).toLowerCase();
  // Agent de garde : bascule « Décédé » sur les cas notifiés par d'autres
  const AVEC_DECES = ['maladie', 'fhv', 'mpox', 'rage', 'tetanos_neonatal', 'pfa', 'mapi'];
  async function retirerDeces(f) {
    if (!await U.confirmer('Confirmer que ce n’est pas un décès (' + (f.Patient || f.ID) + ') ? La notification de décès sera retirée de la plateforme.', 'Retirer le décès', true)) return false;
    try { await U.envoyer('annulerDeces', { id: f.ID }); } catch (e) { U.toast(e.message, true); return false; }
    U.toast('Décès retiré.'); route(); return true;
  }
  function basculeDeces(f) {
    if (AVEC_DECES.indexOf(f.Type) === -1 || (estMienne(f) && f.Deces !== 'Oui')) return null;
    const c = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Décédé : ' + (f.Patient || f.ID), checked: f.Deces === 'Oui', disabled: f.Deces === 'Oui' && !f.PeutRetirerDeces, onchange: async () => {
      c.disabled = true;
      if (!c.checked) { if (!await retirerDeces(f)) { c.checked = true; c.disabled = false; } return; }
      let fait = false;
      try { fait = await declarerDeces(f.ID); } catch (e) { U.toast(e.message, true); }
      if (fait) { U.toast('Notification de décès enregistrée.'); route(); } else { c.checked = false; c.disabled = false; }
    } });
    return h('label.bascule', h('span', 'Non'), c, h('i'), h('span', 'Oui'));
  }
  async function declarerDeces(id) {
    const r = await U.envoyer('getFiche', { id }), info = r.fiche, schema = FS.SCHEMAS[info.Type];
    const meta = FS.meta(schema.id, r.data), ctx = { user: session.user, fs: session.fs || {}, pfaCases: [], declaration: true };
    const d = await Controle.notifierDeces(schema, r.data, meta, ctx, null, true);
    if (!d) return false;
    const envoi = { id, type: d.type, data: d.data, meta: d.meta, clientId: d.clientId };
    let rep = await U.envoyer('declarerDeces', envoi);
    if (rep.doublons) {
      const est = await Controle.doublon(rep.doublons, true, rep.peutEcarter);
      if (est === null) return false;
      if (est) envoi.decesExistant = rep.doublons[0].id; else envoi.confirme = true;
      rep = await U.envoyer('declarerDeces', envoi);
    }
    return true;
  }
  const avecPhotos = r => r.fiches.forEach(f => { f.AuteurPhoto = (r.photos || {})[f.CreeParId] || ''; });
  function tableauFiches(fiches, avecFS, onSupprimer, lectureSeule) {
    if (!fiches.length) return h('div.vide', 'Aucune fiche.');
    const nomType = t => (FS.SCHEMAS[t] || {}).court || t;
    const avecSv = fiches.some(f => f.ServiceNom), avecDc = collecteur() && !lectureSeule;
    return h('div.defil', h('table.liste', h('thead', h('tr', ['Semaine', 'Date', 'Fiche', 'Maladie / événement', 'N° EPID', 'Patient', 'Sexe', 'Âge', 'État'].concat(avecDc ? ['Décédé'] : [], ['Notifié par'], avecFS ? ['Formation sanitaire'] : [], avecSv ? ['Service'] : [], ['']).map(t => h('th', t)))),
      h('tbody', fiches.map(f => h('tr', h('td', 'S' + f.Semaine), h('td', U.fmtDate(f.DateNotification)), h('td', nomType(f.Type)), h('td', f.Maladie || (f.DecesType ? 'Décès' : '—'), f.LaboRecu ? [' ', h('span.badge.vert', 'Résultats labo')] : null), h('td', f.NumEpid || '—'), h('td', f.Patient || '—'), h('td', f.Sexe || '—'),
        h('td', f.AgeAns === '' ? '—' : (Number(f.AgeAns) < 1 ? Math.round(Number(f.AgeAns) * 12) + ' mois' : Math.floor(Number(f.AgeAns)) + ' ans')),
        h('td', f.Statut === 'Confirmé' ? h('span.badge.bleu', 'Confirmé') : f.Statut === 'Exclu' ? h('span.badge', 'Exclu') : h('span.badge.ocre', 'Suspect'), ' ', f.Deces === 'Oui' ? h('span.badge.rouge', 'Décès') : null),
        avecDc ? h('td', basculeDeces(f)) : null,
        h('td.auteur', f.CreePar ? U.personne(f.CreePar, f.AuteurPhoto) : '—', f.PourCompte ? h('div.petit.muet', f.PourCompte.niveau + (coord() || estMienne(f) ? ' — pour ' + f.FSNom : ' — pour votre structure')) : null),
        avecFS ? h('td', f.FSNom + ' (' + f.Commune + ')') : null, avecSv ? h('td', f.ServiceNom || '—') : null,
        h('td.droite', FichePapier.dispo(f.Type) ? h('button.btn.sec.petit', { title: 'Voir la fiche comme sur le papier', onclick: () => ouvrirPapier(f.ID) }, 'Papier') : null, ' ', lectureSeule ? null : h('a.btn.sec.petit', { href: '#/fiche/' + f.ID }, collecteur() && !estMienne(f) ? 'Consulter' : 'Ouvrir'), f.PeutRetirerDeces && !lectureSeule && !(avecDc && AVEC_DECES.indexOf(f.Type) !== -1) ? [' ', h('button.btn.sec.petit', { type: 'button', onclick: () => retirerDeces(f) }, 'Pas un décès')] : null, onSupprimer ? [' ', h('button.btn.danger.petit', { onclick: () => onSupprimer(f) }, 'Supprimer')] : null))))));
  }

  // Cas de la semaine notifiés par quelqu'un d'autre pour ma structure : signalés aux responsables des rapports
  function avisPourCompte(fiches) {
    const l = coord() ? [] : fiches.filter(f => f.PourCompte && !estMienne(f));
    return l.length ? h('div.alerte', { role: 'status' }, h('b', l.length + ' cas notifié(s) pour votre structure, à retrouver dans votre rapport :'),
      h('ul', l.map(f => h('li', (f.Patient || f.Maladie || f.ID) + ' — notifié par ' + f.PourCompte.par + ' (' + f.PourCompte.niveau + ')' + (f.ServiceNom ? ', service ' + f.ServiceNom : ''))))) : null;
  }

  // Unité concernée : avis dès qu'un autre compte notifie un cas pour elle. Simple information, sans acceptation ni refus.
  async function alertePourCompte() {
    if (!session || ['FOCAL', 'ACTEUR'].indexOf(session.user.Role) === -1 || coord() || labo()) return;
    const cur = U.semaineEpi(U.today()), cle = 'notif_pour_compte_vus:' + session.user.ID;
    let l = [], vus = [];
    try {
      for (const annee of cur.semaine <= 2 ? [cur.annee, cur.annee - 1] : [cur.annee]) l = l.concat((await U.appel('listFiches', { annee })).fiches);
    } catch (e) { return; }
    try { vus = JSON.parse(localStorage.getItem(cle)) || []; } catch (e) { /* première fois */ }
    const contenu = document.getElementById('contenu'); if (!contenu) return;
    const ancien = document.getElementById('avis-pour-compte'); if (ancien) ancien.remove();
    const depuis = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    const neufs = l.filter(f => f.PourCompte && !estMienne(f) && String(f.DateSaisie).slice(0, 10) >= depuis && vus.indexOf(f.ID) === -1);
    if (!neufs.length) return;
    const boite = U.h('div.alerte', { id: 'avis-pour-compte', role: 'alert' }, U.h('b', neufs.length + ' nouveau(x) cas notifié(s) pour votre unité, déjà compté(s) dans votre rapport :'),
      U.h('ul', neufs.map(f => U.h('li', (f.Patient || f.Maladie || f.ID) + ' — semaine S' + f.Semaine + ', par ' + f.PourCompte.par + ' (' + f.PourCompte.niveau + ')' + (f.ServiceNom ? ', ' + f.ServiceNom : '')))),
      U.h('a.btn.sec.petit', { href: '#/fiches' }, 'Voir les notifications'), ' ',
      U.h('button.btn.petit', { type: 'button', onclick: () => { try { localStorage.setItem(cle, JSON.stringify(vus.concat(neufs.map(f => f.ID)).slice(-1000))); } catch (e) { /* stockage indisponible */ } boite.remove(); } }, 'Vu'));
    contenu.prepend(boite);
  }
  setInterval(() => { if (!document.hidden) alertePourCompte(); }, 60000);

  // MAPI avec signe de gravité : signalée au point focal et à la zone sanitaire
  async function alerteGravite() {
    if (!session || session.user.Role !== 'FOCAL' || labo() || !(zs() || !session.user.Portee)) return;
    const cur = U.semaineEpi(U.today()), cle = 'notif_graves_vus:' + session.user.ID;
    let l = [], vus = [];
    try {
      for (const annee of cur.semaine <= 2 ? [cur.annee, cur.annee - 1] : [cur.annee]) l = l.concat((await U.appel('listFiches', { annee })).fiches);
    } catch (e) { return; }
    try { vus = JSON.parse(localStorage.getItem(cle)) || []; } catch (e) { /* première fois */ }
    const contenu = document.getElementById('contenu'); if (!contenu) return;
    const ancien = document.getElementById('avis-gravite'); if (ancien) ancien.remove();
    const graves = l.filter(f => (f.SignesGravite || []).length && !estMienne(f) && vus.indexOf(f.ID) === -1);
    if (!graves.length) return;
    const boite = U.h('div.alerte', { id: 'avis-gravite', role: 'alert', style: 'background:#b3261e;border-color:#b3261e;color:#fff' },
      Array.from(new Set(graves.map(f => f.FSNom + (f.ServiceNom ? ' (service ' + f.ServiceNom + ')' : '')))).map(q => U.h('p', U.h('b', q + ' a notifié un cas de MAPI grave.'))),
      U.h('ul', graves.slice(0, 10).map(f => U.h('li', (f.Patient || f.ID) + ' — ' + f.FSNom + ', semaine S' + f.Semaine + ' : ' + f.SignesGravite.join(', ') + ' ', U.h('a', { href: '#/fiche/' + f.ID, style: 'color:#fff;font-weight:700' }, 'Ouvrir')))),
      U.h('button.btn.petit', { type: 'button', onclick: () => { try { localStorage.setItem(cle, JSON.stringify(vus.concat(graves.map(f => f.ID)).slice(-1000))); } catch (e) { /* stockage indisponible */ } boite.remove(); } }, 'Vu'));
    contenu.prepend(boite);
  }
  setInterval(() => { if (!document.hidden) alerteGravite(); }, 60000);

  async function dossiers(zone) {
    const cur = U.semaineEpi(U.today()), e = window.__dossiers || (window.__dossiers = { annee: cur.annee, semaine: cur.semaine, miens: session.user.Role !== 'FOCAL', ouverts: {} });
    const rcse = zs(), focal = session.user.Role === 'FOCAL' && !coord();
    if (collecteur()) Object.assign(e, { annee: cur.annee, semaine: cur.semaine });   // l'agent voit la semaine en cours
    const corps = h('div'), titre = h('h2'), onglets = h('div.barre'), semaines = h('div.barre');
    const nomType = t => (FS.SCHEMAS[t] || {}).court || t;
    let numero = 0;
    async function charger() {
      const n = ++numero, enCours = e.annee === cur.annee && e.semaine === cur.semaine, b = U.bornes(e.annee, e.semaine);
      titre.textContent = 'Semaine ' + e.semaine + ' de ' + e.annee + (enCours ? ' (en cours)' : '');
      const aller = (lib, vers, off) => h('button.btn.sec', { type: 'button', disabled: off, onclick: () => { const w = vers(e.annee, e.semaine); e.annee = w.annee; e.semaine = w.semaine; charger(); } }, lib);
      if (!collecteur()) semaines.replaceChildren(aller('Semaine précédente', U.semainePrec, false), aller('Semaine suivante', U.semaineSuiv, enCours));
      onglets.replaceChildren(...(coord() ? [] : [[true, 'Mes cas'], [false, focal ? 'Par service' : session.user.ServiceId ? 'Tout mon service' : 'Toute ma formation sanitaire']].map(([v, lib]) =>
        h('button.btn.petit' + (e.miens === v ? '' : '.sec'), { type: 'button', 'aria-pressed': String(e.miens === v), onclick: () => { e.miens = v; charger(); }, html: icone(v ? 'compte' : 'equipe') }, h('span', ' ' + lib)))));
      corps.replaceChildren(h('p.chargement', 'Chargement…'));
      try {
        const r = await U.appel('listFiches', { annee: e.annee, semaine: e.semaine });
        if (n !== numero) return;
        avecPhotos(r);
        const l = r.fiches.filter(f => !e.miens || estMienne(f));
        const grouper = (liste, cle) => liste.reduce((g, f) => { const k = cle(f); (g[k] = g[k] || []).push(f); return g; }, {});
        const dossier = (cle, titreDossier, contenu) => h('details.carte', { open: !!e.ouverts[cle], ontoggle: ev => { ev.stopPropagation(); e.ouverts[cle] = ev.target.open; } },
          h('summary', { style: 'cursor:pointer;font-weight:600' }, titreDossier), contenu);
        const parType = (liste, prefixe) => Object.entries(grouper(liste, f => f.Type)).map(([t, fiches]) => dossier(prefixe + t, nomType(t) + ' (' + fiches.length + ')',
          h('div', { style: 'max-height:60vh;overflow:auto' }, tableauFiches(fiches, false))));
        // « Mes cas » : un dossier par fiche ; vue du service : un dossier par agent, puis par fiche
        const dossiersSemaine = e.miens ? parType(l, '') : Object.entries(grouper(l, f => coord() ? f.FSNom : focal ? (f.ServiceNom ? 'Service ' + f.ServiceNom : 'Hors service') : estMienne(f) ? '' : nomNet(f.CreePar))).sort(([x], [y]) => x.localeCompare(y)).map(([nom, fiches]) =>
          dossier('agent:' + nom, coord() || focal ? (nom || 'Moi') + ' — ' + fiches.length + ' fiche(s)'
            : h('span.dossier-agent', U.personne(nom || 'Moi', nom ? fiches[0].AuteurPhoto : session.user.Photo), h('span', fiches.length + ' fiche(s)')), h('div' + (focal ? '.sans-agent' : ''), parType(fiches, nom + ':'))));
        corps.replaceChildren(...[avisPourCompte(r.fiches), h('p.muet', l.length + ' fiche(s)'), ...(collecteur() ? dossiersSemaine : [tableauFiches(l, coord())])].filter(Boolean));
      } catch (x) { if (n === numero) corps.replaceChildren(h('div.alerte', x.reseau ? 'Cette semaine n’a pas encore été chargée sur cet appareil. Reconnectez-vous à Internet pour la voir.' : x.message)); }
    }
    zone.append(h('div.titre-page', h('h1', zs() ? 'Notifications de la zone' : 'Mes notifications')), titre, semaines, onglets, corps);
    const att = await Offline.carteAttente(nomType); if (att) zone.append(att);
    await charger();
  }

  async function listeFiches(zone) {
    if (!estAdmin()) return dossiers(zone);
    const admin = estAdmin(), cur = U.semaineEpi(U.today());
    const etat = window.__fiches || (window.__fiches = { annee: cur.annee, semaine: '', type: '', q: '', departement: '', zoneSanitaire: '', commune: '' });
    const corps = h('div'), compteur = h('span.muet.petit');
    let derniere = [];
    async function charger() {
      corps.innerHTML = ''; corps.appendChild(h('p.chargement', 'Chargement…'));
      try {
        const r = await U.appel('listFiches', etat); avecPhotos(r); derniere = r.fiches;
        compteur.textContent = r.total + ' fiche(s)' + (r.total > r.fiches.length ? ' — affichage limité aux ' + r.fiches.length + ' plus récentes, affinez les filtres' : '');
        corps.innerHTML = ''; corps.appendChild(tableauFiches(r.fiches, admin));
      } catch (e) { corps.innerHTML = ''; corps.appendChild(h('div.alerte.rouge', e.message)); }
    }
    const an = h('select', { 'aria-label': 'Année', onchange: e => { etat.annee = e.target.value; charger(); } }, h('option', { value: '' }, 'Toutes les années'), [0, 1, 2].map(i => cur.annee - i).map(a => h('option', { value: a, selected: String(etat.annee) === String(a) }, a)));
    const sem = h('select', { 'aria-label': 'Semaine', onchange: e => { etat.semaine = e.target.value; charger(); } }, h('option', { value: '' }, 'Toutes les semaines'), Array.from({ length: 53 }, (_, i) => i + 1).map(s => h('option', { value: s, selected: String(etat.semaine) === String(s) }, 'S' + s)));
    const typ = h('select', { 'aria-label': 'Type de fiche', onchange: e => { etat.type = e.target.value; charger(); } }, h('option', { value: '' }, 'Toutes les fiches'), FS.types().map(s => h('option', { value: s.id, selected: etat.type === s.id }, s.court)));
    const q = h('input', { type: 'search', placeholder: 'Patient, maladie, n° de fiche…', value: etat.q, style: 'max-width:240px', oninput: e => { clearTimeout(q._t); q._t = setTimeout(() => { etat.q = e.target.value; charger(); }, 350); } });
    const exp = h('button.btn.sec', { onclick: () => U.telecharger('notifications.csv', U.csv([['Fiche', 'Type', 'Maladie', 'Année', 'Semaine', 'Date notification', 'Formation sanitaire', 'Commune', 'Zone sanitaire', 'Département', 'Patient', 'Sexe', 'Âge (ans)', 'Statut', 'Décès']].concat(derniere.map(f => [f.ID, f.Type, f.Maladie, f.Annee, f.Semaine, f.DateNotification, f.FSNom, f.Commune, f.ZoneSanitaire, f.Departement, f.Patient, f.Sexe, f.AgeAns, f.Statut, f.Deces])))) }, 'Exporter (CSV)');
    zone.append(h('div.titre-page', h('div', h('h1', admin ? 'Notifications' : 'Mes notifications'), h('p', admin ? 'Toutes les fiches reçues. Le détail complet de chaque fiche se trouve aussi dans le Google Sheet.' : 'Fiches de ma formation sanitaire.')), h('div.barre', admin ? exp : h('a.btn', { href: '#/notifier' }, 'Notifier un cas'))),
      h('div.barre', { style: 'margin-bottom:12px' }, an, sem, typ, q, admin ? Admin.filtres(await U.appel('listFS', {}).then(r => r.fs), etat, charger) : null, compteur), corps);
    if (!admin) { const att = await Offline.carteAttente(t => (FS.SCHEMAS[t] || {}).court || t); if (att) corps.before(att); }
    charger();
  }

  // ---------------------------------------------------------------- Rapport hebdomadaire
  async function rapportEcran(zone, p) {
    const cur = U.semaineRapport();
    const annee = +p[1] || cur.annee, semaine = +p[2] || cur.semaine, fsId = p[3] && p[3] !== '_' ? p[3] : undefined, serviceId = p[4] || undefined;
    if (estAdmin() && !fsId) { location.hash = '#/suivi'; return; }
    const acteur = session.user.Role === 'ACTEUR';
    zone.append(h('div.titre-page', h('div', h('h1', acteur ? 'Rapport du service' : 'Rapport hebdomadaire'), h('p', estAdmin() ? 'Consultation du rapport d’une formation sanitaire.' : 'Calculé à partir des fiches notifiées et des données agrégées validées. Vérifiez, validez, puis imprimez.')),
      estAdmin() ? h('a.btn.sec', { href: '#/suivi' }, 'Retour au suivi') : null));
    let services = null;
    if (!acteur || session.user.Portee === 'RESP') { try { services = (await U.appel('listServices', { fsId })).services.filter(x => !/labo/i.test(x.Nom)); } catch (e) { services = null; } }
    let coul = '#c00000';
    try { coul = localStorage.getItem('notif_coul_val') || coul; } catch (e) { /* stockage indisponible */ }
    const appliquer = c => document.documentElement.style.setProperty('--coul-val', c);
    appliquer(coul);
    zone.append(h('label.petit', 'Couleur des données saisies ', h('input', { type: 'color', value: coul, oninput: e => { appliquer(e.target.value); try { localStorage.setItem('notif_coul_val', e.target.value); } catch (x) { /* ignoré */ } } })));
    const z = h('div'); zone.appendChild(z);
    const lien = (a, s, sv) => '#/rapport/' + a + '/' + s + '/' + (fsId || '_') + (sv ? '/' + sv : '');
    await Rapport.ecran(z, { annee, semaine, fsId, serviceId, services, onSemaine: w => { location.hash = lien(w.annee, w.semaine, serviceId); }, onService: sv => { location.hash = lien(annee, semaine, sv); } });
  }

  // ---------------------------------------------------------------- Mon compte
  const AVATAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#9aa9a3"/><circle cx="32" cy="24" r="11" fill="#fff"/><path d="M10 54c2-12 11-18 22-18s20 6 22 18a32 32 0 0 1-44 0z" fill="#fff"/></svg>';

  // Réduit une image choisie (PNG/JPEG) pour qu'elle tienne dans une cellule du Google Sheet (< 45 000 caractères)
  function reduireImage(fichier) {
    return new Promise((res, rej) => {
      const lecteur = new FileReader();
      lecteur.onerror = () => rej(new Error('Lecture du fichier impossible.'));
      lecteur.onload = () => {
        const img = new Image();
        img.onerror = () => rej(new Error('Ce fichier n’est pas une image valide.'));
        img.onload = () => {
          for (const largeur of [420, 340, 280, 220, 170, 130]) {
            const k = Math.min(1, largeur / img.width), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            const png = c.toDataURL('image/png'); if (png.length < 44000) return res(png);
            const jpg = c.toDataURL('image/jpeg', 0.8); if (jpg.length < 44000) return res(jpg);
          }
          rej(new Error('Image trop complexe. Utilisez une image plus simple (fond blanc).'));
        };
        img.src = lecteur.result;
      };
      lecteur.readAsDataURL(fichier);
    });
  }

  // Photo de profil : recadrée au carré, au centre, puis réduite
  function vignette(fichier) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(fichier), img = new Image();
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Ce fichier n’est pas une image valide.')); };
      img.onload = () => {
        URL.revokeObjectURL(url);
        const cote = Math.min(img.width, img.height);
        for (const [taille, qualite] of [[160, .85], [128, .8], [96, .75]]) {
          const c = document.createElement('canvas'); c.width = c.height = taille;
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, taille, taille);
          x.drawImage(img, (img.width - cote) / 2, (img.height - cote) / 2, cote, cote, 0, 0, taille, taille);
          const jpg = c.toDataURL('image/jpeg', qualite); if (jpg.length < 19000) return res(jpg);
        }
        rej(new Error('Image trop complexe. Choisissez une autre photo.'));
      };
      img.src = url;
    });
  }

  const signaturePhoto = fic => U.detourer(fic);
  // Image d'un formulaire : prise directement avec l'appareil photo, ou choisie dans l'album
  function champImage(surChoix) {
    const entree = appareil => h('input', Object.assign({ type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onchange: surChoix }, appareil ? { capture: 'environment' } : {}));
    const photo = entree(true), album = entree(false);
    return h('div.barre', photo, album, h('button.btn.sec.petit', { type: 'button', onclick: () => photo.click() }, 'Prendre une photo'),
      h('button.btn.sec.petit', { type: 'button', onclick: () => album.click() }, 'Choisir dans l’album'));
  }
  function compte(zone) {
    const u = session.user, f = {}, centre = coord() ? null : session.fs;   // coordination : cachet propre au compte
    const profil = { telephone: u.Telephone || '', email: u.Email || '', nom: u.Nom || '', prenom: u.Prenom || '', qualification: u.Qualification || '', signature: u.Signature || '',
      specialite: u.Specialite || '', adresse: u.Adresse || '' };
    const agent = u.Role === 'ACTEUR' && u.Portee !== 'RESP' && !/labo/i.test(u.ServiceNom || '');
    let cachet = u.Cachet || (centre && u.Role !== 'ACTEUR' && centre.Cachet) || '', cachetModifie = false;
    const champ = (lib, k, auto) => h('div.champ', h('label', lib), h('input', { type: 'password', autocomplete: auto, oninput: e => { f[k] = e.target.value; } }));
    const texte = (lib, k, o) => h('div.champ' + (o && o.w ? '.w' + o.w : ''), h('label', lib), h('input', { type: 'text', value: profil[k], oninput: e => { profil[k] = e.target.value; }, onchange: k === 'nom' || k === 'prenom' ? e => { profil[k] = e.target.value = U.nomPropre(e.target.value); } : null }));

    const apercuSig = h('div.apercu-image'), apercuCachet = h('div.apercu-image');
    const dessinerImg = (cont, src, vide) => { cont.innerHTML = ''; cont.appendChild(src ? h('img', { src, alt: '' }) : h('span.muet.petit', vide)); };
    dessinerImg(apercuSig, profil.signature, 'Aucune signature'); dessinerImg(apercuCachet, cachet, 'Aucun cachet');
    const choisir = (cible) => champImage(async e => {
      const fic = e.target.files[0]; if (!fic) return;
      try { const img = await (cible === 'signature' ? signaturePhoto(fic) : U.detourer(fic)); if (cible === 'signature') { profil.signature = img; dessinerImg(apercuSig, img); } else { cachet = img; cachetModifie = true; dessinerImg(apercuCachet, img); } U.toast('Image prête — pensez à enregistrer.'); }
      catch (x) { U.toast(x.message, true); }
      e.target.value = '';
    });

    const enregistrerPhoto = async photo => {
      try {
        const r = await U.appel('savePhoto', { photo });
        r.user.ServiceNom = u.ServiceNom; U.Session.set(session.token, r.user, session.fs); session = U.Session.get(); structure(); route();
        U.toast(photo ? 'Photo de profil enregistrée.' : 'Photo de profil retirée.');
      } catch (x) { U.toast(x.message, true); }
    };
    const photoChoisie = async e => {
      const fic = e.target.files[0]; e.target.value = ''; if (!fic) return;
      try { await enregistrerPhoto(await vignette(await U.recadrer(fic, { carre: true }))); } catch (x) { U.toast(x.message, true); }
    };
    const choixPhoto = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: photoChoisie });
    const appareil = h('input', { type: 'file', accept: 'image/*', capture: 'user', hidden: true, onchange: photoChoisie });
    zone.append(h('div.titre-page', h('h1', 'Mon compte')),
      h('div.carte.profil-tete', h('div.avatar', u.Photo ? h('img', { src: u.Photo, alt: 'Ma photo de profil' }) : h('span', { html: AVATAR })), h('div', h('h2', (u.Prenom + ' ' + u.Nom).trim() || 'Mon profil'),
        h('p.muet', 'Identifiant : ' + u.Telephone + (coord() ? ' · ' + libelle() : centre ? ' · ' + centre.Nom + ' (' + centre.Commune + ')' : ' · Administrateur')),
        h('div.barre', appareil, choixPhoto, h('button.btn.petit', { type: 'button', onclick: () => appareil.click() }, 'Prendre une photo'),
          h('button.btn.sec.petit', { type: 'button', onclick: () => choixPhoto.click() }, 'Choisir dans l’album'),
          u.Photo ? h('button.btn.sec.petit', { type: 'button', onclick: () => enregistrerPhoto('') }, 'Retirer') : null))),
      h('form.carte', { onsubmit: async e => {
        e.preventDefault();
        try {
          const r = await U.appel('saveProfile', { telephone: profil.telephone, email: profil.email, nom: profil.nom, prenom: profil.prenom, qualification: profil.qualification, signature: profil.signature, cachet: centre ? undefined : cachet,
            specialite: profil.specialite, adresse: profil.adresse });
          r.user.ServiceNom = u.ServiceNom;
          if (!centre && (r.user.Cachet || '') !== cachet) throw new Error('Cachet non enregistré : mettez à jour Code.gs sur le serveur.');
          if (centre && cachetModifie) { const c = await U.appel('saveCachet', { cachet }); session.fs = c.fs; r.user.Cachet = cachet; }
          U.Session.set(session.token, r.user, session.fs); session = U.Session.get(); structure(); route();
          U.toast('Profil enregistré.');
        } catch (x) { U.toast(x.message, true); }
      } }, h('h2', 'Mes informations'),
        h('div.grille', { style: 'grid-template-columns:1fr 1fr' }, texte('Nom *', 'nom'), texte('Prénom(s)', 'prenom'), texte('Numéro de téléphone (identifiant)', 'telephone', { w: 2 }), h('div.champ.w2', h('label', 'Profession ou qualification'), U.champProfession(profil.qualification, v => { profil.qualification = v; })), h('div.champ.w2', h('label', 'Spécialité'), U.champSpecialite(profil.specialite, v => { profil.specialite = v; })), texte('Adresse', 'adresse', { w: 2 }), texte('Adresse e-mail', 'email', { w: 2 })),
        h('p.note', 'Ces informations préremplissent la partie « Notificateur » et « Investigateur » de vos fiches.'),
        h('div.grille', { style: 'grid-template-columns:1fr 1fr;margin-top:14px' },
          h('div.champ', h('label', 'Ma signature'), apercuSig, choisir('signature'), h('span.note', 'Photo ou scan de votre signature sur fond blanc.'), h('button.btn.sec.petit', { type: 'button', style: 'align-self:flex-start', onclick: () => { profil.signature = ''; dessinerImg(apercuSig, ''); } }, 'Retirer')),
          agent ? null : h('div.champ', h('label', 'Mon cachet'), apercuCachet, choisir('cachet'), h('span.note', centre ? (u.Role === 'ACTEUR' ? 'Photo sur fond blanc. Cachet de responsable : il est repris d’office sur les fiches de vos agents.' : 'Photo sur fond blanc. Votre cachet personnel ; les chefs de service et de division ont le leur.') : 'Photo sur fond blanc. Il figure sur le rapport hebdomadaire.'), h('button.btn.sec.petit', { type: 'button', style: 'align-self:flex-start', onclick: () => { cachet = ''; cachetModifie = true; dessinerImg(apercuCachet, ''); } }, 'Retirer'))),
        h('button.btn', { type: 'submit', style: 'margin-top:16px' }, 'Enregistrer mon profil')),
      h('form.carte', { style: 'max-width:420px', onsubmit: async e => {
        e.preventDefault();
        if (f.nouveau !== f.confirmation) return U.toast('La confirmation ne correspond pas au nouveau mot de passe.', true);
        try { await U.appel('changePassword', { ancien: f.ancien, nouveau: f.nouveau }); U.toast('Mot de passe modifié.'); e.target.reset(); } catch (x) { U.toast(x.message, true); }
      } }, h('h2', 'Changer mon mot de passe'), champ('Mot de passe actuel', 'ancien', 'current-password'), h('div', { style: 'height:10px' }), champ('Nouveau mot de passe (6 caractères minimum)', 'nouveau', 'new-password'), h('div', { style: 'height:10px' }), champ('Confirmer le nouveau mot de passe', 'confirmation', 'new-password'),
        h('button.btn', { type: 'submit', style: 'margin-top:14px' }, 'Modifier')));
  }

  // ---------------------------------------------------------------- Démarrage
  // Charge en arrière-plan les données des écrans les plus utilisés : ils s'ouvrent ensuite sans attente
  function prechauffer() {
    if (!session || ['ADMIN', 'ECRAN'].indexOf(session.user.Role) !== -1 || labo() || collecteur()) return;
    const cur = U.semaineEpi(U.today());
    const lancer = () => U.prechauffer([['listFiches', { annee: cur.annee, semaine: cur.semaine }], ['listReports', { annee: cur.annee }],
      ['listFiches', { annee: cur.annee, semaine: '', type: '', q: '', departement: '', zoneSanitaire: '', commune: '' }]]);
    setTimeout(lancer, 4000);   // laisse d'abord passer les demandes de la page affichée
  }
  // Met sur l'appareil, dès qu'il y a du réseau, ce que la saisie demandera ensuite sans réseau
  function preparerHorsLigne() {
    const charger = (a, p) => U.appel(a, p).catch(() => {});
    charger('getDecoupage', {});
    if (peutChoisirCible()) charger('cibles', {});
    if (!collecteur() && !coord() && !labo()) { const c = U.semaineRapport(); ['palu', 'autres'].forEach(type => charger('getAgregat', { annee: c.annee, semaine: c.semaine, type })); }
  }
  async function demarrer() {
    const lien = location.hash.match(/^#\/ecran\/(E\.[\w=.-]+)/);
    if (lien) { U.Session.forcer({ token: lien[1], user: { Role: 'ECRAN' } }); window.addEventListener('hashchange', () => location.reload()); return Ecran.demarrer(); }
    session = U.Session.get();
    // Demande au navigateur de ne pas effacer la session ni les fiches en attente
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (!session || autreLien()) return ecranConnexion();   // le lien d'un service passe avant toute session ouverte
    structure(); route();
    if (session.user.Role !== 'ADMIN' && session.user.Role !== 'ECRAN') { Offline.demarrer(); preparerHorsLigne(); }
    if (!dep()) prechauffer();
    try {
      const r = await U.appel('me'), photo = session.user.Photo || ''; if (r.service) r.user.ServiceNom = r.service.Nom;
      U.Session.set(session.token, r.user, r.fs); session = U.Session.get(); majRappel();
      const mini = (r.user.Photo || '') !== photo && document.querySelector('.avatar-mini');
      if (mini) mini.replaceChildren(r.user.Photo ? h('img', { src: r.user.Photo, alt: '' }) : h('span', { html: AVATAR_MINI }));
    } catch (e) { /* géré dans appel */ }
  }
  window.addEventListener('hashchange', () => { if (autreLien()) ecranConnexion(); else if (session) route(); });
  demarrer();
})();
