/* =========================================================
   GESTION D'UN COMPTE (page Utilisateurs de l'admin)
   Chercher un compte (nom, e-mail, téléphone, identifiant) → fiche complète (solde, commandes, relevé, certificats)
   → actions sensibles : suspendre / rétablir, créditer / débiter un solde.
   Chaque action sensible demande une raison écrite + une confirmation, est faite par le serveur en une seule opération,
   et reste dans le journal (qui, quand, avant → après). Rien n'est jamais supprimé depuis cette page.
   ========================================================= */
(function () {
  'use strict';
  var S = { q: '', items: null, sel: null, d: null, journal: null, msg: '', busy: false };

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(n) { return (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function when(iso) { var d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function call(op, extra) { return window.adminManageCall(null, null, op, extra || {}); }
  var ACT = { user_suspend: 'Compte suspendu', user_unsuspend: 'Compte rétabli', user_balance_adjust: 'Solde ajusté' };

  var KEYS = { amount: 'montant', before: 'avant', after: 'après', reason: 'raison' };
  function detailsOf(txt) { try { var o = JSON.parse(txt); return Object.keys(o).filter(function (k) { return k !== 'flag'; }).map(function (k) { return (KEYS[k] || k) + ' : ' + o[k]; }).join(' · '); } catch (e) { return txt || ''; } }
  function logHtml(items) {
    if (!items || !items.length) return '<p class="muted small">Aucune action sensible enregistrée.</p>';
    return items.map(function (x) {
      return '<div class="admin-row" style="margin-bottom:6px"><div class="admin-row-title">' + esc(ACT[x.action] || x.action) + (x.target ? ' <span class="muted small">· ' + esc(String(x.target).slice(0, 10)) + '…</span>' : '') + '</div><div class="admin-row-meta">' + esc(when(x.at)) + ' · ' + esc(detailsOf(x.detail)) + '</div></div>';
    }).join('');
  }
  function resultsHtml() {
    if (S.items === null) return '';
    if (!S.items.length) return '<p class="muted small">Aucun compte trouvé. Essaie le début du nom, l’adresse e-mail complète ou le numéro avec son indicatif.</p>';
    return S.items.map(function (u) {
      return '<div class="admin-row" style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px"><div style="min-width:0"><div class="admin-row-title">' + esc(u.name || 'Sans nom') + (u.suspended ? ' <span class="adm-pill" style="color:#c0392b;border-color:#c0392b">Suspendu</span>' : '') + '</div><div class="admin-row-meta" style="word-break:break-all">' + esc(u.email || u.phone || u.uid) + ' · solde ' + nf(u.balance) + ' $</div></div><button type="button" class="btn btn-outline btn-sm" data-au-open="' + esc(u.uid) + '">Ouvrir</button></div>';
    }).join('');
  }
  function detailHtml() {
    var d = S.d; if (!d) return S.sel ? '<p class="admin-empty">Chargement de la fiche…</p>' : '';
    var p = d.profile, a = d.account;
    var kv = function (k, v) { return '<div style="flex:1 1 130px;min-width:120px;border:1px solid var(--ad-line);border-radius:10px;padding:8px;background:#fff"><div class="muted small">' + k + '</div><b style="color:var(--ad-night)">' + v + '</b></div>'; };
    var head = '<div class="order-box" style="margin-top:12px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div style="min-width:0"><div class="admin-row-title" style="font-size:1.05rem">' + esc(p.name || 'Sans nom') + (p.verified ? ' <span class="adm-pill ok">Vendeur vérifié</span>' : '') + (p.suspended || (a && a.disabled) ? ' <span class="adm-pill" style="color:#c0392b;border-color:#c0392b">Suspendu</span>' : '') + '</div><div class="muted small" style="word-break:break-all">' + esc([p.email, p.phone, p.country].filter(Boolean).join(' · ')) + '</div><div class="muted small" style="word-break:break-all">Identifiant : ' + esc(p.uid) + '</div></div><button type="button" class="btn btn-outline btn-sm" data-au-close="1">Fermer</button></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' + kv('Solde', nf(p.balance) + ' $') + kv('Commandes', d.orders.count + (d.orders.partial ? '+' : '')) + kv('Dépensé en commandes', nf(d.orders.spent) + ' $') + kv('Certificats', d.certificates) +
      kv('Créé le', esc(a && a.createdAt ? new Date(a.createdAt).toLocaleDateString('fr-FR') : (p.createdAt ? new Date(p.createdAt).toLocaleDateString('fr-FR') : '—'))) + kv('Dernière connexion', esc(a && a.lastSignIn ? new Date(a.lastSignIn).toLocaleDateString('fr-FR') : '—')) + '</div>' +
      (p.suspended ? '<p class="adm-fin-alert" style="margin-top:10px">Suspendu' + (p.suspendedAt ? ' le ' + esc(when(p.suspendedAt)) : '') + (p.suspendedReason ? ' — raison : ' + esc(p.suspendedReason) : '') + '</p>' : '') + '</div>';

    var susp = p.suspended || (a && a.disabled);
    var actions = '<div class="order-box" style="margin-top:12px"><b style="color:var(--ad-night)">Actions sensibles</b><p class="muted small" style="margin:4px 0 10px">Chaque action demande une raison, une confirmation, et reste dans le journal. Rien n’est supprimé.</p>' +
      '<label class="small" for="au-reason"><b>Raison (obligatoire)</b></label><input type="text" id="au-reason" class="text-input" maxlength="200" placeholder="Ex : paiement frauduleux signalé">' +
      '<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--ad-line)"><b class="small">Accès au compte</b><p class="muted small" style="margin:2px 0 8px">' + (susp ? 'Le compte est suspendu : il ne peut plus se connecter ni rien faire côté serveur.' : 'Suspendre coupe tout de suite l’accès (connexion et actions : commandes, paiements, retraits). Le solde reste intact.') + '</p>' +
      (susp ? '<button type="button" class="btn btn-primary btn-sm" data-au-susp="off">Rétablir le compte…</button>' : '<button type="button" class="btn btn-outline btn-sm" data-au-susp="on" style="color:#c0392b;border-color:#c0392b">Suspendre le compte…</button>') + '</div>' +
      '<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--ad-line)"><b class="small">Ajuster le solde</b><p class="muted small" style="margin:2px 0 8px">Crédit (+) ou débit (−), 500 $ au maximum par opération. Le solde ne peut pas devenir négatif. La personne est prévenue.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><input type="number" id="au-amount" class="text-input" style="flex:1 1 120px" step="0.01" min="-500" max="500" placeholder="Montant, ex : 5 ou -5"><button type="button" class="btn btn-outline btn-sm" data-au-adjust="1">Appliquer…</button></div></div></div>';

    var wal = d.wallet.length ? '<div class="adm-fin-scroll" style="max-height:300px;overflow:auto"><table class="adm-fin-table"><thead><tr><th>Date</th><th>Opération</th><th class="num">Montant</th><th class="num">Solde après</th></tr></thead><tbody>' + d.wallet.map(function (w) {
      return '<tr><td>' + esc(when(w.at)) + '</td><td>' + esc(w.label) + (w.description ? '<div class="muted small">' + esc(w.description) + '</div>' : '') + '</td><td class="num">' + (w.amount > 0 ? '+' : '') + nf(w.amount) + '</td><td class="num">' + nf(w.balanceAfter) + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (d.walletPartial ? '<p class="muted small">Lecture limitée aux 300 mouvements les plus récents.</p>' : '') : '<p class="muted small">Aucun mouvement d’argent.</p>';
    var ords = d.orders.last.length ? d.orders.last.map(function (o) { return '<div class="admin-row" style="margin-bottom:6px"><div class="admin-row-title">' + esc(o.platform || '') + ' · ' + esc(o.service || '') + (o.quantity ? ' × ' + o.quantity : '') + '</div><div class="admin-row-meta">' + esc(when(o.at)) + ' · ' + nf(o.price) + ' $ · ' + esc(o.status) + '</div></div>'; }).join('') : '<p class="muted small">Aucune commande.</p>';
    return head + actions +
      '<div class="order-box" style="margin-top:12px"><b style="color:var(--ad-night)">Derniers mouvements d’argent</b><div style="margin-top:8px">' + wal + '</div></div>' +
      '<div class="order-box" style="margin-top:12px"><b style="color:var(--ad-night)">Dernières commandes</b><div style="margin-top:8px">' + ords + '</div></div>' +
      '<div class="order-box" style="margin-top:12px"><b style="color:var(--ad-night)">Journal de ce compte</b><div style="margin-top:8px">' + logHtml(d.log) + '</div></div>';
  }
  function paint() {
    var box = document.getElementById('admin-users-tools'); if (!box) return;
    var focus = document.activeElement && document.activeElement.id;
    var val = (document.getElementById('au-q') || {}).value;
    box.innerHTML = '<div class="order-box"><h3 style="margin:0 0 4px">Gérer un compte</h3><p class="muted small" style="margin:0 0 8px">Cherche une personne par nom, e-mail, téléphone ou identifiant, puis ouvre sa fiche.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><input type="search" id="au-q" class="text-input" style="flex:1 1 200px" maxlength="80" placeholder="Nom, e-mail, téléphone, identifiant" autocomplete="off" value="' + esc(val !== undefined ? val : S.q) + '"><button type="button" class="btn btn-primary btn-sm" data-au-search="1">Chercher</button></div>' +
      (S.msg ? '<p class="adm-fin-ok" style="margin-top:8px">' + esc(S.msg) + '</p>' : '') + '<div style="margin-top:10px">' + resultsHtml() + '</div>' + detailHtml() +
      '<div style="margin-top:12px"><button type="button" class="btn btn-outline btn-sm" data-au-journal="1">' + (S.journal ? 'Masquer le journal' : 'Voir le journal des actions sensibles') + '</button></div>' + (S.journal ? '<div style="margin-top:8px">' + logHtml(S.journal) + '</div>' : '') + '</div>';
    if (focus === 'au-q') { var i = document.getElementById('au-q'); if (i) i.focus(); }
  }
  function search() {
    var q = ((document.getElementById('au-q') || {}).value || '').trim(); S.q = q; S.msg = '';
    if (q.length < 2) { S.msg = ''; window.alert('Écris au moins 2 caractères.'); return Promise.resolve(); }
    S.items = null; S.sel = null; S.d = null; paint();
    return call('ua_search', { q: q }).then(function (r) { S.items = r.items; }).catch(function (e) { S.items = []; window.alert('Erreur : ' + e.message); }).then(paint);
  }
  function open(uid, keepMsg) {
    S.sel = uid; S.d = null; if (!keepMsg) S.msg = ''; paint();
    return call('ua_detail', { uid: uid }).then(function (d) { if (S.sel === uid) { S.d = d; (S.items || []).forEach(function (u) { if (u.uid === uid) { u.balance = d.profile.balance; u.suspended = d.profile.suspended; } }); } }).catch(function (e) { S.sel = null; window.alert('Erreur : ' + e.message); }).then(paint);
  }
  function reasonOrStop() {
    var r = ((document.getElementById('au-reason') || {}).value || '').trim();
    if (r.length < 3) { window.alert('Écris en quelques mots la raison (3 lettres minimum) : elle est gardée dans le journal.'); return ''; }
    return r;
  }
  function act(op, extra, okMsg) {
    S.busy = true;
    return call(op, Object.assign({ uid: S.sel, confirm: true }, extra)).then(function (r) { S.msg = okMsg(r); S.journal = null; return open(S.sel, true); })
      .catch(function (e) { window.alert('Erreur : ' + e.message); }).then(function () { S.busy = false; });
  }
  function onClick(ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var box = document.getElementById('admin-users-tools'); if (!box || !box.contains(t)) return;
    var b;
    if (t.closest('[data-au-search]')) { search(); return; }
    if ((b = t.closest('[data-au-open]'))) { open(b.getAttribute('data-au-open')); return; }
    if (t.closest('[data-au-close]')) { S.sel = null; S.d = null; paint(); return; }
    if (t.closest('[data-au-journal]')) {
      if (S.journal) { S.journal = null; paint(); return; }
      call('ua_log', {}).then(function (r) { S.journal = r.items; }).catch(function (e) { window.alert('Erreur : ' + e.message); }).then(paint); return;
    }
    if ((b = t.closest('[data-au-susp]')) && !S.busy) {
      var on = b.getAttribute('data-au-susp') === 'on', reason = reasonOrStop(); if (!reason) return;
      var nm = S.d && S.d.profile.name || 'ce compte';
      if (!window.confirm((on ? 'Suspendre ' : 'Rétablir ') + nm + ' ?\n\nRaison : ' + reason + '\n\n' + (on ? 'La personne ne pourra plus se connecter ni rien faire sur l’application. Son solde reste intact.' : 'La personne retrouvera son accès.') + '\n\nL’action est inscrite dans le journal.')) return;
      act(on ? 'ua_suspend' : 'ua_unsuspend', { reason: reason }, function () { return on ? 'Compte suspendu.' : 'Compte rétabli.'; }); return;
    }
    if (t.closest('[data-au-adjust]') && !S.busy) {
      var amount = parseFloat(String((document.getElementById('au-amount') || {}).value || '').replace(',', '.')), rs = reasonOrStop(); if (!rs) return;
      if (!isFinite(amount) || amount === 0) { window.alert('Écris un montant, par exemple 5 pour créditer ou -5 pour débiter.'); return; }
      if (Math.abs(amount) > 500) { window.alert('Maximum 500 $ par opération.'); return; }
      var bal = S.d ? S.d.profile.balance : 0;
      if (!window.confirm((amount > 0 ? 'Créditer ' : 'Débiter ') + nf(Math.abs(amount)) + ' $ ?\n\nSolde : ' + nf(bal) + ' $ → ' + nf(bal + amount) + ' $\nRaison : ' + rs + '\n\nC’est de l’argent réel dans le portefeuille. La personne est prévenue et l’action est inscrite dans le journal.')) return;
      act('ua_adjust', { amount: amount, reason: rs }, function (r) { return 'Solde ajusté : ' + nf(r.before) + ' $ → ' + nf(r.after) + ' $.'; });
    }
  }
  function onKey(ev) { if (ev.key === 'Enter' && ev.target && ev.target.id === 'au-q') { ev.preventDefault(); search(); } }
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  window.loadUsersTools = function () { paint(); };
})();
