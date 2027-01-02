// Santé et réparation automatique des services du menu : chaque règle avec un faux Firestore, jamais d'argent touché, jamais de suppression.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createFakeFirestore } = require('./helpers/fake-firestore');
const { createServiceCare, SERVICES } = require('../api/_lib/service-care');

const ADMIN = 'ADM';
const NOW = Date.parse('2027-01-02T08:00:00.000Z');
const DAY = 86400000, HOUR = 3600000;
const iso = (ms) => new Date(ms).toISOString();
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function setup(now) {
  const db = createFakeFirestore();
  const sent = [];
  const sc = createServiceCare({ db, ADMIN_UID: ADMIN, push: async (uid, title, body, url, o) => { sent.push({ uid, title, body, url, o }); }, now: () => now || NOW });
  const notifs = (uid) => Object.values(db._store.notifications || {}).filter((n) => !uid || n.uid === uid);
  return { db, sc, sent, notifs, col: (c) => db._store[c] || (db._store[c] = {}) };
}
const svc = (r, id) => r.services.find((s) => s.id === id);

test('réglages : valeurs par défaut, bornes, enregistrement', async () => {
  const x = setup();
  assert.deepStrictEqual(await x.sc.settings(), { enabled: true, repairs: true, staleRequestDays: 60, jobDays: 90, immoDays: 120 });
  await x.db.collection('app_config').doc('service_care').set({ staleRequestDays: 5, jobDays: 9999, repairs: false });
  const s = await x.sc.settings();
  assert.strictEqual(s.staleRequestDays, 30); assert.strictEqual(s.jobDays, 365); assert.strictEqual(s.repairs, false);
  const n = await x.sc.saveSettings({ repairs: true, staleRequestDays: 45, enabled: 'oui' });
  assert.strictEqual(n.repairs, true); assert.strictEqual(n.staleRequestDays, 45); assert.strictEqual(n.enabled, true, 'une valeur non booléenne est ignorée');
});

test('la fiche des services couvre tous les services du menu et les outils, avec un mode honnête', () => {
  const ids = SERVICES.map((s) => s.id);
  ['pro', 'site', 'business', 'invoices', 'domains', 'jobs', 'academy', 'immo', 'travel', 'booking', 'nearby', 'events', 'contests', 'alerts', 'tools'].forEach((id) => assert.ok(ids.includes(id), id));
  SERVICES.forEach((s) => { assert.ok(['auto', 'semi', 'local', 'manual'].includes(s.mode), s.id); assert.ok(s.does.length > 20, s.id); });
  assert.strictEqual(SERVICES.find((s) => s.id === 'tools').mode, 'local');
});

test('Trouver un professionnel : ferme seulement les vieilles demandes ouvertes, jamais une demande mise en avant, et prévient la personne', async () => {
  const x = setup();
  const c = x.col('service_requests');
  c.old = { status: 'open', title: 'Plombier', clientUid: 'u1', createdAt: iso(NOW - 70 * DAY) };
  c.fresh = { status: 'open', title: 'Électricien', clientUid: 'u2', createdAt: iso(NOW - 10 * DAY) };
  c.featured = { status: 'open', title: 'Mise en avant', clientUid: 'u3', featured: true, createdAt: iso(NOW - 200 * DAY) };
  c.busy = { status: 'in_progress', title: 'En cours', clientUid: 'u4', createdAt: iso(NOW - 200 * DAY) };
  const r = await x.sc.run({});
  assert.strictEqual(c.old.status, 'cancelled'); assert.strictEqual(c.old.autoClosed, true); assert.ok(c.old.autoClosedAt && c.old.autoClosedReason);
  assert.strictEqual(c.fresh.status, 'open'); assert.strictEqual(c.featured.status, 'open'); assert.strictEqual(c.busy.status, 'in_progress');
  assert.strictEqual(svc(r, 'pro').fixed, 1);
  const n = x.notifs('u1'); assert.strictEqual(n.length, 1); assert.match(n[0].body, /Plombier/); assert.match(n[0].body, /republier/);
  const again = await x.sc.run({});
  assert.strictEqual(svc(again, 'pro').fixed, 0, 'rien à refaire'); assert.strictEqual(x.notifs('u1').length, 1);
});

test('mode « vérifier sans rien changer » et réparations coupées : on compte, on n’écrit rien', async () => {
  const x = setup();
  x.col('service_requests').old = { status: 'open', title: 'Plombier', clientUid: 'u1', createdAt: iso(NOW - 70 * DAY) };
  x.col('bookings').b1 = { status: 'confirmed', date: '2027-01-03', proUid: 'p1', clientUid: 'c1', proName: 'Ana', serviceName: 'Coupe', startTime: '10:00' };
  const snap = () => { const o = JSON.parse(JSON.stringify(x.db._store)); delete o.app_config; Object.keys(o).forEach((k) => { if (!Object.keys(o[k]).length) delete o[k]; }); return JSON.stringify(o); };
  const before = snap();
  const r = await x.sc.run({ dry: true, silent: true });
  assert.strictEqual(snap(), before, 'rien n’a changé hors du tableau de santé');
  assert.strictEqual(x.col('service_requests').old.status, 'open'); assert.strictEqual(x.col('bookings').b1.careReminded, undefined);
  assert.strictEqual(x.notifs().length, 0);
  assert.strictEqual(svc(r, 'pro').checks[0].found, 1, 'mais elle est bien comptée');
  await x.sc.saveSettings({ repairs: false });
  await x.sc.run({});
  assert.strictEqual(x.col('service_requests').old.status, 'open'); assert.strictEqual(x.notifs().length, 0);
});

test('Emploi et Immobilier : un seul rappel, au bon moment, seulement pour une offre encore en ligne', async () => {
  const x = setup();
  x.col('job_offers').j1 = { status: 'active', title: 'Comptable', ownerUid: 'o1', createdAt: iso(NOW - 91 * DAY) };
  x.col('job_offers').j2 = { status: 'closed', title: 'Fermée', ownerUid: 'o2', createdAt: iso(NOW - 91 * DAY) };
  x.col('job_offers').j3 = { status: 'active', title: 'Récente', ownerUid: 'o3', createdAt: iso(NOW - 50 * DAY) };
  x.col('properties').p1 = { status: 'disponible', title: 'Villa', ownerUid: 'o4', createdAt: iso(NOW - 121 * DAY) };
  x.col('properties').p2 = { status: 'vendu', title: 'Vendue', ownerUid: 'o5', createdAt: iso(NOW - 121 * DAY) };
  await x.sc.run({});
  assert.strictEqual(x.notifs('o1').length, 1); assert.match(x.notifs('o1')[0].body, /Comptable/);
  assert.strictEqual(x.notifs('o2').length, 0); assert.strictEqual(x.notifs('o3').length, 0);
  assert.strictEqual(x.notifs('o4').length, 1); assert.strictEqual(x.notifs('o5').length, 0);
  assert.ok(x.col('job_offers').j1.careRemindedAt);
  await x.sc.run({});
  assert.strictEqual(x.notifs('o1').length, 1, 'jamais deux fois'); assert.strictEqual(x.notifs('o4').length, 1);
  assert.strictEqual(x.col('job_offers').j1.status, 'active', 'l’offre reste en ligne : seule la personne décide');
});

test('Événements : la veille, un rappel par personne (plusieurs billets = un seul) ; billet annulé ignoré ; pas de doublon au 2e passage', async () => {
  const x = setup();
  x.col('events').e1 = { status: 'active', title: 'Concert', location: 'Goma', startDate: iso(NOW + 24 * HOUR), endDate: iso(NOW + 27 * HOUR) };
  x.col('events').e2 = { status: 'active', title: 'Loin', startDate: iso(NOW + 5 * DAY), endDate: iso(NOW + 5 * DAY) };
  x.col('events').e3 = { status: 'cancelled', title: 'Annulé', startDate: iso(NOW + 24 * HOUR), endDate: iso(NOW + 24 * HOUR) };
  const t = x.col('event_tickets');
  t.t1 = { eventId: 'e1', buyerUid: 'b1', status: 'confirmed' }; t.t2 = { eventId: 'e1', buyerUid: 'b1', status: 'confirmed' };
  t.t3 = { eventId: 'e1', buyerUid: 'b2', status: 'confirmed' }; t.t4 = { eventId: 'e1', buyerUid: 'b3', status: 'cancelled' };
  t.t5 = { eventId: 'e2', buyerUid: 'b4', status: 'confirmed' }; t.t6 = { eventId: 'e3', buyerUid: 'b5', status: 'confirmed' };
  const r = await x.sc.run({});
  assert.strictEqual(x.notifs('b1').length, 1); assert.strictEqual(x.notifs('b2').length, 1);
  ['b3', 'b4', 'b5'].forEach((u) => assert.strictEqual(x.notifs(u).length, 0, u));
  assert.match(x.notifs('b1')[0].body, /Concert/); assert.match(x.notifs('b1')[0].body, /Goma/);
  assert.strictEqual(t.t1.careReminded && t.t2.careReminded && t.t3.careReminded ? true : false, true);
  assert.strictEqual(svc(r, 'events').notified, 2);
  await x.sc.run({});
  assert.strictEqual(x.notifs('b1').length, 1); assert.strictEqual(x.notifs('b2').length, 1);
});

test('Événements : une date de fin absente ou avant le début est réparée, une date correcte n’est pas touchée', async () => {
  const x = setup();
  x.col('events').a = { status: 'active', title: 'A', startDate: iso(NOW + 10 * DAY), endDate: iso(NOW + 9 * DAY) };
  x.col('events').b = { status: 'active', title: 'B', startDate: iso(NOW + 10 * DAY) };
  x.col('events').c = { status: 'active', title: 'C', startDate: iso(NOW + 10 * DAY), endDate: iso(NOW + 11 * DAY) };
  const r = await x.sc.run({});
  assert.strictEqual(x.col('events').a.endDate, x.col('events').a.startDate); assert.strictEqual(x.col('events').b.endDate, x.col('events').b.startDate);
  assert.strictEqual(x.col('events').c.endDate, iso(NOW + 11 * DAY)); assert.strictEqual(x.col('events').c.careDateFixedAt, undefined);
  assert.strictEqual(svc(r, 'events').fixed, 2);
});

test('Réservation : la veille, client ET professionnel sont prévenus une fois ; rendez-vous annulé ou d’un autre jour ignoré', async () => {
  const x = setup();
  const b = x.col('bookings');
  b.r1 = { status: 'confirmed', date: '2027-01-03', startTime: '10:00', proUid: 'p1', proName: 'Ana', clientUid: 'c1', clientName: 'Paul', serviceName: 'Coupe' };
  b.r2 = { status: 'cancelled', date: '2027-01-03', startTime: '11:00', proUid: 'p1', clientUid: 'c2', serviceName: 'Coupe' };
  b.r3 = { status: 'confirmed', date: '2027-01-05', startTime: '11:00', proUid: 'p1', clientUid: 'c3', serviceName: 'Coupe' };
  await x.sc.run({});
  assert.strictEqual(x.notifs('c1').length, 1); assert.match(x.notifs('c1')[0].body, /Ana/); assert.match(x.notifs('c1')[0].body, /10:00/);
  assert.strictEqual(x.notifs('p1').length, 1); assert.match(x.notifs('p1')[0].body, /Paul/);
  assert.strictEqual(x.notifs('c2').length, 0); assert.strictEqual(x.notifs('c3').length, 0);
  assert.ok(x.sent.some((s) => s.uid === 'c1') && x.sent.some((s) => s.uid === 'p1'), 'alerte téléphone aussi');
  await x.sc.run({});
  assert.strictEqual(x.notifs('c1').length, 1); assert.strictEqual(x.notifs('p1').length, 1);
});

test('Factures : rappel le lendemain de l’échéance puis à 7 jours ; payée, annulée ou sans montant ignorées', async () => {
  const x = setup();
  const i = x.col('invoices');
  i.f1 = { ownerUid: 'o1', number: 'FA-0001', clientName: 'Mado', total: 100, payments: [{ amount: 30 }], status: 'issued', dueDate: '2027-01-01' };
  i.f2 = { ownerUid: 'o2', number: 'FA-0002', clientName: 'X', total: 100, payments: [{ amount: 100 }], status: 'issued', dueDate: '2027-01-01' };
  i.f3 = { ownerUid: 'o3', number: 'FA-0003', clientName: 'Y', total: 100, payments: [], status: 'cancelled', dueDate: '2027-01-01' };
  i.f4 = { ownerUid: 'o4', number: 'FA-0004', clientName: 'Z', total: 0, payments: [], status: 'issued', dueDate: '2027-01-01' };
  i.f5 = { ownerUid: 'o5', number: 'FA-0005', clientName: 'W', total: 50, payments: [], status: 'issued', dueDate: '2026-12-26' };
  const r = await x.sc.run({});
  assert.strictEqual(x.notifs('o1').length, 1); assert.match(x.notifs('o1')[0].body, /FA-0001/); assert.match(x.notifs('o1')[0].body, /Mado/);
  ['o2', 'o3', 'o4'].forEach((u) => assert.strictEqual(x.notifs(u).length, 0, u));
  assert.strictEqual(x.notifs('o5').length, 1); assert.match(x.notifs('o5')[0].title, /7 jours/);
  assert.strictEqual(svc(r, 'invoices').notified, 2);
  await x.sc.run({});
  assert.strictEqual(x.notifs('o1').length, 1, 'un seul rappel par étape'); assert.strictEqual(i.f1.total, 100, 'la facture n’est pas modifiée');
});

test('Domaines : demande payée en attente → résumé pour l’équipe ; fin de domaine → rappel 30 j puis 7 j, jamais deux fois par étape', async () => {
  const x = setup();
  const d = x.col('domain_purchase_requests');
  d.u1 = { uid: 'u1', status: 'pending', desiredDomain: 'a.com', createdAt: iso(NOW - 30 * HOUR) };
  d.u2 = { uid: 'u2', status: 'pending', desiredDomain: 'b.com', createdAt: iso(NOW - 80 * HOUR) };
  d.u3 = { uid: 'u3', status: 'pending', desiredDomain: 'c.com', createdAt: iso(NOW - 2 * HOUR) };
  d.u4 = { uid: 'u4', status: 'active', desiredDomain: 'd.com', expiresAt: iso(NOW + 20 * DAY) };
  d.u5 = { uid: 'u5', status: 'active', desiredDomain: 'e.com', expiresAt: iso(NOW + 200 * DAY) };
  const r = await x.sc.run({});
  const w = svc(r, 'domains');
  assert.strictEqual(w.status, 'grave', 'une demande attend depuis plus de 72 h');
  assert.strictEqual(w.checks.find((c) => c.id === 'domains_waiting').found, 2);
  assert.strictEqual(d.u1.status, 'pending', 'jamais d’achat ni de remboursement automatique');
  assert.strictEqual(x.notifs('u4').length, 1); assert.match(x.notifs('u4')[0].body, /d\.com/); assert.strictEqual(x.notifs('u5').length, 0);
  assert.strictEqual(x.notifs(ADMIN).length, 1); assert.match(x.notifs(ADMIN)[0].body, /domaine/);
  await x.sc.run({});
  assert.strictEqual(x.notifs('u4').length, 1);
  const x2 = setup(NOW + 15 * DAY);   // 5 jours avant la fin : deuxième étape
  x2.db._store.domain_purchase_requests = JSON.parse(JSON.stringify(x.db._store.domain_purchase_requests));
  await x2.sc.run({});
  assert.strictEqual(x2.notifs('u4').length, 1); assert.ok(x2.db._store.domain_purchase_requests.u4.expiryReminded7);
  await x2.sc.run({});
  assert.strictEqual(x2.notifs('u4').length, 1);
});

test('résumé pour l’administrateur : seulement ce qui attend sa décision, pas de répétition, renvoyé si la liste change ou après 72 h', async () => {
  const x = setup();
  x.col('contests').c1 = { status: 'pending_review', title: 'Miss', createdAt: iso(NOW - 60 * HOUR) };
  x.col('academy_cert_requests').p_a = { status: 'pending', requestedAt: iso(NOW - 60 * HOUR) };
  x.col('reports').r1 = { status: 'pending', createdAt: iso(NOW - 60 * HOUR) };
  x.col('support_tickets').s1 = { status: 'open', createdAt: iso(NOW - 60 * HOUR) };
  x.col('support_tickets').s2 = { status: 'open', createdAt: iso(NOW - 30 * DAY), updatedAt: iso(NOW - 2 * HOUR) };   // rouverte il y a 2 h : pas en retard
  x.col('contests').c2 = { status: 'pending_review', title: 'Récent', createdAt: iso(NOW - 2 * HOUR) };
  const r1 = await x.sc.run({});
  assert.strictEqual(r1.digest.sent, true); assert.strictEqual(x.notifs(ADMIN).length, 1); assert.match(x.notifs(ADMIN)[0].title, /4 points/);
  assert.strictEqual(svc(r1, 'contests').checks[0].found, 1, 'le concours récent n’est pas compté');
  const same = await x.sc.run({});
  assert.strictEqual(same.digest.sent, false); assert.strictEqual(x.notifs(ADMIN).length, 1);
  const later = createServiceCare({ db: x.db, ADMIN_UID: ADMIN, push: async () => {}, now: () => NOW + 4 * DAY });
  const r3 = await later.run({});
  assert.strictEqual(r3.digest.sent, true, 'après 72 h, tout est encore en attente : on le redit');
  x.col('reports').r1.status = 'done';
  const r4 = await createServiceCare({ db: x.db, ADMIN_UID: ADMIN, push: async () => {}, now: () => NOW + 4 * DAY + 21 * HOUR }).run({});
  assert.strictEqual(r4.digest.sent, true, 'la liste a changé');
  const quiet = await setup().sc.run({});
  assert.strictEqual(quiet.digest.sent, false); assert.ok(quiet.services.every((s) => s.status === 'ok'));
});

test('jamais d’argent touché, jamais de suppression : soldes, commandes, paiements et nombre de documents restent identiques', async () => {
  const x = setup();
  x.col('users').u1 = { balance: 42.5, name: 'A' }; x.col('orders').o1 = { uid: 'u1', status: 'pending', price: 9 };
  x.col('wallet_transactions').w1 = { uid: 'u1', amount: 5 }; x.col('topup_requests').t1 = { status: 'pending_admin_review', createdAt: iso(NOW - 40 * HOUR), uid: 'u1' };
  x.col('withdrawal_requests').wd = { status: 'pending', createdAt: iso(NOW - 40 * HOUR), uid: 'u1' };
  x.col('service_requests').old = { status: 'open', title: 'T', clientUid: 'u1', createdAt: iso(NOW - 90 * DAY) };
  x.col('bookings').b1 = { status: 'confirmed', date: '2027-01-03', proUid: 'p', clientUid: 'u1', serviceName: 'S' };
  const counts = () => Object.fromEntries(['users', 'orders', 'wallet_transactions', 'topup_requests', 'withdrawal_requests', 'service_requests', 'bookings'].map((k) => [k, Object.keys(x.col(k)).length]));
  const c0 = counts();
  await x.sc.run({});
  assert.deepStrictEqual(counts(), c0);
  assert.strictEqual(x.col('users').u1.balance, 42.5); assert.deepStrictEqual(x.col('orders').o1, { uid: 'u1', status: 'pending', price: 9 });
  assert.deepStrictEqual(x.col('wallet_transactions').w1, { uid: 'u1', amount: 5 });
  assert.strictEqual(x.col('topup_requests').t1.status, 'pending_admin_review'); assert.strictEqual(x.col('withdrawal_requests').wd.status, 'pending');
  const src = read('api/_lib/service-care.js').replace(/\/\/.*$/gm, '');
  assert.ok(!/\.delete\(/.test(src), 'aucune suppression');
  assert.ok(!/balance|runTransaction|wallet_transactions|FieldValue\.increment/.test(src), 'aucun accès aux soldes ni aux mouvements d’argent');
  assert.ok(!/collection\('(users|orders|wallet_transactions|topup_requests|withdrawal_requests)'\)\s*\.(doc|add)/.test(src), 'aucune écriture dans ces collections');
});

test('une vérification en panne n’arrête pas les autres, et l’erreur est notée', async () => {
  const x = setup();
  x.col('bookings').b1 = { status: 'confirmed', date: '2027-01-03', proUid: 'p', clientUid: 'c1', serviceName: 'S', proName: 'Ana' };
  const real = x.db.collection.bind(x.db);
  x.db.collection = (c) => { if (c === 'invoices') throw new Error('index manquant'); return real(c); };
  const r = await x.sc.run({});
  assert.strictEqual(svc(r, 'invoices').status, 'erreur'); assert.match(svc(r, 'invoices').checks[0].error, /index manquant/);
  assert.strictEqual(x.notifs('c1').length, 1, 'le rappel de rendez-vous a quand même eu lieu');
});

test('limite d’écritures : au plus 120 par passage, le reste est repris le lendemain', async () => {
  const x = setup();
  for (let i = 0; i < 90; i++) x.col('service_requests')['r' + i] = { status: 'open', title: 'T' + i, clientUid: 'u' + i, createdAt: iso(NOW - 90 * DAY) };
  const r = await x.sc.run({});
  assert.ok(r.totals.writes <= 120); assert.strictEqual(r.totals.budgetReached, true);
  const closed = Object.values(x.col('service_requests')).filter((q) => q.status === 'cancelled').length;
  assert.ok(closed > 0 && closed < 90);
  const r2 = await setup().sc.run({});
  assert.ok(r2.totals.writes === 0);
});

test('interrupteur : « désactivé » → rien ne se passe au passage quotidien ; l’administrateur peut quand même lancer à la main', async () => {
  const x = setup();
  x.col('bookings').b1 = { status: 'confirmed', date: '2027-01-03', proUid: 'p', clientUid: 'c1', serviceName: 'S', proName: 'Ana' };
  await x.sc.saveSettings({ enabled: false });
  const r = await x.sc.run({});
  assert.strictEqual(r.skipped, true); assert.strictEqual(x.notifs().length, 0);
  const m = await x.sc.op(ADMIN, { op: 'sm_services_run', dry: true });
  assert.strictEqual(m.success, true); assert.strictEqual(x.notifs().length, 0, 'à blanc');
});

test('opérations de l’administration : réservées à l’administrateur, santé lisible avant tout passage', async () => {
  const x = setup();
  for (const op of ['sm_services_health', 'sm_services_run', 'sm_services_settings']) await assert.rejects(() => x.sc.op('intrus', { op }), /réservée/);
  await assert.rejects(() => x.sc.op(ADMIN, { op: 'autre' }), /inconnue/);
  const h0 = await x.sc.op(ADMIN, { op: 'sm_services_health' });
  assert.strictEqual(h0.lastRunAt, null); assert.ok(h0.services.length >= 15); assert.strictEqual(h0.services[0].status, 'jamais vérifié');
  const s = await x.sc.op(ADMIN, { op: 'sm_services_settings', settings: { repairs: false, jobDays: 120 } });
  assert.strictEqual(s.settings.repairs, false); assert.strictEqual(s.settings.jobDays, 120);
  await x.sc.op(ADMIN, { op: 'sm_services_run' });
  const h1 = await x.sc.op(ADMIN, { op: 'sm_services_health' });
  assert.ok(h1.lastRunAt); assert.ok(h1.services.every((q) => ['ok', 'attention', 'grave', 'erreur'].includes(q.status)));
});

test('branchement : le ménage quotidien lance la santé des services, les opérations passent par le cœur des paiements, la carte existe dans l’admin', () => {
  assert.match(read('api/_lib/housekeeping.js'), /require\('\.\/service-care'\)/);
  const core = read('api/_lib/payments-core.js');
  assert.match(core, /createServiceCare/); assert.match(core, /SERVICE_CARE_OPS\.indexOf\(body\.op\) >= 0/);
  const files = fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js'));
  assert.strictEqual(files.length, 12, 'toujours 12 fonctions Vercel');
});

test('écran admin : onglet « Santé des services », boutons à blanc / réparer, réglages bornés, textes échappés, version de la page changée', () => {
  const ui = read('admin-services.js'), html = read('admin.html');
  assert.match(ui, /\['care', 'Santé des services'\]/);
  ['sm_services_health', 'sm_services_run', 'sm_services_settings'].forEach((op) => assert.ok(ui.includes(op), op));
  assert.match(ui, /data-care-run="dry"/); assert.match(ui, /data-care-run="real"/);
  assert.match(ui, /n < 30 \|\| n > 365/, 'délais bornés comme au serveur');
  const view = ui.slice(ui.indexOf('function careView'), ui.indexOf('function careLoad'));
  assert.ok(view.includes('esc(x.label)') && view.includes('esc(x.does') && view.includes('esc(k.error'), 'textes échappés');
  assert.ok(!/innerHTML\s*=\s*[^;]*x\.does/.test(view));
  assert.match(html, /admin-services\.js\?v=6/);
  assert.ok(!/gradient\(/.test(view) && !/[\u{1F300}-\u{1FAFF}]/u.test(view), 'pas de dégradé ni d’emoji');
});

test('heure limite : la tâche quotidienne garde du temps pour le filet de sécurité SasPay ; passé l’heure, rien n’est écrit et le reste est repris demain', async () => {
  const x = setup();
  x.col('bookings').b1 = { status: 'confirmed', date: '2027-01-03', proUid: 'p', clientUid: 'c1', serviceName: 'S', proName: 'Ana' };
  const late = await x.sc.run({ deadline: Date.now() - 1000 });
  assert.strictEqual(late.totals.writes, 0); assert.strictEqual(x.notifs().length, 0);
  assert.ok(late.services.some((s) => s.checks.some((c) => /repris demain/.test(c.error))));
  const ok = await x.sc.run({ deadline: Date.now() + 60000 });
  assert.strictEqual(x.notifs('c1').length, 1);
  assert.ok(ok.totals.writes > 0);
  assert.match(read('api/run-scheduled-broadcasts.js'), /runHousekeeping\(\{[^}]*deadline: t0 \+ 38000/);
  assert.match(read('api/_lib/housekeeping.js'), /run\(\{ deadline \}\)/);
});
