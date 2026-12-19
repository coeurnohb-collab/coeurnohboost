// Annuaire des vendeurs, côté application : module shop-directory.js + branchements dans shop-pro.js et admin.js.
// Garde-fous : 8 langues partout, aucune icône écrasée (clé en double), aucun réseau sans icône/étiquette/serveur, pas d'emoji ni de dégradé, serveur seul pour les données.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const SRV = require('../api/_lib/shop-profile');

function loadShop() {
  const ctx = { setTimeout: () => 0, setInterval: () => 0, clearInterval() {}, clearTimeout() {}, console };
  ctx.window = ctx; ctx.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }; ctx.navigator = {}; ctx.localStorage = { getItem: () => null, setItem() {} };
  vm.createContext(ctx); vm.runInContext(read('shop-pro.js'), ctx, { filename: 'shop-pro.js' });
  return ctx;
}
function loadDir() {
  const ctx = { console, Intl };
  ctx.window = ctx; ctx.document = { getElementById: () => null };
  vm.createContext(ctx); vm.runInContext(read('shop-directory.js'), ctx, { filename: 'shop-directory.js' });
  return ctx.CNShopDir;
}
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const dictOf = (src, name) => { const m = new RegExp('var ' + name + ' = \\{([\\s\\S]*?)\\n  \\};').exec(src); assert.ok(m, name); return vm.runInNewContext('({' + m[1] + '})'); };

test('annuaire : chaque texte du module existe en 8 langues, avec les mêmes {variables}', () => {
  const U = loadDir()._t.U;
  assert.ok(Object.keys(U).length >= 30);
  Object.keys(U).forEach((k) => {
    assert.strictEqual(U[k].length, 8, k + ' : 8 langues');
    U[k].forEach((v, i) => assert.ok(typeof v === 'string' && v.trim().length > 0, k + '[' + i + '] vide'));
    const vars = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
    U[k].forEach((v, i) => assert.strictEqual(vars(v), vars(U[k][0]), k + '[' + i + '] : variables différentes du français'));
  });
  const t = loadDir()._t.tr;
  assert.strictEqual(t('count_n', { n: 12 }, 0), '12 boutiques');
  assert.strictEqual(t('count_n', { n: 12 }, 1), '12 shops');
  assert.strictEqual(t('count_1', null, 7), 'ndako 1');
});

test('annuaire : pas d\'emoji, pas de dégradé, aucune requête réseau directe (le serveur passe par ENV.api)', () => {
  const src = read('shop-directory.js');
  assert.ok(!EMOJI.test(src), 'pas d\'emoji');
  assert.ok(!/(linear|radial|conic)-gradient\(/.test(src), 'pas de dégradé');
  assert.ok(!/\bfetch\(|XMLHttpRequest|firebase|firestore/i.test(src), 'aucune lecture directe : tout passe par le serveur');
  assert.match(src, /ENV\.api\('shop_directory'/);
  assert.match(src, /ENV\.api\('shop_directory_block'/);
});

test('annuaire : tout texte venant du serveur est échappé avant d\'être affiché', () => {
  const src = read('shop-directory.js');
  ['r.shopName', 'r.about', 'r.city', 'r.uid', 'r.country'].forEach((f) => {
    const raw = new RegExp("(?:^|[^c(])\\+\\s*" + f.replace('.', '\\.') + "\\s*\\+");
    assert.ok(!raw.test(src), f + ' ne doit jamais être concaténé sans esc()');
  });
  assert.match(src, /esc\(r\.shopName\)/);
  assert.match(src, /esc\(r\.about\)/);
  assert.match(src, /ENV\.img\(r\.cover\)/, 'les images passent par la fonction qui normalise et échappe l\'adresse');
});

test('boutique : aucune icône n\'est écrasée par une clé en double (ex. « x » = fermer)', () => {
  const src = read('shop-pro.js');
  const m = /var IC = \{([\s\S]*?)\n  \};/.exec(src); assert.ok(m);
  const keys = [...m[1].matchAll(/^\s{4}([a-zA-Z0-9_]+):/gm)].map((x) => x[1]);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert.deepStrictEqual(dup, [], 'clés d\'icônes en double : ' + dup.join(','));
  assert.ok(keys.includes('x'), 'l\'icône fermer « x » existe toujours');
  assert.ok(keys.includes('xnet') && keys.includes('pin') && keys.includes('image'));
});

test('boutique : chaque moyen de contact a son icône, son étiquette en 8 langues et sa place côté serveur', () => {
  const src = read('shop-pro.js');
  const ctx = loadShop();
  const D = ctx.CNShopLogic && ctx.CNShopLogic.DICT ? ctx.CNShopLogic.DICT : dictOf(src, 'D');
  const IC = /var IC = \{([\s\S]*?)\n  \};/.exec(src)[1];
  const CH = /var CH = \[(.*)\];/.exec(src)[1];
  const chans = [...CH.matchAll(/\['(\w+)', '(\w+)'\]/g)].map((x) => [x[1], x[2]]);
  assert.ok(chans.length >= 14, 'au moins 14 canaux');
  chans.forEach(([k, icon]) => {
    assert.ok(new RegExp('^\\s{4}' + icon + ':', 'm').test(IC), 'icône manquante : ' + icon);
    assert.ok(SRV.FIELDS.includes(k), 'le serveur doit accepter le canal ' + k);
    if (!['whatsapp', 'call', 'email', 'website', 'facebook', 'instagram', 'tiktok', 'telegram'].includes(k)) {
      const key = 'f_' + k; assert.ok(D[key] && D[key].length === 8, key + ' : 8 langues');
    }
  });
  SRV.FIELDS.forEach((f) => assert.ok(chans.some((c) => c[0] === f), 'le canal serveur « ' + f + ' » doit avoir sa ligne dans la boutique (sinon il serait effacé ou invisible)'));
});

test('boutique : les nouveaux textes (vitrine, contacter, annuaire) existent en 8 langues', () => {
  const D = dictOf(read('shop-pro.js'), 'D');
  ['tab_sellers', 'settings_title', 's_shop', 's_shop_sub', 'f_shopname', 'f_about', 'f_country', 'f_country_pick', 'f_city', 'f_cats', 'f_logo', 'f_cover', 'pick_img', 'change_img', 'remove_img', 'f_listed', 'listed_need', 'err_img', 'ct_title', 'ct_none', 'ct_hint', 'ct_shop'].forEach((k) => {
    assert.ok(Array.isArray(D[k]) && D[k].length === 8, k + ' : 8 langues');
    D[k].forEach((v, i) => assert.ok(v && v.trim(), k + '[' + i + '] vide'));
  });
  assert.ok(D.ct_title.every((v) => v.includes('{name}')));
});

test('boutique : l\'onglet « Vendeurs » est branché (état, rendu sans redessiner l\'annuaire, retour depuis la fiche)', () => {
  const src = read('shop-pro.js');
  assert.match(src, /tab\('sellers', 'badge', T\('tab_sellers'\), dir\)/);
  assert.match(src, /function isDir\(\) \{ return S\.page === 'sellers' && !S\.seller; \}/);
  assert.match(src, /document\.getElementById\('sxd'\)/, 'l\'annuaire déjà affiché n\'est pas redessiné (le clavier ne doit pas se fermer)');
  assert.match(src, /goSeller\(uid, 'sellers'\)/);
  assert.match(src, /if \(S\.from === 'sellers'\) S\.page = 'sellers'/);
  assert.match(src, /'shop-directory\.js\?v=/);
  assert.match(src, /repeat\(5,1fr\)/, '5 onglets');
  assert.match(src, /\.sx-search button\[hidden\]\{display:none\}/);
  assert.ok(!/\.sx-sel\{width:100%/.test(src), 'ne pas élargir la liste de tri existante');
});

test('boutique : l\'éditeur de vitrine envoie tous les champs au serveur et ne garde que 5 catégories', () => {
  const src = read('shop-pro.js');
  ['shopName', 'about', 'country', 'city', 'cats', 'logo', 'cover', 'listed'].forEach((k) => assert.match(src, new RegExp('body\\.' + k + ' = '), 'body.' + k));
  assert.match(src, /ST\.cats\.length < 5/);
  assert.match(src, /boutique-images/);
  const ctx = loadShop(); assert.ok(ctx.cnShopPro);
  const ISO = /var ISO = \('([^']+)'\)/.exec(src)[1].split(' ');
  assert.ok(ISO.length > 200 && ISO.every((c) => /^[A-Z]{2}$/.test(c)) && new Set(ISO).size === ISO.length);
  ['CD', 'CG', 'CI', 'FR', 'US', 'KE', 'CM', 'SN'].forEach((c) => assert.ok(ISO.includes(c), c));
});

test('boutique : fichiers sans emoji ni dégradé CSS ; l\'annuaire est chargé à la demande', () => {
  const src = read('shop-pro.js');
  assert.ok(!(/(linear|radial|conic)-gradient\(/.test(src)));
  assert.ok(!EMOJI.test(src));
  const bld = read('tools/build.js');
  assert.ok(!/shop-directory\.js/.test(bld), 'module à la demande : pas dans le paquet principal');
  assert.ok(fs.statSync(path.join(root, 'shop-directory.js')).size < 40000, 'module léger');
});

test('admin : boutons « Retirer de l\'annuaire » / « Remettre » appellent le serveur', () => {
  const a = read('admin.js');
  assert.match(a, /async function blockSellerDir\(uid, blocked\)/);
  assert.match(a, /action: 'shop_directory_block'/);
  assert.match(a, /blockSellerDir\(this\.dataset\.uid, true\)/);
  assert.match(a, /blockSellerDir\(this\.dataset\.uid, false\)/);
  assert.ok(!/db\.collection\('shop_profiles'\)/.test(a), 'l\'admin ne touche pas Firestore directement');
});
