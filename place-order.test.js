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
const Composite = require('../api/_lib/composite-orders');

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
  // un forfait « à la main » (quantité sous le minimum du fournisseur) ne passe pas par le fournisseur : il n'est pas bloqué
  const manual = Composite.expectedBundlePrice('instagram', 0, {});
  const r3 = await call(h, { idToken: 'tok-u1', orderKind: 'bundle', bundleIndex: 0, price: manual, platform: 'instagram', platformName: 'Instagram', service: 'Forfait', quality: 'bundle', link: LINK });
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

/* ---------------- forfaits et packs (v67) ---------------- */
const catalogData = require('../catalog-data.js');
const P_LINK = 'https://www.tiktok.com/@moi', C_LINK = 'https://www.tiktok.com/@moi/video/123';
const MAP = { tiktok: { followers: { standard: 9854, premium: 5760, vip: null }, likes: { standard: 1101 }, views: { standard: 1102 }, comments: { standard: 1103 } }, spotify: { views: { standard: 2101 }, followers: { standard: 2102 } }, instagram: { followers: { standard: 3101 }, likes: { standard: 3102 }, views: { standard: 3103 } }, youtube: { views: { standard: 4101 }, followers: { standard: 4102 }, likes: { standard: 4103 }, watchtime: { standard: 4104 } } };
function freshB(opts) {
  opts = opts || {}; let n = 5000;
  const script = opts.script || ((rec) => (rec.action === 'add' ? { order: ++n } : rec.action === 'status' ? { [rec.order.split(',')[0]]: { charge: '0.40', currency: 'USD', status: 'Pending' } } : {}));
  const h = fresh(Object.assign({}, opts, { script }));
  S().service_map = JSON.parse(JSON.stringify(MAP));   // copie : un test qui modifie la table ne doit pas gêner les suivants
  return h;
}
const B0 = Composite.expectedBundlePrice('tiktok', 0, {});                       // 1,79 $
const bBody = (over) => Object.assign({ idToken: 'tok-u1', orderKind: 'bundle', bundleIndex: 0, price: B0, platform: 'tiktok', platformName: 'TikTok', service: catalogData.bundleLabel('tiktok', catalogData.BUNDLES.tiktok[0]), quality: 'bundle', link: C_LINK, links: { profile: P_LINK, content: C_LINK } }, over || {});
const money = (n) => Math.round(n * 100) / 100;

test('forfait automatique : prix recalculé, 3 éléments envoyés (abonnés → lien du profil, le reste → lien de la publication), un seul débit', async () => {
  const h = freshB();
  const r = await call(h, bBody());
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.success, true); assert.strictEqual(r.body.automated, true); assert.strictEqual(r.body.message, undefined);
  assert.deepStrictEqual(adds().map((c) => [c.service, c.link, c.quantity]), [['9854', P_LINK, '200'], ['1101', C_LINK, '200'], ['1102', C_LINK, '200']]);
  assert.strictEqual(bal('u1'), money(50 - B0)); assert.strictEqual(bal(ADMIN_UID), money(100 + B0)); assert.strictEqual(r.body.newBalance, money(50 - B0));
  const o = rows('orders')[0];
  assert.deepStrictEqual([o.composite, o.status, o.orderKind, o.provider, o.bundleIndex, o.price], [true, 'processing', 'bundle', 'morethanpanel', 0, B0]);
  assert.deepStrictEqual(o.items.map((i) => [i.type, i.state, i.serviceId, i.linkKind]), [['followers', 'sent', 9854, 'profile'], ['likes', 'sent', 1101, 'content'], ['views', 'sent', 1102, 'content']]);
  assert.strictEqual(money(o.items.reduce((a, i) => a + i.share, 0)), B0, 'les parts font exactement le prix payé');
  assert.ok(o.items.every((i) => i.mtpOrderId && /^50\d\d$/.test(String(i.mtpOrderId))));
  assert.strictEqual(rows('wallet_transactions').length, 2); assert.ok(!JSON.stringify(r.body).includes('secret-provider-key')); assert.ok(!JSON.stringify(cur._store).includes('secret-provider-key'));
  assert.ok(rows('order_events').some((e) => e.kind === 'sent'));
});

test('forfait : prix truqué, forfait inconnu, lien invalide → refus AVANT paiement ; prix de l\'admin respecté ; vieux navigateur (sans numéro) reconnu par son libellé', async () => {
  const h = freshB();
  for (const b of [bBody({ price: 0.05 }), bBody({ price: 9999 }), bBody({ bundleIndex: 42 }), bBody({ links: { profile: 'javascript:alert(1)', content: C_LINK } }), bBody({ links: { profile: '', content: C_LINK } }), bBody({ links: { profile: P_LINK, content: '' }, link: P_LINK })]) {
    const r = await call(h, b); assert.strictEqual(r.code, 400, JSON.stringify(b.price) + ' ' + JSON.stringify(b.links));
  }
  assert.strictEqual(bal('u1'), 50); assert.strictEqual(rows('orders').length, 0); assert.strictEqual(fetchCalls.length, 0);
  // prix personnalisé par l'admin
  S().bundle_pricing = { tiktok: { bundles: [{ index: 0, price: 2.5 }] } };
  assert.strictEqual((await call(h, bBody({ price: B0 }))).code, 400, 'l\'ancien prix n\'est plus valable');
  const ok = await call(h, bBody({ price: 2.5 })); assert.strictEqual(ok.body.success, true); assert.strictEqual(bal('u1'), 47.5);
  // vieux navigateur : ni numéro de forfait, ni liens séparés → libellé reconnu, mais forfait mixte avec un seul lien = à la main
  S().bundle_pricing = {};
  const old = await call(h, bBody({ bundleIndex: undefined, links: undefined, link: P_LINK }));
  assert.strictEqual(old.body.success, true); assert.strictEqual(old.body.automated, false);
  const o = rows('orders').find((x) => x.composite === false); assert.ok(o); assert.match(o.manualReason, /un seul lien/); assert.match(o.debugReason, /À traiter à la main/);
  assert.strictEqual(adds().length, 3, 'rien de plus n\'a été envoyé : jamais de lien deviné');
});

test('forfait : un élément refusé par le fournisseur → sa part exacte remboursée, le reste continue, service suspendu, admin prévenu une fois', async () => {
  const h = freshB({ script: (rec) => (rec.action === 'add' ? (rec.service === '1101' ? { error: 'Incorrect service ID' } : { order: 6000 + Number(rec.service) % 100 }) : {}) });
  const r = await call(h, bBody());
  assert.strictEqual(r.body.success, true); assert.strictEqual(r.body.automated, true); assert.ok(r.body.partialRefund > 0); assert.match(r.body.message, /Une partie du forfait/);
  const o = rows('orders')[0]; const likes = o.items.find((i) => i.type === 'likes');
  assert.strictEqual(likes.state, 'refused'); assert.strictEqual(likes.refunded, likes.share); assert.strictEqual(r.body.partialRefund, likes.share);
  assert.strictEqual(o.status, 'processing'); assert.strictEqual(o.partialRefund, likes.share);
  assert.strictEqual(bal('u1'), money(50 - B0 + likes.share)); assert.strictEqual(bal(ADMIN_UID), money(100 + B0 - likes.share));
  assert.deepStrictEqual(rows('wallet_transactions').map((w) => w.type).sort(), ['order_income', 'order_income_reversed', 'order_purchase', 'order_refund']);
  assert.ok(S().provider_watch.quarantine.ids['1101']); assert.strictEqual(rows('notifications').filter((n) => n.uid === ADMIN_UID).length, 1);
  assert.ok(!/1101|Incorrect/.test(JSON.stringify(r.body)), 'le client ne voit jamais l\'ID ni le message du fournisseur');
  // suite : ce service est suspendu → un nouveau forfait avec « j\'aime » est refusé AVANT paiement
  const before = bal('u1'); const r2 = await call(h, bBody({ links: { profile: P_LINK, content: C_LINK + '2' }, link: C_LINK + '2' }));
  assert.strictEqual(r2.code, 400); assert.strictEqual(r2.body.suspended, true); assert.strictEqual(bal('u1'), before);
});

test('forfait : tous les éléments refusés → remboursé EN ENTIER, verrou levé, le client peut réessayer', async () => {
  const h = freshB({ script: (rec) => (rec.action === 'add' ? { error: 'Incorrect service ID' } : {}) });
  const r = await call(h, bBody());
  assert.strictEqual(r.body.refunded, true); assert.strictEqual(r.body.automated, false); assert.match(r.body.message, /remboursé en entier/);
  assert.strictEqual(bal('u1'), 50); assert.strictEqual(bal(ADMIN_UID), 100); assert.strictEqual(r.body.newBalance, 50);
  const o = rows('orders')[0]; assert.strictEqual(o.status, 'refunded'); assert.strictEqual(o.refunded, true); assert.strictEqual(o.partialRefund, B0);
  assert.strictEqual(rows('order_locks').length, 0);
  assert.strictEqual(rows('wallet_transactions').filter((w) => w.type === 'order_refund').reduce((a, w) => a + w.amount, 0), B0, 'les 3 parts remboursées = le prix payé, ni plus ni moins');
});

test('forfait : coupure ou réponse illisible sur un élément → « à vérifier », cet élément n\'est JAMAIS remboursé tout seul, les autres sont envoyés', async () => {
  let n = 0;
  const h = freshB({ script: (rec) => (rec.action === 'add' ? (rec.service === '1101' ? new Error('réseau coupé') : { order: 7000 + (++n) }) : {}) });
  const r = await call(h, bBody());
  assert.strictEqual(r.body.success, true); assert.strictEqual(r.body.automated, 'unknown'); assert.strictEqual(r.body.refunded, undefined);
  const o = rows('orders')[0]; assert.deepStrictEqual(o.items.map((i) => i.state), ['sent', 'review', 'sent']); assert.strictEqual(o.status, 'pending_review'); assert.match(o.debugReason, /likes/);
  assert.strictEqual(bal('u1'), money(50 - B0), 'aucun remboursement automatique'); assert.strictEqual(adds().length, 3);
  assert.ok(!(S().provider_watch && S().provider_watch.quarantine), 'une simple coupure ne suspend aucun service');
  const again = await call(h, bBody()); assert.strictEqual(again.body.duplicate, true); assert.strictEqual(adds().length, 3, 'jamais renvoyé deux fois');
});

test('forfait : élément suspendu, ID absent de la liste, vente à perte, ID manquant → refus AVANT paiement, rien débité, rien envoyé', async () => {
  let h = freshB({ quarantine: { ids: { 1102: { until: Date.now() + 3600000, reason: 'Incorrect service ID', platform: 'tiktok', type: 'views', quality: 'standard' } } } });
  let r = await call(h, bBody()); assert.strictEqual(r.code, 400); assert.strictEqual(r.body.suspended, true); assert.strictEqual(bal('u1'), 50); assert.strictEqual(fetchCalls.length, 0); assert.strictEqual(rows('orders').length, 0);
  assert.ok(rows('order_guard_log').some((l) => l.kind === 'refus' && l.scope === 'quarantine' && l.serviceId === '1102' && /Forfait/.test(l.note)));
  h = freshB({ snapshot: { 9854: { r: 1 }, 1101: { r: 1 }, 1102: { x: 1 } } });   // l'ID 1102 a disparu de la dernière liste du fournisseur
  r = await call(h, bBody()); assert.strictEqual(r.code, 400); assert.strictEqual(bal('u1'), 50); assert.strictEqual(fetchCalls.length, 0);
  h = freshB({ snapshot: { 9854: { r: 1 }, 1101: { r: 1 }, 1102: { r: 500 } } });   // 500 $ / 1000 : vente à perte
  r = await call(h, bBody()); assert.strictEqual(r.code, 400); assert.strictEqual(r.body.suspended, true); assert.ok(!/500|coût|cost/i.test(r.body.error)); assert.strictEqual(fetchCalls.length, 0);
  assert.ok(rows('order_guard_log').some((l) => l.scope === 'loss'));
  h = freshB(); S().service_map.tiktok.views = { standard: null };   // « pas configuré » (null explicite : pas de repli)
  r = await call(h, bBody()); assert.strictEqual(r.code, 400); assert.match(r.body.error, /forfait n'est pas disponible/); assert.strictEqual(bal('u1'), 50); assert.strictEqual(fetchCalls.length, 0);
  h = freshB(); delete process.env.MTP_API_KEY;
  r = await call(h, bBody()); delete process.env.MTP_API_KEY; assert.strictEqual(r.code, 400); assert.strictEqual(bal('u1'), 50);
  process.env.MTP_API_KEY = 'secret-provider-key';
});

test('forfait : suspension générale (fonds épuisés) bloque les forfaits automatiques, mais pas les forfaits « à la main »', async () => {
  const h = freshB({ quarantine: { global: { until: Date.now() + 600000, reason: 'Not enough funds on balance' } } });
  const r = await call(h, bBody()); assert.strictEqual(r.code, 400); assert.strictEqual(r.body.suspended, true); assert.strictEqual(bal('u1'), 50);
  const manual = await call(h, { idToken: 'tok-u1', orderKind: 'bundle', bundleIndex: 0, price: Composite.expectedBundlePrice('instagram', 0, {}), platform: 'instagram', platformName: 'Instagram', service: 'x', quality: 'bundle', link: 'https://www.instagram.com/p/1' });
  assert.strictEqual(manual.body.automated, false); assert.strictEqual(manual.body.success, true);
  const o = rows('orders')[0]; assert.strictEqual(o.status, 'pending'); assert.match(o.manualReason, /500 à 500000/); assert.strictEqual(fetchCalls.length, 0);
});

test('forfaits « à la main » : les 5 forfaits sous le minimum du fournisseur — prix vérifié, raison notée, rien envoyé', async () => {
  const h = freshB();
  for (const [pid, name] of [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['facebook', 'Facebook'], ['kwai', 'Kwai'], ['likee', 'Likee']]) {
    const p = Composite.expectedBundlePrice(pid, 0, {});
    const bad = await call(h, { idToken: 'tok-u1', orderKind: 'bundle', bundleIndex: 0, price: money(p / 2), platform: pid, platformName: name, service: 'x', quality: 'bundle', link: 'https://exemple.com/a' });
    assert.strictEqual(bad.code, 400, pid + ' prix truqué refusé');
    const ok = await call(h, { idToken: 'tok-u1', orderKind: 'bundle', bundleIndex: 0, price: p, platform: pid, platformName: name, service: 'x', quality: 'bundle', link: 'https://exemple.com/' + pid });
    assert.strictEqual(ok.body.success, true, pid); assert.strictEqual(ok.body.automated, false);
  }
  assert.strictEqual(rows('orders').length, 5); assert.ok(rows('orders').every((o) => o.status === 'pending' && o.composite === false && /le fournisseur accepte de/.test(o.manualReason))); assert.strictEqual(fetchCalls.length, 0);
});

test('packs de monétisation : TikTok et Spotify automatiques (2 éléments, 2 liens), YouTube/Facebook/Instagram/Twitch « à la main » avec leur raison, prix toujours vérifié', async () => {
  const h = freshB({ balance: 2000 });
  const pk = (pid, price, over) => Object.assign({ idToken: 'tok-u1', orderKind: 'package', price, platform: pid, platformName: pid, service: (Composite.PACKS[pid] || { title: 'Pack' }).title, quality: 'package', link: C_LINK, links: { profile: P_LINK, content: C_LINK } }, over || {});
  const t = await call(h, pk('tiktok', 89)); assert.strictEqual(t.body.success, true); assert.strictEqual(t.body.automated, true);
  assert.deepStrictEqual(adds().map((c) => [c.service, c.link, c.quantity]), [['9854', P_LINK, '10000'], ['1102', C_LINK, '100000']]);
  const to = rows('orders')[0]; assert.strictEqual(money(to.items.reduce((a, i) => a + i.share, 0)), 89); assert.strictEqual(to.orderKind, 'package');
  const sp = await call(h, pk('spotify', 35, { links: { profile: 'https://open.spotify.com/artist/1', content: 'https://open.spotify.com/track/2' }, link: 'https://open.spotify.com/track/2' }));
  assert.strictEqual(sp.body.automated, true); assert.deepStrictEqual(adds().slice(2).map((c) => [c.service, c.quantity]), [['2101', '5000'], ['2102', '500']]);
  for (const [pid, price] of [['youtube', 149], ['facebook', 129], ['instagram', 39], ['twitch', 45]]) {
    const before = fetchCalls.length;
    const bad = await call(h, pk(pid, price - 1, { link: 'https://exemple.com/' + pid, links: undefined })); assert.strictEqual(bad.code, 400, pid);
    const ok = await call(h, pk(pid, price, { link: 'https://exemple.com/' + pid, links: undefined })); assert.strictEqual(ok.body.success, true, pid); assert.strictEqual(ok.body.automated, false);
    assert.strictEqual(fetchCalls.length, before, pid + ' : rien envoyé au fournisseur');
  }
  const manual = rows('orders').filter((o) => o.composite === false); assert.strictEqual(manual.length, 4); assert.ok(manual.every((o) => o.manualReason && o.status === 'pending' && o.orderKind === 'package'));
  assert.match(manual.find((o) => o.platformId === 'youtube').manualReason, /4 000/);
  assert.strictEqual((await call(h, pk('tiktok', 0.5))).code, 400, 'prix de pack truqué'); assert.strictEqual((await call(h, pk('nexistepas', 5))).code, 400);
});

test('forfait : anti-doublon avec deux liens (même forfait + mêmes liens = une seule commande ; autre publication = nouvelle commande)', async () => {
  const h = freshB();
  const a = await call(h, bBody()); const b = await call(h, bBody());
  assert.strictEqual(b.body.duplicate, true); assert.strictEqual(b.body.orderId, a.body.orderId); assert.strictEqual(rows('orders').length, 1); assert.strictEqual(adds().length, 3); assert.strictEqual(bal('u1'), money(50 - B0));
  const c = await call(h, bBody({ links: { profile: P_LINK, content: C_LINK + '9' }, link: C_LINK + '9' })); assert.strictEqual(c.body.duplicate, undefined); assert.strictEqual(rows('orders').length, 2);
  const d = await call(h, bBody({ bundleIndex: 1, price: Composite.expectedBundlePrice('tiktok', 1, {}) })); assert.strictEqual(d.body.duplicate, undefined); assert.strictEqual(rows('orders').length, 3);
});

test('forfait : solde insuffisant → rien d\'envoyé ni débité ; commande « service » inchangée par les forfaits', async () => {
  const h = freshB({ balance: 1 });
  const r = await call(h, bBody()); assert.strictEqual(r.body.success, false); assert.match(r.body.error, /Solde insuffisant/); assert.strictEqual(rows('orders').length, 0); assert.strictEqual(fetchCalls.length, 0); assert.strictEqual(bal('u1'), 1);
});

test('le code du forfait ne contient plus l\'ancienne mention « prix non vérifié »', () => {
  const src = fs.readFileSync(PLACE, 'utf8');
  assert.ok(!/ne sont PAS encore verifies/.test(src), 'commentaire obsolète retiré');
  assert.match(src, /Composite\.resolve/);
});
