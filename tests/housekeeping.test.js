// Ménage automatique : rappel de fin d'abonnement, résumé admin, et branchement dans la tâche quotidienne.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { expiryReminders, adminDigest, runHousekeeping, reminderText } = require('../api/_lib/housekeeping.js');

const NOW = Date.parse('2026-12-06T08:00:00Z');
const iso = (days) => new Date(NOW + days * 86400000).toISOString();
const ADMIN = 'ADMIN';

// Petite base de test : where (==, >, <=), limit, get, doc(get/set/update), add.
function makeDb(seed) {
  const cols = {};
  Object.keys(seed || {}).forEach((c) => { cols[c] = Object.assign({}, seed[c]); });
  let auto = 0;
  const colOf = (n) => (cols[n] = cols[n] || {});
  const ref = (n, id) => ({
    id,
    async get() { const d = colOf(n)[id]; return { exists: d !== undefined, id, data: () => d }; },
    async set(o) { colOf(n)[id] = Object.assign({}, o); },
    async update(o) { colOf(n)[id] = Object.assign({}, colOf(n)[id], o); }
  });
  return {
    cols,
    collection(n) {
      const f = []; let lim = 1000;
      const q = {
        where(field, op, v) { f.push([field, op, v]); return q; },
        limit(l) { lim = l; return q; },
        async get() {
          const rows = Object.keys(colOf(n)).filter((id) => f.every(([k, op, v]) => {
            const x = colOf(n)[id][k];
            if (op === '==') return x === v;
            if (op === '>') return x !== undefined && String(x) > String(v);
            if (op === '<=') return x !== undefined && String(x) <= String(v);
            return false;
          })).slice(0, lim);
          return { docs: rows.map((id) => ({ id, data: () => colOf(n)[id], ref: ref(n, id) })), size: rows.length };
        },
        doc(id) { return ref(n, id); },
        async add(o) { const id = 'auto' + (++auto); colOf(n)[id] = Object.assign({}, o); return ref(n, id); }
      };
      return q;
    }
  };
}
function pushSpy() { const calls = []; const fn = async (...a) => { calls.push(a); return { sent: 1 }; }; fn.calls = calls; return fn; }
const notifs = (db) => Object.values(db.cols.notifications || {});

test('rappel : un site Premium qui se termine dans 2 jours est prévenu une seule fois', async () => {
  const db = makeDb({ mini_sites: { u1: { premium: true, premiumUntil: iso(2) } } });
  const push = pushSpy();
  const r1 = await expiryReminders({ db, push, now: NOW, adminUid: ADMIN });
  assert.strictEqual(r1.reminded, 1);
  assert.strictEqual(notifs(db).length, 1);
  assert.strictEqual(notifs(db)[0].uid, 'u1');
  assert.strictEqual(notifs(db)[0].read, false);
  assert.match(notifs(db)[0].title, /Premium/);
  assert.strictEqual(push.calls.length, 1);
  // 2e passage le lendemain : même échéance → aucun doublon
  const r2 = await expiryReminders({ db, push, now: NOW + 86400000, adminUid: ADMIN });
  assert.strictEqual(r2.reminded, 0);
  assert.strictEqual(notifs(db).length, 1);
});

test('rappel : abonnement lointain, déjà terminé ou non actif → aucun rappel', async () => {
  const db = makeDb({
    mini_sites: {
      far: { premium: true, premiumUntil: iso(40) },
      done: { premium: true, premiumUntil: iso(-1) },
      off: { premium: false, premiumUntil: iso(1) },
      none: { premium: true }
    }
  });
  const r = await expiryReminders({ db, push: pushSpy(), now: NOW, adminUid: ADMIN });
  assert.strictEqual(r.reminded, 0);
  assert.strictEqual(notifs(db).length, 0);
});

test('rappel : après une prolongation (nouvelle date) un nouveau rappel peut partir plus tard', async () => {
  const db = makeDb({ mini_sites: { u1: { premium: true, premiumUntil: iso(2), expiryReminded: iso(2) } } });
  assert.strictEqual((await expiryReminders({ db, now: NOW, adminUid: ADMIN })).reminded, 0);
  db.cols.mini_sites.u1.premiumUntil = iso(32); // prolongé d'un mois
  assert.strictEqual((await expiryReminders({ db, now: NOW + 30 * 86400000, adminUid: ADMIN })).reminded, 1);
});

test('rappel : Business Pro aussi ; le compte administrateur est ignoré', async () => {
  const db = makeDb({
    businesses: { b1: { pro: true, proUntil: iso(1) } },
    mini_sites: { [ADMIN]: { premium: true, premiumUntil: iso(1) } }
  });
  const r = await expiryReminders({ db, now: NOW, adminUid: ADMIN });
  assert.strictEqual(r.reminded, 1);
  assert.strictEqual(notifs(db)[0].uid, 'b1');
  assert.match(notifs(db)[0].title, /Business Pro/);
});

test('rappel : une alerte téléphone qui échoue ne fait pas réécrire le rappel (pas de doublon)', async () => {
  const db = makeDb({ mini_sites: { u1: { premium: true, premiumUntil: iso(2) } } });
  const bad = async () => { throw new Error('push KO'); };
  const r1 = await expiryReminders({ db, push: bad, now: NOW, adminUid: ADMIN });
  assert.strictEqual(r1.errors, 1);
  assert.strictEqual(db.cols.mini_sites.u1.expiryReminded, iso(2), 'le rappel est noté avant l\'alerte téléphone');
  const r2 = await expiryReminders({ db, push: bad, now: NOW + 3600000, adminUid: ADMIN });
  assert.strictEqual(r2.reminded, 0);
  assert.strictEqual(notifs(db).length, 1);
});

test('rappel : jamais de modification d\'argent ni de statut (seul expiryReminded est écrit)', async () => {
  const site = { premium: true, premiumUntil: iso(2), businessName: 'X' };
  const db = makeDb({ mini_sites: { u1: Object.assign({}, site) } });
  await expiryReminders({ db, now: NOW, adminUid: ADMIN });
  const after = db.cols.mini_sites.u1;
  assert.deepStrictEqual(Object.assign({}, after, { expiryReminded: undefined }), Object.assign({}, site, { expiryReminded: undefined }));
  assert.ok(!('balance' in after));
});

test('résumé admin : rien en attente depuis plus de 24 h → aucune notification', async () => {
  const db = makeDb({
    withdrawal_requests: { w1: { status: 'pending', createdAt: new Date(NOW - 3600000).toISOString() } },
    topup_requests: { t1: { status: 'completed', createdAt: new Date(NOW - 99 * 3600000).toISOString() } }
  });
  const r = await adminDigest({ db, push: pushSpy(), adminUid: ADMIN, now: NOW });
  assert.strictEqual(r.sent, false);
  assert.strictEqual(notifs(db).length, 0);
});

test('résumé admin : retraits et recharges à vérifier anciens → une notification, pas plus d\'une par 20 h', async () => {
  const old = new Date(NOW - 30 * 3600000).toISOString();
  const db = makeDb({
    withdrawal_requests: { w1: { status: 'pending', createdAt: old }, w2: { status: 'pending', createdAt: old }, w3: { status: 'paid', createdAt: old } },
    topup_requests: { t1: { status: 'pending_admin_review', createdAt: old } }
  });
  const push = pushSpy();
  const r = await adminDigest({ db, push, adminUid: ADMIN, now: NOW });
  assert.strictEqual(r.sent, true);
  assert.strictEqual(r.withdrawals, 2); assert.strictEqual(r.topups, 1);
  const n = notifs(db);
  assert.strictEqual(n.length, 1);
  assert.strictEqual(n[0].uid, ADMIN);
  assert.match(n[0].body, /2 retraits/); assert.match(n[0].body, /1 recharge à vérifier/);
  assert.strictEqual(push.calls.length, 1);
  assert.strictEqual(push.calls[0][3], '/admin.html');
  // repasse 2 h plus tard → rien de nouveau
  const r2 = await adminDigest({ db, push, adminUid: ADMIN, now: NOW + 2 * 3600000 });
  assert.strictEqual(r2.sent, false);
  assert.strictEqual(notifs(db).length, 1);
  // et 21 h plus tard → un nouveau résumé peut partir
  const r3 = await adminDigest({ db, push, adminUid: ADMIN, now: NOW + 21 * 3600000 });
  assert.strictEqual(r3.sent, true);
});

test('runHousekeeping : une tâche qui plante n\'empêche pas l\'autre', async () => {
  const db = makeDb({ mini_sites: { u1: { premium: true, premiumUntil: iso(2) } } });
  const real = db.collection.bind(db);
  db.collection = (n) => { if (n === 'withdrawal_requests') throw new Error('panne'); return real(n); };
  const r = await runHousekeeping({ db, push: pushSpy(), adminUid: ADMIN, now: NOW });
  assert.strictEqual(r.reminders.reminded, 1);
  assert.ok(r.digest.error);
});

test('texte du rappel : date en français, sans promesse trompeuse', () => {
  const t = reminderText({ label: 'site Premium' }, '2026-12-09T08:00:00.000Z');
  assert.match(t.body, /9 décembre/);
  assert.ok(!/gratuit|offre|dernier|vite|urgent/i.test(t.title + t.body));
});

/* ---- branchement dans les fichiers du serveur ---- */
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('tâche quotidienne : ménage chargé en douceur, comparaison du secret à temps constant, 60 s autorisées', () => {
  const cron = read('api/run-scheduled-broadcasts.js');
  assert.match(cron, /try \{ housekeeping = require\('\.\/_lib\/housekeeping'\)/);
  assert.match(cron, /timingSafeEqual/);
  assert.ok(!/authHeader !== `Bearer/.test(cron), 'plus de comparaison directe du secret');
  assert.match(cron, /runHousekeeping/);
  assert.match(cron, /settlePendingSaspayAuto/);
  const v = JSON.parse(read('vercel.json'));
  assert.strictEqual(v.functions['api/run-scheduled-broadcasts.js'].maxDuration, 60);
  assert.strictEqual(v.crons.length, 2, 'toujours deux tâches planifiées (limite du plan gratuit)');
  assert.match(read('api/mtp-balance.js'), /timingSafeEqual/);
});

test('webhook paiements : réglage « corps brut » posé après l\'export, et la revérification automatique SasPay est exportée', () => {
  const src = read('api/payment-webhook.js');
  const iExport = src.indexOf('module.exports = async function handler');
  const iConfig = src.indexOf('module.exports.config');
  assert.ok(iExport > 0 && iConfig > iExport, 'config après l\'export de la fonction');
  assert.match(src, /module\.exports\.settlePendingSaspayAuto/);
});

/* ---- la tâche quotidienne complète, exécutée pour de vrai avec une base factice ---- */
const Module = require('module');
function runCron({ authHeader, secret, hkBroken, whBroken }) {
  const cronPath = path.join(__dirname, '..', 'api', 'run-scheduled-broadcasts.js');
  const real = Module._load;
  // La tâche quotidienne lit l'horloge réelle : la fin d'abonnement se calcule donc à partir de MAINTENANT (et non d'une date fixe).
  const db = makeDb({ mini_sites: { u1: { premium: true, premiumUntil: new Date(Date.now() + 2 * 86400000).toISOString() } } });
  const generic = (n) => {
    const base = db.collection(n);
    const empty = { docs: [], size: 0, empty: true, forEach() {} };
    const q = { where() { return q; }, orderBy() { return q; }, limit() { return q; }, startAfter() { return q; }, select() { return q; }, async get() { return empty; } };
    return (n === 'mini_sites' || n === 'notifications' || n === 'app_config' || n === 'withdrawal_requests' || n === 'topup_requests') ? base : Object.assign({ doc() { return { async get() { return { exists: false, data: () => undefined }; }, async set() {}, async update() {} }; }, async add() { return {}; } }, q);
  };
  const fakeDb = { collection: generic };
  const pushCalls = [];
  Module._load = function (req, parent, isMain) {
    if (req === 'firebase-admin') return { firestore: Object.assign(() => fakeDb, { FieldValue: { increment: (n) => n } }), apps: [1] };
    if (/_lib\/security$/.test(req)) return { initFirebaseAdmin() {}, ADMIN_UID: ADMIN };
    if (/_lib\/push$/.test(req)) return { sendBroadcastToAllUsers: async () => ({}), sendPushToUser: async (...a) => { pushCalls.push(a); } };
    if (/_lib\/inactive-cleanup$/.test(req)) return { runInactiveCleanup: async () => ({ ok: true }) };
    if (/_lib\/balance-guard$/.test(req)) return { runBalanceGuard: async () => ({ ok: true }) };
    if (/_lib\/housekeeping$/.test(req)) { if (hkBroken) throw new Error('fichier absent'); return real.apply(this, arguments); }
    if (/\/payment-webhook$/.test(req)) { if (whBroken) throw new Error('webhook KO'); return { settlePendingSaspayAuto: async () => ({ credited: 1, pending: 0 }) }; }
    return real.apply(this, arguments);
  };
  delete require.cache[cronPath];
  let handler;
  const savedSecret = process.env.CRON_SECRET;
  process.env.CRON_SECRET = secret;
  try { handler = require(cronPath); } finally { Module._load = real; }
  return (async () => {
    let status = 0, body = null;
    const res = { status(c) { status = c; return res; }, json(b) { body = b; return res; } };
    Module._load = function (req, parent, isMain) { return arguments.length && /payment-webhook$/.test(req) ? (whBroken ? (() => { throw new Error('webhook KO'); })() : { settlePendingSaspayAuto: async () => ({ credited: 1, pending: 0 }) }) : real.apply(this, arguments); };
    try { await handler({ method: 'GET', headers: { authorization: authHeader }, query: {} }, res); } finally { Module._load = real; if (savedSecret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = savedSecret; }
    return { status, body, db, pushCalls };
  })();
}

test('tâche quotidienne : secret faux → 401 ; secret exact → 200 avec ménage et SasPay', async () => {
  const bad = await runCron({ authHeader: 'Bearer faux', secret: 'abc' });
  assert.strictEqual(bad.status, 401);
  const ok = await runCron({ authHeader: 'Bearer abc', secret: 'abc' });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.body.success, true);
  assert.strictEqual(ok.body.tidy.reminders.reminded, 1);
  assert.strictEqual(ok.body.saspay.credited, 1);
  assert.ok(ok.pushCalls.some((c) => c[0] === 'u1'), 'alerte téléphone envoyée au propriétaire du site');
});

test('tâche quotidienne : fichier de ménage absent ou SasPay en panne → le reste fonctionne quand même', async () => {
  const a = await runCron({ authHeader: 'Bearer abc', secret: 'abc', hkBroken: true });
  assert.strictEqual(a.status, 200);
  assert.strictEqual(a.body.tidy, null);
  const b = await runCron({ authHeader: 'Bearer abc', secret: 'abc', whBroken: true });
  assert.strictEqual(b.status, 200);
  assert.ok(b.body.saspay && b.body.saspay.error);
  assert.strictEqual(b.body.tidy.reminders.reminded, 1);
});
