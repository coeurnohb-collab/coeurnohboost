// Tableau de bord admin : les chiffres par période viennent du relevé réel, la période précédente sert de comparaison.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createAdminDash } = require('../api/_lib/dash-stats');

const ADMIN = 'ADMIN_UID_X';
const NOW = Date.parse('2026-12-20T12:00:00.000Z');
const iso = (daysAgo, hour) => new Date(NOW - daysAgo * 86400000 + (hour || 0) * 3600000).toISOString();

function makeDb(data) {
  return {
    collection(name) {
      const mk = (filters, order, lim, sel) => ({
        where(f, op, v) { return mk(filters.concat([[f, op, v]]), order, lim, sel); },
        orderBy(f, dir) { return mk(filters, [f, dir], lim, sel); },
        limit(n) { return mk(filters, order, n, sel); },
        select(...f) { return mk(filters, order, lim, f); },
        async get() {
          let rows = (data[name] || []).filter((r) => filters.every(([f, op, v]) => op === '>=' && r[f] !== undefined && String(r[f]) >= String(v)));
          if (order) rows = rows.slice().sort((a, b) => (String(a[order[0]]) < String(b[order[0]]) ? 1 : -1) * (order[1] === 'desc' ? 1 : -1));
          if (lim) rows = rows.slice(0, lim);
          return { docs: rows.map((r, i) => ({ id: 'd' + i, data: () => Object.assign({}, r) })) };
        }
      });
      return mk([], null, null, null);
    }
  };
}
const dash = (data) => createAdminDash({ db: makeDb(data), ADMIN_UID: ADMIN, now: () => NOW });

test('tableau de bord : totaux, courbe par jour, comparaison avec la période précédente', async () => {
  const d = dash({
    wallet_transactions: [
      { uid: 'u1', type: 'topup_mobile_money', amount: 100, createdAt: iso(1) },
      { uid: 'u1', type: 'topup_crypto', amount: 50, createdAt: iso(2) },
      { uid: 'u1', type: 'order_purchase', amount: -30, createdAt: iso(1) },
      { uid: ADMIN, type: 'order_income', amount: 30, createdAt: iso(1) },
      { uid: 'u1', type: 'order_refund', amount: 10, createdAt: iso(1) },
      { uid: 'u1', type: 'course_enrollment', amount: -5, createdAt: iso(3) },
      { uid: ADMIN, type: 'course_income', amount: 5, createdAt: iso(3) },
      { uid: 'u2', type: 'withdrawal_request', amount: -20, createdAt: iso(2) },
      { uid: 'u2', type: 'withdrawal_rejected_refund', amount: 5, createdAt: iso(2) },
      { uid: 'u1', type: 'order_purchase', amount: -12, createdAt: iso(10) },   // période précédente (7 j) : hors période
      { uid: 'u1', type: 'topup_crypto', amount: 40, createdAt: iso(10) },
      { uid: 'u1', type: 'topup_crypto', amount: 999, createdAt: iso(40) }      // trop ancien : ignoré
    ],
    orders: [{ createdAt: iso(1), price: 30, status: 'completed' }, { createdAt: iso(2), price: 6, status: 'pending' }, { createdAt: iso(9), price: 4, status: 'completed' }],
    users: [{ createdAt: iso(1) }, { createdAt: iso(1) }, { createdAt: iso(5) }, { createdAt: iso(12) }],
    academy_certificates: [{ issuedAt: iso(2), status: 'issued' }, { issuedAt: iso(2), status: 'revoked' }, { issuedAt: iso(11), status: 'issued' }]
  });
  const r = await d.stats({ days: 7, tz: 0 });
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.days, 7);
  assert.strictEqual(r.series.length, 7, 'une case par jour');
  assert.strictEqual(r.current.recharges, 150);
  assert.strictEqual(r.current.withdrawals, 15, 'retrait 20 moins 5 remboursés');
  assert.strictEqual(r.current.spent, 25, '30 + 5 dépensés, 10 remboursés');
  assert.strictEqual(r.current.revenue, 35, 'revenus du compte administrateur seulement');
  assert.strictEqual(r.current.orders, 2); assert.strictEqual(r.current.ordersRevenue, 36);
  assert.strictEqual(r.current.users, 3); assert.strictEqual(r.current.certs, 1, 'un certificat annulé ne compte pas');
  assert.strictEqual(r.previous.recharges, 40); assert.strictEqual(r.previous.spent, 12);
  assert.strictEqual(r.previous.orders, 1); assert.strictEqual(r.previous.users, 1); assert.strictEqual(r.previous.certs, 1);
  // La somme de la courbe égale le total (rien perdu, rien compté deux fois).
  const sum = (k) => Math.round(r.series.reduce((t, s) => t + s[k], 0) * 100) / 100;
  ['recharges', 'withdrawals', 'spent', 'revenue', 'orders', 'users', 'certs'].forEach((k) => assert.strictEqual(sum(k), r.current[k], k));
  const smm = r.services.find((s) => s.id === 'smm'), acad = r.services.find((s) => s.id === 'academy');
  assert.deepStrictEqual([smm.spent, smm.refunded, smm.net, smm.prevNet], [30, 10, 20, 12]);
  assert.strictEqual(acad.net, 5);
  assert.deepStrictEqual(r.truncated, { transactions: false, orders: false, users: false, certificates: false });
});

test('tableau de bord : jour local (fuseau), type inconnu rangé dans « Autres », durée bornée, lecture seule', async () => {
  const d = dash({
    wallet_transactions: [
      { uid: 'u1', type: 'nouveau_service', amount: -7, createdAt: iso(0, -1) },
      { uid: 'u1', type: 'client_site_transfer', amount: -9, createdAt: iso(0, -1) }  // transfert interne : pas une dépense
    ]
  });
  const r = await d.stats({ days: 100000, tz: 180 });
  assert.strictEqual(r.days, 92, 'durée bornée à 92 jours');
  assert.strictEqual(r.series.length, 92);
  assert.strictEqual(r.series[r.series.length - 1].d, '2026-12-20', 'dernier jour = jour local (UTC+3)');
  assert.strictEqual(r.current.spent, 7);
  assert.deepStrictEqual(r.services.map((s) => [s.id, s.net]), [['other', 7]]);
  const r2 = await d.stats({ days: 'abc', tz: 99999 });
  assert.strictEqual(r2.days, 30); assert.strictEqual(r2.tz, 840, 'fuseau borné');
});

test('tableau de bord : « Aujourd\'hui » = depuis minuit, courbe par heure, comparée à hier jusqu\'à la même heure', async () => {
  // NOW = 12:00 UTC ; fuseau UTC+3 → il est 15:00 chez l'admin, minuit local = 21:00 UTC la veille.
  const at = (h, d) => new Date(Date.parse('2026-12-19T21:00:00.000Z') + ((d || 0) * 24 + h) * 3600000).toISOString();
  const r = await dash({
    wallet_transactions: [
      { uid: 'u1', type: 'order_purchase', amount: -8, createdAt: at(2) },      // aujourd'hui 02:00 local
      { uid: 'u1', type: 'order_purchase', amount: -4, createdAt: at(9) },      // aujourd'hui 09:00 local
      { uid: 'u1', type: 'order_purchase', amount: -50, createdAt: at(16) },    // 16:00 local : dans le futur → ignoré
      { uid: 'u1', type: 'order_purchase', amount: -6, createdAt: at(3, -1) },  // hier 03:00 local (avant 15:00) : comparaison
      { uid: 'u1', type: 'order_purchase', amount: -99, createdAt: at(20, -1) } // hier 20:00 local (après 15:00) : pas comparé
    ]
  }).stats({ period: 'today', tz: 180 });
  assert.strictEqual(r.unit, 'hour'); assert.strictEqual(r.days, 1);
  assert.strictEqual(r.series.length, 16, 'de 00:00 à 15:00 locales');
  assert.strictEqual(r.series[0].d, '2026-12-20T00'); assert.strictEqual(r.series[15].d, '2026-12-20T15');
  assert.strictEqual(r.current.spent, 12);
  assert.strictEqual(r.previous.spent, 6);
  assert.strictEqual(r.series[2].spent, 8); assert.strictEqual(r.series[9].spent, 4);
});

test('tableau de bord : la limite de lecture est signalée', async () => {
  const many = []; for (let i = 0; i < 4005; i++) many.push({ createdAt: iso(1) });
  const r = await dash({ orders: many }).stats({ days: 7 });
  assert.strictEqual(r.truncated.orders, true);
  assert.strictEqual(r.truncated.users, false);
});

test('tableau de bord : branché au serveur (réservé admin, lecture seule), au plus 12 fonctions api', () => {
  const core = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'payments-core.js'), 'utf8');
  assert.match(core, /op === 'dash_stats'\) return adminDash\.stats\(body\)/);
  assert.match(core, /if \(action === 'admin_manage'\) \{\s*\n\s*if \(uid !== ADMIN_UID\) throw/, 'admin_manage reste réservé à l’administrateur');
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'dash-stats.js'), 'utf8');
  assert.ok(!/\.(update|delete|add)\(|runTransaction|\.doc\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'aucune écriture dans le tableau de bord');
  assert.ok(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length <= 12);
});
