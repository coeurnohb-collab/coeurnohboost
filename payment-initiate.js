// api/payment-initiate.js
// Point d'entree UNIQUE pour demarrer une recharge de solde, quel que soit
// le moyen de paiement (crypto Cryptomus, Mobile Money et carte via
// OPT Gateway, Mobile Money multi-pays via SasPay). Routeur unique par "provider".
//
// Pourquoi cette fusion : Vercel (plan gratuit) limite a 12 fonctions
// serverless dans /api. Voir wallet-ledger.js pour le detail.
//
// SECURITE (chantier 3) :
//  - jeton Firebase verifie AVEC controle de revocation (security.js)
//  - limite de frequence (anti-script uniquement) : PAY_INIT_LIMIT demarrages de paiement / 15 min / personne,
//    assez large pour qu'une vraie personne ne l'atteigne jamais
//  - le MONTANT est valide (nombre fini, entre MIN_TOPUP_USD et MAX_TOPUP_USD)
//  - CRYPTO : la devise est desormais FORCEE a USD cote serveur. Avant, le
//    navigateur pouvait envoyer une autre devise (ex: "RUB" avec amount=1000)
//    et le webhook creditait 1000$ alors que la facture reelle ne valait que
//    quelques dollars.
//  - appels aux fournisseurs avec delai maximum (evite un blocage silencieux
//    jusqu'a la coupure de Vercel)

const admin = require('firebase-admin');
const crypto = require('crypto');
const {
  initFirebaseAdmin, getBody, verifyCaller, enforceRateLimit, sendError, HttpError
} = require('./_lib/security');
const saspay = require('./_lib/saspay');
const topupSeal = require('./_lib/topup-seal');
const { recordSeen, restoreAccount } = require('./_lib/inactive-cleanup');
const { onlineCounts, onlineMembers, setHidden, markOffline } = require('./_lib/online-now');

initFirebaseAdmin();
const db = admin.firestore();

// Limites d'une recharge, en dollars. Modifiables ici si besoin.
const MIN_TOPUP_USD = 0.5;
const MAX_TOPUP_USD = 1000;

// Garde-fous anti-abus (une vraie personne ne les atteint jamais) : démarrages de paiement par fenêtre, et demandes
// laissées sans paiement en 24 h. Modifiables ici si besoin.
const PAY_INIT_LIMIT = 60;
const PAY_INIT_WINDOW_SEC = 900;
const MAX_UNPAID_24H = 40;

// Retour apres paiement : l'application, ou la page autonome d'un panel (adresse validee, jamais une URL libre).
// L'application revient sur l'adresse OU la personne l'utilise deja (sa connexion y est conservee) : sinon, le retour
// tombait sur une autre adresse, ou elle apparaissait deconnectee, voire hors de l'application installee.
// Seules ces adresses officielles sont acceptees ; toute autre valeur est ignoree.
const RETURN_ORIGINS = ['https://coeurnohuniverse.com', 'https://www.coeurnohuniverse.com', 'https://coeurnohboost.vercel.app'];
function returnBase(body) {
  const slug = body && typeof body.returnSlug === 'string' ? body.returnSlug.toLowerCase() : '';
  if (/^[a-z0-9-]{3,30}$/.test(slug)) return 'https://coeurnohuniverse.com/panel/' + slug + '?payment=';
  const o = body && typeof body.returnOrigin === 'string' ? body.returnOrigin.trim().toLowerCase().replace(/\/+$/, '') : '';
  return (RETURN_ORIGINS.indexOf(o) >= 0 ? o : 'https://coeurnohboost.vercel.app') + '/?payment=';
}

function parseAmountUSD(value) {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n * 100) / 100;
  if (rounded < MIN_TOPUP_USD || rounded > MAX_TOPUP_USD) return null;
  return rounded;
}

const AMOUNT_ERROR = `Montant invalide (entre ${MIN_TOPUP_USD}$ et ${MAX_TOPUP_USD}$).`;

// fetch avec delai maximum : si le fournisseur ne repond pas, on abandonne
// proprement au lieu d'attendre jusqu'a la coupure de la fonction.
async function fetchWithTimeout(url, options, ms = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// VITESSE : le profil (e-mail, nom, langue) se lit UNE seule fois par demande — et en même temps que les contrôles
// anti-abus, pas après. Une demande en cours est partagée entre tous les appels (mémoire de 20 s).
const profileMemo = new Map();
function getUserProfile(uid) {
  const hit = profileMemo.get(uid);
  if (hit && Date.now() - hit.at < 20000) return hit.p;
  if (profileMemo.size > 500) profileMemo.clear();
  const p = (async () => {
    try {
      const s = await db.collection('users').doc(uid).get();
      const d = s.exists ? (s.data() || {}) : {};
      return {
        email: typeof d.email === 'string' && d.email ? d.email : null,
        name: typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 60) : '',
        lang: ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'].includes(d.lang) ? d.lang : 'fr'
      };
    } catch (e) { return { email: null, name: '', lang: 'fr' }; }
  })();
  profileMemo.set(uid, { at: Date.now(), p });
  return p;
}

// Langue de l'interface choisie par la personne (profil users/{uid}.lang), français par défaut.
async function getUserLang(uid) { return (await getUserProfile(uid)).lang; }

// Messages affichés quand le Mobile Money ne peut pas être utilisé. Ton posé, avec une issue claire (la crypto).
const MOBILE_MSG = {
  country: {
    fr: "Le paiement par Mobile Money n'est pas encore disponible dans ton pays. Pas de souci : la carte bancaire et la crypto fonctionnent partout. Choisis « Carte » ou « Crypto » ci-dessus pour recharger en quelques minutes.",
    en: "Mobile Money payments are not available in your country yet. No worries: crypto payment works everywhere. Choose “Crypto” above to top up in a few minutes.",
    es: "El pago por Mobile Money aún no está disponible en tu país. Sin problema: el pago con cripto funciona en todas partes. Elige «Cripto» arriba para recargar en pocos minutos.",
    it: "Il pagamento con Mobile Money non è ancora disponibile nel tuo paese. Nessun problema: il pagamento in cripto funziona ovunque. Scegli «Cripto» qui sopra per ricaricare in pochi minuti.",
    pt: "O pagamento por Mobile Money ainda não está disponível no seu país. Sem problema: o pagamento em cripto funciona em qualquer lugar. Escolha «Cripto» acima para recarregar em poucos minutos.",
    de: "Die Zahlung per Mobile Money ist in deinem Land noch nicht verfügbar. Kein Problem: Bankkarte und Krypto funktionieren überall. Wähle oben „Karte“ oder „Krypto“, um in wenigen Minuten aufzuladen.",
    sw: "Malipo kwa Mobile Money bado hayapatikani nchini kwako. Usijali: kadi ya benki na crypto vinafanya kazi kila mahali. Chagua “Kadi” au “Crypto” hapo juu ili uweke pesa ndani ya dakika chache.",
    ln: "Kofuta na Mobile Money ezali naino te na mokili na yo. Mpasi te: carte ya banki mpe crypto esalaka na bisika nyonso. Pona « Carte » to « Crypto » na likoló mpo na kotia mbongo na mwa miniti."
  },
  operator: {
    fr: "Cet opérateur n'est pas disponible pour le moment dans ton pays. Choisis un autre opérateur, ou utilise le paiement par crypto, disponible partout.",
    en: "This operator is not available in your country at the moment. Pick another operator, or use crypto payment, available everywhere.",
    es: "Este operador no está disponible por ahora en tu país. Elige otro operador o usa el pago con cripto, disponible en todas partes.",
    it: "Questo operatore al momento non è disponibile nel tuo paese. Scegli un altro operatore oppure usa il pagamento in cripto, disponibile ovunque.",
    pt: "Este operador não está disponível no momento no seu país. Escolha outro operador ou use o pagamento em cripto, disponível em qualquer lugar.",
    de: "Dieser Anbieter ist in deinem Land im Moment nicht verfügbar. Wähle einen anderen Anbieter oder nutze die Krypto-Zahlung, die überall verfügbar ist.",
    sw: "Mtoa huduma huyu hapatikani nchini kwako kwa sasa. Chagua mtoa huduma mwingine, au tumia malipo ya crypto yanayopatikana kila mahali.",
    ln: "Opérateur oyo ezali te na mokili na yo sikoyo. Pona opérateur mosusu, to salela kofuta na crypto oyo ezali na bisika nyonso."
  },
  unavailable: {
    fr: "Le paiement par Mobile Money est momentanément indisponible. Réessaie un peu plus tard, ou utilise le paiement par crypto.",
    en: "Mobile Money payment is temporarily unavailable. Please try again later, or use crypto payment.",
    es: "El pago por Mobile Money no está disponible temporalmente. Inténtalo más tarde o usa el pago con cripto.",
    it: "Il pagamento con Mobile Money è temporaneamente non disponibile. Riprova più tardi oppure usa il pagamento in cripto.",
    pt: "O pagamento por Mobile Money está temporariamente indisponível. Tente novamente mais tarde ou use o pagamento em cripto.",
    de: "Die Zahlung per Mobile Money ist vorübergehend nicht verfügbar. Versuche es etwas später erneut oder nutze die Krypto-Zahlung.",
    sw: "Malipo kwa Mobile Money hayapatikani kwa muda. Jaribu tena baadaye, au tumia malipo ya crypto.",
    ln: "Kofuta na Mobile Money ekoki te mpo na mwa ntango. Meká lisusu na nsima, to salela kofuta na crypto."
  }
};
async function mobileUnavailable(uid, reason, operators) {
  const lang = await getUserLang(uid);
  // supported:true + success:false → l'application affiche ce texte au lieu de créer une demande « manuelle » silencieuse.
  return { status: 200, json: { supported: true, success: false, code: 'mobile_' + reason, error: MOBILE_MSG[reason][lang], availableOperators: operators || [] } };
}

async function getUserEmail(uid) { return (await getUserProfile(uid)).email; }

// Réglages de paiement (document Firestore settings/payments_config) : lus au plus une fois toutes les 30 secondes
// par instance du serveur (avant : une lecture à CHAQUE recharge, parfois deux). Un changement fait dans Firestore
// est donc pris en compte en 30 secondes au plus.
let paymentsCfg = { at: 0, data: null };
async function getPaymentsConfig() {
  if (paymentsCfg.data && Date.now() - paymentsCfg.at < 30000) return paymentsCfg.data;
  let data = paymentsCfg.data || {};
  try {
    const s = await db.collection('settings').doc('payments_config').get();
    data = s.exists ? (s.data() || {}) : {};
  } catch (e) { /* on garde les derniers réglages connus */ }
  paymentsCfg = { at: Date.now(), data };
  return data;
}

/* ========================= CRYPTOMUS ========================= */

async function handleCryptomus(uid, body) {
  const amount = parseAmountUSD(body.amount);
  if (amount === null) {
    return { status: 400, json: { success: false, error: AMOUNT_ERROR } };
  }

  const merchantId = process.env.CRYPTOMUS_MERCHANT_ID;
  const apiKey = process.env.CRYPTOMUS_PAYMENT_KEY;
  if (!merchantId || !apiKey) {
    console.error('CRYPTOMUS: variables environnement manquantes');
    return { status: 500, json: { success: false, error: 'Configuration serveur manquante' } };
  }

  const orderId = `topup_${uid}_${Date.now()}`;
  const payload = {
    amount: amount.toFixed(2),
    currency: 'USD', // FORCE : jamais la devise envoyee par le navigateur
    order_id: orderId,
    url_callback: 'https://coeurnohboost.vercel.app/api/payment-webhook?provider=cryptomus',
    url_success: returnBase(body) + 'success',
    url_return: returnBase(body) + 'failed',
    lifetime: 3600
  };

  const jsonPayload = JSON.stringify(payload);
  const base64Payload = Buffer.from(jsonPayload).toString('base64');
  const sign = crypto.createHash('md5').update(base64Payload + apiKey).digest('hex');

  // Cryptomus répond parfois lentement ou par une page d'erreur : on réessaie une fois (2 essais de 4,5 s max,
  // le total reste sous la limite de 10 s de Vercel) et on note la vraie raison pour comprendre le souci.
  let data = null, lastReason = '';
  for (let attempt = 1; attempt <= 2 && !data; attempt++) {
    try {
      const cryptomusResponse = await fetchWithTimeout('https://api.cryptomus.com/v1/payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'merchant': merchantId, 'sign': sign },
        body: jsonPayload
      }, 4500);
      const text = await cryptomusResponse.text();
      try { data = JSON.parse(text); }
      catch (e) { lastReason = 'réponse illisible, HTTP ' + cryptomusResponse.status; }
    } catch (e) {
      lastReason = e && e.name === 'AbortError' ? 'délai dépassé' : 'connexion impossible';
    }
  }
  if (!data) {
    console.error('CRYPTOMUS injoignable :', lastReason);
    return { status: 502, json: { success: false, error: 'Le service de paiement crypto ne répond pas (' + lastReason + '). Réessaie dans un instant.' } };
  }

  if (data.state !== 0 || !data.result || !data.result.url) {
    console.error('CRYPTOMUS erreur:', data && data.message);
    return { status: 400, json: { success: false, error: (data && data.message) || 'Erreur Cryptomus' } };
  }

  const userEmail = await getUserEmail(uid);
  await db.collection('topup_requests').add(topupSeal.stamp({
    uid, email: userEmail, method: 'crypto', amountUSD: amount,
    status: 'pending_payment', cryptomusOrderId: orderId,
    cryptomusInvoiceId: data.result.uuid, createdAt: new Date().toISOString()
  }));

  return { status: 200, json: { success: true, paymentUrl: data.result.url, invoiceId: data.result.uuid, orderId } };
}

/* ========================= MBOTEPAY (Mobile Money) ========================= */

const MBOTEPAY_MAP = {
  CD: { country: 'COD', currency: 'CDF', currencies: ['CDF', 'USD'], operators: {
    'Vodacom M-Pesa': 'VODACOM_MPESA_COD', 'Airtel Money': 'AIRTEL_COD', 'Orange Money': 'ORANGE_COD'
  }},
  BJ: { country: 'BEN', currency: 'XOF', currencies: ['XOF'], operators: {
    'MTN Mobile Money': 'MTN_MOMO_BEN', 'Moov Money': 'MOOV_BEN'
  }},
  CI: { country: 'CIV', currency: 'XOF', currencies: ['XOF'], operators: {
    'MTN Mobile Money': 'MTN_MOMO_CIV', 'Orange Money': 'ORANGE_CIV'
  }},
  CM: { country: 'CMR', currency: 'XAF', currencies: ['XAF'], operators: { 'MTN Mobile Money': 'MTN_MOMO_CMR' }},
  CG: { country: 'COG', currency: 'XAF', currencies: ['XAF'], operators: {
    'Airtel Money': 'AIRTEL_COG', 'MTN Mobile Money': 'MTN_MOMO_COG'
  }},
  GA: { country: 'GAB', currency: 'XAF', currencies: ['XAF'], operators: { 'Airtel Money': 'AIRTEL_GAB' }},
  SN: { country: 'SEN', currency: 'XOF', currencies: ['XOF'], operators: {
    'Orange Money': 'ORANGE_SEN', 'Free Money': 'FREE_SEN'
  }},
  KE: { country: 'KEN', currency: 'KES', currencies: ['KES'], operators: { 'M-Pesa (Safaricom)': 'MPESA_KEN' }},
  RW: { country: 'RWA', currency: 'RWF', currencies: ['RWF'], operators: {
    'Airtel Money': 'AIRTEL_RWA', 'MTN Mobile Money': 'MTN_MOMO_RWA'
  }},
  UG: { country: 'UGA', currency: 'UGX', currencies: ['UGX'], operators: {
    'Airtel Money': 'AIRTEL_OAPI_UGA', 'MTN Mobile Money': 'MTN_MOMO_UGA'
  }},
  ZM: { country: 'ZMB', currency: 'ZMW', currencies: ['ZMW'], operators: {
    'Airtel Money': 'AIRTEL_OAPI_ZMB', 'MTN Mobile Money': 'MTN_MOMO_ZMB', 'Zamtel Kwacha': 'ZAMTEL_ZMB'
  }},
  SL: { country: 'SLE', currency: 'SLE', currencies: ['SLE'], operators: { 'Orange Money': 'ORANGE_SLE' }}
};

const FALLBACK_RATES = { CDF: 2800, XOF: 600, XAF: 600, KES: 129, RWF: 1300, UGX: 3700, ZMW: 27, SLE: 22.5 };
const MARGIN_PERCENT = 5;

async function getRate(currency) {
  try {
    const res = await fetchWithTimeout('https://open.er-api.com/v6/latest/USD', {}, 4000);
    const data = await res.json();
    if (data && data.result === 'success' && data.rates && data.rates[currency]) {
      // Garde-fou : un taux absurde est écarté (même règle que pour SasPay).
      const ok = saspay.saneRate(data.rates[currency], FALLBACK_RATES[currency]);
      if (ok) return ok;
    }
  } catch (e) {
    console.log('[payment-initiate] Taux en direct indisponible, fallback utilise :', e.message);
  }
  // Jamais de « 1 » par défaut : un taux inconnu ferait payer 1 unité locale pour 1 dollar.
  return FALLBACK_RATES[currency] || null;
}

// Mobile Money direct (MbotePay) : seulement les pays où l'argent peut réellement être récupéré (RDC par défaut).
// Modifiable sans code : document Firestore settings/payments_config, champ mbotepayCountries (ex. ["CD","CG"]).
const MBOTEPAY_ALLOWED_DEFAULT = ['CD'];
async function mbotepayAllowed() {
  const l = (await getPaymentsConfig()).mbotepayCountries;
  if (Array.isArray(l) && l.length) return l.filter((c) => typeof c === 'string').map((c) => c.toUpperCase());
  return MBOTEPAY_ALLOWED_DEFAULT;
}

async function handleMbotepay(uid, body) {
  const { countryCode, operatorName, phone, chargeCurrency } = body;
  const amountUSD = parseAmountUSD(body.amountUSD);
  if (amountUSD === null) {
    return { status: 400, json: { supported: true, success: false, error: AMOUNT_ERROR } };
  }
  if (typeof countryCode !== 'string' || typeof operatorName !== 'string' || typeof phone !== 'string') {
    return { status: 400, json: { supported: true, success: false, error: 'Paramètres manquants' } };
  }
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) {
    return { status: 400, json: { supported: true, success: false, error: 'Numéro de téléphone invalide.' } };
  }

  const mapping = Object.prototype.hasOwnProperty.call(MBOTEPAY_MAP, countryCode) ? MBOTEPAY_MAP[countryCode] : null;
  if (!mapping || !(await mbotepayAllowed()).includes(countryCode)) return await mobileUnavailable(uid, 'country');
  if (!Object.prototype.hasOwnProperty.call(mapping.operators, operatorName)) {
    return await mobileUnavailable(uid, 'operator', Object.keys(mapping.operators));
  }

  const apiKey = process.env.MBOTEPAY_API_KEY;
  if (!apiKey) {
    console.error('[payment-initiate] MBOTEPAY_API_KEY manquante');
    return await mobileUnavailable(uid, 'unavailable');
  }

  const finalCurrency = (typeof chargeCurrency === 'string' && mapping.currencies.includes(chargeCurrency)) ? chargeCurrency : mapping.currency;

  let chargeAmount;
  if (finalCurrency === 'USD') {
    chargeAmount = Math.round(amountUSD * 100) / 100;
  } else {
    const rate = await getRate(finalCurrency);
    if (!rate) return await mobileUnavailable(uid, 'unavailable');
    const adjustedRate = rate * (1 + MARGIN_PERCENT / 100);
    chargeAmount = Math.round(amountUSD * adjustedRate);
  }

  const reference = `topup_${uid}_${Date.now()}`;

  let mbotepayResponse, data;
  try {
    mbotepayResponse = await fetchWithTimeout('https://app.mbotepay.com/api/v1/payin', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': reference },
      body: JSON.stringify({
        amount: chargeAmount, currency: finalCurrency, country: mapping.country,
        operator: mapping.operators[operatorName], phone: digits, reference,
        callback_url: 'https://coeurnohboost.vercel.app/api/payment-webhook?provider=mbotepay'
      })
    });
    data = await mbotepayResponse.json();
  } catch (e) {
    console.error('[payment-initiate] MboтePay injoignable :', e.message);
    return { status: 200, json: { supported: true, success: false, error: 'Le service Mobile Money ne répond pas. Réessaie dans un instant.' } };
  }
  console.log('[payment-initiate] MboтePay statut HTTP =', mbotepayResponse.status);

  if (!mbotepayResponse.ok || data.error) {
    return { status: 200, json: { supported: true, success: false, error: (data.error && data.error.message) || 'Erreur MboтePay' } };
  }

  const userEmail = await getUserEmail(uid);
  await db.collection('topup_requests').add(topupSeal.stamp({
    uid, email: userEmail, method: 'mobile', country: mapping.country, operator: operatorName,
    phone: digits, amountUSD, localAmount: chargeAmount,
    localCurrency: finalCurrency, status: 'pending_payment', mbotepayReference: reference,
    createdAt: new Date().toISOString()
  }));

  return { status: 200, json: { supported: true, success: true, reference, localAmount: chargeAmount, currency: finalCurrency } };
}

/* ========================= SASPAY (Mobile Money, plusieurs pays) ========================= */
// Même parcours que OPTGateway pour l'application et le panel : le navigateur envoie
// { provider: 'optgateway', onlyMethod: 'mobile_money', countryCode } et reçoit { paymentUrl }.
// C'est ICI que le Mobile Money est aiguillé vers SasPay. SasPay couvre PLUSIEURS pays ; OPTGateway ne couvre
// que la carte et le Mobile Money congolais. L'aiguillage se règle donc PAYS PAR PAYS, sans toucher au code :
// document Firestore settings/payments_config, champ mobileMoneyByCountry, par exemple { "CD": "optgateway" }
// (réglable d'un bouton dans l'admin, onglet Dépôts). Un pays absent de cette liste reste sur SasPay.
// L'ancien champ global mobileMoneyProvider existe encore (« optgateway » ou « saspay » pour TOUS les pays).
// Le solde est crédité UNIQUEMENT par api/payment-webhook.js, après vérification auprès du fournisseur.

async function mobileMoneyViaSaspay(countryCode) {
  const cfg = await getPaymentsConfig();
  const cc = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  const by = cfg.mobileMoneyByCountry;
  if (cc && by && typeof by === 'object' && typeof by[cc] === 'string') {
    const v = by[cc].toLowerCase();
    if (v === 'optgateway') return false;
    if (v === 'saspay') return true;
  }
  const pref = typeof cfg.mobileMoneyProvider === 'string' ? cfg.mobileMoneyProvider.toLowerCase() : '';
  if (pref === 'optgateway') return false;
  if (pref === 'saspay') return true;
  return !!saspay.getCredentials().apiKey; // par défaut : SasPay dès que la clé existe
}

async function getUserName(uid) { return (await getUserProfile(uid)).name || 'Client Coeurnoh'; }

// Messages COURTS (l'application n'affiche que les messages de 160 caractères au plus), avec une issue claire.
const SAS_MSG = {
  country: {
    fr: "Le Mobile Money n'est pas encore disponible dans ton pays. Utilise la carte ou la crypto, disponibles partout.",
    en: "Mobile Money is not available in your country yet. Use card or crypto, available everywhere.",
    es: "El Mobile Money aún no está disponible en tu país. Usa tarjeta o cripto, disponibles en todas partes.",
    it: "Il Mobile Money non è ancora disponibile nel tuo paese. Usa carta o cripto, disponibili ovunque.",
    pt: "O Mobile Money ainda não está disponível no seu país. Use cartão ou cripto, disponíveis em qualquer lugar.",
    de: "Mobile Money ist in deinem Land noch nicht verfügbar. Nutze Karte oder Krypto, überall verfügbar.",
    sw: "Mobile Money bado haipatikani nchini kwako. Tumia kadi au crypto, vinapatikana kila mahali.",
    ln: "Mobile Money ezali naino te na mokili na yo. Salela carte to crypto, ezali na bisika nyonso."
  },
  unavailable: {
    fr: "Le Mobile Money est momentanément indisponible. Réessaie plus tard, ou utilise la carte ou la crypto.",
    en: "Mobile Money is temporarily unavailable. Try again later, or use card or crypto.",
    es: "El Mobile Money no está disponible por ahora. Inténtalo más tarde o usa tarjeta o cripto.",
    it: "Il Mobile Money è temporaneamente non disponibile. Riprova più tardi o usa carta o cripto.",
    pt: "O Mobile Money está temporariamente indisponível. Tente mais tarde ou use cartão ou cripto.",
    de: "Mobile Money ist vorübergehend nicht verfügbar. Versuche es später erneut oder nutze Karte oder Krypto.",
    sw: "Mobile Money haipatikani kwa muda. Jaribu tena baadaye, au tumia kadi au crypto.",
    ln: "Mobile Money ekoki te mpo na mwa ntango. Meká lisusu na nsima, to salela carte to crypto."
  },
  // SasPay a refusé ce pays au moment de créer la page de paiement (ex. Zimbabwe) : même issue claire qu'un pays non ouvert.
  refused: {
    fr: "Le Mobile Money n'est pas disponible pour ce pays pour le moment. Utilise la carte ou la crypto : ça marche partout.",
    en: "Mobile Money is not available for this country right now. Use card or crypto: they work everywhere.",
    es: "El Mobile Money no está disponible para este país por ahora. Usa tarjeta o cripto: funcionan en todas partes.",
    it: "Il Mobile Money non è disponibile per questo paese al momento. Usa carta o cripto: funzionano ovunque.",
    pt: "O Mobile Money não está disponível para este país de momento. Use cartão ou cripto: funcionam em qualquer lugar.",
    de: "Mobile Money ist für dieses Land im Moment nicht verfügbar. Nutze Karte oder Krypto: das funktioniert überall.",
    sw: "Mobile Money haipatikani kwa nchi hii kwa sasa. Tumia kadi au crypto: vinafanya kazi kila mahali.",
    ln: "Mobile Money ezali te mpo na mokili oyo sikoyo. Salela carte to crypto: esalaka na bisika nyonso."
  }
};
async function saspayUnavailable(uid, reason) {
  const lang = await getUserLang(uid);
  return { status: 200, json: { supported: true, success: false, code: 'mobile_' + reason, error: SAS_MSG[reason][lang] } };
}
// Refus de SasPay : on ne montre JAMAIS son texte brut, sauf s'il parle du montant (minimum / maximum), utile à la personne.
// Le vrai motif est écrit dans les journaux Vercel pour comprendre la cause.
async function saspayRefused(uid, session, country) {
  console.error('[payment-initiate][saspay] refus HTTP', session.status, 'pays', country, '—', String(session.message || '').slice(0, 200));
  const msg = typeof session.message === 'string' ? session.message.trim() : '';
  if (msg && msg.length <= 140 && /montant|amount|minimum|maximum|\bmin\b|\bmax\b|limit/i.test(msg)) {
    return { status: 200, json: { supported: true, success: false, code: 'mobile_amount', error: msg } };
  }
  return await saspayUnavailable(uid, 'refused');
}

async function handleSaspay(uid, body, amount) {
  const creds = saspay.getCredentials();
  if (!creds.apiKey || saspay.testKeyBlocked(creds)) {
    console.error('[payment-initiate][saspay] cle API absente (ou cle de test en production)');
    return await saspayUnavailable(uid, 'unavailable');
  }

  const country = typeof body.countryCode === 'string' ? body.countryCode.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(country)) {
    return { status: 400, json: { success: false, error: 'Pays invalide.' } };
  }

  // Pays et devise : d'abord la liste officielle de SasPay (publique), sinon nos valeurs de secours.
  const countries = await saspay.getCountries();
  let currency = '';
  if (countries) {
    const c = countries.find((x) => x.code === country);
    if (!c || !c.active) return await saspayUnavailable(uid, 'country');
    currency = c.currency;
  }
  currency = currency || saspay.CURRENCY_BY_COUNTRY[country] || '';
  if (!currency) return await saspayUnavailable(uid, 'country');

  const rate = await saspay.usdRate(currency);
  if (!rate) {
    console.error('[payment-initiate][saspay] aucun taux de change fiable pour', currency);
    return await saspayUnavailable(uid, 'unavailable');
  }
  const localAmount = saspay.toLocalAmount(amount, rate, MARGIN_PERCENT, currency);

  // Référence unique, courte, sans information personnelle.
  const reference = `sp${Date.now().toString(36)}${crypto.randomBytes(4).toString('hex')}`;
  const [userEmail, userName] = await Promise.all([getUserEmail(uid), getUserName(uid)]);
  const payload = {
    amount: localAmount.toFixed(2),
    currency,
    description: 'Recharge Coeurnoh Universe',
    country,
    customer_email: userEmail || 'client@coeurnohuniverse.com',
    customer_name: userName,
    return_url: returnBase(body) + 'success',
    metadata: { kind: 'topup', reference }
  };

  let session;
  try { session = await saspay.createCheckout(creds.apiKey, payload); }
  catch (e) {
    console.error('[payment-initiate][saspay] injoignable :', e && e.name);
    return { status: 502, json: { success: false, error: 'Le service de paiement ne répond pas. Réessaie dans un instant.' } };
  }
  if (!session.ok || !session.id || !session.url) {
    // Erreur du côté de SasPay (5xx / trop de demandes) : indisponibilité passagère ; sinon : refus de ce pays ou de ce montant.
    if (session.status >= 500 || session.status === 429) {
      console.error('[payment-initiate][saspay] indisponible, HTTP', session.status);
      return await saspayUnavailable(uid, 'unavailable');
    }
    return await saspayRefused(uid, session, country);
  }
  if (!saspay.isSaspayUrl(session.url)) {
    console.error('[payment-initiate][saspay] url de paiement inattendue');
    return { status: 502, json: { success: false, error: 'Réponse inattendue du service de paiement.' } };
  }

  await db.collection('topup_requests').add(topupSeal.stamp({
    uid, email: userEmail, method: 'saspay', amountUSD: amount,
    country, saspayCurrency: currency, saspayAmount: localAmount,
    status: 'pending_payment', saspayReference: reference,
    saspaySessionId: session.id, createdAt: new Date().toISOString()
  }));

  return { status: 200, json: { success: true, paymentUrl: session.url, reference } };
}

/* ========================= OPTGATEWAY (carte + Mobile Money + illicocash) ========================= */
// Page de paiement HEBERGEE par OPTGateway : le serveur cree une "session" avec la
// cle secrete (jamais visible du navigateur), puis le client est redirige vers
// l'adresse "url" renvoyee. Le solde n'est credite QUE par payment-webhook.js,
// apres re-verification de la session aupres d'OPTGateway (jamais d'apres le
// retour navigateur, qui peut etre modifie par le client).

const OPTGATEWAY_BASE = (process.env.OPTGATEWAY_API_BASE || 'https://pay.optsolution.pro').replace(/\/+$/, '');

// Minimum pour ce moyen : la carte bancaire est refusee par OPTGateway sous un certain montant
// (constate a 1 $). Modifiable ici si OPTGateway confirme un autre seuil.
const MIN_OPT_USD = 2;

// Pays où le Mobile Money passe par la page hébergée OPTGateway : les 20 pays publiés par OPTGateway
// (optsolution.pro). La personne y choisit son opérateur (MTN, Airtel, Orange, M-Pesa…).
// La RDC (CD) reste en Mobile Money direct (MbotePay) dans l'application, mais OPTGateway l'accepte aussi.
// Modifiable sans code : document Firestore settings/payments_config, champ optgatewayMobileCountries (ex. ["UG","KE"]).
const OPT_MOBILE_COUNTRIES_DEFAULT = ['BJ', 'BF', 'CM', 'CG', 'CI', 'ET', 'GA', 'GH', 'KE', 'LS', 'MW', 'MZ', 'NG', 'UG', 'CD', 'SN', 'SL', 'TZ', 'ZM', 'ZW'];
async function optMobileCountries() {
  const l = (await getPaymentsConfig()).optgatewayMobileCountries;
  if (Array.isArray(l) && l.length) return l.filter((c) => typeof c === 'string').map((c) => c.toUpperCase());
  return OPT_MOBILE_COUNTRIES_DEFAULT;
}

async function handleOptgateway(uid, body) {
  const amount = parseAmountUSD(body.amountUSD != null ? body.amountUSD : body.amount);
  if (amount === null) {
    return { status: 400, json: { success: false, error: AMOUNT_ERROR } };
  }
  if (amount < MIN_OPT_USD) {
    return { status: 400, json: { success: false, error: `Montant minimum : ${MIN_OPT_USD}$ pour ce moyen de paiement.` } };
  }

  // Moyen imposé par l'application : carte, illicocash ou Mobile Money. Le Mobile Money exige un pays couvert.
  const onlyMethod = body && ['card', 'illicocash', 'mobile_money'].indexOf(body.onlyMethod) >= 0 ? body.onlyMethod : null;
  // Mobile Money : SasPay (plusieurs pays) tant qu'OPTGateway n'est pas disponible dans ces pays.
  if (onlyMethod === 'mobile_money' && await mobileMoneyViaSaspay(body.countryCode)) {
    const first = await handleSaspay(uid, body, amount);
    // SECOURS AUTOMATIQUE : SasPay momentanément indisponible, ou qui ne couvre pas ce pays → la même recharge est
    // proposée tout de suite via OPTGateway (si ce pays y est ouvert). La personne ne voit aucune erreur.
    if (isGatewayFailure(first)) {
      const alt = await backupViaOptgateway(uid, body, amount);
      if (alt) return alt;
    }
    return first;
  }
  let country = null;
  if (onlyMethod === 'mobile_money') {
    country = typeof body.countryCode === 'string' ? body.countryCode.trim().toUpperCase() : '';
    if (!/^[A-Z]{2}$/.test(country) || !(await optMobileCountries()).includes(country)) {
      return { status: 400, json: { success: false, error: "Le Mobile Money n'est pas encore disponible dans ce pays. Tu peux payer par carte ou par crypto." } };
    }
  }
  const viaOpt = await createOptgatewaySession(uid, body, amount, onlyMethod, country);
  // Dans l'autre sens : OPTGateway en panne (serveur injoignable ou en erreur) pour un pays que SasPay couvre → SasPay.
  if (onlyMethod === 'mobile_money' && viaOpt.status >= 500 && !(viaOpt.json && viaOpt.json.success)) {
    const alt = await backupViaSaspay(uid, body, amount);
    if (alt) return alt;
  }
  return viaOpt;
}

/* ---- Secours entre les deux passerelles de Mobile Money (réglable : settings/payments_config.gatewayFailover = false pour couper) ---- */
// Échec « de la passerelle » (et non de la personne) : indisponible, pays non couvert / refusé, ou serveur injoignable.
// Un montant refusé (min / max) ou une demande invalide ne déclenche JAMAIS le secours.
function isGatewayFailure(r) {
  if (!r || !r.json || r.json.success) return false;
  const c = r.json.code;
  if (c === 'mobile_unavailable' || c === 'mobile_refused' || c === 'mobile_country') return true;
  return r.status >= 500;
}
async function failoverEnabled() { return (await getPaymentsConfig()).gatewayFailover !== false; }
async function backupViaOptgateway(uid, body, amount) {
  try {
    if (!(await failoverEnabled()) || !process.env.OPTGATEWAY_API_KEY || amount < MIN_OPT_USD) return null;
    const country = typeof body.countryCode === 'string' ? body.countryCode.trim().toUpperCase() : '';
    if (!/^[A-Z]{2}$/.test(country) || !(await optMobileCountries()).includes(country)) return null;
    const r = await createOptgatewaySession(uid, body, amount, 'mobile_money', country);
    if (r && r.json && r.json.success) { console.warn('[payment-initiate][secours] SasPay → OPTGateway, pays', country); return r; }
  } catch (e) { console.error('[payment-initiate][secours] OPTGateway :', e && e.message); }
  return null;
}
async function backupViaSaspay(uid, body, amount) {
  try {
    if (!(await failoverEnabled())) return null;
    const creds = saspay.getCredentials();
    if (!creds.apiKey || saspay.testKeyBlocked(creds)) return null;
    const r = await handleSaspay(uid, body, amount);
    if (r && r.json && r.json.success) { console.warn('[payment-initiate][secours] OPTGateway → SasPay'); return r; }
  } catch (e) { console.error('[payment-initiate][secours] SasPay :', e && e.message); }
  return null;
}

// Crée la page de paiement hébergée par OPTGateway (clé secrète côté serveur uniquement).
async function createOptgatewaySession(uid, body, amount, onlyMethod, country) {
  const apiKey = process.env.OPTGATEWAY_API_KEY;
  if (!apiKey) {
    console.error('[payment-initiate][optgateway] OPTGATEWAY_API_KEY manquante');
    return { status: 500, json: { success: false, error: 'Configuration serveur manquante' } };
  }

  // Reference unique, courte, sans information personnelle.
  const reference = `og${Date.now().toString(36)}${crypto.randomBytes(4).toString('hex')}`;
  const payload = {
    amount: amount.toFixed(2),   // texte, en unites normales (ex. "12.50")
    currency: 'USD',              // FORCE : jamais la devise envoyee par le navigateur
    reference,
    description: 'Recharge Coeurnoh Universe',
    // Le moyen choisi dans l'app (carte ou illicocash) limite la session à ce seul moyen
    methods: onlyMethod ? [onlyMethod] : ['card', 'mobile_money', 'illicocash'],
    return_url: returnBase(body) + 'success',
    cancel_url: returnBase(body) + 'failed',
    expires_in_minutes: 60,
    metadata: country ? { kind: 'topup', country } : { kind: 'topup' }
  };

  let data = null, httpStatus = 0, lastReason = '';
  for (let attempt = 1; attempt <= 2 && !data; attempt++) {
    try {
      const r = await fetchWithTimeout(OPTGATEWAY_BASE + '/v1/checkout/sessions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': reference },
        body: JSON.stringify(payload)
      }, 4500);
      httpStatus = r.status;
      const text = await r.text();
      try { data = JSON.parse(text); }
      catch (e) { lastReason = 'réponse illisible, HTTP ' + r.status; }
    } catch (e) {
      lastReason = e && e.name === 'AbortError' ? 'délai dépassé' : 'connexion impossible';
    }
  }
  if (!data) {
    console.error('[payment-initiate][optgateway] injoignable :', lastReason);
    return { status: 502, json: { success: false, error: 'Le service de paiement ne répond pas (' + lastReason + '). Réessaie dans un instant.' } };
  }

  const session = (data && typeof data.data === 'object' && data.data) || (data && typeof data.session === 'object' && data.session) || data;
  const url = session && typeof session.url === 'string' ? session.url : '';
  const sessionId = session && typeof session.id === 'string' ? session.id : '';
  if (httpStatus >= 400 || !url || !sessionId) {
    const msg = data && data.error && (data.error.message || (typeof data.error === 'string' ? data.error : ''));
    console.error('[payment-initiate][optgateway] erreur HTTP', httpStatus, msg || '');
    return { status: 400, json: { success: false, error: (typeof msg === 'string' && msg.slice(0, 140)) || 'Le service de paiement a refusé la demande.' } };
  }
  // On ne redirige que vers l'adresse de la passerelle (jamais vers un lien venu d'ailleurs).
  let host = '';
  try { host = new URL(url).hostname; } catch (e) { /* url invalide */ }
  const allowedHost = new URL(OPTGATEWAY_BASE).hostname;
  if (host !== allowedHost) {
    console.error('[payment-initiate][optgateway] url de paiement inattendue :', host);
    return { status: 502, json: { success: false, error: 'Réponse inattendue du service de paiement.' } };
  }

  const userEmail = await getUserEmail(uid);
  await db.collection('topup_requests').add(topupSeal.stamp({
    uid, email: userEmail, method: 'optgateway', amountUSD: amount,
    optgatewayMethod: onlyMethod || 'all', country,
    status: 'pending_payment', optgatewayReference: reference,
    optgatewaySessionId: sessionId, createdAt: new Date().toISOString()
  }));

  return { status: 200, json: { success: true, paymentUrl: url, reference } };
}

/* Anti-fraude : beaucoup de demandes de recharge non payées en 24 h = comportement suspect (test de cartes, spam).
   Requête ciblée (uid + statut « en attente de paiement », sans index composé) : peu de documents lus, donc rapide. */
async function tooManyUnpaid(uid) {
  try {
    const since = new Date(Date.now() - 86400000).toISOString();
    const snap = await db.collection('topup_requests').where('uid', '==', uid).where('status', '==', 'pending_payment').limit(MAX_UNPAID_24H + 20).get();
    let n = 0;
    snap.forEach((d) => { const x = d.data() || {}; if (String(x.createdAt || '') >= since) n++; });
    return n >= MAX_UNPAID_24H;
  } catch (e) { return false; }
}

/* ========================= ROUTEUR ========================= */

// Pays de la personne d'après son adresse IP (en-têtes posés par Cloudflare ou Vercel, pas de service tiers).
// Sert uniquement à PRÉ-SÉLECTIONNER le pays sur l'écran de recharge : on ne renvoie que le code pays (aucune adresse IP).
function ipCountry(req) {
  const h = (req && req.headers) || {};
  for (const k of ['cf-ipcountry', 'x-vercel-ip-country']) {
    const v = String(h[k] || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(v) && v !== 'XX' && v !== 'T1') return v;
  }
  return null;
}

module.exports = async function handler(req, res) {
  // GET /api/payment-initiate?geo=1 : { country: "CD" } ou { country: null }. Public, jamais mis en cache.
  // Appelé à l'ouverture de l'écran de recharge : sert aussi à « réveiller » le serveur et à préparer la liste des pays
  // et les taux, pour que le vrai paiement, lui, n'attende plus rien.
  if (req.method === 'GET' && req.query && req.query.geo !== undefined) {
    res.setHeader('Cache-Control', 'private, no-store');
    saspay.warm();
    return res.status(200).json({ country: ipCountry(req) });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const body = getBody(req);
  const provider = body.provider;

  try {
    // VITESSE : ce qui ne dépend pas de la personne (liste des pays SasPay, taux de change, réglages) se prépare
    // PENDANT la vérification du jeton, et les contrôles anti-abus + la lecture du profil se font EN MÊME TEMPS.
    // « Vu » : pays (d'après l'IP, sans la garder) et date de dernière visite, notés une fois par ouverture de l'application.
    if (provider === 'seen') {
      const who = await verifyCaller(req);
      return res.status(200).json(await recordSeen({ db, admin, uid: who.uid, req, claims: who.decoded }));
    }
    // « Membres en ligne » : uniquement des NOMBRES (jamais de noms), réservé aux personnes connectées.
    // Pas de limite par personne (elle coûterait une écriture Firestore à chaque appel) : le résultat est gardé 20 s en mémoire
    // côté serveur, donc des appels répétés ne coûtent presque rien.
    if (provider === 'online') {
      await verifyCaller(req);
      const c = await onlineCounts({ db });
      return res.status(200).json({ ok: true, online: c.online, lastHour: c.lastHour, last24h: c.last24h });
    }
    // « Qui est en ligne ? » : la LISTE (nom, photo, badge, @pseudo publics) pour les personnes connectées.
    // Limite par personne : 40 ouvertures par heure ; la réponse elle-même est gardée 20 s en mémoire (voir _lib/online-now.js).
    if (provider === 'online_list') {
      const who = await verifyCaller(req);
      await enforceRateLimit({ scope: 'online-list', id: who.uid, limit: 40, windowSec: 3600 });
      const r = await onlineMembers({ db, uid: who.uid });
      return res.status(200).json(Object.assign({ ok: true }, r));
    }
    // « Rester discret » : la personne reste comptée dans le nombre mais son nom n'apparaît pas dans la liste.
    if (provider === 'online_hide') {
      const who = await verifyCaller(req);
      await enforceRateLimit({ scope: 'online-hide', id: who.uid, limit: 20, windowSec: 3600 });
      return res.status(200).json(await setHidden({ db, uid: who.uid, hidden: body.hide }));
    }
    // « Je quitte l'application » : la personne sort tout de suite du compteur « en ligne » (voir _lib/online-now.js).
    if (provider === 'offline') {
      const who = await verifyCaller(req);
      return res.status(200).json(await markOffline({ db, uid: who.uid }));
    }
    // « Retour » : un compte mis de côté pour inactivité (30 jours) retrouve toutes ses informations dès que la personne se reconnecte.
    // Ne concerne que SON propre compte ; sans archive, ne fait rien (réponse { restored: false }).
    if (provider === 'restore') {
      const who = await verifyCaller(req);
      await enforceRateLimit({ scope: 'account-restore', id: who.uid, limit: 12, windowSec: 3600 });
      return res.status(200).json(await restoreAccount({ db, admin, uid: who.uid }));
    }
    if (provider === 'optgateway' && body.onlyMethod === 'mobile_money') { saspay.warm(); getPaymentsConfig().catch(() => {}); }
    const caller = await verifyCaller(req);
    const [, tooMany] = await Promise.all([
      enforceRateLimit({ scope: 'pay-init', id: caller.uid, limit: PAY_INIT_LIMIT, windowSec: PAY_INIT_WINDOW_SEC }),
      tooManyUnpaid(caller.uid),
      getUserProfile(caller.uid)
    ]);

    if (tooMany) {
      return res.status(429).json({ success: false, supported: true, error: 'Trop de recharges non finalisées en 24 h. Patiente un peu ou contacte le support.' });
    }
    let result;
    if (provider === 'crypto') result = await handleCryptomus(caller.uid, body);
    else if (provider === 'mobile') result = await handleMbotepay(caller.uid, body);
    else if (provider === 'optgateway') result = await handleOptgateway(caller.uid, body);
    else return res.status(400).json({ success: false, error: 'provider inconnu' });

    return res.status(result.status).json(result.json);
  } catch (error) {
    // Le navigateur lit "supported"/"success" pour le Mobile Money : on garde
    // cette forme meme pour un refus "trop de demandes".
    if (error instanceof HttpError && error.status === 429 && provider === 'mobile') {
      res.setHeader('Retry-After', String(error.extra.retryAfterSec || 60));
      return res.status(429).json({ supported: true, success: false, error: error.message });
    }
    return sendError(res, error, 'payment-initiate');
  }
};
