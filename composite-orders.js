/* =========================================================
   COMMANDES COMPOSÉES (forfaits « bundle » et packs « package ») — Coeurnoh Universe ↔ MoreThanPanel
   Un forfait = plusieurs services d'un même réseau achetés ensemble (ex. 200 abonnés + 200 likes + 200 vues).
   Avant : le client choisissait lui-même le prix (jamais vérifié) et l'administrateur faisait tout à la main.
   Maintenant, quand c'est possible, chaque élément est envoyé au fournisseur automatiquement, avec les mêmes protections que les services seuls.

   RÈGLES (toutes testées) :
   - le prix est TOUJOURS recalculé ici (forfait : prix personnalisé de l'admin, sinon somme des prix « standard » − 10 % ; pack : prix du pack) ;
   - un élément = un service du catalogue, qualité « standard », quantité dans les limites du fournisseur, sinon le forfait reste MANUEL (rien n'est inventé) ;
   - « abonnés » demande le lien du PROFIL ; likes / vues / partages… demandent le lien de la PUBLICATION. Un forfait mixte a donc besoin des deux liens ;
     un ancien affichage qui n'envoie qu'un lien pour un forfait mixte reste traité à la main (on ne devine pas) ;
   - le prix payé est réparti entre les éléments (au centime près, somme exacte) : c'est la base de tout remboursement ;
   - un élément refusé (jamais créé chez le fournisseur) → sa part est remboursée tout de suite ;
     annulé → sa part est remboursée ; livré en partie → remboursement au prorata de SA part ; chaque élément ne peut être remboursé qu'UNE fois ;
   - réponse douteuse (réseau, illisible, sans numéro) → l'élément passe « à vérifier », AUCUN remboursement automatique ;
   - statut de la commande = reflet des éléments : à vérifier > en cours > remboursée / partielle / terminée.
   ========================================================= */
'use strict';

const catalog = require('../../catalog-data.js');
const { buildWalletTxEntry } = require('./wallet-ledger');

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

/* Prix du catalogue tels qu'ils sont AU CHARGEMENT (avant toute surcharge faite ailleurs dans la même instance du serveur). */
const BASE = {};
Object.keys(catalog.SERVICE_CATALOG).forEach((pid) => { BASE[pid] = catalog.SERVICE_CATALOG[pid].map((s) => ({ type: s.type, min: s.min, max: s.max, price: JSON.parse(JSON.stringify(s.price)) })); });

const TERMINAL = { completed: 1, canceled: 1, refused: 1, partial: 1 };
const MAX_UNKNOWN = 3, MAX_ERRORS = 3;

/* Les abonnés s'achètent avec le lien du profil / de la page / de la chaîne ; tout le reste vise un contenu précis. */
function linkKind(type) { return type === 'followers' ? 'profile' : 'content'; }

/* Packs de monétisation. Les prix DOIVENT rester identiques à MONETIZATION[...].pack.price de script.js (un test le vérifie).
   « manual » = pourquoi ce pack ne peut pas être envoyé automatiquement (dit tel quel à l'administrateur). */
const PACKS = {
  tiktok: { title: 'Pack Monétisation TikTok', price: 89, items: catalog.PACK_ITEMS.tiktok.map((x) => ({ type: x.type, qty: x.qty })) },
  spotify: { title: 'Pack Visibilité Spotify', price: 35, items: catalog.PACK_ITEMS.spotify.map((x) => ({ type: x.type, qty: x.qty })) },
  youtube: { title: 'Pack Monétisation YouTube', price: 149, manual: '4 500 heures de visionnage dépassent le maximum du fournisseur par commande (4 000).' },
  facebook: { title: 'Pack Monétisation Facebook', price: 129, manual: '« minutes vues » : aucun service correspondant dans le catalogue.' },
  instagram: { title: 'Pack Engagement Instagram', price: 39, manual: 'likes « répartis sur tes publications » : une commande automatique vise une seule publication.' },
  twitch: { title: 'Pack Affiliate Twitch', price: 45, manual: '« viewers moyens boostés » : aucun service correspondant dans le catalogue.' }
};

function standardPrice(platform, type, serviceOverrides) {
  const ov = (serviceOverrides && Array.isArray(serviceOverrides[platform]) ? serviceOverrides[platform] : []).find((x) => x && x.type === type && x.price);
  const base = (BASE[platform] || []).find((x) => x.type === type);
  const p = ov ? ov.price : (base ? base.price : null);
  const v = p ? Number(p.standard) : NaN;
  return isFinite(v) && v > 0 ? v : null;
}

/* Les éléments d'un forfait ou d'un pack sont-ils tous envoyables tels quels ? Sinon : { ok:false, reason } (forfait traité à la main). */
function checkItems(platform, items) {
  if (!Array.isArray(items) || !items.length) return { ok: false, reason: 'Aucun élément défini.' };
  for (const it of items) {
    const s = (BASE[platform] || []).find((x) => x.type === it.type);
    if (!s) return { ok: false, reason: 'Service « ' + it.type + ' » absent du catalogue de ce réseau.' };
    if (!Number.isInteger(it.qty) || it.qty < s.min || it.qty > s.max) return { ok: false, reason: it.qty + ' × « ' + it.type + ' » : le fournisseur accepte de ' + s.min + ' à ' + s.max + ' par commande.' };
  }
  return { ok: true, reason: '' };
}

/* Prix attendu d'un forfait (même règle que l'affichage : prix personnalisé de l'admin, sinon somme standard − 10 %). */
function expectedBundlePrice(platform, index, ctx) {
  ctx = ctx || {};
  const b = (catalog.BUNDLES[platform] || [])[index];
  if (!b) return null;
  const ov = (ctx.bundleOverrides && Array.isArray(ctx.bundleOverrides[platform]) ? ctx.bundleOverrides[platform] : []).find((o) => o && Number(o.index) === index);
  if (ov && ov.price != null && isFinite(Number(ov.price)) && Number(ov.price) > 0) return r2(Number(ov.price));
  let total = 0;
  for (const it of b.items) { const sp = standardPrice(platform, it.type, ctx.serviceOverrides); if (sp == null) return null; total += (it.qty / 1000) * sp; }
  return r2(total * 0.9);
}

/* Retrouve le forfait commandé : par son numéro (nouvel affichage), sinon par son libellé, sinon par un prix unique. null = introuvable. */
function findBundle(platform, body, ctx) {
  const list = catalog.BUNDLES[platform] || [];
  if (!list.length) return null;
  if (body.bundleIndex != null && body.bundleIndex !== '') {
    const i = Number(body.bundleIndex);
    return Number.isInteger(i) && list[i] ? i : null;
  }
  const norm = (s) => String(s == null ? '' : s).replace(/[\s\u00a0\u202f]+/g, ' ').trim().toLowerCase();
  const want = norm(body.service);
  const byLabel = list.map((b, i) => i).filter((i) => norm(catalog.bundleLabel ? catalog.bundleLabel(platform, list[i]) : '') === want);
  if (byLabel.length === 1) return byLabel[0];
  const p = Number(body.price);
  const byPrice = list.map((b, i) => i).filter((i) => { const e = expectedBundlePrice(platform, i, ctx); return e != null && Math.abs(e - p) <= 0.01; });
  return byPrice.length === 1 ? byPrice[0] : null;
}

/* Définition complète d'une commande composée, ou { error } (prix/identification), avec { auto, manualReason }. */
function resolve(kind, platform, body, ctx) {
  let title = '', items = null, price = null, index = null, manualReason = '';
  if (kind === 'bundle') {
    index = findBundle(platform, body, ctx);
    if (index == null) return { error: 'Ce forfait a changé, merci de recharger la page et de réessayer.' };
    items = catalog.BUNDLES[platform][index].items.map((x) => ({ type: x.type, qty: x.qty }));
    price = expectedBundlePrice(platform, index, ctx);
    title = String(body.service || '');
  } else if (kind === 'package') {
    const pk = PACKS[platform];
    if (!pk) return { error: 'Ce pack n’existe pas.' };
    price = pk.price; title = pk.title; items = pk.items ? pk.items.map((x) => ({ type: x.type, qty: x.qty })) : null; manualReason = pk.manual || '';
  } else return { error: 'Type de commande inconnu.' };
  if (price == null || !(price > 0)) return { error: 'Prix du forfait indisponible, merci de réessayer plus tard.' };
  if (Math.abs(price - Number(body.price)) > 0.01) return { error: 'Le prix de ce forfait a changé, merci de recharger la page et de réessayer.' };
  let auto = false;
  if (items) { const c = checkItems(platform, items); auto = c.ok; if (!c.ok) manualReason = c.reason; }
  return { kind, platform, index, title, price, items: items || [], auto, manualReason };
}

/* Répartition du prix entre les éléments, au centime, somme EXACTE (plus grand reste). Poids = valeur « standard » de chaque élément. */
function splitShares(total, weights) {
  const cents = Math.round(r2(total) * 100);
  const w = weights.map((x) => (isFinite(x) && x > 0 ? x : 0));
  let sum = w.reduce((a, b) => a + b, 0);
  const ww = sum > 0 ? w : weights.map(() => 1);
  sum = ww.reduce((a, b) => a + b, 0);
  const raw = ww.map((x) => cents * x / sum), base = raw.map(Math.floor);
  let left = cents - base.reduce((a, b) => a + b, 0);
  raw.map((x, i) => ({ i, f: x - Math.floor(x) })).sort((a, b) => b.f - a.f || a.i - b.i).forEach((o) => { if (left > 0) { base[o.i]++; left--; } });
  return base.map((c) => c / 100);
}

/* Liens à utiliser pour chaque élément. { ok, perItem:[…] } | { manual, reason } | { error }. `isUrl(x)` vérifie une adresse https. */
function resolveLinks(items, body, isUrl) {
  const kinds = Array.from(new Set(items.map((i) => linkKind(i.type))));
  const links = body.links && typeof body.links === 'object' ? body.links : null;
  if (links) {
    for (const k of kinds) if (!isUrl(links[k])) return { error: k === 'profile' ? 'Merci d’indiquer le lien du profil (https://…).' : 'Merci d’indiquer le lien de la publication ou de la vidéo (https://…).' };
    return { ok: true, perItem: items.map((i) => String(links[linkKind(i.type)]).trim()) };
  }
  if (kinds.length === 1) return { ok: true, perItem: items.map(() => String(body.link).trim()) };
  return { manual: true, reason: 'Forfait mixte (abonnés + publications) reçu avec un seul lien : à traiter à la main.' };
}

/* Statut de la commande selon ses éléments. */
function orderStatusOf(items) {
  if (items.some((i) => i.state === 'review')) return 'pending_review';
  if (items.some((i) => !TERMINAL[i.state])) return 'processing';
  if (items.every((i) => i.state === 'canceled' || i.state === 'refused')) return 'refunded';
  if (items.some((i) => i.state !== 'completed')) return 'partial';
  return 'completed';
}

function partialAmount(share, qty, remains) {
  const p = Number(share), q = Number(qty), r = Number(remains);
  if (!(p > 0) || !(q > 0) || !(r > 0) || r > q) return null;
  return Math.min(r2(p), r2(p * r / q));
}

/* Forfaits et packs du catalogue qui ne peuvent PAS partir automatiquement, avec la raison exacte (pour l'administrateur : à corriger ou à traiter à la main).
   Ne change rien : lecture seule du catalogue. */
function listManual(platformName) {
  const out = [];
  const nm = (pid) => (typeof platformName === 'function' ? platformName(pid) : pid) || pid;
  Object.keys(catalog.BUNDLES || {}).forEach((pid) => (catalog.BUNDLES[pid] || []).forEach((b, i) => {
    const c = checkItems(pid, b.items);
    if (!c.ok) out.push({ kind: 'bundle', platform: pid, platformName: nm(pid), index: i, title: catalog.bundleLabel ? catalog.bundleLabel(pid, b) : String(b.name || ''), reason: c.reason });
  }));
  Object.keys(PACKS).forEach((pid) => {
    const pk = PACKS[pid];
    if (pk.manual) out.push({ kind: 'package', platform: pid, platformName: nm(pid), index: null, title: pk.title, reason: pk.manual });
    else { const c = checkItems(pid, pk.items); if (!c.ok) out.push({ kind: 'package', platform: pid, platformName: nm(pid), index: null, title: pk.title, reason: c.reason }); }
  });
  return out;
}

function createComposite({ db, ADMIN_UID, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const iso = () => new Date(clock()).toISOString();

  /* Applique des changements d'éléments à une commande composée, dans UNE transaction qui revérifie tout (jamais de double remboursement).
     updates : [{ i, state: sent|running|review|refused|completed|canceled|partial|error|unknown, mtpOrderId?, cost?, currency?, remains?, providerStatus?, startCount?, note? }]
     opts    : { autoRefund, touch } — autoRefund faux : annulation/partielle du fournisseur → « à vérifier » sans mouvement d'argent (un refus à l'envoi est toujours remboursé) ;
               touch : s'il n'y a rien de neuf, on note quand même l'heure de la lecture (checkedAt). */
  async function settleItems(orderRef, updates, opts) {
    opts = opts || {};
    const out = { changed: false, refund: 0, status: null, notify: null, order: null, states: [] };
    await db.runTransaction(async (tx) => {
      Object.assign(out, { changed: false, refund: 0, status: null, notify: null, order: null, states: [] });   // la transaction peut être rejouée
      const snap = await tx.get(orderRef);
      if (!snap.exists) return;
      const o = snap.data();
      if (!o.composite || o.source || !Array.isArray(o.items)) return;
      if (o.status === 'completed' || o.status === 'refunded') return;      // clos : on ne touche plus à rien
      const at = iso();
      const items = o.items.map((x) => Object.assign({}, x));
      const before = JSON.stringify(items) + '|' + o.status;
      let refund = 0;
      for (const u of updates || []) {
        const it = items[u.i];
        if (!it || TERMINAL[it.state]) continue;                            // déjà définitif : jamais de deuxième remboursement
        if (u.mtpOrderId != null && String(u.mtpOrderId) !== '') it.mtpOrderId = clip(u.mtpOrderId, 40);
        const c = parseFloat(u.cost);
        if (isFinite(c) && c >= 0 && u.cost !== '' && u.cost != null) { it.mtpCost = c; it.mtpCurrency = clip(u.currency || it.mtpCurrency || 'USD', 8); }
        if (u.remains != null) it.remains = clip(u.remains, 12);
        if (u.startCount != null) it.startCount = clip(u.startCount, 12);
        if (u.providerStatus) it.providerStatus = clip(u.providerStatus, 30);
        const st = u.state;
        if (st === 'sent') { it.state = 'sent'; it.sentAt = at; }
        else if (st === 'running') { it.errCount = 0; it.unknownCount = 0; }
        else if (st === 'review') { it.state = 'review'; it.note = clip(u.note, 200); }
        else if (st === 'error') { it.errCount = (Number(it.errCount) || 0) + 1; if (it.errCount >= MAX_ERRORS) { it.state = 'review'; it.note = 'Le fournisseur ne retrouve pas cet élément : vérifier chez le fournisseur avant tout remboursement.'; } }
        else if (st === 'unknown') { it.unknownCount = (Number(it.unknownCount) || 0) + 1; if (it.unknownCount >= MAX_UNKNOWN) { it.state = 'review'; it.note = 'Statut du fournisseur non reconnu (« ' + clip(u.providerStatus, 40) + ' ») : vérifier chez le fournisseur.'; } }
        else if (st === 'completed') { it.state = 'completed'; it.remains = '0'; it.completedAt = at; }
        else if (st === 'refused' || st === 'canceled') {
          if (st === 'canceled' && opts.autoRefund === false) { it.state = 'review'; it.note = 'Annulé par le fournisseur : remboursement à faire à la main.'; continue; }
          const due = r2(it.share - (it.refunded || 0));
          it.state = st; it.refunded = r2((it.refunded || 0) + due); refund = r2(refund + due);
          it.note = st === 'refused' ? clip(u.note || 'Refusé par le fournisseur.', 200) : 'Annulé par le fournisseur : part remboursée.';
        } else if (st === 'partial') {
          if (opts.autoRefund === false) { it.state = 'review'; it.note = 'Livraison partielle : remboursement à faire à la main.'; continue; }
          const amt = partialAmount(it.share, it.qty, u.remains);
          if (amt === null) { it.state = 'review'; it.note = 'Livraison partielle : le restant n’a pas pu être calculé, remboursement à vérifier.'; continue; }
          it.state = 'partial'; it.refunded = r2((it.refunded || 0) + amt); refund = r2(refund + amt);
          it.note = 'Livraison partielle : ' + amt.toFixed(2) + ' $ remboursés.';
        }
      }
      const status = orderStatusOf(items);
      const totalRefunded = r2(items.reduce((a, i) => a + (Number(i.refunded) || 0), 0));
      const upd = { items, status, checkedAt: at, partialRefund: totalRefunded };
      const done = items.filter((i) => i.state !== 'refused' && i.state !== 'canceled');
      if (done.length && done.every((i) => typeof i.mtpCost === 'number' && (i.mtpCurrency || 'USD') === 'USD')) { upd.mtpCost = r2(done.reduce((a, i) => a + i.mtpCost, 0)); upd.mtpCurrency = 'USD'; }
      if (status === 'refunded') { upd.refunded = true; upd.refundedAt = at; }
      if (status === 'completed') upd.completedAt = at;
      if (status === 'pending_review') upd.debugReason = items.filter((i) => i.state === 'review').map((i) => i.type + ' : ' + (i.note || 'à vérifier')).join(' · ').slice(0, 400);
      else if (status === 'partial' || status === 'refunded') upd.debugReason = items.filter((i) => i.refunded > 0).map((i) => i.type + ' : ' + i.refunded.toFixed(2) + ' $ remboursés').join(' · ').slice(0, 400);
      const changed = (JSON.stringify(items) + '|' + status) !== before;
      if (refund > 0) {
        const uRef = db.collection('users').doc(o.uid), aRef = db.collection('users').doc(ADMIN_UID);
        const uSnap = await tx.get(uRef);
        const aSnap = o.uid !== ADMIN_UID ? await tx.get(aRef) : null;
        if (!uSnap.exists) throw new Error('COMPTE_INTROUVABLE');
        const nb = r2((uSnap.data().balance || 0) + refund);
        tx.update(uRef, { balance: nb });
        tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: o.uid, type: 'order_refund', amount: refund, balanceAfter: nb, description: 'Remboursement — partie non réalisée du forfait', relatedId: orderRef.id }));
        if (aSnap && aSnap.exists) {
          const na = r2((aSnap.data().balance || 0) - refund);
          tx.update(aRef, { balance: na });
          tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: ADMIN_UID, type: 'order_income_reversed', amount: -refund, balanceAfter: na, description: 'Forfait : revenu repris pour la partie non réalisée', relatedId: orderRef.id }));
        }
        out.newBalance = nb;
      }
      if (!changed && !refund) { if (opts.touch) tx.update(orderRef, { checkedAt: at }); return; }   // rien de neuf : on note seulement l'heure de la lecture
      tx.update(orderRef, upd);
      out.changed = true; out.refund = refund; out.status = status; out.states = items.map((i) => i.state);
      out.order = Object.assign({}, o, upd);
      // Qui doit être prévenu : l'admin seulement quand un NOUVEL élément passe « à vérifier » (pas à chaque lecture), le client à chaque événement réel.
      const newReview = items.some((it, idx) => it.state === 'review' && (o.items[idx] || {}).state !== 'review');
      out.notify = newReview ? 'admin_review' : (status === 'completed' ? 'done' : (status === 'refunded' ? 'refunded' : (status === 'partial' ? 'partial' : (refund > 0 ? 'refund_part' : null))));
    });
    return out;
  }

  /* Envoie les éléments un par un. call({action:'add',service,link,quantity}) → { kind:'json', data } | { kind:'unreadable' } | { kind:'network', message }.
     Chaque résultat est enregistré tout de suite (une coupure en cours de route ne perd jamais un numéro de commande). */
  async function dispatch({ orderRef, items, call, onRefusal }) {
    const results = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i]; let u;
      let r;
      try { r = await call({ action: 'add', service: it.serviceId, link: it.link, quantity: it.qty }); } catch (e) { r = { kind: 'network', message: e && e.message }; }
      if (!r || r.kind === 'network') u = { i, state: 'review', note: 'Pas de réponse du fournisseur (' + clip(r && r.message, 60) + ') : vérifier chez le fournisseur avant tout remboursement.' };
      else if (r.kind !== 'json' || !r.data || typeof r.data !== 'object') u = { i, state: 'review', note: 'Réponse illisible du fournisseur : vérifier chez le fournisseur avant tout remboursement.' };
      else if (r.data.error) u = { i, state: 'refused', note: clip(r.data.error, 120) };
      else if (r.data.order != null && String(r.data.order).trim() !== '') u = { i, state: 'sent', mtpOrderId: r.data.order };
      else u = { i, state: 'review', note: 'Réponse du fournisseur sans numéro de commande : vérifier chez le fournisseur avant tout remboursement.' };
      const s = await settleItems(orderRef, [u], {});
      if (u.state === 'refused' && onRefusal) { try { await onRefusal(it, u.note, i); } catch (e) { /* alerte facultative */ } }
      results.push({ i, state: u.state, refund: s.refund || 0 });
    }
    return results;
  }

  return { settleItems, dispatch };
}

module.exports = { createComposite, listManual, PACKS, linkKind, checkItems, expectedBundlePrice, findBundle, resolve, splitShares, resolveLinks, orderStatusOf, partialAmount, standardPrice, TERMINAL, MAX_UNKNOWN, MAX_ERRORS };
