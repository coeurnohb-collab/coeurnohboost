// api/_lib/saspay.js
// Aide pour la passerelle SasPay (docs.saspay.me) : Mobile Money dans plusieurs pays d'Afrique
// via une page de paiement hébergée (checkout). Aucune fonction serverless ajoutée : ce fichier
// est un simple module partagé par api/payment-initiate.js et api/payment-webhook.js.
//
// PRINCIPE DE SÉCURITÉ (le même que pour OPTGateway) :
//  - le solde n'est JAMAIS crédité d'après ce que dit le navigateur ni d'après le contenu brut du webhook ;
//  - le webhook (signé) ou le retour de la personne ne font que DÉCLENCHER une vérification :
//    on redemande à SasPay l'état réel de la session puis du paiement, avec notre clé secrète ;
//  - le montant crédité est toujours celui de NOTRE demande (montant en dollars enregistré côté serveur).

const crypto = require('crypto');

const BASE = (process.env.SASPAY_API_BASE || 'https://api.saspay.me/api/v1').replace(/\/+$/, '');

// Une clé API SasPay ressemble à sk_live_xxxxxxxx (production) ou sk_test_xxxxxxxx (essais sans argent réel).
const API_KEY_RE = /^sk_(live|test)_[A-Za-z0-9_-]{8,}$/;

function clean(v) {
  // Les valeurs collées dans Vercel contiennent parfois un espace, un retour à la ligne ou des guillemets.
  return typeof v === 'string' ? v.trim().replace(/^["']+|["']+$/g, '').trim() : '';
}

// Lit les deux secrets dans les variables d'environnement, quel que soit le nom choisi dans Vercel :
//  - clé API   : SASPAY_API_KEY, SASPAY_SECRET_KEY ou SASPAY_SECRET (la valeur commence par sk_live_ / sk_test_)
//  - secret du webhook : SASPAY_WEBHOOK_SECRET, sinon SASPAY_SECRET / SASPAY_SECRET_KEY (la valeur qui ne commence PAS par sk_)
// Ainsi, une inversion des deux noms dans Vercel ne casse rien.
function getCredentials(env) {
  env = env || process.env;
  let apiKey = '';
  for (const n of ['SASPAY_API_KEY', 'SASPAY_SECRET_KEY', 'SASPAY_SECRET']) {
    const v = clean(env[n]);
    if (API_KEY_RE.test(v)) { apiKey = v; break; }
  }
  let webhookSecret = clean(env.SASPAY_WEBHOOK_SECRET);
  if (!webhookSecret) {
    for (const n of ['SASPAY_SECRET', 'SASPAY_SECRET_KEY']) {
      const v = clean(env[n]);
      if (v && !/^sk_/.test(v)) { webhookSecret = v; break; }
    }
  }
  return { apiKey, webhookSecret, live: apiKey.indexOf('sk_live_') === 0 };
}

// Une clé de test en production créditerait de vrais soldes avec de faux paiements : on la refuse,
// sauf si SASPAY_ALLOW_TEST=1 est défini volontairement.
function testKeyBlocked(creds, env) {
  env = env || process.env;
  return !!creds && creds.apiKey.indexOf('sk_test_') === 0 && env.VERCEL_ENV === 'production' && env.SASPAY_ALLOW_TEST !== '1';
}

/* ------------------------- appels à l'API SasPay ------------------------- */

async function request(path, opts) {
  const o = opts || {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), o.timeoutMs || 6000);
  try {
    const headers = { Accept: 'application/json' };
    if (o.headers) Object.assign(headers, o.headers);
    if (o.apiKey) headers.Authorization = 'Bearer ' + o.apiKey;
    if (o.body !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(BASE + path, {
      method: o.method || 'GET',
      headers,
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
      signal: controller.signal
    });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { /* réponse illisible */ }
    return { status: r.status, ok: r.ok, json };
  } finally {
    clearTimeout(timer);
  }
}

// Toutes les réponses SasPay ont la forme { success, data, code } : le contenu utile est dans data.
function unwrap(json) {
  if (json && typeof json === 'object' && json.data && typeof json.data === 'object' && !Array.isArray(json.data)) return json.data;
  return json && typeof json === 'object' ? json : {};
}

// Premier texte lisible trouvé dans une erreur de forme libre (chaîne, liste, ou objet « champ: [messages] »).
function firstText(v, depth) {
  if (typeof v === 'string') return v.trim();
  if ((depth || 0) >= 3 || !v || typeof v !== 'object') return '';
  const items = Array.isArray(v) ? v : Object.keys(v).map((k) => v[k]);
  for (const x of items) { const s = firstText(x, (depth || 0) + 1); if (s) return s; }
  return '';
}

function errorMessage(json) {
  if (!json || typeof json !== 'object') return '';
  const e = json.error;
  if (typeof e === 'string') return e;
  if (e && typeof e.message === 'string') return e.message;
  if (typeof json.message === 'string') return json.message;
  if (typeof json.detail === 'string') return json.detail;
  return firstText(json.errors || json.error_details || (e && typeof e === 'object' ? e.details : null));
}

/* ------------------------- pays et devises ------------------------- */

// Devise locale par pays : sert de secours quand la liste officielle des pays SasPay n'est pas lisible.
const CURRENCY_BY_COUNTRY = {
  BJ: 'XOF', BF: 'XOF', CI: 'XOF', ML: 'XOF', NE: 'XOF', SN: 'XOF', TG: 'XOF', GW: 'XOF',
  CM: 'XAF', CF: 'XAF', TD: 'XAF', CG: 'XAF', GQ: 'XAF', GA: 'XAF',
  CD: 'CDF', GN: 'GNF', GH: 'GHS', NG: 'NGN', KE: 'KES', UG: 'UGX', TZ: 'TZS', ZM: 'ZMW',
  MW: 'MWK', MZ: 'MZN', ET: 'ETB', LS: 'LSL', SL: 'SLE', ZW: 'USD', RW: 'RWF', BI: 'BIF', MG: 'MGA'
};

// Taux de secours (unités locales pour 1 dollar) si le service de taux en direct ne répond pas.
const FALLBACK_RATES = {
  XOF: 600, XAF: 600, CDF: 2800, GNF: 8600, GHS: 12, NGN: 1500, KES: 129, UGX: 3700, TZS: 2600,
  ZMW: 27, MWK: 1750, MZN: 64, ETB: 130, LSL: 18, SLE: 22.5, RWF: 1300, BIF: 2900, MGA: 4500
};
const ZERO_DECIMAL = ['XOF', 'XAF', 'CDF', 'GNF', 'UGX', 'RWF', 'BIF', 'MGA', 'TZS'];

// La liste des pays est publique (aucune clé requise). On accepte plusieurs formes de réponse.
function normalizeCountries(json) {
  let arr = null;
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && json.data && Array.isArray(json.data.results)) arr = json.data.results;
  else if (json && Array.isArray(json.results)) arr = json.results;
  if (!arr) return [];
  const out = [];
  arr.forEach((c) => {
    if (!c || typeof c !== 'object') return;
    const code = String(c.iso2 || c.iso_code || c.country_code || c.code || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return;
    let cur = c.currency_code || c.default_currency || c.currency;
    if (cur && typeof cur === 'object') cur = cur.code;
    cur = String(cur || '').toUpperCase();
    out.push({ code, currency: /^[A-Z]{3}$/.test(cur) ? cur : '', active: c.is_active === undefined ? true : !!c.is_active });
  });
  return out;
}

// VITESSE : la liste des pays et les taux de change changent rarement. On les garde 10 minutes ; une demande identique
// déjà en route est partagée (jamais deux appels en même temps) ; et une copie périmée est servie tout de suite pendant
// qu'une copie fraîche se recharge (la personne n'attend donc presque jamais ces deux appels).
const CACHE_TTL_MS = 10 * 60 * 1000;
let countriesCache = { at: 0, list: null, inflight: null };
function loadCountries(timeoutMs) {
  if (countriesCache.inflight) return countriesCache.inflight;
  const p = (async () => {
    try {
      const r = await request('/countries/', { timeoutMs: timeoutMs || 3000 });
      if (r.ok) {
        const list = normalizeCountries(r.json);
        if (list.length) { countriesCache.list = list; countriesCache.at = Date.now(); }
      }
    } catch (e) { /* secours */ }
    return countriesCache.list || null;
  })().then((v) => { countriesCache.inflight = null; return v; }, () => { countriesCache.inflight = null; return countriesCache.list || null; });
  countriesCache.inflight = p;
  return p;
}
// Renvoie la liste des pays SasPay, ou null si elle est illisible (on utilise alors les valeurs de secours).
async function getCountries() {
  if (countriesCache.list) {
    if (Date.now() - countriesCache.at >= CACHE_TTL_MS) loadCountries(); // rafraîchit en arrière-plan, sans attendre
    return countriesCache.list;
  }
  return loadCountries();
}

let ratesCache = { at: 0, rates: null, inflight: null };
function loadRates(timeoutMs) {
  if (ratesCache.inflight) return ratesCache.inflight;
  const p = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 3000);
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal });
      const j = await r.json();
      if (j && j.result === 'success' && j.rates) { ratesCache.rates = j.rates; ratesCache.at = Date.now(); }
    } catch (e) { /* secours */ } finally { clearTimeout(timer); }
    return ratesCache.rates;
  })().then((v) => { ratesCache.inflight = null; return v; }, () => { ratesCache.inflight = null; return ratesCache.rates; });
  ratesCache.inflight = p;
  return p;
}
// Garde-fou sur le taux en direct : un taux absurde (zéro, négatif, infini, ou 3 fois trop petit / grand par rapport au
// taux de secours connu) ferait payer 3 fois trop peu (ou trop) pour les mêmes dollars. Dans ce cas on garde le taux de
// secours. Sans taux de secours connu, seul un taux strictement positif et fini est accepté.
const RATE_BAND_LOW = 0.4, RATE_BAND_HIGH = 2.5;
function saneRate(live, fallback) {
  const l = Number(live), f = Number(fallback);
  const liveOk = isFinite(l) && l > 0;
  const fbOk = isFinite(f) && f > 0;
  if (liveOk && (!fbOk || (l >= f * RATE_BAND_LOW && l <= f * RATE_BAND_HIGH))) return l;
  return fbOk ? f : null;
}
// Taux de change du jour (marge appliquée par l'appelant). Renvoie null si aucun taux fiable n'existe.
async function usdRate(currency) {
  const cur = String(currency || '').toUpperCase();
  if (cur === 'USD') return 1;
  let live = null;
  try {
    if (!ratesCache.rates) await loadRates();
    else if (Date.now() - ratesCache.at >= CACHE_TTL_MS) loadRates(); // rafraîchit en arrière-plan, sans attendre
    live = ratesCache.rates ? Number(ratesCache.rates[cur]) : null;
  } catch (e) { /* secours */ }
  return saneRate(live, FALLBACK_RATES[cur]);
}

/* ------------------------- réseaux Mobile Money du compte (paiement direct) ------------------------- */

// Une page de paiement SasPay n'affiche QUE les réseaux activés sur NOTRE compte. La liste réelle de ces réseaux se lit
// dans GET /pricing/my-rates/ (une ligne par pays et par réseau, avec payin.available). L'application s'en sert pour
// montrer elle-même les réseaux (MTN, Airtel, Orange, M-Pesa…) et envoyer la demande de confirmation sur le téléphone
// (POST /payments/softpay/), au lieu de dépendre de ce que la page hébergée veut bien afficher.

// Indicatifs téléphoniques des pays où SasPay a (ou peut avoir) du Mobile Money.
const DIAL_BY_COUNTRY = {
  BJ: '229', BF: '226', CI: '225', ML: '223', NE: '227', SN: '221', TG: '228', GW: '245', GN: '224', SL: '232',
  CM: '237', CF: '236', TD: '235', CG: '242', GQ: '240', GA: '241', CD: '243',
  GH: '233', NG: '234', KE: '254', UG: '256', TZ: '255', RW: '250', BI: '257', ZM: '260', MW: '265',
  MZ: '258', ET: '251', LS: '266', ZW: '263', MG: '261'
};

// Numéro saisi par la personne → format international « +256700000000 ». Renvoie '' si le numéro n'est pas plausible.
// Accepté : « 0700 000 000 », « 700000000 », « +256 700 000 000 », « 00256700000000 ». Un numéro d'un AUTRE pays est refusé.
function normalizePhone(country, input) {
  const dial = DIAL_BY_COUNTRY[String(country || '').toUpperCase()];
  if (!dial) return '';
  const s = String(input == null ? '' : input).trim();
  const intl = /^\+/.test(s) || /^00/.test(s);
  let d = s.replace(/\D/g, '');
  if (/^00/.test(s)) d = d.replace(/^00/, '');
  if (intl) {
    if (d.indexOf(dial) !== 0) return '';
  } else if (!(d.indexOf(dial) === 0 && d.length >= dial.length + 8)) {
    d = dial + d.replace(/^0+/, '');
  }
  const national = d.slice(dial.length);
  if (national.length < 6 || national.length > 11) return '';
  return '+' + d;
}

// Texte court et sûr venant de SasPay (nom d'un réseau, consigne de code) : pas de balises, pas de retours à la ligne.
function plain(v, max) {
  return String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 60);
}

// Les réseaux qui demandent un SECOND code reçu par SMS APRÈS l'envoi (Coris Bénin, Wizall Sénégal) restent sur la page
// hébergée : l'application ne gère que le paiement par confirmation sur le téléphone (avec, au besoin, le code préalable).
const CONFIRM_OTP_RE = /coris|wizall/i;

// Réponse de GET /pricing/my-rates/ → [{ country, currency, code, name, otp, help, min, direct }] (seulement payin.available).
// Renvoie null si la réponse n'est pas une liste lisible (l'appelant garde alors son fonctionnement habituel).
function normalizeNetworks(json) {
  let arr = null;
  if (Array.isArray(json)) arr = json;
  else if (json && Array.isArray(json.data)) arr = json.data;
  else if (json && json.data && Array.isArray(json.data.results)) arr = json.data.results;
  else if (json && Array.isArray(json.results)) arr = json.results;
  if (!arr) return null;
  const out = [];
  arr.forEach((n) => {
    if (!n || typeof n !== 'object') return;
    const country = String(n.country_code || '').toUpperCase();
    const code = String(n.network_code || n.code || '').trim();
    const payin = n.payin && typeof n.payin === 'object' ? n.payin : null;
    if (!/^[A-Z]{2}$/.test(country) || !/^[A-Za-z0-9_]{2,40}$/.test(code) || !payin) return;
    const tiers = Array.isArray(payin.tiers) ? payin.tiers : [];
    if (!(payin.available === true || (payin.available === undefined && tiers.length))) return;
    if (/card|crypto|visa|master/i.test(code)) return;
    const mins = tiers.map((t) => num(t && t.min_amount)).filter((x) => x !== null);
    out.push({
      country,
      currency: String(n.currency || '').toUpperCase(),
      code,
      name: plain(n.network_name, 40) || code,
      otp: payin.otp_required === true,
      help: plain(payin.otp_instructions, 240),
      min: mins.length ? Math.min.apply(null, mins) : 0,
      direct: !CONFIRM_OTP_RE.test(code) && !CONFIRM_OTP_RE.test(String(n.network_name || ''))
    });
  });
  return out;
}
function networksFor(list, country) {
  const cc = String(country || '').toUpperCase();
  return (list || []).filter((n) => n.country === cc);
}

let netsCache = { at: 0, list: null, inflight: null };
function loadNetworks(apiKey, timeoutMs) {
  if (netsCache.inflight) return netsCache.inflight;
  const p = (async () => {
    try {
      const r = await request('/pricing/my-rates/', { apiKey, timeoutMs: timeoutMs || 3500 });
      if (r.ok) {
        const list = normalizeNetworks(r.json);
        if (list) { netsCache.list = list; netsCache.at = Date.now(); }
      }
    } catch (e) { /* secours : dernière liste connue */ }
    return netsCache.list || null;
  })().then((v) => { netsCache.inflight = null; return v; }, () => { netsCache.inflight = null; return netsCache.list || null; });
  netsCache.inflight = p;
  return p;
}
// Liste des réseaux du compte (gardée 10 minutes, rafraîchie en arrière-plan), ou null si elle est illisible.
async function getNetworks(apiKey) {
  if (!apiKey) return null;
  if (netsCache.list) {
    if (Date.now() - netsCache.at >= CACHE_TTL_MS) loadNetworks(apiKey).catch(() => {});
    return netsCache.list;
  }
  return loadNetworks(apiKey);
}

// Prépare les caches (à appeler dès qu'une recharge se prépare : ouverture de l'écran, début de la demande).
// Ne lève jamais d'erreur et ne bloque rien.
function warm(apiKey) {
  try {
    if (!countriesCache.list || Date.now() - countriesCache.at >= CACHE_TTL_MS) loadCountries().catch(() => {});
    if (!ratesCache.rates || Date.now() - ratesCache.at >= CACHE_TTL_MS) loadRates().catch(() => {});
    if (apiKey && (!netsCache.list || Date.now() - netsCache.at >= CACHE_TTL_MS)) loadNetworks(apiKey).catch(() => {});
  } catch (e) { /* facultatif */ }
}

// Montant à faire payer en devise locale : dollars × taux × (1 + marge %), arrondi selon la devise.
function toLocalAmount(amountUSD, rate, marginPercent, currency) {
  const raw = amountUSD * rate * (1 + (marginPercent || 0) / 100);
  if (String(currency).toUpperCase() === 'USD') return Math.round(raw * 100) / 100;
  return ZERO_DECIMAL.indexOf(String(currency).toUpperCase()) >= 0 ? Math.ceil(raw) : Math.round(raw * 100) / 100;
}

/* ------------------------- page de paiement (checkout) ------------------------- */

// On ne redirige que vers une adresse saspay.me (jamais vers un lien venu d'ailleurs).
function isSaspayUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /(^|\.)saspay\.me$/i.test(u.hostname);
  } catch (e) { return false; }
}

// Création de la page de paiement. VITESSE : un seul nouvel essai, et seulement si l'échec est RAPIDE (erreur réseau, 5xx,
// 429) : on ne double jamais une attente déjà longue. Au pire : 5 s + 3 s, sous la limite de 10 s de Vercel.
async function createCheckout(apiKey, payload) {
  const t0 = Date.now();
  let r = null, netErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      r = await request('/checkout-sessions/', { method: 'POST', apiKey, body: payload, timeoutMs: attempt === 1 ? 5000 : 3000 });
      netErr = null;
    } catch (e) { r = null; netErr = e; }
    const retryable = netErr ? netErr.name !== 'AbortError' : (r.status >= 500 || r.status === 429);
    if (!retryable || Date.now() - t0 > 2500) break;
  }
  if (!r) throw netErr;
  const d = unwrap(r.json);
  return {
    ok: r.ok,
    status: r.status,
    id: typeof d.id === 'string' ? d.id : '',
    url: typeof d.checkout_url === 'string' ? d.checkout_url : '',
    message: errorMessage(r.json)
  };
}

// Code d'erreur lisible d'une réponse SasPay (ex. prepayment_otp_missing, no_route_available, invalid_customer).
function errorCode(json) {
  if (!json || typeof json !== 'object') return '';
  const e = json.error;
  const c = (e && typeof e === 'object' && typeof e.code === 'string') ? e.code : (typeof json.code === 'string' ? json.code : '');
  return /^[a-z0-9_]{3,60}$/i.test(c) ? c.toLowerCase() : '';
}

// Paiement DIRECT par réseau (« softpay ») : SasPay envoie la demande de confirmation sur le téléphone de la personne.
// Pas de nouvel essai automatique : la clé d'idempotence (notre référence) empêche de toute façon un double envoi si la
// personne réessaie avec la même référence ; une personne qui réessaie lance une NOUVELLE demande, voulue.
async function createSoftpay(apiKey, payload, idemKey) {
  const r = await request('/payments/softpay/', {
    method: 'POST', apiKey, body: payload, timeoutMs: 8000,
    headers: idemKey ? { 'Idempotency-Key': String(idemKey).slice(0, 200) } : undefined
  });
  const d = unwrap(r.json);
  return {
    ok: r.ok,
    status: r.status,
    id: typeof d.id === 'string' ? d.id : '',
    url: typeof d.checkout_url === 'string' ? d.checkout_url : '',
    message: errorMessage(r.json),
    code: errorCode(r.json)
  };
}

/* ------------------------- signature du webhook ------------------------- */

// SasPay envoie X-Webhook-Signature (HMAC-SHA256 hexadécimal en minuscules de « horodatage.corps brut »),
// X-Webhook-Timestamp (secondes) et X-Webhook-Event. On refuse tout écart de plus de 5 minutes (anti-rejeu).
function verifySignature(rawBody, headers, secret, nowMs) {
  const h = headers || {};
  const sig = String(h['x-webhook-signature'] || '').trim().toLowerCase();
  const tsRaw = String(h['x-webhook-timestamp'] || '').trim();
  if (!secret) return { ok: false, reason: 'secret absent' };
  if (!sig || !tsRaw) return { ok: false, reason: 'en-tetes manquants' };
  const ts = Number(tsRaw);
  if (!Number.isFinite(ts)) return { ok: false, reason: 'horodatage illisible' };
  const tsSec = ts > 1e12 ? ts / 1000 : ts;
  if (Math.abs((nowMs || Date.now()) / 1000 - tsSec) > 300) return { ok: false, reason: 'horodatage hors tolerance' };
  const expected = crypto.createHmac('sha256', secret).update(tsRaw + '.' + rawBody).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'signature invalide' };
  return { ok: true };
}

/* ------------------------- lecture et contrôle d'un paiement ------------------------- */

// Vocabulaire TOLÉRANT : selon la version de l'API, « payé » peut s'écrire PAID, SUCCESS, SUCCESSFUL, COMPLETE(D)…
// Un statut inconnu reste « en attente » (jamais crédité à tort) ; seul un mot clairement « payé » déclenche la suite,
// qui revérifie de toute façon le paiement lui-même auprès de SasPay.
const PAID_RE = /^(PAID|SUCCESS|SUCCESSFUL|SUCCEEDED|COMPLETE|COMPLETED|CONFIRMED|APPROVED|DONE)$/;
const DEAD_RE = /^(FAILED|FAILURE|CANCELLED|CANCELED|EXPIRED|REJECTED|DECLINED|ABANDONED)$/;
const SESSION_PAID = { indexOf: (v) => (PAID_RE.test(String(v || '').toUpperCase()) ? 0 : -1) };
const SESSION_DEAD = { indexOf: (v) => (DEAD_RE.test(String(v || '').toUpperCase()) ? 0 : -1) };

function readSession(json) {
  const d = unwrap(json);
  let tx = d.transaction;
  if (tx && typeof tx === 'object') tx = tx.id;
  tx = tx || d.transaction_id || d.payment_id || '';
  if (!tx && Array.isArray(d.payments) && d.payments.length) { const last = d.payments[d.payments.length - 1]; tx = last && typeof last === 'object' ? last.id : last; }
  const st = d.status || d.payment_status || ((d.paid === true || d.is_paid === true) ? 'PAID' : '');
  // Référence que NOUS avons mise dans la session à sa création (metadata.reference), si SasPay la renvoie.
  const mref = d.metadata && typeof d.metadata === 'object' && typeof d.metadata.reference === 'string' ? d.metadata.reference : '';
  return { status: String(st || '').toUpperCase(), transactionId: typeof tx === 'string' ? tx : '', reference: mref };
}

// DIAGNOSTIC : quand un paiement n'aboutit pas, SasPay écrit la raison dans l'un de ces champs (le nom varie selon la
// version de l'API). On la garde, nettoyée et courte, pour l'écran admin (« Dernier contrôle »). Jamais affichée aux clients.
const REASON_KEYS = ['failure_reason', 'failure_message', 'error_message', 'status_message', 'provider_message', 'response_message', 'reason', 'message', 'detail', 'error'];
function pickReason(d) {
  d = d && typeof d === 'object' ? d : {};
  for (const k of REASON_KEYS) {
    const v = d[k];
    const t = typeof v === 'string' ? v : (v && typeof v === 'object' ? firstText(v) : '');
    const clean = String(t || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    // Les messages de politesse du genre « retrieved successfully » ne sont pas une raison.
    if (clean && clean.length >= 3 && !/\b(retrieved|fetched|verified|created)\s+successfully\b/i.test(clean)) return clean.slice(0, 140);
  }
  return '';
}
function pickNetwork(d) {
  d = d && typeof d === 'object' ? d : {};
  const v = d.network || d.network_code || d.network_name || d.operator || (d.payment_method && typeof d.payment_method === 'string' ? d.payment_method : '');
  const t = typeof v === 'string' ? v : (v && typeof v === 'object' ? (v.code || v.name || '') : '');
  return String(t || '').replace(/[^\w .\-]/g, '').slice(0, 40);
}

function num(v) {
  const n = Number(String(v == null ? '' : v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Réponse de GET /payments/{id}/verify/ (champs officiels : status, currency, requested_amount, debited_amount, net_amount).
// Le paiement doit être SUCCESS. Le montant de la SESSION a été fixé par NOS soins côté serveur et SasPay ne la déclare
// « payée » que si la personne a réglé la totalité. Contrôle supplémentaire quand la devise du paiement est la même que
// celle de la session : le montant demandé doit être au moins le nôtre. Si SasPay a converti (Mobile Money, carte, crypto
// dans une autre monnaie), les montants ne sont plus comparables : session PAYÉE + paiement SUCCESS suffisent.
function evaluateVerify(json, expected) {
  const d = unwrap(json);
  const status = String(d.status || '').toUpperCase();
  if (DEAD_RE.test(status)) return { result: 'failed' };
  if (!PAID_RE.test(status)) return { result: 'pending', status };
  const cur = String(d.currency || '').toUpperCase();
  const sameCurrency = !!cur && !!expected.currency && cur === String(expected.currency).toUpperCase();
  if (sameCurrency) {
    let paid = [num(d.debited_amount), num(d.requested_amount), num(d.charged), num(d.amount)].filter((n) => n !== null);
    if (!paid.length) paid = [num(d.net_amount)].filter((n) => n !== null);
    if (!paid.length) return { result: 'review', note: 'montant non fourni' };
    if (Math.max.apply(null, paid) + 0.01 < expected.amount) return { result: 'review', note: 'montant inferieur a la demande' };
  }
  return { result: 'paid', converted: !sameCurrency };
}

// Pour l'admin seulement : va lire le PAIEMENT lui-même (pas seulement la session) et note ce que SasPay en dit
// (statut, réseau choisi, raison). C'est ce qui explique « la demande est partie mais rien n'est arrivé sur le téléphone ».
async function diagnosePayment(sessionId, s, apiKey, sessReason) {
  try {
    let txId = s.transactionId;
    if (!txId) {
      const det = await request('/checkout-sessions/' + encodeURIComponent(sessionId) + '/', { apiKey, timeoutMs: 4000 });
      if (det.ok) { const rs = readSession(det.json); txId = rs.transactionId; if (!sessReason) sessReason = pickReason(unwrap(det.json)); }
    }
    if (!txId) return ' Aucun paiement n\'a été lancé sur cette session : la personne n\'est pas allée jusqu\'à « Payer »' + (sessReason ? ' (SasPay dit : ' + sessReason + ')' : '') + '.';
    const pv = await request('/payments/' + encodeURIComponent(txId) + '/verify/', { apiKey, timeoutMs: 4000 });
    if (!pv.ok) return ' Paiement lancé (' + String(txId).slice(0, 12) + ') mais SasPay refuse de le détailler (HTTP ' + pv.status + ').';
    const d = unwrap(pv.json);
    const st = String(d.status || '').toUpperCase() || 'sans statut';
    const why = pickReason(d) || sessReason;
    const net = pickNetwork(d);
    return ' Paiement lancé chez SasPay « ' + st + ' »' + (net ? ', réseau ' + net : '') + (why ? ' — SasPay dit : ' + why : '') +
      (st === 'PENDING' || st === 'PROCESSING' || st === 'INITIATED' ? ' (la demande est partie vers l\'opérateur ; si le client n\'a rien reçu, le problème est côté opérateur ou numéro : voir le tableau de bord SasPay).' : '.');
  } catch (e) { return ' (Détail du paiement indisponible pour le moment.)'; }
}

// Vérifie une de NOS demandes de recharge auprès de SasPay et la crédite si (et seulement si) elle est payée.
// requestDoc : document Firestore topup_requests ; deps.credit : fonction creditBalanceOnce de payment-webhook.js ;
// deps.trace (facultatif) : objet qui reçoit { note } = la raison, en français, pour l'écran admin.
// Résultats : credited | already | failed | pending | review | skip | error
async function settleRequest(requestDoc, deps) {
  const trace = (deps && deps.trace) || {};
  const r = requestDoc.data() || {};
  const outcome = await settleCore(requestDoc, r, deps, trace);
  // On garde la RAISON du dernier contrôle sur la demande (visible dans l'admin), sans réécrire si rien n'a changé.
  if (outcome !== 'credited' && outcome !== 'already' && trace.note) {
    const prev = r.saspayCheck || {};
    if (prev.note !== trace.note || prev.outcome !== outcome) {
      try { await requestDoc.ref.update({ saspayCheck: { at: new Date().toISOString(), outcome, note: trace.note } }); } catch (e) { /* facultatif */ }
    }
  }
  return outcome;
}

async function settleCore(requestDoc, r, deps, trace) {
  if (r.status === 'completed') { trace.note = 'Déjà créditée.'; return 'already'; }
  const sessionId = typeof r.saspaySessionId === 'string' ? r.saspaySessionId : '';
  // Paiement DIRECT par réseau (softpay) : il n'y a pas de session, seulement le paiement lui-même.
  const directId = !sessionId && typeof r.saspayPaymentId === 'string' ? r.saspayPaymentId : '';
  if (!sessionId && !directId) { trace.note = 'Aucun identifiant de session ni de paiement SasPay sur cette demande.'; return 'skip'; }
  // Une demande déjà « échec / expirée » peut être rouverte si SasPay la dit finalement payée.
  const reopenable = r.status === 'pending_payment' || r.status === 'failed' || r.status === 'expired';
  if (!reopenable && r.status !== 'pending_admin_review') { trace.note = 'Statut « ' + String(r.status || '') + ' » : rien à faire.'; return 'skip'; }
  if (directId) return settleVerify(requestDoc, r, deps, trace, directId, '');

  // 1) État de la session. Si l'adresse /status/ n'existe pas (404…), on lit la fiche complète de la session.
  let sessJson = null;
  try {
    const st = await request('/checkout-sessions/' + encodeURIComponent(sessionId) + '/status/', { apiKey: deps.apiKey, timeoutMs: 5000 });
    if (st.ok) sessJson = st.json;
    else if (st.status >= 500 || st.status === 429) { trace.note = 'SasPay est indisponible pour le moment (HTTP ' + st.status + ').'; return 'error'; }
    else {
      const det = await request('/checkout-sessions/' + encodeURIComponent(sessionId) + '/', { apiKey: deps.apiKey, timeoutMs: 5000 });
      if (det.ok) sessJson = det.json;
      else {
        trace.note = 'SasPay refuse de lire la session (HTTP ' + st.status + ' puis ' + det.status + '). Vérifiez la clé API dans Vercel.';
        return det.status >= 500 || det.status === 429 ? 'error' : 'skip';
      }
    }
  } catch (e) { trace.note = 'SasPay ne répond pas (réseau ou délai dépassé).'; return 'error'; }

  const s = readSession(sessJson);
  if (s.reference && r.saspayReference && s.reference !== r.saspayReference) {
    trace.note = 'La session SasPay ne correspond pas à cette demande (référence différente) : ignorée.';
    return 'skip';
  }
  const sessReason = pickReason(unwrap(sessJson));
  if (SESSION_DEAD.indexOf(s.status) >= 0) {
    if (r.status === 'pending_payment') await requestDoc.ref.update({ status: 'failed', saspayNote: s.status.toLowerCase() });
    trace.note = 'Session SasPay « ' + s.status + ' » : paiement échoué, annulé ou expiré.' + (sessReason ? ' SasPay dit : ' + sessReason + '.' : '');
    return 'failed';
  }
  if (SESSION_PAID.indexOf(s.status) < 0) {
    let note = 'Session SasPay « ' + (s.status || 'sans statut') + ' » : pas encore payée.';
    if (deps.diagnose) note += await diagnosePayment(sessionId, s, deps.apiKey, sessReason);
    trace.note = note;
    return 'pending';
  }

  // 2) Numéro de la transaction.
  let txId = s.transactionId;
  if (!txId) {
    try {
      const det = await request('/checkout-sessions/' + encodeURIComponent(sessionId) + '/', { apiKey: deps.apiKey, timeoutMs: 5000 });
      if (det.ok) txId = readSession(det.json).transactionId;
    } catch (e) { trace.note = 'SasPay ne répond pas (réseau ou délai dépassé).'; return 'error'; }
  }
  if (!txId) {
    await requestDoc.ref.update({ status: 'pending_admin_review', saspayNote: 'paiement sans transaction identifiable' });
    trace.note = 'Session payée, mais SasPay ne donne pas le numéro de transaction : à valider à la main.';
    return 'review';
  }

  // 3) Contrôle du paiement lui-même.
  let vr;
  try { vr = await request('/payments/' + encodeURIComponent(txId) + '/verify/', { apiKey: deps.apiKey, timeoutMs: 5000 }); }
  catch (e) { trace.note = 'SasPay ne répond pas (réseau ou délai dépassé).'; return 'error'; }
  if (!vr.ok) {
    trace.note = 'Contrôle du paiement refusé par SasPay (HTTP ' + vr.status + ').';
    return vr.status >= 500 || vr.status === 429 ? 'error' : 'skip';
  }

  const ev = evaluateVerify(vr.json, { currency: r.saspayCurrency, amount: Number(r.saspayAmount) || 0 });
  if (ev.result === 'pending') {
    const why = pickReason(unwrap(vr.json));
    trace.note = 'Paiement SasPay « ' + (ev.status || unwrap(vr.json).status || 'sans statut') + ' » : pas encore confirmé.' + (why ? ' SasPay dit : ' + why + '.' : '');
    return 'pending';
  }
  if (ev.result === 'failed') {
    if (r.status === 'pending_payment') await requestDoc.ref.update({ status: 'failed', saspayNote: 'echec' });
    const why = pickReason(unwrap(vr.json));
    trace.note = 'Paiement SasPay échoué ou annulé.' + (why ? ' SasPay dit : ' + why + '.' : '');
    return 'failed';
  }
  if (ev.result === 'review') {
    await requestDoc.ref.update({ status: 'pending_admin_review', saspayNote: ev.note, saspayTransactionId: txId });
    trace.note = 'Paiement reçu mais à vérifier à la main (' + ev.note + ').';
    return 'review';
  }

  const amount = r.amountUSD;
  if (typeof amount !== 'number' || !(amount > 0)) { trace.note = 'Montant en dollars absent sur la demande.'; return 'skip'; }
  await requestDoc.ref.update({ saspayTransactionId: txId });
  const out = await deps.credit({
    uid: r.uid, amount, type: 'topup_mobile_money', description: 'Recharge par Mobile Money',
    relatedId: r.saspayReference, requestRef: requestDoc.ref, claim: { provider: 'saspay', id: txId }
  });
  if (out && out.blocked) {
    trace.note = 'Paiement reçu mais mis de côté pour contrôle (' + out.blocked + ').';
    return 'review';
  }
  trace.note = 'Recharge créditée.';
  return out && out.alreadyCredited ? 'already' : 'credited';
}

module.exports = {
  BASE, API_KEY_RE, CURRENCY_BY_COUNTRY, FALLBACK_RATES,
  getCredentials, testKeyBlocked, request, unwrap, errorMessage,
  normalizeCountries, getCountries, usdRate, saneRate, toLocalAmount, warm,
  isSaspayUrl, createCheckout, verifySignature,
  readSession, evaluateVerify, settleRequest, pickReason, pickNetwork
};
