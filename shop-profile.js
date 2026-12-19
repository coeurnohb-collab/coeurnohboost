// api/_lib/shop-profile.js
// « Ma boutique » : moyens de contact du vendeur (WhatsApp, appel, e-mail, Facebook, Instagram, TikTok, Telegram, site)
// et SES moyens de paiement : jusqu'à 3 liens de paiement (n'importe quelle passerelle : Mobile Money, PayPal, Stripe, Flutterwave…)
// et un QR de paiement (image) qu'il fait scanner à ses clients.
//
// Pourquoi côté serveur : un lien de paiement écrit par une personne peut servir à tromper les acheteurs (hameçonnage).
// Le serveur est donc seul à enregistrer : il identifie la personne (jeton Firebase), n'accepte que des liens https sûrs
// (pas d'adresse IP, pas de mot de passe dans le lien, pas de « javascript: »), limite le nombre d'écritures, et peut bloquer
// les liens de paiement d'un vendeur (champ payBlocked, posé par l'admin). Collection « shop_profiles/{uid} » : réservée au serveur
// (aucune règle Firestore ne l'ouvre aux téléphones), comme archived_accounts.
//
// ANNUAIRE DES VENDEURS : en plus des contacts, un vendeur peut présenter SA boutique (nom, présentation, pays, ville, catégories,
// logo, photo de couverture) et choisir d'apparaître dans l'annuaire (listed). L'annuaire ne montre que ces champs PUBLICS, jamais
// d'e-mail privé ni de téléphone d'un autre usage ; « en ligne » est calculé par le serveur (présence réelle, jamais écrite par le vendeur).
// L'admin peut retirer une boutique de l'annuaire (dirBlocked) sans toucher à ses produits.
//
// IMPORTANT (règle de l'application) : un lien de paiement du vendeur n'est PAS un paiement fait dans l'application.
// Coeurnoh Universe ne le confirme pas, ne l'enregistre pas comme payé et ne crédite rien : l'acheteur paie le vendeur directement,
// hors application (l'écran le dit clairement). Aucun montant n'est calculé ni écrit ici.
'use strict';

const MAX_PAY = 3;
const MAX_UIDS = 40;
const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;
const FIELDS = ['whatsapp', 'call', 'email', 'facebook', 'instagram', 'tiktok', 'telegram', 'messenger', 'linkedin', 'youtube', 'x', 'snapchat', 'pinterest', 'website'];
const CATS = ['ebooks', 'beaute', 'mode', 'electronique', 'maison', 'autres'];   // mêmes catégories que la Boutique
const ID_FIELDS = ['shopName', 'about', 'country', 'city', 'cover', 'logo'];
const DIR_TTL_MS = 60000, DIR_PAGE = 24, DIR_MAX = 400, ONLINE_WINDOW_MS = 5 * 60000;

function text(v, max) {
  if (typeof v !== 'string') return '';
  const s = v.replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim();
  return s.length > max ? s.slice(0, max) : s;
}

function digits(v, min, max) {
  const d = String(v == null ? '' : v).replace(/[^\d]/g, '');
  return d.length >= min && d.length <= max ? d : '';
}

// Adresse https sûre : pas d'identifiants dans le lien, pas d'adresse IP, pas de « localhost », nom de domaine avec un point.
function safeHttps(value, max) {
  const raw = text(value, max || 500);
  if (!raw || /\s/.test(raw)) return '';
  let u;
  try { u = new URL(raw); } catch (e) { return ''; }
  if (u.protocol !== 'https:') return '';
  if (u.username || u.password) return '';
  const h = u.hostname.toLowerCase();
  if (!h || h.indexOf('.') < 1 || h.endsWith('.') || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.indexOf(':') >= 0 || h.startsWith('[')) return '';
  if (!/^[a-z0-9.-]+$/.test(h)) return ''; // les noms avec accents arrivent déjà en « xn-- » : seul l'alphabet simple passe
  return u.toString().length > (max || 500) ? '' : u.toString();
}

function hostIs(url, hosts) {
  try { const h = new URL(url).hostname.toLowerCase(); return hosts.some((x) => h === x || h.endsWith('.' + x)); } catch (e) { return false; }
}

const NETS = {
  facebook: { hosts: ['facebook.com', 'fb.com', 'fb.me'], base: 'https://www.facebook.com/' },
  instagram: { hosts: ['instagram.com'], base: 'https://www.instagram.com/' },
  tiktok: { hosts: ['tiktok.com'], base: 'https://www.tiktok.com/@' },
  telegram: { hosts: ['t.me', 'telegram.me'], base: 'https://t.me/' },
  messenger: { hosts: ['m.me', 'messenger.com'], base: 'https://m.me/' },
  linkedin: { hosts: ['linkedin.com'], base: 'https://www.linkedin.com/in/' },
  youtube: { hosts: ['youtube.com', 'youtu.be'], base: 'https://www.youtube.com/@' },
  x: { hosts: ['x.com', 'twitter.com'], base: 'https://x.com/' },
  snapchat: { hosts: ['snapchat.com'], base: 'https://www.snapchat.com/add/' },
  pinterest: { hosts: ['pinterest.com'], base: 'https://www.pinterest.com/' }
};
// Accepte un lien du bon réseau OU un simple nom (« @mon_nom », « mon_nom »).
function social(kind, value) {
  const raw = text(value, 200);
  if (!raw) return '';
  const net = NETS[kind];
  if (/^https?:\/\//i.test(raw) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(raw)) {
    const u = safeHttps((/^https?:\/\//i.test(raw) ? raw : 'https://' + raw).replace(/^http:\/\//i, 'https://'), 300);
    return u && hostIs(u, net.hosts) ? u : '';
  }
  const h = raw.replace(/^@/, '');
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(h)) return '';
  return net.base + h;
}

function email(v) {
  const s = text(v, 120);
  return /^[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,}$/.test(s) ? s : '';
}

// QR de paiement : une image envoyée depuis le téléphone (hébergée chez Cloudinary, comme les photos de la Boutique).
function qrImage(v) {
  const u = safeHttps(v, 500);
  if (!u) return '';
  try {
    const x = new URL(u);
    if (x.hostname.toLowerCase() !== 'res.cloudinary.com') return '';
    if (!/\/image\/upload\//.test(x.pathname)) return '';
  } catch (e) { return ''; }
  return u;
}

// Logo et photo de couverture : mêmes règles que le QR (image envoyée depuis le téléphone, hébergée chez Cloudinary).
const cloudImage = qrImage;

// Texte de recherche sans accents ni majuscules.
function norm(v) { return String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }

// Nettoie ce que la personne envoie. Tout ce qui est invalide est simplement retiré (jamais d'erreur bloquante pour un champ facultatif),
// sauf un lien de paiement mal écrit : la personne est prévenue pour corriger.
function clean(input) {
  const b = input && typeof input === 'object' ? input : {};
  const out = {
    whatsapp: digits(b.whatsapp, 8, 15),
    call: digits(b.call, 6, 15),
    email: email(b.email),
    facebook: social('facebook', b.facebook),
    instagram: social('instagram', b.instagram),
    tiktok: social('tiktok', b.tiktok),
    telegram: social('telegram', b.telegram),
    messenger: social('messenger', b.messenger),
    linkedin: social('linkedin', b.linkedin),
    youtube: social('youtube', b.youtube),
    x: social('x', b.x),
    snapchat: social('snapchat', b.snapchat),
    pinterest: social('pinterest', b.pinterest),
    website: safeHttps(b.website, 300),
    shopName: text(b.shopName, 60),
    about: text(b.about, 300),
    country: /^[A-Za-z]{2}$/.test(String(b.country || '')) ? String(b.country).toUpperCase() : '',
    city: text(b.city, 60),
    cover: cloudImage(b.cover),
    logo: cloudImage(b.logo),
    cats: Array.from(new Set((Array.isArray(b.cats) ? b.cats : []).filter((c) => CATS.includes(c)))).slice(0, 5),
    listed: b.listed !== false,
    pay: [],
    payQr: qrImage(b.payQr),
    payNote: text(b.payNote, 160)
  };
  const rows = Array.isArray(b.pay) ? b.pay.slice(0, MAX_PAY) : [];
  const bad = [];
  rows.forEach((r, i) => {
    if (!r || typeof r !== 'object') return;
    const label = text(r.label, 30), rawUrl = text(r.url, 500);
    if (!label && !rawUrl) return;
    const url = safeHttps(rawUrl, 500);
    if (!url || !label) { bad.push(i + 1); return; }
    out.pay.push({ label, url });
  });
  return { value: out, badPay: bad };
}

function publicView(d) {
  if (!d) return null;
  const o = {};
  FIELDS.forEach((k) => { if (d[k]) o[k] = d[k]; });
  ID_FIELDS.forEach((k) => { if (d[k]) o[k] = d[k]; });
  if (Array.isArray(d.cats) && d.cats.length) o.cats = d.cats.slice(0, 5);
  if (d.shopName) o.listed = d.listed !== false && d.dirBlocked !== true;
  if (d.payBlocked !== true) {
    if (Array.isArray(d.pay) && d.pay.length) o.pay = d.pay.slice(0, MAX_PAY).map((p) => ({ label: p.label, url: p.url }));
    if (d.payQr) o.payQr = d.payQr;
    if (d.payNote && (o.pay || o.payQr)) o.payNote = d.payNote;
  } else {
    o.payBlocked = true;
  }
  return Object.keys(o).length ? o : null;
}

function createShopProfile({ db, admin, ADMIN_UID }) {
  const col = () => db.collection('shop_profiles');

  // Enregistre MA boutique (la personne connectée uniquement : jamais d'identifiant venu du téléphone).
  async function save(uid, body) {
    if (!uid) throw new Error('Connecte-toi pour continuer.');
    const { value, badPay } = clean(body);
    if (badPay.length) throw new Error('Lien de paiement ' + badPay.join(', ') + ' : écris un nom (ex. « Orange Money ») et un lien qui commence par https://');
    const ref = col().doc(uid);
    const snap = await ref.get();
    const prev = snap.exists ? snap.data() : {};
    const doc = Object.assign({}, value, { updatedAt: new Date().toISOString() });
    // Un champ ABSENT de la demande (ancienne version de l'application encore ouverte, par exemple) n'efface pas ce qui est déjà enregistré :
    // seul un champ envoyé vide (« ») est effacé. Ainsi la vitrine et les nouveaux réseaux ne disparaissent jamais par accident.
    const sent = body && typeof body === 'object' ? body : {};
    FIELDS.concat(ID_FIELDS, ['cats', 'listed']).forEach((k) => { if (sent[k] === undefined && prev[k] !== undefined) doc[k] = prev[k]; });
    const blocked = prev.payBlocked === true;
    if (blocked) { doc.payBlocked = true; doc.pay = []; doc.payQr = ''; doc.payNote = ''; } // bloqué par l'admin : rien de nouveau côté paiement
    if (prev.dirBlocked === true) doc.dirBlocked = true; // retiré de l'annuaire par l'admin : la personne ne peut pas se remettre dedans
    const empty = !blocked && !FIELDS.some((k) => doc[k]) && !ID_FIELDS.some((k) => doc[k]) && !doc.pay.length && !doc.payQr;
    if (empty) { if (snap.exists) await ref.delete(); } else await ref.set(doc);
    _resetDir();
    return { success: true, profile: empty ? {} : (publicView(doc) || {}), blocked };
  }

  // Lit les boutiques de plusieurs vendeurs d'un coup (une seule requête groupée). Uniquement les champs publics.
  async function get(uid, body) {
    if (!uid) throw new Error('Connecte-toi pour continuer.');
    const raw = Array.isArray(body && body.uids) ? body.uids : [];
    const uids = Array.from(new Set(raw.filter((x) => typeof x === 'string' && UID_RE.test(x)))).slice(0, MAX_UIDS);
    const out = {};
    if (uids.length) {
      const snaps = await db.getAll.apply(db, uids.map((u) => col().doc(u)));
      snaps.forEach((s) => { if (s.exists) { const v = publicView(s.data()); if (v) out[s.id] = v; } });
    }
    return { success: true, profiles: out };
  }

  // ANNUAIRE : liste publique des boutiques (pour les personnes connectées), avec recherche, pays, catégorie, pagination.
  let dirCache = { at: 0, rows: null };
  async function loadDirectory(now) {
    if (dirCache.rows && now - dirCache.at < DIR_TTL_MS && now >= dirCache.at) return dirCache.rows;
    const snap = await col().where('listed', '==', true).limit(DIR_MAX).get();
    const docs = (snap.docs || []).filter((d) => { const v = d.data() || {}; return v.shopName && v.dirBlocked !== true; });
    const profs = docs.length ? await db.getAll.apply(db, docs.map((d) => db.collection('public_profiles').doc(d.id))) : [];
    const rows = docs.map((d, i) => {
      const v = d.data() || {}, pp = profs[i] && profs[i].exists ? (profs[i].data() || {}) : {};
      const o = publicView(v) || {};
      const ch = FIELDS.filter((k) => o[k] && k !== 'website' && k !== 'email' && k !== 'call').length + (o.website ? 1 : 0) + (o.email ? 1 : 0) + (o.call ? 1 : 0);
      return {
        uid: d.id, shopName: o.shopName, about: o.about || '', country: o.country || '', city: o.city || '', cats: o.cats || [], cover: o.cover || '', logo: o.logo || '',
        channels: FIELDS.filter((k) => o[k]), name: text(pp.name, 60), photoURL: typeof pp.photoURL === 'string' && /^https:\/\//.test(pp.photoURL) && pp.photoURL.length < 600 ? pp.photoURL : '',
        verified: pp.verified === true || pp.verified === 'true', updatedAt: String(v.updatedAt || ''), rich: (o.cover ? 2 : 0) + (o.logo ? 1 : 0) + (o.about ? 1 : 0) + Math.min(ch, 4) * 0.25
      };
    });
    rows.sort((a, b) => (b.verified - a.verified) || (b.rich - a.rich) || (a.updatedAt < b.updatedAt ? 1 : -1));
    dirCache = { at: now, rows };
    return rows;
  }
  async function directory(uid, body, now = Date.now()) {
    if (!uid) throw new Error('Connecte-toi pour continuer.');
    const b = body || {};
    const all = await loadDirectory(now);
    const q = norm(text(b.q, 80)), country = /^[A-Za-z]{2}$/.test(String(b.country || '')) ? String(b.country).toUpperCase() : '', cat = CATS.includes(b.cat) ? b.cat : '';
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const countries = {}, cats = {};
    const base = all.filter((r) => !terms.length || terms.every((t) => norm([r.shopName, r.name, r.about, r.city].join(' ')).includes(t)));
    base.forEach((r) => { if (r.country) countries[r.country] = (countries[r.country] || 0) + 1; });
    const withCountry = base.filter((r) => !country || r.country === country);
    withCountry.forEach((r) => r.cats.forEach((c) => { cats[c] = (cats[c] || 0) + 1; }));
    const list = withCountry.filter((r) => !cat || r.cats.includes(cat));
    const page = Math.max(0, Math.min(200, parseInt(b.page, 10) || 0));
    const slice = list.slice(page * DIR_PAGE, page * DIR_PAGE + DIR_PAGE);
    // « En ligne » : calculé ici d'après la présence réelle (jamais pour une personne qui a choisi d'être discrète).
    let online = {};
    if (slice.length) {
      const [pres, hid] = await Promise.all([
        db.getAll.apply(db, slice.map((r) => db.collection('presence').doc(r.uid))),
        db.getAll.apply(db, slice.map((r) => db.collection('presence_hidden').doc(r.uid)))
      ]);
      slice.forEach((r, i) => {
        const at = pres[i] && pres[i].exists ? Date.parse((pres[i].data() || {}).lastActiveAt || '') : 0;
        const hidden = hid[i] && hid[i].exists && (hid[i].data() || {}).hidden === true;
        online[r.uid] = !hidden && at > 0 && now - at >= 0 && now - at <= ONLINE_WINDOW_MS;
      });
    }
    return {
      success: true, total: list.length, page, more: (page + 1) * DIR_PAGE < list.length,
      items: slice.map((r) => ({ uid: r.uid, shopName: r.shopName, about: r.about.slice(0, 140), country: r.country, city: r.city, cats: r.cats, cover: r.cover, logo: r.logo, channels: r.channels, name: r.name, photoURL: r.photoURL, verified: r.verified, online: !!online[r.uid] })),
      countries: Object.keys(countries).sort((a, c) => countries[c] - countries[a]).map((k) => ({ iso: k, n: countries[k] })),
      cats: CATS.filter((c) => cats[c]).map((c) => ({ id: c, n: cats[c] }))
    };
  }
  function _resetDir() { dirCache = { at: 0, rows: null }; }
  // Admin : retirer / remettre une boutique dans l'annuaire (les produits ne sont pas touchés).
  async function adminDirectory(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l\'administrateur.');
    const target = text(body && body.uid, 128);
    if (!UID_RE.test(target)) throw new Error('Identifiant invalide.');
    const blocked = !!(body && body.blocked);
    const ref = col().doc(target);
    if (blocked) await ref.set({ dirBlocked: true, updatedAt: new Date().toISOString() }, { merge: true });
    else await ref.set({ dirBlocked: admin.firestore.FieldValue.delete(), updatedAt: new Date().toISOString() }, { merge: true });
    _resetDir();
    return { success: true, uid: target, blocked };
  }

  // Admin : bloquer / débloquer les liens de paiement d'un vendeur (signalement d'un lien suspect).
  async function adminBlock(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l\'administrateur.');
    const target = text(body && body.uid, 128);
    if (!UID_RE.test(target)) throw new Error('Identifiant invalide.');
    const blocked = !!(body && body.blocked);
    const ref = col().doc(target);
    if (blocked) await ref.set({ payBlocked: true, pay: [], payQr: '', payNote: '', updatedAt: new Date().toISOString() }, { merge: true });
    else await ref.set({ payBlocked: admin.firestore.FieldValue.delete(), updatedAt: new Date().toISOString() }, { merge: true });
    return { success: true, uid: target, blocked };
  }

  return { save, get, adminBlock, directory, adminDirectory, _resetDir };
}

module.exports = { createShopProfile, clean, publicView, safeHttps, social, qrImage, digits, email, norm, MAX_PAY, MAX_UIDS, FIELDS, CATS };
