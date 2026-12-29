/**
 * Définition des 10 fiches de notification (1_BJ à 10_BJ) et du rapport hebdomadaire (12_BJ).
 * Source UNIQUE pour : le formulaire à l'écran, les contrôles de saisie et le calcul du rapport.
 *
 * Champ : { t: type, k: clé, l: libellé, r: obligatoire, w: largeur (1 à 4), o: options, si: condition d'affichage, v: valeur par défaut }
 * Types : text · tel · date · time · number · area · select · radio · multi · gps · geoDep · geoCom · matrix · note
 * Condition `si` : { k, eq } · { k, in:[…] } · { k, inclut } · { k, gt } · { k, nonVide } (tableau = toutes les conditions)
 * Valeurs par défaut spéciales : @today, @user.nom, @user.tel, @user.qualif, @fs.Departement, @fs.Commune, @fs.ZoneSanitaire
 */
const FicheSchemas = (function () {
  'use strict';
  const OUI_NON = ['Oui', 'Non'], OUI_NON_INC = ['Oui', 'Non', 'Inconnu'], SEXE = ['M', 'F'];
  const PROF = ['Salarié', 'Cultivateur', 'Eleveur/Chasseur', 'Commerçant', 'Artisan', 'Elève/Etudiant', 'Professionnel de santé', 'Ménagère', 'Aucun', 'NA', 'Autre'];
  const MATRI = ['Marié', 'Célibataire', 'Veuf', 'Divorcé', 'NA'];
  const NIVEAU = ['Non scolarisé', 'Alphabétisé', 'Primaire', 'Secondaire', 'Université', 'NA'];
  const NATION = ['Béninoise', 'Autre nationalité'];
  const LIEUX = ['CS public', 'CS privé', 'HZ', 'CHD', 'CHU', 'Domicile', 'En cours de route', 'Inconnu'];
  const LOCALITE = ['Urbain', 'Rural'];
  const MODE_ACC = ['Voie basse naturelle', 'Voie basse instrumentale', 'Césarienne'];

  // ---- constructeurs de champs ----
  const F = (t, k, l, o) => Object.assign({ t, k, l }, o || {});
  const txt = (k, l, o) => F('text', k, l, o), tel = (k, l, o) => F('tel', k, l, o), dat = (k, l, o) => F('date', k, l, o), heu = (k, l, o) => F('time', k, l, o);
  const num = (k, l, o) => F('number', k, l, o), aire = (k, l, o) => F('area', k, l, Object.assign({ w: 4 }, o));
  const sel = (k, l, opts, o) => F('select', k, l, Object.assign({ o: opts }, o)), rad = (k, l, opts, o) => F('radio', k, l, Object.assign({ o: opts }, o));
  const mul = (k, l, opts, o) => F('multi', k, l, Object.assign({ o: opts, w: 4 }, o));
  const note = l => F('note', '', l, { w: 4 });
  const on = (k, eq) => ({ k, eq });
  const sec = (titre, champs, o) => Object.assign({ titre, champs }, o || {});

  // ---- blocs réutilisés ----
  const gps = () => F('gps', 'gps', 'Coordonnées GPS', { w: 4 });
  const residence = (extra) => sec('Résidence du cas', [
    txt('pays', 'Pays', { v: 'Bénin' }), F('geoDep', 'depResidence', 'Département', { r: true, v: '@fs.Departement' }), F('geoCom', 'comResidence', 'Commune', { r: true, dep: 'depResidence', v: '@fs.Commune' }),
    txt('arrondissement', 'Arrondissement'), txt('village', 'Ville / village / quartier'), txt('adresse', 'Adresse', { w: 2 }), rad('milieu', 'Milieu', LOCALITE, { r: true })
  ].concat(extra || [], [gps()]));
  // Fiche générique : hors du Bénin, le découpage devient celui du pays de résidence, saisi librement
  // Âge inconnu : traité comme mineur
  const mineur = d => { const a = ageAns(d); return a === null || a < 18; };
  const PAYS_ETR = ['Togo', 'Nigeria', 'Niger', 'Burkina Faso', 'Ghana', 'Côte d\u2019Ivoire', 'Autre pays'];
  const residenceGen = () => {
    const s = residence(), ici = { k: 'pays', pas: PAYS_ETR }, ailleurs = { k: 'pays', in: PAYS_ETR };
    s.champs = s.champs.map(c => c.k === 'pays' ? sel('pays', 'Pays de résidence', ['Bénin'].concat(PAYS_ETR), { r: true, v: 'Bénin' }) : ['depResidence', 'comResidence', 'arrondissement'].indexOf(c.k) !== -1 ? Object.assign(c, { si: ici }) : c.k === 'village' ? Object.assign(c, { l: 'Village / quartier' }) : c);
    s.champs.forEach(c => { if (c.k === 'adresse') c.l = 'Adresse — vide : M/nom de famille'; });
    s.champs.splice(1, 0, txt('paysAutre', 'Nom du pays', { r: true, si: { k: 'pays', eq: 'Autre pays' } }), txt('regionEtr', 'Région / département (pays de résidence)', { r: true, si: ailleurs }), txt('communeEtr', 'Commune / district (pays de résidence)', { r: true, si: ailleurs }), txt('arrEtr', 'Arrondissement / localité (pays de résidence)', { si: ailleurs }));
    return s;
  };
  const socio = (opts) => sec('Situation socio-démographique', [
    sel('profession', 'Profession', PROF), txt('professionAutre', 'Profession (précisez)', { si: on('profession', 'Autre') }),
    sel('matrimonial', 'Statut matrimonial', MATRI), sel('niveau', 'Niveau scolaire', opts && opts.niveau || NIVEAU),
    sel('nationalite', 'Nationalité', NATION), txt('nationaliteAutre', 'Autre nationalité (précisez)', { si: on('nationalite', 'Autre nationalité') })
  ]);
  // Fiche générique : toute la situation socio-démographique est obligatoire (les « précisez » quand ils s'affichent)
  const toutObligatoire = s => { s.champs.forEach(c => { c.r = true; }); return s; };
  const notificateur = (extra) => sec('Notification', [
    dat('dateNotification', 'Date de notification', { r: true, v: '@today' }),
    txt('notifNom', 'Nom et prénom du notificateur', { r: true, v: '@user.nom', w: 2 }), txt('notifQualif', 'Qualification', { v: '@user.qualif' }), tel('notifTel', 'Téléphone', { v: '@user.tel' })
  ].concat(extra || []));
  const identite = (prefixeNom) => [
    txt('nom', prefixeNom || 'Nom et prénoms du patient', { r: true, w: 2 }), txt('parent', 'Père / mère / tuteur', { w: 2 }),
    tel('telephone', 'Téléphone du patient ou des parents'), dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge (ans)', { min: 0, max: 120 }), num('ageMois', 'Âge (mois, si < 1 an)', { min: 0, max: 24 }),
    rad('sexe', 'Sexe', SEXE, { r: true })
  ];
  const audit = () => [
    dat('dateAudit', 'Date de l\u2019audit', { si: on('decesAudite', 'Oui') })
  ];
  const vaccTd = () => sec('Vaccination de la mère (Td / VAT)', [
    rad('vaccTd', 'Mère vaccinée avec le vaccin Td ?', OUI_NON_INC), rad('carteVue', 'Carte de vaccination vue ?', OUI_NON), num('nbDosesTd', 'Nombre de doses reçues', { min: 0, max: 10, si: on('vaccTd', 'Oui') }),
    sel('vaccAvant', 'Vaccin reçu avant l\u2019accouchement', ['À jour', 'Pas à jour', 'Inconnu']),
    dat('dTd1', '1ère dose', { si: { k: 'nbDosesTd', gte: 1 } }), dat('dTd2', '2ème dose', { si: { k: 'nbDosesTd', gte: 2 } }), dat('dTd3', '3ème dose', { si: { k: 'nbDosesTd', gte: 3 } }),
    dat('dTd4', '4ème dose', { si: { k: 'nbDosesTd', gte: 4 } }), dat('dTd5', '5ème dose', { si: { k: 'nbDosesTd', gte: 5 } }), dat('dTdDerniere', 'Dernière dose (si plus de 5)', { si: { k: 'nbDosesTd', gt: 5 } })
  ]);

  // ---- utilitaires de calcul (âge, classification) ----
  const nombre = v => (v === undefined || v === null || v === '' || isNaN(Number(v))) ? null : Number(v);
  function ageAns(d) {
    if (d.dateNaissance && !d.dateEstimee) {
      const ref = d.dateNotification ? new Date(d.dateNotification) : new Date(), b = new Date(d.dateNaissance);
      if (!isNaN(b) && !isNaN(ref)) return Math.max(0, (ref - b) / (365.25 * 864e5));
    }
    const a = nombre(d.ageAns), m = nombre(d.ageMois), j = nombre(d.ageJours);
    if (a === null && m === null && j === null) return null;
    return (a || 0) + (m || 0) / 12 + (j || 0) / 365.25;
  }
  const confirme = c => /^Confirmé|^Polio confirmé|^PVDV/.test(String(c || ''));
  const base = (d, o) => Object.assign({ maladie: '', nom: d.nom || '', sexe: d.sexe || '', ageAns: ageAns(d), statut: 'Suspect', deces: false, decesType: '' }, o);

  const SCHEMAS = {};

  // ==================== 1_BJ — Maladies sous surveillance (fiche générique) ====================
  const MALADIES_GEN = ['Rougeole', 'Fièvre jaune', 'Choléra', 'Shigellose', 'Méningite', 'Intoxication alimentaire', 'Hépatites', 'Fièvre typhoïde', 'Syphilis endémique', 'Noma', 'Dracunculose (ver de Guinée)', 'Lèpre', 'Peste', 'Ulcère de Buruli', 'Pian', 'Zika', 'Anthrax (charbon)', 'Grippe aviaire hautement pathogène', 'COVID-19', 'Varicelle', 'Diphtérie', 'Gale', 'Bilharziose urinaire', 'Autre'];
  const LIGNE_GEN = { 'Rougeole': 'Rougeole', 'Fièvre jaune': 'Fièvre jaune', 'Choléra': 'Choléra', 'Shigellose': 'Shigellose', 'Méningite': 'Méningite', 'Intoxication alimentaire': 'Intoxication alimentaire', 'Hépatites': 'Hépatites', 'Fièvre typhoïde': 'Fièvre typhoïde', 'Noma': 'Noma', 'Dracunculose (ver de Guinée)': 'Ver de Guinée', 'Peste': 'Peste', 'Zika': 'Zika', 'Anthrax (charbon)': 'Charbon bactéridien', 'Grippe aviaire hautement pathogène': 'Grippe (*IAHP_HxNy)', 'COVID-19': 'COVID-19', 'Varicelle': 'Varicelle', 'Diphtérie': 'Diphtérie', 'Gale': 'Gale', 'Bilharziose urinaire': 'Bilharziose urinaire', 'Syphilis endémique': 'Syphilis endémique', 'Lèpre': 'Lèpre', 'Ulcère de Buruli': 'Ulcère de Buruli', 'Pian': 'Pian' };
  const MALADIES_EPI = MALADIES_GEN.filter(m => m !== 'Autre').concat(['Mpox', 'Rage', 'Fièvres hémorragiques virales', 'PFA (poliomyélite)', 'Tétanos néonatal', 'Paludisme']);
  SCHEMAS.maladie = {
    id: 'maladie', code: '1_BJ', court: 'Maladie sous surveillance', titre: 'Notification des maladies sous surveillance', aide: 'Choléra, méningite, rougeole, fièvre jaune, COVID-19, varicelle, diphtérie, gale, bilharziose urinaire… et toute autre maladie non couverte par une fiche spécifique.',
    sections: [
      sec('Maladie notifiée', [sel('maladie', 'Maladie', MALADIES_GEN, { r: true }), txt('maladieAutre', 'Précisez la maladie', { r: true, si: on('maladie', 'Autre') }), sel('typeHepatite', 'Type d\u2019hépatite', ['A', 'B', 'C', 'D', 'E', 'Cirrhose hépatique', 'Indéterminé', 'Autre'], { r: true, si: on('maladie', 'Hépatites') }), txt('typeHepatiteAutre', 'Précisez le type d\u2019hépatite', { r: true, si: on('typeHepatite', 'Autre') })]),
      sec('Identification du patient', identite().reduce((l, c) => l.concat(c.k === 'parent' ? [Object.assign(c, { l: 'Père / mère / tuteur (obligatoire avant 18 ans)', r: mineur })] : c.k === 'telephone' ? [Object.assign(c, { r: true })] : c.k === 'ageMois' ? [c, num('ageJours', 'Âge (jours, si < 1 mois)', { min: 0, max: 31 })] : [c]), []).concat([txt('adresseParents', 'Adresse des parents / tuteurs', { w: 4 })])),
      residenceGen(), toutObligatoire(socio()),
      sec('Histoire de la maladie', [
        dat('dateDebut', 'Date de début des symptômes', { r: true }), dat('dateConsultation', 'Date de consultation', { v: '@today' }),
        mul('signes', 'Signes et symptômes', ['Fièvre', 'Éruption cutanée', 'Diarrhée aqueuse', 'Vomissement', 'Selles sanguinolentes', 'Céphalée', 'Hémorragie', 'Raideur de la nuque', 'Altération de la conscience', 'Bombement de la fontanelle', 'Photophobie', 'Hydrophobie', 'Convulsions', 'Ictère', 'Fatigue intense', 'Nausée', 'Maux de gorge', 'Toux', 'Douleurs abdominales', 'Anorexie', 'Gonflement des ganglions', 'Crachats teintés de sang', 'Lésions cutanées', 'Difficultés respiratoires', 'Autres'], { r: true }),
        txt('signesAutre', 'Autres signes (précisez)', { w: 4, si: { k: 'signes', inclut: 'Autres' } }),
        rad('consultation', 'Type de consultation', ['Externe', 'Hospitalisé'], { r: true }), rad('evolution', 'Évolution', ['Vivant', 'Décédé', 'Inconnu'], { r: true }),
        rad('vaccinal', 'Statut vaccinal', ['Vacciné', 'Non vacciné'], { r: true }), num('nbDoses', 'Nombre de doses', { r: true, min: 0, si: on('vaccinal', 'Vacciné') }), dat('dateDerniereDose', 'Date de la dernière dose', { r: true, si: on('vaccinal', 'Vacciné') }),
        sel('classification', 'Classification finale', ['Suspect', 'Probable', 'Confirmé par le laboratoire', 'Confirmé par lien épidémiologique', 'Confirmé cliniquement'], { r: true, w: 2 })
      ]),
      sec('Prélèvement', [
        mul('prelevements', 'Type de prélèvement', ['Sang', 'Selles', 'LCR', 'Gorge', 'Autre', 'Aucun'], { exclusif: 'Aucun', r: { k: 'maladie', in: ['Rougeole', 'Fièvre jaune', 'Choléra', 'Shigellose', 'Méningite', 'Hépatites'] } }), sel('aspectLcr', 'Aspect du LCR', ['Clair (eau de roche)', 'Opalescent / louche', 'Trouble', 'Purulent', 'Hémorragique', 'Xanthochromique', 'Coagulé ou avec voile fibrineux', 'Autre'], { r: true, si: { k: 'prelevements', inclut: 'LCR' } }), txt('aspectLcrAutre', 'Autre aspect du LCR (précisez)', { si: { k: 'aspectLcr', eq: 'Autre' } }), txt('prelAutre', 'Autre prélèvement (précisez)', { si: { k: 'prelevements', inclut: 'Autre' } }),
        dat('datePrelevement', 'Date de prélèvement', { r: true, si: { k: 'prelevements', sauf: 'Aucun' } }), heu('heurePrelevement', 'Heure de prélèvement', { r: true, si: { k: 'prelevements', sauf: 'Aucun' } }),
        dat('dateEnvoi', 'Date d\u2019envoi du prélèvement (laboratoire de la structure)', { si: on('maladie', 'Méningite') }), heu('heureEnvoi', 'Heure d\u2019envoi', { si: on('maladie', 'Méningite') })
      ]),
      sec('Laboratoire (à remplir par le laboratoire)', [
        dat('labReception', 'Date de réception au laboratoire'), heu('labHeure', 'Heure de réception'), sel('labEchantillon', 'Échantillon', ['Adéquat', 'Non adéquat']), dat('labEnvoiResultats', 'Date d\u2019envoi des résultats vers la ZS'),
        sel('labResultat', 'Résultat', ['Positif', 'Négatif', 'En attente']),
        txt('labAutres', 'Autres résultats', { w: 2 }), dat('labReceptionZS', 'Date de réception des résultats à la ZS'), dat('labEnvoiClinicien', 'Date d\u2019envoi des résultats au clinicien')
      ], { repli: true, si: on('maladie', 'Méningite') })
    ].concat([notificateur()]),
    // Adresse laissée vide : « M/ » suivi du nom de famille du patient, comme sur les autres fiches
    completer: d => { if (!d.adresse && d.nom) d.adresse = 'M/' + String(d.nom).trim().split(/\s+/)[0].toUpperCase(); },
    meta: d => base(d, { maladie: d.maladie === 'Autre' ? (d.maladieAutre || '') : (LIGNE_GEN[d.maladie] || d.maladie || ''), deces: d.evolution === 'Décédé', statut: confirme(d.classification) ? 'Confirmé' : 'Suspect' })
  };

  // ==================== 02_BJ — Autres décès ====================
  const ANT_CHIR = ['Paludisme', 'HTA', 'Asthme', 'Diabète', 'Drépanocytose', 'Tumeur bénigne', 'Cancer', 'IST/VIH/SIDA', 'Affection du foie', 'Affection rénale', 'Affection pulmonaire', 'Affection cardiaque', 'Infection urinaire', 'Thrombose', 'Tuberculose', 'Opéré d\u2019hernie', 'Opéré pour appendicite', 'Césarienne', 'Amputation', 'Chirurgie lourde', 'Autre'];
  SCHEMAS.autres_deces = {
    id: 'autres_deces', code: '02_BJ', court: 'Autre décès', titre: 'Notification des autres décès', aide: 'Tout décès en dehors des décès maternels et néonatals.',
    sections: [
      sec('Identification du défunt', [txt('nom', 'Nom et prénoms du défunt(e)', { r: true, w: 2 }), txt('nomProche', 'Nom d\u2019un parent ou proche', { w: 2 }), tel('telProche', 'Téléphone d\u2019un parent ou proche'), dat('dateDeces', 'Date de décès', { r: true }), dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge au décès (années)', { min: 0, max: 120 }), rad('sexe', 'Sexe', SEXE, { r: true })]),
      residence([txt('zoneSanitaire', 'Zone sanitaire', { v: '@fs.ZoneSigle' }), txt('adresseParent', 'Adresse parent (hameau et maison) — vide : M/nom de famille', { w: 2 })]), socio(),
      notificateur([dat('dateEnquete', 'Date de l\u2019enquête (= notification)', { copie: 'dateNotification' })]),
      sec('Antécédents médico-chirurgicaux', [mul('antecedents', 'Antécédents', ANT_CHIR), txt('antecedentsAutre', 'Autre antécédent (précisez)', { w: 4, si: { k: 'antecedents', inclut: 'Autre' } }),
        mul('autresAnt', 'Autres antécédents', ['Tabagisme', 'Alcoolisme', 'Allergie', 'Traitement chronique', 'Autre']), txt('autresAntPrecise', 'Précisez', { w: 4, si: { k: 'autresAnt', inclut: 'Autre' } })]),
      sec('Information sur la maladie', [dat('dateConsultation', 'Date de consultation'), dat('dateDebutMaladie', 'Date de début de la maladie'), rad('refereSoins', 'Référé pour les soins', OUI_NON), sel('lieuSoins', 'Lieu des soins', ['CS public', 'CS privé', 'HZ', 'CHD', 'CHU', 'Domicile', 'Guérisseur', 'Autres', 'NA'], { si: on('refereSoins', 'Oui') })]),
      sec('Information sur le décès', [heu('heureDeces', 'Heure de décès'), rad('localite', 'Localité', LOCALITE), sel('lieuDeces', 'Lieu du décès', LIEUX),
        F('cim', 'causePrincipale', 'Principale cause du décès (code CIM)', { r: true, w: 2 }), F('cim', 'causeSecondaire', 'Cause secondaire du décès (code CIM)', { w: 2 })]),
      sec('Enquête', [rad('decesConfirme', 'Décès confirmé', OUI_NON), rad('autopsieVerbale', 'Autopsie verbale réalisée', OUI_NON), rad('decesAudite', 'Décès audité', OUI_NON)].concat(audit()))
    ],
    completer: d => {
      d.dateEnquete = d.dateNotification;
      const m = d.nom ? 'M/' + String(d.nom).trim().split(/\s+/)[0].toUpperCase() : '';
      if (!d.adresse) d.adresse = m;
      if (!d.adresseParent) d.adresseParent = d.adresse;
    },
    meta: d => base(d, { nom: d.nom || '', deces: true, decesType: 'autre', statut: 'Confirmé' })
  };

  // 02_BJ : tout est obligatoire, sauf les antécédents, le proche, le GPS et l'adresse des parents
  SCHEMAS.autres_deces.sections.forEach(s => { if (!/^Ant/.test(s.titre)) s.champs.forEach(f => { if (f.k && ['nomProche', 'telProche', 'gps', 'adresse', 'adresseParent', 'causeSecondaire'].indexOf(f.k) === -1) f.r = true; }); });

  // ==================== 3_BJ — Décès maternels ====================
  const R = { r: true }, ACC = ['GU', 'Accouchement prématuré', 'Accouchement à terme'];
  const siAcc = { k: 'issu', in: ACC }, carteOk = { k: 'carteVue', in: ['À jour', 'Pas à jour', 'Oui'] }, ref = v => ({ k: 'femmeReferee', eq: v });
  const enfant = i => {
    const si = { ou: [{ k: 'nbEnfants', gte: i }, [{ k: 'nbEnfants', vide: true }, { k: 'etat' + i, nonVide: true }]] };
    return [sel('etat' + i, 'Enfant ' + i + ' — état', ['Vivant', 'Réanimé en vain', 'Mort-né frais', 'Mort-né macéré'], { r: true, si }), sel('sexe' + i, 'Enfant ' + i + ' — sexe', ['Masculin', 'Féminin', 'Indéterminé'], { r: true, si }), num('poids' + i, 'Enfant ' + i + ' — poids (g)', { r: true, min: 0, si })];
  };
  const dose = i => dat('dTd' + i, (i === 1 ? '1ère' : i + 'ème') + ' dose', { r: true, si: [carteOk, { k: 'nbDosesTd', gte: i }, { k: 'nbDosesTd', moins: 6 }] });
  const residenceMat = () => {
    const s = residenceGen();
    s.titre = 'Résidence de la défunte';
    s.champs.splice(s.champs.length - 1, 0, txt('zoneSanitaire', 'Zone sanitaire (sigle, selon la commune)', { v: '@fs.ZoneSigle' }), txt('adresseParent', 'Adresse des parents (hameau et maison) — vide : M/nom de famille', { w: 2 }));
    return s;
  };
  // Sigle paramétré d'une zone (casse conservée), à défaut son nom
  const sigleZone = z => { try { return JSON.parse(localStorage.getItem('notif_sigles'))[String(z || '').normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '')] || z; } catch (e) { return z; } };
  // Valeurs déduites à l'enregistrement
  const completerMaternel = d => {
    const fr = v => String(v || '').split('-').reverse().join('/');
    const com = Object.keys(typeof DECOUPAGE === 'object' ? DECOUPAGE : {}).find(k => k.replace(/[^A-Z]/g, '') === String(d.comResidence || '').normalize('NFD').toUpperCase().replace(/[^A-Z]/g, ''));
    if (com) { const z = DECOUPAGE[com].z.split('-'); d.zoneSanitaire = sigleZone(DECOUPAGE[com].z); }
    if (!d.adresseParent && d.nom) d.adresseParent = 'M/' + String(d.nom).trim().split(/\s+/)[0].toUpperCase();
    d.dateEnquete = d.dateNotification;
    d.auditNom = d.notifNom; d.auditTitre = d.notifQualif; d.auditTel = d.notifTel;
    const quand = (j, h) => (j ? ', le ' + fr(j) : '') + (h ? ' à ' + h : '');
    if (d.femmeReferee === 'Oui') d.commentaire = 'Femme référée de ' + (d.centreRef || '…') + ' pour ' + (d.diagRef || '…') + quand(d.dateRef, d.heureRef);
    else if (d.femmeReferee === 'Non') d.commentaire = 'Femme venue d’elle-même' + quand(d.dateArrivee, d.heureArrivee);
    else if (d.femmeReferee) delete d.commentaire;
  };
  SCHEMAS.deces_maternel = {
    id: 'deces_maternel', code: '3_BJ', court: 'Décès maternel', titre: 'Notification des décès maternels', aide: 'Décès d\u2019une femme pendant la grossesse, l\u2019accouchement ou le post-partum.',
    completer: completerMaternel,
    sections: [
      sec('Identification de la défunte', [txt('nom', 'Nom et prénoms de la décédée', { r: true, w: 2 }), dat('dateDeces', 'Date de décès', R), dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge au décès (années)', { min: 8, max: 70, r: true }), txt('profession', 'Profession', R), tel('tel', 'Téléphone des parents', R)]),
      residenceMat(),
      notificateur(),
      sec('Antécédents médico-obstétricaux', [mul('antecedents', 'Antécédents', ['Paludisme confirmé', 'HTA', 'Anémie', 'Diabète', 'Autre']), txt('antecedentsAutre', 'Autre (précisez)', { w: 4, si: { k: 'antecedents', inclut: 'Autre' } }),
        num('nbGrossesse', 'Nombre de grossesses (99 = inconnu)', { min: 0 }), num('nbCesarienne', 'Nombre de césariennes', { min: 0 }), num('nbAccouchement', 'Nombre d\u2019accouchements', { min: 0 }), num('nbGemellaire', 'Accouchements gémellaires', { min: 0 }), num('nbAvortement', 'Nombre d\u2019avortements', { min: 0 })]),
      sec('Histoire de la grossesse', [num('nbCpn', 'Nombre de CPN reçues', { min: 0 }), rad('tpi', 'Statut TPI', OUI_NON), num('tpiPrises', 'Nombre de prises TPI', { r: true, min: 0, si: on('tpi', 'Oui') }), txt('structureSuivi', 'Dernière structure de suivi de la grossesse', { w: 2 }),
        sel('issu', 'Issue de la grossesse', ['Avortement', 'GU', 'Accouchement prématuré', 'Accouchement à terme', 'Autre'], R),
        sel('typeAvortement', 'Type d\u2019avortement', ['Spontané', 'Provoqué', 'Sécurisé', 'Inconnu'], { r: true, si: on('issu', 'Avortement') }),
        sel('momentDeces', 'Moment du décès', ['Durant la grossesse', 'Durant l\u2019accouchement', 'Durant le post-partum'], R), sel('modeAccouchement', 'Mode d\u2019accouchement', MODE_ACC, { r: true, si: siAcc })]),
      sec('Vaccination de la mère (Td / VAT)', [rad('vaccTd', 'Mère vaccinée avec le vaccin Td ?', OUI_NON, R),
        rad('carteVue', 'Carte de vaccination vue : statut', ['À jour', 'Pas à jour', 'Inconnu'], { r: true, si: on('vaccTd', 'Oui') }),
        num('nbDosesTd', 'Nombre de doses reçues', { r: true, min: 1, max: 20, si: [on('vaccTd', 'Oui'), carteOk] }),
        rad('vaccAvant', 'Vaccin reçu avant l\u2019accouchement ?', OUI_NON, { r: true, si: on('vaccTd', 'Oui') }),
        dose(1), dose(2), dose(3), dose(4), dose(5), dat('dTdDerniere', 'Date de la dernière dose', { r: true, si: [carteOk, { k: 'nbDosesTd', gt: 5 }] })]),
      sec('Information sur l\u2019accouchement', [dat('dateAccouchement', 'Date de l\u2019accouchement', R), heu('heureAccouchement', 'Heure de l\u2019accouchement', R), sel('lieuAccouchement', 'Lieu d\u2019accouchement', LIEUX, R),
        num('dureeTravail', 'Durée du travail (heures)', { r: true, min: 0 }), sel('nbEnfants', 'Nombre d\u2019enfants', ['1', '2', '3', '4'], R)].concat(enfant(1), enfant(2), enfant(3), enfant(4)), { si: siAcc }),
      sec('Référence', [sel('femmeReferee', 'Femme référée', OUI_NON_INC, R),
        txt('centreRef', 'Centre qui a référé', { r: true, si: ref('Oui') }), txt('diagRef', 'Diagnostic de référence', { r: true, si: ref('Oui') }), dat('dateRef', 'Date de référence', { r: true, si: ref('Oui') }), heu('heureRef', 'Heure de référence', { r: true, si: ref('Oui') }),
        dat('dateArrivee', 'Date d\u2019arrivée', { r: true, si: ref('Non') }), heu('heureArrivee', 'Heure d\u2019arrivée', { r: true, si: ref('Non') })]),
      sec('Information sur le décès', [heu('heureDeces', 'Heure de décès', R), rad('localite', 'Localité', LOCALITE, R), sel('lieuDeces', 'Lieu du décès', LIEUX, R),
        sel('causePrincipale', 'Cause principale du décès', ['Hémorragie', 'Infection', 'HTA et complication', 'Anémie', 'Paludisme', 'SIDA', 'Dystocie', 'Inconnu', 'Autre'], R), txt('causePrecision', 'Autre cause (précisez)', { r: true, si: on('causePrincipale', 'Autre') }), txt('causeSecondaire', 'Cause secondaire du décès')]),
      sec('Enquête', [rad('decesConfirme', 'Décès confirmé', OUI_NON), rad('enqueteSociale', 'Enquête sociale', OUI_NON), rad('decesAudite', 'Décès audité', OUI_NON), dat('dateAudit', 'Date de l\u2019audit', { r: true, si: on('decesAudite', 'Oui') })])
    ],
    meta: d => base(d, { sexe: 'F', deces: true, decesType: 'maternel', statut: 'Confirmé' })
  };

  // ==================== 4_BJ — Décès néonatals ====================
  const PROVENANCE = ['Référé d’un centre', 'Amené par les parents', 'Né dans le centre'];
  const refN = { k: 'provenance', eq: PROVENANCE[0] };
  const residenceNeo = () => { const s = residenceMat(); s.titre = 'Résidence du cas'; s.champs.find(c => c.k === 'adresseParent').l = 'Adresse des parents (hameau et maison) — vide : M/nom de famille de la mère'; s.champs = s.champs.filter(c => c.k !== 'adresse'); s.champs.forEach(c => { if (['arrondissement', 'village'].indexOf(c.k) !== -1) c.r = true; }); return s; };
  // Valeurs déduites à l'enregistrement
  const completerNeonatal = d => {
    const fr = v => String(v || '').split('-').reverse().join('/');
    const com = Object.keys(typeof DECOUPAGE === 'object' ? DECOUPAGE : {}).find(k => k.replace(/[^A-Z]/g, '') === String(d.comResidence || '').normalize('NFD').toUpperCase().replace(/[^A-Z]/g, ''));
    if (com) { const z = DECOUPAGE[com].z.split('-'); d.zoneSanitaire = sigleZone(DECOUPAGE[com].z); }
    if (!d.adresseParent && d.nomMere) d.adresseParent = 'M/' + String(d.nomMere).trim().split(/\s+/)[0].toUpperCase();
    if (!d.nom && d.nomMere) d.nom = 'Bébé ' + String(d.nomMere).trim().split(/\s+/)[0].toUpperCase();
    d.dateEnquete = d.dateNotification;
    d.auditNom = d.notifNom; d.auditTitre = d.notifQualif; d.auditTel = d.notifTel;
    if (d.provenance === PROVENANCE[0]) d.commentaire = 'Enfant référé de ' + (d.centreRef || '…') + (d.diagRef ? ' pour ' + d.diagRef : '') + (d.dateRef ? ', le ' + fr(d.dateRef) : '') + (d.heureRef ? ' à ' + d.heureRef : '');
    else if (d.provenance === PROVENANCE[1]) d.commentaire = 'Enfant amené directement par les parents';
    else if (d.provenance) d.commentaire = 'Enfant né dans le centre';
  };
  SCHEMAS.deces_neonatal = {
    id: 'deces_neonatal', code: '4_BJ', court: 'Décès néonatal', titre: 'Notification des décès néonatals', aide: 'Décès d\u2019un nouveau-né de 0 à 28 jours.',
    completer: completerNeonatal,
    sections: [
      sec('Identification', [txt('nomMere', 'Nom et prénoms de la mère', { r: true, w: 2 }), txt('nom', 'Nom de l\u2019enfant (« Bébé » + nom de famille s’il n’en a pas)', { w: 2 }), dat('dateDeces', 'Date de décès', R), dat('dateNaissance', 'Date de naissance', R), num('ageJours', 'Âge au jour du décès (jours)', { min: 0, max: 28, r: true }), tel('tel', 'Téléphone des parents', R)]),
      residenceNeo(),
      notificateur(),
      sec('Information sur l\u2019accouchement', [dat('dateAccouchement', 'Date de l\u2019accouchement', R), heu('heureAccouchement', 'Heure de l\u2019accouchement', R), sel('lieuAccouchement', 'Lieu d\u2019accouchement', LIEUX, R), sel('modeAccouchement', 'Mode d\u2019accouchement', MODE_ACC, R),
        sel('mereReferee', 'Mère référée', OUI_NON_INC, R), num('dureeTravail', 'Durée du travail (heures)', { r: true, min: 0 }), sel('etatNaissance', 'État de l\u2019enfant à la naissance', ['A crié', 'Réanimé'], R), sel('sexeEnfant', 'Sexe de l\u2019enfant', ['Masculin', 'Féminin', 'Indéterminé'], R), num('poids', 'Poids de l\u2019enfant (g)', { r: true, min: 0 })]),
      sec('Information sur le décès', [heu('heureDeces', 'Heure de décès', R), rad('localite', 'Localité', LOCALITE, R), sel('lieuDeces', 'Lieu du décès', LIEUX, R),
        sel('causePrincipale', 'Cause principale du décès', ['Asphyxie', 'Infection', 'Prématurité', 'Hypotrophie', 'Ictère', 'Malformation congénitale', 'Inconnu', 'Autre'], R), txt('causePrecision', 'Autre cause (précisez)', { r: true, si: on('causePrincipale', 'Autre') }),
        txt('causeSecondaire', 'Cause secondaire du décès'), sel('momentDeces', 'Moment du décès', ['J0–J3', 'J4–J7', 'J8–J28'], R), rad('gemellaire', 'Grossesse gémellaire ?', OUI_NON, R), num('rangGemellaire', 'Rang de l\u2019enfant', { r: true, min: 1, si: on('gemellaire', 'Oui') })]),
      sec('Commentaire (facultatif)', [sel('provenance', 'Provenance de l\u2019enfant', PROVENANCE), txt('centreRef', 'Centre qui a référé', { si: refN }), txt('diagRef', 'Diagnostic de référence', { si: refN }), dat('dateRef', 'Date de référence', { si: refN }), heu('heureRef', 'Heure de référence', { si: refN }), txt('commentaire', 'Commentaire libre', { w: 4, si: { k: 'provenance', vide: true } })]),
      sec('Enquête', [rad('decesConfirme', 'Décès confirmé', OUI_NON, R), rad('enqueteSociale', 'Enquête sociale faite', OUI_NON, R), rad('decesAudite', 'Décès audité', OUI_NON, R), dat('dateAudit', 'Date de l\u2019audit', { r: true, si: on('decesAudite', 'Oui') })])
    ],
    meta: d => base(d, { sexe: d.sexeEnfant === 'Masculin' ? 'M' : d.sexeEnfant === 'Féminin' ? 'F' : '', ageAns: nombre(d.ageJours) !== null ? nombre(d.ageJours) / 365.25 : 0, deces: true, decesType: 'neonatal', statut: 'Confirmé' })
  };

  // ==================== 05_BJ — Fièvres hémorragiques virales ====================
  const FHV_TYPES = ['Fièvre de Lassa', 'Ebola', 'Marburg', 'Dengue', 'Chikungunya', 'Zika', 'Crimée-Congo', 'Fièvre de la vallée du Rift', 'West Nile', 'Autre FHV', 'À déterminer'];
  const LIGNE_FHV = { 'Fièvre de Lassa': 'Fièvre Lassa', 'Ebola': 'Fièvre Ebola', 'Marburg': 'Fièvre Marburg', 'Dengue': 'Dengue', 'Chikungunya': 'Chikungunya', 'Zika': 'Zika' };
  const VIRUS = ['Dengue virus', 'Zika virus', 'Chikungunya virus', 'Lassa virus', 'Rift Valley virus', 'West Nile virus', 'Crimée-Congo', 'Fièvre jaune', 'Ebola', 'Marburg', 'Autre'];
  const LIENS = ['Père', 'Mère', 'Fils', 'Fille', 'Frère', 'Sœur', 'Oncle', 'Tante', 'Mari', 'Femme', 'Voisin', 'Autre'];
  const TYPES_CONTACT = ['Contact physique', 'Liquides biologiques', 'Salive', 'Sueur', 'Rapport sexuel', 'Même linge ou serviettes', 'Soins au malade', 'Manipulation du corps (décès)', 'Autre'];
  const HORS_BENIN = 'Autre lieu (hors Bénin)';
  const communes = () => (typeof GEO_BENIN === 'object' ? GEO_BENIN.reduce((l, d) => l.concat(d.c), []).sort() : []);
  const AU_LABO = { k: 'labHopital', ne: 'Oui' };   // à l'hôpital, ces rubriques sont remplies par le laboratoire
  const ouinon = (k, l, opts) => F('ouinon', k, l, { o: opts, r: true, w: 4 });
  const autre = (k, source, val, l) => txt(k, l, { r: true, w: 2, si: { k: source, inclut: val } });
  const residenceFhv = () => {
    const s = residenceGen();
    s.titre = 'Lieu de travail et résidence du cas';
    s.champs = s.champs.filter(c => c.k !== 'adresse');
    s.champs.forEach(c => { if (['village', 'arrondissement'].indexOf(c.k) !== -1) c.r = true; if (c.k === 'village') c.l = 'Ville / village'; if (c.k === 'milieu') c.o = ['Urbain', 'Rural', 'Autres']; });
    const i = s.champs.findIndex(c => c.k === 'village');
    s.champs.splice(i + 1, 0, txt('hameau', 'Quartier / hameau (vide : ville / village)'));
    s.champs.splice(s.champs.findIndex(c => c.k === 'milieu') + 1, 0, txt('milieuAutre', 'Autre milieu (ex. périurbain)', { r: true, si: on('milieu', 'Autres') }));
    s.champs.unshift(txt('lieuTravail', 'Lieu de travail / activité', { r: true, w: 2 }), txt('quartierTravail', 'Quartier (lieu de travail)', { r: true, w: 2 }));
    return s;
  };
  SCHEMAS.fhv = {
    id: 'fhv', code: '05_BJ', court: 'Fièvre hémorragique virale', titre: 'Notification des fièvres hémorragiques virales', aide: 'Lassa, Ebola, Marburg, dengue, chikungunya… (ne concerne pas la fièvre jaune : utilisez la fiche « Maladie sous surveillance »).',
    sections: [
      sec('Informations générales', [dat('dateConsultation', 'Date de consultation', { r: true, v: '@today' }), sel('typeAdmission', 'Type d\u2019admission', ['Non référé', 'Référé/évacué'], { r: true }), txt('fsOrigine', 'Formation sanitaire d\u2019origine', { r: true, w: 2, si: on('typeAdmission', 'Référé/évacué') })]),
      sec('Identification du patient', [txt('nom', 'Nom', { r: true }), txt('prenoms', 'Prénom(s)', { r: true }), dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge (ans)', { min: 0, max: 120 }), num('ageMois', 'Âge (mois, si < 1 an)', { min: 0, max: 11 }), rad('sexe', 'Sexe', SEXE, { r: true }),
        rad('grossesse', 'Notion de grossesse / avortement récent ou en cours', OUI_NON, { r: true, si: on('sexe', 'F') })]),
      toutObligatoire(socio()),
      residenceFhv(),
      sec('Parent ou tuteur (obligatoire avant 18 ans)', [txt('parent', 'Nom et prénom(s) d\u2019un parent ou du tuteur', { r: mineur, w: 2 }), tel('telephone', 'Téléphone du patient ou des parents', { r: mineur }), tel('telephone2', 'Autre numéro')]),
      sec('Renseignements fournis par', [txt('renseignePar', 'Nom et prénom', { r: true, w: 2 }), tel('renseigneTel', 'Téléphone', { r: true }), sel('renseigneLien', 'Lien de parenté avec le patient', LIENS, { r: true }), txt('renseigneLienAutre', 'Autre lien (précisez)', { r: true, si: on('renseigneLien', 'Autre') })]),
      sec('Circuit du patient (facultatif)', [txt('guerisseur', 'Guérisseur : nom et prénom', { w: 2 }), txt('guerisseurAdresse', 'Adresse du guérisseur'), tel('guerisseurTel', 'Téléphone du guérisseur'), txt('centre1', 'Centre de santé 1'), txt('centre2', 'Centre de santé 2'), txt('centre3', 'Centre de santé 3')]),
      sec('Informations cliniques', [dat('dateDebut', 'Date de début des signes', { r: true }), num('temperature', 'Température (°C)', { r: true, step: 0.1, min: 30, max: 45 }), num('pouls', 'Pouls (/min)', { r: true, min: 0 }), txt('tension', 'Tension artérielle (mmHg)'), num('frequenceResp', 'Fréquence respiratoire (/min)', { min: 0 })]),
      sec('Symptômes', [ouinon('symptomes', 'Symptômes', ['Fièvre aiguë ≤ 7 jours', 'Céphalées / douleur rétro-orbitaire', 'Douleurs thoraciques', 'Myalgies / arthralgies', 'Nausées / vomissements', 'Diarrhées', 'Anorexie', 'Leucopénie', 'Toux', 'Difficultés à respirer', 'Difficulté à avaler / mal de gorge', 'Conjonctivite (œil rouge)', 'Éruptions cutanées', 'Hoquet', 'Saignements mineurs', 'Pétéchies', 'Autre']), autre('symptomesAutre', 'symptomes', 'Autre', 'Autre symptôme (précisez)')]),
      sec('Signes d\u2019alerte', [ouinon('alertes', 'Signes d\u2019alerte', ['Douleur abdominale intense', 'Vomissements persistants', 'OMI / ascite / pleurésie', 'Asthénie / léthargie', 'Hypotension orthostatique', 'Hépatomégalie (> 2 cm)', 'Saignements des muqueuses', 'Autre']), autre('alertesAutre', 'alertes', 'Autre', 'Autre signe d\u2019alerte (précisez)')]),
      sec('Signes de gravité', [ouinon('gravite', 'Signes de gravité', ['Choc', 'Oligo-anurie', 'Trouble de la conscience', 'Ictère', 'Saignements sévères', 'Détresse respiratoire', 'Transaminases > 1000', 'Autres atteintes organiques']), autre('graviteAutre', 'gravite', 'Autres atteintes organiques', 'Autre atteinte organique (précisez)')]),
      sec('Saignements', [ouinon('saignements', 'Saignements', ['Gencives', 'Sites d\u2019injection', 'Nez', 'Selles rouges ou noires', 'Vomissements sanglants', 'Vomissements noirâtres', 'Toux sanglante', 'Vaginaux hors règles', 'Hématome / pétéchies / purpura', 'Sang dans les urines', 'Autres']), autre('saignementsAutre', 'saignements', 'Autres', 'Autre signe hémorragique (précisez)')]),
      sec('Type de fièvre hémorragique virale', [sel('typeFhv', 'Type de FHV (suspecté)', FHV_TYPES, { r: true, w: 2 }), txt('typeFhvAutre', 'Autre FHV (précisez)', { r: true, si: on('typeFhv', 'Autre FHV') })]),
      sec('Antécédents (21 derniers jours avant les symptômes)', [rad('voyage', 'Voyage', OUI_NON, { r: true }), sel('voyageLieu', 'Lieu du voyage (commune)', communes().concat([HORS_BENIN]), { r: true, si: on('voyage', 'Oui') }), txt('voyageLieuAutre', 'Lieu hors du Bénin (précisez)', { r: true, si: on('voyageLieu', HORS_BENIN) }),
        rad('contactCadavre', 'Contact avec excrétas ou cadavres', OUI_NON, { r: true }), rad('contactAnimaux', 'Contact avec animaux (moutons, chèvres, bœufs, chameaux, rongeurs)', OUI_NON, { r: true }),
        rad('vaccFhv', 'Vacciné contre les FHV', OUI_NON, { r: true }), dat('vaccFhvDate', 'Date de vaccination', { r: true, si: on('vaccFhv', 'Oui') }), mul('vaccFhvTypes', 'Vacciné contre quelle(s) FHV', FHV_TYPES.filter(t => t !== 'À déterminer'), { r: true, si: on('vaccFhv', 'Oui') }), num('nbContacts', 'Nombre total de contacts recensés', { r: true, min: 0 })]),
      sec('Évolution du cas', [sel('priseEnCharge', 'Mode de prise en charge', ['Ambulatoire', 'Hospitalisé', 'Référé/évacué'], { r: true }), txt('centreRefere', 'Centre vers lequel le patient est référé', { r: true, w: 2, si: on('priseEnCharge', 'Référé/évacué') }), dat('dateHospit', 'Date d\u2019hospitalisation', { r: true, si: on('priseEnCharge', 'Hospitalisé') }), rad('evolution', 'Évolution du patient', ['Vivant', 'Décédé', 'Inconnu'], { r: true }),
        dat('dateDeces', 'Date du décès', { r: true, si: on('evolution', 'Décédé') }), heu('heureDeces', 'Heure du décès', { r: true, si: on('evolution', 'Décédé') }), rad('enterrement', 'Enterrement déjà fait', OUI_NON, { r: true, si: on('evolution', 'Décédé') }), txt('lieuEnterrement', 'Lieu d\u2019enterrement', { r: true, si: [on('evolution', 'Décédé'), on('enterrement', 'Oui')] })]),
      sec('Informations biologiques (laboratoire du centre)', [rad('testPalu', 'Test du paludisme réalisé', OUI_NON, { r: AU_LABO }), dat('dateTestPalu', 'Date du test', { r: AU_LABO, si: on('testPalu', 'Oui') }), rad('typeTestPalu', 'Test(s) effectué(s)', ['TDR', 'Goutte épaisse', 'Les deux'], { r: AU_LABO, w: 2, si: on('testPalu', 'Oui') }), sel('tdrPalu', 'Résultat du TDR paludisme', ['Pos', 'Nég'], { r: AU_LABO, si: [on('testPalu', 'Oui'), { k: 'typeTestPalu', in: ['TDR', 'Les deux'] }] }), sel('gePalu', 'Résultat de la goutte épaisse', ['Pos', 'Nég'], { r: AU_LABO, si: [on('testPalu', 'Oui'), { k: 'typeTestPalu', in: ['Goutte épaisse', 'Les deux'] }] }),
        rad('tdrDengue', 'TDR dengue réalisé', OUI_NON, { r: AU_LABO }), dat('dateTdrDengue', 'Date du TDR dengue', { r: AU_LABO, si: on('tdrDengue', 'Oui') }), sel('marqueTdr', 'Marque du TDR', ['SD BIOLINE Dengue Duo', 'Cypress diagnostic Duo dengue', 'Autre'], { r: AU_LABO, si: on('tdrDengue', 'Oui') }), txt('marqueTdrAutre', 'Autre marque (précisez)', { r: AU_LABO, si: [on('tdrDengue', 'Oui'), on('marqueTdr', 'Autre')] }),
        sel('ns1', 'NS1', ['Pos', 'Nég'], { r: AU_LABO, si: on('tdrDengue', 'Oui') }), sel('igm', 'IgM', ['Pos', 'Nég'], { r: AU_LABO, si: on('tdrDengue', 'Oui') }), sel('igg', 'IgG', ['Pos', 'Nég'], { r: AU_LABO, si: on('tdrDengue', 'Oui') })]),
      // Cette fiche ne demande ni la qualification ni le cachet de l'agent
      (s => Object.assign(s, { champs: s.champs.filter(c => c.k !== 'notifQualif') }))(notificateur([dat('dateReceptionFiche', 'Date de réception de la fiche (= notification)', { copie: 'dateNotification' })])),
      sec('Envoi des échantillons au LNFHV (laboratoire)', [dat('dateEnvoi', 'Date d\u2019envoi'), heu('heureEnvoi', 'Heure d\u2019envoi')]),
      sec('Liste des contacts', [F('contacts', 'contacts', 'Contacts du cas', { w: 4, liens: LIENS, types: TYPES_CONTACT })])
    ],
    completer: d => {
      d.dateReceptionFiche = d.dateNotification;
      if (!d.hameau && d.village) d.hameau = d.village;
      if (d.contacts && d.contacts.length) d.nbContacts = d.contacts.length;
    },
    meta: d => base(d, { nom: ((d.nom || '') + ' ' + (d.prenoms || '')).trim(), maladie: LIGNE_FHV[d.typeFhv] || 'Autres', deces: d.evolution === 'Décédé', statut: 'Suspect' })
  };

  // ==================== 06_BJ — Tétanos néonatal ====================
  const OUI_NON_99 = ['Oui', 'Non', 'Inconnu'];
  SCHEMAS.tetanos_neonatal = {
    id: 'tetanos_neonatal', code: '06_BJ', court: 'Tétanos néonatal', titre: 'Investigation d\u2019un cas de tétanos néonatal', aide: 'Un cas = un nouveau-né qui a pleuré et sucé normalement les 2 premiers jours puis a présenté raideur ou spasmes entre 3 et 28 jours.',
    sections: [
      sec('Identification', [txt('nom', 'Nom du patient', { r: true, w: 2 }), rad('sexe', 'Sexe', SEXE, { r: true }), txt('mere', 'Mère', { w: 2 }), txt('pere', 'Père'), tel('tel', 'Téléphone'), txt('zoneSanitaire', 'Zone sanitaire', { v: '@fs.ZoneSigle' }),
        F('geoDep', 'depResidence', 'Département', { r: true, v: '@fs.Departement' }), F('geoCom', 'comResidence', 'Commune', { r: true, dep: 'depResidence', v: '@fs.Commune' }), txt('ville', 'Ville'), txt('village', 'Village / quartier'), txt('fsProche', 'Formation sanitaire la plus proche du village'), txt('adresse', 'Adresse', { w: 2 }), gps()]),
      notificateur([dat('dateEnquete', 'Date d\u2019enquête')]),
      vaccTd(),
      sec('Naissance de l\u2019enfant', [dat('dateNaissance', 'Date de naissance', { r: true }), rad('soinsGrossesse', 'La mère a reçu des soins pendant la grossesse', OUI_NON_99), num('nbVisitesPrenatales', 'Nombre de visites prénatales', { min: 0 }), rad('sageFemme', 'Présence d\u2019une sage-femme pendant l\u2019accouchement', OUI_NON_99), txt('sageFemmeNom', 'Nom de la sage-femme', { si: on('sageFemme', 'Oui') }),
        rad('infirmier', 'Présence d\u2019une infirmière / d\u2019un médecin', OUI_NON_99),
        sel('lieuNaissance', 'Lieu de la naissance', ['Hôpital', 'Centre de santé', 'Domicile (personne qualifiée présente)', 'Domicile (aide non qualifiée)', 'Domicile (sans aide)', 'Inconnu'], { w: 2 }), txt('naissanceCs', 'Nom du centre de santé', { si: on('lieuNaissance', 'Centre de santé') }),
        rad('lameSterile', 'Cordon coupé avec une lame stérile', OUI_NON_99), rad('soinsCordon', 'Soins du cordon', OUI_NON_99), txt('soinsCordonDecrire', 'Décrire les soins du cordon (quoi, où)', { w: 2, si: on('soinsCordon', 'Oui') })]),
      sec('Histoire clinique', [rad('cri', 'Cri et succion normaux les 2 premiers jours', OUI_NON_99), rad('arretSuccion', 'Arrêt de la succion après 2 jours', OUI_NON_99), rad('dosArche', 'Dos arqué', OUI_NON_99), rad('raideur', 'Raideur', OUI_NON_99), rad('spasmes', 'Spasmes ou convulsions', OUI_NON_99), rad('complications', 'Complications', OUI_NON_99),
        dat('dateDebut', 'Date de début des symptômes', { r: true }), num('ageDebutJours', 'Âge au début de la maladie (jours)', { min: 0 }), rad('decede', 'L\u2019enfant est-il décédé ?', OUI_NON_99, { r: true }), num('ageDecesJours', 'Âge au décès (jours)', { min: 0, si: on('decede', 'Oui') }), txt('autresSignes', 'Autres signes (précisez)', { w: 2 })]),
      sec('Traitement', [rad('opd', 'Vu en ambulatoire (OPD)', OUI_NON_99), rad('admis', 'Admis', OUI_NON_99), dat('dateAdmission', 'Date d\u2019admission'), txt('numDossier', 'Numéro du dossier médical'), txt('fsTraitement', 'Nom de la formation sanitaire'), txt('commentaires', 'Commentaires', { w: 4 })]),
      sec('Réponse', [rad('tdApres', 'La mère a-t-elle reçu une dose de Td dans les 3 mois suivant la déclaration ?', OUI_NON_99, { w: 2 }), dat('dateReponse', 'Date de réponse'), rad('immunSuppl', 'Immunisations supplémentaires dans la localité du cas', OUI_NON_99, { w: 2 }), txt('reponseDetails', 'Détails de la réponse', { w: 2 })]),
      sec('Classification et investigateur', [sel('classification', 'Classification finale du cas', ['Suspect', 'Confirmé', 'Écarté'], { r: true, v: 'Suspect' }), txt('enqNom', 'Investigateur : nom', { v: '@user.nom' }), txt('enqTitre', 'Titre', { v: '@user.titre' }), txt('enqStructure', 'Centre de santé', { v: '@fs.Nom' }), txt('enqAdresse', 'Adresse', { v: '@user.adresse' }), tel('enqTel', 'Téléphone', { v: '@user.tel' })])
    ],
    meta: d => base(d, { maladie: 'Tétanos néonatal', ageAns: nombre(d.ageDebutJours) !== null ? nombre(d.ageDebutJours) / 365.25 : 0, deces: d.decede === 'Oui', statut: d.classification === 'Écarté' ? 'Exclu' : d.classification === 'Confirmé' ? 'Confirmé' : 'Suspect' })
  };

  // ==================== 07_BJ — Mpox ====================
  const SYM_MPOX = [['fievre', 'Fièvre'], ['eruption', 'Éruptions cutanées'], ['cephalees', 'Céphalées'], ['lymphadenopathie', 'Lymphadénopathie'], ['myalgie', 'Myalgie'], ['asthenie', 'Asthénie / fatigue']];
  const champsMpox = [];
  SYM_MPOX.forEach(s => { champsMpox.push(rad(s[0], s[1], OUI_NON), dat(s[0] + 'Date', s[1] + ' : date de début', { si: on(s[0], 'Oui') })); });
  SCHEMAS.mpox = {
    id: 'mpox', code: '07_BJ', court: 'Mpox', titre: 'Notification des cas de Mpox', aide: 'Cas suspect, probable ou confirmé de variole du singe.',
    sections: [
      sec('Consultation', [dat('dateConsultation', 'Date de consultation'), sel('secteurFs', 'Type de formation sanitaire', ['Public', 'Privé', 'Confessionnel'])]),
      sec('Identification du patient', [txt('nom', 'Nom du patient', { r: true }), txt('prenoms', 'Prénoms du patient', { r: true }), tel('telephone', 'Téléphone'), dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge (années)', { r: true, min: 0, max: 120 }), rad('sexe', 'Sexe', SEXE, { r: true })]),
      residence(), socio({ niveau: ['Aucun', 'Primaire', 'Secondaire', 'Supérieur', 'Alphabétisé'] }),
      sec('Voyage', [rad('voyage', 'Séjour dans un pays ou une zone à risque (3 semaines avant les symptômes)', OUI_NON, { w: 2 }), txt('voyagePays', 'Pays visité', { si: on('voyage', 'Oui') }), dat('voyageDate', 'Date de visite du dernier pays', { si: on('voyage', 'Oui') })]),
      sec('Description des symptômes', champsMpox.concat([txt('autresSymptomes', 'Autres symptômes (précisez)', { w: 3 }), dat('autresSymptomesDate', 'Date de début', { si: { k: 'autresSymptomes', nonVide: true } }), rad('partenaires', 'Partenaires sexuels multiples ou anonymes', OUI_NON), rad('vaccMpox', 'Vaccination contre la variole du singe', OUI_NON), num('vaccDoses', 'Nombre de doses', { min: 0, si: on('vaccMpox', 'Oui') }), dat('vaccDerniere', 'Date de la dernière dose', { si: on('vaccMpox', 'Oui') })])),
      sec('Prélèvement et laboratoire', [rad('prelevement', 'Prélèvement biologique', OUI_NON), dat('datePrelevement', 'Date du prélèvement', { si: on('prelevement', 'Oui') }), mul('prelType', 'Type de prélèvement', ['Sang', 'Écouvillonnage des lésions'], { unique: true, si: on('prelevement', 'Oui') }), dat('dateEnvoi', 'Date d\u2019envoi de l\u2019échantillon', { si: on('prelevement', 'Oui') }),
        dat('dateReceptionLabo', 'Date de réception au laboratoire', { si: on('prelevement', 'Oui') }), sel('typeTest', 'Type de test', ['PCR', 'Sérologie', 'Les deux'], { si: on('prelevement', 'Oui') }), sel('resPcr', 'Résultat PCR', ['Positif', 'Négatif', 'Indéterminé'], { si: on('prelevement', 'Oui') }), sel('resSero', 'Résultat sérologie', ['Positif', 'Négatif', 'Indéterminé'], { si: on('prelevement', 'Oui') }), dat('dateResultat', 'Date de réception du résultat', { si: on('prelevement', 'Oui') })]),
      sec('Classification', [sel('classification', 'Classification', ['Suspect', 'Probable', 'Confirmé'], { r: true }), sel('gravite', 'Gravité de la maladie', ['Légère', 'Modérée', 'Grave']), rad('hospitalisation', 'Hospitalisation', OUI_NON), rad('complications', 'Complications', OUI_NON), txt('complicationsPrecise', 'Complications (précisez)', { w: 2, si: on('complications', 'Oui') }), dat('complicationsDate', 'Date d\u2019apparition', { si: on('complications', 'Oui') }), rad('evolution', 'Issue de la maladie', ['Vivant', 'Décédé', 'Perdu de vue'], { r: true })]),
      notificateur()
    ],
    meta: d => base(d, { maladie: 'Mpox', deces: d.evolution === 'Décédé', statut: d.classification === 'Confirmé' ? 'Confirmé' : 'Suspect' })
  };

  // ==================== 08_BJ — Rage / morsure ====================
  const lignePositif = d => [d.elisaResultat, d.pcrResultat, d.autreTestResultat].indexOf('Positif') !== -1;
  SCHEMAS.rage = {
    id: 'rage', code: '08_BJ', court: 'Rage / morsure', titre: 'Notification de la rage et des morsures', aide: 'Morsure, griffure ou léchage par un animal ; cas de rage humaine ; envenimation (serpent, insectes).',
    sections: [
      sec('Type de notification', [sel('typeCas', 'Que notifiez-vous ?', ['Morsure / exposition (sans signe de rage)', 'Cas de rage humaine (signes de rage)'], { r: true, w: 2 })]),
      sec('Identification du patient', identite('Prénom(s) et nom du patient').concat([F('select', 'fsProche', 'Formation sanitaire la plus proche (publique)', { w: 2, o: [], src: 'fsProches' })])), residence(), socio(),
      sec('Histoire de la maladie', [dat('dateExposition', 'Date d\u2019exposition (morsure, griffure, léchage)', { r: true }), dat('dateDebut', 'Date de début des symptômes', { si: on('typeCas', 'Cas de rage humaine (signes de rage)') }), dat('dateConsultation', 'Date de consultation'),
        mul('localisation', 'Localisation de la morsure', ['Tête et cou', 'Tronc', 'Membres thoraciques', 'Membres pelviens']),
        mul('priseEnCharge', 'Prise en charge à l\u2019exposition', ['Soins locaux', 'Sérum antirabique', 'Vaccin antirabique', 'Sérum antitétanique', 'Autre traitement', 'Aucune']), txt('priseEnChargeAutre', 'Autre traitement (précisez)', { w: 4, si: { k: 'priseEnCharge', inclut: 'Autre traitement' } }),
        mul('symptomes', 'Symptômes présentés si rage', ['Fièvre', 'Hallucinations', 'Agitation', 'Comportements agressifs', 'Peur de l\u2019eau', 'Céphalée', 'Faiblesse musculaire', 'Paralysie grave', 'Altération de la conscience', 'Coma', 'Salivation excessive', 'Photophobie', 'Pupille dilatée', 'Anxiété', 'Irritation', 'Perte d\u2019appétit', 'Autres'], { si: on('typeCas', 'Cas de rage humaine (signes de rage)') }),
        txt('symptomesAutres', 'Autres symptômes (précisez)', { w: 4, si: [on('typeCas', 'Cas de rage humaine (signes de rage)'), { k: 'symptomes', inclut: 'Autres' }] }),
        rad('consultation', 'Type de consultation', ['Externe', 'Hospitalisé']), rad('evolution', 'Évolution', ['Vivant', 'Décédé', 'Inconnu'], { r: true })]),
      sec('Animal', [sel('animal', 'Nature de l\u2019animal', ['Chien', 'Chat', 'Singe', 'Serpent', 'Scorpion', 'Insectes', 'Autre'], { r: true }), txt('animalAutre', 'Autre animal (précisez)', { si: on('animal', 'Autre') }), rad('animalVacc', 'Animal vacciné', OUI_NON), num('animalDoses', 'Nombre de doses', { min: 0, si: on('animalVacc', 'Oui') }), dat('animalDerniereDose', 'Date de la dernière dose', { si: on('animalVacc', 'Oui') }),
        rad('animalIsole', 'Animal isolé', OUI_NON), rad('animalType', 'Animal', ['À domicile', 'Errant']), rad('animalDevenir', 'Devenir de l\u2019animal', ['Vivant', 'Décédé', 'Inconnu']), rad('animalTraite', 'Si vivant, a-t-il été traité ?', OUI_NON, { si: on('animalDevenir', 'Vivant') })]),
      notificateur(),
      sec('Prélèvement et laboratoire', [mul('prelevements', 'Type de prélèvement', ['Sang', 'Selles', 'Tête de l\u2019animal', 'Cerveau de l\u2019animal'], { unique: true }), dat('datePrelevement', 'Date de prélèvement', { r: true, si: { k: 'prelevements', nonVide: true } }), heu('heurePrelevement', 'Heure de prélèvement', { si: { k: 'prelevements', nonVide: true } }), dat('dateEnvoi', 'Date d\u2019envoi au laboratoire de santé animale', { si: { k: 'prelevements', nonVide: true } }), heu('heureEnvoi', 'Heure d\u2019envoi', { si: { k: 'prelevements', nonVide: true } })], { repli: true })
    ],
    completer: d => {
      if (d.village) d.quartier = d.village;
      if (Array.isArray(d.priseEnCharge) && d.priseEnCharge.length > 1) d.priseEnCharge = d.priseEnCharge.filter(x => x !== 'Aucune');
      if (!d.adresse && d.nom) d.adresse = 'M/' + String(d.nom).trim().split(/\s+/)[0].toUpperCase();
    },
    meta: d => {
      const env = ['Serpent', 'Scorpion', 'Insectes'].indexOf(d.animal) !== -1, rageHumaine = d.typeCas === 'Cas de rage humaine (signes de rage)';
      const ligne = env ? 'Envenimation' : rageHumaine ? 'Rage' : 'Morsure de chien'; // chien, chat, singe, autre
      return base(d, { maladie: ligne, deces: d.evolution === 'Décédé', statut: rageHumaine && lignePositif(d) ? 'Confirmé' : 'Suspect' });
    }
  };

  // ==================== 09_BJ — Paralysie flasque aiguë (PFA) ====================
  const OUI_NON_9 = ['Oui', 'Non', 'Inconnu'];
  // Durée d'un séjour : à partir de 30 jours, on répartit en mois et jours. Renvoie true si la durée a changé.
  function repartirDuree(d, i) {
    const j = Number(d['jours' + i]);
    if (!(j >= 30)) return false;
    d['mois' + i] = String((Number(d['mois' + i]) || 0) + Math.floor(j / 30));
    d['jours' + i] = String(j % 30);
    return true;
  }
  // Symétrique = deux membres paralysés opposés horizontalement ou verticalement ; sinon (un seul, ou diagonale) asymétrique
  function asymetrie(sites) {
    if (!Array.isArray(sites) || !sites.length) return '';
    const paire = [['BG', 'BD'], ['JG', 'JD'], ['BG', 'JG'], ['BD', 'JD']].some(p => p.every(x => sites.indexOf(x) !== -1));
    return paire ? 'Non' : 'Oui';
  }
  // Coordonnées : une valeur décimale et la même en degrés (N/S, E/W) ; l'une se calcule à partir de l'autre
  function lireDegres(v, lettres) {
    const t = String(v || '').trim(), L = '[' + lettres + ']';
    const c = '(\\d{1,3}(?:[.,]\\d+)?)\\s*°(?:\\s*([0-5]?\\d)\\s*[\'’′](?:\\s*([0-5]?\\d(?:[.,]\\d+)?)\\s*(?:["”″]|\'\'))?)?';
    const m = new RegExp('^(?:(' + L + ')\\s*' + c + '|' + c + '\\s*(' + L + '))$', 'i').exec(t);
    if (!m) return null;
    const n = x => Number(String(x || 0).replace(',', '.')), p = m[1] ? m.slice(2, 5) : m.slice(5, 8), lettre = (m[1] || m[8]).toUpperCase();
    return (/[SWO]/.test(lettre) ? -1 : 1) * (n(p[0]) + n(p[1]) / 60 + n(p[2]) / 3600);
  }
  const lireDecimal = v => /^-?\d{1,3}([.,]\d+)?$/.test(String(v || '').trim()) ? Number(String(v).trim().replace(',', '.')) : null;
  function enDegres(x, pos, neg) {
    const t = Math.round(Math.abs(x) * 36000), d = Math.floor(t / 36000), m = Math.floor(t % 36000 / 600), s = (t % 600) / 10;
    return d + '°' + m + '\'' + s + '" ' + (x < 0 ? neg : pos);
  }
  // Complète la valeur manquante ; auto retient les cases calculées, pour les recalculer si l'autre change
  function completerGps(d, auto, saisie) {
    [['gpsLon', 'E', 'W', 'EOW'], ['gpsLat', 'N', 'S', 'NS']].forEach(([k, pos, neg, lettres]) => {
      const dms = k + 'Dms';
      if (lireDegres(d[k], lettres) !== null && !d[dms]) { d[dms] = d[k]; d[k] = ''; } // ancienne saisie en degrés dans la case décimale
      if (saisie === k || saisie === dms) delete auto[saisie];
      const calc = (cible, source, valeur) => {
        if (d[cible] && !auto[cible]) return;
        if (valeur !== null) { d[cible] = valeur; auto[cible] = true; }
        else if (auto[cible] && saisie === source) { d[cible] = ''; delete auto[cible]; }
      };
      const dec = lireDecimal(d[k]), deg = lireDegres(d[dms], lettres);
      if (!auto[k]) calc(dms, k, dec === null ? null : enDegres(dec, pos, neg));
      if (!auto[dms]) calc(k, dms, deg === null ? null : String(Number(deg.toFixed(6))));
    });
  }
  const DATES_VACCIN = ['dVpoNaiss', 'dVpo1', 'dVpo2', 'dVpo3', 'dVpo4', 'dVpoDerniere', 'dateVpoAvs', 'dateVpiAvs'];
  // Date de la dose i demandée seulement si au moins i doses de routine sont déclarées (99 = inconnu : aucune date)
  const dateDose = i => ({ r: true, si: [{ k: 'vpoRoutine', gte: i }, { k: 'vpoRoutine', ne: 99 }] });
  const campagne = k => ({ r: true, si: [{ k, gt: 0 }, { k, ne: 99 }] });
  const jourIso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const lendemain = v => { const p = String(v).split('-').map(Number); return jourIso(new Date(p[0], p[1] - 1, p[2] + 1)); };
  const lieux = [1, 2, 3, 4].reduce((a, i) => a.concat([txt('lieu' + i, 'Endroit ' + i + ' visité pour le traitement' + (i === 1 ? ' (écrire « Aucun » si aucun)' : ''), { r: i === 1 }), num('mois' + i, 'Durée : mois', { min: 0 }), num('jours' + i, 'Durée : jours', { min: 0 })]), []);
  SCHEMAS.pfa = {
    id: 'pfa', code: '09_BJ', court: 'PFA (paralysie flasque aiguë)', titre: 'Investigation d\u2019un cas de paralysie flasque aiguë', aide: 'Tout enfant de moins de 15 ans avec une paralysie flasque aiguë, ou toute personne avec une paralysie évoquant une poliomyélite.',
    sections: [
      sec('Identification', [txt('nom', 'Nom(s) du malade', { r: true, w: 2 }), txt('parent', 'Prénom du père ou de la mère', { r: true, w: 2 }), tel('telParent', 'Téléphone du père ou de la mère', { r: true }), dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge (ans, si date inconnue)', { min: 0, max: 120 }), num('ageMois', 'Âge (mois)', { min: 0, max: 24 }), rad('sexe', 'Sexe', SEXE, { r: true }),
        F('geoDep', 'depResidence', 'Département de résidence', { r: true, v: '@fs.Departement' }), F('geoCom', 'comResidence', 'Commune de résidence', { r: true, dep: 'depResidence', v: '@fs.Commune' }), txt('arrondissement', 'Arrondissement', { r: true }), txt('village', 'Village', { r: true }), txt('ville', 'Ville (= commune)', { copie: 'comResidence' }),
        F('select', 'fsProche', 'Formation sanitaire la plus proche (publique)', { w: 2, o: [], src: 'fsProches', r: d => fsProches(d).length > 0 }), txt('adresse', 'Adresse — vide : M/nom de famille'), gps()]),
      notificateur([dat('dateEnquete', 'Date de l\u2019enquête (= notification)', { copie: 'dateNotification' })]),
      sec('Hospitalisation', [rad('hospitalise', 'Hospitalisé(e)', OUI_NON, { r: true }), dat('dateAdmission', 'Date d\u2019admission', { r: true, si: on('hospitalise', 'Oui') }), txt('numHospit', 'Numéro d\u2019hospitalisation', { si: on('hospitalise', 'Oui') }), txt('hopital', 'Nom / adresse de l\u2019hôpital', { r: true, w: 2, si: on('hospitalise', 'Oui') })]),
      sec('Histoire de la maladie', [dat('dateDebutParalysie', 'Date de début de la paralysie', { r: true }), rad('fievre', 'Fièvre au début de la paralysie', OUI_NON_9, { r: true }), rad('paralysieProgressive', 'Paralysie progressive (0 à 3 jours)', OUI_NON_9, { r: true }), rad('paralysieFlasque', 'Paralysie flasque et aiguë', OUI_NON_9, { r: true }), mul('sitesParalysie', 'Site de la paralysie (BG bras gauche · BD bras droit · JG jambe gauche · JD jambe droite)', ['BG', 'BD', 'JG', 'JD'], { r: true }), rad('asymetrique', 'Paralysie asymétrique (calculée d’après le site)', OUI_NON, { r: true }),
        rad('sensibleDouleur', 'Membre(s) paralysé(s) sensibles à la douleur', OUI_NON, { r: true }), rad('injection', 'Injection intramusculaire avant la paralysie', OUI_NON, { r: true }),
        mul('injectionSites', 'Site d\u2019injection', ['Droit : bras', 'Droit : avant-bras', 'Droit : fesse', 'Droit : cuisse', 'Droit : jambe', 'Gauche : bras', 'Gauche : avant-bras', 'Gauche : fesse', 'Gauche : cuisse', 'Gauche : jambe'], { r: true, si: on('injection', 'Oui') }),
        txt('diagnostic', 'Diagnostic probable', { w: 4, v: 'Suspicion de poliomyélite' })].concat(lieux.map(f => { const m = /^(mois|jours)(\d)$/.exec(f.k); return m ? Object.assign({}, f, { r: d => !!d['lieu' + m[2]] && !/^\s*aucun/i.test(d['lieu' + m[2]]) && ['mois', 'jours'].every(x => !d[x + m[2]] && d[x + m[2]] !== 0) && m[1] === 'jours' }) : f; }))),
      sec('Après enquête, était-ce réellement un cas de PFA ?', [rad('reellementPfa', 'Réellement un cas de PFA', OUI_NON, { r: true }), note('Si « Non », laissez le reste du formulaire vide.')]),
      sec('Antécédents vaccinaux', [dat('dVpoNaiss', 'VPO : naissance', { r: true }),
        num('vpoRoutine', 'Doses de VPO en routine, hors naissance (99 = inconnu)', { r: true, min: 0, w: 2 }), dat('dVpo1', 'VPO : 1ère dose', dateDose(1)), dat('dVpo2', 'VPO : 2ème dose', dateDose(2)), dat('dVpo3', 'VPO : 3ème dose', dateDose(3)), dat('dVpo4', 'VPO : 4ème dose', dateDose(4)), dat('dVpoDerniere', 'Date de la dernière dose (au-delà de 4)', dateDose(5)),
        num('vpoAvs', 'Doses de VPO en campagne (99 = inconnu)', { r: true, min: 0 }), dat('dateVpoAvs', 'Date dernière dose VPO (campagne)', campagne('vpoAvs')), num('vpiAvs', 'Doses de VPI en campagne (99 = inconnu)', { r: true, min: 0 }), dat('dateVpiAvs', 'Date dernière dose VPI (campagne)', campagne('vpiAvs')), num('vpiRoutine', 'Doses de VPI en routine (99 = inconnu)', { r: true, min: 0 }), sel('sourceVacc', 'Source d\u2019information (Carte d\u2019office si une date est saisie)', ['Carte', 'Histoire'], { r: true })], { si: on('reellementPfa', 'Oui') }),
      sec('Prélèvement des selles', [dat('dSelle1', 'Date du 1er échantillon', { r: true }), dat('dSelle2', 'Date du 2ème échantillon (le lendemain du 1er)', { r: d => !d.dSelle1 || d.dSelle1 < jourIso(new Date()) })], { si: on('reellementPfa', 'Oui') })
    ],
    completer: d => {
      d.dateEnquete = d.dateNotification; d.ville = d.comResidence;
      if (!d.adresse && d.nom) d.adresse = 'M/' + String(d.nom).trim().split(/\s+/)[0].toUpperCase();
      [1, 2, 3, 4].forEach(i => repartirDuree(d, i));
      completerGps(d, {});
      if (d.sitesParalysie) d.asymetrique = asymetrie(d.sitesParalysie);
      const vide = v => v === undefined || v === null || v === '';
      if (DATES_VACCIN.some(k => d[k])) d.sourceVacc = 'Carte';
      // Total = VPO + VPI, campagne et routine ; 99 dès qu'une valeur est inconnue
      const v = ['vpoAvs', 'vpoRoutine', 'vpiAvs', 'vpiRoutine'].map(k => d[k]).filter(x => !vide(x)).map(Number);
      d.nbDosesVpo = !v.length ? '' : String(v.indexOf(99) !== -1 ? 99 : v.reduce((a, b) => a + b, 0));
    },
    meta: d => base(d, { maladie: 'PFA', deces: d.resultatSuivi === 'Décès avant le suivi', statut: (d.reellementPfa === 'Non' || d.classification === 'N\u2019est pas un cas de PFA') ? 'Exclu' : confirme(d.classification) ? 'Confirmé' : 'Suspect' })
  };

  // ==================== 10_BJ — Contacts / non-contacts d'un cas de PFA ====================
  const PV = ['Positif PVS', 'Positif Sabin', 'Positif – ITD', 'Négatif', 'Non testé', 'En attente'];
  SCHEMAS.pfa_contact = {
    id: 'pfa_contact', code: '10_BJ', court: 'Contact d\u2019un cas de PFA', titre: 'Investigation des contacts et non-contacts d\u2019un cas de PFA', aide: 'Une fiche par contact ou non-contact sélectionné. Le cas index doit déjà être notifié (fiche 09_BJ).',
    sections: [
      sec('Cas index', [F('select', 'casIndex', 'Cas de PFA index (fiche 09_BJ)', { r: true, w: 3, src: 'pfaCases', o: [] }), sel('numContact', 'Numéro du contact', ['C1', 'C2', 'C3'], { r: true }), txt('epid', 'Numéro EPID du contact (si connu)', { w: 2 })]),
      sec('Contact / non-contact', [sel('raison', 'Raison du prélèvement', ['Contact', 'Non-contact', 'Surveillance nOPV2', 'Inadéquat', 'Autre'], { r: true }), txt('raisonAutre', 'Autre raison (précisez)', { si: on('raison', 'Autre') }), txt('nom', 'Nom du contact / non-contact', { r: true, w: 2 }), txt('adresse', 'Adresse', { w: 2 }), txt('aireSante', 'Aire de santé'), txt('zoneSante', 'Zone de santé', { v: '@fs.ZoneSigle' }),
        F('geoDep', 'depContact', 'Département', { v: '@fs.Departement' }), txt('pays', 'Pays', { v: 'Bénin' }),
        sel('relation', 'Type de relation avec le cas', ['Vit dans le même ménage', 'Vit dans le même ménage sans relation familiale', 'Relation familiale mais ne vit pas dans le même ménage', 'Ami de jeu', 'Voisin', 'Ami d\u2019école', 'Autre'], { w: 2 }), sel('periodeExposition', 'Période d\u2019exposition au cas index', ['Dans les 7 jours avant le début des paralysies', 'Dans les 2 semaines après le début des paralysies'], { w: 2 }),
        dat('dateNaissance', 'Date de naissance'), num('ageAns', 'Âge (années)', { min: 0, max: 120 }), num('ageMois', 'Âge (mois)', { min: 0, max: 24 }), rad('sexe', 'Sexe', SEXE)]),
      sec('Vaccination', [num('vpoRoutine', 'Doses de VPO reçues en routine', { min: 0 }), rad('vpi', 'VPI reçu', OUI_NON), num('vpoCampagnes', 'Doses de VPO reçues lors des campagnes', { min: 0 }), dat('vpoDerniere', 'Date de la dernière dose de VPO')]),
      sec('Échantillon et résultats', [dat('datePrelevement', 'Date de prélèvement'), dat('dateEnvoi', 'Date d\u2019envoi au laboratoire'), dat('dateReceptionLabo', 'Date de réception des selles au laboratoire'), txt('idLabo', 'Numéro d\u2019identification au laboratoire'), sel('conditionSelles', 'Condition des selles', ['Bonne', 'Mauvaise']),
        sel('p1', 'Résultat P1', PV), sel('p2', 'Résultat P2', PV), sel('p3', 'Résultat P3', PV), sel('npev', 'NPEV', ['Positif', 'Négatif', 'Non testé']), dat('dateResultats', 'Date d\u2019envoi des résultats du laboratoire au PEV'), txt('commentaires', 'Commentaires', { w: 4 })], { repli: true }),
      notificateur()
    ],
    meta: d => base(d, { maladie: '', statut: 'Suspect' })
  };


  // ==================== MAPI — Effets indésirables d'un médicament, vaccin ou produit de santé ====================
  const EI = ['Fièvre (>38°C)', 'Urticaire', 'Réaction locale sévère (>3 jours)', 'Réaction locale sévère (<3 jours)', 'Réaction locale sévère s\u2019étendant au-delà de l\u2019articulation', 'Convulsion fébrile', 'Convulsion non fébrile', 'Abcès', 'Septicémie', 'Encéphalopathie', 'Syndrome de choc toxique', 'Thrombopénie', 'Choc anaphylactique', 'Syndrome de Lyell', 'Autres', 'Aucun'];
  const ANT_MAPI = ['Grossesse', 'Alcoolisme', 'Hépatopathie', 'Allergie', 'Néphropathie', 'Tabagisme', 'Remède traditionnel', 'Traitement chronique', 'Réaction antérieure au même médicament ou vaccin', 'Réaction antérieure à un autre médicament ou vaccin', 'Autres', 'Aucun'];
  const EFFET_APRES = ['Disparu', 'Diminué', 'Persisté'];
  const PRODUIT = {
    types: ['Médicament', 'Vaccin', 'Solvant', 'Plante médicinale', 'Autre produit de santé'],
    voies: ['Orale', 'Intramusculaire (IM)', 'Intraveineuse (IV)', 'Perfusion intraveineuse', 'Sous-cutanée (SC)', 'Intradermique (ID)', 'Sublinguale', 'Rectale', 'Vaginale', 'Cutanée', 'Transdermique', 'Inhalation', 'Nasale', 'Oculaire', 'Auriculaire', 'Intra-articulaire', 'Intrathécale', 'Péridurale', 'Autre'],
    indications: ['Prévention (vaccination)', 'Prévention (chimioprophylaxie)', 'Traitement d\u2019une maladie', 'Soulagement de symptômes', 'Supplémentation / nutrition', 'Diagnostic', 'Contraception', 'Anesthésie', 'Autre'],
    conditions: ['Automédication', 'Pharmacodépendance', 'Erreur thérapeutique', 'Prescription médicale'],
    acquisitions: ['Pharmacie', 'Formation sanitaire', 'Rue', 'Autres'],
    parties: ['Racine', 'Écorce', 'Feuille', 'Fleur'],
    stades: ['1', '2', '3', '4'],
    injections: ['Intramusculaire (IM)', 'Intraveineuse (IV)', 'Perfusion intraveineuse', 'Sous-cutanée (SC)', 'Intradermique (ID)', 'Intra-articulaire', 'Intrathécale', 'Péridurale'],
    sites: ['Bras droit', 'Bras gauche', 'Avant-bras droit', 'Avant-bras gauche', 'Fesse droite', 'Fesse gauche', 'Cuisse droite', 'Cuisse gauche', 'Jambe droite', 'Jambe gauche', 'Autre']
  };
  // Sigle d'un site d'injection : première lettre de chaque mot (Avant-bras gauche = ABG)
  const sigleSite = v => PRODUIT.sites.indexOf(v) === -1 ? String(v || '') : v.split(/[\s-]+/).map(m => m.charAt(0)).join('').toUpperCase();
  const nouveauNe = d => nonVide(d.ageJours) && !Number(d.ageAns || 0) && !Number(d.ageMois || 0) && Number(d.ageJours) <= 28;
  // Délai entre la prise et l'apparition : mois, jours, heures, minutes. Heures et minutes seulement si les deux heures sont connues.
  function delaiApparition(d) {
    const lire = (j, h) => { const a = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(j || '')); if (!a) return null; const b = /^(\d\d):(\d\d)/.exec(String(h || '')); return new Date(Date.UTC(+a[1], a[2] - 1, +a[3], b ? +b[1] : 0, b ? +b[2] : 0)); };
    const heures = !!(d.heurePrise && d.heureApparition);
    const t0 = lire(d.datePrise, heures && d.heurePrise), t1 = lire(d.dateApparition, heures && d.heureApparition);
    if (!t0 || !t1 || t1 < t0) return null;
    const plusMois = m => { const fin = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + m + 1, 0)).getUTCDate(); const x = new Date(t0); x.setUTCDate(1); x.setUTCMonth(t0.getUTCMonth() + m); x.setUTCDate(Math.min(t0.getUTCDate(), fin)); return x; };
    let mois = (t1.getUTCFullYear() - t0.getUTCFullYear()) * 12 + t1.getUTCMonth() - t0.getUTCMonth();
    if (plusMois(mois) > t1) mois--;
    const reste = Math.round((t1 - plusMois(mois)) / 6e4), out = { delaiMois: mois, delaiJours: Math.floor(reste / 1440) };
    if (heures) { out.delaiHeures = Math.floor(reste % 1440 / 60); out.delaiMinutes = reste % 60; }
    return out;
  }
  SCHEMAS.mapi = {
    id: 'mapi', code: 'MAPI', court: 'MAPI / Effet indésirable', titre: 'Notification des effets indésirables dus à un médicament, un vaccin ou un produit de santé', aide: 'Manifestation post-vaccinale indésirable (MAPI) ou effet indésirable d\u2019un médicament ou d\u2019un produit de santé.',
    sections: [
      sec('Fiche', [dat('dateNotification', 'Date de notification', { r: true, v: '@today' }), note('N° EPID : BEN / département / commune / année sont remplis automatiquement ; le numéro (chiffres seulement) est saisi après l\u2019enregistrement par le point focal.')]),
      sec('Patient', [txt('nom', 'Nom', { r: true }), txt('prenoms', 'Prénoms', { r: true }), rad('sexe', 'Sexe', SEXE, { r: true }), dat('dateNaissance', 'Date de naissance (non imprimée)'), num('ageAns', 'Âge : années', { min: 0, max: 120 }), num('ageMois', 'Âge : mois', { min: 0, max: 24 }), num('ageJours', 'Âge : jours', { min: 0, max: 31 }), num('poids', 'Poids (kg)', { r: true, min: 0, step: 0.1 }), num('taille', 'Taille (cm)', { r: true, min: 0 }),
        F('geoDep', 'depResidence', 'Département de résidence', { r: true, v: '@fs.Departement' }), F('geoCom', 'comResidence', 'Commune de résidence', { r: true, dep: 'depResidence', v: '@fs.Commune' }), txt('arrondissement', 'Arrondissement'), txt('village', 'Quartier / village'),
        txt('maison', 'Maison — vide : nom de famille'), tel('telephone', 'Téléphone du patient ou d\u2019un parent')]),
      sec('Si nouveau-né, produit pris', [mul('produitPrisPar', 'Produit pris', ['Par le patient', 'Par l\u2019allaitement', 'Par la mère pendant la grossesse', 'Autre'], { r: nouveauNe }), sel('trimestre', 'Trimestre de la grossesse', ['1er trimestre', '2ème trimestre', '3ème trimestre'], { r: true, si: { k: 'produitPrisPar', inclut: 'Par la mère pendant la grossesse' } }), txt('produitPrisAutre', 'Autre manière (précisez)', { r: true, w: 2, si: { k: 'produitPrisPar', inclut: 'Autre' } })]),
      sec('Antécédents / facteurs favorisants', [mul('antecedents', 'Cochez ce qui s\u2019applique', ANT_MAPI, { r: true, exclusif: 'Aucun' }), txt('antecedentsAutre', 'Autres (précisez)', { r: true, w: 4, si: { k: 'antecedents', inclut: 'Autres' } })]),
      sec('Événement(s) indésirable(s)', [mul('evenements', 'Événements observés', EI, { r: true, exclusif: 'Aucun' }), txt('evenementAutre', 'Si autres, décrire', { r: true, w: 4, si: { k: 'evenements', inclut: 'Autres' } }),
        dat('datePrise', 'Date de prise / vaccination', { r: true }), heu('heurePrise', 'Heure de prise (facultatif)'), dat('dateApparition', 'Date d\u2019apparition de l\u2019événement', { r: true }), heu('heureApparition', 'Heure d\u2019apparition (facultatif)'),
        note('Délai d\u2019apparition : calculé d\u2019après les dates, et les heures si les deux sont saisies.'), num('delaiMois', 'Mois', { min: 0 }), num('delaiJours', 'Jours', { min: 0 }), num('delaiHeures', 'Heures', { min: 0, max: 23 }), num('delaiMinutes', 'Minutes', { min: 0, max: 59 })]),
      sec('Produits suspects (médicaments, vaccins, solvants et plantes médicinales)', [F('produits', 'produits', 'Un bloc par produit', { w: 4, listes: PRODUIT })]),
      sec('Gravité', [mul('gravite', 'Signes de gravité (s\u2019il y en a) — le point focal et la zone sanitaire sont alertés', ['Hospitalisation', 'Prolongation d\u2019hospitalisation', 'Incapacité ou invalidité permanente', 'Mise en jeu du pronostic vital', 'Malformation congénitale', 'Décès'])]),
      sec('Évolution', [rad('evolution', 'Évolution', ['Guérison sans séquelle', 'Guérison avec séquelle', 'Pas encore guéri', 'Complications', 'Décès', 'Inconnu'], { r: true, w: 4 })]),
      sec('Attitude adoptée', [rad('arretMedicament', 'Arrêt du médicament', OUI_NON, {}), rad('arretEffet', 'Si oui, l\u2019effet indésirable a', EFFET_APRES, { si: on('arretMedicament', 'Oui') }),
        rad('diminutionDose', 'Diminution de la dose du médicament', OUI_NON, {}), rad('diminutionEffet', 'Si oui, l\u2019effet indésirable a', EFFET_APRES, { si: on('diminutionDose', 'Oui') }),
        rad('readministre', 'Le médicament a-t-il été réadministré ?', OUI_NON, {}), rad('reapparu', 'Si réadministré, l\u2019effet indésirable est-il réapparu ?', OUI_NON, { si: on('readministre', 'Oui') })]),
      sec('Notificateur', [txt('notifNom', 'Nom et prénom', { r: true, v: '@user.nom', w: 2 }), sel('notifProfession', 'Qualification', ['Médecin', 'Pharmacien', 'Dentiste', 'Sage-femme', 'Infirmier', 'Autre'], { r: true, v: '@user.profession' }), txt('notifProfessionAutre', 'Autre qualification (précisez)', { r: true, si: on('notifProfession', 'Autre'), v: '@user.professionAutre' }),
        txt('notifSpecialite', 'Spécialité', { v: '@user.spec' }), tel('notifTel', 'Téléphone', { r: true, v: '@user.tel' }), txt('notifEmail', 'Email', { r: true, w: 2, v: '@user.email' })])
    ],
    completer: d => {
      if (!d.maison && d.nom) d.maison = String(d.nom).trim().toUpperCase();
      Object.assign(d, delaiApparition(d) || {});
      if (d.datePrise && d.dateApparition) ['delaiMois', 'delaiJours', 'delaiHeures', 'delaiMinutes'].forEach(k => { if (d[k] === undefined) d[k] = 0; });
      (d.produits || []).forEach(p => {
        if (d.datePrise) p.debut = d.datePrise;
        if (!p.fin && p.debut) p.fin = p.debut;
      });
    },
    meta: d => base(d, { maladie: 'MAPI ou Effets Indésirable', nom: ((d.nom || '') + ' ' + (d.prenoms || '')).trim(), deces: d.evolution === 'Décès' || (Array.isArray(d.gravite) && d.gravite.indexOf('Décès') !== -1), statut: 'Suspect' })
  };
  // ============================================================
  // SAUTS CONDITIONNELS
  // saut(fiche, [questions], question qui décide, condition pour les poser)
  // Une question sautée n'est ni affichée, ni exigée, ni enregistrée. Si la question qui décide est restée vide,
  // une réponse déjà saisie (anciennes fiches) reste affichée pour ne pas la perdre.
  // ============================================================
  function saut(fiche, cles, decide, condition) {
    SCHEMAS[fiche].sections.forEach(s => s.champs.forEach(f => {
      if (cles.indexOf(f.k) === -1) return;
      const c = Object.assign({ k: decide }, condition), voulu = f.si ? [f.si, c] : c;
      f.si = { ou: [voulu, [{ k: decide, vide: true }, { k: f.k, nonVide: true }]] };
    }));
  }
  const rempli = { sauf: 'Aucun' };

  // 1_BJ : sans prélèvement coché, pas de dates de prélèvement ni de partie laboratoire
  saut('maladie', ['datePrelevement', 'heurePrelevement', 'dateEnvoi', 'heureEnvoi', 'labReception', 'labHeure', 'labEchantillon', 'labEnvoiResultats', 'labResultat', 'labAutres', 'labReceptionZS', 'labEnvoiClinicien'], 'prelevements', rempli);
  // 3_BJ : décès durant la grossesse = pas d'accouchement ; « Enfant 2 » seulement après « Enfant 1 » ; non vaccinée = pas de vaccin avant l'accouchement
  saut('deces_maternel', ['modeAccouchement', 'dateAccouchement', 'heureAccouchement', 'lieuAccouchement', 'dureeTravail', 'etat1', 'sexe1', 'poids1', 'etat2', 'sexe2', 'poids2', 'etat3', 'sexe3', 'poids3', 'etat4', 'sexe4', 'poids4'], 'momentDeces', { ne: 'Durant la grossesse' });
  ['deces_maternel', 'tetanos_neonatal'].forEach(f => saut(f, ['vaccAvant'], 'vaccTd', { ne: 'Non' }));
  // 06_BJ
  saut('tetanos_neonatal', ['nbVisitesPrenatales'], 'soinsGrossesse', { ne: 'Non' });
  saut('tetanos_neonatal', ['dateAdmission'], 'admis', { ne: 'Non' });
  // 07_BJ : résultat selon le type de test
  saut('mpox', ['resPcr'], 'typeTest', { in: ['PCR', 'Les deux'] });
  saut('mpox', ['resSero'], 'typeTest', { in: ['Sérologie', 'Les deux'] });
  // 08_BJ : serpent, scorpion, insectes = pas de vaccination ni de suivi de l'animal
  saut('rage', ['animalVacc', 'animalDoses', 'animalDerniereDose', 'animalIsole', 'animalType', 'animalDevenir', 'animalTraite'], 'animal', { pas: ['Serpent', 'Scorpion', 'Insectes'] });
  saut('rage', ['datePrelevement', 'heurePrelevement', 'dateEnvoi', 'heureEnvoi', 'labReception', 'labHeure', 'labEchantillon', 'elisa', 'elisaResultat', 'pcr', 'pcrResultat', 'autreTest', 'autreTestResultat', 'labResultatsZS', 'labEnvoiClinicien'], 'prelevements', rempli);
  // 09_BJ : « pas un cas de PFA » = il ne reste que la classification ; dates de doses et lieux visités au fur et à mesure
  saut('pfa', ['dateSuivi', 'resultatSuivi', 'immunodeprime', 'serotype'], 'reellementPfa', { ne: 'Non' });
  saut('pfa', ['serotype'], 'classification', { in: ['Polio confirmé', 'PVDVc', 'PVDVa', 'PVDVi'] });
  [1, 2, 3, 4].forEach(i => saut('pfa', ['mois' + i, 'jours' + i], 'lieu' + i, rempli));
  [2, 3, 4].forEach(i => saut('pfa', ['lieu' + i], 'lieu' + (i - 1), rempli));
  // 10_BJ : un non-contact n'a ni relation ni période d'exposition ; pas de prélèvement = pas de résultats
  saut('pfa_contact', ['relation', 'periodeExposition'], 'raison', { ne: 'Non-contact' });
  saut('pfa_contact', ['dateEnvoi', 'dateReceptionLabo', 'idLabo', 'conditionSelles', 'p1', 'p2', 'p3', 'npev', 'dateResultats'], 'datePrelevement', rempli);
  // MAPI : « Si nouveau-né » seulement avant 1 an
  saut('mapi', ['produitPrisPar', 'trimestre'], 'ageAns', { moins: 1 });

  const ORDRE = ['mapi', 'maladie', 'pfa', 'rage', 'mpox', 'fhv', 'tetanos_neonatal', 'deces_maternel', 'deces_neonatal', 'autres_deces', 'pfa_contact'];

  // ============================================================
  // RAPPORT HEBDOMADAIRE (12_BJ)
  // ============================================================
  const A = k => ({ k, auto: true }), M = k => ({ k, auto: false });
  const REPORT = {
    // Maladies, dans l'ordre du canevas. auto = calculé à partir des fiches notifiées dans la semaine.
    maladies: ['Choléra', 'Méningite', 'Fièvre jaune', 'Tétanos néonatal', 'PFA', 'Rougeole', 'Shigellose', 'Rage', 'Charbon bactéridien', 'Intoxication alimentaire', 'Fièvre Lassa', 'Fièvre Ebola', 'Dengue', 'Fièvre Marburg', 'Chikungunya', 'Zika', 'Grippe (*IAHP_HxNy)', 'Ver de Guinée', 'Peste', 'Fièvre typhoïde', 'Mpox']
      .map(A).concat([A('COVID-19'), A('Morsure de chien'), A('MAPI ou Effets Indésirable'), A('Hépatites'), M('Asthme'), M('HTA'), A('Noma'), A('Varicelle'), A('Diphtérie'), A('Gale'), A('Bilharziose urinaire'), A('Envenimation'), A('Syphilis endémique'), A('Lèpre'), A('Ulcère de Buruli'), A('Pian')]),
    manuelles: ['Asthme', 'HTA'],
    // Lignes affichées : le canevas s'arrête à « Envenimation », puis « Autres ». Les affections suivantes
    // n'apparaissent que s'il y a des cas, nommées sur la ligne « Autres » (les valeurs vont dans les colonnes).
    lignes(data) {
      const fin = REPORT.maladies.findIndex(m => m.k === 'Envenimation') + 1;
      const autres = REPORT.maladies.slice(fin).filter(m => ['S', 'D', 'C'].some(c => ((data.mal[m.k] || {})[c] || []).some(v => Number(v) > 0)));
      return REPORT.maladies.slice(0, fin).map(m => Object.assign({ l: m.k }, m))
        .concat(autres.length ? autres.map(m => Object.assign({ l: 'Autres : (' + m.k + ')' }, m)) : [{ k: null, l: 'Autres :………………………………', auto: true, vide: true }]);
    },
    deces: [{ k: 'maternel', l: 'Décès maternel', auto: true }, { k: 'nearMiss', l: 'Near miss', auto: false }, { k: 'neonatal', l: 'Décès néonatal (0 à 28 jours)', auto: true }, { k: 'infantile', l: 'Décès infantile (< 1 an, avec décès néonatals)', auto: true }, { k: 'infantoJuvenile', l: 'Décès infanto-juvénile (0 à 5 ans)', auto: true }, { k: 'plus5', l: 'Décès de 5 ans et plus', auto: true }],
    flambees: [{ k: 'suspicion', l: 'Nouvelle suspicion de flambée' }, { k: 'investiguee', l: 'Nouvelle flambée investiguée' }, { k: 'confirmee', l: 'Nouvelle épidémie confirmée' }, { k: 'riposte', l: 'Nouvelle épidémie avec riposte' }],
    palu: [{ k: 'simpleTDR', l: 'Paludisme simple testé TDR (+)', cols: ['C'] }, { k: 'simpleGE', l: 'Paludisme simple testé GE (+)', cols: ['C'] }, { k: 'graveTDR', l: 'Paludisme grave testé TDR (+)', cols: ['D', 'C'] }, { k: 'graveGE', l: 'Paludisme grave testé GE (+)', cols: ['D', 'C'] },
      { k: 'simpleEnceinte', l: 'Paludisme simple, femme enceinte (TDR ou GE +)', enceinte: true }, { k: 'graveEnceinte', l: 'Paludisme grave, femme enceinte (TDR ou GE +)', enceinte: true }],
    groupes: ['< 5 ans M', '< 5 ans F', '≥ 5 ans M', '≥ 5 ans F'],
    cats: { S: 'Suspects', D: 'Décès', C: 'Confirmés' },
    // Maladies/événements du canevas qui n'ont pas de ligne propre mais sont aussi suivis sur le terrain
    tousVides() {
      const d = { mal: {}, dec: {}, fl: {}, pal: {} };
      REPORT.maladies.forEach(m => { d.mal[m.k] = { S: [0, 0, 0, 0], D: [0, 0, 0, 0], C: [0, 0, 0, 0] }; });
      REPORT.deces.forEach(x => { d.dec[x.k] = 0; }); REPORT.flambees.forEach(x => { d.fl[x.k] = 0; });
      REPORT.palu.forEach(x => { d.pal[x.k] = x.enceinte ? { C: 0, D: 0 } : x.cols.reduce((o, c) => { o[c] = [0, 0, 0, 0]; return o; }, {}); });
      return d;
    }
  };

  // Formations sanitaires publiques de l'arrondissement de résidence (à défaut, de la commune)
  const fsProches = d => {
    const net = v => String(v || '').normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let l = []; try { l = JSON.parse(localStorage.getItem('notif_fs')) || []; } catch (e) { /* liste pas encore chargée */ }
    const com = l.filter(x => net(x.c) === net(d.comResidence)), arr = com.filter(x => net(x.a) === net(d.arrondissement));
    return (arr.length ? arr : com).map(x => x.n).sort();
  };
  // 09_BJ : hospitalisation et notificateur entièrement obligatoires
  SCHEMAS.pfa.sections.forEach(s => s.champs.forEach(f => { if (['numHospit', 'notifQualif', 'notifTel'].indexOf(f.k) !== -1) f.r = true; }));
  // 08_BJ : tout est obligatoire, sauf les exceptions
  const RAGE = SCHEMAS.rage.sections;
  RAGE.forEach(s => {
    if (/^Prél/.test(s.titre)) return;
    s.champs.forEach(f => { if (f.k && ['adresse', 'gps', 'parent', 'dateNaissance', 'ageAns', 'ageMois', 'dateDebut', 'fsProche'].indexOf(f.k) === -1) f.r = true; });
    const v = s.champs.findIndex(f => f.k === 'village');
    if (v !== -1) s.champs.splice(v + 1, 0, txt('quartier', 'Quartier (= village)', { copie: 'village' }));
    s.champs.forEach(f => {
      if (f.k === 'parent') { f.r = mineur; f.l = 'Père / mère (obligatoire si moins de 18 ans)'; }
      if (f.k === 'dateDebut') f.r = true;
      if (f.k === 'fsProche') f.r = d => fsProches(d).length > 0;
      if (f.k === 'adresse') f.l = 'Adresse — vide : M/nom de famille';
      // Vaccination et devenir : sans objet pour un serpent, un scorpion ou un insecte
      if (/^animal(Vacc|Isole|Type|Devenir)$/.test(f.k)) f.si = { k: 'animal', pas: ['Serpent', 'Scorpion', 'Insectes'] };
    });
  });

  // Village obligatoire sur toutes les fiches
  Object.keys(SCHEMAS).forEach(t => SCHEMAS[t].sections.forEach(s => s.champs.forEach(f => { if (f.k === 'village') f.r = true; })));

  // ============================================================
  // MOTEUR DE CONDITIONS ET DE CONTRÔLE
  // ============================================================
  const nonVide = v => Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : (v !== undefined && v !== null && String(v).trim() !== '');
  function cond(si, d) {
    if (!si) return true;
    if (Array.isArray(si)) return si.every(s => cond(s, d));
    if (si.ou) return si.ou.some(s => cond(s, d));
    const v = d[si.k];
    if (si.vide) return !nonVide(v);
    if ('ne' in si) return String(v) !== String(si.ne);
    if (si.pas) return si.pas.indexOf(v) === -1;
    if ('moins' in si) return !nonVide(v) || Number(v) < si.moins;
    if ('eq' in si) return String(v) === String(si.eq);
    if (si.in) return si.in.map(String).indexOf(String(v)) !== -1;
    if ('gte' in si) return nonVide(v) && Number(v) >= si.gte;
    if ('gt' in si) return nonVide(v) && Number(v) > si.gt;
    if ('inclut' in si) return Array.isArray(v) && v.indexOf(si.inclut) !== -1;
    if (si.nonVide) return nonVide(v);
    if (si.sauf) return nonVide(v) && [].concat(v).indexOf(si.sauf) === -1;
    return true;
  }
  function visible(S, sec, f, d) { return cond(sec.si, d) && cond(f.si, d); }

  // Rubriques obligatoires non renseignées : [{ k, l }]
  // Ordre des événements. Espace : la date suivante est égale ou postérieure ; « < » : strictement postérieure. « date@heure » compare aussi l'heure.
  const N = 'dateNaissance ', TD = 'dTd1<dTd2<dTd3<dTd4<dTd5<dTdDerniere';
  const LAB = 'datePrelevement@heurePrelevement dateEnvoi@heureEnvoi labReception@labHeure ';
  const CHRONO = {
    maladie: [N + 'dateDerniereDose', N + 'dateDebut dateConsultation ' + LAB + 'labEnvoiResultats labReceptionZS labEnvoiClinicien', N + 'dateDebut dateNotification', 'dateConsultation dateNotification'],
    autres_deces: [N + 'dateDebutMaladie dateConsultation', N + 'dateDebutMaladie dateDeces@heureDeces dateNotification dateEnquete', 'dateDeces dateAudit'],
    // Naissance, doses Td, référence, décès, notification (= enquête), audit. L'accouchement peut précéder ou suivre la référence.
    deces_maternel: [N + TD + ' dateRef@heureRef dateDeces@heureDeces dateNotification dateAudit', N + 'dateAccouchement@heureAccouchement dateDeces@heureDeces', N + 'dateArrivee@heureArrivee dateDeces@heureDeces', 'dateAccouchement dateNotification'],
    deces_neonatal: [N + 'dateAccouchement@heureAccouchement dateDeces@heureDeces dateNotification dateAudit', N + 'dateAccouchement@heureAccouchement dateRef@heureRef dateDeces@heureDeces'],
    fhv: ['dateNaissance<dateDebut dateConsultation dateEnvoi@heureEnvoi', 'dateNaissance<vaccFhvDate', 'dateConsultation dateHospit', 'dateConsultation dateDeces@heureDeces', 'dateConsultation dateTestPalu', 'dateConsultation dateTdrDengue', 'dateConsultation dateNotification'],
    tetanos_neonatal: [TD, N + 'dateDebut dateAdmission', 'dateDebut dateNotification dateEnquete', 'dateNotification dateReponse'],
    mpox: [N + 'dateConsultation datePrelevement dateEnvoi dateReceptionLabo dateResultat', N + 'fievreDate', N + 'eruptionDate', N + 'vaccDerniere', N + 'dateNotification'],
    rage: [N + 'dateExposition dateDebut dateConsultation dateNotification', 'dateConsultation datePrelevement@heurePrelevement dateEnvoi@heureEnvoi'],
    pfa: [N + 'dateAdmission', N + 'dVpoNaiss<dVpo1<dVpo2<dVpo3<dVpo4<dVpoDerniere', N + 'dateDebutParalysie dateNotification dateEnquete', 'dateDebutParalysie dSelle1<dSelle2 dExpCentral dRecCentral dExpLabo', 'dateDebutParalysie dateSuivi'],
    pfa_contact: [N + 'vpoDerniere', N + 'datePrelevement dateEnvoi dateReceptionLabo dateResultats', N + 'dateNotification'],
    mapi: [N + 'datePrise@heurePrise dateApparition@heureApparition dateNotification']
  };
  // Chaque date est comparée à TOUTES celles qui la précèdent dans la chaîne (pas seulement à la voisine),
  // en ignorant les rubriques vides ou masquées. Renvoie [{ k, autre, l }] : la rubrique fautive, celle qu'elle contredit, le message.
  function incoherences(type, d) {
    const S = SCHEMAS[type], noms = {}, out = [];
    S.sections.forEach(s => s.champs.forEach(f => { if (f.k && visible(S, s, f, d)) noms[f.k] = /^dTd\d$/.test(f.k) ? f.l + ' de Td' : f.l; }));
    const fr = v => String(v).split('-').reverse().join('/');
    const quand = x => fr(x.j) + (x.h ? ' à ' + x.h : '');
    const ajouter = (k, autre, l) => { if (!out.some(o => o.k === k || (/^dTd/.test(autre) && o.autre === autre))) out.push({ k, autre, l }); };
    // Fiches de décès : aucune date dans le futur
    if (/deces/.test(type)) {
      const auj = new Date(), deux = n => String(n).padStart(2, '0'), jour = auj.getFullYear() + '-' + deux(auj.getMonth() + 1) + '-' + deux(auj.getDate());
      Object.keys(noms).forEach(k => { if (/^(date|dTd)/.test(k) && k !== 'dateEstimee' && d[k] > jour) ajouter(k, null, 'Attention : « ' + noms[k] + ' » (' + fr(d[k]) + ') ne peut pas être dans le futur'); });
    }
    (CHRONO[type] || []).forEach(chaine => {
      const vus = []; let bloc = 0; // l'ordre n'est strict qu'entre rubriques liées par « < » (même bloc)
      chaine.split(/(<| )/).forEach(x => {
        if (x === ' ') bloc++;
        if (x === '<' || x === ' ' || !x) return;
        const [k, kh] = x.split('@');
        if (!noms[k] || !d[k]) return;
        if (type === 'mapi' && k === 'dateNaissance' && d.dateEstimee && Number(d.ageAns) >= 1) return;
        const b = { k, kh, j: d[k], h: kh && noms[kh] ? d[kh] || '' : '', bloc };
        for (let i = vus.length - 1; i >= 0; i--) {
          const a = vus[i], strict = b.bloc === a.bloc;
          if (b.j < a.j || (strict && b.j === a.j)) { ajouter(b.k, a.k, 'Attention : « ' + noms[b.k] + ' » (' + quand(b) + ') ' + (strict ? 'doit venir après' : 'ne peut pas venir avant') + ' « ' + noms[a.k] + ' » (' + quand(a) + ')'); break; }
          if (b.j === a.j && b.h && a.h && b.h < a.h) { ajouter(b.kh, a.kh, 'Attention : le même jour (' + fr(b.j) + '), « ' + noms[b.kh] + ' » (' + b.h + ') ne peut pas venir avant « ' + noms[a.kh] + ' » (' + a.h + ')'); break; }
        }
        vus.push(b);
      });
    });
    return out;
  }
  function manquantsDetail(type, d) {
    const S = SCHEMAS[type], m = [];
    S.sections.forEach(sec => sec.champs.forEach(f => {
      if (!f.r || (typeof f.r === 'object' && !cond(f.r, d)) || (typeof f.r === 'function' && !f.r(d)) || !visible(S, sec, f, d)) return;
      if (f.t === 'ouinon') { const reste = f.o.filter(o => (d[f.k] || []).indexOf(o) === -1 && (d[f.k + 'Non'] || []).indexOf(o) === -1); if (reste.length) m.push({ k: f.k, l: f.l + ' : cochez Oui ou Non (' + reste.length + ' ligne(s) restante(s))' }); return; }
      const cle = f.t === 'gps' ? 'gpsLon' : f.k;
      if (!nonVide(d[cle])) m.push({ k: cle, l: f.l });
    }));
    // l'âge est obligatoire pour les fiches qui comptent dans le rapport (date de naissance OU âge)
    if (['pfa_contact', 'deces_neonatal', 'tetanos_neonatal'].indexOf(type) === -1 && !['dateNaissance', 'ageAns', 'ageMois', 'ageJours'].some(k => nonVide(d[k]))) m.push({ k: 'ageAns', l: 'Date de naissance ou âge' });
    const faux = (k, l, chrono) => m.push({ k, l, erreur: true, chrono });
    const ordre = incoherences(type, d);
    if (type === 'mapi') {
      const produits = d.produits || [];
      if (!produits.length) faux('produits', 'Renseignez au moins un produit suspect');
      produits.forEach((p, i) => {
        const autre = (v, t) => v === 'Autre' || v === 'Autres' ? !nonVide(t) : false;
        const vides = [['type', 'type de produit'], ['nom', 'nom du produit'], ['fabricant', 'nom du fabricant'], ['lot', 'numéro de lot'], ['posologie', 'posologie'], ['voie', 'voie d\u2019administration'], ['indication', 'indication'], ['condition', 'condition de prise'], ['acquisition', 'lieu d\u2019acquisition']].filter(x => !nonVide(p[x[0]])).map(x => x[1]);
        if (autre(p.voie, p.voieAutre)) vides.push('autre voie');
        if (autre(p.indication, p.motif)) vides.push('motif');
        if (autre(p.acquisition, p.acquisitionAutre)) vides.push('autre lieu d\u2019acquisition');
        if (vides.length) faux('produits', 'Produit n° ' + (i + 1) + ' : ' + vides.join(', ') + ' à renseigner');
        if (p.fin && d.datePrise && p.fin < d.datePrise) faux('produits', 'Produit n° ' + (i + 1) + ' : la date de fin ne peut pas être avant la date de prise');
      });
      ['antecedents', 'evenements'].forEach(k => { if ((d[k] || []).indexOf('Aucun') !== -1 && d[k].length > 1) faux(k, '« Aucun » ne peut pas être coché avec d\u2019autres réponses'); });
    }
    (type === 'fhv' && d.contacts || []).forEach((c, i) => {
      const vides = [['nom', 'nom et prénom'], ['sexe', 'sexe'], ['lien', 'lien de parenté'], ['jours', 'jours depuis le dernier contact'], ['types', 'type de contact']].filter(x => !nonVide(c[x[0]])).map(x => x[1]);
      if (vides.length) faux('contacts', 'Contact n° ' + (i + 1) + ' : ' + vides.join(', ') + ' à renseigner');
      if (c.commune === 'Hors Bénin') { if (c.tel && !/^\+?\d{8,15}$/.test(c.tel)) faux('contacts', 'Contact n° ' + (i + 1) + ' : numéro étranger de 8 à 15 chiffres'); }
      else if (c.tel && !/^01\d{8}$/.test(c.tel)) faux('contacts', 'Contact n° ' + (i + 1) + ' : téléphone de 10 chiffres commençant par 01');
    });
    if (type === 'pfa' && d.reellementPfa !== 'Non' && d.dSelle1 && d.dSelle2 && d.dSelle2 !== lendemain(d.dSelle1) && !ordre.some(x => x.k === 'dSelle2'))
      faux('dSelle2', 'Le 2ème échantillon doit être prélevé le lendemain du 1er, soit le ' + lendemain(d.dSelle1).split('-').reverse().join('/'));
    // Coordonnées GPS : en décimales (sans lettre) ou en degrés avec N/S pour la latitude, E/O pour la longitude
    if (type === 'pfa') {
      [['gpsLon', 'Longitude', 'EOW', 180, '2,3912', '2°23\'28" E'], ['gpsLat', 'Latitude', 'NS', 90, '6,3654', '6°21\'55" N']].forEach(([k, nom, lettres, max, exD, exG]) => {
        const dec = lireDecimal(d[k]), deg = lireDegres(d[k + 'Dms'], lettres);
        if (d[k] && (dec === null || Math.abs(dec) > max)) faux(k, nom + ' décimale : par exemple ' + exD);
        if (d[k + 'Dms'] && (deg === null || Math.abs(deg) > max)) faux(k + 'Dms', nom + ' en degrés : par exemple ' + exG);
        if (dec !== null && deg !== null && Math.abs(dec - deg) > 0.001) faux(k + 'Dms', nom + ' : la valeur décimale et la valeur en degrés ne désignent pas le même point');
      });
      if (!!(d.gpsLon || d.gpsLonDms) !== !!(d.gpsLat || d.gpsLatDms)) faux(d.gpsLat || d.gpsLatDms ? 'gpsLon' : 'gpsLat', 'Coordonnées : indiquez la longitude et la latitude');
    } else if (S.sections.some(sec => sec.champs.some(f => f.t === 'gps')) && (d.gpsLon || d.gpsLat)) {
      const lire = (v, lettres) => {
        const t = String(v || '').trim();
        let m = /^-?(\d{1,3})([.,]\d+)?$/.exec(t);
        if (m) return { format: 'décimal', deg: +m[1] };
        const degres = '(\\d{1,3})([.,]\\d+)?\\s*°(?:\\s*[0-5]?\\d\\s*[\'’′](?:\\s*[0-5]?\\d(?:[.,]\\d+)?\\s*(?:["”″]|\'\'))?)?';
        m = new RegExp('^' + degres + '\\s*[' + lettres + ']$', 'i').exec(t) || new RegExp('^[' + lettres + ']\\s*' + degres + '$', 'i').exec(t);
        return m ? { format: 'degrés', deg: +m[1] } : null;
      };
      const lat = lire(d.gpsLat, 'NS'), lon = lire(d.gpsLon, 'EOW');
      if (!lat || lat.deg > 90) faux('gpsLat', 'Latitude : en décimales (6,3654) ou en degrés avec N (6°21\'55" N)');
      if (!lon || lon.deg > 180) faux('gpsLon', 'Longitude : en décimales (2,3912) ou en degrés avec E (2°23\'28" E)');
      if (lat && lon && lat.format !== lon.format) faux('gpsLat', 'Latitude et longitude doivent être dans le même format');
    }
    [['dateDebut', 'dateConsultation', 'La date de début des symptômes ne peut pas être après la date de consultation'],
     ['dateConsultation', 'datePrelevement', 'La date de prélèvement ne peut pas être avant la date de consultation'],
     ['dateConsultation', 'dateNotification', 'La date de notification ne peut pas être avant la date de consultation'],
     ['datePrelevement', 'dateEnvoi', 'La date d\u2019envoi ne peut pas être avant la date de prélèvement'],
     ['dateEnvoi', 'labReception', 'La réception au laboratoire ne peut pas être avant l\u2019envoi']].concat(['dateDebut', 'dateConsultation', 'datePrelevement'].map(k => ['dateNaissance', k, 'La date de naissance ne peut pas être après les autres dates']))
      .forEach(([a, b, msg]) => { if (type === 'autres_deces' && a === 'dateConsultation' && b === 'dateNotification') return; if (d[a] && d[b] && d[a] > d[b] && !ordre.some(x => x.k === b)) faux(b, msg); });
    ordre.forEach(x => faux(x.k, x.l, true));
    if (d.maladie === 'Méningite' && [].concat(d.prelevements || []).indexOf('Aucun') !== -1) faux('prelevements', 'Méningite : le prélèvement est obligatoire, « Aucun » n\u2019est pas permis');
    if (type === 'deces_neonatal') {
      if (d.dateNaissance && d.dateAccouchement && d.dateNaissance !== d.dateAccouchement) faux('dateAccouchement', 'La date de l\u2019accouchement doit être la date de naissance');
    }
    if (type === 'deces_neonatal' && Number(d.ageJours) > 28) faux('ageJours', 'Plus de 28 jours : ce n\u2019est pas un décès néonatal. Corrigez l\u2019âge ou utilisez la fiche des autres décès');
    S.sections.forEach(sec => sec.champs.forEach(f => { if (f.t === 'tel' && d[f.k] && !/^01\d{8}$/.test(d[f.k]) && visible(S, sec, f, d)) faux(f.k, f.l + ' : 10 chiffres commençant par 01'); }));
    return m;
  }
  const manquants = (type, d) => manquantsDetail(type, d).map(x => x.l);

  const estHopital = t => ['HZ', 'CHD', 'CHUD', 'CHU', 'CNHU'].indexOf(t) !== -1;
  return { sigleSite, delaiApparition, PRODUIT, nouveauNe, PAYS_ETR, completerGps, repartirDuree, asymetrie, DATES_VACCIN, estHopital, fsProches, sigleZone, incoherences, MALADIES_EPI, SCHEMAS, ORDRE, REPORT, cond, nonVide, manquants, manquantsDetail, ageAns, nombre, visible,
    meta: (type, d) => SCHEMAS[type].meta(d),
    types: () => ORDRE.map(t => SCHEMAS[t]) };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = FicheSchemas;
