/* =========================================================
   CENTRE DE MAINTENANCE — Coeurnoh Universe
   Une seule page pour l'administrateur : ce qui a été détecté, réparé, remplacé, mis en quarantaine, et ce qui attend sa décision.
   Tout vient de VRAIES données (liste du fournisseur lue en direct, commandes réelles, journaux du pilote) : aucun chiffre inventé.
   Opérations (admin seulement) :
     sm_maintenance          → le rapport complet
     sm_quarantine_release   → libérer un service suspendu (ou tout : id « * »)
     sm_orders_sync          → relire tout de suite l'état des commandes en cours chez le fournisseur
   Cette page ne change AUCUN prix, AUCUN solde, AUCUNE commande : seules ces deux actions (libérer, relire) existent ici.
   ========================================================= */
'use strict';

const Composite = require('./composite-orders');

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const DAY = 86400000;

const STATUS_KEYS = ['pending', 'processing', 'completed', 'partial', 'refunded', 'pending_review'];

/* Comptage des commandes par état sur une période. */
function summarizeOrders(orders, sinceMs) {
  const out = { total: 0, pending: 0, processing: 0, completed: 0, partial: 0, refunded: 0, pending_review: 0, other: 0 };
  (orders || []).forEach((o) => {
    if (!o || (sinceMs && Date.parse(o.createdAt || 0) < sinceMs)) return;
    out.total++;
    const k = STATUS_KEYS.indexOf(o.status) >= 0 ? o.status : 'other';
    out[k]++;
  });
  return out;
}

/* Vrais bénéfices : seulement les commandes de service dont le coût réel est connu (donné par le fournisseur), en dollars, non remboursées en entier.
   Revenu = prix payé − remboursement partiel éventuel. Les commandes sans coût connu sont comptées à part (jamais devinées). */
function profitOf(orders, sinceMs, nameOf) {
  const out = { orders: 0, revenue: 0, cost: 0, profit: 0, marginPct: null, unknownCost: 0, lossOrders: [], byPlatform: [] };
  const by = {};
  (orders || []).forEach((o) => {
    if (!o || (o.orderKind !== 'service' && !o.mtpServiceId && o.composite !== true)) return;   // services et forfaits/packs envoyés automatiquement (coût = somme des éléments)
    if (sinceMs && Date.parse(o.createdAt || 0) < sinceMs) return;
    if (o.refunded === true || o.status === 'refunded') return;
    if (o.status === 'pending' || o.status === 'pending_review') return;
    const price = Number(o.price) || 0, back = Number(o.partialRefund) || 0, cost = Number(o.mtpCost);
    const usd = !o.mtpCurrency || String(o.mtpCurrency).toUpperCase() === 'USD';
    if (!(typeof o.mtpCost === 'number' && isFinite(cost) && usd)) { out.unknownCost++; return; }
    const rev = r2(price - back), pr = r2(rev - cost);
    out.orders++; out.revenue += rev; out.cost += cost; out.profit += pr;
    const pid = String(o.platformId || o.platform || '?');
    const g = by[pid] || (by[pid] = { id: pid, name: nameOf ? nameOf(pid, o) : pid, orders: 0, revenue: 0, cost: 0, profit: 0 });
    g.orders++; g.revenue += rev; g.cost += cost; g.profit += pr;
    if (pr < -0.005) out.lossOrders.push({ id: o.id || '', label: clip((o.platform || '') + ' — ' + (o.service || ''), 80), price: rev, cost: r2(cost), loss: r2(-pr), at: o.createdAt || '' });
  });
  out.revenue = r2(out.revenue); out.cost = r2(out.cost); out.profit = r2(out.profit);
  out.marginPct = out.revenue > 0 ? Math.round(out.profit / out.revenue * 1000) / 10 : null;
  out.lossOrders.sort((a, b) => b.loss - a.loss); out.lossOrders = out.lossOrders.slice(0, 10);
  out.byPlatform = Object.keys(by).map((k) => { const g = by[k]; return { id: g.id, name: g.name, orders: g.orders, revenue: r2(g.revenue), cost: r2(g.cost), profit: r2(g.profit), marginPct: g.revenue > 0 ? Math.round(g.profit / g.revenue * 1000) / 10 : null }; }).sort((a, b) => b.profit - a.profit);
  return out;
}

/* Forfaits et packs : ce qui est parti automatiquement, ce qui attend l'administrateur (« à la main ») et pourquoi, ce qui est à vérifier élément par élément. */
function compositeSummary(orders, sinceMs, platformName) {
  const out = { auto: 0, manual: 0, review: 0, manualOrders: [], reviewOrders: [], unautomatable: Composite.listManual(platformName) };
  (orders || []).forEach((o) => {
    if (!o || (o.orderKind !== 'bundle' && o.orderKind !== 'package')) return;
    if (sinceMs && Date.parse(o.createdAt || 0) < sinceMs) return;
    if (o.composite === true) {
      out.auto++;
      const bad = (Array.isArray(o.items) ? o.items : []).filter((i) => i && i.state === 'review');
      if (o.status === 'pending_review' || bad.length) { out.review++; if (out.reviewOrders.length < 15) out.reviewOrders.push({ id: o.id || '', platform: clip(o.platform, 40), service: clip(o.service, 80), price: o.price, at: o.createdAt || '', why: clip(bad.map((i) => i.type + ' : ' + (i.note || 'à vérifier')).join(' · ') || o.debugReason, 260) }); }
    } else if (o.composite === false) {
      if (o.status === 'pending' || o.status === 'processing') { out.manual++; if (out.manualOrders.length < 15) out.manualOrders.push({ id: o.id || '', platform: clip(o.platform, 40), service: clip(o.service, 80), price: o.price, at: o.createdAt || '', why: clip(o.manualReason, 220) }); }
    }
  });
  return out;
}

/* Alertes classées : grave (action nécessaire), attention (à regarder), info. Aucune alerte inventée : chacune vient d'un chiffre du rapport. */
function buildAlerts(r) {
  const a = [];
  const add = (level, text, where) => a.push({ level, text, where: where || '' });
  if (!r.api.keyConfigured) add('grave', 'La clé du fournisseur n’est pas configurée sur le serveur : aucune commande de service ne peut partir.', 'Vercel > Settings > Environment Variables (MTP_API_KEY)');
  if (r.api.source !== 'live') add('attention', 'La liste des services du fournisseur n’a pas pu être lue en direct' + (r.api.error ? ' (' + r.api.error + ')' : '') + ' : les vérifications s’appuient sur la dernière lecture connue.', '');
  if (r.api.balance !== null && r.api.lowBalance !== null && r.api.balance < r.api.lowBalance) add('grave', 'Solde MoreThanPanel bas : ' + r2(r.api.balance).toFixed(2) + ' $ (seuil ' + r.api.lowBalance + ' $). Sans fonds, les commandes sont refusées.', 'Recharge ton solde chez MoreThanPanel');
  if (r.quarantine.global) add('grave', 'Toutes les nouvelles commandes de services sont suspendues : ' + (r.quarantine.global.reason || 'fonds insuffisants chez le fournisseur') + '.', 'Libérer ici après avoir rechargé');
  if (r.quarantine.ids.length) add('attention', r.quarantine.ids.length + ' service(s) suspendu(s) après un refus du fournisseur (clients non débités, levée automatique après 1 h).', '');
  const c = r.services.counts;
  if (c.absent) add('grave', c.absent + ' service(s) dont l’ID n’existe plus chez le fournisseur (commandes refusées avant paiement). Le pilote cherche un remplaçant sûr.', 'Services > Pilote auto');
  if (c.loss) add('grave', c.loss + ' service(s) vendus à perte au prix actuel (le fournisseur coûte plus que ton prix). Les nouvelles commandes de ces services sont refusées avant paiement.', 'Services > Tarifs');
  if (c.none) add('attention', c.none + ' service(s) sans ID : indisponibles pour les clients.', 'Services > Pilote auto');
  if (c.mismatch) add('attention', c.mismatch + ' service(s) dont le nom chez le fournisseur ne correspond pas à ta fiche : vérifie avant de vendre.', 'Services');
  if (c.thin) add('info', c.thin + ' service(s) avec une marge fine (moins de 15 %).', 'Services > Tarifs');
  if (r.orders.last30.pending_review) add('attention', r.orders.last30.pending_review + ' commande(s) à vérifier à la main (statut du fournisseur incertain). Rien n’est remboursé automatiquement tant que tu n’as pas vérifié chez le fournisseur.', 'Commandes');
  if (r.profit.lossOrders.length) add('attention', r.profit.lossOrders.length + ' commande(s) passée(s) à perte sur 30 jours (perte totale ' + r2(r.profit.lossOrders.reduce((x, y) => x + y.loss, 0)).toFixed(2) + ' $).', 'Détails ci-dessous');
  if (r.pilot.lastError) add('attention', 'Le dernier passage du pilote automatique a rencontré une erreur : ' + r.pilot.lastError, '');
  if (r.orderSync && r.orderSync.error) add('attention', 'Le dernier suivi des commandes a rencontré une erreur : ' + r.orderSync.error, '');
  if (r.orders.last24h.refunded + r.orders.last24h.partial > 0) add('info', (r.orders.last24h.refunded + r.orders.last24h.partial) + ' commande(s) annulée(s) ou partielles sur 24 h : les clients ont été remboursés automatiquement.', '');
  if (r.composites && r.composites.manual) add('attention', r.composites.manual + ' forfait(s) ou pack(s) à traiter à la main (ils ne peuvent pas partir automatiquement chez le fournisseur). Les clients ont payé : la raison est notée sur chaque commande.', 'Commandes > à traiter à la main');
  if (r.composites && r.composites.review) add('attention', r.composites.review + ' forfait(s)/pack(s) avec un élément à vérifier chez le fournisseur : la part de cet élément n’est jamais remboursée toute seule.', 'Détails ci-dessous');
  if (r.composites && r.composites.unautomatable && r.composites.unautomatable.length) add('info', r.composites.unautomatable.length + ' forfait(s)/pack(s) du catalogue ne peuvent pas être automatisés tels qu’ils sont vendus (quantité sous le minimum du fournisseur ou service sans équivalent). Ils restent à traiter à la main : liste ci-dessous.', 'Catalogue');
  add('info', 'Fournisseur de secours : non branché. Si MoreThanPanel tombe en panne, les nouvelles commandes sont suspendues sans débiter personne ; il faudra l’adresse API et la clé d’un deuxième panneau pour qu’elles basculent.', '');
  const rank = { grave: 0, attention: 1, info: 2 };
  a.sort((x, y) => rank[x.level] - rank[y.level]);
  return a;
}

function createMaintenanceCenter({ db, ADMIN_UID, manager, autoPilot, guard, orderSync, catalog, fetchBalance, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const nameOfPlatform = (pid) => { const p = ((catalog && catalog.PLATFORMS) || []).find((x) => x.id === pid); return p ? p.name : pid; };

  async function report(body) {
    body = body || {};
    const t = clock();
    const [all, pilotStatus, quarantine, guardLog, syncLast] = await Promise.all([
      manager.allSlots({ fresh: body.fresh === true }),
      autoPilot.status().catch(() => ({ state: {}, settings: {} })),
      guard.list().catch(() => ({ global: null, ids: [] })),
      guard.recentLog(25).catch(() => []),
      orderSync.lastRun().catch(() => null)
    ]);
    let balance = null, currency = 'USD', balanceError = '';
    if (fetchBalance) { try { const b = await fetchBalance(); balance = b && typeof b.balance === 'number' ? b.balance : null; currency = (b && b.currency) || 'USD'; } catch (e) { balanceError = clip(e.message, 120); } }
    const pilot = pilotStatus.state || {};
    if (balance === null && pilot.balance && typeof pilot.balance.value === 'number') { balance = pilot.balance.value; }

    const counts = { total: 0, ok: 0, none: 0, absent: 0, loss: 0, thin: 0, mismatch: 0, unchecked: 0 };
    const problems = [];
    all.slots.forEach(({ combo, slot }) => {
      counts.total++;
      counts[slot.status] = (counts[slot.status] || 0) + 1;
      if (['none', 'absent', 'loss', 'mismatch'].indexOf(slot.status) >= 0 && problems.length < 60) {
        problems.push({ platform: combo.platform, platformName: combo.platformName || nameOfPlatform(combo.platform), type: combo.type, label: combo.label, quality: combo.quality, qualityName: combo.qualityName, id: combo.id, status: slot.status, text: slot.statusText, sell1k: combo.sell1k, cost1k: slot.cost1k, marginPct: slot.marginPct, name: slot.name });
      }
    });
    const orders = all.orders.orders || [];
    const orderRows = (all.orders.orders || []);
    const review = orderRows.filter((o) => o.status === 'pending_review').slice(0, 15).map((o) => ({ platform: clip(o.platform, 40), service: clip(o.service, 80), price: o.price, at: o.createdAt || '', why: clip(o.debugReason, 220) }));
    const rep = {
      success: true, at: new Date(t).toISOString(),
      api: {
        keyConfigured: !!process.env.MTP_API_KEY, source: all.view.source, at: all.view.at || null, total: all.view.total || 0, error: clip(all.view.error, 160),
        balance, currency, balanceError, lowBalance: all.settings && typeof all.settings.lowBalance === 'number' ? all.settings.lowBalance : null,
        lastCheckAt: (all.state && all.state.lastCheckAt) || null, lastOkAt: (all.state && all.state.lastOkAt) || null
      },
      services: { counts, problems, quarantined: quarantine.ids.length },
      quarantine: { global: quarantine.global, ids: quarantine.ids },
      repairs: { recent: (pilot.recent || []).slice(0, 30), waiting: (pilot.waiting || []).slice(0, 30), waitingAbsent: (pilot.waiting || []).length, lastRunAt: pilot.lastRunAt || null, lastResult: pilot.lastResult || null },
      pilot: { lastRunAt: pilot.lastRunAt || null, lastOkAt: pilot.lastOkAt || null, lastError: pilot.lastError || '' },
      orders: { last24h: summarizeOrders(orders, t - DAY), last30: summarizeOrders(orders, t - 30 * DAY), review, truncated: !!all.orders.truncated, error: all.orders.error || '' },
      composites: compositeSummary(orders, t - 30 * DAY, nameOfPlatform),
      profit: Object.assign({ days: 30 }, profitOf(orders, t - 30 * DAY, nameOfPlatform)),
      providers: [
        { name: 'MoreThanPanel', role: 'principal', status: !process.env.MTP_API_KEY ? 'clé absente' : all.view.source === 'live' ? 'actif' : 'injoignable', balance, currency },
        { name: 'Fournisseur de secours', role: 'secours', status: 'non branché', note: 'Il faut l’adresse API et la clé d’un deuxième panneau pour activer le basculement automatique.' }
      ],
      guardLog: guardLog.map((g) => ({ at: g.at, kind: g.kind, scope: g.scope || '', note: clip(g.note, 200), serviceId: g.serviceId || '' })),
      orderSync: syncLast,
      settings: all.settings
    };
    rep.alerts = buildAlerts(rep);
    return rep;
  }

  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    body = body || {};
    if (body.op === 'sm_maintenance') return report(body);
    if (body.op === 'sm_quarantine_release') {
      const id = String(body.id == null ? '' : body.id).trim();
      if (!id || (id !== '*' && id !== 'global' && !/^[0-9A-Za-z_-]{1,30}$/.test(id))) throw new Error('Service à libérer invalide.');
      await guard.release(id);
      return { success: true, quarantine: await guard.list() };
    }
    if (body.op === 'sm_orders_sync') {
      const r = await orderSync.syncOrders({ force: true, limit: 100 });
      return Object.assign({ success: true }, r);
    }
    throw new Error('Opération inconnue.');
  }

  return { report, op };
}

module.exports = { createMaintenanceCenter, summarizeOrders, profitOf, buildAlerts, compositeSummary };
