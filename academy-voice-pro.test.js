// Académie : voix professionnelles, micro et note de prononciation (academy-voice.js).
// Le module est exécuté tel quel dans un contexte isolé, avec un faux serveur, un faux lecteur audio, une fausse synthèse vocale,
// une fausse reconnaissance vocale et un faux micro : on vérifie les vrais échanges (requêtes, lecture, secours, notes).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(root, 'academy-voice.js'), 'utf8');
const tick = (n) => new Promise((r) => setTimeout(r, n || 15));
const RealDate = Date;

const PRO_CONFIG = {
  success: true, ready: true, engines: { gemini: true, eleven: false },
  voices: [
    { id: 'g:Kore', name: 'Kore', g: 'f', engine: 'gemini', trait: { fr: 'Claire et posée', en: 'Clear and steady' } },
    { id: 'g:Charon', name: 'Charon', g: 'm', engine: 'gemini', trait: { fr: 'Pédagogue', en: 'Informative' } }
  ],
  langs: ['fr', 'en', 'es', 'it', 'pt', 'de'],
  quota: { tts: { used: 3, max: 80, unlimited: false }, rec: { used: 0, max: 30, unlimited: false } },
  maxText: 400, recording: { ready: true, maxSeconds: 12 }
};

// Construit un environnement de navigateur simulé. opts : { voices, store, noAuth, server(body) -> réponse, sr (script de reconnaissance), mic, tts }
function env(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.store || {});
  const requests = [], utterances = [], audios = [], toasts = [], listeners = {};
  let clock = 1700000000000;
  function FakeDate(...a) { return new RealDate(...(a.length ? a : [clock])); }
  FakeDate.now = () => clock;
  const ctx = {
    console, Promise, Date: FakeDate, Math, JSON, Object, Array, String, Number, RegExp, Intl, Uint8Array, Float32Array, Int16Array, ArrayBuffer, DataView,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'), btoa: (s) => Buffer.from(s, 'binary').toString('base64'), Blob,
    URL: { createObjectURL: () => 'blob:fake', revokeObjectURL() {} },
    // les longs délais (secours de 9 s, attente de 2,2 s) ne partent jamais : le test reste rapide et propre
    setTimeout: (f, ms) => (ms >= 1000 ? 0 : setTimeout(f, ms)), clearTimeout: (t) => { if (t) clearTimeout(t); },
    currentLang: opts.lang || 'fr', showToast: (m) => toasts.push(m)
  };
  ctx.window = ctx;
  ctx.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  ctx.CustomEvent = function (n, o) { this.type = n; this.detail = o && o.detail; };
  ctx.document = {
    addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
    removeEventListener: (n, f) => { listeners[n] = (listeners[n] || []).filter((x) => x !== f); },
    dispatchEvent: (e) => { (listeners[e.type] || []).slice().forEach((f) => f(e)); },
    getElementById: () => null, querySelector: () => null, body: {}, head: {}
  };
  ctx.navigator = { onLine: true, connection: { saveData: !!opts.saveData } };
  if (!opts.noAuth) ctx.auth = { currentUser: { getIdToken: async () => 'token-test' } };
  ctx.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push(Object.assign({ url, action: body.action }, body));
    const reply = opts.server ? await opts.server(body) : (body.op === 'config' ? PRO_CONFIG : { success: false, error: 'non prévu' });
    const copy = JSON.parse(JSON.stringify(reply));   // chaque réponse est une copie : le module peut modifier la sienne
    return { json: async () => copy };
  };
  if (opts.tts !== false) {
    ctx.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(ctx, 'speechSynthesis', {
      configurable: true,
      value: { getVoices: () => opts.voices || [], speak(u) { utterances.push(u); setTimeout(() => u.onend && u.onend(), 0); }, cancel() {}, addEventListener() {}, removeEventListener() {} }
    });
  }
  if (opts.audio !== false) {
    ctx.Audio = function () {
      const a = { src: '', playbackRate: 1, played: [], setAttribute() {}, pause() {}, removeAttribute() { a.src = ''; }, load() {}, play() { a.played.push(a.src); return Promise.resolve(); } };
      audios.push(a); return a;
    };
  }
  // Reconnaissance vocale simulée : opts.sr = [{ interim }, { final: [...] } | { error }]
  if (opts.sr) {
    ctx.webkitSpeechRecognition = function () {
      const r = this;
      r.start = function () {
        setTimeout(() => {
          r.onstart && r.onstart();
          opts.sr.forEach((step) => {
            if (step.error) { r.onerror && r.onerror({ error: step.error }); return; }
            const res = (step.final || [step.interim]).map((t) => ({ transcript: t })); res.isFinal = !!step.final;
            r.onresult && r.onresult({ results: [res] });
          });
          r.onend && r.onend();
        }, 0);
      };
      r.stop = function () {}; r.abort = function () {};
    };
  }
  // Micro simulé (enregistrement)
  const mic = { procs: [], stopped: 0 };
  if (opts.mic) {
    ctx.AudioContext = function () {
      this.sampleRate = 48000; this.destination = {};
      this.resume = () => {}; this.close = () => {};
      this.createMediaStreamSource = () => ({ connect() {}, disconnect() {} });
      this.createGain = () => ({ gain: { value: 1 }, connect() {} });
      this.createScriptProcessor = () => { const p = { connect() {}, disconnect() {}, onaudioprocess: null }; mic.procs.push(p); return p; };
    };
    ctx.navigator.mediaDevices = { getUserMedia: async () => ({ getTracks: () => [{ stop() { mic.stopped++; } }] }) };
  }
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'academy-voice.js' });
  return { V: ctx.CNVoice, ctx, store, requests, utterances, audios, toasts, mic, advance: (ms) => { clock += ms; }, fire: (n, d) => ctx.document.dispatchEvent({ type: n, detail: d }) };
}
const voice = (name, lang, extra) => Object.assign({ name, lang, voiceURI: name + '|' + lang, localService: true, default: false }, extra || {});
const chunkOf = (n, amp) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = amp * Math.sin(i / 7); return { inputBuffer: { getChannelData: () => a } }; };
const fakeWav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt '), Buffer.alloc(2000)]).toString('base64');

test('liste des voix de l’appareil : une même voix n’apparaît qu’une seule fois, 6 au plus, noms uniques', () => {
  const voices = [
    voice('fr-fr-x-fra-local', 'fr-FR'), voice('fr-fr-x-fra-network', 'fr-FR', { localService: false }),
    voice('fr-fr-x-frb-local', 'fr-FR'), voice('fr-fr-x-frb-network', 'fr-FR', { localService: false }),
    voice('fr-fr-x-frc-local', 'fr-FR'), voice('fr-fr-x-frd-local', 'fr-FR'), voice('fr-fr-x-frd-network', 'fr-FR', { localService: false }),
    voice('Google français', 'fr-FR', { localService: false }), voice('Google français', 'fr-FR', { localService: false }),
    voice('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', { localService: false }),
    voice('Microsoft Henri Online (Natural) - French (France)', 'fr-FR', { localService: false }),
    voice('Thomas', 'fr-FR'), voice('Amelie', 'fr-CA'), voice('Samantha', 'en-US')
  ];
  const { V } = env({ voices });
  const L = V.list('fr-FR');
  assert.ok(L.length >= 4 && L.length <= 6, 'entre 4 et 6 voix, pas 14 : ' + L.length);
  assert.strictEqual(new Set(L.map((x) => x.key)).size, L.length, 'aucune voix en double');
  assert.strictEqual(new Set(L.map((x) => x.label)).size, L.length, 'noms tous différents');
  ['fra', 'frb', 'frc', 'frd'].forEach((k) => assert.ok(L.filter((x) => x.key.endsWith('|' + k)).length <= 1, 'variante ' + k + ' une seule fois'));
  L.filter((x) => /-x-fr[ab]-/.test(x.v.name)).forEach((x) => assert.strictEqual(x.v.localService, false, 'la version réseau (meilleure) est gardée'));
  assert.ok(L.every((x) => x.v.lang.toLowerCase().startsWith('fr')), 'seulement le français');
});

test('liste des voix : la voix choisie par l’élève reste dans la liste, même si elle est classée plus bas', () => {
  const voices = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'].map((n, i) => voice(n, 'fr-FR', { localService: i < 6 ? false : true }));
  const { V } = env({ voices });
  assert.strictEqual(V.list('fr-FR').length, 6);
  const low = voices[7];
  V.choose('fr-FR', low.voiceURI);
  const L = V.list('fr-FR');
  assert.ok(L.some((x) => x.id === low.voiceURI), 'voix choisie conservée');
  assert.strictEqual(V.pick('fr-FR').voice.name, 'Hotel');
});

test('chunks : le premier groupe est plus court pour que le son démarre plus vite', () => {
  const { V } = env();
  const text = 'Un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit. Dix-neuf vingt vingt et un vingt-deux vingt-trois vingt-quatre vingt-cinq vingt-six vingt-sept vingt-huit vingt-neuf trente.';
  const normal = V.chunks(text, 190);
  const fast = V.chunks(text, 190, 60);
  assert.ok(fast[0].length <= 60 + 60, 'premier groupe court');
  assert.ok(fast[0].length < normal[0].length, 'plus court que le découpage normal');
  assert.strictEqual(fast.join(' ').replace(/\s+/g, ' '), text, 'aucun mot perdu');
});

test('note de prononciation : tolérante (accents, apostrophes, petite erreur) et mot par mot', () => {
  const { V } = env();
  const a = V.compare('Buenos días, ¿cómo estás?', 'buenos dias como estas');
  assert.strictEqual(a.score, 100); assert.ok(a.words.every((w) => w.ok));
  const b = V.compare('Je voudrais un café s’il vous plaît', 'je voudrais un cafe s\'il vous plait');
  assert.strictEqual(b.score, 100);
  const c = V.compare('Buenos días, ¿cómo estás?', 'buenos dias');
  assert.strictEqual(c.score, 50);
  assert.deepStrictEqual(Array.from(c.words, (w) => w.ok), [true, true, false, false]);
  const d = V.compare('Where is the train station?', 'where is the strain station');
  assert.ok(d.score >= 90, 'une lettre de différence sur un mot long reste très bon : ' + d.score);
  assert.strictEqual(V.compare('Where is the train station?', 'hello').score, 0);
  assert.strictEqual(V.compare('Where is the train station?', '').score, 0);
  const e = V.compare('Guten Morgen', 'guten morgen guten morgen ich bin');
  assert.ok(e.score < 100 && e.score >= 60, 'des mots en trop baissent un peu la note : ' + e.score);
  const best = V.bestOf('Je voudrais un café', ['je voudrais un chat', 'je voudrais un café']);
  assert.strictEqual(best.text, 'je voudrais un café');
  assert.ok(V.tip({ score: 95, words: [] }).length > 5);
  assert.match(V.tip({ score: 60, words: [{ w: 'café', ok: false }] }), /café/);
});

test('voix pro : le serveur est interrogé, la voix choisie et la vitesse sont envoyées, le lecteur audio joue', async () => {
  const E = env({ voices: [voice('Google français', 'fr-FR')] });
  assert.strictEqual(await E.V.initPro(), true);
  assert.strictEqual(E.V.proInfo().voices.length, 2);
  let ended = null, started = 0, waited = 0, plan = '';
  E.V.speak('Bonjour tout le monde. Comment vas-tu aujourd’hui ?', 'fr-FR', { cache: true, onwait: () => waited++, onstart: () => started++, onplan: (p) => { plan = p; }, onend: (e) => { ended = e; } });
  await tick();
  const tts = E.requests.filter((r) => r.op === 'tts');
  assert.ok(tts.length >= 1, 'demande au serveur');
  assert.strictEqual(tts[0].action, 'academy_voice');
  assert.strictEqual(tts[0].voice, 'g:Kore');
  assert.strictEqual(tts[0].lang, 'fr-FR');
  assert.strictEqual(tts[0].slow, false);
  assert.strictEqual(tts[0].cache, true);
  assert.strictEqual(tts[0].idToken, 'token-test');
  assert.strictEqual(plan, 'pro');
  assert.strictEqual(waited, 1, 'le bouton peut afficher « chargement »');
});

test('voix pro : lecture complète, enchaînement des groupes, puis fin', async () => {
  const E = env({ server: async (b) => (b.op === 'config' ? PRO_CONFIG : { success: true, cached: false, mime: 'audio/wav', audio: fakeWav }) });
  await E.V.initPro();
  const long = ('Voici une phrase assez longue pour devenir plusieurs groupes de lecture. ').repeat(8).trim();
  let ended = null, started = 0, plan = '';
  E.V.speak(long, 'fr-FR', { onstart: () => started++, onplan: (p) => { plan = p; }, onend: (e) => { ended = e; } });
  await tick(40);
  assert.strictEqual(plan, 'pro');
  const a = E.audios[0];
  assert.ok(a, 'élément audio créé');
  assert.strictEqual(started, 1);
  const n = E.requests.filter((r) => r.op === 'tts').length;
  assert.ok(n >= 2, 'plusieurs groupes préparés à l’avance : ' + n);
  assert.strictEqual(a.src, 'blob:fake');
  // chaque groupe se termine, le suivant démarre, le dernier termine la lecture
  let guard = 0;
  while (ended === null && guard++ < 20) { a.onended && a.onended(); await tick(10); }
  assert.strictEqual(ended, false, 'fin normale sans erreur');
  assert.ok(a.played.filter((s) => s === 'blob:fake').length >= 2, 'plusieurs groupes lus');
});

test('voix pro : la vitesse lente demande une diction lente au serveur ; la vitesse normale règle la lecture', async () => {
  const E = env({ server: async (b) => (b.op === 'config' ? PRO_CONFIG : { success: true, cached: false, mime: 'audio/wav', audio: fakeWav }) });
  await E.V.initPro();
  E.V.speak('Où est la gare ?', 'fr-FR', { rate: 0.7 });
  await tick();
  assert.strictEqual(E.requests.filter((r) => r.op === 'tts').pop().slow, true);
  assert.strictEqual(E.audios[0].playbackRate, 1, 'déjà lent côté serveur : pas de ralentissement en plus');
  E.V.speak('Où est la gare maintenant ?', 'fr-FR', { rate: 1.15 });
  await tick();
  assert.strictEqual(E.requests.filter((r) => r.op === 'tts').pop().slow, false);
  assert.strictEqual(E.audios[0].playbackRate, 1.15);
});

test('voix pro : en cas de panne, la voix du téléphone prend le relais tout de suite et le dit une seule fois', async () => {
  const E = env({ voices: [voice('Google français', 'fr-FR')], server: async (b) => (b.op === 'config' ? PRO_CONFIG : { success: false, error: 'La voix professionnelle est momentanément indisponible.' }) });
  await E.V.initPro();
  let ended = null;
  E.V.speak('Bonjour tout le monde.', 'fr-FR', { onend: (e) => { ended = e; } });
  await tick(40);
  assert.strictEqual(ended, false, 'la lecture se termine bien avec la voix du téléphone');
  assert.ok(E.utterances.length >= 1, 'voix du téléphone utilisée');
  assert.strictEqual(E.toasts.length, 1, 'un seul message');
  const before = E.requests.filter((r) => r.op === 'tts').length;
  E.V.speak('Deuxième phrase.', 'fr-FR', {});
  await tick(40);
  assert.strictEqual(E.requests.filter((r) => r.op === 'tts').length, before, 'plus aucune demande pendant la pause');
  assert.strictEqual(E.toasts.length, 1);
});

test('voix pro : quota du jour atteint -> voix du téléphone jusqu’à demain, message clair', async () => {
  const E = env({ voices: [voice('Google français', 'fr-FR')], server: async (b) => (b.op === 'config' ? PRO_CONFIG : { success: false, error: 'Tu as écouté 80 voix professionnelles aujourd\'hui. Elles reviennent demain ; en attendant, la voix de ton téléphone te lit les leçons.' }) });
  await E.V.initPro();
  E.V.speak('Bonjour tout le monde.', 'fr-FR', {});
  await tick(40);
  assert.ok(E.utterances.length >= 1);
  assert.match(E.toasts[0], /demain/);
  const n = E.requests.filter((r) => r.op === 'tts').length;
  E.V.speak('Encore une phrase.', 'fr-FR', {});
  await tick(30);
  assert.strictEqual(E.requests.filter((r) => r.op === 'tts').length, n, 'aucune nouvelle demande');
});

test('voix pro : langue sans voix professionnelle (swahili) ou économie de données -> voix de l’appareil, aucune demande', async () => {
  const E = env({ voices: [voice('Google français', 'fr-FR'), voice('Google Kiswahili', 'sw-KE')] });
  await E.V.initPro();
  E.V.speak('Habari za asubuhi.', 'sw-KE', {});
  await tick(30);
  assert.strictEqual(E.requests.filter((r) => r.op === 'tts').length, 0);
  assert.ok(E.utterances.length >= 1);
  E.V.setSaver(true);
  E.V.speak('Bonjour tout le monde.', 'fr-FR', {});
  await tick(30);
  assert.strictEqual(E.requests.filter((r) => r.op === 'tts').length, 0, 'économie de données : voix du téléphone');
  // une voix professionnelle choisie explicitement reste prioritaire sur l'économie de données
  E.V.choose('fr-FR', 'g:Charon');
  E.V.speak('Bonsoir tout le monde.', 'fr-FR', {});
  await tick(30);
  const t = E.requests.filter((r) => r.op === 'tts');
  assert.strictEqual(t.length, 1); assert.strictEqual(t[0].voice, 'g:Charon');
});

test('voix : sans connexion, ou sans clé côté serveur, ou hors ligne -> voix du téléphone sans erreur', async () => {
  const none = env({ noAuth: true, voices: [voice('Google français', 'fr-FR')] });
  none.V.speak('Bonjour tout le monde.', 'fr-FR', {});
  await tick(20);
  assert.strictEqual(none.requests.length, 0);
  assert.ok(none.utterances.length >= 1);
  const nokey = env({ voices: [voice('Google français', 'fr-FR')], server: async (b) => (b.op === 'config' ? { success: true, ready: false, voices: [], langs: [], engines: {}, recording: { ready: false } } : { success: false, error: 'x' }) });
  assert.strictEqual(await nokey.V.initPro(), false);
  nokey.V.speak('Bonjour tout le monde.', 'fr-FR', {});
  await tick(20);
  assert.strictEqual(nokey.requests.filter((r) => r.op === 'tts').length, 0);
  assert.ok(nokey.utterances.length >= 1);
  const off = env({ voices: [voice('Google français', 'fr-FR')] });
  await off.V.initPro();
  off.ctx.navigator.onLine = false;
  off.V.speak('Bonjour tout le monde.', 'fr-FR', {});
  await tick(20);
  assert.strictEqual(off.requests.filter((r) => r.op === 'tts').length, 0);
  assert.ok(off.utterances.length >= 1);
});

test('voix : arrêter coupe la lecture (plus aucun groupe ne démarre) et prévient la fin', async () => {
  const E = env({ server: async (b) => (b.op === 'config' ? PRO_CONFIG : { success: true, cached: false, mime: 'audio/wav', audio: fakeWav }) });
  await E.V.initPro();
  const long = ('Voici une phrase assez longue pour devenir plusieurs groupes de lecture. ').repeat(8).trim();
  let ended = null;
  const h = E.V.speak(long, 'fr-FR', { onend: (e) => { ended = e; } });
  await tick(30);
  const a = E.audios[0], played = a.played.length;
  h.stop();
  a.onended && a.onended();
  await tick(20);
  assert.strictEqual(ended, false);
  assert.strictEqual(a.played.length, played, 'aucun nouveau groupe après l’arrêt');
});

test('micro : la reconnaissance du navigateur donne le texte en direct, puis une note mot par mot', async () => {
  const E = env({ sr: [{ interim: 'je voudrais' }, { final: ['je voudrais un cafe', 'je voudrais un café'] }] });
  const states = [], interims = [];
  const res = await new Promise((resolve, reject) => E.V.listen({ lang: 'fr-FR', expected: 'Je voudrais un café', onState: (s) => states.push(s), onInterim: (t) => interims.push(t), onDone: resolve, onError: reject }));
  assert.strictEqual(res.engine, 'browser');
  assert.ok(res.score >= 95, 'score ' + res.score);
  assert.strictEqual(res.words.length, 4);
  assert.ok(res.tip.length > 5);
  assert.ok(interims.includes('je voudrais'));
  assert.ok(states.includes('listening'));
  assert.strictEqual(E.requests.length <= 1, true, 'aucun envoi au serveur quand le navigateur reconnaît (hors configuration)');
});

test('micro : dictée sans phrase attendue renvoie simplement le texte', async () => {
  const E = env({ sr: [{ final: ['bonjour comment ça va'] }] });
  const res = await new Promise((resolve, reject) => E.V.listen({ lang: 'fr-FR', onDone: resolve, onError: reject }));
  assert.strictEqual(res.text, 'bonjour comment ça va');
  assert.strictEqual(res.score, undefined);
});

test('micro : rien entendu -> une nouvelle tentative automatique puis un message clair', async () => {
  let starts = 0;
  const E = env({ sr: [{ error: 'no-speech' }] });
  const Orig = E.ctx.webkitSpeechRecognition;
  E.ctx.webkitSpeechRecognition = function () { Orig.call(this); const s = this.start; this.start = function () { starts++; s.call(this); }; };
  const err = await new Promise((resolve) => E.V.listen({ lang: 'fr-FR', expected: 'Bonjour', onDone: () => resolve(null), onError: resolve }));
  assert.strictEqual(err.code, 'nospeech');
  assert.strictEqual(starts, 2, 'un nouvel essai automatique');
  assert.match(err.message, /entendu/);
});

test('micro : sans reconnaissance du navigateur, l’enregistrement 16 kHz est envoyé au serveur qui note la prononciation', async () => {
  const E = env({
    mic: true,
    server: async (b) => {
      if (b.op === 'config') return PRO_CONFIG;
      if (b.op === 'pron') return { success: true, heard: 'je voudrais un café', score: 92, words: [{ w: 'Je', ok: true }, { w: 'voudrais', ok: true }, { w: 'un', ok: true }, { w: 'café', ok: true }], tip: 'Très bien, continue.' };
      return { success: false, error: 'non prévu' };
    }
  });
  const states = [];
  const p = new Promise((resolve, reject) => E.V.listen({ lang: 'fr-FR', expected: 'Je voudrais un café', onState: (s) => states.push(s), onDone: resolve, onError: reject }));
  await tick(30);
  assert.strictEqual(E.mic.procs.length, 1, 'le micro est ouvert');
  const proc = E.mic.procs[0];
  proc.onaudioprocess(chunkOf(4096, 0.001));          // bruit de fond (mesure du silence)
  E.advance(400);
  for (let i = 0; i < 6; i++) { proc.onaudioprocess(chunkOf(4096, 0.35)); E.advance(100); }   // l'élève parle
  E.advance(1500);
  proc.onaudioprocess(chunkOf(4096, 0.001));          // silence : fin de phrase détectée
  const res = await p;
  assert.deepStrictEqual(states.slice(0, 2), ['asking', 'listening']);
  assert.ok(states.includes('analyzing'));
  assert.strictEqual(res.engine, 'server');
  assert.strictEqual(res.score, 92);
  assert.strictEqual(res.tip, 'Très bien, continue.');
  assert.ok(E.mic.stopped >= 1, 'le micro est bien relâché');
  const req = E.requests.find((r) => r.op === 'pron');
  assert.ok(req, 'requête de notation');
  assert.strictEqual(req.action, 'academy_voice');
  assert.strictEqual(req.expected, 'Je voudrais un café');
  assert.strictEqual(req.lang, 'fr-FR');
  const wav = Buffer.from(req.audio, 'base64');
  assert.strictEqual(wav.toString('ascii', 0, 4), 'RIFF');
  assert.strictEqual(wav.toString('ascii', 8, 12), 'WAVE');
  assert.strictEqual(wav.readUInt32LE(24), 16000, '16 kHz');
  assert.strictEqual(wav.readUInt16LE(34), 16, '16 bits');
  assert.ok(wav.length > 20000 && wav.length < 620000, 'taille acceptée par le serveur : ' + wav.length);
});

test('micro : refus du micro ou micro absent -> messages clairs ; navigateur sans rien -> message d’aide', async () => {
  const denied = env({ sr: [{ error: 'not-allowed' }] });
  denied.ctx.navigator.mediaDevices = { getUserMedia: async () => { const e = new Error('no'); e.name = 'NotAllowedError'; throw e; } };
  denied.ctx.AudioContext = function () { this.sampleRate = 48000; this.resume = () => {}; this.close = () => {}; this.createScriptProcessor = () => ({}); };
  const e1 = await new Promise((resolve) => denied.V.listen({ lang: 'fr-FR', onDone: () => resolve(null), onError: resolve }));
  assert.strictEqual(e1.code, 'denied');
  assert.match(e1.message, /micro/i);
  const none = env({});
  assert.strictEqual(none.V.micOk(), false);
  const e2 = await new Promise((resolve) => none.V.listen({ lang: 'fr-FR', onDone: () => resolve(null), onError: resolve }));
  assert.strictEqual(e2.code, 'unsupported');
});

test('micro : silence total -> aucun envoi au serveur (aucun quota gaspillé)', async () => {
  const E = env({ mic: true });
  const p = new Promise((resolve) => E.V.listen({ lang: 'fr-FR', expected: 'Bonjour', onDone: () => resolve(null), onError: resolve }));
  await tick(30);
  const proc = E.mic.procs[0];
  proc.onaudioprocess(chunkOf(4096, 0.001));
  E.advance(400);
  proc.onaudioprocess(chunkOf(4096, 0.001));
  E.advance(7200);
  proc.onaudioprocess(chunkOf(4096, 0.001));
  const err = await p;
  assert.strictEqual(err.code, 'nospeech');
  assert.strictEqual(E.requests.filter((r) => r.op === 'pron').length, 0);
});

test('fenêtre « Ma voix » : voix professionnelles + voix de l’appareil, économie de données, quota affiché', async () => {
  const E = env({ voices: [voice('Google français', 'fr-FR', { localService: false }), voice('Thomas', 'fr-FR')] });
  const nodes = {};
  const node = (sel) => (nodes[sel] = nodes[sel] || { addEventListener() {}, focus() {}, checked: false, hidden: true, value: '', textContent: '', innerHTML: '', closest: () => null });
  let appended = 0;
  E.ctx.document.createElement = () => ({ className: '', style: {}, innerHTML: '', querySelector: node, querySelectorAll: () => [], addEventListener() {}, parentNode: null });
  E.ctx.document.body = { appendChild() { appended++; } };
  await E.V.initPro();
  const sheet = E.V.open({ tags: ['fr-FR'] });
  assert.ok(sheet && typeof sheet.close === 'function');
  assert.strictEqual(appended, 1);
  const h = nodes['.cnvo-groups'].innerHTML;
  assert.match(h, /Voix professionnelles/);
  assert.match(h, /Voix de cet appareil/);
  assert.match(h, /Kore/); assert.match(h, /Charon/);
  assert.match(h, /Thomas/);
  assert.match(h, /Automatique/);
  assert.strictEqual((h.match(/data-id="g:Kore"/g) || []).length, 1, 'chaque voix une seule fois');
  assert.strictEqual(nodes['#cnvo-pro'].hidden, false, 'bloc économie de données visible');
  assert.match(nodes['#cnvo-quota'].textContent, /3 sur 80/);
  sheet.close();
  // langue sans voix professionnelle : seulement les voix de l'appareil
  const sw = E.V.list('sw-KE');
  assert.strictEqual(sw.length, 0);
}
);
