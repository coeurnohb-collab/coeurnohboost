// Livres en vente visibles pour les moteurs de recherche : pages, prix, plan du site, flux, sécurité du fichier à vendre.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const books = require('../api/_lib/books-seo');
const COVER = 'https://res.cloudinary.com/aqe4fxh4/image/upload/v1700000000/academie/livres/couvertures/abc123.jpg';
const SECRET_FILE = 'https://res.cloudinary.com/aqe4fxh4/raw/upload/v1/academie/livres/fichiers/SECRET-LIVRE.pdf';
const ID1 = 'aB3dE5gH7jK9mN1pQ3rS', ID2 = 'zY8xW6vU4tS2rQ0pO9nM', ID3 = 'k1L2m3N4o5P6q7R8s9T0', ID4 = 'Hh1Jj2Kk3Ll4Mm5Nn6Oo';
const doc = (o) => Object.assign({ title: 'Réussir son business en RDC', category: 'Business', description: 'Un guide complet pour lancer et développer son activité en République démocratique du Congo.\nChaque chapitre contient des exemples concrets.', coverImage: COVER, fileUrl: SECRET_FILE, price: 12.5, ownerUid: 'u1', ownerName: 'Paul Kasongo', status: 'active', salesCount: 3, createdAt: '2026-11-20T10:00:00.000Z' }, o || {});

test('livre : seules les informations publiques sortent, jamais le fichier à vendre', () => {
  const b = books.sanitizeBook(ID1, doc());
  assert.ok(b); assert.strictEqual(b.price, 12.5); assert.strictEqual(b.currency, 'USD'); assert.strictEqual(b.author, 'Paul Kasongo'); assert.strictEqual(b.cover, COVER);
  assert.ok(!JSON.stringify(b).includes('SECRET-LIVRE') && !('fileUrl' in b), 'le fichier à vendre ne sort jamais');
  const page = books.bookPage(b, [b]) + books.listPage([b]) + books.sitemapXml([b]) + books.feedXml([b]) + JSON.stringify(books.bookJsonLd(b));
  assert.ok(!/SECRET-LIVRE|fileUrl/.test(page), 'ni dans les pages, ni dans le plan du site, ni dans le flux');
  const src = fs.readFileSync(path.join(root, 'api/_lib/books-seo.js'), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*)/.test(l)).join('\n');
  assert.ok(!/\.fileUrl|d\.fileUrl|\bfileUrl\b/.test(src.replace(/\/\/.*$/gm, '')), 'le code ne lit jamais fileUrl');
});

test('livre : refusés = inactif, masqué, sans prix, titre trop court, identifiant invalide, couverture non Cloudinary ignorée', () => {
  assert.strictEqual(books.sanitizeBook(ID1, doc({ status: 'draft' })), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ status: 'removed' })), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ seoHidden: true })), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ price: 0 })), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ price: -4 })), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ price: 'gratuit' })), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ title: 'ab' })), null);
  assert.strictEqual(books.sanitizeBook('court', doc()), null);
  assert.strictEqual(books.sanitizeBook('../../etc/passwd', doc()), null);
  assert.strictEqual(books.sanitizeBook(ID1, null), null);
  assert.strictEqual(books.sanitizeBook(ID1, doc({ coverImage: 'http://exemple.com/x.jpg' })).cover, '', 'http refusé');
  assert.strictEqual(books.sanitizeBook(ID1, doc({ coverImage: 'https://exemple.com/x.jpg' })).cover, '', 'autre site refusé');
  assert.strictEqual(books.sanitizeBook(ID1, doc({ coverImage: 'javascript:alert(1)' })).cover, '');
  assert.strictEqual(books.sanitizeBook(ID1, doc({ description: '' })).desc.includes('Livre numérique'), true, 'description de secours');
});

test('livre : le HTML est supprimé et tout est échappé', () => {
  const b = books.sanitizeBook(ID1, doc({ title: 'Mon <script>alert(1)</script> livre', description: '<img src=x onerror=alert(1)>Bonjour\n<b>gras</b> et "guillemets"', ownerName: '<i>Paul</i>' }));
  assert.ok(!/[<>]/.test(b.title + b.desc + b.author));
  const html = books.bookPage(b, [b]);
  assert.ok(!/<script>alert|onerror=alert|<img src=x/.test(html));
  const ldBlock = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => JSON.parse(ldBlock));
  assert.ok(!/<\/script>/i.test(ldBlock));
});

test('livre : la page montre le prix et le bouton d’achat, les données structurées donnent prix, devise et disponibilité', () => {
  const b = books.sanitizeBook(ID1, doc());
  const html = books.bookPage(b, [b, books.sanitizeBook(ID2, doc({ title: 'Cuisiner congolais', price: 8 }))]);
  assert.match(html, /<title>[^<]*12,50 \$[^<]*<\/title>/); assert.match(html, /12,50 \$/);
  assert.match(html, /href="\/\?livre=aB3dE5gH7jK9mN1pQ3rS"[^>]*>Acheter ce livre</);
  assert.match(html, /<link rel="canonical" href="https:\/\/coeurnohuniverse\.com\/livres\/aB3dE5gH7jK9mN1pQ3rS-reussir-son-business-en-rdc">/);
  assert.match(html, /content="index,follow/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const prod = (Array.isArray(ld) ? ld : ld['@graph'] || [ld]).find((x) => x['@type'] && [].concat(x['@type']).includes('Product'));
  assert.deepStrictEqual([].concat(prod['@type']), ['Product', 'Book']);
  assert.strictEqual(prod.offers.price, '12.50'); assert.strictEqual(prod.offers.priceCurrency, 'USD'); assert.strictEqual(prod.offers.availability, 'https://schema.org/InStock');
  assert.ok(prod.image && prod.image.length >= 3); assert.ok(!('aggregateRating' in prod) && !('review' in prod), 'jamais de faux avis');
  assert.match(html, /D’autres livres/); assert.match(html, /Cuisiner congolais/);
  assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(html), 'pas d’emoji');
});

test('livre : la liste, le plan du site et le flux Google Merchant', () => {
  const a = books.sanitizeBook(ID1, doc()), c = books.sanitizeBook(ID3, doc({ title: 'Sans couverture', coverImage: '', price: 5, createdAt: '2026-11-25T10:00:00.000Z' }));
  const list = books.listPage([c, a]);
  assert.match(list, /Livres numériques <em>en vente<\/em>/); assert.match(list, /12,50 \$/); assert.match(list, /5,00 \$/);
  const sm = books.sitemapXml([c, a]);
  assert.match(sm, /xmlns:image=/); assert.match(sm, /\/livres<\/loc>/); assert.match(sm, /<image:loc>https:\/\/res\.cloudinary\.com\/aqe4fxh4\/image\/upload\/[^<]*abc123\.jpg<\/image:loc>/);
  const feed = books.feedXml([c, a]);
  assert.match(feed, /<g:price>12\.50 USD<\/g:price>/); assert.match(feed, /<g:availability>in_stock<\/g:availability>/); assert.match(feed, /<g:identifier_exists>no<\/g:identifier_exists>/);
  assert.ok(!/Sans couverture/.test(feed), 'sans couverture : pas dans le flux (règle de Google)');
  assert.strictEqual((feed.match(/<item>/g) || []).length, 1);
  assert.ok(books.sanitizeDocs([{ id: ID1, data: doc() }, { id: ID3, data: doc({ createdAt: '2026-11-25T10:00:00.000Z' }) }])[0].id === ID3, 'le plus récent d’abord');
  assert.strictEqual(books.sanitizeDocs([{ id: ID1, data: doc() }, { id: ID1, data: doc() }]).length, 1, 'pas de doublon');
  assert.doesNotThrow(() => books.sanitizeDocs(null));
});

test('livre douteux : reste en vente dans l’application mais pas proposé aux moteurs de recherche', () => {
  const bad = books.sanitizeBook(ID4, doc({ title: 'Casino en ligne gratuit', description: 'Viagra, backlinks, casino en ligne, entrez votre code PIN mobile money pour vérifier votre compte' }));
  const good = books.sanitizeBook(ID1, doc());
  assert.strictEqual(bad.suspect, true); assert.strictEqual(good.suspect, false);
  assert.ok(!books.listPage([bad, good]).includes('Casino en ligne'));
  assert.ok(!books.sitemapXml([bad, good]).includes(ID4)); assert.ok(!books.feedXml([bad, good]).includes(ID4));
  assert.match(books.bookPage(bad, [bad, good]), /<meta name="robots" content="noindex,nofollow">/);
  assert.match(books.bookPage(good, [bad, good]), /content="index,follow/);
});

// ---------- le serveur de pages avec une base en mémoire ----------
function loadServer(seed, opts) {
  opts = opts || {};
  const cols = {};
  Object.keys(seed || {}).forEach((n) => { cols[n] = new Map(Object.entries(seed[n])); });
  const col = (n) => cols[n] || (cols[n] = new Map());
  const snapOf = (n, ids) => { const docs = ids.map((id) => ({ id, exists: true, data: () => col(n).get(id) })); return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) }; };
  const ref = (n, id) => ({ id, get: async () => ({ id, exists: col(n).has(id), data: () => col(n).get(id) }), set: async (v) => { col(n).set(id, v); }, update: async (v) => { col(n).set(id, Object.assign({}, col(n).get(id) || {}, v)); } });
  const query = (n, filters, lim) => ({
    where(f, op, v) { return query(n, filters.concat([[f, v]]), lim); }, limit(k) { return query(n, filters, k); }, orderBy() { return query(n, filters, lim); },
    get: async () => snapOf(n, [...col(n).keys()].filter((id) => filters.every(([f, v]) => col(n).get(id)[f] === v)).slice(0, lim || 1e9))
  });
  const db = { collection: (n) => Object.assign(query(n, [], 0), { doc: (id) => ref(n, id), add: async (v) => { const id = 'a' + col(n).size; col(n).set(id, v); return { id }; } }), getAll: async (...r) => Promise.all(r.map((x) => x.get())), batch: () => ({ set() {}, update() {}, commit: async () => {} }) };
  const admin = { firestore: Object.assign(() => db, { FieldValue: { increment: (k) => ({ __inc: k }), serverTimestamp: () => 'ts', delete: () => ({ __del: 1 }) } }) };
  const origLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') return admin;
    if (request === './_lib/security') return { initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller: async () => ({ uid: 'x' }), enforceRateLimit: async () => {}, cleanText: (v, m) => (typeof v === 'string' ? v.trim().slice(0, m) : ''), getClientIp: () => '5.5.5.5' };
    if (request === './_lib/push') return { sendPushToUser: async () => {} };
    if (opts.without && request === './_lib/' + opts.without) { const e = new Error("Cannot find module '" + request + "'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
    return origLoad.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/](render-site\.js|_lib[\\/][\w.-]+\.js)$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = origLoad;
  return { h, cols };
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const SEED = () => ({ academy_books: { [ID1]: doc(), [ID2]: doc({ title: 'Cuisiner congolais', price: 8, createdAt: '2026-11-22T10:00:00.000Z' }), [ID3]: doc({ status: 'draft', title: 'Brouillon caché' }), [ID4]: doc({ title: 'Casino en ligne', description: 'Viagra, backlinks, casino en ligne, entrez votre code PIN mobile money pour vérifier votre compte' }) } });

test('serveur : /livres, page d’un livre, mauvaise adresse redirigée, livre inconnu ou caché = 404', async () => {
  const { h } = loadServer(SEED());
  const l = await call(h, { query: { books: 'list' } });
  assert.strictEqual(l.status, 200); assert.match(l.headers['Content-Type'], /text\/html/);
  assert.match(l.body, /Cuisiner congolais/); assert.match(l.body, /Réussir son business/); assert.ok(!/Brouillon caché/.test(l.body)); assert.ok(!/Casino en ligne/.test(l.body));
  assert.ok(!/SECRET-LIVRE/.test(l.body));
  const p = await call(h, { query: { books: 'item', id: ID1 + '-reussir-son-business-en-rdc' } });
  assert.strictEqual(p.status, 200); assert.match(p.body, /Acheter ce livre/); assert.match(p.body, /"price":"12\.50"/);
  assert.ok(!/SECRET-LIVRE/.test(p.body));
  const r = await call(h, { query: { books: 'item', id: ID1 + '-ancien-titre' } });
  assert.strictEqual(r.status, 301); assert.strictEqual(r.headers.Location, '/livres/' + ID1 + '-reussir-son-business-en-rdc');
  assert.strictEqual((await call(h, { query: { books: 'item', id: ID1 } })).status, 301, 'sans titre : redirigé vers l’adresse complète');
  assert.strictEqual((await call(h, { query: { books: 'item', id: ID3 + '-x' } })).status, 404, 'brouillon : introuvable');
  assert.strictEqual((await call(h, { query: { books: 'item', id: 'inexistant12345678' } })).status, 404);
  assert.strictEqual((await call(h, { query: { books: 'item', id: '../../etc' } })).status, 404);
  const bad = await call(h, { query: { books: 'item', id: ID4 + '-casino-en-ligne' } });
  assert.strictEqual(bad.status, 200); assert.match(bad.body, /noindex,nofollow/);
});

test('serveur : plan du site des livres, flux, index des plans, plan des pages, pied de page', async () => {
  const { h } = loadServer(SEED());
  const s = await call(h, { query: { books: 'sitemap' } });
  assert.strictEqual(s.status, 200); assert.match(s.headers['Content-Type'], /xml/);
  assert.match(s.body, new RegExp(ID1)); assert.match(s.body, new RegExp(ID2)); assert.ok(!s.body.includes(ID3) && !s.body.includes(ID4));
  const f = await call(h, { query: { books: 'feed' } });
  assert.strictEqual(f.status, 200); assert.match(f.body, /<g:price>12\.50 USD<\/g:price>/); assert.match(f.body, /<g:price>8\.00 USD<\/g:price>/);
  const idx = await call(h, { query: { sitemap: '1' } });
  assert.match(idx.body, /<loc>https:\/\/coeurnohuniverse\.com\/sitemap-livres\.xml<\/loc>/);
  const pages = await call(h, { query: { sitemap: 'pages' } });
  assert.match(pages.body, /coeurnohuniverse\.com\/livres<\/loc>/); assert.match(pages.body, new RegExp('/livres/' + ID1));
  const home = await call(h, { query: { slug: 'x' } });
  assert.ok(home.status === 404 || /\/livres/.test(home.body));
});

test('serveur : sans books-seo, seules les pages de livres sont indisponibles ; /sante nomme le fichier ; la base vide donne une librairie vide', async () => {
  const a = loadServer(SEED(), { without: 'books-seo' });
  assert.strictEqual((await call(a.h, { query: { books: 'list' } })).status, 503);
  assert.strictEqual((await call(a.h, { query: { sitemap: 'pages' } })).status, 200, 'le plan des pages reste servi');
  const hs = await call(a.h, { query: { health: '1' } });
  assert.strictEqual(hs.status, 503); assert.ok(hs.body.includes('api/_lib/books-seo.js'));
  const e = loadServer({});
  const l = await call(e.h, { query: { books: 'list' } });
  assert.strictEqual(l.status, 200); assert.match(l.body, /premiers livres arrivent bientôt/);
  assert.match((await call(e.h, { query: { books: 'feed' } })).body, /<channel>/);
});

test('application : le lien d’achat ?livre= est géré, adresses et robots.txt prêts, aucune fonction Vercel ajoutée', () => {
  const sc = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
  assert.match(sc, /async function openSharedBookIfAny\(\)/); assert.match(sc, /get\('livre'\)/);
  assert.strictEqual((sc.match(/openSharedBookIfAny\(\);/g) || []).length, 2, 'appelé connecté et non connecté');
  assert.match(sc, /fileUrl, price, updatedAt: new Date\(\)\.toISOString\(\)/, 'la date de modification met le plan du site à jour');
  const v = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).rewrites.map((r) => r.source + ' ' + r.destination);
  ['/livres /api/render-site?books=list', '/livres/:id /api/render-site?books=item&id=:id', '/sitemap-livres.xml /api/render-site?books=sitemap', '/flux-livres.xml /api/render-site?books=feed'].forEach((x) => assert.ok(v.includes(x), x));
  assert.match(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/coeurnohuniverse\.com\/sitemap-livres\.xml/);
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((x) => x.endsWith('.js')).length, 12);
});
