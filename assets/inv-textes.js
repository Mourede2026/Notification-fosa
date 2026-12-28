/* Rapport d'investigation : catalogues (constats, mesures) et génération automatique des textes
   (contexte, objectifs, méthodes, constats, mesures, conclusion, recommandations) à partir des cas rattachés et des cases cochées. */
const InvTexte = (function () {
  'use strict';
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const dl = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? (+m[3] === 1 ? '1er' : +m[3]) + ' ' + MOIS[+m[2] - 1] + ' ' + m[1] : ''; };
  const minus = t => t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
  const pl = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);
  const de = x => (/^[aeiouyhéèêâîôûAEIOUYHÉÈ]/.test(x) ? 'd’' : 'de ') + x;
  const pct = (a, b) => b ? (Math.round(1000 * a / b) / 10).toString().replace('.', ',') + ' %' : '';
  const liste = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1];

  // ---- Familles de maladies
  const FAMILLES = [['rougeole', /ROUGEOLE/], ['cholera', /CHOLERA|SHIGELL|TYPHOIDE|DIARRH/], ['meningite', /MENINGITE/], ['fievrejaune', /FIEVRE JAUNE/], ['fhv', /LASSA|EBOLA|MARBURG|FHV|HEMORRAG|DENGUE|CHIKUNGUNYA/], ['mpox', /MPOX|VARIOLE/], ['rage', /RAGE|MORSURE/], ['pfa', /PFA|POLIO|PARALYSIE/], ['tetanos', /TETANOS/], ['diphterie', /DIPHTERIE/]];
  const famille = m => { const n = U.norm(m); const f = FAMILLES.find(x => x[1].test(n)); return f ? f[0] : 'autre'; };
  const NOMS = { rougeole: 'Rougeole', cholera: 'Maladies diarrhéiques / choléra', meningite: 'Méningite', fievrejaune: 'Fièvre jaune', fhv: 'Fièvres hémorragiques virales', mpox: 'Mpox', rage: 'Rage / morsures', pfa: 'PFA / poliomyélite', tetanos: 'Tétanos néonatal', diphterie: 'Diphtérie', autre: '' };

  // Éléments : 'id|libellé (case à cocher)|phrase du constat|recommandation|responsable|échéance'
  const E = l => l.map(x => { const p = x.split('|'); return { id: p[0], l: p[1], t: p[2], r: p[3] || '', resp: p[4] || '', delai: p[5] || '' }; });
  const CONSTATS_GEN = [
    { g: 'Communauté et environnement', items: E([
      'c_contact|Liens épidémiologiques entre les cas (même famille, voisinage)|les cas présentent des liens épidémiologiques (même concession, voisinage ou lieu fréquenté)|Renforcer l’identification et le suivi des contacts autour des cas|Équipe cadre de la zone sanitaire|Immédiat',
      'c_rassemblement|Rassemblement ou événement récent (marché, cérémonie, école, funérailles)|un rassemblement ou un événement communautaire récent a pu favoriser la transmission|Sensibiliser sur les risques liés aux rassemblements en période d’épidémie|Mairie / ZS|1 semaine',
      'c_mouvement|Voyage ou mouvement de population récent|des mouvements de population ou des voyages récents ont été rapportés|Renforcer la surveillance aux points d’entrée et dans les zones frontalières|ZS / DDS|1 mois',
      'c_eau|Accès insuffisant à l’eau potable|l’accès à l’eau potable est insuffisant dans la localité|Améliorer l’approvisionnement en eau potable et promouvoir le traitement de l’eau à domicile|Mairie / Hydraulique|1 mois',
      'c_assain|Hygiène et assainissement défectueux (latrines, ordures)|les conditions d’hygiène et d’assainissement sont défectueuses (latrines, gestion des déchets)|Assainir le milieu et promouvoir l’usage des latrines et le lavage des mains|Mairie / ZS|1 mois',
      'c_promiscuite|Promiscuité, surpeuplement des habitations|la promiscuité dans les habitations favorise la transmission|Sensibiliser sur l’aération des habitations et la limitation des contacts|ZS|1 mois',
      'c_tradi|Recours initial aux tradipraticiens ou à l’automédication|les malades ont d’abord eu recours à l’automédication ou aux tradipraticiens avant de consulter|Impliquer les tradipraticiens et les relais communautaires dans la référence précoce des cas|ZS / Relais communautaires|1 mois',
      'c_refus|Résistance ou refus de la communauté|une résistance de la communauté aux mesures de riposte a été observée|Renforcer le dialogue communautaire avec les leaders locaux et religieux|ZS / Mairie|Immédiat',
      'c_sensib|Faible connaissance de la maladie et des mesures de prévention|la connaissance de la maladie et des moyens de prévention est faible dans la communauté|Intensifier la communication pour le changement de comportement|ZS / Relais communautaires|Permanent']) },
    { g: 'Formation sanitaire et prise en charge', items: E([
      'f_retard|Retard de détection ou de notification|un retard de détection et de notification a été constaté|Renforcer la notification immédiate des cas suspects dès leur détection|Responsable de la FS|Permanent',
      'f_def|Définition de cas non maîtrisée par les agents|la définition de cas n’est pas maîtrisée par tous les agents de santé|Recycler les agents de santé sur les définitions de cas et la surveillance|ZS|1 mois',
      'f_intrants|Rupture de médicaments, intrants ou fournitures|des ruptures de médicaments, d’intrants ou de fournitures ont été notées|Approvisionner la formation sanitaire en médicaments et intrants nécessaires|ZS / DDS|Immédiat',
      'f_protocole|Absence de protocoles de prise en charge|les agents ne disposent pas de protocoles de prise en charge|Doter les formations sanitaires de protocoles et de supports de prise en charge|ZS|1 semaine',
      'f_isolement|Précautions standard insuffisantes / absence d’isolement|les précautions standard et l’isolement des cas sont insuffisants|Renforcer la prévention et le contrôle des infections (équipements de protection, isolement)|ZS / Responsable de la FS|1 semaine',
      'f_registre|Registres et fiches mal ou incomplètement remplis|les registres et fiches de notification sont incomplètement remplis|Superviser la tenue des registres et le remplissage des fiches|ZS|1 mois',
      'f_formation|Personnel non formé sur la maladie|le personnel n’a pas été formé à la prise en charge de la maladie|Former le personnel à la prise en charge et à la riposte|ZS / DDS|1 mois']) },
    { g: 'Surveillance et laboratoire', items: E([
      's_sousnotif|Cas retrouvés non notifiés (sous-notification)|des cas non notifiés ont été retrouvés lors de la revue des registres et de la recherche active|Renforcer la surveillance active et la revue régulière des registres|ZS|Permanent',
      's_labo_retard|Retard d’acheminement ou de rendu des résultats du laboratoire|des retards dans l’acheminement des échantillons ou le rendu des résultats ont été constatés|Améliorer le circuit de transport des échantillons et le retour des résultats|ZS / DDS / Laboratoire|1 mois',
      's_echant_ina|Échantillons non adéquats ou insuffisants|des échantillons non adéquats ou en nombre insuffisant ont été prélevés|Former les agents au prélèvement, à la conservation et au transport des échantillons|ZS / Laboratoire|1 mois',
      's_comite|Comité de gestion des urgences sanitaires non réuni|le comité de gestion des urgences sanitaires ne s’est pas réuni régulièrement|Réunir régulièrement le comité de gestion des urgences sanitaires|DDS / ZS|1 semaine']) }
  ];
  const CONSTATS_FAM = {
    rougeole: E(['r_couv|Faible couverture vaccinale (RR)|la couverture vaccinale contre la rougeole est faible dans la localité|Rattraper les enfants non vaccinés et renforcer la vaccination de routine (RR1/RR2)|ZS / PEV|1 mois', 'r_nonvacc|Poches d’enfants non vaccinés|des poches d’enfants non vaccinés ou zéro dose ont été identifiées|Organiser des séances de vaccination de rattrapage dans les poches identifiées|ZS / PEV|1 semaine', 'r_vita|Vitamine A non administrée aux cas|la vitamine A n’a pas été administrée systématiquement aux cas|Administrer la vitamine A à tous les cas de rougeole|Responsable de la FS|Immédiat', 'r_rupvacc|Rupture de vaccins ou de consommables de vaccination|des ruptures de vaccins ou de consommables de vaccination ont été signalées|Sécuriser l’approvisionnement en vaccins et consommables|DDS / PEV|Immédiat']),
    cholera: E(['h_eau|Eau de boisson non potable / non traitée|l’eau de boisson utilisée n’est ni potable ni traitée|Chlorer les points d’eau et distribuer des produits de traitement de l’eau|Hydraulique / ZS|Immédiat', 'h_defec|Défécation à l’air libre / absence de latrines|la défécation à l’air libre est pratiquée en l’absence de latrines suffisantes|Promouvoir l’assainissement total piloté par la communauté|Mairie / ZS|1 mois', 'h_mains|Absence de dispositif de lavage des mains|aucun dispositif de lavage des mains n’est disponible dans les ménages et lieux publics|Installer des dispositifs de lavage des mains et sensibiliser|ZS / Mairie|1 semaine', 'h_aliments|Aliments vendus dans de mauvaises conditions d’hygiène|la vente d’aliments se fait dans de mauvaises conditions d’hygiène|Contrôler l’hygiène alimentaire sur les marchés et lieux de restauration|Mairie / Hygiène|1 semaine']),
    meningite: E(['m_saison|Saison sèche / harmattan|la survenue des cas coïncide avec la saison sèche et l’harmattan, période propice à la méningite|Renforcer la sensibilisation et la préparation avant la saison à risque|ZS / DDS|Permanent', 'm_surpeuple|Surpeuplement (écoles, internats, domiciles)|les cas surviennent dans des milieux surpeuplés|Limiter la promiscuité et aérer les lieux collectifs|ZS|1 semaine', 'm_antibio|Antibiotiques de prise en charge indisponibles|les antibiotiques de prise en charge ne sont pas toujours disponibles|Assurer la disponibilité des antibiotiques et du matériel de ponction lombaire|ZS / DDS|Immédiat']),
    fievrejaune: E(['j_couv|Faible couverture vaccinale contre la fièvre jaune|la couverture vaccinale contre la fièvre jaune est faible|Renforcer la vaccination de routine et organiser une riposte vaccinale|ZS / PEV|1 mois', 'j_gites|Nombreux gîtes larvaires autour des habitations|de nombreux gîtes larvaires ont été observés autour des habitations|Conduire des actions de lutte antivectorielle et d’assainissement|Mairie / ZS|1 semaine']),
    fhv: E(['v_rongeur|Présence de rongeurs dans les habitations|la présence de rongeurs dans les habitations et les lieux de stockage des vivres a été constatée|Sensibiliser sur la lutte contre les rongeurs et la conservation des aliments|ZS / Mairie|1 semaine', 'v_fluides|Contact avec les fluides corporels des malades|des contacts non protégés avec des fluides corporels de malades ont été rapportés|Renforcer l’usage des équipements de protection et la prévention des infections|ZS / Responsable de la FS|Immédiat', 'v_funerailles|Funérailles à risque|des funérailles à risque ont été organisées|Organiser des inhumations dignes et sécurisées|ZS / Mairie|Immédiat', 'v_contacts|Contacts non listés ou non suivis|des contacts n’ont pas été listés ou suivis|Lister et suivre quotidiennement tous les contacts pendant 21 jours|ZS|Immédiat']),
    mpox: E(['x_contact|Contact étroit avec un cas confirmé|des contacts étroits avec un cas confirmé ont été identifiés|Identifier, suivre et informer tous les contacts|ZS|Immédiat', 'x_stigma|Stigmatisation des malades|une stigmatisation des malades freine la consultation précoce|Sensibiliser pour réduire la stigmatisation et encourager la consultation|ZS / Relais communautaires|1 semaine']),
    rage: E(['g_chiens|Chiens non vaccinés contre la rage|de nombreux chiens ne sont pas vaccinés contre la rage|Organiser une campagne de vaccination des chiens|Élevage / Mairie / ZS|1 mois', 'g_errance|Chiens errants non contrôlés|la divagation des chiens n’est pas contrôlée|Maîtriser la divagation canine|Mairie / Élevage|1 mois', 'g_pep|Prophylaxie post-exposition non reçue ou incomplète|la prophylaxie post-exposition n’a pas été reçue ou est incomplète pour des personnes exposées|Garantir l’accès au vaccin et au sérum antirabiques et le suivi des personnes exposées|DDS / ZS|Immédiat']),
    pfa: E(['p_couv|Faible couverture vaccinale en poliomyélite|la couverture vaccinale en poliomyélite est faible|Renforcer la vaccination de routine et organiser un rattrapage|ZS / PEV|1 mois', 'p_selles|Prélèvement de selles non réalisé dans les délais|le prélèvement de selles n’a pas été réalisé dans les 14 jours suivant le début de la paralysie|Rappeler l’obligation de prélever deux selles dans les 14 jours|ZS|Permanent']),
    tetanos: E(['t_domicile|Accouchement à domicile ou en conditions non aseptiques|l’accouchement a eu lieu à domicile ou dans des conditions non aseptiques|Promouvoir l’accouchement assisté en formation sanitaire|ZS / Maternité|Permanent', 't_vat|Mère non vaccinée contre le tétanos (Td/VAT)|la mère n’était pas à jour de la vaccination antitétanique|Renforcer la vaccination Td des femmes enceintes et en âge de procréer|ZS / PEV|1 mois', 't_cordon|Soins du cordon ombilical inappropriés|des pratiques inappropriées de soins du cordon ont été rapportées|Sensibiliser sur les soins appropriés du cordon ombilical|ZS / Relais communautaires|1 mois']),
    diphterie: E(['d_couv|Faible couverture vaccinale en DTC/Penta|la couverture vaccinale en vaccin contenant la diphtérie est faible|Rattraper les enfants non ou incomplètement vaccinés|ZS / PEV|1 mois', 'd_antitox|Antitoxine diphtérique ou antibiotiques indisponibles|l’antitoxine diphtérique ou les antibiotiques ne sont pas disponibles|Assurer la disponibilité de l’antitoxine et des antibiotiques|DDS|Immédiat', 'd_chimio|Chimioprophylaxie des contacts non réalisée|la chimioprophylaxie des contacts n’a pas été réalisée|Administrer la chimioprophylaxie aux contacts|ZS|Immédiat'])
  };
  const MESURES_GEN = E(['a_alerte|Alerte donnée et notification de l’épidémie aux niveaux supérieurs|L’alerte a été donnée et l’épidémie notifiée à la direction départementale de la santé et au niveau national', 'a_comite|Réunion du comité de gestion des urgences sanitaires|Le comité de gestion des urgences sanitaires a été réuni', 'a_active|Recherche active des cas dans la communauté et les formations sanitaires|Une recherche active des cas a été menée dans la communauté et dans les formations sanitaires', 'a_pec|Prise en charge gratuite des cas|Les cas ont été pris en charge selon les protocoles nationaux', 'a_labo|Prélèvements et envoi au laboratoire|Des échantillons ont été prélevés et acheminés au laboratoire de référence', 'a_contacts|Identification et suivi des contacts|Les contacts ont été identifiés et suivis', 'a_sensib|Sensibilisation et mobilisation communautaire|Des séances de sensibilisation et de mobilisation communautaire ont été organisées avec les relais et les leaders locaux', 'a_formation|Formation / recyclage des agents de santé|Les agents de santé ont été formés ou recyclés sur la maladie', 'a_intrants|Approvisionnement en médicaments, intrants et équipements|La formation sanitaire a été approvisionnée en médicaments, intrants et équipements', 'a_supervision|Supervision et renforcement de la surveillance|La surveillance a été renforcée et les formations sanitaires supervisées', 'a_info|Information des autorités locales et administratives|Les autorités locales et administratives ont été informées']);
  const MESURES_FAM = {
    rougeole: E(['r_riposte|Riposte vaccinale autour des cas (RR)|Une riposte vaccinale a été organisée autour des cas', 'r_vita|Administration de la vitamine A aux cas|La vitamine A a été administrée aux cas', 'r_rattrapage|Rattrapage vaccinal des enfants non vaccinés|Un rattrapage vaccinal des enfants non vaccinés a été réalisé']),
    cholera: E(['h_chlore|Chloration de l’eau et des points d’eau|Les points d’eau ont été chlorés et des produits de traitement de l’eau distribués', 'h_desinf|Désinfection des domiciles et lieux à risque|Les domiciles des cas et les lieux à risque ont été désinfectés', 'h_sro|Mise en place d’un site de réhydratation / SRO|Un point de réhydratation orale (SRO) a été installé', 'h_mains|Promotion du lavage des mains et de l’hygiène|Le lavage des mains et l’hygiène ont été promus']),
    meningite: E(['m_chimio|Antibioprophylaxie des contacts|Une antibioprophylaxie a été administrée aux contacts', 'm_vacc|Riposte vaccinale|Une riposte vaccinale a été organisée', 'm_ponction|Ponction lombaire et prélèvement de LCR|Des ponctions lombaires ont été réalisées et le LCR prélevé']),
    fievrejaune: E(['j_vacc|Riposte vaccinale contre la fièvre jaune|Une riposte vaccinale contre la fièvre jaune a été organisée', 'j_lav|Lutte antivectorielle|Des actions de lutte antivectorielle ont été menées']),
    fhv: E(['v_isol|Isolement des cas|Les cas ont été isolés', 'v_epi|Dotation en équipements de protection individuelle|Les agents ont été dotés d’équipements de protection individuelle', 'v_inhum|Inhumations dignes et sécurisées|Des inhumations dignes et sécurisées ont été organisées', 'v_rongeur|Lutte contre les rongeurs|Des actions de lutte contre les rongeurs ont été menées']),
    mpox: E(['x_isol|Isolement des cas|Les cas ont été isolés', 'x_vacc|Vaccination des contacts|Les contacts ont été vaccinés']),
    rage: E(['g_pep|Prophylaxie post-exposition (vaccin ± sérum)|Les personnes exposées ont reçu la prophylaxie post-exposition', 'g_vacc|Vaccination des chiens|Une vaccination des chiens a été organisée', 'g_obs|Observation de l’animal mordeur|L’animal mordeur a été mis en observation']),
    pfa: E(['p_selles|Prélèvement de selles chez le cas et ses contacts|Des échantillons de selles ont été prélevés chez le cas et ses contacts', 'p_avs|Riposte vaccinale (campagne de vaccination antipolio)|Une riposte vaccinale antipolio a été organisée']),
    tetanos: E(['t_vat|Vaccination Td des femmes en âge de procréer|Les femmes en âge de procréer ont été vaccinées avec le Td', 't_soins|Prise en charge du nouveau-né|Le nouveau-né a été pris en charge selon le protocole']),
    diphterie: E(['d_antitox|Administration de l’antitoxine et antibiothérapie|L’antitoxine diphtérique et l’antibiothérapie ont été administrées', 'd_chimio|Chimioprophylaxie des contacts|Une chimioprophylaxie a été administrée aux contacts', 'd_vacc|Rattrapage vaccinal|Un rattrapage vaccinal a été organisé'])
  };
  // Recommandations habituelles (toujours proposées), par famille
  const RECO_GEN = [['Poursuivre la surveillance active et la notification immédiate des cas suspects', 'Zone sanitaire', 'Permanent'], ['Organiser une restitution des résultats de l’investigation aux autorités locales et à la communauté', 'DDS / Zone sanitaire', '2 semaines'], ['Transmettre le rapport et les listes linéaires des cas au niveau national', 'DDS', '2 semaines']];
  const RECO_FAM = { rougeole: [['Évaluer la couverture vaccinale et organiser un rattrapage dans les zones à faible couverture', 'ZS / PEV', '1 mois']], cholera: [['Assurer la disponibilité permanente de l’eau potable, des latrines et de dispositifs de lavage des mains', 'Mairie / ZS', '1 mois']], meningite: [['Préparer la riposte avant chaque saison à risque (stocks d’antibiotiques et de vaccins)', 'DDS / ZS', 'Avant la saison sèche']], fievrejaune: [['Maintenir une couverture vaccinale élevée contre la fièvre jaune', 'ZS / PEV', 'Permanent']], fhv: [['Maintenir le dispositif de prévention et de contrôle des infections dans les formations sanitaires', 'ZS / DDS', 'Permanent']], rage: [['Pérenniser la vaccination des chiens et sensibiliser sur la conduite à tenir après une morsure', 'Élevage / ZS', 'Permanent']], pfa: [['Maintenir la surveillance des PFA et la couverture vaccinale antipolio', 'ZS / PEV', 'Permanent']], tetanos: [['Promouvoir l’accouchement propre et la vaccination Td des femmes enceintes', 'ZS', 'Permanent']] };
  const DEF_CAS = { rougeole: 'Toute personne présentant de la fièvre et une éruption cutanée maculo-papuleuse, accompagnées de toux, de coryza ou de conjonctivite', cholera: 'Toute personne présentant au moins trois selles liquides par jour, avec ou sans déshydratation', meningite: 'Toute personne présentant une fièvre brutale avec raideur de la nuque ou autre signe méningé', fievrejaune: 'Toute personne présentant une fièvre aiguë suivie d’un ictère dans les deux semaines', fhv: 'Toute personne présentant une fièvre aiguë associée à des signes hémorragiques ou à un contact avec un cas', mpox: 'Toute personne présentant une éruption vésiculo-pustuleuse avec fièvre, adénopathies ou contact avec un cas', rage: 'Toute personne exposée à une morsure, griffure ou léchage par un animal suspect de rage', pfa: 'Tout enfant de moins de 15 ans présentant une paralysie flasque aiguë', tetanos: 'Tout nouveau-né ayant normalement sucé et pleuré les deux premiers jours puis ayant présenté une raideur et des spasmes entre 3 et 28 jours', diphterie: 'Toute personne présentant une pharyngite avec fausses membranes adhérentes', autre: '' };
  const COURT = { notifInvest: 'le délai entre la notification et l’investigation', envoiLabo: 'le délai de rendu des résultats du laboratoire', detect1: 'le délai entre l’apparition du cas index et sa présentation à la formation sanitaire', detect2: 'le délai de notification à la zone sanitaire après la détection du premier cas', detect3: 'le délai cumulé entre l’apparition du cas index et la notification à la zone sanitaire', riposte: 'le délai de la riposte après la notification', retourRapport: 'le délai de finalisation du rapport' };

  const constatsDe = m => CONSTATS_GEN.slice().map(g => g); // groupes généraux
  const groupesConstats = m => { const f = famille(m), g = []; if (CONSTATS_FAM[f]) g.push({ g: 'Spécifiques : ' + NOMS[f], items: CONSTATS_FAM[f] }); return g.concat(CONSTATS_GEN); };
  const mesuresListe = m => { const f = famille(m); return { specifiques: MESURES_FAM[f] || [], generales: MESURES_GEN, famille: f }; };
  const tousConstats = m => groupesConstats(m).reduce((a, g) => a.concat(g.items), []);
  const toutesMesures = m => { const x = mesuresListe(m); return x.specifiques.concat(x.generales); };

  // ---- Contexte de génération
  function contexte(e, d, fiches) { const a = InvCanevas.stats(fiches, d), v = InvCanevas.valeurs(d, a); return { e, d, fiches: fiches || [], a, v, f: famille(e.Maladie) }; }
  const nonExclus = C => C.fiches.filter(x => x.Statut !== 'Exclu');
  const ref = f => String((f.Data && f.Data.DateDebut) || f.DateNotification || '').slice(0, 10);
  function resume(C) {
    const f = nonExclus(C), o = { n: f.length };
    o.deces = f.filter(x => x.Deces === 'Oui').length; o.conf = f.filter(x => x.Statut === 'Confirmé').length;
    const dates = f.map(ref).filter(Boolean).sort(); o.debut = dates[0] || ''; o.fin = dates[dates.length - 1] || '';
    const sem = f.map(x => Number(x.Semaine)).filter(Boolean).sort((x, y) => x - y); o.s1 = sem[0]; o.s2 = sem[sem.length - 1];
    const fs = f.map(x => x.FSNom).filter((x, i, t) => x && t.indexOf(x) === i); o.fs = fs;
    return o;
  }
  const lieu = C => [C.e.Localite ? 'la localité ' + de(C.e.Localite) : '', C.e.Arrondissement ? 'l’arrondissement ' + de(C.e.Arrondissement) : '', C.e.Commune ? 'la commune ' + de(C.e.Commune) : '', C.d.zoneSanitaire ? 'la zone sanitaire ' + C.d.zoneSanitaire : ''].filter(Boolean);
  const periode = C => C.e.DateDebut || C.e.DateFin ? 'du ' + (dl(C.e.DateDebut) || '…') + ' au ' + (dl(C.e.DateFin) || '…') : '';
  const maladie = C => C.e.Maladie || 'la maladie investiguée';

  // ---- Générateurs
  const G = {
    intro(C) {
      const r = resume(C), l = lieu(C), p = [], idx = C.a.index || {}, d1 = (C.d.casIndex || {}).date || idx.date || r.debut;
      if (r.n) {
        const fsTxt = r.fs.length === 1 ? 'par la formation sanitaire ' + r.fs[0] : r.fs.length > 1 ? 'par ' + r.fs.length + ' formations sanitaires (' + liste(r.fs.slice(0, 3)) + (r.fs.length > 3 ? '…' : '') + ')' : '';
        p.push('Du ' + dl(r.debut) + ' au ' + dl(r.fin) + (r.s1 ? ' (semaines épidémiologiques S' + r.s1 + (r.s2 !== r.s1 ? ' à S' + r.s2 : '') + ')' : '') + ', ' + pl(r.n, 'cas', 'cas') + ' de ' + maladie(C) + (r.conf ? ' (dont ' + r.conf + ' confirmé' + (r.conf > 1 ? 's' : '') + ')' : '') + (r.deces ? ', avec ' + pl(r.deces, 'décès', 'décès') : '') + ', ont été notifiés ' + fsTxt + (l.length ? ' dans ' + liste(l) : '') + '.');
        if (d1) p.push('Le premier cas détecté date du ' + dl(d1) + (idx.lieu && !C.d.casIndex.lieu ? ' (' + idx.lieu + ')' : C.d.casIndex.lieu ? ' (' + C.d.casIndex.lieu + ')' : '') + '.');
      } else p.push('Des cas de ' + maladie(C) + ' ont été notifiés' + (l.length ? ' dans ' + liste(l) : '') + '.');
      p.push('Cette situation a conduit l’équipe cadre de la zone sanitaire à organiser une investigation' + (periode(C) ? ' ' + periode(C) : '') + ' afin de confirmer la situation, d’en identifier les causes et de mettre en œuvre la riposte adaptée.');
      return p.join(' ');
    },
    objectifs(C) {
      const m = maladie(C), vacc = ['rougeole', 'fievrejaune', 'meningite', 'pfa', 'tetanos', 'diphterie'].indexOf(C.f) !== -1;
      return 'Objectif général : investiguer les cas de ' + m + (C.e.Localite ? ' survenus dans la localité ' + de(C.e.Localite) : '') + ' afin de contrôler la situation.\nObjectifs spécifiques :\n- Confirmer la situation et décrire les cas selon le temps, le lieu et la personne ;\n- Identifier les facteurs de risque et les sources de transmission' + (vacc ? ' (dont le statut vaccinal des cas)' : '') + ' ;\n- Rechercher activement d’autres cas dans la communauté et les formations sanitaires ;\n- Évaluer la promptitude et la qualité de la détection, de l’investigation et de la riposte ;\n- Proposer des mesures de contrôle et de prévention adaptées.';
    },
    methodes(C) {
      const r = (C.d.recherche || {}), p = [], def = C.d.definitionCas || DEF_CAS[C.f];
      p.push('Il s’agit d’une étude descriptive' + (periode(C) ? ' menée ' + periode(C) : '') + (lieu(C).length ? ' dans ' + liste(lieu(C)) : '') + '.');
      if (def) p.push('Définition de cas : ' + minus(def) + '.');
      p.push('Les données ont été collectées à partir des fiches de notification (' + pl(C.fiches.length, 'fiche') + '), de la revue des registres des formations sanitaires, d’entretiens avec les malades, leurs familles et les agents de santé' + (r.casAdd !== undefined && r.casAdd !== '' ? ', et d’une recherche active des cas dans la communauté' : '') + '.');
      if (r.echantillons) p.push(pl(Number(r.echantillons), 'échantillon') + ' ont été prélevés et envoyés au laboratoire.');
      p.push('Les données ont été analysées sous forme de tableaux et de graphiques (courbe épidémique, taux d’attaque, létalité, répartition par sexe, âge, statut vaccinal et signes cliniques).');
      return p.join(' ');
    },
    constats(C) {
      const d = C.d, r = d.recherche || {}, l = [], coche = d.constats || {};
      if (r.casAdd !== undefined && r.casAdd !== '') l.push('La recherche active des cas a permis d’identifier ' + (Number(r.casAdd) ? pl(Number(r.casAdd), 'cas additionnel') : 'aucun cas additionnel') + ' dans la communauté et les formations sanitaires.');
      if (r.echantillons) l.push(pl(Number(r.echantillons), 'échantillon') + ' ont été prélevés' + (r.positifs !== undefined && r.positifs !== '' ? ', dont ' + Number(r.positifs) + ' positif' + (Number(r.positifs) > 1 ? 's' : '') : '') + '.');
      groupesConstats(C.e.Maladie).forEach(g => { const t = g.items.filter(i => coche[i.id]).map(i => i.t); if (t.length) l.push('- ' + g.g.replace(/^Spécifiques : /, '') + ' : ' + t.join(' ; ') + '.'); });
      if (d.constatsAutre) l.push('- Autres constats : ' + d.constatsAutre.trim());
      return l.join('\n');
    },
    mesures(C) {
      const d = C.d, coche = d.mesuresCochees || {}, t = toutesMesures(C.e.Maladie).filter(i => coche[i.id]).map(i => '- ' + i.t + '.');
      if (d.mesuresAutre) t.push('- ' + d.mesuresAutre.trim());
      return t.length ? 'Les mesures suivantes ont été prises :\n' + t.join('\n') : '';
    },
    interpretation(C) {
      const v = C.v, a = C.a, r = resume(C), p = [], n = v.n, lets = n ? Math.round(1000 * v.deces / n) / 10 : 0;
      const nbCas = n || r.n;
      p.push('L’investigation menée' + (periode(C) ? ' ' + periode(C) : '') + (lieu(C).length ? ' dans ' + liste(lieu(C)) : '') + ' a permis de documenter ' + pl(nbCas, 'cas', 'cas') + ' de ' + maladie(C) + (v.classif.confirme ? ', dont ' + v.classif.confirme + ' confirmé' + (v.classif.confirme > 1 ? 's' : '') : '') + (v.deces ? ' et ' + pl(v.deces, 'décès', 'décès') + ' (létalité de ' + pct(v.deces, nbCas) + ')' : ', sans décès') + '.');
      const loc = v.localites.filter(x => Number(x.population) > 0);
      if (loc.length) { const tc = loc.reduce((s, x) => s + (Number(x.cas) || 0), 0), tp = loc.reduce((s, x) => s + Number(x.population), 0); p.push('Le taux d’attaque global est de ' + pct(tc, tp) + '.'); }
      const prof = [], sx = v.sexe.M + v.sexe.F; if (sx) prof.push(v.sexe.M >= v.sexe.F ? 'le sexe masculin (' + pct(v.sexe.M, sx) + ')' : 'le sexe féminin (' + pct(v.sexe.F, sx) + ')');
      const ages = InvCanevas.agesDe(C.d).filter(x => x[0] !== 'inc'), top = ages.slice().sort((x, y) => v.age[y[0]] - v.age[x[0]])[0], ta = ages.reduce((s, x) => s + v.age[x[0]], 0);
      if (ta && v.age[top[0]]) prof.push('la tranche d’âge « ' + top[1].toLowerCase() + ' » (' + pct(v.age[top[0]], ta) + ')');
      if (prof.length) p.push('Les cas touchent surtout ' + liste(prof) + '.');
      const tv = v.vaccin.vaccine + v.vaccin.non; if (tv && v.vaccin.non) p.push(pct(v.vaccin.non, tv) + ' des cas dont le statut vaccinal est connu n’étaient pas vaccinés.');
      const fact = tousConstats(C.e.Maladie).filter(i => (C.d.constats || {})[i.id]).map(i => minus(i.l));
      p.push(fact.length ? 'Les principaux facteurs identifiés sont : ' + liste(fact) + '.' : 'Aucun facteur favorisant particulier n’a été renseigné.');
      const retards = []; Object.keys(COURT).forEach(k => { const x = (C.d.eval || {})[k]; if (!x) return; const n2 = InvCanevas.intervalle(x.d1, x.d2), ob = objectif(k); if (n2 !== null && ob !== null && n2 > ob) retards.push(COURT[k]); });
      if (retards.length) p.push('L’auto-évaluation montre que les objectifs de promptitude n’ont pas été respectés pour : ' + liste(retards) + '.');
      const nm = toutesMesures(C.e.Maladie).filter(i => (C.d.mesuresCochees || {})[i.id]).length;
      if (nm) p.push(nm > 1 ? nm + ' mesures de riposte ont été mises en œuvre.' : 'Une mesure de riposte a été mise en œuvre.');
      p.push(C.e.Statut === 'Clôturée' ? 'L’épidémie est considérée comme maîtrisée.' : 'La situation reste à surveiller : la poursuite des mesures de riposte et de la surveillance active est nécessaire.');
      return p.join(' ');
    }
  };
  const objectif = k => { const I = InvCanevas.IND; for (const g of Object.keys(I)) { const x = I[g].find(i => i[0] === k); if (x) return x[2] === undefined ? null : x[2]; } return null; };

  // Recommandations / actions de santé publique
  function actions(C) {
    const vus = {}, out = [], ajoute = (a, r, dl_) => { if (a && !vus[a]) { vus[a] = 1; out.push({ action: a, responsable: r || '', delai: dl_ || '' }); } };
    tousConstats(C.e.Maladie).filter(i => (C.d.constats || {})[i.id]).forEach(i => ajoute(i.r, i.resp, i.delai));
    Object.keys(COURT).forEach(k => { const x = (C.d.eval || {})[k]; if (!x) return; const n2 = InvCanevas.intervalle(x.d1, x.d2), ob = objectif(k); if (n2 !== null && ob !== null && n2 > ob) ajoute('Améliorer ' + COURT[k] + ' (objectif : ' + (ob <= 1 ? '24 heures' : ob === 2 ? '48 heures' : ob + ' jours') + ')', 'Zone sanitaire', 'Permanent'); });
    (RECO_FAM[C.f] || []).concat(RECO_GEN).forEach(x => ajoute(x[0], x[1], x[2]));
    return out;
  }
  const actionsEffectives = C => (C.d.actions || []).filter(x => x.action).length ? C.d.actions.filter(x => x.action) : actions(C);
  const CLES = ['intro', 'objectifs', 'methodes', 'constats', 'mesures', 'interpretation'];
  const generer = (k, C) => G[k](C);
  const effectif = (k, C) => (C.d.edite && C.d.edite[k]) ? (C.d.txt || {})[k] || '' : G[k](C);
  return { famille, NOMS, groupesConstats, mesuresListe, tousConstats, toutesMesures, contexte, generer, effectif, actions, actionsEffectives, CLES, DEF_CAS, dl, resume, ref };
})();
