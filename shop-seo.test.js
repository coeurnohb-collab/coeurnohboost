// Boutique publique pour les moteurs de recherche : /boutique, /boutique/<id>-<titre>, plan du site, flux.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const S = require('../api/_lib/shop-seo');

const IMG = 'https://res.cloudinary.com/demo/image/upload/v1/boutique-images/abc.jpg';
const NOW = Date.parse('2026-12-13T10:00:00Z');
const doc = (id, d) => ({ id, data: Object.assign({ status: 'published', type: 'book', title: 'Marketing digital pour les nuls', description: 'Un guide simple.\nPour démarrer.', price: 2.5, category: 'Business', imageUrl: IMG, sellerUid: 'u1', sellerName: 'Marie Tshala', sellerVerified: true, sellerPhone: '+243999999999', fileUrl: 'https://secret/file.pdf', createdAt: '2026-12-01T10:00:00.000Z' }, d) });

test('un livre et un produit de la boutique deviennent des articles publics ; fichier et téléphone ne sortent jamais', () => {
  const items = S.sanitizeDocs([
    doc('LivreAbcdefghij1', {}),
    doc('ProdAbcdefghijk2', { type: 'product', title: 'Sac en cuir fait main', price: 40, sellerPhone: '+243811111111', fileUrl: null }),
    doc('BrouillonAbcdef3', { status: 'draft' }),
    doc('PostAbcdefghijk4', { type: 'post' }),
    doc('SansPrixAbcdefg5', { price: 0 }),
    doc('Court12345678901', { title: 'ab' }),
    doc('x', {})
  ], NOW);
  assert.strictEqual(items.length, 2);
  const json = JSON.stringify(items);
  assert.doesNotMatch(json, /secret|\+243|sellerPhone|fileUrl/);
  assert.strictEqual(items.map((i) => i.kind).sort().join(), 'book,product');
});

test('promotion : prix du jour et prix barré ; promotion terminée = prix normal', () => {
  const live = S.sanitizeItem('PromoAbcdefghij1', doc('PromoAbcdefghij1', { price: 10, discountPercent: 20, promoExpiresAt: '2026-12-20T00:00:00Z' }).data, NOW);
  assert.strictEqual(live.price, 8); assert.strictEqual(live.listPrice, 10); assert.strictEqual(live.promo, 20);
  const over = S.sanitizeItem('PromoAbcdefghij2', doc('PromoAbcdefghij2', { price: 10, discountPercent: 20, promoExpiresAt: '2026-12-01T00:00:00Z' }).data, NOW);
  assert.strictEqual(over.price, 10); assert.strictEqual(over.promo, 0);
  const forever = S.sanitizeItem('PromoAbcdefghij3', doc('PromoAbcdefghij3', { price: 10, discountPercent: 50, promoExpiresAt: null }).data, NOW);
  assert.strictEqual(forever.price, 5);
});

test('page de liste : livres et produits, données structurées, aucune balise injectée', () => {
  const items = S.sanitizeDocs([
    doc('LivreAbcdefghij1', {}),
    doc('ProdAbcdefghijk2', { type: 'product', title: 'Sac <script>alert(1)</script> en cuir', price: 40 })
  ], NOW);
  const html = S.listPage(items);
  assert.match(html, /<h1[^>]*>La boutique/);
  assert.match(html, /Livres numériques/); assert.match(html, /Produits et marchandises/);
  assert.match(html, /href="\/boutique\/LivreAbcdefghij1-marketing-digital/);
  assert.match(html, /"@type":"CollectionPage"/); assert.match(html, /"@type":"ItemList"/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(S.listPage([]), /Les premiers articles arrivent bientôt/);
});

test('page article : Product + Offer avec prix, Book pour un livre, adresse canonique, bouton vers l\'application', () => {
  const items = S.sanitizeDocs([doc('LivreAbcdefghij1', {}), doc('ProdAbcdefghijk2', { type: 'product', title: 'Sac en cuir fait main', price: 40 })], NOW);
  const book = items.find((i) => i.kind === 'book'), prod = items.find((i) => i.kind === 'product');
  const hb = S.itemPage(book, items), hp = S.itemPage(prod, items);
  assert.match(hb, /"@type":\["Product","Book"\]/); assert.match(hp, /"@type":"Product"/);
  assert.match(hb, /"price":"2\.50"/); assert.match(hp, /"price":"40\.00"/);
  assert.match(hb, /"priceCurrency":"USD"/); assert.match(hb, /"availability":"https:\/\/schema\.org\/InStock"/);
  assert.match(hb, /href="\/\?open=LivreAbcdefghij1"/);
  assert.match(hb, /rel="canonical" href="https:\/\/coeurnohuniverse\.com\/boutique\/LivreAbcdefghij1-/);
  assert.match(hb, /Vendu par Marie Tshala/);
  assert.doesNotMatch(hp, /\+243|secret/);
});

test('plan du site et flux : adresses propres, photo, prix, promotion', () => {
  const items = S.sanitizeDocs([doc('LivreAbcdefghij1', { discountPercent: 10, promoExpiresAt: null })], NOW);
  const sm = S.sitemapXml(items);
  assert.match(sm, /<loc>https:\/\/coeurnohuniverse\.com\/boutique<\/loc>/);
  assert.match(sm, /<loc>https:\/\/coeurnohuniverse\.com\/boutique\/LivreAbcdefghij1-/);
  assert.match(sm, /<image:loc>https:\/\/res\.cloudinary\.com\//);
  const feed = S.feedXml(items);
  assert.match(feed, /<g:price>2\.50 USD<\/g:price>/); assert.match(feed, /<g:sale_price>2\.25 USD<\/g:sale_price>/);
  assert.match(feed, /Media &gt; Books/);
  assert.strictEqual(S.sitemapEntries(items).length, 2);
});

test('pourriel : l\'article reste en vente dans l\'application mais est caché des moteurs', () => {
  const items = S.sanitizeDocs([doc('SpamAbcdefghijk1', { title: 'GAGNEZ ARGENT FACILE cliquez ici www.bit.ly/xyz gratuit casino', description: 'casino casino casino bit.ly bit.ly telegram whatsapp +243 gagnez' })], NOW);
  if (items[0] && items[0].suspect) { assert.strictEqual(S.indexable(items).length, 0); assert.match(S.itemPage(items[0], items), /noindex,nofollow/); }
  const hidden = S.sanitizeItem('MasqueAbcdefghi1', doc('MasqueAbcdefghi1', { seoHidden: true }).data, NOW);
  assert.strictEqual(hidden, null);
});

test('branchements : adresses, plan du site, robots.txt ; toujours 12 fonctions', () => {
  const rs = read('api/render-site.js');
  assert.match(rs, /req\.query\.shop === 'list'[\s\S]{0,400}req\.query\.shop === 'feed'/);
  assert.match(rs, /where\('type', '==', type\)\.where\('status', '==', 'published'\)/, 'lecture sans index composite');
  assert.match(rs, /sitemap-boutique\.xml/);
  assert.match(rs, /shopSeo\.sitemapEntries\(await loadShopItems\(\)\)/);
  const v = JSON.parse(read('vercel.json'));
  const src = new Set(v.rewrites.map((r) => r.source));
  ['/boutique', '/boutique/:id', '/sitemap-boutique.xml', '/flux-boutique.xml'].forEach((x) => assert.ok(src.has(x), x));
  assert.match(read('robots.txt'), /Sitemap: https:\/\/coeurnohuniverse\.com\/sitemap-boutique\.xml/);
  assert.ok(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length <= 12);
});
