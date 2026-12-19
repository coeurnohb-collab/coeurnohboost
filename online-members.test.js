// Liste « Membres en ligne » : ce que le serveur donne, ce qu'il cache, et que l'écran existe en 8 langues.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const on = require('../api/_lib/online-now');

const NOW = Date.parse('2026-12-17T12:00:00Z');
const ago = (min) => new Date(NOW - min * 60000).toISOString();

// faux Firestore : presence (requête), public_profiles / presence_hidden (documents), getAll
function makeDb(data, { getAll = true } = {}) {
  const cols = { presence: {}, public_profiles: {}, presence_hidden: {}, users: {} };
  Object.keys(data).forEach((k) => { cols[k] = JSON.parse(JSON.stringify(data[k])); });
  const log = { reads: [], sets: [], deletes: [] };
  const docRef = (col, id) => ({
    col, id,
    get: async () => { log.reads.push(col + '/' + id); const d = cols[col][id]; return { id, exists: !!d, data: () => d }; },
    set: async (v, o) => { log.sets.push({ col, id, v, o }); cols[col][id] = o && o.merge ? Object.assign({}, cols[col][id] || {}, v) : v; },
    delete: async () => { log.deletes.push(col + '/' + id); delete cols[col][id]; }
  });
  const query = (filterIso, desc, lim) => {
    const run = () => {
      let rows = Object.entries(cols.presence).filter(([, d]) => !filterIso || d.lastActiveAt > filterIso);
      if (desc) rows.sort((a, b) => (a[1].lastActiveAt < b[1].lastActiveAt ? 1 : -1));
      if (lim) rows = rows.slice(0, lim);
      return rows;
    };
    return {
      where: (f, op, v) => query(v, desc, lim),
      orderBy: (f, d) => query(filterIso, d === 'desc', lim),
      limit: (n) => query(filterIso, desc, n),
      get: async () => { const rows = run(); return { size: rows.length, docs: rows.map(([id, d]) => ({ id, data: () => d })) }; },
      count: () => ({ get: async () => ({ data: () => ({ count: run().length }) }) })
    };
  };
  const db = {
    collection: (name) => Object.assign(query(null, false, 0), { doc: (id) => docRef(name, id) })
  };
  if (getAll) {
    db.getAll = async (...refs) => Promise.all(refs.map((r) => r.get()));
  }
  db._log = log; db._cols = cols;
  return db;
}

const PROFILES = {
  a: { name: 'Alice Mbala', username: 'alice', photoURL: 'https://img.example.com/a.jpg', verified: true, email: 'secret@x.com', phone: '+243000' },
  b: { name: 'Bob', username: 'bob', photoURL: 'http://insecure.example.com/b.jpg', verified: false },
  c: { name: 'Chloé', username: '', photoURL: '', verified: false },
  h: { name: 'Hidden Person', username: 'hid' },
  n: { name: '', username: '' }
};
const PRESENCE = {
  a: { lastActiveAt: ago(1) },
  b: { lastActiveAt: ago(2) },
  c: { lastActiveAt: ago(3) },
  h: { lastActiveAt: ago(1) },
  n: { lastActiveAt: ago(4) },
  old: { lastActiveAt: ago(30) }
};

test('la liste donne seulement les champs PUBLICS, sans les discrets, sans la personne qui regarde', async () => {
  on._resetCache();
  const db = makeDb({ presence: PRESENCE, public_profiles: PROFILES, presence_hidden: { h: { hidden: true } } });
  const r = await on.onlineMembers({ db, uid: 'c', now: NOW });
  assert.strictEqual(r.total, 5, 'le nombre = tous ceux qui sont en ligne (discrets compris)');
  assert.deepStrictEqual(r.members.map((m) => m.uid).sort(), ['a', 'b']);
  const a = r.members.find((m) => m.uid === 'a');
  assert.deepStrictEqual(Object.keys(a).sort(), ['lastActiveAt', 'name', 'photoURL', 'uid', 'username', 'verified']);
  assert.strictEqual(a.verified, true);
  assert.strictEqual(a.photoURL, 'https://img.example.com/a.jpg');
  const flat = JSON.stringify(r);
  assert.ok(!/secret@x\.com|\+243000/.test(flat), 'jamais d\'e-mail ni de téléphone');
  assert.ok(!flat.includes('Hidden Person'), 'le discret n\'apparaît pas');
  assert.strictEqual(r.members.find((m) => m.uid === 'b').photoURL, '', 'une photo non sécurisée (http) est ignorée');
  assert.strictEqual(r.othersCount, 2, 'discret + sans nom public, comptés sans nom');
  assert.strictEqual(r.selfHidden, false);
  assert.ok(!db._log.reads.some((x) => x.startsWith('users/')), 'la collection privée « users » n\'est jamais lue');
});

test('la personne qui regarde n\'est pas listée ; son état « discret » est rendu', async () => {
  on._resetCache();
  const db = makeDb({ presence: PRESENCE, public_profiles: PROFILES, presence_hidden: { h: { hidden: true } } });
  const r = await on.onlineMembers({ db, uid: 'h', now: NOW });
  assert.strictEqual(r.selfHidden, true);
  assert.ok(!r.members.some((m) => m.uid === 'h'));
  assert.strictEqual(r.members.length, 3);
  assert.strictEqual(r.othersCount, 1, 'seulement la personne sans nom public (moi, discret, je ne suis pas compté « autre »)');
});

test('pas de getAll disponible : même résultat (lecture une par une)', async () => {
  on._resetCache();
  const db = makeDb({ presence: PRESENCE, public_profiles: PROFILES, presence_hidden: {} }, { getAll: false });
  const r = await on.onlineMembers({ db, uid: 'zzz', now: NOW });
  assert.deepStrictEqual(r.members.map((m) => m.uid).sort(), ['a', 'b', 'c', 'h']);
});

test('le résultat est gardé 20 s : un 2e appel ne relit pas la base', async () => {
  on._resetCache();
  const db = makeDb({ presence: PRESENCE, public_profiles: PROFILES, presence_hidden: {} });
  await on.onlineMembers({ db, uid: 'x', now: NOW });
  const before = db._log.reads.length;
  await on.onlineMembers({ db, uid: 'x', now: NOW + 5000 });
  const extra = db._log.reads.slice(before).filter((r) => !r.startsWith('presence_hidden/x'));
  assert.strictEqual(extra.length, 0, 'seule la lecture « suis-je discret ? » (1 document) est refaite');
  await on.onlineMembers({ db, uid: 'x', now: NOW + 25000 });
  assert.ok(db._log.reads.length > before + 1, 'après 20 s, la liste est relue');
});

test('au plus 60 personnes affichées, le reste est compté', async () => {
  on._resetCache();
  const presence = {}, profiles = {};
  for (let i = 0; i < 90; i++) { presence['u' + i] = { lastActiveAt: ago(1 + (i % 4)) }; profiles['u' + i] = { name: 'Membre ' + i }; }
  const db = makeDb({ presence, public_profiles: profiles });
  const r = await on.onlineMembers({ db, uid: 'nobody', now: NOW });
  assert.strictEqual(r.members.length, on.MAX_MEMBERS);
  assert.strictEqual(r.total, 90);
  assert.strictEqual(r.othersCount, 30);
});

test('« Rester discret » : écrit par le serveur dans presence_hidden, jamais dans presence', async () => {
  on._resetCache();
  const db = makeDb({ presence: PRESENCE, public_profiles: PROFILES });
  assert.deepStrictEqual(await on.setHidden({ db, uid: 'a', hidden: true }), { ok: true, hidden: true });
  assert.ok(db._cols.presence_hidden.a && db._cols.presence_hidden.a.hidden === true);
  assert.ok(!db._log.sets.some((s) => s.col === 'presence'), 'le battement du téléphone n\'est pas touché');
  const r = await on.onlineMembers({ db, uid: 'zzz', now: NOW });
  assert.ok(!r.members.some((m) => m.uid === 'a'), 'après « discret », elle disparaît tout de suite de la liste (cache vidé)');
  assert.deepStrictEqual(await on.setHidden({ db, uid: 'a', hidden: false }), { ok: true, hidden: false });
  assert.ok(!db._cols.presence_hidden.a);
  assert.deepStrictEqual(await on.setHidden({ db, uid: 'a', hidden: 'oui' }), { ok: true, hidden: false }, 'seule la valeur vraie active le mode discret');
  assert.deepStrictEqual(await on.setHidden({ db, uid: '', hidden: true }), { ok: false });
});

test('le serveur : routes protégées, limitées, sans nouvelle fonction api/', () => {
  const pi = read('api/payment-initiate.js');
  assert.match(pi, /provider === 'online_list'[\s\S]{0,260}verifyCaller\(req\)[\s\S]{0,200}enforceRateLimit\(\{ scope: 'online-list'/);
  assert.match(pi, /provider === 'online_hide'[\s\S]{0,260}verifyCaller\(req\)[\s\S]{0,200}enforceRateLimit\(\{ scope: 'online-hide'/);
  assert.match(pi, /setHidden\(\{ db, uid: who\.uid, hidden: body\.hide \}\)/, 'chacun ne règle que SON propre état');
  assert.match(read('api/_lib/inactive-cleanup.js'), /SINGLE_PURGE = \[[^\]]*'presence_hidden'/, 'effacé avec le compte');
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length, 12);
});

test('l\'application : pastille cliquable, écran, retour téléphone, pas d\'écriture privée', () => {
  const sc = read('script.js');
  assert.match(sc, /function openOnlineMembers\(\)/);
  assert.match(sc, /el\.addEventListener\('keydown'[\s\S]{0,160}ev\.key === 'Enter'/, 'utilisable au clavier');
  assert.match(sc, /ov\.className = 'modal-overlay cn-online-ov'/, 'fenêtre dynamique : le bouton Retour du téléphone la ferme');
  assert.match(sc, /openProfileModal\(row\.dataset\.uid, row\.dataset\.name, row\.dataset\.verified === '1'\)/);
  assert.match(sc, /provider: 'online_list'/);
  assert.match(sc, /provider: 'online_hide', hide: want/);
  assert.match(sc, /if \(!root\.isConnected\) return;/, 'pas de mise à jour d\'un écran déjà fermé');
  assert.match(sc, /function stopPresenceUpdates\(\)[\s\S]{0,300}closeOnlineMembers\(\)/, 'fermée à la déconnexion');
  assert.match(sc, /lastActiveAt: new Date\(\)\.toISOString\(\)\s*\}\)/, 'le battement garde la même forme (règles Firestore)');
  assert.ok(!/collection\('presence_hidden'\)/.test(sc), 'le téléphone n\'écrit jamais ce choix lui-même');
  const css = read('style.css');
  assert.ok(/\.cn-on-modal\{/.test(css) && /\.cn-on-switch/.test(css));
  assert.ok(!/gradient\(/.test(css.slice(css.indexOf('.cn-on-modal{'), css.indexOf('.cn-on-modal{') + 4000)), 'pas de dégradé');
});

test('14 textes de l\'écran présents et non vides dans les 8 langues', () => {
  const keys = ['onl_title', 'onl_note', 'onl_load', 'onl_empty', 'onl_err', 'onl_wait', 'onl_retry', 'onl_here', 'onl_other_1', 'onl_other_n', 'onl_hide', 'onl_hide_hint', 'onl_hide_ok', 'onl_show_ok'];
  ['translations.js', 'lang-en.js', 'lang-es.js', 'lang-it.js', 'lang-pt.js', 'lang-de.js', 'lang-sw.js', 'lang-ln.js'].forEach((f) => {
    const src = read(f);
    keys.forEach((k) => {
      const m = src.match(new RegExp('^\\s*' + k + ': "((?:[^"\\\\]|\\\\.)*)",', 'm'));
      assert.ok(m && m[1].trim().length > 2, f + ' : ' + k);
      if (k === 'onl_other_n') assert.ok(m[1].includes('{n}'), f + ' : {n} manquant dans onl_other_n');
    });
  });
  const used = [...read('script.js').matchAll(/t\('(onl_[a-z_0-9]+)'\)/g)].map((m) => m[1]);
  used.forEach((k) => assert.ok(keys.includes(k), 'clé utilisée mais inconnue : ' + k));
});
