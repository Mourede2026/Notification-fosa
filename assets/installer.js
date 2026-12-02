/**
 * Invitation à installer l'application.
 * S'affiche automatiquement à chaque ouverture tant que l'application n'est pas installée
 * (Android / Chrome / Edge : bouton d'installation natif ; iPhone / iPad : mode d'emploi).
 * Aucun navigateur n'autorise une installation sans le clic de l'utilisateur : la fenêtre
 * le conduit donc directement vers le bouton « Installer ».
 */
(function () {
  'use strict';
  var invite = null, fenetre = null, differe = false;

  function installee() {
    try {
      return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true ||
        (document.referrer || '').indexOf('android-app://') === 0;
    } catch (e) { return false; }
  }
  function ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function lire() { try { return sessionStorage.getItem('install_differe') === '1'; } catch (e) { return false; } }
  function ecrire() { try { sessionStorage.setItem('install_differe', '1'); } catch (e) {} }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) { if (k === 'text') n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  function fermer() { if (fenetre) { fenetre.remove(); fenetre = null; } document.documentElement.classList.remove('install-ouvert'); }

  function afficher(mode) {
    if (installee() || fenetre || lire()) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { afficher(mode); }); return; }
    var corps = [];
    var bouton = null;
    if (mode === 'ios') {
      corps.push(el('p', { text: 'Pour l’installer sur votre iPhone / iPad, dans Safari :' }));
      var ol = el('ol', { 'class': 'install-etapes' }, [
        el('li', { text: 'Touchez le bouton Partager (le carré avec une flèche vers le haut).' }),
        el('li', { text: 'Choisissez « Sur l’écran d’accueil ».' }),
        el('li', { text: 'Touchez « Ajouter ». L’icône apparaît parmi vos applications.' })
      ]);
      corps.push(ol);
    } else {
      corps.push(el('p', { text: 'Installez l’application sur cet appareil : icône sur l’écran d’accueil, plein écran et ouverture plus rapide.' }));
      bouton = el('button', { type: 'button', 'class': 'btn bloc install-ok', text: 'Installer l’application' });
      bouton.addEventListener('click', function () {
        if (!invite) return;
        bouton.disabled = true;
        invite.prompt();
        invite.userChoice.then(function (c) { invite = null; if (c && c.outcome === 'accepted') fermer(); else { bouton.disabled = false; } })
          .catch(function () { bouton.disabled = false; });
      });
      corps.push(bouton);
    }
    var plusTard = el('button', { type: 'button', 'class': 'install-plus-tard', text: 'Plus tard' });
    plusTard.addEventListener('click', function () { ecrire(); fermer(); });
    fenetre = el('div', { 'class': 'install-voile', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'install-titre' }, [
      el('div', { 'class': 'install-carte' }, [
        el('img', { src: 'assets/icons/icon-192.png', alt: '', width: '72', height: '72', 'class': 'install-logo' }),
        el('h2', { id: 'install-titre', text: 'Installer Notification des cas' })
      ].concat(corps, [plusTard]))
    ]);
    document.body.appendChild(fenetre);
    document.documentElement.classList.add('install-ouvert');
    (bouton || plusTard).focus();
  }

  if (installee()) return;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); invite = e; afficher('natif'); });
  window.addEventListener('appinstalled', function () { invite = null; fermer(); });
  if (ios()) { window.addEventListener('load', function () { setTimeout(function () { afficher('ios'); }, 600); }); }
})();
