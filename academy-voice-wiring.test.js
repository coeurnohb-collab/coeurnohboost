// Branchement réel : le vrai api/_lib/payments-core.js est chargé (faux firebase-admin, faux réseau) et reçoit de vraies requêtes
// academy_voice (voix, micro) et academy_study en direct (lignes NDJSON). Vérifie : identité, limite de fréquence, flux, erreurs.
const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

const store = new Map();
const key = (c, i) => c + '/' + i;
let auto = 0;
const FV = { arrayUnion: (...v) => ({ __op: 'union', v }), arrayRemove: (...v) => ({ __op: 'remove', v }), increment: (n) => ({ __op: 'inc', n }), serverTimestamp: () => 'TS', delete: () => ({ __op: 'del' }) };
function apply(old, patch, merge) {
  const base = merge && old ? JSON.parse(JSON.stringify(old)) : {};
  const walk = (dst, src) => Object.keys(src).forEach((k) => {
    const v = src[k];
    if (v && v.__op === 'union') dst[k] = Array.from(new Set((dst[k] || []).concat(v.v)));
    else if (v && v.__op === 'remove') dst[k] = (dst[k] || []).filter((x) => !v.v.includes(x));
    else if (v && v.__op === 'inc') dst[k] = (dst[k] || 0) + v.n;
    else if (v && v.__op === 'del') delete dst[k];
    else if (Buffer.isBuffer(v)) dst[k] = Buffer.from(v);
    else if (v instanceof Date) dst[k] = v.toISOString();
    else if (v && typeof v === 'object' && !Array.isArray(v) && merge && dst[k] && typeof dst[k] === 'object') walk(dst[k], v);
    else dst[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
  });
  walk(base, patch);
  return base;
}
const clone = (d) => { const o = {}; Object.keys(d).forEach((k) => { o[k] = Buffer.isBuffer(d[k]) ? Buffer.from(d[k]) : JSON.parse(JSON.stringify(d[k] === undefined ? null : d[k])); }); return o; };
const snap = (c, i) => { const d = store.get(key(c, i)); return { id: i, exists: !!d, data: () => (d ? clone(d) : undefined), ref: ref(c, i) }; };
const ref = (c, i) => ({
  id: i, get: async () => snap(c, i),
  set: async (d, o) => { store.set(key(c, i), apply(store.get(key(c, i)), d, !!(o && o.merge))); },
  update: async (d) => { if (!store.has(key(c, i))) throw new Error('no doc'); store.set(key(c, i), apply(store.get(key(c, i)), d, true)); },
  delete: async () => { store.delete(key(c, i)); }
});
const query = (c, filters) => ({
  where: (f, op, v) => query(c, filters.concat([[f, op, v]])), orderBy: () => query(c, filters), limit: () => query(c, filters),
  get: async () => { const docs = Array.from(store.entries()).filter(([k, d]) => k.startsWith(c + '/') && filters.every(([f, , v]) => d[f] === v)).map(([k]) => snap(c, k.split('/')[1])); return { size: docs.length, empty: !docs.length, docs, forEach: (fn) => docs.forEach(fn) }; }
});
const fakeDb = {
  collection: (c) => Object.assign(query(c, []), {
    doc: (i) => ref(c, i || 'auto' + String(++auto).padStart(16, '0')),
    add: async (d) => { const i = 'auto' + String(++auto).padStart(16, '0'); store.set(key(c, i), d); return ref(c, i); }
  }),
  runTransaction: async (fn) => fn({ get: async (r) => r.get(), set: (r, d, o) => { r.set(d, o); }, update: (r, d) => { r.update(d); } }),
  batch: () => ({ set() {}, update() {}, delete() {}, commit: async () => {} })
};
const fakeAdmin = {
  apps: [1], credential: { cert: () => ({}) },
  firestore: Object.assign(() => fakeDb, { FieldValue: FV, Timestamp: { fromDate: (d) => d, now: () => new Date() } }),
  auth: () => ({ verifyIdToken: async (t) => { if (!/^tok-/.test(t)) throw new Error('bad'); return { uid: t.slice(4) }; } }),
  messaging: () => ({ send: async () => '', sendEachForMulticast: async () => ({ responses: [] }) })
};
const origLoad = Module._load;
Module._load = function (req) { if (req === 'firebase-admin') return fakeAdmin; return origLoad.apply(this, arguments); };
process.env.GEMINI_API_KEY = 'k-test'; delete process.env.ANTHROPIC_API_KEY; process.env.__NO_WAIT = '1';
const handler = require('../api/_lib/payments-core.js');
Module._load = origLoad;

function mkRes() {
  const r = { code: 200, headers: {}, writes: [], body: null, ended: false };
  r.status = (c) => { r.code = c; return r; };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; };
  r.flushHeaders = () => {};
  r.json = (o) => { r.body = o; r.ended = true; return r; };
  r.write = (s) => { r.writes.push(String(s)); return true; };
  r.end = () => { r.ended = true; };
  return r;
}
const call = async (uid, body) => { const res = mkRes(); await handler({ method: 'POST', headers: {}, body: Object.assign({ idToken: uid ? 'tok-' + uid : undefined }, body) }, res); return res; };

const json = (obj, status) => ({ ok: (status || 200) < 400, status: status || 200, headers: { get: () => 'application/json' }, text: async () => JSON.stringify(obj) });
const pcm = Buffer.alloc(24000 * 2, 7);
const sse = (o) => 'data: ' + JSON.stringify(o) + '\n\n';
function geminiStream(words) {
  return { ok: true, status: 200, body: { [Symbol.asyncIterator]: async function* () { for (const w of words) yield Buffer.from(sse({ candidates: [{ content: { parts: [{ text: w }] } }] })); } } };
}
let aiMode = 'ok';
globalThis.fetch = async (url) => {
  const u = String(url);
  if (/\/v1beta\/models\?/.test(u)) return json({ models: [{ name: 'models/gemini-3.5-flash-tts', supportedGenerationMethods: ['generateContent'] }] });
  if (/:generateContent/.test(u) && /tts/.test(u)) return json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] } }] });
  if (/:streamGenerateContent/.test(u)) { if (aiMode === 'down') return { ok: false, status: 500, text: async () => '{}', body: { [Symbol.asyncIterator]: async function* () {} } }; return geminiStream(['Une aiguille ', 'fine, ', 'pour le tissu léger.']); }
  if (/:generateContent/.test(u)) return { ok: aiMode !== 'down', status: aiMode === 'down' ? 500 : 200, headers: { get: () => 'application/json' }, text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Réponse complète.' }] } }] }) };
  return json({}, 404);
};
store.set('users/stud', { balance: 0 });
store.set('courses/course12345', { ownerUid: 'teacher', title: 'Couture facile', category: 'Mode', level: 'debutant', description: 'Apprendre a coudre', chapters: [{ id: 'c1', title: 'Les aiguilles', contentType: 'texte', content: 'Une aiguille fine pour le tissu leger.' }] });
store.set('course_enrollments/course12345_stud', { courseId: 'course12345', uid: 'stud' });

test('voix : sans connexion → 401 ; mauvaise méthode → 405', async () => {
  const r = await call(null, { action: 'academy_voice', op: 'config' });
  assert.strictEqual(r.code, 401);
  const bad = mkRes(); await handler({ method: 'GET', headers: {}, body: {} }, bad);
  assert.strictEqual(bad.code, 405);
});

test('voix : config puis lecture d’une phrase, par le vrai gestionnaire', async () => {
  const c = await call('stud', { action: 'academy_voice', op: 'config' });
  assert.strictEqual(c.code, 200);
  assert.strictEqual(c.body.success, true); assert.strictEqual(c.body.ready, true);
  assert.ok(c.body.voices.length >= 10);
  const t = await call('stud', { action: 'academy_voice', op: 'tts', text: 'Bonjour, je voudrais un café.', lang: 'fr-FR', voice: 'g:Kore' });
  assert.strictEqual(t.code, 200); assert.strictEqual(t.body.success, true); assert.strictEqual(t.body.mime, 'audio/wav');
  assert.strictEqual(Buffer.from(t.body.audio, 'base64').toString('ascii', 0, 4), 'RIFF');
  const bad = await call('stud', { action: 'academy_voice', op: 'inconnue' });
  assert.strictEqual(bad.body.success, false); assert.match(bad.body.error, /inconnue/);
  const lang = await call('stud', { action: 'academy_voice', op: 'tts', text: 'Habari', lang: 'sw-KE', voice: 'g:Kore' });
  assert.strictEqual(lang.body.success, false); assert.match(lang.body.error, /langue/);
});

test('voix : la limite de fréquence (240 par 10 minutes) renvoie 429 avec Retry-After', async () => {
  let last;
  for (let i = 0; i < 241; i++) last = await call('spammer', { action: 'academy_voice', op: 'config' });
  assert.strictEqual(last.code, 429);
  assert.ok(Number(last.headers['retry-after']) >= 1);
  const other = await call('calm', { action: 'academy_voice', op: 'config' });
  assert.strictEqual(other.code, 200, 'une autre personne n’est pas bloquée');
});

test('tuteur en direct : les mots arrivent en lignes NDJSON puis une ligne « end » avec la réponse finale', async () => {
  aiMode = 'ok';
  const r = await call('stud', { action: 'academy_study', op: 'course_tutor', stream: true, courseId: 'course12345', message: 'Explique-moi les aiguilles', history: [] });
  assert.strictEqual(r.code, 200);
  assert.match(r.headers['content-type'], /application\/x-ndjson/);
  assert.match(r.headers['cache-control'], /no-store/);
  assert.strictEqual(r.ended, true);
  const lines = r.writes.join('').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const ds = lines.filter((l) => l.t === 'd');
  assert.ok(ds.length >= 2, 'plusieurs morceaux : ' + ds.length);
  assert.strictEqual(lines[lines.length - 1].t, 'end');
  assert.strictEqual(lines[lines.length - 1].success, true);
  assert.strictEqual(ds.map((l) => l.x).join(''), 'Une aiguille fine, pour le tissu léger.');
  assert.strictEqual(lines[lines.length - 1].reply, 'Une aiguille fine, pour le tissu léger.');
});

test('tuteur en direct : une erreur (non inscrit) arrive proprement dans la ligne « end », sans crash', async () => {
  const r = await call('stranger', { action: 'academy_study', op: 'course_tutor', stream: true, courseId: 'course12345', message: 'Bonjour le cours' });
  assert.strictEqual(r.code, 200);
  const lines = r.writes.join('').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0].t, 'end'); assert.strictEqual(lines[0].success, false); assert.match(lines[0].error, /Inscris-toi/);
  assert.strictEqual(r.ended, true);
});

test('tuteur en direct : sans « stream » (ancienne version de l’application) la réponse JSON habituelle est renvoyée', async () => {
  aiMode = 'ok';
  const r = await call('stud', { action: 'academy_study', op: 'course_tutor', courseId: 'course12345', message: 'Explique-moi les aiguilles' });
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.writes.length, 0);
  assert.strictEqual(r.body.success, true); assert.ok(r.body.reply.length > 5);
});

test('tuteur en direct : le flux demandé pour une autre opération reste une réponse JSON normale', async () => {
  const r = await call('stud', { action: 'academy_study', op: 'cours_inconnu', stream: true });
  assert.strictEqual(r.writes.length, 0);
  assert.strictEqual(r.body.success, false);
});
