/* admin-team.js — onglet « Équipe & rôles » de l'administration (réservé au propriétaire).
   Le propriétaire ajoute une personne par son e-mail (elle doit déjà avoir un compte), choisit son rôle parmi 12, fixe une durée,
   peut donner des droits en plus à cette personne, la suspendre, la réactiver ou la retirer, et lit le journal de toutes les actions.
   Tout est vérifié par le serveur (api/render-site, actions staff_*) : cette page ne fait qu'afficher et envoyer les demandes.
   Fichier indépendant : s'il manque, le reste de l'administration fonctionne comme avant. */
(function () {
  'use strict';
  if (window.__cnAdminTeam) return; window.__cnAdminTeam = true;

  var ACTIONS = {
    staff_invite: 'Personne ajoutée', staff_role_change: 'Rôle modifié', staff_update: 'Droits, durée ou note modifiés', staff_suspend: 'Accès suspendu', staff_reactivate: 'Accès réactivé', staff_remove: 'Personne retirée',
    report_resolved: 'Signalement traité', report_dismissed: 'Signalement rejeté', report_done: 'Signalement traité', report_flag: 'Signalement marqué « à vérifier »', report_unflag: 'Marque « à vérifier » retirée',
    site_hide: 'Site mis hors ligne', site_show: 'Site remis en ligne', book_seo_hide: 'Livre caché des moteurs de recherche', book_seo_show: 'Livre montré aux moteurs de recherche',
    help_reply: 'Réponse à un message d’aide', user_find: 'Recherche de compte', finance_view: 'Chiffres d’argent consultés'
  };
  var DURATIONS = [{ d: 0, t: 'Sans fin' }, { d: 7, t: '7 jours' }, { d: 30, t: '30 jours' }, { d: 90, t: '90 jours' }, { d: 365, t: '1 an' }];
  var data = null, busy = false, openEdit = '', jr = { days: 30, action: '', by: '', q: '' }, journal = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  async function call(action, body) {
    var tok = await auth.currentUser.getIdToken();
    var r = await fetch('/api/render-site', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action: action }, body || {})) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || j.success === false) throw new Error(j.error || 'Erreur');
    return j;
  }
  function when(iso) { try { return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function day(iso) { try { return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function box() { return document.getElementById('admin-team-box'); }
  function roleById(id) { for (var i = 0; i < data.roles.length; i++) if (data.roles[i].id === id) return data.roles[i]; return null; }
  function permById(id) { for (var i = 0; i < data.perms.length; i++) if (data.perms[i].id === id) return data.perms[i]; return null; }
  function roleLabel(id) { if (id === 'owner') return 'Propriétaire'; var r = data && roleById(id); return r ? r.label : String(id || ''); }
  function msg(text, bad) { var m = document.getElementById('team-msg'); if (m) { m.style.color = bad ? '#b42318' : '#28374f'; m.textContent = text || ''; } }
  function $(id) { return document.getElementById(id); }

  function roleSelect(id, cur) {
    return '<select class="select-input" id="' + id + '" data-role-sel="' + id + '" style="width:100%">' + data.roles.map(function (r) {
      return '<option value="' + esc(r.id) + '"' + (r.id === cur ? ' selected' : '') + '>' + esc(r.label) + '</option>';
    }).join('') + '</select>';
  }
  function daysSelect(id, keep) {
    return '<select class="select-input" id="' + id + '" style="width:100%">' + (keep ? '<option value="keep" selected>Garder la durée actuelle</option>' : '') +
      DURATIONS.map(function (x) { return '<option value="' + x.d + '"' + (!keep && x.d === 0 ? ' selected' : '') + '>' + esc(x.t) + '</option>'; }).join('') + '</select>';
  }
  function chips(perms) {
    return '<div class="tm-chips">' + perms.map(function (p) { var d = permById(p); return d ? '<span class="tm-chip' + (d.sensitive ? ' warn' : '') + '">' + esc(d.label) + '</span>' : ''; }).join('') + '</div>';
  }
  // Cases « droits en plus » : les droits déjà donnés par le rôle sont cochés et grisés.
  function permBoxes(prefix, rolePerms, extra) {
    var groups = {}, order = [];
    data.perms.forEach(function (p) { if (!groups[p.group]) { groups[p.group] = []; order.push(p.group); } groups[p.group].push(p); });
    return '<div class="tm-perms" id="' + prefix + '-perms">' + order.map(function (g) {
      return '<div class="tm-pg"><b>' + esc(g) + '</b>' + groups[g].map(function (p) {
        var fromRole = rolePerms.indexOf(p.id) >= 0, on = fromRole || extra.indexOf(p.id) >= 0;
        return '<label class="tm-pk' + (fromRole ? ' fixed' : '') + '"><input type="checkbox" value="' + esc(p.id) + '"' + (on ? ' checked' : '') + (fromRole ? ' disabled' : '') + '> <span>' + esc(p.label) +
          (p.sensitive ? ' <em>sensible</em>' : '') + (fromRole ? ' <i>(donné par le rôle)</i>' : '') + '</span></label>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function pickedExtra(prefix) {
    var out = [], c = document.querySelectorAll('#' + prefix + '-perms input[type=checkbox]:not(:disabled)');
    Array.prototype.forEach.call(c, function (x) { if (x.checked) out.push(x.value); });
    return out;
  }
  function rePerms(prefix, roleId) {
    var el = $(prefix + '-perms'); if (!el) return;
    var keep = pickedExtra(prefix), r = roleById(roleId);
    el.outerHTML = permBoxes(prefix, r ? r.perms : [], keep);
    var h = $(prefix + '-help'); if (h && r) h.innerHTML = '<span class="muted small">' + esc(r.desc) + '</span>' + chips(r.perms);
  }

  function memberCard(m) {
    var status = !m.active ? '<span class="admin-badge">Suspendu</span>' : m.expired ? '<span class="admin-badge">Accès expiré</span>' :
      m.expiresAt ? '<span class="admin-badge processing">Jusqu’au ' + esc(day(m.expiresAt)) + '</span>' : '';
    var extra = m.extra && m.extra.length ? '<span class="admin-badge processing">+' + m.extra.length + ' droit' + (m.extra.length > 1 ? 's' : '') + ' en plus</span>' : '';
    var r = roleById(m.role), isOpen = openEdit === m.uid, p = 'ed-' + m.uid;
    var edit = !isOpen ? '' :
      '<div class="tm-edit"><div class="field"><label for="' + p + '-role">Rôle</label>' + roleSelect(p + '-role', m.role) + '</div>' +
      '<div id="' + p + '-help" class="tm-help"><span class="muted small">' + esc(r ? r.desc : '') + '</span>' + chips(r ? r.perms : []) + '</div>' +
      '<div class="field"><label for="' + p + '-days">Durée de l’accès (à partir d’aujourd’hui)</label>' + daysSelect(p + '-days', true) + '</div>' +
      '<div class="field"><label for="' + p + '-note">Note privée (toi seul la vois)</label><input type="text" id="' + p + '-note" class="text-input" maxlength="140" value="' + esc(m.note) + '" placeholder="Ex. : remplace Marie pendant ses congés"></div>' +
      '<div class="field"><label>Droits en plus pour cette personne</label>' + permBoxes(p, r ? r.perms : [], m.extra || []) + '</div>' +
      '<div class="admin-row-actions" style="gap:8px"><button type="button" class="btn btn-primary btn-sm" data-act="save" data-uid="' + esc(m.uid) + '">Enregistrer</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="edit" data-uid="">Fermer</button></div></div>';
    return '<div class="admin-row"><div class="admin-row-top"><div><div class="admin-row-title">' + esc(m.name || m.email || m.uid) + '</div>' +
      '<div class="admin-row-meta">' + esc(m.email) + (m.addedAt ? ' · ajouté ' + esc(when(m.addedAt)) : '') + '</div>' +
      (m.note ? '<div class="admin-row-meta">Note : ' + esc(m.note) + '</div>' : '') + '</div><span class="admin-badge paid">' + esc(m.label) + '</span></div>' +
      '<div class="tm-badges">' + status + extra + '</div>' +
      '<div class="admin-row-actions" style="gap:8px;align-items:center">' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="edit" data-uid="' + esc(isOpen ? '' : m.uid) + '">' + (isOpen ? 'Fermer' : 'Modifier') + '</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="active" data-uid="' + esc(m.uid) + '" data-on="' + (m.active ? '0' : '1') + '">' + (m.active ? 'Suspendre' : 'Réactiver') + '</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="del" data-uid="' + esc(m.uid) + '">Retirer</button></div>' + edit + '</div>';
  }

  function journalHtml() {
    if (!journal) return '<p class="admin-empty">Chargement…</p>';
    var sel = function (id, label, opts, cur) {
      return '<div class="tm-f"><label for="' + id + '">' + esc(label) + '</label><select class="select-input" id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
    };
    var acts = [['', 'Toutes les actions']].concat((journal.actions || []).map(function (a) { return [a, ACTIONS[a] || a]; }));
    var ppl = [['', 'Toutes les personnes']].concat((journal.people || []).map(function (p) { return [p.id, p.name || (p.id.slice(0, 8) + '…')]; }));
    var items = journal.items.length ? journal.items.map(function (x) {
      var who = x.byName || (x.role === 'owner' ? 'Propriétaire' : x.by.slice(0, 8) + '…');
      return '<div class="admin-row"><div class="admin-row-top"><div><div class="admin-row-title">' + esc(ACTIONS[x.action] || x.action) + '</div>' +
        '<div class="admin-row-meta">' + esc(who) + (roleLabel(x.role) !== who ? ' · ' + esc(roleLabel(x.role)) : '') + ' · ' + esc(when(x.at)) + '</div>' +
        (x.target || x.note ? '<div class="admin-row-meta">' + esc(x.target) + (x.note ? ' · ' + esc(x.note) : '') + '</div>' : '') + '</div></div></div>';
    }).join('') : '<p class="admin-empty">Aucune action pour ces choix.</p>';
    return '<div class="tm-filters">' +
      sel('jr-days', 'Période', [[7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [365, '1 an']], jr.days) + sel('jr-action', 'Action', acts, jr.action) + sel('jr-by', 'Personne', ppl, jr.by) +
      '<div class="tm-f"><label for="jr-q">Mot cherché</label><input type="text" id="jr-q" class="text-input" maxlength="60" value="' + esc(jr.q) + '" placeholder="Site, livre, mot de la note…"></div></div>' +
      '<div class="admin-row-actions" style="margin:6px 0 10px"><button type="button" class="btn btn-outline btn-sm" data-act="jr">Afficher</button></div>' +
      '<p class="muted small" style="margin:0 0 8px">' + esc(journal.found) + ' action' + (journal.found > 1 ? 's' : '') + ' sur ' + esc(journal.days) + ' jours' + (journal.found > journal.items.length ? ' (les ' + journal.items.length + ' plus récentes sont affichées)' : '') + '.</p>' + items;
  }

  function draw() {
    var el = box(); if (!el || !data) return;
    var first = data.roles[0];
    var roles = data.roles.map(function (r) {
      return '<details class="tm-role"><summary><b>' + esc(r.label) + '</b><span>' + esc(r.desc) + '</span></summary>' + chips(r.perms) + '</details>';
    }).join('');
    var team = data.team.length ? data.team.map(memberCard).join('') : '<p class="admin-empty">Personne dans l’équipe pour l’instant.</p>';
    el.innerHTML =
      '<div class="order-box" style="margin-bottom:16px"><h3 style="margin:0 0 6px;font-size:1rem">Ajouter une personne</h3>' +
      '<p class="muted small" style="margin:0 0 10px">La personne doit déjà avoir un compte dans l’application. Écris l’e-mail de son compte.</p>' +
      '<div class="field"><label for="team-email">E-mail du compte</label><input type="email" id="team-email" class="text-input" autocapitalize="none" autocomplete="off" placeholder="nom@exemple.com"></div>' +
      '<div class="field"><label for="new-role">Rôle</label>' + roleSelect('new-role', 'moderator') + '</div>' +
      '<div id="new-help" class="tm-help"><span class="muted small">' + esc((roleById('moderator') || first).desc) + '</span>' + chips((roleById('moderator') || first).perms) + '</div>' +
      '<div class="field"><label for="new-days">Durée de l’accès</label>' + daysSelect('new-days', false) + '</div>' +
      '<div class="field"><label for="new-note">Note privée (facultatif)</label><input type="text" id="new-note" class="text-input" maxlength="140" placeholder="Ex. : responsable de Kinshasa"></div>' +
      '<details class="tm-more"><summary>Donner des droits en plus (facultatif)</summary>' + permBoxes('new', (roleById('moderator') || first).perms, []) + '</details>' +
      '<button type="button" class="btn btn-primary" id="team-add" style="width:100%;justify-content:center;margin-top:12px">Ajouter à l’équipe</button>' +
      '<p class="muted small" id="team-msg" style="margin:8px 0 0;min-height:1.2em"></p></div>' +
      '<h3 style="margin:0 0 8px;font-size:1rem">L’équipe (' + data.team.length + ')</h3>' + team +
      '<div class="order-box" style="margin:18px 0 16px"><h3 style="margin:0 0 6px;font-size:1rem">Les 12 rôles et ce qu’ils peuvent faire</h3>' +
      '<p class="muted small" style="margin:0 0 8px">Touche un rôle pour voir ses droits. Seul le propriétaire gère l’équipe : aucun rôle ne peut le faire.</p>' + roles +
      '<div class="admin-row-meta" style="margin-top:8px"><b>Propriétaire</b> : toi seul. Tu gères l’équipe et tu gardes tous les accès.</div></div>' +
      '<h3 style="margin:18px 0 8px;font-size:1rem">Journal des actions</h3><div id="team-journal">' + journalHtml() + '</div>';
  }

  async function loadJournal() {
    var j = $('team-journal');
    try {
      journal = await call('staff_audit', { days: jr.days, auditAction: jr.action, by: jr.by, q: jr.q });
      if (j) j.innerHTML = journalHtml();
    } catch (e) { if (j) j.innerHTML = '<p class="admin-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }
  async function reload() {
    var el = box(); if (!el) return;
    if (!data) el.innerHTML = '<p class="admin-empty">Chargement…</p>';
    try { data = await call('staff_list'); draw(); loadJournal(); }
    catch (e) { el.innerHTML = '<p class="admin-empty">Erreur : ' + esc(e.message) + '</p>'; }
  }
  async function act(action, body, ok) {
    if (busy) return; busy = true; msg('Un instant…');
    try { await call(action, body); data = null; await reload(); msg(ok); }
    catch (e) { msg(e.message, true); }
    busy = false;
  }
  function onChange(e) {
    var t = e.target; if (!t || !t.getAttribute) return;
    var sel = t.getAttribute('data-role-sel');
    if (sel) rePerms(sel === 'new-role' ? 'new' : sel.replace(/-role$/, ''), t.value);
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.id === 'team-add') {
      var email = ($('team-email').value || '').trim();
      if (!email) { msg('Écris l’e-mail du compte.', true); return; }
      act('staff_invite', { email: email, role: $('new-role').value, days: parseInt($('new-days').value, 10) || 0, note: ($('new-note').value || '').trim(), extra: pickedExtra('new') }, 'Personne ajoutée à l’équipe.');
      return;
    }
    var uid = b.getAttribute('data-uid'), what = b.getAttribute('data-act');
    if (what === 'jr') { jr = { days: parseInt($('jr-days').value, 10) || 30, action: $('jr-action').value, by: $('jr-by').value, q: ($('jr-q').value || '').trim() }; return loadJournal(); }
    if (what === 'edit') { openEdit = uid || ''; draw(); return; }
    if (what === 'save' && uid) {
      var p = 'ed-' + uid, body = { uid: uid, role: $(p + '-role').value, note: ($(p + '-note').value || '').trim(), extra: pickedExtra(p) };
      var dv = $(p + '-days').value; if (dv !== 'keep') body.days = parseInt(dv, 10) || 0;
      openEdit = ''; act('staff_set_role', body, 'Modifications enregistrées.'); return;
    }
    if (what === 'active' && uid) {
      var on = b.getAttribute('data-on') === '1';
      if (!on && !window.confirm('Suspendre cette personne ? Son accès est coupé tout de suite ; tu pourras le réactiver.')) return;
      act('staff_set_active', { uid: uid, active: on }, on ? 'Accès réactivé.' : 'Accès suspendu.'); return;
    }
    if (what === 'del' && uid && window.confirm('Retirer cette personne de l’équipe ?')) act('staff_remove', { uid: uid }, 'Personne retirée.');
  }
  var inited = false;
  window.loadTeamAdmin = function () {
    var el = box(); if (!el) return Promise.resolve();
    if (!inited) { el.addEventListener('click', onClick); el.addEventListener('change', onChange); inited = true; }
    return reload();
  };
})();
