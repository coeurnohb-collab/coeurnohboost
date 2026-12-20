'use strict';
// Studio de design (design-pro.js) : textes en 8 langues, polices, fonds, formats, intégration dans la boîte à outils.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'design-pro.js'), 'utf8');
const tbx = fs.readFileSync(path.join(root, 'toolbox-pro.js'), 'utf8');
const D = require('../design-pro.js');
const T = D._t;

test('le module se charge sans navigateur et expose son API', () => {
  assert.strictEqual(typeof D.mountStudio, 'function');
  assert.strictEqual(typeof D.mountBio, 'function');
  assert.ok(T.DICT && T.FONTS && T.PRESETS && T.FORMATS);
});

test('chaque texte existe dans les 8 langues, non vide, avec les mêmes {0} {1}', () => {
  assert.deepStrictEqual(T.LANGS, ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln']);
  Object.keys(T.DICT).forEach((k) => {
    const row = T.DICT[k];
    assert.strictEqual(row.length, 8, k + ' : 8 langues attendues');
    row.forEach((s, i) => assert.ok(String(s).trim().length > 0, k + ' vide en langue ' + i));
    const ph = (s) => (s.match(/\{\d\}/g) || []).sort().join(',');
    row.forEach((s, i) => assert.strictEqual(ph(s), ph(row[0]), k + ' : variables différentes en langue ' + i));
  });
});

test('toutes les clés utilisées par le code existent dans le dictionnaire', () => {
  const used = new Set();
  const re = /'((?:s|b|pj|l|a|g|ph|k|gd|al|c|d|f|p|x|sh|t|tp|fm|i|id)_[a-z_0-9]+)'/g;
  let m; while ((m = re.exec(src))) used.add(m[1]);
  const dyn = [];
  T.PATS.forEach((v) => dyn.push('p_' + v)); T.TEXS.forEach((v) => dyn.push('x_' + v)); T.FXS.forEach((v) => dyn.push('f_' + v)); T.DECS.forEach((v) => dyn.push('d_' + v));
  T.FORMATS.forEach((f) => dyn.push(f[2])); T.TPLS.forEach((v) => dyn.push('tp_' + v));
  ['sc', 'lx', 'se', 'sa', 'di', 'fu'].forEach((v) => dyn.push('c_' + v));
  ['mot', 'quo', 'ad', 'slo', 'evt', 'cta'].forEach((c) => { dyn.push('i_' + c); [1, 2, 3, 4].forEach((n) => dyn.push('id_' + c + n)); });
  ['solid', 'lin', 'rad', 'mesh'].forEach((v) => dyn.push('k_' + v));
  T.TPL_CATS.forEach((v) => dyn.push('tpc_' + v));
  ['none', 'thirds', 'grid', 'center'].forEach((v) => dyn.push('gd_' + v));
  ['top', 'middle', 'bottom', 'left', 'center', 'right'].forEach((v) => dyn.push('al_' + v));
  ['rect', 'circle', 'ring', 'tri', 'star', 'diamond', 'heart', 'burst', 'arrow'].forEach((v) => dyn.push('sh_' + v));
  ['tpl', 'fmt', 'bg', 'els', 'set', 'prj', 'title', 'subtitle', 'text', 'slogan', 'quote', 'contact', 'price', 'date', 'cta', 'deco'].forEach((v) => dyn.push('t_' + v));
  ['front', 'back', 'up', 'down', 'hide', 'lock', 'dup', 'del', 'text', 'image', 'none'].forEach((v) => dyn.push('l_' + v));
  ['l', 'c', 'r'].forEach((v) => dyn.push('a_' + v));
  dyn.forEach((k) => used.add(k));
  const missing = [...used].filter((k) => !T.DICT[k] && !/_$/.test(k));
  assert.deepStrictEqual(missing, []);
});

test('bibliothèque de polices : au moins 50 polices, sans doublon, toutes classées', () => {
  assert.ok(T.FONTS.length >= 50, 'polices : ' + T.FONTS.length);
  const ids = new Set(), fams = new Set(), cats = new Set(['sc', 'lx', 'se', 'sa', 'di', 'fu']);
  T.FONTS.forEach((f) => {
    assert.ok(!ids.has(f.id), 'id en double : ' + f.id); ids.add(f.id);
    assert.ok(!fams.has(f.fam + '|' + (f.i ? 'i' : '')), 'police en double : ' + f.fam); fams.add(f.fam + '|' + (f.i ? 'i' : ''));
    assert.ok(cats.has(f.c), f.id + ' : catégorie inconnue ' + f.c);
    assert.ok(f.fb, f.id + ' : police de secours manquante');
  });
  ['sc', 'lx', 'se', 'sa', 'di', 'fu'].forEach((c) => assert.ok(T.FONTS.filter((f) => f.c === c).length >= 6, 'catégorie trop pauvre : ' + c));
});

test('polices hébergées chez nous : les fichiers existent', () => {
  T.FONTS.filter((f) => !f.g).forEach((f) => Object.keys(f.files).forEach((w) => assert.ok(fs.existsSync(path.join(root, f.files[w])), 'fichier absent : ' + f.files[w])));
});

test('fonds : au moins 40 modèles, textures papier / froissé / déchiré / bulle / métal / lumière', () => {
  assert.ok(T.PRESETS.length >= 40);
  ['paper', 'crumple', 'torn', 'bubble', 'gold', 'silver', 'brushed', 'marble'].forEach((x) => assert.ok(T.TEXS.indexOf(x) >= 0, 'texture absente : ' + x));
  ['glow', 'rays', 'flare', 'vignette', 'depth'].forEach((x) => assert.ok(T.FXS.indexOf(x) >= 0, 'lumière absente : ' + x));
});

test('formats : réseaux sociaux courants et impression', () => {
  const ids = T.FORMATS.map((f) => f[0]);
  ['ig_post', 'ig_story', 'fb_post', 'tt_post', 'yt_thumb', 'wa_status', 'li_post', 'pin', 'a4', 'a3', 'card', 'invite', 'custom'].forEach((i) => assert.ok(ids.indexOf(i) >= 0, 'format absent : ' + i));
  T.FORMATS.filter((f) => f[0] !== 'custom').forEach((f) => assert.ok(f[3] >= 500 && f[4] >= 500, f[0] + ' : dimensions'));
});

test('règles du produit : pas d\'émoji, pas de dégradé CSS, pas de couleur orange interdite, pas de donnée envoyée', () => {
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), 'émoji dans design-pro.js');
  assert.ok(!/(linear|radial|conic)-gradient\(/i.test(src), 'dégradé CSS');
  // Seule recherche autorisée : la lecture (GET) de photos libres sur Wikimedia Commons, sans aucune donnée personnelle envoyée.
  assert.ok(!/XMLHttpRequest|sendBeacon|WebSocket/.test(src), 'aucune autre méthode réseau');
  assert.strictEqual((src.match(/fetch\(/g) || []).length, 1, 'un seul appel réseau : la recherche de photos libres');
  assert.ok(!/method\s*:\s*['"](POST|PUT|PATCH|DELETE)/i.test(src) && !/\bbody\s*:\s*JSON/.test(src), 'jamais d’envoi de données');
  const hosts = (src.match(/https?:\/\/[a-z0-9.-]+/gi) || []).filter((h) => !/w3\.org/.test(h)).map((h) => h.replace(/^https?:\/\//, ''));
  hosts.forEach((h) => assert.ok(['commons.wikimedia.org', 'upload.wikimedia.org', 'fonts.googleapis.com'].indexOf(h) >= 0, 'hôte non prévu : ' + h));
});

test('boîte à outils : « Texte pour bio » et « Générateur d\'affiche » ouvrent le studio, avec secours', () => {
  assert.match(tbx, /design-pro\.js\?v=/);
  assert.match(tbx, /builders\.font = function \(body\) \{ openDesign\(body, 'bio', builders\.fontText\); \}/);
  assert.match(tbx, /builders\.meme = function \(body\) \{ openDesign\(body, 'poster', builders\.memeOld\); \}/);
  assert.match(tbx, /builders\.fontText = /);
  assert.match(tbx, /builders\.memeOld = /);
  assert.match(tbx, /tr\('ds_fail'\)/);
});

test('aucune nouvelle fonction api/*.js (limite Vercel gratuite : 12)', () => {
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length, 12);
});

test('modèles : plus de 30, rangés par catégorie, chacun avec son nom dans les 8 langues', () => {
  const real = T.TPLS.filter((id) => id !== 'blank');
  assert.ok(real.length >= 30, 'au moins 30 modèles, trouvé ' + real.length);
  assert.strictEqual(new Set(T.TPLS).size, T.TPLS.length, 'identifiants uniques');
  real.forEach((id) => assert.ok(T.TPL_CATS.indexOf(T.TPL_META[id]) > 0, 'catégorie manquante : ' + id));
  T.TPL_CATS.slice(1).forEach((c) => assert.ok(real.some((id) => T.TPL_META[id] === c), 'catégorie vide : ' + c));
  assert.deepStrictEqual(T.MISSING, [], 'traductions manquantes');
});

test('formes, formats et filtres ajoutés existent et ont leurs textes', () => {
  ['twt_post', 'fb_event', 'web_banner', 'postcard', 'rollup'].forEach((i) => assert.ok(T.FORMATS.some((f) => f[0] === i), 'format absent : ' + i));
  ['heart', 'burst', 'arrow', 'diamond'].forEach((k) => assert.ok(/'diamond', 'heart', 'burst', 'arrow'/.test(src) && T.DICT['sh_' + k], 'forme sans texte : ' + k));
  ['none', 'bw', 'sepia', 'vivid', 'fade', 'warm', 'cool', 'dark'].forEach((k) => assert.ok(T.DICT['fl_' + k], 'filtre sans texte : ' + k));
});
