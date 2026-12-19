// Espace administrateur de la bibliothèque d'examens (admin-exams.js) : format des questions, branchement dans l'admin, sécurité de l'affichage.
// Le serveur est testé dans tests/exam-library.test.js ; le parcours complet (admin + élève) a été vérifié dans un vrai navigateur.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function load() {
  const ctx = { console, setTimeout, clearTimeout, Promise, Date, Math, JSON, Object, Array, String, Number, RegExp, parseInt };
  ctx.window = ctx;
  ctx.document = { getElementById: () => null, addEventListener() {} };
  vm.createContext(ctx);
  vm.runInContext(read('admin-exams.js'), ctx, { filename: 'admin-exams.js' });
  return ctx;
}

test('questions : le texte écrit par l\'admin devient des questions avec la bonne réponse', () => {
  const { __cnExamAdmin: A } = load();
  const qs = A.parseQuestions('Q: Combien font 2 + 2 ?\nA) 3\nB) 4 *\nC) 5\nExplication: Addition simple.\n\nQ: Une variable sert à…\nA) stocker une valeur *\nB) imprimer');
  assert.strictEqual(qs.length, 2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(qs[0])), { q: 'Combien font 2 + 2 ?', options: ['3', '4', '5'], answer: 1, why: 'Addition simple.' });
  assert.strictEqual(qs[1].answer, 0);
  assert.ok(!('why' in qs[1]));
  assert.deepStrictEqual(Array.from(A.parseQuestions('')), []);
});

test('questions : aller-retour sans perte (modifier un document ne change pas ses questions)', () => {
  const { __cnExamAdmin: A } = load();
  const src = [{ q: 'La capitale de la RDC ?', options: ['Lubumbashi', 'Kinshasa', 'Goma', 'Kisangani'], answer: 1, why: 'Kinshasa est la capitale.' }, { q: 'Vrai ou faux : 2 est pair', options: ['Vrai', 'Faux'], answer: 0 }];
  const back = A.parseQuestions(A.questionsToText(src));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(back)), src);
});

test('questions : messages clairs en français quand le format est faux', () => {
  const { __cnExamAdmin: A } = load();
  assert.throws(() => A.parseQuestions('Q: Combien ?\nA) 1\nB) 2'), /Question 1 : marque la bonne réponse avec une étoile/);
  assert.throws(() => A.parseQuestions('Q: Combien ?\nA) 1 *\nB) 2 *'), /une seule bonne réponse/);
  assert.throws(() => A.parseQuestions('Q: Combien ?\nA) 1 *'), /au moins 2 réponses/);
  assert.throws(() => A.parseQuestions('A) 1 *\nB) 2'), /écris la question/);
  assert.throws(() => A.parseQuestions('Q: Combien ?\nB) 1 *\nC) 2'), /ordre A, B, C, D/);
  assert.throws(() => A.parseQuestions('Q: Combien ?\nbonjour tout le monde\nA) 1 *\nB) 2'), /ligne non comprise/);
  assert.throws(() => A.parseQuestions('Q: ok ?\nA) 1 *\nB) 2\n\nQ: deux ?\nA) 1\nB) 2'), /Question 2 : marque/);
});

test('admin : onglet « Examens » branché (menu, page, script, ouverture)', () => {
  const js = read('admin.js'), html = read('admin.html');
  assert.ok(/id: "exams", label: "Examens \(bibliothèque\)"/.test(js));
  assert.ok(/tab === 'exams' && window\.loadExamsAdmin/.test(js));
  assert.ok(/id="admin-tab-exams"/.test(html) && /id="admin-exams-box"/.test(html));
  assert.ok(/<script src="admin-exams\.js\?v=\d+"><\/script>/.test(html));
  assert.ok(html.indexOf('admin-exams.js') > html.indexOf('admin.js?v='), 'chargé après admin.js (qui fournit l\'envoi de fichiers)');
  assert.ok(/uploadFileToStorage\(f, 'exam-docs'/.test(read('admin-exams.js')));
});

test('admin : tout texte affiché est échappé, liens externes sûrs, pas d\'appel inutile', () => {
  const src = read('admin-exams.js');
  assert.ok(/function esc\(/.test(src));
  assert.ok(!/innerHTML\s*=\s*[^;]*\bd\.title\b(?![^;]*esc\()/.test(src), 'le titre d\'un document est toujours échappé');
  assert.strictEqual((src.match(/target="_blank"/g) || []).length, (src.match(/rel="noopener noreferrer"/g) || []).length);
  ['config_list', 'config_get', 'config_save', 'docs', 'doc_get', 'doc_save', 'doc_status', 'doc_delete'].forEach((op) => assert.ok(new RegExp("'" + op + "'").test(src), 'opération ' + op));
  assert.ok(/action: 'exam_admin'/.test(src));
  assert.ok(/Le serveur n’est pas à jour/.test(src), 'message clair si les fichiers du serveur ne sont pas déployés');
  assert.ok(/confirm\('Supprimer ce document/.test(src), 'la suppression demande confirmation');
  assert.ok(!/gradient\(/.test(src));
});

test('admin : les règles d\'honnêteté sont expliquées à l\'admin dans le formulaire', () => {
  const src = read('admin-exams.js');
  ['official', 'sourced', 'training', 'proposed', 'pending'].forEach((t) => assert.ok(new RegExp("\\['" + t + "'").test(src), t));
  assert.ok(/source \(nom, lien ou numéro\) est obligatoire/.test(src));
  assert.ok(/rien n’est inventé/.test(src) || /Rien n’est jamais inventé/.test(src) || /rien n’est inventé/i.test(src));
});
