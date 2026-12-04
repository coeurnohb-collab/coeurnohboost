// Équipe et rôles : chaque rôle ne peut faire que ce qui le concerne, vérifié par le serveur ; la modération met un site hors ligne pour de bon.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
const FUTURE = new Date(Date.now() + 90 * 86400000).toISOString();
const staffLib = require('../api/_lib/staff-roles');

// ---------- serveur de pages avec une base en mémoire (collections, where, add, compteurs) ----------
function loadServer(seed, opts) {
  opts = opts || {};
  const cols = {};
  Object.keys(seed || {}).forEach((n) => { cols[n] = new Map(Object.entries(seed[n])); });
  const col = (n) => cols[n] || (cols[n] = new Map());
  let auto = 0;
  const merge = (cur, v) => { const out = Object.assign({}, cur); Object.keys(v).forEach((k) => { const x = v[k]; out[k] = x && x.__inc ? (Number(out[k]) || 0) + x.__inc : x; }); return out; };
  const snapOf = (n, ids) => { const docs = ids.map((id) => ({ id, exists: true, data: () => col(n).get(id) })); return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) }; };
  const ref = (n, id) => ({ id, get: async () => ({ id, exists: col(n).has(id), data: () => col(n).get(id) }), set: async (v, o) => { col(n).set(id, o && o.merge ? merge(col(n).get(id) || {}, v) : v); }, update: async (v) => { col(n).set(id, merge(col(n).get(id) || {}, v)); }, delete: async () => { col(n).delete(id); } });
  const query = (n, filters, lim, ord) => ({
    where(f, op, v) { return query(n, filters.concat([[f, v, op]]), lim, ord); }, limit(k) { return query(n, filters, k, ord); }, orderBy(f, dir) { return query(n, filters, lim, [f, dir]); },
    get: async () => { let ids = [...col(n).keys()].filter((id) => filters.every(([f, v, op]) => { const x = col(n).get(id)[f]; return op === '>=' ? String(x || '') >= String(v) : x === v; })); if (ord) ids.sort((a, b) => { const x = String(col(n).get(a)[ord[0]] || ''), y = String(col(n).get(b)[ord[0]] || ''); return ord[1] === 'desc' ? y.localeCompare(x) : x.localeCompare(y); }); ids = ids.slice(0, lim || 1e9); return snapOf(n, ids); }
  });
  const db = { collection: (n) => Object.assign(query(n, [], 0), { doc: (id) => ref(n, id == null ? 'auto' + (++auto) : id), add: async (v) => { const id = 'auto' + (++auto); col(n).set(id, v); return { id }; } }), getAll: async (...r) => Promise.all(r.map((x) => x.get())), batch: () => ({ set() {}, update() {}, commit: async () => {} }) };
  const admin = { auth: () => ({ getUserByEmail: async (e) => { const u = (opts.users || {})[e]; if (!u) { const er = new Error('no user'); er.code = 'auth/user-not-found'; throw er; } return u; } }), firestore: Object.assign(() => db, { FieldValue: { increment: (k) => ({ __inc: k }), serverTimestamp: () => 'ts', delete: () => ({ __del: 1 }) } }) };
  const hits = new Map(), pushes = [];
  const origLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') return admin;
    if (request === './_lib/security') return {
      initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller: async (r) => ({ uid: (r && r.uid) || 'x' }),
      enforceRateLimit: async (o) => { const k = o.scope + ':' + o.id; const n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > o.limit) { const e = new Error('Trop de demandes'); e.status = 429; throw e; } },
      cleanText: (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : ''), getClientIp: (r) => (r && r.ip) || '5.5.5.5'
    };
    if (request === './_lib/push') return { sendPushToUser: async (...a) => { pushes.push(a); } };
    if (opts.without && request === './_lib/' + opts.without) { const e = new Error("Cannot find module '" + request + "'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
    return origLoad.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/](render-site\.js|_lib[\\/][\w.-]+\.js)$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = origLoad;
  return { h, cols, pushes };
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); out.json = x; this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const SITE = (extra) => Object.assign({ slug: 'chez-paul', status: 'published', premium: true, premiumUntil: FUTURE, businessName: 'Chez Paul', tagline: 'Cuisine congolaise à Gombe', siteType: 'restaurant', template: 'classique', booking: { enabled: true }, newsletter: { enabled: true }, createdAt: '2026-11-01T10:00:00.000Z' }, extra || {});
const NOW = Date.now();
const iso = (d) => new Date(NOW - d * 86400000).toISOString();
const USERS = {
  'paul@exemple.com': { uid: 'uidPaul0001', email: 'paul@exemple.com', displayName: 'Paul Mbala', metadata: { creationTime: 'Mon, 01 Jun 2026 10:00:00 GMT', lastSignInTime: 'Mon, 30 Nov 2026 10:00:00 GMT' }, disabled: false },
  'owner@exemple.com': { uid: ADMIN, email: 'owner@exemple.com', displayName: 'Propriétaire', metadata: {} }
};
const seed = () => ({
  mini_sites: { uidSiteA0001: SITE() , [ADMIN]: SITE({ slug: 'coeurnoh', businessName: 'Coeurnoh' }) },
  users: { uidPaul0001: { name: 'Paul Mbala', balance: 123.45 } },
  staff: { uidMod0001: { role: 'moderator', active: true }, uidSup0001: { role: 'support', active: true }, uidAcc0001: { role: 'accountant', active: true }, uidOff0001: { role: 'moderator', active: false } },
  reports: { rpt0000001: { reason: 'spam', targetId: 'pub123456', comment: 'Publicité répétée', status: 'pending', createdAt: iso(1), reporterUid: 'uidSecretReporter' } },
  site_reports: { srp0000001: { siteId: 'uidSiteA0001', slug: 'chez-paul', name: 'Chez Paul', reason: 'arnaque', note: 'Demande de l’argent à l’avance', status: 'new', createdAt: iso(1), verified: true } },
  topup_requests: {
    d1: { amountUSD: 20, status: 'completed', method: 'saspay', country: 'RDC', createdAt: iso(2), uid: 'uidSecretU1', phone: '+243990000001' },
    d2: { amountUSD: 10, status: 'completed', method: 'crypto', createdAt: iso(5), uid: 'uidSecretU2' },
    d3: { amountUSD: 5, status: 'pending_payment', method: 'saspay', createdAt: iso(1), uid: 'uidSecretU3' },
    d4: { amountUSD: 99, status: 'completed', method: 'saspay', createdAt: iso(200) }
  },
  withdrawal_requests: { w1: { amountUSD: 30, netUSD: 28.5, feeUSD: 1.5, status: 'paid', method: 'airtel', accountDetails: 'COMPTE-SECRET-0999', uid: 'uidSecretU4', createdAt: iso(3) }, w2: { amountUSD: 12, status: 'pending', method: 'mtn', accountDetails: 'COMPTE-SECRET-0888', createdAt: iso(1) } },
  orders: { o1: { price: 4.5, status: 'pending', platform: 'Instagram', email: 'secret-client@exemple.com', createdAt: iso(1) }, o2: { price: 2, status: 'completed', createdAt: iso(4) } },
  site_help: { uidSiteA0001: { slug: 'chez-paul', siteName: 'Chez Paul', status: 'open', messages: [{ from: 'owner', text: 'Bonjour, comment changer ma photo ?', at: iso(1) }], unreadAdmin: true, updatedAt: iso(1) } }
});
const act = (h, uid, action, body) => call(h, { method: 'POST', uid, ip: '8.8.8.' + (1 + Math.floor(Math.random() * 200)), body: Object.assign({ action }, body || {}) });
const N = (o) => JSON.stringify(o.json || {});

test('rôles : permissions de chaque rôle', () => {
  const { can, ROLES, STAFF_ROLES } = staffLib;
  assert.deepStrictEqual(STAFF_ROLES, ['moderator', 'support', 'accountant']);
  assert.ok(can('owner', 'finance') && can('owner', 'n-importe-quoi'));
  assert.ok(can('moderator', 'reports') && can('moderator', 'sites_hide') && !can('moderator', 'finance') && !can('moderator', 'help'));
  assert.ok(can('support', 'help') && can('support', 'user_find') && !can('support', 'reports') && !can('support', 'finance'));
  assert.ok(can('accountant', 'finance') && !can('accountant', 'reports') && !can('accountant', 'user_find') && !can('accountant', 'sites_hide'));
  assert.ok(!can('', 'reports') && !can(undefined, 'reports') && !can('pirate', 'reports'));
  assert.ok(ROLES.owner.label && ROLES.moderator.label && ROLES.support.label && ROLES.accountant.label);
});

test('rôles : qui est quoi (propriétaire, équipe, inactif, inconnu)', async () => {
  const { h } = loadServer(seed(), { users: USERS });
  let r = await act(h, ADMIN, 'staff_me'); assert.strictEqual(r.json.role, 'owner'); assert.deepStrictEqual(r.json.perms, ['*']);
  r = await act(h, 'uidMod0001', 'staff_me'); assert.strictEqual(r.json.role, 'moderator'); assert.strictEqual(r.json.label, 'Modérateur');
  r = await act(h, 'uidOff0001', 'staff_me'); assert.strictEqual(r.json.role, '', 'compte désactivé : aucun rôle');
  r = await act(h, 'uidInconnu1', 'staff_me'); assert.strictEqual(r.json.role, ''); assert.deepStrictEqual(r.json.perms, []);
});

test('rôles : chaque action refuse les rôles qui n’y ont pas droit (côté serveur)', async () => {
  const { h } = loadServer(seed(), { users: USERS });
  const OK = 200, NO = 403;
  const matrix = {
    staff_list: { owner: OK, moderator: NO, support: NO, accountant: NO, nobody: NO },
    staff_invite: { owner: 404, moderator: NO, support: NO, accountant: NO, nobody: NO },       // 404 : e-mail inconnu, mais le propriétaire est bien autorisé
    staff_set_role: { owner: 404, moderator: NO, support: NO, accountant: NO, nobody: NO },
    staff_remove: { owner: OK, moderator: NO, support: NO, accountant: NO, nobody: NO },
    staff_reports: { owner: OK, moderator: OK, support: NO, accountant: NO, nobody: NO },
    staff_report_resolve: { owner: 404, moderator: 404, support: NO, accountant: NO, nobody: NO },
    staff_site_hide: { owner: 404, moderator: 404, support: NO, accountant: NO, nobody: NO },
    staff_user_find: { owner: 404, moderator: NO, support: 404, accountant: NO, nobody: NO },
    staff_finance: { owner: OK, moderator: NO, support: NO, accountant: OK, nobody: NO },
    site_help_admin_list: { owner: OK, moderator: NO, support: OK, accountant: NO, nobody: NO }
  };
  const who = { owner: ADMIN, moderator: 'uidMod0001', support: 'uidSup0001', accountant: 'uidAcc0001', nobody: 'uidNobody01' };
  const body = { staff_invite: { email: 'inconnu@exemple.com', role: 'support' }, staff_set_role: { uid: 'uidZzzzzzzz', role: 'support' }, staff_remove: { uid: 'uidZzzzzzzz' }, staff_report_resolve: { kind: 'site', id: 'srpInconnu1', status: 'done' }, staff_site_hide: { siteId: 'uidInconnu1', hidden: true }, staff_user_find: { email: 'inconnu@exemple.com' } };
  for (const a of Object.keys(matrix)) for (const r of Object.keys(who)) {
    const x = await act(h, who[r], a, body[a]);
    assert.strictEqual(x.status, matrix[a][r], a + ' pour ' + r + ' : ' + x.status + ' ' + N(x));
  }
});

test('équipe : le propriétaire ajoute, change et retire une personne ; le journal garde tout', async () => {
  const { h, cols, pushes } = loadServer(seed(), { users: USERS });
  let r = await act(h, ADMIN, 'staff_invite', { email: 'paul@exemple.com', role: 'support' });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.member.uid, 'uidPaul0001'); assert.strictEqual(r.json.member.role, 'support');
  assert.strictEqual(cols.staff.get('uidPaul0001').role, 'support');
  assert.strictEqual(cols.users.get('uidPaul0001').staffRole, 'support', 'le bouton « Équipe » s’affiche pour cette personne');
  assert.strictEqual(cols.users.get('uidPaul0001').balance, 123.45, 'le reste du profil n’est pas touché');
  assert.ok(pushes.length >= 1, 'la personne est prévenue');
  r = await act(h, 'uidPaul0001', 'staff_user_find', { email: 'paul@exemple.com' }); assert.strictEqual(r.status, 200, 'le rôle est actif tout de suite');
  r = await act(h, ADMIN, 'staff_set_role', { uid: 'uidPaul0001', role: 'accountant' });
  assert.strictEqual(r.status, 200);
  r = await act(h, 'uidPaul0001', 'staff_finance', { days: 30 }); assert.strictEqual(r.status, 200, 'nouveau rôle actif tout de suite');
  r = await act(h, 'uidPaul0001', 'staff_user_find', { email: 'paul@exemple.com' }); assert.strictEqual(r.status, 403, 'l’ancien accès est fermé');
  r = await act(h, ADMIN, 'staff_remove', { uid: 'uidPaul0001' }); assert.strictEqual(r.status, 200);
  assert.ok(!cols.staff.has('uidPaul0001')); assert.ok(cols.users.get('uidPaul0001').staffRole && cols.users.get('uidPaul0001').staffRole.__del, 'repère retiré');
  r = await act(h, 'uidPaul0001', 'staff_finance', { days: 30 }); assert.strictEqual(r.status, 403, 'retiré : plus aucun accès');
  const l = await act(h, ADMIN, 'staff_list');
  const actions = l.json.log.map((x) => x.action);
  assert.ok(actions.includes('staff_invite') && actions.includes('staff_role_change') && actions.includes('staff_remove') && actions.includes('finance_view'));
  assert.ok(!l.json.team.some((m) => m.uid === 'uidOff0001') || l.json.team.find((m) => m.uid === 'uidOff0001').active === false);
});

test('équipe : cas refusés (rôle inconnu, propriétaire, e-mail invalide ou sans compte, personne hors équipe)', async () => {
  const { h } = loadServer(seed(), { users: USERS });
  assert.strictEqual((await act(h, ADMIN, 'staff_invite', { email: 'paul@exemple.com', role: 'owner' })).status, 400);
  assert.strictEqual((await act(h, ADMIN, 'staff_invite', { email: 'paul@exemple.com', role: 'dieu' })).status, 400);
  assert.strictEqual((await act(h, ADMIN, 'staff_invite', { email: 'owner@exemple.com', role: 'support' })).status, 400, 'le propriétaire ne s’ajoute pas');
  assert.strictEqual((await act(h, ADMIN, 'staff_invite', { email: 'pas-un-email', role: 'support' })).status, 400);
  const u = await act(h, ADMIN, 'staff_invite', { email: 'personne@exemple.com', role: 'support' }); assert.strictEqual(u.status, 404); assert.match(u.json.error, /créer son compte/);
  assert.strictEqual((await act(h, ADMIN, 'staff_set_role', { uid: 'uidPaul0001', role: 'support' })).status, 404);
  assert.strictEqual((await act(h, ADMIN, 'staff_set_role', { uid: '../x', role: 'support' })).status, 400);
});

test('modération : signalements lus et traités, journal tenu, aucune donnée sur le signaleur', async () => {
  const { h, cols } = loadServer(seed(), { users: USERS });
  const r = await act(h, 'uidMod0001', 'staff_reports');
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.app.length, 1); assert.strictEqual(r.json.sites.length, 1);
  assert.ok(!N(r).includes('uidSecretReporter'), 'l’identité du signaleur reste privée');
  assert.strictEqual(r.json.sites[0].hidden, false);
  let x = await act(h, 'uidMod0001', 'staff_report_resolve', { kind: 'app', id: 'rpt0000001', status: 'resolved' }); assert.strictEqual(x.status, 200);
  assert.strictEqual(cols.reports.get('rpt0000001').status, 'resolved'); assert.strictEqual(cols.reports.get('rpt0000001').handledBy, 'uidMod0001');
  x = await act(h, 'uidMod0001', 'staff_report_resolve', { kind: 'site', id: 'srp0000001', status: 'dismissed' }); assert.strictEqual(x.status, 200);
  assert.strictEqual(cols.site_reports.get('srp0000001').status, 'dismissed');
  assert.strictEqual((await act(h, 'uidMod0001', 'staff_report_resolve', { kind: 'site', id: 'srp0000001', status: 'resolved' })).status, 400, 'état non valable pour un site');
  assert.strictEqual((await act(h, 'uidMod0001', 'staff_report_resolve', { kind: 'autre', id: 'srp0000001', status: 'done' })).status, 400);
  assert.ok([...cols.staff_audit.values()].some((a) => a.action === 'report_resolved' && a.by === 'uidMod0001'));
});

test('modération : un site mis hors ligne disparaît vraiment (page, plan du site, messages) et revient une fois remis en ligne', async () => {
  const { h, cols, pushes } = loadServer(seed(), { users: USERS });
  const page = () => call(h, { query: { slug: 'chez-paul' } });
  const sm = () => call(h, { query: { sitemap: 'pages' } });
  const msg = () => call(h, { method: 'POST', ip: '6.6.6.' + Math.floor(Math.random() * 200), body: { action: 'lead', kind: 'site', id: 'uidSiteA0001', type: 'message', name: 'Jean Mbala', contact: 'jean@gmail.com', message: 'Bonjour, avez-vous une table pour samedi soir ?', t: 9000 } });
  assert.strictEqual((await page()).status, 200); assert.ok(String((await sm()).body).includes('/s/chez-paul'));
  const hid = await act(h, 'uidMod0001', 'staff_site_hide', { siteId: 'uidSiteA0001', hidden: true, reason: 'Arnaque signalée' });
  assert.strictEqual(hid.status, 200); assert.strictEqual(hid.json.hidden, true);
  assert.strictEqual(cols.site_moderation.get('uidSiteA0001').hidden, true); assert.strictEqual(cols.site_moderation.get('uidSiteA0001').reason, 'Arnaque signalée');
  assert.strictEqual(cols.mini_sites.get('uidSiteA0001').status, 'published', 'la fiche du site n’est pas touchée : le propriétaire ne peut pas défaire la mesure');
  assert.strictEqual((await page()).status, 404, 'page introuvable');
  assert.ok(!String((await sm()).body).includes('/s/chez-paul'), 'retiré du plan du site');
  assert.strictEqual((await msg()).status, 404, 'plus de messages pour ce site');
  assert.ok(pushes.some((p) => p[0] === 'uidSiteA0001'), 'le propriétaire du site est prévenu');
  const rep = await act(h, 'uidMod0001', 'staff_reports'); assert.strictEqual(rep.json.sites[0].hidden, true);
  const back = await act(h, 'uidMod0001', 'staff_site_hide', { siteId: 'uidSiteA0001', hidden: false }); assert.strictEqual(back.status, 200);
  assert.strictEqual((await page()).status, 200, 'remis en ligne');
  assert.ok(String((await sm()).body).includes('/s/chez-paul'));
  const log = [...cols.staff_audit.values()].map((a) => a.action);
  assert.ok(log.includes('site_hide') && log.includes('site_show'));
  // le site du propriétaire est intouchable ; un identifiant inconnu ou invalide aussi
  assert.strictEqual((await act(h, 'uidMod0001', 'staff_site_hide', { siteId: ADMIN, hidden: true })).status, 403);
  assert.strictEqual((await act(h, 'uidMod0001', 'staff_site_hide', { siteId: 'uidInconnu1', hidden: true })).status, 404);
  assert.strictEqual((await act(h, 'uidMod0001', 'staff_site_hide', { siteId: 'a/b', hidden: true })).status, 400);
  // un support ou un comptable ne peut pas mettre un site hors ligne
  assert.strictEqual((await act(h, 'uidSup0001', 'staff_site_hide', { siteId: 'uidSiteA0001', hidden: true })).status, 403);
  assert.strictEqual((await page()).status, 200);
});

test('support : messages des sites, recherche de compte limitée (jamais d’argent)', async () => {
  const { h, cols } = loadServer(seed(), { users: USERS });
  const l = await act(h, 'uidSup0001', 'site_help_admin_list'); assert.strictEqual(l.status, 200); assert.strictEqual(l.json.items.length, 1);
  const g = await act(h, 'uidSup0001', 'site_help_admin_get', { id: 'uidSiteA0001' }); assert.strictEqual(g.status, 200);
  const rp = await act(h, 'uidSup0001', 'site_help_admin_reply', { id: 'uidSiteA0001', message: 'Bonjour, ouvrez Créer ton site puis Apparence.' }); assert.strictEqual(rp.status, 200);
  assert.ok([...cols.staff_audit.values()].some((a) => a.action === 'help_reply' && a.by === 'uidSup0001' && a.role === 'support'), 'la réponse est écrite dans le journal');
  const u = await act(h, 'uidSup0001', 'staff_user_find', { email: 'paul@exemple.com' });
  assert.strictEqual(u.status, 200); assert.strictEqual(u.json.uid, 'uidPaul0001'); assert.strictEqual(u.json.name, 'Paul Mbala');
  assert.ok(!N(u).includes('123.45') && !/balance/i.test(N(u)), 'aucun solde');
  assert.strictEqual((await act(h, 'uidAcc0001', 'site_help_admin_reply', { id: 'uidSiteA0001', message: 'test' })).status, 403);
  assert.strictEqual((await act(h, 'uidMod0001', 'site_help_admin_get', { id: 'uidSiteA0001' })).status, 403);
});

test('comptable : chiffres en lecture seule, sans téléphone, compte de paiement ni identifiant', async () => {
  const { h, cols } = loadServer(seed(), { users: USERS });
  const r = await act(h, 'uidAcc0001', 'staff_finance', { days: 30 });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.days, 30);
  assert.strictEqual(r.json.deposits.count, 3, 'la recharge vieille de 200 jours est exclue');
  assert.deepStrictEqual(r.json.deposits.byStatus.completed, { count: 2, usd: 30 });
  assert.deepStrictEqual(r.json.deposits.byStatus.pending_payment, { count: 1, usd: 5 });
  assert.deepStrictEqual(r.json.withdrawals.byStatus.paid, { count: 1, usd: 30 });
  assert.deepStrictEqual(r.json.orders.byStatus.pending, { count: 1, usd: 4.5 });
  assert.strictEqual(r.json.recentWithdrawals[0].netUSD === 28.5 || r.json.recentWithdrawals[1].netUSD === 28.5, true);
  const txt = N(r);
  ['uidSecret', '+243990', 'COMPTE-SECRET', 'secret-client', 'accountDetails', 'phone', 'email'].forEach((w) => assert.ok(!txt.includes(w), 'ne doit pas contenir : ' + w));
  assert.strictEqual((await act(h, 'uidAcc0001', 'staff_finance', { days: 3 })).json.deposits.count, 2);
  assert.strictEqual((await act(h, 'uidAcc0001', 'staff_finance', { days: 99999 })).json.days, 90, 'période plafonnée à 90 jours');
  // lecture seule : aucune donnée financière n'a changé
  assert.strictEqual(cols.topup_requests.size, 4); assert.strictEqual(cols.withdrawal_requests.get('w2').status, 'pending');
});

test('équipe : sans le module staff-roles, tout le reste du site continue de fonctionner', async () => {
  const { h } = loadServer(seed(), { users: USERS, without: 'staff-roles' });
  assert.strictEqual((await call(h, { query: { slug: 'chez-paul' } })).status, 200);
  assert.strictEqual((await act(h, ADMIN, 'staff_me')).status, 503);
  assert.strictEqual((await act(h, ADMIN, 'site_help_admin_list')).status, 200, 'le propriétaire garde l’accès aux messages');
  assert.strictEqual((await act(h, 'uidSup0001', 'site_help_admin_list')).status, 403);
  const s = await call(h, { query: { health: '1' } });
  assert.ok(String(s.body).includes('staff-roles'));
});

test('équipe : pas de lecture directe de la base par la page, aucun secret ni écriture côté navigateur', () => {
  const panel = fs.readFileSync(path.join(root, 'staff-panel.js'), 'utf8');
  const team = fs.readFileSync(path.join(root, 'admin-team.js'), 'utf8');
  [panel, team].forEach((src) => {
    assert.ok(!/db\.collection|firestore\(\)/.test(src), 'toutes les données passent par le serveur');
    assert.ok(/\/api\/render-site/.test(src) && /Bearer/.test(src));
  });
  const lib = fs.readFileSync(path.join(root, 'api/_lib/staff-roles.js'), 'utf8');
  assert.ok(!/require\(['"]firebase-admin['"]\)/.test(lib) && !/console\./.test(lib));
  const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(idx.includes('id="staff-shortcut-btn"') && /'staff-panel','push-center'\]/.test(idx));
  assert.match(fs.readFileSync(path.join(root, 'tools/build.js'), 'utf8'), /'staff-panel\.js', 'push-center\.js'/);
  const adm = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
  assert.ok(adm.includes('id="admin-tab-team"') && adm.includes('admin-team.js'));
});
