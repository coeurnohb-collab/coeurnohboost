/* ================= STATUTS (STORIES) : écran de création façon Instagram =================
   Module chargé à la demande quand on touche « Ta story » (voir openStoryPicker dans script.js).
   - Choix de la source : galerie, appareil photo, ou statut texte sur fond de couleur.
   - Aperçu plein écran, texte à ajouter (photo : écrit dans l'image ; vidéo : enregistré à côté).
   - Statut texte : dessiné dans une image 1080x1920 puis envoyé comme une photo normale
     (aucune règle Firestore à changer : le document « stories » garde les mêmes champs).
   - Un seul envoi à la fois, barre de progression, bouton Annuler, messages clairs.
   Couleurs : anneau et fonds de statuts aux couleurs d'Instagram (exception demandée pour les statuts). */
(function (root) {
  'use strict';

  var MAX_CAPTION = 160;
  var MAX_VIDEO_MB = 50;
  var MAX_IMAGE_MB = 10;
  var MAX_VIDEO_SEC = 120;

  var D = {
    fr: { title: 'Nouvelle story', close: 'Fermer', gallery: 'Galerie', camera: 'Appareil photo', text: 'Texte', pickT: 'Ajoute à ta story', pickS: 'Elle reste visible 24 heures.', change: 'Changer', publish: 'Publier', sending: 'Envoi en cours', cancel: 'Annuler', cap: 'Ajoute un texte…', capShort: 'Texte', typeHere: 'Écris ton statut', bg: 'Couleur de fond', tooBig: 'Fichier trop volumineux (max {n} Mo).', tooLong: 'Vidéo trop longue (max {n} secondes).', notMedia: 'Choisis une photo ou une vidéo.', empty: 'Écris quelque chose avant de publier.', done: 'Story publiée.', fail: "L'envoi a échoué. Réessaie.", retry: 'Réessayer', noRender: "Impossible de préparer l'image." },
    en: { title: 'New story', close: 'Close', gallery: 'Gallery', camera: 'Camera', text: 'Text', pickT: 'Add to your story', pickS: 'It stays visible for 24 hours.', change: 'Change', publish: 'Share', sending: 'Uploading', cancel: 'Cancel', cap: 'Add text…', capShort: 'Text', typeHere: 'Write your status', bg: 'Background colour', tooBig: 'File too large (max {n} MB).', tooLong: 'Video too long (max {n} seconds).', notMedia: 'Choose a photo or a video.', empty: 'Write something before sharing.', done: 'Story shared.', fail: 'Upload failed. Try again.', retry: 'Try again', noRender: 'Could not prepare the image.' },
    es: { title: 'Nueva historia', close: 'Cerrar', gallery: 'Galería', camera: 'Cámara', text: 'Texto', pickT: 'Añade a tu historia', pickS: 'Se ve durante 24 horas.', change: 'Cambiar', publish: 'Publicar', sending: 'Enviando', cancel: 'Cancelar', cap: 'Añade un texto…', capShort: 'Texto', typeHere: 'Escribe tu estado', bg: 'Color de fondo', tooBig: 'Archivo demasiado grande (máx. {n} MB).', tooLong: 'Vídeo demasiado largo (máx. {n} segundos).', notMedia: 'Elige una foto o un vídeo.', empty: 'Escribe algo antes de publicar.', done: 'Historia publicada.', fail: 'El envío falló. Inténtalo de nuevo.', retry: 'Reintentar', noRender: 'No se pudo preparar la imagen.' },
    it: { title: 'Nuova storia', close: 'Chiudi', gallery: 'Galleria', camera: 'Fotocamera', text: 'Testo', pickT: 'Aggiungi alla tua storia', pickS: 'Resta visibile per 24 ore.', change: 'Cambia', publish: 'Pubblica', sending: 'Invio in corso', cancel: 'Annulla', cap: 'Aggiungi un testo…', capShort: 'Testo', typeHere: 'Scrivi il tuo stato', bg: 'Colore di sfondo', tooBig: 'File troppo grande (max {n} MB).', tooLong: 'Video troppo lungo (max {n} secondi).', notMedia: 'Scegli una foto o un video.', empty: 'Scrivi qualcosa prima di pubblicare.', done: 'Storia pubblicata.', fail: 'Invio non riuscito. Riprova.', retry: 'Riprova', noRender: "Impossibile preparare l'immagine." },
    pt: { title: 'Novo story', close: 'Fechar', gallery: 'Galeria', camera: 'Câmara', text: 'Texto', pickT: 'Adiciona ao teu story', pickS: 'Fica visível durante 24 horas.', change: 'Mudar', publish: 'Publicar', sending: 'A enviar', cancel: 'Cancelar', cap: 'Adiciona um texto…', capShort: 'Texto', typeHere: 'Escreve o teu estado', bg: 'Cor de fundo', tooBig: 'Ficheiro demasiado grande (máx. {n} MB).', tooLong: 'Vídeo demasiado longo (máx. {n} segundos).', notMedia: 'Escolhe uma foto ou um vídeo.', empty: 'Escreve algo antes de publicar.', done: 'Story publicado.', fail: 'O envio falhou. Tenta de novo.', retry: 'Tentar de novo', noRender: 'Não foi possível preparar a imagem.' },
    de: { title: 'Neue Story', close: 'Schließen', gallery: 'Galerie', camera: 'Kamera', text: 'Text', pickT: 'Zu deiner Story hinzufügen', pickS: 'Sie bleibt 24 Stunden sichtbar.', change: 'Ändern', publish: 'Teilen', sending: 'Wird gesendet', cancel: 'Abbrechen', cap: 'Text hinzufügen…', capShort: 'Text', typeHere: 'Schreibe deinen Status', bg: 'Hintergrundfarbe', tooBig: 'Datei zu groß (max. {n} MB).', tooLong: 'Video zu lang (max. {n} Sekunden).', notMedia: 'Wähle ein Foto oder ein Video.', empty: 'Schreibe etwas, bevor du teilst.', done: 'Story geteilt.', fail: 'Senden fehlgeschlagen. Versuche es erneut.', retry: 'Erneut versuchen', noRender: 'Das Bild konnte nicht vorbereitet werden.' },
    sw: { title: 'Hadithi mpya', close: 'Funga', gallery: 'Picha zilizohifadhiwa', camera: 'Kamera', text: 'Maandishi', pickT: 'Ongeza kwenye hadithi yako', pickS: 'Inaonekana kwa saa 24.', change: 'Badilisha', publish: 'Chapisha', sending: 'Inatuma', cancel: 'Ghairi', cap: 'Ongeza maandishi…', capShort: 'Maandishi', typeHere: 'Andika hali yako', bg: 'Rangi ya nyuma', tooBig: 'Faili ni kubwa mno (kiwango cha juu {n} MB).', tooLong: 'Video ni ndefu mno (kiwango cha juu sekunde {n}).', notMedia: 'Chagua picha au video.', empty: 'Andika kitu kabla ya kuchapisha.', done: 'Hadithi imechapishwa.', fail: 'Kutuma kumeshindwa. Jaribu tena.', retry: 'Jaribu tena', noRender: 'Imeshindwa kuandaa picha.' },
    ln: { title: 'Story ya sika', close: 'Kanga', gallery: 'Biloko ya telefone', camera: 'Kamera', text: 'Makomi', pickT: 'Bakisa na story na yo', pickS: 'Emonani mpo na ngonga 24.', change: 'Bongola', publish: 'Pesa', sending: 'Ezali kotinda', cancel: 'Tika', cap: 'Bakisa makomi…', capShort: 'Makomi', typeHere: 'Koma makambo na yo', bg: 'Langi ya nsima', tooBig: 'Fichier monene mingi (mingi {n} Mo).', tooLong: 'Video molai mingi (mingi sekonde {n}).', notMedia: 'Pona foto to video.', empty: 'Koma eloko liboso ya kopesa.', done: 'Story epesami.', fail: 'Kotinda ekweyi. Meka lisusu.', retry: 'Meka lisusu', noRender: 'Foto ekokaki te kobongisama.' }
  };

  // Fonds des statuts texte : les trois couleurs de l'anneau Instagram + des couleurs unies.
  var BGS = [
    { id: 'ig', a: '#f09433', b: '#dc2743', c: '#bc1888' },
    { id: 'blue', a: '#0095f6', b: '#0095f6', c: '#0095f6' },
    { id: 'night', a: '#14263f', b: '#14263f', c: '#14263f' },
    { id: 'green', a: '#1f9d55', b: '#1f9d55', c: '#1f9d55' },
    { id: 'plum', a: '#6a2c91', b: '#6a2c91', c: '#6a2c91' },
    { id: 'red', a: '#d63031', b: '#d63031', c: '#d63031' },
    { id: 'gold', a: '#f39c1f', b: '#f39c1f', c: '#f39c1f' },
    { id: 'slate', a: '#28374f', b: '#28374f', c: '#28374f' }
  ];

  var LG = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  function lang() {
    var l = '';
    try { l = (root.currentLang || root.CN_LANG || (root.localStorage && root.localStorage.getItem('cn_lang')) || (root.document && root.document.documentElement.lang) || 'fr'); } catch (e) { l = 'fr'; }
    l = String(l || 'fr').slice(0, 2).toLowerCase();
    return LG.indexOf(l) >= 0 ? l : 'fr';
  }
  function T(k, v) {
    var d = D[lang()] || D.fr;
    var s = d[k] != null ? d[k] : (D.fr[k] != null ? D.fr[k] : k);
    if (v) s = s.replace(/\{(\w+)\}/g, function (m, n) { return v[n] != null ? v[n] : m; });
    return s;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) {
    var p = {
      x: '<path d="M18 6 6 18M6 6l12 12"/>',
      img: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-4.5-4.5L6 21"/>',
      cam: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>',
      txt: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
      back: '<path d="M15 18 9 12l6-6"/>'
    }[n] || '';
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  var CSS = [
    '.cns-comp{position:fixed;inset:0;z-index:3400;background:#000;color:#fff;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);font-family:var(--font,system-ui,sans-serif)}',
    '.cns-top{display:flex;align-items:center;gap:8px;padding:10px 12px}',
    '.cns-top h2{flex:1;margin:0;font-size:1rem;font-weight:700;text-align:center;color:#fff}',
    '.cns-ib{width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}',
    '.cns-ib:active{background:rgba(255,255,255,.28)}',
    '.cns-body{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;overflow:hidden}',
    '.cns-pick{width:100%;max-width:420px;padding:18px;display:flex;flex-direction:column;gap:12px}',
    '.cns-pick h3{margin:0 0 2px;font-size:1.15rem;color:#fff}',
    '.cns-pick p{margin:0 0 10px;color:rgba(255,255,255,.7);font-size:.9rem}',
    '.cns-opt{display:flex;align-items:center;gap:14px;width:100%;padding:16px;border:0;border-radius:16px;background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:1rem;font-weight:600;text-align:left;cursor:pointer}',
    '.cns-opt:active{background:rgba(255,255,255,.2)}',
    '.cns-opt .cns-oi{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(45deg,#f09433,#dc2743 55%,#bc1888);color:#fff;flex:none}',
    '.cns-prev{position:relative;width:100%;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#000}',
    '.cns-prev img,.cns-prev video{max-width:100%;max-height:100%;object-fit:contain;display:block}',
    '.cns-capshow{position:absolute;left:12px;right:12px;bottom:18%;text-align:center;pointer-events:none}',
    '.cns-capshow span{display:inline-block;max-width:100%;padding:8px 14px;border-radius:12px;background:rgba(0,0,0,.62);color:#fff;font-size:1.05rem;font-weight:600;line-height:1.3;white-space:pre-wrap;word-break:break-word}',
    '.cns-bar{padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:10px;background:#000}',
    '.cns-cap{width:100%;box-sizing:border-box;border:1.5px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;border-radius:999px;padding:12px 16px;font:inherit;font-size:.95rem;outline:none}',
    '.cns-cap::placeholder{color:rgba(255,255,255,.55)}',
    '.cns-cap:focus{border-color:#0095f6}',
    '.cns-row{display:flex;gap:10px}',
    '.cns-btn{flex:1;border:0;border-radius:999px;padding:13px 16px;font:inherit;font-size:.95rem;font-weight:700;cursor:pointer;color:#fff;background:rgba(255,255,255,.16)}',
    '.cns-btn.cns-main{background:#0095f6}',
    '.cns-btn:disabled{opacity:.55;cursor:default}',
    '.cns-txt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:28px}',
    '.cns-txt textarea{width:100%;max-height:70%;background:transparent;border:0;outline:none;resize:none;text-align:center;color:#fff;font:inherit;font-weight:700;line-height:1.25;overflow:auto}',
    '.cns-txt textarea::placeholder{color:rgba(255,255,255,.6)}',
    '.cns-sw{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}',
    '.cns-sw button{width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.5);padding:0;cursor:pointer}',
    '.cns-sw button[aria-pressed="true"]{border-color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.35)}',
    '.cns-prog{display:none;height:4px;border-radius:999px;background:rgba(255,255,255,.25);overflow:hidden}',
    '.cns-prog i{display:block;height:100%;width:0;background:#0095f6;transition:width .2s}',
    '.cns-comp.cns-busy .cns-prog{display:block}',
    '.cns-msg{min-height:1.2em;font-size:.85rem;color:#ffb4b4;text-align:center}',
    '@media (prefers-reduced-motion:no-preference){.cns-comp{animation:spIn .18s ease-out}@keyframes spIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}}'
  ].join('\n');

  function addCss() {
    var d = root.document;
    if (!d || d.getElementById('cns-css')) return;
    var st = d.createElement('style');
    st.id = 'cns-css';
    st.textContent = CSS;
    d.head.appendChild(st);
  }

  /* ---------- dessin du texte dans une image ---------- */
  function wrapLines(ctx, text, maxW) {
    var out = [];
    String(text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(''); return; }
      var line = '';
      words.forEach(function (w) {
        // mot plus long que la ligne : on le coupe
        while (ctx.measureText(w).width > maxW && w.length > 1) {
          var cut = w.length;
          while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxW) cut--;
          if (line) { out.push(line); line = ''; }
          out.push(w.slice(0, cut));
          w = w.slice(cut);
        }
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else { line = test; }
      });
      if (line) out.push(line);
    });
    return out;
  }

  function fontStack() { return "700 {s}px 'CN Inter','Inter','Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif"; }

  function bgFill(ctx, w, h, bg) {
    if (bg.a === bg.c) { ctx.fillStyle = bg.a; ctx.fillRect(0, 0, w, h); return; }
    var g = ctx.createLinearGradient(0, h, w, 0);
    g.addColorStop(0, bg.a); g.addColorStop(0.5, bg.b); g.addColorStop(1, bg.c);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  function canvasToFile(canvas, name) {
    return new Promise(function (resolve, reject) {
      var done = function (blob) {
        if (!blob) { reject(new Error(T('noRender'))); return; }
        try { resolve(new root.File([blob], name, { type: blob.type || 'image/jpeg' })); } catch (e) { blob.name = name; resolve(blob); }
      };
      if (canvas.toBlob) canvas.toBlob(done, 'image/jpeg', 0.9); else reject(new Error(T('noRender')));
    });
  }

  function renderTextStatus(text, bg) {
    var W = 1080, H = 1920;
    var c = root.document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    bgFill(ctx, W, H, bg);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var maxW = W - 180, size = 112, lines;
    for (;;) {
      ctx.font = fontStack().replace('{s}', size);
      lines = wrapLines(ctx, text, maxW);
      var lh = size * 1.25;
      if ((lines.length * lh <= H - 520) || size <= 40) break;
      size -= 6;
    }
    var lineH = size * 1.25, top = H / 2 - (lines.length * lineH) / 2 + lineH / 2;
    lines.forEach(function (ln, i) { ctx.fillText(ln, W / 2, top + i * lineH); });
    return canvasToFile(c, 'statut-' + Date.now() + '.jpg');
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = root.URL.createObjectURL(file), im = new root.Image();
      im.onload = function () { resolve({ im: im, url: url }); };
      im.onerror = function () { root.URL.revokeObjectURL(url); reject(new Error(T('noRender'))); };
      im.src = url;
    });
  }

  function renderPhotoWithText(file, text) {
    return loadImage(file).then(function (o) {
      var im = o.im, max = 1600, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      var w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
      var c = root.document.createElement('canvas');
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.drawImage(im, 0, 0, w, h);
      root.URL.revokeObjectURL(o.url);
      var size = Math.round(Math.max(26, Math.min(w, h) * 0.055)), lines;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (;;) {
        ctx.font = fontStack().replace('{s}', size);
        lines = wrapLines(ctx, text, w * 0.84);
        if (lines.length <= 4 || size <= 22) break;
        size -= 3;
      }
      var lh = size * 1.3, padX = size * 0.7, padY = size * 0.45, bw = 0;
      lines.forEach(function (l) { bw = Math.max(bw, ctx.measureText(l).width); });
      var boxW = Math.min(w * 0.92, bw + padX * 2), boxH = lines.length * lh + padY * 2;
      var bx = (w - boxW) / 2, by = h * 0.8 - boxH / 2, r = size * 0.5;
      ctx.fillStyle = 'rgba(0,0,0,.62)';
      ctx.beginPath();
      ctx.moveTo(bx + r, by); ctx.lineTo(bx + boxW - r, by); ctx.quadraticCurveTo(bx + boxW, by, bx + boxW, by + r);
      ctx.lineTo(bx + boxW, by + boxH - r); ctx.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - r, by + boxH);
      ctx.lineTo(bx + r, by + boxH); ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
      ctx.lineTo(bx, by + r); ctx.quadraticCurveTo(bx, by, bx + r, by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      lines.forEach(function (ln, i) { ctx.fillText(ln, w / 2, by + padY + lh / 2 + i * lh); });
      return canvasToFile(c, 'story-' + Date.now() + '.jpg');
    });
  }

  function videoDuration(file) {
    return new Promise(function (resolve) {
      var v = root.document.createElement('video'), url = root.URL.createObjectURL(file), done = false;
      var end = function (d) { if (done) return; done = true; try { root.URL.revokeObjectURL(url); } catch (e) {} resolve(d); };
      v.preload = 'metadata';
      v.onloadedmetadata = function () { end(isFinite(v.duration) ? v.duration : 0); };
      v.onerror = function () { end(0); };
      setTimeout(function () { end(0); }, 6000);
      v.src = url;
    });
  }

  /* ---------- écran ---------- */
  var st = null;

  function close() {
    if (!st) return;
    if (st.xhrAbort) { try { st.xhrAbort(); } catch (e) {} }
    if (st.url) { try { root.URL.revokeObjectURL(st.url); } catch (e) {} }
    if (st.el && st.el.parentNode) st.el.parentNode.removeChild(st.el);
    root.document.removeEventListener('keydown', onKey, true);
    st = null;
  }
  function onKey(e) { if (e.key === 'Escape' && st && !st.busy) { e.stopPropagation(); close(); } }

  function msg(t) { var m = st && st.el.querySelector('.cns-msg'); if (m) m.textContent = t || ''; }

  function shell(inner) {
    st.el.innerHTML =
      '<div class="cns-top"><button type="button" class="cns-ib" data-cns="close" aria-label="' + esc(T('close')) + '">' + ic('x') + '</button><h2>' + esc(T('title')) + '</h2><span style="width:40px"></span></div>' +
      '<div class="cns-body">' + inner + '</div>';
  }

  function showPick() {
    st.mode = 'pick'; st.file = null;
    if (st.url) { try { root.URL.revokeObjectURL(st.url); } catch (e) {} st.url = null; }
    shell('<div class="cns-pick"><h3>' + esc(T('pickT')) + '</h3><p>' + esc(T('pickS')) + '</p>' +
      '<button type="button" class="cns-opt" data-cns="gallery"><span class="cns-oi">' + ic('img') + '</span>' + esc(T('gallery')) + '</button>' +
      '<button type="button" class="cns-opt" data-cns="camera"><span class="cns-oi">' + ic('cam') + '</span>' + esc(T('camera')) + '</button>' +
      '<button type="button" class="cns-opt" data-cns="text"><span class="cns-oi">' + ic('txt') + '</span>' + esc(T('text')) + '</button></div>');
  }

  function showPreview() {
    var f = st.file, isVideo = f.type.indexOf('video/') === 0;
    st.mode = 'media';
    st.url = root.URL.createObjectURL(f);
    var media = isVideo
      ? '<video src="' + st.url + '" playsinline muted loop autoplay></video>'
      : '<img src="' + st.url + '" alt="">';
    shell('<div class="cns-prev">' + media + '<div class="cns-capshow" hidden><span></span></div></div>' +
      '<div class="cns-bar"><input type="text" class="cns-cap" maxlength="' + MAX_CAPTION + '" placeholder="' + esc(T('cap')) + '" data-cns="cap" autocomplete="off">' +
      '<div class="cns-prog"><i></i></div><div class="cns-msg" role="status"></div>' +
      '<div class="cns-row"><button type="button" class="cns-btn" data-cns="change">' + esc(T('change')) + '</button><button type="button" class="cns-btn cns-main" data-cns="publish">' + esc(T('publish')) + '</button></div></div>');
  }

  function showText() {
    st.mode = 'text'; st.bg = st.bg || BGS[0];
    shell('<div class="cns-txt" data-bgbox><textarea data-cns="ttext" maxlength="220" rows="3" placeholder="' + esc(T('typeHere')) + '" aria-label="' + esc(T('typeHere')) + '"></textarea></div>' +
      '<div class="cns-bar" style="position:absolute;left:0;right:0;bottom:0;background:transparent"><div class="cns-sw" role="group" aria-label="' + esc(T('bg')) + '">' +
      BGS.map(function (b, i) { return '<button type="button" data-cns="bg" data-i="' + i + '" aria-pressed="' + (b.id === st.bg.id) + '" aria-label="' + esc(T('bg')) + ' ' + (i + 1) + '" style="background:' + (b.a === b.c ? b.a : 'linear-gradient(45deg,' + b.a + ',' + b.b + ',' + b.c + ')') + '"></button>'; }).join('') +
      '</div><div class="cns-prog"><i></i></div><div class="cns-msg" role="status"></div>' +
      '<div class="cns-row"><button type="button" class="cns-btn" data-cns="back">' + esc(T('cancel')) + '</button><button type="button" class="cns-btn cns-main" data-cns="publish">' + esc(T('publish')) + '</button></div></div>');
    paintBg();
    var ta = st.el.querySelector('textarea');
    if (ta) { fitText(ta); setTimeout(function () { try { ta.focus(); } catch (e) {} }, 60); }
  }

  function paintBg() {
    var box = st.el.querySelector('[data-bgbox]');
    if (!box) return;
    var b = st.bg;
    st.el.querySelector('.cns-body').style.background = b.a === b.c ? b.a : 'linear-gradient(45deg,' + b.a + ',' + b.b + ',' + b.c + ')';
    st.el.querySelectorAll('[data-cns="bg"]').forEach(function (x) { x.setAttribute('aria-pressed', String(BGS[+x.getAttribute('data-i')].id === b.id)); });
  }

  function fitText(ta) {
    var n = (ta.value || '').length;
    ta.style.fontSize = (n > 140 ? 22 : n > 80 ? 28 : n > 40 ? 34 : 42) + 'px';
  }

  function chooseFile(capture) {
    var inp = root.document.createElement('input');
    inp.type = 'file';
    inp.accept = capture ? 'image/*' : 'image/*,video/*';
    if (capture) inp.setAttribute('capture', 'environment');
    inp.style.display = 'none';
    root.document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (inp.parentNode) inp.parentNode.removeChild(inp);
      if (f) setFile(f);
    };
    inp.click();
  }

  function setFile(f) {
    if (!st) return;
    var isVideo = f.type.indexOf('video/') === 0, isImage = f.type.indexOf('image/') === 0;
    if (!isVideo && !isImage) { showPick(); msg(T('notMedia')); if (root.showToast) root.showToast(T('notMedia'), 'error'); return; }
    var maxMB = isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB;
    if (f.size > maxMB * 1024 * 1024) { if (root.showToast) root.showToast(T('tooBig', { n: maxMB }), 'error'); showPick(); return; }
    var go = function () { if (!st) return; st.file = f; showPreview(); };
    if (isVideo) {
      videoDuration(f).then(function (d) {
        if (d && d > MAX_VIDEO_SEC) { if (root.showToast) root.showToast(T('tooLong', { n: MAX_VIDEO_SEC }), 'error'); return; }
        go();
      });
    } else go();
  }

  function setBusy(on) {
    st.busy = on;
    st.el.classList.toggle('cns-busy', !!on);
    st.el.querySelectorAll('.cns-btn,.cns-cap,textarea,[data-cns="bg"]').forEach(function (x) { x.disabled = !!on; });
    var p = st.el.querySelector('[data-cns="publish"]');
    if (p) p.textContent = on ? T('sending') + '…' : T('publish');
  }
  function progress(p) { var i = st && st.el.querySelector('.cns-prog i'); if (i) i.style.width = p + '%'; }

  function isPermission(e) { return e && (e.code === 'permission-denied' || /permission|insufficient/i.test(String(e.message || ''))); }

  function publish() {
    if (!st || st.busy) return;
    var cu = st.ctx && st.ctx.user, db = st.ctx && st.ctx.db;
    if (!cu || !db) { if (root.openAuth) root.openAuth('register'); return; }
    msg('');
    var caption = '', prep;
    var isVideo = false;
    if (st.mode === 'text') {
      var ta = st.el.querySelector('textarea'), txt = (ta && ta.value || '').trim();
      if (!txt) { msg(T('empty')); return; }
      prep = renderTextStatus(txt, st.bg);
    } else {
      var inp = st.el.querySelector('.cns-cap');
      caption = ((inp && inp.value) || '').trim().slice(0, MAX_CAPTION);
      isVideo = st.file.type.indexOf('video/') === 0;
      prep = (!isVideo && caption) ? renderPhotoWithText(st.file, caption) : Promise.resolve(st.file);
    }
    setBusy(true); progress(3);
    prep.then(function (file) {
      if (!st) return null;
      var vid = file.type.indexOf('video/') === 0;
      return root.uploadFileToStorage(file, 'stories', { maxSizeMB: vid ? MAX_VIDEO_MB : MAX_IMAGE_MB + 10, onProgress: progress }).then(function (up) {
        var base = {
          uid: cu.uid,
          name: cu.username || cu.name || 'Coeurnoh',
          photoURL: cu.photoURL || null,
          mediaUrl: up.url,
          mediaType: vid ? 'video' : 'image',
          createdAt: new Date().toISOString()
        };
        // Vidéo : le texte est gardé à côté (champ « caption »). Si les règles de la base
        // refusent ce champ, la story est quand même publiée sans le texte.
        if (vid && caption) {
          return db.collection('stories').add(Object.assign({ caption: caption }, base)).catch(function (e) {
            if (isPermission(e)) return db.collection('stories').add(base);
            throw e;
          });
        }
        return db.collection('stories').add(base);
      });
    }).then(function (ref) {
      if (ref === null) return;
      if (root.showToast) root.showToast(T('done'), 'success');
      close();
      if (root.renderStoriesBar) root.renderStoriesBar();
    }).catch(function (e) {
      if (!st) return;
      setBusy(false); progress(0);
      var m = (e && e.message) || T('fail');
      msg(m);
      if (root.showToast) root.showToast(root.friendlyErrorMessage ? root.friendlyErrorMessage(e) : T('fail'), 'error');
    });
  }

  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-cns]');
    if (!b || !st) return;
    var a = b.getAttribute('data-cns');
    if (a === 'close') { if (!st.busy) close(); }
    else if (a === 'gallery') chooseFile(false);
    else if (a === 'camera') chooseFile(true);
    else if (a === 'text') { showText(); }
    else if (a === 'change' || a === 'back') { if (!st.busy) showPick(); }
    else if (a === 'bg') { st.bg = BGS[+b.getAttribute('data-i')] || BGS[0]; paintBg(); }
    else if (a === 'publish') publish();
  }
  function onInput(e) {
    var t = e.target;
    if (!st || !t || !t.getAttribute) return;
    var a = t.getAttribute('data-cns');
    if (a === 'ttext') fitText(t);
    if (a === 'cap') {
      var box = st.el.querySelector('.cns-capshow'), sp = box && box.querySelector('span');
      if (box && sp) { sp.textContent = t.value; box.hidden = !t.value.trim(); }
    }
  }

  // ctx = { user, db } : fournis par script.js (currentUser et db n'y sont pas des variables globales de window).
  function open(file, ctx) {
    if (!root.document) return;
    if (!ctx || !ctx.user || !ctx.db) { if (root.openAuth) root.openAuth('register'); return; }
    close();
    addCss();
    var el = root.document.createElement('div');
    el.className = 'cns-comp';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', T('title'));
    st = { el: el, ctx: ctx, mode: 'pick', file: null, url: null, bg: BGS[0], busy: false };
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    root.document.body.appendChild(el);
    root.document.addEventListener('keydown', onKey, true);
    if (file) setFile(file); else showPick();
  }

  root.CNStories = { open: open, close: close, T: T, D: D, BGS: BGS, renderTextStatus: renderTextStatus, wrapLines: wrapLines };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CNStories;
})(typeof window !== 'undefined' ? window : globalThis);
