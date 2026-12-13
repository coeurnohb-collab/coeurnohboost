// Académie : une image est toujours visible dans chaque leçon (photo libre, sinon illustration du domaine) et les mots courants ont un pictogramme.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function loadVisual(lang) {
  const ctx = { setTimeout, clearTimeout, console, currentLang: lang || 'fr', Promise, Date, Math, JSON, Object, Array, String, Number, RegExp };
  ctx.window = ctx;
  ctx.localStorage = { getItem: () => null, setItem() {} };
  ctx.navigator = {};
  ctx.document = { hidden: false, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({}), addEventListener() {}, documentElement: { classList: { add() {}, remove() {} } }, body: {} };
  ctx.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(read('academy-visual.js'), ctx, { filename: 'academy-visual.js' });
  return ctx.CNVisual;
}

test('pictogrammes : salutations, maison, famille, nourriture reconnus dans plusieurs langues', () => {
  const V = loadVisual('fr');
  const ok = (term, meaning, id) => assert.strictEqual(V.vocabPict({ term, meaning }), id, term + ' / ' + meaning);
  ok('hola', 'bonjour', 'wave');
  ok('adiós', 'au revoir', 'wave');
  ok('mbote', 'bonjour', 'wave');
  ok('la casa', 'la maison', 'house');
  ok('madre', 'mère', 'family');
  ok('gracias', 'merci', 'heart');
  ok('kula', 'manger', 'food');
  ok('water', 'eau', 'water');
});

test('pictogrammes : pas d’image inventée pour un mot abstrait, ni pour des petits mots très courants', () => {
  const V = loadVisual('fr');
  assert.strictEqual(V.vocabPict({ term: 'quizás', meaning: 'peut-être' }), '');
  assert.strictEqual(V.vocabPict({ term: 'ya', meaning: 'de la' }), '');
  assert.strictEqual(V.vocabPict({ term: 'the', meaning: 'le' }), '');
});

test('pictogrammes : SVG propres (aucun script, taille demandée), tous les pictogrammes ont des mots-clés', () => {
  const V = loadVisual('en');
  const ids = Object.keys(V.PICT);
  assert.ok(ids.length >= 40);
  ids.forEach((id) => {
    const svg = V.pictSvg(id, 40);
    assert.match(svg, /^<svg /);
    assert.ok(!/script|onerror|javascript:/i.test(svg), id);
    assert.ok(String(V.PICT[id][1]).trim().split(/\s+/).length >= 4, id + ' : trop peu de mots-clés');
  });
  assert.strictEqual(V.pictSvg('inconnu'), '');
});

test('leçon : l’image du haut est toujours créée (photo ou illustration du domaine) et le domaine est transmis', () => {
  const vis = read('academy-visual.js');
  assert.match(vis, /function sceneHtml\(domain\)/);
  assert.match(vis, /cnv-ph' \+ \(scene \? ' cnv-scene' : ''\)/);
  assert.match(vis, /commonsPhoto\(query\)/);
  const hub = read('academy-hub.js');
  assert.match(hub, /domain: p\.domain/);
  assert.match(hub, /domain: e\.domain/);
});

test('Commons : seules les miniatures upload.wikimedia.org et les pages commons.wikimedia.org sont acceptées ; CSP autorise ces hôtes', () => {
  const vis = read('academy-visual.js');
  assert.match(vis, /function okCommonsPage/);
  assert.match(vis, /okThumb\(ii\.thumburl\)/);
  const csp = JSON.parse(read('vercel.json')).headers.map((h) => h.headers.find((x) => x.key === 'Content-Security-Policy')).filter(Boolean)[0].value;
  assert.match(csp, /img-src[^;]*https:\/\/upload\.wikimedia\.org/);
  assert.match(csp, /connect-src[^;]*https:\/\/commons\.wikimedia\.org/);
});

test('aucun emoji ni dégradé dans les ajouts', () => {
  const vis = read('academy-visual.js');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(vis));
  const css = read('academy-ui.css');
  const i = css.indexOf('Images des leçons : illustration du domaine');
  assert.ok(i > 0 && !/gradient/.test(css.slice(i)));
});
