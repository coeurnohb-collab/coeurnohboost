// Révisions espacées, côté téléphone : textes en 8 langues, séance de cartes, branchement dans le hub.
// Le serveur (boîtes de Leitner, points, séance) est testé dans tests/academy-review.test.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function load(lang) {
  const ctx = { setTimeout, clearTimeout, setInterval, clearInterval, console, currentLang: lang || 'fr', Promise, Date, Math, JSON, Object, Array, String, Number, RegExp };
  ctx.window = ctx;
  ctx.document = { getElementById: () => null, querySelector: () => null, createElement: () => ({}), head: { appendChild() {} }, body: { appendChild() {} }, addEventListener() {}, removeEventListener() {} };
  vm.createContext(ctx);
  vm.runInContext(read('academy-review-ui.js'), ctx, { filename: 'academy-review-ui.js' });
  return ctx.CNAcadReview;
}


test('textes des révisions : 8 langues, jamais vides, mêmes {variables}', () => {
  const R = load('fr');
  const keys = Object.keys(R.D);
  assert.ok(keys.length > 25);
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  keys.forEach((k) => {
    assert.strictEqual(R.D[k].length, 8, k + ' doit avoir 8 langues');
    R.D[k].forEach((s, i) => {
      assert.ok(typeof s === 'string' && s.trim().length > 0, k + '/' + R.LG[i] + ' vide');
      assert.strictEqual(ph(s), ph(R.D[k][0]), k + '/' + R.LG[i] + ' : variables différentes du français');
    });
  });
  ['fr', 'en', 'sw', 'ln'].forEach((lg) => assert.ok(load(lg).T('rvStart', { n: 12 }).includes('12'), lg));
});

test('révisions : chaque clé utilisée dans le code existe, aucune réponse n\'est inventée côté téléphone', () => {
  const src = read('academy-review-ui.js'), R = load('fr');
  const used = new Set((src.match(/T\('(rv\w+)'/g) || []).map((m) => m.slice(3, -1)));
  (src.match(/T\(c\.kind === 'q' \? 'rvQ' : 'rvC'\)|T\(pc >= 80 \? 'rvHi' : pc >= 50 \? 'rvMid' : 'rvLow'\)/g) || []).forEach(() => {});
  ['rvQ', 'rvC', 'rvHi', 'rvMid', 'rvLow'].forEach((k) => used.add(k));
  used.forEach((k) => assert.ok(R.D[k], 'clé manquante : ' + k));
  assert.ok(/op: 'review_grade'/.test(src) && /op: 'review_deck'/.test(src), 'le serveur seul planifie les cartes');
  assert.ok(!/localStorage|sessionStorage/.test(src), 'aucune planification sauvegardée sur le téléphone');
  assert.ok(!/gradient\(|[\u{1F300}-\u{1FAFF}]/u.test(src), 'pas de dégradé ni d\'emoji');
});

test('révisions : fermer en cours de séance enregistre les réponses déjà données (une seule fois)', () => {
  const src = read('academy-review-ui.js');
  assert.ok(/function finishEarly/.test(src) && /hasAnswers = ST\.results\.length > 0 && !ST\.saved/.test(src));
  assert.ok(/ST\.saved = false/.test(src), 'chaque nouvelle séance repart sans « déjà enregistré »');
  assert.ok(/rvSaveFail/.test(src) && /data-rv="retry"/.test(src), 'si le réseau coupe, les réponses sont gardées et on peut réessayer');
});

test('hub : ligne « Révisions » à l\'accueil, bouton sur le parcours, chargement à la demande', () => {
  const hub = read('academy-hub.js');
  assert.ok(/REVIEW_JS = 'academy-review-ui\.js\?v=/.test(hub));
  assert.ok(/function withReview/.test(hub) && /data-cn-arv/.test(hub));
  assert.ok(/data-act="rev"/.test(hub) && /case 'rev': openRev\(id\)/.test(hub));
  assert.ok(/op: 'review_stats'/.test(hub), "l'accueil ne lit que le résumé léger");
  ['revRow', 'revRowS', 'revRowDue'].forEach((k) => assert.ok(new RegExp(k + ': \\[').test(hub), k));
  const bundleSrc = read('tools/build.js');
  assert.ok(!/academy-review-ui/.test(bundleSrc), 'module chargé à la demande, jamais dans le paquet de démarrage');
});
