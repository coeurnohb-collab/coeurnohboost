/* =========================================================
   SURVEILLANCE EN DIRECT DE MORETHANPANEL — page Automatisation de l'admin
   Rôle : éviter les erreurs d'ID et protéger les clients quand le fournisseur change.
   1) ID manquants : la liste précise des services / qualités (Standard, Premium, VIP) qui n'ont pas d'ID fournisseur.
   2) Vérification en direct : on lit la liste des services de MoreThanPanel, on la compare avec la dernière vérification,
      et on dit CE QUI A CHANGÉ pour chaque ID utilisé : prix fournisseur, service supprimé, nom changé, quantités min/max,
      recharge (refill). Chaque changement indique quels services / qualités et quels packs sont touchés, et la marge qui reste.
   3) Aide au choix : chercher dans la liste du fournisseur les services qui correspondent (plateforme + type), avec prix,
      min/max, refill et marge estimée pour chaque qualité, puis appliquer l'ID en un geste (le serveur vérifie que l'ID existe).
   4) Commandes refusées par le fournisseur (service introuvable, solde, quantité…) : gardées pour que rien ne passe inaperçu.
   JAMAIS touché ici : les commandes, les soldes, les prix de vente. Seule écriture sur la configuration : l'ID d'une case
   (service_map), précédée d'un point de sauvegarde automatique (Centre des tarifs) et d'une ligne dans le journal d'audit.
   Tout est réservé à l'administrateur (contrôle fait par payments-core avant d'arriver ici).
   ========================================================= */
'use strict';

const { fetchTimeout } = require('./net');

const COL = 'provider_watch';                 // documents : state, snapshot, ids
const REPORTS = 'provider_watch_reports';
const MTP_URL = 'https://morethanpanel.com/api/v2';
const QUALITIES = ['standard', 'premium', 'vip'];
const QN = { standard: 'Standard', premium: 'Premium', vip: 'VIP' };
const THIN_MARGIN = 15;                       // en dessous de ce pourcentage, la marge est jugée trop fine
const KEEP_DAYS = 120;
const MIN_PROVIDER_LIST = 20;                 // une liste plus courte est jugée anormale (évite les fausses alertes « supprimé »)

const { PLATFORM_WORDS, TYPE_WORDS, matchInfo } = require('./service-advisor');
const serviceLog = require('./service-log');

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = () => new Date().toISOString();
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const num = (n, d) => (Number(n) || 0).toFixed(d === undefined ? 2 : d).replace('.', ',');
const truthy = (v) => v === true || v === 1 || v === '1' || /^(true|yes)$/i.test(String(v || ''));
const SEV = { critical: 0, warn: 1, info: 2 };

/* Classe une réponse d'erreur du fournisseur pour savoir si elle doit alerter l'administrateur. */
function classifyProviderError(msg) {
  const m = String(msg || '').toLowerCase();
  if (/active order|same link|wait until|already|in progress/.test(m)) return 'ignore';
  if (/balance|fund|credit|insufficient/.test(m)) return 'balance';
  if (/service/.test(m) && /(not|incorrect|invalid|disabled|exist|unavailable|found|inactive)/.test(m)) return 'service';
  if (/quantity|minimum|maximum|\bmin\b|\bmax\b/.test(m)) return 'quantity';
  if (/link|url/.test(m)) return 'link';
  return 'other';
}

/* Gardé par place-smm-order.js quand le fournisseur refuse une commande : trace légère, jamais bloquante. */
async function recordOrderError(db, info) {
  const kind = classifyProviderError(info && info.error);
  if (kind === 'ignore') return false;
  const ref = db.collection(COL).doc('state');
  const snap = await ref.get();
  const st = snap.exists ? snap.data() || {} : {};
  const list = Array.isArray(st.orderErrors) ? st.orderErrors.slice(0, 19) : [];
  list.unshift({ at: iso(), platform: clip(info.platform, 40), type: clip(info.type, 40), quality: clip(info.quality, 20), serviceId: info.serviceId == null ? null : String(info.serviceId).slice(0, 12), kind, error: clip(info.error, 200) });
  const patch = { orderErrors: list };
  if (kind === 'service' || kind === 'balance' || kind === 'quantity') patch.unreadOrders = (Number(st.unreadOrders) || 0) + 1;
  await ref.set(patch, { merge: true });
  return true;
}

function createProviderWatch({ db, admin, ADMIN_UID, catalog, fallbackMap, fetchServices, takeSnapshot, notify, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const nowIso = () => new Date(clock()).toISOString();
  let memo = { at: 0, list: null };

  /* ---------- lecture de la liste du fournisseur ---------- */
  async function defaultFetch() {
    const key = process.env.MTP_API_KEY;
    if (!key) throw new Error('La clé MTP_API_KEY n’est pas configurée sur Vercel.');
    const r = await fetchTimeout(MTP_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key, action: 'services' }) }, 25000);
    let data = null;
    try { data = await r.json(); } catch (e) { throw new Error('Réponse illisible du fournisseur (HTTP ' + r.status + ').'); }
    if (data && !Array.isArray(data) && data.error) throw new Error('Le fournisseur a répondu : ' + clip(data.error, 160));
    return data;
  }
  function normalizeList(raw) {
    if (!Array.isArray(raw)) throw new Error('Le fournisseur n’a pas renvoyé sa liste de services (réponse inattendue).');
    const out = {};
    raw.forEach((s) => {
      if (!s || s.service == null) return;
      const id = String(s.service).trim();
      if (!/^\d{1,9}$/.test(id)) return;
      const rate = Number(s.rate), mn = parseInt(s.min, 10), mx = parseInt(s.max, 10);
      out[id] = { id, name: clip(s.name, 160), category: clip(s.category, 100), type: clip(s.type, 30), rate: Number.isFinite(rate) ? rate : null, min: Number.isFinite(mn) ? mn : null, max: Number.isFinite(mx) ? mx : null, refill: truthy(s.refill), cancel: truthy(s.cancel) };
    });
    const n = Object.keys(out).length;
    if (n < MIN_PROVIDER_LIST) throw new Error('La liste du fournisseur est anormalement courte (' + n + ' services) : vérification ignorée pour éviter de fausses alertes.');
    return out;
  }
  async function providerList(fresh) {
    if (!fresh && memo.list && clock() - memo.at < 45000) return memo.list;
    const get = typeof fetchServices === 'function' ? fetchServices : defaultFetch;
    const list = normalizeList(await get());
    memo = { at: clock(), list };
    return list;
  }
  const pack = (s) => (s ? { n: s.name, c: s.category, r: s.rate, mn: s.min, mx: s.max, rf: s.refill ? 1 : 0, cn: s.cancel ? 1 : 0 } : { x: 1 });
  const unpack = (id, p) => (p && !p.x ? { id, name: p.n || '', category: p.c || '', rate: p.r === undefined ? null : p.r, min: p.mn === undefined ? null : p.mn, max: p.mx === undefined ? null : p.mx, refill: !!p.rf, cancel: !!p.cn } : null);

  /* ---------- configuration actuelle : combinaisons service/qualité, packs, qui utilise quel ID ---------- */
  async function loadConfig() {
    const { SERVICE_CATALOG, PLATFORMS } = catalog; const BUNDLES = catalog.BUNDLES || {};
    const [pricingSnap, mapSnap, bundleSnap] = await Promise.all([db.collection('pricing').get(), db.collection('service_map').get(), db.collection('bundle_pricing').get()]);
    const overrides = {}; pricingSnap.forEach((d) => { const s = (d.data() || {}).services; if (Array.isArray(s)) overrides[d.id] = s; });
    const map = {}; mapSnap.forEach((d) => { map[d.id] = d.data() || {}; });
    const bundleOv = {}; bundleSnap.forEach((d) => { const b = (d.data() || {}).bundles; if (Array.isArray(b)) bundleOv[d.id] = b; });
    const sell = (pid, svc) => { const o = (overrides[pid] || []).find((x) => x && x.type === svc.type); const p = (o && o.price) || svc.price; return { standard: r2(p.standard), premium: r2(p.premium), vip: r2(p.vip) }; };
    // Même règle que place-smm-order.js : si la plateforme ET le type existent dans Firestore, Firestore décide (même pour une case vide) ; sinon fichier de secours.
    const idOf = (pid, type, q) => {
      const t = map[pid] && map[pid][type];
      if (t && Object.prototype.hasOwnProperty.call(t, q)) { const v = t[q]; return v === null || v === undefined || v === '' ? null : String(v); }
      const f = fallbackMap && fallbackMap[pid] && fallbackMap[pid][type]; const v = f && f[q];
      return v === null || v === undefined || v === '' ? null : String(v);
    };
    const combos = [], byId = {};
    const use = (id) => (byId[id] || (byId[id] = { combos: [], packs: [] }));
    PLATFORMS.filter((p) => SERVICE_CATALOG[p.id]).forEach((p) => SERVICE_CATALOG[p.id].forEach((svc) => {
      const pr = sell(p.id, svc);
      QUALITIES.forEach((q) => {
        const c = { platform: p.id, platformName: p.name, type: svc.type, label: svc.label, quality: q, qualityName: QN[q], id: idOf(p.id, svc.type, q), sell1k: pr[q], min: svc.min, max: svc.max };
        combos.push(c); if (c.id !== null) use(c.id).combos.push(c);
      });
    }));
    const packs = [];
    PLATFORMS.filter((p) => SERVICE_CATALOG[p.id] && BUNDLES[p.id]).forEach((p) => BUNDLES[p.id].forEach((b, index) => {
      const items = b.items.map((it) => {
        const svc = SERVICE_CATALOG[p.id].find((x) => x.type === it.type);
        const c = combos.find((x) => x.platform === p.id && x.type === it.type && x.quality === 'standard');
        return { type: it.type, label: svc ? svc.label : it.type, qty: it.qty, id: c ? c.id : null, sell1k: c ? c.sell1k : 0 };
      });
      const o = (bundleOv[p.id] || []).find((x) => x && x.index === index);
      const fixed = o && typeof o.price === 'number' && o.price > 0 ? o.price : (typeof b.price === 'number' && b.price > 0 ? b.price : null);
      const auto = items.reduce((t, it) => t + it.qty / 1000 * it.sell1k, 0) * 0.9;
      const pk = { key: p.id + '#' + index, platform: p.id, platformName: p.name, index, label: 'Pack ' + p.name + ' n°' + (index + 1), content: items.map((it) => it.qty.toLocaleString('en-US').replace(/,/g, ' ') + ' ' + it.label).join(' + '), price: r2(fixed !== null ? fixed : auto), fixed: fixed !== null, items };
      packs.push(pk);
      items.forEach((it) => { if (it.id !== null) use(it.id).packs.push(pk); });
    }));
    return { combos, packs, byId, sell, idOf };
  }

  const comboLabel = (c) => c.platformName + ' › ' + c.label + ' › ' + c.qualityName;
  function packCost(pk, view) {
    let cost = 0, unknown = 0;
    pk.items.forEach((it) => { const s = it.id === null ? null : view(it.id); if (!s || s.rate === null) { unknown++; return; } cost += it.qty / 1000 * s.rate; });
    return { cost: r2(cost), unknown };
  }
  const marginOf = (sell, cost) => (sell > 0 ? Math.round((sell - cost) / sell * 1000) / 10 : null);

  /* ---------- problèmes « permanents » vus sur l'état actuel (pas des changements) ---------- */
  function standing(cfg, view) {
    const out = [];
    const push = (severity, kind, id, text, extra) => out.push(Object.assign({ severity, kind, id: id || null, text }, extra || {}));
    let unchecked = 0;
    Object.keys(cfg.byId).forEach((id) => {
      const s = view(id), u = cfg.byId[id];
      const names = u.combos.slice(0, 4).map(comboLabel).join(' ; ') + (u.combos.length > 4 ? ' … (+' + (u.combos.length - 4) + ')' : '');
      const fix = u.combos.slice(0, 3).map((c) => ({ platform: c.platform, type: c.type, quality: c.quality, label: comboLabel(c) }));
      if (s === undefined) { unchecked++; return; }
      if (s === null) { push('critical', 'absent', id, 'L’ID ' + id + ' n’existe pas chez MoreThanPanel. Les commandes de : ' + (names || 'packs') + ' seront refusées par le fournisseur (le client est remboursé).', { fix }); return; }
      const loss = [], thin = [], lim = [];
      u.combos.forEach((c) => {
        if (s.rate !== null) { if (c.sell1k <= s.rate) loss.push(c); else { const m = marginOf(c.sell1k, s.rate); if (m !== null && m < THIN_MARGIN) thin.push(c); } }
        if ((s.min !== null && c.min < s.min) || (s.max !== null && c.max > s.max)) lim.push(c);
      });
      // Le nom donné par le fournisseur parle d'une autre plateforme ou d'un autre type que la case : ID probablement faux.
      const wrong = u.combos.filter((c) => matchInfo(c.platform, c.type, s).mismatch);
      if (wrong.length) {
        const mi = matchInfo(wrong[0].platform, wrong[0].type, s);
        push('warn', 'mismatch', id, 'ID ' + id + ' (« ' + s.name + ' ») ne semble pas correspondre à ' + wrong.slice(0, 3).map(comboLabel).join(' ; ') + ' : ' + mi.notes.join(' ') + ' Vérifie que c’est le bon service.', { fix: wrong.slice(0, 3).map((c) => ({ platform: c.platform, type: c.type, quality: c.quality, label: comboLabel(c) })) });
      }
      if (loss.length) push('critical', 'loss', id, 'ID ' + id + ' : le fournisseur te facture ' + num(s.rate) + ' $ pour 1000, mais tu vends à ' + loss.map((c) => num(c.sell1k) + ' $ (' + comboLabel(c) + ')').slice(0, 3).join(' ; ') + '. Chaque commande perd de l’argent.', { fix });
      if (thin.length) push('warn', 'thin', id, 'ID ' + id + ' : marge fine (moins de ' + THIN_MARGIN + ' %) sur ' + thin.slice(0, 3).map((c) => comboLabel(c) + ' (' + num(marginOf(c.sell1k, s.rate), 1) + ' %)').join(' ; ') + '.', { fix });
      if (lim.length) push('warn', 'limits', id, 'ID ' + id + ' accepte ' + (s.min === null ? '?' : s.min) + ' à ' + (s.max === null ? '?' : s.max) + ', mais ton catalogue propose ' + lim.slice(0, 3).map((c) => c.min + ' à ' + c.max + ' (' + comboLabel(c) + ')').join(' ; ') + '. Les quantités hors limites seront refusées par le fournisseur.', { fix });
    });
    cfg.packs.forEach((pk) => {
      const { cost, unknown } = packCost(pk, (id) => { const v = view(id); return v === undefined ? null : v; });
      if (unknown) return;
      const m = marginOf(pk.price, cost);
      if (pk.price <= cost) push('critical', 'pack_loss', null, pk.label + ' (' + pk.content + ') : prix ' + num(pk.price) + ' $, coût fournisseur ' + num(cost) + ' $. Chaque pack vendu perd de l’argent.', { pack: pk.key });
      else if (m !== null && m < THIN_MARGIN) push('warn', 'pack_thin', null, pk.label + ' : marge fine (' + num(m, 1) + ' %) — prix ' + num(pk.price) + ' $, coût ' + num(cost) + ' $.', { pack: pk.key });
    });
    // Qualités à l'envers : le Standard coûte plus cher au fournisseur que le Premium, ou le Premium plus que le VIP.
    const seen = new Set();
    cfg.combos.forEach((c) => {
      const k = c.platform + '/' + c.type; if (c.quality !== 'standard' || seen.has(k)) return; seen.add(k);
      const g = {}; cfg.combos.filter((x) => x.platform === c.platform && x.type === c.type).forEach((x) => { g[x.quality] = x; });
      const rate = (q) => { const x = g[q]; const s = x && x.id !== null ? view(x.id) : null; return s && s.rate !== null ? s.rate : null; };
      const a = rate('standard'), b = rate('premium'), v = rate('vip');
      if (g.standard.id !== g.premium.id && a !== null && b !== null && a > b + 0.0005) push('info', 'inverted', null, c.platformName + ' › ' + c.label + ' : le Standard (ID ' + g.standard.id + ', ' + num(a) + ' $) coûte plus cher que le Premium (ID ' + g.premium.id + ', ' + num(b) + ' $). Vérifie que Premium est bien meilleur.');
      if (g.premium.id !== g.vip.id && b !== null && v !== null && b > v + 0.0005) push('info', 'inverted', null, c.platformName + ' › ' + c.label + ' : le Premium (ID ' + g.premium.id + ', ' + num(b) + ' $) coûte plus cher que le VIP (ID ' + g.vip.id + ', ' + num(v) + ' $). Vérifie que VIP est bien meilleur.');
    });
    out.sort((x, y) => SEV[x.severity] - SEV[y.severity]);
    return { list: out, unchecked };
  }

  /* ---------- changements entre deux vérifications ---------- */
  function usageFor(cfg, id, rateAfter, rateBefore) {
    const u = cfg.byId[id] || { combos: [], packs: [] };
    return {
      usage: u.combos.slice(0, 12).map((c) => ({ platform: c.platform, type: c.type, label: c.platformName + ' › ' + c.label, quality: c.quality, qualityName: c.qualityName, sell1k: c.sell1k, marginPct: rateAfter === null || rateAfter === undefined ? null : marginOf(c.sell1k, rateAfter), marginBefore: rateBefore === null || rateBefore === undefined ? null : marginOf(c.sell1k, rateBefore) })),
      usageCount: u.combos.length, combos: u.combos
    };
  }
  function packImpact(cfg, id, viewAfter, viewBefore) {
    return (cfg.byId[id] ? cfg.byId[id].packs : []).slice(0, 6).map((pk) => {
      const a = packCost(pk, viewAfter), b = viewBefore ? packCost(pk, viewBefore) : null;
      return { key: pk.key, label: pk.label, content: pk.content, price: pk.price, costAfter: a.unknown ? null : a.cost, costBefore: b && !b.unknown ? b.cost : null, marginAfter: a.unknown ? null : marginOf(pk.price, a.cost) };
    });
  }
  function detectChanges(prev, cur, cfg) {
    const out = [];
    const viewAfter = (id) => cur[id] || null;
    const viewBefore = (id) => unpack(id, prev[id]);
    Object.keys(cfg.byId).forEach((id) => {
      if (prev[id] === undefined) return;                       // aucune référence : première fois qu'on voit cet ID
      const before = unpack(id, prev[id]), after = cur[id] || null;
      const base = (kind, severity, title, text, extra) => out.push(Object.assign({ id, kind, severity, title, text, name: (after || before || {}).name || '' }, extra || {}));
      if (before && !after) {
        const u = usageFor(cfg, id, null, before.rate);
        return base('removed', 'critical', 'Service supprimé chez MoreThanPanel', 'L’ID ' + id + ' (« ' + before.name + ' ») n’existe plus. Les commandes qui l’utilisent seront refusées. Choisis un autre ID pour ces cases.', { usage: u.usage, usageCount: u.usageCount, packs: packImpact(cfg, id, viewAfter, viewBefore), before: { rate: before.rate }, after: null });
      }
      if (!before && after) {
        const u = usageFor(cfg, id, after.rate, null);
        return base('back', 'info', 'Service de retour chez MoreThanPanel', 'L’ID ' + id + ' (« ' + after.name + ' ») est de nouveau disponible.', { usage: u.usage, usageCount: u.usageCount, packs: [], before: null, after: { rate: after.rate } });
      }
      if (!before || !after) return;
      if (before.rate !== null && after.rate !== null && Math.abs(before.rate - after.rate) >= 0.0005) {
        const u = usageFor(cfg, id, after.rate, before.rate), packs = packImpact(cfg, id, viewAfter, viewBefore);
        const pct = before.rate > 0 ? Math.round((after.rate - before.rate) / before.rate * 1000) / 10 : null;
        const worst = u.combos.reduce((m, c) => { const x = marginOf(c.sell1k, after.rate); return x === null ? m : (m === null ? x : Math.min(m, x)); }, null);
        const packWorst = packs.reduce((m, p) => (p.marginAfter === null ? m : (m === null ? p.marginAfter : Math.min(m, p.marginAfter))), null);
        const lowest = [worst, packWorst].filter((x) => x !== null).reduce((m, x) => (m === null ? x : Math.min(m, x)), null);
        let sev = 'info';
        if (lowest !== null && lowest <= 0) sev = 'critical'; else if (lowest !== null && lowest < THIN_MARGIN) sev = 'warn'; else if (after.rate > before.rate && pct !== null && pct >= 10) sev = 'warn';
        const up = after.rate > before.rate;
        base('rate', sev, up ? 'Le fournisseur a augmenté son prix' : 'Le fournisseur a baissé son prix', 'ID ' + id + ' (« ' + after.name + ' ») : ' + num(before.rate, 4) + ' $ → ' + num(after.rate, 4) + ' $ pour 1000' + (pct === null ? '' : ' (' + (up ? '+' : '') + num(pct, 1) + ' %)') + '.' + (lowest !== null ? ' Marge la plus faible maintenant : ' + num(lowest, 1) + ' %.' : '') + (sev === 'critical' ? ' Tu vends à perte : change ton prix de vente ou l’ID.' : ''), { usage: u.usage, usageCount: u.usageCount, packs, before: { rate: before.rate }, after: { rate: after.rate }, pct });
      }
      if (before.name !== after.name || before.category !== after.category) {
        const u = usageFor(cfg, id, after.rate, null);
        base('name', 'warn', 'Le service a changé de nom', 'ID ' + id + ' : « ' + before.name + ' » est maintenant « ' + after.name + ' ». Vérifie que c’est toujours le même type de service (qualité, garantie, vitesse).', { usage: u.usage, usageCount: u.usageCount, packs: [], before: { name: before.name, category: before.category }, after: { name: after.name, category: after.category } });
      }
      if (before.min !== after.min || before.max !== after.max) {
        const u = usageFor(cfg, id, after.rate, null);
        const conflict = u.combos.some((c) => (after.min !== null && c.min < after.min) || (after.max !== null && c.max > after.max));
        base('limits', conflict ? 'warn' : 'info', 'Les quantités acceptées ont changé', 'ID ' + id + ' : quantités ' + before.min + ' à ' + before.max + ' → ' + after.min + ' à ' + after.max + '.' + (conflict ? ' Ton catalogue propose des quantités que le fournisseur n’accepte plus.' : ''), { usage: u.usage, usageCount: u.usageCount, packs: [], before: { min: before.min, max: before.max }, after: { min: after.min, max: after.max } });
      }
      if (before.refill !== after.refill || before.cancel !== after.cancel) {
        const u = usageFor(cfg, id, after.rate, null), lost = before.refill && !after.refill;
        base('flags', lost ? 'warn' : 'info', lost ? 'La garantie de recharge a disparu' : 'Options du service modifiées', 'ID ' + id + ' : recharge (refill) ' + (before.refill ? 'oui' : 'non') + ' → ' + (after.refill ? 'oui' : 'non') + ' ; annulation ' + (before.cancel ? 'oui' : 'non') + ' → ' + (after.cancel ? 'oui' : 'non') + '.', { usage: u.usage, usageCount: u.usageCount, packs: [], before: { refill: before.refill, cancel: before.cancel }, after: { refill: after.refill, cancel: after.cancel } });
      }
    });
    out.sort((x, y) => SEV[x.severity] - SEV[y.severity]);
    return out;
  }

  /* ---------- état complet pour l'écran ---------- */
  async function readState() {
    const [st, sn] = await Promise.all([db.collection(COL).doc('state').get(), db.collection(COL).doc('snapshot').get()]);
    return { state: st.exists ? st.data() || {} : {}, snap: sn.exists ? sn.data() || {} : null };
  }
  async function lastReports(n) {
    try {
      const q = await db.collection(REPORTS).orderBy('at', 'desc').limit(n || 6).get();
      return q.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    } catch (e) { return []; }
  }
  async function buildStatus(cfg, rs, extra) {
    rs = rs || await readState();
    const services = rs.snap && rs.snap.services;
    const view = (id) => (services && Object.prototype.hasOwnProperty.call(services, id) ? unpack(id, services[id]) : undefined);
    const sd = services ? standing(cfg, view) : { list: [], unchecked: Object.keys(cfg.byId).length };
    const missing = cfg.combos.filter((c) => c.id === null).map((c) => ({ platform: c.platform, platformName: c.platformName, type: c.type, label: c.label, quality: c.quality, qualityName: c.qualityName, sell1k: c.sell1k }));
    const shared = {}; cfg.combos.forEach((c) => { const k = c.platform + '/' + c.type; (shared[k] = shared[k] || []).push(c); });
    const sharedCount = Object.keys(shared).filter((k) => { const g = shared[k]; return g.length === 3 && g[0].id !== null && g[0].id === g[1].id && g[1].id === g[2].id; }).length;
    const packs = cfg.packs.map((pk) => { const c = services ? packCost(pk, (id) => { const v = view(id); return v === undefined ? null : v; }) : { cost: null, unknown: 1 }; return { key: pk.key, label: pk.label, content: pk.content, price: pk.price, fixed: pk.fixed, cost: c.unknown ? null : c.cost, marginPct: c.unknown ? null : marginOf(pk.price, c.cost) }; });
    const counts = { critical: 0, warn: 0, info: 0 }; sd.list.forEach((p) => { counts[p.severity]++; });
    const s = rs.state || {};
    const reports = await lastReports(6);
    return Object.assign({
      success: true, firstCheck: !services, missing, missingCount: missing.length, problems: sd.list.slice(0, 150), problemCounts: counts, unchecked: sd.unchecked, sharedCount, packs,
      state: { lastCheckAt: s.lastCheckAt || null, lastOkAt: s.lastOkAt || null, lastError: s.lastError || '', lastErrorAt: s.lastErrorAt || null, by: s.by || '', total: s.total || 0, unread: Number(s.unreadChanges) || 0, unreadOrders: Number(s.unreadOrders) || 0, newCount: s.newCount || 0, newSample: s.newSample || [], currency: 'USD' },
      reports: reports.map((r) => ({ id: r.id, at: r.at, by: r.by || '', ack: !!r.ack, counts: r.counts || {}, changes: (r.changes || []).slice(0, 40) })),
      orderErrors: (s.orderErrors || []).slice(0, 12)
    }, extra || {});
  }

  /* ---------- vérification en direct ---------- */
  async function check(body, by) {
    by = by === 'cron' ? 'cron' : 'admin';
    const stRef = db.collection(COL).doc('state');
    const [cfg, rs, idsDoc] = await Promise.all([loadConfig(), readState(), db.collection(COL).doc('ids').get()]);
    const st = rs.state;
    if (by !== 'cron' && st.lastCheckAt && !(body && body.force) && clock() - Date.parse(st.lastCheckAt) < 15000 && !st.lastError) return buildStatus(cfg, rs, { throttled: true });
    let list;
    try { list = await providerList(true); }
    catch (e) {
      await stRef.set({ lastCheckAt: nowIso(), lastError: clip(e.message, 300), lastErrorAt: nowIso(), by }, { merge: true });
      throw e;
    }
    const prev = rs.snap && rs.snap.services ? rs.snap.services : null;
    const changes = prev ? detectChanges(prev, list, cfg) : [];
    const services = {}; Object.keys(cfg.byId).forEach((id) => { services[id] = pack(list[id]); });
    const at = nowIso(), total = Object.keys(list).length;
    await db.collection(COL).doc('snapshot').set({ at, total, services });
    // Nouveautés chez le fournisseur : on garde la liste des ID connus (texte court) pour compter ceux qui apparaissent.
    const allIds = Object.keys(list).sort((a, b) => Number(a) - Number(b));
    let newIds = [];
    if (idsDoc.exists && typeof (idsDoc.data() || {}).list === 'string') { const old = new Set(idsDoc.data().list.split(',')); newIds = allIds.filter((id) => !old.has(id)); }
    const joined = allIds.join(',');
    if (joined.length < 300000) await db.collection(COL).doc('ids').set({ at, list: joined });
    const newSample = newIds.slice(-8).reverse().map((id) => ({ id, name: list[id].name, category: list[id].category, rate: list[id].rate }));
    const counts = { critical: 0, warn: 0, info: 0 }; changes.forEach((c) => { counts[c.severity]++; });
    let reportId = null;
    if (changes.length) {
      const ref = db.collection(REPORTS).doc();
      reportId = ref.id;
      await ref.set({ at, by, counts, changes: changes.slice(0, 60), ack: counts.critical + counts.warn === 0 });
      try {
        const old = await db.collection(REPORTS).where('at', '<', new Date(clock() - KEEP_DAYS * 86400000).toISOString()).limit(30).get();
        await Promise.all(old.docs.map((d) => db.collection(REPORTS).doc(d.id).delete()));
      } catch (e) { /* nettoyage facultatif */ }
    }
    const view = (id) => list[id] || null;
    const sd = standing(cfg, view);
    const missingNow = cfg.combos.filter((c) => c.id === null).length;
    await stRef.set({
      lastCheckAt: at, lastOkAt: at, lastError: '', by, total, newCount: newIds.length, newSample,
      unreadChanges: (Number(st.unreadChanges) || 0) + counts.critical + counts.warn,
      missing: missingNow, critical: sd.list.filter((p) => p.severity === 'critical').length, warn: sd.list.filter((p) => p.severity === 'warn').length
    }, { merge: true });
    // Alerte hors de l'application (WhatsApp / e-mail) : seulement pour la tâche automatique et seulement pour du nouveau.
    let notified = null;
    if (by === 'cron' && typeof notify === 'function' && counts.critical + counts.warn > 0) {
      const first = changes.filter((c) => c.severity !== 'info').slice(0, 3).map((c) => '• ' + c.text).join('\n');
      try { notified = await notify({ subject: 'MoreThanPanel a changé', message: 'Coeurnoh Universe : MoreThanPanel a changé (' + counts.critical + ' critique(s), ' + counts.warn + ' à voir).\n' + first + '\nOuvre Admin › Automatisation pour le détail.' }); } catch (e) { notified = { ok: false, reason: clip(e.message, 100) }; }
    }
    const fresh = await readState();
    return buildStatus(cfg, fresh, { checked: { total, changes: changes.length, counts, reportId, baseline: !prev, notified } });
  }

  /* ---------- recherche dans la liste du fournisseur ---------- */
  async function search(body) {
    body = body || {};
    const platform = clip(body.platform, 30), type = clip(body.type, 30), q = clip(body.q, 60).toLowerCase();
    const list = await providerList(false), cfg = await loadConfig();
    const combos = cfg.combos.filter((c) => c.platform === platform && c.type === type);
    const sellOf = {}; combos.forEach((c) => { sellOf[c.quality] = c; });
    const pw = (PLATFORM_WORDS[platform] || (platform ? [platform] : [])).map((w) => w.toLowerCase());
    const tw = (TYPE_WORDS[type] || (type ? [type] : [])).map((w) => w.toLowerCase());
    const limit = Math.min(Math.max(parseInt(body.limit, 10) || 40, 5), 60);
    const items = [];
    const consider = (s) => {
      if (s.rate === null) return;
      const row = { id: s.id, name: s.name, category: s.category, rate: s.rate, min: s.min, max: s.max, refill: s.refill, cancel: s.cancel, margins: {}, usedBy: [] };
      QUALITIES.forEach((qq) => { const c = sellOf[qq]; row.margins[qq] = c ? marginOf(c.sell1k, s.rate) : null; if (c && c.id === s.id) row.usedBy.push(qq); });
      const c0 = combos[0];
      row.fits = !c0 ? true : !((s.min !== null && c0.min < s.min) || (s.max !== null && c0.max > s.max));
      row.fitNote = row.fits ? '' : 'Ton catalogue propose ' + c0.min + ' à ' + c0.max + ' ; ce service accepte ' + (s.min === null ? '?' : s.min) + ' à ' + (s.max === null ? '?' : s.max) + '.';
      items.push(row);
    };
    if (/^\d{1,9}$/.test(q)) { if (list[q]) consider(list[q]); }
    else {
      const tokens = q.split(/\s+/).filter(Boolean);
      Object.keys(list).forEach((id) => {
        const s = list[id], hay = ' ' + (s.category + ' ' + s.name).toLowerCase() + ' ';
        if (pw.length && !pw.some((w) => hay.indexOf(w) >= 0)) return;
        if (tokens.length) { if (!tokens.every((t) => hay.indexOf(t) >= 0)) return; }
        else if (tw.length && !tw.some((w) => hay.indexOf(w) >= 0)) return;
        consider(s);
      });
    }
    items.sort((a, b) => a.rate - b.rate);
    return { success: true, total: items.length, items: items.slice(0, limit), sell: combos.map((c) => ({ quality: c.quality, qualityName: c.qualityName, sell1k: c.sell1k, id: c.id })), providerTotal: Object.keys(list).length };
  }

  /* ---------- appliquer un ID (écriture contrôlée) ---------- */
  async function setId(body) {
    body = body || {};
    const platform = clip(body.platform, 30), type = clip(body.type, 30), quality = clip(body.quality, 12), sid = clip(body.serviceId, 12);
    if (body.confirm !== true) throw new Error('Confirmation manquante : changer un ID redirige les prochaines commandes vers un autre service.');
    if (!QUALITIES.includes(quality)) throw new Error('Qualité inconnue.');
    if (!/^\d{1,9}$/.test(sid)) throw new Error('ID fournisseur invalide (chiffres seulement).');
    const cfg = await loadConfig();
    const combo = cfg.combos.find((c) => c.platform === platform && c.type === type && c.quality === quality);
    if (!combo) throw new Error('Service inconnu dans le catalogue (' + platform + ' / ' + type + ').');
    const list = await providerList(true);
    const s = list[sid];
    if (!s) throw new Error('L’ID ' + sid + ' n’existe pas chez MoreThanPanel : rien n’a été enregistré.');
    const warnings = [];
    if (s.rate !== null && combo.sell1k <= s.rate) {
      if (body.acceptLoss !== true) throw new Error('Avec cet ID, chaque vente perdrait de l’argent : le fournisseur facture ' + num(s.rate) + ' $ pour 1000 et tu vends ' + num(combo.sell1k) + ' $. Rien n’a été enregistré.');
      warnings.push('Vente à perte acceptée : coût ' + num(s.rate) + ' $, vendu ' + num(combo.sell1k) + ' $ pour 1000.');
    }
    if ((s.min !== null && combo.min < s.min) || (s.max !== null && combo.max > s.max)) warnings.push('Ce service accepte ' + s.min + ' à ' + s.max + ' alors que ton catalogue propose ' + combo.min + ' à ' + combo.max + '.');
    const before = combo.id;
    if (typeof takeSnapshot === 'function') await takeSnapshot({ label: (body.auto === true ? 'Avant réparation automatique — ' : '') + 'Avant ID fournisseur ' + platform + ' › ' + type + ' › ' + quality + ' → ' + sid, kind: 'before_change', dedupeSeconds: 20 });
    // Si le type existe dans Firestore, il décide pour les 3 qualités : on recopie donc les valeurs actuelles des deux autres avant d'écrire.
    const ref = db.collection('service_map').doc(platform);
    const docSnap = await ref.get();
    const existing = docSnap.exists ? ((docSnap.data() || {})[type] || {}) : {};
    const next = {};
    QUALITIES.forEach((qq) => {
      if (Object.prototype.hasOwnProperty.call(existing, qq)) next[qq] = existing[qq];
      else { const c = cfg.combos.find((x) => x.platform === platform && x.type === type && x.quality === qq); next[qq] = c && c.id !== null ? parseInt(c.id, 10) : null; }
    });
    next[quality] = parseInt(sid, 10);
    await ref.set({ [type]: next }, { merge: true });
    await serviceLog.record(db, { field: 'id', platform, type, quality, from: before, to: sid, name: s.name, rate: s.rate, source: body.auto === true ? 'auto' : 'choix-id', note: body.auto === true ? clip(body.note, 180) : '' }, nowIso(), ADMIN_UID);
    try { await db.collection('admin_audit').add({ at: nowIso(), adminUid: ADMIN_UID, action: body.auto === true ? 'provider_set_id_auto' : 'provider_set_id', detail: JSON.stringify({ platform, type, quality, from: before, to: sid, name: s.name, rate: s.rate }).slice(0, 500) }); } catch (e) { /* journal facultatif */ }
    // La nouvelle référence devient la base de comparaison : pas de fausse alerte à la prochaine vérification.
    try {
      const sn = await db.collection(COL).doc('snapshot').get();
      const d = sn.exists ? sn.data() || {} : null;
      if (d && d.services) { d.services[sid] = pack(s); await db.collection(COL).doc('snapshot').set(d); }
    } catch (e) { /* facultatif */ }
    return { success: true, applied: { platform, type, quality, from: before, to: sid, name: s.name, rate: s.rate, marginPct: marginOf(combo.sell1k, s.rate) }, warnings };
  }

  /* ---------- « vu » ---------- */
  async function ack() {
    const stRef = db.collection(COL).doc('state');
    let n = 0;
    try {
      const q = await db.collection(REPORTS).where('ack', '==', false).limit(100).get();
      await Promise.all(q.docs.map((d) => { n++; return db.collection(REPORTS).doc(d.id).set({ ack: true, ackAt: nowIso() }, { merge: true }); }));
    } catch (e) { /* le compteur est remis à zéro quand même */ }
    await stRef.set({ unreadChanges: 0, unreadOrders: 0 }, { merge: true });
    return { success: true, acknowledged: n };
  }
  async function badge() {
    const s = (await db.collection(COL).doc('state').get()).data() || {};
    return { success: true, unread: Number(s.unreadChanges) || 0, unreadOrders: Number(s.unreadOrders) || 0, critical: Number(s.critical) || 0, missing: Number(s.missing) || 0, lastCheckAt: s.lastCheckAt || null };
  }
  async function status() { return buildStatus(await loadConfig()); }

  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    switch (body.op) {
      case 'pw_status': return status();
      case 'pw_check': return check(body, 'admin');
      case 'pw_search': return search(body);
      case 'pw_set_id': return setId(body);
      case 'pw_ack': return ack();
      case 'pw_badge': return badge();
      default: throw new Error('Opération inconnue.');
    }
  }
  return { op, check, search, setId, ack, status, badge, detectChanges, standing, normalizeList, loadConfig, providerList, readState, unpack, MIN_PROVIDER_LIST };
}

module.exports = { createProviderWatch, recordOrderError, classifyProviderError };
