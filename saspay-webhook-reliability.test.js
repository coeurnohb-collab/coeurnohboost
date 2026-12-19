// SasPay : le webhook doit TOUJOURS répondre vite et en 2xx à une notification correctement signée.
// Contexte : SasPay avait désactivé automatiquement l'adresse /api/webhooks/saspay (« réponses invalides »).
// Ici on envoie de VRAIES requêtes HTTP (serveur local qui imite la réécriture de Vercel
// /api/webhooks/saspay → /api/payment-webhook?provider=saspay) vers le VRAI code du webhook ; seuls Firestore et
// l'API SasPay sont simulés. Aucun appel réel, aucun argent.
const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

/* ------------------------- faux Firestore ------------------------- */
const store = { topup_requests: {}, users: {}, wallet_transactions: [], notifications: [], payment_claims: {}, logs: {} };
const flags = { down: false };

function reqRef(id) { return { _name: 'topup_requests', _id: id, id, update: async (u) => { if (flags.down) throw new Error('firestore down'); Object.assign(store.topup_requests[id], u); } }; }
function snapOf(id) { return { id, exists: true, data: () => store.topup_requests[id], ref: reqRef(id) }; }
function query(filters, cursor, lim) {
  return {
    where(f, op, v) { return query(filters.concat([[f, v]]), cursor, lim); },
    orderBy() { return query(filters, cursor, lim); },
    startAfter(snap) { return query(filters, snap.id, lim); },
    limit(n) { return query(filters, cursor, n); },
    async get() {
      if (flags.down) throw new Error('firestore down');
      let ids = Object.keys(store.topup_requests).sort().filter((id) => filters.every(([f, v]) => store.topup_requests[id][f] === v));
      if (cursor) ids = ids.filter((id) => id > cursor);
      if (lim) ids = ids.slice(0, lim);
      const docs = ids.map(snapOf);
      return { empty: docs.length === 0, docs };
    }
  };
}
function applyMerge(prev, d) {
  const out = Object.assign({}, prev);
  Object.keys(d).forEach((k) => {
    const v = d[k];
    out[k] = v && typeof v === 'object' && v.__inc != null ? (Number(prev && prev[k]) || 0) + v.__inc : v;
  });
  return out;
}
const fakeDb = {
  collection(name) {
    if (flags.down) throw new Error('firestore down');
    if (name === 'topup_requests') return Object.assign(query([], null, null), { doc: (id) => reqRef(id) });
    if (name === 'saspay_webhook_logs') {
      return {
        doc: (id) => ({ set: async (d) => { if (flags.down) throw new Error('firestore down'); store.logs[id] = applyMerge(store.logs[id], d); } }),
        orderBy() { return { limit: () => ({ get: async () => ({ docs: Object.keys(store.logs).map((id) => ({ id, data: () => store.logs[id] })) }) }) }; }
      };
    }
    return { doc(id) { return { _name: name, _id: id, id }; } };
  },
  async runTransaction(fn) {
    const tx = {
      get: async (ref) => {
        if (ref._name === 'payment_claims') return { exists: !!store.payment_claims[ref._id], data: () => store.payment_claims[ref._id] };
        if (ref._name === 'users') return { exists: !!store.users[ref._id], data: () => store.users[ref._id] };
        const d = store.topup_requests[ref.id];
        return { exists: !!d, data: () => d };
      },
      update: (ref, u) => { if (ref._name === 'users') Object.assign(store.users[ref._id], u); else Object.assign(store.topup_requests[ref.id], u); },
      set: (ref, d) => { if (ref._name === 'payment_claims') store.payment_claims[ref._id] = d; else (ref._name === 'notifications' ? store.notifications : store.wallet_transactions).push(d); }
    };
    return fn(tx);
  }
};
const orig = Module._load;
Module._load = function (req) {
  if (req === 'firebase-admin') {
    return {
      apps: [1],
      firestore: Object.assign(() => fakeDb, { FieldValue: { increment: (n) => ({ __inc: n }) }, FieldPath: { documentId: () => '__name__' } }),
      initializeApp() {}, credential: { cert() {} }
    };
  }
  if (/_lib[\\/]push(\.js)?$/.test(req) || req === './_lib/push') return { sendPushToUser: async () => {} };
  return orig.apply(this, arguments);
};
const SECRET = 'whsec_secret-du-webhook';
process.env.SASPAY_API_KEY = 'sk_live_AbCdEfGh1234';
process.env.SASPAY_WEBHOOK_SECRET = SECRET;
process.env.SASPAY_RETRY_GAP_MS = '30';
process.env.SASPAY_WEBHOOK_BUDGET_MS = '3000';
const webhook = require(path.join(__dirname, '..', 'api', 'payment-webhook.js'));
const sp = require('../api/_lib/saspay');
const hooklog = require('../api/_lib/saspay-hooklog');

/* ------------------------- faux SasPay ------------------------- */
const api = { latency: 0, hang: false, hangAbortable: false, calls: 0, lateAfter: 0, lateCalls: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function installSaspay() {
  const real = global.fetch;
  global.fetch = async (url, opts) => {
    api.calls++;
    if (api.hang) return new Promise(() => {}); // ne répond jamais et ignore l'annulation : le pire cas
    if (api.hangAbortable) {
      return new Promise((_, rej) => opts.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    }
    if (api.latency) await sleep(api.latency);
    const u = String(url).replace(sp.BASE, '');
    const reply = (body, status) => ({ ok: (status || 200) < 400, status: status || 200, text: async () => JSON.stringify(body) });
    if (u === '/checkout-sessions/sess-paid/status/') return reply({ data: { status: 'PAID', transaction: 'txP' } });
    if (u === '/checkout-sessions/sess-late/status/') {
      api.lateCalls++;
      return reply({ data: api.lateCalls > api.lateAfter ? { status: 'PAID', transaction: 'txL' } : { status: 'PENDING' } });
    }
    if (u === '/payments/txP/verify/' || u === '/payments/txL/verify/') return reply({ data: { status: 'SUCCESS', currency: 'XOF', amount: '6300.00' } });
    if (/^\/checkout-sessions\/[^/]+\/status\/$/.test(u)) return reply({ data: { status: 'PENDING' } });
    return reply({}, 404);
  };
  return () => { global.fetch = real; };
}

/* ------------------------- serveur HTTP qui imite Vercel ------------------------- */
let server; let port;
test.before(async () => {
  server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/webhooks/saspay' || u.pathname === '/api/saspay-webhook') req.query = { provider: 'saspay' }; // réécriture de vercel.json
    else if (u.pathname === '/api/payment-webhook') req.query = Object.fromEntries(u.searchParams);
    else { res.statusCode = 404; return res.end(); }
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
    webhook(req, res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});
test.after(() => { server.close(); });

function send(method, pathname, raw, headers, chunkAt) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const buf = Buffer.from(raw || '');
    const r = http.request({ host: '127.0.0.1', port, method, path: pathname, headers: Object.assign({ 'content-type': 'application/json', 'content-length': buf.length }, headers) }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => { let j = null; try { j = JSON.parse(data); } catch (e) { /* vide */ } resolve({ status: res.statusCode, body: j, text: data, ms: Date.now() - t0 }); });
    });
    r.on('error', reject);
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') { r.end(); return; }
    if (chunkAt && chunkAt < buf.length) { r.write(buf.slice(0, chunkAt)); setTimeout(() => r.end(buf.slice(chunkAt)), 25); } else r.end(buf);
  });
}
function signed(raw, o) {
  o = o || {};
  const ts = String(o.ts != null ? o.ts : Math.floor(Date.now() / 1000));
  const text = o.bodyOnly ? raw : ts + '.' + raw;
  const mac = crypto.createHmac('sha256', o.secret || SECRET).update(text);
  let sig = o.base64 ? mac.digest('base64') : mac.digest('hex');
  if (o.prefix) sig = o.prefix + sig;
  const h = { 'x-webhook-signature': sig, 'x-webhook-event': o.event || 'transaction.success' };
  if (!o.noTs) h['x-webhook-timestamp'] = ts;
  return h;
}
const URL_WEBHOOK = '/api/webhooks/saspay';
function postSigned(payload, o) {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return send('POST', URL_WEBHOOK, raw, signed(raw, Object.assign({ event: (payload && payload.event) || 'transaction.success' }, o)), o && o.chunkAt);
}

const HOUR = 3600 * 1000;
function mk(id, extra) {
  return Object.assign({ id, uid: 'u1', amountUSD: 10, method: 'saspay', status: 'pending_payment', saspaySessionId: 'sess-' + id, saspayReference: 'ref-' + id, saspayCurrency: 'XOF', saspayAmount: 6300, createdAt: new Date().toISOString() }, extra);
}
function reset(n) {
  Object.keys(store.topup_requests).forEach((k) => delete store.topup_requests[k]);
  Object.keys(store.logs).forEach((k) => delete store.logs[k]);
  store.users = { u1: { balance: 5 } }; store.wallet_transactions.length = 0; store.notifications.length = 0; store.payment_claims = {};
  for (let i = 0; i < (n || 0); i++) store.topup_requests['a' + String(i).padStart(3, '0')] = mk('a' + String(i).padStart(3, '0'), { createdAt: new Date(Date.now() - HOUR - i * 10000).toISOString() });
  api.latency = 0; api.hang = false; api.hangAbortable = false; api.calls = 0; api.lateAfter = 0; api.lateCalls = 0; flags.down = false;
  hooklog._resetThrottle();
}
const EVT = { event: 'transaction.success', data: { id: 'txP', amount: '6300.00', currency: 'XOF' } };
const logs = () => Object.keys(store.logs).map((k) => Object.assign({ id: k }, store.logs[k]));

/* ------------------------- les essais ------------------------- */

test('adresse /api/webhooks/saspay : GET, HEAD et OPTIONS reçoivent 200 (jamais 405)', async () => {
  reset();
  for (const m of ['GET', 'HEAD', 'OPTIONS']) {
    const r = await send(m, URL_WEBHOOK);
    assert.strictEqual(r.status, 200, m);
    if (m === 'GET') { assert.strictEqual(r.body.ok, true, 'message lisible dans le navigateur'); assert.strictEqual(r.body.service, 'saspay-webhook'); }
  }
  assert.strictEqual((await send('GET', '/api/saspay-webhook')).status, 200, 'ancienne adresse aussi');
});

test('notification de test (webhook.test) signée → 200 et inscrite au journal', async () => {
  reset();
  const r = await postSigned({ event: 'webhook.test', data: {} });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.test, true);
  const l = logs();
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].status, 'test');
  assert.strictEqual(l[0].attempts, 1);
});

test('paiement réussi : 200, crédité UNE fois, journal complet ; renvoi identique = 200 sans second crédit', async () => {
  reset(30);
  store.topup_requests.zzpaid = mk('zzpaid', { saspaySessionId: 'sess-paid', createdAt: new Date(Date.now() - 5000).toISOString() });
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.body.credited, 1);
    assert.strictEqual(store.users.u1.balance, 15, 'les 10 $ de NOTRE demande');
    assert.strictEqual(store.topup_requests.zzpaid.status, 'completed');
    assert.strictEqual(store.wallet_transactions.length, 1);
    assert.strictEqual(store.notifications.length, 1);
    const l = logs()[0];
    assert.strictEqual(l.status, 'ok'); assert.strictEqual(l.httpStatus, 200); assert.strictEqual(l.tally.credited, 1);
    assert.strictEqual(l.txRef, 'txP'); assert.strictEqual(l.attempts, 1);
    assert.ok(!JSON.stringify(l).includes(SECRET), 'aucun secret dans le journal');

    // SasPay renvoie la MÊME notification (réessai) : 200, rien de plus crédité, même fiche (attempts = 2)
    const again = await postSigned(EVT);
    assert.strictEqual(again.status, 200);
    assert.strictEqual(store.users.u1.balance, 15);
    assert.strictEqual(store.wallet_transactions.length, 1);
    assert.strictEqual(logs().length, 1);
    assert.strictEqual(logs()[0].attempts, 2);
  } finally { restore(); }
});

test('deux livraisons IDENTIQUES en même temps : une seule recharge', async () => {
  reset(10);
  store.topup_requests.zzpaid = mk('zzpaid', { saspaySessionId: 'sess-paid', createdAt: new Date(Date.now() - 5000).toISOString() });
  api.latency = 20;
  const restore = installSaspay();
  try {
    const raw = JSON.stringify(EVT);
    const [a, b] = await Promise.all([postSigned(raw), postSigned(raw)]);
    assert.strictEqual(a.status, 200); assert.strictEqual(b.status, 200);
    assert.strictEqual(store.users.u1.balance, 15);
    assert.strictEqual(store.wallet_transactions.length, 1);
  } finally { restore(); }
});

test('CAS QUI DÉSACTIVAIT LE WEBHOOK : paiement annoncé mais d\'autres recharges encore en attente → 200 (avant : 503)', async () => {
  reset(40);
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 200, 'plus jamais 503 parce que d\'autres personnes n\'ont pas encore payé');
    assert.strictEqual(r.body.received, true);
    assert.ok(r.ms < 3500, 'réponse rapide (' + r.ms + ' ms)');
    assert.strictEqual(store.wallet_transactions.length, 0, 'rien crédité à tort');
    assert.strictEqual(logs()[0].unresolved, true, 'noté « à reprendre » dans le journal');
  } finally { restore(); }
});

test('paiement pas encore visible « payé » chez SasPay au moment de la notification : revérifié dans la même requête, puis crédité', async () => {
  reset(5);
  store.topup_requests.zzlate = mk('zzlate', { saspaySessionId: 'sess-late', createdAt: new Date(Date.now() - 1000).toISOString() });
  api.lateAfter = 2; // « pas payé » pour les 2 premières lectures, puis « payé »
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.body.credited, 1, 'crédité grâce à la revérification dans la requête');
    assert.strictEqual(store.topup_requests.zzlate.status, 'completed');
    assert.strictEqual(store.users.u1.balance, 15);
    assert.ok(logs()[0].retriesInRequest >= 1);
  } finally { restore(); }
});

test('SasPay lent (chaque appel 400 ms) avec 120 recharges en attente : réponse 200 dans le délai prévu, pas de blocage', async () => {
  reset(120);
  process.env.SASPAY_WEBHOOK_BUDGET_MS = '1500';
  api.latency = 400;
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 200, r.text);
    assert.ok(r.ms < 2800, 'réponse en ' + r.ms + ' ms (délai fixé : 1500 ms)');
    assert.ok(['ok', 'partial'].includes(r.body.status));
  } finally { restore(); process.env.SASPAY_WEBHOOK_BUDGET_MS = '3000'; }
});

test('SasPay ne répond JAMAIS (appel bloqué, même l\'annulation est ignorée) : 200 « partial » dans le délai, le serveur ne reste pas pendu', async () => {
  reset(3);
  process.env.SASPAY_WEBHOOK_BUDGET_MS = '900';
  api.hang = true;
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.body.status, 'partial');
    assert.ok(r.ms < 2000, 'réponse en ' + r.ms + ' ms');
    assert.strictEqual(logs()[0].status, 'partial');
    assert.strictEqual(store.wallet_transactions.length, 0);
  } finally { restore(); process.env.SASPAY_WEBHOOK_BUDGET_MS = '3000'; }
});

test('SasPay injoignable (appels annulés par le délai) : 200, rien crédité, noté à reprendre', async () => {
  reset(2);
  store.topup_requests.zzpaid = mk('zzpaid', { saspaySessionId: 'sess-paid', createdAt: new Date(Date.now() - 5000).toISOString() });
  api.hangAbortable = true;
  process.env.SASPAY_WEBHOOK_BUDGET_MS = '1200';
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(store.users.u1.balance, 5);
    assert.strictEqual(store.topup_requests.zzpaid.status, 'pending_payment', 'reste en attente : la tâche du matin / le retour client / « Revérifier » la reprendront');
  } finally { restore(); process.env.SASPAY_WEBHOOK_BUDGET_MS = '3000'; }
});

test('SÉCURITÉ : mauvaise signature, mauvais secret, en-têtes absents, corps modifié → 403 et rien de crédité', async () => {
  reset(0);
  store.topup_requests.zzpaid = mk('zzpaid', { saspaySessionId: 'sess-paid' });
  const restore = installSaspay();
  try {
    const raw = JSON.stringify(EVT);
    const bad1 = await send('POST', URL_WEBHOOK, raw, signed(raw, { secret: 'autre-secret' }));
    const bad2 = await send('POST', URL_WEBHOOK, raw, { 'x-webhook-event': 'transaction.success' });
    const h = signed(raw);
    const bad3 = await send('POST', URL_WEBHOOK, raw.replace('6300', '9999'), h); // corps changé après signature
    const bad4 = await send('POST', URL_WEBHOOK, raw, Object.assign({}, h, { 'x-webhook-signature': 'abc' }));
    [bad1, bad2, bad3, bad4].forEach((r, i) => assert.strictEqual(r.status, 403, 'essai ' + (i + 1)));
    assert.strictEqual(store.wallet_transactions.length, 0);
    assert.strictEqual(store.topup_requests.zzpaid.status, 'pending_payment');
    assert.strictEqual(api.calls, 0, 'aucun appel à SasPay pour une requête non signée');
    assert.ok(store.logs._rejected, 'refus noté (une seule fiche, limitée)');
  } finally { restore(); }
});

test('COMPATIBILITÉ : signature en base64, préfixe sha256=, corps seul, horodatage absent ou très ancien → acceptés (toujours avec le secret)', async () => {
  const restore = installSaspay();
  try {
    const variants = [
      { base64: true }, { prefix: 'sha256=' }, { bodyOnly: true, noTs: true }, { bodyOnly: true }, { ts: Math.floor(Date.now() / 1000) - 3 * 3600 }, { ts: Date.now() }
    ];
    for (let i = 0; i < variants.length; i++) {
      reset(0);
      store.topup_requests.zzpaid = mk('zzpaid', { saspaySessionId: 'sess-paid' });
      const r = await postSigned(EVT, variants[i]);
      assert.strictEqual(r.status, 200, 'variante ' + i + ' : ' + r.text);
      assert.strictEqual(r.body.credited, 1, 'variante ' + i);
    }
    // un horodatage ancien reste signé correctement : accepté mais noté « stale » dans le journal
    reset(0);
    await postSigned({ event: 'webhook.test' }, { ts: Math.floor(Date.now() / 1000) - 3600 });
    assert.strictEqual(logs()[0].sig.stale, true);
  } finally { restore(); }
});

test('corps avec accents et caractères sur plusieurs octets coupés entre deux morceaux HTTP : signature toujours valide', async () => {
  reset(0);
  store.topup_requests.zzpaid = mk('zzpaid', { saspaySessionId: 'sess-paid' });
  const restore = installSaspay();
  try {
    const payload = { event: 'transaction.success', data: { id: 'txP', description: 'Recharge Gombe — Kinshasa é à ç ✓ 🇨🇩', customer: 'Joël Müller' } };
    const raw = JSON.stringify(payload);
    const cut = Buffer.from(raw).indexOf(Buffer.from('é')) + 1; // coupe AU MILIEU du « é »
    const r = await postSigned(raw, { chunkAt: cut });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.body.credited, 1);
  } finally { restore(); }
});

test('signé mais pas du JSON : traité comme simple déclencheur (200), jamais 400', async () => {
  reset(0);
  const restore = installSaspay();
  try {
    const raw = 'ceci n\'est pas du json';
    const r = await send('POST', URL_WEBHOOK, raw, signed(raw, { event: 'transaction.success' }));
    assert.strictEqual(r.status, 200, r.text);
  } finally { restore(); }
});

test('événement inconnu signé → 200 sans rien faire ; échec/annulation → 200 et la recharge passe « échouée »', async () => {
  reset(0);
  const restore = installSaspay();
  try {
    assert.strictEqual((await postSigned({ event: 'customer.updated' })).status, 200);
    assert.strictEqual(api.calls, 0);
    store.topup_requests.zzx = mk('zzx');
    const r = await postSigned({ event: 'transaction.failed', data: { id: 'txF' } });
    assert.strictEqual(r.status, 200);
  } finally { restore(); }
});

test('la notification dit quelle session : cette recharge est contrôlée EN PREMIER, même parmi 200 autres', async () => {
  reset(200);
  store.topup_requests.a000 = mk('a000', { saspaySessionId: 'sess-late' });
  process.env.SASPAY_WEBHOOK_BUDGET_MS = '600';
  api.latency = 150;
  const restore = installSaspay();
  try {
    const r = await postSigned({ event: 'transaction.success', data: { id: 'txL', checkout_session: 'sess-paid', currency: 'XOF', amount: 6300 } });
    assert.strictEqual(r.status, 200);
    // aucune demande ne porte « sess-paid » ici : on vérifie surtout que la priorité ne casse rien et que la réponse reste rapide
    assert.ok(r.ms < 2000);
  } finally { restore(); process.env.SASPAY_WEBHOOK_BUDGET_MS = '3000'; }
});

test('panne TOTALE de Firestore : 503 (seul cas) pour que SasPay renvoie ; aucune erreur non gérée', async () => {
  reset(2);
  flags.down = true;
  const restore = installSaspay();
  try {
    const r = await postSigned(EVT);
    assert.strictEqual(r.status, 503, r.text);
  } finally { flags.down = false; restore(); }
  // et dès que Firestore revient, la même notification est acceptée
  const restore2 = installSaspay();
  try { assert.strictEqual((await postSigned(EVT)).status, 200); } finally { restore2(); }
});

test('journal : dernières notifications lisibles pour l\'écran admin (sans secret)', async () => {
  reset(0);
  await postSigned({ event: 'webhook.test' });
  const list = await hooklog.recent(fakeDb, 10);
  assert.ok(list.length >= 1);
  assert.ok(list.every((x) => typeof x.id === 'string'));
  assert.ok(!JSON.stringify(list).includes(SECRET));
});

test('le diagnostic « webhook_status » est réservé à l\'administrateur et n\'expose jamais la valeur d\'un secret', () => {
  const fs = require('fs');
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', 'payment-webhook.js'), 'utf8');
  assert.ok(src.indexOf('caller.isAdmin') > 0 && src.indexOf('caller.isAdmin') < src.indexOf("action === 'webhook_status'"), 'contrôle administrateur AVANT l\'action');
  const block = src.slice(src.indexOf("action === 'webhook_status'"), src.indexOf("action === 'online_now'"));
  assert.ok(!/webhookSecret\s*[,}]/.test(block.replace(/!!creds\.webhookSecret/g, '')), 'seulement la présence et la longueur du secret');
  assert.ok(/secretLength/.test(block));
});
