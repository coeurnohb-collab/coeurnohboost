// api/_lib/academy-tts.js
// Voix professionnelles et micro de l'Académie (lecture à voix haute des leçons, phrases à répéter, réponses du tuteur).
// Branché dans api/payments-actions.js (action « academy_voice ») : aucune nouvelle fonction serverless.
//
// Opérations :
//   config : voix disponibles + quotas du jour (rien n'est consommé) ;
//   tts    : texte -> voix naturelle (WAV). Moteurs : Google Gemini (clé GEMINI_API_KEY déjà utilisée par le tuteur)
//            et, si l'administrateur ajoute ELEVENLABS_API_KEY, ElevenLabs (MP3). Les phrases fixes des leçons sont gardées
//            en mémoire (collection academy_tts_cache) pour ne jamais payer deux fois la même phrase ;
//   pron   : l'élève répète une phrase (enregistrement 16 kHz) -> note de 0 à 100, mots justes / à reprendre, conseil ;
//   stt    : enregistrement -> texte (quand la reconnaissance vocale du navigateur n'existe pas : navigateur intégré, iPhone, Firefox…).
// Collections ÉCRITES ET LUES PAR LE SERVEUR SEULEMENT : academy_tts_cache/{empreinte}, academy_ai_users/{uid}.tts / .rec (compteurs du jour).
// Sécurité : connexion obligatoire (vérifiée plus haut), quotas par jour et par élève, textes limités à 400 caractères,
// enregistrements limités à 600 Ko, rien n'est conservé des enregistrements de l'élève, les clés ne quittent jamais le serveur.
'use strict';

const crypto = require('crypto');
const A = require('./academy-ai');
const { createAiSpend } = require('./ai-spend');

const MAX_TEXT = 400;
const MAX_AUDIO_B64 = 820000;      // ≈ 600 Ko d'audio : ~18 s à 16 kHz
const CACHE_MAX_BYTES = 900000;    // un document Firestore ne dépasse pas 1 Mo
const QUOTA_DEFAULT = { ttsFree: 80, ttsPlus: 500, recFree: 30, recPlus: 200 };

// Langues que les moteurs lisent bien (code de base). Le swahili et le lingala ne sont pas pris en charge : l'application
// garde alors la voix de l'appareil.
const GEMINI_LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'ar', 'hi', 'id', 'ja', 'ko', 'nl', 'pl', 'ru', 'th', 'tr', 'vi', 'ro', 'uk', 'bn', 'mr', 'ta', 'te'];
const ELEVEN_LANGS = GEMINI_LANGS.concat(['zh', 'sv', 'fi', 'el', 'cs', 'da', 'hu', 'no', 'ms', 'fil', 'bg', 'hr', 'sk']);

// Voix Gemini choisies pour l'enseignement (claires, posées). Chaque voix parle toutes les langues ci-dessus.
const GEMINI_VOICES = [
  { id: 'Kore', g: 'f', trait: { fr: 'Claire et posée', en: 'Clear and steady' } },
  { id: 'Sulafat', g: 'f', trait: { fr: 'Chaleureuse', en: 'Warm' } },
  { id: 'Vindemiatrix', g: 'f', trait: { fr: 'Douce et calme', en: 'Gentle and calm' } },
  { id: 'Despina', g: 'f', trait: { fr: 'Fluide', en: 'Smooth' } },
  { id: 'Leda', g: 'f', trait: { fr: 'Jeune et dynamique', en: 'Youthful' } },
  { id: 'Achernar', g: 'f', trait: { fr: 'Légère', en: 'Soft' } },
  { id: 'Charon', g: 'm', trait: { fr: 'Pédagogue', en: 'Informative' } },
  { id: 'Orus', g: 'm', trait: { fr: 'Ferme et net', en: 'Firm' } },
  { id: 'Iapetus', g: 'm', trait: { fr: 'Très clair', en: 'Very clear' } },
  { id: 'Achird', g: 'm', trait: { fr: 'Amical', en: 'Friendly' } },
  { id: 'Algieba', g: 'm', trait: { fr: 'Fluide', en: 'Smooth' } },
  { id: 'Sadaltager', g: 'm', trait: { fr: 'Posé, expert', en: 'Knowledgeable' } }
];
const GEMINI_IDS = GEMINI_VOICES.map((v) => v.id);

// Accent demandé au moteur selon l'étiquette de langue (la voix respecte ainsi le français, l'anglais britannique ou américain…).
const ACCENTS = {
  'fr-fr': 'natural, standard French as spoken in France', 'fr-cd': 'natural, clear standard French (neutral, easy to understand for learners)', 'fr-be': 'natural French as spoken in Belgium', 'fr-ca': 'natural Canadian French', 'fr-ch': 'natural Swiss French', fr: 'natural, standard French as spoken in France',
  'en-us': 'natural American English', 'en-gb': 'natural British English (Received Pronunciation)', 'en-au': 'natural Australian English', 'en-in': 'natural Indian English', 'en-za': 'natural South African English', en: 'natural, clear English',
  'es-es': 'natural Castilian Spanish from Spain', 'es-mx': 'natural Mexican Spanish', es: 'natural, clear Spanish',
  'pt-br': 'natural Brazilian Portuguese', 'pt-pt': 'natural European Portuguese from Portugal', pt: 'natural Portuguese',
  'de-de': 'natural standard German (Hochdeutsch)', 'de-at': 'natural Austrian German', 'de-ch': 'natural Swiss Standard German', de: 'natural standard German',
  it: 'natural standard Italian', ar: 'clear Modern Standard Arabic', 'zh-cn': 'standard Mandarin Chinese', zh: 'standard Mandarin Chinese', ja: 'natural standard Japanese', ko: 'natural standard Korean', hi: 'natural Hindi', ru: 'natural Russian', nl: 'natural Dutch', tr: 'natural Turkish', id: 'natural Indonesian', pl: 'natural Polish'
};
const baseOf = (tag) => String(tag || '').toLowerCase().replace('_', '-').split('-')[0];
const fullOf = (tag) => String(tag || '').toLowerCase().replace('_', '-');
function accentFor(tag) { return ACCENTS[fullOf(tag)] || ACCENTS[baseOf(tag)] || 'natural, clear speech in the language of the text'; }

const cleanText = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const validLangTag = (v) => /^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8}){0,2}$/.test(String(v || ''));

/* ---------- WAV ---------- */
function pcmToWav(pcm, rate, channels) {
  const buf = Buffer.alloc(44 + pcm.length);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + pcm.length, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(channels || 1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2 * (channels || 1), 28); buf.writeUInt16LE(2 * (channels || 1), 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(pcm.length, 40); pcm.copy(buf, 44);
  return buf;
}
// Vérifie qu'un enregistrement envoyé par le navigateur est bien un petit WAV 16 bits (jamais n'importe quel fichier).
function checkWav(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 1000 || buf.length > 620000) return false;
  return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE' && buf.readUInt16LE(20) === 1 && buf.readUInt16LE(34) === 16;
}

/* ---------- Choix de la voix ---------- */
function parseVoiceId(v) {
  const s = String(v || '');
  if (/^g:[A-Za-z]{3,20}$/.test(s) && GEMINI_IDS.includes(s.slice(2))) return { engine: 'gemini', id: s.slice(2) };
  if (/^e:[A-Za-z0-9]{10,30}$/.test(s)) return { engine: 'eleven', id: s.slice(2) };
  return null;
}
function supports(engine, tag) { return (engine === 'eleven' ? ELEVEN_LANGS : GEMINI_LANGS).includes(baseOf(tag)); }

// Consigne de lecture : voix d'enseignant, accent exact, débit calme (ou lent pour répéter).
function styleFor(tag, slow) {
  return `Read the following text aloud in ${accentFor(tag)}, like a warm, patient and clear teacher. ${slow ? 'Speak slowly and distinctly, a little slower than normal, pronouncing every syllable clearly.' : 'Use a calm, natural pace with clear pronunciation.'} Do not add or change any words, do not read this instruction. Text:`;
}

// Classe les modèles de voix de Gemini : « flash » d'abord (rapide), versions récentes d'abord, versions finales avant les « preview ».
function rankTtsModels(models) {
  const ver = (n) => { const m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]) : 0; };
  return models.filter((m) => /tts/i.test(m) && !/live|native-audio/i.test(m)).sort((a, b) => (/flash/.test(b) ? 1 : 0) - (/flash/.test(a) ? 1 : 0) || ver(b) - ver(a) || (/preview/.test(a) ? 1 : 0) - (/preview/.test(b) ? 1 : 0));
}

function createTts({ db, admin, ADMIN_UID, env = process.env, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now() }) {
  const FV = () => admin.firestore.FieldValue;
  const spend = createAiSpend({ db, admin, ADMIN_UID });
  const userRef = (uid) => db.collection('academy_ai_users').doc(uid);
  const cacheRef = (k) => db.collection('academy_tts_cache').doc(k);
  const intEnv = (k, d) => { const n = Math.floor(Number(env[k])); return Number.isFinite(n) && n >= 0 ? n : d; };
  const limits = (plus) => ({
    tts: plus ? intEnv('ACADEMY_TTS_DAILY_PLUS', QUOTA_DEFAULT.ttsPlus) : intEnv('ACADEMY_TTS_DAILY_FREE', QUOTA_DEFAULT.ttsFree),
    rec: plus ? intEnv('ACADEMY_REC_DAILY_PLUS', QUOTA_DEFAULT.recPlus) : intEnv('ACADEMY_REC_DAILY_FREE', QUOTA_DEFAULT.recFree)
  });
  const isPlusNow = (u) => !!(u && Number(u.plusUntilMs) > now());
  const today = () => A.dayKey(now());

  async function loadUser(uid) { const s = await userRef(uid).get(); return s.exists ? s.data() : {}; }
  const used = (u, f) => (u && u[f] && u[f].day === today() ? Number(u[f].n) || 0 : 0);

  // Réserve une unité du quota du jour (transaction) ; renvoie une fonction pour la rendre si le moteur échoue.
  async function reserve(uid, field) {
    if (uid === ADMIN_UID) return async () => {};
    const ref = userRef(uid), day = today();
    await db.runTransaction(async (t) => {
      const s = await t.get(ref), u = s.exists ? s.data() : {};
      const max = limits(isPlusNow(u))[field], n = used(u, field);
      if (n >= max) throw new Error(field === 'tts'
        ? `Tu as écouté ${max} voix professionnelles aujourd'hui. Elles reviennent demain ; en attendant, la voix de ton téléphone te lit les leçons.`
        : `Tu as utilisé ${max} enregistrements aujourd'hui. Ils reviennent demain.`);
      t.set(ref, { [field]: { day, n: n + 1 }, updatedAt: new Date(now()).toISOString() }, { merge: true });
    });
    return async () => {
      try {
        await db.runTransaction(async (t) => {
          const s = await t.get(ref), u = s.exists ? s.data() : {};
          t.set(ref, { [field]: { day, n: Math.max(0, used(u, field) - 1) } }, { merge: true });
        });
      } catch (e) { /* secondaire */ }
    };
  }

  /* ---------- Réseau ---------- */
  async function fetchRaw(url, init, timeoutMs) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetchImpl(url, Object.assign({}, init, { signal: ctl.signal }));
      const type = String((r.headers && r.headers.get && r.headers.get('content-type')) || '');
      if (/json|text/i.test(type) || !r.ok) { const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (e) { /* non JSON */ } return { ok: r.ok, status: r.status, type, json: j, text }; }
      return { ok: r.ok, status: r.status, type, buf: Buffer.from(await r.arrayBuffer()) };
    } finally { clearTimeout(timer); }
  }

  /* ---------- Gemini : modèles de voix ---------- */
  let modelCache = { at: 0, list: [] };
  const TTS_FALLBACKS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-tts', 'gemini-2.5-pro-preview-tts'];
  async function ttsModels() {
    const forced = String(env.GEMINI_TTS_MODEL || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 60);
    if (forced) return [forced].concat(TTS_FALLBACKS.filter((m) => m !== forced));
    if (now() - modelCache.at < 6 * 3600 * 1000 && modelCache.list.length) return modelCache.list;
    let found = [];
    try {
      const r = await fetchRaw('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_API_KEY } }, 6000);
      const arr = (r.json && r.json.models) || [];
      found = rankTtsModels(arr.filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')).map((m) => String(m.name || '').replace(/^models\//, '')));
    } catch (e) { found = []; }
    const list = found.concat(TTS_FALLBACKS.filter((m) => !found.includes(m)));
    modelCache = { at: now(), list };
    return list;
  }

  async function geminiSpeak(text, tag, voice, slow) {
    const models = await ttsModels();
    let lastStatus = 0, lastMsg = '';
    for (const model of models.slice(0, 3)) {
      const r = await fetchRaw(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [{ text: styleFor(tag, slow) + '\n' + text }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }
        })
      }, 22000);
      lastStatus = r.status; lastMsg = r.json && r.json.error && r.json.error.message || '';
      const part = r.ok && r.json && r.json.candidates && r.json.candidates[0] && r.json.candidates[0].content && r.json.candidates[0].content.parts && r.json.candidates[0].content.parts.find((p) => p.inlineData && p.inlineData.data);
      if (part) {
        const pcm = Buffer.from(part.inlineData.data, 'base64');
        const m = /rate=(\d{4,6})/.exec(part.inlineData.mimeType || '');
        const rate = m ? Number(m[1]) : 24000;
        if (pcm.length > 2000) return { buf: pcmToWav(pcm, rate, 1), mime: 'audio/wav', model };
      }
      if (r.status === 401 || r.status === 403) throw new Error("La clé de la voix professionnelle est refusée. L'administrateur doit la vérifier.");
      if (r.status === 429) throw new Error('Les voix professionnelles sont très sollicitées. Réessaie dans une minute.');
      if (r.status !== 404 && r.status !== 400 && r.status < 500) break;
    }
    console.error('[academy-tts] gemini', lastStatus, String(lastMsg).slice(0, 200));
    throw new Error('La voix professionnelle est momentanément indisponible.');
  }

  /* ---------- ElevenLabs (facultatif) ---------- */
  let elCache = { at: 0, list: [] };
  async function elevenVoices() {
    if (!env.ELEVENLABS_API_KEY) return [];
    if (now() - elCache.at < 3600 * 1000) return elCache.list;
    let list = [];
    try {
      const r = await fetchRaw('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } }, 6000);
      list = ((r.json && r.json.voices) || []).filter((v) => v && /^[A-Za-z0-9]{10,30}$/.test(v.voice_id || '')).slice(0, 14).map((v) => {
        const l = v.labels || {};
        const g = /female|femme/i.test(l.gender || '') ? 'f' : /male|homme/i.test(l.gender || '') ? 'm' : '';
        const tr = [l.accent, l.description, l.use_case].filter(Boolean).join(' · ');
        return { id: 'e:' + v.voice_id, name: cleanText(v.name, 30), g, engine: 'eleven', trait: { fr: cleanText(tr, 40), en: cleanText(tr, 40) } };
      });
    } catch (e) { list = []; }
    elCache = { at: now(), list };
    return list;
  }
  async function elevenSpeak(text, tag, voiceId) {
    const r = await fetchRaw(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'audio/mpeg', 'xi-api-key': env.ELEVENLABS_API_KEY },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', language_code: undefined, voice_settings: { stability: 0.5, similarity_boost: 0.8 } })
    }, 22000);
    if (r.ok && r.buf && r.buf.length > 800) return { buf: r.buf, mime: 'audio/mpeg', model: 'eleven_multilingual_v2' };
    if (r.status === 401 || r.status === 403) throw new Error("La clé ElevenLabs est refusée. L'administrateur doit la vérifier.");
    if (r.status === 429) throw new Error('Les voix professionnelles sont très sollicitées. Réessaie dans une minute.');
    console.error('[academy-tts] eleven', r.status, String(r.text || '').slice(0, 200));
    throw new Error('La voix professionnelle est momentanément indisponible.');
  }

  /* ---------- Opérations ---------- */
  async function config(uid) {
    const u = await loadUser(uid), plus = isPlusNow(u), lim = limits(plus);
    const gemini = !!env.GEMINI_API_KEY, eleven = !!env.ELEVENLABS_API_KEY;
    const voices = [];
    if (eleven) (await elevenVoices()).forEach((v) => voices.push(v));
    if (gemini) GEMINI_VOICES.forEach((v) => voices.push({ id: 'g:' + v.id, name: v.id, g: v.g, engine: 'gemini', trait: v.trait }));
    const langs = Array.from(new Set((gemini ? GEMINI_LANGS : []).concat(eleven ? ELEVEN_LANGS : [])));
    return {
      success: true, ready: voices.length > 0, engines: { gemini, eleven }, voices, langs,
      quota: { tts: { used: uid === ADMIN_UID ? 0 : used(u, 'tts'), max: uid === ADMIN_UID ? 0 : lim.tts, unlimited: uid === ADMIN_UID }, rec: { used: uid === ADMIN_UID ? 0 : used(u, 'rec'), max: uid === ADMIN_UID ? 0 : lim.rec, unlimited: uid === ADMIN_UID } },
      maxText: MAX_TEXT, recording: { ready: gemini, maxSeconds: 12 }
    };
  }

  async function tts(uid, body) {
    const text = cleanText(body.text, MAX_TEXT);
    const tag = validLangTag(body.lang) ? String(body.lang) : 'fr-FR';
    if (text.length < 1) throw new Error('Rien à lire.');
    if (!/[\p{L}\p{N}]/u.test(text)) throw new Error('Rien à lire.');
    const v = parseVoiceId(body.voice);
    if (!v) throw new Error('Voix inconnue.');
    if (v.engine === 'gemini' && !env.GEMINI_API_KEY) throw new Error("Les voix professionnelles ne sont pas encore activées (clé manquante côté serveur).");
    if (v.engine === 'eleven' && !env.ELEVENLABS_API_KEY) throw new Error("Cette voix n'est pas activée.");
    if (!supports(v.engine, tag)) throw new Error('Cette langue n’a pas de voix professionnelle : la voix de ton téléphone est utilisée.');
    const slow = body.slow === true;
    const wantCache = body.cache === true && text.length <= 220;
    const key = crypto.createHash('sha1').update(['v1', v.engine, v.id, fullOf(tag), slow ? 's' : 'n', text].join('|')).digest('hex');
    if (wantCache) {
      try {
        const s = await cacheRef(key).get();
        if (s.exists && s.data().audio) {
          const d = s.data();
          return { success: true, cached: true, mime: d.mime || 'audio/wav', audio: Buffer.from(d.audio).toString('base64') };
        }
      } catch (e) { /* on génère */ }
    }
    const release = await reserve(uid, 'tts');
    let out;
    try { out = v.engine === 'eleven' ? await elevenSpeak(text, tag, v.id) : await geminiSpeak(text, tag, v.id, slow); }
    catch (e) { await release(); throw e; }
    if (wantCache && out.buf.length <= CACHE_MAX_BYTES) {
      cacheRef(key).set({ audio: out.buf, mime: out.mime, bytes: out.buf.length, engine: v.engine, voice: v.id, lang: fullOf(tag), chars: text.length, createdAt: new Date(now()).toISOString() }).catch(() => {});
    }
    return { success: true, cached: false, mime: out.mime, audio: out.buf.toString('base64') };
  }

  /* ---------- Écoute : enregistrement -> note / texte ---------- */
  async function geminiAudio(uid, kind, prompt, wavB64, timeoutMs) {
    if (!env.GEMINI_API_KEY) throw new Error("L'écoute de la voix n'est pas encore activée (clé manquante côté serveur).");
    await spend.check(uid);
    const models = [A.pickModel('gemini', {}, false, env)].concat(['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash']).filter((m, i, a) => m && a.indexOf(m) === i).slice(0, 3);
    let last = '';
    for (const model of models) {
      const r = await fetchRaw(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: 'audio/wav', data: wavB64 } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 700 } })
      }, timeoutMs || 20000);
      const parts = r.json && r.json.candidates && r.json.candidates[0] && r.json.candidates[0].content && r.json.candidates[0].content.parts;
      const um = (r.json && r.json.usageMetadata) || {};
      try { await spend.record({ uid, kind: 'other', provider: 'gemini', model, tokensIn: um.promptTokenCount || 0, tokensOut: um.candidatesTokenCount || 0, ok: !!(r.ok && parts) }); } catch (e) { /* secondaire */ }
      if (r.ok && Array.isArray(parts)) { const t = parts.map((p) => p.text || '').join(''); if (t) return A.parseJsonLoose(t); }
      last = r.status + ' ' + String(r.json && r.json.error && r.json.error.message || '').slice(0, 120);
      if (r.status === 401 || r.status === 403) throw new Error("La clé de l'écoute vocale est refusée. L'administrateur doit la vérifier.");
      if (r.status !== 404 && r.status !== 400 && r.status !== 429 && r.status < 500) break;
    }
    console.error('[academy-tts] ' + kind, last);
    throw new Error("L'écoute de la voix est momentanément indisponible. Réessaie dans un instant.");
  }
  function takeAudio(body) {
    const b64 = String(body.audio || '');
    if (!b64 || b64.length > MAX_AUDIO_B64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) throw new Error('Enregistrement invalide ou trop long.');
    const buf = Buffer.from(b64, 'base64');
    if (!checkWav(buf)) throw new Error('Enregistrement invalide.');
    return b64;
  }
  const uiLang = (v) => (A.LANGS[v] ? A.LANGS[v] : 'français');

  async function pron(uid, body) {
    const wav = takeAudio(body);
    const expected = cleanText(body.expected, 260);
    if (expected.length < 1) throw new Error('Phrase à répéter manquante.');
    const tag = validLangTag(body.lang) ? String(body.lang) : 'fr-FR';
    const release = await reserve(uid, 'rec');
    try {
      const j = await geminiAudio(uid, 'pron',
        `You are a kind, precise pronunciation coach. The learner tries to say this sentence in ${accentFor(tag)}: "${expected}". Listen to the audio. Compare what was actually said with the target sentence word by word. Be fair: ignore background noise, hesitations, accent differences that do not hurt understanding, and capitalisation. If you hear nothing intelligible, set heard to "" and score to 0.
Return ONLY JSON: {"heard":"what you heard, written normally","score":0-100,"words":[{"w":"each word of the target sentence, in order","ok":true or false}],"tip":"one short, concrete, encouraging tip (max 25 words) written in ${uiLang(body.ui)}, about the single most useful thing to fix, or praise if it was good"}`, wav, 22000);
      const words = (Array.isArray(j.words) ? j.words : []).slice(0, 60).map((w) => ({ w: cleanText(w && w.w, 40), ok: !!(w && w.ok) })).filter((w) => w.w);
      const score = Math.max(0, Math.min(100, Math.round(Number(j.score) || 0)));
      return { success: true, heard: cleanText(j.heard, 300), score, words, tip: cleanText(j.tip, 220) };
    } catch (e) { await release(); throw e; }
  }

  async function stt(uid, body) {
    const wav = takeAudio(body);
    const tag = validLangTag(body.lang) ? String(body.lang) : 'fr-FR';
    const release = await reserve(uid, 'rec');
    try {
      const j = await geminiAudio(uid, 'stt',
        `Transcribe exactly what the speaker says in this audio. The language is probably ${accentFor(tag)}. Write natural punctuation. Do not translate, do not answer, do not add anything. If nothing intelligible is said, return an empty string.
Return ONLY JSON: {"text":"the transcription"}`, wav, 20000);
      return { success: true, text: cleanText(j.text, 600) };
    } catch (e) { await release(); throw e; }
  }

  async function handle(uid, body) {
    const op = body && body.op;
    if (op === 'config') return config(uid);
    if (op === 'tts') return tts(uid, body);
    if (op === 'pron') return pron(uid, body);
    if (op === 'stt') return stt(uid, body);
    throw new Error('Opération inconnue.');
  }

  return { handle, config, tts, pron, stt };
}

module.exports = { createTts, GEMINI_VOICES, GEMINI_LANGS, ELEVEN_LANGS, accentFor, styleFor, pcmToWav, checkWav, parseVoiceId, rankTtsModels, supports, MAX_TEXT, MAX_AUDIO_B64 };
