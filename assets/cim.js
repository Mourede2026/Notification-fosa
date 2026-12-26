/* Liste de codes CIM-10 (OMS) des affections et causes de décès les plus courantes en surveillance au Bénin.
   La classification complète est ajoutée depuis cim-data.js ; la saisie libre reste possible. */
window.CIM = (function () {
  const L = [
['A00','Choléra'],['A01','Fièvres typhoïde et paratyphoïde'],['A03','Shigellose'],['A04','Autres infections intestinales bactériennes'],['A05','Autres intoxications alimentaires bactériennes'],['A06','Amibiase'],['A09','Diarrhée et gastro-entérite d’origine présumée infectieuse'],
['A15','Tuberculose de l’appareil respiratoire, confirmée'],['A16','Tuberculose de l’appareil respiratoire, non confirmée'],['A17','Tuberculose du système nerveux'],['A19','Tuberculose miliaire'],['A20','Peste'],['A22','Charbon bactéridien (anthrax)'],['A23','Brucellose'],['A27','Leptospirose'],['A30','Lèpre'],['A31.1','Ulcère de Buruli (infection cutanée à mycobactéries)'],
['A33','Tétanos néonatal'],['A35','Autres formes de tétanos'],['A36','Diphtérie'],['A37','Coqueluche'],['A39','Infection méningococcique'],['A41','Autres septicémies'],['A50','Syphilis congénitale'],['A51','Syphilis précoce'],['A53','Autres syphilis et syphilis non précisées'],['A65','Syphilis non vénérienne (endémique)'],['A66','Pian'],['A69.0','Stomatite ulcéro-nécrotique (noma)'],['A71','Trachome'],
['A80','Poliomyélite aiguë'],['A82','Rage'],['A87','Méningite virale'],['A90','Dengue [dengue classique]'],['A91','Fièvre dengue hémorragique'],['A92.0','Chikungunya'],['A92.5','Maladie à virus Zika'],['A95','Fièvre jaune'],['A96.2','Fièvre de Lassa'],['A98.3','Maladie à virus Marburg'],['A98.4','Maladie à virus Ebola'],
['B01','Varicelle'],['B02','Zona'],['B04','Variole du singe (Mpox)'],['B05','Rougeole'],['B06','Rubéole'],['B15','Hépatite aiguë A'],['B16','Hépatite aiguë B'],['B17','Autres hépatites virales aiguës'],['B18','Hépatite virale chronique'],['B19','Hépatite virale, sans précision'],['B20','Maladie à VIH à l’origine de maladies infectieuses et parasitaires'],['B24','Maladie due au VIH, sans précision'],['B26','Oreillons'],
['B50','Paludisme à Plasmodium falciparum'],['B51','Paludisme à Plasmodium vivax'],['B54','Paludisme, sans précision'],['B55','Leishmaniose'],['B58','Toxoplasmose'],['B65.0','Schistosomiase urinaire (bilharziose)'],['B65','Schistosomiase [bilharziose]'],['B72','Dracunculose (ver de Guinée)'],['B73','Onchocercose'],['B74','Filariose'],['B77','Ascaridiase'],['B86','Gale'],
['C16','Tumeur maligne de l’estomac'],['C18','Tumeur maligne du côlon'],['C22','Tumeur maligne du foie et des voies biliaires intrahépatiques'],['C34','Tumeur maligne des bronches et du poumon'],['C50','Tumeur maligne du sein'],['C53','Tumeur maligne du col de l’utérus'],['C61','Tumeur maligne de la prostate'],['C80','Tumeur maligne, siège non précisé'],['C91','Leucémie lymphoïde'],['C95','Leucémie, cellule non précisée'],
['D50','Anémie par carence en fer'],['D57','Affections drépanocytaires'],['D64','Autres anémies'],['E10','Diabète sucré de type 1'],['E11','Diabète sucré de type 2'],['E14','Diabète sucré, sans précision'],['E40','Kwashiorkor'],['E41','Marasme nutritionnel'],['E43','Malnutrition protéino-énergétique grave, sans précision'],['E46','Malnutrition protéino-énergétique, sans précision'],['E66','Obésité'],['E86','Déshydratation'],
['G00','Méningite bactérienne, non classée ailleurs'],['G03.9','Méningite, sans précision'],['G04','Encéphalite, myélite et encéphalomyélite'],['G40','Épilepsie'],['G41','État de mal épileptique'],['G61.0','Syndrome de Guillain-Barré'],['G80','Paralysie cérébrale infantile'],
['I10','Hypertension essentielle (primitive)'],['I11','Cardiopathie hypertensive'],['I13','Cardionéphropathie hypertensive'],['I20','Angine de poitrine'],['I21','Infarctus aigu du myocarde'],['I26','Embolie pulmonaire'],['I42','Cardiomyopathie'],['I46','Arrêt cardiaque'],['I50','Insuffisance cardiaque'],['I61','Hémorragie intracérébrale'],['I63','Infarctus cérébral'],['I64','Accident vasculaire cérébral, non précisé comme hémorragique ou par infarctus'],
['J09','Grippe due à certains virus grippaux zoonotiques ou pandémiques identifiés'],['J10','Grippe, virus grippal saisonnier identifié'],['J06','Infections aiguës des voies respiratoires supérieures'],['J12','Pneumopathie virale'],['J15','Pneumopathie bactérienne'],['J18','Pneumopathie, micro-organisme non précisé'],['J20','Bronchite aiguë'],['J21','Bronchiolite aiguë'],['J44','Autres maladies pulmonaires obstructives chroniques'],['J45','Asthme'],['J46','État de mal asthmatique'],['J80','Syndrome de détresse respiratoire de l’adulte'],['J96','Insuffisance respiratoire, non classée ailleurs'],
['K25','Ulcère de l’estomac'],['K26','Ulcère du duodénum'],['K35','Appendicite aiguë'],['K40','Hernie inguinale'],['K56','Iléus paralytique et occlusion intestinale sans hernie'],['K65','Péritonite'],['K70','Maladie alcoolique du foie'],['K74','Fibrose et cirrhose du foie'],['K92.2','Hémorragie gastro-intestinale, sans précision'],
['N17','Insuffisance rénale aiguë'],['N18','Maladie rénale chronique'],['N39.0','Infection des voies urinaires, siège non précisé'],['N40','Hyperplasie de la prostate'],
['O00','Grossesse extra-utérine'],['O03','Avortement spontané'],['O06','Avortement, sans précision'],['O14','Pré-éclampsie'],['O15','Éclampsie'],['O44','Placenta prævia'],['O45','Décollement prématuré du placenta'],['O63','Travail prolongé'],['O64','Dystocie due à une position et une présentation anormales du fœtus'],['O65','Dystocie due à une anomalie pelvienne de la mère'],['O71','Autres traumatismes obstétricaux (rupture utérine)'],['O72','Hémorragie du post-partum'],['O85','Septicémie puerpérale'],['O86','Autres infections puerpérales'],['O88','Embolie obstétricale'],['O99.0','Anémie compliquant la grossesse, l’accouchement et la puerpéralité'],
['P05','Retard de croissance et malnutrition fœtales'],['P07','Troubles liés à une durée de gestation courte et à un poids insuffisant à la naissance'],['P21','Asphyxie obstétricale'],['P22','Détresse respiratoire du nouveau-né'],['P23','Pneumopathie congénitale'],['P24','Syndrome d’aspiration néonatale'],['P36','Septicémie bactérienne du nouveau-né'],['P38','Omphalite du nouveau-né'],['P59','Ictère néonatal de causes autres et non précisées'],['P90','Convulsions du nouveau-né'],['P95','Mort fœtale de cause non précisée'],
['Q00','Anencéphalie et malformations similaires'],['Q05','Spina bifida'],['Q24','Autres malformations congénitales du cœur'],['Q90','Syndrome de Down'],['Q89.9','Malformation congénitale, sans précision'],
['R50','Fièvre d’origine inconnue'],['R56','Convulsions, non classées ailleurs'],['R57','Choc, non classé ailleurs'],['R64','Cachexie'],['R95','Syndrome de la mort subite du nourrisson'],['R96','Autre mort subite de cause inconnue'],['R98','Décès sans témoin'],['R99','Autres causes de mortalité mal définies et non précisées'],
['S06','Lésion traumatique intracrânienne'],['T07','Lésions traumatiques multiples, sans précision'],['T30','Brûlure et corrosion, partie du corps non précisée'],['T63.0','Effet toxique du venin de serpent (envenimation)'],['T78.2','Choc anaphylactique, sans précision'],
['U07.1','COVID-19, virus identifié'],['V89','Accident de la circulation (véhicule, type non précisé)'],['W19','Chute, sans précision'],['W54','Morsure ou coup porté par un chien'],['W74','Noyade et submersion, sans précision'],['X09','Exposition à fumée, feu et flammes non précisés'],['X49','Intoxication accidentelle par substances nocives, sans précision'],['Y09','Agression par moyen non précisé']
  ];
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const vus = new Set(L.map(x => x[0]));   // les libellés d'usage courant ci-dessus passent en premier
  const enItem = x => ({ code: x[0], label: x[1], txt: x[0] + ' — ' + x[1], net: ' ' + norm(x[0] + ' ' + x[1]).replace(/['’(),\[\]-]/g, ' ') });
  const items = L.map(enItem);   // liste courante, disponible immédiatement
  // Classification complète (≈ 1 Mo) : chargée après l'ouverture, sans la retarder
  let complete = false;
  function completer() {
    if (complete || !window.CIM_DATA) return;
    complete = true;
    String(window.CIM_DATA).split('\n').forEach(l => { const x = l.split('\t'); if (x[0] && !vus.has(x[0])) items.push(enItem(x)); });
  }
  function charger() {
    const s = document.createElement('script');
    s.src = 'assets/cim-data.js?v=130';
    s.onload = completer;
    s.onerror = () => { s.remove(); window.addEventListener('online', charger, { once: true }); };
    document.head.appendChild(s);
  }
  window.addEventListener('load', () => setTimeout(charger, 1500));
  return {
    items,
    // « B05 — Rougeole » → « B05 » ; texte libre → premier mot
    code: t => { const m = /^\s*([A-Za-z]\d{2}(?:\.\d{1,3})?)\b/.exec(String(t || '')); return m ? m[1].toUpperCase() : String(t || '').trim(); },
    // Complète « b05 » / « B05 » en « B05 — Rougeole » si le code est dans la liste
    normaliser: t => { const c = window.CIM.code(t); const i = items.find(x => x.code === c); return i && /^\s*[A-Za-z]\d{2}(\.\d{1,3})?\s*$/.test(String(t)) ? i.txt : t; },
    // Code CIM-10 de la maladie choisie dans la notification générique
    parMaladie: { 'Rougeole': 'B05', 'Fièvre jaune': 'A95', 'Choléra': 'A00', 'Shigellose': 'A03', 'Méningite': 'G03.9', 'Intoxication alimentaire': 'A05', 'Hépatites': 'B19', 'Fièvre typhoïde': 'A01', 'Syphilis endémique': 'A65', 'Noma': 'A69.0', 'Dracunculose (ver de Guinée)': 'B72', 'Lèpre': 'A30', 'Peste': 'A20', 'Ulcère de Buruli': 'A31.1', 'Pian': 'A66', 'Zika': 'A92.5', 'Anthrax (charbon)': 'A22', 'Grippe aviaire hautement pathogène': 'J09', 'COVID-19': 'U07.1', 'Varicelle': 'B01', 'Diphtérie': 'A36', 'Gale': 'B86', 'Bilharziose urinaire': 'B65.0' },
    norm
  };
})();
