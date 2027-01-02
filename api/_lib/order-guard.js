/* =========================================================
   GARDE-FOUS DES COMMANDES — Coeurnoh Universe ↔ MoreThanPanel
   Tout ce qui protège l'argent AVANT et PENDANT une commande de service :
   1) Anti double-facturation : la même commande (même client, même lien, même service, même quantité) envoyée deux fois en moins de
      45 secondes (double clic, réseau lent) ne crée PAS une deuxième commande ni un deuxième débit : on renvoie la première.
   2) Quarantaine : un service dont l'ID n'existe plus chez le fournisseur (dernière lecture en direct), ou que le fournisseur vient de
      refuser (« Incorrect service ID »), est suspendu pour les NOUVELLES commandes — refus AVANT paiement, message clair, rien n'est débité.
      La suspension se lève toute seule (1 h pour un refus du fournisseur, dès que l'ID réapparaît pour une absence confirmée) ou
      avec le bouton « Libérer » du Centre de maintenance. Les commandes déjà passées ne sont jamais touchées.
   3) Fonds insuffisants chez le fournisseur : toutes les NOUVELLES commandes sont suspendues 30 minutes (au lieu de débiter puis rembourser
      chaque client), et l'administrateur est prévenu.
   4) Vente à perte : si le coût actuel du fournisseur dépasse le prix facturé au client, la commande est refusée avant paiement
      (réglage « Refuser les ventes à perte », activé par défaut).
   Aucune de ces règles ne modifie un solde, un paiement ou une commande existante.
   ========================================================= */
'use strict';

const crypto = require('crypto');

const LOCK_COL = 'order_locks';
const LOG_COL = 'order_guard_log';
const EVENTS_COL = 'order_events';
const QUAR = { col: 'provider_watch', doc: 'quarantine' };
const SNAP = { col: 'provider_watch', doc: 'snapshot' };
const SETTINGS = { col: 'app_config', doc: 'service_manager' };
const DUP_WINDOW_MS = 45000;
const ID_QUARANTINE_MS = 60 * 60000;
const GLOBAL_QUARANTINE_MS = 30 * 60000;
const MEMO_MS = 20000;

const DEFAULT_GUARD = { blockLoss: true, autoRefund: true };

const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const MSG_SUSPENDED = 'Ce service est momentanément suspendu pour vérification chez notre fournisseur. Rien n’a été débité. Réessaie un peu plus tard.';
const MSG_GLOBAL = 'Les commandes de services sont momentanément suspendues (vérification en cours). Rien n’a été débité. Réessaie dans quelques minutes.';

/* Empreinte d'une commande : même client + même cible + même service + même quantité. */
function dedupeKey(o) {
  const parts = [o.uid, o.platform, o.type, o.quality, String(o.link || '').trim().toLowerCase(), Number(o.quantity) || 0].map((x) => String(x == null ? '' : x));
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex');
}

/* Faut-il traiter cette commande comme un doublon d'une commande déjà enregistrée ? */
function lockVerdict(lock, nowMs, windowMs) {
  const w = windowMs || DUP_WINDOW_MS;
  if (!lock || !lock.orderId) return { duplicate: false };
  const at = Date.parse(lock.at);
  if (!isFinite(at) || nowMs - at >= w || nowMs < at - 5000) return { duplicate: false };
  return { duplicate: true, orderId: String(lock.orderId), ageSec: Math.max(0, Math.round((nowMs - at) / 1000)) };
}

/* Quarantaine : { global: {until, reason}, ids: { "<id>": {until, reason, at} } } — seules les entrées encore valides comptent. */
function parseQuarantine(d, nowMs) {
  d = d && typeof d === 'object' ? d : {};
  const out = { global: null, ids: {} };
  const g = d.global;
  if (g && Number(g.until) > nowMs) out.global = { until: Number(g.until), reason: clip(g.reason, 200), at: g.at || null };
  const ids = d.ids && typeof d.ids === 'object' ? d.ids : {};
  Object.keys(ids).forEach((id) => {
    const e = ids[id];
    if (e && Number(e.until) > nowMs) out.ids[String(id)] = { until: Number(e.until), reason: clip(e.reason, 200), at: e.at || null, kind: clip(e.kind, 20), platform: clip(e.platform, 40), type: clip(e.type, 40), quality: clip(e.quality, 20) };
  });
  return out;
}

/* Verdict avant paiement. `snapshot` = dernière lecture en direct des services suivis ({ "<id>": {r, x, …} }). */
function preOrderVerdict(o) {
  const id = o.serviceId == null ? '' : String(o.serviceId), now = o.nowMs || Date.now(), guard = Object.assign({}, DEFAULT_GUARD, o.guard || {});
  const q = o.quarantine || { global: null, ids: {} };
  if (q.global) return { ok: false, code: 'global', clientMessage: MSG_GLOBAL, adminNote: 'Commandes suspendues : ' + (q.global.reason || 'fonds insuffisants chez le fournisseur') + '.' };
  if (id && q.ids[id]) return { ok: false, code: 'quarantine', clientMessage: MSG_SUSPENDED, adminNote: 'ID ' + id + ' en quarantaine : ' + (q.ids[id].reason || 'refusé par le fournisseur') + '.' };
  const s = o.snapshot && id && Object.prototype.hasOwnProperty.call(o.snapshot, id) ? o.snapshot[id] : undefined;
  if (s && s.x) return { ok: false, code: 'absent', clientMessage: MSG_SUSPENDED, adminNote: 'ID ' + id + ' absent de la dernière liste du fournisseur.' };
  if (s && guard.blockLoss !== false && typeof s.r === 'number' && isFinite(s.r) && s.r > 0) {
    const qty = Number(o.quantity) || 0, cost = s.r / 1000 * qty, price = Number(o.chargePrice) || 0;
    if (qty > 0 && price > 0 && cost - price > 0.005) return { ok: false, code: 'loss', clientMessage: MSG_SUSPENDED, adminNote: 'Vente à perte évitée : le fournisseur coûte ' + r2(cost) + ' $ pour cette commande, prix client ' + r2(price) + ' $ (ID ' + id + ').' };
  }
  void now;
  return { ok: true };
}

/* Un refus du fournisseur doit-il suspendre le service ? → 'service' | 'balance' | null (voir classifyProviderError). */
function quarantineKind(kind) { return kind === 'service' ? 'service' : kind === 'balance' ? 'balance' : null; }

/* Journal d'une commande (une ligne par événement : création, envoi, refus, remboursement, terminée…). Jamais bloquant. */
function eventEntry(e) {
  return { orderId: String(e.orderId || ''), uid: String(e.uid || ''), at: e.at || new Date().toISOString(), kind: clip(e.kind, 30), from: clip(e.from, 30), to: clip(e.to, 30), amount: Number.isFinite(Number(e.amount)) ? r2(e.amount) : null, note: clip(e.note, 300) };
}
async function journal(db, e) {
  try { await db.collection(EVENTS_COL).add(eventEntry(e)); return true; } catch (err) { return false; }
}

function createOrderGuard({ db, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const memo = { snap: { at: 0, v: null }, quar: { at: 0, v: null }, set: { at: 0, v: null } };

  async function readQuarantineRaw() {
    try { const s = await db.collection(QUAR.col).doc(QUAR.doc).get(); return s.exists ? s.data() || {} : {}; } catch (e) { return {}; }
  }
  async function quarantine(fresh) {
    if (!fresh && memo.quar.v && clock() - memo.quar.at < MEMO_MS) return memo.quar.v;
    const v = parseQuarantine(await readQuarantineRaw(), clock());
    memo.quar = { at: clock(), v };
    return v;
  }
  async function snapshotServices(fresh) {
    if (!fresh && memo.snap.v && clock() - memo.snap.at < MEMO_MS) return memo.snap.v;
    let v = null;
    try { const s = await db.collection(SNAP.col).doc(SNAP.doc).get(); v = s.exists && s.data() && s.data().services && typeof s.data().services === 'object' ? s.data().services : null; } catch (e) { v = null; }
    memo.snap = { at: clock(), v };
    return v;
  }
  async function settings(fresh) {
    if (!fresh && memo.set.v && clock() - memo.set.at < MEMO_MS) return memo.set.v;
    let v = Object.assign({}, DEFAULT_GUARD);
    try {
      const s = await db.collection(SETTINGS.col).doc(SETTINGS.doc).get(), d = s.exists ? s.data() || {} : {};
      if (d.blockLoss === true || d.blockLoss === false) v.blockLoss = d.blockLoss;
      if (d.autoRefund === true || d.autoRefund === false) v.autoRefund = d.autoRefund;
    } catch (e) { /* valeurs par défaut */ }
    memo.set = { at: clock(), v };
    return v;
  }

  /* Contrôle avant paiement. Ne bloque JAMAIS en cas de doute (lecture impossible → la commande suit son cours normal). */
  async function check(o) {
    try {
      const [quar, snap, guard] = await Promise.all([quarantine(false), snapshotServices(false), settings(false)]);
      return preOrderVerdict({ serviceId: o.serviceId, chargePrice: o.chargePrice, quantity: o.quantity, quarantine: quar, snapshot: snap || {}, guard, nowMs: clock() });
    } catch (e) { return { ok: true }; }
  }

  async function writeLog(entry) {
    try { await db.collection(LOG_COL).add(Object.assign({ at: new Date(clock()).toISOString() }, entry)); } catch (e) { /* journal facultatif */ }
  }

  /* Suspend un ID (ou tout) après un refus du fournisseur. Renvoie { created } : true seulement si la suspension n'existait pas encore
     (pour ne prévenir l'administrateur qu'une fois, pas à chaque commande refusée). */
  async function suspend({ serviceId, kind, reason, platform, type, quality }) {
    const at = new Date(clock()).toISOString(), ref = db.collection(QUAR.col).doc(QUAR.doc);
    const before = parseQuarantine(await readQuarantineRaw(), clock());
    const patch = {};
    let created = false;
    if (kind === 'balance') { created = !before.global; patch.global = { until: clock() + GLOBAL_QUARANTINE_MS, reason: clip(reason || 'fonds insuffisants chez le fournisseur', 200), at }; }
    else if (kind === 'service' && serviceId != null) { created = !before.ids[String(serviceId)]; const prev = before.ids[String(serviceId)] || {}; patch.ids = { [String(serviceId)]: { until: clock() + ID_QUARANTINE_MS, reason: clip(reason, 200) || prev.reason || '', at: created ? at : (prev.at || at), kind: 'refus', platform: clip(platform, 40) || prev.platform || '', type: clip(type, 40) || prev.type || '', quality: clip(quality, 20) || prev.quality || '' } }; }
    else return { created: false };
    await ref.set(patch, { merge: true });
    memo.quar = { at: 0, v: null };
    if (created) await writeLog({ kind: 'suspend', scope: kind, serviceId: serviceId == null ? null : String(serviceId), platform: clip(platform, 40), type: clip(type, 40), quality: clip(quality, 20), note: clip(reason, 200) });
    return { created };
  }
  /* Libère un ID (admin) ou tout (id = '*'), ou la suspension générale (id = 'global'). `note` : raison inscrite au journal (par défaut « libéré à la main »). */
  async function release(id, note) {
    const ref = db.collection(QUAR.col).doc(QUAR.doc), cur = await readQuarantineRaw();
    if (id === '*') { await ref.set({ global: null, ids: {} }); }
    else if (id === 'global') { await ref.set({ global: null }, { merge: true }); }
    else if (cur.ids && cur.ids[String(id)]) { await ref.set({ ids: { [String(id)]: { until: 0, releasedAt: new Date(clock()).toISOString() } } }, { merge: true }); }   // Firestore fusionne les sous-objets : on périme l'entrée au lieu de la retirer
    memo.quar = { at: 0, v: null };
    await writeLog({ kind: 'release', scope: id === '*' ? 'all' : String(id), note: clip(note, 200) || 'libéré à la main' });
    return true;
  }
  async function list() {
    const q = parseQuarantine(await readQuarantineRaw(), clock());
    return { global: q.global, ids: Object.keys(q.ids).map((id) => Object.assign({ id }, q.ids[id])) };
  }
  async function recentLog(n) {
    try { const s = await db.collection(LOG_COL).orderBy('at', 'desc').limit(n || 30).get(); return s.docs.map((d) => Object.assign({ id: d.id }, d.data())); } catch (e) { return []; }
  }

  return { check, suspend, release, list, recentLog, quarantine, snapshotServices, settings, writeLog };
}

module.exports = { createOrderGuard, journal, eventEntry, dedupeKey, lockVerdict, parseQuarantine, preOrderVerdict, quarantineKind, DEFAULT_GUARD, DUP_WINDOW_MS, ID_QUARANTINE_MS, GLOBAL_QUARANTINE_MS, LOCK_COL, EVENTS_COL, LOG_COL, MSG_SUSPENDED, MSG_GLOBAL };
