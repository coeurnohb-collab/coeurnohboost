// api/_lib/online-now.js
// « Qui est en ligne ? » — compteur et liste, calculés par le SERVEUR à partir de la collection « presence ».
//
// Comment ça marche : chaque téléphone ouvert (application visible) écrit un battement « lastActiveAt » toutes les 2 minutes
// dans presence/{uid}. Une personne est « en ligne » si son dernier battement date de moins de 5 minutes.
// Pourquoi côté serveur : le serveur lit sans dépendre des règles Firestore, compte avec une requête d'AGRÉGATION
// (1 lecture facturée par 1 000 personnes comptées, au lieu d'une par personne) et garde le résultat 20 secondes en mémoire :
// même avec beaucoup de monde, le coût de lecture reste minuscule.
// Confidentialité : le public (personnes connectées) ne reçoit que des NOMBRES. La liste nominative n'est donnée qu'à l'admin.
// Limite honnête : seules les personnes connectées à un compte sont comptées (un visiteur sans compte n'écrit rien).
'use strict';

const WINDOW_MS = 5 * 60 * 1000; // « en ligne » = battement de moins de 5 minutes
const CACHE_MS = 20 * 1000;
const MAX_LIST = 100;
let cache = { at: 0, val: null };

const isoAgo = (now, ms) => new Date(now - ms).toISOString();

async function countSince(db, iso) {
  const q = db.collection('presence').where('lastActiveAt', '>', iso);
  if (typeof q.count === 'function') {
    const s = await q.count().get();
    return Number(s.data().count) || 0;
  }
  const s = await q.get(); // ancienne bibliothèque : on lit (moins économique mais correct)
  return s.size || (s.docs ? s.docs.length : 0);
}

// Nombres seulement (sans nom) : en ligne maintenant, dans la dernière heure, dans les dernières 24 h.
async function onlineCounts({ db, now = Date.now(), fresh = false }) {
  if (!fresh && cache.val && now - cache.at >= 0 && now - cache.at < CACHE_MS) return cache.val;
  const [online, lastHour, last24h] = await Promise.all([
    countSince(db, isoAgo(now, WINDOW_MS)),
    countSince(db, isoAgo(now, 3600000)),
    countSince(db, isoAgo(now, 86400000))
  ]);
  const val = { online, lastHour, last24h, windowMin: WINDOW_MS / 60000, at: new Date(now).toISOString() };
  cache = { at: now, val };
  return val;
}

// Liste nominative (ADMIN uniquement) : les plus récemment actifs d'abord.
async function onlineUsers({ db, now = Date.now(), limit = MAX_LIST }) {
  const snap = await db.collection('presence')
    .where('lastActiveAt', '>', isoAgo(now, WINDOW_MS))
    .orderBy('lastActiveAt', 'desc')
    .limit(Math.min(MAX_LIST, Math.max(1, limit))).get();
  const docs = snap.docs || [];
  const users = await Promise.all(docs.map((d) => db.collection('users').doc(d.id).get().catch(() => null)));
  return docs.map((d, i) => {
    const u = users[i] && users[i].exists ? (users[i].data() || {}) : {};
    return {
      uid: d.id,
      name: String(u.name || u.username || '').slice(0, 80),
      email: String(u.email || '').slice(0, 120),
      country: u.country || null,
      lastActiveAt: (d.data() || {}).lastActiveAt || null
    };
  });
}

function _resetCache() { cache = { at: 0, val: null }; }

// « Je quitte l'application » : le téléphone prévient le serveur quand l'application se ferme ou passe en arrière-plan,
// pour que la personne disparaisse tout de suite du compteur (au lieu d'attendre 5 minutes).
// On recule « lastActiveAt » juste en dehors de la fenêtre « en ligne » et on garde la vraie heure dans « lastSeenAt »
// (les écrans « Vu il y a… » lisent lastSeenAt en priorité : l'heure affichée reste exacte).
// Ne touche QUE le document de la personne qui appelle ; ne crée rien si elle n'a pas de battement récent.
const offlineAt = new Map(); // anti-répétition : un appel par personne toutes les 15 s (mémoire de l'instance)
async function markOffline({ db, uid, now = Date.now() }) {
  if (!uid) return { ok: false, changed: false };
  const last = offlineAt.get(uid) || 0;
  if (now - last < 15000) return { ok: true, changed: false, throttled: true };
  offlineAt.set(uid, now);
  if (offlineAt.size > 2000) { for (const [k, t] of offlineAt) { if (now - t > 60000) offlineAt.delete(k); } }
  const ref = db.collection('presence').doc(uid);
  const snap = await ref.get();
  const cur = snap && snap.exists ? ((snap.data() || {}).lastActiveAt || null) : null;
  const past = new Date(now - WINDOW_MS - 1000).toISOString();
  if (!cur || cur <= past) return { ok: true, changed: false };
  await ref.set({ lastActiveAt: past, lastSeenAt: cur }, { merge: true });
  _resetCache();
  return { ok: true, changed: true };
}
function _resetOffline() { offlineAt.clear(); }

module.exports = { onlineCounts, onlineUsers, markOffline, WINDOW_MS, CACHE_MS, _resetCache, _resetOffline };
