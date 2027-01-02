/* SpotRep Word : le canevas officiel est rempli sans changer sa présentation */
(function () {
const dec = new TextDecoder(), enc = new TextEncoder();
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
async function lire(buf) {
  const d = new DataView(buf), out = []; let e = buf.byteLength - 22; while (d.getUint32(e, true) !== 0x06054b50) e--;
  let p = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n--;) {
    const m = d.getUint16(p + 10, true), t = d.getUint32(p + 20, true), l = d.getUint16(p + 28, true), o = d.getUint32(p + 42, true);
    const nom = dec.decode(new Uint8Array(buf, p + 46, l)), debut = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true);
    let b = new Uint8Array(buf, debut, t);
    if (m === 8) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    out.push([nom, b]); p += 46 + l + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return out;
}
function ecrire(fichiers) {
  const corps = [], index = []; let pos = 0;
  const bloc = (n, champs) => { const a = new Uint8Array(n), d = new DataView(a.buffer); champs.forEach(([o, v, s]) => s === 2 ? d.setUint16(o, v, true) : d.setUint32(o, v, true)); return a; };
  for (const [nom, b] of fichiers) {
    const n = enc.encode(nom), c = crc(b);
    corps.push(bloc(30, [[0, 0x04034b50], [4, 20, 2], [14, c], [18, b.length], [22, b.length], [26, n.length, 2]]), n, b);
    index.push(bloc(46, [[0, 0x02014b50], [4, 20, 2], [6, 20, 2], [16, c], [20, b.length], [24, b.length], [28, n.length, 2], [42, pos]]), n);
    pos += 30 + n.length + b.length;
  }
  const fin = bloc(22, [[0, 0x06054b50], [8, fichiers.length, 2], [10, fichiers.length, 2], [12, index.reduce((s, x) => s + x.length, 0)], [16, pos]]);
  return new Blob([...corps, ...index, fin], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
const norme = s => String(s).toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const els = (n, t) => [...n.getElementsByTagName(t)];
const dansCase = t => { for (let n = t; n; n = n.parentNode) if (n.nodeName === 'w:sdt' && els(n, 'w14:checkbox').length) return true; return false; };
// remplace le premier blanc (date, heure ou pointillés) qui suit le repère
function blanc(cell, repere, val) {
  if (!val) return;
  val = '\uE000' + val + '\uE001';
  for (const p of els(cell, 'w:p')) {
    const ts = els(p, 'w:t').filter(t => !dansCase(t)), tout = ts.map(t => t.textContent).join('');
    const i = norme(tout).length ? tout.replace(/’/g, "'").indexOf(repere) : -1; if (i < 0) continue;
    const m = /jj\/mm\/aaaa|…+h…+|…+/.exec(tout.slice(i + repere.length)); if (!m) continue;
    const a = i + repere.length + m.index, z = a + m[0].length; let o = 0;
    ts.forEach(t => { const s = t.textContent, f = o + s.length; if (f > a && o < z) { t.textContent = s.slice(0, Math.max(0, a - o)) + (o <= a ? val : '') + s.slice(Math.min(s.length, z - o)); t.setAttribute('xml:space', 'preserve'); } o = f; });
    return;
  }
}
// coche la case dont le libellé commence par la réponse, dans la question donnée
function cocher(cell, question, reponses) {
  const vals = String(reponses || '').split('; ').filter(x => x).map(norme); if (!vals.length) return;
  let texte = '', q = '', boite = null, libelle = '';
  const clore = () => { if (boite && norme(q).includes(norme(question)) && vals.some(x => norme(libelle) === x || norme(libelle).startsWith(x + ' '))) {
    els(boite, 'w14:checked').forEach(c => c.setAttribute('w14:val', '1')); els(boite, 'w:t').forEach(t => { t.textContent = '☒'; }); } boite = null; libelle = ''; };
  els(cell, '*').forEach(n => {
    if (n.nodeName === 'w:sdt' && els(n, 'w14:checkbox').length) { clore(); if (texte.includes(':')) q = texte; texte = ''; boite = n; }
    else if (n.nodeName === 'w:t' && !dansCase(n)) { texte += n.textContent; if (boite) libelle += n.textContent; }
  });
  clore();
}
function ecrireTexte(p, re, val) {
  val = '\uE000' + val + '\uE001';
  const ts = els(p, 'w:t').filter(t => !dansCase(t)), m = re.exec(ts.map(t => t.textContent).join('')); if (!m) return false;
  const a = m.index, z = a + m[0].length; let o = 0;
  ts.forEach(t => { const s = t.textContent, f = o + s.length; if (f > a && o < z) { t.textContent = s.slice(0, Math.max(0, a - o)) + (o <= a ? val : '') + s.slice(Math.min(s.length, z - o)); t.setAttribute('xml:space', 'preserve'); } o = f; });
  return true;
}
// consigne du canevas : aucune rubrique vide, « Inconnu » ou « Non applicable »
function completer(cell) {
  const groupes = []; let g = null, texte = [], b = null;
  els(cell, '*').forEach(n => {
    if (n.nodeName === 'w:sdt' && els(n, 'w14:checkbox').length) {
      if (!g || texte.some(t => t.textContent.includes(':'))) { g = { q: texte.filter(t => t.textContent.includes(':')).pop(), boites: [] }; groupes.push(g); }
      b = { n, libelle: [] }; g.boites.push(b); texte = [];
    } else if (n.nodeName === 'w:t' && !dansCase(n)) { texte.push(n); if (b) b.libelle.push(n); }
  });
  groupes.forEach(g => {
    if (g.boites.some(x => els(x.n, 'w14:checked').some(c => c.getAttribute('w14:val') === '1'))) return;
    const inc = g.boites.find(x => norme(x.libelle.map(t => t.textContent).join('')).startsWith('inconnu'));
    if (inc) { els(inc.n, 'w14:checked').forEach(c => c.setAttribute('w14:val', '1')); els(inc.n, 'w:t').forEach(t => { t.textContent = '☒'; }); return; }
    const t = g.q || (g.boites[0].libelle[0]); if (!t) return;
    const s = t.textContent, i = g.q ? s.lastIndexOf(':') + 1 : 0;
    t.textContent = s.slice(0, i) + (g.q ? ' Inconnu ' : 'Inconnu — ') + s.slice(i); t.setAttribute('xml:space', 'preserve');
  });
}
function remplir(xml, v, d) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const j = l => v(l).replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g, '$3/$2/$1');
  const x = l => '\uE000' + (j(l) || 'Inconnu') + '\uE001';
  const recit = `Il s'agit de ${x('Nom du cas')}, ${x('Âge')}, sexe ${{ M: 'masculin', F: 'féminin' }[j('Sexe')] || '…………'}, ${x('Profession')}, résidant à ${x('Commune')}, ${x('Arrondissement')}, ${x('Village / quartier')}. Exposé(e) le ${x('Date de l’exposition')} par ${x('Nature').toLowerCase()} d'un ${x('Animal').toLowerCase()} (${x('Statut').toLowerCase()}) au niveau de : ${x('Siège').toLowerCase()}. Soins reçus après l'exposition : ${x('Soins')}. Le début des signes remonterait au ${x('Date de début des signes')}, marqué par ${x('Signes').toLowerCase()}. Itinéraire thérapeutique : ${x('Itinéraire thérapeutique')}. Évolution : ${x('Évolution')}.`;
  els(doc, 'w:tr').forEach(tr => {
    const cs = els(tr, 'w:tc'); if (cs.length < 2) return;
    const r = norme(cs[0].textContent), c = cs[1], est = s => r.startsWith(norme(s));
    const B = (k, val) => blanc(c, k, val), C = (q, l) => cocher(c, q, j(l));
    if (est('Dates')) { B('Rédaction', v('Redaction')); B('Notification', j('Date de notification')); B('Notification', v('HeureN').replace(' à ', '')); B('admission', j('Consult')); B('admission', v('HeureC').replace(' à ', '')); }
    else if (est('Nom du cas')) { B('Nom', j('Nom du cas')); C('Sexe', 'Sexe'); B('Âge', j('Âge').replace(/\s*an(\(s\)|s)?$/, '')); }
    else if (est('FS notifiante')) { B('FS', v('FS')); if (d.epid) els(c, 'w:p').forEach(p => ecrireTexte(p, /BEN\s*\/[\s\/…]*…/, d.epid)); }
    else if (est('Notificateur')) { B('Nom', v('Notificateur')); B('Qualification', v('Qualification')); B('Tél', v('TelNotif')); }
    else if (est('Histoire')) { els(c, 'w:t').forEach((t, i) => { t.textContent = i ? '' : recit; }); }
    else if (est('Localisation')) { B('Commune', j('Commune')); B('Arrondissement', j('Arrondissement')); B('quartier', j('Village / quartier')); C('Milieu', 'Milieu'); B('Repère', j('Repère')); B('parent', j('Téléphone')); B('GPS', j('Coordonnées GPS')); }
    else if (est('Profil')) { B('Profession', j('Profession')); B('Niveau scolaire', j('Niveau scolaire')); B('Statut matrimonial', j('Statut matrimonial')); B('Nationalité', j('Nationalité')); }
    else if (est('Signes cliniques')) { B('début des signes', j('Date de début des signes')); C('', 'Signes'); C('Forme', 'Forme'); }
    else if (est('Date et lieu')) { B('Date', j('Date de l’exposition')); B('localité', j('Lieu de l’exposition')); B('Délai', v('D1')); }
    else if (est('Nature de l')) C('', 'Nature');
    else if (est('Siège')) { C('Siège', 'Siège'); cocher(c, 'Catégorie', v('Cat')); C('Circonstances', 'Circonstances'); }
    else if (est('Nature et statut')) { C('', 'Animal'); cocher(c, '', j('Statut') === 'Domestique' ? 'Animal à domicile' : j('Statut') && 'Animal ' + j('Statut').toLowerCase()); }
    else if (est('Statut vaccinal')) { C('Vacciné', 'Vacciné'); B('Dernière', j('Dernière dose')); }
    else if (est('Observation')) { C('observation', 'Observation'); C('Devenir', 'Devenir'); }
    else if (est('Autres expositions')) C('vétérinaires', 'Vétérinaires informés');
    else if (est('Contacts')) { B('nombre', j('Nombre de personnes exposées à la salive')); B('vaccinées', v('Vaccines')); }
    else if (est('Investigation')) { B('Date', j('Date de notification')); B('fonctions)', v('Invest')); }
    else if (est('Prélèvements')) C('Type', 'Prélèvement');
    const soins = j('Soins'), a = m => soins ? (soins.includes(m) ? 'Oui' : 'Non') : '';
    if (est('Soins de la plaie')) { cocher(c, 'Lavage', a('Lavage')); B('Antiseptique', soins && (soins.includes('Antiseptique') ? 'Oui' : 'Non')); }
    if (est('Vaccin et sérum')) { [['Vaccin antirabique', 'Vaccin antirabique'], ['Sérum', 'Sérum antirabique'], ['SAT', 'Sérum antitétanique']].forEach(([q, l]) => { if (a(l) === 'Oui') cocher(c, q, 'Oui'); }); }
    if (est('Si prophylaxie')) { const raison = j('Raison si pas de vaccin ou de sérum'); cocher(c, '', raison === 'Indisponible' ? 'Vaccin non disponible' : raison); if (raison === 'Consultation tardive') B('Autre', raison); }
    if (est('Classification')) { const k = j('Classification'); cocher(c, '', { Suspect: 'Cas suspect', 'Confirmé': 'Cas confirmé en laboratoire', 'Écarté': 'Cas écarté' }[k] || ''); if (!k) { const t = els(c, 'w:t').pop(); if (t) t.textContent += ' — Exposition sans signe clinique : pas un cas de rage à ce stade, à suivre'; } }
    if (est('Évolution') && j('Évolution')) { cocher(c, '', j('Évolution')); if (!els(c, 'w14:checked').some(k => k.getAttribute('w14:val') === '1')) { const p = els(c, 'w:t').filter(t => !dansCase(t)).pop(); if (p) { p.textContent += ' — Saisi : ' + j('Évolution'); p.setAttribute('xml:space', 'preserve'); } } }
    if (est('Riposte')) { const act = j('Actions'), f = m => act.includes(m) ? 'Faite' : ''; cocher(c, 'Recherche', f('Recherche')); cocher(c, 'Sensibilisation', f('Sensibilisation')); cocher(c, 'Vaccination des chiens', f('Vaccination des chiens')); }
    if (est('Prise en charge du') && j('Prise en charge du cas')) B('Traitement', j('Prise en charge du cas'));
  });
  const sansVaccin = j('Soins') && !j('Soins').includes('Vaccin antirabique');
  els(doc, 'w:tr').forEach(tr => {
    const cs = els(tr, 'w:tc'); if (cs.length < 2 || /rédact|signature|visa|approuv/i.test(cs[0].textContent)) return;
    const r = norme(cs[0].textContent), na = sansVaccin && /^j\d/.test(r) ? 'Non applicable' : 'Inconnu';
    cs.slice(1).forEach(c => {
      completer(c);
      els(c, 'w:p').forEach(p => {
        if (/BEN\s*\//.test(p.textContent) && !d.epid) return;
        while (ecrireTexte(p, /(Autre|Père \/ mère si enfant)\s*:\s*…+/, (/Père/.test(p.textContent) ? 'Père / mère si enfant' : 'Autre') + ' : Non applicable'));
        while (ecrireTexte(p, /Cliquer pour saisir|jj\/mm\/aaaa|…+h…+|…+/, na));
      });
    });
  });
  let s = new XMLSerializer().serializeToString(doc);
  return d.numero ? s.replace('N°XX', 'N°' + d.numero) : s;
}
function doses(xml, v) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = doc.documentElement.namespaceURI;
  ['J0', 'J3', 'J7', 'J14 / J21', 'J28'].forEach((nom, n) => {
    let x; try { x = JSON.parse(v['NCZ_dose' + n]); } catch (e) { return; }
    const ligne = els(doc, 'w:tr').find(r => els(r, 'w:tc').length === 6 && els(els(r, 'w:tc')[0], 'w:t').map(t => t.textContent).join('').trim() === nom);
    if (!ligne) return;
    x.forEach((val, k) => {
      if (!val) return;
      if (!k) val = val.split('-').reverse().join('/');
      val = '\uE000' + val + '\uE001';
      const c = els(ligne, 'w:tc')[k + 1], ts = els(c, 'w:t');
      if (ts.length) { ts.forEach((t, j) => { t.textContent = j ? '' : val; }); return; }
      const r = doc.createElementNS(W, 'w:r'), t = doc.createElementNS(W, 'w:t'); t.textContent = val; r.appendChild(t); els(c, 'w:p')[0].appendChild(r);
    });
  });
  return new XMLSerializer().serializeToString(doc);
}
// réponses dans la police et la taille du canevas ; nom du rédacteur sous sa signature
function encre(xml, nom) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = doc.documentElement.namespaceURI;
  const ligne = els(doc, 'w:p').find(p => /-{10,}/.test(p.textContent));
  if (ligne && nom) { const run = doc.createElementNS(W, 'w:r'), t = doc.createElementNS(W, 'w:t'); run.appendChild(doc.createElementNS(W, 'w:br')); t.textContent = '\uE000' + nom + '\uE001'; run.appendChild(t); ligne.appendChild(run); }
  els(doc, 'w:r').forEach(run => {
    const t = els(run, 'w:t')[0]; if (!t) return;
    if (!/[\uE000\uE001]/.test(t.textContent)) return;
    let dedans = false;
    t.textContent.split(/([\uE000\uE001])/).forEach(m => {
      if (m === '\uE000') { dedans = true; return; } if (m === '\uE001') { dedans = false; return; } if (!m) return;
      const n = run.cloneNode(true), nt = els(n, 'w:t')[0]; nt.textContent = m; nt.setAttribute('xml:space', 'preserve');
      els(n, 'w:br').forEach(b => { if (!dedans) n.removeChild(b); });
      run.parentNode.insertBefore(n, run);
    });
    run.parentNode.removeChild(run);
  });
  return new XMLSerializer().serializeToString(doc);
}
// Canevas général : FHV et Mpox
function fhv(xml, v, d) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = doc.documentElement.namespaceURI;
  const el = n => doc.createElementNS(W, 'w:' + n);
  const q = (k, def) => String(v(k) || def || 'Inconnu').replace(/(\d{4})-(\d\d)-(\d\d)/g, '$3/$2/$1').trim();
  const coche = (k, choix) => { const val = String(v(k) || ''), pris = val.split('; ').filter(x => x), autre = pris.filter(x => !choix.includes(x));
    return choix.map(c => (pris.includes(c) ? '☒ ' : '☐ ') + c).join('   ') + '   ' + (autre.length ? '☒ Autre : ' + autre.join(', ') : '☐ Autre') + (pris.length ? '' : '   (Inconnu)'); };
  const run = (texte, saut) => { const r = el('r'), pr = el('rPr'), f = el('rFonts'), t = el('t');
    ['ascii', 'hAnsi', 'cs'].forEach(k => f.setAttributeNS(W, 'w:' + k, 'Arial Narrow')); pr.appendChild(f); r.appendChild(pr);
    if (saut) r.appendChild(el('br')); t.textContent = texte; t.setAttribute('xml:space', 'preserve'); r.appendChild(t); return r; };
  const ecrire = (c, lignes) => { if (!c) return; const ps = els(c, 'w:p'), p = ps[0];
    ps.slice(1).forEach(x => x.parentNode.removeChild(x));
    Array.from(p.childNodes).filter(x => x.nodeName !== 'w:pPr').forEach(x => p.removeChild(x));
    lignes.forEach((l, n) => p.appendChild(run(l, n > 0)));
    const jc = els(p, 'w:jc')[0]; if (jc) jc.setAttributeNS(W, 'w:val', 'left'); else { let pr = els(p, 'w:pPr')[0]; if (!pr) pr = p.insertBefore(el('pPr'), p.firstChild); const j = el('jc'); j.setAttributeNS(W, 'w:val', 'left'); pr.appendChild(j); } };
  const conf = /^Positif/.test(v('Résultat') || '') ? 'Confirmé' : v('Classification') || 'Suspect';
  const blocs = [
    ['Date de rédaction', () => [q('Redaction')]], ['Date de notification', () => [q('Date de notification')]],
    ['Heure de notification', () => [q('HeureN').replace(/^à /, '')]], ['Nom du cas', () => [q('Nom du cas') + ', ' + q('Âge') + ', sexe ' + q('Sexe')]],
    ['Nom et téléphone', () => [q('Notificateur') + ', ' + q('Qualification') + ', tél. ' + q('TelNotif')]],
    ['Histoire de la maladie', () => ['Le début des signes remonte au ' + q('Date de début') + '. Le patient a consulté le ' + q('Date de consultation') + '. Il présente : ' + q('Signes') + '.']],
    ['Localisation précise', () => ['Commune : ' + q('Commune') + ', arrondissement : ' + q('Arrondissement') + ', village / quartier : ' + q('Village / quartier')]],
    ['Profil socio', () => ['Profession : ' + q('Profession'), 'Statut matrimonial : ' + q('Statut matrimonial'), 'Niveau : ' + q('Niveau d’instruction'), 'Nationalité : ' + q('Nationalité')]],
    ['Signes cliniques', () => [coche('Signes', ['Fièvre', 'Éruption', 'Céphalées', 'Adénopathies', 'Myalgies', 'Asthénie', 'Vomissements', 'Diarrhée', 'Douleur abdominale', 'Maux de gorge', 'Conjonctivite', 'Difficulté respiratoire', 'Ictère', 'Saignements'])]],
    ['Risque d', () => [coche('Expositions', ['Voyage', 'Contact avec un malade', 'Soins à un malade', 'Contact avec un cadavre', 'Participation à des funérailles', 'Contact avec des liquides biologiques', 'Accident d’exposition au sang', 'Contact avec des rongeurs', 'Contact avec des singes', 'Consommation de viande de brousse', 'Contact avec d’autres animaux', 'Rapports sexuels à risque', 'Aucune', 'Inconnue']),
      'Voyage : ' + q('Voyage : lieu et dates'), 'Transport : ' + coche('Moyens de transport', ['À pied', 'Vélo', 'Moto / taxi-moto', 'Tricycle', 'Voiture / taxi', 'Minibus / bus', 'Ambulance', 'Pirogue / bateau', 'Train', 'Avion']), 'Contact du transporteur : ' + q('Contact du transporteur')]],
    ['Lister les actions', () => [coche('Actions', ['Isolement', 'Prise en charge', 'Prélèvement', 'Désinfection', 'Listage des contacts', 'Sensibilisation', 'Information de la zone'])]],
    ['Prélèvement et résultats', () => ['Type : ' + q('Type de prélèvement') + ', prélevé le ' + q('Date de prélèvement'), 'Envoi : ' + q('Date d’envoi'), 'Résultat : ' + q('Résultat') + ', le ' + q('Date du résultat')]],
    ['Gestion et nombre', () => ['Contacts recensés : ' + q('Nombre de contacts') + ', suivis : ' + q('Contacts suivis')]],
    ['Classification du cas', () => [['Suspect', 'Probable', 'Confirmé', 'Écarté'].map(c => (c === conf ? '☒ ' : '☐ ') + c).join('   ')]]];
  els(doc, 'w:tr').forEach(tr => {
    const cs = els(tr, 'w:tc'); if (!cs.length) return;
    const nom = cs[0].textContent.trim(), b = blocs.find(x => nom.startsWith(x[0]));
    if (b && cs.length === 2) ecrire(cs[1], b[1]());
    else if (cs.length === 6) cs.slice(1).forEach(c => ecrire(c, [(/^L\d/.test(c.textContent.trim()) ? c.textContent.trim() + ' ' : '') + (conf === 'Confirmé' ? 'Inconnu' : 'Non applicable')]));
  });
  els(doc, 'w:p').forEach(p => {
    if (els(p, 'w:p').length) return;
    const ts = els(p, 'w:t'), s = ts.map(t => t.textContent).join('');
    if (s.startsWith('SpotRep de')) { ts[0].textContent = s.replace('XXX', d.type === 'mpox' ? 'Mpox' : 'FHV').replace('XX', d.numero || '01'); ts.slice(1).forEach(t => { t.textContent = ''; }); }
  });
  const ligne = els(doc, 'w:p').find(p => /-{10,}/.test(p.textContent));
  if (ligne) ligne.appendChild(run(q('Notificateur'), true));
  return new XMLSerializer().serializeToString(doc);
}
// insère les photos sous « Images des lésions »
function ajouterPhotos(f, photos) {
  const prises = photos.filter(x => x); if (!prises.length) return;
  const entree = n => f.find(x => x[0] === n), maj = (n, a, b) => { const e = entree(n); e[1] = enc.encode(dec.decode(e[1]).replace(a, b)); };
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', A = 'http://schemas.openxmlformats.org/drawingml/2006/main', P = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
  let xml = '';
  prises.forEach((u, n) => {
    const nom = 'lesion' + n + '.jpeg';
    const o = Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
    f.push(['word/media/' + nom, o]);
    let cx = 2520000, cy = 1890000; // proportions réelles de la photo
    for (let i = 2; i + 8 < o.length; i += 2 + o[i + 2] * 256 + o[i + 3]) if (o[i + 1] >= 0xC0 && o[i + 1] <= 0xC2) { cy = Math.round(cx * (o[i + 5] * 256 + o[i + 6]) / (o[i + 7] * 256 + o[i + 8])); break; }
    maj('word/_rels/document.xml.rels', '</Relationships>', `<Relationship Id="rIdL${n}" Type="${R}/image" Target="media/${nom}"/></Relationships>`);
    xml += `<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${900 + n}" name="${nom}"/><a:graphic xmlns:a="${A}"><a:graphicData uri="${P}"><pic:pic xmlns:pic="${P}"><pic:nvPicPr><pic:cNvPr id="${900 + n}" name="${nom}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="${R}" r:embed="rIdL${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  });
  if (!/Extension="jpeg"/.test(dec.decode(entree('[Content_Types].xml')[1]))) maj('[Content_Types].xml', '<Default ', '<Default Extension="jpeg" ContentType="image/jpeg"/><Default ');
  const doc = dec.decode(entree('word/document.xml')[1]), i = doc.indexOf('</w:p>', doc.indexOf('Images des')) + 6;
  entree('word/document.xml')[1] = enc.encode(doc.slice(0, i) + xml + doc.slice(i));
}
window.SpotWord = async function (v, d) {
  const general = d.type === 'fhv' || d.type === 'mpox';
  const rep = await fetch('./assets/spotrep/' + (general ? 'fhv' : d.type) + '.docx'); if (!rep.ok) throw new Error('Canevas introuvable.');
  const f = await lire(await rep.arrayBuffer()), i = f.findIndex(x => x[0] === 'word/document.xml');
  f[i][1] = enc.encode(general ? fhv(dec.decode(f[i][1]), v, d) : encre(doses(remplir(dec.decode(f[i][1]), v, d), Object.assign({}, d.v, v)), v('Notificateur')));
  if (d.type === 'mpox') ajouterPhotos(f, d.photos || []);
  const a = document.createElement('a'); a.href = URL.createObjectURL(ecrire(f)); a.download = 'SpotRep_' + d.type + '_' + (d.numero || '') + '.docx'; a.click();
};
})();
