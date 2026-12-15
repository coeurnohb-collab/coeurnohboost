// Examen final, côté téléphone : textes en 8 langues, carte d'état, protections de l'écran, branchement dans le hub.
// Le serveur (tirage, chrono, essais, certificat) est testé dans tests/academy-exam.test.js.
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
  vm.runInContext(read('academy-exam-ui.js'), ctx, { filename: 'academy-exam-ui.js' });
  return ctx.CNAcadExam;
}

test('textes de l\'examen : 8 langues, jamais vides, mêmes {variables}', () => {
  const X = load('fr');
  const keys = Object.keys(X.D);
  assert.ok(keys.length > 40);
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  keys.forEach((k) => {
    assert.strictEqual(X.D[k].length, 8, k + ' doit avoir 8 langues');
    X.D[k].forEach((s, i) => {
      assert.ok(typeof s === 'string' && s.trim().length > 0, k + '/' + X.LG[i] + ' vide');
      assert.strictEqual(ph(s), ph(X.D[k][0]), k + '/' + X.LG[i] + ' : variables différentes du français');
    });
  });
  assert.strictEqual(load('en').T('exGo'), 'Take the exam');
  assert.strictEqual(load('ln').T('exT'), 'Ndenge ya nsuka');
  assert.strictEqual(load('xx').T('exGo'), 'Take the exam', 'langue inconnue : anglais');
});

test('carte « Examen final » : verrouillée, prête, bloquée après échecs, réussie', () => {
  const X = load('fr'), ic = () => '<svg></svg>';
  const card = (exam) => X.cardHtml({ path: { exam }, ic });
  const base = { passed: false, missing: 0, attemptsUsed: 1, attemptsMax: 3, attemptsLeft: 2, nextAt: 0, inProgress: false, passMark: 75, maxQuestions: 20, minutes: 20, best: null };
  assert.strictEqual(X.cardHtml({ path: {}, ic }), '', 'sans état serveur, pas de carte');
  const locked = card(Object.assign({}, base, { missing: 2 }));
  assert.match(locked, /2 restantes/); assert.ok(!/data-act="exam"/.test(locked), 'verrouillé : pas de bouton');
  const ready = card(base);
  assert.match(ready, /data-act="exam"/); assert.match(ready, /75 %/); assert.match(ready, /20 minutes/); assert.match(ready, /1 sur 3/);
  assert.match(card(Object.assign({}, base, { inProgress: true })), /Reprendre l(&#39;|')examen/);
  const blocked = card(Object.assign({}, base, { nextAt: Date.now() + 600000 }));
  assert.match(blocked, /disabled/); assert.match(blocked, /Prochain essai possible/);
  const ok = card(Object.assign({}, base, { passed: true, best: 88 }));
  assert.match(ok, /88 %/); assert.ok(!/data-act="exam"/.test(ok));
});

test('protections : copie et menu bloqués, départs de l\'écran comptés, copie envoyée avec la session', () => {
  const js = read('academy-exam-ui.js');
  ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach((n) => assert.ok(js.includes("'" + n + "'"), n + ' doit être bloqué'));
  assert.match(js, /visibilitychange/); assert.match(js, /ST\.leaves/);
  assert.match(js, /op: 'exam_start'/); assert.match(js, /op: 'exam_submit'/);
  assert.match(js, /sessionId: sid/); assert.match(js, /leaves: leaves/);
  assert.ok(!/correct/.test(js.replace(/correct answers|bonnes réponses|respuestas correctas|risposte corrette|respostas certas|richtige Antworten|majibu sahihi|biyano malamu|correct answers are/gi, '')), 'le téléphone ne manipule jamais les bonnes réponses');
  const css = read('academy-ui.css');
  assert.match(css, /\.cnh-exo\{[^}]*user-select:none/);
});

test('hub : module chargé à la demande, carte affichée, certificat visible seulement après réussite', () => {
  const hub = read('academy-hub.js');
  assert.match(hub, /academy-exam-ui\.js\?v=/); assert.match(hub, /function withExam/); assert.match(hub, /case 'exam': openExam\(\)/);
  assert.match(hub, /CNAcadExam\.cardHtml\(examCtx\(\)\)/);
  assert.match(hub, /!window\.CNAcadExam \|\| !p\.exam \|\| p\.exam\.passed/);
  assert.match(hub, /X\.celebrate\(examCtx\(\)\)/);
});
