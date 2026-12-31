/* =========================================================
   SUIVI AUTOMATIQUE DES COMMANDES — Coeurnoh Universe ↔ MoreThanPanel
   Ce module lit l'état réel des commandes chez le fournisseur (action « status », une seule demande groupée de 100 commandes au plus,
   comme le permet la page « Multiple Orders Status » de MoreThanPanel — pas de webhook : le fournisseur ne documente que l'interrogation)
   et met à jour la commande du client :
     Completed  → « terminée » + notification au client
     Canceled   → remboursement COMPLET du client (une seule fois), reprise du revenu admin, notification
     Partial    → remboursement de la partie non livrée (prix × restant ÷ quantité, une seule fois), notification
     En cours   → on garde « en cours » et on mémorise restant / compteur de départ
     Inconnu    → rien n'est déplacé : après 3 lectures inconnues la commande passe « à vérifier » et l'admin est prévenu
   Règles de sécurité :
   - tout mouvement d'argent se fait dans une transaction Firestore qui revérifie l'état de la commande (jamais de double remboursement) ;
   - seules les commandes de l'application (sans « source » : ni panel, ni API revendeur) sont traitées ici ;
   - réglage « Rembourser automatiquement » (activé par défaut) : s'il est coupé, l'admin est prévenu et décide à la main ;
   - une commande restée « en attente » plus de 10 minutes sans numéro fournisseur passe « à vérifier » (jamais remboursée toute seule : on ne sait pas
     si le fournisseur l'a reçue) ;
   - aucune commande, aucun solde, aucun historique n'est supprimé ; chaque changement est écrit dans le journal « order_events ».
   ========================================================= */
'use strict';

const { buildWalletTxEntry } = require('./wallet-ledger');
const { journal, LOCK_COL } = require('./order-guard');

const MTP_URL = 'https://morethanpanel.com/api/v2';
const STALE_MS = 60000;               // une commande en cours est relue au plus une fois par minute
const BATCH_MAX = 100;                // limite documentée du statut groupé
const PENDING_STUCK_MS = 10 * 60000;  // « en attente » sans numéro fournisseur au-delà de 10 min → à vérifier
const LOCK_KEEP_MS = 24 * 3600000;    // les verrous anti-doublon plus vieux qu'un jour sont supprimés
const RUN_GAP_MS = 2 * 60000;         // écart minimal entre deux passages déclenchés par des visites
const MAX_UNKNOWN = 3;                // lectures « statut inconnu » avant de passer à vérifier
const MAX_ERRORS = 3;                 // lectures « commande introuvable » avant de passer à vérifier
const STATE = { col: 'provider_watch', doc: 'order_sync' };

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

/* Statut du fournisseur → famille. Seuls les statuts documentés/standards déclenchent un mouvement d'argent. */
function normStatus(s) {
  const t = String(s == null ? '' : s).trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (t === 'completed' || t === 'complete') return 'completed';
  if (t === 'partial') return 'partial';
  if (t === 'canceled' || t === 'cancelled' || t === 'refunded') return 'canceled';
  if (t === 'pending' || t === 'processing' || t === 'in progress' || t === 'inprogress') return 'running';
  return 'unknown';
}

/* Montant à rendre pour une livraison partielle : prix × restant ÷ quantité, jamais plus que le prix, au centime. */
function partialRefundAmount(price, quantity, remains) {
  const p = Number(price), q = Number(quantity), r = Number(remains);
  if (!(p > 0) || !(q > 0) || !(r > 0) || r > q) return null;
  return Math.min(r2(p), r2(p * r / q));
}

function createOrderSync({ db, ADMIN_UID, key, fetchFn, notify, push, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const iso = () => new Date(clock()).toISOString();
  const doFetch = fetchFn || (typeof fetch === 'function' ? fetch : null);
  const apiKey = typeof key === 'function' ? key : () => process.env.MTP_API_KEY;

  async function settings() {
    let autoRefund = true;
    try { const s = await db.collection('app_config').doc('service_manager').get(); if (s.exists && s.data().autoRefund === false) autoRefund = false; } catch (e) { /* défaut */ }
    return { autoRefund };
  }

  async function tell(uid, title, body) {
    try { await db.collection('notifications').add({ uid, title: clip(title, 120), body: clip(body, 400), type: 'order', url: '/', read: false, createdAt: iso() }); } catch (e) { /* cloche indisponible */ }
    if (push) { try { await push(uid, clip(title, 120), clip(body, 160), '/', { category: 'activity' }); } catch (e) { /* push facultatif */ } }
  }

  /* Applique la réponse du fournisseur à UNE commande. `j` = objet de réponse de cette commande. Renvoie { to, amount, changed }. */
  async function applyOne(orderRef, j, cfg) {
    cfg = cfg || await settings();
    const res = { to: null, amount: 0, changed: false, notify: null };
    const at = iso();
    await db.runTransaction(async (tx) => {
      res.to = null; res.amount = 0; res.changed = false; res.notify = null;   // la transaction peut être rejouée
      const snap = await tx.get(orderRef);
      if (!snap.exists) return;
      const o = snap.data();
      if (o.status !== 'processing' || o.source) return;   // déjà traitée ou hors périmètre : on ne touche à rien
      const upd = { checkedAt: at };

      if (!j || typeof j !== 'object' || j.error) {
        const n = (Number(o.syncErrors) || 0) + 1;
        upd.syncErrors = n;
        if (n >= MAX_ERRORS) { upd.status = 'pending_review'; upd.debugReason = 'Le fournisseur ne retrouve pas cette commande (« ' + clip(j && j.error, 80) + ' ») : vérifier chez le fournisseur avant tout remboursement.'; res.to = 'pending_review'; res.notify = 'admin_review'; }
        tx.update(orderRef, upd); res.changed = n >= MAX_ERRORS;
        return;
      }

      upd.syncErrors = 0;
      upd.providerStatus = clip(j.status, 30);
      if (j.remains != null) upd.remains = clip(j.remains, 12);
      if (j.start_count != null) upd.startCount = clip(j.start_count, 12);
      const ch = parseFloat(j.charge);
      if (isFinite(ch) && ch >= 0 && j.charge !== '' && j.charge != null) { upd.mtpCost = ch; upd.mtpCurrency = clip(j.currency || o.mtpCurrency || 'USD', 8); }
      const fam = normStatus(j.status);

      if (fam === 'running') { tx.update(orderRef, upd); return; }

      if (fam === 'unknown') {
        const n = (Number(o.unknownCount) || 0) + 1;
        upd.unknownCount = n;
        if (n >= MAX_UNKNOWN) { upd.status = 'pending_review'; upd.debugReason = 'Statut du fournisseur non reconnu (« ' + clip(j.status, 40) + ' ») : vérifier chez le fournisseur.'; res.to = 'pending_review'; res.notify = 'admin_review'; res.changed = true; }
        tx.update(orderRef, upd);
        return;
      }

      if (fam === 'completed') {
        upd.status = 'completed'; upd.completedAt = at; upd.remains = '0';
        tx.update(orderRef, upd);
        res.to = 'completed'; res.changed = true; res.notify = 'done';
        return;
      }

      // Annulée ou partielle : mouvement d'argent possible → on prépare toutes les lectures AVANT d'écrire.
      let refundAmount = 0, full = false;
      if (fam === 'canceled') { refundAmount = r2(o.price); full = true; }
      else {
        const part = partialRefundAmount(o.price, o.quantity, j.remains);
        if (part === null) {
          upd.status = 'partial'; upd.debugReason = 'Livraison partielle : le restant n’a pas pu être calculé, remboursement à vérifier.';
          tx.update(orderRef, upd); res.to = 'partial'; res.changed = true; res.notify = 'admin_review'; return;
        }
        refundAmount = part; full = part >= r2(o.price) - 0.005;
      }
      if (!cfg.autoRefund || o.refunded === true || o.partialRefunded === true || !(refundAmount > 0)) {
        upd.status = fam === 'canceled' ? 'pending_review' : 'partial';
        upd.debugReason = (fam === 'canceled' ? 'Annulée par le fournisseur' : 'Livraison partielle') + ' : remboursement à faire à la main (remboursement automatique désactivé ou déjà fait).';
        tx.update(orderRef, upd); res.to = upd.status; res.changed = true; res.notify = 'admin_review'; return;
      }
      const uRef = db.collection('users').doc(o.uid), aRef = db.collection('users').doc(ADMIN_UID);
      const uSnap = await tx.get(uRef);
      const aSnap = o.uid !== ADMIN_UID ? await tx.get(aRef) : null;
      if (!uSnap.exists) {
        upd.status = 'pending_review'; upd.debugReason = 'Compte du client introuvable : remboursement à faire à la main.';
        tx.update(orderRef, upd); res.to = 'pending_review'; res.changed = true; res.notify = 'admin_review'; return;
      }
      const nb = r2((uSnap.data().balance || 0) + refundAmount);
      tx.update(uRef, { balance: nb });
      tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: o.uid, type: 'order_refund', amount: refundAmount, balanceAfter: nb, description: full ? 'Remboursement — commande annulée par le fournisseur' : 'Remboursement partiel — partie non livrée', relatedId: orderRef.id }));
      if (o.uid !== ADMIN_UID && aSnap && aSnap.exists) {
        const na = r2((aSnap.data().balance || 0) - refundAmount);
        tx.update(aRef, { balance: na });
        tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: ADMIN_UID, type: 'order_income_reversed', amount: -refundAmount, balanceAfter: na, description: full ? 'Commande annulée, revenu repris' : 'Livraison partielle, revenu repris au prorata', relatedId: orderRef.id }));
      }
      if (full) { upd.status = 'refunded'; upd.refunded = true; upd.refundedAt = at; upd.debugReason = 'Annulée par le fournisseur : remboursée automatiquement.'; }
      else { upd.status = 'partial'; upd.partialRefunded = true; upd.partialRefund = refundAmount; upd.partialRefundedAt = at; upd.debugReason = 'Livraison partielle : ' + refundAmount.toFixed(2) + ' $ remboursés pour la partie non livrée.'; }
      tx.update(orderRef, upd);
      res.to = upd.status; res.amount = refundAmount; res.changed = true; res.notify = full ? 'refunded' : 'partial';
    });
    return res;
  }

  /* Après la transaction : journal + notifications (jamais bloquants). */
  async function after(orderRef, o, r) {
    if (!r || !r.changed) return;
    await journal(db, { orderId: orderRef.id, uid: o.uid, kind: r.notify === 'admin_review' ? 'review' : (r.to === 'completed' ? 'completed' : 'refund'), from: 'processing', to: r.to, amount: r.amount || null, note: r.notify === 'admin_review' ? 'À vérifier à la main.' : (r.to === 'completed' ? 'Terminée chez le fournisseur.' : 'Remboursement automatique selon le fournisseur.') });
    const label = clip((o.platform || '') + ' — ' + (o.service || ''), 100);
    if (r.notify === 'done') await tell(o.uid, 'Commande terminée', label + ' : ta commande est terminée.');
    else if (r.notify === 'refunded') await tell(o.uid, 'Commande remboursée', label + ' : le fournisseur n’a pas pu la réaliser, ' + r.amount.toFixed(2) + ' $ ont été remis dans ton portefeuille.');
    else if (r.notify === 'partial') await tell(o.uid, 'Commande livrée en partie', label + ' : la partie non livrée t’a été remboursée (' + r.amount.toFixed(2) + ' $).');
  }

  /* Lecture groupée chez le fournisseur : { "<id>": {status, remains, …} | {error} }. */
  async function fetchStatuses(ids) {
    if (!doFetch || !apiKey()) throw new Error('Clé fournisseur absente.');
    const res = await doFetch(MTP_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key: apiKey(), action: 'status', orders: ids.join(',') }), signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(9000) : undefined });
    const j = await res.json();
    if (!j || typeof j !== 'object') throw new Error('Réponse illisible.');
    if (j.error && !ids.some((id) => j[id])) throw new Error(String(j.error));
    return j;
  }

  async function readState() { try { const s = await db.collection(STATE.col).doc(STATE.doc).get(); return s.exists ? s.data() || {} : {}; } catch (e) { return {}; } }

  /* Passage complet. opts : { limit, force, gapMs }. Ne fait rien si un passage récent existe (sauf force). */
  async function syncOrders(opts) {
    opts = opts || {};
    const t = clock();
    const st = await readState();
    if (!opts.force && st.lastAt && t - Date.parse(st.lastAt) < (opts.gapMs == null ? RUN_GAP_MS : opts.gapMs)) return { success: true, ran: false, skipped: 'recent' };
    if (!opts.force && st.lockUntil && st.lockUntil > t) return { success: true, ran: false, skipped: 'busy' };
    try { await db.collection(STATE.col).doc(STATE.doc).set(Object.assign({}, st, { lockUntil: t + 60000, lastAt: iso() })); } catch (e) { /* état indisponible : on continue */ }

    const out = { success: true, ran: true, checked: 0, completed: 0, refunded: 0, partial: 0, review: 0, stuck: 0, unchanged: 0, errors: 0, refundedAmount: 0, error: '' };
    const cfg = await settings();
    try {
      const snap = await db.collection('orders').where('status', '==', 'processing').limit(400).get();
      let docs = snap.docs.filter((d) => { const o = d.data(); return o.mtpOrderId != null && String(o.mtpOrderId) !== '' && !o.source && (opts.force || t - Date.parse(o.checkedAt || o.sentAt || o.createdAt || 0) > STALE_MS); });
      docs.sort((a, b) => String(a.data().checkedAt || a.data().createdAt || '').localeCompare(String(b.data().checkedAt || b.data().createdAt || '')));
      docs = docs.slice(0, Math.min(BATCH_MAX, Math.max(1, opts.limit || 60)));
      if (docs.length) {
        let map = null;
        try { map = await fetchStatuses(docs.map((d) => String(d.data().mtpOrderId))); } catch (e) { out.error = clip(e.message, 160); out.errors++; }
        if (map) {
          for (const d of docs) {
            const o = d.data();
            try {
              const r = await applyOne(d.ref, map[String(o.mtpOrderId)], cfg);
              out.checked++;
              if (!r.changed) { out.unchanged++; continue; }
              await after(d.ref, o, r);
              if (r.to === 'completed') out.completed++;
              else if (r.to === 'refunded') { out.refunded++; out.refundedAmount = r2(out.refundedAmount + r.amount); }
              else if (r.to === 'partial') { out.partial++; out.refundedAmount = r2(out.refundedAmount + r.amount); if (r.notify === 'admin_review') out.review++; }
              else if (r.to === 'pending_review') out.review++;
            } catch (e) { out.errors++; }
          }
        }
      }
      // Commandes restées « en attente » sans numéro fournisseur : on ne sait pas si le fournisseur les a reçues → à vérifier, jamais remboursées toutes seules.
      const pend = await db.collection('orders').where('status', '==', 'pending').limit(100).get();
      for (const d of pend.docs) {
        const o = d.data();
        if (o.source || o.mtpOrderId || !o.mtpServiceId || t - Date.parse(o.createdAt || 0) < PENDING_STUCK_MS) continue;
        try {
          await d.ref.update({ status: 'pending_review', debugReason: 'La commande n’a jamais reçu de numéro du fournisseur (coupure en cours d’envoi ?) : vérifier chez le fournisseur avant tout remboursement.' });
          await journal(db, { orderId: d.id, uid: o.uid, kind: 'review', from: 'pending', to: 'pending_review', note: 'Restée en attente plus de 10 minutes sans numéro du fournisseur.' });
          out.stuck++;
        } catch (e) { out.errors++; }
      }
      // Ménage : verrous anti-doublon de plus d'un jour.
      try {
        const old = await db.collection(LOCK_COL).where('at', '<', new Date(t - LOCK_KEEP_MS).toISOString()).limit(50).get();
        await Promise.all(old.docs.map((d) => d.ref.delete()));
      } catch (e) { /* ménage facultatif */ }
    } catch (e) { out.error = out.error || clip(e.message, 160); out.errors++; }

    const needs = out.review + out.stuck;
    if (notify && (needs > 0 || out.refunded > 0 || out.partial > 0)) {
      const lines = [];
      if (out.refunded) lines.push(out.refunded + ' commande(s) annulée(s) par le fournisseur : clients remboursés automatiquement (' + out.refundedAmount.toFixed(2) + ' $ au total avec les parties non livrées).');
      else if (out.partial) lines.push(out.partial + ' commande(s) livrée(s) en partie : parties non livrées remboursées (' + out.refundedAmount.toFixed(2) + ' $).');
      if (needs) lines.push(needs + ' commande(s) à vérifier à la main (Centre de maintenance).');
      try { await notify({ title: needs ? 'Commandes à vérifier' : 'Commandes remboursées automatiquement', body: lines.join('\n') }); } catch (e) { /* alerte facultative */ }
    }
    try { await db.collection(STATE.col).doc(STATE.doc).set({ lastAt: iso(), lockUntil: 0, lastResult: { checked: out.checked, completed: out.completed, refunded: out.refunded, partial: out.partial, review: out.review, stuck: out.stuck, errors: out.errors, error: out.error, at: iso() } }); } catch (e) { /* état indisponible */ }
    return out;
  }

  async function lastRun() { const s = await readState(); return s.lastResult || null; }

  return { syncOrders, applyOne, after, lastRun, settings, tell };
}

module.exports = { createOrderSync, normStatus, partialRefundAmount, STALE_MS, BATCH_MAX, PENDING_STUCK_MS, MAX_UNKNOWN, MAX_ERRORS, RUN_GAP_MS };
