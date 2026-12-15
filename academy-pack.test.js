// Cours complet payant + certificat de fin de parcours (Académie, auto-études) : prix réglé dans l'admin, achat unique, génération sans quota, code unique.
const test = require('node:test');
const assert = require('node:assert');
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

function setup() {
  const { db, FV } = fakeDb();
  const admin = { firestore: { FieldValue: FV } };
  db.store.set('users/stud', { balance: 20 });
  db.store.set('users/ADMIN', { balance: 0 });
  const svc = createAcademyStudy({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, push: () => {} });
  process.env.GEMINI_API_KEY = 'k';
  let calls = 0, mode = 'ok';
  globalThis.fetch = async (url, init) => {
    calls++;
    if (mode === 'fail') return { ok: false, status: 500, text: async () => '{}' };
    const sys = JSON.parse(init.body).systemInstruction.parts[0].text;
    const body = /objet JSON/.test(sys) ? (JSON.parse(init.body).contents[0].parts[0].text.startsWith('Crée un parcours') ? PLAN : LESSON) : 'Réponse du tuteur';
    return { ok: true, status: 200, text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ text: body }] } }] }) };
  };
  return { svc, db, calls: () => calls, setMode: (m) => { mode = m; } };
}


const mkPath = async (t) => (await t.svc.study('stud', { op: 'create_path', domain: 'sport', group: 'karate', topic: 'Kata', level: 'beginner' })).path.id;
const setCfg = (t, patch) => t.db.store.set('app_config/academy_ai', patch);
// Le certificat exige l'examen final réussi (voir tests/academy-exam.test.js) : ici on le marque réussi directement.
const passExam = (t, id) => { const k = 'academy_paths/' + id; t.db.store.set(k, Object.assign({}, t.db.store.get(k), { exam: { passed: true, score: 88, at: new Date().toISOString() } })); };

test('réglages : le prix du cours complet vient de l\'admin (2,50 $ par défaut) et peut être coupé', async () => {
  const t = setup();
  let c = await t.svc.study('stud', { op: 'config' });
  assert.deepStrictEqual([c.pack.enabled, c.pack.price, c.certPrice], [true, 2.5, 0]);
  setCfg(t, { coursePackPrice: 4.75, coursePackEnabled: false, pathCertPrice: 1 });
  c = await t.svc.study('stud', { op: 'config' });
  assert.deepStrictEqual([c.pack.enabled, c.pack.price, c.certPrice], [false, 4.75, 1]);
  setCfg(t, { coursePackPrice: 99999 });
  assert.strictEqual((await t.svc.study('stud', { op: 'config' })).pack.price, 500, 'plafonné');
});

test('achat du cours complet : débit, crédit admin, droit ouvert, aucun deuxième débit', async () => {
  const t = setup(); const id = await mkPath(t);
  const r1 = await t.svc.study('stud', { op: 'pack_buy', pathId: id });
  assert.deepStrictEqual([r1.owned, r1.already, r1.paid, r1.newBalance], [true, false, 2.5, 17.5]);
  assert.strictEqual(t.db.store.get('users/ADMIN').balance, 2.5);
  const r2 = await t.svc.study('stud', { op: 'pack_buy', pathId: id });
  assert.deepStrictEqual([r2.already, r2.paid, r2.newBalance], [true, 0, 17.5]);
  assert.strictEqual(t.db.store.get('users/ADMIN').balance, 2.5, 'pas de double crédit');
  const gp = await t.svc.study('stud', { op: 'get_path', pathId: id });
  assert.strictEqual(gp.path.packOwned, true);
  const other = await mkPath(t).catch(() => null);
  if (other) assert.strictEqual((await t.svc.study('stud', { op: 'get_path', pathId: other })).path.packOwned, other === id);
});

test('achat du cours complet : solde insuffisant, fonction coupée, parcours d\'un autre élève', async () => {
  const t = setup(); const id = await mkPath(t);
  t.db.store.set('users/stud', { balance: 1 });
  await assert.rejects(() => t.svc.study('stud', { op: 'pack_buy', pathId: id }), /Solde insuffisant/);
  assert.strictEqual(t.db.store.get('users/stud').balance, 1);
  assert.ok(!(t.db.store.get('academy_ai_users/stud') || {}).packs, 'aucun droit sans paiement');
  t.db.store.set('users/stud', { balance: 20 });
  setCfg(t, { coursePackEnabled: false });
  await assert.rejects(() => t.svc.study('stud', { op: 'pack_buy', pathId: id }), /pas disponible/);
  setCfg(t, {});
  await assert.rejects(() => t.svc.study('intrus', { op: 'pack_buy', pathId: id }), /introuvable/);
});

test('cours complet : gratuit pour l\'admin et, si l\'admin le décide, pour les membres Plus', async () => {
  const t = setup(); const id = await mkPath(t);
  t.db.store.set('academy_ai_users/stud', { plusUntilMs: Date.now() + 5 * 86400000 });
  setCfg(t, { coursePackPlusFree: true });
  assert.strictEqual((await t.svc.study('stud', { op: 'config' })).pack.price, 0);
  const r = await t.svc.study('stud', { op: 'pack_buy', pathId: id });
  assert.deepStrictEqual([r.paid, r.newBalance], [0, 20]);
  assert.strictEqual(t.db.store.get('users/ADMIN').balance, 0);
  setCfg(t, { coursePackPlusFree: false });
  t.db.store.set('academy_ai_users/stud', { plusUntilMs: Date.now() + 5 * 86400000, packs: {} });
  assert.strictEqual((await t.svc.study('stud', { op: 'config' })).pack.price, 2.5, 'Plus payant si l\'admin ne l\'offre pas');
});

test('cours complet payé : les leçons se génèrent sans consommer l\'essai ; sans achat, le quota reste appliqué', async () => {
  const t = setup(); const id = await mkPath(t);
  await t.svc.study('stud', { op: 'lesson', pathId: id, lessonId: 'l1_1' });
  await t.svc.study('stud', { op: 'lesson', pathId: id, lessonId: 'l1_2' });
  await assert.rejects(() => t.svc.study('stud', { op: 'lesson', pathId: id, lessonId: 'l1_3', pack: true }), /ESSAI/, 'pack:true sans achat = quota normal');
  await t.svc.study('stud', { op: 'pack_buy', pathId: id });
  const r = await t.svc.study('stud', { op: 'lesson', pathId: id, lessonId: 'l1_3', pack: true });
  assert.strictEqual(r.cached, false);
  assert.strictEqual((await t.svc.study('stud', { op: 'config' })).trial.lessons.used, 2, 'l\'essai n\'a pas bougé');
});

test('certificat : refusé tant qu\'il reste des leçons, puis délivré une seule fois avec un code unique', async () => {
  const t = setup(); const id = await mkPath(t);
  t.db.store.set('users/stud', { balance: 20, name: 'Jean Mukendi' });
  await t.svc.study('stud', { op: 'pack_buy', pathId: id });
  for (const l of ['l1_1', 'l1_2', 'l1_3']) await t.svc.study('stud', { op: 'lesson', pathId: id, lessonId: l, pack: true });
  await t.svc.study('stud', { op: 'complete', pathId: id, lessonId: 'l1_1' });
  await assert.rejects(() => t.svc.study('stud', { op: 'cert', pathId: id }), /Termine les 2 leçon/);
  await t.svc.study('stud', { op: 'complete', pathId: id, lessonId: 'l1_2' });
  await t.svc.study('stud', { op: 'complete', pathId: id, lessonId: 'l1_3' });
  await assert.rejects(() => t.svc.study('stud', { op: 'cert', pathId: id }), /réussis l'examen final/);
  passExam(t, id);
  const c1 = await t.svc.study('stud', { op: 'cert', pathId: id });
  assert.strictEqual(c1.examScore, 88);
  assert.match(c1.code, /^CNU-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  assert.strictEqual(c1.studentName, 'Jean Mukendi');
  assert.strictEqual(c1.already, false);
  assert.strictEqual(c1.lessons, 3);
  const c2 = await t.svc.study('stud', { op: 'cert', pathId: id });
  assert.deepStrictEqual([c2.already, c2.code], [true, c1.code]);
  const codeDoc = t.db.store.get('academy_cert_codes/' + c1.code);
  assert.ok(codeDoc && codeDoc.certId === 'p_' + id, 'vérifiable avec le système de certificats existant');
  assert.strictEqual(t.db.store.get('academy_certificates/p_' + id).studentUid, 'stud');
  assert.strictEqual((await t.svc.study('stud', { op: 'get_path', pathId: id })).path.certCode, c1.code);
});

test('certificat payant (réglage admin) : débité une seule fois, refusé si solde insuffisant', async () => {
  const t = setup(); const id = await mkPath(t);
  setCfg(t, { pathCertPrice: 1.5 });
  await t.svc.study('stud', { op: 'pack_buy', pathId: id });
  for (const l of ['l1_1', 'l1_2', 'l1_3']) { await t.svc.study('stud', { op: 'lesson', pathId: id, lessonId: l, pack: true }); await t.svc.study('stud', { op: 'complete', pathId: id, lessonId: l }); }
  passExam(t, id);
  t.db.store.set('users/stud', { balance: 1, name: 'A' });
  await assert.rejects(() => t.svc.study('stud', { op: 'cert', pathId: id }), /Solde insuffisant/);
  assert.ok(!t.db.store.has('academy_certificates/p_' + id));
  t.db.store.set('users/stud', { balance: 10, name: 'A' });
  const c = await t.svc.study('stud', { op: 'cert', pathId: id });
  assert.strictEqual(c.price, 1.5);
  assert.strictEqual(t.db.store.get('users/stud').balance, 8.5);
  await t.svc.study('stud', { op: 'cert', pathId: id });
  assert.strictEqual(t.db.store.get('users/stud').balance, 8.5, 'pas de deuxième débit');
});
