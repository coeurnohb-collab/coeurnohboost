// Espaces privés : jamais indexés. Les états privés de l'application (?cert=, ?msg=, …) reçoivent « noindex » en en-tête HTTP.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('états privés de l’application : en-tête noindex pour chaque paramètre privé', () => {
  const v = JSON.parse(R('vercel.json'));
  const noindexFor = (key) => v.headers.some((h) => (h.has || []).some((c) => c.type === 'query' && c.key === key) && h.headers.some((x) => x.key === 'X-Robots-Tag' && /noindex/.test(x.value)));
  ['cert', 'msg', 'call', 'mysite', 'leads', 'edit', 'reply', 'accept', 'openTab'].forEach((k) => assert.ok(noindexFor(k), 'noindex pour ?' + k + '='));
  assert.ok(!noindexFor('livre') && !noindexFor('boutique'), 'les pages publiques (livre, boutique) restent indexables');
});

test('administration, API et factures : fermées aux moteurs de recherche', () => {
  const robots = R('robots.txt');
  ['/admin.html', '/api/', '/p/facture/'].forEach((p) => assert.ok(robots.includes('Disallow: ' + p), 'robots.txt bloque ' + p));
  assert.match(R('admin.html'), /<meta name="robots" content="noindex, nofollow">/);
  const v = JSON.parse(R('vercel.json'));
  assert.ok(v.headers.some((h) => h.source === '/admin.html' && h.headers.some((x) => x.key === 'X-Robots-Tag' && /noindex/.test(x.value))));
});

test('plan du site : uniquement des adresses publiques propres (pas de paramètre, pas d’admin, pas d’API)', () => {
  const files = fs.readdirSync(path.join(__dirname, '..')).filter((f) => /^sitemap.*\.xml$/.test(f));
  assert.ok(files.length >= 1);
  files.forEach((f) => {
    const locs = (R(f).match(/<loc>([^<]+)<\/loc>/g) || []).map((x) => x.replace(/<\/?loc>/g, ''));
    locs.forEach((u) => {
      assert.ok(/^https:\/\/coeurnohuniverse\.com\//.test(u), f + ' : domaine officiel seulement : ' + u);
      assert.ok(!/\/admin|\/api\/|\/p\/facture|[?&](cert|msg|call|edit|reply|accept|openTab)=/.test(u), f + ' : adresse privée dans le plan du site : ' + u);
    });
  });
});

test('page d’accueil : une seule adresse officielle (canonical), indexable', () => {
  const h = R('index.html');
  assert.strictEqual((h.match(/rel="canonical"/g) || []).length, 1);
  assert.match(h, /<link rel="canonical" href="https:\/\/coeurnohuniverse\.com\/">/);
  assert.match(h, /<meta name="robots" content="index, follow, max-image-preview:large">/);
});
