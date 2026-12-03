// Vitrine & médias : galerie publique pour Google Images / Vidéos, plan du site média, pages de partage, panneau d'accueil, onglet admin.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const VID = 'https://res.cloudinary.com/aqe4fxh4/video/upload/v1700000000/vitrine/clip.mp4';
const IMG = 'https://res.cloudinary.com/aqe4fxh4/image/upload/v1700000001/vitrine/photo.jpg';
const MEDIA = {
  on: true, interval: 5,
  items: [
    { id: 'ab12cd34', url: VID, title: 'Découvrir l’Académie & ses cours', desc: 'Une <b>vidéo</b> courte & claire pour apprendre.', gallery: true, home: true, dur: 75.4, w: 1280, h: 720, at: '2026-11-20T10:00:00Z', link: '/services' },
    { id: 'zz99zz99', url: IMG, title: 'Application sur deux téléphones', desc: 'Le menu et les services.', alt: 'Deux téléphones', gallery: true, home: false, w: 1200, h: 900, at: '2026-11-21T10:00:00Z' },
    { id: 'homeonly', url: IMG, title: 'Seulement accueil', gallery: false, home: true },
    { id: 'evil0001', url: 'https://evil.example/x.jpg', title: 'Pirate', gallery: true },
    { id: 'evil0002', url: 'javascript:alert(1)', title: 'Pirate 2', gallery: true },
    { id: 'BAD', url: IMG, title: 'Mauvais identifiant', gallery: true }
  ]
};
const DOCS = {
  pricing: { media_center: MEDIA },
  publications: {
    p1video1: { status: 'published', mediaType: 'video', title: 'Ma vidéo', description: 'Une vidéo de test', videoUrl: VID, thumbnailUrl: 'https://res.cloudinary.com/aqe4fxh4/video/upload/so_0/v1/vitrine/clip.jpg', createdAt: '2026-11-22T10:00:00Z' },
    p2photo1: { status: 'published', mediaType: 'photo', title: 'Ma photo', description: 'Une photo de test', imageUrl: IMG, createdAt: '2026-11-23T10:00:00Z' },
    p3hidden1: { status: 'removed', mediaType: 'photo', title: 'Retirée', imageUrl: IMG }
  }
};
const origLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'firebase-admin') {
    const col = (c) => {
      const all = () => Object.keys(DOCS[c] || {}).map((id) => ({ id, data: () => DOCS[c][id] }));
      const q = { get: async () => ({ docs: all() }), limit: () => q, where: () => q, orderBy: () => q };
      q.doc = (id) => ({ get: async () => { const d = (DOCS[c] || {})[id]; return { exists: !!d, data: () => d }; } });
      return q;
    };
    return { firestore: () => ({ collection: col }), apps: [] };
  }
  if (request === './_lib/security') return { initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller() {}, enforceRateLimit() {}, cleanText: (v) => String(v || ''), getClientIp: () => '1' };
  if (request === './_lib/push') return { sendPushToUser() {} };
  return origLoad.call(this, request, ...rest);
};
const handler = require('../api/render-site.js');
Module._load = origLoad;
const M = require('../api/_lib/media-seo.js');

async function get(query) {
  const out = { headers: {} };
  const res = { setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; }, end() { out.body = ''; }, json(x) { out.body = JSON.stringify(x); } };
  await handler({ method: 'GET', query, headers: {} }, res);
  return out;
}
const ldOf = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

/* ---------------- nettoyage et sécurité des données ---------------- */
test('médias : seules les adresses https://res.cloudinary.com sont acceptées, le type vient de l’adresse', () => {
  const items = M.sanitizeItems(MEDIA.items);
  assert.deepStrictEqual(items.map((x) => x.id), ['ab12cd34', 'zz99zz99', 'homeonly']);
  assert.strictEqual(items[0].type, 'video');
  assert.strictEqual(items[1].type, 'image');
  // un « type: image » écrit à la main sur une adresse vidéo ne change rien
  assert.strictEqual(M.sanitizeItem({ id: 'abcd1234', url: VID, type: 'image', gallery: true }).type, 'video');
  ['http://res.cloudinary.com/a/image/upload/v1/x.jpg', 'https://res.cloudinary.com.evil.com/a/image/upload/v1/x.jpg', 'https://evil.com/?https://res.cloudinary.com/a/image/upload/v1/x.jpg',
    'https://res.cloudinary.com/a/raw/upload/v1/x.pdf', 'data:image/png;base64,AAAA', '', 'https://res.cloudinary.com/a/image/upload/v1/x.jpg"onerror="1', 'https://res.cloudinary.com/a/image/upload/v1/<x>.jpg']
    .forEach((u) => assert.strictEqual(M.sanitizeItem({ id: 'abcd1234', url: u }), null, u));
});
test('médias : textes nettoyés (balises retirées), longueurs limitées, au plus 60 médias, pas de doublon d’identifiant', () => {
  const it = M.sanitizeItem({ id: 'abcd1234', url: IMG, title: '<script>alert(1)</script>Titre', desc: 'a'.repeat(900), alt: '<img src=x onerror=1>Alt' });
  assert.ok(!/[<>]/.test(it.title + it.alt));
  assert.strictEqual(it.desc.length, 300);
  const many = Array.from({ length: 200 }, (_, i) => ({ id: 'id' + String(i).padStart(4, '0'), url: IMG, gallery: true }));
  assert.strictEqual(M.sanitizeItems(many).length, 60);
  assert.strictEqual(M.sanitizeItems([{ id: 'abcd1234', url: IMG }, { id: 'abcd1234', url: IMG }]).length, 1);
  assert.strictEqual(M.sanitizeConfig({ interval: 999 }).interval, 15);
  assert.strictEqual(M.sanitizeConfig({ interval: 0 }).interval, 5);
  assert.strictEqual(M.sanitizeConfig({ on: false }).on, false);
  assert.strictEqual(M.sanitizeConfig(null).on, true);
});
test('médias : liens des panneaux — chemin du site, https, ou mot-clé ; jamais javascript: ni //', () => {
  assert.strictEqual(M.cleanLink('/services'), '/services');
  assert.strictEqual(M.cleanLink('https://exemple.com/a?b=1'), 'https://exemple.com/a?b=1');
  assert.strictEqual(M.cleanLink('register'), 'register');
  ['javascript:alert(1)', '//evil.com', 'http://exemple.com', 'data:text/html,x', ' vbscript:x', 'https://exemple.com"><script>', '/a b'].forEach((l) => assert.strictEqual(M.cleanLink(l), '', l));
});
test('médias : adresses dérivées — affiche de la vidéo, version légère de la photo, aperçu 1200x630', () => {
  assert.strictEqual(M.videoPoster(VID, 1200), 'https://res.cloudinary.com/aqe4fxh4/video/upload/so_0,f_jpg,q_auto,w_1200/v1700000000/vitrine/clip.jpg');
  assert.strictEqual(M.imageVariant(IMG, 'c_limit,w_600'), 'https://res.cloudinary.com/aqe4fxh4/image/upload/c_limit,w_600/v1700000001/vitrine/photo.jpg');
  // déjà transformée : on ne double pas la transformation
  const tf = 'https://res.cloudinary.com/aqe4fxh4/image/upload/c_fill,w_10/v1/x.jpg';
  assert.strictEqual(M.imageVariant(tf, 'w_5'), tf);
  assert.match(M.ogImageOf(M.sanitizeItem(MEDIA.items[1])), /c_fill,w_1200,h_630,f_jpg/);
  assert.match(M.ogImageOf(M.sanitizeItem(MEDIA.items[0])), /\/video\/upload\/so_0,c_fill,w_1200,h_630,f_jpg,q_auto\/v1700000000\/vitrine\/clip\.jpg$/);
  assert.strictEqual(M.isoDuration(75), 'PT1M15S'); assert.strictEqual(M.isoDuration(3600), 'PT1H'); assert.strictEqual(M.isoDuration(5), 'PT5S');
});
test('médias : adresse de page = identifiant + titre sans accent ; l’identifiant se relit', () => {
  const it = M.sanitizeItem(MEDIA.items[0]);
  assert.strictEqual(M.itemPath(it), '/galerie/ab12cd34-decouvrir-l-academie-ses-cours');
  assert.strictEqual(M.parseItemParam('ab12cd34-decouvrir-l-academie-ses-cours'), 'ab12cd34');
  assert.strictEqual(M.parseItemParam('ab12cd34'), 'ab12cd34');
  ['../etc/passwd', 'AB', '', 'a/b', 'x'.repeat(40)].forEach((p) => assert.strictEqual(M.parseItemParam(p), '', p));
});

/* ---------------- pages et plan du site ---------------- */
test('galerie : page publique indexable, médias de la galerie seulement, données structurées valides', async () => {
  const r = await get({ media: 'gallery' });
  assert.strictEqual(r.status, 200);
  assert.match(r.headers['Content-Type'], /text\/html/);
  assert.match(r.body, /<link rel="canonical" href="https:\/\/coeurnohuniverse\.com\/galerie">/);
  assert.match(r.body, /name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"/);
  assert.ok(r.body.includes('/galerie/ab12cd34-decouvrir-l-academie-ses-cours'));
  assert.ok(r.body.includes('/galerie/zz99zz99-application-sur-deux-telephones'));
  assert.ok(!r.body.includes('homeonly') && !r.body.includes('evil.example') && !r.body.includes('javascript:') && !r.body.includes('Pirate'));
  assert.ok(!r.body.includes('<b>vidéo</b>'), 'les balises des descriptions sont retirées');
  assert.match(r.body, /<img src="[^"]+" width="600" height="450"[^>]* alt="Application sur deux téléphones|alt="Deux téléphones"/);
  const [page, crumbs] = ldOf(r.body)[0];
  assert.strictEqual(page['@type'], 'CollectionPage');
  assert.strictEqual(page.mainEntity.numberOfItems, 2);
  assert.strictEqual(crumbs['@type'], 'BreadcrumbList');
  assert.ok(!r.body.includes('hreflang'), 'page en français seulement : pas de hreflang');
});
test('galerie : page d’un média photo — ImageObject, Open Graph, image lisible par Google', async () => {
  const r = await get({ media: 'item', id: 'zz99zz99-application-sur-deux-telephones' });
  assert.strictEqual(r.status, 200);
  const [o, crumbs] = ldOf(r.body)[0];
  assert.strictEqual(o['@type'], 'ImageObject');
  assert.strictEqual(o.contentUrl, IMG);
  assert.ok(o.thumbnailUrl.startsWith('https://res.cloudinary.com/'));
  assert.strictEqual(o.width, 1200); assert.strictEqual(o.height, 900);
  assert.strictEqual(o.uploadDate, '2026-11-21T10:00:00.000Z');
  assert.strictEqual(crumbs.itemListElement.length, 3);
  assert.match(r.body, /property="og:image" content="https:\/\/res\.cloudinary\.com\/aqe4fxh4\/image\/upload\/c_fill,w_1200,h_630,f_jpg/);
  assert.match(r.body, /<img src="[^"]*" width="1200" height="900" alt="Deux téléphones"/);
  assert.match(r.body, /<link rel="canonical" href="https:\/\/coeurnohuniverse\.com\/galerie\/zz99zz99-application-sur-deux-telephones">/);
});
test('galerie : page d’une vidéo — VideoObject (durée, miniature, date), og:video, lecteur sans lecture automatique', async () => {
  const r = await get({ media: 'item', id: 'ab12cd34-decouvrir-l-academie-ses-cours' });
  assert.strictEqual(r.status, 200);
  const [o] = ldOf(r.body)[0];
  assert.strictEqual(o['@type'], 'VideoObject');
  assert.strictEqual(o.duration, 'PT1M15S');
  assert.strictEqual(o.contentUrl, VID);
  assert.match(o.thumbnailUrl, /\/video\/upload\/so_0,f_jpg,q_auto,w_640\/v1700000000\/vitrine\/clip\.jpg$/);
  assert.match(r.body, /property="og:type" content="video\.other"/);
  assert.match(r.body, /property="og:video" content="https:\/\/res\.cloudinary\.com\/aqe4fxh4\/video\/upload\/v1700000000\/vitrine\/clip\.mp4"/);
  assert.match(r.body, /<video controls playsinline preload="metadata" poster="/);
  assert.ok(!/<video[^>]*autoplay/.test(r.body));
  assert.ok(!r.body.includes('<b>vidéo</b>'));
});
test('galerie : mauvais titre dans l’adresse => redirection 301 vers l’adresse officielle ; inconnu, caché ou piraté => 404', async () => {
  const r = await get({ media: 'item', id: 'ab12cd34-un-autre-titre' });
  assert.strictEqual(r.status, 301);
  assert.strictEqual(r.headers.Location, '/galerie/ab12cd34-decouvrir-l-academie-ses-cours');
  for (const id of ['homeonly', 'evil0001', 'evil0002', 'nexistepas', '..%2f..%2fetc', 'BAD']) assert.strictEqual((await get({ media: 'item', id })).status, 404, id);
});
test('plan du site média : espaces de noms image et vidéo, échappement XML, médias de la galerie + publications', async () => {
  const r = await get({ media: 'sitemap' });
  assert.strictEqual(r.status, 200);
  assert.match(r.headers['Content-Type'], /application\/xml/);
  assert.match(r.body, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.match(r.body, /xmlns:video="http:\/\/www\.google\.com\/schemas\/sitemap-video\/1\.1"/);
  assert.match(r.body, /<video:duration>75<\/video:duration>/);
  assert.match(r.body, /<video:content_loc>https:\/\/res\.cloudinary\.com\/aqe4fxh4\/video\/upload\/v1700000000\/vitrine\/clip\.mp4<\/video:content_loc>/);
  assert.match(r.body, /<video:title>Découvrir l’Académie &amp; ses cours<\/video:title>/);
  assert.match(r.body, /<image:loc>https:\/\/res\.cloudinary\.com\/aqe4fxh4\/image\/upload\/v1700000001\/vitrine\/photo\.jpg<\/image:loc>/);
  assert.ok(r.body.includes('https://coeurnohuniverse.com/p/pub/p1video1') && r.body.includes('https://coeurnohuniverse.com/p/pub/p2photo1'), 'publications publiées incluses');
  assert.ok(!r.body.includes('p3hidden1') && !r.body.includes('evil.example') && !r.body.includes('homeonly'));
  assert.ok(!/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(r.body), 'aucun & non échappé');
  assert.ok((r.body.match(/<url>/g) || []).length <= 50000);
});
test('plan du site : l’index des plans (sitemap-sites.xml) annonce sitemap-media.xml, robots.txt aussi, et les adresses existent dans vercel.json', async () => {
  const idx = await get({ sitemap: '1' });
  assert.ok(idx.body.includes('https://coeurnohuniverse.com/sitemap-media.xml'));
  assert.match(read('robots.txt'), /Sitemap: https:\/\/coeurnohuniverse\.com\/sitemap-media\.xml/);
  assert.match(read('sitemap.xml'), /<loc>https:\/\/coeurnohuniverse\.com\/galerie<\/loc>/);
  const v = JSON.parse(read('vercel.json'));
  const dest = (src) => (v.rewrites.find((x) => x.source === src) || {}).destination;
  assert.strictEqual(dest('/galerie'), '/api/render-site?media=gallery');
  assert.strictEqual(dest('/galerie/:id'), '/api/render-site?media=item&id=:id');
  assert.strictEqual(dest('/sitemap-media.xml'), '/api/render-site?media=sitemap');
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length, 12, 'toujours 12 fonctions Vercel');
});
test('partage des publications : vidéo => VideoObject + og:video + lecteur ; photo sans prix => ImageObject', async () => {
  const v = await get({ share: 'pub', id: 'p1video1' });
  assert.strictEqual(v.status, 200);
  const lv = ldOf(v.body)[0];
  assert.strictEqual(lv['@type'], 'VideoObject');
  assert.strictEqual(lv.contentUrl, VID);
  assert.ok(lv.uploadDate && lv.thumbnailUrl);
  assert.match(v.body, /property="og:video" content="https:\/\/res\.cloudinary\.com/);
  assert.match(v.body, /<video class="cover" controls playsinline preload="none"/);
  const p = await get({ share: 'pub', id: 'p2photo1' });
  assert.strictEqual(ldOf(p.body)[0]['@type'], 'ImageObject');
  assert.match(p.body, /<img class="cover" src="[^"]+" alt="Ma photo">/);
});

/* ---------------- panneau d'accueil (navigateur) ---------------- */
function loadBillboard() {
  const ctx = { console, setTimeout, clearTimeout, Promise, Date, Math, JSON, Object, Array, String, Number, RegExp };
  ctx.window = ctx;
  ctx.document = { readyState: 'complete', querySelector: () => null, getElementById: () => null, addEventListener() {}, head: {}, createElement: () => ({}) };
  ctx.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  vm.createContext(ctx);
  vm.runInContext(read('billboard.js'), ctx, { filename: 'billboard.js' });
  return ctx.CNBillboard;
}
test('panneau d’accueil : le navigateur applique les mêmes règles que le serveur (adresses, liens, 5 photos + 5 vidéos, accueil seulement)', () => {
  const B = loadBillboard();
  const cfg = B.clean(MEDIA);
  assert.deepStrictEqual(Array.from(cfg.items, (x) => x.url), [VID, IMG], 'seulement home:true et adresses sûres');
  assert.strictEqual(cfg.items[0].type, 'video');
  assert.strictEqual(cfg.items[0].link, '/services');
  assert.strictEqual(B.okLink('javascript:alert(1)'), '');
  assert.strictEqual(B.okLink('//evil.com'), '');
  assert.strictEqual(B.okLink('register'), 'register');
  const nine = { items: Array.from({ length: 12 }, (_, i) => ({ id: 'id' + i + 'abc', url: IMG, home: true })) };
  assert.strictEqual(B.clean(nine).items.length, 5, 'règle des 5 + 5 : 12 photos → 5');
  assert.strictEqual(B.clean(nine).photos.length, 5); assert.strictEqual(B.clean(nine).videos.length, 0);
  assert.strictEqual(B.clean({ on: false, items: [] }).on, false);
  assert.strictEqual(B.clean(null).items.length, 0);
  assert.ok(!/[<>]/.test(B.clean({ items: [{ id: 'abcd1234', url: IMG, home: true, title: '<img src=x onerror=1>Salut' }] }).items[0].title));
  assert.strictEqual(B.posterOf(VID), 'https://res.cloudinary.com/aqe4fxh4/video/upload/so_0,f_jpg,q_auto,w_900/v1700000000/vitrine/clip.jpg');
  assert.strictEqual(B.posterOf(IMG), '');
});
test('panneau d’accueil : textes posés avec textContent, liens externes sécurisés, jamais de lecture automatique avec son, pause possible', () => {
  const src = read('billboard.js');
  assert.ok(!/\.innerHTML\s*=\s*(?!svgIcon|ART|'<svg)/.test(src.replace(/w\.innerHTML = ART;|b\.innerHTML = svgIcon\(kind\);|\.innerHTML = svgIcon\([^)]*\);/g, '')), 'innerHTML seulement pour les icônes fixes');
  assert.match(src, /c\.appendChild\(b\)/); assert.match(src, /b\.textContent = it\.title/);
  assert.match(src, /rel = 'noopener noreferrer'/);
  assert.match(src, /m\.muted = true/); assert.match(src, /m\.loop = true/); assert.match(src, /playsinline/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /IntersectionObserver/); assert.match(src, /visibilitychange/);
  assert.match(src, /cnb-pp/, 'bouton pause');
  assert.ok(!/gradient|[\u{1F300}-\u{1FAFF}]/u.test(src), 'pas de dégradé, pas d’emoji');
  assert.match(src, /cnb-fb/, 'illustration de secours quand l’image d’origine est introuvable');
  assert.match(read('stability.js'), /\['data-cn-bb', 'billboard\.js\?v=/);
  assert.ok(fs.existsSync(path.join(root, 'billboard.js')));
});

/* ---------------- onglet admin ---------------- */
test('admin : onglet « Vitrine & médias » déclaré, hook, bloc HTML et script ; admin-icons.js intact ; envoi renvoie largeur, hauteur, durée', () => {
  const a = read('admin.js'), h = read('admin.html');
  assert.match(a, /id: "media", label: "Vitrine & médias"/);
  assert.match(a, /if \(tab === 'media' && window\.loadMediaAdmin\) window\.loadMediaAdmin\(\);/);
  assert.match(h, /id="admin-tab-media"/); assert.match(h, /id="cnm-root"/);
  assert.match(h, /<script src="admin-media\.js\?v=\d+"><\/script>/);
  assert.match(a, /width: Number\(data\.width\) \|\| 0, height: Number\(data\.height\) \|\| 0, duration: Number\(data\.duration\) \|\| 0/);
  const m = read('admin-media.js');
  assert.match(m, /db\.collection\('pricing'\)\.doc\(DOC\)\.set\(data\)/);
  assert.match(m, /DOC = 'media_center'/);
  assert.match(m, /permission-denied/);
  assert.ok(!/gradient/i.test(m));
  assert.ok(!/admin-media/.test(read('admin-icons.js')));
});
test('admin : le module s’enregistre, ajoute un média (titre obligatoire pour la galerie), réordonne, retire — avec une base simulée', async () => {
  const written = [];
  const dom = {};
  const el = (id) => dom[id] || (dom[id] = { id, style: {}, value: '', checked: true, files: [], hidden: false, className: '', textContent: '', firstChild: { style: {} }, innerHTML: '', addEventListener() {}, setAttribute() {}, getAttribute: () => null, closest: () => null, contains: () => true, appendChild() {}, querySelector: () => null, querySelectorAll: () => [] });
  // Les minuteurs longs du module (envoi aux moteurs de recherche après 130 s) ne doivent pas garder le test ouvert.
  const quickTimeout = (f, ms) => { const t = setTimeout(f, ms); if (t && t.unref) t.unref(); return t; };
  const ctx = { console, setTimeout: quickTimeout, clearTimeout, Promise, Date, Math, JSON, Object, Array, String, Number, RegExp, navigator: {} };
  ctx.window = ctx;
  ctx.confirm = () => true; ctx.window.confirm = ctx.confirm;
  const rootEl = el('cnm-root');
  rootEl.querySelector = (sel) => (sel[0] === '#' ? el(sel.slice(1)) : null);
  ctx.document = { getElementById: (id) => (id === 'admin-tab-media' ? { querySelector: () => rootEl, appendChild() {} } : id === 'cnm-style' ? null : null), createElement: () => el('x' + Math.random()), head: { appendChild() {} } };
  ctx.db = { collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ on: true, interval: 8, items: [{ id: 'ab12cd34', url: IMG, title: 'Déjà là', gallery: true, home: true }, { id: 'bad', url: 'https://evil.example/x.jpg' }] }) }), set: async (d) => { written.push(d); } }) }) };
  ctx.auth = { currentUser: { uid: 'admin1' } };
  ctx.uploadFileToStorage = async () => ({ url: VID, width: 1280, height: 720, duration: 30.2 });
  vm.createContext(ctx);
  vm.runInContext(read('admin-media.js'), ctx, { filename: 'admin-media.js' });
  assert.strictEqual(typeof ctx.loadMediaAdmin, 'function');
  await ctx.loadMediaAdmin();
  assert.match(rootEl.innerHTML, /Panneau de la page d’accueil/);
  assert.match(rootEl.innerHTML, /Déjà là/);
  assert.ok(!rootEl.innerHTML.includes('evil.example'), 'adresse étrangère ignorée à la lecture');
  assert.match(rootEl.innerHTML, /value="8" selected/);
  // ajout : photo/vidéo choisie, titre manquant => refus
  el('cnm-file').files = [{ type: 'video/mp4', size: 1000 }];
  el('cnm-title').value = '';
  el('cnm-gal').checked = true; el('cnm-home').checked = true;
  await el('cnm-add').onclick();
  assert.strictEqual(written.length, 0, 'rien d’enregistré sans titre');
  assert.match(el('cnm-msg').textContent, /titre/i);
  // avec un titre
  el('cnm-title').value = 'Ma nouvelle vidéo'; el('cnm-desc').value = 'Description';
  await el('cnm-add').onclick();
  assert.strictEqual(written.length, 1);
  const saved = written[0];
  assert.strictEqual(saved.items.length, 2);
  assert.strictEqual(saved.items[0].url, VID);
  assert.strictEqual(saved.items[0].dur, 30);
  assert.strictEqual(saved.items[0].gallery, true); assert.strictEqual(saved.items[0].home, true);
  assert.match(saved.items[0].id, /^[a-z0-9]{8}$/);
  assert.strictEqual(saved.updatedBy, 'admin1');
  assert.ok(saved.items.every((x) => Object.values(x).every((v) => v !== undefined)), 'Firestore refuse undefined');
  // les données enregistrées sont acceptées telles quelles par le serveur
  assert.strictEqual(M.sanitizeItems(saved.items).length, 2);
});
