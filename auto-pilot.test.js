// Pilote automatique : réparation des ID introuvables (jamais un ID qui marche), protection des marges (hausses seulement, plafonnées),
// solde, notifications sans répétition, vue publique « services en direct », aperçu et enregistrement groupé des prix.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const catalog = require('../catalog-data.js');
const advisor = require('../api/_lib/service-advisor');
const serviceLog = require('../api/_lib/service-log');
const { createProviderWatch } = require('../api/_lib/provider-watch');
const { createServiceManager, parsePrice } = require('../api/_lib/service-manager');
const { createAutoPilot, makeAdminNotifier } = require('../api/_lib/auto-pilot');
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

const svc = (id, name, rate, extra) => Object.assign({ service: id, name, category: 'cat', type: 'Default', rate: String(rate), min: '1', max: '1000000', refill: false, cancel: false }, extra || {});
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
    const id = fallbackMap[pid][t][q]; if (id && !have.has(String(id))) { have.add(String(id)); base.push(svc(id, pid + ' ' + t + ' ' + q + ' service', 0.01, { category: pid + ' ' + t })); }
  })));
  let list = base.slice();
  (over || []).forEach((o) => { if (o.remove) list = list.filter((x) => String(x.service) !== String(o.remove)); else list = list.map((x) => (String(x.service) === String(o.id) ? Object.assign({}, x, o.set) : x)); });
  return list;
}
let PROVIDER = providerRaw(), PROVIDER_DOWN = false, snapCalls = [], SNAP_FAIL = false, BAL = 50;
let GUARD = null;   // garde des commandes (quarantaine) branchée dans certains tests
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
  const notes = [];
  const pilot = createAutoPilot({ db: fakeDb, ADMIN_UID: ADMIN, catalog, providerWatch: watch, manager: sm, guard: GUARD, now: () => T, notify: async (n) => { notes.push(n); }, fetchBalance: async () => { if (BAL === null) throw new Error('solde indisponible'); return { balance: BAL, currency: 'USD' }; } });
  return { watch, sm, pilot, notes };
}
function reset() {
  Object.keys(store).forEach((k) => delete store[k]); T = Date.parse('2026-12-28T10:00:00.000Z'); PROVIDER = providerRaw(); PROVIDER_DOWN = false; snapCalls = []; SNAP_FAIL = false; BAL = 50; GUARD = null;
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

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const r2 = (n) => Math.round(n * 100) / 100;
const MIN = 60000;
const mapOf = () => store.service_map.tiktok.likes;
const logs = (src) => Object.values(store.service_change_log || {}).filter((x) => !src || x.source === src);

/* ---------------- ID qui n'existent pas ---------------- */
test('pilote : un ID absent n’est remplacé qu’après 30 minutes ; un ID qui marche n’est jamais touché', async () => {
  reset();
  const { pilot, notes } = build();
  const before = frozen(), okBefore = [store.service_map.tiktok.followers.standard, store.service_map.tiktok.followers.premium, mapOf().premium, mapOf().vip];
  const r1 = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r1.ran, true); assert.strictEqual(r1.source, 'live');
  assert.strictEqual(r1.healed.length, 0); assert.ok(r1.pending.some((p) => p.platform === 'tiktok' && p.type === 'likes' && p.quality === 'standard' && String(p.id) === '55555'));
  assert.strictEqual(mapOf().standard, 55555);   // rien changé tout de suite : le service peut revenir
  T += 31 * MIN;
  const r2_ = await pilot.run({ reason: 'cron' });
  const h = r2_.healed.find((x) => x.platform === 'tiktok' && x.type === 'likes' && x.quality === 'standard');
  assert.ok(h, 'réparé après 30 minutes'); assert.strictEqual(String(h.from), '55555');
  assert.ok(PROVIDER.some((x) => String(x.service) === String(h.to)), 'l’ID vient de la vraie liste du fournisseur');
  assert.strictEqual(mapOf().standard, parseInt(h.to, 10));
  assert.ok(h.marginPct >= 10 && h.score >= 45);
  assert.deepStrictEqual([store.service_map.tiktok.followers.standard, store.service_map.tiktok.followers.premium, mapOf().premium, mapOf().vip], okBefore, 'les ID qui marchent ne bougent pas');
  assert.strictEqual(frozen(), before, 'commandes, soldes et transactions intacts');
  const lg = logs('auto'); assert.ok(lg.some((x) => x.field === 'id' && String(x.from) === '55555' && String(x.to) === String(h.to)));
  assert.ok(snapCalls.some((s) => /automatique/.test(s.label)), 'point de sauvegarde avant la réparation');
  assert.ok(notes.length >= 1 && /ID remplacé/.test(notes[0].body) && /55555/.test(notes[0].body));
  assert.ok(Object.values(store.admin_audit || {}).some((a) => a.action === 'provider_set_id_auto'));
  // l'ID absent ne reste pas « en attente »
  const st = await pilot.status(); assert.strictEqual(st.state.waiting.length, 0);
});

test('pilote : « Contrôler maintenant » (manuel) répare sans attendre 30 minutes', async () => {
  reset();
  const { pilot } = build();
  const r = await pilot.run({ reason: 'manual' });
  assert.ok(r.healed.some((x) => String(x.from) === '55555'));
});

test('pilote : si l’ID revient avant la fin du délai, rien n’est remplacé', async () => {
  reset();
  const { pilot } = build();
  await pilot.run({ reason: 'cron' });
  PROVIDER.push(svc(55555, 'TikTok Likes Back Online', 0.4, { category: 'TikTok Likes' }));
  T += 31 * MIN;
  const r = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r.healed.length, 0); assert.strictEqual(mapOf().standard, 55555);
  assert.strictEqual((await pilot.status()).state.waiting.length, 0);
});

test('pilote : réparation automatique désactivée → rien n’est changé, l’admin est prévenu', async () => {
  reset();
  const { pilot, sm, notes } = build();
  await sm.op(ADMIN, { op: 'sm_settings', autoHeal: false });
  const r = await pilot.run({ reason: 'manual' });
  assert.strictEqual(r.healed.length, 0); assert.strictEqual(mapOf().standard, 55555);
  assert.ok(r.manual.some((m) => String(m.id) === '55555' && /désactivée/.test(m.why)));
  assert.ok(notes.some((n) => /À voir/.test(n.body)));
});

test('pilote : aucun candidat sûr → rien n’est inventé, l’admin est prévenu une seule fois par jour', async () => {
  reset();
  PROVIDER = PROVIDER.filter((x) => !/pinterest/i.test(x.name + ' ' + x.category));   // le fournisseur n'a plus aucun service Pinterest
  const { pilot, notes } = build();
  const r = await pilot.run({ reason: 'manual' });
  assert.ok(r.manual.some((m) => m.platform === 'pinterest'), 'Pinterest à traiter à la main');
  assert.ok(!r.healed.some((h) => h.platform === 'pinterest'));
  const n1 = notes.length; assert.ok(n1 >= 1);
  T += 20 * MIN; await pilot.run({ reason: 'cron' });
  assert.strictEqual(notes.length, n1, 'la même alerte n’est pas répétée le même jour');
  T += 24 * 3600000; await pilot.run({ reason: 'cron' });
  assert.ok(notes.length > n1, 'elle revient le lendemain tant que ce n’est pas réglé');
});

test('pilote : un candidat d’une autre plateforme ou d’un autre type n’est jamais choisi', async () => {
  reset();
  // Seuls des services Instagram et « TikTok Followers » existent : aucun « TikTok likes » ne doit être choisi pour la case likes.
  PROVIDER = PROVIDER.filter((x) => !(/tiktok/i.test(x.category) && /like/i.test(x.name)) && !/tiktok likes/i.test(x.category));
  const { pilot } = build();
  const r = await pilot.run({ reason: 'manual' });
  assert.ok(!r.healed.some((h) => h.platform === 'tiktok' && h.type === 'likes' && h.quality === 'standard'));
  assert.strictEqual(mapOf().standard, 55555);
});

test('pilote : cases sans ID — remplies seulement si l’option est activée', async () => {
  reset();
  const { pilot, sm } = build();
  let r = await pilot.run({ reason: 'manual' });
  assert.strictEqual(store.service_map.tiktok.followers.vip, null, 'case vide laissée telle quelle par défaut');
  await sm.op(ADMIN, { op: 'sm_settings', autoFill: true });
  r = await pilot.run({ reason: 'manual' });
  const h = r.healed.find((x) => x.type === 'followers' && x.quality === 'vip' && x.platform === 'tiktok');
  assert.ok(h && h.wasEmpty === true); assert.ok(store.service_map.tiktok.followers.vip > 0);
});

/* ---------------- marges ---------------- */
async function sellOf(sm, type, q) { return cell(await sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' }), type, q).sell1k; }
const setRate = (id, rate) => { PROVIDER = PROVIDER.map((x) => (String(x.service) === String(id) ? Object.assign({}, x, { rate: String(rate) }) : x)); };

test('pilote : le fournisseur augmente son prix → le prix de vente est relevé jusqu’à la marge visée, jamais baissé', async () => {
  reset();
  const { pilot, sm, notes } = build();
  const sell = await sellOf(sm, 'followers', 'premium'), sellStd = await sellOf(sm, 'followers', 'standard');
  setRate(5760, r2(sell * 0.97));   // marge 3 % : sous la marge minimale de 10 %
  const before = frozen();
  const r = await pilot.run({ reason: 'cron' });
  const x = r.raised.find((y) => y.platform === 'tiktok' && y.type === 'followers' && y.quality === 'premium');
  assert.ok(x, 'prix relevé');
  const expected = Math.ceil(r2(sell * 0.97) / 0.7 * 100) / 100;
  assert.strictEqual(x.to, expected); assert.ok(x.to > sell);
  const saved = store.pricing.tiktok.services.find((s) => s.type === 'followers').price;
  assert.strictEqual(saved.premium, expected); assert.strictEqual(saved.standard, sellStd, 'les autres qualités ne bougent pas');
  assert.ok(x.marginAfter >= 29.9 && x.marginAfter <= 31);
  assert.ok(logs('auto').some((l) => l.field === 'price' && l.quality === 'premium' && l.to === expected));
  assert.ok(snapCalls.some((s) => /automatique/.test(s.label)));
  assert.ok(notes.some((n) => /Prix relevé/.test(n.body)));
  assert.strictEqual(frozen(), before);
  // le fournisseur BAISSE son prix : le pilote ne touche pas au prix de vente
  setRate(5760, 0.5); T += 10 * MIN;
  const r3 = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r3.raised.length, 0);
  assert.strictEqual(store.pricing.tiktok.services.find((s) => s.type === 'followers').price.premium, expected);
});

test('pilote : vente à perte → relevée ; marge protection désactivée → rien', async () => {
  reset();
  const { pilot, sm } = build();
  const sell = await sellOf(sm, 'followers', 'premium');
  setRate(5760, r2(sell * 1.1));   // le fournisseur coûte plus cher que le prix de vente
  await sm.op(ADMIN, { op: 'sm_settings', autoMargin: false });
  let r = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r.raised.length, 0); assert.ok(!(store.pricing && store.pricing.tiktok));
  await sm.op(ADMIN, { op: 'sm_settings', autoMargin: true });
  T += 1 * MIN; r = await pilot.run({ reason: 'cron' });
  const x = r.raised.find((y) => y.quality === 'premium'); assert.ok(x && x.to > r2(sell * 1.1));
});

test('pilote : hausse trop forte (plus de 3 fois) ou saut de prix suspect → rien d’automatique, l’admin décide', async () => {
  reset();
  const { pilot, sm, watch, notes } = build();
  const sell = await sellOf(sm, 'followers', 'premium');
  setRate(5760, r2(sell * 2.5));   // il faudrait demander plus de 3 fois l'ancien prix
  let r = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r.raised.length, 0); assert.ok(r.manual.some((m) => m.kind === 'price' && m.quality === 'premium' && /trop haut/.test(m.why)));
  assert.ok(!(store.pricing && store.pricing.tiktok));
  // saut suspect : le fournisseur passe de 2,05 à plus de 3 fois ce prix, au-dessus du prix de vente
  reset(); const b2 = build();
  await b2.watch.check({}, 'admin');   // première lecture = référence des prix
  const sell2 = await sellOf(b2.sm, 'followers', 'premium');
  setRate(5760, r2(Math.max(sell2 * 1.2, 2.05 * 3.5)));
  r = await b2.pilot.run({ reason: 'cron' });
  assert.strictEqual(r.raised.length, 0); assert.ok(r.manual.some((m) => m.quality === 'premium' && /plus de 3 fois/.test(m.why)));
  assert.ok(!(store.pricing && store.pricing.tiktok));
});

test('pilote : une marge suffisante n’est jamais modifiée', async () => {
  reset();
  const { pilot } = build();
  const r = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r.raised.length, 0); assert.ok(!(store.pricing && store.pricing.tiktok));
});

/* ---------------- robustesse ---------------- */
test('pilote : fournisseur injoignable → aucun changement, message clair, état gardé', async () => {
  reset();
  const { pilot } = build();
  PROVIDER_DOWN = true;
  const r = await pilot.run({ reason: 'manual' });
  assert.strictEqual(r.ran, true); assert.ok(/ne répond pas/.test(r.error)); assert.strictEqual(r.healed.length, 0); assert.strictEqual(r.raised.length, 0);
  assert.strictEqual(mapOf().standard, 55555); assert.ok(!(store.pricing && store.pricing.tiktok));
  const st = await pilot.status(); assert.ok(st.state.lastError); assert.strictEqual(st.state.lastOkAt, null);
  PROVIDER_DOWN = false; T += 1 * MIN;
  const r2_ = await pilot.run({ reason: 'manual' }); assert.strictEqual(r2_.error, ''); assert.ok((await pilot.status()).state.lastOkAt);
});

test('pilote : délai minimum entre deux passages selon l’origine, et verrou', async () => {
  reset();
  const { pilot } = build();
  assert.strictEqual((await pilot.run({ reason: 'visit' })).ran, true);
  T += 5 * MIN; const v = await pilot.run({ reason: 'visit' }); assert.strictEqual(v.ran, false); assert.strictEqual(v.skipped, 'recent');
  assert.strictEqual((await pilot.run({ reason: 'admin' })).ran, true, 'écran admin : 5 minutes');
  T += 16 * MIN; assert.strictEqual((await pilot.run({ reason: 'visit' })).ran, true);
  assert.strictEqual((await pilot.run({ reason: 'cron' })).ran, true, 'la tâche quotidienne passe toujours');
  // un passage en cours bloque les autres
  const st = await pilot.status(); store.provider_watch.autopilot.lockUntil = T + 60000;
  const b = await pilot.run({ reason: 'cron' }); assert.strictEqual(b.ran, false); assert.strictEqual(b.skipped, 'busy');
  assert.strictEqual(st.success, true);
  T += 3 * MIN; assert.strictEqual((await pilot.run({ reason: 'cron' })).ran, true, 'le verrou expire');
});

test('pilote : solde du fournisseur lu, alerte une fois par jour sous le seuil, passage qui continue même si le solde est illisible', async () => {
  reset(); BAL = 3;
  const { pilot, notes } = build();
  const r = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r.balance.value, 3); assert.strictEqual(r.balance.low, true);
  assert.ok(notes.some((n) => /Solde MoreThanPanel bas/.test(n.body)));
  const n = notes.length; T += 10 * MIN; await pilot.run({ reason: 'cron' }); assert.strictEqual(notes.length, n);
  BAL = null; T += 24 * 3600000;
  const r2_ = await pilot.run({ reason: 'cron' });
  assert.ok(r2_.balanceError); assert.strictEqual(r2_.source, 'live'); assert.strictEqual(r2_.balance, null);
  BAL = 50; T += 60 * MIN; const ok = await pilot.run({ reason: 'cron' }); assert.strictEqual(ok.balance.low, false);
});

test('pilote : notification de l’admin (cloche + alerte externe sur le passage quotidien)', async () => {
  reset();
  const pushes = [], alerts = [];
  const notify = makeAdminNotifier({ db: fakeDb, ADMIN_UID: ADMIN, push: async (...a) => { pushes.push(a); }, now: () => T });
  const { watch, sm } = build();
  const pilot = createAutoPilot({ db: fakeDb, ADMIN_UID: ADMIN, catalog, providerWatch: watch, manager: sm, now: () => T, notify, fetchBalance: async () => ({ balance: 50, currency: 'USD' }) });
  await pilot.run({ reason: 'manual', alert: async (a) => { alerts.push(a); } });
  const n = Object.values(store.notifications || {});
  assert.ok(n.length === 1 && n[0].uid === ADMIN && n[0].type === 'admin' && n[0].url === '/admin.html' && n[0].read === false);
  assert.strictEqual(pushes.length, 1); assert.strictEqual(pushes[0][0], ADMIN);
  assert.strictEqual(alerts.length, 1); assert.ok(/Pilote automatique/.test(alerts[0].subject));
  // un échec de notification ne bloque jamais le passage
  const bad = createAutoPilot({ db: fakeDb, ADMIN_UID: ADMIN, catalog, providerWatch: watch, manager: sm, now: () => T, notify: async () => { throw new Error('push cassé'); }, fetchBalance: async () => ({ balance: 50, currency: 'USD' }) });
  T += 1 * MIN; const r = await bad.run({ reason: 'manual' }); assert.strictEqual(r.success, true);
});

test('pilote : réservé à l’admin pour les réglages et le contrôle ; état lisible', async () => {
  reset();
  const { pilot } = build();
  await assert.rejects(() => pilot.op('u1', { op: 'sm_autopilot_run' }), /réservée à l’administrateur/);
  await assert.rejects(() => pilot.op('u1', { op: 'sm_autopilot_status' }), /réservée à l’administrateur/);
  const s = await pilot.op(ADMIN, { op: 'sm_autopilot_status' });
  assert.strictEqual(s.settings.autoHeal, true); assert.strictEqual(s.settings.autoMargin, true); assert.strictEqual(s.settings.autoFill, false);
  assert.ok(/une fois par jour/.test(s.schedule));
  const r = await pilot.op(ADMIN, { op: 'sm_autopilot_run' });
  assert.strictEqual(r.ran, true); assert.ok(r.state.lastRunAt); assert.ok(r.settings);
});

/* ---------------- vue publique « services en direct » ---------------- */
test('services en direct : prix et disponibilité réels, sans nom de fournisseur, ID ni coût', async () => {
  reset();
  const { pilot, sm } = build();
  const d = await pilot.live();
  assert.strictEqual(d.success, true); assert.strictEqual(d.source, 'live');
  const tk = d.platforms.find((p) => p.id === 'tiktok'), fo = tk.services.find((s) => s.type === 'followers'), li = tk.services.find((s) => s.type === 'likes');
  assert.strictEqual(fo.qualities.standard.available, true); assert.strictEqual(fo.qualities.premium.available, true);
  assert.strictEqual(fo.qualities.vip.available, false, 'case sans ID : indisponible');
  assert.strictEqual(li.qualities.standard.available, false, 'ID introuvable : indisponible');
  assert.strictEqual(li.qualities.premium.available, true);
  assert.strictEqual(fo.qualities.premium.price, await sellOf(sm, 'followers', 'premium'));
  assert.ok(fo.qualities.premium.min >= 10 && fo.qualities.premium.max > fo.qualities.premium.min);
  const json = JSON.stringify(d);
  assert.ok(!/morethanpanel/i.test(json), 'aucun nom de fournisseur'); assert.ok(!/5760|9854|5737|55555/.test(json), 'aucun ID fournisseur'); assert.ok(!/"rate"|"cost|"id":"?\d{4,}/.test(json), 'aucun coût');
  assert.strictEqual(d.summary.total, d.summary.available + d.summary.unavailable);
  // fournisseur injoignable : pas de fausse indisponibilité (« non vérifié »)
  PROVIDER_DOWN = true; T += 60000;
  const { pilot: p2 } = build();
  const d2 = await p2.live(); assert.notStrictEqual(d2.source, 'live');
  const fo2 = d2.platforms.find((p) => p.id === 'tiktok').services.find((s) => s.type === 'followers');
  assert.strictEqual(fo2.qualities.premium.verified, false);
});

test('services en direct : les quantités sont celles que le fournisseur accepte', async () => {
  reset();
  PROVIDER = PROVIDER.map((x) => (String(x.service) === '5760' ? Object.assign({}, x, { min: '500', max: '2000' }) : x));
  const { pilot, sm } = build();
  const d = await pilot.live();
  const fo = d.platforms.find((p) => p.id === 'tiktok').services.find((s) => s.type === 'followers');
  assert.ok(fo.qualities.premium.min >= 500 && fo.qualities.premium.max <= 2000);
  assert.ok(sm);
});

test('services en direct : une visite d’un client lance le pilote au plus toutes les 15 minutes, sans rien exposer', async () => {
  reset();
  const { pilot } = build();
  const a = await pilot.tick(), b = await pilot.tick();
  assert.deepStrictEqual(a, { success: true, ran: true }); assert.deepStrictEqual(b, { success: true, ran: false });
});

/* ---------------- aperçu et enregistrement groupé des prix ---------------- */
test('aperçu des prix : ancien prix, nouveau prix et prix chez le fournisseur ; n’écrit rien', async () => {
  reset();
  const { sm } = build();
  const sell = await sellOf(sm, 'followers', 'premium');
  const before = JSON.stringify(store);
  const p = await sm.op(ADMIN, { op: 'sm_preview_prices', platform: 'tiktok', items: { followers: { premium: String(sell * 2), standard: '', vip: '' } } });
  assert.strictEqual(p.lines.length, 1);
  const l = p.lines[0];
  assert.strictEqual(l.from, sell); assert.strictEqual(l.to, r2(sell * 2)); assert.strictEqual(l.rate, 2.05); assert.strictEqual(l.profit1k, r2(sell * 2 - 2.05)); assert.strictEqual(l.loss, false);
  assert.strictEqual(l.pct, 100); assert.strictEqual(p.sync.source, 'live'); assert.strictEqual(p.unchanged, false);
  assert.strictEqual(JSON.stringify(store), before, 'rien d’écrit');
  const none = await sm.op(ADMIN, { op: 'sm_preview_prices', platform: 'tiktok', items: { followers: { premium: String(sell) } } });
  assert.strictEqual(none.unchanged, true);
  const loss = await sm.op(ADMIN, { op: 'sm_preview_prices', platform: 'tiktok', items: { followers: { premium: '1' } } });
  assert.strictEqual(loss.losses, 1); assert.strictEqual(loss.lines[0].loss, true);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_preview_prices', platform: 'tiktok', items: { followers: { premium: 'abc' } } }), /Prix invalide/);
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_preview_prices', platform: 'tiktok', items: { nope: { premium: '1' } } }), /Service inconnu/);
  PROVIDER_DOWN = true; T += 60000;
  const down = await build().sm.op(ADMIN, { op: 'sm_preview_prices', platform: 'tiktok', items: { followers: { premium: '30' } } });
  assert.strictEqual(down.lines[0].rate, null); assert.ok(down.warnings.some((w) => /ne répond pas/.test(w)));
});

test('enregistrement groupé : plusieurs services et qualités en une fois, validé, relu, journalisé', async () => {
  reset();
  const { sm } = build();
  const items = { followers: { standard: '9,5', premium: '14', vip: '20' }, likes: { premium: '3', vip: '4' } };
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_prices', platform: 'tiktok', items }), /Confirmation manquante/);
  const bad = Object.assign({}, items, { likes: { premium: '0' } });
  await assert.rejects(() => sm.op(ADMIN, { op: 'sm_save_prices', platform: 'tiktok', items: bad, confirm: true }), /Prix invalide/);
  assert.ok(!(store.pricing && store.pricing.tiktok), 'une seule faute : rien n’est écrit');
  const r = await sm.op(ADMIN, { op: 'sm_save_prices', platform: 'tiktok', items, confirm: true });
  assert.strictEqual(r.verified, true); assert.strictEqual(r.applied.length, 5);
  const svcs = store.pricing.tiktok.services;
  assert.deepStrictEqual(svcs.find((s) => s.type === 'followers').price, { standard: 9.5, premium: 14, vip: 20 });
  assert.strictEqual(svcs.find((s) => s.type === 'likes').price.premium, 3);
  assert.strictEqual(logs('services').filter((x) => x.field === 'price').length, 5);
  assert.ok(snapCalls.length >= 1); assert.strictEqual(snapCalls.length, 1, 'un seul point de sauvegarde pour le groupe');
  const lossy = await sm.op(ADMIN, { op: 'sm_save_prices', platform: 'tiktok', items: { followers: { premium: '1' } }, confirm: true }).catch((e) => e);
  assert.ok(lossy instanceof Error && /Vente à perte refusée/.test(lossy.message));
  const ok = await sm.op(ADMIN, { op: 'sm_save_prices', platform: 'tiktok', items: { followers: { premium: '1' } }, confirm: true, acceptLoss: true });
  assert.ok(ok.warnings.some((w) => /perte acceptée/.test(w)));
});

/* ---------------- règles de marge (pourcentage ou montant fixe) ---------------- */
test('règles de marge : calcul du prix visé (pourcentage identique à avant, montant fixe au centime supérieur), lecture tolérante', () => {
  assert.strictEqual(advisor.targetPrice(2.05, null, 30), Math.ceil(2.05 / 0.7 * 100) / 100);
  assert.strictEqual(advisor.targetPrice(2.05, { mode: 'pct', value: 40 }, 30), Math.ceil(2.05 / 0.6 * 100) / 100);
  assert.strictEqual(advisor.targetPrice(2.05, { mode: 'fixed', value: 1.5 }, 30), 3.55);
  assert.strictEqual(advisor.targetPrice(0.1 + 0.2, { mode: 'fixed', value: 1 }, 30), 1.3, 'pas d’erreur de virgule flottante');
  assert.strictEqual(advisor.targetPrice(0, { mode: 'fixed', value: 1 }, 30), null);
  assert.strictEqual(advisor.ruleMarginPct(2, { mode: 'fixed', value: 2 }, 30), 50);
  assert.deepStrictEqual(advisor.ruleFor({ tiktok: { mode: 'pct', value: 40 } }, 'tiktok', 'likes'), { mode: 'pct', value: 40 });
  assert.deepStrictEqual(advisor.ruleFor({ tiktok: { mode: 'pct', value: 40 }, 'tiktok/likes': { mode: 'fixed', value: 2 } }, 'tiktok', 'likes'), { mode: 'fixed', value: 2 }, 'la règle du service passe avant celle du réseau');
  assert.strictEqual(advisor.ruleFor({}, 'tiktok', 'likes'), null);
  assert.strictEqual(advisor.ruleFor(null, 'tiktok', 'likes'), null);
  const read = advisor.readRules([{ key: 'tiktok', mode: 'pct', value: 40 }, { key: 'bad key!', mode: 'pct', value: 40 }, { key: 'x', mode: 'pct', value: 99 }, { key: 'y', mode: 'fixed', value: 0 }, { key: 'z', mode: 'zzz', value: 3 }, null, 'oops']);
  assert.deepStrictEqual(read, { tiktok: { mode: 'pct', value: 40 } }, 'toute entrée douteuse est ignorée, sans plantage');
  assert.deepStrictEqual(advisor.readRules(undefined), {});
});

test('règles de marge : l’administrateur ne peut pas enregistrer une règle douteuse (doublon, réseau/service inconnu, trop basse, hors limites)', async () => {
  reset();
  const { sm } = build();
  const ok = await sm.op(ADMIN, { op: 'sm_settings', marginRules: [{ key: 'tiktok', mode: 'pct', value: '40' }, { key: 'tiktok/likes', mode: 'fixed', value: '1,5' }] });
  assert.deepStrictEqual(ok.settings.marginRules, { tiktok: { mode: 'pct', value: 40 }, 'tiktok/likes': { mode: 'fixed', value: 1.5 } });
  assert.deepStrictEqual(store.app_config.service_manager.marginRules, [{ key: 'tiktok', mode: 'pct', value: 40 }, { key: 'tiktok/likes', mode: 'fixed', value: 1.5 }], 'stocké en liste dans Firestore');
  const again = await sm.op(ADMIN, { op: 'sm_overview', platform: 'tiktok' });
  assert.deepStrictEqual(again.settings.marginRules, ok.settings.marginRules, 'relu à l’identique');
  const bad = async (rules, re) => { const before = JSON.stringify(store.app_config.service_manager.marginRules); await assert.rejects(() => sm.op(ADMIN, { op: 'sm_settings', marginRules: rules }), re); assert.strictEqual(JSON.stringify(store.app_config.service_manager.marginRules), before, 'rien n’est modifié'); };
  await bad([{ key: 'tiktok', mode: 'pct', value: 40 }, { key: 'tiktok', mode: 'pct', value: 50 }], /Deux règles/);
  await bad([{ key: 'nexistepas', mode: 'pct', value: 40 }], /réseau inconnu/);
  await bad([{ key: 'tiktok/nexistepas', mode: 'pct', value: 40 }], /service inconnu/);
  await bad([{ key: 'tiktok', mode: 'pct', value: 95 }], /entre 5 et 90/);
  await bad([{ key: 'tiktok', mode: 'fixed', value: 900 }], /entre 0,01 \$ et 500 \$/);
  await bad([{ key: 'tiktok', mode: 'fixed', value: 'abc' }], /tape un nombre/);
  await bad([{ key: 'tiktok', mode: 'x', value: 20 }], /pourcentage/);
  await bad([{ key: 'tiktok', mode: 'pct', value: 8 }], /plus grande que la marge minimale/);
  await bad('pas une liste', /invalides/);
  const none = await sm.op(ADMIN, { op: 'sm_settings', marginRules: [] });
  assert.deepStrictEqual(none.settings.marginRules, {});
  await assert.rejects(() => build().sm.op('intrus', { op: 'sm_settings', marginRules: [] }), /réservé|admin/i);
});

test('règles de marge : le pilote relève un prix trop bas jusqu’à « coût + montant fixe » et note la règle ; sans règle rien ne change', async () => {
  reset();
  const { pilot, sm } = build();
  const sell = await sellOf(sm, 'followers', 'premium');
  setRate(5760, r2(sell * 0.97));      // marge 3 % : sous le minimum
  const cost = r2(sell * 0.97);
  await sm.op(ADMIN, { op: 'sm_settings', marginRules: [{ key: 'tiktok/followers', mode: 'fixed', value: 2 }] });
  const before = frozen();
  const r = await pilot.run({ reason: 'cron' });
  const x = r.raised.find((y) => y.type === 'followers' && y.quality === 'premium');
  assert.ok(x, 'prix relevé');
  assert.strictEqual(x.to, Math.ceil(Number(((cost + 2) * 100).toFixed(6))) / 100);
  assert.strictEqual(store.pricing.tiktok.services.find((s) => s.type === 'followers').price.premium, x.to);
  assert.strictEqual(frozen(), before, 'commandes, soldes et paiements intacts');
});

test('règles de marge : une règle en pourcentage remplace la marge visée générale pour ce réseau seulement', async () => {
  reset();
  const { pilot, sm } = build();
  const sell = await sellOf(sm, 'followers', 'premium');
  setRate(5760, r2(sell * 0.97));
  const cost = r2(sell * 0.97);
  await sm.op(ADMIN, { op: 'sm_settings', marginRules: [{ key: 'tiktok', mode: 'pct', value: 50 }] });
  const r = await pilot.run({ reason: 'cron' });
  const x = r.raised.find((y) => y.type === 'followers' && y.quality === 'premium');
  assert.ok(x); assert.strictEqual(x.to, Math.ceil(cost / 0.5 * 100) / 100);
});

/* ---------------- quarantaine : vue publique « en direct » ---------------- */
test('vue en direct : un service suspendu après refus du fournisseur est indisponible ET vérifié ; suspension générale → bandeau « pause »', async () => {
  reset();
  const { createOrderGuard } = require('../api/_lib/order-guard');
  const watch = createProviderWatch({ db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, fallbackMap, now: () => T, fetchServices: async () => PROVIDER, takeSnapshot: async () => ({ skipped: false }) });
  const sm = createServiceManager({ db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, fallbackMap, providerWatch: watch, now: () => T, takeSnapshot: async () => ({ skipped: false }) });
  const guard = createOrderGuard({ db: fakeDb, now: () => T });
  const pilot = createAutoPilot({ db: fakeDb, ADMIN_UID: ADMIN, catalog, providerWatch: watch, manager: sm, guard, now: () => T, notify: async () => {}, fetchBalance: async () => ({ balance: 50, currency: 'USD' }) });
  const q = (v, pid, type, qual) => v.platforms.find((p) => p.id === pid).services.find((s) => s.type === type).qualities[qual];
  const v1 = await pilot.live({ fresh: true });
  assert.strictEqual(q(v1, 'tiktok', 'followers', 'premium').available, true); assert.strictEqual(v1.summary.paused, false);
  await guard.suspend({ kind: 'service', serviceId: 5760, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' });
  T += 31000;   // dépasse la mémoire de 30 s de la vue
  const v2 = await pilot.live({ fresh: true });
  const c = q(v2, 'tiktok', 'followers', 'premium');
  assert.strictEqual(c.available, false); assert.strictEqual(c.verified, true, 'on sait que c’est suspendu : pas « non vérifié »');
  assert.strictEqual(q(v2, 'tiktok', 'followers', 'standard').available, true, 'les autres services ne bougent pas');
  await guard.release('5760'); await guard.suspend({ kind: 'balance', reason: 'Not enough funds on balance' });
  T += 31000;
  const v3 = await pilot.live({ fresh: true });
  assert.strictEqual(v3.summary.paused, true);
  await guard.release('global'); T += 31000;
  const v4 = await pilot.live({ fresh: true });
  assert.strictEqual(v4.summary.paused, false); assert.strictEqual(q(v4, 'tiktok', 'followers', 'premium').available, true);
});

/* ---------------- réparation automatique : solde rétabli, ID refusé par le fournisseur ---------------- */
test('réparation auto : solde rechargé → la suspension générale « fonds insuffisants » est levée toute seule, sans toucher aux soldes ni aux commandes', async () => {
  reset();
  const { createOrderGuard } = require('../api/_lib/order-guard');
  GUARD = createOrderGuard({ db: fakeDb, now: () => T });
  await GUARD.suspend({ kind: 'balance', reason: 'Not enough funds on balance' });
  assert.ok((await GUARD.list()).global, 'suspension en place');
  const { pilot, notes } = build();
  const before = frozen();
  BAL = 2;   // toujours presque vide : rien ne bouge
  const r0 = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r0.balanceRestored, false); assert.ok((await GUARD.list()).global, 'pas de reprise tant que le compte n’est pas rechargé');
  BAL = 50; T += 6 * MIN;
  const r1 = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r1.balanceRestored, true);
  assert.strictEqual((await GUARD.list()).global, null, 'commandes reprises');
  assert.ok(notes.some((n) => /Solde MoreThanPanel rétabli/.test(n.body)), 'l’administrateur est prévenu');
  const lg = Object.values(store.order_guard_log || {}).filter((x) => x.kind === 'release');
  assert.ok(lg.some((x) => /reprise automatique/.test(x.note)), 'ligne dans le journal avec la raison');
  assert.strictEqual(frozen(), before, 'commandes, soldes et transactions intacts');
  const r2 = await pilot.run({ reason: 'cron' }); assert.strictEqual(r2.balanceRestored, false, 'rien à refaire au passage suivant');
  // sans suspension en cours : jamais de « rétabli »
  const r3 = await pilot.run({ reason: 'manual' }); assert.strictEqual(r3.balanceRestored, false);
});

test('réparation auto : un ID que le fournisseur refuse (« Incorrect service ID ») depuis 30 minutes est remplacé comme un ID absent, jamais avant', async () => {
  reset();
  const { createOrderGuard } = require('../api/_lib/order-guard');
  GUARD = createOrderGuard({ db: fakeDb, now: () => T });
  const { pilot, notes } = build();
  await GUARD.suspend({ kind: 'service', serviceId: 5760, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' });
  const before = frozen(), std = store.service_map.tiktok.followers.standard;
  const r1 = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r1.healed.length, 0, 'trop tôt : le service peut revenir');
  assert.strictEqual(store.service_map.tiktok.followers.premium, 5760);
  T += 31 * MIN;
  await GUARD.suspend({ kind: 'service', serviceId: 5760, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' });   // une autre commande refusée : la suspension est prolongée
  const r2 = await pilot.run({ reason: 'cron' });
  const h = r2.healed.find((x) => x.platform === 'tiktok' && x.type === 'followers' && x.quality === 'premium');
  assert.ok(h, 'remplacé après 30 minutes de refus'); assert.strictEqual(String(h.from), '5760'); assert.notStrictEqual(String(h.to), '5760', 'jamais le même ID');
  assert.ok(PROVIDER.some((x) => String(x.service) === String(h.to)), 'l’ID vient de la vraie liste du fournisseur');
  assert.strictEqual(store.service_map.tiktok.followers.premium, parseInt(h.to, 10));
  assert.strictEqual(store.service_map.tiktok.followers.standard, std, 'les autres ID ne bougent pas');
  assert.strictEqual(frozen(), before, 'commandes et soldes intacts');
  assert.ok(logs('auto').some((x) => x.field === 'id' && /refusé par le fournisseur/.test(x.note || '')), 'raison inscrite dans l’historique');
  assert.ok(notes.some((n) => /ID remplacé/.test(n.body)));
});

test('réparation auto : un autre refus (pas « Incorrect service ID ») ne change jamais d’ID ; réparation désactivée → simple alerte', async () => {
  reset();
  const { createOrderGuard } = require('../api/_lib/order-guard');
  GUARD = createOrderGuard({ db: fakeDb, now: () => T });
  const { pilot, sm } = build();
  await GUARD.suspend({ kind: 'service', serviceId: 5760, reason: 'Quantity less than minimum', platform: 'tiktok', type: 'followers', quality: 'premium' });
  T += 31 * MIN;
  await GUARD.suspend({ kind: 'service', serviceId: 5760, reason: 'Quantity less than minimum', platform: 'tiktok', type: 'followers', quality: 'premium' });
  const r = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r.healed.length, 0); assert.strictEqual(store.service_map.tiktok.followers.premium, 5760);
  // réparation désactivée : l'ID refusé est seulement signalé
  await GUARD.release('*');
  await GUARD.suspend({ kind: 'service', serviceId: 5760, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' });
  T += 31 * MIN;
  await GUARD.suspend({ kind: 'service', serviceId: 5760, reason: 'Incorrect service ID', platform: 'tiktok', type: 'followers', quality: 'premium' });
  await sm.op(ADMIN, { op: 'sm_settings', autoHeal: false });
  const r2 = await pilot.run({ reason: 'cron' });
  assert.strictEqual(r2.healed.length, 0); assert.strictEqual(store.service_map.tiktok.followers.premium, 5760);
  assert.ok(r2.manual.some((m) => String(m.id) === '5760' && /refusé par le fournisseur/.test(m.why) && /désactivée/.test(m.why)));
});

/* ---------------- branchement ---------------- */
test('branchement : pas de nouvelle fonction api, clé jamais exposée, tâche quotidienne et écran admin reliés', () => {
  const apis = fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js'));
  assert.strictEqual(apis.length, 12);
  const core = read('api/_lib/payments-core.js'), cron = read('api/mtp-balance.js'), ap = read('api/_lib/auto-pilot.js');
  assert.match(core, /createAutoPilot/); assert.match(core, /sm_autopilot_/); assert.match(core, /action === 'services_live'/); assert.match(core, /action === 'services_tick'/); assert.match(core, /module\.exports\.autoPilot = autoPilot/);
  assert.match(cron, /runAutoPilot/); assert.match(cron, /reason: 'cron'/);
  assert.ok(!/MTP_API_KEY['"]?\s*[:=]\s*['"][A-Za-z0-9]{8,}/.test(ap), 'aucune clé en dur');
  assert.ok(!/collection\(['"](orders|users|wallet_transactions)['"]\)\.(add|doc\([^)]*\)\.(set|update|delete))/.test(ap), 'ne touche ni aux commandes ni aux soldes');
  assert.strictEqual(JSON.parse(read('vercel.json')).functions['api/mtp-balance.js'].maxDuration, 60);
});

test('services en direct : le client n\'est informé du remboursement automatique que s\'il est réellement activé', async () => {
  reset();
  const mk = (settings) => createAutoPilot({ db: fakeDb, ADMIN_UID: ADMIN, catalog, providerWatch: build().watch, manager: build().sm, now: () => T, notify: async () => {}, fetchBalance: async () => 50, orderSync: settings });
  assert.strictEqual((await mk(null).live()).summary.refund, false, 'pas de suivi des commandes : rien n\'est promis');
  T += 60000;
  assert.strictEqual((await mk({ settings: async () => ({ autoRefund: true }) }).live()).summary.refund, true);
  T += 60000;
  assert.strictEqual((await mk({ settings: async () => ({ autoRefund: false }) }).live()).summary.refund, false);
  T += 60000;
  assert.strictEqual((await mk({ settings: async () => { throw new Error('lecture impossible'); } }).live()).summary.refund, false, 'lecture du réglage impossible : rien n\'est promis');
});
