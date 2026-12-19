// Bibliothèque d'examens (api/_lib/exam-library.js) : structure par pays, recherche à facettes, fiabilité des documents, tests chronométrés corrigés par le serveur.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createExamLibrary, TRUST, KINDS, STARTER, slug, norm } = require('../api/_lib/exam-library');

const ADMIN = 'ADMIN_UID_123', USER = 'userAAAAAAAA';
const DELETE = { __delete: true };
const CLOUD = 'https://res.cloudinary.com/aqe4fxh4/raw/upload/v1/academy/epreuve-2019.pdf';

function fakeDb() {
  const cols = {}; let n = 0;
  const get = (c) => (cols[c] = cols[c] || new Map());
  const apply = (target, v) => { Object.keys(v).forEach((k) => { if (v[k] === DELETE) delete target[k]; else target[k] = v[k]; }); return target; };
  const ref = (c, id) => ({
    id,
    get: async () => ({ id, exists: get(c).has(id), data: () => get(c).get(id) }),
    set: async (v, opt) => { const base = opt && opt.merge ? Object.assign({}, get(c).get(id) || {}) : {}; get(c).set(id, apply(base, JSON.parse(JSON.stringify(v, (k, x) => (x === DELETE ? '__DEL__' : x)), (k, x) => (x === '__DEL__' ? DELETE : x)))); },
    delete: async () => { get(c).delete(id); }
  });
  const query = (c, filters) => ({
    where: (f, op, v) => query(c, filters.concat([[f, v]])),
    limit: (lim) => ({ get: async () => ({ docs: [...get(c).entries()].filter(([, d]) => filters.every(([f, v]) => d[f] === v)).slice(0, lim).map(([id, d]) => ({ id, data: () => d })) }) })
  });
  const db = { collection: (c) => Object.assign(query(c, []), { doc: (id) => ref(c, id || ('autoid' + String(++n).padStart(8, '0') + 'xx')) }) };
  return { db, get };
}
const admin = { firestore: { FieldValue: { delete: () => DELETE } } };
function make() { const f = fakeDb(); return Object.assign({ api: createExamLibrary({ db: f.db, admin, ADMIN_UID: ADMIN }) }, f); }
const Y = new Date().getUTCFullYear();
const base = (o) => Object.assign({ country: 'CD', title: 'Mathématiques 2019 — Scientifique', exam: 'Examen d’État', year: 2019, option: 'Scientifique', subject: 'Mathématiques', kind: 'epreuve', trust: 'sourced', source: { name: 'Archive de l’EPST' }, fileUrl: CLOUD, fileName: 'maths-2019.pdf' }, o || {});
const Q = [
  { q: 'Combien font 2 + 2 ?', options: ['3', '4', '5'], answer: 1, why: 'Addition simple.' },
  { q: 'La dérivée de x² est :', options: ['x', '2x', 'x²', '2'], answer: 1, why: 'Règle de la puissance.' }
];
async function add(api, doc, publish = true) {
  const r = await api.adminOp(ADMIN, { op: 'doc_save', doc });
  if (publish) await api.adminOp(ADMIN, { op: 'doc_status', id: r.id, status: 'published' });
  return r.id;
}

test('outils : slug et recherche sans accents', () => {
  assert.strictEqual(slug('Examen d’État'), 'examen-d-etat');
  assert.strictEqual(slug('  Commerciale et gestion '), 'commerciale-et-gestion');
  assert.strictEqual(slug('!!!'), '');
  assert.strictEqual(norm('ÉLÈVE Été'), 'eleve ete');
});

test('structure de départ : pays réels, aucun document inventé', async () => {
  const { api } = make();
  const r = await api.lib(USER, { op: 'countries' });
  const iso = r.countries.map((c) => c.iso);
  ['CD', 'UG', 'CM', 'SN', 'CI', 'FR', 'BE', 'CA', 'US', 'GB'].forEach((c) => assert.ok(iso.includes(c), c));
  assert.ok(r.countries.every((c) => c.n === 0), 'aucun document tant que l’admin n’en publie pas');
  assert.deepStrictEqual(r.trust, TRUST);
  const cd = STARTER.CD; assert.ok(cd.exams.includes('ENAFEP') && cd.exams.includes('TENAFEP') && cd.exams.includes('Examen d’État'));
  ['Scientifique', 'Commerciale et gestion', 'Pédagogique', 'Littéraire'].forEach((o) => assert.ok(cd.options.includes(o), o));
});

test('accès : il faut être connecté ; l’administration est réservée à l’admin', async () => {
  const { api } = make();
  await assert.rejects(() => api.lib('', { op: 'countries' }), /Connecte-toi/);
  await assert.rejects(() => api.adminOp(USER, { op: 'docs' }), /réservée/);
  await assert.rejects(() => api.lib(USER, { op: 'zzz' }), /inconnue/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'zzz' }), /inconnue/);
});

test('fiabilité : « officiel » exige une source, « sourcé » un nom, pas de sujet officiel pour une année future', async () => {
  const { api } = make();
  const save = (o) => api.adminOp(ADMIN, { op: 'doc_save', doc: base(o) });
  await assert.rejects(() => save({ trust: 'official', source: {} }), /source ou sa référence/);
  await assert.rejects(() => save({ trust: 'sourced', source: { url: 'https://x.org' } }), /nom de la source/);
  await assert.rejects(() => save({ year: Y + 3, trust: 'official', source: { name: 'X' } }), /pas encore eu lieu/);
  await assert.rejects(() => save({ year: 2029, trust: 'sourced', source: { name: 'X' } }), /pas encore eu lieu/);
  await save({ year: Y + 3, trust: 'training', source: {} });       // sujet d'entraînement pour une année future : accepté, clairement étiqueté
  await save({ year: Y + 3, trust: 'pending', source: {} });
  await save({ trust: 'official', source: { ref: 'Réf. EPST 2019/04' } });
  await assert.rejects(() => save({ year: 1900 }), /Année invalide/);
  await assert.rejects(() => save({ kind: 'blabla' }), /type de document/);
  await assert.rejects(() => save({ trust: 'inconnu' }), /fiabilité/);
  await assert.rejects(() => save({ country: 'Congo' }), /pays/);
  await assert.rejects(() => save({ title: 'ab' }), /titre/);
  await assert.rejects(() => save({ exam: '' }), /examen/i);
  await assert.rejects(() => save({ fileUrl: 'https://evil.com/a.pdf' }), /envoyé depuis l’application/);
  await assert.rejects(() => save({ kind: 'test', questions: [], fileUrl: '' }), /doit avoir des questions/);
});

test('publication : un brouillon n’est jamais visible ; il faut un fichier, un texte ou des questions', async () => {
  const { api } = make();
  const r = await api.adminOp(ADMIN, { op: 'doc_save', doc: base() });
  assert.strictEqual(r.status, 'draft');
  let s = await api.lib(USER, { op: 'search', country: 'CD' });
  assert.strictEqual(s.total, 0, 'brouillon invisible');
  await assert.rejects(() => api.lib(USER, { op: 'get', id: r.id }), /pas disponible/);
  const empty = await api.adminOp(ADMIN, { op: 'doc_save', doc: base({ fileUrl: '', fileName: '', body: '' }) });
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'doc_status', id: empty.id, status: 'published' }), /fichier, le texte ou les questions/);
  await api.adminOp(ADMIN, { op: 'doc_status', id: r.id, status: 'published' });
  s = await api.lib(USER, { op: 'search', country: 'CD' });
  assert.strictEqual(s.total, 1, 'le cache de 60 s ne doit pas masquer une publication de l’admin');
  const g = await api.lib(USER, { op: 'get', id: r.id });
  assert.strictEqual(g.title, base().title);
  await api.adminOp(ADMIN, { op: 'doc_status', id: r.id, status: 'draft' });
  await assert.rejects(() => api.lib(USER, { op: 'get', id: r.id }), /pas disponible/, 'dépublié = invisible');
  assert.strictEqual((await api.adminOp(ADMIN, { op: 'doc_get', id: r.id })).doc.status, 'draft', 'l’admin peut toujours le voir');
});

test('recherche : pays → examen → année → option → matière, facettes qui se resserrent, texte libre', async () => {
  const { api } = make();
  await add(api, base());
  await add(api, base({ title: 'Physique 2019 — Scientifique', subject: 'Physique' }));
  await add(api, base({ title: 'Comptabilité 2019 — Commerciale', option: 'Commerciale et gestion', subject: 'Comptabilité' }));
  await add(api, base({ title: 'Mathématiques 2018 — Scientifique', year: 2018 }));
  await add(api, base({ title: 'ENAFEP 2019 — Français', exam: 'ENAFEP', option: '', subject: 'Français', trust: 'training', source: {} }));
  await add(api, base({ country: 'UG', title: 'PLE 2019 English', exam: 'PLE', option: '', subject: 'English', year: 2019 }));
  const all = await api.lib(USER, { op: 'search', country: 'CD' });
  assert.strictEqual(all.total, 5, 'les documents d’un pays ne se mélangent pas avec ceux d’un autre');
  assert.deepStrictEqual(all.facets.year.map((y) => y.id), ['2019', '2018'], 'années récentes d’abord');
  assert.deepStrictEqual(all.facets.exam.map((e) => e.name), ['ENAFEP', 'Examen d’État'], 'ordre de la structure du pays');
  const ex = await api.lib(USER, { op: 'search', country: 'CD', exam: 'examen-d-etat', year: 2019 });
  assert.strictEqual(ex.total, 3);
  assert.deepStrictEqual(ex.facets.option.map((o) => o.name).sort(), ['Commerciale et gestion', 'Scientifique']);
  assert.ok(ex.facets.exam.some((e) => e.id === 'enafep'), 'on peut changer d’examen sans tout effacer');
  const sc = await api.lib(USER, { op: 'search', country: 'CD', exam: 'examen-d-etat', year: 2019, option: 'scientifique' });
  assert.deepStrictEqual(sc.items.map((i) => i.subjectName).sort(), ['Mathématiques', 'Physique']);
  assert.ok(sc.items.every((i) => i.trust === 'sourced' && i.optionName === 'Scientifique' && i.examName === 'Examen d’État'));
  const m = await api.lib(USER, { op: 'search', country: 'CD', subject: 'mathematiques' });
  assert.strictEqual(m.total, 2);
  const q = await api.lib(USER, { op: 'search', country: 'CD', q: 'comptabilite' });
  assert.strictEqual(q.total, 1);
  const tr = await api.lib(USER, { op: 'search', country: 'CD', trust: 'training' });
  assert.strictEqual(tr.total, 1);
  assert.strictEqual(tr.items[0].trust, 'training');
  const ug = await api.lib(USER, { op: 'search', country: 'UG' });
  assert.strictEqual(ug.total, 1);
  const cs = await api.lib(USER, { op: 'countries' });
  assert.strictEqual(cs.countries[0].iso, 'CD', 'le pays qui a le plus de documents passe en premier');
  assert.strictEqual(cs.countries[0].n, 5);
  await assert.rejects(() => api.lib(USER, { op: 'search', country: '' }), /pays/);
  const none = await api.lib(USER, { op: 'search', country: 'CD', q: 'zzzzzz' });
  assert.strictEqual(none.total, 0);
});

test('la structure se construit toute seule avec les noms saisis, et l’admin peut la modifier', async () => {
  const { api, get } = make();
  await add(api, base({ country: 'KE', exam: 'KCSE', option: '', subject: 'Kiswahili' }));
  const c = await api.adminOp(ADMIN, { op: 'config_get', country: 'KE' });
  assert.deepStrictEqual(c.config.exams.map((e) => e.name), ['KCSE']);
  assert.deepStrictEqual(c.config.subjects.map((e) => e.name), ['Kiswahili']);
  const saved = await api.adminOp(ADMIN, { op: 'config_save', country: 'KE', name: 'Kenya', exams: 'KCPE\nKCSE', options: '', subjects: ['Kiswahili', 'English'], levels: 'Form 3\nForm 4' });
  assert.deepStrictEqual(saved.config.exams.map((e) => e.id), ['kcpe', 'kcse']);
  assert.strictEqual(saved.config.levels.length, 2);
  assert.ok(get('exam_countries').has('KE'));
  const list = await api.adminOp(ADMIN, { op: 'config_list' });
  assert.ok(list.countries.some((x) => x.iso === 'KE' && x.name === 'Kenya' && x.n === 1));
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'config_save', country: 'XX', name: '' }), /nom du pays/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'config_save', country: 'KENYA', name: 'Kenya' }), /Pays invalide/);
  const big = Array.from({ length: 90 }, (_, i) => 'Exam ' + i).join('\n');
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'config_save', country: 'KE', name: 'Kenya', exams: big }), /Trop d’éléments/);
  const cs = await api.lib(USER, { op: 'countries' });
  assert.ok(cs.countries.some((x) => x.iso === 'KE' && x.name === 'Kenya' && x.n === 1));
  await api.adminOp(ADMIN, { op: 'config_save', country: 'KE', name: 'Kenya', enabled: false, exams: 'KCSE' });
  const cs2 = await api.lib(USER, { op: 'countries' });
  assert.ok(cs2.countries.some((x) => x.iso === 'KE'), 'un pays désactivé qui a des documents publiés reste visible');
});

test('tests chronométrés : les bonnes réponses ne sortent jamais avant la correction faite par le serveur', async () => {
  const { api } = make();
  const id = await add(api, base({ kind: 'test', title: 'Test de maths', fileUrl: '', fileName: '', questions: Q, timeLimitMin: 20, trust: 'training', source: {} }));
  const g = await api.lib(USER, { op: 'get', id });
  assert.strictEqual(g.qCount, 2); assert.strictEqual(g.timeLimit, 20);
  const raw = JSON.stringify(g);
  assert.ok(!/"answer"|"why"|Addition simple|Règle de la puissance/.test(raw), 'ni réponse ni explication avant la correction');
  assert.deepStrictEqual(g.questions[0].options, ['3', '4', '5']);
  const r = await api.lib(USER, { op: 'grade', id, answers: [1, 0], elapsedSec: 95 });
  assert.strictEqual(r.correct, 1); assert.strictEqual(r.total, 2); assert.strictEqual(r.scorePct, 50); assert.strictEqual(r.passed, false);
  assert.deepStrictEqual(r.review[0], { ok: true, why: 'Addition simple.' });
  assert.deepStrictEqual(r.review[1], { ok: false, answer: 1, why: 'Règle de la puissance.' }, 'la bonne réponse n’est donnée que pour une erreur');
  const r2 = await api.lib(USER, { op: 'grade', id, answers: [1, 1] });
  assert.strictEqual(r2.scorePct, 100); assert.strictEqual(r2.best, 100); assert.strictEqual(r2.attempts, 2);
  const r3 = await api.lib(USER, { op: 'grade', id, answers: ['x', null, 7] });
  assert.strictEqual(r3.scorePct, 0); assert.strictEqual(r3.best, 100, 'le meilleur score est conservé');
  const again = await api.lib(USER, { op: 'get', id });
  assert.deepStrictEqual(again.myBest, { best: 100, attempts: 3 });
  const other = await api.lib('userBBBBBBBB', { op: 'get', id });
  assert.strictEqual(other.myBest, undefined, 'le score d’un élève est à lui seul');
  const noQ = await add(api, base({ title: 'Épreuve PDF seule' }));
  await assert.rejects(() => api.lib(USER, { op: 'grade', id: noQ, answers: [] }), /pas de questions/);
  const draft = await add(api, base({ kind: 'test', title: 'Brouillon', fileUrl: '', questions: Q }), false);
  await assert.rejects(() => api.lib(USER, { op: 'grade', id: draft, answers: [0, 0] }), /pas disponible/);
  await assert.rejects(() => api.lib(USER, { op: 'get', id: '../../x' }), /invalide/);
});

test('questions : limites du modèle existant (2 à 4 réponses, une bonne, 60 au plus) et durée du test', async () => {
  const { api } = make();
  const t = (o) => api.adminOp(ADMIN, { op: 'doc_save', doc: base(Object.assign({ kind: 'test', fileUrl: '', fileName: '', questions: Q }, o)) });
  await assert.rejects(() => t({ questions: [{ q: 'Q ?', options: ['a'], answer: 0 }] }), /entre 2 et 4/);
  await assert.rejects(() => t({ questions: [{ q: 'Question valable ?', options: ['a', 'b'], answer: 5 }] }), /bonne réponse/);
  await assert.rejects(() => t({ questions: Array.from({ length: 61 }, (_, i) => ({ q: 'Question ' + i + ' ?', options: ['a', 'b'], answer: 0 })) }), /Maximum 60/);
  await assert.rejects(() => t({ timeLimitMin: 999 }), /1 et 240/);
  const ok = await t({ timeLimitMin: 0 }); assert.ok(ok.id);
  const id = await add(api, base({ kind: 'simulation', title: 'Simulation', fileUrl: '', questions: Q, timeLimitMin: 0, trust: 'training', source: {} }));
  assert.strictEqual((await api.lib(USER, { op: 'get', id })).timeLimit, 5, 'durée par défaut : 1,5 min par question, 5 min au minimum');
});

test('modification : un document publié le reste, la vérification est posée par le serveur, supprimer retire tout', async () => {
  const { api } = make();
  const id = await add(api, base({ trust: 'official', source: { ref: 'Réf. 2019/04' } }));
  const doc = (await api.adminOp(ADMIN, { op: 'doc_get', id })).doc;
  assert.strictEqual(doc.status, 'published'); assert.strictEqual(doc.verifiedBy, ADMIN); assert.ok(doc.verifiedAt);
  const edit = await api.adminOp(ADMIN, { op: 'doc_save', id, doc: base({ title: 'Mathématiques 2019 (titre corrigé)', trust: 'official', source: { ref: 'Réf. 2019/04' } }) });
  assert.strictEqual(edit.status, 'published');
  const doc2 = (await api.adminOp(ADMIN, { op: 'doc_get', id })).doc;
  assert.strictEqual(doc2.verifiedAt, doc.verifiedAt, 'la date de vérification ne change pas à chaque correction');
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'doc_save', id, doc: base({ fileUrl: '', fileName: '', body: '' }) }), /avant de publier/, 'on ne peut pas vider un document déjà publié');
  const down = await api.adminOp(ADMIN, { op: 'doc_save', id, doc: base({ trust: 'pending', source: {} }) });
  assert.strictEqual(down.status, 'published');
  const doc3 = (await api.adminOp(ADMIN, { op: 'doc_get', id })).doc;
  assert.strictEqual(doc3.verifiedAt, undefined, 'plus officiel = plus de « vérifié »');
  assert.strictEqual((await api.lib(USER, { op: 'get', id })).trust, 'pending');
  await api.adminOp(ADMIN, { op: 'doc_delete', id });
  await assert.rejects(() => api.lib(USER, { op: 'get', id }), /n’existe pas/);
  assert.strictEqual((await api.lib(USER, { op: 'search', country: 'CD' })).total, 0);
});

test('liste admin : brouillons et publiés, filtre par pays, statut et texte', async () => {
  const { api } = make();
  await add(api, base()); await add(api, base({ title: 'Brouillon physique', subject: 'Physique' }), false); await add(api, base({ country: 'UG', title: 'PLE', exam: 'PLE', option: '' }));
  const all = await api.adminOp(ADMIN, { op: 'docs' }); assert.strictEqual(all.total, 3);
  assert.strictEqual((await api.adminOp(ADMIN, { op: 'docs', country: 'CD' })).total, 2);
  assert.strictEqual((await api.adminOp(ADMIN, { op: 'docs', status: 'draft' })).total, 1);
  assert.strictEqual((await api.adminOp(ADMIN, { op: 'docs', q: 'physique' })).total, 1);
});

test('routage : actions exam_lib / exam_admin branchées dans payments-core ; 12 fonctions au plus ; aucun emoji', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'payments-core.js'), 'utf8');
  assert.match(src, /exam_lib:\s*\d+/); assert.match(src, /exam_admin:\s*\d+/);
  assert.match(src, /action === 'exam_lib'\) return res\.status\(200\)\.json\(await examLibrary\.lib\(uid/);
  assert.match(src, /action === 'exam_admin'\) return res\.status\(200\)\.json\(await examLibrary\.adminOp\(uid/);
  assert.ok(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length <= 12);
  const lib = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'exam-library.js'), 'utf8');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(lib));
  assert.deepStrictEqual(KINDS, ['epreuve', 'corrige', 'explication', 'exercices', 'simulation', 'test']);
});
