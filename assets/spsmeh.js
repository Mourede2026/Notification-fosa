// Compte SPSMEH (département) : décès maternels et néonatals, consultation seule
if (/^#\/acces\//.test(location.hash)) {
  try { const p = atob(location.hash.split('/')[2]).split(':'); window.ACCES = { ident: p[0], mdp: p[1] }; U.Session.clear(); } catch (e) { /* lien abîmé */ }
  history.replaceState(null, '', location.pathname + location.search);
}
const Spsmeh = (function () {
  const TYPES = { deces_maternel: 'Décès maternel', deces_neonatal: 'Décès néonatal' };
  let sem = null, ouvert = [], zone = null, minuterie = null;
  const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignoré */ } };

  function avertir(recents) {
    const cle = 'notif_spsmeh:' + U.Session.get().user.ID, vus = lire(cle);
    if (!vus) return ecrire(cle, recents.map(f => f.id));   // première visite : rien à signaler
    const neufs = recents.filter(f => vus.indexOf(f.id) === -1);
    let boite = document.getElementById('avis-deces');
    if (!neufs.length) return;
    if (!boite) { boite = U.h('div.alerte.rouge', { id: 'avis-deces', role: 'alert' }); document.getElementById('contenu').prepend(boite); }
    neufs.forEach(f => {
      const texte = TYPES[f.type] + ' — ' + f.fs + ' (zone ' + f.zs + '), S' + f.semaine;
      boite.append(U.h('p', U.h('b', texte), ' ', U.h('button.btn.petit', { type: 'button', onclick: () => window.ouvrirPapier(f.id) }, 'Voir la fiche')));
      if (window.Notification && Notification.permission === 'granted') { try { new Notification('Nouvelle notification de décès', { body: texte, tag: f.id }); } catch (e) { /* non géré sur ce téléphone */ } }
    });
    ecrire(cle, vus.concat(neufs.map(f => f.id)).slice(-2000));
  }

  async function dessiner() {
    const h = U.h, r = await U.appel('spsmehListe', sem || {});
    const cur = r.courante, s = sem || cur;
    const aller = w => { sem = w; ouvert = []; dessiner().catch(e => U.toast(e.message, true)); };
    const decale = n => { let a = s.annee, w = s.semaine + n; if (w < 1) { a--; w = 52; } if (w > 52) { a++; w = 1; } aller({ annee: a, semaine: w }); };
    const dossier = (cle, titre, nb, contenu) => h('details', { open: ouvert.indexOf(cle) !== -1, style: 'margin:6px 0 6px 8px', ontoggle: ev => { ouvert = ouvert.filter(x => x !== cle); if (ev.target.open) ouvert.push(cle); } },
      h('summary', { style: 'cursor:pointer;padding:8px 0' }, '📁 ', h('b', titre), ' ', h('span.badge' + (nb ? '.rouge' : ''), String(nb))), contenu);
    const fiche = f => h('p', { style: 'margin-left:16px' }, TYPES[f.type] + ' · ' + (f.patient || '—') + ' · ' + U.fmtDate(f.date) + ' ', h('button.btn.sec.petit', { type: 'button', onclick: () => window.ouvrirPapier(f.id) }, 'Voir la fiche'));
    const dernier = s.annee === cur.annee && s.semaine === cur.semaine;
    zone.innerHTML = '';
    zone.append(h('div.titre-page', h('div', h('h1', 'Décès maternels et néonatals'), h('p', 'Département ' + r.departement))),
      h('div.barre', h('button.btn.sec', { type: 'button', onclick: () => decale(-1) }, '‹ Semaine précédente'), h('b', 'S' + s.semaine + ' · ' + s.annee), h('button.btn.sec', { type: 'button', disabled: dernier, onclick: () => decale(1) }, 'Semaine suivante ›')),
      window.Notification && Notification.permission === 'default' ? h('button.btn.petit', { type: 'button', onclick: () => Notification.requestPermission().then(dessiner) }, 'Activer les notifications') : '',
      h('div.carte', r.zones.map(z => dossier('z:' + z.nom, z.nom, z.structures.reduce((n, x) => n + x.fiches.length, 0),
        h('div', z.structures.some(x => x.fiches.length) ? z.structures.filter(x => x.fiches.length).map(x => dossier('f:' + x.id, x.nom, x.fiches.length, h('div', x.fiches.map(fiche)))) : h('p.muet', 'Aucun décès notifié cette semaine.'))))));
    avertir(r.recents);
  }

  function compte() {
    const h = U.h, u = U.Session.get().user;
    const ident = h('input', { type: 'tel', value: u.Telephone }), ancien = h('input', { type: 'password' }), nouveau = h('input', { type: 'password' });
    zone.innerHTML = '';
    zone.append(h('h1', 'Mon compte'), h('div.carte', h('div.champ', h('label', 'Identifiant (chiffres)'), ident), h('div.champ', h('label', 'Mot de passe actuel'), ancien), h('div.champ', h('label', 'Nouveau mot de passe (vide : inchangé)'), nouveau),
      h('button.btn', { type: 'button', onclick: async () => {
        try { const r = await U.appel('spsmehCompte', { identifiant: ident.value, ancien: ancien.value, nouveau: nouveau.value }); u.Telephone = r.identifiant; ancien.value = nouveau.value = ''; U.toast('Compte mis à jour.'); }
        catch (e) { U.toast(e.message, true); }
      } }, 'Enregistrer')));
  }

  async function page(z, p) {
    zone = z; clearInterval(minuterie);
    if (p === 'compte') return compte();
    minuterie = setInterval(() => {
      if (!U.Session.get() || !document.body.contains(zone)) return clearInterval(minuterie);
      if (!document.querySelector('.voile-papier')) dessiner().catch(() => { /* hors connexion */ });
    }, 30000);
    await dessiner();
  }
  return { page };
})();
