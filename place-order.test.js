// Commande client (api/place-smm-order.js) testée de bout en bout avec un faux Firestore et un faux fournisseur (aucun réseau) :
// débit unique, doublon, service suspendu, vente à perte, refus du fournisseur (remboursement + suspension), réponse douteuse (jamais de remboursement automatique).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const { createFakeFirestore } = require('./helpers/fake-firestore');

const ADMIN_UID = '8BqWONj07hVZePHe2DrkHWYRjse2';   // identique à celui du fichier testé
const PLACE = path.join(__dirname, '..', 'api', 'place-smm-order.js');
const GUARD = path.join(__dirname, '..', 'api', '_lib', 'order-guard.js');
const { SERVICE_CATALOG } = require('../catalog-data.js');

let cur = null;                 // faux Firestore du test en cours
let pushes = [];
let fetchCalls = [];
let fetchScript = null;         // (body) => objet réponse | Error
const origLoad = Module._load;
const fakeAdmin = {
  apps: [{}], initializeApp() {}, credential: { cert() {}, applicationDefault() {} },
  firestore: Object.assign(() => ({
    collection: (...a) => cur.collection(...a), runTransaction: (...a) => cur.runTransaction(...a)
  }), { FieldValue: { serverTimestamp() { return null; } } }),
  auth: () => ({ verifyIdToken: async (tok) => { if (tok === 'tok-u1') return { uid: 'u1', email: 'u1@example.com' }; if (tok === 'tok-u2') return { uid: 'u2', email: 'u2@example.com' }; throw new Error('jeton refusé'); } })
};
Module._load = function (req, parent, isMain) {
  if (/^firebase-admin(\/|$)/.test(req)) return fakeAdmin;
  if (/_lib\/availability$/.test(req)) return { checkAvailability: async () => ({ ok: true }) };
  if (/_lib\/push$/.test(req)) return { sendPushToUser: async (...a) => { pushes.push(a); } };
  if (/_lib\/reseller$/.test(req)) return async () => {};
  if (/_lib\/security$/.test(req)) { const real = origLoad.apply(this, arguments); return Object.assign({}, real, { enforceRateLimit: async () => {} }); }
  return origLoad.apply(this, arguments);
};
process.env.FIREBASE_SERVICE_ACCOUNT = process.env.FIREBASE_SERVICE_ACCOUNT || '{}';
const realFetch = global.fetch;
global.fetch = async (url, init) => {
  const body = new URLSearchParams(String((init && init.body) || ''));
  const rec = { url: String(url), action: body.get('action'), service: body.get('service'), link: body.get('link'), quantity: body.get('quantity'), key: body.get('key'), order: body.get('order') };
  fetchCalls.push(rec);
  const out = fetchScript ? fetchScript(rec) : {};
  if (out instanceof Error) throw out;
  if (out && out.__raw) return { status: out.status || 200, json: async () => { throw new Error('pas du JSON'); } };
  return { status: 200, json: async () => out };
};
test.after(() => { Module._load = origLoad; global.fetch = realFetch; });

const svc = SERVICE_CATALOG.tiktok.find((s) => s.type === 'followers');
const QTY = 1000, PRICE = Math.round((QTY / 1000) * svc.price.premium * 100) / 100;   // 11,98 $
const LINK = 'https://www.tiktok.com/@exemple';
const body = (over) => Object.assign({ idToken: 'tok-u1', orderKind: 'service', price: PRICE, platform: 'tiktok', platformName: 'TikTok', service: 'Abonnés', quality: 'Premium', link: LINK, quantity: QTY, type: 'followers' }, over || {});

function fresh(opts) {
  opts = opts || {};
  cur = createFakeFirestore(); pushes = []; fetchCalls = []; fetchScript = opts.script || ((rec) => (rec.action === 'add' ? { order: 777001 } : rec.action === 'status' ? { charge: '2.05', currency: 'USD', status: 'Pending' } : {}));
  process.env.MTP_API_KEY = 'secret-provider-key';
  const s = cur._store;
  s.users = { u1: { balance: opts.balance == null ? 50 : opts.balance }, u2: { balance: 50 }, [ADMIN_UID]: { balance: 100 } };
  s.service_map = { tiktok: { followers: { standard: 9854, premium: 5760, vip: null } } };
  if (opts.snapshot) s.provider_watch = Object.assign(s.provider_watch || {}, { snapshot: { services: opts.snapshot } });
  if (opts.quarantine) s.provider_watch = Object.assign(s.provider_watch || {}, { quarantine: opts.quarantine });
  // le fichier testé et la garde gardent des mémoires courtes : on repart de zéro à chaque test
  delete require.cache[PLACE]; delete require.cache[GUARD];
  return require(PLACE);
}
async function call(handler, b, extra) {
  const res = { code: 200, body: null, headers: {}, status(c) { this.code = c; return this; }, json(x) { this.body = x; return this; }, setHeader(k, v) { this.headers[k] = v; } };
  await handler(Object.assign({ method: 'POST', headers: {}, body: b, query: {} }, extra || {}), res);
  return res;
}
const S = () => cur._store;
const rows = (c) => Object.keys(S()[c] || {}).map((id) => Object.assign({ _id: id }, S()[c][id]));
const bal = (uid) => S().users[uid].balance;
const adds = () => fetchCalls.filter((c) => c.action === 'add');

test('commande normale : débit unique, revenu admin, envoi au fournisseur, coût réel noté, journal complet', async () => {
  const h = fresh();
  const r = await call(h, body());
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.success, true); assert.strictEqual(r.body.automated, true); assert.strictEqual(r.body.mtpOrderId, 777001);
  assert.strictEqual(bal('u1'), Math.round((50 - PRICE) * 100) / 100); assert.strictEqual(bal(ADMIN_UID), Math.round((100 + PRICE) * 100) / 100);
  const o = rows('orders'); assert.strictEqual(o.length, 1);
  assert.deepStrictEqual([o[0].status, o[0].mtpOrderId, o[0].mtpServiceId, o[0].mtpCost, o[0].mtpCurrency, o[0].orderKind, o[0].platformId, o[0].type, o[0].qualityId, o[0].provider], ['processing', 777001, 5760, 2.05, 'USD', 'service', 'tiktok', 'followers', 'premium', 'morethanpanel']);
  assert.ok(o[0].sentAt);
  assert.strictEqual(adds().length, 1); assert.strictEqual(adds()[0].service, '5760'); assert.strictEqual(adds()[0].quantity, '1000'); assert.strictEqual(adds()[0].link, LINK);
  assert.strictEqual(rows('order_locks').length, 1);
  assert.deepStrictEqual(rows('order_events').map((e) => e.kind).sort(), ['created', 'sent']);
  const w = rows('wallet_transactions'); assert.strictEqual(w.length, 2);
  assert.ok(w.some((x) => x.uid === 'u1' && x.type === 'order_purchase' && x.amount === -PRICE)); assert.ok(w.some((x) => x.uid === ADMIN_UID && x.type === 'order_income'));
  assert.ok(!JSON.stringify(r.body).includes('secret-provider-key'));
});

test('double clic / réseau lent : la même commande reçue deux fois en 45 s ne débite et n\'envoie qu\'une fois ; plus tard, c\'est une nouvelle commande', async () => {
  const h = fresh();
  const a = await call(h, body());
  const b = await call(h, body());
  assert.strictEqual(b.body.success, true); assert.strictEqual(b.body.duplicate, true); assert.strictEqual(b.body.orderId, a.body.orderId); assert.strictEqual(b.body.newBalance, a.body.newBalance);
  assert.strictEqual(rows('orders').length, 1); assert.strictEqual(adds().length, 1); assert.strictEqual(bal('u1'), Math.round((50 - PRICE) * 100) / 100);
  assert.strictEqual(rows('wallet_transactions').length, 2, 'aucun second mouvement d\'argent');
  // autre lien : une vraie deuxième commande
  const c = await call(h, body({ link: 'https://www.tiktok.com/@autre' })); assert.strictEqual(c.body.duplicate, undefined); assert.strictEqual(rows('orders').length, 2);
  // autre client, même lien : pas un doublon
  const d = await call(h, body({ idToken: 'tok-u2' })); assert.strictEqual(d.body.duplicate, undefined); assert.strictEqual(rows('orders').length, 3);
  // 60 s plus tard, même commande : acceptée (le client en veut volontairement une autre)
  const realNow = Date.now; Date.now = () => realNow() + 60000;
  try { const e = await call(h, body()); assert.strictEqual(e.body.duplicate, undefined); assert.strictEqual(e.body.success, true); } finally { Date.now = realNow; }
  assert.strictEqual(rows('orders').length, 4);
});

test('deux envois simultanés : une seule commande, un seul débit', async () => {
  const h = fresh();
  const [a, b] = await Promise.all([call(h, body()), call(h, body())]);
  const dups = [a, b].filter((x) => x.body.duplicate).length;
  assert.ok(dups <= 1);
  // le faux Firestore exécute les transactions l'une après l'autre : au moins la 2e voit le verrou de la 1re
  assert.strictEqual(rows('orders').length, 1, 'une seule commande'); assert.strictEqual(adds().length, 1);
  assert.strictEqual(bal('u1'), Math.round((50 - PRICE) * 100) / 100);
});

test('service suspendu (ID refusé récemment) : refus clair AVANT paiement, rien débité, rien envoyé, trace dans le journal', async () => {
  const h = fresh({ quarantine: { ids: { 5760: { until: Date.now() + 3600000, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' } } } });
  const r = await call(h, body());
  assert.strictEqual(r.code, 400); assert.strictEqual(r.body.suspended, true); assert.match(r.body.error, /pas disponible|momentanément|suspendu/i);
  assert.strictEqual(bal('u1'), 50); assert.strictEqual(rows('orders').length, 0); assert.strictEqual(fetchCalls.length, 0); assert.strictEqual(rows('wallet_transactions').length, 0);
  assert.ok(rows('order_guard_log').some((l) => l.kind === 'refus' && l.scope === 'quarantine' && l.serviceId === '5760'));
  assert.ok(!/5760|Incorrect/.test(JSON.stringify(r.body)), 'le client ne voit ni ID ni message du fournisseur');
});

test('suspension générale (fonds du fournisseur épuisés) : toutes les commandes de services sont refusées avant paiement', async () => {
  const h = fresh({ quarantine: { global: { until: Date.now() + 600000, reason: 'Not enough funds on balance' } } });
  const r = await call(h, body());
  assert.strictEqual(r.code, 400); assert.strictEqual(r.body.suspended, true);
  assert.strictEqual(bal('u1'), 50); assert.strictEqual(fetchCalls.length, 0);
  assert.ok(!/funds|balance/i.test(r.body.error), 'le client ne voit pas les détails du fournisseur');
});

test('suspension expirée : la commande passe normalement', async () => {
  const h = fresh({ quarantine: { ids: { 5760: { until: Date.now() - 1000, reason: 'ancien' } }, global: { until: Date.now() - 1000 } } });
  const r = await call(h, body()); assert.strictEqual(r.body.success, true); assert.strictEqual(adds().length, 1);
});

test('vente à perte : si le fournisseur coûte plus que le prix du client, refus avant paiement sans révéler le coût ; coût sain → commande normale', async () => {
  let h = fresh({ snapshot: { 5760: { r: 40 } } });      // 40 $ / 1000 contre 11,98 $ vendus
  let r = await call(h, body());
  assert.strictEqual(r.code, 400); assert.strictEqual(r.body.suspended, true); assert.strictEqual(bal('u1'), 50); assert.strictEqual(fetchCalls.length, 0);
  assert.ok(!/40|\$|coût|cost/i.test(r.body.error), 'aucun chiffre de coût côté client');
  assert.ok(rows('order_guard_log').some((l) => l.scope === 'loss' && /perte/i.test(l.note)));
  h = fresh({ snapshot: { 5760: { r: 2.05 } } });
  r = await call(h, body()); assert.strictEqual(r.body.success, true);
  // réglage coupé par l'administrateur : on ne refuse plus
  h = fresh({ snapshot: { 5760: { r: 40 } } });
  S().app_config = { service_manager: { blockLoss: false } };
  r = await call(h, body()); assert.strictEqual(r.body.success, true);
});

test('ID disparu de la dernière liste du fournisseur : refus avant paiement', async () => {
  const h = fresh({ snapshot: { 5760: { x: 1 } } });
  const r = await call(h, body());
  assert.strictEqual(r.code, 400); assert.strictEqual(bal('u1'), 50); assert.strictEqual(fetchCalls.length, 0);
  assert.ok(rows('order_guard_log').some((l) => l.scope === 'absent'));
});

test('« Incorrect service ID » après paiement : client remboursé en entier, revenu admin repris, verrou levé, service suspendu, administrateur prévenu une seule fois', async () => {
  const h = fresh({ script: (rec) => (rec.action === 'add' ? { error: 'Incorrect service ID' } : {}) });
  const r = await call(h, body());
  assert.strictEqual(r.body.success, true); assert.strictEqual(r.body.refunded, true); assert.strictEqual(r.body.automated, false); assert.match(r.body.message, /remboursé/);
  assert.strictEqual(r.body.newBalance, 50);
  assert.strictEqual(bal('u1'), 50); assert.strictEqual(bal(ADMIN_UID), 100);
  const o = rows('orders')[0]; assert.strictEqual(o.status, 'refunded'); assert.strictEqual(o.refunded, true);
  assert.deepStrictEqual(rows('wallet_transactions').map((w) => w.type).sort(), ['order_income', 'order_income_reversed', 'order_purchase', 'order_refund']);
  assert.strictEqual(rows('order_locks').length, 0, 'le client peut réessayer tout de suite');
  assert.ok(rows('order_events').some((e) => e.kind === 'refused' && e.to === 'refunded'));
  const q = S().provider_watch.quarantine; assert.ok(q.ids['5760'] && q.ids['5760'].platform === 'tiktok' && q.ids['5760'].quality === 'premium');
  const alerts = rows('notifications').filter((n) => n.uid === ADMIN_UID); assert.strictEqual(alerts.length, 1); assert.match(alerts[0].title, /Service suspendu/); assert.strictEqual(pushes.length, 1);
  // 2e commande du même service : refusée AVANT paiement, pas de 2e alerte, pas d'appel au fournisseur
  const callsBefore = fetchCalls.length;
  const r2 = await call(h, body({ link: 'https://www.tiktok.com/@autre' }));
  assert.strictEqual(r2.code, 400); assert.strictEqual(r2.body.suspended, true); assert.strictEqual(fetchCalls.length, callsBefore); assert.strictEqual(bal('u1'), 50);
  assert.strictEqual(rows('notifications').filter((n) => n.uid === ADMIN_UID).length, 1);
  // un autre service (Standard) n'est pas touché
  const r3 = await call(h, body({ quality: 'Standard', price: Math.round(svc.price.standard * 100) / 100 }));
  assert.strictEqual(r3.code, 200); assert.strictEqual(fetchCalls[fetchCalls.length - 1].service, '9854');
});

test('« Not enough funds on balance » : remboursement, suspension GÉNÉRALE de 30 min, alerte sur les fonds ; les autres commandes (forfaits) ne sont pas bloquées', async () => {
  const h = fresh({ script: (rec) => (rec.action === 'add' ? { error: 'Not enough funds on balance' } : {}) });
  const r = await call(h, body());
  assert.strictEqual(r.body.refunded, true); assert.strictEqual(bal('u1'), 50);
  const q = S().provider_watch.quarantine; assert.ok(q.global && q.global.until > Date.now());
  assert.match(rows('notifications').find((n) => n.uid === ADMIN_UID).title, /fonds insuffisants/);
  const r2 = await call(h, body({ quality: 'Standard', price: Math.round(svc.price.standard * 100) / 100, link: 'https://www.tiktok.com/@x' }));
  assert.strictEqual(r2.code, 400); assert.strictEqual(r2.body.suspended, true);
  const r3 = await call(h, { idToken: 'tok-u1', orderKind: 'bundle', price: 5, platform: 'tiktok', platformName: 'TikTok', service: 'Forfait', quality: 'bundle', link: LINK, quantity: null });
  assert.strictEqual(r3.body.success, true); assert.strictEqual(r3.body.automated, false);
});

test('« commande déjà en cours sur ce lien » : client remboursé avec un message clair, AUCUNE suspension du service', async () => {
  const h = fresh({ script: (rec) => (rec.action === 'add' ? { error: 'You have an active order with this link. Please wait until order being completed.' } : {}) });
  const r = await call(h, body());
  assert.strictEqual(r.body.refunded, true); assert.match(r.body.message, /déjà en cours/); assert.strictEqual(bal('u1'), 50);
  assert.ok(!(S().provider_watch && S().provider_watch.quarantine), 'pas de quarantaine pour un simple lien déjà utilisé');
  assert.strictEqual(rows('notifications').length, 0);
});

test('le remboursement est impossible deux fois : une commande déjà remboursée n\'est pas recréditée', async () => {
  const h = fresh({ script: (rec) => (rec.action === 'add' ? { error: 'Incorrect service ID' } : {}) });
  await call(h, body());
  assert.strictEqual(bal('u1'), 50);
  const id = rows('orders')[0]._id;
  // simulation d'un second passage de remboursement sur la même commande (ex. suivi automatique) : la commande est « refunded », rien ne bouge
  const sync = require('../api/_lib/order-sync').createOrderSync({ db: cur, ADMIN_UID, key: () => 'k', fetchFn: async () => ({ json: async () => ({}) }), notify: async () => true, push: async () => {} });
  const res = await sync.applyOne(cur.collection('orders').doc(id), { status: 'Canceled' });
  assert.strictEqual(res.changed, false); assert.strictEqual(bal('u1'), 50); assert.strictEqual(bal(ADMIN_UID), 100);
});

test('réponse du fournisseur sans numéro de commande : « à vérifier », le client reste débité, AUCUN remboursement automatique, doublon bloqué', async () => {
  const h = fresh({ script: () => ({}) });
  const r = await call(h, body());
  assert.strictEqual(r.body.success, true); assert.strictEqual(r.body.automated, 'unknown');
  const o = rows('orders')[0]; assert.strictEqual(o.status, 'pending_review'); assert.match(o.debugReason, /sans numero de commande/);
  assert.strictEqual(bal('u1'), Math.round((50 - PRICE) * 100) / 100, 'pas de remboursement automatique');
  assert.ok(rows('order_events').some((e) => e.kind === 'review'));
  const again = await call(h, body()); assert.strictEqual(again.body.duplicate, true); assert.strictEqual(adds().length, 1, 'jamais envoyée deux fois');
});

test('réponse illisible ou panne réseau : « à vérifier », aucun remboursement automatique, aucune alerte de suspension', async () => {
  let h = fresh({ script: (rec) => (rec.action === 'add' ? { __raw: true, status: 502 } : {}) });
  let r = await call(h, body());
  assert.strictEqual(r.body.automated, 'unknown'); assert.strictEqual(rows('orders')[0].status, 'pending_review'); assert.strictEqual(bal('u1'), Math.round((50 - PRICE) * 100) / 100);
  h = fresh({ script: (rec) => (rec.action === 'add' ? new Error('réseau coupé') : {}) });
  r = await call(h, body());
  assert.strictEqual(r.body.automated, 'unknown'); assert.strictEqual(rows('orders')[0].status, 'pending_review'); assert.match(rows('orders')[0].debugReason, /réseau coupé/);
  assert.strictEqual(bal('u1'), Math.round((50 - PRICE) * 100) / 100); assert.ok(!(S().provider_watch && S().provider_watch.quarantine));
  assert.ok(rows('order_events').some((e) => e.kind === 'review'));
});

test('lecture du coût impossible après envoi : la commande est quand même « en cours » (coût inconnu, jamais inventé)', async () => {
  const h = fresh({ script: (rec) => (rec.action === 'add' ? { order: 888 } : new Error('status indisponible')) });
  const r = await call(h, body());
  assert.strictEqual(r.body.automated, true);
  const o = rows('orders')[0]; assert.strictEqual(o.status, 'processing'); assert.strictEqual(o.mtpOrderId, 888); assert.strictEqual(o.mtpCost, null);
});

test('solde insuffisant : aucune commande, aucun verrou, aucun envoi ; compte introuvable : refus', async () => {
  const h = fresh({ balance: 1 });
  const r = await call(h, body());
  assert.strictEqual(r.body.success, false); assert.match(r.body.error, /Solde insuffisant/);
  assert.strictEqual(rows('orders').length, 0); assert.strictEqual(rows('order_locks').length, 0); assert.strictEqual(fetchCalls.length, 0); assert.strictEqual(bal('u1'), 1);
  delete S().users.u1;
  const r2 = await call(h, body()); assert.strictEqual(r2.body.success, false); assert.strictEqual(fetchCalls.length, 0);
});

test('protections d\'entrée : non connecté, prix truqué, quantité hors limites, lien non https, service sans ID → refus sans débit', async () => {
  const h = fresh();
  assert.strictEqual((await call(h, body({ idToken: 'faux' }))).code, 401);
  assert.strictEqual((await call(h, body({ idToken: undefined }))).code, 401);
  const cheat = await call(h, body({ price: 0.05 })); assert.strictEqual(cheat.code, 400); assert.match(cheat.body.error, /prix/i);
  const qty = await call(h, body({ quantity: svc.max + 1, price: 999 })); assert.strictEqual(qty.code, 400);
  const lnk = await call(h, body({ link: 'javascript:alert(1)' })); assert.strictEqual(lnk.code, 400);
  const vip = await call(h, body({ quality: 'VIP', price: Math.round(svc.price.vip * 100) / 100 })); assert.strictEqual(vip.code, 400); assert.match(vip.body.error, /pas disponible/);
  assert.strictEqual((await call(h, body(), { method: 'GET' })).code, 405);
  assert.strictEqual(bal('u1'), 50); assert.strictEqual(rows('orders').length, 0); assert.strictEqual(fetchCalls.length, 0);
});

test('la clé du fournisseur n\'est envoyée qu\'au fournisseur et jamais enregistrée', async () => {
  const h = fresh();
  await call(h, body());
  assert.ok(fetchCalls.every((c) => c.url === 'https://morethanpanel.com/api/v2' && c.key === 'secret-provider-key'));
  assert.ok(!JSON.stringify(cur._store).includes('secret-provider-key'), 'la clé n\'est écrite dans aucun document');
  const src = fs.readFileSync(PLACE, 'utf8');
  assert.ok(!/MTP_API_KEY['"]?\s*[:=]\s*['"][A-Za-z0-9]{8,}/.test(src));
  assert.match(src, /guard\.check/); assert.match(src, /lockVerdict/); assert.match(src, /guard\.suspend/); assert.match(src, /order_income_reversed/);
});
