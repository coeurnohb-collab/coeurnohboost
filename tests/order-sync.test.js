// Suivi automatique des commandes : terminée, annulée (remboursement complet), partielle (remboursement au prorata), une seule fois, jamais de double crédit.
const test = require('node:test');
const assert = require('node:assert');
const { createFakeFirestore } = require('./helpers/fake-firestore');
const S = require('../api/_lib/order-sync');
const { LOCK_COL, EVENTS_COL } = require('../api/_lib/order-guard');

const ADMIN = 'ADMIN_UID';
const NOW = Date.parse('2026-12-30T12:00:00.000Z');
const iso = (ms) => new Date(ms).toISOString();

function setup(opts) {
  opts = opts || {};
  const db = createFakeFirestore(); let t = NOW; const calls = []; const alerts = []; const pushes = [];
  const fetchFn = async (url, init) => {
    const body = new URLSearchParams(String(init.body)); calls.push({ url, key: body.get('key'), action: body.get('action'), orders: body.get('orders') });
    if (opts.fetchFail) throw new Error('réseau coupé');
    return { json: async () => (typeof opts.answer === 'function' ? opts.answer(body.get('orders').split(',')) : opts.answer || {}) };
  };
  const sync = S.createOrderSync({ db, ADMIN_UID: ADMIN, key: () => 'SECRET', fetchFn, now: () => t, notify: async (a) => { alerts.push(a); return true; }, push: async (uid, title, body) => { pushes.push({ uid, title, body }); } });
  return { db, sync, calls, alerts, pushes, tick: (ms) => { t += ms; }, now: () => t };
}
async function seed(db, id, over) {
  await db.collection('users').doc('u1').set({ balance: 10 });
  await db.collection('users').doc(ADMIN).set({ balance: 100 });
  await db.collection('orders').doc(id).set(Object.assign({ uid: 'u1', platform: 'TikTok', service: 'Abonnés', price: 10, quantity: 1000, status: 'processing', mtpOrderId: '9001', createdAt: iso(NOW - 3600000), sentAt: iso(NOW - 3500000) }, over || {}));
  return db.collection('orders').doc(id);
}
const bal = async (db, uid) => (await db.collection('users').doc(uid).get()).data().balance;
const ord = async (db, id) => (await db.collection('orders').doc(id).get()).data();
const wallet = async (db) => (await db.collection('wallet_transactions').get()).docs.map((d) => d.data());

test('statuts du fournisseur : seuls les statuts connus déclenchent quelque chose', () => {
  assert.strictEqual(S.normStatus('Completed'), 'completed');
  assert.strictEqual(S.normStatus('Partial'), 'partial');
  assert.strictEqual(S.normStatus('Canceled'), 'canceled');
  assert.strictEqual(S.normStatus('cancelled'), 'canceled');
  assert.strictEqual(S.normStatus('In progress'), 'running');
  assert.strictEqual(S.normStatus('Pending'), 'running');
  assert.strictEqual(S.normStatus('Processing'), 'running');
  assert.strictEqual(S.normStatus('Bizarre'), 'unknown');
  assert.strictEqual(S.normStatus(''), 'unknown');
});

test('remboursement partiel : prix × restant ÷ quantité, au centime, jamais plus que le prix', () => {
  assert.strictEqual(S.partialRefundAmount(10, 1000, 250), 2.5);
  assert.strictEqual(S.partialRefundAmount(3.33, 1000, 333), 1.11);
  assert.strictEqual(S.partialRefundAmount(10, 1000, 1000), 10);
  assert.strictEqual(S.partialRefundAmount(10, 1000, 1500), null, 'restant supérieur à la quantité : on ne devine pas');
  assert.strictEqual(S.partialRefundAmount(10, 1000, 0), null);
  assert.strictEqual(S.partialRefundAmount(10, 0, 5), null);
  assert.strictEqual(S.partialRefundAmount(0, 1000, 5), null);
});

test('terminée : la commande passe « terminée », le client est prévenu, aucun argent ne bouge', async () => {
  const x = setup(); const ref = await seed(x.db, 'O1');
  const r = await x.sync.applyOne(ref, { status: 'Completed', charge: '4.20', remains: '0', start_count: '120', currency: 'USD' });
  assert.strictEqual(r.to, 'completed');
  await x.sync.after(ref, await ord(x.db, 'O1'), r);
  const o = await ord(x.db, 'O1');
  assert.strictEqual(o.status, 'completed'); assert.strictEqual(o.mtpCost, 4.2); assert.strictEqual(o.startCount, '120');
  assert.strictEqual(await bal(x.db, 'u1'), 10); assert.strictEqual(await bal(x.db, ADMIN), 100);
  assert.strictEqual((await wallet(x.db)).length, 0);
  assert.strictEqual(x.pushes.length, 1); assert.match(x.pushes[0].title, /terminée/);
  assert.ok((await x.db.collection('notifications').get()).docs.length === 1);
  assert.ok((await x.db.collection(EVENTS_COL).get()).docs.some((d) => d.data().kind === 'completed'));
});

test('annulée par le fournisseur : remboursement COMPLET du client, revenu admin repris, une seule fois', async () => {
  const x = setup(); const ref = await seed(x.db, 'O2', { price: 7.5 });
  const r = await x.sync.applyOne(ref, { status: 'Canceled', remains: '1000', charge: '0' });
  assert.strictEqual(r.to, 'refunded'); assert.strictEqual(r.amount, 7.5);
  assert.strictEqual(await bal(x.db, 'u1'), 17.5); assert.strictEqual(await bal(x.db, ADMIN), 92.5);
  const o = await ord(x.db, 'O2'); assert.strictEqual(o.status, 'refunded'); assert.strictEqual(o.refunded, true);
  const w = await wallet(x.db); assert.strictEqual(w.length, 2);
  assert.ok(w.some((e) => e.uid === 'u1' && e.type === 'order_refund' && e.amount === 7.5));
  assert.ok(w.some((e) => e.uid === ADMIN && e.type === 'order_income_reversed' && e.amount === -7.5));
  // la même réponse relue : rien ne bouge (commande déjà refunded)
  const again = await x.sync.applyOne(ref, { status: 'Canceled' });
  assert.strictEqual(again.changed, false);
  assert.strictEqual(await bal(x.db, 'u1'), 17.5); assert.strictEqual((await wallet(x.db)).length, 2);
});

test('déjà remboursée par une autre voie : aucun deuxième crédit', async () => {
  const x = setup(); const ref = await seed(x.db, 'O3', { refunded: true });
  const r = await x.sync.applyOne(ref, { status: 'Canceled' });
  assert.strictEqual(r.amount, 0);
  assert.strictEqual(await bal(x.db, 'u1'), 10, 'solde inchangé');
  assert.strictEqual((await ord(x.db, 'O3')).status, 'pending_review', 'passe à vérifier au lieu de recréditer');
  assert.strictEqual((await wallet(x.db)).length, 0);
});

test('partielle : le client récupère la partie non livrée, au prorata, une seule fois', async () => {
  const x = setup(); const ref = await seed(x.db, 'O4', { price: 10, quantity: 1000 });
  const r = await x.sync.applyOne(ref, { status: 'Partial', remains: '250', charge: '3.00' });
  assert.strictEqual(r.to, 'partial'); assert.strictEqual(r.amount, 2.5);
  assert.strictEqual(await bal(x.db, 'u1'), 12.5); assert.strictEqual(await bal(x.db, ADMIN), 97.5);
  const o = await ord(x.db, 'O4'); assert.strictEqual(o.status, 'partial'); assert.strictEqual(o.partialRefund, 2.5); assert.strictEqual(o.partialRefunded, true); assert.strictEqual(o.mtpCost, 3);
  const again = await x.sync.applyOne(ref, { status: 'Partial', remains: '250' });
  assert.strictEqual(again.changed, false); assert.strictEqual(await bal(x.db, 'u1'), 12.5);
});

test('partielle sans restant exploitable : rien n\'est remboursé au hasard, l\'admin décide', async () => {
  const x = setup(); const ref = await seed(x.db, 'O5');
  const r = await x.sync.applyOne(ref, { status: 'Partial', remains: 'abc' });
  assert.strictEqual(r.notify, 'admin_review');
  assert.strictEqual(await bal(x.db, 'u1'), 10); assert.strictEqual((await wallet(x.db)).length, 0);
  assert.match((await ord(x.db, 'O5')).debugReason, /remboursement à vérifier/);
});

test('remboursement automatique coupé : annulée → à vérifier, aucun mouvement d\'argent', async () => {
  const x = setup(); const ref = await seed(x.db, 'O6');
  await x.db.collection('app_config').doc('service_manager').set({ autoRefund: false });
  const r = await x.sync.applyOne(ref, { status: 'Canceled' });
  assert.strictEqual(r.to, 'pending_review'); assert.strictEqual(await bal(x.db, 'u1'), 10); assert.strictEqual((await wallet(x.db)).length, 0);
});

test('en cours : on garde « en cours » et on note restant et compteur de départ', async () => {
  const x = setup(); const ref = await seed(x.db, 'O7');
  const r = await x.sync.applyOne(ref, { status: 'In progress', remains: '700', start_count: '55', charge: '1.5' });
  assert.strictEqual(r.changed, false);
  const o = await ord(x.db, 'O7'); assert.strictEqual(o.status, 'processing'); assert.strictEqual(o.remains, '700'); assert.strictEqual(o.providerStatus, 'In progress');
});

test('statut inconnu 3 fois de suite, ou commande introuvable 3 fois : « à vérifier », jamais de remboursement', async () => {
  const x = setup(); const ref = await seed(x.db, 'O8');
  for (let i = 0; i < 2; i++) assert.strictEqual((await x.sync.applyOne(ref, { status: 'Mystère' })).changed, false);
  assert.strictEqual((await ord(x.db, 'O8')).status, 'processing');
  const r = await x.sync.applyOne(ref, { status: 'Mystère' }); assert.strictEqual(r.to, 'pending_review');
  const ref2 = await seed(x.db, 'O9', { mtpOrderId: '9002' });
  for (let i = 0; i < 2; i++) await x.sync.applyOne(ref2, { error: 'Incorrect order ID' });
  assert.strictEqual((await ord(x.db, 'O9')).status, 'processing');
  assert.strictEqual((await x.sync.applyOne(ref2, { error: 'Incorrect order ID' })).to, 'pending_review');
  assert.strictEqual(await bal(x.db, 'u1'), 10); assert.strictEqual((await wallet(x.db)).length, 0);
});

test('les commandes du panel et de l\'API revendeur ne sont jamais touchées par ce suivi', async () => {
  const x = setup(); const ref = await seed(x.db, 'P1', { source: 'panel' });
  const r = await x.sync.applyOne(ref, { status: 'Canceled' });
  assert.strictEqual(r.changed, false); assert.strictEqual((await ord(x.db, 'P1')).status, 'processing'); assert.strictEqual(await bal(x.db, 'u1'), 10);
});

test('si l\'écriture du remboursement échoue, rien n\'est crédité à moitié', async () => {
  const x = setup(); const ref = await seed(x.db, 'O10');
  x.db._failures.updateOn = { col: 'orders', id: 'O10' };
  await assert.rejects(() => x.sync.applyOne(ref, { status: 'Canceled' }));
  assert.strictEqual(await bal(x.db, 'u1'), 10, 'solde du client inchangé'); assert.strictEqual(await bal(x.db, ADMIN), 100);
  assert.strictEqual((await wallet(x.db)).length, 0);
  x.db._failures.updateOn = null;
  assert.strictEqual((await x.sync.applyOne(ref, { status: 'Canceled' })).to, 'refunded', 'la reprise suivante fonctionne');
  assert.strictEqual(await bal(x.db, 'u1'), 20);
});

test('passage groupé : une seule demande (100 commandes au plus), les bonnes issues, alerte admin, clé jamais dans les journaux', async () => {
  const x = setup({ answer: () => ({ 9001: { status: 'Completed', charge: '2', remains: '0' }, 9002: { status: 'Canceled', charge: '0', remains: '500' }, 9003: { status: 'In progress', remains: '10' }, 9004: { error: 'Incorrect order ID' } }) });
  await seed(x.db, 'A', { mtpOrderId: '9001' }); await seed(x.db, 'B', { mtpOrderId: '9002', price: 4 }); await seed(x.db, 'C', { mtpOrderId: '9003' }); await seed(x.db, 'D', { mtpOrderId: '9004' });
  await seed(x.db, 'E', { mtpOrderId: '9005', source: 'panel' });            // hors périmètre
  await seed(x.db, 'F', { mtpOrderId: '9006', status: 'completed' });         // déjà terminée
  const out = await x.sync.syncOrders({ force: true });
  assert.strictEqual(x.calls.length, 1, 'une seule demande au fournisseur');
  assert.strictEqual(x.calls[0].action, 'status'); assert.strictEqual(x.calls[0].url, 'https://morethanpanel.com/api/v2');
  assert.deepStrictEqual(x.calls[0].orders.split(',').sort(), ['9001', '9002', '9003', '9004']);
  assert.strictEqual(out.completed, 1); assert.strictEqual(out.refunded, 1); assert.strictEqual(out.refundedAmount, 4);
  assert.strictEqual((await ord(x.db, 'A')).status, 'completed'); assert.strictEqual((await ord(x.db, 'B')).status, 'refunded');
  assert.strictEqual((await ord(x.db, 'C')).status, 'processing'); assert.strictEqual((await ord(x.db, 'D')).status, 'processing', 'une seule lecture introuvable ne suffit pas');
  assert.strictEqual((await ord(x.db, 'E')).status, 'processing');
  assert.ok(x.alerts.length === 1 && /rembours/i.test(x.alerts[0].title + x.alerts[0].body));
  assert.ok(!JSON.stringify(await x.db.collection(EVENTS_COL).get().then((s) => s.docs.map((d) => d.data()))).includes('SECRET'));
  const st = await x.db.collection('provider_watch').doc('order_sync').get(); assert.strictEqual(st.data().lastResult.completed, 1);
});

test('passage groupé : si le fournisseur ne répond pas, rien ne change et l\'erreur est notée', async () => {
  const x = setup({ fetchFail: true }); await seed(x.db, 'A');
  const out = await x.sync.syncOrders({ force: true });
  assert.strictEqual(out.errors, 1); assert.match(out.error, /réseau coupé/);
  assert.strictEqual((await ord(x.db, 'A')).status, 'processing'); assert.strictEqual(await bal(x.db, 'u1'), 10);
});

test('passage groupé : espacé (pas deux passages à moins de 2 minutes), commandes relues pas plus d\'une fois par minute', async () => {
  const x = setup({ answer: () => ({ 9001: { status: 'In progress', remains: '5' } }) }); await seed(x.db, 'A');
  const a = await x.sync.syncOrders({ force: true }); assert.strictEqual(a.checked, 1);
  const b = await x.sync.syncOrders({}); assert.strictEqual(b.ran, false); assert.strictEqual(b.skipped, 'recent');
  x.tick(3 * 60000);
  const c = await x.sync.syncOrders({}); assert.strictEqual(c.ran, true); assert.strictEqual(c.checked, 1);
  const d = await x.sync.syncOrders({ gapMs: 0 }); assert.strictEqual(d.checked, 0, 'relue il y a moins d\'une minute');
  x.tick(2 * 60000);
  const e = await x.sync.syncOrders({ gapMs: 0 }); assert.strictEqual(e.checked, 1, 'au bout de plus d\'une minute elle est relue');
});

test('commande restée « en attente » sans numéro fournisseur : « à vérifier » après 10 min, jamais remboursée toute seule ; verrous anciens supprimés', async () => {
  const x = setup({ answer: () => ({}) });
  await seed(x.db, 'S1', { status: 'pending', mtpOrderId: undefined, mtpServiceId: 123, createdAt: iso(NOW - 20 * 60000) });
  await seed(x.db, 'S2', { status: 'pending', mtpOrderId: undefined, mtpServiceId: 123, createdAt: iso(NOW - 2 * 60000) });
  await x.db.collection(LOCK_COL).doc('old').set({ uid: 'u1', orderId: 'S1', at: iso(NOW - 2 * 86400000) });
  await x.db.collection(LOCK_COL).doc('new').set({ uid: 'u1', orderId: 'S2', at: iso(NOW - 1000) });
  const out = await x.sync.syncOrders({ force: true });
  assert.strictEqual(out.stuck, 1);
  assert.strictEqual((await ord(x.db, 'S1')).status, 'pending_review'); assert.strictEqual((await ord(x.db, 'S2')).status, 'pending');
  assert.strictEqual(await bal(x.db, 'u1'), 10, 'aucun remboursement automatique');
  assert.strictEqual((await x.db.collection(LOCK_COL).doc('old').get()).exists, false); assert.strictEqual((await x.db.collection(LOCK_COL).doc('new').get()).exists, true);
  assert.ok(x.alerts.some((a) => /vérifier/i.test(a.title)));
});
