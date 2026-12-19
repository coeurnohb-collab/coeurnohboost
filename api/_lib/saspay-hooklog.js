// Journal des notifications SasPay (webhook) : une fiche par notification dans la collection « saspay_webhook_logs ».
// Sert à répondre à la question « SasPay m'a-t-il bien envoyé quelque chose, et qu'ai-je répondu ? » sans ouvrir les
// journaux de Vercel. Rien de secret n'est écrit (ni signature, ni clé, ni numéro de téléphone, ni corps de la notification).
//
// RÈGLE D'OR : écrire dans ce journal ne doit JAMAIS faire échouer ni ralentir la réponse à SasPay.
// Toutes les fonctions attrapent leurs erreurs et ne dépassent jamais un petit délai.
const crypto = require('crypto');

const COLLECTION = 'saspay_webhook_logs';
const REJECTED_ID = '_rejected';
const WRITE_CAP_MS = 800;

// Même corps = même fiche : les réenvois d'une même notification incrémentent « attempts » au lieu de créer des doublons.
function idFor(rawBody) {
  return 'n_' + crypto.createHash('sha256').update(String(rawBody == null ? '' : rawBody)).digest('hex').slice(0, 28);
}

function capped(promise, ms) {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), ms || WRITE_CAP_MS);
    Promise.resolve(promise).then(() => { clearTimeout(t); resolve(true); }, () => { clearTimeout(t); resolve(false); });
  });
}

function small(v, n) { return typeof v === 'string' ? v.slice(0, n || 120) : ''; }

// Début : enregistre l'arrivée (avant tout traitement). Renvoie une promesse qui dit si l'écriture a réussi.
function begin(db, admin, id, info) {
  try {
    const ref = db.collection(COLLECTION).doc(id);
    const now = new Date().toISOString();
    const inc = admin && admin.firestore && admin.firestore.FieldValue && admin.firestore.FieldValue.increment
      ? admin.firestore.FieldValue.increment(1) : 1;
    return capped(ref.set({
      event: small(info.event, 60), lastAt: now, status: 'received', attempts: inc,
      txRef: small(info.txRef, 80), sig: info.sig || null
    }, { merge: true }));
  } catch (e) { return Promise.resolve(false); }
}

// Fin : résultat du traitement (code HTTP renvoyé, durée, bilan).
function finish(db, id, result) {
  try {
    const r = result || {};
    const doc = {
      lastAt: new Date().toISOString(), status: small(r.status, 20) || 'ok', httpStatus: r.httpStatus || 200,
      ms: Math.max(0, Math.round(r.ms || 0)), note: small(r.note, 200),
      retriesInRequest: r.retries || 0
    };
    if (r.tally) {
      doc.tally = {};
      ['credited', 'already', 'failed', 'pending', 'review', 'skip', 'error', 'deferred', 'total'].forEach((k) => { doc.tally[k] = Number(r.tally[k]) || 0; });
    }
    if (Array.isArray(r.details) && r.details.length) doc.details = r.details.slice(0, 8).map((d) => ({ id: small(d.id, 40), outcome: small(d.outcome, 16) }));
    doc.unresolved = !!r.unresolved;
    return capped(db.collection(COLLECTION).doc(id).set(doc, { merge: true }));
  } catch (e) { return Promise.resolve(false); }
}

// Notification refusée (signature fausse…) : UNE seule fiche, écrasée, et au plus une écriture par minute et par instance,
// pour qu'un inconnu qui frappe à l'adresse ne puisse pas remplir la base.
let lastRejectedWrite = 0;
function reject(db, reason, extra) {
  try {
    const now = Date.now();
    if (now - lastRejectedWrite < 60000) return Promise.resolve(false);
    lastRejectedWrite = now;
    return capped(db.collection(COLLECTION).doc(REJECTED_ID).set(Object.assign({
      lastAt: new Date(now).toISOString(), status: 'rejected', httpStatus: 403, note: small(reason, 120)
    }, extra || {}), { merge: true }));
  } catch (e) { return Promise.resolve(false); }
}
function _resetThrottle() { lastRejectedWrite = 0; }

// Pour l'écran admin : les dernières fiches, les plus récentes d'abord.
async function recent(db, n) {
  const snap = await db.collection(COLLECTION).orderBy('lastAt', 'desc').limit(n || 15).get();
  return snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
}

module.exports = { COLLECTION, REJECTED_ID, idFor, begin, finish, reject, recent, capped, _resetThrottle };
