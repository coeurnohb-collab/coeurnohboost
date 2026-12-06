// Solidité du serveur de pages : un fichier manquant ou mal placé au dépôt ne doit JAMAIS faire tomber tout le site.
// Chaque fichier « de mini-site » de api/_lib est retiré un par un : le guide, les services et les plans du site continuent de répondre ;
// seules les pages qui en ont besoin répondent 503 (« revient dans un instant »). /sante dit quel fichier manque.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const SOFT = ['site-extras', 'site-formation', 'site-stats', 'site-panel', 'managed-panel', 'reseller', 'site-panel-ui', 'site-chrome', 'site-samples', 'site-support', 'site-packs', 'site-img', 'site-color', 'site-design', 'site-seo', 'site-icon', 'site-domain', 'client-sites', 'site-transfer', 'site-access', 'site-shop', 'media-seo', 'media-stats', 'post-social', 'news-seo', 'spam-guard', 'books-seo', 'human-check', 'staff-roles'];

function load(missing) {
  const orig = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') {
      const col = () => ({ doc: () => ({ get: async () => ({ exists: false, data: () => undefined }), set: async () => {}, update: async () => {} }), where() { return this; }, orderBy() { return this; }, limit() { return this; }, get: async () => ({ docs: [], empty: true, size: 0, forEach() {} }) });
      const fsf = () => ({ collection: col, getAll: async () => [], batch: () => ({ set() {}, update() {}, commit: async () => {} }) });
      fsf.FieldValue = { increment: (n) => ({ inc: n }), serverTimestamp: () => 'ts', delete: () => 'del', arrayUnion: (...a) => a };
      return { firestore: fsf, apps: [{}], initializeApp() {}, credential: { cert() {} } };
    }
    if (request === './_lib/security') return { initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller() { return global.__resCaller; }, enforceRateLimit() {}, cleanText: (v) => String(v || ''), getClientIp: () => '1' };
    if (request === './_lib/push') return { sendPushToUser() {} };
    if (missing && request === './_lib/' + missing) { const e = new Error("Cannot find module '" + request + "'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
    return orig.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/](render-site\.js|_lib[\\/][\w.-]+\.js)$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = orig;
  return h;
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const PUBLIC = { guide: { guide: 'hub' }, landing: { landing: 'index' }, sitemapIndex: { sitemap: '1' }, sitemapPages: { sitemap: 'pages' } };
// Pages qui dépendent d'un fichier précis (503 attendu quand il manque, jamais une erreur brute).
const DEPENDS = { 'media-seo': ['gallery', 'mediaMap'], 'news-seo': ['news', 'newsMap', 'rss'] };
const OTHER = { gallery: { media: 'gallery' }, mediaMap: { media: 'sitemap' }, news: { news: 'list' }, newsMap: { news: 'sitemap' }, rss: { news: 'rss' }, sample: { sample: 'restaurant' } };

test('solidité : sans aucun fichier manquant, tout répond et /sante est au vert', async () => {
  const h = load(null);
  for (const [k, q] of Object.entries(PUBLIC)) assert.strictEqual((await call(h, { query: q })).status, 200, k);
  for (const [k, q] of Object.entries(OTHER)) assert.strictEqual((await call(h, { query: q })).status, 200, k);
  const s = await call(h, { query: { health: '1' } });
  assert.strictEqual(s.status, 200); assert.match(s.body, /Tout est en ordre/); assert.match(s.headers['X-Robots-Tag'], /noindex/);
  assert.ok(!/GEMINI|ELEVEN|SECRET|PRIVATE|TOKEN/i.test(s.body), 'aucun secret sur la page');
});

for (const m of SOFT) {
  test('solidité : fichier « ' + m + '.js » manquant → guide, services et plans du site répondent encore ; /sante le nomme', async () => {
    const h = load(m);                                                   // ne doit pas planter au chargement
    for (const [k, q] of Object.entries(PUBLIC)) assert.strictEqual((await call(h, { query: q })).status, 200, k + ' sans ' + m);
    for (const k of (DEPENDS[m] || [])) {
      const r = await call(h, { query: OTHER[k] });
      assert.strictEqual(r.status, 503, k + ' sans ' + m); assert.match(r.body, /revient dans un instant/);
    }
    // aucune des autres pages ne renvoie d'erreur brute
    for (const [k, q] of Object.entries(OTHER)) { const r = await call(h, { query: q }); assert.ok([200, 503].includes(r.status), k + ' → ' + r.status); }
    const s = await call(h, { query: { health: '1' } });
    assert.strictEqual(s.status, 503); assert.ok(s.body.includes('api/_lib/' + m + '.js'), 'le fichier manquant est nommé'); assert.match(s.body, /MANQUANT/);
    // un appel de l'application (POST) ne montre jamais l'écran brut de la plateforme
    const p = await call(h, { method: 'POST', body: { action: 'hit' } });
    assert.ok([200, 204, 400, 500].includes(p.status), 'POST → ' + p.status);
  });
}

test('structure : chaque require relatif de api/ vise un fichier qui existe ; 12 fonctions ; pas de copie égarée à la racine', () => {
  const apiFiles = fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js'));
  assert.strictEqual(apiFiles.length, 12, '12 fonctions Vercel au plus');
  const libFiles = fs.readdirSync(path.join(root, 'api/_lib')).filter((f) => f.endsWith('.js'));
  const problems = [];
  const scan = (dir, files) => files.forEach((f) => {
    const src = read(path.join(dir, f)).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');   // lignes de commentaire ignorées
    for (const m of src.matchAll(/require\(\s*'(\.{1,2}\/[^']+)'\s*\)/g)) {
      const target = path.join(root, dir, m[1]);
      if (!fs.existsSync(target) && !fs.existsSync(target + '.js') && !fs.existsSync(target + '.json')) problems.push(dir + '/' + f + ' → ' + m[1]);
    }
  });
  scan('api', apiFiles); scan('api/_lib', libFiles);
  assert.deepStrictEqual(problems, [], 'require vers un fichier absent : ' + problems.join(', '));
  // un fichier de api/_lib posé à la racine (même nom) est l'erreur qui a fait tomber le site : seul post-social.js est un doublon connu
  const rootDup = libFiles.filter((f) => fs.existsSync(path.join(root, f)));
  assert.deepStrictEqual(rootDup, ['post-social.js'], 'doublons de nom entre la racine et api/_lib');
});

test('structure : aucun fichier .js dans un sous-dossier de api/ sans tiret bas (Vercel en ferait une 13e fonction et le serveur ne le trouverait pas)', () => {
  const stray = [];
  const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).forEach((e) => {
    if (e.isDirectory()) { if (!e.name.startsWith('_')) { const bad = fs.readdirSync(path.join(root, dir, e.name)).filter((f) => f.endsWith('.js')); bad.forEach((f) => stray.push(dir + '/' + e.name + '/' + f)); } }
  });
  walk('api');
  assert.deepStrictEqual(stray, [], 'à déplacer dans api/_lib : ' + stray.join(', '));
});

test('équipe : si staff-roles.js manque, seul le propriétaire apprend quel fichier et où le poser', async () => {
  const h = load('staff-roles');
  try {
    global.__resCaller = { uid: '8BqWONj07hVZePHe2DrkHWYRjse2' };
    const owner = await call(h, { method: 'POST', body: { action: 'staff_list' } });
    assert.strictEqual(owner.status, 503);
    assert.match(owner.body, /api\/_lib\/staff-roles\.js/); assert.match(owner.body, /tiret bas/);
    global.__resCaller = { uid: 'unAutreCompte' };
    const other = await call(h, { method: 'POST', body: { action: 'staff_list' } });
    assert.strictEqual(other.status, 503);
    assert.ok(!/staff-roles/.test(other.body), 'un autre compte ne voit aucun nom de fichier');
  } finally { delete global.__resCaller; }
});
