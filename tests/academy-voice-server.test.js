// Académie : serveur des voix professionnelles, de l'écoute du micro et de la réponse en direct (academy-tts.js, academy-ai.js, academy-study.js).
// Base Firestore factice et réseau simulé : aucune vraie clé, aucun vrai appel.
const test = require('node:test');
const assert = require('node:assert');
const T = require('../api/_lib/academy-tts');
const A = require('../api/_lib/academy-ai');
const { createAcademyStudy } = require('../api/_lib/academy-study');

function fakeDb() {
  const store = new Map();
  const key = (c, i) => c + '/' + i;
  let auto = 0;
  const FV = { arrayUnion: (...v) => ({ __op: 'union', v }), arrayRemove: (...v) => ({ __op: 'remove', v }), increment: (n) => ({ __op: 'inc', n }), serverTimestamp: () => 'TS' };
  function apply(old, patch, merge) {
    const base = merge && old ? JSON.parse(JSON.stringify(old)) : {};
    const walk = (dst, src) => Object.keys(src).forEach((k) => {
      const v = src[k];
      if (v && v.__op === 'union') dst[k] = Array.from(new Set((dst[k] || []).concat(v.v)));
      else if (v && v.__op === 'remove') dst[k] = (dst[k] || []).filter((x) => !v.v.includes(x));
      else if (v && v.__op === 'inc') dst[k] = (dst[k] || 0) + v.n;
      else if (Buffer.isBuffer(v)) dst[k] = Buffer.from(v);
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
  const db = {
    store,
    collection: (c) => Object.assign(query(c, []), {
      doc: (i) => ref(c, i || 'auto' + String(++auto).padStart(16, '0')),
      add: async (d) => { const i = 'auto' + String(++auto).padStart(16, '0'); store.set(key(c, i), d); return ref(c, i); }
    }),
    runTransaction: async (fn) => fn({ get: async (r) => r.get(), set: (r, d, o) => { r.set(d, o); }, update: (r, d) => { r.update(d); } }),
    batch: () => ({ set() {}, update() {}, delete() {}, commit: async () => {} })
  };
  return { db, FV };
}

const json = (obj, status) => ({ ok: (status || 200) < 400, status: status || 200, headers: { get: () => 'application/json' }, text: async () => JSON.stringify(obj) });
const pcm = Buffer.alloc(24000 * 2, 7);   // 1 seconde de son factice (16 bits, 24 kHz)
const geminiAudioOk = () => json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] } }] });
function wavB64(seconds) {
  const n = Math.floor(16000 * (seconds || 1)), data = Buffer.alloc(n * 2, 3), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]).toString('base64');
}

function setup(extraEnv, handler) {
  const { db, FV } = fakeDb();
  const admin = { firestore: { FieldValue: FV } };
  db.store.set('users/stud', { balance: 0 });
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ url: String(url), body, headers: init && init.headers });
    if (/\/v1beta\/models\?/.test(String(url))) return json({ models: [{ name: 'models/gemini-3.5-flash-tts', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] }] });
    return handler ? handler(url, body, calls.length) : geminiAudioOk();
  };
  const env = Object.assign({ GEMINI_API_KEY: 'k-test' }, extraEnv || {});
  const tts = T.createTts({ db, admin, ADMIN_UID: 'ADMIN', env, fetchImpl });
  return { tts, db, calls, env };
}
const generateCalls = (t) => t.calls.filter((c) => /:generateContent/.test(c.url));
const usedOf = (t, uid, f) => ((t.db.store.get('academy_ai_users/' + uid) || {})[f] || {}).n || 0;

test('aides : identifiants de voix, langues, accents, WAV', () => {
  assert.deepStrictEqual(T.parseVoiceId('g:Kore'), { engine: 'gemini', id: 'Kore' });
  assert.strictEqual(T.parseVoiceId('g:Inconnue'), null, 'voix Gemini inconnue refusée');
  assert.strictEqual(T.parseVoiceId('x:abc'), null);
  assert.strictEqual(T.parseVoiceId('e:../../etc'), null, 'identifiant ElevenLabs piégé refusé');
  assert.strictEqual(T.parseVoiceId('e:abcDEF1234567890xyz').engine, 'eleven');
  assert.strictEqual(T.supports('gemini', 'fr-FR'), true);
  assert.strictEqual(T.supports('gemini', 'sw-KE'), false);
  assert.strictEqual(T.supports('gemini', 'ln-CD'), false);
  assert.match(T.accentFor('fr-FR'), /France/i);
  assert.match(T.accentFor('fr-CA'), /Canad|Québec|Quebec/i);
  assert.match(T.accentFor('en-US'), /American/i);
  assert.match(T.accentFor('en-GB'), /British/i);
  assert.match(T.styleFor('fr-FR', true), /slowly/);
  assert.doesNotMatch(T.styleFor('fr-FR', false), /slowly/);
  const w = T.pcmToWav(Buffer.alloc(4800), 24000, 1);
  assert.strictEqual(w.toString('ascii', 0, 4), 'RIFF');
  assert.strictEqual(w.readUInt32LE(24), 24000);
  assert.strictEqual(w.length, 44 + 4800);
  assert.strictEqual(T.checkWav(Buffer.from(wavB64(1), 'base64')), true);
  assert.strictEqual(T.checkWav(Buffer.from('pas un wav')), false);
  assert.strictEqual(T.checkWav(Buffer.alloc(10)), false);
  assert.strictEqual(T.GEMINI_VOICES.length >= 10, true);
  assert.strictEqual(new Set(T.GEMINI_VOICES.map((v) => v.id)).size, T.GEMINI_VOICES.length, 'aucune voix en double');
  assert.ok(T.GEMINI_VOICES.some((v) => v.g === 'f') && T.GEMINI_VOICES.some((v) => v.g === 'm'), 'voix de femmes et d’hommes');
});

test('config : sans clé rien n’est prêt ; avec clé, 12 voix différentes et le quota du jour', async () => {
  const none = setup({ GEMINI_API_KEY: '' });
  const c0 = await none.tts.config('stud');
  assert.strictEqual(c0.ready, false); assert.strictEqual(c0.voices.length, 0); assert.strictEqual(c0.recording.ready, false);
  const t = setup();
  const c = await t.tts.config('stud');
  assert.strictEqual(c.ready, true);
  assert.strictEqual(c.voices.length, T.GEMINI_VOICES.length);
  assert.strictEqual(new Set(c.voices.map((v) => v.id)).size, c.voices.length);
  assert.ok(c.voices.every((v) => /^g:/.test(v.id) && v.name && v.trait && v.trait.fr && v.trait.en));
  ['fr', 'en', 'es', 'it', 'pt', 'de'].forEach((l) => assert.ok(c.langs.includes(l), l));
  assert.ok(!c.langs.includes('sw') && !c.langs.includes('ln'));
  assert.strictEqual(c.recording.ready, true);
  assert.strictEqual(c.quota.tts.used, 0); assert.ok(c.quota.tts.max > 0);
  const a = await t.tts.config('ADMIN');
  assert.strictEqual(a.quota.tts.unlimited, true);
});

test('tts : la voix choisie, l’accent et la diction sont demandés ; un WAV propre est renvoyé ; le quota baisse', async () => {
  const t = setup();
  const r = await t.tts.handle('stud', { op: 'tts', text: 'Bonjour, je voudrais un café.', lang: 'fr-FR', voice: 'g:Kore', slow: false });
  assert.strictEqual(r.success, true); assert.strictEqual(r.cached, false); assert.strictEqual(r.mime, 'audio/wav');
  const wav = Buffer.from(r.audio, 'base64');
  assert.strictEqual(wav.toString('ascii', 0, 4), 'RIFF'); assert.strictEqual(wav.readUInt32LE(24), 24000); assert.strictEqual(wav.length, 44 + pcm.length);
  const g = generateCalls(t)[0];
  assert.match(g.url, /gemini-3\.5-flash-tts/, 'modèle de voix trouvé automatiquement');
  assert.strictEqual(g.headers['x-goog-api-key'], 'k-test');
  assert.deepStrictEqual(g.body.generationConfig.responseModalities, ['AUDIO']);
  assert.strictEqual(g.body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Kore');
  const prompt = g.body.contents[0].parts[0].text;
  assert.match(prompt, /France/); assert.match(prompt, /Bonjour, je voudrais un café\./); assert.match(prompt, /calm, natural pace/);
  assert.strictEqual(usedOf(t, 'stud', 'tts'), 1);
  const s = await t.tts.tts('stud', { text: 'Where is the station?', lang: 'en-GB', voice: 'g:Charon', slow: true });
  assert.strictEqual(s.success, true);
  const p2 = generateCalls(t)[1].body.contents[0].parts[0].text;
  assert.match(p2, /British/); assert.match(p2, /slowly/);
});

test('tts : mémoire partagée — la même phrase ne coûte rien la deuxième fois (et la diction lente est une autre entrée)', async () => {
  const t = setup();
  const q = { text: 'Bonjour tout le monde.', lang: 'fr-FR', voice: 'g:Kore', cache: true };
  const a = await t.tts.tts('stud', q);
  assert.strictEqual(a.cached, false);
  await new Promise((r) => setTimeout(r, 5));
  const b = await t.tts.tts('stud', q);
  assert.strictEqual(b.cached, true);
  assert.strictEqual(b.audio, a.audio, 'même audio');
  assert.strictEqual(generateCalls(t).length, 1, 'un seul appel au moteur');
  assert.strictEqual(usedOf(t, 'stud', 'tts'), 1, 'la deuxième écoute ne consomme pas le quota');
  const other = await t.tts.tts('stud', Object.assign({}, q, { slow: true }));
  assert.strictEqual(other.cached, false);
  const nocache = await t.tts.tts('stud', { text: 'Texte unique du tuteur.', lang: 'fr-FR', voice: 'g:Kore' });
  assert.strictEqual(nocache.cached, false);
  assert.ok(!Array.from(t.db.store.keys()).some((k) => k.startsWith('academy_tts_cache/') && t.db.store.get(k).chars === 'Texte unique du tuteur.'.length), 'texte du tuteur non gardé');
});

test('tts : quota du jour, panne du moteur (quota rendu), clé refusée, trop sollicité, langue ou voix invalides', async () => {
  const t = setup({ ACADEMY_TTS_DAILY_FREE: '2' });
  const q = (n) => ({ text: 'Phrase numéro ' + n + '.', lang: 'fr-FR', voice: 'g:Kore' });
  await t.tts.tts('stud', q(1)); await t.tts.tts('stud', q(2));
  await assert.rejects(() => t.tts.tts('stud', q(3)), /demain/);
  const admin = await t.tts.tts('ADMIN', q(4));
  assert.strictEqual(admin.success, true, 'l’administrateur n’a pas de limite');

  const down = setup({}, () => json({ error: { message: 'boom' } }, 500));
  await assert.rejects(() => down.tts.tts('stud', { text: 'Bonjour tout le monde.', lang: 'fr-FR', voice: 'g:Kore' }), /momentanément indisponible/);
  assert.strictEqual(usedOf(down, 'stud', 'tts'), 0, 'le quota est rendu quand le moteur échoue');

  const denied = setup({}, () => json({ error: { message: 'bad key' } }, 403));
  await assert.rejects(() => denied.tts.tts('stud', { text: 'Bonjour tout le monde.', lang: 'fr-FR', voice: 'g:Kore' }), /clé/);
  const busy = setup({}, () => json({ error: { message: 'quota' } }, 429));
  await assert.rejects(() => busy.tts.tts('stud', { text: 'Bonjour tout le monde.', lang: 'fr-FR', voice: 'g:Kore' }), /sollicit/);
  assert.strictEqual(usedOf(busy, 'stud', 'tts'), 0);

  await assert.rejects(() => t.tts.tts('stud', { text: 'Habari', lang: 'sw-KE', voice: 'g:Kore' }), /langue/);
  await assert.rejects(() => t.tts.tts('stud', { text: 'Bonjour', lang: 'fr-FR', voice: 'g:Nope' }), /Voix inconnue/);
  await assert.rejects(() => t.tts.tts('stud', { text: '   ', lang: 'fr-FR', voice: 'g:Kore' }), /Rien à lire/);
  await assert.rejects(() => t.tts.tts('stud', { text: '!!! ???', lang: 'fr-FR', voice: 'g:Kore' }), /Rien à lire/);
  const nokey = setup({ GEMINI_API_KEY: '' });
  await assert.rejects(() => nokey.tts.tts('stud', { text: 'Bonjour', lang: 'fr-FR', voice: 'g:Kore' }), /pas encore activées/);
});

test('tts : texte trop long coupé, balises et consignes cachées retirées avant l’envoi', async () => {
  const t = setup();
  await t.tts.tts('stud', { text: '<b>Bonjour</b> tout le monde. ' + 'x'.repeat(2000), lang: 'fr-FR', voice: 'g:Kore' });
  const prompt = generateCalls(t)[0].body.contents[0].parts[0].text;
  assert.ok(prompt.length < T.MAX_TEXT + 1200, 'texte limité : ' + prompt.length);
  assert.doesNotMatch(prompt, /<b>/);
});

test('pron : l’enregistrement est noté mot par mot, la note est bornée et le quota rendu en cas d’échec', async () => {
  const good = { candidates: [{ content: { parts: [{ text: JSON.stringify({ heard: 'je voudrais un cafe', score: 140, words: [{ w: 'Je', ok: true }, { w: 'voudrais', ok: true }, { w: 'un', ok: true }, { w: 'café', ok: false }, { w: '', ok: true }], tip: 'Prononce bien le « é » final.' }) }] } }], usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 60 } };
  const t = setup({}, () => json(good));
  const r = await t.tts.handle('stud', { op: 'pron', audio: wavB64(2), expected: 'Je voudrais un café', lang: 'fr-FR', ui: 'fr' });
  assert.strictEqual(r.success, true); assert.strictEqual(r.score, 100, 'note bornée à 100');
  assert.strictEqual(r.words.length, 4, 'mot vide ignoré'); assert.strictEqual(r.words[3].ok, false);
  assert.match(r.tip, /é/);
  assert.strictEqual(usedOf(t, 'stud', 'rec'), 1);
  const g = generateCalls(t)[0];
  assert.strictEqual(g.body.contents[0].parts[1].inlineData.mimeType, 'audio/wav');
  assert.match(g.body.contents[0].parts[0].text, /Je voudrais un café/); assert.match(g.body.contents[0].parts[0].text, /français/);
  // invalide
  await assert.rejects(() => t.tts.pron('stud', { audio: 'AAAA', expected: 'Bonjour', lang: 'fr-FR' }), /invalide/);
  await assert.rejects(() => t.tts.pron('stud', { audio: 'x'.repeat(T.MAX_AUDIO_B64 + 10), expected: 'Bonjour' }), /trop long|invalide/);
  await assert.rejects(() => t.tts.pron('stud', { audio: wavB64(1), expected: '', lang: 'fr-FR' }), /manquante/);
  // panne
  const down = setup({}, () => json({ error: { message: 'x' } }, 500));
  await assert.rejects(() => down.tts.pron('stud', { audio: wavB64(1), expected: 'Bonjour', lang: 'fr-FR' }), /momentanément indisponible/);
  assert.strictEqual(usedOf(down, 'stud', 'rec'), 0);
});

test('stt : transcription de la dictée ; quota d’enregistrements', async () => {
  const ok = { candidates: [{ content: { parts: [{ text: '{"text":"Bonjour, comment ça va ?"}' }] } }] };
  const t = setup({ ACADEMY_REC_DAILY_FREE: '1' }, () => json(ok));
  const r = await t.tts.handle('stud', { op: 'stt', audio: wavB64(1), lang: 'fr-FR' });
  assert.strictEqual(r.text, 'Bonjour, comment ça va ?');
  await assert.rejects(() => t.tts.handle('stud', { op: 'stt', audio: wavB64(1), lang: 'fr-FR' }), /demain/);
  await assert.rejects(() => t.tts.handle('stud', { op: 'nimporte' }), /inconnue/);
});

/* ---------------- Réponse en direct (tuteur rapide) ---------------- */

function sseBody(chunks) {
  return { [Symbol.asyncIterator]: async function* () { for (const c of chunks) yield Buffer.from(c); } };
}
const anth = (o) => 'event: x\ndata: ' + JSON.stringify(o) + '\n\n';

test('lecture du flux : messages coupés en plein milieu, retours Windows, [DONE], lignes cassées', () => {
  const a = A.parseSse('data: {"a":1}\r\n\r\ndata: {"b":2}\n\ndata: {"c"');
  assert.deepStrictEqual(a.events, [{ a: 1 }, { b: 2 }]);
  assert.strictEqual(a.rest, 'data: {"c"');
  const b = A.parseSse(a.rest + ':3}\n\ndata: [DONE]\n\ndata: pas-du-json\n\n');
  assert.deepStrictEqual(b.events, [{ c: 3 }]);
  assert.strictEqual(b.rest, '');
});

test('callAIStream (Anthropic) : modèle rapide, texte transmis mot à mot, consommation enregistrée', async () => {
  const seen = [], deltas = [], usage = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, body: JSON.parse(init.body) });
    const events = [
      anth({ type: 'message_start', message: { usage: { input_tokens: 120 } } }),
      anth({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Bonjour ' } }),
      anth({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'à toi' } }),
      anth({ type: 'message_delta', usage: { output_tokens: 9 }, delta: { stop_reason: 'end_turn' } })
    ].join('');
    // le message est coupé en deux morceaux au milieu d'un événement
    return { ok: true, status: 200, body: sseBody([events.slice(0, 150), events.slice(150)]) };
  };
  const out = await A.callAIStream({ cfg: { provider: 'anthropic' }, isPlus: false, system: 'Tu es un tuteur.', messages: [{ role: 'user', text: 'Salut' }], maxTokens: 300, env: { ANTHROPIC_API_KEY: 'a' }, fetchImpl, onDelta: (d) => deltas.push(d), onUsage: (u) => usage.push(u) });
  assert.strictEqual(out, 'Bonjour à toi');
  assert.deepStrictEqual(deltas, ['Bonjour ', 'à toi']);
  assert.strictEqual(seen.length, 1);
  assert.strictEqual(seen[0].body.model, A.FAST_MODELS.anthropic);
  assert.strictEqual(seen[0].body.stream, true);
  assert.strictEqual(seen[0].body.max_tokens, 300);
  assert.deepStrictEqual(usage[0], { provider: 'anthropic', model: A.FAST_MODELS.anthropic, tokensIn: 120, tokensOut: 9, ok: true });
});

test('callAIStream (Gemini) : flux, pensée masquée ignorée, modèle rapide modifiable par l’administrateur', async () => {
  const seen = [];
  const sse = (o) => 'data: ' + JSON.stringify(o) + '\n\n';
  const fetchImpl = async (url, init) => {
    seen.push({ url: String(url), body: JSON.parse(init.body) });
    return { ok: true, status: 200, body: sseBody([
      sse({ candidates: [{ content: { parts: [{ text: 'réflexion interne', thought: true }, { text: 'Voici ' }] } }] }),
      sse({ candidates: [{ content: { parts: [{ text: 'la réponse.' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 7 } })
    ]) };
  };
  const out = await A.callAIStream({ cfg: { provider: 'gemini' }, isPlus: false, system: 'S', messages: [{ role: 'user', text: 'Q' }], maxTokens: 200, env: { GEMINI_API_KEY: 'g', ACADEMY_AI_MODEL_FAST_GEMINI: 'gemini-test-fast' }, fetchImpl });
  assert.strictEqual(out, 'Voici la réponse.');
  assert.match(seen[0].url, /gemini-test-fast:streamGenerateContent\?alt=sse/);
  assert.strictEqual(seen[0].body.generationConfig.maxOutputTokens > 200, true);
});

test('callAIStream : si le flux échoue avant le premier mot, la réponse complète prend le relais (rien n’est perdu)', async () => {
  let n = 0;
  const deltas = [];
  const fetchImpl = async (url, init) => {
    n++;
    const b = JSON.parse(init.body);
    if (b.stream) return { ok: false, status: 500, text: async () => '{}' };
    return { ok: true, status: 200, text: async () => JSON.stringify({ content: [{ type: 'text', text: 'Réponse complète.' }], usage: { input_tokens: 5, output_tokens: 3 } }) };
  };
  const out = await A.callAIStream({ cfg: { provider: 'anthropic' }, isPlus: false, system: 'S', messages: [{ role: 'user', text: 'Q' }], maxTokens: 200, env: { ANTHROPIC_API_KEY: 'a' }, fetchImpl, onDelta: (d) => deltas.push(d) });
  assert.strictEqual(out, 'Réponse complète.');
  assert.deepStrictEqual(deltas, ['Réponse complète.'], 'le texte est envoyé d’un coup');
  assert.ok(n >= 2);
});

test('callAIStream : le plafond de dépense est vérifié avant tout appel ; sans clé, message clair', async () => {
  let called = 0;
  await assert.rejects(() => A.callAIStream({ cfg: { provider: 'anthropic' }, system: 'S', messages: [{ role: 'user', text: 'Q' }], maxTokens: 100, env: { ANTHROPIC_API_KEY: 'a' }, fetchImpl: async () => { called++; return { ok: true, status: 200, body: sseBody([]) }; }, guard: async () => { throw new Error('Plafond atteint'); } }), /Plafond/);
  assert.strictEqual(called, 0);
  await assert.rejects(() => A.callAIStream({ cfg: {}, system: 'S', messages: [], maxTokens: 100, env: {}, fetchImpl: async () => ({}) }), /pas encore activé/);
});

function studySetup() {
  const { db, FV } = fakeDb();
  const admin = { firestore: { FieldValue: FV } };
  db.store.set('users/stud', { balance: 0 });
  db.store.set('courses/course12345', { ownerUid: 'teacher', title: 'Couture facile', category: 'Mode', level: 'debutant', description: 'Apprendre a coudre', chapters: [{ id: 'c1', title: 'Les aiguilles', contentType: 'texte', content: 'Une aiguille fine pour le tissu leger.' }] });
  db.store.set('course_enrollments/course12345_stud', { courseId: 'course12345', uid: 'stud' });
  const svc = createAcademyStudy({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, push: () => {} });
  process.env.ANTHROPIC_API_KEY = 'a'; delete process.env.GEMINI_API_KEY;
  return { svc, db };
}

test('assistant du cours en direct : les mots arrivent au fur et à mesure, la réponse finale est nettoyée', async () => {
  const t = studySetup();
  const urls = [];
  globalThis.fetch = async (url, init) => {
    urls.push(JSON.parse(init.body));
    return { ok: true, status: 200, body: sseBody([anth({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Une aiguille ' } }), anth({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'fine.' } }), anth({ type: 'message_delta', usage: { output_tokens: 4 }, delta: {} })]) };
  };
  const got = [];
  const r = await t.svc.study('stud', { op: 'course_tutor', courseId: 'course12345', message: 'Je ne comprends pas les aiguilles', history: [] }, { onDelta: (d) => got.push(d) });
  assert.strictEqual(r.success, true); assert.strictEqual(r.reply, 'Une aiguille fine.');
  assert.deepStrictEqual(got, ['Une aiguille ', 'fine.']);
  assert.strictEqual(urls[0].stream, true);
  assert.strictEqual(urls[0].model, A.FAST_MODELS.anthropic);
  assert.ok(urls[0].max_tokens <= 650, 'réponse courte = plus rapide');
  assert.match(urls[0].system, /Couture facile/);
});

test('assistant du cours : sans inscription, rien ne part vers l’IA ; sans flux (ancien client) la réponse reste complète', async () => {
  const t = studySetup();
  let calls = 0;
  globalThis.fetch = async () => { calls++; return { ok: true, status: 200, body: sseBody([anth({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'ok' } })]) }; };
  await assert.rejects(() => t.svc.study('stranger', { op: 'course_tutor', courseId: 'course12345', message: 'Bonjour le cours' }), /Inscris-toi/);
  assert.strictEqual(calls, 0);
  const r = await t.svc.study('stud', { op: 'course_tutor', courseId: 'course12345', message: 'Bonjour le cours' });
  assert.strictEqual(r.reply, 'ok');
});

test('assistant du cours : une panne rend le quota et le dit clairement', async () => {
  const t = studySetup();
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => '{}', body: sseBody([]) });
  await assert.rejects(() => t.svc.study('stud', { op: 'course_tutor', courseId: 'course12345', message: 'Bonjour le cours' }), /./);
  const u = t.db.store.get('academy_ai_users/stud') || {};
  const ct = u.courseTutor || {};
  assert.ok(!ct.n, 'quota rendu après la panne : ' + JSON.stringify(ct));
});
