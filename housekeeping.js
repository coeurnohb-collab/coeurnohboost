// api/_lib/housekeeping.js
// MÉNAGE AUTOMATIQUE : petites tâches utiles lancées par la tâche quotidienne déjà existante
// (api/run-scheduled-broadcasts.js). Aucune nouvelle fonction Vercel, aucune nouvelle tâche planifiée.
//
// 1) Rappel de fin d'abonnement : 3 jours avant la fin d'un site Premium ou d'un Business Pro,
//    la personne reçoit une notification (et une alerte sur son téléphone). Un seul rappel par échéance :
//    si elle prolonge, la date change et un nouveau rappel pourra partir plus tard.
// 2) Résumé pour l'administrateur : s'il y a des retraits ou des recharges « à vérifier » qui attendent
//    depuis plus de 24 h, une seule notification (au plus une toutes les 20 h).
// 3) Santé et réparation de chaque service du menu (api/_lib/service-care.js) : rappels de la veille (rendez-vous, billets),
//    factures impayées, fin de domaine, vieilles offres ou annonces, vieilles demandes de professionnel fermées ; et un résumé
//    pour l'administrateur de ce qui attend sa décision. Réglages : app_config/service_care { enabled, repairs }.
//
// RÈGLES : ne modifie JAMAIS un solde, ne crédite rien, ne supprime rien. Chaque tâche est isolée :
// si l'une échoue, les autres continuent. Peu de lectures (au plus ~600 par jour).

const DAY = 86400000;
const LEAD_DAYS = 3;
const MAX_REMINDERS = 200;
const DIGEST_EVERY_MS = 20 * 3600 * 1000;
const WAIT_MS = 24 * 3600 * 1000;

const KINDS = [
  { col: 'mini_sites', flag: 'premium', until: 'premiumUntil', label: 'site Premium' },
  { col: 'businesses', flag: 'pro', until: 'proUntil', label: 'Business Pro' }
];

function frDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

// Une seule ligne par date de fin : pur, facile à tester.
function reminderText(kind, untilIso) {
  const d = frDate(untilIso);
  return {
    title: kind.label === 'site Premium' ? 'Ton site Premium se termine bientôt' : 'Ton Business Pro se termine bientôt',
    body: 'Ton ' + kind.label + ' est valable jusqu\'au ' + d + '. Tu peux le prolonger quand tu veux : la durée restante est conservée.'
  };
}

async function expiryReminders({ db, push, now = Date.now(), adminUid, leadDays = LEAD_DAYS, max = MAX_REMINDERS }) {
  const from = new Date(now).toISOString();
  const to = new Date(now + leadDays * DAY).toISOString();
  const out = { checked: 0, reminded: 0, skipped: 0, errors: 0 };
  for (const kind of KINDS) {
    if (out.reminded >= max) break;
    let snap;
    try {
      // Deux bornes sur le MÊME champ : aucun index composé à créer.
      snap = await db.collection(kind.col).where(kind.until, '>', from).where(kind.until, '<=', to).limit(max).get();
    } catch (e) { out.errors++; console.error('[housekeeping] lecture ' + kind.col + ' :', e.message); continue; }
    for (const doc of snap.docs) {
      if (out.reminded >= max) break;
      out.checked++;
      const data = doc.data() || {};
      const until = String(data[kind.until] || '');
      if (!data[kind.flag] || !until || data.expiryReminded === until || doc.id === adminUid) { out.skipped++; continue; }
      try {
        const txt = reminderText(kind, until);
        await db.collection('notifications').add({
          uid: doc.id, title: txt.title, body: txt.body, type: 'subscription_expiring',
          url: '/?openTab=notifs', read: false, createdAt: new Date(now).toISOString()
        });
        // On note le rappel AVANT l'alerte téléphone : même en cas de souci, jamais deux rappels pour la même échéance.
        await doc.ref.update({ expiryReminded: until });
        if (push) await push(doc.id, txt.title, txt.body, '/?openTab=notifs', { category: 'activity' });
        out.reminded++;
      } catch (e) { out.errors++; console.error('[housekeeping] rappel ' + doc.id + ' :', e.message); }
    }
  }
  return out;
}

async function adminDigest({ db, push, adminUid, now = Date.now() }) {
  const stateRef = db.collection('app_config').doc('admin_digest');
  const st = await stateRef.get();
  const last = (st.exists && st.data() && Number(st.data().lastAt)) || 0;
  if (now - last < DIGEST_EVERY_MS) return { sent: false, reason: 'déjà envoyé récemment' };

  const cut = new Date(now - WAIT_MS).toISOString();
  const old = (d) => String((d.data() || {}).createdAt || '9999') < cut;
  const [wd, tu] = await Promise.all([
    db.collection('withdrawal_requests').where('status', '==', 'pending').limit(200).get(),
    db.collection('topup_requests').where('status', '==', 'pending_admin_review').limit(200).get()
  ]);
  const nWd = wd.docs.filter(old).length;
  const nTu = tu.docs.filter(old).length;
  if (!nWd && !nTu) return { sent: false, reason: 'rien en attente depuis plus de 24 h', withdrawals: 0, topups: 0 };

  const parts = [];
  if (nWd) parts.push(nWd + (nWd > 1 ? ' retraits' : ' retrait'));
  if (nTu) parts.push(nTu + (nTu > 1 ? ' recharges à vérifier' : ' recharge à vérifier'));
  const title = 'Demandes en attente';
  const body = parts.join(' et ') + (nWd + nTu > 1 ? ' attendent' : ' attend') + ' depuis plus de 24 h.';
  await db.collection('notifications').add({
    uid: adminUid, title, body, type: 'admin', url: '/admin.html', read: false, createdAt: new Date(now).toISOString()
  });
  await stateRef.set({ lastAt: now, withdrawals: nWd, topups: nTu, updatedAt: new Date(now).toISOString() });
  if (push) await push(adminUid, title, body, '/admin.html', { category: 'admin' });
  return { sent: true, withdrawals: nWd, topups: nTu };
}

async function runHousekeeping({ db, push, adminUid, now = Date.now(), deadline }) {
  const result = {};
  try { result.reminders = await expiryReminders({ db, push, adminUid, now }); }
  catch (e) { result.reminders = { error: e.message }; console.error('[housekeeping] rappels :', e.message); }
  try { result.digest = await adminDigest({ db, push, adminUid, now }); }
  catch (e) { result.digest = { error: e.message }; console.error('[housekeeping] résumé admin :', e.message); }
  try {
    const { createServiceCare } = require('./service-care');
    const r = await createServiceCare({ db, ADMIN_UID: adminUid, push, now: () => now }).run({ deadline });
    result.services = r.skipped ? r : { fixed: r.totals.fixed, notified: r.totals.notified, writes: r.totals.writes, digest: r.digest.sent };
  } catch (e) { result.services = { error: e.message }; console.error('[housekeeping] santé des services :', e.message); }
  return result;
}

module.exports = { runHousekeeping, expiryReminders, adminDigest, reminderText, LEAD_DAYS };
