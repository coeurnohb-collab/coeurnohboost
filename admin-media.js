/* admin-media.js — Administration : onglet « Vitrine & médias » (page administrateur uniquement).
   Deux espaces SÉPARÉS, chacun avec son formulaire de publication, sa liste et ses chiffres :
     • « Page d'accueil » : photos et vidéos qui défilent sous les boutons de connexion (billboard.js, 8 au plus).
       Chiffres : vues (le média est resté 1 seconde à l'écran d'un visiteur) et clics ;
     • « Moteurs de recherche » : chaque média a sa page publique /galerie/<id>-<titre> et entre dans /sitemap-media.xml
       (Google, Bing, DuckDuckGo, Yahoo, Yandex, Apple…). Chiffres : visites réelles, provenance (Google, Bing…), partages,
       passages des robots. Outils : « Tester mes pages », « Prévenir Bing, Yandex et les autres », boutons de partage.
   Un média peut être dans les deux espaces (case à cocher). Une seule bibliothèque, un seul document Firestore :
   pricing/media_center (lisible par tous, modifiable par l'administrateur). Les chiffres sont gardés et lus par le serveur
   (api/payments-actions : media_stats, media_index, media_check) : aucune règle Firestore à changer.
   Rien n'est supprimé de Cloudinary : retirer un média le retire seulement de l'accueil et/ou de la galerie. */
(function () {
  'use strict';
  if (window.__cnMediaAdmin) return; window.__cnMediaAdmin = true;

  var DOC = 'media_center', MAX_ITEMS = 60, MAX_HOME = 8, ORIGIN = 'https://coeurnohuniverse.com';
  var MAX_IMG_MB = 10, MAX_VID_MB = 60;
  var S = { on: true, interval: 5, items: [], loaded: false, busy: false, saving: false, tab: 'home', stats: null, totals: null, statsAt: '', statsErr: '', check: null, checking: false, indexing: false };
  var root = null, st = null, saveTimer = 0, indexTimer = 0, lastIndex = 0;

  var SRC_LABEL = { google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', yandex: 'Yandex', baidu: 'Baidu', other_search: 'Autres moteurs', ai: 'Assistants IA', social: 'Réseaux sociaux', site: 'Depuis le site', direct: 'Accès direct', other: 'Autres' };
  var SRC_ORDER = ['google', 'bing', 'duckduckgo', 'yahoo', 'yandex', 'baidu', 'other_search', 'ai', 'social', 'site', 'direct', 'other'];
  var SEARCH = ['google', 'bing', 'duckduckgo', 'yahoo', 'yandex', 'baidu', 'other_search'];
  var BOT_LABEL = { google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', yandex: 'Yandex', baidu: 'Baidu', apple: 'Apple (Safari, Siri)', seznam: 'Seznam', naver: 'Naver', qwant: 'Qwant', preview: 'Aperçus WhatsApp, Facebook, X', other_bot: 'Autres robots' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, el) { return (el || root).querySelector(sel); }
  function n0(v) { return (Math.max(0, Math.floor(+v || 0))).toLocaleString('fr-FR'); }
  function newId() {
    var id;
    do { id = (Math.random().toString(36).slice(2, 10) + 'xxxxxxxx').slice(0, 8); } while (S.items.some(function (x) { return x.id === id; }));
    return id;
  }
  function slugify(s) {
    var o = String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/g, '');
    return o || 'media';
  }
  function pageUrl(it) { return ORIGIN + '/galerie/' + it.id + '-' + slugify(it.title || it.alt); }
  function isVideo(it) { return /\/video\/upload\//.test(it.url || ''); }
  function thumb(it, w, h) {
    var m = /^(https:\/\/res\.cloudinary\.com\/[^\/]+\/(image|video)\/upload\/)(v\d+\/.+)$/.exec(it.url || '');
    if (!m) return it.url || '';
    if (m[2] === 'video') return m[1] + 'so_0,c_fill,w_' + w + ',h_' + h + ',f_jpg,q_auto/' + m[3].replace(/\.[A-Za-z0-9]{2,5}$/, '') + '.jpg';
    return m[1] + 'c_fill,w_' + w + ',h_' + h + ',f_auto,q_auto/' + m[3];
  }
  function fmtDur(s) { s = Math.round(+s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function fmtDate(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function shareUrl(net, it) {
    var base = pageUrl(it), t = encodeURIComponent(it.title || 'Coeurnoh Universe');
    var u = function (src) { return encodeURIComponent(base + '?utm_source=' + src); };
    if (net === 'whatsapp') return 'https://wa.me/?text=' + t + '%20' + u('whatsapp');
    if (net === 'facebook') return 'https://www.facebook.com/sharer/sharer.php?u=' + u('facebook');
    if (net === 'x') return 'https://twitter.com/intent/tweet?url=' + u('x') + '&text=' + t;
    if (net === 'telegram') return 'https://t.me/share/url?url=' + u('telegram') + '&text=' + t;
    if (net === 'linkedin') return 'https://www.linkedin.com/sharing/share-offsite/?url=' + u('linkedin');
    return base;
  }

  /* ---------- style ---------- */
  function injectStyle() {
    var old = document.getElementById('cnm-style'); if (old) old.remove();
    st = document.createElement('style'); st.id = 'cnm-style';
    st.textContent = [
      '.cnm-tabs{display:flex;gap:6px;background:#eef1f6;border-radius:14px;padding:5px;margin:0 0 16px;position:sticky;top:0;z-index:5}',
      '.cnm-tab{flex:1;min-height:46px;border:0;border-radius:10px;background:transparent;color:#28374f;font:inherit;font-weight:700;font-size:.92rem;cursor:pointer;padding:0 8px}',
      '.cnm-tab[aria-selected="true"]{background:#fff;color:#14263f;box-shadow:0 1px 4px rgba(20,38,63,.18)}',
      '.cnm-tab:focus-visible{outline:3px solid #7fa8e0;outline-offset:1px}',
      '.cnm-card{background:#fff;border:1px solid #e3e8f0;border-radius:16px;padding:16px;margin-bottom:16px}',
      '.cnm-card h3{margin:0 0 4px;font-size:1.05rem;color:#14263f}',
      '.cnm-card .cnm-sub{margin:0 0 12px;color:#5d6779;font-size:.86rem;line-height:1.5}',
      '.cnm-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #e3e8f0}.cnm-row:first-of-type{border-top:0}',
      '.cnm-row .cnm-txt{flex:1;min-width:0}.cnm-row .cnm-txt b{display:block;font-size:.95rem}.cnm-row .cnm-txt small{display:block;color:#5d6779;font-size:.8rem;line-height:1.4;margin-top:2px}',
      '.cnm-sw{appearance:none;-webkit-appearance:none;flex:none;width:48px;height:28px;border-radius:99px;background:#c3cad6;position:relative;cursor:pointer;border:0;outline-offset:3px;transition:background .15s}',
      '.cnm-sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s}',
      '.cnm-sw:checked{background:#15803d}.cnm-sw:checked::after{transform:translateX(20px)}',
      '.cnm-f{display:block;margin:0 0 10px}.cnm-f>span{display:flex;justify-content:space-between;gap:8px;font-size:.8rem;font-weight:600;margin-bottom:4px;color:#28374f}',
      '.cnm-f>span em{font-style:normal;font-weight:600;color:#5d6779}.cnm-f>span em.ok{color:#15803d}.cnm-f>span em.warn{color:#b45309}',
      '.cnm-f input[type=text],.cnm-f textarea,.cnm-f select{width:100%;box-sizing:border-box;border:1px solid #c3cad6;border-radius:10px;padding:10px 12px;font:inherit;font-size:.92rem;background:#fff;color:#141a26}',
      '.cnm-f textarea{min-height:68px;resize:vertical}',
      '.cnm-checks{display:flex;flex-wrap:wrap;gap:6px 18px;margin:2px 0 12px}',
      '.cnm-ck{display:flex;align-items:center;gap:8px;font-size:.88rem;min-height:36px}.cnm-ck input{width:20px;height:20px;flex:none}',
      '.cnm-msg{margin:8px 0 0;font-size:.85rem;line-height:1.45;min-height:1.2em}',
      '.cnm-ok{color:#15803d}.cnm-err{color:#c3183f}',
      '.cnm-bar{height:8px;border-radius:99px;background:#e3e8f0;overflow:hidden;margin-top:10px}.cnm-bar i{display:block;height:100%;width:0;background:#1d4f91;transition:width .2s}',
      '.cnm-item{padding:14px 0;border-top:1px solid #e3e8f0}',
      '.cnm-top{display:flex;align-items:center;gap:12px;margin-bottom:10px}.cnm-top .cnm-chips{margin:0;flex:1;min-width:0}',
      '.cnm-item:first-of-type{border-top:0}',
      '.cnm-th{position:relative;flex:none;width:96px;height:72px;border-radius:10px;overflow:hidden;background:#14263f}',
      '.cnm-th img{display:block;width:100%;height:100%;object-fit:cover}',
      '.cnm-vb{position:absolute;left:6px;top:6px;background:#14263f;color:#fff;font-size:.66rem;font-weight:700;border-radius:99px;padding:2px 7px}',
      '.cnm-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}',
      '.cnm-chip{font-size:.72rem;font-weight:600;border-radius:99px;padding:3px 9px;background:#eef0f3;color:#28374f}',
      '.cnm-chip.ok{background:#e6f3ec;color:#15803d}.cnm-chip.warn{background:#fdecea;color:#c3183f}',
      '.cnm-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '.cnm-acts button,.cnm-acts a,.cnm-tool{min-height:40px;padding:0 13px;border-radius:10px;border:1px solid #c3cad6;background:#fff;color:#141a26;font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}',
      '.cnm-acts .danger{color:#c3183f;border-color:#f0b7c3}',
      '.cnm-acts button[disabled],.cnm-tool[disabled]{opacity:.4;cursor:default}',
      '.cnm-tool.main{background:#1d4f91;border-color:#1d4f91;color:#fff}',
      '.cnm-tools{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}',
      '.cnm-note{background:#f3f5f9;border-radius:12px;padding:10px 12px;font-size:.84rem;line-height:1.55;margin:10px 0 0}',
      '.cnm-note ol{margin:6px 0 0;padding-left:20px}',
      '.cnm-empty{padding:18px;text-align:center;color:#5d6779;font-size:.9rem;border:1px dashed #c3cad6;border-radius:12px}',
      '.cnm-tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:0 0 10px}',
      '.cnm-tile{background:#f3f5f9;border-radius:12px;padding:10px 12px}.cnm-tile b{display:block;font-size:1.35rem;color:#14263f;line-height:1.2}.cnm-tile span{display:block;font-size:.76rem;color:#5d6779;margin-top:2px;line-height:1.35}',
      '.cnm-src{display:grid;grid-template-columns:104px 1fr auto;align-items:center;gap:8px;font-size:.82rem;margin:5px 0}',
      '.cnm-src i{display:block;height:8px;border-radius:99px;background:#e3e8f0;position:relative;overflow:hidden}.cnm-src i u{position:absolute;left:0;top:0;bottom:0;background:#28374f;border-radius:99px}.cnm-src.se i u{background:#1d4f91}',
      '.cnm-st{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.cnm-st .cnm-chip{background:#eaf0f8;color:#14263f}',
      '.cnm-share{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.cnm-share a{font-size:.78rem;font-weight:600;color:#28374f;border:1px solid #c3cad6;border-radius:99px;padding:0 12px;min-height:34px;display:inline-flex;align-items:center;text-decoration:none;background:#fff}',
      '.cnm-chk{margin:8px 0 0;padding:0;list-style:none}.cnm-chk li{display:flex;gap:8px;font-size:.84rem;line-height:1.45;padding:6px 0;border-top:1px solid #e3e8f0}.cnm-chk li:first-child{border-top:0}',
      '.cnm-chk b{flex:none;min-width:2.6em;text-align:center;border-radius:99px;padding:1px 6px;font-size:.72rem;align-self:flex-start;margin-top:2px}.cnm-chk .y b{background:#e6f3ec;color:#15803d}.cnm-chk .n b{background:#fdecea;color:#c3183f}',
      '.cnm-chk small{display:block;color:#5d6779}',
      '@media (min-width:640px){.cnm-tiles{grid-template-columns:repeat(4,1fr)}}',
      '@media (prefers-reduced-motion:reduce){.cnm-sw,.cnm-sw::after,.cnm-bar i{transition:none}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- serveur ---------- */
  async function call(action, body) {
    var tok = await auth.currentUser.getIdToken();
    var r = await fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: tok, action: action }, body || {})) });
    var j = null; try { j = await r.json(); } catch (e) { j = null; }
    if (!j) throw new Error('Le serveur n’est pas à jour : dépose api/payments-actions.js, api/_lib/payments-core.js et api/_lib/media-admin.js, puis attends la fin du déploiement Vercel (2 minutes).');
    if (!j.success) throw new Error(j.error || 'Erreur');
    return j;
  }

  /* ---------- lecture / écriture ---------- */
  function say(msg, kind) {
    var m = $('#cnm-msg'); if (!m) return;
    m.className = 'cnm-msg' + (kind ? ' cnm-' + kind : ''); m.textContent = msg || '';
  }
  function cleanForSave(it) {
    return {
      id: String(it.id), url: String(it.url), title: String(it.title || '').trim().slice(0, 90), desc: String(it.desc || '').trim().slice(0, 300),
      alt: String(it.alt || '').trim().slice(0, 125), link: String(it.link || '').trim().slice(0, 300), home: it.home === true, gallery: it.gallery === true,
      w: Math.max(0, Math.floor(+it.w || 0)), h: Math.max(0, Math.floor(+it.h || 0)), dur: Math.max(0, Math.round(+it.dur || 0)), at: String(it.at || '')
    };
  }
  async function load() {
    root.innerHTML = '<p class="muted small">Chargement…</p>';
    try {
      var snap = await db.collection('pricing').doc(DOC).get();
      var d = snap.exists ? (snap.data() || {}) : {};
      S.on = d.on !== false; S.interval = Math.min(15, Math.max(3, Math.round(+d.interval || 5)));
      S.items = (Array.isArray(d.items) ? d.items : []).filter(function (x) { return x && x.id && /^https:\/\/res\.cloudinary\.com\//.test(x.url || ''); }).slice(0, MAX_ITEMS).map(cleanForSave);
      S.loaded = true;
    } catch (e) {
      S.loaded = false;
      root.innerHTML = '<div class="cnm-card"><h3>Lecture impossible</h3><p class="cnm-sub">' + esc(e && e.code === 'permission-denied' ? 'Ton compte n’a pas la permission de lire la collection « pricing ». Connecte-toi avec le compte administrateur.' : (e && e.message) || 'Erreur inconnue') + '</p><button type="button" class="btn btn-primary" id="cnm-retry">Réessayer</button></div>';
      var r = $('#cnm-retry'); if (r) r.onclick = load;
      return;
    }
    render();
    loadStats();
  }
  async function loadStats() {
    try {
      var r = await call('media_stats');
      S.stats = r.stats || {}; S.totals = r.totals || null; S.statsAt = r.at || ''; S.statsErr = '';
    } catch (e) { S.statsErr = (e && e.message) || 'Chiffres indisponibles'; }
    paintStats();
  }
  async function save(okMsg) {
    if (S.saving) { clearTimeout(saveTimer); saveTimer = setTimeout(function () { save(okMsg); }, 400); return false; }
    S.saving = true; say('Enregistrement…', '');
    var data = { on: !!S.on, interval: S.interval, items: S.items.map(cleanForSave), updatedAt: new Date().toISOString() };
    try { data.updatedBy = auth.currentUser ? auth.currentUser.uid : ''; } catch (e) { data.updatedBy = ''; }
    try {
      await db.collection('pricing').doc(DOC).set(data);
      var t = new Date(); say((okMsg || 'Enregistré') + ' (' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + '). L’accueil se met à jour à la prochaine ouverture ; les pages des moteurs dans quelques minutes.', 'ok');
      scheduleIndex();
      return true;
    } catch (e) {
      say('Impossible d’enregistrer : ' + (e && e.code === 'permission-denied' ? 'ton compte n’a pas la permission d’écrire dans « pricing » (compte administrateur requis).' : (e && e.message) || 'erreur inconnue'), 'err');
      return false;
    } finally { S.saving = false; }
  }
  function queueSave() { clearTimeout(saveTimer); saveTimer = setTimeout(function () { save(); }, 350); }
  // Prévient automatiquement Bing, Yandex… 2 minutes après un changement (le temps que la page soit visible), si cette page reste ouverte.
  function scheduleIndex() {
    clearTimeout(indexTimer);
    if (!S.items.some(function (x) { return x.gallery; })) return;
    indexTimer = setTimeout(function () { if (Date.now() - lastIndex > 90000) pingEngines(true); }, 130000);
  }

  /* ---------- chiffres ---------- */
  function statOf(it) { return (S.stats && S.stats[it.id]) || null; }
  function homeChips(it) {
    var s = statOf(it); if (!S.stats) return '<span class="cnm-chip">Chiffres en chargement…</span>';
    var h = s ? s.home : { views: 0, clicks: 0, d7: 0, d1: 0 };
    return '<span class="cnm-chip">Vues : ' + n0(h.views) + '</span><span class="cnm-chip">7 jours : ' + n0(h.d7) + '</span><span class="cnm-chip">Aujourd’hui : ' + n0(h.d1) + '</span>' + (it.link ? '<span class="cnm-chip">Clics : ' + n0(h.clicks) + '</span>' : '');
  }
  function galChips(it) {
    var s = statOf(it); if (!S.stats) return '<span class="cnm-chip">Chiffres en chargement…</span>';
    var g = s ? s.gallery : { views: 0, clicks: 0, shares: 0, search: 0, d7: 0, bots: {} };
    var botN = 0; Object.keys(g.bots || {}).forEach(function (k) { if (SEARCH.indexOf(k) >= 0 || k === 'apple') botN += g.bots[k].n; });
    return '<span class="cnm-chip">Visites : ' + n0(g.views) + '</span><span class="cnm-chip">Depuis un moteur : ' + n0(g.search) + '</span><span class="cnm-chip">7 jours : ' + n0(g.d7) + '</span><span class="cnm-chip">Partages : ' + n0(g.shares) + '</span><span class="cnm-chip">Clics vers l’appli : ' + n0(g.clicks) + '</span><span class="cnm-chip">Passages des moteurs : ' + n0(botN) + '</span>';
  }
  function homeSummary() {
    if (S.statsErr) return '<p class="cnm-msg cnm-err">' + esc(S.statsErr) + '</p>';
    if (!S.totals) return '<p class="cnm-sub">Chargement des chiffres…</p>';
    var h = S.totals.home;
    return '<div class="cnm-tiles"><div class="cnm-tile"><b>' + n0(h.d1) + '</b><span>vues aujourd’hui</span></div><div class="cnm-tile"><b>' + n0(h.d7) + '</b><span>vues sur 7 jours</span></div><div class="cnm-tile"><b>' + n0(h.d30) + '</b><span>vues sur 30 jours</span></div><div class="cnm-tile"><b>' + n0(h.views) + '</b><span>vues au total · ' + n0(h.clicks) + ' clic(s)</span></div></div>' +
      '<p class="cnm-sub" style="margin:0">Une vue = le média est resté affiché au moins 1 seconde à l’écran d’un visiteur (une fois par appareil et par demi-heure). Tes propres passages avec le compte administrateur ne sont pas comptés. Mis à jour à ' + esc(fmtDate(S.statsAt)) + '.</p>';
  }
  function searchSummary() {
    if (S.statsErr) return '<p class="cnm-msg cnm-err">' + esc(S.statsErr) + '</p>';
    if (!S.totals) return '<p class="cnm-sub">Chargement des chiffres…</p>';
    var g = S.totals.gallery, src = S.totals.src || {}, bots = S.totals.bots || {};
    var max = 1; SRC_ORDER.forEach(function (k) { if ((src[k] || 0) > max) max = src[k]; });
    var rows = SRC_ORDER.filter(function (k) { return (src[k] || 0) > 0; }).map(function (k) {
      var v = src[k] || 0;
      return '<div class="cnm-src' + (SEARCH.indexOf(k) >= 0 ? ' se' : '') + '"><span>' + esc(SRC_LABEL[k]) + '</span><i><u style="width:' + Math.max(3, Math.round(v * 100 / max)) + '%"></u></i><b>' + n0(v) + '</b></div>';
    }).join('');
    var botRows = Object.keys(bots).sort(function (a, b) { return bots[b].n - bots[a].n; }).map(function (k) {
      return '<li class="y"><b>' + n0(bots[k].n) + '</b><span>' + esc(BOT_LABEL[k] || k) + (bots[k].at ? '<small>dernier passage : ' + esc(fmtDate(bots[k].at)) + '</small>' : '') + '</span></li>';
    }).join('');
    return '<div class="cnm-tiles"><div class="cnm-tile"><b>' + n0(g.d1) + '</b><span>visites aujourd’hui</span></div><div class="cnm-tile"><b>' + n0(g.d7) + '</b><span>visites sur 7 jours (dont ' + n0(g.q7) + ' depuis un moteur)</span></div><div class="cnm-tile"><b>' + n0(g.views) + '</b><span>visites au total · ' + n0(g.search) + ' depuis un moteur</span></div><div class="cnm-tile"><b>' + n0(g.shares) + '</b><span>partage(s) · ' + n0(g.clicks) + ' clic(s) vers l’appli</span></div></div>' +
      '<h4 style="margin:12px 0 4px;font-size:.92rem">D’où viennent les visiteurs</h4>' + (rows || '<p class="cnm-sub" style="margin:0">Aucune visite pour le moment. Les chiffres apparaissent dès que quelqu’un ouvre une de tes pages.</p>') +
      '<h4 style="margin:14px 0 4px;font-size:.92rem">Les moteurs ont-ils vu tes pages ?</h4>' + (botRows ? '<ul class="cnm-chk">' + botRows + '</ul>' : '<p class="cnm-sub" style="margin:0">Pas encore de passage de robot enregistré. C’est normal juste après la publication : Bing et les autres passent en quelques heures, Google en quelques jours.</p>') +
      '<p class="cnm-sub" style="margin:10px 0 0">Une visite = une vraie personne qui ouvre la page (une fois par appareil et par jour ; les robots ne sont pas comptés). Chrome, Safari et Firefox sont des navigateurs : ils cherchent avec Google, Bing, DuckDuckGo, Yahoo ou Ecosia, tous couverts ici. Mis à jour à ' + esc(fmtDate(S.statsAt)) + '.</p>';
  }
  function paintStats() {
    if (!root) return;
    var a = $('#cnm-sum'); if (a) a.innerHTML = S.tab === 'home' ? homeSummary() : searchSummary();
    Array.prototype.forEach.call(root.querySelectorAll('.cnm-st[data-id]'), function (el) {
      var i = find(el.getAttribute('data-id')); if (i < 0) return;
      el.innerHTML = S.tab === 'home' ? homeChips(S.items[i]) : galChips(S.items[i]);
    });
  }

  /* ---------- affichage ---------- */
  function lenHint(len, lo, hi) {
    if (!len) return '<em>0 / ' + hi + '</em>';
    return '<em class="' + (len >= lo && len <= hi ? 'ok' : 'warn') + '">' + len + ' / ' + hi + (len < lo ? ' · à allonger' : '') + '</em>';
  }
  function seoList(it) {
    var t = (it.title || '').length, d = (it.desc || '').length, alt = (it.alt || '').length, v = isVideo(it);
    var rows = [
      [t >= 20 && t <= 70, 'Titre', t < 20 ? 'Écris 20 à 70 lettres : le titre est ce que les gens lisent dans la liste des résultats.' : t > 70 ? 'Trop long : les moteurs coupent après 70 lettres.' : 'Bonne longueur.'],
      [d >= 70 && d <= 160, 'Description', d < 70 ? 'Écris 70 à 160 lettres : elle donne envie de cliquer.' : d > 160 ? 'Un peu longue : les moteurs coupent vers 160 lettres (le reste s’affiche quand même sur la page).' : 'Bonne longueur.']
    ];
    if (!v) rows.push([alt >= 8, 'Texte alt.', alt >= 8 ? 'Décrit bien l’image pour Google Images et les aveugles.' : 'Décris ce qu’on voit sur l’image (8 lettres minimum).']);
    else rows.push([!!it.dur, 'Durée', it.dur ? 'Durée connue : ' + fmtDur(it.dur) + '.' : 'Durée inconnue : Google Vidéos aime la connaître.']);
    return '<ul class="cnm-chk">' + rows.map(function (r) { return '<li class="' + (r[0] ? 'y' : 'n') + '"><b>' + (r[0] ? 'OK' : '!') + '</b><span>' + r[1] + '<small>' + r[2] + '</small></span></li>'; }).join('') + '</ul>';
  }
  function thumbHtml(it) {
    return '<div class="cnm-th"><img src="' + esc(thumb(it, 192, 144)) + '" alt="" loading="lazy" data-orig="' + esc(it.url) + '">' + (isVideo(it) ? '<span class="cnm-vb">Vidéo</span>' : '') + '</div>';
  }
  function homeItemHtml(it, i, n) {
    var v = isVideo(it);
    return '<div class="cnm-item" data-id="' + esc(it.id) + '">' +
      '<div class="cnm-top">' + thumbHtml(it) + '<div class="cnm-st" data-id="' + esc(it.id) + '">' + homeChips(it) + '</div></div>' +
      '<label class="cnm-f"><span>Titre (affiché sous la photo)</span><input type="text" maxlength="90" data-f="title" value="' + esc(it.title) + '" placeholder="Ex : Créer son site en 5 minutes"></label>' +
      '<label class="cnm-f"><span>Légende (affichée sous la photo, jamais dessus)</span><textarea maxlength="160" data-f="desc" placeholder="Une phrase courte">' + esc(it.desc) + '</textarea></label>' +
      (v ? '' : '<label class="cnm-f"><span>Texte alternatif (pour les aveugles)</span><input type="text" maxlength="125" data-f="alt" value="' + esc(it.alt) + '"></label>') +
      '<label class="cnm-f"><span>Lien au toucher (facultatif : https://… ou /services)</span><input type="text" maxlength="300" data-f="link" value="' + esc(it.link) + '" placeholder="https://…"></label>' +
      '<div class="cnm-checks"><label class="cnm-ck"><input type="checkbox" data-f="gallery"' + (it.gallery ? ' checked' : '') + '> Publier aussi pour les moteurs de recherche</label></div>' +
      '<div class="cnm-acts">' +
      '<button type="button" data-act="up"' + (i === 0 ? ' disabled' : '') + ' aria-label="Monter">Monter</button>' +
      '<button type="button" data-act="down"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Descendre">Descendre</button>' +
      '<button type="button" class="danger" data-act="del">Retirer de l’accueil</button></div></div>';
  }
  function searchItemHtml(it, i, n) {
    var v = isVideo(it);
    return '<div class="cnm-item" data-id="' + esc(it.id) + '">' +
      '<div class="cnm-top">' + thumbHtml(it) + '<div class="cnm-st" data-id="' + esc(it.id) + '">' + galChips(it) + '</div></div>' +
      '<label class="cnm-f"><span>Titre ' + lenHint((it.title || '').length, 20, 70) + '</span><input type="text" maxlength="90" data-f="title" value="' + esc(it.title) + '" placeholder="Ex : Créer son site en 5 minutes avec Coeurnoh Universe"></label>' +
      '<label class="cnm-f"><span>Description ' + lenHint((it.desc || '').length, 70, 160) + '</span><textarea maxlength="300" data-f="desc" placeholder="Une ou deux phrases simples qui donnent envie de cliquer">' + esc(it.desc) + '</textarea></label>' +
      (v ? '' : '<label class="cnm-f"><span>Texte alternatif ' + lenHint((it.alt || '').length, 8, 125) + '</span><input type="text" maxlength="125" data-f="alt" value="' + esc(it.alt) + '" placeholder="Ex : Deux téléphones montrant l’application"></label>') +
      '<label class="cnm-f"><span>Lien du bouton « Ouvrir l’application » (facultatif)</span><input type="text" maxlength="300" data-f="link" value="' + esc(it.link) + '" placeholder="https://…"></label>' +
      '<div class="cnm-checks"><label class="cnm-ck"><input type="checkbox" data-f="home"' + (it.home ? ' checked' : '') + '> Afficher aussi sur la page d’accueil</label></div>' +
      '<div class="cnm-seo">' + seoList(it) + '</div>' +
      '<div class="cnm-acts">' +
      '<button type="button" data-act="up"' + (i === 0 ? ' disabled' : '') + ' aria-label="Monter">Monter</button>' +
      '<button type="button" data-act="down"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Descendre">Descendre</button>' +
      '<a href="' + esc(pageUrl(it)) + '" target="_blank" rel="noopener">Voir la page</a><button type="button" data-act="copy">Copier le lien</button><button type="button" data-act="share">Partager</button>' +
      '<button type="button" class="danger" data-act="del">Retirer des moteurs</button></div>' +
      '<div class="cnm-share" aria-label="Partager sur les réseaux">' + ['whatsapp:WhatsApp', 'facebook:Facebook', 'x:X', 'telegram:Telegram', 'linkedin:LinkedIn'].map(function (p) { var a = p.split(':'); return '<a href="' + esc(shareUrl(a[0], it)) + '" target="_blank" rel="noopener nofollow">' + a[1] + '</a>'; }).join('') + '</div></div>';
  }
  function checkHtml() {
    if (S.checking) return '<p class="cnm-sub">Test en cours… (10 secondes au plus)</p>';
    var c = S.check; if (!c) return '';
    var rows = c.rows.map(function (r) { return '<li class="' + (r.ok ? 'y' : 'n') + '"><b>' + (r.ok ? 'OK' : r.status || 'X') + '</b><span>' + esc(r.label) + '<small>' + esc(r.note) + (r.ms ? ' (' + r.ms + ' ms)' : '') + '</small></span></li>'; }).join('');
    return '<p class="cnm-msg ' + (c.ok ? 'cnm-ok' : 'cnm-err') + '" style="margin:6px 0 0">' + (c.ok ? 'Tout répond bien : Google et les autres peuvent lire tes pages.' : 'Certaines pages ne répondent pas encore comme prévu :') + '</p><ul class="cnm-chk">' + rows + '</ul>';
  }
  function tabsHtml() {
    var homeN = S.items.filter(function (x) { return x.home; }).length, galN = S.items.filter(function (x) { return x.gallery; }).length;
    return '<div class="cnm-tabs" role="tablist" aria-label="Espace de publication">' +
      '<button type="button" class="cnm-tab" role="tab" data-tab="home" aria-selected="' + (S.tab === 'home') + '">Page d’accueil (' + homeN + ')</button>' +
      '<button type="button" class="cnm-tab" role="tab" data-tab="search" aria-selected="' + (S.tab === 'search') + '">Moteurs de recherche (' + galN + ')</button></div>';
  }
  function formHtml(kind) {
    var home = kind === 'home';
    return '<div class="cnm-card"><h3>' + (home ? 'Publier pour la page d’accueil' : 'Publier pour les moteurs de recherche') + '</h3>' +
      '<p class="cnm-sub">' + (home ? 'Photo : jusqu’à ' + MAX_IMG_MB + ' Mo. Vidéo : jusqu’à ' + MAX_VID_MB + ' Mo (10 à 30 secondes, c’est le mieux ; elle se lance sans son). La légende s’affiche dans une bande sous la photo.' : 'Chaque publication a sa propre page publique, avec un titre, une description et le bouton « Partager ». Plus le titre et la description sont clairs, plus on te trouve.') + '</p>' +
      '<label class="cnm-f"><span>Fichier (photo ou vidéo)</span><input type="file" id="cnm-file" accept="image/*,video/*"></label>' +
      '<label class="cnm-f"><span>Titre ' + (home ? '' : '<em id="cnm-tlen">0 / 70</em>') + '</span><input type="text" id="cnm-title" maxlength="90" placeholder="Ex : Créer son site en 5 minutes"></label>' +
      '<label class="cnm-f"><span>' + (home ? 'Légende (sous la photo)' : 'Description') + ' ' + (home ? '' : '<em id="cnm-dlen">0 / 160</em>') + '</span><textarea id="cnm-desc" maxlength="' + (home ? 160 : 300) + '" placeholder="' + (home ? 'Une phrase courte' : 'Une ou deux phrases simples') + '"></textarea></label>' +
      '<label class="cnm-f"><span>Texte alternatif (photos : décrit ce qu’on voit)</span><input type="text" id="cnm-alt" maxlength="125" placeholder="Ex : Deux téléphones montrant l’application"></label>' +
      '<label class="cnm-f"><span>' + (home ? 'Lien au toucher (facultatif : https://… ou /services)' : 'Lien du bouton « Ouvrir l’application » (facultatif)') + '</span><input type="text" id="cnm-link" maxlength="300" placeholder="https://…"></label>' +
      '<div class="cnm-checks"><label class="cnm-ck"><input type="checkbox" id="cnm-also"> ' + (home ? 'Publier aussi pour les moteurs de recherche' : 'Afficher aussi sur la page d’accueil') + '</label></div>' +
      '<button type="button" class="btn btn-primary" id="cnm-add" style="width:100%;justify-content:center">Envoyer et publier</button>' +
      '<div class="cnm-bar" id="cnm-bar" hidden><i></i></div>' +
      '<p class="cnm-msg" id="cnm-msg" role="status" aria-live="polite"></p></div>';
  }
  function render() {
    var home = S.tab === 'home';
    var list = S.items.filter(function (x) { return home ? x.home : x.gallery; });
    var homeN = S.items.filter(function (x) { return x.home; }).length;
    var h = tabsHtml();
    if (home) {
      h += '<div class="cnm-card"><h3>Panneau de la page d’accueil</h3>' +
        '<p class="cnm-sub">Les photos et vidéos de cet espace défilent sous les boutons « Créer mon compte » et « Se connecter », comme un panneau publicitaire. Change-les quand tu veux.</p>' +
        '<label class="cnm-row"><span class="cnm-txt"><b>Afficher le panneau</b><small>Éteint : l’image habituelle de l’accueil revient.</small></span><input type="checkbox" class="cnm-sw" id="cnm-on" role="switch" aria-label="Afficher le panneau"' + (S.on ? ' checked' : '') + '></label>' +
        '<label class="cnm-f" style="margin-top:8px"><span>Temps d’affichage de chaque photo</span><select id="cnm-int">' + [3, 5, 8, 12].map(function (s) { return '<option value="' + s + '"' + (S.interval === s ? ' selected' : '') + '>' + s + ' secondes</option>'; }).join('') + '</select></label>' +
        '<p class="cnm-sub" style="margin:0">' + homeN + ' média(s) sur l’accueil' + (homeN > MAX_HOME ? ' — <b>seuls les ' + MAX_HOME + ' premiers s’affichent</b>' : '') + '.</p></div>' +
        '<div class="cnm-card"><h3>Combien de personnes ont vu l’accueil ?</h3><div id="cnm-sum">' + homeSummary() + '</div><div class="cnm-tools" style="margin-top:10px"><button type="button" class="cnm-tool" id="cnm-refresh">Actualiser les chiffres</button></div></div>' +
        formHtml('home') +
        '<div class="cnm-card"><h3>Sur l’accueil (' + list.length + ')</h3><p class="cnm-sub">Chaque changement s’enregistre tout seul. L’ordre ci-dessous est l’ordre d’affichage.</p>' +
        (list.length ? list.map(function (it, i) { return homeItemHtml(it, i, list.length); }).join('') : '<div class="cnm-empty">Rien sur l’accueil pour le moment. Publie ta première photo ou vidéo ci-dessus.</div>') + '</div>';
    } else {
      h += '<div class="cnm-card"><h3>Visites et moteurs de recherche</h3><div id="cnm-sum">' + searchSummary() + '</div><div class="cnm-tools" style="margin-top:10px"><button type="button" class="cnm-tool" id="cnm-refresh">Actualiser les chiffres</button></div></div>' +
        '<div class="cnm-card"><h3>Outils</h3><p class="cnm-sub">« Tester mes pages » ouvre tes pages comme le ferait Google et te dit en français si elles répondent. « Prévenir les moteurs » avertit tout de suite Bing, Yandex, Seznam et Naver (DuckDuckGo et Ecosia utilisent Bing) que tu as de nouvelles pages.</p>' +
        '<div class="cnm-tools"><button type="button" class="cnm-tool main" id="cnm-check"' + (S.checking ? ' disabled' : '') + '>Tester mes pages</button><button type="button" class="cnm-tool" id="cnm-index"' + (S.indexing ? ' disabled' : '') + '>Prévenir Bing, Yandex et les autres</button></div>' +
        '<div id="cnm-chk">' + checkHtml() + '</div><p class="cnm-msg" id="cnm-msg2" role="status" aria-live="polite"></p>' +
        '<div class="cnm-note"><b>Google (une seule fois)</b><ol>' +
        '<li>Ouvre <b>search.google.com/search-console</b> avec ton compte Google.</li>' +
        '<li>Choisis coeurnohuniverse.com, puis le menu « Sitemaps ».</li>' +
        '<li>Écris l’adresse complète : <b>https://coeurnohuniverse.com/sitemap-media.xml</b> puis touche « Envoyer ».</li></ol>' +
        '<p style="margin:8px 0 0">Si Google écrit « Impossible de récupérer », touche d’abord « Tester mes pages » : quand tout est OK, attends quelques heures et réessaie. Google n’accepte pas IndexNow : il découvre tes pages grâce à ce plan du site.</p></div></div>' +
        formHtml('search') +
        '<div class="cnm-card"><h3>Mes pages pour les moteurs (' + list.length + ')</h3><p class="cnm-sub">Chaque changement s’enregistre tout seul. Partage le lien de chaque page sur WhatsApp, Facebook, X, Telegram et LinkedIn : plus il est partagé, plus il remonte.</p>' +
        (list.length ? list.map(function (it, i) { return searchItemHtml(it, i, list.length); }).join('') : '<div class="cnm-empty">Aucune page pour les moteurs pour le moment. Publie ta première photo ou vidéo ci-dessus.</div>') +
        '<p class="cnm-sub" style="margin:12px 0 0">Galerie complète : <a href="/galerie" target="_blank" rel="noopener">coeurnohuniverse.com/galerie</a></p></div>';
    }
    root.innerHTML = h;
    wire();
    paintStats();
  }

  /* ---------- actions ---------- */
  function find(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return i; return -1; }
  function flag() { return S.tab === 'home' ? 'home' : 'gallery'; }
  function wire() {
    var on = $('#cnm-on'), iv = $('#cnm-int');
    if (on) on.onchange = function () { S.on = on.checked; save('Panneau ' + (S.on ? 'allumé' : 'éteint')); };
    if (iv) iv.onchange = function () { S.interval = +iv.value || 5; save(); };
    var add = $('#cnm-add'); if (add) add.onclick = addItem;
    var rf = $('#cnm-refresh'); if (rf) rf.onclick = function () { rf.disabled = true; loadStats().then(function () { rf.disabled = false; }); };
    var ck = $('#cnm-check'); if (ck) ck.onclick = runCheck;
    var ix = $('#cnm-index'); if (ix) ix.onclick = function () { pingEngines(false); };
    var tt = $('#cnm-title'), dd = $('#cnm-desc');
    function live() {
      var a = $('#cnm-tlen'), b = $('#cnm-dlen');
      if (a && tt) { var l = tt.value.length; a.className = l >= 20 && l <= 70 ? 'ok' : (l ? 'warn' : ''); a.textContent = l + ' / 70'; }
      if (b && dd) { var m = dd.value.length; b.className = m >= 70 && m <= 160 ? 'ok' : (m ? 'warn' : ''); b.textContent = m + ' / 160'; }
    }
    if (tt) tt.oninput = live; if (dd) dd.oninput = live;
    Array.prototype.forEach.call(root.querySelectorAll('.cnm-th img'), function (img) {
      img.addEventListener('error', function () { if (img.dataset.tried) { img.style.display = 'none'; return; } img.dataset.tried = '1'; if (!/\/video\/upload\//.test(img.dataset.orig || '')) img.src = img.dataset.orig; else img.style.display = 'none'; });
    });
  }
  async function runCheck() {
    if (S.checking) return;
    S.checking = true; S.check = null;
    var box = $('#cnm-chk'), b = $('#cnm-check'); if (b) b.disabled = true; if (box) box.innerHTML = checkHtml();
    try { S.check = await call('media_check'); }
    catch (e) { S.check = { ok: false, rows: [{ id: 'x', label: 'Test impossible', ok: false, status: 0, note: (e && e.message) || 'erreur inconnue' }] }; }
    S.checking = false;
    box = $('#cnm-chk'); b = $('#cnm-check'); if (b) b.disabled = false; if (box) box.innerHTML = checkHtml();
  }
  async function pingEngines(silent) {
    if (S.indexing) return;
    S.indexing = true; lastIndex = Date.now();
    var b = $('#cnm-index'); if (b) b.disabled = true;
    var m = $('#cnm-msg2'); if (m && !silent) { m.className = 'cnm-msg'; m.textContent = 'Envoi aux moteurs…'; }
    try {
      var r = await call('media_index');
      if (m) { m.className = 'cnm-msg ' + (r.ok ? 'cnm-ok' : 'cnm-err'); m.textContent = r.ok ? 'Moteurs prévenus (' + n0(r.sent) + ' adresse(s)) : Bing, Yandex, Seznam, Naver. ' + (r.note || '') : 'Les moteurs n’ont pas répondu (code ' + r.status + '). Réessaie dans quelques minutes.'; }
    } catch (e) { if (m) { m.className = 'cnm-msg cnm-err'; m.textContent = (e && e.message) || 'Envoi impossible'; } }
    S.indexing = false; b = $('#cnm-index'); if (b) b.disabled = false;
  }
  async function addItem() {
    if (S.busy) return;
    var home = S.tab === 'home';
    var f = $('#cnm-file').files && $('#cnm-file').files[0];
    if (!f) { say('Choisis d’abord une photo ou une vidéo.', 'err'); return; }
    var vid = /^video\//.test(f.type), img = /^image\//.test(f.type);
    if (!vid && !img) { say('Ce fichier n’est ni une photo ni une vidéo.', 'err'); return; }
    if (S.items.length >= MAX_ITEMS) { say('La bibliothèque est pleine (' + MAX_ITEMS + '). Retire un média avant d’en ajouter.', 'err'); return; }
    var title = $('#cnm-title').value.trim(), also = $('#cnm-also').checked;
    var gal = home ? also : true, hm = home ? true : also;
    if (gal && title.length < 3) { say('Écris un titre (3 lettres minimum) : les moteurs en ont besoin.', 'err'); return; }
    if (typeof uploadFileToStorage !== 'function') { say('L’envoi de fichiers n’est pas disponible sur cette page. Recharge la page.', 'err'); return; }
    var btn = $('#cnm-add'), bar = $('#cnm-bar');
    S.busy = true; btn.disabled = true; bar.hidden = false; say('Envoi en cours…', '');
    try {
      var up = await uploadFileToStorage(f, 'vitrine', { maxSizeMB: vid ? MAX_VID_MB : MAX_IMG_MB, onProgress: function (p) { bar.firstChild.style.width = p + '%'; btn.textContent = 'Envoi ' + p + ' %'; } });
      var it = cleanForSave({ id: newId(), url: up.url, title: title, desc: $('#cnm-desc').value, alt: vid ? '' : ($('#cnm-alt').value.trim() || title), link: $('#cnm-link').value, home: hm, gallery: gal, w: up.width, h: up.height, dur: up.duration, at: new Date().toISOString() });
      S.items.unshift(it);
      var saved = await save('Publié');
      render();
      say(saved ? 'Publié. ' + (gal ? 'Sa page : ' + pageUrl(it) : 'Il apparaît sur l’accueil.') : 'Le fichier est envoyé mais l’enregistrement a échoué : touche « Réessayer l’enregistrement » ci-dessous.', saved ? 'ok' : 'err');
      if (!saved) { var m = $('#cnm-msg'); var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-outline btn-sm'; b.style.marginTop = '8px'; b.textContent = 'Réessayer l’enregistrement'; b.onclick = function () { save('Publié'); }; m.parentNode.appendChild(b); }
    } catch (e) {
      say('Échec de l’envoi : ' + ((e && e.message) || 'erreur inconnue'), 'err');
      btn.disabled = false; btn.textContent = 'Envoyer et publier'; bar.hidden = true;
    } finally { S.busy = false; }
  }
  // Déplace un média parmi ceux du même espace (l'ordre des autres espaces ne change pas).
  function moveWithin(i, dir) {
    var f = flag(), j = i + dir;
    while (j >= 0 && j < S.items.length && !S.items[j][f]) j += dir;
    if (j < 0 || j >= S.items.length) return false;
    var t = S.items[i]; S.items[i] = S.items[j]; S.items[j] = t; return true;
  }
  function onClick(e) {
    var tb = e.target.closest ? e.target.closest('[data-tab]') : null;
    if (tb && root.contains(tb)) { S.tab = tb.getAttribute('data-tab') === 'search' ? 'search' : 'home'; render(); return; }
    var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b || !root.contains(b)) return;
    var card = b.closest('.cnm-item'), id = card && card.getAttribute('data-id'), i = find(id), act = b.getAttribute('data-act');
    if (i < 0) return;
    if (act === 'up') { if (moveWithin(i, -1)) { render(); save('Ordre enregistré'); } }
    else if (act === 'down') { if (moveWithin(i, 1)) { render(); save('Ordre enregistré'); } }
    else if (act === 'del') {
      var f = flag(), it0 = S.items[i], other = f === 'home' ? it0.gallery : it0.home;
      var where = f === 'home' ? 'de l’accueil' : 'des moteurs de recherche';
      if (!window.confirm('Retirer ce média ' + where + ' ?' + (other ? ' Il reste dans l’autre espace.' : ' Il n’est dans aucun autre espace : il sera supprimé de la bibliothèque (le fichier reste chez Cloudinary).'))) return;
      if (other) it0[f] = false; else S.items.splice(i, 1);
      render(); save('Média retiré');
    } else if (act === 'copy') {
      var url = pageUrl(S.items[i]);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { say('Lien copié : ' + url, 'ok'); }, function () { window.prompt('Copie ce lien :', url); });
      else window.prompt('Copie ce lien :', url);
    } else if (act === 'share') {
      var it = S.items[i], u = pageUrl(it);
      if (navigator.share) navigator.share({ title: it.title || 'Coeurnoh Universe', text: it.desc || '', url: u }).catch(function () { /* annulé */ });
      else window.prompt('Copie ce lien :', u);
    }
  }
  function onChange(e) {
    var el = e.target, card = el.closest ? el.closest('.cnm-item') : null, f = el.getAttribute && el.getAttribute('data-f');
    if (!card || !f) return;
    var i = find(card.getAttribute('data-id')); if (i < 0) return;
    var it = S.items[i];
    if (f === 'home' || f === 'gallery') {
      var cur = flag();
      it[f] = !!el.checked;
      if (f === 'gallery' && it.gallery && (it.title || '').length < 3) say('Pense à écrire un titre : les moteurs en ont besoin.', 'err');
      // Si on décoche l'espace où l'on se trouve, il disparaît de cette liste (il reste dans l'autre espace).
      render(); save();
      if (f === cur && !it[f]) say('Retiré de cet espace.', 'ok');
    } else {
      it[f] = String(el.value || '');
      if (f === 'title' && !isVideo(it) && !it.alt) it.alt = it.title;
      queueSave();
      var lab = el.closest('.cnm-f'), sp = lab && lab.querySelector('span em');
      if (sp && S.tab === 'search') { var len = el.value.length, lim = f === 'title' ? [20, 70] : f === 'desc' ? [70, 160] : [8, 125]; sp.className = len >= lim[0] && len <= lim[1] ? 'ok' : 'warn'; sp.textContent = len + ' / ' + (f === 'desc' ? 160 : lim[1]) + (len < lim[0] ? ' · à allonger' : ''); }
      var seo = card.querySelector('.cnm-seo'); if (seo && S.tab === 'search') seo.innerHTML = seoList(it);
    }
  }
  function onInput(e) {
    var el = e.target, f = el.getAttribute && el.getAttribute('data-f');
    if (!f || (f !== 'title' && f !== 'desc' && f !== 'alt') || S.tab !== 'search') return;
    var lab = el.closest('.cnm-f'), sp = lab && lab.querySelector('span em');
    if (!sp) return;
    var len = el.value.length, lim = f === 'title' ? [20, 70] : f === 'desc' ? [70, 160] : [8, 125];
    sp.className = len >= lim[0] && len <= lim[1] ? 'ok' : 'warn'; sp.textContent = len + ' / ' + (f === 'desc' ? 160 : lim[1]) + (len < lim[0] ? ' · à allonger' : '');
  }

  function init() {
    var tab = document.getElementById('admin-tab-media');
    if (!tab) return false;
    root = tab.querySelector('#cnm-root');
    if (!root) { root = document.createElement('div'); root.id = 'cnm-root'; tab.appendChild(root); }
    injectStyle();
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    return true;
  }
  var inited = false;
  window.loadMediaAdmin = function () {
    if (typeof db === 'undefined' || typeof auth === 'undefined') return Promise.resolve();
    if (!inited) { inited = init(); if (!inited) return Promise.resolve(); }
    return load();
  };
  window.CNMediaAdmin = { slugify: slugify, pageUrl: pageUrl, shareUrl: shareUrl, seoList: seoList };
})();
