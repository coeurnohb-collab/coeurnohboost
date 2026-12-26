// Centre des tarifs : vue d'ensemble réelle, points de sauvegarde, différences, restauration — sans jamais toucher aux commandes ni aux soldes.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createPricingCenter } = require('../api/_lib/pricing-center');
const catalog = require('../catalog-data.js');

const ADMIN = 'ADM';
let T = Date.parse('2026-12-20T10:00:00.000Z');
const store = {}; let auto = 0;
const col = (n) => (store[n] = store[n] || {});
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
function mkDoc(c, id) {
  return {
    id, get: async () => ({ exists: col(c)[id] !== undefined, id, data: () => clone(col(c)[id]) }),
    set: async (d) => { col(c)[id] = clone(d); }, delete: async () => { delete col(c)[id]; }
  };
}
const fakeDb = {
  collection(name) {
    const mk = (filters, order, lim, sel) => ({
      where(f, op, v) { return mk(filters.concat([[f, op, v]]), order, lim, sel); },
      orderBy(f, d) { return mk(filters, [f, d], lim, sel); },
      limit(n) { return mk(filters, order, n, sel); },
      select() { return mk(filters, order, lim, true); },
      async get() {
        let ids = Object.keys(col(name)).filter((id) => filters.every(([f, op, v]) => { const x = col(name)[id][f]; if (x === undefined) return false; return op === '>=' ? String(x) >= String(v) : op === '<' ? String(x) < String(v) : x === v; }));
        if (order) ids.sort((a, b) => (String(col(name)[b][order[0]]).localeCompare(String(col(name)[a][order[0]]))) * (order[1] === 'asc' ? -1 : 1));
        if (lim) ids = ids.slice(0, lim);
        const docs = ids.map((id) => ({ id, data: () => clone(col(name)[id]) }));
        return { docs, empty: !docs.length, forEach: (fn) => docs.forEach(fn) };
      }
    });
    return Object.assign(mk([], null, null, false), { doc: (id) => mkDoc(name, id || 'a' + (++auto)), add: async (d) => { const id = 'a' + (++auto); col(name)[id] = clone(d); return mkDoc(name, id); } });
  },
  batch() { const ops = []; return { set: (r, d) => ops.push([r, d]), commit: async () => { for (const [r, d] of ops) await r.set(d); } }; }
};
const center = () => createPricingCenter({ db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, academyConfig: (d) => Object.assign({ pathCertPrice: 0, coursePackPrice: 2.5, plusPriceMonth: 5 }, d), commissions: [{ id: 'book', label: 'Livres', percent: 15 }], fallbackMap: { instagram: { followers: { standard: 111, premium: 222, vip: 333 } }, tiktok: { views: { standard: 9742, premium: 9744, vip: 9744 } } }, now: () => T });
const reset = () => {
  Object.keys(store).forEach((k) => delete store[k]); T = Date.parse('2026-12-20T10:00:00.000Z');
  store.pricing = {
    tiktok: { services: [{ type: 'followers', price: { standard: 9, premium: 12, vip: 15 } }] },
    site: { premiumPriceMonth: 25, domainPriceMonth: 5 },
    media_center: { big: 'x'.repeat(50) }
  };
  store.service_map = { tiktok: { followers: { standard: 9854, premium: 5760, vip: null }, likes: { standard: 5737, premium: 5737, vip: 5737 } } };
  store.bundle_pricing = { tiktok: { bundles: [{ index: 0, price: 3 }] } };
  store.app_config = { academy_ai: { pathCertPrice: 2 }, mockup_ai: { freeQuota: 3, priceUsd: 0.5 }, monitoring: { x: 1 } };
  store.orders = {
    o1: { createdAt: '2026-12-10T00:00:00.000Z', platform: 'TikTok', quantity: 1000, price: 9, mtpServiceId: 9854, mtpCost: 1.14, mtpCurrency: 'USD', status: 'completed', uid: 'u1' },
    o2: { createdAt: '2026-12-11T00:00:00.000Z', platform: 'TikTok', quantity: 1000, price: 9, mtpServiceId: 9854, mtpCost: 1.14, mtpCurrency: 'USD', status: 'completed', uid: 'u2' },
    o3: { createdAt: '2026-12-12T00:00:00.000Z', platform: 'TikTok', quantity: 100, price: 0.4, mtpServiceId: 5737, mtpCost: 0.6, mtpCurrency: 'USD', status: 'completed', uid: 'u2' },
    o4: { createdAt: '2026-12-12T00:00:00.000Z', platform: 'TikTok', quantity: 100, price: 9, mtpServiceId: 5760, mtpCost: 99, mtpCurrency: 'EUR', status: 'completed', uid: 'u2' }
  };
  store.wallet_transactions = { w1: { uid: 'u1', type: 'order_purchase', amount: -9 } };
  store.users = { u1: { balance: 12 } };
};

test('vue d’ensemble : prix actuels, ID fournisseur, coût observé, marge, alertes — rien d’inventé', async () => {
  reset();
  const r = await center().overview({ platform: 'tiktok' });
  assert.strictEqual(r.success, true);
  const f = r.rows.find((x) => x.type === 'followers');
  assert.deepStrictEqual(f.prices, { standard: 9, premium: 12, vip: 15 }, 'la surcharge de prix de l’admin est prise en compte');
  assert.deepStrictEqual(f.ids, { standard: 9854, premium: 5760, vip: null });
  assert.strictEqual(f.observed.standard.costPer1k, 1.14); assert.strictEqual(f.observed.standard.sellPer1k, 9);
  assert.strictEqual(f.margin.standard, 87.3, 'marge = (9 − 1,14) / 9');
  assert.strictEqual(f.observed.premium, null, 'la commande en euros n’est pas mélangée aux dollars');
  assert.strictEqual(f.margin.premium, null, 'pas de commande réelle = pas de marge affichée');
  const l = r.rows.find((x) => x.type === 'likes');
  assert.strictEqual(l.sharedId, true);
  assert.ok(l.margin.standard < 0, 'prix catalogue 0,77 $ / 1000 contre coût observé 6 $ / 1000 → marge négative');
  // Règle du serveur : plateforme absente de Firestore → fichier de secours ; type absent → fichier de secours ; case vide dans Firestore → manuel.
  const views = r.rows.find((x) => x.type === 'views');
  assert.deepStrictEqual(views.ids, { standard: 9742, premium: 9744, vip: 9744 }, 'type absent de Firestore : le fichier de secours s’applique, comme à la commande');
  const ig = (await center().overview({ platform: 'instagram' })).rows.find((x) => x.type === 'followers');
  assert.deepStrictEqual(ig.ids, { standard: 111, premium: 222, vip: 333 }, 'plateforme jamais importée : fichier de secours');
  const tk = r.platforms.find((p) => p.id === 'tiktok');
  assert.ok(tk.missingIds >= 1 && tk.belowCost >= 1);
  assert.ok(r.alerts.some((a) => a.level === 'bad') && r.alerts.some((a) => a.level === 'warn'));
  const o = (id) => r.others.find((x) => x.id === id);
  assert.strictEqual(o('premiumPriceMonth').value, 25); assert.strictEqual(o('businessProPrice').isDefault, true);
  assert.strictEqual(o('pathCertPrice').value, 2); assert.strictEqual(o('mockupPrice').value, 0.5);
  assert.deepStrictEqual(r.commissions, [{ id: 'book', label: 'Livres', percent: 15 }]);
});

test('point de sauvegarde : copie complète de la configuration, rien d’autre (ni commandes, ni soldes, ni contenus éditoriaux)', async () => {
  reset(); const c = center();
  const s = await c.op(ADMIN, { op: 'px_snapshot', label: 'Avant tout' });
  assert.strictEqual(s.success, true); assert.strictEqual(s.skipped, false);
  const doc = Object.values(store.admin_config_history)[0];
  const docs = JSON.parse(doc.docsJson);
  assert.deepStrictEqual(Object.keys(docs).sort(), ['app_config/academy_ai', 'app_config/mockup_ai', 'bundle_pricing/tiktok', 'pricing/site', 'pricing/tiktok', 'service_map/tiktok']);
  assert.strictEqual(doc.kind, 'manual'); assert.strictEqual(doc.label, 'Avant tout'); assert.strictEqual(doc.adminUid, ADMIN);
  // avant chaque modification automatique : un seul point en 20 secondes
  T += 1000;
  const a = await c.op(ADMIN, { op: 'px_snapshot', auto: true, label: 'Avant modification des tarifs' });
  assert.strictEqual(a.skipped, false);
  T += 2000;
  const b = await c.op(ADMIN, { op: 'px_snapshot', auto: true, label: 'Avant modification des tarifs' });
  assert.strictEqual(b.skipped, true, 'deux enregistrements rapprochés ne créent qu’un point');
  T += 60000;
  const d = await c.op(ADMIN, { op: 'px_snapshot', auto: true, label: 'Plus tard' });
  assert.strictEqual(d.skipped, false);
  assert.strictEqual(Object.keys(store.admin_config_history).length, 3);
  assert.rejects(() => c.op('intrus', { op: 'px_snapshot' }), /réservée à l’administrateur/);
});

test('différences puis restauration : la configuration revient, les commandes et les soldes ne bougent pas', async () => {
  reset(); const c = center();
  const snap = await c.op(ADMIN, { op: 'px_snapshot', label: 'Avant hausse' });
  // modifications faites ensuite par l'admin
  store.pricing.tiktok.services[0].price.standard = 20;
  store.service_map.tiktok.followers.standard = 1111;
  store.pricing.site.premiumPriceMonth = 99;
  store.pricing.nouvelle_plateforme = { services: [] };
  const ordersBefore = clone(store.orders), walletBefore = clone(store.wallet_transactions), usersBefore = clone(store.users);

  const d = await c.op(ADMIN, { op: 'px_diff', id: snap.id });
  const find = (p) => d.changes.find((x) => x.path === p);
  assert.deepStrictEqual([find('pricing/tiktok › services › followers › price › standard').before, find('pricing/tiktok › services › followers › price › standard').after], [9, 20]);
  assert.deepStrictEqual([find('service_map/tiktok › followers › standard').before, find('service_map/tiktok › followers › standard').after], [9854, 1111]);
  assert.deepStrictEqual([find('pricing/site › premiumPriceMonth').before, find('pricing/site › premiumPriceMonth').after], [25, 99]);
  assert.ok(find('pricing/nouvelle_plateforme › services'), 'un document ajouté depuis est signalé');
  assert.strictEqual(d.truncated, false);

  await assert.rejects(() => c.op(ADMIN, { op: 'px_restore', id: snap.id, reason: 'erreur' }), /Confirmation manquante/);
  await assert.rejects(() => c.op(ADMIN, { op: 'px_restore', id: snap.id, confirm: true, reason: 'x' }), /pourquoi/);
  await assert.rejects(() => c.op(ADMIN, { op: 'px_restore', id: 'inconnu', confirm: true, reason: 'erreur de saisie' }), /introuvable/);

  const r = await c.op(ADMIN, { op: 'px_restore', id: snap.id, confirm: true, reason: 'Hausse trop forte' });
  assert.strictEqual(r.success, true); assert.ok(r.restored >= 6);
  assert.strictEqual(store.pricing.tiktok.services[0].price.standard, 9);
  assert.strictEqual(store.service_map.tiktok.followers.standard, 9854);
  assert.strictEqual(store.pricing.site.premiumPriceMonth, 25);
  assert.deepStrictEqual(r.keptNewer, ['pricing/nouvelle_plateforme'], 'ce qui a été ajouté depuis n’est pas supprimé : l’admin est prévenu');
  assert.deepStrictEqual(store.orders, ordersBefore, 'aucune commande réécrite');
  assert.deepStrictEqual(store.wallet_transactions, walletBefore, 'aucune transaction réécrite');
  assert.deepStrictEqual(store.users, usersBefore, 'aucun solde touché');
  assert.strictEqual(store.pricing.media_center.big.length, 50, 'les contenus éditoriaux ne sont pas touchés');

  // un point « avant restauration » a été pris : on peut annuler la restauration
  const h = await c.op(ADMIN, { op: 'px_history' });
  assert.ok(h.items.some((x) => x.kind === 'before_restore'), 'point avant restauration');
  const rest = h.items.find((x) => x.kind === 'restore');
  assert.ok(rest && rest.reason === 'Hausse trop forte' && rest.restoredFrom === snap.id && rest.restorable === false);
  const before = h.items.find((x) => x.kind === 'before_restore');
  const back = await c.op(ADMIN, { op: 'px_restore', id: before.id, confirm: true, reason: 'Finalement non' });
  assert.strictEqual(store.pricing.tiktok.services[0].price.standard, 20, 'on peut revenir sur la restauration');
  assert.ok(Object.values(store.admin_audit || {}).some((x) => x.action === 'pricing_restore'), 'journal d’audit');
  assert.ok(back.restored > 0);
});

test('historique : les plus récents d’abord, sans la copie complète', async () => {
  reset(); const c = center();
  for (let i = 0; i < 3; i++) { await c.op(ADMIN, { op: 'px_snapshot', label: 'P' + i }); T += 1000; }
  const h = await c.op(ADMIN, { op: 'px_history', limit: 2 });
  assert.deepStrictEqual(h.items.map((x) => x.label), ['P2', 'P1']);
  assert.ok(!('docsJson' in h.items[0]));
});

test('les points de plus d’un an sont effacés, les récents gardés', async () => {
  reset(); const c = center();
  store.admin_config_history = { vieux: { at: '2025-01-01T00:00:00.000Z', kind: 'manual', label: 'Très vieux', docsJson: '{}' } };
  await c.op(ADMIN, { op: 'px_snapshot', label: 'Récent' });
  assert.strictEqual(store.admin_config_history.vieux, undefined);
  assert.strictEqual(Object.keys(store.admin_config_history).length, 1);
});

test('branché au serveur : réservé admin, jamais d’écriture sur commandes/soldes, au plus 12 fonctions api', () => {
  const core = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'payments-core.js'), 'utf8');
  assert.match(core, /indexOf\('px_'\) === 0\) return pricingCenter\.op\(ADMIN_UID, body\)/);
  assert.match(core, /if \(action === 'admin_manage'\) \{\s*\n\s*if \(uid !== ADMIN_UID\) throw/);
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'pricing-center.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/collection\('(orders|users|wallet_transactions|withdrawal_requests|topup_requests)'\)\.(doc|add)/.test(src), 'aucune écriture sur les commandes, soldes ou transactions');
  assert.ok(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length <= 12);
});
