/* staff-panel.js — « Espace équipe » dans l'application : écran réservé aux personnes ajoutées par le propriétaire
   (modérateur, support, comptable). Chaque rôle ne voit que ses propres sections ; le serveur (api/render-site, actions staff_*)
   revérifie le rôle à CHAQUE demande, donc un bouton affiché à tort ne donne aucun accès.
   Le bouton de l'en-tête (#staff-shortcut-btn) n'apparaît que si le profil porte un rôle d'équipe (champ staffRole, écrit par le serveur).
   Fichier indépendant, jamais bloquant : sans lui, l'application fonctionne comme avant. */
(function () {
  'use strict';
  if (window.__cnStaff) return; window.__cnStaff = true;

  var S = { me: null, tab: '', busy: false };
  var TABS = [
    { id: 'reports', label: 'Signalements', perm: 'reports' },
    { id: 'help', label: 'Messages', perm: 'help' },
    { id: 'users', label: 'Comptes', perm: 'user_find' },
    { id: 'finance', label: 'Chiffres', perm: 'finance' }
  ];
  var REASONS = { spam: 'Spam ou publicité', inapproprie: 'Contenu inapproprié', contenu: 'Contenu inapproprié', arnaque: 'Arnaque ou fraude', autre: 'Autre raison' };
  var STATUS = { pending: 'En attente', new: 'À traiter', resolved: 'Traité', done: 'Traité', dismissed: 'Rejeté', open: 'À répondre', answered: 'Répondu', closed: 'Résolu' };
  var FIN = { completed: 'Terminé', complete: 'Terminé', paid: 'Payé', pending: 'En attente', pending_payment: 'Paiement en attente', processing: 'En cours', approved: 'Validé', rejected: 'Refusé', refused: 'Refusé', failed: 'Échoué', cancelled: 'Annulé', canceled: 'Annulé', expired: 'Expiré', refunded: 'Remboursé', inconnu: 'Inconnu' };
  function fin(st) { return FIN[st] || String(st || '').replace(/_/g, ' '); }
  var METHODS = { airtel: 'Airtel Money', mtn: 'MTN Mobile Money', crypto: 'Crypto', mobile: 'Mobile Money', saspay: 'Mobile Money', card: 'Carte', optgateway: 'Mobile Money' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(id) { return document.getElementById(id); }
  function when(iso) { try { return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function usd(n) { n = Number(n) || 0; return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $'; }
  function ic(name, size) { try { return typeof uiIc === 'function' ? uiIc(name, size) : ''; } catch (e) { return ''; } }
  function can(perm) { return !!(S.me && (S.me.role === 'owner' || (S.me.perms || []).indexOf(perm) >= 0)); }
  async function call(action, body) {
    var tok = await auth.currentUser.getIdToken();
    var r = await fetch('/api/render-site', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action: action }, body || {})) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || j.success === false) throw new Error(j.error || 'Erreur');
    return j;
  }
  function body() { return el('stf-body'); }
  function note(text, bad) { var m = el('stf-msg'); if (m) { m.className = 'stf-msg' + (bad ? ' bad' : ''); m.textContent = text || ''; } }
  function badge(st) { return '<span class="stf-badge ' + (st === 'pending' || st === 'new' || st === 'open' ? 'wait' : 'ok') + '">' + esc(STATUS[st] || st) + '</span>'; }

  /* ---------------------------------------------------------------- ouverture */
  window.closeStaffPanel = function () { var p = el('staff-panel'); if (p) p.remove(); if (!document.querySelector('.fs-page')) document.body.classList.remove('fs-open'); };
  window.openStaffPanel = async function () {
    if (el('staff-panel')) return;
    if (typeof auth === 'undefined' || !auth.currentUser) { if (typeof showToast === 'function') showToast('Connecte-toi d’abord.', 'error'); return; }
    document.body.insertAdjacentHTML('beforeend',
      '<div class="fs-page stf-page" id="staff-panel"><div class="fs-bar"><button type="button" class="fs-back" onclick="closeStaffPanel()" aria-label="Fermer">' + ic('back', 22) + '</button>' +
      '<div class="fs-title"><b>Espace équipe</b><small id="stf-role"></small></div></div>' +
      '<nav class="stf-tabs hidden" id="stf-tabs" role="tablist"></nav><div class="fs-body stf-body" id="stf-body"><p class="stf-empty">Chargement…</p></div></div>');
    document.body.classList.add('fs-open');
    try {
      S.me = await call('staff_me');
      if (!S.me.role) { body().innerHTML = '<p class="stf-empty">Ce compte n’a pas accès à l’espace équipe.</p>'; return; }
      el('stf-role').textContent = S.me.label;
      var tabs = TABS.filter(function (t) { return can(t.perm); });
      if (!tabs.length) { body().innerHTML = '<p class="stf-empty">Aucune section pour ce rôle.</p>'; return; }
      var nav = el('stf-tabs');
      nav.innerHTML = tabs.map(function (t) { return '<button type="button" class="stf-tab" data-tab="' + t.id + '" role="tab">' + esc(t.label) + '</button>'; }).join('');
      nav.classList.remove('hidden');
      nav.addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) show(b.getAttribute('data-tab')); });
      body().addEventListener('click', onClick);
      show(tabs[0].id);
    } catch (e) { body().innerHTML = '<p class="stf-empty">Impossible de charger : ' + esc(e.message) + '</p>'; }
  };
  function show(tab) {
    S.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('#stf-tabs .stf-tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === tab); });
    var b = body(); if (b) b.scrollTop = 0;
    if (tab === 'reports') return loadReports();
    if (tab === 'help') return loadHelp();
    if (tab === 'users') return drawUsers();
    if (tab === 'finance') return loadFinance(30);
  }

  /* ---------------------------------------------------------------- signalements (modérateur) */
  async function loadReports() {
    var b = body(); b.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('staff_reports');
      var sites = j.sites.map(function (x) {
        var open = x.status === 'new';
        return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(x.name || x.slug || 'Site') + '</b><small>' + esc(REASONS[x.reason] || x.reason) + ' · ' + esc(when(x.createdAt)) + (x.verified ? '' : ' · non vérifié') + '</small></div>' + badge(x.status) + '</div>' +
          (x.note ? '<p class="stf-txt">' + esc(x.note) + '</p>' : '') +
          '<div class="stf-actions">' + (x.slug ? '<a class="stf-btn" target="_blank" rel="noopener" href="/s/' + encodeURIComponent(x.slug) + '">Voir le site</a>' : '') +
          (open ? '<button type="button" class="stf-btn" data-act="rep" data-kind="site" data-id="' + esc(x.id) + '" data-st="done">Traité</button><button type="button" class="stf-btn" data-act="rep" data-kind="site" data-id="' + esc(x.id) + '" data-st="dismissed">Rejeter</button>' : '') +
          (can('sites_hide') && x.siteId ? '<button type="button" class="stf-btn ' + (x.hidden ? '' : 'warn') + '" data-act="hide" data-site="' + esc(x.siteId) + '" data-hidden="' + (x.hidden ? '0' : '1') + '">' + (x.hidden ? 'Remettre en ligne' : 'Mettre hors ligne') + '</button>' : '') + '</div></div>';
      }).join('');
      var apps = j.app.map(function (x) {
        var open = x.status === 'pending';
        return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(REASONS[x.reason] || x.reason) + '</b><small>Publication ' + esc(x.targetId) + ' · ' + esc(when(x.createdAt)) + '</small></div>' + badge(x.status) + '</div>' +
          (x.comment ? '<p class="stf-txt">' + esc(x.comment) + '</p>' : '') +
          '<div class="stf-actions"><a class="stf-btn" target="_blank" rel="noopener" href="/?produit=' + encodeURIComponent(x.targetId) + '">Voir la publication</a>' +
          (open ? '<button type="button" class="stf-btn" data-act="rep" data-kind="app" data-id="' + esc(x.id) + '" data-st="resolved">Traité</button><button type="button" class="stf-btn" data-act="rep" data-kind="app" data-id="' + esc(x.id) + '" data-st="dismissed">Rejeter</button>' : '') + '</div></div>';
      }).join('');
      b.innerHTML = '<p class="stf-msg" id="stf-msg"></p><h3 class="stf-h">Sites signalés</h3>' + (sites || '<p class="stf-empty">Aucun signalement de site.</p>') +
        '<h3 class="stf-h">Publications signalées</h3>' + (apps || '<p class="stf-empty">Aucun signalement de publication.</p>');
    } catch (e) { b.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- messages des sites (support) */
  async function loadHelp() {
    var b = body(); b.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('site_help_admin_list');
      if (!j.items.length) { b.innerHTML = '<p class="stf-empty">Aucun message pour l’instant.</p>'; return; }
      b.innerHTML = '<p class="stf-msg" id="stf-msg"></p>' + j.items.map(function (x) {
        return '<button type="button" class="stf-card stf-row" data-act="thread" data-id="' + esc(x.id) + '"><div class="stf-top"><div><b>' + esc(x.siteName || x.slug || x.id) + (x.unread ? ' <i class="stf-dot"></i>' : '') + '</b>' +
          '<small>' + (x.lastFrom === 'admin' ? 'Équipe : ' : '') + esc(x.last) + '</small><small>' + esc(x.count) + ' message(s) · ' + esc(when(x.updatedAt)) + '</small></div>' + badge(x.status) + '</div></button>';
      }).join('');
    } catch (e) { b.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }
  async function openThread(id) {
    var b = body();
    try {
      var j = await call('site_help_admin_get', { id: id });
      b.innerHTML = '<button type="button" class="stf-btn" data-act="back-help">Retour</button><h3 class="stf-h">' + esc(j.siteName || j.slug) + '</h3>' +
        '<p class="stf-small">' + (j.slug ? '<a target="_blank" rel="noopener" href="/s/' + encodeURIComponent(j.slug) + '">Ouvrir le site</a> · ' : '') + esc(STATUS[j.status] || j.status) + '</p>' +
        '<div class="stf-thread">' + j.messages.map(function (m) {
          var team = m.from === 'admin';
          return '<div class="stf-bubble ' + (team ? 'team' : '') + '"><small>' + (team ? 'Équipe' : 'Client' + (m.category ? ' · ' + esc(m.category) : '')) + ' · ' + esc(when(m.at)) + '</small>' + esc(m.text) + '</div>';
        }).join('') + '</div>' +
        '<textarea id="stf-reply" class="text-input" rows="4" maxlength="1000" placeholder="Votre réponse…"></textarea>' +
        '<div class="stf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="reply" data-id="' + esc(id) + '" data-close="0">Répondre</button>' +
        '<button type="button" class="stf-btn" data-act="reply" data-id="' + esc(id) + '" data-close="1">Répondre et marquer résolu</button></div><p class="stf-msg" id="stf-msg"></p>';
    } catch (e) { b.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- comptes (support) */
  function drawUsers() {
    body().innerHTML = '<div class="stf-card"><label class="stf-lab" for="stf-email">E-mail du compte</label><input type="email" id="stf-email" class="text-input" autocapitalize="none" autocomplete="off" placeholder="nom@exemple.com">' +
      '<div class="stf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="find">Chercher</button></div><p class="stf-msg" id="stf-msg"></p></div><div id="stf-found"></div>';
  }
  async function findUser() {
    var email = (el('stf-email').value || '').trim(); if (!email) { note('Écrivez l’e-mail.', true); return; }
    note('Recherche…');
    try {
      var u = await call('staff_user_find', { email: email });
      note('');
      el('stf-found').innerHTML = '<div class="stf-card"><b>' + esc(u.name || u.email) + '</b><small>' + esc(u.email) + '</small>' +
        '<dl class="stf-dl"><dt>Compte créé</dt><dd>' + esc(u.createdAt || '—') + '</dd><dt>Dernière connexion</dt><dd>' + esc(u.lastSignIn || '—') + '</dd><dt>État</dt><dd>' + (u.disabled ? 'Désactivé' : 'Actif') + '</dd>' +
        (u.site ? '<dt>Site</dt><dd>' + esc(u.site.name || u.site.slug) + ' · ' + esc(u.site.status) + (u.site.hidden ? ' · hors ligne (modération)' : '') + (u.site.slug ? ' · <a target="_blank" rel="noopener" href="/s/' + encodeURIComponent(u.site.slug) + '">ouvrir</a>' : '') + '</dd>' : '<dt>Site</dt><dd>Aucun</dd>') + '</dl></div>';
    } catch (e) { note(e.message, true); el('stf-found').innerHTML = ''; }
  }

  /* ---------------------------------------------------------------- chiffres (comptable) */
  function block(title, o) {
    var rows = Object.keys(o.byStatus).sort().map(function (k) { return '<tr><td>' + esc(fin(k)) + '</td><td>' + esc(o.byStatus[k].count) + '</td><td>' + usd(o.byStatus[k].usd) + '</td></tr>'; }).join('');
    return '<div class="stf-card"><b>' + esc(title) + ' · ' + esc(o.count) + '</b>' + (rows ? '<table class="stf-tab-tbl"><thead><tr><th>État</th><th>Nombre</th><th>Montant</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p class="stf-small">Rien sur la période.</p>') + '</div>';
  }
  async function loadFinance(days) {
    var b = body(); b.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('staff_finance', { days: days });
      b.innerHTML = '<div class="stf-seg">' + [7, 30, 90].map(function (d) { return '<button type="button" class="stf-btn' + (d === j.days ? ' on' : '') + '" data-act="days" data-days="' + d + '">' + d + ' jours</button>'; }).join('') + '</div>' +
        '<p class="stf-small">Lecture seule. Depuis le ' + esc(when(j.since)) + '. Les montants sont en dollars.</p>' +
        block('Recharges', j.deposits) + block('Retraits', j.withdrawals) + block('Commandes', j.orders) +
        '<h3 class="stf-h">Dernières recharges</h3>' + (j.recentDeposits.map(function (x) { return '<div class="stf-line"><span>' + esc(when(x.createdAt)) + ' · ' + esc(METHODS[x.method] || x.method) + (x.country ? ' · ' + esc(x.country) : '') + '</span><b>' + usd(x.amountUSD) + '</b><small>' + esc(fin(x.status)) + '</small></div>'; }).join('') || '<p class="stf-empty">Aucune.</p>') +
        '<h3 class="stf-h">Derniers retraits</h3>' + (j.recentWithdrawals.map(function (x) { return '<div class="stf-line"><span>' + esc(when(x.createdAt)) + ' · ' + esc(METHODS[x.method] || x.method) + '</span><b>' + usd(x.netUSD != null ? x.netUSD : x.amountUSD) + '</b><small>' + esc(fin(x.status)) + '</small></div>'; }).join('') || '<p class="stf-empty">Aucun.</p>');
    } catch (e) { b.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- clics */
  async function run(fn, after) {
    if (S.busy) return; S.busy = true;
    try { await fn(); if (after) await after(); }
    catch (e) { note(e.message, true); }
    S.busy = false;
  }
  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-act]'); if (!t) return;
    var a = t.getAttribute('data-act'), id = t.getAttribute('data-id');
    if (a === 'rep') return run(function () { return call('staff_report_resolve', { kind: t.getAttribute('data-kind'), id: id, status: t.getAttribute('data-st') }); }, loadReports);
    if (a === 'hide') {
      var hide = t.getAttribute('data-hidden') === '1', reason = '';
      if (hide) { reason = window.prompt('Raison (facultatif) : elle est gardée dans le journal.', ''); if (reason === null) return; }
      else if (!window.confirm('Remettre ce site en ligne ?')) return;
      return run(function () { return call('staff_site_hide', { siteId: t.getAttribute('data-site'), hidden: hide, reason: reason }); }, loadReports);
    }
    if (a === 'thread') return openThread(id);
    if (a === 'back-help') return loadHelp();
    if (a === 'reply') {
      var txt = (el('stf-reply').value || '').trim(); if (!txt) { note('Écrivez une réponse.', true); return; }
      return run(function () { return call('site_help_admin_reply', { id: id, message: txt, close: t.getAttribute('data-close') === '1' }); }, function () { return openThread(id); });
    }
    if (a === 'find') return findUser();
    if (a === 'days') return loadFinance(parseInt(t.getAttribute('data-days'), 10) || 30);
  }
  window.CNStaff = { esc: esc };
})();
