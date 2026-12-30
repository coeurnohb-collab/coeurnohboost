// Surveillance en direct de MoreThanPanel : ID manquants, changements du fournisseur (prix, suppression, nom, quantités, recharge),
// impact sur Standard / Premium / VIP et sur les packs, aide au choix d'un ID, alertes — sans jamais toucher aux commandes ni aux soldes.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const catalog = require('../catalog-data.js');

const ADMIN = 'ADM';
let T = Date.parse('2026-12-20T10:00:00.000Z');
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
    const mk = (filters, order, lim, sel) => ({
      where(f, op, v) { return mk(filters.concat([[f, op, v]]), order, lim, sel); },
      orderBy(f, d) { return mk(filters, [f, d], lim, sel); },
      limit(n) { return mk(filters, order, n, sel); },
      select() { return mk(filters, order, lim, true); },
      async get() {
        let ids = Object.keys(col(name)).filter((id) => filters.every(([f, op, v]) => { const x = col(name)[id][f]; if (x === undefined) return false; return op === '>=' ? String(x) >= String(v) : op === '<' ? String(x) < String(v) : x === v; }));
        if (order) ids.sort((a, b) => (String(col(name)[b][order[0]]).localeCompare(String(col(name)[a][order[0]]))) * (order[1] === 'asc' ? -1 : 1));
        if (lim) ids = ids.slice(0, lim);
        const docs = ids.map((id) => ({ id, data: () => clone(col(name)[id]) }));
        return { docs, empty: !docs.length, forEach: (fn) => docs.forEach(fn) };
      }
    });
    return Object.assign(mk([], null, null, false), { doc: (id) => mkDoc(name, id || 'a' + (++auto)), add: async (d) => { const id = 'a' + (++auto); col(name)[id] = clone(d); return mkDoc(name, id); } });
  },
  batch() { const ops = []; return { set: (r, d) => ops.push([r, d]), commit: async () => { for (const [r, d] of ops) await r.set(d); } }; }
};

const { createProviderWatch, recordOrderError, classifyProviderError } = require('../api/_lib/provider-watch');
const fallbackMap = require('../api/_lib/mtp-service-map');

const svc = (id, name, rate, extra) => Object.assign({ service: id, name, category: 'cat', type: 'Default', rate: String(rate), min: '10', max: '100000', refill: true, cancel: false }, extra || {});
function providerList(over) {
  const base = [
    svc(9854, 'TikTok Followers No Refill', 1.14), svc(5760, 'TikTok Followers 30j Refill', 2.05), svc(2560, 'TikTok Followers UHQ', 5.99),
    svc(5737, 'TikTok Likes Real 30j Refill', 0.51), svc(9742, 'TikTok Views Drip-Feed', 0.14), svc(9744, 'TikTok Views SEO', 0.51),
    svc(7001, 'Likee Followers Basic', 1.2), svc(7002, 'Likee Followers Pro', 2.4), svc(7003, 'Instagram Likes cheap', 0.3)
  ];
  for (let i = 0; i < 30; i++) base.push(svc(100 + i, 'Filler service ' + i, 1 + i / 10));
  // Tous les autres ID du fichier de secours existent chez le fournisseur : seuls les cas voulus produisent des alertes.
  const have = new Set(base.map((x) => String(x.service)));
  Object.keys(fallbackMap).forEach((pid) => Object.keys(fallbackMap[pid]).forEach((t) => Object.keys(fallbackMap[pid][t]).forEach((q) => {
    const id = fallbackMap[pid][t][q]; if (id && !have.has(String(id))) { have.add(String(id)); base.push(svc(id, pid + ' ' + t + ' ' + q + ' service', 0.05)); }
  })));
  let list = base.slice();
  (over || []).forEach((o) => {
    if (o.remove) list = list.filter((x) => String(x.service) !== String(o.remove));
    else list = list.map((x) => (String(x.service) === String(o.id) ? Object.assign({}, x, o.set) : x));
  });
  return list;
}
let PROVIDER = providerList();
let snapCalls = [], notified = [];
const watch = () => createProviderWatch({
  db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, fallbackMap, fetchServices: async () => PROVIDER, now: () => T,
  takeSnapshot: async (o) => { snapCalls.push(o); return { skipped: false }; },
  notify: async (m) => { notified.push(m); return { ok: true }; }
});
const reset2 = () => {
  Object.keys(store).forEach((k) => delete store[k]); T = Date.parse('2026-12-26T06:00:00.000Z'); PROVIDER = providerList(); snapCalls = []; notified = [];
  store.service_map = { tiktok: { followers: { standard: 9854, premium: 5760, vip: null } } };
  store.orders = { o1: { uid: 'u1', price: 9, status: 'completed' } };
  store.users = { u1: { balance: 12 } };
  store.wallet_transactions = { w1: { uid: 'u1', amount: -9 } };
};
const frozen = () => JSON.stringify([store.orders, store.users, store.wallet_transactions]);

test('liste du fournisseur : réponse anormale refusée (pas de fausse alerte « service supprimé »)', async () => {
  reset2();
  const w = watch();
  assert.throws(() => w.normalizeList({ error: 'x' }), /inattendue/);
  assert.throws(() => w.normalizeList([svc(1, 'a', 1)]), /anormalement courte/);
  const ok = w.normalizeList(providerList());
  assert.strictEqual(ok['9854'].rate, 1.14); assert.strictEqual(ok['9854'].refill, true);
});

test('ID manquants : la liste précise service par service et par qualité', async () => {
  reset2();
  const s = await watch().status();
  assert.strictEqual(s.success, true); assert.strictEqual(s.firstCheck, true);
  const tk = s.missing.filter((m) => m.platform === 'tiktok' && m.type === 'followers');
  assert.deepStrictEqual(tk.map((m) => m.quality), ['vip'], 'Firestore décide pour les 3 qualités : la case vide reste vide');
  assert.strictEqual(tk[0].qualityName, 'VIP'); assert.ok(tk[0].sell1k > 0);
  const likee = s.missing.filter((m) => m.platform === 'likee');
  assert.strictEqual(likee.length, 9, 'Likee : 3 services × 3 qualités, comme sur ton écran');
  assert.strictEqual(s.missingCount, s.missing.length);
  assert.ok(s.packs.length >= 18); assert.strictEqual(s.packs[0].cost, null, 'pas de coût avant la première vérification en direct');
});

test('première vérification : référence enregistrée, aucun changement inventé, marges calculées', async () => {
  reset2(); const before = frozen();
  const r = await watch().check({}, 'admin');
  assert.strictEqual(r.checked.baseline, true); assert.strictEqual(r.checked.changes, 0);
  assert.ok(r.state.total >= 39); assert.strictEqual(r.state.lastError, '');
  const pk = r.packs.find((p) => p.key === 'tiktok#0');
  assert.strictEqual(pk.content, '200 Abonnés + 200 Likes + 200 Vues');
  assert.strictEqual(pk.price, 1.79); assert.strictEqual(pk.cost, 0.36); assert.ok(pk.marginPct > 79 && pk.marginPct < 81);
  assert.strictEqual(r.state.unread, 0);
  assert.ok(store.provider_watch.snapshot && store.provider_watch.snapshot.services['9854'], 'référence gardée pour chaque ID utilisé');
  assert.strictEqual(frozen(), before, 'jamais de commande, de solde ni de mouvement touché');
});

test('prix du fournisseur augmenté : on dit quel ID, quelles qualités, quel pack, et la marge restante', async () => {
  reset2(); const w = watch();
  await w.check({}, 'admin');
  T += 3600000; PROVIDER = providerList([{ id: 9854, set: { rate: '9.5' } }]);
  const r = await w.check({}, 'admin');
  const ch = r.reports[0].changes.find((c) => c.kind === 'rate' && c.id === '9854');
  assert.ok(ch, 'changement de prix détecté');
  assert.strictEqual(ch.severity, 'critical', '9,50 $ de coût contre 8,99 $ de vente = vente à perte');
  assert.ok(/1,1400 \$ → 9,5000 \$/.test(ch.text), ch.text);
  assert.ok(ch.usage.some((u) => u.label === 'TikTok › Abonnés' && u.quality === 'standard' && u.marginPct < 0));
  assert.ok(ch.packs.some((p) => p.key === 'tiktok#0' && p.costBefore === 0.36 && p.costAfter > p.price), 'le pack est touché aussi');
  assert.strictEqual(r.state.unread, 1 + r.reports[0].changes.filter((c) => c.severity !== 'info').length - 1);
  assert.ok(r.problems.some((p) => p.kind === 'loss' && p.id === '9854'), 'le problème reste visible tant que ce n’est pas corrigé');
  // Une baisse de prix n'est qu'une information.
  T += 3600000; PROVIDER = providerList([{ id: 9854, set: { rate: '1.00' } }]);
  const r2x = await w.check({}, 'admin');
  const down = r2x.reports[0].changes.find((c) => c.id === '9854');
  assert.strictEqual(down.severity, 'info'); assert.ok(/baissé/.test(down.title));
  // Même liste qu'avant : rien de nouveau.
  T += 3600000;
  const same = await w.check({}, 'admin');
  assert.strictEqual(same.checked.changes, 0);
});

test('service supprimé, nom changé, quantités et recharge : chaque cas est signalé avec son niveau', async () => {
  reset2(); const w = watch();
  await w.check({}, 'admin');
  T += 3600000;
  PROVIDER = providerList([{ remove: 5760 }, { id: 2560, set: {} }, { id: 5737, set: { name: 'TikTok Likes Mixed Quality' } }, { id: 9742, set: { min: '500', refill: false } }]);
  // 2560 n'est pas utilisé par le catalogue en VIP seulement ? Si : tiktok followers vip est vide (case vide Firestore), donc non surveillé.
  const r = await w.check({}, 'admin');
  const by = {}; r.reports[0].changes.forEach((c) => { by[c.kind + ':' + c.id] = c; });
  assert.strictEqual(by['removed:5760'].severity, 'critical');
  assert.ok(by['removed:5760'].usage.some((u) => u.quality === 'premium'), 'on dit que c’est la qualité Premium qui est touchée');
  assert.strictEqual(by['name:5737'].severity, 'warn'); assert.ok(/Mixed Quality/.test(by['name:5737'].text));
  assert.strictEqual(by['limits:9742'].severity, 'warn', 'le catalogue propose 100 mais le fournisseur exige 500 : conflit');
  assert.strictEqual(by['flags:9742'].severity, 'warn', 'perte de la garantie de recharge');
  assert.ok(r.problems.some((p) => p.kind === 'absent' && p.id === '5760'));
  assert.ok(r.problems.some((p) => p.kind === 'limits' && p.id === '9742'));
  assert.deepStrictEqual(r.checked.counts, { critical: 1, warn: 3, info: 0 });
});

test('alerte WhatsApp / e-mail : seulement pour la tâche automatique, seulement pour du nouveau et du sérieux', async () => {
  reset2(); const w = watch();
  await w.check({}, 'cron');
  assert.strictEqual(notified.length, 0, 'première vérification : rien à signaler');
  T += 3600000; PROVIDER = providerList([{ id: 9854, set: { rate: '1.20' } }]);
  await w.check({}, 'cron');
  assert.strictEqual(notified.length, 0, 'petite hausse sans danger : information seulement');
  T += 3600000; PROVIDER = providerList([{ remove: 9854 }]);
  await w.check({}, 'cron');
  assert.strictEqual(notified.length, 1); assert.ok(/MoreThanPanel a changé/.test(notified[0].message) && /9854/.test(notified[0].message));
  T += 3600000; PROVIDER = providerList([{ remove: 9854 }, { id: 5760, set: { rate: '2.9' } }]);
  await w.check({}, 'admin');
  assert.strictEqual(notified.length, 1, 'une vérification faite à la main n’envoie pas de message');
});

test('échec du fournisseur : l’erreur est gardée et dite, la référence reste intacte', async () => {
  reset2(); let boom = false;
  const w = createProviderWatch({ db: fakeDb, admin: null, ADMIN_UID: ADMIN, catalog, fallbackMap, fetchServices: async () => { if (boom) throw new Error('timeout'); return PROVIDER; }, now: () => T });
  await w.check({}, 'admin');
  const ref = JSON.stringify(store.provider_watch.snapshot);
  boom = true; T += 3600000;
  await assert.rejects(() => w.check({}, 'admin'), /timeout/);
  assert.strictEqual(JSON.stringify(store.provider_watch.snapshot), ref);
  const s = await w.status();
  assert.strictEqual(s.state.lastError, 'timeout');
});

test('aide au choix : recherche dans la liste du fournisseur avec marge par qualité', async () => {
  reset2(); const w = watch();
  const r = await w.search({ platform: 'tiktok', type: 'followers' });
  assert.deepStrictEqual(r.items.map((x) => x.id), ['9854', '5760', '2560'], 'seulement TikTok + abonnés, du moins cher au plus cher');
  assert.ok(r.items[0].margins.standard > 85); assert.deepStrictEqual(r.items[0].usedBy, ['standard']);
  assert.strictEqual(r.items[1].fits, true);
  const likee = await w.search({ platform: 'likee', type: 'followers' });
  assert.deepStrictEqual(likee.items.map((x) => x.id), ['7001', '7002']);
  const byId = await w.search({ platform: 'tiktok', type: 'followers', q: '7003' });
  assert.deepStrictEqual(byId.items.map((x) => x.id), ['7003'], 'une recherche par numéro trouve le service');
  const free = await w.search({ platform: 'tiktok', type: 'views', q: 'seo' });
  assert.deepStrictEqual(free.items.map((x) => x.id), ['9744']);
  PROVIDER = providerList([{ id: 9854, set: { min: '500' } }]); T += 100000;
  const lim = await watch().search({ platform: 'tiktok', type: 'followers' });
  assert.strictEqual(lim.items.find((x) => x.id === '9854').fits, false);
});

test('appliquer un ID : le serveur vérifie, sauvegarde avant, garde les deux autres qualités, journalise', async () => {
  reset2(); const w = watch(); const before = frozen();
  await assert.rejects(() => w.setId({ platform: 'tiktok', type: 'followers', quality: 'vip', serviceId: '2560' }), /Confirmation/);
  await assert.rejects(() => w.setId({ platform: 'tiktok', type: 'followers', quality: 'vip', serviceId: '99999999', confirm: true }), /n’existe pas chez MoreThanPanel/);
  await assert.rejects(() => w.setId({ platform: 'tiktok', type: 'followers', quality: 'gold', serviceId: '2560', confirm: true }), /Qualité inconnue/);
  await assert.rejects(() => w.setId({ platform: 'nope', type: 'followers', quality: 'vip', serviceId: '2560', confirm: true }), /inconnu/);
  assert.strictEqual(store.service_map.tiktok.followers.vip, null, 'rien n’a été écrit après les refus');
  const ok = await w.setId({ platform: 'tiktok', type: 'followers', quality: 'vip', serviceId: '2560', confirm: true });
  assert.deepStrictEqual(store.service_map.tiktok.followers, { standard: 9854, premium: 5760, vip: 2560 });
  assert.strictEqual(ok.applied.from, null); assert.strictEqual(ok.applied.to, '2560'); assert.ok(ok.applied.marginPct > 55);
  assert.strictEqual(snapCalls.length, 1); assert.ok(/Avant ID fournisseur/.test(snapCalls[0].label));
  const audit = Object.values(store.admin_audit || {}).find((a) => a.action === 'provider_set_id');
  assert.ok(audit && /2560/.test(audit.detail));
  // Type jamais enregistré dans Firestore : les valeurs du fichier de secours sont recopiées pour les autres qualités.
  await w.setId({ platform: 'instagram', type: 'likes', quality: 'standard', serviceId: '7003', confirm: true });
  assert.deepStrictEqual(store.service_map.instagram.likes, { standard: 7003, premium: fallbackMap.instagram.likes.premium, vip: fallbackMap.instagram.likes.vip });
  assert.strictEqual(frozen(), before);
});

test('appliquer un ID : refus d’une vente à perte sans accord explicite', async () => {
  reset2(); const w = watch();
  PROVIDER = providerList([{ id: 7002, set: { rate: '50' } }]);
  await assert.rejects(() => w.setId({ platform: 'tiktok', type: 'likes', quality: 'standard', serviceId: '7002', confirm: true }), /perdrait de l’argent/);
  assert.strictEqual(store.service_map.tiktok.likes, undefined);
  const r = await w.setId({ platform: 'tiktok', type: 'likes', quality: 'standard', serviceId: '7002', confirm: true, acceptLoss: true });
  assert.ok(r.warnings.some((x) => /perte/.test(x)));
});

test('vu et pastille : le compteur remonte puis retombe à zéro', async () => {
  reset2(); const w = watch();
  await w.check({}, 'admin'); T += 3600000; PROVIDER = providerList([{ remove: 9854 }]);
  await w.check({}, 'admin');
  let b = await w.badge();
  assert.ok(b.unread >= 1 && b.critical >= 1 && b.missing > 0);
  const a = await w.ack(); assert.strictEqual(a.success, true);
  b = await w.badge(); assert.strictEqual(b.unread, 0);
  assert.ok(Object.values(store.provider_watch_reports).every((x) => x.ack === true));
  assert.ok(b.critical >= 1, 'un problème encore présent reste signalé même après « vu »');
});

test('commandes refusées par le fournisseur : tracées, sauf les refus sans importance', async () => {
  reset2();
  assert.strictEqual(classifyProviderError('Incorrect service ID'), 'service');
  assert.strictEqual(classifyProviderError('Not enough funds on balance'), 'balance');
  assert.strictEqual(classifyProviderError('Quantity less than minimal'), 'quantity');
  assert.strictEqual(classifyProviderError('You have active order with this link'), 'ignore');
  assert.strictEqual(await recordOrderError(fakeDb, { platform: 'tiktok', type: 'followers', quality: 'standard', serviceId: 9854, error: 'You have active order with this link' }), false);
  assert.strictEqual(await recordOrderError(fakeDb, { platform: 'tiktok', type: 'followers', quality: 'standard', serviceId: 9854, error: 'Incorrect service ID' }), true);
  for (let i = 0; i < 25; i++) await recordOrderError(fakeDb, { platform: 'tiktok', type: 'likes', quality: 'vip', serviceId: 5737, error: 'Not enough funds on balance' });
  const s = await watch().status();
  assert.strictEqual(s.orderErrors.length, 12); assert.strictEqual(store.provider_watch.state.orderErrors.length, 20, 'jamais plus de 20 lignes gardées');
  assert.strictEqual(s.state.unreadOrders, 26);
});

test('réservé à l’administrateur et branché aux bons endroits', async () => {
  reset2(); const w = watch();
  await assert.rejects(() => w.op('someone', { op: 'pw_status' }), /réservée/);
  await assert.rejects(() => w.op(ADMIN, { op: 'pw_nope' }), /inconnue/);
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const core = read('api/_lib/payments-core.js');
  assert.match(core, /indexOf\('pw_'\) === 0\) return providerWatch\.op\(ADMIN_UID, body\)/);
  assert.match(core, /pw_\(status\|check\|search\|badge\|ack\)/, 'les lectures ne remplissent pas le journal d’audit, pw_set_id oui');
  assert.doesNotMatch(core, /pw_\([^)]*set_id/);
  assert.match(read('api/mtp-balance.js'), /createProviderWatch/); assert.match(read('api/mtp-balance.js'), /timingSafeEqual/);
  assert.match(read('api/place-smm-order.js'), /recordProviderOrderError\(db/);
  assert.strictEqual(JSON.parse(read('vercel.json')).functions['api/mtp-balance.js'].maxDuration, 60);
  const src = read('api/_lib/provider-watch.js');
  assert.doesNotMatch(src, /collection\('(orders|users|wallet_transactions)'\)/, 'ce module ne touche jamais aux commandes, aux comptes ni à l’argent');
  assert.strictEqual(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length, 12, 'toujours 12 fonctions Vercel');
});
