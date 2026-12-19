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
//
// LISTE POUR LES MEMBRES (onlineMembers) : une personne connectée peut ouvrir « N membres en ligne » et voir QUI est là.
//  - Seules les informations déjà PUBLIQUES du profil sont données (public_profiles : nom, photo, badge, @pseudo).
//    Jamais d'e-mail, de téléphone, de pays, ni d'identifiant privé.
//  - Chacun peut se rendre discret : le SERVEUR note presence_hidden/{uid} (setHidden). On n'écrit PAS ce choix dans
//    presence/{uid}, car le téléphone réécrit ce document en entier toutes les 2 minutes (le choix serait effacé). Il reste
//    compté dans le nombre, mais son nom n'apparaît pas dans la liste (« N autres membres »).
//  - Un membre sans profil public (sans nom) n'est pas listé non plus : il est compté dans « autres ».
//  - La réponse complète est gardée 20 s en mémoire, partagée entre tous : le coût de lecture reste minuscule.
'use strict';

const WINDOW_MS = 5 * 60 * 1000; // « en ligne » = battement de moins de 5 minutes
const CACHE_MS = 20 * 1000;
const MAX_LIST = 100;
const MAX_MEMBERS = 60;   // personnes affichées dans la liste publique
const SCAN_LIMIT = 150;   // battements lus pour remplir la liste (laisse de la place aux discrets)
let cache = { at: 0, val: null };
let membersCache = { at: 0, val: null };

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

function _resetCache() { cache = { at: 0, val: null }; membersCache = { at: 0, val: null }; }

const cleanName = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
function safePhoto(v) {
  if (typeof v !== 'string' || v.length > 600) return '';
  try { const u = new URL(v); return u.protocol === 'https:' && u.hostname ? v : ''; } catch (e) { return ''; }
}

// Lit des documents par lots (getAll si disponible : 1 aller-retour au lieu d'un par personne).
async function getMany(db, col, ids) {
  if (!ids.length) return [];
  if (typeof db.getAll === 'function') {
    try { return await db.getAll(...ids.map((id) => db.collection(col).doc(id))); } catch (e) { /* repli ci-dessous */ }
  }
  return Promise.all(ids.map((id) => db.collection(col).doc(id).get().catch(() => null)));
}

// Liste PUBLIQUE des membres en ligne (voir l'en-tête du fichier). `uid` = la personne qui regarde (elle n'est pas listée).
async function onlineMembers({ db, uid, now = Date.now(), fresh = false }) {
  let base;
  if (!fresh && membersCache.val && now - membersCache.at >= 0 && now - membersCache.at < CACHE_MS) {
    base = membersCache.val;
  } else {
    const snap = await db.collection('presence')
      .where('lastActiveAt', '>', isoAgo(now, WINDOW_MS))
      .orderBy('lastActiveAt', 'desc')
      .limit(SCAN_LIMIT).get();
    const docs = snap.docs || [];
    const ids = docs.map((d) => d.id);
    const [hid, profAll] = await Promise.all([getMany(db, 'presence_hidden', ids), getMany(db, 'public_profiles', ids)]);
    const open = [];
    const profs = [];
    let hiddenIds = 0;
    docs.forEach((d, i) => {
      if (hid[i] && hid[i].exists && (hid[i].data() || {}).hidden === true) { hiddenIds += 1; return; }
      open.push(d); profs.push(profAll[i]);
    });
    const members = [];
    let unnamed = 0;
    open.forEach((d, i) => {
      const pd = profs[i] && profs[i].exists ? (profs[i].data() || {}) : null;
      const name = pd ? cleanName(pd.name || pd.username, 60) : '';
      if (!name) { unnamed += 1; return; }
      members.push({
        uid: d.id,
        name,
        username: cleanName(pd.username, 40),
        photoURL: safePhoto(pd.photoURL),
        verified: pd.verified === true || pd.verified === 'true',
        lastActiveAt: (d.data() || {}).lastActiveAt || null
      });
    });
    const counts = await onlineCounts({ db, now });
    base = { members, hiddenIds, unnamed, total: counts.online, scanned: docs.length };
    membersCache = { at: now, val: base };
  }
  const mine = uid ? await db.collection('presence_hidden').doc(uid).get().catch(() => null) : null;
  const selfHidden = !!(mine && mine.exists && (mine.data() || {}).hidden === true);
  const list = base.members.filter((m) => m.uid !== uid);
  const shown = list.slice(0, MAX_MEMBERS);
  const selfListed = list.length !== base.members.length;
  const othersCount = Math.max(0, base.total - shown.length - (selfListed || selfHidden ? 1 : 0));
  return {
    total: base.total,
    members: shown,
    othersCount,
    selfHidden,
    windowMin: WINDOW_MS / 60000,
    at: new Date(now).toISOString()
  };
}

// « Rester discret » : le SERVEUR note presence_hidden/{uid} (supprimé quand la personne redevient visible).
// Ce document n'est jamais écrit par le téléphone (il ne peut donc ni être effacé par un battement, ni refusé par les règles).
async function setHidden({ db, uid, hidden }) {
  if (!uid) return { ok: false };
  const flag = hidden === true || hidden === 'true' || hidden === 1;
  const ref = db.collection('presence_hidden').doc(uid);
  if (flag) await ref.set({ hidden: true, at: new Date().toISOString() });
  else await ref.delete();
  _resetCache();
  return { ok: true, hidden: flag };
}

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

module.exports = { onlineCounts, onlineUsers, onlineMembers, setHidden, markOffline, WINDOW_MS, CACHE_MS, MAX_MEMBERS, _resetCache, _resetOffline };
