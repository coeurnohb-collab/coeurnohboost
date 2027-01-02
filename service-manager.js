/* =========================================================
   GESTION PAR SERVICE — onglet admin « Services & marges »
   Pour chaque service (plateforme › type › Standard / Premium / VIP) : fournisseur, ID, prix d'achat chez le fournisseur,
   prix de vente chez Coeurnoh, bénéfice et marge calculés, disponibilité, état de synchronisation, historique des changements.
   Ce module ajoute 4 choses au-dessus du Centre des tarifs et de la Surveillance :
   1) Enregistrer un PRIX DE VENTE avec validation (nombre > 0, plafond, perte refusée sauf accord), point de sauvegarde avant,
      relecture après écriture pour vérifier que la base contient bien la valeur, ligne dans le journal.
   2) Tester un ID, vérifier des ID AVANT enregistrement (existe ? nom cohérent ? marge ?) — jamais de remplacement automatique.
   3) Comparer les candidats du fournisseur pour Standard / Premium / VIP (données réelles + historique de tes commandes) et expliquer.
   4) Parcourir toute la liste du fournisseur (recherche, catégories) et suivre les ventes réelles (tableau de rentabilité).
   JAMAIS touché ici : les commandes, les soldes, les transactions. Aucun ID n'est inventé : seuls les ID de la liste réelle du fournisseur
   (API officielle v2 de MoreThanPanel) sont proposés. Tout est réservé à l'administrateur.
   ========================================================= */
'use strict';

const advisor = require('./service-advisor');
const serviceLog = require('./service-log');

const { QUALITIES, QN } = advisor;
const MTP = { name: 'MoreThanPanel', url: 'https://morethanpanel.com/', api: 'https://morethanpanel.com/api/v2' };
const COSTS = 'service_costs';
const SETTINGS = { col: 'app_config', doc: 'service_manager' };
const MAX_PRICE = 1000;           // plafond d'un prix pour 1000 (évite une faute de frappe de plusieurs zéros)
const THIN = 15;                  // marge fine (même seuil que la surveillance)
const DAY = 86400000;
const ORDER_LIMIT = 3000;

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const r4 = (n) => Math.round((Number(n) || 0) * 10000) / 10000;
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const num = (n, d) => (Number(n) || 0).toFixed(d === undefined ? 2 : d).replace('.', ',');
const marginOf = advisor.marginOf;

/* Lit un prix saisi (nombre ou texte avec virgule). Refuse tout ce qui n'est pas un vrai prix : jamais de repli silencieux. */
function parsePrice(raw, label) {
  const t = typeof raw === 'number' ? String(raw) : String(raw == null ? '' : raw).trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) throw new Error('Prix invalide pour ' + label + ' : tape un nombre positif (exemple 8,50).');
  const v = Number(t);
  if (!isFinite(v) || v <= 0) throw new Error('Prix invalide pour ' + label + ' : il doit être supérieur à 0.');
  if (v > MAX_PRICE) throw new Error('Prix trop élevé pour ' + label + ' (' + num(v) + ' $ pour 1000, maximum ' + MAX_PRICE + ' $). Vérifie le nombre de zéros.');
  return r4(v);
}

function createServiceManager({ db, admin, ADMIN_UID, catalog, fallbackMap, providerWatch, takeSnapshot, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const nowIso = () => new Date(clock()).toISOString();

  /* ---------- données de base ---------- */
  const DEFAULT_SETTINGS = { feePct: 0, targetMargin: advisor.DEFAULT_TARGET_MARGIN, autoHeal: true, autoMargin: true, autoFill: false, floorMargin: 10, lowBalance: 5, autoRefund: true, blockLoss: true, marginRules: {} };
  async function readSettings() {
    const rng = (v, a, b, def) => { const x = Number(v); return v !== null && v !== undefined && v !== '' && isFinite(x) && x >= a && x <= b ? x : def; };
    const bool = (v, def) => (v === true || v === false ? v : def);
    try {
      const s = await db.collection(SETTINGS.col).doc(SETTINGS.doc).get();
      const d = s.exists ? s.data() || {} : {};
      const D = DEFAULT_SETTINGS;
      return {
        feePct: rng(d.feePct, 0, 30, D.feePct), targetMargin: rng(d.targetMargin, 5, 90, D.targetMargin),
        autoHeal: bool(d.autoHeal, D.autoHeal), autoMargin: bool(d.autoMargin, D.autoMargin), autoFill: bool(d.autoFill, D.autoFill),
        floorMargin: rng(d.floorMargin, 1, 40, D.floorMargin), lowBalance: rng(d.lowBalance, 0, 1000, D.lowBalance),
        autoRefund: bool(d.autoRefund, D.autoRefund), blockLoss: bool(d.blockLoss, D.blockLoss), marginRules: advisor.readRules(d.marginRules)
      };
    } catch (e) { return Object.assign({}, DEFAULT_SETTINGS); }
  }
  async function readCosts() {
    const out = {};
    try { const s = await db.collection(COSTS).get(); s.forEach((d) => { out[d.id] = d.data() || {}; }); } catch (e) { /* facultatif */ }
    return out;
  }
  async function readOrders(days) {
    const since = new Date(clock() - days * DAY).toISOString();
    let docs = [], truncated = false;
    try {
      const snap = await db.collection('orders').where('createdAt', '>=', since).orderBy('createdAt', 'desc').limit(ORDER_LIMIT + 1).get();
      docs = snap.docs.map((d) => d.data() || {});
      if (docs.length > ORDER_LIMIT) { truncated = true; docs = docs.slice(0, ORDER_LIMIT); }
    } catch (e) { return { orders: [], truncated: false, error: clip(e.message, 120) }; }
    return { orders: docs, truncated, error: '' };
  }

  /* Liste du fournisseur : en direct si possible, sinon la dernière lecture enregistrée (les ID suivis seulement), sinon rien. */
  async function providerView(fresh) {
    try {
      const list = await providerWatch.providerList(!!fresh);
      return { list, source: 'live', at: nowIso(), error: '', total: Object.keys(list).length };
    } catch (e) {
      let rs = null;
      try { rs = await providerWatch.readState(); } catch (e2) { /* pas de dernière lecture */ }
      const sv = rs && rs.snap && rs.snap.services;
      if (sv) {
        const list = {};
        Object.keys(sv).forEach((id) => { list[id] = providerWatch.unpack(id, sv[id]); });
        return { list, source: 'snapshot', at: rs.snap.at || null, error: clip(e.message, 200), total: rs.snap.total || 0 };
      }
      return { list: null, source: 'none', at: null, error: clip(e.message, 200), total: 0 };
    }
  }
  // undefined = on ne sait pas (fournisseur injoignable) ; null = lu et absent ; objet = trouvé.
  // Liste lue en direct : un ID qui n'y figure pas n'existe pas. Dernière lecture enregistrée : seuls les ID suivis y sont, les autres restent « inconnus ».
  const seen = (view, id) => {
    if (!view.list) return undefined;
    if (Object.prototype.hasOwnProperty.call(view.list, id)) return view.list[id] || null;
    return view.source === 'live' ? null : undefined;
  };

  /* ---------- l'état d'une case (plateforme › type › qualité) ---------- */
  function slotOf(combo, ctx) {
    const { view, stats, costs, settings, prevServices } = ctx;
    const id = combo.id, out = {
      id, quality: combo.quality, qualityName: combo.qualityName, sell1k: combo.sell1k, cost1k: null, costSource: null, profit1k: null, marginPct: null, netProfit1k: null,
      status: 'ok', statusText: '', name: '', category: '', pmin: null, pmax: null, limitsOk: true, refill: false, cancel: false, rateChanged: null,
      match: null, history: null, manualCost: null, flags: []
    };
    const manual = costs && costs[combo.platform] && costs[combo.platform][combo.type] && costs[combo.platform][combo.type][combo.quality];
    out.manualCost = typeof manual === 'number' && isFinite(manual) && manual > 0 ? manual : null;
    if (id === null) {
      out.status = 'none'; out.statusText = 'Pas d’ID : la commande est refusée avant paiement (le client voit « service indisponible »).';
      if (out.manualCost !== null) { out.cost1k = out.manualCost; out.costSource = 'manual'; }
    } else {
      const s = seen(view, id);
      if (s === undefined) { out.status = 'unchecked'; out.statusText = view.source === 'none' ? 'Pas encore vérifié : ' + (view.error || 'le fournisseur ne répond pas') + '.' : 'Pas encore vérifié chez le fournisseur.'; }
      else if (s === null) { out.status = 'absent'; out.statusText = 'L’ID ' + id + ' n’existe pas chez MoreThanPanel : les commandes seront refusées (le client est remboursé).'; }
      else {
        out.name = s.name; out.category = s.category; out.pmin = s.min; out.pmax = s.max; out.refill = !!s.refill; out.cancel = !!s.cancel;
        if (s.rate !== null) { out.cost1k = s.rate; out.costSource = view.source === 'live' ? 'live' : 'snapshot'; }
        out.limitsOk = !((s.min !== null && combo.min < s.min) || (s.max !== null && combo.max > s.max));
        if (!out.limitsOk) out.flags.push('limits');
        out.match = advisor.matchInfo(combo.platform, combo.type, s);
        if (out.match.mismatch) out.flags.push('mismatch');
        const prev = prevServices && prevServices[id] && !prevServices[id].x ? prevServices[id].r : undefined;
        if (view.source === 'live' && typeof prev === 'number' && s.rate !== null && Math.abs(prev - s.rate) >= 0.0005) out.rateChanged = { from: prev, to: s.rate };
        out.statusText = 'Disponible chez MoreThanPanel.';
      }
      if (out.cost1k === null && out.manualCost !== null) { out.cost1k = out.manualCost; out.costSource = 'manual'; }
    }
    if (out.cost1k !== null) {
      out.profit1k = r2(combo.sell1k - out.cost1k); out.marginPct = marginOf(combo.sell1k, out.cost1k);
      out.netProfit1k = r2(out.profit1k - combo.sell1k * (settings.feePct || 0) / 100);
      if (out.status === 'ok') {
        if (out.profit1k <= 0) { out.status = 'loss'; out.statusText = 'Vente à perte : le fournisseur coûte ' + num(out.cost1k) + ' $ pour 1000, tu vends ' + num(combo.sell1k) + ' $.'; }
        else if (out.flags.indexOf('mismatch') >= 0) { out.status = 'mismatch'; out.statusText = 'Le nom chez le fournisseur ne semble pas correspondre : « ' + out.name + ' ». ' + out.match.notes.join(' '); }
        else if (out.marginPct < THIN) { out.status = 'thin'; out.statusText = 'Marge fine (' + num(out.marginPct, 1) + ' %).'; }
        else if (!out.limitsOk) { out.statusText = 'Disponible, mais ton catalogue propose des quantités que le fournisseur n’accepte pas.'; }
      }
    } else if (out.status === 'ok' && out.flags.indexOf('mismatch') >= 0) { out.status = 'mismatch'; out.statusText = 'Le nom chez le fournisseur ne semble pas correspondre : « ' + out.name + ' ».'; }
    if (id !== null && stats && stats[String(id)]) {
      const g = stats[String(id)];
      out.history = { orders: g.orders, refunded: g.refunded, refundPct: g.refundPct, risk: g.risk, enough: g.enough, costPer1k: g.costPer1k, realMarginPct: g.realMarginPct, lastAt: g.lastAt || null };
    }
    out.sync = view.source === 'live' ? 'live' : view.source === 'snapshot' ? 'snapshot' : 'never';
    return out;
  }

  /* ---------- toutes les cases du catalogue d'un coup (Centre de maintenance) ---------- */
  async function allSlots(body) {
    body = body || {};
    const cfg = await providerWatch.loadConfig();
    const [view, settings, costs, od, rs] = await Promise.all([providerView(body.fresh === true), readSettings(), readCosts(), readOrders(90), providerWatch.readState().catch(() => ({ state: {}, snap: null }))]);
    const stats = advisor.orderStats(od.orders);
    const prevServices = rs.snap && rs.snap.services ? rs.snap.services : null;
    const ctx = { view, stats, costs, settings, prevServices };
    return { view, settings, orders: od, state: rs.state || {}, slots: cfg.combos.map((c) => ({ combo: c, slot: slotOf(c, ctx) })) };
  }

  /* ---------- vue d'ensemble d'une plateforme ---------- */
  async function overview(body) {
    body = body || {};
    const cfg = await providerWatch.loadConfig();
    const [view, settings, costs, od, rs] = await Promise.all([providerView(body.fresh === true), readSettings(), readCosts(), readOrders(90), providerWatch.readState().catch(() => ({ state: {}, snap: null }))]);
    const stats = advisor.orderStats(od.orders);
    const prevServices = rs.snap && rs.snap.services ? rs.snap.services : null;
    const ctx = { view, stats, costs, settings, prevServices };
    const { PLATFORMS } = catalog;
    const byPlat = {};
    cfg.combos.forEach((c) => { (byPlat[c.platform] = byPlat[c.platform] || []).push(c); });
    const platforms = PLATFORMS.filter((p) => byPlat[p.id]).map((p) => {
      const cnt = { none: 0, absent: 0, loss: 0, mismatch: 0, thin: 0, unchecked: 0 };
      byPlat[p.id].forEach((c) => { const st = slotOf(c, ctx).status; if (cnt[st] !== undefined) cnt[st]++; });
      return { id: p.id, name: p.name, bg: p.bg, dark: !!p.dark, services: new Set(byPlat[p.id].map((c) => c.type)).size, counts: cnt, problems: cnt.none + cnt.absent + cnt.loss + cnt.mismatch };
    });
    const want = clip(body.platform, 30);
    const pid = platforms.some((p) => p.id === want) ? want : (platforms[0] && platforms[0].id);
    const rowsMap = {};
    (byPlat[pid] || []).forEach((c) => {
      const r = rowsMap[c.type] || (rowsMap[c.type] = { type: c.type, label: c.label, min: c.min, max: c.max, qualities: {} });
      r.qualities[c.quality] = slotOf(c, ctx);
    });
    const rows = Object.keys(rowsMap).map((k) => {
      const r = rowsMap[k], q = r.qualities;
      r.sharedId = q.standard.id !== null && q.standard.id === q.premium.id && q.premium.id === q.vip.id;
      return r;
    });
    const st = rs.state || {};
    return {
      success: true, provider: Object.assign({ keyConfigured: !!process.env.MTP_API_KEY }, MTP),
      sync: { source: view.source, at: view.at, error: view.error, total: view.total, lastCheckAt: st.lastCheckAt || null, lastOkAt: st.lastOkAt || null, lastError: st.lastError || '' },
      settings, platforms, platform: pid, rows, history: { days: 90, ordersRead: od.orders.length, truncated: od.truncated, error: od.error }
    };
  }

  /* ---------- enregistrer des prix de vente (un ou plusieurs services d'une plateforme) ---------- */
  /* items = { type: { standard, premium, vip } } (une qualité absente ou vide = inchangée). Tout est validé AVANT d'écrire quoi que ce soit. */
  async function readPlan(platform, items, view) {
    const cfg = await providerWatch.loadConfig();
    const types = Object.keys(items).slice(0, 60);
    if (!types.length) throw new Error('Aucun prix reçu : rien n’a été enregistré.');
    const plan = [];
    for (const type of types) {
      const combos = cfg.combos.filter((c) => c.platform === platform && c.type === type);
      if (!combos.length) throw new Error('Service inconnu dans le catalogue (' + platform + ' / ' + type + ').');
      const input = items[type];
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Aucun prix reçu pour ' + combos[0].label + ' : rien n’a été enregistré.');
      const cur = {}, next = {}, changed = [];
      combos.forEach((c) => { cur[c.quality] = c.sell1k; });
      QUALITIES.forEach((q) => {
        const raw = input[q];
        if (raw === undefined || raw === null || raw === '') { next[q] = cur[q]; return; }
        next[q] = parsePrice(raw, combos[0].label + ' · ' + QN[q]);
        if (Math.abs(next[q] - cur[q]) >= 0.00005) changed.push(q);
      });
      plan.push({ type, combos, label: (combos[0].platformName || platform) + ' › ' + combos[0].label, cur, next, changed });
    }
    const rateOf = (p, q) => { const c = p.combos.find((x) => x.quality === q); const s = c && c.id !== null ? seen(view, c.id) : undefined; return s && s.rate !== null ? s.rate : null; };
    return { plan, rateOf };
  }
  const lineOf = (p, q, rateOf) => {
    const rt = rateOf(p, q), from = p.cur[q], to = p.next[q];
    return { type: p.type, label: p.combos[0].label, quality: q, qualityName: QN[q], from, to, pct: from > 0 ? Math.round((to - from) / from * 1000) / 10 : null, rate: rt, profit1k: rt === null ? null : r2(to - rt), marginPct: rt === null ? null : marginOf(to, rt), loss: rt !== null && to <= rt };
  };

  /* Aperçu AVANT de confirmer : ancien prix, nouveau prix et prix chez le fournisseur, pour chaque changement. N'écrit rien. */
  async function previewPrices(body) {
    body = body || {};
    const platform = clip(body.platform, 30);
    const items = body.items && typeof body.items === 'object' && !Array.isArray(body.items) ? body.items : (body.type && body.prices ? { [clip(body.type, 30)]: body.prices } : null);
    if (!items) throw new Error('Aucun prix reçu.');
    const view = await providerView(false);
    const { plan, rateOf } = await readPlan(platform, items, view);
    const lines = [];
    plan.forEach((p) => p.changed.forEach((q) => lines.push(lineOf(p, q, rateOf))));
    const warnings = [];
    plan.forEach((p) => { if (p.changed.length && (p.next.standard > p.next.premium || p.next.premium > p.next.vip)) warnings.push(p.label + ' : les prix ne montent pas de Standard à Premium puis VIP.'); });
    if (view.source !== 'live') warnings.push(view.source === 'snapshot' ? 'Le fournisseur ne répond pas : le prix affiché vient de la dernière lecture (' + (view.at || '?') + ').' : 'Le fournisseur ne répond pas : son prix n’a pas pu être lu.');
    return { success: true, lines, losses: lines.filter((l) => l.loss).length, unchanged: !lines.length, sync: { source: view.source, at: view.at }, warnings, provider: MTP.name };
  }

  async function applyPrices(opts) {
    const platform = clip(opts.platform, 30), items = opts.items;
    const view = opts.view || await providerView(false);
    const { plan, rateOf } = await readPlan(platform, items, view);
    const changedPlan = plan.filter((p) => p.changed.length);
    if (!changedPlan.length) return { success: true, unchanged: true, applied: [], warnings: [], verified: true, snapshotOk: true, logged: true, services: null };
    // Vente à perte : refusée tant que l'administrateur ne l'a pas explicitement acceptée.
    const warnings = [], losses = [];
    changedPlan.forEach((p) => p.changed.forEach((q) => { const rt = rateOf(p, q); if (rt !== null && p.next[q] <= rt) losses.push(p.label + ' · ' + QN[q] + ' : tu vendrais ' + num(p.next[q]) + ' $ pour 1000 alors que le fournisseur facture ' + num(rt) + ' $'); }));
    if (losses.length) {
      if (opts.acceptLoss !== true) throw new Error('Vente à perte refusée — ' + losses.slice(0, 4).join(' ; ') + (losses.length > 4 ? ' … (+' + (losses.length - 4) + ')' : '') + '. Rien n’a été enregistré.');
      warnings.push('Vente à perte acceptée : ' + losses.slice(0, 4).join(' ; ') + '.');
    }
    changedPlan.forEach((p) => { if (p.next.standard > p.next.premium || p.next.premium > p.next.vip) warnings.push(p.label + ' : les prix ne montent pas de Standard à Premium puis VIP : vérifie que c’est voulu.'); });
    if (view.source !== 'live') warnings.push('Le fournisseur ne répondait pas : la marge n’a pas pu être comparée au prix réel du fournisseur.');
    // Point de sauvegarde avant (si impossible, on le dit mais on n'empêche pas : l'ancien prix reste dans le journal).
    let snapshotOk = true;
    const snapLabel = changedPlan.length === 1 ? 'Avant prix ' + platform + ' › ' + changedPlan[0].type : 'Avant prix ' + platform + ' (' + changedPlan.length + ' services)';
    if (typeof takeSnapshot === 'function') {
      try { await takeSnapshot({ label: (opts.auto ? 'Avant ajustement automatique — ' : '') + snapLabel, kind: 'before_change', dedupeSeconds: 20 }); }
      catch (e) { snapshotOk = false; warnings.push('Point de sauvegarde non créé (' + clip(e.message, 100) + ') : l’ancien prix est gardé dans l’historique du service.'); }
    }
    const ref = db.collection('pricing').doc(platform);
    const docSnap = await ref.get();
    const d0 = docSnap.exists ? docSnap.data() || {} : {};
    const services = Array.isArray(d0.services) ? d0.services.slice() : [];
    changedPlan.forEach((p) => {
      const idx = services.findIndex((x) => x && x.type === p.type);
      const entry = { type: p.type, price: { standard: p.next.standard, premium: p.next.premium, vip: p.next.vip } };
      if (idx >= 0) services[idx] = Object.assign({}, services[idx], entry); else services.push(entry);
    });
    await ref.set({ services }, { merge: true });
    // Relecture : on vérifie que la base contient bien ce qu'on vient d'écrire.
    let verified = false;
    try {
      const back = await ref.get(); const bsv = (back.data() || {}).services || [];
      verified = changedPlan.every((p) => { const bs = bsv.find((x) => x && x.type === p.type); return !!(bs && bs.price && QUALITIES.every((q) => Math.abs(Number(bs.price[q]) - p.next[q]) < 0.00001)); });
    } catch (e) { verified = false; }
    if (!verified) warnings.push('Écriture faite mais la relecture n’a pas confirmé : recharge l’écran pour vérifier le prix.');
    let logged = true;
    const applied = [];
    for (const p of changedPlan) {
      for (const q of p.changed) {
        const rt = rateOf(p, q);
        const ok = await serviceLog.record(db, { field: 'price', platform, type: p.type, quality: q, from: p.cur[q], to: p.next[q], name: p.label, rate: rt, source: opts.source || 'services', note: opts.note || '' }, nowIso(), ADMIN_UID);
        if (!ok) logged = false;
        applied.push({ type: p.type, label: p.combos[0].label, quality: q, qualityName: QN[q], from: p.cur[q], to: p.next[q], rate: rt, profit1k: rt === null ? null : r2(p.next[q] - rt), marginPct: rt === null ? null : marginOf(p.next[q], rt) });
      }
    }
    try { await db.collection('admin_audit').add({ at: nowIso(), adminUid: ADMIN_UID, action: opts.auto ? 'service_price_auto' : 'service_price_set', detail: JSON.stringify({ platform, changes: changedPlan.map((p) => ({ type: p.type, from: p.cur, to: p.next })) }).slice(0, 500) }); } catch (e) { /* journal facultatif */ }
    serviceLog.prune(db, clock());
    return { success: true, unchanged: false, verified, snapshotOk, logged, warnings, services, applied };
  }
  async function savePrices(body) {
    body = body || {};
    if (body.confirm !== true) throw new Error('Confirmation manquante : changer un prix modifie ce que paient les prochains clients.');
    const items = body.items && typeof body.items === 'object' && !Array.isArray(body.items) ? body.items : null;
    if (!items) throw new Error('Aucun prix reçu : rien n’a été enregistré.');
    return applyPrices({ platform: body.platform, items, acceptLoss: body.acceptLoss === true, source: 'services' });
  }
  async function savePrice(body) {
    body = body || {};
    if (body.confirm !== true) throw new Error('Confirmation manquante : changer un prix modifie ce que paient les prochains clients.');
    const type = clip(body.type, 30);
    const input = body.prices && typeof body.prices === 'object' && !Array.isArray(body.prices) ? body.prices : null;
    if (!input) throw new Error('Aucun prix reçu : rien n’a été enregistré.');
    return applyPrices({ platform: body.platform, items: { [type]: input }, acceptLoss: body.acceptLoss === true, source: 'services' });
  }

  /* ---------- coût de référence saisi à la main (seulement utile quand le fournisseur ne donne pas de prix) ---------- */
  async function saveCost(body) {
    body = body || {};
    const platform = clip(body.platform, 30), type = clip(body.type, 30), quality = clip(body.quality, 12);
    if (!QUALITIES.includes(quality)) throw new Error('Qualité inconnue.');
    const cfg = await providerWatch.loadConfig();
    const combo = cfg.combos.find((c) => c.platform === platform && c.type === type && c.quality === quality);
    if (!combo) throw new Error('Service inconnu dans le catalogue (' + platform + ' / ' + type + ').');
    const clear = body.cost === null || body.cost === '' || body.cost === undefined;
    const cost = clear ? null : parsePrice(body.cost, 'le coût');
    const ref = db.collection(COSTS).doc(platform);
    const s = await ref.get();
    const d0 = s.exists ? s.data() || {} : {};
    const before = d0[type] && typeof d0[type][quality] === 'number' ? d0[type][quality] : null;
    const map = Object.assign({}, d0[type] || {}); map[quality] = cost;
    await ref.set({ [type]: map }, { merge: true });
    await serviceLog.record(db, { field: 'cost', platform, type, quality, from: before, to: cost, name: combo.platformName + ' › ' + combo.label, source: 'cout-manuel', note: 'Coût de référence saisi à la main (le prix réel du fournisseur prime quand il est connu).' }, nowIso(), ADMIN_UID);
    return { success: true, platform, type, quality, cost, before };
  }

  async function saveSettings(body) {
    body = body || {};
    const cur = await readSettings(), next = Object.assign({}, cur);
    const pct = (raw, a, b, msg) => { const v = Number(String(raw).replace(',', '.')); if (String(raw).trim() === '' || !isFinite(v) || v < a || v > b) throw new Error(msg); return r2(v); };
    if (body.feePct !== undefined) next.feePct = pct(body.feePct, 0, 30, 'Frais de paiement : tape un pourcentage entre 0 et 30.');
    if (body.targetMargin !== undefined) next.targetMargin = pct(body.targetMargin, 5, 90, 'Marge visée : tape un pourcentage entre 5 et 90.');
    if (body.floorMargin !== undefined) next.floorMargin = pct(body.floorMargin, 1, 40, 'Marge minimale : tape un pourcentage entre 1 et 40.');
    if (body.lowBalance !== undefined) next.lowBalance = pct(body.lowBalance, 0, 1000, 'Solde bas : tape un montant en dollars entre 0 et 1000.');
    ['autoHeal', 'autoMargin', 'autoFill', 'autoRefund', 'blockLoss'].forEach((k) => { if (body[k] !== undefined) { if (body[k] !== true && body[k] !== false) throw new Error('Réglage invalide : ' + k + '.'); next[k] = body[k]; } });
    let rulesList = null;
    if (body.marginRules !== undefined) {
      rulesList = advisor.checkRules(body.marginRules);
      const types = {};
      (catalog.PLATFORMS || []).forEach((p) => { types[p.id] = new Set(((catalog.SERVICE_CATALOG || {})[p.id] || []).map((x) => x.type)); });
      rulesList.forEach((r) => {
        const parts = r.key.split('/');
        if (!types[parts[0]]) throw new Error('Règle « ' + r.key + ' » : réseau inconnu.');
        if (parts[1] && !types[parts[0]].has(parts[1])) throw new Error('Règle « ' + r.key + ' » : service inconnu pour ce réseau.');
      });
      next.marginRules = advisor.readRules(rulesList);
    }
    Object.keys(next.marginRules || {}).forEach((k) => { const r = next.marginRules[k]; if (r.mode === 'pct' && r.value <= next.floorMargin) throw new Error('Règle « ' + k + ' » : la marge (' + num(r.value, 0) + ' %) doit être plus grande que la marge minimale (' + num(next.floorMargin, 0) + ' %).'); });
    if (next.floorMargin >= next.targetMargin) throw new Error('La marge minimale (' + num(next.floorMargin, 0) + ' %) doit être plus petite que la marge visée (' + num(next.targetMargin, 0) + ' %).');
    await db.collection(SETTINGS.col).doc(SETTINGS.doc).set({ feePct: next.feePct, targetMargin: next.targetMargin, autoHeal: next.autoHeal, autoMargin: next.autoMargin, autoFill: next.autoFill, floorMargin: next.floorMargin, lowBalance: next.lowBalance, autoRefund: next.autoRefund, blockLoss: next.blockLoss, marginRules: Object.keys(next.marginRules || {}).map((k) => ({ key: k, mode: next.marginRules[k].mode, value: next.marginRules[k].value })), updatedAt: nowIso() }, { merge: true });
    const txt = (x) => 'frais ' + x.feePct + ' % / marge visée ' + x.targetMargin + ' % / marge minimale ' + x.floorMargin + ' % / ID auto ' + (x.autoHeal ? 'oui' : 'non') + ' / marges auto ' + (x.autoMargin ? 'oui' : 'non') + ' / cases vides auto ' + (x.autoFill ? 'oui' : 'non') + ' / solde bas ' + x.lowBalance + ' $ / remboursement auto ' + (x.autoRefund ? 'oui' : 'non') + ' / refus des ventes à perte ' + (x.blockLoss ? 'oui' : 'non') + ' / règles de marge ' + Object.keys(x.marginRules || {}).map((k) => k + '=' + x.marginRules[k].value + (x.marginRules[k].mode === 'pct' ? '%' : '$')).join(', ');
    await serviceLog.record(db, { field: 'settings', from: txt(cur), to: txt(next), source: 'reglages' }, nowIso(), ADMIN_UID);
    return { success: true, settings: next };
  }

  /* ---------- tester un ID ---------- */
  async function statsForId(id) {
    const out = [];
    const ids = [String(id)]; if (/^\d+$/.test(String(id))) ids.push(Number(id));
    for (const v of ids) {
      try { const s = await db.collection('orders').where('mtpServiceId', '==', v).limit(400).get(); s.forEach((d) => out.push(d.data() || {})); } catch (e) { /* historique facultatif */ }
    }
    return advisor.orderStats(out)[String(id)] || null;
  }
  async function testId(body) {
    body = body || {};
    const sid = clip(body.id, 12), platform = clip(body.platform, 30), type = clip(body.type, 30);
    if (!/^\d{1,9}$/.test(sid)) throw new Error('ID invalide : tape des chiffres seulement (exemple 5760).');
    const view = await providerView(true);
    if (view.source !== 'live') throw new Error('Impossible de lire la liste de MoreThanPanel maintenant (' + (view.error || 'pas de réponse') + '). Le test n’a pas pu être fait.');
    const s = view.list[sid];
    const cfg = await providerWatch.loadConfig();
    const usedBy = (cfg.byId[sid] ? cfg.byId[sid].combos : []).slice(0, 8).map((c) => ({ platform: c.platform, platformName: c.platformName, type: c.type, label: c.label, quality: c.quality, qualityName: c.qualityName }));
    if (!s) return { success: true, exists: false, id: sid, usedBy, message: 'L’ID ' + sid + ' n’existe pas chez MoreThanPanel (liste lue en direct : ' + view.total + ' services). Il ne faut pas l’utiliser.' };
    const combos = cfg.combos.filter((c) => c.platform === platform && c.type === type);
    const margins = combos.map((c) => ({ quality: c.quality, qualityName: c.qualityName, sell1k: c.sell1k, profit1k: s.rate === null ? null : r2(c.sell1k - s.rate), marginPct: s.rate === null ? null : marginOf(c.sell1k, s.rate), loss: s.rate !== null && c.sell1k <= s.rate }));
    const mi = platform && type ? advisor.matchInfo(platform, type, s) : null;
    const hints = advisor.hintsOf(s);
    const g = await statsForId(sid);
    const c0 = combos[0];
    return {
      success: true, exists: true, id: sid, name: s.name, category: s.category, rate: s.rate, min: s.min, max: s.max, refill: s.refill, cancel: s.cancel,
      fits: !c0 ? true : !((s.min !== null && c0.min < s.min) || (s.max !== null && c0.max > s.max)), margins, match: mi, hints: { good: hints.good, bad: hints.bad }, usedBy,
      history: g ? { orders: g.orders, refunded: g.refunded, refundPct: g.refundPct, risk: g.risk, enough: g.enough } : null
    };
  }

  /* ---------- vérifier des ID avant que l'écran « ID fournisseur » les enregistre ---------- */
  async function checkIds(body) {
    body = body || {};
    const platform = clip(body.platform, 30);
    const changes = Array.isArray(body.changes) ? body.changes.slice(0, 60) : [];
    const cfg = await providerWatch.loadConfig();
    const view = await providerView(true);
    const results = [];
    changes.forEach((ch) => {
      const type = clip(ch && ch.type, 30), quality = clip(ch && ch.quality, 12);
      const raw = ch && ch.id;
      const r = { type, quality, id: raw === null || raw === undefined || raw === '' ? null : String(raw), exists: null, name: '', rate: null, sell1k: null, marginPct: null, loss: false, mismatch: false, notes: [], block: false };
      const combo = cfg.combos.find((c) => c.platform === platform && c.type === type && c.quality === quality);
      if (combo) r.sell1k = combo.sell1k;
      if (r.id === null) { r.notes.push('Plus d’ID : les commandes de ce service seront refusées avant paiement.'); results.push(r); return; }
      if (!/^\d{1,9}$/.test(r.id)) { r.block = true; r.exists = false; r.notes.push('ID invalide (chiffres seulement).'); results.push(r); return; }
      if (view.source !== 'live') { r.notes.push('Impossible de vérifier chez MoreThanPanel maintenant.'); results.push(r); return; }
      const s = view.list[r.id];
      if (!s) { r.exists = false; r.block = true; r.notes.push('L’ID ' + r.id + ' n’existe pas chez MoreThanPanel.'); results.push(r); return; }
      r.exists = true; r.name = s.name; r.rate = s.rate;
      if (combo && s.rate !== null) { r.marginPct = marginOf(combo.sell1k, s.rate); r.loss = combo.sell1k <= s.rate; if (r.loss) r.notes.push('Avec cet ID, chaque vente perd de l’argent (coût ' + num(s.rate) + ' $, vendu ' + num(combo.sell1k) + ' $ pour 1000).'); }
      const mi = advisor.matchInfo(platform, type, s);
      if (mi.mismatch) { r.mismatch = true; mi.notes.forEach((n) => r.notes.push(n)); }
      if (combo && ((s.min !== null && combo.min < s.min) || (s.max !== null && combo.max > s.max))) r.notes.push('Ce service accepte ' + s.min + ' à ' + s.max + ', ton catalogue propose ' + combo.min + ' à ' + combo.max + '.');
      results.push(r);
    });
    return { success: true, verified: view.source === 'live', error: view.source === 'live' ? '' : view.error, blocked: results.filter((r) => r.block).length, results };
  }
  async function logIds(body) {
    body = body || {};
    const platform = clip(body.platform, 30);
    const changes = Array.isArray(body.changes) ? body.changes.slice(0, 40) : [];
    let n = 0;
    for (const ch of changes) {
      const ok = await serviceLog.record(db, { field: 'id', platform, type: ch && ch.type, quality: ch && ch.quality, from: ch && ch.from, to: ch && ch.to, name: clip(ch && ch.name, 120), rate: ch && typeof ch.rate === 'number' ? ch.rate : null, source: 'onglet-id' }, nowIso(), ADMIN_UID);
      if (ok) n++;
    }
    return { success: true, logged: n };
  }

  /* ---------- comparer les candidats ---------- */
  function candidatesFor(list, platform, type, q, mustKeep) {
    const pw = (advisor.PLATFORM_WORDS[platform] || (platform ? [platform] : [])).map((w) => w.toLowerCase());
    const tw = (advisor.TYPE_WORDS[type] || (type ? [type] : [])).map((w) => w.toLowerCase());
    const tokens = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    const out = [];
    Object.keys(list).forEach((id) => {
      const s = list[id]; if (!s || s.rate === null) return;
      const hay = ' ' + (s.category + ' ' + s.name).toLowerCase() + ' ';
      const keep = mustKeep.has(id);
      if (!keep) {
        if (pw.length && !pw.some((w) => hay.indexOf(w) >= 0)) return;
        if (tokens.length) { if (!tokens.every((t) => hay.indexOf(t) >= 0)) return; }
        else if (tw.length && !tw.some((w) => hay.indexOf(w) >= 0)) return;
      }
      out.push(s);
    });
    return out;
  }
  async function compare(body) {
    body = body || {};
    const platform = clip(body.platform, 30), type = clip(body.type, 30), q = clip(body.q, 60);
    const cfg = await providerWatch.loadConfig();
    const combos = cfg.combos.filter((c) => c.platform === platform && c.type === type);
    if (!combos.length) throw new Error('Service inconnu dans le catalogue (' + platform + ' / ' + type + ').');
    const view = await providerView(false);
    if (view.source !== 'live') throw new Error('Impossible de lire la liste de MoreThanPanel maintenant (' + (view.error || 'pas de réponse') + ') : la comparaison a besoin des données réelles du fournisseur.');
    const settings = await readSettings();
    const od = await readOrders(90), stats = advisor.orderStats(od.orders);
    const byQ = {}; combos.forEach((c) => { byQ[c.quality] = c; });
    const current = new Set(combos.filter((c) => c.id !== null).map((c) => String(c.id)));
    let cands = candidatesFor(view.list, platform, type, q, current);
    cands.sort((a, b) => a.rate - b.rate);
    const total = cands.length;
    cands = cands.slice(0, 80);
    current.forEach((id) => { const s = view.list[id]; if (s && s.rate !== null && !cands.some((x) => x.id === id)) cands.push(s); });
    const c0 = combos[0];
    const ctxBy = {};
    QUALITIES.forEach((qq) => { ctxBy[qq] = { platform, type, sell1k: byQ[qq] ? byQ[qq].sell1k : 0, catalogMin: c0.min, catalogMax: c0.max, targetMargin: (() => { const rl = advisor.ruleFor(settings.marginRules, platform, type); return rl && rl.mode === 'pct' ? rl.value : settings.targetMargin; })(), statsOf: (id) => stats[String(id)] }; });
    const rows = cands.map((s) => {
      const scores = {}, margins = {}, parts = {};
      let sc0 = null;
      QUALITIES.forEach((qq) => {
        const sc = advisor.scoreCandidate(s, qq, Object.assign({}, ctxBy[qq], { stats: stats[String(s.id)] }));
        scores[qq] = sc.score; margins[qq] = sc.marginPct; if (!sc0) sc0 = sc; parts[qq] = sc.parts;
      });
      const usedBy = QUALITIES.filter((qq) => byQ[qq] && byQ[qq].id !== null && String(byQ[qq].id) === s.id);
      const g = stats[s.id];
      return {
        id: s.id, name: s.name, category: s.category, rate: s.rate, min: s.min, max: s.max, refill: s.refill, cancel: s.cancel, usedBy, scores, margins, parts,
        hints: { good: sc0.hints.good, bad: sc0.hints.bad }, match: { platform: sc0.match.platform, type: sc0.match.type, notes: sc0.match.notes }, fits: sc0.fits,
        history: g ? { orders: g.orders, refundPct: g.refundPct, risk: g.risk, enough: g.enough, realMarginPct: g.realMarginPct } : null
      };
    });
    const recommendation = advisor.recommend(cands, ctxBy);
    return {
      success: true, platform, type, label: c0.label, total, shown: rows.length, rows,
      current: QUALITIES.map((qq) => ({ quality: qq, qualityName: QN[qq], id: byQ[qq] ? byQ[qq].id : null, sell1k: byQ[qq] ? byQ[qq].sell1k : null })),
      recommendation, targetMargin: settings.targetMargin, history: { days: 90, ordersRead: od.orders.length, truncated: od.truncated },
      limits: 'L’API du fournisseur ne donne ni la qualité réelle ni la vitesse mesurée. Le conseil se base sur : le prix et la marge avec TES prix, la recharge (refill) indiquée par l’API, les mots écrits dans le nom du service (annoncés, pas vérifiés) et le taux de remboursement de TES commandes passées avec cet ID. Sans commande passée, la fiabilité reste « non mesurée ».'
    };
  }

  /* ---------- parcourir toute la liste du fournisseur ---------- */
  async function browse(body) {
    body = body || {};
    const view = await providerView(body.fresh === true);
    if (view.source !== 'live') throw new Error('Impossible de lire la liste de MoreThanPanel maintenant (' + (view.error || 'pas de réponse') + ').');
    const q = clip(body.q, 60).toLowerCase(), category = clip(body.category, 100);
    const limit = Math.min(Math.max(parseInt(body.limit, 10) || 30, 5), 60), offset = Math.max(parseInt(body.offset, 10) || 0, 0);
    const sort = body.sort === 'rate' ? 'rate' : 'id';
    const cfg = await providerWatch.loadConfig();
    const tokens = q.split(/\s+/).filter(Boolean);
    let items = Object.keys(view.list).map((id) => view.list[id]).filter(Boolean);
    const catCount = {};
    if (body.categories === true) items.forEach((s) => { catCount[s.category] = (catCount[s.category] || 0) + 1; });
    if (category) items = items.filter((s) => s.category === category);
    if (tokens.length) items = items.filter((s) => { const hay = (s.id + ' ' + s.category + ' ' + s.name).toLowerCase(); return tokens.every((t) => hay.indexOf(t) >= 0); });
    items.sort(sort === 'rate' ? (a, b) => (a.rate === null ? 1e9 : a.rate) - (b.rate === null ? 1e9 : b.rate) : (a, b) => Number(a.id) - Number(b.id));
    const total = items.length;
    const page = items.slice(offset, offset + limit).map((s) => ({
      id: s.id, name: s.name, category: s.category, rate: s.rate, min: s.min, max: s.max, refill: s.refill, cancel: s.cancel,
      usedBy: (cfg.byId[s.id] ? cfg.byId[s.id].combos : []).slice(0, 3).map((c) => ({ platform: c.platform, platformName: c.platformName, type: c.type, label: c.label, quality: c.quality, qualityName: c.qualityName }))
    }));
    const out = { success: true, total, offset, limit, items: page, providerTotal: view.total, at: view.at };
    if (body.categories === true) out.categories = Object.keys(catCount).sort((a, b) => a.localeCompare(b)).slice(0, 400).map((n) => ({ name: n, count: catCount[n] }));
    return out;
  }

  /* ---------- rentabilité réelle des ventes ---------- */
  const tierOf = (q) => { const t = String(q || '').toLowerCase(); return t.indexOf('vip') >= 0 ? 'vip' : t.indexOf('premium') >= 0 ? 'premium' : t.indexOf('standard') >= 0 ? 'standard' : 'autre'; };
  async function stats(body) {
    body = body || {};
    const days = [7, 30, 90].includes(parseInt(body.days, 10)) ? parseInt(body.days, 10) : 30;
    const settings = await readSettings();
    const od = await readOrders(days);
    const groups = {}; let manual = 0, composites = 0;
    const tot = { orders: 0, sales: 0, refunded: 0, revenue: 0, costRevenue: 0, cost: 0, costOrders: 0 };
    od.orders.forEach((o) => {
      if (o.composite === true) { composites++; return; }   // forfait/pack envoyé automatiquement : suivi à part (Centre de maintenance)
      if (o.mtpServiceId === null || o.mtpServiceId === undefined || o.mtpServiceId === '') { manual++; return; }
      const key = [o.platform || '?', o.service || '?', tierOf(o.quality)].join('|');
      const g = groups[key] || (groups[key] = { platform: String(o.platform || '?'), service: String(o.service || '?'), quality: tierOf(o.quality), orders: 0, sales: 0, refunded: 0, qty: 0, revenue: 0, costRevenue: 0, cost: 0, costQty: 0, costOrders: 0 });
      g.orders++; tot.orders++;
      if (o.refunded === true || o.status === 'refunded') { g.refunded++; tot.refunded++; return; }
      g.sales++; tot.sales++;
      const price = Number(o.price) || 0, qty = Number(o.quantity) > 0 ? Number(o.quantity) : 0;
      g.qty += qty; g.revenue += price; tot.revenue += price;
      if (typeof o.mtpCost === 'number' && isFinite(o.mtpCost) && (!o.mtpCurrency || String(o.mtpCurrency).toUpperCase() === 'USD')) {
        g.costRevenue += price; g.cost += o.mtpCost; g.costOrders++; g.costQty += qty; tot.costRevenue += price; tot.cost += o.mtpCost; tot.costOrders++;
      }
    });
    const fee = settings.feePct || 0;
    const rows = Object.keys(groups).map((k) => {
      const g = groups[k], profit = g.costOrders ? r2(g.costRevenue - g.cost) : null;
      return {
        platform: g.platform, service: g.service, quality: g.quality, qualityName: QN[g.quality] || 'Autre', orders: g.orders, sales: g.sales, refunded: g.refunded,
        availabilityPct: g.orders ? Math.round((g.orders - g.refunded) / g.orders * 1000) / 10 : null, qty: g.qty, revenue: r2(g.revenue),
        cost: g.costOrders ? r2(g.cost) : null, costOrders: g.costOrders, profit, marginPct: g.costOrders && g.costRevenue > 0 ? Math.round((g.costRevenue - g.cost) / g.costRevenue * 1000) / 10 : null,
        sellPer1k: g.qty > 0 ? r2(g.revenue / g.qty * 1000) : null, costPer1k: g.costQty > 0 ? r2(g.cost / g.costQty * 1000) : null,
        netProfit: profit === null ? null : r2(profit - g.costRevenue * fee / 100)
      };
    }).sort((a, b) => b.revenue - a.revenue);
    const profit = tot.costOrders ? r2(tot.costRevenue - tot.cost) : null;
    return {
      success: true, days, read: od.orders.length, truncated: od.truncated, error: od.error, manualOrders: manual, compositeOrders: composites, feePct: fee, rows,
      totals: {
        orders: tot.orders, sales: tot.sales, refunded: tot.refunded, availabilityPct: tot.orders ? Math.round((tot.orders - tot.refunded) / tot.orders * 1000) / 10 : null,
        revenue: r2(tot.revenue), cost: tot.costOrders ? r2(tot.cost) : null, costOrders: tot.costOrders, profit, marginPct: tot.costOrders && tot.costRevenue > 0 ? Math.round((tot.costRevenue - tot.cost) / tot.costRevenue * 1000) / 10 : null,
        feeEstimate: fee > 0 ? r2(tot.costRevenue * fee / 100) : null, netProfit: profit === null ? null : r2(profit - tot.costRevenue * fee / 100)
      },
      note: 'Le bénéfice réel n’est calculé que sur les commandes dont le coût fournisseur est connu (' + tot.costOrders + ' sur ' + tot.sales + ' ventes). Les remboursements sont comptés à part. Les frais de paiement ne sont pas enregistrés commande par commande : ' + (fee > 0 ? 'une estimation de ' + fee + ' % est appliquée (réglage de cet écran).' : 'ils ne sont pas déduits tant que tu n’as pas réglé un pourcentage.')
    };
  }

  async function log(body) {
    body = body || {};
    const items = await serviceLog.list(db, { platform: clip(body.platform, 30), type: clip(body.type, 30), field: clip(body.field, 12), limit: body.limit });
    return { success: true, items };
  }

  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    switch (body.op) {
      case 'sm_overview': return overview(body);
      case 'sm_save_price': return savePrice(body);
      case 'sm_save_prices': return savePrices(body);
      case 'sm_preview_prices': return previewPrices(body);
      case 'sm_save_cost': return saveCost(body);
      case 'sm_settings': return saveSettings(body);
      case 'sm_test_id': return testId(body);
      case 'sm_check_ids': return checkIds(body);
      case 'sm_log_ids': return logIds(body);
      case 'sm_compare': return compare(body);
      case 'sm_catalog': return browse(body);
      case 'sm_stats': return stats(body);
      case 'sm_log': return log(body);
      default: throw new Error('Opération inconnue.');
    }
  }
  return { op, overview, allSlots, savePrice, savePrices, previewPrices, applyPrices, saveCost, saveSettings, readSettings, readOrders, readCosts, providerView, candidatesFor, seen, testId, checkIds, logIds, compare, browse, stats, log, parsePrice, slotOf, MTP };
}

module.exports = { createServiceManager, parsePrice, MAX_PRICE, MTP };
