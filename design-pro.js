/* Coeurnoh Universe — Studio de design (fichier chargé à la demande par la boîte à outils).
   Contient : bibliothèque de polices (hébergées chez nous + Google Fonts), fonds professionnels (dégradés, papier, papier froissé,
   papier déchiré, papier bulle, or, argent, marbre, lumière, motifs), éditeur d'image pour « Texte pour bio » et studio d'affiches
   (plusieurs éléments indépendants, calques, annuler/rétablir, projets enregistrés, export PNG / JPEG / PDF).
   API : window.CNDesign.mountBio(host, o) et .mountStudio(host, o) avec o = { ctx, h } (ctx = contexte de la boîte à outils,
   h = petits outils partagés : esc, store, saveBlob, shareBlob, copy). Tout est dessiné dans le téléphone : aucune donnée n'est envoyée. */
(function (root) {
  'use strict';
  if (root.CNDesign) return;

  var LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  var ctx = { lang: 'fr', t: function (k) { return k; }, toast: function () {}, svg: function () { return ''; } };
  var H = {
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    store: { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } } },
    saveBlob: function (blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); },
    shareBlob: function (blob, name) {
      var file = null; try { file = new File([blob], name, { type: blob.type }); } catch (e) { /* ignore */ }
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) return navigator.share({ files: [file] }).catch(function () { /* annulé */ });
      H.saveBlob(blob, name);
    },
    copy: function (text, btn) { try { navigator.clipboard.writeText(text); } catch (e) { /* ignore */ } if (btn) { var o = btn.textContent; btn.textContent = ctx.t('copied'); setTimeout(function () { btn.textContent = o; }, 1300); } }
  };
  var esc = function (s) { return H.esc(s); };
  function clamp(v, a, b) { v = +v; if (!(v === v)) v = a; return Math.max(a, Math.min(b, v)); }
  function q(host, sel) { return host.querySelector(sel); }
  function qa(host, sel) { return Array.prototype.slice.call(host.querySelectorAll(sel)); }
  function uid() { return 'e' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function hexOk(v, d) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; }
  function lum(hex) { var n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
  function inkFor(hex) { return lum(hex) > 0.55 ? '#14202e' : '#ffffff'; }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function mix(h1, h2, t) { var a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16), r = [16, 8, 0].map(function (s) { return Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t); }); return '#' + r.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }

  /* ================================================================ POLICES */
  var DXC = ['sc', 'lx', 'se', 'sa', 'di', 'fu'];
  function fL(id, n, c, fam, files, fb) { var ws = Object.keys(files).map(Number).sort(function (a, b) { return a - b; }); return { id: id, n: n, c: c, fam: fam, files: files, ws: ws, fb: fb, g: '' }; }
  function fG(id, n, c, gfam, ws, fb) { return { id: id, n: n, c: c, fam: n, files: null, ws: ws, fb: fb, g: gfam }; }
  var SER = 'Georgia, serif', SAN = 'Arial, sans-serif', IMP = 'Impact, sans-serif', CUR = 'cursive';
  var FONTS = [
    fL('cho', 'Chorus', 'sc', 'CN Chorus', { 400: 'cn-cho-400.woff2' }, CUR),
    fG('gv', 'Great Vibes', 'sc', 'Great+Vibes', [400], CUR), fG('dan', 'Dancing Script', 'sc', 'Dancing+Script:wght@400;700', [400, 700], CUR),
    fG('pac', 'Pacifico', 'sc', 'Pacifico', [400], CUR), fG('sat', 'Satisfy', 'sc', 'Satisfy', [400], CUR),
    fG('all', 'Allura', 'sc', 'Allura', [400], CUR), fG('sac', 'Sacramento', 'sc', 'Sacramento', [400], CUR),
    fG('abr', 'Alex Brush', 'sc', 'Alex+Brush', [400], CUR), fG('par', 'Parisienne', 'sc', 'Parisienne', [400], CUR),
    fG('yel', 'Yellowtail', 'sc', 'Yellowtail', [400], CUR), fG('kau', 'Kaushan Script', 'sc', 'Kaushan+Script', [400], CUR),
    fG('lob', 'Lobster', 'sc', 'Lobster', [400], CUR), fG('cav', 'Caveat', 'sc', 'Caveat:wght@400;700', [400, 700], CUR),
    fG('pla', 'Playfair Display', 'lx', 'Playfair+Display:wght@400;700', [400, 700], SER), fG('cor', 'Cormorant Garamond', 'lx', 'Cormorant+Garamond:wght@400;700', [400, 700], SER),
    fG('bod', 'Bodoni Moda', 'lx', 'Bodoni+Moda:wght@400;700', [400, 700], SER), fG('cin', 'Cinzel', 'lx', 'Cinzel:wght@400;700', [400, 700], SER),
    fG('dms', 'DM Serif Display', 'lx', 'DM+Serif+Display', [400], SER), fG('mar', 'Marcellus', 'lx', 'Marcellus', [400], SER),
    fG('ita', 'Italiana', 'lx', 'Italiana', [400], SER), fG('ten', 'Tenor Sans', 'lx', 'Tenor+Sans', [400], SAN), fG('poi', 'Poiret One', 'lx', 'Poiret+One', [400], SAN),
    fL('lora', 'Lora', 'se', 'CN Lora', { 400: 'cn-f-lora-400.woff', 700: 'cn-f-lora-700.woff' }, SER),
    fL('cri', 'Crimson Text', 'se', 'CN Crimson', { 400: 'cn-f-crimson.woff', 700: 'cn-f-crimson-b.woff' }, SER),
    fL('cri_i', 'Crimson Italique', 'se', 'CN Crimson It', { 400: 'cn-f-crimson-i.woff' }, SER),
    fL('car', 'Cardo', 'se', 'CN Cardo', { 400: 'cn-f-cardo.woff', 700: 'cn-f-cardo-b.woff' }, SER),
    fL('car_i', 'Cardo Italique', 'se', 'CN Cardo It', { 400: 'cn-f-cardo-i.woff' }, SER),
    fL('pag', 'Pagella', 'se', 'CN Pagella', { 400: 'cn-pag-400.woff2', 700: 'cn-pag-700.woff2' }, SER),
    fL('bon', 'Bonum', 'se', 'CN Bonum', { 700: 'cn-bon-700.woff2' }, SER), fL('sch', 'Schola', 'se', 'CN Schola', { 700: 'cn-sch-700.woff2' }, SER),
    fG('lib', 'Libre Baskerville', 'se', 'Libre+Baskerville:wght@400;700', [400, 700], SER), fG('mer', 'Merriweather', 'se', 'Merriweather:wght@400;700', [400, 700], SER),
    fL('mon', 'Montserrat', 'sa', 'CN Montserrat', { 500: 'cn-f-mont-500.woff', 800: 'cn-f-mont-800.woff' }, SAN),
    fL('pop', 'Poppins', 'sa', 'CN Pop', { 500: 'cn-pop-500.woff2', 700: 'cn-pop-700.woff2' }, SAN),
    fL('adv', 'Adventor', 'sa', 'CN Adventor', { 400: 'cn-adv-400.woff2', 700: 'cn-adv-700.woff2' }, SAN),
    fG('ral', 'Raleway', 'sa', 'Raleway:wght@400;700', [400, 700], SAN), fG('jos', 'Josefin Sans', 'sa', 'Josefin+Sans:wght@400;700', [400, 700], SAN),
    fG('nun', 'Nunito', 'sa', 'Nunito:wght@400;700', [400, 700], SAN), fG('rub', 'Rubik', 'sa', 'Rubik:wght@400;700', [400, 700], SAN),
    fG('mal', 'Montserrat Alternates', 'sa', 'Montserrat+Alternates:wght@400;700', [400, 700], SAN),
    fL('ant', 'Anton', 'di', 'CN Anton', { 400: 'cn-f-anton.woff' }, IMP), fL('arc', 'Archivo Black', 'di', 'CN Archivo Black', { 400: 'cn-f-archivoblack.woff' }, 'Arial Black, sans-serif'),
    fG('beb', 'Bebas Neue', 'di', 'Bebas+Neue', [400], IMP), fG('osw', 'Oswald', 'di', 'Oswald:wght@400;700', [400, 700], IMP),
    fG('tek', 'Teko', 'di', 'Teko:wght@400;700', [400, 700], IMP), fG('abf', 'Abril Fatface', 'di', 'Abril+Fatface', [400], SER),
    fG('rig', 'Righteous', 'di', 'Righteous', [400], 'Arial Black, sans-serif'), fG('lil', 'Lilita One', 'di', 'Lilita+One', [400], 'Arial Black, sans-serif'),
    fG('pas', 'Passion One', 'di', 'Passion+One:wght@400;700', [400, 700], IMP), fG('shr', 'Shrikhand', 'di', 'Shrikhand', [400], SER), fG('mon2', 'Monoton', 'di', 'Monoton', [400], IMP),
    fL('com', 'Comic Relief', 'fu', 'CN Comic', { 400: 'cn-f-comic.woff', 700: 'cn-f-comic-b.woff' }, 'Comic Sans MS, cursive'),
    fG('fre', 'Fredoka', 'fu', 'Fredoka:wght@400;700', [400, 700], SAN), fG('per', 'Permanent Marker', 'fu', 'Permanent+Marker', [400], CUR),
    fG('ama', 'Amatic SC', 'fu', 'Amatic+SC:wght@400;700', [400, 700], CUR), fG('glo', 'Gloria Hallelujah', 'fu', 'Gloria+Hallelujah', [400], CUR), fG('pat', 'Patrick Hand', 'fu', 'Patrick+Hand', [400], CUR)
  ];
  var FBY = {}; FONTS.forEach(function (f) { FBY[f.id] = f; });
  var FLEGACY = { mod: 'mon', cla: 'lora', imp: 'ant', dis: 'mon' };
  function font(id) { return FBY[id] || FBY[FLEGACY[id]] || FBY.lora; }
  function fontWeight(f, bold) { return f.ws.length > 1 ? (bold ? f.ws[f.ws.length - 1] : f.ws[0]) : f.ws[0]; }
  function fontCss(f, size, bold, italic) { return (italic ? 'italic ' : '') + fontWeight(f, bold) + ' ' + size + 'px "' + f.fam + '", ' + f.fb; }
  var fState = {}, fWait = {};
  function fDone(id, ok) { fState[id] = ok ? 'ok' : 'ko'; var w = fWait[id] || []; fWait[id] = null; w.forEach(function (fn) { try { fn(ok); } catch (e) { /* ignore */ } }); }
  /* Charge une police (tous ses poids). cb(true/false) ; n'attend jamais plus de 8 secondes. */
  function loadFont(f, cb) {
    cb = cb || function () {};
    if (!f || !root.document || !document.fonts) { cb(false); return; }
    if (fState[f.id]) { cb(fState[f.id] === 'ok'); return; }
    if (fWait[f.id]) { fWait[f.id].push(cb); return; }
    fWait[f.id] = [cb];
    var timer = setTimeout(function () { if (fWait[f.id]) fDone(f.id, false); }, 8000);
    function probe() {
      Promise.all(f.ws.map(function (w) { return document.fonts.load(w + ' 28px "' + f.fam + '"', 'Aaé'); }))
        .then(function (r) { clearTimeout(timer); fDone(f.id, r.every(function (x) { return x && x.length > 0; })); }, function () { clearTimeout(timer); fDone(f.id, false); });
    }
    try {
      if (f.g) {
        var id = 'cn-gf-' + f.id, el = document.getElementById(id);
        if (!el) {
          el = document.createElement('link'); el.id = id; el.rel = 'stylesheet'; el.href = 'https://fonts.googleapis.com/css2?family=' + f.g + '&display=swap';
          el.onload = probe; el.onerror = function () { clearTimeout(timer); fDone(f.id, false); document.head.removeChild(el); };
          document.head.appendChild(el);
        } else probe();
      } else {
        Promise.all(f.ws.map(function (w) {
          var file = f.files[w], face = new FontFace(f.fam, 'url(/' + file + ') format("' + (/woff2$/.test(file) ? 'woff2' : 'woff') + '")', { weight: String(w) });
          return face.load().then(function (ff) { document.fonts.add(ff); });
        })).then(function () { clearTimeout(timer); fDone(f.id, true); }, function () { clearTimeout(timer); fDone(f.id, false); });
      }
    } catch (e) { clearTimeout(timer); fDone(f.id, false); }
  }
  function loadFonts(ids, cb) { var left = ids.length; if (!left) { cb(); return; } ids.forEach(function (id) { loadFont(font(id), function () { if (--left === 0) cb(); }); }); }

  /* ================================================================ FONDS, TEXTURES, EFFETS DE LUMIÈRE, MOTIFS */
  var PATS = ['none', 'dots', 'grid', 'diag', 'waves', 'rings', 'rays', 'bokeh', 'blobs', 'tri', 'hex'];
  var TEXS = ['none', 'paper', 'crumple', 'torn', 'bubble', 'linen', 'marble', 'gold', 'silver', 'brushed', 'grain'];
  var FXS = ['none', 'glow', 'rays', 'flare', 'vignette', 'depth'];
  function bgClean(b) {
    b = b || {};
    return { k: /^(solid|lin|rad|mesh)$/.test(b.k) ? b.k : 'lin', c1: hexOk(b.c1, '#14263f'), c2: hexOk(b.c2, '#1d4f91'), c3: hexOk(b.c3, '#8338ec'), a: clamp(b.a | 0, 0, 360),
      tx: TEXS.indexOf(b.tx) >= 0 ? b.tx : 'none', ti: clamp(b.ti == null ? 70 : b.ti, 0, 100),
      p: PATS.indexOf(b.p) >= 0 ? b.p : 'none', pc: hexOk(b.pc, '#ffffff'), po: clamp(b.po | 0, 0, 30),
      fx: FXS.indexOf(b.fx) >= 0 ? b.fx : 'none', fxo: clamp(b.fxo == null ? 60 : b.fxo, 0, 100), fxc: hexOk(b.fxc, '#ffd89a'),
      sc: SC_IDS.indexOf(b.sc) >= 0 ? b.sc : 'none', sd: clamp(b.sd | 0, 0, 99),
      ov: clamp(b.ov | 0, 0, 85), z: clamp(b.z | 0 || 100, 100, 250), img: b.img || null };
  }
  function P(o) { return o; }
  var PRESETS = [
    P({ k: 'lin', c1: '#0b1220', c2: '#1f2a44', a: 135, p: 'grid', pc: '#ffffff', po: 6 }), P({ k: 'lin', c1: '#0f3057', c2: '#1d4f91', a: 160, p: 'waves', pc: '#ffffff', po: 8 }),
    P({ k: 'lin', c1: '#0b3d2e', c2: '#1b7f5c', a: 145, p: 'dots', pc: '#ffffff', po: 8 }), P({ k: 'lin', c1: '#5b1220', c2: '#b3303f', a: 135, p: 'rays', pc: '#ffffff', po: 7 }),
    P({ k: 'mesh', c1: '#0b132b', c2: '#3a86ff', c3: '#8338ec' }), P({ k: 'lin', c1: '#ff6b6b', c2: '#feca57', a: 135, p: 'bokeh', pc: '#ffffff', po: 14 }),
    P({ k: 'solid', c1: '#f6f1e7', p: 'dots', pc: '#28374f', po: 7 }), P({ k: 'solid', c1: '#28374f', p: 'diag', pc: '#ffffff', po: 6 }),
    P({ k: 'lin', c1: '#e0c3fc', c2: '#8ec5fc', a: 135 }), P({ k: 'lin', c1: '#d4fc79', c2: '#96e6a1', a: 160, p: 'waves', pc: '#0b3d2e', po: 7 }),
    P({ k: 'lin', c1: '#171717', c2: '#3a2f0b', a: 135, p: 'rays', pc: '#f2c94c', po: 9 }), P({ k: 'lin', c1: '#fbc2eb', c2: '#a6c1ee', a: 135 }),
    P({ k: 'solid', c1: '#14263f', p: 'rings', pc: '#ffffff', po: 8 }), P({ k: 'lin', c1: '#3e2723', c2: '#8d6e63', a: 150 }),
    P({ k: 'lin', c1: '#74ebd5', c2: '#9face6', a: 135, p: 'bokeh', pc: '#ffffff', po: 16 }), P({ k: 'lin', c1: '#41295a', c2: '#2f0743', a: 135, p: 'dots', pc: '#ffffff', po: 7 }),
    P({ k: 'solid', c1: '#efe3cf', p: 'waves', pc: '#8d6e63', po: 10 }), P({ k: 'solid', c1: '#111111', p: 'grid', pc: '#ffffff', po: 7 }),
    P({ k: 'solid', c1: '#ffffff', p: 'dots', pc: '#1d4f91', po: 8 }), P({ k: 'solid', c1: '#1d4f91', p: 'rings', pc: '#ffffff', po: 10 }),
    P({ k: 'lin', c1: '#f7971e', c2: '#ffd200', a: 135, p: 'rays', pc: '#ffffff', po: 10 }), P({ k: 'mesh', c1: '#1d2b64', c2: '#f8cdda', c3: '#6a82fb' }),
    P({ k: 'lin', c1: '#134e5e', c2: '#71b280', a: 145, p: 'diag', pc: '#ffffff', po: 6 }), P({ k: 'lin', c1: '#eb3349', c2: '#f45c43', a: 135 }),
    P({ k: 'solid', c1: '#f3ead8', tx: 'paper', ti: 70 }), P({ k: 'solid', c1: '#f4f4f2', tx: 'crumple', ti: 85 }),
    P({ k: 'solid', c1: '#c8a57a', tx: 'crumple', ti: 80 }), P({ k: 'solid', c1: '#14263f', c2: '#f3ead8', tx: 'torn', ti: 70 }),
    P({ k: 'solid', c1: '#8d6e63', c2: '#fdfaf3', tx: 'torn', ti: 60 }), P({ k: 'solid', c1: '#d6e9f8', tx: 'bubble', ti: 80 }),
    P({ k: 'solid', c1: '#fde2ea', tx: 'bubble', ti: 80 }), P({ k: 'solid', c1: '#d4af37', tx: 'gold', ti: 60 }),
    P({ k: 'solid', c1: '#c9ced4', tx: 'silver', ti: 60 }), P({ k: 'lin', c1: '#0b0b0b', c2: '#1d1d1d', a: 160, p: 'rays', pc: '#d4af37', po: 8, fx: 'glow', fxc: '#d4af37', fxo: 40 }),
    P({ k: 'solid', c1: '#f4f4f4', c2: '#8d99a6', tx: 'marble', ti: 80 }), P({ k: 'solid', c1: '#161616', c2: '#d4af37', tx: 'marble', ti: 80 }),
    P({ k: 'solid', c1: '#e7dfd0', tx: 'linen', ti: 70 }), P({ k: 'solid', c1: '#9aa4ae', tx: 'brushed', ti: 70 }),
    P({ k: 'lin', c1: '#1b1b2f', c2: '#3b2f4a', a: 160, fx: 'glow', fxc: '#ffcf7a', fxo: 70 }), P({ k: 'lin', c1: '#0f3057', c2: '#1d4f91', a: 180, fx: 'rays', fxc: '#ffffff', fxo: 55 }),
    P({ k: 'solid', c1: '#14263f', p: 'blobs', pc: '#1d4f91', po: 22 }), P({ k: 'solid', c1: '#f6f1e7', p: 'tri', pc: '#28374f', po: 12 }),
    P({ k: 'solid', c1: '#0b1220', p: 'hex', pc: '#1d4f91', po: 20 }), P({ k: 'lin', c1: '#28374f', c2: '#0b1220', a: 180, fx: 'depth', fxo: 70 })
  ];
  /* --- bruit déterministe (valeur + fBm) pour les textures */
  function hash2(x, y, s) { var h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s, o) { var v = 0, a = 0.5, f = 1, i; for (i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, s + i); f *= 2; a *= 0.5; } return v; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  var texCache = {}, texKeys = [];
  function cached(key, make) {
    if (texCache[key]) return texCache[key];
    var v = make(); texCache[key] = v; texKeys.push(key); if (texKeys.length > 10) delete texCache[texKeys.shift()];
    return v;
  }
  function lowRes(W, H) { var s = Math.max(1, Math.max(W, H) / 640); return { s: s, w: Math.ceil(W / s), h: Math.ceil(H / s) }; }
  /* Niveaux de gris (image) pour les textures qui se fondent sur le fond avec « overlay ». */
  function grayTex(kind, W, H, seed) {
    var d = lowRes(W, H), c = mkCanvas(d.w, d.h), g = c.getContext('2d'), img = g.createImageData(d.w, d.h), px = img.data, x, y, i, v, R = rng(seed);
    if (kind === 'crumple') {
      var cols = 11, cw = d.w / cols, rows = Math.ceil(d.h / cw), pts = [], r, cc;
      for (r = 0; r <= rows; r++) { pts[r] = []; for (cc = 0; cc <= cols; cc++) { var jx = (R() - 0.5) * cw * 0.7, jy = (R() - 0.5) * cw * 0.7; pts[r][cc] = { x: cc * cw + (cc && cc < cols ? jx : 0), y: r * cw + (r && r < rows ? jy : 0), h: fbm(cc * 0.7, r * 0.7, seed, 3) * 2 + R() * 0.5 }; } }
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, d.w, d.h);
      function tri(a, b, c3) {
        var nx = (b.h - a.h) + (c3.h - a.h) * 0.5, ny = (c3.h - a.h) - (b.h - a.h) * 0.3, l = Math.max(0, Math.min(1, 0.55 + (nx * -0.7 + ny * -0.7) * 0.9)), gv = Math.round(255 - 95 * (1 - l));
        g.fillStyle = 'rgb(' + gv + ',' + gv + ',' + gv + ')'; g.strokeStyle = g.fillStyle; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c3.x, c3.y); g.closePath(); g.fill(); g.stroke();
      }
      for (r = 0; r < rows; r++) for (cc = 0; cc < cols; cc++) { var p00 = pts[r][cc], p10 = pts[r][cc + 1], p01 = pts[r + 1][cc], p11 = pts[r + 1][cc + 1]; tri(p00, p10, p01); tri(p10, p11, p01); }
      var sm = mkCanvas(d.w / 3, d.h / 3); sm.getContext('2d').drawImage(c, 0, 0, sm.width, sm.height); g.drawImage(sm, 0, 0, d.w, d.h);
      for (i = 0; i < 18; i++) { var sx = R() * d.w, sy = R() * d.h, ang = R() * 6.2832, len = d.w * (0.2 + R() * 0.45); g.strokeStyle = 'rgba(40,40,40,0.2)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(ang) * len * 0.5 + (R() - 0.5) * 30, sy + Math.sin(ang) * len * 0.5 + (R() - 0.5) * 30, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); g.stroke(); }
      return c;
    }
    for (y = 0; y < d.h; y++) for (x = 0; x < d.w; x++) {
      i = (y * d.w + x) * 4;
      if (kind === 'paper') v = 0.5 + (fbm(x * 0.045, y * 0.045, seed, 3) - 0.5) * 0.4 + (hash2(x, y, seed) - 0.5) * 0.16 + (vnoise(x * 0.5, y * 0.03, seed + 3) - 0.5) * 0.08;
      else if (kind === 'linen') v = 0.5 + Math.sin(x * 1.9) * 0.07 + Math.sin(y * 1.9) * 0.07 + (hash2(x, y, seed) - 0.5) * 0.12 + (fbm(x * 0.03, y * 0.03, seed, 2) - 0.5) * 0.18;
      else if (kind === 'brushed') v = 0.5 + (vnoise(x * 0.02, y * 1.4, seed) - 0.5) * 0.5 + (hash2(0, y, seed) - 0.5) * 0.14;
      else v = 0.5 + (hash2(x, y, seed) - 0.5) * 0.55;
      v = Math.max(0, Math.min(1, v)) * 255; px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c;
  }
  function marbleTex(W, H, c1, c2, seed) {
    var d = lowRes(W, H), c = mkCanvas(d.w, d.h), g = c.getContext('2d'), img = g.createImageData(d.w, d.h), px = img.data, x, y, i, t, v, a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16), sc = 640 / Math.max(d.w, d.h);
    for (y = 0; y < d.h; y++) for (x = 0; x < d.w; x++) {
      t = fbm(x * 0.012 / sc, y * 0.012 / sc, seed, 5); v = Math.abs(Math.sin((x * 0.009 / sc + y * 0.004 / sc + t * 3.4) * 3.1416)); v = Math.pow(1 - v, 9) * 0.9 + Math.pow(fbm(x * 0.03 / sc, y * 0.03 / sc, seed + 9, 3), 3) * 0.25;
      v = Math.max(0, Math.min(1, v)); i = (y * d.w + x) * 4;
      px[i] = (a >> 16 & 255) * (1 - v) + (b >> 16 & 255) * v; px[i + 1] = (a >> 8 & 255) * (1 - v) + (b >> 8 & 255) * v; px[i + 2] = (a & 255) * (1 - v) + (b & 255) * v; px[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c;
  }
  function metalFill(c, W, H, kind) {
    var stops = kind === 'gold' ? [[0, '#7a5c12'], [0.22, '#d4af37'], [0.42, '#fff1a8'], [0.58, '#d4af37'], [0.8, '#8a6a14'], [1, '#e8c75a']] : [[0, '#6d7278'], [0.22, '#c9ced4'], [0.42, '#ffffff'], [0.58, '#aeb4ba'], [0.8, '#6b7076'], [1, '#dfe3e8']];
    var g = c.createLinearGradient(0, 0, W, H); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function drawBubbles(c, W, H, base, ti) {
    var m = Math.min(W, H), r = m * 0.028, st = r * 2.25, x, y, row = 0, g;
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (y = r; y < H + r; y += st * 0.88, row++) for (x = r + (row % 2 ? st / 2 : 0); x < W + r; x += st) {
      g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.9 * ti / 100) + ')'); g.addColorStop(0.45, 'rgba(255,255,255,' + (0.12 * ti / 100) + ')'); g.addColorStop(0.85, 'rgba(0,0,0,' + (0.06 * ti / 100) + ')'); g.addColorStop(1, 'rgba(0,0,0,' + (0.28 * ti / 100) + ')');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    }
  }
  function drawTorn(c, W, H, bg, seed) {
    var R = rng(seed), y0 = H * 0.46, step = Math.max(4, W / 90), x, edge = [];
    c.fillStyle = bg.c1; c.fillRect(0, 0, W, H);
    for (x = 0; x <= W + step; x += step) edge.push([x, y0 + (fbm(x / (W * 0.12), 0.5, seed, 4) - 0.5) * H * 0.09 + (R() - 0.5) * H * 0.012]);
    function path(dy) { c.beginPath(); c.moveTo(0, H); edge.forEach(function (p) { c.lineTo(p[0], p[1] + dy); }); c.lineTo(W, H); c.closePath(); }
    c.save(); c.shadowColor = 'rgba(0,0,0,0.38)'; c.shadowBlur = H * 0.025; c.shadowOffsetY = -H * 0.006; path(-H * 0.012); c.fillStyle = '#ffffff'; c.fill(); c.restore();
    path(-H * 0.012); c.fillStyle = '#ffffff'; c.fill();
    path(0); c.fillStyle = bg.c2; c.fill();
    var tex = cached('paper|' + W + 'x' + H, function () { return grayTex('paper', W, H, seed); });
    c.save(); path(0); c.clip(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = bg.ti / 100; c.drawImage(tex, 0, 0, W, H); c.restore();
  }
  function applyFx(c, W, H, bg) {
    var k = bg.fx, a = bg.fxo / 100, m = Math.max(W, H), g, i, R;
    if (k === 'none' || !a) return;
    c.save();
    if (k === 'glow') { g = c.createRadialGradient(W * 0.22, H * 0.18, 0, W * 0.22, H * 0.18, m * 0.8); g.addColorStop(0, rgba(bg.fxc, 0.75 * a)); g.addColorStop(1, rgba(bg.fxc, 0)); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(0, 0, W, H); }
    else if (k === 'rays') { c.globalCompositeOperation = 'screen'; for (i = 0; i < 7; i++) { var ang = 0.35 + i * 0.13, w0 = 0.03 + (i % 3) * 0.015; g = c.createLinearGradient(W, 0, W - Math.cos(ang) * m, Math.sin(ang) * m); g.addColorStop(0, rgba(bg.fxc, 0.5 * a)); g.addColorStop(1, rgba(bg.fxc, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(W * 1.02, -H * 0.02); c.lineTo(W - Math.cos(ang - w0) * m * 1.4, Math.sin(ang - w0) * m * 1.4); c.lineTo(W - Math.cos(ang + w0) * m * 1.4, Math.sin(ang + w0) * m * 1.4); c.closePath(); c.fill(); } }
    else if (k === 'flare') { c.globalCompositeOperation = 'screen'; R = rng(11); for (i = 0; i < 7; i++) { var t = i / 6, fx = W * (0.15 + t * 0.7), fy = H * (0.2 + t * 0.55), fr = m * (0.03 + R() * 0.09); g = c.createRadialGradient(fx, fy, 0, fx, fy, fr); g.addColorStop(0, rgba(bg.fxc, 0.7 * a)); g.addColorStop(1, rgba(bg.fxc, 0)); c.fillStyle = g; c.beginPath(); c.arc(fx, fy, fr, 0, 6.2832); c.fill(); } }
    else if (k === 'vignette') { g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, m * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (0.7 * a) + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    else if (k === 'depth') { g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,' + (0.16 * a) + ')'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (0.5 * a) + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); g = c.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, m * 0.6); g.addColorStop(0, 'rgba(255,255,255,' + (0.1 * a) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    c.restore();
  }
  function drawPattern(c, W, H, p, col, op) {
    if (p === 'none' || !op) return;
    var m = Math.min(W, H), R = rng(7), i, x, y, st;
    c.save(); c.globalAlpha = op / 100; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = Math.max(1.5, m * 0.0025);
    if (p === 'dots') { st = m * 0.045; for (y = st / 2; y < H; y += st) for (x = st / 2 + ((Math.round(y / st) % 2) ? st / 2 : 0); x < W; x += st) { c.beginPath(); c.arc(x, y, m * 0.0065, 0, 6.2832); c.fill(); } }
    else if (p === 'grid') { st = m * 0.06; c.beginPath(); for (x = 0; x <= W; x += st) { c.moveTo(x, 0); c.lineTo(x, H); } for (y = 0; y <= H; y += st) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); }
    else if (p === 'diag') { st = m * 0.05; c.beginPath(); for (x = -H; x < W; x += st) { c.moveTo(x, H); c.lineTo(x + H, 0); } c.stroke(); }
    else if (p === 'waves') { var wl = m * 0.12, am = m * 0.018; st = m * 0.045; for (y = -st; y < H + st; y += st) { c.beginPath(); for (x = 0; x <= W + 4; x += 6) { var yy = y + Math.sin(x / wl * 6.2832) * am; if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); } }
    else if (p === 'rings') { var cx = W * 0.88, cy = H * 0.12, mx = Math.hypot(W, H); for (var rr = m * 0.07; rr < mx; rr += m * 0.07) { c.beginPath(); c.arc(cx, cy, rr, 0, 6.2832); c.stroke(); } }
    else if (p === 'rays') { var n = 28, len = Math.hypot(W, H); for (i = 0; i < n; i += 2) { var a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832; c.beginPath(); c.moveTo(W / 2, H * 0.62); c.lineTo(W / 2 + Math.cos(a0) * len, H * 0.62 + Math.sin(a0) * len); c.lineTo(W / 2 + Math.cos(a1) * len, H * 0.62 + Math.sin(a1) * len); c.closePath(); c.fill(); } }
    else if (p === 'bokeh') { for (i = 0; i < 22; i++) { c.globalAlpha = (op / 100) * (0.35 + R() * 0.65); c.beginPath(); c.arc(R() * W, R() * H, m * (0.03 + R() * 0.09), 0, 6.2832); c.fill(); } }
    else if (p === 'blobs') { for (i = 0; i < 7; i++) { var bx = R() * W, by = R() * H, br = m * (0.12 + R() * 0.2), k, pts = 9; c.globalAlpha = (op / 100) * (0.5 + R() * 0.5); c.beginPath(); for (k = 0; k <= pts; k++) { var th = k / pts * 6.2832, rd = br * (0.78 + 0.3 * Math.sin(th * 2 + i) * Math.cos(th * 3 - i)); if (k === 0) c.moveTo(bx + Math.cos(th) * rd, by + Math.sin(th) * rd); else c.lineTo(bx + Math.cos(th) * rd, by + Math.sin(th) * rd); } c.closePath(); c.fill(); } }
    else if (p === 'tri') { st = m * 0.14; var row = 0; for (y = 0; y < H + st; y += st * 0.866, row++) for (x = (row % 2 ? -st / 2 : 0); x < W + st; x += st) { c.globalAlpha = (op / 100) * (0.25 + R() * 0.75); c.beginPath(); c.moveTo(x, y + st * 0.866); c.lineTo(x + st / 2, y); c.lineTo(x + st, y + st * 0.866); c.closePath(); c.fill(); } }
    else if (p === 'hex') { st = m * 0.09; var hr = st / 1.732, rw = 0; for (y = 0; y < H + st; y += st * 0.75 * 1.1547, rw++) for (x = (rw % 2 ? st / 2 : 0); x < W + st; x += st) { c.beginPath(); for (i = 0; i < 6; i++) { var an = Math.PI / 3 * i + Math.PI / 6; if (i === 0) c.moveTo(x + Math.cos(an) * hr, y + Math.sin(an) * hr); else c.lineTo(x + Math.cos(an) * hr, y + Math.sin(an) * hr); } c.closePath(); c.stroke(); } }
    c.restore();
  }
  /* ================================================================ SCÈNES : fonds dessinés (recolorables avec 3 couleurs) */
  function dk(h, t) { return mix(h, '#000000', t); }
  function lt(h, t) { return mix(h, '#ffffff', t); }
  function skyV(c, W, H, stops, y0, y1) {
    var g = c.createLinearGradient(0, y0 || 0, 0, y1 == null ? H : y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); c.fillStyle = g; c.fillRect(0, y0 || 0, W, (y1 == null ? H : y1) - (y0 || 0));
  }
  function glowAt(c, x, y, r, col, a) { var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.38)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
  /* Crête de montagne / colline : bruit fractal, remplie jusqu'en bas. */
  function ridge(c, W, H, base, amp, freq, seed, fill, step) {
    var x, y; step = step || Math.max(3, W / 160); c.beginPath(); c.moveTo(0, H);
    for (x = 0; x <= W + step; x += step) { y = base - (fbm(x / W * freq, seed * 0.37, seed, 5) - 0.42) * amp; c.lineTo(x, y); }
    c.lineTo(W, H); c.closePath(); c.fillStyle = fill; c.fill();
  }
  function mist(c, W, y, h, col, a) { var g = c.createLinearGradient(0, y - h, 0, y + h * 0.4); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.7, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, y - h, W, h * 1.4); }
  function starsDraw(c, W, H, R, n, maxY, col) {
    var i, x, y, r;
    for (i = 0; i < n; i++) {
      x = R() * W; y = R() * H * maxY; r = (0.4 + R() * R() * 1.8) * Math.sqrt(W * H) / 900;
      c.globalAlpha = 0.25 + R() * 0.75; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      if (r > 1.5 * Math.sqrt(W * H) / 900 && R() > 0.5) { c.globalAlpha *= 0.6; c.fillRect(x - r * 3, y - r * 0.15, r * 6, r * 0.3); c.fillRect(x - r * 0.15, y - r * 3, r * 0.3, r * 6); }
    }
    c.globalAlpha = 1;
  }
  var SC = {};
  SC.sunset = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), hz = H * 0.64, sx = W * (0.3 + R() * 0.4), sy = hz - H * 0.07;
    skyV(c, W, H, [[0, p.a], [0.5, p.b], [0.82, mix(p.b, p.d, 0.6)], [1, p.d]], 0, hz + 2);
    glowAt(c, sx, sy, m * 0.8, lt(p.d, 0.35), 0.75); glowAt(c, sx, sy, m * 0.3, lt(p.d, 0.7), 0.9);
    c.fillStyle = lt(p.d, 0.82); c.beginPath(); c.arc(sx, sy, m * 0.105, 0, 6.2832); c.fill();
    [0, 1, 2, 3].forEach(function (i) {
      var k = i / 3, col = mix(mix(p.b, p.a, 0.35), dk(p.a, 0.55), k);
      ridge(c, W, H, hz + H * (0.02 + k * 0.1) - H * 0.02, H * (0.1 + k * 0.05), 2.2 + i * 0.7, 3 + i * 7 + (R() * 9 | 0), col);
      if (i < 3) mist(c, W, hz + H * (0.03 + k * 0.1), H * 0.07, p.d, 0.28 - k * 0.07);
    });
  };
  SC.mountains = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), hz = H * 0.7, i;
    skyV(c, W, H, [[0, p.a], [0.6, p.b], [1, lt(p.d, 0.25)]]);
    glowAt(c, W * (0.65 + R() * 0.2), H * 0.3, m * 0.5, lt(p.d, 0.7), 0.5);
    for (i = 0; i < 5; i++) {
      var k = i / 4, col = mix(lt(p.b, 0.12), dk(p.a, 0.6), Math.pow(k, 0.85));
      ridge(c, W, H, hz - H * 0.16 + k * H * 0.2, H * (0.34 - k * 0.16), 1.4 + i * 0.9, 11 + i * 5 + (R() * 8 | 0), col, Math.max(2, W / 260));
      mist(c, W, hz - H * 0.1 + k * H * 0.2, H * 0.09, lt(p.b, 0.5), 0.3 * (1 - k * 0.5));
    }
  };
  SC.ocean = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), hz = H * 0.52, sx = W * (0.35 + R() * 0.3), i, y, x, g;
    skyV(c, W, H, [[0, p.a], [0.7, p.b], [1, lt(p.d, 0.2)]], 0, hz + 1);
    glowAt(c, sx, hz - H * 0.025, m * 0.6, lt(p.d, 0.5), 0.8);
    c.fillStyle = lt(p.d, 0.85); c.beginPath(); c.arc(sx, hz - H * 0.03, m * 0.07, 0, 6.2832); c.fill();
    skyV(c, W, H, [[0, mix(p.b, p.d, 0.3)], [0.25, p.b], [1, dk(p.a, 0.55)]], hz, H);
    c.lineCap = 'round';
    for (i = 0; i < 90; i++) {
      var t = i / 90, yy = hz + 6 + Math.pow(t, 1.7) * (H - hz), amp = (0.003 + t * 0.012) * m, len = m * (0.04 + t * 0.4), xx = R() * W * 1.1 - W * 0.05;
      c.strokeStyle = rgba(lt(p.d, 0.5), 0.1 + t * 0.2 + R() * 0.1); c.lineWidth = Math.max(1, m * (0.001 + t * 0.003));
      c.beginPath(); for (x = 0; x <= len; x += 6) { var py = yy + Math.sin(x / (m * (0.03 + t * 0.06)) + R() * 0.0) * amp; if (!x) c.moveTo(xx, py); else c.lineTo(xx + x, py); } c.stroke();
    }
    for (y = hz + 4; y < H; y += Math.max(3, m * 0.006) * (1 + (y - hz) / (H - hz) * 4)) {
      var tt = (y - hz) / (H - hz), w = m * (0.05 + tt * 0.22) * (0.5 + R() * 0.8);
      c.fillStyle = rgba(lt(p.d, 0.8), 0.28 * (1 - tt * 0.5) * (0.4 + R() * 0.6)); c.fillRect(sx - w / 2, y, w, Math.max(1.4, m * 0.0022 * (1 + tt * 3)));
    }
  };
  SC.city = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), hz = H * 0.78, L, x, k;
    skyV(c, W, H, [[0, p.a], [0.6, p.b], [1, lt(p.d, 0.15)]]);
    glowAt(c, W * (0.2 + R() * 0.6), hz - H * 0.2, m * 0.55, lt(p.d, 0.5), 0.45);
    for (L = 0; L < 3; L++) {
      var col = mix(p.b, dk(p.a, 0.78), 0.4 + L * 0.3), hmax = H * (0.34 - L * 0.07), bw0 = W * (0.045 + L * 0.018), base = hz + L * H * 0.06;
      x = -bw0 * R();
      while (x < W) {
        var bw = bw0 * (0.7 + R() * 1.1), bh = hmax * (0.28 + R() * 0.72), top = base - bh;
        c.fillStyle = col; c.fillRect(x, top, bw + 1, H - top);
        if (R() > 0.7) { c.fillRect(x + bw * 0.45, top - bh * 0.12, bw * 0.06, bh * 0.12); }
        if (L > 0) {
          var wc = lt(p.d, 0.55), ws = bw0 * 0.1, wx, wy;
          for (wy = top + ws * 1.6; wy < base - ws; wy += ws * 2.1) for (wx = x + ws; wx < x + bw - ws; wx += ws * 1.9) if (R() > 0.55) { c.fillStyle = rgba(wc, 0.25 + R() * 0.7); c.fillRect(wx, wy, ws, ws * 1.2); }
        }
        x += bw + (R() > 0.7 ? bw0 * 0.25 : 0);
      }
      mist(c, W, base - H * 0.02, H * 0.08, p.d, 0.18);
    }
    for (k = 0; k < 40; k++) { c.fillStyle = rgba('#ffffff', 0.2 + R() * 0.6); c.beginPath(); c.arc(R() * W, R() * H * 0.4, m * 0.0012 * (1 + R() * 1.5), 0, 6.2832); c.fill(); }
  };
  SC.night = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), mx = W * (0.62 + R() * 0.2), my = H * (0.22 + R() * 0.1), mr = m * 0.085;
    skyV(c, W, H, [[0, dk(p.a, 0.35)], [0.55, p.a], [1, p.b]]);
    glowAt(c, W * 0.5, H * 0.7, m * 0.9, p.c3 || p.d, 0.18);
    starsDraw(c, W, H, R, 220, 0.7, '#ffffff');
    glowAt(c, mx, my, mr * 7, lt(p.d, 0.7), 0.35);
    c.fillStyle = lt(p.d, 0.9); c.beginPath(); c.arc(mx, my, mr, 0, 6.2832); c.fill();
    c.fillStyle = rgba(p.b, 0.18); [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.16], [-0.1, 0.35, 0.12]].forEach(function (q) { c.beginPath(); c.arc(mx + q[0] * mr, my + q[1] * mr, mr * q[2], 0, 6.2832); c.fill(); });
    ridge(c, W, H, H * 0.82, H * 0.13, 2.2, 5 + (R() * 9 | 0), dk(p.a, 0.5));
    ridge(c, W, H, H * 0.9, H * 0.1, 3.1, 21 + (R() * 9 | 0), dk(p.a, 0.78));
  };
  SC.forest = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), L, x, hz = H * 0.62;
    skyV(c, W, H, [[0, p.a], [0.55, p.b], [1, lt(p.d, 0.3)]]);
    glowAt(c, W * (0.3 + R() * 0.4), H * 0.34, m * 0.5, lt(p.d, 0.7), 0.55);
    for (L = 0; L < 4; L++) {
      var k = L / 3, col = mix(lt(p.b, 0.05), dk(p.a, 0.7), 0.25 + k * 0.7), base = hz + H * (0.02 + k * 0.11), th = H * (0.13 + k * 0.14), tw = th * 0.42;
      c.fillStyle = col; c.fillRect(0, base, W, H - base);
      for (x = -tw; x < W + tw; x += tw * (0.55 + R() * 0.6)) {
        var hh = th * (0.7 + R() * 0.6), j;
        for (j = 0; j < 4; j++) { var ty = base - hh + hh * j / 4.2 - hh * 0.04, ww = tw * (0.35 + j * 0.22) * (hh / th); c.beginPath(); c.moveTo(x, ty - hh * 0.28); c.lineTo(x + ww / 2, ty + hh * 0.27); c.lineTo(x - ww / 2, ty + hh * 0.27); c.closePath(); c.fill(); }
      }
      if (L < 3) mist(c, W, base - th * 0.2, th * 0.7, lt(p.b, 0.55), 0.4 - k * 0.1);
    }
  };
  SC.dunes = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, x, sx = W * (0.25 + R() * 0.5);
    skyV(c, W, H, [[0, p.a], [0.5, mix(p.b, p.d, 0.4)], [1, lt(p.d, 0.35)]]);
    glowAt(c, sx, H * 0.42, m * 0.7, lt(p.d, 0.7), 0.7);
    c.fillStyle = lt(p.d, 0.9); c.beginPath(); c.arc(sx, H * 0.42, m * 0.075, 0, 6.2832); c.fill();
    for (i = 0; i < 5; i++) {
      var k = i / 4, base = H * (0.58 + k * 0.1), amp = H * (0.07 + k * 0.05), ph = R() * 6.28, col = mix(lt(p.b, 0.25), dk(p.a, 0.55), k * 0.85);
      c.beginPath(); c.moveTo(0, H);
      for (x = 0; x <= W; x += Math.max(3, W / 180)) { var y = base - amp * (Math.sin(x / W * (2.1 + i * 0.5) * 3.14 + ph) * 0.6 + Math.sin(x / W * 5.7 + ph * 2) * 0.22) - amp * 0.4; c.lineTo(x, y); }
      c.lineTo(W, H); c.closePath(); var g = c.createLinearGradient(0, base - amp, 0, H); g.addColorStop(0, lt(col, 0.18)); g.addColorStop(0.5, col); g.addColorStop(1, dk(col, 0.3)); c.fillStyle = g; c.fill();
      mist(c, W, base, H * 0.05, lt(p.d, 0.4), 0.2);
    }
  };
  SC.aurora = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, x;
    skyV(c, W, H, [[0, dk(p.a, 0.4)], [0.6, p.a], [1, p.b]]);
    starsDraw(c, W, H, R, 200, 0.8, '#ffffff');
    c.globalCompositeOperation = 'screen';
    for (i = 0; i < 5; i++) {
      var col = [p.d, lt(p.b, 0.25), lt(p.d, 0.3), p.b, lt(p.d, 0.5)][i], y0 = H * (0.2 + i * 0.07), ph = R() * 6.28, amp = H * (0.07 + R() * 0.05), top = [], x2;
      for (x = 0; x <= W; x += Math.max(4, W / 120)) top.push([x, y0 + Math.sin(x / W * 4 + ph) * amp + (fbm(x / W * 3, i, 9 + i, 3) - 0.5) * amp]);
      var g = c.createLinearGradient(0, y0 - amp * 1.6, 0, y0 + H * 0.5);
      g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.12, rgba(col, 0.55)); g.addColorStop(0.5, rgba(col, 0.2)); g.addColorStop(1, rgba(col, 0));
      c.beginPath(); top.forEach(function (q, k) { if (!k) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]); });
      for (x2 = top.length - 1; x2 >= 0; x2--) c.lineTo(top[x2][0], top[x2][1] + H * (0.28 + 0.2 * fbm(top[x2][0] / W * 4, i + 3, 5, 2)));
      c.closePath(); c.fillStyle = g; c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    ridge(c, W, H, H * 0.92, H * 0.1, 2.6, 8 + (R() * 8 | 0), dk(p.a, 0.8));
  };
  SC.liquid = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i;
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var cols = [p.d, lt(p.b, 0.35), mix(p.d, p.a, 0.5), lt(p.d, 0.4), dk(p.b, 0.3), mix(p.b, p.d, 0.5)];
    for (i = 0; i < 6; i++) {
      var cx = R() * W, cy = R() * H, r = m * (0.28 + R() * 0.3), pts = 12, k, a, rr, gx;
      var ring = [];
      for (k = 0; k < pts; k++) { a = k / pts * 6.2832; rr = r * (0.7 + fbm(Math.cos(a) * 1.3 + i, Math.sin(a) * 1.3 + i * 2, 3 + i, 3) * 0.75); ring.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85]); }
      c.beginPath(); c.moveTo((ring[0][0] + ring[pts - 1][0]) / 2, (ring[0][1] + ring[pts - 1][1]) / 2);
      for (k = 0; k < pts; k++) { var n1 = ring[(k + 1) % pts]; c.quadraticCurveTo(ring[k][0], ring[k][1], (ring[k][0] + n1[0]) / 2, (ring[k][1] + n1[1]) / 2); }
      c.closePath(); gx = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r * 1.05);
      gx.addColorStop(0, rgba(lt(cols[i], 0.25), 0.9)); gx.addColorStop(1, rgba(cols[i], 0.55)); c.fillStyle = gx; c.fill();
    }
    glowAt(c, W * 0.25, H * 0.2, m * 0.6, '#ffffff', 0.22);
  };
  SC.papercut = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, x, n = 6;
    skyV(c, W, H, [[0, lt(p.d, 0.55)], [1, lt(p.b, 0.3)]]);
    for (i = 0; i < n; i++) {
      var k = i / (n - 1), base = H * (0.26 + k * 0.62), amp = H * (0.035 + R() * 0.03), ph = R() * 6.28, col = mix(lt(p.d, 0.3), dk(p.a, 0.05), Math.pow(k, 0.8));
      c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = m * 0.03; c.shadowOffsetY = -m * 0.006;
      c.beginPath(); c.moveTo(0, H);
      for (x = 0; x <= W; x += Math.max(3, W / 160)) c.lineTo(x, base + Math.sin(x / W * (3 + i * 0.7) * 3.14 + ph) * amp + Math.sin(x / W * 9 + ph) * amp * 0.18);
      c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill(); c.restore();
    }
  };
  SC.neon = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), hz = H * 0.58, i, sx = W / 2, sr = m * 0.2;
    skyV(c, W, H, [[0, dk(p.a, 0.2)], [0.7, p.b], [1, mix(p.b, p.d, 0.5)]], 0, hz);
    starsDraw(c, W, H * 0.58, R, 90, 0.7, '#ffffff');
    var g = c.createLinearGradient(0, hz - sr * 1.6, 0, hz); g.addColorStop(0, lt(p.d, 0.55)); g.addColorStop(1, p.d);
    c.save(); c.beginPath(); c.arc(sx, hz - sr * 0.75, sr, 0, 6.2832); c.clip();
    c.fillStyle = g; c.fillRect(sx - sr, hz - sr * 2, sr * 2, sr * 2);
    c.fillStyle = mix(p.b, p.a, 0.5); for (i = 0; i < 6; i++) { var yy = hz - sr * 0.75 + i * sr * 0.17 + sr * 0.05; c.fillRect(sx - sr, yy, sr * 2, sr * 0.015 * (i + 1)); }
    c.restore();
    c.fillStyle = dk(p.a, 0.5); c.fillRect(0, hz, W, H - hz);
    c.save(); c.strokeStyle = rgba(lt(p.d, 0.2), 0.85); c.lineWidth = Math.max(1.5, m * 0.0025); c.shadowColor = p.d; c.shadowBlur = m * 0.012;
    c.beginPath(); c.moveTo(0, hz); c.lineTo(W, hz);
    for (i = -14; i <= 14; i++) { c.moveTo(sx + i * W * 0.04, hz); c.lineTo(sx + i * W * 0.4, H); }
    for (i = 1; i < 14; i++) { var t = Math.pow(i / 14, 2.1); c.moveTo(0, hz + t * (H - hz)); c.lineTo(W, hz + t * (H - hz)); }
    c.stroke(); c.restore();
    ridge(c, W, H, hz + 2, H * 0.07, 3, 7 + (R() * 6 | 0), dk(p.a, 0.65), 4);
    c.fillStyle = dk(p.a, 0.5); c.fillRect(0, hz, W, H - hz);
  };
  SC.topo = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, k, a, n = 3, centers = [];
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (i = 0; i < n; i++) centers.push([R() * W, R() * H, i + 2 + (R() * 7 | 0)]);
    c.lineWidth = Math.max(1.2, m * 0.0017); c.lineJoin = 'round';
    centers.forEach(function (ct) {
      for (k = 1; k <= 22; k++) {
        c.strokeStyle = rgba(lt(p.d, 0.2), 0.14 + (k % 5 === 0 ? 0.28 : 0));
        c.beginPath();
        for (a = 0; a <= 64; a++) { var th = a / 64 * 6.2832, rr = k * m * 0.038 * (0.75 + fbm(Math.cos(th) * 1.4 + ct[2], Math.sin(th) * 1.4 + ct[2], ct[2], 3) * 0.7); var x = ct[0] + Math.cos(th) * rr, y = ct[1] + Math.sin(th) * rr; if (!a) c.moveTo(x, y); else c.lineTo(x, y); }
        c.closePath(); c.stroke();
      }
    });
  };
  SC.memphis = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, pal = [p.d, lt(p.b, 0.35), '#ffffff', mix(p.d, p.a, 0.4), lt(p.d, 0.5), dk(p.a, 0.4)];
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (i = 0; i < 46; i++) {
      var x = R() * W, y = R() * H, s = m * (0.02 + R() * 0.06), col = pal[(R() * pal.length) | 0], t = (R() * 7) | 0;
      c.save(); c.translate(x, y); c.rotate(R() * 6.28); c.globalAlpha = 0.9; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = s * 0.28;
      if (t === 0) { c.beginPath(); c.arc(0, 0, s, 0, 6.2832); c.fill(); }
      else if (t === 1) { c.beginPath(); c.arc(0, 0, s, 0, 6.2832); c.stroke(); }
      else if (t === 2) { c.beginPath(); c.moveTo(0, -s); c.lineTo(s, s); c.lineTo(-s, s); c.closePath(); c.fill(); }
      else if (t === 3) { c.beginPath(); var q; c.moveTo(-s * 1.4, 0); for (q = 0; q < 4; q++) c.quadraticCurveTo(-s * 1.4 + (q * 2 + 0.5) * s * 0.35, (q % 2 ? 1 : -1) * s * 0.6, -s * 1.4 + (q + 1) * s * 0.7, 0); c.stroke(); }
      else if (t === 4) { c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); }
      else if (t === 5) { c.beginPath(); c.arc(0, 0, s, 0, Math.PI); c.fill(); }
      else { var r2, c2; for (r2 = 0; r2 < 3; r2++) for (c2 = 0; c2 < 3; c2++) { c.beginPath(); c.arc((c2 - 1) * s * 0.55, (r2 - 1) * s * 0.55, s * 0.09, 0, 6.2832); c.fill(); } }
      c.restore();
    }
  };
  SC.confetti = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, pal = [p.d, '#ffd34d', '#ffffff', lt(p.b, 0.5), mix(p.d, '#ff4d8d', 0.5), lt(p.d, 0.5)];
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    glowAt(c, W / 2, H * 0.4, m * 0.7, lt(p.d, 0.3), 0.3);
    for (i = 0; i < 170; i++) {
      var x = R() * W, y = R() * H, s = m * (0.008 + R() * 0.016);
      c.save(); c.translate(x, y); c.rotate(R() * 6.28); c.fillStyle = pal[(R() * pal.length) | 0]; c.globalAlpha = 0.55 + R() * 0.45;
      if (R() > 0.65) { c.beginPath(); c.arc(0, 0, s * 0.6, 0, 6.2832); c.fill(); } else c.fillRect(-s, -s * 0.38, s * 2, s * 0.76);
      c.restore();
    }
  };
  SC.halftone = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), st = m * 0.042, x, y;
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = rgba(lt(p.d, 0.15), 0.9);
    for (y = 0; y < H + st; y += st * 0.866) for (x = ((Math.round(y / (st * 0.866)) % 2) ? st / 2 : 0); x < W + st; x += st) {
      var t = Math.max(0, Math.min(1, 1 - (x / W * 0.55 + y / H * 0.65))), r = st * 0.5 * Math.pow(t, 1.2);
      if (r > 0.6) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
    }
  };
  SC.sunburst = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), n = 24, i, fx = W / 2, fy = H * 0.55, L = Math.hypot(W, H);
    c.fillStyle = p.a; c.fillRect(0, 0, W, H); c.fillStyle = mix(p.a, p.b, 0.55);
    for (i = 0; i < n; i += 2) { var a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a0) * L, fy + Math.sin(a0) * L); c.lineTo(fx + Math.cos(a1) * L, fy + Math.sin(a1) * L); c.closePath(); c.fill(); }
    glowAt(c, fx, fy, m * 0.8, p.d, 0.85); glowAt(c, fx, fy, m * 0.25, lt(p.d, 0.7), 0.9);
    var v = c.createRadialGradient(W / 2, H / 2, m * 0.3, W / 2, H / 2, L * 0.6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.38)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  };
  SC.glass = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H);
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    glowAt(c, W * 0.2, H * 0.22, m * 0.55, p.d, 0.95); glowAt(c, W * 0.85, H * 0.7, m * 0.6, lt(p.b, 0.35), 0.9); glowAt(c, W * 0.45, H * 0.95, m * 0.4, mix(p.d, '#ff4d8d', 0.4), 0.8);
    [[0.12, 0.14, 0.62, 0.32, 0.07], [0.3, 0.52, 0.62, 0.36, 0.07]].forEach(function (q, i) {
      var x = W * q[0], y = H * q[1], w = W * q[2], h = H * q[3], r = m * q[4];
      c.save(); c.shadowColor = 'rgba(0,0,0,0.25)'; c.shadowBlur = m * 0.05; c.shadowOffsetY = m * 0.02;
      c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
      var gl = c.createLinearGradient(x, y, x + w, y + h); gl.addColorStop(0, 'rgba(255,255,255,0.34)'); gl.addColorStop(1, 'rgba(255,255,255,0.08)'); c.fillStyle = gl; c.fill(); c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = Math.max(1.5, m * 0.002); c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.stroke();
    });
  };
  SC.bokeh = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i;
    skyV(c, W, H, [[0, dk(p.a, 0.2)], [1, p.b]]);
    c.globalCompositeOperation = 'screen';
    for (i = 0; i < 38; i++) {
      var x = R() * W, y = R() * H, r = m * (0.025 + R() * R() * 0.12), col = [p.d, lt(p.d, 0.4), lt(p.b, 0.5), '#ffffff'][(R() * 4) | 0], gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba(col, 0.15 + R() * 0.2)); gr.addColorStop(0.82, rgba(col, 0.28 + R() * 0.2)); gr.addColorStop(0.95, rgba(lt(col, 0.4), 0.6)); gr.addColorStop(1, rgba(col, 0));
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  };
  SC.stripes = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), L = Math.hypot(W, H), w = m * 0.11, i, k = 0;
    c.fillStyle = p.a; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, H / 2); c.rotate(-0.5);
    for (i = -Math.ceil(L / w); i < Math.ceil(L / w); i++) { var q4 = ((i % 4) + 4) % 4; c.fillStyle = [p.a, p.b, mix(p.a, p.b, 0.4), p.d][q4]; c.fillRect(i * w, -L, w * (q4 === 3 ? 0.32 : 1), L * 2); k++; }
    c.restore();
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0.28)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  SC.lowpoly = function (c, W, H, p, R) {
    var cols = 9, rows = Math.max(6, Math.round(cols * H / W)), cw = W / cols, ch = H / rows, pts = [], r, q;
    for (r = 0; r <= rows; r++) { pts[r] = []; for (q = 0; q <= cols; q++) pts[r][q] = [q * cw + (q && q < cols ? (R() - 0.5) * cw * 0.7 : 0), r * ch + (r && r < rows ? (R() - 0.5) * ch * 0.7 : 0)]; }
    function col(x, y, j) { var t = Math.max(0, Math.min(1, (x / W * 0.5 + y / H * 0.5))); var b = mix(mix(p.a, p.d, Math.min(1, t * 2)), p.b, Math.max(0, t * 2 - 1)); return j > 0 ? lt(b, j) : dk(b, -j); }
    for (r = 0; r < rows; r++) for (q = 0; q < cols; q++) {
      var a = pts[r][q], b = pts[r][q + 1], d = pts[r + 1][q], e = pts[r + 1][q + 1];
      [[a, b, d], [b, e, d]].forEach(function (tri) {
        var cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, j = (R() - 0.5) * 0.22;
        c.fillStyle = col(cx, cy, j); c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.beginPath(); c.moveTo(tri[0][0], tri[0][1]); c.lineTo(tri[1][0], tri[1][1]); c.lineTo(tri[2][0], tri[2][1]); c.closePath(); c.fill(); c.stroke();
      });
    }
  };
  SC.stage = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i;
    skyV(c, W, H, [[0, dk(p.a, 0.5)], [1, p.a]]);
    c.globalCompositeOperation = 'screen';
    [[0.18, -0.1, 0.3, 0.95], [0.5, -0.1, 0.5, 1.0], [0.82, -0.1, 0.7, 0.95]].forEach(function (b, k) {
      var col = [p.d, lt(p.b, 0.4), lt(p.d, 0.3)][k], x0 = W * b[0], x1 = W * (b[2] + (R() - 0.5) * 0.1), y1 = H * b[3];
      var g = c.createLinearGradient(x0, 0, x1, y1); g.addColorStop(0, rgba(col, 0.7)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.beginPath(); c.moveTo(x0 - m * 0.015, 0); c.lineTo(x0 + m * 0.015, 0); c.lineTo(x1 + W * 0.14, y1); c.lineTo(x1 - W * 0.14, y1); c.closePath(); c.fill();
      c.fillStyle = g; c.beginPath(); c.ellipse(x1, H * 0.95, W * 0.17, H * 0.03, 0, 0, 6.2832); c.fill();
    });
    c.globalCompositeOperation = 'source-over';
    for (i = 0; i < 60; i++) { c.fillStyle = rgba('#ffffff', 0.12 + R() * 0.5); c.beginPath(); c.arc(R() * W, H * (0.3 + R() * 0.7), m * 0.0013 * (1 + R() * 2), 0, 6.2832); c.fill(); }
    c.fillStyle = dk(p.a, 0.7); c.fillRect(0, H * 0.94, W, H * 0.06);
  };
  SC.silk = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, k;
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.lineWidth = Math.max(1, m * 0.0016);
    for (k = 0; k < 3; k++) {
      var y0 = H * (0.15 + k * 0.3), amp = H * (0.12 + R() * 0.08), ph = R() * 6.28, col = [p.d, lt(p.b, 0.4), lt(p.d, 0.4)][k];
      for (i = 0; i < 90; i++) {
        var t = i / 90, off = t * H * 0.32;
        c.strokeStyle = rgba(col, 0.07 + Math.sin(t * 3.14) * 0.22); c.beginPath();
        var x;
        for (x = -10; x <= W + 10; x += Math.max(6, W / 70)) { var y = y0 + off + Math.sin(x / W * 5.2 + ph + t * 1.6) * amp * (0.6 + t * 0.7) + Math.sin(x / W * 2.2 + ph) * amp * 0.5; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke();
      }
    }
    glowAt(c, W * 0.8, H * 0.15, m * 0.5, '#ffffff', 0.16);
  };
  SC.heaven = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, fx = W * 0.5, fy = -H * 0.05, L = Math.hypot(W, H);
    skyV(c, W, H, [[0, lt(p.d, 0.35)], [0.45, p.b], [1, p.a]]);
    c.globalCompositeOperation = 'screen';
    for (i = 0; i < 9; i++) { var a = 1.15 + (i - 4) * 0.19 + (R() - 0.5) * 0.05, w = 0.05 + R() * 0.05, g = c.createLinearGradient(fx, fy, fx + Math.cos(a) * L, fy + Math.sin(a) * L); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a - w) * L, fy + Math.sin(a - w) * L); c.lineTo(fx + Math.cos(a + w) * L, fy + Math.sin(a + w) * L); c.closePath(); c.fill(); }
    glowAt(c, fx, H * 0.02, m * 0.7, '#ffffff', 0.7);
    c.globalCompositeOperation = 'source-over';
    for (i = 0; i < 14; i++) { var cx = R() * W, cy = H * (0.55 + R() * 0.4), r = m * (0.07 + R() * 0.12), j; for (j = 0; j < 6; j++) { var gx = cx + (j - 2.5) * r * 0.55, gy = cy + (R() - 0.5) * r * 0.3, gr = c.createRadialGradient(gx, gy, 0, gx, gy, r * 0.8); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.arc(gx, gy, r * 0.8, 0, 6.2832); c.fill(); } }
  };
  SC.clouds = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), i, j;
    skyV(c, W, H, [[0, p.b], [1, lt(p.b, 0.55)]]);
    glowAt(c, W * (0.2 + R() * 0.6), H * 0.15, m * 0.4, lt(p.d, 0.7), 0.5);
    for (i = 0; i < 9; i++) {
      var cx = R() * W, cy = H * (0.08 + R() * 0.85), r = m * (0.06 + R() * 0.1);
      for (j = 0; j < 7; j++) {
        var gx = cx + (j - 3) * r * 0.62 + (R() - 0.5) * r * 0.3, gy = cy + (R() - 0.5) * r * 0.35, rr = r * (0.55 + R() * 0.55), gr = c.createRadialGradient(gx, gy - rr * 0.15, 0, gx, gy, rr);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.beginPath(); c.arc(gx, gy, rr, 0, 6.2832); c.fill();
      }
    }
  };
  SC.wax = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), cs = m * 0.22, x, y, row = 0, pal = [p.d, '#ffffff', lt(p.b, 0.3), dk(p.a, 0.2)];
    c.fillStyle = p.a; c.fillRect(0, 0, W, H);
    for (y = 0; y < H + cs; y += cs, row++) for (x = (row % 2 ? -cs / 2 : 0); x < W + cs; x += cs) {
      var cx = x + cs / 2, cy = y + cs / 2, k;
      c.fillStyle = (row % 3 === 0) ? mix(p.a, p.b, 0.55) : p.b; c.beginPath(); c.arc(cx, cy, cs * 0.46, 0, 6.2832); c.fill();
      for (k = 0; k < 4; k++) { c.fillStyle = [pal[1], pal[0], pal[2], pal[3]][k]; c.beginPath(); c.arc(cx, cy, cs * (0.4 - k * 0.09), 0, 6.2832); c.fill(); }
      c.fillStyle = pal[0]; for (k = 0; k < 8; k++) { var a = k / 8 * 6.2832; c.beginPath(); c.ellipse(cx + Math.cos(a) * cs * 0.46, cy + Math.sin(a) * cs * 0.46, cs * 0.045, cs * 0.09, a, 0, 6.2832); c.fill(); }
      c.fillStyle = pal[1]; c.beginPath(); c.arc(cx + cs * 0.5, cy + cs * 0.5, cs * 0.06, 0, 6.2832); c.fill();
    }
  };
  SC.kente = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), bh = m * 0.09, y, i = 0, x, cols = [p.a, p.d, p.b, '#ffffff', dk(p.a, 0.4)];
    c.fillStyle = p.a; c.fillRect(0, 0, W, H);
    for (y = 0; y < H; y += bh, i++) {
      var t = i % 4, bw = bh * (t % 2 ? 1 : 0.5);
      for (x = 0; x < W; x += bw) {
        var k = ((x / bw | 0) + i) % cols.length;
        c.fillStyle = t === 0 ? cols[k] : t === 1 ? ((x / bw | 0) % 2 ? p.d : dk(p.b, 0.2)) : t === 2 ? (((x / bw | 0) + i) % 3 === 0 ? '#ffffff' : p.b) : ((x / bw | 0) % 2 ? p.a : mix(p.a, p.d, 0.5));
        c.fillRect(x, y, bw + 1, bh + 1);
        if (t === 1) { c.fillStyle = rgba('#ffffff', 0.22); c.beginPath(); c.moveTo(x + bw / 2, y + bh * 0.2); c.lineTo(x + bw * 0.8, y + bh / 2); c.lineTo(x + bw / 2, y + bh * 0.8); c.lineTo(x + bw * 0.2, y + bh / 2); c.closePath(); c.fill(); }
      }
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, y + bh - Math.max(2, m * 0.004), W, Math.max(2, m * 0.004));
    }
  };
  /* Les scènes : id, noms (clé de traduction sc_<id>), couleurs par défaut. */
  var SCENES = [
    ['sunset', '#2b1055', '#c33764', '#ffb347'], ['mountains', '#1b2a49', '#4a6fa5', '#f2b880'], ['ocean', '#0b3d91', '#1f7fb5', '#ffd27a'], ['city', '#10172e', '#5a3d7a', '#ff9a62'],
    ['night', '#050b1e', '#1a2b5c', '#e8ecff'], ['forest', '#0b3d2e', '#2c7a5a', '#d7f2c9'], ['dunes', '#7a2e1a', '#e08a3c', '#ffd89a'], ['aurora', '#060d24', '#0f3a57', '#3df2a8'],
    ['clouds', '#5aa7e8', '#8fc6f2', '#fff3c8'], ['heaven', '#2a5db0', '#6fa6e8', '#fff6d6'], ['liquid', '#1b1464', '#6a3de8', '#ff5fa2'], ['papercut', '#14263f', '#1d4f91', '#7fb7e8'],
    ['neon', '#0a0224', '#3a0a6b', '#ff2d95'], ['stage', '#140826', '#2a1052', '#ff3d8b'], ['silk', '#2a0a3d', '#6a1b6e', '#ff9ac7'], ['glass', '#1d2b64', '#6a82fb', '#ff7eb3'],
    ['bokeh', '#0b132b', '#243b6b', '#ffcf6b'], ['lowpoly', '#0f3057', '#1d6fa5', '#7ee0c3'], ['topo', '#0b3d2e', '#1b6e55', '#9be3c4'], ['halftone', '#1d4f91', '#0b1f3d', '#ffd24d'],
    ['sunburst', '#e63946', '#b3202e', '#ffd24d'], ['stripes', '#14263f', '#1d4f91', '#f2c94c'], ['memphis', '#6a3de8', '#ff5fa2', '#ffd24d'], ['confetti', '#2a1052', '#6a1b9a', '#ff5fa2'],
    ['wax', '#0b3d2e', '#e08a3c', '#f2c94c'], ['kente', '#14263f', '#e08a3c', '#2f9e44']
  ];
  var SC_IDS = SCENES.map(function (s) { return s[0]; }), SC_BY = {}; SCENES.forEach(function (s) { SC_BY[s[0]] = s; });
  /* Palettes rapides : recolorent n'importe quelle scène. */
  var PALS = [['ocean', '#06214d', '#1f6fb5', '#8fd3ff'], ['fire', '#3b0a0a', '#c0392b', '#ffb347'], ['forest', '#08301f', '#2c7a5a', '#c9f27a'], ['royal', '#1a0f4d', '#5b3de8', '#f2c94c'],
    ['rose', '#4a0d3b', '#c2417d', '#ffc2d9'], ['gold', '#0b0b0b', '#3a2f0b', '#e6c15a'], ['ice', '#0e2a47', '#5aa7e8', '#e8f7ff'], ['mono', '#0b1220', '#28374f', '#e8edf4']];
  function drawScenery(c, W, H, b) {
    var f = SC[b.sc]; if (!f) return;
    var p = { a: b.c1, b: b.c2, d: b.c3 }, R = rng(1000 + (b.sd | 0) * 7919 + SC_IDS.indexOf(b.sc) * 131);
    c.save(); try { f(c, W, H, p, R); } catch (e) { /* ignore */ } c.restore();
    if (Math.min(W, H) > 220) {
      var gr = cached('grain|' + W + 'x' + H, function () { return grayTex('grain', W, H, 3); });
      c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.1; c.drawImage(gr, 0, 0, W, H); c.restore();
    }
  }

  function coverImg(c, img, W, H, zoom) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (!iw || !ih) return;
    var s = Math.max(W / iw, H / ih) * ((zoom || 100) / 100), w = iw * s, h = ih * s; c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  }
  /* Dessine un fond complet : base, texture, motif, photo, effets de lumière. */
  function drawBg(c, W, H, b) {
    var g, m = Math.max(W, H), seed = 5;
    if (b.tx === 'torn') drawTorn(c, W, H, b, seed);
    else if (b.tx === 'marble') c.drawImage(cached('marble|' + W + 'x' + H + b.c1 + b.c2, function () { return marbleTex(W, H, b.c1, b.c2, seed); }), 0, 0, W, H);
    else if (b.tx === 'bubble') drawBubbles(c, W, H, b.c1, b.ti);
    else if (b.tx === 'gold' || b.tx === 'silver') { metalFill(c, W, H, b.tx); if (b.ti) { var br = cached('brushed|' + W + 'x' + H, function () { return grayTex('brushed', W, H, seed + 2); }); c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = b.ti / 100; c.drawImage(br, 0, 0, W, H); c.restore(); } }
    else {
      if (b.k === 'solid') { c.fillStyle = b.c1; c.fillRect(0, 0, W, H); }
      else if (b.k === 'rad') { g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.05, W / 2, H / 2, m * 0.75); g.addColorStop(0, b.c1); g.addColorStop(1, b.c2); c.fillStyle = g; c.fillRect(0, 0, W, H); }
      else if (b.k === 'mesh') {
        c.fillStyle = b.c1; c.fillRect(0, 0, W, H);
        [[0.18, 0.2, b.c2, 0.9], [0.85, 0.35, b.c3, 0.85], [0.4, 0.95, b.c2, 0.7]].forEach(function (s) { g = c.createRadialGradient(W * s[0], H * s[1], 0, W * s[0], H * s[1], m * s[3]); g.addColorStop(0, rgba(s[2], 0.95)); g.addColorStop(1, rgba(s[2], 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); });
      } else {
        var an = (b.a || 0) * Math.PI / 180, dx = Math.sin(an), dy = -Math.cos(an), hw = Math.abs(dx * W) / 2 + Math.abs(dy * H) / 2;
        g = c.createLinearGradient(W / 2 - dx * hw, H / 2 - dy * hw, W / 2 + dx * hw, H / 2 + dy * hw); g.addColorStop(0, b.c1); g.addColorStop(1, b.c2); c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      if (b.tx !== 'none' && b.ti) {
        var kind = b.tx, tex = cached(kind + '|' + W + 'x' + H, function () { return grayTex(kind, W, H, seed + 1); });
        c.save(); c.globalCompositeOperation = kind === 'crumple' ? 'multiply' : 'overlay'; c.globalAlpha = b.ti / 100; c.drawImage(tex, 0, 0, W, H); c.restore();
      }
    }
    if (b.sc && b.sc !== 'none') drawScenery(c, W, H, b);
    drawPattern(c, W, H, b.p, b.pc, b.po);
    if (b.img) { coverImg(c, b.img, W, H, b.z); if (b.ov) { c.fillStyle = 'rgba(0,0,0,' + (b.ov / 100) + ')'; c.fillRect(0, 0, W, H); } }
    applyFx(c, W, H, b);
  }

  /* ================================================================ ÉLÉMENTS : texte, image, forme (dessin) */
  var DECS = ['none', 'frame', 'double', 'corners', 'bars', 'side', 'circle'];
  function drawDecor(c, W, H, kind, col) {
    if (!kind || kind === 'none' || DECS.indexOf(kind) < 0) return;
    var m = Math.min(W, H), p = m * 0.04, lw = Math.max(2, m * 0.004);
    c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.globalAlpha = 0.9;
    if (kind === 'frame') c.strokeRect(p, p, W - p * 2, H - p * 2);
    else if (kind === 'double') { c.strokeRect(p, p, W - p * 2, H - p * 2); c.globalAlpha = 0.55; c.strokeRect(p * 1.6, p * 1.6, W - p * 3.2, H - p * 3.2); }
    else if (kind === 'corners') { var L = m * 0.09; c.lineWidth = lw * 1.6; [[p, p, 1, 1], [W - p, p, -1, 1], [p, H - p, 1, -1], [W - p, H - p, -1, -1]].forEach(function (k) { c.beginPath(); c.moveTo(k[0] + k[2] * L, k[1]); c.lineTo(k[0], k[1]); c.lineTo(k[0], k[1] + k[3] * L); c.stroke(); }); }
    else if (kind === 'bars') { var bh = m * 0.018; c.fillRect(0, 0, W, bh); c.fillRect(0, H - bh, W, bh); }
    else if (kind === 'side') { c.fillRect(0, 0, m * 0.022, H); c.globalAlpha = 0.4; c.fillRect(m * 0.03, 0, m * 0.006, H); }
    else if (kind === 'circle') { c.globalAlpha = 0.16; c.beginPath(); c.arc(W * 0.9, H * 0.1, m * 0.34, 0, 6.2832); c.fill(); c.globalAlpha = 0.1; c.beginPath(); c.arc(W * 0.1, H * 0.92, m * 0.24, 0, 6.2832); c.fill(); }
    c.restore();
  }
  /* Retour à la ligne entre les mots seulement : un mot n'est jamais coupé en deux. */
  function wrapLines(c, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = '';
      if (!words.length) { out.push(''); return; }
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (!line || c.measureText(test).width <= maxW) line = test; else { out.push(line); line = w; }
      });
      out.push(line);
    });
    return out;
  }
  function rrect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (c.roundRect) { c.beginPath(); c.roundRect(x, y, w, h, r); return; }
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function elFill(c, el, w, h) {
    if (!el.col2) return el.col;
    var an = (el.ga || 0) * Math.PI / 180, dx = Math.sin(an), dy = -Math.cos(an), hw = Math.abs(dx * w) / 2 + Math.abs(dy * h) / 2, g = c.createLinearGradient(-dx * hw, -dy * hw, dx * hw, dy * hw);
    g.addColorStop(0, el.col); g.addColorStop(1, el.col2); return g;
  }
  /* Texte : dessine l'élément centré sur (0,0) (le repère est déjà placé) et renvoie sa taille. */
  function drawText(c, W, H, el, px) {
    var m = Math.min(W, H), size = Math.max(4, el.sz / 100 * m), f = font(el.f), maxW = Math.max(size, el.w * W), lh = el.lh / 100, lines, wmax = 0, blockH, y0;
    var txt = el.up ? String(el.txt).toUpperCase() : String(el.txt), wm = el.wm === 'one' || el.wm === 'fit' ? el.wm : 'auto', pass, limit;
    for (pass = 0; pass < 3; pass++) {
      c.font = fontCss(f, size, el.b, el.i); c.textBaseline = 'alphabetic';
      if ('letterSpacing' in c) c.letterSpacing = (el.ls || 0) * size / 100 + 'px';
      lines = el.vert ? txt.replace(/\s+/g, '').split('') : (wm === 'auto' ? wrapLines(c, txt, maxW) : txt.split('\n'));
      if (!lines.length) lines = [''];
      wmax = 0; lines.forEach(function (l) { wmax = Math.max(wmax, c.measureText(l).width); });
      limit = el.vert ? Infinity : wm === 'fit' ? Math.min(maxW, W * 0.96) : W * 0.96;
      if (wmax > limit * 1.002 && pass < 2) size = Math.max(4, size * limit / wmax * 0.999); else break;
    }
    blockH = (lines.length - 1) * size * lh + size; y0 = -blockH / 2 + size * 0.8;
    var curved = !el.vert && el.curve && Math.abs(el.curve) > 2;
    var hp = el.hl && !curved && !el.vert ? size * (el.hlp == null ? 30 : el.hlp) / 100 : 0;
    if (px) return { w: (curved ? Math.max(wmax, size * 2) : wmax) + hp * 2, h: (curved ? blockH + size : blockH) + hp * 0.7, size: size, n: lines.length };
    c.textAlign = el.al === 'l' ? 'left' : el.al === 'r' ? 'right' : 'center';
    var ax = el.al === 'l' ? -wmax / 2 : el.al === 'r' ? wmax / 2 : 0, fill = elFill(c, el, wmax, blockH);
    /* Bandeau coloré derrière chaque ligne (comme un surligneur arrondi). */
    if (hp) {
      var bh = Math.min(size * lh, size * 1.12 + hp * 0.6), rr = bh / 2 * (el.hlr == null ? 30 : el.hlr) / 100;
      c.save(); c.fillStyle = el.hl;
      lines.forEach(function (l, i) {
        if (!String(l).trim()) return;
        var lw = c.measureText(l).width, lx = el.al === 'l' ? ax : el.al === 'r' ? ax - lw : ax - lw / 2, cy = y0 + i * size * lh - size * 0.3;
        rrect(c, lx - hp, cy - bh / 2, lw + hp * 2, bh, rr); c.fill();
      });
      c.restore();
    }
    if (el.sh) { c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = size * 0.22; c.shadowOffsetY = size * 0.07; }
    function paint(s, x, y) {
      var k, N, d;
      if (el.lsh && el.lsl) {
        d = Math.max(1, size / 60); N = Math.max(2, Math.min(80, Math.round(el.lsl * size / 100 / d)));
        c.save(); c.shadowColor = 'transparent'; c.fillStyle = el.lsh; c.strokeStyle = el.lsh; c.lineJoin = 'round'; c.lineWidth = el.ol ? el.ol * size / 40 : 0;
        for (k = N; k >= 1; k--) { c.fillText(s, x + k * d, y + k * d); if (c.lineWidth) c.strokeText(s, x + k * d, y + k * d); }
        c.restore();
      }
      if (el.gx) { d = size * 0.04; c.save(); c.shadowColor = 'transparent'; c.globalAlpha *= 0.85; c.fillStyle = '#00e5ff'; c.fillText(s, x - d, y); c.fillStyle = '#ff2d55'; c.fillText(s, x + d, y); c.restore(); }
      if (el.gl) {
        c.save(); c.shadowColor = el.gl; c.lineJoin = 'round'; c.lineWidth = (el.ho ? (el.ol || 4) : 0) * size / 40; c.strokeStyle = fill; c.fillStyle = fill;
        [1, 0.5, 0.2].forEach(function (mu) { c.shadowBlur = size * (el.gs || 30) / 100 * mu * 1.6; if (el.ho) c.strokeText(s, x, y); else c.fillText(s, x, y); });
        c.restore();
      }
      if (el.ho) { c.lineJoin = 'round'; c.lineWidth = (el.ol || 4) * size / 40; c.strokeStyle = fill; c.strokeText(s, x, y); return; }
      if (el.ol) { c.lineJoin = 'round'; c.lineWidth = el.ol * size / 40; c.strokeStyle = el.oc; c.strokeText(s, x, y); }
      c.fillStyle = fill; c.fillText(s, x, y);
    }
    if (curved) {
      var span = Math.abs(el.curve) / 100 * Math.PI * 1.15;
      lines.forEach(function (l, li) {
        var L = c.measureText(l).width, R = Math.max(size, L / span), yoff = y0 + li * size * lh, dir = el.curve > 0 ? 1 : -1, acc = 0, i;
        c.textAlign = 'center';
        for (i = 0; i < l.length; i++) {
          var cw = c.measureText(l[i]).width, th = (acc + cw / 2 - L / 2) / R;
          c.save(); c.translate(Math.sin(th) * R, dir * R * (1 - Math.cos(th)) + yoff);
          c.rotate(dir * th); paint(l[i], 0, 0); c.restore(); acc += cw;
        }
      });
    } else lines.forEach(function (l, i) { paint(l, ax, y0 + i * size * lh); });
    return { w: wmax, h: blockH, size: size };
  }
  var IMG_FLT = { none: '', bw: 'grayscale(1)', sepia: 'sepia(0.85)', vivid: 'saturate(1.6) contrast(1.08)', fade: 'contrast(0.85) brightness(1.1) saturate(0.8)', warm: 'sepia(0.25) saturate(1.3) hue-rotate(-10deg)', cool: 'saturate(1.1) hue-rotate(15deg) brightness(1.03)', dark: 'brightness(0.7) contrast(1.1)' };
  var IMG_FLT_IDS = ['none', 'bw', 'sepia', 'vivid', 'fade', 'warm', 'cool', 'dark'];
  var SHAPE_KINDS = ['rect', 'circle', 'ring', 'tri', 'star', 'diamond', 'heart', 'burst', 'arrow'];
  function shapePath(c, kind, w, h, rad) {
    c.beginPath();
    if (kind === 'circle' || kind === 'ring') { c.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.2832); }
    else if (kind === 'tri') { c.moveTo(0, -h / 2); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); }
    else if (kind === 'diamond') { c.moveTo(0, -h / 2); c.lineTo(w / 2, 0); c.lineTo(0, h / 2); c.lineTo(-w / 2, 0); c.closePath(); }
    else if (kind === 'heart') { var hw = w / 2, hh = h / 2; c.moveTo(0, hh * 0.92); c.bezierCurveTo(-hw * 1.3, hh * 0.22, -hw * 0.98, -hh * 0.98, 0, -hh * 0.36); c.bezierCurveTo(hw * 0.98, -hh * 0.98, hw * 1.3, hh * 0.22, 0, hh * 0.92); c.closePath(); }
    else if (kind === 'burst') { var bi, ba, br; for (bi = 0; bi < 56; bi++) { br = bi % 2 ? 0.84 : 1; ba = bi * Math.PI / 28; if (bi === 0) c.moveTo(Math.cos(ba) * br * w / 2, Math.sin(ba) * br * h / 2); else c.lineTo(Math.cos(ba) * br * w / 2, Math.sin(ba) * br * h / 2); } c.closePath(); }
    else if (kind === 'arrow') { c.moveTo(-w / 2, -h * 0.18); c.lineTo(w * 0.06, -h * 0.18); c.lineTo(w * 0.06, -h / 2); c.lineTo(w / 2, 0); c.lineTo(w * 0.06, h / 2); c.lineTo(w * 0.06, h * 0.18); c.lineTo(-w / 2, h * 0.18); c.closePath(); }
    else if (kind === 'star') { var i, R = Math.min(w, h) / 2; for (i = 0; i < 10; i++) { var r = i % 2 ? R * 0.42 : R, a = -Math.PI / 2 + i * Math.PI / 5; if (i === 0) c.moveTo(Math.cos(a) * r * (w / Math.min(w, h)), Math.sin(a) * r * (h / Math.min(w, h))); else c.lineTo(Math.cos(a) * r * (w / Math.min(w, h)), Math.sin(a) * r * (h / Math.min(w, h))); } c.closePath(); }
    else { var rr = Math.min(w, h) / 2 * (rad || 0) / 100; if (rr > 0 && c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, rr); else if (rr > 0) { var x0 = -w / 2, y0 = -h / 2; c.moveTo(x0 + rr, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + h, rr); c.arcTo(x0 + w, y0 + h, x0, y0 + h, rr); c.arcTo(x0, y0 + h, x0, y0, rr); c.arcTo(x0, y0, x0 + w, y0, rr); c.closePath(); } else c.rect(-w / 2, -h / 2, w, h); }
  }
  function imgBox(el, W, img) {
    var iw = (img && (img.naturalWidth || img.width)) || 4, ih = (img && (img.naturalHeight || img.height)) || 3, cr = el.crop || { l: 0, t: 0, r: 0, b: 0 };
    var sw = iw * (1 - (cr.l + cr.r) / 100), sh = ih * (1 - (cr.t + cr.b) / 100), w = el.w * W, h = w * sh / Math.max(1, sw);
    return { w: w, h: h, sx: iw * cr.l / 100, sy: ih * cr.t / 100, sw: sw, sh: sh };
  }
  /* Taille de l'élément dans son propre repère : sert au dessin, à la sélection et à l'alignement. */
  function elSize(c, W, H, el, imgs) {
    if (el.t === 'text') { var r = drawText(c, W, H, el, true); return { w: Math.max(r.w, W * 0.04), h: Math.max(r.h, W * 0.03) }; }
    if (el.t === 'img') { var b = imgBox(el, W, imgs[el.iid]); return { w: b.w, h: b.h }; }
    return { w: el.w * W, h: el.h * H };
  }
  function drawEl(c, W, H, el, imgs) {
    if (el.hide) return;
    c.save();
    c.translate(el.x * W, el.y * H); c.rotate((el.rot || 0) * Math.PI / 180);
    if (el.flip === 'x') c.scale(-1, 1); else if (el.flip === 'y') c.scale(1, -1);
    c.globalAlpha = clamp(el.op == null ? 100 : el.op, 0, 100) / 100;
    if (el.t === 'text') drawText(c, W, H, el, false);
    else if (el.t === 'img') {
      var img = imgs[el.iid]; if (img) {
        var b = imgBox(el, W, img);
        if (el.sh) { c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = b.w * 0.04; c.shadowOffsetY = b.w * 0.012; }
        c.save(); shapePath(c, 'rect', b.w, b.h, el.rad || 0); c.clip();
        var flt = (IMG_FLT[el.fl] || '') + (el.bl > 0 ? ' blur(' + (el.bl * Math.min(W, H) / 1000).toFixed(2) + 'px)' : '');
        if (flt && 'filter' in c) c.filter = flt.trim();
        c.drawImage(img, b.sx, b.sy, b.sw, b.sh, -b.w / 2, -b.h / 2, b.w, b.h); c.restore();
        if (el.bw) { c.lineWidth = el.bw * Math.min(W, H) / 400; c.strokeStyle = el.bc || '#ffffff'; shapePath(c, 'rect', b.w, b.h, el.rad || 0); c.stroke(); }
      }
    } else if (el.t === 'shape') {
      var w = el.w * W, h = el.h * H, g;
      if (el.sh) { c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = Math.min(w, h) * 0.12; c.shadowOffsetY = Math.min(w, h) * 0.04; }
      shapePath(c, el.kind, w, h, el.rad);
      if (el.kind === 'ring') { c.lineWidth = Math.max(2, (el.bw || 6) * Math.min(W, H) / 400); c.strokeStyle = el.col; c.stroke(); }
      else {
        if (el.col2) { var an = (el.ga || 0) * Math.PI / 180, dx = Math.sin(an), dy = -Math.cos(an), hw = Math.abs(dx * w) / 2 + Math.abs(dy * h) / 2; g = c.createLinearGradient(-dx * hw, -dy * hw, dx * hw, dy * hw); g.addColorStop(0, el.col); g.addColorStop(1, el.col2); c.fillStyle = g; } else c.fillStyle = el.col;
        c.fill();
        if (el.bw) { c.shadowColor = 'transparent'; c.lineWidth = el.bw * Math.min(W, H) / 400; c.strokeStyle = el.bc || '#ffffff'; c.stroke(); }
      }
    }
    c.restore();
  }
  /* Dessine tout le design (fond + décor + éléments). Aucune poignée ici : c'est aussi ce qui est exporté. */
  function drawScene(c, W, H, S, imgs, bgCache) {
    if (bgCache) { c.drawImage(bgCache, 0, 0, W, H); } else drawBg(c, W, H, S.bg);
    if (S.dc && S.dc !== 'none') drawDecor(c, W, H, S.dc, S.dcc || '#ffffff');
    S.els.forEach(function (el) { drawEl(c, W, H, el, imgs); });
  }

  /* ================================================================ FORMATS, MODÈLES, ENREGISTREMENT */
  var FORMATS = [
    ['ig_post', 'Instagram', 'fm_post', 1080, 1350, 96], ['ig_sq', 'Instagram', 'fm_square', 1080, 1080, 96], ['ig_story', 'Instagram', 'fm_story', 1080, 1920, 96], ['ig_reel', 'Instagram', 'fm_reel', 1080, 1920, 96],
    ['fb_post', 'Facebook', 'fm_post', 1200, 630, 96], ['fb_cover', 'Facebook', 'fm_cover', 1640, 624, 96], ['fb_story', 'Facebook', 'fm_story', 1080, 1920, 96],
    ['twt_post', 'X', 'fm_post', 1600, 900, 96], ['fb_event', 'Facebook', 'fm_fbevent', 1920, 1005, 96], ['web_banner', 'Web', 'fm_web', 1920, 600, 96],
    ['tt_post', 'TikTok', 'fm_post', 1080, 1920, 96], ['tt_cover', 'TikTok', 'fm_cover', 1080, 1920, 96],
    ['yt_thumb', 'YouTube', 'fm_thumb', 1280, 720, 96], ['yt_banner', 'YouTube', 'fm_banner', 2560, 1440, 96],
    ['pin', 'Pinterest', 'fm_pin', 1000, 1500, 96], ['li_post', 'LinkedIn', 'fm_post', 1200, 627, 96], ['wa_status', 'WhatsApp', 'fm_status', 1080, 1920, 96],
    ['a4', '', 'fm_poster', 1240, 1754, 150], ['a3', '', 'fm_poster_a3', 1748, 2480, 150], ['a5', '', 'fm_flyer', 874, 1240, 150], ['card', '', 'fm_card', 1050, 600, 300], ['postcard', '', 'fm_postcard', 1772, 1181, 300], ['rollup', '', 'fm_rollup', 1000, 2400, 150],
    ['invite', '', 'fm_invite', 1500, 2100, 300], ['event', '', 'fm_event', 1240, 1754, 150], ['custom', '', 'fm_custom', 0, 0, 96]
  ];
  var FM = {}; FORMATS.forEach(function (f) { FM[f[0]] = f; });
  var MAXPX = 14000000;
  function dims(S) { var f = FM[S.fm] || FM.ig_post, w = f[3], h = f[4]; if (S.fm === 'custom') { w = clamp(S.cw, 200, 4000); h = clamp(S.ch, 200, 4000); while (w * h > MAXPX) { w *= 0.9; h *= 0.9; } } return [Math.round(w), Math.round(h)]; }
  function fmLabel(f) { return (f[1] ? f[1] + ' · ' : '') + tr(f[2]) + (f[3] ? ' (' + f[3] + '×' + f[4] + ')' : ''); }

  function newText(o) {
    var e = { t: 'text', id: uid(), txt: '', f: 'lora', b: true, i: false, sz: 8, col: '#ffffff', col2: '', ga: 90, al: 'c', ls: 0, lh: 125, op: 100, rot: 0, sh: false, ol: 0, oc: '#000000', x: 0.5, y: 0.5, w: 0.84, curve: 0, vert: false, flip: '', up: false, lock: false, hide: false, hl: '', hlr: 30, hlp: 30, gl: '', gs: 30, lsh: '', lsl: 40, ho: false, gx: false };
    Object.keys(o || {}).forEach(function (k) { e[k] = o[k]; }); return e;
  }
  function newShape(o) {
    var e = { t: 'shape', id: uid(), kind: 'rect', x: 0.5, y: 0.5, w: 0.4, h: 0.2, rot: 0, op: 100, col: '#f2c94c', col2: '', ga: 90, rad: 0, bw: 0, bc: '#ffffff', sh: false, lock: false, hide: false };
    Object.keys(o || {}).forEach(function (k) { e[k] = o[k]; }); return e;
  }
  function newImg(iid, o) {
    var e = { t: 'img', id: uid(), iid: iid, x: 0.5, y: 0.5, w: 0.6, rot: 0, op: 100, fl: 'none', bl: 0, crop: { l: 0, t: 0, r: 0, b: 0 }, rad: 0, bw: 0, bc: '#ffffff', sh: false, flip: '', lock: false, hide: false };
    Object.keys(o || {}).forEach(function (k) { e[k] = o[k]; }); return e;
  }
  var TXT_PRESETS = {
    title: { f: 'mon', b: true, sz: 11, key: 'ph_title' }, subtitle: { f: 'lora', b: false, sz: 5.5, key: 'ph_sub' }, text: { f: 'lora', b: false, sz: 3.8, key: 'ph_text' },
    slogan: { f: 'cho', b: false, sz: 8, key: 'ph_slogan' }, quote: { f: 'cri_i', b: false, sz: 6.5, key: 'ph_quote' }, contact: { f: 'pop', b: true, sz: 3.6, key: 'ph_contact' },
    price: { f: 'ant', b: false, sz: 16, key: 'ph_price' }, date: { f: 'mon', b: true, sz: 5.2, key: 'ph_date' }, cta: { f: 'mon', b: true, sz: 4.6, key: 'ph_cta' }, deco: { f: 'cho', b: false, sz: 12, key: 'ph_deco' }
  };
  var TXT_FX_RESET = { ol: 0, sh: false, gl: '', lsh: '', ho: false, gx: false, hl: '' };
  var TXT_FX = {
    none: {},
    outline: { ol: 5, oc: '#000000' },
    sticker: { col: '#14263f', col2: '', ol: 11, oc: '#ffffff', sh: true },
    neon: { col: '#ffffff', col2: '', gl: '#ff2d95', gs: 45 },
    long: { lsh: '#0b132b', lsl: 60 },
    d3: { lsh: '#0b132b', lsl: 14, ol: 2, oc: '#0b132b' },
    hl: { hl: '#ffd400', col: '#111111', col2: '', hlr: 30, hlp: 30, lh: 135, al: 'l' },
    hlsoft: { hl: '#ffffff', col: '#14263f', col2: '', hlr: 100, hlp: 45, lh: 155 },
    hollow: { ho: true, ol: 4 },
    glitch: { gx: true },
    retro: { col: '#f6f1e7', col2: '', lsh: '#e63946', lsl: 14, ol: 3, oc: '#14263f' },
    gold: { col: '#fff1a8', col2: '#d4af37', ga: 180, ol: 2, oc: '#7a5c12', sh: true }
  };
  function applyTxtFx(el, id) { Object.keys(TXT_FX_RESET).forEach(function (k) { el[k] = TXT_FX_RESET[k]; }); var d = TXT_FX[id] || {}; Object.keys(d).forEach(function (k) { el[k] = d[k]; }); }
  var TPLS = ['hi', 'hl_story', 'hl_pill', 'quote', 'motiv', 'verse', 'thanks', 'news', 'promo', 'sale', 'bfriday', 'product', 'salon', 'fitness', 'tech', 'opening', 'flyer_biz', 'menu', 'rental', 'job', 'min', 'event', 'concert', 'church', 'birthday', 'conference', 'wedding', 'invite', 'course', 'webinar', 'school', 'card', 'card_dark', 'card_gold', 'blank'];
  var TPL_CATS = ['all', 'social', 'biz', 'event', 'edu', 'card'];
  var TPL_META = { hi: 'social', hl_story: 'social', hl_pill: 'social', quote: 'social', motiv: 'social', verse: 'social', thanks: 'social', news: 'social', promo: 'biz', sale: 'social', bfriday: 'social', product: 'social', salon: 'social', fitness: 'social', tech: 'social', opening: 'biz', flyer_biz: 'biz', menu: 'biz', rental: 'biz', job: 'biz', min: 'biz', event: 'event', concert: 'event', church: 'event', birthday: 'event', conference: 'event', wedding: 'event', invite: 'event', course: 'edu', webinar: 'edu', school: 'edu', card: 'card', card_dark: 'card', card_gold: 'card' };
  /* Fond « scène » pour un modèle : couleurs par défaut de la scène, ou d'une palette. */
  function scBg(id, sd, pal, cols) {
    var c = SC_BY[id] || SC_BY.sunset;
    if (pal) { var q = PALS.filter(function (p) { return p[0] === pal; })[0]; if (q) c = q; }
    if (cols) c = [id, cols[0], cols[1], cols[2]];
    return { k: 'lin', c1: c[1], c2: c[2], c3: c[3], a: 0, sc: id, sd: sd | 0 };
  }
  var INK = '#ffffff', GOLD = '#f2c94c', NAVY = '#14263f';
  /* Chaque modèle règle le format (si besoin), le fond, le décor et les éléments. */
  function buildTpl(id) {
    var T = function (key, o) { return newText(Object.assign({ txt: tr(key) }, o)); };
    var r = { fm: null, bgi: 0, bg: null, dc: 'none', dcc: '', els: [] };
    if (id === 'hi') { r.bgi = 0; r.els = [T('ph_hi', { f: 'ant', b: false, sz: 15, y: 0.45, col: INK, up: true }), T('ph_sub', { f: 'lora', b: false, sz: 5, y: 0.7, col: GOLD })]; }
    else if (id === 'quote') { r.bgi = 6; r.dc = 'double'; r.dcc = '#8d6e63'; r.els = [T('ph_quote', { f: 'cri_i', b: false, sz: 7.5, y: 0.44, col: '#28374f', w: 0.74 }), T('ph_author', { f: 'mon', sz: 3.4, y: 0.72, col: '#8d6e63', up: true, ls: 12 })]; }
    else if (id === 'promo') { r.bgi = 19; r.els = [newShape({ kind: 'circle', x: 0.78, y: 0.2, w: 0.3 * (1), h: 0.3 * (1), col: GOLD }), T('ph_price', { f: 'ant', b: false, sz: 11, x: 0.78, y: 0.2, w: 0.28, col: NAVY }), T('ph_promo_t', { f: 'mon', sz: 9, y: 0.5, col: INK, al: 'l', x: 0.5, w: 0.84 }), T('ph_promo_s', { f: 'lora', b: false, sz: 4.2, y: 0.68, col: '#d6e4f5' }), T('ph_contact', { f: 'pop', sz: 3.6, y: 0.9, col: GOLD })]; }
    else if (id === 'event') { r.bgi = 12; r.dc = 'corners'; r.dcc = GOLD; r.els = [T('ph_event_t', { f: 'mon', sz: 8.5, y: 0.34, col: INK }), T('ph_when', { f: 'ant', b: false, sz: 10, y: 0.54, col: GOLD }), T('ph_where', { f: 'lora', b: false, sz: 4.6, y: 0.7, col: '#d6e4f5' }), T('ph_contact', { f: 'pop', sz: 3.4, y: 0.88, col: INK })]; }
    else if (id === 'sale') { r.bgi = 3; r.els = [T('ph_sale', { f: 'ant', b: false, sz: 34, y: 0.38, col: GOLD, w: 0.9 }), T('ph_promo_t', { f: 'mon', sz: 8, y: 0.62, col: INK, up: true }), T('ph_promo_s', { f: 'lora', b: false, sz: 4.2, y: 0.78, col: '#ffe0e0' }), T('ph_contact', { f: 'pop', sz: 3.4, y: 0.92, col: INK })]; }
    else if (id === 'min') { r.bgi = 18; r.dc = 'side'; r.dcc = '#1d4f91'; r.els = [T('ph_title', { f: 'pla', sz: 9.5, al: 'l', y: 0.42, x: 0.54, w: 0.76, col: '#111111' }), T('ph_sub', { f: 'lora', b: false, sz: 4.4, al: 'l', y: 0.64, x: 0.54, w: 0.76, col: '#4a5b73' }), T('ph_contact', { f: 'pop', sz: 3.2, al: 'l', y: 0.9, x: 0.54, w: 0.76, col: '#1d4f91' })]; }
    else if (id === 'card') { r.fm = 'card'; r.bgi = 18; r.dc = 'side'; r.dcc = '#1d4f91'; r.els = [T('ph_name', { f: 'pla', sz: 11, al: 'l', x: 0.55, y: 0.3, w: 0.8, col: '#111111' }), T('ph_role', { f: 'mon', sz: 5, al: 'l', x: 0.55, y: 0.46, w: 0.8, col: '#1d4f91', up: true, ls: 8 }), T('ph_phone', { f: 'pop', sz: 5.2, al: 'l', x: 0.55, y: 0.7, w: 0.8, col: '#28374f', b: false }), T('ph_mail', { f: 'pop', sz: 5.2, al: 'l', x: 0.55, y: 0.82, w: 0.8, col: '#28374f', b: false })]; }
    else if (id === 'invite') { r.fm = 'invite'; r.bgi = 24; r.dc = 'double'; r.dcc = '#8d6e63'; r.els = [T('ph_inv_a', { f: 'mon', sz: 3.2, y: 0.24, col: '#8d6e63', up: true, ls: 20 }), T('ph_inv_t', { f: 'cho', b: false, sz: 11, y: 0.42, col: '#28374f', w: 0.8 }), T('ph_when', { f: 'lora', b: true, sz: 5, y: 0.62, col: '#28374f' }), T('ph_where', { f: 'lora', b: false, sz: 4, y: 0.72, col: '#4a5b73' })]; }
    else if (id === 'hl_story') {
      r.fm = 'wa_status'; r.bg = { k: 'solid', c1: '#0a0a0a' };
      r.els = [newText({ txt: tr('ph_hl1') + '\n' + tr('ph_hl2') + '\n' + tr('ph_hl3'), f: 'mon', b: true, sz: 8.4, col: '#111111', hl: '#ffd400', hlr: 30, hlp: 30, lh: 140, al: 'l', x: 0.5, y: 0.4, w: 0.84, wm: 'one' }),
        newText({ txt: 'Coeurnoh Universe', f: 'mon', b: true, sz: 3.3, col: '#111111', hl: '#ffffff', hlr: 100, hlp: 55, x: 0.72, y: 0.92, w: 0.5, wm: 'one' })];
    }
    else if (id === 'hl_pill') {
      r.fm = 'ig_post'; r.bg = { k: 'lin', c1: '#1d4f91', c2: '#0b1f3a', a: 160 };
      r.els = [newText({ txt: tr('ph_title') + '\n' + tr('ph_sub'), f: 'mon', b: true, sz: 7.6, col: '#14263f', hl: '#ffffff', hlr: 100, hlp: 45, lh: 160, al: 'c', x: 0.5, y: 0.42, w: 0.86, wm: 'one' }),
        T('ph_cta', { f: 'pop', sz: 3.8, y: 0.78, col: '#14263f', hl: '#ffd400', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'motiv') {
      r.fm = 'ig_sq'; r.bg = scBg('sunset', 2);
      r.els = [T('ph_word_day', { f: 'beb', b: false, sz: 14, y: 0.42, col: '#ffffff', w: 0.88, up: true, ls: 4, sh: true }), T('ph_quote', { f: 'cri_i', b: false, sz: 5.4, y: 0.68, col: '#ffe9c2', w: 0.7 }), T('ph_author', { f: 'mon', sz: 3, y: 0.86, col: '#ffffff', up: true, ls: 14 })];
    }
    else if (id === 'verse') {
      r.fm = 'ig_post'; r.bg = scBg('clouds', 1);
      r.els = [T('ph_verse', { f: 'cri_i', b: false, sz: 6.8, y: 0.45, col: '#14263f', w: 0.76, lh: 140 }), T('ph_verse_ref', { f: 'cin', b: false, sz: 3.6, y: 0.72, col: '#1d4f91', up: true, ls: 14 })];
      r.dc = 'double'; r.dcc = '#1d4f91';
    }
    else if (id === 'thanks') {
      r.fm = 'ig_sq'; r.bg = scBg('bokeh', 3);
      r.els = [T('ph_thanks', { f: 'gv', b: false, sz: 22, y: 0.4, col: '#ffffff', w: 0.9, sh: true }), T('ph_thanks_s', { f: 'lora', b: false, sz: 4.4, y: 0.68, col: '#ffffff', w: 0.7 }), T('ph_name', { f: 'mon', sz: 3.2, y: 0.88, col: '#ffe9c2', up: true, ls: 12 })];
    }
    else if (id === 'news') {
      r.fm = 'li_post'; r.bg = { k: 'solid', c1: '#0b1f3a', p: 'grid', pc: '#ffffff', po: 5 };
      r.els = [newShape({ kind: 'rect', x: 0.07, y: 0.5, w: 0.012, h: 0.62, col: '#f2c94c' }), T('ph_notice', { f: 'mon', sz: 4.6, al: 'l', x: 0.54, y: 0.2, w: 0.8, col: '#f2c94c', up: true, ls: 18, wm: 'one' }), T('ph_title', { f: 'pla', b: true, sz: 11.5, al: 'l', x: 0.54, y: 0.44, w: 0.8, col: '#ffffff', lh: 120 }), T('ph_sub', { f: 'lora', b: false, sz: 5.6, al: 'l', x: 0.54, y: 0.69, w: 0.8, col: '#cfd9e8' }), T('ph_contact', { f: 'pop', sz: 4, al: 'l', x: 0.54, y: 0.88, w: 0.8, col: '#ffffff' })];
    }
    else if (id === 'flyer_biz') {
      r.fm = 'a5'; r.bg = scBg('lowpoly', 1, 'ocean');
      r.els = [newShape({ kind: 'rect', x: 0.5, y: 0.5, w: 1.05, h: 1.05, col: '#06214d', op: 58 }), T('ph_slogan', { f: 'mon', sz: 3.4, y: 0.1, col: '#ffd89a', up: true, ls: 16, wm: 'one' }), T('ph_title', { f: 'dms', b: false, sz: 11.5, y: 0.25, col: '#ffffff', w: 0.84, lh: 112 }),
        newShape({ kind: 'rect', x: 0.5, y: 0.45, w: 0.14, h: 0.006, col: '#f2c94c' }), T('ph_svc_h', { f: 'mon', sz: 4, y: 0.52, col: '#f2c94c', up: true, ls: 10, wm: 'one' }),
        T('ph_svc1', { f: 'lora', b: false, sz: 4.6, y: 0.61, col: '#ffffff', w: 0.8 }), T('ph_svc2', { f: 'lora', b: false, sz: 4.6, y: 0.69, col: '#ffffff', w: 0.8 }), T('ph_svc3', { f: 'lora', b: false, sz: 4.6, y: 0.77, col: '#ffffff', w: 0.8 }),
        T('ph_contact', { f: 'pop', sz: 3.6, y: 0.92, col: '#14263f', hl: '#f2c94c', hlr: 100, hlp: 50, wm: 'one' })];
    }
    else if (id === 'menu') {
      r.fm = 'a4'; r.bg = { k: 'solid', c1: '#f3ead8' }; r.dc = 'double'; r.dcc = '#8d6e63';
      r.els = [T('ph_menu', { f: 'cor', b: true, sz: 11, y: 0.17, col: '#3e2723', up: true, ls: 6, w: 0.8 }), newShape({ kind: 'rect', x: 0.5, y: 0.26, w: 0.2, h: 0.003, col: '#8d6e63' }),
        T('ph_dish1', { f: 'lora', b: false, sz: 4.6, y: 0.38, col: '#3e2723', w: 0.74 }), T('ph_dish2', { f: 'lora', b: false, sz: 4.6, y: 0.5, col: '#3e2723', w: 0.74 }), T('ph_dish3', { f: 'lora', b: false, sz: 4.6, y: 0.62, col: '#3e2723', w: 0.74 }), T('ph_dish4', { f: 'lora', b: false, sz: 4.6, y: 0.74, col: '#3e2723', w: 0.74 }),
        T('ph_contact', { f: 'mon', sz: 3, y: 0.9, col: '#8d6e63', w: 0.74 })];
    }
    else if (id === 'opening') {
      r.fm = 'ig_post'; r.bg = scBg('sunburst', 1, 'gold');
      r.els = [T('ph_open_a', { f: 'abf', b: false, sz: 12, y: 0.32, col: '#fff1a8', col2: '#f2c94c', ga: 180, w: 0.88, lh: 105, sh: true }), T('ph_date', { f: 'mon', sz: 5, y: 0.56, col: '#14263f', hl: '#ffffff', hlr: 100, hlp: 55, wm: 'one' }), T('ph_where', { f: 'lora', b: true, sz: 4.4, y: 0.72, col: '#ffffff', w: 0.8 }), T('ph_contact', { f: 'pop', sz: 3.2, y: 0.9, col: '#ffe9c2', w: 0.84 })];
    }
    else if (id === 'bfriday') {
      r.fm = 'ig_post'; r.bg = { k: 'solid', c1: '#0b0b0b' };
      r.els = [newShape({ kind: 'circle', x: 0.5, y: 0.5, w: 0.8, h: 0.64, col: '#d4af37', op: 18 }), T('ph_promo_t', { f: 'beb', b: false, sz: 11, y: 0.2, col: '#ffffff', up: true, ls: 6, w: 0.9, wm: 'fit' }), T('ph_sale', { f: 'ant', b: false, sz: 30, y: 0.5, col: '#f2c94c', w: 0.9, sh: true, wm: 'fit' }), T('ph_promo_s', { f: 'mon', sz: 3.6, y: 0.76, col: '#ffffff', up: true, ls: 8, w: 0.9, wm: 'fit' }), T('ph_cta', { f: 'pop', sz: 3.8, y: 0.9, col: '#111111', hl: '#f2c94c', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'product') {
      r.fm = 'ig_sq'; r.bg = { k: 'solid', c1: '#f4f4f2' };
      r.els = [newShape({ kind: 'circle', x: 0.5, y: 0.45, w: 0.62, h: 0.62, col: '#1d4f91' }), newShape({ kind: 'circle', x: 0.8, y: 0.2, w: 0.2, h: 0.2, col: '#f2c94c' }), T('ph_new', { f: 'mon', sz: 3.2, x: 0.8, y: 0.2, w: 0.17, col: '#14263f', up: true, ls: 2, wm: 'fit' }),
        T('ph_title', { f: 'dms', b: false, sz: 8.4, y: 0.8, col: '#14263f', w: 0.84 }), T('ph_price', { f: 'ant', b: false, sz: 7.2, y: 0.92, col: '#1d4f91' })];
    }
    else if (id === 'rental') {
      r.fm = 'ig_post'; r.bg = scBg('city', 1);
      r.els = [T('ph_rent', { f: 'beb', b: false, sz: 20, y: 0.3, col: '#ffffff', up: true, w: 0.9, sh: true, ls: 3, wm: 'fit' }), T('ph_where', { f: 'lora', b: true, sz: 4.8, y: 0.52, col: '#ffe9c2', w: 0.8 }), T('ph_price', { f: 'ant', b: false, sz: 13, y: 0.7, col: '#f2c94c', w: 0.8 }), T('ph_contact', { f: 'pop', sz: 3.6, y: 0.9, col: '#14263f', hl: '#ffffff', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'job') {
      r.fm = 'ig_post'; r.bg = { k: 'solid', c1: '#1d4f91', p: 'rings', pc: '#ffffff', po: 10 };
      r.els = [T('ph_hire', { f: 'osw', b: true, sz: 13, y: 0.3, col: '#ffffff', up: true, w: 0.88 }), newShape({ kind: 'rect', x: 0.5, y: 0.47, w: 0.16, h: 0.006, col: '#f2c94c' }), T('ph_role', { f: 'mon', b: true, sz: 6, y: 0.58, col: '#f2c94c', up: true, ls: 6, w: 0.84 }), T('ph_sub', { f: 'lora', b: false, sz: 4.2, y: 0.72, col: '#e8f0fb', w: 0.76 }), T('ph_contact', { f: 'pop', sz: 3.3, y: 0.9, col: '#14263f', hl: '#ffffff', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'salon') {
      r.fm = 'ig_post'; r.bg = scBg('silk', 2, 'rose');
      r.els = [T('ph_beauty', { f: 'gv', b: false, sz: 13, y: 0.4, col: '#ffffff', w: 0.9, sh: true }), T('ph_sub', { f: 'cor', b: true, sz: 5.4, y: 0.62, col: '#fff4f6', w: 0.8 }), T('ph_contact', { f: 'mon', sz: 3, y: 0.88, col: '#ffffff', up: true, ls: 8, w: 0.9 })];
    }
    else if (id === 'fitness') {
      r.fm = 'ig_post'; r.bg = { k: 'solid', c1: '#0b0b0b' };
      r.els = [newShape({ kind: 'rect', x: 0.5, y: 0.56, w: 1.4, h: 0.15, col: '#e63946', rot: -10 }), T('ph_fit', { f: 'osw', b: true, sz: 10.5, y: 0.24, col: '#ffffff', up: true, w: 0.9, lh: 105 }), T('ph_promo_t', { f: 'beb', b: false, sz: 8, y: 0.56, col: '#ffffff', up: true, rot: -10, ls: 4, w: 0.8, wm: 'fit' }), T('ph_cta', { f: 'pop', sz: 4, y: 0.8, col: '#111111', hl: '#ffd400', hlr: 100, hlp: 55, wm: 'one' }), T('ph_contact', { f: 'mon', sz: 3, y: 0.92, col: '#ffffff', w: 0.9 })];
    }
    else if (id === 'tech') {
      r.fm = 'ig_post'; r.bg = scBg('lowpoly', 4, 'ice');
      r.els = [newShape({ kind: 'rect', x: 0.5, y: 0.5, w: 1.05, h: 1.05, col: '#06214d', op: 48 }), T('ph_digital', { f: 'mon', b: true, sz: 9, y: 0.4, col: '#ffffff', w: 0.84, lh: 112, gl: '#3a86ff', gs: 28 }), T('ph_sub', { f: 'lora', b: false, sz: 4.4, y: 0.62, col: '#cfe8ff', w: 0.76 }), T('ph_cta', { f: 'pop', sz: 3.8, y: 0.82, col: '#06214d', hl: '#8fd3ff', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'concert') {
      r.fm = 'a4'; r.bg = scBg('stage', 1);
      r.els = [T('ph_concert', { f: 'mon', sz: 4.4, y: 0.12, col: '#ffd89a', up: true, ls: 18, wm: 'one' }), T('ph_artist', { f: 'beb', b: false, sz: 22, y: 0.34, col: '#ffffff', up: true, w: 0.9, lh: 95, sh: true }), T('ph_date', { f: 'ant', b: false, sz: 8, y: 0.62, col: '#f2c94c', w: 0.84 }), T('ph_where', { f: 'lora', b: true, sz: 4.6, y: 0.74, col: '#ffffff', w: 0.8 }), T('ph_contact', { f: 'pop', sz: 3.4, y: 0.92, col: '#ffffff', w: 0.84 })];
    }
    else if (id === 'church') {
      r.fm = 'a4'; r.bg = scBg('heaven', 1);
      r.els = [T('ph_service', { f: 'cin', b: true, sz: 8.2, y: 0.3, col: '#14263f', w: 0.82, lh: 118 }), newShape({ kind: 'rect', x: 0.5, y: 0.46, w: 0.14, h: 0.004, col: '#1d4f91' }), T('ph_verse', { f: 'cri_i', b: false, sz: 5, y: 0.58, col: '#28374f', w: 0.7 }), T('ph_when', { f: 'mon', sz: 4.4, y: 0.76, col: '#1d4f91', w: 0.84 }), T('ph_where', { f: 'lora', b: false, sz: 4, y: 0.84, col: '#28374f', w: 0.8 })];
    }
    else if (id === 'birthday') {
      r.fm = 'ig_post'; r.bg = scBg('confetti', 2);
      r.els = [T('ph_bday', { f: 'lob', b: false, sz: 11, y: 0.4, col: '#ffffff', w: 0.84, lh: 112, ol: 4, oc: '#14263f', sh: true }), T('ph_name', { f: 'mon', b: true, sz: 6, y: 0.64, col: '#14263f', hl: '#ffffff', hlr: 100, hlp: 55, wm: 'one' }), T('ph_when', { f: 'pop', sz: 3.6, y: 0.82, col: '#ffffff', w: 0.84 })];
    }
    else if (id === 'wedding') {
      r.fm = 'invite'; r.bg = scBg('silk', 5, null, ['#f6efdf', '#e9d7ae', '#c9a15a']); r.dc = 'double'; r.dcc = '#8d6e63';
      r.els = [T('ph_inv_a', { f: 'cin', sz: 3.2, y: 0.2, col: '#5b4636', up: true, ls: 18, wm: 'one' }), T('ph_name', { f: 'gv', b: false, sz: 17, y: 0.38, col: '#3e2723', w: 0.84 }), T('ph_when', { f: 'cor', b: true, sz: 6, y: 0.58, col: '#3e2723', w: 0.8 }), T('ph_where', { f: 'lora', b: false, sz: 4, y: 0.68, col: '#5b4636', w: 0.8 }), T('ph_contact', { f: 'mon', sz: 2.6, y: 0.9, col: '#5b4636', w: 0.8 })];
    }
    else if (id === 'conference') {
      r.fm = 'a4'; r.bg = scBg('lowpoly', 2, 'royal');
      r.els = [newShape({ kind: 'rect', x: 0.5, y: 0.5, w: 1.05, h: 1.05, col: '#10092e', op: 52 }), T('ph_conf', { f: 'mon', b: true, sz: 9.2, y: 0.28, col: '#ffffff', w: 0.84, lh: 115 }), newShape({ kind: 'rect', x: 0.5, y: 0.45, w: 0.16, h: 0.005, col: '#f2c94c' }), T('ph_speaker', { f: 'lora', b: true, sz: 5, y: 0.55, col: '#f2c94c', w: 0.8 }), T('ph_date', { f: 'ant', b: false, sz: 8, y: 0.7, col: '#ffffff', w: 0.84 }), T('ph_where', { f: 'lora', b: false, sz: 4.4, y: 0.8, col: '#e6dcff', w: 0.8 }), T('ph_contact', { f: 'pop', sz: 3.2, y: 0.93, col: '#ffffff', w: 0.84 })];
    }
    else if (id === 'course') {
      r.fm = 'ig_post'; r.bg = { k: 'solid', c1: '#14263f', p: 'dots', pc: '#ffffff', po: 7 };
      r.els = [newShape({ kind: 'circle', x: 0.86, y: 0.12, w: 0.22, h: 0.22, col: '#f2c94c' }), T('ph_enroll', { f: 'mon', sz: 3.2, x: 0.4, y: 0.12, w: 0.6, al: 'l', col: '#f2c94c', up: true, ls: 8, wm: 'fit' }), T('ph_course', { f: 'dms', b: false, sz: 10, y: 0.42, col: '#ffffff', w: 0.84, lh: 112 }), T('ph_course_s', { f: 'lora', b: false, sz: 4.2, y: 0.64, col: '#cfd9e8', w: 0.76 }), T('ph_register', { f: 'pop', sz: 3.8, y: 0.84, col: '#14263f', hl: '#f2c94c', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'webinar') {
      r.fm = 'yt_thumb'; r.bg = scBg('lowpoly', 6, 'royal');
      r.els = [newShape({ kind: 'rect', x: 0.5, y: 0.5, w: 1.05, h: 1.05, col: '#0b1220', op: 45 }), T('ph_live', { f: 'osw', b: true, sz: 5.6, x: 0.16, y: 0.16, w: 0.2, col: '#ffffff', up: true, ls: 6, hl: '#e63946', hlr: 30, hlp: 40, wm: 'one' }), T('ph_webinar', { f: 'mon', b: true, sz: 12, al: 'l', x: 0.5, y: 0.46, w: 0.88, col: '#ffffff', lh: 115 }), T('ph_date', { f: 'ant', b: false, sz: 8.4, al: 'l', x: 0.5, y: 0.78, w: 0.88, col: '#f2c94c' })];
    }
    else if (id === 'school') {
      r.fm = 'a5'; r.bg = scBg('papercut', 1, 'ocean');
      r.els = [T('ph_enroll', { f: 'mon', sz: 3.4, y: 0.1, col: '#1d4f91', up: true, ls: 14, wm: 'fit', w: 0.84 }), T('ph_name', { f: 'dms', b: false, sz: 10.5, y: 0.26, col: '#14263f', w: 0.84, lh: 110 }), T('ph_sub', { f: 'lora', b: false, sz: 4.6, y: 0.44, col: '#28374f', w: 0.76 }), T('ph_contact', { f: 'pop', sz: 3.4, y: 0.9, col: '#14263f', hl: '#ffffff', hlr: 100, hlp: 55, wm: 'one' })];
    }
    else if (id === 'card_dark') {
      r.fm = 'card'; r.bg = { k: 'solid', c1: '#0b1220' }; r.dc = 'side'; r.dcc = '#d4af37';
      r.els = [T('ph_name', { f: 'cor', b: true, sz: 13, al: 'l', x: 0.55, y: 0.3, w: 0.8, col: '#ffffff' }), T('ph_role', { f: 'mon', sz: 5.4, al: 'l', x: 0.55, y: 0.46, w: 0.8, col: '#d4af37', up: true, ls: 10 }), T('ph_phone', { f: 'pop', sz: 6, al: 'l', x: 0.55, y: 0.7, w: 0.8, col: '#ffffff' }), T('ph_mail', { f: 'pop', sz: 5, al: 'l', x: 0.55, y: 0.82, w: 0.8, col: '#cfd9e8' })];
    }
    else if (id === 'card_gold') {
      r.fm = 'card'; r.bg = { k: 'solid', c1: '#161616' }; r.dc = 'double'; r.dcc = '#d4af37';
      r.els = [T('ph_name', { f: 'pla', b: true, sz: 12.5, y: 0.34, col: '#d4af37', w: 0.84 }), T('ph_role', { f: 'mon', sz: 4.8, y: 0.5, col: '#ffffff', up: true, ls: 14, w: 0.84, wm: 'fit' }), T('ph_phone', { f: 'pop', sz: 5.6, y: 0.72, col: '#ffffff', w: 0.84 }), T('ph_mail', { f: 'pop', sz: 4.8, y: 0.83, col: '#d6c27a', w: 0.84 })];
    }
    return r;
  }
  function inkOnBg(bg) { var b = bgClean(bg); return inkFor(b.k === 'solid' || b.tx === 'none' ? mix(b.c1, b.k === 'solid' ? b.c1 : b.c2, 0.5) : b.c1); }
  /* Instantané enregistrable (sans pixels : les images sont gardées à part). */
  function snapOf(S) {
    var bg = {}; Object.keys(S.bg).forEach(function (k) { if (k !== 'img') bg[k] = S.bg[k]; });
    return JSON.stringify({ fm: S.fm, cw: S.cw, ch: S.ch, bg: bg, bgi: S.bgi, bgHas: !!S.bg.img, dc: S.dc, dcc: S.dcc, els: S.els, grid: S.grid });
  }
  function fromSnap(json) {
    var o = JSON.parse(json), S = { fm: FM[o.fm] ? o.fm : 'ig_post', cw: clamp(o.cw, 200, 4000), ch: clamp(o.ch, 200, 4000), bg: bgClean(o.bg), bgi: o.bgi | 0, dc: DECS.indexOf(o.dc) >= 0 ? o.dc : 'none', dcc: hexOk(o.dcc, ''), els: [], grid: /^(none|thirds|grid|center)$/.test(o.grid) ? o.grid : 'none' };
    S.bgHas = !!o.bgHas;
    (o.els || []).forEach(function (e) {
      if (!e || !e.t) return;
      if (e.t === 'text') S.els.push(newText(cleanEl(e)));
      else if (e.t === 'shape') S.els.push(newShape(cleanEl(e)));
      else if (e.t === 'img') S.els.push(newImg(e.iid, cleanEl(e)));
    });
    return S;
  }
  function cleanEl(e) { var o = {}; Object.keys(e).forEach(function (k) { if (k !== 't') o[k] = e[k]; }); o.x = clamp(o.x, -0.5, 1.5); o.y = clamp(o.y, -0.5, 1.5); return o; }
  /* ---- base locale des projets (IndexedDB) : les images y tiennent, pas dans localStorage */
  function idb(cb) {
    try { var rq = indexedDB.open('cn_design', 1); rq.onupgradeneeded = function () { rq.result.createObjectStore('projects', { keyPath: 'id' }); }; rq.onsuccess = function () { cb(rq.result); }; rq.onerror = function () { cb(null); }; } catch (e) { cb(null); }
  }
  function dbPut(rec, done) { idb(function (db) { if (!db) { done && done(false); return; } try { var tx = db.transaction('projects', 'readwrite'); tx.objectStore('projects').put(rec); tx.oncomplete = function () { db.close(); done && done(true); }; tx.onerror = function () { db.close(); done && done(false); }; } catch (e) { done && done(false); } }); }
  function dbGet(id, cb) { idb(function (db) { if (!db) { cb(null); return; } try { var rq = db.transaction('projects').objectStore('projects').get(id); rq.onsuccess = function () { db.close(); cb(rq.result || null); }; rq.onerror = function () { db.close(); cb(null); }; } catch (e) { cb(null); } }); }
  function dbList(cb) { idb(function (db) { if (!db) { cb([]); return; } try { var rq = db.transaction('projects').objectStore('projects').getAll(); rq.onsuccess = function () { db.close(); cb((rq.result || []).filter(function (r) { return r.id.indexOf('auto:') !== 0; }).sort(function (a, b) { return b.ts - a.ts; })); }; rq.onerror = function () { db.close(); cb([]); }; } catch (e) { cb([]); } }); }
  function dbDel(id, done) { idb(function (db) { if (!db) { done && done(); return; } try { var tx = db.transaction('projects', 'readwrite'); tx.objectStore('projects').delete(id); tx.oncomplete = function () { db.close(); done && done(); }; tx.onerror = function () { db.close(); done && done(); }; } catch (e) { done && done(); } }); }
  /* ---- PDF d'une page : l'image JPEG est intégrée telle quelle (aucune bibliothèque nécessaire) */
  function pdfFromJpeg(jpeg, wpx, hpx, dpi) {
    var enc = function (s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
    var w = (wpx * 72 / dpi).toFixed(2), h = (hpx * 72 / dpi).toFixed(2), parts = [], len = 0, offs = [];
    function add(x) { var a = typeof x === 'string' ? enc(x) : x; parts.push(a); len += a.length; }
    function obj(n, body) { offs[n] = len; add(n + ' 0 obj\n' + body + '\nendobj\n'); }
    add('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    offs[4] = len; add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + wpx + ' /Height ' + hpx + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n'); add(jpeg); add('\nendstream\nendobj\n');
    var cs = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im0 Do Q'; obj(5, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
    var xref = len, x = 'xref\n0 6\n0000000000 65535 f \n';
    for (var i = 1; i <= 5; i++) x += ('0000000000' + offs[i]).slice(-10) + ' 00000 n \n';
    add(x + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }

  /* ================================================================ INTERFACE : styles, icônes, panneaux */
  function injectCss() {
    if (document.getElementById('cn-ds-css')) return;
    var s = document.createElement('style'); s.id = 'cn-ds-css';
    s.textContent =
      '.ds-bar{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}' +
      '.ds-ib{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--white);color:#28374f;border-radius:10px;padding:0 11px;min-height:38px;font:inherit;font-size:.76rem;font-weight:800;cursor:pointer}' +
      '.ds-ib:disabled{opacity:.4;cursor:default}.ds-ib.on{background:#14263f;border-color:#14263f;color:#fff}.ds-ib svg{width:16px;height:16px;flex:none}' +
      '.ds-stage{position:sticky;top:0;z-index:4;box-shadow:0 6px 10px -8px rgba(20,38,63,.35);background:var(--white);border:1px solid var(--line);border-radius:14px;padding:8px;margin:0 0 10px;display:flex;justify-content:center}' +
      '.ds-stage canvas{max-width:100%;max-height:36vh;width:auto;height:auto;border-radius:6px;touch-action:none;background:#e8edf4;display:block}' +
      '.ds-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 10px;padding-bottom:2px;-webkit-overflow-scrolling:touch}' +
      '.ds-tabs button{flex:none;border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:8px 14px;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer;min-height:38px}' +
      '.ds-tabs button.on{background:#14263f;border-color:#14263f;color:#fff}' +
      '.ds-fonts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 8px;max-height:250px;overflow:auto;-webkit-overflow-scrolling:touch}' +
      '.ds-fonts button{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:10px;padding:9px 8px;font-size:1.02rem;cursor:pointer;min-height:44px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.ds-fonts button.on{border-color:#14263f;box-shadow:0 0 0 2px #14263f inset}' +
      '.ds-bgs{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:0 0 10px}' +
      '.ds-bgs button{border:2px solid var(--line);border-radius:10px;padding:0;overflow:hidden;cursor:pointer;aspect-ratio:1;background:#fff}' +
      '.ds-bgs button.on{border-color:#14263f}.ds-bgs canvas{width:100%;height:100%;display:block}' +
      '.ds-tpls{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 10px}' +
      '.ds-tpls button{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:12px;padding:8px 6px;font:inherit;font-size:.74rem;font-weight:800;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px}' +
      '.ds-tpls canvas,.ds-tpls img{width:100%;height:auto;border-radius:6px;background:#e8edf4;display:block}.ds-offh{margin:4px 0 8px;font-size:.82rem;font-weight:800;color:#14263f}.ds-adm .mp-actions{margin-top:8px}.ds-adm .ds-prj{flex-wrap:wrap}.ds-adm .ds-prj span{flex:1 1 130px;min-width:0}' +
      '.ds-lay{display:flex;align-items:center;gap:4px;border:1px solid var(--line);background:var(--white);border-radius:12px;padding:4px 6px;margin-bottom:6px}' +
      '.ds-lay.on{border-color:#14263f;box-shadow:0 0 0 1px #14263f inset}' +
      '.ds-lay>button.nm{flex:1;min-width:0;border:none;background:none;text-align:left;font:inherit;font-size:.84rem;font-weight:700;color:var(--ink);padding:8px 4px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px}' +
      '.ds-lay>button.nm svg{width:16px;height:16px;flex:none;color:#4a5b73}' +
      '.ds-lay .sm{border:none;background:none;color:#28374f;width:34px;height:34px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}' +
      '.ds-lay .sm svg{width:17px;height:17px}.ds-lay .sm.on{color:#14263f;background:#e8edf4}' +
      '.ds-lay.off .nm{opacity:.45}' +
      '.ds-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 10px}.ds-grid button{border:1px solid var(--line);background:var(--white);color:#28374f;border-radius:10px;min-height:40px;font:inherit;font-size:.72rem;font-weight:800;cursor:pointer;padding:6px 4px}' +
      '.ds-tags{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.ds-tags button{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:7px 12px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer}' +
      '.ds-tags button.on{background:#14263f;border-color:#14263f;color:#fff}' +
      '.ds-idea{display:block;width:100%;text-align:left;border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:12px;padding:10px 12px;margin-bottom:6px;font:inherit;font-size:.86rem;cursor:pointer;line-height:1.35}' +
      '.ds-prj{display:flex;align-items:center;gap:10px;border:1px solid var(--line);background:var(--white);border-radius:12px;padding:8px;margin-bottom:6px}.ds-prj img{width:52px;height:52px;object-fit:cover;border-radius:8px;background:#e8edf4;flex:none}.ds-prj span{flex:1;min-width:0;font-size:.84rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ds-prj small{display:block;font-weight:600;color:#4a5b73}' +
      '.tb-val{font-weight:800;color:#4a5b73;margin-left:6px;font-variant-numeric:tabular-nums}' +
      '.ds-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.ds-lbl{display:block;font-size:.78rem;font-weight:800;color:#28374f;margin:2px 0 6px}' +
      '.ds-pals{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:0 0 10px}.ds-pals button{border:2px solid var(--line);border-radius:10px;aspect-ratio:1;cursor:pointer;padding:0;display:flex;overflow:hidden}.ds-pals i{flex:1;display:block}' +
      '.ds-phg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 8px}.ds-phg button{border:2px solid var(--line);border-radius:10px;padding:0;overflow:hidden;aspect-ratio:1;background:#e8edf4;cursor:pointer}.ds-phg img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.ds-note{font-size:.76rem;color:#4a5b73;margin:0 0 10px;line-height:1.35}';
    document.head.appendChild(s);
  }
  var ICONS = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.6 9.6 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.9M6.5 7.5A16 16 0 002 12s4 7 10 7c1.6 0 3-.4 4.3-1"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.5-2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
    shape: '<rect x="4" y="4" width="10" height="10" rx="1"/><circle cx="15" cy="15" r="5"/>', folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
    save: '<path d="M5 3h11l4 4v13a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>', grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    dl: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>'
  };
  function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }
  function seg(list, active, attr, label, extra) {
    return '<div class="tb-seg sm" role="group">' + list.map(function (v) { return '<button type="button" ' + attr + '="' + esc(v) + '"' + (extra || '') + ' class="' + (String(v) === String(active) ? 'on' : '') + '" aria-pressed="' + (String(v) === String(active)) + '">' + esc(label(v)) + '</button>'; }).join('') + '</div>';
  }
  function slider(k, lab, min, max, step, val, o) {
    o = o || {}; var sc = o.sc || 1, shown = o.unit ? Math.round(val * sc * 10) / 10 + o.unit : Math.round(val * sc * 10) / 10;
    return '<div class="mp-field"><label>' + esc(tr(lab)) + '<b class="tb-val" data-vl="' + k + '">' + shown + '</b></label><input type="range" class="tb-range" data-k="' + k + '" data-sc="' + sc + '" data-unit="' + (o.unit || '') + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + Math.round(val * sc * 100) / 100 + '"></div>';
  }
  function swatches(attr, cur) {
    var cols = ['#ffffff', '#111111', '#f2c94c', '#e63946', '#ff7b54', '#2f9e44', '#00b8a9', '#1d4f91', '#8338ec', '#ff4d8d', '#d4a373', '#14263f'];
    return '<div class="tb-sw">' + cols.map(function (c) { return '<button type="button" ' + attr + '="' + c + '" class="' + (String(cur).toLowerCase() === c ? 'on' : '') + '" style="background:' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div>';
  }
  function colorInput(k, lab, val) { return '<label class="mp-color"><input type="color" data-kc="' + k + '" value="' + val + '"><span>' + esc(tr(lab)) + '</span></label>'; }
  function check(k, lab, on) { return '<label class="tb-chk"><input type="checkbox" data-kb="' + k + '"' + (on ? ' checked' : '') + '> ' + esc(tr(lab)) + '</label>'; }
  function fontPickerHtml(el, cat) {
    var list = FONTS.filter(function (f) { return f.c === cat; });
    return '<div class="tb-seg sm" role="group">' + DXC.map(function (c) { return '<button type="button" data-fcat="' + c + '" class="' + (c === cat ? 'on' : '') + '" aria-pressed="' + (c === cat) + '">' + esc(tr('c_' + c)) + '</button>'; }).join('') + '</div>' +
      '<div class="ds-fonts" role="listbox" aria-label="' + esc(tr('s_font')) + '">' + list.map(function (f) {
        return '<button type="button" role="option" data-font="' + f.id + '" class="' + (f.id === el.f ? 'on' : '') + '" aria-selected="' + (f.id === el.f) + '" style="font-family:\'' + f.fam + '\',' + f.fb + ';font-weight:' + fontWeight(f, true) + '">' + esc(f.n) + '</button>';
      }).join('') + '</div><p class="ds-note" data-fnote hidden>' + esc(tr('s_online')) + '</p>';
  }
  function bgPanelHtml(S, ph) {
    var b = S.bg, kinds = ['solid', 'lin', 'rad', 'mesh'];
    ph = ph || { mode: 'bg' };
    return '<div class="mp-field"><label>' + esc(tr('s_bg_gal')) + '</label><div class="ds-bgs">' + PRESETS.map(function (p, i) { return '<button type="button" data-bgp="' + i + '" class="' + (i === S.bgi ? 'on' : '') + '" aria-label="' + (i + 1) + '"><canvas width="72" height="72" data-bgt="' + i + '"></canvas></button>'; }).join('') + '</div></div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_scenes')) + '</h4><div class="ds-bgs">' + SCENES.map(function (sc) { var nm = tr('sc_' + sc[0]); return '<button type="button" data-bgsc="' + sc[0] + '" class="' + (b.sc === sc[0] ? 'on' : '') + '" aria-label="' + esc(nm) + '" title="' + esc(nm) + '"><canvas width="72" height="90" data-bgst="' + sc[0] + '"></canvas></button>'; }).join('') + '</div>' +
      (b.sc !== 'none' ? '<p class="ds-note"><b>' + esc(tr('sc_' + b.sc)) + '</b> · ' + esc(tr('s_scene_hint')) + '</p><label class="ds-lbl">' + esc(tr('s_pal')) + '</label><div class="ds-pals">' + PALS.map(function (pl, i) { return '<button type="button" data-bgpal="' + i + '" aria-label="' + esc(tr('pal_' + pl[0])) + '" title="' + esc(tr('pal_' + pl[0])) + '"><i style="background:' + pl[1] + '"></i><i style="background:' + pl[2] + '"></i><i style="background:' + pl[3] + '"></i></button>'; }).join('') + '</div>' +
        '<div class="ds-tags"><button type="button" data-bgvar="1">' + esc(tr('s_variant')) + '</button><button type="button" data-bgsc="none">' + esc(tr('s_scene_off')) + '</button></div>' : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_bg_col')) + '</h4>' + seg(kinds, b.k, 'data-bgk', function (v) { return tr('k_' + v); }) +
      '<div class="ds-two">' + colorInput('bg.c1', 's_col1', b.c1) + (b.k !== 'solid' ? colorInput('bg.c2', 's_col2', b.c2) : '') + '</div>' +
      (b.k === 'mesh' ? colorInput('bg.c3', 's_col3', b.c3) : '') + (b.k === 'lin' ? slider('bg.a', 's_angle', 0, 360, 5, b.a) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_tex')) + '</h4>' + seg(TEXS, b.tx, 'data-bgtx', function (v) { return tr('x_' + v); }) + (b.tx !== 'none' ? slider('bg.ti', 's_int', 0, 100, 1, b.ti) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_pat')) + '</h4>' + seg(PATS, b.p, 'data-bgpat', function (v) { return tr('p_' + v); }) +
      (b.p !== 'none' ? '<div class="ds-two">' + colorInput('bg.pc', 's_pat_col', b.pc) + '</div>' + slider('bg.po', 's_int', 1, 30, 1, b.po) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_fx')) + '</h4>' + seg(FXS, b.fx, 'data-bgfx', function (v) { return tr('f_' + v); }) + (b.fx !== 'none' ? colorInput('bg.fxc', 's_fx_col', b.fxc) + slider('bg.fxo', 's_int', 1, 100, 1, b.fxo) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_photo')) + '</h4><label class="tb-file"><input type="file" data-bgph accept="image/*">' + esc(tr('s_photo_pick')) + '</label>' +
      (b.img ? slider('bg.ov', 's_dark', 0, 85, 1, b.ov) + slider('bg.z', 's_zoom', 100, 250, 1, b.z) + '<button type="button" class="tb-mini alt" data-bgrm="1">' + esc(tr('s_photo_rm')) + '</button>' : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_photos')) + '</h4><div class="tb-add"><input id="ds-phq" class="text-input" type="search" maxlength="60" autocomplete="off" placeholder="' + esc(tr('s_ph_ph')) + '"><button type="button" class="tb-mini" data-ph="go">' + esc(tr('s_ph_go')) + '</button></div>' +
      '<div class="ds-tags">' + PH_CHIPS.map(function (c) { return '<button type="button" data-ph="chip" data-q="' + esc(c[1]) + '">' + esc(tr(c[0])) + '</button>'; }).join('') + '</div>' +
      seg(['bg', 'img'], ph.mode, 'data-ph="mode" data-v', function (v) { return tr(v === 'bg' ? 's_ph_asbg' : 's_ph_asimg'); }) +
      '<p class="ds-note" id="ds-phmsg" aria-live="polite"></p><div class="ds-phg" id="ds-phres"></div><p class="ds-note">' + esc(tr('s_ph_note')) + '</p></div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_decor')) + '</h4>' + seg(DECS, S.dc, 'data-dc', function (v) { return tr('d_' + v); }) + (S.dc !== 'none' ? colorInput('dcc', 's_decor_col', S.dcc || '#ffffff') : '') + '</div>';
  }
  function fmtPanelHtml(S, qual) {
    var groups = {}, order = [];
    FORMATS.forEach(function (f) { var g = f[1] || tr('g_print'); if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(f); });
    var sel = '<select class="text-input" data-fm aria-label="' + esc(tr('s_format')) + '">' + order.map(function (g) {
      return '<optgroup label="' + esc(g) + '">' + groups[g].map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === S.fm ? ' selected' : '') + '>' + esc((f[1] ? '' : '') + tr(f[2]) + (f[3] ? ' · ' + f[3] + '×' + f[4] : '')) + '</option>'; }).join('') + '</optgroup>';
    }).join('') + '</select>';
    var d = dims(S);
    return '<div class="mp-field"><label>' + esc(tr('s_format')) + '</label>' + sel + '<p class="ds-note">' + esc(tr('s_dims', d[0], d[1])) + '</p></div>' +
      (S.fm === 'custom' ? '<div class="ds-two"><div class="mp-field"><label>' + esc(tr('s_w')) + '</label><input class="text-input" type="number" inputmode="numeric" min="200" max="4000" data-cw value="' + S.cw + '"></div><div class="mp-field"><label>' + esc(tr('s_h')) + '</label><input class="text-input" type="number" inputmode="numeric" min="200" max="4000" data-ch value="' + S.ch + '"></div></div>' : '') +
      '<div class="mp-field"><label>' + esc(tr('s_guides')) + '</label>' + seg(['none', 'thirds', 'grid', 'center'], S.grid, 'data-grid', function (v) { return tr('gd_' + v); }) + '</div>' +
      '<div class="mp-field"><label>' + esc(tr('s_quality')) + '</label>' + seg(['1', '2'], String(qual || 2), 'data-qual', function (v) { return tr(v === '2' ? 'q_hi' : 'q_std'); }) + '<p class="ds-note">' + esc(tr('q_note')) + '</p></div>';
  }
  var IDEA_CATS = ['mot', 'quo', 'ad', 'slo', 'evt', 'cta'];
  function layerLabel(el) { return el.t === 'text' ? (String(el.txt).replace(/\s+/g, ' ').trim().slice(0, 28) || tr('l_text')) : el.t === 'img' ? tr('l_image') : tr('sh_' + el.kind); }
  function elsPanelHtml(S, selId, ideaCat) {
    var addRow = '<div class="ds-grid"><button type="button" data-add="text">' + esc(tr('a_text')) + '</button><button type="button" data-add="img">' + esc(tr('a_image')) + '</button><button type="button" data-add="shape">' + esc(tr('a_shape')) + '</button></div>' +
      '<input type="file" accept="image/*" data-addimg hidden>';
    var presets = '<div class="ds-tags">' + Object.keys(TXT_PRESETS).map(function (k) { return '<button type="button" data-preset="' + k + '">' + esc(tr('t_' + k)) + '</button>'; }).join('') + '</div>';
    var shapes = '<div class="ds-tags" data-shapes hidden>' + SHAPE_KINDS.map(function (k) { return '<button type="button" data-shape="' + k + '">' + esc(tr('sh_' + k)) + '</button>'; }).join('') + '</div>';
    var ideas = '<div class="tb-card"><h4>' + esc(tr('s_ideas')) + '</h4><div class="ds-tags">' + IDEA_CATS.map(function (c) { return '<button type="button" data-idc="' + c + '" class="' + (c === ideaCat ? 'on' : '') + '">' + esc(tr('i_' + c)) + '</button>'; }).join('') + '</div>' +
      [1, 2, 3, 4].map(function (n) { return '<button type="button" class="ds-idea" data-idea="' + ideaCat + n + '">' + esc(tr('id_' + ideaCat + n)) + '</button>'; }).join('') + '</div>';
    var rows = S.els.slice().reverse().map(function (el, ri) {
      var i = S.els.length - 1 - ri;
      return '<div class="ds-lay' + (el.id === selId ? ' on' : '') + (el.hide ? ' off' : '') + '"><button type="button" class="nm" data-lay="select" data-id="' + el.id + '">' + ic(el.t === 'text' ? 'text' : el.t === 'img' ? 'image' : 'shape') + '<span>' + esc(layerLabel(el)) + '</span></button>' +
        '<button type="button" class="sm" data-lay="up" data-id="' + el.id + '" aria-label="' + esc(tr('l_up')) + '"' + (i === S.els.length - 1 ? ' disabled' : '') + '>' + ic('up') + '</button>' +
        '<button type="button" class="sm" data-lay="down" data-id="' + el.id + '" aria-label="' + esc(tr('l_down')) + '"' + (i === 0 ? ' disabled' : '') + '>' + ic('down') + '</button>' +
        '<button type="button" class="sm' + (el.hide ? ' on' : '') + '" data-lay="hide" data-id="' + el.id + '" aria-label="' + esc(tr('l_hide')) + '">' + ic(el.hide ? 'eyeoff' : 'eye') + '</button>' +
        '<button type="button" class="sm' + (el.lock ? ' on' : '') + '" data-lay="lock" data-id="' + el.id + '" aria-label="' + esc(tr('l_lock')) + '">' + ic(el.lock ? 'lock' : 'unlock') + '</button>' +
        '<button type="button" class="sm" data-lay="dup" data-id="' + el.id + '" aria-label="' + esc(tr('l_dup')) + '">' + ic('copy') + '</button>' +
        '<button type="button" class="sm" data-lay="del" data-id="' + el.id + '" aria-label="' + esc(tr('l_del')) + '">' + ic('trash') + '</button></div>';
    }).join('');
    return addRow + shapes + '<div class="mp-field"><label>' + esc(tr('s_quick')) + '</label>' + presets + '</div>' + '<div class="mp-field"><label>' + esc(tr('s_layers')) + '</label>' + (rows || '<p class="ds-note">' + esc(tr('l_none')) + '</p>') + '</div>' + ideas;
  }
  /* Réglages de l'élément choisi. */
  function setPanelHtml(S, el, cat, simple) {
    if (!el) return '<p class="ds-note">' + esc(tr('s_none')) + '</p>';
    var out = '', pos = '<div class="mp-field"><label>' + esc(tr('s_place')) + '</label><div class="ds-grid">' +
      ['top', 'middle', 'bottom', 'left', 'center', 'right'].map(function (k) { return '<button type="button" data-al="' + k + '">' + esc(tr('al_' + k)) + '</button>'; }).join('') + '</div></div>' +
      slider('x', 's_posx', 0, 100, 1, el.x, { sc: 100 }) + slider('y', 's_posy', 0, 100, 1, el.y, { sc: 100 });
    var common = slider('op', 's_opacity', 5, 100, 1, el.op) + slider('rot', 's_rot', -180, 180, 1, el.rot, { unit: '°' }) +
      '<div class="ds-grid">' + [0, 90, 180, 270, -30, 30].map(function (d) { return '<button type="button" data-rot="' + d + '">' + (d === 0 ? esc(tr('s_straight')) : (d > 0 ? '+' : '') + d + '°') + '</button>'; }).join('') + '</div>' +
      '<div class="tb-seg sm"><button type="button" data-flip="x" class="' + (el.flip === 'x' ? 'on' : '') + '">' + esc(tr('s_flipx')) + '</button><button type="button" data-flip="y" class="' + (el.flip === 'y' ? 'on' : '') + '">' + esc(tr('s_flipy')) + '</button></div>';
    var acts = '<div class="ds-bar">' + [['front', 'up'], ['back', 'down'], ['dup', 'copy'], ['lock', el.lock ? 'lock' : 'unlock'], ['del', 'trash']].map(function (a) { return '<button type="button" class="ds-ib' + (a[0] === 'lock' && el.lock ? ' on' : '') + '" data-act="' + a[0] + '">' + ic(a[1]) + esc(tr('l_' + (a[0] === 'front' ? 'front' : a[0] === 'back' ? 'back' : a[0]))) + '</button>'; }).join('') + '</div>';
    if (el.t === 'text') {
      out += '<div class="mp-field"><label for="ds-txt">' + esc(tr('s_text')) + '</label><textarea id="ds-txt" class="text-input" rows="3" maxlength="600" data-ktxt>' + esc(el.txt) + '</textarea></div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_font')) + '</h4>' + fontPickerHtml(el, cat) +
        '<div class="tb-seg sm"><button type="button" data-tg="b" class="' + (el.b ? 'on' : '') + '" aria-pressed="' + !!el.b + '">' + esc(tr('s_bold')) + '</button><button type="button" data-tg="i" class="' + (el.i ? 'on' : '') + '" aria-pressed="' + !!el.i + '">' + esc(tr('s_italic')) + '</button><button type="button" data-tg="up" class="' + (el.up ? 'on' : '') + '" aria-pressed="' + !!el.up + '">' + esc(tr('s_upper')) + '</button><button type="button" data-tg="vert" class="' + (el.vert ? 'on' : '') + '" aria-pressed="' + !!el.vert + '">' + esc(tr('s_vert')) + '</button></div>' +
        slider('sz', 's_size', 1, 60, 0.5, el.sz) + '<div class="mp-field"><label>' + esc(tr('s_align')) + '</label>' + seg(['l', 'c', 'r'], el.al, 'data-ks="al" data-v', function (v) { return tr('a_' + v); }) + '</div>' +
        slider('ls', 's_space', -5, 60, 1, el.ls) + slider('lh', 's_line', 80, 220, 1, el.lh) + slider('w', 's_width', 10, 150, 1, el.w, { sc: 100 }) + '<div class="mp-field"><label>' + esc(tr('s_wrap')) + '</label>' + seg(['auto', 'one', 'fit'], el.wm || 'auto', 'data-ks="wm" data-v', function (v) { return tr('wm_' + v); }) + '<p class="ds-note">' + esc(tr('s_wrap_hint')) + '</p></div>' + slider('curve', 's_curve', -100, 100, 1, el.curve) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_color')) + '</h4>' + swatches('data-sw="col" data-v', el.col) + colorInput('col', 's_color', el.col) + check('grad', 's_grad', !!el.col2) + (el.col2 ? colorInput('col2', 's_col2', el.col2) + slider('ga', 's_angle', 0, 360, 5, el.ga) : '') +
        check('sh', 's_shadow', el.sh) + slider('ol', 's_outline', 0, 12, 0.5, el.ol) + (el.ol ? colorInput('oc', 's_outline_col', el.oc) : '') + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_fxt')) + '</h4><div class="ds-tags">' + Object.keys(TXT_FX).map(function (k) { return '<button type="button" data-tfx="' + k + '">' + esc(tr('fx_' + k === 'fx_d3' ? 'fx_3d' : 'fx_' + k)) + '</button>'; }).join('') + '</div>' +
        check('hlon', 's_hl', !!el.hl) + (el.hl ? swatches('data-sw="hl" data-v', el.hl) + colorInput('hl', 's_hl_col', el.hl) + slider('hlr', 's_hl_round', 0, 100, 1, el.hlr == null ? 30 : el.hlr) + slider('hlp', 's_hl_pad', 0, 100, 1, el.hlp == null ? 30 : el.hlp) : '') +
        check('glon', 's_glow', !!el.gl) + (el.gl ? colorInput('gl', 's_glow_col', el.gl) + slider('gs', 's_glow_size', 5, 100, 1, el.gs || 30) : '') +
        check('lshon', 's_lsh', !!el.lsh) + (el.lsh ? colorInput('lsh', 's_lsh_col', el.lsh) + slider('lsl', 's_lsh_len', 5, 100, 1, el.lsl || 40) : '') +
        check('ho', 's_hollow', !!el.ho) + check('gx', 's_glitch', !!el.gx) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_pos')) + '</h4>' + pos + common + '</div>' + acts;
    } else if (el.t === 'img') {
      var cr = el.crop || {};
      out += '<div class="tb-card"><h4>' + esc(tr('l_image')) + '</h4>' + slider('w', 's_width', 5, 150, 1, el.w, { sc: 100 }) + slider('rad', 's_round', 0, 100, 1, el.rad) +
        slider('crop.l', 's_crop_l', 0, 45, 1, cr.l || 0) + slider('crop.r', 's_crop_r', 0, 45, 1, cr.r || 0) + slider('crop.t', 's_crop_t', 0, 45, 1, cr.t || 0) + slider('crop.b', 's_crop_b', 0, 45, 1, cr.b || 0) +
        slider('bw', 's_border', 0, 20, 1, el.bw) + (el.bw ? colorInput('bc', 's_border_col', el.bc) : '') + check('sh', 's_shadow', el.sh) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_filter')) + '</h4>' + seg(IMG_FLT_IDS, el.fl || 'none', 'data-ks="fl" data-v', function (v) { return tr('fl_' + v); }) + slider('bl', 's_blur', 0, 20, 1, el.bl || 0) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_pos')) + '</h4>' + pos + common + '</div>' + acts;
    } else {
      out += '<div class="tb-card"><h4>' + esc(tr('sh_' + el.kind)) + '</h4>' + seg(SHAPE_KINDS, el.kind, 'data-ks="kind" data-v', function (v) { return tr('sh_' + v); }) +
        slider('w', 's_width', 2, 150, 1, el.w, { sc: 100 }) + slider('h', 's_height', 1, 150, 1, el.h, { sc: 100 }) + (el.kind === 'rect' ? slider('rad', 's_round', 0, 100, 1, el.rad) : '') +
        swatches('data-sw="col" data-v', el.col) + colorInput('col', 's_color', el.col) + check('grad', 's_grad', !!el.col2) + (el.col2 ? colorInput('col2', 's_col2', el.col2) + slider('ga', 's_angle', 0, 360, 5, el.ga) : '') +
        (el.kind === 'ring' ? slider('bw', 's_border', 1, 40, 1, el.bw || 6) : slider('bw', 's_border', 0, 20, 1, el.bw)) + (el.bw && el.kind !== 'ring' ? colorInput('bc', 's_border_col', el.bc) : '') + check('sh', 's_shadow', el.sh) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_pos')) + '</h4>' + pos + common + '</div>' + acts;
    }
    return out;
  }

  /* ================================================================ ÉDITEUR (studio d'affiches / image pour bio) */
  var PI = Math.PI;
  var PH_CHIPS = [['ph_nature', 'nature landscape'], ['ph_city', 'city skyline'], ['ph_sea', 'sea beach'], ['ph_mountain', 'mountain'], ['ph_forest', 'forest'], ['ph_sky', 'sky clouds'], ['ph_flowers', 'flowers'],
    ['ph_food', 'food'], ['ph_market', 'market'], ['ph_school', 'school'], ['ph_sport', 'football'], ['ph_music', 'music concert'], ['ph_business', 'office business'], ['ph_africa', 'Africa']];
  var PH_LIC = /^(public domain|pd\b|pd-|cc0|cc-0|cc zero|no restrictions)/i;
  function cmUrl(o) { return 'https://commons.wikimedia.org/w/api.php?' + Object.keys(o).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); }
  function getJ(url, cb) {
    var done = false, ac = root.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (!done) { done = true; try { ac && ac.abort(); } catch (e) { /* ignore */ } cb(null); } }, 12000);
    try {
      fetch(url, ac ? { signal: ac.signal } : undefined).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (done) return; done = true; clearTimeout(tm); cb(j); }, function () { if (done) return; done = true; clearTimeout(tm); cb(null); });
    } catch (e) { done = true; clearTimeout(tm); cb(null); }
  }
  function okThumbUrl(u) { return typeof u === 'string' && u.indexOf('https://upload.wikimedia.org/') === 0 && u.length < 600 && !/[\s"'<>]/.test(u); }
  /* Cherche des photos libres (domaine public ou CC0 seulement : aucune mention d'auteur n'est exigée). cb(liste | null si le réseau est coupé) */
  function photoSearch(term, cb) {
    term = String(term || '').replace(/[^\p{L}\p{N} '\-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!term) { cb([]); return; }
    var base = { format: 'json', formatversion: '2', origin: '*', action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: '40', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '480', iiextmetadatafilter: 'LicenseShortName' };
    var qs = [term + ' filetype:bitmap haswbstatement:P6216=Q19652', term + ' filetype:bitmap incategory:CC-Zero'], left = qs.length, all = [], seen = {}, okAny = false;
    qs.forEach(function (q) {
      getJ(cmUrl(Object.assign({}, base, { gsrsearch: q })), function (j) {
        if (j) okAny = true;
        var pages = j && j.query && Array.isArray(j.query.pages) ? j.query.pages.slice().sort(function (a, b) { return (a.index || 0) - (b.index || 0); }) : [];
        pages.forEach(function (pg) {
          var ii = pg && pg.imageinfo && pg.imageinfo[0]; if (!ii || seen[pg.title]) return;
          var lic = ii.extmetadata && ii.extmetadata.LicenseShortName && String(ii.extmetadata.LicenseShortName.value || '').replace(/<[^>]*>/g, '').trim();
          if (!okThumbUrl(ii.thumburl) || !/^image\/(jpeg|png|webp)$/.test(String(ii.mime || '')) || (ii.width || 0) < 900 || !lic || !PH_LIC.test(lic)) return;
          seen[pg.title] = 1; all.push({ title: pg.title, thumb: ii.thumburl, w: ii.width, h: ii.height });
        });
        if (--left === 0) cb(okAny || all.length ? all.slice(0, 30) : null);
      });
    });
  }
  /* Version grande (1600 px) de la photo choisie, chargée avec « crossOrigin » pour que l'export reste possible. cb(image, dataUrl) ou cb(null) */
  function photoFull(title, cb) {
    getJ(cmUrl({ format: 'json', formatversion: '2', origin: '*', action: 'query', titles: title, prop: 'imageinfo', iiprop: 'url', iiurlwidth: '1600' }), function (j) {
      var pg = j && j.query && j.query.pages && j.query.pages[0], ii = pg && pg.imageinfo && pg.imageinfo[0], u = ii && (ii.thumburl || ii.url);
      if (!okThumbUrl(u)) { cb(null); return; }
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () {
        try { var c = mkCanvas(Math.min(1600, im.naturalWidth), Math.round(Math.min(1600, im.naturalWidth) * im.naturalHeight / im.naturalWidth)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); var d = c.toDataURL('image/jpeg', 0.88); dataUrlToImage(d, function (im2) { cb(im2, d); }); }
        catch (e) { cb(null); }
      };
      im.onerror = function () { cb(null); }; im.src = u;
    });
  }
  function dataUrlToImage(url, cb) { var im = new Image(); im.onload = function () { cb(im); }; im.onerror = function () { cb(null); }; im.src = url; }
  function fileToImage(file, cb) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var m = Math.max(im.naturalWidth, im.naturalHeight), sc = m > 1600 ? 1600 / m : 1, cv = mkCanvas(im.naturalWidth * sc, im.naturalHeight * sc), png = /png|webp|gif/i.test(file.type);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      var data = cv.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88); URL.revokeObjectURL(url); dataUrlToImage(data, function (img) { cb(img, data); });
    };
    im.onerror = function () { URL.revokeObjectURL(url); cb(null, ''); };
    im.src = url;
  }
  function mountStudio(host, o) {
    o = o || {};
    if (o.ctx) ctx = o.ctx;
    if (o.h) Object.keys(o.h).forEach(function (k) { H[k] = o.h[k]; });
    injectCss();
    var simple = o.mode === 'bio', KEY = simple ? 'bio' : 'poster';
    var S, imgs = {}, srcs = {}, bgImgVer = 0, sel = null, tab = simple ? 'set' : 'tpl', cat = 'se', ideaCat = 'mot', hist = [], hpos = -1, guides = [], bgCv = null, bgKey = '', raf = 0, saveT = 0, drag = null, touched = false, curPrj = '', projName = '';
    var mc = mkCanvas(2, 2).getContext('2d'), cv, panel, bar, panelDirty = false, W0 = 1080, H0 = 1080;
    var ph = { mode: 'bg', q: '', list: [], msg: '', busy: false };
    var tplCat = 'all', off = { st: 'idle', list: [], admin: false }, curTpl = '', qual = 2, tplTitle = '', tplCatSel = 'social', admBusy = false, admList = null;
    function newScene() {
      var t = simple ? { fm: 'ig_sq', bgi: 12, dc: 'none', dcc: '', els: [newText({ txt: tr('ph_bio'), f: 'lora', b: true, sz: 7.5, col: '#ffffff', y: 0.5, w: 0.82 })] } : buildTpl('hi');
      var s = { fm: t.fm || 'ig_post', cw: 1080, ch: 1080, bg: bgClean(PRESETS[t.bgi]), bgi: t.bgi, bgHas: false, dc: t.dc, dcc: t.dcc, els: t.els, grid: 'none' };
      return s;
    }
    S = newScene();
    if (simple && S.els[0]) sel = S.els[0].id;
    function getEl(id) { for (var i = 0; i < S.els.length; i++) if (S.els[i].id === id) return S.els[i]; return null; }
    function selEl() { return sel ? getEl(sel) : null; }
    function usedFonts() { var u = {}; S.els.forEach(function (e) { if (e.t === 'text') u[font(e.f).id] = 1; }); return Object.keys(u); }
    function previewDims() { var d = dims(S), sc = Math.min(1, 1080 / Math.max(d[0], d[1])); return [Math.max(1, Math.round(d[0] * sc)), Math.max(1, Math.round(d[1] * sc))]; }
    /* ---- dessin de l'aperçu */
    function ensureBg(w, h) {
      var b = {}; Object.keys(S.bg).forEach(function (k) { if (k !== 'img') b[k] = S.bg[k]; });
      var key = w + 'x' + h + '|' + JSON.stringify(b) + '|' + (S.bg.img ? bgImgVer : 0);
      if (key !== bgKey || !bgCv) { bgCv = mkCanvas(w, h); drawBg(bgCv.getContext('2d'), w, h, S.bg); bgKey = key; }
      return bgCv;
    }
    function geo(el) { var pd = previewDims(), sz = elSize(mc, pd[0], pd[1], el, imgs); return { cx: el.x * pd[0], cy: el.y * pd[1], w: sz.w, h: sz.h, rot: el.rot || 0, W: pd[0], H: pd[1] }; }
    function rotPt(x, y, deg) { var a = deg * PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: x * c - y * s, y: x * s + y * c }; }
    function kk() { var r = cv.getBoundingClientRect(); return r.width ? cv.width / r.width : 1; }
    function handles(el) { var g = geo(el), k = kk(), br = rotPt(g.w / 2, g.h / 2, g.rot), tp = rotPt(0, -g.h / 2 - 34 * k, g.rot); return { scale: { x: g.cx + br.x, y: g.cy + br.y }, rot: { x: g.cx + tp.x, y: g.cy + tp.y }, g: g, k: k }; }
    function paint() {
      raf = 0; if (!cv) return;
      var pd = previewDims(), w = pd[0], h = pd[1];
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var c = cv.getContext('2d'); c.clearRect(0, 0, w, h);
      drawScene(c, w, h, S, imgs, ensureBg(w, h));
      var k = kk(), i;
      if (S.grid !== 'none') {
        c.save(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1 * k; c.setLineDash([6 * k, 5 * k]); c.beginPath();
        var n = S.grid === 'thirds' ? 3 : S.grid === 'grid' ? 8 : 2;
        for (i = 1; i < n; i++) { c.moveTo(w * i / n, 0); c.lineTo(w * i / n, h); c.moveTo(0, h * i / n); c.lineTo(w, h * i / n); }
        c.stroke(); c.restore(); c.save(); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1 * k; c.setLineDash([6 * k, 5 * k]); c.lineDashOffset = 5.5 * k; c.beginPath();
        for (i = 1; i < n; i++) { c.moveTo(w * i / n, 0); c.lineTo(w * i / n, h); c.moveTo(0, h * i / n); c.lineTo(w, h * i / n); }
        c.stroke(); c.restore();
      }
      guides.forEach(function (g) { c.save(); c.strokeStyle = '#ff2d95'; c.lineWidth = 1.5 * k; c.beginPath(); if (g.t === 'v') { c.moveTo(g.p * w, 0); c.lineTo(g.p * w, h); } else { c.moveTo(0, g.p * h); c.lineTo(w, g.p * h); } c.stroke(); c.restore(); });
      var el = selEl();
      if (el && !drag) { drawSel(c, el, k); } else if (el && drag) { drawSel(c, el, k); }
    }
    function drawSel(c, el, k) {
      var hd = handles(el), g = hd.g;
      c.save(); c.translate(g.cx, g.cy); c.rotate(g.rot * PI / 180);
      c.strokeStyle = '#1d4f91'; c.lineWidth = 2 * k; c.setLineDash(el.lock ? [4 * k, 4 * k] : []); c.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h); c.restore();
      if (el.lock) return;
      c.save(); c.fillStyle = '#ffffff'; c.strokeStyle = '#1d4f91'; c.lineWidth = 2 * k;
      c.beginPath(); c.arc(hd.scale.x, hd.scale.y, 9 * k, 0, 6.2832); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(g.cx + rotPt(0, -g.h / 2, g.rot).x, g.cy + rotPt(0, -g.h / 2, g.rot).y); c.lineTo(hd.rot.x, hd.rot.y); c.stroke();
      c.beginPath(); c.arc(hd.rot.x, hd.rot.y, 9 * k, 0, 6.2832); c.fill(); c.stroke(); c.restore();
    }
    function redraw() { if (!raf) raf = requestAnimationFrame(paint); }
    /* ---- historique et enregistrement automatique */
    function push() {
      var s = snapOf(S);
      if (s !== hist[hpos]) { hist = hist.slice(0, hpos + 1); hist.push(s); if (hist.length > 60) hist.shift(); hpos = hist.length - 1; touched = true; }
      updBar(); scheduleSave();
    }
    function restore(json) {
      var keepBg = S.bg.img, n = fromSnap(json); S = n; S.bg.img = n.bgHas ? (imgs.bg || keepBg || null) : null; if (!getEl(sel)) sel = null; bgKey = ''; panelDirty = true;
    }
    function undo() { if (hpos > 0) { hpos--; restore(hist[hpos]); afterChange(); } }
    function redo() { if (hpos < hist.length - 1) { hpos++; restore(hist[hpos]); afterChange(); } }
    function afterChange() { fontsThen(); updBar(); renderPanel(); redraw(); scheduleSave(); }
    function scheduleSave() {
      clearTimeout(saveT);
      saveT = setTimeout(function () {
        var rec = { id: 'auto:' + KEY, name: 'auto', ts: Date.now(), json: snapOf(S), imgs: srcs };
        dbPut(rec, function (ok) { if (!ok) H.store.set('cn_ds_' + KEY, rec.json); });
      }, 1200);
    }
    function fontsThen() { loadFonts(usedFonts(), function () { bgKey = bgKey; redraw(); }); }
    function updBar() {
      if (!bar) return; var u = q(bar, '[data-bar="undo"]'), r = q(bar, '[data-bar="redo"]');
      if (u) u.disabled = hpos <= 0; if (r) r.disabled = hpos >= hist.length - 1;
    }
    /* ---- éléments */
    function addEl(el) { S.els.push(el); sel = el.id; if (tab === 'tpl' || tab === 'bg' || tab === 'fmt' || tab === 'prj') tab = 'set'; fontsThen(); push(); renderPanel(); redraw(); }
    function inkNow() { return inkOnBg(S.bg); }
    function addText(key) {
      var p = TXT_PRESETS[key], n = S.els.length;
      addEl(newText({ txt: tr(p.key), f: p.f, b: p.b, sz: p.sz, col: inkNow(), y: clamp(0.3 + (n % 5) * 0.1, 0.1, 0.9), w: key === 'price' ? 0.5 : 0.84, up: key === 'cta' }));
    }
    function addIdea(id) { addEl(newText({ txt: tr('id_' + id), f: 'lora', b: false, sz: 5.2, col: inkNow(), y: 0.5, w: 0.8, lh: 135 })); }
    function addShape(kind) { var d = dims(S), r = d[0] / d[1]; addEl(newShape({ kind: kind, w: 0.3, h: 0.3 * r, col: '#f2c94c', x: 0.5, y: 0.5 })); }
    function addImage(file) {
      fileToImage(file, function (img, data) {
        if (!img) { ctx.toast(ctx.t('unavailable')); return; }
        var iid = uid(); imgs[iid] = img; srcs[iid] = data; addEl(newImg(iid, { w: 0.6 }));
      });
    }
    function dupEl(el) { var cp = JSON.parse(JSON.stringify(el)); cp.id = uid(); cp.x = clamp(cp.x + 0.03, 0, 1); cp.y = clamp(cp.y + 0.03, 0, 1); cp.lock = false; var i = S.els.indexOf(el); S.els.splice(i + 1, 0, cp); sel = cp.id; push(); renderPanel(); redraw(); }
    function delEl(el) { var i = S.els.indexOf(el); if (i < 0) return; S.els.splice(i, 1); if (sel === el.id) sel = null; push(); renderPanel(); redraw(); }
    function moveZ(el, dir) { var i = S.els.indexOf(el), j = dir === 'front' ? S.els.length - 1 : dir === 'back' ? 0 : i + dir; if (j < 0 || j >= S.els.length || j === i) return; S.els.splice(i, 1); S.els.splice(j, 0, el); push(); renderPanel(); redraw(); }
    function alignEl(el, where) {
      var g = geo(el), m = Math.min(g.W, g.H) * 0.05;
      if (where === 'top') el.y = (g.h / 2 + m) / g.H; else if (where === 'bottom') el.y = 1 - (g.h / 2 + m) / g.H; else if (where === 'middle') el.y = 0.5;
      else if (where === 'left') el.x = (g.w / 2 + m) / g.W; else if (where === 'right') el.x = 1 - (g.w / 2 + m) / g.W; else el.x = 0.5;
      push(); renderPanel(); redraw();
    }
    /* ---- Modèles officiels (publiés par l'administrateur) */
    function offOk() { try { return !!(ctx.call && ctx.getUser && ctx.getUser()); } catch (e) { return false; } }
    function startOfficial(force) {
      if (!offOk()) { off.st = 'none'; return; }
      if (off.st === 'load' || (off.st === 'ok' && !force)) return;
      off.st = 'load';
      var pr; try { pr = ctx.call('tpl_lib', { op: 'list' }); } catch (e) { pr = Promise.reject(e); }
      pr.then(function (j) {
        off.list = (j && j.templates) || []; off.admin = !!(j && j.admin); off.st = 'ok';
      }, function () { off.st = 'err'; }).then(function () { if (host.isConnected && (tab === 'tpl' || tab === 'prj')) renderPanel(); });
    }
    function offHtml() {
      var h = '';
      if (off.st === 'none') return '';
      var rows = off.list.filter(function (t) { return tplCat === 'all' || t.cat === tplCat; });
      if (off.st === 'ok' && !rows.length) return '';
      h += '<h4 class="ds-offh">' + esc(tr('tp_off')) + '</h4>';
      if (off.st === 'load' || off.st === 'idle') return h + '<p class="ds-note">' + esc(tr('tp_off_load')) + '</p>';
      if (off.st === 'err') return h + '<p class="ds-note">' + esc(tr('tp_off_err')) + '</p>';
      return h + '<div class="ds-tpls">' + rows.map(function (t) { return '<button type="button" data-otpl="' + esc(t.id) + '"><img alt="" loading="lazy" src="' + esc(t.thumb) + '">' + esc(t.title) + '</button>'; }).join('') + '</div>';
    }
    function tplPanelHtml() {
      var list = TPLS.filter(function (id) { return id === 'blank' || tplCat === 'all' || TPL_META[id] === tplCat; });
      return '<div class="ds-tags">' + TPL_CATS.map(function (c) { return '<button type="button" data-tcat="' + c + '" class="' + (c === tplCat ? 'on' : '') + '" aria-pressed="' + (c === tplCat) + '">' + esc(tr('tpc_' + c)) + '</button>'; }).join('') + '</div>' +
        offHtml() +
        '<div class="ds-tpls">' + list.map(function (id) { return '<button type="button" data-tpl="' + id + '"><canvas width="150" height="150" data-tpt="' + (id === 'blank' ? 'hi' : id) + '"' + (id === 'blank' ? ' style="opacity:.25"' : '') + '></canvas>' + esc(tr('tp_' + id)) + '</button>'; }).join('') + '</div>' +
        '<p class="ds-note">' + esc(tr('s_tpl_note')) + '</p>';
    }
    function openOfficial(id, forAdmin) {
      ctx.call('tpl_lib', { op: 'get', id: id }).then(function (j) {
        var t = j && j.template; if (!t) throw new Error('x');
        openProject({ id: 'tpl:' + t.id, name: t.title, json: t.json, imgs: t.imgs || {}, edit: true });
        if (forAdmin) { curTpl = t.id; tplTitle = t.title; tplCatSel = t.cat || 'other'; } else { curTpl = ''; }
      }).catch(function () { ctx.toast(tr('tp_off_fail')); });
    }
    /* ---- espace administrateur : publier le travail en cours comme modèle */
    function fitImg(src, cb, maxPx) {
      var im = new Image();
      im.onload = function () {
        var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, maxPx / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
        var png = /^data:image\/png/.test(src), c = mkCanvas(cw, ch), g = c.getContext('2d');
        if (!png) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cw, ch); }
        g.drawImage(im, 0, 0, cw, ch);
        var out = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.74);
        if (png && out.length > 480000) { var c2 = mkCanvas(cw, ch), g2 = c2.getContext('2d'); g2.fillStyle = '#ffffff'; g2.fillRect(0, 0, cw, ch); g2.drawImage(im, 0, 0, cw, ch); out = c2.toDataURL('image/jpeg', 0.74); }
        if (out.length > 500000 && maxPx > 420) { fitImg(src, cb, Math.round(maxPx * 0.7)); return; }
        cb(out.length <= 520000 ? out : null);
      };
      im.onerror = function () { cb(null); };
      im.src = src;
    }
    function admMsg(t, bad) { var m = q(host, '#ds-amsg'); if (m) { m.textContent = t || ''; m.style.color = bad ? '#b3303f' : ''; } }
    function loadAdminList() {
      if (!off.admin) return;
      ctx.call('tpl_admin', { op: 'list' }).then(function (j) { admList = (j && j.templates) || []; paintAdminList(); }, function (e) { admMsg(String((e && e.message) || ''), true); });
    }
    function paintAdminList() {
      var box = q(host, '#ds-alist'); if (!box) return;
      var list = admList;
      box.innerHTML = !list ? '<p class="ds-note">…</p>' : list.length ? list.map(function (r) {
        var pub = r.status === 'published';
        return '<div class="ds-prj"><img alt="" src="' + esc(r.thumb || '') + '"><span>' + esc(r.title) + '<small>' + esc(tr('tpc_' + r.cat)) + ' · ' + esc(tr(pub ? 'ad_pub_s' : 'ad_draft_s')) + '</small></span>' +
          '<button type="button" class="tb-mini" data-adm="open" data-id="' + esc(r.id) + '">' + esc(tr('pj_open')) + '</button>' +
          '<button type="button" class="tb-mini alt" data-adm="toggle" data-id="' + esc(r.id) + '" data-st="' + (pub ? 'draft' : 'published') + '">' + esc(tr(pub ? 'ad_unpub' : 'ad_publish')) + '</button>' +
          '<button type="button" class="tb-mini alt" data-adm="del" data-id="' + esc(r.id) + '">' + esc(tr('ad_del')) + '</button></div>';
      }).join('') : '<p class="ds-note">' + esc(tr('ad_none')) + '</p>';
    }
    function adminPanelHtml() {
      if (!off.admin) return '';
      return '<div class="tb-card ds-adm"><h4>' + esc(tr('ad_title')) + '</h4><p class="ds-note">' + esc(tr('ad_hint')) + '</p>' +
        (curTpl ? '<p class="ds-note"><b>' + esc(tr('ad_editing')) + '</b></p>' : '') +
        '<div class="mp-field"><label for="ds-at">' + esc(tr('ad_name')) + '</label><input id="ds-at" class="text-input" type="text" maxlength="60" value="' + esc(tplTitle) + '"></div>' +
        '<label class="ds-lbl">' + esc(tr('ad_cat')) + '</label><div class="ds-tags">' + ['social', 'biz', 'event', 'edu', 'card', 'other'].map(function (c) { return '<button type="button" data-acat="' + c + '" class="' + (c === tplCatSel ? 'on' : '') + '">' + esc(tr('tpc_' + c)) + '</button>'; }).join('') + '</div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" data-adm="pub">' + esc(tr(curTpl ? 'ad_update' : 'ad_publish')) + '</button><button type="button" class="btn btn-outline" data-adm="draft">' + esc(tr('ad_draft')) + '</button>' + (curTpl ? '<button type="button" class="btn btn-outline" data-adm="new">' + esc(tr('ad_new')) + '</button>' : '') + '</div>' +
        '<p class="ds-note" id="ds-amsg" aria-live="polite"></p>' +
        '<h4>' + esc(tr('ad_list')) + '</h4><div id="ds-alist"></div></div>';
    }
    function adminPublish(status) {
      if (admBusy) return;
      var inp = q(host, '#ds-at'); if (inp) tplTitle = inp.value;
      var title = String(tplTitle || '').trim();
      if (title.length < 2) { admMsg(tr('ad_name'), true); if (inp) inp.focus(); return; }
      if (!S.els.length) { admMsg(tr('pj_none'), true); return; }
      admBusy = true; admMsg(tr('ad_wait'));
      var need = []; S.els.forEach(function (e) { if (e.t === 'img' && srcs[e.iid] && need.indexOf(e.iid) < 0) need.push(e.iid); }); if (S.bg.img && srcs.bg) need.push('bg');
      var out = {}, left = need.length, bad = false;
      function finish() {
        var total = 0; Object.keys(out).forEach(function (k) { total += out[k].length; });
        if (bad || total > 690000) { admBusy = false; admMsg(bad ? tr('s_ph_fail') : tr('ad_name') + ' — images', true); return; }
        loadFonts(usedFonts(), function () {
          var d = dims(S), tw = 260, th = Math.round(tw * d[1] / d[0]), tc = mkCanvas(tw, th);
          drawScene(tc.getContext('2d'), tw, th, S, imgs, null);
          var thumb = tc.toDataURL('image/jpeg', 0.72);
          ctx.call('tpl_admin', { op: 'save', id: curTpl || undefined, title: title, cat: tplCatSel, status: status, json: snapOf(S), imgs: out, thumb: thumb }).then(function (j) {
            admBusy = false; curTpl = (j && j.id) || curTpl; off.st = 'idle'; admList = null;
            if (tab === 'prj') { renderPanel(); } startOfficial(true);
            ctx.toast(tr(status === 'published' ? 'ad_saved' : 'ad_saved_d'), 'success');
          }, function (e) { admBusy = false; admMsg(String((e && e.message) || ''), true); });
        });
      }
      if (!left) { finish(); return; }
      need.forEach(function (k) { fitImg(srcs[k], function (r) { if (r) out[k] = r; else bad = true; if (--left === 0) finish(); }, 900); });
    }
    function adminAct(act, id, st) {
      if (act === 'open') { openOfficial(id, true); return; }
      if (act === 'toggle') { ctx.call('tpl_admin', { op: 'status', id: id, status: st }).then(function () { admList = null; off.st = 'idle'; renderPanel(); startOfficial(true); }, function (e) { admMsg(String((e && e.message) || ''), true); }); return; }
      if (act === 'del') {
        var go = true; try { go = window.confirm(tr('ad_confirm')); } catch (e) { go = true; }
        if (!go) return;
        ctx.call('tpl_admin', { op: 'delete', id: id }).then(function () { if (curTpl === id) { curTpl = ''; } admList = null; off.st = 'idle'; renderPanel(); startOfficial(true); ctx.toast(tr('ad_deleted'), 'success'); }, function (e) { admMsg(String((e && e.message) || ''), true); });
      }
    }
    function applyTpl(id) {
      var t = buildTpl(id); if (t.fm) S.fm = t.fm;
      S.bg = bgClean(t.bg || PRESETS[t.bgi]); S.bgi = t.bg ? -1 : t.bgi; S.dc = t.dc; S.dcc = t.dcc; S.els = t.els; sel = null; bgKey = '';
      fontsThen(); push(); renderPanel(); redraw();
    }
    function fixContrast() {
      var base = S.bg.tx === 'none' ? mix(S.bg.c1, S.bg.k === 'solid' ? S.bg.c1 : S.bg.c2, 0.5) : S.bg.c1;
      if (S.bg.img) return;
      S.els.forEach(function (e) { if (e.t === 'text' && Math.abs(lum(e.col) - lum(base)) < 0.32) e.col = inkFor(base); });
    }
    function setBgPreset(i) { var keep = S.bg.img, ov = S.bg.ov, z = S.bg.z; S.bg = bgClean(PRESETS[i]); S.bgi = i; if (keep) { S.bg.img = keep; S.bg.ov = ov; S.bg.z = z; } fixContrast(); bgKey = ''; push(); renderPanel(); redraw(); }
    /* ---- panneaux */
    function paintPhotos() {
      var box = panel && q(panel, '#ds-phres'); if (!box) return;
      var m = q(panel, '#ds-phmsg'); if (m) m.textContent = ph.msg || '';
      box.innerHTML = (ph.list || []).map(function (it, i) { return '<button type="button" data-ph="use" data-i="' + i + '" aria-label="' + esc(String(it.title).replace(/^File:/, '').replace(/\.[A-Za-z0-9]+$/, '').slice(0, 80)) + '"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(it.thumb) + '"></button>'; }).join('');
      var inp = q(panel, '#ds-phq'); if (inp && inp.value !== ph.q) inp.value = ph.q;
    }
    function runPhotoSearch(term) {
      term = String(term || '').trim(); if (!term || ph.busy) return;
      ph.q = term; ph.busy = true; ph.msg = tr('s_ph_wait'); ph.list = []; paintPhotos();
      photoSearch(term, function (list) {
        ph.busy = false; if (list === null) { ph.msg = tr('s_ph_err'); ph.list = []; } else { ph.list = list; ph.msg = list.length ? '' : tr('s_ph_none'); }
        if (host.isConnected) paintPhotos();
      });
    }
    function usePhoto(i) {
      var it = ph.list && ph.list[i]; if (!it || ph.busy) return;
      ph.busy = true; ph.msg = tr('s_ph_loading'); paintPhotos();
      photoFull(it.title, function (img, data) {
        ph.busy = false; if (!host.isConnected) return;
        if (!img) { ph.msg = tr('s_ph_fail'); paintPhotos(); return; }
        ph.msg = '';
        if (ph.mode === 'img') { var iid = uid(); imgs[iid] = img; srcs[iid] = data; addEl(newImg(iid, { w: 0.7 })); }
        else { imgs.bg = img; srcs.bg = data; bgImgVer++; S.bg.img = img; S.bg.ov = S.bg.ov || 25; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); }
        paintPhotos();
      });
    }
    function setScene(id) {
      if (id === 'none') { S.bg.sc = 'none'; }
      else {
        var d = SC_BY[id]; if (!d) return;
        S.bg.sc = id; S.bg.sd = 0; S.bg.k = 'lin'; S.bg.tx = 'none'; S.bg.p = 'none'; S.bg.fx = 'none'; S.bg.c1 = d[1]; S.bg.c2 = d[2]; S.bg.c3 = d[3];
      }
      S.bgi = -1; fixContrast(); bgKey = ''; push(); renderPanel(); redraw();
    }
    function paintThumbs() {
      qa(panel, 'canvas[data-bgst]').forEach(function (c) { try { var d = SC_BY[c.getAttribute('data-bgst')]; drawBg(c.getContext('2d'), c.width, c.height, bgClean({ k: 'lin', c1: d[1], c2: d[2], c3: d[3], sc: d[0], sd: 0 })); } catch (e) { /* ignore */ } });
      qa(panel, 'canvas[data-bgt]').forEach(function (c) { try { drawBg(c.getContext('2d'), 72, 72, bgClean(PRESETS[+c.getAttribute('data-bgt')])); } catch (e) { /* ignore */ } });
      qa(panel, 'canvas[data-tpt]').forEach(function (c) {
        try {
          var t = buildTpl(c.getAttribute('data-tpt')), f = FM[t.fm || S.fm] || FM.ig_post, w = c.width, h = Math.round(w * f[4] / f[3]); c.height = h;
          drawScene(c.getContext('2d'), w, h, { bg: bgClean(t.bg || PRESETS[t.bgi]), dc: t.dc, dcc: t.dcc, els: t.els }, imgs, null);
        } catch (e) { /* ignore */ }
      });
    }
    function tabsList() { return simple ? ['set', 'bg', 'fmt'] : ['tpl', 'fmt', 'bg', 'els', 'set', 'prj']; }
    function renderTabs() {
      var t = q(host, '.ds-tabs'); if (!t) return;
      t.innerHTML = tabsList().map(function (k) { return '<button type="button" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '" aria-pressed="' + (k === tab) + '">' + esc(tr('t_' + k)) + '</button>'; }).join('');
    }
    function renderPanel() {
      if (!panel) return; panelDirty = false; renderTabs();
      var html = '';
      if (tab === 'tpl') { if (off.st === 'idle') startOfficial(false); html = tplPanelHtml(); }
      else if (tab === 'fmt') html = fmtPanelHtml(S, qual);
      else if (tab === 'bg') html = bgPanelHtml(S, ph);
      else if (tab === 'els') html = elsPanelHtml(S, sel, ideaCat);
      else if (tab === 'set') html = setPanelHtml(S, selEl(), cat, simple);
      else if (tab === 'prj') html = '<div class="mp-field"><label for="ds-pn">' + esc(tr('pj_name')) + '</label><div class="tb-add"><input id="ds-pn" class="text-input" type="text" maxlength="40" value="' + esc(projName) + '"><button type="button" class="tb-mini" data-prj="save">' + esc(tr('pj_save')) + '</button></div></div><div id="ds-plist"><p class="ds-note">…</p></div>' + adminPanelHtml();
      panel.innerHTML = html;
      if (tab === 'bg' || tab === 'tpl') paintThumbs();
      if (tab === 'bg') paintPhotos();
      if (tab === 'set' && selEl() && selEl().t === 'text') loadCat(cat);
      if (tab === 'prj') { listProjects(); if (off.st === 'idle') startOfficial(false); if (off.admin) { if (admList) paintAdminList(); else loadAdminList(); } }
    }
    function loadCat(c) {
      var bad = 0, left = 0;
      FONTS.filter(function (f) { return f.c === c; }).forEach(function (f) { left++; loadFont(f, function (ok) { if (!ok) bad++; if (--left === 0) { var n = panel && q(panel, '[data-fnote]'); if (n) n.hidden = !bad; } redraw(); }); });
    }
    function listProjects() {
      dbList(function (list) {
        var box = q(host, '#ds-plist'); if (!box) return;
        box.innerHTML = list.length ? list.map(function (r) { return '<div class="ds-prj"><img alt="" src="' + (r.thumb || '') + '"><span>' + esc(r.name || '—') + '<small>' + esc(new Date(r.ts).toLocaleString(ctx.lang === 'ln' ? 'fr-FR' : ctx.lang === 'sw' ? 'en-GB' : ctx.lang)) + '</small></span><button type="button" class="tb-mini" data-prj="open" data-id="' + esc(r.id) + '">' + esc(tr('pj_open')) + '</button><button type="button" class="tb-mini alt" data-prj="del" data-id="' + esc(r.id) + '">' + esc(tr('l_del')) + '</button></div>'; }).join('') : '<p class="ds-note">' + esc(tr('pj_none')) + '</p>';
      });
    }
    function saveProject() {
      var inp = q(host, '#ds-pn'), name = (inp && inp.value.trim()) || tr('pj_untitled'); projName = name;
      var d = dims(S), tw = 200, th = Math.round(tw * d[1] / d[0]), t = mkCanvas(tw, th);
      drawScene(t.getContext('2d'), tw, th, S, imgs, null);
      var id = curPrj || 'p:' + uid(); curPrj = id;
      dbPut({ id: id, name: name, ts: Date.now(), json: snapOf(S), imgs: srcs, thumb: t.toDataURL('image/jpeg', 0.7) }, function (ok) { ctx.toast(ok ? tr('pj_saved') : ctx.t('unavailable'), ok ? 'success' : undefined); listProjects(); });
    }
    function openProject(rec) {
      if (!rec) return;
      try {
        var n = fromSnap(rec.json); srcs = rec.imgs || {}; imgs = {}; var ids = Object.keys(srcs), left = ids.length;
        function go() { S = n; if (n.bgHas) S.bg.img = imgs.bg || null; sel = null; bgKey = ''; bgImgVer++; curPrj = rec.id.indexOf('p:') === 0 ? rec.id : ''; projName = rec.edit ? '' : (rec.name || ''); tab = simple ? 'set' : 'tpl'; if (rec.edit) { var ft = S.els.filter(function (x) { return x.t === 'text'; })[0]; if (ft) sel = ft.id; tab = 'set'; } hist = []; hpos = -1; fontsThen(); push(); renderPanel(); redraw(); }
        if (!left) go(); else ids.forEach(function (i) { dataUrlToImage(srcs[i], function (im) { if (im) imgs[i] = im; if (--left === 0) go(); }); });
      } catch (e) { ctx.toast(ctx.t('unavailable')); }
    }
    /* ---- export */
    /* Haute définition : x2, réduite si l'image devient trop grande pour un téléphone (4096 px de côté, 16 millions de pixels). */
    function exportScale(d) { var k = qual === 1 ? 1 : 2; k = Math.min(k, 4096 / Math.max(d[0], d[1]), Math.sqrt(16000000 / (d[0] * d[1]))); return Math.max(1, Math.floor(k * 100) / 100); }
    function renderOut(type, cb) {
      loadFonts(usedFonts(), function () {
        var d = dims(S), k = exportScale(d), c = mkCanvas(d[0] * k, d[1] * k), g = c.getContext('2d');
        g.scale(k, k); drawScene(g, d[0], d[1], S, imgs, null);
        c.toBlob(function (blob) { cb(blob, d, k); }, type === 'png' ? 'image/png' : 'image/jpeg', 0.96);
      });
    }
    function fileBase() { return (simple ? 'coeurnoh-bio-' : 'coeurnoh-affiche-') + S.fm; }
    /* Copie l'image dans le presse-papiers (garde exactement les couleurs et les polices). */
    function copyImage(blob) {
      var okc = false;
      try { okc = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem); } catch (e) { okc = false; }
      if (!okc) { ctx.toast(tr('o_copy_fail')); return; }
      navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]).then(function () { ctx.toast(tr('o_copied_img'), 'success'); }, function () { ctx.toast(tr('o_copy_fail')); });
    }
    /* Copie le texte en HTML avec ses couleurs : fonctionne dans Gmail, Word, Notes ; pas dans un message WhatsApp, Facebook ou Instagram. */
    function richHtml() {
      var parts = S.els.filter(function (x) { return x.t === 'text' && String(x.txt).trim() && !x.hide; }).map(function (x) {
        var f = font(x.f), t = x.up ? String(x.txt).toUpperCase() : String(x.txt);
        var st = 'margin:0 0 .7em;color:' + (x.col || '#000000') + ';font-family:\'' + f.fam + '\',' + f.fb + ';font-weight:' + (x.b ? 700 : 400) + ';font-style:' + (x.i ? 'italic' : 'normal') + ';text-align:' + (x.al === 'l' ? 'left' : x.al === 'r' ? 'right' : 'center') + ';font-size:' + Math.max(12, Math.round(x.sz * 2.2)) + 'px;line-height:1.25' + (x.hl ? ';background:' + x.hl : '');
        return '<p style="' + st + '">' + esc(t).replace(/\n/g, '<br>') + '</p>';
      });
      return '<div>' + parts.join('') + '</div>';
    }
    function copyRich(btn) {
      var plain = S.els.filter(function (x) { return x.t === 'text'; }).map(function (x) { return x.txt; }).join('\n\n'), html = richHtml(), okc = false;
      try { okc = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem); } catch (e) { okc = false; }
      if (!okc) { H.copy(plain, btn); ctx.toast(tr('o_copy_fail')); return; }
      navigator.clipboard.write([new window.ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]).then(function () { ctx.toast(tr('o_copied_rich'), 'success'); }, function () { H.copy(plain, btn); ctx.toast(tr('o_copy_fail')); });
    }
    function doExport(kind) {
      var msg = q(host, '#ds-msg'); if (msg) msg.textContent = tr('s_wait');
      renderOut(kind === 'png' || kind === 'share' || kind === 'copyimg' ? 'png' : 'jpg', function (blob, d, k) {
        if (msg) msg.textContent = '';
        if (!blob) { ctx.toast(ctx.t('unavailable')); return; }
        if (kind === 'pdf') {
          var fr = new FileReader(); fr.onload = function () { H.saveBlob(pdfFromJpeg(new Uint8Array(fr.result), Math.round(d[0] * k), Math.round(d[1] * k), (FM[S.fm] || FM.ig_post)[5] * k), fileBase() + '.pdf'); }; fr.readAsArrayBuffer(blob);
        } else if (kind === 'share') H.shareBlob(blob, fileBase() + '.png');
        else if (kind === 'copyimg') copyImage(blob);
        else H.saveBlob(blob, fileBase() + (kind === 'png' ? '.png' : '.jpg'));
      });
    }
    /* ---- pointeur : sélection, déplacement avec repères magnétiques, taille, rotation */
    function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
    function hit(p) {
      for (var i = S.els.length - 1; i >= 0; i--) {
        var el = S.els[i]; if (el.hide) continue;
        var g = geo(el), a = rotPt(p.x - g.cx, p.y - g.cy, -g.rot), pad = 14 * kk();
        if (Math.abs(a.x) <= g.w / 2 + pad && Math.abs(a.y) <= g.h / 2 + pad) return el;
      }
      return null;
    }
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function onDown(e) {
      var p = pt(e), el = selEl(), hd, mode = '';
      if (el && !el.lock) { hd = handles(el); var tol = 22 * hd.k; if (dist(p, hd.rot) < tol) mode = 'rot'; else if (dist(p, hd.scale) < tol) mode = 'scale'; }
      if (!mode) {
        el = hit(p);
        if (!el) { if (sel) { sel = null; renderPanel(); redraw(); } return; }
        if (sel !== el.id || tab === 'tpl' || tab === 'fmt' || tab === 'prj') { sel = el.id; if (tab === 'tpl' || tab === 'fmt' || tab === 'prj') tab = 'set'; if (tab === 'set' || tab === 'els') renderPanel(); }
        mode = el.lock ? '' : 'move';
      }
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      if (!mode) { redraw(); return; }
      var g = geo(el); drag = { mode: mode, el: el, p0: p, x0: el.x, y0: el.y, sz0: el.sz, w0: el.w, h0: el.h, rot0: el.rot || 0, d0: Math.max(1, dist(p, { x: g.cx, y: g.cy })), moved: false };
      redraw();
    }
    function onMove(e) {
      if (!drag) return; e.preventDefault();
      var p = pt(e), el = drag.el, g = geo(el), W = g.W, Hh = g.H;
      if (drag.mode === 'move') {
        var nx = drag.x0 + (p.x - drag.p0.x) / W, ny = drag.y0 + (p.y - drag.p0.y) / Hh, th = 0.012; guides = [];
        var xs = [0.5], ys = [0.5]; S.els.forEach(function (o2) { if (o2 !== el && !o2.hide) { xs.push(o2.x); ys.push(o2.y); } });
        var bx = null, by = null; xs.forEach(function (v) { if (Math.abs(nx - v) < th && (bx === null || Math.abs(nx - v) < Math.abs(nx - bx))) bx = v; }); ys.forEach(function (v) { if (Math.abs(ny - v) < th && (by === null || Math.abs(ny - v) < Math.abs(ny - by))) by = v; });
        if (bx !== null) { nx = bx; guides.push({ t: 'v', p: bx }); } if (by !== null) { ny = by; guides.push({ t: 'h', p: by }); }
        el.x = clamp(nx, -0.2, 1.2); el.y = clamp(ny, -0.2, 1.2);
      } else if (drag.mode === 'scale') {
        var f = clamp(dist(p, { x: g.cx, y: g.cy }) / drag.d0, 0.1, 8);
        if (el.t === 'text') { el.sz = clamp(drag.sz0 * f, 1, 80); el.w = clamp(drag.w0 * f, 0.08, 1.6); } else if (el.t === 'img') el.w = clamp(drag.w0 * f, 0.04, 2); else { el.w = clamp(drag.w0 * f, 0.02, 2); el.h = clamp(drag.h0 * f, 0.01, 2); }
      } else if (drag.mode === 'rot') {
        var ang = Math.atan2(p.y - g.cy, p.x - g.cx) * 180 / PI + 90; if (ang > 180) ang -= 360;
        var nr = Math.round(ang / 15) * 15; el.rot = Math.abs(ang - nr) < 4 ? nr : Math.round(ang);
      }
      drag.moved = true; redraw();
    }
    function onUp() {
      if (!drag) return; var m = drag.moved; drag = null; guides = [];
      if (m) { push(); if (tab === 'set') renderPanel(); }
      redraw();
    }
    /* ---- événements du panneau */
    function setPath(el, k, v) { if (k.indexOf('crop.') === 0) { el.crop = el.crop || {}; el.crop[k.slice(5)] = v; } else el[k] = v; }
    function onInput(e) {
      var t = e.target, k = t.getAttribute && t.getAttribute('data-k'), kc = t.getAttribute && t.getAttribute('data-kc');
      var el = selEl();
      if (t.id === 'ds-at') { tplTitle = t.value; return; }
      if (t.hasAttribute && t.hasAttribute('data-ktxt') && el) { el.txt = t.value; redraw(); return; }
      if (k) {
        var sc = +t.getAttribute('data-sc') || 1, v = +t.value / sc, lab = q(host, '[data-vl="' + k + '"]');
        if (lab) lab.textContent = (Math.round(+t.value * 10) / 10) + (t.getAttribute('data-unit') || '');
        if (k.indexOf('bg.') === 0) { S.bg[k.slice(3)] = v; S.bgi = -1; } else if (el) setPath(el, k, v);
        redraw(); return;
      }
      if (kc) { if (kc.indexOf('bg.') === 0) { S.bg[kc.slice(3)] = t.value; S.bgi = -1; } else if (kc === 'dcc') S.dcc = t.value; else if (el) el[kc] = t.value; redraw(); }
    }
    function onChange(e) {
      var t = e.target;
      if (t.hasAttribute('data-ktxt') || t.hasAttribute('data-k') || t.hasAttribute('data-kc')) { push(); return; }
      if (t.hasAttribute('data-kb')) {
        var el = selEl(), k = t.getAttribute('data-kb'); if (!el) return;
        if (k === 'grad') el.col2 = t.checked ? (el.col2 || '#f2c94c') : '';
        else if (k === 'hlon') { el.hl = t.checked ? (el.hl || '#ffd400') : ''; if (t.checked && Math.abs(lum(el.col) - lum(el.hl)) < 0.35) el.col = inkFor(el.hl); }
        else if (k === 'glon') el.gl = t.checked ? (el.gl || '#ff2d95') : '';
        else if (k === 'lshon') el.lsh = t.checked ? (el.lsh || '#14263f') : '';
        else el[k] = t.checked;
        push(); renderPanel(); redraw(); return;
      }
      if (t.hasAttribute('data-fm')) { S.fm = t.value; push(); renderPanel(); redraw(); return; }
      if (t.hasAttribute('data-cw') || t.hasAttribute('data-ch')) { S.cw = clamp(q(host, '[data-cw]').value, 200, 4000); S.ch = clamp(q(host, '[data-ch]').value, 200, 4000); push(); renderPanel(); redraw(); return; }
      if (t.hasAttribute('data-bgph') && t.files && t.files[0]) {
        fileToImage(t.files[0], function (img, data) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } imgs.bg = img; srcs.bg = data; bgImgVer++; S.bg.img = img; S.bg.ov = S.bg.ov || 25; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); });
        return;
      }
      if (t.hasAttribute('data-addimg') && t.files && t.files[0]) { addImage(t.files[0]); t.value = ''; }
    }
    function onClick(e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      var a, el = selEl();
      if ((a = b.getAttribute('data-bar'))) { if (a === 'undo') undo(); else if (a === 'redo') redo(); else if (a === 'new') { applyTpl(simple ? 'blank' : 'blank'); if (simple) { S.els = [newText({ txt: tr('ph_bio'), f: 'lora', b: true, sz: 7.5, col: inkNow(), w: 0.82 })]; sel = S.els[0].id; push(); renderPanel(); redraw(); } } return; }
      if ((a = b.getAttribute('data-tab'))) { tab = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-tpl'))) { applyTpl(a); return; }
      if ((a = b.getAttribute('data-tcat'))) { tplCat = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-qual'))) { qual = a === '1' ? 1 : 2; renderPanel(); return; }
      if ((a = b.getAttribute('data-otpl'))) { openOfficial(a, false); return; }
      if ((a = b.getAttribute('data-acat'))) { var ti = q(host, '#ds-at'); if (ti) tplTitle = ti.value; tplCatSel = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-adm'))) {
        if (a === 'pub') adminPublish('published'); else if (a === 'draft') adminPublish('draft');
        else if (a === 'new') { curTpl = ''; tplTitle = ''; renderPanel(); }
        else adminAct(a, b.getAttribute('data-id'), b.getAttribute('data-st'));
        return;
      }
      if ((a = b.getAttribute('data-bgp'))) { setBgPreset(+a); return; }
      if ((a = b.getAttribute('data-bgsc'))) { setScene(a); return; }
      if ((a = b.getAttribute('data-bgpal'))) { var pl = PALS[+a]; if (pl) { S.bg.c1 = pl[1]; S.bg.c2 = pl[2]; S.bg.c3 = pl[3]; S.bgi = -1; fixContrast(); bgKey = ''; push(); renderPanel(); redraw(); } return; }
      if (b.getAttribute('data-bgvar')) { S.bg.sd = ((S.bg.sd | 0) + 1) % 100; bgKey = ''; push(); redraw(); return; }
      if ((a = b.getAttribute('data-ph'))) {
        if (a === 'go') { var pq = q(panel, '#ds-phq'); runPhotoSearch(pq && pq.value); }
        else if (a === 'chip') { var pq2 = q(panel, '#ds-phq'); if (pq2) pq2.value = b.getAttribute('data-q'); runPhotoSearch(b.getAttribute('data-q')); }
        else if (a === 'use') usePhoto(+b.getAttribute('data-i'));
        else if (a === 'mode') { ph.mode = b.getAttribute('data-v') === 'img' ? 'img' : 'bg'; renderPanel(); }
        return;
      }
      if ((a = b.getAttribute('data-bgk'))) { S.bg.k = a; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-bgtx'))) { S.bg.tx = a; S.bgi = -1; if (a !== 'none' && !S.bg.ti) S.bg.ti = 70; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-bgpat'))) { S.bg.p = a; S.bgi = -1; if (a !== 'none' && !S.bg.po) S.bg.po = 8; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-bgfx'))) { S.bg.fx = a; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if (b.getAttribute('data-bgrm')) { S.bg.img = null; delete imgs.bg; delete srcs.bg; S.bg.ov = 0; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-dc'))) { S.dc = a; if (a !== 'none' && !S.dcc) S.dcc = inkNow(); push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-grid'))) { S.grid = a; renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-add'))) { if (a === 'text') addText('text'); else if (a === 'img') { var fi = q(host, '[data-addimg]'); if (fi) fi.click(); } else { var sh = q(host, '[data-shapes]'); if (sh) sh.hidden = !sh.hidden; } return; }
      if ((a = b.getAttribute('data-shape'))) { addShape(a); return; }
      if ((a = b.getAttribute('data-preset'))) { addText(a); return; }
      if ((a = b.getAttribute('data-idc'))) { ideaCat = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-idea'))) { addIdea(a); return; }
      if ((a = b.getAttribute('data-lay'))) {
        var le = getEl(b.getAttribute('data-id')); if (!le) return;
        if (a === 'select') { sel = le.id; tab = 'set'; renderPanel(); redraw(); } else if (a === 'up') moveZ(le, 1); else if (a === 'down') moveZ(le, -1);
        else if (a === 'hide') { le.hide = !le.hide; push(); renderPanel(); redraw(); } else if (a === 'lock') { le.lock = !le.lock; push(); renderPanel(); redraw(); } else if (a === 'dup') dupEl(le); else if (a === 'del') delEl(le);
        return;
      }
      if ((a = b.getAttribute('data-act')) && el) { if (a === 'front' || a === 'back') moveZ(el, a); else if (a === 'dup') dupEl(el); else if (a === 'del') delEl(el); else if (a === 'lock') { el.lock = !el.lock; push(); renderPanel(); redraw(); } return; }
      if ((a = b.getAttribute('data-al')) && el) { alignEl(el, a); return; }
      if ((a = b.getAttribute('data-rot')) !== null && el) { el.rot = +a; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-flip')) && el) { el.flip = el.flip === a ? '' : a; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-tfx')) && el && el.t === 'text') { applyTxtFx(el, a); if (el.hl && Math.abs(lum(el.col) - lum(el.hl)) < 0.35) el.col = inkFor(el.hl); push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-tg')) && el) { el[a] = !el[a]; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-ks')) && el) { el[a] = b.getAttribute('data-v'); push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-sw')) && el) { el[a] = b.getAttribute('data-v'); if (a === 'hl' && Math.abs(lum(el.col) - lum(el.hl)) < 0.35) el.col = inkFor(el.hl); push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-fcat'))) { cat = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-font')) && el) { el.f = a; var f = font(a); loadFont(f, function () { redraw(); }); push(); qa(panel, '.ds-fonts button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-font') === a); }); redraw(); return; }
      if ((a = b.getAttribute('data-prj'))) {
        if (a === 'save') saveProject(); else if (a === 'open') dbGet(b.getAttribute('data-id'), openProject); else if (a === 'del') dbDel(b.getAttribute('data-id'), listProjects);
        return;
      }
      if ((a = b.getAttribute('data-out'))) {
        if (a === 'copyrich') { copyRich(b); return; }
        if (a === 'copy') { var te = S.els.filter(function (x) { return x.t === 'text'; }).map(function (x) { return x.txt; }).join('\n\n'); H.copy(te, b); } else doExport(a);
      }
    }
    /* ---- squelette */
    host.innerHTML =
      '<div class="ds-bar" data-bar-row><button type="button" class="ds-ib" data-bar="undo" disabled>' + ic('undo') + esc(tr('b_undo')) + '</button><button type="button" class="ds-ib" data-bar="redo" disabled>' + ic('redo') + esc(tr('b_redo')) + '</button><button type="button" class="ds-ib" data-bar="new">' + ic('plus') + esc(tr('b_new')) + '</button></div>' +
      '<div class="ds-stage"><canvas id="ds-cv" role="img" aria-label="' + esc(tr('s_preview')) + '"></canvas></div>' +
      '<div class="ds-tabs" role="group"></div><div id="ds-panel"></div><p class="mp-hint" id="ds-msg" aria-live="polite"></p>' +
      '<div class="mp-actions"><button type="button" class="btn btn-primary" data-out="png">' + ctx.svg('download', 16) + ' PNG</button><button type="button" class="btn btn-outline" data-out="jpg">' + ctx.svg('download', 16) + ' JPEG</button><button type="button" class="btn btn-outline" data-out="pdf">' + ctx.svg('download', 16) + ' PDF</button></div>' +
      '<div class="mp-actions"><button type="button" class="btn btn-outline" data-out="share">' + ctx.svg('share', 16) + ' ' + esc(ctx.t('share')) + '</button><button type="button" class="btn btn-outline" data-out="copyimg">' + esc(tr('o_copyimg')) + '</button>' + (simple ? '<button type="button" class="btn btn-outline" data-out="copyrich">' + esc(tr('o_copyrich')) + '</button><button type="button" class="btn btn-outline" data-out="copy">' + esc(ctx.t('copy')) + '</button>' : '') + '</div>' + (simple ? '<p class="ds-note">' + esc(tr('o_rich_note')) + '</p>' : '');
    cv = q(host, '#ds-cv'); panel = q(host, '#ds-panel'); bar = q(host, '[data-bar-row]');
    /* L'aperçu reste visible pendant qu'on modifie, juste sous l'en-tête collant de l'écran (hauteur mesurée, pas devinée). */
    (function () {
      var stageEl = cv.parentNode;
      function place() {
        try {
          var sc = host.closest && host.closest('.main-menu-panel');
          var hd = sc && sc.querySelector('.menu-page-header');
          var hh = hd ? Math.round(hd.getBoundingClientRect().height) : 0;
          stageEl.style.top = Math.max(0, Math.min(hh, 140)) + 'px';
        } catch (e) { /* sans en-tête : reste collé en haut */ }
      }
      place();
      if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', place);
      if (typeof setTimeout === 'function') setTimeout(place, 250);
    })();
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    host.addEventListener('input', onInput); host.addEventListener('change', onChange); host.addEventListener('click', onClick);
    host.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'ds-phq') { e.preventDefault(); runPhotoSearch(e.target.value); } });
    renderPanel(); fontsThen(); push(); redraw();
    /* ---- reprise du dernier travail (automatique) */
    dbGet('auto:' + KEY, function (rec) {
      if (touched && hist.length > 1) return;
      if (!rec) { var js = H.store.get('cn_ds_' + KEY, null); if (js) rec = { json: js, imgs: {}, id: 'auto:' + KEY }; }
      if (rec && rec.json && host.isConnected) { try { openProject(rec); } catch (e) { /* ignore */ } }
    });
    return { getState: function () { return S; }, snapshot: function () { return snapOf(S); } };
  }

  /* ================================================================ TEXTES (8 langues : fr | en | es | it | pt | de | sw | ln) */
  var RAW = {
    /* onglets */
    t_tpl: "Modèles|Templates|Plantillas|Modelli|Modelos|Vorlagen|Violezo|Ba modèles",
    t_fmt: "Format|Format|Formato|Formato|Formato|Format|Umbo|Format",
    t_bg: "Fond|Background|Fondo|Sfondo|Fundo|Hintergrund|Mandharinyuma|Fond",
    t_els: "Éléments|Elements|Elementos|Elementi|Elementos|Elemente|Vipengele|Ba éléments",
    t_set: "Réglages|Settings|Ajustes|Impostazioni|Ajustes|Einstellungen|Mipangilio|Ba réglages",
    t_prj: "Projets|Projects|Proyectos|Progetti|Projetos|Projekte|Miradi|Ba projets",
    /* types de texte rapides */
    t_title: "Titre|Title|Título|Titolo|Título|Titel|Kichwa|Titre",
    t_subtitle: "Sous-titre|Subtitle|Subtítulo|Sottotitolo|Subtítulo|Untertitel|Kichwa kidogo|Sous-titre",
    t_text: "Texte|Text|Texto|Testo|Texto|Text|Maandishi|Texte",
    t_slogan: "Slogan|Slogan|Eslogan|Slogan|Slogan|Slogan|Kauli mbiu|Slogan",
    t_quote: "Citation|Quote|Cita|Citazione|Citação|Zitat|Nukuu|Citation",
    t_contact: "Contact|Contact|Contacto|Contatto|Contato|Kontakt|Mawasiliano|Contact",
    t_price: "Prix|Price|Precio|Prezzo|Preço|Preis|Bei|Ntalo",
    t_date: "Date|Date|Fecha|Data|Data|Datum|Tarehe|Date",
    t_cta: "Bouton|Button|Botón|Pulsante|Botão|Button|Kitufe|Bouton",
    t_deco: "Décoration|Decoration|Decoración|Decorazione|Decoração|Dekoration|Mapambo|Décoration",
    /* modèles */
    tp_hi: "Salutation|Greeting|Saludo|Saluto|Saudação|Gruß|Salamu|Mbote",
    tp_quote: "Citation|Quote|Cita|Citazione|Citação|Zitat|Nukuu|Citation",
    tp_promo: "Promotion|Promotion|Promoción|Promozione|Promoção|Aktion|Punguzo|Promotion",
    tp_event: "Événement|Event|Evento|Evento|Evento|Veranstaltung|Tukio|Événement",
    tp_sale: "Soldes|Sale|Rebajas|Saldi|Liquidação|Ausverkauf|Mauzo|Soldes",
    tp_min: "Minimal|Minimal|Minimalista|Minimal|Minimalista|Minimal|Rahisi|Minimal",
    tp_card: "Carte pro|Business card|Tarjeta|Biglietto da visita|Cartão|Visitenkarte|Kadi ya biashara|Carte ya business",
    tp_invite: "Invitation|Invitation|Invitación|Invito|Convite|Einladung|Mwaliko|Invitation",
    tp_blank: "Vierge|Blank|En blanco|Vuoto|Em branco|Leer|Tupu|Mpamba",
    /* formats */
    g_print: "Impression|Print|Impresión|Stampa|Impressão|Druck|Uchapishaji|Impression",
    fm_post: "Publication|Post|Publicación|Post|Publicação|Beitrag|Chapisho|Publication",
    fm_square: "Carré|Square|Cuadrado|Quadrato|Quadrado|Quadrat|Mraba|Carré",
    fm_story: "Story|Story|Historia|Storia|Story|Story|Hadithi|Story",
    fm_reel: "Reel|Reel|Reel|Reel|Reel|Reel|Reel|Reel",
    fm_cover: "Couverture|Cover|Portada|Copertina|Capa|Titelbild|Jalada|Couverture",
    fm_thumb: "Miniature|Thumbnail|Miniatura|Miniatura|Miniatura|Vorschaubild|Picha ndogo|Miniature",
    fm_banner: "Bannière|Banner|Banner|Banner|Banner|Banner|Bango|Bannière",
    fm_pin: "Épingle|Pin|Pin|Pin|Pin|Pin|Pin|Pin",
    fm_status: "Statut|Status|Estado|Stato|Status|Status|Hali|Statut",
    fm_poster: "Affiche A4|Poster A4|Cartel A4|Poster A4|Cartaz A4|Poster A4|Bango A4|Affiche A4",
    fm_poster_a3: "Affiche A3|Poster A3|Cartel A3|Poster A3|Cartaz A3|Poster A3|Bango A3|Affiche A3",
    fm_flyer: "Flyer A5|Flyer A5|Folleto A5|Volantino A5|Folheto A5|Flyer A5|Kipeperushi A5|Flyer A5",
    fm_card: "Carte de visite|Business card|Tarjeta de visita|Biglietto da visita|Cartão de visita|Visitenkarte|Kadi ya biashara|Carte de visite",
    fm_invite: "Invitation|Invitation|Invitación|Invito|Convite|Einladung|Mwaliko|Invitation",
    fm_event: "Affiche d'événement|Event poster|Cartel de evento|Locandina evento|Cartaz de evento|Event-Plakat|Bango la tukio|Affiche ya événement",
    fm_custom: "Taille libre|Custom size|Tamaño libre|Dimensione libera|Tamanho livre|Eigene Größe|Ukubwa wako|Monene ya yo moko",
    /* barre du haut */
    b_undo: "Annuler|Undo|Deshacer|Annulla|Desfazer|Rückgängig|Tendua|Kozongisa",
    b_redo: "Rétablir|Redo|Rehacer|Ripeti|Refazer|Wiederholen|Rudia|Kosala lisusu",
    b_new: "Nouveau|New|Nuevo|Nuovo|Novo|Neu|Mpya|Sika",
    /* ajouter */
    a_text: "Ajouter du texte|Add text|Añadir texto|Aggiungi testo|Adicionar texto|Text hinzufügen|Ongeza maandishi|Tia texte",
    a_image: "Ajouter une image|Add an image|Añadir una imagen|Aggiungi un'immagine|Adicionar uma imagem|Bild hinzufügen|Ongeza picha|Tia elilingi",
    a_shape: "Ajouter une forme|Add a shape|Añadir una forma|Aggiungi una forma|Adicionar uma forma|Form hinzufügen|Ongeza umbo|Tia lolenge",
    a_l: "Gauche|Left|Izquierda|Sinistra|Esquerda|Links|Kushoto|Gauche",
    a_c: "Centre|Center|Centro|Centro|Centro|Mitte|Kati|Centre",
    a_r: "Droite|Right|Derecha|Destra|Direita|Rechts|Kulia|Droite",
    /* placement */
    al_top: "Haut|Top|Arriba|Alto|Topo|Oben|Juu|Likolo",
    al_middle: "Milieu|Middle|Medio|Centro|Meio|Mitte|Katikati|Kati",
    al_bottom: "Bas|Bottom|Abajo|Basso|Base|Unten|Chini|Nse",
    al_left: "Gauche|Left|Izquierda|Sinistra|Esquerda|Links|Kushoto|Gauche",
    al_center: "Centre|Center|Centro|Centro|Centro|Mitte|Kati|Centre",
    al_right: "Droite|Right|Derecha|Destra|Direita|Rechts|Kulia|Droite",
    /* catégories de polices */
    c_sc: "Écriture|Script|Cursiva|Corsivo|Cursiva|Schreibschrift|Mwandiko|Script",
    c_lx: "Luxe|Luxury|Lujo|Lusso|Luxo|Luxus|Anasa|Luxe",
    c_se: "Serif|Serif|Serif|Serif|Serif|Serif|Serif|Serif",
    c_sa: "Sans|Sans|Sans|Sans|Sans|Sans|Sans|Sans",
    c_di: "Titrage|Display|Titulares|Titoli|Títulos|Titel|Vichwa|Titrage",
    c_fu: "Fantaisie|Fun|Divertida|Fantasia|Divertida|Verspielt|Ya kufurahisha|Fantaisie",
    /* décors, lumière, repères */
    d_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Keine|Hakuna|Moko te",
    d_frame: "Cadre|Frame|Marco|Cornice|Moldura|Rahmen|Fremu|Cadre",
    d_double: "Double cadre|Double frame|Marco doble|Doppia cornice|Moldura dupla|Doppelrahmen|Fremu mbili|Double cadre",
    d_corners: "Coins|Corners|Esquinas|Angoli|Cantos|Ecken|Pembe|Ba coins",
    d_bars: "Barres|Bars|Barras|Barre|Barras|Balken|Mistari|Ba barres",
    d_side: "Bande latérale|Side band|Banda lateral|Banda laterale|Faixa lateral|Seitenband|Ukanda wa pembeni|Bande ya cɔtɛ",
    d_circle: "Cercle|Circle|Círculo|Cerchio|Círculo|Kreis|Duara|Cercle",
    f_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Keine|Hakuna|Moko te",
    f_glow: "Halo|Glow|Resplandor|Alone|Brilho|Leuchten|Mwanga|Halo",
    f_rays: "Rayons|Rays|Rayos|Raggi|Raios|Strahlen|Miale|Ba rayons",
    f_flare: "Éclat|Flare|Destello|Bagliore|Clarão|Lichtblitz|Mwako|Éclat",
    f_vignette: "Vignette|Vignette|Viñeta|Vignettatura|Vinheta|Vignette|Pembezoni giza|Vignette",
    f_depth: "Profondeur|Depth|Profundidad|Profondità|Profundidade|Tiefe|Kina|Profondeur",
    gd_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Keine|Hakuna|Moko te",
    gd_thirds: "Tiers|Thirds|Tercios|Terzi|Terços|Drittel|Theluthi|Tiers",
    gd_grid: "Grille|Grid|Cuadrícula|Griglia|Grade|Raster|Gridi|Grille",
    gd_center: "Centre|Center|Centro|Centro|Centro|Mitte|Kati|Centre",
    /* types de fond */
    k_solid: "Uni|Solid|Sólido|Tinta unita|Sólido|Einfarbig|Rangi moja|Langi moko",
    k_lin: "Dégradé|Gradient|Degradado|Sfumatura|Gradiente|Verlauf|Mteremko|Dégradé",
    k_rad: "Radial|Radial|Radial|Radiale|Radial|Radial|Duara|Radial",
    k_mesh: "Aurore|Aurora|Aurora|Aurora|Aurora|Aurora|Aurora|Aurore",
    /* motifs */
    p_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Keine|Hakuna|Moko te",
    p_dots: "Points|Dots|Puntos|Punti|Pontos|Punkte|Vitone|Ba points",
    p_grid: "Grille|Grid|Cuadrícula|Griglia|Grade|Raster|Gridi|Grille",
    p_diag: "Rayures|Stripes|Rayas|Righe|Listras|Streifen|Mistari|Ba rayures",
    p_waves: "Vagues|Waves|Olas|Onde|Ondas|Wellen|Mawimbi|Mbonge",
    p_rings: "Anneaux|Rings|Anillos|Anelli|Anéis|Ringe|Pete|Ba anneaux",
    p_rays: "Rayons|Rays|Rayos|Raggi|Raios|Strahlen|Miale|Ba rayons",
    p_bokeh: "Bokeh|Bokeh|Bokeh|Bokeh|Bokeh|Bokeh|Bokeh|Bokeh",
    p_blobs: "Taches|Blobs|Manchas|Macchie|Manchas|Flecken|Madoa|Ba taches",
    p_tri: "Triangles|Triangles|Triángulos|Triangoli|Triângulos|Dreiecke|Pembetatu|Ba triangles",
    p_hex: "Hexagones|Hexagons|Hexágonos|Esagoni|Hexágonos|Sechsecke|Pembe sita|Ba hexagones",
    /* textures */
    x_none: "Aucune|None|Ninguna|Nessuna|Nenhuma|Keine|Hakuna|Moko te",
    x_paper: "Papier|Paper|Papel|Carta|Papel|Papier|Karatasi|Papier",
    x_crumple: "Papier froissé|Crumpled paper|Papel arrugado|Carta stropicciata|Papel amassado|Zerknittertes Papier|Karatasi iliyokunjwa|Papier froissé",
    x_torn: "Papier déchiré|Torn paper|Papel rasgado|Carta strappata|Papel rasgado|Zerrissenes Papier|Karatasi iliyochanwa|Papier déchiré",
    x_bubble: "Papier bulle|Bubble wrap|Plástico de burbujas|Pluriball|Plástico bolha|Luftpolsterfolie|Karatasi ya viputo|Papier bulle",
    x_linen: "Lin|Linen|Lino|Lino|Linho|Leinen|Kitani|Lin",
    x_marble: "Marbre|Marble|Mármol|Marmo|Mármore|Marmor|Marumaru|Marbre",
    x_gold: "Or|Gold|Oro|Oro|Ouro|Gold|Dhahabu|Wolo",
    x_silver: "Argent|Silver|Plata|Argento|Prata|Silber|Fedha|Palata",
    x_brushed: "Métal brossé|Brushed metal|Metal cepillado|Metallo spazzolato|Metal escovado|Gebürstetes Metall|Chuma kilichosuguliwa|Métal brossé",
    x_grain: "Grain|Grain|Grano|Grana|Grão|Körnung|Chembe|Grain",
    /* formes */
    sh_rect: "Rectangle|Rectangle|Rectángulo|Rettangolo|Retângulo|Rechteck|Mstatili|Rectangle",
    sh_circle: "Cercle|Circle|Círculo|Cerchio|Círculo|Kreis|Duara|Cercle",
    sh_ring: "Anneau|Ring|Anillo|Anello|Anel|Ring|Pete|Anneau",
    sh_tri: "Triangle|Triangle|Triángulo|Triangolo|Triângulo|Dreieck|Pembetatu|Triangle",
    sh_star: "Étoile|Star|Estrella|Stella|Estrela|Stern|Nyota|Étoile",
    /* calques */
    l_text: "Texte|Text|Texto|Testo|Texto|Text|Maandishi|Texte",
    l_image: "Image|Image|Imagen|Immagine|Imagem|Bild|Picha|Elilingi",
    l_up: "Monter|Move up|Subir|Su|Subir|Nach oben|Panda juu|Komisa likolo",
    l_down: "Descendre|Move down|Bajar|Giù|Descer|Nach unten|Shusha chini|Kokitisa nse",
    l_hide: "Masquer|Hide|Ocultar|Nascondi|Ocultar|Ausblenden|Ficha|Masquer",
    l_lock: "Verrouiller|Lock|Bloquear|Blocca|Bloquear|Sperren|Funga|Verrouiller",
    l_dup: "Dupliquer|Duplicate|Duplicar|Duplica|Duplicar|Duplizieren|Rudufu|Dupliquer",
    l_del: "Supprimer|Delete|Eliminar|Elimina|Excluir|Löschen|Futa|Longola",
    l_front: "Devant|To front|Al frente|In primo piano|Para frente|Nach vorne|Mbele|Liboso",
    l_back: "Derrière|To back|Al fondo|Sullo sfondo|Para trás|Nach hinten|Nyuma|Nsima",
    l_none: "Aucun élément pour le moment.|No elements yet.|Aún no hay elementos.|Nessun elemento per ora.|Nenhum elemento ainda.|Noch keine Elemente.|Bado hakuna vipengele.|Élément moko te sikoyo.",
    /* projets */
    pj_name: "Nom du projet|Project name|Nombre del proyecto|Nome del progetto|Nome do projeto|Projektname|Jina la mradi|Nkombo ya projet",
    pj_save: "Enregistrer le projet|Save project|Guardar proyecto|Salva progetto|Salvar projeto|Projekt speichern|Hifadhi mradi|Bomba projet",
    pj_open: "Ouvrir|Open|Abrir|Apri|Abrir|Öffnen|Fungua|Fungola",
    pj_none: "Aucun projet enregistré.|No saved projects.|No hay proyectos guardados.|Nessun progetto salvato.|Nenhum projeto salvo.|Keine gespeicherten Projekte.|Hakuna miradi iliyohifadhiwa.|Projet moko te ebombami.",
    pj_untitled: "Sans titre|Untitled|Sin título|Senza titolo|Sem título|Ohne Titel|Bila jina|Nkombo te",
    pj_saved: "Projet enregistré.|Project saved.|Proyecto guardado.|Progetto salvato.|Projeto salvo.|Projekt gespeichert.|Mradi umehifadhiwa.|Projet ebombami.",
    /* réglages */
    s_align: "Alignement|Alignment|Alineación|Allineamento|Alinhamento|Ausrichtung|Mpangilio|Alignement",
    s_angle: "Angle|Angle|Ángulo|Angolo|Ângulo|Winkel|Pembe|Angle",
    s_bg_col: "Couleur du fond|Background color|Color de fondo|Colore dello sfondo|Cor do fundo|Hintergrundfarbe|Rangi ya mandharinyuma|Couleur ya fond",
    s_bg_gal: "Fonds prêts à l'emploi|Ready-made backgrounds|Fondos listos para usar|Sfondi pronti|Fundos prontos|Fertige Hintergründe|Mandharinyuma tayari|Ba fonds ya kosalela",
    s_bold: "Gras|Bold|Negrita|Grassetto|Negrito|Fett|Nzito|Gras",
    s_border: "Bordure|Border|Borde|Bordo|Borda|Rand|Mpaka|Bordure",
    s_border_col: "Couleur de la bordure|Border color|Color del borde|Colore del bordo|Cor da borda|Randfarbe|Rangi ya mpaka|Couleur ya bordure",
    s_col1: "Couleur 1|Color 1|Color 1|Colore 1|Cor 1|Farbe 1|Rangi 1|Couleur 1",
    s_col2: "Couleur 2|Color 2|Color 2|Colore 2|Cor 2|Farbe 2|Rangi 2|Couleur 2",
    s_col3: "Couleur 3|Color 3|Color 3|Colore 3|Cor 3|Farbe 3|Rangi 3|Couleur 3",
    s_color: "Couleur|Color|Color|Colore|Cor|Farbe|Rangi|Couleur",
    s_crop_b: "Rogner : bas|Crop: bottom|Recortar: abajo|Ritaglia: basso|Cortar: baixo|Zuschneiden: unten|Kata: chini|Couper : nse",
    s_crop_l: "Rogner : gauche|Crop: left|Recortar: izquierda|Ritaglia: sinistra|Cortar: esquerda|Zuschneiden: links|Kata: kushoto|Couper : gauche",
    s_crop_r: "Rogner : droite|Crop: right|Recortar: derecha|Ritaglia: destra|Cortar: direita|Zuschneiden: rechts|Kata: kulia|Couper : droite",
    s_crop_t: "Rogner : haut|Crop: top|Recortar: arriba|Ritaglia: alto|Cortar: topo|Zuschneiden: oben|Kata: juu|Couper : likolo",
    s_curve: "Courbure du texte|Text curve|Curvatura del texto|Curvatura del testo|Curvatura do texto|Textkrümmung|Mkunjo wa maandishi|Courbure ya texte",
    s_dark: "Assombrir la photo|Darken the photo|Oscurecer la foto|Scurisci la foto|Escurecer a foto|Foto abdunkeln|Fanya picha iwe nyeusi|Assombrir photo",
    s_decor: "Décor|Decor|Decoración|Decoro|Decoração|Dekor|Mapambo|Décor",
    s_decor_col: "Couleur du décor|Decor color|Color de la decoración|Colore del decoro|Cor da decoração|Dekorfarbe|Rangi ya mapambo|Couleur ya décor",
    s_dims: "Dimensions : {0} × {1} px|Size: {0} × {1} px|Tamaño: {0} × {1} px|Dimensioni: {0} × {1} px|Tamanho: {0} × {1} px|Größe: {0} × {1} px|Ukubwa: {0} × {1} px|Monene: {0} × {1} px",
    s_flipx: "Miroir horizontal|Flip horizontal|Espejo horizontal|Specchio orizzontale|Espelhar na horizontal|Horizontal spiegeln|Geuza mlalo|Miroir horizontal",
    s_flipy: "Miroir vertical|Flip vertical|Espejo vertical|Specchio verticale|Espelhar na vertical|Vertikal spiegeln|Geuza wima|Miroir vertical",
    s_font: "Police|Font|Fuente|Carattere|Fonte|Schriftart|Fonti|Police",
    s_format: "Format|Format|Formato|Formato|Formato|Format|Umbo|Format",
    s_fx: "Effet de lumière|Light effect|Efecto de luz|Effetto luce|Efeito de luz|Lichteffekt|Athari ya mwanga|Effet ya lumière",
    s_fx_col: "Couleur de la lumière|Light color|Color de la luz|Colore della luce|Cor da luz|Lichtfarbe|Rangi ya mwanga|Couleur ya lumière",
    s_grad: "Dégradé|Gradient|Degradado|Sfumatura|Gradiente|Verlauf|Mteremko|Dégradé",
    s_guides: "Repères|Guides|Guías|Guide|Guias|Hilfslinien|Mistari ya mwongozo|Ba repères",
    s_h: "Hauteur|Height|Alto|Altezza|Altura|Höhe|Urefu|Hauteur",
    s_height: "Hauteur|Height|Alto|Altezza|Altura|Höhe|Urefu|Hauteur",
    s_w: "Largeur|Width|Ancho|Larghezza|Largura|Breite|Upana|Largeur",
    s_width: "Largeur|Width|Ancho|Larghezza|Largura|Breite|Upana|Largeur",
    s_ideas: "Idées de textes|Text ideas|Ideas de textos|Idee di testi|Ideias de textos|Textideen|Mawazo ya maandishi|Ba idées ya texte",
    s_int: "Intensité|Intensity|Intensidad|Intensità|Intensidade|Intensität|Ukali|Intensité",
    s_italic: "Italique|Italic|Cursiva|Corsivo|Itálico|Kursiv|Italiki|Italique",
    s_layers: "Calques|Layers|Capas|Livelli|Camadas|Ebenen|Tabaka|Ba calques",
    s_line: "Interligne|Line height|Interlineado|Interlinea|Entrelinha|Zeilenabstand|Nafasi ya mistari|Interligne",
    s_none: "Touchez un élément pour le régler.|Tap an element to adjust it.|Toca un elemento para ajustarlo.|Tocca un elemento per regolarlo.|Toque em um elemento para ajustá-lo.|Tippen Sie auf ein Element, um es anzupassen.|Gusa kipengele ili kukirekebisha.|Simba élément mpo na kobongisa yango.",
    s_online: "Certaines polices en ligne ne se sont pas chargées : une police de secours est utilisée.|Some online fonts did not load: a backup font is used.|Algunas fuentes en línea no se cargaron: se usa una fuente de respaldo.|Alcuni caratteri online non si sono caricati: viene usato un carattere di riserva.|Algumas fontes online não carregaram: uma fonte reserva está sendo usada.|Einige Online-Schriften wurden nicht geladen: Es wird eine Ersatzschrift verwendet.|Baadhi ya fonti za mtandaoni hazikupakiwa: fonti mbadala inatumika.|Ba police mosusu ya internet ekɔtaki te: police ya kobongisa ezali kosalelama.",
    s_opacity: "Opacité|Opacity|Opacidad|Opacità|Opacidade|Deckkraft|Uwazi|Opacité",
    s_outline: "Contour|Outline|Contorno|Contorno|Contorno|Kontur|Muhtasari|Contour",
    s_outline_col: "Couleur du contour|Outline color|Color del contorno|Colore del contorno|Cor do contorno|Konturfarbe|Rangi ya muhtasari|Couleur ya contour",
    s_pat: "Motif|Pattern|Patrón|Motivo|Padrão|Muster|Muundo|Motif",
    s_pat_col: "Couleur du motif|Pattern color|Color del patrón|Colore del motivo|Cor do padrão|Musterfarbe|Rangi ya muundo|Couleur ya motif",
    s_photo: "Photo en fond|Background photo|Foto de fondo|Foto di sfondo|Foto de fundo|Hintergrundfoto|Picha ya mandharinyuma|Photo ya fond",
    s_photo_pick: "Choisir une photo|Choose a photo|Elegir una foto|Scegli una foto|Escolher uma foto|Foto wählen|Chagua picha|Pona photo",
    s_photo_rm: "Retirer la photo|Remove the photo|Quitar la foto|Rimuovi la foto|Remover a foto|Foto entfernen|Ondoa picha|Longola photo",
    s_place: "Placer|Place|Colocar|Posiziona|Posicionar|Platzieren|Weka|Tia",
    s_pos: "Position|Position|Posición|Posizione|Posição|Position|Mahali|Esika",
    s_posx: "Position horizontale|Horizontal position|Posición horizontal|Posizione orizzontale|Posição horizontal|Horizontale Position|Mahali pa mlalo|Esika ya horizontal",
    s_posy: "Position verticale|Vertical position|Posición vertical|Posizione verticale|Posição vertical|Vertikale Position|Mahali pa wima|Esika ya vertical",
    s_preview: "Aperçu de l'affiche|Poster preview|Vista previa del cartel|Anteprima del poster|Pré-visualização do cartaz|Poster-Vorschau|Hakiki ya bango|Aperçu ya affiche",
    s_quick: "Ajouter rapidement|Quick add|Añadir rápido|Aggiungi rapido|Adicionar rápido|Schnell hinzufügen|Ongeza haraka|Tia noki",
    s_rot: "Rotation|Rotation|Rotación|Rotazione|Rotação|Drehung|Mzunguko|Rotation",
    s_round: "Arrondi|Rounding|Redondeo|Arrotondamento|Arredondamento|Rundung|Mviringo|Arrondi",
    s_shadow: "Ombre|Shadow|Sombra|Ombra|Sombra|Schatten|Kivuli|Ombre",
    s_size: "Taille|Size|Tamaño|Dimensione|Tamanho|Größe|Ukubwa|Monene",
    s_space: "Espacement des lettres|Letter spacing|Espaciado de letras|Spaziatura lettere|Espaçamento de letras|Buchstabenabstand|Nafasi ya herufi|Esika ya ba lettres",
    s_straight: "Droit|Straight|Recto|Dritto|Reto|Gerade|Moja kwa moja|Droit",
    s_text: "Texte|Text|Texto|Testo|Texto|Text|Maandishi|Texte",
    s_tex: "Texture|Texture|Textura|Texture|Textura|Textur|Umbile|Texture",
    s_tpl_note: "Choisir un modèle remplace le contenu actuel.|Choosing a template replaces the current content.|Elegir una plantilla reemplaza el contenido actual.|Scegliere un modello sostituisce il contenuto attuale.|Escolher um modelo substitui o conteúdo atual.|Eine Vorlage zu wählen ersetzt den aktuellen Inhalt.|Kuchagua kiolezo hubadilisha maudhui ya sasa.|Kopona modèle ekobongola contenu ya sikoyo.",
    s_upper: "MAJUSCULES|UPPERCASE|MAYÚSCULAS|MAIUSCOLO|MAIÚSCULAS|GROSSBUCHSTABEN|HERUFI KUBWA|MAJUSCULES",
    s_vert: "Vertical|Vertical|Vertical|Verticale|Vertical|Vertikal|Wima|Vertical",
    s_wait: "Création de l'image…|Creating the image…|Creando la imagen…|Creazione dell'immagine…|Criando a imagem…|Bild wird erstellt…|Inaunda picha…|Kosala elilingi…",
    s_zoom: "Zoom|Zoom|Zoom|Zoom|Zoom|Zoom|Kuza|Zoom",
    /* catégories d'idées de textes */
    i_mot: "Motivation|Motivation|Motivación|Motivazione|Motivação|Motivation|Motisha|Motivation",
    i_quo: "Citations|Quotes|Citas|Citazioni|Citações|Zitate|Nukuu|Ba citations",
    i_ad: "Publicité|Ads|Anuncios|Annunci|Anúncios|Werbung|Matangazo|Publicité",
    i_slo: "Slogans|Slogans|Eslóganes|Slogan|Slogans|Slogans|Kauli mbiu|Ba slogans",
    i_evt: "Événement|Event|Evento|Evento|Evento|Event|Tukio|Événement",
    i_cta: "Appel à l'action|Call to action|Llamada a la acción|Invito all'azione|Chamada para ação|Handlungsaufruf|Wito wa kuchukua hatua|Appel ya action",
    id_mot1: "Crois en toi, avance chaque jour.|Believe in yourself and move forward every day.|Cree en ti y avanza cada día.|Credi in te stesso e vai avanti ogni giorno.|Acredite em você e avance todos os dias.|Glaub an dich und geh jeden Tag weiter.|Jiamini na songa mbele kila siku.|Tia motema na yo moko, kende liboso mokolo nyonso.",
    id_mot2: "Les grands projets commencent par un petit pas.|Great projects begin with a small step.|Los grandes proyectos empiezan con un pequeño paso.|I grandi progetti iniziano con un piccolo passo.|Grandes projetos começam com um pequeno passo.|Große Projekte beginnen mit einem kleinen Schritt.|Miradi mikubwa huanza kwa hatua ndogo.|Ba projets minene ebandaka na etambe moko moke.",
    id_mot3: "Ta réussite se construit aujourd'hui.|Your success is built today.|Tu éxito se construye hoy.|Il tuo successo si costruisce oggi.|Seu sucesso se constrói hoje.|Dein Erfolg entsteht heute.|Mafanikio yako yanajengwa leo.|Elonga na yo ezali kobongisama lelo.",
    id_mot4: "Osez, essayez, recommencez.|Dare, try, start again.|Atrévete, prueba, vuelve a empezar.|Osa, prova, ricomincia.|Ouse, tente, recomece.|Wag es, versuch es, fang neu an.|Thubutu, jaribu, anza tena.|Meka, meka lisusu, banda lisusu.",
    id_quo1: "La persévérance ouvre toutes les portes.|Perseverance opens every door.|La perseverancia abre todas las puertas.|La perseveranza apre tutte le porte.|A perseverança abre todas as portas.|Ausdauer öffnet alle Türen.|Uvumilivu hufungua milango yote.|Mpiko efungolaka ba porte nyonso.",
    id_quo2: "Le savoir est la meilleure richesse.|Knowledge is the greatest wealth.|El saber es la mejor riqueza.|Il sapere è la ricchezza più grande.|O conhecimento é a maior riqueza.|Wissen ist der größte Reichtum.|Maarifa ni utajiri mkubwa.|Boyebi ezali bomengo monene.",
    id_quo3: "Ensemble, on va plus loin.|Together, we go further.|Juntos llegamos más lejos.|Insieme andiamo più lontano.|Juntos vamos mais longe.|Gemeinsam kommen wir weiter.|Pamoja tunaenda mbali zaidi.|Elongo, tokokende mosika koleka.",
    id_quo4: "Chaque jour est une nouvelle chance.|Every day is a new chance.|Cada día es una nueva oportunidad.|Ogni giorno è una nuova occasione.|Cada dia é uma nova chance.|Jeder Tag ist eine neue Chance.|Kila siku ni nafasi mpya.|Mokolo nyonso ezali libaku ya sika.",
    id_ad1: "Nouveau : découvrez notre offre du moment.|New: discover our offer of the moment.|Novedad: descubre nuestra oferta del momento.|Novità: scopri la nostra offerta del momento.|Novidade: descubra nossa oferta do momento.|Neu: Entdecken Sie unser aktuelles Angebot.|Mpya: gundua ofa yetu ya sasa.|Sika : tala offre na biso ya sikoyo.",
    id_ad2: "Qualité garantie, prix accessibles.|Guaranteed quality, affordable prices.|Calidad garantizada, precios accesibles.|Qualità garantita, prezzi accessibili.|Qualidade garantida, preços acessíveis.|Garantierte Qualität, faire Preise.|Ubora unaohakikishwa, bei nafuu.|Qualité ya solo, ntalo ya pɛtɛɛ.",
    id_ad3: "Livraison rapide, service fiable.|Fast delivery, reliable service.|Entrega rápida, servicio fiable.|Consegna rapida, servizio affidabile.|Entrega rápida, serviço confiável.|Schnelle Lieferung, zuverlässiger Service.|Uwasilishaji wa haraka, huduma ya kuaminika.|Livraison ya noki, service ya kondima.",
    id_ad4: "Contactez-nous dès aujourd'hui.|Contact us today.|Contáctanos hoy mismo.|Contattaci oggi stesso.|Entre em contato hoje mesmo.|Kontaktieren Sie uns noch heute.|Wasiliana nasi leo.|Benga biso lelo.",
    id_slo1: "Votre réussite, notre mission.|Your success, our mission.|Tu éxito, nuestra misión.|Il tuo successo, la nostra missione.|Seu sucesso, nossa missão.|Ihr Erfolg, unsere Mission.|Mafanikio yako, dhamira yetu.|Elonga na bino, mission na biso.",
    id_slo2: "Le meilleur, pour vous.|The best, for you.|Lo mejor, para ti.|Il meglio, per te.|O melhor, para você.|Das Beste für Sie.|Bora kwako.|Eleki malamu, mpo na bino.",
    id_slo3: "Simple. Rapide. Fiable.|Simple. Fast. Reliable.|Simple. Rápido. Fiable.|Semplice. Veloce. Affidabile.|Simples. Rápido. Confiável.|Einfach. Schnell. Zuverlässig.|Rahisi. Haraka. Ya kuaminika.|Pɛtɛɛ. Noki. Ya solo.",
    id_slo4: "Ensemble, construisons demain.|Together, let's build tomorrow.|Juntos, construyamos el mañana.|Insieme, costruiamo il domani.|Juntos, construímos o amanhã.|Gemeinsam bauen wir morgen.|Pamoja, tujenge kesho.|Elongo, totonga lobi.",
    id_evt1: "Vous êtes invités à notre événement.|You are invited to our event.|Estás invitado a nuestro evento.|Sei invitato al nostro evento.|Você está convidado para o nosso evento.|Sie sind zu unserer Veranstaltung eingeladen.|Umealikwa kwenye tukio letu.|Bobengami na événement na biso.",
    id_evt2: "Entrée libre, venez nombreux.|Free entry, all welcome.|Entrada libre, todos bienvenidos.|Ingresso libero, venite numerosi.|Entrada livre, venham em peso.|Eintritt frei, alle sind willkommen.|Kiingilio bure, karibuni wote.|Kokota ofele, bozala mingi.",
    id_evt3: "Une soirée à ne pas manquer.|An evening not to be missed.|Una noche que no te puedes perder.|Una serata da non perdere.|Uma noite imperdível.|Ein Abend, den man nicht verpassen darf.|Jioni isiyopaswa kukosa.|Butu oyo bokoki kobunga te.",
    id_evt4: "Réservez votre place maintenant.|Book your spot now.|Reserva tu plaza ahora.|Prenota il tuo posto ora.|Reserve seu lugar agora.|Reservieren Sie jetzt Ihren Platz.|Hifadhi nafasi yako sasa.|Bomba esika na bino sikoyo.",
    id_cta1: "Appelez-nous maintenant.|Call us now.|Llámanos ahora.|Chiamaci ora.|Ligue agora.|Rufen Sie uns jetzt an.|Tupigie sasa.|Benga biso sikoyo.",
    id_cta2: "Écrivez-nous sur WhatsApp.|Write to us on WhatsApp.|Escríbenos por WhatsApp.|Scrivici su WhatsApp.|Escreva para nós no WhatsApp.|Schreiben Sie uns auf WhatsApp.|Tuandikie kwenye WhatsApp.|Koma na biso na WhatsApp.",
    id_cta3: "Commandez dès aujourd'hui.|Order today.|Pide hoy mismo.|Ordina oggi stesso.|Peça hoje mesmo.|Bestellen Sie noch heute.|Agiza leo.|Tinda commande lelo.",
    id_cta4: "Rejoignez-nous.|Join us.|Únete a nosotros.|Unisciti a noi.|Junte-se a nós.|Machen Sie mit.|Jiunge nasi.|Kota elongo na biso.",
    /* textes d'exemple des modèles */
    ph_bio: "Ma bio : passionné, ambitieux, toujours en action.|My bio: passionate, ambitious, always in action.|Mi bio: apasionado, ambicioso, siempre en acción.|La mia bio: appassionato, ambizioso, sempre in azione.|Minha bio: apaixonado, ambicioso, sempre em ação.|Meine Bio: leidenschaftlich, ehrgeizig, immer in Aktion.|Wasifu wangu: mwenye shauku, mwenye malengo, daima kazini.|Bio na ngai: nalingaka mosala, nazali na mokano, nazali ntango nyonso na mosala.",
    ph_title: "Votre titre ici|Your title here|Tu título aquí|Il tuo titolo qui|Seu título aqui|Ihr Titel hier|Kichwa chako hapa|Titre na yo awa",
    ph_sub: "Votre sous-titre|Your subtitle|Tu subtítulo|Il tuo sottotitolo|Seu subtítulo|Ihr Untertitel|Kichwa kidogo chako|Sous-titre na yo",
    ph_text: "Écrivez votre texte ici.|Write your text here.|Escribe tu texto aquí.|Scrivi qui il tuo testo.|Escreva seu texto aqui.|Schreiben Sie hier Ihren Text.|Andika maandishi yako hapa.|Koma texte na yo awa.",
    ph_slogan: "Votre slogan|Your slogan|Tu eslogan|Il tuo slogan|Seu slogan|Ihr Slogan|Kauli mbiu yako|Slogan na yo",
    ph_quote: "Une belle phrase qui inspire.|A beautiful sentence that inspires.|Una bonita frase que inspira.|Una bella frase che ispira.|Uma bela frase que inspira.|Ein schöner Satz, der inspiriert.|Sentensi nzuri inayohamasisha.|Nsango moko ya kitoko oyo etondisi motema.",
    ph_contact: "Appelez ou écrivez sur WhatsApp|Call or write on WhatsApp|Llama o escribe por WhatsApp|Chiama o scrivi su WhatsApp|Ligue ou escreva no WhatsApp|Anrufen oder auf WhatsApp schreiben|Piga simu au andika WhatsApp|Benga to koma na WhatsApp",
    ph_price: "25 $|25 $|25 $|25 $|25 $|25 $|25 $|25 $",
    ph_date: "Samedi 20 décembre|Saturday, December 20|Sábado 20 de diciembre|Sabato 20 dicembre|Sábado, 20 de dezembro|Samstag, 20. Dezember|Jumamosi 20 Desemba|Samedi 20 décembre",
    ph_cta: "Réserver maintenant|Book now|Reserva ahora|Prenota ora|Reserve agora|Jetzt buchen|Hifadhi sasa|Bomba sikoyo",
    ph_deco: "Merci|Thank you|Gracias|Grazie|Obrigado|Danke|Asante|Natondi",
    ph_hi: "Bonjour|Hello|Hola|Ciao|Olá|Hallo|Habari|Mbote",
    ph_author: "Nom de l'auteur|Author name|Nombre del autor|Nome dell'autore|Nome do autor|Name des Autors|Jina la mwandishi|Nkombo ya mokomi",
    ph_promo_t: "Grande promotion|Big promotion|Gran promoción|Grande promozione|Grande promoção|Große Aktion|Punguzo kubwa|Promotion monene",
    ph_promo_s: "Offre valable cette semaine|Offer valid this week|Oferta válida esta semana|Offerta valida questa settimana|Oferta válida esta semana|Angebot gilt diese Woche|Ofa inatumika wiki hii|Offre ezali mpo na poso oyo",
    ph_event_t: "Grand événement|Big event|Gran evento|Grande evento|Grande evento|Großes Event|Tukio kubwa|Événement monene",
    ph_when: "20 décembre · 18 h|December 20 · 6 pm|20 de diciembre · 18 h|20 dicembre · 18:00|20 de dezembro · 18 h|20. Dezember · 18 Uhr|Desemba 20 · saa 12 jioni|20 décembre · 18 h",
    ph_where: "Salle des fêtes, centre-ville|Party hall, downtown|Salón de fiestas, centro|Sala eventi, centro|Salão de festas, centro|Festsaal, Innenstadt|Ukumbi wa sherehe, mjini|Ndako ya ba fête, na centre-ville",
    ph_sale: "-50 %|-50%|-50 %|-50%|-50%|-50 %|-50%|-50 %",
    ph_name: "Votre nom|Your name|Tu nombre|Il tuo nome|Seu nome|Ihr Name|Jina lako|Nkombo na yo",
    ph_role: "Votre métier|Your job title|Tu profesión|La tua professione|Sua profissão|Ihr Beruf|Kazi yako|Mosala na yo",
    ph_phone: "+243 000 000 000|+243 000 000 000|+243 000 000 000|+243 000 000 000|+243 000 000 000|+243 000 000 000|+243 000 000 000|+243 000 000 000",
    ph_mail: "nom@exemple.com|name@example.com|nombre@ejemplo.com|nome@esempio.com|nome@exemplo.com|name@beispiel.de|jina@mfano.com|nkombo@exemple.com",
    ph_inv_a: "Vous êtes invités|You are invited|Estás invitado|Sei invitato|Você está convidado|Sie sind eingeladen|Umealikwa|Bobengami",
    ph_inv_t: "Mariage de Sarah et David|Wedding of Sarah and David|Boda de Sara y David|Matrimonio di Sara e Davide|Casamento de Sara e Davi|Hochzeit von Sara und David|Harusi ya Sara na Daudi|Libala ya Sarah na David",
    s_scenes: "Scènes dessinées|Drawn scenes|Escenas dibujadas|Scene disegnate|Cenas desenhadas|Gezeichnete Szenen|Mandhari zilizochorwa|Ba scènes",
    s_scene_off: "Sans scène|No scene|Sin escena|Nessuna scena|Sem cena|Keine Szene|Bila mandhari|Scène te",
    s_pal: "Palette de couleurs|Colour palette|Paleta de colores|Tavolozza|Paleta de cores|Farbpalette|Paleti ya rangi|Ba couleurs",
    s_variant: "Autre variante|Another variant|Otra variante|Altra variante|Outra variante|Andere Variante|Toleo jingine|Variante mosusu",
    s_scene_hint: "Chaque scène est dessinée dans ton téléphone, en haute qualité, et se recolore avec les trois couleurs.|Each scene is drawn on your phone in high quality and can be recoloured with the three colours.|Cada escena se dibuja en tu teléfono en alta calidad y se puede recolorear con los tres colores.|Ogni scena è disegnata sul tuo telefono in alta qualità e si può ricolorare con i tre colori.|Cada cena é desenhada no seu telefone em alta qualidade e pode ser recolorida com as três cores.|Jede Szene wird in hoher Qualität auf deinem Telefon gezeichnet und lässt sich mit den drei Farben umfärben.|Kila mandhari huchorwa kwenye simu yako kwa ubora wa juu na hubadilishwa rangi kwa rangi tatu.|Scène nyonso ezali kosalama na telefone na yo na kalite makasi, mpe ekoki kobongisama na ba couleurs misato.",
    sc_sunset: "Coucher de soleil|Sunset|Atardecer|Tramonto|Pôr do sol|Sonnenuntergang|Machweo ya jua|Moi ya mpokwa",
    sc_mountains: "Montagnes|Mountains|Montañas|Montagne|Montanhas|Berge|Milima|Ba ngomba",
    sc_ocean: "Océan|Ocean|Océano|Oceano|Oceano|Ozean|Bahari|Mbu",
    sc_city: "Ville la nuit|City at night|Ciudad de noche|Città di notte|Cidade à noite|Stadt bei Nacht|Mji usiku|Engumba na butu",
    sc_night: "Nuit étoilée|Starry night|Noche estrellada|Notte stellata|Noite estrelada|Sternennacht|Usiku wa nyota|Butu ya minzoto",
    sc_forest: "Forêt|Forest|Bosque|Foresta|Floresta|Wald|Msitu|Zamba",
    sc_dunes: "Dunes|Dunes|Dunas|Dune|Dunas|Dünen|Matuta ya mchanga|Ba dunes",
    sc_aurora: "Aurore boréale|Aurora|Aurora boreal|Aurora boreale|Aurora boreal|Polarlicht|Aurora|Aurore boréale",
    sc_clouds: "Nuages|Clouds|Nubes|Nuvole|Nuvens|Wolken|Mawingu|Ba nuages",
    sc_heaven: "Lumière du ciel|Heavenly light|Luz del cielo|Luce del cielo|Luz do céu|Himmelslicht|Nuru ya mbinguni|Mwinda ya likolo",
    sc_liquid: "Fluide abstrait|Abstract fluid|Fluido abstracto|Fluido astratto|Fluido abstrato|Abstrakte Flüssigkeit|Umajimaji dhahania|Fluide abstrait",
    sc_papercut: "Papier découpé|Paper cut|Papel recortado|Carta tagliata|Papel recortado|Papierschnitt|Karatasi iliyokatwa|Papier découpé",
    sc_neon: "Néon rétro|Retro neon|Neón retro|Neon retrò|Neon retrô|Retro-Neon|Neon ya zamani|Néon rétro",
    sc_stage: "Scène de concert|Concert stage|Escenario|Palco concerto|Palco de show|Konzertbühne|Jukwaa la tamasha|Scène ya concert",
    sc_silk: "Soie|Silk|Seda|Seta|Seda|Seide|Hariri|Soie",
    sc_glass: "Verre dépoli|Frosted glass|Vidrio esmerilado|Vetro smerigliato|Vidro fosco|Milchglas|Kioo cha barafu|Verre dépoli",
    sc_bokeh: "Bokeh lumineux|Glowing bokeh|Bokeh luminoso|Bokeh luminoso|Bokeh luminoso|Leuchtendes Bokeh|Bokeh inayong'aa|Bokeh ya mwinda",
    sc_lowpoly: "Polygones|Low poly|Polígonos|Poligoni|Polígonos|Low Poly|Poligoni|Ba polygones",
    sc_topo: "Courbes de niveau|Contour lines|Curvas de nivel|Curve di livello|Curvas de nível|Höhenlinien|Mistari ya mwinuko|Ba courbes",
    sc_halftone: "Trame de points|Halftone dots|Puntos de trama|Puntini retino|Pontos de retícula|Rasterpunkte|Vitone vya nusu toni|Ba points",
    sc_sunburst: "Rayons|Sunburst|Rayos|Raggi|Raios|Strahlen|Miale|Ba rayons",
    sc_stripes: "Bandes diagonales|Diagonal stripes|Rayas diagonales|Strisce diagonali|Listras diagonais|Diagonalstreifen|Mistari ya mshazari|Ba bandes",
    sc_memphis: "Formes Memphis|Memphis shapes|Formas Memphis|Forme Memphis|Formas Memphis|Memphis-Formen|Maumbo ya Memphis|Ba formes Memphis",
    sc_confetti: "Confettis|Confetti|Confeti|Coriandoli|Confete|Konfetti|Confetti|Ba confettis",
    sc_wax: "Wax africain|African wax print|Estampado africano|Stampa africana|Estampa africana|Afrikanischer Wachsdruck|Kitenge|Liputa wax",
    sc_kente: "Tissage Kente|Kente weave|Tejido Kente|Tessuto Kente|Tecido Kente|Kente-Gewebe|Kitambaa cha Kente|Elamba ya Kente",
    pal_ocean: "Océan|Ocean|Océano|Oceano|Oceano|Ozean|Bahari|Mbu",
    pal_fire: "Feu|Fire|Fuego|Fuoco|Fogo|Feuer|Moto|Moto",
    pal_forest: "Forêt|Forest|Bosque|Foresta|Floresta|Wald|Msitu|Zamba",
    pal_royal: "Royal|Royal|Real|Reale|Real|Königlich|Kifalme|Ya mokonzi",
    pal_rose: "Rose|Pink|Rosa|Rosa|Rosa|Rosa|Waridi|Rose",
    pal_gold: "Noir et or|Black and gold|Negro y oro|Nero e oro|Preto e ouro|Schwarz-Gold|Nyeusi na dhahabu|Moindo na wolo",
    pal_ice: "Glace|Ice|Hielo|Ghiaccio|Gelo|Eis|Barafu|Glace",
    pal_mono: "Gris ardoise|Slate|Pizarra|Ardesia|Ardósia|Schiefer|Kijivu|Gris",
    s_fxt: "Effets du texte|Text effects|Efectos de texto|Effetti del testo|Efeitos de texto|Texteffekte|Athari za maandishi|Ba effets ya texte",
    fx_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Keiner|Hakuna|Moko te",
    fx_outline: "Contour|Outline|Contorno|Contorno|Contorno|Kontur|Mstari wa nje|Contour",
    fx_sticker: "Autocollant|Sticker|Pegatina|Adesivo|Adesivo|Aufkleber|Kibandiko|Sticker",
    fx_neon: "Néon|Neon|Neón|Neon|Neon|Neon|Neon|Néon",
    fx_long: "Ombre longue|Long shadow|Sombra larga|Ombra lunga|Sombra longa|Langer Schatten|Kivuli kirefu|Elilingi molai",
    fx_3d: "Relief 3D|3D relief|Relieve 3D|Rilievo 3D|Relevo 3D|3D-Relief|Mwinuko wa 3D|Relief 3D",
    fx_hl: "Bandeau jaune|Yellow band|Banda amarilla|Fascia gialla|Faixa amarela|Gelbes Band|Mkanda wa manjano|Bandeau ya jaune",
    fx_hlsoft: "Bandeau blanc|White band|Banda blanca|Fascia bianca|Faixa branca|Weißes Band|Mkanda mweupe|Bandeau ya blanc",
    fx_hollow: "Lettres creuses|Hollow letters|Letras huecas|Lettere vuote|Letras vazadas|Hohle Buchstaben|Herufi tupu|Ba lettres ya libela",
    fx_glitch: "Effet décalé|Glitch|Efecto glitch|Effetto glitch|Efeito glitch|Glitch-Effekt|Athari ya glitch|Glitch",
    fx_retro: "Rétro|Retro|Retro|Retrò|Retrô|Retro|Zamani|Rétro",
    fx_gold: "Or brillant|Shiny gold|Oro brillante|Oro lucido|Ouro brilhante|Glänzendes Gold|Dhahabu inayong'aa|Wolo ya kongenga",
    s_hl: "Bandeau derrière chaque ligne|Band behind each line|Banda detrás de cada línea|Fascia dietro ogni riga|Faixa atrás de cada linha|Band hinter jeder Zeile|Mkanda nyuma ya kila mstari|Bandeau na sima ya ligne nyonso",
    s_hl_col: "Couleur du bandeau|Band colour|Color de la banda|Colore della fascia|Cor da faixa|Farbe des Bandes|Rangi ya mkanda|Couleur ya bandeau",
    s_hl_round: "Arrondi du bandeau|Band roundness|Redondeo de la banda|Arrotondamento|Arredondamento|Rundung des Bandes|Mviringo wa mkanda|Mozingo ya bandeau",
    s_hl_pad: "Marge du bandeau|Band padding|Margen de la banda|Margine della fascia|Margem da faixa|Rand des Bandes|Nafasi ya mkanda|Esika ya bandeau",
    s_glow: "Lueur néon|Neon glow|Resplandor neón|Bagliore neon|Brilho neon|Neon-Leuchten|Mwanga wa neon|Mwinda ya néon",
    s_glow_col: "Couleur de la lueur|Glow colour|Color del resplandor|Colore del bagliore|Cor do brilho|Leuchtfarbe|Rangi ya mwanga|Couleur ya mwinda",
    s_glow_size: "Taille de la lueur|Glow size|Tamaño del resplandor|Dimensione del bagliore|Tamanho do brilho|Größe des Leuchtens|Ukubwa wa mwanga|Monene ya mwinda",
    s_lsh: "Ombre longue|Long shadow|Sombra larga|Ombra lunga|Sombra longa|Langer Schatten|Kivuli kirefu|Elilingi molai",
    s_lsh_col: "Couleur de l'ombre longue|Long shadow colour|Color de la sombra larga|Colore dell'ombra lunga|Cor da sombra longa|Farbe des langen Schattens|Rangi ya kivuli kirefu|Couleur ya elilingi",
    s_lsh_len: "Longueur de l'ombre|Shadow length|Longitud de la sombra|Lunghezza dell'ombra|Comprimento da sombra|Länge des Schattens|Urefu wa kivuli|Molai ya elilingi",
    s_hollow: "Lettres creuses (contour seul)|Hollow letters (outline only)|Letras huecas (solo contorno)|Lettere vuote (solo contorno)|Letras vazadas (só contorno)|Hohle Buchstaben (nur Kontur)|Herufi tupu (mstari wa nje tu)|Ba lettres ya libela (contour kaka)",
    s_glitch: "Effet décalé (glitch)|Glitch effect|Efecto glitch|Effetto glitch|Efeito glitch|Glitch-Effekt|Athari ya glitch|Effet glitch",
    s_photos: "Photos libres de droits|Free-to-use photos|Fotos libres de derechos|Foto libere da diritti|Fotos livres de direitos|Lizenzfreie Fotos|Picha huru|Ba photos ya ofele",
    s_ph_ph: "Chercher une photo (ex. marché, café, église)|Search a photo (e.g. market, coffee, church)|Buscar una foto (p. ej. mercado, café, iglesia)|Cerca una foto (es. mercato, caffè, chiesa)|Buscar uma foto (ex. mercado, café, igreja)|Foto suchen (z. B. Markt, Café, Kirche)|Tafuta picha (mf. soko, kahawa, kanisa)|Luka photo (ndakisa : zando, café, eklezia)",
    s_ph_go: "Chercher|Search|Buscar|Cerca|Buscar|Suchen|Tafuta|Luka",
    s_ph_wait: "Recherche en cours…|Searching…|Buscando…|Ricerca in corso…|Pesquisando…|Suche läuft…|Inatafuta…|Ezali koluka…",
    s_ph_none: "Aucune photo libre trouvée. Essaie un autre mot, de préférence en anglais.|No free photo found. Try another word, preferably in English.|No se encontró ninguna foto libre. Prueba otra palabra, mejor en inglés.|Nessuna foto libera trovata. Prova un'altra parola, meglio in inglese.|Nenhuma foto livre encontrada. Tente outra palavra, de preferência em inglês.|Kein freies Foto gefunden. Versuche ein anderes Wort, am besten auf Englisch.|Hakuna picha huru iliyopatikana. Jaribu neno lingine, bora kwa Kiingereza.|Photo ya ofele emonani te. Meka liloba mosusu, malamu na Lingɛlɛ.",
    s_ph_err: "Connexion impossible. Vérifie ta connexion Internet.|Could not connect. Check your Internet connection.|No se pudo conectar. Revisa tu conexión a Internet.|Connessione impossibile. Controlla la tua connessione Internet.|Não foi possível conectar. Verifique sua conexão com a Internet.|Verbindung nicht möglich. Prüfe deine Internetverbindung.|Imeshindikana kuunganisha. Angalia mtandao wako.|Kokoma ekokani te. Tala internet na yo.",
    s_ph_note: "Photos du domaine public ou CC0 (Wikimedia Commons) : utilisables sans mention d'auteur.|Public-domain or CC0 photos (Wikimedia Commons): usable without credit.|Fotos de dominio público o CC0 (Wikimedia Commons): se pueden usar sin mención.|Foto di pubblico dominio o CC0 (Wikimedia Commons): utilizzabili senza citare l'autore.|Fotos de domínio público ou CC0 (Wikimedia Commons): usáveis sem crédito.|Gemeinfreie oder CC0-Fotos (Wikimedia Commons): ohne Namensnennung nutzbar.|Picha za umma au CC0 (Wikimedia Commons): zinaweza kutumika bila kutaja mwandishi.|Ba photos ya bato nyonso to CC0 (Wikimedia Commons) : ekoki kosalelama sans kotánga mokomi.",
    s_ph_asbg: "Comme fond|As background|Como fondo|Come sfondo|Como fundo|Als Hintergrund|Kama mandhari|Lokola fond",
    s_ph_asimg: "Comme image|As image|Como imagen|Come immagine|Como imagem|Als Bild|Kama picha|Lokola image",
    s_ph_loading: "Chargement de la photo…|Loading the photo…|Cargando la foto…|Caricamento della foto…|Carregando a foto…|Foto wird geladen…|Inapakia picha…|Ezali kobimisa photo…",
    s_ph_fail: "Cette photo ne peut pas être utilisée. Choisis-en une autre.|This photo cannot be used. Pick another one.|Esta foto no se puede usar. Elige otra.|Questa foto non può essere usata. Sceglierne un'altra.|Esta foto não pode ser usada. Escolha outra.|Dieses Foto kann nicht verwendet werden. Wähle ein anderes.|Picha hii haiwezi kutumika. Chagua nyingine.|Photo oyo ekoki kosalelama te. Pona mosusu.",
    ph_nature: "Nature|Nature|Naturaleza|Natura|Natureza|Natur|Asili|Nature",
    ph_city: "Ville|City|Ciudad|Città|Cidade|Stadt|Mji|Engumba",
    ph_sea: "Mer|Sea|Mar|Mare|Mar|Meer|Bahari|Mbu",
    ph_mountain: "Montagne|Mountain|Montaña|Montagna|Montanha|Berg|Mlima|Ngomba",
    ph_forest: "Forêt|Forest|Bosque|Foresta|Floresta|Wald|Msitu|Zamba",
    ph_sky: "Ciel|Sky|Cielo|Cielo|Céu|Himmel|Anga|Likolo",
    ph_flowers: "Fleurs|Flowers|Flores|Fiori|Flores|Blumen|Maua|Ba fololo",
    ph_food: "Cuisine|Food|Comida|Cibo|Comida|Essen|Chakula|Bilei",
    ph_market: "Marché|Market|Mercado|Mercato|Mercado|Markt|Soko|Zando",
    ph_school: "École|School|Escuela|Scuola|Escola|Schule|Shule|Kelasi",
    ph_sport: "Sport|Sport|Deporte|Sport|Esporte|Sport|Michezo|Masano",
    ph_music: "Musique|Music|Música|Musica|Música|Musik|Muziki|Miziki",
    ph_business: "Affaires|Business|Negocios|Affari|Negócios|Geschäft|Biashara|Mombongo",
    ph_africa: "Afrique|Africa|África|Africa|África|Afrika|Afrika|Afrika",
    s_wrap: "Retour à la ligne|Line breaks|Saltos de línea|A capo|Quebra de linha|Zeilenumbruch|Kukata mstari|Kokata ligne",
    wm_auto: "Automatique|Automatic|Automático|Automatico|Automático|Automatisch|Kiotomatiki|Automatique",
    wm_one: "Une seule ligne|Single line|Una sola línea|Una sola riga|Uma só linha|Eine Zeile|Mstari mmoja|Ligne moko",
    wm_fit: "Ajusté à la largeur|Fit to width|Ajustar al ancho|Adatta alla larghezza|Ajustar à largura|An Breite anpassen|Kulingana na upana|Ebongisami na monene",
    s_wrap_hint: "« Une seule ligne » garde chaque ligne entière (la taille se réduit si besoin). « Ajusté » adapte la taille à la largeur de la boîte.|«Single line» keeps each line whole (the size shrinks if needed). «Fit» adapts the size to the box width.|«Una sola línea» mantiene cada línea entera (el tamaño se reduce si hace falta). «Ajustar» adapta el tamaño al ancho del cuadro.|«Una sola riga» mantiene ogni riga intera (la dimensione si riduce se serve). «Adatta» adegua la dimensione alla larghezza del riquadro.|«Uma só linha» mantém cada linha inteira (o tamanho diminui se preciso). «Ajustar» adapta o tamanho à largura da caixa.|«Eine Zeile» hält jede Zeile ganz (die Größe wird bei Bedarf kleiner). «Anpassen» passt die Größe an die Boxbreite an.|«Mstari mmoja» huweka kila mstari mzima (ukubwa hupungua ikihitajika). «Kulingana» hurekebisha ukubwa kwa upana wa kisanduku.|«Ligne moko» ebatelaka ligne mobimba (monene ekita soki esengeli). «Ebongisami» ebongisaka monene na monene ya cadre.",
    tp_hl_story: "Statut surligné|Highlighted status|Estado resaltado|Stato evidenziato|Status destacado|Hervorgehobener Status|Hali iliyoangaziwa|Status ya langi",
    tp_hl_pill: "Texte en pastilles|Pill text|Texto en píldoras|Testo a pillole|Texto em pílulas|Text in Pillen|Maandishi ya vidonge|Makomi na ba pastilles",
    tp_motiv: "Motivation|Motivation|Motivación|Motivazione|Motivação|Motivation|Hamasa|Motivasiyo",
    tp_verse: "Verset du jour|Verse of the day|Versículo del día|Versetto del giorno|Versículo do dia|Vers des Tages|Mstari wa siku|Verset ya mokolo",
    tp_thanks: "Remerciement|Thank you|Agradecimiento|Ringraziamento|Agradecimento|Dankeschön|Shukrani|Matondi",
    tp_news: "Annonce|Announcement|Anuncio|Annuncio|Anúncio|Ankündigung|Tangazo|Sango",
    tp_flyer_biz: "Flyer d’entreprise|Business flyer|Folleto de empresa|Volantino aziendale|Folheto empresarial|Firmenflyer|Kipeperushi cha biashara|Flyer ya entreprise",
    tp_menu: "Menu restaurant|Restaurant menu|Menú de restaurante|Menù ristorante|Menu de restaurante|Speisekarte|Menyu ya mgahawa|Menu ya restaurant",
    tp_opening: "Ouverture|Grand opening|Inauguración|Inaugurazione|Inauguração|Eröffnung|Ufunguzi|Kofungola",
    tp_bfriday: "Vendredi noir|Black Friday|Black Friday|Black Friday|Black Friday|Black Friday|Black Friday|Black Friday",
    tp_product: "Produit|Product|Producto|Prodotto|Produto|Produkt|Bidhaa|Eloko",
    tp_rental: "Location|For rent|Alquiler|Affitto|Aluguel|Vermietung|Kupangisha|Kofutisa",
    tp_job: "Recrutement|Hiring|Reclutamiento|Assunzioni|Recrutamento|Stellenangebot|Ajira|Kozwa basali",
    tp_salon: "Beauté|Beauty|Belleza|Bellezza|Beleza|Schönheit|Urembo|Kitoko",
    tp_fitness: "Sport|Fitness|Fitness|Fitness|Fitness|Fitness|Mazoezi|Fitness",
    tp_tech: "Digital|Digital|Digital|Digitale|Digital|Digital|Kidijitali|Numérique",
    tp_concert: "Concert|Concert|Concierto|Concerto|Show|Konzert|Tamasha|Concert",
    tp_church: "Culte|Service|Culto|Culto|Culto|Gottesdienst|Ibada|Losambo",
    tp_birthday: "Anniversaire|Birthday|Cumpleaños|Compleanno|Aniversário|Geburtstag|Siku ya kuzaliwa|Mokolo ya mbotama",
    tp_webinar: "Webinaire|Webinar|Seminario web|Webinar|Webinar|Webinar|Warsha mtandaoni|Webinaire",
    tp_conference: "Conférence|Conference|Conferencia|Conferenza|Conferência|Konferenz|Mkutano|Conférence",
    tp_course: "Formation|Training|Formación|Formazione|Formação|Weiterbildung|Mafunzo|Liteya",
    tp_school: "École|School|Escuela|Scuola|Escola|Schule|Shule|Kelasi",
    tp_card_dark: "Carte sombre|Dark card|Tarjeta oscura|Biglietto scuro|Cartão escuro|Dunkle Karte|Kadi nyeusi|Carte ya molili",
    tp_card_gold: "Carte dorée|Gold card|Tarjeta dorada|Biglietto oro|Cartão dourado|Goldene Karte|Kadi ya dhahabu|Carte ya wolo",
    tp_wedding: "Mariage|Wedding|Boda|Matrimonio|Casamento|Hochzeit|Harusi|Libala",
    tpc_all: "Tous|All|Todos|Tutti|Todos|Alle|Zote|Nyonso",
    tpc_social: "Réseaux|Social|Redes|Social|Redes|Social|Mitandao|Réseaux",
    tpc_biz: "Business|Business|Negocios|Business|Negócios|Business|Biashara|Business",
    tpc_event: "Événements|Events|Eventos|Eventi|Eventos|Events|Matukio|Événements",
    tpc_edu: "Formation|Education|Educación|Formazione|Educação|Bildung|Elimu|Liteya",
    tpc_card: "Cartes|Cards|Tarjetas|Biglietti|Cartões|Karten|Kadi|Ba cartes",
    tpc_other: "Autre|Other|Otro|Altro|Outro|Andere|Nyingine|Mosusu",
    ph_hl1: "Service fiable|Reliable service|Servicio confiable|Servizio affidabile|Serviço confiável|Zuverlässiger Service|Huduma ya kuaminika|Mosala ya bondimi",
    ph_hl2: "Qualité garantie|Guaranteed quality|Calidad garantizada|Qualità garantita|Qualidade garantida|Garantierte Qualität|Ubora uliohakikishwa|Kalite ya bondimi",
    ph_hl3: "Livraison rapide|Fast delivery|Entrega rápida|Consegna veloce|Entrega rápida|Schnelle Lieferung|Uwasilishaji wa haraka|Kokómisa noki",
    ph_word_day: "Motivation du jour|Motivation of the day|Motivación del día|Motivazione del giorno|Motivação do dia|Motivation des Tages|Hamasa ya leo|Motivasiyo ya lelo",
    ph_verse: "Écrivez ici votre verset ou votre pensée du jour|Write your verse or thought of the day here|Escriba aquí su versículo o pensamiento del día|Scrivi qui il tuo versetto o pensiero del giorno|Escreva aqui o seu versículo ou pensamento do dia|Schreiben Sie hier Ihren Vers oder Gedanken des Tages|Andika hapa mstari wako au wazo la siku|Koma awa verset to makanisi na yo ya mokolo",
    ph_verse_ref: "Livre 1:1|Book 1:1|Libro 1:1|Libro 1:1|Livro 1:1|Buch 1:1|Kitabu 1:1|Buku 1:1",
    ph_thanks: "Merci|Thank you|Gracias|Grazie|Obrigado|Danke|Asante|Matondi",
    ph_thanks_s: "Merci pour votre confiance et votre soutien|Thank you for your trust and support|Gracias por su confianza y apoyo|Grazie per la fiducia e il sostegno|Obrigado pela confiança e pelo apoio|Danke für Ihr Vertrauen und Ihre Unterstützung|Asante kwa imani na msaada wenu|Matondi mpo na bondimi mpe lisungi na bino",
    ph_notice: "Annonce|Notice|Aviso|Avviso|Aviso|Hinweis|Tangazo|Sango",
    ph_svc_h: "Nos services|Our services|Nuestros servicios|I nostri servizi|Nossos serviços|Unsere Leistungen|Huduma zetu|Misala na biso",
    ph_svc1: "Service professionnel|Professional service|Servicio profesional|Servizio professionale|Serviço profissional|Professioneller Service|Huduma ya kitaalamu|Mosala ya mayele",
    ph_svc2: "Conseil et accompagnement|Advice and support|Asesoramiento y apoyo|Consulenza e supporto|Aconselhamento e apoio|Beratung und Betreuung|Ushauri na msaada|Toli mpe lisungi",
    ph_svc3: "Résultats garantis|Guaranteed results|Resultados garantizados|Risultati garantiti|Resultados garantidos|Garantierte Ergebnisse|Matokeo yaliyohakikishwa|Mbuma ya bondimi",
    ph_menu: "Notre menu|Our menu|Nuestro menú|Il nostro menù|Nosso menu|Unsere Speisekarte|Menyu yetu|Menu na biso",
    ph_dish1: "Poulet braisé — 8 000|Grilled chicken — 8,000|Pollo a la brasa — 8.000|Pollo alla brace — 8.000|Frango assado — 8.000|Grillhähnchen — 8.000|Kuku wa kuchoma — 8,000|Ndoke ya kotumba — 8 000",
    ph_dish2: "Poisson grillé — 10 000|Grilled fish — 10,000|Pescado a la parrilla — 10.000|Pesce alla griglia — 10.000|Peixe grelhado — 10.000|Gegrillter Fisch — 10.000|Samaki wa kuchoma — 10,000|Mbisi ya kotumba — 10 000",
    ph_dish3: "Riz sauté — 5 000|Fried rice — 5,000|Arroz salteado — 5.000|Riso saltato — 5.000|Arroz salteado — 5.000|Gebratener Reis — 5.000|Wali wa kukaanga — 5,000|Loso ya kokaanga — 5 000",
    ph_dish4: "Jus frais — 2 000|Fresh juice — 2,000|Jugo fresco — 2.000|Succo fresco — 2.000|Suco fresco — 2.000|Frischer Saft — 2.000|Juisi safi — 2,000|Maji ya mbuma — 2 000",
    ph_open_a: "Grande ouverture|Grand opening|Gran inauguración|Grande apertura|Grande inauguração|Große Eröffnung|Ufunguzi mkuu|Kofungola monene",
    ph_new: "Nouveauté|New arrival|Novedad|Novità|Novidade|Neuheit|Kipya|Sika",
    ph_rent: "À louer|For rent|Se alquila|Affittasi|Aluga-se|Zu vermieten|Inapangishwa|À louer",
    ph_hire: "Nous recrutons|We are hiring|Estamos contratando|Stiamo assumendo|Estamos contratando|Wir stellen ein|Tunaajiri|Tozali kozwa basali",
    ph_artist: "Nom de l’artiste|Artist name|Nombre del artista|Nome dell’artista|Nome do artista|Name des Künstlers|Jina la msanii|Nkombo ya moyembi",
    ph_concert: "Concert live|Live concert|Concierto en vivo|Concerto dal vivo|Show ao vivo|Live-Konzert|Tamasha la moja kwa moja|Concert ya direct",
    ph_speaker: "Intervenant invité|Guest speaker|Orador invitado|Relatore ospite|Palestrante convidado|Gastredner|Mzungumzaji mgeni|Orateur invité",
    ph_service: "Culte du dimanche|Sunday service|Servicio dominical|Culto domenicale|Culto de domingo|Sonntagsgottesdienst|Ibada ya Jumapili|Losambo ya Eyenga",
    ph_bday: "Joyeux anniversaire|Happy birthday|Feliz cumpleaños|Buon compleanno|Feliz aniversário|Alles Gute zum Geburtstag|Heri ya kuzaliwa|Esengo ya mokolo ya mbotama",
    ph_webinar: "Webinaire en direct|Live webinar|Seminario web en vivo|Webinar dal vivo|Webinar ao vivo|Live-Webinar|Warsha ya mtandaoni|Webinaire ya direct",
    ph_conf: "Conférence internationale|International conference|Conferencia internacional|Conferenza internazionale|Conferência internacional|Internationale Konferenz|Mkutano wa kimataifa|Congrès ya mikili",
    ph_enroll: "Inscriptions ouvertes|Enrollment open|Inscripciones abiertas|Iscrizioni aperte|Inscrições abertas|Anmeldung geöffnet|Usajili umefunguliwa|Bokomisa nkombo efungwami",
    ph_course: "Formation professionnelle|Professional training|Formación profesional|Formazione professionale|Formação profissional|Berufliche Weiterbildung|Mafunzo ya kitaalamu|Liteya ya mayele",
    ph_course_s: "Apprenez à votre rythme, avec un certificat à la fin|Learn at your own pace, with a certificate at the end|Aprenda a su ritmo, con certificado al final|Impara con i tuoi tempi, con certificato finale|Aprenda ao seu ritmo, com certificado no final|Lernen Sie in Ihrem Tempo, mit Zertifikat am Ende|Jifunze kwa kasi yako, na cheti mwishoni|Yekola na mbango na yo, na satifika na suka",
    ph_register: "Inscrivez-vous maintenant|Sign up now|Inscríbase ahora|Iscriviti ora|Inscreva-se agora|Jetzt anmelden|Jiandikishe sasa|Komisa nkombo sikoyo",
    ph_fit: "Transformez votre corps|Transform your body|Transforme su cuerpo|Trasforma il tuo corpo|Transforme o seu corpo|Verändern Sie Ihren Körper|Badilisha mwili wako|Bongola nzoto na yo",
    ph_beauty: "Beauté et élégance|Beauty and elegance|Belleza y elegancia|Bellezza ed eleganza|Beleza e elegância|Schönheit und Eleganz|Urembo na umaridadi|Kitoko mpe elegance",
    ph_digital: "Solutions digitales|Digital solutions|Soluciones digitales|Soluzioni digitali|Soluções digitais|Digitale Lösungen|Suluhisho za kidijitali|Bisaleli ya numérique",
    ph_live: "En direct|Live|En vivo|Live|Ao vivo|Live|Moja kwa moja|Direct",
    tp_off: "Modèles officiels|Official templates|Plantillas oficiales|Modelli ufficiali|Modelos oficiais|Offizielle Vorlagen|Violezo rasmi|Ba modèles ya officiel",
    tp_off_load: "Chargement des modèles…|Loading templates…|Cargando plantillas…|Caricamento modelli…|Carregando modelos…|Vorlagen werden geladen…|Inapakia violezo…|Tozali kozwa ba modèles…",
    tp_off_err: "Les modèles officiels sont indisponibles pour le moment.|Official templates are unavailable right now.|Las plantillas oficiales no están disponibles ahora.|I modelli ufficiali non sono disponibili al momento.|Os modelos oficiais não estão disponíveis agora.|Die offiziellen Vorlagen sind gerade nicht verfügbar.|Violezo rasmi havipatikani kwa sasa.|Ba modèles ya officiel ezali te sikoyo.",
    tp_off_none: "Aucun modèle officiel pour l’instant.|No official templates yet.|Aún no hay plantillas oficiales.|Ancora nessun modello ufficiale.|Ainda não há modelos oficiais.|Noch keine offiziellen Vorlagen.|Bado hakuna violezo rasmi.|Modèle ya officiel ezali naino te.",
    tp_off_fail: "Ce modèle n’a pas pu s’ouvrir. Réessayez.|This template could not be opened. Try again.|No se pudo abrir esta plantilla. Inténtelo de nuevo.|Impossibile aprire questo modello. Riprova.|Não foi possível abrir este modelo. Tente novamente.|Diese Vorlage konnte nicht geöffnet werden. Versuchen Sie es erneut.|Kiolezo hiki hakikuweza kufunguliwa. Jaribu tena.|Modèle oyo efungwamaki te. Meká lisusu.",
    ad_title: "Publier comme modèle officiel|Publish as official template|Publicar como plantilla oficial|Pubblica come modello ufficiale|Publicar como modelo oficial|Als offizielle Vorlage veröffentlichen|Chapisha kama kiolezo rasmi|Pesa lokola modèle ya officiel",
    ad_hint: "Seul l’administrateur voit cette carte. Le travail en cours devient un modèle visible dans l’onglet Modèles de tous les utilisateurs, qui peuvent le modifier.|Only the administrator sees this card. The current work becomes a template shown in everyone’s Templates tab, and they can edit it.|Solo el administrador ve esta tarjeta. El trabajo actual se convierte en una plantilla visible en la pestaña Plantillas de todos, que pueden editarla.|Solo l’amministratore vede questa scheda. Il lavoro attuale diventa un modello visibile nella scheda Modelli di tutti, che possono modificarlo.|Só o administrador vê este cartão. O trabalho atual torna-se um modelo visível na aba Modelos de todos, que podem editá-lo.|Nur der Administrator sieht diese Karte. Die aktuelle Arbeit wird zu einer Vorlage im Reiter Vorlagen für alle, die sie bearbeiten können.|Msimamizi pekee ndiye anaona kadi hii. Kazi ya sasa inakuwa kiolezo kinachoonekana kwenye kichupo cha Violezo cha kila mtu, nao wanaweza kukihariri.|Administrateur kaka ye amonaka carte oyo. Mosala ezali kosalama ekokoma modèle oyo bato nyonso bakomona, mpe bakoki kobongola yango.",
    ad_name: "Titre du modèle|Template title|Título de la plantilla|Titolo del modello|Título do modelo|Titel der Vorlage|Jina la kiolezo|Nkombo ya modèle",
    ad_cat: "Catégorie|Category|Categoría|Categoria|Categoria|Kategorie|Kategoria|Catégorie",
    ad_publish: "Publier|Publish|Publicar|Pubblica|Publicar|Veröffentlichen|Chapisha|Pesa",
    ad_update: "Mettre à jour le modèle|Update the template|Actualizar la plantilla|Aggiorna il modello|Atualizar o modelo|Vorlage aktualisieren|Sasisha kiolezo|Bongisa modèle",
    ad_draft: "Enregistrer en brouillon|Save as draft|Guardar como borrador|Salva come bozza|Guardar como rascunho|Als Entwurf speichern|Hifadhi kama rasimu|Kobomba brouillon",
    ad_new: "Nouveau modèle|New template|Nueva plantilla|Nuovo modello|Novo modelo|Neue Vorlage|Kiolezo kipya|Modèle ya sika",
    ad_list: "Tous les modèles|All templates|Todas las plantillas|Tutti i modelli|Todos os modelos|Alle Vorlagen|Violezo vyote|Ba modèles nyonso",
    ad_pub_s: "Publié|Published|Publicado|Pubblicato|Publicado|Veröffentlicht|Imechapishwa|Epesami",
    ad_draft_s: "Brouillon|Draft|Borrador|Bozza|Rascunho|Entwurf|Rasimu|Brouillon",
    ad_unpub: "Retirer|Unpublish|Retirar|Ritira|Retirar|Zurückziehen|Ondoa|Longola",
    ad_del: "Supprimer|Delete|Eliminar|Elimina|Excluir|Löschen|Futa|Kolongola",
    ad_none: "Aucun modèle pour l’instant.|No templates yet.|Aún no hay plantillas.|Ancora nessun modello.|Ainda não há modelos.|Noch keine Vorlagen.|Bado hakuna violezo.|Modèle ezali naino te.",
    ad_saved: "Modèle publié : les utilisateurs le voient maintenant.|Template published: users can see it now.|Plantilla publicada: los usuarios ya la ven.|Modello pubblicato: gli utenti lo vedono ora.|Modelo publicado: os usuários já o veem.|Vorlage veröffentlicht: Nutzer sehen sie jetzt.|Kiolezo kimechapishwa: watumiaji wanakiona sasa.|Modèle epesami : basaleli bamoni yango sikoyo.",
    ad_saved_d: "Brouillon enregistré (invisible pour les utilisateurs).|Draft saved (hidden from users).|Borrador guardado (oculto para los usuarios).|Bozza salvata (non visibile agli utenti).|Rascunho guardado (oculto para os usuários).|Entwurf gespeichert (für Nutzer unsichtbar).|Rasimu imehifadhiwa (haionekani kwa watumiaji).|Brouillon ebombami (basaleli bamoni yango te).",
    ad_deleted: "Modèle supprimé.|Template deleted.|Plantilla eliminada.|Modello eliminato.|Modelo excluído.|Vorlage gelöscht.|Kiolezo kimefutwa.|Modèle elongolami.",
    ad_confirm: "Supprimer ce modèle pour tous les utilisateurs ?|Delete this template for all users?|¿Eliminar esta plantilla para todos los usuarios?|Eliminare questo modello per tutti gli utenti?|Excluir este modelo para todos os usuários?|Diese Vorlage für alle Nutzer löschen?|Kufuta kiolezo hiki kwa watumiaji wote?|Kolongola modèle oyo mpo na basaleli nyonso?",
    ad_wait: "Envoi en cours…|Sending…|Enviando…|Invio in corso…|Enviando…|Wird gesendet…|Inatuma…|Tozali kotinda…",
    ad_editing: "Modèle en cours de modification|Template being edited|Plantilla en edición|Modello in modifica|Modelo em edição|Vorlage in Bearbeitung|Kiolezo kinahaririwa|Modèle ezali kobongolama",
    sh_heart: "Cœur|Heart|Corazón|Cuore|Coração|Herz|Moyo|Motema",
    sh_burst: "Éclat|Burst|Estallido|Scoppio|Explosão|Stern|Mlipuko|Likwa",
    sh_arrow: "Flèche|Arrow|Flecha|Freccia|Seta|Pfeil|Mshale|Flèche",
    sh_diamond: "Losange|Diamond|Rombo|Rombo|Losango|Raute|Almasi|Losange",
    fm_web: "Bannière web|Web banner|Banner web|Banner web|Banner web|Web-Banner|Bango la wavuti|Bannière ya web",
    fm_rollup: "Roll-up (bâche)|Roll-up banner|Roll-up (lona)|Roll-up (telo)|Roll-up (lona)|Roll-up-Banner|Roll-up (bango)|Roll-up",
    fm_postcard: "Carte postale|Postcard|Postal|Cartolina|Cartão-postal|Postkarte|Kadi ya posta|Carte postale",
    fm_fbevent: "Événement|Event cover|Evento|Evento|Evento|Veranstaltung|Tukio|Événement",
    s_filter: "Filtre photo|Photo filter|Filtro de foto|Filtro foto|Filtro de foto|Fotofilter|Kichujio cha picha|Filtre ya foto",
    fl_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Kein|Hakuna|Moko te",
    fl_bw: "Noir et blanc|Black and white|Blanco y negro|Bianco e nero|Preto e branco|Schwarzweiß|Nyeusi na nyeupe|Moindo mpe pembe",
    fl_sepia: "Sépia|Sepia|Sepia|Seppia|Sépia|Sepia|Sepia|Sepia",
    fl_vivid: "Éclatant|Vivid|Vívido|Vivido|Vívido|Lebendig|Angavu|Ya makasi",
    fl_fade: "Doux|Soft|Suave|Soft|Suave|Sanft|Laini|Pɛtɛɛ",
    fl_warm: "Chaud|Warm|Cálido|Caldo|Quente|Warm|Joto|Moto",
    fl_cool: "Froid|Cool|Frío|Freddo|Frio|Kühl|Baridi|Malili",
    fl_dark: "Sombre|Dark|Oscuro|Scuro|Escuro|Dunkel|Giza|Molili",
    s_blur: "Flou|Blur|Desenfoque|Sfocatura|Desfoque|Unschärfe|Ukungu|Mwa fulu",
    s_quality: "Qualité d’export|Export quality|Calidad de exportación|Qualità di esportazione|Qualidade de exportação|Exportqualität|Ubora wa kutoa|Kalite ya kobimisa",
    q_std: "Standard|Standard|Estándar|Standard|Padrão|Standard|Kawaida|Standard",
    q_hi: "Haute définition|High definition|Alta definición|Alta definizione|Alta definição|Hohe Auflösung|Ubora wa juu|Kalite likolo",
    q_note: "La haute définition double la finesse de l’image (PNG, JPEG et PDF). Elle est réduite automatiquement si l’image devient trop grande pour le téléphone.|High definition doubles the image sharpness (PNG, JPEG and PDF). It is lowered automatically if the image would be too large for the phone.|La alta definición duplica la nitidez de la imagen (PNG, JPEG y PDF). Se reduce sola si la imagen es demasiado grande para el teléfono.|L’alta definizione raddoppia la nitidezza dell’immagine (PNG, JPEG e PDF). Si riduce da sola se l’immagine è troppo grande per il telefono.|A alta definição duplica a nitidez da imagem (PNG, JPEG e PDF). Ela diminui sozinha se a imagem ficar grande demais para o telefone.|Die hohe Auflösung verdoppelt die Bildschärfe (PNG, JPEG und PDF). Sie wird automatisch verringert, wenn das Bild für das Telefon zu groß wird.|Ubora wa juu unaongeza makali ya picha mara mbili (PNG, JPEG na PDF). Unapunguzwa wenyewe ikiwa picha ni kubwa mno kwa simu.|Kalite likolo ekómisi kitoko ya elilingi mbala mibale (PNG, JPEG mpe PDF). Ekitisami yango moko soki elilingi ezali monene mingi mpo na telefone.",
    o_copyimg: "Copier l’image|Copy the image|Copiar la imagen|Copia l’immagine|Copiar a imagem|Bild kopieren|Nakili picha|Kokopi elilingi",
    o_copyrich: "Copier avec les couleurs|Copy with colours|Copiar con colores|Copia con i colori|Copiar com as cores|Mit Farben kopieren|Nakili na rangi|Kokopi na langi",
    o_rich_note: "Les couleurs ne passent pas dans un message WhatsApp, Facebook ou Instagram écrit en texte simple. Pour les garder, envoyez l’image (Partager ou Copier l’image) : elle convient aussi pour un statut. « Copier avec les couleurs » fonctionne dans Gmail, Word ou Notes.|Colours do not survive in a plain-text WhatsApp, Facebook or Instagram message. To keep them, send the image (Share or Copy the image): it also works for a status. “Copy with colours” works in Gmail, Word or Notes.|Los colores no se mantienen en un mensaje de texto simple de WhatsApp, Facebook o Instagram. Para conservarlos, envíe la imagen (Compartir o Copiar la imagen): sirve también para un estado. «Copiar con colores» funciona en Gmail, Word o Notas.|I colori non restano in un messaggio di solo testo su WhatsApp, Facebook o Instagram. Per mantenerli invia l’immagine (Condividi o Copia l’immagine): va bene anche per uno stato. «Copia con i colori» funziona in Gmail, Word o Note.|As cores não ficam numa mensagem de texto simples do WhatsApp, Facebook ou Instagram. Para mantê-las, envie a imagem (Partilhar ou Copiar a imagem): serve também para um status. «Copiar com as cores» funciona no Gmail, Word ou Notas.|Farben bleiben in einer reinen Textnachricht bei WhatsApp, Facebook oder Instagram nicht erhalten. Senden Sie dafür das Bild (Teilen oder Bild kopieren): Es eignet sich auch für einen Status. «Mit Farben kopieren» funktioniert in Gmail, Word oder Notizen.|Rangi hazibaki katika ujumbe wa maandishi ya kawaida wa WhatsApp, Facebook au Instagram. Ili kuzihifadhi, tuma picha (Shiriki au Nakili picha): inafaa pia kwa hali. «Nakili na rangi» inafanya kazi kwenye Gmail, Word au Notes.|Langi ekotikala te na nsango ya makomi ya pɛtɛɛ ya WhatsApp, Facebook to Instagram. Mpo na kobomba yango, tinda elilingi (Kokabola to Kokopi elilingi) : ebongi mpe mpo na status. «Kokopi na langi» esalaka na Gmail, Word to Notes.",
    o_copied_img: "Image copiée.|Image copied.|Imagen copiada.|Immagine copiata.|Imagem copiada.|Bild kopiert.|Picha imenakiliwa.|Elilingi ekopami.",
    o_copied_rich: "Texte copié avec ses couleurs.|Text copied with its colours.|Texto copiado con sus colores.|Testo copiato con i suoi colori.|Texto copiado com as suas cores.|Text mit Farben kopiert.|Maandishi yamenakiliwa na rangi zake.|Makomi ekopami na langi na yango.",
    o_copy_fail: "Votre téléphone ne permet pas cette copie ici. Utilisez Partager ou télécharger l’image.|Your phone does not allow this copy here. Use Share or download the image.|Su teléfono no permite esta copia aquí. Use Compartir o descargue la imagen.|Il telefono non permette questa copia qui. Usa Condividi o scarica l’immagine.|O seu telefone não permite esta cópia aqui. Use Partilhar ou transfira a imagem.|Ihr Telefon erlaubt dieses Kopieren hier nicht. Nutzen Sie Teilen oder laden Sie das Bild herunter.|Simu yako hairuhusu nakala hii hapa. Tumia Shiriki au pakua picha.|Telefone na yo endimi kokopi oyo awa te. Salela Kokabola to zwa elilingi."
  };
  var DICT = {};
  Object.keys(RAW).forEach(function (k) { DICT[k] = RAW[k].split('|'); });
  var MISSING = [];
  /* Texte dans la langue choisie ; {0}, {1}… remplacés par les valeurs données. Une clé inconnue est notée (pour les tests) et rendue telle quelle. */
  function tr(key) {
    var row = DICT[key], i = LANGS.indexOf(ctx.lang), s;
    if (i < 0) i = 1;
    if (row) s = row[i] || row[1] || row[0];
    else {
      s = key;
      try { var t = ctx.t(key); if (t && t !== key) s = t; } catch (e) { /* ignore */ }
      if (s === key && MISSING.indexOf(key) < 0) MISSING.push(key);
    }
    for (var a = 1; a < arguments.length; a++) s = s.split('{' + (a - 1) + '}').join(arguments[a]);
    return s;
  }

  /* ================================================================ API PUBLIQUE */
  function mountBio(host, o) { o = Object.assign({}, o || {}, { mode: 'bio' }); return mountStudio(host, o); }
  var api = {
    mountStudio: mountStudio,
    mountBio: mountBio,
    _t: { DICT: DICT, MISSING: MISSING, LANGS: LANGS, FONTS: FONTS, PRESETS: PRESETS, FORMATS: FORMATS, TPLS: TPLS, PATS: PATS, TEXS: TEXS, FXS: FXS, DECS: DECS, drawBg: drawBg, drawText: drawText, newText: newText, bgClean: bgClean, TPL_META: TPL_META, TPL_CATS: TPL_CATS, SCENES: SCENES, PALS: PALS, tr: tr, setLang: function (l) { ctx.lang = l; } }
  };
  root.CNDesign = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
