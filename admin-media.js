/* admin-media.js — Administration : onglet « Vitrine & médias » (page administrateur uniquement).
   Une seule bibliothèque de photos et de vidéos, avec deux interrupteurs par média :
     • « Page d'accueil » : le média apparaît dans le panneau sous les boutons de connexion (billboard.js, jusqu'à 8 médias,
       changeable à tout moment, photos ou vidéos) ;
     • « Galerie Google » : le média a sa propre page publique /galerie/<id>-<titre> et entre dans le plan du site
       /sitemap-media.xml, pour Google Images et Google Vidéos (api/_lib/media-seo.js).
   Envoi des fichiers : Cloudinary (fonction uploadFileToStorage de admin.js). Réglages : Firestore pricing/media_center
   (document lisible par tous, modifiable par l'administrateur uniquement — même principe que pricing/auth_methods).
   Rien n'est supprimé de Cloudinary : retirer un média d'ici le retire seulement de l'accueil et de la galerie. */
(function () {
  'use strict';
  if (window.__cnMediaAdmin) return; window.__cnMediaAdmin = true;

  var DOC = 'media_center', MAX_ITEMS = 60, MAX_HOME = 8, ORIGIN = 'https://coeurnohuniverse.com';
  var MAX_IMG_MB = 10, MAX_VID_MB = 60;
  var S = { on: true, interval: 5, items: [], loaded: false, busy: false, saving: false };
  var root = null, st = null, saveTimer = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, el) { return (el || root).querySelector(sel); }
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

  /* ---------- style ---------- */
  function injectStyle() {
    if (document.getElementById('cnm-style')) return;
    st = document.createElement('style'); st.id = 'cnm-style';
    st.textContent = [
      '.cnm-card{background:#fff;border:1px solid #e3e8f0;border-radius:16px;padding:16px;margin-bottom:16px}',
      '.cnm-card h3{margin:0 0 4px;font-size:1.05rem}',
      '.cnm-card .cnm-sub{margin:0 0 12px;color:#5d6779;font-size:.86rem;line-height:1.5}',
      '.cnm-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #e3e8f0}.cnm-row:first-of-type{border-top:0}',
      '.cnm-row .cnm-txt{flex:1;min-width:0}.cnm-row .cnm-txt b{display:block;font-size:.95rem}.cnm-row .cnm-txt small{display:block;color:#5d6779;font-size:.8rem;line-height:1.4;margin-top:2px}',
      '.cnm-sw{appearance:none;-webkit-appearance:none;flex:none;width:48px;height:28px;border-radius:99px;background:#c3cad6;position:relative;cursor:pointer;border:0;outline-offset:3px;transition:background .15s}',
      '.cnm-sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s}',
      '.cnm-sw:checked{background:#15803d}.cnm-sw:checked::after{transform:translateX(20px)}',
      '.cnm-f{display:block;margin:0 0 10px}.cnm-f>span{display:block;font-size:.8rem;font-weight:600;margin-bottom:4px;color:#28374f}',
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
      '.cnm-th{position:relative;width:96px;height:72px;border-radius:10px;overflow:hidden;background:#14263f}',
      '.cnm-th img{display:block;width:100%;height:100%;object-fit:cover}',
      '.cnm-vb{position:absolute;left:6px;top:6px;background:#14263f;color:#fff;font-size:.66rem;font-weight:700;border-radius:99px;padding:2px 7px}',
      '.cnm-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}',
      '.cnm-chip{font-size:.72rem;font-weight:600;border-radius:99px;padding:3px 9px;background:#eef0f3;color:#28374f}',
      '.cnm-chip.ok{background:#e6f3ec;color:#15803d}.cnm-chip.warn{background:#fdecea;color:#c3183f}',
      '.cnm-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '.cnm-acts button,.cnm-acts a{min-height:38px;padding:0 12px;border-radius:10px;border:1px solid #c3cad6;background:#fff;color:#141a26;font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}',
      '.cnm-acts .danger{color:#c3183f;border-color:#f0b7c3}',
      '.cnm-acts button[disabled]{opacity:.4;cursor:default}',
      '.cnm-note{background:#f3f5f9;border-radius:12px;padding:10px 12px;font-size:.84rem;line-height:1.55;margin:10px 0 0}',
      '.cnm-note ol{margin:6px 0 0;padding-left:20px}',
      '.cnm-empty{padding:18px;text-align:center;color:#5d6779;font-size:.9rem;border:1px dashed #c3cad6;border-radius:12px}',
      '@media (prefers-reduced-motion:reduce){.cnm-sw,.cnm-sw::after,.cnm-bar i{transition:none}}'
    ].join('');
    document.head.appendChild(st);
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
  }
  async function save(okMsg) {
    if (S.saving) { clearTimeout(saveTimer); saveTimer = setTimeout(function () { save(okMsg); }, 400); return false; }
    S.saving = true; say('Enregistrement…', '');
    var data = { on: !!S.on, interval: S.interval, items: S.items.map(cleanForSave), updatedAt: new Date().toISOString() };
    try { data.updatedBy = auth.currentUser ? auth.currentUser.uid : ''; } catch (e) { data.updatedBy = ''; }
    try {
      await db.collection('pricing').doc(DOC).set(data);
      var t = new Date(); say((okMsg || 'Enregistré') + ' (' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') + '). L’accueil se met à jour à la prochaine ouverture ; la galerie Google dans quelques minutes.', 'ok');
      return true;
    } catch (e) {
      say('Impossible d’enregistrer : ' + (e && e.code === 'permission-denied' ? 'ton compte n’a pas la permission d’écrire dans « pricing » (compte administrateur requis).' : (e && e.message) || 'erreur inconnue'), 'err');
      return false;
    } finally { S.saving = false; }
  }
  function queueSave() { clearTimeout(saveTimer); saveTimer = setTimeout(function () { save(); }, 350); }

  /* ---------- affichage ---------- */
  function seoChips(it) {
    var chips = [];
    var okT = (it.title || '').length >= 3, okD = (it.desc || '').length >= 20, okA = isVideo(it) || (it.alt || '').length >= 5;
    chips.push('<span class="cnm-chip ' + (okT ? 'ok' : 'warn') + '">Titre ' + (okT ? 'ok' : 'à écrire') + '</span>');
    chips.push('<span class="cnm-chip ' + (okD ? 'ok' : 'warn') + '">Description ' + (okD ? 'ok' : '20 lettres min.') + '</span>');
    if (!isVideo(it)) chips.push('<span class="cnm-chip ' + (okA ? 'ok' : 'warn') + '">Texte alternatif ' + (okA ? 'ok' : 'à écrire') + '</span>');
    else if (it.dur) chips.push('<span class="cnm-chip">Durée ' + esc(fmtDur(it.dur)) + '</span>');
    return chips.join('');
  }
  function itemHtml(it, i, n) {
    var v = isVideo(it), th = thumb(it, 192, 144);
    return '<div class="cnm-item" data-id="' + esc(it.id) + '">' +
      '<div class="cnm-top"><div class="cnm-th"><img src="' + esc(th) + '" alt="" loading="lazy" data-orig="' + esc(it.url) + '">' + (v ? '<span class="cnm-vb">Vidéo</span>' : '') + '</div>' +
      '<div class="cnm-chips">' + (it.gallery ? seoChips(it) : '<span class="cnm-chip">Hors galerie Google</span>') + '</div></div>' +
      '<div style="min-width:0">' +
      '<label class="cnm-f"><span>Titre</span><input type="text" maxlength="90" data-f="title" value="' + esc(it.title) + '" placeholder="Ex : Créer son site en 5 minutes"></label>' +
      '<label class="cnm-f"><span>Description (aide Google à comprendre le média)</span><textarea maxlength="300" data-f="desc" placeholder="Une ou deux phrases simples">' + esc(it.desc) + '</textarea></label>' +
      (v ? '' : '<label class="cnm-f"><span>Texte alternatif (décrit l’image pour les aveugles et pour Google)</span><input type="text" maxlength="125" data-f="alt" value="' + esc(it.alt) + '" placeholder="Ex : Deux téléphones montrant l’application"></label>') +
      '<label class="cnm-f"><span>Lien au toucher (facultatif : https://… ou /services)</span><input type="text" maxlength="300" data-f="link" value="' + esc(it.link) + '" placeholder="https://…"></label>' +
      '<div class="cnm-checks">' +
      '<label class="cnm-ck"><input type="checkbox" data-f="home"' + (it.home ? ' checked' : '') + '> Page d’accueil</label>' +
      '<label class="cnm-ck"><input type="checkbox" data-f="gallery"' + (it.gallery ? ' checked' : '') + '> Galerie Google</label></div>' +
      '<div class="cnm-acts">' +
      '<button type="button" data-act="up"' + (i === 0 ? ' disabled' : '') + ' aria-label="Monter">Monter</button>' +
      '<button type="button" data-act="down"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Descendre">Descendre</button>' +
      (it.gallery ? '<a href="' + esc(pageUrl(it)) + '" target="_blank" rel="noopener">Voir la page</a><button type="button" data-act="copy">Copier le lien</button><button type="button" data-act="share">Partager</button>' : '') +
      '<button type="button" class="danger" data-act="del">Retirer</button></div>' +
      '</div></div>';
  }
  function render() {
    var homeN = S.items.filter(function (x) { return x.home; }).length, galN = S.items.filter(function (x) { return x.gallery; }).length;
    root.innerHTML =
      '<div class="cnm-card"><h3>Panneau de la page d’accueil</h3>' +
      '<p class="cnm-sub">Les photos et vidéos marquées « Page d’accueil » défilent sous les boutons « Créer mon compte » et « Se connecter », comme un panneau publicitaire. Change-les quand tu veux.</p>' +
      '<label class="cnm-row"><span class="cnm-txt"><b>Afficher le panneau</b><small>Éteint : l’image habituelle de l’accueil revient.</small></span><input type="checkbox" class="cnm-sw" id="cnm-on" role="switch" aria-label="Afficher le panneau"' + (S.on ? ' checked' : '') + '></label>' +
      '<label class="cnm-f" style="margin-top:8px"><span>Temps d’affichage de chaque photo</span><select id="cnm-int">' + [3, 5, 8, 12].map(function (s) { return '<option value="' + s + '"' + (S.interval === s ? ' selected' : '') + '>' + s + ' secondes</option>'; }).join('') + '</select></label>' +
      '<p class="cnm-sub" style="margin:0">' + homeN + ' média(s) sur l’accueil' + (homeN > MAX_HOME ? ' — <b>seuls les ' + MAX_HOME + ' premiers s’affichent</b>' : '') + ' · ' + galN + ' dans la galerie Google.</p></div>' +

      '<div class="cnm-card"><h3>Ajouter une photo ou une vidéo</h3>' +
      '<p class="cnm-sub">Photo : jusqu’à ' + MAX_IMG_MB + ' Mo. Vidéo : jusqu’à ' + MAX_VID_MB + ' Mo (courte, 10 à 30 secondes, c’est le mieux). Les vidéos de l’accueil se lancent sans son.</p>' +
      '<label class="cnm-f"><span>Fichier</span><input type="file" id="cnm-file" accept="image/*,video/*"></label>' +
      '<label class="cnm-f"><span>Titre (obligatoire pour la galerie Google)</span><input type="text" id="cnm-title" maxlength="90" placeholder="Ex : Créer son site en 5 minutes"></label>' +
      '<label class="cnm-f"><span>Description</span><textarea id="cnm-desc" maxlength="300" placeholder="Une ou deux phrases simples"></textarea></label>' +
      '<label class="cnm-f"><span>Texte alternatif (photos)</span><input type="text" id="cnm-alt" maxlength="125" placeholder="Ex : Deux téléphones montrant l’application"></label>' +
      '<label class="cnm-f"><span>Lien au toucher (facultatif : https://… ou /services)</span><input type="text" id="cnm-link" maxlength="300" placeholder="https://…"></label>' +
      '<div class="cnm-checks"><label class="cnm-ck"><input type="checkbox" id="cnm-home" checked> Page d’accueil</label><label class="cnm-ck"><input type="checkbox" id="cnm-gal" checked> Galerie Google</label></div>' +
      '<button type="button" class="btn btn-primary" id="cnm-add" style="width:100%;justify-content:center">Envoyer et publier</button>' +
      '<div class="cnm-bar" id="cnm-bar" hidden><i></i></div>' +
      '<p class="cnm-msg" id="cnm-msg" role="status" aria-live="polite"></p></div>' +

      '<div class="cnm-card"><h3>Ma bibliothèque (' + S.items.length + '/' + MAX_ITEMS + ')</h3>' +
      '<p class="cnm-sub">Chaque changement s’enregistre tout seul. L’ordre ci-dessous est l’ordre d’affichage.</p>' +
      (S.items.length ? S.items.map(function (it, i) { return itemHtml(it, i, S.items.length); }).join('') : '<div class="cnm-empty">Aucun média pour le moment. Ajoute ta première photo ou vidéo ci-dessus.</div>') +
      '<div class="cnm-note"><b>Pour Google Images et Google Vidéos (une seule fois)</b><ol>' +
      '<li>Ouvre <b>search.google.com/search-console</b> avec ton compte Google.</li>' +
      '<li>Choisis le site coeurnohuniverse.com, puis le menu « Sitemaps ».</li>' +
      '<li>Écris <b>sitemap-media.xml</b> et touche « Envoyer ».</li></ol>' +
      '<p style="margin:8px 0 0">Ensuite, chaque nouveau média de la galerie est découvert automatiquement (quelques jours chez Google). Partage aussi le lien de chaque page sur WhatsApp, Facebook et TikTok : plus il est partagé, plus il remonte. Galerie complète : <a href="/galerie" target="_blank" rel="noopener">coeurnohuniverse.com/galerie</a>.</p></div></div>';
    wire();
  }

  /* ---------- actions ---------- */
  function find(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return i; return -1; }
  function wire() {
    var on = $('#cnm-on'), iv = $('#cnm-int');
    if (on) on.onchange = function () { S.on = on.checked; save('Panneau ' + (S.on ? 'allumé' : 'éteint')); };
    if (iv) iv.onchange = function () { S.interval = +iv.value || 5; save(); };
    var add = $('#cnm-add'); if (add) add.onclick = addItem;
    Array.prototype.forEach.call(root.querySelectorAll('.cnm-th img'), function (img) {
      img.addEventListener('error', function () { if (img.dataset.tried) { img.style.display = 'none'; return; } img.dataset.tried = '1'; if (!/\/video\/upload\//.test(img.dataset.orig || '')) img.src = img.dataset.orig; else img.style.display = 'none'; });
    });
  }
  async function addItem() {
    if (S.busy) return;
    var f = $('#cnm-file').files && $('#cnm-file').files[0];
    if (!f) { say('Choisis d’abord une photo ou une vidéo.', 'err'); return; }
    var vid = /^video\//.test(f.type), img = /^image\//.test(f.type);
    if (!vid && !img) { say('Ce fichier n’est ni une photo ni une vidéo.', 'err'); return; }
    if (S.items.length >= MAX_ITEMS) { say('La bibliothèque est pleine (' + MAX_ITEMS + '). Retire un média avant d’en ajouter.', 'err'); return; }
    var title = $('#cnm-title').value.trim(), gal = $('#cnm-gal').checked, home = $('#cnm-home').checked;
    if (!home && !gal) { say('Coche « Page d’accueil » et/ou « Galerie Google ».', 'err'); return; }
    if (gal && title.length < 3) { say('Écris un titre (3 lettres minimum) : Google en a besoin pour la galerie.', 'err'); return; }
    if (typeof uploadFileToStorage !== 'function') { say('L’envoi de fichiers n’est pas disponible sur cette page. Recharge la page.', 'err'); return; }
    var btn = $('#cnm-add'), bar = $('#cnm-bar');
    S.busy = true; btn.disabled = true; bar.hidden = false; say('Envoi en cours…', '');
    try {
      var up = await uploadFileToStorage(f, 'vitrine', { maxSizeMB: vid ? MAX_VID_MB : MAX_IMG_MB, onProgress: function (p) { bar.firstChild.style.width = p + '%'; btn.textContent = 'Envoi ' + p + ' %'; } });
      var it = cleanForSave({ id: newId(), url: up.url, title: title, desc: $('#cnm-desc').value, alt: vid ? '' : ($('#cnm-alt').value.trim() || title), link: $('#cnm-link').value, home: home, gallery: gal, w: up.width, h: up.height, dur: up.duration, at: new Date().toISOString() });
      S.items.unshift(it);
      var saved = await save('Média publié');
      render();
      say(saved ? 'Média publié. ' + (gal ? 'Sa page : ' + pageUrl(it) : 'Il apparaît sur l’accueil.') : 'Le fichier est envoyé mais l’enregistrement a échoué : touche « Réessayer l’enregistrement » ci-dessous.', saved ? 'ok' : 'err');
      if (!saved) { var m = $('#cnm-msg'); var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-outline btn-sm'; b.style.marginTop = '8px'; b.textContent = 'Réessayer l’enregistrement'; b.onclick = function () { save('Média publié'); }; m.parentNode.appendChild(b); }
    } catch (e) {
      say('Échec de l’envoi : ' + ((e && e.message) || 'erreur inconnue'), 'err');
      btn.disabled = false; btn.textContent = 'Envoyer et publier'; bar.hidden = true;
    } finally { S.busy = false; }
  }
  function onClick(e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b || !root.contains(b)) return;
    var card = b.closest('.cnm-item'), id = card && card.getAttribute('data-id'), i = find(id), act = b.getAttribute('data-act');
    if (i < 0) return;
    if (act === 'up' && i > 0) { S.items.splice(i - 1, 0, S.items.splice(i, 1)[0]); render(); save('Ordre enregistré'); }
    else if (act === 'down' && i < S.items.length - 1) { S.items.splice(i + 1, 0, S.items.splice(i, 1)[0]); render(); save('Ordre enregistré'); }
    else if (act === 'del') {
      if (!window.confirm('Retirer ce média de l’accueil et de la galerie ? (Le fichier reste chez Cloudinary.)')) return;
      S.items.splice(i, 1); render(); save('Média retiré');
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
      it[f] = !!el.checked;
      if (f === 'gallery' && it.gallery && (it.title || '').length < 3) say('Pense à écrire un titre : Google en a besoin pour la galerie.', 'err');
      render(); save();
    } else { it[f] = String(el.value || ''); if (f === 'title' && !isVideo(it) && !it.alt) it.alt = it.title; queueSave(); var chips = card.querySelector('.cnm-chips'); if (chips && it.gallery) chips.innerHTML = seoChips(it); }
  }

  function init() {
    var tab = document.getElementById('admin-tab-media');
    if (!tab) return false;
    root = tab.querySelector('#cnm-root');
    if (!root) { root = document.createElement('div'); root.id = 'cnm-root'; tab.appendChild(root); }
    injectStyle();
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    return true;
  }
  var inited = false;
  window.loadMediaAdmin = function () {
    if (typeof db === 'undefined' || typeof auth === 'undefined') return Promise.resolve();
    if (!inited) { inited = init(); if (!inited) return Promise.resolve(); }
    return load();
  };
})();
