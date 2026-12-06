// Référencement (Google, Bing…) : titre ≈ 60 caractères, description 110–160, une seule balise h1, adresse officielle, données structurées lisibles,
// mots-clés, pages de services / guide / accueil / pages légales / mini-sites. Ces tests empêchent qu'une page redevienne « coupée » ou « vide » dans Google.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const origLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'firebase-admin') return { firestore: () => ({}) };
  if (request === './_lib/security') return { initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller() {}, enforceRateLimit() {}, cleanText: (v) => String(v || ''), getClientIp: () => '1' };
  if (request === './_lib/push') return { sendPushToUser() {} };
  return origLoad.call(this, request, ...rest);
};
const handler = require('../api/render-site.js');
Module._load = origLoad;
const P = require('../api/_lib/public-pages');
const G = require('../api/_lib/guide-data');

const dec = (x) => String(x).replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const head = (html) => ({
  title: dec((/<title>([^<]*)<\/title>/.exec(html) || [])[1] || ''),
  desc: dec((/<meta name="description" content="([^"]*)"/.exec(html) || [])[1] || ''),
  canonical: (/<link rel="canonical" href="([^"]*)"/.exec(html) || [])[1] || '',
  h1: (html.match(/<h1[\s>]/g) || []).length,
  ogTitle: dec((/<meta property="og:title" content="([^"]*)"/.exec(html) || [])[1] || ''),
  ogDesc: dec((/<meta property="og:description" content="([^"]*)"/.exec(html) || [])[1] || ''),
  keywords: dec((/<meta name="keywords" content="([^"]*)"/.exec(html) || [])[1] || ''),
  ld: (html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g) || []).map((x) => x.replace(/<script[^>]*>|<\/script>/g, ''))
});
async function get(query) {
  const out = { headers: {} };
  const res = { setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; return this; }, json(x) { out.body = JSON.stringify(x); return this; }, end() {} };
  await handler({ method: 'GET', query, headers: {} }, res);
  return out;
}

test('titres : raccourcis proprement (marque d’abord abandonnée, jamais au milieu d’un mot)', () => {
  assert.strictEqual(P.clampTitle('Court — Coeurnoh Universe'), 'Court — Coeurnoh Universe');
  assert.strictEqual(P.clampTitle('Recharger mon portefeuille — Guide d’utilisation · Coeurnoh Universe'), 'Recharger mon portefeuille — Guide d’utilisation | Coeurnoh');
  const long = P.clampTitle('Un très long titre : avec un sous-titre qui dépasse largement la limite — Coeurnoh Universe');
  assert.ok(long.length <= 60, long);
  assert.doesNotMatch(long, /\s$|[,;:—|·-]$/);
  assert.strictEqual(P.clampTitle('A'.repeat(40) + ' ' + 'B'.repeat(40)).length <= 60, true);
  assert.strictEqual(P.clampTitle('  Espaces   multiples  '), 'Espaces multiples');
  assert.strictEqual(P.clampTitle(null), '');
  assert.strictEqual(P.clampTitle('X'.repeat(70) + ' — Coeurnoh Universe', 80).startsWith('X'), true);
});

test('descriptions : 160 caractères au plus, fin de phrase si possible, sinon dernier mot entier + …', () => {
  assert.strictEqual(P.snippet('Courte phrase.'), 'Courte phrase.');
  const sentences = 'Première phrase assez longue pour compter dans la description affichée par Google. Deuxième phrase qui continue encore un peu plus loin pour dépasser la limite.';
  const a = P.snippet(sentences);
  assert.ok(a.length <= 160 && /\.$/.test(a), a);
  const words = 'mot '.repeat(80).trim();
  const b = P.snippet(words);
  assert.ok(b.length <= 160 && /…$/.test(b) && !/mo…$/.test(b), b);
  assert.strictEqual(P.snippet(undefined), '');
  assert.ok(P.snippet('x'.repeat(500)).length <= 160);
});

test('guide : les 75 pages (5 langues × hub + 14 sujets) ont un bon titre, une bonne description et une adresse officielle', () => {
  const titles = new Set(), descs = new Set();
  let n = 0;
  P.LANGS.forEach((l) => {
    ['', ...G.order.map((id) => Object.keys(P.ID_BY_SLUG).find((s) => P.ID_BY_SLUG[s] === id))].forEach((slug) => {
      const out = P.renderGuide(l, slug, '');
      const h = head(out.html), where = l + '/' + (slug || 'hub');
      n++;
      assert.ok(h.title.length >= 20 && h.title.length <= 60, `titre ${h.title.length} : ${where} ${h.title}`);
      assert.ok(h.desc.length >= 110 && h.desc.length <= 160, `description ${h.desc.length} : ${where}`);
      assert.strictEqual(h.h1, 1, 'une seule balise h1 : ' + where);
      assert.match(h.canonical, /^https:\/\/coeurnohuniverse\.com\//);
      assert.ok(h.ogTitle && h.ogDesc, 'Open Graph : ' + where);
      assert.strictEqual((out.html.match(/rel="alternate" hreflang=/g) || []).length, 6, 'hreflang 5 langues + x-default : ' + where);
      assert.match(out.html, new RegExp('<html lang="' + l + '"'));
      h.ld.forEach((j) => { assert.doesNotThrow(() => JSON.parse(j), 'JSON-LD lisible : ' + where); });
      titles.add(l + h.title); descs.add(l + h.desc);
    });
  });
  assert.strictEqual(n, 75);
  assert.strictEqual(titles.size, 75, 'chaque titre est unique');
  assert.strictEqual(descs.size, 75, 'chaque description est unique');
});

test('services : 17 pages + hub + aide — titre ≤ 60 avec le mot-clé en premier, description 120–160, mots-clés, données structurées', async () => {
  const sm = read('sitemap.xml');
  const slugs = [...sm.matchAll(/<loc>https:\/\/coeurnohuniverse\.com\/services\/([a-z0-9-]+)<\/loc>/g)].map((m) => m[1]);
  assert.strictEqual(slugs.length, 17, 'les 17 pages de services sont dans le plan du site');
  const seen = { t: new Set(), d: new Set() };
  for (const slug of ['index', 'aide', ...slugs]) {
    const r = await get({ landing: slug });
    assert.strictEqual(r.status, 200, slug);
    const h = head(r.body);
    assert.ok(h.title.length >= 25 && h.title.length <= 60, `titre ${h.title.length} : ${slug} « ${h.title} »`);
    assert.ok(h.desc.length >= 110 && h.desc.length <= 160, `description ${h.desc.length} : ${slug}`);
    assert.strictEqual(h.h1, 1, 'h1 : ' + slug);
    assert.ok(h.keywords.split(',').length >= 5, 'mots-clés : ' + slug);
    assert.match(h.title, /Coeurnoh/, 'la marque est présente : ' + slug);
    const path_ = slug === 'index' ? '/services' : slug === 'aide' ? '/aide' : '/services/' + slug;
    assert.strictEqual(h.canonical, 'https://coeurnohuniverse.com' + path_);
    const graph = h.ld.map((j) => JSON.parse(j))[0]['@graph'];
    assert.ok(graph.some((x) => x['@type'] === 'BreadcrumbList'), 'fil d’Ariane : ' + slug);
    const page = graph.find((x) => x.name);
    assert.strictEqual(page.description, h.desc, 'même description dans la page et dans les données structurées : ' + slug);
    seen.t.add(h.title); seen.d.add(h.desc);
  }
  assert.strictEqual(seen.t.size, 19); assert.strictEqual(seen.d.size, 19);
});

test('services : le mot-clé principal ouvre le titre (réseaux sociaux, boutique, site web, factures, emploi, immobilier…)', async () => {
  const want = { 'croissance-reseaux-sociaux': /^Booster TikTok/, 'boutique-en-ligne': /^Boutique en ligne/, 'creer-un-site-web': /^Créer un site web gratuit/, 'factures-et-recus': /^Facture et reçu/, 'emploi-et-freelance': /^Offres d’emploi/, immobilier: /^Immobilier/, 'billetterie-evenements': /^Billetterie/, 'outils-gratuits': /^Outils gratuits/ };
  for (const slug of Object.keys(want)) {
    const h = head((await get({ landing: slug })).body);
    assert.match(h.title, want[slug], slug + ' : ' + h.title);
  }
});

test('accueil : titre, description, Open Graph et Twitter identiques et aux bonnes longueurs', () => {
  const html = read('index.html');
  const h = head(html);
  const tw = (n) => dec((new RegExp('<meta name="twitter:' + n + '" content="([^"]*)"').exec(html) || [])[1] || '');
  assert.ok(h.title.length >= 30 && h.title.length <= 60, h.title);
  assert.ok(h.desc.length >= 110 && h.desc.length <= 160, String(h.desc.length));
  assert.strictEqual(h.ogTitle, h.title); assert.strictEqual(h.ogDesc, h.desc);
  assert.strictEqual(tw('title'), h.title); assert.strictEqual(tw('description'), h.desc);
  assert.strictEqual(h.canonical, 'https://coeurnohuniverse.com/');
  assert.match(h.title, /^Coeurnoh Universe/); assert.match(h.desc, /Mobile Money/);
  ['coeurnoh universe', 'booster tiktok', 'boutique en ligne rdc', 'créer un site web gratuit', 'application congolaise'].forEach((k) => assert.ok(h.keywords.includes(k), k));
  h.ld.forEach((j) => assert.doesNotThrow(() => JSON.parse(j)));
  const types = JSON.parse(h.ld[0])['@graph'].map((x) => x['@type']);
  ['Organization', 'WebSite', 'FAQPage', 'WebApplication'].forEach((t) => assert.ok(types.includes(t), t));
  assert.match(html, /<html lang="fr">/);
});

test('pages légales : chacune a son titre, sa description et ne déclare plus l’adresse « /about » pour toutes', () => {
  const html = read('legal.html');
  assert.doesNotMatch(html, /<link rel="canonical"[^>]*cn-canonical/, 'pas d’adresse officielle figée dans le fichier brut');
  assert.doesNotMatch(html, /<meta property="og:url"/, 'pas d’og:url figé');
  const seen = new Set();
  ['about', 'terms', 'privacy', 'refund', 'contact'].forEach((id) => {
    const m = new RegExp('<section id="' + id + '" data-title="([^"]*)" data-seo-title="([^"]*)" data-seo-desc="([^"]*)">').exec(html);
    assert.ok(m, id);
    const title = dec(m[2]), desc = dec(m[3]);
    assert.ok(title.length >= 25 && title.length <= 60, `${id} titre ${title.length}`);
    assert.ok(desc.length >= 110 && desc.length <= 160, `${id} description ${desc.length}`);
    assert.match(title, /Coeurnoh Universe/);
    seen.add(title); seen.add(desc);
  });
  assert.strictEqual(seen.size, 10);
  assert.match(html, /ensure\('link\[rel="canonical"\]'/);
  assert.match(html, /id="cn-ld"/);
  assert.match(html, /'@type':x==='about'\?'AboutPage':x==='contact'\?'ContactPage':'WebPage'/);
  assert.match(html, /p:not\(\.muted\)/, 'la date de mise à jour n’est plus prise pour la description');
  const m = /<title>([^<]*)<\/title>/.exec(html);
  assert.ok(m[1].length <= 60);
});

test('mini-sites : titre « Nom — activité » et description complétée quand le propriétaire n’a rien écrit', async () => {
  const mk = async (site, premium) => {
    const out = {};
    const res = { setHeader() {}, status(c) { out.status = c; return this; }, send(x) { out.body = x; return this; } };
    await handler({ method: 'POST', body: { site: Object.assign({ slug: 'demo', siteType: 'boutique', template: 'classique', businessName: 'Ma Boutique', services: [{ name: 'Sac', price: '10$' }] }, site), premium: !!premium } }, res);
    return head(out.body);
  };
  const a = await mk({});
  assert.strictEqual(a.title, 'Ma Boutique — Boutique en ligne', 'site sans offre Premium : jamais de marque Coeurnoh dans le titre');
  assert.ok(a.desc.length >= 20 && a.desc.startsWith('Ma Boutique — Boutique en ligne.'), a.desc);
  const p = await mk({}, true);
  assert.strictEqual(p.title, 'Ma Boutique — Boutique en ligne', 'offre Premium : pas de marque Coeurnoh');
  assert.ok(!/Coeurnoh/i.test(a.desc + p.title), 'la description ne cite pas la plateforme non plus');
  const named = await mk({ businessName: 'Entreprise Générale de Construction et de Travaux Publics du Kasaï' });
  assert.ok(named.title.length <= 70, named.title);
  assert.ok(!/Boutique en ligne/.test(named.title), 'le type est ajouté seulement s’il tient dans le titre');
  const own = await mk({ seoTitle: 'Sacs en cuir artisanaux à Kinshasa : livraison rapide partout' }, true);
  assert.strictEqual(own.title, 'Sacs en cuir artisanaux à Kinshasa : livraison rapide partout', 'le titre choisi par le propriétaire n’est jamais modifié');
  const longAbout = 'Nous fabriquons des sacs en cuir à la main depuis dix ans. '.repeat(10);
  const d = await mk({ aboutText: longAbout });
  assert.ok(d.desc.length <= 160 && /[.…]$/.test(d.desc), d.desc);
  const tag = await mk({ tagline: 'Des sacs solides, faits main, livrés partout à Kinshasa et Lubumbashi en 48 heures.' });
  assert.ok(tag.desc.startsWith('Des sacs solides'), tag.desc);
  const mine = await mk({ seoDescription: 'Ma description à moi, rédigée pour Google, qui doit rester exactement telle quelle ici.' });
  assert.strictEqual(mine.desc, 'Ma description à moi, rédigée pour Google, qui doit rester exactement telle quelle ici.');
});

test('plan du site et robots : les pages publiques sont listées, l’administration et l’API sont exclues', () => {
  const robots = read('robots.txt');
  assert.match(robots, /Disallow: \/admin\.html/);
  assert.match(robots, /Disallow: \/api\//);
  ['sitemap.xml', 'sitemap-sites.xml', 'sitemap-media.xml'].forEach((f) => assert.ok(robots.includes('Sitemap: https://coeurnohuniverse.com/' + f), f));
  assert.match(read('admin.html'), /<meta name="robots" content="noindex, nofollow">/);
  const sm = read('sitemap.xml');
  ['/', '/about', '/contact', '/terms', '/privacy', '/refund', '/services', '/aide', '/guide', '/galerie'].forEach((u) => assert.ok(sm.includes('<loc>https://coeurnohuniverse.com' + u + '</loc>'), u));
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.strictEqual(new Set(locs).size, locs.length, 'aucune adresse en double');
  locs.forEach((u) => assert.match(u, /^https:\/\/coeurnohuniverse\.com(\/[^\s?#]*)?$/));
});
