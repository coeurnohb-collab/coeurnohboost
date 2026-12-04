'use strict';
/* staff-roles.js — Équipe et rôles : propriétaire, modérateur, support, comptable.

   Tout est décidé et vérifié PAR LE SERVEUR (jamais par la page) : aucune règle Firestore à changer, aucune nouvelle fonction dans api/.
   • Propriétaire (owner) : le compte administrateur de la plateforme. Il n'est pas stocké : c'est l'identifiant ADMIN_UID. Seul lui gère l'équipe.
   • Modérateur : voit les signalements (publications et sites), les traite, et peut mettre un site hors ligne ou le remettre en ligne.
   • Support : lit et répond aux demandes d'aide des sites, retrouve un compte par e-mail (infos limitées, jamais d'argent).
   • Comptable : lecture seule des chiffres (recharges, retraits, commandes) ; ne voit ni numéros de téléphone, ni comptes de paiement, ni identifiants.
   Stockage (collections réservées au serveur) :
     staff/<uid>            { role, email, name, active, addedAt, addedBy }
     staff_audit/<auto>     { at, by, role, action, target, note }     ← journal de toutes les actions de l'équipe
     site_moderation/<uid>  { hidden, by, at, reason, slug }           ← sites mis hors ligne par la modération (l'identifiant est celui du propriétaire du site)
   Ce fichier n'importe ni firebase-admin ni réseau : la base de données et l'annuaire des comptes sont fournis par render-site.js. */

const ROLES = {
  owner: { label: 'Propriétaire', perms: ['*'] },
  moderator: { label: 'Modérateur', perms: ['reports', 'sites_hide'] },
  support: { label: 'Support', perms: ['help', 'user_find'] },
  accountant: { label: 'Comptable', perms: ['finance'] }
};
const STAFF_ROLES = ['moderator', 'support', 'accountant'];   // rôles attribuables (le propriétaire ne s'attribue pas)
const MAX_STAFF = 50;
const CACHE_MS = 60 * 1000;
const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;
const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[A-Za-z]{2,24}$/;
const APP_REPORT_STATUS = ['resolved', 'dismissed'];
const SITE_REPORT_STATUS = ['done', 'dismissed'];

function can(role, perm) {
  const r = ROLES[role];
  return !!(r && (r.perms.indexOf('*') >= 0 || r.perms.indexOf(perm) >= 0));
}
function fail(status, message) { const e = new Error(message); e.status = status; return e; }
function clip(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function isoOrEmpty(v) { const s = String(v || ''); return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s.slice(0, 24) : ''; }
function money(v) { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; }

// db : Firestore (admin) ; auth : fonction () => admin.auth() ; adminUid : identifiant du propriétaire ; deleteField : admin.firestore.FieldValue.delete() ;
// notify(uid, title, body, url) : facultatif.
function createStaff(deps) {
  const db = deps.db, adminUid = deps.adminUid, getAuth = deps.auth, notify = deps.notify;
  const roleCache = new Map();               // uid -> { role, at }
  let hidden = { ids: new Set(), at: 0 };

  async function roleOf(uid) {
    if (!uid) return '';
    if (uid === adminUid) return 'owner';
    const c = roleCache.get(uid);
    if (c && Date.now() - c.at < CACHE_MS) return c.role;
    let role = '';
    try {
      const s = await db.collection('staff').doc(uid).get();
      const d = s.exists ? s.data() : null;
      if (d && d.active !== false && STAFF_ROLES.indexOf(d.role) >= 0) role = d.role;
    } catch (e) { role = ''; }
    roleCache.set(uid, { role, at: Date.now() });
    return role;
  }
  async function canDo(uid, perm) { return can(await roleOf(uid), perm); }
  async function need(uid, perm) {
    const role = await roleOf(uid);
    if (!can(role, perm)) throw fail(403, 'Accès réservé à l’équipe.');
    return role;
  }
  async function audit(by, role, action, target, note) {
    try { await db.collection('staff_audit').add({ at: new Date().toISOString(), by: String(by), role: String(role), action: String(action), target: clip(target, 140), note: clip(note, 200) }); }
    catch (e) { /* le journal ne doit jamais bloquer une action */ }
  }
  // Repère « staffRole » sur le profil de la personne : sert UNIQUEMENT à afficher le bouton « Équipe » dans l'application.
  // Aucun pouvoir n'en découle : chaque action est revérifiée par le serveur dans staff/<uid>.
  async function flag(uid, role) {
    try { await db.collection('users').doc(uid).update({ staffRole: role || deps.deleteField }); } catch (e) { /* profil absent : le bouton apparaîtra au prochain chargement du rôle */ }
  }
  async function tell(uid, title, body, url) { try { if (notify) await notify(uid, title, body, url); } catch (e) { /* secondaire */ } }

  async function me(uid) {
    const role = await roleOf(uid);
    return { role, label: role ? ROLES[role].label : '', perms: role ? (role === 'owner' ? ['*'] : ROLES[role].perms.slice()) : [] };
  }

  // ---- Équipe (propriétaire seulement) ----
  async function list(by) {
    await needOwner(by);
    const s = await db.collection('staff').limit(MAX_STAFF + 5).get();
    const team = s.docs.map((d) => { const x = d.data() || {}; return { uid: d.id, role: x.role, label: (ROLES[x.role] || {}).label || '', email: clip(x.email, 120), name: clip(x.name, 80), active: x.active !== false, addedAt: isoOrEmpty(x.addedAt) }; })
      .filter((x) => STAFF_ROLES.indexOf(x.role) >= 0);
    let log = [];
    try {
      const a = await db.collection('staff_audit').orderBy('at', 'desc').limit(40).get();
      log = a.docs.map((d) => { const x = d.data() || {}; return { at: isoOrEmpty(x.at), by: clip(x.by, 128), role: clip(x.role, 20), action: clip(x.action, 40), target: clip(x.target, 140), note: clip(x.note, 200) }; });
    } catch (e) { log = []; }
    return { team, log, roles: STAFF_ROLES.map((r) => ({ id: r, label: ROLES[r].label, perms: ROLES[r].perms })) };
  }
  async function needOwner(uid) { if ((await roleOf(uid)) !== 'owner') throw fail(403, 'Réservé au propriétaire.'); }

  async function lookupByEmail(email) {
    const e = clip(email, 254).toLowerCase();
    if (!EMAIL_RE.test(e)) throw fail(400, 'Adresse e-mail invalide.');
    try { return await getAuth().getUserByEmail(e); }
    catch (err) { if (err && /user-not-found/.test(String(err.code || err.message))) throw fail(404, 'Aucun compte avec cet e-mail : la personne doit d’abord créer son compte dans l’application.'); throw err; }
  }
  async function invite(by, email, role) {
    await needOwner(by);
    if (STAFF_ROLES.indexOf(role) < 0) throw fail(400, 'Rôle inconnu.');
    const u = await lookupByEmail(email);
    if (u.uid === adminUid) throw fail(400, 'Ce compte est déjà le propriétaire.');
    const all = await db.collection('staff').limit(MAX_STAFF + 1).get();
    const exists = all.docs.some((d) => d.id === u.uid);
    if (!exists && all.size >= MAX_STAFF) throw fail(400, 'Équipe complète (' + MAX_STAFF + ' personnes au maximum).');
    await db.collection('staff').doc(u.uid).set({ role, email: clip(u.email, 120), name: clip(u.displayName, 80), active: true, addedAt: new Date().toISOString(), addedBy: by });
    roleCache.delete(u.uid);
    await flag(u.uid, role);
    await audit(by, 'owner', exists ? 'staff_role_change' : 'staff_invite', u.uid, ROLES[role].label + ' · ' + clip(u.email, 80));
    await tell(u.uid, 'Vous rejoignez l’équipe', 'Votre rôle : ' + ROLES[role].label + '. Ouvrez le menu, rubrique « Équipe ».', '/');
    return { uid: u.uid, role, email: clip(u.email, 120) };
  }
  async function setRole(by, uid, role) {
    await needOwner(by);
    if (!UID_RE.test(String(uid || ''))) throw fail(400, 'Compte invalide.');
    if (STAFF_ROLES.indexOf(role) < 0) throw fail(400, 'Rôle inconnu.');
    const ref = db.collection('staff').doc(uid); const s = await ref.get();
    if (!s.exists) throw fail(404, 'Cette personne ne fait pas partie de l’équipe.');
    await ref.update({ role, active: true });
    roleCache.delete(uid);
    await flag(uid, role);
    await audit(by, 'owner', 'staff_role_change', uid, ROLES[role].label);
    return { uid, role };
  }
  async function remove(by, uid) {
    await needOwner(by);
    if (!UID_RE.test(String(uid || ''))) throw fail(400, 'Compte invalide.');
    await db.collection('staff').doc(uid).delete();
    roleCache.delete(uid);
    await flag(uid, '');
    await audit(by, 'owner', 'staff_remove', uid, '');
    await tell(uid, 'Équipe', 'Vous ne faites plus partie de l’équipe.', '/');
    return { uid };
  }

  // ---- Modération ----
  async function reportsList(by) {
    await need(by, 'reports');
    const out = { app: [], sites: [] };
    try {
      const a = await db.collection('reports').orderBy('createdAt', 'desc').limit(60).get();
      out.app = a.docs.map((d) => { const x = d.data() || {}; return { id: d.id, reason: clip(x.reason, 30), targetId: clip(x.targetId, 128), comment: clip(x.comment, 300), status: clip(x.status || 'pending', 20), createdAt: isoOrEmpty(x.createdAt) }; });
    } catch (e) { out.app = []; }
    try {
      const b = await db.collection('site_reports').orderBy('createdAt', 'desc').limit(60).get();
      const hid = await hiddenIds();
      out.sites = b.docs.map((d) => { const x = d.data() || {}; return { id: d.id, siteId: clip(x.siteId, 128), slug: clip(x.slug, 40), name: clip(x.name, 80), reason: clip(x.reason, 30), note: clip(x.note, 300), status: clip(x.status || 'new', 20), verified: x.verified !== false, hidden: hid.has(String(x.siteId || '')), createdAt: isoOrEmpty(x.createdAt) }; });
    } catch (e) { out.sites = []; }
    return out;
  }
  async function reportResolve(by, kind, id, status) {
    const role = await need(by, 'reports');
    if (!UID_RE.test(String(id || ''))) throw fail(400, 'Signalement invalide.');
    const isSite = kind === 'site';
    if (!isSite && kind !== 'app') throw fail(400, 'Type de signalement inconnu.');
    if ((isSite ? SITE_REPORT_STATUS : APP_REPORT_STATUS).indexOf(status) < 0) throw fail(400, 'État inconnu.');
    const ref = db.collection(isSite ? 'site_reports' : 'reports').doc(id); const s = await ref.get();
    if (!s.exists) throw fail(404, 'Signalement introuvable.');
    await ref.update({ status, handledBy: by, handledAt: new Date().toISOString() });
    await audit(by, role, 'report_' + status, (isSite ? 'site:' : 'app:') + id, '');
    return { id, status };
  }
  async function refreshHidden(force) {
    if (!force && Date.now() - hidden.at < CACHE_MS) return;
    try {
      const s = await db.collection('site_moderation').limit(1000).get();
      const ids = new Set(); s.docs.forEach((d) => { const x = d.data() || {}; if (x.hidden === true) ids.add(d.id); });
      hidden = { ids, at: Date.now() };
    } catch (e) { hidden = { ids: hidden.ids, at: Date.now() - CACHE_MS + 10000 }; }   // on garde la liste connue et on réessaie dans 10 s
  }
  async function hiddenIds() { await refreshHidden(); return hidden.ids; }
  function isHidden(id) { return !!id && hidden.ids.has(String(id)); }
  async function siteHide(by, siteId, hide, reason) {
    const role = await need(by, 'sites_hide');
    if (!UID_RE.test(String(siteId || ''))) throw fail(400, 'Site invalide.');
    if (siteId === adminUid) throw fail(403, 'Le site du propriétaire ne peut pas être mis hors ligne.');
    const s = await db.collection('mini_sites').doc(siteId).get();
    if (!s.exists) throw fail(404, 'Site introuvable.');
    const d = s.data() || {};
    if (hide) await db.collection('site_moderation').doc(siteId).set({ hidden: true, by, at: new Date().toISOString(), reason: clip(reason, 200), slug: clip(d.slug, 40) });
    else await db.collection('site_moderation').doc(siteId).delete();
    await refreshHidden(true);
    await audit(by, role, hide ? 'site_hide' : 'site_show', siteId, clip(d.slug, 40) + (reason ? ' · ' + clip(reason, 120) : ''));
    if (hide) await tell(siteId, 'Votre site est hors ligne', 'Notre équipe a mis votre site hors ligne après un signalement. Écrivez au support depuis « Créer ton site » pour en parler.', '/');
    return { siteId, hidden: !!hide };
  }

  // ---- Support ----
  async function userFind(by, email) {
    const role = await need(by, 'user_find');
    const u = await lookupByEmail(email);
    let site = null;
    try {
      const s = await db.collection('mini_sites').doc(u.uid).get();
      if (s.exists) { const d = s.data() || {}; site = { slug: clip(d.slug, 40), status: clip(d.status, 20), name: clip(d.businessName, 80), hidden: (await hiddenIds()).has(u.uid) }; }
    } catch (e) { site = null; }
    await audit(by, role, 'user_find', u.uid, '');
    return { uid: u.uid, email: clip(u.email, 120), name: clip(u.displayName, 80), createdAt: clip(u.metadata && u.metadata.creationTime, 40), lastSignIn: clip(u.metadata && u.metadata.lastSignInTime, 40), disabled: !!u.disabled, siteId: site ? u.uid : '', site };
  }

  // ---- Comptabilité (lecture seule, sans données personnelles) ----
  async function finance(by, days) {
    const role = await need(by, 'finance');
    const n = Math.min(90, Math.max(1, Math.floor(Number(days)) || 30));
    const since = new Date(Date.now() - n * 86400000).toISOString();
    const sum = (rows, amountKey, statusKey) => {
      const groups = {}; let count = 0;
      rows.forEach((r) => { const st = clip(r[statusKey] || 'inconnu', 30); const b = groups[st] || (groups[st] = { count: 0, usd: 0 }); b.count++; b.usd = money(b.usd + money(r[amountKey])); count++; });
      return { count, byStatus: groups };
    };
    const read = async (col, limit) => { try { const s = await db.collection(col).where('createdAt', '>=', since).limit(limit).get(); return s.docs.map((d) => Object.assign({ _id: d.id }, d.data() || {})); } catch (e) { return []; } };
    const [dep, wd, ord] = await Promise.all([read('topup_requests', 1500), read('withdrawal_requests', 1500), read('orders', 1500)]);
    const recent = (rows, pick) => rows.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 40).map(pick);
    await audit(by, role, 'finance_view', 'jours:' + n, '');
    return {
      days: n, since,
      deposits: sum(dep, 'amountUSD', 'status'), withdrawals: sum(wd, 'amountUSD', 'status'), orders: sum(ord, 'price', 'status'),
      recentDeposits: recent(dep, (r) => ({ id: r._id, amountUSD: money(r.amountUSD), method: clip(r.method, 20), status: clip(r.status, 30), country: clip(r.country, 40), createdAt: isoOrEmpty(r.createdAt) })),
      recentWithdrawals: recent(wd, (r) => ({ id: r._id, amountUSD: money(r.amountUSD), netUSD: r.netUSD == null ? null : money(r.netUSD), feeUSD: r.feeUSD == null ? null : money(r.feeUSD), method: clip(r.method, 20), status: clip(r.status, 30), createdAt: isoOrEmpty(r.createdAt) }))
    };
  }

  return { roleOf, canDo, need, me, list, invite, setRole, remove, reportsList, reportResolve, siteHide, userFind, finance, refreshHidden, isHidden, audit };
}

module.exports = { ROLES, STAFF_ROLES, can, createStaff };
