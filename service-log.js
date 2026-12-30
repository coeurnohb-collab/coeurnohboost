/* =========================================================
   JOURNAL DES CHANGEMENTS DE SERVICES (prix de vente, ID fournisseur, coût de référence)
   Une ligne par changement : qui, quand, quoi, ancienne valeur, nouvelle valeur, d'où ça vient.
   C'est ce qui s'affiche dans « Historique de ce service » (onglet Services & marges) et ce qui permet de savoir, des mois plus tard,
   pourquoi un ID ou un prix a changé. Le point de sauvegarde complet (Centre des tarifs) reste la vraie façon de revenir en arrière.
   Écriture « au mieux » : si le journal échoue, le changement déjà fait n'est jamais annulé et l'écran le dit.
   ========================================================= */
'use strict';

const COL = 'service_change_log';
const KEEP_DAYS = 400;
const FIELDS = new Set(['price', 'id', 'cost', 'settings']);
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

function cleanEntry(e, nowIso, adminUid) {
  e = e || {};
  const field = FIELDS.has(e.field) ? e.field : 'settings';
  const v = (x) => (x === undefined || x === null || x === '' ? null : (typeof x === 'number' && isFinite(x) ? x : clip(x, 60)));
  return {
    at: nowIso, adminUid: adminUid || '', field, platform: clip(e.platform, 30), type: clip(e.type, 30), quality: clip(e.quality, 12),
    from: v(e.from), to: v(e.to), name: clip(e.name, 120), rate: typeof e.rate === 'number' && isFinite(e.rate) ? e.rate : null,
    source: clip(e.source, 30) || 'admin', note: clip(e.note, 200)
  };
}

/* Écrit une ligne. Renvoie true si c'est écrit, false sinon (jamais d'exception). */
async function record(db, entry, nowIso, adminUid) {
  try { await db.collection(COL).add(cleanEntry(entry, nowIso, adminUid)); return true; } catch (e) { return false; }
}

async function list(db, opts) {
  opts = opts || {};
  const limit = Math.min(Math.max(parseInt(opts.limit, 10) || 40, 1), 100);
  // Pas de filtre côté base : « where + orderBy » demanderait un index composite. On lit les plus récentes puis on filtre ici.
  const snap = await db.collection(COL).orderBy('at', 'desc').limit(300).get();
  const out = [];
  snap.docs.forEach((d) => {
    const x = d.data() || {};
    if (opts.platform && x.platform !== opts.platform) return;
    if (opts.type && x.type !== opts.type) return;
    if (opts.field && x.field !== opts.field) return;
    out.push({ id: d.id, at: x.at, field: x.field, platform: x.platform, type: x.type, quality: x.quality, from: x.from === undefined ? null : x.from, to: x.to === undefined ? null : x.to, name: x.name || '', rate: x.rate === undefined ? null : x.rate, source: x.source || '', note: x.note || '' });
  });
  return out.slice(0, limit);
}

/* Nettoyage : les lignes de plus de KEEP_DAYS jours disparaissent (30 à la fois). */
async function prune(db, nowMs) {
  try {
    const old = await db.collection(COL).where('at', '<', new Date(nowMs - KEEP_DAYS * 86400000).toISOString()).limit(30).get();
    await Promise.all(old.docs.map((d) => db.collection(COL).doc(d.id).delete()));
  } catch (e) { /* nettoyage facultatif */ }
}

module.exports = { COL, record, list, prune, cleanEntry };
