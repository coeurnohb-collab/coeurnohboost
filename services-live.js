/* =========================================================
   SERVICES EN DIRECT — écran client « Services disponibles »
   ---------------------------------------------------------
   Ajoute, en haut de l'écran « Services disponibles », une barre « En direct » et l'onglet « Tous les services » :
   le catalogue complet par réseau, avec pour chaque service les trois qualités (Standard / Premium / VIP),
   le prix pour 1000, les quantités possibles (min – max) et la disponibilité vérifiée au même moment auprès du fournisseur.
   Un appui sur « Commander » ouvre le formulaire de commande déjà réglé sur ce service et cette qualité.

   Ce que le client voit : prix, quantités, disponibilité, heure de mise à jour. JAMAIS : nom du fournisseur, ID, prix d'achat, marge
   (le serveur n'envoie pas ces informations : voir api/_lib/auto-pilot.js, fonction live()).
   Aucune promesse qui n'existe pas dans l'application (pas de « garantie » ni de « recharge automatique » affichées).

   Fichier autonome (non compris dans app.min.js) : il enveloppe showServices() sans la remplacer.
   Si la lecture en direct échoue, l'écran reste utilisable avec les prix de l'application (clairement indiqués comme tels).
   ========================================================= */
(function () {
  'use strict';
  if (window.__cnServicesLive) return;
  window.__cnServicesLive = true;

  var POLL_MS = 60000;            // actualisation toutes les 60 s tant que l'écran est ouvert et visible
  var STALE_MS = 30000;           // en dessous de 30 s, on ne relit pas à l'ouverture
  var TICK_GAP = 20 * 60000;      // « réveil » discret du contrôle automatique côté serveur : au plus toutes les 20 min par appareil
  var S = { data: null, local: false, err: '', loading: false, mode: 'nets', plat: '', q: '', at: 0, started: false };

  /* ---------- textes (le français est la référence ; le lingála retombe sur le français comme le reste de l'application) ---------- */
  var DICT = {
    fr: { pause: 'Commandes momentanément suspendues pour vérification', susp: 'Suspendu', live: 'En direct', upd: 'Mis à jour à {t}', refresh: 'Actualiser', nets: 'Réseaux', all: 'Tous les services', search: 'Rechercher un service', every: 'Tous', per: 'pour 1000', qty: 'Quantité', order: 'Commander', na: 'Indisponible', ok: 'Disponible', cnt: '{a} services disponibles sur {n}', off: 'Lecture en direct impossible pour le moment : les prix affichés sont ceux de l’application.', stale: 'Actualisation impossible : dernières données de {t}.', unv: 'Disponibilité non vérifiée pour le moment', login: 'Connecte-toi pour voir les services en direct.', loginBtn: 'Se connecter', none: 'Aucun service trouvé.', note: 'Prix en dollars pour 1000 unités, payés depuis ton solde.', nv: 'non vérifié', load: 'Chargement…', pk: 'Packages à prix fixe', pkn: '{n} packages · dès {p} $', see: 'Voir', mon: 'Monétisation', monSub: 'Services liés à la monétisation de ton compte', open: 'Ouvrir' },
    en: { pause: 'Orders temporarily paused for checks', susp: 'Paused', live: 'Live', upd: 'Updated at {t}', refresh: 'Refresh', nets: 'Networks', all: 'All services', search: 'Search a service', every: 'All', per: 'per 1,000', qty: 'Quantity', order: 'Order', na: 'Unavailable', ok: 'Available', cnt: '{a} of {n} services available', off: 'Live reading is unavailable right now: the prices shown are the app’s prices.', stale: 'Could not refresh: latest data from {t}.', unv: 'Availability not verified right now', login: 'Sign in to see live services.', loginBtn: 'Sign in', none: 'No service found.', note: 'Prices in US dollars per 1,000 units, paid from your balance.', nv: 'not verified', load: 'Loading…', pk: 'Fixed-price packages', pkn: '{n} packages · from {p} $', see: 'View', mon: 'Monetization', monSub: 'Services related to monetizing your account', open: 'Open' },
    es: { pause: 'Pedidos suspendidos temporalmente para verificación', susp: 'Suspendido', live: 'En vivo', upd: 'Actualizado a las {t}', refresh: 'Actualizar', nets: 'Redes', all: 'Todos los servicios', search: 'Buscar un servicio', every: 'Todos', per: 'por 1000', qty: 'Cantidad', order: 'Pedir', na: 'No disponible', ok: 'Disponible', cnt: '{a} de {n} servicios disponibles', off: 'La lectura en directo no está disponible ahora: se muestran los precios de la aplicación.', stale: 'No se pudo actualizar: últimos datos de las {t}.', unv: 'Disponibilidad no verificada por ahora', login: 'Inicia sesión para ver los servicios en vivo.', loginBtn: 'Iniciar sesión', none: 'Ningún servicio encontrado.', note: 'Precios en dólares por 1000 unidades, pagados con tu saldo.', nv: 'sin verificar', load: 'Cargando…', pk: 'Paquetes de precio fijo', pkn: '{n} paquetes · desde {p} $', see: 'Ver', mon: 'Monetización', monSub: 'Servicios relacionados con la monetización de tu cuenta', open: 'Abrir' },
    it: { pause: 'Ordini temporaneamente sospesi per verifica', susp: 'Sospeso', live: 'Dal vivo', upd: 'Aggiornato alle {t}', refresh: 'Aggiorna', nets: 'Social', all: 'Tutti i servizi', search: 'Cerca un servizio', every: 'Tutti', per: 'per 1000', qty: 'Quantità', order: 'Ordina', na: 'Non disponibile', ok: 'Disponibile', cnt: '{a} servizi disponibili su {n}', off: 'Lettura in tempo reale non disponibile al momento: i prezzi mostrati sono quelli dell’app.', stale: 'Aggiornamento impossibile: ultimi dati delle {t}.', unv: 'Disponibilità non verificata al momento', login: 'Accedi per vedere i servizi in tempo reale.', loginBtn: 'Accedi', none: 'Nessun servizio trovato.', note: 'Prezzi in dollari per 1000 unità, pagati con il tuo saldo.', nv: 'non verificato', load: 'Caricamento…', pk: 'Pacchetti a prezzo fisso', pkn: '{n} pacchetti · da {p} $', see: 'Vedi', mon: 'Monetizzazione', monSub: 'Servizi legati alla monetizzazione del tuo account', open: 'Apri' },
    pt: { pause: 'Pedidos suspensos temporariamente para verificação', susp: 'Suspenso', live: 'Ao vivo', upd: 'Atualizado às {t}', refresh: 'Atualizar', nets: 'Redes', all: 'Todos os serviços', search: 'Pesquisar um serviço', every: 'Todos', per: 'por 1000', qty: 'Quantidade', order: 'Pedir', na: 'Indisponível', ok: 'Disponível', cnt: '{a} de {n} serviços disponíveis', off: 'A leitura em tempo real não está disponível agora: os preços mostrados são os do aplicativo.', stale: 'Não foi possível atualizar: últimos dados das {t}.', unv: 'Disponibilidade não verificada no momento', login: 'Entre para ver os serviços ao vivo.', loginBtn: 'Entrar', none: 'Nenhum serviço encontrado.', note: 'Preços em dólares por 1000 unidades, pagos com o seu saldo.', nv: 'não verificado', load: 'Carregando…', pk: 'Pacotes de preço fixo', pkn: '{n} pacotes · a partir de {p} $', see: 'Ver', mon: 'Monetização', monSub: 'Serviços ligados à monetização da sua conta', open: 'Abrir' },
    de: { pause: 'Bestellungen vorübergehend zur Prüfung ausgesetzt', susp: 'Ausgesetzt', live: 'Live', upd: 'Aktualisiert um {t}', refresh: 'Aktualisieren', nets: 'Netzwerke', all: 'Alle Dienste', search: 'Dienst suchen', every: 'Alle', per: 'pro 1000', qty: 'Menge', order: 'Bestellen', na: 'Nicht verfügbar', ok: 'Verfügbar', cnt: '{a} von {n} Diensten verfügbar', off: 'Live-Abfrage derzeit nicht möglich: Es werden die Preise der App angezeigt.', stale: 'Aktualisierung nicht möglich: letzte Daten von {t}.', unv: 'Verfügbarkeit derzeit nicht geprüft', login: 'Melde dich an, um die Live-Dienste zu sehen.', loginBtn: 'Anmelden', none: 'Kein Dienst gefunden.', note: 'Preise in US-Dollar pro 1000 Einheiten, bezahlt von deinem Guthaben.', nv: 'nicht geprüft', load: 'Wird geladen…', pk: 'Pakete zum Festpreis', pkn: '{n} Pakete · ab {p} $', see: 'Ansehen', mon: 'Monetarisierung', monSub: 'Dienste rund um die Monetarisierung deines Kontos', open: 'Öffnen' },
    sw: { pause: 'Oda zimesitishwa kwa muda kwa ukaguzi', susp: 'Imesitishwa', live: 'Moja kwa moja', upd: 'Imesasishwa saa {t}', refresh: 'Sasisha', nets: 'Mitandao', all: 'Huduma zote', search: 'Tafuta huduma', every: 'Zote', per: 'kwa 1000', qty: 'Kiasi', order: 'Agiza', na: 'Haipatikani', ok: 'Inapatikana', cnt: 'Huduma {a} kati ya {n} zinapatikana', off: 'Kusoma moja kwa moja hakuwezekani sasa: bei zinazoonyeshwa ni za programu.', stale: 'Haikuweza kusasisha: data ya mwisho ya saa {t}.', unv: 'Upatikanaji haujathibitishwa kwa sasa', login: 'Ingia ili kuona huduma za moja kwa moja.', loginBtn: 'Ingia', none: 'Hakuna huduma iliyopatikana.', note: 'Bei ni kwa dola za Marekani kwa vitengo 1000, zinalipwa kutoka salio lako.', nv: 'haijathibitishwa', load: 'Inapakia…', pk: 'Vifurushi vya bei maalum', pkn: 'Vifurushi {n} · kuanzia {p} $', see: 'Tazama', mon: 'Uchumaji wa mapato', monSub: 'Huduma zinazohusu kuchuma mapato kwenye akaunti yako', open: 'Fungua' }
  };
  function lang() { try { return (typeof currentLang !== 'undefined' && currentLang) || 'fr'; } catch (e) { return 'fr'; } }
  function L() { return DICT[lang()] || DICT.fr; }
  function tx(k, v) { var s = L()[k] || DICT.fr[k] || k; if (v) Object.keys(v).forEach(function (n) { s = s.replace('{' + n + '}', v[n]); }); return s; }
  function loc() { var l = lang(); return l === 'ln' ? 'fr' : l; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n, d) { try { return Number(n).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); } catch (e) { return String(Number(n).toFixed(d)); } }
  function hhmm(iso) { var d = iso ? new Date(iso) : new Date(); if (isNaN(d.getTime())) d = new Date(); try { return d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); } catch (e) { return d.toTimeString().slice(0, 5); } }

  /* ---------- style (couleurs unies, aucune image de fond, aucun dégradé) ---------- */
  function injectCss() {
    if (document.getElementById('sl-css')) return;
    var st = document.createElement('style'); st.id = 'sl-css';
    st.textContent = [
      '#sl-box{margin:0 0 16px}',
      '.sl-bar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:10px 12px;border:1px solid var(--line,#e2e6ee);border-radius:14px;background:#fff;font-size:.82rem;color:var(--ink-2,#38435a);line-height:1.35}',
      '.sl-bar b{color:var(--ink,#141a26)}',
      '.sl-txt{flex:1 1 180px;min-width:0}',
      '.sl-dot{width:9px;height:9px;border-radius:50%;background:#15693a;flex:none}',
      '.sl-dot.warn{background:#b7791f}.sl-dot.off{background:#8a94a6}',
      '.sl-ref{margin-left:auto;flex:none;appearance:none;-webkit-appearance:none;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);border-radius:10px;min-height:36px;padding:0 12px;font:inherit;font-weight:600;cursor:pointer}',
      '.sl-ref:disabled{opacity:.6;cursor:default}',
      '.sl-warn{flex-basis:100%;color:#7a4a00;background:#fcf1d8;border:1px solid #f0d58e;border-radius:10px;padding:6px 10px;font-size:.78rem}',
      '.sl-tabs{display:flex;gap:8px;margin:12px 0}',
      '.sl-tab{flex:1;min-height:46px;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);border-radius:12px;font:inherit;font-weight:600;cursor:pointer}',
      '.sl-tab[aria-selected="true"]{background:var(--night,#14263f);border-color:var(--night,#14263f);color:#fff}',
      '.sl-tab:focus-visible,.sl-chip:focus-visible,.sl-ref:focus-visible,.sl-go:focus-visible{outline:2px solid var(--action,#1d4f91);outline-offset:2px}',
      '.sl-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;-webkit-overflow-scrolling:touch;scrollbar-width:thin}',
      '.sl-chip{flex:none;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;white-space:nowrap}',
      '.sl-chip[aria-pressed="true"]{background:var(--night,#14263f);border-color:var(--night,#14263f);color:#fff}',
      '.sl-q{width:100%;min-height:46px;margin:0 0 6px;box-sizing:border-box}',
      '.sl-p{margin:16px 0 8px;display:flex;align-items:center;gap:10px}',
      '.sl-p h3{margin:0;font-size:1rem;color:var(--ink,#141a26)}',
      '.sl-ico .p-icon{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center}',
      '.sl-ico .p-icon svg{width:55%;height:55%}',
      '.sl-svc{border:1px solid var(--line,#e2e6ee);background:#fff;border-radius:14px;padding:12px 12px 4px;margin:0 0 10px}',
      '.sl-svc h4{margin:0 0 4px;font-size:.95rem;color:var(--ink,#141a26)}',
      '.sl-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:2px 10px;align-items:center;padding:10px 0;border-top:1px solid var(--line,#e2e6ee)}',
      '.sl-qn{font-weight:700;color:var(--ink,#141a26);font-size:.88rem}',
      '.sl-qd{display:block;font-size:.72rem;color:var(--muted,#5d6779);line-height:1.3;margin-top:2px}',
      '.sl-qd .sl-ok{color:#15693a;font-weight:600}.sl-qd .sl-nv{color:#7a4a00;font-weight:600}',
      '.sl-pr{font-weight:700;color:var(--ink,#141a26);text-align:right;white-space:nowrap}',
      '.sl-pr small{display:block;font-weight:500;color:var(--muted,#5d6779);font-size:.68rem}',
      '.sl-go{min-height:42px;padding:0 14px;font-size:.82rem;border-radius:10px}',
      '.sl-na{display:inline-block;min-height:42px;line-height:42px;padding:0 10px;font-size:.78rem;font-weight:600;color:var(--muted,#5d6779);text-align:center}',
      '.sl-more{border:1px solid var(--line,#e2e6ee);background:#fff;border-radius:14px;padding:12px;margin:14px 0 0}',
      '.sl-more h4{margin:0 0 4px;font-size:.95rem;color:var(--ink,#141a26)}',
      '.sl-mr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--line,#e2e6ee)}',
      '.sl-mr:first-of-type{border-top:0}',
      '.sl-mr b{display:block;font-size:.88rem;color:var(--ink,#141a26)}.sl-mr span{display:block;font-size:.76rem;color:var(--muted,#5d6779);line-height:1.3}',
      '.sl-sm{min-height:40px;padding:0 14px;font-size:.8rem;flex:none}',
      '.sl-sm:focus-visible{outline:2px solid var(--action,#1d4f91);outline-offset:2px}',
      '.sl-note,.sl-empty{margin:10px 2px;font-size:.78rem;color:var(--muted,#5d6779)}',
      '.sl-login{padding:14px;border:1px solid var(--line,#e2e6ee);border-radius:14px;background:#fff;text-align:center}',
      '.sl-login p{margin:0 0 10px}',
      '@media (prefers-reduced-motion:no-preference){.sl-tab,.sl-chip{transition:background-color .15s ease,color .15s ease,border-color .15s ease}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- données ---------- */
  function guest() { try { return typeof currentUser === 'undefined' || !currentUser || typeof auth === 'undefined' || !auth || !auth.currentUser; } catch (e) { return true; } }
  /* Repli : les prix et quantités de l'application elle-même, présentés comme tels (jamais comme une lecture en direct). */
  function localData() {
    var total = 0, plats = [];
    (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).forEach(function (p) {
      var services = ((typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[p.id]) || []).map(function (s) {
        var q = {};
        QUALITY_TIERS.forEach(function (t) { total++; q[t.id] = { price: s.price[t.id], available: true, verified: false, min: s.min, max: s.max }; });
        return { type: s.type, label: s.label, qualities: q };
      });
      if (services.length) plats.push({ id: p.id, name: p.name, services: services });
    });
    return { success: true, updatedAt: null, source: 'none', platforms: plats, summary: { total: total, available: total, unavailable: 0, unverified: total } };
  }
  /* Le formulaire de commande lit SERVICE_CATALOG : on y recopie les prix reçus, pour que « prix affiché » = « prix payé » même si l'admin vient de les changer. */
  function syncPrices(d) {
    try {
      d.platforms.forEach(function (p) {
        var list = SERVICE_CATALOG[p.id]; if (!list) return;
        p.services.forEach(function (s) {
          var local = list.filter(function (x) { return x.type === s.type; })[0]; if (!local) return;
          Object.keys(s.qualities).forEach(function (q) {
            var v = Number(s.qualities[q].price);
            if (isFinite(v) && v > 0 && local.price) local.price[q] = v;
          });
        });
      });
    } catch (e) { /* le catalogue local reste tel quel */ }
  }
  function refresh() {
    if (S.loading) return;
    if (guest()) { S.err = 'guest'; renderAll(); return; }
    S.loading = true; S.err = ''; renderBar();
    var tok;
    auth.currentUser.getIdToken().then(function (t) {
      tok = t;
      return fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: tok, action: 'services_live' }) });
    }).then(function (r) { return r.json().catch(function () { return null; }); }).then(function (d) {
      if (!d || !d.success || !Array.isArray(d.platforms)) throw new Error('bad');
      S.data = d; S.local = false; S.err = ''; syncPrices(d);
    }).catch(function () {
      S.err = 'offline';
      if (!S.data) { S.data = localData(); S.local = true; }
    }).then(function () { S.loading = false; S.at = Date.now(); renderAll(); });
  }
  /* Réveil discret du contrôle automatique côté serveur (visite d'un client) : au plus une fois toutes les 20 min et par appareil. */
  function tick() {
    if (guest()) return;
    var now = Date.now();
    try { var last = Number(localStorage.getItem('cn_sl_tick') || 0); if (now - last < TICK_GAP) return; localStorage.setItem('cn_sl_tick', String(now)); } catch (e) { /* stockage bloqué : le serveur limite de toute façon */ }
    auth.currentUser.getIdToken().then(function (t) { return fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: t, action: 'services_tick' }) }); }).catch(function () { /* facultatif */ });
  }

  /* ---------- dessin ---------- */
  function box() { return document.getElementById('sl-box'); }
  function ensureBox() {
    var view = document.getElementById('view-services'); if (!view) return null;
    var b = box(); if (b) return b;
    var wrap = view.querySelector('.wrap'); if (!wrap) return null;
    injectCss();
    b = document.createElement('div'); b.id = 'sl-box';
    b.innerHTML = '<div id="sl-bar" class="sl-bar" role="status" aria-live="polite"></div><div id="sl-tabs" class="sl-tabs" role="tablist"></div><div id="sl-panel" hidden></div>';
    var search = document.getElementById('platform-search');
    wrap.insertBefore(b, search && search.parentNode === wrap ? search : null);
    b.addEventListener('click', onClick);
    b.addEventListener('input', onInput);
    return b;
  }
  function liveMode() { return !!(S.data && !S.local && S.data.source === 'live' && S.err !== 'offline'); }
  function isPaused() { return !!(S.data && !S.local && S.data.summary && S.data.summary.paused); }
  function visibleServices(p) { return p.services.filter(function (s) { return liveMode() ? QUALITY_TIERS.some(function (t) { return s.qualities[t.id] && s.qualities[t.id].available; }) : true; }); }
  function renderBar() {
    var el = document.getElementById('sl-bar'); if (!el) return;
    var d = S.data, h;
    if (!d) { el.innerHTML = '<span class="sl-dot off"></span><span class="sl-txt"><b>' + esc(tx('live')) + '</b> · ' + esc(tx('load')) + '</span>'; return; }
    var live = !S.local && d.source === 'live' && S.err !== 'offline';
    var dot = live ? '' : (S.local ? ' off' : ' warn');
    h = '<span class="sl-dot' + dot + '"></span><span class="sl-txt"><b>' + esc(tx('live')) + '</b>';
    if (!S.local) {
      h += ' · ' + esc(tx('upd', { t: hhmm(d.updatedAt) }));
      if (d.summary && d.summary.total) h += ' · ' + esc(tx('cnt', { a: d.summary.available, n: d.summary.total }));
    }
    h += '</span><button type="button" class="sl-ref" data-sl-refresh="1"' + (S.loading ? ' disabled' : '') + '>' + esc(S.loading ? tx('load') : tx('refresh')) + '</button>';
    if (S.local) h += '<span class="sl-warn">' + esc(tx('off')) + '</span>';
    else if (S.err === 'offline') h += '<span class="sl-warn">' + esc(tx('stale', { t: hhmm(d.updatedAt) })) + '</span>';
    else if (d.source !== 'live') h += '<span class="sl-warn">' + esc(tx('unv')) + '</span>';
    if (!S.local && d.summary && d.summary.paused) h += '<span class="sl-warn">' + esc(tx('pause')) + '</span>';
    el.innerHTML = h;
  }
  function renderTabs() {
    var el = document.getElementById('sl-tabs'); if (!el) return;
    el.innerHTML = [['nets', tx('nets')], ['all', tx('all')]].map(function (x) { return '<button type="button" role="tab" class="sl-tab" data-sl-tab="' + x[0] + '" aria-selected="' + (S.mode === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('');
  }
  function platName(id, fallback) { var p = (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).filter(function (x) { return x.id === id; })[0]; return p ? p.name : fallback; }
  function platIcon(id) { var p = (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).filter(function (x) { return x.id === id; })[0]; return p && typeof platformBadgeHTML === 'function' ? platformBadgeHTML(p) : ''; }
  function svcLabel(pid, s) { var l = ((typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[pid]) || []).filter(function (x) { return x.type === s.type; })[0]; return l ? l.label : s.label; }
  function rowHtml(pid, s, tier) {
    var q = s.qualities[tier.id]; if (!q) return '';
    if (!q.available && liveMode()) return '';   // lecture en direct : seuls les services réellement disponibles et vérifiés sont montrés
    var avail = q.available && !isPaused(), desc;
    if (!avail) desc = esc(tx('qty')) + ' ' + num(q.min, 0) + ' – ' + num(q.max, 0);
    else desc = esc(tx('qty')) + ' ' + num(q.min, 0) + ' – ' + num(q.max, 0) + ' · ' + (q.verified ? '<span class="sl-ok">' + esc(tx('ok')) + '</span>' : '<span class="sl-nv">' + esc(tx('nv')) + '</span>');
    return '<div class="sl-row"><div><span class="sl-qn">' + esc(tier.name) + '</span><span class="sl-qd">' + desc + '</span></div>' +
      '<div class="sl-pr">' + num(q.price, 2) + ' $<small>' + esc(tx('per')) + '</small></div>' +
      (avail ? '<button type="button" class="btn btn-primary sl-go" data-sl-order="' + esc(pid + '|' + s.type + '|' + tier.id) + '" aria-label="' + esc(tx('order') + ' ' + svcLabel(pid, s) + ' ' + tier.name) + '">' + esc(tx('order')) + '</button>' : '<span class="sl-na">' + esc(isPaused() && q.available ? tx('susp') : tx('na')) + '</span>') + '</div>';
  }
  function renderPanel() {
    var el = document.getElementById('sl-panel'); if (!el) return;
    var show = S.mode === 'all';
    el.hidden = !show;
    var search = document.getElementById('platform-search'), grid = document.getElementById('platform-grid'), empty = grid && grid.parentElement ? grid.parentElement.querySelector('.platform-search-empty') : null;
    if (search) search.style.display = show ? 'none' : '';
    if (grid) grid.style.display = show ? 'none' : '';
    if (empty) empty.style.display = show ? 'none' : '';
    var sub = document.querySelector('#view-services [data-i18n="platforms_pick_sub"]'); if (sub) sub.style.display = show ? 'none' : '';
    if (!show) return;
    if (S.err === 'guest') {
      el.innerHTML = '<div class="sl-login"><p>' + esc(tx('login')) + '</p><button type="button" class="btn btn-primary" data-sl-login="1">' + esc(tx('loginBtn')) + '</button></div>';
      return;
    }
    var d = S.data;
    if (!d) { el.innerHTML = '<p class="sl-empty">' + esc(tx('load')) + '</p>'; return; }
    if (!document.getElementById('sl-q')) {
      el.innerHTML = '<div id="sl-chips" class="sl-chips"></div><input type="search" id="sl-q" class="text-input sl-q" autocomplete="off" placeholder="' + esc(tx('search')) + '" aria-label="' + esc(tx('search')) + '"><div id="sl-list"></div><div id="sl-more"></div><p class="sl-note">' + esc(tx('note')) + '</p>';
    }
    var chips = document.getElementById('sl-chips');
    chips.innerHTML = '<button type="button" class="sl-chip" data-sl-plat="" aria-pressed="' + (S.plat === '') + '">' + esc(tx('every')) + '</button>' +
      d.platforms.filter(function (p) { return visibleServices(p).length; }).map(function (p) { return '<button type="button" class="sl-chip" data-sl-plat="' + esc(p.id) + '" aria-pressed="' + (S.plat === p.id) + '">' + esc(platName(p.id, p.name)) + '</button>'; }).join('');
    renderList();
  }
  function renderList() {
    var list = document.getElementById('sl-list'), d = S.data; if (!list || !d) return;
    var q = S.q.trim().toLowerCase(), out = '';
    d.platforms.forEach(function (p) {
      if (S.plat && S.plat !== p.id) return;
      var pn = platName(p.id, p.name), services = visibleServices(p).filter(function (s) { return !q || (svcLabel(p.id, s) + ' ' + pn).toLowerCase().indexOf(q) >= 0; });
      if (!services.length) return;
      out += '<div class="sl-p"><span class="sl-ico">' + platIcon(p.id) + '</span><h3>' + esc(pn) + '</h3></div>' +
        services.map(function (s) { return '<div class="sl-svc"><h4>' + esc(svcLabel(p.id, s)) + '</h4>' + QUALITY_TIERS.map(function (t) { return rowHtml(p.id, s, t); }).join('') + '</div>'; }).join('');
    });
    list.innerHTML = out || '<p class="sl-empty">' + esc(tx('none')) + '</p>';
    renderMore();
  }
  /* Raccourcis vers les packages à prix fixe (formulaire de commande) et vers la Monétisation : mêmes prix que le reste de l'application. */
  function renderMore() {
    var el = document.getElementById('sl-more'), d = S.data; if (!el || !d) return;
    if (S.q.trim()) { el.innerHTML = ''; return; }
    var rows = '';
    d.platforms.forEach(function (p) {
      if (S.plat && S.plat !== p.id) return;
      var bl = (typeof BUNDLES !== 'undefined' && BUNDLES[p.id]) || [];
      if (!bl.length || typeof bundlePrice !== 'function') return;
      var min = Math.min.apply(null, bl.map(function (b) { return bundlePrice(p.id, b); }));
      if (!isFinite(min) || min <= 0) return;
      rows += '<div class="sl-mr"><div><b>' + esc(platName(p.id, p.name)) + '</b><span>' + esc(tx('pkn', { n: bl.length, p: num(min, 2) })) + '</span></div><button type="button" class="btn btn-outline sl-sm" data-sl-pkg="' + esc(p.id) + '">' + esc(tx('see')) + '</button></div>';
    });
    var h = rows ? '<div class="sl-more"><h4>' + esc(tx('pk')) + '</h4>' + rows + '</div>' : '';
    if (!S.plat && typeof showMonetization === 'function' && typeof MONETIZATION_SERVICES !== 'undefined' && MONETIZATION_SERVICES.length) {
      h += '<div class="sl-more"><h4>' + esc(tx('mon')) + '</h4><div class="sl-mr"><div><span>' + esc(tx('monSub')) + '</span></div><button type="button" class="btn btn-outline sl-sm" data-sl-mon="1">' + esc(tx('open')) + '</button></div></div>';
    }
    el.innerHTML = h;
  }
  function renderAll() { if (!ensureBox()) return; renderBar(); renderTabs(); renderPanel(); }

  /* ---------- actions ---------- */
  function order(pid, type, tier) {
    if (guest()) { if (typeof openAuth === 'function') openAuth('register'); return; }
    if (typeof openOrderForm !== 'function') return;
    openOrderForm(pid);
    var idx = -1; ((typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[pid]) || []).forEach(function (s, i) { if (s.type === type) idx = i; });
    var sel = document.getElementById('order-service-select');
    if (idx >= 0 && sel) sel.value = String(idx);
    if (typeof selectQuality === 'function') selectQuality(tier); else if (typeof onOrderInputChange === 'function') onOrderInputChange();
    var qty = document.getElementById('order-qty'); if (qty && qty.focus) { try { qty.focus({ preventScroll: true }); } catch (e) { /* ancien navigateur */ } }
  }
  function onClick(e) {
    var t = e.target, b;
    if ((b = t.closest('[data-sl-order]'))) { var a = b.getAttribute('data-sl-order').split('|'); order(a[0], a[1], a[2]); return; }
    if ((b = t.closest('[data-sl-tab]'))) { S.mode = b.getAttribute('data-sl-tab'); renderTabs(); renderPanel(); if (S.mode === 'all' && (!S.data || Date.now() - S.at > STALE_MS)) refresh(); return; }
    if ((b = t.closest('[data-sl-plat]'))) { S.plat = b.getAttribute('data-sl-plat'); renderPanel(); return; }
    if ((b = t.closest('[data-sl-pkg]'))) {
      var pid = b.getAttribute('data-sl-pkg');
      if (guest()) { if (typeof openAuth === 'function') openAuth('register'); return; }
      if (typeof openOrderForm === 'function') { openOrderForm(pid); setTimeout(function () { var bx = document.getElementById('bundles-box'); if (bx && bx.scrollIntoView && !bx.classList.contains('hidden')) { try { bx.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (er) { /* ancien navigateur */ } } }, 120); }
      return;
    }
    if (t.closest('[data-sl-mon]')) { if (guest()) { if (typeof openAuth === 'function') openAuth('register'); return; } if (typeof showMonetization === 'function') showMonetization(); return; }
    if (t.closest('[data-sl-refresh]')) { refresh(); return; }
    if (t.closest('[data-sl-login]')) { if (typeof openAuth === 'function') openAuth('login'); }
  }
  function onInput(e) { if (e.target && e.target.id === 'sl-q') { S.q = e.target.value || ''; renderList(); } }
  function visible() { var v = document.getElementById('view-services'); return !!v && !v.classList.contains('hidden') && document.visibilityState !== 'hidden'; }
  function onShow() {
    if (!ensureBox()) return;
    renderAll();
    if (!S.data || Date.now() - S.at > STALE_MS) refresh();
    tick();
    if (!S.started) {
      S.started = true;
      setInterval(function () { if (visible() && !S.loading) refresh(); }, POLL_MS);
      document.addEventListener('visibilitychange', function () { if (visible() && Date.now() - S.at > STALE_MS) refresh(); });
    }
  }

  /* showServices() est enveloppée, jamais remplacée : l'écran d'origine (grille des réseaux) s'affiche toujours d'abord. */
  function wrap() {
    if (typeof window.showServices !== 'function' || window.showServices.__sl) return typeof window.showServices === 'function';
    var orig = window.showServices;
    var w = function () { var r = orig.apply(this, arguments); try { onShow(); } catch (e) { /* l'écran d'origine reste utilisable */ } return r; };
    w.__sl = true; window.showServices = w;
    return true;
  }
  if (!wrap()) { var n = 0, iv = setInterval(function () { if (wrap() || ++n > 40) clearInterval(iv); }, 300); }
  window.cnServicesLive = { refresh: refresh, state: S };
})();
