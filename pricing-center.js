/* =========================================================
   CENTRE DES TARIFS ET DES FOURNISSEURS — page Automatisation de l'admin
   Rôle : tout voir au même endroit, garder l'historique, pouvoir revenir en arrière.
   1) Vue d'ensemble (lecture) : prix de vente par service et par qualité, ID fournisseur, coût fournisseur réellement
      observé sur les commandes et marge calculée, autres tarifs (sites, domaines, maquettes, Académie), commissions.
   2) Points de sauvegarde : une copie complète de la configuration des prix et des ID fournisseur
      (collections pricing, bundle_pricing, service_map + app_config/academy_ai et mockup_ai).
      Un point est pris AUTOMATIQUEMENT avant chaque modification faite depuis la page admin, ou à la demande.
   3) Différences : ce qui a changé entre un point de sauvegarde et la configuration actuelle.
   4) Restauration : remet la configuration d'un point de sauvegarde (après avoir pris un point « avant restauration »).
   JAMAIS touché ici : les commandes, les mouvements d'argent, les soldes. Une commande passée garde le prix payé
   (champ price de la commande), donc changer ou restaurer un tarif ne réécrit aucune transaction passée.
   Tout est réservé à l'administrateur (contrôle fait par payments-core avant d'arriver ici).
   ========================================================= */
'use strict';

const HISTORY = 'admin_config_history';
const MAX_BYTES = 900000;           // un document Firestore est limité à 1 Mo
const KEEP_DAYS = 365;
const EXCLUDED_PRICING = new Set(['media_center', 'news_center']);   // contenus éditoriaux : hors point de sauvegarde
const APP_CONFIG_DOCS = ['academy_ai', 'mockup_ai', 'service_manager'];
const COLLECTIONS = ['pricing', 'bundle_pricing', 'service_map', 'service_costs'];
const QUALITIES = ['standard', 'premium', 'vip'];
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const iso = () => new Date().toISOString();
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

function createPricingCenter({ db, admin, ADMIN_UID, catalog, academyConfig, commissions, fallbackMap, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const nowIso = () => new Date(clock()).toISOString();
  const TS = admin && admin.firestore && admin.firestore.Timestamp;

  // --- Copie de la configuration en texte (les dates Firestore sont conservées pour pouvoir être remises telles quelles) ---
  const replacer = (k, v) => (v && typeof v === 'object' && typeof v.toDate === 'function' ? { __ts: v.toDate().toISOString() } : v);
  const reviver = (k, v) => (v && typeof v === 'object' && typeof v.__ts === 'string' ? (TS ? TS.fromDate(new Date(v.__ts)) : new Date(v.__ts)) : v);

  async function collectConfig() {
    const docs = {};
    await Promise.all(COLLECTIONS.map(async (c) => {
      const snap = await db.collection(c).get();
      snap.forEach((d) => { if (c === 'pricing' && EXCLUDED_PRICING.has(d.id)) return; docs[c + '/' + d.id] = d.data() || {}; });
    }));
    await Promise.all(APP_CONFIG_DOCS.map(async (id) => {
      const s = await db.collection('app_config').doc(id).get();
      if (s.exists) docs['app_config/' + id] = s.data() || {};
    }));
    return docs;
  }

  async function takeSnapshot({ label, kind, dedupeSeconds }) {
    kind = kind || 'manual';
    if (dedupeSeconds) {
      try {
        const last = await db.collection(HISTORY).orderBy('at', 'desc').limit(1).get();
        const d = last.docs[0] && last.docs[0].data();
        if (d && d.docsJson !== undefined && d.kind === kind && Date.parse(d.at) > clock() - dedupeSeconds * 1000) return { skipped: true, id: last.docs[0].id };
      } catch (e) { /* pas de déduplication : on prend le point */ }
    }
    const docs = await collectConfig();
    const docsJson = JSON.stringify(docs, replacer);
    if (docsJson.length > MAX_BYTES) throw new Error('La configuration est trop volumineuse pour un point de sauvegarde (' + Math.round(docsJson.length / 1000) + ' Ko).');
    const ref = db.collection(HISTORY).doc();
    await ref.set({ at: nowIso(), adminUid: ADMIN_UID, kind, label: clip(label, 160) || (kind === 'manual' ? 'Point de sauvegarde' : 'Avant modification'), docCount: Object.keys(docs).length, bytes: docsJson.length, docsJson });
    // Nettoyage : les points de plus d'un an disparaissent (50 à la fois au maximum).
    try {
      const old = await db.collection(HISTORY).where('at', '<', new Date(clock() - KEEP_DAYS * 86400000).toISOString()).limit(50).get();
      await Promise.all(old.docs.map((d) => db.collection(HISTORY).doc(d.id).delete()));
    } catch (e) { /* nettoyage facultatif */ }
    return { skipped: false, id: ref.id, docCount: Object.keys(docs).length };
  }

  // --- Différences : on aplatit les deux configurations puis on compare valeur par valeur ---
  function flatten(value, path, out) {
    if (Array.isArray(value)) {
      const keyed = value.length && value.every((x) => x && typeof x === 'object' && !Array.isArray(x) && (x.type !== undefined || x.id !== undefined || x.index !== undefined));
      if (keyed) value.forEach((x, i) => { const k = x.type !== undefined ? x.type : x.id !== undefined ? x.id : x.index; flatten(x, path.concat(String(k)), out); });
      else out[path.join(' › ')] = JSON.stringify(value);
    } else if (value && typeof value === 'object') {
      if (typeof value.__ts === 'string') { out[path.join(' › ')] = value.__ts; return; }
      Object.keys(value).forEach((k) => { if (k === 'type' && path.length && typeof value[k] !== 'object') return; flatten(value[k], path.concat(k), out); });
    } else out[path.join(' › ')] = value === undefined ? null : value;
  }
  function flatDocs(docs) { const out = {}; Object.keys(docs).forEach((k) => flatten(JSON.parse(JSON.stringify(docs[k], replacer)), [k], out)); return out; }
  function diffDocs(before, after) {
    const a = flatDocs(before), b = flatDocs(after), keys = new Set(Object.keys(a).concat(Object.keys(b))), out = [];
    keys.forEach((k) => {
      const x = a[k], y = b[k];
      if (JSON.stringify(x === undefined ? null : x) === JSON.stringify(y === undefined ? null : y) && (k in a) === (k in b)) return;
      if (/(^| › )(updatedAt|updatedBy)$/.test(k)) return;
      out.push({ path: k, before: k in a ? x : null, after: k in b ? y : null, added: !(k in a), removed: !(k in b) });
    });
    return out.sort((p, q) => p.path.localeCompare(q.path));
  }

  async function loadSnapshot(id) {
    id = clip(id, 100);
    if (!id || /\//.test(id)) throw new Error('Point de sauvegarde introuvable.');
    const s = await db.collection(HISTORY).doc(id).get();
    if (!s.exists) throw new Error('Point de sauvegarde introuvable.');
    const d = s.data() || {};
    if (typeof d.docsJson !== 'string') throw new Error('Cette ligne de l’historique n’a pas de copie à restaurer.');
    return { id, meta: d, docs: JSON.parse(d.docsJson) };
  }

  async function history(body) {
    const limit = Math.min(Math.max(parseInt(body && body.limit, 10) || 50, 1), 100);
    let q = db.collection(HISTORY).orderBy('at', 'desc').limit(limit);
    if (typeof q.select === 'function') q = q.select('at', 'adminUid', 'kind', 'label', 'docCount', 'reason', 'restoredFrom', 'bytes');
    const snap = await q.get();
    return { success: true, items: snap.docs.map((d) => { const x = d.data() || {}; return { id: d.id, at: x.at, kind: x.kind, label: x.label, docCount: x.docCount || 0, reason: x.reason || '', restoredFrom: x.restoredFrom || '', restorable: x.kind !== 'restore' }; }) };
  }

  async function diff(body) {
    const snap = await loadSnapshot(body && body.id);
    const now = await collectConfig();
    const list = diffDocs(snap.docs, now);
    return { success: true, id: snap.id, label: snap.meta.label, at: snap.meta.at, total: list.length, changes: list.slice(0, 300), truncated: list.length > 300 };
  }

  async function restore(body) {
    body = body || {};
    const reason = clip(body.reason, 300);
    if (body.confirm !== true) throw new Error('Confirmation manquante : restaurer remplace les prix et les ID fournisseur actuels.');
    if (reason.length < 3) throw new Error('Écris en quelques mots pourquoi tu restaures (3 lettres minimum).');
    const snap = await loadSnapshot(body.id);
    const current = await collectConfig();
    const before = await takeSnapshot({ label: 'Avant restauration de « ' + clip(snap.meta.label, 80) + ' »', kind: 'before_restore' });
    const keys = Object.keys(snap.docs);
    let n = 0;
    for (let i = 0; i < keys.length; i += 400) {
      const batch = db.batch();
      keys.slice(i, i + 400).forEach((k) => {
        const slash = k.indexOf('/'); if (slash < 1) return;
        const col = k.slice(0, slash), id = k.slice(slash + 1);
        if (!(COLLECTIONS.indexOf(col) >= 0 || (col === 'app_config' && APP_CONFIG_DOCS.indexOf(id) >= 0))) return;   // jamais en dehors de la configuration
        if (col === 'pricing' && EXCLUDED_PRICING.has(id)) return;
        batch.set(db.collection(col).doc(id), JSON.parse(JSON.stringify(snap.docs[k]), reviver));
        n++;
      });
      await batch.commit();
    }
    const keptNewer = Object.keys(current).filter((k) => !(k in snap.docs));
    await db.collection(HISTORY).add({ at: nowIso(), adminUid: ADMIN_UID, kind: 'restore', label: 'Restauration de « ' + clip(snap.meta.label, 80) + ' » (' + String(snap.meta.at || '').slice(0, 16).replace('T', ' ') + ')', restoredFrom: snap.id, reason, docCount: n, beforeId: before.id });
    try { await db.collection('admin_audit').add({ at: nowIso(), adminUid: ADMIN_UID, action: 'pricing_restore', detail: JSON.stringify({ from: snap.id, docs: n, reason }).slice(0, 500) }); } catch (e) { /* journal facultatif */ }
    return { success: true, restored: n, keptNewer, beforeId: before.id };
  }

  // --- Vue d'ensemble ---
  async function overview(body) {
    const { SERVICE_CATALOG, PLATFORMS } = catalog;
    const [pricingSnap, mapSnap, siteSnap, mockSnap, acadSnap] = await Promise.all([
      db.collection('pricing').get(), db.collection('service_map').get(),
      db.collection('pricing').doc('site').get(), db.collection('app_config').doc('mockup_ai').get(), db.collection('app_config').doc('academy_ai').get()
    ]);
    const overrides = {}; pricingSnap.forEach((d) => { const s = (d.data() || {}).services; if (Array.isArray(s)) overrides[d.id] = s; });
    const map = {}; mapSnap.forEach((d) => { map[d.id] = d.data() || {}; });
    const price = (pid, svc) => { const o = (overrides[pid] || []).find((x) => x && x.type === svc.type); const p = (o && o.price) || svc.price; return { standard: r2(p.standard), premium: r2(p.premium), vip: r2(p.vip) }; };
    // Même règle que le serveur au moment de la commande (place-smm-order.js) : si la plateforme et le type existent dans Firestore,
    // Firestore décide (même pour une case vide) ; sinon on retombe sur le fichier de secours embarqué.
    const idOf = (pid, type, q) => {
      const t = map[pid] && map[pid][type];
      if (t && Object.prototype.hasOwnProperty.call(t, q)) { const v = t[q]; return v === null || v === undefined || v === '' ? null : v; }
      const f = fallbackMap && fallbackMap[pid] && fallbackMap[pid][type];
      const v = f && f[q];
      return v === null || v === undefined || v === '' ? null : v;
    };

    // Coût fournisseur réellement observé (90 derniers jours) : coût facturé par le fournisseur ÷ quantité, par ID fournisseur.
    const since = new Date(clock() - 90 * 86400000).toISOString();
    let obs = {}, ordersRead = 0, truncated = false;
    try {
      const snap = await db.collection('orders').where('createdAt', '>=', since).orderBy('createdAt', 'desc').limit(3001).get();
      let docs = snap.docs; if (docs.length > 3000) { truncated = true; docs = docs.slice(0, 3000); }
      ordersRead = docs.length;
      docs.forEach((d) => {
        const o = d.data() || {}, qty = Number(o.quantity), cost = Number(o.mtpCost), pr = Number(o.price);
        if (o.mtpServiceId == null || !(qty > 0) || !Number.isFinite(cost) || !Number.isFinite(pr)) return;
        if (o.mtpCurrency && String(o.mtpCurrency).toUpperCase() !== 'USD') return;
        const k = String(o.mtpServiceId), g = obs[k] || (obs[k] = { orders: 0, qty: 0, cost: 0, revenue: 0 });
        g.orders++; g.qty += qty; g.cost += cost; g.revenue += pr;
      });
    } catch (e) { obs = {}; }
    const observedFor = (id) => {
      const g = id != null ? obs[String(id)] : null; if (!g || !g.qty) return null;
      const c = g.cost / g.qty * 1000, s = g.revenue / g.qty * 1000;
      return { orders: g.orders, costPer1k: r2(c), sellPer1k: r2(s), marginPct: s > 0 ? Math.round((s - c) / s * 1000) / 10 : null };
    };

    const platforms = PLATFORMS.filter((p) => SERVICE_CATALOG[p.id]).map((p) => {
      let missing = 0, below = 0, total = 0;
      SERVICE_CATALOG[p.id].forEach((svc) => {
        const pr = price(p.id, svc);
        QUALITIES.forEach((q) => {
          total++; const id = idOf(p.id, svc.type, q);
          if (id === null) missing++;
          const ob = observedFor(id); if (ob && pr[q] < ob.costPer1k) below++;
        });
      });
      return { id: p.id, name: p.name, services: SERVICE_CATALOG[p.id].length, combos: total, missingIds: missing, belowCost: below };
    });
    const want = String((body && body.platform) || '');
    const pid = platforms.some((p) => p.id === want) ? want : (platforms[0] && platforms[0].id);
    const rows = (SERVICE_CATALOG[pid] || []).map((svc) => {
      const pr = price(pid, svc), ids = {}, observed = {}, margin = {};
      QUALITIES.forEach((q) => {
        ids[q] = idOf(pid, svc.type, q); const ob = observedFor(ids[q]); observed[q] = ob;
        // marge calculée sur le prix de vente ACTUEL contre le coût fournisseur observé (aucun chiffre sans commande réelle derrière)
        margin[q] = ob && pr[q] > 0 ? Math.round((pr[q] - ob.costPer1k) / pr[q] * 1000) / 10 : null;
      });
      const shared = ids.standard !== null && ids.standard === ids.premium && ids.premium === ids.vip;
      return { type: svc.type, label: svc.label, min: svc.min, max: svc.max, prices: pr, ids, observed, margin, sharedId: shared };
    });

    const sd = siteSnap.exists ? siteSnap.data() : {}, md = mockSnap.exists ? mockSnap.data() : {};
    const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
    const acad = academyConfig ? academyConfig(acadSnap.exists ? acadSnap.data() : {}) : {};
    const others = [
      { group: 'Sites et entreprises', id: 'premiumPriceMonth', label: 'Site Premium (1 mois)', value: num(sd.premiumPriceMonth), fallback: 20, unit: '$', where: 'Prix Site & Entreprise' },
      { group: 'Sites et entreprises', id: 'domainPriceMonth', label: 'Domaine (par mois)', value: num(sd.domainPriceMonth), fallback: 4, unit: '$', where: 'Prix Site & Entreprise' },
      { group: 'Sites et entreprises', id: 'businessProPrice', label: 'Entreprise Pro (1 mois)', value: num(sd.businessProPrice), fallback: 15, unit: '$', where: 'Prix Site & Entreprise' },
      { group: 'Maquettes IA', id: 'mockupFree', label: 'Essais gratuits par personne', value: num(md.freeQuota), fallback: null, unit: '', where: 'Monétisation' },
      { group: 'Maquettes IA', id: 'mockupPrice', label: 'Prix d’une génération', value: num(md.priceUsd), fallback: null, unit: '$', where: 'Monétisation' },
      { group: 'Académie', id: 'pathCertPrice', label: 'Certificat de fin de parcours', value: num(acad.pathCertPrice), fallback: 0, unit: '$', where: 'Académie' },
      { group: 'Académie', id: 'coursePackPrice', label: 'Cours complet à télécharger', value: num(acad.coursePackPrice), fallback: 2.5, unit: '$', where: 'Académie' },
      { group: 'Académie', id: 'plusPriceMonth', label: 'Formule Plus (1 mois)', value: num(acad.plusPriceMonth), fallback: 5, unit: '$', where: 'Académie' }
    ].map((o) => Object.assign(o, { isDefault: o.value === null }));

    const alerts = [];
    const missing = platforms.reduce((t, p) => t + p.missingIds, 0), below = platforms.reduce((t, p) => t + p.belowCost, 0);
    if (missing) alerts.push({ level: 'warn', text: missing + ' combinaison(s) service/qualité n’ont pas d’ID fournisseur : ces commandes ne sont pas automatisées.' });
    if (below) alerts.push({ level: 'bad', text: below + ' prix de vente sont plus bas que le coût fournisseur observé : chaque commande perd de l’argent.' });
    return { success: true, platforms, platform: pid, rows, others, commissions: commissions || [], alerts, observed: { ordersRead, truncated, days: 90 } };
  }

  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    switch (body.op) {
      case 'px_overview': return overview(body);
      case 'px_history': return history(body);
      case 'px_diff': return diff(body);
      case 'px_restore': return restore(body);
      case 'px_snapshot': {
        const kind = body.auto === true ? 'before_change' : 'manual';
        const r = await takeSnapshot({ label: body.label, kind, dedupeSeconds: kind === 'before_change' ? 20 : 0 });
        return Object.assign({ success: true }, r);
      }
      default: throw new Error('Opération inconnue.');
    }
  }

  return { op, overview, history, diff, restore, takeSnapshot, collectConfig, diffDocs, COLLECTIONS, APP_CONFIG_DOCS };
}

module.exports = { createPricingCenter };
