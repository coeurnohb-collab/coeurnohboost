// Modèles de sites : vraies mises en page différentes, galerie branchée, textes cohérents avec la marque blanche.
const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
const FUTURE = new Date(Date.now() + 90 * 86400000).toISOString();

// ---------- serveur de pages avec une base en mémoire (collections, where, add, compteurs) ----------
function loadServer(seed, opts) {
  opts = opts || {};
  const cols = {};
  Object.keys(seed || {}).forEach((n) => { cols[n] = new Map(Object.entries(seed[n])); });
  const col = (n) => cols[n] || (cols[n] = new Map());
  let auto = 0;
  const merge = (cur, v) => { const out = Object.assign({}, cur); Object.keys(v).forEach((k) => { const x = v[k]; out[k] = x && x.__inc ? (Number(out[k]) || 0) + x.__inc : x; }); return out; };
  const snapOf = (n, ids) => { const docs = ids.map((id) => ({ id, exists: true, data: () => col(n).get(id) })); return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) }; };
  const ref = (n, id) => ({ id, get: async () => ({ id, exists: col(n).has(id), data: () => col(n).get(id) }), set: async (v, o) => { col(n).set(id, o && o.merge ? merge(col(n).get(id) || {}, v) : v); }, update: async (v) => { col(n).set(id, merge(col(n).get(id) || {}, v)); }, delete: async () => { col(n).delete(id); } });
  const query = (n, filters, lim) => ({
    where(f, op, v) { return query(n, filters.concat([[f, v]]), lim); }, limit(k) { return query(n, filters, k); }, orderBy() { return query(n, filters, lim); },
    get: async () => { if (opts.fail === n) throw new Error('panne simulée'); const ids = [...col(n).keys()].filter((id) => filters.every(([f, v]) => col(n).get(id)[f] === v)).slice(0, lim || 1e9); return snapOf(n, ids); }
  });
  const db = { collection: (n) => Object.assign(query(n, [], 0), { doc: (id) => ref(n, id == null ? 'auto' + (++auto) : id), add: async (v) => { const id = 'auto' + (++auto); col(n).set(id, v); return { id }; } }), getAll: async (...r) => Promise.all(r.map((x) => x.get())), batch: () => ({ set() {}, update() {}, commit: async () => {} }) };
  const admin = { firestore: Object.assign(() => db, { FieldValue: { increment: (k) => ({ __inc: k }), serverTimestamp: () => 'ts', delete: () => ({ __del: 1 }) } }) };
  const hits = new Map(), pushes = [];
  const origLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') return admin;
    if (request === './_lib/security') return {
      initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller: async () => ({ uid: 'x' }),
      enforceRateLimit: async (o) => { const k = o.scope + ':' + o.id; const n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > o.limit) { const e = new Error('Trop de demandes'); e.status = 429; throw e; } },
      cleanText: (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : ''), getClientIp: (r) => (r && r.ip) || '5.5.5.5'
    };
    if (request === './_lib/push') return { sendPushToUser: async (...a) => { pushes.push(a); } };
    if (opts.without && request === './_lib/' + opts.without) { const e = new Error("Cannot find module '" + request + "'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
    return origLoad.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/](render-site\.js|_lib[\\/][\w.-]+\.js)$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = origLoad;
  return { h, cols, pushes };
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); out.json = x; this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const TEMPLATES = (() => {
  const m = read('api/render-site.js').match(/const SITE_TEMPLATES = \{([\s\S]*?)\n\};/)[1];
  return [...m.matchAll(/^  ([a-z]+): \{[^\n]*?layout: '([a-z]+)'/gm)].map((x) => ({ id: x[1], layout: x[2] }));
})();

async function sample(tpl, type) {
  const { h } = loadServer({});
  const r = await call(h, { query: { sample: type || 'entreprise', tpl } });
  assert.strictEqual(r.status, 200, tpl + ' : page rendue');
  return r.body;
}

test('modèles : 43 modèles, 9 dispositions d’accueil différentes (pas seulement des couleurs)', () => {
  assert.strictEqual(TEMPLATES.length, 43);
  const layouts = new Set(TEMPLATES.map((t) => t.layout));
  ['glass', 'split', 'banner', 'minimal', 'center', 'magazine', 'aurora', 'studio', 'poster'].forEach((l) => assert.ok(layouts.has(l), 'disposition ' + l));
  assert.strictEqual(layouts.size, 9);
  // aucune disposition ne reste « vide » (identique à la classique) sauf la classique elle-même
  const css = read('api/render-site.js');
  assert.ok(!/\n  split: '',/.test(css), 'split a sa propre mise en page');
});

test('modèles : chaque modèle s’affiche (téléphone et ordinateur) avec sa disposition et sans erreur', async () => {
  for (const t of TEMPLATES) {
    const html = await sample(t.id);
    assert.match(html, new RegExp('<body class="[^"]*lay-' + t.layout + '[ "]'), t.id + ' : classe de disposition');
    assert.ok(html.length > 5000, t.id + ' : page complète');
  }
});

test('modèles : les 5 dispositions « photo » composent vraiment le haut de page (photo à côté, dessous, en carte…)', async () => {
  const checks = {
    ardoise: /\.lay-split \.hero\.has-cover\{display:flex;flex-direction:column/,
    corporate: /\.lay-banner \.hero\.has-cover\{display:flex;flex-direction:column/,
    minimal: /\.lay-minimal \.hero\.has-cover\{display:flex;flex-direction:column/,
    studio: /\.lay-studio \.hero\.has-cover \.hero-inner\{margin:-72px/,
    magazine: /\.lay-magazine \.hero\.has-cover\{display:flex;flex-direction:column/
  };
  for (const id of Object.keys(checks)) assert.match(await sample(id), checks[id], id);
  // ordinateur : deux colonnes pour « split » et « banner »
  assert.match(await sample('ardoise'), /\.lay-split \.hero\.has-cover\{display:grid;grid-template-columns/);
  assert.match(await sample('corporate'), /\.lay-banner \.hero\.has-cover\{display:grid;grid-template-columns/);
});

test('modèles : ces dispositions n’héritent plus d’une hauteur « pack » qui casserait la mise en page', async () => {
  // « minimal » et « ocean » ont une variante de hauteur (hr:s / hr:f) : elle est retirée pour les dispositions qui se composent seules
  const min = await sample('minimal');
  assert.ok(!/<body class="[^"]*hr-short/.test(min) && !/<body class="[^"]*hr-full/.test(min));
  const oc = await sample('ocean');
  assert.ok(!/<body class="[^"]*hr-short/.test(oc) && !/<body class="[^"]*hr-full/.test(oc));
  // les autres dispositions gardent leur variante
  assert.match(await sample('chaleureux'), /<body class="[^"]*hr-card/);
});

test('modèles : texte sombre sur panneau clair pour les modèles clairs avec photo, texte clair pour les sombres', async () => {
  const light = await sample('violet');
  assert.match(light, /\.lay-split\.hero-light \.hero\.has-cover\{background:var\(--hbg/);
  assert.match(light, /<body class="[^"]*hero-light/);
  const dark = await sample('royal');
  assert.ok(!/<body class="[^"]*hero-light/.test(dark));
});

test('modèles : le même site d’exemple donne des pages réellement différentes d’un modèle à l’autre', async () => {
  const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '');
  const sizes = new Set();
  for (const id of ['classique', 'ardoise', 'minimal', 'studio', 'magazine', 'corporate', 'poster', 'aurora', 'savane']) sizes.add(strip(await sample(id)).length);
  assert.ok(sizes.size >= 8, 'les pages ne sont pas des copies colorées les unes des autres');
});

test('galerie : branchée sur l’écran « Crée ton site », chargée à la demande, avec les 43 modèles', () => {
  const gal = read('site-gallery.js');
  const script = read('script.js');
  const order = gal.match(/var STYLE_ORDER = \[([\s\S]*?)\]/)[1].match(/'[a-z]+'/g).map((x) => x.slice(1, -1));
  assert.strictEqual(order.length, 43);
  assert.strictEqual(new Set(order).size, 43, 'aucun doublon');
  TEMPLATES.forEach((t) => assert.ok(order.includes(t.id), 'galerie : ' + t.id));
  assert.match(gal, /host\.querySelector\('\.sfl-hero'\)/, 'monte sous le bouton « Créer mon site »');
  assert.ok(!/onclick\*="openSiteTypeGate"/.test(gal), 'ancien point d’accroche supprimé (il n’existait plus)');
  assert.match(script, /function cnLoadSiteGallery\(\)/);
  assert.match(script, /cnLoadSiteGallery\(\);\s*return;/, 'appelée quand la personne n’a pas encore de site');
  assert.match(script, /site-gallery\.js\?v=20261211/);
  assert.match(gal, /data-sg-view/, 'affichage « Tous les modèles »');
  // chaque type d'activité a son aperçu
  const types = require('../api/_lib/site-samples').SAMPLE_TYPES;
  const tpl = [...gal.match(/var TPL = \[([\s\S]*?)\];/)[1].matchAll(/ty: '([a-z]+)'/g)].map((x) => x[1]);
  types.forEach((ty) => assert.ok(tpl.includes(ty), 'activité ' + ty));
});

test('textes : la suppression de la marque n’est plus vendue comme un avantage payant (elle est gratuite pour tous)', () => {
  ['translations.js', 'lang-en.js', 'lang-es.js', 'lang-it.js', 'lang-pt.js', 'lang-de.js', 'lang-sw.js', 'lang-ln.js'].forEach((f) => {
    const line = read(f).split('\n').find((l) => /sb_pro_inactive:/.test(l));
    assert.ok(line, f + ' : texte trouvé');
    assert.ok(!/marque|branding|marca|marchio|Marke|chapa|marque na biso/i.test(line), f + ' : pas de « retrait de la marque »');
  });
  const start = read('site-start.js');
  assert.ok(!/sans la marque Coeurnoh|without the Coeurnoh brand/.test(start));
});

// ---------- choix visuel des modèles dans l'éditeur (étape « Apparence ») ----------
function readSrc(p) { return require('fs').readFileSync(require('path').join(__dirname, '..', p), 'utf8'); }
function serverLooks() {
  const m = readSrc('api/render-site.js').match(/const SITE_TEMPLATES = \{([\s\S]*?)\n\};/)[1];
  const out = {};
  m.split('\n').filter((l) => /^  [a-z]+: \{/.test(l)).forEach((r) => {
    const id = r.trim().split(':')[0];
    const lay = (r.match(/layout: '([a-z]+)'/) || [])[1];
    out[id] = lay + (/dark: true/.test(r) ? ':d' : (/hero: 'light'/.test(r) ? ':l' : ''));
  });
  return out;
}
test('éditeur : la liste des dispositions du client est identique à celle du serveur (43 modèles)', () => {
  const src = readSrc('script.js');
  const body = src.match(/const SITE_MODEL_LOOK = \{([\s\S]*?)\n\};/)[1];
  const client = {};
  body.replace(/([a-z]+):'([a-z:]+)'/g, (_, k, v) => { client[k] = v; return ''; });
  const server = serverLooks();
  assert.strictEqual(Object.keys(server).length, 43);
  assert.deepStrictEqual(client, server);
});
test('éditeur : le choix visuel remplace la liste déroulante visible, sans casser #site-template', () => {
  const src = readSrc('script.js');
  assert.match(src, /function siteModelPickerHtml\(/);
  assert.match(src, /<select id="site-template" class="select-input sfm-tpl-select" hidden/);
  assert.match(src, /\$\{siteModelPickerHtml\(s\.template \|\| 'classique', isPremium, chosenType\)\}/);
  // un modèle Pro s'essaie en aperçu gratuit, il n'est jamais appliqué sans le Pack Pro
  assert.match(src, /if \(info\.premium && !pro\) \{[\s\S]*?openSitePreview\([\s\S]*?return;\s*\}\s*sel\.value = id;/);
  // la vitrine montre chaque composition d'accueil
  const feat = src.match(/const SITE_MODELS_FEATURED = \[([^\]]*)\]/)[1].match(/'([a-z]+)'/g).map((x) => x.replace(/'/g, ''));
  const looks = serverLooks();
  const layouts = new Set(feat.map((k) => looks[k].split(':')[0]));
  assert.strictEqual(layouts.size, 9);
});
test('éditeur : les 4 textes du choix visuel existent dans les 8 langues', () => {
  ['translations.js', 'lang-en.js', 'lang-es.js', 'lang-it.js', 'lang-pt.js', 'lang-de.js', 'lang-sw.js', 'lang-ln.js'].forEach((f) => {
    const s = readSrc(f);
    ['sfm_models_more', 'sfm_models_less', 'sfm_models_pro_hint', 'sfm_models_for'].forEach((k) => assert.match(s, new RegExp(k + ': "[^"]+"'), f + ' ' + k));
    assert.match(readSrc(f).match(/sfm_models_more: "([^"]+)"/)[1], /\{n\}/, f + ' {n}');
  });
});
