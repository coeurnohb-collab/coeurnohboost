// api/mtp-balance.js
// Deux usages dans un seul fichier (pour rester dans la limite de 12
// fonctions serverless du plan gratuit Vercel -- fusion de l'ancien
// api/check-mtp-balance.js avec celui-ci) :
//
//   1. Appel du cron quotidien (Authorization: Bearer <CRON_SECRET>) :
//      verifie le solde MoreThanPanel, alerte par WhatsApp/email si trop
//      bas, SURVEILLE les changements du fournisseur (prix, services
//      supprimes, quantites… voir api/_lib/provider-watch.js, meme alerte
//      WhatsApp/email), et nettoie les vieux journaux de notifications.
//   2. Appel admin a la demande (Authorization: Bearer <idToken Firebase>) :
//      renvoie juste le solde actuel, pour l'affichage dans l'espace admin.
//
// Necessite les variables d'environnement Vercel : MTP_API_KEY,
// FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY,
// CRON_SECRET, et (optionnel, pour l'alerte) CALLMEBOT_PHONE,
// CALLMEBOT_APIKEY, RESEND_API_KEY, ALERT_EMAIL.

const admin = require('firebase-admin');
const { fetchTimeout } = require('./_lib/net');
const { createProviderWatch } = require('./_lib/provider-watch');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
    })
  });
}
const db = admin.firestore();

const ADMIN_UID = "8BqWONj07hVZePHe2DrkHWYRjse2";
const SEUIL_ALERTE_USD = 2;

async function fetchMtpBalance() {
  const apiKey = process.env.MTP_API_KEY;
  if (!apiKey) throw new Error('MTP_API_KEY non configurée sur Vercel.');
  const response = await fetchTimeout('https://morethanpanel.com/api/v2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ key: apiKey, action: 'balance' })
  }, 12000);
  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return { balance: parseFloat(data.balance) || 0, currency: data.currency || 'USD' };
}

async function cleanupOldNotifLogs() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const snap = await db.collection('notif_logs').where('createdAt', '<', cutoff).limit(500).get();
  if (snap.empty) return 0;
  const batch = db.batch();
  snap.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
  return snap.size;
}

// Envoi d'une alerte par WhatsApp (CallMeBot) et par e-mail (Resend), selon ce qui est configure sur Vercel.
async function sendAlerts(subject, message) {
  const results = { whatsapp: null, email: null };
  try {
    const cmPhone = process.env.CALLMEBOT_PHONE;
    const cmApiKey = process.env.CALLMEBOT_APIKEY;
    if (cmPhone && cmApiKey) {
      const waUrl = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cmPhone)}&text=${encodeURIComponent(message)}&apikey=${cmApiKey}`;
      const waRes = await fetchTimeout(waUrl, {}, 10000);
      results.whatsapp = { ok: waRes.ok, status: waRes.status };
    } else {
      results.whatsapp = { ok: false, reason: 'CALLMEBOT_PHONE ou CALLMEBOT_APIKEY manquant' };
    }
  } catch (waErr) {
    results.whatsapp = { ok: false, reason: waErr.message };
  }

  try {
    const resendKey = process.env.RESEND_API_KEY;
    const alertEmail = process.env.ALERT_EMAIL;
    if (resendKey && alertEmail) {
      const emailRes = await fetchTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Coeurnoh Universe Alertes <onboarding@resend.dev>',
          to: alertEmail,
          subject,
          html: `<p>${String(message).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>')}</p>`
        })
      }, 10000);
      results.email = { ok: emailRes.ok, status: emailRes.status };
    } else {
      results.email = { ok: false, reason: 'RESEND_API_KEY ou ALERT_EMAIL manquant' };
    }
  } catch (emailErr) {
    results.email = { ok: false, reason: emailErr.message };
  }
  return results;
}

// Surveillance des changements du fournisseur (jamais bloquante : une erreur ici ne change rien au controle du solde).
async function runProviderWatch() {
  try {
    const watch = createProviderWatch({
      db, admin, ADMIN_UID, catalog: require('../catalog-data.js'), fallbackMap: require('./_lib/mtp-service-map'),
      notify: ({ subject, message }) => sendAlerts(subject, message)
    });
    const r = await watch.check({}, 'cron');
    return { ok: true, total: r.checked && r.checked.total, changes: r.checked && r.checked.changes, counts: r.checked && r.checked.counts, missing: r.missingCount };
  } catch (e) {
    console.error('[mtp-balance/cron] Surveillance fournisseur :', e.message);
    return { ok: false, error: e.message };
  }
}

// Pilote automatique (ID introuvables, marges, solde) : mêmes règles que dans l'écran admin. Jamais bloquant.
async function runAutoPilot() {
  try {
    const core = require('./_lib/payments-core');
    if (!core.autoPilot) return { ok: false, error: 'pilote automatique indisponible' };
    const r = await core.autoPilot.run({ reason: 'cron', alert: ({ subject, message }) => sendAlerts(subject, message) });
    return { ok: r.success !== false, ran: !!r.ran, source: r.source, healed: (r.healed || []).length, raised: (r.raised || []).length, manual: (r.manual || []).length, pending: (r.pending || []).length, error: r.error || '' };
  } catch (e) {
    console.error('[mtp-balance/cron] Pilote automatique :', e.message);
    return { ok: false, error: e.message };
  }
}

// Suivi des commandes en cours (terminées / annulées / partielles, remboursements automatiques) : passage quotidien en plus des passages déclenchés par les visites.
async function runOrderSync() {
  try {
    const core = require('./_lib/payments-core');
    if (!core.orderSync) return { ok: false, error: 'suivi des commandes indisponible' };
    const r = await core.orderSync.syncOrders({ force: true, limit: 100 });
    return { ok: r.success !== false, checked: r.checked || 0, completed: r.completed || 0, refunded: r.refunded || 0, partial: r.partial || 0, review: (r.review || 0) + (r.stuck || 0), error: r.error || '' };
  } catch (e) {
    console.error('[mtp-balance/cron] Suivi des commandes :', e.message);
    return { ok: false, error: e.message };
  }
}

async function runDailyCheck(res) {
  try {
    // Chaque étape est indépendante : si le solde ne peut pas être lu, la surveillance et le pilote automatique tournent quand même.
    let balance = null, currency = 'USD', balanceError = '';
    try { ({ balance, currency } = await fetchMtpBalance()); } catch (e) { balanceError = e.message; console.error('[mtp-balance/cron] Solde illisible :', e.message); }
    if (balance !== null) console.log(`[mtp-balance/cron] Solde actuel MTP : ${balance} ${currency}`);

    const logsDeleted = await cleanupOldNotifLogs().catch((e) => {
      console.error('[mtp-balance/cron] Erreur nettoyage notif_logs :', e.message);
      return 0;
    });

    const watch = await runProviderWatch();
    const pilot = await runAutoPilot();
    const orders = await runOrderSync();

    if (balance === null) {
      return res.status(200).json({ balance: null, currency, alertSent: false, reason: 'Solde illisible : ' + balanceError, logsDeleted, watch, pilot, orders });
    }
    if (balance >= SEUIL_ALERTE_USD) {
      return res.status(200).json({ balance, currency, alertSent: false, reason: 'Solde suffisant', logsDeleted, watch, pilot, orders });
    }

    const message = `Coeurnoh Universe : ton solde MoreThanPanel est bas (${balance.toFixed(2)} ${currency}). Recharge-le vite pour éviter que les commandes clients échouent.`;
    const results = await sendAlerts('Solde MoreThanPanel bas', message);

    console.log('[mtp-balance/cron] Alerte envoyée :', JSON.stringify(results));
    return res.status(200).json({ balance, currency, alertSent: true, results, logsDeleted, watch, pilot, orders });
  } catch (err) {
    console.error('[mtp-balance/cron] Exception :', err.message);
    return res.status(500).json({ error: err.message });
  }
}

async function runOnDemandCheck(req, res) {
  const idToken = req.headers['authorization'] ? req.headers['authorization'].replace('Bearer ', '') : null;
  if (!idToken) return res.status(401).json({ error: 'Connexion admin requise.' });
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    if (decoded.uid !== ADMIN_UID) return res.status(403).json({ error: "Accès réservé à l'admin." });
  } catch (e) {
    return res.status(401).json({ error: 'Session invalide.' });
  }
  try {
    const { balance, currency } = await fetchMtpBalance();
    return res.status(200).json({ balance, currency });
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}

// Comparaison à temps constant (évite de deviner le secret par mesure du temps de réponse).
function sameSecret(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && require('crypto').timingSafeEqual(x, y);
}

module.exports = async function handler(req, res) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers['authorization'] || '';
  if (cronSecret && sameSecret(authHeader, `Bearer ${cronSecret}`)) {
    return runDailyCheck(res);
  }
  return runOnDemandCheck(req, res);
};
