/* staff-panel.js — « Espace équipe » dans l'application : écran réservé aux personnes ajoutées par le propriétaire
   (12 rôles : modérateur, support, comptable, analyste, auditeur…). Chaque personne ne voit que les sections et les boutons de ses droits ;
   le serveur (api/render-site, actions staff_*) revérifie le droit à CHAQUE demande, donc un bouton affiché à tort ne donne aucun accès.
   Le bouton de l'en-tête (#staff-shortcut-btn) n'apparaît que si le profil porte un rôle d'équipe (champ staffRole, écrit par le serveur).
   Fichier indépendant, jamais bloquant : sans lui, l'application fonctionne comme avant. */
(function () {
  'use strict';
  if (window.__cnStaff) return; window.__cnStaff = true;

  var S = { me: null, tab: '', busy: false };
  var TABS = [
    { id: 'reports', label: 'Signalements', perm: 'reports' },
    { id: 'sites', label: 'Sites', perm: 'sites_view' },
    { id: 'help', label: 'Messages', perm: 'help_read' },
    { id: 'users', label: 'Comptes', perm: 'user_find' },
    { id: 'books', label: 'Livres', perm: 'books_view' },
    { id: 'stats', label: 'Chiffres', perm: 'stats' },
    { id: 'finance', label: 'Argent', perm: 'finance' },
    { id: 'audit', label: 'Journal', perm: 'audit' }
  ];
  var STATS = [
    ['users', 'Comptes'], ['usersNew7', 'Nouveaux comptes (7 jours)'], ['sites', 'Sites créés'], ['sitesLive', 'Sites en ligne'], ['sitesHidden', 'Sites mis hors ligne par la modération'],
    ['books', 'Livres en vente'], ['booksHidden', 'Livres cachés des moteurs de recherche'], ['reportsOpen', 'Publications signalées à traiter'], ['siteReportsOpen', 'Sites signalés à traiter'],
    ['helpOpen', 'Messages d’aide à répondre'], ['team', 'Personnes dans l’équipe'], ['ordersPending', 'Commandes en attente'], ['depositsPending', 'Recharges en attente']
  ];
  var ACT = {
    staff_invite: 'Personne ajoutée', staff_role_change: 'Rôle modifié', staff_update: 'Droits, durée ou note modifiés', staff_suspend: 'Accès suspendu', staff_reactivate: 'Accès réactivé', staff_remove: 'Personne retirée',
    report_resolved: 'Signalement traité', report_dismissed: 'Signalement rejeté', report_done: 'Signalement traité', report_flag: 'Signalement marqué « à vérifier »', report_unflag: 'Marque « à vérifier » retirée',
    site_hide: 'Site mis hors ligne', site_show: 'Site remis en ligne', book_seo_hide: 'Livre caché des moteurs', book_seo_show: 'Livre montré aux moteurs', help_reply: 'Réponse à un message d’aide', user_find: 'Recherche de compte', finance_view: 'Chiffres d’argent consultés'
  };
  var REASONS = { spam: 'Spam ou publicité', inapproprie: 'Contenu inapproprié', contenu: 'Contenu inapproprié', arnaque: 'Arnaque ou fraude', autre: 'Autre raison' };
  var STATUS = { pending: 'En attente', new: 'À traiter', resolved: 'Traité', done: 'Traité', dismissed: 'Rejeté', open: 'À répondre', answered: 'Répondu', closed: 'Résolu' };
  var FIN = { completed: 'Terminé', complete: 'Terminé', paid: 'Payé', pending: 'En attente', pending_payment: 'Paiement en attente', processing: 'En cours', approved: 'Validé', rejected: 'Refusé', refused: 'Refusé', failed: 'Échoué', cancelled: 'Annulé', canceled: 'Annulé', expired: 'Expiré', refunded: 'Remboursé', inconnu: 'Inconnu' };
  function fin(st) { return FIN[st] || String(st || '').replace(/_/g, ' '); }
  var METHODS = { airtel: 'Airtel Money', mtn: 'MTN Mobile Money', crypto: 'Crypto', mobile: 'Mobile Money', saspay: 'Mobile Money', card: 'Carte', optgateway: 'Mobile Money' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(id) { return document.getElementById(id); }
  function when(iso) { try { return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function day(iso) { try { return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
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
      if (!S.me.role) { body().innerHTML = '<p class="stf-empty">' + (S.me.expired ? 'Votre accès à l’équipe est terminé. Écrivez au propriétaire si vous en avez encore besoin.' : 'Ce compte n’a pas accès à l’espace équipe.') + '</p>'; return; }
      el('stf-role').textContent = S.me.label + (S.me.expiresAt ? ' · accès jusqu’au ' + day(S.me.expiresAt) : '');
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
    if (tab === 'sites') return drawSites();
    if (tab === 'help') return loadHelp();
    if (tab === 'users') return drawUsers();
    if (tab === 'books') return drawBooks();
    if (tab === 'stats') return loadStats();
    if (tab === 'finance') return loadFinance(30);
    if (tab === 'audit') return drawAudit();
  }

  /* ---------------------------------------------------------------- signalements (modérateur) */
  // Boutons selon les droits : « à vérifier » (reports_flag), « traité / rejeté » (reports_resolve), « hors ligne » (sites_hide). Sans droit : lecture seule.
  function repButtons(kind, x, open, doneSt) {
    var out = '';
    if (open && can('reports_resolve')) out += '<button type="button" class="stf-btn" data-act="rep" data-kind="' + kind + '" data-id="' + esc(x.id) + '" data-st="' + doneSt + '">Traité</button><button type="button" class="stf-btn" data-act="rep" data-kind="' + kind + '" data-id="' + esc(x.id) + '" data-st="dismissed">Rejeter</button>';
    if (open && can('reports_flag')) out += '<button type="button" class="stf-btn' + (x.flagged ? ' on' : '') + '" data-act="flag" data-kind="' + kind + '" data-id="' + esc(x.id) + '" data-on="' + (x.flagged ? '0' : '1') + '">' + (x.flagged ? 'Retirer « à vérifier »' : 'À vérifier') + '</button>';
    return out;
  }
  function flagInfo(x) { return x.flagged ? '<p class="stf-txt stf-flag">À vérifier par un modérateur' + (x.flagNote ? ' : ' + esc(x.flagNote) : '') + '</p>' : ''; }
  function flagFirst(a, b) { return (b.flagged ? 1 : 0) - (a.flagged ? 1 : 0); }
  async function loadReports() {
    var b = body(); b.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('staff_reports');
      var sites = j.sites.slice().sort(flagFirst).map(function (x) {
        var open = x.status === 'new';
        return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(x.name || x.slug || 'Site') + '</b><small>' + esc(REASONS[x.reason] || x.reason) + ' · ' + esc(when(x.createdAt)) + (x.verified ? '' : ' · non vérifié') + '</small></div>' + badge(x.status) + '</div>' +
          (x.note ? '<p class="stf-txt">' + esc(x.note) + '</p>' : '') + flagInfo(x) +
          '<div class="stf-actions">' + (x.slug ? '<a class="stf-btn" target="_blank" rel="noopener" href="/s/' + encodeURIComponent(x.slug) + '">Voir le site</a>' : '') +
          repButtons('site', x, open, 'done') +
          (can('sites_hide') && x.siteId ? '<button type="button" class="stf-btn ' + (x.hidden ? '' : 'warn') + '" data-act="hide" data-site="' + esc(x.siteId) + '" data-hidden="' + (x.hidden ? '0' : '1') + '">' + (x.hidden ? 'Remettre en ligne' : 'Mettre hors ligne') + '</button>' : '') + '</div></div>';
      }).join('');
      var apps = j.app.slice().sort(flagFirst).map(function (x) {
        var open = x.status === 'pending';
        return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(REASONS[x.reason] || x.reason) + '</b><small>Publication ' + esc(x.targetId) + ' · ' + esc(when(x.createdAt)) + '</small></div>' + badge(x.status) + '</div>' +
          (x.comment ? '<p class="stf-txt">' + esc(x.comment) + '</p>' : '') + flagInfo(x) +
          '<div class="stf-actions"><a class="stf-btn" target="_blank" rel="noopener" href="/?produit=' + encodeURIComponent(x.targetId) + '">Voir la publication</a>' + repButtons('app', x, open, 'resolved') + '</div></div>';
      }).join('');
      b.innerHTML = '<p class="stf-msg" id="stf-msg"></p>' + (can('reports_resolve') || can('reports_flag') ? '' : '<p class="stf-small">Lecture seule : vous pouvez voir les signalements, pas les traiter.</p>') +
        '<h3 class="stf-h">Sites signalés</h3>' + (sites || '<p class="stf-empty">Aucun signalement de site.</p>') +
        '<h3 class="stf-h">Publications signalées</h3>' + (apps || '<p class="stf-empty">Aucun signalement de publication.</p>');
    } catch (e) { b.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- liste des sites */
  var siteQ = { q: '', only: '' };
  function drawSites() {
    body().innerHTML = '<div class="stf-card"><label class="stf-lab" for="stf-q">Chercher un site</label><input type="search" id="stf-q" class="text-input" maxlength="60" autocomplete="off" placeholder="Nom ou adresse du site" value="' + esc(siteQ.q) + '">' +
      '<div class="stf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="sites-go">Chercher</button><button type="button" class="stf-btn' + (siteQ.only === 'hidden' ? ' on' : '') + '" data-act="sites-hidden">Hors ligne seulement</button></div><p class="stf-msg" id="stf-msg"></p></div><div id="stf-list"></div>';
    loadSites();
  }
  async function loadSites() {
    var l = el('stf-list'); if (!l) return; l.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('staff_sites', { q: siteQ.q, only: siteQ.only });
      l.innerHTML = '<p class="stf-small">' + esc(j.found) + ' site' + (j.found > 1 ? 's' : '') + ' sur ' + esc(j.total) + (j.found > j.items.length ? ' (les ' + j.items.length + ' premiers sont affichés)' : '') + '</p>' +
        (j.items.map(function (x) {
          return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(x.name || x.slug || 'Site') + '</b><small>' + (x.slug ? '/s/' + esc(x.slug) : 'sans adresse') + (x.type ? ' · ' + esc(x.type) : '') + (x.updatedAt ? ' · modifié ' + esc(when(x.updatedAt)) : '') + '</small></div>' +
            (x.hidden ? '<span class="stf-badge wait">Hors ligne</span>' : '<span class="stf-badge">' + esc(x.status === 'published' ? 'En ligne' : (x.status || '—')) + '</span>') + '</div>' +
            '<div class="stf-actions">' + (x.slug && !x.hidden ? '<a class="stf-btn" target="_blank" rel="noopener" href="/s/' + encodeURIComponent(x.slug) + '">Voir le site</a>' : '') +
            (can('sites_hide') && !x.owner ? '<button type="button" class="stf-btn ' + (x.hidden ? '' : 'warn') + '" data-act="hide2" data-site="' + esc(x.id) + '" data-hidden="' + (x.hidden ? '0' : '1') + '">' + (x.hidden ? 'Remettre en ligne' : 'Mettre hors ligne') + '</button>' : '') + '</div></div>';
        }).join('') || '<p class="stf-empty">Aucun site pour cette recherche.</p>');
    } catch (e) { l.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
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
        (can('help') ? '<textarea id="stf-reply" class="text-input" rows="4" maxlength="1000" placeholder="Votre réponse…"></textarea>' +
        '<div class="stf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="reply" data-id="' + esc(id) + '" data-close="0">Répondre</button>' +
        '<button type="button" class="stf-btn" data-act="reply" data-id="' + esc(id) + '" data-close="1">Répondre et marquer résolu</button></div><p class="stf-msg" id="stf-msg"></p>' : '<p class="stf-small">Lecture seule : vous pouvez lire cette conversation, pas y répondre.</p>');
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

  /* ---------------------------------------------------------------- livres */
  var bookQ = '';
  function drawBooks() {
    body().innerHTML = '<div class="stf-card"><label class="stf-lab" for="stf-q">Chercher un livre</label><input type="search" id="stf-q" class="text-input" maxlength="60" autocomplete="off" placeholder="Titre ou auteur" value="' + esc(bookQ) + '">' +
      '<div class="stf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="books-go">Chercher</button></div><p class="stf-msg" id="stf-msg"></p></div><div id="stf-list"></div>';
    loadBooks();
  }
  async function loadBooks() {
    var l = el('stf-list'); if (!l) return; l.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('staff_books', { q: bookQ });
      l.innerHTML = '<p class="stf-small">' + esc(j.found) + ' livre' + (j.found > 1 ? 's' : '') + ' sur ' + esc(j.total) + '. « Caché » : le livre reste en vente dans l’application mais n’apparaît plus dans les moteurs de recherche (visible après 2 minutes au plus).</p>' +
        (j.items.map(function (x) {
          return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(x.title) + '</b><small>' + esc(x.author || '—') + (x.category ? ' · ' + esc(x.category) : '') + (x.createdAt ? ' · ' + esc(when(x.createdAt)) : '') + '</small></div>' +
            (x.seoHidden ? '<span class="stf-badge wait">Caché</span>' : '<span class="stf-badge">' + esc(x.status === 'active' ? 'En vente' : (x.status || '—')) + '</span>') + '</div>' +
            (can('books_seo') ? '<div class="stf-actions"><button type="button" class="stf-btn ' + (x.seoHidden ? '' : 'warn') + '" data-act="book" data-id="' + esc(x.id) + '" data-hidden="' + (x.seoHidden ? '0' : '1') + '">' + (x.seoHidden ? 'Montrer aux moteurs' : 'Cacher des moteurs') + '</button></div>' : '') + '</div>';
        }).join('') || '<p class="stf-empty">Aucun livre pour cette recherche.</p>');
    } catch (e) { l.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- chiffres généraux (sans argent) */
  async function loadStats() {
    var b = body(); b.innerHTML = '<p class="stf-empty">Chargement…</p>';
    try {
      var j = await call('staff_stats'), c = j.counts || {};
      var cards = STATS.filter(function (x) { return c[x[0]]; }).map(function (x) {
        var v = c[x[0]];
        return '<div class="stf-stat"><b>' + esc(v.n.toLocaleString('fr-FR')) + (v.approx ? '+' : '') + '</b><small>' + esc(x[1]) + (v.approx ? ' (au moins)' : '') + '</small></div>';
      }).join('');
      b.innerHTML = '<p class="stf-small">Lecture seule : des nombres, jamais de noms ni d’argent. Mis à jour à ' + esc(when(j.at)) + ' (rafraîchi toutes les minutes).</p><div class="stf-stats">' + (cards || '<p class="stf-empty">Aucun chiffre.</p>') + '</div>' +
        '<div class="stf-actions"><button type="button" class="stf-btn" data-act="stats-go">Actualiser</button></div>';
    } catch (e) { b.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- journal (lecture seule) */
  var AU = { days: 30, action: '', by: '', q: '' }, auData = null;
  function drawAudit(noLoad) {
    var b = body();
    var opt = function (arr, cur) { return arr.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
    var acts = [['', 'Toutes les actions']].concat(((auData && auData.actions) || []).map(function (a) { return [a, ACT[a] || a]; }));
    var ppl = [['', 'Toutes les personnes']].concat(((auData && auData.people) || []).map(function (p) { return [p.id, p.name || (p.id.slice(0, 8) + '…')]; }));
    b.innerHTML = '<div class="stf-card"><label class="stf-lab" for="au-days">Période</label><select class="select-input" id="au-days">' + opt([[7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [365, '1 an']], AU.days) + '</select>' +
      '<label class="stf-lab" for="au-action" style="margin-top:10px">Action</label><select class="select-input" id="au-action">' + opt(acts, AU.action) + '</select>' +
      '<label class="stf-lab" for="au-by" style="margin-top:10px">Personne</label><select class="select-input" id="au-by">' + opt(ppl, AU.by) + '</select>' +
      '<label class="stf-lab" for="au-q" style="margin-top:10px">Mot cherché</label><input type="search" id="au-q" class="text-input" maxlength="60" autocomplete="off" value="' + esc(AU.q) + '" placeholder="Site, livre, mot de la note…">' +
      '<div class="stf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="audit-go">Afficher</button></div><p class="stf-msg" id="stf-msg"></p></div><div id="stf-list"><p class="stf-empty">Chargement…</p></div>';
    if (!noLoad) loadAudit();
  }
  async function loadAudit() {
    var l = el('stf-list'); if (!l) return;
    try {
      var j = await call('staff_audit', { days: AU.days, auditAction: AU.action, by: AU.by, q: AU.q });
      var first = !auData; auData = j;
      if (first) { drawAudit(true); l = el('stf-list'); }   // la première fois, on remplit les listes « action » et « personne »
      l.innerHTML = '<p class="stf-small">' + esc(j.found) + ' action' + (j.found > 1 ? 's' : '') + ' sur ' + esc(j.days) + ' jours' + (j.found > j.items.length ? ' (les ' + j.items.length + ' plus récentes)' : '') + '</p>' +
        (j.items.map(function (x) {
          return '<div class="stf-card"><div class="stf-top"><div><b>' + esc(ACT[x.action] || x.action) + '</b><small>' + esc(x.byName || (x.role === 'owner' ? 'Propriétaire' : x.by.slice(0, 8) + '…')) + ' · ' + esc(when(x.at)) + '</small></div></div>' +
            (x.target || x.note ? '<p class="stf-txt">' + esc(x.target) + (x.note ? ' · ' + esc(x.note) : '') + '</p>' : '') + '</div>';
        }).join('') || '<p class="stf-empty">Aucune action pour ces choix.</p>');
    } catch (e) { l.innerHTML = '<p class="stf-empty">Erreur : ' + esc(e.message) + '</p>'; }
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
    if (a === 'flag') {
      var on = t.getAttribute('data-on') === '1', fnote = '';
      if (on) { fnote = window.prompt('Pourquoi ? (facultatif) Un modérateur le verra.', ''); if (fnote === null) return; }
      return run(function () { return call('staff_report_flag', { kind: t.getAttribute('data-kind'), id: id, flag: on, note: fnote }); }, loadReports);
    }
    if (a === 'hide2') {
      var h2 = t.getAttribute('data-hidden') === '1', why = '';
      if (h2) { why = window.prompt('Raison (facultatif) : elle est gardée dans le journal.', ''); if (why === null) return; }
      else if (!window.confirm('Remettre ce site en ligne ?')) return;
      return run(function () { return call('staff_site_hide', { siteId: t.getAttribute('data-site'), hidden: h2, reason: why }); }, loadSites);
    }
    if (a === 'sites-go') { siteQ.q = (el('stf-q').value || '').trim(); return loadSites(); }
    if (a === 'sites-hidden') { siteQ.q = (el('stf-q').value || '').trim(); siteQ.only = siteQ.only === 'hidden' ? '' : 'hidden'; return drawSites(); }
    if (a === 'books-go') { bookQ = (el('stf-q').value || '').trim(); return loadBooks(); }
    if (a === 'book') return run(function () { return call('staff_book_seo', { id: id, hidden: t.getAttribute('data-hidden') === '1' }); }, loadBooks);
    if (a === 'stats-go') return loadStats();
    if (a === 'audit-go') { AU = { days: parseInt(el('au-days').value, 10) || 30, action: el('au-action').value, by: el('au-by').value, q: (el('au-q').value || '').trim() }; return loadAudit(); }
    if (a === 'find') return findUser();
    if (a === 'days') return loadFinance(parseInt(t.getAttribute('data-days'), 10) || 30);
  }
  window.CNStaff = { esc: esc };
})();
