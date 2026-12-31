/* =========================================================
   CONSEILLER DE SERVICES FOURNISSEUR — logique pure (aucun accès réseau, aucune base)
   Sert à : reconnaître si un service du fournisseur correspond bien à la case (plateforme + type), lire ce que le fournisseur
   annonce dans le nom (recharge, vitesse), résumer ce que tes vraies commandes disent d'un ID (remboursements), puis noter
   chaque candidat pour Standard / Premium / VIP et expliquer pourquoi.
   HONNÊTETÉ : l'API du fournisseur ne donne pas la « qualité réelle » ni la vitesse mesurée. Ce module n'invente donc rien :
   il n'utilise que (1) les champs réels de l'API (prix, quantités, recharge, annulation), (2) les mots écrits dans le nom par le
   fournisseur (annoncé, pas mesuré), (3) l'historique réel de TES commandes pour cet ID. Sans historique, la fiabilité est
   marquée « non mesurée » et ne pousse la note ni vers le haut ni vers le bas.
   Aucun ID n'est inventé ici : on ne note que les services de la liste réelle du fournisseur.
   ========================================================= */
'use strict';

const QUALITIES = ['standard', 'premium', 'vip'];
const QN = { standard: 'Standard', premium: 'Premium', vip: 'VIP' };
const MIN_HISTORY = 5;            // en dessous, l'historique de commandes est jugé trop court pour noter la fiabilité
const DEFAULT_TARGET_MARGIN = 30; // marge visée (en %), modifiable par l'administrateur

const PLATFORM_WORDS = {
  tiktok: ['tiktok', 'tik tok'], instagram: ['instagram'], youtube: ['youtube'], facebook: ['facebook'],
  twitter: ['twitter', 'x.com', 'x (twitter)', ' x '], telegram: ['telegram'], whatsapp: ['whatsapp'], snapchat: ['snapchat'],
  linkedin: ['linkedin'], pinterest: ['pinterest'], twitch: ['twitch'], spotify: ['spotify'], discord: ['discord'],
  threads: ['threads'], kwai: ['kwai'], likee: ['likee'], reddit: ['reddit'], soundcloud: ['soundcloud']
};
const TYPE_WORDS = {
  followers: ['follower', 'subscriber', 'member', 'fans', 'friends'], likes: ['like', 'reaction', 'heart', 'favorite'],
  views: ['view', 'plays', 'impression', 'reach', 'stream', 'listen'], comments: ['comment'], shares: ['share', 'repost', 'retweet'],
  watchtime: ['watch time', 'watchtime', 'watch hour'], repins: ['repin', 'save', 'pin']
};

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* Mot entier (avec pluriel facultatif) : « like » ne doit pas être trouvé dans « likee », « pin » pas dans « pinterest ». */
function wordRe(w) {
  const t = String(w).trim();
  if (t === 'x') return /(^|[^a-z0-9])x([^a-z0-9]|$)/;
  if (t === 'x.com') return /(^|[^a-z0-9])x\.com($|[^a-z0-9])/;
  return new RegExp('(^|[^a-z0-9])' + esc(t).replace(/\s+/g, '\\s+') + '(s|es)?($|[^a-z0-9])');
}
const PLAT_RE = {}; Object.keys(PLATFORM_WORDS).forEach((p) => { PLAT_RE[p] = PLATFORM_WORDS[p].map((w) => (w.trim() === 'x' ? wordRe('x') : wordRe(w))); });
const TYPE_RE = {}; Object.keys(TYPE_WORDS).forEach((t) => { TYPE_RE[t] = TYPE_WORDS[t].map(wordRe); });
const textOf = (svc) => ((svc && svc.category ? svc.category : '') + ' ' + (svc && svc.name ? svc.name : '')).toLowerCase();

function platformsIn(text) {
  const out = new Set(); text = String(text || '').toLowerCase();
  Object.keys(PLAT_RE).forEach((p) => { if (PLAT_RE[p].some((re) => re.test(text))) out.add(p); });
  return out;
}
function typesIn(text) {
  const out = new Set(); text = String(text || '').toLowerCase();
  // « watch time » contient « watch » mais pas « view » : pas de confusion. « likee » est une plateforme, pas un like (mot entier).
  Object.keys(TYPE_RE).forEach((t) => { if (TYPE_RE[t].some((re) => re.test(text))) out.add(t); });
  return out;
}

/* Le nom donné par le fournisseur correspond-il à la case ? Prudent : on ne signale que quand une AUTRE plateforme (ou un AUTRE
   type) est écrit et que la bonne n'apparaît pas du tout. Si rien n'est reconnu, on dit « inconnu » (jamais « faux »). */
function matchInfo(platform, type, svc) {
  const text = textOf(svc), plats = platformsIn(text), types = typesIn(text);
  const platform_ = plats.has(platform) ? 'ok' : (plats.size ? 'other' : 'unknown');
  const type_ = types.has(type) ? 'ok' : (types.size ? 'other' : 'unknown');
  const notes = [];
  if (platform_ === 'other') notes.push('Le nom parle de ' + Array.from(plats).join(', ') + ', pas de ' + platform + '.');
  if (type_ === 'other') notes.push('Le nom parle de ' + Array.from(types).join(', ') + ', pas de « ' + type + ' ».');
  return { platform: platform_, type: type_, mismatch: platform_ === 'other' || type_ === 'other', hard: platform_ === 'other', notes, platformsSeen: Array.from(plats), typesSeen: Array.from(types) };
}

/* Ce que le fournisseur ANNONCE dans le nom (jamais mesuré). */
function hintsOf(svc) {
  const t = textOf(svc).replace(/[_|]+/g, ' ');
  const good = [], bad = [];
  let refillDays = null, lifetime = false, speedPerDay = null;
  const noRefill = /(^|[^a-z])(no[\s-]?refill|norefill|no[\s-]?guarantee|non[\s-]?guarantee[d]?|without refill)([^a-z]|$)/.test(t);
  if (noRefill) bad.push('sans recharge annoncée');
  if (/(^|[^a-z])(lifetime|life[\s-]?time|permanent)([^a-z]|$)/.test(t) && !noRefill) { lifetime = true; good.push('recharge à vie annoncée'); }
  let m = /refill[^0-9a-z]{0,10}(\d{1,3})\s*(?:d|day|days|j)\b/.exec(t) || /(\d{1,3})\s*(?:d|day|days|j)\s*(?:refill|guarantee|warranty|garantie)/.exec(t) || /(^|[^a-z0-9])r(\d{2,3})([^a-z0-9]|$)/.exec(t);
  if (m && !noRefill) { const n = parseInt(m[2] && /^\d/.test(m[2]) ? m[2] : m[1], 10); if (n > 0 && n <= 999) { refillDays = n; good.push('recharge ' + n + ' jours annoncée'); } }
  if (/(^|[^a-z])(non[\s-]?drop|no[\s-]?drop|low[\s-]?drop|stable)([^a-z]|$)/.test(t)) good.push('peu de pertes annoncé');
  if (/(^|[^a-z])(real|hq|high[\s-]?quality|premium|vip|organic|active)([^a-z]|$)/.test(t)) good.push('qualité haute annoncée');
  if (/(^|[^a-z])(instant|fast|super[\s-]?fast|ultra[\s-]?fast)([^a-z]|$)/.test(t)) good.push('rapide annoncé');
  if (/(^|[^a-z])(low[\s-]?quality|lq|bot|bots|cheap|test|unstable|slow)([^a-z]|$)/.test(t)) bad.push('qualité basse ou lent annoncé');
  if (/(^|[^a-z])(drop|may drop|high drop)([^a-z]|$)/.test(t) && !/non[\s-]?drop|no[\s-]?drop|low[\s-]?drop/.test(t)) bad.push('pertes possibles annoncées');
  m = /(\d+(?:[.,]\d+)?)\s*([km])?\s*\/\s*(day|d|hour|h)\b/.exec(t);
  if (m) {
    let n = parseFloat(m[1].replace(',', '.')); if (m[2] === 'k') n *= 1000; else if (m[2] === 'm') n *= 1000000;
    speedPerDay = Math.round(/^h/.test(m[3]) ? n * 24 : n);
    if (speedPerDay > 0) good.push('vitesse annoncée : ' + (speedPerDay >= 1000 ? Math.round(speedPerDay / 100) / 10 + ' k' : speedPerDay) + ' par jour');
  }
  return { good, bad, refillDays, lifetime, noRefillWord: noRefill, speedPerDay };
}

/* Historique réel de TES commandes par ID fournisseur (collection orders, lue par le serveur). */
function orderStats(orders) {
  const out = {};
  (orders || []).forEach((o) => {
    o = o || {};
    if (o.mtpServiceId === null || o.mtpServiceId === undefined || o.mtpServiceId === '') return;
    const k = String(o.mtpServiceId), g = out[k] || (out[k] = { orders: 0, refunded: 0, review: 0, done: 0, qty: 0, cost: 0, costQty: 0, revenue: 0, revenueWithCost: 0, lastAt: '' });
    g.orders++;
    const refunded = o.refunded === true || o.status === 'refunded';
    if (refunded) g.refunded++;
    else {
      if (o.status === 'pending_review') g.review++;
      if (o.status === 'completed') g.done++;
      g.qty += Number(o.quantity) > 0 ? Number(o.quantity) : 0;
      g.revenue += Number(o.price) || 0;
      if (typeof o.mtpCost === 'number' && isFinite(o.mtpCost) && (!o.mtpCurrency || String(o.mtpCurrency).toUpperCase() === 'USD') && Number(o.quantity) > 0) {
        g.cost += o.mtpCost; g.costQty += Number(o.quantity); g.revenueWithCost += Number(o.price) || 0;
      }
    }
    if (o.createdAt && String(o.createdAt) > g.lastAt) g.lastAt = String(o.createdAt);
  });
  Object.keys(out).forEach((k) => {
    const g = out[k];
    g.refundPct = g.orders ? Math.round(g.refunded / g.orders * 1000) / 10 : null;
    g.enough = g.orders >= MIN_HISTORY;
    g.costPer1k = g.costQty > 0 ? r2(g.cost / g.costQty * 1000) : null;
    g.realMarginPct = g.revenueWithCost > 0 ? Math.round((g.revenueWithCost - g.cost) / g.revenueWithCost * 1000) / 10 : null;
    g.risk = !g.enough ? 'inconnu' : g.refundPct < 5 ? 'faible' : g.refundPct < 15 ? 'moyen' : 'élevé';
    g.revenue = r2(g.revenue); g.cost = r2(g.cost);
  });
  return out;
}

const marginOf = (sell, cost) => (sell > 0 && cost !== null && cost !== undefined ? Math.round((sell - cost) / sell * 1000) / 10 : null);

/* Poids : ce qui compte le plus pour chaque qualité. La somme n'a pas besoin de faire 1 (on divise par la somme). */
const WEIGHTS = {
  standard: { margin: 40, reliability: 25, guarantee: 25, speed: 10 },
  premium: { margin: 20, reliability: 30, guarantee: 35, speed: 15 },
  vip: { margin: 15, reliability: 30, guarantee: 35, speed: 20 }
};

/* Un candidat = { id, name, category, rate, min, max, refill, cancel }.
   ctx = { sell1k, catalogMin, catalogMax, stats (orderStats[id] ou undefined), platform, type, targetMargin } */
function scoreCandidate(cand, quality, ctx) {
  ctx = ctx || {};
  const w = WEIGHTS[quality] || WEIGHTS.standard, hints = hintsOf(cand), match = matchInfo(ctx.platform, ctx.type, cand), st = ctx.stats;
  const target = ctx.targetMargin > 0 ? ctx.targetMargin : DEFAULT_TARGET_MARGIN;
  const m = ctx.sell1k > 0 && cand.rate !== null ? marginOf(ctx.sell1k, cand.rate) : null;
  // 1) marge avec TON prix actuel : perte = 0 ; marge visée atteinte = 1
  const cMargin = m === null ? 0.5 : m <= 0 ? 0 : clamp(m / target, 0, 1);
  // 2) garantie : champ refill de l'API d'abord, puis ce que le nom annonce
  let g = cand.refill ? 0.55 : 0.1;
  if (hints.lifetime) g = 1; else if (hints.refillDays) g = Math.min(1, 0.55 + Math.min(hints.refillDays, 90) / 90 * 0.45);
  if (hints.noRefillWord) g = Math.min(g, 0.1);
  if (cand.cancel) g = Math.min(1, g + 0.05);
  g = clamp(g - 0.1 * hints.bad.filter((x) => /qualité basse|pertes/.test(x)).length + 0.05 * hints.good.filter((x) => /qualité haute|peu de pertes/.test(x)).length, 0, 1);
  // 3) fiabilité mesurée sur tes commandes (remboursements). Sans historique suffisant : neutre, marquée non mesurée.
  const measured = !!(st && st.enough);
  const cRel = measured ? clamp(1 - st.refundPct / 25, 0, 1) : 0.5;
  // 4) vitesse annoncée (jamais mesurée)
  let cSpeed = 0.5;
  if (hints.speedPerDay) cSpeed = clamp(Math.log10(hints.speedPerDay) / 5, 0.1, 1);
  if (hints.good.some((x) => /rapide/.test(x))) cSpeed = Math.min(1, cSpeed + 0.15);
  if (hints.bad.some((x) => /lent/.test(x))) cSpeed = Math.max(0, cSpeed - 0.3);
  let score = (w.margin * cMargin + w.reliability * cRel + w.guarantee * g + w.speed * cSpeed) / (w.margin + w.reliability + w.guarantee + w.speed);
  const fits = !((cand.min !== null && ctx.catalogMin < cand.min) || (cand.max !== null && ctx.catalogMax > cand.max));
  if (!fits) score *= 0.7;
  if (match.mismatch) score *= match.hard ? 0.2 : 0.6;
  const loss = m !== null && m <= 0;
  return {
    id: cand.id, score: Math.round(score * 100), marginPct: m, profit1k: ctx.sell1k > 0 && cand.rate !== null ? r2(ctx.sell1k - cand.rate) : null, loss, fits, match, hints, measured,
    parts: { margin: Math.round(cMargin * 100), guarantee: Math.round(g * 100), reliability: measured ? Math.round(cRel * 100) : null, speed: hints.speedPerDay ? Math.round(cSpeed * 100) : null },
    refundPct: measured ? st.refundPct : null, refundRisk: st ? st.risk : 'inconnu', orders: st ? st.orders : 0,
    recommendable: !loss && fits && !match.hard && cand.rate !== null
  };
}

const fmt = (n, d) => (Number(n) || 0).toFixed(d === undefined ? 2 : d).replace('.', ',');

/* Phrases pour l'écran : pourquoi ce choix, et ce qui n'est PAS mesuré. */
function explain(cand, sc, quality, ctx) {
  const lines = [], caveats = [];
  if (cand.rate !== null) lines.push('Coût fournisseur ' + fmt(cand.rate) + ' $ pour 1000' + (sc.marginPct !== null ? ' : avec ton prix ' + fmt(ctx.sell1k) + ' $, il te reste ' + fmt(sc.profit1k) + ' $ (' + fmt(sc.marginPct, 1) + ' %).' : '.'));
  if (cand.refill) lines.push('Recharge (refill) disponible' + (sc.hints.refillDays ? ' (' + sc.hints.refillDays + ' jours annoncés)' : sc.hints.lifetime ? ' (à vie, annoncé)' : '') + '.');
  else caveats.push('Pas de recharge : si des abonnés ou likes disparaissent, le fournisseur ne les remet pas.');
  if (sc.measured) lines.push('Tes commandes : ' + sc.orders + ' avec cet ID, ' + fmt(sc.refundPct, 1) + ' % remboursées (risque ' + sc.refundRisk + ').');
  else caveats.push(sc.orders ? 'Seulement ' + sc.orders + ' commande(s) avec cet ID : trop peu pour juger la fiabilité (il en faut ' + MIN_HISTORY + ').' : 'Aucune commande passée avec cet ID : la qualité réelle n’est pas mesurée (essaie avec une petite commande).');
  sc.hints.good.forEach((x) => { if (!/recharge/.test(x)) lines.push('Annoncé par le fournisseur : ' + x + '.'); });
  sc.hints.bad.forEach((x) => caveats.push('Annoncé par le fournisseur : ' + x + '.'));
  if (!sc.fits) caveats.push('Ton catalogue propose ' + ctx.catalogMin + ' à ' + ctx.catalogMax + ' ; ce service accepte ' + (cand.min === null ? '?' : cand.min) + ' à ' + (cand.max === null ? '?' : cand.max) + '.');
  if (sc.match.mismatch) sc.match.notes.forEach((x) => caveats.push(x));
  if (sc.loss) caveats.push('Avec ton prix actuel, chaque vente perdrait de l’argent.');
  return { lines, caveats };
}

/* Choisit le meilleur candidat pour chaque qualité, après avoir montré la liste complète à l'écran.
   Règles : jamais un service qui fait perdre de l'argent, jamais un service d'une autre plateforme, et le plus cher n'est pas
   gagnant d'office (le prix n'entre que par la marge). Si un seul candidat convient, il est proposé pour plusieurs qualités
   et on le dit. */
function recommend(cands, ctxByQuality) {
  const out = {}, used = new Set();
  const CLOSE = 12;   // écart de note (sur 100) en dessous duquel on préfère un service différent pour chaque qualité
  QUALITIES.forEach((q) => {
    const ctx = ctxByQuality[q] || {};
    let scored = cands.map((c) => {
      const cx = Object.assign({}, ctx, { stats: ctx.statsOf ? ctx.statsOf(c.id) : ctx.stats });
      return { cand: c, sc: scoreCandidate(c, q, cx), cx };
    }).filter((x) => x.sc.recommendable).sort((a, b) => b.sc.score - a.sc.score || a.cand.rate - b.cand.rate);
    // Un service dont TES commandes sont souvent remboursées (15 % ou plus, avec assez de commandes) n'est jamais conseillé s'il existe autre chose.
    const safe = scored.filter((x) => x.sc.refundRisk !== 'élevé');
    if (safe.length) scored = safe;
    let pick = scored[0] || null;
    if (!pick) { out[q] = null; return; }
    // Même service que la qualité précédente ? On prend le suivant seulement s'il est presque aussi bon ; sinon on garde le meilleur et on le dit.
    if (used.has(pick.cand.id)) {
      const alt = scored.find((x) => !used.has(x.cand.id));
      if (alt && alt.sc.score >= pick.sc.score - CLOSE) pick = alt;
    }
    const repeated = used.has(pick.cand.id);
    used.add(pick.cand.id);
    const ex = explain(pick.cand, pick.sc, q, pick.cx);
    const rest = scored.filter((x) => x !== pick);
    out[q] = {
      id: pick.cand.id, name: pick.cand.name, rate: pick.cand.rate, score: pick.sc.score, marginPct: pick.sc.marginPct, profit1k: pick.sc.profit1k,
      confidence: pick.sc.orders >= 20 ? 'élevée' : pick.sc.measured ? 'moyenne' : 'faible',
      reasons: ex.lines, caveats: ex.caveats.concat(repeated ? ['Aucun autre service aussi bon n’a été trouvé : ce même service est conseillé pour plusieurs qualités (la différence Standard / Premium / VIP serait alors seulement le prix).'] : []),
      runnerUp: rest[0] ? { id: rest[0].cand.id, name: rest[0].cand.name, score: rest[0].sc.score } : null
    };
  });
  return out;
}

/* ---------- règles de marge par réseau / par service ----------
   Une règle = { mode: 'pct' | 'fixed', value }.
   - pct   : marge visée en pourcentage du prix de vente (5 à 90) → prix = coût ÷ (1 − marge)
   - fixed : montant gagné en dollars pour 1000 (0,01 à 500)     → prix = coût + montant
   Priorité : « réseau/service » > « réseau » > réglage général (marge visée). Les règles ne changent JAMAIS un solde, un paiement ou une
   commande passée : elles servent seulement à calculer le prix de vente visé. */
function ruleKey(platform, type) { return type ? String(platform) + '/' + String(type) : String(platform); }
function ruleFor(rules, platform, type) {
  if (!rules || typeof rules !== 'object') return null;
  return rules[ruleKey(platform, type)] || rules[ruleKey(platform)] || null;
}
/* Nettoie la liste lue dans Firestore : une entrée invalide est ignorée (jamais de plantage). */
function readRules(list) {
  const out = {};
  (Array.isArray(list) ? list : []).slice(0, 400).forEach((r) => {
    if (!r || typeof r !== 'object') return;
    const key = String(r.key || '').trim().slice(0, 80), mode = r.mode === 'fixed' ? 'fixed' : r.mode === 'pct' ? 'pct' : '', v = Number(r.value);
    if (!/^[a-z0-9_-]+(\/[a-z0-9_.-]+)?$/i.test(key) || !mode || !isFinite(v)) return;
    if (mode === 'pct' && (v < 5 || v > 90)) return;
    if (mode === 'fixed' && (v < 0.01 || v > 500)) return;
    out[key] = { mode, value: Math.round(v * 100) / 100 };
  });
  return out;
}
/* Valide ce que l'administrateur envoie (liste de { key, mode, value }) : refuse toute valeur douteuse avec un message clair. */
function checkRules(list) {
  if (!Array.isArray(list)) throw new Error('Règles de marge invalides.');
  if (list.length > 400) throw new Error('Trop de règles de marge (400 au plus).');
  const seen = {}, out = [];
  list.forEach((r, i) => {
    if (!r || typeof r !== 'object') throw new Error('Règle de marge n° ' + (i + 1) + ' invalide.');
    const key = String(r.key || '').trim();
    if (!/^[a-z0-9_-]+(\/[a-z0-9_.-]+)?$/i.test(key)) throw new Error('Règle de marge n° ' + (i + 1) + ' : réseau ou service inconnu.');
    if (seen[key]) throw new Error('Deux règles de marge pour « ' + key + ' » : garde-en une seule.');
    seen[key] = true;
    const mode = r.mode === 'fixed' ? 'fixed' : r.mode === 'pct' ? 'pct' : '';
    if (!mode) throw new Error('Règle « ' + key + ' » : choisis « pourcentage » ou « montant fixe ».');
    const raw = String(r.value == null ? '' : r.value).trim().replace(/\s+/g, '').replace(',', '.'), v = Number(raw);
    if (raw === '' || !isFinite(v)) throw new Error('Règle « ' + key + ' » : tape un nombre.');
    if (mode === 'pct' && (v < 5 || v > 90)) throw new Error('Règle « ' + key + ' » : la marge doit être entre 5 et 90 %.');
    if (mode === 'fixed' && (v < 0.01 || v > 500)) throw new Error('Règle « ' + key + ' » : le montant fixe doit être entre 0,01 $ et 500 $ pour 1000.');
    out.push({ key, mode, value: Math.round(v * 100) / 100 });
  });
  return out;
}
/* Prix de vente visé (pour 1000), arrondi au centime supérieur. */
function targetPrice(cost1k, rule, defaultPct) {
  const c = Number(cost1k);
  if (!(c > 0)) return null;
  if (rule && rule.mode === 'fixed') return Math.ceil(Number(((c + Number(rule.value)) * 100).toFixed(6))) / 100;
  const pct = rule && rule.mode === 'pct' ? Number(rule.value) : (defaultPct > 0 ? defaultPct : DEFAULT_TARGET_MARGIN);
  return Math.ceil(c / (1 - pct / 100) * 100) / 100;
}
/* Marge en % que donne cette règle pour ce coût (pour l'afficher et pour le seuil de sécurité). */
function ruleMarginPct(cost1k, rule, defaultPct) {
  const t = targetPrice(cost1k, rule, defaultPct);
  return t ? Math.round((t - cost1k) / t * 1000) / 10 : null;
}

module.exports = { ruleKey, ruleFor, readRules, checkRules, targetPrice, ruleMarginPct, QUALITIES, QN, MIN_HISTORY, DEFAULT_TARGET_MARGIN, PLATFORM_WORDS, TYPE_WORDS, platformsIn, typesIn, matchInfo, hintsOf, orderStats, scoreCandidate, explain, recommend, marginOf, WEIGHTS };
