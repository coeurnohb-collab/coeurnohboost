/* billboard.js — Panneau d'accueil de Coeurnoh Universe (photos et vidéos choisies par l'administrateur).
   Prend la place de l'image sous les boutons « Créer mon compte » / « Se connecter » de la page d'accueil.
   • Deux places : PHOTOS (5 au plus) et VIDÉOS (5 au plus). Une place ne s'affiche que si elle contient quelque chose.
     Les plus récentes passent en premier ; quand une 6e photo (ou une 6e vidéo) est publiée, la plus ancienne sort toute seule.
   • Les images et vidéos sont envoyées depuis l'espace administrateur (onglet « Vitrine & médias »).
   • Les réglages sont lus dans Firestore : pricing/media_center (lisible par tous, modifiable par l'administrateur seulement).
   • Sans réglage (ou panneau éteint), l'image d'origine reste affichée ; si cette image est introuvable, une illustration
     intégrée (SVG, sans fichier à envoyer) la remplace : la zone n'est donc plus jamais vide.
   • Sur chaque média : Aperçu (plein écran, avec précédent / suivant), Télécharger, Partager.
   Sécurité : seules les adresses https://res.cloudinary.com/… sont acceptées, tous les textes sont posés avec textContent
   (jamais en HTML), les liens externes s'ouvrent avec rel="noopener noreferrer", javascript: est refusé.
   Confort : défilement par glissement (CSS scroll-snap), lecture automatique en pause hors écran / onglet caché / aperçu ouvert,
   bouton Pause (accessibilité), vidéos muettes en boucle avec bouton Son, respect de « réduire les animations ».
   Légende : texte posé dans une bande SOUS la photo (jamais par-dessus) ; la photo ou la vidéo reste visible en entier.
   Vues : un média compte comme « vu » quand il reste affiché au moins 1 seconde à l'écran (une fois par appareil et par demi-heure),
   même si la personne ne touche à rien ; le toucher d'un média avec lien compte comme « clic » ; l'ouverture de l'aperçu,
   le téléchargement et le partage ont chacun leur compteur. Envoi anonyme au serveur (POST /api/render-site), jamais bloquant ;
   les passages du compte administrateur ne sont pas comptés.
   Jamais bloquant : toute erreur laisse la page d'accueil comme elle est. Fichier chargé par stability.js. */
(function () {
  'use strict';
  if (window.__cnBillboard) return; window.__cnBillboard = true;

  var CACHE_KEY = 'cn_billboard';
  var CLOUD = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]{2,60}\/(image|video)\/upload\/[A-Za-z0-9_\-.,~%\/:+@()]{3,400}$/;
  var MAX_PHOTOS = 5, MAX_VIDEOS = 5;                         // règle des 5 + 5 (identique côté serveur : enforceHome)
  var ORIGIN_FALLBACK = 'https://coeurnohuniverse.com';
  var TX = {
    fr: { region: 'À la une', photos: 'Photos', videos: 'Vidéos', slide: 'Diapositive', of: 'sur', pause: 'Mettre en pause', play: 'Lancer la lecture', sound: 'Activer le son', mute: 'Couper le son', art: 'Application Coeurnoh Universe sur téléphone : menu, services et réseaux sociaux',
      preview: 'Aperçu', download: 'Télécharger', share: 'Partager', close: 'Fermer', prev: 'Précédent', next: 'Suivant', copied: 'Lien copié', copyIt: 'Copiez ce lien', dl: 'Téléchargement en cours…', viewer: 'Aperçu en grand' },
    en: { region: 'Featured', photos: 'Photos', videos: 'Videos', slide: 'Slide', of: 'of', pause: 'Pause', play: 'Play', sound: 'Turn sound on', mute: 'Turn sound off', art: 'Coeurnoh Universe app on a phone: menu, services and social networks',
      preview: 'Preview', download: 'Download', share: 'Share', close: 'Close', prev: 'Previous', next: 'Next', copied: 'Link copied', copyIt: 'Copy this link', dl: 'Downloading…', viewer: 'Full-size preview' }
  };
  function lang() { try { return currentLang === 'en' ? 'en' : 'fr'; } catch (e) { return 'fr'; } }
  function tx() { return TX[lang()]; }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  /* ---------- comptage des vues et des clics (anonyme, jamais bloquant) ---------- */
  function mine() {
    try { var u = firebase.auth().currentUser; return !!(u && typeof ADMIN_UID !== 'undefined' && u.uid === ADMIN_UID); } catch (e) { return false; }
  }
  function hit(id, ev) {
    if (!id || mine()) return;
    try {
      var b = JSON.stringify({ action: 'media_hit', id: id, kind: 'home', ev: ev });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/render-site', new Blob([b], { type: 'application/json' }));
      else fetch('/api/render-site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: b, keepalive: true });
    } catch (e) { /* ignore */ }
  }
  // Une vue par média, par appareil et par demi-heure.
  function viewOnce(id) {
    if (!id) return;
    var k = 'cnbv:' + id, last = +lsGet(k) || 0, now = Date.now();
    if (now - last < 30 * 60 * 1000) return;
    lsSet(k, String(now)); hit(id, 'view');
  }
  // Compteurs d'actions (aperçu, téléchargement, partage) : au plus une fois par délai, par appareil et par média.
  function hitOnce(id, ev, ms) {
    if (!id) return;
    var k = 'cnbh:' + ev + ':' + id, last = +lsGet(k) || 0, now = Date.now();
    if (now - last < ms) return;
    lsSet(k, String(now)); hit(id, ev);
  }
  function ratioOf(items) {
    for (var i = 0; i < items.length; i++) { if (items[i].w && items[i].h) return Math.max(0.75, Math.min(1.8, items[i].w / items[i].h)); }
    return 1.25;
  }
  function txt(v, n) { return String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
  function okLink(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (s === 'register' || s === 'login') return s;
    if (/^\/(?!\/)[A-Za-z0-9_\-.\/?=&%#:+~]{0,300}$/.test(s)) return s;
    if (/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:[\/?#][A-Za-z0-9_\-.\/?=&%#:+~@!$,;*()]{0,400})?$/.test(s)) return s;
    return '';
  }
  // Règle des 5 + 5 : on garde au plus 5 photos et 5 vidéos de l'accueil, les plus récentes d'abord (date « at », puis ordre de la liste).
  function clean(d) {
    d = d && typeof d === 'object' ? d : {};
    var all = [];
    (Array.isArray(d.items) ? d.items : []).forEach(function (r, i) {
      if (!r || typeof r !== 'object' || r.home !== true) return;
      var m = CLOUD.exec(String(r.url || '')); if (!m) return;
      var title = txt(r.title, 90);
      var id = String(r.id || '').toLowerCase(); if (!/^[a-z0-9]{4,12}$/.test(id)) id = '';
      all.push({ id: id, type: m[1] === 'video' ? 'video' : 'image', url: String(r.url), title: title, text: txt(r.desc, 160), alt: txt(r.alt, 125) || title, link: okLink(r.link), gallery: r.gallery === true, at: txt(r.homeAt || r.at, 40), i: i, dur: Math.max(0, Math.min(3600, +r.dur || 0)), w: Math.max(0, Math.min(20000, Math.floor(+r.w || 0))), h: Math.max(0, Math.min(20000, Math.floor(+r.h || 0))) });
    });
    function newest(type, max) {
      return all.filter(function (x) { return x.type === type; })
        .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)) || a.i - b.i; }).slice(0, max);
    }
    var photos = newest('image', MAX_PHOTOS), videos = newest('video', MAX_VIDEOS);
    var keep = {}; photos.concat(videos).forEach(function (x) { keep[x.i] = 1; });
    var items = all.filter(function (x) { return keep[x.i]; });
    return { on: d.on !== false, interval: Math.min(15, Math.max(3, Math.round(+d.interval || 5))), items: items, photos: photos, videos: videos };
  }

  /* ---------- adresses Cloudinary dérivées ---------- */
  function split(url) {
    var m = /^(https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/(image|video)\/upload\/)(.+)$/.exec(url);
    if (!m) return null;
    var first = m[3].split('/')[0];
    return { base: m[1], kind: m[2], rest: m[3], tf: !/^v\d+$/.test(first) && /^[a-z]{1,3}_[^\/]+$/.test(first) && m[3].indexOf('/') > 0 };
  }
  function imgAt(url, w) {
    var p = split(url);
    if (!p || p.kind !== 'image' || p.tf) return url;
    return p.base + 'c_limit,w_' + w + ',f_auto,q_auto/' + p.rest;
  }
  function posterOf(url) {
    var p = split(url);
    if (!p || p.kind !== 'video' || p.tf) return '';
    return p.base + 'so_0,f_jpg,q_auto,w_900/' + p.rest.replace(/\.[A-Za-z0-9]{2,5}$/, '') + '.jpg';
  }

  /* ---------- téléchargement et partage ---------- */
  function slug(v) {
    var o = String(v == null ? '' : v);
    try { o = o.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* ancien navigateur */ }
    o = o.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/g, '');
    return o || 'media';
  }
  function dlName(it) { return 'coeurnoh-universe-' + slug(it && (it.title || it.alt)); }
  // Cloudinary : le drapeau fl_attachment fait enregistrer le fichier au lieu de l'ouvrir (même règle que la page de galerie).
  function dlUrl(url, name) {
    var p = split(url);
    if (!p || p.tf) return String(url || '');
    var nm = String(name || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
    return p.base + 'fl_attachment' + (nm ? ':' + nm : '') + '/' + p.rest;
  }
  function origin() { try { if (location && /^https:\/\/[a-z0-9.-]+$/i.test(location.origin)) return location.origin; } catch (e) { /* ignore */ } return ORIGIN_FALLBACK; }
  // Lien partagé : la page publique de la galerie quand le média y est (elle s'affiche bien sur WhatsApp et Google), sinon l'accueil.
  function shareUrl(it) { return origin() + (it && it.gallery && it.id ? '/galerie/' + it.id : '/'); }
  function extOf(it) { var m = /\.([A-Za-z0-9]{2,5})$/.exec(String(it.url).split('?')[0]); return m ? m[1].toLowerCase() : (it.type === 'video' ? 'mp4' : 'jpg'); }
  function clickLink(h, name) {
    var a = document.createElement('a'); a.href = h; a.rel = 'noopener'; if (name) a.download = name;
    a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
  }
  function download(it) {
    hitOnce(it.id, 'download', 20000);
    var nm = dlName(it), h = dlUrl(it.url, nm);
    function viaBlob() {
      try {
        fetch(it.url).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
          var u = URL.createObjectURL(b); clickLink(u, nm + '.' + extOf(it)); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        }).catch(function () { window.open(it.url, '_blank', 'noopener'); });
      } catch (e) { window.open(it.url, '_blank', 'noopener'); }
    }
    if (h === it.url) { viaBlob(); return; }
    try {
      fetch(h, { method: 'HEAD' }).then(function (r) { if (r.ok) clickLink(h); else throw 0; }).catch(viaBlob);
    } catch (e) { viaBlob(); }
  }
  function share(it, say) {
    var url = shareUrl(it), data = { title: it.title || 'Coeurnoh Universe', text: it.text || it.title || 'Coeurnoh Universe', url: url };
    function ok() { hitOnce(it.id, 'share', 5000); }
    function copy() {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { ok(); say(tx().copied); }, function () { window.prompt(tx().copyIt, url); }); return; }
      } catch (e) { /* ignore */ }
      try { window.prompt(tx().copyIt, url); ok(); } catch (e2) { /* ignore */ }
    }
    try {
      if (navigator.share) { navigator.share(data).then(ok, function (e) { if (e && e.name === 'AbortError') return; copy(); }); return; }
    } catch (e) { /* ignore */ }
    copy();
  }

  /* ---------- style (ajouté une seule fois) ---------- */
  function injectStyle() {
    if (document.getElementById('cnb-style')) return;
    var st = document.createElement('style'); st.id = 'cnb-style';
    st.textContent = [
      '.hm-show.cnb-on>.hm-photo,.hm-show.cnb-fb>.hm-photo{display:none}',
      '.cnb{position:relative;border-radius:20px;overflow:hidden;background:#14263f;border:1px solid var(--hm-line,#d9dce1);box-shadow:var(--hm-mirror,0 14px 30px -18px rgba(16,24,40,.3))}',
      '.cnb-track{display:flex;align-items:stretch;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}',
      '.cnb-track::-webkit-scrollbar{display:none}',
      '.cnb-track:focus-visible{outline:3px solid #7fa8e0;outline-offset:-3px}',
      '.cnb-slide{position:relative;display:flex;flex-direction:column;flex:0 0 100%;min-width:0;scroll-snap-align:center;scroll-snap-stop:always;background:#14263f;overflow:hidden}',
      '.cnb-hit{display:flex;flex-direction:column;flex:1 1 auto;min-width:0;color:#fff;text-decoration:none;cursor:pointer}',
      '.cnb-hit:focus-visible{outline:3px solid #7fa8e0;outline-offset:-3px}',
      '.cnb-pic{position:relative;flex:none;width:100%;aspect-ratio:var(--cnb-r,5/4);background:#0f1d31;overflow:hidden}',
      '.cnb-pic img,.cnb-pic video{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;display:block}',
      '.cnb-cap{flex:1 1 auto;padding:12px 16px 14px;background:#14263f;color:#fff;text-align:left;border-top:1px solid rgba(255,255,255,.14)}',
      '.cnb-cap b{display:block;font-size:1rem;font-weight:600;line-height:1.3;overflow-wrap:anywhere}',
      '.cnb-cap span{display:block;margin-top:3px;font-size:.86rem;line-height:1.45;color:#d4dcea;overflow-wrap:anywhere}',
      '.cnb-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:4px 8px 4px 10px;background:#14263f}',
      '.cnb-dots{display:flex;align-items:center;gap:0;min-width:0;overflow:hidden}',
      '.cnb-dot{width:24px;height:36px;border:0;background:none;padding:0;cursor:pointer;display:grid;place-items:center;flex:none}',
      '.cnb-dot::before{content:"";display:block;width:8px;height:8px;border-radius:99px;background:rgba(255,255,255,.4);transition:width .2s,background .2s}',
      '.cnb-dot[aria-current="true"]::before{width:22px;background:#fff}',
      '.cnb-dot:focus-visible,.cnb-btn:focus-visible{outline:3px solid #7fa8e0;outline-offset:1px;border-radius:10px}',
      '.cnb-btns{display:flex;gap:6px;flex:none;margin-left:auto}',
      '.cnb-btn{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;padding:0;cursor:pointer;display:grid;place-items:center}',
      '.cnb-btn:hover{background:rgba(255,255,255,.12)}',
      '.cnb-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
      '.cnb-btn[hidden]{display:none}',
      '.cnb-art{display:block;width:100%;height:auto}',
      '.cnb-zones{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;min-width:0}',
      '.cnb-zone{min-width:0}',
      '.cnb-zt{margin:0 0 8px 2px;font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--hm-accent,#28374f)}',
      '.cnb-pic.cnb-zoom{cursor:zoom-in}',
      '.cnb-toast{position:absolute;left:50%;bottom:54px;transform:translateX(-50%);max-width:90%;padding:8px 14px;border-radius:10px;background:#0e1b2e;border:1px solid rgba(255,255,255,.3);color:#fff;font-size:.88rem;z-index:3;pointer-events:none;text-align:center}',
      '.cnv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100005;display:flex;flex-direction:column;background:#0e1b2e;color:#fff}',
      '.cnv-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:max(10px,env(safe-area-inset-top)) 12px 8px}',
      '.cnv-count{font-size:.9rem;color:#d4dcea}',
      '.cnv-stage{position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 6px;touch-action:pan-y}',
      '.cnv-stage img,.cnv-stage video{max-width:100%;max-height:100%;object-fit:contain;display:block;background:#0b1626}',
      '.cnv-nav{position:absolute;top:50%;margin-top:-22px;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:rgba(14,27,46,.82);color:#fff;padding:0;cursor:pointer;display:grid;place-items:center;z-index:2}',
      '.cnv-nav.cnv-p{left:8px}.cnv-nav.cnv-n{right:8px}',
      '.cnv-nav[hidden]{display:none}',
      '.cnv svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}',
      '.cnv-x{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;padding:0;cursor:pointer;display:grid;place-items:center}',
      '.cnv-x:focus-visible,.cnv-nav:focus-visible,.cnv-btn:focus-visible{outline:3px solid #7fa8e0;outline-offset:2px}',
      '.cnv-info{padding:10px 16px 2px;text-align:left;max-height:24vh;overflow:auto}',
      '.cnv-info b{display:block;font-size:1.02rem;font-weight:600;line-height:1.3;overflow-wrap:anywhere}',
      '.cnv-info span{display:block;margin-top:3px;font-size:.88rem;line-height:1.45;color:#d4dcea;overflow-wrap:anywhere}',
      '.cnv-act{display:flex;gap:10px;padding:10px 16px max(14px,env(safe-area-inset-bottom))}',
      '.cnv-btn{flex:1 1 0;min-height:46px;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:12px;font-family:inherit;font-weight:600;font-size:.95rem;line-height:1.2;cursor:pointer;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff}',
      '.cnv-btn.cnv-primary{background:#1d4f91;border-color:#1d4f91}',
      '.cnv-btn.cnv-primary:hover{background:#173f75}',
      '.cnv .cnb-toast{bottom:92px}',
      '.cnb-btn{width:32px;height:32px}',
      '.cnb-btns{gap:4px}',
      '.cnb-dot{width:20px}',
      '@media (prefers-reduced-motion:reduce){.cnb-dot::before{transition:none}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- illustration de secours (si l'image d'origine est introuvable) ---------- */
  var ART = '<svg class="cnb-art" viewBox="0 0 520 416" role="img" aria-label="" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="520" height="416" rx="20" fill="#dfe4ec"/>' +
    '<g transform="rotate(-7 190 230)"><rect x="88" y="44" width="188" height="332" rx="28" fill="#28374f"/><rect x="99" y="60" width="166" height="300" rx="18" fill="#f4f5f6"/>' +
    '<rect x="111" y="76" width="70" height="10" rx="5" fill="#28374f"/><rect x="111" y="98" width="142" height="62" rx="12" fill="#1d4f91"/>' +
    '<rect x="111" y="176" width="66" height="54" rx="10" fill="#fff" stroke="#d9dce1"/><rect x="187" y="176" width="66" height="54" rx="10" fill="#fff" stroke="#d9dce1"/>' +
    '<rect x="111" y="240" width="66" height="54" rx="10" fill="#fff" stroke="#d9dce1"/><rect x="187" y="240" width="66" height="54" rx="10" fill="#fff" stroke="#d9dce1"/>' +
    '<rect x="124" y="196" width="40" height="8" rx="4" fill="#b4c2da"/><rect x="200" y="196" width="40" height="8" rx="4" fill="#b4c2da"/>' +
    '<rect x="124" y="260" width="40" height="8" rx="4" fill="#b4c2da"/><rect x="200" y="260" width="40" height="8" rx="4" fill="#b4c2da"/></g>' +
    '<g transform="rotate(6 350 240)"><rect x="262" y="70" width="188" height="332" rx="28" fill="#14263f"/><rect x="273" y="86" width="166" height="300" rx="18" fill="#fff"/>' +
    '<rect x="285" y="102" width="90" height="10" rx="5" fill="#28374f"/><rect x="285" y="124" width="142" height="14" rx="7" fill="#e3e8f0"/>' +
    '<rect x="285" y="150" width="142" height="14" rx="7" fill="#e3e8f0"/><rect x="285" y="176" width="100" height="14" rx="7" fill="#e3e8f0"/>' +
    '<rect x="285" y="212" width="142" height="40" rx="12" fill="#1d4f91"/><rect x="285" y="264" width="142" height="40" rx="12" fill="#fff" stroke="#28374f" stroke-width="1.5"/>' +
    '<rect x="285" y="322" width="30" height="30" rx="9" fill="#e3e8f0"/><rect x="323" y="322" width="30" height="30" rx="9" fill="#e3e8f0"/><rect x="361" y="322" width="30" height="30" rx="9" fill="#e3e8f0"/></g></svg>';

  var fig = null, root = null, cur = null;

  function showArt() {
    if (!fig || fig.classList.contains('cnb-on') || fig.querySelector('.cnb-art')) return;
    var w = document.createElement('div'); w.className = 'cnb-art-wrap'; w.innerHTML = ART;
    var s = w.querySelector('svg'); if (s) s.setAttribute('aria-label', tx().art);
    fig.appendChild(w); fig.classList.add('cnb-fb');
  }
  function watchHero() {
    var img = fig.querySelector('.hm-photo'); if (!img) return;
    function bad() { if (!fig.classList.contains('cnb-on')) showArt(); }
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) bad();
    img.addEventListener('error', bad);
    img.addEventListener('load', function () { if (img.naturalWidth === 0) bad(); });
  }

  /* ---------- le panneau ---------- */
  function svgIcon(kind) {
    var p = {
      pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
      play: '<path d="M8 5v14l11-7z"/>',
      sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
      mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l4 6M21 9l-4 6"/>',
      expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
      download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
      share: '<circle cx="6" cy="12" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M8 11l8-4M8 13l8 4"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      prev: '<path d="M15 5l-7 7 7 7"/>',
      next: '<path d="M9 5l7 7-7 7"/>'
    }[kind];
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  }
  function button(cls, label, kind) {
    var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.innerHTML = svgIcon(kind); return b;
  }
  var viewerEl = null, viewerOpen = false, zones = [];
  function refreshZones() { zones.forEach(function (z) { try { z.sync(); } catch (e) { /* ignore */ } }); }
  function destroy() {
    closeViewer(true);
    zones.forEach(function (z) { try { z.stop(); } catch (e) { /* ignore */ } });
    zones = [];
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; cur = null;
    if (fig) { fig.classList.remove('cnb-on'); }
  }
  function toast(host, msg) {
    if (!host) return;
    var old = host.querySelector('.cnb-toast'); if (old) old.remove();
    var t = document.createElement('div'); t.className = 'cnb-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    host.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2400);
  }
  function labeled(cls, label, kind, text) {
    var b = button(cls, label, kind);
    var sp = document.createElement('span'); sp.textContent = text; b.appendChild(sp);
    return b;
  }

  /* ---------- aperçu en grand (plein écran) ---------- */
  var opener = null;
  function closeViewer(silent) {
    if (!viewerEl) return;
    var v = viewerEl.querySelector('video'); if (v) { try { v.pause(); } catch (e) { /* ignore */ } }
    if (viewerEl.parentNode) viewerEl.parentNode.removeChild(viewerEl);
    viewerEl = null; viewerOpen = false;
    try { document.removeEventListener('keydown', onKey, true); } catch (e) { /* ignore */ }
    try { document.documentElement.style.overflow = viewerEl ? '' : (document.documentElement.getAttribute('data-cnv-ov') || ''); document.documentElement.removeAttribute('data-cnv-ov'); } catch (e) { /* ignore */ }
    if (!silent) { refreshZones(); try { if (opener && opener.focus) opener.focus(); } catch (e) { /* ignore */ } }
    opener = null;
  }
  var vState = null;
  function onKey(e) {
    if (!viewerEl) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeViewer(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepViewer(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepViewer(-1); }
    else if (e.key === 'Tab') {
      var f = viewerEl.querySelectorAll('button:not([hidden])'); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!viewerEl.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  }
  function stepViewer(d) {
    if (!viewerEl || !vState) return;
    var n = vState.items.length, i = vState.i + d;
    if (i < 0 || i >= n) return;
    fillViewer(i);
  }
  function fillViewer(i) {
    var it = vState.items[i]; vState.i = i;
    var stage = viewerEl.querySelector('.cnv-stage'), old = stage.querySelector('img,video');
    if (old) { try { if (old.pause) old.pause(); } catch (e) { /* ignore */ } old.remove(); }
    var m;
    if (it.type === 'video') {
      m = document.createElement('video'); m.controls = true; m.playsInline = true; m.setAttribute('playsinline', ''); m.preload = 'metadata';
      var po = posterOf(it.url); if (po) m.poster = po;
      m.setAttribute('aria-label', it.alt || it.title || 'Vidéo');
      m.src = it.url;
      var pr = null; try { pr = m.play(); } catch (e) { /* ignore */ }
      if (pr && pr.catch) pr.catch(function () { try { m.muted = true; var q = m.play(); if (q && q.catch) q.catch(function () { /* l'utilisateur lancera la lecture */ }); } catch (e) { /* ignore */ } });
    } else {
      m = document.createElement('img'); m.alt = it.alt || ''; m.decoding = 'async';
      var tried = false;
      m.addEventListener('error', function () { if (tried) return; tried = true; m.src = it.url; });
      m.src = imgAt(it.url, 1600);
    }
    stage.insertBefore(m, stage.firstChild);
    var info = viewerEl.querySelector('.cnv-info'); info.textContent = '';
    if (it.title) { var b = document.createElement('b'); b.textContent = it.title; info.appendChild(b); }
    if (it.text) { var sp = document.createElement('span'); sp.textContent = it.text; info.appendChild(sp); }
    viewerEl.setAttribute('aria-label', it.title || tx().viewer);
    viewerEl.querySelector('.cnv-count').textContent = (i + 1) + ' / ' + vState.items.length;
    viewerEl.querySelector('.cnv-p').hidden = i === 0;
    viewerEl.querySelector('.cnv-n').hidden = i === vState.items.length - 1;
    hitOnce(it.id, 'preview', 2 * 60 * 1000);
  }
  function openViewer(items, i, from) {
    if (!items || !items.length || viewerEl) return;
    try {
      opener = from || null; vState = { items: items, i: i };
      var el = document.createElement('div'); el.className = 'cnv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tx().viewer);
      var top = document.createElement('div'); top.className = 'cnv-top';
      var cnt = document.createElement('span'); cnt.className = 'cnv-count'; cnt.setAttribute('aria-live', 'polite');
      var x = button('cnv-x', tx().close, 'close'); x.addEventListener('click', function () { closeViewer(); });
      top.appendChild(cnt); top.appendChild(x);
      var stage = document.createElement('div'); stage.className = 'cnv-stage';
      var pv = button('cnv-nav cnv-p', tx().prev, 'prev'), nx = button('cnv-nav cnv-n', tx().next, 'next');
      pv.addEventListener('click', function () { stepViewer(-1); }); nx.addEventListener('click', function () { stepViewer(1); });
      stage.appendChild(pv); stage.appendChild(nx);
      var info = document.createElement('div'); info.className = 'cnv-info';
      var act = document.createElement('div'); act.className = 'cnv-act';
      var dl = labeled('cnv-btn cnv-primary', tx().download, 'download', tx().download);
      var sh = labeled('cnv-btn', tx().share, 'share', tx().share);
      dl.addEventListener('click', function () { var it = vState.items[vState.i]; toast(el, tx().dl); download(it); });
      sh.addEventListener('click', function () { share(vState.items[vState.i], function (m) { toast(el, m); }); });
      act.appendChild(dl); act.appendChild(sh);
      el.appendChild(top); el.appendChild(stage); el.appendChild(info); el.appendChild(act);
      // Glisser vers la gauche / la droite = média suivant / précédent.
      var x0 = null;
      stage.addEventListener('touchstart', function (e) { x0 = e.touches && e.touches[0] ? e.touches[0].clientX : null; }, { passive: true });
      stage.addEventListener('touchend', function (e) {
        if (x0 == null) return; var t = e.changedTouches && e.changedTouches[0]; var dx = t ? t.clientX - x0 : 0; x0 = null;
        if (Math.abs(dx) > 60) stepViewer(dx < 0 ? 1 : -1);
      }, { passive: true });
      document.body.appendChild(el); viewerEl = el; viewerOpen = true;
      try { document.documentElement.setAttribute('data-cnv-ov', document.documentElement.style.overflow || ''); document.documentElement.style.overflow = 'hidden'; } catch (e) { /* ignore */ }
      document.addEventListener('keydown', onKey, true);
      fillViewer(i);
      refreshZones();
      try { x.focus(); } catch (e) { /* ignore */ }
    } catch (err) { closeViewer(true); }
  }

  function slideNode(it, idx, n, eager, openIt) {
    var s = document.createElement('div'); s.className = 'cnb-slide'; s.setAttribute('role', 'group');
    s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', tx().slide + ' ' + (idx + 1) + ' ' + tx().of + ' ' + n);
    var wrap = s;
    if (it.link) {
      var a = document.createElement('a'); a.className = 'cnb-hit';
      if (it.link === 'register' || it.link === 'login') {
        a.href = '#'; a.setAttribute('role', 'button');
        a.addEventListener('click', function (e) { e.preventDefault(); hit(it.id, 'click'); try { if (typeof openAuth === 'function') openAuth(it.link); } catch (er) { /* ignore */ } });
      } else {
        a.href = it.link;
        if (/^https:/.test(it.link)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        a.addEventListener('click', function () { hit(it.id, 'click'); });
      }
      if (it.title) a.setAttribute('aria-label', it.title);
      s.appendChild(a); wrap = a;
    }
    var pic = document.createElement('div'); pic.className = 'cnb-pic';
    var m;
    if (it.type === 'video') {
      m = document.createElement('video');
      m.muted = true; m.defaultMuted = true; m.loop = true; m.playsInline = true; m.setAttribute('playsinline', ''); m.setAttribute('muted', '');
      m.preload = eager ? 'auto' : 'metadata';
      var po = posterOf(it.url); if (po) m.poster = po;
      m.setAttribute('aria-label', it.alt || it.title || 'Vidéo');
      m.addEventListener('error', function () { if (m.poster) { m.removeAttribute('poster'); } });
      m.src = it.url;
    } else {
      m = document.createElement('img');
      m.alt = it.alt || ''; m.decoding = 'async';
      if (!eager) m.loading = 'lazy';
      m.sizes = '(min-width:900px) 520px, calc(100vw - 32px)';
      m.srcset = imgAt(it.url, 600) + ' 600w, ' + imgAt(it.url, 900) + ' 900w, ' + imgAt(it.url, 1200) + ' 1200w';
      m.src = imgAt(it.url, 900);
      var tried = false;
      m.addEventListener('error', function () { if (tried) return; tried = true; m.removeAttribute('srcset'); m.src = it.url; });
    }
    // Sans lien, toucher la photo ouvre l'aperçu en grand (le bouton Aperçu reste là pour le clavier).
    if (!it.link) { pic.className += ' cnb-zoom'; pic.addEventListener('click', function () { openIt(idx); }); }
    pic.appendChild(m); wrap.appendChild(pic);
    // Légende : bande SOUS la photo (la photo reste entièrement visible).
    if (it.title || it.text) {
      var c = document.createElement('div'); c.className = 'cnb-cap';
      if (it.title) { var b = document.createElement('b'); b.textContent = it.title; c.appendChild(b); }
      if (it.text) { var sp = document.createElement('span'); sp.textContent = it.text; c.appendChild(sp); }
      wrap.appendChild(c);
    }
    return s;
  }

  function build(zone, cfg) {
    var items = zone.items, n = items.length;
    var reduced = false; try { reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* ignore */ }
    var box = document.createElement('div'); box.className = 'cnb';
    box.setAttribute('role', 'region'); box.setAttribute('aria-roledescription', 'carousel'); box.setAttribute('aria-label', zone.label);
    var track = document.createElement('div'); track.className = 'cnb-track'; track.tabIndex = 0;
    track.style.setProperty('--cnb-r', String(ratioOf(items)));
    var pvBtn = null;
    function openIt(i) { openViewer(items, i, pvBtn); }
    var slides = items.map(function (it, i) { var s = slideNode(it, i, n, i === 0, openIt); track.appendChild(s); return s; });
    var bar = document.createElement('div'); bar.className = 'cnb-bar';
    var dotsBox = document.createElement('div'); dotsBox.className = 'cnb-dots';
    var dots = items.map(function (it, i) {
      var d = document.createElement('button'); d.type = 'button'; d.className = 'cnb-dot';
      d.setAttribute('aria-label', tx().slide + ' ' + (i + 1) + ' ' + tx().of + ' ' + n);
      d.addEventListener('click', function () { go(i, true); });
      dotsBox.appendChild(d); return d;
    });
    if (n < 2) dotsBox.style.display = 'none';
    var btns = document.createElement('div'); btns.className = 'cnb-btns';
    pvBtn = button('cnb-btn cnb-pv', tx().preview, 'expand');
    var dlBtn = button('cnb-btn cnb-dl', tx().download, 'download');
    var shBtn = button('cnb-btn cnb-sh', tx().share, 'share');
    var pp = button('cnb-btn cnb-pp', tx().pause, 'pause');
    var snd = button('cnb-btn cnb-snd', tx().sound, 'sound');
    var hasVideo = zone.kind === 'video';
    if (n < 2) pp.hidden = true;
    snd.hidden = true;
    btns.appendChild(pvBtn); btns.appendChild(dlBtn); btns.appendChild(shBtn); btns.appendChild(snd); btns.appendChild(pp);
    bar.appendChild(dotsBox); bar.appendChild(btns);
    box.appendChild(track); box.appendChild(bar);

    var S = { i: 0, paused: reduced, visible: false, hold: false, muted: true, lock: 0, timer: 0, raf: 0, seen: 0, seenFor: -1 };
    function vids() { return slides.map(function (s) { return s.querySelector('video'); }); }
    function dwell() {
      var it = items[S.i];
      var sec = it.type === 'video' ? Math.min(15, Math.max(cfg.interval, it.dur || cfg.interval * 2)) : cfg.interval;
      return sec * 1000;
    }
    function schedule() {
      clearTimeout(S.timer);
      if (n < 2 || S.paused || S.hold || !S.visible || document.hidden || viewerOpen) return;
      S.timer = setTimeout(function () { go((S.i + 1) % n, S.i + 1 < n); }, dwell());
    }
    // « Vu » = ce média reste affiché au moins 1 seconde, panneau visible et onglet actif (la personne n'a rien à toucher).
    function watchSeen() {
      if (!S.visible || document.hidden) { clearTimeout(S.seen); S.seenFor = -1; return; }
      if (S.seenFor === S.i) return;
      clearTimeout(S.seen); S.seenFor = S.i;
      var idx = S.i;
      S.seen = setTimeout(function () { if (S.visible && !document.hidden && S.i === idx) viewOnce(items[idx].id); }, 1000);
    }
    function sync() {
      watchSeen();
      dots.forEach(function (d, i) { if (i === S.i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      var vs = vids(), active = S.visible && !S.paused && !document.hidden && !viewerOpen;
      vs.forEach(function (v, i) {
        if (!v) return;
        v.muted = S.muted;
        if (i === S.i && active) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { /* lecture refusée : l'affiche reste visible */ }); } else { try { v.pause(); } catch (e) { /* ignore */ } }
      });
      snd.hidden = !(hasVideo && items[S.i].type === 'video');
      pp.setAttribute('aria-label', S.paused ? tx().play : tx().pause); pp.innerHTML = svgIcon(S.paused ? 'play' : 'pause');
      snd.setAttribute('aria-label', S.muted ? tx().sound : tx().mute); snd.innerHTML = svgIcon(S.muted ? 'sound' : 'mute');
      schedule();
    }
    function go(i, smooth) {
      S.i = i; S.lock = Date.now() + (smooth && !reduced ? 650 : 120);
      try { track.scrollTo({ left: i * track.clientWidth, behavior: smooth && !reduced ? 'smooth' : 'auto' }); } catch (e) { track.scrollLeft = i * track.clientWidth; }
      sync();
    }
    track.addEventListener('scroll', function () {
      if (S.raf) return;
      S.raf = requestAnimationFrame(function () {
        S.raf = 0;
        if (Date.now() < S.lock) return;
        var w = track.clientWidth || 1, i = Math.max(0, Math.min(n - 1, Math.round(track.scrollLeft / w)));
        if (i !== S.i) { S.i = i; sync(); }
      });
    }, { passive: true });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' && S.i < n - 1) { e.preventDefault(); go(S.i + 1, true); }
      else if (e.key === 'ArrowLeft' && S.i > 0) { e.preventDefault(); go(S.i - 1, true); }
    });
    function hold(v) { return function () { S.hold = v; if (v) clearTimeout(S.timer); else schedule(); }; }
    ['touchstart', 'pointerdown', 'mouseenter', 'focusin'].forEach(function (ev) { box.addEventListener(ev, hold(true), { passive: true }); });
    ['touchend', 'touchcancel', 'pointerup', 'mouseleave', 'focusout'].forEach(function (ev) { box.addEventListener(ev, hold(false), { passive: true }); });
    pp.addEventListener('click', function () { S.paused = !S.paused; sync(); });
    snd.addEventListener('click', function () { S.muted = !S.muted; sync(); });
    pvBtn.addEventListener('click', function () { openViewer(items, S.i, pvBtn); });
    dlBtn.addEventListener('click', function () { toast(box, tx().dl); download(items[S.i]); });
    shBtn.addEventListener('click', function () { share(items[S.i], function (m) { toast(box, m); }); });
    var io = null;
    try {
      io = new IntersectionObserver(function (es) { S.visible = !!(es[0] && es[0].isIntersecting); sync(); }, { threshold: 0.35 });
      io.observe(box);
    } catch (e) { S.visible = true; }
    function vis() { sync(); }
    document.addEventListener('visibilitychange', vis);
    var z = { sync: sync, stop: function () { clearTimeout(S.timer); clearTimeout(S.seen); if (io) io.disconnect(); document.removeEventListener('visibilitychange', vis); vids().forEach(function (v) { if (v) { try { v.pause(); } catch (e) { /* ignore */ } } }); } };
    zones.push(z);
    sync();
    return box;
  }

  // Deux places : photos (5 au plus) puis vidéos (5 au plus). Une place vide n'est pas affichée.
  function buildZones(cfg) {
    var wrap = document.createElement('div'); wrap.className = 'cnb-zones';
    [{ kind: 'image', items: cfg.photos, label: tx().photos }, { kind: 'video', items: cfg.videos, label: tx().videos }].forEach(function (z) {
      if (!z.items || !z.items.length) return;
      var sec = document.createElement('section'); sec.className = 'cnb-zone'; sec.setAttribute('data-zone', z.kind);
      var h = document.createElement('div'); h.className = 'cnb-zt'; h.setAttribute('role', 'heading'); h.setAttribute('aria-level', '2'); h.textContent = z.label;
      sec.appendChild(h); sec.appendChild(build(z, cfg)); wrap.appendChild(sec);
    });
    return wrap;
  }

  function render(cfg) {
    var sig = JSON.stringify(cfg);
    if (cur === sig && root) return;
    destroy();
    if (!cfg.on || !cfg.items.length) { cur = null; if (fig) { var a = fig.querySelector('.cnb-art-wrap'); if (a && !fig.classList.contains('cnb-fb')) a.remove(); } return; }
    try {
      root = buildZones(cfg); cur = sig;
      var art = fig.querySelector('.cnb-art-wrap'); if (art) art.remove();
      fig.classList.remove('cnb-fb'); fig.classList.add('cnb-on');
      fig.appendChild(root);
    } catch (e) { destroy(); showArt(); }
  }

  function cached() {
    try { var o = JSON.parse(lsGet(CACHE_KEY) || 'null'); return o && o.cfg ? clean(o.cfg) : null; } catch (e) { return null; }
  }
  function firebaseReady() { try { return typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length && firebase.firestore; } catch (e) { return false; } }
  var tries = 0;
  function fetchCfg() {
    if (!firebaseReady()) { if (++tries < 60) setTimeout(fetchCfg, 400); return; }
    try {
      firebase.firestore().collection('pricing').doc('media_center').get().then(function (snap) {
        var cfg = clean(snap && snap.exists ? snap.data() : null);
        if (!cfg.on || !cfg.items.length) lsDel(CACHE_KEY); else lsSet(CACHE_KEY, JSON.stringify({ at: Date.now(), cfg: cfg }));
        render(cfg);
      }).catch(function () { /* hors ligne ou lecture refusée : on garde ce qui est affiché */ });
    } catch (e) { /* ignore */ }
  }

  function start() {
    fig = document.querySelector('#view-home .hm-show');
    if (!fig) return;
    injectStyle();
    watchHero();
    var c = cached();
    if (c && c.on && c.items.length) render(c);
    fetchCfg();
  }
  window.CNBillboard = { clean: clean, posterOf: posterOf, imgAt: imgAt, okLink: okLink, ratioOf: ratioOf, dlUrl: dlUrl, dlName: dlName, shareUrl: shareUrl, slug: slug };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
