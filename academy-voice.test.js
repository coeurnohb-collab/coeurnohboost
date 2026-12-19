// Académie : moteur de voix partagé (academy-voice.js) et « Assistant du cours » (academy-learn.js).
// Le module est exécuté tel quel dans un contexte isolé, avec un faux speechSynthesis.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];

function load(voices, lang, stored) {
  const store = Object.assign({}, stored || {});
  const events = [];
  const ctx = { console, setTimeout, clearTimeout, Promise, Date, Math, JSON, Object, Array, String, Number, RegExp, currentLang: lang || 'fr' };
  ctx.window = ctx;
  ctx.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  ctx.CustomEvent = function (n, o) { this.type = n; this.detail = o && o.detail; };
  ctx.document = { addEventListener() {}, dispatchEvent: (e) => { events.push(e.type); }, getElementById: () => null, querySelector: () => null, createElement: () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, addEventListener() {}, appendChild() {} }), body: {}, head: {}, documentElement: { classList: { add() {}, remove() {} } } };
  ctx.SpeechSynthesisUtterance = function (t) { this.text = t; };
  vm.createContext(ctx);
  if (voices) Object.defineProperty(ctx, 'speechSynthesis', { configurable: true, value: { getVoices: () => voices, speak() {}, cancel() {}, onvoiceschanged: null } });
  vm.runInContext(read('academy-voice.js'), ctx, { filename: 'academy-voice.js' });
  return { V: ctx.CNVoice, store, events, ctx };
}
const voice = (name, lang, extra) => Object.assign({ name, lang, voiceURI: name + '|' + lang, localService: true, default: false }, extra || {});

test('voix : textes de la fenêtre « Ma voix » complets dans les 8 langues, sans emoji ni dégradé', () => {
  const src = read('academy-voice.js');
  const m = /var DICT = \{([\s\S]*?)\n  \};/.exec(src);
  assert.ok(m, 'dictionnaire trouvé');
  const D = vm.runInNewContext('({' + m[1] + '})');
  assert.deepStrictEqual(Object.keys(D).sort(), LANGS.slice().sort());
  const keys = Object.keys(D.fr).sort();
  LANGS.forEach((l) => {
    assert.deepStrictEqual(Object.keys(D[l]).sort(), keys, 'clés de ' + l);
    keys.forEach((k) => assert.ok(String(D[l][k]).trim().length > 0, l + '.' + k));
    // les variables {n} doivent être les mêmes que dans la version française
    keys.forEach((k) => assert.deepStrictEqual((String(D[l][k]).match(/\{\w+\}/g) || []).sort(), (String(D.fr[k]).match(/\{\w+\}/g) || []).sort(), l + '.' + k + ' variables'));
  });
  assert.ok(!/gradient/i.test(src), 'aucun dégradé');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src.replace(/String\.fromCharCode\(0xD83C\)/g, '')), 'aucun emoji');
  const { V } = load(null, 'fr');
  LANGS.forEach((l) => assert.ok(V.UI_TAGS[l], 'balise de langue ' + l));
  LANGS.forEach((l) => assert.ok(/^[a-z]{2}-[A-Z]{2}$/.test(V.UI_TAGS[l]), l));
});

test('voix : sans synthèse vocale sur l’appareil, le moteur ne plante pas et le dit', () => {
  const { V } = load(null, 'fr');
  assert.strictEqual(V.ok(), false);
  assert.deepStrictEqual(Array.from(V.list('fr-FR')), []);
  assert.strictEqual(V.pick('fr-FR').voice, null);
  let ended = null;
  const h = V.speak('Bonjour tout le monde', 'fr-FR', { onend: (e) => { ended = e; } });
  assert.strictEqual(typeof h.stop, 'function');
  assert.strictEqual(ended, true);
});

test('voix : la meilleure voix passe en premier (naturelle > appareil > robotique) et l’élève peut choisir la sienne', () => {
  const voices = [
    voice('eSpeak French', 'fr-FR'),
    voice('Microsoft Hortense - French (France)', 'fr-FR'),
    voice('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', { localService: false }),
    voice('Google français', 'fr-FR', { localService: false }),
    voice('Samantha', 'en-US')
  ];
  const { V, store, events } = load(voices, 'fr');
  const L = V.list('fr-FR');
  assert.strictEqual(L.length, 3, 'seulement le français, sans la voix robotique tant qu\u2019une vraie voix existe');
  assert.strictEqual(L[0].v.name, 'Microsoft Denise Online (Natural) - French (France)');
  assert.ok(!L.some((x) => /espeak/i.test(x.v.name)), 'eSpeak (robotique) n\u2019est pas proposée');
  assert.deepStrictEqual(Array.from(L, (x) => x.tier), ['hd', 'hd', 'std']);
  assert.strictEqual(V.pick('fr-FR').voice.name, L[0].v.name);
  assert.ok(!V.pick('fr-FR').chosen);
  // choix de l'élève
  const hort = L.find((x) => /Hortense/.test(x.v.name));
  V.choose('fr-FR', hort.id);
  assert.strictEqual(V.pick('fr-FR').voice.name, hort.v.name);
  assert.strictEqual(V.pick('fr-FR').chosen, true);
  assert.deepStrictEqual(JSON.parse(store.cnvoice_v2).by, { fr: hort.id });
  assert.ok(events.includes('cnvoice:change'));
  // la voix de l'anglais n'est pas touchée ; revenir en automatique
  assert.strictEqual(V.pick('en-US').voice.name, 'Samantha');
  V.choose('fr-FR', '');
  assert.deepStrictEqual(JSON.parse(store.cnvoice_v2).by, {});
  assert.strictEqual(V.pick('fr-FR').voice.name, L[0].v.name);
});

test('voix : un choix mémorisé qui n’existe plus sur l’appareil est ignoré (retour à la meilleure voix)', () => {
  const voices = [voice('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', { localService: false }), voice('Hortense', 'fr-FR')];
  const { V } = load(voices, 'fr', { cnvoice_v2: JSON.stringify({ by: { fr: 'Voix-disparue|fr-FR' }, rate: 1.1 }) });
  assert.strictEqual(V.pick('fr-FR').voice.name, voices[0].name);
  assert.strictEqual(V.rate(), 1.1);
});

test('voix : vitesse bornée entre 0,6 et 1,4 et mémorisée ; valeurs abîmées ignorées', () => {
  const { V, store } = load(null, 'fr');
  assert.strictEqual(V.rate(), 0.95);
  V.setRate(5); assert.strictEqual(V.rate(), 1.4);
  V.setRate(0.1); assert.strictEqual(V.rate(), 0.6);
  V.setRate('abc'); assert.strictEqual(V.rate(), 0.95);
  V.setRate(1.2); assert.strictEqual(JSON.parse(store.cnvoice_v2).rate, 1.2);
  const bad = load(null, 'fr', { cnvoice_v2: '{pas du json' });
  assert.strictEqual(bad.V.rate(), 0.95);
  const bad2 = load(null, 'fr', { cnvoice_v2: JSON.stringify({ rate: 99, by: 'x' }) });
  assert.strictEqual(bad2.V.rate(), 0.95);
});

test('voix : noms lisibles, marque Google conservée, genre reconnu quand le nom le permet', () => {
  const { V } = load(null, 'fr');
  assert.strictEqual(V.cleanName({ name: 'Microsoft Denise Online (Natural) - French (France)' }), 'Denise');
  assert.strictEqual(V.cleanName({ name: 'Google français' }), 'Google français');
  assert.strictEqual(V.cleanName({ name: 'fr-FR' }), '');
  assert.strictEqual(V.genderOf('Microsoft Denise Online (Natural)'), 'f');
  assert.strictEqual(V.genderOf('Microsoft Henri Online (Natural)'), 'm');
  assert.strictEqual(V.genderOf('Google français'), '');
  assert.strictEqual(V.tier({ name: 'eSpeak French' }), 'basic');
  assert.strictEqual(V.tier({ name: 'Microsoft Guy Online (Natural)' }), 'hd');
  assert.strictEqual(V.tier({ name: 'Thomas', localService: false }), 'hd');
  assert.strictEqual(V.tier({ name: 'Thomas', localService: true }), 'std');
});

test('voix : le texte lu est nettoyé (balises, liens, emojis, Markdown) et les symboles sont dits en toutes lettres', () => {
  const { V } = load(null, 'fr');
  const s = V.speakable('# Titre\n- Choisis la **taille** <img src=x onerror=alert(1)>\n- Visite https://exemple.com/page ou www.exemple.com\nRéussite : 50 % & plus, 20 °C, 5 € => bien 😀 [lien](https://x.com)', 'fr-FR');
  assert.ok(!/[<>*#`]|https?:|www\.|😀|onerror/.test(s), s);
  assert.ok(/50 pour cent/.test(s) && /et/.test(s) && /20 degrés Celsius/.test(s) && /5 euros/.test(s), s);
  assert.ok(!/=>/.test(s));
  assert.ok(/\.$/.test(s), 'phrase fermée par un point');
  assert.ok(/Titre\./.test(s) && /Choisis la taille\./.test(s), 'une ligne = une pause');
  assert.strictEqual(V.speakable('', 'fr-FR'), '');
  assert.strictEqual(V.speakable(null, 'fr-FR'), '');
  assert.match(V.speakable('Reach 50 % & more', 'en-US'), /50 percent and more/);
  assert.match(V.speakable('Etc. et p. ex. un test assez long pour finir', 'fr-FR'), /et cetera/);
});

test('voix : découpage en phrases courtes, sans jamais couper au milieu d’une phrase ni perdre un mot', () => {
  const { V } = load(null, 'fr');
  const sent = 'Ceci est une phrase de longueur moyenne pour tester le découpage automatique du texte.';
  const text = Array.from({ length: 14 }, () => sent).join(' ');
  const parts = V.chunks(text, 190);
  assert.ok(parts.length > 3);
  parts.forEach((p) => { assert.ok(p.length <= 250, 'longueur ' + p.length); assert.ok(/[.!?…]$/.test(p), 'finit par un signe : ' + p.slice(-10)); });
  assert.strictEqual(parts.join(' ').replace(/\s+/g, ' '), text);
  // une très longue phrase sans ponctuation est tout de même coupée
  const long = Array.from({ length: 120 }, (_, i) => 'mot' + i).join(' ');
  const lp = V.chunks(long, 190);
  assert.ok(lp.every((p) => p.length <= 260) && lp.length > 1);
  assert.strictEqual(lp.join(' ').replace(/\s+/g, ' '), long);
  assert.deepStrictEqual(Array.from(V.chunks('', 190)), []);
});

test('voix : l’énoncé utilise la voix choisie, la vitesse réglée et la langue de la voix', () => {
  const voices = [voice('Denise', 'fr-FR'), voice('Hortense', 'fr-FR')];
  const { V } = load(voices, 'fr');
  V.choose('fr-FR', 'Hortense|fr-FR');
  V.setRate(1.15);
  const u = V.utter('Bonjour à tous & à toutes', 'fr-FR');
  assert.strictEqual(u.voice.name, 'Hortense');
  assert.strictEqual(u.rate, 1.15);
  assert.strictEqual(u.lang, 'fr-FR');
  assert.match(u.text, /Bonjour à tous et à toutes/);
});

test('assistant du cours : présent dans la leçon, texte posé en toute sécurité, quota annoncé, voix et dictée branchées', () => {
  const src = read('academy-learn.js');
  assert.match(src, /course_tutor/);
  assert.match(src, /Assistant du cours|assistTitle|cna-/);
  assert.match(src, /data-cn-voice/);
  assert.ok(!/gradient/i.test(src), 'aucun dégradé');
  // le serveur est appelé par l'action unique, jamais par une adresse inventée
  assert.ok(!/fetch\(['"`]\/api\/(?!payments-actions)/.test(src), 'seulement api/payments-actions');
  const css = read('academy-ui.css');
  assert.match(css, /\.cna-/); assert.match(css, /\.cnvo-/);
  assert.ok(!/gradient/i.test(css.slice(css.indexOf('.cnvo'))), 'styles voix/assistant sans dégradé');
});

test('voix : si la langue n’a QUE des voix robotiques, elles restent proposées (mieux que le silence)', () => {
  const { V } = load([voice('eSpeak French', 'fr-FR'), voice('Samantha', 'en-US')], 'fr');
  const L = V.list('fr-FR');
  assert.strictEqual(L.length, 1);
  assert.strictEqual(L[0].tier, 'basic');
  const apple = load([voice('Zarvox', 'fr-FR'), voice('Amélie', 'fr-FR')], 'fr').V.list('fr-FR');
  assert.deepStrictEqual(Array.from(apple, (x) => x.v.name), ['Amélie'], 'les voix de fantaisie d’Apple ne lisent jamais une leçon quand une vraie voix existe');
});
