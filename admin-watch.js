/* =========================================================
   SURVEILLANCE MORETHANPANEL (EN DIRECT) — page Automatisation
   - Dit précisément quels services / qualités (Standard, Premium, VIP) n'ont pas d'ID fournisseur.
   - Compare en direct la liste de MoreThanPanel avec la dernière vérification : prix, service supprimé, nom, quantités, recharge.
   - Pour chaque changement : quels services, quelles qualités et quels packs sont touchés, et la marge qui reste.
   - Aide au choix d'un ID : recherche dans la liste du fournisseur, marge par qualité, application en un geste (le serveur vérifie).
   - Pastille dans le menu + bandeau en haut de l'admin quand quelque chose demande ton attention.
   Toutes les données viennent du serveur (api/_lib/provider-watch.js) ; cette page ne fait qu'afficher et demander.
   Les commandes, les soldes et les prix de vente ne sont jamais modifiés ici.
   ========================================================= */
(function () {
  'use strict';
  var STALE_MS = 10 * 60 * 1000, EVERY_MS = 5 * 60 * 1000, BG_STALE_MS = 60 * 60 * 1000;
  var Q = ['standard', 'premium', 'vip'], QN = { standard: 'Standard', premium: 'Premium', vip: 'VIP' };
  var SEVN = { critical: 'Grave', warn: 'À voir', info: 'Info' };
  var KIND_ERR = { service: 'Service introuvable chez le fournisseur', balance: 'Solde du fournisseur insuffisant', quantity: 'Quantité refusée', link: 'Lien refusé', other: 'Autre refus' };
  var S = { data: null, busy: false, checking: false, msg: '', err: '', pick: null, openOld: false, openWarn: false, timer: null };

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(n, d) { return (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function call(op, extra) { return window.adminManageCall(null, null, op, extra || {}); }
  function ago(iso) {
    var t = Date.parse(iso); if (!t) return 'jamais';
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min';
    var h = Math.round(m / 60); if (h < 48) return 'il y a ' + h + ' h';
    return 'il y a ' + Math.round(h / 24) + ' jours';
  }
  function when(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function pill(sev) { return '<span class="pw-pill ' + esc(sev) + '">' + esc(SEVN[sev] || sev) + '</span>'; }
  function mg(v) { return v === null || v === undefined ? '—' : '<b' + (v <= 0 ? ' class="pw-neg"' : '') + '>' + nf(v, 1) + ' %</b>'; }

  /* ---------- pastille du menu + bandeau (visibles sur toutes les pages de l'admin) ---------- */
  function setBadge(b) {
    var n = (b.unread || 0) + (b.unreadOrders || 0) + (b.critical || 0);
    var btn = document.querySelector('#admin-tabs button[data-tab="automation"]');
    if (btn) {
      var dot = btn.querySelector('.pw-dot');
      if (n > 0) { if (!dot) { dot = document.createElement('span'); dot.className = 'pw-dot'; dot.setAttribute('aria-label', 'À voir'); btn.appendChild(dot); } dot.textContent = n > 99 ? '99+' : String(n); }
      else if (dot) dot.remove();
    }
    var bar = document.getElementById('admin-watch-banner');
    var wrap = document.querySelector('.admin-wrap'), top = document.querySelector('.adm-topbar');
    if (n > 0 && wrap && top) {
      if (!bar) { bar = document.createElement('div'); bar.id = 'admin-watch-banner'; bar.className = 'pw-banner'; bar.setAttribute('role', 'status'); top.insertAdjacentElement('afterend', bar); }
      var parts = [];
      if (b.unread) parts.push(b.unread + ' changement' + (b.unread > 1 ? 's' : '') + ' chez MoreThanPanel');
      if (b.unreadOrders) parts.push(b.unreadOrders + ' commande' + (b.unreadOrders > 1 ? 's' : '') + ' refusée' + (b.unreadOrders > 1 ? 's' : '') + ' par le fournisseur');
      if (b.critical) parts.push(b.critical + ' problème' + (b.critical > 1 ? 's' : '') + ' grave' + (b.critical > 1 ? 's' : ''));
      bar.innerHTML = '<span><b>Fournisseur :</b> ' + esc(parts.join(' · ')) + '.</span><button type="button" class="btn btn-outline btn-sm" data-pw-open="1">Voir</button>';
    } else if (bar) bar.remove();
  }
  function badgeFrom(d) {
    return { unread: d.state ? d.state.unread : 0, unreadOrders: d.state ? d.state.unreadOrders : 0, critical: d.problemCounts ? d.problemCounts.critical : 0 };
  }
  // Appelé une fois à l'ouverture de l'admin : lit la pastille ; si la dernière vérification a plus d'une heure, en lance une en arrière-plan.
  window.initWatchBadge = function () {
    call('pw_badge', {}).then(function (b) {
      setBadge(b);
      if (!b.lastCheckAt || Date.now() - Date.parse(b.lastCheckAt) > BG_STALE_MS) {
        return call('pw_check', {}).then(function (d) { S.data = d; setBadge(badgeFrom(d)); });
      }
    }).catch(function () { /* la pastille est facultative : aucune erreur affichée */ });
  };

  /* ---------- affichage ---------- */
  function headHtml(d) {
    var s = d.state, line;
    if (S.checking) line = 'Vérification en cours chez MoreThanPanel…';
    else if (d.firstCheck && !s.lastCheckAt) line = 'Pas encore de vérification. Appuie sur « Vérifier maintenant ».';
    else line = 'Dernière vérification : ' + esc(ago(s.lastCheckAt)) + (s.total ? ' · ' + nf(s.total, 0) + ' services chez le fournisseur' : '') + (s.by === 'cron' ? ' · faite par la tâche automatique' : '');
    var err = s.lastError ? '<p class="adm-fin-alert" style="border-color:#c0392b">La dernière vérification a échoué : ' + esc(s.lastError) + '. Les ID ne sont pas surveillés tant que ce n’est pas réglé (clé <code>MTP_API_KEY</code> sur Vercel, ou le fournisseur est en panne).</p>' : '';
    return '<div class="pw-head"><div><h3 style="margin:0">Surveillance de MoreThanPanel (en direct)</h3><p class="muted small" style="margin:4px 0 0">' + line + '</p></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-pw-check="1"' + (S.checking ? ' disabled' : '') + '>' + (S.checking ? 'Vérification…' : 'Vérifier maintenant') + '</button></div>' + err +
      (S.msg ? '<p class="adm-fin-ok">' + esc(S.msg) + '</p>' : '');
  }
  function kpisHtml(d) {
    var c = d.problemCounts || {};
    function k(n, label, bad) { return '<div class="pw-kpi' + (bad && n ? ' bad' : '') + '"><b>' + nf(n, 0) + '</b><span>' + esc(label) + '</span></div>'; }
    return '<div class="pw-kpis">' + k(d.missingCount, 'sans ID fournisseur', true) + k(d.state.unread, 'changements à voir', true) + k(c.critical || 0, 'problèmes graves', true) + k(c.warn || 0, 'à surveiller', false) + '</div>';
  }
  function problemCard(p) {
    var f = p.fix && p.fix[0];
    return '<div class="pw-card ' + esc(p.severity) + '">' + pill(p.severity) + ' <span class="small">' + esc(p.text) + '</span>' +
      (f ? '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-outline btn-sm" data-pw-fix="' + esc(f.platform + '|' + f.type + '|' + f.quality) + '" data-pw-label="' + esc(String(f.label || '').split(' › ').slice(0, 2).join(' › ')) + '">Choisir un autre ID</button><button type="button" class="btn btn-outline btn-sm" data-pw-manage="' + esc(f.platform + '|' + f.type) + '">Gérer ce service</button></div>' : '') + '</div>';
  }
  // Les problèmes graves (service introuvable, vente à perte) passent en premier ; le reste se déplie à la demande pour ne pas noyer l'écran.
  function graveHtml(d) {
    if (d.firstCheck) return '';
    var list = (d.problems || []).filter(function (p) { return p.severity === 'critical'; });
    if (!list.length) return '';
    return '<div class="pw-sec"><h4>Problèmes graves (' + list.length + ')</h4>' + list.slice(0, 30).map(problemCard).join('') + (list.length > 30 ? '<p class="muted small">… et ' + (list.length - 30) + ' autre(s).</p>' : '') + '</div>';
  }
  function watchHtml(d) {
    if (d.firstCheck) return '';
    var list = (d.problems || []).filter(function (p) { return p.severity === 'warn'; });
    var crit = (d.problems || []).some(function (p) { return p.severity === 'critical'; });
    if (!list.length) return crit ? '' : '<div class="pw-sec"><h4>Problèmes en ce moment</h4><p class="adm-fin-ok">Aucun problème : tous les ID utilisés existent chez le fournisseur et chaque service est vendu avec une marge correcte.</p></div>';
    return '<div class="pw-sec"><div class="pw-head"><h4 style="margin:0">À surveiller (' + list.length + ')</h4><button type="button" class="btn btn-outline btn-sm" data-pw-warn="1">' + (S.openWarn ? 'Masquer' : 'Afficher') + '</button></div>' +
      '<p class="muted small" style="margin:4px 0 0">Marges fines, quantités que le fournisseur n’accepte pas, nom de service modifié.</p>' + (S.openWarn ? '<div style="margin-top:8px">' + list.slice(0, 60).map(problemCard).join('') + (list.length > 60 ? '<p class="muted small">… et ' + (list.length - 60) + ' autre(s).</p>' : '') + '</div>' : '') + '</div>';
  }
  function missingHtml(d) {
    var rows = {};
    d.missing.forEach(function (m) { var k = m.platform + '|' + m.type; (rows[k] = rows[k] || { platform: m.platform, platformName: m.platformName, type: m.type, label: m.label, qs: [] }).qs.push(m.quality); });
    var keys = Object.keys(rows);
    if (!keys.length) return '<div class="pw-sec"><h4>Services sans ID fournisseur</h4><p class="adm-fin-ok">Aucun : chaque service et chaque qualité a un ID.</p></div>';
    var byPlat = {}; keys.forEach(function (k) { var r = rows[k]; (byPlat[r.platformName] = byPlat[r.platformName] || []).push(r); });
    return '<div class="pw-sec"><h4>Services sans ID fournisseur (' + d.missingCount + ')</h4>' +
      '<p class="muted small" style="margin:0 0 8px">Sans ID, la commande est refusée avant tout paiement : le client voit « service indisponible » et rien n’est débité. Choisis un ID ci-dessous : le serveur vérifie qu’il existe chez MoreThanPanel avant de l’enregistrer.</p>' +
      Object.keys(byPlat).map(function (name) {
        return '<div class="pw-card"><b>' + esc(name) + '</b>' + byPlat[name].map(function (r) {
          return '<div class="pw-row"><div><span>' + esc(r.label) + '</span> ' + r.qs.map(function (q) { return '<span class="pw-pill warn">' + esc(QN[q]) + '</span>'; }).join(' ') + '</div>' +
            '<span style="display:inline-flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-outline btn-sm" data-pw-fix="' + esc(r.platform + '|' + r.type + '|' + r.qs[0]) + '" data-pw-label="' + esc(r.platformName + ' › ' + r.label) + '">Trouver un ID</button><button type="button" class="btn btn-outline btn-sm" data-pw-manage="' + esc(r.platform + '|' + r.type) + '">Gérer</button></span></div>';
        }).join('') + '</div>';
      }).join('') + '</div>';
  }
  function pickerHtml() {
    var p = S.pick; if (!p) return '';
    var sell = (p.sell || []).map(function (x) { return esc(x.qualityName) + ' ' + nf(x.sell1k, 2) + ' $'; }).join(' · ');
    var body;
    if (p.loading) body = '<p class="admin-empty">Lecture de la liste de MoreThanPanel…</p>';
    else if (p.err) body = '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(p.err) + '</p>';
    else if (!p.items || !p.items.length) body = '<p class="admin-empty">Aucun service trouvé. Essaie un mot plus court (ex : « refill », « real ») ou tape directement le numéro d’ID.</p>';
    else body = p.items.map(function (it) {
      var chips = Q.map(function (q) { var m = it.margins[q]; return '<span class="pw-mini' + (m !== null && m <= 0 ? ' bad' : '') + '">' + esc(QN[q]) + ' ' + (m === null ? '—' : nf(m, 0) + ' %') + '</span>'; }).join('');
      var btns = Q.map(function (q) {
        var cur = it.usedBy.indexOf(q) >= 0;
        return '<button type="button" class="btn ' + (cur ? 'btn-outline' : 'btn-primary') + ' btn-sm" data-pw-set="' + esc(it.id + '|' + q) + '"' + (cur ? ' disabled' : '') + '>' + esc(QN[q]) + (cur ? ' (actuel)' : '') + '</button>';
      }).join(' ');
      return '<div class="pw-cand"><div class="pw-cname">' + esc(it.name) + '</div><div class="muted small">' + esc(it.category) + '</div>' +
        '<div class="small">ID <b>' + esc(it.id) + '</b> · coût <b>' + nf(it.rate, 2) + ' $</b> pour 1000 · quantités ' + nf(it.min, 0) + ' à ' + nf(it.max, 0) + ' · recharge ' + (it.refill ? 'oui' : 'non') + ' · annulation ' + (it.cancel ? 'oui' : 'non') + '</div>' +
        (it.fits ? '' : '<div class="small pw-neg">' + esc(it.fitNote) + '</div>') +
        '<div class="small" style="margin:4px 0">Marge avec tes prix : ' + chips + '</div><div class="pw-btns">Utiliser pour : ' + btns + '</div></div>';
    }).join('') + (p.total > p.items.length ? '<p class="muted small">' + p.items.length + ' affichés sur ' + p.total + ' : précise ta recherche pour voir les autres.</p>' : '');
    return (window.CNBrand ? window.CNBrand.header(p.platform, (p.title || '').split(' › ')[0] || p.platform, 'Choisir un ID fournisseur') : '') + '<div class="pw-picker" id="pw-picker"><div class="pw-head"><b>' + esc(p.title) + '</b><button type="button" class="btn btn-outline btn-sm" data-pw-close="1">Fermer</button></div>' +
      '<p class="muted small" style="margin:4px 0 8px">Tes prix de vente pour 1000 : ' + (sell || '—') + '. Les services sont classés du moins cher au plus cher.</p>' +
      '<div style="display:flex;gap:8px;margin-bottom:8px"><input type="search" id="pw-q" class="text-input" style="flex:1" maxlength="60" placeholder="Filtrer (ex : refill, real) ou taper un numéro d’ID" value="' + esc(p.q) + '"><button type="button" class="btn btn-primary btn-sm" data-pw-search="1">Chercher</button></div>' + body + '</div>';
  }
  function changeHtml(c) {
    var usage = (c.usage || []).map(function (u) {
      return '<li>' + esc(u.label) + ' — ' + esc(u.qualityName) + (u.marginPct !== null && u.marginPct !== undefined ? ' : vendu ' + nf(u.sell1k, 2) + ' $ pour 1000 · marge ' + (u.marginBefore !== null && u.marginBefore !== undefined ? nf(u.marginBefore, 1) + ' % → ' : '') + mg(u.marginPct) : '') + '</li>';
    }).join('') + (c.usageCount > (c.usage || []).length ? '<li class="muted">… et ' + (c.usageCount - c.usage.length) + ' autre(s)</li>' : '');
    var packs = (c.packs || []).map(function (p) {
      return '<li>' + esc(p.label) + ' (' + esc(p.content) + ') : coût ' + (p.costBefore !== null && p.costBefore !== undefined ? nf(p.costBefore, 2) + ' $ → ' : '') + (p.costAfter !== null && p.costAfter !== undefined ? nf(p.costAfter, 2) + ' $' : 'inconnu') + ', prix ' + nf(p.price, 2) + ' $' + (p.marginAfter !== null && p.marginAfter !== undefined ? ' · marge ' + mg(p.marginAfter) : '') + '</li>';
    }).join('');
    var f = c.usage && c.usage[0];
    var fixable = f && (c.kind === 'removed' || c.kind === 'name' || c.kind === 'rate' || c.kind === 'limits');
    return '<div class="pw-card ' + esc(c.severity) + '">' + pill(c.severity) + ' <b class="small">' + esc(c.title) + '</b><div class="small" style="margin-top:4px">' + esc(c.text) + '</div>' +
      (usage ? '<div class="small" style="margin-top:6px"><b>Services touchés</b></div><ul class="pw-list">' + usage + '</ul>' : '') +
      (packs ? '<div class="small"><b>Packs touchés</b></div><ul class="pw-list">' + packs + '</ul>' : '') +
      (fixable && c.severity !== 'info' ? '<div style="margin-top:6px"><button type="button" class="btn btn-outline btn-sm" data-pw-fix="' + esc(f.platform + '|' + f.type + '|' + f.quality) + '" data-pw-label="' + esc(f.label) + '">Choisir un autre ID</button></div>' : '') + '</div>';
  }
  function reportsHtml(d) {
    var reps = d.reports || [];
    var head = '<div class="pw-sec"><div class="pw-head"><h4 style="margin:0">Ce qui a changé chez MoreThanPanel</h4>' + (d.state.unread || d.state.unreadOrders ? '<button type="button" class="btn btn-outline btn-sm" data-pw-ack="1">Marquer comme vu</button>' : '') + '</div>';
    if (d.firstCheck) return head + '<p class="muted small">La première vérification enregistre la situation actuelle. Les changements seront signalés à partir de la prochaine.</p></div>';
    if (!reps.length) return head + '<p class="adm-fin-ok">Rien n’a changé pour tes ID depuis la première vérification.</p></div>';
    var fresh = reps.filter(function (r) { return !r.ack; }), old = reps.filter(function (r) { return r.ack; });
    var html = head + (fresh.length ? '' : '<p class="adm-fin-ok">Rien de nouveau à voir.</p>');
    fresh.forEach(function (r) { html += '<p class="muted small" style="margin:8px 0 4px">' + esc(when(r.at)) + (r.by === 'cron' ? ' · tâche automatique' : '') + '</p>' + r.changes.map(changeHtml).join(''); });
    if (old.length) {
      html += '<button type="button" class="btn btn-outline btn-sm" data-pw-old="1">' + (S.openOld ? 'Masquer' : 'Voir') + ' les changements déjà vus (' + old.length + ')</button>';
      if (S.openOld) old.forEach(function (r) { html += '<p class="muted small" style="margin:8px 0 4px">' + esc(when(r.at)) + '</p>' + r.changes.map(changeHtml).join(''); });
    }
    return html + '</div>';
  }
  function packsHtml(d) {
    if (d.firstCheck) return '';
    return '<div class="pw-sec"><h4>Packs : coût réel et marge</h4><p class="muted small" style="margin:0 0 6px">Un pack utilise l’ID Standard de chacun de ses éléments. Les packs ne sont pas envoyés automatiquement au fournisseur : tu les traites toi-même.</p>' +
      '<div class="adm-fin-scroll"><table class="adm-fin-table"><thead><tr><th>Pack</th><th class="num">Prix</th><th class="num">Coût</th><th class="num">Marge</th></tr></thead><tbody>' +
      d.packs.map(function (p) { return '<tr><td>' + esc(p.label) + '<div class="muted small">' + esc(p.content) + (p.fixed ? '' : ' · prix automatique') + '</div></td><td class="num">' + nf(p.price, 2) + ' $</td><td class="num">' + (p.cost === null ? '—' : nf(p.cost, 2) + ' $') + '</td><td class="num">' + mg(p.marginPct) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
  function ordersHtml(d) {
    var l = d.orderErrors || []; if (!l.length) return '';
    return '<div class="pw-sec"><h4>Commandes refusées par le fournisseur</h4><p class="muted small" style="margin:0 0 6px">Le client a été remboursé automatiquement. Ce sont les derniers refus reçus de MoreThanPanel.</p>' + l.map(function (e) {
      return '<div class="pw-card"><span class="pw-pill ' + (e.kind === 'service' || e.kind === 'balance' ? 'critical' : 'warn') + '">' + esc(KIND_ERR[e.kind] || e.kind) + '</span> <span class="small">' + esc(e.platform) + ' › ' + esc(e.type) + ' › ' + esc(QN[e.quality] || e.quality) + (e.serviceId ? ' · ID ' + esc(e.serviceId) : '') + '</span><div class="muted small">' + esc(when(e.at)) + ' — « ' + esc(e.error) + ' »</div></div>';
    }).join('') + '</div>';
  }
  function extraHtml(d) {
    var out = '';
    if (d.sharedCount) out += '<p class="muted small" style="margin:10px 0 0">' + d.sharedCount + ' service(s) utilisent le même ID pour Standard, Premium et VIP : payer plus cher ne change pas la qualité reçue. Cherche 2 services meilleurs chez le fournisseur pour les remplacer.</p>';
    if (d.state.newCount) out += '<p class="muted small" style="margin:6px 0 0">' + d.state.newCount + ' nouveau(x) service(s) chez MoreThanPanel depuis la vérification précédente' + (d.state.newSample && d.state.newSample.length ? ' : ' + d.state.newSample.slice(0, 4).map(function (x) { return esc(x.name) + ' (ID ' + esc(x.id) + ', ' + nf(x.rate, 2) + ' $)'; }).join(' ; ') : '') + '.</p>';
    var inv = (d.problems || []).filter(function (p) { return p.severity === 'info'; });
    if (inv.length) out += '<p class="muted small" style="margin:6px 0 0">' + inv.slice(0, 3).map(function (p) { return esc(p.text); }).join('<br>') + (inv.length > 3 ? '<br>… et ' + (inv.length - 3) + ' autre(s).' : '') + '</p>';
    out += '<p class="muted small" style="margin:10px 0 0">Vérification automatique : à chaque ouverture de cette page (si la dernière a plus de 10 minutes), toutes les 5 minutes tant qu’elle reste ouverte, et chaque matin avec une alerte WhatsApp ou e-mail si tu les as réglés sur Vercel (<code>CALLMEBOT_PHONE</code>, <code>CALLMEBOT_APIKEY</code>, <code>RESEND_API_KEY</code>, <code>ALERT_EMAIL</code>, comme pour l’alerte de solde bas). Ce que le fournisseur affiche est lu en direct ; rien n’est deviné.</p>';
    return out;
  }
  function paint() {
    var box = document.getElementById('admin-watch-box'); if (!box) return;
    if (!S.data) { box.innerHTML = '<div class="order-box"><h3 style="margin:0 0 6px">Surveillance de MoreThanPanel (en direct)</h3><p class="admin-empty">' + (S.err ? 'Erreur : ' + esc(S.err) : 'Chargement…') + '</p></div>'; return; }
    var d = S.data;
    var keepQ = document.getElementById('pw-q'), hadFocus = keepQ && document.activeElement === keepQ;
    box.innerHTML = '<div class="order-box">' + headHtml(d) + kpisHtml(d) + graveHtml(d) + missingHtml(d) + pickerHtml() + reportsHtml(d) + watchHtml(d) + packsHtml(d) + ordersHtml(d) + extraHtml(d) + '</div>';
    if (hadFocus) { var q = document.getElementById('pw-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  }

  /* ---------- chargement ---------- */
  function refreshBadge() { if (S.data) setBadge(badgeFrom(S.data)); }
  function runCheck(manual) {
    if (S.checking) return Promise.resolve();
    S.checking = true; S.err = ''; paint();
    return call('pw_check', manual ? { force: true } : {}).then(function (d) {
      S.data = d; S.checking = false;
      if (manual || (d.checked && (d.checked.changes || d.checked.baseline))) {
        var c = d.checked || {}, n = c.changes || 0;
        S.msg = c.baseline ? 'Première vérification faite : la situation actuelle est enregistrée (' + nf(c.total, 0) + ' services lus).' : 'Vérification terminée : ' + nf(c.total, 0) + ' services lus, ' + (n ? n + ' changement' + (n > 1 ? 's' : '') + ' trouvé' + (n > 1 ? 's' : '') + '.' : 'rien n’a changé.');
      }
      refreshBadge(); paint();
    }).catch(function (e) {
      S.checking = false; S.msg = '';
      return call('pw_status', {}).then(function (d) { S.data = d; }).catch(function () { }).then(function () { if (!S.data) S.err = e.message; else S.data.state.lastError = S.data.state.lastError || e.message; paint(); });
    });
  }
  function load() {
    S.err = ''; S.msg = '';
    return call('pw_status', {}).then(function (d) { S.data = d; refreshBadge(); paint(); var last = d.state.lastCheckAt; if (!last || Date.now() - Date.parse(last) > STALE_MS) return runCheck(false); }).catch(function (e) { S.err = e.message || 'Erreur'; S.data = null; paint(); });
  }
  function tick() {
    var tab = document.getElementById('admin-tab-automation');
    if (!tab || tab.classList.contains('hidden')) { clearInterval(S.timer); S.timer = null; return; }
    if (document.visibilityState === 'hidden') return;
    runCheck(false);
  }
  window.loadWatchBox = function () {
    S.pick = null; paint(); load();
    if (!S.timer) S.timer = setInterval(tick, EVERY_MS);
  };

  /* ---------- aide au choix d'un ID ---------- */
  function openPicker(platform, type, quality, label) {
    S.pick = { platform: platform, type: type, quality: quality, title: (label || platform + ' › ' + type) + ' — choisir un ID', q: '', loading: true, items: null, sell: [], err: '', total: 0 };
    paint();
    var el = document.getElementById('pw-picker'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    search();
  }
  function search() {
    var p = S.pick; if (!p) return;
    var q = (document.getElementById('pw-q') || {}).value; if (typeof q === 'string') p.q = q.trim();
    p.loading = true; p.err = ''; paint();
    call('pw_search', { platform: p.platform, type: p.type, q: p.q }).then(function (r) {
      if (S.pick !== p) return; p.loading = false; p.items = r.items; p.total = r.total; p.sell = r.sell; paint();
    }).catch(function (e) { if (S.pick !== p) return; p.loading = false; p.err = e.message || 'Erreur'; paint(); });
  }
  function setId(sid, q, btn) {
    var p = S.pick; if (!p) return;
    var it = (p.items || []).filter(function (x) { return x.id === sid; })[0]; if (!it) return;
    var sellRow = (p.sell || []).filter(function (x) { return x.quality === q; })[0];
    var title = (p.title || '').replace(' — choisir un ID', '');
    var m = it.margins[q], loss = m !== null && m <= 0;
    var msg = title + ' › ' + QN[q] + '\n' + (sellRow && sellRow.id ? 'Ancien ID : ' + sellRow.id : 'Ancien ID : aucun') + '\nNouvel ID : ' + sid + ' — ' + it.name + '\nCoût fournisseur : ' + nf(it.rate, 2) + ' $ pour 1000' + (sellRow ? ' · tu vends ' + nf(sellRow.sell1k, 2) + ' $' : '') + (m !== null ? ' · marge ' + nf(m, 1) + ' %' : '') + '\n\nLes prochaines commandes de ce service et de cette qualité iront vers cet ID. Un point de sauvegarde est pris avant (tu peux revenir en arrière dans Historique des tarifs).\n\nConfirmer ?';
    if (!window.confirm(msg)) return;
    var accept = false;
    if (loss) { if (!window.confirm('ATTENTION : avec cet ID chaque vente perd de l’argent (coût ' + nf(it.rate, 2) + ' $ pour 1000, prix de vente ' + (sellRow ? nf(sellRow.sell1k, 2) : '?') + ' $).\n\nEnregistrer quand même ?')) return; accept = true; }
    if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement…'; }
    call('pw_set_id', { platform: p.platform, type: p.type, quality: q, serviceId: sid, confirm: true, acceptLoss: accept }).then(function (r) {
      S.msg = 'ID ' + r.applied.to + ' enregistré pour ' + title + ' › ' + QN[q] + ' (« ' + r.applied.name + ' »).' + (r.warnings && r.warnings.length ? ' ' + r.warnings.join(' ') : '');
      S.pick = null;
      if (window.loadServiceMapAdmin) window.loadServiceMapAdmin();
      if (window.loadPricingCenter) window.loadPricingCenter();
      return call('pw_status', {}).then(function (d) { S.data = d; refreshBadge(); paint(); });
    }).catch(function (e) { if (btn) { btn.disabled = false; btn.textContent = QN[q]; } window.alert('Rien n’a été enregistré.\n\n' + e.message); });
  }

  function onClick(ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var b;
    if ((b = t.closest('[data-pw-open]'))) { if (window.showAdminTab) window.showAdminTab('automation'); return; }
    var box = document.getElementById('admin-watch-box'); if (!box || !box.contains(t)) return;
    if (t.closest('[data-pw-check]')) { runCheck(true); return; }
    if ((b = t.closest('[data-pw-manage]'))) { var mg2 = b.getAttribute('data-pw-manage').split('|'); if (window.svOpen) window.svOpen(mg2[0], mg2[1]); return; }
    if ((b = t.closest('[data-pw-fix]'))) { var a = b.getAttribute('data-pw-fix').split('|'); openPicker(a[0], a[1], a[2], b.getAttribute('data-pw-label')); return; }
    if (t.closest('[data-pw-close]')) { S.pick = null; paint(); return; }
    if (t.closest('[data-pw-search]')) { search(); return; }
    if ((b = t.closest('[data-pw-set]'))) { var s = b.getAttribute('data-pw-set').split('|'); setId(s[0], s[1], b); return; }
    if (t.closest('[data-pw-old]')) { S.openOld = !S.openOld; paint(); return; }
    if (t.closest('[data-pw-warn]')) { S.openWarn = !S.openWarn; paint(); return; }
    if ((b = t.closest('[data-pw-ack]'))) {
      b.disabled = true;
      call('pw_ack', {}).then(function () { return call('pw_status', {}); }).then(function (d) { S.data = d; S.msg = 'C’est noté : les changements sont marqués comme vus.'; refreshBadge(); paint(); }).catch(function (e) { b.disabled = false; window.alert('Erreur : ' + e.message); });
    }
  }
  function onKey(ev) {
    if (ev.key === 'Enter' && ev.target && ev.target.id === 'pw-q') { ev.preventDefault(); search(); }
  }
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  window.CNAdminWatch = { _state: S, _paint: paint };
})();
