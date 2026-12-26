/* =========================================================
   TABLEAU DE BORD ADMIN — chiffres par période (lecture seule)
   Une seule requête serveur renvoie tout ce que la page « Statistiques » dessine :
   - une courbe par jour (recharges, retraits, argent dépensé par les membres, revenus de la plateforme,
     commandes, nouveaux membres, certificats délivrés) ;
   - les totaux de la période et ceux de la période PRÉCÉDENTE de même durée (pour la variation en %) ;
   - la répartition par service (argent réellement dépensé, remboursements déduits).
   Les chiffres viennent du relevé des mouvements d'argent (wallet_transactions) : jamais de chiffre inventé.
   Cette fonction ne modifie RIEN : aucun solde, aucune commande, aucune configuration.
   Lecture limitée (8 000 mouvements maximum) ; si la limite est atteinte, la réponse le dit (truncated).
   ========================================================= */
'use strict';

const MAX_TX = 8000;
const MAX_DOCS = 4000;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Service auquel appartient un mouvement d'argent. Un type inconnu va dans « Autres » (jamais perdu).
const SERVICES = [
  { id: 'smm', label: 'Réseaux sociaux', spend: ['order_purchase'], refund: ['order_refund'] },
  { id: 'domains', label: 'Domaines', spend: ['site_domain_purchase'], refund: ['site_domain_purchase_rejected_refund'] },
  { id: 'sites', label: 'Sites & Entreprises', spend: ['site_premium', 'business_pro', 'business_campaign', 'site_help'], refund: [] },
  { id: 'academy', label: 'Académie', spend: ['course_enrollment'], refund: [] },
  { id: 'design', label: 'Design & modèles', spend: ['design_template', 'mockup_ai'], refund: ['mockup_ai_refund'] },
  { id: 'shop', label: 'Boutique & livres', spend: ['shop_purchase', 'book_purchase'], refund: [] },
  { id: 'events', label: 'Événements & concours', spend: ['event_ticket', 'contest_entry'], refund: ['event_cancel_refund'] }
];
const TYPE_TO_SERVICE = {};
SERVICES.forEach((s) => { s.spend.forEach((t) => { TYPE_TO_SERVICE[t] = { id: s.id, kind: 'spend' }; }); s.refund.forEach((t) => { TYPE_TO_SERVICE[t] = { id: s.id, kind: 'refund' }; }); });
const NOT_SPENDING = /^(topup_|recharge$|withdrawal_|client_site_|site_transfer|panel_|.*_income|commission_income|shop_sale|event_ticket_cancel)/;

function dayKey(ms, tzMin) { return new Date(ms + tzMin * 60000).toISOString().slice(0, 10); }
function hourKey(ms, tzMin) { return new Date(ms + tzMin * 60000).toISOString().slice(0, 13); }
function toMs(v) { const t = Date.parse(v); return Number.isFinite(t) ? t : NaN; }

function createAdminDash({ db, ADMIN_UID, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();

  async function readSince(col, sinceIso, field, limit, select) {
    let q = db.collection(col).where(field, '>=', sinceIso).orderBy(field, 'desc').limit(limit + 1);
    if (select && typeof q.select === 'function') q = q.select.apply(q, select);
    const snap = await q.get();
    let docs = snap.docs;
    const truncated = docs.length > limit;
    if (truncated) docs = docs.slice(0, limit);
    return { rows: docs.map((d) => d.data() || {}), truncated };
  }

  async function stats(body) {
    body = body || {};
    const today = body.period === 'today';
    const days = today ? 1 : Math.min(Math.max(parseInt(body.days, 10) || 30, 1), 92);
    let tz = parseInt(body.tz, 10); if (!Number.isFinite(tz)) tz = 0; tz = Math.max(-840, Math.min(840, tz));
    const end = clock();
    // « Aujourd'hui » = depuis minuit (heure du téléphone), courbe PAR HEURE, comparée à hier jusqu'à la même heure.
    const start = today ? Math.floor((end + tz * 60000) / 86400000) * 86400000 - tz * 60000 : end - days * 86400000;   // début de la période
    const start0 = start - (today ? 1 : days) * 86400000;   // début de la période précédente (même durée)
    const prevEnd = today ? start0 + (end - start) : start;
    const keyOf = today ? hourKey : dayKey;
    const sinceIso = new Date(start0).toISOString();

    const [tx, orders, users, certs] = await Promise.all([
      readSince('wallet_transactions', sinceIso, 'createdAt', MAX_TX, ['createdAt', 'uid', 'type', 'amount']),
      readSince('orders', sinceIso, 'createdAt', MAX_DOCS, ['createdAt', 'price', 'status']),
      readSince('users', sinceIso, 'createdAt', MAX_DOCS, ['createdAt']),
      readSince('academy_certificates', sinceIso, 'issuedAt', MAX_DOCS, ['issuedAt', 'status'])
    ]);

    // Une case par jour de la période courante (les jours sans activité valent 0 : la courbe reste continue).
    const series = []; const idx = new Map();
    const steps = today ? Math.floor((end - start) / 3600000) + 1 : days;
    for (let i = steps - 1; i >= 0; i--) {
      const key = keyOf(today ? start + (steps - 1 - i) * 3600000 : end - i * 86400000, tz);
      if (idx.has(key)) continue;
      idx.set(key, series.length);
      series.push({ d: key, recharges: 0, withdrawals: 0, spent: 0, revenue: 0, orders: 0, users: 0, certs: 0 });
    }
    const blank = () => ({ recharges: 0, withdrawals: 0, spent: 0, revenue: 0, orders: 0, ordersRevenue: 0, users: 0, certs: 0 });
    const cur = blank(), prev = blank();
    const bySvc = new Map(); SERVICES.concat([{ id: 'other', label: 'Autres' }]).forEach((s) => bySvc.set(s.id, { id: s.id, label: s.label, spent: 0, refunded: 0, count: 0, prevSpent: 0 }));

    const place = (iso, fn) => {
      const t = toMs(iso); if (!Number.isFinite(t) || t > end) return;
      if (t >= start) { const i = idx.get(keyOf(t, tz)); fn(cur, i === undefined ? null : series[i], true); }
      else if (t >= start0 && t < prevEnd) fn(prev, null, false);
    };

    tx.rows.forEach((x) => {
      const type = String(x.type || ''), amt = Number(x.amount) || 0;
      place(x.createdAt, (tot, day, isCur) => {
        if (/^topup_|^recharge$/.test(type)) { tot.recharges += amt; if (day) day.recharges += amt; return; }
        if (type === 'withdrawal_request' || type === 'withdrawal_rejected_refund') { tot.withdrawals -= amt; if (day) day.withdrawals -= amt; return; }
        // Revenus de la plateforme : seulement ce qui arrive sur le compte administrateur au titre d'un revenu ou d'une commission
        // (une reprise de revenu est négative : elle se déduit toute seule).
        if (String(x.uid || '') === ADMIN_UID && /(_income|_income_reversed)$/.test(type)) { tot.revenue += amt; if (day) day.revenue += amt; }
        const m = TYPE_TO_SERVICE[type];
        if (m) {
          const g = bySvc.get(m.id);
          if (m.kind === 'spend' && amt < 0) { tot.spent += -amt; if (day) day.spent += -amt; if (isCur) { g.spent += -amt; g.count++; } else g.prevSpent += -amt; }
          else if (m.kind === 'refund' && amt > 0) { tot.spent -= amt; if (day) day.spent -= amt; if (isCur) g.refunded += amt; else g.prevSpent -= amt; }
        } else if (amt < 0 && !NOT_SPENDING.test(type) && type) {
          const g = bySvc.get('other'); tot.spent += -amt; if (day) day.spent += -amt; if (isCur) { g.spent += -amt; g.count++; } else g.prevSpent += -amt;
        }
      });
    });
    orders.rows.forEach((o) => place(o.createdAt, (tot, day) => {
      tot.orders++; tot.ordersRevenue += Number(o.price) || 0;
      if (day) day.orders++;
    }));
    users.rows.forEach((u) => place(u.createdAt, (tot, day) => { tot.users++; if (day) day.users++; }));
    certs.rows.forEach((c) => { if (c.status === 'revoked') return; place(c.issuedAt, (tot, day) => { tot.certs++; if (day) day.certs++; }); });

    series.forEach((s) => { ['recharges', 'withdrawals', 'spent', 'revenue'].forEach((k) => { s[k] = r2(s[k]); }); });
    const fix = (t) => { ['recharges', 'withdrawals', 'spent', 'revenue', 'ordersRevenue'].forEach((k) => { t[k] = r2(t[k]); }); return t; };
    const services = Array.from(bySvc.values()).map((g) => ({ id: g.id, label: g.label, count: g.count, spent: r2(g.spent), refunded: r2(g.refunded), net: r2(g.spent - g.refunded), prevNet: r2(g.prevSpent) }))
      .filter((g) => g.count > 0 || g.net !== 0 || g.prevNet !== 0).sort((a, b) => b.net - a.net);

    return {
      success: true, days, unit: today ? 'hour' : 'day', tz, since: new Date(start).toISOString(), until: new Date(end).toISOString(),
      truncated: { transactions: tx.truncated, orders: orders.truncated, users: users.truncated, certificates: certs.truncated },
      current: fix(cur), previous: fix(prev), series, services
    };
  }

  return { stats, SERVICES };
}

module.exports = { createAdminDash, SERVICES };
