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

// Droits attendus pour chacun des 12 rôles (triés) : toute dérive accidentelle fait échouer ce test.
const EXPECTED = {
  deputy: ['audit', 'books_seo', 'books_view', 'help', 'help_read', 'reports', 'reports_flag', 'reports_resolve', 'sites_hide', 'sites_view', 'stats', 'user_find'],
  moderator: ['reports', 'reports_flag', 'reports_resolve', 'sites_hide', 'sites_view'],
  moderator_jr: ['reports', 'reports_flag', 'sites_view'],
  site_manager: ['help_read', 'reports', 'reports_flag', 'sites_hide', 'sites_view'],
  support: ['help', 'help_read', 'user_find'],
  support_lead: ['help', 'help_read', 'reports', 'sites_view', 'stats', 'user_find'],
  community: ['help', 'help_read', 'reports', 'reports_flag', 'sites_view'],
  accountant: ['finance'],
  analyst: ['books_view', 'sites_view', 'stats'],
  auditor: ['audit', 'help_read', 'reports', 'sites_view', 'stats'],
  content_manager: ['books_seo', 'books_view', 'reports', 'reports_flag', 'sites_view'],
  observer: ['books_view', 'help_read', 'reports', 'sites_view', 'stats']
};
const ALL_ROLES = Object.keys(EXPECTED);
const uidOf = (r) => 'uid_' + r;

test('rôles : 12 rôles d’équipe, chacun avec ses droits précis', () => {
  const { can, ROLES, STAFF_ROLES, PERMS } = staffLib;
  assert.strictEqual(STAFF_ROLES.length, 12, 'douze rôles attribuables');
  assert.deepStrictEqual(STAFF_ROLES.slice().sort(), ALL_ROLES.slice().sort());
  const ids = PERMS.map((p) => p.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'droits uniques');
  PERMS.forEach((p) => assert.ok(p.label && p.group, 'chaque droit a un nom et un groupe : ' + p.id));
  const labels = STAFF_ROLES.map((r) => ROLES[r].label);
  assert.strictEqual(new Set(labels).size, 12, 'noms de rôles tous différents');
  STAFF_ROLES.forEach((r) => {
    assert.ok(ROLES[r].desc && ROLES[r].desc.length > 20, 'description de ' + r);
    assert.deepStrictEqual(ROLES[r].perms.slice().sort(), EXPECTED[r], 'droits de ' + r);
    ROLES[r].perms.forEach((p) => assert.ok(ids.includes(p), r + ' : droit inconnu ' + p));
    assert.ok(!can(r, '*') && !can(r, 'staff_manage') && !can(r, 'n-importe-quoi'), r + ' ne gère jamais l’équipe');
  });
  // « répondre » suppose « lire », « traiter » suppose « voir »
  STAFF_ROLES.forEach((r) => {
    if (can(r, 'help')) assert.ok(can(r, 'help_read'));
    if (can(r, 'reports_resolve') || can(r, 'reports_flag')) assert.ok(can(r, 'reports'));
    if (can(r, 'sites_hide')) assert.ok(can(r, 'sites_view'));
    if (can(r, 'books_seo')) assert.ok(can(r, 'books_view'));
  });
  assert.ok(can('owner', 'finance') && can('owner', 'n-importe-quoi'));
  assert.ok(!can('', 'reports') && !can(undefined, 'reports') && !can('pirate', 'reports'));
  assert.ok(ROLES.owner.label);
  // l’argent n’est donné qu’au comptable ; les comptes seulement au support, à son responsable et à l’adjoint
  assert.deepStrictEqual(STAFF_ROLES.filter((r) => can(r, 'finance')), ['accountant']);
  assert.deepStrictEqual(STAFF_ROLES.filter((r) => can(r, 'user_find')).sort(), ['deputy', 'support', 'support_lead']);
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

// =====================================================================================================
// Rôles v2 : 12 rôles, droits précis, droits en plus, durée, suspension, « à vérifier », sites, livres, chiffres, journal
// =====================================================================================================
const BOOK = (o) => Object.assign({ title: 'Réussir son business en RDC', author: 'Paul Kasongo', ownerName: 'Paul Kasongo', category: 'Business', description: 'Un guide complet pour lancer et développer son activité en République démocratique du Congo.', fileUrl: 'https://exemple.com/SECRET-LIVRE.pdf', price: 12.5, status: 'active', createdAt: '2026-11-20T10:00:00.000Z' }, o || {});
const seed2 = () => {
  const s = seed();
  ALL_ROLES.forEach((r) => { s.staff[uidOf(r)] = { role: r, active: true, name: 'Nom ' + r }; });
  s.mini_sites.uidSiteB0001 = SITE({ slug: 'atelier-lea', businessName: 'Atelier Léa', siteType: 'atelier', contactPhone: '+243990000009', contactEmail: 'prive@exemple.com' });
  s.academy_books = { bkAAAAAAAAAAAAAAAAA1: BOOK(), bkBBBBBBBBBBBBBBBBB2: BOOK({ title: 'Brouillon', status: 'draft', createdAt: '2026-11-21T10:00:00.000Z' }) };
  s.users.uid_moderator = { staffRole: 'moderator' };
  return s;
};
const seedFrom = (cols) => Object.fromEntries(Object.entries(cols).map(([n, m]) => [n, Object.fromEntries(m)]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NEED = {
  staff_reports: 'reports', staff_report_resolve: 'reports_resolve', staff_report_flag: 'reports_flag', staff_site_hide: 'sites_hide', staff_sites: 'sites_view',
  staff_books: 'books_view', staff_book_seo: 'books_seo', staff_stats: 'stats', staff_audit: 'audit', staff_user_find: 'user_find', staff_finance: 'finance',
  site_help_admin_list: 'help_read', site_help_admin_get: 'help_read', site_help_admin_reply: 'help', site_help_admin_close: 'help'
};
const NEED_BODY = {
  staff_report_resolve: { kind: 'site', id: 'srpInconnu1', status: 'done' }, staff_report_flag: { kind: 'site', id: 'srpInconnu1', flag: true, note: 'x' },
  staff_site_hide: { siteId: 'uidInconnu1', hidden: true }, staff_book_seo: { id: 'livreInconnu1', hidden: true }, staff_user_find: { email: 'inconnu@exemple.com' },
  staff_finance: { days: 7 }, site_help_admin_get: { id: 'uidSiteA0001' }, site_help_admin_reply: { id: 'uidSiteA0001', message: 'Bonjour' }, site_help_admin_close: { id: 'uidSiteA0001' }
};
const OWNER_ONLY = {
  staff_list: {}, staff_invite: { email: 'paul@exemple.com', role: 'support' }, staff_set_role: { uid: 'uid_observer', role: 'support' },
  staff_update: { uid: 'uid_observer', note: 'x' }, staff_set_active: { uid: 'uid_observer', active: true }, staff_remove: { uid: 'uidZzzzzzzz' }
};

test('rôles v2 : chacun des 12 rôles ne peut faire QUE ce que ses droits permettent (toutes les actions, côté serveur)', async () => {
  const { h } = loadServer(seed2(), { users: USERS });
  const { ROLES } = staffLib;
  for (const role of ALL_ROLES) {
    for (const a of Object.keys(NEED)) {
      const x = await act(h, uidOf(role), a, NEED_BODY[a]);
      const allowed = ROLES[role].perms.indexOf(NEED[a]) >= 0;
      if (allowed) assert.ok(x.status !== 403 && x.status < 500, role + ' doit pouvoir ' + a + ' : ' + x.status + ' ' + N(x));
      else assert.strictEqual(x.status, 403, role + ' ne doit PAS pouvoir ' + a + ' : ' + x.status);
    }
    for (const a of Object.keys(OWNER_ONLY)) assert.strictEqual((await act(h, uidOf(role), a, OWNER_ONLY[a])).status, 403, role + ' ne gère pas l’équipe (' + a + ')');
  }
  // une personne hors équipe n'a rien ; le propriétaire a tout
  for (const a of Object.keys(NEED)) assert.strictEqual((await act(h, 'uidNobody01', a, NEED_BODY[a])).status, 403, 'hors équipe : ' + a);
  for (const a of Object.keys(NEED)) { const x = await act(h, ADMIN, a, NEED_BODY[a]); assert.ok(x.status !== 403 && x.status < 500, 'propriétaire : ' + a + ' ' + x.status); }
  const me = await act(h, uidOf('support_lead'), 'staff_me');
  assert.strictEqual(me.json.role, 'support_lead'); assert.strictEqual(me.json.label, 'Responsable support'); assert.ok(me.json.desc.length > 20);
  assert.deepStrictEqual(me.json.perms.slice().sort(), EXPECTED.support_lead);
});

test('rôles v2 : la liste de l’équipe donne les 12 rôles, les droits, les durées possibles (propriétaire seulement)', async () => {
  const { h } = loadServer(seed2(), { users: USERS });
  const l = await act(h, ADMIN, 'staff_list'); assert.strictEqual(l.status, 200);
  assert.strictEqual(l.json.roles.length, 12);
  l.json.roles.forEach((r) => { assert.ok(r.label && r.desc && Array.isArray(r.perms) && r.perms.length); assert.deepStrictEqual(r.perms.slice().sort(), EXPECTED[r.id]); });
  assert.ok(l.json.perms.length >= 12 && l.json.perms.every((p) => p.id && p.label && p.group));
  assert.deepStrictEqual(l.json.days, [0, 7, 30, 90, 365]);
  const m = l.json.team.find((x) => x.uid === 'uid_moderator');
  assert.strictEqual(m.role, 'moderator'); assert.deepStrictEqual(m.perms.slice().sort(), EXPECTED.moderator); assert.strictEqual(m.active, true); assert.strictEqual(m.expired, false);
  assert.strictEqual(l.json.team.find((x) => x.uid === 'uidOff0001').perms.length, 0, 'suspendu : aucun droit');
});

test('rôles v2 : droits en plus, durée et note pour une personne précise ; rien ne permet de gérer l’équipe', async () => {
  const { h, cols } = loadServer(seed2(), { users: USERS });
  let r = await act(h, ADMIN, 'staff_invite', { email: 'paul@exemple.com', role: 'moderator_jr', extra: ['finance', 'help', 'reports'], days: 30, note: ' Stagiaire\u0000 Gombe ' + 'x'.repeat(300) });
  assert.strictEqual(r.status, 200, N(r));
  const doc = cols.staff.get('uidPaul0001');
  assert.deepStrictEqual(doc.extra, ['finance', 'help'], '« reports » est déjà donné par le rôle : pas gardé deux fois');
  assert.ok(doc.note.length <= 140 && !doc.note.includes('\u0000') && doc.note.startsWith('Stagiaire'), 'note nettoyée et limitée');
  const days = (Date.parse(doc.expiresAt) - Date.now()) / 86400000; assert.ok(days > 29.9 && days <= 30, 'expire dans 30 jours');
  const me = await act(h, 'uidPaul0001', 'staff_me');
  assert.deepStrictEqual(me.json.perms.slice().sort(), ['finance', 'help', 'help_read', 'reports', 'reports_flag', 'sites_view']);
  assert.ok(me.json.expiresAt && !('note' in me.json), 'la note du propriétaire reste privée');
  assert.strictEqual((await act(h, 'uidPaul0001', 'staff_finance', { days: 7 })).status, 200, 'droit en plus : argent');
  assert.strictEqual((await act(h, 'uidPaul0001', 'site_help_admin_list')).status, 200, 'droit en plus : messages');
  assert.strictEqual((await act(h, 'uidPaul0001', 'staff_site_hide', { siteId: 'uidSiteA0001', hidden: true })).status, 403, 'le reste du rôle ne change pas');
  for (const a of Object.keys(OWNER_ONLY)) assert.strictEqual((await act(h, 'uidPaul0001', a, OWNER_ONLY[a])).status, 403, 'même avec des droits en plus : ' + a);
  // modifier les droits en plus, la durée, la note (sans changer le rôle)
  r = await act(h, ADMIN, 'staff_update', { uid: 'uidPaul0001', extra: ['stats', 'reports'], days: 0, note: 'Remplaçant' });
  assert.strictEqual(r.status, 200, N(r)); assert.deepStrictEqual(cols.staff.get('uidPaul0001').extra, ['stats']); assert.strictEqual(cols.staff.get('uidPaul0001').expiresAt, '', 'sans fin');
  assert.strictEqual(cols.staff.get('uidPaul0001').role, 'moderator_jr'); assert.strictEqual(cols.staff.get('uidPaul0001').note, 'Remplaçant');
  assert.strictEqual((await act(h, 'uidPaul0001', 'staff_finance', { days: 7 })).status, 403, 'droit retiré : fermé tout de suite');
  assert.strictEqual((await act(h, 'uidPaul0001', 'staff_stats')).status, 200);
  // changer le rôle avec de nouveaux droits ; la personne est prévenue
  const before = (await loadServer.pushes) || null;
  r = await act(h, ADMIN, 'staff_set_role', { uid: 'uidPaul0001', role: 'analyst', extra: [], days: 7 });
  assert.strictEqual(r.status, 200); assert.strictEqual(cols.staff.get('uidPaul0001').role, 'analyst'); assert.ok(Date.parse(cols.staff.get('uidPaul0001').expiresAt) - Date.now() < 7.01 * 86400000);
  assert.strictEqual(cols.users.get('uidPaul0001').staffRole, 'analyst');
  assert.strictEqual((await act(h, 'uidPaul0001', 'staff_books')).status, 200); assert.strictEqual((await act(h, 'uidPaul0001', 'staff_reports')).status, 403);
  // refus : droits inconnus, mal formés, durée inconnue, rien à modifier, hors équipe
  const bad = async (a, b, code) => assert.strictEqual((await act(h, ADMIN, a, b)).status, code, a + ' ' + JSON.stringify(b));
  await bad('staff_update', { uid: 'uidPaul0001', extra: ['dieu'] }, 400);
  await bad('staff_update', { uid: 'uidPaul0001', extra: 'finance' }, 400);
  await bad('staff_update', { uid: 'uidPaul0001', extra: ['*'] }, 400);
  await bad('staff_update', { uid: 'uidPaul0001', days: 3 }, 400);
  await bad('staff_update', { uid: 'uidPaul0001', days: 'bientôt' }, 400);
  await bad('staff_update', { uid: 'uidPaul0001' }, 400);
  await bad('staff_update', { uid: 'uidInconnu99', note: 'x' }, 404);
  await bad('staff_update', { uid: '../x', note: 'x' }, 400);
  await bad('staff_invite', { email: 'paul@exemple.com', role: 'support', extra: ['dieu'] }, 400);
  await bad('staff_invite', { email: 'paul@exemple.com', role: 'support', days: 5 }, 400);
  const log = [...cols.staff_audit.values()].map((a) => a.action);
  assert.ok(log.includes('staff_invite') && log.includes('staff_update') && log.includes('staff_role_change'));
});

test('rôles v2 : un accès qui expire se ferme tout seul (même pendant que le serveur garde l’ancien rôle en mémoire)', async () => {
  const { h, cols } = loadServer(seed2(), { users: USERS });
  cols.staff.set('uid_ancien', { role: 'moderator', active: true, expiresAt: new Date(Date.now() - 86400000).toISOString() });
  cols.users.set('uid_ancien', { staffRole: 'moderator' });
  let r = await act(h, 'uid_ancien', 'staff_me'); assert.strictEqual(r.json.role, ''); assert.strictEqual(r.json.expired, true); assert.deepStrictEqual(r.json.perms, []);
  assert.strictEqual((await act(h, 'uid_ancien', 'staff_reports')).status, 403);
  await sleep(30); assert.ok(cols.users.get('uid_ancien').staffRole.__del, 'le bouton « Équipe » est retiré');
  cols.staff.set('uid_date_cassee', { role: 'moderator', active: true, expiresAt: 'bientôt' });
  assert.strictEqual((await act(h, 'uid_date_cassee', 'staff_reports')).status, 403, 'date illisible : on ferme, jamais d’accès par erreur');
  // expiration pendant la mise en mémoire de 60 secondes
  cols.staff.set('uid_court', { role: 'moderator', active: true, expiresAt: new Date(Date.now() + 500).toISOString() });
  assert.strictEqual((await act(h, 'uid_court', 'staff_reports')).status, 200);
  await sleep(600);
  assert.strictEqual((await act(h, 'uid_court', 'staff_reports')).status, 403, 'expiré');
  // le propriétaire voit « expiré » dans la liste ; rallonger la durée rend l'accès
  const l = await act(h, ADMIN, 'staff_list'); assert.strictEqual(l.json.team.find((m) => m.uid === 'uid_ancien').expired, true);
  assert.strictEqual((await act(h, ADMIN, 'staff_update', { uid: 'uid_ancien', days: 30 })).status, 200);
  assert.strictEqual((await act(h, 'uid_ancien', 'staff_reports')).status, 200);
});

test('rôles v2 : suspendre et réactiver (accès coupé tout de suite, rôle conservé, journal)', async () => {
  const { h, cols, pushes } = loadServer(seed2(), { users: USERS });
  assert.strictEqual((await act(h, 'uid_moderator', 'staff_reports')).status, 200);
  let r = await act(h, ADMIN, 'staff_set_active', { uid: 'uid_moderator', active: false }); assert.strictEqual(r.status, 200); assert.strictEqual(r.json.active, false);
  assert.strictEqual((await act(h, 'uid_moderator', 'staff_reports')).status, 403, 'coupé tout de suite');
  assert.strictEqual((await act(h, 'uid_moderator', 'staff_me')).json.role, '');
  assert.strictEqual(cols.staff.get('uid_moderator').role, 'moderator', 'le rôle est gardé');
  assert.ok(cols.users.get('uid_moderator').staffRole.__del, 'bouton « Équipe » retiré');
  assert.ok(pushes.some((p) => p[0] === 'uid_moderator'), 'la personne est prévenue');
  // changer le rôle d'une personne suspendue ne la réactive pas
  assert.strictEqual((await act(h, ADMIN, 'staff_set_role', { uid: 'uid_moderator', role: 'support' })).status, 200);
  assert.strictEqual(cols.staff.get('uid_moderator').active, false);
  assert.strictEqual((await act(h, 'uid_moderator', 'site_help_admin_list')).status, 403);
  r = await act(h, ADMIN, 'staff_set_active', { uid: 'uid_moderator', active: true }); assert.strictEqual(r.status, 200);
  assert.strictEqual((await act(h, 'uid_moderator', 'site_help_admin_list')).status, 200, 'réactivé avec le nouveau rôle');
  assert.strictEqual(cols.users.get('uid_moderator').staffRole, 'support');
  assert.strictEqual((await act(h, ADMIN, 'staff_set_active', { uid: 'uidInconnu99', active: false })).status, 404);
  assert.strictEqual((await act(h, ADMIN, 'staff_set_active', { uid: 'a b', active: false })).status, 400);
  const log = [...cols.staff_audit.values()].map((a) => a.action);
  assert.ok(log.includes('staff_suspend') && log.includes('staff_reactivate'));
});

test('rôles v2 : « à vérifier » — le modérateur junior signale, seul un modérateur conclut', async () => {
  const { h, cols } = loadServer(seed2(), { users: USERS });
  let r = await act(h, uidOf('moderator_jr'), 'staff_report_flag', { kind: 'site', id: 'srp0000001', flag: true, note: 'Semble une arnaque, à confirmer' });
  assert.strictEqual(r.status, 200); assert.strictEqual(cols.site_reports.get('srp0000001').flagged, true); assert.strictEqual(cols.site_reports.get('srp0000001').flagNote, 'Semble une arnaque, à confirmer');
  assert.strictEqual(cols.site_reports.get('srp0000001').status, 'new', 'le signalement reste à traiter');
  const l = await act(h, uidOf('observer'), 'staff_reports'); assert.strictEqual(l.json.sites[0].flagged, true); assert.strictEqual(l.json.sites[0].flagNote, 'Semble une arnaque, à confirmer');
  assert.strictEqual((await act(h, uidOf('moderator_jr'), 'staff_report_resolve', { kind: 'site', id: 'srp0000001', status: 'done' })).status, 403);
  assert.strictEqual((await act(h, uidOf('moderator_jr'), 'staff_site_hide', { siteId: 'uidSiteA0001', hidden: true })).status, 403);
  assert.strictEqual((await act(h, uidOf('observer'), 'staff_report_flag', { kind: 'site', id: 'srp0000001', flag: false })).status, 403, 'lecture seule');
  assert.strictEqual((await act(h, uidOf('moderator'), 'staff_report_resolve', { kind: 'site', id: 'srp0000001', status: 'done' })).status, 200);
  assert.strictEqual(cols.site_reports.get('srp0000001').flagged, false, 'conclu : plus « à vérifier »');
  r = await act(h, uidOf('community'), 'staff_report_flag', { kind: 'app', id: 'rpt0000001', flag: true, note: 'Publicité répétée' }); assert.strictEqual(r.status, 200);
  r = await act(h, uidOf('community'), 'staff_report_flag', { kind: 'app', id: 'rpt0000001', flag: false }); assert.strictEqual(r.status, 200); assert.strictEqual(cols.reports.get('rpt0000001').flagged, false);
  assert.strictEqual((await act(h, uidOf('community'), 'staff_report_flag', { kind: 'autre', id: 'rpt0000001', flag: true })).status, 400);
  assert.strictEqual((await act(h, uidOf('community'), 'staff_report_flag', { kind: 'app', id: 'rptInconnu1', flag: true })).status, 404);
  const log = [...cols.staff_audit.values()].map((a) => a.action + ':' + a.role);
  assert.ok(log.includes('report_flag:moderator_jr') && log.includes('report_unflag:community'));
});

test('rôles v2 : liste des sites (sans coordonnées), recherche, sites hors ligne', async () => {
  const { h } = loadServer(seed2(), { users: USERS });
  const l = await act(h, uidOf('analyst'), 'staff_sites'); assert.strictEqual(l.status, 200);
  assert.strictEqual(l.json.total, 3); assert.strictEqual(l.json.items.length, 3);
  const t = N(l);
  ['+243990000009', 'prive@exemple.com', 'contactPhone', 'contactEmail', 'premium'].forEach((w) => assert.ok(!t.includes(w), 'ne doit pas contenir : ' + w));
  assert.ok(l.json.items.find((x) => x.id === ADMIN).owner === true && l.json.items.find((x) => x.slug === 'atelier-lea').type === 'atelier');
  assert.strictEqual((await act(h, uidOf('analyst'), 'staff_sites', { q: 'léa' })).json.items.length, 1);
  assert.strictEqual((await act(h, uidOf('analyst'), 'staff_sites', { q: 'zzzz' })).json.items.length, 0);
  assert.strictEqual((await act(h, uidOf('analyst'), 'staff_sites', { only: 'hidden' })).json.items.length, 0);
  assert.strictEqual((await act(h, uidOf('site_manager'), 'staff_site_hide', { siteId: 'uidSiteB0001', hidden: true })).status, 200);
  const hid = await act(h, uidOf('analyst'), 'staff_sites', { only: 'hidden' });
  assert.strictEqual(hid.json.items.length, 1); assert.strictEqual(hid.json.items[0].slug, 'atelier-lea'); assert.strictEqual(hid.json.items[0].hidden, true);
  assert.strictEqual((await act(h, uidOf('accountant'), 'staff_sites')).status, 403);
});

test('rôles v2 : livres — liste sans fichier à vendre, cacher un livre des moteurs de recherche pour de bon', async () => {
  const s1 = loadServer(seed2(), { users: USERS });
  const l = await act(s1.h, uidOf('observer'), 'staff_books'); assert.strictEqual(l.status, 200);
  assert.strictEqual(l.json.total, 2); assert.strictEqual(l.json.items[0].id, 'bkBBBBBBBBBBBBBBBBB2', 'les plus récents d’abord');
  assert.ok(!N(l).includes('SECRET-LIVRE') && !N(l).includes('fileUrl'), 'le fichier à vendre n’est jamais montré');
  assert.strictEqual((await act(s1.h, uidOf('observer'), 'staff_books', { q: 'brouillon' })).json.items.length, 1);
  assert.strictEqual((await act(s1.h, uidOf('observer'), 'staff_book_seo', { id: 'bkAAAAAAAAAAAAAAAAA1', hidden: true })).status, 403, 'l’observateur ne modifie rien');
  const r = await act(s1.h, uidOf('content_manager'), 'staff_book_seo', { id: 'bkAAAAAAAAAAAAAAAAA1', hidden: true });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.seoHidden, true); assert.strictEqual(s1.cols.academy_books.get('bkAAAAAAAAAAAAAAAAA1').seoHidden, true);
  assert.strictEqual(s1.cols.academy_books.get('bkAAAAAAAAAAAAAAAAA1').status, 'active', 'le livre reste en vente : seule la recherche change');
  assert.strictEqual((await act(s1.h, uidOf('content_manager'), 'staff_book_seo', { id: 'inconnu12345', hidden: true })).status, 404);
  assert.strictEqual((await act(s1.h, uidOf('content_manager'), 'staff_book_seo', { id: 'a/b', hidden: true })).status, 400);
  assert.ok([...s1.cols.staff_audit.values()].some((a) => a.action === 'book_seo_hide' && a.target === 'bkAAAAAAAAAAAAAAAAA1' && a.role === 'content_manager'));
  // un serveur « neuf » ne montre plus ce livre dans la librairie ni dans le plan du site ; le remettre le montre de nouveau
  const s2 = loadServer(seedFrom(s1.cols), { users: USERS });
  assert.ok(!(await call(s2.h, { query: { books: 'list' } })).body.includes('Réussir son business'), 'absent de la librairie');
  assert.ok(!(await call(s2.h, { query: { books: 'sitemap' } })).body.includes('bkAAAAAAAAAAAAAAAAA1'), 'absent du plan du site');
  assert.strictEqual((await act(s2.h, uidOf('deputy'), 'staff_book_seo', { id: 'bkAAAAAAAAAAAAAAAAA1', hidden: false })).status, 200);
  const s3 = loadServer(seedFrom(s2.cols), { users: USERS });
  assert.ok((await call(s3.h, { query: { books: 'list' } })).body.includes('Réussir son business'), 'de retour');
});

test('rôles v2 : chiffres généraux — des nombres, jamais d’argent ni de personne ; l’argent seulement avec le droit « finance »', async () => {
  const { h, cols } = loadServer(seed2(), { users: USERS });
  const a = await act(h, uidOf('analyst'), 'staff_stats'); assert.strictEqual(a.status, 200);
  const c = a.json.counts;
  assert.strictEqual(c.users.n, 2); assert.strictEqual(c.sites.n, 3); assert.strictEqual(c.sitesLive.n, 3); assert.strictEqual(c.books.n, 1);
  assert.strictEqual(c.reportsOpen.n, 1); assert.strictEqual(c.siteReportsOpen.n, 1); assert.strictEqual(c.helpOpen.n, 1); assert.strictEqual(c.sitesHidden.n, 0);
  assert.ok(c.team.n >= 12);
  assert.ok(!('ordersPending' in c) && !('depositsPending' in c), 'pas de chiffres d’argent pour un analyste');
  const t = N(a); ['123.45', 'balance', 'usd', 'amountUSD', 'email', 'uidPaul'].forEach((w) => assert.ok(!t.includes(w), 'ne doit pas contenir : ' + w));
  assert.strictEqual((await act(h, uidOf('accountant'), 'staff_stats')).status, 403, 'le comptable n’a que « finance » : pas les chiffres généraux');
  cols.staff.set('uid_analyste_argent', { role: 'analyst', active: true, extra: ['finance'] });   // analyste + droit en plus « finance »
  const f = await act(h, 'uid_analyste_argent', 'staff_stats'); assert.strictEqual(f.status, 200);
  assert.strictEqual(f.json.counts.ordersPending.n, 1); assert.strictEqual(f.json.counts.depositsPending.n, 0);
  assert.strictEqual((await act(h, uidOf('moderator'), 'staff_stats')).status, 403);
});

test('rôles v2 : chiffres généraux — comptage direct de Firestore si disponible, sinon lecture plafonnée', async () => {
  const mk = (sizes, mode) => ({
    collection: (n) => {
      const q = () => {
        const o = {
          where: () => q(),
          limit: (k) => ({ get: async () => ({ size: Math.min(k, sizes[n] || 0), docs: [] }) })
        };
        if (mode === 'count') o.count = () => ({ get: async () => ({ data: () => ({ count: sizes[n] || 0 }) }) });
        if (mode === 'broken') o.count = () => ({ get: async () => { throw new Error('indisponible'); } });
        return o;
      };
      return Object.assign(q(), { doc: () => ({ get: async () => ({ exists: false }), update: async () => {} }), add: async () => ({}) });
    }
  });
  for (const mode of ['count', 'broken', 'none']) {
    const st = staffLib.createStaff({ db: mk({ users: 12, mini_sites: 5000, academy_books: 3 }, mode), adminUid: ADMIN, auth: () => ({}), deleteField: null });
    const r = await st.stats(ADMIN);
    if (mode === 'count') { assert.deepStrictEqual(r.counts.users, { n: 12, approx: false }); assert.deepStrictEqual(r.counts.sites, { n: 5000, approx: false }); }
    else { assert.deepStrictEqual(r.counts.users, { n: 12, approx: false }); assert.deepStrictEqual(r.counts.sites, { n: 3000, approx: true }, 'plafonné et signalé « environ »'); }
    assert.strictEqual(r.counts.books.n, 3);
  }
});

test('rôles v2 : journal — filtres (action, personne, période, mot), noms, réservé au droit « audit »', async () => {
  const s = seed2();
  s.staff_audit = { old00000001: { at: iso(100), by: 'uid_moderator', role: 'moderator', action: 'site_hide', target: 'uidVieux0001', note: 'ancien' } };
  const { h } = loadServer(s, { users: USERS });
  await act(h, uidOf('moderator'), 'staff_site_hide', { siteId: 'uidSiteA0001', hidden: true, reason: 'Arnaque signalée' });
  await act(h, uidOf('support'), 'staff_user_find', { email: 'paul@exemple.com' });
  await act(h, uidOf('accountant'), 'staff_finance', { days: 7 });
  await act(h, uidOf('moderator_jr'), 'staff_report_flag', { kind: 'app', id: 'rpt0000001', flag: true, note: 'à voir' });
  const all = await act(h, uidOf('auditor'), 'staff_audit'); assert.strictEqual(all.status, 200);
  assert.strictEqual(all.json.found, 4, 'les 30 derniers jours : l’entrée de 100 jours est exclue');
  const hide = all.json.items.find((x) => x.action === 'site_hide');
  assert.strictEqual(hide.byName, 'Nom moderator'); assert.strictEqual(hide.role, 'moderator'); assert.match(hide.note, /Arnaque/);
  assert.deepStrictEqual(all.json.actions, ['finance_view', 'report_flag', 'site_hide', 'user_find']);
  assert.ok(all.json.people.some((p) => p.id === uidOf('support') && p.name === 'Nom support'));
  assert.strictEqual((await act(h, uidOf('auditor'), 'staff_audit', { auditAction: 'site_hide' })).json.found, 1);
  assert.strictEqual((await act(h, uidOf('auditor'), 'staff_audit', { by: uidOf('accountant') })).json.found, 1);
  assert.strictEqual((await act(h, uidOf('auditor'), 'staff_audit', { q: 'uidSiteA' })).json.found, 1);
  assert.strictEqual((await act(h, uidOf('auditor'), 'staff_audit', { days: 365 })).json.found, 5, 'période élargie : l’ancienne entrée apparaît');
  assert.strictEqual((await act(h, uidOf('auditor'), 'staff_audit', { days: 99999 })).json.days, 365, 'période plafonnée');
  assert.strictEqual((await act(h, ADMIN, 'staff_audit')).status, 200);
  assert.strictEqual((await act(h, uidOf('deputy'), 'staff_audit')).status, 200);
  for (const r of ['moderator', 'support', 'accountant', 'observer', 'analyst']) assert.strictEqual((await act(h, uidOf(r), 'staff_audit')).status, 403, r);
  const t = N(all); assert.ok(!t.includes('paul@exemple.com'), 'le journal ne contient pas d’adresse e-mail de client');
});

test('rôles v2 : lire n’est pas répondre — messages d’aide en lecture seule pour l’observateur, le responsable des sites et l’auditeur', async () => {
  const { h, cols } = loadServer(seed2(), { users: USERS });
  for (const r of ['observer', 'site_manager', 'auditor']) {
    assert.strictEqual((await act(h, uidOf(r), 'site_help_admin_list')).status, 200, r + ' lit');
    assert.strictEqual((await act(h, uidOf(r), 'site_help_admin_get', { id: 'uidSiteA0001' })).status, 200, r + ' lit une conversation');
    assert.strictEqual((await act(h, uidOf(r), 'site_help_admin_reply', { id: 'uidSiteA0001', message: 'Bonjour' })).status, 403, r + ' ne répond pas');
    assert.strictEqual((await act(h, uidOf(r), 'site_help_admin_close', { id: 'uidSiteA0001' })).status, 403, r + ' ne ferme pas');
  }
  assert.strictEqual(cols.site_help.get('uidSiteA0001').messages.length, 1, 'aucune réponse écrite');
  for (const r of ['community', 'support', 'support_lead', 'deputy']) assert.strictEqual((await act(h, uidOf(r), 'site_help_admin_reply', { id: 'uidSiteA0001', message: 'Bonjour, voici comment faire.' })).status, 200, r + ' répond');
  assert.ok([...cols.staff_audit.values()].some((a) => a.action === 'help_reply' && a.role === 'community'));
});

test('rôles v2 : sans le module, toutes les nouvelles actions répondent « indisponible » et le site continue', async () => {
  const { h } = loadServer(seed2(), { users: USERS, without: 'staff-roles' });
  for (const a of ['staff_stats', 'staff_sites', 'staff_books', 'staff_audit', 'staff_update', 'staff_set_active', 'staff_report_flag', 'staff_book_seo']) assert.strictEqual((await act(h, ADMIN, a, {})).status, 503, a);
  assert.strictEqual((await call(h, { query: { slug: 'chez-paul' } })).status, 200);
});

test('rôles v2 : jamais de coordonnées ni d’argent dans ce que voient les rôles sans droit « user_find » / « finance »', async () => {
  const { h } = loadServer(seed2(), { users: USERS });
  const forbidden = ['uidSecret', '+243990', 'COMPTE-SECRET', 'secret-client', 'accountDetails', '123.45', 'prive@exemple.com', 'SECRET-LIVRE', 'uidSecretReporter'];
  for (const role of ALL_ROLES) {
    if (role === 'accountant' || role === 'deputy') continue;
    for (const a of ['staff_reports', 'staff_sites', 'staff_books', 'staff_stats', 'site_help_admin_list']) {
      const x = await act(h, uidOf(role), a, NEED_BODY[a]);
      if (x.status !== 200) continue;
      forbidden.forEach((w) => assert.ok(!N(x).includes(w), role + ' / ' + a + ' ne doit pas contenir : ' + w));
    }
  }
});
