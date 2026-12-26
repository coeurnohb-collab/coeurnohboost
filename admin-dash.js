/* =========================================================
   TABLEAU DE BORD ADMIN — page « Statistiques » : période au choix, courbe, comparaison, répartition par service.
   Tous les chiffres viennent du serveur (admin_manage → dash_stats), calculés sur le relevé réel des mouvements d'argent.
   Rien n'est inventé : si une donnée manque, la page l'écrit. Cette page ne modifie jamais rien (lecture seule).
   Courbe en SVG (aucune bibliothèque) : une seule série, une seule échelle, couleurs unies.
   Toucher une barre affiche sa valeur ; « Voir en tableau » donne les mêmes chiffres en texte.
   ========================================================= */
(function () {
  'use strict';
  var PERIODS = [
    { id: 'today', label: "Aujourd'hui", days: 1, text: "aujourd'hui" },
    { id: '7', label: '7 jours', days: 7, text: '7 derniers jours' },
    { id: '30', label: '30 jours', days: 30, text: '30 derniers jours' },
    { id: '90', label: '90 jours', days: 90, text: '90 derniers jours' }
  ];
  var METRICS = [
    { id: 'spent', label: 'Argent dépensé par les membres', money: true },
    { id: 'revenue', label: 'Revenus de la plateforme', money: true },
    { id: 'recharges', label: 'Recharges reçues', money: true },
    { id: 'withdrawals', label: 'Retraits demandés', money: true },
    { id: 'orders', label: 'Commandes réseaux sociaux', money: false },
    { id: 'users', label: 'Nouveaux membres', money: false },
    { id: 'certs', label: 'Certificats délivrés', money: false }
  ];
  var S = { period: '30', metric: 'spent', data: null, sel: -1, table: false, busy: false, cache: {}, err: '' };
  var TTL = 90 * 1000;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(n, dec) { return (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function money(n) { return nf(n, 2) + ' $'; }
  function fmt(m, v) { return m.money ? money(v) : nf(v, 0); }
  function metric(id) { for (var i = 0; i < METRICS.length; i++) if (METRICS[i].id === id) return METRICS[i]; return METRICS[0]; }
  function period(id) { for (var i = 0; i < PERIODS.length; i++) if (PERIODS[i].id === id) return PERIODS[i]; return PERIODS[2]; }
  var MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function dayLabel(key) {
    if (key.length > 10) return key.slice(11, 13) + ' h';
    var p = key.split('-'); return parseInt(p[2], 10) + ' ' + MONTHS[parseInt(p[1], 10) - 1];
  }
  function delta(cur, prev) {
    if (!prev) return cur ? 'Rien sur la période précédente' : 'Aucune activité sur les deux périodes';
    var pct = Math.round((cur - prev) / prev * 100);
    return (pct > 0 ? '+' : pct < 0 ? '−' : '') + Math.abs(pct) + ' % par rapport à la période précédente';
  }
  function tzMin() { return -new Date().getTimezoneOffset(); }
  function call(p) {
    var per = period(p);
    var extra = per.id === 'today' ? { period: 'today', tz: tzMin() } : { days: per.days, tz: tzMin() };
    return window.adminManageCall(null, null, 'dash_stats', extra);
  }

  /* ---------- courbe (barres fines, une seule série, une seule échelle) ---------- */
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), f = v / p;
    var n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return n * p;
  }
  function chartSvg(series, m) {
    var W = 340, H = 190, L = 40, R = 8, T = 10, B = 24, pw = W - L - R, ph = H - T - B;
    var vals = series.map(function (s) { return Math.max(0, Number(s[m.id]) || 0); });
    var mx = niceMax(Math.max.apply(null, vals.concat([0])));
    var n = series.length, slot = pw / n, bw = Math.max(2, Math.min(18, slot * 0.62));
    var out = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + esc(m.label) + ' : courbe par ' + (series[0] && series[0].d.length > 10 ? 'heure' : 'jour') + '. Les mêmes chiffres sont disponibles en tableau." style="display:block;max-width:100%;height:auto">';
    [0, 0.5, 1].forEach(function (f) {
      var y = T + ph - f * ph;
      out += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#d9dce1" stroke-width="1"' + (f === 0 ? '' : ' stroke-dasharray="3 3"') + '/>' +
        '<text x="' + (L - 5) + '" y="' + (y + 3.5) + '" text-anchor="end" font-size="9.5" fill="#5d6779">' + esc(m.money ? nf(mx * f, mx * f < 10 && f ? 1 : 0) : nf(mx * f, 0)) + '</text>';
    });
    vals.forEach(function (v, i) {
      var x = L + i * slot + (slot - bw) / 2, h = v / mx * ph, y = T + ph - h;
      var on = S.sel === i, dim = S.sel >= 0 && !on;
      var fill = on ? '#14263f' : dim ? '#9aa8bd' : '#28374f';
      if (h > 0.4) {
        var r = Math.min(4, bw / 2, h);
        out += '<path d="M' + x + ' ' + (T + ph) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + y + ' ' + (x + bw) + ' ' + (y + r) + 'V' + (T + ph) + 'Z" fill="' + fill + '"/>';
      }
      out += '<rect x="' + (L + i * slot) + '" y="' + T + '" width="' + slot + '" height="' + ph + '" fill="transparent" data-dsh-bar="' + i + '" style="cursor:pointer"><title>' + esc(dayLabel(series[i].d) + ' : ' + fmt(m, v)) + '</title></rect>';
    });
    var idxs = n <= 1 ? [0] : n <= 8 ? series.map(function (_, i) { return i; }) : [0, Math.floor((n - 1) / 2), n - 1];
    idxs.forEach(function (i) {
      var cx = L + i * slot + slot / 2, anchor = i === 0 && n > 8 ? 'start' : i === n - 1 && n > 8 ? 'end' : 'middle';
      var x = anchor === 'start' ? L + i * slot : anchor === 'end' ? L + (i + 1) * slot : cx;
      out += '<text x="' + x + '" y="' + (H - 7) + '" text-anchor="' + anchor + '" font-size="9.5" fill="#5d6779">' + esc(dayLabel(series[i].d)) + '</text>';
    });
    return out + '</svg>';
  }
  function tableHtml(series, m) {
    var rows = series.map(function (s) { return '<tr><td>' + esc(dayLabel(s.d)) + '</td><td class="num">' + esc(fmt(m, s[m.id])) + '</td></tr>'; }).join('');
    return '<div class="adm-fin-scroll" style="max-height:260px;overflow:auto"><table class="adm-fin-table"><thead><tr><th>' + (series[0] && series[0].d.length > 10 ? 'Heure' : 'Jour') + '</th><th class="num">' + esc(m.label) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function readout(d, m) {
    var series = d.series;
    if (S.sel >= 0 && series[S.sel]) return '<b>' + esc(dayLabel(series[S.sel].d)) + '</b> : ' + esc(fmt(m, series[S.sel][m.id]));
    var tot = d.current[m.id] || 0, unit = d.unit === 'hour' ? 'heure' : 'jour', n = series.length;
    return 'Total : <b>' + esc(fmt(m, tot)) + '</b>' + (n > 1 ? ' · moyenne ' + esc(fmt(m, tot / n)) + ' par ' + unit : '') + ' — touche une barre pour voir sa valeur.';
  }

  /* ---------- répartition par service (une seule teinte : la longueur dit la quantité) ---------- */
  function servicesHtml(d) {
    var list = d.services || [], tot = 0; list.forEach(function (g) { tot += Math.max(0, g.net); });
    if (!list.length) return '<p class="muted small">Aucun achat de service sur cette période.</p>';
    var mx = Math.max.apply(null, list.map(function (g) { return Math.max(0, g.net); }).concat([0.01]));
    return list.map(function (g) {
      var w = Math.max(0, g.net) / mx * 100, share = tot > 0 ? Math.round(Math.max(0, g.net) / tot * 100) : 0;
      return '<div style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;gap:10px;font-size:.84rem"><span style="color:var(--ad-ink)">' + esc(g.label) + '</span><b style="color:var(--ad-night);font-variant-numeric:tabular-nums">' + esc(money(g.net)) + '</b></div>' +
        '<div style="height:8px;border-radius:4px;background:#e4e8ef;margin:5px 0 3px"><div style="height:8px;width:' + w.toFixed(1) + '%;min-width:' + (g.net > 0 ? 3 : 0) + 'px;border-radius:4px;background:#28374f"></div></div>' +
        '<div class="muted small">' + share + ' % du total · ' + g.count + ' achat' + (g.count > 1 ? 's' : '') + (g.refunded ? ' · ' + esc(money(g.refunded)) + ' remboursés' : '') + ' · ' + esc(delta(g.net, g.prevNet)) + '</div></div>';
    }).join('');
  }

  function paint() {
    var box = document.getElementById('admin-dash-box'); if (!box) return;
    var per = period(S.period), m = metric(S.metric), d = S.data;
    var chips = '<div class="adm-chips" role="group" aria-label="Période des statistiques">' + PERIODS.map(function (p) {
      return '<button type="button" class="adm-chip' + (p.id === S.period ? ' on' : '') + '" data-dsh-period="' + p.id + '" aria-pressed="' + (p.id === S.period) + '">' + esc(p.label) + '</button>';
    }).join('') + '<button type="button" class="adm-chip" data-dsh-refresh="1">Actualiser</button></div>';
    var head = '<h3 style="margin:18px 0 4px;font-family:var(--ad-title)">Tableau de bord</h3><p class="muted small" style="margin:0 0 8px">Chiffres calculés par le serveur à partir du relevé réel des mouvements d’argent, des commandes, des inscriptions et des certificats. Rien n’est estimé.</p>';
    if (S.busy && !d) { box.innerHTML = head + chips + '<p class="admin-empty">Calcul en cours…</p>'; return; }
    if (S.err && !d) { box.innerHTML = head + chips + '<p class="admin-empty">Erreur : ' + esc(S.err) + '</p>'; return; }
    if (!d) { box.innerHTML = head + chips; return; }
    var cards = '<div class="stats-cards" role="group" aria-label="Choisir le chiffre à dessiner">' + METRICS.map(function (x) {
      var on = x.id === S.metric;
      return '<button type="button" class="stat-card stat-card-link" data-dsh-metric="' + x.id + '" aria-pressed="' + on + '" style="' + (on ? 'border-color:var(--ad-night);box-shadow:inset 0 0 0 1px var(--ad-night)' : '') + '"><span class="stat-value">' + esc(fmt(x, d.current[x.id])) + '</span><span class="stat-label">' + esc(x.label) + '</span><span class="stat-sub">' + esc(delta(d.current[x.id], d.previous[x.id])) + '</span></button>';
    }).join('') + '</div>';
    var warn = [];
    if (d.truncated && (d.truncated.transactions || d.truncated.orders || d.truncated.users || d.truncated.certificates)) warn.push('Beaucoup d’activité : la lecture est limitée aux données les plus récentes (la comparaison avec la période précédente peut être incomplète). Choisis une période plus courte pour des chiffres complets.');
    var chart = '<div class="order-box" style="margin-top:14px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b style="color:var(--ad-night)">' + esc(m.label) + '</b><span class="muted small">' + esc(per.text) + '</span></div>' +
      '<div id="admin-dash-read" role="status" aria-live="polite" class="muted small" style="margin:6px 0 8px">' + readout(d, m) + '</div>' +
      (S.table ? tableHtml(d.series, m) : chartSvg(d.series, m)) +
      '<div style="margin-top:8px"><button type="button" class="btn btn-outline btn-sm" data-dsh-table="1">' + (S.table ? 'Voir la courbe' : 'Voir en tableau') + '</button></div></div>';
    var svc = '<div class="order-box" style="margin-top:14px"><b style="color:var(--ad-night)">Argent dépensé par service</b><p class="muted small" style="margin:4px 0 12px">Achats des membres sur la période, remboursements déduits.</p>' + servicesHtml(d) + '</div>';
    var foot = '<p class="muted small" style="margin-top:10px">Période : du ' + esc(new Date(d.since).toLocaleDateString('fr-FR')) + ' au ' + esc(new Date(d.until).toLocaleDateString('fr-FR')) + '. Les revenus de la plateforme sont ce qui arrive sur le compte administrateur (commandes, domaines, cours, commissions…).</p>';
    box.innerHTML = head + chips + warn.map(function (w) { return '<p class="adm-fin-alert">' + esc(w) + '</p>'; }).join('') + cards + chart + svc + foot;
  }

  function load(force) {
    var key = S.period, hit = S.cache[key];
    if (!force && hit && Date.now() - hit.t < TTL) { S.data = hit.d; S.err = ''; S.sel = -1; paint(); return Promise.resolve(); }
    S.busy = true; S.err = ''; if (!S.data) paint();
    return call(key).then(function (d) {
      S.cache[key] = { t: Date.now(), d: d };
      if (key === S.period) { S.data = d; S.sel = -1; }
    }).catch(function (e) { S.err = e && e.message ? e.message : 'Erreur'; if (key === S.period) S.data = null; })
      .then(function () { S.busy = false; paint(); });
  }

  function onClick(ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var box = document.getElementById('admin-dash-box'); if (!box || !box.contains(t)) return;
    var b;
    if ((b = t.closest('[data-dsh-period]'))) { S.period = b.getAttribute('data-dsh-period'); S.data = (S.cache[S.period] || {}).d || null; S.sel = -1; load(false); return; }
    if ((b = t.closest('[data-dsh-metric]'))) { S.metric = b.getAttribute('data-dsh-metric'); S.sel = -1; paint(); return; }
    if ((b = t.closest('[data-dsh-bar]'))) { var i = parseInt(b.getAttribute('data-dsh-bar'), 10); S.sel = S.sel === i ? -1 : i; paint(); return; }
    if (t.closest('[data-dsh-table]')) { S.table = !S.table; paint(); return; }
    if (t.closest('[data-dsh-refresh]')) { S.cache = {}; load(true); }
  }
  document.addEventListener('click', onClick);

  window.loadDashAdmin = function () { return load(false); };
  window.CNAdminDash = { chartSvg: chartSvg, niceMax: niceMax, delta: delta, dayLabel: dayLabel, METRICS: METRICS, PERIODS: PERIODS };
})();
