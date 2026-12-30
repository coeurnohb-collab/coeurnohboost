/* =========================================================
   CENTRE DES TARIFS ET DES FOURNISSEURS — page Automatisation
   - Vue d'ensemble : prix de vente, ID fournisseur, coût fournisseur observé, marge réelle, autres tarifs, commissions.
   - Historique : un point de sauvegarde est pris automatiquement avant chaque modification de prix / d'ID, ou à la demande.
   - Différences avec la configuration actuelle, puis restauration (avec confirmation et raison).
   Toutes les données viennent du serveur ; cette page n'écrit rien elle-même.
   Les commandes et les transactions passées ne sont JAMAIS modifiées (elles gardent le prix payé).
   ========================================================= */
(function () {
  'use strict';
  var S = { platform: '', data: null, hist: null, open: '', diff: null, restoring: '', msg: '', busy: false, lastSnap: { label: '', at: 0 } };
  var Q = ['standard', 'premium', 'vip'], QN = { standard: 'Standard', premium: 'Premium', vip: 'VIP' };
  var WHERE_TAB = { 'Prix Site & Entreprise': 'domains', 'Monétisation': 'monetization', 'Académie': 'academy' };

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(n, d) { return (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function call(op, extra) { return window.adminManageCall(null, null, op, extra || {}); }
  function when(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }

  /* ---------- appelés par les autres pages admin (admin.js) ---------- */
  window.pxBeforeChange = function (label) {
    label = String(label || 'Avant modification');
    var t = Date.now();
    if (S.lastSnap.label === label && t - S.lastSnap.at < 20000) return Promise.resolve();
    S.lastSnap = { label: label, at: t };
    return call('px_snapshot', { auto: true, label: label }).then(function () { S.hist = null; });
  };
  window.pxConfirm = function (lines, title) {
    if (!lines || !lines.length) return true;
    return window.confirm(String(title || 'Changement sensible') + '\n\n' + lines.slice(0, 8).join('\n') + (lines.length > 8 ? '\n… et ' + (lines.length - 8) + ' autre(s)' : '') +
      '\n\nUn point de sauvegarde est pris automatiquement : tu pourras revenir en arrière depuis Automatisation › Historique des tarifs.\n\nConfirmer ?');
  };

  /* ---------- affichage ---------- */
  function niceVal(v) { return v === null || v === undefined || v === '' ? '(vide)' : String(v); }
  function nicePath(p) {
    var a = p.split(' › '), m;
    if ((m = /^pricing\/(site|monetization)$/.exec(a[0]))) return (m[1] === 'site' ? 'Site & Entreprise' : 'Monétisation') + ' · ' + a.slice(1).join(' · ');
    if ((m = /^pricing\/(.+)$/.exec(a[0])) && a[1] === 'services' && a[3] === 'price') return 'Prix de vente · ' + m[1] + ' · ' + a[2] + ' · ' + (QN[a[4]] || a[4]);
    if ((m = /^service_map\/(.+)$/.exec(a[0]))) return 'ID fournisseur · ' + m[1] + ' · ' + a.slice(1).join(' · ');
    if ((m = /^bundle_pricing\/(.+)$/.exec(a[0]))) return 'Package · ' + m[1] + ' · ' + a.slice(1).join(' · ');
    if ((m = /^service_costs\/(.+)$/.exec(a[0]))) return 'Coût de référence · ' + m[1] + ' · ' + a.slice(1).join(' · ');
    if (a[0] === 'app_config/service_manager') return 'Réglages Services & marges · ' + a.slice(1).join(' · ');
    if ((m = /^app_config\/(academy_ai|mockup_ai)$/.exec(a[0]))) return (m[1] === 'academy_ai' ? 'Académie' : 'Maquettes IA') + ' · ' + a.slice(1).join(' · ');
    return p;
  }
  function marginTxt(o, m) {
    if (!o) return '<span class="muted">pas de commande récente</span>';
    return 'coût ' + nf(o.costPer1k, 2) + ' $ · marge <b' + (m !== null && m < 0 ? ' style="color:#c0392b"' : '') + '>' + (m === null ? '—' : nf(m, 1) + ' %') + '</b> <span class="muted">(' + o.orders + ' cmd)</span>';
  }
  function alertsHtml(d) {
    return (d.alerts || []).map(function (a) { return '<p class="adm-fin-alert"' + (a.level === 'bad' ? ' style="border-color:#c0392b"' : '') + '>' + esc(a.text) + '</p>'; }).join('');
  }
  function smmHtml(d) {
    var chips = '<div class="adm-chips" role="group" aria-label="Plateforme">' + d.platforms.map(function (p) {
      var flag = (p.missingIds ? ' · ' + p.missingIds + ' sans ID' : '') + (p.belowCost ? ' · ' + p.belowCost + ' à perte' : '');
      return '<button type="button" class="adm-chip' + (p.id === d.platform ? ' on' : '') + '" data-px-platform="' + esc(p.id) + '" aria-pressed="' + (p.id === d.platform) + '">' + esc(p.name) + esc(flag) + '</button>';
    }).join('') + '</div>';
    var rows = d.rows.map(function (r) {
      var cols = Q.map(function (q) {
        return '<div style="flex:1 1 100px;min-width:100px;border:1px solid var(--ad-line);border-radius:10px;padding:8px;background:#fff"><div class="muted small">' + QN[q] + '</div><b style="color:var(--ad-night)">' + nf(r.prices[q], 2) + ' $</b><span class="muted small"> / 1000</span>' +
          '<div class="small" style="margin-top:3px">' + (r.ids[q] === null ? '<span style="color:#c0392b">Pas d’ID : manuel</span>' : 'ID ' + esc(r.ids[q])) + '</div>' +
          '<div class="small" style="margin-top:3px">' + marginTxt(r.observed[q], r.margin[q]) + '</div></div>';
      }).join('');
      return '<div class="admin-row" style="margin-bottom:10px"><div class="admin-row-title">' + esc(r.label) + ' <span class="muted small">(' + nf(r.min, 0) + ' à ' + nf(r.max, 0) + ')</span>' + (r.sharedId ? ' <span class="tm-chip">même ID pour les 3 qualités</span>' : '') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + cols + '</div></div>';
    }).join('');
    var pname = (d.platforms.filter(function (p) { return p.id === d.platform; })[0] || { name: d.platform }).name;
    var brand = window.CNBrand ? window.CNBrand.header(d.platform, pname + ' — tarifs, ID et marges', 'Vue d’ensemble ; la gestion service par service est dans « Services & marges »') : '';
    return chips + brand + rows + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 4px"><button type="button" class="btn btn-primary btn-sm" data-px-svc="' + esc(d.platform) + '">Gérer service par service</button><button type="button" class="btn btn-outline btn-sm" data-px-go="pricing">Modifier les prix de vente</button><button type="button" class="btn btn-outline btn-sm" data-px-go="svcmap">Modifier les ID fournisseur</button></div>' +
      '<p class="muted small">Coût et marge : calculés sur les commandes des ' + d.observed.days + ' derniers jours payées au fournisseur en dollars (' + d.observed.ordersRead + ' commandes lues' + (d.observed.truncated ? ', lecture limitée aux plus récentes' : '') + '). Sans commande réelle, aucune marge n’est affichée.</p>';
  }
  function othersHtml(d) {
    var groups = {}; d.others.forEach(function (o) { (groups[o.group] = groups[o.group] || []).push(o); });
    return Object.keys(groups).map(function (g) {
      return '<h4 style="margin:12px 0 6px">' + esc(g) + '</h4>' + groups[g].map(function (o) {
        var v = o.value !== null ? nf(o.value, o.unit === '$' ? 2 : 0) + (o.unit ? ' ' + o.unit : '') : (o.fallback !== null ? nf(o.fallback, 2) + ' ' + o.unit + ' <span class="muted small">(valeur par défaut)</span>' : '<span class="muted">valeur par défaut du serveur</span>');
        return '<div class="admin-row" style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px"><div><div class="admin-row-title">' + esc(o.label) + '</div><div style="color:var(--ad-night);font-weight:600">' + v + '</div></div><button type="button" class="btn btn-outline btn-sm" data-px-go="' + esc(WHERE_TAB[o.where] || '') + '">Modifier</button></div>';
      }).join('');
    }).join('');
  }
  function commHtml(d) {
    return '<h4 style="margin:12px 0 6px">Commissions de la plateforme</h4>' + d.commissions.map(function (c) {
      return '<div class="admin-row" style="display:flex;justify-content:space-between;margin-bottom:6px"><span>' + esc(c.label) + '</span><b>' + esc(c.percent) + ' %</b></div>';
    }).join('') + '<p class="muted small">Ces pourcentages sont fixés dans le code du serveur (et affichés tels quels dans l’application) : les changer demande une mise à jour du code, pas un réglage ici. Ils ne sont donc pas modifiables depuis cette page.</p>';
  }
  function histHtml() {
    var h = S.hist;
    var head = '<div class="order-box" style="margin-top:14px"><b style="color:var(--ad-night)">Historique des tarifs</b><p class="muted small" style="margin:4px 0 10px">Un point de sauvegarde est pris automatiquement avant chaque modification de prix, d’ID fournisseur, de monétisation, de maquettes ou de l’Académie. Restaurer remet la configuration de ce moment-là ; les commandes et les mouvements d’argent passés ne sont jamais modifiés.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><input type="text" id="px-label" class="text-input" style="flex:1 1 180px" maxlength="100" placeholder="Nom du point (ex : avant les soldes)"><button type="button" class="btn btn-primary btn-sm" data-px-snap="1">Créer un point de sauvegarde</button></div>';
    if (S.msg) head += '<p class="adm-fin-ok">' + esc(S.msg) + '</p>';
    if (!h) return head + '<p class="admin-empty">Chargement…</p></div>';
    if (!h.items.length) return head + '<p class="muted small">Aucun point pour l’instant : le premier sera créé avant ta prochaine modification.</p></div>';
    return head + h.items.map(function (x) {
      var kind = { manual: 'À la demande', before_change: 'Avant modification', before_restore: 'Avant restauration', restore: 'Restauration' }[x.kind] || x.kind;
      var open = S.open === x.id, body = '';
      if (open && S.diff) {
        body = S.diff.changes.length ? '<div class="adm-fin-scroll" style="margin-top:8px"><table class="adm-fin-table"><thead><tr><th>Réglage</th><th class="num">Dans ce point</th><th class="num">Aujourd’hui</th></tr></thead><tbody>' + S.diff.changes.map(function (c) {
          return '<tr><td>' + esc(nicePath(c.path)) + '</td><td class="num">' + esc(c.added ? 'absent' : niceVal(c.before)) + '</td><td class="num">' + esc(c.removed ? 'absent' : niceVal(c.after)) + '</td></tr>';
        }).join('') + '</tbody></table></div>' + (S.diff.truncated ? '<p class="muted small">Seules les 300 premières différences sont affichées (' + S.diff.total + ' au total).</p>' : '') : '<p class="adm-fin-ok" style="margin-top:8px">Aucune différence : la configuration actuelle est identique à ce point.</p>';
        if (x.restorable && S.diff.changes.length) body += '<div style="margin-top:8px"><button type="button" class="btn btn-outline btn-sm" data-px-ask="' + esc(x.id) + '">Restaurer ce point…</button></div>';
      } else if (open) body = '<p class="admin-empty">Calcul des différences…</p>';
      if (S.restoring === x.id) {
        body += '<div class="order-box" style="margin-top:8px"><p class="small"><b>Restaurer remplace les prix de vente, les ID fournisseur et les réglages de ce point.</b> Un point « avant restauration » est pris d’abord : tu pourras annuler. Ce qui a été ajouté depuis n’est pas supprimé. Les commandes et l’argent déjà échangés ne changent pas.</p>' +
          '<input type="text" id="px-reason" class="text-input" maxlength="200" placeholder="Pourquoi ? (obligatoire, 3 lettres minimum)"><label class="small" style="display:flex;gap:8px;margin:8px 0;align-items:flex-start"><input type="checkbox" id="px-confirm"> <span>Je confirme remplacer la configuration actuelle par celle de ce point.</span></label>' +
          '<button type="button" class="btn btn-primary btn-sm" data-px-restore="' + esc(x.id) + '">Restaurer maintenant</button> <button type="button" class="btn btn-outline btn-sm" data-px-cancel="1">Annuler</button></div>';
      }
      return '<div class="admin-row" style="margin-bottom:8px"><div class="admin-row-title">' + esc(x.label) + '</div><div class="admin-row-meta">' + esc(kind) + ' · ' + esc(when(x.at)) + (x.docCount ? ' · ' + x.docCount + ' réglages copiés' : '') + (x.reason ? ' · raison : ' + esc(x.reason) : '') + '</div>' +
        (x.restorable ? '<div style="margin-top:6px"><button type="button" class="btn btn-outline btn-sm" data-px-diff="' + esc(x.id) + '">' + (open ? 'Masquer les différences' : 'Voir les différences') + '</button></div>' : '') + body + '</div>';
    }).join('') + '</div>';
  }
  function paint() {
    var box = document.getElementById('admin-pricing-center'); if (!box) return;
    var head = '<h3 style="margin:0 0 4px">Centre des tarifs et des fournisseurs</h3><p class="muted small" style="margin:0 0 10px">Tout au même endroit : prix de vente, ID fournisseur, coût réel, marge, autres tarifs, commissions, historique et retour en arrière.</p>';
    if (!S.data) { box.innerHTML = '<div class="order-box">' + head + '<p class="admin-empty">' + (S.err ? 'Erreur : ' + esc(S.err) : 'Chargement…') + '</p></div>' + histHtml(); return; }
    box.innerHTML = '<div class="order-box">' + head + alertsHtml(S.data) + smmHtml(S.data) + othersHtml(S.data) + commHtml(S.data) + '</div>' + histHtml();
  }

  function loadOverview(platform) {
    S.err = '';
    return call('px_overview', platform ? { platform: platform } : {}).then(function (d) { S.data = d; S.platform = d.platform; }).catch(function (e) { S.err = e.message || 'Erreur'; S.data = null; }).then(paint);
  }
  function loadHistory() {
    return call('px_history', {}).then(function (h) { S.hist = h; }).catch(function (e) { S.hist = { items: [] }; S.msg = 'Historique indisponible : ' + e.message; }).then(paint);
  }
  window.loadPricingCenter = function () { S.msg = ''; paint(); loadOverview(S.platform); loadHistory(); };

  function onClick(ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var box = document.getElementById('admin-pricing-center'); if (!box || !box.contains(t)) return;
    var b;
    if ((b = t.closest('[data-px-platform]'))) { S.platform = b.getAttribute('data-px-platform'); loadOverview(S.platform); return; }
    if ((b = t.closest('[data-px-svc]'))) { if (window.svOpen) window.svOpen(b.getAttribute('data-px-svc')); else if (window.showAdminTab) window.showAdminTab('services'); return; }
    if ((b = t.closest('[data-px-go]'))) {
      var g = b.getAttribute('data-px-go');
      if (g === 'svcmap') { var el = document.getElementById('service-map-editor'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else if (g && window.showAdminTab) window.showAdminTab(g);
      return;
    }
    if (t.closest('[data-px-snap]')) {
      var inp = document.getElementById('px-label'), label = (inp && inp.value.trim()) || 'Point de sauvegarde';
      b = t.closest('[data-px-snap]'); b.disabled = true;
      call('px_snapshot', { label: label }).then(function () { S.msg = 'Point de sauvegarde créé : ' + label; return loadHistory(); }).catch(function (e) { S.msg = ''; window.alert('Erreur : ' + e.message); }).then(function () { b.disabled = false; });
      return;
    }
    if ((b = t.closest('[data-px-diff]'))) {
      var id = b.getAttribute('data-px-diff');
      if (S.open === id) { S.open = ''; S.diff = null; S.restoring = ''; paint(); return; }
      S.open = id; S.diff = null; S.restoring = ''; paint();
      call('px_diff', { id: id }).then(function (d) { if (S.open === id) { S.diff = d; paint(); } }).catch(function (e) { S.open = ''; window.alert('Erreur : ' + e.message); paint(); });
      return;
    }
    if ((b = t.closest('[data-px-ask]'))) { S.restoring = b.getAttribute('data-px-ask'); paint(); return; }
    if (t.closest('[data-px-cancel]')) { S.restoring = ''; paint(); return; }
    if ((b = t.closest('[data-px-restore]'))) {
      var rid = b.getAttribute('data-px-restore'), reason = (document.getElementById('px-reason') || {}).value || '', ok = !!(document.getElementById('px-confirm') || {}).checked;
      if (reason.trim().length < 3) { window.alert('Écris en quelques mots pourquoi tu restaures.'); return; }
      if (!ok) { window.alert('Coche la case de confirmation.'); return; }
      b.disabled = true; b.textContent = 'Restauration…';
      call('px_restore', { id: rid, confirm: true, reason: reason.trim() }).then(function (r) {
        S.msg = 'Restauré : ' + r.restored + ' réglages remis.' + (r.keptNewer && r.keptNewer.length ? ' Gardés car ajoutés depuis : ' + r.keptNewer.join(', ') + '.' : '') + ' Recharge la page pour voir les nouveaux prix dans tous les onglets.';
        S.open = ''; S.diff = null; S.restoring = ''; return Promise.all([loadOverview(S.platform), loadHistory()]);
      }).catch(function (e) { b.disabled = false; b.textContent = 'Restaurer maintenant'; window.alert('Erreur : ' + e.message); });
    }
  }
  document.addEventListener('click', onClick);
  window.CNAdminPricing = { nicePath: nicePath };
})();
