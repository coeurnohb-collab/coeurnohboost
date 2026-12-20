// Modèles officiels du studio de design (api/_lib/design-templates.js) : seul l'administrateur publie,
// les utilisateurs ne voient que les modèles publiés, et tout ce qui est envoyé est contrôlé avant d'être gardé.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createDesignTemplates, cleanProject, cleanImgs, MAX_JSON, MAX_THUMB } = require('../api/_lib/design-templates');

const ADMIN = 'ADMIN_UID_123', USER = 'userAAAAAAAA';
function fakeDb() {
  const cols = {};
  const get = (c) => (cols[c] = cols[c] || new Map());
  const ref = (c, id) => ({
    id,
    get: async () => ({ id, exists: get(c).has(id), data: () => get(c).get(id) }),
    set: async (v, opt) => { const base = opt && opt.merge ? Object.assign({}, get(c).get(id) || {}) : {}; get(c).set(id, Object.assign(base, JSON.parse(JSON.stringify(v)))); },
    delete: async () => { get(c).delete(id); }
  });
  const query = (c, filters) => ({
    where: (f, op, v) => query(c, filters.concat([[f, v]])),
    limit: (lim) => ({ get: async () => ({ docs: [...get(c).entries()].filter(([, d]) => filters.every(([f, v]) => d[f] === v)).slice(0, lim).map(([id, d]) => ({ id, data: () => d })) }) })
  });
  return { db: { collection: (c) => Object.assign(query(c, []), { doc: (id) => ref(c, id) }) }, get };
}
const make = () => { const f = fakeDb(); return Object.assign({ api: createDesignTemplates({ db: f.db, admin: {}, ADMIN_UID: ADMIN }) }, f); };
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const proj = (o) => JSON.stringify(Object.assign({ fm: 'ig_post', cw: 1080, ch: 1350, bg: { k: 'solid', c1: '#14263f' }, bgi: 0, bgHas: false, dc: 'none', dcc: '', els: [{ t: 'text', id: 'a1', txt: 'Bonjour', x: 0.5, y: 0.5 }], grid: 'none' }, o));
const save = (api, o) => api.adminOp(ADMIN, Object.assign({ op: 'save', title: 'Affiche test', cat: 'biz', status: 'published', json: proj(), imgs: {}, thumb: JPG }, o));

test('seul l’administrateur peut publier, modifier ou supprimer', async () => {
  const { api } = make();
  for (const op of ['list', 'save', 'status', 'delete']) await assert.rejects(() => api.adminOp(USER, { op }), /réservée à l’administrateur/);
  await assert.rejects(() => api.adminOp('', { op: 'list' }), /réservée à l’administrateur/);
  await assert.rejects(() => api.lib('', { op: 'list' }), /Connexion requise/);
});

test('publier : l’utilisateur voit le modèle publié mais pas le brouillon', async () => {
  const { api } = make();
  const a = await save(api, { title: 'Menu du jour' });
  const b = await save(api, { title: 'Brouillon caché', status: 'draft' });
  assert.ok(a.id && b.id && a.id !== b.id);
  const u = await api.lib(USER, { op: 'list' }, Date.now() + 120000);
  assert.strictEqual(u.admin, false);
  assert.deepStrictEqual(u.templates.map((t) => t.title), ['Menu du jour']);
  assert.strictEqual(u.templates[0].fm, 'ig_post');
  assert.ok(!('json' in u.templates[0]) && !('imgs' in u.templates[0]), 'la liste reste légère');
  const ad = await api.lib(ADMIN, { op: 'list' }, Date.now() + 240000);
  assert.strictEqual(ad.admin, true);
  await assert.rejects(() => api.lib(USER, { op: 'get', id: b.id }), /pas disponible/);
  const full = await api.lib(USER, { op: 'get', id: a.id });
  assert.strictEqual(full.template.title, 'Menu du jour');
  assert.strictEqual(JSON.parse(full.template.json).els[0].txt, 'Bonjour');
  const adm = await api.lib(ADMIN, { op: 'get', id: b.id });
  assert.strictEqual(adm.template.title, 'Brouillon caché');
});

test('mise à jour, retrait, republication et suppression', async () => {
  const { api } = make();
  const a = await save(api, { title: 'Premier titre' });
  await save(api, { id: a.id, title: 'Titre modifié', cat: 'event' });
  let list = await api.adminOp(ADMIN, { op: 'list' });
  assert.strictEqual(list.templates.length, 1, 'mise à jour au même endroit, pas de doublon');
  assert.strictEqual(list.templates[0].title, 'Titre modifié'); assert.strictEqual(list.templates[0].cat, 'event');
  await api.adminOp(ADMIN, { op: 'status', id: a.id, status: 'draft' });
  assert.strictEqual((await api.lib(USER, { op: 'list' }, Date.now() + 500000)).templates.length, 0, 'retiré : invisible tout de suite');
  await api.adminOp(ADMIN, { op: 'status', id: a.id, status: 'published' });
  assert.strictEqual((await api.lib(USER, { op: 'list' }, Date.now() + 900000)).templates.length, 1);
  await api.adminOp(ADMIN, { op: 'delete', id: a.id });
  assert.strictEqual((await api.adminOp(ADMIN, { op: 'list' })).templates.length, 0);
  await assert.rejects(() => save(api, { id: 'inconnu12345' }), /introuvable/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'status', id: 'zz' }), /introuvable/);
});

test('un titre, un aperçu et un projet valides sont obligatoires', async () => {
  const { api } = make();
  await assert.rejects(() => save(api, { title: ' a ' }), /titre/i);
  await assert.rejects(() => save(api, { thumb: 'http://exemple.com/x.jpg' }), /aperçu/);
  await assert.rejects(() => save(api, { thumb: 'data:image/jpeg;base64,' + 'A'.repeat(MAX_THUMB + 10) }), /aperçu/);
  await assert.rejects(() => save(api, { json: '' }), /vide/);
  await assert.rejects(() => save(api, { json: 'pas du json' }), /illisible/);
  await assert.rejects(() => save(api, { json: JSON.stringify({ fm: 'ig_post' }) }), /invalide/);
  await assert.rejects(() => save(api, { json: proj({ fm: 'Format Bizarre!' }) }), /Format invalide/);
  await assert.rejects(() => save(api, { json: proj({ els: new Array(81).fill({ t: 'text', txt: 'x' }) }) }), /Trop d’éléments/);
  await assert.rejects(() => save(api, { json: proj({ els: [{ t: 'text', txt: 'x'.repeat(MAX_JSON) }] }) }), /trop lourd/);
});

test('les images sont contrôlées : type, taille, nombre, total', () => {
  assert.deepStrictEqual(Object.keys(cleanImgs({ a1: PX, bg: JPG }).imgs), ['a1', 'bg']);
  assert.throws(() => cleanImgs({ a1: 'https://exemple.com/a.png' }), /pas valide/);
  assert.throws(() => cleanImgs({ a1: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }), /pas valide/);
  assert.throws(() => cleanImgs({ a1: 'data:text/html;base64,PGgxPg==' }), /pas valide/);
  assert.throws(() => cleanImgs({ a1: 'data:image/png;base64,' + 'A'.repeat(530000) }), /trop lourde/);
  const many = {}; for (let i = 0; i < 9; i++) many['i' + i] = PX;
  assert.throws(() => cleanImgs(many), /Trop d’images/);
  const heavy = {}; for (let i = 0; i < 6; i++) heavy['h' + i] = 'data:image/png;base64,' + 'A'.repeat(150000);
  assert.throws(() => cleanImgs(heavy), /trop lourdes en tout/);
  assert.deepStrictEqual(cleanImgs({ 'a b/..': PX }).imgs, {}, 'les noms d’image douteux sont ignorés');
  assert.deepStrictEqual(cleanImgs(null).imgs, {});
});

test('catégorie et état inconnus : valeurs sûres par défaut ; rien d’autre n’est enregistré', async () => {
  const { api, get } = make();
  const r = await save(api, { cat: 'pirate', status: 'nimporte', extra: 'x', title: 'Titre\u0000 avec   espaces' });
  const doc = get('design_templates').get(r.id);
  assert.strictEqual(doc.cat, 'other'); assert.strictEqual(doc.status, 'published');
  assert.strictEqual(doc.title, 'Titre avec espaces');
  assert.deepStrictEqual(Object.keys(doc).sort(), ['cat', 'createdAt', 'fm', 'imgs', 'json', 'order', 'status', 'thumb', 'title', 'updatedAt']);
  assert.strictEqual(cleanProject(proj()).els, 1);
});

test('branchement : actions tpl_lib / tpl_admin, limites de fréquence, toujours 12 fonctions', () => {
  const root = path.join(__dirname, '..');
  const core = fs.readFileSync(path.join(root, 'api/_lib/payments-core.js'), 'utf8');
  assert.match(core, /require\('\.\/design-templates'\)/);
  assert.match(core, /action === 'tpl_lib'\) return res\.status\(200\)\.json\(await designTemplates\.lib\(uid,/);
  assert.match(core, /action === 'tpl_admin'\) return res\.status\(200\)\.json\(await designTemplates\.adminOp\(uid,/);
  assert.match(core, /tpl_lib: \d+,/); assert.match(core, /tpl_admin: \d+,/);
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length, 12);
});
