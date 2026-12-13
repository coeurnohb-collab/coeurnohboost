// Sites des utilisateurs : horaires pour Google, page rapide (304, sections différées), impression propre, image cassée.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const helperSrc = read('tests/site-models.test.js');
const a = helperSrc.indexOf('function loadServer'), b = helperSrc.indexOf("const fs = require('fs');", a);
const FUTURE = new Date(Date.now() + 90 * 86400000).toISOString();
const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
const req2 = (m) => require(m.startsWith('../') ? path.join(root, m.slice(3)) : m);
req2.cache = require.cache;
const { loadServer, call } = new Function('require', '__dirname', 'Module', 'FUTURE', 'ADMIN', helperSrc.slice(a, b) + '\nreturn { loadServer, call };')(req2, path.join(root, 'tests'), Module, FUTURE, ADMIN);

const WEEK = [0, 1, 2, 3, 4, 5, 6].map((i) => (i === 6 ? { x: true, o: '08:00', c: '18:00' } : i === 5 ? { x: false, o: '09:00', c: '13:00' } : { x: false, o: '08:00', c: '18:00' }));
const SITE = (extra) => Object.assign({ slug: 'chez-paul', status: 'published', businessName: 'Chez Paul', tagline: 'Cuisine congolaise à Gombe', siteType: 'restaurant', template: 'classique', contactPhone: '+243810000000', contactEmail: 'paul@exemple.com', contactWhatsapp: '+243810000000', services: [{ name: 'Poulet moambé', price: '12$', desc: 'Servi avec du riz.' }], createdAt: '2026-11-01T10:00:00.000Z', featureGrants: { publish: FUTURE } }, extra || {});
const seed = (extra) => ({ mini_sites: { uidA: SITE(extra) } });
const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('page publique : les horaires apparaissent pour Google seulement si le propriétaire les a activés', async () => {
  const graphOf = (html) => ldBlocks(html).map((x) => x['@graph']).filter(Boolean).flat().find((n) => /Business|Restaurant|Service|Organization|Store/.test(String(n['@type'])));
  const on = await call(loadServer(seed({ extras: { hoursOn: true, tz: 2, week: WEEK } })).h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(on.status, 200);
  const org = graphOf(on.body);
  assert.ok(org && Array.isArray(org.openingHoursSpecification), 'horaires présents');
  assert.strictEqual(org.openingHoursSpecification.length, 6, 'dimanche fermé : 6 jours');
  assert.ok(!JSON.stringify(org.openingHoursSpecification).includes('Sunday'));
  assert.strictEqual(org.openingHoursSpecification[0].opens, '08:00');
  const off = await call(loadServer(seed({ extras: { hoursOn: false, week: WEEK } })).h, { query: { slug: 'chez-paul' } });
  assert.ok(!/openingHoursSpecification/.test(off.body), 'pas d’horaires si désactivés');
  assert.ok(!/aggregateRating/.test(on.body), 'jamais de fausse note');
});

test('page publique : ETag, réponse 304 si rien n’a changé, jamais en mode « fresh »', async () => {
  const { h } = loadServer(seed());
  const r1 = await call(h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(r1.status, 200);
  const tag = r1.headers.ETag;
  assert.match(tag, /^W\/"[0-9a-f]{20}"$/);
  const r2 = await call(h, { query: { slug: 'chez-paul' }, headers: { 'user-agent': 'Mozilla/5.0', 'if-none-match': tag } });
  assert.strictEqual(r2.status, 304);
  assert.strictEqual(r2.body, '');
  const r3 = await call(h, { query: { slug: 'chez-paul' }, headers: { 'user-agent': 'Mozilla/5.0', 'if-none-match': 'W/"autre"' } });
  assert.strictEqual(r3.status, 200);
  const r4 = await call(h, { query: { slug: 'chez-paul', fresh: '1' }, headers: { 'user-agent': 'Mozilla/5.0', 'if-none-match': tag } });
  assert.strictEqual(r4.status, 200);
  assert.ok(!r4.headers.ETag, 'pas d’ETag sur la version privée');
  assert.match(r4.headers['Cache-Control'], /no-store/);
});

test('page publique : sections du bas différées, impression propre, image cassée masquée', async () => {
  const r = await call(loadServer(seed()).h, { query: { slug: 'chez-paul' } });
  assert.match(r.body, /#site-sec-faq[^{]*\{content-visibility:auto;contain-intrinsic-size:auto 560px\}/);
  assert.match(r.body, /@media print\{/);
  assert.match(r.body, /\.topbar,\.progress,\.fab,\.mbar/);
  assert.match(r.body, /img\.img-bad\{display:none!important\}/);
  assert.match(r.body, /document\.addEventListener\('error'/);
  // la section « à propos » et « services » (haut de page) ne sont jamais différées
  assert.ok(!/#site-sec-about[^{]*content-visibility/.test(r.body.replace(/#site-sec-(gallery|portfolio)[^{]*\{content-visibility/, '')));
  assert.ok(!/#site-sec-contact,|#site-sec-contact\{content-visibility/.test(r.body));
});

test('page publique : le script en ligne reste du JavaScript valide', async () => {
  const r = await call(loadServer(seed({ extras: { hoursOn: true, week: WEEK } })).h, { query: { slug: 'chez-paul' } });
  const scripts = [...r.body.matchAll(/<script(?![^>]*type=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim());
  assert.ok(scripts.length > 0);
  scripts.forEach((s) => assert.doesNotThrow(() => new Function(s), 'script en ligne invalide'));
});
