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
  var DXC = ['sa', 'ge', 'mi', 'lx', 'se', 'di', 'hl', 'ft', 'sc', 'sg', 'br', 'hw', 'af', 'fu', 'sm'];
  function fL(id, n, c, fam, files, fb) { var ws = Object.keys(files).map(Number).sort(function (a, b) { return a - b; }); return { id: id, n: n, c: c, fam: fam, files: files, ws: ws, fb: fb, g: '' }; }
  function fG(id, n, c, gfam, ws, fb) { return { id: id, n: n, c: c, fam: n, files: null, ws: ws, fb: fb, g: gfam }; }
  var SER = 'Georgia, serif', SAN = 'Arial, sans-serif', IMP = 'Impact, sans-serif', CUR = 'cursive';
  var FONTS = [
    /* Sans modernes */
    fL('mon', 'Montserrat', 'sa', 'CN Montserrat', { 500: 'cn-f-mont-500.woff', 800: 'cn-f-mont-800.woff' }, SAN),
    fL('pop', 'Poppins', 'sa', 'CN Pop', { 500: 'cn-pop-500.woff2', 700: 'cn-pop-700.woff2' }, SAN),
    fL('adv', 'Adventor', 'sa', 'CN Adventor', { 400: 'cn-adv-400.woff2', 700: 'cn-adv-700.woff2' }, SAN),
    fG('ral', 'Raleway', 'sa', 'Raleway:wght@400;700', [400, 700], SAN),
    fG('nun', 'Nunito', 'sa', 'Nunito:wght@400;700', [400, 700], SAN),
    fG('rub', 'Rubik', 'sa', 'Rubik:wght@400;700', [400, 700], SAN),
    fG('dmsa', 'DM Sans', 'sa', 'DM+Sans:wght@400;700', [400, 700], SAN),
    fG('man', 'Manrope', 'sa', 'Manrope:wght@400;700', [400, 700], SAN),
    fG('wor', 'Work Sans', 'sa', 'Work+Sans:wght@400;700', [400, 700], SAN),
    fG('pjs', 'Plus Jakarta Sans', 'sa', 'Plus+Jakarta+Sans:wght@400;700', [400, 700], SAN),
    fG('lex', 'Lexend', 'sa', 'Lexend:wght@400;700', [400, 700], SAN),
    /* Géométriques */
    fG('lsp', 'League Spartan', 'ge', 'League+Spartan:wght@400;700', [400, 700], SAN),
    fG('urb', 'Urbanist', 'ge', 'Urbanist:wght@400;700', [400, 700], SAN),
    fG('out', 'Outfit', 'ge', 'Outfit:wght@400;700', [400, 700], SAN),
    fG('sor', 'Sora', 'ge', 'Sora:wght@400;700', [400, 700], SAN),
    fG('jos', 'Josefin Sans', 'ge', 'Josefin+Sans:wght@400;700', [400, 700], SAN),
    fG('mal', 'Montserrat Alternates', 'ge', 'Montserrat+Alternates:wght@400;700', [400, 700], SAN),
    fG('syn', 'Syne', 'ge', 'Syne:wght@400;800', [400, 800], SAN),
    /* Minimalistes */
    fG('jst', 'Jost', 'mi', 'Jost:wght@400;700', [400, 700], SAN),
    fG('que', 'Questrial', 'mi', 'Questrial', [400], SAN),
    fG('kar', 'Karla', 'mi', 'Karla:wght@400;700', [400, 700], SAN),
    fG('qui', 'Quicksand', 'mi', 'Quicksand:wght@400;700', [400, 700], SAN),
    fG('ten', 'Tenor Sans', 'mi', 'Tenor+Sans', [400], SAN),
    fG('poi', 'Poiret One', 'mi', 'Poiret+One', [400], SAN),
    /* Élégantes */
    fG('pla', 'Playfair Display', 'lx', 'Playfair+Display:wght@400;700', [400, 700], SER),
    fG('cor', 'Cormorant Garamond', 'lx', 'Cormorant+Garamond:wght@400;700', [400, 700], SER),
    fG('bod', 'Bodoni Moda', 'lx', 'Bodoni+Moda:wght@400;700', [400, 700], SER),
    fG('cin', 'Cinzel', 'lx', 'Cinzel:wght@400;700', [400, 700], SER),
    fG('dms', 'DM Serif Display', 'lx', 'DM+Serif+Display', [400], SER),
    fG('mar', 'Marcellus', 'lx', 'Marcellus', [400], SER),
    fG('ita', 'Italiana', 'lx', 'Italiana', [400], SER),
    fG('pra', 'Prata', 'lx', 'Prata', [400], SER),
    fG('gil', 'Gilda Display', 'lx', 'Gilda+Display', [400], SER),
    fG('bel', 'Bellefair', 'lx', 'Bellefair', [400], SER),
    /* Éditoriales */
    fL('lora', 'Lora', 'se', 'CN Lora', { 400: 'cn-f-lora-400.woff', 700: 'cn-f-lora-700.woff' }, SER),
    fL('cri', 'Crimson Text', 'se', 'CN Crimson', { 400: 'cn-f-crimson.woff', 700: 'cn-f-crimson-b.woff' }, SER),
    fL('cri_i', 'Crimson Italique', 'se', 'CN Crimson It', { 400: 'cn-f-crimson-i.woff' }, SER),
    fL('car', 'Cardo', 'se', 'CN Cardo', { 400: 'cn-f-cardo.woff', 700: 'cn-f-cardo-b.woff' }, SER),
    fL('car_i', 'Cardo Italique', 'se', 'CN Cardo It', { 400: 'cn-f-cardo-i.woff' }, SER),
    fL('pag', 'Pagella', 'se', 'CN Pagella', { 400: 'cn-pag-400.woff2', 700: 'cn-pag-700.woff2' }, SER),
    fL('bon', 'Bonum', 'se', 'CN Bonum', { 700: 'cn-bon-700.woff2' }, SER),
    fL('sch', 'Schola', 'se', 'CN Schola', { 700: 'cn-sch-700.woff2' }, SER),
    fG('lib', 'Libre Baskerville', 'se', 'Libre+Baskerville:wght@400;700', [400, 700], SER),
    fG('mer', 'Merriweather', 'se', 'Merriweather:wght@400;700', [400, 700], SER),
    fG('ssf', 'Source Serif 4', 'se', 'Source+Serif+4:wght@400;700', [400, 700], SER),
    fG('fra', 'Fraunces', 'se', 'Fraunces:wght@400;700', [400, 700], SER),
    fG('ebg', 'EB Garamond', 'se', 'EB+Garamond:wght@400;700', [400, 700], SER),
    fG('spe', 'Spectral', 'se', 'Spectral:wght@400;700', [400, 700], SER),
    /* Publicité */
    fL('arc', 'Archivo Black', 'di', 'CN Archivo Black', { 400: 'cn-f-archivoblack.woff' }, 'Arial Black, sans-serif'),
    fG('abf', 'Abril Fatface', 'di', 'Abril+Fatface', [400], SER),
    fG('rig', 'Righteous', 'di', 'Righteous', [400], 'Arial Black, sans-serif'),
    fG('lil', 'Lilita One', 'di', 'Lilita+One', [400], 'Arial Black, sans-serif'),
    fG('pas', 'Passion One', 'di', 'Passion+One:wght@400;700', [400, 700], IMP),
    fG('shr', 'Shrikhand', 'di', 'Shrikhand', [400], SER),
    fG('bow', 'Bowlby One', 'di', 'Bowlby+One', [400], 'Arial Black, sans-serif'),
    fG('alf', 'Alfa Slab One', 'di', 'Alfa+Slab+One', [400], SER),
    fG('ram', 'Rammetto One', 'di', 'Rammetto+One', [400], 'Arial Black, sans-serif'),
    fG('tit', 'Titan One', 'di', 'Titan+One', [400], 'Arial Black, sans-serif'),
    fG('luc', 'Luckiest Guy', 'di', 'Luckiest+Guy', [400], 'Arial Black, sans-serif'),
    fG('cha', 'Chango', 'di', 'Chango', [400], 'Arial Black, sans-serif'),
    /* Titres condensés */
    fL('ant', 'Anton', 'hl', 'CN Anton', { 400: 'cn-f-anton.woff' }, IMP),
    fG('beb', 'Bebas Neue', 'hl', 'Bebas+Neue', [400], IMP),
    fG('osw', 'Oswald', 'hl', 'Oswald:wght@400;700', [400, 700], IMP),
    fG('tek', 'Teko', 'hl', 'Teko:wght@400;700', [400, 700], IMP),
    fG('bar', 'Barlow Condensed', 'hl', 'Barlow+Condensed:wght@400;700', [400, 700], IMP),
    fG('fja', 'Fjalla One', 'hl', 'Fjalla+One', [400], IMP),
    fG('big', 'Big Shoulders Display', 'hl', 'Big+Shoulders+Display:wght@400;800', [400, 800], IMP),
    fG('sta', 'Staatliches', 'hl', 'Staatliches', [400], IMP),
    fG('leg', 'League Gothic', 'hl', 'League+Gothic', [400], IMP),
    /* Futuristes */
    fG('orb', 'Orbitron', 'ft', 'Orbitron:wght@400;700', [400, 700], SAN),
    fG('rus', 'Russo One', 'ft', 'Russo+One', [400], SAN),
    fG('aud', 'Audiowide', 'ft', 'Audiowide', [400], SAN),
    fG('exo', 'Exo 2', 'ft', 'Exo+2:wght@400;700', [400, 700], SAN),
    fG('raj', 'Rajdhani', 'ft', 'Rajdhani:wght@400;700', [400, 700], SAN),
    fG('mic', 'Michroma', 'ft', 'Michroma', [400], SAN),
    fG('syc', 'Syncopate', 'ft', 'Syncopate:wght@400;700', [400, 700], SAN),
    fG('mon2', 'Monoton', 'ft', 'Monoton', [400], IMP),
    /* Écriture calligraphique */
    fL('cho', 'Chorus', 'sc', 'CN Chorus', { 400: 'cn-cho-400.woff2' }, CUR),
    fG('gv', 'Great Vibes', 'sc', 'Great+Vibes', [400], CUR),
    fG('dan', 'Dancing Script', 'sc', 'Dancing+Script:wght@400;700', [400, 700], CUR),
    fG('pac', 'Pacifico', 'sc', 'Pacifico', [400], CUR),
    fG('sat', 'Satisfy', 'sc', 'Satisfy', [400], CUR),
    fG('all', 'Allura', 'sc', 'Allura', [400], CUR),
    fG('sac', 'Sacramento', 'sc', 'Sacramento', [400], CUR),
    fG('abr', 'Alex Brush', 'sc', 'Alex+Brush', [400], CUR),
    fG('par', 'Parisienne', 'sc', 'Parisienne', [400], CUR),
    fG('yel', 'Yellowtail', 'sc', 'Yellowtail', [400], CUR),
    fG('kau', 'Kaushan Script', 'sc', 'Kaushan+Script', [400], CUR),
    fG('lob', 'Lobster', 'sc', 'Lobster', [400], CUR),
    fG('cou', 'Courgette', 'sc', 'Courgette', [400], CUR),
    fG('mrd', 'Mr Dafoe', 'sc', 'Mr+Dafoe', [400], CUR),
    fG('nor', 'Norican', 'sc', 'Norican', [400], CUR),
    /* Écriture à la main */
    fG('cav', 'Caveat', 'hw', 'Caveat:wght@400;700', [400, 700], CUR),
    fG('per', 'Permanent Marker', 'hw', 'Permanent+Marker', [400], CUR),
    fG('ama', 'Amatic SC', 'hw', 'Amatic+SC:wght@400;700', [400, 700], CUR),
    fG('glo', 'Gloria Hallelujah', 'hw', 'Gloria+Hallelujah', [400], CUR),
    fG('pat', 'Patrick Hand', 'hw', 'Patrick+Hand', [400], CUR),
    fG('shi', 'Shadows Into Light', 'hw', 'Shadows+Into+Light', [400], CUR),
    fG('hom', 'Homemade Apple', 'hw', 'Homemade+Apple', [400], CUR),
    fG('han', 'Handlee', 'hw', 'Handlee', [400], CUR),
    fG('ree', 'Reenie Beanie', 'hw', 'Reenie+Beanie', [400], CUR),
    /* Signatures (V64 : style des listes de signatures de tes images ; polices libres équivalentes) */
    fG('mrs', 'Mrs Saint Delafield', 'sg', 'Mrs+Saint+Delafield', [400], CUR),
    fG('her', 'Herr Von Muellerhoff', 'sg', 'Herr+Von+Muellerhoff', [400], CUR),
    fG('mol', 'Monsieur La Doulaise', 'sg', 'Monsieur+La+Doulaise', [400], CUR),
    fG('mdh', 'Mr De Haviland', 'sg', 'Mr+De+Haviland', [400], CUR),
    fG('mbd', 'Mr Bedfort', 'sg', 'Mr+Bedfort', [400], CUR),
    fG('mfa', 'Miss Fajardose', 'sg', 'Miss+Fajardose', [400], CUR),
    fG('wat', 'Waterfall', 'sg', 'Waterfall', [400], CUR),
    fG('ali', 'Allison', 'sg', 'Allison', [400], CUR),
    fG('bir', 'Birthstone', 'sg', 'Birthstone', [400], CUR),
    fG('whi', 'Whisper', 'sg', 'Whisper', [400], CUR),
    fG('lic', 'Licorice', 'sg', 'Licorice', [400], CUR),
    fG('ims', 'Imperial Script', 'sg', 'Imperial+Script', [400], CUR),
    fG('eph', 'Ephesis', 'sg', 'Ephesis', [400], CUR),
    fG('lux', 'Luxurious Script', 'sg', 'Luxurious+Script', [400], CUR),
    fG('mea', 'Mea Culpa', 'sg', 'Mea+Culpa', [400], CUR),
    fG('sen', 'Send Flowers', 'sg', 'Send+Flowers', [400], CUR),
    fG('sts', 'Style Script', 'sg', 'Style+Script', [400], CUR),
    fG('bab', 'Babylonica', 'sg', 'Babylonica', [400], CUR),
    fG('gqo', 'Grey Qo', 'sg', 'Grey+Qo', [400], CUR),
    fG('est', 'Estonia', 'sg', 'Estonia', [400], CUR),
    fG('hur', 'Hurricane', 'sg', 'Hurricane', [400], CUR),
    fG('mdn', 'Moon Dance', 'sg', 'Moon+Dance', [400], CUR),
    fG('pcf', 'Passions Conflict', 'sg', 'Passions+Conflict', [400], CUR),
    fG('vuj', 'Vujahday Script', 'sg', 'Vujahday+Script', [400], CUR),
    fG('nau', 'The Nautigal', 'sg', 'The+Nautigal:wght@400;700', [400, 700], CUR),
    fG('win', 'WindSong', 'sg', 'WindSong:wght@400;500', [400, 500], CUR),
    fG('cri2', 'Corinthia', 'sg', 'Corinthia:wght@400;700', [400, 700], CUR),
    /* Pinceau et marqueurs (V64) */
    fG('kol', 'Kolker Brush', 'br', 'Kolker+Brush', [400], CUR),
    fG('cbr', 'Comforter Brush', 'br', 'Comforter+Brush', [400], CUR),
    fG('wbr', 'Water Brush', 'br', 'Water+Brush', [400], CUR),
    fG('ooh', 'Oooh Baby', 'br', 'Oooh+Baby', [400], CUR),
    fG('spl', 'Splash', 'br', 'Splash', [400], CUR),
    fG('bea', 'Beau Rivage', 'br', 'Beau+Rivage', [400], CUR),
    fG('smo', 'Smooch', 'br', 'Smooch', [400], CUR),
    fG('mys', 'My Soul', 'br', 'My+Soul', [400], CUR),
    fG('twi', 'Twinkle Star', 'br', 'Twinkle+Star', [400], CUR),
    fG('car2', 'Carattere', 'br', 'Carattere', [400], CUR),
    fG('bnr', 'Bonheur Royale', 'br', 'Bonheur+Royale', [400], CUR),
    fG('csb', 'Caveat Brush', 'br', 'Caveat+Brush', [400], CUR),
    fG('cls', 'Clicker Script', 'br', 'Clicker+Script', [400], CUR),
    fG('arz', 'Arizonia', 'br', 'Arizonia', [400], CUR),
    /* Titres et affiches (V64 : titres larges, condensés, rétro, abîmés) */
    fG('rac', 'Racing Sans One', 'af', 'Racing+Sans+One', [400], IMP),
    fG('fug', 'Fugaz One', 'af', 'Fugaz+One', [400], IMP),
    fG('ato', 'Antonio', 'af', 'Antonio:wght@300;700', [300, 700], IMP),
    fG('sec', 'Saira Extra Condensed', 'af', 'Saira+Extra+Condensed:wght@300;800', [300, 800], IMP),
    fG('zen', 'Zen Dots', 'af', 'Zen+Dots', [400], SAN),
    fG('unb', 'Unbounded', 'af', 'Unbounded:wght@400;800', [400, 800], SAN),
    fG('cap', 'Caprasimo', 'af', 'Caprasimo', [400], SER),
    fG('chn', 'Chonburi', 'af', 'Chonburi', [400], SER),
    fG('glk', 'Gloock', 'af', 'Gloock', [400], SER),
    fG('bag', 'Bagel Fat One', 'af', 'Bagel+Fat+One', [400], 'Arial Black, sans-serif'),
    fG('lon', 'Londrina Solid', 'af', 'Londrina+Solid:wght@400;900', [400, 900], 'Arial Black, sans-serif'),
    fG('rmo', 'Rubik Mono One', 'af', 'Rubik+Mono+One', [400], 'Arial Black, sans-serif'),
    fG('rdi', 'Rubik Distressed', 'af', 'Rubik+Distressed', [400], 'Arial Black, sans-serif'),
    fG('rsp', 'Rubik Spray Paint', 'af', 'Rubik+Spray+Paint', [400], 'Arial Black, sans-serif'),
    fG('rgl', 'Rubik Glitch', 'af', 'Rubik+Glitch', [400], 'Arial Black, sans-serif'),
    fG('bui', 'Bungee Inline', 'af', 'Bungee+Inline', [400], 'Arial Black, sans-serif'),
    fG('bus', 'Bungee Shade', 'af', 'Bungee+Shade', [400], 'Arial Black, sans-serif'),
    fG('bko', 'Black Ops One', 'af', 'Black+Ops+One', [400], 'Arial Black, sans-serif'),
    fG('sig', 'Sigmar One', 'af', 'Sigmar+One', [400], 'Arial Black, sans-serif'),
    fG('pay', 'Paytone One', 'af', 'Paytone+One', [400], 'Arial Black, sans-serif'),
    fG('ban', 'Bangers', 'af', 'Bangers', [400], IMP),
    fG('kan', 'Kanit', 'af', 'Kanit:wght@400;800', [400, 800], SAN),
    fG('tou', 'Tourney', 'af', 'Tourney:wght@400;800', [400, 800], SAN),
    /* Décoratives */
    fL('com', 'Comic Relief', 'fu', 'CN Comic', { 400: 'cn-f-comic.woff', 700: 'cn-f-comic-b.woff' }, 'Comic Sans MS, cursive'),
    fG('fre', 'Fredoka', 'fu', 'Fredoka:wght@400;700', [400, 700], SAN),
    fG('bun', 'Bungee', 'fu', 'Bungee', [400], 'Arial Black, sans-serif'),
    fG('spe2', 'Special Elite', 'fu', 'Special+Elite', [400], 'Courier New, monospace'),
    fG('rye', 'Rye', 'fu', 'Rye', [400], SER),
    fG('cab', 'Cabin Sketch', 'fu', 'Cabin+Sketch:wght@400;700', [400, 700], CUR),
    fG('yes', 'Yeseva One', 'fu', 'Yeseva+One', [400], SER),
    /* Petits textes */
    fG('int', 'Inter', 'sm', 'Inter:wght@400;700', [400, 700], SAN),
    fG('sso', 'Source Sans 3', 'sm', 'Source+Sans+3:wght@400;700', [400, 700], SAN),
    fG('ops', 'Open Sans', 'sm', 'Open+Sans:wght@400;700', [400, 700], SAN),
    fG('rob', 'Roboto', 'sm', 'Roboto:wght@400;700', [400, 700], SAN),
    fG('lat', 'Lato', 'sm', 'Lato:wght@400;700', [400, 700], SAN),
    fG('nos', 'Noto Sans', 'sm', 'Noto+Sans:wght@400;700', [400, 700], SAN),
    fG('ibm', 'IBM Plex Sans', 'sm', 'IBM+Plex+Sans:wght@400;700', [400, 700], SAN)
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
  var TEXS = ['none', 'paper', 'crumple', 'torn', 'linen', 'marble', 'gold', 'silver', 'brushed', 'grain'];
  var FXS = ['none', 'glow', 'rays', 'flare', 'vignette', 'depth'];
  var TORN_SHAPES = ['wave', 'zig', 'step', 'arc', 'rough', 'fine'];
  function bgClean(b) {
    b = b || {};
    return { k: /^(solid|lin|rad|mesh)$/.test(b.k) ? b.k : 'lin', c1: hexOk(b.c1, '#14263f'), c2: hexOk(b.c2, '#1d4f91'), c3: hexOk(b.c3, '#8338ec'), a: clamp(b.a | 0, 0, 360),
      tx: TEXS.indexOf(b.tx) >= 0 ? b.tx : 'none', ti: clamp(b.ti == null ? 70 : b.ti, 0, 100),
      p: PATS.indexOf(b.p) >= 0 ? b.p : 'none', pc: hexOk(b.pc, '#ffffff'), po: clamp(b.po | 0, 0, 30),
      fx: FXS.indexOf(b.fx) >= 0 ? b.fx : 'none', fxo: clamp(b.fxo == null ? 60 : b.fxo, 0, 100), fxc: hexOk(b.fxc, '#ffd89a'),
      sc: SC_IDS.indexOf(b.sc) >= 0 ? b.sc : 'none', sd: clamp(b.sd | 0, 0, 99),
      tc: hexOk(b.tc, '#ffffff'), tb: hexOk(b.tb, '#e8dfcc'), tf: clamp(b.tf | 0, 0, 100), tt: clamp(b.tt | 0, 0, 90), to: ((b.to | 0) % 360 + 360) % 360,
      tp: clamp(b.tp == null ? 46 : b.tp, 8, 92), tr: clamp(b.tr == null ? 50 : b.tr, 0, 100), tsh: TORN_SHAPES.indexOf(b.tsh) >= 0 ? b.tsh : 'wave',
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
    P({ k: 'solid', c1: '#8d6e63', c2: '#fdfaf3', tx: 'torn', ti: 60 }), P({ k: 'solid', c1: '#d6e9f8', tx: 'paper', ti: 55 }),
    P({ k: 'solid', c1: '#fde2ea', tx: 'paper', ti: 55 }), P({ k: 'solid', c1: '#d4af37', tx: 'gold', ti: 60 }),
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
  var texSmall = {};
  function cached(key, make) {
    var sz = /(\d+)x(\d+)/.exec(key), small = sz && +sz[1] * +sz[2] <= 60000;
    if (small) { if (!texSmall[key]) { if (Object.keys(texSmall).length > 160) texSmall = {}; texSmall[key] = make(); } return texSmall[key]; }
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
  /* Papier déchiré. Réglages indépendants : surface principale (c1), partie intérieure / arrière (c2), face opposée = rabat replié (tb),
     bord fibreux de la déchirure (tc), transparence (tt), intensité (ti), forme (tsh), position (tp), irrégularité (tr), orientation (to). */
  function tornEdge(kind, n0, n1, step, amp, seed) {
    var R = rng(seed + 3), pts = [], x, i = 0, y = 0, lvl = 0, per = (n1 - n0) / 9;
    for (x = n0; x <= n1 + step; x += step, i++) {
      if (kind === 'zig') y = (Math.abs((i % 8) - 4) / 4 - 0.5) * amp * 0.9 + (R() - 0.5) * amp * 0.12;
      else if (kind === 'step') { if (i % 7 === 0) { var nl = (R() - 0.5) * amp * 0.9; pts.push([x, lvl]); lvl = nl; } y = lvl + (R() - 0.5) * amp * 0.05; }
      else if (kind === 'arc') y = amp * 0.35 - Math.abs(Math.sin((x - n0) / per * Math.PI)) * amp * 0.75 + (R() - 0.5) * amp * 0.1;
      else if (kind === 'fine') y = (fbm(x / (per * 1.4), 0.5, seed, 3) - 0.5) * amp * 0.7 + (fbm(x / (per * 0.05), 0.5, seed + 5, 3) - 0.5) * amp * 0.22 + (R() - 0.5) * amp * 0.05;
      else if (kind === 'rough') y = (fbm(x / (per * 0.45), 0.5, seed, 5) - 0.5) * amp * 0.9 + (R() - 0.5) * amp * 0.38;
      else y = (fbm(x / (per * 1.2), 0.5, seed, 4) - 0.5) * amp + (R() - 0.5) * amp * 0.13;
      pts.push([x, y]);
    }
    return pts;
  }
  function drawTorn(c, W, H, bg, seed) {
    var th = (bg.to || 0) * Math.PI / 180, sn = Math.sin(th), cs = Math.cos(th), D = Math.hypot(W, H), L = Math.abs(W * sn) + Math.abs(H * cs),
      y0 = ((bg.tp == null ? 46 : bg.tp) / 100 - 0.5) * L, amp = L * 0.09 * ((bg.tr == null ? 50 : bg.tr) / 50), ti = (bg.ti == null ? 70 : bg.ti) / 100,
      tt = (bg.tt || 0) / 100, rim = L * 0.012 * (0.5 + ti), flap = L * 0.075 * ((bg.tf || 0) / 100), tc = bg.tc || '#ffffff', tb = bg.tb || '#e8dfcc',
      edge = tornEdge(bg.tsh, -D / 2, D / 2, bg.tsh === 'fine' ? Math.max(1.5, D / 640) : Math.max(4, D / 110), amp, seed), g = c, tmp = null, i, sm = [];
    c.fillStyle = bg.c1; c.fillRect(0, 0, W, H);
    if (tt > 0) { tmp = mkCanvas(W, H); g = tmp.getContext('2d'); }
    g.save(); g.translate(W / 2, H / 2); g.rotate(th);
    function path(dy) { var k; g.beginPath(); g.moveTo(edge[0][0], D); for (k = 0; k < edge.length; k++) g.lineTo(edge[k][0], y0 + edge[k][1] + dy); g.lineTo(edge[edge.length - 1][0], D); g.closePath(); }
    /* le décalage d'une ombre est exprimé dans le repère de l'écran : on le tourne avec le papier */
    function shadow(a, blur, off) { g.shadowColor = 'rgba(0,0,0,' + a + ')'; g.shadowBlur = blur; g.shadowOffsetX = -off * sn; g.shadowOffsetY = off * cs; }
    g.save(); shadow(Math.min(0.75, 0.54 * ti), L * 0.02 * (0.4 + ti), -L * 0.006); path(-rim); g.fillStyle = tc; g.fill(); g.restore();
    path(0); g.fillStyle = bg.c2; g.fill();
    if (flap > 1) {
      for (i = 0; i < edge.length; i++) { var a0 = Math.max(0, i - 6), a1 = Math.min(edge.length - 1, i + 6), sy = 0, n = 0, k; for (k = a0; k <= a1; k++) { sy += edge[k][1]; n++; } sm.push(sy / n); }
      g.save(); path(0); g.clip();
      g.beginPath(); for (i = 0; i < edge.length; i++) g.lineTo(edge[i][0], y0 + edge[i][1]);
      for (i = edge.length - 1; i >= 0; i--) g.lineTo(edge[i][0], y0 + sm[i] + flap * (0.75 + 0.5 * fbm(edge[i][0] / (D * 0.18), 0.3, seed + 9, 3)));
      g.closePath(); shadow(Math.min(0.7, 0.5 * ti), L * 0.012, L * 0.004); g.fillStyle = tb; g.fill(); g.restore();
      g.save(); path(0); g.clip(); g.lineWidth = Math.max(1, rim * 0.5); g.strokeStyle = 'rgba(0,0,0,' + (0.18 * ti) + ')'; g.beginPath();
      for (i = 0; i < edge.length; i++) { var fy = y0 + sm[i] + flap * (0.75 + 0.5 * fbm(edge[i][0] / (D * 0.18), 0.3, seed + 9, 3)); if (i) g.lineTo(edge[i][0], fy); else g.moveTo(edge[i][0], fy); }
      g.stroke(); g.restore();
    }
    var tex = cached('paper|' + W + 'x' + H, function () { return grayTex('paper', W, H, seed); });
    g.save(); path(0); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'overlay'; g.globalAlpha = ti; g.drawImage(tex, 0, 0, W, H); g.restore();
    g.restore();
    if (tmp) { c.save(); c.globalAlpha = 1 - tt; c.drawImage(tmp, 0, 0); c.restore(); }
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
  /* --- Nouvelles scènes : technologie, architecture, abstrait */
  SC.circuit = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), cell = m * 0.045, gx = Math.ceil(W / cell) + 1, gy = Math.ceil(H / cell) + 1, n, j, k;
    skyV(c, W, H, [[0, dk(p.a, 0.35)], [1, p.b]]);
    glowAt(c, W * (0.3 + R() * 0.4), H * (0.3 + R() * 0.4), m * 0.7, p.b, 0.4);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (k = 0; k < 6; k++) {
      var cx = Math.round(R() * (gx - 4)) * cell, cy = Math.round(R() * (gy - 3)) * cell, cw = cell * (2 + (R() * 2 | 0)), ch = cell * 2;
      c.fillStyle = rgba(dk(p.a, 0.3), 0.85); c.strokeStyle = rgba(lt(p.b, 0.3), 0.55); c.lineWidth = Math.max(1.2, m * 0.0028);
      c.fillRect(cx, cy, cw, ch); c.strokeRect(cx, cy, cw, ch);
      for (j = 1; j < cw / cell * 2; j++) { c.beginPath(); c.moveTo(cx + j * cell / 2, cy); c.lineTo(cx + j * cell / 2, cy - cell * 0.35); c.moveTo(cx + j * cell / 2, cy + ch); c.lineTo(cx + j * cell / 2, cy + ch + cell * 0.35); c.stroke(); }
    }
    for (n = 0; n < 48; n++) {
      var x = Math.round(R() * gx), y = Math.round(R() * gy), len = 3 + (R() * 8 | 0), col = R() > 0.55 ? p.d : lt(p.b, 0.35), dir = R() * 8 | 0;
      c.strokeStyle = rgba(col, 0.3 + R() * 0.4); c.lineWidth = Math.max(1.2, m * 0.0028);
      c.beginPath(); c.moveTo(x * cell, y * cell);
      for (j = 0; j < len; j++) {
        if (R() > 0.55) dir = (dir + (R() > 0.5 ? 1 : 7)) % 8;
        x += Math.round(Math.cos(dir * Math.PI / 4)); y += Math.round(Math.sin(dir * Math.PI / 4)); c.lineTo(x * cell, y * cell);
      }
      c.stroke();
      c.fillStyle = dk(p.a, 0.2); c.strokeStyle = rgba(col, 0.95); c.lineWidth = Math.max(1.4, m * 0.003);
      c.beginPath(); c.arc(x * cell, y * cell, cell * 0.2, 0, 6.2832); c.fill(); c.stroke();
    }
    glowAt(c, W * 0.5, H * 0.5, m * 0.45, p.d, 0.12);
  };
  SC.datagrid = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), cw = W / 22, cols = Math.ceil(W / cw), sq = cw * 0.62, x, y, cx, r;
    skyV(c, W, H, [[0, dk(p.a, 0.25)], [1, p.b]]);
    glowAt(c, W * 0.5, H * 0.9, m * 0.85, p.d, 0.25);
    c.strokeStyle = rgba(p.d, 0.09); c.lineWidth = 1;
    for (x = 0; x <= W; x += cw) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (y = H; y >= 0; y -= cw) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (cx = 0; cx < cols; cx++) {
      var hgt = Math.max(2, Math.floor((0.1 + Math.pow(R(), 1.7) * 0.62) * H / cw));
      for (r = 0; r < hgt; r++) {
        var t = r / hgt;
        c.fillStyle = rgba(r === hgt - 1 ? '#ffffff' : p.d, r === hgt - 1 ? 0.85 : (0.1 + 0.5 * (1 - t)) * (0.45 + R() * 0.55));
        c.fillRect(cx * cw + (cw - sq) / 2, H - (r + 1) * cw + (cw - sq) / 2, sq, sq);
      }
    }
  };
  SC.skyline = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), hz = H * 0.86, L, x, y;
    skyV(c, W, H, [[0, p.a], [0.55, p.b], [1, lt(p.d, 0.3)]]);
    glowAt(c, W * (0.25 + R() * 0.5), hz - H * 0.25, m * 0.6, lt(p.d, 0.6), 0.55);
    for (L = 0; L < 3; L++) {
      var hmax = H * (0.5 - L * 0.12), bw0 = W * (0.07 + L * 0.012), base = hz + L * H * 0.03, tone = mix(p.b, dk(p.a, 0.7), 0.25 + L * 0.3);
      x = -bw0 * R() * 0.8;
      while (x < W) {
        var bw = bw0 * (0.8 + R() * 0.9), bh = hmax * (0.35 + R() * 0.65), top = base - bh, g = c.createLinearGradient(x, top, x + bw, top);
        g.addColorStop(0, lt(tone, 0.14)); g.addColorStop(0.55, tone); g.addColorStop(1, dk(tone, 0.25));
        c.fillStyle = g; c.beginPath();
        if (R() > 0.7) { c.moveTo(x, H); c.lineTo(x, top + bw * 0.35); c.lineTo(x + bw, top); c.lineTo(x + bw, H); }
        else { c.rect(x, top, bw, H - top); }
        c.closePath(); c.fill();
        c.strokeStyle = rgba(lt(p.d, 0.5), 0.09 + 0.05 * (2 - L)); c.lineWidth = 1;
        var fl = Math.max(4, m * 0.012 * (1 + L * 0.3));
        for (y = top + fl; y < base; y += fl) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + bw, y); c.stroke(); }
        c.fillStyle = rgba('#ffffff', 0.07); c.fillRect(x + bw * 0.15, top, bw * 0.12, H - top);
        if (R() > 0.78) { c.fillStyle = tone; c.fillRect(x + bw * 0.48, top - bh * 0.16, Math.max(2, bw * 0.04), bh * 0.16); }
        x += bw + bw0 * 0.05 * R();
      }
      mist(c, W, base - H * 0.03, H * 0.1, lt(p.d, 0.4), 0.25);
    }
  };
  SC.facade = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), cols = Math.max(5, Math.round(W / (m * 0.11))), cw = W / cols, ch = cw * 1.2, rows = Math.ceil(H / ch) + 1, i, j, gg;
    c.fillStyle = dk(p.a, 0.4); c.fillRect(0, 0, W, H);
    for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
      var x = i * cw, y = j * ch, t = R(), base = t > 0.86 ? p.d : t > 0.5 ? lt(p.b, 0.25) : p.b, gap = cw * 0.06, g = c.createLinearGradient(x, y, x + cw, y + ch);
      g.addColorStop(0, lt(base, 0.18)); g.addColorStop(1, dk(base, 0.35));
      c.fillStyle = g; c.fillRect(x + gap, y + gap, cw - gap * 2, ch - gap * 2);
      c.fillStyle = rgba(p.a, 0.4); c.fillRect(x + gap, y + ch * 0.62, cw - gap * 2, gap * 0.8);
    }
    c.save(); c.globalCompositeOperation = 'screen';
    gg = c.createLinearGradient(0, 0, W, H); gg.addColorStop(0, rgba(p.d, 0)); gg.addColorStop(0.45, rgba(p.d, 0.3)); gg.addColorStop(0.62, rgba(p.d, 0));
    c.fillStyle = gg; c.fillRect(0, 0, W, H); c.restore();
  };
  SC.flow = function (c, W, H, p, R) {
    var m = Math.sqrt(W * H), n = 9, k, x, pts;
    skyV(c, W, H, [[0, p.a], [1, mix(p.a, p.b, 0.5)]]);
    for (k = 0; k < n; k++) {
      var t = k / (n - 1), y0 = H * (0.1 + t * 0.82), amp = H * (0.05 + R() * 0.07), ph = R() * 6.28, fr = 1 + R() * 1.6;
      var col = t < 0.5 ? mix(p.b, p.d, t * 2) : mix(p.d, lt(p.b, 0.3), (t - 0.5) * 2);
      pts = [];
      for (x = 0; x <= W + 1; x += W / 40) pts.push([x, y0 + Math.sin(x / W * 6.2832 * fr + ph) * amp + Math.sin(x / W * 15.7 + ph * 2) * amp * 0.3]);
      c.beginPath(); c.moveTo(0, H); pts.forEach(function (q) { c.lineTo(q[0], q[1]); }); c.lineTo(W, H); c.closePath();
      c.fillStyle = rgba(col, 0.3 + R() * 0.25); c.fill();
      c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      c.strokeStyle = rgba(lt(col, 0.6), 0.4); c.lineWidth = Math.max(1, m * 0.0024); c.stroke();
    }
    glowAt(c, W * (0.2 + R() * 0.6), H * (0.2 + R() * 0.2), m * 0.5, lt(p.d, 0.4), 0.3);
  };
  /* Les scènes : id, noms (clé de traduction sc_<id>), couleurs par défaut. */
  var SCENES = [
    ['sunset', '#2b1055', '#c33764', '#ffb347'], ['mountains', '#1b2a49', '#4a6fa5', '#f2b880'], ['ocean', '#0b3d91', '#1f7fb5', '#ffd27a'], ['city', '#10172e', '#5a3d7a', '#ff9a62'],
    ['night', '#050b1e', '#1a2b5c', '#e8ecff'], ['forest', '#0b3d2e', '#2c7a5a', '#d7f2c9'], ['dunes', '#7a2e1a', '#e08a3c', '#ffd89a'], ['aurora', '#060d24', '#0f3a57', '#3df2a8'],
    ['clouds', '#5aa7e8', '#8fc6f2', '#fff3c8'], ['heaven', '#2a5db0', '#6fa6e8', '#fff6d6'], ['liquid', '#1b1464', '#6a3de8', '#ff5fa2'], ['papercut', '#14263f', '#1d4f91', '#7fb7e8'],
    ['neon', '#0a0224', '#3a0a6b', '#ff2d95'], ['stage', '#140826', '#2a1052', '#ff3d8b'], ['silk', '#2a0a3d', '#6a1b6e', '#ff9ac7'], ['glass', '#1d2b64', '#6a82fb', '#ff7eb3'],
    ['bokeh', '#0b132b', '#243b6b', '#ffcf6b'], ['lowpoly', '#0f3057', '#1d6fa5', '#7ee0c3'], ['topo', '#0b3d2e', '#1b6e55', '#9be3c4'], ['halftone', '#1d4f91', '#0b1f3d', '#ffd24d'],
    ['sunburst', '#e63946', '#b3202e', '#ffd24d'], ['stripes', '#14263f', '#1d4f91', '#f2c94c'], ['memphis', '#6a3de8', '#ff5fa2', '#ffd24d'], ['confetti', '#2a1052', '#6a1b9a', '#ff5fa2'],
    ['wax', '#0b3d2e', '#e08a3c', '#f2c94c'], ['kente', '#14263f', '#e08a3c', '#2f9e44'],
    ['circuit', '#04101f', '#0b3a5c', '#35e0ff'], ['datagrid', '#07120f', '#0e3b33', '#5dffb2'], ['skyline', '#2a4f8a', '#7fb0e8', '#ffd9a0'], ['facade', '#0f1c33', '#3a78b8', '#ffcf8a'], ['flow', '#0b1d4a', '#2b6de8', '#ff7ab6']
  ];
  var SC_IDS = SCENES.map(function (s) { return s[0]; }), SC_BY = {}; SCENES.forEach(function (s) { SC_BY[s[0]] = s; });
  /* Palettes rapides : recolorent n'importe quelle scène. */
  var PALS = [['ocean', '#06214d', '#1f6fb5', '#8fd3ff'], ['fire', '#3b0a0a', '#c0392b', '#ffb347'], ['forest', '#08301f', '#2c7a5a', '#c9f27a'], ['royal', '#1a0f4d', '#5b3de8', '#f2c94c'],
    ['rose', '#4a0d3b', '#c2417d', '#ffc2d9'], ['gold', '#0b0b0b', '#3a2f0b', '#e6c15a'], ['ice', '#0e2a47', '#5aa7e8', '#e8f7ff'], ['mono', '#0b1220', '#28374f', '#e8edf4']];
  /* ---- Bibliothèque de fonds : 15 catégories. Chaque entrée est un fond complet, modifiable ensuite. */
  function SCI(id, pal, sd) {
    var d = SC_BY[id], pl = pal == null ? null : PALS[pal];
    return { k: 'lin', c1: pl ? pl[1] : d[1], c2: pl ? pl[2] : d[2], c3: pl ? pl[3] : d[3], sc: id, sd: sd || 0 };
  }
  function SOL(c1, o) { var r = { k: 'solid', c1: c1 }, k; o = o || {}; for (k in o) r[k] = o[k]; return r; }
  function GRD(c1, c2, a, o) { var r = { k: 'lin', c1: c1, c2: c2, a: a == null ? 135 : a }, k; o = o || {}; for (k in o) r[k] = o[k]; return r; }
  var BGCATS = ['ph', 'ab', 'gr', 'pa', 'to', 'cr', 'me', 'li', 'ge', 'mi', 'te', 'ad', 'lu', 'na', 'ar'];
  var BGLIB = {
    ph: [SCI('aurora'), SCI('clouds'), SCI('heaven'), SCI('bokeh'), SCI('bokeh', 5, 3), SCI('night')],
    ab: [SCI('liquid'), SCI('liquid', 4, 2), SCI('liquid', 0, 5), SCI('flow'), SCI('flow', 3, 1), SCI('flow', 4, 2), SCI('glass'), SCI('glass', 6, 1), SCI('wax'), SCI('papercut'), SCI('papercut', 4, 2), SCI('silk'), SCI('kente'), PRESETS[40]],
    gr: [PRESETS[4], PRESETS[8], PRESETS[11], PRESETS[21], PRESETS[23], PRESETS[5], PRESETS[15], PRESETS[20], PRESETS[9], PRESETS[14], PRESETS[1],
      GRD('#667eea', '#764ba2', 135), GRD('#43e97b', '#38f9d7', 160), GRD('#fa709a', '#fee140', 135), GRD('#30cfd0', '#330867', 160), GRD('#a18cd1', '#fbc2eb', 135),
      GRD('#0f2027', '#2c5364', 160), GRD('#f12711', '#f5af19', 135), { k: 'rad', c1: '#ffffff', c2: '#9fb8e0' }, { k: 'rad', c1: '#2b5876', c2: '#0b1220' }, { k: 'rad', c1: '#ffe29f', c2: '#ff719a' },
      { k: 'mesh', c1: '#0f2027', c2: '#2c7be5', c3: '#f45c8b' }, { k: 'mesh', c1: '#fdfcfb', c2: '#c9d6ff', c3: '#f6d5e0' }, { k: 'mesh', c1: '#0b132b', c2: '#00c2a8', c3: '#3a86ff' }],
    pa: [PRESETS[24], PRESETS[36], SOL('#fffaf0', { tx: 'paper', ti: 80 }), SOL('#f1e6d0', { tx: 'paper', ti: 85 }), SOL('#e8dcc8', { tx: 'paper', ti: 70 }), SOL('#dfe6ec', { tx: 'linen', ti: 70 }),
      SOL('#f6e8e8', { tx: 'linen', ti: 70 }), SOL('#efefef', { tx: 'grain', ti: 60 }), SOL('#d9d2c3', { tx: 'grain', ti: 70 }), SOL('#c8a57a', { tx: 'paper', ti: 90 }), SOL('#e3ebe3', { tx: 'paper', ti: 75 }), SOL('#f7f0dc', { tx: 'linen', ti: 55 })],
    to: [PRESETS[27], PRESETS[28], SOL('#ffffff', { c2: '#111111', tx: 'torn', ti: 60, tf: 0 }), SOL('#1d4f91', { c2: '#f4b6d2', tx: 'torn', ti: 65, tf: 40, tb: '#ffd1e6' }),
      SOL('#1d4f91', { c2: '#f6f1e7', tx: 'torn', ti: 70, tf: 30 }), SOL('#f2c94c', { c2: '#14263f', tx: 'torn', ti: 60, tf: 45, tb: '#fff3c4', to: 90 }), SOL('#2f9e44', { c2: '#fdfaf3', tx: 'torn', ti: 65, tf: 35, tsh: 'rough' }),
      SOL('#c2185b', { c2: '#fbe9ef', tx: 'torn', ti: 65, tf: 30, tb: '#f5b4cf', to: 180, tp: 34 }), SOL('#111111', { c2: '#f3ead8', tx: 'torn', ti: 75, tf: 0, tsh: 'zig' }), SOL('#e8dcc8', { c2: '#14263f', tx: 'torn', ti: 50, tf: 40, tb: '#c9b99a', tsh: 'arc' }),
      SOL('#6a3de8', { c2: '#f4f0ff', tx: 'torn', ti: 60, tf: 35, tb: '#c9b8ff', to: 45, tp: 50 }), SOL('#f6f1e7', { c2: '#e63946', tx: 'torn', ti: 60, tf: 25, tb: '#ffb3b8', to: 270 }), SOL('#14263f', { c2: '#ffffff', tx: 'torn', ti: 55, tf: 0, tt: 35, tr: 70 }),
      SOL('#00b8a9', { c2: '#fff7e0', tx: 'torn', ti: 60, tf: 40, tb: '#8fe3da', tsh: 'step', tr: 35 }),
      SOL('#13543e', { c2: '#ffffff', tx: 'torn', ti: 55, tf: 0, tsh: 'fine', tr: 90, tp: 50 }), SOL('#4f0f12', { c2: '#e9e9eb', tx: 'torn', ti: 60, tf: 30, tb: '#ffffff', to: 180, tp: 38, tsh: 'fine', tr: 70 }), SOL('#000000', { c2: '#ececec', tx: 'torn', ti: 60, tf: 55, tb: '#ffffff', to: 90, tp: 38, tsh: 'fine', tr: 100 })],
    cr: [PRESETS[25], PRESETS[26], SOL('#ffffff', { tx: 'crumple', ti: 90 }), SOL('#f5e6c8', { tx: 'crumple', ti: 85 }), SOL('#cfe3f5', { tx: 'crumple', ti: 85 }), SOL('#f7d6d6', { tx: 'crumple', ti: 85 }),
      SOL('#2a2a2a', { tx: 'crumple', ti: 70 }), SOL('#e6c15a', { tx: 'crumple', ti: 85 }), SOL('#c9ced4', { tx: 'crumple', ti: 85 }), SOL('#9ec9a6', { tx: 'crumple', ti: 80 })],
    me: [PRESETS[31], PRESETS[32], PRESETS[37], SOL('#b87333', { tx: 'brushed', ti: 75 }), SOL('#e6b8a2', { tx: 'brushed', ti: 75 }), SOL('#4a4f57', { tx: 'brushed', ti: 80 }), SOL('#d9dde2', { tx: 'brushed', ti: 90 }),
      SOL('#d4af37', { tx: 'gold', ti: 100 }), SOL('#c9ced4', { tx: 'silver', ti: 30 }), GRD('#2b2f36', '#5b6470', 160, { tx: 'brushed', ti: 70, fx: 'depth', fxo: 55 })],
    li: [PRESETS[38], PRESETS[39], SCI('neon'), SCI('neon', 3, 2), SCI('bokeh'), SCI('aurora'), SCI('aurora', 4, 1), SCI('stage'), SCI('stage', 3, 1),
      GRD('#05070f', '#0f1c3f', 180, { fx: 'glow', fxc: '#4de3ff', fxo: 70 }), GRD('#1a0b2e', '#3a0a6b', 160, { fx: 'flare', fxc: '#ff7ab6', fxo: 70 }), SOL('#000000', { fx: 'glow', fxc: '#ff2d95', fxo: 60 }),
      GRD('#2a1a05', '#0b0b0b', 180, { fx: 'rays', fxc: '#f2c94c', fxo: 55 }), GRD('#0b3d2e', '#0b1220', 180, { fx: 'flare', fxc: '#9bffc8', fxo: 60 })],
    ge: [SCI('lowpoly'), SCI('lowpoly', 4, 2), SCI('topo'), SCI('topo', 7, 1), SCI('halftone'), SCI('halftone', 4, 1), SCI('memphis'), SCI('stripes'), SCI('stripes', 4, 3), PRESETS[41], PRESETS[42], PRESETS[19], PRESETS[12],
      SOL('#ffffff', { p: 'grid', pc: '#1d4f91', po: 8 }), SOL('#14263f', { p: 'tri', pc: '#1d4f91', po: 14 }), SOL('#f4f6fa', { p: 'hex', pc: '#1d4f91', po: 10 }), SOL('#1d4f91', { p: 'diag', pc: '#ffffff', po: 8 })],
    mi: [SOL('#ffffff'), SOL('#f6f1e7'), SOL('#eef1f5'), SOL('#e9e4da'), SOL('#dfe9f3'), SOL('#e6efe9'), SOL('#f7e9e9'), SOL('#28374f'), SOL('#14263f'), SOL('#111111'),
      GRD('#ffffff', '#eef1f5', 180), GRD('#f6f1e7', '#e8dcc8', 160), GRD('#14263f', '#0b1220', 180), PRESETS[6], PRESETS[18], PRESETS[16]],
    te: [SCI('circuit'), SCI('circuit', 3, 2), SCI('circuit', 2, 1), SCI('datagrid'), SCI('datagrid', 0, 1), SCI('datagrid', 3, 2), PRESETS[0], PRESETS[17], PRESETS[7], SCI('neon', 0, 1),
      SOL('#0b1220', { p: 'grid', pc: '#35e0ff', po: 10, fx: 'glow', fxc: '#35e0ff', fxo: 40 }), GRD('#020617', '#0b2a4a', 170, { p: 'hex', pc: '#35e0ff', po: 14 }), { k: 'mesh', c1: '#020617', c2: '#0ea5e9', c3: '#6366f1' }],
    ad: [SCI('sunburst'), SCI('sunburst', 1, 2), SCI('sunburst', 3, 1), SCI('confetti'), SCI('confetti', 4, 2), SCI('stripes', 3), SCI('stripes', 1, 2), SCI('halftone', 1, 2), PRESETS[3], PRESETS[20], PRESETS[23], PRESETS[10],
      SOL('#e63946', { p: 'diag', pc: '#ffffff', po: 10 }), SOL('#f2c94c', { p: 'dots', pc: '#14263f', po: 12 }), SOL('#1d4f91', { p: 'rays', pc: '#ffffff', po: 9 }), SOL('#ffffff', { p: 'dots', pc: '#e63946', po: 10 })],
    lu: [PRESETS[10], PRESETS[33], PRESETS[34], PRESETS[35], PRESETS[31], SCI('silk', 5), SCI('silk', 5, 2), SCI('liquid', 5, 1), GRD('#0b0b0b', '#2a2112', 160, { fx: 'glow', fxc: '#d4af37', fxo: 50 }),
      SOL('#14263f', { p: 'rays', pc: '#d4af37', po: 8 }), SOL('#f4f4f4', { c2: '#c9ced4', tx: 'marble', ti: 80 }), SOL('#0b0b0b', { c2: '#9aa4ae', tx: 'marble', ti: 80 }), GRD('#1a1a1a', '#000000', 180, { p: 'diag', pc: '#d4af37', po: 6 })],
    na: [SCI('sunset'), SCI('sunset', 4, 3), SCI('mountains'), SCI('mountains', 6, 2), SCI('ocean'), SCI('ocean', 1, 2), SCI('forest'), SCI('forest', 2, 3), SCI('dunes'), SCI('dunes', 1, 2), SCI('clouds'), SCI('heaven'), SCI('aurora'), PRESETS[13], PRESETS[22]],
    ar: [SCI('skyline'), SCI('skyline', 1, 2), SCI('skyline', 6, 1), SCI('facade'), SCI('facade', 6, 1), SCI('facade', 5, 2), SCI('city'), SCI('city', 4, 2), SCI('night', 6, 1),
      SOL('#9aa0a6', { tx: 'grain', ti: 90 }), SOL('#c9c3b8', { tx: 'grain', ti: 80 }), SOL('#3b4047', { tx: 'grain', ti: 90 }), PRESETS[43]]
  };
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
  function elFill(c, el, w, h) { return el.col2 ? gradFor(c, el, w, h) : el.col; }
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
    var bwid = el.bx && !el.vert && !curved && el.al !== 'c' ? Math.max(wmax, Math.min(maxW, W * 0.96)) : wmax;
    var hp = el.hl && !curved && !el.vert ? size * (el.hlp == null ? 30 : el.hlp) / 100 : 0;
    if (px) return { w: (curved ? Math.max(wmax, size * 2) : bwid) + hp * 2, h: (curved ? blockH + size : blockH) + hp * 0.7, size: size, n: lines.length };
    c.textAlign = el.al === 'l' ? 'left' : el.al === 'r' ? 'right' : 'center';
    var ax = el.al === 'l' ? -bwid / 2 : el.al === 'r' ? bwid / 2 : 0, fill = elFill(c, el, wmax, blockH);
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
    shadowOn(c, el, size, [22, 7]);
    function underline(s, x, y) { var w = c.measureText(s).width, x0 = el.al === 'l' ? x : el.al === 'r' ? x - w : x - w / 2; c.save(); c.shadowColor = 'transparent'; c.fillStyle = typeof fill === 'string' ? fill : el.col; c.fillRect(x0, y + size * 0.1, w, Math.max(1, size * 0.07)); c.restore(); }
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
      if (el.ul) underline(s, x, y);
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
    return { w: bwid, h: blockH, size: size };
  }
  /* ---- Retouche photo : réglages par pixels (même résultat sur tous les téléphones, sans dépendre de « ctx.filter »). */
  var IMG_PRESETS = {
    none: {}, bw: { as: -100 }, noir: { as: -100, ac: 28, vg: 25 }, sepia: { sp: 1 }, vivid: { as: 38, ac: 12 }, fade: { ac: -16, ab: 9, as: -20 },
    warm: { at: 32, as: 14 }, cool: { at: -34, as: 6 }, dark: { ab: -24, ac: 10 }, pop: { as: 62, ac: 18 }, matte: { ac: -24, ab: 8, ash: 26 }, drama: { ac: 36, as: -14, vg: 38 }
  };
  var IMG_FLT_IDS = ['none', 'bw', 'noir', 'sepia', 'vivid', 'fade', 'warm', 'cool', 'dark', 'pop', 'matte', 'drama'];
  var MASK_KINDS = ['none', 'circle', 'squircle', 'heart', 'star', 'hex', 'diamond', 'tri'];
  var FADE_DIRS = ['b', 't', 'l', 'r', 'x', 'y', 'o'];
  var SHAPE_KINDS = ['rect', 'circle', 'ring', 'rframe', 'tri', 'star', 'diamond', 'heart', 'burst', 'arrow', 'larrow', 'line', 'pent', 'hex', 'oct', 'trap', 'para', 'bubble', 'ticket', 'tag', 'ribbon', 'wave', 'arc', 'cross', 'moon'];
  function adjOf(el) {
    var p = IMG_PRESETS[el.fl] || {}, o = {};
    ['ab', 'ac', 'as', 'ah', 'at', 'ash', 'ahl', 'vg', 'sp'].forEach(function (k) { o[k] = (+el[k] || 0) + (+p[k] || 0); });
    o.bl = +el.bl || 0; return o;
  }
  function adjActive(a) { return !!(a.ab || a.ac || a.as || a.ah || a.at || a.ash || a.ahl || a.vg || a.sp || a.bl); }
  function applyAdjust(cv, a) {
    var w = cv.width, h = cv.height, c = cv.getContext('2d'), id, d, i, n, r, g, b, y, hs = a.ah * Math.PI / 180, cs = Math.cos(hs), sn = Math.sin(hs);
    var cf = a.ac ? (259 * (a.ac * 2.55 + 255)) / (255 * (259 - a.ac * 2.55)) : 1, sat = 1 + a.as / 100, ba = a.ab * 2.55, tr_ = a.at * 0.42, vx = w / 2, vy = h / 2, vm = a.vg ? a.vg / 100 : 0, x, yy, k, dd;
    try { id = c.getImageData(0, 0, w, h); } catch (e) { return cv; }
    d = id.data; n = d.length;
    for (i = 0; i < n; i += 4) {
      r = d[i]; g = d[i + 1]; b = d[i + 2];
      if (a.ah) { var r2 = r * (0.213 + cs * 0.787 - sn * 0.213) + g * (0.715 - cs * 0.715 - sn * 0.715) + b * (0.072 - cs * 0.072 + sn * 0.928), g2 = r * (0.213 - cs * 0.213 + sn * 0.143) + g * (0.715 + cs * 0.285 + sn * 0.140) + b * (0.072 - cs * 0.072 - sn * 0.283), b2 = r * (0.213 - cs * 0.213 - sn * 0.787) + g * (0.715 - cs * 0.715 + sn * 0.715) + b * (0.072 + cs * 0.928 + sn * 0.072); r = r2; g = g2; b = b2; }
      if (a.sp) { var sr = r * 0.393 + g * 0.769 + b * 0.189, sg = r * 0.349 + g * 0.686 + b * 0.168, sb = r * 0.272 + g * 0.534 + b * 0.131; r = sr; g = sg; b = sb; }
      if (a.as) { y = 0.299 * r + 0.587 * g + 0.114 * b; r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat; }
      if (a.at) { r += tr_; b -= tr_; g += tr_ * 0.1; }
      if (a.ash || a.ahl) { y = (0.299 * r + 0.587 * g + 0.114 * b) / 255; if (a.ash) { k = (1 - y) * (1 - y) * a.ash * 0.9; r += k; g += k; b += k; } if (a.ahl) { k = y * y * a.ahl * 0.9; r += k; g += k; b += k; } }
      if (a.ac) { r = cf * (r - 128) + 128; g = cf * (g - 128) + 128; b = cf * (b - 128) + 128; }
      if (a.ab) { r += ba; g += ba; b += ba; }
      if (vm) { x = ((i / 4) % w) - vx; yy = Math.floor(i / 4 / w) - vy; dd = Math.min(1, Math.sqrt((x * x) / (vx * vx) + (yy * yy) / (vy * vy)) / 1.35); dd = dd * dd * vm * 0.85; r *= 1 - dd; g *= 1 - dd; b *= 1 - dd; }
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    c.putImageData(id, 0, 0); return cv;
  }
  function softBlur(cv, px) {
    if (!(px > 0.4)) return cv; var k = Math.max(2, 1 + px * 0.9), s = mkCanvas(Math.max(2, cv.width / k), Math.max(2, cv.height / k)), sc = s.getContext('2d'), c = cv.getContext('2d');
    sc.imageSmoothingQuality = 'high'; sc.drawImage(cv, 0, 0, s.width, s.height);
    var s2 = mkCanvas(Math.max(2, s.width / 1.6), Math.max(2, s.height / 1.6)); s2.getContext('2d').drawImage(s, 0, 0, s2.width, s2.height); sc.clearRect(0, 0, s.width, s.height); sc.drawImage(s2, 0, 0, s.width, s.height);
    var ca = c.globalCompositeOperation; c.globalCompositeOperation = 'copy'; c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, cv.width, cv.height); c.globalCompositeOperation = ca; return cv;
  }
  var ADJ_CACHE = {}, ADJ_ORDER = [];
  var imgIds = typeof WeakMap === 'function' ? new WeakMap() : null, imgSeq = 0;
  function imgKeyOf(img) { if (!imgIds) return String(img && img.src ? img.src.length : 0); if (!imgIds.has(img)) imgIds.set(img, ++imgSeq); return imgIds.get(img); }
  /* Renvoie la zone utile de la photo avec les réglages appliqués : { src, sx, sy, sw, sh } (canevas déjà recadré si réglé). */
  function adjustedSrc(img, el, b, need) {
    var a = adjOf(el);
    if (!adjActive(a)) return { src: img, sx: b.sx, sy: b.sy, sw: b.sw, sh: b.sh };
    var k = Math.min(1, need / Math.max(b.sw, b.sh)), cw = Math.max(2, Math.round(b.sw * k)), ch = Math.max(2, Math.round(b.sh * k));
    var key = [imgKeyOf(img), Math.round(b.sx), Math.round(b.sy), Math.round(b.sw), Math.round(b.sh), cw, ch, a.ab, a.ac, a.as, a.ah, a.at, a.ash, a.ahl, a.vg, a.sp, a.bl].join('|');
    if (ADJ_CACHE[key]) return { src: ADJ_CACHE[key], sx: 0, sy: 0, sw: cw, sh: ch };
    var cv = mkCanvas(cw, ch); cv.getContext('2d').drawImage(img, b.sx, b.sy, b.sw, b.sh, 0, 0, cw, ch);
    applyAdjust(cv, a); if (a.bl) softBlur(cv, a.bl * cw / 900);
    ADJ_CACHE[key] = cv; ADJ_ORDER.push(key); if (ADJ_ORDER.length > 10) delete ADJ_CACHE[ADJ_ORDER.shift()];
    return { src: cv, sx: 0, sy: 0, sw: cw, sh: ch };
  }
  /* ---- Ombres : réglables (couleur, flou, décalage) ; une lueur est une ombre colorée sans décalage. */
  function shadowOn(c, el, base, df) {
    if (!el.sh) return;
    c.shadowColor = rgba(hexOk(el.shc, '#000000'), (el.sha == null ? 45 : el.sha) / 100);
    c.shadowBlur = Math.max(0, base * (el.shb == null ? df[0] : el.shb) / 100);
    c.shadowOffsetX = base * (el.shx || 0) / 100; c.shadowOffsetY = base * (el.shy == null ? df[1] : el.shy) / 100;
  }
  function gradFor(c, el, w, h, cx, cy) {
    cx = cx || 0; cy = cy || 0; var g, an;
    if (el.gt === 'r') g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, Math.hypot(w, h) / 2 * 0.72));
    else { an = (el.ga || 0) * Math.PI / 180; var dx = Math.sin(an), dy = -Math.cos(an), hw = Math.abs(dx * w) / 2 + Math.abs(dy * h) / 2; g = c.createLinearGradient(cx - dx * hw, cy - dy * hw, cx + dx * hw, cy + dy * hw); }
    g.addColorStop(0, el.col); if (el.col3) g.addColorStop(0.5, el.col3); g.addColorStop(1, el.col2); return g;
  }
  function polyPath(c, n, w, h, a0) { var i, a; for (i = 0; i < n; i++) { a = a0 + i * 2 * PI_ / n; if (i) c.lineTo(Math.cos(a) * w / 2, Math.sin(a) * h / 2); else c.moveTo(Math.cos(a) * w / 2, Math.sin(a) * h / 2); } c.closePath(); }
  var PI_ = Math.PI;
  function shapePath(c, kind, w, h, rad, pts) {
    c.beginPath();
    var m = Math.min(w, h), hw = w / 2, hh = h / 2, t, n;
    if (kind === 'circle' || kind === 'ring') { c.ellipse(0, 0, hw, hh, 0, 0, 6.2832); }
    else if (kind === 'tri') { c.moveTo(0, -hh); c.lineTo(hw, hh); c.lineTo(-hw, hh); c.closePath(); }
    else if (kind === 'diamond') { c.moveTo(0, -hh); c.lineTo(hw, 0); c.lineTo(0, hh); c.lineTo(-hw, 0); c.closePath(); }
    else if (kind === 'heart') { c.moveTo(0, hh * 0.92); c.bezierCurveTo(-hw * 1.3, hh * 0.22, -hw * 0.98, -hh * 0.98, 0, -hh * 0.36); c.bezierCurveTo(hw * 0.98, -hh * 0.98, hw * 1.3, hh * 0.22, 0, hh * 0.92); c.closePath(); }
    else if (kind === 'burst') { var bi, ba, br; for (bi = 0; bi < 56; bi++) { br = bi % 2 ? 0.84 : 1; ba = bi * Math.PI / 28; if (bi === 0) c.moveTo(Math.cos(ba) * br * hw, Math.sin(ba) * br * hh); else c.lineTo(Math.cos(ba) * br * hw, Math.sin(ba) * br * hh); } c.closePath(); }
    else if (kind === 'arrow') { c.moveTo(-hw, -h * 0.18); c.lineTo(w * 0.06, -h * 0.18); c.lineTo(w * 0.06, -hh); c.lineTo(hw, 0); c.lineTo(w * 0.06, hh); c.lineTo(w * 0.06, h * 0.18); c.lineTo(-hw, h * 0.18); c.closePath(); }
    else if (kind === 'larrow') { var ah = Math.min(h * 0.95, w * 0.45); t = h * 0.07; c.moveTo(-hw, -t); c.lineTo(hw - ah, -t); c.lineTo(hw - ah, -hh); c.lineTo(hw, 0); c.lineTo(hw - ah, hh); c.lineTo(hw - ah, t); c.lineTo(-hw, t); c.closePath(); }
    else if (kind === 'star') { var i, R = m / 2; for (i = 0; i < 10; i++) { var r = i % 2 ? R * 0.42 : R, a = -Math.PI / 2 + i * Math.PI / 5; if (i === 0) c.moveTo(Math.cos(a) * r * (w / m), Math.sin(a) * r * (h / m)); else c.lineTo(Math.cos(a) * r * (w / m), Math.sin(a) * r * (h / m)); } c.closePath(); }
    else if (kind === 'pent') polyPath(c, 5, w, h, -PI_ / 2);
    else if (kind === 'hex') polyPath(c, 6, w, h, 0);
    else if (kind === 'oct') polyPath(c, 8, w, h, PI_ / 8);
    else if (kind === 'trap') { c.moveTo(-w * 0.3, -hh); c.lineTo(w * 0.3, -hh); c.lineTo(hw, hh); c.lineTo(-hw, hh); c.closePath(); }
    else if (kind === 'para') { c.moveTo(-hw + w * 0.2, -hh); c.lineTo(hw, -hh); c.lineTo(hw - w * 0.2, hh); c.lineTo(-hw, hh); c.closePath(); }
    else if (kind === 'ticket') { n = h * 0.2; c.moveTo(-hw, -hh); c.lineTo(hw, -hh); c.lineTo(hw, -n); c.arc(hw, 0, n, -PI_ / 2, PI_ / 2, true); c.lineTo(hw, hh); c.lineTo(-hw, hh); c.lineTo(-hw, n); c.arc(-hw, 0, n, PI_ / 2, -PI_ / 2, true); c.closePath(); }
    else if (kind === 'tag') { var pt = Math.min(h * 0.5, w * 0.4); c.moveTo(-hw, 0); c.lineTo(-hw + pt, -hh); c.lineTo(hw, -hh); c.lineTo(hw, hh); c.lineTo(-hw + pt, hh); c.closePath(); }
    else if (kind === 'ribbon') { var nt = Math.min(h * 0.4, w * 0.3); c.moveTo(-hw, -hh); c.lineTo(hw, -hh); c.lineTo(hw - nt, 0); c.lineTo(hw, hh); c.lineTo(-hw, hh); c.lineTo(-hw + nt, 0); c.closePath(); }
    else if (kind === 'bubble') { var bh = h * 0.8, br2 = Math.min(bh * 0.28, w * 0.2), tw = Math.min(w * 0.14, bh * 0.4), tx = -hw + w * 0.2; if (c.roundRect) c.roundRect(-hw, -hh, w, bh, br2); else c.rect(-hw, -hh, w, bh); c.moveTo(tx, -hh + bh - 1); c.lineTo(tx - tw * 0.2, hh); c.lineTo(tx + tw * 1.4, -hh + bh - 1); c.closePath(); }
    else if (kind === 'wave') { var am = hh * (rad == null || rad === 0 ? 40 : rad) / 100 * 1.0; c.moveTo(-hw, hh); c.lineTo(-hw, -hh + am); c.bezierCurveTo(-hw + w * 0.18, -hh - am * 0.55, -hw + w * 0.32, -hh - am * 0.55, -hw + w * 0.5, -hh + am); c.bezierCurveTo(-hw + w * 0.68, -hh + am * 2.5, -hw + w * 0.82, -hh + am * 2.5, hw, -hh + am * 0.2); c.lineTo(hw, hh); c.closePath(); }
    else if (kind === 'arc') { var ar = hh * (rad == null || rad === 0 ? 35 : rad) / 100; c.moveTo(-hw, hh); c.lineTo(-hw, -hh + ar); c.quadraticCurveTo(0, -hh - ar, hw, -hh + ar); c.lineTo(hw, hh); c.closePath(); }
    else if (kind === 'cross') { var cw = Math.min(w, h) * 0.34; c.moveTo(-cw / 2, -hh); c.lineTo(cw / 2, -hh); c.lineTo(cw / 2, -cw / 2); c.lineTo(hw, -cw / 2); c.lineTo(hw, cw / 2); c.lineTo(cw / 2, cw / 2); c.lineTo(cw / 2, hh); c.lineTo(-cw / 2, hh); c.lineTo(-cw / 2, cw / 2); c.lineTo(-hw, cw / 2); c.lineTo(-hw, -cw / 2); c.lineTo(-cw / 2, -cw / 2); c.closePath(); }
    else if (kind === 'moon') { c.arc(0, 0, m / 2, PI_ * 0.22, PI_ * 1.78, false); c.bezierCurveTo(m * 0.12, -m * 0.34, m * 0.12, m * 0.34, Math.cos(PI_ * 0.22) * m / 2, Math.sin(PI_ * 0.22) * m / 2); c.closePath(); }
    else if (kind === 'poly' && pts && pts.length > 2) { pts.forEach(function (p, i) { if (i) c.lineTo(p[0] * w, p[1] * h); else c.moveTo(p[0] * w, p[1] * h); }); c.closePath(); }
    else if (kind === 'line') { var lr = Math.min(w, h) / 2; if (c.roundRect) c.roundRect(-hw, -hh, w, h, lr); else c.rect(-hw, -hh, w, h); }
    else { var rr = m / 2 * (rad || 0) / 100; if (rr > 0 && c.roundRect) c.roundRect(-hw, -hh, w, h, rr); else if (rr > 0) { var x0 = -hw, y0 = -hh; c.moveTo(x0 + rr, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + h, rr); c.arcTo(x0 + w, y0 + h, x0, y0 + h, rr); c.arcTo(x0, y0 + h, x0, y0, rr); c.arcTo(x0, y0, x0 + w, y0, rr); c.closePath(); } else c.rect(-hw, -hh, w, h); }
  }
  /* ---- Icônes et autocollants : tracés vectoriels (viewBox 24), colorables ; plusieurs tons à partir d'une seule couleur. */
  var ICON_LIB = {
  call: [['M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z']],
  mail: [['M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z']],
  pin: [['M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z']],
  globe: [['M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z']],
  clock: [['M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z']],
  calendar: [['M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z']],
  star: [['M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z']],
  heart: [['M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z']],
  check: [['M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z']],
  play: [['M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z'], ['M9.5 7.5v9l7.5-4.5z', 'w']],
  camera: [['M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z']],
  music: [['M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z']],
  gift: [['M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76l1-1.36 1 1.36L15.38 12 17 10.83 14.92 8H20v6z']],
  cart: [['M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z']],
  bag: [['M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-8 4c0 .55-.45 1-1 1s-1-.45-1-1V8h2v2zm2-6c1.1 0 2 .9 2 2h-4c0-1.1.9-2 2-2zm4 6c0 .55-.45 1-1 1s-1-.45-1-1V8h2v2z']],
  tag: [['M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z']],
  percent: [['M7.5 4C5.57 4 4 5.57 4 7.5S5.57 11 7.5 11 11 9.43 11 7.5 9.43 4 7.5 4zm0 5C6.67 9 6 8.33 6 7.5S6.67 6 7.5 6 9 6.67 9 7.5 8.33 9 7.5 9zM16.5 13c-1.93 0-3.5 1.57-3.5 3.5s1.57 3.5 3.5 3.5 3.5-1.57 3.5-3.5-1.57-3.5-3.5-3.5zm0 5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM19.07 4.93L4.93 19.07l1.41 1.41L20.49 6.34z']],
  crown: [['M3 18h18v2H3zM3 7l4.5 4L12 4l4.5 7L21 7l-2 10H5z']],
  fire: [['M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z']],
  bolt: [['M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C8.48 10.94 10.42 7.54 13 3h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z']],
  megaphone: [['M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z']],
  person: [['M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z']],
  group: [['M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z']],
  school: [['M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z']],
  book: [['M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z']],
  car: [['M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z']],
  home: [['M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z']],
  food: [['M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z']],
  coffee: [['M20 3H4v10c0 2.21 1.79 4 4 4h6c2.21 0 4-1.79 4-4v-3h2c1.11 0 2-.9 2-2V5c0-1.11-.89-2-2-2zm0 5h-2V5h2v3zM4 19h16v2H4z']],
  verified: [['M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12zm-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z']],
  like: [['M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z']],
  bulb: [['M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z']],
  trend: [['M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z']],
  link: [['M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z']],
  wifi: [['M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z']],
  chat: [['M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z']],
  send: [['M2.01 21L23 12 2.01 3 2 10l15 2-15 2z']],
  arrow: [['M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z']],
  spark: [['M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z']],
  sun: [['M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z']],
  cloud: [['M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z']],
  card: [['M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z']],
  dollar: [['M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z']],
  code: [['M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z']],
  laptop: [['M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z']],
  phone: [['M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z']],
  flag: [['M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z']],
  bell: [['M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z']],
  cake: [['M12 6c1.11 0 2-.9 2-2 0-.38-.1-.73-.29-1.03L12 0l-1.71 2.97c-.19.3-.29.65-.29 1.03 0 1.1.9 2 2 2zm4.6 9.99l-1.07-1.07-1.08 1.07c-1.3 1.3-3.58 1.31-4.89 0l-1.07-1.07-1.09 1.07C6.75 16.64 5.88 17 4.96 17c-.73 0-1.4-.23-1.96-.61V21c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-4.61c-.56.38-1.23.61-1.96.61-.92 0-1.79-.36-2.44-1.01zM18 9h-5V7h-2v2H6c-1.66 0-3 1.34-3 3v1.54c0 1.08.88 1.96 1.96 1.96.52 0 1.02-.2 1.38-.57l2.14-2.13 2.13 2.13c.74.74 2.03.74 2.77 0l2.14-2.13 2.13 2.13c.37.37.86.57 1.38.57 1.08 0 1.96-.88 1.96-1.96V12C21 10.34 19.66 9 18 9z']],
  gym: [['M20.57 14.86L22 13.43 20.57 12 17 15.57 8.43 7 12 3.43 10.57 2 9.14 3.43 7.71 2 5.57 4.14 4.14 2.71 2.71 4.14l1.43 1.43L2 7.71l1.43 1.43L2 10.57 3.43 12 7 8.43 15.57 17 12 20.57 13.43 22l1.43-1.43L16.29 22l2.14-2.14 1.43 1.43 1.43-1.43-1.43-1.43L22 16.29z']],
  mic: [['M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z']],
  trophy: [['M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z']],
  medal: [['M12 2l-3 5h6zM8.5 8L5 14h4.2L12 9.3 14.8 14H19l-3.5-6z', 'b'], ['M12 13.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z']],
  qrbox: [['M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h3v3h-3v-3zm5 0h3v3h-3v-3zm-5 5h3v3h-3v-3zm5 0h3v3h-3v-3z']],
  palette: [['M12 3a9 9 0 0 0 0 18c1.1 0 2-.9 2-2 0-.52-.2-.98-.52-1.33-.31-.35-.48-.79-.48-1.27 0-1.1.9-2 2-2h2.36A4.64 4.64 0 0 0 22 11.75C22 6.9 17.52 3 12 3zM6.5 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z']],
  pencil: [['M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z']],
  scissors: [['M9.64 7.64c.23-.5.36-1.05.36-1.64 0-2.21-1.79-4-4-4S2 3.79 2 6s1.79 4 4 4c.59 0 1.14-.13 1.64-.36L10 12l-2.36 2.36C7.14 14.13 6.59 14 6 14c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4c0-.59-.13-1.14-.36-1.64L12 14l7 7h3v-1L9.64 7.64zM6 8c-1.1 0-2-.89-2-2s.9-2 2-2 2 .89 2 2-.9 2-2 2zm0 12c-1.1 0-2-.89-2-2s.9-2 2-2 2 .89 2 2-.9 2-2 2zm6-7.5c-.28 0-.5-.22-.5-.5s.22-.5.5-.5.5.22.5.5-.22.5-.5.5zM19 3l-6 6 2 2 7-7V3z']],
  rocket: [['M12 2.5s4.5 2.04 4.5 10.5c0 2.49-1.04 5.57-1.6 7H9.1c-.56-1.43-1.6-4.51-1.6-7C7.5 4.54 12 2.5 12 2.5zm0 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'], ['M7.2 14.2L4 16l.9 3.4L7.8 18.8zM16.8 14.2L20 16l-.9 3.4-2.9-.6z', 'b']],
  burger: [['M3 11.5a9 7.5 0 0 1 18 0z'], ['M3.1 12.3h17.8a1.1 1.1 0 0 1 1.1 1.1v0a1.1 1.1 0 0 1 -1.1 1.1h-17.8a1.1 1.1 0 0 1 -1.1 -1.1v0a1.1 1.1 0 0 1 1.1 -1.1z', 'b'], ['M4.5 15h15a1.5 1.5 0 0 1 1.5 1.5v0a1.5 1.5 0 0 1 -1.5 1.5h-15a1.5 1.5 0 0 1 -1.5 -1.5v0a1.5 1.5 0 0 1 1.5 -1.5z', 'k'], ['M4.65 18.6h14.7a1.45 1.45 0 0 1 1.45 1.45v0a1.45 1.45 0 0 1 -1.45 1.45h-14.7a1.45 1.45 0 0 1 -1.45 -1.45v0a1.45 1.45 0 0 1 1.45 -1.45z'], ['M7.2 7.2a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0z', 'w'], ['M11.2 5.8a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0z', 'w'], ['M15.2 7.2a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0z', 'w']],
  pizza: [['M3.5 6.5L12 22.5L20.5 6.5z'], ['M4.3 3.3h15.4a1.8 1.8 0 0 1 1.8 1.8v0a1.8 1.8 0 0 1 -1.8 1.8h-15.4a1.8 1.8 0 0 1 -1.8 -1.8v0a1.8 1.8 0 0 1 1.8 -1.8z', 'k'], ['M7.5 10.5a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0z', 'w'], ['M12.9 10.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0z', 'w'], ['M10.4 15.6a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z', 'w']],
  cutlery: [['M4.6 2h0.1a0.6 0.6 0 0 1 0.6 0.6v6.3a0.6 0.6 0 0 1 -0.6 0.6h-0.1a0.6 0.6 0 0 1 -0.6 -0.6v-6.3a0.6 0.6 0 0 1 0.6 -0.6z'], ['M7.6 2h0.1a0.6 0.6 0 0 1 0.6 0.6v6.3a0.6 0.6 0 0 1 -0.6 0.6h-0.1a0.6 0.6 0 0 1 -0.6 -0.6v-6.3a0.6 0.6 0 0 1 0.6 -0.6z'], ['M10.6 2h0.1a0.6 0.6 0 0 1 0.6 0.6v6.3a0.6 0.6 0 0 1 -0.6 0.6h-0.1a0.6 0.6 0 0 1 -0.6 -0.6v-6.3a0.6 0.6 0 0 1 0.6 -0.6z'], ['M5.6 7.5h4.1a1.6 1.6 0 0 1 1.6 1.6v0a1.6 1.6 0 0 1 -1.6 1.6h-4.1a1.6 1.6 0 0 1 -1.6 -1.6v0a1.6 1.6 0 0 1 1.6 -1.6z'], ['M7.55 10h0a0.95 0.95 0 0 1 0.95 0.95v10.1a0.95 0.95 0 0 1 -0.95 0.95h0a0.95 0.95 0 0 1 -0.95 -0.95v-10.1a0.95 0.95 0 0 1 0.95 -0.95z'], ['M15.6 2C19.2 3.2 19.9 8 19.2 13.2H15.6z', 'k'], ['M17 13h0.8a1.4 1.4 0 0 1 1.4 1.4v6.2a1.4 1.4 0 0 1 -1.4 1.4h-0.8a1.4 1.4 0 0 1 -1.4 -1.4v-6.2a1.4 1.4 0 0 1 1.4 -1.4z', 'k']],
  drink: [['M5 7.2L19 7.2L17 21.2L7 21.2z'], ['M5.3 5h13.4a1.3 1.3 0 0 1 1.3 1.3v0a1.3 1.3 0 0 1 -1.3 1.3h-13.4a1.3 1.3 0 0 1 -1.3 -1.3v0a1.3 1.3 0 0 1 1.3 -1.3z', 'k'], ['M5.6 11L18.4 11L18 14.2L6 14.2z', 'b'], ['M13.58 5.48L16.38 2.08L15.22 1.12L12.42 4.52z', 'k']],
  icecream: [['M7 12.5L17 12.5L12 22.7z', 'k'], ['M6.4 8a5.6 5.6 0 1 0 11.2 0a5.6 5.6 0 1 0 -11.2 0z'], ['M8 9.6h8a1.8 1.8 0 0 1 1.8 1.8v0a1.8 1.8 0 0 1 -1.8 1.8h-8a1.8 1.8 0 0 1 -1.8 -1.8v0a1.8 1.8 0 0 1 1.8 -1.8z'], ['M10.7 2.8a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z', 'w']],
  apple: [['M3.5 13.6a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0 -11.6 0z'], ['M8.9 13.6a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0 -11.6 0z'], ['M11 10h2a3 3 0 0 1 3 3v4a3 3 0 0 1 -3 3h-2a3 3 0 0 1 -3 -3v-4a3 3 0 0 1 3 -3z'], ['M12.64 9.1L13.44 3.7L12.16 3.5L11.36 8.9z', 'k'], ['M12.8 6.5L15.6 2.8L18 3.6L15 7.4z', 'b']],
  chefhat: [['M3.1 8.6a4.3 4.3 0 1 0 8.6 0a4.3 4.3 0 1 0 -8.6 0z'], ['M7.1 6.8a4.9 4.9 0 1 0 9.8 0a4.9 4.9 0 1 0 -9.8 0z'], ['M12.3 8.6a4.3 4.3 0 1 0 8.6 0a4.3 4.3 0 1 0 -8.6 0z'], ['M7 9h10a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1z'], ['M7.2 17.6h9.6a1.2 1.2 0 0 1 1.2 1.2v1.4a1.2 1.2 0 0 1 -1.2 1.2h-9.6a1.2 1.2 0 0 1 -1.2 -1.2v-1.4a1.2 1.2 0 0 1 1.2 -1.2z', 'k']],
  wine: [['M7 3h10l-.5 5c-.3 3-2.2 5-4.5 5s-4.2-2-4.5-5z'], ['M7.4 8h9.2l-.1.5c-.3 3-2.2 4.5-4.5 4.5s-4.2-1.5-4.5-4.5z', 'k'], ['M11.6 12.8h0.8a0.5 0.5 0 0 1 0.5 0.5v6a0.5 0.5 0 0 1 -0.5 0.5h-0.8a0.5 0.5 0 0 1 -0.5 -0.5v-6a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M8.6 19.4h6.8a1.1 1.1 0 0 1 1.1 1.1v0a1.1 1.1 0 0 1 -1.1 1.1h-6.8a1.1 1.1 0 0 1 -1.1 -1.1v0a1.1 1.1 0 0 1 1.1 -1.1z', 'k']],
  bus: [['M6.5 3h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1 -3 3h-11a3 3 0 0 1 -3 -3v-9.5a3 3 0 0 1 3 -3z'], ['M6.5 5.5h11a1 1 0 0 1 1 1v3.6a1 1 0 0 1 -1 1h-11a1 1 0 0 1 -1 -1v-3.6a1 1 0 0 1 1 -1z', 'w'], ['M6.4 14.4a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z', 'w'], ['M15 14.4a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z', 'w'], ['M6.4 18h0.6a1.2 1.2 0 0 1 1.2 1.2v1.2a1.2 1.2 0 0 1 -1.2 1.2h-0.6a1.2 1.2 0 0 1 -1.2 -1.2v-1.2a1.2 1.2 0 0 1 1.2 -1.2z', 'k'], ['M17 18h0.6a1.2 1.2 0 0 1 1.2 1.2v1.2a1.2 1.2 0 0 1 -1.2 1.2h-0.6a1.2 1.2 0 0 1 -1.2 -1.2v-1.2a1.2 1.2 0 0 1 1.2 -1.2z', 'k']],
  truck: [['M3.3 6h9.4a1.5 1.5 0 0 1 1.5 1.5v7.6a1.5 1.5 0 0 1 -1.5 1.5h-9.4a1.5 1.5 0 0 1 -1.5 -1.5v-7.6a1.5 1.5 0 0 1 1.5 -1.5z'], ['M14.6 9h4.2l3.4 4.2v3.4h-7.6z', 'k'], ['M16.2 10.4L18.3 10.4L20 12.6L16.2 12.6z', 'w'], ['M3.7 17.6a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0z', 'k'], ['M5.6 17.6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z', 'w'], ['M14.3 17.6a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0z', 'k'], ['M16.2 17.6a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z', 'w']],
  plane: [['M12 2c.9 0 1.6.8 1.6 1.8V9l8 4.5v2l-8-2v4.2l2 1.5V21l-3.6-1-3.6 1v-1.8l2-1.5v-4.2l-8 2v-2L10.4 9V3.8C10.4 2.8 11.1 2 12 2z']],
  boat: [['M2.5 15L21.5 15L18.4 20.6L5.6 20.6z', 'k'], ['M11.4 3L11.4 13.6L4.6 13.6z'], ['M12.8 6L12.8 13.6L19 13.6z', 'b'], ['M11.9 2.5h0.4a0.5 0.5 0 0 1 0.5 0.5v11.2a0.5 0.5 0 0 1 -0.5 0.5h-0.4a0.5 0.5 0 0 1 -0.5 -0.5v-11.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k']],
  bicycle: [['M1.6 16a4.4 4.4 0 1 0 8.8 0a4.4 4.4 0 1 0 -8.8 0zM3.1 16a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0z'], ['M13.6 16a4.4 4.4 0 1 0 8.8 0a4.4 4.4 0 1 0 -8.8 0zM15.1 16a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0 -5.8 0z'], ['M6.56 16.32L10.56 9.32L9.44 8.68L5.44 15.68z', 'k'], ['M10 9.65L15.8 9.65L15.8 8.35L10 8.35z', 'k'], ['M15.18 9.19L17.38 16.19L18.62 15.81L16.42 8.81z', 'k'], ['M6 16.65L11 16.65L11 15.35L6 15.35z', 'k'], ['M11.64 15.91L10.64 8.91L9.36 9.09L10.36 16.09z', 'k'], ['M11.54 16.37L16.34 9.37L15.26 8.63L10.46 15.63z', 'k'], ['M8.6 8.5L11.8 8.5L11.8 7.1L8.6 7.1z', 'k'], ['M14.6 7.75L17.6 7.75L17.6 6.25L14.6 6.25z', 'k']],
  taxi: [['M4.2 11.2h15.6a2.2 2.2 0 0 1 2.2 2.2v2a2.2 2.2 0 0 1 -2.2 2.2h-15.6a2.2 2.2 0 0 1 -2.2 -2.2v-2a2.2 2.2 0 0 1 2.2 -2.2z'], ['M6 11.4L8.6 6L15.4 6L18 11.4z'], ['M8 10.6L9.6 7.2L11.6 7.2L11.6 10.6z', 'w'], ['M12.6 10.6L12.6 7.2L14.4 7.2L16 10.6z', 'w'], ['M10.5 3.2h3a0.7 0.7 0 0 1 0.7 0.7v0.8a0.7 0.7 0 0 1 -0.7 0.7h-3a0.7 0.7 0 0 1 -0.7 -0.7v-0.8a0.7 0.7 0 0 1 0.7 -0.7z', 'k'], ['M4.3 17.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0z', 'k'], ['M6 17.2a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z', 'w'], ['M14.3 17.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0z', 'k'], ['M16 17.2a1 1 0 1 0 2 0a1 1 0 1 0 -2 0z', 'w']],
  fuel: [['M5.6 3h6.8a1.6 1.6 0 0 1 1.6 1.6v14.8a1.6 1.6 0 0 1 -1.6 1.6h-6.8a1.6 1.6 0 0 1 -1.6 -1.6v-14.8a1.6 1.6 0 0 1 1.6 -1.6z'], ['M6.8 5.5h4.4a0.8 0.8 0 0 1 0.8 0.8v2.6a0.8 0.8 0 0 1 -0.8 0.8h-4.4a0.8 0.8 0 0 1 -0.8 -0.8v-2.6a0.8 0.8 0 0 1 0.8 -0.8z', 'w'], ['M3.8 20h10.4a0.8 0.8 0 0 1 0.8 0.8v0.4a0.8 0.8 0 0 1 -0.8 0.8h-10.4a0.8 0.8 0 0 1 -0.8 -0.8v-0.4a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M14 8.95L18 8.95L18 7.45L14 7.45z', 'k'], ['M17.25 8.2L17.25 15.5L18.75 15.5L18.75 8.2z', 'k'], ['M17.8 14h0.5a1 1 0 0 1 1 1v1.6a1 1 0 0 1 -1 1h-0.5a1 1 0 0 1 -1 -1v-1.6a1 1 0 0 1 1 -1z']],
  traffic: [['M10 2h4a3 3 0 0 1 3 3v14a3 3 0 0 1 -3 3h-4a3 3 0 0 1 -3 -3v-14a3 3 0 0 1 3 -3z', 'k'], ['M9.8 7a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z', 'w'], ['M9.8 12a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z', 'b'], ['M9.8 17a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z']],
  building: [['M5.5 3h8.5a1 1 0 0 1 1 1v16.5a1 1 0 0 1 -1 1h-8.5a1 1 0 0 1 -1 -1v-16.5a1 1 0 0 1 1 -1z'], ['M16 9h3.5a1 1 0 0 1 1 1v10.5a1 1 0 0 1 -1 1h-3.5a1 1 0 0 1 -1 -1v-10.5a1 1 0 0 1 1 -1z', 'k'], ['M6.6 5.4h2.2v2.2h-2.2z', 'w'], ['M10.6 5.4h2.2v2.2h-2.2z', 'w'], ['M6.6 9.2h2.2v2.2h-2.2z', 'w'], ['M10.6 9.2h2.2v2.2h-2.2z', 'w'], ['M6.6 13h2.2v2.2h-2.2z', 'w'], ['M10.6 13h2.2v2.2h-2.2z', 'w'], ['M8.6 17.6h3v3.9h-3z', 'w'], ['M16.8 11.4h1.8v1.8h-1.8z', 'w'], ['M16.8 15h1.8v1.8h-1.8z', 'w']],
  house: [['M1.8 12.2L12 3L22.2 12.2z', 'k'], ['M4.5 11.3h15v10.2h-15z'], ['M10.5 15h3a0.5 0.5 0 0 1 0.5 0.5v5.5a0.5 0.5 0 0 1 -0.5 0.5h-3a0.5 0.5 0 0 1 -0.5 -0.5v-5.5a0.5 0.5 0 0 1 0.5 -0.5z', 'w'], ['M6.6 13h1.9a0.4 0.4 0 0 1 0.4 0.4v1.9a0.4 0.4 0 0 1 -0.4 0.4h-1.9a0.4 0.4 0 0 1 -0.4 -0.4v-1.9a0.4 0.4 0 0 1 0.4 -0.4z', 'w'], ['M15.5 13h1.9a0.4 0.4 0 0 1 0.4 0.4v1.9a0.4 0.4 0 0 1 -0.4 0.4h-1.9a0.4 0.4 0 0 1 -0.4 -0.4v-1.9a0.4 0.4 0 0 1 0.4 -0.4z', 'w'], ['M16.4 4.6h2.6v4.6h-2.6z']],
  key: [['M2.3 12a4.9 4.9 0 1 0 9.8 0a4.9 4.9 0 1 0 -9.8 0zM4.6 12a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0z'], ['M12.4 11h8.2a1 1 0 0 1 1 1v0a1 1 0 0 1 -1 1h-8.2a1 1 0 0 1 -1 -1v0a1 1 0 0 1 1 -1z'], ['M17.1 13h0.9a0.5 0.5 0 0 1 0.5 0.5v2.4a0.5 0.5 0 0 1 -0.5 0.5h-0.9a0.5 0.5 0 0 1 -0.5 -0.5v-2.4a0.5 0.5 0 0 1 0.5 -0.5z'], ['M20.3 13h0.9a0.5 0.5 0 0 1 0.5 0.5v1.6a0.5 0.5 0 0 1 -0.5 0.5h-0.9a0.5 0.5 0 0 1 -0.5 -0.5v-1.6a0.5 0.5 0 0 1 0.5 -0.5z']],
  forsale: [['M4.3 2.4h0.1a0.9 0.9 0 0 1 0.9 0.9v17.8a0.9 0.9 0 0 1 -0.9 0.9h-0.1a0.9 0.9 0 0 1 -0.9 -0.9v-17.8a0.9 0.9 0 0 1 0.9 -0.9z', 'k'], ['M6.3 5h12.6a1.3 1.3 0 0 1 1.3 1.3v7.6a1.3 1.3 0 0 1 -1.3 1.3h-12.6a1.3 1.3 0 0 1 -1.3 -1.3v-7.6a1.3 1.3 0 0 1 1.3 -1.3z'], ['M8.25 7.5h8.7a0.85 0.85 0 0 1 0.85 0.85v0a0.85 0.85 0 0 1 -0.85 0.85h-8.7a0.85 0.85 0 0 1 -0.85 -0.85v0a0.85 0.85 0 0 1 0.85 -0.85z', 'w'], ['M8.25 10.8h5.3a0.85 0.85 0 0 1 0.85 0.85v0a0.85 0.85 0 0 1 -0.85 0.85h-5.3a0.85 0.85 0 0 1 -0.85 -0.85v0a0.85 0.85 0 0 1 0.85 -0.85z', 'w'], ['M8.8 15.2h6.4a0.8 0.8 0 0 1 0.8 0.8v1.7a0.8 0.8 0 0 1 -0.8 0.8h-6.4a0.8 0.8 0 0 1 -0.8 -0.8v-1.7a0.8 0.8 0 0 1 0.8 -0.8z', 'b']],
  bed: [['M2.8 4.8h0.2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-0.2a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1z', 'k'], ['M4.6 15h16.6a1 1 0 0 1 1 1v1.4a1 1 0 0 1 -1 1h-16.6a1 1 0 0 1 -1 -1v-1.4a1 1 0 0 1 1 -1z', 'k'], ['M5.8 10.4h14.4a1.8 1.8 0 0 1 1.8 1.8v1.8a1.8 1.8 0 0 1 -1.8 1.8h-14.4a1.8 1.8 0 0 1 -1.8 -1.8v-1.8a1.8 1.8 0 0 1 1.8 -1.8z'], ['M7 7.8h2.2a1.6 1.6 0 0 1 1.6 1.6v0a1.6 1.6 0 0 1 -1.6 1.6h-2.2a1.6 1.6 0 0 1 -1.6 -1.6v0a1.6 1.6 0 0 1 1.6 -1.6z', 'w'], ['M20.8 18.4h0.6a0.8 0.8 0 0 1 0.8 0.8v1.4a0.8 0.8 0 0 1 -0.8 0.8h-0.6a0.8 0.8 0 0 1 -0.8 -0.8v-1.4a0.8 0.8 0 0 1 0.8 -0.8z', 'k']],
  sofa: [['M7.6 5.5h8.8a2.6 2.6 0 0 1 2.6 2.6v2.8a2.6 2.6 0 0 1 -2.6 2.6h-8.8a2.6 2.6 0 0 1 -2.6 -2.6v-2.8a2.6 2.6 0 0 1 2.6 -2.6z'], ['M5.2 11h13.6a2 2 0 0 1 2 2v2.6a2 2 0 0 1 -2 2h-13.6a2 2 0 0 1 -2 -2v-2.6a2 2 0 0 1 2 -2z'], ['M4 9h0a2.2 2.2 0 0 1 2.2 2.2v5.2a2.2 2.2 0 0 1 -2.2 2.2h0a2.2 2.2 0 0 1 -2.2 -2.2v-5.2a2.2 2.2 0 0 1 2.2 -2.2z', 'k'], ['M20 9h0a2.2 2.2 0 0 1 2.2 2.2v5.2a2.2 2.2 0 0 1 -2.2 2.2h0a2.2 2.2 0 0 1 -2.2 -2.2v-5.2a2.2 2.2 0 0 1 2.2 -2.2z', 'k'], ['M12 11.6h0a0.5 0.5 0 0 1 0.5 0.5v4.2a0.5 0.5 0 0 1 -0.5 0.5h0a0.5 0.5 0 0 1 -0.5 -0.5v-4.2a0.5 0.5 0 0 1 0.5 -0.5z', 'b'], ['M5.6 18.4h0.5a0.6 0.6 0 0 1 0.6 0.6v1.6a0.6 0.6 0 0 1 -0.6 0.6h-0.5a0.6 0.6 0 0 1 -0.6 -0.6v-1.6a0.6 0.6 0 0 1 0.6 -0.6z', 'k'], ['M17.9 18.4h0.5a0.6 0.6 0 0 1 0.6 0.6v1.6a0.6 0.6 0 0 1 -0.6 0.6h-0.5a0.6 0.6 0 0 1 -0.6 -0.6v-1.6a0.6 0.6 0 0 1 0.6 -0.6z', 'k']],
  bath: [['M2.8 12h18.4v2.4a5.2 5.2 0 0 1-5.2 5.2H8a5.2 5.2 0 0 1-5.2-5.2z'], ['M2.9 10.6h18.2a1.1 1.1 0 0 1 1.1 1.1v0a1.1 1.1 0 0 1 -1.1 1.1h-18.2a1.1 1.1 0 0 1 -1.1 -1.1v0a1.1 1.1 0 0 1 1.1 -1.1z', 'k'], ['M6 4.5h0.1a0.7 0.7 0 0 1 0.7 0.7v5.6a0.7 0.7 0 0 1 -0.7 0.7h-0.1a0.7 0.7 0 0 1 -0.7 -0.7v-5.6a0.7 0.7 0 0 1 0.7 -0.7z', 'k'], ['M6 4.5h4a0.7 0.7 0 0 1 0.7 0.7v0.1a0.7 0.7 0 0 1 -0.7 0.7h-4a0.7 0.7 0 0 1 -0.7 -0.7v-0.1a0.7 0.7 0 0 1 0.7 -0.7z', 'k'], ['M9.15 8.6a0.85 0.85 0 1 0 1.7 0a0.85 0.85 0 1 0 -1.7 0z', 'b'], ['M6 19.4h0.6a0.8 0.8 0 0 1 0.8 0.8v0.8a0.8 0.8 0 0 1 -0.8 0.8h-0.6a0.8 0.8 0 0 1 -0.8 -0.8v-0.8a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M17.4 19.4h0.6a0.8 0.8 0 0 1 0.8 0.8v0.8a0.8 0.8 0 0 1 -0.8 0.8h-0.6a0.8 0.8 0 0 1 -0.8 -0.8v-0.8a0.8 0.8 0 0 1 0.8 -0.8z', 'k']],
  garden: [['M11.6 13h0.8a0.8 0.8 0 0 1 0.8 0.8v6.9a0.8 0.8 0 0 1 -0.8 0.8h-0.8a0.8 0.8 0 0 1 -0.8 -0.8v-6.9a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M6 8.2a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z'], ['M4.2 12a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0z'], ['M12.6 12a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0z'], ['M8.1 6.6a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z', 'w']],
  cap: [['M12 4L22.6 9L12 14L1.4 9z'], ['M6 11.9v4.2c0 1.7 2.7 3.2 6 3.2s6-1.5 6-3.2v-4.2l-6 2.9z', 'k'], ['M20.45 9.4L20.45 15L21.55 15L21.55 9.4z', 'k'], ['M19.7 16.2a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z', 'k']],
  openbook: [['M12 6.6C10 5 7 4.6 2.8 5v13.4c4.2-.4 7.2.1 9.2 1.6z'], ['M12 6.6c2-1.6 5-2 9.2-1.6v13.4c-4.2-.4-7.2.1-9.2 1.6z', 'k'], ['M11.5 6.6h1v13.4h-1z', 'w']],
  blackboard: [['M3.8 3.6h16.4a1.3 1.3 0 0 1 1.3 1.3v11.2a1.3 1.3 0 0 1 -1.3 1.3h-16.4a1.3 1.3 0 0 1 -1.3 -1.3v-11.2a1.3 1.3 0 0 1 1.3 -1.3z', 'k'], ['M4.7 5.1h14.6a0.7 0.7 0 0 1 0.7 0.7v9.4a0.7 0.7 0 0 1 -0.7 0.7h-14.6a0.7 0.7 0 0 1 -0.7 -0.7v-9.4a0.7 0.7 0 0 1 0.7 -0.7z'], ['M6.4 9.6L12 9.6L12 8.4L6.4 8.4z', 'w'], ['M6.4 12.8L15 12.8L15 11.6L6.4 11.6z', 'w'], ['M4.5 17.4h15a0.9 0.9 0 0 1 0.9 0.9v0a0.9 0.9 0 0 1 -0.9 0.9h-15a0.9 0.9 0 0 1 -0.9 -0.9v0a0.9 0.9 0 0 1 0.9 -0.9z', 'k'], ['M7.4 18.75L6 22.15L7.2 22.65L8.6 19.25z', 'k'], ['M15.4 19.25L16.8 22.65L18 22.15L16.6 18.75z', 'k']],
  backpack: [['M9.2 7h5.6a4.2 4.2 0 0 1 4.2 4.2v6.4a4.2 4.2 0 0 1 -4.2 4.2h-5.6a4.2 4.2 0 0 1 -4.2 -4.2v-6.4a4.2 4.2 0 0 1 4.2 -4.2z'], ['M8.6 7V5.6a3.4 3.4 0 0 1 6.8 0V7h-1.6V5.6a1.8 1.8 0 0 0-3.6 0V7z', 'k'], ['M10 13.2h4a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-2a2 2 0 0 1 2 -2z', 'k'], ['M9 11h6a0.6 0.6 0 0 1 0.6 0.6v0a0.6 0.6 0 0 1 -0.6 0.6h-6a0.6 0.6 0 0 1 -0.6 -0.6v0a0.6 0.6 0 0 1 0.6 -0.6z', 'w']],
  atom: [['M9.9 12a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0z'], ['M22.2 12L22.07 12.66L21.7 13.3L21.09 13.91L20.25 14.47L19.21 14.97L18 15.4L16.63 15.74L15.15 15.99L13.6 16.15L12 16.2L10.4 16.15L8.85 15.99L7.37 15.74L6 15.4L4.79 14.97L3.75 14.47L2.91 13.91L2.3 13.3L1.93 12.66L1.8 12L1.93 11.34L2.3 10.7L2.91 10.09L3.75 9.53L4.79 9.03L6 8.6L7.37 8.26L8.85 8.01L10.4 7.85L12 7.8L13.6 7.85L15.15 8.01L16.63 8.26L18 8.6L19.21 9.03L20.25 9.53L21.09 10.09L21.7 10.7L22.07 11.34zM20.9 12L20.79 12.45L20.46 12.9L19.93 13.32L19.2 13.7L18.29 14.05L17.23 14.35L16.04 14.58L14.75 14.76L13.39 14.86L12 14.9L10.61 14.86L9.25 14.76L7.96 14.58L6.77 14.35L5.71 14.05L4.8 13.7L4.07 13.32L3.54 12.9L3.21 12.45L3.1 12L3.21 11.55L3.54 11.1L4.07 10.68L4.8 10.3L5.71 9.95L6.77 9.65L7.96 9.42L9.25 9.24L10.61 9.14L12 9.1L13.39 9.14L14.75 9.24L16.04 9.42L17.23 9.65L18.29 9.95L19.2 10.3L19.93 10.68L20.46 11.1L20.79 11.55z'], ['M17.1 20.83L16.47 21.05L15.73 21.05L14.89 20.82L13.99 20.38L13.03 19.73L12.06 18.89L11.07 17.88L10.12 16.73L9.21 15.46L8.36 14.1L7.61 12.69L6.96 11.27L6.44 9.86L6.06 8.51L5.82 7.24L5.74 6.09L5.8 5.08L6.03 4.25L6.39 3.6L6.9 3.17L7.53 2.95L8.27 2.95L9.11 3.18L10.01 3.62L10.97 4.27L11.94 5.11L12.93 6.12L13.88 7.27L14.79 8.54L15.64 9.9L16.39 11.31L17.04 12.73L17.56 14.14L17.94 15.49L18.18 16.76L18.26 17.91L18.2 18.92L17.97 19.75L17.61 20.4zM16.45 19.71L16 19.84L15.46 19.78L14.82 19.53L14.12 19.09L13.37 18.48L12.58 17.7L11.78 16.79L10.99 15.76L10.22 14.64L9.49 13.45L8.82 12.23L8.24 11L7.74 9.79L7.35 8.64L7.08 7.58L6.92 6.62L6.89 5.79L6.99 5.12L7.21 4.61L7.55 4.29L8 4.16L8.54 4.22L9.18 4.47L9.88 4.91L10.63 5.52L11.42 6.3L12.22 7.21L13.01 8.24L13.78 9.36L14.51 10.55L15.18 11.77L15.76 13L16.26 14.21L16.65 15.36L16.92 16.42L17.08 17.38L17.11 18.21L17.01 18.88L16.79 19.39z'], ['M6.9 20.83L6.39 20.4L6.03 19.75L5.8 18.92L5.74 17.91L5.82 16.76L6.06 15.49L6.44 14.14L6.96 12.73L7.61 11.31L8.36 9.9L9.21 8.54L10.12 7.27L11.07 6.12L12.06 5.11L13.03 4.27L13.99 3.62L14.89 3.18L15.73 2.95L16.47 2.95L17.1 3.17L17.61 3.6L17.97 4.25L18.2 5.08L18.26 6.09L18.18 7.24L17.94 8.51L17.56 9.86L17.04 11.27L16.39 12.69L15.64 14.1L14.79 15.46L13.88 16.73L12.93 17.88L11.94 18.89L10.97 19.73L10.01 20.38L9.11 20.82L8.27 21.05L7.53 21.05zM7.55 19.71L7.21 19.39L6.99 18.88L6.89 18.21L6.92 17.38L7.08 16.42L7.35 15.36L7.74 14.21L8.24 13L8.82 11.77L9.49 10.55L10.22 9.36L10.99 8.24L11.78 7.21L12.58 6.3L13.37 5.52L14.12 4.91L14.82 4.47L15.46 4.22L16 4.16L16.45 4.29L16.79 4.61L17.01 5.12L17.11 5.79L17.08 6.62L16.92 7.58L16.65 8.64L16.26 9.79L15.76 11L15.18 12.23L14.51 13.45L13.78 14.64L13.01 15.76L12.22 16.79L11.42 17.7L10.63 18.48L9.88 19.09L9.18 19.53L8.54 19.78L8 19.84z']],
  ruler: [['M17.98 4.16L18.23 4.05L18.5 3.98L18.77 3.97L19.04 4.02L19.3 4.12L19.53 4.26L19.73 4.45L19.89 4.67L22.29 8.83L22.41 9.08L22.47 9.35L22.48 9.62L22.43 9.89L22.34 10.15L22.19 10.38L22 10.58L21.78 10.74L6.02 19.84L5.77 19.95L5.5 20.02L5.23 20.03L4.96 19.98L4.7 19.88L4.47 19.74L4.27 19.55L4.11 19.33L1.71 15.17L1.59 14.92L1.53 14.65L1.52 14.38L1.57 14.11L1.66 13.85L1.81 13.62L2 13.42L2.22 13.26z'], ['M4.04 12.21L4.9 11.71L6.3 14.13L5.44 14.63z', 'w'], ['M6.98 10.51L7.85 10.01L8.85 11.74L7.98 12.24z', 'w'], ['M9.93 8.81L10.79 8.31L12.19 10.73L11.33 11.23z', 'w'], ['M12.87 7.11L13.74 6.61L14.74 8.34L13.87 8.84z', 'w'], ['M15.82 5.41L16.68 4.91L18.08 7.33L17.22 7.83z', 'w']],
  notebook: [['M7 2.4h10.4a2 2 0 0 1 2 2v15.2a2 2 0 0 1 -2 2h-10.4a2 2 0 0 1 -2 -2v-15.2a2 2 0 0 1 2 -2z'], ['M4.25 5.2h2.5a0.85 0.85 0 0 1 0.85 0.85v0a0.85 0.85 0 0 1 -0.85 0.85h-2.5a0.85 0.85 0 0 1 -0.85 -0.85v0a0.85 0.85 0 0 1 0.85 -0.85z', 'k'], ['M4.25 9.2h2.5a0.85 0.85 0 0 1 0.85 0.85v0a0.85 0.85 0 0 1 -0.85 0.85h-2.5a0.85 0.85 0 0 1 -0.85 -0.85v0a0.85 0.85 0 0 1 0.85 -0.85z', 'k'], ['M4.25 13.2h2.5a0.85 0.85 0 0 1 0.85 0.85v0a0.85 0.85 0 0 1 -0.85 0.85h-2.5a0.85 0.85 0 0 1 -0.85 -0.85v0a0.85 0.85 0 0 1 0.85 -0.85z', 'k'], ['M4.25 17.2h2.5a0.85 0.85 0 0 1 0.85 0.85v0a0.85 0.85 0 0 1 -0.85 0.85h-2.5a0.85 0.85 0 0 1 -0.85 -0.85v0a0.85 0.85 0 0 1 0.85 -0.85z', 'k'], ['M10.8 6h5a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-5a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z', 'w'], ['M10.05 13h6.5a0.65 0.65 0 0 1 0.65 0.65v0a0.65 0.65 0 0 1 -0.65 0.65h-6.5a0.65 0.65 0 0 1 -0.65 -0.65v0a0.65 0.65 0 0 1 0.65 -0.65z', 'w'], ['M10.05 16h4.3a0.65 0.65 0 0 1 0.65 0.65v0a0.65 0.65 0 0 1 -0.65 0.65h-4.3a0.65 0.65 0 0 1 -0.65 -0.65v0a0.65 0.65 0 0 1 0.65 -0.65z', 'w']],
  pen: [['M15.2 3.6L20.4 8.8L9 20.2L3.8 15z'], ['M3.8 15L9 20.2L2.4 21.6z', 'k'], ['M15.2 3.6L16.6 2.2L21.8 7.4L20.4 8.8z', 'b']],
  medkit: [['M5.4 7h13.2a2.6 2.6 0 0 1 2.6 2.6v8.6a2.6 2.6 0 0 1 -2.6 2.6h-13.2a2.6 2.6 0 0 1 -2.6 -2.6v-8.6a2.6 2.6 0 0 1 2.6 -2.6z'], ['M8.6 7V5.4a1.8 1.8 0 0 1 1.8-1.8h3.2a1.8 1.8 0 0 1 1.8 1.8V7h-1.6V5.4a.2.2 0 0 0-.2-.2h-3.2a.2.2 0 0 0-.2.2V7z', 'k'], ['M11.3 9.8h1.4a0.5 0.5 0 0 1 0.5 0.5v7.2a0.5 0.5 0 0 1 -0.5 0.5h-1.4a0.5 0.5 0 0 1 -0.5 -0.5v-7.2a0.5 0.5 0 0 1 0.5 -0.5z', 'w'], ['M8.4 12.7h7.2a0.5 0.5 0 0 1 0.5 0.5v1.4a0.5 0.5 0 0 1 -0.5 0.5h-7.2a0.5 0.5 0 0 1 -0.5 -0.5v-1.4a0.5 0.5 0 0 1 0.5 -0.5z', 'w']],
  pill: [['M9.17 9.17L5.28 13.06L4.65 13.89L4.25 14.85L4.11 15.89L4.25 16.92L4.65 17.89L5.28 18.72L6.11 19.35L7.08 19.75L8.11 19.89L9.15 19.75L10.11 19.35L10.94 18.72L14.83 14.83z'], ['M9.17 9.17L13.06 5.28L13.89 4.65L14.85 4.25L15.89 4.11L16.92 4.25L17.89 4.65L18.72 5.28L19.35 6.11L19.75 7.08L19.89 8.11L19.75 9.15L19.35 10.11L18.72 10.94L14.83 14.83z', 'k'], ['M12 12L12 12L12 12L12 12z', 'w']],
  syringe: [['M4.58 18.72L6.7 16.6L7.4 17.3L5.28 19.42z', 'k'], ['M4.43 15.04L5.35 14.12L9.88 18.65L8.96 19.57z', 'k'], ['M13.48 6.7L13.67 6.55L13.87 6.44L14.1 6.37L14.33 6.35L14.57 6.37L14.79 6.44L15 6.55L15.18 6.7L17.3 8.82L17.45 9L17.56 9.21L17.63 9.43L17.65 9.67L17.63 9.9L17.56 10.13L17.45 10.33L17.3 10.52L10.52 17.3L10.33 17.45L10.13 17.56L9.9 17.63L9.67 17.65L9.43 17.63L9.21 17.56L9 17.45L8.82 17.3L6.7 15.18L6.55 15L6.44 14.79L6.37 14.57L6.35 14.33L6.37 14.1L6.44 13.87L6.55 13.67L6.7 13.48z'], ['M12.99 9.17L13.11 9.07L13.25 9L13.4 8.95L13.56 8.94L13.71 8.95L13.86 9L14 9.07L14.12 9.17L14.83 9.88L14.93 10L15 10.14L15.05 10.29L15.06 10.44L15.05 10.6L15 10.75L14.93 10.89L14.83 11.01L11.01 14.83L10.89 14.93L10.75 15L10.6 15.05L10.44 15.06L10.29 15.05L10.14 15L10 14.93L9.88 14.83L9.17 14.12L9.07 14L9 13.86L8.95 13.71L8.94 13.56L8.95 13.4L9 13.25L9.07 13.11L9.17 12.99z', 'w'], ['M14.97 7.05L16.38 5.64L18.36 7.62L16.95 9.03z', 'k'], ['M17.06 6.31L20.31 3.06L20.94 3.69L17.69 6.94z', 'k']],
  pulse: [['M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z'], ['M4.8 12.3L8.6 12.3L8.6 10.9L4.8 10.9z', 'w'], ['M9.24 11.88L10.84 8.28L9.56 7.72L7.96 11.32z', 'w'], ['M9.53 8.19L11.53 15.19L12.87 14.81L10.87 7.81z', 'w'], ['M12.83 15.3L14.43 11.9L13.17 11.3L11.57 14.7z', 'w'], ['M13.8 12.3L19.2 12.3L19.2 10.9L13.8 10.9z', 'w']],
  tooth: [['M7.6 2.6c-3 0-5.1 2.3-5.1 5.2 0 2 .8 3.5 1.4 5.2.7 2 .8 4.6 1.5 6.7.3 1.1 1 1.8 1.9 1.8 1.1 0 1.5-1 1.9-2.6.4-1.5.8-2.6 1.8-2.6s1.4 1.1 1.8 2.6c.4 1.6.8 2.6 1.9 2.6.9 0 1.6-.7 1.9-1.8.7-2.1.8-4.7 1.5-6.7.6-1.7 1.4-3.2 1.4-5.2 0-2.9-2.1-5.2-5.1-5.2-1.7 0-2.9.7-4.4.7S9.3 2.6 7.6 2.6z']],
  drop: [['M12 2.4c-3.3 4.3-6.6 8-6.6 11.7a6.6 6.6 0 0 0 13.2 0C18.6 10.4 15.3 6.7 12 2.4z'], ['M10.23 14.78L10.11 15.07L9.97 15.34L9.81 15.59L9.63 15.81L9.45 15.99L9.25 16.14L9.06 16.25L8.87 16.3L8.69 16.32L8.52 16.28L8.36 16.2L8.23 16.07L8.12 15.9L8.04 15.7L7.99 15.46L7.96 15.2L7.97 14.92L8.01 14.62L8.07 14.32L8.17 14.02L8.29 13.73L8.43 13.46L8.59 13.21L8.77 12.99L8.95 12.81L9.15 12.66L9.34 12.55L9.53 12.5L9.71 12.48L9.88 12.52L10.04 12.6L10.17 12.73L10.28 12.9L10.36 13.1L10.41 13.34L10.44 13.6L10.43 13.88L10.39 14.18L10.33 14.48z', 'w']],
  hospital: [['M5.4 5.5h13.2a1.6 1.6 0 0 1 1.6 1.6v12.8a1.6 1.6 0 0 1 -1.6 1.6h-13.2a1.6 1.6 0 0 1 -1.6 -1.6v-12.8a1.6 1.6 0 0 1 1.6 -1.6z'], ['M11.3 8h1.4a0.5 0.5 0 0 1 0.5 0.5v6.6a0.5 0.5 0 0 1 -0.5 0.5h-1.4a0.5 0.5 0 0 1 -0.5 -0.5v-6.6a0.5 0.5 0 0 1 0.5 -0.5z', 'w'], ['M8.7 10.6h6.6a0.5 0.5 0 0 1 0.5 0.5v1.4a0.5 0.5 0 0 1 -0.5 0.5h-6.6a0.5 0.5 0 0 1 -0.5 -0.5v-1.4a0.5 0.5 0 0 1 0.5 -0.5z', 'w'], ['M10.3 17h3.4a0.5 0.5 0 0 1 0.5 0.5v3.5a0.5 0.5 0 0 1 -0.5 0.5h-3.4a0.5 0.5 0 0 1 -0.5 -0.5v-3.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M9.2 2.6h5.6a1.2 1.2 0 0 1 1.2 1.2v0.4a1.2 1.2 0 0 1 -1.2 1.2h-5.6a1.2 1.2 0 0 1 -1.2 -1.2v-0.4a1.2 1.2 0 0 1 1.2 -1.2z', 'k']],
  bandage: [['M14.19 3.87L14.68 3.47L15.23 3.17L15.83 2.99L16.45 2.93L17.08 2.99L17.68 3.17L18.23 3.47L18.72 3.87L20.13 5.28L20.53 5.77L20.83 6.32L21.01 6.92L21.07 7.55L21.01 8.17L20.83 8.77L20.53 9.32L20.13 9.81L9.81 20.13L9.32 20.53L8.77 20.83L8.17 21.01L7.55 21.07L6.92 21.01L6.32 20.83L5.77 20.53L5.28 20.13L3.87 18.72L3.47 18.23L3.17 17.68L2.99 17.08L2.93 16.45L2.99 15.83L3.17 15.23L3.47 14.68L3.87 14.19z'], ['M11.72 6.34L11.72 6.34L11.72 6.34L11.72 6.34L11.72 6.34L11.72 6.34L11.72 6.34L11.72 6.34L11.72 6.34L17.66 12.28L17.66 12.28L17.66 12.28L17.66 12.28L17.66 12.28L17.66 12.28L17.66 12.28L17.66 12.28L17.66 12.28L12.28 17.66L12.28 17.66L12.28 17.66L12.28 17.66L12.28 17.66L12.28 17.66L12.28 17.66L12.28 17.66L12.28 17.66L6.34 11.72L6.34 11.72L6.34 11.72L6.34 11.72L6.34 11.72L6.34 11.72L6.34 11.72L6.34 11.72L6.34 11.72z', 'b'], ['M9.9 10.6a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0z', 'k'], ['M12.7 13.4a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0z', 'k'], ['M9.9 13.4a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0z', 'k'], ['M12.7 10.6a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0z', 'k']],
  soccer: [['M2.4 12a9.6 9.6 0 1 0 19.2 0a9.6 9.6 0 1 0 -19.2 0z'], ['M12 8.8L15.04 11.01L13.88 14.59L10.12 14.59L8.96 11.01z', 'w'], ['M12.55 8.8L12.55 4.4L11.45 4.4L11.45 8.8z', 'w'], ['M15.21 11.53L19.4 10.17L19.06 9.13L14.87 10.49z', 'w'], ['M13.44 14.91L16.02 18.47L16.91 17.83L14.33 14.27z', 'w'], ['M9.67 14.27L7.09 17.83L7.98 18.47L10.56 14.91z', 'w'], ['M9.13 10.49L4.94 9.13L4.6 10.17L8.79 11.53z', 'w']],
  basketball: [['M2.4 12a9.6 9.6 0 1 0 19.2 0a9.6 9.6 0 1 0 -19.2 0z'], ['M11.4 2.4h1.2v19.2h-1.2z', 'k'], ['M2.4 11.4h19.2v1.2h-19.2z', 'k'], ['M5.85 5.54L6.32 5.94L6.76 6.37L7.17 6.84L7.54 7.34L7.88 7.86L8.17 8.41L8.42 8.97L8.63 9.56L8.79 10.16L8.91 10.76L8.98 11.38L9 12L8.98 12.62L8.91 13.24L8.79 13.84L8.63 14.44L8.42 15.03L8.17 15.59L7.88 16.14L7.54 16.66L7.17 17.16L6.76 17.63L6.32 18.06L5.85 18.46L5.11 17.52L5.51 17.17L5.89 16.8L6.24 16.41L6.56 15.98L6.84 15.54L7.09 15.07L7.31 14.58L7.48 14.09L7.62 13.57L7.72 13.05L7.78 12.53L7.8 12L7.78 11.47L7.72 10.95L7.62 10.43L7.48 9.91L7.31 9.42L7.09 8.93L6.84 8.46L6.56 8.02L6.24 7.59L5.89 7.2L5.51 6.83L5.11 6.48z', 'k'], ['M18.15 18.46L17.68 18.06L17.24 17.63L16.83 17.16L16.46 16.66L16.12 16.14L15.83 15.59L15.58 15.03L15.37 14.44L15.21 13.84L15.09 13.24L15.02 12.62L15 12L15.02 11.38L15.09 10.76L15.21 10.16L15.37 9.56L15.58 8.97L15.83 8.41L16.12 7.86L16.46 7.34L16.83 6.84L17.24 6.37L17.68 5.94L18.15 5.54L18.89 6.48L18.49 6.83L18.11 7.2L17.76 7.59L17.44 8.02L17.16 8.46L16.91 8.93L16.69 9.42L16.52 9.91L16.38 10.43L16.28 10.95L16.22 11.47L16.2 12L16.22 12.53L16.28 13.05L16.38 13.57L16.52 14.09L16.69 14.58L16.91 15.07L17.16 15.54L17.44 15.98L17.76 16.41L18.11 16.8L18.49 17.17L18.89 17.52z', 'k']],
  dumbbell: [['M7.6 11h8.8a1 1 0 0 1 1 1v0a1 1 0 0 1 -1 1h-8.8a1 1 0 0 1 -1 -1v0a1 1 0 0 1 1 -1z', 'k'], ['M4.9 6.4h0.6a1.5 1.5 0 0 1 1.5 1.5v8.2a1.5 1.5 0 0 1 -1.5 1.5h-0.6a1.5 1.5 0 0 1 -1.5 -1.5v-8.2a1.5 1.5 0 0 1 1.5 -1.5z'], ['M18.5 6.4h0.6a1.5 1.5 0 0 1 1.5 1.5v8.2a1.5 1.5 0 0 1 -1.5 1.5h-0.6a1.5 1.5 0 0 1 -1.5 -1.5v-8.2a1.5 1.5 0 0 1 1.5 -1.5z'], ['M2.4 9h0a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h0a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1z', 'k'], ['M21.6 9h0a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h0a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1z', 'k']],
  stopwatch: [['M3.8 13.6a8.2 8.2 0 1 0 16.4 0a8.2 8.2 0 1 0 -16.4 0zM5.8 13.6a6.2 6.2 0 1 0 12.4 0a6.2 6.2 0 1 0 -12.4 0z'], ['M11.2 1.8h1.6a0.8 0.8 0 0 1 0.8 0.8v0.6a0.8 0.8 0 0 1 -0.8 0.8h-1.6a0.8 0.8 0 0 1 -0.8 -0.8v-0.6a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M11.2 3.8h1.6v2.8h-1.6z', 'k'], ['M12.8 13.6L12.8 8.6L11.2 8.6L11.2 13.6z', 'k'], ['M11.66 14.21L15.26 16.21L15.94 14.99L12.34 12.99z', 'k'], ['M10.5 13.6a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z', 'k'], ['M18.85 7.09L20.45 5.59L19.15 4.21L17.55 5.71z', 'k']],
  target: [['M2.4 12a9.6 9.6 0 1 0 19.2 0a9.6 9.6 0 1 0 -19.2 0zM4.6 12a7.4 7.4 0 1 0 14.8 0a7.4 7.4 0 1 0 -14.8 0z'], ['M6.2 12a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0 -11.6 0zM8.4 12a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0z'], ['M9.9 12a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0z'], ['M12.46 12.46L20.86 4.06L19.94 3.14L11.54 11.54z', 'k'], ['M18.6 5.2L19.2 1.8L22.4 4.8z', 'k']],
  whistle: [['M8.6 14a5.6 5.6 0 1 0 11.2 0a5.6 5.6 0 1 0 -11.2 0z'], ['M4 9.6h8a1.6 1.6 0 0 1 1.6 1.6v1.8a1.6 1.6 0 0 1 -1.6 1.6h-8a1.6 1.6 0 0 1 -1.6 -1.6v-1.8a1.6 1.6 0 0 1 1.6 -1.6z'], ['M12.2 14a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z', 'w'], ['M15.5 7.4a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0zM16.6 7.4a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0z', 'k']],
  finishflag: [['M4.9 2.4h0.1a0.9 0.9 0 0 1 0.9 0.9v17.6a0.9 0.9 0 0 1 -0.9 0.9h-0.1a0.9 0.9 0 0 1 -0.9 -0.9v-17.6a0.9 0.9 0 0 1 0.9 -0.9z', 'k'], ['M5.9 3.2h3.6v3.2h-3.6z'], ['M9.5 3.2h3.6v3.2h-3.6z', 'k'], ['M13.1 3.2h3.6v3.2h-3.6z'], ['M16.7 3.2h3.6v3.2h-3.6z', 'k'], ['M5.9 6.4h3.6v3.2h-3.6z', 'k'], ['M9.5 6.4h3.6v3.2h-3.6z'], ['M13.1 6.4h3.6v3.2h-3.6z', 'k'], ['M16.7 6.4h3.6v3.2h-3.6z'], ['M5.9 9.6h3.6v3.2h-3.6z'], ['M9.5 9.6h3.6v3.2h-3.6z', 'k'], ['M13.1 9.6h3.6v3.2h-3.6z'], ['M16.7 9.6h3.6v3.2h-3.6z', 'k']],
  racket: [['M13.08 5.72L13.85 6.59L14.51 7.52L15.05 8.5L15.45 9.5L15.7 10.5L15.79 11.47L15.73 12.39L15.51 13.24L15.14 13.99L14.63 14.63L13.99 15.14L13.24 15.51L12.39 15.73L11.47 15.79L10.5 15.7L9.5 15.45L8.5 15.05L7.52 14.51L6.59 13.85L5.72 13.08L4.95 12.21L4.29 11.28L3.75 10.3L3.35 9.3L3.1 8.3L3.01 7.33L3.07 6.41L3.29 5.56L3.66 4.81L4.17 4.17L4.81 3.66L5.56 3.29L6.41 3.07L7.33 3.01L8.3 3.1L9.3 3.35L10.3 3.75L11.28 4.29L12.21 4.95zM12.02 6.78L12.64 7.47L13.18 8.2L13.63 8.96L13.97 9.74L14.2 10.5L14.31 11.24L14.3 11.93L14.18 12.56L13.93 13.11L13.57 13.57L13.11 13.93L12.56 14.18L11.93 14.3L11.24 14.31L10.5 14.2L9.74 13.97L8.96 13.63L8.2 13.18L7.47 12.64L6.78 12.02L6.16 11.33L5.62 10.6L5.17 9.84L4.83 9.06L4.6 8.3L4.49 7.56L4.5 6.87L4.62 6.24L4.87 5.69L5.23 5.23L5.69 4.87L6.24 4.62L6.87 4.5L7.56 4.49L8.3 4.6L9.06 4.83L9.84 5.17L10.6 5.62L11.33 6.16z'], ['M6.48 7.12L11.68 12.32L12.32 11.68L7.12 6.48z', 'b'], ['M8.68 5.32L13.68 10.32L14.32 9.68L9.32 4.68z', 'b'], ['M4.68 9.32L9.68 14.32L10.32 13.68L5.32 8.68z', 'b'], ['M12.48 14.32L19.68 21.52L21.52 19.68L14.32 12.48z', 'k'], ['M16.9 5a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0z']],
  smartphone: [['M9 2h6a2.6 2.6 0 0 1 2.6 2.6v14.8a2.6 2.6 0 0 1 -2.6 2.6h-6a2.6 2.6 0 0 1 -2.6 -2.6v-14.8a2.6 2.6 0 0 1 2.6 -2.6z'], ['M8.8 4.6h6.4a0.8 0.8 0 0 1 0.8 0.8v11.8a0.8 0.8 0 0 1 -0.8 0.8h-6.4a0.8 0.8 0 0 1 -0.8 -0.8v-11.8a0.8 0.8 0 0 1 0.8 -0.8z', 'w'], ['M11.1 20.2a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0z', 'w']],
  monitor: [['M4.2 3.4h15.6a1.8 1.8 0 0 1 1.8 1.8v9.2a1.8 1.8 0 0 1 -1.8 1.8h-15.6a1.8 1.8 0 0 1 -1.8 -1.8v-9.2a1.8 1.8 0 0 1 1.8 -1.8z'], ['M4.8 5.2h14.4a0.6 0.6 0 0 1 0.6 0.6v8a0.6 0.6 0 0 1 -0.6 0.6h-14.4a0.6 0.6 0 0 1 -0.6 -0.6v-8a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M10.6 16.2h2.8v3.2h-2.8z', 'k'], ['M8 19.2h8a1 1 0 0 1 1 1v0a1 1 0 0 1 -1 1h-8a1 1 0 0 1 -1 -1v0a1 1 0 0 1 1 -1z', 'k']],
  chip: [['M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2z'], ['M10 9h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1z', 'w'], ['M8.7 2.8h0.5a0.5 0.5 0 0 1 0.5 0.5v2.2a0.5 0.5 0 0 1 -0.5 0.5h-0.5a0.5 0.5 0 0 1 -0.5 -0.5v-2.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M8.7 18h0.5a0.5 0.5 0 0 1 0.5 0.5v2.2a0.5 0.5 0 0 1 -0.5 0.5h-0.5a0.5 0.5 0 0 1 -0.5 -0.5v-2.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M3.3 8.2h2.2a0.5 0.5 0 0 1 0.5 0.5v0.5a0.5 0.5 0 0 1 -0.5 0.5h-2.2a0.5 0.5 0 0 1 -0.5 -0.5v-0.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M18.5 8.2h2.2a0.5 0.5 0 0 1 0.5 0.5v0.5a0.5 0.5 0 0 1 -0.5 0.5h-2.2a0.5 0.5 0 0 1 -0.5 -0.5v-0.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M11.8 2.8h0.5a0.5 0.5 0 0 1 0.5 0.5v2.2a0.5 0.5 0 0 1 -0.5 0.5h-0.5a0.5 0.5 0 0 1 -0.5 -0.5v-2.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M11.8 18h0.5a0.5 0.5 0 0 1 0.5 0.5v2.2a0.5 0.5 0 0 1 -0.5 0.5h-0.5a0.5 0.5 0 0 1 -0.5 -0.5v-2.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M3.3 11.3h2.2a0.5 0.5 0 0 1 0.5 0.5v0.5a0.5 0.5 0 0 1 -0.5 0.5h-2.2a0.5 0.5 0 0 1 -0.5 -0.5v-0.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M18.5 11.3h2.2a0.5 0.5 0 0 1 0.5 0.5v0.5a0.5 0.5 0 0 1 -0.5 0.5h-2.2a0.5 0.5 0 0 1 -0.5 -0.5v-0.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M14.9 2.8h0.5a0.5 0.5 0 0 1 0.5 0.5v2.2a0.5 0.5 0 0 1 -0.5 0.5h-0.5a0.5 0.5 0 0 1 -0.5 -0.5v-2.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M14.9 18h0.5a0.5 0.5 0 0 1 0.5 0.5v2.2a0.5 0.5 0 0 1 -0.5 0.5h-0.5a0.5 0.5 0 0 1 -0.5 -0.5v-2.2a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M3.3 14.4h2.2a0.5 0.5 0 0 1 0.5 0.5v0.5a0.5 0.5 0 0 1 -0.5 0.5h-2.2a0.5 0.5 0 0 1 -0.5 -0.5v-0.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M18.5 14.4h2.2a0.5 0.5 0 0 1 0.5 0.5v0.5a0.5 0.5 0 0 1 -0.5 0.5h-2.2a0.5 0.5 0 0 1 -0.5 -0.5v-0.5a0.5 0.5 0 0 1 0.5 -0.5z', 'k']],
  gear: [['M19.39 10.23L21.88 10.44L21.88 13.56L19.39 13.77L18.48 15.97L20.09 17.88L17.88 20.09L15.97 18.48L13.77 19.39L13.56 21.88L10.44 21.88L10.23 19.39L8.03 18.48L6.12 20.09L3.91 17.88L5.52 15.97L4.61 13.77L2.12 13.56L2.12 10.44L4.61 10.23L5.52 8.03L3.91 6.12L6.12 3.91L8.03 5.52L10.23 4.61L10.44 2.12L13.56 2.12L13.77 4.61L15.97 5.52L17.88 3.91L20.09 6.12L18.48 8.03zM8.7 12a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0 -6.6 0z']],
  shield: [['M12 2.4L4.6 5.4v6c0 4.7 3.1 8.9 7.4 10 4.3-1.1 7.4-5.3 7.4-10v-6z'], ['M7.76 12.64L10.26 15.14L11.54 13.86L9.04 11.36z', 'w'], ['M11.56 15.11L16.46 9.81L15.14 8.59L10.24 13.89z', 'w']],
  server: [['M6 2.6h12a2.4 2.4 0 0 1 2.4 2.4v0.6a2.4 2.4 0 0 1 -2.4 2.4h-12a2.4 2.4 0 0 1 -2.4 -2.4v-0.6a2.4 2.4 0 0 1 2.4 -2.4z'], ['M6 9.3h12a2.4 2.4 0 0 1 2.4 2.4v0.6a2.4 2.4 0 0 1 -2.4 2.4h-12a2.4 2.4 0 0 1 -2.4 -2.4v-0.6a2.4 2.4 0 0 1 2.4 -2.4z'], ['M6 16h12a2.4 2.4 0 0 1 2.4 2.4v0.6a2.4 2.4 0 0 1 -2.4 2.4h-12a2.4 2.4 0 0 1 -2.4 -2.4v-0.6a2.4 2.4 0 0 1 2.4 -2.4z'], ['M6.45 5.3a0.95 0.95 0 1 0 1.9 0a0.95 0.95 0 1 0 -1.9 0z', 'w'], ['M6.45 12a0.95 0.95 0 1 0 1.9 0a0.95 0.95 0 1 0 -1.9 0z', 'w'], ['M6.45 18.7a0.95 0.95 0 1 0 1.9 0a0.95 0.95 0 1 0 -1.9 0z', 'w'], ['M12.7 4.6h4.2a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-4.2a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w'], ['M12.7 11.3h4.2a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-4.2a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w'], ['M12.7 18h4.2a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-4.2a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w']],
  headset: [['M2.4 12.4L2.48 11.15L2.73 9.92L3.13 8.73L3.69 7.6L4.38 6.56L5.21 5.61L6.16 4.78L7.2 4.09L8.33 3.53L9.52 3.13L10.75 2.88L12 2.8L13.25 2.88L14.48 3.13L15.67 3.53L16.8 4.09L17.84 4.78L18.79 5.61L19.62 6.56L20.31 7.6L20.87 8.73L21.27 9.92L21.52 11.15L21.6 12.4L19.7 12.4L19.63 11.39L19.44 10.41L19.11 9.45L18.67 8.55L18.11 7.71L17.44 6.96L16.69 6.29L15.85 5.73L14.95 5.29L13.99 4.96L13.01 4.77L12 4.7L10.99 4.77L10.01 4.96L9.05 5.29L8.15 5.73L7.31 6.29L6.56 6.96L5.89 7.71L5.33 8.55L4.89 9.45L4.56 10.41L4.37 11.39L4.3 12.4z'], ['M4.4 11.4h0.6a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-0.6a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z'], ['M19 11.4h0.6a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-0.6a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z'], ['M19.08 18.44L14.88 20.84L15.52 21.96L19.72 19.56z', 'k'], ['M13.1 21.4a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z', 'k']],
  battery: [['M4.4 7h13a2.2 2.2 0 0 1 2.2 2.2v5.6a2.2 2.2 0 0 1 -2.2 2.2h-13a2.2 2.2 0 0 1 -2.2 -2.2v-5.6a2.2 2.2 0 0 1 2.2 -2.2z'], ['M20.8 10h0a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h0a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z'], ['M5 9h8.8a0.8 0.8 0 0 1 0.8 0.8v4.4a0.8 0.8 0 0 1 -0.8 0.8h-8.8a0.8 0.8 0 0 1 -0.8 -0.8v-4.4a0.8 0.8 0 0 1 0.8 -0.8z', 'w'], ['M16 9h0.8a0.8 0.8 0 0 1 0.8 0.8v4.4a0.8 0.8 0 0 1 -0.8 0.8h-0.8a0.8 0.8 0 0 1 -0.8 -0.8v-4.4a0.8 0.8 0 0 1 0.8 -0.8z', 'b']],
  coin: [['M2.2 12a9.8 9.8 0 1 0 19.6 0a9.8 9.8 0 1 0 -19.6 0z'], ['M4.6 12a7.4 7.4 0 1 0 14.8 0a7.4 7.4 0 1 0 -14.8 0zM5.7 12a6.3 6.3 0 1 0 12.6 0a6.3 6.3 0 1 0 -12.6 0z', 'w'], ['M12 7.8L13.12 10.46L15.99 10.7L13.81 12.59L14.47 15.4L12 13.9L9.53 15.4L10.19 12.59L8.01 10.7L10.88 10.46z', 'w']],
  banknote: [['M3.6 5.8h16.8a1.8 1.8 0 0 1 1.8 1.8v8.8a1.8 1.8 0 0 1 -1.8 1.8h-16.8a1.8 1.8 0 0 1 -1.8 -1.8v-8.8a1.8 1.8 0 0 1 1.8 -1.8z'], ['M8.6 12a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0z', 'w'], ['M4.5 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z', 'w'], ['M17.3 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z', 'w'], ['M12 10.4h0a0.6 0.6 0 0 1 0.6 0.6v2a0.6 0.6 0 0 1 -0.6 0.6h0a0.6 0.6 0 0 1 -0.6 -0.6v-2a0.6 0.6 0 0 1 0.6 -0.6z']],
  wallet: [['M5.2 6.4h13.6a2.6 2.6 0 0 1 2.6 2.6v8.8a2.6 2.6 0 0 1 -2.6 2.6h-13.6a2.6 2.6 0 0 1 -2.6 -2.6v-8.8a2.6 2.6 0 0 1 2.6 -2.6z'], ['M4.6 3.8h11.2a1.6 1.6 0 0 1 1.6 1.6v1a1.6 1.6 0 0 1 -1.6 1.6h-11.2a1.6 1.6 0 0 1 -1.6 -1.6v-1a1.6 1.6 0 0 1 1.6 -1.6z', 'k'], ['M16.4 11.4h4a1.8 1.8 0 0 1 1.8 1.8v1.4a1.8 1.8 0 0 1 -1.8 1.8h-4a1.8 1.8 0 0 1 -1.8 -1.8v-1.4a1.8 1.8 0 0 1 1.8 -1.8z', 'k'], ['M16.95 13.9a1.05 1.05 0 1 0 2.1 0a1.05 1.05 0 1 0 -2.1 0z', 'w']],
  piggy: [['M19.6 13.2L19.5 14.2L19.2 15.18L18.71 16.11L18.03 16.96L17.2 17.73L16.22 18.38L15.12 18.9L13.93 19.29L12.68 19.52L11.4 19.6L10.12 19.52L8.87 19.29L7.68 18.9L6.58 18.38L5.6 17.73L4.77 16.96L4.09 16.11L3.6 15.18L3.3 14.2L3.2 13.2L3.3 12.2L3.6 11.22L4.09 10.29L4.77 9.44L5.6 8.67L6.58 8.02L7.68 7.5L8.87 7.11L10.12 6.88L11.4 6.8L12.68 6.88L13.93 7.11L15.12 7.5L16.22 8.02L17.2 8.67L18.03 9.44L18.71 10.29L19.2 11.22L19.5 12.2z'], ['M13.8 8.4L16.6 4.8L17.4 9.6z'], ['M20.1 11.4h0.6a1.5 1.5 0 0 1 1.5 1.5v1.4a1.5 1.5 0 0 1 -1.5 1.5h-0.6a1.5 1.5 0 0 1 -1.5 -1.5v-1.4a1.5 1.5 0 0 1 1.5 -1.5z', 'k'], ['M8.75 7.6h3.7a0.75 0.75 0 0 1 0.75 0.75v0a0.75 0.75 0 0 1 -0.75 0.75h-3.7a0.75 0.75 0 0 1 -0.75 -0.75v0a0.75 0.75 0 0 1 0.75 -0.75z', 'k'], ['M15.05 11.6a0.95 0.95 0 1 0 1.9 0a0.95 0.95 0 1 0 -1.9 0z', 'w'], ['M7.2 17.6h0.8a1 1 0 0 1 1 1v1.8a1 1 0 0 1 -1 1h-0.8a1 1 0 0 1 -1 -1v-1.8a1 1 0 0 1 1 -1z', 'k'], ['M15 17.6h0.8a1 1 0 0 1 1 1v1.8a1 1 0 0 1 -1 1h-0.8a1 1 0 0 1 -1 -1v-1.8a1 1 0 0 1 1 -1z', 'k'], ['M4.11 12.19L2.51 10.19L1.49 11.01L3.09 13.01z', 'k'], ['M8.4 3.6a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z', 'b']],
  bars: [['M3.8 13.6h2.4a1 1 0 0 1 1 1v5.8a1 1 0 0 1 -1 1h-2.4a1 1 0 0 1 -1 -1v-5.8a1 1 0 0 1 1 -1z', 'b'], ['M10.8 9.4h2.4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-2.4a1 1 0 0 1 -1 -1v-10a1 1 0 0 1 1 -1z'], ['M17.8 4.2h2.4a1 1 0 0 1 1 1v15.2a1 1 0 0 1 -1 1h-2.4a1 1 0 0 1 -1 -1v-15.2a1 1 0 0 1 1 -1z', 'k']],
  receipt: [['M5 2.4h14v19.2l-2.33-1.6L14.34 21.6 12 20l-2.34 1.6L7.33 20 5 21.6z'], ['M8.7 6.4h6.6a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-6.6a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w'], ['M8.7 9.8h6.6a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-6.6a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w'], ['M8.7 13.2h3.6a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-3.6a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w']],
  bank: [['M1.8 9.4L12 3L22.2 9.4z'], ['M4.4 10.8h2.6v7h-2.6z'], ['M8.7 10.8h2.6v7h-2.6z'], ['M13 10.8h2.6v7h-2.6z'], ['M17.3 10.8h2.6v7h-2.6z'], ['M3.8 18.8h16.4a1 1 0 0 1 1 1v0.8a1 1 0 0 1 -1 1h-16.4a1 1 0 0 1 -1 -1v-0.8a1 1 0 0 1 1 -1z', 'k']],
  calculator: [['M7 2.4h10a2.2 2.2 0 0 1 2.2 2.2v14.8a2.2 2.2 0 0 1 -2.2 2.2h-10a2.2 2.2 0 0 1 -2.2 -2.2v-14.8a2.2 2.2 0 0 1 2.2 -2.2z'], ['M7.8 4.6h8.4a0.8 0.8 0 0 1 0.8 0.8v2.6a0.8 0.8 0 0 1 -0.8 0.8h-8.4a0.8 0.8 0 0 1 -0.8 -0.8v-2.6a0.8 0.8 0 0 1 0.8 -0.8z', 'w'], ['M7.6 10.8h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M11.2 10.8h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M14.8 10.8h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M7.6 14.2h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M11.2 14.2h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M14.8 14.2h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M7.6 17.6h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M11.2 17.6h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M14.8 17.6h1.6a0.6 0.6 0 0 1 0.6 0.6v1.2a0.6 0.6 0 0 1 -0.6 0.6h-1.6a0.6 0.6 0 0 1 -0.6 -0.6v-1.2a0.6 0.6 0 0 1 0.6 -0.6z', 'w']],
  leaf: [['M20.6 3.4C11 3 4.4 8 4.4 15.2c0 1.6.4 3 1 4.1L3.6 21.2l1.2 1.2 1.9-1.9c1.2.6 2.6.9 4.2.9 7.5 0 11.2-8.9 9.7-18z'], ['M6.79 19.59L15.39 10.99L14.61 10.21L6.01 18.81z', 'w']],
  pine: [['M12 1.8L17 9L7 9z'], ['M12 5.6L19 15L5 15z'], ['M12 10L21.4 20L2.6 20z'], ['M11.3 19.6h1.4a0.5 0.5 0 0 1 0.5 0.5v2a0.5 0.5 0 0 1 -0.5 0.5h-1.4a0.5 0.5 0 0 1 -0.5 -0.5v-2a0.5 0.5 0 0 1 0.5 -0.5z', 'k']],
  flower: [['M8.5 7.3a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0z'], ['M12.97 10.55a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0z'], ['M11.26 15.8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0z'], ['M5.74 15.8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0z'], ['M4.03 10.55a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0z'], ['M9.3 12a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0z', 'w']],
  mountain: [['M1.4 20.4L9.6 6L17.8 20.4z'], ['M11 20.4L17 10.4L22.6 20.4z', 'k'], ['M9.6 6L12.2 10.6L10.6 9.6L9.6 11L8.4 9.6L7 10.6z', 'w'], ['M16.4 5.2a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z', 'b']],
  moon: [['M20.6 14.4A8.9 8.9 0 1 1 9.6 3.4a7.2 7.2 0 0 0 11 11z'], ['M18 3.4L18.78 5.42L20.8 6.2L18.78 6.98L18 9L17.22 6.98L15.2 6.2L17.22 5.42z', 'b']],
  rain: [['M2.2 7.59a3.9 3.9 0 1 0 7.81 0a3.9 3.9 0 1 0 -7.81 0z'], ['M7.08 6.37a4.88 4.88 0 1 0 9.76 0a4.88 4.88 0 1 0 -9.76 0z'], ['M13.67 8.08a3.66 3.66 0 1 0 7.32 0a3.66 3.66 0 1 0 -7.32 0z'], ['M6.1 7.59h11.22v3.9h-11.22z'], ['M6.92 16.42L5.72 20.82L7.08 21.18L8.28 16.78z', 'k'], ['M11.72 16.42L10.52 20.82L11.88 21.18L13.08 16.78z', 'k'], ['M16.52 16.42L15.32 20.82L16.68 21.18L17.88 16.78z', 'k']],
  snow: [['M11.25 2L11.25 22L12.75 22L12.75 2z'], ['M20.29 6.35L2.96 16.35L3.71 17.65L21.04 7.65z'], ['M21.04 16.35L3.71 6.35L2.96 7.65L20.29 17.65z'], ['M11.54 19.66L13.38 21.5L14.3 20.58L12.46 18.74z'], ['M11.54 18.74L9.7 20.58L10.62 21.5L12.46 19.66z'], ['M5.14 15.43L4.46 17.94L5.72 18.28L6.39 15.77z'], ['M5.93 14.97L3.42 14.3L3.08 15.55L5.6 16.23z'], ['M5.6 7.77L3.08 8.45L3.42 9.7L5.93 9.03z'], ['M6.39 8.23L5.72 5.72L4.46 6.06L5.14 8.57z'], ['M12.46 4.34L10.62 2.5L9.7 3.42L11.54 5.26z'], ['M12.46 5.26L14.3 3.42L13.38 2.5L11.54 4.34z'], ['M18.86 8.57L19.54 6.06L18.28 5.72L17.61 8.23z'], ['M18.07 9.03L20.58 9.7L20.92 8.45L18.4 7.77z'], ['M18.4 16.23L20.92 15.55L20.58 14.3L18.07 14.97z'], ['M17.61 15.77L18.28 18.28L19.54 17.94L18.86 15.43z'], ['M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z']],
  paw: [['M17.4 15.8L17.33 16.5L17.14 17.19L16.81 17.84L16.37 18.45L15.82 18.98L15.17 19.44L14.45 19.81L13.67 20.08L12.84 20.24L12 20.3L11.16 20.24L10.33 20.08L9.55 19.81L8.83 19.44L8.18 18.98L7.63 18.45L7.19 17.84L6.86 17.19L6.67 16.5L6.6 15.8L6.67 15.1L6.86 14.41L7.19 13.76L7.63 13.15L8.18 12.62L8.83 12.16L9.55 11.79L10.33 11.52L11.16 11.36L12 11.3L12.84 11.36L13.67 11.52L14.45 11.79L15.17 12.16L15.82 12.62L16.37 13.15L16.81 13.76L17.14 14.41L17.33 15.1z'], ['M7.68 10.32L7.81 10.74L7.88 11.16L7.91 11.59L7.88 11.99L7.81 12.38L7.68 12.73L7.51 13.03L7.29 13.29L7.04 13.49L6.76 13.63L6.45 13.71L6.13 13.71L5.8 13.65L5.47 13.53L5.15 13.34L4.84 13.1L4.56 12.8L4.31 12.46L4.09 12.09L3.92 11.68L3.79 11.26L3.72 10.84L3.69 10.41L3.72 10.01L3.79 9.62L3.92 9.27L4.09 8.97L4.31 8.71L4.56 8.51L4.84 8.37L5.15 8.29L5.47 8.29L5.8 8.35L6.13 8.47L6.45 8.66L6.76 8.9L7.04 9.2L7.29 9.54L7.51 9.91z'], ['M11.38 6.12L11.42 6.57L11.41 7.02L11.35 7.46L11.24 7.86L11.09 8.23L10.89 8.56L10.66 8.83L10.4 9.05L10.11 9.19L9.8 9.27L9.49 9.28L9.17 9.22L8.86 9.09L8.56 8.89L8.28 8.63L8.03 8.31L7.82 7.95L7.64 7.55L7.51 7.12L7.42 6.68L7.38 6.23L7.39 5.78L7.45 5.34L7.56 4.94L7.71 4.57L7.91 4.24L8.14 3.97L8.4 3.75L8.69 3.61L9 3.53L9.31 3.52L9.63 3.58L9.94 3.71L10.24 3.91L10.52 4.17L10.77 4.49L10.98 4.85L11.16 5.25L11.29 5.68z'], ['M16.58 6.68L16.49 7.12L16.36 7.55L16.18 7.95L15.97 8.31L15.72 8.63L15.44 8.89L15.14 9.09L14.83 9.22L14.51 9.28L14.2 9.27L13.89 9.19L13.6 9.05L13.34 8.83L13.11 8.56L12.91 8.23L12.76 7.86L12.65 7.46L12.59 7.02L12.58 6.57L12.62 6.12L12.71 5.68L12.84 5.25L13.02 4.85L13.23 4.49L13.48 4.17L13.76 3.91L14.06 3.71L14.37 3.58L14.69 3.52L15 3.53L15.31 3.61L15.6 3.75L15.86 3.97L16.09 4.24L16.29 4.57L16.44 4.94L16.55 5.34L16.61 5.78L16.62 6.23z'], ['M20.08 11.68L19.91 12.09L19.69 12.46L19.44 12.8L19.16 13.1L18.85 13.34L18.53 13.53L18.2 13.65L17.87 13.71L17.55 13.71L17.24 13.63L16.96 13.49L16.71 13.29L16.49 13.03L16.32 12.73L16.19 12.38L16.12 11.99L16.09 11.59L16.12 11.16L16.19 10.74L16.32 10.32L16.49 9.91L16.71 9.54L16.96 9.2L17.24 8.9L17.55 8.66L17.87 8.47L18.2 8.35L18.53 8.29L18.85 8.29L19.16 8.37L19.44 8.51L19.69 8.71L19.91 8.97L20.08 9.27L20.21 9.62L20.28 10.01L20.31 10.41L20.28 10.84L20.21 11.26z']],
  suitcase: [['M6 7.4h12a2.6 2.6 0 0 1 2.6 2.6v8.2a2.6 2.6 0 0 1 -2.6 2.6h-12a2.6 2.6 0 0 1 -2.6 -2.6v-8.2a2.6 2.6 0 0 1 2.6 -2.6z'], ['M8.8 7.4V5.2a1.7 1.7 0 0 1 1.7-1.7h3a1.7 1.7 0 0 1 1.7 1.7v2.2h-1.6V5.2a.1.1 0 0 0-.1-.1h-3a.1.1 0 0 0-.1.1v2.2z', 'k'], ['M7 7.4h1.8v13.4h-1.8z', 'k'], ['M15.2 7.4h1.8v13.4h-1.8z', 'k']],
  tent: [['M12 3.4L22 20.6L2 20.6z'], ['M12 10.4L16.2 20.6L7.8 20.6z', 'k'], ['M2.3 20.4h19.4a0.9 0.9 0 0 1 0.9 0.9v0a0.9 0.9 0 0 1 -0.9 0.9h-19.4a0.9 0.9 0 0 1 -0.9 -0.9v0a0.9 0.9 0 0 1 0.9 -0.9z', 'k']],
  compass: [['M2.2 12a9.8 9.8 0 1 0 19.6 0a9.8 9.8 0 1 0 -19.6 0zM4.1 12a7.9 7.9 0 1 0 15.8 0a7.9 7.9 0 1 0 -15.8 0z'], ['M12 4.6L14.3 12L9.7 12z'], ['M9.7 12L14.3 12L12 19.4z', 'k'], ['M10.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z', 'w']],
  map: [['M2.4 5.6L8.5 3.4L8.5 18.4L2.4 20.6z'], ['M9.5 3.4L14.5 5.6L14.5 20.6L9.5 18.4z', 'k'], ['M15.5 5.6L21.6 3.4L21.6 18.4L15.5 20.6z']],
  palm: [['M10.9 21.8L13.1 21.8L13.5 11.6L11.5 11.6z', 'k'], ['M12.2 11.6L11.47 12.26L10.72 12.88L9.97 13.38L9.19 13.75L8.39 13.95L7.57 13.98L6.72 13.84L5.85 13.56L4.97 13.18L4.08 12.74L4.08 12.74L4.81 12.08L5.56 11.47L6.31 10.96L7.09 10.59L7.89 10.39L8.71 10.36L9.56 10.5L10.43 10.78L11.31 11.16L12.2 11.6z'], ['M12.2 11.6L11.22 11.74L10.26 11.83L9.35 11.83L8.5 11.7L7.73 11.42L7.03 10.98L6.4 10.39L5.84 9.68L5.32 8.86L4.83 8.01L4.83 8.01L5.81 7.86L6.77 7.77L7.68 7.77L8.53 7.9L9.3 8.18L10 8.62L10.63 9.21L11.19 9.93L11.71 10.74L12.2 11.6z'], ['M12.2 11.6L11.64 10.78L11.14 9.96L10.74 9.14L10.49 8.32L10.4 7.5L10.49 6.68L10.74 5.86L11.14 5.04L11.64 4.22L12.2 3.4L12.2 3.4L12.76 4.22L13.26 5.04L13.66 5.86L13.91 6.68L14 7.5L13.91 8.32L13.66 9.14L13.26 9.96L12.76 10.78L12.2 11.6z'], ['M12.2 11.6L12.69 10.74L13.21 9.93L13.77 9.21L14.4 8.62L15.1 8.18L15.87 7.9L16.72 7.77L17.63 7.77L18.59 7.86L19.57 8.01L19.57 8.01L19.08 8.86L18.56 9.68L18 10.39L17.37 10.98L16.67 11.42L15.9 11.7L15.05 11.83L14.14 11.83L13.18 11.74L12.2 11.6z'], ['M12.2 11.6L13.09 11.16L13.97 10.78L14.84 10.5L15.69 10.36L16.51 10.39L17.31 10.59L18.09 10.96L18.84 11.47L19.59 12.08L20.32 12.74L20.32 12.74L19.43 13.18L18.55 13.56L17.68 13.84L16.83 13.98L16.01 13.95L15.21 13.75L14.43 13.38L13.68 12.88L12.93 12.26L12.2 11.6z'], ['M10.3 12.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z', 'k'], ['M12.1 12.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z', 'k']],
  ticket: [['M2 6.4h20v3.4a2.2 2.2 0 0 0 0 4.4v3.4H2v-3.4a2.2 2.2 0 0 0 0-4.4z'], ['M14.4 8h1.2v2h-1.2z', 'w'], ['M14.4 11h1.2v2h-1.2z', 'w'], ['M14.4 14h1.2v2h-1.2z', 'w']],
  anchor: [['M9.5 4.8a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0zM10.9 4.8a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z'], ['M11.7 7h0.6a0.5 0.5 0 0 1 0.5 0.5v12.8a0.5 0.5 0 0 1 -0.5 0.5h-0.6a0.5 0.5 0 0 1 -0.5 -0.5v-12.8a0.5 0.5 0 0 1 0.5 -0.5z'], ['M8.2 9h7.6a0.8 0.8 0 0 1 0.8 0.8v0a0.8 0.8 0 0 1 -0.8 0.8h-7.6a0.8 0.8 0 0 1 -0.8 -0.8v0a0.8 0.8 0 0 1 0.8 -0.8z'], ['M19.79 16.55L19.44 17.3L19.02 18.02L18.53 18.69L17.97 19.31L17.36 19.87L16.7 20.36L15.99 20.79L15.24 21.15L14.46 21.43L13.65 21.64L12.83 21.76L12 21.8L11.17 21.76L10.35 21.64L9.54 21.43L8.76 21.15L8.01 20.79L7.3 20.36L6.64 19.87L6.03 19.31L5.47 18.69L4.98 18.02L4.56 17.3L4.21 16.55L5.97 15.83L6.24 16.42L6.57 16.97L6.95 17.49L7.38 17.97L7.85 18.4L8.37 18.79L8.92 19.12L9.5 19.4L10.1 19.62L10.72 19.77L11.36 19.87L12 19.9L12.64 19.87L13.28 19.77L13.9 19.62L14.5 19.4L15.08 19.12L15.63 18.79L16.15 18.4L16.62 17.97L17.05 17.49L17.43 16.97L17.76 16.42L18.03 15.83z'], ['M2.6 12.6L5.4 12.4L4.1 15.6z'], ['M21.4 12.6L18.6 12.4L19.9 15.6z']],
  passport: [['M6.6 2.4h10.8a1.8 1.8 0 0 1 1.8 1.8v15.6a1.8 1.8 0 0 1 -1.8 1.8h-10.8a1.8 1.8 0 0 1 -1.8 -1.8v-15.6a1.8 1.8 0 0 1 1.8 -1.8z'], ['M8.2 10.4a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0zM9.3 10.4a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0z', 'w'], ['M11.5 6.6h1v7.6h-1z', 'w'], ['M8.2 9.9h7.6v1h-7.6z', 'w'], ['M9.1 17h5.8a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-5.8a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w']],
  tshirt: [['M8.6 3.4L2 7.6L4.6 12.2L7.6 10.6L7.6 20.6L16.4 20.6L16.4 10.6L19.4 12.2L22 7.6L15.4 3.4L14 5L10 5z'], ['M9.5 3.7c.4 2.1 1.4 3.2 2.5 3.2s2.1-1.1 2.5-3.2z', 'k']],
  dress: [['M9.6 2.4L14.4 2.4L15.2 9L8.8 9z'], ['M8.8 9L15.2 9L21 21.6L3 21.6z'], ['M8.8 8.6h6.4a0.6 0.6 0 0 1 0.6 0.6v0.7a0.6 0.6 0 0 1 -0.6 0.6h-6.4a0.6 0.6 0 0 1 -0.6 -0.6v-0.7a0.6 0.6 0 0 1 0.6 -0.6z', 'k'], ['M11.2 2.34L9.8 1.74L9.4 2.66L10.8 3.26z', 'k']],
  glasses: [['M5.6 8.8h2a3.2 3.2 0 0 1 3.2 3.2v0.6a3.2 3.2 0 0 1 -3.2 3.2h-2a3.2 3.2 0 0 1 -3.2 -3.2v-0.6a3.2 3.2 0 0 1 3.2 -3.2z'], ['M16.4 8.8h2a3.2 3.2 0 0 1 3.2 3.2v0.6a3.2 3.2 0 0 1 -3.2 3.2h-2a3.2 3.2 0 0 1 -3.2 -3.2v-0.6a3.2 3.2 0 0 1 3.2 -3.2z'], ['M10.75 10.4h2.5a0.75 0.75 0 0 1 0.75 0.75v0a0.75 0.75 0 0 1 -0.75 0.75h-2.5a0.75 0.75 0 0 1 -0.75 -0.75v0a0.75 0.75 0 0 1 0.75 -0.75z', 'k'], ['M3.23 9.49L2.23 7.49L0.97 8.11L1.97 10.11z', 'k'], ['M22.03 10.11L23.03 8.11L21.77 7.49L20.77 9.49z', 'k'], ['M4.4 10.2h1.4a0.6 0.6 0 0 1 0.6 0.6v0a0.6 0.6 0 0 1 -0.6 0.6h-1.4a0.6 0.6 0 0 1 -0.6 -0.6v0a0.6 0.6 0 0 1 0.6 -0.6z', 'w'], ['M15.2 10.2h1.4a0.6 0.6 0 0 1 0.6 0.6v0a0.6 0.6 0 0 1 -0.6 0.6h-1.4a0.6 0.6 0 0 1 -0.6 -0.6v0a0.6 0.6 0 0 1 0.6 -0.6z', 'w']],
  lipstick: [['M8.6 11.2h6.8a1.2 1.2 0 0 1 1.2 1.2v8a1.2 1.2 0 0 1 -1.2 1.2h-6.8a1.2 1.2 0 0 1 -1.2 -1.2v-8a1.2 1.2 0 0 1 1.2 -1.2z', 'k'], ['M8.2 11.2h7.6v2.6h-7.6z'], ['M9.2 11.2L9.2 6.6L13.6 2.4L14.8 3.6L14.8 11.2z']],
  perfume: [['M9 9h6a3.6 3.6 0 0 1 3.6 3.6v5.4a3.6 3.6 0 0 1 -3.6 3.6h-6a3.6 3.6 0 0 1 -3.6 -3.6v-5.4a3.6 3.6 0 0 1 3.6 -3.6z'], ['M10 6.4h4v2.8h-4z', 'k'], ['M9.8 2.4h4.4a1.2 1.2 0 0 1 1.2 1.2v1.8a1.2 1.2 0 0 1 -1.2 1.2h-4.4a1.2 1.2 0 0 1 -1.2 -1.2v-1.8a1.2 1.2 0 0 1 1.2 -1.2z', 'k'], ['M9 13h6a1 1 0 0 1 1 1v2.4a1 1 0 0 1 -1 1h-6a1 1 0 0 1 -1 -1v-2.4a1 1 0 0 1 1 -1z', 'w'], ['M15.76 4.73L19.76 3.53L19.44 2.47L15.44 3.67z', 'k']],
  diamond: [['M7 3.6L17 3.6L22 9.6L2 9.6z'], ['M2 9.6L22 9.6L12 21z', 'k'], ['M9 3.6L12 9.6L7.2 9.6z', 'w']],
  hanger: [['M9.75 7.9L9.52 7.38L9.41 6.83L9.42 6.26L9.56 5.71L9.81 5.2L10.16 4.76L10.6 4.41L11.11 4.16L11.66 4.02L12.23 4.01L12.78 4.12L13.3 4.35L13.76 4.68L14.13 5.11L14.4 5.61L14.56 6.15L14.6 6.71L14.51 7.27L14.31 7.8L13.99 8.27L13.58 8.66L13.1 8.96L12.56 9.14L12 9.2L12 7.7L12.24 7.67L12.46 7.6L12.67 7.47L12.84 7.31L12.98 7.11L13.06 6.88L13.1 6.65L13.08 6.41L13.02 6.18L12.9 5.97L12.74 5.79L12.55 5.65L12.33 5.55L12.1 5.5L11.86 5.51L11.62 5.57L11.41 5.67L11.22 5.82L11.07 6.01L10.97 6.22L10.91 6.46L10.9 6.7L10.95 6.93L11.05 7.15z'], ['M11.2 8.6h1.6v2h-1.6z'], ['M11.54 9.75L1.94 16.55L2.86 17.85L12.46 11.05z'], ['M11.54 11.05L21.14 17.85L22.06 16.55L12.46 9.75z'], ['M3.2 16.8h17.6a1.2 1.2 0 0 1 1.2 1.2v0a1.2 1.2 0 0 1 -1.2 1.2h-17.6a1.2 1.2 0 0 1 -1.2 -1.2v0a1.2 1.2 0 0 1 1.2 -1.2z']],
  ring: [['M5.2 14.6a6.8 6.8 0 1 0 13.6 0a6.8 6.8 0 1 0 -13.6 0zM7.1 14.6a4.9 4.9 0 1 0 9.8 0a4.9 4.9 0 1 0 -9.8 0z'], ['M12 2.4L15.2 5.6L12 8.8L8.8 5.6z', 'k'], ['M12 3.6L13.7 5.6L12 7.6L10.3 5.6z', 'w']],
  balloon: [['M18.3 9.4L18.22 10.6L17.99 11.78L17.61 12.9L17.1 13.93L16.45 14.84L15.7 15.63L14.86 16.26L13.95 16.72L12.99 17.01L12 17.1L11.01 17.01L10.05 16.72L9.14 16.26L8.3 15.63L7.55 14.84L6.9 13.93L6.39 12.9L6.01 11.78L5.78 10.6L5.7 9.4L5.78 8.2L6.01 7.02L6.39 5.9L6.9 4.87L7.55 3.96L8.3 3.17L9.14 2.54L10.05 2.08L11.01 1.79L12 1.7L12.99 1.79L13.95 2.08L14.86 2.54L15.7 3.17L16.45 3.96L17.1 4.87L17.61 5.9L17.99 7.02L18.22 8.2z'], ['M12 16.6L10.2 19L13.8 19z'], ['M11.65 19.28L12.95 20.88L13.65 20.32L12.35 18.72z', 'k'], ['M13.08 20.21L10.58 21.61L11.02 22.39L13.52 20.99z', 'k'], ['M10.29 7.11L10.12 7.43L9.93 7.73L9.73 8L9.51 8.24L9.28 8.43L9.05 8.58L8.83 8.69L8.61 8.74L8.41 8.74L8.23 8.68L8.07 8.58L7.94 8.43L7.84 8.23L7.77 7.99L7.74 7.72L7.75 7.41L7.79 7.09L7.87 6.76L7.97 6.43L8.11 6.09L8.28 5.77L8.47 5.47L8.67 5.2L8.89 4.96L9.12 4.77L9.35 4.62L9.57 4.51L9.79 4.46L9.99 4.46L10.17 4.52L10.33 4.62L10.46 4.77L10.56 4.97L10.63 5.21L10.66 5.48L10.65 5.79L10.61 6.11L10.53 6.44L10.43 6.77z', 'w']],
  popper: [['M2.4 21.6L6.6 8.4L15.6 17.4z'], ['M4.62 16.4L9.22 20.8L9.98 20L5.38 15.6z', 'k'], ['M6.21 12.19L12.01 17.99L12.79 17.21L6.99 11.41z', 'k'], ['M11.93 12.73L17.73 6.93L16.67 5.87L10.87 11.67z'], ['M13.9 15.09L20.7 12.09L20.1 10.71L13.3 13.71z', 'k'], ['M10.34 10.52L11.34 4.52L9.86 4.28L8.86 10.28z', 'k'], ['M16.1 4.2a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z'], ['M19.5 8a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z', 'k'], ['M11.9 3a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z']],
  rings: [['M2.4 14.6a6.4 6.4 0 1 0 12.8 0a6.4 6.4 0 1 0 -12.8 0zM4.3 14.6a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z'], ['M9 14.6a6.4 6.4 0 1 0 12.8 0a6.4 6.4 0 1 0 -12.8 0zM10.9 14.6a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z', 'k'], ['M8.8 2.4L11.2 4.8L8.8 7.2L6.4 4.8z']],
  toast: [['M3.34 9.32L9.68 7.5L10.56 14.53L6.33 15.74z'], ['M7.96 15.28L8.92 15L10.3 19.81L9.34 20.08z', 'k'], ['M7.51 20.61L12.13 19.28L12.4 20.24L7.79 21.57z', 'k'], ['M14.32 7.5L20.66 9.32L17.67 15.74L13.44 14.53z'], ['M15.08 15L16.04 15.28L14.66 20.08L13.7 19.81z', 'k'], ['M11.87 19.28L16.49 20.61L16.21 21.57L11.6 20.24z', 'k'], ['M12 2.6L12.71 4.49L14.6 5.2L12.71 5.91L12 7.8L11.29 5.91L9.4 5.2L11.29 4.49z', 'b']],
  candle: [['M9.5 10.2h5a1.5 1.5 0 0 1 1.5 1.5v8.6a1.5 1.5 0 0 1 -1.5 1.5h-5a1.5 1.5 0 0 1 -1.5 -1.5v-8.6a1.5 1.5 0 0 1 1.5 -1.5z'], ['M8 13.4h8v1.5h-8z', 'k'], ['M11.4 8.2h1.2v2.4h-1.2z', 'k'], ['M12 1.8c1.7 2.1 2.8 3.5 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.5 1.1-2.9 2.8-5z', 'k']],
  firework: [['M15.4 12.75L21.6 12.75L21.6 11.25L15.4 11.25z'], ['M21.6 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z'], ['M13.87 14.93L16.7 17.76L17.76 16.7L14.93 13.87z', 'k'], ['M17.11 18.01a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0z', 'k'], ['M11.25 15.4L11.25 21.6L12.75 21.6L12.75 15.4z'], ['M10.9 22.7a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z'], ['M9.07 13.87L6.24 16.7L7.3 17.76L10.13 14.93z', 'k'], ['M5.09 18.01a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0z', 'k'], ['M8.6 11.25L2.4 11.25L2.4 12.75L8.6 12.75z'], ['M0.2 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z'], ['M10.13 9.07L7.3 6.24L6.24 7.3L9.07 10.13z', 'k'], ['M5.09 5.99a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0z', 'k'], ['M12.75 8.6L12.75 2.4L11.25 2.4L11.25 8.6z'], ['M10.9 1.3a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z'], ['M14.93 10.13L17.76 7.3L16.7 6.24L13.87 9.07z', 'k'], ['M17.11 5.99a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0z', 'k'], ['M10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0z']],
  invite: [['M4.2 5.8h15.6a1.8 1.8 0 0 1 1.8 1.8v9.6a1.8 1.8 0 0 1 -1.8 1.8h-15.6a1.8 1.8 0 0 1 -1.8 -1.8v-9.6a1.8 1.8 0 0 1 1.8 -1.8z'], ['M2.4 5.8L21.6 5.8L12 13.6z', 'k'], ['M10.1 13.2a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z', 'w']],
  cupcake: [['M5.6 13.6L18.4 13.6L16.4 21.6L7.6 21.6z', 'k'], ['M5 11.4a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0z'], ['M11.8 11.4a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0z'], ['M7.8 8.6a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0 -8.4 0z'], ['M10.3 3.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0z', 'k'], ['M8.75 14.84L9.35 20.84L10.25 20.76L9.65 14.76z', 'w'], ['M11.55 14.8L11.55 20.8L12.45 20.8L12.45 14.8z', 'w'], ['M14.35 14.76L13.75 20.76L14.65 20.84L15.25 14.84z', 'w']],
  hammer: [['M8.41 10.39L18.21 20.19L20.19 18.21L10.39 8.41z', 'k'], ['M10.23 3.44L10.41 3.29L10.62 3.18L10.84 3.11L11.07 3.09L11.31 3.11L11.53 3.18L11.74 3.29L11.92 3.44L13.76 5.28L13.91 5.46L14.02 5.67L14.09 5.89L14.11 6.13L14.09 6.36L14.02 6.58L13.91 6.79L13.76 6.97L6.97 13.76L6.79 13.91L6.58 14.02L6.36 14.09L6.13 14.11L5.89 14.09L5.67 14.02L5.46 13.91L5.28 13.76L3.44 11.92L3.29 11.74L3.18 11.53L3.11 11.31L3.09 11.07L3.11 10.84L3.18 10.62L3.29 10.41L3.44 10.23z'], ['M4.13 9.54L4.25 9.44L4.39 9.36L4.54 9.32L4.69 9.3L4.85 9.32L5 9.36L5.14 9.44L5.26 9.54L7.66 11.94L7.76 12.06L7.84 12.2L7.88 12.35L7.9 12.51L7.88 12.66L7.84 12.81L7.76 12.95L7.66 13.07L6.67 14.06L6.55 14.16L6.41 14.24L6.26 14.28L6.11 14.3L5.95 14.28L5.8 14.24L5.66 14.16L5.54 14.06L3.14 11.66L3.04 11.54L2.96 11.4L2.92 11.25L2.9 11.09L2.92 10.94L2.96 10.79L3.04 10.65L3.14 10.53z', 'k']],
  wrench: [['M11.65 9.67L11.89 9.47L12.17 9.32L12.47 9.23L12.78 9.2L13.09 9.23L13.39 9.32L13.67 9.47L13.91 9.67L14.33 10.09L14.53 10.33L14.68 10.61L14.77 10.91L14.8 11.22L14.77 11.53L14.68 11.83L14.53 12.11L14.33 12.35L5.99 20.7L5.75 20.9L5.47 21.04L5.17 21.14L4.86 21.17L4.55 21.14L4.25 21.04L3.97 20.9L3.73 20.7L3.3 20.27L3.1 20.03L2.96 19.75L2.86 19.45L2.83 19.14L2.86 18.83L2.96 18.53L3.1 18.25L3.3 18.01z', 'k'], ['M20.27 3.73L20.79 4.34L21.19 5.04L21.46 5.79L21.6 6.58L21.6 7.38L21.46 8.17L21.19 8.92L20.79 9.62L20.27 10.23L19.66 10.75L18.96 11.15L18.21 11.42L17.42 11.56L16.62 11.56L15.83 11.42L15.08 11.15L14.38 10.75L13.77 10.23L13.25 9.62L12.85 8.92L12.58 8.17L12.44 7.38L12.44 6.58L12.58 5.79L12.85 5.04L13.25 4.34L13.77 3.73L14.38 3.21L15.08 2.81L15.83 2.54L16.62 2.4L17.42 2.4L18.21 2.54L18.96 2.81L19.66 3.21zM18.36 5.64L18.86 7.47L17.51 8.81L15.68 8.32L15.19 6.49L16.53 5.14z']],
  roller: [['M4.8 3.2h12.2a1.6 1.6 0 0 1 1.6 1.6v2.4a1.6 1.6 0 0 1 -1.6 1.6h-12.2a1.6 1.6 0 0 1 -1.6 -1.6v-2.4a1.6 1.6 0 0 1 1.6 -1.6z'], ['M18.6 6.75L21.2 6.75L21.2 5.25L18.6 5.25z', 'k'], ['M20.45 6L20.45 11.6L21.95 11.6L21.95 6z', 'k'], ['M21.2 10.85L12 10.85L12 12.35L21.2 12.35z', 'k'], ['M12 11.6h0.1a0.8 0.8 0 0 1 0.8 0.8v8.4a0.8 0.8 0 0 1 -0.8 0.8h-0.1a0.8 0.8 0 0 1 -0.8 -0.8v-8.4a0.8 0.8 0 0 1 0.8 -0.8z', 'k']],
  helmet: [['M3 16.4a9 9 0 0 1 18 0z'], ['M3.6 16h16.8a1.6 1.6 0 0 1 1.6 1.6v0a1.6 1.6 0 0 1 -1.6 1.6h-16.8a1.6 1.6 0 0 1 -1.6 -1.6v0a1.6 1.6 0 0 1 1.6 -1.6z', 'k'], ['M11.4 5.6h1.2a1 1 0 0 1 1 1v8.6a1 1 0 0 1 -1 1h-1.2a1 1 0 0 1 -1 -1v-8.6a1 1 0 0 1 1 -1z', 'k']],
  plug: [['M8.8 8h6.4a2.2 2.2 0 0 1 2.2 2.2v3a2.2 2.2 0 0 1 -2.2 2.2h-6.4a2.2 2.2 0 0 1 -2.2 -2.2v-3a2.2 2.2 0 0 1 2.2 -2.2z'], ['M9.5 2.8h0.9a0.5 0.5 0 0 1 0.5 0.5v4.4a0.5 0.5 0 0 1 -0.5 0.5h-0.9a0.5 0.5 0 0 1 -0.5 -0.5v-4.4a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M13.6 2.8h0.9a0.5 0.5 0 0 1 0.5 0.5v4.4a0.5 0.5 0 0 1 -0.5 0.5h-0.9a0.5 0.5 0 0 1 -0.5 -0.5v-4.4a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M11.8 15h0.4a1 1 0 0 1 1 1v4.6a1 1 0 0 1 -1 1h-0.4a1 1 0 0 1 -1 -1v-4.6a1 1 0 0 1 1 -1z', 'k']],
  bricks: [['M3.2 3.8h7a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-7a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z'], ['M12 3.8h8a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-8a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z'], ['M3.2 9.4h2.8a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-2.8a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M8.4 9.4h7.6a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-7.6a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M18.8 9.4h2a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-2a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M3.2 15h7a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-7a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z'], ['M12 15h8a0.8 0.8 0 0 1 0.8 0.8v3a0.8 0.8 0 0 1 -0.8 0.8h-8a0.8 0.8 0 0 1 -0.8 -0.8v-3a0.8 0.8 0 0 1 0.8 -0.8z']],
  ladder: [['M6.9 2.4h0.1a0.9 0.9 0 0 1 0.9 0.9v17.4a0.9 0.9 0 0 1 -0.9 0.9h-0.1a0.9 0.9 0 0 1 -0.9 -0.9v-17.4a0.9 0.9 0 0 1 0.9 -0.9z'], ['M17 2.4h0.1a0.9 0.9 0 0 1 0.9 0.9v17.4a0.9 0.9 0 0 1 -0.9 0.9h-0.1a0.9 0.9 0 0 1 -0.9 -0.9v-17.4a0.9 0.9 0 0 1 0.9 -0.9z'], ['M8.3 5.4h7.4a0.5 0.5 0 0 1 0.5 0.5v0.6a0.5 0.5 0 0 1 -0.5 0.5h-7.4a0.5 0.5 0 0 1 -0.5 -0.5v-0.6a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M8.3 9.4h7.4a0.5 0.5 0 0 1 0.5 0.5v0.6a0.5 0.5 0 0 1 -0.5 0.5h-7.4a0.5 0.5 0 0 1 -0.5 -0.5v-0.6a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M8.3 13.4h7.4a0.5 0.5 0 0 1 0.5 0.5v0.6a0.5 0.5 0 0 1 -0.5 0.5h-7.4a0.5 0.5 0 0 1 -0.5 -0.5v-0.6a0.5 0.5 0 0 1 0.5 -0.5z', 'k'], ['M8.3 17.4h7.4a0.5 0.5 0 0 1 0.5 0.5v0.6a0.5 0.5 0 0 1 -0.5 0.5h-7.4a0.5 0.5 0 0 1 -0.5 -0.5v-0.6a0.5 0.5 0 0 1 0.5 -0.5z', 'k']],
  toolbox: [['M4.4 8.6h15.2a2 2 0 0 1 2 2v8.4a2 2 0 0 1 -2 2h-15.2a2 2 0 0 1 -2 -2v-8.4a2 2 0 0 1 2 -2z'], ['M3.7 8.6h16.6a1.3 1.3 0 0 1 1.3 1.3v1.2a1.3 1.3 0 0 1 -1.3 1.3h-16.6a1.3 1.3 0 0 1 -1.3 -1.3v-1.2a1.3 1.3 0 0 1 1.3 -1.3z', 'k'], ['M8.4 8.6V6a2 2 0 0 1 2-2h3.2a2 2 0 0 1 2 2v2.6h-1.6V6a.4.4 0 0 0-.4-.4h-3.2a.4.4 0 0 0-.4.4v2.6z', 'k'], ['M11.1 12.6h1.8a0.7 0.7 0 0 1 0.7 0.7v1.8a0.7 0.7 0 0 1 -0.7 0.7h-1.8a0.7 0.7 0 0 1 -0.7 -0.7v-1.8a0.7 0.7 0 0 1 0.7 -0.7z', 'w']],
  rosette: [['M8.4 14.2L6 22L9.2 20.2L11.6 22.2L12.6 15.4z', 'k'], ['M15.6 14.2L18 22L14.8 20.2L12.4 22.2L11.4 15.4z', 'k'], ['M18.84 8.07L19.97 8.28L19.97 9.72L18.84 9.93L18.56 11.13L19.49 11.81L18.87 13.1L17.76 12.8L16.99 13.77L17.53 14.78L16.41 15.68L15.54 14.92L14.42 15.46L14.47 16.61L13.07 16.93L12.62 15.87L11.38 15.87L10.93 16.93L9.53 16.61L9.58 15.46L8.46 14.92L7.59 15.68L6.47 14.78L7.01 13.77L6.24 12.8L5.13 13.1L4.51 11.81L5.44 11.13L5.16 9.93L4.03 9.72L4.03 8.28L5.16 8.07L5.44 6.87L4.51 6.19L5.13 4.9L6.24 5.2L7.01 4.23L6.47 3.22L7.59 2.32L8.46 3.08L9.58 2.54L9.53 1.39L10.93 1.07L11.38 2.13L12.62 2.13L13.07 1.07L14.47 1.39L14.42 2.54L15.54 3.08L16.41 2.32L17.53 3.22L16.99 4.23L17.76 5.2L18.87 4.9L19.49 6.19L18.56 6.87z'], ['M7.6 9a4.4 4.4 0 1 0 8.8 0a4.4 4.4 0 1 0 -8.8 0zM8.7 9a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0 -6.6 0z', 'w']],
  podium: [['M9.2 9h5.6a0.8 0.8 0 0 1 0.8 0.8v11a0.8 0.8 0 0 1 -0.8 0.8h-5.6a0.8 0.8 0 0 1 -0.8 -0.8v-11a0.8 0.8 0 0 1 0.8 -0.8z'], ['M2.8 13h4.8a0.8 0.8 0 0 1 0.8 0.8v7a0.8 0.8 0 0 1 -0.8 0.8h-4.8a0.8 0.8 0 0 1 -0.8 -0.8v-7a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M16.4 15h4.8a0.8 0.8 0 0 1 0.8 0.8v5a0.8 0.8 0 0 1 -0.8 0.8h-4.8a0.8 0.8 0 0 1 -0.8 -0.8v-5a0.8 0.8 0 0 1 0.8 -0.8z', 'k'], ['M12 1.4L12.88 3.59L15.23 3.75L13.43 5.26L14 7.55L12 6.3L10 7.55L10.57 5.26L8.77 3.75L11.12 3.59z']],
  certificate: [['M3.9 4.2h16.2a1.5 1.5 0 0 1 1.5 1.5v10.8a1.5 1.5 0 0 1 -1.5 1.5h-16.2a1.5 1.5 0 0 1 -1.5 -1.5v-10.8a1.5 1.5 0 0 1 1.5 -1.5z'], ['M6.2 7.6h11.6a0.8 0.8 0 0 1 0.8 0.8v0a0.8 0.8 0 0 1 -0.8 0.8h-11.6a0.8 0.8 0 0 1 -0.8 -0.8v0a0.8 0.8 0 0 1 0.8 -0.8z', 'w'], ['M8.1 10.8h7.8a0.7 0.7 0 0 1 0.7 0.7v0a0.7 0.7 0 0 1 -0.7 0.7h-7.8a0.7 0.7 0 0 1 -0.7 -0.7v0a0.7 0.7 0 0 1 0.7 -0.7z', 'w'], ['M15.4 18.4L14.6 23L17.2 21.6L19.8 23L19 18.4z', 'k'], ['M14 17.2a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0z', 'k'], ['M15.8 17.2a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0z', 'w']],
  seal: [['M21.14 10.92L22.37 11.18L22.37 12.82L21.14 13.08L20.85 14.5L21.89 15.21L21.27 16.72L20.03 16.5L19.22 17.7L19.91 18.75L18.75 19.91L17.7 19.22L16.5 20.03L16.72 21.27L15.21 21.89L14.5 20.85L13.08 21.14L12.82 22.37L11.18 22.37L10.92 21.14L9.5 20.85L8.79 21.89L7.28 21.27L7.5 20.03L6.3 19.22L5.25 19.91L4.09 18.75L4.78 17.7L3.97 16.5L2.73 16.72L2.11 15.21L3.15 14.5L2.86 13.08L1.63 12.82L1.63 11.18L2.86 10.92L3.15 9.5L2.11 8.79L2.73 7.28L3.97 7.5L4.78 6.3L4.09 5.25L5.25 4.09L6.3 4.78L7.5 3.97L7.28 2.73L8.79 2.11L9.5 3.15L10.92 2.86L11.18 1.63L12.82 1.63L13.08 2.86L14.5 3.15L15.21 2.11L16.72 2.73L16.5 3.97L17.7 4.78L18.75 4.09L19.91 5.25L19.22 6.3L20.03 7.5L21.27 7.28L21.89 8.79L20.85 9.5z'], ['M12 6.6L13.41 10.06L17.14 10.33L14.28 12.74L15.17 16.37L12 14.4L8.83 16.37L9.72 12.74L6.86 10.33L10.59 10.06z', 'w']],
  laurel: [['M10.65 20.28L10.4 20.79L10.13 21.27L9.84 21.68L9.51 22.02L9.14 22.25L8.72 22.39L8.25 22.43L7.74 22.38L7.21 22.28L6.66 22.14L6.66 22.14L6.91 21.63L7.17 21.16L7.46 20.74L7.79 20.41L8.17 20.17L8.59 20.03L9.06 20L9.56 20.04L10.1 20.15L10.65 20.28z'], ['M13.35 20.28L13.9 20.15L14.44 20.04L14.94 20L15.41 20.03L15.83 20.17L16.21 20.41L16.54 20.74L16.83 21.16L17.09 21.63L17.34 22.14L17.34 22.14L16.79 22.28L16.26 22.38L15.75 22.43L15.28 22.39L14.86 22.25L14.49 22.02L14.16 21.68L13.87 21.27L13.6 20.79L13.35 20.28z'], ['M7.98 19.29L7.57 19.67L7.15 20.02L6.73 20.31L6.3 20.5L5.87 20.59L5.43 20.56L4.98 20.43L4.52 20.21L4.06 19.92L3.59 19.59L3.59 19.59L4.01 19.21L4.42 18.86L4.85 18.57L5.27 18.38L5.71 18.29L6.15 18.32L6.6 18.45L7.06 18.67L7.52 18.96L7.98 19.29z'], ['M16.02 19.29L16.48 18.96L16.94 18.67L17.4 18.45L17.85 18.32L18.29 18.29L18.73 18.38L19.15 18.57L19.58 18.86L19.99 19.21L20.41 19.59L20.41 19.59L19.94 19.92L19.48 20.21L19.02 20.43L18.57 20.56L18.13 20.59L17.7 20.5L17.27 20.31L16.85 20.02L16.43 19.67L16.02 19.29z'], ['M5.85 17.4L5.33 17.61L4.81 17.79L4.32 17.91L3.85 17.93L3.41 17.86L3.01 17.68L2.64 17.39L2.29 17.02L1.96 16.58L1.65 16.12L1.65 16.12L2.17 15.9L2.68 15.73L3.18 15.61L3.65 15.58L4.09 15.66L4.49 15.84L4.86 16.13L5.21 16.5L5.54 16.93L5.85 17.4z'], ['M18.15 17.4L18.46 16.93L18.79 16.5L19.14 16.13L19.51 15.84L19.91 15.66L20.35 15.58L20.82 15.61L21.32 15.73L21.83 15.9L22.35 16.12L22.35 16.12L22.04 16.58L21.71 17.02L21.36 17.39L20.99 17.68L20.59 17.86L20.15 17.93L19.68 17.91L19.19 17.79L18.67 17.61L18.15 17.4z'], ['M4.54 14.88L3.98 14.89L3.43 14.87L2.93 14.8L2.48 14.66L2.1 14.43L1.79 14.12L1.54 13.72L1.35 13.25L1.2 12.72L1.07 12.17L1.07 12.17L1.64 12.16L2.18 12.18L2.69 12.25L3.13 12.39L3.52 12.62L3.83 12.94L4.07 13.33L4.26 13.81L4.41 14.33L4.54 14.88z'], ['M19.46 14.88L19.59 14.33L19.74 13.81L19.93 13.33L20.17 12.94L20.48 12.62L20.87 12.39L21.31 12.25L21.82 12.18L22.36 12.16L22.93 12.17L22.93 12.17L22.8 12.72L22.65 13.25L22.46 13.72L22.21 14.12L21.9 14.43L21.52 14.66L21.07 14.8L20.57 14.87L20.02 14.89L19.46 14.88z'], ['M4.22 12.06L3.69 11.86L3.19 11.65L2.74 11.4L2.38 11.11L2.1 10.76L1.92 10.36L1.84 9.89L1.83 9.39L1.87 8.84L1.95 8.28L1.95 8.28L2.48 8.48L2.99 8.69L3.43 8.94L3.8 9.23L4.07 9.58L4.25 9.98L4.34 10.45L4.35 10.95L4.3 11.5L4.22 12.06z'], ['M19.78 12.06L19.7 11.5L19.65 10.95L19.66 10.45L19.75 9.98L19.93 9.58L20.2 9.23L20.57 8.94L21.01 8.69L21.52 8.48L22.05 8.28L22.05 8.28L22.13 8.84L22.17 9.39L22.16 9.89L22.08 10.36L21.9 10.76L21.62 11.11L21.26 11.4L20.81 11.65L20.31 11.86L19.78 12.06z'], ['M4.93 9.3L4.5 8.93L4.11 8.55L3.79 8.17L3.55 7.76L3.42 7.34L3.4 6.89L3.48 6.43L3.65 5.95L3.89 5.47L4.17 4.97L4.17 4.97L4.59 5.34L4.99 5.72L5.31 6.11L5.55 6.51L5.68 6.94L5.7 7.38L5.62 7.84L5.44 8.32L5.2 8.81L4.93 9.3z'], ['M19.07 9.3L18.8 8.81L18.56 8.32L18.38 7.84L18.3 7.38L18.32 6.94L18.45 6.51L18.69 6.11L19.01 5.72L19.41 5.34L19.83 4.97L19.83 4.97L20.11 5.47L20.35 5.95L20.52 6.43L20.6 6.89L20.58 7.34L20.45 7.76L20.21 8.17L19.89 8.55L19.5 8.93L19.07 9.3z'], ['M6.58 6.99L6.32 6.49L6.09 6L5.92 5.52L5.84 5.05L5.87 4.61L6.01 4.19L6.26 3.79L6.59 3.4L6.99 3.03L7.42 2.67L7.42 2.67L7.69 3.17L7.92 3.66L8.08 4.14L8.16 4.61L8.13 5.05L7.99 5.47L7.75 5.87L7.41 6.25L7.01 6.63L6.58 6.99z'], ['M17.42 6.99L16.99 6.63L16.59 6.25L16.25 5.87L16.01 5.47L15.87 5.05L15.84 4.61L15.92 4.14L16.08 3.66L16.31 3.17L16.58 2.67L16.58 2.67L17.01 3.03L17.41 3.4L17.74 3.79L17.99 4.19L18.13 4.61L18.16 5.05L18.08 5.52L17.91 6L17.68 6.49L17.42 6.99z'], ['M11.37 19.77L10.49 19.64L9.64 19.4L8.82 19.06L8.04 18.62L7.33 18.08L6.69 17.46L6.13 16.77L5.66 16.02L5.29 15.21L5.02 14.36L4.85 13.49L4.8 12.6L4.85 11.71L5.02 10.84L5.29 9.99L5.66 9.18L6.13 8.43L6.69 7.74L7.33 7.12L8.04 6.58L8.82 6.14L9.64 5.8L10.49 5.56L11.37 5.43L11.45 6.32L10.68 6.44L9.93 6.65L9.21 6.95L8.54 7.34L7.92 7.8L7.36 8.34L6.87 8.95L6.45 9.61L6.13 10.32L5.89 11.06L5.75 11.82L5.7 12.6L5.75 13.38L5.89 14.14L6.13 14.88L6.45 15.59L6.87 16.25L7.36 16.86L7.92 17.4L8.54 17.86L9.21 18.25L9.93 18.55L10.68 18.76L11.45 18.88z', 'k'], ['M12.63 5.43L13.51 5.56L14.36 5.8L15.18 6.14L15.96 6.58L16.67 7.12L17.31 7.74L17.87 8.43L18.34 9.18L18.71 9.99L18.98 10.84L19.15 11.71L19.2 12.6L19.15 13.49L18.98 14.36L18.71 15.21L18.34 16.02L17.87 16.77L17.31 17.46L16.67 18.08L15.96 18.62L15.18 19.06L14.36 19.4L13.51 19.64L12.63 19.77L12.55 18.88L13.32 18.76L14.07 18.55L14.79 18.25L15.46 17.86L16.08 17.4L16.64 16.86L17.13 16.25L17.55 15.59L17.87 14.88L18.11 14.14L18.25 13.38L18.3 12.6L18.25 11.82L18.11 11.06L17.87 10.32L17.55 9.61L17.13 8.95L16.64 8.34L16.08 7.8L15.46 7.34L14.79 6.95L14.07 6.65L13.32 6.44L12.55 6.32z', 'k']],
  rating: [['M12 3.2L13.59 7.02L17.71 7.35L14.57 10.03L15.53 14.05L12 11.9L8.47 14.05L9.43 10.03L6.29 7.35L10.41 7.02z'], ['M4.6 11.4L5.6 13.82L8.21 14.03L6.22 15.73L6.83 18.27L4.6 16.9L2.37 18.27L2.98 15.73L0.99 14.03L3.6 13.82z', 'b'], ['M19.4 11.4L20.4 13.82L23.01 14.03L21.02 15.73L21.63 18.27L19.4 16.9L17.17 18.27L17.78 15.73L15.79 14.03L18.4 13.82z', 'b']],
  scroll: [['M5.6 5.4h12.8a0.6 0.6 0 0 1 0.6 0.6v12a0.6 0.6 0 0 1 -0.6 0.6h-12.8a0.6 0.6 0 0 1 -0.6 -0.6v-12a0.6 0.6 0 0 1 0.6 -0.6z'], ['M5 4.4h0a1.6 1.6 0 0 1 1.6 1.6v12a1.6 1.6 0 0 1 -1.6 1.6h0a1.6 1.6 0 0 1 -1.6 -1.6v-12a1.6 1.6 0 0 1 1.6 -1.6z', 'k'], ['M19 4.4h0a1.6 1.6 0 0 1 1.6 1.6v12a1.6 1.6 0 0 1 -1.6 1.6h0a1.6 1.6 0 0 1 -1.6 -1.6v-12a1.6 1.6 0 0 1 1.6 -1.6z', 'k'], ['M8.65 9h6.7a0.65 0.65 0 0 1 0.65 0.65v0a0.65 0.65 0 0 1 -0.65 0.65h-6.7a0.65 0.65 0 0 1 -0.65 -0.65v0a0.65 0.65 0 0 1 0.65 -0.65z', 'w'], ['M8.65 12h6.7a0.65 0.65 0 0 1 0.65 0.65v0a0.65 0.65 0 0 1 -0.65 0.65h-6.7a0.65 0.65 0 0 1 -0.65 -0.65v0a0.65 0.65 0 0 1 0.65 -0.65z', 'w'], ['M8.65 15h3.7a0.65 0.65 0 0 1 0.65 0.65v0a0.65 0.65 0 0 1 -0.65 0.65h-3.7a0.65 0.65 0 0 1 -0.65 -0.65v0a0.65 0.65 0 0 1 0.65 -0.65z', 'w']],
  shieldstar: [['M12 2.4L4.6 5.4v6c0 4.7 3.1 8.9 7.4 10 4.3-1.1 7.4-5.3 7.4-10v-6z'], ['M12 6.6L13.23 9.7L16.57 9.92L14 12.05L14.82 15.28L12 13.5L9.18 15.28L10 12.05L7.43 9.92L10.77 9.7z', 'w']],
};
  var ICON_GROUPS = [['contact', ['call', 'phone', 'mail', 'pin', 'globe', 'link', 'chat', 'send', 'wifi', 'bell']], ['biz', ['cart', 'bag', 'tag', 'percent', 'card', 'dollar', 'crown', 'verified', 'trend', 'megaphone', 'bulb', 'rocket']], ['life', ['home', 'car', 'food', 'coffee', 'gift', 'cake', 'gym', 'sun', 'cloud', 'heart', 'star', 'flag']], ['media', ['camera', 'music', 'mic', 'play', 'palette', 'pencil', 'scissors', 'laptop', 'code', 'qrbox']], ['people', ['person', 'group', 'school', 'book', 'trophy', 'medal', 'like', 'check', 'fire', 'bolt', 'spark', 'arrow', 'calendar', 'clock']], ['food', ['burger', 'pizza', 'cutlery', 'drink', 'icecream', 'apple', 'chefhat', 'wine']], ['transport', ['bus', 'truck', 'plane', 'boat', 'bicycle', 'taxi', 'fuel', 'traffic']], ['estate', ['building', 'house', 'key', 'forsale', 'bed', 'sofa', 'bath', 'garden']], ['edu', ['cap', 'openbook', 'blackboard', 'backpack', 'atom', 'ruler', 'notebook', 'pen']], ['health', ['medkit', 'pill', 'syringe', 'pulse', 'tooth', 'drop', 'hospital', 'bandage']], ['sport', ['soccer', 'basketball', 'dumbbell', 'stopwatch', 'target', 'whistle', 'finishflag', 'racket']], ['tech', ['smartphone', 'monitor', 'chip', 'gear', 'shield', 'server', 'headset', 'battery']], ['money', ['coin', 'banknote', 'wallet', 'piggy', 'bars', 'receipt', 'bank', 'calculator']], ['nature', ['leaf', 'pine', 'flower', 'mountain', 'moon', 'rain', 'snow', 'paw']], ['travel', ['suitcase', 'tent', 'compass', 'map', 'palm', 'ticket', 'anchor', 'passport']], ['fashion', ['tshirt', 'dress', 'glasses', 'lipstick', 'perfume', 'diamond', 'hanger', 'ring']], ['events', ['balloon', 'popper', 'rings', 'toast', 'candle', 'firework', 'invite', 'cupcake']], ['tools', ['hammer', 'wrench', 'roller', 'helmet', 'plug', 'bricks', 'ladder', 'toolbox']], ['awards', ['rosette', 'podium', 'certificate', 'seal', 'laurel', 'rating', 'scroll', 'shieldstar']]];
  var ICON_IDS = Object.keys(ICON_LIB);
  var P2D = {};
  function iconPaths(id) {
    if (P2D[id]) return P2D[id]; var def = ICON_LIB[id]; if (!def) return []; var out = [];
    def.forEach(function (it) { try { out.push([new Path2D(it[0]), it[1] || 'a']); } catch (e) { /* tracé ignoré */ } });
    P2D[id] = out; return out;
  }
  function drawIconEl(c, W, el) {
    var size = el.w * W, s = size / 24, base = hexOk(el.col, '#14263f'), paths = iconPaths(el.ic), i;
    c.save(); c.scale(s, s); c.translate(-12, -12);
    var main = el.col2 ? gradFor(c, el, 24, 24, 12, 12) : base, two = mix(base, '#ffffff', 0.58), dark = mix(base, '#000000', 0.45);
    for (i = 0; i < paths.length; i++) { c.fillStyle = paths[i][1] === 'b' ? two : paths[i][1] === 'k' ? dark : paths[i][1] === 'w' ? '#ffffff' : main; c.fill(paths[i][0], 'evenodd'); }
    c.restore();
  }
  /* ---- Dessin à main levée : traits enregistrés (ils restent modifiables, gommables par trait, annulables). */
  function drawStrokes(c, W, H, el) {
    var m = Math.min(W, H);
    (el.strokes || []).forEach(function (s) {
      var p = s.p; if (!p || !p.length) return;
      c.save(); c.lineCap = s.k === 'marker' ? 'square' : 'round'; c.lineJoin = 'round'; c.strokeStyle = s.c; c.fillStyle = s.c; c.lineWidth = Math.max(1, s.w / 1000 * m); c.globalAlpha *= (s.o == null ? 100 : s.o) / 100 * (s.k === 'marker' ? 0.55 : 1);
      if (p.length === 1) { c.beginPath(); c.arc(p[0][0] * W, p[0][1] * H, c.lineWidth / 2, 0, 6.2832); c.fill(); }
      else {
        c.beginPath(); c.moveTo(p[0][0] * W, p[0][1] * H);
        for (var i = 1; i < p.length - 1; i++) { var mx = (p[i][0] + p[i + 1][0]) / 2 * W, my = (p[i][1] + p[i + 1][1]) / 2 * H; c.quadraticCurveTo(p[i][0] * W, p[i][1] * H, mx, my); }
        c.lineTo(p[p.length - 1][0] * W, p[p.length - 1][1] * H); c.stroke();
      }
      c.restore();
    });
  }
  var EDIT = false;
  function imgBox(el, W, img) {
    var iw = (img && (img.naturalWidth || img.width)) || 4, ih = (img && (img.naturalHeight || img.height)) || 3, cr = el.crop || { l: 0, t: 0, r: 0, b: 0 };
    if (el.fr) {
      var fw = el.w * W, fh = fw * el.fr, fa = fw / fh, ia = iw / ih, cw, chh, z = Math.max(1, (el.fz || 100) / 100);
      if (ia > fa) { chh = ih; cw = ih * fa; } else { cw = iw; chh = iw / fa; }
      cw /= z; chh /= z;
      return { w: fw, h: fh, sx: (iw - cw) * (0.5 + (el.fx || 0) / 100), sy: (ih - chh) * (0.5 + (el.fy || 0) / 100), sw: cw, sh: chh };
    }
    var sw = iw * (1 - (cr.l + cr.r) / 100), sh = ih * (1 - (cr.t + cr.b) / 100), w = el.w * W, h = w * sh / Math.max(1, sw);
    return { w: w, h: h, sx: iw * cr.l / 100, sy: ih * cr.t / 100, sw: sw, sh: sh };
  }
  /* Taille de l'élément dans son propre repère : sert au dessin, à la sélection et à l'alignement. */
  function elSize(c, W, H, el, imgs) {
    if (el.t === 'text') { var r = drawText(c, W, H, el, true); return { w: Math.max(r.w, W * 0.04), h: Math.max(r.h, W * 0.03) * (el.sty && el.sty !== 100 ? el.sty / 100 : 1) }; }
    if (el.t === 'img') { var b = imgBox(el, W, imgs[el.iid]); return { w: b.w, h: b.h }; }
    if (el.t === 'icon') return { w: el.w * W, h: el.w * W };
    if (el.t === 'draw') return { w: W, h: H };
    return { w: el.w * W, h: el.h * H };
  }
  function drawPlaceholder(c, b, el) {
    var m = Math.min(b.w, b.h);
    var th = EDIT === 'thumb';
    c.save(); shapePath(c, el.mk && el.mk !== 'none' ? (el.mk === 'squircle' ? 'rect' : el.mk) : 'rect', b.w, b.h, el.mk === 'squircle' ? 38 : (el.rad || 0));
    c.fillStyle = th ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.86)'; c.fill(); c.lineWidth = Math.max(2, m * 0.012); c.setLineDash([m * 0.04, m * 0.03]); c.strokeStyle = 'rgba(29,79,145,0.85)'; c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(29,79,145,0.9)'; c.lineWidth = Math.max(2.5, m * 0.02); c.lineCap = 'round'; c.lineJoin = 'round';
    var s = m * 0.16; c.strokeRect(-s, -s * 0.8, s * 2, s * 1.6); c.beginPath(); c.arc(-s * 0.45, -s * 0.28, s * 0.2, 0, 6.2832); c.moveTo(-s, s * 0.8); c.lineTo(-s * 0.2, s * 0.05); c.lineTo(s * 0.35, s * 0.55); c.lineTo(s * 0.6, s * 0.3); c.lineTo(s, s * 0.75); c.stroke();
    if (!th) { c.fillStyle = 'rgba(29,79,145,0.95)'; c.font = '800 ' + Math.max(10, m * 0.065) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tr('ph_photo'), 0, s * 1.55); } c.restore();
  }
  function maskKindPath(c, mk, w, h, rad) { shapePath(c, mk === 'squircle' ? 'rect' : mk === 'none' || !mk ? 'rect' : mk, w, h, mk === 'squircle' ? 38 : (mk && mk !== 'none' ? 0 : rad || 0)); }
  function drawImgEl(c, W, H, el, imgs) {
    var img = imgs[el.iid], b = imgBox(el, W, img);
    if (!img) { if (EDIT && el.fr) drawPlaceholder(c, b, el); return; }
    var hasMask = el.mk && el.mk !== 'none', fd = +el.fd || 0, need = Math.min(2400, Math.round(Math.max(b.w, b.h) * 1.05)), s = adjustedSrc(img, el, b, need), m = Math.min(b.w, b.h);
    if (el.sh) { shadowOn(c, el, b.w, [4, 1.2]); }
    if (hasMask || fd > 0) {
      var oc = mkCanvas(Math.max(2, Math.round(b.w)), Math.max(2, Math.round(b.h))), o = oc.getContext('2d'), dir = el.fdd || 'b', f = Math.max(0.02, fd / 100);
      o.imageSmoothingQuality = 'high'; o.drawImage(s.src, s.sx, s.sy, s.sw, s.sh, 0, 0, oc.width, oc.height);
      if (hasMask) { o.globalCompositeOperation = 'destination-in'; o.save(); o.translate(oc.width / 2, oc.height / 2); maskKindPath(o, el.mk, oc.width, oc.height, el.rad); o.fillStyle = '#000'; o.fill(); o.restore(); }
      if (fd > 0) {
        o.globalCompositeOperation = 'destination-in';
        var fade = function (x0, y0, x1, y1) { var g = o.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, 0, oc.width, oc.height); };
        var inv = function (x0, y0, x1, y1) { var g = o.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); o.fillStyle = g; o.fillRect(0, 0, oc.width, oc.height); };
        var fw = oc.width * f, fh = oc.height * f, cw = oc.width, ch = oc.height;
        if (dir === 'b' || dir === 'y' || dir === 'o') fade(0, ch - fh, 0, ch);
        if (dir === 't' || dir === 'y' || dir === 'o') inv(0, 0, 0, fh);
        if (dir === 'r' || dir === 'x' || dir === 'o') fade(cw - fw, 0, cw, 0);
        if (dir === 'l' || dir === 'x' || dir === 'o') inv(0, 0, fw, 0);
      }
      c.drawImage(oc, -b.w / 2, -b.h / 2, b.w, b.h);
      if (el.bw) { c.shadowColor = 'transparent'; c.lineWidth = el.bw * Math.min(W, H) / 400; c.strokeStyle = el.bc || '#ffffff'; maskKindPath(c, el.mk, b.w, b.h, el.rad); c.stroke(); }
    } else {
      c.save(); shapePath(c, 'rect', b.w, b.h, el.rad || 0); c.clip();
      c.drawImage(s.src, s.sx, s.sy, s.sw, s.sh, -b.w / 2, -b.h / 2, b.w, b.h); c.restore();
      if (el.bw) { c.shadowColor = 'transparent'; c.lineWidth = el.bw * Math.min(W, H) / 400; c.strokeStyle = el.bc || '#ffffff'; shapePath(c, 'rect', b.w, b.h, el.rad || 0); c.stroke(); }
    }
    void m;
  }
  /* V64 : flou d'un texte, d'une forme ou d'une icône (sans « ctx.filter », donc identique sur tous les téléphones). */
  function drawBlurEl(c, W, H, el, imgs) {
    var off = mkCanvas(W, H), g = off.getContext('2d');
    drawEl(g, W, H, Object.assign({}, el, { bl: 0, op: 100 }), imgs);
    softBlur(off, el.bl * Math.min(W, H) / 400);
    c.save(); c.globalAlpha = clamp(el.op == null ? 100 : el.op, 0, 100) / 100; c.drawImage(off, 0, 0, W, H); c.restore();
  }
  function drawEl(c, W, H, el, imgs) {
    if (el.hide) return;
    if (el.bl > 0 && el.t !== 'img') { drawBlurEl(c, W, H, el, imgs); return; }
    c.save();
    c.translate(el.x * W, el.y * H); c.rotate((el.rot || 0) * Math.PI / 180);
    if (el.skx || el.sky) c.transform(1, Math.tan((el.sky || 0) * Math.PI / 180), Math.tan((el.skx || 0) * Math.PI / 180), 1, 0, 0);
    if (el.flip === 'x') c.scale(-1, 1); else if (el.flip === 'y') c.scale(1, -1);
    if (el.t === 'text' && el.sty && el.sty !== 100) c.scale(1, el.sty / 100);
    c.globalAlpha = clamp(el.op == null ? 100 : el.op, 0, 100) / 100;
    if (el.t === 'text') drawText(c, W, H, el, false);
    else if (el.t === 'img') drawImgEl(c, W, H, el, imgs);
    else if (el.t === 'icon') { if (el.sh) shadowOn(c, el, el.w * W, [12, 4]); drawIconEl(c, W, el); }
    else if (el.t === 'draw') { c.translate(-W / 2, -H / 2); drawStrokes(c, W, H, el); }
    else if (el.t === 'shape') {
      var w = el.w * W, h = el.h * H;
      if (el.sh) shadowOn(c, el, Math.min(w, h), [12, 4]);
      shapePath(c, el.kind, w, h, el.rad, el.pts);
      if (el.kind === 'ring' || el.kind === 'rframe') { c.lineWidth = Math.max(2, (el.bw || 6) * Math.min(W, H) / 400); c.strokeStyle = el.col2 ? gradFor(c, el, w, h) : el.col; c.lineJoin = 'round'; c.stroke(); }
      else {
        c.fillStyle = el.col2 ? gradFor(c, el, w, h) : el.col;
        c.fill();
        if (el.bw) { c.shadowColor = 'transparent'; c.lineWidth = el.bw * Math.min(W, H) / 400; c.strokeStyle = el.bc || '#ffffff'; c.lineJoin = 'round'; c.stroke(); }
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
    ['ad_poster', '', 'fm_adposter', 1200, 1800, 150], ['a4', '', 'fm_poster', 1240, 1754, 150], ['a3', '', 'fm_poster_a3', 1748, 2480, 150], ['a5', '', 'fm_flyer', 874, 1240, 150], ['card', '', 'fm_card', 1050, 600, 300], ['postcard', '', 'fm_postcard', 1772, 1181, 300], ['rollup', '', 'fm_rollup', 1000, 2400, 150],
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
  function newIcon(o) {
    var e = { t: 'icon', id: uid(), ic: 'star', x: 0.5, y: 0.5, w: 0.16, rot: 0, op: 100, col: '#f2c94c', col2: '', ga: 90, sh: false, flip: '', lock: false, hide: false };
    Object.keys(o || {}).forEach(function (k) { e[k] = o[k]; }); return e;
  }
  function newDraw(o) {
    var e = { t: 'draw', id: uid(), x: 0.5, y: 0.5, rot: 0, op: 100, strokes: [], lock: false, hide: false };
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
  var TPLS = ['promo', 'opening', 'pub_bold', 'pub_split', 'product', 'prod_hero', 'prod_dark', 'min', 'corp_report', 'corp_welcome', 'tech', 'tech_cyber', 'tech_app', 'event', 'concert', 'church', 'evt_party', 'evt_fest', 'conference', 'conf_summit', 'conf_talk', 'course', 'webinar', 'form_course', 'form_online', 'school', 'edu_back', 'edu_kids', 'menu', 'resto_menu2', 'resto_promo', 'salon', 'mode_collection', 'mode_beauty', 'rental', 'immo_sale', 'immo_rent', 'mkt_growth', 'mkt_social', 'hi', 'hl_story', 'hl_pill', 'quote', 'motiv', 'verse', 'thanks', 'soc_tip', 'soc_ask', 'birthday', 'bday_gold', 'bday_kids', 'wedding', 'invite', 'inv_elegant', 'inv_party', 'news', 'job', 'ann_notice', 'ann_hiring', 'sale', 'bfriday', 'promo_flash', 'promo_week', 'flyer_biz', 'fitness', 'serv_list', 'serv_pro', 'card', 'card_dark', 'card_gold', 'ref_agence', 'ref_bday_blue', 'ref_design_prix', 'ref_formation', 'ref_concert', 'ref_bday_ribbons', 'ref_semaine', 'ref_car', 'ref_pourquoi', 'ref_business', 'ref_artiste', 'ref_domaine', 'ref_celebration', 'ref_weekend', 'q_besoin', 'q_booster', 'q_qualite', 'q_lipanda', 'q_caleb', 'q_lundi', 'q_dimanche', 'q_semaine_j', 'q_simplicite', 'q_debut', 'q_concevoir', 'q_onedaygo', 'q_formation_ia', 'q_lunettes', 'q_bday_rubans', 'q_bday_bleu', 'q_bday_or', 'q_bday_rouge', 'q_bday_violet', 'q_bday_fenetre', 'blank', 'wed_classic', 'wed_floral', 'wed_night', 'con_neon', 'con_stage', 'auto_sale', 'auto_rental', 'auto_garage', 'beauty_spa', 'beauty_makeup', 'beauty_hair', 'mode_lookbook', 'mode_sale', 'banner_promo', 'banner_shop', 'banner_join', 'cover_biz', 'cover_channel', 'cover_video', 'igp_tip', 'igp_launch', 'igp_offer', 'fbp_announce', 'fbp_open', 'fbp_community', 'ytt_howto', 'ytt_vs', 'ytt_top', 'mkt_digital', 'ref_concert_torn', 'ref_savedate', 'ref_wa_qr', 'ref_hashtags', 'ref_headline', 'ref_newpost', 'ref_paper_hole', 'ref_fonts_story', 'ref_signature'];
  var TPL_CATS = ['all', 'pub', 'corp', 'event', 'bday', 'wed', 'concert', 'resto', 'immo', 'auto', 'tech', 'edu', 'mode', 'beauty', 'social', 'mkt', 'promo', 'card', 'invite', 'banner', 'cover', 'igpost', 'fbpost', 'ytthumb', 'prod', 'conf', 'form', 'ann', 'serv'];
  var TPL_META = { promo: 'pub', opening: 'pub', pub_bold: 'pub', pub_split: 'pub', product: 'prod', prod_hero: 'prod', prod_dark: 'prod', min: 'corp', corp_report: 'corp', corp_welcome: 'corp', tech: 'tech', tech_cyber: 'tech', tech_app: 'tech', event: 'event', concert: 'concert', church: 'event', evt_party: 'event', evt_fest: 'event', conference: 'conf', conf_summit: 'conf', conf_talk: 'conf', course: 'form', webinar: 'form', form_course: 'form', form_online: 'form', school: 'edu', edu_back: 'edu', edu_kids: 'edu', menu: 'resto', resto_menu2: 'resto', resto_promo: 'resto', salon: 'beauty', mode_collection: 'mode', mode_beauty: 'beauty', rental: 'immo', immo_sale: 'immo', immo_rent: 'immo', mkt_growth: 'mkt', mkt_social: 'mkt', hi: 'social', hl_story: 'social', hl_pill: 'social', quote: 'social', motiv: 'social', verse: 'social', thanks: 'social', soc_tip: 'social', soc_ask: 'social', birthday: 'bday', bday_gold: 'bday', bday_kids: 'bday', wedding: 'invite', invite: 'invite', inv_elegant: 'invite', inv_party: 'invite', news: 'ann', job: 'ann', ann_notice: 'ann', ann_hiring: 'ann', sale: 'promo', bfriday: 'promo', promo_flash: 'promo', promo_week: 'promo', flyer_biz: 'serv', fitness: 'serv', serv_list: 'serv', serv_pro: 'serv', card: 'card', card_dark: 'card', card_gold: 'card', ref_agence: 'corp', ref_bday_blue: 'bday', ref_design_prix: 'form', ref_formation: 'form', ref_concert: 'concert', ref_bday_ribbons: 'bday', ref_semaine: 'social', ref_car: 'auto', ref_pourquoi: 'pub', ref_business: 'pub', ref_artiste: 'social', ref_domaine: 'promo', ref_celebration: 'event', ref_weekend: 'prod', q_besoin: 'pub', q_booster: 'promo', q_qualite: 'pub', q_lipanda: 'event', q_caleb: 'bday', q_lundi: 'social', q_dimanche: 'social', q_semaine_j: 'social', q_simplicite: 'social', q_debut: 'social', q_concevoir: 'pub', q_onedaygo: 'event', q_formation_ia: 'form', q_lunettes: 'event', q_bday_rubans: 'bday', q_bday_bleu: 'bday', q_bday_or: 'bday', q_bday_rouge: 'bday', q_bday_violet: 'bday', q_bday_fenetre: 'bday', wed_classic: 'wed', wed_floral: 'wed', wed_night: 'wed', con_neon: 'concert', con_stage: 'concert', auto_sale: 'auto', auto_rental: 'auto', auto_garage: 'auto', beauty_spa: 'beauty', beauty_makeup: 'beauty', beauty_hair: 'beauty', mode_lookbook: 'mode', mode_sale: 'mode', banner_promo: 'banner', banner_shop: 'banner', banner_join: 'banner', cover_biz: 'cover', cover_channel: 'cover', cover_video: 'cover', igp_tip: 'igpost', igp_launch: 'igpost', igp_offer: 'igpost', fbp_announce: 'fbpost', fbp_open: 'fbpost', fbp_community: 'fbpost', ytt_howto: 'ytthumb', ytt_vs: 'ytthumb', ytt_top: 'ytthumb', mkt_digital: 'mkt', ref_concert_torn: 'concert', ref_savedate: 'event', ref_wa_qr: 'social', ref_hashtags: 'social', ref_headline: 'social', ref_newpost: 'social', ref_paper_hole: 'pub', ref_fonts_story: 'social', ref_signature: 'social' };
  /* Fond « scène » pour un modèle : couleurs par défaut de la scène, ou d'une palette. */
  function scBg(id, sd, pal, cols) {
    var c = SC_BY[id] || SC_BY.sunset;
    if (pal) { var q = PALS.filter(function (p) { return p[0] === pal; })[0]; if (q) c = q; }
    if (cols) c = [id, cols[0], cols[1], cols[2]];
    return { k: 'lin', c1: c[1], c2: c[2], c3: c[3], a: 0, sc: id, sd: sd | 0 };
  }
  var INK = '#ffffff', GOLD = '#f2c94c', NAVY = '#14263f';
  /* ================================================================ MODÈLES PROFESSIONNELS (composants)
     Mêmes briques que les affiches de référence : gros titre condensé + mot en écriture, barres d'infos arrondies avec icônes,
     étiquettes inclinées, badges ronds, cartes de prix, QR, listes à cocher, cadres photo. Tout est modifiable ensuite. */
  function K(fm) {
    var f = FM[fm] || FM.ig_post, n = 0, k = { fm: fm, W: f[3], H: f[4], r: f[3] / f[4], u: f[3] / Math.min(f[3], f[4]) };
    k.sq = function (w) { return w * k.r; };
    k.fs = function (a) { return a * 100 * k.u; };
    k.g = function () { return 'tg' + (++n); };
    k.T = function (spec, o) { var e = newText(Object.assign({ txt: /^p[ht]_/.test(spec) ? tr(spec) : spec, f: 'mon', b: true, sz: 5, col: '#ffffff', w: 0.84 }, o)); if (e.al !== 'c') e.bx = true; return e; };
    k.S = function (o) { return newShape(o); };
    k.I = function (o) { return newIcon(o); };
    k.P = function (o) { return newImg('', Object.assign({ w: 0.6, fr: 1, mk: 'none' }, o)); };
    return k;
  }
  function cHead(k, y, a, b, o) {
    o = o || {}; var g = k.g(), out = [];
    out.push(k.T(a, { f: o.f1 || 'ant', b: !!o.b1, up: true, sz: o.sz1 || 40, y: y, x: o.x || 0.5, col: o.c1 || '#ffffff', w: o.w || 0.9, wm: 'fit', lh: 95, gid: g, sh: !!o.sh, al: o.al || 'c', ls: o.ls || 0 }));
    if (b) out.push(k.T(b, { f: o.f2 || 'gv', b: false, sz: o.sz2 || 20, y: y + (o.dy == null ? 0.085 : o.dy), x: o.x2 == null ? (o.x || 0.5) : o.x2, col: o.c2 || '#f2c94c', w: o.w2 || 0.7, wm: 'fit', rot: o.rot2 == null ? -5 : o.rot2, gid: g, sh: true, al: o.al || 'c' }));
    return out;
  }
  function cBar(k, Y, o) {
    o = o || {}; var g = k.g(), w = o.w || 0.86, x = o.x == null ? 0.5 : o.x, bh = o.bh || 0.1, cd = bh * 0.76, c = o.c || '#1d4f91', lx = x - w / 2 + bh / 2, tw = w - bh - 0.04;
    return [
      k.S({ kind: 'rect', x: x, y: Y, w: w, h: k.sq(bh), rad: 100, col: c, sh: !o.flat, gid: g }),
      k.S({ kind: 'circle', x: lx, y: Y, w: cd, h: k.sq(cd), col: o.cc || '#ffffff', gid: g }),
      k.I({ ic: o.ic || 'call', x: lx, y: Y, w: cd * 0.56, col: o.icc || c, gid: g }),
      k.T(o.txt || 'ph_phone', { x: x - w / 2 + bh + tw / 2, y: Y, w: tw, sz: k.fs(bh * 0.4), col: o.tc || '#ffffff', wm: 'fit', gid: g })
    ];
  }
  function cGlass(k, Y, o) {
    o = o || {}; var g = k.g(), w = o.w || 0.9, bh = o.bh || 0.11;
    return [
      k.S({ kind: 'rect', x: 0.5, y: Y, w: w, h: k.sq(bh), rad: 60, col: '#ffffff', op: 26, bw: 2, bc: '#ffffff', gid: g }),
      k.I({ ic: 'call', x: 0.5 - w / 2 + bh * 0.7, y: Y, w: bh * 0.42, col: '#ffffff', gid: g }), k.T(o.t1 || 'ph_phone', { x: 0.36, y: Y, w: 0.34, sz: k.fs(bh * 0.33), gid: g, wm: 'fit' }),
      k.I({ ic: 'globe', x: 0.62, y: Y, w: bh * 0.42, col: '#ffffff', gid: g }), k.T(o.t2 || 'www.exemple.com', { x: 0.8, y: Y, w: 0.25, sz: k.fs(bh * 0.28), gid: g, wm: 'fit' })
    ];
  }
  function cTicket(k, x, Y, spec, o) {
    o = o || {}; var g = k.g(), w = o.w || 0.4, rot = o.rot == null ? -8 : o.rot;
    return [k.S({ kind: 'ticket', x: x, y: Y, w: w, h: k.sq(w * 0.34), rot: rot, col: o.c || '#f2c94c', sh: true, gid: g }),
      k.T(spec, { x: x, y: Y, w: w * 0.8, rot: rot, sz: k.fs(w * 0.17), f: o.f || 'ant', b: false, up: true, col: o.tc || '#14263f', wm: 'fit', gid: g })];
  }
  function cBadge(k, x, Y, d, o) {
    o = o || {}; var g = k.g();
    return [k.S({ kind: 'circle', x: x, y: Y, w: d, h: k.sq(d), col: o.c || '#f2c94c', sh: true, gid: g }), k.S({ kind: 'ring', x: x, y: Y, w: d * 1.12, h: k.sq(d * 1.12), col: o.rc || '#ffffff', bw: 3, gid: g }),
      k.T(o.num || '20', { x: x, y: Y - d * 0.07 * k.r, w: d * 0.8, sz: k.fs(d * 0.5), f: 'ant', b: false, col: o.tc || '#14263f', wm: 'fit', gid: g }),
      k.T(o.mon || 'ph_mon', { x: x, y: Y + d * 0.27 * k.r, w: d * 0.7, sz: k.fs(d * 0.17), col: o.tc || '#14263f', wm: 'fit', gid: g })];
  }
  function cPrice(k, x, Y, w, o) {
    o = o || {}; var g = k.g(), h = w * 0.62;
    return [k.S({ kind: 'rect', x: x, y: Y, w: w, h: k.sq(h), rad: 14, col: o.c || '#ffffff', sh: true, gid: g }),
      k.T(o.top || 'ph_from', { x: x, y: Y - h * 0.27 * k.r, w: w * 0.86, sz: k.fs(w * 0.085), col: o.tc || '#4a5b73', gid: g, wm: 'fit' }),
      k.T(o.price || 'ph_price', { x: x, y: Y + h * 0.1 * k.r, w: w * 0.86, sz: k.fs(w * 0.3), f: 'ant', b: false, col: o.pc || '#e63946', gid: g, wm: 'fit' })];
  }
  function cQr(k, x, Y, w, o) {
    o = o || {}; var g = k.g();
    return [k.S({ kind: 'rect', x: x, y: Y, w: w, h: k.sq(w), rad: 10, col: '#ffffff', sh: true, gid: g }), k.I({ ic: 'qrbox', x: x, y: Y, w: w * 0.72, col: '#14263f', gid: g }),
      k.T('ph_qr', { x: x, y: Y + k.sq(w) / 2 + 0.03, w: w * 1.4, sz: k.fs(w * 0.1), col: o.tc || '#ffffff', wm: 'fit', gid: g })];
  }
  function cCheck(k, x, Y, w, keys, o) {
    o = o || {}; var g = k.g(), p = o.p || 0.07, n = keys.length, out = [k.S({ kind: 'rect', x: x, y: Y, w: w, h: n * p + p * 0.6, rad: 12, col: o.c || '#ffffff', op: o.op || 100, sh: true, gid: g })];
    keys.forEach(function (s, i) {
      var yy = Y + (i - (n - 1) / 2) * p;
      out.push(k.I({ ic: 'check', x: x - w / 2 + 0.07, y: yy, w: 0.055, col: o.ic || '#2f9e44', gid: g }), k.T(s, { x: x + 0.03, y: yy, w: w - 0.18, sz: k.fs(w * 0.075), al: 'l', col: o.tc || '#14263f', wm: 'fit', gid: g }));
    });
    return out;
  }
  function cList(k, x, Y, w, keys, o) {
    o = o || {}; var g = k.g(), p = o.p || 0.07, n = keys.length, out = [];
    keys.forEach(function (s, i) {
      var yy = Y + (i - (n - 1) / 2) * p;
      out.push(k.I({ ic: o.icon || 'check', x: x - w / 2 + 0.03, y: yy, w: 0.05, col: o.ic || '#f2c94c', gid: g }), k.T(s, { x: x + 0.03, y: yy, w: w - 0.08, sz: k.fs(w * 0.07), al: 'l', b: o.b !== false, col: o.tc || '#ffffff', wm: 'fit', gid: g, f: o.f || 'mon' }));
    });
    return out;
  }
  function cWave(k, Y, c1, c2) { return [k.S({ kind: 'wave', x: 0.5, y: Y - 0.015, w: 1.02, h: k.sq(0.2), col: c1, op: 60 }), k.S({ kind: 'wave', x: 0.5, y: Y + 0.03, w: 1.02, h: k.sq(0.2), col: c2 })]; }
  function cIcons(k, Y, list, o) {
    o = o || {}; var out = [], n = list.length, w = o.w || 0.88, cd = o.cd || 0.15, gap = w / n, x0 = 0.5 - w / 2 + gap / 2;
    list.forEach(function (it, i) {
      var g = k.g(), x = x0 + i * gap;
      out.push(k.S({ kind: 'circle', x: x, y: Y, w: cd, h: k.sq(cd), col: o.c || '#ffffff', sh: true, gid: g }), k.I({ ic: it[0], x: x, y: Y, w: cd * 0.52, col: o.icc || '#1d4f91', gid: g }),
        k.T(it[1], { x: x, y: Y + k.sq(cd) / 2 + (o.ly || 0.04), w: gap * 0.96, sz: k.fs(Math.min(0.036, gap * 0.15)), col: o.tc || '#ffffff', wm: 'fit', gid: g }));
    });
    return out;
  }
  function tpl(fm, bg, els, o) { o = o || {}; return { fm: fm, bgi: 0, bg: bg, dc: o.dc || 'none', dcc: o.dcc || '', els: tflat(els) }; }
  function tflat(a) { var o = []; (function f(x) { if (Array.isArray(x)) x.forEach(f); else if (x) o.push(x); })(a); return o; }
  var NT = {};
  /* ---- 1. Publicité commerciale */
  NT.pub_bold = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('sunburst', 1), [
      cHead(k, 0.15, 'ph_promo_t', 'pt_exclu', { sz1: 40, sz2: 18, dy: 0.1, sh: true }),
      [k.P({ x: 0.5, y: 0.55, w: 0.56, fr: 1, mk: 'circle', bw: 6, bc: '#ffffff', sh: true })],
      cTicket(k, 0.22, 0.4, 'ph_new', { w: 0.34 }), cPrice(k, 0.8, 0.74, 0.32), cBar(k, 0.93, { w: 0.84, c: NAVY, icc: NAVY })
    ]);
  };
  NT.pub_split = function () {
    var k = K('a4');
    return tpl('a4', { k: 'solid', c1: '#f4f1ea' }, [
      [k.P({ x: 0.5, y: 0.2, w: 1, fr: 0.56 })],
      [k.S({ kind: 'rect', x: 0.5, y: 0.73, w: 1.02, h: 0.56, col: NAVY })], cWave(k, 0.46, '#1d4f91', NAVY),
      cHead(k, 0.6, 'ph_promo_t', 'pt_best', { sz1: 40, sz2: 17, dy: 0.075, c2: GOLD }),
      [k.T('ph_promo_s', { f: 'lora', b: false, sz: 4, y: 0.75, col: '#d6e4f5', w: 0.8 })],
      cTicket(k, 0.8, 0.46, 'ph_new', { w: 0.3 }), cBar(k, 0.89, { w: 0.84, c: GOLD, tc: NAVY, icc: NAVY, cc: NAVY, ic: 'call' }).map(function (e) { if (e.t === 'icon') e.col = GOLD; return e; })
    ]);
  };
  /* ---- 2. Promotion de produits */
  NT.prod_hero = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'solid', c1: '#eef3fa', p: 'dots', pc: '#1d4f91', po: 6 }, [
      [k.S({ kind: 'circle', x: 0.5, y: 0.55, w: 0.7, h: 0.7, col: '#1d4f91' })], [k.P({ x: 0.5, y: 0.55, w: 0.62, fr: 1, mk: 'circle', sh: true })],
      [k.T('ph_title', { f: 'ant', b: false, up: true, sz: 15, y: 0.1, col: NAVY, w: 0.8, wm: 'fit' }), k.T('ph_new', { f: 'gv', b: false, sz: 16, x: 0.2, y: 0.24, col: '#e63946', w: 0.3, wm: 'fit', rot: -12 })],
      cPrice(k, 0.8, 0.8, 0.28), cBar(k, 0.95, { w: 0.62, x: 0.36, bh: 0.075, c: NAVY, icc: NAVY })
    ]);
  };
  NT.prod_dark = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'lin', c1: '#0b0b0b', c2: '#2a2112', a: 160, fx: 'glow', fxc: '#d4af37', fxo: 50 }, [
      [k.T('ph_new', { f: 'ant', b: false, up: true, sz: 60, y: 0.3, col: '#d4af37', op: 18, w: 0.96, wm: 'fit' })],
      [k.P({ x: 0.5, y: 0.3, w: 0.74, fr: 1.0, mk: 'none', fd: 'b', fdd: 40 })],
      cHead(k, 0.6, 'ph_title', 'pt_best', { sz1: 16, sz2: 15, c1: '#ffffff', c2: '#d4af37', dy: 0.08, w: 0.82 }),
      cPrice(k, 0.2, 0.85, 0.26, { c: '#d4af37', tc: NAVY, pc: NAVY }), cBar(k, 0.85, { w: 0.56, x: 0.68, bh: 0.09, c: '#d4af37', tc: NAVY, icc: NAVY, cc: '#ffffff', ic: 'cart', txt: 'ph_cta' }).map(function (e) { if (e.t === 'icon') e.col = NAVY; return e; })
    ]);
  };
  /* ---- 3. Communication d'entreprise */
  NT.corp_report = function () {
    var k = K('li_post');
    return tpl('li_post', { k: 'solid', c1: '#14263f', p: 'tri', pc: '#1d4f91', po: 14 }, [
      [k.S({ kind: 'rect', x: 0.07, y: 0.42, w: 0.008, h: 0.5, col: GOLD }), k.T('ph_notice', { f: 'mon', sz: 3.4, al: 'l', x: 0.38, y: 0.2, w: 0.52, col: GOLD, up: true, ls: 18, wm: 'one' }),
        k.T('pt_report', { f: 'ant', b: false, up: true, sz: 17, al: 'l', x: 0.38, y: 0.4, w: 0.52, col: '#ffffff', wm: 'fit' }), k.T('ph_sub', { f: 'lora', b: false, sz: 4.6, al: 'l', x: 0.38, y: 0.58, w: 0.52, col: '#cfd9e8' })],
      [k.P({ x: 0.8, y: 0.45, w: 0.28, fr: 1, mk: 'circle', bw: 8, bc: '#ffffff', sh: true })], cBar(k, 0.89, { w: 0.5, x: 0.31, bh: 0.055, c: '#1d4f91', icc: '#1d4f91' })
    ]);
  };
  NT.corp_welcome = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#ffffff', p: 'dots', pc: '#1d4f91', po: 6 }, [
      [k.P({ x: 0.5, y: 0.22, w: 0.32, fr: 1, mk: 'circle', bw: 8, bc: '#1d4f91' }), k.T('pt_welcome', { f: 'gv', b: false, sz: 28, y: 0.46, col: NAVY, w: 0.84, wm: 'fit' }), k.T('ph_sub', { f: 'lora', b: false, sz: 4.6, y: 0.57, col: '#4a5b73', w: 0.74 })],
      cList(k, 0.5, 0.71, 0.66, ['ph_chk1', 'ph_chk2', 'ph_chk3'], { tc: NAVY, ic: '#2f9e44', p: 0.06 }), cWave(k, 0.9, '#1d4f91', NAVY), [k.T('ph_phone', { f: 'pop', sz: 4.4, y: 0.95, col: '#ffffff', w: 0.7 })]
    ]);
  };
  /* ---- 4. Technologie et informatique */
  NT.tech_cyber = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('circuit', 1), [
      cHead(k, 0.14, 'ph_digital', null, { sz1: 22, w: 0.86 }),
      [k.S({ kind: 'ring', x: 0.5, y: 0.35, w: 0.26, h: k.sq(0.26), col: '#35e0ff', bw: 5 }), k.I({ ic: 'laptop', x: 0.5, y: 0.35, w: 0.14, col: '#35e0ff' }), k.T('ph_sub', { f: 'lora', b: false, sz: 4.4, y: 0.52, col: '#cfe8ff', w: 0.76 })],
      cCheck(k, 0.5, 0.69, 0.8, ['ph_chk1', 'ph_chk2', 'ph_chk3'], { c: '#04101f', op: 78, tc: '#ffffff', ic: '#35e0ff', p: 0.066 }),
      cBar(k, 0.92, { w: 0.84, c: '#35e0ff', tc: '#04101f', icc: '#04101f', cc: '#ffffff', ic: 'globe', txt: 'www.exemple.com' })
    ]);
  };
  NT.tech_app = function () {
    var k = K('ig_story');
    return tpl('ig_story', scBg('datagrid', 1), [
      cHead(k, 0.1, 'pt_newapp', null, { sz1: 22, w: 0.84, c1: '#ffffff' }),
      [k.S({ kind: 'rect', x: 0.5, y: 0.46, w: 0.5, h: 0.52, rad: 10, col: '#07120f', bw: 8, bc: '#5dffb2', sh: true }), k.P({ x: 0.5, y: 0.46, w: 0.44, fr: 1.85, rad: 6 })], cTicket(k, 0.76, 0.22, 'ph_new', { w: 0.32, c: '#5dffb2' }),
      cQr(k, 0.5, 0.8, 0.24), cBar(k, 0.94, { w: 0.76, c: '#5dffb2', tc: '#07120f', icc: '#07120f', cc: '#ffffff', ic: 'send', txt: 'pt_dl' })
    ]);
  };
  /* ---- 5. Événements */
  NT.evt_party = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('stage', 2), [
      cHead(k, 0.17, 'pt_party', 'pt_free', { sz1: 38, sz2: 17, dy: 0.1, c2: '#ffd89a', sh: true }),
      cBadge(k, 0.24, 0.52, 0.28, { num: '20' }), [k.T('ph_when', { f: 'ant', b: false, sz: 11, x: 0.68, y: 0.5, w: 0.5, col: GOLD, al: 'l', wm: 'fit' }), k.T('ph_event_t', { f: 'mon', sz: 4.6, x: 0.68, y: 0.6, w: 0.5, col: '#ffffff', al: 'l' })],
      cTicket(k, 0.78, 0.35, 'ph_new', { w: 0.32 }), cBar(k, 0.9, { w: 0.86, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#e0245e', ic: 'pin', txt: 'ph_where' })
    ]);
  };
  NT.evt_fest = function () {
    var k = K('a4');
    return tpl('a4', scBg('memphis', 1), [
      [k.T('pt_fest', { f: 'gv', b: false, sz: 26, y: 0.14, col: '#ffffff', w: 0.84, wm: 'fit', ol: 5, oc: NAVY, sh: true })],
      [k.S({ kind: 'rect', x: 0.5, y: 0.6, w: 0.86, h: 0.58, rad: 4, col: '#ffffff', sh: true })],
      cHead(k, 0.38, 'ph_event_t', null, { sz1: 30, c1: NAVY, w: 0.74 }), cBadge(k, 0.26, 0.58, 0.24, { c: '#e63946', rc: NAVY, tc: '#ffffff' }),
      [k.T('ph_when', { f: 'mon', sz: 5, x: 0.65, y: 0.55, w: 0.4, col: NAVY, al: 'l', wm: 'fit' }), k.T('ph_where', { f: 'lora', b: false, sz: 4.4, x: 0.65, y: 0.62, w: 0.4, col: '#4a5b73', al: 'l', wm: 'fit' })],
      cQr(k, 0.5, 0.76, 0.19, { tc: NAVY }), cBar(k, 0.94, { w: 0.84, c: NAVY, icc: NAVY })
    ]);
  };
  /* ---- 6. Conférences */
  NT.conf_summit = function () {
    var k = K('ig_post'), sp = [0.22, 0.5, 0.78];
    return tpl('ig_post', scBg('lowpoly', 2, 'royal'), [
      [k.S({ kind: 'rect', x: 0.5, y: 0.5, w: 1.05, h: 1.05, col: '#10092e', op: 52 })], cHead(k, 0.15, 'pt_summit', 'ph_conf', { sz1: 20, x: 0.42, w: 0.64, f2: 'mon', sz2: 5.4, dy: 0.09, c2: GOLD, rot2: 0, w2: 0.64 }),
      [k.T('pt_speakers', { f: 'mon', sz: 3.6, y: 0.37, col: GOLD, up: true, ls: 14, wm: 'one' })],
      [].concat.apply([], sp.map(function (x) { return [k.P({ x: x, y: 0.52, w: 0.22, fr: 1, mk: 'circle', bw: 5, bc: '#ffffff' }), k.T('ph_name', { x: x, y: 0.66, w: 0.26, sz: 3.4, wm: 'fit' }), k.T('ph_role', { x: x, y: 0.7, w: 0.26, sz: 2.8, b: false, col: '#cfd9e8', wm: 'fit' })]; })),
      cBadge(k, 0.85, 0.15, 0.16, { num: '20' }), cBar(k, 0.9, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#1d4f91', ic: 'pin', txt: 'ph_where' })
    ]);
  };
  NT.conf_talk = function () {
    var k = K('fb_event');
    return tpl('fb_event', { k: 'lin', c1: '#0b1f3a', c2: '#1d4f91', a: 120 }, [
      [k.P({ x: 0.2, y: 0.5, w: 0.25, fr: 1, mk: 'circle', bw: 8, bc: GOLD, sh: true }), k.T('ph_conf', { f: 'ant', b: false, up: true, sz: 12, al: 'l', x: 0.64, y: 0.36, w: 0.56, col: '#ffffff', wm: 'fit' }), k.T('ph_speaker', { f: 'gv', b: false, sz: 10, al: 'l', x: 0.64, y: 0.55, w: 0.56, col: GOLD, wm: 'fit' })],
      cTicket(k, 0.84, 0.15, 'ph_live', { w: 0.18, c: '#e63946', tc: '#ffffff' }), cBar(k, 0.82, { w: 0.5, x: 0.64, bh: 0.06, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#1d4f91', ic: 'calendar', txt: 'ph_when' })
    ]);
  };
  /* ---- 7. Formations */
  NT.form_course = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#14263f', p: 'dots', pc: '#ffffff', po: 7 }, [
      cTicket(k, 0.3, 0.09, 'ph_enroll', { w: 0.4, c: GOLD }), cHead(k, 0.2, 'ph_course', 'pt_cert', { sz1: 24, sz2: 17, dy: 0.1, w: 0.86 }),
      cCheck(k, 0.5, 0.52, 0.8, ['pt_mod1', 'pt_mod2', 'pt_mod3'], { p: 0.068 }), cBadge(k, 0.8, 0.74, 0.2, { num: '25', mon: 'ph_from' }),
      cBar(k, 0.9, { w: 0.56, x: 0.34, bh: 0.09, c: '#1d4f91', icc: '#1d4f91', ic: 'arrow', txt: 'ph_register' })
    ]);
  };
  NT.form_online = function () {
    var k = K('ig_story');
    return tpl('ig_story', scBg('clouds', 2), [
      cHead(k, 0.12, 'pt_online', 'pt_cert', { sz1: 30, sz2: 15, c1: NAVY, c2: '#1d4f91', dy: 0.065, w: 0.84 }),
      [k.S({ kind: 'circle', x: 0.5, y: 0.38, w: 0.5, h: k.sq(0.5), col: '#1d4f91', sh: true }), k.S({ kind: 'ring', x: 0.5, y: 0.38, w: 0.58, h: k.sq(0.58), col: '#ffffff', bw: 4 }), k.I({ ic: 'laptop', x: 0.5, y: 0.38, w: 0.28, col: '#ffffff' })],
      cIcons(k, 0.62, [['play', 'pt_ic_video'], ['pencil', 'pt_ic_quiz'], ['medal', 'pt_ic_cert']], { w: 0.84, cd: 0.17, tc: NAVY, icc: '#1d4f91' }),
      cBar(k, 0.9, { w: 0.84, c: NAVY, icc: NAVY, ic: 'arrow', txt: 'ph_register' })
    ]);
  };
  /* ---- 8. Éducation */
  NT.edu_back = function () {
    var k = K('a4');
    return tpl('a4', scBg('papercut', 1, 'ocean'), [
      cHead(k, 0.14, 'pt_back', 'ph_enroll', { sz1: 40, sz2: 16, dy: 0.09, w: 0.86, c2: '#ffd89a' }),
      [k.S({ kind: 'circle', x: 0.5, y: 0.37, w: 0.26, h: k.sq(0.26), col: '#ffffff', sh: true }), k.I({ ic: 'school', x: 0.5, y: 0.37, w: 0.15, col: '#1d4f91' })],
      cCheck(k, 0.5, 0.6, 0.78, ['pt_edu1', 'pt_edu2', 'pt_edu3'], { p: 0.07 }), cBar(k, 0.86, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#1d4f91', ic: 'pin', txt: 'ph_where' }), cBar(k, 0.94, { w: 0.84, c: NAVY, icc: NAVY })
    ]);
  };
  NT.edu_kids = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('confetti', 1, null, ['#ff7ab6', '#6a3de8', '#ffd24d']), [
      [k.T('pt_kids', { f: 'lil', b: false, sz: 17, y: 0.2, col: '#ffffff', w: 0.88, wm: 'fit', ol: 6, oc: NAVY, sh: true, lh: 105 })],
      cTicket(k, 0.78, 0.4, 'ph_enroll', { w: 0.38, c: GOLD, rot: 6 }),
      cIcons(k, 0.6, [['book', 'pt_ic_read'], ['pencil', 'pt_ic_write'], ['bulb', 'pt_ic_play']], { w: 0.84, cd: 0.2, tc: '#ffffff', icc: '#6a3de8' }), cBar(k, 0.9, { w: 0.84, c: NAVY, icc: NAVY })
    ]);
  };
  /* ---- 9. Restaurants */
  NT.resto_menu2 = function () {
    var k = K('a4'), d = ['ph_dish1', 'ph_dish2', 'ph_dish3', 'ph_dish4'];
    return tpl('a4', { k: 'solid', c1: '#1a1410', tx: 'grain', ti: 50 }, [
      [k.P({ x: 0.5, y: 0.17, w: 0.4, fr: 1, mk: 'circle', bw: 6, bc: '#d4af37' }), k.T('pt_menu_day', { f: 'gv', b: false, sz: 22, y: 0.35, col: '#d4af37', w: 0.8, wm: 'fit' })],
      [].concat.apply([], d.map(function (s, i) { return [k.T(s, { f: 'lora', b: false, sz: 5, y: 0.47 + i * 0.09, col: '#f3ead8', w: 0.76 }), k.S({ kind: 'rect', x: 0.5, y: 0.505 + i * 0.09, w: 0.5, h: 0.0016, col: '#d4af37', op: 60 })]; })),
      cBar(k, 0.91, { w: 0.84, c: '#d4af37', tc: '#1a1410', icc: '#1a1410', cc: '#ffffff', ic: 'pin', txt: 'ph_where' })
    ]);
  };
  NT.resto_promo = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('sunburst', 3, null, ['#c0392b', '#e67e22', '#ffd24d']), [
      [k.P({ x: 0.5, y: 0.46, w: 0.66, fr: 1, mk: 'circle', bw: 8, bc: '#ffffff', sh: true })],
      cHead(k, 0.13, 'pt_today_dish', null, { sz1: 30, sh: true, w: 0.86 }), [k.T('ph_new', { f: 'gv', b: false, sz: 17, x: 0.2, y: 0.22, col: '#ffffff', w: 0.3, wm: 'fit', rot: -10, sh: true })],
      cPrice(k, 0.8, 0.7, 0.28), cTicket(k, 0.24, 0.72, 'pt_deliv', { w: 0.42, c: NAVY, tc: '#ffffff' }), cBar(k, 0.92, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#c0392b' })
    ]);
  };
  /* ---- 10. Mode et beauté */
  NT.mode_collection = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('silk', 1, 'rose'), [
      cHead(k, 0.1, 'pt_coll', 'ph_new', { f1: 'bod', b1: true, sz1: 15, sz2: 15, dy: 0.085, c2: '#ffe9c2', w: 0.86 }),
      [k.P({ x: 0.3, y: 0.58, w: 0.46, fr: 1.45, mk: 'squircle', bw: 6, bc: '#ffffff', sh: true }), k.T('ph_sub', { f: 'cor', b: true, sz: 5.4, al: 'l', x: 0.76, y: 0.46, w: 0.38, col: '#fff4f6', wm: 'fit' })],
      cTicket(k, 0.76, 0.62, 'ph_sale', { w: 0.3 }), cGlass(k, 0.93)
    ]);
  };
  NT.mode_beauty = function () {
    var k = K('ig_story');
    return tpl('ig_story', { k: 'solid', c1: '#f7e9e3', tx: 'paper', ti: 60 }, [
      [k.P({ x: 0.5, y: 0.34, w: 0.74, fr: 1.2, mk: 'squircle', sh: true })], [k.T('pt_care', { f: 'gv', b: false, sz: 22, y: 0.63, col: '#8d4b5b', w: 0.84, wm: 'fit' }), k.T('ph_sub', { f: 'cor', b: true, sz: 5.2, y: 0.71, col: '#5b4636', w: 0.74 })],
      cTicket(k, 0.8, 0.09, 'ph_new', { w: 0.28, c: '#8d4b5b', tc: '#ffffff', rot: 8 }), cBar(k, 0.86, { w: 0.84, c: '#8d4b5b', icc: '#8d4b5b', ic: 'call' })
    ]);
  };
  /* ---- 11. Immobilier */
  NT.immo_sale = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('skyline', 1), [
      cHead(k, 0.1, 'pt_sale_h', 'pt_best', { sz1: 15, sz2: 15, dy: 0.085, c2: '#ffd9a0', w: 0.7 }),
      [k.P({ x: 0.5, y: 0.46, w: 0.86, fr: 0.6, rad: 18, sh: true })], cPrice(k, 0.76, 0.66, 0.3),
      cIcons(k, 0.8, [['home', 'pt_beds'], ['person', 'pt_baths'], ['car', 'pt_park']], { w: 0.84, cd: 0.11, ly: 0.03, tc: '#ffffff', icc: '#14263f' }),
      cBar(k, 0.94, { w: 0.84, bh: 0.08, c: NAVY, icc: NAVY })
    ]);
  };
  NT.immo_rent = function () {
    var k = K('a4');
    return tpl('a4', scBg('facade', 1), [
      [k.S({ kind: 'rect', x: 0.5, y: 0.5, w: 1.05, h: 1.05, col: '#0b1220', op: 55 })], cHead(k, 0.09, 'ph_rent', null, { sz1: 17, w: 0.7 }),
      [k.P({ x: 0.5, y: 0.35, w: 0.84, fr: 0.62, rad: 14, sh: true })], cCheck(k, 0.5, 0.64, 0.8, ['pt_beds', 'pt_baths', 'pt_park'], { p: 0.07 }),
      cPrice(k, 0.78, 0.5, 0.3, { top: 'ph_from' }), cBar(k, 0.89, { w: 0.84, c: GOLD, tc: NAVY, icc: NAVY, cc: NAVY }).map(function (e) { if (e.t === 'icon') e.col = GOLD; return e; })
    ]);
  };
  /* ---- 12. Marketing digital */
  NT.mkt_growth = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'mesh', c1: '#0b132b', c2: '#00c2a8', c3: '#3a86ff' }, [
      [k.S({ kind: 'circle', x: 0.5, y: 0.17, w: 0.2, h: k.sq(0.2), col: '#ffffff', sh: true }), k.I({ ic: 'trend', x: 0.5, y: 0.17, w: 0.11, col: '#00a896' }), k.T('pt_grow', { f: 'ant', b: false, up: true, sz: 13, y: 0.38, col: '#ffffff', w: 0.84, lh: 100, sh: true })],
      cList(k, 0.5, 0.6, 0.72, ['pt_mk1', 'pt_mk2', 'pt_mk3'], { p: 0.075, ic: '#ffd24d' }), cBar(k, 0.86, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#0b132b', ic: 'arrow', txt: 'ph_cta' })
    ]);
  };
  NT.mkt_social = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'mesh', c1: '#2a1052', c2: '#ff5fa2', c3: '#6a3de8' }, [
      cHead(k, 0.15, 'pt_social', 'ph_new', { sz1: 20, sz2: 15, dy: 0.115, w: 0.86, c2: '#ffe9c2' }),
      cIcons(k, 0.54, [['camera', 'pt_ic_content'], ['megaphone', 'pt_ic_ads'], ['trend', 'pt_ic_res']], { w: 0.84, cd: 0.2, tc: '#ffffff', icc: '#6a3de8' }), cBar(k, 0.88, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#e0245e', ic: 'chat', txt: 'ph_contact' })
    ]);
  };
  /* ---- 13. Réseaux sociaux */
  NT.soc_tip = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#f6f1e7', tx: 'paper', ti: 60 }, [
      cTicket(k, 0.28, 0.1, 'pt_tip', { w: 0.4, c: NAVY, tc: '#ffffff' }), [k.S({ kind: 'circle', x: 0.5, y: 0.27, w: 0.16, h: k.sq(0.16), col: GOLD, sh: true }), k.I({ ic: 'bulb', x: 0.5, y: 0.27, w: 0.09, col: NAVY })],
      [k.T('ph_quote', { f: 'cri_i', b: false, sz: 8.2, y: 0.5, col: NAVY, w: 0.76, lh: 130 }), k.S({ kind: 'rect', x: 0.5, y: 0.68, w: 0.14, h: 0.004, col: '#1d4f91' }), k.T('ph_author', { f: 'mon', sz: 3.4, y: 0.74, col: '#1d4f91', up: true, ls: 12 })],
      cBar(k, 0.91, { w: 0.5, bh: 0.075, c: NAVY, icc: NAVY, ic: 'heart', txt: 'ph_name' })
    ]);
  };
  NT.soc_ask = function () {
    var k = K('ig_story');
    return tpl('ig_story', { k: 'lin', c1: '#1d4f91', c2: '#8338ec', a: 160 }, [
      cHead(k, 0.2, 'pt_ask', null, { sz1: 22, w: 0.84, f1: 'ant' }),
      [k.S({ kind: 'rect', x: 0.5, y: 0.4, w: 0.84, h: 0.12, rad: 30, col: '#ffffff', sh: true }), k.T('ph_text', { f: 'lora', b: false, sz: 4.4, y: 0.4, col: '#4a5b73', w: 0.7 }), k.T('pt_poll', { sz: 5, y: 0.55, col: '#ffffff', w: 0.8, wm: 'fit' }),
        k.S({ kind: 'rect', x: 0.28, y: 0.67, w: 0.38, h: 0.07, rad: 100, col: '#ffffff', sh: true }), k.T('pt_yes', { x: 0.28, y: 0.67, w: 0.3, sz: 5, col: '#1d4f91', f: 'ant', b: false, up: true, wm: 'fit' }),
        k.S({ kind: 'rect', x: 0.72, y: 0.67, w: 0.38, h: 0.07, rad: 100, col: '#14263f', sh: true }), k.T('pt_no', { x: 0.72, y: 0.67, w: 0.3, sz: 5, col: '#ffffff', f: 'ant', b: false, up: true, wm: 'fit' })],
      cBar(k, 0.9, { w: 0.7, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#8338ec', ic: 'chat', txt: 'ph_name' })
    ]);
  };
  /* ---- 14. Anniversaires */
  NT.bday_gold = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'lin', c1: '#0b0b0b', c2: '#2a2112', a: 160, fx: 'glow', fxc: '#d4af37', fxo: 50 }, [
      [k.T('ph_bday', { f: 'gv', b: false, sz: 20, y: 0.2, col: '#f2d98a', col2: '#d4af37', ga: 180, w: 0.88, wm: 'fit', sh: true })],
      cBadge(k, 0.5, 0.5, 0.36, { c: '#d4af37', rc: '#f2d98a', tc: '#0b0b0b', num: '30', mon: 'pt_years' }),
      [k.T('ph_name', { f: 'cin', b: true, sz: 6.4, y: 0.78, col: '#f2d98a', w: 0.8, up: true, ls: 10, wm: 'fit' }), k.I({ ic: 'star', x: 0.18, y: 0.34, w: 0.06, col: '#d4af37' }), k.I({ ic: 'star', x: 0.84, y: 0.64, w: 0.05, col: '#d4af37' }), k.I({ ic: 'cake', x: 0.82, y: 0.3, w: 0.08, col: '#f2d98a' })],
      cBar(k, 0.92, { w: 0.6, bh: 0.075, c: '#d4af37', tc: '#0b0b0b', icc: '#0b0b0b', cc: '#ffffff', ic: 'calendar', txt: 'ph_when' })
    ]);
  };
  NT.bday_kids = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', scBg('confetti', 3, null, ['#ff5fa2', '#6a3de8', '#ffd24d']), [
      [k.T('ph_bday', { f: 'lob', b: false, sz: 14, y: 0.17, col: '#ffffff', w: 0.9, wm: 'fit', ol: 5, oc: NAVY, sh: true, lh: 108 })],
      [k.S({ kind: 'circle', x: 0.5, y: 0.5, w: 0.36, h: 0.36, col: '#ffffff', sh: true }), k.I({ ic: 'cake', x: 0.5, y: 0.5, w: 0.22, col: '#ff5fa2' })], cBadge(k, 0.8, 0.42, 0.2, { num: '8', mon: 'pt_years', c: GOLD }),
      [k.T('ph_name', { f: 'mon', b: true, sz: 8, y: 0.76, col: NAVY, hl: '#ffffff', hlr: 100, hlp: 55, wm: 'one' })], cBar(k, 0.91, { w: 0.62, bh: 0.075, c: NAVY, icc: NAVY, ic: 'calendar', txt: 'ph_when' })
    ]);
  };
  /* ---- 15. Invitations */
  NT.inv_elegant = function () {
    var k = K('invite');
    return tpl('invite', { k: 'solid', c1: '#f6efdf', tx: 'paper', ti: 70 }, [
      [k.T('ph_inv_a', { f: 'cin', sz: 3.4, y: 0.14, col: '#5b4636', up: true, ls: 18, wm: 'one' }), k.T('ph_name', { f: 'gv', b: false, sz: 17, y: 0.3, col: '#3e2723', w: 0.84, wm: 'fit' }), k.S({ kind: 'rect', x: 0.5, y: 0.43, w: 0.16, h: 0.003, col: '#b08d3c' })],
      cBadge(k, 0.5, 0.56, 0.26, { c: '#b08d3c', rc: '#f6efdf', tc: '#ffffff' }), [k.T('ph_when', { f: 'cor', b: true, sz: 6, y: 0.7, col: '#3e2723', w: 0.8 }), k.T('ph_where', { f: 'lora', b: false, sz: 4.2, y: 0.77, col: '#5b4636', w: 0.7 }), k.T('pt_rsvp', { f: 'cin', sz: 3.2, y: 0.9, col: '#b08d3c', up: true, ls: 14, wm: 'fit', w: 0.7 })]
    ], { dc: 'double', dcc: '#b08d3c' });
  };
  NT.inv_party = function () {
    var k = K('invite');
    return tpl('invite', scBg('neon', 1), [
      [k.T('ph_inv_a', { f: 'mon', sz: 4, y: 0.12, col: '#ff9ad0', up: true, ls: 16, wm: 'one' })], cHead(k, 0.26, 'pt_party', 'pt_free', { sz1: 24, sz2: 18, dy: 0.1, c2: '#ffffff', sh: true }),
      cBadge(k, 0.5, 0.55, 0.3, { c: '#ff2d95', tc: '#ffffff', rc: '#ffffff' }), [k.T('ph_when', { f: 'ant', b: false, sz: 8, y: 0.72, col: '#ffffff', w: 0.8 })],
      cBar(k, 0.81, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#ff2d95', ic: 'pin', txt: 'ph_where' }), cTicket(k, 0.5, 0.92, 'pt_rsvp', { w: 0.5, c: '#ff2d95', tc: '#ffffff' })
    ]);
  };
  /* ---- 16. Annonces professionnelles */
  NT.ann_notice = function () {
    var k = K('a4');
    return tpl('a4', { k: 'solid', c1: '#ffffff' }, [
      [k.S({ kind: 'rect', x: 0.5, y: 0.11, w: 1.02, h: 0.22, col: '#c0392b' }), k.I({ ic: 'bell', x: 0.5, y: 0.055, w: 0.07, col: '#ffffff' })],
      [k.T('pt_notice_h', { f: 'ant', b: false, up: true, sz: 10, y: 0.13, col: '#ffffff', w: 0.8, wm: 'fit' }), k.T('pt_notice_t', { f: 'lora', b: false, sz: 4.8, y: 0.42, col: NAVY, w: 0.76, lh: 150 }), k.S({ kind: 'rect', x: 0.5, y: 0.62, w: 0.2, h: 0.003, col: '#c0392b' }),
        k.T('ph_date', { f: 'mon', sz: 4.6, y: 0.68, col: '#c0392b', w: 0.8 }), k.T('ph_name', { f: 'cor', b: true, sz: 6, y: 0.78, col: NAVY, w: 0.7 })],
      cBar(k, 0.93, { w: 0.84, c: NAVY, icc: NAVY })
    ]);
  };
  NT.ann_hiring = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#1d4f91', p: 'rings', pc: '#ffffff', po: 10 }, [
      cHead(k, 0.15, 'ph_hire', 'ph_role', { sz1: 38, f2: 'mon', sz2: 7, dy: 0.1, c2: GOLD, rot2: 0 }),
      cCheck(k, 0.5, 0.52, 0.8, ['pt_job1', 'pt_job2', 'pt_job3'], { p: 0.07 }), cTicket(k, 0.78, 0.74, 'ph_new', { w: 0.3, rot: 6 }), cBar(k, 0.91, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#1d4f91', ic: 'mail', txt: 'pt_apply' })
    ]);
  };
  /* ---- 17. Promotions et soldes */
  NT.promo_flash = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#d62828', p: 'diag', pc: '#ffffff', po: 10 }, [
      [k.T('pt_flash', { f: 'ant', b: false, up: true, sz: 40, y: 0.17, col: '#ffffff', w: 0.9, wm: 'fit', ol: 0, sh: true })],
      [k.S({ kind: 'burst', x: 0.5, y: 0.5, w: 0.62, h: k.sq(0.62), col: GOLD, sh: true }), k.T('ph_sale', { f: 'ant', b: false, sz: 26, y: 0.5, col: '#d62828', w: 0.44, wm: 'fit' })],
      cTicket(k, 0.74, 0.76, 'pt_today', { w: 0.46, c: NAVY, tc: '#ffffff', rot: 6 }), cBar(k, 0.92, { w: 0.84, c: '#ffffff', tc: NAVY, icc: '#ffffff', cc: '#d62828' })
    ]);
  };
  NT.promo_week = function () {
    var k = K('a4');
    return tpl('a4', { k: 'solid', c1: '#f2c94c', p: 'diag', pc: '#14263f', po: 7 }, [
      [k.S({ kind: 'rect', x: 0.5, y: 0.2, w: 0.92, h: 0.26, rad: 6, col: NAVY, sh: true })], cHead(k, 0.19, 'pt_soldes', null, { sz1: 60, w: 0.8, c1: GOLD }),
      [k.T('pt_up', { f: 'mon', sz: 5.4, y: 0.4, col: NAVY, up: true, ls: 12, wm: 'one' }), k.T('ph_sale', { f: 'ant', b: false, sz: 34, y: 0.535, col: '#c0392b', w: 0.8, wm: 'fit' })],
      cPrice(k, 0.3, 0.74, 0.34, { top: 'pt_up' }), cPrice(k, 0.7, 0.74, 0.34, { top: 'ph_from', pc: '#1d4f91' }), cBar(k, 0.92, { w: 0.84, c: NAVY, icc: NAVY })
    ]);
  };
  /* ---- 18. Présentation de services */
  NT.serv_list = function () {
    var k = K('a4'), rows = [['ph_svc1', 'briefcase'], ['ph_svc2', 'chat'], ['ph_svc3', 'verified']];
    return tpl('a4', { k: 'solid', c1: '#f4f6fa' }, [
      [k.S({ kind: 'rect', x: 0.5, y: 0.1, w: 1.02, h: 0.2, col: NAVY })], cHead(k, 0.075, 'ph_svc_h', 'pt_best', { sz1: 22, sz2: 15, dy: 0.075, w: 0.8, c2: GOLD }),
      [].concat.apply([], rows.map(function (r, i) {
        var y = 0.37 + i * 0.17, g = k.g();
        return [k.S({ kind: 'rect', x: 0.5, y: y, w: 0.84, h: 0.14, rad: 8, col: '#ffffff', sh: true, gid: g }), k.S({ kind: 'circle', x: 0.2, y: y, w: 0.14, h: k.sq(0.14), col: '#1d4f91', gid: g }), k.I({ ic: r[1] === 'briefcase' ? 'bag' : r[1], x: 0.2, y: y, w: 0.075, col: '#ffffff', gid: g }),
          k.T(r[0], { f: 'mon', sz: 4.8, al: 'l', x: 0.6, y: y, w: 0.5, col: NAVY, gid: g, wm: 'fit' })];
      })), cBar(k, 0.9, { w: 0.84, c: '#1d4f91' })
    ]);
  };
  NT.serv_pro = function () {
    var k = K('ig_post'), tiles = [['bulb', 'pt_svc_a'], ['rocket', 'pt_svc_b'], ['trend', 'pt_svc_c'], ['chat', 'pt_svc_d']];
    return tpl('ig_post', { k: 'solid', c1: '#14263f', p: 'diag', pc: '#ffffff', po: 5 }, [
      cHead(k, 0.1, 'ph_svc_h', 'pt_best', { sz1: 16, sz2: 14, dy: 0.085, w: 0.7 }),
      [].concat.apply([], tiles.map(function (t, i) {
        var x = i % 2 ? 0.74 : 0.26, y = i < 2 ? 0.38 : 0.66, g = k.g();
        return [k.S({ kind: 'rect', x: x, y: y, w: 0.42, h: k.sq(0.42) * 0.8, rad: 10, col: '#1d4f91', sh: true, gid: g }), k.I({ ic: t[0], x: x, y: y - 0.03, w: 0.12, col: '#ffffff', gid: g }), k.T(t[1], { x: x, y: y + 0.07, w: 0.36, sz: 4.4, col: '#ffffff', wm: 'fit', gid: g })];
      })), cBar(k, 0.9, { w: 0.84, c: GOLD, tc: NAVY, icc: NAVY, cc: NAVY }).map(function (e) { if (e.t === 'icon') e.col = GOLD; return e; })
    ]);
  };
  /* ================================================================ MODÈLES « AFFICHES DE RÉFÉRENCE »
     Reproduction fidèle des 36 affiches envoyées par l'administrateur (16 + 20) : mêmes mises en page, mêmes couleurs, mêmes dégradés et mêmes styles de texte.
     Les photos des personnes ne sont PAS incluses : chaque modèle a un cadre photo à remplir (toucher le cadre pour ajouter sa photo).
     Les numéros de téléphone sont des exemples à remplacer ; tous les textes, formes et couleurs restent modifiables. */
  function cPh(k, x, y, w, fr, o) { return k.P(Object.assign({ x: x, y: y, w: w, fr: fr, fd: 28, fdd: 'b' }, o || {})); }
  function tl(k, spec, x0, y, w, o) { return k.T(spec, Object.assign({ al: 'l', x: x0 + w / 2, y: y, w: w }, o || {})); }

  /* QBLOCK START */
  /* ================================================================ MODÈLES « q » : reproduction fidèle des affiches de référence (formes, couleurs, polices, dégradés).
     Tout est modifiable : textes, couleurs, dégradés, ombres, formes, cadres photo. Les photos sont des cadres à remplir. */
  function qScal(n, dep) {
    var p = [], i, j, a, cx, rx = 1 / (2 * n);
    for (i = 0; i < n; i++) { p.push([-0.5 + i / n, -0.5]); cx = -0.5 + (i + 0.5) / n; for (j = 1; j < 8; j++) { a = Math.PI * j / 8; p.push([cx - rx * Math.cos(a), -0.5 + dep * Math.sin(a)]); } }
    p.push([0.5, -0.5]);
    for (i = n - 1; i >= 0; i--) { p.push([-0.5 + (i + 1) / n, 0.5]); cx = -0.5 + (i + 0.5) / n; for (j = 1; j < 8; j++) { a = Math.PI * j / 8; p.push([cx + rx * Math.cos(a), 0.5 - dep * Math.sin(a)]); } }
    p.push([-0.5, 0.5]);
    return p;
  }
  function qBlob(r, rot) {
    var n = r.length, out = [], pts = r.map(function (v, i) { var a = 2 * Math.PI * i / n + (rot || 0); return [Math.cos(a) * v * 0.5, Math.sin(a) * v * 0.5]; }), i, j, t, t2, t3, p0, p1, p2, p3;
    for (i = 0; i < n; i++) {
      p0 = pts[(i + n - 1) % n]; p1 = pts[i]; p2 = pts[(i + 1) % n]; p3 = pts[(i + 2) % n];
      for (j = 0; j < 6; j++) { t = j / 6; t2 = t * t; t3 = t2 * t; out.push([0, 1].map(function (d) { return 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3); })); }
    }
    return out;
  }
  function qR(k, x, y, w, h, o) { return k.S(Object.assign({ kind: 'rect', x: x, y: y, w: w, h: h }, o || {})); }
  function qO(k, x, y, d, o) { return k.S(Object.assign({ kind: 'circle', x: x, y: y, w: d, h: k.sq(d) }, o || {})); }
  function qP(k, x, y, w, h, pts, o) { return k.S(Object.assign({ kind: 'poly', x: x, y: y, w: w, h: h, pts: pts }, o || {})); }
  function qX(k, s, x, y, w, sz, o) { return k.T(s, Object.assign({ x: x, y: y, w: w, sz: sz }, o || {})); }
  function qL(k, s, x0, y, w, sz, o) { return tl(k, s, x0, y, w, Object.assign({ sz: sz }, o || {})); }
  function qSoc(k, x, y, d, ch, c, bg) {
    var g = k.g(), out = [qO(k, x, y, d, { col: bg || '#ffffff', gid: g })];
    if (ch === 'ig') out.push(k.I({ ic: 'camera', x: x, y: y, w: d * 0.56, col: c, gid: g }));
    else if (ch === 'tt') out.push(k.I({ ic: 'music', x: x, y: y, w: d * 0.56, col: c, gid: g }));
    else if (ch === 'yt') out.push(k.I({ ic: 'play', x: x, y: y, w: d * 0.62, col: c, gid: g }));
    else if (ch === 'wa') out.push(k.I({ ic: 'call', x: x, y: y, w: d * 0.56, col: c, gid: g }));
    else out.push(k.T(ch, { f: 'pop', sz: k.fs(d * 0.52), x: x, y: y, w: d, col: c, wm: 'fit', gid: g }));
    return out;
  }
  var Q_CHEV = [[-0.4, -0.5], [-0.05, -0.5], [0.45, 0], [-0.05, 0.5], [-0.4, 0.5], [0.1, 0]];

  /* q01 — « Besoin d’identité visuel ? » */
  NT.q_besoin = function () {
    var k = K('ig_post'), tiles = [[0.07, 0.1, 0.17, 0.15, '#c7a6ff', 22], [0.3, 0.1, 0.2, 0.2, '#2a0b5e', 24], [0.55, 0.07, 0.2, 0.2, '#b9a0ff', 18], [0.83, 0.09, 0.2, 0.22, '#3a0f78', 26], [0.1, 0.34, 0.2, 0.2, '#ff5f7e', 20], [0.55, 0.32, 0.18, 0.25, '#2a0b5e', 22],
      [0.84, 0.34, 0.2, 0.22, '#d6c1ff', 18], [0.09, 0.62, 0.2, 0.2, '#3a0f78', 24], [0.4, 0.62, 0.18, 0.2, '#ff8aa0', 18], [0.1, 0.88, 0.2, 0.2, '#ffd0a6', 18], [0.42, 0.9, 0.2, 0.18, '#3a0f78', 26], [0.82, 0.9, 0.2, 0.2, '#ff8aa0', 20]];
    return tpl('ig_post', { k: 'lin', c1: '#7b3be6', c2: '#ee2b45', a: 165 }, [
      tiles.map(function (t) { return qR(k, t[0], t[1], t[2], t[3], { rad: 12, col: t[4], op: t[5] }); }),
      [cPh(k, 0.715, 0.48, 0.57, 1.23, { fd: 0 })],
      [qX(k, 'Coeurnoh', 0.5, 0.066, 0.24, 4.2, { f: 'pop', b: true, i: true, col: '#ffffff', wm: 'fit' }), qX(k, 'Graphique', 0.525, 0.098, 0.2, 3.4, { f: 'pop', b: true, i: true, col: '#fff200', wm: 'fit' }),
       qX(k, '?', 0.06, 0.225, 0.12, 11, { f: 'ant', b: false, col: '#ffffff', rot: -20 }), qX(k, '?', 0.535, 0.455, 0.12, 10.5, { f: 'ant', b: false, col: '#ffffff', rot: 14 }),
       qX(k, 'Besoin', 0.283, 0.24, 0.4, 13.8, { f: 'ant', b: false, sty: 155, col: '#fff200', wm: 'fit' }), qX(k, 'Visuel', 0.289, 0.402, 0.4, 14.7, { f: 'ant', b: false, sty: 135, col: '#fff200', wm: 'fit' }),
       qX(k, 'D’identité', 0.332, 0.327, 0.22, 5.1, { f: 'ant', b: false, sty: 115, col: '#ffe94a', wm: 'fit' })],
      [qR(k, 0.267, 0.541, 0.303, 0.068, { col: '#ffb21e', col2: '#f26a10', ga: 90 }), qX(k, 'Contactez-Nous', 0.264, 0.539, 0.26, 3.9, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' })],
      [qO(k, 0.26, 0.594, 0.045, { col: '#0a0a0a', bw: 3, bc: '#ffe600' }), qR(k, 0.26, 0.673, 0.181, 0.169, { rad: 12, col: '#0a0a0a', bw: 4, bc: '#ffe600' }), qR(k, 0.26, 0.673, 0.15, 0.14, { col: '#ffffff' }), k.I({ ic: 'qrbox', x: 0.26, y: 0.673, w: 0.135, col: '#0a0a0a' })],
      [qP(k, 0.516, 0.835, 0.9, 0.164, qScal(38, 0.03), { col: '#ffae1c', col2: '#ff7f0a', ga: 90, sh: true })],
      [qL(k, 'Profitez de nos\nservices fiable..', 0.114, 0.838, 0.4, 4.6, { f: 'pop', b: true, i: true, col: '#ffffff', lh: 114 }),
       qO(k, 0.562, 0.81, 0.056, { col: '#25d366' }), k.I({ ic: 'call', x: 0.562, y: 0.81, w: 0.035, col: '#ffffff' }), qL(k, '+243 000 000 000\n+243 000 000 000', 0.617, 0.81, 0.36, 3.6, { f: 'pop', b: true, col: '#ffffff', lh: 112, wm: 'fit' }),
       k.I({ ic: 'mail', x: 0.562, y: 0.872, w: 0.05, col: '#ea4335' }), qL(k, 'contact@exemple.com', 0.608, 0.872, 0.36, 2.8, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' })],
      [qSoc(k, 0.362, 0.948, 0.043, 'P', '#e60023'), qSoc(k, 0.411, 0.948, 0.043, 'f', '#1877f2'), qSoc(k, 0.455, 0.948, 0.043, 'ig', '#d6249f'), qSoc(k, 0.5, 0.948, 0.043, 'tt', '#111111'), qSoc(k, 0.548, 0.948, 0.043, 'yt', '#e62117'), qSoc(k, 0.595, 0.948, 0.043, 'in', '#0a66c2')],
      [qX(k, 'Coeurnoh Graphique\n+243 000 000 000', 0.975, 0.87, 0.25, 1.2, { f: 'pop', b: true, col: '#ffffff', rot: -90, lh: 100, wm: 'fit' })]
    ]);
  };

  /* q02 — « Booster vos produits et services » */
  NT.q_booster = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'lin', c1: '#555860', c2: '#0a2f9e', a: 100 }, [
      [cPh(k, 0.3, 0.5, 0.6, 1.67, { fd: 0 })],
      [qR(k, 0.72, 0.434, 0.56, 0.77, { rad: 8.5, col: '#0b3bbf', col2: '#050f3a', ga: 190, bw: 2, bc: '#2a5dff' })],
      [qX(k, 'BOOSTER', 0.719, 0.218, 0.42, 12.65, { f: 'ant', b: false, sty: 215, col: '#ffffff', wm: 'fit' }),
       qL(k, 'VOS PRODUITS ET\nSERVICES', 0.524, 0.392, 0.45, 4, { f: 'mon', b: true, col: '#ffd51a', lh: 120, wm: 'fit' })],
      [qR(k, 0.719, 0.502, 0.404, 0.077, { rad: 100, col: '#d3121a', col2: '#7e0508', ga: 180, bw: 2, bc: '#ff6b6b' }), qX(k, 'APPRENEZ À BOOSTÉ', 0.719, 0.501, 0.34, 2.82, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qR(k, 0.72, 0.635, 0.4, 0.179, { rad: 25, col: '#0f3aa8', col2: '#0a2370', ga: 180, bw: 2, bc: '#2d6bff' }), qX(k, 'FORMATION DISPONIBLE', 0.72, 0.596, 0.33, 2.49, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.72, 0.623, 0.09, 0.002, { col: '#5aa0ff' }), qX(k, 'INTÉRESSÉ CONTACTEZ\nAVEC LE NUMÉRO INDIQUÉ !', 0.72, 0.668, 0.33, 2.15, { f: 'mon', b: false, col: '#ffffff', lh: 165, wm: 'fit' })],
      [qP(k, 0.614, 0.771, 0.02, 0.03, Q_CHEV, { col: '#ffd51a' }), qL(k, 'Touchez jusqu’à 1500\npersonnes par jour.', 0.638, 0.77, 0.34, 2.2, { f: 'mon', b: false, col: '#ffd51a', lh: 125 })],
      [qR(k, 0.505, 0.897, 0.793, 0.162, { rad: 49, col: '#ffffff', sh: true }),
       qO(k, 0.158, 0.889, 0.04, { col: '#0b3aa8' }), k.I({ ic: 'call', x: 0.158, y: 0.889, w: 0.022, col: '#ffffff' }), qL(k, '+243 000 000 000\n+243 000 000 000', 0.186, 0.889, 0.17, 1.3, { f: 'mon', b: true, col: '#14110a', lh: 210, wm: 'fit' }),
       qO(k, 0.354, 0.877, 0.03, { col: '#0b3aa8' }), k.I({ ic: 'mail', x: 0.354, y: 0.877, w: 0.017, col: '#ffffff' }), qL(k, 'contact@exemple.com', 0.375, 0.877, 0.2, 1.34, { f: 'mon', b: false, col: '#14110a', wm: 'fit' }),
       qO(k, 0.354, 0.909, 0.03, { col: '#0b3aa8' }), k.I({ ic: 'globe', x: 0.354, y: 0.909, w: 0.017, col: '#ffffff' }), qL(k, 'www.exemple.com', 0.375, 0.909, 0.2, 1.3, { f: 'mon', b: false, col: '#14110a', wm: 'fit' }),
       cPh(k, 0.628, 0.897, 0.066, 1, { mk: 'circle', fd: 0 }), qL(k, 'COEURNOH CONCEPT', 0.671, 0.881, 0.19, 1.7, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }), qL(k, 'Graphiste - Designer - Réalisateur', 0.671, 0.9, 0.19, 1.05, { f: 'mon', b: false, col: '#555555', wm: 'fit' })],
      [qO(k, 0.463, 0.8, 0.067, { col: '#4aa3ff', col2: '#0a5fe0', gt: 'r', sh: true }), k.I({ ic: 'like', x: 0.463, y: 0.8, w: 0.04, col: '#ffffff' })],
      [qO(k, 0.052, 0.073, 0.097, { col: '#ff6a8d', col2: '#d8123f', gt: 'r', sh: true }), k.I({ ic: 'heart', x: 0.052, y: 0.073, w: 0.06, col: '#ffffff' }), qO(k, 0.896, 0.935, 0.065, { col: '#ff6a8d', col2: '#d8123f', gt: 'r', sh: true }), k.I({ ic: 'heart', x: 0.896, y: 0.935, w: 0.04, col: '#ffffff' })]
    ]);
  };

  /* q03 — « La qualité dans les visuels de communication » */
  NT.q_qualite = function () {
    var k = K('ig_sq'), ph = '+243 000 000 000';
    return tpl('ig_sq', { k: 'lin', c1: '#1c0306', c2: '#6e0a14', a: 135 }, [
      [qO(k, 0.3, 0.55, 1.1, { col: '#b3121f', col2: '#b3121f00', gt: 'r', op: 70 })],
      [qO(k, 0.723, 0.467, 0.463, { col: '#fb9a12', col2: '#f58a0b', ga: 180 })],
      [cPh(k, 0.695, 0.64, 0.61, 1.2, { fd: 0 })],
      [qR(k, 0.226, 0.092, 0.317, 0.052, { rad: 100, col: '#f7931e' }), qX(k, '#VOUS TROUVEZ', 0.226, 0.092, 0.27, 2.98, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qX(k, 'LA', 0.113, 0.235, 0.14, 7.6, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'QUALITÉ', 0.36, 0.235, 0.36, 7.6, { f: 'mon', b: true, col: '#f7931e', wm: 'fit' }),
       qL(k, 'DANS LES VISUELS DE\nCOMMUNICATION', 0.066, 0.317, 0.5, 3.32, { f: 'mon', b: true, col: '#ffffff', lh: 120, wm: 'fit' })],
      [qX(k, '“', 0.078, 0.452, 0.05, 4.5, { f: 'mon', b: true, col: '#f7931e' }),
       qL(k, 'JÉSUS-CHRIST', 0.1, 0.461, 0.2, 2.2, { f: 'mon', b: true, col: '#f7931e', wm: 'one' }), qL(k, 'est venu pour', 0.285, 0.461, 0.2, 2.2, { f: 'mon', b: true, col: '#ffffff', wm: 'one' }),
       qL(k, 'nous sauver mais', 0.1, 0.498, 0.22, 2.2, { f: 'mon', b: true, col: '#ffffff', wm: 'one' }), qL(k, 'COEURNOH', 0.306, 0.498, 0.17, 2.2, { f: 'mon', b: true, col: '#f7931e', wm: 'one' }),
       qL(k, 'est venue sauvé vos designs', 0.1, 0.534, 0.34, 2.2, { f: 'mon', b: true, col: '#ffffff', wm: 'one' }), qL(k, 'graphique', 0.1, 0.571, 0.13, 2.2, { f: 'mon', b: true, col: '#ffffff', wm: 'one' }), qX(k, '”', 0.235, 0.565, 0.04, 4.5, { f: 'mon', b: true, col: '#f7931e' })],
      [qR(k, 0.235, 0.758, 0.346, 0.054, { rad: 100, col: '#1c0306', op: 40, bw: 2, bc: '#f7931e' }), qO(k, 0.092, 0.758, 0.041, { col: '#f7931e' }), k.I({ ic: 'call', x: 0.092, y: 0.758, w: 0.022, col: '#14110a' }), qL(k, ph, 0.131, 0.758, 0.25, 2.57, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.235, 0.824, 0.346, 0.054, { rad: 100, col: '#1c0306', op: 40, bw: 2, bc: '#f7931e' }), qO(k, 0.092, 0.824, 0.041, { col: '#f7931e' }), k.I({ ic: 'call', x: 0.092, y: 0.824, w: 0.022, col: '#14110a' }), qL(k, ph, 0.131, 0.824, 0.25, 2.57, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.235, 0.89, 0.346, 0.054, { rad: 100, col: '#1c0306', op: 40, bw: 2, bc: '#f7931e' }), qO(k, 0.092, 0.89, 0.041, { col: '#f7931e' }), k.I({ ic: 'mail', x: 0.092, y: 0.89, w: 0.022, col: '#14110a' }), qL(k, 'contact@exemple.com', 0.128, 0.89, 0.25, 2.3, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* q04 — « Viva Lipanda 66 ans » */
  NT.q_lipanda = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'lin', c1: '#1546c4', c2: '#040a45', a: 180 }, [
      [qR(k, 0.84, 0.25, 0.15, 0.45, { col: '#07154f', op: 70 }), qR(k, 0.17, 0.3, 0.06, 0.25, { col: '#07154f', op: 60 }), qR(k, 0.95, 0.42, 0.1, 0.3, { col: '#07154f', op: 55 }), qR(k, 0.8, 0.52, 0.1, 0.2, { col: '#0a1a66', op: 55 })],
      [qR(k, 0.1, 0.33, 0.22, 0.66, { col: '#1d5fe4' }), k.S({ kind: 'star', x: 0.06, y: 0.4, w: 0.3, h: k.sq(0.3), col: '#ffd21a', rot: -8 }),
       qP(k, 0.17, 0.82, 0.34, 0.34, [[-0.5, -0.5], [0.38, -0.34], [0.5, 0.5], [-0.5, 0.5]], { col: '#d01030', col2: '#5a1a8a', ga: 180 }), qP(k, 0.14, 0.655, 0.3, 0.06, [[-0.5, -0.4], [0.5, 0.0], [0.5, 0.5], [-0.5, 0.1]], { col: '#ffd21a' })],
      [cPh(k, 0.337, 0.39, 0.3, 2.35, { fd: 25 })],
      [qX(k, 'Viva Lipanda', 0.66, 0.275, 0.33, 6.1, { f: 'kau', b: false, col: '#ffffff', rot: -3, wm: 'fit' })],
      [qX(k, '66', 0.625, 0.502, 0.46, 33.9, { f: 'pop', b: true, sty: 105, col: '#ffe033', col2: '#ffb300', ga: 180, ol: 1.2, oc: '#3b6dff', wm: 'fit' }),
       k.S({ kind: 'rframe', x: 0.857, y: 0.395, w: 0.09, h: 0.035, col: '#2f6bff', bw: 2, rad: 8 }), qX(k, 'ans', 0.855, 0.395, 0.07, 3.4, { f: 'pop', b: true, i: true, col: '#ffd21a', wm: 'fit' })],
      [qX(k, 'Bonne fête', 0.627, 0.656, 0.2, 3.08, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' }), qL(k, 'de l’', 0.49, 0.69, 0.05, 1.5, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'one' }), qL(k, 'Indépendance', 0.53, 0.69, 0.25, 3.05, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.56, 0.727, 0.065, 0.011, { col: '#1b57e8' }), qR(k, 0.622, 0.727, 0.06, 0.011, { col: '#ffd21a' }), qR(k, 0.686, 0.727, 0.07, 0.011, { col: '#e01d27' }),
       qX(k, '30 Juin 1960 - 30 Juin 2026', 0.626, 0.772, 0.34, 2.2, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' })],
      [qSoc(k, 0.569, 0.857, 0.024, 'f', '#14263f', '#a9d8ff'), qSoc(k, 0.596, 0.857, 0.024, 'wa', '#14263f', '#a9d8ff'), qSoc(k, 0.622, 0.857, 0.024, 'ig', '#14263f', '#a9d8ff'), qSoc(k, 0.648, 0.857, 0.024, 'in', '#14263f', '#a9d8ff'), qSoc(k, 0.672, 0.857, 0.024, 'P', '#14263f', '#a9d8ff'),
       qL(k, 'Coeurnoh Graphic', 0.418, 0.899, 0.2, 1.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qL(k, '/ +243 000 000 000', 0.6, 0.899, 0.22, 1.9, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qL(k, '+243 000 000 000', 0.618, 0.923, 0.2, 1.9, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qO(k, 0.55, 0.956, 0.034, { col: '#f7a21a' }), k.I({ ic: 'pin', x: 0.55, y: 0.956, w: 0.02, col: '#14263f' }), qL(k, 'Coeurnoh', 0.58, 0.953, 0.14, 2.4, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qL(k, 'concept', 0.61, 0.972, 0.1, 1.2, { f: 'mon', b: false, col: '#f7a21a', wm: 'fit' })]
    ]);
  };

  /* q05 — « Happy Birthday » doré (Caleb Jilo) */
  NT.q_caleb = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'lin', c1: '#a56a1c', c2: '#050403', a: 180 }, [
      [qO(k, 0.5, 0.12, 0.9, { col: '#ffe9a0', col2: '#a56a1c00', gt: 'r', op: 85 }), qR(k, 0.46, 0.3, 0.16, 0.6, { col: '#fff1c4', col2: '#f0b84d', ga: 180, op: 22 }), qR(k, 0.66, 0.3, 0.13, 0.6, { col: '#fff1c4', col2: '#f0b84d', ga: 180, op: 16 }),
       qR(k, 0.15, 0.42, 0.14, 0.5, { col: '#2a1a08', op: 55 }), qR(k, 0.86, 0.4, 0.12, 0.5, { col: '#2a1a08', op: 55 })],
      [cPh(k, 0.545, 0.47, 0.647, 1.63, { fd: 30 })],
      [qO(k, 0.2, 0.96, 0.32, { col: '#d9731a', col2: '#d9731a00', gt: 'r', op: 70 }), qO(k, 0.92, 0.96, 0.32, { col: '#d9731a', col2: '#d9731a00', gt: 'r', op: 60 })],
      [qO(k, 0.227, 0.464, 0.267, { col: '#14110a', op: 60 }), k.S({ kind: 'ring', x: 0.227, y: 0.464, w: 0.245, h: k.sq(0.245), col: '#ffffff', bw: 1 }), qO(k, 0.165 + 0.0, 0.464, 0.0, { op: 0 }),
       qO(k, 0.23, 0.464, 0.18, { col: '#f7a21a' }), qX(k, 'TITRE', 0.23, 0.396, 0.12, 1.1, { f: 'mon', b: true, col: '#ffffff', ls: 40, curve: 45, wm: 'fit' }),
       k.S({ kind: 'diamond', x: 0.23, y: 0.43, w: 0.022, h: k.sq(0.022), col: '#14110a' }), qX(k, 'NOM\nPRÉNOM', 0.23, 0.464, 0.16, 3.4, { f: 'mon', b: true, col: '#14110a', lh: 98, wm: 'fit' }), k.S({ kind: 'diamond', x: 0.23, y: 0.505, w: 0.022, h: k.sq(0.022), col: '#14110a' })],
      [qP(k, 0.598, 0.572, 0.184, 0.077, [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.2], [0.36, 0.5], [-0.5, 0.5]], { col: '#ff8a00', col2: '#ff5200', ga: 90, sh: true }), qL(k, 'PLUS ONE\nTODAY', 0.562, 0.572, 0.12, 1.8, { f: 'pop', b: true, col: '#ffffff', lh: 105, wm: 'fit' })],
      [qL(k, 'HAPPY\nBIRTH\nDAY', 0.343, 0.736, 0.36, 8.8, { f: 'mon', b: true, sty: 120, col: '#ffffff', lh: 100, wm: 'fit' })],
      [k.S({ kind: 'ring', x: 0.72, y: 0.81, w: 0.15, h: k.sq(0.15), col: '#f7a21a', bw: 1 }), qX(k, 'HAPPY BIRTHDAY · HAPPY BIRTHDAY', 0.72, 0.745, 0.17, 1.15, { f: 'mon', b: false, col: '#f7a21a', curve: 70, wm: 'fit' }), qX(k, 'HAPPY BIRTHDAY · HAPPY BIRTHDAY', 0.72, 0.875, 0.17, 1.15, { f: 'mon', b: false, col: '#f7a21a', curve: -70, wm: 'fit' }),
       qX(k, '04', 0.72, 0.797, 0.1, 5.7, { f: 'mon', b: true, col: '#f7a21a', wm: 'fit' }), qX(k, 'JUILLET', 0.72, 0.832, 0.11, 2.05, { f: 'mon', b: true, col: '#f7a21a', wm: 'fit' })],
      [qX(k, 'COEURNOH GRAPHIC   |   +243 000 000 000', 0.5, 0.951, 0.52, 1.75, { f: 'mon', b: true, col: '#ffffff', ls: 22, wm: 'fit' })]
    ]);
  };

  function qDots(k, x, y, nc, nr, gap, d, col) { var out = [], i, j; for (i = 0; i < nc; i++) for (j = 0; j < nr; j++) out.push(qO(k, x + i * gap, y + j * gap * k.r, d, { col: col })); return out; }

  /* q06 — « Bon Lundi » */
  NT.q_lundi = function () {
    var k = K('ig_post'), blob = [1, 0.9, 0.78, 0.9, 1, 0.94, 0.84, 0.95];
    return tpl('ig_post', { k: 'solid', c1: '#e9e9ea', tx: 'crumple', ti: 35 }, [
      [qBlob(blob) && qP(k, 0.018, 0.012, 0.56, 0.3, qBlob(blob), { col: '#000000' }), qP(k, 0.008, 0.0, 0.56, 0.3, qBlob(blob), { col: '#f39a14' }), qO(k, 0.247, 0.016, 0.05, { col: '#000000' }), qO(k, 0.243, 0.008, 0.05, { col: '#f39a14' }),
       qO(k, 0.056, 0.157, 0.024, { col: '#000000' }), qO(k, 0.05, 0.15, 0.024, { col: '#f39a14' })],
      [qO(k, 0.022, 0.912, 0.026, { col: '#000000' }), qP(k, 0.04, 1.0, 0.46, 0.2, qBlob([1, 0.95, 0.9, 0.95, 1, 0.95, 0.9, 0.95]), { col: '#000000' }), qO(k, 0.13, 1.0, 0.14, { col: '#000000' }),
       qP(k, 0.96, 1.03, 0.26, 0.18, qBlob([1, 0.9, 0.85, 0.9, 1, 0.9, 0.85, 0.9]), { col: '#f39a14' }), qO(k, 0.971, 0.934, 0.03, { col: '#000000' }), qO(k, 0.964, 0.926, 0.03, { col: '#f39a14' })],
      [qR(k, 0.545, 0.05, 0.09, 0.046, { rad: 15, col: '#14110a', rot: -8, sh: true }), qP(k, 0.52, 0.098, 0.105, 0.065, qBlob([1, 0.85, 0.95, 0.8, 1, 0.9, 0.82, 0.92]), { col: '#f3c43a', col2: '#b97b0c', ga: 160, sh: true }),
       qX(k, 'COEURNOH', 0.52, 0.156, 0.22, 3.33, { f: 'mon', b: true, i: true, col: '#f0b32a', col2: '#c07b0c', ga: 90, ol: 1.2, oc: '#2b1d05', wm: 'fit' }), qX(k, 'GRAPHIC', 0.518, 0.189, 0.16, 1.9, { f: 'mon', b: false, col: '#555555', ls: 80, wm: 'fit' }),
       qR(k, 0.16, 0.309, 0.32, 0.0015, { col: '#e8a62a' })],
      [cPh(k, 0.7, 0.458, 0.6, 1.375, { fd: 18 })],
      [qX(k, 'Bon', 0.25, 0.37, 0.4, 21, { f: 'sac', b: false, col: '#14110a', wm: 'fit' }), qX(k, 'LUNDI', 0.277, 0.508, 0.45, 12.9, { f: 'mon', b: true, sty: 112, col: '#f39a14', wm: 'fit' }),
       qX(k, 'Commander vos affiches\nproffessionel chez nous\nfasil et rapide.', 0.27, 0.627, 0.42, 2.77, { f: 'pop', b: true, col: '#14110a', lh: 134, wm: 'fit' }),
       qO(k, 0.06, 0.585, 0.014, { col: '#f39a14', rot: 30 }), qO(k, 0.07, 0.6, 0.012, { col: '#f39a14' }), qO(k, 0.462, 0.633, 0.014, { col: '#f39a14' }), qO(k, 0.472, 0.649, 0.012, { col: '#f39a14' })],
      [qR(k, 0.515, 0.853, 0.785, 0.0916, { rad: 100, col: '#d9861a', col2: '#14110a', col3: '#14110a', ga: 90 }),
       k.I({ ic: 'camera', x: 0.165, y: 0.853, w: 0.03, col: '#ffffff' }), qSoc(k, 0.204, 0.853, 0.0001, 'f', '#ffffff'), qX(k, 'f', 0.247, 0.853, 0.03, 3.2, { f: 'pop', b: true, col: '#ffffff' }),
       qX(k, 'COEURNOH GRAPHIC', 0.4, 0.853, 0.26, 2.22, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qR(k, 0.551, 0.853, 0.0015, 0.058, { col: '#ffffff' }),
       qO(k, 0.6, 0.853, 0.057, { col: '#ffffff' }), k.I({ ic: 'call', x: 0.6, y: 0.853, w: 0.033, col: '#14110a' }), qL(k, '+243 000 000 000', 0.655, 0.853, 0.24, 2.32, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qX(k, 'Votre projet mérite le meilleur design. Parlons-en !\nContactez-nous pour en savoir plus.', 0.518, 0.935, 0.58, 2.16, { f: 'pop', b: false, i: true, col: '#14110a', lh: 129, wm: 'fit' })]
    ]);
  };

  /* q07 — « Demain c’est Dimanche ? » */
  NT.q_dimanche = function () {
    var k = K('ig_sq'), ck = [], i, ys = [0.533, 0.574, 0.618, 0.66, 0.704, 0.746];
    for (i = 0; i < 6; i++) ck.push(qO(k, 0.15, ys[i], 0.041, { col: '#ffffff' }), k.I({ ic: 'check', x: 0.15, y: ys[i], w: 0.037, col: '#1db21d' }));
    return tpl('ig_sq', { k: 'lin', c1: '#14030a', c2: '#f4a3b0', a: 45 }, [
      [qO(k, 0.4, 0.4, 1.0, { col: '#e11d2e', col2: '#e11d2e00', gt: 'r', op: 90 }), qO(k, 0.6, 0.06, 0.6, { col: '#ffffff', col2: '#ffffff00', gt: 'r', op: 70 }), qO(k, 0.0, 0.1, 0.5, { col: '#6b0a14', col2: '#6b0a1400', gt: 'r', op: 60 })],
      [cPh(k, 0.675, 0.6, 0.65, 1.23, { fd: 0 })],
      [qR(k, 0.503, 0.088, 0.51, 0.035, { rad: 100, col: '#ffffff' }), qX(k, 'Évangile Éternelle', 0.503, 0.088, 0.44, 2.15, { f: 'mon', b: true, col: '#14110a', ls: 55, wm: 'fit' }),
       qX(k, 'Sais-tu que', 0.2, 0.195, 0.3, 6.5, { f: 'sac', b: false, col: '#ffffff', rot: -4, wm: 'fit' }), qL(k, 'Demain c’est', 0.08, 0.259, 0.42, 5.86, { f: 'mon', b: true, sty: 115, col: '#ffffff', wm: 'fit' }), qL(k, 'Dimanche', 0.08, 0.323, 0.55, 9.64, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qX(k, '?', 0.69, 0.28, 0.2, 22, { f: 'pop', b: true, col: '#ffffff', op: 55 })],
      [qR(k, 0.2, 0.476, 0.186, 0.045, { rad: 40, col: '#ffffff' }), qX(k, 'N’oublie pas:', 0.2, 0.476, 0.16, 2.28, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }), ck,
       qL(k, 'Ta Bible,\nTon bloc note,\nTon offrande,\nRepasse tes habits,\nNe soit pas en retard.\nNe vient pas seul', 0.179, 0.64, 0.4, 3.22, { f: 'mon', b: true, col: '#ffffff', lh: 132 })],
      [qL(k, '« Je suis dans la joie quand on me dit :\nAllons à la maison de l’Éternel ! »\n(Psaume 122:1)', 0.106, 0.826, 0.38, 1.64, { f: 'mon', b: false, col: '#ffffff', lh: 137 }),
       qL(k, 'Retrouver nous sur:', 0.11, 0.894, 0.3, 1.15, { f: 'mon', b: false, col: '#ffffff', ls: 90, wm: 'fit' }),
       qR(k, 0.286, 0.929, 0.36, 0.039, { rad: 100, col: '#ffffff', op: 0, bw: 2, bc: '#ffffff' }),
       qR(k, 0.13, 0.929, 0.03, 0.03 * k.r, { rad: 20, col: '#ffffff' }), k.I({ ic: 'play', x: 0.13, y: 0.929, w: 0.02, col: '#c4141c' }), qR(k, 0.17, 0.929, 0.03, 0.03 * k.r, { rad: 20, col: '#ffffff' }), qX(k, 'f', 0.17, 0.929, 0.03, 2.6, { f: 'pop', b: true, col: '#1877f2' }), qR(k, 0.21, 0.929, 0.03, 0.03 * k.r, { rad: 20, col: '#ffffff' }), k.I({ ic: 'music', x: 0.21, y: 0.929, w: 0.02, col: '#14110a' }),
       qL(k, 'coeurnoh graphic', 0.245, 0.929, 0.19, 2.04, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qO(k, 0.6, 0.934, 0.036, { col: '#25d366' }), k.I({ ic: 'call', x: 0.6, y: 0.934, w: 0.022, col: '#ffffff' }), qL(k, 'WhatsApp : +243 000 000 000', 0.635, 0.934, 0.3, 1.82, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* q08 — « Bon début de la semaine » (jaune) */
  NT.q_semaine_j = function () {
    var k = K('ig_post'), soc = [0.53, 0.572, 0.614, 0.654], si = ['f', 'yt', 'ig', 'tt'], out = [], i;
    for (i = 0; i < 4; i++) out.push(qO(k, soc[i], 0.937, 0.037, { col: '#ffffff', op: 0, bw: 2, bc: '#ffffff' }), si[i] === 'f' ? qX(k, 'f', soc[i], 0.937, 0.03, 2.6, { f: 'pop', b: true, col: '#ffffff' }) : k.I({ ic: si[i] === 'yt' ? 'play' : (si[i] === 'ig' ? 'camera' : 'music'), x: soc[i], y: 0.937, w: 0.022, col: '#ffffff' }));
    return tpl('ig_post', { k: 'lin', c1: '#ffc83a', c2: '#f7a21b', a: 180 }, [
      [cPh(k, 0.5, 0.508, 0.95, 0.78, { fd: 0 })],
      [qR(k, 0.5, 0.88, 1.02, 0.3, { col: '#00000000', col2: '#000000', ga: 180 })],
      [qX(k, 'Bon Début de la', 0.54, 0.12, 0.55, 5.93, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), qX(k, 'Semaine', 0.485, 0.225, 0.62, 17.6, { f: 'ant', b: false, sty: 145, col: '#ffffff', gl: '#fff0c0', gs: 25, wm: 'fit' })],
      [qR(k, 0.497, 0.815, 0.704, 0.144, { col: '#ff9a00', col2: '#ff5e00', ga: 90 }), qL(k, 'Nous concluons\ndes accords, nous\nne laissons pas\ntomber nos clients.', 0.173, 0.815, 0.33, 3.1, { f: 'mon', b: false, col: '#ffffff', lh: 112 }),
       qR(k, 0.503, 0.815, 0.0015, 0.1, { col: '#ffffff' }), qL(k, '* Branding\n* Marketing Dig\n* Edition\n* Motion design', 0.54, 0.815, 0.3, 3.1, { f: 'mon', b: false, col: '#ffffff', lh: 112 })],
      [qO(k, 0.164, 0.937, 0.04, { col: '#25d366' }), k.I({ ic: 'call', x: 0.164, y: 0.937, w: 0.025, col: '#ffffff' }), qL(k, '+243 000 000 000', 0.19, 0.937, 0.27, 2.72, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), out, qL(k, '| coeurnoh', 0.68, 0.937, 0.16, 2.72, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  function qFing(k, x, y, d, col) { var out = [], i, ws = [1, 0.78, 0.58, 0.38, 0.2]; for (i = 0; i < ws.length; i++) out.push(k.S({ kind: 'ring', x: x, y: y, w: d * ws[i], h: k.sq(d * ws[i]) * 1.2, col: col, bw: 2.5 })); return out; }
  function qQuotePts() {
    var p = [], t, d2r = Math.PI / 180, X0 = 105, Y0 = 255, WW = 450, HH = 807;
    function n(x, y) { return [(x - X0) / WW - 0.5, (y - Y0) / HH - 0.5]; }
    for (t = 180; t <= 270; t += 10) p.push(n(555 + 450 * Math.cos(t * d2r), 600 + 345 * Math.sin(t * d2r)));
    for (t = 270; t >= 180; t -= 10) p.push(n(555 + 275 * Math.cos(t * d2r), 605 + 165 * Math.sin(t * d2r)));
    p.push(n(515, 605), n(515, 1062), n(105, 1062));
    return p;
  }

  /* q09 — « La simplicité » */
  NT.q_simplicite = function () {
    var k = K('ig_sq'), W = '#ffffff', O = '#f7931e', f = 'nos', z = 2.6, ys = [0.5646, 0.598, 0.631, 0.6635, 0.696, 0.727];
    return tpl('ig_sq', { k: 'lin', c1: '#ff5a0a', c2: '#ffa51a', a: 135 }, [
      [qO(k, 0.2, 0.15, 0.85, { col: '#ff8a00', op: 55 }), qO(k, 0.85, 0.12, 0.6, { col: '#ffb21a', op: 55 }), qO(k, 0.0, 0.8, 0.5, { col: '#ff8a00', op: 50 })],
      [cPh(k, 0.71, 0.48, 0.585, 1.4, { fd: 0 })],
      [qP(k, 0.263, 0.525, 0.359, 0.644, qQuotePts(), { col: '#000000' })],
      [qFing(k, 0.124, 0.09, 0.075, '#ffffff'), qX(k, 'COEURNOH', 0.152, 0.157, 0.2, 2.92, { f: 'mon', b: true, col: W, wm: 'fit' }), qX(k, 'GRAPHIC', 0.119, 0.185, 0.12, 1.8, { f: 'mon', b: false, col: W, ls: 60, wm: 'fit' })],
      [qL(k, 'En terme de', 0.129, ys[0], 0.15, z, { f: f, b: false, col: W, wm: 'one' }), qL(k, 'graphisme,', 0.261, ys[0], 0.13, z, { f: f, b: false, col: O, wm: 'one' }),
       qL(k, 'il y a selon moi deux\nchoses essentielles, la', 0.129, (ys[1] + ys[2]) / 2, 0.24, z, { f: f, b: false, col: W, lh: 126, wm: 'one' }),
       qL(k, 'simplicité', 0.129, ys[3], 0.11, z, { f: f, b: false, col: O, wm: 'one' }), qL(k, 'et la', 0.236, ys[3], 0.05, z, { f: f, b: false, col: W, wm: 'one' }), qL(k, 'clarté.', 0.285, ys[3], 0.07, z, { f: f, b: false, col: O, wm: 'one' }),
       qL(k, 'Un bon design nait de\nces deux éléments.', 0.129, (ys[4] + ys[5]) / 2, 0.25, z, { f: f, b: false, col: W, lh: 126, wm: 'one' }), qR(k, 0.155, 0.782, 0.05, 0.0035, { col: O })],
      [qL(k, '#', 0.45, 0.746, 0.06, 8.2, { f: 'mon', b: true, i: true, sty: 108, col: W, wm: 'one' }), qL(k, 'LA', 0.507, 0.746, 0.1, 8.2, { f: 'mon', b: true, i: true, sty: 108, col: O, wm: 'fit' }),
       qL(k, 'SIM', 0.448, 0.821, 0.17, 8.2, { f: 'mon', b: true, i: true, sty: 108, col: O, wm: 'one' }), qL(k, 'P', 0.608, 0.821, 0.07, 8.2, { f: 'mon', b: true, i: true, sty: 108, col: W, wm: 'one' }), qL(k, 'LICITÉ', 0.668, 0.821, 0.28, 8.2, { f: 'mon', b: true, i: true, sty: 108, col: O, wm: 'one' })],
      [qR(k, 0.5, 0.945, 1.0, 0.111, { col: W }), qO(k, 0.078, 0.941, 0.046, { col: W, bw: 2, bc: O }), k.I({ ic: 'music', x: 0.078, y: 0.941, w: 0.026, col: '#14110a' }), qO(k, 0.141, 0.941, 0.046, { col: W, bw: 2, bc: O }), k.I({ ic: 'camera', x: 0.141, y: 0.941, w: 0.026, col: '#14110a' }), qO(k, 0.204, 0.941, 0.046, { col: W, bw: 2, bc: O }), qX(k, 'f', 0.204, 0.941, 0.03, 2.8, { f: 'pop', b: true, col: '#14110a' }),
       qR(k, 0.249, 0.941, 0.0015, 0.04, { col: '#14110a' }), qL(k, 'COEURNOH', 0.27, 0.941, 0.2, 2.95, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }),
       qO(k, 0.674, 0.941, 0.046, { col: W, bw: 2, bc: O }), k.I({ ic: 'call', x: 0.674, y: 0.941, w: 0.026, col: O }), qL(k, '+243 000 000 000\n+256 000 000 000', 0.714, 0.942, 0.25, 2.2, { f: 'mon', b: true, col: '#14110a', lh: 139, wm: 'fit' })]
    ]);
  };

  /* q10 — « Bon début de semaine » (blanc et rouge) */
  NT.q_debut = function () {
    var k = K('ig_sq'), R = '#b30b0b';
    return tpl('ig_sq', { k: 'solid', c1: '#ffffff' }, [
      [qFing(k, 0.43, 0.073, 0.055, R), qL(k, 'cœurnoh', 0.476, 0.06, 0.16, 2.8, { f: 'pop', b: false, col: R, wm: 'fit' }), qL(k, 'Design', 0.476, 0.09, 0.13, 3.2, { f: 'pop', b: true, col: '#8c0a0a', wm: 'fit' })],
      [qX(k, 'Bon début de', 0.518, 0.191, 0.55, 7.12, { f: 'arc', b: false, sty: 125, col: R, wm: 'fit' }), qX(k, 'Semaine', 0.494, 0.277, 0.74, 15.2, { f: 'arc', b: false, sty: 135, col: '#a90000', wm: 'fit' })],
      [qDots(k, 0.044, 0.496, 3, 3, 0.0255, 0.009, R), qDots(k, 0.907, 0.496, 3, 3, 0.0255, 0.009, R)],
      [cPh(k, 0.56, 0.635, 0.526, 1.27, { fd: 0 })],
      [qP(k, 0.482, 0.915, 0.646, 0.171, [[-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], { col: '#ffffff', sh: true })],
      [qO(k, 0.071, 0.955, 0.0335, { col: R }), k.I({ ic: 'call', x: 0.071, y: 0.955, w: 0.02, col: '#ffffff' }), qL(k, '+243 000 000 000', 0.105, 0.955, 0.22, 2.27, { f: 'pop', b: true, col: R, wm: 'fit' }),
       qO(k, 0.692, 0.955, 0.037, { col: '#111111', bw: 2, bc: '#ffffff', sh: true }), k.I({ ic: 'music', x: 0.692, y: 0.955, w: 0.02, col: '#ffffff' }), qO(k, 0.739, 0.955, 0.037, { col: '#1877f2', bw: 2, bc: '#ffffff', sh: true }), qX(k, 'f', 0.739, 0.955, 0.03, 2.8, { f: 'pop', b: true, col: '#ffffff' }),
       qO(k, 0.787, 0.955, 0.037, { col: '#ffffff', sh: true }), k.I({ ic: 'play', x: 0.787, y: 0.955, w: 0.022, col: '#ff0000' }), qO(k, 0.837, 0.955, 0.036, { col: '#feda75', col2: '#d62976', ga: 135 }), k.I({ ic: 'camera', x: 0.837, y: 0.955, w: 0.02, col: '#ffffff' }), qL(k, 'cœurnoh', 0.867, 0.955, 0.1, 2.0, { f: 'pop', b: false, col: R, wm: 'fit' })]
    ]);
  };

  /* q11 — « Concevoir · Créer · Imprimer · Promouvoir » */
  NT.q_concevoir = function () {
    var k = K('ig_sq'), R = '#c4141c', D = '#14110a';
    return tpl('ig_sq', { k: 'lin', c1: '#f6f6f6', c2: '#d4d4d4', a: 180 }, [
      [qR(k, 0.87, 0.4, 0.25, 0.8, { col: '#cfcfcf', op: 50 }), qR(k, 0.67, 0.48, 0.1, 0.5, { col: '#d9d9d9', op: 40 }), qR(k, 0.5, 0.95, 1.0, 0.2, { col: '#c9c9c9', op: 40 }), qO(k, 0.08, 0.85, 0.55, { col: '#ffb347', col2: '#ffb34700', gt: 'r', op: 75 })],
      [cPh(k, 0.285, 0.6, 0.57, 1.41, { fd: 0 })],
      [k.S({ kind: 'ring', x: 0.3, y: 0.87, w: 0.62, h: k.sq(0.14), col: '#ffb347', bw: 5, rot: -8, sh: true }), k.S({ kind: 'ring', x: 0.3, y: 0.87, w: 0.56, h: k.sq(0.11), col: '#ffd89a', bw: 2, rot: -8 })],
      [qFing(k, 0.077, 0.09, 0.075, R), qL(k, 'cœurnoh', 0.143, 0.08, 0.16, 3.1, { f: 'pop', b: false, col: R, wm: 'fit' }), qL(k, 'Design', 0.143, 0.116, 0.13, 3.4, { f: 'pop', b: true, col: '#8c0a0a', wm: 'fit' })],
      [qO(k, 0.53, 0.114, 0.08, { col: '#000000' }), qP(k, 0.5415, 0.327, 0.062, 0.327, [[-0.5, -0.5], [0.22, -0.5], [0.5, 0.5]], { col: '#e8a62a', col2: '#c97a0c', ga: 180 })],
      [qL(k, 'CONCEVOIR\nCRÉER\nIMPRIMER\nPROMOUVOIR', 0.575, 0.29, 0.38, 6.9, { f: 'ant', b: false, col: '#111111', col2: '#9a3a12', ga: 100, lh: 122, rot: -8, skx: -12, wm: 'one' })],
      [qL(k, 'La', 0.59, 0.546, 0.05, 4.5, { f: 'mon', b: false, col: D, wm: 'one' }), qL(k, 'créativité', 0.655, 0.546, 0.25, 4.5, { f: 'mon', b: false, col: R, wm: 'one' }), qL(k, 'parle', 0.59, 0.598, 0.2, 4.5, { f: 'mon', b: false, col: D, wm: 'one' }),
       qL(k, 'le plus', 0.59, 0.654, 0.2, 4.5, { f: 'mon', b: false, col: D, wm: 'one' }), qL(k, 'fort.', 0.59, 0.706, 0.12, 4.5, { f: 'mon', b: false, col: R, wm: 'one' }), qR(k, 0.718, 0.71, 0.057, 0.007, { rad: 100, col: '#e8a62a', col2: '#c97a0c', ga: 90 })],
      [qO(k, 0.739, 0.79, 0.036, { col: D }), k.I({ ic: 'call', x: 0.739, y: 0.79, w: 0.02, col: '#ffffff' }), qO(k, 0.781, 0.79, 0.036, { col: '#25d366' }), k.I({ ic: 'call', x: 0.781, y: 0.79, w: 0.02, col: '#ffffff' }),
       qL(k, '+243 000 000 000\n+256 000 000 000', 0.684, 0.85, 0.22, 2.2, { f: 'mon', b: true, col: D, lh: 139, wm: 'fit' })],
      [qR(k, 0.834, 0.94, 0.303, 0.1, { rad: 30, col: '#ffffff', sh: true }), qL(k, 'AXÉ SUR LE', 0.712, 0.911, 0.25, 2.35, { f: 'mon', b: true, col: D, wm: 'fit' }), qL(k, 'DÉVELOPPEMENT', 0.712, 0.935, 0.25, 2.35, { f: 'mon', b: true, col: R, wm: 'fit' }), qL(k, 'DES ENTREPRISES', 0.712, 0.96, 0.22, 2.35, { f: 'mon', b: true, col: D, wm: 'fit' }), qL(k, '.', 0.9, 0.96, 0.02, 2.35, { f: 'mon', b: true, col: R, wm: 'one' })]
    ]);
  };

  /* q12 — « One Day to Go » (bus) */
  NT.q_onedaygo = function () {
    var k = K('ig_post'), D = '#1a2236', ph = [[0.566, 0.2, '#1f5fb8'], [0.68, 0.2, '#c4202c'], [0.789, 0.2, '#4cb54a']], pp = [], i;
    for (i = 0; i < 3; i++) pp.push(qR(k, ph[i][0], 0.43, 0.11, 0.168, { col: ph[i][2] }), cPh(k, ph[i][0], 0.43, 0.11, 1.45, { fd: 18 }), qX(k, 'Pst. Nom Prénom', ph[i][0], 0.532, 0.11, 0.9, { f: 'mon', b: false, col: '#14110a', wm: 'fit' }));
    return tpl('ig_post', { k: 'lin', c1: '#1f8be6', c2: '#bfe3f7', a: 180 }, [
      [qO(k, 0.05, 0.43, 0.28, { col: '#ffffff', op: 70 }), qO(k, 0.92, 0.3, 0.22, { col: '#ffffff', op: 60 }), qO(k, 0.08, 0.5, 0.2, { col: '#ffffff', op: 55 }), qO(k, 1.0, 0.6, 0.32, { col: '#ffffff', col2: '#ffffff00', gt: 'r', op: 70 })],
      [qR(k, 0.5, 0.93, 1.02, 0.16, { col: '#6b6e78', col2: '#2b2d33', ga: 180 }), qR(k, 0.25, 0.965, 0.12, 0.008, { col: '#ffffff', op: 60, rot: -4 }), qR(k, 0.6, 0.975, 0.14, 0.008, { col: '#ffffff', op: 60, rot: -2 })],
      [qR(k, 0.683, 0.56, 0.6, 0.56, { rad: 9, col: '#e8283a', col2: '#b5121e', ga: 180, sh: true }), qR(k, 0.683, 0.285, 0.52, 0.012, { rad: 100, col: '#ffffff', op: 70 }), qR(k, 0.683, 0.563, 0.55, 0.49, { rad: 3, col: '#ffffff', col2: '#ececec', ga: 180 }),
       qR(k, 0.415, 0.58, 0.05, 0.4, { rad: 30, col: '#ffb52e', col2: '#ffffff', ga: 90 }), qR(k, 0.95, 0.58, 0.05, 0.4, { rad: 30, col: '#ffffff', col2: '#ffb52e', ga: 90 }),
       qR(k, 0.415, 0.67, 0.05, 0.2, { rad: 20, col: '#f58220' }), qR(k, 0.415, 0.655, 0.035, 0.03, { col: '#ffffff' }), qR(k, 0.95, 0.67, 0.05, 0.2, { rad: 20, col: '#f58220' }), qR(k, 0.95, 0.655, 0.035, 0.03, { col: '#ffffff' }),
       qR(k, 0.683, 0.81, 0.6, 0.085, { rad: 8, col: '#2a2c33' })],
      [cPh(k, 0.19, 0.68, 0.39, 1.84, { fd: 0 }), cPh(k, 0.36, 0.41, 0.085, 1.15, { mk: 'circle', fd: 0 })],
      [qO(k, 0.575, 0.31, 0.035, { col: '#d9d9d9', bw: 1, bc: '#999999' }), qL(k, 'NOM DE VOTRE ORGANISATION\nNOM DE L’ÉVÉNEMENT', 0.61, 0.31, 0.25, 0.95, { f: 'mon', b: true, col: '#14110a', lh: 120, wm: 'fit' }), qR(k, 0.683, 0.43, 0.46, 0.2, { col: '#ffffff', op: 0 }), pp,
       qR(k, 0.786, 0.6, 0.113, 0.1, { col: '#ffd21a' }), cPh(k, 0.786, 0.6, 0.113, 1.0, { fd: 18 }), qX(k, 'Pst. Nom Prénom', 0.786, 0.664, 0.11, 0.9, { f: 'mon', b: false, col: '#14110a', wm: 'fit' }),
       k.I({ ic: 'fire', x: 0.5, y: 0.6, w: 0.055, col: '#f58220' }), qL(k, 'NOM DE\nL’ÉVÉNEMENT', 0.53, 0.605, 0.15, 2.6, { f: 'ant', b: false, col: '#14110a', lh: 100, wm: 'fit' }),
       qR(k, 0.5, 0.682, 0.06, 0.013, { col: '#d0141c' }), qX(k, 'DATE', 0.5, 0.682, 0.05, 0.8, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, '4TH-6TH\nDEC 2026', 0.5, 0.712, 0.09, 1.6, { f: 'mon', b: true, col: '#d0141c', lh: 100, wm: 'fit' }),
       qR(k, 0.6, 0.682, 0.06, 0.013, { col: '#d0141c' }), qX(k, 'THEME', 0.6, 0.682, 0.05, 0.8, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'HIGHER\nCALLING', 0.655, 0.712, 0.12, 2.0, { f: 'mon', b: true, i: true, col: '#d0141c', lh: 100, wm: 'fit' }),
       qR(k, 0.62, 0.75, 0.28, 0.022, { rad: 100, col: '#14110a' }), qL(k, 'VENUE: Lieu de l’événement', 0.5, 0.75, 0.25, 0.95, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qL(k, 'Call: +243 000 000 000', 0.78, 0.752, 0.17, 0.9, { f: 'mon', b: true, col: '#14110a', wm: 'fit' })],
      [qL(k, 'One', 0.12, 0.2, 0.3, 14, { f: 'mon', b: true, col: D, wm: 'fit' }), qL(k, 'Day', 0.12, 0.275, 0.3, 14, { f: 'mon', b: true, col: D, wm: 'fit' }), qO(k, 0.2, 0.355, 0.0001, { op: 0 }),
       k.S({ kind: 'circle', x: 0.19, y: 0.348, w: 0.15, h: 0.055, col: '#ffffff', op: 80, bw: 2, bc: '#3b86e8' }), qX(k, 'to Go', 0.19, 0.348, 0.1, 2.9, { f: 'mon', b: true, col: '#1f5fb8', wm: 'fit' }),
       qR(k, 0.673, 0.241, 0.435, 0.074, { rad: 30, col: '#ffffff', op: 40, bw: 1, bc: '#ffffff' }), qX(k, 'Don’t be left behind!', 0.673, 0.241, 0.36, 2.9, { f: 'mon', b: false, col: '#3a3f4c', wm: 'fit' }),
       qO(k, 0.09, 0.085, 0.08, { col: '#d9d9d9', bw: 1, bc: '#999999' }), qL(k, 'NOM DE VOTRE ORGANISATION\n(SIGLE) NOM DU MINISTÈRE', 0.14, 0.085, 0.4, 1.35, { f: 'mon', b: false, col: '#1a2236', lh: 125, wm: 'fit' }),
       k.I({ ic: 'fire', x: 0.8, y: 0.087, w: 0.075, col: '#f58220' }), qL(k, 'NOM DE\nL’ÉVÉNEMENT', 0.83, 0.087, 0.16, 2.4, { f: 'ant', b: false, col: '#ffffff', lh: 100, wm: 'fit' })]
    ]);
  };

  /* q13 — « Formation IA » (vert) */
  NT.q_formation_ia = function () {
    var k = K('ig_post'), G = '#0e5a38', lg = [], i;
    for (i = 0; i < 9; i++) lg.push(cPh(k, 0.06 + i * 0.109, 0.912, 0.07, 0.8, { fd: 0, rad: 8 }));
    return tpl('ig_post', { k: 'lin', c1: '#ffffff', c2: '#eaf1f4', a: 180 }, [
      [k.S({ kind: 'ring', x: 0.1, y: 0.3, w: 0.34, h: k.sq(0.34), col: '#bcdce6', bw: 1 }), k.S({ kind: 'ring', x: 0.06, y: 0.42, w: 0.22, h: k.sq(0.22), col: '#bcdce6', bw: 1 }), k.S({ kind: 'ring', x: 0.2, y: 0.18, w: 0.12, h: k.sq(0.12), col: '#bcdce6', bw: 1 }), qDots(k, 0.04, 0.32, 5, 3, 0.04, 0.008, '#9fd0df'),
       qR(k, 0.89, 0.37, 0.05, 0.62, { col: '#9aa5a8', op: 75 }), qR(k, 0.89, 0.43, 0.14, 0.03, { rad: 100, col: '#9aa5a8', op: 75 }), qR(k, 0.89, 0.5, 0.17, 0.035, { rad: 100, col: '#9aa5a8', op: 75 }), qR(k, 0.89, 0.57, 0.12, 0.03, { rad: 100, col: '#9aa5a8', op: 75 }), qO(k, 0.86, 0.05, 0.2, { col: '#0e5a38', op: 85 }), qO(k, 0.77, 0.24, 0.16, { col: '#bcdce6', op: 50, bw: 1, bc: '#7fb8cc' })],
      [qO(k, 0.45, 0.65, 0.78, { col: '#dcebe5' })],
      [cPh(k, 0.5, 0.575, 0.72, 0.51, { fd: 0 })],
      [qR(k, 0.5, 0.804, 1.03, 0.163, { col: '#0e5a38', col2: '#093d26', ga: 180 }), qR(k, 0.5, 0.955, 1.03, 0.11, { col: '#ffffff' })],
      [qR(k, 0.43, 0.0625 + 0.03, 0.34, 0.025, { col: '#d0141c', rot: -3, rad: 20 }), qR(k, 0.54, 0.093, 0.46, 0.06, { rad: 25, col: G }), qX(k, 'NOM DE VOTRE ORGANISATION IA HACKATHON', 0.54, 0.093, 0.42, 1.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.1, 0.075, 0.1, 0.075 * k.r, { rad: 20, col: '#ffffff', op: 80, bw: 2, bc: '#b8c4c8' }), qX(k, 'AI', 0.1, 0.075, 0.07, 4.6, { f: 'mon', b: true, col: '#b8c4c8', wm: 'fit' }), qO(k, 0.253, 0.092, 0.058, { col: '#ffffff', bw: 2, bc: '#d0141c' }),
       qX(k, 'FORMATION IA', 0.52, 0.196, 0.55, 13, { f: 'ant', b: false, sty: 105, col: G, wm: 'fit' }),
       k.S({ kind: 'bubble', x: 0.545, y: 0.307, w: 0.435, h: 0.065, col: G, rad: 25 }), qX(k, 'COMPETITION EN EQUIPE', 0.545, 0.305, 0.38, 2.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qO(k, 0.5, 0.262, 0.045, { col: '#ffffff', bw: 2, bc: '#d0141c' }), qX(k, '&', 0.5, 0.262, 0.04, 2.8, { f: 'mon', b: true, col: '#d0141c' }),
       k.I({ ic: 'pin', x: 0.38, y: 0.359, w: 0.028, col: '#d0141c' }), qL(k, 'Silikin-Village', 0.405, 0.359, 0.3, 4.2, { f: 'mon', b: true, col: '#d0141c', wm: 'fit' })],
      [qR(k, 0.265, 0.725, 0.355, 0.082, { col: '#ffffff' }), qX(k, 'DU 28 AU 29\nAOÛT 2026', 0.265, 0.725, 0.3, 2.9, { f: 'mon', b: true, col: G, lh: 115, wm: 'fit' }), qR(k, 0.265, 0.788, 0.355, 0.044, { col: '#d9c58b', col2: '#bba76a', ga: 90 }), qX(k, '8H00-17H00', 0.265, 0.788, 0.3, 2.6, { f: 'mon', b: true, col: G, wm: 'fit' }),
       qR(k, 0.265, 0.852, 0.36, 0.038, { rad: 100, col: '#ffffff' }), qL(k, 'PARTICIPATION', 0.098, 0.852, 0.14, 1.6, { f: 'mon', b: false, col: G, wm: 'fit' }), qR(k, 0.28, 0.852, 0.1, 0.0015, { col: G }), qL(k, '100$', 0.34, 0.852, 0.08, 3, { f: 'mon', b: true, col: G, wm: 'fit' }),
       k.I({ ic: 'call', x: 0.5, y: 0.8, w: 0.018, col: '#ffffff' }), qL(k, '+243 000 000 000', 0.54, 0.8, 0.2, 1.7, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), k.I({ ic: 'call', x: 0.5, y: 0.822, w: 0.018, col: '#ffffff' }), qL(k, '+243 000 000 000', 0.54, 0.823, 0.2, 1.7, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       k.I({ ic: 'mail', x: 0.5, y: 0.846, w: 0.018, col: '#ffffff' }), qL(k, 'contact@exemple.com', 0.54, 0.847, 0.2, 1.7, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), k.I({ ic: 'globe', x: 0.5, y: 0.868, w: 0.018, col: '#ffffff' }), qL(k, 'www.exemple.com', 0.54, 0.87, 0.2, 1.7, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.815, 0.789, 0.139, 0.105, { rad: 12, col: '#ffffff' }), k.I({ ic: 'qrbox', x: 0.815, y: 0.789, w: 0.1, col: '#14110a' }), qX(k, 'Scanner le QR code\npour s’inscrire', 0.815, 0.865, 0.18, 1.2, { f: 'mon', b: false, i: true, col: '#ffffff', lh: 105, wm: 'fit' })],
      [lg]
    ]);
  };

  /* q14 — retraite d’hommes dans les lunettes */
  NT.q_lunettes = function () {
    var k = K('ig_sq'), pf = [0.21, 0.28, 0.354, 0.456, 0.565, 0.64, 0.735], pp = [], i, dr = [];
    for (i = 0; i < 7; i++) pp.push(cPh(k, pf[i], i === 3 ? 0.4 : 0.42, i === 3 ? 0.1 : 0.08, i === 3 ? 1.3 : 1.35, { fd: 20 }));
    [[0.2, 0.2], [0.3, 0.16], [0.7, 0.18], [0.82, 0.3], [0.12, 0.6], [0.88, 0.62], [0.5, 0.12], [0.62, 0.75], [0.35, 0.8], [0.78, 0.85]].forEach(function (d) { dr.push(qO(k, d[0], d[1], 0.018, { col: '#ffffff', op: 35 })); });
    return tpl('ig_sq', { k: 'lin', c1: '#7a4a2e', c2: '#a8683f', a: 135 }, [
      [cPh(k, 0.5, 0.5, 1.0, 1.0, { fd: 0 })],
      [qR(k, 0.5, 0.52, 0.76, 0.77, { rad: 6, col: '#0a0a0a', sh: true }), qO(k, 0.07, 0.17, 0.035, { col: '#cfd3d6', col2: '#7e848a', gt: 'r' })],
      [qR(k, 0.482, 0.515, 0.68, 0.7, { rad: 3, col: '#c2410c', col2: '#3a0d05', gt: 'r' }), qO(k, 0.5, 0.42, 0.55, { col: '#ffcf4d', col2: '#ffcf4d00', gt: 'r', op: 90 })],
      [qO(k, 0.285, 0.26, 0.06, { col: '#2a5db0', bw: 1, bc: '#ffffff' }), qL(k, 'NOM DE VOTRE ORGANISATION [SIGLE]', 0.33, 0.26, 0.3, 1.5, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'PRESENTS', 0.5, 0.31, 0.1, 1.0, { f: 'mon', b: false, col: '#ffffff', ls: 60, wm: 'fit' }),
       k.S({ kind: 'ribbon', x: 0.5, y: 0.345, w: 0.3, h: 0.035, col: '#d0141c', col2: '#8a0a10', ga: 180 }), qX(k, '-2026 NOM DE L’ÉVÉNEMENT-', 0.5, 0.345, 0.25, 1.35, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' }), qX(k, 'Ministering', 0.5, 0.385, 0.12, 2.0, { f: 'sac', b: false, col: '#ffffff', wm: 'fit' })],
      [pp, qL(k, 'Pst. Nom', 0.2, 0.545, 0.1, 0.8, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qR(k, 0.255, 0.615, 0.1, 0.03, { col: '#ffd21a' }), qL(k, 'ARRIVAL TIME', 0.205, 0.615, 0.1, 1.2, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }), qX(k, '4PM', 0.24, 0.66, 0.1, 3.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.25, 0.71, 0.16, 0.03, { col: '#d0141c' }), qX(k, 'MORNING SESSION', 0.25, 0.71, 0.14, 1.2, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, '8AM', 0.265, 0.755, 0.08, 3.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.715, 0.6, 0.15, 0.032, { col: '#d0141c' }), qX(k, 'EVENING SESSION', 0.715, 0.6, 0.14, 1.2, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, '6PM', 0.73, 0.65, 0.1, 3.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qX(k, 'Theme:', 0.5, 0.605, 0.1, 1.9, { f: 'cin', b: true, i: true, col: '#ffffff', wm: 'fit' }), qX(k, 'THE GLORY OF', 0.5, 0.628, 0.3, 2.9, { f: 'cin', b: true, col: '#ffffff', wm: 'fit' }),
       qX(k, 'THE LORD,\nREVEALED', 0.5, 0.71, 0.4, 7.8, { f: 'cin', b: true, col: '#fff3b0', col2: '#c8921a', ga: 180, ol: 1.5, oc: '#4a2c05', sh: true, lh: 100, wm: 'fit' }),
       qX(k, 'Lieu de l’événement, ville.\nRoute ou adresse précise', 0.5, 0.818, 0.4, 1.6, { f: 'mon', b: false, col: '#ffffff', lh: 120, wm: 'fit' }), qL(k, '+243 000 000 000\n+243 000 000 000', 0.64, 0.775, 0.17, 0.9, { f: 'mon', b: false, i: true, col: '#ffffff', lh: 120, wm: 'fit' })],
      [dr, qL(k, 'VotreMarque', 0.04, 0.9, 0.12, 1.3, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' }), qL(k, '+243 000 000 000', 0.175, 0.9, 0.16, 1.1, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  function qRib(k, x, y, w, h, rot, c1, c2, txt) { return [qR(k, x, y, w, h, { col: c1, col2: c2, ga: 90, rot: rot }), qX(k, txt, x, y, w * 0.95, 1.9, { f: 'mon', b: true, col: '#ffffff', rot: rot, ls: 12, wm: 'fit' })]; }

  /* q15 — « Birthday » rétro (rubans orange, rouge, vert) */
  NT.q_bday_rubans = function () {
    var k = K('ig_post'), cf = [[0.23, 0.31, '#f7931e'], [0.67, 0.18, '#4cb54a'], [0.88, 0.45, '#e11d1d'], [0.15, 0.58, '#f7931e'], [0.58, 0.62, '#4cb54a'], [0.55, 0.93, '#f7931e'], [0.9, 0.62, '#4cb54a']];
    return tpl('ig_post', { k: 'solid', c1: '#ebebea', tx: 'crumple', ti: 30 }, [
      [cf.map(function (c) { return k.S({ kind: 'diamond', x: c[0], y: c[1], w: 0.025, h: k.sq(0.025), col: c[2], rot: 20 }); }), k.S({ kind: 'ring', x: 0.93, y: 0.36, w: 0.3, h: k.sq(0.3), col: '#7bc043', bw: 2 }), k.S({ kind: 'ring', x: 0.82, y: 0.47, w: 0.14, h: k.sq(0.14), col: '#f7931e', bw: 2 })],
      [cPh(k, 0.15, 0.2, 0.33, 1.22, { fd: 15 }), cPh(k, 0.38, 0.6, 0.45, 1.5, { fd: 10 })],
      [qRib(k, 0.28, 0.22, 0.62, 0.055, -62, '#ff7a00', '#e11d1d', 'HAPPY BIRTHDAY   HAPPY BIRTHDAY'), qRib(k, 0.1, 0.77, 0.5, 0.05, 22, '#ff7a00', '#f7931e', 'RTHDAY   HAPPY BIRTHDAY'), qRib(k, 0.92, 0.86, 0.5, 0.05, -62, '#3aa03a', '#7bc043', 'PPY BIRTHDAY   HAPPY')],
      [qX(k, 'BIRTH OF A KING   ·   NOM   ·   MMXXIII', 0.5, 0.036, 0.6, 1.1, { f: 'mon', b: false, col: '#9a9a9a', ls: 50, wm: 'fit' }),
       qR(k, 0.64, 0.075, 0.09, 0.025, { col: '#e0301e' }), qX(k, 'TM.', 0.64, 0.075, 0.06, 1.5, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       k.S({ kind: 'bubble', x: 0.64, y: 0.165, w: 0.17, h: 0.13, col: '#4cb54a', col2: '#2e9e2e', ga: 180 }), qX(k, 'NOM\nPRÉNOM', 0.64, 0.157, 0.13, 2.5, { f: 'mon', b: true, col: '#ffffff', lh: 105, wm: 'fit' }),
       qX(k, 'Birth\nday', 0.6, 0.4, 0.4, 19, { f: 'shr', b: false, col: '#f7931e', col2: '#e11d1d', ga: 170, lh: 78, wm: 'fit' }), qX(k, '+1 TODAY', 0.78, 0.365, 0.14, 2.3, { f: 'mon', b: true, col: '#e11d1d', wm: 'fit' })],
      [qL(k, 'Joyeux anniversaire à une personne extraordinaire.\nEn ce jour spécial, je te souhaite toute la joie,\nle rire et le succès du monde. Que ton année\nsoit remplie d’aventures passionnantes et de\nmoments précieux. Merci d’être non seulement\nun proche mais aussi un ami incroyable. Profite\nde chaque instant, tu le mérites !', 0.6, 0.71, 0.27, 0.95, { f: 'mon', b: false, col: '#666666', lh: 135, wm: 'fit' }),
       qL(k, '9TH\nDEC.', 0.6, 0.835, 0.12, 3.6, { f: 'mon', b: true, col: '#3aa03a', lh: 100, wm: 'fit' }), qR(k, 0.825, 0.9, 0.09, 0.07, { rad: 30, col: '#f7931e', col2: '#ff6a00', ga: 135 }), qX(k, '+1', 0.825, 0.9, 0.06, 3.2, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* q16 — « Happy Birth Day » bleu (points et courbes orange) */
  NT.q_bday_bleu = function () {
    var k = K('ig_post'), B = '#0a4a9a';
    return tpl('ig_post', { k: 'solid', c1: '#ffffff', p: 'dots', pc: '#9aa0a6', po: 16 }, [
      [k.S({ kind: 'ring', x: 0.0, y: 0.0, w: 0.95, h: k.sq(0.95) * 1.1, col: '#f7931e', bw: 55 }), k.S({ kind: 'ring', x: 1.12, y: 0.52, w: 0.7, h: k.sq(0.7) * 1.2, col: '#f7931e', bw: 38 }), qO(k, 0.0, 0.95, 0.1, { col: '#e8171f' }), qO(k, 0.9, 0.96, 0.018, { col: '#f7931e' }), qO(k, 0.93, 0.96, 0.018, { col: '#0a6fc2' }), qO(k, 0.965, 0.96, 0.018, { col: '#e8171f' })],
      [qX(k, 'Birth', 0.5, 0.2, 0.82, 33, { f: 'tit', b: false, col: '#0aa0e0', col2: '#0a4a9a', ga: 180, ol: 9, oc: '#ffffff', sh: true, wm: 'fit' }), qX(k, 'Day', 0.5, 0.4, 0.82, 33, { f: 'tit', b: false, col: '#0aa0e0', col2: '#0a4a9a', ga: 180, ol: 9, oc: '#ffffff', sh: true, wm: 'fit' }),
       k.S({ kind: 'bubble', x: 0.725, y: 0.07, w: 0.17, h: 0.04, col: '#0a6fc2', rad: 25 }), qX(k, 'HAPPY', 0.725, 0.067, 0.13, 2.2, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, '+1', 0.87, 0.133, 0.06, 2.6, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [cPh(k, 0.49, 0.55, 0.65, 1.5, { fd: 22 })],
      [qO(k, 0.177, 0.53, 0.163, { col: '#0a6fc2', col2: B, ga: 160, bw: 8, bc: '#ffffff', sh: true }), qX(k, 'VOTRE\nNOM', 0.177, 0.53, 0.12, 2.5, { f: 'mon', b: true, col: '#ffffff', lh: 100, wm: 'fit' }),
       qR(k, 0.5, 0.934, 0.64, 0.0025, { col: '#14110a' }), qR(k, 0.5, 0.982, 0.64, 0.0025, { col: '#14110a' }),
       qR(k, 0.271, 0.958, 0.197, 0.037, { col: '#d0141c' }), qX(k, 'BLESSINGS', 0.271, 0.958, 0.15, 2.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qR(k, 0.5, 0.958, 0.197, 0.037, { col: B }), qX(k, 'GRACE', 0.5, 0.958, 0.15, 2.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qR(k, 0.714, 0.958, 0.197, 0.037, { col: '#f7931e' }), qX(k, 'JOY', 0.714, 0.958, 0.15, 2.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* q17 — « Glorious Birthday » crème et or */
  NT.q_bday_or = function () {
    var k = K('ig_post'), G = '#b88a1a';
    return tpl('ig_post', { k: 'lin', c1: '#fbf8f1', c2: '#f3ede0', a: 180 }, [
      [qO(k, 0.88, 0.5, 0.3, { col: '#ece4d2', op: 60 }), qO(k, 0.12, 0.6, 0.3, { col: '#ece4d2', op: 50 })],
      [cPh(k, 0.7, 0.32, 0.36, 1.3, { fd: 45 }), cPh(k, 0.4, 0.45, 0.78, 1.15, { fd: 30 })],
      [qX(k, 'GLORIOUS BIRTHDAY', 0.5, 0.088, 0.55, 1.35, { f: 'mon', b: false, col: '#5a4a1a', ls: 120, wm: 'fit' }),
       qO(k, 0.27, 0.22, 0.083, { col: '#ffb02e', col2: '#f77f00', gt: 'r' }), qX(k, '+1', 0.27, 0.22, 0.06, 3.0, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'PLUS ONE · PLUS ONE · ', 0.27, 0.22, 0.14, 1.0, { f: 'mon', b: false, col: '#5a4a1a', curve: 100, wm: 'fit' }),
       qX(k, '14TH\nMAY', 0.255, 0.325, 0.1, 2.9, { f: 'mon', b: true, col: '#14110a', lh: 100, wm: 'fit' })],
      [qX(k, 'nom', 0.49, 0.74, 0.56, 22, { f: 'mon', b: true, col: G, col2: '#d9a82a', ga: 120, wm: 'fit' }), qX(k, 'M U S I C', 0.255, 0.8, 0.12, 1.4, { f: 'mon', b: false, col: '#c4141c', ls: 100, wm: 'fit' }),
       qX(k, 'Joyeux anniversaire ! Que Dieu te bénisse d’une joie continue,\nde santé et de succès en répandant sa parole à travers ta musique.\nQue ta journée soit remplie de paix et de joie !', 0.5, 0.86, 0.6, 1.25, { f: 'mon', b: false, col: '#5a4a1a', lh: 128, wm: 'fit' }), qX(k, 'Chanteur . Auteur-compositeur . Pasteur', 0.5, 0.9, 0.4, 1.1, { f: 'mon', b: false, col: G, ls: 40, wm: 'fit' })],
      [qP(k, 0.02, 0.96, 0.16, 0.12, qBlob([1, 0.8, 0.95, 0.75, 1, 0.85, 0.9, 0.8]), { col: '#ffc01e' }), qO(k, 0.09, 0.93, 0.03, { col: '#ffc01e' }), qP(k, 0.93, 0.9, 0.14, 0.24, qBlob([1, 0.55, 0.9, 0.5, 1, 0.55, 0.9, 0.5]), { col: '#f77f00', col2: '#ff5a00', ga: 120, rot: 10 }), qO(k, 0.835, 0.92, 0.03, { col: '#f77f00' })]
    ]);
  };

  /* q18 — « Birth » rouge (Eugenie) */
  NT.q_bday_rouge = function () {
    var k = K('ig_post'), R = '#d0141c';
    return tpl('ig_post', { k: 'lin', c1: '#ffffff', c2: '#a9d4f0', a: 180, p: 'rays', pc: '#ffffff', po: 20 }, [
      [qO(k, 0.15, 0.78, 0.06, { col: '#e8b823', op: 55 }), qO(k, 0.82, 0.55, 0.07, { col: '#e8b823', op: 55 }), qO(k, 0.9, 0.9, 0.05, { col: '#e8b823', op: 45 }), qO(k, 0.1, 0.3, 0.04, { col: '#e8b823', op: 45 }), qO(k, 0.8, 0.12, 0.04, { col: '#e8b823', op: 45 }), qO(k, 0.35, 0.65, 0.04, { col: '#e8b823', op: 40 })],
      [qX(k, 'Birth', 0.5, 0.2, 0.6, 30, { f: 'bod', b: true, sty: 130, col: R, wm: 'fit' }), qX(k, 'Birth', 0.5, 0.5, 0.6, 30, { f: 'bod', b: true, sty: 130, col: R, wm: 'fit' }), qX(k, 'HAPPY\nBIRTH\nDAY', 0.5, 0.083, 0.12, 3.4, { f: 'bod', b: true, col: '#14110a', lh: 98, wm: 'fit' })],
      [qO(k, 0.24, 0.38, 0.17, { col: '#f4f9fd' }), qO(k, 0.78, 0.37, 0.17, { col: '#f4f9fd' })],
      [cPh(k, 0.47, 0.52, 0.52, 1.5, { fd: 12 })],
      [qO(k, 0.24, 0.38, 0.14, { col: '#f5a318' }), qX(k, 'VOTRE\nPRÉNOM\nNOM', 0.24, 0.38, 0.1, 1.9, { f: 'mon', b: true, col: '#ffffff', lh: 105, wm: 'fit' }), qO(k, 0.78, 0.37, 0.14, { col: '#7a1d9a' }), qX(k, '+1', 0.78, 0.37, 0.08, 2.4, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.5, 0.845, 0.62, 0.002, { col: '#14110a' }), qR(k, 0.5, 0.887, 0.62, 0.002, { col: '#14110a' }),
       qR(k, 0.31, 0.866, 0.19, 0.03, { col: '#7a1d9a' }), qX(k, 'GRÂCE', 0.31, 0.866, 0.14, 1.9, { f: 'mon', b: false, col: '#ffffff', ls: 100, wm: 'fit' }), qR(k, 0.52, 0.866, 0.19, 0.03, { col: '#f5a318' }), qX(k, 'FAVEUR', 0.52, 0.866, 0.14, 1.9, { f: 'mon', b: false, col: '#ffffff', ls: 100, wm: 'fit' }), qR(k, 0.73, 0.866, 0.19, 0.03, { col: R }), qX(k, 'AMOUR', 0.73, 0.866, 0.14, 1.9, { f: 'mon', b: false, col: '#ffffff', ls: 100, wm: 'fit' })]
    ]);
  };

  /* q19 — « Happy Birthday » violet et rose */
  NT.q_bday_violet = function () {
    var k = K('ig_post'), V = '#7a1fa2';
    return tpl('ig_post', { k: 'solid', c1: '#ffffff' }, [
      [qP(k, 0.3, 0.55, 0.7, 0.9, [[-0.5, -0.5], [-0.2, -0.5], [0.5, 0.0], [-0.2, 0.5], [-0.5, 0.5], [0.2, 0.0]], { col: '#efefef' }), qP(k, 0.85, 0.35, 0.5, 0.7, [[-0.5, -0.5], [-0.2, -0.5], [0.5, 0.0], [-0.2, 0.5], [-0.5, 0.5], [0.2, 0.0]], { col: '#f2f2f2' })],
      [k.S({ kind: 'ring', x: 0.56, y: 0.17, w: 0.26, h: k.sq(0.26) * 1.5, col: V, bw: 30 }), qO(k, 0.11, 0.57, 0.075, { col: V }), k.S({ kind: 'ring', x: 0.21, y: 0.56, w: 0.18, h: k.sq(0.18) * 1.2, col: V, bw: 22 })],
      [cPh(k, 0.52, 0.55, 0.62, 1.6, { fd: 0 })],
      [qL(k, 'HAPPY\nBIRTHDAY', 0.047, 0.115, 0.3, 6.2, { f: 'mon', b: true, col: '#e6197a', col2: V, ga: 120, lh: 96, wm: 'fit' }),
       qX(k, 'HAPPY BIRTHDAY · HAPPY BIRTHDAY', 0.81, 0.255, 0.2, 1.0, { f: 'mon', b: false, col: V, curve: 100, wm: 'fit' }), qX(k, 'HAPPY BIRTHDAY · HAPPY BIRTHDAY', 0.81, 0.34, 0.2, 1.0, { f: 'mon', b: false, col: V, curve: -100, wm: 'fit' }), qX(k, 'PLUS ONE\nTODAY', 0.81, 0.297, 0.14, 2.2, { f: 'mon', b: true, col: V, lh: 105, wm: 'fit' })],
      [qR(k, 0.5, 0.711, 0.62, 0.0015, { col: '#14110a' }), qR(k, 0.5, 0.78, 0.62, 0.0015, { col: '#14110a' }), qL(k, 'QUE LE BON SEIGNEUR BÉNISSE VOTRE\nNOUVEL ÂGE. VIVEZ LONGTEMPS', 0.184, 0.743, 0.32, 1.45, { f: 'mon', b: true, col: '#14110a', lh: 125, wm: 'fit' }), qP(k, 0.505, 0.743, 0.025, 0.025, [[0.5, -0.5], [0.5, 0.5], [-0.5, 0.0]], { col: V }),
       qR(k, 0.67, 0.74, 0.255, 0.07, { rad: 100, col: '#e6197a', col2: '#f7931e', ga: 90 }), qX(k, '00.00.00', 0.67, 0.74, 0.18, 3.6, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qR(k, 0.5, 0.851, 0.62, 0.06, { col: V }), qR(k, 0.3, 0.851, 0.31, 0.06, { col: '#c1124f', col2: '#8a0a3c', ga: 120 }), qL(k, 'TITRE · VOTRE ENTREPRISE\n(NOM DE L’ENTREPRISE)', 0.5, 0.851, 0.3, 1.4, { f: 'mon', b: false, col: '#ffffff', lh: 130, wm: 'fit' })]
    ]);
  };

  /* q20 — « Happy Birthday » doré et fenêtre */
  NT.q_bday_fenetre = function () {
    var k = K('ig_post'), O = '#c8741a';
    return tpl('ig_post', { k: 'lin', c1: '#f4f3f1', c2: '#e8e4df', a: 180 }, [
      [qR(k, 0.25, 0.4, 0.12, 0.9, { col: '#ffffff', op: 40, rot: 8 }), qR(k, 0.9, 0.45, 0.1, 0.8, { col: '#ffffff', op: 40, rot: 8 })],
      [cPh(k, 0.54, 0.4, 0.66, 1.4, { fd: 28 })],
      [qR(k, 0.6, 0.3, 0.32, 0.1, { rad: 100, col: O, op: 65, rot: -40 }), qR(k, 0.3, 0.46, 0.35, 0.07, { rad: 100, col: O, op: 60, rot: -25 }), qR(k, 0.8, 0.43, 0.2, 0.06, { rad: 100, col: O, op: 60, rot: -25 })],
      [qO(k, 0.495, 0.405, 0.13, { col: '#f6a21a', col2: '#ffd89a', gt: 'r', op: 90 }), cPh(k, 0.5, 0.7, 0.2, 2.9, { fd: 25 })],
      [qL(k, 'HAPPY\nBIRTH\nDAY', 0.085, 0.3, 0.3, 7.1, { f: 'mon', b: true, sty: 125, col: '#b8630a', col2: '#e8a02a', ga: 180, lh: 90, wm: 'fit' })],
      [qL(k, 'Joyeux anniversaire à une femme\nextraordinaire ! Que Dieu te bénisse\nabondamment aujourd’hui et toujours.\nQue ton cœur soit rempli de joie, ta vie\nde sens et ton esprit de paix. Tu mérites\ntout l’amour et toute la célébration\ndu monde.', 0.088, 0.827, 0.4, 1.45, { f: 'mon', b: true, col: '#6b3a0c', col2: '#e8a02a', ga: 180, lh: 135, wm: 'fit' }),
       qX(k, 'Prénom N.\nNom', 0.79, 0.84, 0.28, 5.2, { f: 'sac', b: false, col: '#6b3a0c', lh: 95, wm: 'fit' })]
    ]);
  };

  /* ---- Lot 1 (affiches de la 1re série) : outils communs ---- */
  /* polygone à partir de points ABSOLUS (fractions de la largeur / hauteur) : la boîte englobante est calculée toute seule */
  function qPA(k, pts, o) {
    var x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var w = Math.max(x1 - x0, 0.001), h = Math.max(y1 - y0, 0.001);
    return qP(k, (x0 + x1) / 2, (y0 + y1) / 2, w, h, pts.map(function (p) { return [(p[0] - (x0 + x1) / 2) / w, (p[1] - (y0 + y1) / 2) / h]; }), o);
  }
  /* trait courbe (Bézier) d'épaisseur variable + pointe de flèche optionnelle */
  function qCurve(k, p0, p1, p2, w0, w1, o, head) {
    var L = [], R = [], i, t, x, y, dx, dy, n, w, N = 18, out = [];
    for (i = 0; i <= N; i++) {
      t = i / N; x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]; y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
      dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]); dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]); n = Math.sqrt(dx * dx + dy * dy) || 1;
      w = (w0 + (w1 - w0) * t) / 2; L.push([x - dy / n * w, y + dx / n * w]); R.push([x + dy / n * w, y - dx / n * w]);
    }
    out.push(qPA(k, L.concat(R.reverse()), o));
    if (head) {
      dx = p2[0] - p1[0]; dy = p2[1] - p1[1]; n = Math.sqrt(dx * dx + dy * dy) || 1; dx /= n; dy /= n;
      out.push(qPA(k, [[p2[0] + dx * head * 1.1, p2[1] + dy * head * 1.1], [p2[0] - dy * head * 0.62, p2[1] + dx * head * 0.62], [p2[0] + dy * head * 0.62, p2[1] - dx * head * 0.62]], o));
    }
    return out;
  }
  /* arc d'ellipse (trait) : angles en degrés, y vers le bas */
  function qArc(k, cx, cy, rx, ry, a0, a1, w, o) {
    var P = [], Q = [], i, a, N = 40;
    for (i = 0; i <= N; i++) { a = (a0 + (a1 - a0) * i / N) * Math.PI / 180; P.push([cx + (rx + w / 2) * Math.cos(a), cy + (ry + w / 2) * Math.sin(a)]); Q.push([cx + (rx - w / 2) * Math.cos(a), cy + (ry - w / 2) * Math.sin(a)]); }
    return qPA(k, P.concat(Q.reverse()), o);
  }
  /* petite barre d'outils Photoshop : cases d'icônes empilées */
  function qTool(k, x, y, d, ic, c) { return k.I({ ic: ic, x: x, y: y, w: d, col: c }); }

  /* ================================================================ 1re série (16 affiches) : reproduction fidèle */

  /* r01 — Agence de communication visuelle */
  NT.ref_agence = function () {
    var k = K('ig_sq'), pal = ['#e8a020', '#7a1f6a', '#d9552a', '#3b2a8a', '#c0397a', '#e8801a', '#6a2a8a', '#d03a4a', '#9a2a6a', '#2a3a8a'], tiles = [], ti, tj;
    for (ti = 0; ti < 4; ti++) for (tj = 0; tj < 5; tj++) tiles.push([0.64 + ti * 0.13 + (tj % 2) * 0.03, 0.06 + tj * 0.17, 0.12, 0.155, pal[(ti * 3 + tj * 2) % pal.length], 26 + ((ti + tj) % 3) * 6]);
    return tpl('ig_sq', { k: 'lin', c1: '#4a1d63', c2: '#8f3a4e', a: 100 }, [
      [qO(k, 0.24, 0.1, 0.22, { col: '#2f8c9a', col2: '#2f8c9a00', gt: 'r', op: 85 }), qO(k, 0.42, 0.55, 0.95, { col: '#f08a1a', col2: '#f08a1a00', gt: 'r', op: 95 }), qO(k, 0.05, 0.4, 0.3, { col: '#8a2a8a', col2: '#8a2a8a00', gt: 'r', op: 70 })],
      tiles.map(function (t) { return qR(k, t[0], t[1], t[2], t[3], { rad: 6, col: t[4], op: t[5] }); }),
      [cPh(k, 0.255, 0.54, 0.52, 1.82, { fd: 22, fdd: 'r' })],
      [qArc(k, 0.7, 0.33, 0.35, 0.4, 97, 234, 0.0045, { col: '#ffffff' }), qArc(k, 0.7, 0.33, 0.35, 0.4, -56, -30, 0.0045, { col: '#ffffff' }),
       qCurve(k, [0.995, 0.375], [0.965, 0.375], [0.958, 0.395], 0.005, 0.005, { col: '#ffffff' }), qCurve(k, [0.958, 0.395], [0.965, 0.415], [0.99, 0.41], 0.005, 0.005, { col: '#ffffff' }),
       qCurve(k, [0.935, 0.5], [0.9, 0.58], [0.87, 0.65], 0.007, 0.007, { col: '#ffffff' }), qCurve(k, [0.87, 0.65], [0.93, 0.69], [0.99, 0.7], 0.007, 0.007, { col: '#ffffff' })],
      [qL(k, 'nous sommes une agence\nde communication visuelle\nnous vous accompagnons\ndans vos projet viseulle', 0.519, 0.264, 0.4, 2.55, { f: 'int', b: false, col: '#ffffff', lh: 120, wm: 'fit' }),
       qL(k, 'la', 0.527, 0.41, 0.04, 4, { f: 'nun', b: true, col: '#ffffff', wm: 'one' }), qL(k, 'logique', 0.584, 0.41, 0.17, 4, { f: 'nun', b: true, col: '#ffe000', wm: 'one' }), qL(k, 'vous', 0.767, 0.41, 0.1, 4, { f: 'nun', b: true, col: '#ffffff', wm: 'one' }),
       qL(k, 'menera de A a B', 0.527, 0.46, 0.38, 4, { f: 'nun', b: true, col: '#ffffff', wm: 'fit' }),
       qL(k, 'mais', 0.527, 0.506, 0.06, 2.4, { f: 'int', b: false, col: '#ffffff', wm: 'one' }), qL(k, 'limagination', 0.596, 0.506, 0.14, 2.4, { f: 'int', b: false, col: '#ffe000', wm: 'one' }), qL(k, 'vous', 0.752, 0.506, 0.07, 2.4, { f: 'int', b: false, col: '#ffffff', wm: 'one' }),
       qL(k, 'menera partout', 0.527, 0.54, 0.22, 2.4, { f: 'int', b: false, col: '#ffffff', wm: 'fit' }), qR(k, 0.623, 0.572, 0.193, 0.004, { col: '#ffffff' })],
      [qR(k, 0.49, 0.905, 0.76, 0.15, { rad: 22, col: '#5b2c58', col2: '#7a3d3a', ga: 0, op: 92 }), qO(k, 0.34, 0.905, 0.4, { col: '#1f6d88', col2: '#1f6d8800', gt: 'r', op: 85 }),
       qR(k, 0.49, 0.905, 0.76, 0.15, { rad: 22, col: '#ffffff00', bw: 1, bc: '#ffffff33' }),
       qO(k, 0.16, 0.912, 0.037, { col: '#ffffff' }), k.I({ ic: 'call', x: 0.16, y: 0.912, w: 0.022, col: '#4a1d63' }), qL(k, '+243 000 000 000', 0.195, 0.912, 0.18, 2.4, { f: 'int', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.382, 0.912, 0.0025, 0.07, { col: '#ffffff' }),
       qSoc(k, 0.42, 0.885, 0.022, 'f', '#14263f'), qSoc(k, 0.445, 0.885, 0.022, 'P', '#14263f'), qSoc(k, 0.47, 0.885, 0.022, 'in', '#14263f'), qSoc(k, 0.494, 0.885, 0.022, 'ig', '#14263f'),
       qX(k, 'coeurnoh', 0.455, 0.931, 0.14, 2.7, { f: 'nun', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.545, 0.912, 0.003, 0.11, { col: '#ffffff' }),
       qL(k, 'WED DESIGN\nDESIGN GRAPHIQUE\nPROFIL D’ENTREPRISE\nPORTEFOLIO', 0.553, 0.912, 0.17, 1.4, { f: 'int', b: false, col: '#ffffff', lh: 128, wm: 'fit' }),
       qL(k, 'MOTION DESIGN\nCONCEPTION LOGO\nSPOT PUB\nECT...', 0.729, 0.912, 0.15, 1.4, { f: 'int', b: false, col: '#ffffff', lh: 128, wm: 'fit' })]
    ]);
  };

  /* r02 — Joyeux anniversaire (fond bleu, drapeau, nom en grandes lettres) */
  NT.ref_bday_blue = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'lin', c1: '#1c5cb8', c2: '#0b3a8f', a: 90 }, [
      [qO(k, 0.52, 0.36, 0.95, { col: '#2f7be0', col2: '#2f7be000', gt: 'r', op: 85 }), qO(k, 0.18, 0.12, 0.42, { col: '#5b9cf0', col2: '#5b9cf000', gt: 'r', op: 45 })],
      [cPh(k, 0.2, 0.15, 0.36, 1.1, { fd: 80, fdd: 'b', op: 30 })],
      [qPA(k, [[0.6, 0.16], [0.82, 0.2], [1.0, 0.3], [1.0, 0.58], [0.84, 0.5], [0.66, 0.34]], { col: '#2f6fd0', op: 55 }), qPA(k, [[0.8, 0.42], [1.0, 0.36], [1.0, 0.5], [0.84, 0.5]], { col: '#c0223a', op: 38 }),
       qPA(k, [[0.58, 0.17], [0.62, 0.15], [0.98, 0.4], [0.96, 0.43]], { col: '#ffd21a', op: 30 })],
      [cPh(k, 0.54, 0.42, 0.55, 1.34, { fd: 24, fdd: 'b' })],
      [qX(k, 'JOYEUX', 0.505, 0.7, 0.34, 10.5, { f: 'ant', b: false, col: '#ffffff', sh: true, wm: 'fit' }),
       qX(k, 'Anniversaire', 0.475, 0.77, 0.6, 9.5, { f: 'yel', b: false, col: '#f5e08a', rot: -7, wm: 'fit' }),
       qX(k, '18 JUILLET', 0.47, 0.825, 0.24, 3.3, { f: 'mon', b: false, col: '#ffffff', ls: 18, wm: 'fit' }),
       qX(k, 'NOM PRÉNOM', 0.51, 0.895, 0.45, 7, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' }),
       qX(k, 'Bonheur , paix, prospérité t’accompagnera\npour toujours, coeurnoh te souhaite le meilleur.', 0.5, 0.95, 0.52, 1.75, { f: 'pop', b: false, col: '#ffffff', lh: 130, wm: 'fit' }),
       qX(k, 'coeurnoh graphic  +243 000 000 000', 0.977, 0.8, 0.36, 1.1, { f: 'mon', b: false, col: '#ffffff', ls: 30, rot: 90, wm: 'fit' })]
    ]);
  };

  /* r03 — Cours de design graphique à petit prix */
  NT.ref_design_prix = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'lin', c1: '#fdfaf0', c2: '#fbf4dc', a: 180 }, [
      [qO(k, 0.98, 0.66, 0.5, { col: '#ffe94a', col2: '#ffe94a00', gt: 'r', op: 75 }), qO(k, 0.12, 0.95, 0.5, { col: '#f26b1d', col2: '#f26b1d00', gt: 'r', op: 90 }),
       qPA(k, [[0.74, 0.95], [1.0, 0.8], [1.0, 1.0], [0.7, 1.0]], { col: '#2fa13b', op: 85 }), qPA(k, [[0.82, 0.9], [1.0, 0.76], [1.0, 0.85], [0.86, 0.96]], { col: '#ffd21a', op: 80 }),
       qPA(k, [[0.66, 0.97], [0.9, 0.9], [0.95, 1.0], [0.7, 1.0]], { col: '#e8501a', op: 80 })],
      [cPh(k, 0.11, 0.17, 0.26, 1.08, { rot: 14, fd: 0 }), cPh(k, 0.17, 0.46, 0.32, 0.72, { rot: 10, fd: 0 }), cPh(k, 0.24, 0.71, 0.56, 1.05, { rot: -9, fd: 0 })],
      [qL(k, 'Tu veux apprendre le', 0.36, 0.147, 0.37, 3.3, { f: 'pop', b: true, col: '#1a1a1a', wm: 'fit' }),
       qL(k, 'Design', 0.352, 0.226, 0.39, 10.7, { f: 'pop', b: true, col: '#ff3d14', col2: '#ffb800', ga: 0, wm: 'fit' }),
       qL(k, 'Graphique', 0.362, 0.337, 0.565, 10.1, { f: 'pop', b: true, col: '#ff3d14', col2: '#ffb800', ga: 0, wm: 'fit' }),
       qL(k, 'à petit prix ?', 0.584, 0.405, 0.24, 3.6, { f: 'pop', b: true, col: '#1a1a1a', wm: 'fit' })],
      [qCurve(k, [0.45, 0.4], [0.5, 0.5], [0.655, 0.482], 0.004, 0.015, { col: '#1a1a1a' }, 0.035)],
      [qR(k, 0.665, 0.59, 0.4, 0.17, { rad: 12, col: '#202020' }),
       qL(k, '- Identité visuelle & logos\n- Flyers, affiches & visuels\n- Réseaux sociaux\n- Mise en page & composition\n- Projets pratiques & accompagnement', 0.49, 0.593, 0.37, 2.45, { f: 'pop', b: false, col: '#ffffff', lh: 122, wm: 'fit' })],
      [qR(k, 0.66, 0.732, 0.45, 0.085, { rad: 14, col: '#fbe6b8' }), qR(k, 0.655, 0.732, 0.002, 0.07, { col: '#202020' }),
       qX(k, 'PRIX OFFICIEL', 0.53, 0.707, 0.15, 1.5, { f: 'pop', b: true, col: '#202020', wm: 'fit' }), qX(k, '75$', 0.54, 0.742, 0.13, 5.6, { f: 'pop', b: true, col: '#202020', wm: 'fit' }), qR(k, 0.54, 0.745, 0.13, 0.006, { col: '#e8140c', rot: -8 }),
       qX(k, 'PRIX PROMO', 0.77, 0.707, 0.13, 1.5, { f: 'pop', b: true, col: '#202020', wm: 'fit' }), qX(k, '45$', 0.775, 0.742, 0.13, 5.8, { f: 'pop', b: true, col: '#e8140c', wm: 'fit' })],
      [qR(k, 0.66, 0.836, 0.41, 0.108, { rad: 28, col: '#ec1c1c', col2: '#c40d0d', ga: 180 }),
       qX(k, 'Inscris-toi maintenant', 0.695, 0.806, 0.32, 2.5, { f: 'pop', b: false, col: '#ffffff', wm: 'fit' }),
       qO(k, 0.505, 0.843, 0.048, { col: '#ffffff00', bw: 2, bc: '#ffffff' }), k.I({ ic: 'call', x: 0.505, y: 0.843, w: 0.03, col: '#ffffff' }),
       qL(k, '+243 000 000 000', 0.545, 0.846, 0.31, 3.8, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* r04 — Spéciale formation en graphisme (jaune / noir, interface Photoshop) */
  NT.ref_formation = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'lin', c1: '#15110a', c2: '#ffd21f', a: 180, p: 'grid', pc: '#ffffff', po: 5 }, [
      [qR(k, 0.5, 0.36, 1.0, 0.72, { col: '#15110a', col2: '#15110a00', ga: 180 }), qO(k, 0.5, 0.92, 1.4, { col: '#ffe14a', col2: '#ffe14a00', gt: 'r', op: 85 })],
      [qR(k, 0.5, 0.02, 1.0, 0.04, { col: '#8c8672', op: 85 }), qL(k, 'Fichier   Édition   Image   Calque   Texte   Sélection   Filtre   3D   Affichage   Fenêtre   Aide', 0.04, 0.02, 0.6, 0.85, { f: 'int', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.03, 0.375, 0.065, 0.6, { col: '#a89a70', col2: '#a89a7000', ga: 180, op: 85, rad: 4 }),
       qTool(k, 0.03, 0.115, 0.032, 'arrow', '#ffffff'), qTool(k, 0.03, 0.155, 0.032, 'scissors', '#ffffff'), qTool(k, 0.03, 0.197, 0.032, 'pencil', '#ffffff'), qTool(k, 0.03, 0.238, 0.032, 'palette', '#ffffff'), qTool(k, 0.03, 0.28, 0.032, 'camera', '#ffffff'),
       qX(k, 'T', 0.03, 0.41, 0.03, 3.4, { f: 'int', b: true, col: '#ffffff' }), qTool(k, 0.03, 0.45, 0.026, 'dollar', '#ffffff'), qTool(k, 0.03, 0.495, 0.026, 'cart', '#ffffff'),
       qR(k, 0.935, 0.2, 0.15, 0.25, { col: '#8c8672', op: 75, rot: 4, rad: 2 }), qR(k, 0.93, 0.115, 0.1, 0.02, { col: '#ffffff', op: 30, rot: 4 }), qR(k, 0.935, 0.17, 0.12, 0.012, { col: '#ff4a4a', op: 70, rot: 4 }), qR(k, 0.935, 0.19, 0.12, 0.012, { col: '#4adf5a', op: 70, rot: 4 }), qR(k, 0.935, 0.21, 0.12, 0.012, { col: '#4a7aff', op: 70, rot: 4 })],
      [qR(k, 0.07, 0.285, 0.12, k.sq(0.12) * 0.74, { rad: 14, col: '#1b4f9c', col2: '#0a2a66', ga: 135, rot: 18 }), qX(k, 'Ps', 0.07, 0.292, 0.08, 6.5, { f: 'pop', b: true, col: '#31a8ff', rot: 18, wm: 'fit' }),
       qR(k, 0.93, 0.565, 0.1, k.sq(0.1) * 0.74, { rad: 14, col: '#4a1410', col2: '#26080a', ga: 135, rot: -14 }), qX(k, 'Ai', 0.93, 0.57, 0.06, 5.6, { f: 'pop', b: true, col: '#ff9a00', rot: -14, wm: 'fit' })],
      [qX(k, 'Spéciale', 0.5, 0.112, 0.42, 9, { f: 'mrd', b: false, col: '#ffffff', rot: -3, wm: 'fit' }),
       qX(k, 'FORMATION', 0.5, 0.213, 0.62, 14.6, { f: 'ant', b: false, sty: 118, col: '#ffe21f', col2: '#f3b500', ga: 180, wm: 'fit' }),
       qX(k, 'GRAPHISME', 0.508, 0.322, 0.6, 14, { f: 'ant', b: false, sty: 116, col: '#ffe21f', col2: '#f3b500', ga: 180, wm: 'fit' }), qX(k, 'EN', 0.205, 0.31, 0.04, 2.2, { f: 'ant', b: false, col: '#ffffff' })],
      [qR(k, 0.5, 0.439, 0.62, 0.072, { rad: 32, col: '#ffd21f', col2: '#f3b500', ga: 180, sh: true }), qO(k, 0.235, 0.439, 0.036, { col: '#15110a' }), k.I({ ic: 'bolt', x: 0.235, y: 0.439, w: 0.018, col: '#ffd21f' }),
       qL(k, 'DISPONIBLE À\nTOUS MOMENT', 0.272, 0.439, 0.23, 3.3, { f: 'mon', b: true, col: '#15110a', lh: 100, wm: 'fit' }), qR(k, 0.52, 0.439, 0.003, 0.05, { col: '#15110a' }),
       qO(k, 0.55, 0.439, 0.036, { col: '#ffd21f00', bw: 1 }), k.I({ ic: 'pin', x: 0.55, y: 0.439, w: 0.026, col: '#15110a' }), qL(k, 'COEURNOH\nCONCEPT', 0.58, 0.439, 0.2, 3.3, { f: 'mon', b: true, col: '#15110a', lh: 100, wm: 'fit' })],
      [qR(k, 0.5, 0.52, 0.62, 0.071, { rad: 14, col: '#0a0804', op: 60 }), k.I({ ic: 'spark', x: 0.235, y: 0.52, w: 0.04, col: '#ffffff' }),
       qL(k, 'INSCRIPTION :\nFORMATION   :', 0.28, 0.52, 0.28, 3.7, { f: 'mon', b: false, col: '#ffffff', lh: 104, wm: 'fit' }), qL(k, '0$\n45$', 0.583, 0.52, 0.12, 3.7, { f: 'mon', b: true, col: '#ffffff', lh: 104, wm: 'fit' })],
      [qL(k, 'INFOLINE :', 0.22, 0.575, 0.1, 1.5, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), qO(k, 0.327, 0.575, 0.03, { col: '#ffd21f' }), k.I({ ic: 'call', x: 0.327, y: 0.575, w: 0.017, col: '#15110a' }), qO(k, 0.362, 0.575, 0.03, { col: '#ffd21f' }), k.I({ ic: 'chat', x: 0.362, y: 0.575, w: 0.017, col: '#15110a' }),
       qL(k, '+243 000 000 000 / +243 000 000 000', 0.385, 0.575, 0.39, 2.1, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qR(k, 0.5, 0.735, 0.8, 0.225, { rad: 3, col: '#262626', bw: 2, bc: '#4a4a4a' }), cPh(k, 0.23, 0.735, 0.21, 1.25, { fd: 0 }), cPh(k, 0.44, 0.735, 0.2, 1.25, { fd: 0 }), cPh(k, 0.64, 0.735, 0.24, 1.25, { fd: 0 }),
       qR(k, 0.5, 0.93, 1.0, 0.1, { col: '#8a5a1a', col2: '#5a3a10', ga: 180 })],
      [cPh(k, 0.5, 0.84, 0.42, 1.0, { fd: 0 })],
      [qR(k, 0.5, 0.977, 0.36, 0.046, { rad: 30, col: '#1a1a1a', op: 80 }), k.I({ ic: 'globe', x: 0.4, y: 0.977, w: 0.026, col: '#ffffff' }), qL(k, 'coeurnohuniverse.com', 0.43, 0.977, 0.21, 1.9, { f: 'int', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* texte aligné à droite (bord droit = x1) */
  function qRt(k, s, x1, y, w, sz, o) { return k.T(s, Object.assign({ al: 'r', x: x1 - w / 2, y: y, w: w, sz: sz }, o || {})); }

  /* r05 — Méga célébration (concert) */
  NT.ref_concert = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'lin', c1: '#8a6420', c2: '#0b0705', a: 180, p: 'diag', pc: '#000000', po: 12 }, [
      [qO(k, 0.5, 0.3, 1.1, { col: '#e0b050', col2: '#e0b05000', gt: 'r', op: 60 }), qR(k, 0.5, 0.78, 1.0, 0.44, { col: '#0b0705', col2: '#0b070500', ga: 0, op: 0 }), qR(k, 0.5, 0.86, 1.0, 0.28, { col: '#0b0705' })],
      [qR(k, 0.05, 0.4, 0.12, 0.8, { col: '#c61a1a', col2: '#3a0606', ga: 0, op: 92 }), qR(k, 0.015, 0.4, 0.04, 0.8, { col: '#e83a2a', op: 55 }), qR(k, 0.95, 0.38, 0.12, 0.76, { col: '#3a0606', col2: '#c61a1a', ga: 0, op: 92 }), qR(k, 0.985, 0.38, 0.04, 0.76, { col: '#e83a2a', op: 55 })],
      [cPh(k, 0.2, 0.14, 0.42, 1.05, { fd: 70, fdd: 'b', op: 32 }), cPh(k, 0.86, 0.12, 0.3, 1.15, { fd: 70, fdd: 'b', op: 28 })],
      [cPh(k, 0.42, 0.45, 0.52, 1.28, { fd: 30, fdd: 'b' }), cPh(k, 0.755, 0.42, 0.42, 1.48, { fd: 30, fdd: 'b' })],
      [qL(k, 'coeurnoh graphic\n+243 000 000 000', 0.08, 0.325, 0.2, 1.5, { f: 'pop', b: false, col: '#ffffff', lh: 125, wm: 'fit' }),
       qL(k, 'CONCERT\nHISTORIQUE', 0.075, 0.405, 0.26, 3.2, { f: 'mon', b: true, col: '#c29a48', op: 75, lh: 100, rot: -6, wm: 'fit' })],
      [qX(k, 'MÉGA', 0.412, 0.082, 0.24, 5.6, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'CELEBRA', 0.385, 0.12, 0.2, 5.3, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'ION', 0.655, 0.12, 0.11, 5.3, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qCurve(k, [0.535, 0.07], [0.555, 0.11], [0.578, 0.138], 0.006, 0.006, { col: '#ffffff' }), qCurve(k, [0.578, 0.138], [0.6, 0.1], [0.625, 0.062], 0.006, 0.006, { col: '#ffffff' }), qO(k, 0.585, 0.04, 0.03, { col: '#ffffff00', bw: 1.5, bc: '#ffffff' }),
       qCurve(k, [0.53, 0.02], [0.585, 0.075], [0.64, 0.02], 0.004, 0.004, { col: '#ffffff' })],
      [qL(k, 'FRÈRE', 0.685, 0.531, 0.06, 1.2, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qL(k, 'NOM PRÉNOM', 0.58, 0.557, 0.3, 2.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.728, 0.592, 0.135, 0.026, { col: '#c4161c' }), qX(k, '1ST PART', 0.728, 0.592, 0.11, 2.1, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qX(k, 'YESU', 0.485, 0.7, 0.52, 18.3, { f: 'mon', b: true, i: true, sty: 72, col: '#fff0a0', col2: '#e6a812', ga: 180, sh: true, wm: 'fit' }),
       qX(k, 'KITA OSALA', 0.49, 0.775, 0.51, 7.7, { f: 'mon', b: true, i: true, sty: 93, col: '#fff0a0', col2: '#e6a812', ga: 180, sh: true, wm: 'fit' })],
      [qR(k, 0.483, 0.852, 0.515, 0.075, { col: '#b3161c', col2: '#8a0e14', ga: 180, bw: 1, bc: '#ffffff' }),
       qX(k, '23', 0.318, 0.852, 0.155, 11, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' }), qL(k, 'AOÛT\n2026', 0.405, 0.852, 0.12, 4, { f: 'mon', b: true, i: true, col: '#ffffff', lh: 90, wm: 'fit' }),
       qR(k, 0.535, 0.852, 0.0025, 0.05, { col: '#ffffff' }), qX(k, '14H00', 0.648, 0.852, 0.165, 5.2, { f: 'mon', b: true, i: true, col: '#ffffff', wm: 'fit' })],
      [k.I({ ic: 'pin', x: 0.304, y: 0.905, w: 0.03, col: '#ffffff' }), qR(k, 0.305, 0.945, 0.3, 0.033, { col: '#ffffff00', bw: 1, bc: '#ffffff' }), qX(k, 'NOM DE LA SALLE', 0.305, 0.945, 0.26, 2.7, { f: 'mon', b: true, col: '#ffffff', ls: 8, wm: 'fit' }),
       qX(k, 'Adresse, quartier,\nrepère connu', 0.305, 0.983, 0.28, 1.45, { f: 'pop', b: false, col: '#ffffff', lh: 115, wm: 'fit' }),
       qR(k, 0.68, 0.92, 0.155, 0.028, { col: '#ffffff' }), qX(k, 'Entrée libre', 0.68, 0.92, 0.13, 2.4, { f: 'pop', b: false, i: true, col: '#14110a', wm: 'fit' }),
       qR(k, 0.678, 0.965, 0.395, 0.05, { col: '#ffffff' }), qX(k, 'VOTRE LOGO', 0.55, 0.965, 0.1, 1.3, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }), qX(k, 'VOTRE LOGO', 0.68, 0.965, 0.1, 1.3, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }), qX(k, 'VOTRE LOGO', 0.81, 0.965, 0.1, 1.3, { f: 'mon', b: true, col: '#14110a', wm: 'fit' })]
    ]);
  };

  /* r06 — Joyeux anniversaire (fond bleu ciel, « Joyeux » rouge géant, 3 étiquettes) */
  NT.ref_bday_ribbons = function () {
    var k = K('ig_post'), dots = [], i, j;
    for (i = 0; i < 5; i++) for (j = 0; j < 4; j++) dots.push(qO(k, 0.69 + i * 0.065 + (j % 2) * 0.03, 0.82 + j * 0.05, 0.024 * (1 - (i + j) * 0.07), { col: '#8fc3e8', op: 55 }));
    return tpl('ig_post', { k: 'lin', c1: '#1e9ef2', c2: '#ffffff', a: 180, p: 'diag', pc: '#ffffff', po: 14 }, [
      [qO(k, 0.88, 0.07, 0.5, { col: '#8dd0f8', op: 60 }), qO(k, 0.76, 0.27, 0.36, { col: '#7fc8f6', op: 45 }), qR(k, 0.5, 0.72, 1.0, 0.3, { col: '#ffffff00', col2: '#ffffff', ga: 180 }), qR(k, 0.5, 0.88, 1.0, 0.26, { col: '#ffffff' }),
       qPA(k, [[0.0, 0.57], [0.07, 0.57], [0.3, 1.0], [0.0, 1.0]], { col: '#c9ccd6', op: 70 }), qPA(k, [[0.1, 0.57], [0.14, 0.57], [0.3, 0.86], [0.3, 1.0]], { col: '#ffffff', op: 80 })],
      dots,
      [cPh(k, 0.2, 0.26, 0.4, 1.12, { fd: 55, fdd: 'b', op: 42 })],
      [cPh(k, 0.5, 0.4, 0.66, 1.34, { fd: 42, fdd: 'b' })],
      [qX(k, 'HARMO CŒUR', 0.5, 0.027, 0.4, 2.8, { f: 'mon', b: true, col: '#ffffff', ls: 50, wm: 'fit' }),
       qRt(k, 'En ce jour\naussi merveilleux\nque   celui-ci,\nune mélodie\nretentit sans\nexprimer les paroles,\nla nature dégage\nune sensation\nqui ne nuit pas la\npeau! , dans leurs\nlangage ils\nportent le\nsage de ta\net de ta\njoie.', 0.923, 0.232, 0.31, 1.95, { f: 'rob', b: true, col: '#0e3a6e', lh: 132, wm: 'fit' })],
      [k.S({ kind: 'ticket', x: 0.13, y: 0.462, w: 0.28, h: 0.065, col: '#7a1fc8', col2: '#12061c', ga: 180, rot: -40, sh: true }), qX(k, 'ELEGANCE', 0.125, 0.46, 0.2, 2.6, { f: 'rob', b: false, col: '#ffffff', rot: -40, wm: 'fit' }),
       k.S({ kind: 'ticket', x: 0.853, y: 0.405, w: 0.27, h: 0.065, col: '#ff2a1a', col2: '#ffd400', ga: 90, rot: 50, sh: true }), qX(k, 'ELEVATION', 0.853, 0.405, 0.2, 2.6, { f: 'rob', b: false, col: '#ffffff', rot: 50, wm: 'fit' }),
       k.S({ kind: 'ticket', x: 0.478, y: 0.9, w: 0.26, h: 0.065, col: '#0f8a2e', col2: '#0a4a18', ga: 180, rot: 8, sh: true }), qX(k, 'EXCELLENCE', 0.478, 0.9, 0.2, 2.6, { f: 'rob', b: false, col: '#ffffff', rot: 8, wm: 'fit' })],
      [qX(k, 'Joyeux', 0.505, 0.67, 0.5, 20.2, { f: 'ant', b: false, sty: 205, col: '#f01820', col2: '#9a0614', ga: 180, ol: 0.5, oc: '#ffffff', sh: true, wm: 'fit' }),
       qX(k, 'Anniversaire', 0.625, 0.843, 0.22, 3.3, { f: 'rob', b: false, col: '#6a0f30', wm: 'fit' })],
      [qO(k, 0.835, 0.655, 0.135, { col: '#ffffff', bw: 3, bc: '#5b1a8a' }), qX(k, '03', 0.835, 0.634, 0.09, 6.2, { f: 'ant', b: false, col: '#5b1a8a', wm: 'fit' }), qX(k, 'Dec', 0.835, 0.675, 0.06, 2.8, { f: 'rob', b: true, col: '#5b1a8a', wm: 'fit' }),
       qX(k, '+243 000 000 000', 0.957, 0.64, 0.22, 2.2, { f: 'rob', b: true, col: '#14110a', rot: 90, wm: 'fit' }), cPh(k, 0.948, 0.757, 0.055, 1, { mk: 'circle', fd: 0 })]
    ]);
  };

  /* r07 — Passez une bonne semaine */
  NT.ref_semaine = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'solid', c1: '#15110e', p: 'dots', pc: '#ffffff', po: 4 }, [
      [qPA(k, [[0, 0], [1, 0], [1, 0.47], [0.9, 0.5], [0.7, 0.515], [0.5, 0.505], [0.3, 0.49], [0.1, 0.465], [0, 0.48]], { col: '#ee6c1a', col2: '#2a0e04', gt: 'r' }),
       qO(k, 0.3, 0.32, 0.8, { col: '#f27a20', col2: '#f27a2000', gt: 'r', op: 55 })],
      [cPh(k, 0.3, 0.46, 0.62, 1.24, { fd: 0 })],
      [qO(k, 0.0, 0.98, 0.5, { col: '#f46a14' })],
      [qL(k, 'coeurnoh graphic', 0.795, 0.047, 0.17, 1.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
       qX(k, 'Passez', 0.72, 0.245, 0.42, 14, { f: 'yel', b: false, col: '#ffffff', rot: -5, wm: 'fit' }),
       qL(k, 'Bonne', 0.6, 0.373, 0.26, 8.3, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }), qL(k, 'semaine', 0.585, 0.445, 0.35, 8.3, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.548, 0.405, 0.075, 0.037, { rad: 25, col: '#0a0a0a', rot: -8 }), qX(k, 'une', 0.548, 0.405, 0.05, 2.6, { f: 'yel', b: false, col: '#ffffff', rot: -8, wm: 'fit' })],
      [qX(k, '“', 0.65, 0.6, 0.05, 11, { f: 'pop', b: true, col: '#ffffff' }),
       qL(k, 'La nouvelle semaine signifie qu’un tas de\nnouvelles opportunités s’offrent à vous.\nGardez confiance en vous et prenez\nla bonne.', 0.638, 0.647, 0.31, 1.7, { f: 'pop', b: false, col: '#ffffff', lh: 145, wm: 'fit' })],
      [qR(k, 0.524, 0.837, 0.742, 0.135, { rad: 38, col: '#ffffff', sh: true }), qO(k, 0.2, 0.836, 0.1, { col: '#f46a14' }), k.I({ ic: 'call', x: 0.2, y: 0.836, w: 0.055, col: '#ffffff' }),
       qL(k, 'Contactez dès maintenant', 0.25, 0.807, 0.22, 1.45, { f: 'pop', b: true, col: '#14110a', wm: 'fit' }), qL(k, '+243 000 000 000\n+243 000 000 000', 0.25, 0.853, 0.2, 2.1, { f: 'pop', b: true, col: '#14110a', lh: 120, wm: 'fit' }),
       qR(k, 0.487, 0.836, 0.002, 0.1, { col: '#f46a14' }), qL(k, 'coeurnoh', 0.52, 0.808, 0.24, 5.1, { f: 'pop', b: true, col: '#f46a14', wm: 'fit' }), qL(k, 'Consult', 0.52, 0.849, 0.2, 3.1, { f: 'pop', b: true, col: '#14110a', ls: 22, wm: 'fit' }),
       qL(k, 'Votre communication au top', 0.523, 0.876, 0.27, 1.45, { f: 'pop', b: false, col: '#14110a', wm: 'fit' }),
       k.I({ ic: 'chat', x: 0.8, y: 0.813, w: 0.06, col: '#f46a14' }), k.I({ ic: 'chat', x: 0.848, y: 0.855, w: 0.058, col: '#f46a14' })],
      [qO(k, 0.41, 0.94, 0.035, { col: '#ffffff' }), k.I({ ic: 'globe', x: 0.41, y: 0.94, w: 0.02, col: '#f46a14' }), qL(k, 'coeurnoh graphic', 0.442, 0.94, 0.2, 1.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* r09 — Alex Business Car */
  NT.ref_car = function () {
    var k = K('ig_sq'), T = '#0b4a50', items = [['Vente des véhicules', 0.215, 0.07], ['Achats des Véhicules', 0.302, 0.07], ['Export et importation', 0.389, 0.07], ['Déclaration rapide\nde marchandises', 0.475, 0.075]];
    return tpl('ig_sq', { k: 'lin', c1: '#eef3f6', c2: '#cdd8de', a: 180, p: 'diag', pc: '#ffffff', po: 12 }, [
      [qPA(k, [[0.0, 0.62], [0.22, 0.58], [0.3, 0.7], [0.0, 0.8]], { col: '#ffffff', op: 40 }), qPA(k, [[0.4, 0.44], [0.62, 0.4], [0.7, 0.62], [0.48, 0.7]], { col: '#ffffff', op: 35 })],
      [cPh(k, 0.285, 0.625, 0.53, 0.68, { fd: 0 }), cPh(k, 0.675, 0.7, 0.57, 0.6, { fd: 0 })],
      [qR(k, 0.5, 0.93, 1.0, 0.14, { col: T })],
      [cPh(k, 0.113, 0.11, 0.14, 1, { mk: 'circle', fd: 0, bw: 4, bc: '#ffffff' }), qR(k, 0.3, 0.066, 0.23, 0.004, { col: T }), qR(k, 0.3, 0.121, 0.23, 0.004, { col: T }), qX(k, 'VOTRE ENTREPRISE', 0.3, 0.093, 0.215, 3.1, { f: 'ant', b: false, col: T, wm: 'fit' })],
      [qL(k, 'Et si la', 0.07, 0.255, 0.16, 4.1, { f: 'pop', b: true, col: T, wm: 'fit' }), qL(k, 'route', 0.065, 0.332, 0.22, 7.7, { f: 'pop', b: true, col: T, wm: 'fit' }), qL(k, 'vous', 0.288, 0.318, 0.1, 3.7, { f: 'pop', b: true, col: T, wm: 'fit' }),
       qL(k, 'souriait', 0.066, 0.386, 0.32, 7.7, { f: 'pop', b: true, col: T, wm: 'fit' }), qL(k, 'enfin', 0.07, 0.445, 0.15, 5, { f: 'pop', b: true, col: T, wm: 'fit' }), qX(k, '?', 0.405, 0.325, 0.2, 29, { f: 'pop', b: true, col: T, wm: 'one' })],
      [qR(k, 0.738, 0.43, 0.475, 0.6, { rad: 6, col: '#ffffff00', bw: 2, bc: T })],
      items.map(function (it) {
        var g = k.g();
        return [qR(k, 0.74, it[1], 0.39, it[2], { col: T, gid: g }), qO(k, 0.583, it[1], 0.03, { col: '#ffffff', gid: g }), k.I({ ic: 'check', x: 0.583, y: it[1], w: 0.018, col: T, gid: g }),
          qL(k, it[0], 0.62, it[1], 0.31, 2.6, { f: 'pop', b: false, col: '#ffffff', lh: 100, wm: 'fit', gid: g })];
      }),
      [qR(k, 0.441, 0.887, 0.215, 0.034, { rad: 30, col: '#ffffff' }), qX(k, 'Contactez-nous', 0.441, 0.887, 0.18, 2.2, { f: 'pop', b: true, col: T, wm: 'fit' }),
       qO(k, 0.098, 0.946, 0.05, { col: '#ffffff' }), k.I({ ic: 'call', x: 0.098, y: 0.946, w: 0.03, col: T }), qL(k, '+243 000 000 000\n+243 000 000 000\n+243 000 000 000', 0.13, 0.957, 0.19, 2.2, { f: 'pop', b: true, col: '#ffffff', lh: 112, wm: 'fit' }),
       qO(k, 0.385, 0.957, 0.03, { col: '#ffffff' }), k.I({ ic: 'call', x: 0.385, y: 0.957, w: 0.018, col: T }), qL(k, '+243 000 000 000', 0.41, 0.957, 0.19, 2.2, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }),
       qO(k, 0.645, 0.945, 0.045, { col: '#ffffff' }), k.I({ ic: 'pin', x: 0.645, y: 0.945, w: 0.027, col: T }), qL(k, 'Votre adresse, quartier,\nrepère connu', 0.675, 0.945, 0.3, 2.2, { f: 'pop', b: false, col: '#ffffff', lh: 118, wm: 'fit' })]
    ]);
  };

  /* r10 — Pourquoi tu ne l’affiche pas ? */
  NT.ref_pourquoi = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'lin', c1: '#e61e1e', c2: '#7a0a0c', a: 180 }, [
      [qO(k, 0.02, 0.26, 0.34, { col: '#ffb445', col2: '#ffb44500', gt: 'r', op: 85 }), qO(k, 0.5, 0.3, 1.1, { col: '#ff3030', col2: '#ff303000', gt: 'r', op: 55 })],
      [cPh(k, 0.5, 0.43, 0.72, 1.11, { fd: 35, fdd: 'b' })],
      [qR(k, 0.1, 0.34, 0.22, 0.21, { rad: 42, col: '#ff4040', col2: '#b00d14', ga: 135, rot: -12, sh: true }), k.S({ kind: 'heart', x: 0.1, y: 0.345, w: 0.1, h: 0.09, col: '#ffffff', col2: '#d8dde4', ga: 180, rot: -12, sh: true }),
       qR(k, 0.86, 0.12, 0.3, 0.28, { rad: 42, col: '#ff4040', col2: '#b00d14', ga: 135, rot: 8, sh: true }), k.S({ kind: 'heart', x: 0.835, y: 0.12, w: 0.11, h: 0.1, col: '#ffffff', col2: '#d8dde4', ga: 180, rot: 8, sh: true })],
      [qR(k, 0.5, 0.65, 1.0, 0.4, { col: '#7a0a0c00', col2: '#7a0a0c', ga: 180, op: 85 })],
      [qX(k, 'Pourquoi tu ne', 0.5, 0.59, 0.68, 9.1, { f: 'pop', b: true, i: true, col: '#ffffff', sh: true, wm: 'fit' }), qX(k, 'l’affiche pas ?', 0.5225, 0.672, 0.64, 9.1, { f: 'pop', b: true, i: true, col: '#ffffff', sh: true, wm: 'fit' }),
       qX(k, 'pourtant elle fait\nbeaucoup pour toi', 0.52, 0.757, 0.37, 4.4, { f: 'pop', b: true, i: true, col: '#ffffff', lh: 98, wm: 'fit' }),
       qX(k, 'Ton regard me rappelle que l’univers entier se résume parfois à une seule âme.\nDans le silence de nos cœurs, l’amour écrit les plus belles vérités.', 0.5, 0.822, 0.8, 1.5, { f: 'pop', b: false, i: true, col: '#ffffff', lh: 125, wm: 'fit' })],
      [qR(k, 0.14, 0.985, 0.288, 0.26, { rad: 14, col: '#ffffff' }), qR(k, 0.65, 0.985, 0.71, 0.26, { rad: 8, col: '#ffffff' }),
       qL(k, 'Pour vos conceptions\nde visuels de bonne qualité\net à prix raisonnable,\nveuillez contacter Cœurnoh.', 0.03, 0.917, 0.24, 1.55, { f: 'pop', b: true, i: true, col: '#14110a', lh: 118, wm: 'fit' }),
       qO(k, 0.375, 0.915, 0.058, { col: '#111111' }), k.I({ ic: 'music', x: 0.375, y: 0.915, w: 0.032, col: '#ffffff' }), qO(k, 0.43, 0.915, 0.058, { col: '#111111' }), qX(k, 'f', 0.43, 0.915, 0.05, 4.4, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }),
       qL(k, 'Réseaux sociaux', 0.482, 0.903, 0.22, 2.2, { f: 'pop', b: true, col: '#14110a', wm: 'fit' }), qL(k, 'Cœurnoh', 0.482, 0.93, 0.2, 2.4, { f: 'pop', b: false, col: '#14110a', wm: 'fit' }),
       qO(k, 0.76, 0.915, 0.048, { col: '#ffffff', bw: 2, bc: '#d0121a' }), k.I({ ic: 'call', x: 0.76, y: 0.915, w: 0.026, col: '#d0121a' }), qL(k, '+243 000 000 000\n+243 000 000 000\n+243 000 000 000', 0.782, 0.91, 0.19, 1.9, { f: 'pop', b: true, col: '#14110a', lh: 122, wm: 'fit' })]
    ]);
  };

  /* r11 — Mettez en avant votre business */
  NT.ref_business = function () {
    var k = K('ig_sq'), W = '#ffffff', Y = '#ffd91a';
    return tpl('ig_sq', { k: 'lin', c1: '#e9ae1c', c2: '#bd7c10', a: 180 }, [
      [qO(k, 0.6, 0.2, 1.0, { col: '#f6c63a', col2: '#f6c63a00', gt: 'r', op: 85 }), qR(k, 0.5, 0.88, 1.0, 0.24, { col: '#a86c0c', col2: '#a86c0c00', ga: 0, op: 0 }), qR(k, 0.5, 0.86, 1.0, 0.28, { col: '#b27410', col2: '#d99a14', ga: 180, op: 55 })],
      [cPh(k, 0.25, 0.61, 0.5, 1.56, { fd: 0 })],
      [qCurve(k, [0.575, 0.62], [0.55, 0.7], [0.52, 0.8], 0.008, 0.008, { col: '#7a5410' }), qCurve(k, [0.6, 0.62], [0.625, 0.7], [0.655, 0.8], 0.008, 0.008, { col: '#7a5410' })],
      [cPh(k, 0.585, 0.465, 0.27, 1.12, { rot: 2, fd: 0, bw: 4, bc: '#ffffff' }), cPh(k, 0.82, 0.575, 0.28, 1.28, { rot: -8, fd: 0, bw: 4, bc: '#ffffff' })],
      [qL(k, 'Mettez', 0.385, 0.082, 0.31, 8.8, { f: 'pop', b: true, i: true, col: Y, sh: true, wm: 'fit' }), qL(k, 'en avant', 0.7, 0.104, 0.19, 4.1, { f: 'pop', b: true, i: true, col: W, wm: 'fit' }),
       qL(k, 'votre', 0.385, 0.166, 0.13, 4.6, { f: 'pop', b: true, i: true, col: W, wm: 'fit' }), qL(k, 'business', 0.522, 0.162, 0.265, 5.9, { f: 'pop', b: true, i: true, col: Y, sh: true, wm: 'fit' }), qL(k, 'avec', 0.792, 0.17, 0.085, 3.8, { f: 'pop', b: true, i: true, col: W, wm: 'fit' }),
       qL(k, 'des', 0.385, 0.232, 0.07, 4.4, { f: 'pop', b: true, i: true, col: W, wm: 'fit' }), qL(k, 'visuels attrayants', 0.46, 0.226, 0.42, 4.5, { f: 'pop', b: true, i: true, col: Y, sh: true, wm: 'fit' })],
      [qO(k, 0.035, 0.19, 0.1, { col: '#f0414f', col2: '#8a0e1e', gt: 'r', sh: true }), k.S({ kind: 'heart', x: 0.032, y: 0.185, w: 0.05, h: 0.045, col: '#ffffff' }), qO(k, 0.905, 0.155, 0.055, { col: '#f0414f', col2: '#8a0e1e', gt: 'r', sh: true }),
       qCurve(k, [0.99, 0.09], [0.95, 0.12], [0.915, 0.15], 0.002, 0.03, { col: '#f08a3a', op: 70 }),
       qO(k, 0.51, 0.9, 0.07, { col: '#ffc821', col2: '#e89a10', gt: 'r', sh: true }), k.S({ kind: 'heart', x: 0.492, y: 0.893, w: 0.02, h: 0.018, col: '#e0243a' }), k.S({ kind: 'heart', x: 0.53, y: 0.893, w: 0.02, h: 0.018, col: '#e0243a' }), qArc(k, 0.511, 0.905, 0.018, 0.012, 10, 170, 0.006, { col: '#7a3a10' })],
      [qX(k, 'Nous sublimons\nvotre communication', 0.752, 0.828, 0.4, 3.6, { f: 'pop', b: true, i: true, col: W, lh: 100, sh: true, wm: 'fit' }), qCurve(k, [0.56, 0.877], [0.75, 0.866], [0.925, 0.871], 0.002, 0.009, { col: '#ffffff' })],
      [qR(k, 0.74, 0.945, 0.32, 0.09, { rad: 4, col: '#1a63b8', col2: '#0b3a82', ga: 180, sh: true }), qX(k, 'CONTACTEZ-NOUS', 0.74, 0.916, 0.2, 1.7, { f: 'lora', b: false, col: '#ffffff', wm: 'fit' }),
       qO(k, 0.618, 0.945, 0.028, { col: '#ffffff00', bw: 1.5, bc: '#ffffff' }), k.I({ ic: 'call', x: 0.618, y: 0.945, w: 0.016, col: '#ffffff' }), qO(k, 0.652, 0.945, 0.028, { col: '#ffffff00', bw: 1.5, bc: '#ffffff' }), k.I({ ic: 'chat', x: 0.652, y: 0.945, w: 0.016, col: '#ffffff' }),
       qL(k, '+243 000 000 000', 0.685, 0.945, 0.2, 2.6, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }), k.I({ ic: 'mail', x: 0.618, y: 0.975, w: 0.026, col: '#ffffff' }), qL(k, 'contact@exemple.com', 0.652, 0.975, 0.22, 1.9, { f: 'lora', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* r12 — Bon retour (artiste musicien, fond gris clair, écriture dorée) */
  NT.ref_artiste = function () {
    var k = K('ig_sq'), b = [[0.02, 0.5, 0.05, 0.4], [0.07, 0.46, 0.06, 0.5], [0.13, 0.42, 0.05, 0.58], [0.19, 0.48, 0.07, 0.44], [0.26, 0.44, 0.05, 0.52], [0.8, 0.44, 0.06, 0.52], [0.86, 0.48, 0.05, 0.46], [0.91, 0.42, 0.07, 0.58], [0.97, 0.46, 0.05, 0.5]];
    return tpl('ig_sq', { k: 'lin', c1: '#f6f6f6', c2: '#cfcfcf', a: 180 }, [
      [qO(k, 0.5, 0.35, 0.95, { col: '#ffffff', col2: '#ffffff00', gt: 'r', op: 90 })],
      b.map(function (r) { return qR(k, r[0], 0.55, r[2], r[3], { col: '#9a9a9a', op: 26 }); }),
      [qR(k, 0.5, 0.55, 1.0, 0.1, { col: '#e8e8e8', col2: '#e8e8e800', ga: 180, op: 60 })],
      [cPh(k, 0.5, 0.47, 0.62, 1.16, { fd: 38, fdd: 'b' }), qO(k, 0.665, 0.415, 0.12, { col: '#ffb347', col2: '#ffb34700', gt: 'r', op: 80 })],
      [qX(k, 'ARTISTE MUSICIEN', 0.497, 0.05, 0.69, 2.3, { f: 'mon', b: false, col: '#8a6a30', ls: 70, wm: 'fit' }),
       qX(k, 'Bon', 0.5, 0.745, 0.58, 24, { f: 'gv', b: false, col: '#6b3f0a', col2: '#e0a838', ga: 20, rot: -4, wm: 'fit' }), qX(k, 'RETOUR', 0.64, 0.835, 0.25, 6, { f: 'lora', b: true, col: '#6a4414', col2: '#9a6a1e', ga: 180, wm: 'fit' }),
       qL(k, 'FR.', 0.37, 0.942, 0.05, 2.4, { f: 'mon', b: false, col: '#8a6a30', ls: 10, wm: 'one' }), qL(k, 'NOM PRÉNOM', 0.425, 0.942, 0.31, 3.2, { f: 'mon', b: true, col: '#6a4414', wm: 'fit' }),
       qX(k, 'COEURNOH GRAPHIC\n+243 000 000 000', 0.96, 0.5, 0.25, 1.7, { f: 'mon', b: false, col: '#3a3a3a', ls: 15, rot: 90, lh: 125, wm: 'fit' })]
    ]);
  };

  /* r13 — Achat domaine 1 an / 15 $ */
  NT.ref_domaine = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#1cd4c8' }, [
      [qO(k, 0.5, 0.2, 1.0, { col: '#7ff2e8', col2: '#7ff2e800', gt: 'r', op: 70 }), qPA(k, [[0.0, 0.64], [1.0, 0.6], [1.0, 1.0], [0.0, 1.0]], { col: '#ee1aa6', col2: '#b80c80', ga: 180 })],
      [cPh(k, 0.3, 0.55, 0.62, 1.81, { fd: 0 })],
      [qR(k, 0.595, 0.13, 0.5, 0.14, { rad: 32, col: '#ff4ed0', col2: '#c4129a', ga: 180, bw: 3, bc: '#ff9ae8', rot: -3, sh: true }), qX(k, 'ACHAT\nDOMAINE', 0.595, 0.131, 0.4, 7.4, { f: 'arc', b: false, col: '#ffffff', lh: 92, rot: -3, sh: true, wm: 'fit' })],
      [qX(k, '1an', 0.725, 0.34, 0.5, 39, { f: 'arc', b: false, sty: 151, col: '#ff3bd9', col2: '#e01bc0', ga: 180, ol: 1.2, oc: '#a00a86', sh: true, wm: 'fit' })],
      [qR(k, 0.73, 0.55, 0.545, 0.17, { rad: 34, col: '#34b8f2', col2: '#1590d8', ga: 180, bw: 4, bc: '#a8e4ff', rot: -2, sh: true }), qR(k, 0.73, 0.55, 0.49, 0.135, { rad: 30, col: '#1c9ae6', col2: '#1486d4', ga: 180, bw: 1, bc: '#6fcdf8', rot: -2 }),
       qX(k, '15$', 0.735, 0.55, 0.4, 19.5, { f: 'arc', b: false, sty: 139, col: '#ffffff', col2: '#dfeefa', ga: 180, rot: -2, sh: true, wm: 'fit' })],
      [qX(k, 'Tout est configuré,\ntu vas juste connecter\nen un seul clic !', 0.78, 0.745, 0.4, 3.2, { f: 'pop', b: true, i: true, col: '#ffffff', lh: 118, rot: -8, sh: true, wm: 'fit' })],
      [qR(k, 0.185, 0.72, 0.23, 0.175, { rad: 12, col: '#ffffff', bw: 3, bc: '#d1128a' }), k.I({ ic: 'qrbox', x: 0.185, y: 0.72, w: 0.19, col: '#14110a' }),
       qR(k, 0.188, 0.846, 0.345, 0.043, { rad: 100, col: '#c8107e', bw: 2, bc: '#ff8ee0' }), qX(k, 'www.exemple.com', 0.19, 0.846, 0.3, 2, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' })],
      [k.I({ ic: 'wifi', x: 0.94, y: 0.822, w: 0.05, col: '#ff9a1a' }), qL(k, 'coeurnoh', 0.665, 0.866, 0.31, 6.2, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }), qL(k, 'universe', 0.735, 0.907, 0.22, 3.4, { f: 'pop', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* r14 — Spéciale célébration (église, jaune doré, lanterne) */
  NT.ref_celebration = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'lin', c1: '#fbb82a', c2: '#e08a14', a: 180, p: 'bokeh', pc: '#ffe9a0', po: 18 }, [
      [qO(k, 0.5, 0.12, 0.9, { col: '#ffd45a', col2: '#ffd45a00', gt: 'r', op: 85 }), qO(k, 0.88, 0.32, 0.5, { col: '#ffe38a', col2: '#ffe38a00', gt: 'r', op: 70 })],
      [cPh(k, 0.88, 0.27, 0.27, 2.3, { fd: 0 })],
      [cPh(k, 0.46, 0.575, 0.79, 0.84, { fd: 0 })],
      [cPh(k, 0.5, 0.07, 0.19, 1, { mk: 'circle', fd: 0, bw: 5, bc: '#e8c060' }), qR(k, 0.5, 0.128, 0.22, 0.02, { col: '#2a64b8', rot: 0 }), qX(k, 'VOTRE LOGO', 0.5, 0.128, 0.12, 1.3, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [qX(k, 'Spéciale', 0.5, 0.172, 0.3, 6.4, { f: 'mrd', b: false, col: '#14110a', rot: -2, wm: 'fit' }),
       qX(k, 'Célébration', 0.482, 0.282, 0.75, 15.7, { f: 'ant', b: false, i: true, sty: 109, col: '#14110a', ol: 0.5, oc: '#14110a', wm: 'fit' })],
      [k.S({ kind: 'tri', x: 0.115, y: 0.415, w: 0.022, h: 0.016, col: '#e8141c', rot: 180 }), qL(k, 'Sœur', 0.105, 0.445, 0.1, 4.1, { f: 'mon', b: false, col: '#14110a', wm: 'fit' }), qL(k, 'Prénom', 0.105, 0.478, 0.19, 4.6, { f: 'mon', b: true, col: '#14110a', wm: 'fit' }), qL(k, 'NOM', 0.105, 0.511, 0.13, 4.4, { f: 'mon', b: true, col: '#14110a', wm: 'fit' })],
      [qPA(k, [[0.43, 0.715], [0.835, 0.71], [0.835, 0.87], [0.45, 0.885]], { col: '#0e0e0e', sh: true }), qPA(k, [[0.145, 0.745], [0.44, 0.715], [0.455, 0.885], [0.13, 0.86]], { col: '#e01a1a', col2: '#a40a0a', ga: 90, sh: true }),
       qX(k, 'Dénommé :', 0.29, 0.745, 0.16, 2, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), qX(k, 'Jésus nyoso\nyanga', 0.29, 0.812, 0.26, 4.9, { f: 'ant', b: false, sty: 118, col: '#ffffff', lh: 100, wm: 'fit' }),
       qL(k, 'Dimanche 30', 0.482, 0.78, 0.235, 4.3, { f: 'ant', b: false, col: '#ffe27a', wm: 'fit' }), qL(k, 'Août 2026', 0.484, 0.82, 0.18, 4.4, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.793, 0.795, 0.115, 0.085, { rad: 28, col: '#ffd21f' }), qX(k, '14h00\nà\n17h00', 0.793, 0.795, 0.09, 2.6, { f: 'mon', b: true, col: '#14110a', lh: 100, wm: 'fit' })],
      [qR(k, 0.5, 0.926, 0.74, 0.094, { rad: 5, col: '#ffffff', sh: true }), k.I({ ic: 'pin', x: 0.19, y: 0.925, w: 0.04, col: '#e01a1a' }), qL(k, 'Lieu de l’événement,\nquartier, repère\nconnu .', 0.235, 0.925, 0.27, 1.75, { f: 'mon', b: true, col: '#14110a', lh: 120, wm: 'fit' }),
       qR(k, 0.535, 0.925, 0.002, 0.05, { col: '#14110a' }), qX(k, 'Venons tous célébré Jésus\nqui est tout pour nous !', 0.7, 0.925, 0.3, 1.75, { f: 'mon', b: true, col: '#14110a', lh: 120, wm: 'fit' })],
      [qX(k, 'coeurnoh graphic  +243 000 000 000', 0.963, 0.745, 0.38, 2.2, { f: 'mon', b: true, col: '#14110a', rot: 90, wm: 'fit' }), qO(k, 0.955, 0.925, 0.05, { col: '#14110a' }), k.S({ kind: 'ring', x: 0.955, y: 0.925, w: 0.03, h: k.sq(0.03), col: '#f39c1f', bw: 3 })]
    ]);
  };

  /* r16 — C’est le week-end (blanc / vert, horloge) */
  NT.ref_weekend = function () {
    var k = K('ig_sq'), nums = [], i, a, G = '#1b7a33', cx = 0.52, cy = 0.7;
    for (i = 1; i <= 12; i++) { a = (i * 30 - 90) * Math.PI / 180; nums.push(qX(k, String(i), cx + Math.cos(a) * 0.105, cy + Math.sin(a) * 0.105, 0.04, 2, { f: 'pop', b: false, col: '#2a2a2a', wm: 'fit' })); }
    return tpl('ig_sq', { k: 'solid', c1: '#fbfdf8', p: 'tri', pc: '#8fcf6a', po: 7 }, [
      [qO(k, 0.088, 0.058, 0.14, { col: '#1d8a2a', bw: 2, bc: '#ffd21a' }), qX(k, 'coeurnoh', 0.088, 0.055, 0.115, 2.9, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }), qO(k, 0.093, 0.1, 0.03, { col: '#ffd21a' })],
      [cPh(k, 0.75, 0.43, 0.5, 1.64, { fd: 0 })],
      [qR(k, 0.255, 0.17, 0.33, 0.06, { col: G, sh: true }), qR(k, 0.265, 0.207, 0.32, 0.008, { col: '#f2c230' }), qX(k, 'C’est le', 0.235, 0.168, 0.23, 5.5, { f: 'lora', b: false, col: '#ffffff', wm: 'fit' }),
       qX(k, 'WEEK-END', 0.27, 0.267, 0.42, 11, { f: 'lil', b: false, sty: 118, col: '#1ea02e', col2: '#e8e020', ga: 0, ol: 0.5, oc: '#ffffff', sh: true, wm: 'fit' }),
       k.S({ kind: 'line', x: 0.54, y: 0.232, w: 0.07, h: 0.014, col: '#ffd21a', rot: -10 }), k.S({ kind: 'line', x: 0.525, y: 0.19, w: 0.055, h: 0.012, col: '#ffd21a', rot: -28 }), k.S({ kind: 'line', x: 0.503, y: 0.2, w: 0.05, h: 0.014, col: '#f28a1a', rot: 72 })],
      [k.S({ kind: 'ring', x: 0.25, y: 0.52, w: 0.42, h: 0.17, col: G, bw: 4, rot: -12 }), k.S({ kind: 'ring', x: 0.3, y: 0.465, w: 0.2, h: 0.03, col: G, bw: 2, rot: -12, op: 0 }),
       qX(k, 'Une occasion parfaite\npour se détendre et\nrecharger les batteries.', 0.255, 0.508, 0.3, 2.7, { f: 'int', b: false, col: '#14110a', lh: 125, rot: -8, wm: 'fit' })],
      [cPh(k, 0.06, 0.8, 0.24, 0.8, { rot: -10, fd: 0 }), cPh(k, 0.42, 0.865, 0.24, 0.8, { rot: 6, fd: 0 })],
      [qPA(k, [[0.0, 0.855], [0.1, 0.868], [0.2, 0.872], [0.3, 0.866], [0.4, 0.848], [0.5, 0.82], [0.6, 0.78], [0.7, 0.735], [0.8, 0.69], [0.9, 0.655], [1.0, 0.625], [1.0, 1.0], [0.0, 1.0]], { col: '#86cc1e', col2: '#0a7a24', ga: 180 }),
       qCurve(k, [0.0, 0.858], [0.4, 0.88], [1.0, 0.623], 0.006, 0.006, { col: '#ffffff' })],
      [qO(k, cx, cy, 0.285, { col: '#ffffff', bw: 6, bc: '#6a6a6a', sh: true }), nums,
       qCurve(k, [cx, cy], [cx + 0.03, cy - 0.01], [cx + 0.082, cy - 0.027], 0.012, 0.007, { col: '#2a2a2a' }), qCurve(k, [cx, cy], [cx, cy - 0.04], [cx, cy - 0.09], 0.008, 0.005, { col: '#2a2a2a' }), qCurve(k, [cx, cy + 0.02], [cx + 0.003, cy - 0.04], [cx + 0.01, cy - 0.09], 0.003, 0.003, { col: '#2a2a2a' }), qO(k, cx, cy, 0.012, { col: '#2a2a2a' })],
      [qR(k, 0.96, 0.4, 0.022, 0.095, { col: '#e01a1a' }), qX(k, 'design bay', 0.96, 0.4, 0.09, 1.1, { f: 'int', b: false, col: '#ffffff', rot: -90, wm: 'fit' }), qX(k, 'coeurnoh', 0.975, 0.28, 0.07, 1.2, { f: 'int', b: true, col: '#14110a', rot: -90, wm: 'fit' })],
      [qR(k, 0.14, 0.945, 0.17, 0.04, { rad: 40, col: '#1f8a30', op: 90 }), qO(k, 0.105, 0.945, 0.028, { col: '#ffffff' }), qX(k, 'f', 0.105, 0.945, 0.028, 2.2, { f: 'pop', b: true, col: '#1877f2', wm: 'fit' }), qL(k, 'coeurnoh', 0.135, 0.945, 0.1, 1.9, { f: 'pop', b: false, col: '#ffffff', wm: 'fit' }),
       qR(k, 0.52, 0.945, 0.35, 0.056, { rad: 100, col: '#ffffff', op: 22 }), qR(k, 0.52, 0.945, 0.325, 0.045, { rad: 100, col: '#1f9a30', col2: '#0e7a22', ga: 180, bw: 1.5, bc: '#ffffff' }), k.I({ ic: 'call', x: 0.385, y: 0.945, w: 0.02, col: '#ffffff' }), qL(k, '+243 000 000 000', 0.415, 0.945, 0.24, 3.0, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' }),
       qL(k, '#coeurnoh', 0.81, 0.945, 0.15, 2.5, { f: 'pop', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };

  /* QBLOCK END */
  /* Chaque modèle règle le format (si besoin), le fond, le décor et les éléments. */
  /* V63 TPL A START — mariages, concerts, automobile, beauté, mode */
  var R9 = qR, O9 = qO, X9 = qX, L9 = qL;
  NT.wed_classic = function () {
    var k = K('invite'), G = '#b08d57', BR = '#6b4f2a';
    return tpl('invite', { k: 'solid', c1: '#faf6ee', p: 'dots', pc: '#b08d57', po: 4 }, [
      X9(k, 'ph_wed_save', 0.5, 0.2, 0.6, 3.2, { f: 'mon', b: true, col: G, up: true, ls: 22, wm: 'fit' }),
      X9(k, 'ph_wed_names', 0.5, 0.35, 0.86, 20, { f: 'gv', b: false, col: BR, wm: 'fit' }),
      [R9(k, 0.37, 0.47, 0.2, 0.0016, { col: G }), k.S({ kind: 'heart', x: 0.5, y: 0.47, w: 0.05, h: k.sq(0.05), col: G }), R9(k, 0.63, 0.47, 0.2, 0.0016, { col: G })],
      X9(k, 'ph_wed_with', 0.5, 0.55, 0.7, 4.2, { f: 'cri_i', b: false, col: '#4a5b73', wm: 'fit' }),
      X9(k, 'ph_when', 0.5, 0.67, 0.8, 6.4, { f: 'cho', b: false, col: BR, wm: 'fit' }),
      X9(k, 'ph_where', 0.5, 0.74, 0.7, 3.8, { f: 'lora', b: false, col: '#4a5b73', wm: 'fit' }),
      X9(k, 'ph_wed_rsvp', 0.5, 0.9, 0.72, 2.8, { f: 'mon', b: true, col: G, up: true, ls: 10, wm: 'fit' })
    ], { dc: 'double', dcc: G });
  };
  NT.wed_floral = function () {
    var k = K('ig_post'), RS = '#9b4a5a';
    return tpl('ig_post', { k: 'lin', c1: '#fdf0f0', c2: '#f8dde2', a: 180 }, [
      k.S({ kind: 'rframe', x: 0.5, y: 0.5, w: 0.92, h: 0.94, col: '#d9a5ae', bw: 3, rad: 8 }),
      [O9(k, 0.5, 0.31, 0.62, { col: '#ffffff', sh: true }), cPh(k, 0.5, 0.31, 0.56, 1, { mk: 'circle', fd: 0, bw: 0 })],
      X9(k, 'ph_wed_we', 0.5, 0.6, 0.7, 3.6, { f: 'mon', b: true, col: RS, up: true, ls: 16, wm: 'fit' }),
      X9(k, 'ph_wed_names', 0.5, 0.69, 0.8, 16, { f: 'gv', b: false, col: RS, wm: 'fit' }),
      [R9(k, 0.5, 0.775, 0.3, 0.0015, { col: '#d9a5ae' })],
      X9(k, 'ph_when', 0.5, 0.82, 0.7, 6, { f: 'cho', b: false, col: '#4a2f36', wm: 'fit' }),
      X9(k, 'ph_where', 0.5, 0.88, 0.7, 3.6, { f: 'lora', b: false, col: '#6a4a52', wm: 'fit' })
    ]);
  };
  NT.wed_night = function () {
    var k = K('ig_story'), G = '#e7c874';
    return tpl('ig_story', scBg('night', 3), [
      k.S({ kind: 'ring', x: 0.5, y: 0.3, w: 0.74, h: k.sq(0.74), col: G, bw: 3 }),
      [O9(k, 0.5, 0.3, 0.68, { col: '#ffffff', op: 12 }), cPh(k, 0.5, 0.3, 0.62, 1, { mk: 'circle', fd: 0, bw: 5, bc: G })],
      X9(k, 'ph_wed_we', 0.5, 0.52, 0.8, 4, { f: 'mon', b: true, col: G, up: true, ls: 18, wm: 'fit' }),
      X9(k, 'ph_wed_names', 0.5, 0.6, 0.9, 20, { f: 'gv', b: false, col: '#ffffff', wm: 'fit', sh: true }),
      X9(k, 'ph_when', 0.5, 0.71, 0.8, 8, { f: 'ant', b: false, col: G, up: true, wm: 'fit' }),
      [k.I({ ic: 'pin', x: 0.2, y: 0.78, w: 0.06, col: G }), X9(k, 'ph_where', 0.56, 0.78, 0.6, 3.6, { f: 'lora', b: false, col: '#ffffff', wm: 'fit', al: 'l' })],
      X9(k, 'ph_wed_rsvp', 0.5, 0.9, 0.8, 3, { f: 'mon', b: true, col: '#d6e4f5', wm: 'fit' })
    ]);
  };
  NT.con_neon = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('neon', 2), [
      [cPh(k, 0.5, 0.36, 0.78, 1, { mk: 'circle', fd: 0, bw: 6, bc: '#ff2d95', sh: true })],
      cTicket(k, 0.24, 0.12, 'ph_concert', { w: 0.36, c: '#ff2d95', tc: '#ffffff', rot: -6 }),
      X9(k, 'ph_artist', 0.5, 0.67, 0.92, 24, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit', sh: true, ol: 0, lsh: '#ff2d95', lsl: 16 }),
      X9(k, 'ph_con_tour', 0.5, 0.75, 0.7, 4.6, { f: 'mon', b: true, col: '#7ff0ff', up: true, ls: 16, wm: 'fit' }),
      cBar(k, 0.87, { w: 0.84, c: '#ff2d95', ic: 'calendar', txt: 'ph_when', icc: '#ff2d95' }),
      cBar(k, 0.95, { w: 0.84, c: '#ffffff', tc: '#0a0224', ic: 'pin', txt: 'ph_where', icc: '#ffffff', cc: '#0a0224', bh: 0.07 })
    ]);
  };
  NT.con_stage = function () {
    var k = K('a4');
    return tpl('a4', scBg('stage', 1), [
      [cPh(k, 0.5, 0.29, 1, 0.92, { fd: 55, fdd: 'b' })],
      X9(k, 'ph_artist', 0.5, 0.47, 0.9, 30, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit' }),
      X9(k, 'ph_concert', 0.5, 0.54, 0.7, 6, { f: 'gv', b: false, col: '#ffd24d', wm: 'fit', rot: -3, sh: true }),
      [R9(k, 0.5, 0.65, 0.84, 0.1, { rad: 18, col: '#ffffff', op: 14, bw: 2, bc: '#ffffff' }),
       X9(k, 'ph_when', 0.5, 0.64, 0.7, 7, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit' }), X9(k, 'ph_where', 0.5, 0.675, 0.7, 3.6, { f: 'lora', b: false, col: '#ffd0e6', wm: 'fit' })],
      X9(k, 'ph_con_guest', 0.5, 0.75, 0.7, 3.2, { f: 'mon', b: true, col: '#ff9ac7', up: true, ls: 14, wm: 'fit' }),
      X9(k, 'ph_artist', 0.5, 0.79, 0.6, 4.6, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }),
      cTicket(k, 0.27, 0.88, 'ph_con_tickets', { w: 0.42, c: '#ffd24d', rot: -4 }), cPrice(k, 0.74, 0.88, 0.28, { c: '#ffffff' }),
      X9(k, 'ph_con_doors', 0.5, 0.96, 0.8, 3, { f: 'mon', b: false, col: '#d6c7f5', wm: 'fit' })
    ]);
  };
  NT.auto_sale = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#0e1a2b', p: 'diag', pc: '#ffffff', po: 5 }, [
      [cPh(k, 0.5, 0.26, 1, 0.9, { fd: 40, fdd: 'b' })],
      cTicket(k, 0.74, 0.07, 'ph_car_sale', { w: 0.46, c: '#e63946', tc: '#ffffff', rot: 5 }),
      X9(k, 'ph_car_name', 0.5, 0.55, 0.88, 9, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit' }),
      X9(k, 'ph_car_model', 0.5, 0.61, 0.8, 4, { f: 'mon', b: true, col: '#f2c94c', up: true, ls: 10, wm: 'fit' }),
      cIcons(k, 0.7, [['car', 'ph_car_auto'], ['fuel', 'ph_car_fuel'], ['bolt', 'ph_car_ac']], { w: 0.84, cd: 0.13, c: '#ffffff', icc: '#0e1a2b' }),
      cPrice(k, 0.2, 0.905, 0.28, { c: '#f2c94c', pc: '#0e1a2b', tc: '#0e1a2b' }),
      cBar(k, 0.9, { w: 0.58, x: 0.67, bh: 0.085, c: '#1d4f91', icc: '#1d4f91' })
    ]);
  };
  NT.auto_rental = function () {
    var k = K('fb_post');
    return tpl('fb_post', { k: 'solid', c1: '#f1f4f8' }, [
      R9(k, 0.76, 0.5, 0.52, 1.02, { col: '#14263f' }),
      cPh(k, 0.76, 0.5, 0.48, 1.09, { fd: 0, mk: 'none', bw: 0 }),
      L9(k, 'ph_car_rent', 0.05, 0.3, 0.42, 11, { f: 'ant', b: false, up: true, col: '#14263f' }),
      R9(k, 0.095, 0.52, 0.09, 0.012, { col: '#e63946' }),
      L9(k, 'ph_car_rent_s', 0.05, 0.62, 0.42, 3.6, { f: 'lora', b: false, col: '#28374f', wm: 'fit' }),
      cTicket(k, 0.87, 0.14, 'ph_from', { w: 0.2, c: '#f2c94c', rot: 6 }),
      cBar(k, 0.86, { w: 0.44, x: 0.27, bh: 0.11, c: '#1d4f91', icc: '#1d4f91' })
    ]);
  };
  NT.auto_garage = function () {
    var k = K('ig_sq'), Y = '#f2c94c';
    return tpl('ig_sq', { k: 'solid', c1: '#101820', p: 'grid', pc: '#ffffff', po: 4 }, [
      [R9(k, 0.5, 0.055, 1, 0.02, { col: Y }), R9(k, 0.5, 0.945, 1, 0.02, { col: Y })],
      X9(k, 'ph_car_garage', 0.5, 0.2, 0.9, 14, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit' }),
      [k.I({ ic: 'gear', x: 0.5, y: 0.34, w: 0.15, col: Y })],
      cList(k, 0.5, 0.52, 0.8, ['ph_car_s1', 'ph_car_s2', 'ph_car_s3'], { p: 0.11, ic: Y, tc: '#ffffff', icon: 'check' }),
      cBar(k, 0.83, { w: 0.76, c: Y, tc: '#101820', icc: Y, cc: '#101820' })
    ]);
  };
  NT.beauty_spa = function () {
    var k = K('ig_post'), SG = '#5d6f5a';
    return tpl('ig_post', { k: 'solid', c1: '#efe7dc', p: 'dots', pc: '#8a7a64', po: 5 }, [
      [k.S({ kind: 'circle', x: 0.5, y: 0.29, w: 0.68, h: k.sq(0.68), col: '#d9c9b2' }), cPh(k, 0.5, 0.29, 0.6, 1, { mk: 'circle', fd: 0, bw: 6, bc: '#ffffff', sh: true })],
      X9(k, 'ph_bt_glow', 0.5, 0.6, 0.78, 12, { f: 'gv', b: false, col: SG, wm: 'fit' }),
      X9(k, 'ph_bt_spa', 0.5, 0.69, 0.8, 5.4, { f: 'cho', b: false, col: '#3d4a3b', wm: 'fit' }),
      [R9(k, 0.5, 0.755, 0.2, 0.0015, { col: SG })],
      cBar(k, 0.84, { w: 0.62, c: SG, ic: 'calendar', txt: 'ph_bt_book', icc: SG }),
      cBar(k, 0.93, { w: 0.62, c: '#3d4a3b', bh: 0.07, icc: '#3d4a3b' })
    ]);
  };
  NT.beauty_makeup = function () {
    var k = K('ig_story');
    return tpl('ig_story', scBg('silk', 1), [
      [cPh(k, 0.5, 0.3, 0.86, 1.05, { fd: 0, mk: 'squircle', bw: 6, bc: '#ffffff', sh: true })],
      X9(k, 'ph_bt_makeup', 0.5, 0.58, 0.86, 15, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit', sh: true }),
      X9(k, 'ph_bt_glow', 0.5, 0.65, 0.7, 10, { f: 'gv', b: false, col: '#ffd0e6', wm: 'fit', sh: true, rot: -4 }),
      cTicket(k, 0.5, 0.76, 'ph_bt_book', { w: 0.6, c: '#ffffff', tc: '#6a1b6e', rot: -3 }),
      cBar(k, 0.88, { w: 0.84, c: '#ffffff', tc: '#6a1b6e', icc: '#ffffff', cc: '#6a1b6e' })
    ]);
  };
  NT.beauty_hair = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'solid', c1: '#fff4ec' }, [
      [cPh(k, 0.27, 0.5, 0.54, 1.85, { fd: 0, mk: 'none', bw: 0 })],
      [R9(k, 0.77, 0.5, 0.46, 1, { col: '#7a3b2e' })],
      X9(k, 'ph_bt_hair', 0.77, 0.3, 0.38, 9, { f: 'ant', b: false, col: '#ffffff', up: true, wm: 'fit' }),
      [R9(k, 0.77, 0.43, 0.12, 0.004, { col: '#f2c94c' })],
      X9(k, 'ph_bt_glow', 0.77, 0.52, 0.38, 6, { f: 'gv', b: false, col: '#f6d5b8', wm: 'fit' }),
      cTicket(k, 0.77, 0.67, 'ph_bt_book', { w: 0.36, c: '#f2c94c', rot: -4 }),
      cBar(k, 0.88, { w: 0.4, x: 0.77, bh: 0.075, c: '#ffffff', tc: '#7a3b2e', icc: '#ffffff', cc: '#7a3b2e' })
    ]);
  };
  NT.mode_lookbook = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#f6f4f1' }, [
      [R9(k, 0.53, 0.41, 0.78, 0.6, { col: '#14263f' }), cPh(k, 0.47, 0.38, 0.78, 1.1, { fd: 0, mk: 'none', bw: 0, sh: true })],
      X9(k, 'ph_md_look', 0.5, 0.82, 0.8, 8, { f: 'cho', b: false, col: '#14263f', wm: 'fit', up: false }),
      [R9(k, 0.5, 0.875, 0.16, 0.0015, { col: '#14263f' })],
      X9(k, 'ph_new', 0.5, 0.91, 0.6, 3.4, { f: 'mon', b: true, col: '#8d6e63', up: true, ls: 18, wm: 'fit' }),
      cTicket(k, 0.84, 0.74, 'ph_price', { w: 0.24, c: '#f2c94c', rot: -8 })
    ]);
  };
  NT.mode_sale = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'solid', c1: '#e63946' }, [
      [O9(k, 0.5, 0.5, 0.86, { col: '#ffffff' }), O9(k, 0.5, 0.5, 0.78, { col: '#14263f' })],
      X9(k, 'ph_md_sale', 0.5, 0.3, 0.55, 5, { f: 'mon', b: true, col: '#f2c94c', up: true, ls: 10, wm: 'fit' }),
      X9(k, 'ph_sale', 0.5, 0.5, 0.62, 40, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' }),
      X9(k, 'ph_promo_s', 0.5, 0.69, 0.5, 3.4, { f: 'lora', b: false, col: '#d6e4f5', wm: 'fit' }),
      cBar(k, 0.92, { w: 0.66, c: '#14263f', bh: 0.08, icc: '#14263f' })
    ]);
  };
  NT.mkt_digital = function () {
    var k = K('ig_post');
    return tpl('ig_post', scBg('circuit', 1), [
      X9(k, 'ph_digital', 0.5, 0.17, 0.88, 13, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      X9(k, 'ph_slogan', 0.5, 0.27, 0.6, 6, { f: 'gv', b: false, col: '#35e0ff', wm: 'fit' }),
      [cPh(k, 0.5, 0.5, 0.7, 0.6, { fd: 0, mk: 'squircle', bw: 5, bc: '#35e0ff', sh: true })],
      cIcons(k, 0.78, [['laptop', 'ph_mk_web'], ['megaphone', 'ph_mk_ads'], ['trend', 'ph_mk_vis']], { w: 0.84, cd: 0.13, c: '#ffffff', icc: '#0b3a5c' }),
      cBar(k, 0.93, { w: 0.74, c: '#35e0ff', tc: '#04101f', icc: '#35e0ff', cc: '#04101f', bh: 0.08 })
    ]);
  };
  /* V63 TPL A END */
  /* V63 TPL B START — bannières, couvertures, Instagram, Facebook, YouTube */
  NT.banner_promo = function () {
    var k = K('web_banner'), g = k.g();
    return tpl('web_banner', scBg('sunburst', 1), [
      L9(k, 'ph_promo_t', 0.05, 0.36, 0.52, 24, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      L9(k, 'ph_promo_s', 0.05, 0.6, 0.5, 6.5, { f: 'lora', b: false, col: '#fff3c8', wm: 'fit' }),
      [R9(k, 0.17, 0.8, 0.24, 0.17, { rad: 100, col: '#f2c94c', sh: true, gid: g }), X9(k, 'ph_cta', 0.17, 0.8, 0.2, 5.5, { f: 'mon', b: true, col: '#14263f', wm: 'fit', gid: g })],
      [cPh(k, 0.84, 0.5, 0.2, 1, { mk: 'circle', fd: 0, bw: 8, bc: '#ffffff', sh: true })],
      [O9(k, 0.69, 0.24, 0.09, { col: '#f2c94c', sh: true, bw: 5, bc: '#ffffff' }), X9(k, 'ph_sale', 0.69, 0.24, 0.07, 6, { f: 'ant', b: false, col: '#14263f', wm: 'fit' })]
    ]);
  };
  NT.banner_shop = function () {
    var k = K('web_banner'), g = k.g();
    return tpl('web_banner', { k: 'solid', c1: '#14263f', p: 'diag', pc: '#ffffff', po: 5 }, [
      L9(k, 'ph_bn_news', 0.05, 0.36, 0.46, 24, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit' }),
      L9(k, 'ph_bn_free', 0.05, 0.6, 0.45, 6, { f: 'mon', b: true, col: '#f2c94c', up: true, ls: 8, wm: 'fit' }),
      [R9(k, 0.19, 0.82, 0.28, 0.16, { rad: 100, col: '#ffffff', gid: g }), X9(k, 'ph_bn_shop', 0.19, 0.82, 0.24, 4.6, { f: 'mon', b: true, col: '#14263f', wm: 'fit', gid: g })],
      cPh(k, 0.64, 0.5, 0.17, 1.5, { fd: 0, mk: 'squircle', bw: 5, bc: '#ffffff', sh: true }),
      cPh(k, 0.84, 0.5, 0.17, 1.5, { fd: 0, mk: 'squircle', bw: 5, bc: '#f2c94c', sh: true })
    ]);
  };
  NT.banner_join = function () {
    var k = K('web_banner');
    return tpl('web_banner', scBg('liquid', 2), [
      L9(k, 'ph_bn_join', 0.05, 0.4, 0.42, 26, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      L9(k, 'ph_slogan', 0.05, 0.68, 0.42, 8, { f: 'gv', b: false, col: '#ffd0e6', wm: 'fit' }),
      [[0.55, 'trophy', 'ph_hl2'], [0.8, 'bolt', 'ph_hl3']].map(function (it) {
        var g = k.g();
        return [O9(k, it[0], 0.5, 0.07, { col: '#ffffff', sh: true, gid: g }), k.I({ ic: it[1], x: it[0], y: 0.5, w: 0.036, col: '#6a3de8', gid: g }), L9(k, it[2], it[0] + 0.045, 0.5, 0.13, 5.6, { f: 'mon', b: true, col: '#ffffff', wm: 'fit', gid: g })];
      })
    ]);
  };
  NT.cover_biz = function () {
    var k = K('fb_cover');
    return tpl('fb_cover', scBg('lowpoly', 1), [
      L9(k, 'ph_cv_biz', 0.3, 0.3, 0.46, 14, { f: 'ant', b: false, col: '#ffffff', sh: true }),
      L9(k, 'ph_slogan', 0.3, 0.68, 0.4, 6.5, { f: 'gv', b: false, col: '#0f3057', wm: 'fit' }),
      cPh(k, 0.9, 0.3, 0.1, 1, { mk: 'circle', fd: 0, bw: 5, bc: '#ffffff', sh: true }),
      cBar(k, 0.84, { w: 0.34, x: 0.76, bh: 0.13, c: '#ffffff', tc: '#0f3057', icc: '#ffffff', cc: '#0f3057' })
    ]);
  };
  NT.cover_channel = function () {
    var k = K('yt_banner');
    return tpl('yt_banner', scBg('neon', 1), [
      cPh(k, 0.09, 0.5, 0.11, 1, { mk: 'circle', fd: 0, bw: 6, bc: '#ff2d95', sh: true }),
      cPh(k, 0.91, 0.5, 0.11, 1, { mk: 'circle', fd: 0, bw: 6, bc: '#7ff0ff', sh: true }),
      X9(k, 'ph_cv_channel', 0.5, 0.45, 0.5, 8, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      X9(k, 'ph_cv_new_vid', 0.5, 0.54, 0.42, 3, { f: 'mon', b: true, col: '#7ff0ff', wm: 'fit' }),
      [k.S({ kind: 'ticket', x: 0.5, y: 0.62, w: 0.18, h: k.sq(0.18 * 0.28), col: '#ff2d95', sh: true, rot: -3 }), X9(k, 'ph_cv_follow', 0.5, 0.62, 0.14, 2.6, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', rot: -3 })]
    ]);
  };
  NT.cover_video = function () {
    var k = K('tt_cover');
    return tpl('tt_cover', scBg('sunset', 2), [
      [cPh(k, 0.5, 0.27, 0.86, 1.0, { fd: 0, mk: 'squircle', bw: 8, bc: '#ffffff', sh: true }), O9(k, 0.5, 0.27, 0.2, { col: '#ffffff', op: 85, sh: true }), k.I({ ic: 'play', x: 0.51, y: 0.27, w: 0.09, col: '#c33764' })],
      X9(k, 'ph_yt_tuto', 0.5, 0.58, 0.88, 17, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      X9(k, 'ph_yt_secret', 0.5, 0.66, 0.8, 7.5, { f: 'gv', b: false, col: '#ffe08a', wm: 'fit', sh: true, rot: -3 }),
      cTicket(k, 0.5, 0.78, 'ph_yt_part', { w: 0.4, c: '#ffe08a', rot: -4 }),
      cBar(k, 0.9, { w: 0.8, c: '#ffffff', tc: '#2b1055', icc: '#ffffff', cc: '#2b1055', txt: 'ph_cv_follow', ic: 'bell' })
    ]);
  };
  NT.igp_tip = function () {
    var k = K('ig_post'), steps = ['ph_ig_step1', 'ph_ig_step2', 'ph_ig_step3'], out = [];
    steps.forEach(function (s, i) {
      var y = 0.4 + i * 0.165, g = k.g();
      out.push(R9(k, 0.5, y, 0.86, 0.135, { rad: 18, col: '#ffffff', sh: true, gid: g }), O9(k, 0.17, y, 0.1, { col: '#1d4f91', gid: g }), X9(k, String(i + 1), 0.17, y, 0.06, 5, { f: 'ant', b: false, col: '#ffffff', wm: 'fit', gid: g }), L9(k, s, 0.26, y, 0.62, 4, { f: 'mon', b: true, col: '#14263f', wm: 'fit', gid: g }));
    });
    return tpl('ig_post', { k: 'solid', c1: '#eaf0f8', p: 'dots', pc: '#1d4f91', po: 6 }, [
      [R9(k, 0.5, 0.085, 0.5, 0.05, { rad: 100, col: '#14263f' }), X9(k, 'ph_ig_tip', 0.5, 0.085, 0.44, 3, { f: 'mon', b: true, col: '#ffffff', up: true, ls: 8, wm: 'fit' })],
      X9(k, 'ph_title', 0.5, 0.2, 0.86, 12, { f: 'ant', b: false, up: true, col: '#14263f', wm: 'fit' }),
      out,
      [k.I({ ic: 'star', x: 0.22, y: 0.9, w: 0.06, col: '#f39c1f' }), X9(k, 'ph_ig_save', 0.6, 0.9, 0.62, 3.2, { f: 'mon', b: true, col: '#28374f', wm: 'fit' })]
    ]);
  };
  NT.igp_launch = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', scBg('liquid', 3), [
      cPh(k, 0.5, 0.17, 0.2, 1, { mk: 'circle', fd: 0, bw: 5, bc: '#ffffff', sh: true }),
      cTicket(k, 0.5, 0.36, 'ph_ig_soon', { w: 0.42, c: '#f2c94c', rot: -3 }),
      X9(k, 'ph_ig_launch', 0.5, 0.53, 0.88, 16, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      X9(k, 'ph_sub', 0.5, 0.65, 0.7, 5, { f: 'gv', b: false, col: '#ffd0e6', wm: 'fit' }),
      cGlass(k, 0.82, { t2: 'ph_cta' })
    ]);
  };
  NT.igp_offer = function () {
    var k = K('ig_post');
    return tpl('ig_post', { k: 'solid', c1: '#e63946', p: 'rays', pc: '#ffffff', po: 10 }, [
      [k.S({ kind: 'burst', x: 0.5, y: 0.33, w: 0.9, h: k.sq(0.9), col: '#f2c94c' }), cPh(k, 0.5, 0.33, 0.56, 1, { mk: 'circle', fd: 0, bw: 8, bc: '#ffffff', sh: true })],
      cTicket(k, 0.26, 0.09, 'ph_ig_offer', { w: 0.4, c: '#14263f', tc: '#ffffff', rot: -6 }),
      X9(k, 'ph_promo_t', 0.5, 0.66, 0.88, 11, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      cPrice(k, 0.28, 0.82, 0.3, { c: '#ffffff', pc: '#e63946' }),
      cBar(k, 0.84, { w: 0.5, x: 0.72, bh: 0.09, c: '#14263f', icc: '#14263f' })
    ]);
  };
  NT.fbp_announce = function () {
    var k = K('fb_post'), g = k.g();
    return tpl('fb_post', { k: 'solid', c1: '#14263f', p: 'diag', pc: '#ffffff', po: 5 }, [
      [R9(k, 0.2, 0.15, 0.3, 0.12, { rad: 100, col: '#f2c94c', gid: g }), X9(k, 'ph_fb_ann', 0.2, 0.15, 0.26, 3, { f: 'mon', b: true, col: '#14263f', up: true, wm: 'fit', gid: g })],
      L9(k, 'ph_title', 0.05, 0.4, 0.52, 12, { f: 'ant', b: false, up: true, col: '#ffffff' }),
      L9(k, 'ph_text', 0.05, 0.66, 0.5, 3.4, { f: 'lora', b: false, col: '#d6e4f5' }),
      cBar(k, 0.88, { w: 0.42, x: 0.26, bh: 0.1, c: '#1d4f91', icc: '#1d4f91' }),
      cPh(k, 0.79, 0.5, 0.34, 1.27, { fd: 0, mk: 'squircle', bw: 6, bc: '#ffffff', sh: true })
    ]);
  };
  NT.fbp_open = function () {
    var k = K('fb_post');
    return tpl('fb_post', { k: 'solid', c1: '#fff4e0' }, [
      [R9(k, 0.5, 0.97, 1, 0.06, { col: '#e08a3c' })],
      L9(k, 'ph_fb_open', 0.05, 0.3, 0.5, 13, { f: 'ant', b: false, up: true, col: '#7a2e1a' }),
      [R9(k, 0.1, 0.52, 0.09, 0.012, { col: '#e08a3c' })],
      [k.I({ ic: 'clock', x: 0.075, y: 0.64, w: 0.04, col: '#e08a3c' }), L9(k, 'ph_fb_hours', 0.115, 0.64, 0.44, 3, { f: 'mon', b: true, col: '#4a2f1d', wm: 'fit' })],
      [k.I({ ic: 'pin', x: 0.075, y: 0.76, w: 0.04, col: '#e08a3c' }), L9(k, 'ph_where', 0.115, 0.76, 0.44, 3, { f: 'mon', b: true, col: '#4a2f1d', wm: 'fit' })],
      [k.I({ ic: 'call', x: 0.075, y: 0.88, w: 0.04, col: '#e08a3c' }), L9(k, 'ph_phone', 0.115, 0.88, 0.44, 3, { f: 'mon', b: true, col: '#4a2f1d', wm: 'fit' })],
      [O9(k, 0.77, 0.5, 0.38, { col: '#e08a3c' }), cPh(k, 0.77, 0.5, 0.34, 1, { mk: 'circle', fd: 0, bw: 6, bc: '#ffffff', sh: true })]
    ]);
  };
  NT.fbp_community = function () {
    var k = K('fb_post');
    return tpl('fb_post', scBg('clouds', 1), [
      X9(k, 'ph_fb_join', 0.5, 0.26, 0.86, 10, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit', sh: true }),
      X9(k, 'ph_slogan', 0.5, 0.42, 0.5, 4.6, { f: 'gv', b: false, col: '#14263f', wm: 'fit' }),
      cIcons(k, 0.64, [['group', 'ph_fb_c1'], ['chat', 'ph_fb_c2'], ['heart', 'ph_fb_c3']], { w: 0.62, cd: 0.095, c: '#ffffff', icc: '#1d4f91', tc: '#14263f', ly: 0.01 }),
      [R9(k, 0.5, 0.9, 0.5, 0.1, { rad: 100, col: '#14263f' }), k.I({ ic: 'send', x: 0.31, y: 0.9, w: 0.035, col: '#ffffff' }), X9(k, 'ph_fb_share', 0.55, 0.9, 0.38, 3, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };
  NT.ytt_howto = function () {
    var k = K('yt_thumb');
    return tpl('yt_thumb', { k: 'solid', c1: '#0b0f2a', p: 'rays', pc: '#ff2d2d', po: 14 }, [
      cPh(k, 0.78, 0.52, 0.42, 1.3, { fd: 0, mk: 'none', bw: 0 }),
      L9(k, 'ph_yt_how', 0.04, 0.3, 0.45, 19, { f: 'ant', b: false, up: true, col: '#ffffff', ol: 6, oc: '#000000', sh: true }),
      L9(k, 'ph_yt_secret', 0.04, 0.7, 0.5, 10, { f: 'ant', b: false, up: true, col: '#ffd24d', ol: 5, oc: '#000000', sh: true }),
      k.S({ kind: 'arrow', x: 0.5, y: 0.86, w: 0.2, h: k.sq(0.09), col: '#ff2d2d', bw: 3, bc: '#ffffff', sh: true, rot: -8 })
    ]);
  };
  NT.ytt_vs = function () {
    var k = K('yt_thumb');
    return tpl('yt_thumb', { k: 'solid', c1: '#101828' }, [
      [cPh(k, 0.25, 0.5, 0.5, 1.125, { fd: 0, mk: 'none', bw: 0 }), cPh(k, 0.75, 0.5, 0.5, 1.125, { fd: 0, mk: 'none', bw: 0 })],
      [R9(k, 0.25, 0.9, 0.34, 0.14, { rad: 14, col: '#1d4f91', sh: true }), X9(k, 'ph_yt_a', 0.25, 0.9, 0.3, 4.4, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit' }),
       R9(k, 0.75, 0.9, 0.34, 0.14, { rad: 14, col: '#e63946', sh: true }), X9(k, 'ph_yt_b', 0.75, 0.9, 0.3, 4.4, { f: 'ant', b: false, up: true, col: '#ffffff', wm: 'fit' })],
      [R9(k, 0.5, 0.5, 0.008, 1, { col: '#ffffff' }), O9(k, 0.5, 0.5, 0.17, { col: '#ffd24d', bw: 8, bc: '#ffffff', sh: true }), X9(k, 'VS', 0.5, 0.5, 0.12, 12, { f: 'ant', b: false, col: '#101828', wm: 'fit' })]
    ]);
  };
  NT.ytt_top = function () {
    var k = K('yt_thumb');
    return tpl('yt_thumb', scBg('neon', 3), [
      cPh(k, 0.76, 0.5, 0.4, 1.35, { fd: 0, mk: 'squircle', bw: 8, bc: '#7ff0ff', sh: true }),
      L9(k, 'ph_yt_top', 0.03, 0.32, 0.5, 34, { f: 'ant', b: false, up: true, col: '#ffd24d', ol: 7, oc: '#000000', sh: true, wm: 'fit' }),
      L9(k, 'ph_yt_secret', 0.03, 0.66, 0.45, 10, { f: 'ant', b: false, up: true, col: '#ffffff', ol: 5, oc: '#000000', sh: true }),
      cTicket(k, 0.2, 0.9, 'ph_yt_part', { w: 0.3, c: '#ff2d95', tc: '#ffffff', rot: -4 })
    ]);
  };
  /* V63 TPL B END */
  /* V64 TPL START — modèles tirés des nouvelles images de référence : concert sur papier déchiré, calendrier percé, carte de hashtags, carte QR, titre ombré,
     ruban « nouvelle publication », trou dans le papier, liste de polices, signature. Tout est modifiable (textes, couleurs, dégradés, ombres, flou).
     Les photos et le QR sont des cadres à remplir ; les noms, marques et numéros sont des exemples à remplacer. */
  function jRnd(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /* Bord déchiré le long d'un chemin (points en fractions de la page) : décalage fixe + dents irrégulières, toujours les mêmes. */
  function jPath(seed, way, n, off, amp) {
    var r = jRnd(seed), out = [], i, j, t, a, b, f, m = way.length - 1;
    for (i = 0; i <= n; i++) {
      t = i / n * m; j = Math.min(m - 1, Math.floor(t)); f = t - j; a = way[j]; b = way[j + 1];
      out.push([a[0] + (b[0] - a[0]) * f + off + (r() * 2 - 1) * amp * (i % 3 === 0 ? 1.7 : 0.6), a[1] + (b[1] - a[1]) * f + (r() * 2 - 1) * amp * 0.4]);
    }
    return out;
  }
  /* Contour déchiré autour d'un centre : rayon irrégulier avec des pointes. */
  function jRing(seed, cx, cy, rx, ry, n, amp, spike) {
    var r = jRnd(seed), out = [], i, a, q;
    for (i = 0; i < n; i++) { a = i / n * Math.PI * 2; q = 1 + (r() * 2 - 1) * amp; if (r() < 0.14) q += spike * (0.5 + r()); out.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]); }
    return out;
  }
  /* Rend un contour plus rugueux : chaque côté est coupé en n morceaux légèrement décalés. */
  function jSub(pts, seed, amp, n) {
    var r = jRnd(seed), out = [], i, j, a, b, f, dx, dy, L;
    for (i = 0; i < pts.length; i++) {
      a = pts[i]; b = pts[(i + 1) % pts.length]; out.push(a); dx = b[0] - a[0]; dy = b[1] - a[1]; L = Math.hypot(dx, dy) || 1;
      for (j = 1; j < n; j++) { f = j / n; out.push([a[0] + dx * f - dy / L * (r() * 2 - 1) * amp, a[1] + dy * f + dx / L * (r() * 2 - 1) * amp]); }
    }
    return out;
  }
  /* Languettes de papier repliées vers l'intérieur du trou. */
  function jFlaps(k, pts, cx, cy, from, step, seed, o) {
    var r = jRnd(seed), out = [], n = pts.length, i, A, B, M, T, s;
    for (i = from; i < n; i += step) {
      A = pts[i]; B = pts[(i + 4) % n]; M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; s = 0.2 + r() * 0.22;
      T = [M[0] + (cx - M[0]) * s + (r() - 0.5) * 0.03, M[1] + (cy - M[1]) * s + (r() - 0.5) * 0.03];
      out.push(qPA(k, [A, T, B], Object.assign({ col: '#ffffff', col2: '#b4b4b4', ga: 160, sh: true }, o || {})));
    }
    return out;
  }
  /* r17 — Concert sur papier déchiré (bandes déchirées, date dans un cadre rouge, bandeau jaune) */
  NT.ref_concert_torn = function () {
    var k = K('ig_post'), Y = '#f2c500', RD = '#8c1717', i, lines = [], pts;
    for (i = 0; i < 12; i++) lines.push(qR(k, 0.5, 0.06 + i * 0.078, 1.02, 0.0012, { col: '#c4c4c8', op: 80, rot: i % 2 ? -0.4 : 0.5 }));
    pts = jPath(21, [[0.042, 0.417], [0.042, 0.761]], 40, 0, 0.004).concat(jPath(22, [[0.241, 0.761], [0.241, 0.417]], 40, 0, 0.004));
    return tpl('ig_post', { k: 'solid', c1: '#e4e4e7' }, [
      lines,
      [qX(k, 'ARTISTE', 0.5, 0.236, 0.6, 24, { f: 'ant', b: false, col: '#111111', ls: 3, sty: 112, flip: 'y', op: 14, bl: 1.6, wm: 'fit' })],
      [cPh(k, 0.54, 0.62, 0.74, 1.4, { fd: 0, mk: 'none', bw: 0 })],
      [qR(k, 0.955, 0.68, 0.06, 0.07, { col: '#9fb8ff', col2: '#c9a6ff', ga: 180, op: 55, bl: 3 }), qR(k, 0.955, 0.93, 0.06, 0.06, { col: '#9fb8ff', col2: '#c9a6ff', ga: 180, op: 55, bl: 3 })],
      [qX(k, 'ARTISTE', 0.5, 0.125, 0.6, 24, { f: 'ant', b: false, col: '#111111', ls: 3, sty: 112, wm: 'fit' })],
      [qR(k, 0.5, 0.222, 0.33, 0.042, { rad: 100, col: '#8c1717', sh: true }), qX(k, 'En concert !', 0.5, 0.222, 0.27, 3.1, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })],
      [cPh(k, 0.093, 0.052, 0.1, 1, { mk: 'circle', fd: 0, bw: 3, bc: '#ffffff', sh: true })],
      [qPA(k, pts, { col: RD, sh: true }),
       qX(k, '23', 0.141, 0.5, 0.14, 16.5, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' }), qX(k, 'JANVIER', 0.141, 0.571, 0.14, 2.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, '2027', 0.141, 0.613, 0.1, 5.2, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' }),
       qX(k, 'ESPLANADE', 0.141, 0.671, 0.1, 1.7, { f: 'mon', b: true, col: '#ffffff', ls: 10, wm: 'fit' }), qX(k, 'LIEU X', 0.141, 0.711, 0.17, 5.2, { f: 'arc', b: false, col: '#ffffff', ls: 4, wm: 'fit' })],
      [qX(k, '18H', 0.296, 0.645, 0.1, 3.2, { f: 'arc', b: false, col: '#111111', wm: 'fit' })],
      [qX(k, 'PASS UNIQUE', 0.857, 0.5, 0.17, 1.7, { f: 'mon', b: true, col: '#111111', wm: 'fit' }), qR(k, 0.857, 0.538, 0.18, 0.046, { col: Y }), qX(k, '3.000F', 0.857, 0.538, 0.13, 4.2, { f: 'ant', b: false, col: '#111111', wm: 'fit' }),
       qCurve(k, [0.775, 0.588], [0.84, 0.575], [0.93, 0.582], 0.002, 0.0035, { col: '#111111' }), qCurve(k, [0.8, 0.598], [0.87, 0.592], [0.93, 0.59], 0.002, 0.003, { col: '#111111' })],
      [qX(k, 'VOTRE LOGO', 0.14, 0.905, 0.12, 1.6, { f: 'arc', b: false, col: '#111111', wm: 'fit' })],
      [qPA(k, [[0, 0]].concat(jPath(11, [[0.03, 0], [0.045, 0.3], [0.025, 0.62], [0.04, 1]], 70, 0, 0.011), [[0, 1]]), { col: '#f3f3f4', sh: true }),
       qPA(k, [[1, 0]].concat(jPath(12, [[0.965, 0], [0.955, 0.35], [0.975, 0.7], [0.958, 1]], 70, 0, 0.011), [[1, 1]]), { col: '#f3f3f4', sh: true }),
       qPA(k, jPath(13, [[0.493, 0], [0.51, 0.12], [0.535, 0.3], [0.52, 0.45], [0.51, 0.62], [0.49, 0.78], [0.485, 1]], 90, -0.006, 0.005).concat(jPath(14, [[0.485, 1], [0.49, 0.78], [0.51, 0.62], [0.52, 0.45], [0.535, 0.3], [0.51, 0.12], [0.493, 0]], 90, 0.011, 0.005)), { col: '#fbfbfb', sh: true })],
      [qR(k, 0.535, 0.955, 0.51, 0.036, { col: Y }), qX(k, 'INFOLINE +243 000 000 000 / 000 000 000', 0.535, 0.955, 0.48, 2.2, { f: 'mon', b: true, col: '#111111', wm: 'fit' })],
    ]);
  };
  /* r18 — « Save the date » : calendrier de papier percé, trou rouge */
  NT.ref_savedate = function () {
    var k = K('ig_post'), cols = [0.231, 0.322, 0.412, 0.503, 0.593, 0.68, 0.77], rows = [0.545, 0.5975, 0.65, 0.7025, 0.755], days = ['Di', 'Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa'], nums = [31, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 1, 2, 3, 4],
      grid = [], num = [], head = [], i, ring = jRing(31, 0.5, 0.61, 0.224, 0.18, 64, 0.045, 0.13);
    days.forEach(function (d, c) { head.push(qX(k, d, cols[c], 0.497, 0.05, 1.9, { f: 'mon', b: false, col: '#333333', wm: 'fit' })); });
    nums.forEach(function (n, j) { var c = j % 7, r = Math.floor(j / 7); num.push(qX(k, String(n), cols[c], rows[r], 0.06, 2.6, { f: 'mon', b: false, col: (j === 0 || j === 34) ? '#9a9a9a' : '#2a2a2a', wm: 'fit' })); });
    for (i = 0; i < 6; i++) grid.push(qR(k, 0.5, 0.5185 + i * 0.0525, 0.635, 0.0014, { col: '#a9a9a9', op: 80 }));
    for (i = 0; i < 8; i++) grid.push(qR(k, 0.1855 + i * 0.0902, 0.64, 0.0012, 0.245, { col: '#a9a9a9', op: 70 }));
    return tpl('ig_post', { k: 'solid', c1: '#0e0000' }, [
      [qR(k, 0.5, 0.78, 1.1, 0.7, { col: '#0e0000', col2: '#7e0000', ga: 180 }), qO(k, 0.02, 1.0, 1.15, { col: '#ff1a1a', col2: '#ff1a1a00', gt: 'r', op: 95 }), qO(k, 0.0, 1.0, 0.3, { col: '#ffffff', col2: '#ffffff00', gt: 'r', op: 90 })],
      [qX(k, 'VOTRE LOGO', 0.12, 0.068, 0.17, 3.4, { f: 'mon', b: true, col: '#e62117', wm: 'fit' }), qL(k, 'Nom de l’organisation', 0.083, 0.1, 0.36, 3.4, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' })],
      [qR(k, 0.838, 0.05, 0.1, 0.017, { rad: 100, col: '#e0262d', col2: '#8f0d12', ga: 180 }), qX(k, 'THÈME', 0.838, 0.05, 0.08, 1.1, { f: 'mon', b: true, col: '#ffffff', ls: 12, wm: 'fit' }),
       qX(k, 'TON THÈME :', 0.8, 0.093, 0.3, 5.2, { f: 'ant', b: false, col: '#ffffff', wm: 'fit' }), qX(k, 'Devenir toi !', 0.79, 0.135, 0.22, 3.4, { f: 'mrd', b: false, col: '#ffffff', rot: -5, wm: 'fit' }), qR(k, 0.79, 0.152, 0.2, 0.0035, { col: '#e0262d', rot: -3 })],
      [qR(k, 0.5, 0.548, 0.66, 0.573, { col: '#ffffff', col2: '#c3c3c3', ga: 180, sh: true }),
       qX(k, 'Réservez la date', 0.5, 0.343, 0.5, 6.7, { f: 'mon', b: true, col: '#161616', wm: 'fit' }), qX(k, 'Marquez vos calendriers', 0.5, 0.384, 0.46, 2.4, { f: 'mon', b: true, col: '#161616', ls: 30, wm: 'fit' }),
       qR(k, 0.5, 0.6, 0.64, 0.365, { rad: 4, col: '#e6e6e6', col2: '#c4c4c4', ga: 180, bw: 1, bc: '#bdbdbd' }),
       qL(k, 'Juin 2026', 0.21, 0.447, 0.16, 2.4, { f: 'mon', b: false, col: '#222222', wm: 'fit' }),
       k.S({ kind: 'tri', x: 0.69, y: 0.445, w: 0.016, h: k.sq(0.016) * 0.85, col: '#555555' }), k.S({ kind: 'tri', x: 0.779, y: 0.445, w: 0.016, h: k.sq(0.016) * 0.85, col: '#555555', rot: 180 })],
      [grid, head, num, qR(k, 0.77, 0.543, 0.075, k.sq(0.075) * 0.86, { rad: 14, col: '#dedede', bw: 3, bc: '#3fbfc5' }), qX(k, '6', 0.77, 0.543, 0.05, 2.6, { f: 'mon', b: false, col: '#2a2a2a', wm: 'fit' })],
      [qPA(k, ring, { col: '#ff2a2a', col2: '#6a0000', gt: 'r', sh: true }), jFlaps(k, ring, 0.5, 0.61, 2, 9, 32)],
      [qX(k, 'C’est officiel', 0.5, 0.531, 0.22, 3.6, { f: 'mrd', b: false, col: '#ffffff', rot: -5, wm: 'fit' }), qX(k, '06', 0.5, 0.585, 0.19, 9.5, { f: 'unb', b: true, col: '#ffffff', wm: 'fit' }),
       qX(k, 'JUIN', 0.5, 0.643, 0.17, 7.6, { f: 'ant', b: false, col: '#ffffff', ls: 2, wm: 'fit' }), qX(k, '2 0 2 6', 0.5, 0.689, 0.12, 2.2, { f: 'mon', b: false, col: '#ffd5d5', ls: 30, wm: 'fit' })],
      [qR(k, 0.374, 0.944, 0.047, k.sq(0.047), { rad: 30, col: '#e8141c', bw: 3, bc: '#ffffff' }), k.I({ ic: 'camera', x: 0.374, y: 0.944, w: 0.026, col: '#ffffff' }), qL(k, '@votrecompte', 0.412, 0.944, 0.26, 2.7, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };
  /* r19 — Carte QR WhatsApp (fond vert, carte blanche, photo ronde) */
  NT.ref_wa_qr = function () {
    var k = K('ig_story');
    return tpl('ig_story', { k: 'solid', c1: '#27c76f' }, [
      [qR(k, 0.5, 0.452, 0.829, 0.48, { rad: 7, col: '#ffffff', sh: true, shb: 40, shy: 14, sha: 30 })],
      [cPh(k, 0.5, 0.2095, 0.148, 1, { mk: 'circle', fd: 0, bw: 5, bc: '#ffffff', sh: true })],
      [qX(k, 'Nom du groupe', 0.5, 0.286, 0.5, 6.4, { f: 'cri_i', b: true, col: '#111111', ls: 4, wm: 'fit' }), qX(k, 'Groupe WhatsApp', 0.5, 0.319, 0.34, 3.6, { f: 'int', b: false, col: '#555555', wm: 'fit' })],
      [k.I({ ic: 'qrbox', x: 0.5, y: 0.5, w: 0.55, col: '#000000' }), qO(k, 0.5, 0.5, 0.135, { col: '#ffffff' }), qO(k, 0.5, 0.5, 0.1, { col: '#ffffff', bw: 5, bc: '#111111' }), k.I({ ic: 'call', x: 0.5, y: 0.5, w: 0.055, col: '#111111' })],
      [qX(k, 'Scannez ou importez ce code QR avec\nla caméra WhatsApp pour rejoindre ce groupe', 0.5, 0.812, 0.7, 3.5, { f: 'int', b: false, col: '#ffffff', lh: 120, wm: 'fit' })]
    ]);
  };
  /* r20 — Carte « 13 hashtags » (fond noir, cartes sombres, chiffres et # en couleur) */
  NT.ref_hashtags = function () {
    var k = K('pin'), tags = ['instagramreels', 'reels', 'explorepage', 'instagood', 'viralreels', 'contentcreator', 'trendingreels', 'socialmedia', 'instatrend', 'reelsoftheday', 'instareel', 'newreel', 'discoverme'],
      cl = ['#ff6b2c', '#e11d5a', '#7c6cf0', '#e879f9', '#10b981', '#f5a623'], out = [], cardL = [0.042, 0.508];
    tags.forEach(function (tg, i) {
      var last = i === 12, col = last ? 0 : i % 2, row = last ? 6 : Math.floor(i / 2), y = 0.3025 + row * 0.08786, x0 = cardL[col], c = cl[i % 6], n = (i < 9 ? '0' : '') + (i + 1);
      out.push(qR(k, last ? 0.5 : x0 + 0.2248, y, last ? 0.9158 : 0.4497, 0.0752, { rad: 28, col: '#1a1a22', bw: 1, bc: '#2b2b35' }),
        qL(k, n, x0 + 0.0315, y, 0.06, 2.77, { f: 'mon', b: true, col: '#8a8a96', ls: 6, wm: 'one' }), qL(k, '#', x0 + 0.091, y, 0.04, 3.88, { f: 'arc', b: false, col: c, wm: 'one' }), qL(k, tg, x0 + 0.118, y, 0.33, 3.88, { f: 'arc', b: false, col: '#ffffff', wm: 'one' }));
    });
    return tpl('pin', { k: 'solid', c1: '#0b0b10' }, [
      [qO(k, 0.98, 0.04, 0.9, { col: '#4a1219', col2: '#4a121900', gt: 'r', op: 60 }), qO(k, 0.0, 1.0, 0.8, { col: '#5a2a0e', col2: '#5a2a0e00', gt: 'r', op: 55 })],
      [qL(k, 'votremarque', 0.042, 0.037, 0.3, 3.7, { f: 'pop', b: true, col: '#ffffff', wm: 'one' }), qR(k, 0.876, 0.039, 0.164, 0.0199, { rad: 100, col: '#2a1511', bw: 1, bc: '#7a3318' }), qX(k, 'GUIDE CRÉATEUR', 0.876, 0.039, 0.14, 1.05, { f: 'mon', b: true, col: '#ff6a2c', ls: 12, wm: 'fit' })],
      [qL(k, '13 hashtags', 0.042, 0.115, 0.7, 7.82, { f: 'arc', b: false, col: '#ffffff', ol: 0.5, oc: '#ffffff', lh: 100, wm: 'one' }), qL(k, 'pour', 0.042, 0.164, 0.3, 7.82, { f: 'arc', b: false, col: '#ffffff', ol: 0.5, oc: '#ffffff', wm: 'one' }), qL(k, 'Reels.', 0.259, 0.164, 0.5, 7.82, { f: 'arc', b: false, col: '#ff6b2c', ol: 0.5, oc: '#ff6b2c', wm: 'one' })],
      [qL(k, 'Copiez ces', 0.042, 0.21, 0.14, 2.09, { f: 'mon', b: false, col: '#d8d8de', wm: 'one' }), qL(k, '13 hashtags', 0.1597, 0.21, 0.14, 2.09, { f: 'mon', b: true, col: '#ffffff', wm: 'one' }), qL(k, 'pour booster votre portée et passer sur la page Explorer.', 0.2955, 0.21, 0.67, 2.09, { f: 'mon', b: false, col: '#d8d8de', wm: 'one' })],
      [qL(k, 'TENDANCE DU JOUR', 0.042, 0.247, 0.25, 1.45, { f: 'mon', b: true, col: '#ff6a2c', ls: 15, wm: 'one' }), qR(k, 0.6, 0.247, 0.696, 0.0013, { col: '#2a2a31' })],
      out,
      [qR(k, 0.5, 0.927, 0.916, 0.0012, { col: '#23232a' }), qL(k, 'Enregistrez pour', 0.042, 0.944, 0.3, 2.25, { f: 'mon', b: true, col: '#ffffff', wm: 'one' }), qL(k, 'plus tard.', 0.248, 0.944, 0.2, 2.25, { f: 'mon', b: true, col: '#ff6b2c', wm: 'one' }),
       qL(k, 'VOTRESITE.COM / BLOG', 0.042, 0.963, 0.3, 1.1, { f: 'mon', b: true, col: '#9a9aa4', ls: 8, wm: 'one' }),
       qR(k, 0.865, 0.9556, 0.183, 0.0356, { rad: 100, col: '#f9622a', sh: true, shc: '#f9622a', sha: 50, shb: 40 }), qX(k, 'Lire la suite', 0.845, 0.9556, 0.12, 1.9, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qO(k, 0.94, 0.9556, 0.02, { col: '#ffffff', op: 25 }), k.I({ ic: 'arrow', x: 0.94, y: 0.9556, w: 0.011, col: '#ffffff' })]
    ]);
  };
  /* r21 — Gros titre avec ombre en mouvement (fond noir, texte blanc, sous-titre orange) */
  NT.ref_headline = function () {
    var k = K('yt_thumb');
    return tpl('yt_thumb', { k: 'solid', c1: '#0c0c0c', p: 'grid', pc: '#ffffff', po: 4 }, [
      [qX(k, 'MODIFIABLE', 0.5, 0.12, 0.2, 1.6, { f: 'mon', b: true, col: '#ffffff', ls: 30, wm: 'fit' })],
      [qX(k, 'NOUVEAUTÉ', 0.5, 0.46, 0.715, 34, { f: 'ant', b: false, col: '#ffffff', ls: 2, sty: 125, wm: 'fit' }), qR(k, 0.4, 0.46, 0.075, 0.4, { col: '#0c0c0c', op: 85, bl: 6, rot: 8 }), qR(k, 0.505, 0.5, 0.06, 0.36, { col: '#0c0c0c', op: 70, bl: 6, rot: 8 }), qR(k, 0.62, 0.46, 0.05, 0.36, { col: '#0c0c0c', op: 55, bl: 6, rot: 8 })],
      [qX(k, 'VOTRE PUBLICATION', 0.5, 0.697, 0.715, 9.6, { f: 'mon', b: true, col: '#f2a30f', wm: 'fit' })],
      [qX(k, 'TEXTE MODIFIABLE', 0.5, 0.857, 0.2, 2.1, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' }), qX(k, 'Tous les éléments', 0.5, 0.905, 0.2, 1.5, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), qX(k, 'peuvent être changés', 0.5, 0.936, 0.25, 1.5, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' })]
    ]);
  };
  /* r22 — Ruban « nouvelle publication » : deux rubans jaunes, l'un net, l'autre flou */
  NT.ref_newpost = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'solid', c1: '#000000' }, [
      [qR(k, 0.5, 0.56, 1.5, 0.085, { col: '#f6b91a', col2: '#e0a410', ga: 180, rot: 9 }),
       qX(k, 'NOUVEAU POST', 0.2, 0.52, 0.34, 4.6, { f: 'mon', b: true, col: '#111111', rot: 9, skx: -12, wm: 'fit' }), qX(k, 'NOUVEAU POST', 0.62, 0.595, 0.34, 4.6, { f: 'mon', b: true, col: '#111111', rot: 9, skx: -12, op: 70, wm: 'fit' })],
      [qR(k, 0.5, 0.62, 1.5, 0.12, { col: '#f0b312', col2: '#d99a08', ga: 180, rot: -5, bl: 5 }),
       qX(k, 'NOUVEAU POST', 0.14, 0.655, 0.34, 6, { f: 'mon', b: true, col: '#111111', rot: -5, skx: -12, bl: 5, wm: 'fit' }), qX(k, 'NOUVEAU POST', 0.52, 0.62, 0.34, 6, { f: 'mon', b: true, col: '#111111', rot: -5, skx: -12, bl: 5, wm: 'fit' }), qX(k, 'NOUVEAU POST', 0.95, 0.575, 0.34, 6, { f: 'mon', b: true, col: '#111111', rot: -5, skx: -12, bl: 5, wm: 'fit' })]
    ]);
  };
  /* r23 — Papier percé : feuille grise, trou noir déchiré, languettes blanches */
  NT.ref_paper_hole = function () {
    var k = K('a4'), hole = [[0.516, 0.155], [0.54, 0.175], [0.608, 0.185], [0.665, 0.205], [0.75, 0.2], [0.827, 0.205], [0.77, 0.225], [0.72, 0.25], [0.757, 0.32], [0.81, 0.323], [0.75, 0.34], [0.771, 0.39], [0.764, 0.46], [0.813, 0.575], [0.735, 0.59], [0.743, 0.64], [0.651, 0.7], [0.665, 0.74], [0.82, 0.752], [0.707, 0.76], [0.608, 0.765], [0.552, 0.79], [0.545, 0.885], [0.495, 0.87], [0.41, 0.88], [0.382, 0.865], [0.297, 0.83], [0.276, 0.79], [0.269, 0.745], [0.141, 0.74], [0.269, 0.735], [0.283, 0.68], [0.233, 0.545], [0.212, 0.535], [0.163, 0.525], [0.283, 0.495], [0.297, 0.42], [0.269, 0.4], [0.226, 0.39], [0.347, 0.38], [0.354, 0.31], [0.347, 0.26], [0.226, 0.245], [0.325, 0.247], [0.368, 0.235], [0.424, 0.243], [0.488, 0.28], [0.495, 0.225]];
    return tpl('a4', { k: 'solid', c1: '#e3e3e4' }, [
      [qO(k, 0.5, 0.45, 1.2, { col: '#f1f1f2', col2: '#f1f1f200', gt: 'r', op: 80 })],
      [qCurve(k, [0.37, 0.073], [0.45, 0.071], [0.54, 0.077], 0.0015, 0.003, { col: '#f7f7f7', sh: true }), qCurve(k, [0.125, 0.39], [0.16, 0.388], [0.19, 0.394], 0.0012, 0.0025, { col: '#f7f7f7', sh: true }), qCurve(k, [0.565, 0.88], [0.72, 0.89], [0.88, 0.888], 0.002, 0.0015, { col: '#f7f7f7', sh: true })],
      [qPA(k, jSub(hole, 7, 0.0045, 4), { col: '#0b0b0b', col2: '#262626', ga: 200, sh: true })],
      [qPA(k, [[0.22, 0.555], [0.275, 0.68], [0.23, 0.55]], { col: '#ffffff', col2: '#cfcfcf', ga: 120, sh: true }), qPA(k, [[0.225, 0.81], [0.262, 0.745], [0.39, 0.86]], { col: '#ffffff', col2: '#c9c9c9', ga: 140, sh: true }),
       qPA(k, [[0.56, 0.775], [0.665, 0.755], [0.82, 0.75], [0.7, 0.77]], { col: '#ffffff', col2: '#cbcbcb', ga: 100, sh: true }), qPA(k, [[0.735, 0.47], [0.77, 0.53], [0.74, 0.54]], { col: '#ffffff', col2: '#d0d0d0', ga: 100, sh: true }),
       qPA(k, [[0.4, 0.2], [0.49, 0.24], [0.45, 0.275]], { col: '#ffffff', col2: '#cfcfcf', ga: 140, sh: true })],
      [qX(k, 'VOTRE TEXTE ICI', 0.5, 0.5, 0.32, 5.4, { f: 'ant', b: false, col: '#ffffff', ls: 3, wm: 'fit' })]
    ]);
  };
  /* r24 — Liste de polices (story) : deux colonnes, noms jaunes sous chaque exemple */
  NT.ref_fonts_story = function () {
    var k = K('ig_story'), L = [['ADVENTURE', 'rac', 5.2, 0.208, 0.0, 'Racing Sans One'], ['ALIENS AND COWS', 'sec', 5.4, 0.289, 0.0, 'Saira Extra Condensed'], ['AILERONS', 'ato', 5.4, 0.377, 0.0, 'Antonio'], ['Omegle', 'bag', 6.0, 0.4625, 0.493, 'Bagel Fat One'],
      ['Notted', 'glk', 6.0, 0.55, 0.0, 'Gloock'], ['Unigeo', 'unb', 5.6, 0.654, 0.681, 'Unbounded'], ['Sceageus', 'sig', 6.0, 0.742, 0.775, 'Sigmar One'], ['RIVER DRIVE', 'rdi', 5.6, 0.844, 0.875, 'Rubik Distressed']],
      R = [['Taken by vultures', 'mol', 12, 0.207, 0.2417, 'Monsieur La Doulaise'], ['Creattion', 'mdh', 12, 0.2875, 0.321, 'Mr De Haviland'], ['Flatlion', 'her', 12, 0.375, 0.3975, 'Herr Von Muellerhoff'], ['Holiday', 'mea', 13, 0.4625, 0.0, 'Mea Culpa'],
      ['Jalliya', 'ali', 12, 0.554, 0.586, 'Allison'], ['Signatrue', 'mrs', 12, 0.658, 0.696, 'Mrs Saint Delafield'], ['The Great Wall', 'est', 12, 0.75, 0.784, 'Estonia'], ['Amsterdam', 'ims', 13, 0.848, 0.874, 'Imperial Script']], out = [];
    L.forEach(function (r) { out.push(qX(k, r[0], 0.25, r[3], 0.36, r[2], { f: r[1], b: false, col: '#ffffff', wm: 'fit' })); if (r[4]) out.push(qX(k, '(' + r[5] + ')', 0.25, r[4], 0.34, 1.4, { f: 'mon', b: false, col: '#e6e64f', wm: 'fit' })); });
    R.forEach(function (r) { out.push(qX(k, r[0], 0.75, r[3], 0.4, r[2], { f: r[1], b: false, col: '#ffffff', wm: 'fit' })); if (r[4]) out.push(qX(k, '(' + r[5] + ')', 0.75, r[4], 0.34, 1.4, { f: 'mon', b: false, col: '#e6e64f', wm: 'fit' })); });
    return tpl('ig_story', { k: 'lin', c1: '#8f9496', c2: '#0b0e0c', a: 180 }, [
      [qR(k, 0.5, 0.75, 1.1, 0.7, { col: '#0b0e0c00', col2: '#0b0e0c', ga: 180, op: 100 })],
      [qX(k, 'Mes', 0.33, 0.085, 0.12, 7, { f: 'mrd', b: false, col: '#e6e64f', wm: 'fit' }), qX(k, 'Polices', 0.52, 0.085, 0.25, 9, { f: 'pla', b: true, col: '#ffffff', wm: 'fit' }), qO(k, 0.665, 0.09, 0.07, { col: '#b3121f', bw: 3, bc: '#d63a44' }),
       qX(k, '(partie 3)', 0.5, 0.127, 0.14, 1.6, { f: 'mon', b: false, col: '#e6e64f', wm: 'fit' }), qR(k, 0.5, 0.116, 0.3, 0.0012, { col: '#ffffff' })],
      out,
      [qR(k, 0.5, 0.943, 0.2, 0.0012, { col: '#ffffff' }), qX(k, 'archivé par', 0.5, 0.962, 0.15, 1.3, { f: 'mon', b: false, col: '#ffffff', wm: 'fit' }), qX(k, '@votrecompte', 0.5, 0.978, 0.25, 1.8, { f: 'mon', b: true, col: '#ffffff', wm: 'fit' })]
    ]);
  };
  /* r25 — Signature : un nom en écriture manuscrite, trait de soulignement (à remplacer par votre propre nom) */
  NT.ref_signature = function () {
    var k = K('ig_sq');
    return tpl('ig_sq', { k: 'solid', c1: '#ffffff' }, [
      [qX(k, 'Votre Nom', 0.5, 0.48, 0.86, 22, { f: 'her', b: false, col: '#111111', rot: -6, wm: 'fit' })],
      [qCurve(k, [0.3, 0.66], [0.55, 0.62], [0.88, 0.63], 0.004, 0.002, { col: '#111111' }), qO(k, 0.24, 0.66, 0.006, { col: '#111111' })]
    ]);
  };
  /* V64 TPL END */
  function buildTpl(id) {
    if (NT[id]) return NT[id]();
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
    var o = { fm: S.fm, cw: S.cw, ch: S.ch, bg: bg, bgi: S.bgi, bgHas: !!S.bg.img, dc: S.dc, dcc: S.dcc, els: S.els, grid: S.grid, gl: S.gl || [] }, P = S.pg;
    if (P && P.list && (P.list.length > 1 || P.list[0].nm)) o.pg = { cur: P.cur, list: P.list.map(function (p, i) { return { id: p.id, nm: p.nm, json: i === P.cur ? '' : p.json }; }) };
    return JSON.stringify(o);
  }
  function fromSnap(json) {
    var o = JSON.parse(json), S = { fm: FM[o.fm] ? o.fm : 'ig_post', cw: clamp(o.cw, 200, 4000), ch: clamp(o.ch, 200, 4000), bg: bgClean(o.bg), bgi: o.bgi | 0, dc: DECS.indexOf(o.dc) >= 0 ? o.dc : 'none', dcc: hexOk(o.dcc, ''), els: [], grid: /^(none|thirds|grid|center)$/.test(o.grid) ? o.grid : 'none' };
    S.pg = pagesClean(o.pg); S.bgHas = !!o.bgHas; S.gl = Array.isArray(o.gl) ? o.gl.slice(0, 12).filter(function (g) { return g && (g.t === 'v' || g.t === 'h'); }).map(function (g) { return { t: g.t, p: clamp(g.p, 0, 1) }; }) : [];
    (o.els || []).forEach(function (e) {
      if (!e || !e.t) return;
      if (e.t === 'text') S.els.push(newText(cleanEl(e)));
      else if (e.t === 'shape') S.els.push(newShape(cleanEl(e)));
      else if (e.t === 'img') S.els.push(newImg(e.iid, cleanEl(e)));
      else if (e.t === 'icon' && ICON_LIB[e.ic]) S.els.push(newIcon(cleanEl(e)));
      else if (e.t === 'draw') S.els.push(newDraw(cleanEl(e)));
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
  /* ================================================================ PAGES (plusieurs pages dans une même création) */
  /* Chaque page garde son fond, son décor et ses éléments. Le format (taille) est commun à toutes les pages. */
  var MAXPAGES = 30;
  function pageObj(S) {
    var bg = {}; Object.keys(S.bg).forEach(function (k) { if (k !== 'img') bg[k] = S.bg[k]; });
    return { bg: bg, bgi: S.bgi, bgHas: !!S.bg.img, dc: S.dc, dcc: S.dcc, els: S.els };
  }
  var CRC_T = null;
  function crc32(u8) {
    var c, n, k, i;
    if (!CRC_T) { CRC_T = []; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
    c = 0xFFFFFFFF; for (i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  /* Fichier ZIP simple (sans compression, les images sont déjà compressées) : files = [{ name, data: Uint8Array }]. */
  function zipStore(files) {
    var parts = [], cen = [], off = 0;
    function head(n) { var b = new Uint8Array(n); return { b: b, v: new DataView(b.buffer) }; }
    files.forEach(function (f) {
      var nm = new Uint8Array(f.name.length), i, crc = crc32(f.data), h, ce;
      for (i = 0; i < f.name.length; i++) nm[i] = f.name.charCodeAt(i) & 127;
      h = head(30); h.v.setUint32(0, 0x04034b50, true); h.v.setUint16(4, 20, true); h.v.setUint16(10, 0, true); h.v.setUint16(12, 33, true);
      h.v.setUint32(14, crc, true); h.v.setUint32(18, f.data.length, true); h.v.setUint32(22, f.data.length, true); h.v.setUint16(26, nm.length, true);
      parts.push(h.b, nm, f.data);
      ce = head(46); ce.v.setUint32(0, 0x02014b50, true); ce.v.setUint16(4, 20, true); ce.v.setUint16(6, 20, true); ce.v.setUint16(14, 33, true);
      ce.v.setUint32(16, crc, true); ce.v.setUint32(20, f.data.length, true); ce.v.setUint32(24, f.data.length, true); ce.v.setUint16(28, nm.length, true); ce.v.setUint32(42, off, true);
      cen.push(ce.b, nm); off += 30 + nm.length + f.data.length;
    });
    var cs = 0; cen.forEach(function (x) { cs += x.length; });
    var e = head(22); e.v.setUint32(0, 0x06054b50, true); e.v.setUint16(8, files.length, true); e.v.setUint16(10, files.length, true); e.v.setUint32(12, cs, true); e.v.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [e.b]), { type: 'application/zip' });
  }
  function pagesDefault() { return { cur: 0, list: [{ id: 'p1', nm: '', json: '' }] }; }
  function pagesClean(raw) {
    var list = raw && Array.isArray(raw.list) ? raw.list.slice(0, MAXPAGES) : [], seen = {};
    list = list.map(function (p, i) {
      var id = String(p && p.id || '').replace(/[^a-z0-9_]/gi, '').slice(0, 24) || ('p' + (i + 1));
      while (seen[id]) id += 'x'; seen[id] = 1;
      return { id: id, nm: String(p && p.nm || '').slice(0, 40), json: typeof (p && p.json) === 'string' ? p.json : '' };
    });
    if (!list.length) return pagesDefault();
    return { cur: clamp(raw.cur | 0, 0, list.length - 1), list: list };
  }
  /* PDF de plusieurs pages : items = [{ jpeg: Uint8Array, w, h }] en pixels. */
  function pdfFromJpegs(items, dpi) {
    var enc = function (s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
    var parts = [], len = 0, offs = [], n = items.length, kids = [], i;
    function add(x) { var a = typeof x === 'string' ? enc(x) : x; parts.push(a); len += a.length; }
    function obj(k, body) { offs[k] = len; add(k + ' 0 obj\n' + body + '\nendobj\n'); }
    add('%PDF-1.4\n');
    for (i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    items.forEach(function (it, j) {
      var pg = 3 + j * 3, im = pg + 1, ct = pg + 2, w = (it.w * 72 / dpi).toFixed(2), h = (it.h * 72 / dpi).toFixed(2), cs = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im0 Do Q';
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>');
      offs[im] = len; add(im + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + it.w + ' /Height ' + it.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + it.jpeg.length + ' >>\nstream\n'); add(it.jpeg); add('\nendstream\nendobj\n');
      obj(ct, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
    });
    var total = 2 + n * 3, xref = len, x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (i = 1; i <= total; i++) x += ('0000000000' + offs[i]).slice(-10) + ' 00000 n \n';
    add(x + 'trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function pdfFromJpeg(jpeg, wpx, hpx, dpi) { return pdfFromJpegs([{ jpeg: jpeg, w: wpx, h: hpx }], dpi); }

  /* ================================================================ INTERFACE : styles, icônes, panneaux */
  function injectCss() {
    if (document.getElementById('cn-ds-css')) return;
    var s = document.createElement('style'); s.id = 'cn-ds-css';
    s.textContent =
      '.ds-bar{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}' +
      '.ds-ib{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--white);color:#28374f;border-radius:10px;padding:0 11px;min-height:38px;font:inherit;font-size:.76rem;font-weight:800;cursor:pointer}' +
      '.ds-ib:disabled{opacity:.4;cursor:default}.ds-ib.on{background:#14263f;border-color:#14263f;color:#fff}.ds-ib svg{width:16px;height:16px;flex:none}' +
      '.ds-stage{position:sticky;top:0;z-index:4;box-shadow:0 6px 10px -8px rgba(20,38,63,.35);background:var(--white);border:1px solid var(--line);border-radius:14px;padding:8px;margin:0 0 10px;display:flex;justify-content:center}' +
      '.ds-stage canvas{max-width:none;width:auto;height:auto;border-radius:6px;touch-action:none;background:#e8edf4;display:block}' +
      '.ds-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 10px;padding-bottom:2px;-webkit-overflow-scrolling:touch}' +
      '.ds-tabs button{flex:none;border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:8px 14px;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer;min-height:38px}' +
      '.ds-tabs button.on{background:#14263f;border-color:#14263f;color:#fff}' +
      '.ds-hbar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.ds-hbar .tb-mini{display:inline-flex;align-items:center;gap:6px}.ds-hbar svg{width:16px;height:16px}' +
      '.ds-hw{position:relative;min-width:0}.ds-hw>button:first-child{width:100%;height:100%}.ds-hw.is-hid>button:first-child{opacity:.32}' +
      '.ds-hw .ds-hx{position:absolute;top:3px;right:3px;width:30px;height:30px;min-height:30px;padding:0;border-radius:50%;border:2px solid #fff;background:#28374f;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;aspect-ratio:auto!important;box-shadow:0 1px 4px rgba(0,0,0,.35)}' +
      '.ds-hw.is-hid .ds-hx{background:#1d4f91}.ds-hw .ds-hx svg{width:15px;height:15px}' +
      '.ds-fonts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 8px;max-height:250px;overflow:auto;-webkit-overflow-scrolling:touch}' +
      '.ds-fonts button{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:10px;padding:9px 8px;font-size:1.02rem;cursor:pointer;min-height:44px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.ds-fonts button.on{border-color:#14263f;box-shadow:0 0 0 2px #14263f inset}' +
      '.ds-bgs{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:0 0 10px}' +
      '.ds-bgs button{border:2px solid var(--line);border-radius:10px;padding:0;overflow:hidden;cursor:pointer;aspect-ratio:1;background:#fff}' +
      '.ds-bgs button.on{border-color:#14263f}.ds-bgs canvas{width:100%;height:100%;display:block}' +
      '.ds-bgs.c4{grid-template-columns:repeat(4,1fr)}.ds-bgs.c4 button{aspect-ratio:4/5}' +
      '.ds-chips{position:relative;display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;margin:0 0 4px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}' +
      '.ds-chips button{flex:0 0 auto;border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:7px 13px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;min-height:36px;white-space:nowrap}' +
      '.ds-chips button.on{background:#14263f;border-color:#14263f;color:#fff}' +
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
      '.ds-pgs{display:grid;gap:8px;margin:8px 0}.ds-pg{display:flex;gap:10px;align-items:center;border:1px solid var(--line);background:var(--white);border-radius:12px;padding:8px}.ds-pg.on{border-color:#14263f;box-shadow:inset 0 0 0 2px #14263f}.ds-pgth{flex:none;border:0;padding:0;background:#e8edf4;border-radius:8px;cursor:pointer;width:84px;height:84px;display:flex;align-items:center;justify-content:center;overflow:hidden}.ds-pgth canvas{display:block;max-width:100%;max-height:100%}.ds-pgm{flex:1;min-width:0;display:grid;gap:6px}.ds-pgb{display:flex;gap:6px}' +
      '.ds-pgv{position:fixed;inset:0;z-index:100000;background:#14263f;overflow:auto;padding:12px 12px 48px;-webkit-overflow-scrolling:touch}.ds-pgvh{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#fff;margin-bottom:12px;position:sticky;top:0;background:#14263f;padding:6px 0;z-index:1}.ds-pgvl{display:grid;gap:18px;justify-items:center}.ds-pgv figure{margin:0;width:min(100%,520px);cursor:pointer}.ds-pgv canvas{width:100%;height:auto;display:block;border-radius:8px;background:#fff}.ds-pgv figcaption{color:#e8edf4;font-weight:700;font-size:.85rem;margin-top:6px;text-align:center}' +
      '.tb-val{font-weight:800;color:#4a5b73;margin-left:6px;font-variant-numeric:tabular-nums}' +
      '.ds-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.ds-lbl{display:block;font-size:.78rem;font-weight:800;color:#28374f;margin:2px 0 6px}' +
      '.ds-pals{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:0 0 10px}.ds-pals button{border:2px solid var(--line);border-radius:10px;aspect-ratio:1;cursor:pointer;padding:0;display:flex;overflow:hidden}.ds-pals i{flex:1;display:block}' +
      '.ds-phg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 8px}.ds-phg button{border:2px solid var(--line);border-radius:10px;padding:0;overflow:hidden;aspect-ratio:1;background:#e8edf4;cursor:pointer}.ds-phg img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.ds-top{position:sticky;top:0;z-index:4;background:var(--white);border:1px solid var(--line);border-radius:14px;padding:6px;margin:0 0 10px;box-shadow:0 6px 10px -8px rgba(20,38,63,.35)}' +
      '.ds-top .ds-bar{flex-wrap:nowrap;overflow-x:auto;margin:0 0 6px;padding-bottom:2px;-webkit-overflow-scrolling:touch;scrollbar-width:none}.ds-top .ds-bar::-webkit-scrollbar{display:none}' +
      '.ds-ib.ic{padding:0;width:38px;justify-content:center;flex:none}.ds-ib.ic svg{width:18px;height:18px}.ds-bar .ds-ib{flex:none}' +
      '.ds-sep{width:1px;background:var(--line);margin:4px 3px;flex:none}.ds-zl{font-size:.72rem;font-weight:800;min-width:48px;min-height:38px;text-align:center;align-self:center;color:#28374f;flex:none;font-variant-numeric:tabular-nums;background:none;border:1px solid transparent;border-radius:10px;padding:0 4px;cursor:pointer}.ds-zl:active{background:#e8edf4}' +
      '.ds-top.ds-full{position:fixed;left:0;right:0;top:0;height:var(--ds-fh,100vh);z-index:10000;margin:0;border:0;border-radius:0;padding:8px;display:flex;flex-direction:column;box-shadow:none;background:var(--white)}' +
      '.ds-top.ds-full .ds-stage{flex:1;min-height:0;display:flex}.ds-top.ds-full .ds-vp{flex:1;max-height:none;min-height:0;width:100%}.ds-top.ds-full .ds-vp canvas{margin:auto}.ds-top.ds-full .ds-vp.fit canvas{max-height:calc(var(--ds-fh,100vh) - 138px);max-width:100%}' +
      '.ds-top.ds-full .ds-qt{margin-top:8px}html.ds-fullpage,html.ds-fullpage body{overflow:hidden}' +
      '.ds-top .ds-stage{position:static;box-shadow:none;border:0;border-radius:0;padding:0;margin:0;background:none;display:block}' +
      '.ds-vp{overflow:auto;max-height:34vh;display:flex;border-radius:8px;background:#e8edf4;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}' +
      '.ds-vp canvas{margin:0 auto;flex:none}.ds-stage canvas{max-height:none}.ds-vp.fit canvas{max-width:100%;max-height:34vh}' +
      '.ds-qt{display:flex;align-items:center;gap:6px;margin-top:6px}.ds-qt[hidden]{display:none}' +
      '.ds-qt textarea{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:inherit;font-size:.9rem;line-height:1.3;resize:none;height:38px;max-height:84px;background:var(--white);color:var(--ink)}' +
      '.ds-qt .ds-ib{padding:0;width:38px;justify-content:center;flex:none}.mp-color2{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px}.mp-color2 .mp-color{flex:1 1 120px}.ds-hex{width:104px;height:36px;border:1px solid var(--line);border-radius:10px;padding:0 8px;background:var(--white);color:inherit;font:600 .78rem/1 ui-monospace,Menlo,monospace}.ds-hex:focus{outline:2px solid #1d4f91;outline-offset:1px}.ds-pip{width:auto;padding:0 10px;font-size:.74rem}.ds-rl{font-size:.7rem;font-weight:700;opacity:.7;margin:2px 0 6px}.ds-pp{margin:0 0 10px}.ds-pp summary{cursor:pointer;font-size:.78rem;font-weight:700;padding:6px 0}.ds-qt input[type=color]{width:38px;height:38px;border:1px solid var(--line);border-radius:10px;padding:2px;background:var(--white);flex:none}' +
      '.ds-hint{display:flex;align-items:center;gap:8px;margin-top:6px;background:#14263f;color:#fff;border-radius:10px;padding:7px 10px;font-size:.76rem;font-weight:700}.ds-hint[hidden]{display:none}.ds-hint span{flex:1}.ds-hint button{border:1px solid rgba(255,255,255,.5);background:none;color:#fff;border-radius:8px;padding:5px 10px;font:inherit;font-size:.74rem;font-weight:800;cursor:pointer}' +
      '.ds-tabs button.tb{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:62px;padding:7px 8px;border-radius:12px;font-size:.66rem;line-height:1.1}.ds-tabs button.tb svg{width:20px;height:20px}' +
      '.ds-tabs{gap:4px}.ds-tabs button.tb.on{background:#14263f;color:#fff;border-color:#14263f}' +
      '.ds-shp{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:0 0 10px}.ds-shp button{border:1px solid var(--line);background:var(--white);border-radius:10px;aspect-ratio:1;padding:6px;cursor:pointer;display:flex;align-items:center;justify-content:center}.ds-shp canvas{width:100%;height:100%;display:block}.ds-shp button.on{border-color:#14263f;box-shadow:0 0 0 2px #14263f inset}' +
      '.ds-hs .tb-seg{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:6px;scrollbar-width:thin}.ds-hs .tb-seg button{flex:0 0 auto;white-space:nowrap}.ds-icg{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:0 0 10px}.ds-icg button{border:1px solid var(--line);background:var(--white);color:#28374f;border-radius:10px;aspect-ratio:1;padding:8px;cursor:pointer;display:flex;align-items:center;justify-content:center}.ds-icg svg{width:100%;height:100%;display:block}' +
      '.ds-stk{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 10px}.ds-stk button{border:1px solid var(--line);background:#e8edf4;border-radius:10px;padding:0;cursor:pointer;overflow:hidden}.ds-stk canvas{width:100%;height:auto;display:block}' +
      '.ds-lay{position:relative}.ds-lay .hd{border:none;background:none;color:#8794a8;width:26px;height:34px;display:inline-flex;align-items:center;justify-content:center;cursor:grab;touch-action:none;padding:0;flex:none}.ds-lay .hd svg{width:16px;height:16px}' +
      '.ds-lay input.ck{width:20px;height:20px;flex:none;accent-color:#14263f}.ds-lay.dt{box-shadow:0 -3px 0 #1d4f91}.ds-lay.db{box-shadow:0 3px 0 #1d4f91}.ds-lay.dragging{opacity:.55}' +
      '.ds-lay .gt{font-size:.62rem;font-weight:800;color:#fff;background:#4a5b73;border-radius:6px;padding:1px 5px;flex:none}.ds-lay input.rn{flex:1;min-width:0;border:1px solid #1d4f91;border-radius:8px;padding:6px 8px;font:inherit;font-size:.84rem}' +
      '.ds-mini{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0 0 10px}.ds-mini button{border:1px solid var(--line);background:var(--white);color:#28374f;border-radius:10px;min-height:40px;display:flex;align-items:center;justify-content:center;gap:5px;font:inherit;font-size:.7rem;font-weight:800;cursor:pointer;padding:4px}.ds-mini button svg{width:17px;height:17px;flex:none}.ds-mini button:disabled{opacity:.4;cursor:default}' +
      '.ds-mini.c3{grid-template-columns:repeat(3,1fr)}.ds-mini.c6{grid-template-columns:repeat(6,1fr)}' +
      '.ds-badge{display:inline-block;font-size:.62rem;font-weight:800;border-radius:999px;padding:2px 7px;background:#14263f;color:#fff;margin-left:6px;vertical-align:middle}.ds-badge.pr{background:#14263f;color:#fff}' +
      '.ds-tpls button{position:relative}.ds-tpls .pm{position:absolute;top:10px;right:10px;display:inline-flex;align-items:center;gap:3px;font-size:.62rem;font-weight:800;border-radius:999px;padding:2px 7px;background:#14263f;color:#fff}.ds-tpls .pm svg{width:11px;height:11px}.ds-tpls .pm.ok{background:#e8edf4;color:#14263f}' +
      '.ds-prevrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px}.ds-prevrow img{width:52px;height:52px;object-fit:cover;border-radius:8px;background:#e8edf4}.ds-dlg{position:fixed;left:0;top:0;right:0;bottom:0;z-index:10001;background:rgba(20,38,63,.55);display:flex;align-items:center;justify-content:center;padding:16px}.ds-dlgc{background:#fff;color:#14263f;border-radius:16px;max-width:380px;width:100%;max-height:92vh;overflow:auto;padding:14px;box-shadow:0 12px 40px rgba(20,38,63,.35)}.ds-dlgc img{display:block;width:100%;max-height:46vh;object-fit:contain;border-radius:10px;background:#e8edf4;margin:0 0 10px}.ds-dlgc h4{margin:0 0 6px;font-size:1rem}' +
      '.ds-wrap{display:block}@media (min-width:1000px){.ds-wrap{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:14px;align-items:start}.ds-wrap .ds-vp{max-height:68vh}.ds-vp.fit canvas{max-height:68vh}.ds-wrap .ds-tabs{flex-wrap:wrap;overflow:visible}.ds-wrap .ds-top{top:0}}' +
      '.ds-grid button svg{width:17px;height:17px;vertical-align:-4px;margin-right:4px}.ds-grid button{display:flex;align-items:center;justify-content:center;gap:2px}' +
      '.ds-mini button.on{background:#14263f;border-color:#14263f;color:#fff}.ds-mini.c8{grid-template-columns:repeat(8,1fr)}.ds-mini.c8 button{min-height:38px;padding:2px}.ds-mini label.tb-file{display:flex;align-items:center;justify-content:center;margin:0;min-height:40px;border-radius:10px;font-size:.7rem;text-align:center;padding:4px}' +
      '.ds-icg button.on{border-color:#14263f;box-shadow:0 0 0 2px #14263f inset}#ds-cv:focus{outline:none}#ds-cv:focus-visible{outline:2px solid #1d4f91;outline-offset:2px}' +
      '.ds-lay .nm{min-width:0}.ds-lay .nm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ds-lay .sm{width:30px}' +
      '.ds-note{font-size:.76rem;color:#4a5b73;margin:0 0 10px;line-height:1.35}';
    document.head.appendChild(s);
  }
  var ICONS = {
    pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.6 9.6 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.9M6.5 7.5A16 16 0 002 12s4 7 10 7c1.6 0 3-.4 4.3-1"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.5-2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    pages: '<rect x="8" y="3" width="12" height="15" rx="2"/><path d="M4 7v12a2 2 0 002 2h11"/>', plus: '<path d="M12 5v14M5 12h14"/>', text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
    shape: '<rect x="4" y="4" width="10" height="10" rx="1"/><circle cx="15" cy="15" r="5"/>', folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
    save: '<path d="M5 3h11l4 4v13a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>', grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    zoomin: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M11 8v6M8 11h6"/>', zoomout: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M8 11h6"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', full: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>', unfull: '<path d="M20 10h-6V4M4 14h6v6M14 10l7-7M3 21l7-7"/>',
    hand: '<path d="M8 12V6.5a1.5 1.5 0 013 0V11M11 10.5V4.5a1.5 1.5 0 013 0V11M14 11V6.5a1.5 1.5 0 013 0v7c0 4-2.5 6.5-6 6.5-2.6 0-4-1.2-5.3-3.2L4 13.5a1.5 1.5 0 012.5-1.5L8 14"/>', magnet: '<path d="M5 3v8a7 7 0 0014 0V3h-4v8a3 3 0 01-6 0V3z"/><path d="M5 7h4M15 7h4"/>',
    ruler: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5M3 17l9 5 9-5"/>', wand: '<path d="M5 19L16 8M14 4l1 2.5 2.5 1-2.5 1L14 11l-1-2.5-2.5-1 2.5-1zM19 13l.6 1.4L21 15l-1.4.6L19 17l-.6-1.4L17 15l1.4-.6z"/>',
    brush: '<path d="M4 20c2.5 0 4-1 4-3a2.5 2.5 0 00-2.5-2.5C3.5 14.5 3 17 4 20zM8.5 15.5L19 5l1.5 1.5L10 17z"/>', eraser: '<path d="M4 16l8-8 6 6-5 5H8zM11 19h9"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    sliders: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>', tpl: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
    resize: '<path d="M4 9V4h5M20 15v5h-5M4 4l7 7M20 20l-7-7"/>', sticker: '<path d="M12 3l2.5 5.5L20 9.3l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.8z"/>', cursor: '<path d="M5 3l14 7-6 2-2 6z"/>', check: '<path d="M5 12l5 5L20 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    group: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M11 7h2a2 2 0 012 2v2M13 17h-2a2 2 0 01-2-2v-2"/>', ungroup: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
    alL: '<path d="M4 3v18M8 7h12M8 14h8"/>', alC: '<path d="M12 3v18M6 7h12M8 14h8"/>', alR: '<path d="M20 3v18M4 7h12M8 14h8"/>', alT: '<path d="M3 4h18M7 8v12M14 8v8"/>', alM: '<path d="M3 12h18M7 6v12M14 8v8"/>', alB: '<path d="M3 20h18M7 4v12M14 8v8"/>',
    dH: '<path d="M4 4v16M20 4v16M10 8h4v8h-4z"/>', dV: '<path d="M4 4h16M4 20h16M8 10v4h8v-4z"/>', drag: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>', crop: '<path d="M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14"/>', undo2: '<path d="M3 10h11a5 5 0 010 10H9M3 10l4-4M3 10l4 4"/>',
    framei: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 17l-5-5-9 8"/>', grid2: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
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
  /* ---- Couleurs : saisie HEX / RGB, couleurs récentes (gardées sur le téléphone), palettes professionnelles, pipette */
  var PRO_PALS = [['Ocean', ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8']], ['Sunset', ['#370617', '#d00000', '#f48c06', '#ffba08', '#ffe8a3']], ['Forest', ['#081c15', '#2d6a4f', '#52b788', '#b7e4c7', '#f1faee']],
    ['Royal', ['#10002b', '#5a189a', '#9d4edd', '#e0aaff', '#f8edeb']], ['Candy', ['#ff006e', '#fb5607', '#ffbe0b', '#3a86ff', '#8338ec']], ['Mono', ['#0b0c10', '#1f2833', '#45a29e', '#c5c6c7', '#ffffff']],
    ['Earth', ['#3d2b1f', '#8c5a3c', '#c8a27a', '#e9d8c4', '#faf3e8']], ['Neon', ['#08f7fe', '#fe53bb', '#f5d300', '#09fbd3', '#240046']]];
  var RECENT = (function () { try { var a = JSON.parse(localStorage.getItem('cn_ds_recent') || '[]'); return Array.isArray(a) ? a.filter(function (c) { return /^#[0-9a-f]{6}$/i.test(c); }).slice(0, 12) : []; } catch (e) { return []; } })();
  function rememberCol(c) {
    c = String(c || '').toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(c)) return;
    RECENT = [c].concat(RECENT.filter(function (x) { return x !== c; })).slice(0, 12);
    try { localStorage.setItem('cn_ds_recent', JSON.stringify(RECENT)); } catch (e) { /* stockage indisponible : l'historique reste seulement pour cette séance */ }
  }
  // Accepte #1d4f91, 1d4f91, #14f, rgb(29,79,145), 29,79,145 ou 29 79 145 ; renvoie #rrggbb, ou '' si la saisie n'est pas une couleur.
  function parseColor(txt) {
    var t = String(txt || '').trim().toLowerCase(), m;
    if ((m = /^#?([0-9a-f]{3})$/.exec(t))) return '#' + m[1].split('').map(function (c) { return c + c; }).join('');
    if ((m = /^#?([0-9a-f]{6})$/.exec(t))) return '#' + m[1];
    if ((m = /^(?:rgb\(\s*)?(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/.exec(t))) {
      var n = [+m[1], +m[2], +m[3]]; if (n.every(function (v) { return v <= 255; })) return '#' + n.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('');
    }
    return '';
  }
  function swatchRow(attr, cur, cols) {
    return '<div class="tb-sw">' + cols.map(function (c) { return '<button type="button" ' + attr + '="' + c + '" class="' + (String(cur).toLowerCase() === c ? 'on' : '') + '" style="background:' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div>';
  }
  function swatches(attr, cur) {
    var cols = ['#ffffff', '#111111', '#f2c94c', '#e63946', '#ff7b54', '#2f9e44', '#00b8a9', '#1d4f91', '#8338ec', '#ff4d8d', '#d4a373', '#14263f'];
    return swatchRow(attr, cur, cols) + (RECENT.length ? '<div class="ds-rl">' + esc(tr('s_recent')) + '</div>' + swatchRow(attr, cur, RECENT) : '') +
      '<details class="ds-pp"><summary>' + esc(tr('s_pals')) + '</summary>' + PRO_PALS.map(function (p) { return '<div class="ds-rl">' + esc(p[0]) + '</div>' + swatchRow(attr, cur, p[1]); }).join('') + '</details>';
  }
  function colorInput(k, lab, val) {
    var pip = typeof window !== 'undefined' && window.EyeDropper ? '<button type="button" class="ds-ib ds-pip" data-kpip="' + k + '">' + esc(tr('s_pipette')) + '</button>' : '';
    return '<div class="mp-color2"><label class="mp-color"><input type="color" data-kc="' + k + '" value="' + val + '"><span>' + esc(tr(lab)) + '</span></label>' +
      '<input type="text" class="ds-hex" data-kch="' + k + '" value="' + esc(String(val).toLowerCase()) + '" maxlength="22" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="' + esc(tr('s_hex')) + '" placeholder="#rrggbb">' + pip + '</div>';
  }
  function check(k, lab, on) { return '<label class="tb-chk"><input type="checkbox" data-kb="' + k + '"' + (on ? ' checked' : '') + '> ' + esc(tr(lab)) + '</label>'; }
  /* V64 MASQUER START — l'administrateur masque (pour tous) les modèles, fonds et polices intégrés qui ne lui plaisent pas.
     Les éléments masqués ne sont plus proposés ; les affiches déjà créées qui les utilisent s'affichent normalement. */
  var HID = { tpl: {}, bg: {}, font: {} }, HID_ADMIN = false, HID_CLEAN = false, HID_AT = 0, HID_BGK = {};
  var HID_PROT = { tpl: { blank: 1 }, bg: {}, font: { mon: 1, ant: 1 } };
  function hidToSet(a) { var o = {}; (Array.isArray(a) ? a : []).forEach(function (x) { if (typeof x === 'string' && x.length < 49) o[x] = 1; }); return o; }
  function hidApply(h) { h = h || {}; HID = { tpl: hidToSet(h.tpl), bg: hidToSet(h.bg), font: hidToSet(h.font) }; }
  function hidList() { return { tpl: Object.keys(HID.tpl), bg: Object.keys(HID.bg), font: Object.keys(HID.font) }; }
  function hidStore() { try { localStorage.setItem('cn_ds_hidden', JSON.stringify(hidList())); } catch (e) { /* ignore */ } }
  try { var hs0 = JSON.parse(localStorage.getItem('cn_ds_hidden') || 'null'); if (hs0) hidApply(hs0); } catch (e) { /* ignore */ }
  function isHid(kind, id) { return !!HID[kind][id]; }
  /* Visible pour l'utilisateur ? L'administrateur en mode « nettoyage » voit tout (les masqués sont grisés). */
  function hidShow(kind, id) { return !HID[kind][id] || (HID_ADMIN && HID_CLEAN); }
  /* Clé stable d'un fond intégré : empreinte de sa définition (ne change pas si on ajoute d'autres fonds avant lui). */
  function bgKeyOf(it) {
    var b = bgClean(it), keys = Object.keys(b).sort(), str = keys.map(function (k) { return k + '=' + b[k]; }).join('|'), h = 2166136261, i;
    if (HID_BGK[str]) return HID_BGK[str];
    for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return (HID_BGK[str] = 'b' + h.toString(36));
  }
  function hidBar(kind) {
    if (!HID_ADMIN) return '';
    var n = Object.keys(HID[kind]).length;
    return '<div class="ds-hbar"><button type="button" data-hidmode="1" class="tb-mini' + (HID_CLEAN ? '' : ' alt') + '" aria-pressed="' + HID_CLEAN + '">' + ic('eyeoff') + esc(tr(HID_CLEAN ? 'hid_on' : 'hid_off')) + '</button>' +
      (HID_CLEAN && n ? '<button type="button" class="tb-mini alt" data-hidreset="' + kind + '">' + ic('undo') + esc(tr('hid_reset')) + '</button>' : '') + '</div>' +
      (HID_CLEAN ? '<p class="ds-note">' + esc(tr('hid_note_' + kind)) + ' ' + esc(tr('hid_cnt', n)) + '</p>' : '');
  }
  /* En mode nettoyage : entoure l'élément d'un petit bouton « masquer » (ou « remettre » s'il est déjà masqué). */
  function hidWrap(kind, id, inner) {
    if (!(HID_ADMIN && HID_CLEAN) || HID_PROT[kind][id]) return inner;
    var h = isHid(kind, id);
    return '<div class="ds-hw' + (h ? ' is-hid' : '') + '">' + inner + '<button type="button" class="ds-hx" data-hidx="' + kind + ':' + esc(id) + '" aria-label="' + esc(tr(h ? 'hid_back' : 'hid_hide')) + '" title="' + esc(tr(h ? 'hid_back' : 'hid_hide')) + '">' + ic(h ? 'undo' : 'eyeoff') + '</button></div>';
  }
  /* V64 MASQUER END */
  function fontPickerHtml(el, cat) {
    var list = FONTS.filter(function (f) { return f.c === cat && (hidShow('font', f.id) || f.id === el.f); });
    return hidBar('font') + '<div class="tb-seg sm" role="group">' + DXC.map(function (c) { return '<button type="button" data-fcat="' + c + '" class="' + (c === cat ? 'on' : '') + '" aria-pressed="' + (c === cat) + '">' + esc(tr('c_' + c)) + '</button>'; }).join('') + '</div>' +
      '<div class="ds-fonts" role="listbox" aria-label="' + esc(tr('s_font')) + '">' + list.map(function (f) {
        return hidWrap('font', f.id, '<button type="button" role="option" data-font="' + f.id + '" class="' + (f.id === el.f ? 'on' : '') + '" aria-selected="' + (f.id === el.f) + '" style="font-family:\'' + f.fam + '\',' + f.fb + ';font-weight:' + fontWeight(f, true) + '">' + esc(f.n) + '</button>');
      }).join('') + '</div><p class="ds-note" data-fnote hidden>' + esc(tr('s_online')) + '</p>';
  }
  function bgSame(b, item) {
    var a = bgClean(item), k; if (b.img) return false;
    for (k in a) if (k !== 'img' && a[k] !== b[k]) return false;
    return true;
  }
  function bgPanelHtml(S, ph, bgCat) {
    var b = S.bg, kinds = ['solid', 'lin', 'rad', 'mesh'], cat = BGLIB[bgCat] ? bgCat : 'gr', list = BGLIB[cat];
    ph = ph || { mode: 'bg' };
    var head = '<label class="tb-file"><input type="file" data-bgph accept="image/*">' + esc(tr('s_photo_pick')) + '</label>' +
      (b.img ? '<div class="tb-card"><h4>' + esc(tr('s_photo')) + '</h4>' + slider('bg.ov', 's_dark', 0, 85, 1, b.ov) + slider('bg.z', 's_zoom', 100, 250, 1, b.z) + '<button type="button" class="tb-mini alt" data-bgrm="1">' + esc(tr('s_photo_rm')) + '</button></div>' : '');
    var chips = '<div class="ds-chips" role="tablist" aria-label="' + esc(tr('s_bgcats')) + '">' + BGCATS.map(function (c) {
      return '<button type="button" role="tab" data-bgcat="' + c + '" class="' + (c === cat ? 'on' : '') + '" aria-selected="' + (c === cat) + '">' + esc(tr('bc_' + c)) + '</button>';
    }).join('') + '</div>';
    var vis = list.map(function (it, i) { return { it: it, i: i, k: bgKeyOf(it) }; }).filter(function (o) { return hidShow('bg', o.k) || bgSame(b, o.it); });
    var gal = hidBar('bg') + '<p class="ds-note">' + esc(tr('bg_cnt', vis.length)) + '</p><div class="ds-bgs c4">' + vis.map(function (o) {
      return hidWrap('bg', o.k, '<button type="button" data-bgl="' + cat + ':' + o.i + '" class="' + (bgSame(b, o.it) ? 'on' : '') + '" aria-label="' + esc(tr('bc_' + cat) + ' ' + (o.i + 1)) + '"><canvas width="96" height="120" data-bglt="' + cat + ':' + o.i + '"></canvas></button>');
    }).join('') + '</div>';
    var photos = cat !== 'ph' ? '' :
      '<div class="tb-card"><h4>' + esc(tr('s_photos')) + '</h4><p class="ds-note">' + esc(tr('bg_ph_note')) + '</p><div class="tb-add"><input id="ds-phq" class="text-input" type="search" maxlength="60" autocomplete="off" placeholder="' + esc(tr('s_ph_ph')) + '"><button type="button" class="tb-mini" data-ph="go">' + esc(tr('s_ph_go')) + '</button></div>' +
      '<div class="ds-tags">' + PH_CHIPS.map(function (c) { return '<button type="button" data-ph="chip" data-q="' + esc(c[1]) + '">' + esc(tr(c[0])) + '</button>'; }).join('') + '</div>' +
      seg(['bg', 'img'], ph.mode, 'data-ph="mode" data-v', function (v) { return tr(v === 'bg' ? 's_ph_asbg' : 's_ph_asimg'); }) +
      '<p class="ds-note" id="ds-phmsg" aria-live="polite"></p><div class="ds-phg" id="ds-phres"></div><p class="ds-note">' + esc(tr('s_ph_note')) + '</p></div>';
    var custom = '<div class="tb-card"><h4>' + esc(tr('s_custom_bg')) + '</h4>' +
      (b.sc !== 'none' ? '<p class="ds-note"><b>' + esc(tr('sc_' + b.sc)) + '</b> · ' + esc(tr('s_scene_hint')) + '</p><label class="ds-lbl">' + esc(tr('s_pal')) + '</label><div class="ds-pals">' + PALS.map(function (pl, i) { return '<button type="button" data-bgpal="' + i + '" aria-label="' + esc(tr('pal_' + pl[0])) + '" title="' + esc(tr('pal_' + pl[0])) + '"><i style="background:' + pl[1] + '"></i><i style="background:' + pl[2] + '"></i><i style="background:' + pl[3] + '"></i></button>'; }).join('') + '</div>' +
        '<div class="ds-tags"><button type="button" data-bgvar="1">' + esc(tr('s_variant')) + '</button><button type="button" data-bgsc="none">' + esc(tr('s_scene_off')) + '</button></div>' : '') +
      seg(kinds, b.k, 'data-bgk', function (v) { return tr('k_' + v); }) +
      '<div class="ds-two">' + colorInput('bg.c1', 's_col1', b.c1) + (b.k !== 'solid' ? colorInput('bg.c2', 's_col2', b.c2) : '') + '</div>' +
      (b.k === 'mesh' || b.sc !== 'none' ? colorInput('bg.c3', 's_col3', b.c3) : '') + (b.k === 'lin' ? slider('bg.a', 's_angle', 0, 360, 5, b.a) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_tex')) + '</h4>' + seg(TEXS, b.tx, 'data-bgtx', function (v) { return tr('x_' + v); }) + (b.tx !== 'none' ? slider('bg.ti', 's_int', 0, 100, 1, b.ti) : '') + '</div>' +
      (b.tx === 'torn' ? tornCard(b) : '') +
      '<div class="tb-card"><h4>' + esc(tr('s_pat')) + '</h4>' + seg(PATS, b.p, 'data-bgpat', function (v) { return tr('p_' + v); }) +
      (b.p !== 'none' ? '<div class="ds-two">' + colorInput('bg.pc', 's_pat_col', b.pc) + '</div>' + slider('bg.po', 's_int', 1, 30, 1, b.po) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_fx')) + '</h4>' + seg(FXS, b.fx, 'data-bgfx', function (v) { return tr('f_' + v); }) + (b.fx !== 'none' ? colorInput('bg.fxc', 's_fx_col', b.fxc) + slider('bg.fxo', 's_int', 1, 100, 1, b.fxo) : '') + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_decor')) + '</h4>' + seg(DECS, S.dc, 'data-dc', function (v) { return tr('d_' + v); }) + (S.dc !== 'none' ? colorInput('dcc', 's_decor_col', S.dcc || '#ffffff') : '') + '</div>';
    return head + chips + gal + photos + custom;
  }
  /* Papier déchiré : chaque face se règle seule (surface principale, intérieur, face opposée, bord), plus forme, position, orientation. */
  function tornCard(b) {
    return '<div class="tb-card"><h4>' + esc(tr('s_torn')) + '</h4>' +
      '<div class="ds-two">' + colorInput('bg.c1', 's_t_main', b.c1) + colorInput('bg.c2', 's_t_inner', b.c2) + '</div>' +
      '<div class="ds-two">' + colorInput('bg.tb', 's_t_back', b.tb) + colorInput('bg.tc', 's_t_fibre', b.tc) + '</div>' +
      slider('bg.tf', 's_t_flap', 0, 100, 1, b.tf) + slider('bg.tt', 's_t_trans', 0, 90, 1, b.tt) +
      '<label class="ds-lbl">' + esc(tr('s_t_shape')) + '</label>' + seg(TORN_SHAPES, b.tsh, 'data-bgtsh', function (v) { return tr('s_tsh_' + v); }) +
      slider('bg.tp', 's_t_pos', 8, 92, 1, b.tp) + slider('bg.tr', 's_t_rough', 0, 100, 1, b.tr) + slider('bg.to', 's_t_orient', 0, 355, 5, b.to, { unit: '°' }) + '</div>';
  }
  function fmtPanelHtml(S, qual) {
    var groups = {}, order = [];
    FORMATS.forEach(function (f) { var g = f[1] || tr('g_print'); if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(f); });
    var sel = '<select class="text-input" data-fm aria-label="' + esc(tr('s_format')) + '">' + order.map(function (g) {
      return '<optgroup label="' + esc(g) + '">' + groups[g].map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === S.fm ? ' selected' : '') + '>' + esc(tr(f[2]) + (f[3] ? ' · ' + f[3] + '×' + f[4] : '')) + '</option>'; }).join('') + '</optgroup>';
    }).join('') + '</select>';
    var d = dims(S), orient = d[0] === d[1] ? 'sq' : d[0] < d[1] ? 'port' : 'land', gl = S.gl || [];
    return '<div class="mp-field"><label>' + esc(tr('s_format')) + '</label>' + sel + '<p class="ds-note">' + esc(tr('s_dims', d[0], d[1])) + '</p></div>' +
      '<div class="mp-field"><label>' + esc(tr('s_orient')) + '</label>' + seg(['port', 'land', 'sq'], orient, 'data-orient', function (v) { return tr('o_' + v); }) + '</div>' +
      '<div class="mp-field"><label>' + esc(tr('s_custom_dim')) + '</label><div class="ds-two"><input class="text-input" type="number" inputmode="numeric" min="200" max="4000" data-cw aria-label="' + esc(tr('s_w')) + '" value="' + d[0] + '"><input class="text-input" type="number" inputmode="numeric" min="200" max="4000" data-ch aria-label="' + esc(tr('s_h')) + '" value="' + d[1] + '"></div></div>' +
      '<div class="mp-field"><label>' + esc(tr('s_guides')) + '</label>' + seg(['none', 'thirds', 'grid', 'center'], S.grid, 'data-grid', function (v) { return tr('gd_' + v); }) + '</div>' +
      '<div class="tb-card"><h4>' + esc(tr('g_guides')) + '</h4><div class="ds-mini c3"><button type="button" data-gl="v">' + ic('plus') + esc(tr('g_add_v')) + '</button><button type="button" data-gl="h">' + ic('plus') + esc(tr('g_add_h')) + '</button><button type="button" data-gl="clear"' + (gl.length ? '' : ' disabled') + '>' + ic('close') + esc(tr('g_clear')) + '</button></div>' +
      gl.map(function (g, i) { return '<div class="ds-two"><label class="ds-lbl">' + (g.t === 'v' ? esc(tr('g_add_v')) : esc(tr('g_add_h'))) + ' (%)</label><div class="tb-add"><input class="text-input" type="number" inputmode="decimal" min="0" max="100" step="0.5" data-glp="' + i + '" value="' + Math.round(g.p * 1000) / 10 + '"><button type="button" class="tb-mini alt" data-gl="rm" data-i="' + i + '" aria-label="' + esc(tr('l_del')) + '">' + ic('trash') + '</button></div></div>'; }).join('') +
      '<p class="ds-note">' + esc(tr('g_note')) + '</p></div>' +
      '<div class="mp-field"><label>' + esc(tr('s_quality')) + '</label>' + seg(['1', '2'], String(qual || 2), 'data-qual', function (v) { return tr(v === '2' ? 'q_hi' : 'q_std'); }) + '<p class="ds-note">' + esc(tr('q_note')) + '</p></div>';
  }
  /* V64 TITRES START — « titres prêts » : combinaisons d'écritures (cadres, bandeaux, barres, étiquettes) inspirées de tes images.
     Chaque titre est un groupe de textes et de formes ; tout reste modifiable (texte, police, couleur, taille). Polices hébergées chez nous. */
  var TTW = '#ffffff', TTA = '#f6b319', TTD = '#14110a', TTG = '#a9afb8';
  function ttT(s, x, y, w, a, o) { return ['t', s, x, y, w, a, o || {}]; }
  function ttR(x, y, w, h, o) { return ['r', x, y, w, h, o || {}]; }
  function ttF(x, y, w, h, o) { return ['f', x, y, w, h, o || {}]; }
  function ttCorner(x, y, len, dx, dy, col, th) { return [ttR(x + dx * len / 2, y, len, th, { col: col }), ttR(x, y + dy * len / 2, th, len, { col: col })]; }
  var TT = {
    motion: { a: 0.36, it: [ttF(0.5, 0.18, 0.96, 0.3, { col: TTW, bw: 1.4 }), ttT('MOTION', 0.46, 0.18, 0.62, 0.17, { col: TTW, ls: 2 }), ttT('designer', 0.84, 0.3, 0.2, 0.045, { b: false, col: '#b98a3c' }), ttR(0.95, 0.045, 0.02, 0.02, { col: TTW })] },
    imagination: { a: 0.26, it: [ttT('IMAGINATION', 0.5, 0.1, 0.84, 0.12, { col: TTW, ls: 5 }), ttT('rules the world', 0.5, 0.21, 0.5, 0.045, { b: false, col: TTW, ls: 30 })] },
    minimal: { a: 0.3, it: [ttT('MINIMAL', 0.5, 0.15, 0.96, 0.26, { col: TTA, ls: 4 }), ttR(0.5, 0.15, 1, 0.055, { col: '#14181f' }), ttT('ANIMATED TITLES', 0.5, 0.15, 0.62, 0.035, { b: false, col: TTW, ls: 30 })] },
    follow: { a: 0.27, it: [ttT('FOLLOW\nYOUR', 0.27, 0.13, 0.5, 0.12, { i: true, col: TTW, lh: 88 }), ttR(0.5, 0.135, 0.012, 0.24, { col: TTA, rot: 18 }), ttT('HEART', 0.73, 0.18, 0.46, 0.15, { i: true, ho: true, ol: 2, col: TTA })] },
    modern: { a: 0.3, it: [ttT('MODERN', 0.5, 0.08, 0.66, 0.115, { col: TTW }), ttF(0.5, 0.215, 0.78, 0.09, { col: TTG, bw: 1 }), ttT('DESIGN', 0.5, 0.215, 0.5, 0.06, { b: false, col: TTW, ls: 12 })] },
    enjoy: { a: 0.4, it: [ttR(0.5, 0.12, 0.74, 0.21, { col: TTA }), ttT('ENJOY', 0.5, 0.12, 0.58, 0.15, { col: TTD }), ttT('EVERY MOMENT', 0.5, 0.31, 0.76, 0.065, { b: false, col: TTW, ls: 12 })] },
    aspire: { a: 0.56, it: [ttR(0.5, 0.03, 0.5, 0.011, { col: TTW }), ttR(0.25, 0.08, 0.011, 0.1, { col: TTW }), ttR(0.75, 0.08, 0.011, 0.1, { col: TTW }), ttT('ASPIRE', 0.5, 0.26, 0.6, 0.15, { ho: true, ol: 2, col: TTW, ls: 3 }), ttT('TO INSPIRE', 0.5, 0.38, 0.4, 0.05, { b: false, col: TTW, ls: 8 }), ttR(0.5, 0.52, 0.5, 0.011, { col: TTW }), ttR(0.25, 0.47, 0.011, 0.1, { col: TTW }), ttR(0.75, 0.47, 0.011, 0.1, { col: TTW })] },
    typography: { a: 0.3, it: [ttT('TYPOGRAPHY', 0.5, 0.1, 0.92, 0.14, { col: TTA, b: false, ls: 6 }), ttT('ANIMATION', 0.5, 0.235, 0.5, 0.095, { b: false, col: TTW, ls: 4 })] },
    never: { a: 0.3, it: [ttR(0.5, 0.1, 0.62, 0.175, { col: TTA }), ttT('NEVER', 0.5, 0.1, 0.5, 0.13, { col: TTD }), ttT('LOOK BACK', 0.5, 0.245, 0.78, 0.12, { b: false, col: TTW, ls: 2 })] },
    typobox: { a: 0.3, it: [ttF(0.5, 0.12, 0.96, 0.22, { col: TTW, bw: 1.4 }), ttT('TYPOGRAPHY', 0.5, 0.12, 0.84, 0.12, { b: false, col: TTW, ls: 4 }), ttR(0.5, 0.245, 0.34, 0.05, { col: TTA }), ttT('ANIMATION', 0.5, 0.245, 0.28, 0.03, { col: TTD, ls: 8 })] },
    animtitles: { a: 0.34, it: [ttT('ANIMATION', 0.5, 0.11, 0.92, 0.15, { col: TTW }), ttF(0.5, 0.265, 0.36, 0.08, { col: TTW, bw: 1.2 }), ttT('TITLES', 0.5, 0.265, 0.28, 0.05, { col: TTW, ls: 6 }), ttR(0.5, 0.315, 0.32, 0.012, { col: TTA })] },
    doit: { a: 0.3, it: [ttT('DO IT', 0.56, 0.15, 0.82, 0.3, { ho: true, ol: 3, col: TTW, ls: 3 }), ttR(0.07, 0.15, 0.012, 0.13, { col: TTW })] },
    typobr: { a: 0.54, it: [ttCorner(0.04, 0.06, 0.12, 1, 1, TTW, 0.01), ttCorner(0.96, 0.06, 0.12, -1, 1, TTW, 0.01), ttCorner(0.04, 0.48, 0.12, 1, -1, TTW, 0.01), ttCorner(0.96, 0.48, 0.12, -1, -1, TTW, 0.01), ttT('TYPOGRAPHY', 0.5, 0.25, 0.64, 0.105, { b: false, col: TTW, ls: 8 }), ttT('TITLES GRAPHICS ANIMATION', 0.5, 0.37, 0.52, 0.03, { b: false, col: TTG, ls: 10 })] },
    titleanim: { a: 0.36, it: [ttF(0.5, 0.18, 0.92, 0.3, { col: TTW, bw: 1.2 }), ttF(0.5, 0.18, 0.88, 0.26, { col: TTW, bw: 0.8 }), ttT('TITLE', 0.5, 0.115, 0.6, 0.13, { ho: true, ol: 2, col: TTW, ls: 4 }), ttT('ANIMATION', 0.5, 0.245, 0.56, 0.065, { b: false, col: TTW, ls: 6 })] },
    dreaming: { a: 0.22, it: [ttR(0.04, 0.1, 0.014, 0.17, { col: TTA }), ttT('NEVER STOP', 0.09, 0.045, 0.34, 0.04, { b: false, col: TTW, al: 'l', ls: 4 }), ttT('DREAMING', 0.09, 0.125, 0.84, 0.1, { col: TTW, al: 'l' })] },
    love: { a: 0.72, it: [ttT('WE ACCEPT THE', 0.5, 0.035, 0.8, 0.045, { f: 'ant', b: false, col: TTW, ls: 4 }), ttT('LOVE', 0.5, 0.25, 0.95, 0.3, { f: 'ant', b: false, col: TTA }), ttT('WE THINK WE', 0.5, 0.45, 0.7, 0.06, { f: 'ant', b: false, col: TTW, ls: 3 }), ttT('DESERVE', 0.5, 0.55, 0.8, 0.1, { f: 'ant', b: false, col: TTW, ls: 3 })] },
    massive: { a: 0.24, it: [ttR(0.14, 0.1, 0.012, 0.17, { col: TTW }), ttR(0.86, 0.1, 0.012, 0.17, { col: TTW }), ttT('MASSIVE', 0.5, 0.09, 0.74, 0.14, { f: 'ant', b: false, col: TTW, ls: 2 }), ttT('TITLES', 0.5, 0.185, 0.3, 0.03, { col: TTW, ls: 60 })] },
    year: { a: 0.5, it: [ttT('2019', 0.5, 0.2, 0.9, 0.28, { f: 'ant', b: false, col: TTA }), ttT('DECEMBER', 0.5, 0.385, 0.9, 0.13, { f: 'ant', b: false, col: TTW, ls: 2 }), ttR(0.5, 0.47, 0.9, 0.012, { col: TTW })] },
    flat: { a: 0.3, it: [ttT('40%', 0.03, 0.1, 0.62, 0.17, { f: 'ant', b: false, col: TTA, al: 'l' }), ttT('FLAT SALE', 0.03, 0.225, 0.7, 0.085, { f: 'ant', b: false, col: TTW, al: 'l' }), ttR(0.6, 0.15, 0.022, 0.26, { col: TTA })] },
    mega: { a: 0.48, it: [ttT('MEGA', 0.5, 0.07, 0.4, 0.07, { col: TTA, ls: 40 }), ttT('GRAPHICS', 0.5, 0.2, 0.96, 0.17, { col: TTW }), ttR(0.5, 0.315, 0.92, 0.007, { col: TTA }), ttT('ALL YOU NEED TO DO ARE INSIDE THIS PACK', 0.5, 0.375, 0.92, 0.04, { b: false, col: TTW })] },
    twenty: { a: 0.92, it: [ttT('20', 0.5, 0.2, 0.62, 0.34, { f: 'ant', b: false, col: TTW }), ttR(0.5, 0.5, 0.7, 0.14, { col: TTA }), ttT('DAY\u2019S', 0.5, 0.5, 0.56, 0.1, { col: TTD }), ttT('LEFT', 0.5, 0.76, 0.9, 0.22, { f: 'ant', b: false, col: TTW })] },
    keep: { a: 0.74, it: [ttT('KEEP', 0.5, 0.14, 0.82, 0.27, { f: 'ant', b: false, col: TTW }), ttT('CALM AND STAY', 0.5, 0.335, 0.62, 0.07, { b: false, col: TTW }), ttT('BLESSED', 0.5, 0.53, 0.95, 0.19, { f: 'ant', b: false, col: TTA })] },
    world: { a: 0.8, it: [ttR(0.5, 0.4, 1, 0.8, { col: TTW }), ttT('WORLD', 0.5, 0.15, 0.8, 0.2, { f: 'ant', b: false, col: TTA }), ttT('PREMIERE', 0.5, 0.4, 0.8, 0.17, { f: 'ant', b: false, col: TTD }), ttT('SHOW', 0.5, 0.63, 0.7, 0.24, { f: 'ant', b: false, col: TTA })] },
    royal: { a: 0.2, it: [ttR(0.5, 0.01, 0.95, 0.006, { col: TTA }), ttT('ROYAL CLUB', 0.5, 0.1, 0.9, 0.115, { f: 'car', b: false, col: TTA, ls: 4 }), ttR(0.5, 0.19, 0.95, 0.006, { col: TTA })] },
    awesome: { a: 0.22, it: [ttF(0.1, 0.11, 0.13, 0.17, { col: TTA, bw: 2 }), ttT('AWESOME', 0.57, 0.11, 0.78, 0.1, { col: TTW, ls: 8 })] },
    cashback: { a: 0.26, it: [ttT('20% CASHBACK', 0.5, 0.085, 0.96, 0.13, { f: 'ant', b: false, col: TTA, ls: 2 }), ttT('ON 1ST ORDER', 0.7, 0.2, 0.5, 0.055, { f: 'ant', b: false, col: TTW, ls: 3 })] },
    play: { a: 0.26, it: [ttT('PLAY', 0.34, 0.11, 0.58, 0.19, { f: 'ant', b: false, col: TTW }), ttR(0.85, 0.07, 0.24, 0.085, { col: TTA }), ttT('THE', 0.85, 0.07, 0.18, 0.055, { col: TTD }), ttT('GAME', 0.85, 0.165, 0.3, 0.075, { f: 'ant', b: false, col: TTW })] },
    clock: { a: 0.3, it: [ttF(0.5, 0.125, 0.96, 0.25, { col: TTW, bw: 1.2 }), ttT('09:30 PM', 0.5, 0.095, 0.8, 0.12, { col: TTW }), ttT('TONIGHT SHOW', 0.5, 0.2, 0.5, 0.032, { col: TTW, ls: 30 }), ttR(0.5, 0.27, 0.5, 0.01, { col: TTA })] },
    eat: { a: 0.42, it: [ttR(0.04, 0.21, 0.016, 0.36, { col: TTA }), ttT('EAT\nSLEEP\nDESIGN', 0.1, 0.21, 0.82, 0.1, { f: 'ant', b: false, col: TTW, al: 'l', lh: 108 })] },
    watching: { a: 0.22, it: [ttT('NOW', 0.5, 0.04, 0.2, 0.045, { col: TTW, ls: 20 }), ttT('WATCHING', 0.5, 0.13, 0.96, 0.1, { col: TTW, ls: 2 })] },
    happen: { a: 0.3, it: [ttT('MAKE', 0.5, 0.05, 0.4, 0.075, { b: false, col: TTW, ls: 10 }), ttR(0.5, 0.1, 0.34, 0.012, { col: TTA }), ttT('IT HAPPEN', 0.5, 0.2, 0.92, 0.1, { col: TTW })] },
    dream: { a: 0.3, it: [ttT('DREAM', 0.5, 0.1, 0.9, 0.19, { f: 'ant', b: false, col: TTA }), ttT('ALWAYS HUGE', 0.5, 0.25, 0.7, 0.04, { col: TTW, b: false, ls: 30 }), ttR(0.5, 0.29, 0.9, 0.006, { col: TTW })] },
    neverback: { a: 0.52, it: [ttT('NEVER', 0.5, 0.05, 0.36, 0.055, { f: 'ant', b: false, col: TTW, ls: 4 }), ttT('BACK', 0.5, 0.21, 0.92, 0.23, { f: 'ant', b: false, col: TTA }), ttT('DOWN', 0.5, 0.39, 0.4, 0.07, { f: 'ant', b: false, col: TTW, ls: 4 })] },
    duration: { a: 0.28, it: [ttR(0.22, 0.03, 0.44, 0.04, { col: TTA }), ttT('manage animation speed', 0.22, 0.03, 0.4, 0.028, { col: TTD }), ttT('DURATION', 0.04, 0.115, 0.7, 0.1, { col: TTW, al: 'l' }), ttT('CONTROL', 0.04, 0.215, 0.7, 0.1, { col: TTA, al: 'l' })] },
    smooth: { rot: -4, a: 0.5, it: [ttR(0.5, 0.03, 1, 0.011, { col: TTA }), ttR(0.5, 0.17, 1, 0.25, { col: TTW }), ttT('SMOOTH', 0.5, 0.17, 0.92, 0.22, { i: true, col: TTD }), ttT('AND SIMPLE ANIMATION TITLES', 0.5, 0.345, 0.78, 0.05, { b: false, col: TTW })] },
    autoresize: { a: 0.5, it: [ttCorner(0.96, 0.02, 0.1, -1, 1, TTA, 0.01), ttCorner(0.04, 0.46, 0.1, 1, -1, TTW, 0.01), ttT('AUTO RESIZE', 0.5, 0.17, 0.92, 0.2, { f: 'ant', b: false, col: TTW, ls: 2 }), ttT('JUST TYPE YOUR TEXT', 0.5, 0.36, 0.6, 0.05, { b: false, col: TTW, ls: 4 })] },
    stylish: { rot: -4, a: 0.46, it: [ttT('STYLISH', 0.5, 0.12, 0.92, 0.2, { i: true, col: TTW }), ttR(0.5, 0.265, 1, 0.01, { col: TTA }), ttT('CREATIVE ANIMATION TITLES', 0.5, 0.34, 0.72, 0.05, { b: false, col: TTW })] },
    unique: { a: 0.38, it: [ttR(0.5, 0.01, 0.94, 0.011, { col: TTA }), ttT('UNIQUE', 0.5, 0.14, 0.9, 0.2, { col: TTW }), ttT('PROFESSIONAL MODERN DESIGN', 0.5, 0.295, 0.9, 0.048, { b: false, col: TTW }), ttR(0.5, 0.36, 0.94, 0.011, { col: TTA })] },
    ltname: { a: 0.2, it: [ttT('MOTION DESIGNER', 0.2, 0.025, 0.32, 0.03, { b: false, col: TTA, al: 'l' }), ttR(0.5, 0.115, 1, 0.14, { col: TTW }), ttT('VIPIN UNIYAL', 0.5, 0.115, 0.92, 0.085, { col: TTD }), ttR(0.5, 0.19, 1, 0.012, { col: TTA })] },
    ltspeaker: { a: 0.4, it: [ttR(0.17, 0.05, 0.3, 0.07, { col: TTA }), ttT('SPEAKER', 0.17, 0.05, 0.26, 0.042, { col: TTD }), ttR(0.5, 0.2, 1, 0.2, { col: TTW }), ttT('VIPIN UNIYAL', 0.5, 0.2, 0.94, 0.14, { col: TTD }), ttR(0.78, 0.34, 0.42, 0.07, { col: TTA }), ttT('SUNDAY NIGHT', 0.78, 0.34, 0.36, 0.042, { col: TTD })] },
    ltframe: { a: 0.22, it: [ttF(0.5, 0.075, 0.96, 0.12, { col: TTW, bw: 1.2 }), ttT('KUSH SHARMA', 0.5, 0.075, 0.88, 0.085, { col: TTW }), ttR(0.5, 0.165, 0.7, 0.06, { col: TTA }), ttT('PROJECT MANAGER', 0.5, 0.165, 0.6, 0.04, { col: TTD })] },
    ltpill: { a: 0.16, it: [ttF(0.5, 0.02, 0.34, 0.04, { col: TTW, bw: 0.8, rad: 100 }), ttT('KUSH SHARMA', 0.5, 0.02, 0.3, 0.026, { b: false, col: TTW }), ttR(0.5, 0.1, 0.8, 0.1, { col: TTA, rad: 100 }), ttT('SPECIAL GUEST', 0.5, 0.1, 0.62, 0.06, { col: TTD })] },
    ltslash: { a: 0.4, it: [ttT('KUSH', 0.3, 0.1, 0.5, 0.15, { i: true, col: TTW }), ttR(0.5, 0.14, 0.01, 0.2, { col: TTA, rot: 20 }), ttT('SHARMA', 0.66, 0.2, 0.62, 0.17, { i: true, col: TTW }), ttR(0.62, 0.33, 0.56, 0.07, { col: TTA }), ttT('PROJECT MANAGER', 0.62, 0.33, 0.5, 0.045, { i: true, col: TTD })] },
    ltmotion: { a: 0.32, it: [ttR(0.76, 0.045, 0.44, 0.06, { col: TTA }), ttT('MOTION DESIGNER', 0.76, 0.045, 0.4, 0.038, { col: TTD }), ttR(0.5, 0.18, 1, 0.22, { col: TTW }), ttT('VIPIN UNIYAL', 0.5, 0.18, 0.94, 0.15, { col: TTD })] }
  };
  var TT_IDS = Object.keys(TT);
  /* d = [largeur, hauteur] de la page ; o = { cx, cy, bw } : centre et largeur du titre (fractions de la page). Retourne les éléments (un seul groupe). */
  function buildTitle(id, d, o) {
    var def = TT[id]; if (!def) return [];
    var r = d[0] / d[1], u = Math.max(1, r), g = 'g' + uid().slice(1, 7), bw = o.bw, cx = o.cx, cy = o.cy, th = (def.rot || 0) * Math.PI / 180, out = [];
    function place(x, y) {
      var px = cx + (x - 0.5) * bw, py = cy + (y - def.a / 2) * bw * r;
      if (!th) return [px, py];
      var dx = px - cx, dy = (py - cy) / r, c = Math.cos(th), s = Math.sin(th);
      return [cx + dx * c - dy * s, cy + (dx * s + dy * c) * r];
    }
    var items = []; (function fl(x) { if (Array.isArray(x[0])) x.forEach(fl); else items.push(x); })(def.it);
    items.forEach(function (it) {
      var kind = it[0], o2 = it[it.length - 1] || {}, rot = (o2.rot || 0) + (def.rot || 0), p, el;
      if (kind === 't') {
        var tx = it[2], ty = it[3], tw = it[4], ta = it[5], lft = o2.al === 'l';
        p = place(lft ? tx + tw / 2 : tx, ty);
        el = newText(Object.assign({ txt: it[1], f: 'mon', b: true, col: TTW, al: 'c', wm: 'fit', gid: g }, o2, { sz: Math.round(ta * bw * 100 * u * 100) / 100, x: p[0], y: p[1], w: tw * bw, rot: rot }));
        if (el.al !== 'c') el.bx = true;
      } else {
        p = place(it[1], it[2]);
        el = newShape(Object.assign({ kind: kind === 'f' ? 'rframe' : 'rect', col: TTW, gid: g }, o2, { x: p[0], y: p[1], w: it[3] * bw, h: it[4] * bw * r, rot: rot }));
        if (kind === 'f' && !el.rad) el.rad = 0;
      }
      out.push(el);
    });
    return out;
  }
  function ttLabel(id) { var def = TT[id], t = def && def.it.filter(function (x) { return x[0] === 't'; })[0]; return t ? String(t[1]).replace(/\n/g, ' ') : id; }
  /* V64 TITRES END */
  var IDEA_CATS = ['mot', 'quo', 'ad', 'slo', 'evt', 'cta'];
  var STICKERS = ['bar', 'badge', 'ticket', 'price', 'qr', 'check', 'glass', 'wave'];
  /* taille à l'ajout : [largeur en fraction de la page, hauteur / largeur] */
  var SHAPE_ADD = { line: [0.5, 0.025], rect: [0.42, 0.55], wave: [1, 0.2], arc: [1, 0.24], ribbon: [0.5, 0.2], tag: [0.44, 0.22], ticket: [0.48, 0.26], bubble: [0.44, 0.6], arrow: [0.4, 0.4], larrow: [0.46, 0.24], para: [0.44, 0.3], trap: [0.44, 0.36], rframe: [0.5, 1] };
  /* cadres photo : [hauteur/largeur, masque, étiquette] */
  var FRAME_PRE = [[1, 'none', '1:1'], [1.25, 'none', '4:5'], [0.5625, 'none', '16:9'], [1.7778, 'none', '9:16'], [1, 'circle', ''], [1, 'heart', ''], [1, 'hex', ''], [1, 'star', ''], [1.25, 'squircle', '']];
  var FRAME_RATIOS = [[1, '1:1'], [1.25, '4:5'], [0.6667, '3:2'], [0.5625, '16:9'], [1.7778, '9:16']];
  var CROP_PRE = [[1, '1:1'], [0.8, '4:5'], [1.5, '3:2'], [1.7778, '16:9'], [0.5625, '9:16']];
  var ADJ_SLIDERS = [['ab', 'ad_b', -100, 100], ['ac', 'ad_c', -100, 100], ['as', 'ad_s', -100, 100], ['ah', 'ad_h', -180, 180], ['at', 'ad_t', -100, 100], ['ash', 'ad_sh', -100, 100], ['ahl', 'ad_hl', -100, 100], ['vg', 'ad_vg', 0, 100]];
  function layerLabel(el) {
    if (el.nm) return el.nm;
    if (el.t === 'text') return String(el.txt).replace(/\s+/g, ' ').trim().slice(0, 28) || tr('l_text');
    if (el.t === 'img') return tr(el.fr && !el.iid ? 'a_frame' : 'l_image');
    if (el.t === 'icon') return tr('l_icon');
    if (el.t === 'draw') return tr('l_draw');
    return tr('sh_' + el.kind);
  }
  function layerIc(el) { return el.t === 'text' ? 'text' : el.t === 'img' ? 'image' : el.t === 'icon' ? 'sticker' : el.t === 'draw' ? 'brush' : 'shape'; }
  function iconSvg(id) {
    var def = ICON_LIB[id] || [];
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + def.map(function (it) { return '<path d="' + it[0] + '" fill="' + (it[1] === 'w' ? '#ffffff' : it[1] === 'k' ? '#14263f' : 'currentColor') + '"' + (it[1] === 'b' ? ' opacity=".45"' : '') + '/>'; }).join('') + '</svg>';
  }
  function mbtn(attr, icn, lab, extra) { return '<button type="button" ' + attr + (extra || '') + ' title="' + esc(tr(lab)) + '" aria-label="' + esc(tr(lab)) + '">' + ic(icn) + '</button>'; }

  /* ---- panneau « Éléments » : ajouter du texte, une photo, un cadre photo, une forme */
  function elsPanelHtml(S, selId, ideaCat) {
    var add = '<div class="ds-grid">' + [['text', 'text', 't_text'], ['img', 'image', 'l_image'], ['frame', 'framei', 'a_frame']].map(function (a) { return '<button type="button" data-add="' + a[0] + '">' + ic(a[1]) + '<span>' + esc(tr(a[2])) + '</span></button>'; }).join('') + '</div><input type="file" accept="image/*" data-addimg hidden>' +
      '<p class="ds-note">' + esc(tr('e_hint')) + '</p>';
    var presets = '<div class="tb-card"><h4>' + esc(tr('s_quick')) + '</h4><div class="ds-tags">' + Object.keys(TXT_PRESETS).map(function (k) { return '<button type="button" data-preset="' + k + '">' + esc(tr('t_' + k)) + '</button>'; }).join('') + '</div></div>';
    var frames = '<div class="tb-card"><h4>' + esc(tr('s_frames')) + '</h4><div class="ds-tags">' + FRAME_PRE.map(function (f) { return '<button type="button" data-frame="' + f[0] + '|' + f[1] + '">' + esc(f[1] === 'none' ? f[2] : tr('mk_' + f[1])) + (f[1] !== 'none' && f[0] !== 1 ? ' ' + (f[0] === 1.25 ? '4:5' : '') : '') + '</button>'; }).join('') + '</div></div>';
    var shapes = '<div class="tb-card"><h4>' + esc(tr('s_shapes')) + '</h4><div class="ds-shp">' + SHAPE_KINDS.map(function (k) { return '<button type="button" data-shape="' + k + '" aria-label="' + esc(tr('sh_' + k)) + '" title="' + esc(tr('sh_' + k)) + '"><canvas width="64" height="64" data-shpt="' + k + '"></canvas></button>'; }).join('') + '</div></div>';
    var ideas = '<div class="tb-card"><h4>' + esc(tr('s_ideas')) + '</h4><div class="ds-tags">' + IDEA_CATS.map(function (c) { return '<button type="button" data-idc="' + c + '" class="' + (c === ideaCat ? 'on' : '') + '">' + esc(tr('i_' + c)) + '</button>'; }).join('') + '</div>' +
      [1, 2, 3, 4].map(function (n) { return '<button type="button" class="ds-idea" data-idea="' + ideaCat + n + '">' + esc(tr('id_' + ideaCat + n)) + '</button>'; }).join('') + '</div>';
    return add + presets + frames + shapes + ideas;
  }
  /* ---- panneau « Icônes » : composants prêts + bibliothèque d'icônes vectorielles */
  function icoPanelHtml(group) {
    var g = ICON_GROUPS.filter(function (x) { return x[0] === group; })[0] || ICON_GROUPS[0];
    return '<div class="tb-card"><h4>' + esc(tr('s_comp')) + '</h4><div class="ds-stk">' + STICKERS.map(function (k) { return '<button type="button" data-stk="' + k + '" aria-label="' + esc(tr('st_' + k)) + '" title="' + esc(tr('st_' + k)) + '"><canvas width="420" height="252" data-stkt="' + k + '"></canvas></button>'; }).join('') + '</div></div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_titles')) + '</h4><p class="ds-note">' + esc(tr('s_titles_note')) + '</p><div class="ds-stk">' + TT_IDS.map(function (k) { return '<button type="button" data-tt="' + k + '" aria-label="' + esc(ttLabel(k)) + '" title="' + esc(ttLabel(k)) + '"><canvas width="420" height="252" data-ttt="' + k + '"></canvas></button>'; }).join('') + '</div></div>' +
      '<div class="tb-card"><h4>' + esc(tr('s_icons')) + '</h4>' + '<div class="ds-hs">' + seg(ICON_GROUPS.map(function (x) { return x[0]; }), g[0], 'data-icg', function (v) { return tr('ig_' + v); }) + '</div>' +
      '<div class="ds-icg">' + g[1].map(function (id) { return '<button type="button" data-ico="' + id + '" aria-label="' + esc(tr('ig_' + g[0]) + ' · ' + id) + '">' + iconSvg(id) + '</button>'; }).join('') + '</div></div>';
  }
  /* ---- panneau « Dessin » */
  function drwPanelHtml(st) {
    var tools = [['brush', 'brush', 'd_brush'], ['marker', 'brush', 'd_marker'], ['erase', 'eraser', 'd_erase'], ['pen', 'pen', 'd_pen'], ['wand', 'wand', 'd_wand']];
    var h = '<p class="ds-note">' + esc(tr('d_tip')) + '</p><div class="tb-card"><h4>' + esc(tr('d_tools')) + '</h4><div class="ds-mini c3">' + tools.map(function (t) { return '<button type="button" data-tool="' + t[0] + '" class="' + (st.tool === t[0] ? 'on' : '') + '" aria-pressed="' + (st.tool === t[0]) + '">' + ic(t[1]) + esc(tr(t[2])) + '</button>'; }).join('') + '</div>';
    if (st.tool === 'brush' || st.tool === 'marker' || st.tool === 'pen' || st.tool === 'erase') {
      h += slider('brush.w', 'd_size', 2, 120, 1, st.brush.w);
      if (st.tool !== 'erase') h += slider('brush.o', 's_opacity', 5, 100, 1, st.brush.o) + swatches('data-bcol', st.brush.c) + colorInput('brush.c', 's_color', hexOk(st.brush.c, '#e63946'));
    }
    if (st.tool === 'pen') {
      h += '<div class="ds-mini c3"><button type="button" data-pen="finish"' + (st.pts < 3 ? ' disabled' : '') + '>' + ic('check') + esc(tr('d_finish')) + '</button><button type="button" data-pen="undo"' + (st.pts < 1 ? ' disabled' : '') + '>' + ic('undo2') + esc(tr('d_undo_pt')) + '</button><button type="button" data-pen="cancel"' + (st.pts < 1 ? ' disabled' : '') + '>' + ic('close') + esc(tr('d_cancel')) + '</button></div>';
    }
    if (st.tool === 'wand') h += '<p class="ds-note">' + esc(tr('d_wand_hint')) + '</p>' + slider('wandTol', 'd_wand_tol', 5, 80, 1, st.wandTol);
    h += '</div><div class="ds-mini c3" style="grid-template-columns:repeat(2,1fr)"><button type="button" data-dr="new">' + ic('plus') + esc(tr('d_new')) + '</button><button type="button" data-dr="clear">' + ic('trash') + esc(tr('d_clear')) + '</button></div>';
    return h;
  }
  /* ---- panneau « Calques » */
  function layPanelHtml(S, selId, msel, renId) {
    var gids = [], rows;
    S.els.forEach(function (e) { if (e.gid && gids.indexOf(e.gid) < 0) gids.push(e.gid); });
    var set = msel.length ? msel : (selId ? [selId] : []), nSel = set.length, anyG = set.some(function (id) { var e = S.els.filter(function (x) { return x.id === id; })[0]; return e && e.gid; });
    rows = S.els.slice().reverse().map(function (el) {
      var gi = el.gid ? gids.indexOf(el.gid) + 1 : 0, ck = msel.indexOf(el.id) >= 0;
      return '<div class="ds-lay' + (el.id === selId ? ' on' : '') + (el.hide ? ' off' : '') + '" data-lid="' + el.id + '">' +
        '<button type="button" class="hd" data-lhd="' + el.id + '" aria-label="' + esc(tr('l_drag')) + '" title="' + esc(tr('l_drag')) + '">' + ic('drag') + '</button>' +
        '<input type="checkbox" class="ck" data-lck="' + el.id + '"' + (ck ? ' checked' : '') + ' aria-label="' + esc(tr('l_pick')) + '">' +
        (gi ? '<span class="gt" title="' + esc(tr('l_grp')) + '">G' + gi + '</span>' : '') +
        (renId === el.id ? '<input class="rn" data-rn="' + el.id + '" maxlength="40" value="' + esc(layerLabel(el)) + '" aria-label="' + esc(tr('l_rename')) + '">'
          : '<button type="button" class="nm" data-lay="select" data-id="' + el.id + '">' + ic(layerIc(el)) + '<span>' + esc(layerLabel(el)) + '</span></button>') +
        mbtn('class="sm' + (el.hide ? ' on' : '') + '" data-lay="hide" data-id="' + el.id + '"', el.hide ? 'eyeoff' : 'eye', 'l_hide') +
        mbtn('class="sm' + (el.lock ? ' on' : '') + '" data-lay="lock" data-id="' + el.id + '"', el.lock ? 'lock' : 'unlock', 'l_lock') +
        mbtn('class="sm" data-lay="ren" data-id="' + el.id + '"', 'pencil', 'l_rename') +
        mbtn('class="sm" data-lay="dup" data-id="' + el.id + '"', 'copy', 'l_dup') +
        mbtn('class="sm" data-lay="del" data-id="' + el.id + '"', 'trash', 'l_del') + '</div>';
    }).join('');
    var top = '<div class="ds-mini"><button type="button" data-grp="group"' + (nSel < 2 ? ' disabled' : '') + '>' + ic('group') + esc(tr('l_group')) + '</button><button type="button" data-grp="ungroup"' + (!anyG ? ' disabled' : '') + '>' + ic('ungroup') + esc(tr('l_ungroup')) + '</button>' +
      '<button type="button" data-grp="dup"' + (!nSel ? ' disabled' : '') + '>' + ic('copy') + esc(tr('l_dup')) + '</button><button type="button" data-grp="del"' + (!nSel ? ' disabled' : '') + '>' + ic('trash') + esc(tr('l_del')) + '</button></div>' +
      '<div class="ds-mini c8" role="group" aria-label="' + esc(tr('l_align')) + '">' + [['l', 'alL', 'al_left'], ['c', 'alC', 'al_center'], ['r', 'alR', 'al_right'], ['t', 'alT', 'al_top'], ['m', 'alM', 'al_middle'], ['b', 'alB', 'al_bottom']].map(function (a) { return mbtn('data-lal="' + a[0] + '"' + (nSel < 2 ? ' disabled' : ''), a[1], a[2]); }).join('') +
      mbtn('data-ldist="h"' + (nSel < 3 ? ' disabled' : ''), 'dH', 'l_distH') + mbtn('data-ldist="v"' + (nSel < 3 ? ' disabled' : ''), 'dV', 'l_distV') + '</div>';
    return '<p class="ds-note">' + esc(tr('l_hint')) + '</p>' + top + '<div class="mp-field"><label>' + esc(tr('s_layers')) + ' · ' + esc(tr('l_n', S.els.length)) + '</label><div id="ds-laylist">' + (rows || '<p class="ds-note">' + esc(tr('l_none')) + '</p>') + '</div></div>';
  }
  /* ---- blocs de réglages réutilisables */
  function shadowCard(el) {
    return '<div class="tb-card"><h4>' + esc(tr('s_shc')) + '</h4>' + check('sh', 's_shadow', el.sh) +
      (el.sh ? colorInput('shc', 's_sh_col', hexOk(el.shc, '#000000')) + slider('sha', 's_sh_op', 5, 100, 1, el.sha == null ? 45 : el.sha) + slider('shb', 's_sh_blur', 0, 100, 1, el.shb == null ? (el.t === 'text' ? 22 : 4) : el.shb) + slider('shx', 's_sh_x', -50, 50, 1, el.shx || 0) + slider('shy', 's_sh_y', -50, 50, 1, el.shy == null ? (el.t === 'text' ? 7 : 1.2) : el.shy) : '') + slider('bl', 's_blur', 0, 40, 1, el.bl || 0) + '</div>';
  }
  function gradBlock(el) {
    return check('grad', 's_grad', !!el.col2) + (el.col2 ? colorInput('col2', 's_col2', el.col2) + check('col3on', 's_col3_on', !!el.col3) + (el.col3 ? colorInput('col3', 's_col3', el.col3) : '') +
      '<div class="mp-field"><label>' + esc(tr('s_gtype')) + '</label>' + seg(['l', 'r'], el.gt === 'r' ? 'r' : 'l', 'data-ks="gt" data-v', function (v) { return tr('gt_' + v); }) + '</div>' + (el.gt === 'r' ? '' : slider('ga', 's_angle', 0, 360, 5, el.ga)) : '');
  }
  function shapeGrid(cur) {
    return '<div class="ds-shp">' + SHAPE_KINDS.map(function (k) { return '<button type="button" data-ks="kind" data-v="' + k + '" class="' + (k === cur ? 'on' : '') + '" aria-label="' + esc(tr('sh_' + k)) + '" title="' + esc(tr('sh_' + k)) + '"><canvas width="64" height="64" data-shpt="' + k + '"></canvas></button>'; }).join('') + '</div>';
  }
  /* Réglages de l'élément choisi. */
  function setPanelHtml(S, el, cat, simple, uiSt) {
    if (!el) return '<p class="ds-note">' + esc(tr('s_none')) + '</p>';
    uiSt = uiSt || {};
    var out = '', pos = '<div class="mp-field"><label>' + esc(tr('s_place')) + '</label><div class="ds-grid">' +
      ['top', 'middle', 'bottom', 'left', 'center', 'right'].map(function (k) { return '<button type="button" data-al="' + k + '">' + esc(tr('al_' + k)) + '</button>'; }).join('') + '</div></div>' +
      slider('x', 's_posx', 0, 100, 1, el.x, { sc: 100 }) + slider('y', 's_posy', 0, 100, 1, el.y, { sc: 100 });
    var common = slider('op', 's_opacity', 5, 100, 1, el.op) + slider('rot', 's_rot', -180, 180, 1, el.rot, { unit: '°' }) +
      '<div class="ds-grid">' + [0, 90, 180, 270, -30, 30].map(function (d) { return '<button type="button" data-rot="' + d + '">' + (d === 0 ? esc(tr('s_straight')) : (d > 0 ? '+' : '') + d + '°') + '</button>'; }).join('') + '</div>' +
      '<div class="tb-seg sm"><button type="button" data-flip="x" class="' + (el.flip === 'x' ? 'on' : '') + '">' + esc(tr('s_flipx')) + '</button><button type="button" data-flip="y" class="' + (el.flip === 'y' ? 'on' : '') + '">' + esc(tr('s_flipy')) + '</button></div>';
    var acts = '<div class="ds-bar">' + [['front', 'up'], ['back', 'down'], ['dup', 'copy'], ['lock', el.lock ? 'lock' : 'unlock'], ['del', 'trash']].map(function (a) { return '<button type="button" class="ds-ib' + (a[0] === 'lock' && el.lock ? ' on' : '') + '" data-act="' + a[0] + '">' + ic(a[1]) + esc(tr('l_' + a[0])) + '</button>'; }).join('') + '</div>';
    var posCard = '<div class="tb-card"><h4>' + esc(tr('s_pos')) + '</h4>' + pos + common + '</div>';
    if (el.t === 'text') {
      out += '<div class="mp-field"><label for="ds-txt">' + esc(tr('s_text')) + '</label><textarea id="ds-txt" class="text-input" rows="3" maxlength="600" data-ktxt data-eid="' + esc(el.id) + '">' + esc(el.txt) + '</textarea></div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_font')) + '</h4>' + fontPickerHtml(el, cat) +
        '<div class="tb-seg sm">' + [['b', 's_bold'], ['i', 's_italic'], ['ul', 's_under'], ['up', 's_upper'], ['vert', 's_vert']].map(function (t) { return '<button type="button" data-tg="' + t[0] + '" class="' + (el[t[0]] ? 'on' : '') + '" aria-pressed="' + !!el[t[0]] + '">' + esc(tr(t[1])) + '</button>'; }).join('') + '</div>' +
        slider('sz', 's_size', 1, 60, 0.5, el.sz) + '<div class="mp-field"><label>' + esc(tr('s_align')) + '</label>' + seg(['l', 'c', 'r'], el.al, 'data-ks="al" data-v', function (v) { return tr('a_' + v); }) + '</div>' +
        slider('ls', 's_space', -5, 60, 1, el.ls) + slider('lh', 's_line', 80, 220, 1, el.lh) + slider('w', 's_width', 10, 150, 1, el.w, { sc: 100 }) + (el.al !== 'c' ? check('bx', 's_boxal', el.bx) : '') + '<div class="mp-field"><label>' + esc(tr('s_wrap')) + '</label>' + seg(['auto', 'one', 'fit'], el.wm || 'auto', 'data-ks="wm" data-v', function (v) { return tr('wm_' + v); }) + '<p class="ds-note">' + esc(tr('s_wrap_hint')) + '</p></div>' +
        slider('curve', 's_curve', -100, 100, 1, el.curve) + slider('skx', 's_skx', -45, 45, 1, el.skx || 0, { unit: '°' }) + slider('sky', 's_sky', -45, 45, 1, el.sky || 0, { unit: '°' }) + slider('sty', 's_sty', 50, 300, 5, el.sty || 100, { unit: '%' }) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_color')) + '</h4>' + swatches('data-sw="col" data-v', el.col) + colorInput('col', 's_color', el.col) + gradBlock(el) +
        slider('ol', 's_outline', 0, 12, 0.5, el.ol) + (el.ol ? colorInput('oc', 's_outline_col', el.oc) : '') + '</div>' + shadowCard(el) +
        '<div class="tb-card"><h4>' + esc(tr('s_fxt')) + '</h4><div class="ds-tags">' + Object.keys(TXT_FX).map(function (k) { return '<button type="button" data-tfx="' + k + '">' + esc(tr('fx_' + (k === 'd3' ? '3d' : k))) + '</button>'; }).join('') + '</div>' +
        check('hlon', 's_hl', !!el.hl) + (el.hl ? swatches('data-sw="hl" data-v', el.hl) + colorInput('hl', 's_hl_col', el.hl) + slider('hlr', 's_hl_round', 0, 100, 1, el.hlr == null ? 30 : el.hlr) + slider('hlp', 's_hl_pad', 0, 100, 1, el.hlp == null ? 30 : el.hlp) : '') +
        check('glon', 's_glow', !!el.gl) + (el.gl ? colorInput('gl', 's_glow_col', el.gl) + slider('gs', 's_glow_size', 5, 100, 1, el.gs || 30) : '') +
        check('lshon', 's_lsh', !!el.lsh) + (el.lsh ? colorInput('lsh', 's_lsh_col', el.lsh) + slider('lsl', 's_lsh_len', 5, 100, 1, el.lsl || 40) : '') +
        check('ho', 's_hollow', !!el.ho) + check('gx', 's_glitch', !!el.gx) + '</div>' + posCard + acts;
    } else if (el.t === 'img') {
      var cr = el.crop || {}, hasMask = el.mk && el.mk !== 'none', frame = !!el.fr;
      out += '<div class="tb-card"><h4>' + esc(tr(frame && !el.iid ? 'a_frame' : 'l_image')) + '</h4>' +
        '<div class="ds-mini" style="grid-template-columns:repeat(2,1fr)"><label class="tb-file"><input type="file" accept="image/*" data-repimg>' + esc(tr(el.iid ? 's_replace' : 'a_image')) + '</label>' + (frame && el.iid ? '<button type="button" data-clrframe="1">' + ic('close') + esc(tr('s_rm_photo')) + '</button>' : '') + '</div>' +
        slider('w', 's_width', 5, 150, 1, el.w, { sc: 100 }) + (hasMask ? '' : slider('rad', 's_round', 0, 100, 1, el.rad)) +
        (frame ? '<div class="mp-field"><label>' + esc(tr('s_fr_ratio')) + '</label>' + seg(FRAME_RATIOS.map(function (r) { return String(r[0]); }), String(Math.round(el.fr * 10000) / 10000), 'data-ratio', function (v) { var f = FRAME_RATIOS.filter(function (r) { return String(r[0]) === v; })[0]; return f ? f[1] : v; }) + '</div>' +
          (el.iid ? slider('fz', 's_fr_zoom', 100, 300, 1, el.fz || 100) + slider('fx', 's_fr_x', -50, 50, 1, el.fx || 0) + slider('fy', 's_fr_y', -50, 50, 1, el.fy || 0) : '')
          : '<div class="mp-field"><label>' + esc(tr('s_crop_pre')) + '</label><div class="ds-tags"><button type="button" data-crp="0">' + esc(tr('cr_free')) + '</button>' + CROP_PRE.map(function (r) { return '<button type="button" data-crp="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div></div>' +
          slider('crop.l', 's_crop_l', 0, 45, 1, cr.l || 0) + slider('crop.r', 's_crop_r', 0, 45, 1, cr.r || 0) + slider('crop.t', 's_crop_t', 0, 45, 1, cr.t || 0) + slider('crop.b', 's_crop_b', 0, 45, 1, cr.b || 0)) +
        slider('bw', 's_border', 0, 20, 1, el.bw) + (el.bw ? colorInput('bc', 's_border_col', el.bc) : '') + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_mask')) + '</h4><div class="tb-seg sm" role="group">' + MASK_KINDS.map(function (m) { return '<button type="button" data-ks="mk" data-v="' + m + '" class="' + ((el.mk || 'none') === m ? 'on' : '') + '" aria-pressed="' + ((el.mk || 'none') === m) + '">' + esc(tr('mk_' + m)) + '</button>'; }).join('') + '</div>' +
        '<label class="ds-lbl">' + esc(tr('s_fade')) + '</label><div class="tb-seg sm" role="group"><button type="button" data-fade="none" class="' + (!el.fd ? 'on' : '') + '">' + esc(tr('fd_none')) + '</button>' + FADE_DIRS.map(function (d) { return '<button type="button" data-fade="' + d + '" class="' + (el.fd && (el.fdd || 'b') === d ? 'on' : '') + '">' + esc(tr('fd_' + d)) + '</button>'; }).join('') + '</div>' +
        (el.fd ? slider('fd', 's_fade_len', 5, 100, 1, el.fd) : '') + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_filter')) + '</h4>' + seg(IMG_FLT_IDS, el.fl || 'none', 'data-ks="fl" data-v', function (v) { return tr('fl_' + v); }) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_adjust')) + '</h4>' + ADJ_SLIDERS.map(function (a) { return slider(a[0], a[1], a[2], a[3], 1, el[a[0]] || 0); }).join('') +
        slider('sp', 'ad_sp', 0, 100, 1, el.sp || 0, { sc: 100 }) + slider('bl', 's_blur', 0, 20, 1, el.bl || 0) + '<button type="button" class="tb-mini alt" data-adreset="1">' + esc(tr('ad_reset')) + '</button></div>' +
        (el.iid ? '<div class="tb-card"><h4>' + esc(tr('s_autobg')) + '</h4><div class="ds-mini" style="grid-template-columns:repeat(2,1fr)"><button type="button" data-bgauto="1">' + ic('wand') + esc(tr('s_autobg')) + '</button><button type="button" data-tool="wand">' + ic('wand') + esc(tr('d_wand')) + '</button></div>' + slider('wandTol', 'd_wand_tol', 5, 80, 1, uiSt.wandTol || 30) + '<p class="ds-note">' + esc(tr('s_autobg_note')) + '</p></div>' : '') +
        shadowCard(el) + posCard + acts;
    } else if (el.t === 'icon') {
      var gg = ICON_GROUPS.filter(function (x) { return x[0] === (uiSt.icoGroup || 'contact'); })[0] || ICON_GROUPS[0];
      out += '<div class="tb-card"><h4>' + esc(tr('l_icon')) + '</h4>' + slider('w', 's_width', 2, 150, 1, el.w, { sc: 100 }) + swatches('data-sw="col" data-v', el.col) + colorInput('col', 's_color', el.col) + gradBlock(el) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('s_icon_pick')) + '</h4>' + '<div class="ds-hs">' + seg(ICON_GROUPS.map(function (x) { return x[0]; }), gg[0], 'data-icg', function (v) { return tr('ig_' + v); }) + '</div>' +
        '<div class="ds-icg">' + gg[1].map(function (id) { return '<button type="button" data-icset="' + id + '" class="' + (id === el.ic ? 'on' : '') + '" aria-label="' + esc(id) + '">' + iconSvg(id) + '</button>'; }).join('') + '</div></div>' + shadowCard(el) + posCard + acts;
    } else if (el.t === 'draw') {
      out += '<p class="ds-note">' + esc(tr('s_draw_edit')) + '</p><div class="tb-card"><h4>' + esc(tr('l_draw')) + '</h4>' + slider('op', 's_opacity', 5, 100, 1, el.op) + '</div>' + acts;
    } else {
      var wavy = el.kind === 'wave' || el.kind === 'arc';
      out += '<div class="tb-card"><h4>' + esc(tr('sh_' + el.kind)) + '</h4>' + (el.kind === 'poly' ? '' : shapeGrid(el.kind)) +
        slider('w', 's_width', 2, 200, 1, el.w, { sc: 100 }) + slider('h', 's_height', 1, 200, 1, el.h, { sc: 100 }) + (el.kind === 'rect' ? slider('rad', 's_round', 0, 100, 1, el.rad) : '') + (wavy ? slider('rad', 's_wave_h', 5, 100, 1, el.rad || (el.kind === 'wave' ? 40 : 35)) : '') +
        swatches('data-sw="col" data-v', el.col) + colorInput('col', 's_color', el.col) + gradBlock(el) +
        (el.kind === 'ring' || el.kind === 'rframe' ? slider('bw', 's_border', 1, 40, 1, el.bw || 6) : slider('bw', 's_border', 0, 20, 1, el.bw)) + (el.bw && el.kind !== 'ring' ? colorInput('bc', 's_border_col', el.bc) : '') + '</div>' + shadowCard(el) + posCard + acts;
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
    var S, imgs = {}, srcs = {}, bgImgVer = 0, sel = null, tab = simple ? 'set' : 'tpl', cat = 'se', ideaCat = 'mot', bgCat = 'gr', hist = [], hpos = -1, guides = [], bgCv = null, bgKey = '', raf = 0, saveT = 0, drag = null, touched = false, curPrj = '', projName = '';
    var mc = mkCanvas(2, 2).getContext('2d'), cv, panel, bar, panelDirty = false, W0 = 1080, H0 = 1080;
    var ph = { mode: 'bg', q: '', list: [], msg: '', busy: false };
    var zoom = 1, fullOn = false, handMode = false, snapOn = true, rulOn = false, tool = 'sel', brush = { c: '#e63946', w: 14, o: 100, k: 'brush' }, penPts = [], msel = [], ptrs = {}, pinch = null, wandTol = 30, renId = '', elsSub = 'add', icoGroup = 'contact', penClose = true, vp = null;
    var tplCat = 'all', off = { st: 'idle', list: [], admin: false }, curTpl = '', qual = 2, tplTitle = '', tplCatSel = 'pub', admBusy = false, admList = null, admCats = [], admPrem = false, admPrice = '', admDesc = '', admCatNew = '', admPrev = null, admMode = 'draw', admSyncCat = false, dlg = null;
    function newScene() {
      var t = simple ? { fm: 'ig_sq', bgi: 12, dc: 'none', dcc: '', els: [newText({ txt: tr('ph_bio'), f: 'lora', b: true, sz: 7.5, col: '#ffffff', y: 0.5, w: 0.82 })] } : buildTpl('hi');
      var s = { fm: t.fm || 'ig_post', cw: 1080, ch: 1080, bg: bgClean(PRESETS[t.bgi]), bgi: t.bgi, bgHas: false, dc: t.dc, dcc: t.dcc, els: t.els, grid: 'none' };
      return s;
    }
    S = newScene();
    if (simple && S.els[0]) sel = S.els[0].id;
    function getEl(id) { for (var i = 0; i < S.els.length; i++) if (S.els[i].id === id) return S.els[i]; return null; }
    function selEl() { return sel ? getEl(sel) : null; }
    function usedFonts() {
      var u = {}, P = S.pg; S.els.forEach(function (e) { if (e.t === 'text') u[font(e.f).id] = 1; });
      if (P && P.list.length > 1) P.list.forEach(function (p, i) { if (i === P.cur) return; try { (JSON.parse(p.json || '{}').els || []).forEach(function (e) { if (e && e.t === 'text') u[font(e.f).id] = 1; }); } catch (x) { /* page illisible */ } });
      return Object.keys(u);
    }
    /* ---- pages : ajouter, dupliquer, supprimer, renommer, réordonner, copier des éléments, aperçu, export */
    var expScope = 'cur';
    function PG() { if (!S.pg) S.pg = pagesDefault(); return S.pg; }
    function pgName(i) { var p = PG().list[i]; return (p && p.nm) || tr('pj_pg_n', i + 1); }
    function pgBase() { return { fm: S.fm, cw: S.cw, ch: S.ch, grid: S.grid, gl: S.gl || [] }; }
    function pgSaveJson() { var P = PG(); P.list[P.cur].json = JSON.stringify(pageObj(S)); }
    /* Quitte la page affichée : garde son contenu et sa photo de fond à part. */
    function pgLeave() {
      var P = PG(), id = P.list[P.cur].id; pgSaveJson();
      if (S.bg.img && imgs.bg) { imgs['bg_' + id] = imgs.bg; srcs['bg_' + id] = srcs.bg; } else { delete imgs['bg_' + id]; delete srcs['bg_' + id]; }
      delete imgs.bg; delete srcs.bg;
    }
    /* Affiche la page i comme page de travail. */
    function pgShow(i) {
      var P = PG(), pg = P.list[i], o = {}, t, k = 'bg_' + pg.id;
      try { o = JSON.parse(pg.json || '{}'); } catch (e) { o = {}; }
      t = fromSnap(JSON.stringify(Object.assign(pgBase(), o)));
      S.bg = t.bg; S.bgi = t.bgi; S.dc = t.dc; S.dcc = t.dcc; S.els = t.els;
      if (imgs[k]) { imgs.bg = imgs[k]; srcs.bg = srcs[k]; delete imgs[k]; delete srcs[k]; } else { delete imgs.bg; delete srcs.bg; }
      S.bg.img = t.bgHas ? (imgs.bg || null) : null;
      P.cur = i; sel = null; msel = []; bgKey = ''; bgImgVer++;
    }
    /* Contenu d'une page sous forme de scène (sans toucher à la page affichée). */
    function pgScene(i) {
      var P = PG(); if (i === P.cur) return S;
      var pg = P.list[i], o = {}, t; try { o = JSON.parse(pg.json || '{}'); } catch (e) { o = {}; }
      t = fromSnap(JSON.stringify(Object.assign(pgBase(), o))); t.bg.img = t.bgHas ? (imgs['bg_' + pg.id] || null) : null; return t;
    }
    function pgAfter() { fontsThen(); push(); renderPanel(); redraw(); }
    function pgGo(i) { var P = PG(); if (i === P.cur || i < 0 || i >= P.list.length) return; pgLeave(); pgShow(i); pgAfter(); }
    function pgAdd() {
      var P = PG(); if (P.list.length >= MAXPAGES) { ctx.toast(tr('pj_pg_max', MAXPAGES)); return; }
      var cur = pageObj(S), o = { bg: cur.bg, bgi: cur.bgi, bgHas: false, dc: cur.dc, dcc: cur.dcc, els: [] };
      pgLeave(); P.list.splice(P.cur + 1, 0, { id: 'p' + uid(), nm: '', json: JSON.stringify(o) }); pgShow(P.cur + 1); pgAfter();
    }
    function pgDup(i) {
      var P = PG(); if (P.list.length >= MAXPAGES) { ctx.toast(tr('pj_pg_max', MAXPAGES)); return; }
      if (i === P.cur) pgSaveJson();
      var src = P.list[i], o = {}, id = 'p' + uid(), bgI = i === P.cur ? imgs.bg : imgs['bg_' + src.id], bgS = i === P.cur ? srcs.bg : srcs['bg_' + src.id], gm = {};
      try { o = JSON.parse(src.json || '{}'); } catch (e) { o = {}; }
      o.els = (o.els || []).map(function (e) { var c = JSON.parse(JSON.stringify(e)); c.id = uid(); if (c.gid) { gm[c.gid] = gm[c.gid] || ('g' + uid()); c.gid = gm[c.gid]; } return c; });
      if (bgI && o.bgHas) { imgs['bg_' + id] = bgI; srcs['bg_' + id] = bgS; }
      P.list.splice(i + 1, 0, { id: id, nm: src.nm ? (src.nm + ' 2').slice(0, 30) : '', json: JSON.stringify(o) });
      if (i < P.cur) P.cur++;
      push(); renderPanel(); redraw();
    }
    function pgDel(i) {
      var P = PG(); if (P.list.length < 2) { ctx.toast(tr('pj_pg_last')); return; }
      if (!window.confirm(tr('pj_pg_del_q'))) return;
      if (i === P.cur) { pgLeave(); P.list.splice(i, 1); pgShow(Math.min(i, P.list.length - 1)); }
      else { P.list.splice(i, 1); if (i < P.cur) P.cur--; }
      pgAfter();
    }
    function pgMove(i, d) {
      var P = PG(), j = i + d; if (j < 0 || j >= P.list.length) return;
      var t = P.list[i]; P.list[i] = P.list[j]; P.list[j] = t;
      if (P.cur === i) P.cur = j; else if (P.cur === j) P.cur = i;
      push(); renderPanel();
    }
    function pgCopyTo(j) {
      var P = PG(), ids = msel.length > 1 ? msel.slice() : (sel ? [sel] : []), els = ids.map(getEl).filter(Boolean), o = {}, gm = {};
      if (!els.length) { ctx.toast(tr('pj_pg_none')); return; }
      if (!(j >= 0 && j < P.list.length) || j === P.cur) { ctx.toast(tr('pj_pg_same')); return; }
      try { o = JSON.parse(P.list[j].json || '{}'); } catch (e) { o = {}; }
      o.els = o.els || [];
      els.forEach(function (e) { var c = JSON.parse(JSON.stringify(e)); c.id = uid(); if (c.gid) { gm[c.gid] = gm[c.gid] || ('g' + uid()); c.gid = gm[c.gid]; } o.els.push(c); });
      P.list[j].json = JSON.stringify(o); push(); ctx.toast(tr('pj_pg_copied', j + 1), 'success'); renderPanel();
    }
    function pgsPanelHtml() {
      var P = PG(), n = P.list.length;
      var rows = P.list.map(function (p, i) {
        function bt(act, icn, lab, dis) { return '<button type="button" class="ds-ib ic" data-pg="' + act + '" data-i="' + i + '" title="' + esc(tr(lab)) + '" aria-label="' + esc(tr(lab)) + '"' + (dis ? ' disabled' : '') + '>' + ic(icn) + '</button>'; }
        return '<div class="ds-pg' + (i === P.cur ? ' on' : '') + '"><button type="button" class="ds-pgth" data-pg="go" data-i="' + i + '" aria-pressed="' + (i === P.cur) + '" aria-label="' + esc(pgName(i)) + '"><canvas data-pgt="' + i + '" width="84" height="84"></canvas></button>' +
          '<div class="ds-pgm"><input type="text" class="text-input" data-pgname="' + i + '" maxlength="30" value="' + esc(p.nm) + '" placeholder="' + esc(tr('pj_pg_n', i + 1)) + '" aria-label="' + esc(tr('pj_pg_name')) + '">' +
          '<div class="ds-pgb">' + bt('up', 'up', 'pj_pg_up', i === 0) + bt('down', 'down', 'pj_pg_down', i === n - 1) + bt('dup', 'copy', 'pj_pg_dup', n >= MAXPAGES) + bt('del', 'trash', 'pj_pg_del', n < 2) + '</div></div></div>';
      }).join('');
      var opts = P.list.map(function (p, i) { return '<option value="' + i + '"' + (i === P.cur ? ' disabled' : '') + '>' + esc((i + 1) + ' · ' + pgName(i)) + '</option>'; }).join('');
      return '<div class="tb-card"><h4>' + esc(tr('pj_pg_title')) + ' (' + n + ')</h4><p class="ds-note">' + esc(tr('pj_pg_hint')) + '</p><div class="ds-pgs">' + rows + '</div>' +
        '<div class="ds-tags"><button type="button" data-pg="add"' + (n >= MAXPAGES ? ' disabled' : '') + '>' + esc(tr('pj_pg_add')) + '</button><button type="button" data-pg="all">' + esc(tr('pj_pg_all')) + '</button></div></div>' +
        (n > 1 ? '<div class="tb-card"><h4>' + esc(tr('pj_pg_copy_h')) + '</h4><div class="tb-add"><select id="ds-pgto" class="text-input" aria-label="' + esc(tr('pj_pg_copy_h')) + '">' + opts + '</select><button type="button" class="tb-mini" data-pg="copyto">' + esc(tr('pj_pg_copy')) + '</button></div></div>' : '');
    }
    function paintPgThumbs() {
      if (!panel) return;
      qa(panel, 'canvas[data-pgt]').forEach(function (cnv) {
        var i = +cnv.getAttribute('data-pgt'), d = dims(S), w = 84, h = Math.max(1, Math.round(w * d[1] / d[0]));
        if (h > 84) { h = 84; w = Math.max(1, Math.round(h * d[0] / d[1])); }
        cnv.width = w; cnv.height = h; try { drawScene(cnv.getContext('2d'), w, h, pgScene(i), imgs, null); } catch (e) { /* page illisible : vignette vide */ }
      });
    }
    function pgPreviewAll() {
      loadFonts(usedFonts(), function () {
        var P = PG(), n = P.list.length, d = dims(S), w = 640, h = Math.max(1, Math.round(w * d[1] / d[0])), ov = document.createElement('div'), list;
        ov.className = 'ds-pgv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', tr('pj_pg_all'));
        ov.innerHTML = '<div class="ds-pgvh"><b>' + esc(tr('pj_pg_all')) + ' (' + n + ')</b><button type="button" class="btn btn-primary" data-pgv="x">' + esc(tr('pj_pg_close')) + '</button></div><div class="ds-pgvl"></div>';
        list = ov.querySelector('.ds-pgvl');
        P.list.forEach(function (p, i) {
          var fig = document.createElement('figure'), cnv = document.createElement('canvas'), cap = document.createElement('figcaption');
          cnv.width = w; cnv.height = h; try { drawScene(cnv.getContext('2d'), w, h, pgScene(i), imgs, null); } catch (e) { /* page illisible */ }
          cap.textContent = (i + 1) + ' / ' + n + ' · ' + pgName(i); fig.appendChild(cnv); fig.appendChild(cap);
          fig.addEventListener('click', function () { ov.remove(); pgGo(i); }); list.appendChild(fig);
        });
        ov.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('[data-pgv="x"]')) ov.remove(); });
        ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.remove(); });
        document.body.appendChild(ov); var xb = ov.querySelector('[data-pgv="x"]'); if (xb && xb.focus) xb.focus();
      });
    }
    function renderScope() {
      var sc = q(host, '#ds-expscope'); if (!sc) return; var n = S.pg ? S.pg.list.length : 1;
      if (simple || n < 2) { sc.hidden = true; sc.innerHTML = ''; expScope = 'cur'; return; }
      sc.hidden = false;
      sc.innerHTML = '<label class="ds-lbl">' + esc(tr('pj_pg_scope')) + '</label>' + seg(['cur', 'all'], expScope, 'data-exps', function (v) { return v === 'all' ? tr('pj_pg_every', n) : tr('pj_pg_cur'); }) + (expScope === 'all' ? '<p class="ds-note">' + esc(tr('pj_pg_zip')) + '</p>' : '');
    }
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
      EDIT = true; try { drawScene(c, w, h, S, imgs, ensureBg(w, h)); } finally { EDIT = false; }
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
      drawAids(c, w, h, k);
      if (el && tool === 'sel') drawSel(c, el, k);
    }
    function drawSel(c, el, k) {
      var hd = handles(el), g = hd.g;
      c.save(); c.translate(g.cx, g.cy); c.rotate(g.rot * PI / 180);
      c.strokeStyle = '#1d4f91'; c.lineWidth = 2 * k; c.setLineDash(el.lock ? [4 * k, 4 * k] : []); c.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h); c.restore();
      if (el.lock || el.t === 'draw') return;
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
      var keepBg = S.bg.img, oldP = S.pg, oldId = oldP && oldP.list[oldP.cur] ? oldP.list[oldP.cur].id : '', n = fromSnap(json), nid = n.pg.list[n.pg.cur].id;
      if (oldId && nid !== oldId) { /* la page affichée change : on met la photo de fond de l'ancienne de côté et on reprend celle de la nouvelle */
        if (keepBg && imgs.bg) { imgs['bg_' + oldId] = imgs.bg; srcs['bg_' + oldId] = srcs.bg; }
        delete imgs.bg; delete srcs.bg; var bk = 'bg_' + nid;
        if (imgs[bk]) { imgs.bg = imgs[bk]; srcs.bg = srcs[bk]; delete imgs[bk]; delete srcs[bk]; }
        keepBg = null; msel = [];
      }
      S = n; S.bg.img = n.bgHas ? (imgs.bg || keepBg || null) : null; if (!getEl(sel)) sel = null; bgKey = ''; panelDirty = true; bgImgVer++;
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
      var pl = q(bar, '[data-pgl]'); if (pl) pl.textContent = (S.pg ? S.pg.cur + 1 : 1) + '/' + (S.pg ? S.pg.list.length : 1);
    }
    /* ---- éléments */
    function addEl(el) { S.els.push(el); sel = el.id; if (tab === 'tpl' || tab === 'bg' || tab === 'fmt' || tab === 'prj') tab = 'set'; fontsThen(); push(); renderPanel(); redraw(); }
    function inkNow() { return inkOnBg(S.bg); }
    function addText(key) {
      var p = TXT_PRESETS[key], n = S.els.length;
      addEl(newText({ txt: tr(p.key), f: p.f, b: p.b, sz: p.sz, col: inkNow(), y: clamp(0.3 + (n % 5) * 0.1, 0.1, 0.9), w: key === 'price' ? 0.5 : 0.84, up: key === 'cta' }));
    }
    function addIdea(id) { addEl(newText({ txt: tr('id_' + id), f: 'lora', b: false, sz: 5.2, col: inkNow(), y: 0.5, w: 0.8, lh: 135 })); }
    function addImage(file) {
      fileToImage(file, function (img, data) {
        if (!img) { ctx.toast(ctx.t('unavailable')); return; }
        var iid = uid(); imgs[iid] = img; srcs[iid] = data; addEl(newImg(iid, { w: 0.6 }));
      });
    }
    function dupEl(el) { var cp = JSON.parse(JSON.stringify(el)); cp.id = uid(); delete cp.gid; cp.x = clamp(cp.x + 0.03, 0, 1); cp.y = clamp(cp.y + 0.03, 0, 1); cp.lock = false; var i = S.els.indexOf(el); S.els.splice(i + 1, 0, cp); sel = cp.id; push(); renderPanel(); redraw(); }
    function delEl(el) { var i = S.els.indexOf(el); if (i < 0) return; S.els.splice(i, 1); if (sel === el.id) sel = null; msel = msel.filter(function (id) { return id !== el.id; }); loneGroups(); push(); renderPanel(); redraw(); }
    function moveZ(el, dir) { var i = S.els.indexOf(el), j = dir === 'front' ? S.els.length - 1 : dir === 'back' ? 0 : i + dir; if (j < 0 || j >= S.els.length || j === i) return; S.els.splice(i, 1); S.els.splice(j, 0, el); push(); renderPanel(); redraw(); }
    function alignEl(el, where) {
      var g = geo(el), m = Math.min(g.W, g.H) * 0.05;
      if (where === 'top') el.y = (g.h / 2 + m) / g.H; else if (where === 'bottom') el.y = 1 - (g.h / 2 + m) / g.H; else if (where === 'middle') el.y = 0.5;
      else if (where === 'left') el.x = (g.w / 2 + m) / g.W; else if (where === 'right') el.x = 1 - (g.w / 2 + m) / g.W; else el.x = 0.5;
      push(); renderPanel(); redraw();
    }
    /* ---- ajouter des éléments : formes, icônes, cadres photo, composants prêts */
    function accent() { return lum(inkNow()) > 0.5 ? '#f2c94c' : '#1d4f91'; }
    function addShape(kind) {
      var d = dims(S), r = d[0] / d[1], sa = SHAPE_ADD[kind] || [0.3, 1], w = sa[0], h = w * sa[1] * r, y = (kind === 'wave' || kind === 'arc') ? 1 - h / 2 : 0.5;
      addEl(newShape({ kind: kind, w: w, h: h, col: accent(), x: 0.5, y: y, bw: kind === 'ring' ? 8 : kind === 'rframe' ? 6 : 0 }));
    }
    function addIcon(id) { addEl(newIcon({ ic: id, w: 0.16, col: accent(), x: 0.5, y: 0.5 })); }
    function addFrame(fr, mk) { var d = dims(S), w = Math.min(0.72, 0.62 * d[1] / (d[0] * fr)); addEl(newImg('', { fr: fr, mk: mk || 'none', w: w, y: 0.5 })); }
    /* Composants inspirés des affiches professionnelles : plusieurs éléments liés (groupe), tous modifiables. d = [largeur, hauteur] ; Y = hauteur du centre. */
    function buildSticker(id, d, Y) {
      d = d || dims(S); var r = d[0] / d[1], g = 'g' + uid().slice(1, 7), out = [], A = accent();
      function sq(w) { return w * r; }
      function T(txt, o) { return newText(Object.assign({ txt: txt, f: 'mon', b: true, sz: 3.6, col: '#ffffff', w: 0.5, gid: g }, o)); }
      function Sh(o) { return newShape(Object.assign({ gid: g }, o)); }
      function Ic(o) { return newIcon(Object.assign({ gid: g }, o)); }
      if (id === 'bar') {
        Y = Y == null ? 0.88 : Y;
        out.push(Sh({ kind: 'rect', x: 0.5, y: Y, w: 0.86, h: sq(0.1), rad: 100, col: '#1d4f91', sh: true, nm: tr('st_bar') }), Sh({ kind: 'circle', x: 0.14, y: Y, w: 0.075, h: sq(0.075), col: '#ffffff' }), Ic({ ic: 'call', x: 0.14, y: Y, w: 0.045, col: '#1d4f91' }), T(tr('ph_phone'), { x: 0.58, y: Y, w: 0.62, sz: 4.2 }));
      } else if (id === 'badge') {
        Y = Y == null ? 0.2 : Y;
        out.push(Sh({ kind: 'circle', x: 0.5, y: Y, w: 0.24, h: sq(0.24), col: '#f2c94c', sh: true }), Sh({ kind: 'ring', x: 0.5, y: Y, w: 0.28, h: sq(0.28), col: '#ffffff', bw: 4 }), T('20', { x: 0.5, y: Y - 0.015, w: 0.3, sz: 13, f: 'ant', b: false, col: '#14263f' }), T(tr('ph_mon'), { x: 0.5, y: Y + 0.055, w: 0.3, sz: 4.2, col: '#14263f' }));
      } else if (id === 'ticket') {
        Y = Y == null ? 0.3 : Y;
        out.push(Sh({ kind: 'ticket', x: 0.5, y: Y, w: 0.52, h: sq(0.15), rot: -8, col: '#f2c94c', sh: true }), T(tr('ph_new'), { x: 0.5, y: Y, w: 0.46, rot: -8, sz: 7, f: 'ant', b: false, col: '#14263f' }));
      } else if (id === 'price') {
        Y = Y == null ? 0.7 : Y;
        out.push(Sh({ kind: 'rect', x: 0.5, y: Y, w: 0.5, h: sq(0.3), rad: 14, col: '#ffffff', sh: true }), T(tr('ph_from'), { x: 0.5, y: Y - 0.07, w: 0.44, sz: 3.4, col: '#4a5b73' }), T(tr('ph_price'), { x: 0.5, y: Y + 0.02, w: 0.46, sz: 15, f: 'ant', b: false, col: '#e63946' }));
      } else if (id === 'qr') {
        Y = Y == null ? 0.75 : Y;
        out.push(Sh({ kind: 'rect', x: 0.5, y: Y, w: 0.3, h: sq(0.3), rad: 8, col: '#ffffff', sh: true }), Ic({ ic: 'qrbox', x: 0.5, y: Y - 0.015, w: 0.22, col: '#14263f' }), T(tr('ph_qr'), { x: 0.5, y: Y + sq(0.3) / 2 + 0.03, w: 0.4, sz: 3, col: inkNow() }));
      } else if (id === 'check') {
        Y = Y == null ? 0.6 : Y;
        ['ph_chk1', 'ph_chk2', 'ph_chk3'].forEach(function (k, i) { var yy = Y + (i - 1) * 0.075; out.push(Ic({ ic: 'check', x: 0.16, y: yy, w: 0.06, col: '#2f9e44' }), T(tr(k), { x: 0.56, y: yy, w: 0.66, sz: 4.2, al: 'l', col: inkNow() })); });
      } else if (id === 'glass') {
        Y = Y == null ? 0.9 : Y;
        out.push(Sh({ kind: 'rect', x: 0.5, y: Y, w: 0.9, h: sq(0.11), rad: 60, col: '#ffffff', op: 26, bw: 2, bc: '#ffffff' }), Ic({ ic: 'call', x: 0.12, y: Y, w: 0.05, col: '#ffffff' }), T(tr('ph_phone'), { x: 0.36, y: Y, w: 0.4, sz: 3.6 }), Ic({ ic: 'globe', x: 0.62, y: Y, w: 0.05, col: '#ffffff' }), T('www.exemple.com', { x: 0.82, y: Y, w: 0.3, sz: 3 }));
      } else if (id === 'wave') {
        Y = Y == null ? 0.88 : Y;
        out.push(Sh({ kind: 'wave', x: 0.5, y: Y - 0.015, w: 1.02, h: sq(0.2), col: '#1d4f91', op: 55 }), Sh({ kind: 'wave', x: 0.5, y: Y + 0.03, w: 1.02, h: sq(0.2), col: '#14263f' }));
      }
      return out;
    }
    function addTitle(id) {
      var d = dims(S), def = TT[id]; if (!def) return;
      var out = buildTitle(id, d, { cx: 0.5, cy: 0.5, bw: Math.min(0.8, 0.5 / (def.a * d[0] / d[1])) });
      if (!out.length) return;
      S.els = S.els.concat(out); sel = out[out.length - 1].id; msel = []; if (tab === 'tpl' || tab === 'bg' || tab === 'fmt' || tab === 'prj') tab = 'set';
      fontsThen(); push(); renderPanel(); redraw();
    }
    function addSticker(id) {
      var out = buildSticker(id); if (!out.length) return;
      S.els = S.els.concat(out); sel = out[out.length - 1].id; msel = []; if (tab === 'tpl' || tab === 'bg' || tab === 'fmt' || tab === 'prj') tab = 'set';
      fontsThen(); push(); renderPanel(); redraw();
    }
    /* ---- sélection multiple, groupes, alignement, répartition */
    function selSet() { msel = msel.filter(function (id) { return !!getEl(id); }); return msel.length ? msel.slice() : (sel && getEl(sel) ? [sel] : []); }
    function groupSel() { var ids = selSet(); if (ids.length < 2) return; var g = 'g' + uid().slice(1, 7); ids.forEach(function (id) { getEl(id).gid = g; }); push(); renderPanel(); redraw(); }
    function ungroupSel() { var gs = {}; selSet().forEach(function (id) { var e = getEl(id); if (e && e.gid) gs[e.gid] = 1; }); S.els.forEach(function (e) { if (e.gid && gs[e.gid]) delete e.gid; }); push(); renderPanel(); redraw(); }
    function dupSel() {
      var ids = selSet(), map = {}, added = [];
      S.els.filter(function (e) { return ids.indexOf(e.id) >= 0; }).forEach(function (e) {
        var cp = JSON.parse(JSON.stringify(e)); cp.id = uid(); cp.x = clamp(cp.x + 0.03, -0.3, 1.3); cp.y = clamp(cp.y + 0.03, -0.3, 1.3); cp.lock = false;
        if (cp.gid) { map[cp.gid] = map[cp.gid] || 'g' + uid().slice(1, 7); cp.gid = map[cp.gid]; }
        added.push(cp);
      });
      if (!added.length) return; S.els = S.els.concat(added); sel = added[added.length - 1].id; msel = added.map(function (e) { return e.id; }); push(); renderPanel(); redraw();
    }
    function delSel() { var ids = selSet(); if (!ids.length) return; S.els = S.els.filter(function (e) { return ids.indexOf(e.id) < 0; }); loneGroups(); if (ids.indexOf(sel) >= 0) sel = null; msel = []; push(); renderPanel(); redraw(); }
    function loneGroups() { var n = {}; S.els.forEach(function (e) { if (e.gid) n[e.gid] = (n[e.gid] || 0) + 1; }); S.els.forEach(function (e) { if (e.gid && n[e.gid] < 2) delete e.gid; }); }
    function boxN(el) { var b = aabb(el); return { l: el.x - b.w / 2 / b.W, r: el.x + b.w / 2 / b.W, t: el.y - b.h / 2 / b.H, b: el.y + b.h / 2 / b.H }; }
    function alignSel(where) {
      var els = selSet().map(getEl).filter(function (e) { return e && !e.lock; }); if (els.length < 2) return;
      var bx = els.map(boxN), L = Math.min.apply(null, bx.map(function (b) { return b.l; })), R = Math.max.apply(null, bx.map(function (b) { return b.r; })), T = Math.min.apply(null, bx.map(function (b) { return b.t; })), B = Math.max.apply(null, bx.map(function (b) { return b.b; }));
      els.forEach(function (e, i) {
        var b = bx[i];
        if (where === 'l') e.x += L - b.l; else if (where === 'r') e.x += R - b.r; else if (where === 'c') e.x += (L + R) / 2 - (b.l + b.r) / 2;
        else if (where === 't') e.y += T - b.t; else if (where === 'b') e.y += B - b.b; else if (where === 'm') e.y += (T + B) / 2 - (b.t + b.b) / 2;
      });
      push(); renderPanel(); redraw();
    }
    function distSel(dir) {
      var els = selSet().map(getEl).filter(function (e) { return e && !e.lock; }); if (els.length < 3) return;
      var hz = dir === 'h', items = els.map(function (e) { var b = boxN(e); return { e: e, a: hz ? b.l : b.t, z: hz ? b.r : b.b }; }).sort(function (p, q2) { return (p.a + p.z) - (q2.a + q2.z); });
      var span = items[items.length - 1].z - items[0].a, sum = items.reduce(function (s, it) { return s + (it.z - it.a); }, 0), gap = (span - sum) / (items.length - 1), cur = items[0].z;
      items.forEach(function (it, i) { if (i === 0 || i === items.length - 1) return; var len = it.z - it.a, na = cur + gap, dlt = na - it.a; if (hz) it.e.x += dlt; else it.e.y += dlt; cur = na + len; });
      push(); renderPanel(); redraw();
    }
    function cropTo(el, r) {
      if (!r) { el.crop = { l: 0, t: 0, r: 0, b: 0 }; } else {
        var img = imgs[el.iid]; if (!img) return;
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, ir = iw / ih, cl = 0, ct = 0;
        if (ir > r) cl = Math.min(45, (1 - r / ir) / 2 * 100); else ct = Math.min(45, (1 - ir / r) / 2 * 100);
        el.crop = { l: +cl.toFixed(1), r: +cl.toFixed(1), t: +ct.toFixed(1), b: +ct.toFixed(1) };
      }
      push(); renderPanel(); redraw();
    }
    function replaceImgFile(el, file) {
      if (el.fr) { fillTarget = el.id; fillFrame(file); return; }
      fileToImage(file, function (img, data) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } var iid = uid(); imgs[iid] = img; srcs[iid] = data; el.iid = iid; push(); renderPanel(); redraw(); });
    }
    /* ---- Modèles officiels (publiés par l'administrateur) */
    function offOk() { try { return !!(ctx.call && ctx.getUser && ctx.getUser()); } catch (e) { return false; } }
    function startOfficial(force) {
      if (!offOk()) { off.st = 'none'; return; }
      if (off.st === 'load' || (off.st === 'ok' && !force)) return;
      off.st = 'load';
      var pr; try { pr = ctx.call('tpl_lib', { op: 'list' }); } catch (e) { pr = Promise.reject(e); }
      pr.then(function (j) {
        off.list = (j && j.templates) || []; off.cats = (j && j.cats) || []; off.admin = !!(j && j.admin); off.st = 'ok';
      }, function () { off.st = 'err'; }).then(function () { if (host.isConnected && (tab === 'tpl' || tab === 'prj')) renderPanel(); });
    }
    /* Nom d'une catégorie : catégories de la liste (traduites) ou catégories créées par l'administrateur (nom libre). */
    function catLabel(c) {
      if (/^x:/.test(c)) { var all = (off.cats || []).concat(admCats || []); for (var i = 0; i < all.length; i++) if (all[i].id === c) return all[i].name; return c.slice(2); }
      return tr('tpc_' + c);
    }
    function offCat(t) { return t.cat === 'biz' ? 'corp' : t.cat; }
    function money(n) { return '$' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); }
    function errMsg(e) {
      var m = String((e && e.message) || '');
      if (/Solde insuffisant/.test(m)) return tr('tp_nofunds');
      if (!m || /^(login|fail|slow)$/.test(m)) return tr('tp_off_fail');
      return m;
    }
    function offHtml() {
      if (off.st === 'none') return '';
      var rows = off.list.filter(function (t) { return tplCat === 'all' || offCat(t) === tplCat; });
      if (off.st === 'ok' && !rows.length) return '';
      var h = '<h4 class="ds-offh">' + esc(tr('tp_off')) + '</h4>';
      if (off.st === 'load' || off.st === 'idle') return h + '<p class="ds-note">' + esc(tr('tp_off_load')) + '</p>';
      if (off.st === 'err') return h + '<p class="ds-note">' + esc(tr('tp_off_err')) + '</p>';
      return h + '<div class="ds-tpls">' + rows.map(function (t) {
        var tag = t.premium ? '<span class="pm' + (t.owned ? ' ok' : '') + '">' + ic(t.owned ? 'unlock' : 'lock') + esc(t.owned ? tr('tp_owned') : money(t.price)) + '</span>' : '';
        return '<button type="button" data-otpl="' + esc(t.id) + '"' + (t.desc ? ' title="' + esc(t.desc) + '"' : '') + '><img alt="" loading="lazy" src="' + esc(t.thumb) + '">' + tag + esc(t.title) + '</button>';
      }).join('') + '</div>';
    }
    function tplPanelHtml() {
      var list = TPLS.filter(function (id) { return (id === 'blank' || tplCat === 'all' || TPL_META[id] === tplCat) && hidShow('tpl', id); });
      var cats = TPL_CATS.concat((off.cats || []).map(function (c) { return c.id; }));
      return '<div class="ds-chips" role="group" aria-label="' + esc(tr('s_tplcats')) + '">' + cats.map(function (c) { return '<button type="button" data-tcat="' + esc(c) + '" class="' + (c === tplCat ? 'on' : '') + '" aria-pressed="' + (c === tplCat) + '">' + esc(catLabel(c)) + '</button>'; }).join('') + '</div>' +
        offHtml() +
        hidBar('tpl') + '<div class="ds-tpls">' + list.map(function (id) { return hidWrap('tpl', id, '<button type="button" data-tpl="' + id + '"><canvas width="150" height="150" data-tpt="' + (id === 'blank' ? 'hi' : id) + '"' + (id === 'blank' ? ' style="opacity:.25"' : '') + '></canvas>' + esc(tr('tp_' + id)) + '</button>'); }).join('') + '</div>' +
        '<p class="ds-note">' + esc(tr('s_tpl_note')) + '</p>';
    }
    function admRow(id) {
      var lists = [admList || [], off.list || []];
      for (var k = 0; k < lists.length; k++) for (var i = 0; i < lists[k].length; i++) if (lists[k][i].id === id) return lists[k][i];
      return null;
    }
    function admFill(r) {
      admDesc = r ? (r.desc || '') : ''; admPrem = !!(r && r.premium); admPrice = r && r.premium && r.price ? String(r.price) : ''; admCatNew = ''; admPrev = null;
      if (r) { tplTitle = r.title || tplTitle; tplCatSel = offCat(r) || 'other'; }
    }
    function openOfficial(id, forAdmin) {
      ctx.call('tpl_lib', { op: 'get', id: id }).then(function (j) {
        var t = j && j.template; if (!t) throw new Error('x');
        openProject({ id: 'tpl:' + t.id, name: t.title, json: t.json, imgs: t.imgs || {}, edit: true });
        if (forAdmin) { curTpl = t.id; tplTitle = t.title; admMode = 'draw'; admFill(admRow(t.id)); tplCatSel = t.cat || tplCatSel || 'other'; } else { curTpl = ''; }
      }).catch(function (e) { ctx.toast(errMsg(e)); });
    }
    /* Modèle premium non débloqué : fenêtre d'aperçu + paiement avec le portefeuille (le serveur débite, crédite l'administrateur et note la transaction). */
    function closeDlg() { if (dlg && dlg.parentNode) dlg.parentNode.removeChild(dlg); dlg = null; }
    function dlgMsg(t, bad) { var m = dlg && dlg.querySelector('[data-dlgmsg]'); if (m) { m.textContent = t || ''; m.style.color = bad ? '#b3303f' : ''; } }
    function buyTpl(row, btn) {
      btn.disabled = true; dlgMsg(tr('tp_buying'));
      ctx.call('tpl_lib', { op: 'buy', id: row.id }).then(function (j) {
        off.list.forEach(function (t) { if (t.id === row.id) t.owned = true; });
        closeDlg();
        if (j && j.paid > 0) ctx.toast(tr('tp_unlocked').replace('{n}', money(j.newBalance)), 'success');
        if (host.isConnected) { renderPanel(); openOfficial(row.id, false); }
      }, function (e) { btn.disabled = false; dlgMsg(errMsg(e), true); });
    }
    function openUnlock(row) {
      closeDlg();
      var doc = host.ownerDocument, d = doc.createElement('div');
      d.className = 'ds-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', row.title);
      d.innerHTML = '<div class="ds-dlgc"><img alt="" data-dlgimg src="' + esc(row.thumb) + '"><h4>' + esc(row.title) + '<span class="ds-badge">' + esc(tr('tp_premium')) + '</span></h4>' +
        '<p class="ds-note" data-dlgdesc>' + esc(row.desc || '') + '</p><p class="ds-note">' + esc(tr('tp_unlock_hint')) + '</p><p class="ds-note" data-dlgmsg aria-live="polite"></p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" data-dlg="buy">' + esc(tr('tp_unlock_btn').replace('{n}', money(row.price))) + '</button><button type="button" class="btn btn-outline" data-dlg="close">' + esc(tr('tp_cancel')) + '</button></div></div>';
      d.addEventListener('click', function (e) {
        if (e.target === d) { closeDlg(); return; }
        var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
        var a = b.getAttribute('data-dlg'); if (a === 'close') closeDlg(); else if (a === 'buy') buyTpl(row, b);
      });
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDlg(); });
      doc.body.appendChild(d); dlg = d;
      var first = d.querySelector('[data-dlg="buy"]'); if (first && first.focus) first.focus();
      try {
        ctx.call('tpl_lib', { op: 'preview', id: row.id }).then(function (j) {
          var t = j && j.template; if (!t || dlg !== d) return;
          var im = d.querySelector('[data-dlgimg]'); if (im && t.prev) im.src = t.prev;
          var ds = d.querySelector('[data-dlgdesc]'); if (ds) ds.textContent = t.desc || '';
          if (t.owned) { off.list.forEach(function (x) { if (x.id === row.id) x.owned = true; }); closeDlg(); renderPanel(); openOfficial(row.id, false); }
        }, function () { /* l'aperçu de la liste suffit */ });
      } catch (e) { /* ignoré */ }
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
    /* Les champs du formulaire sont relus avant chaque nouvel affichage du panneau, pour ne rien perdre de ce qui est tapé. */
    function admSync() {
      var a = q(host, '#ds-at'); if (a) tplTitle = a.value;
      a = q(host, '#ds-ad'); if (a) admDesc = a.value;
      a = q(host, '#ds-ap'); if (a) admPrice = a.value;
      a = q(host, '#ds-acn'); if (a) admCatNew = a.value;
    }
    function admReset() { curTpl = ''; tplTitle = ''; admDesc = ''; admPrem = false; admPrice = ''; admCatNew = ''; admPrev = null; admMode = 'draw'; renderPanel(); }
    function admCatPayload() {
      var nn = String(admCatNew || '').trim();
      if (nn.length >= 2) return { cat: 'x', catName: nn };
      if (/^x:/.test(tplCatSel)) return { cat: tplCatSel, catName: catLabel(tplCatSel) };
      return { cat: tplCatSel, catName: '' };
    }
    function admCheck() {
      admSync();
      var title = String(tplTitle || '').trim(), inp = q(host, '#ds-at');
      if (title.length < 2) { admMsg(tr('ad_name'), true); if (inp) inp.focus(); return null; }
      if (admPrem && !(Number(admPrice) > 0)) { admMsg(tr('ad_price_need'), true); var pi = q(host, '#ds-ap'); if (pi) pi.focus(); return null; }
      return title;
    }
    /* Réduit une image en JPEG léger (le serveur limite l'aperçu) : on baisse la qualité puis la taille jusqu'à entrer dans la limite. */
    function shrinkJpeg(src, maxPx, maxLen, cb) {
      var im = new Image();
      im.onload = function () {
        var w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, kk = Math.min(1, maxPx / Math.max(w0, h0)), qs = [0.78, 0.66, 0.54, 0.42];
        for (var pass = 0; pass < 4; pass++) {
          var c = mkCanvas(Math.max(1, Math.round(w0 * kk)), Math.max(1, Math.round(h0 * kk))), g = c.getContext('2d');
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          for (var i = 0; i < qs.length; i++) { var out = c.toDataURL('image/jpeg', qs[i]); if (out.length <= maxLen) { cb(out); return; } }
          kk *= 0.75;
        }
        cb(null);
      };
      im.onerror = function () { cb(null); };
      im.src = src;
    }
    function admPrevFile(file) {
      fileToImage(file, function (img, data) {
        if (!img) { admMsg(tr('s_ph_fail'), true); return; }
        shrinkJpeg(data, 260, 55000, function (th) {
          shrinkJpeg(data, 640, 100000, function (pv) {
            if (!th || !pv) { admMsg(tr('s_ph_fail'), true); return; }
            admSync(); admPrev = { thumb: th, prev: pv }; renderPanel();
          });
        });
      });
    }
    function loadAdminList() {
      if (!off.admin) return;
      ctx.call('tpl_admin', { op: 'list' }).then(function (j) {
        var before = JSON.stringify(admCats), redraw2 = admSyncCat;
        admList = (j && j.templates) || []; admCats = (j && j.cats) || [];
        if (admSyncCat) { admSyncCat = false; var r = curTpl && admRow(curTpl); if (r) tplCatSel = offCat(r) || tplCatSel; }
        if (tab === 'prj' && (redraw2 || before !== JSON.stringify(admCats))) { admSync(); renderPanel(); } else paintAdminList();
      }, function (e) { admMsg(errMsg(e), true); });
    }
    function paintAdminList() {
      var box = q(host, '#ds-alist'); if (!box) return;
      var list = admList;
      box.innerHTML = !list ? '<p class="ds-note">…</p>' : list.length ? list.map(function (r) {
        var pub = r.status === 'published';
        return '<div class="ds-prj"><img alt="" src="' + esc(r.thumb || '') + '"><span>' + esc(r.title) + '<small>' + esc(catLabel(r.cat)) + ' · ' + esc(tr(pub ? 'ad_pub_s' : 'ad_draft_s')) + ' · ' + esc(r.premium ? tr('tp_premium') + ' ' + money(r.price) : tr('ad_free')) + '</small></span>' +
          '<button type="button" class="tb-mini" data-adm="open" data-id="' + esc(r.id) + '">' + esc(tr('pj_open')) + '</button>' +
          '<button type="button" class="tb-mini alt" data-adm="info" data-id="' + esc(r.id) + '">' + esc(tr('ad_info')) + '</button>' +
          '<button type="button" class="tb-mini alt" data-adm="toggle" data-id="' + esc(r.id) + '" data-st="' + (pub ? 'draft' : 'published') + '">' + esc(tr(pub ? 'ad_unpub' : 'ad_publish')) + '</button>' +
          '<button type="button" class="tb-mini alt" data-adm="del" data-id="' + esc(r.id) + '">' + esc(tr('ad_del')) + '</button></div>';
      }).join('') : '<p class="ds-note">' + esc(tr('ad_none')) + '</p>';
    }
    function adminPanelHtml() {
      if (!off.admin) return '';
      var info = !!curTpl && admMode === 'info';
      var cats = TPL_CATS.filter(function (c) { return c !== 'all'; }).concat(['other']).concat((admCats.length ? admCats : off.cats || []).map(function (c) { return c.id; }));
      var typed = String(admCatNew || '').trim().length >= 2;
      return '<div class="tb-card ds-adm"><h4>' + esc(tr('ad_title')) + '</h4><p class="ds-note">' + esc(tr('ad_hint')) + '</p>' +
        (curTpl ? '<p class="ds-note"><b>' + esc(tr(info ? 'ad_editing_info' : 'ad_editing')) + '</b></p>' : '') +
        '<div class="mp-field"><label for="ds-at">' + esc(tr('ad_name')) + '</label><input id="ds-at" class="text-input" type="text" maxlength="60" value="' + esc(tplTitle) + '"></div>' +
        '<label class="ds-lbl">' + esc(tr('ad_cat')) + '</label><div class="ds-tags">' + cats.map(function (c) { return '<button type="button" data-acat="' + esc(c) + '" class="' + (c === tplCatSel && !typed ? 'on' : '') + '">' + esc(catLabel(c)) + '</button>'; }).join('') + '</div>' +
        '<div class="mp-field"><label for="ds-acn">' + esc(tr('ad_newcat')) + '</label><input id="ds-acn" class="text-input" type="text" maxlength="30" value="' + esc(admCatNew) + '" placeholder="' + esc(tr('ad_newcat_ph')) + '"></div>' +
        '<div class="mp-field"><label for="ds-ad">' + esc(tr('ad_desc')) + '</label><textarea id="ds-ad" class="text-input" rows="2" maxlength="160">' + esc(admDesc) + '</textarea></div>' +
        '<label class="ds-lbl">' + esc(tr('ad_access')) + '</label>' + seg(['0', '1'], admPrem ? '1' : '0', 'data-apm', function (v) { return tr(v === '1' ? 'ad_premium' : 'ad_free'); }) +
        (admPrem ? '<div class="mp-field"><label for="ds-ap">' + esc(tr('ad_price')) + '</label><input id="ds-ap" class="text-input" type="number" inputmode="decimal" min="0.5" max="500" step="0.5" value="' + esc(admPrice) + '"></div>' : '') +
        '<label class="ds-lbl">' + esc(tr('ad_prev')) + '</label><p class="ds-note">' + esc(tr('ad_prev_hint')) + '</p>' +
        '<div class="ds-prevrow">' + (admPrev ? '<img alt="" src="' + esc(admPrev.thumb) + '">' : '') + '<label class="tb-file"><input type="file" accept="image/*" data-aprev>' + esc(tr('ad_prev_pick')) + '</label>' + (admPrev ? '<button type="button" class="tb-mini alt" data-adm="prevrm">' + esc(tr('ad_prev_rm')) + '</button>' : '') + '</div>' +
        '<div class="mp-actions">' +
        (info ? '<button type="button" class="btn btn-primary" data-adm="meta">' + esc(tr('ad_meta')) + '</button><button type="button" class="btn btn-outline" data-adm="new">' + esc(tr('tp_cancel')) + '</button>'
          : '<button type="button" class="btn btn-primary" data-adm="pub">' + esc(tr(curTpl ? 'ad_update' : 'ad_publish')) + '</button><button type="button" class="btn btn-outline" data-adm="draft">' + esc(tr('ad_draft')) + '</button>' + (curTpl ? '<button type="button" class="btn btn-outline" data-adm="meta">' + esc(tr('ad_meta')) + '</button><button type="button" class="btn btn-outline" data-adm="new">' + esc(tr('ad_new')) + '</button>' : '')) +
        '</div><p class="ds-note" id="ds-amsg" aria-live="polite"></p>' +
        '<h4>' + esc(tr('ad_list')) + '</h4><div id="ds-alist"></div></div>';
    }
    function adminPublish(status) {
      if (admBusy) return;
      var title = admCheck(); if (!title) return;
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
          var thumb = tc.toDataURL('image/jpeg', 0.72), prev;
          if (admPrev) { thumb = admPrev.thumb; prev = admPrev.prev; }
          else if (admPrem) {
            var pw = 520, ph2 = Math.round(pw * d[1] / d[0]), pc = mkCanvas(pw, ph2);
            drawScene(pc.getContext('2d'), pw, ph2, S, imgs, null);
            prev = pc.toDataURL('image/jpeg', 0.7); if (prev.length > 100000) prev = pc.toDataURL('image/jpeg', 0.5); if (prev.length > 100000) prev = undefined;
          }
          var cc = admCatPayload();
          ctx.call('tpl_admin', { op: 'save', id: curTpl || undefined, title: title, cat: cc.cat, catName: cc.catName, desc: admDesc, premium: admPrem, price: admPrem ? Number(admPrice) : 0, status: status, json: snapOf(S), imgs: out, thumb: thumb, prev: prev }).then(function (j) {
            admBusy = false; curTpl = (j && j.id) || curTpl; off.st = 'idle'; admList = null; admCatNew = ''; admPrev = null; admSyncCat = true; admMode = 'draw';
            if (tab === 'prj') { renderPanel(); } startOfficial(true);
            ctx.toast(tr(status === 'published' ? 'ad_saved' : 'ad_saved_d'), 'success');
          }, function (e) { admBusy = false; admMsg(errMsg(e), true); });
        });
      }
      if (!left) { finish(); return; }
      need.forEach(function (k) { fitImg(srcs[k], function (r) { if (r) out[k] = r; else bad = true; if (--left === 0) finish(); }, 900); });
    }
    /* Modifier seulement les informations d'un modèle (titre, catégorie, description, prix, aperçu) sans toucher au dessin. */
    function admMeta() {
      if (admBusy || !curTpl) return;
      var title = admCheck(); if (!title) return;
      var cc = admCatPayload(), body = { op: 'meta', id: curTpl, title: title, cat: cc.cat, catName: cc.catName, desc: admDesc, premium: admPrem, price: admPrem ? Number(admPrice) : 0 };
      if (admPrev) { body.thumb = admPrev.thumb; body.prev = admPrev.prev; }
      admBusy = true; admMsg(tr('ad_wait'));
      ctx.call('tpl_admin', body).then(function () {
        admBusy = false; admCatNew = ''; admPrev = null; admSyncCat = true; admList = null; off.st = 'idle';
        if (tab === 'prj') renderPanel(); startOfficial(true);
        ctx.toast(tr('ad_saved_i'), 'success');
      }, function (e) { admBusy = false; admMsg(errMsg(e), true); });
    }
    function adminAct(act, id, st) {
      if (act === 'open') { openOfficial(id, true); return; }
      if (act === 'info') {
        var r = admRow(id); if (!r) return;
        curTpl = id; tplTitle = r.title; admFill(r); admMode = 'info'; renderPanel();
        var f = q(host, '.ds-adm'); if (f && f.scrollIntoView) { try { f.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { f.scrollIntoView(); } }
        return;
      }
      if (act === 'toggle') { ctx.call('tpl_admin', { op: 'status', id: id, status: st }).then(function () { admList = null; off.st = 'idle'; renderPanel(); startOfficial(true); }, function (e) { admMsg(errMsg(e), true); }); return; }
      if (act === 'del') {
        var go = true; try { go = window.confirm(tr('ad_confirm')); } catch (e) { go = true; }
        if (!go) return;
        ctx.call('tpl_admin', { op: 'delete', id: id }).then(function () { if (curTpl === id) { curTpl = ''; admMode = 'draw'; } admList = null; off.st = 'idle'; renderPanel(); startOfficial(true); ctx.toast(tr('ad_deleted'), 'success'); }, function (e) { admMsg(errMsg(e), true); });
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
    function setBgItem(key) {
      var pr = String(key).split(':'), it = BGLIB[pr[0]] && BGLIB[pr[0]][+pr[1]]; if (!it) return;
      if (S.bg.img) { S.bg.img = null; delete imgs.bg; delete srcs.bg; }
      S.bg = bgClean(it); S.bgi = PRESETS.indexOf(it); fixContrast(); bgKey = ''; push(); renderPanel(); redraw();
    }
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
      qa(panel, 'canvas[data-shpt]').forEach(function (c) {
        try {
          var k = c.getAttribute('data-shpt'), g = c.getContext('2d'), sa = SHAPE_ADD[k] || [0.3, 1], asp = clamp(sa[1], k === 'line' ? 0.16 : 0.38, 1);
          g.clearRect(0, 0, c.width, c.height);
          drawEl(g, c.width, c.height, newShape({ kind: k, x: 0.5, y: 0.5, w: 0.8, h: 0.8 * asp, col: '#28374f', rad: k === 'rect' ? 16 : 0, bw: k === 'ring' ? 44 : k === 'rframe' ? 30 : 0 }), {});
        } catch (e) { /* ignore */ }
      });
      qa(panel, 'canvas[data-stkt]').forEach(function (c) {
        try {
          var out = buildSticker(c.getAttribute('data-stkt'), [c.width, c.height], 0.5);
          drawScene(c.getContext('2d'), c.width, c.height, { bg: bgClean({ k: 'solid', c1: '#2f4261', c2: '#2f4261' }), dc: 'none', dcc: '', els: out }, {}, null);
        } catch (e) { /* ignore */ }
      });
      qa(panel, 'canvas[data-ttt]').forEach(function (c) {
        try {
          var id = c.getAttribute('data-ttt'), def = TT[id], rr = c.width / c.height, out = buildTitle(id, [c.width, c.height], { cx: 0.5, cy: 0.5, bw: Math.min(0.88, 0.8 / (def.a * rr)) });
          drawScene(c.getContext('2d'), c.width, c.height, { bg: bgClean({ k: 'solid', c1: '#1b2433', c2: '#1b2433' }), dc: 'none', dcc: '', els: out }, {}, null);
        } catch (e) { /* ignore */ }
      });
      qa(panel, 'canvas[data-bglt]').forEach(function (c) { try { var pr = c.getAttribute('data-bglt').split(':'); drawBg(c.getContext('2d'), c.width, c.height, bgClean(BGLIB[pr[0]][+pr[1]])); } catch (e) { /* ignore */ } });
      qa(panel, 'canvas[data-bgt]').forEach(function (c) { try { drawBg(c.getContext('2d'), 72, 72, bgClean(PRESETS[+c.getAttribute('data-bgt')])); } catch (e) { /* ignore */ } });
      paintTplThumbs();
    }
    function paintTplThumbs(again) {
      var used = {};
      qa(panel, 'canvas[data-tpt]').forEach(function (c) {
        try {
          var t = buildTpl(c.getAttribute('data-tpt')), f = FM[t.fm || S.fm] || FM.ig_post, w = c.width, h = Math.round(w * f[4] / f[3]); c.height = h;
          t.els.forEach(function (e) { if (e.t === 'text') used[e.f] = 1; });
          EDIT = 'thumb'; try { drawScene(c.getContext('2d'), w, h, { bg: bgClean(t.bg || PRESETS[t.bgi]), dc: t.dc, dcc: t.dcc, els: t.els }, imgs, null); } finally { EDIT = false; }
        } catch (e) { /* ignore */ }
      });
      if (again) return;
      /* Les polices des aperçus : celles de l'application tout de suite, les polices en ligne seulement pour la catégorie affichée (pour économiser les données). */
      var ids = Object.keys(used).filter(function (id) { var f = font(id); return tplCat !== 'all' || !f.g; });
      if (ids.length) loadFonts(ids, function () { if (host.isConnected && tab === 'tpl' && panel) paintTplThumbs(true); });
    }
    function tabsList() { return simple ? ['set', 'bg', 'fmt'] : ['tpl', 'els', 'ico', 'drw', 'bg', 'set', 'lay', 'fmt', 'pgs', 'prj']; }
    var TAB_IC = { tpl: 'tpl', els: 'plus', ico: 'sticker', drw: 'brush', bg: 'image', set: 'sliders', lay: 'layers', fmt: 'resize', pgs: 'pages', prj: 'folder' };
    function renderTabs() {
      var t = q(host, '.ds-tabs'); if (!t) return;
      t.innerHTML = tabsList().map(function (k) { return '<button type="button" data-tab="' + k + '" class="tb ' + (k === tab ? 'on' : '') + '" aria-pressed="' + (k === tab) + '">' + ic(TAB_IC[k] || 'plus') + '<span>' + esc(tr('t_' + k)) + '</span></button>'; }).join('');
    }
    /* ---- Éléments intégrés masqués (administrateur) */
    function loadHidden(force) {
      if (!offOk()) return;
      if (!force && Date.now() - HID_AT < 300000) return;
      HID_AT = Date.now();
      var pr; try { pr = ctx.call('tpl_lib', { op: 'hidden' }); } catch (e) { return; }
      pr.then(function (j) {
        if (!j || !j.hidden) return;
        HID_ADMIN = !!j.admin; hidApply(j.hidden); hidStore();
        if (host.isConnected && (tab === 'tpl' || tab === 'bg' || tab === 'set')) renderPanel();
      }, function () { /* hors ligne : on garde la dernière liste connue */ });
    }
    function keepScroll(fn) {
      var fl = panel && q(panel, '.ds-fonts'), a = panel ? panel.scrollTop : 0, b = fl ? fl.scrollTop : 0;
      fn();
      if (panel) { panel.scrollTop = a; var fl2 = q(panel, '.ds-fonts'); if (fl2) fl2.scrollTop = b; }
    }
    function hidToggle(spec) {
      var i = spec.indexOf(':'), kind = spec.slice(0, i), id = spec.slice(i + 1), hide;
      if (!HID_ADMIN || !HID[kind] || HID_PROT[kind][id]) return;
      hide = !isHid(kind, id);
      if (hide) HID[kind][id] = 1; else delete HID[kind][id];
      hidStore(); keepScroll(renderPanel);
      var pr; try { pr = ctx.call('tpl_admin', { op: 'hide', kind: kind, id: id, hidden: hide }); } catch (e) { pr = Promise.reject(e); }
      pr.then(function (j) { if (j && j.hidden) { hidApply(j.hidden); hidStore(); } ctx.toast(tr(hide ? 'hid_done' : 'hid_undone')); keepScroll(renderPanel); },
        function (e) { if (hide) delete HID[kind][id]; else HID[kind][id] = 1; hidStore(); keepScroll(renderPanel); ctx.toast(errMsg(e)); });
    }
    function hidResetKind(kind) {
      if (!HID_ADMIN || !HID[kind]) return;
      var go = true; try { go = window.confirm(tr('hid_reset_q')); } catch (e) { go = true; }
      if (!go) return;
      var pr; try { pr = ctx.call('tpl_admin', { op: 'hide_reset', kind: kind }); } catch (e2) { pr = Promise.reject(e2); }
      pr.then(function (j) { if (j && j.hidden) hidApply(j.hidden); hidStore(); ctx.toast(tr('hid_undone')); keepScroll(renderPanel); }, function (e3) { ctx.toast(errMsg(e3)); });
    }
    function renderPanel() {
      if (!panel) return; panelDirty = false; renderTabs(); loadHidden(false);
      var html = '';
      if (tab === 'tpl') { if (off.st === 'idle') startOfficial(false); html = tplPanelHtml(); }
      else if (tab === 'fmt') html = fmtPanelHtml(S, qual);
      else if (tab === 'pgs') html = pgsPanelHtml();
      else if (tab === 'bg') html = bgPanelHtml(S, ph, bgCat);
      else if (tab === 'els') html = elsPanelHtml(S, sel, ideaCat);
      else if (tab === 'ico') html = icoPanelHtml(icoGroup);
      else if (tab === 'drw') html = drwPanelHtml({ tool: tool, brush: brush, pts: penPts.length, wandTol: wandTol });
      else if (tab === 'lay') { msel = msel.filter(function (id) { return !!getEl(id); }); html = layPanelHtml(S, sel, msel, renId); }
      else if (tab === 'set') html = setPanelHtml(S, selEl(), cat, simple, { icoGroup: icoGroup, wandTol: wandTol });
      else if (tab === 'prj') html = '<div class="mp-field"><label for="ds-pn">' + esc(tr('pj_name')) + '</label><div class="tb-add"><input id="ds-pn" class="text-input" type="text" maxlength="40" value="' + esc(projName) + '"><button type="button" class="tb-mini" data-prj="save">' + esc(tr('pj_save')) + '</button></div></div><div id="ds-plist"><p class="ds-note">…</p></div>' + adminPanelHtml();
      panel.innerHTML = html; renderScope(); updBar();
      if (tab === 'pgs') loadFonts(usedFonts(), function () { if (host.isConnected && tab === 'pgs') paintPgThumbs(); });
      if (tab === 'bg' || tab === 'tpl' || tab === 'els' || tab === 'ico' || tab === 'set') paintThumbs();
      if (tab === 'ico') loadFonts(['mon', 'ant', 'car'], function () { if (host.isConnected && tab === 'ico') paintThumbs(); });
      if (tab === 'lay' && renId) { var rn = q(panel, 'input.rn'); if (rn) { rn.focus(); rn.select(); } }
      updQt();
      if (tab === 'bg') paintPhotos();
      if (tab === 'bg' || tab === 'tpl') { var ch = q(panel, '.ds-chips button.on'); if (ch && ch.parentNode) ch.parentNode.scrollLeft = Math.max(0, ch.offsetLeft - 24); }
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
    function renderSceneBlob(SS, type, cb) {
      var d = dims(SS), k = exportScale(d), c = mkCanvas(d[0] * k, d[1] * k), g = c.getContext('2d');
      g.scale(k, k); drawScene(g, d[0], d[1], SS, imgs, null);
      c.toBlob(function (blob) { cb(blob, d, k); }, type === 'png' ? 'image/png' : 'image/jpeg', 0.96);
    }
    function renderOut(type, cb) { loadFonts(usedFonts(), function () { renderSceneBlob(S, type, cb); }); }
    /* Exporte toutes les pages : PDF de plusieurs pages, ou un fichier ZIP contenant une image par page. */
    function exportAll(kind) {
      var msg = q(host, '#ds-msg'), n = PG().list.length, type = kind === 'png' ? 'png' : 'jpg', out = [], i = 0, base = fileBase();
      if (msg) msg.textContent = tr('s_wait');
      function fail() { if (msg) msg.textContent = ''; ctx.toast(ctx.t('unavailable')); }
      function finish() {
        if (msg) msg.textContent = '';
        if (kind === 'pdf') H.saveBlob(pdfFromJpegs(out.map(function (o) { return { jpeg: o.data, w: o.w, h: o.h }; }), (FM[S.fm] || FM.ig_post)[5] * out[0].k), base + '.pdf');
        else H.saveBlob(zipStore(out.map(function (o) { return { name: base + '-page' + (o.idx + 1) + (type === 'png' ? '.png' : '.jpg'), data: o.data }; })), base + '.zip');
      }
      function next() {
        if (i >= n) { finish(); return; }
        var idx = i++;
        renderSceneBlob(pgScene(idx), type, function (blob, d, k) {
          if (!blob) { fail(); return; }
          var fr = new FileReader(); fr.onerror = fail;
          fr.onload = function () { out.push({ data: new Uint8Array(fr.result), w: Math.round(d[0] * k), h: Math.round(d[1] * k), k: k, idx: idx }); setTimeout(next, 0); };
          fr.readAsArrayBuffer(blob);
        });
      }
      loadFonts(usedFonts(), next);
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
      if (expScope === 'all' && PG().list.length > 1 && (kind === 'png' || kind === 'jpg' || kind === 'pdf')) { exportAll(kind); return; }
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
    /* ---- barre du haut : zoom, main, aimantation, grille, règles */
    function setHint(key) { var h = q(host, '.ds-hint'); if (!h) return; h.hidden = !key; if (key) q(h, '[data-hint]').textContent = tr(key); }
    function updToggles() {
      var on = { hand: handMode || tool === 'hand', snap: snapOn, grid: S.grid !== 'none', rul: rulOn };
      Object.keys(on).forEach(function (k) { var b = q(bar, '[data-bar="' + k + '"]'); if (b) { b.classList.toggle('on', !!on[k]); b.setAttribute('aria-pressed', on[k] ? 'true' : 'false'); } });
      var zl = q(host, '[data-zl]'); if (zl) zl.textContent = Math.round(zoom * 100) + '%';
      var fb = q(bar, '[data-bar="full"]'); if (fb) { fb.innerHTML = ic(fullOn ? 'unfull' : 'full'); fb.classList.toggle('on', fullOn); fb.setAttribute('aria-pressed', fullOn ? 'true' : 'false'); fb.title = fb.getAttribute('aria-label') + ''; }
    }
    /* Espace de travail agrandi : l'aperçu prend tout l'écran (barre d'outils + zone de texte restent), même quand le clavier est ouvert. */
    var ZMAX = 8, ZPRE = [1, 1.5, 2, 3, 4, 6, 8], vvBound = false;
    function fitFull() {
      var top = q(host, '.ds-top'); if (!top) return;
      if (!fullOn) { top.style.removeProperty('--ds-fh'); top.style.removeProperty('top'); top.style.removeProperty('height'); return; }
      var vv = typeof window !== 'undefined' && window.visualViewport, h = vv ? vv.height : window.innerHeight;
      top.style.setProperty('--ds-fh', Math.round(h) + 'px'); top.style.height = Math.round(h) + 'px'; top.style.top = Math.round(vv ? vv.offsetTop : 0) + 'px';
    }
    function setFull(on) {
      fullOn = !!on; var top = q(host, '.ds-top'); if (!top) return;
      top.classList.toggle('ds-full', fullOn); if (typeof document !== 'undefined' && document.documentElement) document.documentElement.classList.toggle('ds-fullpage', fullOn);
      if (!vvBound && typeof window !== 'undefined') {
        vvBound = true;
        var onVv = function () { if (!host.isConnected) { if (document.documentElement) document.documentElement.classList.remove('ds-fullpage'); if (window.visualViewport) { window.visualViewport.removeEventListener('resize', onVv); window.visualViewport.removeEventListener('scroll', onVv); } window.removeEventListener('resize', onVv); return; } if (fullOn) { fitFull(); applyZoom(true); } };
        if (window.visualViewport) { window.visualViewport.addEventListener('resize', onVv); window.visualViewport.addEventListener('scroll', onVv); }
        window.addEventListener('resize', onVv);
      }
      fitFull(); updToggles(); if (fullOn) { try { top.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } } applyZoom(true);
      ctx.toast(tr(fullOn ? 'm_full_on' : 'm_full_off'));
    }
    function applyZoom(keepCentre) {
      if (!vp || !cv) return;
      var fr = keepCentre && vp.scrollWidth > vp.clientWidth ? [(vp.scrollLeft + vp.clientWidth / 2) / vp.scrollWidth, (vp.scrollTop + vp.clientHeight / 2) / Math.max(1, vp.scrollHeight)] : null;
      cv.style.width = ''; cv.style.height = ''; vp.classList.add('fit');
      if (zoom > 1.001) {
        var r0 = cv.getBoundingClientRect();
        if (r0.width > 0) { vp.classList.remove('fit'); cv.style.width = Math.round(r0.width * zoom) + 'px'; cv.style.height = Math.round(r0.height * zoom) + 'px'; }
        if (fr) { vp.scrollLeft = fr[0] * vp.scrollWidth - vp.clientWidth / 2; vp.scrollTop = fr[1] * vp.scrollHeight - vp.clientHeight / 2; }
      }
      updToggles(); redraw();
    }
    function barAct(a) {
      if (a === 'pgs') { tab = 'pgs'; renderPanel(); return; }
      if (a === 'zin') { zoom = clamp(zoom * 1.25, 1, ZMAX); applyZoom(true); }
      else if (a === 'zout') { zoom = clamp(zoom / 1.25, 1, ZMAX); applyZoom(true); }
      else if (a === 'zfit') { zoom = 1; applyZoom(); }
      else if (a === 'zlab') { var zi = ZPRE.indexOf(zoom); zoom = ZPRE[(zi < 0 ? ZPRE.filter(function (v) { return v <= zoom + 0.001; }).length : zi + 1) % ZPRE.length]; applyZoom(true); }
      else if (a === 'full') { setFull(!fullOn); }
      else if (a === 'hand') { handMode = !handMode; if (handMode && tool !== 'sel') setTool('sel'); updToggles(); setHint(handMode ? 'h_hand' : ''); }
      else if (a === 'snap') { snapOn = !snapOn; updToggles(); ctx.toast(tr(snapOn ? 'm_snap_on' : 'm_snap_off')); }
      else if (a === 'grid') { S.grid = S.grid === 'none' ? 'thirds' : S.grid === 'thirds' ? 'grid' : 'none'; updToggles(); redraw(); }
      else if (a === 'rul') { rulOn = !rulOn; updToggles(); redraw(); }
    }
    /* ---- zone de texte toujours visible sous l'aperçu */
    var qt = null, qtx = null, qtc = null, qtId = null;   // qtId : l'élément auquel la zone de texte du bas est liée
    function fitQt() { if (!qtx) return; qtx.style.height = '38px'; qtx.style.height = Math.min(84, Math.max(38, qtx.scrollHeight)) + 'px'; }
    function updQt() {
      if (!qt) return; var el = selEl(), show = !!(el && el.t === 'text' && tool === 'sel');
      qt.hidden = !show; if (!show) { qtId = null; return; }
      /* Si la sélection a changé, la zone reprend TOUJOURS le texte du nouvel élément, même quand le clavier est ouvert
         (avant : elle gardait l'ancien texte et l'écrivait sur l'élément sélectionné). */
      if (qtId !== el.id || document.activeElement !== qtx) { qtx.value = el.txt; qtId = el.id; }
      qtc.value = hexOk(el.col, '#ffffff'); fitQt();
    }
    function focusQt() { if (qt && !qt.hidden) { try { qtx.focus(); qtx.setSelectionRange(qtx.value.length, qtx.value.length); } catch (e) { /* ignore */ } } }
    function setTool(t) {
      tool = t; penPts = []; if (t !== 'sel') handMode = false;
      var key = t === 'brush' ? 'h_brush' : t === 'marker' ? 'h_marker' : t === 'erase' ? 'h_erase' : t === 'pen' ? 'h_pen' : t === 'wand' ? 'h_wand' : t === 'hand' ? 'h_hand' : '';
      setHint(key); updToggles(); updQt(); if (cv) cv.style.cursor = t === 'sel' ? '' : 'crosshair'; if (tab === 'drw') renderPanel(); redraw();
    }
    /* ---- règles, repères et aides visuelles (aperçu seulement, jamais exportés) */
    function drawRulers(c, w, h, k) {
      var d = dims(S), t = 16 * k, i, major, len, x, y;
      c.save(); c.fillStyle = 'rgba(20,38,63,0.8)'; c.fillRect(0, 0, w, t); c.fillRect(0, 0, t, h); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.fillStyle = '#ffffff'; c.lineWidth = 1 * k; c.font = '700 ' + 8.5 * k + 'px sans-serif'; c.textBaseline = 'top'; c.textAlign = 'left';
      for (i = 0; i <= 20; i++) {
        major = i % 4 === 0; len = major ? t * 0.75 : t * 0.35; x = w * i / 20; y = h * i / 20;
        c.beginPath(); c.moveTo(x, t - len); c.lineTo(x, t); c.moveTo(t - len, y); c.lineTo(t, y); c.stroke();
        if (major && i < 20) { c.fillText(String(Math.round(d[0] * i / 20)), x + 2 * k, 1 * k); c.save(); c.translate(t - 2 * k, y + 2 * k); c.rotate(-Math.PI / 2); c.textAlign = 'right'; c.fillText(String(Math.round(d[1] * i / 20)), 0, -1 * k); c.restore(); }
      }
      c.restore();
    }
    function drawAids(c, w, h, k) {
      (S.gl || []).forEach(function (g) { c.save(); c.strokeStyle = '#00b8d9'; c.lineWidth = 1.5 * k; c.beginPath(); if (g.t === 'v') { c.moveTo(g.p * w, 0); c.lineTo(g.p * w, h); } else { c.moveTo(0, g.p * h); c.lineTo(w, g.p * h); } c.stroke(); c.restore(); });
      msel.forEach(function (id) { var e2 = getEl(id); if (!e2 || e2.id === sel || e2.hide) return; var g = geo(e2); c.save(); c.translate(g.cx, g.cy); c.rotate(g.rot * PI / 180); c.strokeStyle = '#1d4f91'; c.lineWidth = 1.5 * k; c.setLineDash([5 * k, 4 * k]); c.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h); c.restore(); });
      if (tool === 'pen' && penPts.length) {
        c.save(); c.strokeStyle = brush.c; c.fillStyle = '#ffffff'; c.lineWidth = 2.5 * k; c.beginPath(); penPts.forEach(function (p, i) { if (i) c.lineTo(p[0] * w, p[1] * h); else c.moveTo(p[0] * w, p[1] * h); }); c.stroke();
        penPts.forEach(function (p, i) { c.beginPath(); c.arc(p[0] * w, p[1] * h, (i === 0 ? 7 : 5) * k, 0, 6.2832); c.fill(); c.stroke(); }); c.restore();
      }
      if (rulOn) drawRulers(c, w, h, k);
    }
    function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
    /* Toucher précis : on cherche d'abord l'élément réellement sous le doigt (marge de 3 px), seulement ensuite avec une marge de confort de 14 px,
       pour qu'un élément du dessus ne « vole » plus le toucher destiné à l'élément qui est dessous. */
    function hit(p) {
      var pads = [3 * kk(), 14 * kk()], k, i;
      for (k = 0; k < pads.length; k++) {
        for (i = S.els.length - 1; i >= 0; i--) {
          var el = S.els[i]; if (el.hide || el.t === 'draw') continue;
          var g = geo(el), a = rotPt(p.x - g.cx, p.y - g.cy, -g.rot);
          if (Math.abs(a.x) <= g.w / 2 + pads[k] && Math.abs(a.y) <= g.h / 2 + pads[k]) return el;
        }
      }
      return null;
    }
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function groupOf(el) { return el && el.gid ? S.els.filter(function (x) { return x.gid === el.gid; }) : (el ? [el] : []); }
    var fillTarget = '', tapInfo = null;
    /* ---- aimantation : bords et centre de la page, des autres éléments, repères perso */
    function aabb(el) { var g = geo(el), a = g.rot * PI / 180, cw = Math.abs(Math.cos(a)), sw = Math.abs(Math.sin(a)); return { w: g.w * cw + g.h * sw, h: g.w * sw + g.h * cw, W: g.W, H: g.H }; }
    function snapPos(el, nx, ny) {
      var bb = aabb(el), th = 8 * kk(), xs = [0, 0.5, 1], ys = [0, 0.5, 1], bx = null, by = null, bdx = 1e9, bdy = 1e9, i, c, d;
      (S.gl || []).forEach(function (g) { (g.t === 'v' ? xs : ys).push(g.p); });
      S.els.forEach(function (o) { if (o === el || o.hide || o.t === 'draw' || (el.gid && o.gid === el.gid)) return; var b2 = aabb(o); xs.push(o.x - b2.w / 2 / b2.W, o.x, o.x + b2.w / 2 / b2.W); ys.push(o.y - b2.h / 2 / b2.H, o.y, o.y + b2.h / 2 / b2.H); });
      var mine = [[-bb.w / 2 / bb.W, 0], [0, 1], [bb.w / 2 / bb.W, 2]], mineY = [[-bb.h / 2 / bb.H, 0], [0, 1], [bb.h / 2 / bb.H, 2]];
      mine.forEach(function (m) { xs.forEach(function (v) { d = v - (nx + m[0]); if (Math.abs(d * bb.W) < th && Math.abs(d) < Math.abs(bdx)) { bdx = d; bx = v; } }); });
      mineY.forEach(function (m) { ys.forEach(function (v) { d = v - (ny + m[0]); if (Math.abs(d * bb.H) < th && Math.abs(d) < Math.abs(bdy)) { bdy = d; by = v; } }); });
      if (bx !== null) { nx += bdx; guides.push({ t: 'v', p: bx }); }
      if (by !== null) { ny += bdy; guides.push({ t: 'h', p: by }); }
      void i; void c;
      return { x: nx, y: ny };
    }
    /* ---- dessin à main levée, gomme, stylo, baguette magique */
    function normPt(p) { var pd = previewDims(); return [+(p.x / pd[0]).toFixed(4), +(p.y / pd[1]).toFixed(4)]; }
    function drawLayerNow() {
      var el = selEl(); if (el && el.t === 'draw' && !el.hide && !el.lock) return el;
      var all = S.els.filter(function (x) { return x.t === 'draw' && !x.hide && !x.lock; }); if (all.length) { el = all[all.length - 1]; sel = el.id; return el; }
      el = newDraw({ nm: tr('l_draw') }); S.els.push(el); sel = el.id; return el;
    }
    function capture(e) { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
    function beginStroke(p, e) {
      var el = drawLayerNow(), s = { k: tool === 'marker' ? 'marker' : 'brush', c: brush.c, w: brush.w, o: brush.o, p: [normPt(p)] };
      el.strokes.push(s); drag = { mode: 'stroke', el: el, s: s, last: p, moved: false }; capture(e); redraw();
    }
    function eraseAt(p) {
      var pd = previewDims(), m = Math.min(pd[0], pd[1]), r = Math.max(14 * kk(), brush.w / 1000 * m * 1.2), changed = false;
      S.els.forEach(function (el) {
        if (el.t !== 'draw' || el.hide || el.lock) return;
        var keep = el.strokes.filter(function (s) { var rr = r + s.w / 1000 * m / 2; return !s.p.some(function (q2) { return Math.hypot(q2[0] * pd[0] - p.x, q2[1] * pd[1] - p.y) < rr; }); });
        if (keep.length !== el.strokes.length) { el.strokes = keep; changed = true; }
      });
      return changed;
    }
    function finishPen() {
      if (penPts.length < 3) { ctx.toast(tr('m_pen_min')); return; }
      var xs = penPts.map(function (p) { return p[0]; }), ys = penPts.map(function (p) { return p[1]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var w = Math.max(0.01, x1 - x0), h = Math.max(0.01, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      var pts = penPts.map(function (p) { return [+((p[0] - cx) / w).toFixed(4), +((p[1] - cy) / h).toFixed(4)]; });
      var e = newShape({ kind: 'poly', x: cx, y: cy, w: w, h: h, pts: pts, col: brush.c }); S.els.push(e); sel = e.id; penPts = []; setTool('sel'); tab = 'set'; push(); renderPanel(); redraw();
    }
    function imgToCanvas(img, maxSide) {
      var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(1, (maxSide || 1600) / Math.max(iw, ih)), c = mkCanvas(iw * k, ih * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
    }
    /* Gomme « baguette magique » : efface la zone de couleur proche à partir d'un point (ou depuis les bords). Marche bien sur fond uni ou peu dégradé. */
    function floodErase(cv, seeds, tol) {
      var w = cv.width, h = cv.height, g = cv.getContext('2d'), id = g.getImageData(0, 0, w, h), d = id.data, vis = new Uint8Array(w * h), rem = new Uint8Array(w * h), n = 0, t2 = tol * tol * 3, st2 = Math.pow(tol * 0.35, 2) * 3, far2 = Math.pow(tol * 2.2, 2) * 3;
      seeds.forEach(function (sd) {
        if (vis[sd]) return; var sr = d[sd * 4], sg = d[sd * 4 + 1], sb = d[sd * 4 + 2], stack = [sd]; vis[sd] = 1; rem[sd] = 1; n++;
        while (stack.length) {
          var cur = stack.pop(), cx = cur % w, cy = (cur - cx) / w, pr = d[cur * 4], pg = d[cur * 4 + 1], pb = d[cur * 4 + 2], nb = [cx > 0 ? cur - 1 : -1, cx < w - 1 ? cur + 1 : -1, cy > 0 ? cur - w : -1, cy < h - 1 ? cur + w : -1], j;
          for (j = 0; j < 4; j++) {
            var q2 = nb[j]; if (q2 < 0 || vis[q2]) continue; vis[q2] = 1;
            if (d[q2 * 4 + 3] < 8) { rem[q2] = 1; stack.push(q2); continue; }
            var r = d[q2 * 4], gg = d[q2 * 4 + 1], b = d[q2 * 4 + 2], ds = (r - sr) * (r - sr) + (gg - sg) * (gg - sg) + (b - sb) * (b - sb), dp = (r - pr) * (r - pr) + (gg - pg) * (gg - pg) + (b - pb) * (b - pb);
            if (ds <= t2 || (dp <= st2 && ds <= far2)) { rem[q2] = 1; n++; stack.push(q2); }
          }
        }
      });
      if (n < w * h * 0.002) return 0;
      var i, edge = new Uint8Array(w * h);
      for (i = 0; i < w * h; i++) { if (rem[i]) d[i * 4 + 3] = 0; }
      for (i = 0; i < w * h; i++) {
        if (rem[i]) continue; var x = i % w, y = (i - x) / w;
        if ((x > 0 && rem[i - 1]) || (x < w - 1 && rem[i + 1]) || (y > 0 && rem[i - w]) || (y < h - 1 && rem[i + w])) { edge[i] = 1; }
      }
      for (i = 0; i < w * h; i++) {
        if (edge[i]) { d[i * 4 + 3] = Math.round(d[i * 4 + 3] * 0.45); continue; }
        if (rem[i]) continue; var x2 = i % w, y2 = (i - x2) / w;
        if ((x2 > 0 && edge[i - 1]) || (x2 < w - 1 && edge[i + 1]) || (y2 > 0 && edge[i - w]) || (y2 < h - 1 && edge[i + w])) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * 0.8);
      }
      g.putImageData(id, 0, 0); return n / (w * h);
    }
    function replaceImage(el, cv, keepName) {
      var data = cv.toDataURL('image/png'); dataUrlToImage(data, function (img) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } var iid = uid(); imgs[iid] = img; srcs[iid] = data; el.iid = iid; void keepName; push(); renderPanel(); redraw(); });
    }
    function wandAt(el, p) {
      var img = imgs[el.iid]; if (!img) return;
      var g = geo(el), a = rotPt(p.x - g.cx, p.y - g.cy, -g.rot), ux = (el.flip === 'x' ? -a.x : a.x) / g.w + 0.5, uy = (el.flip === 'y' ? -a.y : a.y) / g.h + 0.5;
      var b = imgBox(el, g.W, img), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, cv2 = imgToCanvas(img, 1600), k = cv2.width / iw;
      var px = Math.floor((b.sx + ux * b.sw) * k), py = Math.floor((b.sy + uy * b.sh) * k);
      if (px < 0 || py < 0 || px >= cv2.width || py >= cv2.height) return;
      var res = floodErase(cv2, [py * cv2.width + px], wandTol);
      if (!res) { ctx.toast(tr('m_wand_none')); return; } replaceImage(el, cv2);
    }
    function autoBg(el) {
      var img = imgs[el.iid]; if (!img) return; var cv2 = imgToCanvas(img, 1600), w = cv2.width, h = cv2.height, seeds = [], i;
      for (i = 0; i < w; i += Math.max(1, Math.floor(w / 24))) { seeds.push(i, (h - 1) * w + i); }
      for (i = 0; i < h; i += Math.max(1, Math.floor(h / 24))) { seeds.push(i * w, i * w + w - 1); }
      var res = floodErase(cv2, seeds, Math.max(18, wandTol)); if (!res) { ctx.toast(tr('m_wand_none')); return; } replaceImage(el, cv2); ctx.toast(tr('m_bg_done'));
    }
    function fillFrame(file) {
      var el = getEl(fillTarget); fillTarget = ''; if (!el) { addImage(file); return; }
      fileToImage(file, function (img, data) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } var iid = uid(); imgs[iid] = img; srcs[iid] = data; el.iid = iid; el.fx = 0; el.fy = 0; el.fz = 100; push(); renderPanel(); redraw(); });
    }
    function startPan(e) { drag = { mode: 'pan', x0: e.clientX, y0: e.clientY, sl: vp.scrollLeft, st: vp.scrollTop, moved: true }; capture(e); }
    function onDown(e) {
      var p = pt(e), el = selEl(), hd, mode = '';
      if (tool === 'hand' || handMode) { e.preventDefault(); startPan(e); return; }
      if (tool === 'brush' || tool === 'marker') { e.preventDefault(); beginStroke(p, e); return; }
      if (tool === 'erase') { e.preventDefault(); var ch = eraseAt(p); drag = { mode: 'erase', moved: false, changed: ch }; capture(e); redraw(); return; }
      if (tool === 'pen') { e.preventDefault(); penPts.push(normPt(p)); if (tab === 'drw') renderPanel(); redraw(); return; }
      if (tool === 'wand') { e.preventDefault(); var th = hit(p); if (th && th.t === 'img') wandAt(th, p); return; }
      if (el && !el.lock && el.t !== 'draw') { hd = handles(el); var tol = 22 * hd.k; if (dist(p, hd.rot) < tol) mode = 'rot'; else if (dist(p, hd.scale) < tol) mode = 'scale'; }
      tapInfo = null;
      if (!mode) {
        el = hit(p);
        if (!el) { if (zoom > 1.001) { e.preventDefault(); startPan(e); return; } if (sel) { sel = null; renderPanel(); redraw(); } updQt(); return; }
        var was = sel === el.id;
        if (!was || tab === 'tpl' || tab === 'fmt' || tab === 'prj' || tab === 'bg') { sel = el.id; if (tab === 'tpl' || tab === 'fmt' || tab === 'prj' || tab === 'bg') tab = 'set'; if (tab === 'set' || tab === 'els' || tab === 'lay') renderPanel(); }
        tapInfo = { id: el.id, was: was };
        mode = el.lock ? '' : 'move';
      }
      e.preventDefault(); capture(e);
      if (!mode) { redraw(); return; }
      var g = geo(el); drag = { mode: mode, el: el, p0: p, x0: el.x, y0: el.y, sz0: el.sz, w0: el.w, h0: el.h, rot0: el.rot || 0, d0: Math.max(1, dist(p, { x: g.cx, y: g.cy })), moved: false,
        grp: groupOf(el).filter(function (x) { return x !== el && !x.lock; }).map(function (x) { return { el: x, x0: x.x, y0: x.y }; }) };
      updQt(); redraw();
    }
    function onMove(e) {
      if (!drag) return;
      if (drag.mode === 'pan') { e.preventDefault(); vp.scrollLeft = drag.sl - (e.clientX - drag.x0); vp.scrollTop = drag.st - (e.clientY - drag.y0); return; }
      e.preventDefault();
      var p = pt(e), el = drag.el;
      if (drag.mode === 'stroke') { if (dist(p, drag.last) < 1.4 * kk()) return; drag.s.p.push(normPt(p)); drag.last = p; drag.moved = true; redraw(); return; }
      if (drag.mode === 'erase') { if (eraseAt(p)) drag.changed = true; redraw(); return; }
      var g = geo(el), W = g.W, Hh = g.H;
      if (!drag.moved && dist(p, drag.p0) < 3 * kk()) return;
      if (drag.mode === 'move') {
        var nx = drag.x0 + (p.x - drag.p0.x) / W, ny = drag.y0 + (p.y - drag.p0.y) / Hh; guides = [];
        if (snapOn) { var sn = snapPos(el, nx, ny); nx = sn.x; ny = sn.y; }
        el.x = clamp(nx, -0.3, 1.3); el.y = clamp(ny, -0.3, 1.3);
        drag.grp.forEach(function (m) { m.el.x = clamp(m.x0 + (el.x - drag.x0), -0.3, 1.3); m.el.y = clamp(m.y0 + (el.y - drag.y0), -0.3, 1.3); });
      } else if (drag.mode === 'scale') {
        var f = clamp(dist(p, { x: g.cx, y: g.cy }) / drag.d0, 0.1, 8);
        if (el.t === 'text') { el.sz = clamp(drag.sz0 * f, 1, 80); el.w = clamp(drag.w0 * f, 0.08, 1.6); } else if (el.t === 'img') el.w = clamp(drag.w0 * f, 0.04, 2); else if (el.t === 'icon') el.w = clamp(drag.w0 * f, 0.02, 1.5); else { el.w = clamp(drag.w0 * f, 0.02, 2); el.h = clamp(drag.h0 * f, 0.01, 2); }
      } else if (drag.mode === 'rot') {
        var ang = Math.atan2(p.y - g.cy, p.x - g.cx) * 180 / PI + 90; if (ang > 180) ang -= 360;
        var nr = Math.round(ang / 15) * 15; el.rot = Math.abs(ang - nr) < 4 ? nr : Math.round(ang);
      }
      drag.moved = true; redraw();
    }
    function onUp() {
      if (!drag) return; var d = drag; drag = null; guides = [];
      if (d.mode === 'pan') return;
      if (d.mode === 'stroke') { if (d.s.p.length > 300) { var step = Math.ceil(d.s.p.length / 300); d.s.p = d.s.p.filter(function (_, i) { return i % step === 0 || i === d.s.p.length - 1; }); } push(); if (tab === 'drw' || tab === 'lay') renderPanel(); redraw(); return; }
      if (d.mode === 'erase') { if (d.changed) { push(); if (tab === 'lay') renderPanel(); } redraw(); return; }
      if (d.moved) { push(); if (tab === 'set' || tab === 'lay') renderPanel(); }
      else if (d.mode === 'move' && d.el) {
        if (d.el.t === 'img' && d.el.fr && !d.el.iid) { fillTarget = d.el.id; var fi = q(host, '[data-addimg]'); if (fi) fi.click(); }
        else if (d.el.t === 'text' && tapInfo && tapInfo.was) focusQt();
      }
      updQt(); redraw();
    }
    /* Deux doigts : zoom par pincement ; l'élément qu'un doigt venait de saisir est remis à sa place. */
    function pDown(e) {
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 2) {
        if (drag && drag.el && drag.mode !== 'stroke') { var dd = drag; dd.el.x = dd.x0; dd.el.y = dd.y0; if (dd.sz0 != null) dd.el.sz = dd.sz0; dd.el.w = dd.w0; if (dd.h0 != null) dd.el.h = dd.h0; dd.el.rot = dd.rot0; dd.grp.forEach(function (m) { m.el.x = m.x0; m.el.y = m.y0; }); }
        else if (drag && drag.mode === 'stroke') { var ix = drag.el.strokes.indexOf(drag.s); if (ix >= 0) drag.el.strokes.splice(ix, 1); }
        drag = null; guides = [];
        var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: zoom }; redraw(); return;
      }
      if (ids.length > 2) return;
      onDown(e);
    }
    function pMove(e) {
      if (ptrs[e.pointerId]) { ptrs[e.pointerId].x = e.clientX; ptrs[e.pointerId].y = e.clientY; }
      var ids = Object.keys(ptrs);
      if (pinch && ids.length >= 2) { e.preventDefault(); var a = ptrs[ids[0]], b = ptrs[ids[1]]; zoom = clamp(pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0, 1, ZMAX); applyZoom(true); return; }
      if (pinch) return;
      onMove(e);
    }
    function pUp(e) {
      delete ptrs[e.pointerId];
      if (pinch) { if (Object.keys(ptrs).length < 2) pinch = null; return; }
      onUp(e);
    }
    /* ---- événements du panneau */
    function setPath(el, k, v) { if (k.indexOf('crop.') === 0) { el.crop = el.crop || {}; el.crop[k.slice(5)] = v; } else el[k] = v; }
    function onInput(e) {
      var t = e.target, k = t.getAttribute && t.getAttribute('data-k'), kc = t.getAttribute && t.getAttribute('data-kc');
      var el = selEl();
      if (t.hasAttribute && t.hasAttribute('data-kch')) {   // saisie HEX / RGB : on applique dès que la couleur est valide
        var hx = parseColor(t.value), cw = t.closest && t.closest('.mp-color2'), ci = cw && cw.querySelector('input[type=color]');
        if (hx && ci) { ci.value = hx; onInput({ target: ci }); }
        return;
      }
      if (t.id === 'ds-at') { tplTitle = t.value; return; }
      if (t.hasAttribute && t.hasAttribute('data-ktxt')) {   // on écrit toujours dans l'élément auquel ce champ appartient, jamais dans « celui qui est sélectionné »
        var te = t.getAttribute('data-eid') ? getEl(t.getAttribute('data-eid')) : el;
        if (te && te.t === 'text') { te.txt = t.value; if (qtx && qtId === te.id && document.activeElement !== qtx) qtx.value = te.txt; redraw(); }
        return;
      }
      if (k) {
        var sc = +t.getAttribute('data-sc') || 1, v = +t.value / sc, lab = q(host, '[data-vl="' + k + '"]');
        if (lab) lab.textContent = (Math.round(+t.value * 10) / 10) + (t.getAttribute('data-unit') || '');
        if (k === 'wandTol') { wandTol = +t.value; return; }
        if (k.indexOf('brush.') === 0) { brush[k.slice(6)] = v; return; }
        if (k.indexOf('bg.') === 0) { S.bg[k.slice(3)] = v; S.bgi = -1; } else if (el) setPath(el, k, v);
        redraw(); return;
      }
      if (kc) { var hw = t.closest && t.closest('.mp-color2'), hi = hw && hw.querySelector('.ds-hex'); if (hi && document.activeElement !== hi) hi.value = String(t.value).toLowerCase(); if (kc === 'brush.c') { brush.c = t.value; return; } if (kc.indexOf('bg.') === 0) { S.bg[kc.slice(3)] = t.value; S.bgi = -1; } else if (kc === 'dcc') S.dcc = t.value; else if (el) el[kc] = t.value; redraw(); }
    }
    function onChange(e) {
      var t = e.target;
      if (t.hasAttribute('data-kch')) {   // fin de saisie HEX / RGB : couleur valide → appliquée et gardée ; sinon on remet la couleur actuelle
        var hx2 = parseColor(t.value), cw2 = t.closest('.mp-color2'), ci2 = cw2 && cw2.querySelector('input[type=color]');
        if (hx2 && ci2) { ci2.value = hx2; t.value = hx2; onInput({ target: ci2 }); onChange({ target: ci2 }); } else if (ci2) t.value = String(ci2.value).toLowerCase();
        return;
      }
      if (t.hasAttribute('data-kc')) rememberCol(t.value);
      if (t.hasAttribute('data-pgname')) { var pn = +t.getAttribute('data-pgname'), PP = PG(); if (PP.list[pn]) { PP.list[pn].nm = String(t.value || '').trim().slice(0, 30); push(); } return; }
      if (t.hasAttribute('data-rn')) { var rel = getEl(t.getAttribute('data-rn')); renId = ''; if (rel) { var nv = String(t.value || '').trim().slice(0, 40); if (nv && nv !== layerLabel(rel)) rel.nm = nv; else if (!nv) delete rel.nm; push(); } renderPanel(); return; }
      if (t.hasAttribute('data-lck')) { var li = t.getAttribute('data-lck'); msel = msel.filter(function (x) { return x !== li; }); if (t.checked) msel.push(li); renderPanel(); redraw(); return; }
      if (t.hasAttribute('data-glp')) { var gi = +t.getAttribute('data-glp'); if (S.gl && S.gl[gi]) { S.gl[gi].p = clamp(+t.value / 100, 0, 1); push(); redraw(); } return; }
      if (t.hasAttribute('data-repimg') && t.files && t.files[0]) { var rpe = selEl(); if (rpe && rpe.t === 'img') replaceImgFile(rpe, t.files[0]); t.value = ''; return; }
      if (t.hasAttribute('data-k') && (t.getAttribute('data-k') === 'wandTol' || t.getAttribute('data-k').indexOf('brush.') === 0)) return;
      if (t.hasAttribute('data-kc') && t.getAttribute('data-kc') === 'brush.c') { renderPanel(); return; }
      if (t.hasAttribute('data-ktxt') || t.hasAttribute('data-k') || t.hasAttribute('data-kc')) { push(); return; }
      if (t.hasAttribute('data-kb')) {
        var el = selEl(), k = t.getAttribute('data-kb'); if (!el) return;
        if (k === 'grad') { el.col2 = t.checked ? (el.col2 || '#f2c94c') : ''; if (!t.checked) el.col3 = ''; }
        else if (k === 'col3on') el.col3 = t.checked ? (el.col3 || '#ff7b54') : '';
        else if (k === 'hlon') { el.hl = t.checked ? (el.hl || '#ffd400') : ''; if (t.checked && Math.abs(lum(el.col) - lum(el.hl)) < 0.35) el.col = inkFor(el.hl); }
        else if (k === 'glon') el.gl = t.checked ? (el.gl || '#ff2d95') : '';
        else if (k === 'lshon') el.lsh = t.checked ? (el.lsh || '#14263f') : '';
        else el[k] = t.checked;
        push(); renderPanel(); redraw(); return;
      }
      if (t.hasAttribute('data-fm')) { S.fm = t.value; push(); renderPanel(); redraw(); return; }
      if (t.hasAttribute('data-cw') || t.hasAttribute('data-ch')) { S.cw = clamp(q(host, '[data-cw]').value, 200, 4000); S.ch = clamp(q(host, '[data-ch]').value, 200, 4000); S.fm = 'custom'; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if (t.hasAttribute('data-bgph') && t.files && t.files[0]) {
        fileToImage(t.files[0], function (img, data) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } imgs.bg = img; srcs.bg = data; bgImgVer++; S.bg.img = img; S.bg.ov = S.bg.ov || 25; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); });
        return;
      }
      if (t.hasAttribute('data-aprev') && t.files && t.files[0]) { admPrevFile(t.files[0]); t.value = ''; return; }
      if (t.hasAttribute('data-addimg') && t.files && t.files[0]) { if (fillTarget) fillFrame(t.files[0]); else addImage(t.files[0]); t.value = ''; }
    }
    function onClick(e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      var a, el = selEl();
      if ((a = b.getAttribute('data-bar')) && a !== 'new' && a !== 'undo' && a !== 'redo') { barAct(a); return; }
      if ((a = b.getAttribute('data-pg'))) {
        var pi = +b.getAttribute('data-i');
        if (a === 'go') pgGo(pi); else if (a === 'add') pgAdd(); else if (a === 'dup') pgDup(pi); else if (a === 'del') pgDel(pi);
        else if (a === 'up') pgMove(pi, -1); else if (a === 'down') pgMove(pi, 1); else if (a === 'all') pgPreviewAll();
        else if (a === 'copyto') { var sl = q(panel, '#ds-pgto'); pgCopyTo(sl ? +sl.value : -1); }
        return;
      }
      if ((a = b.getAttribute('data-exps'))) { expScope = a === 'all' ? 'all' : 'cur'; renderScope(); return; }
      if ((a = b.getAttribute('data-tool')) !== null) { setTool(a); return; }
      if ((a = b.getAttribute('data-qt')) && el && el.t === 'text') { if (a === 'up') el.sz = clamp(el.sz / 0.9, 1, 80); else if (a === 'dn') el.sz = clamp(el.sz * 0.9, 1, 80); push(); if (tab === 'set') renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-bar'))) { if (a === 'undo') undo(); else if (a === 'redo') redo(); else if (a === 'new') { Object.keys(imgs).forEach(function (k) { if (k.indexOf('bg_') === 0) { delete imgs[k]; delete srcs[k]; } }); S.pg = null; expScope = 'cur'; applyTpl(simple ? 'blank' : 'blank'); if (simple) { S.els = [newText({ txt: tr('ph_bio'), f: 'lora', b: true, sz: 7.5, col: inkNow(), w: 0.82 })]; sel = S.els[0].id; push(); renderPanel(); redraw(); } } return; }
      if ((a = b.getAttribute('data-tab'))) { tab = a; if (a === 'drw' && tool === 'sel') setTool('brush'); else if (a !== 'drw' && tool !== 'sel') setTool('sel'); renderPanel(); return; }
      if ((a = b.getAttribute('data-tpl'))) { applyTpl(a); return; }
      if ((a = b.getAttribute('data-tcat'))) { tplCat = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-qual'))) { qual = a === '1' ? 1 : 2; renderPanel(); return; }
      if ((a = b.getAttribute('data-otpl'))) { var orow = (off.list || []).filter(function (t) { return t.id === a; })[0]; if (orow && orow.premium && !orow.owned) openUnlock(orow); else openOfficial(a, false); return; }
      if ((a = b.getAttribute('data-acat'))) { admSync(); tplCatSel = a; admCatNew = ''; renderPanel(); return; }
      if ((a = b.getAttribute('data-apm'))) { admSync(); admPrem = a === '1'; renderPanel(); return; }
      if ((a = b.getAttribute('data-adm'))) {
        if (a === 'pub') adminPublish('published'); else if (a === 'draft') adminPublish('draft');
        else if (a === 'meta') admMeta();
        else if (a === 'new') admReset();
        else if (a === 'prevrm') { admSync(); admPrev = null; renderPanel(); }
        else adminAct(a, b.getAttribute('data-id'), b.getAttribute('data-st'));
        return;
      }
      if ((a = b.getAttribute('data-bgcat'))) { if (BGLIB[a]) { bgCat = a; renderPanel(); } return; }
      if ((a = b.getAttribute('data-bgl'))) { setBgItem(a); return; }
      if ((a = b.getAttribute('data-bgp'))) { setBgPreset(+a); return; }
      if ((a = b.getAttribute('data-bgsc'))) { setScene(a); return; }
      if ((a = b.getAttribute('data-kpip'))) {   // pipette (disponible seulement sur les navigateurs qui la proposent)
        var pw = b.closest('.mp-color2'), pc = pw && pw.querySelector('input[type=color]');
        try { new window.EyeDropper().open().then(function (r) { if (pc && r && r.sRGBHex) { pc.value = r.sRGBHex; onInput({ target: pc }); onChange({ target: pc }); renderPanel(); } }).catch(function () { /* annulé */ }); } catch (er) { /* indisponible */ }
        return;
      }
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
      if ((a = b.getAttribute('data-bgtx'))) {
        S.bg.tx = a; S.bgi = -1; if (a !== 'none' && !S.bg.ti) S.bg.ti = 70;
        if (a === 'torn') { if (!S.bg.tf) S.bg.tf = 30; if (Math.abs(lum(S.bg.c1) - lum(S.bg.c2)) < 0.25) S.bg.c2 = lum(S.bg.c1) > 0.55 ? '#14263f' : '#f6f1e7'; }
        bgKey = ''; push(); renderPanel(); redraw(); return;
      }
      if ((a = b.getAttribute('data-bgtsh'))) { S.bg.tsh = a; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-bgpat'))) { S.bg.p = a; S.bgi = -1; if (a !== 'none' && !S.bg.po) S.bg.po = 8; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-bgfx'))) { S.bg.fx = a; S.bgi = -1; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if (b.getAttribute('data-bgrm')) { S.bg.img = null; delete imgs.bg; delete srcs.bg; S.bg.ov = 0; bgKey = ''; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-dc'))) { S.dc = a; if (a !== 'none' && !S.dcc) S.dcc = inkNow(); push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-grid'))) { S.grid = a; renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-add'))) { if (a === 'text') addText('text'); else if (a === 'img') { fillTarget = ''; var fi = q(host, '[data-addimg]'); if (fi) fi.click(); } else if (a === 'frame') addFrame(1.25, 'none'); return; }
      if ((a = b.getAttribute('data-frame'))) { var fp = a.split('|'); addFrame(+fp[0], fp[1]); return; }
      if ((a = b.getAttribute('data-icg'))) { icoGroup = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-ico'))) { addIcon(a); return; }
      if ((a = b.getAttribute('data-icset')) && el && el.t === 'icon') { el.ic = a; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-stk'))) { addSticker(a); return; }
      if ((a = b.getAttribute('data-tt'))) { addTitle(a); return; }
      if ((a = b.getAttribute('data-bcol'))) { brush.c = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-pen'))) { if (a === 'finish') finishPen(); else if (a === 'undo') { penPts.pop(); renderPanel(); redraw(); } else { penPts = []; renderPanel(); redraw(); } return; }
      if ((a = b.getAttribute('data-dr'))) {
        if (a === 'new') { var nd = newDraw({ nm: tr('l_draw') + ' ' + (S.els.filter(function (x) { return x.t === 'draw'; }).length + 1) }); S.els.push(nd); sel = nd.id; push(); renderPanel(); redraw(); }
        else { var dl = el && el.t === 'draw' ? el : S.els.filter(function (x) { return x.t === 'draw'; }).pop(); if (dl && dl.strokes.length) { dl.strokes = []; push(); renderPanel(); redraw(); } }
        return;
      }
      if (b.getAttribute('data-bgauto') && el && el.t === 'img') { autoBg(el); return; }
      if (b.getAttribute('data-adreset') && el && el.t === 'img') { ['ab', 'ac', 'as', 'ah', 'at', 'ash', 'ahl', 'vg', 'sp', 'bl'].forEach(function (k) { el[k] = 0; }); el.fl = 'none'; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-crp')) !== null && el && el.t === 'img') { cropTo(el, +a); return; }
      if ((a = b.getAttribute('data-ratio')) && el && el.t === 'img') { el.fr = +a; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-fade')) && el && el.t === 'img') { if (a === 'none') el.fd = 0; else { el.fdd = a; if (!el.fd) el.fd = 35; } push(); renderPanel(); redraw(); return; }
      if (b.getAttribute('data-clrframe') && el && el.t === 'img') { el.iid = ''; el.fx = 0; el.fy = 0; el.fz = 100; push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-grp'))) { if (a === 'group') groupSel(); else if (a === 'ungroup') ungroupSel(); else if (a === 'dup') dupSel(); else if (a === 'del') delSel(); return; }
      if ((a = b.getAttribute('data-lal'))) { alignSel(a); return; }
      if ((a = b.getAttribute('data-ldist'))) { distSel(a); return; }
      if ((a = b.getAttribute('data-orient'))) {
        var od = dims(S), ow = od[0], oh = od[1], mn = Math.min(ow, oh), mx = Math.max(ow, oh);
        if (a === 'port') { ow = mn; oh = mx; } else if (a === 'land') { ow = mx; oh = mn; } else { ow = oh = Math.round(Math.sqrt(ow * oh)); }
        S.cw = clamp(ow, 200, 4000); S.ch = clamp(oh, 200, 4000); S.fm = 'custom'; bgKey = ''; push(); renderPanel(); redraw(); return;
      }
      if ((a = b.getAttribute('data-gl'))) {
        S.gl = S.gl || [];
        if (a === 'v' || a === 'h') { if (S.gl.length < 12) S.gl.push({ t: a, p: 0.5 }); } else if (a === 'clear') S.gl = []; else if (a === 'rm') S.gl.splice(+b.getAttribute('data-i'), 1);
        push(); renderPanel(); redraw(); return;
      }
      if ((a = b.getAttribute('data-shape'))) { addShape(a); return; }
      if ((a = b.getAttribute('data-preset'))) { addText(a); return; }
      if ((a = b.getAttribute('data-idc'))) { ideaCat = a; renderPanel(); return; }
      if ((a = b.getAttribute('data-idea'))) { addIdea(a); return; }
      if ((a = b.getAttribute('data-lay'))) {
        var le = getEl(b.getAttribute('data-id')); if (!le) return;
        if (a === 'select') { sel = le.id; renderPanel(); redraw(); } else if (a === 'ren') { renId = le.id; renderPanel(); } else if (a === 'up') moveZ(le, 1); else if (a === 'down') moveZ(le, -1);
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
      if ((a = b.getAttribute('data-sw')) && el) { el[a] = b.getAttribute('data-v'); rememberCol(el[a]); if (a === 'hl' && Math.abs(lum(el.col) - lum(el.hl)) < 0.35) el.col = inkFor(el.hl); push(); renderPanel(); redraw(); return; }
      if ((a = b.getAttribute('data-fcat'))) { cat = a; renderPanel(); return; }
      if (b.hasAttribute('data-hidmode')) { HID_CLEAN = !HID_CLEAN; renderPanel(); return; }
      if ((a = b.getAttribute('data-hidx'))) { hidToggle(a); return; }
      if ((a = b.getAttribute('data-hidreset'))) { hidResetKind(a); return; }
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
    function ib(act, icn, lab, extra) { return '<button type="button" class="ds-ib ic" data-bar="' + act + '" title="' + esc(tr(lab)) + '" aria-label="' + esc(tr(lab)) + '"' + (extra || '') + '>' + ic(icn) + '</button>'; }
    host.innerHTML =
      '<div class="ds-wrap"><div class="ds-top"><div class="ds-bar" data-bar-row>' + ib('undo', 'undo', 'b_undo', ' disabled') + ib('redo', 'redo', 'b_redo', ' disabled') + '<i class="ds-sep"></i>' +
      ib('zout', 'zoomout', 'b_zout') + '<button type="button" class="ds-zl" data-bar="zlab" data-zl title="' + esc(tr('b_zpre')) + '" aria-label="' + esc(tr('b_zpre')) + '">100%</button>' + ib('zin', 'zoomin', 'b_zin') + ib('zfit', 'fit', 'b_zfit') + ib('full', 'full', 'b_full') + '<i class="ds-sep"></i>' +
      ib('hand', 'hand', 'b_hand') + ib('snap', 'magnet', 'b_snap') + ib('grid', 'grid2', 'b_grid') + ib('rul', 'ruler', 'b_rul') + '<i class="ds-sep"></i>' + (simple ? '' : '<button type="button" class="ds-ib" data-bar="pgs" title="' + esc(tr('t_pgs')) + '" aria-label="' + esc(tr('t_pgs')) + '">' + ic('pages') + '<span data-pgl>1/1</span></button><i class="ds-sep"></i>') +
      '<button type="button" class="ds-ib" data-bar="new">' + ic('plus') + esc(tr('b_new')) + '</button></div>' +
      '<div class="ds-stage"><div class="ds-vp fit"><canvas id="ds-cv" role="img" aria-label="' + esc(tr('s_preview')) + '"></canvas></div></div>' +
      '<div class="ds-qt" hidden><textarea id="ds-qtx" rows="1" maxlength="600" aria-label="' + esc(tr('s_text')) + '" placeholder="' + esc(tr('q_ph')) + '"></textarea>' +
      '<button type="button" class="ds-ib" data-qt="dn" aria-label="' + esc(tr('q_smaller')) + '">A-</button><button type="button" class="ds-ib" data-qt="up" aria-label="' + esc(tr('q_bigger')) + '">A+</button><input type="color" data-qt="col" aria-label="' + esc(tr('s_color')) + '"></div>' +
      '<div class="ds-hint" hidden><span data-hint></span><button type="button" data-tool="sel">' + esc(tr('d_done')) + '</button></div></div>' +
      '<div class="ds-right"><div class="ds-tabs" role="group"></div><div id="ds-panel"></div><p class="mp-hint" id="ds-msg" aria-live="polite"></p>' +
      '<div class="mp-field" id="ds-expscope" hidden></div>' +
      '<div class="mp-actions"><button type="button" class="btn btn-primary" data-out="png">' + ctx.svg('download', 16) + ' PNG</button><button type="button" class="btn btn-outline" data-out="jpg">' + ctx.svg('download', 16) + ' JPEG</button><button type="button" class="btn btn-outline" data-out="pdf">' + ctx.svg('download', 16) + ' PDF</button></div>' +
      '<div class="mp-actions"><button type="button" class="btn btn-outline" data-out="share">' + ctx.svg('share', 16) + ' ' + esc(ctx.t('share')) + '</button><button type="button" class="btn btn-outline" data-out="copyimg">' + esc(tr('o_copyimg')) + '</button>' + (simple ? '<button type="button" class="btn btn-outline" data-out="copyrich">' + esc(tr('o_copyrich')) + '</button><button type="button" class="btn btn-outline" data-out="copy">' + esc(ctx.t('copy')) + '</button>' : '') + '</div>' + (simple ? '<p class="ds-note">' + esc(tr('o_rich_note')) + '</p>' : '') + '</div></div>';
    cv = q(host, '#ds-cv'); panel = q(host, '#ds-panel'); bar = q(host, '[data-bar-row]'); vp = q(host, '.ds-vp');
    /* L'aperçu reste visible pendant qu'on modifie, juste sous l'en-tête collant de l'écran (hauteur mesurée, pas devinée). */
    (function () {
      var stageEl = q(host, '.ds-top');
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
    vp.addEventListener('wheel', function (e) { if (!(e.ctrlKey || e.altKey || e.metaKey)) return; e.preventDefault(); zoom = clamp(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 1, ZMAX); applyZoom(true); }, { passive: false });
    /* glisser-déposer des calques */
    var ldrag = null;
    function layRowAt(x, y) { var n = document.elementFromPoint(x, y), r = n && n.closest ? n.closest('.ds-lay') : null; return r && panel.contains(r) ? r : null; }
    panel.addEventListener('pointerdown', function (e) {
      var h = e.target.closest && e.target.closest('[data-lhd]'); if (!h) return;
      e.preventDefault(); ldrag = { id: h.getAttribute('data-lhd'), row: h.closest('.ds-lay'), over: null, after: false }; ldrag.row.classList.add('dragging');
      try { h.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    });
    panel.addEventListener('pointermove', function (e) {
      if (!ldrag) return; e.preventDefault();
      qa(panel, '.ds-lay.dt, .ds-lay.db').forEach(function (r) { r.classList.remove('dt', 'db'); });
      var r = layRowAt(e.clientX, e.clientY); if (!r || r === ldrag.row) { ldrag.over = null; return; }
      var rc = r.getBoundingClientRect(); ldrag.after = e.clientY > rc.top + rc.height / 2; ldrag.over = r.getAttribute('data-lid'); r.classList.add(ldrag.after ? 'db' : 'dt');
    });
    function layDragEnd() {
      if (!ldrag) return; var d = ldrag; ldrag = null;
      qa(panel, '.ds-lay').forEach(function (r) { r.classList.remove('dragging', 'dt', 'db'); });
      var el2 = getEl(d.id), tg = d.over && getEl(d.over); if (!el2 || !tg) return;
      S.els.splice(S.els.indexOf(el2), 1); var ti = S.els.indexOf(tg);
      S.els.splice(d.after ? ti : ti + 1, 0, el2); push(); renderPanel(); redraw();
    }
    panel.addEventListener('pointerup', layDragEnd); panel.addEventListener('pointercancel', layDragEnd);
    panel.addEventListener('keydown', function (e) { if (e.target && e.target.classList && e.target.classList.contains('rn')) { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } else if (e.key === 'Escape') { renId = ''; renderPanel(); } } });
    panel.addEventListener('focusout', function (e) { if (e.target && e.target.classList && e.target.classList.contains('rn')) setTimeout(function () { if (renId && host.isConnected) { renId = ''; renderPanel(); } }, 0); });
    /* clavier (ordinateur) : suppr., flèches, annuler/rétablir, dupliquer */
    cv.setAttribute('tabindex', '0');
    host.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fullOn) { e.preventDefault(); setFull(false); } });
    cv.addEventListener('keydown', function (e) {
      var el = selEl(), mod = e.ctrlKey || e.metaKey, k = e.key;
      if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
      if (!el || el.lock) return;
      if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); delEl(el); }
      else if (mod && (k === 'd' || k === 'D')) { e.preventDefault(); dupEl(el); }
      else if (k.indexOf('Arrow') === 0 && el.t !== 'draw') { e.preventDefault(); var st = e.shiftKey ? 0.01 : 0.002; if (k === 'ArrowLeft') el.x -= st; else if (k === 'ArrowRight') el.x += st; else if (k === 'ArrowUp') el.y -= st; else el.y += st; groupOf(el).forEach(function (m) { if (m !== el && !m.lock) { m.x += k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0; m.y += k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0; } }); redraw(); clearTimeout(cv._kt); cv._kt = setTimeout(function () { push(); if (tab === 'set') renderPanel(); }, 400); }
    });
    cv.addEventListener('pointerdown', pDown); cv.addEventListener('pointermove', pMove); cv.addEventListener('pointerup', pUp); cv.addEventListener('pointercancel', pUp);
    qt = q(host, '.ds-qt'); qtx = q(host, '#ds-qtx'); qtc = q(host, '[data-qt="col"]');
    qtx.addEventListener('input', function () {
      var el = selEl(); if (!el || el.t !== 'text') { updQt(); return; }
      if (qtId !== el.id) { qtx.value = el.txt; qtId = el.id; fitQt(); return; }   // la sélection a changé entre-temps : on ne touche à aucun texte
      el.txt = qtx.value; fitQt(); var pt2 = q(panel, '#ds-txt'); if (pt2 && pt2.getAttribute('data-eid') === el.id) pt2.value = qtx.value; redraw(); });
    qtx.addEventListener('change', function () { push(); });
    qtc.addEventListener('input', function () { var el = selEl(); if (!el || el.t !== 'text') return; el.col = qtc.value; redraw(); });
    qtc.addEventListener('change', function () { push(); if (tab === 'set') renderPanel(); });
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', function () { if (zoom > 1.001 && host.isConnected) applyZoom(true); });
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
    t_pgs: "Pages|Pages|Páginas|Pagine|Páginas|Seiten|Kurasa|Ba pages",
    pj_pg_title: "Pages de ta création|Pages of your design|Páginas de tu diseño|Pagine del tuo progetto|Páginas do teu projeto|Seiten deines Entwurfs|Kurasa za muundo wako|Ba pages ya mosala na yo",
    pj_pg_n: "Page {0}|Page {0}|Página {0}|Pagina {0}|Página {0}|Seite {0}|Ukurasa {0}|Page {0}",
    pj_pg_add: "Ajouter une page|Add a page|Añadir una página|Aggiungi una pagina|Adicionar uma página|Seite hinzufügen|Ongeza ukurasa|Bakisa page",
    pj_pg_dup: "Dupliquer la page|Duplicate page|Duplicar página|Duplica pagina|Duplicar página|Seite duplizieren|Nakili ukurasa|Kopi page",
    pj_pg_del: "Supprimer la page|Delete page|Eliminar página|Elimina pagina|Excluir página|Seite löschen|Futa ukurasa|Longola page",
    pj_pg_up: "Monter la page|Move page up|Subir página|Sposta su|Subir página|Seite nach oben|Pandisha ukurasa|Komisa page",
    pj_pg_down: "Descendre la page|Move page down|Bajar página|Sposta giù|Descer página|Seite nach unten|Shusha ukurasa|Kitisa page",
    pj_pg_name: "Nom de la page|Page name|Nombre de la página|Nome della pagina|Nome da página|Seitenname|Jina la ukurasa|Nkombo ya page",
    pj_pg_all: "Aperçu de toutes les pages|Preview all pages|Vista previa de todas las páginas|Anteprima di tutte le pagine|Pré-visualizar todas as páginas|Alle Seiten ansehen|Hakiki kurasa zote|Tala ba pages nionso",
    pj_pg_close: "Fermer|Close|Cerrar|Chiudi|Fechar|Schließen|Funga|Kanga",
    pj_pg_del_q: "Supprimer cette page entière et tous ses éléments ?|Delete this whole page and all its elements?|¿Eliminar esta página completa y todos sus elementos?|Eliminare l'intera pagina e tutti i suoi elementi?|Excluir esta página inteira e todos os seus elementos?|Diese ganze Seite mit allen Elementen löschen?|Kufuta ukurasa huu wote na vipengele vyake vyote?|Kolongola page oyo mobimba na biloko na yango nionso ?",
    pj_pg_last: "Il faut garder au moins une page.|At least one page must remain.|Debe quedar al menos una página.|Deve restare almeno una pagina.|Deve restar pelo menos uma página.|Mindestens eine Seite muss bleiben.|Lazima ubaki na angalau ukurasa mmoja.|Il faut garder au moins une page.",
    pj_pg_max: "Maximum {0} pages.|Maximum {0} pages.|Máximo {0} páginas.|Massimo {0} pagine.|Máximo {0} páginas.|Höchstens {0} Seiten.|Kurasa {0} kwa juu.|Maximum {0} pages.",
    pj_pg_copy_h: "Copier l'élément choisi vers une autre page|Copy the selected element to another page|Copiar el elemento elegido a otra página|Copia l'elemento scelto in un'altra pagina|Copiar o elemento escolhido para outra página|Gewähltes Element auf eine andere Seite kopieren|Nakili kipengele ulichochagua hadi ukurasa mwingine|Kopi eloko oponi na page mosusu",
    pj_pg_copy: "Copier|Copy|Copiar|Copia|Copiar|Kopieren|Nakili|Kopi",
    pj_pg_copied: "Copié sur la page {0}.|Copied to page {0}.|Copiado en la página {0}.|Copiato nella pagina {0}.|Copiado para a página {0}.|Auf Seite {0} kopiert.|Imenakiliwa kwenye ukurasa {0}.|Ekopami na page {0}.",
    pj_pg_none: "Choisis d'abord un élément sur la page.|First select an element on the page.|Primero elige un elemento de la página.|Prima seleziona un elemento nella pagina.|Primeiro escolha um elemento na página.|Wähle zuerst ein Element auf der Seite.|Chagua kwanza kipengele kwenye ukurasa.|Pona liboso eloko na page.",
    pj_pg_same: "Choisis une autre page que celle-ci.|Choose a page other than this one.|Elige una página distinta de esta.|Scegli una pagina diversa da questa.|Escolha uma página diferente desta.|Wähle eine andere Seite als diese.|Chagua ukurasa mwingine tofauti na huu.|Pona page mosusu.",
    pj_pg_scope: "Exporter|Export|Exportar|Esporta|Exportar|Exportieren|Hamisha|Zwa",
    pj_pg_cur: "Page actuelle|Current page|Página actual|Pagina corrente|Página atual|Aktuelle Seite|Ukurasa wa sasa|Page ya sikoyo",
    pj_pg_every: "Toutes les pages ({0})|All pages ({0})|Todas las páginas ({0})|Tutte le pagine ({0})|Todas as páginas ({0})|Alle Seiten ({0})|Kurasa zote ({0})|Ba pages nionso ({0})",
    pj_pg_zip: "PNG et JPEG : une image par page, rangées dans un seul fichier ZIP. PDF : un seul fichier, une page par feuille.|PNG and JPEG: one image per page, packed in a single ZIP file. PDF: one file, one sheet per page.|PNG y JPEG: una imagen por página, en un único archivo ZIP. PDF: un solo archivo, una hoja por página.|PNG e JPEG: un'immagine per pagina, in un solo file ZIP. PDF: un solo file, un foglio per pagina.|PNG e JPEG: uma imagem por página, num único arquivo ZIP. PDF: um só arquivo, uma folha por página.|PNG und JPEG: ein Bild pro Seite in einer ZIP-Datei. PDF: eine Datei, eine Seite pro Blatt.|PNG na JPEG: picha moja kwa kila ukurasa, ndani ya faili moja ya ZIP. PDF: faili moja, karatasi moja kwa kila ukurasa.|PNG na JPEG : image moko mpo na page moko, na fichier ZIP moko. PDF : fichier moko, feuille moko mpo na page moko.",
    pj_pg_hint: "Chaque page se modifie seule (fond, décor, éléments). Le format est le même pour toutes. Supprimer une page efface toute la page ; pour effacer un seul élément, utilise l'onglet Calques.|Each page is edited on its own (background, decor, elements). The format is the same for all pages. Deleting a page erases the whole page; to remove a single element, use the Layers tab.|Cada página se edita por separado (fondo, decoración, elementos). El formato es el mismo para todas. Eliminar una página borra toda la página; para quitar un solo elemento, usa la pestaña Capas.|Ogni pagina si modifica da sola (sfondo, decoro, elementi). Il formato è lo stesso per tutte. Eliminare una pagina cancella l'intera pagina; per togliere un solo elemento usa la scheda Livelli.|Cada página é editada separadamente (fundo, decoração, elementos). O formato é o mesmo para todas. Excluir uma página apaga a página inteira; para remover um só elemento, use a aba Camadas.|Jede Seite wird einzeln bearbeitet (Hintergrund, Dekor, Elemente). Das Format ist für alle gleich. Eine Seite zu löschen entfernt die ganze Seite; ein einzelnes Element entfernst du im Reiter Ebenen.|Kila ukurasa hubadilishwa peke yake (mandharinyuma, mapambo, vipengele). Umbo ni sawa kwa kurasa zote. Kufuta ukurasa kunafuta ukurasa mzima; kuondoa kipengele kimoja tumia kichupo cha Tabaka.|Page moko na moko ebongisami yango moko (fond, décor, biloko). Format ezali ndenge moko mpo na nionso. Kolongola page elongoli page mobimba ; mpo na kolongola eloko moko, salela onglet Calques.",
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
    fm_poster: "Affiche ou flyer A4|Poster or flyer A4|Cartel o folleto A4|Poster o volantino A4|Cartaz ou folheto A4|Poster oder Flyer A4|Bango au kipeperushi A4|Affiche to flyer A4",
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
    c_sc: "Calligraphie|Calligraphy|Caligrafía|Calligrafia|Caligrafia|Kalligrafie|Kaligrafia|Calligraphie",
    c_lx: "Élégantes|Elegant|Elegantes|Eleganti|Elegantes|Elegant|Maridadi|Ya kitoko",
    c_se: "Éditoriales|Editorial|Editoriales|Editoriali|Editoriais|Editorial|Ya wahariri|Ya journal",
    c_sa: "Sans modernes|Modern sans|Sans modernas|Sans moderni|Sans modernas|Moderne Sans|Sans za kisasa|Sans ya sika",
    c_di: "Publicité|Advertising|Publicidad|Pubblicità|Publicidade|Werbung|Matangazo|Publicité",
    c_fu: "Décoratives|Decorative|Decorativas|Decorative|Decorativas|Dekorativ|Za mapambo|Ya kobongisa",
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
    s_torn: "Papier déchiré|Torn paper|Papel rasgado|Carta strappata|Papel rasgado|Zerrissenes Papier|Karatasi iliyochanwa|Papier déchiré",
    s_t_main: "Surface principale|Main surface|Superficie principal|Superficie principale|Superfície principal|Hauptfläche|Uso mkuu|Face ya liboso",
    s_t_inner: "Partie intérieure (arrière)|Inner part (back)|Parte interior (trasera)|Parte interna (retro)|Parte interna (verso)|Innenteil (Rückseite)|Sehemu ya ndani (nyuma)|Kati (sima)",
    s_t_back: "Face opposée (rabat)|Opposite face (flap)|Cara opuesta (solapa)|Faccia opposta (lembo)|Face oposta (aba)|Gegenseite (Umschlag)|Upande wa pili (kunjo)|Ngambo mosusu (rabat)",
    s_t_fibre: "Bord de la déchirure|Torn edge|Borde del rasgado|Bordo dello strappo|Borda do rasgo|Rissrand|Ukingo wa mpasuko|Libongo ya kokatola",
    s_t_flap: "Largeur du rabat|Flap width|Ancho de la solapa|Larghezza del lembo|Largura da aba|Breite des Umschlags|Upana wa kunjo|Bonene ya rabat",
    s_t_trans: "Transparence|Transparency|Transparencia|Trasparenza|Transparência|Transparenz|Uwazi|Transparence",
    s_t_shape: "Forme de la déchirure|Tear shape|Forma del rasgado|Forma dello strappo|Forma do rasgo|Form des Risses|Umbo la mpasuko|Lolenge ya kokatola",
    s_t_pos: "Position de la déchirure|Tear position|Posición del rasgado|Posizione dello strappo|Posição do rasgo|Position des Risses|Mahali pa mpasuko|Esika ya kokatola",
    s_t_rough: "Irrégularité|Roughness|Irregularidad|Irregolarità|Irregularidade|Unregelmäßigkeit|Ukorofi|Irrégularité",
    s_t_orient: "Orientation du papier|Paper orientation|Orientación del papel|Orientamento della carta|Orientação do papel|Papierausrichtung|Mwelekeo wa karatasi|Lolenge ya papier",
    s_tsh_wave: "Ondulée|Wavy|Ondulado|Ondulato|Ondulado|Wellig|Ya mawimbi|Ondulée",
    s_tsh_zig: "Dentelée|Zigzag|Dentado|Zigzag|Dentado|Gezackt|Meno|Dentelée",
    s_tsh_step: "En escaliers|Stepped|Escalonado|A gradini|Em degraus|Treppenförmig|Ngazi|En escaliers",
    s_tsh_arc: "En arcs|Scalloped|En arcos|Ad archi|Em arcos|Bogenförmig|Matao|En arcs",
    s_tsh_fine: "Fibreuse|Fibrous|Fibrosa|Fibrosa|Fibrosa|Faserig|Yenye nyuzi|Ya ba fibre",
    s_tsh_rough: "Rugueuse|Rough|Rugoso|Ruvido|Rugoso|Rau|Korofi|Rugueuse",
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
    s_recent: "Couleurs récentes|Recent colors|Colores recientes|Colori recenti|Cores recentes|Zuletzt verwendet|Rangi za hivi karibuni|Langi ya nsima",
    s_pals: "Palettes professionnelles|Professional palettes|Paletas profesionales|Palette professionali|Paletas profissionais|Profi-Paletten|Paleti za kitaalamu|Palete ya mayele",
    s_pipette: "Pipette|Eyedropper|Cuentagotas|Contagocce|Conta-gotas|Pipette|Kitone rangi|Pipette",
    s_hex: "Code couleur (HEX ou RGB)|Color code (HEX or RGB)|Código de color (HEX o RGB)|Codice colore (HEX o RGB)|Código de cor (HEX ou RGB)|Farbcode (HEX oder RGB)|Msimbo wa rangi (HEX au RGB)|Kode ya langi (HEX to RGB)",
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
    tpc_social: "Réseaux sociaux|Social media|Redes sociales|Social media|Redes sociais|Soziale Medien|Mitandao ya kijamii|Marézo sociaux",
    tpc_biz: "Business|Business|Negocios|Business|Negócios|Business|Biashara|Business",
    tpc_event: "Événements|Events|Eventos|Eventi|Eventos|Events|Matukio|Événements",
    tpc_edu: "Éducation|Education|Educación|Istruzione|Educação|Bildung|Elimu|Liteya",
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
    // V63 I18N START
    ph_wed_save: "Réservez la date|Save the date|Reserva la fecha|Segna la data|Reserve a data|Save the Date|Hifadhi tarehe|Bomba mokolo",
    ph_wed_names: "Sarah & David|Sarah & David|Sarah & David|Sarah & David|Sarah & David|Sarah & David|Sarah & David|Sarah & David",
    ph_wed_we: "Nous nous marions|We are getting married|Nos casamos|Ci sposiamo|Vamos nos casar|Wir heiraten|Tunaoana|Tozali kobala",
    ph_wed_with: "Avec la bénédiction de nos familles|With the blessing of our families|Con la bendición de nuestras familias|Con la benedizione delle nostre famiglie|Com a bênção de nossas famílias|Mit dem Segen unserer Familien|Kwa baraka za familia zetu|Na lipamboli ya mabota na biso",
    ph_wed_rsvp: "Merci de confirmer votre présence|Please confirm your attendance|Por favor, confirma tu asistencia|Conferma la tua presenza|Confirme sua presença|Bitte bestätigen Sie Ihre Teilnahme|Tafadhali thibitisha kuhudhuria|Tosengi yo ondimisa ete okoya",
    ph_con_tour: "Tournée mondiale|World tour|Gira mundial|Tour mondiale|Turnê mundial|Welttournee|Ziara ya dunia|Mobembo ya mokili mobimba",
    ph_con_tickets: "Billets en vente|Tickets on sale|Entradas a la venta|Biglietti in vendita|Ingressos à venda|Tickets im Verkauf|Tiketi zinauzwa|Bilete ezali kotekama",
    ph_con_doors: "Ouverture des portes à 18 h|Doors open at 6 pm|Apertura de puertas a las 18 h|Apertura porte alle 18|Abertura dos portões às 18 h|Einlass ab 18 Uhr|Milango hufunguliwa saa 12 jioni|Ba porte ekofungwama na 18 h",
    ph_con_guest: "Invités spéciaux|Special guests|Invitados especiales|Ospiti speciali|Convidados especiais|Spezielle Gäste|Wageni maalum|Bayangi ya ndenge",
    ph_car_sale: "À vendre|For sale|Se vende|In vendita|À venda|Zu verkaufen|Inauzwa|Ezali kotekama",
    ph_car_model: "Voiture en excellent état|Car in excellent condition|Coche en excelente estado|Auto in ottime condizioni|Carro em excelente estado|Auto in hervorragendem Zustand|Gari katika hali nzuri sana|Motuka na likolo malamu",
    ph_car_auto: "Automatique|Automatic|Automático|Automatico|Automático|Automatik|Otomatiki|Automatique",
    ph_car_fuel: "Essence|Petrol|Gasolina|Benzina|Gasolina|Benzin|Petroli|Essence",
    ph_car_ac: "Climatisée|Air-conditioned|Climatizado|Climatizzata|Com ar-condicionado|Klimatisiert|Ina kiyoyozi|Na climatiseur",
    ph_car_rent: "Location de voitures|Car rental|Alquiler de coches|Noleggio auto|Aluguel de carros|Autovermietung|Kukodisha magari|Kokoloba motuka",
    ph_car_rent_s: "Avec ou sans chauffeur|With or without driver|Con o sin conductor|Con o senza autista|Com ou sem motorista|Mit oder ohne Fahrer|Na dereva au bila dereva|Na chauffeur to sans chauffeur",
    ph_car_garage: "Garage et entretien|Garage and maintenance|Taller y mantenimiento|Officina e manutenzione|Oficina e manutenção|Werkstatt und Wartung|Karakana na matengenezo|Garage mpe bobateli",
    ph_car_s1: "Vidange et révision|Oil change and service|Cambio de aceite y revisión|Cambio olio e tagliando|Troca de óleo e revisão|Ölwechsel und Inspektion|Kubadilisha mafuta na ukaguzi|Kobongola mafuta mpe kotala",
    ph_car_s2: "Freins et pneus|Brakes and tyres|Frenos y neumáticos|Freni e pneumatici|Freios e pneus|Bremsen und Reifen|Breki na matairi|Frein mpe ba pneu",
    ph_car_s3: "Diagnostic électronique|Electronic diagnostics|Diagnóstico electrónico|Diagnosi elettronica|Diagnóstico eletrônico|Elektronische Diagnose|Uchunguzi wa kielektroniki|Kotala na ordinateur",
    ph_bt_spa: "Soins du visage et du corps|Face and body care|Cuidados faciales y corporales|Trattamenti viso e corpo|Cuidados faciais e corporais|Gesichts- und Körperpflege|Huduma ya uso na mwili|Bobateli ya elongi mpe nzoto",
    ph_bt_makeup: "Maquillage professionnel|Professional makeup|Maquillaje profesional|Trucco professionale|Maquiagem profissional|Professionelles Make-up|Vipodozi vya kitaalamu|Maquillage ya professionnel",
    ph_bt_book: "Prenez rendez-vous|Book an appointment|Reserva tu cita|Prenota un appuntamento|Agende seu horário|Termin buchen|Weka miadi|Zwa rendez-vous",
    ph_bt_hair: "Coiffure et tresses|Hair styling and braids|Peluquería y trenzas|Acconciature e trecce|Cabelo e tranças|Frisuren und Zöpfe|Mitindo ya nywele|Kokanga nsuki",
    ph_bt_glow: "Révélez votre éclat|Reveal your glow|Revela tu brillo|Rivela la tua luce|Revele seu brilho|Zeigen Sie Ihren Glanz|Onyesha mng’ao wako|Komisa kongenga na yo",
    ph_md_look: "Nouvelle collection|New collection|Nueva colección|Nuova collezione|Nova coleção|Neue Kollektion|Mkusanyiko mpya|Collection ya sika",
    ph_md_sale: "Soldes de fin de saison|End-of-season sale|Rebajas de fin de temporada|Saldi di fine stagione|Liquidação de fim de estação|Saisonschlussverkauf|Mauzo ya mwisho wa msimu|Soldes ya suka ya saison",
    ph_car_name: "Nom du modèle|Model name|Nombre del modelo|Nome del modello|Nome do modelo|Modellname|Jina la modeli|Nkombo ya modèle",
    ph_bn_free: "Livraison offerte|Free delivery|Envío gratis|Spedizione gratuita|Frete grátis|Gratis Lieferung|Usafirishaji bure|Kopesa na ofele",
    ph_bn_shop: "Découvrir la boutique|Discover the shop|Descubre la tienda|Scopri il negozio|Descubra a loja|Shop entdecken|Gundua duka|Tala magasin",
    ph_bn_join: "Rejoignez-nous|Join us|Únete|Unisciti a noi|Junte-se a nós|Machen Sie mit|Jiunge nasi|Kota na biso",
    ph_bn_news: "Nos nouveautés|Our new arrivals|Nuestras novedades|Le nostre novità|Nossas novidades|Unsere Neuheiten|Bidhaa zetu mpya|Biloko na biso ya sika",
    ph_cv_biz: "Votre entreprise, votre histoire|Your business, your story|Tu empresa, tu historia|La tua azienda, la tua storia|Sua empresa, sua história|Ihr Unternehmen, Ihre Geschichte|Biashara yako, hadithi yako|Entreprise na yo, lisolo na yo",
    ph_cv_channel: "Bienvenue sur ma chaîne|Welcome to my channel|Bienvenido a mi canal|Benvenuto nel mio canale|Bem-vindo ao meu canal|Willkommen auf meinem Kanal|Karibu kwenye kituo changu|Boyei malamu na chaîne na ngai",
    ph_cv_follow: "Abonnez-vous|Subscribe|Suscríbete|Iscriviti|Inscreva-se|Abonnieren|Jiandikishe|Landa biso",
    ph_cv_new_vid: "Une nouvelle vidéo chaque semaine|A new video every week|Un vídeo nuevo cada semana|Un nuovo video ogni settimana|Um vídeo novo toda semana|Jede Woche ein neues Video|Video mpya kila wiki|Video ya sika poso nyonso",
    ph_ig_tip: "Astuce du jour|Tip of the day|Consejo del día|Consiglio del giorno|Dica do dia|Tipp des Tages|Ushauri wa siku|Toli ya lelo",
    ph_ig_save: "Enregistre ce post pour plus tard|Save this post for later|Guarda esta publicación para después|Salva questo post per dopo|Salve este post para depois|Speichere diesen Beitrag für später|Hifadhi chapisho hili kwa baadaye|Bomba post oyo mpo na sima",
    ph_ig_launch: "Lancement officiel|Official launch|Lanzamiento oficial|Lancio ufficiale|Lançamento oficial|Offizieller Start|Uzinduzi rasmi|Kofungola ya sika",
    ph_ig_soon: "Bientôt disponible|Coming soon|Próximamente|Prossimamente|Em breve|Demnächst verfügbar|Inakuja hivi karibuni|Ekoya noki",
    ph_ig_offer: "Offre limitée|Limited offer|Oferta limitada|Offerta limitata|Oferta limitada|Begrenztes Angebot|Ofa ndogo|Offre ya mokuse",
    ph_ig_step1: "Choisis ton objectif|Choose your goal|Elige tu objetivo|Scegli il tuo obiettivo|Escolha seu objetivo|Wähle dein Ziel|Chagua lengo lako|Pona mokano na yo",
    ph_ig_step2: "Prépare ton plan|Prepare your plan|Prepara tu plan|Prepara il tuo piano|Prepare seu plano|Bereite deinen Plan vor|Andaa mpango wako|Bongisa plan na yo",
    ph_ig_step3: "Passe à l’action|Take action|Pasa a la acción|Passa all’azione|Entre em ação|Werde aktiv|Chukua hatua|Banda kosala",
    ph_fb_ann: "Annonce importante|Important announcement|Anuncio importante|Annuncio importante|Anúncio importante|Wichtige Ankündigung|Tangazo muhimu|Sango ya motuya",
    ph_fb_open: "Nous sommes ouverts|We are open|Estamos abiertos|Siamo aperti|Estamos abertos|Wir haben geöffnet|Tuko wazi|Tofungwami",
    ph_fb_hours: "Lundi – Samedi · 8 h – 18 h|Monday – Saturday · 8 am – 6 pm|Lunes – Sábado · 8 h – 18 h|Lunedì – Sabato · 8 – 18|Segunda – Sábado · 8 h – 18 h|Montag – Samstag · 8 – 18 Uhr|Jumatatu – Jumamosi · 08:00 – 18:00|Lundi – Samedi · 8 h – 18 h",
    ph_fb_join: "Rejoignez notre communauté|Join our community|Únete a nuestra comunidad|Unisciti alla nostra community|Junte-se à nossa comunidade|Werde Teil unserer Community|Jiunge na jumuiya yetu|Kota na lisanga na biso",
    ph_fb_share: "Partagez avec vos amis|Share with your friends|Comparte con tus amigos|Condividi con i tuoi amici|Compartilhe com seus amigos|Teile mit deinen Freunden|Shiriki na marafiki zako|Kabola na baninga na yo",
    ph_fb_c1: "Entraide|Mutual help|Ayuda mutua|Aiuto reciproco|Ajuda mútua|Gegenseitige Hilfe|Kusaidiana|Kosalisana",
    ph_fb_c2: "Échanges|Conversations|Conversaciones|Scambi|Conversas|Austausch|Mazungumzo|Bisolo",
    ph_fb_c3: "Partage|Sharing|Compartir|Condivisione|Partilha|Teilen|Kushiriki|Kokabola",
    ph_yt_how: "Comment réussir|How to succeed|Cómo triunfar|Come riuscire|Como ter sucesso|So gelingt es|Jinsi ya kufanikiwa|Ndenge ya kolonga",
    ph_yt_secret: "Le secret révélé|The secret revealed|El secreto revelado|Il segreto svelato|O segredo revelado|Das Geheimnis enthüllt|Siri imefichuka|Sekele emonisami",
    ph_yt_top: "Top 5|Top 5|Top 5|Top 5|Top 5|Top 5|Top 5|Top 5",
    ph_yt_tuto: "Tuto complet|Full tutorial|Tutorial completo|Tutorial completo|Tutorial completo|Komplettes Tutorial|Mafunzo kamili|Boyekoli mobimba",
    ph_yt_part: "Épisode 1|Episode 1|Episodio 1|Episodio 1|Episódio 1|Folge 1|Kipindi 1|Episode 1",
    ph_yt_a: "Choix A|Choice A|Opción A|Scelta A|Opção A|Option A|Chaguo A|Choix A",
    ph_yt_b: "Choix B|Choice B|Opción B|Scelta B|Opção B|Option B|Chaguo B|Choix B",
    tp_wed_classic: "Mariage classique|Classic wedding|Boda clásica|Matrimonio classico|Casamento clássico|Klassische Hochzeit|Harusi ya kawaida|Libala ya kala",
    tp_wed_floral: "Mariage romantique|Romantic wedding|Boda romántica|Matrimonio romantico|Casamento romântico|Romantische Hochzeit|Harusi ya kimapenzi|Libala ya bolingo",
    tp_wed_night: "Mariage de nuit|Night wedding|Boda nocturna|Matrimonio serale|Casamento noturno|Hochzeit am Abend|Harusi ya usiku|Libala ya butu",
    tp_con_neon: "Concert néon|Neon concert|Concierto neón|Concerto neon|Show neon|Neon-Konzert|Tamasha la neon|Concert ya neon",
    tp_con_stage: "Concert sur scène|Stage concert|Concierto en escenario|Concerto sul palco|Show no palco|Bühnenkonzert|Tamasha jukwaani|Concert na scène",
    tp_auto_sale: "Voiture à vendre|Car for sale|Coche en venta|Auto in vendita|Carro à venda|Auto zu verkaufen|Gari linauzwa|Motuka ezali kotekama",
    tp_auto_rental: "Location de voitures|Car rental|Alquiler de coches|Noleggio auto|Aluguel de carros|Autovermietung|Kukodisha magari|Kokoloba motuka",
    tp_auto_garage: "Garage et entretien|Garage and maintenance|Taller y mantenimiento|Officina e manutenzione|Oficina e manutenção|Werkstatt und Wartung|Karakana na matengenezo|Garage mpe bobateli",
    tp_beauty_spa: "Institut de beauté|Beauty spa|Centro de belleza|Centro estetico|Instituto de beleza|Schönheitsinstitut|Kituo cha urembo|Institut ya kitoko",
    tp_beauty_makeup: "Maquillage professionnel|Professional makeup|Maquillaje profesional|Trucco professionale|Maquiagem profissional|Professionelles Make-up|Vipodozi vya kitaalamu|Maquillage ya professionnel",
    tp_beauty_hair: "Salon de coiffure|Hair salon|Peluquería|Salone di parrucchiere|Salão de cabeleireiro|Friseursalon|Saluni ya nywele|Salon ya nsuki",
    tp_mode_lookbook: "Lookbook mode|Fashion lookbook|Lookbook de moda|Lookbook moda|Lookbook de moda|Mode-Lookbook|Lookbook ya mitindo|Lookbook ya mode",
    tp_mode_sale: "Soldes de mode|Fashion sale|Rebajas de moda|Saldi moda|Liquidação de moda|Mode-Sale|Mauzo ya mitindo|Soldes ya mode",
    tp_banner_promo: "Bannière promotion|Promotion banner|Banner de promoción|Banner promozione|Banner de promoção|Aktionsbanner|Bango la promosheni|Banière ya promotion",
    tp_banner_shop: "Bannière boutique|Shop banner|Banner de tienda|Banner negozio|Banner de loja|Shop-Banner|Bango la duka|Banière ya magasin",
    tp_banner_join: "Bannière communauté|Community banner|Banner de comunidad|Banner community|Banner de comunidade|Community-Banner|Bango la jumuiya|Banière ya lisanga",
    tp_cover_biz: "Couverture entreprise|Business cover|Portada de empresa|Copertina aziendale|Capa de empresa|Unternehmens-Cover|Jalada la biashara|Cover ya entreprise",
    tp_cover_channel: "Bannière de chaîne YouTube|YouTube channel banner|Banner de canal de YouTube|Banner canale YouTube|Banner de canal do YouTube|YouTube-Kanalbanner|Bango la kituo cha YouTube|Banière ya chaîne YouTube",
    tp_cover_video: "Couverture de vidéo|Video cover|Portada de vídeo|Copertina video|Capa de vídeo|Video-Cover|Jalada la video|Cover ya video",
    tp_igp_tip: "Post astuce|Tip post|Publicación de consejo|Post consiglio|Post de dica|Tipp-Beitrag|Chapisho la ushauri|Post ya toli",
    tp_igp_launch: "Post lancement|Launch post|Publicación de lanzamiento|Post lancio|Post de lançamento|Launch-Beitrag|Chapisho la uzinduzi|Post ya kofungola",
    tp_igp_offer: "Post offre limitée|Limited offer post|Publicación de oferta limitada|Post offerta limitata|Post de oferta limitada|Beitrag Begrenztes Angebot|Chapisho la ofa ndogo|Post ya offre ya mokuse",
    tp_fbp_announce: "Annonce Facebook|Facebook announcement|Anuncio de Facebook|Annuncio Facebook|Anúncio do Facebook|Facebook-Ankündigung|Tangazo la Facebook|Sango ya Facebook",
    tp_fbp_open: "Horaires d’ouverture|Opening hours|Horario de apertura|Orari di apertura|Horário de funcionamento|Öffnungszeiten|Saa za kufungua|Ngonga ya kofungola",
    tp_fbp_community: "Communauté Facebook|Facebook community|Comunidad de Facebook|Community Facebook|Comunidade do Facebook|Facebook-Community|Jumuiya ya Facebook|Lisanga ya Facebook",
    tp_ytt_howto: "Miniature tutoriel|Tutorial thumbnail|Miniatura de tutorial|Miniatura tutorial|Miniatura de tutorial|Tutorial-Vorschaubild|Kijipicha cha mafunzo|Miniature ya boyekoli",
    tp_ytt_vs: "Miniature comparatif|Versus thumbnail|Miniatura comparativa|Miniatura confronto|Miniatura comparativa|Vergleichs-Vorschaubild|Kijipicha cha ulinganisho|Miniature ya kokokanisa",
    tp_ytt_top: "Miniature Top 5|Top 5 thumbnail|Miniatura Top 5|Miniatura Top 5|Miniatura Top 5|Top-5-Vorschaubild|Kijipicha cha Top 5|Miniature ya Top 5",
    tpc_wed: "Mariages|Weddings|Bodas|Matrimoni|Casamentos|Hochzeiten|Harusi|Balibala",
    tpc_concert: "Concerts|Concerts|Conciertos|Concerti|Shows|Konzerte|Matamasha|Ba concert",
    tpc_auto: "Automobile|Automotive|Automoción|Automobili|Automóveis|Automobil|Magari|Ba motuka",
    tpc_beauty: "Beauté|Beauty|Belleza|Bellezza|Beleza|Schönheit|Urembo|Kitoko",
    tpc_banner: "Bannières|Banners|Banners|Banner|Banners|Banner|Mabango|Ba banière",
    tpc_cover: "Couvertures|Covers|Portadas|Copertine|Capas|Cover|Majalada|Ba cover",
    tpc_igpost: "Publications Instagram|Instagram posts|Publicaciones de Instagram|Post Instagram|Posts do Instagram|Instagram-Beiträge|Machapisho ya Instagram|Ba post ya Instagram",
    tpc_fbpost: "Publications Facebook|Facebook posts|Publicaciones de Facebook|Post Facebook|Posts do Facebook|Facebook-Beiträge|Machapisho ya Facebook|Ba post ya Facebook",
    tpc_ytthumb: "Miniatures YouTube|YouTube thumbnails|Miniaturas de YouTube|Miniature YouTube|Miniaturas do YouTube|YouTube-Vorschaubilder|Vijipicha vya YouTube|Ba miniature ya YouTube",
    tp_mkt_digital: "Marketing digital|Digital marketing|Marketing digital|Marketing digitale|Marketing digital|Digitales Marketing|Masoko ya kidijitali|Marketing ya digital",
    tp_ref_concert_torn: "Concert sur papier déchiré|Concert on torn paper|Concierto en papel rasgado|Concerto su carta strappata|Show em papel rasgado|Konzert auf zerrissenem Papier|Tamasha kwenye karatasi iliyochanika|Concert sur papier déchiré",
    tp_ref_savedate: "Réservez la date (calendrier percé)|Save the date (torn calendar)|Reserva la fecha (calendario roto)|Segna la data (calendario bucato)|Reserve a data (calendário rasgado)|Termin vormerken (Kalender mit Loch)|Hifadhi tarehe (kalenda iliyotobolewa)|Réservez la date (calendrier percé)",
    tp_ref_wa_qr: "Carte QR WhatsApp|WhatsApp QR card|Tarjeta QR de WhatsApp|Scheda QR di WhatsApp|Cartão QR do WhatsApp|WhatsApp-QR-Karte|Kadi ya QR ya WhatsApp|Carte QR WhatsApp",
    tp_ref_hashtags: "13 hashtags (carte sombre)|13 hashtags (dark card)|13 hashtags (tarjeta oscura)|13 hashtag (scheda scura)|13 hashtags (cartão escuro)|13 Hashtags (dunkle Karte)|Hashtag 13 (kadi nyeusi)|13 hashtags (carte sombre)",
    tp_ref_headline: "Gros titre avec ombre|Headline with shadow|Titular con sombra|Titolo con ombra|Título com sombra|Schlagzeile mit Schatten|Kichwa chenye kivuli|Gros titre avec ombre",
    tp_ref_newpost: "Ruban « Nouveau post »|New post tape|Cinta de nueva publicación|Nastro nuovo post|Fita de nova publicação|Band „Neuer Beitrag“|Utepe wa chapisho jipya|Ruban « Nouveau post »",
    tp_ref_paper_hole: "Papier percé|Torn paper hole|Papel con agujero|Carta bucata|Papel rasgado com buraco|Papier mit Loch|Karatasi iliyotobolewa|Papier percé",
    tp_ref_fonts_story: "Liste de polices (story)|Font list (story)|Lista de fuentes (story)|Elenco di font (story)|Lista de fontes (story)|Schriftenliste (Story)|Orodha ya fonti (story)|Liste de polices (story)",
    tp_ref_signature: "Signature manuscrite|Handwritten signature|Firma manuscrita|Firma scritta a mano|Assinatura manuscrita|Handschriftliche Signatur|Sahihi ya mkono|Signature manuscrite",
    ph_mk_web: "Site web|Website|Sitio web|Sito web|Site|Website|Tovuti|Site web",
    ph_mk_ads: "Publicité en ligne|Online ads|Publicidad en línea|Pubblicità online|Publicidade online|Online-Werbung|Matangazo mtandaoni|Pub na internet",
    ph_mk_vis: "Visibilité en ligne|Online visibility|Visibilidad en línea|Visibilità online|Visibilidade online|Online-Sichtbarkeit|Kuonekana mtandaoni|Komonana na internet",
    // V63 I18N END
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
    o_copy_fail: "Votre téléphone ne permet pas cette copie ici. Utilisez Partager ou télécharger l’image.|Your phone does not allow this copy here. Use Share or download the image.|Su teléfono no permite esta copia aquí. Use Compartir o descargue la imagen.|Il telefono non permette questa copia qui. Usa Condividi o scarica l’immagine.|O seu telefone não permite esta cópia aqui. Use Partilhar ou transfira a imagem.|Ihr Telefon erlaubt dieses Kopieren hier nicht. Nutzen Sie Teilen oder laden Sie das Bild herunter.|Simu yako hairuhusu nakala hii hapa. Tumia Shiriki au pakua picha.|Telefone na yo endimi kokopi oyo awa te. Salela Kokabola to zwa elilingi.",
    t_ico: "Icônes|Icons|Iconos|Icone|Ícones|Symbole|Aikoni|Ba icônes",
    t_drw: "Dessin|Draw|Dibujo|Disegno|Desenho|Zeichnen|Chora|Dessin",
    t_lay: "Calques|Layers|Capas|Livelli|Camadas|Ebenen|Tabaka|Ba calques",
    b_zout: "Dézoomer|Zoom out|Alejar|Riduci|Reduzir|Verkleinern|Punguza|Kokitisa",
    b_zin: "Zoomer|Zoom in|Acercar|Ingrandisci|Ampliar|Vergrößern|Kuza|Kobakisa",
    b_full: "Plein écran (grand espace de travail)|Full screen (large workspace)|Pantalla completa (espacio grande)|Schermo intero (area di lavoro grande)|Tela cheia (área de trabalho grande)|Vollbild (großer Arbeitsbereich)|Skrini nzima (nafasi kubwa ya kazi)|Ecran mobimba (esika monene ya mosala)",
    b_zpre: "Niveaux de zoom (touche pour changer)|Zoom levels (tap to change)|Niveles de zoom (toca para cambiar)|Livelli di zoom (tocca per cambiare)|Níveis de zoom (toque para mudar)|Zoomstufen (tippen zum Wechseln)|Viwango vya kukuza (gusa kubadilisha)|Mitéya ya zoom (kanga mpo na kobongola)",
    m_full_on: "Plein écran : touche l'icône à nouveau pour revenir|Full screen: tap the icon again to go back|Pantalla completa: toca el icono otra vez para volver|Schermo intero: tocca di nuovo l'icona per tornare|Tela cheia: toque no ícone de novo para voltar|Vollbild: Symbol erneut antippen zum Zurückkehren|Skrini nzima: gusa ikoni tena kurudi|Ecran mobimba: kanga elilingi lisusu mpo na kozonga",
    m_full_off: "Retour à l'affichage normal|Back to normal view|Vuelta a la vista normal|Ritorno alla vista normale|De volta à vista normal|Zurück zur normalen Ansicht|Rudi kwenye mwonekano wa kawaida|Kozonga na lolenge ya kala",
    b_zfit: "Ajuster à l'écran|Fit to screen|Ajustar a la pantalla|Adatta allo schermo|Ajustar à tela|An Bildschirm anpassen|Rekebisha skrini|Kokokisa na ecran",
    b_hand: "Main : déplacer la vue|Hand: move the view|Mano: mover la vista|Mano: sposta la vista|Mão: mover a vista|Hand: Ansicht verschieben|Mkono: sogeza mwonekano|Loboko : kokende na vue",
    b_snap: "Aimantation|Snapping|Imán|Aggancio|Ímã|Einrasten|Mvuto|Aimantation",
    b_grid: "Grille|Grid|Cuadrícula|Griglia|Grade|Raster|Gridi|Grille",
    b_rul: "Règles|Rulers|Reglas|Righelli|Réguas|Lineale|Rula|Ba règles",
    q_ph: "Écris ton texte ici|Type your text here|Escribe tu texto aquí|Scrivi qui il testo|Digite seu texto aqui|Text hier eingeben|Andika maandishi hapa|Koma texte na yo awa",
    q_smaller: "Texte plus petit|Smaller text|Texto más pequeño|Testo più piccolo|Texto menor|Kleinerer Text|Maandishi madogo|Texte moke",
    q_bigger: "Texte plus grand|Bigger text|Texto más grande|Testo più grande|Texto maior|Größerer Text|Maandishi makubwa|Texte monene",
    d_done: "Terminé|Done|Listo|Fatto|Concluído|Fertig|Imekamilika|Esili",
    h_hand: "Glisse pour déplacer la vue.|Drag to move the view.|Arrastra para mover la vista.|Trascina per spostare la vista.|Arraste para mover a vista.|Ziehen, um die Ansicht zu verschieben.|Buruta kusogeza mwonekano.|Tika mpo na kokende na vue.",
    h_brush: "Pinceau : dessine avec le doigt.|Brush: draw with your finger.|Pincel: dibuja con el dedo.|Pennello: disegna con il dito.|Pincel: desenhe com o dedo.|Pinsel: mit dem Finger zeichnen.|Brashi: chora kwa kidole.|Pinceau : sala dessin na mosapi.",
    h_marker: "Surligneur : trait large et transparent.|Highlighter: wide, see-through stroke.|Resaltador: trazo ancho y transparente.|Evidenziatore: tratto largo e trasparente.|Marca-texto: traço largo e transparente.|Textmarker: breiter, transparenter Strich.|Kialama: mstari mpana unaoonekana.|Surligneur : ligne monene ya pɛtɛɛ.",
    h_erase: "Gomme : touche un trait pour l'effacer.|Eraser: touch a stroke to delete it.|Goma: toca un trazo para borrarlo.|Gomma: tocca un tratto per cancellarlo.|Borracha: toque em um traço para apagá-lo.|Radierer: Strich berühren, um ihn zu löschen.|Kifutio: gusa mstari ili kuufuta.|Gomme : kota na ligne mpo na kolongola yango.",
    h_pen: "Stylo : touche pour poser des points, puis termine la forme.|Pen: tap to place points, then finish the shape.|Pluma: toca para poner puntos y termina la forma.|Penna: tocca per mettere punti, poi termina la forma.|Caneta: toque para colocar pontos e termine a forma.|Stift: Punkte antippen, dann die Form abschließen.|Kalamu: gusa kuweka nukta, kisha maliza umbo.|Stylo : kota mpo na kotia ba points, sima osilisa lolenge.",
    h_wand: "Baguette : touche une couleur de la photo pour l'effacer.|Wand: tap a colour of the photo to erase it.|Varita: toca un color de la foto para borrarlo.|Bacchetta: tocca un colore della foto per cancellarlo.|Varinha: toque em uma cor da foto para apagá-la.|Zauberstab: Farbe im Foto antippen, um sie zu löschen.|Fimbo: gusa rangi ya picha ili kuifuta.|Baguette : kota na langi ya photo mpo na kolongola yango.",
    m_snap_on: "Aimantation activée.|Snapping on.|Imán activado.|Aggancio attivo.|Ímã ativado.|Einrasten an.|Mvuto umewashwa.|Aimantation esali.",
    m_snap_off: "Aimantation désactivée.|Snapping off.|Imán desactivado.|Aggancio disattivato.|Ímã desativado.|Einrasten aus.|Mvuto umezimwa.|Aimantation esali te.",
    m_pen_min: "Pose au moins 3 points.|Place at least 3 points.|Pon al menos 3 puntos.|Metti almeno 3 punti.|Coloque pelo menos 3 pontos.|Setze mindestens 3 Punkte.|Weka angalau nukta 3.|Tia ata ba points 3.",
    m_wand_none: "Rien à effacer ici. Essaie une zone de couleur plus unie ou augmente la tolérance.|Nothing to erase here. Try a plainer colour area or raise the tolerance.|Nada que borrar aquí. Prueba una zona de color más lisa o sube la tolerancia.|Niente da cancellare qui. Prova un'area di colore più uniforme o aumenta la tolleranza.|Nada para apagar aqui. Tente uma área de cor mais lisa ou aumente a tolerância.|Hier gibt es nichts zu löschen. Wähle eine gleichmäßigere Farbfläche oder erhöhe die Toleranz.|Hakuna cha kufuta hapa. Jaribu eneo la rangi moja zaidi au ongeza uvumilivu.|Eloko ya kolongola te awa. Meka esika ya langi moko to bakisa tolérance.",
    m_bg_done: "Fond supprimé.|Background removed.|Fondo eliminado.|Sfondo rimosso.|Fundo removido.|Hintergrund entfernt.|Mandharinyuma imeondolewa.|Fond elongolami.",
    l_draw: "Dessin|Drawing|Dibujo|Disegno|Desenho|Zeichnung|Mchoro|Dessin",
    ph_photo: "Touche pour ajouter une photo|Tap to add a photo|Toca para añadir una foto|Tocca per aggiungere una foto|Toque para adicionar uma foto|Tippen, um ein Foto hinzuzufügen|Gusa kuongeza picha|Kota mpo na kotia photo",
    a_frame: "Cadre photo|Photo frame|Marco de foto|Cornice foto|Moldura de foto|Fotorahmen|Fremu ya picha|Cadre ya photo",
    s_shapes: "Formes|Shapes|Formas|Forme|Formas|Formen|Maumbo|Ba formes",
    s_frames: "Cadres photo prêts|Ready photo frames|Marcos de foto listos|Cornici foto pronte|Molduras prontas|Fertige Fotorahmen|Fremu tayari za picha|Ba cadres ya photo esili",
    e_hint: "Touche un élément pour l'ajouter. Il apparaît au centre de l'aperçu : déplace-le avec le doigt.|Tap an element to add it. It appears in the middle of the preview: drag it with your finger.|Toca un elemento para añadirlo. Aparece en el centro de la vista previa: arrástralo con el dedo.|Tocca un elemento per aggiungerlo. Appare al centro dell'anteprima: trascinalo con il dito.|Toque em um elemento para adicioná-lo. Ele aparece no centro da pré-visualização: arraste-o com o dedo.|Tippe ein Element an, um es hinzuzufügen. Es erscheint in der Mitte der Vorschau: Mit dem Finger verschieben.|Gusa kipengele ili kukiongeza. Kinaonekana katikati ya hakiki: kiburute kwa kidole.|Kota na eloko mpo na kotia yango. Ewuti na katikati ya aperçu : tika yango na mosapi.",
    s_icons: "Icônes|Icons|Iconos|Icone|Ícones|Symbole|Aikoni|Ba icônes",
    s_titles: "Titres prêts|Ready-made titles|Títulos listos|Titoli pronti|Títulos prontos|Fertige Titel|Vichwa tayari|Ba titre esili",
    s_titles_note: "Touche un titre pour l’ajouter, puis change seulement le texte et les couleurs.|Tap a title to add it, then change only the text and colours.|Toca un título para añadirlo y cambia solo el texto y los colores.|Tocca un titolo per aggiungerlo, poi cambia solo testo e colori.|Toque num título para o adicionar e mude só o texto e as cores.|Tippe auf einen Titel, um ihn hinzuzufügen, und ändere nur Text und Farben.|Gusa kichwa ili kukiongeza, kisha badilisha maandishi na rangi tu.|Fina titre mpo na kobakisa yango, sima bongola kaka maloba na ba couleur.",
    s_comp: "Composants prêts|Ready components|Componentes listos|Componenti pronti|Componentes prontos|Fertige Bausteine|Vipengele tayari|Ba composants esili",
    ig_contact: "Contact|Contact|Contacto|Contatti|Contato|Kontakt|Mawasiliano|Contact",
    ig_biz: "Commerce|Business|Negocios|Commercio|Negócios|Geschäft|Biashara|Commerce",
    ig_life: "Vie et loisirs|Life and leisure|Vida y ocio|Vita e svago|Vida e lazer|Leben und Freizeit|Maisha na burudani|Bomoi na eyamba",
    ig_media: "Médias et création|Media and creation|Medios y creación|Media e creazione|Mídia e criação|Medien und Kreatives|Vyombo na ubunifu|Média na création",
    ig_people: "Personnes et symboles|People and symbols|Personas y símbolos|Persone e simboli|Pessoas e símbolos|Menschen und Symbole|Watu na alama|Bato na ba symboles",
    ig_food: "Cuisine et boissons|Food and drinks|Comida y bebidas|Cibo e bevande|Comida e bebidas|Essen und Trinken|Chakula na vinywaji|Bilei na masanga",
    ig_transport: "Transport|Transport|Transporte|Trasporti|Transporte|Verkehr|Usafiri|Mobembo",
    ig_estate: "Immobilier et maison|Real estate and home|Inmuebles y hogar|Immobili e casa|Imóveis e casa|Immobilien und Haus|Mali isiyohamishika na nyumba|Ndako mpe ba ndako",
    ig_edu: "Éducation|Education|Educación|Istruzione|Educação|Bildung|Elimu|Boyekoli",
    ig_health: "Santé|Health|Salud|Salute|Saúde|Gesundheit|Afya|Bokolongono",
    ig_sport: "Sport|Sport|Deporte|Sport|Esporte|Sport|Michezo|Ba sport",
    ig_tech: "Technologie|Technology|Tecnología|Tecnologia|Tecnologia|Technologie|Teknolojia|Technologie",
    ig_money: "Argent et finance|Money and finance|Dinero y finanzas|Denaro e finanza|Dinheiro e finanças|Geld und Finanzen|Pesa na fedha|Mbongo mpe finances",
    ig_nature: "Nature et météo|Nature and weather|Naturaleza y clima|Natura e meteo|Natureza e clima|Natur und Wetter|Asili na hali ya hewa|Nzoto ya nsé mpe mpeto",
    ig_travel: "Voyage et tourisme|Travel and tourism|Viajes y turismo|Viaggi e turismo|Viagens e turismo|Reisen und Tourismus|Safari na utalii|Mobembo mpe turisme",
    ig_fashion: "Mode et beauté|Fashion and beauty|Moda y belleza|Moda e bellezza|Moda e beleza|Mode und Schönheit|Mitindo na urembo|Mode mpe kitoko",
    ig_events: "Fêtes et événements|Parties and events|Fiestas y eventos|Feste ed eventi|Festas e eventos|Feste und Events|Sherehe na matukio|Ba fête mpe makambo",
    ig_tools: "Outils et chantier|Tools and building|Herramientas y obra|Attrezzi e cantiere|Ferramentas e obra|Werkzeug und Bau|Zana na ujenzi|Bisalelo mpe ndako ezali kosalama",
    ig_awards: "Récompenses|Awards|Premios|Premi|Prêmios|Auszeichnungen|Tuzo|Bozongisi",
    st_bar: "Barre de contact|Contact bar|Barra de contacto|Barra contatti|Barra de contato|Kontaktleiste|Upau wa mawasiliano|Barre ya contact",
    st_badge: "Badge de date|Date badge|Insignia de fecha|Badge data|Selo de data|Datumsabzeichen|Beji ya tarehe|Badge ya date",
    st_ticket: "Étiquette inclinée|Tilted tag|Etiqueta inclinada|Etichetta inclinata|Etiqueta inclinada|Schräges Etikett|Lebo iliyoinama|Étiquette ya kokweya",
    st_price: "Carte de prix|Price card|Tarjeta de precio|Scheda prezzo|Cartão de preço|Preiskarte|Kadi ya bei|Carte ya ntalo",
    st_qr: "Cadre QR|QR frame|Marco QR|Cornice QR|Moldura QR|QR-Rahmen|Fremu ya QR|Cadre QR",
    st_check: "Liste à cocher|Checklist|Lista de verificación|Lista di controllo|Lista de verificação|Checkliste|Orodha ya kukagua|Liste ya ba cases",
    st_glass: "Barre vitrée|Glass bar|Barra de cristal|Barra vetro|Barra de vidro|Glasleiste|Upau wa kioo|Barre ya verre",
    st_wave: "Vague séparatrice|Wave divider|Divisor de ola|Divisore a onda|Divisor ondulado|Wellentrenner|Kigawanyo cha wimbi|Mbonge ya kokabola",
    ph_mon: "DÉC|DEC|DIC|DIC|DEZ|DEZ|DES|DES",
    ph_from: "À partir de|From|Desde|Da|A partir de|Ab|Kuanzia|Uta",
    ph_chk1: "Livraison rapide|Fast delivery|Entrega rápida|Consegna veloce|Entrega rápida|Schnelle Lieferung|Uwasilishaji wa haraka|Livraison noki",
    ph_chk2: "Qualité garantie|Guaranteed quality|Calidad garantizada|Qualità garantita|Qualidade garantida|Garantierte Qualität|Ubora uliohakikishwa|Kalite ya solo",
    ph_chk3: "Prix accessibles|Affordable prices|Precios accesibles|Prezzi accessibili|Preços acessíveis|Faire Preise|Bei nafuu|Ntalo ya pɛtɛɛ",
    ph_qr: "Scannez-moi|Scan me|Escanéame|Scansionami|Escaneie-me|Scan mich|Nichanganue|Scan ngai",
    d_tools: "Outils de dessin|Drawing tools|Herramientas de dibujo|Strumenti di disegno|Ferramentas de desenho|Zeichenwerkzeuge|Zana za kuchora|Ba outils ya dessin",
    d_brush: "Pinceau|Brush|Pincel|Pennello|Pincel|Pinsel|Brashi|Pinceau",
    d_marker: "Surligneur|Highlighter|Resaltador|Evidenziatore|Marca-texto|Textmarker|Kialama|Surligneur",
    d_erase: "Gomme|Eraser|Goma|Gomma|Borracha|Radierer|Kifutio|Gomme",
    d_pen: "Stylo (forme)|Pen (shape)|Pluma (forma)|Penna (forma)|Caneta (forma)|Stift (Form)|Kalamu (umbo)|Stylo (lolenge)",
    d_size: "Épaisseur|Thickness|Grosor|Spessore|Espessura|Dicke|Unene|Mozindo",
    d_finish: "Terminer la forme|Finish the shape|Terminar la forma|Termina la forma|Terminar a forma|Form abschließen|Maliza umbo|Suka lolenge",
    d_undo_pt: "Retirer le dernier point|Remove last point|Quitar el último punto|Rimuovi l'ultimo punto|Remover o último ponto|Letzten Punkt entfernen|Ondoa nukta ya mwisho|Longola point ya nsuka",
    d_cancel: "Annuler la forme|Cancel the shape|Cancelar la forma|Annulla la forma|Cancelar a forma|Form abbrechen|Ghairi umbo|Boya lolenge",
    d_new: "Nouveau calque de dessin|New drawing layer|Nueva capa de dibujo|Nuovo livello di disegno|Nova camada de desenho|Neue Zeichenebene|Tabaka mpya ya mchoro|Calque sika ya dessin",
    d_clear: "Effacer tout le dessin|Clear the whole drawing|Borrar todo el dibujo|Cancella tutto il disegno|Apagar todo o desenho|Ganze Zeichnung löschen|Futa mchoro wote|Longola dessin nyonso",
    d_tip: "Choisis un outil, puis dessine directement sur l'aperçu. Chaque trait reste sur son propre calque et s'annule avec le bouton Annuler.|Pick a tool, then draw directly on the preview. Strokes stay on their own layer and can be undone with the Undo button.|Elige una herramienta y dibuja directamente en la vista previa. Los trazos quedan en su propia capa y se deshacen con el botón Deshacer.|Scegli uno strumento e disegna direttamente sull'anteprima. I tratti restano sul loro livello e si annullano con il pulsante Annulla.|Escolha uma ferramenta e desenhe diretamente na pré-visualização. Os traços ficam na própria camada e se desfazem com o botão Desfazer.|Wähle ein Werkzeug und zeichne direkt in der Vorschau. Striche bleiben auf ihrer eigenen Ebene und lassen sich mit Rückgängig entfernen.|Chagua zana kisha chora moja kwa moja kwenye hakiki. Mistari hubaki kwenye tabaka lake na hutenduliwa kwa kitufe cha Tendua.|Pona outil, sima sala dessin na aperçu. Ba traits ekotikala na calque na yango, mpe okoki kozongisa na bouton Kozongisa.",
    d_wand_tol: "Tolérance de la baguette|Wand tolerance|Tolerancia de la varita|Tolleranza della bacchetta|Tolerância da varinha|Zauberstab-Toleranz|Uvumilivu wa fimbo|Tolérance ya baguette",
    d_wand_hint: "Choisis une photo, puis touche la couleur à effacer sur l'aperçu.|Pick a photo, then tap the colour to erase on the preview.|Elige una foto y toca el color que quieres borrar en la vista previa.|Scegli una foto, poi tocca sull'anteprima il colore da cancellare.|Escolha uma foto e toque na cor a apagar na pré-visualização.|Wähle ein Foto und tippe in der Vorschau auf die zu löschende Farbe.|Chagua picha kisha gusa rangi ya kufuta kwenye hakiki.|Pona photo, sima kota na langi ya kolongola na aperçu.",
    l_rename: "Renommer|Rename|Renombrar|Rinomina|Renomear|Umbenennen|Badilisha jina|Bongola nkombo",
    l_group: "Grouper|Group|Agrupar|Raggruppa|Agrupar|Gruppieren|Kusanya|Kosangisa",
    l_ungroup: "Dégrouper|Ungroup|Desagrupar|Separa|Desagrupar|Gruppierung aufheben|Tenganisha|Kokabola",
    l_grp: "Groupe|Group|Grupo|Gruppo|Grupo|Gruppe|Kundi|Groupe",
    l_icon: "Icône|Icon|Icono|Icona|Ícone|Symbol|Aikoni|Icône",
    l_pick: "Cocher pour sélectionner|Tick to select|Marca para seleccionar|Spunta per selezionare|Marque para selecionar|Zum Auswählen anhaken|Weka tiki kuchagua|Pona na croix",
    l_drag: "Glisser pour changer l'ordre|Drag to reorder|Arrastra para reordenar|Trascina per riordinare|Arraste para reordenar|Ziehen zum Umsortieren|Buruta kupanga upya|Tika mpo na kobongola ordre",
    l_align: "Aligner la sélection|Align the selection|Alinear la selección|Allinea la selezione|Alinhar a seleção|Auswahl ausrichten|Panga uteuzi|Kokokisa ba oyo opesi",
    l_distH: "Répartir horizontalement|Distribute horizontally|Distribuir horizontalmente|Distribuisci in orizzontale|Distribuir na horizontal|Horizontal verteilen|Gawanya kwa mlalo|Kokabola na horizontal",
    l_distV: "Répartir verticalement|Distribute vertically|Distribuir verticalmente|Distribuisci in verticale|Distribuir na vertical|Vertikal verteilen|Gawanya kwa wima|Kokabola na vertical",
    l_hint: "Coche plusieurs calques pour les grouper, les aligner ou les répartir. Glisse la poignée pour changer l'ordre.|Tick several layers to group, align or distribute them. Drag the handle to change the order.|Marca varias capas para agruparlas, alinearlas o distribuirlas. Arrastra el asa para cambiar el orden.|Spunta più livelli per raggrupparli, allinearli o distribuirli. Trascina la maniglia per cambiare l'ordine.|Marque várias camadas para agrupá-las, alinhá-las ou distribuí-las. Arraste a alça para mudar a ordem.|Hake mehrere Ebenen an, um sie zu gruppieren, auszurichten oder zu verteilen. Ziehe den Griff, um die Reihenfolge zu ändern.|Weka tiki kwenye tabaka kadhaa ili kuzikusanya, kuzipanga au kuzigawanya. Buruta kishikio kubadilisha mpangilio.|Pona ba calques mingi mpo na kosangisa, kokokisa to kokabola yango. Tika poignée mpo na kobongola ordre.",
    l_n: "{0} calques|{0} layers|{0} capas|{0} livelli|{0} camadas|{0} Ebenen|Tabaka {0}|Ba calques {0}",
    s_skx: "Inclinaison horizontale|Horizontal skew|Inclinación horizontal|Inclinazione orizzontale|Inclinação horizontal|Horizontale Neigung|Mwinamo wa mlalo|Kokweya ya horizontal",
    s_sky: "Inclinaison verticale|Vertical skew|Inclinación vertical|Inclinazione verticale|Inclinação vertical|Vertikale Neigung|Mwinamo wa wima|Kokweya ya vertical",
    s_under: "Souligné|Underline|Subrayado|Sottolineato|Sublinhado|Unterstrichen|Mstari chini|Souligné",
    s_shc: "Ombre portée|Drop shadow|Sombra paralela|Ombra esterna|Sombra projetada|Schlagschatten|Kivuli cha nje|Ombre portée",
    s_sh_col: "Couleur de l'ombre|Shadow colour|Color de la sombra|Colore dell'ombra|Cor da sombra|Schattenfarbe|Rangi ya kivuli|Couleur ya ombre",
    s_sh_op: "Force de l'ombre|Shadow strength|Intensidad de la sombra|Intensità dell'ombra|Intensidade da sombra|Schattenstärke|Nguvu ya kivuli|Makasi ya ombre",
    s_sh_blur: "Flou de l'ombre|Shadow blur|Desenfoque de la sombra|Sfocatura dell'ombra|Desfoque da sombra|Schattenunschärfe|Ukungu wa kivuli|Mwa fulu ya ombre",
    s_sh_x: "Décalage horizontal|Horizontal offset|Desplazamiento horizontal|Scostamento orizzontale|Deslocamento horizontal|Horizontaler Versatz|Mwelekeo wa mlalo|Décalage ya horizontal",
    s_sh_y: "Décalage vertical|Vertical offset|Desplazamiento vertical|Scostamento verticale|Deslocamento vertical|Vertikaler Versatz|Mwelekeo wa wima|Décalage ya vertical",
    s_gtype: "Type de dégradé|Gradient type|Tipo de degradado|Tipo di sfumatura|Tipo de gradiente|Verlaufstyp|Aina ya mteremko|Lolenge ya dégradé",
    gt_l: "Linéaire|Linear|Lineal|Lineare|Linear|Linear|Mstari|Linéaire",
    gt_r: "Radial|Radial|Radial|Radiale|Radial|Radial|Duara|Radial",
    s_col3_on: "Troisième couleur|Third colour|Tercer color|Terzo colore|Terceira cor|Dritte Farbe|Rangi ya tatu|Couleur ya misato",
    s_wave_h: "Hauteur de la courbe|Curve height|Altura de la curva|Altezza della curva|Altura da curva|Kurvenhöhe|Urefu wa mkunjo|Molai ya courbe",
    s_icon_pick: "Changer d'icône|Change icon|Cambiar icono|Cambia icona|Trocar ícone|Symbol ändern|Badilisha aikoni|Bongola icône",
    s_mask: "Forme de la photo (masque)|Photo shape (mask)|Forma de la foto (máscara)|Forma della foto (maschera)|Forma da foto (máscara)|Fotoform (Maske)|Umbo la picha (kinyago)|Lolenge ya photo (masque)",
    mk_none: "Aucune|None|Ninguna|Nessuna|Nenhuma|Keine|Hakuna|Moko te",
    mk_circle: "Cercle|Circle|Círculo|Cerchio|Círculo|Kreis|Duara|Cercle",
    mk_squircle: "Arrondi|Rounded|Redondeado|Arrotondato|Arredondado|Abgerundet|Mviringo|Arrondi",
    mk_heart: "Cœur|Heart|Corazón|Cuore|Coração|Herz|Moyo|Motema",
    mk_star: "Étoile|Star|Estrella|Stella|Estrela|Stern|Nyota|Étoile",
    mk_hex: "Hexagone|Hexagon|Hexágono|Esagono|Hexágono|Sechseck|Pembe sita|Hexagone",
    mk_diamond: "Losange|Diamond|Rombo|Rombo|Losango|Raute|Rombo|Losange",
    mk_tri: "Triangle|Triangle|Triángulo|Triangolo|Triângulo|Dreieck|Pembetatu|Triangle",
    s_fade: "Fondu des bords|Edge fade|Desvanecido de bordes|Dissolvenza dei bordi|Esmaecimento das bordas|Randverlauf|Kufifia kwa kingo|Fondu ya bords",
    fd_none: "Aucun|None|Ninguno|Nessuno|Nenhum|Keiner|Hakuna|Moko te",
    fd_b: "Bas|Bottom|Abajo|Basso|Base|Unten|Chini|Nse",
    fd_t: "Haut|Top|Arriba|Alto|Topo|Oben|Juu|Likolo",
    fd_l: "Gauche|Left|Izquierda|Sinistra|Esquerda|Links|Kushoto|Gauche",
    fd_r: "Droite|Right|Derecha|Destra|Direita|Rechts|Kulia|Droite",
    fd_x: "Gauche et droite|Left and right|Izquierda y derecha|Sinistra e destra|Esquerda e direita|Links und rechts|Kushoto na kulia|Gauche na droite",
    fd_y: "Haut et bas|Top and bottom|Arriba y abajo|Alto e basso|Topo e base|Oben und unten|Juu na chini|Likolo na nse",
    fd_o: "Tous les bords|All edges|Todos los bordes|Tutti i bordi|Todas as bordas|Alle Ränder|Kingo zote|Ba bords nyonso",
    s_fade_len: "Longueur du fondu|Fade length|Longitud del desvanecido|Lunghezza della dissolvenza|Comprimento do esmaecimento|Länge des Verlaufs|Urefu wa kufifia|Molai ya fondu",
    s_adjust: "Réglages de la photo|Photo adjustments|Ajustes de la foto|Regolazioni foto|Ajustes da foto|Fotoanpassungen|Marekebisho ya picha|Ba réglages ya photo",
    ad_b: "Luminosité|Brightness|Brillo|Luminosità|Brilho|Helligkeit|Mwangaza|Mwinda",
    ad_c: "Contraste|Contrast|Contraste|Contrasto|Contraste|Kontrast|Utofautishaji|Contraste",
    ad_s: "Saturation|Saturation|Saturación|Saturazione|Saturação|Sättigung|Ujazo wa rangi|Saturation",
    ad_h: "Teinte|Hue|Tono|Tonalità|Matiz|Farbton|Rangi kuu|Teinte",
    ad_t: "Température|Temperature|Temperatura|Temperatura|Temperatura|Temperatur|Joto|Température",
    ad_sh: "Ombres|Shadows|Sombras|Ombre|Sombras|Schatten|Vivuli|Ba ombres",
    ad_hl: "Hautes lumières|Highlights|Altas luces|Luci|Realces|Lichter|Mwanga mkali|Ba lumières",
    ad_vg: "Vignette|Vignette|Viñeta|Vignettatura|Vinheta|Vignette|Giza kando|Vignette",
    ad_sp: "Sépia|Sepia|Sepia|Seppia|Sépia|Sepia|Sepia|Sepia",
    ad_reset: "Réinitialiser les réglages|Reset adjustments|Restablecer ajustes|Ripristina regolazioni|Redefinir ajustes|Anpassungen zurücksetzen|Weka upya marekebisho|Kozongisa ba réglages",
    fl_noir: "Noir intense|Deep black|Negro intenso|Nero intenso|Preto intenso|Tiefschwarz|Nyeusi kali|Moindo makasi",
    fl_pop: "Pop|Pop|Pop|Pop|Pop|Pop|Pop|Pop",
    fl_matte: "Mat|Matte|Mate|Opaco|Fosco|Matt|Hafifu|Mat",
    fl_drama: "Dramatique|Dramatic|Dramático|Drammatico|Dramático|Dramatisch|Ya kuigiza|Ya makasi",
    s_crop_pre: "Recadrage rapide|Quick crop|Recorte rápido|Ritaglio rapido|Corte rápido|Schnellzuschnitt|Kata haraka|Kokata noki",
    cr_free: "Libre|Free|Libre|Libero|Livre|Frei|Huru|Libre",
    s_autobg: "Supprimer le fond automatiquement|Remove the background automatically|Eliminar el fondo automáticamente|Rimuovi lo sfondo automaticamente|Remover o fundo automaticamente|Hintergrund automatisch entfernen|Ondoa mandharinyuma kiotomatiki|Longola fond na ndenge ya automatique",
    s_autobg_note: "Marche bien sur un fond uni ou peu dégradé. Pour un fond compliqué, utilise la baguette ou le détourage manuel.|Works best on a plain or lightly graded background. For a busy background, use the wand.|Funciona mejor con un fondo liso o poco degradado. Para un fondo complicado, usa la varita.|Funziona meglio su sfondo uniforme o poco sfumato. Per uno sfondo complesso usa la bacchetta.|Funciona melhor em fundo liso ou pouco degradê. Para um fundo complicado, use a varinha.|Funktioniert am besten bei einfarbigem oder leicht verlaufendem Hintergrund. Bei komplexem Hintergrund nutze den Zauberstab.|Inafaa zaidi kwenye mandharinyuma tupu au yenye mteremko kidogo. Kwa mandharinyuma tata, tumia fimbo.|Esalaka malamu na fond ya langi moko to dégradé moke. Mpo na fond ya mpasi, salela baguette.",
    s_wand_go: "Baguette magique : effacer une couleur|Magic wand: erase a colour|Varita mágica: borrar un color|Bacchetta magica: cancella un colore|Varinha mágica: apagar uma cor|Zauberstab: Farbe löschen|Fimbo ya uchawi: futa rangi|Baguette magique : kolongola langi",
    s_fr_ratio: "Format du cadre|Frame ratio|Formato del marco|Formato della cornice|Formato da moldura|Rahmenformat|Umbo la fremu|Format ya cadre",
    s_fr_zoom: "Zoom de la photo|Photo zoom|Zoom de la foto|Zoom della foto|Zoom da foto|Foto-Zoom|Kukuza picha|Zoom ya photo",
    s_fr_x: "Décaler horizontalement|Shift horizontally|Mover horizontalmente|Sposta in orizzontale|Mover na horizontal|Horizontal verschieben|Sogeza kwa mlalo|Bongola na horizontal",
    s_fr_y: "Décaler verticalement|Shift vertically|Mover verticalmente|Sposta in verticale|Mover na vertical|Vertikal verschieben|Sogeza kwa wima|Bongola na vertical",
    s_replace: "Remplacer la photo|Replace the photo|Reemplazar la foto|Sostituisci la foto|Substituir a foto|Foto ersetzen|Badilisha picha|Bongola photo",
    s_rm_photo: "Vider le cadre|Empty the frame|Vaciar el marco|Svuota la cornice|Esvaziar a moldura|Rahmen leeren|Futa picha ya fremu|Longola photo na cadre",
    s_draw_edit: "Ce calque contient des traits de dessin. Utilise l'onglet Dessin pour en ajouter ou la gomme pour en retirer.|This layer holds drawing strokes. Use the Draw tab to add more or the eraser to remove some.|Esta capa contiene trazos de dibujo. Usa la pestaña Dibujo para añadir más o la goma para quitar.|Questo livello contiene tratti di disegno. Usa la scheda Disegno per aggiungerne o la gomma per toglierne.|Esta camada contém traços de desenho. Use a aba Desenho para adicionar ou a borracha para remover.|Diese Ebene enthält Zeichenstriche. Mit dem Tab Zeichnen fügst du welche hinzu, mit dem Radierer entfernst du sie.|Tabaka hili lina mistari ya mchoro. Tumia kichupo cha Chora kuongeza au kifutio kuondoa.|Calque oyo ezali na ba traits ya dessin. Salela onglet Dessin mpo na kobakisa to gomme mpo na kolongola.",
    s_orient: "Orientation|Orientation|Orientación|Orientamento|Orientação|Ausrichtung|Mwelekeo|Orientation",
    o_port: "Portrait|Portrait|Vertical|Verticale|Retrato|Hochformat|Wima|Portrait",
    o_land: "Paysage|Landscape|Horizontal|Orizzontale|Paisagem|Querformat|Mlalo|Paysage",
    o_sq: "Carré|Square|Cuadrado|Quadrato|Quadrado|Quadrat|Mraba|Carré",
    s_custom_dim: "Largeur et hauteur libres (en pixels)|Free width and height (in pixels)|Ancho y alto libres (en píxeles)|Larghezza e altezza libere (in pixel)|Largura e altura livres (em pixels)|Freie Breite und Höhe (in Pixel)|Upana na urefu huru (kwa pikseli)|Largeur na hauteur ya bonsomi (na pixels)",
    g_guides: "Repères personnalisés|Custom guides|Guías personalizadas|Guide personalizzate|Guias personalizadas|Eigene Hilfslinien|Miongozo maalum|Ba repères ya yo moko",
    g_add_v: "Repère vertical|Vertical guide|Guía vertical|Guida verticale|Guia vertical|Vertikale Hilfslinie|Mwongozo wima|Repère ya vertical",
    g_add_h: "Repère horizontal|Horizontal guide|Guía horizontal|Guida orizzontale|Guia horizontal|Horizontale Hilfslinie|Mwongozo mlalo|Repère ya horizontal",
    g_clear: "Effacer les repères|Clear guides|Borrar las guías|Cancella le guide|Limpar guias|Hilfslinien löschen|Futa miongozo|Longola ba repères",
    g_note: "Les repères, les règles et la grille aident à placer les éléments ; ils ne sont jamais exportés. Les éléments s'aimantent aux repères.|Guides, rulers and the grid help you place elements; they are never exported. Elements snap to guides.|Las guías, las reglas y la cuadrícula ayudan a colocar los elementos; nunca se exportan. Los elementos se imantan a las guías.|Guide, righelli e griglia aiutano a posizionare gli elementi; non vengono mai esportati. Gli elementi si agganciano alle guide.|Guias, réguas e grade ajudam a posicionar os elementos; nunca são exportadas. Os elementos se alinham às guias.|Hilfslinien, Lineale und Raster helfen beim Platzieren; sie werden nie exportiert. Elemente rasten an Hilfslinien ein.|Miongozo, rula na gridi husaidia kuweka vipengele; havitolewi kamwe. Vipengele hushikamana na miongozo.|Ba repères, ba règles na grille esalisaka kotia ba éléments ; ebimisamaka ata moke te. Ba éléments ekangamaka na ba repères.",
    sh_rframe: "Cadre|Frame|Marco|Cornice|Moldura|Rahmen|Fremu|Cadre",
    sh_larrow: "Flèche longue|Long arrow|Flecha larga|Freccia lunga|Seta longa|Langer Pfeil|Mshale mrefu|Flèche molai",
    sh_line: "Trait|Line|Línea|Linea|Linha|Linie|Mstari|Ligne",
    sh_pent: "Pentagone|Pentagon|Pentágono|Pentagono|Pentágono|Fünfeck|Pembe tano|Pentagone",
    sh_hex: "Hexagone|Hexagon|Hexágono|Esagono|Hexágono|Sechseck|Pembe sita|Hexagone",
    sh_oct: "Octogone|Octagon|Octágono|Ottagono|Octógono|Achteck|Pembe nane|Octogone",
    sh_trap: "Trapèze|Trapezoid|Trapecio|Trapezio|Trapézio|Trapez|Trapezoidi|Trapèze",
    sh_para: "Parallélogramme|Parallelogram|Paralelogramo|Parallelogramma|Paralelogramo|Parallelogramm|Msambamba|Parallélogramme",
    sh_bubble: "Bulle|Speech bubble|Burbuja|Fumetto|Balão|Sprechblase|Kiputo|Bulle",
    sh_ticket: "Ticket|Ticket|Entrada|Biglietto|Ingresso|Ticket|Tiketi|Ticket",
    sh_tag: "Étiquette|Tag|Etiqueta|Etichetta|Etiqueta|Etikett|Lebo|Étiquette",
    sh_ribbon: "Ruban|Ribbon|Cinta|Nastro|Fita|Band|Utepe|Ruban",
    sh_wave: "Vague|Wave|Ola|Onda|Onda|Welle|Wimbi|Mbonge",
    sh_arc: "Arche|Arch|Arco|Arco|Arco|Bogen|Tao|Arche",
    sh_cross: "Croix|Cross|Cruz|Croce|Cruz|Kreuz|Msalaba|Ekulusu",
    sh_moon: "Lune|Moon|Luna|Luna|Lua|Mond|Mwezi|Sanza",
    sh_poly: "Forme libre|Free shape|Forma libre|Forma libera|Forma livre|Freie Form|Umbo huru|Lolenge ya bonsomi",
    d_wand: "Baguette magique|Magic wand|Varita mágica|Bacchetta magica|Varinha mágica|Zauberstab|Fimbo ya uchawi|Baguette magique",
    c_ge: "Géométriques|Geometric|Geométricas|Geometriche|Geométricas|Geometrisch|Za kijiometri|Géométriques",
    c_mi: "Minimalistes|Minimalist|Minimalistas|Minimaliste|Minimalistas|Minimalistisch|Za kiasi|Minimalistes",
    c_hl: "Titres condensés|Condensed headlines|Titulares condensados|Titoli condensati|Títulos condensados|Schmale Titel|Vichwa nyembamba|Ba titres ya molai",
    c_ft: "Futuristes|Futuristic|Futuristas|Futuristici|Futuristas|Futuristisch|Za siku zijazo|Ya mikolo ekoya",
    c_sg: "Signatures|Signatures|Firmas|Firme|Assinaturas|Signaturen|Sahihi|Ba signature",
    c_br: "Pinceau|Brush|Pincel|Pennello|Pincel|Pinsel|Brashi|Pinceau",
    c_af: "Titres et affiches|Titles & posters|Títulos y carteles|Titoli e poster|Títulos e cartazes|Titel & Plakate|Vichwa na mabango|Ba titre na ba affiche",
    c_hw: "À la main|Handwritten|A mano|A mano libera|À mão|Handschrift|Mwandiko wa mkono|Na loboko",
    c_sm: "Petits textes|Small text|Texto pequeño|Testi piccoli|Texto pequeno|Kleiner Text|Maandishi madogo|Ba texte moke",
    bc_ph: "Photographiques|Photographic|Fotográficos|Fotografici|Fotográficos|Fotografisch|Za picha|Ya bafoto",
    bc_ab: "Abstraits|Abstract|Abstractos|Astratti|Abstratos|Abstrakt|Dhahania|Abstrait",
    bc_gr: "Dégradés modernes|Modern gradients|Degradados modernos|Sfumature moderne|Degradês modernos|Moderne Verläufe|Rangi za kisasa|Dégradé ya sika",
    bc_pa: "Papier texturé|Textured paper|Papel texturizado|Carta texturizzata|Papel texturizado|Strukturpapier|Karatasi yenye umbile|Papye ya texture",
    bc_to: "Papier déchiré|Torn paper|Papel rasgado|Carta strappata|Papel rasgado|Zerrissenes Papier|Karatasi iliyopasuka|Papye ya kopasuka",
    bc_cr: "Papier froissé|Crumpled paper|Papel arrugado|Carta stropicciata|Papel amassado|Zerknülltes Papier|Karatasi iliyokunjwa|Papye ya kokunana",
    bc_me: "Métalliques|Metallic|Metálicos|Metallici|Metálicos|Metallisch|Vya chuma|Ya métal",
    bc_li: "Effets de lumière|Light effects|Efectos de luz|Effetti di luce|Efeitos de luz|Lichteffekte|Athari za mwanga|Effets ya mwinda",
    bc_ge: "Géométriques|Geometric|Geométricos|Geometrici|Geométricos|Geometrisch|Maumbo ya jiometri|Ya géométrie",
    bc_mi: "Minimalistes|Minimalist|Minimalistas|Minimalisti|Minimalistas|Minimalistisch|Rahisi|Minimaliste",
    bc_te: "Technologiques|Technology|Tecnológicos|Tecnologici|Tecnológicos|Technologie|Teknolojia|Ya technologie",
    bc_ad: "Publicitaires|Advertising|Publicitarios|Pubblicitari|Publicitários|Werbung|Matangazo|Ya publicité",
    bc_lu: "Luxe|Luxury|Lujo|Lusso|Luxo|Luxus|Anasa|Luxe",
    bc_na: "Naturels|Natural|Naturales|Naturali|Naturais|Natur|Asili|Ya nature",
    bc_ar: "Architecturaux|Architectural|Arquitectónicos|Architettonici|Arquitetônicos|Architektur|Usanifu majengo|Ya architecture",
    sc_circuit: "Circuit électronique|Circuit board|Circuito electrónico|Circuito elettronico|Circuito eletrônico|Platine|Saketi ya elektroniki|Circuit ya électronique",
    sc_datagrid: "Grille de données|Data grid|Cuadrícula de datos|Griglia di dati|Grade de dados|Datenraster|Gridi ya data|Grille ya données",
    sc_skyline: "Gratte-ciel|Skyline|Rascacielos|Grattacieli|Arranha-céus|Skyline|Majengo marefu|Bandako milai",
    sc_facade: "Façade vitrée|Glass facade|Fachada de cristal|Facciata vetrata|Fachada de vidro|Glasfassade|Ukuta wa kioo|Facade ya talatala",
    sc_flow: "Vagues fluides|Flowing waves|Ondas fluidas|Onde fluide|Ondas fluidas|Fließende Wellen|Mawimbi yanayotiririka|Mbonge ya mayi",
    s_bgcats: "Catégories de fonds|Background categories|Categorías de fondos|Categorie di sfondi|Categorias de fundos|Hintergrund-Kategorien|Aina za mandharinyuma|Bitanga ya fond",
    hid_off: "Nettoyer cette liste (admin)|Clean up this list (admin)|Limpiar esta lista (admin)|Pulisci questo elenco (admin)|Limpar esta lista (admin)|Diese Liste aufräumen (Admin)|Safisha orodha hii (msimamizi)|Longola lisiti oyo (admin)",
    hid_on: "Nettoyage activé · toucher pour finir|Cleanup on · tap to finish|Limpieza activa · toca para terminar|Pulizia attiva · tocca per finire|Limpeza ativa · toque para terminar|Aufräumen an · tippen zum Beenden|Usafi umewashwa · gusa kumaliza|Longola ezali · fina mpo na kosila",
    hid_reset: "Tout remettre|Restore all|Restaurar todo|Ripristina tutto|Repor tudo|Alles zurücksetzen|Rudisha vyote|Zongisa nyonso",
    hid_reset_q: "Remettre tous les éléments masqués de cette liste pour tous les utilisateurs ?|Restore every hidden item of this list for all users?|¿Restaurar todos los elementos ocultos de esta lista para todos?|Ripristinare per tutti gli elementi nascosti di questo elenco?|Repor para todos os itens ocultos desta lista?|Alle ausgeblendeten Einträge dieser Liste für alle wieder anzeigen?|Kurudisha vitu vyote vilivyofichwa kwa watumiaji wote?|Zongisa biloko nyonso ebombami na lisiti oyo mpo na bato nyonso?",
    hid_note_tpl: "Mode admin : touche l’œil barré sur un modèle pour le masquer pour tous les utilisateurs. La flèche le remet.|Admin mode: tap the crossed eye on a template to hide it for all users. The arrow brings it back.|Modo admin: toca el ojo tachado en una plantilla para ocultarla a todos. La flecha la restaura.|Modalità admin: tocca l’occhio barrato su un modello per nasconderlo a tutti. La freccia lo ripristina.|Modo admin: toque no olho riscado num modelo para o ocultar a todos. A seta repõe-no.|Admin-Modus: Tippe auf das durchgestrichene Auge, um eine Vorlage für alle auszublenden. Der Pfeil bringt sie zurück.|Hali ya msimamizi: gusa jicho lililokatwa kwenye kiolezo ili kukificha kwa wote. Mshale unakirudisha.|Mode admin : fina liso ekatami na modèle mpo na kobomba yango mpo na bato nyonso. Flèche ezongisi yango.",
    hid_note_bg: "Mode admin : touche l’œil barré sur un fond pour le masquer pour tous. La flèche le remet.|Admin mode: tap the crossed eye on a background to hide it for everyone. The arrow brings it back.|Modo admin: toca el ojo tachado en un fondo para ocultarlo a todos. La flecha lo restaura.|Modalità admin: tocca l’occhio barrato su uno sfondo per nasconderlo a tutti. La freccia lo ripristina.|Modo admin: toque no olho riscado num fundo para o ocultar a todos. A seta repõe-no.|Admin-Modus: Tippe auf das durchgestrichene Auge, um einen Hintergrund für alle auszublenden. Der Pfeil bringt ihn zurück.|Hali ya msimamizi: gusa jicho lililokatwa kwenye mandharinyuma ili kuificha kwa wote. Mshale unairudisha.|Mode admin : fina liso ekatami na fond mpo na kobomba yango mpo na bato nyonso. Flèche ezongisi yango.",
    hid_note_font: "Mode admin : touche l’œil barré sur une police pour la masquer pour tous. La flèche la remet.|Admin mode: tap the crossed eye on a font to hide it for everyone. The arrow brings it back.|Modo admin: toca el ojo tachado en una fuente para ocultarla a todos. La flecha la restaura.|Modalità admin: tocca l’occhio barrato su un font per nasconderlo a tutti. La freccia lo ripristina.|Modo admin: toque no olho riscado numa fonte para a ocultar a todos. A seta repõe-a.|Admin-Modus: Tippe auf das durchgestrichene Auge, um eine Schrift für alle auszublenden. Der Pfeil bringt sie zurück.|Hali ya msimamizi: gusa jicho lililokatwa kwenye fonti ili kuificha kwa wote. Mshale unairudisha.|Mode admin : fina liso ekatami na police mpo na kobomba yango mpo na bato nyonso. Flèche ezongisi yango.",
    hid_cnt: "{0} masqué(s) en tout.|{0} hidden in total.|{0} oculto(s) en total.|{0} nascosti in tutto.|{0} oculto(s) no total.|Insgesamt {0} ausgeblendet.|{0} vimefichwa kwa jumla.|{0} ebombami nyonso.",
    hid_hide: "Masquer pour tous|Hide for everyone|Ocultar para todos|Nascondi a tutti|Ocultar para todos|Für alle ausblenden|Ficha kwa wote|Bomba mpo na bato nyonso",
    hid_back: "Remettre|Restore|Restaurar|Ripristina|Repor|Wiederherstellen|Rudisha|Zongisa",
    hid_done: "Masqué pour tous les utilisateurs.|Hidden for all users.|Oculto para todos los usuarios.|Nascosto a tutti gli utenti.|Oculto para todos os utilizadores.|Für alle Nutzer ausgeblendet.|Kimefichwa kwa watumiaji wote.|Ebombami mpo na bato nyonso.",
    hid_undone: "Remis en place pour tous.|Restored for everyone.|Restaurado para todos.|Ripristinato per tutti.|Reposto para todos.|Für alle wiederhergestellt.|Kimerudishwa kwa wote.|Ezongisami mpo na bato nyonso.",
    bg_cnt: "{0} fonds|{0} backgrounds|{0} fondos|{0} sfondi|{0} fundos|{0} Hintergründe|Mandharinyuma {0}|Fond {0}",
    s_custom_bg: "Personnaliser le fond|Customize the background|Personalizar el fondo|Personalizza lo sfondo|Personalizar o fundo|Hintergrund anpassen|Badilisha mandharinyuma|Bongola fond",
    bg_ph_note: "Les photos ne sont pas fournies par l’application : importez la vôtre ou cherchez une photo libre de droits ci-dessous. Les fonds ci-dessus sont des ambiances dessinées par l’application.|Photos are not bundled with the app: import your own or search a free photo below. The backgrounds above are moods drawn by the app.|Las fotos no vienen con la aplicación: importa la tuya o busca una foto libre abajo. Los fondos de arriba son ambientes dibujados por la aplicación.|Le foto non sono incluse nell’app: importa la tua o cerca una foto libera qui sotto. Gli sfondi sopra sono atmosfere disegnate dall’app.|As fotos não vêm com o aplicativo: importe a sua ou procure uma foto livre abaixo. Os fundos acima são ambientes desenhados pelo aplicativo.|Fotos sind nicht in der App enthalten: Importiere dein eigenes oder suche unten ein freies Foto. Die Hintergründe oben sind von der App gezeichnete Stimmungen.|Picha hazijumuishwi kwenye programu: leta yako au tafuta picha huru hapa chini. Mandharinyuma ya juu ni mandhari zilizochorwa na programu.|Bafoto ezali na application te: kotisa ya yo to luka foto ya ofele awa na nse. Bafond ya likolo ezali bilili ya application.",
    pt_apply: "Envoyez votre candidature|Send your application|Envía tu candidatura|Invia la tua candidatura|Envie sua candidatura|Senden Sie Ihre Bewerbung|Tuma ombi lako|Tinda candidature na yo",
    pt_ask: "Posez-moi vos questions|Ask me anything|Hazme tus preguntas|Fammi le tue domande|Faça suas perguntas|Stellen Sie mir Fragen|Niulize maswali yako|Senga mituna na yo",
    pt_back: "Rentrée scolaire|Back to school|Vuelta al cole|Ritorno a scuola|Volta às aulas|Schulanfang|Kufungua shule|Kozonga na kelasi",
    pt_baths: "2 salles de bain|2 bathrooms|2 baños|2 bagni|2 banheiros|2 Badezimmer|Bafu 2|Bandako 2 ya kosukola",
    pt_beds: "3 chambres|3 bedrooms|3 habitaciones|3 camere|3 quartos|3 Schlafzimmer|Vyumba 3 vya kulala|Bashambre 3",
    pt_best: "Le meilleur choix|The best choice|La mejor opción|La scelta migliore|A melhor escolha|Die beste Wahl|Chaguo bora|Eloko ya malamu koleka",
    pt_care: "Soins et beauté|Care and beauty|Cuidado y belleza|Cura e bellezza|Cuidado e beleza|Pflege und Schönheit|Huduma na urembo|Bokengi mpe kitoko",
    pt_cert: "Certificat inclus|Certificate included|Certificado incluido|Certificato incluso|Certificado incluso|Zertifikat inklusive|Cheti kimejumuishwa|Certificat ezali",
    pt_coll: "Nouvelle collection|New collection|Nueva colección|Nuova collezione|Nova coleção|Neue Kollektion|Mkusanyiko mpya|Collection ya sika",
    pt_deliv: "Livraison à domicile|Home delivery|Entrega a domicilio|Consegna a domicilio|Entrega em domicílio|Lieferung nach Hause|Uwasilishaji nyumbani|Kopesa na ndako",
    pt_dl: "Téléchargez maintenant|Download now|Descarga ahora|Scarica ora|Baixe agora|Jetzt herunterladen|Pakua sasa|Zwa yango sikoyo",
    pt_edu1: "Enseignants qualifiés|Qualified teachers|Profesores cualificados|Insegnanti qualificati|Professores qualificados|Qualifizierte Lehrer|Walimu wenye sifa|Bateyi ya mayele",
    pt_edu2: "Encadrement personnalisé|Personalized support|Acompañamiento personalizado|Supporto personalizzato|Acompanhamento personalizado|Persönliche Betreuung|Usimamizi binafsi|Bokokisi ya moko na moko",
    pt_edu3: "Inscriptions ouvertes|Enrollment open|Inscripciones abiertas|Iscrizioni aperte|Inscrições abertas|Anmeldung offen|Usajili umefunguliwa|Bokomisi nkombo efungwami",
    pt_exclu: "Offre exclusive|Exclusive offer|Oferta exclusiva|Offerta esclusiva|Oferta exclusiva|Exklusives Angebot|Ofa ya kipekee|Offre exclusive",
    pt_fest: "Festival|Festival|Festival|Festival|Festival|Festival|Tamasha|Festival",
    pt_flash: "Vente flash|Flash sale|Venta flash|Vendita lampo|Venda relâmpago|Blitzverkauf|Mauzo ya haraka|Vente flash",
    pt_free: "Entrée libre|Free entry|Entrada libre|Ingresso libero|Entrada livre|Freier Eintritt|Kuingia bure|Kokota ofele",
    pt_grow: "Boostez votre visibilité|Boost your visibility|Impulsa tu visibilidad|Aumenta la tua visibilità|Aumente sua visibilidade|Steigern Sie Ihre Sichtbarkeit|Ongeza mwonekano wako|Bakisa bomonisi na yo",
    pt_ic_ads: "Publicités|Ads|Anuncios|Annunci|Anúncios|Werbung|Matangazo|Publicité",
    pt_ic_cert: "Certificat|Certificate|Certificado|Certificato|Certificado|Zertifikat|Cheti|Certificat",
    pt_ic_content: "Contenus|Content|Contenidos|Contenuti|Conteúdos|Inhalte|Maudhui|Contenu",
    pt_ic_play: "Jouer|Play|Jugar|Giocare|Brincar|Spielen|Kucheza|Kosakana",
    pt_ic_quiz: "Exercices|Exercises|Ejercicios|Esercizi|Exercícios|Übungen|Mazoezi|Mimeseno",
    pt_ic_read: "Lire|Read|Leer|Leggere|Ler|Lesen|Kusoma|Kotanga",
    pt_ic_res: "Résultats|Results|Resultados|Risultati|Resultados|Ergebnisse|Matokeo|Mbuma",
    pt_ic_video: "Vidéos|Videos|Vídeos|Video|Vídeos|Videos|Video|Bavidéo",
    pt_ic_write: "Écrire|Write|Escribir|Scrivere|Escrever|Schreiben|Kuandika|Kokoma",
    pt_job1: "Poste à temps plein|Full-time position|Puesto a tiempo completo|Posizione a tempo pieno|Vaga em tempo integral|Vollzeitstelle|Nafasi ya muda wote|Mosala ya mokolo mobimba",
    pt_job2: "Expérience souhaitée|Experience preferred|Se valora experiencia|Esperienza gradita|Experiência desejada|Erfahrung erwünscht|Uzoefu unapendelewa|Expérience esengeli",
    pt_job3: "Début immédiat|Immediate start|Incorporación inmediata|Inizio immediato|Início imediato|Sofortiger Beginn|Kuanza mara moja|Kobanda mbala moko",
    pt_kids: "Apprendre en s’amusant|Learning is fun|Aprender jugando|Imparare giocando|Aprender brincando|Spielend lernen|Kujifunza kwa kucheza|Koyekola na kosakana",
    pt_menu_day: "Menu du jour|Menu of the day|Menú del día|Menu del giorno|Menu do dia|Tagesmenü|Menyu ya leo|Menu ya lelo",
    pt_mk1: "Plus de clients|More customers|Más clientes|Più clienti|Mais clientes|Mehr Kunden|Wateja zaidi|Bakiliya mingi",
    pt_mk2: "Plus de visibilité|More visibility|Más visibilidad|Più visibilità|Mais visibilidade|Mehr Sichtbarkeit|Mwonekano zaidi|Bomonisi mingi",
    pt_mk3: "Plus de ventes|More sales|Más ventas|Più vendite|Mais vendas|Mehr Verkäufe|Mauzo zaidi|Bivandi mingi",
    pt_mod1: "Introduction et bases|Introduction and basics|Introducción y bases|Introduzione e basi|Introdução e bases|Einführung und Grundlagen|Utangulizi na misingi|Ebandeli mpe misolo ya liboso",
    pt_mod2: "Exercices pratiques|Practical exercises|Ejercicios prácticos|Esercizi pratici|Exercícios práticos|Praktische Übungen|Mazoezi ya vitendo|Mimeseno ya misala",
    pt_mod3: "Projet final|Final project|Proyecto final|Progetto finale|Projeto final|Abschlussprojekt|Mradi wa mwisho|Projet ya suka",
    pt_newapp: "Nouvelle application|New app|Nueva aplicación|Nuova app|Novo aplicativo|Neue App|Programu mpya|Application ya sika",
    pt_no: "Non|No|No|No|Não|Nein|Hapana|Te",
    pt_yes: "Oui|Yes|Sí|Sì|Sim|Ja|Ndiyo|Iyo",
    pt_notice_h: "Avis important|Important notice|Aviso importante|Avviso importante|Aviso importante|Wichtige Mitteilung|Tangazo muhimu|Litangi ya ntina",
    pt_notice_t: "Écrivez ici le message à communiquer à vos clients ou à votre équipe.|Write here the message for your customers or your team.|Escribe aquí el mensaje para tus clientes o tu equipo.|Scrivi qui il messaggio per i tuoi clienti o il tuo team.|Escreva aqui a mensagem para seus clientes ou sua equipe.|Schreiben Sie hier die Nachricht für Ihre Kunden oder Ihr Team.|Andika hapa ujumbe kwa wateja wako au timu yako.|Koma awa nsango mpo na bakiliya na yo to equipe na yo.",
    pt_online: "Cours en ligne|Online course|Curso en línea|Corso online|Curso online|Online-Kurs|Kozi mtandaoni|Cours na internet",
    pt_park: "Parking sécurisé|Secure parking|Parking seguro|Parcheggio sicuro|Estacionamento seguro|Sicherer Parkplatz|Maegesho salama|Parking ya libateli",
    pt_party: "Grande soirée|Big party|Gran fiesta|Grande festa|Grande festa|Große Party|Sherehe kubwa|Fête monene",
    pt_poll: "Votre avis compte|Your opinion matters|Tu opinión cuenta|La tua opinione conta|Sua opinião conta|Ihre Meinung zählt|Maoni yako ni muhimu|Likanisi na yo ezali na motuya",
    pt_report: "Rapport annuel|Annual report|Informe anual|Rapporto annuale|Relatório anual|Jahresbericht|Ripoti ya mwaka|Rapport ya mbula",
    pt_rsvp: "Confirmez votre présence|Please confirm your attendance|Confirma tu asistencia|Conferma la tua presenza|Confirme sua presença|Bitte um Zusage|Thibitisha kuhudhuria|Tinda ete okoya",
    pt_sale_h: "À vendre|For sale|En venta|In vendita|À venda|Zu verkaufen|Inauzwa|Ekotisama",
    pt_social: "Gérez vos réseaux|Manage your social media|Gestiona tus redes|Gestisci i tuoi social|Gerencie suas redes|Verwalten Sie Ihre Netzwerke|Simamia mitandao yako|Kokamba bamarézo na yo",
    pt_soldes: "Soldes|Sale|Rebajas|Saldi|Liquidação|Ausverkauf|Punguzo|Soldes",
    pt_speakers: "Nos intervenants|Our speakers|Nuestros ponentes|I nostri relatori|Nossos palestrantes|Unsere Referenten|Wazungumzaji wetu|Bayebisi ya biso",
    pt_summit: "Sommet|Summit|Cumbre|Vertice|Cúpula|Gipfel|Mkutano mkuu|Sommet",
    pt_svc_a: "Conseil|Consulting|Asesoría|Consulenza|Consultoria|Beratung|Ushauri|Toli",
    pt_svc_b: "Réalisation|Delivery|Realización|Realizzazione|Realização|Umsetzung|Utekelezaji|Kosala",
    pt_svc_c: "Suivi|Follow-up|Seguimiento|Monitoraggio|Acompanhamento|Betreuung|Ufuatiliaji|Bokengi",
    pt_svc_d: "Support|Support|Soporte|Supporto|Suporte|Support|Msaada|Lisungi",
    pt_tip: "Astuce du jour|Tip of the day|Consejo del día|Consiglio del giorno|Dica do dia|Tipp des Tages|Ushauri wa leo|Toli ya lelo",
    pt_today: "Aujourd’hui seulement|Today only|Solo hoy|Solo oggi|Só hoje|Nur heute|Leo tu|Lelo kaka",
    pt_today_dish: "Plat du jour|Dish of the day|Plato del día|Piatto del giorno|Prato do dia|Tagesgericht|Chakula cha leo|Bilei ya lelo",
    pt_up: "Jusqu’à|Up to|Hasta|Fino a|Até|Bis zu|Hadi|Tii na",
    pt_welcome: "Bienvenue|Welcome|Bienvenido|Benvenuto|Bem-vindo|Willkommen|Karibu|Boyei malamu",
    pt_years: "ans|years|años|anni|anos|Jahre|miaka|bambula",
    tp_pub_bold: "Pub explosive|Bold ad|Anuncio impactante|Annuncio d’impatto|Anúncio impactante|Starke Werbung|Tangazo kali|Pub makasi",
    tp_pub_split: "Pub photo et bandeau|Photo and banner ad|Anuncio foto y banda|Annuncio foto e fascia|Anúncio foto e faixa|Foto-Banner-Werbung|Tangazo la picha|Pub na foto",
    tp_prod_hero: "Produit vedette|Hero product|Producto estrella|Prodotto in evidenza|Produto destaque|Starprodukt|Bidhaa kuu|Produit ya liboso",
    tp_prod_dark: "Produit élégant sombre|Dark elegant product|Producto elegante oscuro|Prodotto elegante scuro|Produto elegante escuro|Dunkles Premiumprodukt|Bidhaa ya kifahari|Produit ya kitoko na molili",
    tp_corp_report: "Rapport d’entreprise|Company report|Informe de empresa|Rapporto aziendale|Relatório da empresa|Unternehmensbericht|Ripoti ya kampuni|Rapport ya société",
    tp_corp_welcome: "Bienvenue entreprise|Company welcome|Bienvenida de empresa|Benvenuto aziendale|Boas-vindas da empresa|Firmenwillkommen|Karibu kampuni|Boyei malamu ya société",
    tp_tech_cyber: "Cyber et informatique|Cyber and IT|Ciber e informática|Cyber e informatica|Ciber e informática|Cyber und IT|Mtandao na TEHAMA|Cyber mpe informatique",
    tp_tech_app: "Lancement d’application|App launch|Lanzamiento de app|Lancio app|Lançamento de app|App-Start|Uzinduzi wa programu|Kobandisa application",
    tp_evt_party: "Soirée spéciale|Party night|Noche de fiesta|Serata speciale|Noite de festa|Partynacht|Usiku wa sherehe|Butu ya fête",
    tp_evt_fest: "Festival coloré|Colorful festival|Festival colorido|Festival colorato|Festival colorido|Buntes Festival|Tamasha la rangi|Festival ya langi",
    tp_conf_summit: "Sommet et intervenants|Summit and speakers|Cumbre y ponentes|Vertice e relatori|Cúpula e palestrantes|Gipfel und Referenten|Mkutano na wazungumzaji|Sommet na bayebisi",
    tp_conf_talk: "Conférence vedette|Featured talk|Conferencia destacada|Conferenza in evidenza|Palestra em destaque|Hauptvortrag|Mhadhara mkuu|Conférence ya liboso",
    tp_form_course: "Formation et certificat|Course and certificate|Formación y certificado|Formazione e certificato|Formação e certificado|Kurs und Zertifikat|Mafunzo na cheti|Formation na certificat",
    tp_form_online: "Cours en ligne|Online course|Curso en línea|Corso online|Curso online|Online-Kurs|Kozi mtandaoni|Cours na internet",
    tp_edu_back: "Rentrée des classes|Back to school|Vuelta a clases|Rientro a scuola|Volta às aulas|Schulbeginn|Kufungua shule|Kozonga na kelasi",
    tp_edu_kids: "École des enfants|Kids school|Escuela infantil|Scuola per bambini|Escola infantil|Kinderschule|Shule ya watoto|Kelasi ya bana",
    tp_resto_menu2: "Menu élégant|Elegant menu|Menú elegante|Menu elegante|Menu elegante|Elegantes Menü|Menyu ya kifahari|Menu ya kitoko",
    tp_resto_promo: "Plat du jour|Dish of the day|Plato del día|Piatto del giorno|Prato do dia|Tagesgericht|Chakula cha leo|Bilei ya lelo",
    tp_mode_collection: "Collection mode|Fashion collection|Colección de moda|Collezione moda|Coleção de moda|Modekollektion|Mkusanyiko wa mitindo|Collection ya mode",
    tp_mode_beauty: "Soins et beauté|Care and beauty|Cuidado y belleza|Cura e bellezza|Cuidado e beleza|Pflege und Schönheit|Huduma na urembo|Bokengi mpe kitoko",
    tp_immo_sale: "Maison à vendre|House for sale|Casa en venta|Casa in vendita|Casa à venda|Haus zu verkaufen|Nyumba inauzwa|Ndako ekotisama",
    tp_immo_rent: "Location immobilière|Property rental|Alquiler de inmueble|Affitto immobile|Aluguel de imóvel|Immobilienvermietung|Nyumba ya kupangisha|Ndako ya kofutela",
    tp_mkt_growth: "Croissance digitale|Digital growth|Crecimiento digital|Crescita digitale|Crescimento digital|Digitales Wachstum|Ukuaji wa kidijitali|Bokoli ya digital",
    tp_mkt_social: "Réseaux sociaux pro|Pro social media|Redes sociales pro|Social media pro|Redes sociais pro|Social Media Pro|Mitandao ya kitaalamu|Marézo ya professionnel",
    tp_soc_tip: "Astuce du jour|Tip of the day|Consejo del día|Consiglio del giorno|Dica do dia|Tipp des Tages|Ushauri wa leo|Toli ya lelo",
    tp_soc_ask: "Questions-réponses|Q and A|Preguntas y respuestas|Domande e risposte|Perguntas e respostas|Fragen und Antworten|Maswali na majibu|Mituna na eyano",
    tp_bday_gold: "Anniversaire doré|Golden birthday|Cumpleaños dorado|Compleanno dorato|Aniversário dourado|Goldener Geburtstag|Siku ya kuzaliwa ya dhahabu|Mbotama ya wolo",
    tp_bday_kids: "Anniversaire enfant|Kids birthday|Cumpleaños infantil|Compleanno bambini|Aniversário infantil|Kindergeburtstag|Siku ya kuzaliwa ya mtoto|Mbotama ya mwana",
    tp_inv_elegant: "Invitation élégante|Elegant invitation|Invitación elegante|Invito elegante|Convite elegante|Elegante Einladung|Mwaliko wa kifahari|Libyangi ya kitoko",
    tp_inv_party: "Invitation soirée|Party invitation|Invitación de fiesta|Invito alla festa|Convite de festa|Partyeinladung|Mwaliko wa sherehe|Libyangi ya fête",
    tp_ann_notice: "Avis officiel|Official notice|Aviso oficial|Avviso ufficiale|Aviso oficial|Offizielle Mitteilung|Tangazo rasmi|Litangi ya officiel",
    tp_ann_hiring: "Offre d’emploi|Job offer|Oferta de empleo|Offerta di lavoro|Oferta de emprego|Stellenangebot|Nafasi ya kazi|Offre ya mosala",
    tp_promo_flash: "Vente flash|Flash sale|Venta flash|Vendita lampo|Venda relâmpago|Blitzverkauf|Mauzo ya haraka|Vente flash",
    tp_promo_week: "Soldes de la semaine|Weekly sale|Rebajas de la semana|Saldi della settimana|Liquidação da semana|Wochenangebot|Punguzo la wiki|Soldes ya poso",
    tp_serv_list: "Liste de services|Service list|Lista de servicios|Elenco servizi|Lista de serviços|Leistungsliste|Orodha ya huduma|Lisiti ya mosala",
    tp_serv_pro: "Services en 4 blocs|Services in 4 tiles|Servicios en 4 bloques|Servizi in 4 blocchi|Serviços em 4 blocos|Leistungen in 4 Kacheln|Huduma 4|Misala na bloc 4",
    tpc_pub: "Publicité commerciale|Commercial advertising|Publicidad comercial|Pubblicità commerciale|Publicidade comercial|Gewerbliche Werbung|Matangazo ya biashara|Publicité ya commerce",
    tpc_prod: "Promotion de produits|Product promotion|Promoción de productos|Promozione prodotti|Promoção de produtos|Produktwerbung|Kutangaza bidhaa|Promotion ya produits",
    tpc_corp: "Communication d’entreprise|Corporate communication|Comunicación corporativa|Comunicazione aziendale|Comunicação corporativa|Unternehmenskommunikation|Mawasiliano ya kampuni|Communication ya société",
    tpc_tech: "Technologie et informatique|Technology and IT|Tecnología e informática|Tecnologia e informatica|Tecnologia e informática|Technologie und IT|Teknolojia na TEHAMA|Technologie mpe informatique",
    tpc_conf: "Conférences|Conferences|Conferencias|Conferenze|Conferências|Konferenzen|Makongamano|Conférences",
    tpc_form: "Formations|Training|Formación|Formazione|Formação|Schulungen|Mafunzo|Formations",
    tpc_resto: "Restaurants|Restaurants|Restaurantes|Ristoranti|Restaurantes|Restaurants|Migahawa|Restaurants",
    tpc_mode: "Mode et beauté|Fashion and beauty|Moda y belleza|Moda e bellezza|Moda e beleza|Mode und Schönheit|Mitindo na urembo|Mode mpe kitoko",
    tpc_immo: "Immobilier|Real estate|Inmobiliaria|Immobiliare|Imobiliário|Immobilien|Mali isiyohamishika|Immobilier",
    tpc_mkt: "Marketing digital|Digital marketing|Marketing digital|Marketing digitale|Marketing digital|Digitales Marketing|Masoko ya kidijitali|Marketing digital",
    tpc_bday: "Anniversaires|Birthdays|Cumpleaños|Compleanni|Aniversários|Geburtstage|Siku za kuzaliwa|Mbotama",
    tpc_invite: "Invitations|Invitations|Invitaciones|Inviti|Convites|Einladungen|Mialiko|Mayangi",
    tpc_ann: "Annonces professionnelles|Business announcements|Anuncios profesionales|Annunci professionali|Anúncios profissionais|Geschäftliche Anzeigen|Matangazo ya kitaalamu|Bitangi ya professionnel",
    tpc_promo: "Promotions et soldes|Promotions and sales|Promociones y rebajas|Promozioni e saldi|Promoções e liquidações|Aktionen und Ausverkauf|Ofa na punguzo|Promotions na soldes",
    tpc_serv: "Présentation de services|Service presentation|Presentación de servicios|Presentazione servizi|Apresentação de serviços|Leistungsübersicht|Uwasilishaji wa huduma|Komonisa misala",
    s_boxal: "Aligner dans la boîte (largeur fixe)|Align inside the box (fixed width)|Alinear dentro de la caja (ancho fijo)|Allinea nel riquadro (larghezza fissa)|Alinhar dentro da caixa (largura fixa)|Im Feld ausrichten (feste Breite)|Panga ndani ya kisanduku (upana usiobadilika)|Kobongisa na kati ya sanduku (bonene ya kotelema)",
    s_tplcats: "Catégories de modèles|Template categories|Categorías de plantillas|Categorie di modelli|Categorias de modelos|Vorlagenkategorien|Makundi ya violezo|Bituluku ya bamodèle",
    tp_premium: "Premium|Premium|Premium|Premium|Premium|Premium|Premium|Premium",
    tp_owned: "Débloqué|Unlocked|Desbloqueada|Sbloccato|Desbloqueado|Freigeschaltet|Imefunguliwa|Efungwami",
    tp_unlock_t: "Modèle premium|Premium template|Plantilla premium|Modello premium|Modelo premium|Premium-Vorlage|Kiolezo cha premium|Modèle ya premium",
    tp_unlock_btn: "Débloquer pour {n}|Unlock for {n}|Desbloquear por {n}|Sblocca per {n}|Desbloquear por {n}|Für {n} freischalten|Fungua kwa {n}|Fungola na {n}",
    tp_unlock_hint: "Paiement unique avec ton portefeuille. Une fois débloqué, tu peux l’ouvrir et le modifier quand tu veux.|One-time payment from your wallet. Once unlocked, you can open and edit it any time.|Pago único con tu monedero. Una vez desbloqueada, puedes abrirla y editarla cuando quieras.|Pagamento unico dal tuo portafoglio. Una volta sbloccato, puoi aprirlo e modificarlo quando vuoi.|Pagamento único com a sua carteira. Depois de desbloqueado, pode abri-lo e editá-lo quando quiser.|Einmalzahlung aus deinem Wallet. Einmal freigeschaltet, kannst du sie jederzeit öffnen und bearbeiten.|Malipo ya mara moja kutoka kwenye pochi yako. Ukishafungua, unaweza kukifungua na kukihariri wakati wowote.|Kofuta mbala moko na portefeuille na yo. Soki efungwami, okoki kofungola mpe kobongisa yango ntango nyonso.",
    tp_cancel: "Annuler|Cancel|Cancelar|Annulla|Cancelar|Abbrechen|Ghairi|Kozika",
    tp_buying: "Déblocage en cours…|Unlocking…|Desbloqueando…|Sblocco in corso…|Desbloqueando…|Wird freigeschaltet…|Inafungua…|Ezali kofungola…",
    tp_unlocked: "Modèle débloqué. Nouveau solde : {n}|Template unlocked. New balance: {n}|Plantilla desbloqueada. Nuevo saldo: {n}|Modello sbloccato. Nuovo saldo: {n}|Modelo desbloqueado. Novo saldo: {n}|Vorlage freigeschaltet. Neuer Kontostand: {n}|Kiolezo kimefunguliwa. Salio jipya: {n}|Modèle efungwami. Solde ya sika: {n}",
    tp_nofunds: "Solde insuffisant. Recharge ton portefeuille pour débloquer ce modèle.|Not enough balance. Top up your wallet to unlock this template.|Saldo insuficiente. Recarga tu monedero para desbloquear esta plantilla.|Saldo insufficiente. Ricarica il portafoglio per sbloccare questo modello.|Saldo insuficiente. Recarregue a sua carteira para desbloquear este modelo.|Guthaben reicht nicht. Lade dein Wallet auf, um diese Vorlage freizuschalten.|Salio halitoshi. Jaza pochi yako ili kufungua kiolezo hiki.|Solde ekoki te. Bakisa mbongo na portefeuille mpo na kofungola modèle oyo.",
    ad_newcat: "Nouvelle catégorie (facultatif)|New category (optional)|Nueva categoría (opcional)|Nuova categoria (facoltativa)|Nova categoria (opcional)|Neue Kategorie (optional)|Kategoria mpya (si lazima)|Etuluku ya sika (soki olingi)",
    ad_newcat_ph: "Ex. : Mariage|E.g. Wedding|Ej.: Boda|Es. Matrimonio|Ex.: Casamento|z. B. Hochzeit|Mf. Harusi|Ndakisa : Libala",
    ad_desc: "Description (facultatif)|Description (optional)|Descripción (opcional)|Descrizione (facoltativa)|Descrição (opcional)|Beschreibung (optional)|Maelezo (si lazima)|Ndimbola (soki olingi)",
    ad_access: "Accès au modèle|Template access|Acceso a la plantilla|Accesso al modello|Acesso ao modelo|Zugang zur Vorlage|Ufikiaji wa kiolezo|Kokota na modèle",
    ad_free: "Gratuit|Free|Gratis|Gratuito|Grátis|Kostenlos|Bure|Ya ofele",
    ad_premium: "Premium (payant)|Premium (paid)|Premium (de pago)|Premium (a pagamento)|Premium (pago)|Premium (kostenpflichtig)|Premium (cha kulipia)|Premium (ya kofutela)",
    ad_price: "Prix du modèle (en dollars)|Template price (in dollars)|Precio de la plantilla (en dólares)|Prezzo del modello (in dollari)|Preço do modelo (em dólares)|Preis der Vorlage (in Dollar)|Bei ya kiolezo (kwa dola)|Ntalo ya modèle (na dolare)",
    ad_price_need: "Indique un prix supérieur à 0 pour un modèle premium.|Enter a price above 0 for a premium template.|Indica un precio superior a 0 para una plantilla premium.|Indica un prezzo superiore a 0 per un modello premium.|Indique um preço acima de 0 para um modelo premium.|Gib für eine Premium-Vorlage einen Preis über 0 an.|Weka bei zaidi ya 0 kwa kiolezo cha premium.|Tia ntalo koleka 0 mpo na modèle ya premium.",
    ad_prev: "Image d’aperçu|Preview image|Imagen de vista previa|Immagine di anteprima|Imagem de pré-visualização|Vorschaubild|Picha ya hakiki|Elilingi ya komona liboso",
    ad_prev_hint: "Facultatif. Sans image, l’aperçu est dessiné automatiquement à partir de ton affiche.|Optional. Without an image, the preview is drawn automatically from your poster.|Opcional. Sin imagen, la vista previa se dibuja automáticamente a partir de tu cartel.|Facoltativa. Senza immagine, l’anteprima viene disegnata automaticamente dal tuo poster.|Opcional. Sem imagem, a pré-visualização é desenhada automaticamente a partir do seu cartaz.|Optional. Ohne Bild wird die Vorschau automatisch aus deinem Plakat erzeugt.|Si lazima. Bila picha, hakiki huchorwa moja kwa moja kutoka bango lako.|Soki olingi. Soki elilingi ezali te, ekosalema yango moko na affiche na yo.",
    ad_prev_pick: "Choisir une image|Choose an image|Elegir una imagen|Scegli un’immagine|Escolher uma imagem|Bild wählen|Chagua picha|Pona elilingi",
    ad_prev_rm: "Retirer l’image|Remove image|Quitar imagen|Rimuovi immagine|Remover imagem|Bild entfernen|Ondoa picha|Longola elilingi",
    ad_meta: "Enregistrer les infos seulement|Save info only|Guardar solo la información|Salva solo le info|Guardar só as informações|Nur Infos speichern|Hifadhi maelezo tu|Kobomba bansango kaka",
    ad_info: "Infos|Info|Info|Info|Info|Infos|Maelezo|Bansango",
    ad_editing_info: "Modification des infos du modèle : le dessin ne change pas.|Editing template info: the design does not change.|Edición de la información de la plantilla: el diseño no cambia.|Modifica delle info del modello: il disegno non cambia.|Edição das informações do modelo: o desenho não muda.|Vorlageninfos bearbeiten: Das Design bleibt unverändert.|Kuhariri maelezo ya kiolezo: muundo haubadiliki.|Kobongisa makambo ya modèle : elilingi ebongwani te.",
    ad_saved_i: "Infos du modèle enregistrées.|Template info saved.|Información de la plantilla guardada.|Info del modello salvate.|Informações do modelo guardadas.|Vorlageninfos gespeichert.|Maelezo ya kiolezo yamehifadhiwa.|Makambo ya modèle ebombami.",
    fm_adposter: "Affiche publicitaire|Advertising poster|Cartel publicitario|Manifesto pubblicitario|Cartaz publicitário|Werbeplakat|Bango la matangazo|Affiche ya publicité",
    tp_ref_agence: "Agence de communication|Communication agency|Agencia de comunicación|Agenzia di comunicazione|Agência de comunicação|Kommunikationsagentur|Wakala wa mawasiliano|Agence ya communication",
    tp_ref_bday_blue: "Anniversaire sur fond bleu|Birthday on blue|Cumpleaños en azul|Compleanno su blu|Aniversário em azul|Geburtstag in Blau|Kuzaliwa kwa buluu|Mokolo ya kobotama na bleu",
    tp_ref_design_prix: "Cours de design à prix promo|Design course promo price|Curso de diseño en oferta|Corso di design in promo|Curso de design em promoção|Designkurs im Angebot|Kozi ya usanifu kwa bei ya ofa|Kelasi ya design na ntalo moke",
    tp_ref_formation: "Spéciale formation|Special training|Formación especial|Formazione speciale|Formação especial|Spezialausbildung|Mafunzo maalum|Formation ya mikolo",
    tp_ref_concert: "Méga célébration (concert)|Mega celebration (concert)|Mega celebración (concierto)|Mega celebrazione (concerto)|Mega celebração (concerto)|Mega-Feier (Konzert)|Sherehe kubwa (tamasha)|Mégacélébration (concert)",
    tp_ref_bday_ribbons: "Anniversaire rubans colorés|Birthday colourful ribbons|Cumpleaños con cintas|Compleanno con nastri|Aniversário com fitas|Geburtstag mit Bändern|Kuzaliwa na riboni|Mokolo ya kobotama na ba ruban",
    tp_ref_semaine: "Bonne semaine|Have a great week|Buena semana|Buona settimana|Boa semana|Gute Woche|Wiki njema|Poso malamu",
    tp_ref_car: "Services automobiles|Car services|Servicios de automóviles|Servizi auto|Serviços automóveis|Autoservices|Huduma za magari|Misala ya motuka",
    tp_ref_pourquoi: "Pourquoi tu ne l’affiches pas ?|Why don’t you show it?|¿Por qué no la muestras?|Perché non la mostri?|Por que não a mostra?|Warum zeigst du es nicht?|Kwa nini hukionyeshi?|Mpo na nini olakisaka yango te?",
    tp_ref_business: "Visuels pour business|Visuals for business|Visuales para negocios|Visual per il business|Visuais para negócios|Visuals fürs Business|Picha za biashara|Bililingi mpo na business",
    tp_ref_artiste: "Bon retour, artiste|Welcome back, artist|Bienvenido, artista|Bentornato, artista|Bem-vindo de volta, artista|Willkommen zurück, Künstler|Karibu tena, msanii|Boyei malamu, artiste",
    tp_ref_domaine: "Offre domaine 1 an|1-year domain offer|Oferta de dominio 1 año|Offerta dominio 1 anno|Oferta de domínio 1 ano|Domain-Angebot 1 Jahr|Ofa ya kikoa mwaka 1|Offre ya domaine mbula 1",
    tp_ref_celebration: "Spéciale célébration|Special celebration|Celebración especial|Celebrazione speciale|Celebração especial|Besondere Feier|Sherehe maalum|Fête ya mikolo",
    tp_ref_weekend: "C’est le week-end|It’s the weekend|Es fin de semana|È il weekend|É fim de semana|Es ist Wochenende|Ni wikendi|Ezali weekend",
    tp_q_besoin: "Besoin d’un visuel d’identité|Need a brand visual|¿Necesitas un visual de identidad?|Ti serve un visual d’identità?|Precisa de um visual de identidade?|Brauchst du ein Identitäts-Visual?|Unahitaji picha ya utambulisho?|Olingi elilingi ya identité ?",
    tp_q_booster: "Booster vos produits et services|Boost your products and services|Impulsa tus productos y servicios|Potenzia prodotti e servizi|Impulsione produtos e serviços|Bringe Produkte und Services voran|Kuza bidhaa na huduma|Bongisa biloko mpe misala",
    tp_q_qualite: "La qualité dans les visuels|Quality in visuals|La calidad en los visuales|La qualità nei visual|A qualidade nos visuais|Qualität in Visuals|Ubora katika picha|Kalite na bililingi",
    tp_q_lipanda: "Fête de l’indépendance|Independence Day|Día de la Independencia|Festa dell’indipendenza|Dia da Independência|Unabhängigkeitstag|Siku ya Uhuru|Mokolo ya Bonsomi",
    tp_q_caleb: "Anniversaire Plus One Today|Birthday Plus One Today|Cumpleaños Plus One Today|Compleanno Plus One Today|Aniversário Plus One Today|Geburtstag Plus One Today|Kuzaliwa Plus One Today|Mokolo ya kobotama Plus One Today",
    tp_q_lundi: "Bon lundi|Happy Monday|Feliz lunes|Buon lunedì|Boa segunda-feira|Guten Montag|Jumatatu njema|Lundi malamu",
    tp_q_dimanche: "Demain, c’est dimanche|Tomorrow is Sunday|Mañana es domingo|Domani è domenica|Amanhã é domingo|Morgen ist Sonntag|Kesho ni Jumapili|Lobi ezali dimanche",
    tp_q_semaine_j: "Bon début de semaine (services)|Great start to the week (services)|Buen comienzo de semana (servicios)|Buon inizio settimana (servizi)|Bom início de semana (serviços)|Guter Wochenstart (Leistungen)|Mwanzo mwema wa wiki (huduma)|Ebandeli malamu ya poso (misala)",
    tp_q_simplicite: "Citation : la simplicité|Quote: simplicity|Cita: la simplicidad|Citazione: la semplicità|Citação: a simplicidade|Zitat: Einfachheit|Nukuu: urahisi|Maloba : simplicité",
    tp_q_debut: "Bon début de semaine|Great start to the week|Buen comienzo de semana|Buon inizio di settimana|Bom início de semana|Guter Start in die Woche|Mwanzo mwema wa wiki|Ebandeli malamu ya poso",
    tp_q_concevoir: "Concevoir, créer, imprimer|Design, create, print|Diseñar, crear, imprimir|Progettare, creare, stampare|Conceber, criar, imprimir|Entwerfen, erstellen, drucken|Buni, tengeneza, chapisha|Concevoir, créer, imprimer",
    tp_q_onedaygo: "Événement : One Day to Go|Event: One Day to Go|Evento: One Day to Go|Evento: One Day to Go|Evento: One Day to Go|Event: One Day to Go|Tukio: One Day to Go|Likambo : One Day to Go",
    tp_q_formation_ia: "Formation IA / Hackathon|AI training / Hackathon|Formación IA / Hackathon|Formazione IA / Hackathon|Formação IA / Hackathon|KI-Schulung / Hackathon|Mafunzo ya AI / Hackathon|Formation ya IA / Hackathon",
    tp_q_lunettes: "Événement : ministère (portrait)|Event: ministry (portrait)|Evento: ministerio (retrato)|Evento: ministero (ritratto)|Evento: ministério (retrato)|Event: Dienst (Porträt)|Tukio: huduma (picha)|Likambo : mosala (elilingi)",
    tp_q_bday_rubans: "Anniversaire rubans|Birthday ribbons|Cumpleaños con cintas|Compleanno con nastri|Aniversário com fitas|Geburtstag mit Bändern|Kuzaliwa na riboni|Mokolo ya kobotama na ba ruban",
    tp_q_bday_bleu: "Anniversaire bleu|Birthday blue|Cumpleaños azul|Compleanno blu|Aniversário azul|Geburtstag blau|Kuzaliwa buluu|Mokolo ya kobotama bleu",
    tp_q_bday_or: "Anniversaire doré|Birthday gold|Cumpleaños dorado|Compleanno oro|Aniversário dourado|Geburtstag golden|Kuzaliwa dhahabu|Mokolo ya kobotama wolo",
    tp_q_bday_rouge: "Anniversaire rouge|Birthday red|Cumpleaños rojo|Compleanno rosso|Aniversário vermelho|Geburtstag rot|Kuzaliwa nyekundu|Mokolo ya kobotama motane",
    tp_q_bday_violet: "Anniversaire violet|Birthday purple|Cumpleaños morado|Compleanno viola|Aniversário roxo|Geburtstag lila|Kuzaliwa zambarau|Mokolo ya kobotama violet",
    tp_q_bday_fenetre: "Anniversaire fenêtre|Birthday window|Cumpleaños ventana|Compleanno finestra|Aniversário janela|Geburtstag Fenster|Kuzaliwa dirisha|Mokolo ya kobotama fenêtre",
    s_sty: "Étirement vertical|Vertical stretch|Estiramiento vertical|Allungamento verticale|Alongamento vertical|Vertikale Streckung|Kunyoosha wima|Kolona na likolo"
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
    _t: { snapOf: snapOf, fromSnap: fromSnap, pagesClean: pagesClean, pageObj: pageObj, zipStore: zipStore, pdfFromJpegs: pdfFromJpegs, crc32: crc32, DICT: DICT, MISSING: MISSING, LANGS: LANGS, FONTS: FONTS, PRESETS: PRESETS, FORMATS: FORMATS, TPLS: TPLS, PATS: PATS, TEXS: TEXS, FXS: FXS, DECS: DECS, drawBg: drawBg, drawText: drawText, newText: newText, newShape: newShape, newIcon: newIcon, newImg: newImg, newDraw: newDraw, drawEl: drawEl, drawScene: drawScene, ICON_LIB: ICON_LIB, ICON_GROUPS: ICON_GROUPS, SHAPE_KINDS: SHAPE_KINDS, IMG_PRESETS: IMG_PRESETS, MASK_KINDS: MASK_KINDS, applyAdjust: applyAdjust, bgClean: bgClean, TPL_META: TPL_META, TPL_CATS: TPL_CATS, SCENES: SCENES, PALS: PALS, BGLIB: BGLIB, BGCATS: BGCATS, buildTpl: buildTpl, FM: FM, NT: NT, TT: TT, TT_IDS: TT_IDS, buildTitle: buildTitle, loadFonts: loadFonts, PRESET_N: PRESETS.length, tr: tr, setLang: function (l) { ctx.lang = l; }, setEdit: function (v) { EDIT = v; } }
  };
  root.CNDesign = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
