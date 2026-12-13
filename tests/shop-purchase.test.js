// Boutique : achat d'un article (livre ou produit) avec une base Firestore SIMULÉE au plus près du vrai comportement :
//  - une valeur « undefined » dans un document est REFUSÉE (comme Firestore) ;
//  - dans une transaction, toute lecture doit venir AVANT la première écriture (sinon erreur, comme Firestore).
const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
let store, pushes;
function badValue(v, p) {
  if (v === undefined) return p;
  if (v && typeof v === 'object' && !v.__inc && !Array.isArray(v)) for (const k of Object.keys(v)) { const r = badValue(v[k], p + '.' + k); if (r) return r; }
  return null;
}
function applyPatch(cur, patch) {
  const out = Object.assign({}, cur);
  for (const k of Object.keys(patch)) out[k] = patch[k] && patch[k].__inc !== undefined ? (Number(out[k]) || 0) + patch[k].__inc : patch[k];
  return out;
}
const key = (c, id) => c + '/' + id;
let autoId = 0;
const fakeDb = {
  collection(name) {
    return {
      doc(id) { id = id || 'auto' + (++autoId); return { __c: name, id, get: async () => snap(name, id), set: async (d) => { check(d, name + '/' + id); store[key(name, id)] = d; }, update: async (d) => { store[key(name, id)] = applyPatch(store[key(name, id)] || {}, d); } }; },
      where() { return { limit() { return { get: async () => ({ empty: true, size: 0, docs: [], forEach() {} }) }; }, get: async () => ({ empty: true, size: 0, docs: [], forEach() {} }) }; }
    };
  },
  async runTransaction(fn) {
    const ops = []; let wrote = false;
    const tx = {
      async get(ref) { if (wrote) throw new Error('Firestore transactions require all reads to be executed before all writes.'); return snap(ref.__c, ref.id); },
      set(ref, d) { wrote = true; check(d, ref.__c + '/' + ref.id); ops.push(() => { store[key(ref.__c, ref.id)] = d; }); },
      update(ref, d) { wrote = true; check(d, ref.__c + '/' + ref.id); ops.push(() => { store[key(ref.__c, ref.id)] = applyPatch(store[key(ref.__c, ref.id)] || {}, d); }); }
    };
    const r = await fn(tx);
    ops.forEach((o) => o());
    return r;
  }
};
function snap(c, id) { const d = store[key(c, id)]; return { exists: d !== undefined, id, data: () => d && JSON.parse(JSON.stringify(d)) }; }
function check(d, where) { const b = badValue(d, where); if (b) throw new Error('Cannot use "undefined" as a Firestore value (found in field ' + b + ')'); }

const orig = Module._load;
Module._load = function (request) {
  if (request === 'firebase-admin') return { apps: [1], initializeApp() {}, credential: { cert() {} }, auth() { return {}; }, firestore: Object.assign(() => fakeDb, { FieldValue: { increment: (n) => ({ __inc: n }) }, FieldPath: {} }) };
  if (/(^|[\\/])push(\.js)?$/.test(request)) return { sendPushToUser: async (uid, t, b) => { pushes.push([uid, t]); }, sendMulticast: async () => {} };
  const mod = orig.apply(this, arguments);
  if (/(^|[\\/])security(\.js)?$/.test(request)) return Object.assign({}, mod, { initFirebaseAdmin() {}, verifyCaller: async (req) => ({ uid: req.body.__uid, email: 'x@y.z', isAdmin: req.body.__uid === ADMIN }), enforceRateLimit: async () => {} });
  return mod;
};
const shop = require('../api/shop-purchase.js');
const mkRes = () => { const r = { code: 200, body: null, headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; }, end() { return r; } }; return r; };
const buy = async (uid, body) => { const res = mkRes(); await shop(Object.assign({ method: 'POST', headers: {}, query: {} }, { body: Object.assign({ __uid: uid }, body) }), res); return res; };
const reset = () => {
  store = {}; pushes = [];
  store['users/buyer'] = { name: 'Acheteur', balance: 39.1 };
  store['users/seller'] = { name: 'Vendeur', balance: 5 };
  store['users/' + ADMIN] = { name: 'Admin', balance: 100 };
  store['publications/bookA'] = { type: 'book', title: 'Marketing digital pour les nuls', price: 2.5, fileUrl: 'https://res.cloudinary.com/x/raw/upload/livre.pdf', sellerUid: 'seller', sellerName: 'Vendeur', status: 'published', discountPercent: 0, promoExpiresAt: null };
  store['publications/bookAdmin'] = { type: 'book', title: 'Guide admin', price: 4, fileUrl: 'https://res.cloudinary.com/x/raw/upload/g.pdf', sellerUid: ADMIN, status: 'published' };
  store['publications/prod1'] = { type: 'product', title: 'Sac', price: 10, sellerUid: 'seller', status: 'published', discountPercent: 20, promoExpiresAt: new Date(Date.now() + 3600e3).toISOString() };
};

test('livre d’un vendeur : achat réussi, 90 % au vendeur, 10 % à l’admin, lien du fichier renvoyé', async () => {
  reset();
  const r = await buy('buyer', { pubId: 'bookA' });
  assert.strictEqual(r.code, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.success, true, JSON.stringify(r.body));
  assert.strictEqual(r.body.newBalance, 36.6);
  assert.match(r.body.fileUrl, /livre\.pdf/);
  assert.strictEqual(store['users/buyer'].balance, 36.6);
  assert.strictEqual(store['users/seller'].balance, 7.25);
  assert.strictEqual(store['users/' + ADMIN].balance, 100.25);
  const orders = Object.keys(store).filter((k) => k.startsWith('shop_orders/'));
  assert.strictEqual(orders.length, 1);
  assert.strictEqual(store[orders[0]].status, 'completed');
});

test('livre vendu par l’admin : tout le prix revient à l’admin, fichier renvoyé', async () => {
  reset();
  const r = await buy('buyer', { pubId: 'bookAdmin' });
  assert.strictEqual(r.body.success, true, JSON.stringify(r.body));
  assert.strictEqual(store['users/' + ADMIN].balance, 104);
  assert.ok(r.body.fileUrl);
});

test('panier de 4 produits : remise de 5 % et commission au prorata', async () => {
  reset();
  for (let i = 2; i <= 4; i++) store['publications/prod' + i] = { type: 'product', title: 'P' + i, price: 10, sellerUid: 'seller', status: 'published' };
  const r = await buy('buyer', { pubIds: ['prod1', 'prod2', 'prod3', 'prod4'] });
  assert.strictEqual(r.body.success, true, JSON.stringify(r.body));
  assert.strictEqual(r.body.cartDiscountApplied, true);
  assert.strictEqual(r.body.totalPaid, 36.1); // (8 + 10 + 10 + 10) = 38 → 36.1
});

test('publication ancienne : champs absents (type, titre, prix, vendeur) = achat qui réussit ou refus clair, jamais « erreur inattendue »', async () => {
  reset();
  store['publications/old1'] = { title: 'Ancien livre', price: 3, status: 'published', fileUrl: 'https://x/y.pdf' };            // ni type, ni sellerUid
  const r1 = await buy('buyer', { pubId: 'old1' });
  assert.strictEqual(r1.code, 200, 'pas de 500 : ' + JSON.stringify(r1.body));
  assert.strictEqual(r1.body.success, true, JSON.stringify(r1.body));
  store['publications/old2'] = { type: 'book', price: 2, status: 'published', sellerUid: 'seller' };                              // pas de titre, pas de fichier
  const r2 = await buy('buyer', { pubId: 'old2' });
  assert.strictEqual(r2.code, 200, 'pas de 500 : ' + JSON.stringify(r2.body));
});

test('livre sans fichier enregistré : l’achat est refusé AVANT tout débit, avec un message clair', async () => {
  reset();
  store['publications/nofile'] = { type: 'book', title: 'Sans fichier', price: 2, sellerUid: 'seller', status: 'published', fileUrl: null };
  const before = store['users/buyer'].balance;
  const r = await buy('buyer', { pubId: 'nofile' });
  assert.strictEqual(r.body.success, false);
  assert.match(r.body.error, /fichier/i);
  assert.strictEqual(store['users/buyer'].balance, before, 'aucun débit');
});

test('refus clairs : solde insuffisant, propre article, article retiré, article inexistant', async () => {
  reset();
  store['users/poor'] = { balance: 1 };
  assert.match((await buy('poor', { pubId: 'bookA' })).body.error, /Solde insuffisant/);
  assert.match((await buy('seller', { pubId: 'bookA' })).body.error, /propre article/);
  store['publications/bookA'].status = 'deleted';
  assert.match((await buy('buyer', { pubId: 'bookA' })).body.error, /n'est plus disponible/);
  assert.match((await buy('buyer', { pubId: 'zzz' })).body.error, /n'existe plus/);
});

test('application : le vrai message du serveur est affiché (plus de « Une erreur est survenue » pour tout)', () => {
  const fs = require('fs'), path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const a = src.indexOf('function friendlyErrorMessage'), b = src.indexOf('// Message lisible pour l\'utilisateur');
  assert.ok(a > 0 && b > a);
  const friendly = new Function('friendlyAuthError', 'console', src.slice(a, b) + '\nreturn friendlyErrorMessage;')(() => 'AUTH', { log() {} });
  const GENERIC = 'Une erreur est survenue. Réessaie dans un instant.';
  assert.strictEqual(friendly(new Error('Solde insuffisant. Recharge ton portefeuille pour continuer.')), 'Solde insuffisant. Recharge ton portefeuille pour continuer.');
  assert.strictEqual(friendly(new Error('Tu ne peux pas acheter ton propre article ("Livre").')), 'Tu ne peux pas acheter ton propre article ("Livre").');
  assert.strictEqual(friendly(new Error("Ce service n'est pas disponible dans ton pays pour le moment.")), "Ce service n'est pas disponible dans ton pays pour le moment.");
  // erreurs techniques : toujours le texte générique
  assert.strictEqual(friendly(new TypeError('Cannot read properties of null')), GENERIC);
  assert.strictEqual(friendly(new Error('Failed to fetch')), GENERIC);
  assert.strictEqual(friendly(new Error('Unexpected token < in JSON at position 0')), GENERIC);
  assert.strictEqual(friendlyBad({ code: 'permission-denied' }), "Tu n'as pas la permission de faire ça.");
  assert.strictEqual(friendly(new Error('x'.repeat(300))), GENERIC);
  assert.strictEqual(friendly(null), GENERIC);
  assert.strictEqual(friendly(Object.assign(new Error('Firebase: Error (auth/x)'), { code: 'auth/x' })), 'AUTH');
  function friendlyBad(o) { return friendly(o); }
});
