// Gestion des utilisateurs (admin) : recherche, fiche, suspension réelle, ajustement de solde — chaque action sensible laisse une trace.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createUserAdmin } = require('../api/_lib/user-admin');
const { buildWalletTxEntry } = require('../api/_lib/wallet-ledger');

const ADMIN = 'ADMINUID000000000000000000';
const U1 = 'USER1AAAAAAAAAAAAAAAAAAAAAAA', U2 = 'USER2BBBBBBBBBBBBBBBBBBBBBBB';
const store = {}; let n = 0; const pushes = []; const authCalls = [];
const col = (c) => (store[c] = store[c] || {});
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
function ref(c, id) {
  return {
    _c: c, _id: id, id,
    get: async () => ({ exists: col(c)[id] !== undefined, id, data: () => clone(col(c)[id]) }),
    set: async (d, o) => { col(c)[id] = o && o.merge ? Object.assign({}, col(c)[id], clone(d)) : clone(d); },
    update: async (u) => { if (!col(c)[id]) throw new Error('NOT_FOUND'); Object.assign(col(c)[id], clone(u)); }
  };
}
const db = {
  collection(name) {
    const mk = (f, lim) => ({
      where(a, op, v) { return mk(f.concat([[a, op, v]]), lim); }, limit(x) { return mk(f, x); },
      async get() {
        let ids = Object.keys(col(name)).filter((id) => f.every(([a, op, v]) => { const x = col(name)[id][a]; if (x === undefined) return false; return op === '==' ? x === v : op === '>=' ? String(x) >= String(v) : String(x) <= String(v); }));
        if (lim) ids = ids.slice(0, lim);
        return { docs: ids.map((id) => ({ id, data: () => clone(col(name)[id]) })) };
      }
    });
    return Object.assign(mk([], null), { doc: (id) => ref(name, id || 'a' + (++n)), add: async (d) => { const id = 'a' + (++n); col(name)[id] = clone(d); return ref(name, id); } });
  },
  async runTransaction(fn) {
    const writes = []; let wrote = false;
    const t = { get: async (r) => { if (wrote) throw new Error('lectures avant écritures'); return r.get(); }, update: (r, u) => { wrote = true; writes.push(() => r.update(u)); }, set: (r, d) => { wrote = true; writes.push(() => r.set(d)); } };
    const out = await fn(t); for (const w of writes) await w(); return out;
  }
};
const authUsers = {};
const admin = {
  auth: () => ({
    getUserByEmail: async (e) => { const u = Object.values(authUsers).find((x) => x.email === e); if (!u) throw new Error('not found'); return u; },
    getUser: async (uid) => { if (!authUsers[uid]) throw new Error('not found'); return authUsers[uid]; },
    updateUser: async (uid, p) => { authCalls.push(['update', uid, p]); Object.assign(authUsers[uid], p); },
    revokeRefreshTokens: async (uid) => { authCalls.push(['revoke', uid]); }
  })
};
const mk = () => createUserAdmin({ db, admin, ADMIN_UID: ADMIN, buildWalletTxEntry, push: async (u, t, b) => { pushes.push([u, t, b]); }, typeLabels: { order_purchase: 'Commande réseaux sociaux' }, now: () => Date.parse('2026-12-20T10:00:00.000Z') });
const reset = () => {
  Object.keys(store).forEach((k) => delete store[k]); pushes.length = 0; authCalls.length = 0; Object.keys(authUsers).forEach((k) => delete authUsers[k]);
  store.users = { [U1]: { name: 'Marie Kabila', email: 'marie@example.com', balance: 10, country: 'CD', createdAt: '2026-11-01T00:00:00.000Z' }, [U2]: { name: 'Marc Tshala', username: 'marc', email: 'marc@example.com', phone: '+243900000001', balance: 0 }, [ADMIN]: { name: 'Admin', balance: 500 } };
  authUsers[U1] = { uid: U1, email: 'marie@example.com', disabled: false, metadata: { lastSignInTime: 'x' }, providerData: [{ providerId: 'password' }] };
  authUsers[U2] = { uid: U2, email: 'marc@example.com', disabled: false, metadata: {}, providerData: [] };
  store.wallet_transactions = { w1: { uid: U1, type: 'order_purchase', amount: -9, balanceAfter: 10, createdAt: '2026-12-01T00:00:00.000Z', description: 'Commande' }, w2: { uid: U1, type: 'topup_crypto', amount: 19, balanceAfter: 19, createdAt: '2026-11-30T00:00:00.000Z' } };
  store.orders = { o1: { uid: U1, price: 9, status: 'completed', createdAt: '2026-12-01T00:00:00.000Z', platform: 'TikTok', service: 'Abonnés', quantity: 100 }, o2: { uid: U1, price: 4, status: 'refunded', createdAt: '2026-12-02T00:00:00.000Z' } };
  store.academy_certificates = { p_1: { studentUid: U1 } };
};

test('recherche : par nom (début), e-mail exact, identifiant, téléphone ; au moins 2 caractères', async () => {
  reset(); const a = mk();
  assert.deepStrictEqual((await a.op(ADMIN, { op: 'ua_search', q: 'Marie' })).items.map((x) => x.uid), [U1]);
  assert.deepStrictEqual((await a.op(ADMIN, { op: 'ua_search', q: 'marie' })).items.map((x) => x.uid), [U1], 'minuscules acceptées (début de nom)');
  assert.deepStrictEqual((await a.op(ADMIN, { op: 'ua_search', q: 'marc@example.com' })).items.map((x) => x.uid), [U2]);
  assert.deepStrictEqual((await a.op(ADMIN, { op: 'ua_search', q: U1 })).items.map((x) => x.uid), [U1]);
  assert.deepStrictEqual((await a.op(ADMIN, { op: 'ua_search', q: '+243900000001' })).items.map((x) => x.uid), [U2]);
  assert.deepStrictEqual((await a.op(ADMIN, { op: 'ua_search', q: 'mar' })).items.map((x) => x.uid).sort(), [U1, U2].sort(), 'Marie et Marc');
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_search', q: 'a' }), /au moins 2/);
  assert.rejects(() => a.op('intrus', { op: 'ua_search', q: 'Marie' }), /réservée à l’administrateur/);
});

test('fiche : profil, connexion, relevé, commandes (remboursée non comptée), certificats', async () => {
  reset(); const a = mk();
  const d = await a.op(ADMIN, { op: 'ua_detail', uid: U1 });
  assert.strictEqual(d.profile.name, 'Marie Kabila'); assert.strictEqual(d.profile.balance, 10);
  assert.strictEqual(d.account.disabled, false); assert.deepStrictEqual(d.account.providers, ['password']);
  assert.strictEqual(d.wallet[0].type, 'order_purchase', 'le plus récent d’abord'); assert.strictEqual(d.wallet[0].label, 'Commande réseaux sociaux');
  assert.strictEqual(d.orders.count, 2); assert.strictEqual(d.orders.spent, 9, 'la commande remboursée n’est pas comptée');
  assert.strictEqual(d.certificates, 1);
  assert.ok(!('password' in d.profile) && !('token' in d.profile));
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_detail', uid: 'x' }), /invalide/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_detail', uid: 'INCONNU_INCONNU_INCONNU' }), /introuvable/);
});

test('suspension : raison + confirmation exigées, connexion désactivée et sessions révoquées, journal, rétablissement', async () => {
  reset(); const a = mk();
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_suspend', uid: U1, reason: 'fraude' }), /Confirmation manquante/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_suspend', uid: U1, confirm: true, reason: 'x' }), /raison/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_suspend', uid: ADMIN, confirm: true, reason: 'test test' }), /administrateur ne peut pas/);
  assert.strictEqual(authUsers[U1].disabled, false, 'rien n’a bougé après les refus');
  const r = await a.op(ADMIN, { op: 'ua_suspend', uid: U1, confirm: true, reason: 'Paiement frauduleux signalé' });
  assert.strictEqual(r.suspended, true); assert.strictEqual(r.flagSaved, true);
  assert.strictEqual(authUsers[U1].disabled, true, 'compte Firebase désactivé : le serveur refuse ses jetons');
  assert.deepStrictEqual(authCalls.map((c) => c[0]), ['update', 'revoke']);
  assert.strictEqual(store.users[U1].suspended, true); assert.strictEqual(store.users[U1].suspendedReason, 'Paiement frauduleux signalé');
  assert.strictEqual(store.users[U1].balance, 10, 'le solde n’est pas touché par une suspension');
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_suspend', uid: U1, confirm: true, reason: 'encore' }), /déjà suspendu/);
  const d = await a.op(ADMIN, { op: 'ua_detail', uid: U1 });
  assert.strictEqual(d.profile.suspended, true); assert.strictEqual(d.account.disabled, true);
  assert.strictEqual(d.log[0].action, 'user_suspend'); assert.match(d.log[0].detail, /frauduleux/);
  const u = await a.op(ADMIN, { op: 'ua_unsuspend', uid: U1, confirm: true, reason: 'Vérifié, tout est en ordre' });
  assert.strictEqual(u.suspended, false); assert.strictEqual(authUsers[U1].disabled, false); assert.strictEqual(store.users[U1].suspended, false);
  assert.ok(pushes.some((p) => p[0] === U1 && /rétabli/.test(p[1])), 'la personne est prévenue du rétablissement');
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_unsuspend', uid: U1, confirm: true, reason: 'encore une fois' }), /n’est pas suspendu/);
});

test('ajustement de solde : plafonné, jamais négatif, une transaction (solde + relevé), journal avant → après, personne prévenue', async () => {
  reset(); const a = mk();
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: 5, reason: 'bonus' }), /Confirmation manquante/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: 5, confirm: true, reason: '' }), /raison/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: 0, confirm: true, reason: 'zéro' }), /Montant invalide/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: 501, confirm: true, reason: 'trop gros' }), /Maximum 500/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: -10.01, confirm: true, reason: 'trop retiré' }), /négatif/);
  await assert.rejects(() => a.op(ADMIN, { op: 'ua_adjust', uid: ADMIN, amount: 5, confirm: true, reason: 'moi-même' }), /ne s’ajuste pas/);
  assert.strictEqual(store.users[U1].balance, 10); assert.strictEqual(Object.keys(store.wallet_transactions).length, 2, 'les refus ne laissent aucune trace d’argent');
  const r = await a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: 7.5, confirm: true, reason: 'Geste commercial (retard)' });
  assert.deepStrictEqual([r.before, r.after], [10, 17.5]);
  assert.strictEqual(store.users[U1].balance, 17.5);
  const tx = Object.values(store.wallet_transactions).find((x) => x.type === 'admin_adjustment');
  assert.strictEqual(tx.amount, 7.5); assert.strictEqual(tx.balanceAfter, 17.5); assert.match(tx.description, /Geste commercial/);
  const log = Object.values(store.admin_audit).find((x) => x.action === 'user_balance_adjust');
  assert.strictEqual(log.target, U1); assert.strictEqual(log.kind, 'user_admin'); assert.match(log.detail, /"before":10/); assert.match(log.detail, /"after":17.5/);
  assert.ok(pushes.some((p) => p[0] === U1 && /crédité/.test(p[1])));
  const m = await a.op(ADMIN, { op: 'ua_adjust', uid: U1, amount: -17.5, confirm: true, reason: 'Correction après erreur' });
  assert.strictEqual(m.after, 0); assert.strictEqual(store.users[U1].balance, 0);
  const g = await a.op(ADMIN, { op: 'ua_log', uid: U1 });
  assert.deepStrictEqual(g.items.map((x) => x.action), ['user_balance_adjust', 'user_balance_adjust']);
  const all = await a.op(ADMIN, { op: 'ua_log' });
  assert.strictEqual(all.items.length, 2);
});

test('branché au serveur : réservé admin, libellé du relevé, ne touche à aucune autre donnée, au plus 12 fonctions api', () => {
  const core = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'payments-core.js'), 'utf8');
  assert.match(core, /indexOf\('ua_'\) === 0\) return userAdmin\.op\(ADMIN_UID, body\)/);
  assert.match(core, /if \(action === 'admin_manage'\) \{\s*\n\s*if \(uid !== ADMIN_UID\) throw/);
  assert.match(core, /admin_adjustment: 'Ajustement de solde par l’administrateur'/);
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'user-admin.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\.delete\(|deleteUser\(/.test(src), 'rien n’est jamais supprimé');
  assert.ok(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length <= 12);
});
