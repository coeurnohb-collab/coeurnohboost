/* Coeurnoh Universe — Administration : services disponibles par pays (page administrateur uniquement).
   Une carte en haut de l'onglet « Tarifs » : pour chaque service (Boost, Boutique), la liste des pays où il est FERMÉ.
   Vide par défaut = ouvert partout. Le réglage est enregistré dans Firestore : pricing/service_availability
   (même collection que les autres réglages de l'admin). Le contrôle réel est fait par le serveur (api/_lib/availability.js)
   d'après le pays de la connexion ; ici on ne fait que saisir et enregistrer la liste. */
(function () {
  'use strict';
  var SERVICES = [
    { id: 'boost', name: 'Boost réseaux sociaux', hint: 'Commandes de followers, likes, vues…' },
    { id: 'shop', name: 'Boutique', hint: 'Achats de produits et de livres avec le solde.' }
  ];

  /* Texte saisi → codes pays valides (2 lettres, majuscules, sans doublon) + morceaux refusés. Sert aussi aux tests. */
  function parseCodes(text) {
    var codes = [], bad = [];
    String(text == null ? '' : text).split(/[\s,;]+/).forEach(function (raw) {
      var c = raw.trim().toUpperCase();
      if (!c) return;
      if (/^[A-Z]{2}$/.test(c)) { if (codes.indexOf(c) < 0) codes.push(c); } else bad.push(raw.trim());
    });
    return { codes: codes, bad: bad };
  }
  var api = { SERVICES: SERVICES, parseCodes: parseCodes };
  if (typeof document === 'undefined') { if (typeof module !== 'undefined' && module.exports) module.exports = api; return; }
  if (window.__cnAvailAdmin) return; window.__cnAvailAdmin = true;
  window.CNAvail = api;

  var tries = 0;
  function go() {
    var tab = document.getElementById('admin-tab-pricing');
    if (!tab || typeof db === 'undefined') { if (++tries < 120) setTimeout(go, 250); return; }
    main(tab);
  }
  function main(tab) {
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    var box = document.createElement('div'); box.className = 'order-box'; box.id = 'av-box'; box.style.marginBottom = '14px';
    var h2 = tab.querySelector('h2'); if (h2 && h2.nextSibling) tab.insertBefore(box, h2.nextSibling); else tab.appendChild(box);

    function render(cfg) {
      var blocked = (cfg && cfg.blocked) || {};
      var rows = SERVICES.map(function (s) {
        var list = Array.isArray(blocked[s.id]) ? blocked[s.id].join(', ') : '';
        return '<div style="padding:10px 0;border-top:1px solid #e3e8f0">' +
          '<label for="av-' + s.id + '"><b>' + esc(s.name) + '</b></label>' +
          '<div class="muted small" style="margin:2px 0 6px">' + esc(s.hint) + '</div>' +
          '<input type="text" class="text-input" id="av-' + s.id + '" data-s="' + s.id + '" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Pays fermés, ex. US, FR (vide = ouvert partout)" value="' + esc(list) + '">' +
          '</div>';
      }).join('');
      box.innerHTML =
        '<h3 style="margin:0 0 4px">Services disponibles par pays</h3>' +
        '<p class="muted small" style="margin:0 0 6px">Écris les codes pays (2 lettres) où un service doit être <b>fermé</b>, séparés par des virgules. Exemples : CD = RD Congo, CG = Congo, FR = France, US = États-Unis. Laisse vide pour ouvrir le service partout.</p>' +
        rows +
        '<div class="lm-note" style="background:#f3f5f9;border-radius:12px;padding:10px 12px;font-size:.84rem;line-height:1.5;margin:10px 0">Le pays est celui de la <b>connexion internet</b> de la personne : un VPN peut le contourner, et un pays inconnu n’est jamais bloqué. Ton compte administrateur n’est jamais bloqué. Le changement s’applique en moins d’une minute.</div>' +
        '<button type="button" class="btn btn-primary" id="av-save" style="width:100%;justify-content:center">Enregistrer</button>' +
        '<p class="muted small" id="av-msg" style="margin-top:8px" role="status"></p>';
      box.querySelector('#av-save').onclick = save;
    }
    async function save() {
      var msg = box.querySelector('#av-msg'), btn = box.querySelector('#av-save');
      var blocked = {}, bad = [];
      SERVICES.forEach(function (s) {
        var p = parseCodes((box.querySelector('[data-s="' + s.id + '"]') || {}).value);
        blocked[s.id] = p.codes; bad = bad.concat(p.bad);
      });
      if (bad.length) { msg.style.color = '#c3183f'; msg.textContent = 'Code(s) invalide(s) : ' + bad.join(', ') + '. Utilise 2 lettres (ex. CD, FR, US).'; return; }
      var data = { blocked: blocked, updatedAt: new Date().toISOString() };
      try { data.updatedBy = auth.currentUser ? auth.currentUser.uid : null; } catch (e) { /* ignore */ }
      btn.disabled = true; msg.style.color = ''; msg.textContent = 'Enregistrement…';
      try {
        await db.collection('pricing').doc('service_availability').set(data);
        msg.style.color = '#15803d';
        var n = SERVICES.reduce(function (t, s) { return t + blocked[s.id].length; }, 0);
        msg.textContent = n ? 'Enregistré (' + n + ' pays fermé(s)). Appliqué en moins d’une minute.' : 'Enregistré : tous les services sont ouverts partout.';
      } catch (e) {
        msg.style.color = '#c3183f';
        msg.textContent = 'Impossible d’enregistrer : ' + (e && e.code === 'permission-denied' ? 'ton compte n’a pas la permission (compte administrateur requis).' : (e && e.message) || 'erreur inconnue');
      } finally { btn.disabled = false; }
    }
    async function load() {
      var cfg = {};
      try { var snap = await db.collection('pricing').doc('service_availability').get(); if (snap.exists) cfg = snap.data() || {}; } catch (e) { /* on affiche tout ouvert */ }
      render(cfg);
    }
    box.innerHTML = '<h3 style="margin:0 0 4px">Services disponibles par pays</h3><p class="muted small">Chargement…</p>';
    load();
  }
  go();
})();
