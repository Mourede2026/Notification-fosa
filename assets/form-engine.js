/* Moteur de formulaire : construit un formulaire à partir d'un schéma de FicheSchemas. */
const FormEngine = (function () {
  'use strict';
  // Liste CIM-10 qui s'affiche et se réduit au fil de la frappe (sans accents ni majuscules à respecter).
  function saisieCim(id, valeur, fixer) {
    const net = t => U.norm(t);
    const liste = U.h('div.cim-liste', { role: 'listbox', hidden: true });
    let actif = -1;
    const champ = U.h('input', { id, type: 'text', autocomplete: 'off', role: 'combobox', placeholder: 'Tapez la maladie ou le code (ex. palu, B54)', value: valeur });
    const fermer = () => { liste.hidden = true; actif = -1; };
    const choisir = txt => { champ.value = txt; fixer(txt); fermer(); };
    function montrer() {
      const mots = net(champ.value).split(' ').filter(Boolean);
      liste.innerHTML = ''; actif = -1;
      if (!mots.length) return fermer();
      const q = ' ' + mots.join(' ');
      const tous = window.CIM.items.filter(x => mots.every(m => x.net.indexOf(' ' + m) !== -1))
        .sort((a, b) => (b.net.indexOf(q) !== -1) - (a.net.indexOf(q) !== -1) || a.code.length - b.code.length);
      const trouves = tous.slice(0, 60).map(x => x.txt);
      trouves.forEach(t => liste.appendChild(U.h('button', { type: 'button', role: 'option', tabindex: '-1', onmousedown: e => e.preventDefault(), onclick: () => choisir(t) }, t)));
      if (tous.length > 60) liste.appendChild(U.h('div.note', (tous.length - 60) + ' autres résultats : précisez la saisie.'));
      liste.hidden = !trouves.length;
    }
    champ.addEventListener('input', () => { fixer(champ.value); montrer(); });
    champ.addEventListener('focus', montrer);
    champ.addEventListener('blur', () => { fermer(); const v = window.CIM.normaliser(champ.value); if (v !== champ.value) { champ.value = v; fixer(v); } });
    champ.addEventListener('keydown', e => {
      const o = liste.querySelectorAll('button'); if (liste.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); actif = (actif + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; Array.from(o).forEach((b, i) => b.classList.toggle('actif', i === actif)); o[actif].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter' && actif >= 0) { e.preventDefault(); choisir(o[actif].textContent); }
      else if (e.key === 'Escape') fermer();
    });
    return U.h('div.cim', champ, liste);
  }
  const { h } = U, FS = FicheSchemas;
  const LIB = { M: 'Masculin', F: 'Féminin' };
  const opt = o => Array.isArray(o) ? o : [o, o];

  function valeurDefaut(v, ctx) {
    if (typeof v !== 'string' || v[0] !== '@') return v;
    const u = ctx.user || {}, f = ctx.fs || {};
    switch (v) {
      case '@today': return U.today();
      case '@user.nom': return ((u.Prenom || '') + ' ' + (u.Nom || '')).trim();
      case '@user.tel': return u.Telephone || '';
      case '@user.profession': { const q = U.norm(u.Qualification || ''); if (!q) return ''; return /sage/.test(q) ? 'Sage-femme' : /infirm/.test(q) ? 'Infirmier' : /medecin|docteur/.test(q) ? 'Médecin' : /pharma/.test(q) ? 'Pharmacien' : /dentiste/.test(q) ? 'Dentiste' : ''; }
      case '@user.qualif': return u.Qualification || '';
      default: { const m = /^@fs\.(\w+)$/.exec(v); return m ? (f[m[1]] || '') : ''; }
    }
  }

  function render(schema, donnees, ctx) {
    const etat = Object.assign({}, donnees || {});
    const nouveau = !donnees || !Object.keys(donnees).length;
    const racine = h('form.formulaire', { novalidate: true, onsubmit: e => e.preventDefault() });
    const lignes = []; // { f, sec, el }

    function maj(k, v) { etat[k] = v; rafraichir(); }

    function champ(f, sec) {
      const wrap = h('div.champ' + (f.w ? '.w' + f.w : ''), { 'data-k': f.k });
      const effacer = () => { wrap.classList.remove('invalide'); const e = wrap.querySelector('.erreur'); if (e) e.remove(); };
      wrap.addEventListener('input', effacer); wrap.addEventListener('change', effacer);
      if (f.t === 'note') { wrap.appendChild(h('p.note', f.l)); return wrap; }
      const lib = h('label', f.l, f.r ? h('span.req', { 'aria-hidden': 'true' }, ' *') : null);
      const id = 'c_' + f.k;
      let ctrl;
      if (nouveau && f.v !== undefined && f.k && etat[f.k] === undefined) etat[f.k] = valeurDefaut(f.v, ctx);
      switch (f.k === 'arrondissement' ? 'text_arr' : f.t) {
        case 'text': case 'tel': ctrl = h('input', { id, type: f.t === 'tel' ? 'tel' : 'text', inputmode: f.t === 'tel' ? 'tel' : null, value: etat[f.k] || '', oninput: e => maj(f.k, e.target.value) }); break;
        case 'cim': {
        ctrl = saisieCim(id, etat[f.k] || '', v => maj(f.k, v));
        break;
        }
        case 'number': ctrl = h('input', { id, type: 'number', inputmode: 'decimal', min: f.min, max: f.max, step: f.step || 1, value: etat[f.k] === undefined ? '' : etat[f.k], oninput: e => maj(f.k, e.target.value) }); break;
        case 'date': ctrl = h('input', { id, type: 'date', max: U.today(), value: etat[f.k] || '', onchange: e => maj(f.k, e.target.value) }); break;
        case 'time': ctrl = h('input', { id, type: 'time', value: etat[f.k] || '', onchange: e => maj(f.k, e.target.value) }); break;
        case 'area': ctrl = h('textarea', { id, oninput: e => maj(f.k, e.target.value) }, etat[f.k] || ''); break;
        case 'select': {
          const options = f.src === 'pfaCases' ? (ctx.pfaCases || []).map(c => [c.ID, (c.Patient || 'Sans nom') + ' — ' + U.fmtDate(c.DateNotification) + ' (' + c.ID + ')']) : f.o.map(opt);
          if (f.k === 'aspectLcr' && etat[f.k] && !options.some(o => String(o[0]) === String(etat[f.k]))) options.push([etat[f.k], etat[f.k]]);
          ctrl = h('select', { id, onchange: e => maj(f.k, e.target.value) }, h('option', { value: '' }, '— Choisir —'), options.map(o => h('option', { value: o[0], selected: String(etat[f.k]) === String(o[0]) }, o[1])));
          if (f.src === 'pfaCases' && !options.length) wrap.appendChild(h('p.note', 'Aucun cas de PFA notifié par cette formation sanitaire. Notifiez d’abord le cas index (fiche 09_BJ).'));
          break;
        }
        case 'geoDep':
          ctrl = h('select', { id, onchange: e => { etat[f.k] = e.target.value; const dep = lignes.find(l => l.f.dep === f.k); if (dep) { etat[dep.f.k] = ''; remplirCommunes(dep); } rafraichir(); } },
            h('option', { value: '' }, '— Choisir —'), GEO_BENIN.map(d => h('option', { value: d.d, selected: etat[f.k] === d.d }, d.d)));
          break;
        case 'text_arr': ctrl = h('select', { id, onchange: e => maj(f.k, e.target.value) }); break;
        case 'geoCom': ctrl = h('select', { id, onchange: e => maj(f.k, e.target.value) }); break;
        case 'radio': case 'multi': {
          const multi = f.t === 'multi';
          if (multi && !Array.isArray(etat[f.k])) etat[f.k] = [];
          ctrl = h('div.choix', { role: multi ? 'group' : 'radiogroup', 'aria-label': f.l }, f.o.map(o => {
            const [v, l] = opt(o);
            return h('label', h('input', { type: multi ? 'checkbox' : 'radio', name: 'r_' + f.k, value: v, checked: multi ? etat[f.k].indexOf(v) !== -1 : etat[f.k] === v,
              onchange: e => { if (multi && f.unique) { if (e.target.checked) e.target.closest('.choix').querySelectorAll('input').forEach(x => { if (x !== e.target) x.checked = false; }); maj(f.k, e.target.checked ? [v] : []); } else if (multi) { const a = etat[f.k].filter(x => x !== v); if (e.target.checked) a.push(v); maj(f.k, a); } else maj(f.k, v); } }), LIB[l] || l);
          }));
          break;
        }
        case 'gps': {
          const lon = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Longitude', value: etat.gpsLon || '', oninput: e => maj('gpsLon', e.target.value), 'aria-label': 'Longitude' });
          const lat = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Latitude', value: etat.gpsLat || '', oninput: e => maj('gpsLat', e.target.value), 'aria-label': 'Latitude' });
          ctrl = h('div', { style: 'display:grid;grid-template-columns:1fr 1fr auto;gap:8px' }, lon, lat,
            h('button.btn.sec', { type: 'button', onclick: () => {
              if (!navigator.geolocation) return U.toast('La position n’est pas disponible sur cet appareil.', true);
              navigator.geolocation.getCurrentPosition(p => { lon.value = etat.gpsLon = p.coords.longitude.toFixed(6); lat.value = etat.gpsLat = p.coords.latitude.toFixed(6); }, () => U.toast('Position refusée ou indisponible.', true), { enableHighAccuracy: true, timeout: 15000 });
            } }, 'Ma position'));
          break;
        }
        case 'matrix': {
          if (!etat[f.k] || typeof etat[f.k] !== 'object') etat[f.k] = {};
          ctrl = h('div.defil', h('table.matrice', h('thead', h('tr', h('th', ''), f.cols.map(c => h('th', c.l)))),
            h('tbody', f.rows.map(r => h('tr', h('th', r), f.cols.map(c => h('td', h('select', { 'aria-label': r + ' — ' + c.l, onchange: e => { (etat[f.k][r] = etat[f.k][r] || {})[c.k] = e.target.value; } },
              h('option', { value: '' }, '—'), c.o.map(o => h('option', { value: o, selected: ((etat[f.k][r] || {})[c.k]) === o }, o))))))))));
          break;
        }
        case 'table': {
          if (!Array.isArray(etat[f.k])) etat[f.k] = [];
          const lignesTab = Array.from({ length: f.nb || 5 }, (_, i) => i);
          ctrl = h('div.defil', h('table.matrice.saisie-tableau', h('thead', h('tr', h('th', 'N°'), f.cols.map(c => h('th', c.l)))),
            h('tbody', lignesTab.map(i => h('tr', h('th', String(i + 1)), f.cols.map(c => h('td', h('input', { type: c.type || 'text', 'aria-label': c.l + ' — ligne ' + (i + 1), value: (etat[f.k][i] || {})[c.k] || '',
              oninput: e => { (etat[f.k][i] = etat[f.k][i] || {})[c.k] = e.target.value; }, onchange: e => { (etat[f.k][i] = etat[f.k][i] || {})[c.k] = e.target.value; } }))))))));
          break;
        }
        default: ctrl = h('input', { id, type: 'text' });
      }
      if (f.t === 'radio' || f.t === 'multi' || f.t === 'gps' || f.t === 'matrix' || f.t === 'table') { lib.removeAttribute('for'); lib.className = 'lib'; } else lib.setAttribute('for', id);
      wrap.append(lib, ctrl);
      return wrap;
    }

    function remplirCommunes(l) {
      const sel = l.el.querySelector('select'), dep = GEO_BENIN.find(d => d.d === etat[l.f.dep]);
      sel.innerHTML = '';
      sel.appendChild(h('option', { value: '' }, dep ? '— Choisir —' : '— Choisir d’abord le département —'));
      const groupes = {};
      (dep ? dep.c : []).forEach(c => { const z = (DECOUPAGE[c] || {}).z || 'Zone non renseignée'; (groupes[z] = groupes[z] || []).push(c); });
      Object.keys(groupes).sort().forEach(z => sel.appendChild(h('optgroup', { label: 'ZS ' + z }, groupes[z].map(c => h('option', { value: c, selected: etat[l.f.k] === c }, c)))));
      if (dep && etat[l.f.k] && dep.c.indexOf(etat[l.f.k]) === -1) etat[l.f.k] = '';
    }

    const sections = schema.sections.map(sec => {
      const grille = h('div.grille');
      sec.champs.forEach(f => { const el = champ(f, sec); lignes.push({ f, sec, el }); grille.appendChild(el); });
      const noeud = sec.repli ? h('details.section', h('summary', sec.titre + ' (facultatif)'), grille) : h('section.section', h('h2', sec.titre), grille);
      racine.appendChild(noeud);
      return { sec, noeud };
    });
    lignes.filter(l => l.f.t === 'geoCom').forEach(remplirCommunes);

    function rafraichir() {
      lignes.filter(l => l.f.k === 'arrondissement').forEach(l => {
        const com = etat.comResidence || '', sel = l.el.querySelector('select');
        if (!sel || sel.dataset.com === com) return;
        if (sel.dataset.com !== undefined) etat.arrondissement = ''; // la commune a changé
        sel.dataset.com = com; sel.innerHTML = '';
        const liste = ((DECOUPAGE[com] || {}).a || []).slice();
        if (etat.arrondissement && liste.indexOf(etat.arrondissement) === -1) liste.push(etat.arrondissement);
        sel.appendChild(h('option', { value: '' }, com ? '— Choisir —' : '— Choisir d’abord la commune —'));
        liste.forEach(a => sel.appendChild(h('option', { value: a, selected: etat.arrondissement === a }, a)));
      });
      sections.forEach(s => {
        const vs = FS.cond(s.sec.si, etat); s.noeud.hidden = !vs;
      });
      lignes.forEach(l => { l.el.hidden = !FS.cond(l.f.si, etat); });
    }
    rafraichir();

    function donneesVisibles() {
      const out = {};
      lignes.forEach(l => {
        if (l.f.t === 'note' || !FS.cond(l.sec.si, etat) || !FS.cond(l.f.si, etat)) return;
        const cles = l.f.t === 'gps' ? ['gpsLon', 'gpsLat'] : [l.f.k];
        cles.forEach(k => {
          let v = etat[k];
          if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return;
          if (l.f.t === 'number' && isFinite(Number(v))) v = Number(v);
          if (l.f.t === 'table') { const rows = (v || []).map(r => { const o = {}; Object.keys(r || {}).forEach(x => { if (String(r[x] || '').trim()) o[x] = String(r[x]).trim(); }); return o; }).filter(r => Object.keys(r).length); if (!rows.length) return; v = rows; }
          if (l.f.t === 'matrix') { const o = {}; Object.keys(v).forEach(r => { const c = {}; Object.keys(v[r]).forEach(x => { if (v[r][x]) c[x] = v[r][x]; }); if (Object.keys(c).length) o[r] = c; }); if (!Object.keys(o).length) return; v = o; }
          out[k] = typeof v === 'string' ? v.trim() : v;
        });
      });
      return out;
    }

    function valider() {
      const d = donneesVisibles();
      lignes.forEach(l => { l.el.classList.remove('invalide'); const e = l.el.querySelector('.erreur'); if (e) e.remove(); });
      const manque = FS.manquantsDetail(schema.id, d);
      manque.forEach(m => {
        const l = lignes.find(x => x.f.k === m.k || (x.f.t === 'gps' && m.k === 'gpsLon'));
        if (l) { l.el.classList.add('invalide'); l.el.appendChild(h('span.erreur', 'À renseigner')); }
        if (m.k === 'ageAns') ['dateNaissance', 'ageAns'].forEach(k => { const x = lignes.find(y => y.f.k === k); if (x) x.el.classList.add('invalide'); });
      });
      return { donnees: d, manque };
    }

    function allerAuPremierEnDefaut() {
      const el = racine.querySelector('.champ.invalide'); if (!el) return;
      const det = el.closest('details'); if (det) det.open = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const i = el.querySelector('input,select,textarea'); if (i) i.focus({ preventScroll: true });
    }
    return { el: racine, valider, allerAuPremierEnDefaut, donnees: donneesVisibles };
  }

  return { render };
})();
