// Certificats de l'Académie : espace administrateur (validation manuelle optionnelle, aperçu, numéro unique, correction, annulation, vérification).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createAcademyStudy } = require('../api/_lib/academy-study');
const { createAcademyExtras } = require('../api/_lib/academy-extras');
const { createCertAdmin } = require('../api/_lib/academy-cert-admin');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function fakeDb() {
  const store = new Map();
  const key = (c, i) => c + '/' + i;
  let auto = 0;
  const FV = { arrayUnion: (...v) => ({ __op: 'union', v }), arrayRemove: (...v) => ({ __op: 'remove', v }), increment: (n) => ({ __op: 'inc', n }) };
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  function apply(old, patch, merge) {
    const base = merge && old ? clone(old) : {};
    Object.keys(patch).forEach((k) => {
      const v = patch[k];
      if (v && v.__op === 'union') base[k] = (base[k] || []).concat(v.v);
      else if (v && v.__op === 'inc') base[k] = (base[k] || 0) + v.n;
      else base[k] = clone(v);
    });
    return base;
  }
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const snap = (c, i) => { const d = store.get(key(c, i)); return { id: i, exists: !!d, data: () => clone(d), ref: ref(c, i) }; };
  const ref = (c, i) => ({
    id: i, path: key(c, i), get: async () => snap(c, i),
    set: async (d, o) => { store.set(key(c, i), apply(store.get(key(c, i)), d, !!(o && o.merge))); },
    update: async (d) => { if (!store.has(key(c, i))) throw new Error('no doc'); store.set(key(c, i), apply(store.get(key(c, i)), d, true)); }
  });
  function query(c, filters, order, lim) {
    const q = {
      where: (f, op, v) => query(c, filters.concat([[f, v]]), order, lim),
      orderBy: (f, dir) => query(c, filters, [f, dir || 'asc'], lim),
      limit: (n) => query(c, filters, order, n),
      get: async () => {
        let rows = Array.from(store.entries()).filter(([k]) => k.startsWith(c + '/')).map(([k, d]) => ({ id: k.slice(c.length + 1), d }));
        filters.forEach(([f, v]) => { rows = rows.filter((r) => getPath(r.d, f) === v); });
        if (order) { rows.sort((a, b) => String(getPath(a.d, order[0]) || '').localeCompare(String(getPath(b.d, order[0]) || ''))); if (order[1] === 'desc') rows.reverse(); }
        if (lim) rows = rows.slice(0, lim);
        return { size: rows.length, docs: rows.map((r) => snap(c, r.id)) };
      }
    };
    return q;
  }
  const db = {
    store,
    collection: (c) => Object.assign(query(c, [], null, 0), {
      doc: (i) => ref(c, i || 'auto' + String(++auto).padStart(16, '0')),
      add: async (d) => { const i = 'auto' + String(++auto).padStart(16, '0'); store.set(key(c, i), clone(d)); return ref(c, i); }
    }),
    // Transaction : lectures avant écritures (comme Firestore) ; les écritures sont appliquées à la fin.
    runTransaction: async (fn) => {
      const writes = []; let wrote = false;
      const t = {
        get: async (r) => { if (wrote) throw new Error('lecture après écriture dans la transaction'); return r.get(); },
        set: (r, d, o) => { wrote = true; writes.push(() => r.set(d, o)); },
        update: (r, d) => { wrote = true; writes.push(() => r.update(d)); }
      };
      const out = await fn(t);
      for (const w of writes) await w();
      return out;
    }
  };
  return { db, FV };
}

function setup() {
  const { db, FV } = fakeDb();
  const admin = { firestore: { FieldValue: FV } };
  const pushes = [];
  const push = async (uid, title, body) => { pushes.push([uid, title, body]); };
  db.store.set('users/ADMIN', { balance: 0, name: 'Admin' });
  db.store.set('users/stud1', { balance: 10, name: 'Marie Kabila' });
  db.store.set('users/stud2', { balance: 0.5, name: 'Jean Mbuyi' });
  const certAdmin = createCertAdmin({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, push });
  const study = createAcademyStudy({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, push, certAdmin });
  const extras = createAcademyExtras({ db, admin, ADMIN_UID: 'ADMIN', buildWalletTxEntry: (x) => x, commissionPercent: 10, randomBytes: require('crypto').randomBytes, push });
  const addPath = (id, owner, title) => db.store.set('academy_paths/' + id, {
    ownerUid: owner, title, level: 'beginner', domain: 'sport', hoursPerWeek: 3,
    modules: [{ title: 'Les bases', lessons: [{ id: 'l1' + id }, { id: 'l2' + id }] }, { title: 'Les kata', lessons: [{ id: 'l3' + id }] }],
    completed: ['l1' + id, 'l2' + id, 'l3' + id], scores: { ['l1' + id]: 80, ['l2' + id]: 90, ['l3' + id]: 100 }, exam: { passed: true, score: 88, at: '2026-12-20T10:00:00.000Z' }
  });
  addPath('abcdefghij1', 'stud1', 'Karaté débutant');
  addPath('abcdefghij2', 'stud2', 'Judo pour tous');
  return { db, study, extras, certAdmin, pushes, setPrice: (n) => db.store.set('app_config/academy_ai', { pathCertPrice: n }) };
}
const adminOp = (t, body) => t.certAdmin.adminOp('ADMIN', body);
const certOf = (t, uid, id) => t.study.study(uid, { op: 'cert', pathId: id });

test('sans validation manuelle : délivrance immédiate comme avant, avec un numéro unique qui augmente', async () => {
  const t = setup();
  const a = await certOf(t, 'stud1', 'abcdefghij1');
  const b = await certOf(t, 'stud2', 'abcdefghij2');
  assert.ok(a.success && !a.pending && /^CNU-/.test(a.code));
  assert.strictEqual(a.number, 1); assert.strictEqual(b.number, 2);
  assert.notStrictEqual(a.code, b.code);
  const again = await certOf(t, 'stud1', 'abcdefghij1');
  assert.strictEqual(again.already, true); assert.strictEqual(again.number, 1, 'le numéro ne change jamais');
  assert.deepStrictEqual(t.db.store.get('academy_certificates/p_abcdefghij1').skills, ['Les bases', 'Les kata']);
});

test('réservé à l’administrateur', async () => {
  const t = setup();
  await assert.rejects(() => t.certAdmin.adminOp('stud1', { op: 'overview' }), /réservée à l’administrateur/);
  await assert.rejects(() => t.certAdmin.adminOp('stud1', { op: 'issue', pathId: 'abcdefghij1' }), /réservée/);
});

test('validation manuelle : la demande attend, rien n’est débité ; l’admin voit l’aperçu complet puis délivre', async () => {
  const t = setup(); t.setPrice(2);
  assert.strictEqual((await adminOp(t, { op: 'overview' })).manual, false);
  await adminOp(t, { op: 'config_set', manual: true });
  const r = await certOf(t, 'stud1', 'abcdefghij1');
  assert.deepStrictEqual([r.success, r.pending], [true, true]);
  assert.ok(!t.db.store.has('academy_certificates/p_abcdefghij1'), 'pas de certificat avant validation');
  assert.strictEqual(t.db.store.get('users/stud1').balance, 10, 'rien de débité');
  assert.ok(t.pushes.some((p) => p[0] === 'ADMIN' && /demande de certificat/i.test(p[1])), 'l’admin est prévenu');
  await certOf(t, 'stud1', 'abcdefghij1');
  assert.strictEqual(Array.from(t.db.store.keys()).filter((k) => k.startsWith('academy_cert_requests/')).length, 1, 'une seule demande');

  const list = await adminOp(t, { op: 'list', kind: 'pending' });
  assert.strictEqual(list.rows.length, 1); assert.strictEqual(list.rows[0].studentName, 'Marie Kabila');

  const pv = await adminOp(t, { op: 'preview', pathId: 'abcdefghij1' });
  assert.strictEqual(pv.eligible, true); assert.strictEqual(pv.price, 2); assert.strictEqual(pv.studentBalance, 10);
  assert.strictEqual(pv.preview.code, '', 'pas de faux code dans l’aperçu'); assert.strictEqual(pv.preview.number, null);
  assert.strictEqual(pv.preview.levelLabel, 'Débutant'); assert.deepStrictEqual(pv.preview.skills, ['Les bases', 'Les kata']);
  assert.strictEqual(pv.certificate, null);

  const out = await adminOp(t, { op: 'issue', pathId: 'abcdefghij1', studentName: '  Marie  Kabila-Mutombo ', courseTitle: 'Karaté : ceinture jaune' });
  assert.strictEqual(out.certificate.studentName, 'Marie Kabila-Mutombo');
  assert.strictEqual(out.certificate.number, 1); assert.strictEqual(out.certificate.status, 'issued');
  assert.deepStrictEqual(out.certificate.original, { studentName: 'Marie Kabila', courseTitle: 'Karaté débutant' }, 'le texte d’origine est gardé');
  assert.strictEqual(t.db.store.get('users/stud1').balance, 8, '2 $ débités à la délivrance');
  assert.strictEqual(t.db.store.get('users/ADMIN').balance, 2);
  assert.ok(t.db.store.has('academy_cert_codes/' + out.certificate.code), 'code de vérification enregistré');
  assert.strictEqual(t.db.store.get('academy_cert_requests/p_abcdefghij1').status, 'approved');
  assert.ok(t.pushes.some((p) => p[0] === 'stud1' && /prêt/.test(p[1])), 'l’élève est prévenu');
  assert.ok(Array.from(t.db.store.entries()).some(([k, d]) => k.startsWith('admin_audit/') && d.action === 'cert_issue'), 'action journalisée');
  const mine = await certOf(t, 'stud1', 'abcdefghij1');
  assert.strictEqual(mine.already, true); assert.strictEqual(mine.studentName, 'Marie Kabila-Mutombo');
  const again = await adminOp(t, { op: 'issue', pathId: 'abcdefghij1' });
  assert.strictEqual(again.already, true); assert.strictEqual(t.db.store.get('users/stud1').balance, 8, 'jamais débité deux fois');
});

test('délivrer : solde insuffisant refusé clairement, « sans frais » possible', async () => {
  const t = setup(); t.setPrice(2);
  await assert.rejects(() => adminOp(t, { op: 'issue', pathId: 'abcdefghij2' }), /Solde insuffisant/);
  assert.ok(!t.db.store.has('academy_certificates/p_abcdefghij2'));
  const free = await adminOp(t, { op: 'issue', pathId: 'abcdefghij2', charge: false });
  assert.strictEqual(free.certificate.pricePaid, 0); assert.strictEqual(t.db.store.get('users/stud2').balance, 0.5);
});

test('un parcours non terminé ne peut pas recevoir de certificat, même par l’admin', async () => {
  const t = setup();
  const k = 'academy_paths/abcdefghij1'; const p = t.db.store.get(k); p.completed = ['l1abcdefghij1']; t.db.store.set(k, p);
  const pv = await adminOp(t, { op: 'preview', pathId: 'abcdefghij1' });
  assert.strictEqual(pv.eligible, false); assert.ok(pv.reasons.join(' ').includes('leçon'));
  await assert.rejects(() => adminOp(t, { op: 'issue', pathId: 'abcdefghij1' }), /Pas encore possible/);
  p.completed = ['l1abcdefghij1', 'l2abcdefghij1', 'l3abcdefghij1']; p.exam = { passed: false }; t.db.store.set(k, p);
  await assert.rejects(() => adminOp(t, { op: 'issue', pathId: 'abcdefghij1' }), /examen/);
});

test('élèves qui ont terminé sans demande : listés, puis disparaissent quand le certificat existe', async () => {
  const t = setup();
  let l = await adminOp(t, { op: 'list', kind: 'finished' });
  assert.deepStrictEqual(l.rows.map((r) => r.studentName).sort(), ['Jean Mbuyi', 'Marie Kabila']);
  await certOf(t, 'stud1', 'abcdefghij1');
  l = await adminOp(t, { op: 'list', kind: 'finished' });
  assert.deepStrictEqual(l.rows.map((r) => r.studentName), ['Jean Mbuyi']);
  l = await adminOp(t, { op: 'list', kind: 'finished', q: 'zzz' });
  assert.strictEqual(l.rows.length, 0);
});

test('refus : la raison est obligatoire, l’élève la lit, l’admin peut rouvrir', async () => {
  const t = setup();
  await adminOp(t, { op: 'config_set', manual: true });
  await certOf(t, 'stud2', 'abcdefghij2');
  await assert.rejects(() => adminOp(t, { op: 'refuse', pathId: 'abcdefghij2', reason: ' ' }), /raison/i);
  await adminOp(t, { op: 'refuse', pathId: 'abcdefghij2', reason: 'Nom incomplet sur le compte' });
  await assert.rejects(() => certOf(t, 'stud2', 'abcdefghij2'), /Nom incomplet sur le compte/);
  assert.strictEqual((await adminOp(t, { op: 'list', kind: 'refused' })).rows.length, 1);
  assert.strictEqual((await adminOp(t, { op: 'list', kind: 'pending' })).rows.length, 0);
  await adminOp(t, { op: 'reopen', pathId: 'abcdefghij2' });
  assert.strictEqual((await adminOp(t, { op: 'list', kind: 'pending' })).rows.length, 1);
  assert.ok((await certOf(t, 'stud2', 'abcdefghij2')).pending);
});

test('correction, annulation, rétablissement : la page de vérification suit', async () => {
  const t = setup();
  const c = await certOf(t, 'stud1', 'abcdefghij1');
  const id = 'p_abcdefghij1';
  const fix = await adminOp(t, { op: 'edit', certId: id, studentName: 'Marie Kabila Mutombo' });
  assert.strictEqual(fix.certificate.studentName, 'Marie Kabila Mutombo'); assert.strictEqual(fix.certificate.edited, 1);
  assert.deepStrictEqual(fix.certificate.original, { studentName: 'Marie Kabila', courseTitle: 'Karaté débutant' });
  assert.strictEqual((await adminOp(t, { op: 'edit', certId: id, studentName: 'Marie Kabila Mutombo' })).unchanged, true);
  await assert.rejects(() => adminOp(t, { op: 'edit', certId: id, studentName: 'A' }), /au moins 2/);
  let v = await t.extras.cert('anyone', { op: 'verify', code: c.code });
  assert.deepStrictEqual([v.valid, v.revoked, v.studentName, v.number], [true, false, 'Marie Kabila Mutombo', 1]);

  await assert.rejects(() => adminOp(t, { op: 'revoke', certId: id, reason: '' }), /raison/i);
  await adminOp(t, { op: 'revoke', certId: id, reason: 'Fraude constatée' });
  v = await t.extras.cert('anyone', { op: 'verify', code: c.code });
  assert.deepStrictEqual([v.valid, v.revoked], [false, true]);
  assert.ok(!JSON.stringify(v).includes('Fraude'), 'la raison n’est jamais publique');
  await assert.rejects(() => certOf(t, 'stud1', 'abcdefghij1'), /annulé/);
  assert.strictEqual((await adminOp(t, { op: 'list', kind: 'revoked' })).rows.length, 1);
  assert.strictEqual((await adminOp(t, { op: 'list', kind: 'issued' })).rows.length, 0);
  assert.ok(t.pushes.some((p) => p[0] === 'stud1' && /annulé/i.test(p[1])));

  await adminOp(t, { op: 'restore', certId: id });
  v = await t.extras.cert('anyone', { op: 'verify', code: c.code });
  assert.strictEqual(v.valid, true);
  assert.strictEqual((await certOf(t, 'stud1', 'abcdefghij1')).already, true);
  const g = await adminOp(t, { op: 'get', certId: id });
  assert.strictEqual(g.certificate.id, id); assert.strictEqual(g.history.length, 1);
  await assert.rejects(() => adminOp(t, { op: 'get', certId: '../x' }), /invalide/);
  await assert.rejects(() => adminOp(t, { op: 'nimporte' }), /inconnue/);
});

test('branchement : action cert_admin dans payments-core, 12 fonctions au plus, écran admin et filigrane du certificat', () => {
  const core = read('api/_lib/payments-core.js');
  assert.match(core, /cert_admin:\s*\d+/);
  assert.match(core, /action === 'cert_admin'\) return res\.status\(200\)\.json\(await certAdmin\.adminOp\(uid/);
  assert.match(core, /createAcademyStudy\(\{[^}]*certAdmin/);
  assert.ok(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length <= 12);
  const js = read('admin.js'), html = read('admin.html'), ui = read('admin-certs.js');
  assert.match(js, /id: "certs", label: "Certificats"/); assert.match(js, /tab === 'certs' && window\.loadCertsAdmin/);
  assert.match(html, /id="admin-tab-certs"/); assert.match(html, /id="admin-certs-box"/); assert.match(html, /admin-certs\.js/); assert.match(html, /academy-pack\.js/);
  assert.match(ui, /action: 'cert_admin'/);
  ['issue', 'issuefree', 'dorefuse', 'dorevoke', 'restore', 'savefix', 'png', 'print', 'link', 'reopen', 'savecfg'].forEach((a) => assert.ok(ui.includes("a === '" + a + "'"), 'bouton sans action : ' + a));
  assert.ok(!/onclick=/.test(ui), 'aucun gestionnaire en ligne');
  const pack = read('academy-pack.js');
  assert.match(pack, /cMarkPrev/); assert.match(pack, /cMarkRev/); assert.match(pack, /r && r\.pending/);
  assert.match(read('academy-studio.js'), /c\.revoked/);
});
