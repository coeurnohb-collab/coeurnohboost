// Garde-fous des commandes : anti double-facturation, quarantaine, fonds insuffisants chez le fournisseur, ventes à perte, journal.
const test = require('node:test');
const assert = require('node:assert');
const { createFakeFirestore } = require('./helpers/fake-firestore');
const G = require('../api/_lib/order-guard');
const { classifyProviderError } = require('../api/_lib/provider-watch');

const NOW = Date.parse('2026-12-30T10:00:00.000Z');
const none = { global: null, ids: {} };

test('empreinte de commande : la même commande donne la même empreinte, la moindre différence en donne une autre', () => {
  const a = { uid: 'u1', platform: 'tiktok', type: 'followers', quality: 'standard', link: 'https://tiktok.com/@x', quantity: 1000 };
  assert.strictEqual(G.dedupeKey(a), G.dedupeKey(Object.assign({}, a, { link: ' HTTPS://TIKTOK.COM/@X ' })), 'espaces et majuscules ignorés');
  ['uid', 'platform', 'type', 'quality', 'link', 'quantity'].forEach((k) => {
    const b = Object.assign({}, a, { [k]: k === 'quantity' ? 2000 : String(a[k]) + 'z' });
    assert.notStrictEqual(G.dedupeKey(b), G.dedupeKey(a), 'champ ' + k);
  });
});

test('doublon : seulement dans les 45 secondes, avec le numéro de la première commande', () => {
  const lock = { orderId: 'O1', at: new Date(NOW - 10000).toISOString() };
  assert.deepStrictEqual(G.lockVerdict(lock, NOW), { duplicate: true, orderId: 'O1', ageSec: 10 });
  assert.strictEqual(G.lockVerdict({ orderId: 'O1', at: new Date(NOW - 46000).toISOString() }, NOW).duplicate, false);
  assert.strictEqual(G.lockVerdict(null, NOW).duplicate, false);
  assert.strictEqual(G.lockVerdict({ at: new Date(NOW).toISOString() }, NOW).duplicate, false, 'verrou sans commande ignoré');
  assert.strictEqual(G.lockVerdict({ orderId: 'O1', at: 'pas une date' }, NOW).duplicate, false);
});

test('quarantaine : seules les entrées encore valides comptent', () => {
  const q = G.parseQuarantine({ global: { until: NOW - 1, reason: 'x' }, ids: { 111: { until: NOW + 5000, reason: 'refusé' }, 222: { until: NOW - 5000, reason: 'vieux' }, 333: { until: 0 } } }, NOW);
  assert.strictEqual(q.global, null);
  assert.deepStrictEqual(Object.keys(q.ids), ['111']);
  assert.ok(G.parseQuarantine({ global: { until: NOW + 1000, reason: 'fonds' } }, NOW).global);
  assert.deepStrictEqual(G.parseQuarantine(null, NOW), none);
});

test('avant paiement : service suspendu, ID absent, fonds épuisés et vente à perte sont refusés ; le reste passe', () => {
  const base = { serviceId: 111, chargePrice: 10, quantity: 1000, quarantine: none, snapshot: {}, nowMs: NOW };
  assert.strictEqual(G.preOrderVerdict(base).ok, true);
  const susp = G.preOrderVerdict(Object.assign({}, base, { quarantine: { global: null, ids: { 111: { until: NOW + 1, reason: 'Incorrect service ID' } } } }));
  assert.strictEqual(susp.ok, false); assert.strictEqual(susp.code, 'quarantine'); assert.match(susp.clientMessage, /Rien n’a été débité/);
  assert.strictEqual(G.preOrderVerdict(Object.assign({}, base, { quarantine: { global: { until: NOW + 1, reason: 'fonds' }, ids: {} } })).code, 'global');
  assert.strictEqual(G.preOrderVerdict(Object.assign({}, base, { snapshot: { 111: { x: 1 } } })).code, 'absent');
  // vente à perte : le fournisseur coûte 106,36 $ / 1000, le client paie 6 $ pour 1000 (cas réel de Reddit)
  const loss = G.preOrderVerdict(Object.assign({}, base, { chargePrice: 6, snapshot: { 111: { r: 106.36 } } }));
  assert.strictEqual(loss.ok, false); assert.strictEqual(loss.code, 'loss');
  assert.ok(!/106/.test(loss.clientMessage), 'le client ne voit jamais le coût du fournisseur');
  assert.match(loss.adminNote, /106\.36/);
  // pas de perte : coût 5 pour 1000, prix 6
  assert.strictEqual(G.preOrderVerdict(Object.assign({}, base, { chargePrice: 6, snapshot: { 111: { r: 5 } } })).ok, true);
  // réglage coupé : la vente à perte passe (choix de l'admin)
  assert.strictEqual(G.preOrderVerdict(Object.assign({}, base, { chargePrice: 6, snapshot: { 111: { r: 106.36 } }, guard: { blockLoss: false } })).ok, true);
  // ID inconnu du dernier relevé : on ne bloque pas sur un doute
  assert.strictEqual(G.preOrderVerdict(Object.assign({}, base, { serviceId: 999, snapshot: { 111: { x: 1 } } })).ok, true);
});

test('le refus du fournisseur « Incorrect service ID » et « Not enough funds » suspendent ; une quantité refusée ne suspend rien', () => {
  assert.strictEqual(G.quarantineKind(classifyProviderError('Incorrect service ID')), 'service');
  assert.strictEqual(G.quarantineKind(classifyProviderError('Not enough funds on balance')), 'balance');
  assert.strictEqual(G.quarantineKind(classifyProviderError('Quantity less than minimum')), null);
  assert.strictEqual(G.quarantineKind(classifyProviderError('You have active order with this link')), null);
});

test('garde : suspension, vérification avant paiement, alerte une seule fois, libération, journal', async () => {
  const db = createFakeFirestore(); let t = NOW;
  const guard = G.createOrderGuard({ db, now: () => t });
  assert.strictEqual((await guard.check({ serviceId: 5, chargePrice: 10, quantity: 1000 })).ok, true, 'rien de suspendu au départ');
  const first = await guard.suspend({ serviceId: 5, kind: 'service', reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'standard' });
  assert.strictEqual(first.created, true);
  assert.strictEqual((await guard.suspend({ serviceId: 5, kind: 'service', reason: 'Incorrect service ID' })).created, false, 'deuxième refus : l’admin n’est pas re-prévenu');
  t += 25000;   // la mémoire de 20 s est dépassée
  const v = await guard.check({ serviceId: 5, chargePrice: 10, quantity: 1000 });
  assert.strictEqual(v.ok, false); assert.strictEqual(v.code, 'quarantine');
  assert.strictEqual((await guard.check({ serviceId: 6, chargePrice: 10, quantity: 1000 })).ok, true, 'un autre service n’est pas touché');
  const l = await guard.list(); assert.strictEqual(l.ids.length, 1); assert.strictEqual(l.ids[0].id, '5'); assert.strictEqual(l.ids[0].platform, 'tiktok');
  await guard.release('5'); t += 25000;
  assert.strictEqual((await guard.check({ serviceId: 5, chargePrice: 10, quantity: 1000 })).ok, true, 'libéré : la commande repasse');
  assert.strictEqual((await guard.list()).ids.length, 0);
  // levée automatique après 1 h
  await guard.suspend({ serviceId: 7, kind: 'service', reason: 'x' }); t += 61 * 60000;
  assert.strictEqual((await guard.check({ serviceId: 7, chargePrice: 10, quantity: 1000 })).ok, true, 'levée automatique après une heure');
  // fonds insuffisants : tout est suspendu 30 minutes
  assert.strictEqual((await guard.suspend({ kind: 'balance', reason: 'Not enough funds on balance' })).created, true);
  t += 25000;
  assert.strictEqual((await guard.check({ serviceId: 8, chargePrice: 10, quantity: 1000 })).code, 'global');
  t += 31 * 60000;
  assert.strictEqual((await guard.check({ serviceId: 8, chargePrice: 10, quantity: 1000 })).ok, true, 'levée automatique après 30 minutes');
  await guard.suspend({ kind: 'balance', reason: 'again' }); await guard.release('*'); t += 25000;
  assert.strictEqual((await guard.check({ serviceId: 8, chargePrice: 10, quantity: 1000 })).ok, true, 'tout libérer');
  const log = await guard.recentLog(50);
  assert.ok(log.some((x) => x.kind === 'suspend') && log.some((x) => x.kind === 'release'));
});

test('garde : jamais de blocage sur un doute (lecture impossible → la commande suit son cours)', async () => {
  const broken = { collection() { throw new Error('Firestore indisponible'); } };
  const guard = G.createOrderGuard({ db: broken });
  assert.strictEqual((await guard.check({ serviceId: 1, chargePrice: 5, quantity: 1000 })).ok, true);
});

test('garde : coût du fournisseur lu dans la dernière lecture enregistrée (service absent ou à perte)', async () => {
  const db = createFakeFirestore(); let t = NOW;
  await db.collection('provider_watch').doc('snapshot').set({ services: { 10: { x: 1 }, 11: { r: 106.36 }, 12: { r: 3 } } });
  const guard = G.createOrderGuard({ db, now: () => t });
  assert.strictEqual((await guard.check({ serviceId: 10, chargePrice: 5, quantity: 1000 })).code, 'absent');
  assert.strictEqual((await guard.check({ serviceId: 11, chargePrice: 6, quantity: 1000 })).code, 'loss');
  assert.strictEqual((await guard.check({ serviceId: 12, chargePrice: 6, quantity: 1000 })).ok, true);
  await db.collection('app_config').doc('service_manager').set({ blockLoss: false });
  t += 25000;
  assert.strictEqual((await guard.check({ serviceId: 11, chargePrice: 6, quantity: 1000 })).ok, true, 'réglage coupé par l’admin');
});

test('journal : une ligne par événement, texte borné, jamais bloquant', async () => {
  const db = createFakeFirestore();
  assert.strictEqual(await G.journal(db, { orderId: 'O1', uid: 'u1', kind: 'created', to: 'pending', amount: 5, note: 'x'.repeat(900) }), true);
  const rows = (await db.collection(G.EVENTS_COL).get()).docs.map((d) => d.data());
  assert.strictEqual(rows.length, 1); assert.strictEqual(rows[0].orderId, 'O1'); assert.ok(rows[0].note.length <= 300); assert.strictEqual(rows[0].amount, 5);
  assert.strictEqual(await G.journal({ collection() { throw new Error('x'); } }, { orderId: 'O2' }), false);
});
