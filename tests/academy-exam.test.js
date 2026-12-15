// Examen final sécurisé (Académie) : questions tirées des leçons terminées, correction et chrono côté serveur, essais limités, certificat bloqué sans réussite.
const test = require('node:test');
const assert = require('node:assert');
const X = require('../api/_lib/academy-exam');
const A = require('../api/_lib/academy-ai');
const { createAcademyStudy } = require('../api/_lib/academy-study');

function fakeDb() {
  const store = new Map();
  const key = (c, i) => c + '/' + i;
  let auto = 0;
  const FV = { arrayUnion: (...v) => ({ __op: 'union', v }), arrayRemove: (...v) => ({ __op: 'remove', v }), increment: (n) => ({ __op: 'inc', n }) };
  function apply(old, patch, merge) {
    const base = merge && old ? JSON.parse(JSON.stringify(old)) : {};
    const walk = (dst, src) => Object.keys(src).forEach((k) => {
      const v = src[k];
      if (v && v.__op === 'union') dst[k] = Array.from(new Set((dst[k] || []).concat(v.v)));
      else if (v && v.__op === 'remove') dst[k] = (dst[k] || []).filter((x) => !v.v.includes(x));
      else if (v && v.__op === 'inc') dst[k] = (dst[k] || 0) + v.n;
      else if (v && typeof v === 'object' && !Array.isArray(v) && merge && dst[k] && typeof dst[k] === 'object') walk(dst[k], v);
      else dst[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
    });
    walk(base, patch);
    return base;
  }
  const snap = (c, i) => { const d = store.get(key(c, i)); return { id: i, exists: !!d, data: () => (d ? JSON.parse(JSON.stringify(d)) : undefined), ref: ref(c, i) }; };
  const ref = (c, i) => ({
    id: i, get: async () => snap(c, i),
    set: async (d, o) => { store.set(key(c, i), apply(store.get(key(c, i)), d, !!(o && o.merge))); },
    update: async (d) => { if (!store.has(key(c, i))) throw new Error('no doc'); store.set(key(c, i), apply(store.get(key(c, i)), d, true)); },
    delete: async () => { store.delete(key(c, i)); }
  });
  const db = {
    store, collection: (c) => ({
      doc: (i) => ref(c, i || 'auto' + String(++auto).padStart(16, '0')),
      where: (f, op, v) => ({ limit: () => ({ get: async () => ({ size: 0, docs: Array.from(store.entries()).filter(([k, d]) => k.startsWith(c + '/') && d[f] === v).map(([k]) => snap(c, k.split('/')[1])) }) }) }),
      add: async (d) => { const i = 'auto' + String(++auto).padStart(16, '0'); store.set(key(c, i), d); return ref(c, i); }
    }),
    runTransaction: async (fn) => fn({ get: async (r) => r.get(), set: (r, d, o) => { r.set(d, o); }, update: (r, d) => { r.update(d); } }),
    batch: () => ({ delete() {}, commit: async () => {} })
  };
  return { db, FV };
}

const LESSON = JSON.stringify({ title: 'L', objective: 'o', content: 'x'.repeat(400), keyPoints: ['a'], example: 'e', exercise: { prompt: 'p', hint: 'h', solution: 's' }, flashcards: [{ front: 'f', back: 'b' }],
  quiz: [{ q: 'q1?', options: ['a', 'b'], answer: 0, why: 'w' }, { q: 'q2?', options: ['a', 'b'], answer: 1, why: 'w' }] });
const PLAN = JSON.stringify({ title: 'Karate debutant', summary: 's', outcomes: ['o'], modules: [{ title: 'Bases', lessons: [{ title: 'A1', summary: 's' }, { title: 'A2', summary: 's' }, { title: 'A3', summary: 's' }] }] });


const mkQ = (n, tag) => Array.from({ length: n }, (_, i) => ({ q: `${tag} question ${i + 1} ?`, options: ['alpha', 'bravo', 'charlie', 'delta'], answer: i % 4, why: 'parce que' }));
const LESSONS = ['l1_1', 'l1_2', 'l1_3'];

function setup() {
  const { db, FV } = fakeDb();
  const admin = { firestore: { FieldValue: FV } };
  db.store.set('users/stud', { balance: 20, name: 'Jean' });
  db.store.set('users/ADMIN', { balance: 0 });
  const svc = createAcademyStudy({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, push: () => {} });
  // Parcours terminé : 3 leçons, chacune avec un quiz visible et une banque d'examen secrète.
  db.store.set('academy_paths/PATHEXAM01', { ownerUid: 'stud', title: 'Karate', lessonsTotal: 3, completed: LESSONS.slice(), generated: LESSONS.slice(), scores: {}, modules: [{ title: 'M', lessons: LESSONS.map((id) => ({ id, title: 'T' + id, summary: 's' })) }], createdAt: new Date().toISOString() });
  LESSONS.forEach((id) => db.store.set('academy_study_lessons/PATHEXAM01_' + id, { ownerUid: 'stud', pathId: 'PATHEXAM01', lessonId: id, lesson: { title: 'Leçon ' + id, quiz: mkQ(4, 'quiz' + id), exam: mkQ(4, 'exam' + id) } }));
  return { svc, db };
}
const start = (t) => t.svc.study('stud', { op: 'exam_start', pathId: 'PATHEXAM01' });
const submit = (t, sid, answers, extra) => t.svc.study('stud', Object.assign({ op: 'exam_submit', pathId: 'PATHEXAM01', sessionId: sid, answers }, extra || {}));
// Le serveur seul connaît les bonnes réponses : le test les lit dans la base (comme le ferait le serveur).
const rightAnswers = (t) => t.db.store.get('academy_exams/stud_PATHEXAM01').session.items.map((i) => i.correct);
const age = (t, ms) => { const k = 'academy_exams/stud_PATHEXAM01', d = t.db.store.get(k); d.session.startedAt -= ms; d.session.expiresAt -= ms; d.attempts.forEach((a) => { a.at -= ms; }); t.db.store.set(k, d); };

test('module : le tirage couvre toutes les leçons, mélange les réponses et ne montre jamais la bonne réponse', () => {
  const docs = LESSONS.map((id) => ({ lessonId: id, lesson: { title: 'T' + id, quiz: mkQ(4, 'q'), exam: mkQ(4, 'e') } }));
  const bank = X.bankFrom(docs, LESSONS);
  assert.strictEqual(bank.length, 12);
  assert.strictEqual(X.bankFrom(docs, ['l1_1']).length, 4, 'seulement les leçons terminées');
  const s = X.newSession(bank, [], 1000);
  assert.strictEqual(s.items.length, 9, '3 questions au plus par leçon');
  assert.deepStrictEqual(new Set(s.items.map((i) => i.lessonId)), new Set(LESSONS), 'toutes les leçons sont interrogées');
  const pub = JSON.stringify(X.publicQuestions(s));
  assert.ok(!/correct|answer|why/.test(pub), 'aucune réponse dans ce que voit l\'élève');
  s.items.forEach((i) => assert.strictEqual(i.options.length, 4));
  const orders = new Set(); for (let k = 0; k < 12; k++) orders.add(X.newSession(bank, [], 1).items.map((i) => i.key).join());
  assert.ok(orders.size > 1, "l'ordre change d'un essai à l'autre");
});

test('module : anciennes leçons sans banque d\'examen = le quiz sert de banque ; plafond de 20 questions', () => {
  const old = [{ lessonId: 'a', lesson: { title: 'A', quiz: mkQ(4, 'q') } }];
  assert.strictEqual(X.bankFrom(old, ['a']).length, 4);
  const many = Array.from({ length: 12 }, (_, i) => ({ lessonId: 'x' + i, lesson: { title: 'X', exam: mkQ(4, 'e'), quiz: mkQ(4, 'q') } }));
  const s = X.newSession(X.bankFrom(many, many.map((d) => d.lessonId)), [], 1);
  assert.strictEqual(s.items.length, X.EXAM.maxQuestions);
  assert.ok(s.seconds >= X.EXAM.minSeconds && s.seconds <= X.EXAM.maxSeconds);
});

test('module : correction — réussite, échec, trop rapide, hors délai, trop de départs de l\'écran', () => {
  const docs = LESSONS.map((id) => ({ lessonId: id, lesson: { title: 'T' + id, exam: mkQ(4, 'e') } }));
  const s = X.newSession(X.bankFrom(docs, LESSONS), [], 0);
  const good = s.items.map((i) => i.correct), at = 60000;
  assert.deepStrictEqual([X.grade(s, good, at, 0).passed, X.grade(s, good, at, 0).score], [true, 100]);
  const bad = good.map((v) => (v + 1) % 4);
  const g = X.grade(s, bad, at, 0);
  assert.deepStrictEqual([g.passed, g.score], [false, 0]); assert.ok(g.weak.length === 3, 'les leçons à revoir sont indiquées');
  assert.strictEqual(X.grade(s, good, 1000, 0).reason, 'fast');
  assert.strictEqual(X.grade(s, good, s.expiresAt + X.EXAM.graceMs + 1, 0).reason, 'time');
  assert.strictEqual(X.grade(s, good, at, X.EXAM.maxLeaves + 1).reason, 'leaves');
  assert.strictEqual(X.grade(s, good, at, X.EXAM.maxLeaves).passed, true, 'les départs tolérés ne punissent pas');
  const part = good.slice(); part[0] = (part[0] + 1) % 4; part[1] = null;
  assert.strictEqual(X.grade(s, part, at, 0).correct, s.items.length - 2, 'sans réponse = faux');
});

test('examen : impossible avant d\'avoir terminé toutes les leçons', async () => {
  const t = setup();
  t.db.store.get('academy_paths/PATHEXAM01').completed = ['l1_1'];
  await assert.rejects(() => start(t), /Termine d'abord les 2 leçon/);
});

test('examen : démarrer, recharger = même copie et même chrono, rendre = note sans bonnes réponses', async () => {
  const t = setup();
  const a = await start(t);
  assert.strictEqual(a.questions.length, 9);
  assert.ok(!JSON.stringify(a).includes('"correct"') && !JSON.stringify(a).includes('answer'), 'aucune réponse envoyée');
  const b = await start(t);
  assert.strictEqual(b.resumed, true); assert.strictEqual(b.sessionId, a.sessionId);
  assert.deepStrictEqual(b.questions, a.questions);
  age(t, 120000);   // 2 minutes plus tard : lecture réaliste
  const r = await submit(t, a.sessionId, rightAnswers(t));
  assert.deepStrictEqual([r.passed, r.score, r.passMark], [true, 100, 75]);
  assert.ok(!('review' in r) && !JSON.stringify(r).includes('"correct":[') , 'on ne révèle pas les corrections');
  const path = t.db.store.get('academy_paths/PATHEXAM01');
  assert.strictEqual(path.exam.passed, true); assert.strictEqual(path.exam.score, 100);
  await assert.rejects(() => submit(t, a.sessionId, rightAnswers(t)), /déjà été rendue/);
  await assert.rejects(() => start(t), /déjà réussi/);
});

test('examen : échec -> pause de 10 minutes, nouvelles questions mélangées, 3 essais par 24 h', async () => {
  const t = setup();
  const a = await start(t); age(t, 120000);
  const wrong = rightAnswers(t).map((v) => (v + 1) % 4);
  const r1 = await submit(t, a.sessionId, wrong);
  assert.deepStrictEqual([r1.passed, r1.score, r1.attemptsLeft], [false, 0, 2]);
  assert.ok(r1.weak.length > 0 && r1.nextAt > Date.now(), 'leçons à revoir + heure du prochain essai');
  await assert.rejects(() => start(t), /repasser l'examen dans/);
  age(t, 11 * 60000);
  const b = await start(t); assert.notStrictEqual(b.sessionId, a.sessionId); assert.strictEqual(b.attemptNo, 2);
  age(t, 120000); await submit(t, b.sessionId, rightAnswers(t).map((v) => (v + 1) % 4));
  age(t, 11 * 60000);
  const c = await start(t); age(t, 120000); const r3 = await submit(t, c.sessionId, rightAnswers(t).map((v) => (v + 1) % 4));
  assert.strictEqual(r3.attemptsLeft, 0);
  age(t, 11 * 60000);
  await assert.rejects(() => start(t), /tes 3 essais des dernières 24 heures/);
  assert.ok(t.db.store.get('academy_paths/PATHEXAM01').exam === undefined, 'jamais validé');
});

test('examen : session abandonnée = essai consommé ; copie trop rapide ou hors délai refusée', async () => {
  const t = setup();
  const a = await start(t);
  const fast = await submit(t, a.sessionId, rightAnswers(t));
  assert.deepStrictEqual([fast.passed, fast.reason], [false, 'fast']);
  assert.match(fast.reasonText, /trop vite/);
  age(t, 11 * 60000);
  const b = await start(t); age(t, (b.seconds + 120) * 1000);
  const late = await submit(t, b.sessionId, rightAnswers(t));
  assert.deepStrictEqual([late.passed, late.reason], [false, 'time']);
  age(t, 11 * 60000);
  const c = await start(t);
  assert.strictEqual(c.attemptNo, 3);
  age(t, 11 * 60000 + (c.seconds + 5) * 1000);   // abandon : jamais rendue
  await assert.rejects(() => start(t), /tes 3 essais/);
  await assert.rejects(() => submit(t, 'inconnu', []), /n'existe plus/);
});

test('examen : trop de départs de l\'écran = copie non validée', async () => {
  const t = setup();
  const a = await start(t); age(t, 120000);
  const r = await submit(t, a.sessionId, rightAnswers(t), { leaves: 9 });
  assert.deepStrictEqual([r.passed, r.reason], [false, 'leaves']);
});

test('certificat : exige l\'examen réussi, puis affiche la note de l\'examen', async () => {
  const t = setup();
  await assert.rejects(() => t.svc.study('stud', { op: 'cert', pathId: 'PATHEXAM01' }), /réussis l'examen final/);
  const a = await start(t); age(t, 120000); await submit(t, a.sessionId, rightAnswers(t));
  const c = await t.svc.study('stud', { op: 'cert', pathId: 'PATHEXAM01' });
  assert.strictEqual(c.examScore, 100); assert.strictEqual(c.already, false);
  const gp = await t.svc.study('stud', { op: 'get_path', pathId: 'PATHEXAM01' });
  assert.strictEqual(gp.path.exam.passed, true);
  assert.ok(!JSON.stringify(gp).includes('"correct"'), 'get_path ne montre aucune réponse');
});

test('leçon : le quiz visible a jusqu\'à 8 questions, la banque d\'examen reste secrète', () => {
  const raw = { title: 'T', content: 'x'.repeat(300), quiz: mkQ(8, 'q'), exam: mkQ(5, 'e') };
  const l = A.sanitizeLesson(raw);
  assert.strictEqual(l.quiz.length, 8); assert.strictEqual(l.exam.length, 5);
  const pub = A.publicLesson(l);
  assert.ok(!('exam' in pub), 'jamais envoyée à l\'élève');
  assert.ok(pub.quiz.every((x) => !('answer' in x)));
  const noExam = A.sanitizeLesson({ title: 'T', content: 'x'.repeat(300), quiz: mkQ(3, 'q') });
  assert.deepStrictEqual(noExam.exam, [], 'une leçon sans banque reste valable');
  const vf = A.sanitizeLesson({ title: 'T', content: 'x'.repeat(300), quiz: [{ q: 'Vrai ou faux : le ciel est bleu ?', options: ['Vrai', 'Faux'], answer: 0 }, ...mkQ(2, 'q')] });
  assert.strictEqual(vf.quiz.length, 3, 'les questions Vrai/Faux (2 options) sont acceptées');
});
