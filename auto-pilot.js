/* =========================================================
   PILOTE AUTOMATIQUE — Coeurnoh Universe ↔ MoreThanPanel
   Il garde le panel en contact avec le fournisseur SANS que tu aies à intervenir, et te prévient de chaque changement.
   Ce qu'il fait (réglable dans « Services & marges › Pilote auto ») :
   1) ID qui n'existent plus chez MoreThanPanel : il choisit un remplaçant dans la VRAIE liste du fournisseur, seulement si le nom
      correspond clairement à la plateforme et au type, si les quantités conviennent, si la marge reste positive (au moins la marge minimale)
      et si ton historique de commandes ne montre pas un taux de remboursement élevé. Un ID qui fonctionne n'est JAMAIS remplacé.
      Un ID absent n'est remplacé qu'après 30 minutes d'absence confirmée (un service peut disparaître quelques minutes puis revenir).
   2) Marge : si un service passe sous la marge minimale (ou à perte) parce que le fournisseur a augmenté son prix, le prix de vente est RELEVÉ
      pour revenir à la marge visée. Jamais baissé. Plafonds : au plus 3 fois l'ancien prix, jamais plus de 1000 $ ; si le fournisseur a multiplié
      son prix par plus de 3 d'un coup (erreur probable de sa part) rien n'est touché et tu es prévenu.
   3) Solde du compte MoreThanPanel : lu à chaque passage, alerte quand il passe sous le seuil que tu as fixé.
   Avant chaque changement : point de sauvegarde (retour possible), ligne dans l'historique (source « auto »), notification (dans l'app + push).
   Il n'invente aucun ID, ne touche jamais aux commandes ni aux soldes clients, et ne fait rien si la liste du fournisseur n'a pas pu être lue en direct.
   Quand il tourne : chaque jour (tâche planifiée Vercel gratuite : une seule fois par jour), à l'ouverture de l'écran admin (au plus toutes les
   5 minutes), quand un client ouvre la liste des services (au plus toutes les 15 minutes), et à la demande.
   ========================================================= */
'use strict';

const advisor = require('./service-advisor');
const { fetchTimeout } = require('./net');

const { QUALITIES, QN } = advisor;
const STATE = { col: 'provider_watch', doc: 'autopilot' };
const GAP = { cron: 0, manual: 0, admin: 5 * 60000, visit: 15 * 60000 };   // délai minimum entre deux passages, selon ce qui déclenche
const LOCK_MS = 120000;           // un passage en cours bloque les autres pendant 2 minutes au plus
const CONFIRM_MS = 30 * 60000;    // un ID doit rester absent 30 minutes avant d'être remplacé
const MIN_SCORE = 45;             // note minimale (sur 100) d'un remplaçant
const MAX_RAISE_X = 3;            // une hausse automatique ne dépasse jamais 3 fois l'ancien prix
const RATE_JUMP_X = 3;            // le fournisseur a multiplié son prix par plus de 3 : on ne touche à rien
const MAX_PRICE = 1000;
const RESTORE_MIN = 5;            // solde (en $) à partir duquel la suspension « fonds insuffisants » est levée toute seule
const MAX_HEALS = 12;             // ID remplacés au plus par passage
const MAX_RAISES = 40;            // hausses de prix au plus par passage (au-delà : probablement un incident général)
const KEEP = 40;                  // dernières actions gardées dans l'écran
const LIVE_MEMO_MS = 30000;

const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const num = (n, d) => (Number(n) || 0).toFixed(d === undefined ? 2 : d).replace('.', ',');
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/* Solde du compte MoreThanPanel (API officielle, action « balance »). */
async function defaultFetchBalance() {
  const apiKey = process.env.MTP_API_KEY;
  if (!apiKey) throw new Error('MTP_API_KEY non configurée sur Vercel.');
  const r = await fetchTimeout('https://morethanpanel.com/api/v2', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ key: apiKey, action: 'balance' }) }, 10000);
  const data = await r.json();
  if (data && data.error) throw new Error(clip(data.error, 120));
  const b = parseFloat(data && data.balance);
  if (!isFinite(b)) throw new Error('Solde illisible dans la réponse du fournisseur.');
  return { balance: b, currency: (data && data.currency) || 'USD' };
}

/* Notification pour l'administrateur : cloche dans l'app + push ; en plus, WhatsApp/e-mail si `alert` est fourni (passage quotidien). Ne lève jamais d'erreur. */
function makeAdminNotifier({ db, ADMIN_UID, push, alert, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  return async function adminNotify(n) {
    const title = clip(n && n.title, 120), body = clip(n && n.body, 900).slice(0, 900);
    const text = String((n && n.body) || '').slice(0, 900);
    let sent = false;
    try { await db.collection('notifications').add({ uid: ADMIN_UID, title, body: text, type: 'admin', url: '/admin.html', read: false, createdAt: new Date(clock()).toISOString() }); sent = true; } catch (e) { /* cloche indisponible */ }
    if (push) { try { await push(ADMIN_UID, title, text.split('\n')[0].slice(0, 160) || body, '/admin.html', { category: 'admin' }); sent = true; } catch (e) { /* push facultatif */ } }
    if (alert) { try { await alert({ subject: title, message: title + '\n' + text }); sent = true; } catch (e) { /* alerte externe facultative */ } }
    return sent;
  };
}

function createAutoPilot({ db, ADMIN_UID, catalog, providerWatch, manager, notify, fetchBalance, now, guard, orderSync }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const nowIso = () => new Date(clock()).toISOString();
  const day = () => nowIso().slice(0, 10);
  let liveMemo = { at: 0, data: null };

  /* ---------- état ---------- */
  async function readState() {
    let d = {};
    try { const s = await db.collection(STATE.col).doc(STATE.doc).get(); d = s.exists ? s.data() || {} : {}; } catch (e) { /* premier passage */ }
    return {
      lastRunAt: d.lastRunAt || null, lastOkAt: d.lastOkAt || null, lastReason: d.lastReason || '', lastError: d.lastError || '', lockUntil: Number(d.lockUntil) || 0,
      absent: d.absent && typeof d.absent === 'object' && !Array.isArray(d.absent) ? d.absent : {},
      notified: d.notified && typeof d.notified === 'object' && !Array.isArray(d.notified) ? d.notified : {},
      recent: Array.isArray(d.recent) ? d.recent.slice(0, KEEP) : [], balance: d.balance || null, counts: d.counts || null, lastResult: d.lastResult || null
    };
  }
  async function writeState(st) { await db.collection(STATE.col).doc(STATE.doc).set(st); }   // état complet (pas de fusion : les ID revenus doivent disparaître)
  const pub = (st) => ({ lastRunAt: st.lastRunAt, lastOkAt: st.lastOkAt, lastReason: st.lastReason, lastError: st.lastError, running: st.lockUntil > clock(), balance: st.balance, counts: st.counts, lastResult: st.lastResult, recent: st.recent, waiting: Object.keys(st.absent).map((id) => ({ id, since: st.absent[id] })) });

  async function balanceNow() {
    if (typeof fetchBalance !== 'function') return null;
    const b = await fetchBalance();
    return { value: Number(b.balance), currency: clip(b.currency || 'USD', 8) };
  }
  async function say(n, extra) {
    let sent = false;
    if (typeof notify === 'function') { try { await notify(n); sent = true; } catch (e) { /* cloche indisponible */ } }
    if (typeof extra === 'function') { try { await extra({ subject: n.title, message: n.title + '\n' + n.body }); sent = true; } catch (e) { /* alerte externe facultative */ } }
    return sent;
  }

  /* ---------- un passage ---------- */
  async function execute(reason, force, st) {
    const t = clock(), at = nowIso();
    const out = { success: true, ran: true, reason, at, source: 'none', healed: [], raised: [], manual: [], pending: [], balance: null, error: '', counts: null };
    const settings = await manager.readSettings();
    let cfg = await providerWatch.loadConfig();
    const view = await manager.providerView(true);
    out.source = view.source;
    try {
      const b = await balanceNow();
      if (b) out.balance = { value: b.value, currency: b.currency, at, low: settings.lowBalance > 0 && b.value < settings.lowBalance, threshold: settings.lowBalance };
    } catch (e) { out.balanceError = clip(e.message, 120); }
    // Réparation automatique : le fournisseur avait refusé une commande faute de fonds (suspension générale de 30 minutes) et le compte est
    // maintenant bien rechargé → les commandes reprennent tout de suite, sans attendre la fin des 30 minutes. Ne touche à aucun solde client.
    if (guard && out.balance && !out.balance.low && isFinite(out.balance.value) && out.balance.value >= Math.max(settings.lowBalance, RESTORE_MIN)) {
      try {
        const q = await guard.list();
        if (q && q.global) { await guard.release('global', 'solde MoreThanPanel rétabli (' + num(out.balance.value) + ' ' + out.balance.currency + ') : reprise automatique'); out.balanceRestored = true; }
      } catch (e) { /* la suspension expire de toute façon d'elle-même */ }
    }
    if (view.source !== 'live') { out.error = 'MoreThanPanel ne répond pas (' + (view.error || 'pas de réponse') + ') : aucun changement fait, nouvel essai au prochain passage.'; return out; }

    const rs = await providerWatch.readState().catch(() => ({ state: {}, snap: null }));
    const prev = rs.snap && rs.snap.services ? rs.snap.services : null;
    const ctx = { view, stats: null, costs: {}, settings, prevServices: prev };
    const evalSlots = () => cfg.combos.map((combo) => ({ combo, slot: manager.slotOf(combo, ctx) }));
    let slots = evalSlots();
    const lbl = (c) => (c.platformName || c.platform) + ' › ' + c.label + ' › ' + QN[c.quality];

    // ID que le fournisseur REFUSE explicitement (« Incorrect service ID ») depuis au moins 30 minutes alors que les commandes continuent d'arriver :
    // ils sont traités comme des ID absents (même confirmation, même choix prudent d'un remplaçant). Jamais pour un autre type d'erreur.
    const refused = {};
    if (guard) {
      try {
        const q = await guard.list();
        (q.ids || []).forEach((x) => { const since = Date.parse(x.at); if (x.kind === 'refus' && /incorrect service/i.test(x.reason || '') && isFinite(since) && t - since >= CONFIRM_MS) refused[String(x.id)] = x.at; });
      } catch (e) { /* pas de suspension connue */ }
    }
    const isBad = (x) => x.slot.status === 'absent' || (x.combo.id !== null && x.combo.id !== undefined && Object.prototype.hasOwnProperty.call(refused, String(x.combo.id)));

    // ID absents : depuis quand ?
    const absentNow = {};
    slots.forEach(({ combo, slot }) => { if (slot.status === 'absent') { const k = String(combo.id); absentNow[k] = st.absent[k] || at; } });

    /* ----- 1) réparer les ID qui n'existent pas ----- */
    const groups = {};
    slots.forEach((x) => {
      if (isBad(x) || (settings.autoFill && settings.autoHeal && x.slot.status === 'none')) (groups[x.combo.platform + '|' + x.combo.type] = groups[x.combo.platform + '|' + x.combo.type] || []).push(x);
    });
    let stats = null, heals = 0;
    const getStats = async () => { if (!stats) { const od = await manager.readOrders(90); stats = advisor.orderStats(od.orders); } return stats; };
    for (const key of Object.keys(groups)) {
      const items = groups[key], platform = items[0].combo.platform, type = items[0].combo.type;
      const due = [];
      items.forEach((x) => {
        if (x.slot.status === 'none') { due.push(x); return; }
        const since = Date.parse(absentNow[String(x.combo.id)] || refused[String(x.combo.id)]);
        if (force || (isFinite(since) && t - since >= CONFIRM_MS)) due.push(x);
        else out.pending.push({ platform, type, quality: x.combo.quality, id: x.combo.id, label: lbl(x.combo), since: absentNow[String(x.combo.id)] || refused[String(x.combo.id)] });
      });
      if (!due.length) continue;
      if (!settings.autoHeal) { due.filter(isBad).forEach((x) => out.manual.push({ kind: 'id', platform, type, quality: x.combo.quality, id: x.combo.id, label: lbl(x.combo), why: (x.slot.status === 'absent' ? 'ID introuvable chez le fournisseur' : 'ID refusé par le fournisseur') + ' ; la réparation automatique est désactivée dans tes réglages.' })); continue; }
      const sts = await getStats();
      const c0 = items[0].combo, all = cfg.combos.filter((c) => c.platform === platform && c.type === type), byQ = {};
      all.forEach((c) => { byQ[c.quality] = c; });
      const cands = manager.candidatesFor(view.list, platform, type, '', new Set()).filter((s) => !Object.prototype.hasOwnProperty.call(refused, String(s.id)) && !Object.prototype.hasOwnProperty.call(refused, String(s.service)))
        .filter((s) => { const m = advisor.matchInfo(platform, type, s); return m.platform === 'ok' && m.type === 'ok'; });
      const ctxBy = {};
      QUALITIES.forEach((q) => { ctxBy[q] = { platform, type, sell1k: byQ[q] ? byQ[q].sell1k : 0, catalogMin: c0.min, catalogMax: c0.max, targetMargin: settings.targetMargin, statsOf: (id) => sts[String(id)] }; });
      const rec = advisor.recommend(cands, ctxBy);
      for (const x of due) {
        const q = x.combo.quality, pick = rec[q], isNone = x.slot.status === 'none';
        let why = '';
        if (heals >= MAX_HEALS) why = 'limite de ' + MAX_HEALS + ' réparations par passage atteinte : suite au prochain passage.';
        else if (!pick) why = 'aucun service du fournisseur ne correspond clairement à cette plateforme et à ce type avec une marge positive.';
        else if (pick.score < MIN_SCORE) why = 'le meilleur candidat est trop faible (note ' + pick.score + '/100).';
        else if (pick.marginPct === null || pick.marginPct < settings.floorMargin) why = 'le meilleur candidat ne laisse pas la marge minimale de ' + num(settings.floorMargin, 0) + ' %.';
        if (why) { out.manual.push({ kind: 'id', platform, type, quality: q, id: x.combo.id, label: lbl(x.combo), why: (isNone ? 'Case sans ID : ' : 'ID ' + x.combo.id + (x.slot.status === 'absent' ? ' introuvable : ' : ' refusé par le fournisseur : ')) + why }); continue; }
        try {
          await providerWatch.setId({ platform, type, quality: q, serviceId: pick.id, confirm: true, acceptLoss: false, auto: true, note: (isNone ? 'case vide remplie' : 'ID ' + x.combo.id + (x.slot.status === 'absent' ? ' introuvable' : ' refusé par le fournisseur')) + ' · note ' + pick.score + '/100 · confiance ' + pick.confidence });
          heals++;
          out.healed.push({ kind: 'id', platform, type, quality: q, label: lbl(x.combo), from: x.combo.id, to: pick.id, name: pick.name, rate: pick.rate, marginPct: pick.marginPct, score: pick.score, confidence: pick.confidence, wasEmpty: isNone });
        } catch (e) { out.manual.push({ kind: 'id', platform, type, quality: q, id: x.combo.id, label: lbl(x.combo), why: 'remplacement refusé : ' + clip(e.message, 160) }); }
      }
    }
    if (out.healed.length) { cfg = await providerWatch.loadConfig(); slots = evalSlots(); }

    /* ----- 2) protéger les marges (hausses seulement) ----- */
    if (settings.autoMargin) {
      const floor = Math.min(settings.floorMargin, settings.targetMargin - 1), byPlat = {}, cand = [];
      slots.forEach(({ combo, slot }) => {
        if (combo.id === null || slot.cost1k === null || slot.costSource !== 'live' || ['absent', 'none', 'unchecked'].indexOf(slot.status) >= 0) return;
        const rule = advisor.ruleFor(settings.marginRules, combo.platform, combo.type);
        const floorHere = rule && rule.mode === 'pct' ? Math.min(settings.floorMargin, rule.value - 1) : floor;
        if (slot.marginPct === null || slot.marginPct >= floorHere) return;
        const pv = prev && prev[String(combo.id)] && !prev[String(combo.id)].x ? prev[String(combo.id)].r : undefined;
        const base = { kind: 'price', platform: combo.platform, type: combo.type, quality: combo.quality, label: lbl(combo), id: combo.id, cost: slot.cost1k, from: combo.sell1k, marginBefore: slot.marginPct };
        if (typeof pv === 'number' && pv > 0 && slot.cost1k > pv * RATE_JUMP_X) { out.manual.push(Object.assign(base, { why: 'le fournisseur est passé de ' + num(pv) + ' $ à ' + num(slot.cost1k) + ' $ pour 1000 (plus de ' + RATE_JUMP_X + ' fois) : probablement une erreur de sa part, vérifie avant de toucher à ton prix.' })); return; }
        const target = advisor.targetPrice(slot.cost1k, rule, settings.targetMargin);
        if (!(target > combo.sell1k)) return;
        if (target > MAX_PRICE || target > combo.sell1k * MAX_RAISE_X) { out.manual.push(Object.assign(base, { why: 'le prix à demander (' + num(target) + ' $ pour 1000, +' + Math.round((target / combo.sell1k - 1) * 100) + ' %) est trop haut pour être changé automatiquement : décide toi-même.' })); return; }
        cand.push(Object.assign(base, { to: target }));
      });
      if (cand.length > MAX_RAISES) {
        out.manual.push({ kind: 'price', platform: '', type: '', quality: '', label: cand.length + ' services', why: 'trop de services passent sous la marge minimale en même temps (' + cand.length + ') : probablement un changement général chez le fournisseur. Rien n’a été modifié automatiquement ; ouvre « Services & marges ».' });
      } else {
        cand.forEach((c) => { const p = byPlat[c.platform] = byPlat[c.platform] || {}; (p[c.type] = p[c.type] || {})[c.quality] = c.to; });
        for (const platform of Object.keys(byPlat)) {
          try {
            const res = await manager.applyPrices({ platform, items: byPlat[platform], acceptLoss: false, source: 'auto', auto: true, view, note: 'marge sous ' + num(floor, 0) + ' % → marge visée ' + num(settings.targetMargin, 0) + ' %' });
            (res.applied || []).forEach((a) => {
              const c = cand.find((z) => z.platform === platform && z.type === a.type && z.quality === a.quality);
              out.raised.push(Object.assign({}, c || {}, { kind: 'price', platform, type: a.type, quality: a.quality, from: a.from, to: a.to, cost: a.rate, marginAfter: a.marginPct, verified: res.verified }));
            });
          } catch (e) { cand.filter((z) => z.platform === platform).forEach((c) => out.manual.push(Object.assign({}, c, { why: 'hausse refusée : ' + clip(e.message, 160) }))); }
        }
      }
    }

    /* ----- résumé de l'état des services ----- */
    const counts = { total: slots.length, ok: 0, none: 0, absent: 0, loss: 0, thin: 0, mismatch: 0, unchecked: 0 };
    slots.forEach(({ slot }) => { counts[slot.status] = (counts[slot.status] || 0) + 1; });
    out.counts = counts;
    // ID encore absents APRÈS les réparations (un ID remplacé n'est plus « en attente »)
    out.absentNow = {};
    slots.forEach(({ combo, slot }) => { if (slot.status === 'absent') { const k = String(combo.id); out.absentNow[k] = absentNow[k] || st.absent[k] || at; } });
    return out;
  }

  /* ---------- notification : un seul message par passage, sans répéter chaque jour la même alerte ---------- */
  async function announce(out, st, extra) {
    const notified = Object.assign({}, st.notified), today = day(), lines = [];
    Object.keys(notified).forEach((k) => { if (notified[k] < new Date(clock() - 3 * 86400000).toISOString().slice(0, 10)) delete notified[k]; });
    out.healed.forEach((h) => lines.push((h.wasEmpty ? 'ID ajouté' : 'ID remplacé') + ' · ' + h.label + ' : ' + (h.wasEmpty ? 'aucun' : h.from + ' (n’existe plus)') + ' → ' + h.to + ' « ' + clip(h.name, 60) + ' » (coût ' + num(h.rate) + ' $, marge ' + num(h.marginPct, 1) + ' %).'));
    out.raised.forEach((r) => lines.push('Prix relevé · ' + r.label + ' : ' + num(r.from) + ' → ' + num(r.to) + ' $ pour 1000 (le fournisseur coûte maintenant ' + num(r.cost) + ' $, ta marge était ' + num(r.marginBefore, 1) + ' %).'));
    if (out.balanceRestored) lines.push('Solde MoreThanPanel rétabli : ' + num(out.balance.value) + ' ' + out.balance.currency + '. Les commandes qui étaient suspendues ont repris automatiquement.');
    let attention = 0;
    out.manual.forEach((m) => {
      const k = 'm|' + m.kind + '|' + m.platform + '|' + m.type + '|' + m.quality + '|' + (m.id || '');
      if (notified[k] === today) return;
      notified[k] = today; attention++;
      lines.push('À voir · ' + m.label + ' : ' + m.why);
    });
    if (out.balance && out.balance.low && notified.balance !== today) { notified.balance = today; attention++; lines.push('Solde MoreThanPanel bas : ' + num(out.balance.value) + ' ' + out.balance.currency + ' (seuil ' + num(out.balance.threshold, 0) + ' $). Recharge-le pour que les commandes passent.'); }
    out.notifiedLines = lines.length;
    if (lines.length) {
      const changed = out.healed.length + out.raised.length + (out.balanceRestored ? 1 : 0);
      const title = changed ? 'Pilote automatique : ' + changed + ' changement' + (changed > 1 ? 's' : '') + (attention ? ' + ' + attention + ' à voir' : '') : 'Pilote automatique : ' + attention + ' point' + (attention > 1 ? 's' : '') + ' à voir';
      out.notified = await say({ title, body: lines.slice(0, 8).join('\n') + (lines.length > 8 ? '\n… et ' + (lines.length - 8) + ' autre(s) dans « Services & marges ».' : ''), level: changed ? 'info' : 'warn', lines }, extra);
    }
    return notified;
  }

  function journal(out) {
    const items = [];
    out.healed.forEach((h) => items.push({ at: out.at, kind: 'heal', platform: h.platform, type: h.type, quality: h.quality, label: h.label, text: (h.wasEmpty ? 'ID ajouté ' : 'ID remplacé ') + (h.wasEmpty ? '' : h.from + ' → ') + h.to + ' « ' + clip(h.name, 50) + ' » (marge ' + num(h.marginPct, 1) + ' %)', from: h.from, to: h.to }));
    out.raised.forEach((r) => items.push({ at: out.at, kind: 'price', platform: r.platform, type: r.type, quality: r.quality, label: r.label, text: 'Prix relevé ' + num(r.from) + ' → ' + num(r.to) + ' $ pour 1000 (coût fournisseur ' + num(r.cost) + ' $)', from: r.from, to: r.to }));
    out.manual.forEach((m) => items.push({ at: out.at, kind: 'manual', platform: m.platform, type: m.type, quality: m.quality, label: m.label, text: m.why }));
    if (out.balanceRestored) items.push({ at: out.at, kind: 'balance', platform: '', type: '', quality: '', label: 'Solde MoreThanPanel', text: 'Solde rétabli : ' + num(out.balance.value) + ' ' + out.balance.currency + ' · commandes reprises automatiquement' });
    if (out.balance && out.balance.low) items.push({ at: out.at, kind: 'balance', platform: '', type: '', quality: '', label: 'Solde MoreThanPanel', text: 'Solde bas : ' + num(out.balance.value) + ' ' + out.balance.currency });
    return items;
  }

  /* ---------- point d'entrée : verrou, délai minimum, passage, état ---------- */
  async function run(opts) {
    opts = opts || {};
    const reason = GAP[opts.reason] !== undefined ? opts.reason : 'visit';
    const force = opts.reason === 'manual' || opts.force === true;
    const st = await readState(), t = clock();
    if (st.lockUntil > t) return { success: true, ran: false, skipped: 'busy', state: pub(st) };
    const gap = GAP[reason];
    if (gap && st.lastRunAt && t - Date.parse(st.lastRunAt) < gap) return { success: true, ran: false, skipped: 'recent', state: pub(st) };
    await writeState(Object.assign({}, st, { lockUntil: t + LOCK_MS }));
    let out;
    try {
      out = await execute(reason, force, st);
    } catch (e) {
      const bad = Object.assign({}, st, { lockUntil: 0, lastRunAt: nowIso(), lastReason: reason, lastError: clip(e.message, 200) });
      try { await writeState(bad); } catch (e2) { /* état indisponible */ }
      return { success: false, ran: true, error: 'Le pilote automatique a rencontré une erreur : ' + clip(e.message, 160), state: pub(bad) };
    }
    const live = out.source === 'live';
    const notified = live || out.balance ? await announce(out, st, opts.alert) : st.notified;
    const items = journal(out);
    const next = {
      lastRunAt: out.at, lastOkAt: live ? out.at : st.lastOkAt, lastReason: reason, lastError: out.error || '', lockUntil: 0,
      absent: live ? out.absentNow : st.absent, notified, recent: items.concat(st.recent).slice(0, KEEP), balance: out.balance || st.balance, counts: live ? out.counts : st.counts,
      lastResult: { healed: out.healed.length, raised: out.raised.length, manual: out.manual.length, pending: out.pending.length, source: out.source }
    };
    try { await writeState(next); } catch (e) { /* l'état se réécrit au prochain passage */ }
    liveMemo = { at: 0, data: null };
    return { success: true, ran: true, reason, at: out.at, source: out.source, healed: out.healed, raised: out.raised, manual: out.manual, pending: out.pending, balance: out.balance, balanceRestored: out.balanceRestored === true, balanceError: out.balanceError || '', error: out.error, counts: out.counts, state: pub(next) };
  }

  /* ---------- écran admin ---------- */
  async function status() {
    const [st, settings] = await Promise.all([readState(), manager.readSettings()]);
    return {
      success: true, state: pub(st), settings,
      schedule: 'Contrôle chaque jour (tâche planifiée Vercel gratuite : une fois par jour), à chaque ouverture de cet écran (au plus toutes les 5 minutes), quand un client ouvre la liste des services (au plus toutes les 15 minutes) et à la demande avec le bouton « Contrôler maintenant ».'
    };
  }
  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    body = body || {};
    if (body.op === 'sm_autopilot_status') return status();
    if (body.op === 'sm_autopilot_run') {
      const r = await run({ reason: body.reason === 'admin' ? 'admin' : 'manual' });
      const s = await status();
      return Object.assign({}, r, { settings: s.settings, schedule: s.schedule });
    }
    throw new Error('Opération inconnue.');
  }

  /* ---------- vue publique « services en direct » (clients connectés) : prix, disponibilité, quantités — aucun nom de fournisseur, aucun ID, aucun coût ---------- */
  async function live() {
    const t = clock();
    if (liveMemo.data && t - liveMemo.at < LIVE_MEMO_MS) return liveMemo.data;
    const cfg = await providerWatch.loadConfig();
    const view = await manager.providerView(false);
    // Services suspendus (refusés par le fournisseur) : jamais proposés comme disponibles. Commandes toutes suspendues = bandeau côté client.
    let quar = { global: null, ids: [] };
    if (guard) { try { quar = await guard.list(); } catch (e) { /* aucune suspension connue */ } }
    const suspended = new Set((quar.ids || []).map((x) => String(x.id)));
    const byP = {}, order = [];
    cfg.combos.forEach((c) => {
      let p = byP[c.platform];
      if (!p) { p = byP[c.platform] = { id: c.platform, name: c.platformName || c.platform, services: {}, order: [] }; order.push(p); }
      let s = p.services[c.type];
      if (!s) { s = p.services[c.type] = { type: c.type, label: c.label, qualities: {} }; p.order.push(s); }
      const info = c.id === null ? null : manager.seen(view, c.id);
      let available, verified = view.source === 'live', mn = c.min, mx = c.max;
      if (c.id === null) available = false;
      else if (info === undefined) { available = true; verified = false; }
      else if (info === null) available = false;
      else {
        available = true;
        if (info.min !== null && info.min > mn) mn = info.min;
        if (info.max !== null && info.max < mx) mx = info.max;
        if (mn > mx) available = false;
      }
      if (available && c.id !== null && suspended.has(String(c.id))) { available = false; verified = true; }
      s.qualities[c.quality] = { price: c.sell1k, available, verified, min: mn, max: mx };
    });
    let total = 0, ok = 0, unverified = 0;
    const platforms = order.map((p) => ({ id: p.id, name: p.name, services: p.order.map((s) => { QUALITIES.forEach((q) => { const x = s.qualities[q]; if (x) { total++; if (x.available) ok++; if (!x.verified) unverified++; } }); return s; }) }));
    // Le client est informé du remboursement automatique seulement s'il est réellement activé (réglage de l'administrateur).
    let refund = false;
    if (orderSync) { try { refund = (await orderSync.settings()).autoRefund !== false; } catch (e) { refund = false; } }
    const data = { success: true, updatedAt: view.at || nowIso(), source: view.source, platforms, summary: { total, available: ok, unavailable: total - ok, unverified, paused: !!quar.global, refund } };
    liveMemo = { at: t, data };
    return data;
  }
  async function tick() {
    const r = await run({ reason: 'visit' });
    // Suivi des commandes en cours (terminées / annulées / partielles) : au plus un passage toutes les 2 minutes, quel que soit le nombre de visiteurs.
    let orders = null;
    if (orderSync) { try { orders = await orderSync.syncOrders({ limit: 40 }); } catch (e) { orders = null; } }
    const out = { success: true, ran: !!r.ran };
    if (orders && orders.ran) out.orders = { checked: orders.checked, completed: orders.completed, refunded: orders.refunded };
    return out;
  }

  return { run, status, op, live, tick, readState };
}

module.exports = { createAutoPilot, makeAdminNotifier, defaultFetchBalance, CONFIRM_MS, MIN_SCORE, MAX_RAISE_X, RATE_JUMP_X, MAX_HEALS, MAX_RAISES, GAP };
