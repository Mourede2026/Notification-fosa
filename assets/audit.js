/* Audits des décès maternels : dépôt par le service, consultation par la hiérarchie. */
const Audit = (function () {
  const TITRES = { rapport: 'Rapport d’audit', presence: 'Liste de présence' };
  // Une photo jointe passe d’abord par le recadrage ; les PDF et documents partent tels quels
  async function preparer(f) {
    if (!/^image\//.test(f.type)) return { nom: f.name, mime: f.type, base64: await lire(f) };
    const image = await U.recadrer(f, { jpeg: true });
    return { nom: f.name.replace(/\.[^.]*$/, '') + '.jpg', mime: 'image/jpeg', base64: await lire(image) };
  }
  const lire = f => new Promise((res, rej) => { const l = new FileReader(); l.onerror = () => rej(new Error('Lecture impossible.')); l.onload = () => res(String(l.result).split(',')[1]); l.readAsDataURL(f); });

  function reference(info, donnees) {
    if (!info || !((info.Type === 'deces_maternel' && donnees.femmeReferee === 'Oui') || (info.Type === 'deces_neonatal' && donnees.provenance === 'Référé d’un centre'))) return null;
    const h = U.h, boite = h('div.carte');
    const erreur = e => U.toast(e.message, true);
    async function dessiner() {
      const r = await U.appel('refListe', { id: info.ID });
      const champ = h('input', { type: 'file', accept: '.pdf,image/*', onchange: async () => {
        const f = champ.files[0]; if (!f) return;
        champ.disabled = true;
        try {
          await U.appel('refAjouter', Object.assign({ id: info.ID }, await preparer(f)));
          U.toast('Fiche de référence jointe.'); await dessiner();
        } catch (e) { erreur(e); champ.disabled = false; }
      } });
      boite.innerHTML = '';
      boite.append(h('h2', 'Fiche de référence (facultative)'),
        r.fichiers.length ? h('button.btn.sec', { type: 'button', onclick: () => ouvrir(info.ID, r.fichiers[0], 'refFichier').catch(erreur) }, 'Voir la fiche de référence') : h('p.muet', 'Aucune fiche jointe.'));
      if (r.depose) boite.append(h('div.champ', h('label', r.fichiers.length ? 'Remplacer' : 'Joindre (photo ou PDF)'), champ));
    }
    dessiner().catch(erreur);
    return boite;
  }

  async function ouvrir(id, f, action) {
    const r = await U.appel(action || 'auditFichier', { id, fichierId: f.id });
    const octets = Uint8Array.from(atob(r.base64), c => c.charCodeAt(0));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([octets], { type: r.mime })); a.download = r.nom; a.click();
  }

  async function page(zone) {
    const h = U.h, r = await U.appel('auditListe', {});
    const carte = x => {
      const date = h('input', { type: 'date', value: x.dateAudit }), champs = {};
      Object.keys(TITRES).forEach(g => { champs[g] = h('input', { type: 'file', accept: '.pdf,.doc,.docx,.xls,.xlsx,image/*' }); });
      const bouton = h('button.btn', { type: 'button', onclick: async () => {
        bouton.disabled = true;
        try {
          const fichiers = [];
          for (const g of Object.keys(TITRES)) {
            const f = champs[g].files[0];
            if (f) fichiers.push(Object.assign({ genre: g }, await preparer(f)));
          }
          await U.appel('auditSave', { id: x.id, dateAudit: date.value, fichiers });
          U.toast('Audit enregistré.');
          await page(zone);
        } catch (e) { U.toast(e.message, true); bouton.disabled = false; }
      } }, 'Enregistrer l’audit');
      return h('div.carte',
        h('p', h('b', x.patient || '—'), (x.type === 'deces_neonatal' ? ' · Décès néonatal' : ' · Décès maternel') + ' · ' + x.fs + ' · S' + x.semaine + ' ' + x.annee),
        h('p.muet', x.fichiers.length ? 'Audit du ' + U.fmtDate(x.dateAudit) : 'Audit non soumis'),
        x.fichiers.map(f => h('p', TITRES[f.genre] + ' : ', h('button.btn.sec.petit', { type: 'button', onclick: () => ouvrir(x.id, f).catch(e => U.toast(e.message, true)) }, f.nom))),
        r.depose ? h('div', h('div.champ', h('label', 'Date de l’audit'), date), Object.keys(TITRES).map(g => h('div.champ', h('label', TITRES[g]), champs[g])), bouton) : null);
    };
    zone.innerHTML = '';
    zone.append(h('h1', 'Audits des décès maternels et néonatals'), h('div', r.audits.length ? r.audits.map(carte) : h('p.muet', 'Aucun décès maternel ou néonatal notifié.')));
  }
  return { page, reference };
})();
