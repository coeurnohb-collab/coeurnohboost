'use strict';
/* staff-roles.js — Équipe et rôles : propriétaire + 12 rôles d'équipe, avec droits précis, durée, suspension et journal.

   Tout est décidé et vérifié PAR LE SERVEUR (jamais par la page) : aucune règle Firestore à changer, aucune nouvelle fonction dans api/.
   • Propriétaire (owner) : le compte administrateur de la plateforme. Il n'est pas stocké : c'est l'identifiant ADMIN_UID. Seul lui gère l'équipe.
   • 12 rôles d'équipe (voir ROLES) : chacun reçoit une liste de DROITS (voir PERMS). Le propriétaire peut en plus donner des droits en plus à une
     personne précise (« extra »), fixer une durée (7, 30, 90, 365 jours ou sans fin), suspendre et réactiver, et écrire une note privée.
   • Aucun rôle ne peut gérer l'équipe ni changer des droits : cela reste réservé au propriétaire.
   • Jamais d'argent ni de coordonnées personnelles hors des droits « finance » et « user_find ».
   Stockage (collections réservées au serveur) :
     staff/<uid>            { role, email, name, active, addedAt, addedBy, extra[], expiresAt, note }
     staff_audit/<auto>     { at, by, role, action, target, note }     ← journal de toutes les actions de l'équipe
     site_moderation/<uid>  { hidden, by, at, reason, slug }           ← sites mis hors ligne par la modération (l'identifiant est celui du propriétaire du site)
   Ce fichier n'importe ni firebase-admin ni réseau : la base de données et l'annuaire des comptes sont fournis par render-site.js. */

// Catalogue des droits. « sensitive » : le propriétaire voit un avertissement avant de l'accorder en plus.
const PERMS = [
  { id: 'reports', label: 'Voir les signalements', group: 'Modération' },
  { id: 'reports_flag', label: 'Marquer un signalement « à vérifier »', group: 'Modération' },
  { id: 'reports_resolve', label: 'Traiter ou rejeter un signalement', group: 'Modération' },
  { id: 'sites_view', label: 'Voir la liste des sites', group: 'Sites' },
  { id: 'sites_hide', label: 'Mettre un site hors ligne ou le remettre en ligne', group: 'Sites' },
  { id: 'help_read', label: 'Lire les messages « Aide pour mon site »', group: 'Aide' },
  { id: 'help', label: 'Répondre aux messages d’aide', group: 'Aide' },
  { id: 'user_find', label: 'Retrouver un compte par e-mail', group: 'Comptes', sensitive: true },
  { id: 'books_view', label: 'Voir la liste des livres', group: 'Livres' },
  { id: 'books_seo', label: 'Cacher ou montrer un livre dans les moteurs de recherche', group: 'Livres' },
  { id: 'stats', label: 'Voir les chiffres généraux (sans argent)', group: 'Chiffres' },
  { id: 'finance', label: 'Voir les recharges, retraits et commandes (argent)', group: 'Chiffres', sensitive: true },
  { id: 'audit', label: 'Lire le journal des actions de l’équipe', group: 'Contrôle', sensitive: true }
];
const PERM_IDS = PERMS.map((p) => p.id);
// Un droit en entraîne un autre : on ne peut pas répondre sans lire, ni traiter un signalement sans le voir.
const IMPLIES = { help: ['help_read'], reports_resolve: ['reports'], reports_flag: ['reports'], sites_hide: ['sites_view'], books_seo: ['books_view'] };
function expand(list) {
  const out = [];
  (list || []).forEach((p) => { [p].concat(IMPLIES[p] || []).forEach((q) => { if (out.indexOf(q) < 0) out.push(q); }); });
  return out;
}
function role(label, desc, perms) { return { label, desc, perms: expand(perms) }; }

const ROLES = {
  owner: { label: 'Propriétaire', desc: 'Toi seul. Tu gères l’équipe et tu gardes tous les accès.', perms: ['*'] },
  deputy: role('Adjoint', 'Tout sauf l’argent et la gestion de l’équipe : signalements, sites, messages, comptes, livres, chiffres et journal.', ['reports_resolve', 'reports_flag', 'sites_hide', 'help', 'user_find', 'books_seo', 'stats', 'audit']),
  moderator: role('Modérateur', 'Voit les signalements (publications et sites), les traite, et peut mettre un site hors ligne ou le remettre en ligne.', ['reports_resolve', 'reports_flag', 'sites_hide']),
  moderator_jr: role('Modérateur junior', 'Voit les signalements et les marque « à vérifier » pour un modérateur. Ne peut ni les traiter ni mettre un site hors ligne.', ['reports_flag', 'sites_view']),
  site_manager: role('Responsable des sites', 'Suit les sites : liste, signalements, messages d’aide en lecture, et peut mettre un site hors ligne ou en ligne.', ['sites_hide', 'reports_flag', 'help_read']),
  support: role('Support', 'Lit et répond aux messages « Aide pour mon site », retrouve un compte par e-mail. Ne voit jamais d’argent.', ['help', 'user_find']),
  support_lead: role('Responsable support', 'Comme le Support, et voit aussi les sites, les signalements et les chiffres généraux pour mieux aider.', ['help', 'user_find', 'sites_view', 'reports', 'stats']),
  community: role('Community manager', 'Répond aux messages d’aide, voit les signalements et les sites, et marque ce qui doit être vérifié.', ['help', 'reports_flag', 'sites_view']),
  accountant: role('Comptable', 'Lecture seule des chiffres : recharges, retraits, commandes. Ne voit ni téléphone, ni compte de paiement.', ['finance']),
  analyst: role('Analyste', 'Lit les chiffres généraux (nombre de comptes, de sites, de livres), sans argent ni données personnelles.', ['stats', 'sites_view', 'books_view']),
  auditor: role('Auditeur', 'Contrôle sans rien modifier : journal des actions, signalements, sites, messages et chiffres généraux.', ['audit', 'reports', 'sites_view', 'help_read', 'stats']),
  content_manager: role('Responsable du contenu', 'Suit les livres et peut les cacher ou les montrer dans les moteurs de recherche ; voit aussi les sites et les signalements.', ['books_seo', 'sites_view', 'reports_flag']),
  observer: role('Observateur', 'Voit presque tout en lecture seule (signalements, sites, livres, messages, chiffres généraux). Ne peut rien modifier.', ['reports', 'sites_view', 'books_view', 'help_read', 'stats'])
};
const STAFF_ROLES = ['deputy', 'moderator', 'moderator_jr', 'site_manager', 'support', 'support_lead', 'community', 'accountant', 'analyst', 'auditor', 'content_manager', 'observer'];   // rôles attribuables (le propriétaire ne s'attribue pas)
const DAYS_ALLOWED = [0, 7, 30, 90, 365];   // 0 = sans fin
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
// Droits en plus : liste de droits connus (sinon 400) ; ceux que le rôle donne déjà ne sont pas gardés deux fois.
function cleanExtra(v, rolePerms) {
  if (!Array.isArray(v) || v.length > 30) throw fail(400, 'Droits invalides.');
  const out = [];
  v.forEach((p) => {
    p = String(p);
    if (PERM_IDS.indexOf(p) < 0) throw fail(400, 'Droit inconnu.');
    if (rolePerms.indexOf(p) < 0 && out.indexOf(p) < 0) out.push(p);
  });
  return out;
}
function cleanDays(v) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || DAYS_ALLOWED.indexOf(n) < 0) throw fail(400, 'Durée invalide.');
  return n;
}
const inDays = (n) => (n ? new Date(Date.now() + n * 86400000).toISOString() : '');

// db : Firestore (admin) ; auth : fonction () => admin.auth() ; adminUid : identifiant du propriétaire ; deleteField : admin.firestore.FieldValue.delete() ;
// notify(uid, title, body, url) : facultatif.
function createStaff(deps) {
  const db = deps.db, adminUid = deps.adminUid, getAuth = deps.auth, notify = deps.notify;
  const roleCache = new Map();               // uid -> { info, at, expMs }
  const NONE = { role: '', perms: [], extra: [], expiresAt: '', expired: false };
  let hidden = { ids: new Set(), at: 0 };
  let statsCache = { at: 0, data: null };

  function infoFromDoc(d) {
    if (!d || d.active === false || STAFF_ROLES.indexOf(d.role) < 0) return { info: NONE, expMs: 0 };
    const exp = d.expiresAt ? Date.parse(String(d.expiresAt)) : 0;
    if (d.expiresAt && !(exp > Date.now())) return { info: Object.assign({}, NONE, { expired: true, expiresAt: isoOrEmpty(d.expiresAt) }), expMs: 0 };   // date invalide : on ferme (jamais d'accès par erreur)
    const base = ROLES[d.role].perms;
    const extra = (Array.isArray(d.extra) ? d.extra : []).filter((p) => PERM_IDS.indexOf(p) >= 0 && base.indexOf(p) < 0);
    return { info: { role: d.role, perms: expand(base.concat(extra)), extra, expiresAt: d.expiresAt ? isoOrEmpty(d.expiresAt) : '', expired: false }, expMs: exp || 0 };
  }
  async function infoOf(uid) {
    if (!uid) return NONE;
    if (uid === adminUid) return { role: 'owner', perms: ['*'], extra: [], expiresAt: '', expired: false };
    const c = roleCache.get(uid);
    if (c && Date.now() - c.at < CACHE_MS && (!c.expMs || Date.now() < c.expMs)) return c.info;
    let r = { info: NONE, expMs: 0 };
    try {
      const s = await db.collection('staff').doc(uid).get();
      r = infoFromDoc(s.exists ? s.data() : null);
    } catch (e) { r = { info: NONE, expMs: 0 }; }
    roleCache.set(uid, { info: r.info, at: Date.now(), expMs: r.expMs });
    if (r.info.expired) flag(uid, '');   // accès terminé : le bouton « Équipe » disparaît au prochain chargement
    return r.info;
  }
  async function roleOf(uid) { return (await infoOf(uid)).role; }
  async function canDo(uid, perm) { const i = await infoOf(uid); return i.perms.indexOf('*') >= 0 || i.perms.indexOf(perm) >= 0; }
  async function need(uid, perm) {
    const i = await infoOf(uid);
    if (!(i.perms.indexOf('*') >= 0 || i.perms.indexOf(perm) >= 0)) throw fail(403, 'Accès réservé à l’équipe.');
    return i.role;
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
    const i = await infoOf(uid);
    const r = i.role ? ROLES[i.role] : null;
    return { role: i.role, label: r ? r.label : '', desc: r ? r.desc : '', perms: i.role === 'owner' ? ['*'] : i.perms.slice(), extra: i.extra.slice(), expiresAt: i.expiresAt, expired: !!i.expired };
  }
  async function needOwner(uid) { if ((await roleOf(uid)) !== 'owner') throw fail(403, 'Réservé au propriétaire.'); }
  const roleCatalogue = () => STAFF_ROLES.map((r) => ({ id: r, label: ROLES[r].label, desc: ROLES[r].desc, perms: ROLES[r].perms.slice() }));

  // ---- Équipe (propriétaire seulement) ----
  function memberOut(id, x) {
    const i = infoFromDoc(x).info;
    const r = ROLES[x.role] || {};
    return {
      uid: id, role: x.role, label: r.label || '', email: clip(x.email, 120), name: clip(x.name, 80), active: x.active !== false, addedAt: isoOrEmpty(x.addedAt),
      expiresAt: isoOrEmpty(x.expiresAt), expired: !!i.expired, note: clip(x.note, 140), extra: Array.isArray(x.extra) ? x.extra.filter((p) => PERM_IDS.indexOf(p) >= 0) : [],
      perms: x.active === false || i.expired ? [] : i.perms
    };
  }
  async function list(by) {
    await needOwner(by);
    const s = await db.collection('staff').limit(MAX_STAFF + 5).get();
    const team = s.docs.map((d) => memberOut(d.id, d.data() || {})).filter((x) => STAFF_ROLES.indexOf(x.role) >= 0);
    let log = [];
    try {
      const a = await db.collection('staff_audit').orderBy('at', 'desc').limit(25).get();
      log = a.docs.map((d) => { const x = d.data() || {}; return { at: isoOrEmpty(x.at), by: clip(x.by, 128), role: clip(x.role, 20), action: clip(x.action, 40), target: clip(x.target, 140), note: clip(x.note, 200) }; });
    } catch (e) { log = []; }
    return { team, log, roles: roleCatalogue(), perms: PERMS.map((p) => Object.assign({}, p)), days: DAYS_ALLOWED.slice() };
  }

  async function lookupByEmail(email) {
    const e = clip(email, 254).toLowerCase();
    if (!EMAIL_RE.test(e)) throw fail(400, 'Adresse e-mail invalide.');
    try { return await getAuth().getUserByEmail(e); }
    catch (err) { if (err && /user-not-found/.test(String(err.code || err.message))) throw fail(404, 'Aucun compte avec cet e-mail : la personne doit d’abord créer son compte dans l’application.'); throw err; }
  }
  const noteOf = (v) => clip(v, 140);
  // opts (facultatif) : { days, note, extra }
  async function invite(by, email, role, opts) {
    await needOwner(by);
    opts = opts || {};
    if (STAFF_ROLES.indexOf(role) < 0) throw fail(400, 'Rôle inconnu.');
    const days = opts.days === undefined ? 0 : cleanDays(opts.days);
    const extra = opts.extra === undefined ? [] : cleanExtra(opts.extra, ROLES[role].perms);
    const u = await lookupByEmail(email);
    if (u.uid === adminUid) throw fail(400, 'Ce compte est déjà le propriétaire.');
    const all = await db.collection('staff').limit(MAX_STAFF + 1).get();
    const exists = all.docs.some((d) => d.id === u.uid);
    if (!exists && all.size >= MAX_STAFF) throw fail(400, 'Équipe complète (' + MAX_STAFF + ' personnes au maximum).');
    await db.collection('staff').doc(u.uid).set({ role, email: clip(u.email, 120), name: clip(u.displayName, 80), active: true, addedAt: new Date().toISOString(), addedBy: by, extra, expiresAt: inDays(days), note: noteOf(opts.note) });
    roleCache.delete(u.uid);
    await flag(u.uid, role);
    await audit(by, 'owner', exists ? 'staff_role_change' : 'staff_invite', u.uid, ROLES[role].label + ' · ' + clip(u.email, 80) + (days ? ' · ' + days + ' jours' : ''));
    await tell(u.uid, 'Vous rejoignez l’équipe', 'Votre rôle : ' + ROLES[role].label + (days ? ' (pendant ' + days + ' jours)' : '') + '. Ouvrez le menu, rubrique « Équipe ».', '/');
    return { uid: u.uid, role, email: clip(u.email, 120) };
  }
  async function memberRef(uid) {
    if (!UID_RE.test(String(uid || ''))) throw fail(400, 'Compte invalide.');
    const ref = db.collection('staff').doc(uid); const s = await ref.get();
    if (!s.exists) throw fail(404, 'Cette personne ne fait pas partie de l’équipe.');
    return { ref, data: s.data() || {} };
  }
  // Change le rôle et, si fournis, la durée, la note et les droits en plus. L'état « suspendu » ne change pas.
  async function setRole(by, uid, role, opts) {
    await needOwner(by);
    opts = opts || {};
    if (STAFF_ROLES.indexOf(role) < 0) throw fail(400, 'Rôle inconnu.');
    const m = await memberRef(uid);
    const patch = { role };
    if (opts.days !== undefined) patch.expiresAt = inDays(cleanDays(opts.days));
    if (opts.note !== undefined) patch.note = noteOf(opts.note);
    if (opts.extra !== undefined) patch.extra = cleanExtra(opts.extra, ROLES[role].perms);
    await m.ref.update(patch);
    roleCache.delete(uid);
    if (m.data.active !== false) await flag(uid, role);
    await audit(by, 'owner', 'staff_role_change', uid, ROLES[role].label + (patch.extra && patch.extra.length ? ' · +' + patch.extra.length + ' droit(s)' : ''));
    if (m.data.role !== role) await tell(uid, 'Équipe', 'Votre rôle est maintenant : ' + ROLES[role].label + '.', '/');
    return { uid, role };
  }
  // Droits en plus, durée et note, sans changer le rôle.
  async function update(by, uid, opts) {
    await needOwner(by);
    opts = opts || {};
    const m = await memberRef(uid);
    const role = STAFF_ROLES.indexOf(m.data.role) >= 0 ? m.data.role : '';
    if (!role) throw fail(404, 'Cette personne ne fait pas partie de l’équipe.');
    const patch = {};
    if (opts.days !== undefined) patch.expiresAt = inDays(cleanDays(opts.days));
    if (opts.note !== undefined) patch.note = noteOf(opts.note);
    if (opts.extra !== undefined) patch.extra = cleanExtra(opts.extra, ROLES[role].perms);
    if (!Object.keys(patch).length) throw fail(400, 'Rien à modifier.');
    await m.ref.update(patch);
    roleCache.delete(uid);
    if (m.data.active !== false && patch.expiresAt !== undefined) await flag(uid, role);   // une durée rallongée rend le bouton « Équipe » à la personne
    const bits = [];
    if (patch.extra) bits.push('+' + patch.extra.length + ' droit(s)');
    if (patch.expiresAt !== undefined) bits.push(patch.expiresAt ? 'jusqu’au ' + patch.expiresAt.slice(0, 10) : 'sans fin');
    if (patch.note !== undefined) bits.push('note');
    await audit(by, 'owner', 'staff_update', uid, bits.join(' · '));
    return { uid, extra: patch.extra, expiresAt: patch.expiresAt };
  }
  async function setActive(by, uid, active) {
    await needOwner(by);
    const m = await memberRef(uid);
    const on = active === true;
    await m.ref.update({ active: on });
    roleCache.delete(uid);
    await flag(uid, on ? m.data.role : '');
    await audit(by, 'owner', on ? 'staff_reactivate' : 'staff_suspend', uid, ROLES[m.data.role] ? ROLES[m.data.role].label : '');
    await tell(uid, 'Équipe', on ? 'Votre accès à l’équipe est de nouveau actif.' : 'Votre accès à l’équipe est suspendu.', '/');
    return { uid, active: on };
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
      out.app = a.docs.map((d) => { const x = d.data() || {}; return { id: d.id, reason: clip(x.reason, 30), targetId: clip(x.targetId, 128), comment: clip(x.comment, 300), status: clip(x.status || 'pending', 20), flagged: x.flagged === true, flagNote: clip(x.flagNote, 160), createdAt: isoOrEmpty(x.createdAt) }; });
    } catch (e) { out.app = []; }
    try {
      const b = await db.collection('site_reports').orderBy('createdAt', 'desc').limit(60).get();
      const hid = await hiddenIds();
      out.sites = b.docs.map((d) => { const x = d.data() || {}; return { id: d.id, siteId: clip(x.siteId, 128), slug: clip(x.slug, 40), name: clip(x.name, 80), reason: clip(x.reason, 30), note: clip(x.note, 300), status: clip(x.status || 'new', 20), flagged: x.flagged === true, flagNote: clip(x.flagNote, 160), verified: x.verified !== false, hidden: hid.has(String(x.siteId || '')), createdAt: isoOrEmpty(x.createdAt) }; });
    } catch (e) { out.sites = []; }
    return out;
  }
  function reportRef(kind, id) {
    if (!UID_RE.test(String(id || ''))) throw fail(400, 'Signalement invalide.');
    if (kind !== 'site' && kind !== 'app') throw fail(400, 'Type de signalement inconnu.');
    return db.collection(kind === 'site' ? 'site_reports' : 'reports').doc(id);
  }
  async function reportResolve(by, kind, id, status) {
    const role = await need(by, 'reports_resolve');
    const ref = reportRef(kind, id);
    if ((kind === 'site' ? SITE_REPORT_STATUS : APP_REPORT_STATUS).indexOf(status) < 0) throw fail(400, 'État inconnu.');
    const s = await ref.get();
    if (!s.exists) throw fail(404, 'Signalement introuvable.');
    await ref.update({ status, flagged: false, handledBy: by, handledAt: new Date().toISOString() });
    await audit(by, role, 'report_' + status, (kind === 'site' ? 'site:' : 'app:') + id, '');
    return { id, status };
  }
  // « À vérifier » : n'importe quel droit reports_flag peut le poser ; seul reports_resolve peut conclure.
  async function reportFlag(by, kind, id, on, note) {
    const role = await need(by, 'reports_flag');
    const ref = reportRef(kind, id);
    const s = await ref.get();
    if (!s.exists) throw fail(404, 'Signalement introuvable.');
    const set = on === true;
    await ref.update({ flagged: set, flagNote: set ? clip(note, 160) : '', flaggedBy: by, flaggedAt: new Date().toISOString() });
    await audit(by, role, set ? 'report_flag' : 'report_unflag', (kind === 'site' ? 'site:' : 'app:') + id, set ? clip(note, 120) : '');
    return { id, flagged: set };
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

  // ---- Sites (lecture) ----
  async function sitesList(by, opts) {
    await need(by, 'sites_view');
    opts = opts || {};
    const q = clip(opts.q, 60).toLowerCase();
    const onlyHidden = opts.only === 'hidden';
    const s = await db.collection('mini_sites').limit(400).get();
    const hid = await hiddenIds();
    let rows = s.docs.map((d) => { const x = d.data() || {}; return { id: d.id, slug: clip(x.slug, 40), name: clip(x.businessName, 80), status: clip(x.status, 20), type: clip(x.siteType, 30), hidden: hid.has(d.id), owner: d.id === adminUid, updatedAt: isoOrEmpty(x.updatedAt) }; });
    const total = rows.length;
    if (onlyHidden) rows = rows.filter((r) => r.hidden);
    if (q) rows = rows.filter((r) => (r.slug + ' ' + r.name).toLowerCase().indexOf(q) >= 0);
    rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)) || a.name.localeCompare(b.name));
    return { total, found: rows.length, items: rows.slice(0, 100) };
  }

  // ---- Livres ----
  async function booksList(by, opts) {
    await need(by, 'books_view');
    opts = opts || {};
    const q = clip(opts.q, 60).toLowerCase();
    const s = await db.collection('academy_books').limit(400).get();
    let rows = s.docs.map((d) => { const x = d.data() || {}; return { id: d.id, title: clip(x.title, 110), author: clip(x.author, 80), category: clip(x.category, 40), status: clip(x.status, 20), seoHidden: x.seoHidden === true, createdAt: isoOrEmpty(x.createdAt) }; });
    const total = rows.length;
    if (q) rows = rows.filter((r) => (r.title + ' ' + r.author).toLowerCase().indexOf(q) >= 0);
    rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || a.title.localeCompare(b.title));
    return { total, found: rows.length, items: rows.slice(0, 120) };
  }
  async function bookSeo(by, id, hide) {
    const role = await need(by, 'books_seo');
    if (!UID_RE.test(String(id || ''))) throw fail(400, 'Livre invalide.');
    const ref = db.collection('academy_books').doc(id); const s = await ref.get();
    if (!s.exists) throw fail(404, 'Livre introuvable.');
    const d = s.data() || {};
    await ref.update({ seoHidden: hide === true });
    await audit(by, role, hide === true ? 'book_seo_hide' : 'book_seo_show', id, clip(d.title, 100));
    return { id, seoHidden: hide === true };
  }

  // ---- Chiffres généraux (comptes, sites, livres, signalements) : nombres seulement, jamais d'argent ni de personne ----
  async function countOf(q, cap) {
    try {
      if (typeof q.count === 'function') { const s = await q.count().get(); const n = s && s.data ? Number(s.data().count) : NaN; if (Number.isFinite(n)) return { n, approx: false }; }
    } catch (e) { /* on essaie sans le comptage direct */ }
    try { const s = await q.limit(cap).get(); return { n: s.size, approx: s.size >= cap }; } catch (e) { return null; }
  }
  async function stats(by) {
    await need(by, 'stats');
    const seeMoney = await canDo(by, 'finance');
    if (!statsCache.data || Date.now() - statsCache.at > CACHE_MS) {
      const week = new Date(Date.now() - 7 * 86400000).toISOString();
      const C = (n) => db.collection(n);
      const jobs = {
        users: countOf(C('users'), 3000), usersNew7: countOf(C('users').where('createdAt', '>=', week), 3000),
        sites: countOf(C('mini_sites'), 3000), sitesLive: countOf(C('mini_sites').where('status', '==', 'published'), 3000),
        books: countOf(C('academy_books').where('status', '==', 'active'), 3000), booksHidden: countOf(C('academy_books').where('seoHidden', '==', true), 3000),
        reportsOpen: countOf(C('reports').where('status', '==', 'pending'), 1000), siteReportsOpen: countOf(C('site_reports').where('status', '==', 'new'), 1000),
        helpOpen: countOf(C('site_help').where('status', '==', 'open'), 1000), team: countOf(C('staff'), 200),
        ordersPending: countOf(C('orders').where('status', '==', 'pending'), 3000), depositsPending: countOf(C('topup_requests').where('status', '==', 'pending'), 3000)
      };
      const keys = Object.keys(jobs); const vals = await Promise.all(keys.map((k) => jobs[k]));
      const all = {}; keys.forEach((k, i) => { if (vals[i]) all[k] = vals[i]; });
      statsCache = { at: Date.now(), data: all };
    }
    const counts = {};
    Object.keys(statsCache.data).forEach((k) => { if (!seeMoney && (k === 'ordersPending' || k === 'depositsPending')) return; counts[k] = statsCache.data[k]; });
    counts.sitesHidden = { n: (await hiddenIds()).size, approx: false };
    return { counts, at: new Date(statsCache.at).toISOString() };
  }

  // ---- Journal (lecture) ----
  async function auditList(by, opts) {
    await need(by, 'audit');
    opts = opts || {};
    const days = Math.min(365, Math.max(1, Math.floor(Number(opts.days)) || 30));
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const action = clip(opts.action, 40), who = clip(opts.by, 128), q = clip(opts.q, 60).toLowerCase();
    let rows = [];
    try {
      const a = await db.collection('staff_audit').orderBy('at', 'desc').limit(400).get();
      rows = a.docs.map((d) => { const x = d.data() || {}; return { at: isoOrEmpty(x.at), by: clip(x.by, 128), role: clip(x.role, 20), action: clip(x.action, 40), target: clip(x.target, 140), note: clip(x.note, 200) }; });
    } catch (e) { rows = []; }
    rows = rows.filter((r) => r.at >= since);
    const names = {}; const actions = {};
    rows.forEach((r) => { actions[r.action] = true; });
    try { const t = await db.collection('staff').limit(MAX_STAFF + 5).get(); t.docs.forEach((d) => { const x = d.data() || {}; names[d.id] = clip(x.name || String(x.email || '').split('@')[0], 60); }); } catch (e) { /* noms facultatifs */ }
    names[adminUid] = 'Propriétaire';
    const seen = {}; rows.forEach((r) => { seen[r.by] = true; });
    if (action) rows = rows.filter((r) => r.action === action);
    if (who) rows = rows.filter((r) => r.by === who);
    if (q) rows = rows.filter((r) => (r.target + ' ' + r.note).toLowerCase().indexOf(q) >= 0);
    return {
      days, found: rows.length,
      items: rows.slice(0, 120).map((r) => Object.assign({ byName: names[r.by] || '' }, r)),
      actions: Object.keys(actions).sort(), people: Object.keys(seen).map((id) => ({ id, name: names[id] || '' }))
    };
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

  return {
    roleOf, infoOf, canDo, need, me, list, invite, setRole, update, setActive, remove,
    reportsList, reportResolve, reportFlag, siteHide, sitesList, booksList, bookSeo, stats, auditList, userFind, finance, refreshHidden, isHidden, audit
  };
}

module.exports = { ROLES, STAFF_ROLES, PERMS, DAYS_ALLOWED, can, expand, createStaff };
