// Modèles officiels du Studio de design (affiches, flyers, statuts…).
// L'administrateur dessine une affiche dans le studio, puis la publie : elle apparaît dans l'onglet « Modèles » de
// tous les utilisateurs, qui peuvent la modifier (textes, photos, couleurs) comme dans Canva.
// Branché dans api/_lib/payments-core.js (actions tpl_lib et tpl_admin) : aucune nouvelle fonction serverless (limite de 12).
// Les écritures passent uniquement par le serveur (Firebase Admin) : aucune règle Firestore à modifier.
//
// Collection : design_templates/{id} = { title, cat, catName, desc, premium, price, fm, json, imgs, thumb, prev, status, order, createdAt, updatedAt }
//   json  = instantané du projet (texte JSON produit par le studio) ; imgs = images du projet (adresses data: JPEG/PNG/WebP).
//   cat   = une des catégories ci-dessous, ou « x:nom » pour une catégorie créée par l'administrateur (catName = son nom affiché).
//   premium/price = modèle payant : débloqué une seule fois avec le portefeuille (collection design_unlocks/{uid}_{id}), crédité à l'administrateur.
//   thumb = petite image d'aperçu (liste) ; prev = aperçu plus grand (facultatif) montré avant l'achat.
//
// Éléments intégrés masqués par l'administrateur : design_hidden/main = { tpl: [ids de modèles], bg: [clés de fonds], font: [ids de polices], updatedAt }.
//   Les modèles, fonds et polices intégrés vivent dans le code de l'application : « supprimer » = masquer pour tout le monde (réversible).
//   Un élément masqué n'apparaît plus dans les listes du studio ; les affiches déjà créées qui l'utilisent continuent de s'afficher normalement.

const CATS = ['pub', 'prod', 'corp', 'tech', 'event', 'conf', 'form', 'edu', 'resto', 'mode', 'immo', 'mkt', 'social', 'bday', 'invite', 'ann', 'promo', 'serv', 'card', 'biz', 'wed', 'concert', 'auto', 'beauty', 'banner', 'cover', 'igpost', 'fbpost', 'ytthumb', 'other'];
const MAX_CAT_NAME = 30;
const MAX_DESC = 160;
const MAX_PREV = 150000;
const MAX_PRICE = 500;
const STATUSES = ['published', 'draft'];
const MAX_TITLE = 60;
const MAX_JSON = 120000;          // texte JSON du projet
const MAX_IMGS_TOTAL = 700000;    // total des images embarquées
const MAX_IMG_ONE = 520000;       // une image
const MAX_IMG_COUNT = 8;
const MAX_THUMB = 60000;
const MAX_ELS = 80;
const MAX_LIST = 120;
const CACHE_MS = 60000;
const HID_KINDS = ['tpl', 'bg', 'font'];
const HID_ID_RE = /^[A-Za-z0-9_:.\-]{1,48}$/;
const MAX_HID = 600;
const PROTECTED = { tpl: ['blank'], bg: [], font: ['mon', 'ant'] };   // jamais masqués : modèle vierge, police de départ
const cleanIds = (arr, kind) => {
  const out = []; const seen = {};
  (Array.isArray(arr) ? arr : []).forEach((x) => { const id = String(x == null ? '' : x); if (HID_ID_RE.test(id) && !seen[id] && PROTECTED[kind].indexOf(id) < 0 && out.length < MAX_HID) { seen[id] = 1; out.push(id); } });
  return out;
};

const FM_RE = /^[a-z0-9_]{2,24}$/;
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const THUMB_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const ID_RE = /^[A-Za-z0-9_-]{6,40}$/;

const CUSTOM_CAT_RE = /^x:[a-z0-9-]{1,24}$/;
const r2 = (x) => Math.round(x * 100) / 100;
const slug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// Catégorie : une catégorie de la liste, ou une catégorie créée par l'administrateur (nom libre → « x:nom »).
function cleanCat(cat, catName, prevCat, prevName) {
  const c = String(cat || '');
  if (CATS.indexOf(c) >= 0) return { cat: c, catName: '' };
  const name = clean(catName, MAX_CAT_NAME);
  if (name.length >= 2) return { cat: 'x:' + (slug(name) || 'autre'), catName: name };
  if (CUSTOM_CAT_RE.test(c) && c === prevCat && prevName) return { cat: c, catName: clean(prevName, MAX_CAT_NAME) };
  return { cat: 'other', catName: '' };
}
const catOk = (c) => (CATS.indexOf(c) >= 0 || CUSTOM_CAT_RE.test(String(c || '')) ? c : 'other');
function cleanPrice(premium, price) {
  if (!premium) return 0;
  const p = r2(Number(price));
  if (!Number.isFinite(p) || p <= 0) throw new Error('Indique le prix du modèle premium (en dollars, par exemple 1.5).');
  if (p > MAX_PRICE) throw new Error('Prix trop élevé (maximum ' + MAX_PRICE + ').');
  return p;
}
const cleanPrev = (v) => {
  const p = String(v || '');
  if (!p) return '';
  if (!THUMB_RE.test(p) || p.length > MAX_PREV) throw new Error('Image d’aperçu trop lourde ou invalide.');
  return p;
};

// Vérifie et nettoie le projet envoyé par l'administrateur. Rien n'est stocké tel quel : on reconstruit le JSON.
function cleanProject(rawJson) {
  if (typeof rawJson !== 'string' || !rawJson.length) throw new Error('Projet vide.');
  if (rawJson.length > MAX_JSON) throw new Error('Le projet est trop lourd (' + Math.round(rawJson.length / 1000) + ' Ko). Supprime des éléments ou des effets.');
  let o;
  try { o = JSON.parse(rawJson); } catch (e) { throw new Error('Projet illisible.'); }
  if (!o || typeof o !== 'object' || !Array.isArray(o.els)) throw new Error('Projet invalide.');
  if (o.els.length > MAX_ELS) throw new Error('Trop d’éléments (maximum ' + MAX_ELS + ').');
  if (!FM_RE.test(String(o.fm || ''))) throw new Error('Format invalide.');
  return { json: JSON.stringify(o), fm: String(o.fm), els: o.els.length, hasImg: o.els.some((e) => e && e.t === 'img') || !!o.bgHas };
}

function cleanImgs(raw) {
  const out = {}; let total = 0, count = 0;
  if (!raw || typeof raw !== 'object') return { imgs: out, total };
  for (const k of Object.keys(raw)) {
    if (!/^[A-Za-z0-9_:-]{1,40}$/.test(k)) continue;
    const v = raw[k];
    if (typeof v !== 'string' || !IMG_RE.test(v)) throw new Error('Une image du projet n’est pas valide (JPEG, PNG ou WebP).');
    if (v.length > MAX_IMG_ONE) throw new Error('Une image est trop lourde. Réduis-la ou utilise une photo plus petite.');
    count += 1; total += v.length;
    if (count > MAX_IMG_COUNT) throw new Error('Trop d’images (maximum ' + MAX_IMG_COUNT + ').');
    if (total > MAX_IMGS_TOTAL) throw new Error('Les images sont trop lourdes en tout. Utilise moins de photos.');
    out[k] = v;
  }
  return { imgs: out, total };
}

function createDesignTemplates({ db, admin, ADMIN_UID, buildWalletTxEntry }) {
  const walletTx = buildWalletTxEntry || ((o) => Object.assign({ relatedId: null, description: '', createdAt: new Date().toISOString() }, o));
  const col = () => db.collection('design_templates');
  const now = () => new Date().toISOString();
  let cache = { at: 0, rows: null };
  const reset = () => { cache = { at: 0, rows: null }; hidCache = { at: 0, v: null }; };
  const hidRef = () => db.collection('design_hidden').doc('main');
  let hidCache = { at: 0, v: null };
  async function readHidden(t, fresh) {
    if (!fresh && hidCache.v && t - hidCache.at < CACHE_MS && t >= hidCache.at) return hidCache.v;
    const d = await hidRef().get(); const v = (d && d.exists ? d.data() : null) || {};
    const out = { tpl: cleanIds(v.tpl, 'tpl'), bg: cleanIds(v.bg, 'bg'), font: cleanIds(v.font, 'font') };
    hidCache = { at: t, v: out };
    return out;
  }

  const rowOf = (id, v) => ({
    id, title: clean(v.title, MAX_TITLE), cat: catOk(v.cat), catName: CUSTOM_CAT_RE.test(String(v.cat || '')) ? clean(v.catName, MAX_CAT_NAME) : '',
    desc: clean(v.desc, MAX_DESC), premium: v.premium === true, price: v.premium === true ? r2(num(v.price, 0, 0, MAX_PRICE)) : 0,
    fm: String(v.fm || ''), thumb: typeof v.thumb === 'string' ? v.thumb : '', order: num(v.order, 0, -9999, 9999), ts: String(v.updatedAt || v.createdAt || '')
  });
  // Catégories créées par l'administrateur (déduites des modèles).
  const customCats = (rows) => {
    const seen = {}; const out = [];
    rows.forEach((r) => { if (CUSTOM_CAT_RE.test(r.cat) && r.catName && !seen[r.cat]) { seen[r.cat] = 1; out.push({ id: r.cat, name: r.catName }); } });
    out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return out;
  };

  // Liste légère (sans le projet) des modèles publiés, gardée 60 s en mémoire.
  async function publishedRows(t) {
    if (cache.rows && t - cache.at < CACHE_MS && t >= cache.at) return cache.rows;
    const snap = await col().where('status', '==', 'published').limit(MAX_LIST).get();
    const rows = (snap.docs || []).map((d) => rowOf(d.id, d.data() || {})).filter((r) => r.title && r.thumb);
    rows.sort((a, b) => (b.order - a.order) || (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
    cache = { at: t, rows };
    return rows;
  }

  const unlockRef = (uid, id) => db.collection('design_unlocks').doc(uid + '_' + id);
  async function unlockedSet(uid) {
    const snap = await db.collection('design_unlocks').where('uid', '==', uid).limit(500).get();
    const set = {};
    (snap.docs || []).forEach((d) => { const v = d.data() || {}; if (v.tplId) set[v.tplId] = true; });
    return set;
  }
  async function owns(uid, id) {
    if (uid === ADMIN_UID) return true;
    const d = await unlockRef(uid, id).get();
    return !!(d && d.exists);
  }

  // Débloque un modèle premium : le prix est retiré du portefeuille de l'utilisateur et crédité à l'administrateur,
  // dans UNE SEULE transaction (solde, relevé et déblocage ne peuvent pas se désynchroniser).
  async function buy(uid, id) {
    if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
    const tRef = col().doc(id), meRef = db.collection('users').doc(uid), adRef = db.collection('users').doc(ADMIN_UID), uRef = unlockRef(uid, id);
    const out = await db.runTransaction(async (t) => {
      const [tSnap, meSnap, uSnap, adSnap] = await Promise.all([t.get(tRef), t.get(meRef), t.get(uRef), uid !== ADMIN_UID ? t.get(adRef) : Promise.resolve(null)]);
      const v = tSnap && tSnap.exists ? (tSnap.data() || {}) : null;
      if (!v || (v.status !== 'published' && uid !== ADMIN_UID)) throw new Error('Ce modèle n’est pas disponible.');
      if (!meSnap || !meSnap.exists) throw new Error('Compte introuvable.');
      let balance = r2(Number((meSnap.data() || {}).balance) || 0);
      if (uSnap && uSnap.exists) return { already: true, newBalance: balance, paid: 0 };
      const price = v.premium === true ? r2(num(v.price, 0, 0, MAX_PRICE)) : 0;
      const title = clean(v.title, MAX_TITLE) || 'Modèle';
      if (price <= 0 || uid === ADMIN_UID) {
        t.set(uRef, { uid, tplId: id, price: 0, at: now() });
        return { already: false, newBalance: balance, paid: 0 };
      }
      if (balance < price) throw new Error('Solde insuffisant. Recharge ton portefeuille pour débloquer ce modèle.');
      balance = r2(balance - price);
      t.update(meRef, { balance });
      t.set(db.collection('wallet_transactions').doc(), walletTx({ uid, type: 'design_template', amount: -price, balanceAfter: balance, description: 'Modèle premium — ' + title, relatedId: id }));
      if (adSnap && adSnap.exists) {
        const nb = r2((Number((adSnap.data() || {}).balance) || 0) + price);
        t.update(adRef, { balance: nb });
        t.set(db.collection('wallet_transactions').doc(), walletTx({ uid: ADMIN_UID, type: 'design_income', amount: price, balanceAfter: nb, description: 'Modèle premium vendu — ' + title, relatedId: id }));
      }
      t.set(uRef, { uid, tplId: id, price, at: now() });
      return { already: false, newBalance: balance, paid: price };
    });
    return Object.assign({ success: true, id }, out);
  }

  // Côté utilisateur : liste des modèles publiés, aperçu, lecture d'un modèle, déblocage. Réponse « admin » pour afficher le bouton de publication.
  async function lib(uid, body, t) {
    if (!uid) throw new Error('Connexion requise.');
    const op = String((body && body.op) || 'list'); const tt = t == null ? Date.now() : t;
    const isAdmin = uid === ADMIN_UID;
    if (op === 'list') {
      const rows = await publishedRows(tt);
      let un = {};
      if (!isAdmin && rows.some((r) => r.premium)) un = await unlockedSet(uid);
      return { success: true, admin: isAdmin, cats: customCats(rows), templates: rows.map((r) => Object.assign({}, r, { owned: !r.premium || isAdmin || !!un[r.id] })) };
    }
    if (op === 'hidden') return { success: true, admin: isAdmin, hidden: await readHidden(tt, isAdmin) };
    const id = String((body && body.id) || '');
    if (op === 'get' || op === 'preview' || op === 'buy') {
      if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
      if (op === 'buy') return buy(uid, id);
      const d = await col().doc(id).get();
      const v = d && d.exists ? (d.data() || {}) : null;
      if (!v || (v.status !== 'published' && !isAdmin)) throw new Error('Ce modèle n’est pas disponible.');
      const owned = v.premium !== true || await owns(uid, id);
      if (op === 'preview') {
        const r = rowOf(id, v);
        return { success: true, template: { id, title: r.title, desc: r.desc, premium: r.premium, price: r.price, owned, prev: typeof v.prev === 'string' && v.prev ? v.prev : r.thumb } };
      }
      if (!owned) throw new Error('Ce modèle est premium : débloque-le d’abord pour l’ouvrir.');
      return { success: true, template: { id, title: clean(v.title, MAX_TITLE), cat: v.cat, fm: v.fm, json: v.json, imgs: v.imgs || {} } };
    }
    throw new Error('Action inconnue.');
  }

  async function adminOp(uid, body, t) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    const op = String((body && body.op) || ''); const tt = t == null ? Date.now() : t;

    if (op === 'list') {
      const snap = await col().limit(MAX_LIST).get();
      const rows = (snap.docs || []).map((d) => { const v = d.data() || {}; return Object.assign(rowOf(d.id, v), { status: v.status === 'published' ? 'published' : 'draft', hasPrev: typeof v.prev === 'string' && !!v.prev }); });
      rows.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
      return { success: true, cats: customCats(rows), templates: rows };
    }

    if (op === 'save') {
      const title = clean(body.title, MAX_TITLE); if (title.length < 2) throw new Error('Donne un titre au modèle (2 lettres minimum).');
      const status = STATUSES.indexOf(body.status) >= 0 ? body.status : 'published';
      const proj = cleanProject(body.json);
      const im = cleanImgs(body.imgs);
      const thumb = String(body.thumb || '');
      if (!THUMB_RE.test(thumb) || thumb.length > MAX_THUMB) throw new Error('Image d’aperçu invalide ou trop lourde.');
      const order = num(body.order, 0, -9999, 9999);
      let id = String(body.id || '');
      const stamp = now();
      let createdAt = stamp, old = {};
      if (id) {
        if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
        const cur = await col().doc(id).get();
        if (!cur || !cur.exists) throw new Error('Modèle introuvable.');
        old = cur.data() || {};
        createdAt = String(old.createdAt || stamp);
      } else {
        id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      }
      const cc = cleanCat(body.cat, body.catName, old.cat, old.catName);
      const premium = body.premium === undefined ? old.premium === true : body.premium === true;
      const price = cleanPrice(premium, body.price === undefined ? old.price : body.price);
      const desc = body.desc === undefined ? clean(old.desc, MAX_DESC) : clean(body.desc, MAX_DESC);
      const prev = body.prev === undefined ? (typeof old.prev === 'string' ? old.prev : '') : cleanPrev(body.prev);
      await col().doc(id).set({ title, cat: cc.cat, catName: cc.catName, desc, premium, price, fm: proj.fm, json: proj.json, imgs: im.imgs, thumb, prev, status, order, createdAt, updatedAt: stamp });
      reset();
      return { success: true, id, status };
    }

    // Modifier seulement les informations (titre, catégorie, description, prix, aperçu) sans toucher au dessin.
    if (op === 'meta') {
      const id = String(body.id || ''); if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
      const cur = await col().doc(id).get(); if (!cur || !cur.exists) throw new Error('Modèle introuvable.');
      const old = cur.data() || {}, patch = { updatedAt: now() };
      if (body.title !== undefined) { const title = clean(body.title, MAX_TITLE); if (title.length < 2) throw new Error('Donne un titre au modèle (2 lettres minimum).'); patch.title = title; }
      if (body.cat !== undefined) { const cc = cleanCat(body.cat, body.catName, old.cat, old.catName); patch.cat = cc.cat; patch.catName = cc.catName; }
      if (body.desc !== undefined) patch.desc = clean(body.desc, MAX_DESC);
      if (body.premium !== undefined || body.price !== undefined) {
        const premium = body.premium === undefined ? old.premium === true : body.premium === true;
        patch.premium = premium; patch.price = cleanPrice(premium, body.price === undefined ? old.price : body.price);
      }
      if (body.order !== undefined) patch.order = num(body.order, 0, -9999, 9999);
      if (body.status !== undefined) patch.status = body.status === 'published' ? 'published' : 'draft';
      if (body.thumb !== undefined) { const th = String(body.thumb || ''); if (!THUMB_RE.test(th) || th.length > MAX_THUMB) throw new Error('Image d’aperçu invalide ou trop lourde.'); patch.thumb = th; }
      if (body.prev !== undefined) patch.prev = cleanPrev(body.prev);
      await col().doc(id).set(patch, { merge: true });
      reset();
      return { success: true, id };
    }

    if (op === 'status') {
      const id = String(body.id || ''); if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
      const status = body.status === 'published' ? 'published' : 'draft';
      const d = await col().doc(id).get(); if (!d || !d.exists) throw new Error('Modèle introuvable.');
      await col().doc(id).set({ status, updatedAt: now() }, { merge: true });
      reset();
      return { success: true, id, status };
    }

    if (op === 'delete') {
      const id = String(body.id || ''); if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
      await col().doc(id).delete();
      reset();
      return { success: true, id };
    }

    // Masquer / remettre des éléments intégrés (modèles, fonds, polices) pour tous les utilisateurs.
    if (op === 'hide' || op === 'hide_many' || op === 'hide_reset') {
      const kind = String(body.kind || '');
      if (op !== 'hide_reset' || kind !== 'all') { if (HID_KINDS.indexOf(kind) < 0) throw new Error('Type inconnu (modèle, fond ou police).'); }
      const cur = await readHidden(tt, true);
      const next = { tpl: cur.tpl.slice(), bg: cur.bg.slice(), font: cur.font.slice() };
      if (op === 'hide_reset') { (kind === 'all' ? HID_KINDS : [kind]).forEach((k) => { next[k] = []; }); }
      else {
        const ids = op === 'hide' ? [String(body.id == null ? '' : body.id)] : (Array.isArray(body.ids) ? body.ids.slice(0, 200).map((x) => String(x == null ? '' : x)) : []);
        const ok = ids.filter((x) => HID_ID_RE.test(x));
        if (!ok.length) throw new Error('Élément introuvable.');
        if (body.hidden === false) next[kind] = next[kind].filter((x) => ok.indexOf(x) < 0);
        else {
          const prot = ok.filter((x) => PROTECTED[kind].indexOf(x) >= 0);
          if (prot.length && prot.length === ok.length) throw new Error('Cet élément de base ne peut pas être masqué.');
          next[kind] = cleanIds(next[kind].concat(ok), kind);
          if (next[kind].length >= MAX_HID) throw new Error('Trop d’éléments masqués (maximum ' + MAX_HID + ').');
        }
      }
      const saved = { tpl: cleanIds(next.tpl, 'tpl'), bg: cleanIds(next.bg, 'bg'), font: cleanIds(next.font, 'font') };
      await hidRef().set({ tpl: saved.tpl, bg: saved.bg, font: saved.font, updatedAt: now() });
      reset();
      return { success: true, hidden: saved };
    }
    throw new Error('Action inconnue.');
  }

  return { lib, adminOp, _t: { reset } };
}

module.exports = { createDesignTemplates, HID_KINDS, PROTECTED, CATS, STATUSES, MAX_JSON, MAX_IMGS_TOTAL, MAX_THUMB, MAX_PREV, cleanProject, cleanImgs, cleanCat };
