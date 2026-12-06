// Vérification « humain » invisible (preuve de travail, sans clé) : module, programme du visiteur et branchement dans les formulaires.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Module = require('module');
const { webcrypto, createHash } = require('crypto');

const root = path.join(__dirname, '..');
const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
const FUTURE = new Date(Date.now() + 90 * 86400000).toISOString();
process.env.FIREBASE_PRIVATE_KEY = 'cle-de-test-pour-human-check';
const hc = require('../api/_lib/human-check');

// ---------- serveur de pages avec une base en mémoire (collections, where, add, compteurs) ----------
function loadServer(seed, opts) {
  opts = opts || {};
  const cols = {};
  Object.keys(seed || {}).forEach((n) => { cols[n] = new Map(Object.entries(seed[n])); });
  const col = (n) => cols[n] || (cols[n] = new Map());
  let auto = 0;
  const merge = (cur, v) => { const out = Object.assign({}, cur); Object.keys(v).forEach((k) => { const x = v[k]; out[k] = x && x.__inc ? (Number(out[k]) || 0) + x.__inc : x; }); return out; };
  const snapOf = (n, ids) => { const docs = ids.map((id) => ({ id, exists: true, data: () => col(n).get(id) })); return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) }; };
  const ref = (n, id) => ({ id, get: async () => ({ id, exists: col(n).has(id), data: () => col(n).get(id) }), set: async (v, o) => { col(n).set(id, o && o.merge ? merge(col(n).get(id) || {}, v) : v); }, update: async (v) => { col(n).set(id, merge(col(n).get(id) || {}, v)); }, delete: async () => { col(n).delete(id); } });
  const query = (n, filters, lim) => ({
    where(f, op, v) { return query(n, filters.concat([[f, v]]), lim); }, limit(k) { return query(n, filters, k); }, orderBy() { return query(n, filters, lim); },
    get: async () => { const ids = [...col(n).keys()].filter((id) => filters.every(([f, v]) => col(n).get(id)[f] === v)).slice(0, lim || 1e9); return snapOf(n, ids); }
  });
  const db = { collection: (n) => Object.assign(query(n, [], 0), { doc: (id) => ref(n, id == null ? 'auto' + (++auto) : id), add: async (v) => { const id = 'auto' + (++auto); col(n).set(id, v); return { id }; } }), getAll: async (...r) => Promise.all(r.map((x) => x.get())), batch: () => ({ set() {}, update() {}, commit: async () => {} }) };
  const admin = { firestore: Object.assign(() => db, { FieldValue: { increment: (k) => ({ __inc: k }), serverTimestamp: () => 'ts', delete: () => ({ __del: 1 }) } }) };
  const hits = new Map(), pushes = [];
  const origLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') return admin;
    if (request === './_lib/security') return {
      initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller: async () => ({ uid: 'x' }),
      enforceRateLimit: async (o) => { const k = o.scope + ':' + o.id; const n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > o.limit) { const e = new Error('Trop de demandes'); e.status = 429; throw e; } },
      cleanText: (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : ''), getClientIp: (r) => (r && r.ip) || '5.5.5.5'
    };
    if (request === './_lib/push') return { sendPushToUser: async (...a) => { pushes.push(a); } };
    if (opts.without && request === './_lib/' + opts.without) { const e = new Error("Cannot find module '" + request + "'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
    return origLoad.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/](render-site\.js|_lib[\\/][\w.-]+\.js)$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = origLoad;
  return { h, cols, pushes };
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); out.json = x; this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const SITE = (extra) => Object.assign({ slug: 'chez-paul', status: 'published', premium: true, premiumUntil: FUTURE, businessName: 'Chez Paul', tagline: 'Cuisine congolaise à Gombe', siteType: 'restaurant', template: 'classique', booking: { enabled: true }, newsletter: { enabled: true }, createdAt: '2026-11-01T10:00:00.000Z' }, extra || {});
const seed = (extra) => ({ mini_sites: { uidA: SITE(extra) } });
const lead = (h, body, ip) => call(h, { method: 'POST', ip: ip || '7.7.7.7', body: Object.assign({ action: 'lead', kind: 'site', id: 'uidA' }, body) });
const MSG = { type: 'message', name: 'Jean Mbala', contact: 'jean@gmail.com', message: 'Bonjour, avez-vous une table pour six personnes samedi soir ?', t: 9000 };

// Cherche la solution (comme le ferait le téléphone), sans réseau.
function solve(token, bits) {
  for (let n = 0; n < 5e6; n++) { if (hc.leadingZeroBits(createHash('sha256').update(token + ':' + n).digest()) >= bits) return String(n); }
  throw new Error('pas de solution');
}
const AGO = (ms) => Date.now() - ms;

test('vérification humain : un défi résolu est accepté une fois signé, frais et correct', () => {
  assert.strictEqual(hc.available(), true);
  const c = hc.issue({ bits: 10, now: AGO(3000) });
  assert.match(c.token, /^h1\.[0-9a-z]+\.[0-9a-f]{18}\.10\.[0-9a-f]{24}$/);
  const n = solve(c.token, 10);
  const v = hc.verify(c.token, n);
  assert.strictEqual(v.ok, true); assert.match(v.rand, /^[0-9a-f]{18}$/);
});

test('vérification humain : mauvaise solution, défi modifié, défi trop vieux ou trop récent, format invalide → refusés', () => {
  const c = hc.issue({ bits: 12, now: AGO(3000) });
  const good = solve(c.token, 12);
  let bad = 0; while (hc.leadingZeroBits(createHash('sha256').update(c.token + ':' + bad).digest()) >= 12) bad++;
  assert.strictEqual(hc.verify(c.token, String(bad)).reason, 'solution');
  // le robot change la difficulté ou l'heure pour se faciliter la tâche : la signature ne correspond plus
  const p = c.token.split('.');
  const easy = [p[0], p[1], p[2], '8', p[4]].join('.');
  assert.strictEqual(hc.verify(easy, solve(easy, 8)).reason, 'signature');
  const later = [p[0], (Date.now() + 5000).toString(36), p[2], p[3], p[4]].join('.');
  assert.strictEqual(hc.verify(later, '1').reason, 'signature');
  const old = hc.issue({ bits: 8, now: AGO(31 * 60 * 1000) });
  assert.strictEqual(hc.verify(old.token, solve(old.token, 8)).reason, 'expire');
  const fresh = hc.issue({ bits: 8, now: Date.now() });
  assert.strictEqual(hc.verify(fresh.token, solve(fresh.token, 8)).reason, 'trop-tot');
  ['', 'abc', 'h1.a.b.c.d', null, undefined, 42, c.token + 'x'].forEach((t) => assert.strictEqual(hc.verify(t, good).ok, false));
  ['', 'abc', '-1', '1.5', '1'.repeat(13), null].forEach((n) => assert.strictEqual(hc.verify(c.token, n).ok, false));
  assert.strictEqual(hc.leadingZeroBits(Buffer.from([0, 0, 0x10])), 19);
  assert.strictEqual(hc.leadingZeroBits(Buffer.from([0x80])), 0);
});

test('vérification humain : sans secret serveur, le service se met de côté (jamais de blocage)', () => {
  const keep = process.env.FIREBASE_PRIVATE_KEY; delete process.env.FIREBASE_PRIVATE_KEY;
  try { assert.strictEqual(hc.available(), false); assert.strictEqual(hc.issue(), null); assert.strictEqual(hc.verify('x', '1').reason, 'indisponible'); }
  finally { process.env.FIREBASE_PRIVATE_KEY = keep; }
});

test('vérification humain : le programme du visiteur trouve une solution que le serveur accepte', async () => {
  const ch = hc.issue({ bits: 10, now: AGO(4000) });
  const win = { crypto: webcrypto, TextEncoder, Promise };
  const listeners = [];
  const ctx = vm.createContext({
    window: win, crypto: webcrypto, TextEncoder, Promise, Math, Date, Uint8Array, JSON, setTimeout, clearTimeout,
    document: { addEventListener: (ev, fn) => listeners.push(ev), removeEventListener() {} },
    fetch: async (url) => { assert.match(String(url), /\/api\/render-site\?hc=1$/); return { ok: true, json: async () => ({ c: ch.token, b: ch.bits }) }; }
  });
  vm.runInContext(hc.CLIENT_JS, ctx);
  assert.ok(win.cnHuman && typeof win.cnHuman.get === 'function');
  assert.ok(listeners.includes('focusin'), 'le calcul démarre dès que la personne touche le formulaire');
  const r = await win.cnHuman.get();
  assert.strictEqual(r.h, ch.token);
  assert.strictEqual(hc.verify(r.h, r.hn).ok, true);
});

test('vérification humain : le programme du visiteur ne bloque jamais (réseau coupé, navigateur sans calcul)', async () => {
  const mk = (fetchFn, hasCrypto) => {
    const win = hasCrypto ? { crypto: webcrypto, TextEncoder, Promise } : { Promise };
    const ctx = vm.createContext({ window: win, crypto: hasCrypto ? webcrypto : undefined, TextEncoder, Promise, Math, Date, Uint8Array, setTimeout, clearTimeout, document: { addEventListener() {}, removeEventListener() {} }, fetch: fetchFn });
    vm.runInContext(hc.CLIENT_JS, ctx); return win.cnHuman;
  };
  const js = async (p) => JSON.stringify(await p);
  assert.strictEqual(await js(mk(async () => { throw new Error('hors ligne'); }, true).get()), '{}');
  assert.strictEqual(await js(mk(async () => ({ ok: false, json: async () => ({}) }), true).get()), '{}');
  assert.strictEqual(await js(mk(async () => ({ ok: true, json: async () => ({}) }), true).get()), '{}', 'service sans secret : défi vide');
  assert.strictEqual(await js(mk(async () => { throw new Error('ne doit pas être appelé'); }, false).get()), '{}', 'navigateur sans calcul');
});

test('formulaires : défi, preuve valide, preuve réutilisée ou fausse, preuve absente', async () => {
  const { h, cols } = loadServer(seed());
  // défi : signé, jamais mis en cache
  const d = await call(h, { query: { hc: '1' } });
  assert.strictEqual(d.status, 200); assert.strictEqual(d.headers['Cache-Control'], 'no-store');
  const j = JSON.parse(d.body || JSON.stringify(d.json || {}));
  assert.ok(j.c && j.b >= 8, 'le défi est fourni');
  assert.strictEqual(hc.verify(j.c, '1').reason === 'forme', false);
  // la page du site contient le programme du visiteur
  const page = await call(h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(page.status, 200);
  assert.ok(String(page.body).includes('window.cnHuman=') && String(page.body).includes('/api/render-site?hc=1'), 'la page du site contient le programme du visiteur');

  const count = () => [...(cols.site_leads || new Map()).values()].length;
  const mk = (bits, ago) => { const c = hc.issue({ bits: bits || 8, now: AGO(ago || 5000) }); return { h: c.token, hn: solve(c.token, bits || 8) }; };
  const p1 = mk();
  let r = await lead(h, Object.assign({}, MSG, { message: 'Bonjour, une table pour six personnes samedi soir ?' }, p1), '9.1.1.1');
  assert.strictEqual(r.status, 200); assert.strictEqual(count(), 1, 'preuve valide : message enregistré');
  // même preuve rejouée : silencieusement ignorée (réponse « envoyé »)
  r = await lead(h, Object.assign({}, MSG, { message: 'Un deuxième message avec la même preuve, merci beaucoup.' }, p1), '9.1.1.2');
  assert.strictEqual(r.status, 200); assert.strictEqual(count(), 1, 'preuve déjà utilisée : rien enregistré');
  // preuve fausse
  r = await lead(h, Object.assign({}, MSG, { message: 'Message avec une preuve inventée par un robot.', h: 'h1.zz.aaaaaaaaaaaaaaaaaa.8.bbbbbbbbbbbbbbbbbbbbbbbb', hn: '5' }), '9.1.1.3');
  assert.strictEqual(r.status, 200); assert.strictEqual(count(), 1, 'preuve fausse : rien enregistré');
  // preuve absente : un vrai message normal passe quand même (jamais bloquant)
  r = await lead(h, Object.assign({}, MSG, { message: 'Bonjour, je voudrais réserver pour dimanche midi, merci.' }), '9.1.1.4');
  assert.strictEqual(r.status, 200); assert.strictEqual(count(), 2, 'sans preuve : message normal enregistré');
  // preuve absente + contenu limite (2 liens) : jugé plus sévèrement
  r = await lead(h, Object.assign({}, MSG, { message: 'Voir http://a.ru et http://b.ru pour une offre', contact: 'x@gmail.com' }), '9.1.1.5');
  assert.strictEqual(count(), 2, 'sans preuve : contenu limite refusé');
  const p2 = mk();
  r = await lead(h, Object.assign({}, MSG, { message: 'Voir http://a.ru et http://b.ru pour une offre', contact: 'x@gmail.com' }, p2), '9.1.1.6');
  assert.strictEqual(count(), 3, 'avec preuve : même contenu limite accepté (seuil normal)');
  // preuve expirée : traitée comme absente, jamais comme un robot
  const old = hc.issue({ bits: 8, now: AGO(40 * 60 * 1000) });
  r = await lead(h, Object.assign({}, MSG, { message: 'Message envoyé après une longue attente, bonne journée.', h: old.token, hn: solve(old.token, 8) }), '9.1.1.7');
  assert.strictEqual(count(), 4, 'preuve expirée : message normal enregistré');
  // compteurs du jour
  const stats = [...(cols.spam_stats || new Map()).values()][0] || {};
  assert.ok((stats.r_preuve || 0) >= 2, 'preuve fausse et rejouée comptées'); assert.ok((stats['r_sans-preuve'] || 0) >= 1);
});

test('formulaires : un site sans secret serveur fonctionne exactement comme avant', async () => {
  const keep = process.env.FIREBASE_PRIVATE_KEY; delete process.env.FIREBASE_PRIVATE_KEY;
  try {
    const { h, cols } = loadServer(seed());
    const d = await call(h, { query: { hc: '1' } });
    assert.strictEqual(d.status, 200); assert.deepStrictEqual(JSON.parse(d.body || JSON.stringify(d.json || {})), {});
    const r = await lead(h, Object.assign({}, MSG), '9.2.2.2');
    assert.strictEqual(r.status, 200); assert.strictEqual([...(cols.site_leads || new Map()).values()].length, 1);
  } finally { process.env.FIREBASE_PRIVATE_KEY = keep; }
});

test('signalements : sans preuve, enregistrés mais l’administrateur n’est pas dérangé ; preuve fausse ignorée', async () => {
  const { h, cols, pushes } = loadServer(seed());
  const rep = (body, ip) => call(h, { method: 'POST', ip, body: Object.assign({ action: 'site_report', id: 'uidA', reason: 'spam', message: 'Ce site me semble douteux' }, body) });
  let r = await rep({}, '9.3.3.1');
  assert.strictEqual(r.status, 200);
  assert.strictEqual([...(cols.site_reports || new Map()).values()].length, 1);
  assert.strictEqual([...(cols.site_reports || new Map()).values()][0].verified, false);
  assert.strictEqual(pushes.length, 0, 'sans preuve : pas de notification');
  const c = hc.issue({ bits: 8, now: AGO(5000) });
  r = await rep({ h: c.token, hn: solve(c.token, 8) }, '9.3.3.2');
  assert.strictEqual(r.status, 200);
  const all = [...(cols.site_reports || new Map()).values()];
  assert.strictEqual(all.length, 2); assert.strictEqual(all[1].verified, true); assert.ok(pushes.length >= 1, 'avec preuve : l’administrateur est averti');
  r = await rep({ h: 'h1.a.bbbbbbbbbbbbbbbbbb.8.cccccccccccccccccccccccc', hn: '3' }, '9.3.3.3');
  assert.strictEqual(r.status, 200); assert.strictEqual([...(cols.site_reports || new Map()).values()].length, 2, 'preuve fausse : rien enregistré');
});

test('vérification humain : aucun accès réseau ni base dans le module, aucun secret affiché', () => {
  const code = fs.readFileSync(path.join(root, 'api/_lib/human-check.js'), 'utf8');
  assert.ok(!/require\(['"](https?|http|net|firebase-admin|node-fetch)['"]\)/.test(code));
  assert.ok(!/console\./.test(code), 'rien n’est écrit dans les journaux');
  // le programme du visiteur ne contient aucun secret
  assert.ok(!/FIREBASE_PRIVATE_KEY/.test(hc.CLIENT_JS));
});
