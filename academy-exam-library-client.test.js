// Bibliothèque d'examens, côté téléphone : textes en 8 langues, honnêteté (fiabilité + source), liens sûrs, test corrigé par le serveur.
// Le serveur (pays, documents, filtres, correction) est testé dans tests/exam-library.test.js.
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
  ctx.document = { getElementById: () => null, querySelector: () => null, createElement: () => ({}), head: { appendChild() {} }, body: { appendChild() {}, style: {} }, addEventListener() {}, removeEventListener() {} };
  vm.createContext(ctx);
  vm.runInContext(read('academy-exams.js'), ctx, { filename: 'academy-exams.js' });
  return ctx.CNAcadExamLib;
}

test('bibliothèque : textes en 8 langues, jamais vides, mêmes {variables}', () => {
  const X = load('fr');
  const keys = Object.keys(X.D);
  assert.ok(keys.length > 80, 'beaucoup de textes : ' + keys.length);
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  keys.forEach((k) => {
    assert.strictEqual(X.D[k].length, 8, k + ' doit avoir 8 langues');
    X.D[k].forEach((s, i) => {
      assert.ok(typeof s === 'string' && s.trim().length > 0, k + '/' + X.LG[i] + ' vide');
      assert.strictEqual(ph(s), ph(X.D[k][0]), k + '/' + X.LG[i] + ' : variables différentes du français');
    });
  });
  ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'].forEach((lg) => {
    const x = load(lg);
    assert.ok(x.T('qN', { a: 3, b: 12 }).includes('3') && x.T('qN', { a: 3, b: 12 }).includes('12'), lg);
    assert.ok(x.T('lbDocs', { n: 7 }).includes('7'), lg);
  });
});

test('bibliothèque : chaque clé utilisée dans le code existe (y compris les tables de types et de fiabilité)', () => {
  const src = read('academy-exams.js'), X = load('fr');
  const used = new Set((src.match(/\bT\('(\w+)'/g) || []).map((m) => m.slice(3, -1)));
  (src.match(/'(lb\w+|[kt][A-Z]\w+|[dqr][A-Z]\w+)'/g) || []).map((m) => m.slice(1, -1)).forEach((k) => { if (X.D[k] !== undefined || /^(lb|dS|dR|dT|dB|dF|dV|dO|qN|qP)/.test(k)) used.add(k); });
  used.forEach((k) => assert.ok(X.D[k], 'clé manquante : ' + k));
  const maps = src.match(/var (KIND_KEY|TRUST_KEY|TRUST_NOTE) = \{[^}]*\}/g) || [];
  assert.strictEqual(maps.length, 3);
  maps.forEach((m) => (m.match(/'(\w+)'/g) || []).forEach((q) => assert.ok(X.D[q.slice(1, -1)], 'clé de table manquante : ' + q)));
  ['official', 'sourced', 'training', 'proposed', 'pending'].forEach((t) => assert.ok(new RegExp(t + ':').test(src)));
  ['epreuve', 'corrige', 'explication', 'exercices', 'simulation', 'test'].forEach((k) => assert.ok(new RegExp(k + ':').test(src)));
});

test('bibliothèque : honnêteté — fiabilité et source toujours affichées, rien de décoratif ni de caché', () => {
  const src = read('academy-exams.js');
  assert.ok(/TRUST_NOTE\[d\.trust\]/.test(src), 'la note de fiabilité est affichée sur chaque document');
  assert.ok(/dSource/.test(src) && /src\.name/.test(src) && /src\.ref/.test(src), 'la source du document est affichée');
  assert.ok(/d\.trust === 'official' && d\.verifiedAt/.test(src), 'la date de vérification ne s\'affiche que pour un document officiel');
  assert.ok(/TRUST_KEY\[it\.trust\]/.test(src), 'la fiabilité est aussi sur chaque ligne de la liste');
  assert.ok(/lbEmptyCS/.test(src), 'un pays sans document le dit clairement, sans en inventer');
  assert.ok(!/gradient\(|[\u{1F300}-\u{1FAFF}]/u.test(src), 'pas de dégradé ni d\'emoji');
});

test('bibliothèque : liens sûrs et texte échappé', () => {
  const src = read('academy-exams.js');
  assert.ok(/function httpsOnly/.test(src) && /\^https:\\\/\\\//.test(src), 'seuls les liens https sont ouverts');
  assert.ok(/httpsOnly\(d\.fileUrl\)/.test(src) && /httpsOnly\(src\.url\)/.test(src));
  assert.strictEqual((src.match(/target="_blank"/g) || []).length, (src.match(/rel="noopener noreferrer"/g) || []).length, 'chaque lien externe porte noopener');
  assert.ok(/cnh-lb-text">' \+ esc\(d\.body\)/.test(src), 'le texte du document est échappé');
  assert.ok(!/innerHTML\s*=\s*[^;]*\bd\.(title|body|summary)\b(?![^;]*esc\()/.test(src), 'aucun texte de document inséré sans échappement');
});

test('bibliothèque : le test est corrigé par le serveur, aucune bonne réponse côté téléphone', () => {
  const src = read('academy-exams.js');
  assert.ok(/op: 'grade'/.test(src) && /op: 'search'/.test(src) && /op: 'get'/.test(src) && /op: 'countries'/.test(src));
  assert.ok(!/\.answer\b(?!s)/.test(src.replace(/rv\.answer/g, '')), 'les questions reçues n\'ont pas de champ « answer »');
  assert.ok(/rv\.answer/.test(src), 'la bonne réponse n\'apparaît qu\'après correction, pour les erreurs');
  assert.ok(/data-lb="retrys"/.test(src) && /qFail/.test(src), 'si le réseau coupe, les réponses sont gardées et on peut réessayer');
  assert.ok(/if \(left <= 0\)/.test(src) && /sendTest\(true\)/.test(src), 'à la fin du temps le test est envoyé tout seul');
  assert.ok(/clearSaved\(\)/.test(src), 'la reprise est effacée après correction');
});

test('bibliothèque : recherche sans clignotement et sans réponses en retard', () => {
  const src = read('academy-exams.js');
  assert.ok(/setTimeout\(function \(\) \{ runSearch\(0\); \}, 350\)/.test(src), 'recherche retardée pendant la frappe');
  assert.ok(/ST\.reqId !== mine/.test(src), 'une vieille réponse n\'écrase pas une plus récente');
  assert.ok(/if \(!el\('cnh-lb-q'\)\) loading\(\)/.test(src), 'la barre de recherche reste en place pendant le chargement');
});

test('hub : ligne « Bibliothèque d\'examens » à l\'accueil, chargement à la demande, 8 langues', () => {
  const hub = read('academy-hub.js');
  assert.ok(/LIB_JS = 'academy-exams\.js\?v=/.test(hub));
  assert.ok(/function withLib/.test(hub) && /data-cn-alb/.test(hub));
  assert.ok(/data-act="lib"/.test(hub) && /case 'lib': openLib\(\)/.test(hub));
  assert.ok(/libRow: \[/.test(hub) && /libRowS: \[/.test(hub));
  ['libRow', 'libRowS'].forEach((k) => {
    const m = hub.match(new RegExp('^\\s*' + k + ': (\\[.*\\]),$', 'm'));
    assert.ok(m, k + ' trouvé');
    const arr = vm.runInNewContext(m[1]);
    assert.strictEqual(arr.length, 8, k + ' en 8 langues');
    arr.forEach((x) => assert.ok(typeof x === 'string' && x.trim()));
  });
  const home = hub.slice(hub.indexOf("data-act=\"lib\""), hub.indexOf("data-act=\"saved\""));
  assert.ok(home.length > 0, 'la ligne est avant « Cours enregistrés »');
});

test('croix de fermeture visible dans les écrans plein écran (icône x existante)', () => {
  const hub = read('academy-hub.js');
  assert.ok(/\bx: '<path d="M18 6 6 18M6 6l12 12"\/>'/.test(hub), "l'icône « x » existe dans le hub");
  ['academy-exam-ui.js', 'academy-review-ui.js', 'academy-exams.js'].forEach((f) => {
    const s = read(f);
    assert.ok(!/icon\(ctx, 'close'\)/.test(s), f + ' : l\'icône « close » n\'existe pas, la croix serait invisible');
    assert.ok(/icon\(ctx, 'x'\)|icon\(ST\.ctx, home \? 'x'/.test(s), f + ' utilise l\'icône « x »');
  });
});
