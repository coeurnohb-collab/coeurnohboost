// Centre de maintenance : comptage des commandes, vrais bénéfices (jamais de coût deviné), alertes classées, actions réservées à l'administrateur.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createFakeFirestore } = require('./helpers/fake-firestore');
const { createOrderGuard } = require('../api/_lib/order-guard');
const { createOrderSync } = require('../api/_lib/order-sync');
const M = require('../api/_lib/maintenance-center');

const ADMIN = 'ADM';
const NOW = Date.parse('2026-12-30T12:00:00.000Z');
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('comptage des commandes : par état, sur la période demandée, état inconnu à part', () => {
  const orders = [
    { status: 'completed', createdAt: iso(NOW - 1000) }, { status: 'processing', createdAt: iso(NOW - 2000) },
    { status: 'refunded', createdAt: iso(NOW - 3000) }, { status: 'partial', createdAt: iso(NOW - 4000) },
    { status: 'pending_review', createdAt: iso(NOW - 5000) }, { status: 'bizarre', createdAt: iso(NOW - 6000) },
    { status: 'completed', createdAt: iso(NOW - 40 * DAY) }, null
  ];
  const d = M.summarizeOrders(orders, NOW - DAY);
  assert.deepStrictEqual(d, { total: 6, pending: 0, processing: 1, completed: 1, partial: 1, refunded: 1, pending_review: 1, other: 1 });
  assert.strictEqual(M.summarizeOrders(orders, NOW - 60 * DAY).completed, 2);
  assert.strictEqual(M.summarizeOrders(null, 0).total, 0);
});

test('bénéfice réel : seulement les commandes dont le coût fournisseur est connu, en dollars ; le reste est compté à part, jamais deviné', () => {
  const base = { orderKind: 'service', createdAt: iso(NOW - 1000), status: 'completed' };
  const orders = [
    Object.assign({}, base, { id: 'a', platform: 'TikTok', platformId: 'tiktok', service: 'Abonnés', price: 10, mtpCost: 4 }),
    Object.assign({}, base, { id: 'b', platform: 'TikTok', platformId: 'tiktok', service: 'Likes', price: 5, mtpCost: 6.5 }),               // à perte : 1,50 $
    Object.assign({}, base, { id: 'c', platform: 'Instagram', platformId: 'instagram', service: 'Vues', price: 8, mtpCost: 2, partialRefund: 2, status: 'partial' }),   // revenu 6
    Object.assign({}, base, { id: 'd', platform: 'Instagram', platformId: 'instagram', service: 'Vues', price: 8 }),                                  // coût inconnu
    Object.assign({}, base, { id: 'e', platform: 'X', platformId: 'twitter', service: 'Vues', price: 8, mtpCost: 3, mtpCurrency: 'EUR' }),           // autre devise : pas converti, pas deviné
    Object.assign({}, base, { id: 'f', price: 9, mtpCost: 1, status: 'refunded' }),                                                                      // remboursée : exclue
    Object.assign({}, base, { id: 'g', price: 9, mtpCost: 1, refunded: true }),
    Object.assign({}, base, { id: 'h', price: 9, mtpCost: 1, status: 'pending' }),
    Object.assign({}, base, { id: 'i', price: 9, mtpCost: 1, status: 'pending_review' }),
    { id: 'j', orderKind: 'domain', price: 50, createdAt: iso(NOW - 1000), status: 'completed', mtpCost: 0 },                                         // pas un service
    Object.assign({}, base, { id: 'k', price: 9, mtpCost: 1, createdAt: iso(NOW - 45 * DAY) })                                                         // trop ancienne
  ];
  const p = M.profitOf(orders, NOW - 30 * DAY, (id) => id.toUpperCase());
  assert.strictEqual(p.orders, 3); assert.strictEqual(p.revenue, 21); assert.strictEqual(p.cost, 12.5); assert.strictEqual(p.profit, 8.5);
  assert.strictEqual(p.marginPct, 40.5); assert.strictEqual(p.unknownCost, 2, 'sans coût connu ou en autre devise : à part');
  assert.strictEqual(p.lossOrders.length, 1); assert.strictEqual(p.lossOrders[0].id, 'b'); assert.strictEqual(p.lossOrders[0].loss, 1.5);
  const tk = p.byPlatform.find((x) => x.id === 'tiktok'), ig = p.byPlatform.find((x) => x.id === 'instagram');
  assert.deepStrictEqual([tk.orders, tk.revenue, tk.cost, tk.profit, tk.marginPct, tk.name], [2, 15, 10.5, 4.5, 30, 'TIKTOK']);
  assert.deepStrictEqual([ig.orders, ig.revenue, ig.cost, ig.profit, ig.marginPct], [1, 6, 2, 4, 66.7]);
  assert.deepStrictEqual(M.profitOf([], 0).marginPct, null);
});

function report(over) {
  const r = {
    api: { keyConfigured: true, source: 'live', error: '', balance: 20, lowBalance: 5 },
    quarantine: { global: null, ids: [] },
    services: { counts: { total: 100, ok: 100, none: 0, absent: 0, loss: 0, thin: 0, mismatch: 0 } },
    orders: { last24h: { refunded: 0, partial: 0 }, last30: { pending_review: 0 } },
    profit: { lossOrders: [] }, pilot: { lastError: '' }, orderSync: null
  };
  Object.keys(over || {}).forEach((k) => { r[k] = Object.assign({}, r[k], over[k]); });
  return r;
}

test('alertes : une seule information quand tout va bien ; chaque problème vient d\'un chiffre réel ; ordre grave → attention → info', () => {
  const calm = M.buildAlerts(report());
  assert.deepStrictEqual(calm.map((a) => a.level), ['info'], 'seulement la mention honnête sur le fournisseur de secours');
  assert.match(calm[0].text, /secours : non branché/);
  const bad = M.buildAlerts(report({
    api: { keyConfigured: false, source: 'cache', error: 'timeout', balance: 1 },
    quarantine: { global: { reason: 'fonds insuffisants' }, ids: [{ id: '1' }, { id: '2' }] },
    services: { counts: { absent: 3, loss: 1, none: 2, mismatch: 1, thin: 4 } },
    orders: { last24h: { refunded: 2, partial: 1 }, last30: { pending_review: 2 } },
    profit: { lossOrders: [{ loss: 1.25 }, { loss: 2 }] }, pilot: { lastError: 'oups' }, orderSync: { error: 'réseau' }
  }));
  const levels = bad.map((a) => a.level);
  assert.deepStrictEqual(levels, levels.slice().sort((x, y) => ({ grave: 0, attention: 1, info: 2 }[x] - { grave: 0, attention: 1, info: 2 }[y])), 'trié');
  const txt = bad.map((a) => a.text).join('\n');
  assert.match(txt, /clé du fournisseur n’est pas configurée/); assert.match(txt, /lecture en direct|pas pu être lue en direct/); assert.match(txt, /Solde MoreThanPanel bas : 1\.00 \$/);
  assert.match(txt, /nouvelles commandes de services sont suspendues/); assert.match(txt, /2 service\(s\) suspendu\(s\)/); assert.match(txt, /3 service\(s\) dont l’ID n’existe plus/);
  assert.match(txt, /1 service\(s\) vendus à perte/); assert.match(txt, /2 service\(s\) sans ID/); assert.match(txt, /ne correspond pas/); assert.match(txt, /marge fine/);
  assert.match(txt, /2 commande\(s\) à vérifier/); assert.match(txt, /perte totale 3\.25 \$/); assert.match(txt, /passage du pilote automatique a rencontré une erreur : oups/); assert.match(txt, /suivi des commandes a rencontré une erreur : réseau/);
  assert.match(txt, /3 commande\(s\) annulée\(s\) ou partielles sur 24 h/);
  assert.ok(bad.find((a) => /Solde MoreThanPanel bas/.test(a.text)).level === 'grave');
});

/* ---------------- le centre complet, avec de vraies pièces (garde + suivi) et un gestionnaire simulé ---------------- */
function build(over) {
  over = over || {};
  const db = createFakeFirestore(); let t = NOW;
  const guard = createOrderGuard({ db, now: () => t });
  const sync = createOrderSync({ db, ADMIN_UID: ADMIN, key: () => 'K', fetchFn: async () => ({ json: async () => ({}) }), now: () => t, notify: async () => true, push: async () => {} });
  const slots = [
    { combo: { platform: 'tiktok', platformName: 'TikTok', type: 'followers', label: 'Abonnés', quality: 'premium', qualityName: 'Premium', id: 5760, sell1k: 11.98 }, slot: { status: 'ok', statusText: 'ok', cost1k: 2.05, marginPct: 82.9, name: 'TikTok Followers' } },
    { combo: { platform: 'reddit', type: 'upvotes', label: 'Votes', quality: 'standard', qualityName: 'Standard', id: 2875, sell1k: 6 }, slot: { status: 'loss', statusText: 'Vendu à perte', cost1k: 106.36, marginPct: -1672, name: 'Reddit' } },
    { combo: { platform: 'youtube', type: 'followers', label: 'Abonnés', quality: 'standard', qualityName: 'Standard', id: 2386, sell1k: 9 }, slot: { status: 'absent', statusText: 'Absent', cost1k: null, marginPct: null, name: '' } }
  ];
  const manager = { allSlots: async () => ({ view: { source: 'live', at: iso(NOW), total: 3000, error: '' }, settings: { lowBalance: 5 }, orders: { orders: over.orders || [], truncated: false }, state: { lastCheckAt: iso(NOW) }, slots }) };
  const autoPilot = { status: async () => ({ state: { recent: [{ kind: 'heal' }], waiting: [{ id: 1 }], lastRunAt: iso(NOW), balance: { value: 7.3 } }, settings: {} }) };
  const mc = M.createMaintenanceCenter({ db, ADMIN_UID: ADMIN, manager, autoPilot, guard, orderSync: sync, catalog: { PLATFORMS: [{ id: 'tiktok', name: 'TikTok' }] }, fetchBalance: over.fetchBalance === undefined ? async () => ({ balance: 7.3, currency: 'USD' }) : over.fetchBalance, now: () => t });
  return { db, guard, mc, sync, setT: (v) => { t = v; } };
}

test('rapport : services à problème, quarantaine, solde, fournisseurs, bénéfices et alertes viennent des vraies données', async () => {
  process.env.MTP_API_KEY = 'test-key-never-shown';
  const x = build({ orders: [{ id: 'o1', orderKind: 'service', platformId: 'tiktok', platform: 'TikTok', service: 'Abonnés', price: 10, mtpCost: 4, status: 'completed', createdAt: iso(NOW - 1000) }, { id: 'o2', status: 'pending_review', platform: 'TikTok', service: 'Abonnés', price: 5, debugReason: 'statut inconnu', createdAt: iso(NOW - 1000) }] });
  await x.guard.suspend({ kind: 'service', serviceId: 5760, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' });
  const r = await x.mc.report({});
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.api.keyConfigured, true); assert.strictEqual(r.api.balance, 7.3); assert.strictEqual(r.api.lowBalance, 5);
  assert.deepStrictEqual([r.services.counts.total, r.services.counts.ok, r.services.counts.loss, r.services.counts.absent], [3, 1, 1, 1]);
  assert.deepStrictEqual(r.services.problems.map((p) => p.id).sort(), [2386, 2875]);
  assert.strictEqual(r.services.problems.find((p) => p.id === 2875).platformName, 'reddit', 'plateforme hors catalogue : son identifiant, rien d’inventé');
  assert.strictEqual(r.services.quarantined, 1); assert.strictEqual(r.quarantine.ids[0].id, '5760'); assert.strictEqual(r.quarantine.ids[0].platform, 'tiktok');
  assert.strictEqual(r.orders.last30.pending_review, 1); assert.strictEqual(r.orders.review[0].why, 'statut inconnu');
  assert.strictEqual(r.profit.profit, 6); assert.strictEqual(r.profit.byPlatform[0].name, 'TikTok');
  assert.strictEqual(r.providers[0].status, 'actif'); assert.strictEqual(r.providers[1].status, 'non branché');
  assert.ok(r.alerts.some((a) => a.level === 'grave' && /1 service\(s\) vendus à perte/.test(a.text)));
  assert.ok(r.guardLog.some((g) => g.kind === 'suspend' && g.serviceId === '5760'));
  assert.ok(!JSON.stringify(r).includes('test-key-never-shown'), 'la clé n’apparaît jamais dans le rapport');
});

test('rapport : sans clé → fournisseur « clé absente » + alerte grave ; solde illisible → dernier solde connu du pilote, erreur notée', async () => {
  const saved = process.env.MTP_API_KEY; delete process.env.MTP_API_KEY;
  try {
    const x = build({ fetchBalance: async () => { throw new Error('refusé'); } });
    const r = await x.mc.report({});
    assert.strictEqual(r.providers[0].status, 'clé absente'); assert.strictEqual(r.api.balanceError, 'refusé'); assert.strictEqual(r.api.balance, 7.3);
    assert.strictEqual(r.alerts[0].level, 'grave'); assert.match(r.alerts[0].text, /clé du fournisseur/);
  } finally { if (saved !== undefined) process.env.MTP_API_KEY = saved; }
});

test('actions : réservées à l\'administrateur ; libérer valide l\'identifiant ; rien d\'autre n\'est possible ici', async () => {
  const x = build();
  await x.guard.suspend({ kind: 'service', serviceId: 5760, reason: 'refus', platform: 'tiktok', type: 'followers', quality: 'premium' });
  await x.guard.suspend({ kind: 'balance', reason: 'Not enough funds on balance' });
  for (const op of ['sm_maintenance', 'sm_quarantine_release', 'sm_orders_sync']) await assert.rejects(() => x.mc.op('intrus', { op, id: '*' }), /réservée à l’administrateur/);
  assert.ok((await x.guard.list()).global, 'un intrus n\'a rien libéré');
  for (const id of ['', 'a b', "1'; drop", '../x', 'x'.repeat(31)]) await assert.rejects(() => x.mc.op(ADMIN, { op: 'sm_quarantine_release', id }), /invalide/);
  const one = await x.mc.op(ADMIN, { op: 'sm_quarantine_release', id: '5760' });
  assert.strictEqual(one.success, true); assert.strictEqual(one.quarantine.ids.length, 0); assert.ok(one.quarantine.global, 'la suspension générale reste');
  const all = await x.mc.op(ADMIN, { op: 'sm_quarantine_release', id: '*' });
  assert.strictEqual(all.quarantine.global, null);
  const s = await x.mc.op(ADMIN, { op: 'sm_orders_sync' });
  assert.strictEqual(s.success, true);
  assert.strictEqual((await x.mc.op(ADMIN, { op: 'sm_maintenance' })).success, true);
  await assert.rejects(() => x.mc.op(ADMIN, { op: 'sm_delete_everything' }), /inconnue/);
});

test('écran admin : le catalogue est lu sans « window » (const n\'est pas une propriété de window) et les règles de marge proposent les vrais services', () => {
  const ui = read('admin-services.js');
  assert.ok(!/window\.SERVICE_CATALOG/.test(ui), 'window.SERVICE_CATALOG est toujours vide : le menu « Service » resterait sans choix');
  assert.match(ui, /typeof SERVICE_CATALOG !== 'undefined'/);
  assert.match(read('catalog-data.js'), /^const SERVICE_CATALOG\s*=/m);
});

test('branchement : actions admin reliées, jamais de clé en dur, centre en lecture seule hors « libérer » et « relire », 12 fonctions api', () => {
  const core = read('api/_lib/payments-core.js'), mc = read('api/_lib/maintenance-center.js'), cron = read('api/mtp-balance.js');
  assert.match(core, /sm_maintenance/); assert.match(core, /sm_quarantine_release/); assert.match(core, /sm_orders_sync/); assert.match(core, /createMaintenanceCenter/);
  assert.match(cron, /runOrderSync/);
  assert.ok(!/collection\(['"](orders|users|wallet_transactions)['"]\)\.(add|doc\([^)]*\)\.(set|update|delete))/.test(mc), 'le centre ne modifie ni commandes ni soldes ni paiements');
  assert.ok(!/MTP_API_KEY['"]?\s*[:=]\s*['"][A-Za-z0-9]{8,}/.test(mc));
  assert.strictEqual(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length, 12);
});

/* ---------------- forfaits et packs (v67) ---------------- */
test('bénéfice réel : un forfait envoyé automatiquement compte avec son coût total (somme des éléments) et son remboursement partiel', () => {
  const b = { orderKind: 'bundle', composite: true, platformId: 'tiktok', platform: 'TikTok', service: 'Forfait', createdAt: iso(NOW - 1000) };
  const p = M.profitOf([
    Object.assign({ id: 'b1', status: 'completed', price: 3.5, mtpCost: 0.9, mtpCurrency: 'USD' }, b),
    Object.assign({ id: 'b2', status: 'partial', price: 3.5, partialRefund: 1.2, mtpCost: 0.5, mtpCurrency: 'USD' }, b),           // revenu 2,30
    Object.assign({ id: 'b3', status: 'processing', price: 3.5 }, b),                                                                   // coût pas encore connu : à part
    Object.assign({ id: 'b4', status: 'pending', price: 3.5, composite: false, manualReason: 'x', mtpCost: 0 }, b, { composite: false }), // « à la main » : jamais compté
    Object.assign({ id: 'b5', status: 'refunded', price: 3.5, mtpCost: 0.1 }, b)
  ], NOW - 30 * DAY);
  assert.strictEqual(p.orders, 2); assert.strictEqual(p.revenue, 5.8); assert.strictEqual(p.cost, 1.4); assert.strictEqual(p.profit, 4.4); assert.strictEqual(p.unknownCost, 1);
});

test('forfaits/packs : ce qui part tout seul, ce qui attend l\'admin « à la main » et pourquoi, ce qui est à vérifier ; liste du catalogue non automatisable', () => {
  const t = (over) => Object.assign({ orderKind: 'bundle', platform: 'TikTok', service: 'F', price: 3, createdAt: iso(NOW - 1000) }, over);
  const s = M.compositeSummary([
    t({ id: '1', composite: true, status: 'processing', items: [{ state: 'sent' }] }),
    t({ id: '2', composite: true, status: 'pending_review', items: [{ type: 'likes', state: 'review', note: 'réseau' }, { type: 'views', state: 'sent' }] }),
    t({ id: '3', composite: false, status: 'pending', manualReason: '200 × « views » : le fournisseur accepte de 500 à 500000 par commande.' }),
    t({ id: '4', composite: false, status: 'completed', manualReason: 'déjà fait' }),                // traitée : n'attend plus rien
    t({ id: '5', orderKind: 'service', status: 'pending' }),
    t({ id: '6', composite: true, status: 'completed', createdAt: iso(NOW - 60 * DAY), items: [] })   // trop ancienne
  ], NOW - 30 * DAY, (id) => id.toUpperCase());
  assert.deepStrictEqual([s.auto, s.manual, s.review], [2, 1, 1]);
  assert.match(s.manualOrders[0].why, /accepte de 500/); assert.match(s.reviewOrders[0].why, /likes : réseau/);
  assert.strictEqual(s.unautomatable.length, 9); assert.ok(s.unautomatable.every((x) => x.reason && x.title && x.platformName === x.platform.toUpperCase()));
  assert.deepStrictEqual(s.unautomatable.filter((x) => x.kind === 'package').map((x) => x.platform).sort(), ['facebook', 'instagram', 'twitch', 'youtube']);
  const a = M.buildAlerts(report({ composites: s }));
  const txt = a.map((x) => x.text).join('\n');
  assert.match(txt, /1 forfait\(s\) ou pack\(s\) à traiter à la main/); assert.match(txt, /1 forfait\(s\)\/pack\(s\) avec un élément à vérifier/); assert.match(txt, /9 forfait\(s\)\/pack\(s\) du catalogue ne peuvent pas être automatisés/);
  assert.strictEqual(a.find((x) => /à traiter à la main/.test(x.text)).level, 'attention'); assert.strictEqual(a.find((x) => /du catalogue ne peuvent pas/.test(x.text)).level, 'info');
});

test('rapport complet : la rubrique forfaits/packs est présente et ne contient ni clé ni ID fournisseur', async () => {
  process.env.MTP_API_KEY = 'test-key-never-shown';
  const x = build({ orders: [{ id: 'z1', orderKind: 'bundle', composite: false, status: 'pending', platform: 'Instagram', service: 'Forfait', price: 1, manualReason: 'raison', createdAt: iso(NOW - 1000) }] });
  const r = await x.mc.report({});
  assert.strictEqual(r.composites.manual, 1); assert.strictEqual(r.composites.unautomatable.length, 9);
  assert.ok(!JSON.stringify(r.composites).includes('test-key-never-shown')); assert.ok(!/serviceId|mtpOrderId/.test(JSON.stringify(r.composites)));
});
