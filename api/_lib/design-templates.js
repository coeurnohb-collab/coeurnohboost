// Modèles officiels du Studio de design (affiches, flyers, statuts…).
// L'administrateur dessine une affiche dans le studio, puis la publie : elle apparaît dans l'onglet « Modèles » de
// tous les utilisateurs, qui peuvent la modifier (textes, photos, couleurs) comme dans Canva.
// Branché dans api/_lib/payments-core.js (actions tpl_lib et tpl_admin) : aucune nouvelle fonction serverless (limite de 12).
// Les écritures passent uniquement par le serveur (Firebase Admin) : aucune règle Firestore à modifier.
//
// Collection : design_templates/{id} = { title, cat, fm, json, imgs, thumb, status, order, createdAt, updatedAt }
//   json  = instantané du projet (texte JSON produit par le studio) ; imgs = images du projet (adresses data: JPEG/PNG/WebP).

const CATS = ['social', 'biz', 'event', 'edu', 'card', 'other'];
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

const FM_RE = /^[a-z0-9_]{2,24}$/;
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const THUMB_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const ID_RE = /^[A-Za-z0-9_-]{6,40}$/;

const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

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

function createDesignTemplates({ db, admin, ADMIN_UID }) {
  const col = () => db.collection('design_templates');
  const now = () => new Date().toISOString();
  let cache = { at: 0, rows: null };
  const reset = () => { cache = { at: 0, rows: null }; };

  // Liste légère (sans le projet) des modèles publiés, gardée 60 s en mémoire.
  async function publishedRows(t) {
    if (cache.rows && t - cache.at < CACHE_MS && t >= cache.at) return cache.rows;
    const snap = await col().where('status', '==', 'published').limit(MAX_LIST).get();
    const rows = (snap.docs || []).map((d) => {
      const v = d.data() || {};
      return { id: d.id, title: clean(v.title, MAX_TITLE), cat: CATS.indexOf(v.cat) >= 0 ? v.cat : 'other', fm: String(v.fm || ''), thumb: typeof v.thumb === 'string' ? v.thumb : '', order: num(v.order, 0, -9999, 9999), ts: String(v.updatedAt || v.createdAt || '') };
    }).filter((r) => r.title && r.thumb);
    rows.sort((a, b) => (b.order - a.order) || (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
    cache = { at: t, rows };
    return rows;
  }

  // Côté utilisateur : liste des modèles publiés et lecture d'un modèle. Réponse « admin » pour afficher le bouton de publication.
  async function lib(uid, body, t) {
    if (!uid) throw new Error('Connexion requise.');
    const op = String((body && body.op) || 'list'); const tt = t == null ? Date.now() : t;
    const isAdmin = uid === ADMIN_UID;
    if (op === 'list') {
      const rows = await publishedRows(tt);
      return { success: true, admin: isAdmin, templates: rows };
    }
    if (op === 'get') {
      const id = String(body.id || ''); if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
      const d = await col().doc(id).get();
      const v = d && d.exists ? (d.data() || {}) : null;
      if (!v || (v.status !== 'published' && !isAdmin)) throw new Error('Ce modèle n’est pas disponible.');
      return { success: true, template: { id, title: clean(v.title, MAX_TITLE), cat: v.cat, fm: v.fm, json: v.json, imgs: v.imgs || {} } };
    }
    throw new Error('Action inconnue.');
  }

  async function adminOp(uid, body, t) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    const op = String((body && body.op) || ''); const tt = t == null ? Date.now() : t;

    if (op === 'list') {
      const snap = await col().limit(MAX_LIST).get();
      const rows = (snap.docs || []).map((d) => {
        const v = d.data() || {};
        return { id: d.id, title: clean(v.title, MAX_TITLE), cat: CATS.indexOf(v.cat) >= 0 ? v.cat : 'other', fm: String(v.fm || ''), thumb: typeof v.thumb === 'string' ? v.thumb : '', status: v.status === 'published' ? 'published' : 'draft', order: num(v.order, 0, -9999, 9999), ts: String(v.updatedAt || v.createdAt || '') };
      });
      rows.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
      return { success: true, templates: rows };
    }

    if (op === 'save') {
      const title = clean(body.title, MAX_TITLE); if (title.length < 2) throw new Error('Donne un titre au modèle (2 lettres minimum).');
      const cat = CATS.indexOf(body.cat) >= 0 ? body.cat : 'other';
      const status = STATUSES.indexOf(body.status) >= 0 ? body.status : 'published';
      const proj = cleanProject(body.json);
      const im = cleanImgs(body.imgs);
      const thumb = String(body.thumb || '');
      if (!THUMB_RE.test(thumb) || thumb.length > MAX_THUMB) throw new Error('Image d’aperçu invalide ou trop lourde.');
      const order = num(body.order, 0, -9999, 9999);
      let id = String(body.id || '');
      const stamp = now();
      let createdAt = stamp;
      if (id) {
        if (!ID_RE.test(id)) throw new Error('Modèle introuvable.');
        const cur = await col().doc(id).get();
        if (!cur || !cur.exists) throw new Error('Modèle introuvable.');
        createdAt = String((cur.data() || {}).createdAt || stamp);
      } else {
        id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      }
      await col().doc(id).set({ title, cat, fm: proj.fm, json: proj.json, imgs: im.imgs, thumb, status, order, createdAt, updatedAt: stamp });
      reset();
      return { success: true, id, status };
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
    throw new Error('Action inconnue.');
  }

  return { lib, adminOp, _t: { reset } };
}

module.exports = { createDesignTemplates, CATS, STATUSES, MAX_JSON, MAX_IMGS_TOTAL, MAX_THUMB, cleanProject, cleanImgs };
