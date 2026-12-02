// api/_lib/availability.js — services disponibles par pays.
//
// L'administrateur choisit, par service, les pays où il est FERMÉ (liste de codes pays à 2 lettres) dans la page admin ;
// le réglage est enregistré dans Firestore : pricing/service_availability  { blocked: { boost: ["XX"], shop: ["YY"] } }.
// Le serveur compare ensuite le pays de la connexion (en-tête posé par Cloudflare ou Vercel, jamais un service tiers) à cette liste
// AVANT tout mouvement d'argent.
//
// Règles de sécurité (volontairement prudentes) :
//   - vide par défaut : sans réglage, rien n'est bloqué ;
//   - « en cas de doute, on laisse passer » : pays inconnu, réglage illisible ou Firestore indisponible → le service reste ouvert
//     (on ne coupe jamais les achats de tout le monde à cause d'une panne) ;
//   - l'administrateur n'est jamais bloqué (il doit pouvoir tester) ;
//   - le pays vient de l'adresse de connexion : un VPN peut le contourner, ce n'est pas une preuve de résidence.
// Ce fichier est dans api/_lib/ : il ne compte pas comme une fonction Vercel (limite de 12).

const SERVICES = ['boost', 'shop'];
const MESSAGE = "Ce service n'est pas disponible dans ton pays pour le moment.";
const TTL_MS = 60 * 1000; // un changement fait dans l'admin s'applique en moins d'une minute
const MAX_PER_SERVICE = 250;

let memo = { at: 0, cfg: null };

// Pays d'après les en-têtes de connexion ; null si inconnu (jamais d'adresse IP renvoyée).
function ipCountry(req) {
  const h = (req && req.headers) || {};
  for (const k of ['cf-ipcountry', 'x-vercel-ip-country']) {
    const v = String(h[k] || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(v) && v !== 'XX' && v !== 'T1') return v;
  }
  return null;
}

// Nettoie le réglage lu dans Firestore : seuls les services connus et des codes pays valides survivent.
function normalizeConfig(raw) {
  const src = raw && typeof raw === 'object' && raw.blocked && typeof raw.blocked === 'object' ? raw.blocked : {};
  const blocked = {};
  for (const s of SERVICES) {
    const list = Array.isArray(src[s]) ? src[s] : [];
    blocked[s] = Array.from(new Set(list.map((c) => String(c == null ? '' : c).trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)))).slice(0, MAX_PER_SERVICE);
  }
  return { blocked };
}

function isBlocked(cfg, service, country) {
  if (!country || !cfg || !cfg.blocked) return false;
  const list = cfg.blocked[service];
  return Array.isArray(list) && list.indexOf(country) >= 0;
}

async function loadConfig(db, now) {
  now = now || Date.now();
  if (memo.cfg && now - memo.at < TTL_MS) return memo.cfg;
  try {
    const snap = await db.collection('pricing').doc('service_availability').get();
    const cfg = normalizeConfig(snap && snap.exists ? snap.data() : null);
    memo = { at: now, cfg };
    return cfg;
  } catch (e) {
    return memo.cfg || normalizeConfig(null); // panne : on garde le dernier réglage connu, sinon rien n'est bloqué
  }
}

// { ok: true } ou { ok: false, message, country }
async function checkAvailability(db, req, service, who) {
  try {
    if (SERVICES.indexOf(service) < 0) return { ok: true };
    if (who && who.uid && who.adminUid && who.uid === who.adminUid) return { ok: true };
    const country = ipCountry(req);
    if (!country) return { ok: true };
    const cfg = await loadConfig(db);
    if (isBlocked(cfg, service, country)) return { ok: false, message: MESSAGE, country };
    return { ok: true };
  } catch (e) {
    return { ok: true };
  }
}

function resetForTests() { memo = { at: 0, cfg: null }; }

module.exports = { SERVICES, MESSAGE, ipCountry, normalizeConfig, isBlocked, loadConfig, checkAvailability, resetForTests };
