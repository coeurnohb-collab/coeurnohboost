/* =========================================================
   SERVICES & MARGES — onglet admin (gestion par service)
   Pour chaque service (plateforme › type) et chaque qualité (Standard / Premium / VIP) : fournisseur, ID, type, prix d'achat,
   prix de vente, bénéfice et marge calculés EN DIRECT quand tu tapes, disponibilité, synchronisation, historique.
   - Prix de vente : validé avant envoi (nombre > 0, plafond), perte refusée sauf accord, point de sauvegarde avant, relecture après.
   - Prix fournisseur : lu en direct chez MoreThanPanel. Tu peux taper un autre chiffre pour SIMULER la marge ; il n'est gardé comme
     coût de référence que si le fournisseur ne donne aucun prix.
   - ID : tester avant d'enregistrer (existe ? bon service ? marge ?), jamais de remplacement automatique.
   - Comparaison Standard / Premium / VIP : montrée AVANT le conseil, à partir des données réelles et de tes commandes.
   - Catalogue du fournisseur (API officielle) : recherche, catégories, lien direct vers morethanpanel.com.
   - Brouillon : ce que tu tapes est gardé sur cet appareil tant que ce n'est pas enregistré (aucune perte si tu quittes la page).
   Toutes les données viennent du serveur (api/_lib/service-manager.js) ; les commandes et les soldes ne sont jamais modifiés ici.
   ========================================================= */
(function () {
  'use strict';
  var Q = ['standard', 'premium', 'vip'], QN = { standard: 'Standard', premium: 'Premium', vip: 'VIP' };
  var ST = {
    ok: { t: 'Disponible', c: 'ok' }, thin: { t: 'Marge fine', c: 'warn' }, mismatch: { t: 'ID à vérifier', c: 'warn' }, loss: { t: 'Vente à perte', c: 'bad' },
    absent: { t: 'ID introuvable', c: 'bad' }, none: { t: 'Sans ID', c: 'bad' }, unchecked: { t: 'Non vérifié', c: 'mute' }
  };
  var DRAFT_KEY = 'cn_sv_drafts_v1', DRAFT_DAYS = 7;
  var S = { platform: '', data: null, err: '', loading: false, view: 'services', drafts: {}, cardMsg: {}, test: {}, cmp: null, cat: null, stats: null, log: null, msg: '', ind: { s: 'ok', t: '' }, focus: '', filter: '', pilot: { data: null, loading: false, running: false, err: '', msg: '' }, maint: { data: null, loading: false, busy: false, err: '', msg: '' }, care: { data: null, loading: false, busy: false, err: '', msg: '' } };

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(n, d) { return (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function call(op, extra) { return window.adminManageCall(null, null, op, extra || {}); }
  function hhmm(t) { var d = t ? new Date(t) : new Date(); return isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function when(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function ago(iso) {
    var t = Date.parse(iso); if (!t) return 'jamais';
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min';
    var h = Math.round(m / 60); if (h < 48) return 'il y a ' + h + ' h';
    return 'il y a ' + Math.round(h / 24) + ' jours';
  }
  /* Nombre saisi (virgule acceptée). NaN si ce n'est pas un vrai nombre positif : jamais de repli silencieux. */
  function parseNum(s) { var t = String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function fmtIn(n) { return n === null || n === undefined || !isFinite(n) ? '' : String(Math.round(n * 10000) / 10000).replace('.', ','); }
  function money(n) { return nf(n, 2) + ' $'; }

  /* ---------- identité des plateformes (couleurs pleines, sans dégradé) — utilisable aussi par les autres pages admin ---------- */
  function plat(pid) { try { var l = typeof PLATFORMS !== 'undefined' ? PLATFORMS : []; for (var i = 0; i < l.length; i++) if (l[i].id === pid) return l[i]; } catch (e) { /* catalogue absent */ } return null; }
  function icon(pid) { try { return typeof ICONS !== 'undefined' && ICONS[pid] ? ICONS[pid] : ''; } catch (e) { return ''; } }
  function brandHeader(pid, title, sub) {
    var p = plat(pid);
    if (!p) return '<div class="sv-brand sv-brand-plain"><div><div class="sv-brand-t">' + esc(title || '') + '</div>' + (sub ? '<div class="sv-brand-s">' + esc(sub) + '</div>' : '') + '</div></div>';
    var fg = p.dark ? '#111111' : '#ffffff';
    return '<div class="sv-brand" data-brand="' + esc(pid) + '" style="background:' + esc(p.bg) + ';color:' + fg + '"><span class="sv-brand-ic" style="color:' + fg + '">' + icon(pid) + '</span><div><div class="sv-brand-t">' + esc(title || p.name) + '</div>' + (sub ? '<div class="sv-brand-s">' + esc(sub) + '</div>' : '') + '</div></div>';
  }
  function brandDot(pid) { var p = plat(pid); return p ? '<span class="sv-dot" style="background:' + esc(p.bg) + '"></span>' : ''; }
  window.CNBrand = { header: brandHeader, dot: brandDot, color: function (pid) { var p = plat(pid); return p ? p.bg : '#28374f'; } };

  /* ---------- fenêtres DANS la page (confirm / alert du navigateur : un téléphone peut les bloquer et répondre « non » sans rien montrer) ---------- */
  var dlgState = null, dlgSeq = 0;
  function lineBreaks(t) { return esc(t).replace(/\n/g, '<br>'); }
  function closeDlg(val) {
    var d = dlgState; if (!d) return; dlgState = null;
    document.removeEventListener('keydown', d.onKey, true);
    if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
    document.body.style.overflow = d.prevOverflow;
    if (d.prevFocus && d.prevFocus.focus) { try { d.prevFocus.focus(); } catch (e) { /* élément disparu */ } }
    d.resolve(val);
  }
  /* o = { title, html | text, ok, cancel (false = pas de bouton annuler), danger, kind } → Promise<boolean> */
  function openDlg(o) {
    return new Promise(function (resolve) {
      if (dlgState) closeDlg(false);
      var id = 'cn-dlg-t' + (++dlgSeq), ov = document.createElement('div');
      ov.className = 'cn-dlg-ov';
      var body = o.html !== undefined ? o.html : '<p>' + lineBreaks(o.text || '') + '</p>';
      ov.innerHTML = '<div class="cn-dlg ' + (o.kind ? esc(o.kind) : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + id + '"><h3 id="' + id + '">' + esc(o.title || '') + '</h3><div class="cn-dlg-b">' + body + '</div>' +
        '<div class="cn-dlg-f">' + (o.cancel === false ? '' : '<button type="button" class="btn btn-outline" data-dlg="0">' + esc(o.cancelText || 'Annuler') + '</button>') + '<button type="button" class="btn ' + (o.danger ? 'cn-danger' : 'btn-primary') + '" data-dlg="1">' + esc(o.ok || 'OK') + '</button></div></div>';
      var st = { el: ov, resolve: resolve, prevFocus: document.activeElement, prevOverflow: document.body.style.overflow };
      st.onKey = function (ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeDlg(false); }
        else if (ev.key === 'Tab') {
          var f = ov.querySelectorAll('button,a[href]'); if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
          else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }
      };
      ov.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('[data-dlg]') : null;
        if (b) { closeDlg(b.getAttribute('data-dlg') === '1'); return; }
        if (ev.target === ov && o.cancel !== false) closeDlg(false);
      });
      dlgState = st; document.body.appendChild(ov); document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', st.onKey, true);
      var target = ov.querySelector(o.danger ? '[data-dlg="0"]' : '[data-dlg="1"]') || ov.querySelector('button'); if (target) target.focus();
    });
  }
  function askText(text, ok, title) { return openDlg({ title: title || 'Confirmer', text: text, ok: ok || 'Confirmer' }); }
  function noteText(text, title, kind) { return openDlg({ title: title || 'Information', text: text, ok: 'OK', cancel: false, kind: kind || '' }); }
  window.cnDialog = { ask: openDlg, notice: function (o) { o = o || {}; return openDlg({ title: o.title || 'Information', html: o.html, text: o.text, ok: o.ok || 'OK', cancel: false, kind: o.kind }); }, close: function () { closeDlg(false); } };

  /* ---------- aperçu d'un changement de prix : ancien prix, nouveau prix, prix chez MoreThanPanel, bénéfice ---------- */
  function pctTxt(p) { return p === null || p === undefined ? '' : (p >= 0 ? '+' : '−') + nf(Math.abs(p), p % 1 ? 1 : 0) + ' %'; }
  function priceLinesHtml(pv) {
    var out = pv.lines.map(function (l) {
      var cost = l.rate === null ? '<b class="mute">indisponible</b>' : '<b>' + money(l.rate) + '</b>';
      var gain = l.rate === null ? '<b class="mute">non calculable</b>' : '<b class="' + (l.loss ? 'bad' : (l.marginPct < 15 ? 'warn' : 'ok')) + '">' + (l.profit1k >= 0 ? '+' : '−') + nf(Math.abs(l.profit1k), 2) + ' $ (' + nf(l.marginPct, 1) + ' %)</b>';
      return '<div class="cn-pl' + (l.loss ? ' loss' : '') + '"><div class="cn-pl-h"><b>' + esc(l.label) + ' · ' + esc(l.qualityName) + '</b><span class="cn-pct ' + (l.to >= l.from ? 'up' : 'down') + '">' + esc(pctTxt(l.pct)) + '</span></div>' +
        '<div class="cn-pl-g"><span>Ancien prix</span><b>' + money(l.from) + '</b><span>Nouveau prix</span><b>' + money(l.to) + '</b><span>Prix chez MoreThanPanel</span>' + cost + '<span>Ton bénéfice (pour 1000)</span>' + gain + '</div>' +
        (l.loss ? '<div class="cn-pl-w">Tu vendrais moins cher que ce que le fournisseur te facture : chaque vente ferait perdre de l’argent.</div>' : '') + '</div>';
    }).join('');
    return out;
  }
  function syncNote(pv) {
    var u = pv.provider ? 'https://morethanpanel.com/' : 'https://morethanpanel.com/';
    var s = pv.sync || {}, t = s.source === 'live' ? 'Prix MoreThanPanel lus en direct à ' + hhmm(s.at) + '.' : s.source === 'snapshot' ? 'MoreThanPanel ne répond pas : prix de la dernière lecture (' + ago(s.at) + ').' : 'MoreThanPanel ne répond pas : son prix n’a pas pu être lu.';
    return '<p class="cn-dlg-n ' + (s.source === 'live' ? '' : 'warn') + '">' + esc(t) + ' <a href="' + u + '" target="_blank" rel="noopener noreferrer">Ouvrir MoreThanPanel</a></p>';
  }
  /* Demande au serveur l'aperçu puis affiche la fenêtre. Renvoie { ok, acceptLoss } (ok=false si annulé). Si l'aperçu est impossible, la fenêtre le dit et montre quand même ancien → nouveau. */
  function askPriceChange(platform, items, opts) {
    opts = opts || {};
    return call('sm_preview_prices', { platform: platform, items: items }).then(function (pv) { return pv; }, function (e) {
      var lines = [];
      (opts.fallback || []).forEach(function (l) { lines.push({ label: l.label, qualityName: l.qualityName, from: l.from, to: l.to, pct: l.from > 0 ? Math.round((l.to - l.from) / l.from * 1000) / 10 : null, rate: null, profit1k: null, marginPct: null, loss: false }); });
      return { success: true, lines: lines, losses: 0, unchanged: !lines.length, sync: { source: 'none' }, warnings: ['Le prix chez MoreThanPanel n’a pas pu être chargé (' + (e.message || 'erreur') + '). Tu peux enregistrer quand même : le serveur revérifie.'], failed: true };
    }).then(function (pv) {
      if (pv.unchanged) return { ok: false, unchanged: true, preview: pv };
      var warn = (pv.warnings || []).filter(function (w) { return !/ne répond pas/.test(w); });
      var html = '<p class="cn-dlg-n">Les prochains clients paieront ces prix. Un point de sauvegarde est pris avant (retour possible dans Automatisation › Historique des tarifs).</p>' + syncNote(pv) + priceLinesHtml(pv) +
        (warn.length ? '<ul class="cn-dlg-w">' + warn.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '');
      return openDlg({ title: opts.title || 'Enregistrer ces prix ?', html: html, ok: pv.losses ? 'Enregistrer malgré la perte' : 'Enregistrer ces prix', danger: pv.losses > 0, kind: 'cn-wide' }).then(function (ok) { return { ok: ok, acceptLoss: ok && pv.losses > 0, preview: pv }; });
    });
  }
  window.cnAskPriceChange = askPriceChange;

  /* ---------- brouillons gardés sur l'appareil ---------- */
  function loadDrafts() {
    try {
      var raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}'), now = Date.now();
      Object.keys(raw).forEach(function (k) { if (raw[k] && raw[k].at && now - raw[k].at < DRAFT_DAYS * 86400000) S.drafts[k] = raw[k]; });
    } catch (e) { /* stockage indisponible : brouillons en mémoire seulement */ }
  }
  function saveDrafts() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(S.drafts)); } catch (e) { /* facultatif */ } }
  function dkey(type) { return S.platform + '|' + type; }
  function draftOf(type, q) { var d = S.drafts[dkey(type)]; return d && d[q] ? d[q] : {}; }
  function setDraft(type, q, field, val) {
    var k = dkey(type), d = S.drafts[k] || (S.drafts[k] = { at: Date.now() });
    d[q] = d[q] || {}; d[q][field] = val; d.at = Date.now(); saveDrafts();
  }
  function clearDraft(type) { delete S.drafts[dkey(type)]; saveDrafts(); }
  function rowOf(type) { var rows = (S.data && S.data.rows) || []; for (var i = 0; i < rows.length; i++) if (rows[i].type === type) return rows[i]; return null; }
  /* Un prix a été modifié (ou est faux) par rapport à ce qui est enregistré ? */
  function priceDirty(type) {
    var r = rowOf(type), d = S.drafts[dkey(type)]; if (!r || !d) return false;
    return Q.some(function (q) { var x = d[q]; if (!x || x.sell === undefined) return false; var v = parseNum(x.sell); return isNaN(v) || Math.abs(v - r.qualities[q].sell1k) >= 0.00005; });
  }
  function dirtyCount() {
    var n = 0; Object.keys(S.drafts).forEach(function (k) {
      var a = k.split('|'); if (a[0] !== S.platform || !S.data) return;
      if (priceDirty(a[1])) n++;
    }); return n;
  }
  window.addEventListener('beforeunload', function (e) { if (dirtyCount() > 0) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- indicateur d'enregistrement ---------- */
  function setInd(s, t) {
    S.ind = { s: s, t: t || '' };
    var el = document.getElementById('sv-ind'); if (el) { el.className = 'sv-ind ' + s; el.textContent = indText(); }
  }
  function indText() {
    var n = dirtyCount();
    if (S.ind.s === 'saving') return 'Enregistrement…';
    if (S.ind.s === 'error') return 'Erreur : ' + S.ind.t;
    if (n > 0) return n + ' service' + (n > 1 ? 's' : '') + ' avec des modifications non enregistrées';
    if (S.ind.s === 'saved') return 'Enregistré à ' + S.ind.t;
    return 'Tout est enregistré';
  }
  function refreshInd() { var el = document.getElementById('sv-ind'); if (!el) return; var n = dirtyCount(); el.className = 'sv-ind ' + (S.ind.s === 'saving' ? 'saving' : S.ind.s === 'error' ? 'error' : n > 0 ? 'draft' : S.ind.s); el.textContent = indText(); }

  /* ---------- calcul en direct : « 5 $ → 8 $ = 3 $ » ---------- */
  function calc(cost, sell, fee) {
    if (isNaN(sell) || sell <= 0) return { c: 'bad', h: 'Prix de vente invalide : tape un nombre supérieur à 0 (exemple 8,50).' };
    if (sell > 1000) return { c: 'bad', h: 'Prix trop élevé (maximum 1 000 $ pour 1000). Vérifie le nombre de zéros.' };
    if (cost === null || isNaN(cost)) return { c: 'mute', h: 'Prix fournisseur inconnu : la marge ne peut pas être calculée.' };
    var p = sell - cost, m = p / sell * 100, sign = p >= 0 ? '+' : '−';
    var h = money(cost) + ' → ' + money(sell) + ' = <b>' + sign + nf(Math.abs(p), 2) + ' $</b> de bénéfice par 1000 (marge ' + nf(m, 1) + ' %)';
    if (fee > 0) h += ' · après frais de paiement (' + nf(fee, 1) + ' %) : ' + nf(p - sell * fee / 100, 2) + ' $';
    h += '<br><span class="muted">Effet : une commande de 1 000 rapporte ' + nf(p, 2) + ' $, de 10 000 ' + nf(p * 10, 2) + ' $.</span>';
    if (p <= 0) return { c: 'bad', h: h + '<br><b>Vente à perte : chaque commande fait perdre de l’argent.</b>' };
    if (m < 15) return { c: 'warn', h: h + '<br>Marge fine (moins de 15 %).' };
    return { c: 'ok', h: h };
  }

  /* ---------- affichage ---------- */
  function syncLine(d) {
    var s = d.sync, p = d.provider, txt;
    if (s.source === 'live') txt = 'Synchronisé en direct (' + nf(s.total, 0) + ' services lus chez le fournisseur à ' + hhmm(s.at) + ').';
    else if (s.source === 'snapshot') txt = 'Le fournisseur ne répond pas : affichage de la dernière lecture (' + ago(s.at) + '). ' + esc(s.error);
    else txt = 'Jamais synchronisé : ' + esc(s.error || 'le fournisseur ne répond pas') + '.';
    var key = p.keyConfigured ? '' : '<p class="adm-fin-alert" style="border-color:#c0392b">La clé <code>MTP_API_KEY</code> n’est pas réglée sur Vercel : les prix fournisseur ne peuvent pas être lus.</p>';
    return '<p class="small ' + (s.source === 'live' ? '' : 'sv-warn') + '" style="margin:6px 0 0">' + txt + '</p>' + key;
  }
  function headHtml(d) {
    var p = d.provider;
    return '<div class="order-box sv-top"><div class="pw-head"><div><h3 style="margin:0">Services &amp; marges</h3><p class="muted small" style="margin:4px 0 0">Fournisseur : <b>' + esc(p.name) + '</b> · prix d’achat, prix de vente et bénéfice de chaque service, au même endroit.</p></div>' +
      '<span class="sv-ind ' + esc(S.ind.s) + '" id="sv-ind" role="status" aria-live="polite">' + esc(indText()) + '</span></div>' + syncLine(d) +
      pilotBanner() + '<div class="sv-actions"><a class="btn btn-outline btn-sm" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">Ouvrir MoreThanPanel</a>' +
      '<button type="button" class="btn btn-outline btn-sm" data-sv-view="catalog">Catalogue du fournisseur</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-sv-refresh="1"' + (S.loading ? ' disabled' : '') + '>' + (S.loading ? 'Actualisation…' : 'Actualiser en direct') + '</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-sv-go="automation">Alertes du fournisseur</button></div>' +
      '<p class="muted small" style="margin:6px 0 0">Les ID et les prix viennent de l’API officielle de MoreThanPanel (<code>' + esc(p.api) + '</code>). Sur le site, connecte-toi puis ouvre « Services » pour voir la même liste.</p></div>';
  }
  function tabsHtml() {
    var v = S.view, items = [['services', 'Services'], ['pilot', 'Pilote auto'], ['maint', 'Maintenance'], ['care', 'Santé des services'], ['catalog', 'Catalogue fournisseur'], ['stats', 'Rentabilité'], ['log', 'Historique']];
    return '<div class="adm-chips" role="group" aria-label="Section">' + items.map(function (x) { return '<button type="button" class="adm-chip' + (v === x[0] ? ' on' : '') + '" data-sv-view="' + x[0] + '" aria-pressed="' + (v === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function chipsHtml(d) {
    return '<div class="adm-chips" role="group" aria-label="Plateforme">' + d.platforms.map(function (p) {
      var flag = p.problems ? ' · ' + p.problems + ' à régler' : '';
      return '<button type="button" class="adm-chip' + (p.id === d.platform ? ' on' : '') + '" data-sv-plat="' + esc(p.id) + '" aria-pressed="' + (p.id === d.platform) + '">' + brandDot(p.id) + esc(p.name) + esc(flag) + '</button>';
    }).join('') + '</div>';
  }
  var FILTERS = { none: 'sans ID', absent: 'ID introuvables', loss: 'à perte', check: 'à vérifier' };
  function matchesFilter(r, f) {
    if (!f) return true;
    return Q.some(function (q) {
      var st = r.qualities[q] && r.qualities[q].status;
      return f === 'check' ? (st === 'mismatch' || st === 'thin') : st === f;
    });
  }
  function summaryHtml(d) {
    var pl = null; d.platforms.forEach(function (p) { if (p.id === d.platform) pl = p; });
    var c = pl ? pl.counts : {};
    /* Chaque case est un bouton : un appui n'affiche que les services concernés (un second appui, ou « Tout afficher », revient à la liste complète). */
    function k(n, label, bad, key) {
      return '<button type="button" class="pw-kpi sv-kpi-btn' + (bad && n ? ' bad' : '') + (S.filter === key ? ' on' : '') + '" data-sv-filter="' + key + '" aria-pressed="' + (S.filter === key) + '"' + (n ? '' : ' aria-disabled="true"') + '><b>' + nf(n, 0) + '</b><span>' + esc(label) + '</span></button>';
    }
    return '<div class="pw-kpis">' + k(c.none || 0, FILTERS.none, true, 'none') + k(c.absent || 0, FILTERS.absent, true, 'absent') + k(c.loss || 0, FILTERS.loss, true, 'loss') + k((c.mismatch || 0) + (c.thin || 0), FILTERS.check, false, 'check') + '</div>';
  }
  function histLine(h) {
    if (!h) return '<span class="muted">Aucune commande avec cet ID (90 jours) : qualité réelle non mesurée.</span>';
    var s = h.orders + ' commande' + (h.orders > 1 ? 's' : '') + ' · ' + nf(h.refundPct, 1) + ' % remboursées';
    if (!h.enough) return s + ' <span class="muted">(trop peu pour juger)</span>';
    return s + ' · risque <b class="sv-risk ' + esc(h.risk) + '">' + esc(h.risk) + '</b>' + (h.realMarginPct !== null && h.realMarginPct !== undefined ? ' · marge réelle ' + nf(h.realMarginPct, 1) + ' %' : '');
  }
  function testHtml(type, q) {
    var t = S.test[dkey(type) + '|' + q]; if (!t) return '';
    if (t.loading) return '<div class="sv-test"><span class="muted small">Test en cours chez MoreThanPanel…</span></div>';
    if (t.err) return '<div class="sv-test bad"><b>Test impossible.</b> ' + esc(t.err) + '</div>';
    var r = t.data;
    if (!r.exists) return '<div class="sv-test bad"><b>' + esc(r.message) + '</b></div>';
    var cur = rowOf(type) && rowOf(type).qualities[q].id;
    var warn = [];
    if (r.match && r.match.mismatch) r.match.notes.forEach(function (x) { warn.push(x); });
    if (!r.fits) warn.push('Ton catalogue propose des quantités que ce service n’accepte pas.');
    var mg = (r.margins || []).map(function (m) { return '<span class="pw-mini' + (m.loss ? ' bad' : '') + '">' + esc(m.qualityName) + ' ' + (m.marginPct === null ? '—' : nf(m.marginPct, 0) + ' %') + '</span>'; }).join('');
    var same = String(cur) === String(r.id);
    return '<div class="sv-test ' + (warn.length ? 'warn' : 'ok') + '"><div><b>' + esc(r.name) + '</b></div><div class="muted small">' + esc(r.category) + '</div>' +
      '<div class="small">ID <b>' + esc(r.id) + '</b> · coût <b>' + money(r.rate) + '</b> pour 1000 · quantités ' + nf(r.min, 0) + ' à ' + nf(r.max, 0) + ' · recharge ' + (r.refill ? 'oui' : 'non') + ' · annulation ' + (r.cancel ? 'oui' : 'non') + '</div>' +
      (warn.length ? '<div class="small pw-neg">' + esc(warn.join(' ')) + '</div>' : '<div class="small">Le nom correspond bien à cette plateforme et à ce type.</div>') +
      (mg ? '<div class="small" style="margin:4px 0">Marge avec tes prix : ' + mg + '</div>' : '') +
      '<div class="small">' + histLine(r.history) + '</div>' +
      (same ? '<div class="small muted" style="margin-top:6px">C’est l’ID actuellement utilisé.</div>' : '<div style="margin-top:6px"><button type="button" class="btn btn-primary btn-sm" data-sv-replace="' + esc(type + '|' + q + '|' + r.id) + '">Remplacer l’ID ' + (cur === null ? '(aucun)' : esc(cur)) + ' par ' + esc(r.id) + '</button></div>') + '</div>';
  }
  function slotHtml(r, q, fee) {
    var s = r.qualities[q], dr = draftOf(r.type, q), st = ST[s.status] || ST.unchecked;
    var sellVal = dr.sell !== undefined ? dr.sell : fmtIn(s.sell1k);
    var costVal = dr.cost !== undefined ? dr.cost : fmtIn(s.cost1k);
    var idVal = dr.id !== undefined ? dr.id : (s.id === null ? '' : String(s.id));
    var src = s.costSource === 'live' ? 'lu en direct' : s.costSource === 'snapshot' ? 'dernière lecture' : s.costSource === 'manual' ? 'coût saisi à la main' : 'inconnu';
    var meta = [];
    if (s.pmin !== null || s.pmax !== null) meta.push('quantités fournisseur ' + (s.pmin === null ? '?' : nf(s.pmin, 0)) + ' à ' + (s.pmax === null ? '?' : nf(s.pmax, 0)));
    if (s.id !== null && s.status !== 'absent' && s.status !== 'unchecked') meta.push('recharge ' + (s.refill ? 'oui' : 'non') + ' · annulation ' + (s.cancel ? 'oui' : 'non'));
    var sync = s.sync === 'live' ? 'synchronisé en direct' : s.sync === 'snapshot' ? 'dernière lecture enregistrée' : 'jamais synchronisé';
    var rc = s.rateChanged ? '<div class="small pw-neg">Le fournisseur a changé son prix depuis la dernière vérification : ' + money(s.rateChanged.from) + ' → ' + money(s.rateChanged.to) + '.</div>' : '';
    var idBlock = s.id === null
      ? '<button type="button" class="btn btn-outline btn-sm sv-noid" data-sv-cmp="' + esc(r.type + '|' + q) + '">Sans ID : trouver un ID</button>'
      : '<span class="sv-id">ID <b>' + esc(s.id) + '</b></span> <button type="button" class="btn btn-outline btn-sm" data-sv-copy="' + esc(s.id) + '" aria-label="Copier l’ID ' + esc(s.id) + '">Copier</button>';
    var keep = (s.costSource === null || s.costSource === 'manual') ? '<button type="button" class="btn btn-outline btn-sm" data-sv-keepcost="' + esc(r.type + '|' + q) + '">Garder ce coût comme référence</button>' : '';
    return '<div class="sv-slot ' + st.c + '" data-t="' + esc(r.type) + '" data-q="' + q + '">' +
      '<div class="sv-slot-h"><b>' + QN[q] + '</b><span class="sv-pill ' + st.c + '">' + esc(st.t) + '</span></div>' +
      '<div class="small">Fournisseur : ' + esc(S.data.provider.name) + ' · ' + idBlock + ' · type ' + esc(r.type) + '</div>' +
      (s.name ? '<div class="muted small sv-nm">' + esc(s.name) + (s.category ? ' — ' + esc(s.category) : '') + '</div>' : '') +
      '<div class="small sv-stx">' + esc(s.statusText) + '</div>' + rc +
      '<div class="sv-ids"><label class="sv-f"><span>ID fournisseur</span><input type="text" inputmode="numeric" maxlength="9" autocomplete="off" data-sv-in="id" value="' + esc(idVal) + '" placeholder="ID"></label>' +
      '<button type="button" class="btn btn-outline btn-sm" data-sv-test="' + esc(r.type + '|' + q) + '">Tester</button><button type="button" class="btn btn-outline btn-sm" data-sv-cmp="' + esc(r.type + '|' + q) + '">Comparer</button></div>' +
      testHtml(r.type, q) +
      '<div class="sv-fields"><label class="sv-f"><span>Prix fournisseur ($ / 1000)</span><input type="text" inputmode="decimal" autocomplete="off" data-sv-in="cost" data-live="' + (s.costSource === 'live' || s.costSource === 'snapshot' ? s.cost1k : '') + '" value="' + esc(costVal) + '" placeholder="inconnu"></label>' +
      '<label class="sv-f"><span>Prix de vente ($ / 1000)</span><input type="text" inputmode="decimal" autocomplete="off" data-sv-in="sell" data-orig="' + s.sell1k + '" value="' + esc(sellVal) + '"></label></div>' +
      '<div class="sv-src muted small">Prix fournisseur : ' + esc(src) + '</div>' +
      '<div class="sv-calc" data-calc data-fee="' + (d_fee()) + '"></div><div class="sv-sim small" data-sim></div>' + keep +
      (meta.length ? '<div class="muted small sv-meta">' + esc(meta.join(' · ')) + ' · ' + esc(sync) + '</div>' : '<div class="muted small sv-meta">' + esc(sync) + '</div>') +
      '<div class="small sv-hist">' + (s.id === null ? '' : histLine(s.history)) + '</div></div>';
  }
  function d_fee() { return S.data && S.data.settings ? S.data.settings.feePct : 0; }
  function cardHtml(r) {
    var fee = d_fee(), msg = S.cardMsg[dkey(r.type)] || null, dirty = priceDirty(r.type);
    var head = '<div class="sv-card-h"><div><b>' + esc(r.label) + '</b> <span class="muted small">type « ' + esc(r.type) + ' » · quantités vendues ' + nf(r.min, 0) + ' à ' + nf(r.max, 0) + '</span></div>' + (r.sharedId ? '<span class="tm-chip">même ID pour les 3 qualités</span>' : '') + '</div>';
    var grid = '<div class="sv-grid">' + Q.map(function (q) { return slotHtml(r, q, fee); }).join('') + '</div>';
    var state = msg ? '<p class="sv-cstate ' + esc(msg.c) + '" role="status">' + esc(msg.t) + '</p>' : (dirty ? '<p class="sv-cstate draft" role="status">Modifications non enregistrées (gardées sur cet appareil).</p>' : '');
    var foot = '<div class="sv-foot">' + state + '<div class="sv-actions"><button type="button" class="btn btn-primary btn-sm" data-sv-save="' + esc(r.type) + '"' + (msg && msg.c === 'saving' ? ' disabled' : '') + '>' + (msg && msg.c === 'saving' ? 'Enregistrement…' : 'Enregistrer les prix de vente') + '</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-sv-cmp="' + esc(r.type + '|standard') + '">Comparer les services du fournisseur</button>' +
      '<a class="btn btn-outline btn-sm" href="' + esc(S.data.provider.url) + '" target="_blank" rel="noopener noreferrer">Voir sur MoreThanPanel</a>' +
      '<button type="button" class="btn btn-outline btn-sm" data-sv-view="log" data-sv-logtype="' + esc(r.type) + '">Historique</button>' +
      (dirty ? '<button type="button" class="btn btn-outline btn-sm" data-sv-reset="' + esc(r.type) + '">Annuler mes modifications</button>' : '') + '</div></div>';
    return '<div class="sv-card" id="sv-card-' + esc(r.type) + '">' + head + grid + foot + cmpHtml(r.type) + '</div>';
  }
  function rowsFiltered(d) { return d.rows.filter(function (r) { return matchesFilter(r, S.filter); }); }
  function filterBar(d) {
    if (!S.filter) return '';
    var n = rowsFiltered(d).length;
    return '<div class="sv-actions" role="status"><span class="small"><b>Filtre :</b> ' + esc(FILTERS[S.filter] || '') + ' — ' + n + ' service' + (n > 1 ? 's' : '') + '</span><button type="button" class="btn btn-outline btn-sm" data-sv-filter="">Tout afficher</button></div>' + (n ? '' : '<p class="admin-empty">Aucun service dans ce cas : tout est en ordre.</p>');
  }
  function servicesView(d) {
    var pl = null; d.platforms.forEach(function (p) { if (p.id === d.platform) pl = p; });
    return chipsHtml(d) + brandHeader(d.platform, (pl ? pl.name : d.platform) + ' — gestion des services', d.rows.length + ' service' + (d.rows.length > 1 ? 's' : '') + ' · Standard, Premium, VIP') + summaryHtml(d) +
      (S.msg ? '<p class="adm-fin-ok" role="status">' + esc(S.msg) + '</p>' : '') + filterBar(d) + rowsFiltered(d).map(cardHtml).join('') +
      '<p class="muted small">Prix et marges pour 1000 unités, en dollars. Coût fournisseur : prix réel lu chez MoreThanPanel. « Historique » : tes commandes des ' + d.history.days + ' derniers jours (' + nf(d.history.ordersRead, 0) + ' lues' + (d.history.truncated ? ', lecture limitée aux plus récentes' : '') + '). Les clients voient le nouveau prix à la prochaine ouverture de l’application.</p>';
  }

  /* ---------- comparaison ---------- */
  function hintLine(x) { var out = []; if (x.hints.good.length) out.push('Annoncé : ' + x.hints.good.join(', ')); if (x.hints.bad.length) out.push('<span class="pw-neg">Annoncé : ' + esc(x.hints.bad.join(', ')) + '</span>'); return out.join(' · '); }
  function candHtml(x, type) {
    var used = x.usedBy.map(function (q) { return '<span class="sv-pill ok">Actuel : ' + QN[q] + '</span>'; }).join(' ');
    var m = Q.map(function (q) { var v = x.margins[q]; return '<span class="pw-mini' + (v !== null && v <= 0 ? ' bad' : '') + '">' + QN[q] + ' ' + (v === null ? '—' : nf(v, 0) + ' %') + '</span>'; }).join('');
    var sc = Q.map(function (q) { return QN[q] + ' <b>' + x.scores[q] + '</b>'; }).join(' · ');
    var btns = Q.map(function (q) { var cur = x.usedBy.indexOf(q) >= 0; return '<button type="button" class="btn ' + (cur ? 'btn-outline' : 'btn-primary') + ' btn-sm" data-sv-use="' + esc(type + '|' + q + '|' + x.id) + '"' + (cur ? ' disabled' : '') + '>' + QN[q] + (cur ? ' (actuel)' : '') + '</button>'; }).join(' ');
    var warn = (x.match && (x.match.platform === 'other' || x.match.type === 'other')) ? '<div class="small pw-neg">' + esc(x.match.notes.join(' ')) + '</div>' : '';
    return '<div class="pw-cand"><div class="pw-cname">' + esc(x.name) + '</div><div class="muted small">' + esc(x.category) + '</div>' +
      '<div class="small">ID <b>' + esc(x.id) + '</b> · coût <b>' + money(x.rate) + '</b> pour 1000 · quantités ' + nf(x.min, 0) + ' à ' + nf(x.max, 0) + ' · recharge ' + (x.refill ? 'oui' : 'non') + ' · annulation ' + (x.cancel ? 'oui' : 'non') + '</div>' + (used ? '<div style="margin:4px 0">' + used + '</div>' : '') + warn +
      (!x.fits ? '<div class="small pw-neg">Ton catalogue propose des quantités que ce service n’accepte pas.</div>' : '') +
      (hintLine(x) ? '<div class="small muted">' + hintLine(x) + '</div>' : '') + '<div class="small">' + histLine(x.history) + '</div>' +
      '<div class="small" style="margin:4px 0">Marge avec tes prix : ' + m + '</div><div class="small muted">Note sur 100 : ' + sc + '</div><div class="pw-btns" style="margin-top:6px">Utiliser pour : ' + btns + '</div></div>';
  }
  function recHtml(d, type) {
    var out = '<h4 style="margin:14px 0 6px">Conseil, après la comparaison</h4><p class="muted small" style="margin:0 0 8px">Le meilleur n’est pas le plus cher : la note combine la marge avec tes prix, la recharge annoncée par l’API, ce que le nom annonce, et le taux de remboursement de TES commandes. Marge visée : ' + nf(d.targetMargin, 0) + ' %.</p>';
    Q.forEach(function (q) {
      var r = d.recommendation[q];
      if (!r) { out += '<div class="pw-card warn"><b>' + QN[q] + '</b> : aucun service convenable trouvé (tous font perdre de l’argent avec ton prix, ou ne correspondent pas à la plateforme).</div>'; return; }
      var cur = d.current.filter(function (c) { return c.quality === q; })[0], same = cur && String(cur.id) === String(r.id);
      out += '<div class="pw-card"><div><b>' + QN[q] + '</b> : ID <b>' + esc(r.id) + '</b> — ' + esc(r.name) + '</div><div class="small muted">Note ' + r.score + '/100 · confiance ' + esc(r.confidence) + ' · coût ' + money(r.rate) + (r.marginPct !== null ? ' · marge ' + nf(r.marginPct, 1) + ' %' : '') + '</div>' +
        '<ul class="pw-list">' + r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + r.caveats.map(function (x) { return '<li class="pw-neg">' + esc(x) + '</li>'; }).join('') + '</ul>' +
        (same ? '<div class="small muted">C’est déjà l’ID utilisé.</div>' : '<button type="button" class="btn btn-primary btn-sm" data-sv-use="' + esc(type + '|' + q + '|' + r.id) + '">Utiliser pour ' + QN[q] + '</button>') + '</div>';
    });
    return out + '<p class="muted small">' + esc(d.limits) + '</p>';
  }
  function cmpHtml(type) {
    var c = S.cmp; if (!c || c.type !== type) return '';
    var head = '<div class="sv-panel" id="sv-cmp"><div class="pw-head"><b>Comparaison des services du fournisseur</b><button type="button" class="btn btn-outline btn-sm" data-sv-cmpclose="1">Fermer</button></div>';
    if (c.loading) return head + '<p class="admin-empty">Lecture de la liste de MoreThanPanel et de tes commandes…</p></div>';
    if (c.err) return head + '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(c.err) + '</p></div>';
    var d = c.data, rows = d.rows.slice();
    var sorts = [['rate', 'Prix (le moins cher d’abord)'], ['standard', 'Note Standard'], ['premium', 'Note Premium'], ['vip', 'Note VIP']];
    rows.sort(c.sort === 'rate' ? function (a, b) { return a.rate - b.rate; } : function (a, b) { return b.scores[c.sort] - a.scores[c.sort] || a.rate - b.rate; });
    var show = rows.slice(0, c.show);
    var cur = d.current.map(function (x) { return QN[x.quality] + ' : ' + (x.id === null ? 'aucun ID' : 'ID ' + x.id) + ' (vendu ' + money(x.sell1k) + ')'; }).join(' · ');
    return head + '<p class="muted small" style="margin:4px 0 8px">' + esc(d.label) + ' — actuellement : ' + esc(cur) + '. ' + d.total + ' service(s) trouvé(s) chez le fournisseur, ' + d.shown + ' comparés.</p>' +
      '<div class="sv-ids"><label class="sv-f" style="flex:1"><span>Filtrer (mot du nom)</span><input type="search" id="sv-cmpq" maxlength="60" value="' + esc(c.q) + '" placeholder="refill, real…"></label><button type="button" class="btn btn-primary btn-sm" data-sv-cmpsearch="1">Chercher</button></div>' +
      '<label class="sv-f"><span>Trier par</span><select data-sv-cmpsort="1">' + sorts.map(function (s) { return '<option value="' + s[0] + '"' + (c.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label>' +
      '<h4 style="margin:12px 0 6px">Comparaison</h4>' + (show.length ? show.map(function (x) { return candHtml(x, type); }).join('') : '<p class="admin-empty">Aucun service trouvé : essaie un mot plus court.</p>') +
      (rows.length > show.length ? '<button type="button" class="btn btn-outline btn-sm" data-sv-cmpmore="1">Voir plus (' + (rows.length - show.length) + ')</button>' : '') + recHtml(d, type) + '</div>';
  }

  /* ---------- catalogue du fournisseur ---------- */
  function catalogView() {
    var c = S.cat || (S.cat = { q: '', category: '', sort: 'id', offset: 0, items: null, total: 0, categories: null, loading: false, err: '', use: null, test: null, providerTotal: 0 });
    var cats = c.categories ? '<label class="sv-f"><span>Catégorie</span><select data-sv-catcat="1"><option value="">Toutes</option>' + c.categories.map(function (x) { return '<option value="' + esc(x.name) + '"' + (c.category === x.name ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.count + ')</option>'; }).join('') + '</select></label>' : '';
    var form = '<div class="order-box"><h3 style="margin:0 0 4px">Catalogue de MoreThanPanel</h3><p class="muted small" style="margin:0 0 8px">Liste officielle lue par l’API : cherche un service, lis ses infos, puis utilise-le pour un service de ton catalogue. Rien n’est enregistré tant que tu ne confirmes pas.</p>' +
      '<div class="sv-ids"><label class="sv-f" style="flex:1"><span>Rechercher (nom, mot, numéro d’ID)</span><input type="search" id="sv-catq" maxlength="60" value="' + esc(c.q) + '" placeholder="tiktok followers refill"></label><button type="button" class="btn btn-primary btn-sm" data-sv-catsearch="1">Chercher</button></div>' + cats +
      '<label class="sv-f"><span>Trier par</span><select data-sv-catsort="1"><option value="id"' + (c.sort === 'id' ? ' selected' : '') + '>Numéro d’ID</option><option value="rate"' + (c.sort === 'rate' ? ' selected' : '') + '>Prix (le moins cher d’abord)</option></select></label>';
    var body;
    if (c.loading) body = '<p class="admin-empty">Lecture de la liste de MoreThanPanel…</p>';
    else if (c.err) body = '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(c.err) + '</p>';
    else if (!c.items) body = '<p class="muted small">Appuie sur « Chercher » pour voir les services.</p>';
    else if (!c.items.length) body = '<p class="admin-empty">Aucun service trouvé.</p>';
    else body = '<p class="muted small">' + nf(c.total, 0) + ' service(s) trouvé(s) sur ' + nf(c.providerTotal, 0) + '.</p>' + c.items.map(catItemHtml).join('') +
      '<div class="sv-actions">' + (c.offset > 0 ? '<button type="button" class="btn btn-outline btn-sm" data-sv-catpage="-1">Précédent</button>' : '') + (c.offset + c.items.length < c.total ? '<button type="button" class="btn btn-outline btn-sm" data-sv-catpage="1">Suivant</button>' : '') + '</div>';
    return form + body + '</div>';
  }
  function catItemHtml(it) {
    var used = it.usedBy.map(function (u) { return '<span class="sv-pill ok">' + esc(u.platformName + ' › ' + u.label + ' › ' + u.qualityName) + '</span>'; }).join(' ');
    var c = S.cat, open = c.use === it.id, panel = '';
    if (open) {
      var u = c.form || (c.form = { platform: S.platform || 'tiktok', type: '', quality: 'standard' });
      var pls = (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).filter(function (p) { return typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[p.id]; });
      var types = (typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[u.platform]) || [];
      if (!u.type || !types.some(function (t) { return t.type === u.type; })) u.type = types[0] ? types[0].type : '';
      panel = '<div class="sv-panel"><b class="small">Utiliser l’ID ' + esc(it.id) + ' pour :</b><div class="sv-fields">' +
        '<label class="sv-f"><span>Plateforme</span><select data-sv-use-f="platform">' + pls.map(function (p) { return '<option value="' + p.id + '"' + (p.id === u.platform ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="sv-f"><span>Service</span><select data-sv-use-f="type">' + types.map(function (t) { return '<option value="' + t.type + '"' + (t.type === u.type ? ' selected' : '') + '>' + esc(t.label) + '</option>'; }).join('') + '</select></label>' +
        '<label class="sv-f"><span>Qualité</span><select data-sv-use-f="quality">' + Q.map(function (q) { return '<option value="' + q + '"' + (q === u.quality ? ' selected' : '') + '>' + QN[q] + '</option>'; }).join('') + '</select></label></div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-sv-catcheck="' + esc(it.id) + '">Voir les infos avant de choisir</button>' + catTestHtml(it.id) + '</div>';
    }
    return '<div class="pw-cand"><div class="pw-cname">' + esc(it.name) + '</div><div class="muted small">' + esc(it.category) + '</div>' +
      '<div class="small">ID <b>' + esc(it.id) + '</b> · coût <b>' + (it.rate === null ? '?' : money(it.rate)) + '</b> pour 1000 · quantités ' + nf(it.min, 0) + ' à ' + nf(it.max, 0) + ' · recharge ' + (it.refill ? 'oui' : 'non') + ' · annulation ' + (it.cancel ? 'oui' : 'non') + '</div>' +
      (used ? '<div style="margin:4px 0">' + used + '</div>' : '') +
      '<div class="pw-btns" style="margin-top:6px"><button type="button" class="btn btn-outline btn-sm" data-sv-copy="' + esc(it.id) + '">Copier l’ID</button><button type="button" class="btn btn-primary btn-sm" data-sv-catuse="' + esc(it.id) + '">' + (open ? 'Fermer' : 'Utiliser pour…') + '</button></div>' + panel + '</div>';
  }
  function catTestHtml(id) {
    var t = S.cat && S.cat.test && S.cat.test.id === id ? S.cat.test : null; if (!t) return '';
    if (t.loading) return '<p class="muted small">Test en cours…</p>';
    if (t.err) return '<p class="pw-neg small">' + esc(t.err) + '</p>';
    var r = t.data, u = S.cat.form;
    var mg = (r.margins || []).map(function (m) { return '<span class="pw-mini' + (m.loss ? ' bad' : '') + '">' + esc(m.qualityName) + ' ' + (m.marginPct === null ? '—' : nf(m.marginPct, 0) + ' %') + '</span>'; }).join('');
    var warn = (r.match && r.match.mismatch ? r.match.notes.join(' ') : '') + (r.fits ? '' : ' Ton catalogue propose des quantités que ce service n’accepte pas.');
    return '<div class="sv-test ' + (warn.trim() ? 'warn' : 'ok') + '"><div class="small">Coût <b>' + money(r.rate) + '</b> pour 1000 · ' + (warn.trim() ? '<span class="pw-neg">' + esc(warn.trim()) + '</span>' : 'le nom correspond à la case choisie') + '</div><div class="small" style="margin:4px 0">Marge avec tes prix : ' + mg + '</div><div class="small">' + histLine(r.history) + '</div>' +
      '<div style="margin-top:6px"><button type="button" class="btn btn-primary btn-sm" data-sv-replace="' + esc(u.type + '|' + u.quality + '|' + id + '|' + u.platform) + '">Enregistrer cet ID pour ' + QN[u.quality] + '</button></div></div>';
  }

  /* ---------- rentabilité ---------- */
  function statsView() {
    var s = S.stats || (S.stats = { days: 30, data: null, loading: false, err: '' });
    var sel = '<div class="sv-ids"><label class="sv-f"><span>Période</span><select data-sv-statsdays="1">' + [7, 30, 90].map(function (n) { return '<option value="' + n + '"' + (s.days === n ? ' selected' : '') + '>' + n + ' derniers jours</option>'; }).join('') + '</select></label><button type="button" class="btn btn-outline btn-sm" data-sv-statsload="1">Actualiser</button></div>';
    var body;
    if (s.loading) body = '<p class="admin-empty">Calcul en cours…</p>';
    else if (s.err) body = '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(s.err) + '</p>';
    else if (!s.data) body = '';
    else {
      var d = s.data, t = d.totals;
      function k(v, label, bad) { return '<div class="pw-kpi' + (bad ? ' bad' : '') + '"><b>' + v + '</b><span>' + esc(label) + '</span></div>'; }
      var kp = '<div class="pw-kpis">' + k(nf(t.sales, 0), 'ventes (hors remboursées)') + k(t.availabilityPct === null ? '—' : nf(t.availabilityPct, 1) + ' %', 'commandes acceptées') + k(money(t.revenue), 'chiffre d’affaires') + k(t.profit === null ? '—' : money(t.profit), 'bénéfice réel (coût connu)', t.profit !== null && t.profit < 0) + '</div>';
      var extra = '<p class="small">' + (t.marginPct !== null ? 'Marge réelle : <b>' + nf(t.marginPct, 1) + ' %</b>. ' : '') + (t.feeEstimate !== null ? 'Frais de paiement estimés : ' + money(t.feeEstimate) + ' · bénéfice net estimé : <b>' + money(t.netProfit) + '</b>. ' : '') + nf(t.refunded, 0) + ' commande(s) remboursée(s). ' + nf(d.manualOrders, 0) + ' commande(s) traitée(s) à la main (hors tableau).</p>';
      var tbl = d.rows.length ? '<div class="adm-fin-scroll"><table class="adm-fin-table"><thead><tr><th>Service</th><th class="num">Ventes</th><th class="num">Acceptées</th><th class="num">Vendu / 1000</th><th class="num">Coût / 1000</th><th class="num">Bénéfice</th></tr></thead><tbody>' + d.rows.map(function (r) {
        return '<tr><td>' + esc(r.platform) + ' › ' + esc(r.service) + '<div class="muted small">' + esc(r.qualityName) + (r.refunded ? ' · ' + r.refunded + ' remboursée(s)' : '') + '</div></td><td class="num">' + r.sales + '</td><td class="num">' + (r.availabilityPct === null ? '—' : nf(r.availabilityPct, 0) + ' %') + '</td><td class="num">' + (r.sellPer1k === null ? '—' : nf(r.sellPer1k, 2)) + '</td><td class="num">' + (r.costPer1k === null ? '—' : nf(r.costPer1k, 2)) + '</td><td class="num">' + (r.profit === null ? '—' : '<b' + (r.profit < 0 ? ' class="pw-neg"' : '') + '>' + nf(r.profit, 2) + ' $</b>' + (r.marginPct !== null ? '<div class="muted small">' + nf(r.marginPct, 1) + ' %</div>' : '')) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="admin-empty">Aucune commande automatisée sur la période.</p>';
      body = kp + extra + tbl + '<p class="muted small">' + esc(d.note) + (d.truncated ? ' Lecture limitée aux ' + nf(d.read, 0) + ' commandes les plus récentes.' : '') + '</p>';
    }
    var cfg = S.data && S.data.settings ? S.data.settings : { feePct: 0, targetMargin: 30 };
    var set = '<div class="sv-panel"><b class="small">Réglages de calcul</b><div class="sv-fields"><label class="sv-f"><span>Frais de paiement estimés (%)</span><input type="text" inputmode="decimal" id="sv-fee" value="' + esc(fmtIn(cfg.feePct)) + '"></label><label class="sv-f"><span>Marge visée pour le conseil (%)</span><input type="text" inputmode="decimal" id="sv-tm" value="' + esc(fmtIn(cfg.targetMargin)) + '"></label></div><button type="button" class="btn btn-primary btn-sm" data-sv-settings="1">Enregistrer ces réglages</button><p class="muted small" style="margin:6px 0 0">Les frais de paiement ne sont pas enregistrés commande par commande : si tu règles un pourcentage ici, il sert à estimer le bénéfice net. À 0, rien n’est déduit.</p></div>';
    return '<div class="order-box"><h3 style="margin:0 0 4px">Rentabilité réelle</h3><p class="muted small" style="margin:0 0 8px">Chaque vente comparée à ce que le fournisseur t’a réellement facturé. Aucun chiffre n’est deviné : sans coût connu, la case reste vide.</p>' + sel + body + set + '</div>';
  }

  /* ---------- historique ---------- */
  function logView() {
    var l = S.log || (S.log = { field: '', all: false, type: '', items: null, loading: false, err: '' });
    var fields = [['', 'Tout'], ['price', 'Prix de vente'], ['id', 'ID fournisseur'], ['cost', 'Coût de référence'], ['settings', 'Réglages']];
    var ctl = '<div class="adm-chips">' + fields.map(function (f) { return '<button type="button" class="adm-chip' + (l.field === f[0] ? ' on' : '') + '" data-sv-logf="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<label class="small" style="display:flex;gap:8px;align-items:center;margin:4px 0 10px"><input type="checkbox" data-sv-logall="1"' + (l.all ? ' checked' : '') + '> Toutes les plateformes (sinon : ' + esc(S.platform) + (l.type ? ' › ' + esc(l.type) : '') + ')</label>';
    var body;
    if (l.loading) body = '<p class="admin-empty">Chargement…</p>';
    else if (l.err) body = '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(l.err) + '</p>';
    else if (!l.items) body = '';
    else if (!l.items.length) body = '<p class="admin-empty">Aucun changement enregistré pour l’instant : les prochains apparaîtront ici.</p>';
    else body = l.items.map(function (x) {
      var what = x.field === 'price' ? 'Prix de vente' : x.field === 'id' ? 'ID fournisseur' : x.field === 'cost' ? 'Coût de référence' : 'Réglage';
      var val = x.field === 'price' || x.field === 'cost' ? (x.from === null ? '—' : money(x.from)) + ' → ' + (x.to === null ? 'effacé' : money(x.to)) : (x.from === null ? 'aucun' : String(x.from)) + ' → ' + (x.to === null ? 'aucun' : String(x.to));
      return '<div class="admin-row" style="margin-bottom:8px"><div class="admin-row-title">' + esc(what) + (x.platform ? ' · ' + esc(x.platform) + ' › ' + esc(x.type) + (x.quality ? ' › ' + esc(QN[x.quality] || x.quality) : '') : '') + '</div><div>' + esc(val) + (x.name && x.field === 'id' ? ' <span class="muted small">(« ' + esc(x.name) + ' »' + (x.rate !== null ? ', coût ' + money(x.rate) : '') + ')</span>' : '') + '</div><div class="admin-row-meta">' + esc(when(x.at)) + (x.source ? ' · ' + esc(x.source) : '') + '</div></div>';
    }).join('');
    return '<div class="order-box"><h3 style="margin:0 0 4px">Historique des changements</h3><p class="muted small" style="margin:0 0 8px">Chaque prix, chaque ID et chaque coût modifié depuis cet écran ou depuis « Choisir un autre ID ». Pour revenir en arrière en une fois, utilise l’historique des tarifs (Automatisation).</p>' + ctl + body + '</div>';
  }

  function paint() {
    var box = document.getElementById('admin-services-box'); if (!box) return;
    if (!S.data) { box.innerHTML = '<div class="order-box"><h3 style="margin:0 0 6px">Services &amp; marges</h3><p class="admin-empty">' + (S.err ? 'Erreur : ' + esc(S.err) + '</p><button type="button" class="btn btn-primary btn-sm" data-sv-refresh="1">Réessayer</button>' : 'Chargement…</p>') + '</div>'; return; }
    var d = S.data, view = S.view === 'catalog' ? catalogView() : S.view === 'stats' ? statsView() : S.view === 'log' ? logView() : S.view === 'pilot' ? pilotView() : S.view === 'maint' ? maintView() : S.view === 'care' ? careView() : servicesView(d);
    var keep = document.activeElement && document.activeElement.id; var q = keep ? document.activeElement.value : null;
    box.innerHTML = headHtml(d) + tabsHtml() + (S.err ? '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(S.err) + '</p>' : '') + view;
    if (keep && q !== null) { var el = document.getElementById(keep); if (el && el.focus) { el.focus(); try { el.setSelectionRange(q.length, q.length); } catch (e) { /* type sans sélection */ } } }
    if (S.view === 'services') document.querySelectorAll('#admin-services-box .sv-slot').forEach(refreshSlot);
    refreshInd();
  }

  /* ---------- calcul en direct dans une case (sans tout redessiner : le clavier reste ouvert) ---------- */
  function refreshSlot(slot) {
    var sellI = slot.querySelector('[data-sv-in="sell"]'), costI = slot.querySelector('[data-sv-in="cost"]'), calcEl = slot.querySelector('[data-calc]'), simEl = slot.querySelector('[data-sim]');
    if (!sellI || !calcEl) return;
    var sell = parseNum(sellI.value), costTxt = costI ? costI.value.trim() : '', cost = costTxt === '' ? null : parseNum(costTxt), fee = Number(calcEl.getAttribute('data-fee')) || 0;
    var r = calc(costTxt !== '' && isNaN(cost) ? NaN : cost, sell, fee);
    if (costTxt !== '' && isNaN(cost)) r = { c: 'bad', h: 'Prix fournisseur invalide : tape un nombre (exemple 5,20) ou laisse vide.' };
    calcEl.className = 'sv-calc ' + r.c; calcEl.innerHTML = r.h;
    sellI.classList.toggle('sv-bad', isNaN(sell) || sell <= 0 || sell > 1000);
    if (costI) costI.classList.toggle('sv-bad', costTxt !== '' && isNaN(cost));
    var live = costI ? parseFloat(costI.getAttribute('data-live')) : NaN;
    if (simEl) simEl.innerHTML = !isNaN(live) && cost !== null && !isNaN(cost) && Math.abs(live - cost) >= 0.005 ? 'Simulation : le vrai prix du fournisseur est ' + money(live) + ' (le fournisseur décide de son prix ; ce chiffre ne change que ce calcul).' : '';
  }

  /* ---------- pilote automatique : le serveur contrôle tout seul les ID, les prix et les marges ; ici on voit ce qu'il a fait et on règle ses limites ---------- */
  var REASONS = { cron: 'tâche quotidienne', manual: 'bouton « Contrôler maintenant »', admin: 'ouverture de cet écran', visit: 'visite d’un client' };
  function runSummary(r) {
    if (!r) return '';
    if (r.success === false) return r.error || 'Le contrôle a échoué.';
    if (r.ran === false) return r.skipped === 'busy' ? 'Un contrôle est déjà en cours : patiente quelques secondes.' : 'Un contrôle vient d’avoir lieu (moins de 5 minutes) : rien à refaire.';
    if (r.source !== 'live') return 'MoreThanPanel ne répond pas (' + (r.error || 'pas de réponse') + ') : par sécurité, RIEN n’a été modifié.';
    var parts = [], h = (r.healed || []).length, x = (r.raised || []).length, m = (r.manual || []).length, w = (r.pending || []).length;
    if (h) parts.push(h + ' ID réparé' + (h > 1 ? 's' : ''));
    if (x) parts.push(x + ' prix relevé' + (x > 1 ? 's' : ''));
    if (w) parts.push(w + ' en attente de confirmation (30 min)');
    if (m) parts.push(m + ' à décider par toi');
    return 'Contrôle terminé à ' + hhmm(r.at) + ' : ' + (parts.length ? parts.join(', ') + '.' : 'tout est en ordre, rien à corriger.');
  }
  function pilotBanner() {
    var p = S.pilot, st = p.data && p.data.state, set = p.data && p.data.settings;
    var on = set ? (set.autoHeal || set.autoMargin) : null;
    var txt;
    if (p.running) txt = 'Pilote automatique : contrôle en cours chez MoreThanPanel…';
    else if (!st) txt = p.err ? 'Pilote automatique : ' + p.err : 'Pilote automatique : chargement…';
    else {
      var n = st.lastResult ? (st.lastResult.healed || 0) + (st.lastResult.raised || 0) : 0, man = st.recent.filter(function (x) { return x.kind === 'manual'; }).length;
      txt = 'Pilote automatique ' + (on ? 'activé' : 'désactivé') + ' · dernier contrôle ' + (st.lastRunAt ? ago(st.lastRunAt) : 'jamais') + (st.lastResult ? ' · ' + n + ' correction' + (n > 1 ? 's' : '') + ' automatique' + (n > 1 ? 's' : '') : '') + (st.waiting && st.waiting.length ? ' · ' + st.waiting.length + ' ID en attente' : '') + (man ? ' · ' + man + ' à décider' : '');
    }
    return '<p class="small ap-banner" style="margin:8px 0 0"><b>' + esc(txt) + '</b> <button type="button" class="btn btn-outline btn-sm" data-sv-view="pilot">Voir le pilote</button></p>';
  }
  function actItemHtml(x) {
    var open = x.platform && x.type ? '<button type="button" class="btn btn-outline btn-sm" data-ap-open="' + esc(x.platform + '|' + x.type) + '">Voir le service</button>' : (x.kind === 'balance' ? '<a class="btn btn-outline btn-sm" href="' + esc(S.data ? S.data.provider.url : 'https://morethanpanel.com/') + '" target="_blank" rel="noopener noreferrer">Recharger</a>' : '');
    var tag = x.kind === 'heal' ? 'ID réparé' : x.kind === 'price' ? 'Prix relevé' : x.kind === 'balance' ? 'Solde' : 'À décider';
    return '<div class="ap-act ' + esc(x.kind) + '"><div><b>' + esc(tag) + (x.label ? ' · ' + esc(x.label) : '') + (x.quality ? ' · ' + esc(QN[x.quality] || x.quality) : '') + '</b><small>' + esc(x.text || '') + '</small><small>' + esc(when(x.at)) + '</small></div>' + open + '</div>';
  }
  function pilotView() {
    var p = S.pilot, d = p.data;
    if (!d) return '<div class="order-box"><h3 style="margin:0 0 6px">Pilote automatique</h3>' + (p.err ? '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(p.err) + '</p><button type="button" class="btn btn-primary btn-sm" data-ap-reload="1">Réessayer</button>' : '<p class="admin-empty">Chargement…</p>') + '</div>';
    var st = d.state, set = d.settings;
    var bal = st.balance ? '<div class="ap-kpi' + (st.balance.value <= set.lowBalance ? ' bad' : '') + '"><span>Solde MoreThanPanel</span><b>' + nf(st.balance.value, 2) + ' ' + esc(st.balance.currency || '$') + '</b></div>' : '<div class="ap-kpi"><span>Solde MoreThanPanel</span><b>—</b></div>';
    var c = st.counts, wait = st.waiting || [];
    var kp = '<div class="ap-kpis">' +
      '<div class="ap-kpi"><span>Dernier contrôle</span><b>' + (st.lastRunAt ? esc(ago(st.lastRunAt)) : 'jamais') + '</b></div>' + bal +
      '<div class="ap-kpi' + (c && (c.none + c.absent) ? ' bad' : '') + '"><span>Services sans ID valide</span><b>' + (c ? nf(c.none + c.absent, 0) : '—') + '</b></div>' +
      '<div class="ap-kpi' + (c && c.loss ? ' bad' : '') + '"><span>Services à perte</span><b>' + (c ? nf(c.loss, 0) : '—') + '</b></div>' +
      '<div class="ap-kpi' + (wait.length ? ' warn' : '') + '"><span>ID en attente (30 min)</span><b>' + nf(wait.length, 0) + '</b></div></div>';
    var state = st.running ? '<p class="small">Un contrôle est en cours…</p>' : st.lastError ? '<p class="adm-fin-alert" style="border-color:#c0392b">Dernier contrôle : ' + esc(st.lastError) + '</p>' : st.lastRunAt ? '<p class="small muted">Dernier contrôle : ' + esc(when(st.lastRunAt)) + ' (déclenché par : ' + esc(REASONS[st.lastReason] || st.lastReason || '—') + ').' + (st.lastOkAt && st.lastOkAt !== st.lastRunAt ? ' Dernière lecture réussie chez le fournisseur : ' + esc(when(st.lastOkAt)) + '.' : '') + '</p>' : '<p class="small muted">Aucun contrôle pour l’instant : il se fait tout seul à l’ouverture de cet écran.</p>';
    var opts = '<div class="ap-card"><h4>Ce que le pilote a le droit de faire seul</h4>' +
      '<label class="ap-opt"><input type="checkbox" data-ap-opt="autoHeal"' + (set.autoHeal ? ' checked' : '') + '><div><b>Réparer les ID introuvables</b><span>Si un ID n’existe plus chez MoreThanPanel depuis plus de 30 minutes, le pilote met à la place un service du même type et de la même plateforme, aux bonnes quantités, avec une marge saine. Si rien ne convient sûrement, il te prévient et ne touche à rien.</span></div></label>' +
      '<label class="ap-opt"><input type="checkbox" data-ap-opt="autoMargin"' + (set.autoMargin ? ' checked' : '') + '><div><b>Protéger tes marges</b><span>Si le fournisseur augmente son prix et que ta marge passe sous la marge minimale, le pilote RELÈVE ton prix de vente (jamais il ne le baisse) jusqu’à la marge visée. Les hausses énormes ou suspectes (plus de 3 fois) sont laissées à ta décision.</span></div></label>' +
      '<label class="ap-opt"><input type="checkbox" data-ap-opt="autoRefund"' + (set.autoRefund !== false ? ' checked' : '') + '><div><b>Rembourser seul les commandes annulées ou partielles</b><span>Quand MoreThanPanel annule une commande, le client est remboursé en entier ; quand il en livre seulement une partie, le client récupère la partie non livrée. Une seule fois par commande, noté dans le journal. Désactivé : tu es prévenu et tu rembourses toi-même.</span></div></label>' +
      '<label class="ap-opt"><input type="checkbox" data-ap-opt="blockLoss"' + (set.blockLoss !== false ? ' checked' : '') + '><div><b>Refuser les ventes à perte</b><span>Si le fournisseur coûte plus cher que ton prix au moment de la commande, la commande est refusée AVANT paiement (le client ne paie rien et voit « service momentanément suspendu »).</span></div></label>' +
      '<label class="ap-opt"><input type="checkbox" data-ap-opt="autoFill"' + (set.autoFill ? ' checked' : '') + '><div><b>Remplir les cases sans ID</b><span>Désactivé par défaut. Si tu l’actives, le pilote cherche aussi un ID pour les cases restées vides (jamais configurées).</span></div></label>' +
      '<div class="ap-num"><label>Marge minimale (%)<input type="text" inputmode="decimal" id="ap-floor" value="' + esc(fmtIn(set.floorMargin)) + '"></label><label>Marge visée (%)<input type="text" inputmode="decimal" id="ap-target" value="' + esc(fmtIn(set.targetMargin)) + '"></label><label>Alerte solde bas ($)<input type="text" inputmode="decimal" id="ap-low" value="' + esc(fmtIn(set.lowBalance)) + '"></label></div>' +
      '<div class="sv-actions"><button type="button" class="btn btn-primary btn-sm" data-ap-save="1">Enregistrer ces limites</button></div></div>';
    var rulesCard = rulesCardHtml(set);
    var recent = st.recent || [], todo = recent.filter(function (x) { return x.kind === 'manual'; }).slice(0, 8), done = recent.filter(function (x) { return x.kind !== 'manual'; }).slice(0, 12);
    var wl = wait.length ? '<div class="ap-card"><h4>ID en attente de confirmation</h4><p class="muted small" style="margin:0 0 8px">Ces ID n’apparaissent plus dans la liste de MoreThanPanel. Le pilote attend 30 minutes avant de les remplacer (un fournisseur peut avoir une panne passagère).</p>' + wait.map(function (w) { return '<div class="ap-act manual"><div><b>ID ' + esc(w.id) + '</b><small>absent depuis ' + esc(ago(w.since)) + '</small></div></div>'; }).join('') + '</div>' : '';
    var td = todo.length ? '<div class="ap-card"><h4>À décider par toi</h4>' + todo.map(actItemHtml).join('') + '</div>' : '';
    var dn = '<div class="ap-card"><h4>Dernières actions automatiques</h4>' + (done.length ? done.map(actItemHtml).join('') : '<p class="muted small" style="margin:0">Aucune action pour l’instant : tout était en ordre, ou le pilote n’a pas encore eu à intervenir.</p>') + '</div>';
    return '<div class="order-box"><div class="pw-head"><div><h3 style="margin:0">Pilote automatique</h3><p class="muted small" style="margin:4px 0 0">Ton panneau reste en liaison avec MoreThanPanel et corrige seul ce qui peut l’être, en toute sécurité. Tu reçois une notification (cloche + téléphone) à chaque correction.</p></div></div>' + kp + state +
      '<div class="sv-actions"><button type="button" class="btn btn-primary btn-sm" data-ap-run="1"' + (p.running ? ' disabled' : '') + '>' + (p.running ? 'Contrôle en cours…' : 'Contrôler maintenant') + '</button><a class="btn btn-outline btn-sm" href="' + esc(S.data.provider.url) + '" target="_blank" rel="noopener noreferrer">Ouvrir MoreThanPanel</a></div>' +
      (p.msg ? '<p class="adm-fin-ok" role="status" style="margin-top:10px">' + esc(p.msg) + '</p>' : '') + '</div>' + opts + rulesCard + wl + td + dn +
      '<p class="muted small">' + esc(d.schedule) + ' Le pilote ne touche jamais à un ID présent chez le fournisseur, ne baisse jamais un prix de vente, et ne fait rien quand MoreThanPanel ne répond pas. Chaque changement est annulable depuis l’historique des tarifs (point de sauvegarde pris avant) et noté dans l’onglet Historique (source « auto »). La connexion à MoreThanPanel se fait par la clé API enregistrée sur Vercel (<code>MTP_API_KEY</code>) : aucun mot de passe n’est utilisé ni stocké.</p>';
  }
  /* ---------- règles de marge par réseau / par service (pourcentage ou montant fixe) ---------- */
  /* Le catalogue est déclaré avec « const » : il n'est PAS une propriété de window, d'où le typeof. */
  function catalogOf(pid) { return (typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[pid]) || []; }
  function ruleLabel(key) {
    var a = String(key).split('/'), plat = (S.data && S.data.platforms || []).filter(function (p) { return p.id === a[0]; })[0], nm = plat ? plat.name : a[0];
    if (!a[1]) return nm + ' · tous les services';
    var svc = (catalogOf(a[0])).filter(function (x) { return x.type === a[1]; })[0];
    return nm + ' › ' + (svc ? svc.label : a[1]);
  }
  function rulesList(set) { var r = set.marginRules || {}; return Object.keys(r).sort().map(function (k) { return { key: k, mode: r[k].mode, value: r[k].value }; }); }
  function rulesCardHtml(set) {
    var list = rulesList(set), plats = (S.data && S.data.platforms) || [], f = S.ruleForm || (S.ruleForm = { platform: plats[0] ? plats[0].id : '', type: '', mode: 'pct', value: '' });
    var types = catalogOf(f.platform);
    var rows = list.length ? list.map(function (r) { return '<div class="ap-act manual"><div><b>' + esc(ruleLabel(r.key)) + '</b><small>' + (r.mode === 'pct' ? 'Marge visée : ' + esc(nf(r.value, 1)) + ' % du prix de vente' : 'Gain fixe : ' + esc(nf(r.value, 2)) + ' $ pour 1000') + '</small></div><button type="button" class="btn btn-outline btn-sm" data-mr-del="' + esc(r.key) + '">Retirer</button></div>'; }).join('') : '<p class="muted small" style="margin:0">Aucune règle : la marge visée générale (' + esc(nf(set.targetMargin, 0)) + ' %) s’applique partout.</p>';
    return '<div class="ap-card"><h4>Marges par réseau ou par service</h4><p class="muted small" style="margin:0 0 8px">Choisis une marge différente pour un réseau ou un service précis : en pourcentage, ou en montant fixe gagné pour 1000. La règle du service passe avant celle du réseau, qui passe avant la marge générale. Elle sert au pilote pour relever un prix trop bas ; elle ne touche jamais aux soldes, aux paiements ni aux commandes passées.</p>' + rows +
      '<div class="ap-num mr" style="margin-top:10px"><label>Réseau<select id="mr-plat" data-mr-f="platform">' + plats.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === f.platform ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>Service<select id="mr-type" data-mr-f="type"><option value="">Tout le réseau</option>' + types.map(function (x) { return '<option value="' + esc(x.type) + '"' + (x.type === f.type ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('') + '</select></label>' +
      '<label>Type de marge<select id="mr-mode" data-mr-f="mode"><option value="pct"' + (f.mode === 'pct' ? ' selected' : '') + '>Pourcentage (%)</option><option value="fixed"' + (f.mode === 'fixed' ? ' selected' : '') + '>Montant fixe ($ pour 1000)</option></select></label>' +
      '<label>' + (f.mode === 'pct' ? 'Marge visée (5 à 90 %)' : 'Gain pour 1000 ($)') + '<input type="text" inputmode="decimal" id="mr-val" value="' + esc(f.value) + '" placeholder="' + (f.mode === 'pct' ? '40' : '1,50') + '"></label></div>' +
      '<div class="sv-actions"><button type="button" class="btn btn-primary btn-sm" data-mr-add="1">Enregistrer cette règle</button></div></div>';
  }
  function rulesSave(list, okMsg) {
    return pilotSave({ marginRules: list }, okMsg);
  }

  /* ---------- Centre de maintenance ---------- */
  function lvlTag(l) { return l === 'grave' ? 'Grave' : l === 'attention' ? 'Attention' : 'Info'; }
  function maintView() {
    var m = S.maint, r = m.data;
    if (!r) return '<div class="order-box"><h3 style="margin:0 0 6px">Centre de maintenance</h3>' + (m.err ? '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(m.err) + '</p><button type="button" class="btn btn-primary btn-sm" data-mt-reload="1">Réessayer</button>' : '<p class="admin-empty">Chargement…</p>') + '</div>';
    var c = r.services.counts, o30 = r.orders.last30, o24 = r.orders.last24h, pf = r.profit;
    var kp = '<div class="ap-kpis">' +
      '<div class="ap-kpi' + (r.api.keyConfigured ? '' : ' bad') + '"><span>Liaison MoreThanPanel</span><b>' + (!r.api.keyConfigured ? 'Clé absente' : r.api.source === 'live' ? 'Active' : 'Injoignable') + '</b></div>' +
      '<div class="ap-kpi' + (r.api.balance !== null && r.api.lowBalance !== null && r.api.balance < r.api.lowBalance ? ' bad' : '') + '"><span>Solde fournisseur</span><b>' + (r.api.balance !== null ? nf(r.api.balance, 2) + ' ' + esc(r.api.currency === 'USD' ? '$' : r.api.currency) : '—') + '</b></div>' +
      '<div class="ap-kpi"><span>Services en ordre</span><b>' + nf(c.ok + c.thin, 0) + ' / ' + nf(c.total, 0) + '</b></div>' +
      '<div class="ap-kpi' + (c.absent + c.none ? ' bad' : '') + '"><span>Sans ID valide</span><b>' + nf(c.absent + c.none, 0) + '</b></div>' +
      '<div class="ap-kpi' + (c.loss ? ' bad' : '') + '"><span>À perte</span><b>' + nf(c.loss, 0) + '</b></div>' +
      '<div class="ap-kpi' + (r.services.quarantined || r.quarantine.global ? ' warn' : '') + '"><span>En quarantaine</span><b>' + nf(r.services.quarantined + (r.quarantine.global ? 1 : 0), 0) + '</b></div></div>';
    var al = '<div class="ap-card"><h4>Alertes</h4>' + (r.alerts.length ? r.alerts.map(function (a) { return '<div class="ap-act ' + (a.level === 'grave' ? 'manual' : a.level === 'attention' ? 'price' : 'heal') + '"><div><b>' + esc(lvlTag(a.level)) + '</b><small>' + esc(a.text) + '</small>' + (a.where ? '<small>' + esc(a.where) + '</small>' : '') + '</div></div>'; }).join('') : '<p class="muted small" style="margin:0">Aucune alerte.</p>') + '</div>';
    var q = r.quarantine, qh = '';
    if (q.global) qh += '<div class="ap-act manual"><div><b>Toutes les commandes de services</b><small>' + esc(q.global.reason || 'fonds insuffisants chez le fournisseur') + ' · suspendues jusqu’à ' + esc(when(new Date(q.global.until).toISOString())) + '</small></div><button type="button" class="btn btn-outline btn-sm" data-mt-release="global">Libérer</button></div>';
    q.ids.forEach(function (x) { qh += '<div class="ap-act price"><div><b>ID ' + esc(x.id) + (x.platform ? ' · ' + esc(ruleLabel(x.platform + (x.type ? '/' + x.type : ''))) : '') + (x.quality ? ' · ' + esc(QN[x.quality] || x.quality) : '') + '</b><small>' + esc(x.reason || 'refusé par le fournisseur') + '</small><small>Levée automatique : ' + esc(when(new Date(x.until).toISOString())) + '</small></div><button type="button" class="btn btn-outline btn-sm" data-mt-release="' + esc(x.id) + '">Libérer</button></div>'; });
    var qc = '<div class="ap-card"><h4>Quarantaine (nouvelles commandes suspendues)</h4><p class="muted small" style="margin:0 0 8px">Un service que le fournisseur refuse est suspendu pour les NOUVELLES commandes : le client est refusé avant paiement, rien n’est débité. Les commandes déjà passées ne sont jamais touchées.</p>' + (qh || '<p class="muted small" style="margin:0">Rien n’est suspendu.</p>') + '</div>';
    var pr = '<div class="ap-card"><h4>Services à corriger</h4>' + (r.services.problems.length ? r.services.problems.slice(0, 25).map(function (x) { var tag = x.status === 'absent' ? 'ID absent' : x.status === 'none' ? 'Sans ID' : x.status === 'loss' ? 'À perte' : 'Nom douteux'; return '<div class="ap-act ' + (x.status === 'none' ? 'price' : 'manual') + '"><div><b>' + esc(tag) + ' · ' + esc(x.platformName) + ' › ' + esc(x.label) + ' · ' + esc(QN[x.quality] || x.quality) + '</b><small>' + esc(x.text) + '</small></div><button type="button" class="btn btn-outline btn-sm" data-ap-open="' + esc(x.platform + '|' + x.type) + '">Voir le service</button></div>'; }).join('') : '<p class="muted small" style="margin:0">Tous les services ont un ID valide et se vendent avec profit.</p>') + '</div>';
    var rp = r.repairs.recent || [], rh = '<div class="ap-card"><h4>Réparations et remplacements automatiques</h4>' + (rp.length ? rp.slice(0, 15).map(actItemHtml).join('') : '<p class="muted small" style="margin:0">Aucune réparation pour l’instant : tout était en ordre ou le pilote n’a pas encore eu à intervenir.</p>') + (r.repairs.waitingAbsent ? '<p class="muted small" style="margin:8px 0 0">' + nf(r.repairs.waitingAbsent, 0) + ' ID absent(s) attendent la confirmation de 30 minutes avant remplacement.</p>' : '') + '</div>';
    var od = '<div class="ap-card"><h4>Commandes</h4><div class="ap-kpis">' +
      '<div class="ap-kpi"><span>En cours</span><b>' + nf(o30.processing + o30.pending, 0) + '</b></div><div class="ap-kpi"><span>Terminées (30 j)</span><b>' + nf(o30.completed, 0) + '</b></div><div class="ap-kpi' + (o30.pending_review ? ' warn' : '') + '"><span>À vérifier</span><b>' + nf(o30.pending_review, 0) + '</b></div><div class="ap-kpi"><span>Remboursées</span><b>' + nf(o30.refunded, 0) + '</b></div><div class="ap-kpi"><span>Partielles</span><b>' + nf(o30.partial, 0) + '</b></div><div class="ap-kpi"><span>Sur 24 h</span><b>' + nf(o24.total, 0) + '</b></div></div>' +
      (r.orders.review.length ? '<p class="muted small" style="margin:8px 0 4px"><b>Commandes à vérifier :</b></p>' + r.orders.review.map(function (x) { return '<div class="ap-act manual"><div><b>' + esc(x.platform) + ' — ' + esc(x.service) + ' · ' + esc(nf(x.price, 2)) + ' $</b><small>' + esc(x.why || 'Statut du fournisseur incertain.') + '</small><small>' + esc(when(x.at)) + '</small></div></div>'; }).join('') : '') +
      (r.orderSync ? '<p class="muted small" style="margin:8px 0 0">Dernier suivi des commandes : ' + esc(ago(r.orderSync.at)) + ' · ' + nf(r.orderSync.checked || 0, 0) + ' commande(s) lue(s)' + (r.orderSync.items ? ' (' + nf(r.orderSync.items, 0) + ' éléments de forfait)' : '') + ', ' + nf(r.orderSync.completed || 0, 0) + ' terminée(s), ' + nf(r.orderSync.refunded || 0, 0) + ' remboursée(s), ' + nf(r.orderSync.partial || 0, 0) + ' partielle(s)' + (r.orderSync.error ? ' · erreur : ' + esc(r.orderSync.error) : '') + '.</p>' : '<p class="muted small" style="margin:8px 0 0">Le suivi des commandes n’a pas encore tourné.</p>') +
      '<div class="sv-actions"><button type="button" class="btn btn-outline btn-sm" data-mt-sync="1"' + (m.busy ? ' disabled' : '') + '>' + (m.busy ? 'Lecture en cours…' : 'Relire l’état des commandes maintenant') + '</button></div></div>';
    var cm = r.composites || { auto: 0, manual: 0, review: 0, manualOrders: [], reviewOrders: [], unautomatable: [] };
    var cp = '<div class="ap-card"><h4>Forfaits et packs de monétisation</h4><div class="ap-kpis">' +
      '<div class="ap-kpi"><span>Envoyés automatiquement (30 j)</span><b>' + nf(cm.auto, 0) + '</b></div>' +
      '<div class="ap-kpi' + (cm.manual ? ' warn' : '') + '"><span>À traiter à la main</span><b>' + nf(cm.manual, 0) + '</b></div>' +
      '<div class="ap-kpi' + (cm.review ? ' warn' : '') + '"><span>Élément à vérifier</span><b>' + nf(cm.review, 0) + '</b></div></div>' +
      '<p class="muted small" style="margin:8px 0">Chaque élément d’un forfait part séparément chez le fournisseur et est suivi séparément : si un élément échoue, SA part exacte est remboursée au client (une seule fois), le reste continue. Un doute (coupure, réponse illisible) n’est jamais remboursé tout seul.</p>' +
      (cm.manualOrders.length ? '<p class="muted small" style="margin:8px 0 4px"><b>Commandes à traiter à la main (le client a payé) :</b></p>' + cm.manualOrders.map(function (x) { return '<div class="ap-act price"><div><b>' + esc(x.platform) + ' — ' + esc(x.service) + ' · ' + nf(x.price, 2) + ' $</b><small>' + esc(x.why || 'Non automatisable.') + '</small><small>' + esc(when(x.at)) + '</small></div></div>'; }).join('') : '') +
      (cm.reviewOrders.length ? '<p class="muted small" style="margin:8px 0 4px"><b>Éléments à vérifier chez le fournisseur :</b></p>' + cm.reviewOrders.map(function (x) { return '<div class="ap-act manual"><div><b>' + esc(x.platform) + ' — ' + esc(x.service) + ' · ' + nf(x.price, 2) + ' $</b><small>' + esc(x.why || 'À vérifier.') + '</small><small>' + esc(when(x.at)) + '</small></div></div>'; }).join('') : '') +
      (cm.unautomatable.length ? '<p class="muted small" style="margin:10px 0 4px"><b>Forfaits et packs du catalogue qui ne peuvent pas partir automatiquement (à corriger dans le catalogue ou à traiter à la main) :</b></p>' + cm.unautomatable.map(function (x) { return '<div class="ap-act heal"><div><b>' + esc(x.platformName) + ' · ' + esc(x.kind === 'package' ? 'Pack' : 'Forfait') + ' · ' + esc(x.title) + '</b><small>' + esc(x.reason) + '</small></div></div>'; }).join('') : '<p class="muted small" style="margin:0">Tous les forfaits et packs du catalogue peuvent partir automatiquement.</p>') + '</div>';
    var pl = pf.byPlatform.length ? pf.byPlatform.slice(0, 8).map(function (x) { return '<div class="ap-act heal"><div><b>' + esc(x.name) + '</b><small>' + nf(x.orders, 0) + ' commande(s) · revenu ' + nf(x.revenue, 2) + ' $ · coût ' + nf(x.cost, 2) + ' $ · bénéfice ' + nf(x.profit, 2) + ' $' + (x.marginPct !== null ? ' (' + nf(x.marginPct, 1) + ' %)' : '') + '</small></div></div>'; }).join('') : '';
    var pt = '<div class="ap-card"><h4>Bénéfices réels (30 jours)</h4><div class="ap-kpis"><div class="ap-kpi"><span>Revenu</span><b>' + nf(pf.revenue, 2) + ' $</b></div><div class="ap-kpi"><span>Coût fournisseur</span><b>' + nf(pf.cost, 2) + ' $</b></div><div class="ap-kpi' + (pf.profit < 0 ? ' bad' : '') + '"><span>Bénéfice</span><b>' + nf(pf.profit, 2) + ' $</b></div><div class="ap-kpi"><span>Marge réelle</span><b>' + (pf.marginPct !== null ? nf(pf.marginPct, 1) + ' %' : '—') + '</b></div></div>' +
      '<p class="muted small" style="margin:8px 0">Calculé sur les ' + nf(pf.orders, 0) + ' commande(s) de service dont le coût réel est connu' + (pf.unknownCost ? ' (' + nf(pf.unknownCost, 0) + ' autre(s) sans coût connu ne sont pas comptées : rien n’est deviné)' : '') + '.</p>' + pl +
      (pf.lossOrders.length ? '<p class="muted small" style="margin:8px 0 4px"><b>Commandes passées à perte :</b></p>' + pf.lossOrders.map(function (x) { return '<div class="ap-act manual"><div><b>' + esc(x.label) + '</b><small>payé ' + nf(x.price, 2) + ' $ · coût ' + nf(x.cost, 2) + ' $ · perte ' + nf(x.loss, 2) + ' $</small></div></div>'; }).join('') : '') + '</div>';
    var pv = '<div class="ap-card"><h4>Fournisseurs</h4>' + r.providers.map(function (x) { return '<div class="ap-act ' + (x.status === 'actif' ? 'heal' : 'manual') + '"><div><b>' + esc(x.name) + ' · ' + esc(x.role) + '</b><small>' + esc(x.status) + (x.balance !== null && x.balance !== undefined ? ' · solde ' + nf(x.balance, 2) + ' $' : '') + '</small>' + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</div></div>'; }).join('') + '</div>';
    var gl = r.guardLog.length ? '<div class="ap-card"><h4>Journal des protections</h4>' + r.guardLog.slice(0, 15).map(function (g) { return '<div class="ap-act ' + (g.kind === 'refus' ? 'price' : 'heal') + '"><div><b>' + esc(g.kind === 'refus' ? 'Commande refusée avant paiement' : g.kind === 'suspend' ? 'Service suspendu' : 'Libéré à la main') + '</b><small>' + esc(g.note) + '</small><small>' + esc(when(g.at)) + '</small></div></div>'; }).join('') + '</div>' : '';
    return '<div class="order-box"><div class="pw-head"><div><h3 style="margin:0">Centre de maintenance</h3><p class="muted small" style="margin:4px 0 0">Ce que le système a détecté, réparé, remplacé ou mis en quarantaine — avec les vrais chiffres de tes commandes. Mis à jour : ' + esc(when(r.at)) + '.</p></div></div>' + kp +
      '<div class="sv-actions"><button type="button" class="btn btn-primary btn-sm" data-mt-fresh="1"' + (m.loading ? ' disabled' : '') + '>' + (m.loading ? 'Vérification…' : 'Vérifier maintenant chez MoreThanPanel') + '</button></div>' + (m.msg ? '<p class="adm-fin-ok" role="status" style="margin-top:10px">' + esc(m.msg) + '</p>' : '') + (m.err ? '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(m.err) + '</p>' : '') + '</div>' + al + qc + pr + rh + od + cp + pt + pv + gl;
  }
  function maintLoad(fresh) {
    var m = S.maint; m.loading = true; m.err = ''; paint();
    return call('sm_maintenance', { fresh: !!fresh }).then(function (r) { m.data = r; }).catch(function (e) { m.err = e.message || 'Erreur'; }).then(function () { m.loading = false; paint(); });
  }

  /* ---------- Santé des services (ménage automatique par service du menu) ---------- */
  var CARE_TAG = { ok: ['heal', 'En ordre'], attention: ['price', 'À ta décision'], grave: ['manual', 'Urgent'], erreur: ['manual', 'Contrôle en erreur'], 'jamais vérifié': ['price', 'Pas encore vérifié'] };
  function careView() {
    var c = S.care, r = c.data;
    if (!r) return '<div class="order-box"><h3 style="margin:0 0 6px">Santé des services</h3>' + (c.err ? '<p class="adm-fin-alert" style="border-color:#c0392b">' + esc(c.err) + '</p><button type="button" class="btn btn-primary btn-sm" data-care-reload="1">Réessayer</button>' : '<p class="admin-empty">Chargement…</p>') + '</div>';
    var set = r.settings || {}, list = r.services || [], tot = r.totals || { fixed: 0, notified: 0 };
    var ok = list.filter(function (x) { return x.status === 'ok'; }).length, wait = list.filter(function (x) { return x.status === 'attention' || x.status === 'grave'; }).length;
    var kp = '<div class="ap-kpis">' +
      '<div class="ap-kpi"><span>Services en ordre</span><b>' + nf(ok, 0) + ' / ' + nf(list.length, 0) + '</b></div>' +
      '<div class="ap-kpi' + (wait ? ' warn' : '') + '"><span>À ta décision</span><b>' + nf(wait, 0) + '</b></div>' +
      '<div class="ap-kpi"><span>Réparés (dernier passage)</span><b>' + nf(tot.fixed || 0, 0) + '</b></div>' +
      '<div class="ap-kpi"><span>Rappels envoyés</span><b>' + nf(tot.notified || 0, 0) + '</b></div></div>';
    var rows = list.map(function (x) {
      var tg = CARE_TAG[x.status] || CARE_TAG.ok;
      var lines = (x.checks || []).filter(function (k) { return k.error || k.found > 0 || k.fixed > 0 || k.notified > 0; }).map(function (k) {
        return '<small>' + esc(k.error ? k.label + ' : ' + k.error : k.text) + (k.fixed ? ' Réparé : ' + nf(k.fixed, 0) + '.' : '') + (k.notified ? ' Prévenus : ' + nf(k.notified, 0) + '.' : '') + (k.truncated ? ' (liste tronquée : le reste au prochain passage)' : '') + '</small>';
      }).join('');
      return '<div class="ap-act ' + tg[0] + '"><div><b>' + esc(x.label) + ' · ' + esc(tg[1]) + '</b><small>' + esc(x.modeLabel || '') + ' — ' + esc(x.does || '') + '</small>' + lines + '</div></div>';
    }).join('');
    return '<div class="order-box"><div class="pw-head"><div><h3 style="margin:0">Santé des services</h3><p class="muted small" style="margin:4px 0 0">Chaque matin, le ménage automatique vérifie chaque service du menu et répare seul ce qui est sans risque : rappels de la veille, factures impayées, fins de domaine, vieilles demandes. Il ne modifie jamais un solde et ne supprime rien. ' +
      (r.lastRunAt ? 'Dernier passage : ' + esc(when(r.lastRunAt)) + '.' : 'Aucun passage enregistré pour l’instant : le premier a lieu demain matin, ou lance-le ci-dessous.') + '</p></div></div>' + kp +
      (c.msg ? '<p class="adm-fin-ok" role="status" style="margin-top:10px">' + esc(c.msg) + '</p>' : '') +
      '<div class="sv-actions"><button type="button" class="btn btn-outline btn-sm" data-care-run="dry"' + (c.busy ? ' disabled' : '') + '>Vérifier sans rien changer</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-care-run="real"' + (c.busy ? ' disabled' : '') + '>' + (c.busy ? 'Vérification…' : 'Vérifier et réparer maintenant') + '</button></div></div>' +
      '<div class="ap-card"><h4>Réglages</h4><div class="ap-act ' + (set.repairs ? 'heal' : 'price') + '"><div><b>Réparations automatiques : ' + (set.repairs ? 'activées' : 'désactivées') + '</b><small>' + (set.repairs ? 'Les rappels partent et les vieilles demandes sont fermées.' : 'Le ménage compte seulement : aucun rappel, aucune réparation.') + '</small></div><button type="button" class="btn btn-outline btn-sm" data-care-toggle="repairs">' + (set.repairs ? 'Désactiver' : 'Activer') + '</button></div>' +
      '<div class="ap-num" style="grid-template-columns:1fr"><label>Fermer une demande de professionnel sans activité après (jours)<input type="text" inputmode="numeric" id="care-req" value="' + esc(set.staleRequestDays) + '"></label>' +
      '<label>Rappel d’une offre d’emploi après (jours)<input type="text" inputmode="numeric" id="care-job" value="' + esc(set.jobDays) + '"></label>' +
      '<label>Rappel d’une annonce immobilière après (jours)<input type="text" inputmode="numeric" id="care-immo" value="' + esc(set.immoDays) + '"></label></div>' +
      '<div class="sv-actions"><button type="button" class="btn btn-primary btn-sm" data-care-save="1">Enregistrer ces délais (30 à 365)</button></div></div>' +
      '<div class="ap-card"><h4>Chaque service</h4><p class="muted small" style="margin:0 0 8px">Les commandes de services (MoreThanPanel) ont leur propre pilote : onglets Pilote auto et Maintenance. Les outils gratuits tournent dans le téléphone : rien ne peut rester bloqué côté serveur.</p>' + rows + '</div>';
  }
  function careLoad() {
    var c = S.care; c.loading = true; c.err = ''; paint();
    return call('sm_services_health', {}).then(function (r) { c.data = r; }).catch(function (e) { c.err = e.message || 'Erreur'; }).then(function () { c.loading = false; paint(); });
  }
  function careRun(dry) {
    var c = S.care; c.busy = true; c.msg = ''; paint();
    return call('sm_services_run', { dry: !!dry }).then(function (r) {
      c.msg = dry ? 'Vérification terminée, rien n’a été changé.' : 'Passage terminé : ' + nf(r.totals.fixed, 0) + ' réparé(s), ' + nf(r.totals.notified, 0) + ' personne(s) prévenue(s).';
      return call('sm_services_health', {}).then(function (h) { c.data = h; });
    }).catch(function (e) { c.err = ''; c.msg = ''; return noteText('Rien n’a été changé.\n\n' + (e.message || 'Erreur'), 'Vérification impossible', 'bad'); }).then(function () { c.busy = false; paint(); });
  }
  function careSave(patch, okMsg) {
    var c = S.care;
    return call('sm_services_settings', { settings: patch }).then(function (r) { if (c.data) c.data.settings = r.settings; c.msg = okMsg; paint(); })
      .catch(function (e) { return noteText('Rien n’a été enregistré.\n\n' + (e.message || 'Erreur'), 'Enregistrement refusé', 'bad'); });
  }

  /* run=true : lance d'abord un contrôle (le serveur applique lui-même le délai minimum de 5 min pour l'ouverture de l'écran). */
  function pilotLoad(run, manual) {
    var p = S.pilot, res = null, runErr = null;
    p.err = ''; p.running = !!run; if (S.data) paint();
    var step = run ? call('sm_autopilot_run', { reason: manual ? 'manual' : 'admin' }).then(function (r) { res = r; }, function (e) { runErr = e; }) : Promise.resolve();
    return step.then(function () {
      if (res && res.state && res.settings) { p.data = { state: res.state, settings: res.settings, schedule: res.schedule || '' }; return null; }
      return call('sm_autopilot_status').then(function (st) { p.data = st; });
    }).catch(function (e) { p.err = e.message || 'Erreur'; }).then(function () {
      p.running = false;
      var did = !!(res && res.ran && ((res.healed || []).length || (res.raised || []).length));
      if (manual) p.msg = res ? runSummary(res) : (runErr ? 'Contrôle impossible : ' + (runErr.message || 'erreur') : '');
      else if (did) S.msg = 'Pilote automatique : ' + runSummary(res);
      else if (runErr && !p.data) p.err = runErr.message || 'Erreur';
      return did ? load(S.platform, false) : paint();
    });
  }
  function pilotSave(patch, okMsg) {
    setInd('saving');
    return call('sm_settings', patch).then(function (r) {
      S.data.settings = r.settings; if (S.pilot.data) S.pilot.data.settings = r.settings;
      S.pilot.msg = okMsg || 'Réglages du pilote enregistrés.'; setInd('saved', hhmm()); paint();
    }).catch(function (e) {
      setInd('error', e.message); if (S.pilot.data) S.pilot.data.settings = S.data.settings; paint();
      return noteText('Rien n’a été enregistré.\n\n' + (e.message || 'Erreur'), 'Enregistrement refusé', 'bad');
    });
  }

  /* ---------- chargement ---------- */
  function load(platform, fresh) {
    S.loading = true; S.err = '';
    if (S.data) { var b = document.querySelector('[data-sv-refresh]'); if (b) { b.disabled = true; b.textContent = 'Actualisation…'; } } else paint();
    return call('sm_overview', { platform: platform || S.platform || '', fresh: !!fresh }).then(function (d) {
      S.data = d; S.platform = d.platform; S.loading = false;
    }).catch(function (e) { S.loading = false; S.err = e.message || 'Erreur'; }).then(function () { paint(); if (S.focus) { var el = document.getElementById('sv-card-' + S.focus); S.focus = ''; if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  }
  window.loadServicesAdmin = function () {
    loadDrafts(); S.msg = ''; paint();
    var p = load(S.platform, false);
    /* Le pilote contrôle tout seul à l'ouverture (le serveur limite à un contrôle toutes les 5 minutes) : l'admin n'a rien à faire. */
    p.then(function () { return pilotLoad(true, false); });
    return p;
  };
  /* Ouvre l'onglet sur une plateforme / un service précis (depuis les alertes du fournisseur ou le Centre des tarifs). */
  window.svOpen = function (platform, type) {
    S.platform = platform || S.platform; S.view = 'services'; S.focus = type || ''; S.cmp = null; S.filter = '';
    if (window.showAdminTab) window.showAdminTab('services'); else window.loadServicesAdmin();
  };

  /* ---------- actions ---------- */
  function saveCard(type, btn) {
    var r = rowOf(type); if (!r) return;
    var card = document.getElementById('sv-card-' + type), changed = [], prices = {}, errs = [];
    Q.forEach(function (q) {
      var slot = card.querySelector('.sv-slot[data-q="' + q + '"]'), inp = slot.querySelector('[data-sv-in="sell"]'), raw = inp.value;
      var v = parseNum(raw), cur = r.qualities[q].sell1k;
      if (isNaN(v) || v <= 0) { errs.push(QN[q] + ' : prix de vente invalide (tape un nombre supérieur à 0).'); return; }
      if (v > 1000) { errs.push(QN[q] + ' : prix trop élevé (maximum 1 000 $ pour 1000).'); return; }
      if (Math.abs(v - cur) >= 0.00005) { changed.push(q); prices[q] = String(v); }
    });
    if (errs.length) { S.cardMsg[dkey(type)] = { c: 'error', t: 'Rien n’a été enregistré. ' + errs.join(' ') }; setInd('error', errs[0]); paint(); return; }
    if (!changed.length) { S.cardMsg[dkey(type)] = { c: 'mute', t: 'Aucun prix de vente modifié : rien à enregistrer.' }; paint(); return; }
    var items = {}; items[type] = prices;
    var fb = changed.map(function (q) { return { label: r.label, qualityName: QN[q], from: r.qualities[q].sell1k, to: Number(prices[q]) }; });
    S.cardMsg[dkey(type)] = { c: 'saving', t: 'Vérification chez MoreThanPanel…' }; setInd('saving'); paint();
    askPriceChange(S.platform, items, { title: 'Enregistrer les prix · ' + r.label, fallback: fb }).then(function (ans) {
      if (ans.unchanged) { S.cardMsg[dkey(type)] = { c: 'mute', t: 'Aucun prix de vente modifié : rien à enregistrer.' }; setInd('saved', hhmm()); paint(); return null; }
      if (!ans.ok) { delete S.cardMsg[dkey(type)]; setInd('draft'); paint(); return null; }
      S.cardMsg[dkey(type)] = { c: 'saving', t: 'Enregistrement…' }; paint();
      return call('sm_save_price', { platform: S.platform, type: type, prices: prices, confirm: true, acceptLoss: ans.acceptLoss }).then(function (res) {
        clearDraft(type);
        var w = (res.warnings || []).join(' ');
        S.cardMsg[dkey(type)] = { c: res.verified ? 'saved' : 'error', t: 'Enregistré à ' + hhmm() + (res.verified ? ' — vérifié dans la base.' : ' — mais la relecture n’a pas confirmé.') + (w ? ' ' + w : '') + ' Les clients verront le nouveau prix en direct (ou à la prochaine ouverture de l’application).' };
        setInd(res.verified ? 'saved' : 'error', res.verified ? hhmm() : 'relecture non confirmée');
        try { if (res.services && typeof window.applyPricingOverrides === 'function') { var o = {}; o[S.platform] = res.services; window.applyPricingOverrides(o); } } catch (e) { /* l'écran « Tarifs SMM » se recharge de toute façon */ }
        return load(S.platform, false);
      });
    }).catch(function (e) {
      S.cardMsg[dkey(type)] = { c: 'error', t: 'Rien n’a été enregistré. ' + (e.message || 'Erreur') + ' Tes chiffres sont gardés : corrige puis réessaie.' }; setInd('error', e.message || 'Erreur'); paint();
    });
  }
  function testId(type, q) {
    var slot = document.querySelector('#sv-card-' + type + ' .sv-slot[data-q="' + q + '"]'), v = slot ? slot.querySelector('[data-sv-in="id"]').value.trim() : '';
    var key = dkey(type) + '|' + q;
    if (!/^\d{1,9}$/.test(v)) { S.test[key] = { err: 'Tape un ID fait de chiffres seulement (exemple 5760).' }; paint(); return; }
    S.test[key] = { loading: true }; paint();
    call('sm_test_id', { id: v, platform: S.platform, type: type }).then(function (r) { S.test[key] = { data: r }; paint(); }).catch(function (e) { S.test[key] = { err: e.message || 'Erreur' }; paint(); });
  }
  function replaceId(platform, type, q, id, afterDone) {
    var r = platform === S.platform ? rowOf(type) : null, s = r ? r.qualities[q] : null;
    return call('sm_test_id', { id: id, platform: platform, type: type }).then(function (t) {
      if (!t.exists) throw new Error(t.message);
      var m = (t.margins || []).filter(function (x) { return x.quality === q; })[0];
      var html = '<p><b>' + esc(QN[q]) + '</b> · ' + esc(platform) + ' › ' + esc(type) + '</p><div class="cn-pl"><div class="cn-pl-g"><span>Ancien ID</span><b>' + (s && s.id !== null ? esc(s.id) + (s.name ? ' — ' + esc(s.name) : '') : 'aucun') + '</b><span>Nouvel ID</span><b>' + esc(id) + ' — ' + esc(t.name) + '</b><span>Prix chez MoreThanPanel</span><b>' + money(t.rate) + ' / 1000</b>' +
        (m ? '<span>Ton prix de vente</span><b>' + money(m.sell1k) + '</b><span>Ta marge</span><b class="' + (m.loss ? 'bad' : 'ok') + '">' + (m.marginPct === null ? '—' : nf(m.marginPct, 1) + ' %') + '</b>' : '') + '</div></div>' +
        (t.match && t.match.mismatch ? '<ul class="cn-dlg-w"><li>' + esc(t.match.notes.join(' ')) + '</li></ul>' : '') +
        '<p class="cn-dlg-n">Les prochaines commandes de ce service et de cette qualité iront vers ce nouvel ID. Un point de sauvegarde est pris avant.' + (m && m.loss ? ' <b>Attention : avec cet ID chaque vente perd de l’argent.</b>' : '') + '</p>';
      return openDlg({ title: 'Remplacer l’ID ?', html: html, ok: m && m.loss ? 'Enregistrer malgré la perte' : 'Remplacer l’ID', danger: !!(m && m.loss), kind: 'cn-wide' }).then(function (ok) {
        if (!ok) return null;
        setInd('saving');
        return call('pw_set_id', { platform: platform, type: type, quality: q, serviceId: id, confirm: true, acceptLoss: !!(m && m.loss) }).then(function (res) {
          S.msg = 'ID ' + res.applied.to + ' enregistré pour ' + QN[q] + ' (« ' + res.applied.name + ' »).' + (res.warnings && res.warnings.length ? ' ' + res.warnings.join(' ') : '');
          setInd('saved', hhmm()); delete S.test[platform + '|' + type + '|' + q]; var dd = S.drafts[platform + '|' + type]; if (dd && dd[q]) { delete dd[q].id; saveDrafts(); }
          if (window.loadServiceMapAdmin) { try { window.loadServiceMapAdmin(); } catch (e) { /* l'autre écran se recharge à l'ouverture */ } }
          if (afterDone) afterDone(); return load(S.platform, true);
        });
      });
    }).catch(function (e) { setInd('error', e.message || 'Erreur'); S.msg = ''; paint(); return noteText('Rien n’a été enregistré.\n\n' + (e.message || 'Erreur'), 'Enregistrement refusé', 'bad'); });
  }
  function openCmp(type, q) {
    S.cmp = { type: type, quality: q, loading: true, err: '', data: null, q: '', sort: 'rate', show: 12 }; paint();
    var el = document.getElementById('sv-cmp'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    runCmp();
  }
  function runCmp() {
    var c = S.cmp; if (!c) return; c.loading = true; c.err = ''; paint();
    call('sm_compare', { platform: S.platform, type: c.type, q: c.q }).then(function (d) { if (S.cmp !== c) return; c.data = d; c.loading = false; paint(); })
      .catch(function (e) { if (S.cmp !== c) return; c.loading = false; c.err = e.message || 'Erreur'; paint(); });
  }
  function runCat(resetPage) {
    var c = S.cat; if (!c) return;
    var qi = document.getElementById('sv-catq'); if (qi) c.q = qi.value.trim();
    if (resetPage) c.offset = 0; c.loading = true; c.err = ''; paint();
    call('sm_catalog', { q: c.q, category: c.category, sort: c.sort, offset: c.offset, limit: 20, categories: !c.categories }).then(function (d) {
      c.loading = false; c.items = d.items; c.total = d.total; c.providerTotal = d.providerTotal; if (d.categories) c.categories = d.categories; paint();
    }).catch(function (e) { c.loading = false; c.err = e.message || 'Erreur'; paint(); });
  }
  function runStats() {
    var s = S.stats || (S.stats = { days: 30 }); s.loading = true; s.err = ''; paint();
    call('sm_stats', { days: s.days }).then(function (d) { s.data = d; s.loading = false; paint(); }).catch(function (e) { s.loading = false; s.err = e.message || 'Erreur'; paint(); });
  }
  function runLog() {
    var l = S.log || (S.log = { field: '', all: false, type: '' }); l.loading = true; l.err = ''; paint();
    call('sm_log', { platform: l.all ? '' : S.platform, type: l.all ? '' : l.type, field: l.field, limit: 60 }).then(function (d) { l.items = d.items; l.loading = false; paint(); }).catch(function (e) { l.loading = false; l.err = e.message || 'Erreur'; paint(); });
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { return navigator.clipboard.writeText(t).then(function () { S.msg = 'ID ' + t + ' copié.'; paint(); }); } } catch (e) { /* repli ci-dessous */ }
    openDlg({ title: 'Copie cet ID', html: '<p><input type="text" readonly value="' + esc(t) + '" style="width:100%;min-height:44px;font-size:1.1rem;padding:6px 10px;border:1px solid #c8d1df;border-radius:10px" onfocus="this.select()"></p>', ok: 'OK', cancel: false });
  }

  /* ---------- événements ---------- */
  function onInput(ev) {
    var t = ev.target; if (!t || !t.getAttribute) return;
    var f = t.getAttribute('data-sv-in'); if (!f) return;
    var slot = t.closest('.sv-slot'); if (!slot) return;
    var type = slot.getAttribute('data-t'), q = slot.getAttribute('data-q');
    setDraft(type, q, f, t.value);
    if (f === 'sell' || f === 'cost') refreshSlot(slot);
    var card = slot.closest('.sv-card'), st = card && card.querySelector('.sv-cstate'), dirty = priceDirty(type), txt = 'Modifications non enregistrées (gardées sur cet appareil).';
    if (dirty) {
      S.cardMsg[dkey(type)] = null;
      if (card && !st) { var foot = card.querySelector('.sv-foot'); if (foot) foot.insertAdjacentHTML('afterbegin', '<p class="sv-cstate draft" role="status">' + txt + '</p>'); }
      else if (st) { st.className = 'sv-cstate draft'; st.textContent = txt; }
    } else if (st && st.classList.contains('draft')) st.remove();
    if (S.ind.s !== 'saving') { if (!dirtyCount()) S.ind.s = 'ok'; }
    refreshInd();
  }
  function onChange(ev) {
    var t = ev.target; if (!t || !t.closest || !t.closest('#admin-services-box')) return;
    var mrf = t.getAttribute('data-mr-f');
    if (mrf) { S.ruleForm = S.ruleForm || {}; S.ruleForm.value = (document.getElementById('mr-val') || {}).value || ''; S.ruleForm[mrf] = t.value; if (mrf === 'platform') S.ruleForm.type = ''; paint(); return; }
    var opt = t.getAttribute('data-ap-opt');
    if (opt) { var patch = {}; patch[opt] = !!t.checked; pilotSave(patch, 'Réglage enregistré : ' + (t.checked ? 'activé' : 'désactivé') + '.'); return; }
    if (t.hasAttribute('data-sv-cmpsort')) { S.cmp.sort = t.value; paint(); return; }
    if (t.hasAttribute('data-sv-catcat')) { S.cat.category = t.value; runCat(true); return; }
    if (t.hasAttribute('data-sv-catsort')) { S.cat.sort = t.value; runCat(true); return; }
    if (t.hasAttribute('data-sv-statsdays')) { S.stats.days = parseInt(t.value, 10) || 30; runStats(); return; }
    if (t.hasAttribute('data-sv-logall')) { S.log.all = t.checked; runLog(); return; }
    var uf = t.getAttribute('data-sv-use-f'); if (uf && S.cat && S.cat.form) { S.cat.form[uf] = t.value; if (uf === 'platform') S.cat.form.type = ''; S.cat.test = null; paint(); }
  }
  function onClick(ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var box = document.getElementById('admin-services-box'); if (!box || !box.contains(t)) return;
    var b, a;
    if ((b = t.closest('[data-sv-go]'))) { if (window.showAdminTab) window.showAdminTab(b.getAttribute('data-sv-go')); return; }
    if ((b = t.closest('[data-sv-plat]'))) { S.platform = b.getAttribute('data-sv-plat'); S.cmp = null; S.msg = ''; S.filter = ''; load(S.platform, false); return; }
    if ((b = t.closest('[data-sv-filter]'))) { var fk = b.getAttribute('data-sv-filter'); S.filter = S.filter === fk ? '' : fk; paint(); return; }
    if ((b = t.closest('[data-ap-open]'))) { a = b.getAttribute('data-ap-open').split('|'); S.filter = ''; window.svOpen(a[0], a[1]); return; }
    if (t.closest('[data-ap-run]')) { S.pilot.msg = ''; pilotLoad(true, true); return; }
    if (t.closest('[data-ap-reload]')) { pilotLoad(false, false); return; }
    if (t.closest('[data-care-reload]')) { careLoad(); return; }
    if ((b = t.closest('[data-care-run]'))) { careRun(b.getAttribute('data-care-run') === 'dry'); return; }
    if (t.closest('[data-care-toggle]')) {
      var cs = S.care.data && S.care.data.settings; if (!cs) return;
      careSave({ repairs: !cs.repairs }, cs.repairs ? 'Réparations automatiques désactivées.' : 'Réparations automatiques activées.'); return;
    }
    if (t.closest('[data-care-save]')) {
      var rq = parseNum(document.getElementById('care-req').value), jb = parseNum(document.getElementById('care-job').value), im = parseNum(document.getElementById('care-immo').value);
      if ([rq, jb, im].some(function (n) { return isNaN(n) || n < 30 || n > 365; })) { noteText('Chaque délai doit être un nombre de jours entre 30 et 365.', 'Valeur invalide', 'bad'); return; }
      careSave({ staleRequestDays: Math.round(rq), jobDays: Math.round(jb), immoDays: Math.round(im) }, 'Délais enregistrés.'); return;
    }
    if (t.closest('[data-mt-reload]')) { maintLoad(false); return; }
    if (t.closest('[data-mt-fresh]')) { S.maint.msg = ''; maintLoad(true); return; }
    if ((b = t.closest('[data-mt-release]'))) {
      var rid = b.getAttribute('data-mt-release');
      openDlg({ title: 'Libérer la suspension', text: rid === 'global' ? 'Les nouvelles commandes de services reprendront tout de suite. À faire seulement si ton solde MoreThanPanel est rechargé.' : 'Ce service pourra de nouveau être commandé tout de suite. Si le fournisseur le refuse encore, il sera suspendu de nouveau automatiquement.', ok: 'Libérer', cancel: 'Annuler' }).then(function (yes) {
        if (!yes) return;
        call('sm_quarantine_release', { id: rid }).then(function () { S.maint.msg = 'Suspension levée.'; maintLoad(false); }).catch(function (e) { noteText('Rien n’a été changé.\n\n' + (e.message || 'Erreur'), 'Action refusée', 'bad'); });
      });
      return;
    }
    if (t.closest('[data-mt-sync]')) {
      S.maint.busy = true; paint();
      call('sm_orders_sync', {}).then(function (r) { S.maint.msg = r.ran === false ? 'Un suivi vient d’avoir lieu : rien à relire pour l’instant.' : 'Suivi terminé : ' + (r.checked || 0) + ' commande(s) lue(s), ' + (r.completed || 0) + ' terminée(s), ' + (r.refunded || 0) + ' remboursée(s), ' + (r.partial || 0) + ' partielle(s).' + (r.error ? ' Erreur : ' + r.error : ''); S.maint.busy = false; return maintLoad(false); }).catch(function (e) { S.maint.busy = false; S.maint.err = e.message || 'Erreur'; paint(); });
      return;
    }
    if (t.closest('[data-mr-add]')) {
      var rf = S.ruleForm || {}, rv = parseNum(document.getElementById('mr-val').value), cur = rulesList(S.pilot.data ? S.pilot.data.settings : S.data.settings);
      if (isNaN(rv)) { noteText('Tape un nombre (exemple 40 pour 40 %, ou 1,50 pour 1,50 $).', 'Valeur invalide', 'bad'); return; }
      var rk = rf.type ? rf.platform + '/' + rf.type : rf.platform;
      cur = cur.filter(function (x) { return x.key !== rk; }); cur.push({ key: rk, mode: rf.mode, value: String(rv) });
      S.ruleForm.value = '';
      rulesSave(cur, 'Règle de marge enregistrée : ' + ruleLabel(rk) + '.');
      return;
    }
    if ((b = t.closest('[data-mr-del]'))) {
      var dk = b.getAttribute('data-mr-del'), left = rulesList(S.pilot.data ? S.pilot.data.settings : S.data.settings).filter(function (x) { return x.key !== dk; });
      rulesSave(left, 'Règle retirée : ' + ruleLabel(dk) + '.');
      return;
    }
    if (t.closest('[data-ap-save]')) {
      var fl = parseNum(document.getElementById('ap-floor').value), tg = parseNum(document.getElementById('ap-target').value), lw = parseNum(document.getElementById('ap-low').value);
      if (isNaN(fl) || isNaN(tg) || isNaN(lw)) { noteText('Les trois champs doivent être des nombres (exemple 10 ou 12,5).', 'Valeur invalide', 'bad'); return; }
      pilotSave({ floorMargin: String(fl), targetMargin: String(tg), lowBalance: String(lw) });
      return;
    }
    if (t.closest('[data-sv-refresh]')) { load(S.platform, true); return; }
    if ((b = t.closest('[data-sv-view]'))) {
      S.view = b.getAttribute('data-sv-view');
      if (S.view === 'log') { S.log = S.log || { field: '', all: false, type: '' }; S.log.type = b.getAttribute('data-sv-logtype') || ''; paint(); runLog(); }
      else if (S.view === 'catalog') { paint(); if (!S.cat || !S.cat.items) { S.cat = S.cat || { q: '', category: '', sort: 'id', offset: 0, items: null, total: 0, categories: null }; runCat(true); } }
      else if (S.view === 'stats') { paint(); if (!S.stats || !S.stats.data) runStats(); }
      else if (S.view === 'pilot') { paint(); if (!S.pilot.data) pilotLoad(false, false); }
      else if (S.view === 'maint') { paint(); if (!S.maint.data) maintLoad(false); }
      else if (S.view === 'care') { paint(); if (!S.care.data) careLoad(); }
      else paint();
      return;
    }
    if ((b = t.closest('[data-sv-save]'))) { saveCard(b.getAttribute('data-sv-save'), b); return; }
    if ((b = t.closest('[data-sv-reset]'))) { var ty = b.getAttribute('data-sv-reset'); clearDraft(ty); S.cardMsg[dkey(ty)] = null; paint(); return; }
    if ((b = t.closest('[data-sv-test]'))) { a = b.getAttribute('data-sv-test').split('|'); testId(a[0], a[1]); return; }
    if ((b = t.closest('[data-sv-cmp]'))) { a = b.getAttribute('data-sv-cmp').split('|'); openCmp(a[0], a[1]); return; }
    if (t.closest('[data-sv-cmpclose]')) { S.cmp = null; paint(); return; }
    if (t.closest('[data-sv-cmpsearch]')) { var qi = document.getElementById('sv-cmpq'); S.cmp.q = qi ? qi.value.trim() : ''; S.cmp.show = 12; runCmp(); return; }
    if (t.closest('[data-sv-cmpmore]')) { S.cmp.show += 12; paint(); return; }
    if ((b = t.closest('[data-sv-use]'))) { a = b.getAttribute('data-sv-use').split('|'); replaceId(S.platform, a[0], a[1], a[2]); return; }
    if ((b = t.closest('[data-sv-replace]'))) { a = b.getAttribute('data-sv-replace').split('|'); replaceId(a[3] || S.platform, a[0], a[1], a[2], function () { if (S.cat) { S.cat.use = null; S.cat.test = null; } }); return; }
    if ((b = t.closest('[data-sv-keepcost]'))) {
      a = b.getAttribute('data-sv-keepcost').split('|');
      var slot = b.closest('.sv-slot'), val = slot.querySelector('[data-sv-in="cost"]').value.trim();
      if (val === '' || isNaN(parseNum(val))) { noteText('Tape d’abord un prix fournisseur valide (exemple 5,20).', 'Prix invalide', 'bad'); return; }
      call('sm_save_cost', { platform: S.platform, type: a[0], quality: a[1], cost: val }).then(function () { S.msg = 'Coût de référence enregistré : ' + val + ' $ pour 1000 (il ne sert que tant que le fournisseur ne donne pas son prix).'; setInd('saved', hhmm()); return load(S.platform, false); }).catch(function (e) { setInd('error', e.message); noteText('Rien n’a été enregistré.\n\n' + e.message, 'Enregistrement refusé', 'bad'); });
      return;
    }
    if (t.closest('[data-sv-catsearch]')) { runCat(true); return; }
    if ((b = t.closest('[data-sv-catpage]'))) { S.cat.offset = Math.max(0, S.cat.offset + parseInt(b.getAttribute('data-sv-catpage'), 10) * 20); runCat(false); return; }
    if ((b = t.closest('[data-sv-copy]'))) { copyText(b.getAttribute('data-sv-copy')); return; }
    if ((b = t.closest('[data-sv-catuse]'))) { var id = b.getAttribute('data-sv-catuse'); S.cat.use = S.cat.use === id ? null : id; S.cat.test = null; paint(); return; }
    if ((b = t.closest('[data-sv-catcheck]'))) {
      var cid = b.getAttribute('data-sv-catcheck'), u = S.cat.form; S.cat.test = { id: cid, loading: true }; paint();
      call('sm_test_id', { id: cid, platform: u.platform, type: u.type }).then(function (r) { S.cat.test = { id: cid, data: r }; if (!r.exists) S.cat.test = { id: cid, err: r.message }; paint(); }).catch(function (e) { S.cat.test = { id: cid, err: e.message }; paint(); });
      return;
    }
    if (t.closest('[data-sv-statsload]')) { runStats(); return; }
    if (t.closest('[data-sv-settings]')) {
      var fee = document.getElementById('sv-fee').value, tm = document.getElementById('sv-tm').value;
      setInd('saving');
      call('sm_settings', { feePct: fee, targetMargin: tm }).then(function (r) { S.data.settings = r.settings; setInd('saved', hhmm()); S.msg = 'Réglages enregistrés.'; if (S.stats && S.stats.data) runStats(); else paint(); }).catch(function (e) { setInd('error', e.message); noteText('Rien n’a été enregistré.\n\n' + e.message, 'Enregistrement refusé', 'bad'); });
      return;
    }
    if ((b = t.closest('[data-sv-logf]'))) { S.log.field = b.getAttribute('data-sv-logf'); runLog(); return; }
  }
  function onKey(ev) {
    if (ev.key !== 'Enter' || !ev.target) return;
    if (ev.target.id === 'sv-catq') { ev.preventDefault(); runCat(true); }
    if (ev.target.id === 'sv-cmpq') { ev.preventDefault(); var c = S.cmp; if (c) { c.q = ev.target.value.trim(); c.show = 12; runCmp(); } }
  }
  document.addEventListener('input', function (ev) { var b = document.getElementById('admin-services-box'); if (b && b.contains(ev.target)) onInput(ev); });
  document.addEventListener('change', onChange);
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  window.CNAdminServices = { _state: S, _paint: paint, parseNum: parseNum, calc: calc };
})();
