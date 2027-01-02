// api/place-smm-order.js
//
// SECURISE : avant, ce fichier ne verifiait NI l'identite de l'appelant NI
// son solde -- n'importe qui sur internet, meme sans compte, pouvait
// declencher une vraie commande payante sur MoreThanPanel gratuitement.
// Le debit du solde et la creation de la commande se faisaient en plus
// directement depuis le navigateur (Firestore), ce qui permettait aussi a
// n'importe quel utilisateur connecte de modifier son propre solde a la
// main. Desormais, TOUT (verification d'identite, verification et debit du
// solde, creation de la commande) se fait ici, cote serveur, dans une
// transaction Firestore atomique -- le navigateur ne fait plus que demander
// et afficher le resultat.
//
// MISE A JOUR (correction du systeme de correspondance des IDs MoreThanPanel) :
// 1) La "qualite" envoyee par le site (ex: "Standard", "Premium", "VIP")
//    n'etait JAMAIS normalisee avant de chercher l'ID MoreThanPanel dans
//    service_map / le fichier de secours -- qui utilisent tous les deux
//    des cles en minuscules ("standard","premium","vip"). Resultat :
//    la recherche de l'ID echouait TOUJOURS silencieusement et aucune
//    commande n'etait jamais automatisee. C'est corrige avec
//    normalizeQuality() ci-dessous, qui accepte les deux formes.
// 2) Avant, si l'admin videait volontairement un ID dans le panneau admin
//    (le mettant a null), le code retombait quand meme sur l'ancien ID du
//    fichier de secours embarque -- la desactivation ne marchait jamais
//    vraiment. Desormais, des qu'une plateforme+type existe dans Firestore
//    (service_map), Firestore devient la seule source de verite pour ce
//    type : une valeur vide/null y reste vide, sans jamais recuperer le
//    fichier de secours en douce. Le fichier de secours ne sert plus que
//    pour les combinaisons jamais configurees du tout dans Firestore.
// 3) Avant, le solde etait debite AVANT meme de savoir si un ID
//    MoreThanPanel valide existait pour la commande -- une commande sans
//    automatisation configuree etait quand meme facturee (mise en attente
//    manuelle). Desormais, pour une commande de service, l'existence d'un
//    ID valide est verifiee AVANT le debit ; si aucun ID valide n'est
//    configure, la commande est refusee et rien n'est debite.
// 4) Avant, en cas de refus explicite de MoreThanPanel APRES le debit, ou
//    en cas d'erreur reseau ambigue, le solde n'etait jamais rembourse et
//    le client restait debite pour rien. Desormais : refus explicite de
//    MoreThanPanel -> remboursement automatique securise (transaction
//    Firestore, protegee contre le double remboursement). Erreur reseau
//    ambigue (on ne sait pas si MoreThanPanel a reellement recu la
//    commande) -> AUCUN remboursement automatique (pour eviter un double
//    remboursement si la commande a en fait ete creee cote fournisseur) ;
//    la commande reste visible pour l'admin avec le statut
//    "pending_review" et une explication claire.
// 5) La commande garde desormais en memoire (champ mtpServiceId) l'ID
//    MoreThanPanel reellement utilise au moment de sa creation, meme si
//    l'admin change cet ID plus tard dans le panneau admin.
// 6) mtp-service-map.js a ete deplace de api/mtp-service-map.js vers
//    api/_lib/mtp-service-map.js : ce fichier n'est qu'un module de
//    donnees partage (pas un point d'entree HTTP), mais Vercel comptait
//    quand meme chaque fichier de api/ comme une fonction serverless a
//    part entiere -- avec le plan gratuit (limite a 12 fonctions), ca
//    faisait deborder le projet et bloquait le deploiement. Les dossiers
//    commencant par "_" dans api/ sont ignores par la detection de
//    fonctions de Vercel, donc ce deplacement ne change rien au
//    fonctionnement, juste a l'endroit du fichier.
//
// Corps attendu (JSON) :
// {
//   idToken,                 // jeton Firebase de la personne connectee (obligatoire)
//   orderKind,                // 'service' | 'bundle' | 'package'
//   price,                    // prix calcule cote client (verifie ci-dessous)
//   platform, platformName,   // id + nom affiche de la plateforme
//   service, quality,         // libelles affiches sur la commande
//   link, quantity,           // lien a booster + quantite (null pour bundle/package)
//   type                      // uniquement pour orderKind === 'service' (mapping MTP)
// }

const admin = require('firebase-admin');
const { buildWalletTxEntry } = require('./_lib/wallet-ledger');
const STATIC_FALLBACK = require('./_lib/mtp-service-map');
const { recordOrderError: recordProviderOrderError, classifyProviderError } = require('./_lib/provider-watch');
const Composite = require('./_lib/composite-orders');
const { createOrderGuard, dedupeKey, lockVerdict, quarantineKind, journal, LOCK_COL, EVENTS_COL } = require('./_lib/order-guard');
const { makeAdminNotifier } = require('./_lib/auto-pilot');
const { SERVICE_CATALOG, QUALITY_TIERS, applyPricingOverrides } = require('../catalog-data.js');
const {
  initFirebaseAdmin, verifyCaller, enforceRateLimit, cleanText, isHttpsUrl
} = require('./_lib/security');

initFirebaseAdmin();
const db = admin.firestore();

// fetch avec delai maximum : si MoreThanPanel ne repond pas, on abandonne
// proprement (la commande part alors en "pending_review") au lieu de rester
// bloque jusqu'a la coupure de la fonction Vercel.
async function fetchWithTimeout(url, options, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const MTP_API_URL = 'https://morethanpanel.com/api/v2';
const ADMIN_UID = "8BqWONj07hVZePHe2DrkHWYRjse2";
// Garde-fous v66 : anti double-facturation, quarantaine des services défaillants, refus des ventes à perte (voir api/_lib/order-guard.js).
const guard = createOrderGuard({ db });
const compositeEngine = Composite.createComposite({ db, ADMIN_UID });
let adminNotify = async () => false;
try { adminNotify = makeAdminNotifier({ db, ADMIN_UID, push: require('./_lib/push').sendPushToUser }); } catch (e) { /* alerte facultative */ }

// Plafond de securite : aucune commande individuelle ne devrait jamais
// couter plus que ca. Sert de filet en cas de prix errone/manipule cote
// client, en attendant une verification complete du catalogue cote serveur.
const MAX_REASONABLE_PRICE = 500;

// Ramene n'importe quelle forme de qualite recue ("standard", "Standard",
// " STANDARD ", ou meme le nom affiche "VIP") vers l'id canonique utilise
// par le catalogue ET par service_map / le fichier de secours ("standard",
// "premium", "vip"). Renvoie null si la valeur ne correspond a rien de connu.
function normalizeQuality(raw) {
  if (raw == null) return null;
  const s = String(raw).trim().toLowerCase();
  const tier = QUALITY_TIERS.find(q => q.id === s || q.name.toLowerCase() === s);
  return tier || null;
}

// Determine l'ID MoreThanPanel a utiliser pour platform/type/qualityId.
// Regle (voir note en tete de fichier) : si la plateforme+type existe deja
// dans Firestore (service_map), Firestore fait foi pour les 3 qualites,
// meme si la valeur choisie est vide -- pas de repli silencieux sur le
// fichier de secours dans ce cas. Le fichier de secours ne s'applique que
// si cette combinaison n'a jamais ete configuree du tout dans Firestore.
async function resolveMtpServiceId(platform, type, qualityId) {
  try {
    const platformDoc = await db.collection('service_map').doc(platform).get();
    if (platformDoc.exists) {
      const data = platformDoc.data() || {};
      const typeMap = data[type];
      if (typeMap && Object.prototype.hasOwnProperty.call(typeMap, qualityId)) {
        const val = typeMap[qualityId];
        return (val === null || val === undefined || val === '') ? null : val;
      }
    }
  } catch (e) {
    console.log('[place-smm-order] Erreur lecture service_map, repli sur le fichier embarque :', e.message);
  }
  const fallbackPlatform = STATIC_FALLBACK[platform];
  const fallbackType = fallbackPlatform && fallbackPlatform[type];
  return (fallbackType && fallbackType[qualityId]) || null;
}

// Remboursement automatique et securise : protege contre le double
// remboursement en verifiant, DANS la transaction, que la commande n'a pas
// deja ete remboursee avant d'y toucher.
async function refundOrderSafely(userRef, orderRef, amount, reasonForClient) {
  try {
    let newBalance = null;
    await db.runTransaction(async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) return;
      const orderData = orderSnap.data();
      if (orderData.refunded === true) return; // deja rembourse, on ne touche a rien

      // ---- PHASE LECTURE (avant toute ecriture) ----
      const userSnap = await tx.get(userRef);
      const adminRef = db.collection('users').doc(ADMIN_UID);
      const adminSnap = userRef.id !== ADMIN_UID ? await tx.get(adminRef) : null;

      // ---- PHASE ECRITURE ----
      const currentBalance = (userSnap.exists && userSnap.data().balance) || 0;
      newBalance = Math.round((currentBalance + amount) * 100) / 100;
      tx.update(userRef, { balance: newBalance });
      tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({
        uid: userRef.id, type: 'order_refund', amount, balanceAfter: newBalance,
        description: 'Remboursement — commande refusée', relatedId: orderRef.id
      }));

      // Reprise du revenu admin credite au moment de l'achat (voir
      // place-smm-order plus bas) : la commande est annulee, ce revenu
      // n'a plus lieu d'etre.
      if (userRef.id !== ADMIN_UID && adminSnap && adminSnap.exists) {
        const adminBalance = adminSnap.data().balance || 0;
        const newAdminBalance = Math.round((adminBalance - amount) * 100) / 100;
        tx.update(adminRef, { balance: newAdminBalance });
        tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({
          uid: ADMIN_UID, type: 'order_income_reversed', amount: -amount, balanceAfter: newAdminBalance,
          description: 'Commande refusée, revenu annulé', relatedId: orderRef.id
        }));
      }

      tx.update(orderRef, {
        status: 'refunded',
        refunded: true,
        refundedAt: new Date().toISOString(),
        debugReason: 'Refusee par MoreThanPanel : ' + reasonForClient
      });
    });
    return { ok: newBalance !== null, newBalance };
  } catch (e) {
    console.error('[place-smm-order] Echec du remboursement automatique :', e.message);
    try {
      await orderRef.update({
        status: 'pending_review',
        debugReason: `Refusee par MoreThanPanel (${reasonForClient}) mais le remboursement automatique a echoue (${e.message}) -- a rembourser manuellement.`
      });
    } catch (e2) { /* best effort */ }
    return { ok: false, newBalance: null };
  }
}

// Erreur reseau/reponse ambigue apres l'envoi a MoreThanPanel : on ne sait
// pas si la commande a reellement ete creee cote fournisseur. On NE
// rembourse PAS automatiquement (risque de double remboursement) -- la
// commande reste visible pour verification manuelle par l'admin.
async function markOrderPendingReview(orderRef, reasonForAdmin) {
  try {
    await orderRef.update({ status: 'pending_review', debugReason: reasonForAdmin });
  } catch (e) {
    console.error('[place-smm-order] Impossible de marquer la commande en verification :', e.message);
  }
}

// Services fermés par pays (réglage admin). Si ce fichier manquait (dépôt incomplet), les commandes continuent comme avant : jamais de blocage à cause de lui.
let availability = { checkAvailability: async () => ({ ok: true }) };
try { availability = require('./_lib/availability'); } catch (e) { console.error('availability module missing', e && e.message); }
let handleReseller = null;
try { handleReseller = require('./_lib/reseller'); } catch (e) { console.error('reseller module missing', e && e.message); }

module.exports = async function handler(req, res) {
  // API revendeur (POST /api/v2 -> reecrit vers ici) : cle secrete dans le corps.
  const hasBearerKey = /^Bearer\s+cnb_/i.test(String((req.headers && req.headers.authorization) || ''));
  if ((req.query && req.query.mode === 'reseller') || hasBearerKey || (req.body && typeof req.body.key === 'string' && !req.body.idToken)) {
    if (!handleReseller) return res.status(503).json({ error: 'API revendeur indisponible' });
    return handleReseller(req, res, { db, resolveMtpServiceId, refundOrderSafely, markOrderPendingReview, fetchWithTimeout, MTP_API_URL });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Methode non autorisee' });
  }

  const {
    idToken, orderKind, price, platform, platformName,
    service, quality, link, quantity, type, bundleIndex, links
  } = req.body || {};

  // 1) Identite obligatoire -- verifiee via security.js (verifyIdToken avec
  // controle de revocation : un jeton vole reste desormais invalide des que
  // "Se deconnecter de tous les appareils" a ete utilise, au lieu de rester
  // valable jusqu'a 1h apres).
  let uid, userEmail;
  try {
    const caller = await verifyCaller(req);
    uid = caller.uid;
    userEmail = caller.email;
    await enforceRateLimit({ scope: 'smm-order', id: uid, limit: 20, windowSec: 600 });
    // Service fermé dans le pays de la connexion (réglage admin) : refus clair AVANT tout mouvement d'argent. Vide par défaut, jamais bloquant en cas de doute.
    const av = await availability.checkAvailability(db, req, 'boost', { uid, adminUid: ADMIN_UID });
    if (!av.ok) { const ue = new Error(av.message); ue.status = 403; throw ue; }
  } catch (e) {
    const status = e.status || 401;
    if (status === 429) res.setHeader('Retry-After', String((e.extra && e.extra.retryAfterSec) || 60));
    return res.status(status).json({ error: e.message || 'Session invalide, reconnecte-toi.' });
  }

  // 2) Validation de base des champs. Le lien doit etre une vraie URL https
  // (jamais du texte libre stocke tel quel : evite d'enregistrer un lien
  // interne malveillant ou un texte demesure dans la commande).
  if (!orderKind || !link || price == null) {
    return res.status(400).json({ error: 'Parametres manquants.' });
  }
  if (!isHttpsUrl(link, 500)) {
    return res.status(400).json({ error: 'Le lien doit être une URL valide (https://...).' });
  }
  const numericPrice = Number(price);
  if (!(numericPrice > 0) || numericPrice > MAX_REASONABLE_PRICE) {
    return res.status(400).json({ error: 'Montant de commande invalide.' });
  }
  // Montant réellement débité : arrondi au centime. Pour un service individuel, il est
  // remplacé plus bas par le prix recalculé par le serveur (le client ne décide plus du montant).
  let chargePrice = Math.round(numericPrice * 100) / 100;

  // 2bis) VERIFICATION REELLE DU PRIX -- uniquement pour les commandes de
  // service individuel (orderKind === 'service'), le cas le plus courant.
  // Avant, seul le plafond MAX_REASONABLE_PRICE protegeait ce fichier : un
  // utilisateur pouvait commander un vrai service automatise (ex: 10 000
  // abonnes) en trafiquant le prix envoye a 0.01$, tant que c'etait sous
  // le plafond. Desormais, le prix est entierement recalcule ici a partir
  // du catalogue (avec les eventuelles surcharges admin de la collection
  // Firestore "pricing", exactement comme le fait le navigateur), et la
  // commande est refusee si le prix envoye ne correspond pas.
  //
  // Les forfaits (bundle) et packs de monetisation (package) sont verifies plus bas
  // (etape 2quinquies, api/_lib/composite-orders.js) : leur prix est lui aussi entierement
  // recalcule par le serveur (prix du catalogue, surcharges admin « pricing » et « bundle_pricing »).
  let qualityTier = null;
  let serviceQuantity = null;
  let mtpServiceId = null;

  if (orderKind === 'service') {
    if (!platform || !type || !quality || !quantity) {
      return res.status(400).json({ error: 'Parametres de commande manquants.' });
    }
    try {
      const pricingSnap = await db.collection('pricing').get();
      const overrides = {};
      pricingSnap.forEach(doc => { overrides[doc.id] = doc.data().services || []; });
      applyPricingOverrides(overrides);
    } catch (e) {
      console.log('[place-smm-order] Pas de prix personnalises, utilisation des prix par defaut.', e.message);
    }

    const services = SERVICE_CATALOG[platform] || [];
    const svc = services.find(s => s.type === type);
    qualityTier = normalizeQuality(quality);

    if (!svc || !qualityTier) {
      return res.status(400).json({ error: 'Service ou qualite inconnus.' });
    }
    const numericQty = Number(quantity);
    if (!Number.isInteger(numericQty) || numericQty < svc.min || numericQty > svc.max) {
      return res.status(400).json({ error: `Quantite invalide (entre ${svc.min} et ${svc.max}).` });
    }

    const expectedPrice = (numericQty / 1000) * svc.price[qualityTier.id];
    // Tolerance de 1 centime pour absorber les arrondis JavaScript normaux.
    if (Math.abs(expectedPrice - numericPrice) > 0.01) {
      console.log(`[place-smm-order] Prix incoherent : envoye ${numericPrice}, attendu ${expectedPrice.toFixed(2)} (${platform}/${type}/${qualityTier.id}, qte ${numericQty}).`);
      return res.status(400).json({ error: 'Le prix de la commande a change, merci de reessayer.' });
    }
    // Le serveur facture son propre prix (au centime) et non celui envoyé par le navigateur.
    chargePrice = Math.round(expectedPrice * 100) / 100;
    if (!(chargePrice > 0)) {
      return res.status(400).json({ error: 'Montant de commande invalide.' });
    }
    serviceQuantity = numericQty;

    // 2ter) VERIFICATION DE L'AUTOMATISATION AVANT DEBIT -- desormais
    // obligatoire pour une commande de service : si aucun ID MoreThanPanel
    // valide n'est configure (ou si la cle API du fournisseur n'est meme
    // pas configuree sur le serveur) pour cette plateforme/type/qualite,
    // la commande est refusee ICI, avant tout debit. Rien n'est facture.
    const apiKey = process.env.MTP_API_KEY;
    mtpServiceId = await resolveMtpServiceId(platform, type, qualityTier.id);
    if (!apiKey || !mtpServiceId) {
      console.log(`[place-smm-order] Commande refusee (pas de debit) : aucune automatisation disponible pour ${platform}/${type}/${qualityTier.id}.`);
      return res.status(400).json({ error: "Ce service n'est pas disponible pour le moment. Merci de reessayer plus tard ou de contacter le support." });
    }

    // 2quater) GARDE-FOUS AVANT DEBIT (v66) : service suspendu (ID absent chez le fournisseur ou refusé il y a peu), fonds du fournisseur
    // insuffisants, ou vente à perte → refus clair, RIEN n'est débité. En cas de doute (lecture impossible) la commande suit son cours.
    const verdict = await guard.check({ serviceId: mtpServiceId, chargePrice, quantity: serviceQuantity });
    if (!verdict.ok) {
      console.log(`[place-smm-order] Commande refusee avant paiement (${verdict.code}) : ${verdict.adminNote}`);
      await guard.writeLog({ kind: 'refus', scope: verdict.code, uid, platform, type, quality: qualityTier.id, serviceId: String(mtpServiceId), note: verdict.adminNote });
      return res.status(400).json({ error: verdict.clientMessage, suspended: true });
    }
  }

  // 2quinquies) FORFAITS ET PACKS (v67) : le prix est TOUJOURS recalculé ici (avant, le serveur croyait le prix envoyé par le navigateur).
  // Quand chaque élément correspond à un vrai service du fournisseur, la commande est envoyée automatiquement élément par élément ;
  // sinon elle reste « à la main » (avec la raison notée pour l'administrateur). Rien n'est débité si un élément est suspendu, absent ou à perte.
  let composite = null;
  if (orderKind === 'bundle' || orderKind === 'package') {
    if (!platform) return res.status(400).json({ error: 'Parametres de commande manquants.' });
    let serviceOverrides = {}, bundleOverrides = {};
    try { const sn = await db.collection('pricing').get(); sn.forEach(doc => { serviceOverrides[doc.id] = doc.data().services || []; }); } catch (e) { /* prix par défaut */ }
    try { const sn = await db.collection('bundle_pricing').get(); sn.forEach(doc => { bundleOverrides[doc.id] = doc.data().bundles || []; }); } catch (e) { /* prix par défaut */ }
    const def = Composite.resolve(orderKind, platform, { service, price: numericPrice, bundleIndex }, { serviceOverrides, bundleOverrides });
    if (def.error) return res.status(400).json({ error: def.error });
    chargePrice = Math.round(def.price * 100) / 100;
    composite = { def, mode: 'manual', manualReason: def.manualReason || '', items: [], linksUsed: null };
    if (links && typeof links === 'object') {
      for (const k of ['profile', 'content']) if (links[k] != null && links[k] !== '' && !isHttpsUrl(links[k], 500)) return res.status(400).json({ error: 'Le lien doit être une URL valide (https://...).' });
    }
    if (def.auto) {
      const lk = Composite.resolveLinks(def.items, { link, links }, (u) => isHttpsUrl(u, 500));
      if (lk.error) return res.status(400).json({ error: lk.error });
      if (lk.manual) composite.manualReason = lk.reason;
      else {
        const apiKey = process.env.MTP_API_KEY;
        const weights = def.items.map((it) => (it.qty / 1000) * (Composite.standardPrice(platform, it.type, serviceOverrides) || 0));
        const shares = Composite.splitShares(chargePrice, weights);
        const items = [];
        for (let k = 0; k < def.items.length; k++) {
          const it = def.items[k];
          const sid = await resolveMtpServiceId(platform, it.type, 'standard');
          if (!apiKey || !sid) {
            console.log(`[place-smm-order] Forfait refuse (pas de debit) : aucun ID pour ${platform}/${it.type}/standard.`);
            return res.status(400).json({ error: "Ce forfait n'est pas disponible pour le moment. Merci de reessayer plus tard ou de contacter le support." });
          }
          const verdict = await guard.check({ serviceId: sid, chargePrice: shares[k], quantity: it.qty });
          if (!verdict.ok) {
            console.log(`[place-smm-order] Forfait refuse avant paiement (${verdict.code}) : ${verdict.adminNote}`);
            await guard.writeLog({ kind: 'refus', scope: verdict.code, uid, platform, type: it.type, quality: 'standard', serviceId: String(sid), note: 'Forfait/pack : ' + verdict.adminNote });
            return res.status(400).json({ error: verdict.clientMessage, suspended: true });
          }
          items.push({ type: it.type, qty: it.qty, serviceId: sid, linkKind: Composite.linkKind(it.type), link: lk.perItem[k], share: shares[k], state: 'queued', mtpOrderId: null, mtpCost: null, refunded: 0 });
        }
        composite.mode = 'auto'; composite.items = items; composite.manualReason = '';
      }
    }
  }

  const userRef = db.collection('users').doc(uid);
  let newBalance;
  let orderRef;
  // Anti double-facturation : la même commande (même client, cible, service, quantité) reçue deux fois en moins de 45 s
  // (double clic, réseau lent, rafraîchissement) renvoie la première commande au lieu d'en créer et d'en débiter une deuxième.
  const lockKey = dedupeKey({ uid, platform, type: type || (orderKind + ':' + String(service || '')), quality: qualityTier ? qualityTier.id : String(quality || orderKind), link: (links && typeof links === 'object') ? String(links.profile || '') + '|' + String(links.content || '') : link, quantity: serviceQuantity != null ? serviceQuantity : Math.round(chargePrice * 100) });
  const lockRef = db.collection(LOCK_COL).doc(lockKey);

  // 3) Verification ET debit du solde dans une transaction atomique :
  // impossible desormais de commander plus que son vrai solde en base,
  // et impossible de "gagner" du solde en le modifiant depuis le navigateur
  // puisque les regles Firestore ne l'autorisent plus (voir firestore.rules).
  try {
    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) throw new Error('Compte introuvable.');
      const lockSnap = await tx.get(lockRef);
      const dup = lockVerdict(lockSnap.exists ? lockSnap.data() : null, Date.now());
      if (dup.duplicate) { const de = new Error('DOUBLON'); de.orderId = dup.orderId; de.balance = userSnap.data().balance || 0; throw de; }
      const currentBalance = userSnap.data().balance || 0;
      if (currentBalance < chargePrice) {
        throw new Error('SOLDE_INSUFFISANT');
      }

      // ---- PHASE LECTURE (avant toute ecriture) ----
      const adminRef = db.collection('users').doc(ADMIN_UID);
      const adminSnap = uid !== ADMIN_UID ? await tx.get(adminRef) : null;

      // ---- PHASE ECRITURE ----
      newBalance = Math.round((currentBalance - chargePrice) * 100) / 100;
      tx.update(userRef, { balance: newBalance });

      orderRef = db.collection('orders').doc();
      const orderDoc = {
        uid,
        email: userEmail,
        platform: cleanText(platformName || platform || '', 80),
        service: cleanText(service || '', 200),
        quality: cleanText(String(quality || orderKind), 40),
        link,
        quantity: serviceQuantity != null ? serviceQuantity : (quantity || null),
        price: chargePrice,
        status: 'pending',
        // ID MoreThanPanel reellement utilise au moment de la creation --
        // conserve tel quel meme si l'admin change ensuite ses ID dans le
        // panneau admin (voir point 5 en tete de fichier).
        mtpServiceId: orderKind === 'service' ? mtpServiceId : null,
        // Repères pour le suivi et le calcul des vrais bénéfices (Centre de maintenance) — v66.
        orderKind,
        platformId: platform || null,
        type: orderKind === 'service' ? type : null,
        qualityId: qualityTier ? qualityTier.id : null,
        provider: orderKind === 'service' ? 'morethanpanel' : null,
        createdAt: new Date().toISOString()
      };
      if (composite) {
        orderDoc.bundleIndex = composite.def.index;
        orderDoc.qualityId = composite.mode === 'auto' ? 'standard' : null;
        if (links && typeof links === 'object') orderDoc.links = { profile: String(links.profile || ''), content: String(links.content || '') };
        if (composite.mode === 'auto') { orderDoc.composite = true; orderDoc.items = composite.items; orderDoc.provider = 'morethanpanel'; }
        else { orderDoc.composite = false; orderDoc.manualReason = composite.manualReason; orderDoc.debugReason = 'À traiter à la main : ' + composite.manualReason; }
      }
      tx.set(orderRef, orderDoc);
      tx.set(lockRef, { uid, orderId: orderRef.id, at: new Date().toISOString() });
      tx.set(db.collection(EVENTS_COL).doc(), { orderId: orderRef.id, uid, at: new Date().toISOString(), kind: 'created', from: '', to: 'pending', amount: chargePrice, note: 'Commande enregistrée et débitée.' });
      tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({
        uid, type: 'order_purchase', amount: -chargePrice, balanceAfter: newBalance,
        description: `Commande ${platformName || platform || ''} — ${service || ''}`.trim(), relatedId: orderRef.id
      }));

      // Revenu direct pour CoeurnohBoost : il n'y a pas de "vendeur" tiers
      // ici (le service est fourni par la plateforme elle-meme, achetee en
      // gros chez le fournisseur MTP en dehors de ce portefeuille), donc le
      // prix entier paye par le client est credite au solde admin.
      if (uid !== ADMIN_UID && adminSnap && adminSnap.exists) {
        const adminBalance = adminSnap.data().balance || 0;
        const newAdminBalance = Math.round((adminBalance + chargePrice) * 100) / 100;
        tx.update(adminRef, { balance: newAdminBalance });
        tx.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({
          uid: ADMIN_UID, type: 'order_income', amount: chargePrice, balanceAfter: newAdminBalance,
          description: `Commande ${platformName || platform || ''} — ${service || ''}`.trim(), relatedId: orderRef.id
        }));
      }
    });
  } catch (e) {
    if (e.message === 'DOUBLON') {
      console.log(`[place-smm-order] Doublon ignore (meme commande deja enregistree) : ${e.orderId}`);
      return res.status(200).json({ success: true, duplicate: true, newBalance: Math.round((e.balance || 0) * 100) / 100, orderId: e.orderId, message: 'Cette commande vient déjà d’être envoyée : tu n’as pas été débité une deuxième fois.' });
    }
    if (e.message === 'SOLDE_INSUFFISANT') {
      return res.status(200).json({ success: false, error: 'Solde insuffisant.' });
    }
    console.error('[place-smm-order] Erreur transaction :', e.message);
    return res.status(200).json({ success: false, error: 'Erreur lors de la commande. Réessaie.' });
  }

  // 4) Uniquement pour les commandes de service individuel : tentative
  // d'automatisation reelle vers MoreThanPanel (logique inchangee par
  // rapport a avant, juste deplacee ici et executee apres un debit fiable).
  if (orderKind !== 'service') {
    if (!composite || composite.mode !== 'auto') return res.status(200).json({ success: true, newBalance, orderId: orderRef.id, automated: false });
    // Forfait / pack automatique : chaque élément est envoyé au fournisseur ; chaque résultat est enregistré tout de suite.
    const apiKeyC = process.env.MTP_API_KEY;
    const providerCall = async (params, ms) => {
      let response;
      try { response = await fetchWithTimeout(MTP_API_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.assign({ key: apiKeyC }, params)) }, ms || 8000); }
      catch (e) { return { kind: 'network', message: e && e.message }; }
      try { return { kind: 'json', data: await response.json(), status: response.status }; } catch (e) { return { kind: 'unreadable', status: response.status }; }
    };
    const onRefusal = async (it, note) => {
      try { await recordProviderOrderError(db, { platform, type: it.type, quality: 'standard', serviceId: it.serviceId, error: note }); } catch (e) { /* trace facultative */ }
      const qk = quarantineKind(classifyProviderError(note));
      if (qk) {
        const sus = await guard.suspend({ serviceId: it.serviceId, kind: qk, reason: String(note), platform, type: it.type, quality: 'standard' });
        if (sus.created) await adminNotify(qk === 'balance'
          ? { title: 'Commandes suspendues : fonds insuffisants chez le fournisseur', body: 'MoreThanPanel a refusé un élément de forfait (« ' + String(note).slice(0, 120) + ' »). Les nouvelles commandes de services sont suspendues 30 minutes ; les clients touchés sont remboursés.' }
          : { title: 'Service suspendu : ' + (platform || '') + ' / ' + it.type + ' / Standard', body: 'MoreThanPanel a refusé l’ID ' + it.serviceId + ' dans un forfait (« ' + String(note).slice(0, 120) + ' »). Les nouvelles commandes de ce service sont suspendues 1 heure.' });
      }
    };
    try {
      await compositeEngine.dispatch({ orderRef, items: composite.items, call: (p) => providerCall(p, 8000), onRefusal });
      // Coût réel (facultatif) : une seule lecture groupée des éléments envoyés.
      try {
        const cur = (await orderRef.get()).data() || {};
        const sent = (cur.items || []).map((it, i) => ({ it, i })).filter((x) => x.it.state === 'sent' && x.it.mtpOrderId);
        if (sent.length) {
          const sr = await providerCall({ action: 'status', orders: sent.map((x) => x.it.mtpOrderId).join(',') }, 6000);
          if (sr.kind === 'json' && sr.data && typeof sr.data === 'object') {
            const ups = sent.filter((x) => sr.data[x.it.mtpOrderId] && sr.data[x.it.mtpOrderId].charge != null).map((x) => ({ i: x.i, state: 'running', cost: sr.data[x.it.mtpOrderId].charge, currency: sr.data[x.it.mtpOrderId].currency }));
            if (ups.length) await compositeEngine.settleItems(orderRef, ups, {});
          }
        }
      } catch (e) { /* le coût restera inconnu pour l'instant */ }
    } catch (e) {
      await markOrderPendingReview(orderRef, 'Erreur pendant l\'envoi du forfait : ' + e.message + '. Verifier manuellement chez le fournisseur avant tout remboursement.');
      await journal(db, { orderId: orderRef.id, uid, kind: 'review', from: 'pending', to: 'pending_review', note: 'Erreur pendant l’envoi du forfait : à vérifier.' });
      return res.status(200).json({ success: true, newBalance, orderId: orderRef.id, automated: 'unknown' });
    }
    const fin = (await orderRef.get()).data() || {};
    let balNow = newBalance;
    try { const us = await userRef.get(); if (us.exists) balNow = us.data().balance; } catch (e) { /* solde de repli */ }
    const refundedTotal = Math.round((Number(fin.partialRefund) || 0) * 100) / 100;
    if (fin.status === 'refunded') {
      try { await lockRef.delete(); } catch (e) { /* le verrou expire seul */ }
      await journal(db, { orderId: orderRef.id, uid, kind: 'refused', from: 'pending', to: 'refunded', amount: refundedTotal, note: 'Forfait refusé par le fournisseur : remboursé en entier.' });
      return res.status(200).json({ success: true, newBalance: balNow, orderId: orderRef.id, automated: false, refunded: true, message: 'Le fournisseur n’a pas pu réaliser ce forfait. Tu as été remboursé en entier.' });
    }
    if (fin.status === 'pending_review') {
      await journal(db, { orderId: orderRef.id, uid, kind: 'review', from: 'pending', to: 'pending_review', amount: refundedTotal || null, note: 'Forfait : au moins un élément est à vérifier chez le fournisseur.' });
      return res.status(200).json({ success: true, newBalance: balNow, orderId: orderRef.id, automated: 'unknown', partialRefund: refundedTotal || undefined });
    }
    await journal(db, { orderId: orderRef.id, uid, kind: 'sent', from: 'pending', to: fin.status || 'processing', amount: refundedTotal || null, note: 'Forfait envoyé au fournisseur (' + (fin.items || []).filter((x) => x.state === 'sent').length + ' élément(s)).' });
    return res.status(200).json(Object.assign({ success: true, newBalance: balNow, orderId: orderRef.id, automated: true }, refundedTotal > 0 ? { partialRefund: refundedTotal, message: 'Une partie du forfait n’a pas pu être lancée : ' + refundedTotal.toFixed(2) + ' $ t’ont été remboursés. Le reste est en cours.' } : {}));
  }

  // A ce stade, apiKey et mtpServiceId sont deja verifies valides (etape 2ter).
  const apiKey = process.env.MTP_API_KEY;

  try {
    const response = await fetchWithTimeout(MTP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ key: apiKey, action: 'add', service: mtpServiceId, link, quantity: serviceQuantity })
    });

    let data;
    try {
      data = await response.json();
    } catch (parseErr) {
      // Reponse illisible : on ne sait pas si MoreThanPanel a cree la
      // commande ou non. Pas de remboursement automatique (risque de
      // double remboursement) -- on laisse la commande pour verification
      // manuelle par l'admin (voir point 4 en tete de fichier).
      await markOrderPendingReview(orderRef, `Reponse MoreThanPanel illisible apres l'envoi de la commande (HTTP ${response.status}). Verifier manuellement chez le fournisseur avant tout remboursement.`);
      return res.status(200).json({ success: true, newBalance, orderId: orderRef.id, automated: 'unknown' });
    }

    if (data.error) {
      // Refus EXPLICITE de MoreThanPanel (la commande n'a pas ete creee
      // chez le fournisseur) -> remboursement automatique securise.
      const refund = await refundOrderSafely(userRef, orderRef, chargePrice, data.error);
      // Le client peut recommencer tout de suite : le verrou anti-doublon est levé quand la commande est remboursée.
      if (refund.ok) { try { await lockRef.delete(); } catch (e) { /* verrou expire seul */ } }
      await journal(db, { orderId: orderRef.id, uid, kind: 'refused', from: 'pending', to: refund.ok ? 'refunded' : 'pending_review', amount: refund.ok ? chargePrice : null, note: 'Refus du fournisseur : ' + String(data.error).slice(0, 200) });
      // Trace pour l'administrateur (Automatisation > Surveillance) : service introuvable, solde du fournisseur, quantité refusée… Jamais bloquant.
      try { await recordProviderOrderError(db, { platform, type, quality: qualityTier && qualityTier.id, serviceId: mtpServiceId, error: data.error }); } catch (e) { /* trace facultative */ }
      // Quarantaine : un service refusé (« Incorrect service ID ») ou des fonds épuisés chez le fournisseur suspendent les NOUVELLES commandes
      // (1 h pour un ID, 30 min pour les fonds) au lieu de débiter puis rembourser chaque client. L'administrateur est prévenu une seule fois.
      try {
        const qk = quarantineKind(classifyProviderError(data.error));
        if (qk) {
          const sus = await guard.suspend({ serviceId: mtpServiceId, kind: qk, reason: String(data.error), platform, type, quality: qualityTier && qualityTier.id });
          if (sus.created) {
            await adminNotify(qk === 'balance'
              ? { title: 'Commandes suspendues : fonds insuffisants chez le fournisseur', body: 'MoreThanPanel a refusé une commande (« ' + String(data.error).slice(0, 120) + ' »). Les nouvelles commandes de services sont suspendues 30 minutes ; les clients ne sont pas débités. Recharge ton solde MoreThanPanel, puis libère la suspension dans Services > Centre de maintenance si besoin.' }
              : { title: 'Service suspendu : ' + (platform || '') + ' / ' + (type || '') + ' / ' + (qualityTier ? qualityTier.name : ''), body: 'MoreThanPanel a refusé l’ID ' + mtpServiceId + ' (« ' + String(data.error).slice(0, 120) + ' »). Les nouvelles commandes de ce service sont suspendues 1 heure (clients non débités). Le pilote automatique cherche un remplaçant ; tu peux aussi choisir un autre ID dans Services.' });
          }
        }
      } catch (e) { /* alerte facultative */ }
      return res.status(200).json({
        success: true,
        newBalance: refund.ok ? refund.newBalance : newBalance,
        orderId: orderRef.id,
        automated: false,
        refunded: refund.ok,
        message: /active order|same link|wait until|already|in progress/i.test(String(data.error || ''))
          ? 'Une commande est déjà en cours sur ce lien. Attends qu\u2019elle se termine ou utilise un autre lien. Tu as été remboursé.'
          : 'Commande non acceptée par le fournisseur. Tu as été remboursé.'
      });
    }

    // Réponse sans erreur mais sans numéro de commande : on ne sait pas si le fournisseur a pris la commande → vérification manuelle, jamais de remboursement automatique.
    if (!data || data.order == null || String(data.order).trim() === '') {
      await markOrderPendingReview(orderRef, 'Reponse MoreThanPanel sans numero de commande. Verifier manuellement chez le fournisseur avant tout remboursement.');
      await journal(db, { orderId: orderRef.id, uid, kind: 'review', from: 'pending', to: 'pending_review', note: 'Réponse du fournisseur sans numéro de commande.' });
      return res.status(200).json({ success: true, newBalance, orderId: orderRef.id, automated: 'unknown' });
    }

    let mtpCost = null, mtpCurrency = null;
    try {
      const statusResponse = await fetchWithTimeout(MTP_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ key: apiKey, action: 'status', order: data.order })
      }, 6000);
      const statusData = await statusResponse.json();
      if (statusData && statusData.charge) {
        mtpCost = parseFloat(statusData.charge);
        mtpCurrency = statusData.currency || 'USD';
      }
    } catch (e) { /* le cout restera juste inconnu pour l'instant, pas bloquant */ }

    await orderRef.update({
      status: 'processing',
      mtpOrderId: data.order,
      mtpCost, mtpCurrency,
      sentAt: new Date().toISOString()
    });
    await journal(db, { orderId: orderRef.id, uid, kind: 'sent', from: 'pending', to: 'processing', note: 'Envoyée au fournisseur (n° ' + String(data.order).slice(0, 40) + ').' });
    return res.status(200).json({ success: true, newBalance, orderId: orderRef.id, automated: true, mtpOrderId: data.order });
  } catch (e) {
    // Erreur reseau (fetch a echoue, timeout, etc.) : ambigu, on ne sait pas
    // si MoreThanPanel a recu/cree la commande. Pas de remboursement
    // automatique ici non plus -- verification manuelle requise.
    await markOrderPendingReview(orderRef, 'Erreur reseau apres l\'envoi a MoreThanPanel : ' + e.message + '. Verifier manuellement chez le fournisseur avant tout remboursement.');
    await journal(db, { orderId: orderRef.id, uid, kind: 'review', from: 'pending', to: 'pending_review', note: 'Erreur réseau après l’envoi : à vérifier chez le fournisseur.' });
    return res.status(200).json({ success: true, newBalance, orderId: orderRef.id, automated: 'unknown' });
  }
};
