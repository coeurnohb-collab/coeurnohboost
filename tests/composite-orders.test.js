// Forfaits et packs : prix recalculé côté serveur, éléments réellement envoyables, répartition au centime, remboursement exact et unique par élément.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createFakeFirestore } = require('./helpers/fake-firestore');
const C = require('../api/_lib/composite-orders');
const catalog = require('../catalog-data.js');

const ADMIN = 'ADM';
const NOW = Date.parse('2026-12-31T10:00:00.000Z');

test('les prix des packs du serveur sont IDENTIQUES à ceux affichés dans l\'application (script.js)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const block = src.slice(src.indexOf('const MONETIZATION = {'), src.indexOf('function renderMonetizationGrid'));
  const re = /\n  (\w+): \{\s*program:[\s\S]*?pack: \{ title: "([^"]+)", desc: "[^"]*", price: (\d+(?:\.\d+)?) \}/g;
  const found = {}; let m;
  while ((m = re.exec(block))) found[m[1]] = { title: m[2], price: Number(m[3]) };
  assert.deepStrictEqual(Object.keys(found).sort(), Object.keys(C.PACKS).sort(), 'mêmes réseaux');
  Object.keys(found).forEach((k) => { assert.strictEqual(C.PACKS[k].price, found[k].price, k + ' : prix'); assert.strictEqual(C.PACKS[k].title, found[k].title, k + ' : titre'); });
});

test('forfaits : exactement les 5 forfaits connus restent « à la main » (quantité sous le minimum du fournisseur) ; tous les autres sont envoyables', () => {
  const manual = [];
  Object.keys(catalog.BUNDLES).forEach((pid) => catalog.BUNDLES[pid].forEach((b, i) => { if (!C.checkItems(pid, b.items).ok) manual.push(pid + '#' + i); }));
  assert.deepStrictEqual(manual.sort(), ['facebook#0', 'instagram#0', 'kwai#0', 'likee#0', 'youtube#0'], 'si ce test change, le catalogue a changé : relire les forfaits');
  assert.match(C.checkItems('instagram', catalog.BUNDLES.instagram[0].items).reason, /500 à 500000/);
  assert.strictEqual(C.checkItems('tiktok', C.PACKS.tiktok.items).ok, true); assert.strictEqual(C.checkItems('spotify', C.PACKS.spotify.items).ok, true);
  assert.strictEqual(C.checkItems('youtube', [{ type: 'watchtime', qty: 4500 }]).ok, false);
  assert.strictEqual(C.checkItems('tiktok', [{ type: 'inconnu', qty: 100 }]).ok, false);
  assert.strictEqual(C.checkItems('tiktok', []).ok, false);
  assert.strictEqual(C.checkItems('tiktok', [{ type: 'likes', qty: 10.5 }]).ok, false, 'quantité non entière');
  ['pack manuels : youtube', 'facebook', 'instagram', 'twitch'].forEach((k) => { const pid = k.replace('pack manuels : ', ''); assert.ok(C.PACKS[pid].manual && !C.PACKS[pid].items, pid + ' reste manuel avec sa raison'); });
});

test('prix attendu d\'un forfait : prix de l\'admin s\'il existe et est valide, sinon somme « standard » − 10 % ; surcharges des services prises en compte', () => {
  const b = catalog.BUNDLES.tiktok[0];
  const sum = b.items.reduce((a, it) => a + it.qty / 1000 * catalog.SERVICE_CATALOG.tiktok.find((s) => s.type === it.type).price.standard, 0);
  assert.strictEqual(C.expectedBundlePrice('tiktok', 0, {}), Math.round(sum * 0.9 * 100) / 100);
  assert.strictEqual(C.expectedBundlePrice('tiktok', 0, { bundleOverrides: { tiktok: [{ index: 0, price: 7.5 }] } }), 7.5);
  for (const bad of [0, null, -3, 'abc', NaN]) assert.strictEqual(C.expectedBundlePrice('tiktok', 0, { bundleOverrides: { tiktok: [{ index: 0, price: bad }] } }), C.expectedBundlePrice('tiktok', 0, {}), 'override invalide ignoré : ' + bad);
  const ov = { tiktok: [{ type: 'followers', price: { standard: 10, premium: 12, vip: 14 } }] };
  assert.ok(C.expectedBundlePrice('tiktok', 0, { serviceOverrides: ov }) > C.expectedBundlePrice('tiktok', 0, {}), 'un prix de service relevé par l\'admin relève le forfait');
  assert.strictEqual(C.expectedBundlePrice('tiktok', 9, {}), null); assert.strictEqual(C.expectedBundlePrice('nexistepas', 0, {}), null);
});

test('identification du forfait commandé : numéro, sinon libellé (même avec espaces insécables), sinon prix unique ; sinon refus', () => {
  const ctx = {};
  assert.strictEqual(C.findBundle('tiktok', { bundleIndex: 1 }, ctx), 1); assert.strictEqual(C.findBundle('tiktok', { bundleIndex: '0' }, ctx), 0);
  assert.strictEqual(C.findBundle('tiktok', { bundleIndex: 7 }, ctx), null); assert.strictEqual(C.findBundle('tiktok', { bundleIndex: -1 }, ctx), null); assert.strictEqual(C.findBundle('tiktok', { bundleIndex: 'x' }, ctx), null);
  const label = catalog.bundleLabel('tiktok', catalog.BUNDLES.tiktok[1]);
  assert.strictEqual(C.findBundle('tiktok', { service: label, price: 1 }, ctx), 1);
  assert.strictEqual(C.findBundle('tiktok', { service: label.replace(/ /g, '\u202f'), price: 1 }, ctx), 1);
  assert.strictEqual(C.findBundle('tiktok', { service: 'texte libre', price: C.expectedBundlePrice('tiktok', 1, ctx) }, ctx), 1, 'prix unique');
  assert.strictEqual(C.findBundle('tiktok', { service: 'texte libre', price: 0.01 }, ctx), null);
  assert.strictEqual(C.findBundle('nexistepas', { bundleIndex: 0 }, ctx), null);
});

test('résolution : prix truqué refusé, pack inconnu refusé, automatique ou manuel selon les éléments', () => {
  const okPrice = C.expectedBundlePrice('tiktok', 0, {});
  const a = C.resolve('bundle', 'tiktok', { bundleIndex: 0, price: okPrice, service: 'x' }, {});
  assert.strictEqual(a.auto, true); assert.strictEqual(a.price, okPrice); assert.strictEqual(a.items.length, 3);
  assert.match(C.resolve('bundle', 'tiktok', { bundleIndex: 0, price: 0.05 }, {}).error, /prix de ce forfait a changé/);
  assert.match(C.resolve('bundle', 'tiktok', { bundleIndex: 55, price: okPrice }, {}).error, /a changé/);
  assert.strictEqual(C.resolve('package', 'tiktok', { price: 89 }, {}).auto, true);
  assert.match(C.resolve('package', 'tiktok', { price: 5 }, {}).error, /prix/);
  assert.match(C.resolve('package', 'nexistepas', { price: 5 }, {}).error, /n’existe pas/);
  const y = C.resolve('package', 'youtube', { price: 149 }, {}); assert.strictEqual(y.auto, false); assert.match(y.manualReason, /4 000/);
  assert.match(C.resolve('autre', 'tiktok', { price: 5 }, {}).error, /inconnu/);
  const mb = C.resolve('bundle', 'instagram', { bundleIndex: 0, price: C.expectedBundlePrice('instagram', 0, {}) }, {}); assert.strictEqual(mb.auto, false); assert.match(mb.manualReason, /500/);
});

test('répartition du prix entre les éléments : somme EXACTE au centime, jamais négative (200 cas au hasard)', () => {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let n = 0; n < 200; n++) {
    const total = Math.round(rnd() * 50000) / 100 + 0.01, k = 1 + Math.floor(rnd() * 3);
    const w = Array.from({ length: k }, () => (rnd() < 0.1 ? 0 : rnd() * 20));
    const sh = C.splitShares(total, w);
    assert.strictEqual(sh.length, k); assert.ok(sh.every((x) => x >= 0));
    assert.strictEqual(Math.round(sh.reduce((a, b) => a + b, 0) * 100), Math.round(total * 100), 'somme exacte pour ' + total + ' / ' + w.join(','));
  }
  assert.deepStrictEqual(C.splitShares(10, [1, 1, 1]), [3.34, 3.33, 3.33]); assert.deepStrictEqual(C.splitShares(5, [0, 0]), [2.5, 2.5]);
});

test('liens : abonnés = lien du profil, le reste = lien de la publication ; forfait mixte avec un seul lien = à la main, jamais deviné', () => {
  const url = (u) => /^https:\/\//.test(String(u || ''));
  const mixed = [{ type: 'followers', qty: 1 }, { type: 'likes', qty: 1 }, { type: 'views', qty: 1 }];
  assert.strictEqual(C.linkKind('followers'), 'profile'); assert.strictEqual(C.linkKind('likes'), 'content'); assert.strictEqual(C.linkKind('watchtime'), 'content');
  const two = C.resolveLinks(mixed, { link: 'https://v', links: { profile: 'https://p', content: 'https://v' } }, url);
  assert.deepStrictEqual(two.perItem, ['https://p', 'https://v', 'https://v']);
  assert.match(C.resolveLinks(mixed, { link: 'https://v', links: { profile: '', content: 'https://v' } }, url).error, /profil/);
  assert.match(C.resolveLinks(mixed, { link: 'https://v', links: { profile: 'https://p', content: 'pas un lien' } }, url).error, /publication/);
  const one = C.resolveLinks(mixed, { link: 'https://v' }, url); assert.strictEqual(one.manual, true); assert.match(one.reason, /un seul lien/);
  assert.deepStrictEqual(C.resolveLinks([{ type: 'followers', qty: 1 }], { link: 'https://p' }, url).perItem, ['https://p']);
  assert.deepStrictEqual(C.resolveLinks([{ type: 'views', qty: 1 }, { type: 'likes', qty: 1 }], { link: 'https://v' }, url).perItem, ['https://v', 'https://v']);
  assert.deepStrictEqual(C.resolveLinks([{ type: 'followers', qty: 1 }], { link: 'https://p', links: { profile: 'https://p2' } }, url).perItem, ['https://p2'], 'seul le lien utile est exigé');
});

test('statut de la commande selon ses éléments', () => {
  const S = (...st) => C.orderStatusOf(st.map((state) => ({ state })));
  assert.strictEqual(S('sent', 'completed'), 'processing'); assert.strictEqual(S('queued'), 'processing');
  assert.strictEqual(S('completed', 'completed'), 'completed');
  assert.strictEqual(S('refused', 'canceled'), 'refunded'); assert.strictEqual(S('refused'), 'refunded');
  assert.strictEqual(S('completed', 'refused'), 'partial'); assert.strictEqual(S('partial', 'completed'), 'partial'); assert.strictEqual(S('canceled', 'partial'), 'partial');
  assert.strictEqual(S('review', 'completed'), 'pending_review'); assert.strictEqual(S('review', 'sent'), 'pending_review');
});

/* ---------------- argent : settleItems ---------------- */
async function seed(items, over) {
  const db = createFakeFirestore();
  await db.collection('users').doc('u1').set({ balance: 10 });
  await db.collection('users').doc(ADMIN).set({ balance: 100 });
  const its = items || [
    { type: 'followers', qty: 200, serviceId: 1, linkKind: 'profile', link: 'https://p', share: 1.5, state: 'queued', mtpOrderId: null, refunded: 0 },
    { type: 'likes', qty: 200, serviceId: 2, linkKind: 'content', link: 'https://v', share: 1.2, state: 'queued', mtpOrderId: null, refunded: 0 },
    { type: 'views', qty: 200, serviceId: 3, linkKind: 'content', link: 'https://v', share: 0.8, state: 'queued', mtpOrderId: null, refunded: 0 }
  ];
  const total = Math.round(its.reduce((a, i) => a + i.share, 0) * 100) / 100;
  await db.collection('orders').doc('O').set(Object.assign({ uid: 'u1', orderKind: 'bundle', composite: true, platform: 'TikTok', service: 'Forfait', price: total, status: 'pending', items: its, createdAt: new Date(NOW).toISOString() }, over || {}));
  const eng = C.createComposite({ db, ADMIN_UID: ADMIN, now: () => NOW });
  return { db, eng, ref: db.collection('orders').doc('O'), total };
}
const get = async (db, c, id) => (await db.collection(c).doc(id).get()).data();
const wallet = async (db) => (await db.collection('wallet_transactions').get()).docs.map((d) => d.data());

test('envoi réussi : éléments « en cours », commande « en cours », aucun mouvement d\'argent', async () => {
  const x = await seed();
  const r = await x.eng.settleItems(x.ref, [{ i: 0, state: 'sent', mtpOrderId: 501 }, { i: 1, state: 'sent', mtpOrderId: 502 }, { i: 2, state: 'sent', mtpOrderId: 503 }]);
  assert.strictEqual(r.status, 'processing'); assert.strictEqual(r.refund, 0);
  const o = await get(x.db, 'orders', 'O'); assert.deepStrictEqual(o.items.map((i) => [i.state, i.mtpOrderId]), [['sent', '501'], ['sent', '502'], ['sent', '503']]);
  assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 10); assert.strictEqual((await wallet(x.db)).length, 0);
});

test('un élément refusé : SA part exacte est remboursée, une seule fois, revenu admin repris ; le reste continue', async () => {
  const x = await seed();
  await x.eng.settleItems(x.ref, [{ i: 0, state: 'sent', mtpOrderId: 501 }]);
  const r = await x.eng.settleItems(x.ref, [{ i: 1, state: 'refused', note: 'Incorrect service ID' }]);
  assert.strictEqual(r.refund, 1.2); assert.strictEqual(r.status, 'processing');
  assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 11.2); assert.strictEqual((await get(x.db, 'users', ADMIN)).balance, 98.8);
  const w = await wallet(x.db); assert.strictEqual(w.length, 2); assert.ok(w.some((e) => e.uid === 'u1' && e.type === 'order_refund' && e.amount === 1.2)); assert.ok(w.some((e) => e.uid === ADMIN && e.type === 'order_income_reversed' && e.amount === -1.2));
  const again = await x.eng.settleItems(x.ref, [{ i: 1, state: 'refused' }, { i: 1, state: 'canceled' }]);
  assert.strictEqual(again.refund, 0); assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 11.2, 'aucun deuxième remboursement');
  assert.strictEqual((await get(x.db, 'orders', 'O')).partialRefund, 1.2);
});

test('tous les éléments refusés : commande « remboursée », total = prix payé, jamais plus', async () => {
  const x = await seed();
  const r = await x.eng.settleItems(x.ref, [{ i: 0, state: 'refused' }, { i: 1, state: 'refused' }, { i: 2, state: 'refused' }]);
  assert.strictEqual(r.status, 'refunded'); assert.strictEqual(r.refund, 3.5); assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 13.5);
  const o = await get(x.db, 'orders', 'O'); assert.strictEqual(o.refunded, true); assert.strictEqual(o.partialRefund, 3.5); assert.strictEqual(o.price, 3.5);
  const late = await x.eng.settleItems(x.ref, [{ i: 0, state: 'canceled' }]);
  assert.strictEqual(late.changed, false); assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 13.5, 'commande close : plus rien ne bouge');
});

test('annulé / partiel chez le fournisseur : part complète ou prorata de la part ; réglage « remboursement automatique » coupé : à vérifier, aucun argent', async () => {
  const x = await seed();
  await x.eng.settleItems(x.ref, [{ i: 0, state: 'sent', mtpOrderId: 1 }, { i: 1, state: 'sent', mtpOrderId: 2 }, { i: 2, state: 'sent', mtpOrderId: 3 }]);
  const r = await x.eng.settleItems(x.ref, [{ i: 0, state: 'completed' }, { i: 1, state: 'partial', remains: '50' }, { i: 2, state: 'canceled' }], { autoRefund: true });
  assert.strictEqual(r.refund, 0.3 + 0.8); assert.strictEqual(r.status, 'partial');
  assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 11.1);
  assert.deepStrictEqual((await get(x.db, 'orders', 'O')).items.map((i) => [i.state, i.refunded]), [['completed', 0], ['partial', 0.3], ['canceled', 0.8]]);
  const y = await seed();
  await y.eng.settleItems(y.ref, [{ i: 0, state: 'sent', mtpOrderId: 1 }, { i: 1, state: 'sent', mtpOrderId: 2 }, { i: 2, state: 'sent', mtpOrderId: 3 }]);
  const q = await y.eng.settleItems(y.ref, [{ i: 1, state: 'canceled' }, { i: 2, state: 'partial', remains: '10' }], { autoRefund: false });
  assert.strictEqual(q.refund, 0); assert.strictEqual((await get(y.db, 'users', 'u1')).balance, 10); assert.strictEqual(q.status, 'pending_review'); assert.strictEqual((await wallet(y.db)).length, 0);
  const z = await seed(); await z.eng.settleItems(z.ref, [{ i: 0, state: 'sent', mtpOrderId: 1 }]);
  const bad = await z.eng.settleItems(z.ref, [{ i: 0, state: 'partial', remains: 'abc' }]);
  assert.strictEqual(bad.refund, 0); assert.strictEqual((await get(z.db, 'orders', 'O')).items[0].state, 'review', 'restant illisible : à vérifier, aucun argent');
});

test('toutes terminées : « terminée » ; réponse douteuse ou introuvable ou inconnue 3 fois : « à vérifier »', async () => {
  const x = await seed();
  await x.eng.settleItems(x.ref, [{ i: 0, state: 'sent', mtpOrderId: 1 }, { i: 1, state: 'sent', mtpOrderId: 2 }, { i: 2, state: 'sent', mtpOrderId: 3 }]);
  const r = await x.eng.settleItems(x.ref, [{ i: 0, state: 'completed', cost: '0.4' }, { i: 1, state: 'completed', cost: '0.3' }, { i: 2, state: 'completed', cost: '0.2' }]);
  assert.strictEqual(r.status, 'completed'); const o = await get(x.db, 'orders', 'O'); assert.strictEqual(o.mtpCost, 0.9); assert.ok(o.completedAt);
  const y = await seed(); await y.eng.settleItems(y.ref, [{ i: 0, state: 'sent', mtpOrderId: 1 }]);
  for (let n = 0; n < C.MAX_ERRORS - 1; n++) assert.strictEqual((await y.eng.settleItems(y.ref, [{ i: 0, state: 'error' }])).status, 'processing', 'tant que le seuil n\'est pas atteint : on attend');
  assert.strictEqual((await y.eng.settleItems(y.ref, [{ i: 0, state: 'error' }])).status, 'pending_review');
  assert.strictEqual((await get(y.db, 'users', 'u1')).balance, 10, 'introuvable chez le fournisseur : jamais de remboursement automatique');
  const z = await seed(); await z.eng.settleItems(z.ref, [{ i: 1, state: 'sent', mtpOrderId: 2 }]);
  for (let n = 0; n < 2; n++) await z.eng.settleItems(z.ref, [{ i: 1, state: 'unknown', providerStatus: 'Mystère' }]);
  assert.strictEqual((await z.eng.settleItems(z.ref, [{ i: 1, state: 'unknown', providerStatus: 'Mystère' }])).status, 'pending_review');
  assert.strictEqual((await get(z.db, 'users', 'u1')).balance, 10); assert.strictEqual((await wallet(z.db)).length, 0);
  const w = await seed(); const rv = await w.eng.settleItems(w.ref, [{ i: 0, state: 'review', note: 'réseau' }]);
  assert.strictEqual(rv.status, 'pending_review'); assert.match((await get(w.db, 'orders', 'O')).debugReason, /followers : réseau/);
});

test('sécurité : compte introuvable ou écriture en échec → rien n\'est crédité à moitié ; commande du panel jamais touchée', async () => {
  const x = await seed(); await x.db.collection('users').doc('u1').delete();
  await assert.rejects(() => x.eng.settleItems(x.ref, [{ i: 0, state: 'refused' }]), /COMPTE_INTROUVABLE/);
  const o = await get(x.db, 'orders', 'O'); assert.strictEqual(o.items[0].state, 'queued'); assert.strictEqual(o.status, 'pending');
  const y = await seed(); y.db._failures.updateOn = { col: 'orders', id: 'O' };
  await assert.rejects(() => y.eng.settleItems(y.ref, [{ i: 0, state: 'refused' }]));
  assert.strictEqual((await get(y.db, 'users', 'u1')).balance, 10); assert.strictEqual((await get(y.db, 'users', ADMIN)).balance, 100); assert.strictEqual((await wallet(y.db)).length, 0);
  y.db._failures.updateOn = null; assert.strictEqual((await y.eng.settleItems(y.ref, [{ i: 0, state: 'refused' }])).refund, 1.5, 'la reprise fonctionne');
  const p = await seed(null, { source: 'panel' }); assert.strictEqual((await p.eng.settleItems(p.ref, [{ i: 0, state: 'refused' }])).changed, false);
});

test('jamais plus remboursé que payé : 300 scénarios au hasard', async () => {
  let seed2 = 11; const rnd = () => { seed2 = (seed2 * 16807) % 2147483647; return seed2 / 2147483647; };
  const states = ['refused', 'canceled', 'partial', 'completed', 'review', 'sent'];
  for (let n = 0; n < 300; n++) {
    const price = Math.round(rnd() * 9000 + 100) / 100, k = 1 + Math.floor(rnd() * 3);
    const sh = C.splitShares(price, Array.from({ length: k }, () => 1 + rnd() * 9));
    const items = sh.map((share, i) => ({ type: 'likes', qty: 1000, serviceId: i, share, state: 'queued', refunded: 0 }));
    const x = await seed(items);
    for (let step = 0; step < 4; step++) {
      const ups = items.map((_, i) => ({ i, state: states[Math.floor(rnd() * states.length)], remains: String(Math.floor(rnd() * 1200)), mtpOrderId: 100 + i })).filter(() => rnd() < 0.7);
      await x.eng.settleItems(x.ref, ups, { autoRefund: rnd() < 0.8 });
    }
    const o = await get(x.db, 'orders', 'O'), refunded = o.items.reduce((a, i) => a + i.refunded, 0);
    assert.ok(refunded <= o.price + 0.0001, 'remboursé ' + refunded + ' > payé ' + o.price);
    o.items.forEach((i) => assert.ok(i.refunded <= i.share + 0.0001));
    assert.strictEqual(Math.round((await get(x.db, 'users', 'u1')).balance * 100), Math.round((10 + refunded) * 100), 'le solde du client = ce qui est inscrit sur les éléments');
    assert.strictEqual(Math.round((await get(x.db, 'users', ADMIN)).balance * 100), Math.round((100 - refunded) * 100));
  }
});

test('envoi élément par élément : chaque résultat enregistré, refus traités, réponses douteuses jamais remboursées', async () => {
  const x = await seed(); const refus = [];
  const calls = [];
  const call = async (p) => {
    calls.push(p);
    if (p.service === 1) return { kind: 'json', data: { order: 9001 } };
    if (p.service === 2) return { kind: 'json', data: { error: 'Incorrect service ID' } };
    return { kind: 'network', message: 'coupure' };
  };
  const items = (await get(x.db, 'orders', 'O')).items;
  const res = await x.eng.dispatch({ orderRef: x.ref, items, call, onRefusal: async (it, note) => { refus.push([it.type, note]); } });
  assert.deepStrictEqual(res.map((r) => r.state), ['sent', 'refused', 'review']);
  assert.deepStrictEqual(calls.map((c) => [c.service, c.link, c.quantity, c.action]), [[1, 'https://p', 200, 'add'], [2, 'https://v', 200, 'add'], [3, 'https://v', 200, 'add']]);
  assert.deepStrictEqual(refus, [['likes', 'Incorrect service ID']]);
  const o = await get(x.db, 'orders', 'O'); assert.strictEqual(o.status, 'pending_review'); assert.strictEqual(o.partialRefund, 1.2);
  assert.deepStrictEqual(o.items.map((i) => i.state), ['sent', 'refused', 'review']);
  assert.strictEqual((await get(x.db, 'users', 'u1')).balance, 11.2, 'seul l\'élément refusé est remboursé');
  // réponse illisible / sans numéro
  const y = await seed();
  const r2 = await y.eng.dispatch({ orderRef: y.ref, items: (await get(y.db, 'orders', 'O')).items, call: async (p) => (p.service === 1 ? { kind: 'unreadable' } : { kind: 'json', data: {} }) });
  assert.deepStrictEqual(r2.map((r) => r.state), ['review', 'review', 'review']); assert.strictEqual((await get(y.db, 'users', 'u1')).balance, 10);
  // exception de l'appel : traité comme une panne réseau
  const z = await seed();
  const r3 = await z.eng.dispatch({ orderRef: z.ref, items: (await get(z.db, 'orders', 'O')).items, call: async () => { throw new Error('boum'); } });
  assert.deepStrictEqual(r3.map((r) => r.state), ['review', 'review', 'review']);
});

test('le module ne contient aucune clé ni adresse en dur du fournisseur', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'composite-orders.js'), 'utf8');
  assert.ok(!/morethanpanel\.com|MTP_API_KEY|process\.env/.test(src), 'le module ne parle jamais directement au fournisseur : l\'appel est fourni de l\'extérieur');
});

test('le navigateur et le serveur appliquent EXACTEMENT les mêmes règles (liens nécessaires, envoi automatique possible)', () => {
  let n = 0;
  Object.keys(catalog.BUNDLES).forEach((pid) => catalog.BUNDLES[pid].forEach((b) => {
    n++;
    assert.strictEqual(catalog.bundleAutomation(pid, b.items).auto, C.checkItems(pid, b.items).ok, pid);
    assert.strictEqual(catalog.bundleAutomation(pid, b.items).reason, C.checkItems(pid, b.items).reason, pid + ' : même raison');
    const need = catalog.bundleLinkNeeds(b.items), kinds = new Set(b.items.map((i) => C.linkKind(i.type)));
    assert.deepStrictEqual([need.profile, need.content], [kinds.has('profile'), kinds.has('content')], pid + ' : mêmes liens');
  }));
  assert.ok(n >= 15);
  Object.keys(catalog.PACK_ITEMS).forEach((pid) => {
    assert.deepStrictEqual(C.PACKS[pid].items, catalog.PACK_ITEMS[pid], pid + ' : même contenu de pack');
    assert.strictEqual(catalog.bundleAutomation(pid, catalog.PACK_ITEMS[pid]).auto, true);
  });
  assert.strictEqual(catalog.bundleAutomation('tiktok', []).auto, false); assert.strictEqual(catalog.bundleAutomation('nexistepas', [{ type: 'likes', qty: 1000 }]).auto, false);
  assert.deepStrictEqual(catalog.bundleLinkNeeds([{ type: 'likes' }, { type: 'views' }]), { profile: false, content: true });
  assert.deepStrictEqual(catalog.bundleLinkNeeds([{ type: 'followers' }]), { profile: true, content: false });
});
