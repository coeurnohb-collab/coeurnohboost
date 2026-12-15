// Révisions espacées (Académie) : cartes des leçons terminées, boîtes de Leitner, séance notée côté serveur, points une fois par jour.
const test = require('node:test');
const assert = require('node:assert');
const R = require('../api/_lib/academy-review');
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

const LES = ['l1_1', 'l1_2'];
const lessonDoc = (id) => ({ ownerUid: 'stud', pathId: 'PATHREV001', lessonId: id, lesson: { title: 'Leçon ' + id,
  flashcards: [{ front: 'Mot ' + id + '-1', back: 'Sens 1' }, { front: 'Mot ' + id + '-2', back: 'Sens 2' }],
  quiz: [{ q: 'Question ' + id + ' ?', options: ['faux', 'vrai', 'autre'], answer: 1, why: 'Parce que.' }, { q: 'Autre ' + id + ' ?', options: ['a', 'b'], answer: 0, why: '' }] } });

function setup(completed) {
  const { db, FV } = fakeDb();
  const admin = { firestore: { FieldValue: FV } };
  db.store.set('users/stud', { balance: 5, name: 'Jean' });
  db.store.set('academy_paths/PATHREV001', { ownerUid: 'stud', title: 'Karaté', lessonsTotal: 3, completed: completed || LES.slice(), generated: ['l1_1', 'l1_2', 'l1_3'], modules: [] });
  ['l1_1', 'l1_2', 'l1_3'].forEach((id) => db.store.set('academy_study_lessons/PATHREV001_' + id, lessonDoc(id)));
  const svc = createAcademyStudy({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, push: () => {} });
  return { svc, db };
}
const deck = (t, extra) => t.svc.study('stud', Object.assign({ op: 'review_deck' }, extra || {}));
const grade = (t, cards, okFn) => t.svc.study('stud', { op: 'review_grade', results: cards.map((c, i) => ({ k: c.k, ok: okFn ? okFn(c, i) : true })) });

test('module : une carte réussie monte de boîte et revient plus tard, une carte ratée revient dans 10 minutes', () => {
  const t0 = 1000000;
  const a = R.nextState(null, true, t0);
  assert.deepStrictEqual([a.b, a.due], [1, t0 + 1 * R.DAY]);
  const b = R.nextState(a, true, t0), c = R.nextState(b, true, t0);
  assert.deepStrictEqual([b.due - t0, c.due - t0], [3 * R.DAY, 7 * R.DAY]);
  let s = c; for (let i = 0; i < 6; i++) s = R.nextState(s, true, t0);
  assert.strictEqual(s.b, 5, 'plafonné à la boîte 5');
  assert.strictEqual(s.due - t0, 30 * R.DAY);
  const f = R.nextState(s, false, t0);
  assert.deepStrictEqual([f.b, f.due - t0], [0, R.REVIEW.retryMs]);
  assert.ok(f.n > s.n);
});

test('module : clés de cartes stables, réponses nettoyées (doublons, clés invalides, plafond)', () => {
  assert.strictEqual(R.cardKey('p', 'l1_1', 'f', 0), R.cardKey('p', 'l1_1', 'f', 0));
  assert.notStrictEqual(R.cardKey('p', 'l1_1', 'f', 0), R.cardKey('p', 'l1_1', 'q', 0));
  const k = R.cardKey('p', 'l1_1', 'f', 0);
  const clean = R.cleanResults([{ k, ok: true }, { k, ok: false }, { k: 'zz', ok: true }, null, { k: R.cardKey('p', 'a', 'q', 1), ok: 'oui' }]);
  assert.strictEqual(clean.length, 2);
  assert.strictEqual(clean[1].ok, false, "seul « true » compte comme bonne réponse");
  const many = Array.from({ length: 80 }, (_, i) => ({ k: R.cardKey('p', 'x', 'f', i), ok: true }));
  assert.strictEqual(R.cleanResults(many).length, R.REVIEW.maxGrade);
});

test('révision : seules les leçons TERMINÉES donnent des cartes (flashcards + questions du quiz)', async () => {
  const t = setup();
  const d = await deck(t, { statsOnly: true });
  assert.strictEqual(d.stats.total, 8, '2 leçons × (2 flashcards + 2 questions)');
  assert.strictEqual(d.stats.due, 8);
  assert.strictEqual(d.cards.length, 0, 'statsOnly = aucune carte envoyée');
  const only1 = setup(['l1_1']);
  assert.strictEqual((await deck(only1, { statsOnly: true })).stats.total, 4);
  const none = setup([]);
  assert.strictEqual((await deck(none)).stats.total, 0);
});

test('révision : la séance contient les cartes à revoir, avec la bonne réponse au verso', async () => {
  const t = setup();
  const d = await deck(t);
  assert.strictEqual(d.cards.length, 8);
  const q = d.cards.find((c) => c.kind === 'q' && /Question l1_1/.test(c.front));
  assert.ok(q && /^vrai — Parce que\./.test(q.back));
  assert.ok(d.cards.every((c) => /^[a-f0-9]{10}$/.test(c.k) && c.front && c.back));
  const small = await deck(t, { limit: 3 });
  assert.strictEqual(small.cards.length, 3);
});

test('révision : réussir sort les cartes de la séance, rater les fait revenir après 10 minutes', async () => {
  const t = setup();
  const d = await deck(t);
  const r = await grade(t, d.cards, (c, i) => i < 6);                 // 6 bonnes, 2 ratées
  assert.deepStrictEqual([r.graded, r.right], [8, 6]);
  const st = t.db.store.get('academy_review/stud');
  assert.strictEqual(Object.keys(st.cards).length, 8);
  assert.strictEqual((await deck(t, { statsOnly: true })).stats.due, 0, 'rien à revoir tout de suite : bonnes → demain, ratées → dans 10 minutes');
  const failed = Object.keys(st.cards).filter((k) => st.cards[k].b === 0);
  assert.strictEqual(failed.length, 2);
  failed.forEach((k) => { st.cards[k].due -= 11 * 60000; });
  t.db.store.set('academy_review/stud', st);
  const later = await deck(t);
  assert.strictEqual(later.stats.due, 2);
  assert.deepStrictEqual(later.cards.map((c) => c.k).sort(), failed.sort());
});

test('révision : points et série une seule fois par jour, et seulement pour une vraie séance', async () => {
  const t = setup();
  const d = await deck(t);
  const small = await grade(t, d.cards.slice(0, 3));
  assert.strictEqual(small.xpGained, 0, 'moins de 5 cartes : pas de points');
  const g1 = await grade(t, d.cards.slice(0, 6));
  assert.strictEqual(g1.xpGained, R.REVIEW.xpDay);
  assert.ok(g1.streak >= 1);
  const g2 = await grade(t, d.cards.slice(0, 6));
  assert.strictEqual(g2.xpGained, 0, 'déjà crédité aujourd\'hui');
  assert.strictEqual(t.db.store.get('academy_ai_users/stud').xp, R.REVIEW.xpDay);
  const qs = await t.svc.study('stud', { op: 'review_stats' });
  assert.strictEqual(qs.seen, 6);
  assert.strictEqual(qs.sessions, 3);
});

test('révision : une réponse inventée (clé inconnue) ne casse rien, et on ne peut pas réviser le parcours d\'un autre', async () => {
  const t = setup();
  await assert.rejects(() => t.svc.study('stud', { op: 'review_grade', results: [] }), /Rien/);
  const r = await t.svc.study('stud', { op: 'review_grade', results: [{ k: 'aaaaaaaaaa', ok: true }] });
  assert.strictEqual(r.graded, 1);
  await assert.rejects(() => t.svc.study('other', { op: 'review_deck', pathId: 'PATHREV001' }), /introuvable/i);
  const mine = await t.svc.study('other', { op: 'review_deck' });
  assert.strictEqual(mine.stats.total, 0, 'un autre élève ne voit aucune carte');
});
