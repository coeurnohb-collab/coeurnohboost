// Boutique en pages : plus de limite de 200, repli sans index par type, « Voir plus », recherche sur tout le marché.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const s = read('script.js');
const sp = read('shop-pro.js');
const block = s.slice(s.indexOf('async function fetchShopBatch'), s.indexOf('function renderShopFeed()'));

test('la requête principale est paginée (100 par page, curseur startAfter, plafond 1000)', () => {
  assert.match(s, /const SHOP_PAGE = 100, SHOP_CAP = 1000/);
  assert.match(block, /\.orderBy\('createdAt', 'desc'\)/);
  assert.match(block, /q = q\.startAfter\(shopCursor\)/);
  assert.doesNotMatch(block, /limit\(200\)/, 'plus de limite fixe à 200');
});

test('repli sans index : une requête par type (égalité seulement), triée sur le téléphone', () => {
  assert.match(block, /\['book', 'product'\]\.map\(type =>/);
  assert.match(block, /where\('type', '==', type\)\.where\('status', '==', 'published'\)/);
  assert.match(block, /sort\(\(x, y\) => shopTime\(y\) - shopTime\(x\)\)/);
  // le repli ne tombe plus sur « les 200 plus récentes publications de tous types »
  assert.doesNotMatch(block, /where\('status', '==', 'published'\)\s*\n\s*\.orderBy\('createdAt', 'desc'\)\s*\n\s*\.limit\(200\)/);
});

test('0 article avec l\'index = on essaie aussi le repli ; une erreur sur les deux est remontée', () => {
  assert.match(block, /if \(snap\.docs\.length \|\| !first\) return/);
  assert.match(block, /if \(!ok && lastErr\) throw lastErr/);
});

test('« Voir plus » : charge la page suivante, sans doublons, sans bloquer', () => {
  assert.match(block, /function loadMoreShopItems\(\)/);
  assert.match(block, /!have\.has\(i\.id\)/);
  assert.match(block, /shopMoreBusy/);
  assert.match(sp, /case 'more': \{[\s\S]{0,300}call\('loadMoreShopItems'\)/);
  assert.match(sp, /remoteMore\(\)\) \? '<div class="sx-more">/);
});

test('recherche : charge jusqu\'à 8 pages pour chercher dans tout le marché ; Bibliothèque aussi', () => {
  assert.match(sp, /guard\+\+ >= 8/);
  assert.match(sp, /renderBody\(\); if \(S\.q\) fillForSearch\(\)/);
  assert.match(s, /for \(let g = 0; g < 8 && shopHasMore; g\+\+\)/);
});

test('le tri de secours lit les dates texte, Timestamp et secondes', () => {
  const vm = require('vm');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(s.slice(s.indexOf('function shopTime(it)'), s.indexOf('async function fetchShopBatch')), ctx);
  const f = ctx.shopTime;
  assert.strictEqual(f({ createdAt: '2026-12-01T00:00:00.000Z' }), Date.parse('2026-12-01T00:00:00.000Z'));
  assert.strictEqual(f({ createdAt: { toMillis: () => 5 } }), 5);
  assert.strictEqual(f({ createdAt: { seconds: 2 } }), 2000);
  assert.strictEqual(f({}), 0);
});
