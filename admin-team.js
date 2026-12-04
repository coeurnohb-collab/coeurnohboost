/* admin-team.js — onglet « Équipe & rôles » de l'administration (réservé au propriétaire).
   Le propriétaire ajoute une personne par son e-mail (elle doit déjà avoir un compte), choisit son rôle, le change ou la retire.
   Tout est vérifié par le serveur (api/render-site, actions staff_*) : cette page ne fait qu'afficher et envoyer les demandes.
   Fichier indépendant : s'il manque, le reste de l'administration fonctionne comme avant. */
(function () {
  'use strict';
  if (window.__cnAdminTeam) return; window.__cnAdminTeam = true;

  var ROLE_HELP = {
    moderator: 'Voit les signalements (publications et sites), les traite, et peut mettre un site hors ligne ou le remettre en ligne.',
    support: 'Lit et répond aux messages « Aide pour mon site », retrouve un compte par e-mail. Ne voit jamais d’argent.',
    accountant: 'Lecture seule des chiffres : recharges, retraits, commandes. Ne voit ni téléphone, ni compte de paiement.'
  };
  var ACTIONS = {
    staff_invite: 'Ajout', staff_role_change: 'Changement de rôle', staff_remove: 'Retrait', report_resolved: 'Signalement traité', report_dismissed: 'Signalement rejeté',
    report_done: 'Signalement traité', site_hide: 'Site mis hors ligne', site_show: 'Site remis en ligne', user_find: 'Recherche de compte', finance_view: 'Chiffres consultés'
  };
  var data = null, busy = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  async function call(action, body) {
    var tok = await auth.currentUser.getIdToken();
    var r = await fetch('/api/render-site', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action: action }, body || {})) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || j.success === false) throw new Error(j.error || 'Erreur');
    return j;
  }
  function when(iso) { try { return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function box() { return document.getElementById('admin-team-box'); }
  function roleSelect(id, cur) {
    return '<select class="select-input" id="' + id + '" style="width:100%">' + data.roles.map(function (r) {
      return '<option value="' + esc(r.id) + '"' + (r.id === cur ? ' selected' : '') + '>' + esc(r.label) + '</option>';
    }).join('') + '</select>';
  }
  function msg(text, bad) { var m = document.getElementById('team-msg'); if (m) { m.style.color = bad ? '#b42318' : '#28374f'; m.textContent = text || ''; } }

  function draw() {
    var el = box(); if (!el || !data) return;
    var help = data.roles.map(function (r) { return '<div class="admin-row-meta"><b>' + esc(r.label) + '</b> : ' + esc(ROLE_HELP[r.id] || '') + '</div>'; }).join('');
    var team = data.team.length ? data.team.map(function (m) {
      return '<div class="admin-row"><div class="admin-row-top"><div><div class="admin-row-title">' + esc(m.name || m.email || m.uid) + '</div>' +
        '<div class="admin-row-meta">' + esc(m.email) + (m.addedAt ? ' · ajouté ' + esc(when(m.addedAt)) : '') + '</div></div><span class="admin-badge paid">' + esc(m.label) + '</span></div>' +
        '<div class="admin-row-actions" style="gap:8px;align-items:center">' +
        '<div style="flex:1;min-width:150px">' + roleSelect('team-role-' + esc(m.uid), m.role) + '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="set" data-uid="' + esc(m.uid) + '">Changer le rôle</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="del" data-uid="' + esc(m.uid) + '">Retirer</button></div></div>';
    }).join('') : '<p class="admin-empty">Personne dans l’équipe pour l’instant.</p>';
    var log = data.log.length ? data.log.map(function (x) {
      return '<div class="admin-row"><div class="admin-row-top"><div><div class="admin-row-title">' + esc(ACTIONS[x.action] || x.action) + '</div>' +
        '<div class="admin-row-meta">' + esc(x.role === 'owner' ? 'Propriétaire' : x.role) + ' · ' + esc(x.by.slice(0, 8)) + '… · ' + esc(when(x.at)) + '</div>' +
        (x.target || x.note ? '<div class="admin-row-meta">' + esc(x.target) + (x.note ? ' · ' + esc(x.note) : '') + '</div>' : '') + '</div></div></div>';
    }).join('') : '<p class="admin-empty">Aucune action pour l’instant.</p>';
    el.innerHTML =
      '<div class="order-box" style="margin-bottom:16px"><h3 style="margin:0 0 6px;font-size:1rem">Ajouter une personne</h3>' +
      '<p class="muted small" style="margin:0 0 10px">La personne doit déjà avoir un compte dans l’application. Écris l’e-mail de son compte.</p>' +
      '<div class="field"><label for="team-email">E-mail du compte</label><input type="email" id="team-email" class="text-input" autocapitalize="none" autocomplete="off" placeholder="nom@exemple.com"></div>' +
      '<div class="field"><label for="team-role-new">Rôle</label>' + roleSelect('team-role-new', 'moderator') + '</div>' +
      '<button type="button" class="btn btn-primary" id="team-add" style="width:100%;justify-content:center">Ajouter à l’équipe</button>' +
      '<p class="muted small" id="team-msg" style="margin:8px 0 0;min-height:1.2em"></p></div>' +
      '<div class="order-box" style="margin-bottom:16px"><h3 style="margin:0 0 6px;font-size:1rem">Ce que peut faire chaque rôle</h3>' + help +
      '<div class="admin-row-meta"><b>Propriétaire</b> : toi seul. Tu gères l’équipe et tu gardes tous les accès.</div></div>' +
      '<h3 style="margin:0 0 8px;font-size:1rem">L’équipe</h3>' + team +
      '<h3 style="margin:18px 0 8px;font-size:1rem">Journal des actions</h3>' + log;
  }

  async function reload() {
    var el = box(); if (!el) return;
    if (!data) el.innerHTML = '<p class="admin-empty">Chargement…</p>';
    try { data = await call('staff_list'); draw(); }
    catch (e) { el.innerHTML = '<p class="admin-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }
  async function act(action, body, ok) {
    if (busy) return; busy = true; msg('Un instant…');
    try { await call(action, body); data = null; await reload(); msg(ok); }
    catch (e) { msg(e.message, true); }
    busy = false;
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.id === 'team-add') {
      var email = (document.getElementById('team-email').value || '').trim();
      if (!email) { msg('Écris l’e-mail du compte.', true); return; }
      act('staff_invite', { email: email, role: document.getElementById('team-role-new').value }, 'Personne ajoutée à l’équipe.');
      return;
    }
    var uid = b.getAttribute('data-uid'), what = b.getAttribute('data-act');
    if (what === 'set' && uid) act('staff_set_role', { uid: uid, role: document.getElementById('team-role-' + uid).value }, 'Rôle modifié.');
    if (what === 'del' && uid && window.confirm('Retirer cette personne de l’équipe ?')) act('staff_remove', { uid: uid }, 'Personne retirée.');
  }
  var inited = false;
  window.loadTeamAdmin = function () {
    var el = box(); if (!el) return Promise.resolve();
    if (!inited) { el.addEventListener('click', onClick); inited = true; }
    return reload();
  };
})();
