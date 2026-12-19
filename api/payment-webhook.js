// api/payment-webhook.js
// Point d'entree UNIQUE pour les webhooks de paiement, distingues par
// ?provider= dans l'URL (cryptomus / mbotepay / optgateway / saspay).
//
// bodyParser desactive globalement car MboтePay a besoin du corps BRUT
// exact pour verifier sa signature HMAC -- Cryptomus est donc parse
// manuellement (JSON.parse) ci-dessous.
//
// SECURITE (chantier 3) :
//  - CRYPTOMUS et MBOTEPAY : signature deja verifiee comme avant (aucun
//    changement de comportement), mais le "deja credite ?" est maintenant
//    verifie A L'INTERIEUR de la transaction Firestore, pas juste avant.
//    AVANT : si le fournisseur envoyait deux fois la meme notification en
//    meme temps (ce qui arrive reellement, "at-least-once delivery"), les
//    deux passaient la verification avant que l'une des deux ait fini
//    d'ecrire -> double credit. Desormais impossible : la transaction relit
//    le statut au moment d'ecrire et abandonne si c'est deja "completed".

const crypto = require('crypto');
const admin = require('firebase-admin');
const { buildWalletTxEntry } = require('./_lib/wallet-ledger');
const { initFirebaseAdmin, cleanText, verifyCaller, enforceRateLimit, HttpError, ADMIN_UID } = require('./_lib/security');
const { listArchives, restoreAccount, purgeArchivedAccount } = require('./_lib/inactive-cleanup');
const { onlineCounts, onlineUsers } = require('./_lib/online-now');
const saspay = require('./_lib/saspay');
// Le journal est un plus : s'il manque (fichier pas encore déposé sur GitHub), les paiements continuent de fonctionner.
let hooklog;
try { hooklog = require('./_lib/saspay-hooklog'); } catch (e) {
  console.error('[saspay-webhook] api/_lib/saspay-hooklog.js absent : journal des notifications désactivé');
  const no = () => Promise.resolve(false);
  hooklog = { REJECTED_ID: '_rejected', idFor: () => 'n_sans_journal', begin: no, finish: no, reject: no, recent: async () => [], _resetThrottle() {} };
}
const topupSeal = require('./_lib/topup-seal');
const { runBalanceGuard, findSelfDeals } = require('./_lib/balance-guard');
const { sendPushToUser } = require('./_lib/push');

initFirebaseAdmin();
const db = admin.firestore();

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      size += b.length;
      // Garde-fou : un webhook n'a aucune raison de depasser 200 Ko.
      if (size > 200 * 1024) { reject(new Error('Corps de requete trop volumineux')); req.destroy(); return; }
      chunks.push(b);
    });
    // On assemble les octets AVANT de les lire comme texte : un caractere accentue coupe entre deux morceaux
    // etait abime, ce qui changeait le texte signe et faisait refuser une vraie notification (signature invalide).
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// Credite le solde UNE SEULE FOIS, meme si le fournisseur renvoie la meme
// notification plusieurs fois en parallele : tout se decide a l'interieur de
// la transaction, sur l'etat lu a cet instant precis (pas celui lu plus tot
// par l'appelant).
//
// Trois protections supplementaires, toutes decidees dans la meme transaction (sauf force:true = decision de l'admin) :
//  1) le SCEAU de la demande (api/_lib/topup-seal.js) : une demande qui n'a pas ete creee par le serveur, ou dont le
//     montant / la personne / le moyen a ete modifie, n'est jamais creditee automatiquement ;
//  2) le montant credite doit etre celui de la demande, et la personne celle de la demande ;
//  3) un meme PAIEMENT (claim = { provider, id }) ne peut servir qu'a UNE seule demande (collection payment_claims).
// Si l'une d'elles refuse, rien n'est credite : la demande passe « a verifier par l'administrateur » avec la raison.
async function creditBalanceOnce({ uid, amount, type, description, relatedId, requestRef, claim, force }) {
  const userRef = db.collection('users').doc(uid);
  const claimRef = claim && claim.id ? db.collection('payment_claims').doc(topupSeal.claimId(claim.provider, claim.id)) : null;
  const result = await db.runTransaction(async (transaction) => {
    const reads = [transaction.get(userRef), transaction.get(requestRef)];
    if (claimRef) reads.push(transaction.get(claimRef));
    const [userSnap, reqSnap, claimSnap] = await Promise.all(reads);
    if (!reqSnap.exists) throw new Error(`Demande ${requestRef.id} introuvable`);
    const rd = reqSnap.data() || {};
    // « completed » = crédité par le serveur ; « approved » = validé ou fermé par l'administrateur (jamais de second crédit).
    if (rd.status === 'completed' || rd.status === 'approved') return { alreadyCredited: true };
    if (!userSnap.exists) throw new Error(`Utilisateur ${uid} introuvable`);

    if (!force) {
      let why = '';
      const ck = topupSeal.check(rd);
      if (!ck.ok) why = ck.reason;
      else if (rd.uid !== uid) why = 'personne differente de celle de la demande';
      else if (typeof rd.amountUSD !== 'number' || Math.abs(rd.amountUSD - amount) > 0.005) why = 'montant different de celui de la demande';
      else if (claimSnap && claimSnap.exists && (claimSnap.data() || {}).requestId !== requestRef.id) why = 'ce paiement a deja servi pour une autre recharge';
      if (why) {
        transaction.update(requestRef, { status: 'pending_admin_review', securityNote: why });
        return { alreadyCredited: false, blocked: why };
      }
    }

    const currentBalance = userSnap.data().balance || 0;
    const newBalance = Math.round((currentBalance + amount) * 100) / 100;
    transaction.update(userRef, { balance: newBalance });
    transaction.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({
      uid, type, amount, balanceAfter: newBalance, description, relatedId
    }));
    transaction.update(requestRef, { status: 'completed', completedAt: new Date().toISOString(), amountCredited: amount });
    if (claimRef) transaction.set(claimRef, { requestId: requestRef.id, uid, amount, provider: claim.provider, createdAt: new Date().toISOString() });
    transaction.set(db.collection('notifications').doc(), {
      uid, title: 'Solde rechargé', body: `Ton compte a été crédité de ${amount.toFixed(2)}$.`,
      type: 'recharge', read: false, createdAt: new Date().toISOString()
    });
    return { alreadyCredited: false, newBalance };
  });

  if (result.blocked) {
    console.error('[paiement] credit refuse, demande', requestRef.id, ':', result.blocked);
  } else if (!result.alreadyCredited) {
    await sendPushToUser(uid, 'Solde rechargé', `Ton compte a été crédité de ${amount.toFixed(2)}$.`, '/?tab=wallet');
  }
  return result;
}

/* ========================= CRYPTOMUS ========================= */

// Signature Cryptomus : md5( base64( JSON sans « sign » ) + clé ). Leur serveur fabrique ce JSON avec PHP, qui écrit
// les « / » sous la forme « \/ » (par ex. dans l'adresse de retour url_callback). On accepte donc les deux écritures :
// sans cela, une vraie notification pouvait être refusée à tort et un client payé n'était jamais crédité.
function cryptomusSignatureOk(body, apiKey) {
  const received = body && body.sign;
  if (typeof received !== 'string') return false;
  const clean = Object.assign({}, body);
  delete clean.sign;
  const plain = JSON.stringify(clean);
  return [plain, plain.replace(/\//g, '\\/')].some((json) => {
    const expected = crypto.createHash('md5').update(Buffer.from(json).toString('base64') + apiKey).digest('hex');
    return received.length === expected.length && crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
  });
}

async function handleCryptomusWebhook(rawBody, res) {
  let body;
  try { body = JSON.parse(rawBody); } catch (e) { return res.status(400).json({ error: 'JSON invalide' }); }

  const apiKey = process.env.CRYPTOMUS_PAYMENT_KEY;
  if (!apiKey) {
    console.error('CRYPTOMUS WEBHOOK: cle API manquante');
    return res.status(500).json({ error: 'Configuration serveur manquante' });
  }

  if (!cryptomusSignatureOk(body, apiKey)) {
    console.error('CRYPTOMUS WEBHOOK: signature invalide, requete ignoree');
    return res.status(403).json({ error: 'Signature invalide' });
  }

  const status = body.status;
  const orderId = body.order_id;
  const PAID = status === 'paid' || status === 'paid_over';
  const FAILED = status === 'cancel' || status === 'fail' || status === 'system_fail';
  const WRONG = status === 'wrong_amount' || status === 'wrong_amount_waiting';
  if (!PAID && !FAILED && !WRONG) {
    console.log(`CRYPTOMUS WEBHOOK: statut "${status}" pour ${orderId}, aucune action`);
    return res.status(200).json({ received: true });
  }

  const parts = String(orderId).split('_');
  if (parts[0] !== 'topup' || parts.length < 3) {
    console.error('CRYPTOMUS WEBHOOK: order_id invalide:', orderId);
    return res.status(400).json({ error: 'order_id invalide' });
  }
  const uidFromOrder = parts.slice(1, -1).join('_');

  const requestsSnap = await db.collection('topup_requests').where('cryptomusOrderId', '==', orderId).limit(1).get();
  if (requestsSnap.empty) {
    console.error('CRYPTOMUS WEBHOOK: aucune demande trouvee pour', orderId);
    return res.status(404).json({ error: 'Demande introuvable' });
  }
  const requestDoc = requestsSnap.docs[0];
  const requestData = requestDoc.data();

  // Le montant credite reste TOUJOURS celui de notre propre demande
  // (amountUSD, fixe des payment-initiate en devise forcee USD), jamais celui
  // renvoye par le webhook -- meme signe, autant ne dependre que de nos
  // propres donnees pour le montant credite.
  const amountPaid = requestData.amountUSD;
  if (typeof amountPaid !== 'number' || !(amountPaid > 0)) {
    console.error('CRYPTOMUS WEBHOOK: montant de la demande invalide pour', orderId);
    return res.status(400).json({ error: 'Montant de la demande invalide' });
  }

  // La personne créditée est celle de NOTRE demande ; elle doit correspondre à l'identifiant de commande signé.
  const uid = requestData.uid;
  if (!uid || uid !== uidFromOrder) {
    console.error('CRYPTOMUS WEBHOOK: personne incoherente pour', orderId);
    return res.status(400).json({ error: 'Commande incoherente' });
  }

  // Échec ou montant insuffisant : jamais de crédit. On le note pour que la demande ne reste pas « en attente » sans explication.
  if (!PAID) {
    if (requestData.status === 'pending_payment') {
      await requestDoc.ref.update(FAILED
        ? { status: 'failed' }
        : { status: 'pending_admin_review', cryptomusNote: 'montant crypto recu insuffisant' });
    }
    return res.status(200).json({ received: true, credited: false });
  }

  const result = await creditBalanceOnce({ uid, amount: amountPaid, type: 'topup_crypto', description: 'Recharge par crypto-monnaie', relatedId: orderId, requestRef: requestDoc.ref, claim: { provider: 'cryptomus', id: orderId } });
  if (result.blocked) return res.status(200).json({ received: true, credited: false, blocked: true });
  if (result.alreadyCredited) {
    console.log('CRYPTOMUS WEBHOOK: deja credite pour', orderId);
    return res.status(200).json({ received: true, alreadyProcessed: true });
  }
  console.log(`CRYPTOMUS WEBHOOK: ${amountPaid}$ credites a ${uid} (order ${orderId})`);
  return res.status(200).json({ received: true, credited: true });
}

/* ========================= MBOTEPAY ========================= */
const MBOTE_FAILED = ['failed', 'cancelled', 'canceled', 'expired', 'rejected', 'declined', 'error'];

async function handleMbotepayWebhook(rawBody, req, res) {
  const secret = process.env.MBOTEPAY_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[mbotepay-webhook] MBOTEPAY_WEBHOOK_SECRET manquant');
    return res.status(500).json({ error: 'Configuration serveur manquante' });
  }

  const sigHeader = req.headers['x-mbotepay-signature'] || '';
  const parts = Object.fromEntries(sigHeader.split(',').map(p => p.split('=')));
  const timestamp = parts.t;
  const receivedSig = parts.v1;

  if (!timestamp || !receivedSig) {
    console.error('[mbotepay-webhook] En-tete de signature absent ou mal forme');
    return res.status(403).json({ error: 'Signature manquante' });
  }

  // Fenetre de tolerance de 5 minutes : empeche de rejouer une vieille
  // notification (interceptee ou fuitee) indefiniment.
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    console.error('[mbotepay-webhook] Horodatage hors fenetre, requete ignoree');
    return res.status(403).json({ error: 'Signature expirée' });
  }

  const expectedSig = crypto.createHmac('sha256', secret).update(timestamp + '.' + rawBody).digest('hex');
  const validSignature = receivedSig.length === expectedSig.length &&
    crypto.timingSafeEqual(Buffer.from(receivedSig), Buffer.from(expectedSig));

  if (!validSignature) {
    console.error('[mbotepay-webhook] Signature invalide, requete ignoree');
    return res.status(403).json({ error: 'Signature invalide' });
  }

  let payload;
  try { payload = JSON.parse(rawBody); } catch (e) { return res.status(400).json({ error: 'JSON invalide' }); }
  const reference = payload.reference;
  const status = payload.status;

  if (!reference) {
    console.error('[mbotepay-webhook] Reference absente dans le payload');
    return res.status(400).json({ error: 'Reference absente' });
  }

  const requestsSnap = await db.collection('topup_requests').where('mbotepayReference', '==', reference).limit(1).get();
  if (requestsSnap.empty) {
    console.error('[mbotepay-webhook] Aucune demande trouvee pour', reference);
    return res.status(404).json({ error: 'Demande introuvable' });
  }
  const requestDoc = requestsSnap.docs[0];
  const requestData = requestDoc.data();

  const st = String(status || '').toLowerCase();

  if (st === 'completed') {
    // Notification SIGNÉE du fournisseur : le paiement est confirmé. Crédit une seule fois (même si une notification
    // précédente avait marqué la demande « échouée » : le dernier mot est celui du fournisseur).
    const amountUSD = requestData.amountUSD || 0;
    const result = await creditBalanceOnce({ uid: requestData.uid, amount: amountUSD, type: 'topup_mobile_money', description: 'Recharge par Mobile Money', relatedId: reference, requestRef: requestDoc.ref, claim: { provider: 'mbotepay', id: reference } });
    if (result.blocked) return res.status(200).json({ received: true, credited: false, blocked: true });
    if (result.alreadyCredited) return res.status(200).json({ received: true, alreadyProcessed: true });
    console.log(`[mbotepay-webhook] ${amountUSD}$ credites a ${requestData.uid} (ref ${reference})`);
    return res.status(200).json({ received: true, credited: true });
  }

  // Échec explicite seulement. Un statut intermédiaire (en attente, en cours…) ne change RIEN, et une demande déjà
  // créditée n'est jamais repassée en « échouée ».
  if (MBOTE_FAILED.includes(st)) {
    if (requestData.status === 'pending_payment') await requestDoc.ref.update({ status: 'failed' });
    console.log(`[mbotepay-webhook] Paiement echoue pour ${reference}`);
    return res.status(200).json({ received: true, credited: false });
  }
  console.log(`[mbotepay-webhook] statut intermediaire "${st}" pour ${reference}, aucune action`);
  return res.status(200).json({ received: true, credited: false });
}

/* ========================= OPTGATEWAY ========================= */
// SECURITE : on ne fait JAMAIS confiance au contenu de la notification pour crediter.
// La notification sert seulement a RETROUVER notre demande (par l'identifiant de session
// ou la reference que NOUS avons creee). Ensuite on redemande l'etat reel de la session
// a OPTGateway avec notre cle secrete (GET /v1/checkout/sessions/:id), comme le recommande
// leur documentation, et on ne credite que si : session payee + reference identique +
// montant au moins egal a celui de NOTRE demande + devise USD. Le montant credite est
// toujours celui de notre propre demande. Credit une seule fois (creditBalanceOnce).

const OPT_BASE = (process.env.OPTGATEWAY_API_BASE || 'https://pay.optsolution.pro').replace(/\/+$/, '');
const OPT_PAID = ['succeeded', 'success', 'completed', 'paid'];
const OPT_FAILED = ['failed', 'expired', 'canceled', 'cancelled'];

function collectStrings(value, out, depth) {
  if (depth > 6 || out.length > 200) return out;
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => collectStrings(v, out, depth + 1));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => collectStrings(v, out, depth + 1));
  return out;
}

async function fetchOptSession(sessionId, apiKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const r = await fetch(OPT_BASE + '/v1/checkout/sessions/' + encodeURIComponent(sessionId), {
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Accept': 'application/json' },
      signal: controller.signal
    });
    if (!r.ok) return { ok: false, status: r.status };
    const j = await r.json();
    const s = (j && typeof j.data === 'object' && j.data) || (j && typeof j.session === 'object' && j.session) || j;
    return { ok: true, session: s };
  } finally {
    clearTimeout(timer);
  }
}

// Signature officielle OPTGateway : en-tete "OPTGateway-Signature: t=<horodatage>,v1=<signature>",
// signature = HMAC-SHA256(secret, horodatage + "." + corps brut), refus si horodatage > 5 min.
// Active des que OPTGATEWAY_WEBHOOK_SECRET est defini dans Vercel (secret de signature affiche dans
// OPTGateway > Webhooks). Meme sans elle, le credit reste protege par la re-verification de la session.
function verifyOptSignature(rawBody, req, secret) {
  const header = String((req.headers && req.headers['optgateway-signature']) || '');
  const parts = {};
  header.split(',').forEach(p => { const i = p.indexOf('='); if (i > 0) parts[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  const ts = Number(parts.t);
  if (!parts.t || !parts.v1 || !Number.isFinite(ts)) return false;
  // Horodatage en secondes ou en millisecondes : on accepte les deux, fenetre de 5 minutes.
  const tsSec = ts > 1e12 ? ts / 1000 : ts;
  if (Math.abs(Date.now() / 1000 - tsSec) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(parts.t + '.' + rawBody).digest('hex');
  return parts.v1.length === expected.length && crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
}

async function handleOptgatewayWebhook(rawBody, req, res) {
  const apiKey = process.env.OPTGATEWAY_API_KEY;
  if (!apiKey) {
    console.error('[optgateway-webhook] OPTGATEWAY_API_KEY manquante');
    return res.status(500).json({ error: 'Configuration serveur manquante' });
  }
  const whSecret = process.env.OPTGATEWAY_WEBHOOK_SECRET;
  if (whSecret && !verifyOptSignature(rawBody, req, whSecret)) {
    console.error('[optgateway-webhook] signature invalide ou expiree, requete ignoree');
    return res.status(403).json({ error: 'Signature invalide' });
  }

  let payload;
  try { payload = JSON.parse(rawBody); } catch (e) { return res.status(400).json({ error: 'JSON invalide' }); }

  // Retrouver NOTRE demande a partir des identifiants contenus dans la notification.
  const strings = collectStrings(payload, [], 0);
  const sessionIds = [...new Set(strings.filter(s => /^cs_(live|test)_[A-Za-z0-9]+$/.test(s)))].slice(0, 3);
  const references = [...new Set(strings.filter(s => /^og[a-z0-9]{10,24}$/.test(s)))].slice(0, 3);

  let requestDoc = null;
  for (const id of sessionIds) {
    const snap = await db.collection('topup_requests').where('optgatewaySessionId', '==', id).limit(1).get();
    if (!snap.empty) { requestDoc = snap.docs[0]; break; }
  }
  if (!requestDoc) {
    for (const ref of references) {
      const snap = await db.collection('topup_requests').where('optgatewayReference', '==', ref).limit(1).get();
      if (!snap.empty) { requestDoc = snap.docs[0]; break; }
    }
  }
  if (!requestDoc) {
    // Notification de test ou evenement sans lien avec une recharge : on accuse reception (pas de nouvelles tentatives inutiles).
    console.log('[optgateway-webhook] aucune demande correspondante, ignore');
    return res.status(200).json({ received: true });
  }
  const requestData = requestDoc.data();

  if (requestData.status === 'completed') return res.status(200).json({ received: true, alreadyProcessed: true });

  // Etat REEL de la session, redemande a OPTGateway avec notre cle (identifiant stocke chez nous).
  let result;
  try { result = await fetchOptSession(requestData.optgatewaySessionId, apiKey); }
  catch (e) {
    console.error('[optgateway-webhook] verification impossible :', e && e.name);
    return res.status(503).json({ error: 'Verification indisponible, reessayez' }); // OPTGateway renverra la notification
  }
  if (!result.ok) {
    console.error('[optgateway-webhook] verification refusee, HTTP', result.status);
    return res.status(result.status >= 500 ? 503 : 400).json({ error: 'Verification impossible' });
  }
  const s = result.session || {};
  const status = String(s.status || '').toLowerCase();
  const sessionRef = s.reference || (s.metadata && s.metadata.reference) || null;

  if (sessionRef && sessionRef !== requestData.optgatewayReference) {
    console.error('[optgateway-webhook] reference differente, ignore');
    return res.status(400).json({ error: 'Reference incoherente' });
  }

  if (OPT_PAID.includes(status)) {
    // Garde-fous sur le montant et la devise (si OPTGateway les renvoie).
    if (s.currency && String(s.currency).toUpperCase() !== 'USD') {
      console.error('[optgateway-webhook] devise inattendue :', s.currency);
      await requestDoc.ref.update({ status: 'pending_admin_review', optgatewayNote: 'devise inattendue' });
      return res.status(200).json({ received: true, pendingAdminReview: true });
    }
    if (s.amount != null) {
      const paid = Number(String(s.amount).replace(',', '.'));
      if (!Number.isFinite(paid) || paid + 0.005 < requestData.amountUSD) {
        console.error('[optgateway-webhook] montant paye inferieur au montant demande');
        await requestDoc.ref.update({ status: 'pending_admin_review', optgatewayNote: 'montant different' });
        return res.status(200).json({ received: true, pendingAdminReview: true });
      }
    }
    const amount = requestData.amountUSD;
    if (typeof amount !== 'number' || !(amount > 0)) {
      return res.status(400).json({ error: 'Montant de la demande invalide' });
    }
    const credit = await creditBalanceOnce({
      uid: requestData.uid, amount, type: 'topup_optgateway',
      description: 'Recharge par carte / Mobile Money', relatedId: requestData.optgatewayReference, requestRef: requestDoc.ref,
      claim: { provider: 'optgateway', id: requestData.optgatewaySessionId }
    });
    if (credit.blocked) return res.status(200).json({ received: true, credited: false, blocked: true });
    if (credit.alreadyCredited) return res.status(200).json({ received: true, alreadyProcessed: true });
    console.log(`[optgateway-webhook] ${amount}$ credites a ${requestData.uid}`);
    return res.status(200).json({ received: true, credited: true });
  }

  if (OPT_FAILED.includes(status)) {
    if (requestData.status === 'pending_payment') await requestDoc.ref.update({ status: 'failed' });
    return res.status(200).json({ received: true, credited: false });
  }

  if (status === 'review_required' || status === 'under_review') {
    await requestDoc.ref.update({ status: 'pending_admin_review', optgatewayNote: 'en verification chez OPTGateway' });
    return res.status(200).json({ received: true, pendingAdminReview: true });
  }

  // En attente / action requise : rien a faire pour l'instant.
  return res.status(200).json({ received: true });
}

/* ========================= SASPAY ========================= */
// La notification SasPay (signée) ne contient ni notre référence ni l'identifiant de session : elle sert
// seulement de DÉCLENCHEUR. On reprend alors nos recharges SasPay en attente et, pour chacune, on redemande
// l'état réel à SasPay (session payée, puis paiement SUCCESS au bon montant et dans la bonne devise).
// Le crédit est toujours celui de NOTRE demande, une seule fois (creditBalanceOnce).
// URL à saisir dans le tableau de bord SasPay (Webhooks) :
//   https://coeurnohuniverse.com/api/saspay-webhook      (équivalent : /api/payment-webhook?provider=saspay)

const SASPAY_MAX_PENDING = 40;
const SASPAY_STALE_MS = 72 * 3600 * 1000;

// Demandes à contrôler. Trois modes :
//  - webhook (par défaut) : toutes les demandes « en attente de paiement » (le plus récent d'abord) ;
//  - une personne (uidFilter) : SES demandes des 72 dernières heures encore ouvertes, y compris « échec » ou « expirée »
//    (une session peut échouer une première fois puis être payée à la 2e tentative) ;
//  - l'admin (opts.recover) : pareil, pour tout le monde.
const SASPAY_RECOVER = ['pending_payment', 'failed', 'expired'];

// Lit une requête page par page (100 par page, ordre naturel Firestore = identifiant du document, sans index spécial).
// Avant : « limit(100) » sans ordre. Dès qu'il y avait plus de 100 recharges en attente, un paiement réussi pouvait
// rester hors de la liste lue et ne jamais être crédité par la notification. La première page est lue comme avant ;
// si une page suivante ne peut pas être lue, on garde simplement ce qu'on a déjà.
async function readPages(baseQuery, pageSize, maxPages) {
  const out = [];
  let last = null;
  for (let i = 0; i < maxPages; i++) {
    let q = baseQuery;
    if (last) {
      try { q = baseQuery.orderBy(admin.firestore.FieldPath.documentId()).startAfter(last); } catch (e) { break; }
    }
    let snap;
    try { snap = await q.limit(pageSize).get(); } catch (e) { if (i === 0) throw e; break; }
    out.push.apply(out, snap.docs);
    if (snap.docs.length < pageSize) break;
    last = snap.docs[snap.docs.length - 1];
  }
  return out;
}

async function loadSaspayQueue(uidFilter, opts) {
  // L'admin remonte plus loin (14 jours) : utile si la notification automatique n'a jamais pu arriver (mauvaise adresse dans SasPay).
  const cut = new Date(Date.now() - (opts && opts.recover ? 14 * 24 * 3600 * 1000 : SASPAY_STALE_MS)).toISOString();
  const recent = (d) => String((d.data() || {}).createdAt || '') >= cut;
  const newest = (a, b) => String((b.data() || {}).createdAt || '').localeCompare(String((a.data() || {}).createdAt || ''));
  if (uidFilter) {
    const all = await readPages(db.collection('topup_requests').where('uid', '==', uidFilter).where('method', '==', 'saspay'), 100, 3);
    const docs = all.filter((d) => SASPAY_RECOVER.indexOf((d.data() || {}).status) >= 0 && recent(d)).sort(newest).slice(0, 6);
    return { docs, all };
  }
  if (opts && opts.recover) {
    const parts = await Promise.all(SASPAY_RECOVER.map((st) => readPages(db.collection('topup_requests').where('method', '==', 'saspay').where('status', '==', st), 100, 5)));
    const all = [].concat.apply([], parts);
    return { docs: all.filter(recent).sort(newest).slice(0, 60), all };
  }
  const all = await readPages(db.collection('topup_requests').where('method', '==', 'saspay').where('status', '==', 'pending_payment'), 100, 3);
  return { docs: all.slice().sort(newest).slice(0, SASPAY_MAX_PENDING), all };
}

/* ---- Aides pour répondre vite à la notification ---- */

// Temps total (en ms) dont dispose le webhook pour répondre. SasPay désactive l'adresse quand les réponses
// n'arrivent pas (ou arrivent en erreur) : on préfère répondre « 200 » à temps et laisser les filets de sécurité finir le travail.
function webhookBudgetMs() {
  const n = Number(process.env.SASPAY_WEBHOOK_BUDGET_MS);
  return Number.isFinite(n) && n >= 300 && n <= 25000 ? n : 5000;
}
// Pause entre deux nouvelles vérifications quand le paiement n'est pas encore visible comme « payé » chez SasPay.
function retryGapMs() {
  const n = Number(process.env.SASPAY_RETRY_GAP_MS);
  return Number.isFinite(n) && n >= 0 && n <= 5000 ? n : 1500;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function withDeadline(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(null), Math.max(0, ms));
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
// Sur Vercel, « waitUntil » laisse finir un travail commencé après l'envoi de la réponse. Ailleurs (tests) : rien.
function bgWaitUntil(promise) {
  try {
    const holder = globalThis[Symbol.for('@vercel/request-context')];
    const c = holder && typeof holder.get === 'function' ? holder.get() : null;
    if (c && typeof c.waitUntil === 'function') { c.waitUntil(promise); return true; }
  } catch (e) { /* hors Vercel */ }
  return false;
}

// Ce que la notification dit d'utile (si SasPay le met) : sert UNIQUEMENT à contrôler en premier la bonne demande.
// Rien n'est jamais crédité d'après ces champs : le crédit vient de la revérification faite auprès de SasPay.
function webhookHint(payload) {
  const d = payload && typeof payload === 'object' ? payload : {};
  const inner = d.data && typeof d.data === 'object' ? d.data : d;
  const md = inner.metadata && typeof inner.metadata === 'object' ? inner.metadata : {};
  const str = function () { for (let i = 0; i < arguments.length; i++) { if (typeof arguments[i] === 'string' && arguments[i]) return arguments[i]; } return ''; };
  return {
    session: str(inner.checkout_session, inner.checkout_session_id, inner.session_id, d.checkout_session_id, d.session_id),
    reference: str(md.reference, inner.reference, inner.merchant_reference, d.reference),
    currency: str(inner.currency, d.currency).toUpperCase(),
    amount: Number(inner.amount != null ? inner.amount : d.amount),
    txRef: str(inner.id, inner.transaction_id, inner.transaction, d.transaction_id)
  };
}
function prioritise(docs, hint) {
  const score = (doc) => {
    const r = doc.data() || {};
    if (hint.session && r.saspaySessionId === hint.session) return 4;
    if (hint.reference && r.saspayReference === hint.reference) return 4;
    if (hint.currency && String(r.saspayCurrency || '').toUpperCase() === hint.currency) {
      return Number.isFinite(hint.amount) && hint.amount > 0 && Math.abs(Number(r.saspayAmount) - hint.amount) < 0.005 ? 2 : 1;
    }
    return 0;
  };
  // tri stable : à score égal, l'ordre d'origine (le plus récent d'abord) est conservé
  return docs.map((doc, i) => ({ doc, i, sc: score(doc) })).sort((x, y) => y.sc - x.sc || x.i - y.i).map((x) => x.doc);
}
// Traite la liste avec au plus « limit » demandes à la fois, et ne commence plus rien une fois l'heure limite passée.
async function runPool(items, limit, fn, deadlineAt) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      if (deadlineAt && Date.now() >= deadlineAt) return;
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
function tallyOf(outcomes, total) {
  const t = { credited: 0, already: 0, failed: 0, pending: 0, review: 0, skip: 0, error: 0, total };
  outcomes.forEach((o) => { const k = o || 'deferred'; t[k] = (t[k] || 0) + 1; });
  return t;
}
const SASPAY_POOL = 6;

// Reprend les recharges SasPay en attente (toutes, ou celles d'une seule personne) et les règle.
// Options du webhook : deadlineAt (heure limite en ms), hint (ce que dit la notification), expectPayment (paiement
// annoncé réussi : on revérifie quelques fois si SasPay ne le montre pas encore « payé »), timeoutMs (délai par appel).
async function settlePendingSaspay(apiKey, uidFilter, opts) {
  const o = opts || {};
  const { docs: queue, all } = await loadSaspayQueue(uidFilter, o);
  const docs = o.hint ? prioritise(queue, o.hint) : queue;
  const details = [];
  const settleOne = async (d) => {
    const trace = {};
    let out;
    try { out = await saspay.settleRequest(d, { apiKey, credit: creditBalanceOnce, trace, diagnose: !!o.diagnose, timeoutMs: o.timeoutMs }); }
    catch (e) { console.error('[saspay] reglement impossible :', e && e.message); out = 'error'; trace.note = 'Erreur du serveur pendant le contrôle.'; }
    const entry = { id: d.id, outcome: out, note: trace.note || '' };
    const at = details.findIndex((x) => x.id === d.id);
    if (at >= 0) details[at] = entry; else details.push(entry);
    return out;
  };
  const outcomes = o.deadlineAt
    ? await runPool(docs, SASPAY_POOL, settleOne, o.deadlineAt)
    : await Promise.all(docs.map(settleOne));
  let tally = tallyOf(outcomes, docs.length);

  // Paiement annoncé réussi mais pas encore « payé » chez SasPay (les deux systèmes ne se mettent pas à jour au même
  // instant) : on revérifie après une courte pause, dans la limite du temps de réponse, au lieu de répondre une erreur
  // à SasPay (ce qui le pousse à réessayer puis à désactiver le webhook).
  let retries = 0;
  if (o.expectPayment && o.deadlineAt && !uidFilter) {
    while (retries < 3 && tally.credited + tally.already === 0) {
      const again = [];
      outcomes.forEach((out, i) => { if (out === 'pending' || out === 'error') again.push(i); });
      const gap = retryGapMs();
      if (!again.length || Date.now() + gap + 1200 > o.deadlineAt) break;
      await sleep(gap);
      retries++;
      const part = again.slice(0, 8);
      const res = await Promise.all(part.map((i) => settleOne(docs[i])));
      part.forEach((i, k) => { outcomes[i] = res[k]; });
      tally = tallyOf(outcomes, docs.length);
    }
  }
  tally.retries = retries;
  tally.details = details;

  // Ménage : une session toujours pas payée au bout de 72 h est abandonnée (elle ne bloque plus la file).
  // Pas fait quand le temps de réponse est presque écoulé (il sera fait à la notification suivante ou par la tâche du matin).
  if (!uidFilter && !o.recover && (!o.deadlineAt || Date.now() < o.deadlineAt - 400)) {
    const cut = new Date(Date.now() - SASPAY_STALE_MS).toISOString();
    const outcomeById = new Map(docs.map((d, i) => [d.id, outcomes[i]]));
    // On ATTEND ces mises à jour (au plus 50) : sur Vercel, ce qui n'est pas terminé quand la réponse part peut être perdu.
    const stale = all.filter((d) => {
      const x = d.data() || {};
      const out = outcomeById.get(d.id);
      return x.status === 'pending_payment' && String(x.createdAt || '') < cut && (!out || out === 'pending');
    }).slice(0, 50);
    await Promise.all(stale.map((d) => Promise.resolve().then(() => d.ref.update({ status: 'expired', saspayNote: 'jamais payee (72 h)' })).catch(() => {})));
  }
  return tally;
}

// Notification SasPay (webhook). RÈGLE : une notification correctement signée reçoit TOUJOURS une réponse 2xx, vite.
//  - signature fausse → 403 (c'est voulu : ce n'est pas SasPay) ; secret absent chez nous → 500 (panne de configuration) ;
//  - sinon 200, même si SasPay est lent, même si le paiement n'est pas encore visible, même s'il y a d'autres recharges
//    en attente. AVANT : on répondait 503 dans ces cas ; SasPay réessayait 5 fois, recevait 5 erreurs et désactivait
//    l'adresse automatiquement.
//  - le seul cas de 503 : panne totale de Firestore (ni le traitement ni le journal n'ont pu s'écrire), pour que SasPay renvoie.
// Le travail non terminé n'est pas perdu : le retour du client dans l'application (saspay-sync), la tâche du matin et le
// bouton « Revérifier » de l'admin reprennent chaque recharge encore en attente, et le crédit n'a lieu qu'une fois.
async function handleSaspayWebhook(rawBody, req, res) {
  const t0 = Date.now();
  const creds = saspay.getCredentials();
  if (!creds.webhookSecret) {
    console.error('[saspay-webhook] secret du webhook manquant dans Vercel (SASPAY_WEBHOOK_SECRET) : signature impossible a verifier');
    hooklog.reject(db, 'secret du webhook absent dans Vercel');
    return res.status(500).json({ error: 'Configuration serveur manquante' });
  }
  // verifyWebhook (tolérante) ; si saspay.js n'a pas encore été mis à jour, on retombe sur l'ancienne vérification stricte.
  const check = (typeof saspay.verifyWebhook === 'function' ? saspay.verifyWebhook : saspay.verifySignature)(rawBody, req.headers, creds.webhookSecret);
  if (!check.ok) {
    console.error('[saspay-webhook] requete refusee :', check.reason, JSON.stringify({ sigLen: check.sigLen, hasTs: check.hasTs, seen: check.seen }));
    hooklog.reject(db, check.reason);
    return res.status(403).json({ error: 'Signature invalide' });
  }
  let payload = {};
  try { const j = JSON.parse(rawBody); if (j && typeof j === 'object') payload = j; } catch (e) { /* signé mais pas du JSON : simple déclencheur */ }
  const event = String(payload.event || payload.type || req.headers['x-webhook-event'] || '').slice(0, 60);
  const hint = webhookHint(payload);
  const id = hooklog.idFor(rawBody);
  const began = hooklog.begin(db, admin, id, { event, txRef: hint.txRef, sig: { variant: check.variant, skewSec: check.skewSec, stale: !!check.stale } });

  const answer = async (status, note, tally, body) => {
    const ms = Date.now() - t0;
    const recorded = await began;
    const unresolved = !!tally && /(success|succeed|paid|complet|confirm)/i.test(event) && tally.credited + tally.already === 0 &&
      (tally.pending + tally.error + (tally.deferred || 0)) > 0;
    const finished = await hooklog.finish(db, id, {
      status, httpStatus: 200, ms, note, tally, retries: tally && tally.retries, unresolved,
      details: tally && tally.details ? tally.details.filter((d) => d.outcome !== 'pending' && d.outcome !== 'skip') : []
    });
    const brief = tally ? Object.assign({}, tally, { details: undefined }) : null;
    console.log('[saspay-webhook]', event, status, ms + 'ms', JSON.stringify(brief), note || '');
    if (status === 'error' && !recorded && !finished) return res.status(503).json({ error: 'Service momentanement indisponible, reessayez' });
    return res.status(200).json(Object.assign({ received: true, status }, body || {}));
  };

  if (event === 'webhook.test') return answer('test', 'notification de test', null, { test: true });
  if (!/(success|succeed|paid|complet|confirm|fail|cancel|expir|declin|reject)/i.test(event)) return answer('ignored', 'evenement sans action : ' + event);
  if (!creds.apiKey) {
    console.error('[saspay-webhook] cle API SasPay absente dans Vercel : impossible de revérifier le paiement');
    return answer('config', 'cle API SasPay absente dans Vercel');
  }

  const deadlineAt = t0 + webhookBudgetMs();
  const work = settlePendingSaspay(creds.apiKey, null, {
    deadlineAt, hint, timeoutMs: 2500, expectPayment: /(success|succeed|paid|complet|confirm)/i.test(event)
  });
  work.catch(() => {});
  let tally = null;
  try {
    tally = await withDeadline(work, deadlineAt - Date.now());
  } catch (e) {
    console.error('[saspay-webhook] traitement en erreur :', e && e.message);
    return answer('error', String((e && e.message) || 'erreur').slice(0, 160));
  }
  if (!tally) {
    // Temps écoulé : on répond quand même 200. Si Vercel le permet, le travail en cours est laissé finir.
    bgWaitUntil(work.catch(() => {}));
    return answer('partial', 'delai de reponse atteint : la verification continue ou sera reprise (retour client, tache du matin, bouton Reverifier)');
  }
  return answer('ok', '', tally, { credited: tally.credited });
}

// Filet de sécurité : au retour de la personne sur l'application (?payment=success), le navigateur demande
// au serveur de revérifier SES recharges SasPay en attente. Utile si le webhook est retardé ou mal configuré.
async function handleSaspaySync(req, res) {
  try {
    const caller = await verifyCaller(req);
    await enforceRateLimit({ scope: 'saspay-sync', id: caller.uid, limit: 12, windowSec: 900 });
    const creds = saspay.getCredentials();
    if (!creds.apiKey) return res.status(200).json({ success: true, credited: 0, pending: 0 });
    const tally = await settlePendingSaspay(creds.apiKey, caller.uid);
    return res.status(200).json({ success: true, credited: tally.credited, pending: tally.pending + tally.error });
  } catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json({ success: false, error: error.message });
    console.error('[saspay-sync] erreur :', error && error.message);
    return res.status(500).json({ success: false, error: 'Erreur serveur' });
  }
}

// ADMIN : revérifier une demande (ou toutes), ou créditer à la main après avoir vu l'argent chez SasPay.
// Corps JSON : { action: 'recheck_all' } | { action: 'recheck', id } | { action: 'credit', id } | { action: 'balance_guard' } (contrôle des soldes)
// | { action: 'get_provider', country } | { action: 'set_provider', provider: 'saspay' | 'optgateway', country } (interrupteur Mobile Money par pays ; RDC par défaut).
async function handleSaspayAdmin(rawBody, req, res) {
  try {
    const caller = await verifyCaller(req);
    if (!caller.isAdmin) return res.status(403).json({ success: false, error: "Réservé à l'administrateur." });
    await enforceRateLimit({ scope: 'saspay-admin', id: caller.uid, limit: 60, windowSec: 900 });
    let body = {};
    try { body = rawBody ? JSON.parse(rawBody) : {}; } catch (e) { return res.status(400).json({ success: false, error: 'JSON invalide' }); }
    const action = String(body.action || '');
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const creds = saspay.getCredentials();

    if (action === 'balance_guard') {
      const result = await runBalanceGuard({ db, FieldPath: admin.firestore.FieldPath });
      // Lecture seule : retrouve les achats « de son propre produit » faits avant le correctif (argent créé à tort).
      try { result.selfDeals = await findSelfDeals({ db, adminUid: caller.uid }); } catch (e) { result.selfDeals = null; }
      return res.status(200).json({ success: true, result });
    }
    // Qui est en ligne ? Nombres + liste nominative des personnes connectées (réservé à l'admin ; calcul serveur, sans dépendre des règles).
    if (action === 'webhook_status') {
      // Aide au diagnostic : réglages présents (jamais leur valeur) + dernières notifications reçues et ce qu'on a répondu.
      let logs = [];
      let logsError = '';
      try { logs = await hooklog.recent(db, 15); } catch (e) { logsError = 'Journal illisible : ' + String((e && e.message) || '').slice(0, 120); }
      return res.status(200).json({
        success: true,
        url: 'https://coeurnohuniverse.com/api/webhooks/saspay',
        config: {
          apiKey: !!creds.apiKey, live: !!creds.live, webhookSecret: !!creds.webhookSecret,
          secretLooksLikeApiKey: /^sk_/.test(creds.webhookSecret || ''), secretLength: (creds.webhookSecret || '').length
        },
        logs, logsError
      });
    }
    if (action === 'online_now') {
      const counts = await onlineCounts({ db, fresh: true });
      const users = body.list === false ? [] : await onlineUsers({ db });
      return res.status(200).json({ success: true, counts, users });
    }
    // Comptes mis de côté pour inactivité : liste, récupération à la main, suppression définitive (réservé à l'admin).
    if (action === 'archives_list') {
      return res.status(200).json({ success: true, items: await listArchives({ db, limit: 100 }) });
    }
    if ((action === 'archive_restore' || action === 'archive_purge') && typeof body.uid === 'string' && /^[A-Za-z0-9_-]{6,128}$/.test(body.uid)) {
      if (action === 'archive_restore') {
        const r = await restoreAccount({ db, admin, uid: body.uid });
        return res.status(200).json(r.restored ? { success: true, restored: true } : { success: false, error: "Ce compte n'est pas archivé." });
      }
      const r = await purgeArchivedAccount({ db, admin, uid: body.uid, ADMIN_UID });
      return res.status(200).json(r.purged ? { success: true, purged: true } : { success: false, error: r.reason === 'protected' ? 'Ce compte est protégé.' : "Ce compte n'est pas archivé." });
    }
    // Interrupteur Mobile Money PAR PAYS (document settings/payments_config, champ mobileMoneyByCountry, ex. { CD: 'optgateway' }).
    // SasPay couvre plusieurs pays, OPTGateway seulement la carte et le Mobile Money congolais : on ne change donc
    // jamais tous les pays d'un coup. Pris en compte par le serveur de paiement en 30 secondes au plus.
    if (action === 'get_provider' || action === 'set_provider') {
      const cfgRef = db.collection('settings').doc('payments_config');
      const optReady = !!process.env.OPTGATEWAY_API_KEY;
      const sasReady = !!creds.apiKey;
      const cc = typeof body.country === 'string' && body.country.trim() ? body.country.trim().toUpperCase() : 'CD';
      if (!/^[A-Z]{2}$/.test(cc)) return res.status(400).json({ success: false, error: 'Pays inconnu.' });
      if (action === 'set_provider') {
        const want = String(body.provider || '').toLowerCase();
        if (want !== 'saspay' && want !== 'optgateway') return res.status(400).json({ success: false, error: 'Fournisseur inconnu.' });
        if (want === 'optgateway' && !optReady) return res.status(200).json({ success: false, error: "OPTGateway n'est pas configuré dans Vercel (clé OPTGATEWAY_API_KEY absente) : changement refusé, les clients n'auraient plus de Mobile Money." });
        if (want === 'saspay' && !sasReady) return res.status(200).json({ success: false, error: "SasPay n'est pas configuré dans Vercel (clé API absente) : changement refusé." });
        await cfgRef.set({ mobileMoneyByCountry: { [cc]: want }, mobileMoneyByCountryBy: caller.uid, mobileMoneyByCountryAt: new Date().toISOString() }, { merge: true });
        console.log('[payments-admin] Mobile Money', cc, '->', want);
      }
      const cur = await cfgRef.get();
      const data = cur.exists ? (cur.data() || {}) : {};
      // Remise en ordre : la toute première version de ce bouton réglait TOUS les pays sur OPTGateway, ce qui aurait
      // coupé le Mobile Money des pays que seul SasPay couvre. On remet SasPay pour tous les autres pays.
      let healed = false;
      if (sasReady && typeof data.mobileMoneyProviderBy === 'string' && String(data.mobileMoneyProvider || '').toLowerCase() === 'optgateway') {
        const FV = admin.firestore.FieldValue;
        await cfgRef.set({ mobileMoneyProvider: 'saspay', mobileMoneyProviderBy: FV.delete(), mobileMoneyProviderAt: FV.delete() }, { merge: true });
        data.mobileMoneyProvider = 'saspay'; healed = true;
        console.log('[payments-admin] ancien réglage global OPTGateway retiré : SasPay remis pour tous les pays');
      }
      const by = data.mobileMoneyByCountry && typeof data.mobileMoneyByCountry === 'object' ? data.mobileMoneyByCountry : {};
      const per = typeof by[cc] === 'string' ? by[cc].toLowerCase() : '';
      const glob = String(data.mobileMoneyProvider || '').toLowerCase();
      const active = (per === 'optgateway' || per === 'saspay') ? per : (glob === 'optgateway' ? 'optgateway' : (glob === 'saspay' ? 'saspay' : (sasReady ? 'saspay' : 'optgateway')));
      return res.status(200).json({ success: true, provider: active, country: cc, healed, saspayReady: sasReady, optgatewayReady: optReady });
    }
    if (action === 'recheck_all') {
      if (!creds.apiKey) return res.status(200).json({ success: false, error: 'Clé API SasPay absente dans Vercel.' });
      const tally = await settlePendingSaspay(creds.apiKey, null, { recover: true });
      return res.status(200).json({ success: true, tally });
    }
    if ((action === 'recheck' || action === 'credit') && /^[A-Za-z0-9]{10,40}$/.test(id)) {
      const ref = db.collection('topup_requests').doc(id);
      const snap = await ref.get();
      const r = snap.exists ? snap.data() : null;
      if (!r || r.method !== 'saspay') return res.status(404).json({ success: false, error: 'Demande SasPay introuvable.' });
      if (action === 'recheck') {
        if (!creds.apiKey) return res.status(200).json({ success: false, error: 'Clé API SasPay absente dans Vercel.' });
        const trace = {};
        const outcome = await saspay.settleRequest(snap, { apiKey: creds.apiKey, credit: creditBalanceOnce, trace, diagnose: true });
        return res.status(200).json({ success: true, outcome, note: trace.note || '' });
      }
      // credit : à la main, une seule fois (la transaction refuse si la demande est déjà créditée)
      const amount = r.amountUSD;
      if (typeof amount !== 'number' || !(amount > 0) || amount > 1000) return res.status(400).json({ success: false, error: 'Montant invalide sur la demande.' });
      if (r.status === 'completed') return res.status(200).json({ success: true, outcome: 'already', note: 'Déjà créditée.' });
      const out = await creditBalanceOnce({
        uid: r.uid, amount, type: 'topup_mobile_money', description: 'Recharge par Mobile Money (validée par l\'équipe)',
        relatedId: r.saspayReference || id, requestRef: ref, force: true
      });
      await ref.update({ saspayNote: 'credite a la main par l\'admin' }).catch(() => {});
      console.log('[saspay-admin] credit manuel', id, amount);
      return res.status(200).json({ success: true, outcome: out && out.alreadyCredited ? 'already' : 'credited', note: out && out.alreadyCredited ? 'Déjà créditée.' : 'Recharge créditée.' });
    }
    return res.status(400).json({ success: false, error: 'Action inconnue.' });
  } catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json({ success: false, error: error.message });
    console.error('[saspay-admin] erreur :', error && error.message);
    return res.status(500).json({ success: false, error: 'Erreur serveur' });
  }
}

/* ========================= ROUTEUR ========================= */

module.exports = async function handler(req, res) {
  const provider = req.query.provider;

  // Adresse SasPay : une simple vérification de l'adresse (GET, HEAD, OPTIONS) reçoit 200, jamais « 405 ».
  if (req.method !== 'POST' && (provider === 'saspay' || (!provider && req.headers['x-webhook-signature'] && req.headers['x-webhook-event']))) {
    // GET (ouvert dans un navigateur) : un message lisible prouve que l'adresse est bien atteinte ; HEAD / OPTIONS : vide.
    if (req.method === 'GET') return res.status(200).json({ ok: true, service: 'saspay-webhook', message: 'Adresse active : SasPay y envoie ses notifications (POST signe). Rien a faire ici.' });
    return res.status(200).end();
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  try {
    const rawBody = req.method === 'POST' ? await readRawBody(req) : '';

    if (provider === 'cryptomus') return await handleCryptomusWebhook(rawBody, res);
    if (provider === 'mbotepay') return await handleMbotepayWebhook(rawBody, req, res);
    if (provider === 'optgateway') {
      if (req.method !== 'POST') return res.status(200).end();
      return await handleOptgatewayWebhook(rawBody, req, res);
    }
    if (provider === 'saspay-admin') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'Methode non autorisee' });
      return await handleSaspayAdmin(rawBody, req, res);
    }
    if (provider === 'saspay-sync') {
      if (req.method !== 'POST') return res.status(405).json({ error: 'Methode non autorisee' });
      return await handleSaspaySync(req, res);
    }
    // SasPay : ?provider=saspay, ou (si l'adresse saisie dans SasPay n'a pas de paramètre) reconnu à ses en-têtes de signature.
    if (provider === 'saspay' || (!provider && req.headers['x-webhook-signature'] && req.headers['x-webhook-event'])) {
      if (req.method !== 'POST') return res.status(200).end();
      return await handleSaspayWebhook(rawBody, req, res);
    }

    // Sonde de sante generique (ex: verification manuelle de l'URL) : 200 vide.
    if (req.method === 'GET') return res.status(200).end();

    console.error('[payment-webhook] provider inconnu :', provider);
    return res.status(400).json({ error: 'provider inconnu' });
  } catch (error) {
    console.error('[payment-webhook] Exception :', error.message);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Exporté pour les tests automatiques (le routeur ci-dessus reste le seul point d'entrée HTTP).
module.exports.creditBalanceOnce = creditBalanceOnce;

// Réglage « corps brut » : il doit être posé APRÈS la ligne « module.exports = ... » ci-dessus
// (posé avant, il était perdu quand la fonction remplaçait l'objet exporté).
module.exports.config = { api: { bodyParser: false } };

// Appelé chaque jour par la tâche automatique (api/run-scheduled-broadcasts.js) : revérifie chez SasPay toutes les
// recharges restées « en attente ». Crédit uniquement si SasPay confirme le paiement (même chemin que la notification).
module.exports.settlePendingSaspayAuto = async function settlePendingSaspayAuto() {
  const creds = saspay.getCredentials();
  if (!creds.apiKey) return { skipped: 'SasPay non configuré' };
  const t = await settlePendingSaspay(creds.apiKey, null);
  return { credited: t.credited, already: t.already, failed: t.failed, pending: t.pending, review: t.review, error: t.error, total: t.total };
};
