// Marque blanche : un site d'utilisateur n'affiche jamais le nom, le logo ni un lien de Coeurnoh Universe (avec ou sans offre Premium).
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
const SITE = (extra) => Object.assign({ slug: 'chez-paul', status: 'published', businessName: 'Chez Paul', tagline: 'Cuisine congolaise à Gombe', siteType: 'restaurant', template: 'classique', contactPhone: '+243810000000', contactEmail: 'paul@exemple.com', contactWhatsapp: '+243810000000', services: [{ name: 'Poulet moambé', price: '12$', desc: 'Servi avec du riz.' }], blogPosts: [{ title: 'Notre histoire', body: 'Une cuisine de famille depuis dix ans à Kinshasa.' }], newsletter: { enabled: true }, createdAt: '2026-11-01T10:00:00.000Z' }, extra || {});
const seed = (extra) => ({ mini_sites: { uidA: SITE(extra) } });

const FREE = { featureGrants: { publish: FUTURE } };                   // publication seule : pas d'offre Premium « apparence »
const PREMIUM = { premium: true, premiumUntil: FUTURE };
// Texte « visible » et attributs : sans les adresses (l'adresse d'un site hébergé ici contient forcément le nom de domaine), sans scripts ni styles.
const clean = (html) => String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/https?:\/\/[^\s"'<>)\\]+/g, ' ');
const BRAND = /coeurnoh|cœurnoh|coeur noh/i;
const PLATFORM_FILES = /og-image\.jpg|icon-192-v2|icon-512-v2|logo-coeurnoh|apple-touch-icon\.png/i;

async function pages(extra) {
  const { h } = loadServer(seed(extra));
  const base = '/s/chez-paul';
  const list = [
    ['accueil', await call(h, { query: { slug: 'chez-paul' } })],
    ['service', await call(h, { query: { slug: 'chez-paul', detail: 'service', item: 'poulet-moambe' } })],
    ['article', await call(h, { query: { slug: 'chez-paul', detail: 'article', item: 'notre-histoire' } })]
  ];
  return { h, list, base };
}

test('marque blanche : aucune trace de la plateforme dans le site, avec ou sans offre Premium', async () => {
  for (const [label, extra] of [['publication seule', FREE], ['Premium', PREMIUM], ['Premium + logo + couverture', Object.assign({ logoUrl: 'https://exemple.com/logo.png', coverImageUrl: 'https://exemple.com/couverture.jpg' }, PREMIUM)]]) {
    const { list } = await pages(extra);
    const home = list[0][1];
    assert.strictEqual(home.status, 200, label);
    for (const [name, r] of list) {
      assert.strictEqual(r.status, 200, label + ' / ' + name + ' : la page doit exister');
      const txt = clean(r.body);
      assert.ok(!BRAND.test(txt), label + ' / ' + name + ' : « ' + (txt.match(/.{0,60}coeurnoh.{0,60}/i) || [''])[0].replace(/\s+/g, ' ') + ' »');
      assert.ok(!PLATFORM_FILES.test(r.body), label + ' / ' + name + ' : image de la plateforme');
      assert.ok(!/pro-badge|class="back-btn"|utm_source=mini-site|Créé avec|Crée ton propre/i.test(r.body), label + ' / ' + name + ' : badge, retour ou lien de la plateforme');
    }
    const t = (home.body.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    assert.ok(t.startsWith('Chez Paul') && !BRAND.test(t), 'titre : ' + t);
    assert.match(home.body, /<meta property="og:image" content="[^"]+"/, label + ' : une image de partage existe');
    assert.match(home.body, /<link rel="icon"[^>]*site-icon-192\.png|<link rel="icon" href="https:\/\/exemple\.com\/logo\.png"/, label + ' : l’icône est celle du site');
    assert.match(home.body, /© \d{4} Chez Paul<\/p>/, label + ' : le pied de page ne cite que le nom du site');
  }
});

test('marque blanche : sans photo ni logo, l’image de partage est l’icône du site (jamais celle de la plateforme)', async () => {
  const { list } = await pages(FREE);
  const og = (list[0][1].body.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || '';
  assert.match(og, /\/s\/chez-paul\/site-icon-512\.png\?v=[0-9a-f]{8}$/);
  assert.match(list[0][1].body, /<meta name="twitter:card" content="summary">/, 'icône carrée : petite carte, pas une grande image étirée');
  const withCover = await pages(Object.assign({ coverImageUrl: 'https://exemple.com/couverture.jpg' }, FREE));
  assert.match(withCover.list[0][1].body, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(withCover.list[0][1].body, /og:image" content="https:\/\/exemple\.com\/couverture\.jpg"/);
});

test('marque blanche : mentions légales du site sans la plateforme', async () => {
  const { list } = await pages(FREE);
  const body = list[0][1].body;
  const dlg = body.slice(body.indexOf('id="lg-privacy"'), body.indexOf('id="lg-privacy"') + 6000);
  assert.ok(dlg.length > 500 && /Confidentialité|Conditions/.test(body));
  assert.ok(!BRAND.test(clean(dlg)), 'aucune mention de la plateforme dans les textes légaux');
});

test('marque blanche : l’aperçu dans l’éditeur garde son bouton retour, mais sans marque', async () => {
  const { h } = loadServer({});
  const r = await call(h, { method: 'POST', body: { site: SITE(FREE), slug: 'chez-paul' } });
  assert.strictEqual(r.status, 200);
  assert.match(r.body, /class="back-btn"/, 'le retour à l’éditeur existe dans l’aperçu');
  assert.ok(!BRAND.test(clean(r.body)));
  const live = await call(loadServer(seed(FREE)).h, { query: { slug: 'chez-paul' } });
  assert.ok(!/class="back-btn"/.test(live.body), 'les visiteurs n’ont jamais de bouton vers l’application');
});

test('marque blanche : page « introuvable » et page « revient dans un instant » sans logo ni lien de la plateforme', async () => {
  const { h } = loadServer(seed(FREE));
  for (const q of [{ slug: 'inconnu-total' }, { slug: 'x' }]) {
    const r = await call(h, { query: q });
    assert.strictEqual(r.status, 404);
    assert.ok(!BRAND.test(r.body) && !/<a |<img /i.test(r.body), 'page neutre : ' + JSON.stringify(q));
  }
  const unpublished = await call(loadServer(seed({ status: 'draft' })).h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(unpublished.status, 404); assert.ok(!BRAND.test(unpublished.body));
  const noPack = await call(loadServer(seed({ premium: false })).h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(noPack.status, 404, 'sans offre de publication, le site reste privé'); assert.ok(!BRAND.test(noPack.body));
  const down = await call(loadServer(seed(FREE), { fail: 'mini_sites' }).h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(down.status, 503, 'panne passagère : 503 (le site garde sa place dans Google), pas 404');
  assert.ok(!BRAND.test(down.body) && !/<a /i.test(down.body) && down.headers['Retry-After']);
});

test('marque blanche : l’éditeur ne vend plus « retirer la mention » (elle n’existe plus pour personne)', () => {
  const fs = require('fs');
  const path = require('path');
  const sc = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  assert.ok(!/site_feature_no_branding|site_hide_branding_label|ss-hide-branding/.test(sc), 'ni ligne d’avantage, ni interrupteur');
  assert.ok(!/site_made_with_prefix/.test(sc), 'ni bloc « Créé avec » dans l’application');
});

// ---- Apparence « vrai site » : titres naturels et barre d'actions mobile ----
test('site pro : titre « À propos de … » et formulaire de contact adapté au métier', async () => {
  const r = await call(loadServer(seed(Object.assign({ aboutText: 'Une cuisine de famille.' }, FREE))).h, { query: { slug: 'chez-paul' } });
  assert.match(r.body, /<h2>À propos de Chez Paul<\/h2>/);
  assert.match(r.body, /<h2>Une question ou une réservation \?<\/h2>/);
  assert.ok(!/Parlons de votre projet/.test(r.body), 'un restaurant ne parle pas de « projet »');
  const ent = await call(loadServer(seed(Object.assign({ siteType: 'entreprise' }, FREE))).h, { query: { slug: 'chez-paul' } });
  assert.match(ent.body, /<h2>Parlons de votre projet<\/h2>/);
});

test('site pro : la barre « Appeler / WhatsApp / Itinéraire » suit l’option, seulement avec l’offre apparence et de vraies actions', async () => {
  const on = { proOptions: { stickyBar: true }, address: 'Avenue de la Paix, Gombe' };
  const prem = await call(loadServer(seed(Object.assign({}, on, PREMIUM))).h, { query: { slug: 'chez-paul' } });
  assert.match(prem.body, /<nav class="mbar"/);
  assert.match(prem.body, /<body class="[^"]*has-mbar/);
  assert.match(prem.body, /href="tel:\+243810000000"/);
  assert.match(prem.body, /google\.com\/maps\/search/);
  assert.ok(!BRAND.test(clean(prem.body)));
  const off = await call(loadServer(seed(Object.assign({}, PREMIUM))).h, { query: { slug: 'chez-paul' } });
  assert.ok(!/class="mbar"/.test(off.body), 'désactivée par défaut');
  const free = await call(loadServer(seed(Object.assign({}, on, FREE))).h, { query: { slug: 'chez-paul' } });
  assert.ok(!/class="mbar"/.test(free.body), 'réservée à l’offre apparence');
  const noAction = await call(loadServer(seed(Object.assign({ contactPhone: '', contactWhatsapp: '', contactEmail: 'a@b.cd', proOptions: { stickyBar: true } }, PREMIUM))).h, { query: { slug: 'chez-paul' } });
  assert.ok(!/class="mbar"/.test(noAction.body), 'rien à proposer : pas de barre vide');
});
