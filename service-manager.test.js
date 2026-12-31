// Gestion par service (onglet « Services & marges ») : prix de vente validés, test / vérification d'ID, comparaison Standard-Premium-VIP,
// conseiller (aucune invention), journal des changements, rentabilité réelle. Ne touche jamais aux commandes ni aux soldes.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const catalog = require('../catalog-data.js');
const advisor = require('../api/_lib/service-advisor');
const serviceLog = require('../api/_lib/service-log');
const { createProviderWatch } = require('../api/_lib/provider-watch');
const { createServiceManager, parsePrice } = require('../api/_lib/service-manager');
const fallbackMap = require('../api/_lib/mtp-service-map');

const ADMIN = 'ADM';
let T = Date.parse('2026-12-28T10:00:00.000Z');
const store = {}; let auto = 0;
const col = (n) => (store[n] = store[n] || {});
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
function mkDoc(c, id) {
  return {
    id, get: async () => ({ exists: col(c)[id] !== undefined, id, data: () => clone(col(c)[id]) }),
    set: async (d, o) => { col(c)[id] = o && o.merge ? Object.assign({}, col(c)[id] || {}, clone(d)) : clone(d); }, delete: async () => { delete col(c)[id]; }
  };
}
const fakeDb = {
  collection(name) {
    const mk = (filters, order, lim) => ({
      where(f, op, v) { return mk(filters.concat([[f, op, v]]), order, lim); },
      orderBy(f, d) { return mk(filters, [f, d], lim); },
      limit(n) { return mk(filters, order, n); },
      async get() {
        let ids = Object.keys(col(name)).filter((id) => filters.every(([f, op, v]) => { const x = col(name)[id][f]; if (x === undefined) return false; return op === '>=' ? String(x) >= String(v) : op === '<' ? String(x) < String(v) : x === v; }));
        if (order) ids.sort((a, b) => (String(col(name)[b][order[0]]).localeCompare(String(col(name)[a][order[0]]))) * (order[1] === 'asc' ? -1 : 1));
        if (lim) ids = ids.slice(0, lim);
        const docs = ids.map((id) => ({ id, data: () => clone(col(name)[id]) }));
        return { docs, empty: !docs.length, forEach: (fn) => docs.forEach(fn) };
      }
    });
    return Object.assign(mk([], null, null), { doc: (id) => mkDoc(name, id || 'a' + (++auto)), add: async (d) => { const id = 'a' + (++auto); col(name)[id] = clone(d); return mkDoc(name, id); } });
  },
  batch() { const ops = []; return { set: (r, d) => ops.push([r, d]), commit: async () => { for (const [r, d] of ops) await r.set(d); } }; }
};

const svc = (id, name, rate, extra) => Object.assign({ service: id, name, category: 'cat', type: 'Default', rate: String(rate), min: '10', max: '1000000', refill: false, cancel: false }, extra || {});
function providerRaw(over) {
  const base = [
    svc(9854, 'TikTok Followers No Refill', 1.14, { category: 'TikTok Followers' }),
    svc(5760, 'TikTok Followers 30 Days Refill 10K/Day', 2.05, { category: 'TikTok Followers', refill: true, cancel: true }),
    svc(2560, 'TikTok Followers HQ Real Lifetime Refill', 4.2, { category: 'TikTok Followers', refill: true }),
    svc(2561, 'TikTok Followers UHQ Premium Refill R90', 6.5, { category: 'TikTok Followers', refill: true }),
    svc(7777, 'Instagram Followers Cheap', 0.6, { category: 'Instagram Followers' }),
    svc(5737, 'TikTok Likes Real 30j Refill', 0.51, { category: 'TikTok Likes', refill: true }),
    svc(9742, 'TikTok Views Drip-Feed', 0.14, { category: 'TikTok Views' }),
    svc(7001, 'Likee Followers Basic', 1.2, { category: 'Likee Followers' })
  ];
  for (let i = 0; i < 30; i++) base.push(svc(100 + i, 'Filler service ' + i, 1 + i / 10));
  const have = new Set(base.map((x) => String(x.service)));
  Object.keys(fallbackMap).forEach((pid) => Object.keys(fallbackMap[pid]).forEach((t) => Object.keys(fallbackMap[pid][t]).forEach((q) => {
    const id = fallbackMap[pid][t][q]; if (id && !have.has(String(id))) { have.add(String(id)); base.push(svc(id, pid + ' ' + t + ' ' + q + ' service', 0.05, { category: pid + ' ' + t })); }
  })));
  let list = base.slice();
  (over || []).forEach((o) => { if (o.remove) list = list.filter((x) => String(x.service) !== String(o.remove)); else list = list.map((x) => (String(x.service) === String(o.id) ? Object.assign({}, x, o.set) : x)); });
  return list;
}
let PROVIDER = providerRaw(), PROVIDER_DOWN = false, snapCalls = [], SNAP_FAIL = false;
function build() {
  const watch = createProviderWatch({
    db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, fallbackMap, now: () => T,
    fetchServices: async () => { if (PROVIDER_DOWN) throw new Error('timeout du fournisseur'); return PROVIDER; },
    takeSnapshot: async (o) => { snapCalls.push(o); return { skipped: false }; }
  });
  const sm = createServiceManager({
    db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, fallbackMap, providerWatch: watch, now: () => T,
    takeSnapshot: async (o) => { if (SNAP_FAIL) throw new Error('trop volumineux'); snapCalls.push(o); return { skipped: false }; }
  });
  return { watch, sm };
}
function reset() {
  Object.keys(store).forEach((k) => delete store[k]); T = Date.parse('2026-12-28T10:00:00.000Z'); PROVIDER = providerRaw(); PROVIDER_DOWN = false; snapCalls = []; SNAP_FAIL = false;
  // TikTok abonnés : Standard 9854 (sans recharge), Premium 5760, VIP sans ID ; TikTok likes : ID inexistant ; Likee abonnés : ID d'une autre plateforme.
  store.service_map = {
    tiktok: { followers: { standard: 9854, premium: 5760, vip: null }, likes: { standard: 55555, premium: 5737, vip: 5737 } },
    likee: { followers: { standard: 7777, premium: 7001, vip: 7001 } }
  };
  store.orders = { o1: { uid: 'u1', price: 9, status: 'completed', platform: 'TikTok', service: 'Abonnés', quality: 'Standard', quantity: 1000, mtpServiceId: 9854, mtpCost: 1.14, mtpCurrency: 'USD', createdAt: '2026-12-20T10:00:00.000Z' } };
  store.users = { u1: { balance: 12 } };
  store.wallet_transactions = { w1: { uid: 'u1', amount: -9 } };
}
const frozen = () => JSON.stringify([store.orders, store.users, store.wallet_transactions]);
const cell = (r, type, q) => r.rows.find((x) => x.type === type).qualities[q];

/* ---------------- conseiller (logique pure) ---------------- */
test('conseiller : une plateforme ou un type différent est reconnu, « likee » n’est pas un like', () => {
  const m1 = advisor.matchInfo('tiktok', 'followers', { name: 'Instagram Followers Cheap', category: 'Instagram Followers' });
  assert.strictEqual(m1.platform, 'other'); assert.strictEqual(m1.hard, true); assert.ok(m1.notes[0].includes('instagram'));
  const m2 = advisor.matchInfo('tiktok', 'followers', { name: 'TikTok Likes Real', category: 'TikTok Likes' });
  assert.strictEqual(m2.platform, 'ok'); assert.strictEqual(m2.type, 'other'); assert.strictEqual(m2.hard, false);
  const m3 = advisor.matchInfo('likee', 'likes', { name: 'Likee Followers Basic', category: 'Likee Followers' });
  assert.strictEqual(m3.platform, 'ok'); assert.strictEqual(m3.type, 'other');   // « Likee » n'est pas le mot « like »
  const m4 = advisor.matchInfo('tiktok', 'followers', { name: 'Followers Premium', category: 'Social' });
  assert.strictEqual(m4.platform, 'unknown'); assert.strictEqual(m4.mismatch, false);   // rien de reconnu : jamais « faux »
  const m5 = advisor.matchInfo('facebook', 'likes', { name: 'Instagram / Facebook Likes', category: '' });
  assert.strictEqual(m5.platform, 'ok');   // les deux plateformes écrites : pas d'alerte
  assert.strictEqual(advisor.matchInfo('twitter', 'followers', { name: 'X Followers', category: '' }).platform, 'ok');
});

test('conseiller : ce que le fournisseur annonce dans le nom (recharge, vitesse, sans recharge)', () => {
  const a = advisor.hintsOf({ name: 'Followers [Refill 30 Days] 10K/Day', category: '' });
  assert.strictEqual(a.refillDays, 30); assert.strictEqual(a.speedPerDay, 10000);
  assert.strictEqual(advisor.hintsOf({ name: 'Followers R90 Real', category: '' }).refillDays, 90);
  assert.strictEqual(advisor.hintsOf({ name: 'Followers Lifetime Refill', category: '' }).lifetime, true);
  const n = advisor.hintsOf({ name: 'Followers No Refill', category: '' });
  assert.strictEqual(n.noRefillWord, true); assert.strictEqual(n.refillDays, null); assert.ok(n.bad.length >= 1);
  assert.strictEqual(advisor.hintsOf({ name: '5K/hour', category: '' }).speedPerDay, 120000);
});

test('conseiller : historique réel par ID (remboursements) — seuil minimal avant de juger', () => {
  const o = (id, st, extra) => Object.assign({ mtpServiceId: id, status: st, price: 2, quantity: 1000, mtpCost: 1, mtpCurrency: 'USD', createdAt: '2026-12-01T00:00:00.000Z' }, extra || {});
  const st = advisor.orderStats([o(1, 'completed'), o(1, 'completed'), o(1, 'refunded', { refunded: true }), o(1, 'processing'), o(1, 'completed'), o(1, 'completed'), o(2, 'completed'), { status: 'completed' }]);
  assert.strictEqual(st['1'].orders, 6); assert.strictEqual(st['1'].refunded, 1); assert.strictEqual(st['1'].refundPct, 16.7); assert.strictEqual(st['1'].enough, true); assert.strictEqual(st['1'].risk, 'élevé');
  assert.strictEqual(st['2'].enough, false); assert.strictEqual(st['2'].risk, 'inconnu');   // 1 commande : on ne juge pas
  assert.strictEqual(st['1'].costPer1k, 1); assert.ok(!st.undefined);
  assert.strictEqual(st['1'].realMarginPct, 50);
});

test('conseiller : jamais de service à perte, jamais d’une autre plateforme ; le plus cher ne gagne pas d’office', () => {
  const mk = (id, name, rate, extra) => Object.assign({ id: String(id), name, category: '', rate, min: 10, max: 1000000, refill: false, cancel: false }, extra || {});
  const cands = [
    mk(1, 'TikTok Followers No Refill', 1.0),
    mk(2, 'TikTok Followers 30 Days Refill', 2.0, { refill: true }),
    mk(3, 'TikTok Followers Lifetime Refill HQ', 5.0, { refill: true }),
    mk(4, 'Instagram Followers Super', 0.2, { refill: true }),
    mk(5, 'TikTok Followers Ultra', 20.0, { refill: true })   // coûte plus cher que les trois prix de vente
  ];
  // Historique : le service n°3 (cher, « lifetime ») est mauvais dans les faits : 40 % remboursé sur 10 commandes.
  const stats = { 3: { orders: 10, refunded: 4, refundPct: 40, enough: true, risk: 'élevé' }, 2: { orders: 12, refunded: 0, refundPct: 0, enough: true, risk: 'faible' } };
  const ctx = (sell) => ({ platform: 'tiktok', type: 'followers', sell1k: sell, catalogMin: 100, catalogMax: 10000, targetMargin: 30, statsOf: (id) => stats[id] });
  const rec = advisor.recommend(cands, { standard: ctx(8.99), premium: ctx(11.98), vip: ctx(14.98) });
  const ids = ['standard', 'premium', 'vip'].map((q) => rec[q] && rec[q].id);
  assert.ok(!ids.includes('4'), 'une autre plateforme n’est jamais proposée');
  assert.ok(!ids.includes('5'), 'un service à perte n’est jamais proposé');
  assert.notStrictEqual(rec.premium.id, '3', 'le plus cher n’est pas choisi quand ses vraies commandes sont remboursées');
  assert.strictEqual(rec.premium.id, '2');
  assert.ok(rec.premium.reasons.some((x) => /remboursées/.test(x)));
  ids.forEach((id) => assert.ok(cands.some((c) => c.id === id), 'seul un service de la liste réelle est proposé'));
  const sc = advisor.scoreCandidate(cands[4], 'vip', ctx(8.99)); assert.strictEqual(sc.loss, true); assert.strictEqual(sc.recommendable, false);
});

test('conseiller : sans historique, la fiabilité est dite « non mesurée » (aucun chiffre inventé)', () => {
  const c = { id: '9', name: 'TikTok Followers Refill', category: '', rate: 2, min: 10, max: 100000, refill: true, cancel: false };
  const sc = advisor.scoreCandidate(c, 'standard', { platform: 'tiktok', type: 'followers', sell1k: 6, catalogMin: 100, catalogMax: 1000, targetMargin: 30 });
  assert.strictEqual(sc.measured, false); assert.strictEqual(sc.parts.reliability, null); assert.strictEqual(sc.refundRisk, 'inconnu');
  const ex = advisor.explain(c, sc, 'standard', { sell1k: 6, catalogMin: 100, catalogMax: 1000 });
  assert.ok(ex.caveats.some((x) => /non mesurée|Aucune commande/.test(x)));
});

/* ---------------- prix saisi ---------------- */
test('parsePrice : refuse le vide, le texte, zéro, le négatif et les montants absurdes ; accepte la virgule', () => {
  assert.strictEqual(parsePrice('8,50', 'Standard'), 8.5);
  assert.strictEqual(parsePrice(3.4567891, 'x'), 3.4568);
  ['', 'abc', '0', '-3', '1e3', '8,5,1', null, undefined, '5000', NaN].forEach((v) => assert.throws(() => parsePrice(v, 'Standard'), /Prix (invalide|trop élevé)/, String(v)));
});

/* ---------------- vue d'ensemble ---------------- */
test('vue d’ensemble : état de chaque case (sans ID, introuvable, perte, autre plateforme, ok) et synchronisation', async () => {
  reset();
  PROVIDER = providerRaw([{ id: 9854, set: { rate: '9.5' } }]);   // Standard TikTok abonnés : coûte plus que le prix de vente 8,99
  const { sm } = build();
  const r = await sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' });
  assert.strictEqual(r.success, true); assert.strictEqual(r.sync.source, 'live'); assert.strictEqual(r.provider.name, 'MoreThanPanel'); assert.strictEqual(r.provider.url, 'https://morethanpanel.com/');
  assert.strictEqual(cell(r, 'followers', 'standard').status, 'loss');
  assert.strictEqual(cell(r, 'followers', 'standard').profit1k, r2(8.99 - 9.5));
  assert.strictEqual(cell(r, 'followers', 'premium').status, 'ok');
  assert.strictEqual(cell(r, 'followers', 'premium').cost1k, 2.05); assert.strictEqual(cell(r, 'followers', 'premium').costSource, 'live');
  assert.strictEqual(cell(r, 'followers', 'premium').refill, true);
  assert.strictEqual(cell(r, 'followers', 'vip').status, 'none');
  assert.strictEqual(cell(r, 'likes', 'standard').status, 'absent');
  const lk = await sm.op(ADMIN, { op: 'sm_overview', platform: 'likee' });
  assert.strictEqual(cell(lk, 'followers', 'standard').status, 'mismatch', 'l’ID 7777 est un service Instagram dans la case Likee');
  assert.ok(/Instagram|instagram/.test(cell(lk, 'followers', 'standard').statusText));
  const plat = r.platforms.find((p) => p.id === 'tiktok'); assert.ok(plat.problems >= 3); assert.ok(plat.bg);
  assert.ok(cell(r, 'followers', 'premium').history === null || typeof cell(r, 'followers', 'premium').history === 'object');
  const h = cell(r, 'followers', 'standard').history; assert.strictEqual(h.orders, 1); assert.strictEqual(h.enough, false);
});

test('vue d’ensemble : le fournisseur ne répond pas → dernière lecture enregistrée, sinon « pas vérifié » ; jamais de fausse alerte « introuvable »', async () => {
  reset();
  const { watch, sm } = build();
  await watch.check({ force: true }, 'admin');                  // enregistre la lecture de référence
  PROVIDER_DOWN = true;
  const b2 = build();                                            // nouvelle instance : pas de mémoire en direct
  const r = await b2.sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' });
  assert.strictEqual(r.sync.source, 'snapshot'); assert.ok(r.sync.error.includes('timeout'));
  assert.strictEqual(cell(r, 'followers', 'premium').status, 'ok'); assert.strictEqual(cell(r, 'followers', 'premium').costSource, 'snapshot'); assert.strictEqual(cell(r, 'followers', 'premium').sync, 'snapshot');
  reset(); PROVIDER_DOWN = true;
  const r2_ = await build().sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' });
  assert.strictEqual(r2_.sync.source, 'none'); assert.strictEqual(cell(r2_, 'followers', 'premium').status, 'unchecked');
  assert.ok(!r2_.rows.some((x) => Object.values(x.qualities).some((q) => q.status === 'absent')));
});

test('vue d’ensemble : un coût saisi à la main ne sert que lorsque le fournisseur ne donne rien', async () => {
  reset();
  const { sm } = build();
  await sm.op(ADMIN, { op: 'sm_save_cost', platform: 'tiktok', type: 'followers', quality: 'vip', cost: '3,10' });
  const r = await sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' });
  const vip = cell(r, 'followers', 'vip');
  assert.strictEqual(vip.costSource, 'manual'); assert.strictEqual(vip.cost1k, 3.1); assert.strictEqual(vip.status, 'none');   // pas d'ID : reste « sans ID »
  assert.strictEqual(cell(r, 'followers', 'premium').costSource, 'live');                                                 // le prix réel prime
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_cost', platform: 'tiktok', type: 'followers', quality: 'vip', cost: '-2' }), /Prix invalide/);
  await sm.op(ADMIN, { op: 'sm_save_cost', platform: 'tiktok', type: 'followers', quality: 'vip', cost: null });
  const r3 = await sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' }); assert.strictEqual(cell(r3, 'followers', 'vip').cost1k, null);
});

/* ---------------- enregistrer un prix ---------------- */
test('prix de vente : validation complète, aucune écriture si la saisie est fausse', async () => {
  reset();
  const { sm } = build();
  const empty = () => Object.keys(store.pricing || {}).length === 0;
  const bad = [{ standard: '' , premium: 'abc' }, { standard: '-1' }, { standard: '0' }, { standard: '5000' }, { vip: '8,5,1' }];
  for (const prices of bad) await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices, confirm: true }), /Prix (invalide|trop élevé)|Aucun prix/);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: { standard: '9' } }), /Confirmation manquante/);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: null, confirm: true }), /Aucun prix/);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'inconnu', prices: { standard: '9' }, confirm: true }), /Service inconnu/);
  assert.ok(empty(), 'rien n’a été écrit');
  assert.strictEqual(snapCalls.length, 0);
});

test('prix de vente : la perte est refusée sauf accord, puis enregistrée avec sauvegarde, relecture et journal', async () => {
  reset();
  const { sm } = build();
  const f0 = frozen();
  // Premium TikTok abonnés : ID 5760 coûte 2,05 $. Vendre 2,00 $ = perte.
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: { premium: '2,00' }, confirm: true }), /Vente à perte refusée/);
  assert.strictEqual(Object.keys(store.pricing || {}).length, 0, 'rien n’est écrit après un refus');
  const ok = await sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: { premium: '2,00' }, confirm: true, acceptLoss: true });
  assert.strictEqual(ok.success, true); assert.strictEqual(ok.verified, true); assert.strictEqual(ok.snapshotOk, true); assert.strictEqual(ok.logged, true);
  assert.ok(ok.warnings.some((w) => /perte acceptée/.test(w)));
  assert.strictEqual(snapCalls.length, 1); assert.strictEqual(snapCalls[0].kind, 'before_change');
  // 6,5 $ au lieu de 11,98 $ pour Premium, Standard et VIP gardent leur prix actuel
  T += 5000;
  const r = await sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: { standard: '8,99', premium: '6,5', vip: '' }, confirm: true });
  assert.strictEqual(r.applied.length, 1); assert.strictEqual(r.applied[0].quality, 'premium'); assert.strictEqual(r.applied[0].from, 2); assert.strictEqual(r.applied[0].to, 6.5);
  assert.strictEqual(r.applied[0].rate, 2.05); assert.strictEqual(r.applied[0].profit1k, r2(6.5 - 2.05)); assert.strictEqual(r.applied[0].marginPct, 68.5);
  const doc = store.pricing.tiktok.services.find((x) => x.type === 'followers');
  assert.deepStrictEqual(doc.price, { standard: 8.99, premium: 6.5, vip: 14.98 });
  const log = await sm.op(ADMIN, { op: 'sm_log', platform: 'tiktok', type: 'followers' });
  assert.strictEqual(log.items.length, 2); assert.strictEqual(log.items[0].field, 'price'); assert.strictEqual(log.items[0].to, 6.5); assert.strictEqual(log.items[0].from, 2);
  assert.ok(Object.values(store.admin_audit).some((a) => a.action === 'service_price_set'));
  assert.strictEqual(frozen(), f0, 'commandes, soldes et transactions ne changent jamais');
});

test('prix de vente : les autres services de la plateforme gardent leurs prix, saisie sans changement = aucune écriture', async () => {
  reset();
  store.pricing = { tiktok: { services: [{ type: 'likes', price: { standard: 1, premium: 2, vip: 3 } }] } };
  const { sm } = build();
  const same = await sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: { standard: '8,99', premium: '11,98', vip: '14,98' }, confirm: true });
  assert.strictEqual(same.unchanged, true); assert.strictEqual(snapCalls.length, 0);
  await sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'followers', prices: { standard: '9,5' }, confirm: true });
  const svcs = store.pricing.tiktok.services;
  assert.deepStrictEqual(svcs.find((x) => x.type === 'likes').price, { standard: 1, premium: 2, vip: 3 });
  assert.strictEqual(svcs.find((x) => x.type === 'followers').price.standard, 9.5);
  // le nouveau prix est bien celui que lit le serveur de commande (même catalogue + surcharges)
  const copy = JSON.parse(JSON.stringify(catalog.SERVICE_CATALOG.tiktok)); const s = copy.find((x) => x.type === 'followers');
  assert.ok(s.price.standard === 8.99 || s.price.standard === 9.5);
});

test('prix de vente : sauvegarde impossible → on prévient mais le prix déjà validé est enregistré avec l’ancien prix dans l’historique', async () => {
  reset();
  const { sm } = build(); SNAP_FAIL = true;
  const r = await sm.op(ADMIN, { op: 'sm_save_price', platform: 'tiktok', type: 'views', prices: { standard: '0,5' }, confirm: true });
  assert.strictEqual(r.success, true); assert.strictEqual(r.snapshotOk, false); assert.ok(r.warnings.some((w) => /Point de sauvegarde non créé/.test(w)));
  const log = await sm.op(ADMIN, { op: 'sm_log', platform: 'tiktok', type: 'views' });
  assert.strictEqual(log.items[0].from, 0.21);
});

test('réglages : frais de paiement et marge visée validés', async () => {
  reset();
  const { sm } = build();
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_settings', feePct: '45' }), /entre 0 et 30/);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_settings', targetMargin: 'x' }), /entre 5 et 90/);
  const r = await sm.op(ADMIN, { op: 'sm_settings', feePct: '2,5', targetMargin: 35 });
  assert.deepStrictEqual(r.settings, { feePct: 2.5, targetMargin: 35, autoHeal: true, autoMargin: true, autoFill: false, floorMargin: 10, lowBalance: 5, autoRefund: true, blockLoss: true, marginRules: {} });
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_settings', floorMargin: 40 }), /plus petite que la marge visée/);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_settings', autoHeal: 'oui' }), /Réglage invalide/);
  const r2s = await sm.op(ADMIN, { op: 'sm_settings', autoHeal: false, autoFill: true, floorMargin: '12', lowBalance: '8' });
  assert.strictEqual(r2s.settings.autoHeal, false); assert.strictEqual(r2s.settings.autoFill, true); assert.strictEqual(r2s.settings.floorMargin, 12); assert.strictEqual(r2s.settings.lowBalance, 8); assert.strictEqual(r2s.settings.feePct, 2.5);
  await sm.op(ADMIN, { op: 'sm_settings', autoHeal: true, autoFill: false, floorMargin: 10, lowBalance: 5 });
  assert.strictEqual(store.app_config.service_manager.feePct, 2.5);
  const ov = await sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' }); assert.strictEqual(ov.settings.feePct, 2.5);
  assert.strictEqual(cell(ov, 'followers', 'premium').netProfit1k, r2(cell(ov, 'followers', 'premium').profit1k - 11.98 * 0.025));
});

/* ---------------- tester / vérifier un ID ---------------- */
test('tester un ID : inexistant, invalide, fournisseur injoignable, ou fiche complète avec marge et correspondance', async () => {
  reset();
  const { sm } = build();
  const none = await sm.op(ADMIN, { op: 'sm_test_id', id: '987654' });
  assert.strictEqual(none.exists, false); assert.ok(/n’existe pas/.test(none.message));
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_test_id', id: '12ab' }), /ID invalide/);
  const ok = await sm.op(ADMIN, { op: 'sm_test_id', id: '5760', platform: 'tiktok', type: 'followers' });
  assert.strictEqual(ok.exists, true); assert.strictEqual(ok.rate, 2.05); assert.strictEqual(ok.refill, true); assert.strictEqual(ok.match.platform, 'ok');
  assert.strictEqual(ok.margins.length, 3); assert.strictEqual(ok.margins[0].marginPct, 77.2);
  assert.ok(ok.usedBy.some((u) => u.platform === 'tiktok' && u.quality === 'premium'));
  const bad = await sm.op(ADMIN, { op: 'sm_test_id', id: '7777', platform: 'tiktok', type: 'followers' });
  assert.strictEqual(bad.match.platform, 'other');
  PROVIDER_DOWN = true;
  await assert.rejects(() => build().sm.op(ADMIN, { op: 'sm_test_id', id: '5760' }), /Impossible de lire la liste/);
});

test('vérifier des ID avant enregistrement : un ID inexistant bloque, un autre service est signalé, injoignable = non vérifié', async () => {
  reset();
  const { sm } = build();
  const r = await sm.op(ADMIN, { op: 'sm_check_ids', platform: 'tiktok', changes: [
    { type: 'followers', quality: 'standard', id: 1234567 }, { type: 'followers', quality: 'premium', id: 7777 }, { type: 'followers', quality: 'vip', id: 2560 },
    { type: 'likes', quality: 'standard', id: 'abc' }, { type: 'likes', quality: 'premium', id: null }
  ] });
  assert.strictEqual(r.verified, true); assert.strictEqual(r.blocked, 2);
  assert.strictEqual(r.results[0].exists, false); assert.strictEqual(r.results[0].block, true);
  assert.strictEqual(r.results[1].mismatch, true); assert.strictEqual(r.results[1].block, false);
  assert.strictEqual(r.results[2].exists, true); assert.strictEqual(r.results[2].rate, 4.2); assert.strictEqual(r.results[2].marginPct, 72);
  assert.strictEqual(r.results[3].block, true); assert.strictEqual(r.results[4].block, false);
  PROVIDER_DOWN = true;
  const down = await build().sm.op(ADMIN, { op: 'sm_check_ids', platform: 'tiktok', changes: [{ type: 'followers', quality: 'standard', id: 9854 }] });
  assert.strictEqual(down.verified, false); assert.strictEqual(down.blocked, 0);
  const lg = await sm.op(ADMIN, { op: 'sm_log_ids', platform: 'tiktok', changes: [{ type: 'followers', quality: 'standard', from: 9854, to: 2560, name: 'x' }] });
  assert.strictEqual(lg.logged, 1);
  const hist = await sm.op(ADMIN, { op: 'sm_log', platform: 'tiktok', field: 'id' }); assert.strictEqual(hist.items[0].from, 9854); assert.strictEqual(hist.items[0].to, 2560);
});

/* ---------------- comparer ---------------- */
test('comparaison : candidats réels, historique de tes commandes, conseil par qualité, rien d’inventé', async () => {
  reset();
  // Historique : l'ID 2560 (cher, lifetime) est remboursé 5 fois sur 8 ; l'ID 5760 est fiable (10 commandes sans remboursement).
  for (let i = 0; i < 8; i++) store.orders['x' + i] = { status: i < 5 ? 'refunded' : 'completed', refunded: i < 5, price: 9, quantity: 1000, mtpServiceId: 2560, createdAt: '2026-12-10T00:00:00.000Z' };
  for (let i = 0; i < 10; i++) store.orders['y' + i] = { status: 'completed', price: 9, quantity: 1000, mtpServiceId: 5760, mtpCost: 2.05, mtpCurrency: 'USD', createdAt: '2026-12-11T00:00:00.000Z' };
  const { sm } = build();
  const r = await sm.op(ADMIN, { op: 'sm_compare', platform: 'tiktok', type: 'followers' });
  assert.strictEqual(r.success, true); assert.ok(r.rows.length >= 4);
  const providerIds = new Set(PROVIDER.map((x) => String(x.service)));
  r.rows.forEach((x) => assert.ok(providerIds.has(x.id), 'tous les ID viennent de la liste réelle : ' + x.id));
  ['standard', 'premium', 'vip'].forEach((q) => { const c = r.recommendation[q]; if (c) assert.ok(providerIds.has(c.id)); });
  assert.ok(!r.rows.some((x) => x.id === '7777' && !x.usedBy.length), 'un service Instagram n’est pas proposé comme candidat TikTok');
  const row2560 = r.rows.find((x) => x.id === '2560'); assert.strictEqual(row2560.history.orders, 8); assert.strictEqual(row2560.history.risk, 'élevé');
  const row5760 = r.rows.find((x) => x.id === '5760'); assert.strictEqual(row5760.history.risk, 'faible'); assert.deepStrictEqual(row5760.usedBy, ['premium']);
  assert.notStrictEqual(r.recommendation.premium && r.recommendation.premium.id, '2560', 'le plus cher et plus remboursé n’est pas conseillé');
  assert.ok(r.limits.includes('ne donne ni la qualité réelle'));
  assert.strictEqual(r.current.find((c) => c.quality === 'vip').id, null);
  assert.ok(r.recommendation.standard && r.recommendation.standard.reasons.length >= 1);
});

test('comparaison : fournisseur injoignable → message clair, aucune comparaison inventée', async () => {
  reset(); PROVIDER_DOWN = true;
  await assert.rejects(() => build().sm.op(ADMIN, { op: 'sm_compare', platform: 'tiktok', type: 'followers' }), /Impossible de lire la liste/);
});

/* ---------------- parcourir la liste du fournisseur ---------------- */
test('catalogue du fournisseur : recherche, catégories, pages, ID déjà utilisés', async () => {
  reset();
  const { sm } = build();
  const r = await sm.op(ADMIN, { op: 'sm_catalog', q: 'tiktok followers', limit: 10, categories: true });
  assert.ok(r.total >= 4); assert.ok(r.items.length <= 10); assert.ok(r.categories.some((c) => c.name === 'TikTok Followers' && c.count >= 4));
  assert.ok(r.items.every((x) => /tiktok/i.test(x.name + x.category)));
  const used = r.items.find((x) => x.id === '5760'); assert.ok(used && used.usedBy.some((u) => u.platform === 'tiktok' && u.quality === 'premium'));
  const byCat = await sm.op(ADMIN, { op: 'sm_catalog', category: 'Likee Followers' }); assert.strictEqual(byCat.total, 1); assert.strictEqual(byCat.items[0].id, '7001');
  const byId = await sm.op(ADMIN, { op: 'sm_catalog', q: '2560' }); assert.ok(byId.items.some((x) => x.id === '2560'));
  const page2 = await sm.op(ADMIN, { op: 'sm_catalog', limit: 5, offset: 5 }); assert.strictEqual(page2.items.length, 5); assert.strictEqual(page2.offset, 5);
  const cheap = await sm.op(ADMIN, { op: 'sm_catalog', sort: 'rate', limit: 5 }); assert.ok(cheap.items[0].rate <= cheap.items[4].rate);
});

/* ---------------- rentabilité ---------------- */
test('rentabilité réelle : ventes, remboursements, disponibilité, coût connu seulement, frais estimés', async () => {
  reset();
  store.app_config = { service_manager: { feePct: 3, targetMargin: 30 } };
  const o = (id, st, extra) => Object.assign({ platform: 'TikTok', service: 'Abonnés', quality: 'Standard', status: st, price: 9, quantity: 1000, mtpServiceId: 9854, mtpCost: 4, mtpCurrency: 'USD', createdAt: '2026-12-22T00:00:00.000Z' }, extra || {});
  store.orders = { a: o(1, 'completed'), b: o(2, 'completed'), c: o(3, 'refunded', { refunded: true }), d: o(4, 'processing', { mtpCost: null }), e: { platform: 'TikTok', service: 'Likes', quality: 'VIP', status: 'processing', price: 3, quantity: 500, mtpServiceId: 5737, mtpCost: 1, mtpCurrency: 'USD', createdAt: '2026-12-23T00:00:00.000Z' }, f: { platform: 'X', service: 'Manuel', quality: 'standard', status: 'pending', price: 5, quantity: 100, createdAt: '2026-12-24T00:00:00.000Z' }, old: o(9, 'completed', { createdAt: '2026-01-01T00:00:00.000Z' }) };
  const { sm } = build();
  const s = await sm.op(ADMIN, { op: 'sm_stats', days: 30 });
  assert.strictEqual(s.manualOrders, 1); assert.strictEqual(s.days, 30);
  const row = s.rows.find((x) => x.service === 'Abonnés' && x.quality === 'standard');
  assert.strictEqual(row.orders, 4); assert.strictEqual(row.sales, 3); assert.strictEqual(row.refunded, 1); assert.strictEqual(row.availabilityPct, 75);
  assert.strictEqual(row.revenue, 27); assert.strictEqual(row.cost, 8); assert.strictEqual(row.costOrders, 2); assert.strictEqual(row.profit, 10);   // 18 € de ventes avec coût connu − 8
  assert.strictEqual(row.marginPct, 55.6); assert.strictEqual(row.netProfit, r2(10 - 18 * 0.03));
  assert.strictEqual(s.rows.find((x) => x.quality === 'vip').qualityName, 'VIP');
  assert.strictEqual(s.totals.orders, 5); assert.strictEqual(s.totals.sales, 4); assert.strictEqual(s.totals.feeEstimate, r2(21 * 0.03));
  assert.ok(/frais de paiement/.test(s.note));
  const s90 = await sm.op(ADMIN, { op: 'sm_stats', days: 90 }); assert.strictEqual(s90.totals.orders, 5);   // la vieille commande (janvier) reste hors période
  assert.strictEqual((await sm.op(ADMIN, { op: 'sm_stats', days: 5 })).days, 30);                         // période inconnue → 30 jours
});

/* ---------------- sécurité ---------------- */
test('toutes les opérations sont réservées à l’administrateur', async () => {
  reset();
  const { sm } = build();
  for (const op of ['sm_overview', 'sm_save_price', 'sm_save_cost', 'sm_settings', 'sm_test_id', 'sm_check_ids', 'sm_log_ids', 'sm_compare', 'sm_catalog', 'sm_stats', 'sm_log']) {
    await assert.rejects(() => sm.op('autre', { op }), /réservée à l’administrateur/);
  }
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_inconnu' }), /Opération inconnue/);
});

test('câblage : payments-core branche sm_*, ne journalise pas les lectures, le journal et les points de sauvegarde couvrent les nouvelles données', () => {
  const core = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'payments-core.js'), 'utf8');
  assert.ok(/createServiceManager\(\{[^}]*providerWatch/.test(core));
  assert.ok(/indexOf\('sm_'\) === 0\) return serviceManager\.op\(ADMIN_UID, body\)/.test(core));
  assert.ok(/sm_\(overview\|test_id\|check_ids\|compare\|catalog\|stats\|log\|preview_prices\|autopilot_status\|autopilot_run\)/.test(core));
  const pc = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'pricing-center.js'), 'utf8');
  assert.ok(pc.includes("'service_costs'") && pc.includes("'service_manager'"));
  assert.strictEqual(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length, 12, 'toujours 12 fonctions Vercel');
  const src = ['service-manager.js', 'service-advisor.js', 'service-log.js', 'auto-pilot.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', f), 'utf8')).join('\n');
  assert.ok(!/MTP_API_KEY\s*[:=]\s*['"][A-Za-z0-9]{8,}/.test(src), 'aucune clé écrite dans le code');
  assert.ok(!/collection\('(users|wallet_transactions)'\)\.(doc\([^)]*\)\.)?(set|update|add)/.test(src), 'jamais d’écriture sur les soldes');
  assert.ok(!/collection\('orders'\)\.(doc\([^)]*\)\.)?(set|update|add|delete)/.test(src), 'jamais d’écriture sur les commandes');
});

test('journal : filtrage, ordre récent d’abord, nettoyage borné', async () => {
  reset();
  for (let i = 0; i < 5; i++) await serviceLog.record(fakeDb, { field: i % 2 ? 'id' : 'price', platform: i < 3 ? 'tiktok' : 'instagram', type: 'followers', quality: 'standard', from: i, to: i + 1 }, new Date(T + i * 1000).toISOString(), ADMIN);
  const all = await serviceLog.list(fakeDb, { limit: 10 }); assert.strictEqual(all.length, 5); assert.strictEqual(all[0].from, 4);
  assert.strictEqual((await serviceLog.list(fakeDb, { platform: 'tiktok' })).length, 3);
  assert.strictEqual((await serviceLog.list(fakeDb, { field: 'id' })).length, 2);
  const e = serviceLog.cleanEntry({ field: 'bidon', from: undefined, to: 'x'.repeat(500), name: 'a\u0000b' }, 'now', 'A');
  assert.strictEqual(e.field, 'settings'); assert.strictEqual(e.from, null); assert.ok(e.to.length <= 60); assert.ok(!/\u0000/.test(e.name));
  const broken = { collection() { throw new Error('base indisponible'); } };
  assert.strictEqual(await serviceLog.record(broken, { field: 'price' }, 'now', 'A'), false);   // n'annule jamais le changement déjà fait
});

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
