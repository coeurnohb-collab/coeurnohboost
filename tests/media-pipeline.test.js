// Vitrine & médias : compteurs de vues (accueil + moteurs de recherche), robustesse des pages publiques, outils admin.
// Fichiers : api/_lib/media-stats.js, media-seo.js, media-admin.js, api/render-site.js, billboard.js, admin-media.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const stats = require('../api/_lib/media-stats');
const mediaSeo = require('../api/_lib/media-seo');
const { totalsOf, hintFor, createMediaAdmin } = require('../api/_lib/media-admin');

const NOW = Date.UTC(2026, 10, 30, 10, 0, 0);
const ITEMS = [
  { id: 'a1b2c3d4', type: 'image', url: 'https://res.cloudinary.com/demo/image/upload/v1/vitrine/a.png', title: 'Créer son site en cinq minutes', desc: 'Choisis un modèle et publie ton site sans écrire de code.', alt: 'Deux téléphones', link: '', home: true, gallery: true, w: 1080, h: 1350, dur: 0, at: '2026-11-29T06:00:00.000Z' },
  { id: 'h0meonly', type: 'image', url: 'https://res.cloudinary.com/demo/image/upload/v1/vitrine/h.png', title: 'Accueil seulement', desc: '', alt: 'x', link: '', home: true, gallery: false, w: 0, h: 0, dur: 0, at: '' },
  { id: 'g4lonly1', type: 'image', url: 'https://res.cloudinary.com/demo/image/upload/v1/vitrine/g.png', title: 'Moteurs seulement', desc: '', alt: 'x', link: '', home: false, gallery: true, w: 0, h: 0, dur: 0, at: '' }
];

// ---------- faux Firestore ----------
function fakeFs(seed) {
  const cols = {};
  Object.keys(seed || {}).forEach((c) => { cols[c] = new Map(Object.entries(seed[c])); });
  const col = (n) => (cols[n] = cols[n] || new Map());
  const merge = (cur, v) => {
    const out = Object.assign({}, cur);
    Object.keys(v).forEach((k) => {
      const x = v[k];
      if (x && x.__inc) out[k] = (Number(out[k]) || 0) + x.__inc;
      else if (x && typeof x === 'object' && !Array.isArray(x)) out[k] = merge(out[k] && typeof out[k] === 'object' ? out[k] : {}, x);
      else out[k] = x;
    });
    return out;
  };
  const ref = (n, id) => ({ id, _n: n,
    get: async () => ({ id, exists: col(n).has(id), data: () => col(n).get(id) }),
    set: async (v, o) => { col(n).set(id, o && o.merge ? merge(col(n).get(id) || {}, v) : v); },
    update: async (v) => { col(n).set(id, merge(col(n).get(id) || {}, v)); } });
  const admin = { firestore: { FieldValue: { increment: (k) => ({ __inc: k }), delete: () => ({ __del: 1 }) } } };
  const db = { collection: (n) => ({ doc: (id) => ref(n, id) }), getAll: async (...refs) => Promise.all(refs.map((r) => r.get())), batch: () => { const ops = []; return { set: (r, v) => ops.push(() => r.set(v)), update: (r, v) => ops.push(() => r.update(v)), commit: async () => { for (const o of ops) await o(); } }; } };
  return { db, admin, cols, failing: false };
}

// ---------- compteurs ----------
test('provenance : moteurs, réseaux, assistants IA, applications Android, accès direct', () => {
  const c = stats.classifySource;
  assert.strictEqual(c('https://www.google.com/'), 'google');
  assert.strictEqual(c('https://www.google.cd/search?q=x'), 'google');
  assert.strictEqual(c('https://www.bing.com/search?q=x'), 'bing');
  assert.strictEqual(c('https://duckduckgo.com/'), 'duckduckgo');
  assert.strictEqual(c('https://fr.search.yahoo.com/search'), 'yahoo');
  assert.strictEqual(c('https://yandex.ru/'), 'yandex');
  assert.strictEqual(c('https://www.ecosia.org/'), 'other_search');
  assert.strictEqual(c('https://chatgpt.com/'), 'ai');
  assert.strictEqual(c('https://l.facebook.com/l.php?u=x'), 'social');
  assert.strictEqual(c('https://t.co/abc'), 'social');
  assert.strictEqual(c('android-app://com.google.android.googlequicksearchbox'), 'google');
  assert.strictEqual(c('android-app://com.whatsapp'), 'social');
  assert.strictEqual(c('https://coeurnohuniverse.com/galerie'), 'site');
  assert.strictEqual(c('', ''), 'direct');
  assert.strictEqual(c('', 'whatsapp'), 'social');
  assert.strictEqual(c('', 'x'), 'social');
  assert.strictEqual(c('not a url'), 'direct');
  assert.strictEqual(c('https://notgoogle.com.evil.example/'), 'other', 'un faux domaine ne passe pas pour Google');
});

test('robots : moteurs, aperçus de réseaux, inconnus ; une personne n’est jamais un robot', () => {
  const b = stats.classifyBot;
  assert.strictEqual(b('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), 'google');
  assert.strictEqual(b('Mozilla/5.0 (compatible; bingbot/2.0)'), 'bing');
  assert.strictEqual(b('DuckDuckBot/1.1'), 'duckduckgo');
  assert.strictEqual(b('Mozilla/5.0 (compatible; Yahoo! Slurp)'), 'yahoo');
  assert.strictEqual(b('Mozilla/5.0 (compatible; YandexBot/3.0)'), 'yandex');
  assert.strictEqual(b('Mozilla/5.0 (Applebot/0.1)'), 'apple');
  assert.strictEqual(b('facebookexternalhit/1.1'), 'preview');
  assert.strictEqual(b('WhatsApp/2.23'), 'preview');
  assert.strictEqual(b('python-requests/2.31'), 'other_bot');
  assert.strictEqual(b('Mozilla/5.0 (Linux; Android 13; Infinix) AppleWebKit/537.36 Chrome/118 Mobile Safari/537.36'), '');
  assert.strictEqual(b('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Safari/604.1'), '');
  assert.strictEqual(b(''), '');
});

test('message du navigateur : seuls les messages bien formés passent', () => {
  assert.deepStrictEqual(stats.parseHit({ id: 'A1B2C3D4', kind: 'gal', ev: 'view', ref: 'https://www.google.com/', utm: 'x' }), { id: 'a1b2c3d4', kind: 'gal', ev: 'view', ref: 'https://www.google.com/', utm: 'x' });
  assert.strictEqual(stats.parseHit({ id: 'a1b2c3d4', kind: 'home', ev: 'share' }), null, 'le partage n’existe pas pour l’accueil');
  assert.strictEqual(stats.parseHit({ id: '../x', kind: 'gal', ev: 'view' }), null);
  assert.strictEqual(stats.parseHit({ id: 'a1b2c3d4', kind: 'zzz', ev: 'view' }), null);
  assert.strictEqual(stats.parseHit(null), null);
  assert.strictEqual(stats.parseHit({ id: 'a1b2c3d4', kind: 'gal', ev: 'view', ref: 'x'.repeat(900) }).ref.length, 300);
});

test('enregistrement : vue d’accueil et de galerie, provenance, jamais pour un identifiant inventé ou un média hors espace', async () => {
  const f = fakeFs({});
  const rec = (h) => stats.record(f.db, f.admin, stats.parseHit(h), ITEMS, NOW);
  assert.deepStrictEqual(await rec({ id: 'a1b2c3d4', kind: 'home', ev: 'view' }), { counted: true });
  assert.deepStrictEqual(await rec({ id: 'a1b2c3d4', kind: 'gal', ev: 'view', ref: 'https://www.bing.com/search' }), { counted: true });
  assert.deepStrictEqual(await rec({ id: 'a1b2c3d4', kind: 'gal', ev: 'view', ref: 'https://l.facebook.com/' }), { counted: true });
  await rec({ id: 'a1b2c3d4', kind: 'gal', ev: 'share' });
  await rec({ id: 'a1b2c3d4', kind: 'gal', ev: 'click' });
  await rec({ id: 'a1b2c3d4', kind: 'home', ev: 'click' });
  assert.strictEqual((await rec({ id: 'zzzzzzzz', kind: 'gal', ev: 'view' })).reason, 'unknown');
  assert.strictEqual((await rec({ id: 'h0meonly', kind: 'gal', ev: 'view' })).reason, 'not-gallery');
  assert.strictEqual((await rec({ id: 'g4lonly1', kind: 'home', ev: 'view' })).reason, 'not-home');
  assert.strictEqual((await stats.record(f.db, f.admin, null, ITEMS, NOW)).reason, 'invalid');
  assert.ok(!f.cols.media_stats.has('zzzzzzzz'), 'aucun document pour un identifiant inventé');
  const s = stats.summarize(f.cols.media_stats.get('a1b2c3d4'), NOW);
  assert.strictEqual(s.home.views, 1); assert.strictEqual(s.home.clicks, 1); assert.strictEqual(s.home.d1, 1);
  assert.strictEqual(s.gallery.views, 2); assert.strictEqual(s.gallery.shares, 1); assert.strictEqual(s.gallery.clicks, 1);
  assert.strictEqual(s.gallery.search, 1, 'seule la visite venue de Bing est « depuis un moteur »');
  assert.strictEqual(s.gallery.src.bing, 1); assert.strictEqual(s.gallery.src.social, 1);
  assert.strictEqual(s.gallery.d7, 2); assert.strictEqual(s.gallery.q7, 1);
});

test('passage des robots : noté pour une page de galerie seulement', async () => {
  const f = fakeFs({});
  assert.deepStrictEqual(await stats.recordBot(f.db, f.admin, 'a1b2c3d4', 'google', ITEMS, NOW), { counted: true });
  await stats.recordBot(f.db, f.admin, 'a1b2c3d4', 'google', ITEMS, NOW + 1000);
  assert.deepStrictEqual(await stats.recordBot(f.db, f.admin, 'h0meonly', 'google', ITEMS, NOW), { counted: false }, 'pas de page publique : pas de robot');
  assert.deepStrictEqual(await stats.recordBot(f.db, f.admin, 'a1b2c3d4', 'inconnu', ITEMS, NOW), { counted: false });
  const s = stats.summarize(f.cols.media_stats.get('a1b2c3d4'), NOW);
  assert.strictEqual(s.gallery.bots.google.n, 2);
  assert.strictEqual(s.gallery.views, 0, 'un robot n’est jamais une vue');
});

test('jours : comptage à l’heure d’Afrique centrale, fenêtres 1 / 7 / 30 jours, ménage des vieux jours', async () => {
  assert.strictEqual(stats.dayId(Date.UTC(2026, 10, 30, 21, 59)), '2026-11-30');
  assert.strictEqual(stats.dayId(Date.UTC(2026, 10, 30, 22, 0)), '2026-12-01', 'après 22 h UTC il est déjà le lendemain à Lubumbashi');
  const doc = { hv: 50, days: { [stats.dayId(NOW)]: { hv: 5 }, [stats.dayId(NOW - 3 * 86400000)]: { hv: 7 }, [stats.dayId(NOW - 20 * 86400000)]: { hv: 11 }, [stats.dayId(NOW - 100 * 86400000)]: { hv: 13 } } };
  const s = stats.summarize(doc, NOW);
  assert.deepStrictEqual([s.home.d1, s.home.d7, s.home.d30, s.home.views], [5, 12, 23, 50]);
  const f = fakeFs({ media_stats: { a1b2c3d4: { hv: 3, days: { '2025-01-01': { hv: 1 }, [stats.dayId(NOW)]: { hv: 2 } } } } });
  const r = await stats.read(f.db, f.admin, ['a1b2c3d4', 'A1B2C3D4', '../x'], NOW);
  assert.deepStrictEqual(Object.keys(r.stats), ['a1b2c3d4']);
  assert.strictEqual(r.stats.a1b2c3d4.home.d1, 2);
});

test('limite par adresse : au-delà du plafond horaire les envois sont ignorés', () => {
  stats.resetLimits();
  let ok = 0; for (let i = 0; i < 200; i++) if (stats.allow('1.2.3.4', NOW, 150)) ok++;
  assert.strictEqual(ok, 150);
  assert.strictEqual(stats.allow('9.9.9.9', NOW, 150), true, 'une autre adresse n’est pas touchée');
  assert.strictEqual(stats.allow('1.2.3.4', NOW + 3600001, 150), true, 'la fenêtre se renouvelle');
});

test('totaux admin : somme des médias de chaque espace, sans mélanger', () => {
  const s = (hv, gv) => ({ home: { views: hv, clicks: 1, d1: 1, d7: 2, d30: 3, c7: 1 }, gallery: { views: gv, clicks: 0, shares: 1, search: 1, d1: 0, d7: 1, d30: 1, q7: 1, src: { google: gv }, bots: { google: { n: 1, at: '2026-11-29T10:00:00Z' } } } });
  const t = totalsOf({ a1b2c3d4: s(10, 5), h0meonly: s(20, 99), g4lonly1: s(77, 7) }, ITEMS);
  assert.strictEqual(t.home.views, 30, 'accueil : a1b2c3d4 + h0meonly');
  assert.strictEqual(t.gallery.views, 12, 'moteurs : a1b2c3d4 + g4lonly1');
  assert.strictEqual(t.src.google, 12);
  assert.strictEqual(t.bots.google.n, 2);
  assert.match(hintFor(404), /vercel\.json/);
  assert.match(hintFor(500), /Logs/);
  assert.match(hintFor(0), /ne répond pas/);
});

// ---------- pages publiques ----------
test('page d’un média : boutons de partage, comptage des vraies visites, robots ignorés, aucune erreur sur données cassées', () => {
  const it = mediaSeo.sanitizeConfig({ items: ITEMS }).items[0];
  const html = mediaSeo.itemPage(it, mediaSeo.sanitizeConfig({ items: ITEMS }).items);
  for (const net of ['whatsapp', 'facebook', 'x', 'telegram', 'linkedin', 'email']) assert.match(html, new RegExp('data-share="' + net + '"'), net);
  assert.match(html, /utm_source%3Dwhatsapp|utm_source=whatsapp|utm_source%3D/);
  assert.match(html, /rel="noopener nofollow"/);
  assert.match(html, /action:'media_hit'/);
  assert.match(html, /navigator\.webdriver/);
  assert.match(html, /visibilityState/);
  assert.match(html, /localStorage/);
  assert.match(html, /data-open="1"/);
  // données cassées : aucune exception
  const broken = [{ id: 'k3j9x2ab', type: 'image', url: ITEMS[0].url, title: '', desc: undefined, alt: undefined, link: 'x', home: true, gallery: true, at: { _seconds: 1 } }, { id: 'k3j9x2ac', type: 'video', url: 'https://res.cloudinary.com/demo/video/upload/v1/a.mp4', title: 'v', gallery: true, dur: NaN, w: 'x', h: null, at: 5 }];
  assert.doesNotThrow(() => mediaSeo.sitemapXml(broken, []));
  broken.forEach((b) => { assert.doesNotThrow(() => mediaSeo.itemPage(b, broken)); });
  assert.doesNotThrow(() => mediaSeo.galleryPage(broken));
  assert.match(mediaSeo.sitemapXml([Object.assign({}, ITEMS[0], { at: { _seconds: 1 } })], []), /<urlset/);
});

// ---------- serveur de pages : routes média + compteurs ----------
function loadServer(seed, opts) {
  const f = fakeFs(seed);
  const orig = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') {
      const fsf = () => ({
        collection: (n) => ({ doc: (id) => ({
          get: async () => { if (f.failing) throw new Error('firestore down'); return f.db.collection(n).doc(id).get(); },
          set: (v, o) => f.db.collection(n).doc(id).set(v, o), update: (v) => f.db.collection(n).doc(id).update(v), _n: n, id }) }),
        getAll: (...r) => f.db.getAll(...r), batch: () => f.db.batch()
      });
      fsf.FieldValue = f.admin.firestore.FieldValue;
      return { firestore: fsf, apps: [] };
    }
    if (request === './_lib/security') return { initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller() {}, enforceRateLimit() {}, cleanText: (v) => String(v || ''), getClientIp: (r) => (r && r.ip) || '1' };
    if (request === './_lib/push') return { sendPushToUser() {} };
    if (opts && opts.noSeo && request === './_lib/media-seo') throw new Error("Cannot find module './_lib/media-seo'");
    return orig.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/]render-site\.js$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = orig;
  return { h, f };
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) Chrome/118 Mobile Safari/537.36' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const SEED = () => ({ pricing: { media_center: { on: true, interval: 5, items: ITEMS } } });

test('serveur : galerie, page d’un média, adresse canonique, adresse cassée = 404 propre (jamais 500)', async () => {
  const { h } = loadServer(SEED());
  const g = await call(h, { query: { media: 'gallery' } });
  assert.strictEqual(g.status, 200); assert.match(g.body, /Créer son site en cinq minutes/); assert.ok(!g.body.includes('Accueil seulement'), 'un média hors galerie n’a pas de page publique');
  const path1 = mediaSeo.itemPath(mediaSeo.sanitizeConfig({ items: ITEMS }).items[0]);
  const p = await call(h, { query: { media: 'item', id: path1.replace('/galerie/', '') } });
  assert.strictEqual(p.status, 200); assert.match(p.body, /application\/ld\+json/);
  const redir = await call(h, { query: { media: 'item', id: 'a1b2c3d4' } });
  assert.strictEqual(redir.status, 301); assert.strictEqual(redir.headers.Location, path1);
  for (const bad of ['%', '%E0%A4%A', '../../x', '', 'zzzzzzzz-nexiste-pas', 'h0meonly']) {
    const r = await call(h, { query: { media: 'item', id: bad } });
    assert.ok(r.status === 404 || r.status === 301, 'id ' + JSON.stringify(bad) + ' → ' + r.status);
    assert.notStrictEqual(r.status, 500);
  }
  const sm = await call(h, { query: { media: 'sitemap' } });
  assert.strictEqual(sm.status, 200); assert.match(sm.headers['Content-Type'], /xml/); assert.match(sm.body, /<urlset/);
});

test('serveur : Firestore en panne au premier chargement = 503 « réessayez » (la page n’est pas désindexée), jamais 404 ni 500', async () => {
  const { h, f } = loadServer(SEED());
  f.failing = true;
  const r = await call(h, { query: { media: 'item', id: 'a1b2c3d4-creer-son-site-en-cinq-minutes' } });
  assert.strictEqual(r.status, 503); assert.strictEqual(r.headers['Retry-After'], '120'); assert.match(r.body, /revient dans un instant/);
  const g = await call(h, { query: { media: 'gallery' } });
  assert.strictEqual(g.status, 503);
  const s = await call(h, { query: { media: 'sitemap' } });
  assert.strictEqual(s.status, 503);
  f.failing = false;
  assert.strictEqual((await call(h, { query: { media: 'gallery' } })).status, 200, 'le service revient tout seul');
});

test('serveur : fichier media-seo absent (envoi GitHub en cours) = 503 sur les pages média seulement, le reste du site répond', async () => {
  const { h } = loadServer(SEED(), { noSeo: true });
  assert.strictEqual((await call(h, { query: { media: 'gallery' } })).status, 503);
  assert.strictEqual((await call(h, { query: { media: 'sitemap' } })).status, 503);
  const hit = await call(h, { method: 'POST', body: { action: 'media_hit', id: 'a1b2c3d4', kind: 'gal', ev: 'view' } });
  assert.strictEqual(hit.status, 204, 'le comptage ne casse jamais la page');
});

test('serveur : comptage des visites (personnes), robots mis à part, plafond par adresse', async () => {
  stats.resetLimits();
  const { h, f } = loadServer(SEED());
  const post = (body, extra) => call(h, Object.assign({ method: 'POST', body }, extra || {}));
  assert.strictEqual((await post({ action: 'media_hit', id: 'a1b2c3d4', kind: 'gal', ev: 'view', ref: 'https://www.google.com/' })).status, 204);
  assert.strictEqual((await post({ action: 'media_hit', id: 'a1b2c3d4', kind: 'home', ev: 'view' })).status, 204);
  // un robot qui exécute le script n'est pas une visite
  await post({ action: 'media_hit', id: 'a1b2c3d4', kind: 'gal', ev: 'view' }, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' } });
  // identifiant inventé / média hors espace / message mal formé : rien n'est écrit, aucune erreur
  await post({ action: 'media_hit', id: 'zzzzzzzz', kind: 'gal', ev: 'view' });
  await post({ action: 'media_hit', id: 'h0meonly', kind: 'gal', ev: 'view' });
  await post({ action: 'media_hit', id: '../x', kind: 'gal', ev: 'view' });
  await post({ action: 'media_hit' });
  const s = stats.summarize(f.cols.media_stats.get('a1b2c3d4'), Date.now());
  assert.strictEqual(s.gallery.views, 1); assert.strictEqual(s.gallery.src.google, 1); assert.strictEqual(s.home.views, 1);
  assert.deepStrictEqual(Array.from(f.cols.media_stats.keys()), ['a1b2c3d4']);
  // robot qui visite la page : « Google a vu ma page »
  const item = await call(h, { query: { media: 'item', id: mediaSeo.itemPath(mediaSeo.sanitizeConfig({ items: ITEMS }).items[0]).replace('/galerie/', '') }, headers: { 'user-agent': 'Mozilla/5.0 (compatible; bingbot/2.0)' } });
  assert.strictEqual(item.status, 200);
  assert.strictEqual(stats.summarize(f.cols.media_stats.get('a1b2c3d4'), Date.now()).gallery.bots.bing.n, 1);
  assert.strictEqual(stats.summarize(f.cols.media_stats.get('a1b2c3d4'), Date.now()).gallery.views, 1, 'le robot n’ajoute pas de visite');
  // plafond
  stats.resetLimits();
  for (let i = 0; i < 160; i++) await post({ action: 'media_hit', id: 'a1b2c3d4', kind: 'home', ev: 'click' }, { ip: '8.8.8.8' });
  assert.strictEqual(stats.summarize(f.cols.media_stats.get('a1b2c3d4'), Date.now()).home.clicks, 150);
});

test('serveur : vue d’une publication partagée par un visiteur non connecté (une par appareil)', async () => {
  stats.resetLimits();
  const { h, f } = loadServer({ publications: { p1abcdef: { status: 'published', title: 'Sac', viewsCount: 2, sellerName: 'A' }, p2draft1: { status: 'draft', viewsCount: 0 } } });
  const post = (body) => call(h, { method: 'POST', body });
  const did = 'abcd1234efgh5678';
  assert.strictEqual((await post({ action: 'pub_view', id: 'p1abcdef', did })).status, 204);
  await post({ action: 'pub_view', id: 'p1abcdef', did });
  await post({ action: 'pub_view', id: 'p2draft1', did });
  await post({ action: 'pub_view', id: 'p1abcdef', did: 'court' });
  await post({ action: 'pub_view', id: 'p1abcdef', did }); // doublon
  assert.strictEqual(f.cols.publications.get('p1abcdef').viewsCount, 3);
  assert.strictEqual(f.cols.publications.get('p2draft1').viewsCount, 0);
  const page = await call(h, { query: { share: 'pub', id: 'p1abcdef' } });
  assert.match(page.body, /action:'pub_view'/); assert.match(page.body, /cn_did/);
  const job = await call(h, { query: { share: 'event', id: 'e1abcdef' } });
  assert.ok(!/pub_view/.test(job.body), 'seules les publications comptent');
});

test('serveur : une erreur imprévue ne montre jamais l’écran d’erreur brut de la plateforme', async () => {
  const { h } = loadServer(SEED());
  const out = await call(h, { method: 'POST', body: { action: 'hit' }, headers: null });
  assert.ok(out.status === 204 || out.status === 200 || out.status === 500 || out.status === 400, 'réponse propre : ' + out.status);
  const s = read('api/render-site.js');
  assert.match(s, /module\.exports = async function handler\(req, res\) \{\s*try \{\s*return await handleRequest/);
  assert.match(s, /function unavailablePage/);
  assert.match(s, /let mediaSeo;\s*try \{ mediaSeo = require\('\.\/_lib\/media-seo'\)/);
});

// ---------- outils admin (serveur) ----------
test('outils admin : réservés à l’administrateur, test des pages avec conseils, envoi IndexNow', async () => {
  const f = fakeFs({ pricing: { media_center: { items: ITEMS } }, media_stats: { a1b2c3d4: { gv: 4, hv: 9 } } });
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const r = (status, type, text) => ({ status, headers: { get: () => type }, text: async () => text });
    if (/sitemap-media\.xml$/.test(url)) return r(200, 'application/xml; charset=utf-8', '<urlset><url></url><url></url></urlset>');
    if (/\/galerie$/.test(url)) return r(200, 'text/html', '<h1>Galerie</h1><li class="gl-card"></li>');
    if (/\/galerie\//.test(url)) return r(500, 'text/html', 'FUNCTION_INVOCATION_FAILED');
    if (/robots\.txt$/.test(url)) return r(200, 'text/plain', 'Sitemap: https://coeurnohuniverse.com/sitemap-media.xml');
    return r(404, 'text/html', 'x');
  };
  const pinged = [];
  const api = createMediaAdmin({ db: f.db, admin: f.admin, ADMIN_UID: 'boss', fetchImpl, seoLib: { INDEXNOW_KEY: 'k', pingIndexNow: async (urls) => { pinged.push(urls); return { ok: true, sent: urls.length, status: 202 }; } } });
  await assert.rejects(() => api.stats('intrus'), /administrateur/);
  await assert.rejects(() => api.check('intrus'), /administrateur/);
  await assert.rejects(() => api.index('intrus'), /administrateur/);
  const st = await api.stats('boss');
  assert.strictEqual(st.stats.a1b2c3d4.gallery.views, 4); assert.strictEqual(st.totals.home.views, 9);
  const ck = await api.check('boss');
  assert.strictEqual(ck.ok, false);
  const byId = Object.fromEntries(ck.rows.map((r) => [r.id, r]));
  assert.strictEqual(byId.sitemap.ok, true); assert.match(byId.sitemap.note, /2 adresse/);
  assert.strictEqual(byId.gallery.ok, true);
  assert.strictEqual(byId.item.ok, false); assert.strictEqual(byId.item.status, 500); assert.match(byId.item.note, /Logs/);
  assert.strictEqual(byId.key.ok, false); assert.match(byId.key.note, /clé/i);
  assert.ok(calls.every((u) => u.startsWith('https://coeurnohuniverse.com/')), 'le test n’appelle que ton propre site');
  const ix = await api.index('boss');
  assert.strictEqual(ix.ok, true);
  assert.deepStrictEqual(pinged[0], ['https://coeurnohuniverse.com/galerie', 'https://coeurnohuniverse.com' + mediaSeo.itemPath(mediaSeo.sanitizeConfig({ items: ITEMS }).items[0]), 'https://coeurnohuniverse.com' + mediaSeo.itemPath(mediaSeo.sanitizeConfig({ items: ITEMS }).items[2])]);
  assert.match(ix.note, /Google/);
});

test('payments-core : les trois actions admin existent, limitées en fréquence, sans bloquer les paiements si le module manque', () => {
  const s = read('api/_lib/payments-core.js');
  assert.match(s, /media_stats: 60/); assert.match(s, /media_index: 10/); assert.match(s, /media_check: 20/);
  assert.match(s, /action === 'media_stats'/); assert.match(s, /action === 'media_index'/); assert.match(s, /action === 'media_check'/);
  assert.match(s, /try \{ \(\{ createMediaAdmin \} = require\('\.\/media-admin'\)\); \} catch/);
});

// ---------- accueil (billboard) ----------
function loadBillboard() {
  const sent = [];
  const store = {};
  const ctx = vm.createContext({
    window: {}, document: { readyState: 'complete', querySelector: () => null, getElementById: () => null, addEventListener() {}, hidden: false, head: { appendChild() {} } },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    navigator: { sendBeacon: (u, b) => { sent.push([u, b]); return true; } }, Blob: function Blob(parts) { this.parts = parts; },
    firebase: undefined, setTimeout, clearTimeout, console, currentLang: 'fr', IntersectionObserver: undefined, matchMedia: () => ({ matches: false })
  });
  ctx.window = ctx; vm.runInContext(read('billboard.js'), ctx, { filename: 'billboard.js' });
  return { B: ctx.CNBillboard, sent, store, ctx };
}
test('accueil : l’identifiant et le format des médias sont conservés, la légende n’est plus posée sur la photo', () => {
  const { B } = loadBillboard();
  const cfg = B.clean({ items: [{ id: 'A1B2C3D4', url: ITEMS[0].url, title: 'T', desc: 'D', home: true, w: 1080, h: 1350 }, { id: '../x', url: ITEMS[1].url, home: true }, { id: 'zzzzzzzz', url: ITEMS[1].url, home: false }] });
  assert.strictEqual(cfg.items.length, 2);
  assert.strictEqual(cfg.items[0].id, 'a1b2c3d4'); assert.strictEqual(cfg.items[1].id, '', 'identifiant invalide : pas compté');
  assert.strictEqual(B.ratioOf(cfg.items), 0.8, 'format de la première photo (limité entre 0,75 et 1,8)');
  assert.strictEqual(B.ratioOf([{ w: 0, h: 0 }]), 1.25);
  const src = read('billboard.js');
  assert.ok(!/\.cnb-cap\{position:absolute/.test(src), 'la légende n’est plus en position absolue sur la photo');
  assert.match(src, /\.cnb-pic\{position:relative;flex:none;width:100%;aspect-ratio:var\(--cnb-r/);
  assert.match(src, /object-fit:contain/, 'la photo est visible en entier');
  assert.match(src, /action: 'media_hit'/); assert.match(src, /kind: 'home'/);
  assert.match(src, /30 \* 60 \* 1000/, 'une vue par appareil et par demi-heure');
  assert.match(src, /setTimeout\(function \(\) \{ if \(S\.visible && !document\.hidden && S\.i === idx\) viewOnce/, 'vue = 1 seconde affichée, onglet actif');
});

// ---------- admin ----------
test('admin : deux espaces séparés, chiffres, tests, versions', () => {
  const s = read('admin-media.js');
  assert.match(s, /data-tab="home"/); assert.match(s, /data-tab="search"/);
  assert.match(s, /Publier pour la page d’accueil/); assert.match(s, /Publier pour les moteurs de recherche/);
  assert.match(s, /call\('media_stats'\)/); assert.match(s, /call\('media_check'\)/); assert.match(s, /call\('media_index'\)/);
  for (const w of ['Google', 'Bing', 'DuckDuckGo', 'Yahoo', 'Yandex', 'Baidu', 'Assistants IA', 'Réseaux sociaux']) assert.ok(s.includes(w), w);
  assert.match(s, /https:\/\/coeurnohuniverse\.com\/sitemap-media\.xml/, 'adresse complète du plan du site');
  assert.match(read('admin.html'), /admin-media\.js\?v=3/);
  assert.ok(!/gradient|emoji/i.test(s.replace(/\/\*[\s\S]*?\*\//, '')), 'pas de dégradé ni d’emoji');
});
test('publications : seuil de vue « simplement visible », identifiant anonyme d’appareil', () => {
  const s = read('script.js');
  assert.match(s, /function cnViewVisible\(en\)/);
  assert.match(s, /en\.intersectionRatio >= 0\.5/); assert.match(s, /intersectionRect\.height >= vh \* 0\.5/);
  assert.match(s, /action: 'post_views', ids, did: cnDeviceId\(\)/);
  assert.match(s, /function cnDeviceId\(\)/);
});
