/* =====================================================================
   stability.js — Stabilité de l'application (Coeurnoh Universe)
   Chargé par auth-guard.js après script.js. N'écrase rien : il enveloppe
   des fonctions existantes et ne change aucune donnée.

   1. Aperçu du site : le bouton « retour » du téléphone ferme l'aperçu
      (avant, il pouvait faire sortir de l'application).
   2. Aperçu du site : chaque changement de modèle ne crée plus d'entrée
      dans l'historique du navigateur (sinon plusieurs « retour » étaient
      avalés, puis l'application se fermait).
   3. Bandeau « nouvelle notification » : se ferme toujours tout seul,
      même si le minuteur d'origine est retardé par le téléphone.
   4. Charge academy-ui.css (design), academy-pro.js (affiliation, codes promo, gains),
      academy-studio.js (quiz, certificats, documents, packs) et academy-hub.js
      (auto-études par IA, liste des étudiants, cartes de cours).
   5. Charge billboard.js : le panneau de la page d'accueil (photos et vidéos choisies par l'administrateur, onglet « Vitrine & médias »).
   ===================================================================== */
(function () {
  'use strict';
  if (window.__cnStability) return;
  window.__cnStability = true;

  /* 1. Retour du téléphone = fermer l'aperçu */
  var origTop = window.closeTopmostOverlay;
  if (typeof origTop === 'function') {
    window.closeTopmostOverlay = function () {
      try {
        if (document.getElementById('site-preview-screen') && typeof window.closeSitePreview === 'function') {
          window.closeSitePreview();
          return true;
        }
      } catch (e) { /* on laisse la fonction d'origine faire son travail */ }
      return origTop.apply(this, arguments);
    };
  }

  /* 2. Aperçu : remplacer le cadre au lieu de le renaviguer */
  function patchFrame(ifr, initialUsed) {
    if (!ifr || ifr.__cnPatched) return;
    ifr.__cnPatched = true;
    var used = !!initialUsed;
    try {
      Object.defineProperty(ifr, 'srcdoc', {
        configurable: true,
        get: function () { return ifr.getAttribute('srcdoc') || ''; },
        set: function (v) {
          if (!used || !ifr.parentNode) { used = true; ifr.setAttribute('srcdoc', v); return; }
          var n = ifr.cloneNode(false);
          n.removeAttribute('srcdoc');
          ifr.parentNode.replaceChild(n, ifr);
          patchFrame(n, true);
          n.setAttribute('srcdoc', v);
        }
      });
    } catch (e) { /* si le navigateur refuse, l'aperçu fonctionne comme avant */ }
  }

  /* 4. Académie : design, auto-études IA, affiliation / codes promo, quiz / certificats (fichiers séparés, jamais bloquants) */
  try {
    var V = '20261210';
    if (!document.querySelector('link[data-cn-au]')) {
      var au = document.createElement('link');
      au.rel = 'stylesheet'; au.href = 'academy-ui.css?v=' + V; au.setAttribute('data-cn-au', '1');
      document.head.appendChild(au);
    }
    // Tout de suite : petits modules de l'écran d'accueil (design, accessibilité, glisser pour rafraîchir, icônes, vitrine photos et vidéos).
    var EARLY = [['data-cn-ah2', 'ui-harmony.js'], ['data-cn-ay', 'a11y-pro.js'], ['data-cn-pr', 'pull-refresh.js'], ['data-cn-ai', 'admin-icons.js'], ['data-cn-bb', 'billboard.js?v=20261205']];
    // Un peu plus tard, par petits groupes (voir __cnIdleGate dans menu-pro.js) : services, Académie, cartes, concours, paiements, messagerie.
    // Ordre = ordre de chargement : les plus souvent utilisés d'abord.
    var LATER = [['data-cn-pp', 'payments-pro.js'], ['data-cn-pm', 'panel-store.js'], ['data-cn-ms', 'messaging-pro.js?v=20261125'], ['data-cn-rp', 'referral-pro.js'], ['data-cn-ma', 'my-activity.js'], ['data-cn-sh', 'share-hub.js'], ['data-cn-sx', 'site-pro.js'], ['data-cn-ap', 'academy-pro.js'], ['data-cn-as', 'academy-studio.js'], ['data-cn-al', 'academy-learn.js'], ['data-cn-ah', 'academy-hub.js'], ['data-cn-aa', 'academy-art.js'], ['data-cn-lx', 'location-plus.js'], ['data-cn-lq', 'location-pro.js'], ['data-cn-nm', 'nearby-map.js'], ['data-cn-pf', 'pro-finder-plus.js'], ['data-cn-ip', 'invoice-pro.js'], ['data-cn-tp', 'ticket-pro.js'], ['data-cn-it', 'immo-travel-pro.js'], ['data-cn-cp', 'care-pro.js'], ['data-cn-ch', 'contest-hub.js'], ['data-cn-sc', 'showcase.js'], ['data-cn-sp', 'study-planner.js'], ['data-cn-qr', 'qr-lite.js'], ['data-cn-el', 'earth-live.js']];
    var addMod = function (x) {
      if (!x[1] || document.querySelector('script[' + x[0] + ']')) return;
      var sc = document.createElement('script');
      sc.src = x[1] + (x[1].indexOf('?') < 0 ? '?v=' + V : ''); sc.async = true; sc.setAttribute(x[0], '1');
      document.head.appendChild(sc);
    };
    var later = function (f) { if (typeof window.__cnIdleGate === 'function') window.__cnIdleGate(f); else f(); };
    EARLY.forEach(addMod);
    LATER.forEach(function (x) { later(function () { addMod(x); }); });
  } catch (e) { /* ignore */ }

  function scan() {
    var f = document.getElementById('site-preview-iframe');
    if (f && !f.__cnPatched) patchFrame(f, false);
  }
  try {
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    scan();
  } catch (e) { /* ignore */ }
})();
