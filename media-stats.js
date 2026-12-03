// api/_lib/media-stats.js
// Compteurs de vues des photos et vidéos de l'administrateur (onglet « Vitrine & médias »).
//   • « Page d'accueil » : vue = le média est resté affiché à l'écran (panneau de l'accueil), clic = toucher du média ;
//   • « Moteurs de recherche » : vue = une vraie personne ouvre la page /galerie/<id> (les robots ne sont pas comptés comme des vues),
//     avec la provenance (Google, Bing, DuckDuckGo, Yahoo, Yandex, Baidu, autres moteurs, assistants IA, réseaux sociaux, accès direct) ;
//     passages des robots des moteurs (Googlebot, Bingbot, DuckDuckBot, YandexBot, Applebot…) : « les moteurs ont-ils vu ma page ? ».
// Collection media_stats/{id du média} ÉCRITE ET LUE PAR LE SERVEUR SEULEMENT (aucune règle Firestore à ouvrir).
// Aucune donnée personnelle : seulement des compteurs (total + par jour). Module partagé, ce n'est PAS une fonction Vercel.
'use strict';

const COLL = 'media_stats';
const ID_RE = /^[a-z0-9]{4,12}$/;
const TZ_MS = 2 * 3600 * 1000;                       // les jours sont comptés à l'heure d'Afrique centrale (UTC+2)
const dayId = (ms) => new Date(ms + TZ_MS).toISOString().slice(0, 10);

// Événements comptés : « view » = le média a été vu (affiché à l'écran), « preview » = aperçu plein écran ouvert,
// « download » = téléchargement lancé, « share » = partage, « click » = toucher du lien.
// Les actualités (kind « news ») utilisent les mêmes champs que la galerie : leur identifiant est différent, il n'y a pas de mélange.
const KINDS = {
  home: ['view', 'click', 'preview', 'download', 'share'],
  gal: ['view', 'click', 'share', 'download', 'preview'],
  news: ['view', 'click', 'share', 'download', 'preview']
};
const FIELD = {
  home: { view: 'hv', click: 'hc', preview: 'hp', download: 'hd', share: 'hs' },
  gal: { view: 'gv', click: 'gc', share: 'gs', download: 'gd', preview: 'gp' },
  news: { view: 'gv', click: 'gc', share: 'gs', download: 'gd', preview: 'gp' }
};
const PUBLIC_KINDS = ['gal', 'news'];

// Provenance d'une visite (classes) : les moteurs de recherche d'abord.
const SEARCH_SRC = ['google', 'bing', 'duckduckgo', 'yahoo', 'yandex', 'baidu', 'other_search'];
const SRC = SEARCH_SRC.concat(['ai', 'social', 'site', 'direct', 'other']);
const BOTS = ['google', 'bing', 'duckduckgo', 'yahoo', 'yandex', 'baidu', 'apple', 'seznam', 'naver', 'qwant', 'preview', 'other_bot'];

const HOST_RULES = [
  ['ai', /(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com|perplexity\.ai|copilot\.microsoft\.com|claude\.ai|gemini\.google\.com|you\.com|phind\.com)$/],
  ['google', /(^|\.)google\.[a-z.]{2,}$/],
  ['bing', /(^|\.)(bing\.com|msn\.com)$/],
  ['duckduckgo', /(^|\.)duckduckgo\.com$/],
  ['yahoo', /(^|\.)yahoo\.[a-z.]{2,}$/],
  ['yandex', /(^|\.)(yandex\.[a-z.]{2,}|ya\.ru)$/],
  ['baidu', /(^|\.)baidu\.com$/],
  ['other_search', /(^|\.)(ecosia\.org|qwant\.com|startpage\.com|brave\.com|seznam\.cz|naver\.com|ask\.com|aol\.com|dogpile\.com|mojeek\.com|yep\.com)$/],
  ['social', /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|threads\.net|twitter\.com|x\.com|t\.co|whatsapp\.com|wa\.me|tiktok\.com|linkedin\.com|lnkd\.in|t\.me|telegram\.org|telegram\.me|youtube\.com|youtu\.be|pinterest\.[a-z.]{2,}|reddit\.com|snapchat\.com)$/],
  ['site', /(^|\.)coeurnohuniverse\.com$/]
];
const APP_RULES = [['google', /googlequicksearchbox/], ['bing', /microsoft\.bing|bingsearch/], ['duckduckgo', /duckduckgo/], ['social', /facebook|instagram|whatsapp|telegram|twitter|tiktok|linkedin|snapchat|youtube/]];

// referrer = adresse de la page précédente ; utm = paramètre utm_source éventuel.
function classifySource(referrer, utm) {
  const ref = String(referrer || '').trim().slice(0, 300);
  if (ref) {
    const app = /^android-app:\/\/([^/]+)/i.exec(ref);
    if (app) { const pk = app[1].toLowerCase(); for (const [k, re] of APP_RULES) if (re.test(pk)) return k; return 'other'; }
    let host = '';
    try { host = new URL(ref).hostname.toLowerCase(); } catch (e) { host = ''; }
    if (host) { for (const [k, re] of HOST_RULES) if (re.test(host)) return k; return 'other'; }
  }
  const u = String(utm || '').toLowerCase().slice(0, 40);
  if (u) {
    if (SRC.includes(u)) return u;
    if (/^(fb|facebook|ig|instagram|wa|whatsapp|tg|telegram|tiktok|twitter|x|linkedin)$/.test(u)) return 'social';
    return 'other';
  }
  return 'direct';
}

// Robot (moteur de recherche ou aperçu de réseau) d'après le User-Agent ; '' = personne.
function classifyBot(ua) {
  const s = String(ua || '');
  if (!s) return '';
  if (/googlebot|google-inspectiontool|googleother|storebot-google|adsbot-google|apis-google|mediapartners-google|google-read-aloud/i.test(s)) return 'google';
  if (/bingbot|bingpreview|msnbot|adidxbot/i.test(s)) return 'bing';
  if (/duckduckbot|duckassistbot/i.test(s)) return 'duckduckgo';
  if (/slurp/i.test(s)) return 'yahoo';
  if (/yandex/i.test(s)) return 'yandex';
  if (/baiduspider/i.test(s)) return 'baidu';
  if (/applebot/i.test(s)) return 'apple';
  if (/seznambot/i.test(s)) return 'seznam';
  if (/yeti\/|naverbot/i.test(s)) return 'naver';
  if (/qwantify|qwantbot/i.test(s)) return 'qwant';
  if (/facebookexternalhit|facebot|whatsapp|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|pinterest|skypeuripreview|redditbot|embedly|vkshare/i.test(s)) return 'preview';
  if (/bot\b|crawl|spider|headless|lighthouse|pingdom|uptime|monitor|curl\/|wget\/|python-requests|axios\//i.test(s)) return 'other_bot';
  return '';
}

function int(v) { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; }

// Valide un message du navigateur ; renvoie null si quelque chose cloche.
function parseHit(b) {
  const o = b && typeof b === 'object' ? b : {};
  const id = String(o.id || '').toLowerCase();
  const kind = String(o.kind || '');
  const ev = String(o.ev || '');
  if (!ID_RE.test(id) || !KINDS[kind] || !KINDS[kind].includes(ev)) return null;
  return { id, kind, ev, ref: String(o.ref || '').slice(0, 300), utm: String(o.utm || '').slice(0, 40) };
}

// Limite par adresse (en mémoire de l'instance : aucune écriture en base pour une simple statistique).
const hits = new Map();
function allow(ip, now, limit, windowMs) {
  now = now || Date.now(); limit = limit || 150; windowMs = windowMs || 3600000;
  const k = String(ip || 'x').slice(0, 64);
  const r = hits.get(k);
  if (!r || now - r.t > windowMs) { hits.set(k, { t: now, n: 1 }); if (hits.size > 5000) hits.clear(); return true; }
  r.n += 1;
  return r.n <= limit;
}
function resetLimits() { hits.clear(); }

function ref(db, id) { return db.collection(COLL).doc(id); }

// Écrit un compteur. items = liste des médias connus (déjà nettoyée) : on ne crée jamais de document pour un identifiant inventé.
async function record(db, admin, h, items, now) {
  if (!h) return { counted: false, reason: 'invalid' };
  const it = (items || []).find((x) => x.id === h.id);
  if (!it) return { counted: false, reason: 'unknown' };
  if (h.kind === 'home' && !it.home) return { counted: false, reason: 'not-home' };
  if (PUBLIC_KINDS.includes(h.kind) && !it.gallery) return { counted: false, reason: 'not-gallery' };
  now = now || Date.now();
  const inc = admin.firestore.FieldValue.increment(1);
  const f = FIELD[h.kind][h.ev];
  const day = dayId(now);
  const data = { id: h.id, updatedAt: new Date(now).toISOString(), [f]: inc, days: { [day]: { [f]: inc } } };
  if (PUBLIC_KINDS.includes(h.kind) && h.ev === 'view') {
    const src = classifySource(h.ref, h.utm);
    data['sv_' + src] = inc;
    if (SEARCH_SRC.includes(src)) { data.gq = inc; data.days[day].gq = inc; }
  }
  await ref(db, h.id).set(data, { merge: true });
  return { counted: true };
}

// Passage d'un robot sur la page d'un média.
async function recordBot(db, admin, id, bot, items, now) {
  if (!ID_RE.test(String(id || '')) || !BOTS.includes(bot)) return { counted: false };
  if (!(items || []).some((x) => x.id === id && x.gallery)) return { counted: false };
  now = now || Date.now();
  await ref(db, id).set({ id, bots: { [bot]: { n: admin.firestore.FieldValue.increment(1), at: new Date(now).toISOString() } } }, { merge: true });
  return { counted: true };
}

function sumDays(days, field, keys) { let n = 0; keys.forEach((k) => { n += int(days && days[k] && days[k][field]); }); return n; }

// Transforme un document en chiffres lisibles (pure, testée).
function summarize(d, now) {
  d = d && typeof d === 'object' ? d : {};
  now = now || Date.now();
  const days = d.days && typeof d.days === 'object' ? d.days : {};
  const keys = (n) => { const o = []; for (let i = 0; i < n; i++) o.push(dayId(now - i * 86400000)); return o; };
  const k1 = keys(1), k7 = keys(7), k30 = keys(30);
  const src = {}; SRC.forEach((s) => { src[s] = int(d['sv_' + s]); });
  const bots = {};
  BOTS.forEach((b) => { const x = d.bots && d.bots[b]; if (x && int(x.n)) bots[b] = { n: int(x.n), at: typeof x.at === 'string' ? x.at.slice(0, 40) : '' }; });
  return {
    home: {
      views: int(d.hv), clicks: int(d.hc), previews: int(d.hp), downloads: int(d.hd), shares: int(d.hs),
      d1: sumDays(days, 'hv', k1), d7: sumDays(days, 'hv', k7), d30: sumDays(days, 'hv', k30), c7: sumDays(days, 'hc', k7)
    },
    gallery: {
      views: int(d.gv), clicks: int(d.gc), shares: int(d.gs), downloads: int(d.gd), previews: int(d.gp), search: int(d.gq),
      d1: sumDays(days, 'gv', k1), d7: sumDays(days, 'gv', k7), d30: sumDays(days, 'gv', k30), q7: sumDays(days, 'gq', k7),
      src, bots
    }
  };
}

// Lecture pour l'administrateur : ids = médias demandés (60 au plus).
async function read(db, admin, ids, now) {
  const list = Array.from(new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || '').toLowerCase()).filter((x) => ID_RE.test(x)))).slice(0, 110);
  now = now || Date.now();
  const out = {};
  if (!list.length) return { success: true, at: new Date(now).toISOString(), stats: out };
  const snaps = await db.getAll(...list.map((id) => ref(db, id)));
  const prune = [];
  snaps.forEach((s, i) => {
    const d = s.exists ? s.data() : {};
    out[list[i]] = summarize(d, now);
    const old = Object.keys((d && d.days) || {}).filter((k) => k < dayId(now - 200 * 86400000));
    if (old.length) prune.push([list[i], old]);
  });
  // Ménage discret : on retire les jours de plus de 200 jours (le document reste léger).
  for (const [id, old] of prune.slice(0, 5)) {
    try { const upd = {}; old.slice(0, 100).forEach((k) => { upd['days.' + k] = admin.firestore.FieldValue.delete(); }); await ref(db, id).update(upd); } catch (e) { /* sans importance */ }
  }
  return { success: true, at: new Date(now).toISOString(), stats: out };
}

module.exports = { COLL, ID_RE, KINDS, FIELD, SRC, SEARCH_SRC, BOTS, dayId, classifySource, classifyBot, parseHit, allow, resetLimits, record, recordBot, summarize, read };
