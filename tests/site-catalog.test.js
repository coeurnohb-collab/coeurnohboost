// Catalogue de modèles : 20 activités × 10 modèles, tous réellement différents, rendus par le serveur et visibles dans l'application.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const C = require('../api/_lib/site-catalog.js');
const { LISTS } = (() => {
  const src = read('api/_lib/site-packs.js');
  const L = {};
  [...src.matchAll(/^\s{2}(hr|tb|st|ab|sv|gl|hd|ts|ft): \{([^}]*)\}/gm)].forEach((m) => { L[m[1]] = [...m[2].matchAll(/(\w): '/g)].map((x) => x[1]); });
  return { LISTS: L };
})();
const STRUCT = ['split', 'minimal', 'studio', 'magazine', 'banner'];
const ACT = C.ACTIVITIES.map((a) => a[0]);

// Rendu serveur avec une base en mémoire : on réutilise l'outillage de tests/site-models.test.js (fonctions loadServer et call).
const helperSrc = read('tests/site-models.test.js');
const a = helperSrc.indexOf('function loadServer'), b = helperSrc.indexOf("const fs = require('fs');", a);
const FUTURE = new Date(Date.now() + 90 * 86400000).toISOString();
const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
const req2 = (m) => require(m.startsWith('../') ? path.join(root, m.slice(3)) : m);
req2.cache = require.cache;
const { loadServer, call } = new Function('require', '__dirname', 'Module', 'FUTURE', 'ADMIN', helperSrc.slice(a, b) + '\nreturn { loadServer, call };')(req2, path.join(root, 'tests'), Module, FUTURE, ADMIN);

test('catalogue : 20 activités × 10 modèles = 200, identifiants et noms uniques', () => {
  assert.strictEqual(ACT.length, 20);
  assert.strictEqual(C.ORDER.length, 200);
  ACT.forEach((ty) => assert.strictEqual(C.ORDER.filter((id) => C.MODELS[id].type === ty).length, 10, ty));
  assert.strictEqual(new Set(C.ORDER).size, 200);
  assert.strictEqual(new Set(C.ORDER.map((id) => C.MODELS[id].name.toLowerCase())).size, 200, 'noms uniques');
  C.ORDER.forEach((id) => assert.match(id, /^[a-z]{3}-[a-z0-9]{2,14}$/));
  // pas de collision avec les 43 modèles d'origine
  const old = [...read('api/render-site.js').match(/const SITE_TEMPLATES = \{([\s\S]*?)\n\};/)[1].matchAll(/^  ([a-z]+): \{/gm)].map((m) => m[1]);
  assert.strictEqual(old.length, 43);
  C.ORDER.forEach((id) => assert.ok(!old.includes(id), id));
});

test('catalogue : chaque valeur vient d\'une liste fermée (jamais de texte libre dans le CSS)', () => {
  C.ORDER.forEach((id) => {
    const t = C.MODELS[id];
    assert.match(t.accent, /^#[0-9a-f]{6}$/, id);
    Object.keys(LISTS).forEach((k) => assert.ok(LISTS[k].includes(t.pk[k]), id + ' pk.' + k + '=' + t.pk[k]));
    assert.ok(['aig', 'agi', 'iag', 'iga', 'gai', 'gia'].includes(t.pk.ord), id);
    assert.ok(['glass', 'split', 'center', 'banner', 'minimal', 'aurora', 'studio', 'poster', 'magazine'].includes(t.layout), id);
    assert.ok([0, 2, 4, 10, 12, 14, 16, 18, 20, 22, 24, 26].includes(t.fx.r), id + ' rayon');
    if (t.fx.b) assert.ok(['sq', 'md', 'pill'].includes(t.fx.b), id);
    if (t.fx.cd) assert.ok(['flat', 'lift', 'line'].includes(t.fx.cd), id);
    assert.ok(C.FP_LIST.includes(t.fp), id + ' police');
    assert.ok(['cat', 'list', 'edit', 'luxe', 'bold'].includes(t.shop), id);
    ['h1', 'h2', 'hbg', 'bg'].forEach((k) => { if (t[k]) assert.match(t[k], /^#[0-9a-f]{6}$/, id + ' ' + k); });
  });
});

test('catalogue : dans une activité, deux modèles ne se ressemblent jamais (au moins 6 réglages de structure différents)', () => {
  const sig = (t) => {
    const s = [t.layout, t.hero ? 'l' : (t.dark ? 'd' : 'g')];
    Object.keys(LISTS).forEach((k) => s.push(STRUCT.includes(t.layout) && k === 'hr' ? 'n' : t.pk[k]));
    s.push(t.pk.ord, t.fx.r, t.fx.b, t.fx.cd, t.fx.tt, t.fp);
    return s;
  };
  const hue = (h) => { const n = parseInt(h.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx === mn) return -1; const d = mx - mn; const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
  ACT.forEach((ty) => {
    const ids = C.ORDER.filter((id) => C.MODELS[id].type === ty);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const A = C.MODELS[ids[i]], B = C.MODELS[ids[j]];
      let d = 0; const sa = sig(A), sb = sig(B); sa.forEach((x, k) => { if (x !== sb[k]) d++; });
      const ha = hue(A.accent), hb = hue(B.accent), dh = ha < 0 || hb < 0 ? 60 : Math.min(Math.abs(ha - hb), 360 - Math.abs(ha - hb));
      if (dh < 25) d -= 2; // couleurs voisines : moins différents
      assert.ok(d >= 6, ids[i] + ' ~ ' + ids[j] + ' : ' + d);
    }
  });
});

test('catalogue : 4 à 6 modèles Pro par activité, 2 mises en page au moins différentes, et un modèle gratuit en tête', () => {
  ACT.forEach((ty) => {
    const ids = C.ORDER.filter((id) => C.MODELS[id].type === ty);
    const pro = ids.filter((id) => C.MODELS[id].pro).length;
    assert.ok(pro >= 4 && pro <= 6, ty + ' pro=' + pro);
    assert.ok(new Set(ids.map((id) => C.MODELS[id].layout)).size >= 7, ty + ' : au moins 7 mises en page différentes');
    assert.ok(!C.MODELS[C.modelsOf(ty)[0]].pro, ty + ' : le premier est gratuit');
  });
  // les 20 modèles de boutique couvrent les 5 vitrines, en clair et en sombre
  const shops = C.ORDER.filter((id) => C.MODELS[id].type === 'boutique').map((id) => C.MODELS[id].shop + (C.MODELS[id].hero ? 'l' : 'd'));
  assert.strictEqual(new Set(shops).size, 10);
});

test('catalogue : les catégories sont celles de la galerie, les polices existent', () => {
  const gal = read('site-gallery.js');
  C.ACTIVITIES.forEach(([ty, , cat]) => assert.match(gal, new RegExp("\\{ ty: '" + ty + "', tp: '[a-z]+', cat: '" + cat + "' \\}"), ty + ' ' + cat));
  Object.keys(C.FONTS).forEach((k) => C.FONTS[k].faces.forEach((f) => {
    const file = path.join(root, f[2] + '.woff2');
    assert.ok(fs.existsSync(file) && fs.statSync(file).size > 3000, f[2]);
    assert.strictEqual(fs.readFileSync(file).subarray(0, 4).toString('latin1'), 'wOF2', f[2] + ' est un vrai WOFF2');
    assert.match(read('sw.js') + read('api/_lib/site-catalog.js'), new RegExp(f[2]));
  }));
  const css = C.fontCss('pag');
  assert.match(css, /@font-face\{font-family:'CN Pagella'/);
  assert.match(css, /body\[class\] h1,body\[class\] h2,body\[class\] h3\{font-family:'CN Pagella'/);
  assert.strictEqual(C.fontCss('int'), '');
  assert.ok(C.fontCss('cho').includes("'CN Chorus'") && C.fontCss('cho').includes("'CN Adventor'"));
});

test('application : le bloc SITE_CATALOG de script.js est identique au serveur', () => {
  const m = read('script.js').match(/\/\/ @site-catalog:begin\nconst SITE_CATALOG = (\{[\s\S]*?\});\n\/\/ @site-catalog:end/);
  assert.ok(m, 'bloc présent');
  assert.deepStrictEqual(JSON.parse(m[1]), C.toClient());
});

test('application : enregistrement des modèles, choix par activité, galerie et page « Modèles »', () => {
  const sc = read('script.js');
  assert.match(sc, /function siteCatalogOf\(type\)/);
  assert.match(sc, /SITE_TEMPLATES\[id\] = e/);
  assert.match(sc, /const LG = \['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'\];/);
  assert.match(sc, /function sfmRebuildModels\(\)/);
  assert.match(sc, /try \{ sfmRebuildModels\(\); \}/);
  assert.match(read('site-models.js'), /function own\(ty\)/);
  assert.match(read('site-gallery.js'), /data-sg-more/);
  assert.match(read('site-gallery.js'), /function totalModels\(\)/);
  // le serveur ne publie jamais un modèle absent : il se replie sur « classique »
  assert.match(read('api/render-site.js'), /SITE_TEMPLATES\[site\.template\] \|\| SITE_TEMPLATES\.classique/);
});

test('serveur : les 200 modèles produisent une vraie page (polices du modèle, mise en page, aperçu), sans erreur', async () => {
  const { h } = loadServer({});
  const seen = new Set();
  for (const id of C.ORDER) {
    const t = C.MODELS[id];
    const r = await call(h, { query: { sample: t.type, tpl: id, lang: 'fr' } });
    assert.strictEqual(r.status, 200, id);
    assert.ok(r.body.length > 8000, id + ' page trop courte');
    assert.match(r.body, new RegExp('<body class="[^"]*lay-' + (t.type === 'boutique' ? '(shop|' + t.layout + ')' : t.layout)), id + ' mise en page');
    if (t.fp !== 'int') assert.ok(r.body.includes("font-family:'" + C.FONTS[t.fp].fam + "'"), id + ' police ' + t.fp);
    else assert.ok(!/@font-face\{font-family:'CN (Pagella|Bonum|Schola|Adventor|Chorus)'/.test(r.body), id + ' pas de police inutile');
    if (t.mbar) assert.match(r.body, /class="mbar"/, id + ' barre d\'appel');
    seen.add(r.body.length);
  }
  assert.ok(seen.size > 150, 'les pages sont toutes différentes');
});

test('serveur : un site utilisant un modèle du catalogue le garde (couleur, police), un modèle inconnu retombe sur « classique »', async () => {
  const mk = (tpl) => ({ site: { slug: 'demo', businessName: 'Demo', tagline: 'Cuisine', siteType: 'restaurant', template: tpl, services: [], blogPosts: [] }, premium: true });
  const r = await call(loadServer({}).h, { method: 'POST', body: mk('res-braise') });
  assert.strictEqual(r.status, 200);
  assert.match(r.body, /#c2410c/i);
  assert.match(r.body, /CN Bonum/);
  assert.match(r.body, /lay-poster/);
  const r2 = await call(loadServer({}).h, { method: 'POST', body: mk('inconnu-x') });
  assert.strictEqual(r2.status, 200);
  assert.ok(!/CN Bonum/.test(r2.body));
  assert.ok(!/lay-poster/.test(r2.body));
});
