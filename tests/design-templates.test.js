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
  const runTransaction = async (fn) => {
    const writes = [];
    const t = {
      get: async (r) => r.get(),
      set: (r, v, opt) => { writes.push(() => r.set(v, opt)); },
      update: (r, v) => { writes.push(() => r.set(v, { merge: true })); }
    };
    const out = await fn(t);
    for (const w of writes) await w();
    return out;
  };
  let seq = 0;
  return { db: { collection: (c) => Object.assign(query(c, []), { doc: (id) => ref(c, id || 'auto' + (++seq)) }), runTransaction }, get };
}
const make = () => { const f = fakeDb(); return Object.assign({ api: createDesignTemplates({ db: f.db, admin: {}, ADMIN_UID: ADMIN, buildWalletTxEntry: (o) => Object.assign({ createdAt: 'now' }, o) }) }, f); };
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
  assert.deepStrictEqual(Object.keys(doc).sort(), ['cat', 'catName', 'createdAt', 'desc', 'fm', 'imgs', 'json', 'order', 'premium', 'prev', 'price', 'status', 'thumb', 'title', 'updatedAt']);
  assert.strictEqual(doc.premium, false); assert.strictEqual(doc.price, 0);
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


test('catégories : les 27 catégories du studio, et une catégorie créée par l’administrateur', async () => {
  const { api } = make();
  for (const c of ['pub', 'prod', 'corp', 'tech', 'event', 'conf', 'form', 'edu', 'resto', 'mode', 'immo', 'mkt', 'social', 'bday', 'invite', 'ann', 'promo', 'serv', 'card', 'wed', 'concert', 'auto', 'beauty', 'banner', 'cover', 'igpost', 'fbpost', 'ytthumb']) {
    const r = await save(api, { title: 'Test ' + c, cat: c });
    const back = (await api.adminOp(ADMIN, { op: 'list' })).templates.find((t) => t.id === r.id);
    assert.strictEqual(back.cat, c, 'catégorie refusée par le serveur : ' + c);
    assert.ok(r.id);
  }
  const a = await save(api, { title: 'Affiche mariage', cat: 'x:inconnu', catName: 'Mariages & Fêtes' });
  const row = (await api.adminOp(ADMIN, { op: 'list' })).templates.find((t) => t.id === a.id);
  assert.strictEqual(row.cat, 'x:mariages-fetes'); assert.strictEqual(row.catName, 'Mariages & Fêtes');
  const lst = await api.lib(USER, { op: 'list' }, Date.now() + 700000);
  assert.deepStrictEqual(lst.cats, [{ id: 'x:mariages-fetes', name: 'Mariages & Fêtes' }]);
  const u = await save(api, { title: 'Sans nom', cat: 'x:truc' });
  assert.strictEqual((await api.adminOp(ADMIN, { op: 'list' })).templates.find((t) => t.id === u.id).cat, 'other', 'catégorie libre sans nom : « autre »');
});

test('description, aperçu personnalisé et modification des informations sans toucher au dessin', async () => {
  const { api, get } = make();
  const a = await save(api, { title: 'Avec infos', desc: '  Une   belle affiche  ', prev: PX });
  const doc = get('design_templates').get(a.id);
  assert.strictEqual(doc.desc, 'Une belle affiche'); assert.strictEqual(doc.prev, PX);
  await assert.rejects(() => save(api, { prev: 'http://x/y.jpg' }), /aperçu/);
  const before = doc.json;
  await api.adminOp(ADMIN, { op: 'meta', id: a.id, title: 'Titre neuf', cat: 'resto', desc: 'Nouvelle description', premium: true, price: 2.5, status: 'draft' });
  const d2 = get('design_templates').get(a.id);
  assert.strictEqual(d2.title, 'Titre neuf'); assert.strictEqual(d2.cat, 'resto'); assert.strictEqual(d2.premium, true); assert.strictEqual(d2.price, 2.5); assert.strictEqual(d2.status, 'draft');
  assert.strictEqual(d2.json, before, 'le dessin n’est pas touché');
  await assert.rejects(() => api.adminOp(USER, { op: 'meta', id: a.id, title: 'Piraté' }), /réservée/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'meta', id: a.id, title: 'x' }), /titre/i);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'meta', id: 'inconnu12345', title: 'Valide' }), /introuvable/);
});

test('premium : prix obligatoire, ouverture bloquée tant que le modèle n’est pas acheté', async () => {
  const { api } = make();
  await assert.rejects(() => save(api, { premium: true }), /prix/i);
  await assert.rejects(() => save(api, { premium: true, price: 0 }), /prix/i);
  await assert.rejects(() => save(api, { premium: true, price: 9999 }), /trop élevé/);
  const a = await save(api, { title: 'Modèle payant', premium: true, price: 3, prev: PX });
  const lst = await api.lib(USER, { op: 'list' }, Date.now() + 800000);
  const t = lst.templates.find((x) => x.id === a.id);
  assert.strictEqual(t.premium, true); assert.strictEqual(t.price, 3); assert.strictEqual(t.owned, false);
  assert.ok(!('json' in t), 'le dessin d’un modèle payant n’est jamais dans la liste');
  await assert.rejects(() => api.lib(USER, { op: 'get', id: a.id }), /premium/);
  const pv = await api.lib(USER, { op: 'preview', id: a.id });
  assert.strictEqual(pv.template.owned, false); assert.strictEqual(pv.template.prev, PX); assert.ok(!('json' in pv.template));
  assert.strictEqual((await api.lib(ADMIN, { op: 'get', id: a.id })).template.title, 'Modèle payant', 'l’administrateur ouvre tout');
});

test('achat d’un modèle premium : portefeuille débité, administrateur crédité, relevé écrit, déblocage définitif', async () => {
  const { api, get } = make();
  get('users').set(USER, { balance: 10 }); get('users').set(ADMIN, { balance: 100 }); get('users').set('pauvre123456', { balance: 1 });
  const a = await save(api, { title: 'Modèle payant', premium: true, price: 3.5 });
  const r = await api.lib(USER, { op: 'buy', id: a.id });
  assert.strictEqual(r.success, true); assert.strictEqual(r.already, false); assert.strictEqual(r.paid, 3.5); assert.strictEqual(r.newBalance, 6.5);
  assert.strictEqual(get('users').get(USER).balance, 6.5); assert.strictEqual(get('users').get(ADMIN).balance, 103.5);
  const tx = [...get('wallet_transactions').values()];
  assert.strictEqual(tx.length, 2);
  const mine = tx.find((x) => x.uid === USER), his = tx.find((x) => x.uid === ADMIN);
  assert.strictEqual(mine.type, 'design_template'); assert.strictEqual(mine.amount, -3.5); assert.strictEqual(mine.balanceAfter, 6.5); assert.strictEqual(mine.relatedId, a.id);
  assert.strictEqual(his.type, 'design_income'); assert.strictEqual(his.amount, 3.5); assert.strictEqual(his.balanceAfter, 103.5);
  assert.ok(get('design_unlocks').has(USER + '_' + a.id));
  // deuxième achat : rien n'est débité, le modèle reste ouvert
  const again = await api.lib(USER, { op: 'buy', id: a.id });
  assert.strictEqual(again.already, true); assert.strictEqual(again.paid, 0); assert.strictEqual(get('users').get(USER).balance, 6.5); assert.strictEqual([...get('wallet_transactions').values()].length, 2);
  const full = await api.lib(USER, { op: 'get', id: a.id });
  assert.strictEqual(full.template.title, 'Modèle payant');
  assert.strictEqual((await api.lib(USER, { op: 'list' }, Date.now() + 900000)).templates[0].owned, true);
  // solde insuffisant : rien ne bouge
  await assert.rejects(() => api.lib('pauvre123456', { op: 'buy', id: a.id }), /Solde insuffisant/);
  assert.strictEqual(get('users').get('pauvre123456').balance, 1); assert.ok(!get('design_unlocks').has('pauvre123456_' + a.id));
  // compte inconnu, brouillon, identifiant invalide
  await assert.rejects(() => api.lib('inconnu123456', { op: 'buy', id: a.id }), /Compte introuvable/);
  await api.adminOp(ADMIN, { op: 'status', id: a.id, status: 'draft' });
  await assert.rejects(() => api.lib(USER, { op: 'buy', id: a.id }), /pas disponible/);
  await assert.rejects(() => api.lib(USER, { op: 'buy', id: '!' }), /introuvable/);
});

test('un modèle gratuit se « débloque » sans rien payer ; l’administrateur n’est jamais débité', async () => {
  const { api, get } = make();
  get('users').set(USER, { balance: 5 }); get('users').set(ADMIN, { balance: 50 });
  const f = await save(api, { title: 'Gratuit' });
  const r = await api.lib(USER, { op: 'buy', id: f.id });
  assert.strictEqual(r.paid, 0); assert.strictEqual(get('users').get(USER).balance, 5); assert.strictEqual(get('wallet_transactions').size, 0);
  const p = await save(api, { title: 'Payant', premium: true, price: 4 });
  const ad = await api.lib(ADMIN, { op: 'buy', id: p.id });
  assert.strictEqual(ad.paid, 0); assert.strictEqual(get('users').get(ADMIN).balance, 50);
});

// ---- Éléments intégrés masqués par l'administrateur (modèles, fonds, polices) ----
test('masquer : seul l’administrateur peut masquer ou remettre ; tout le monde reçoit la liste', async () => {
  const { api } = make();
  for (const op of ['hide', 'hide_many', 'hide_reset']) await assert.rejects(() => api.adminOp(USER, { op, kind: 'tpl', id: 'q_besoin', ids: ['q_besoin'] }), /réservée à l’administrateur/);
  const r0 = await api.lib(USER, { op: 'hidden' });
  assert.deepStrictEqual(r0.hidden, { tpl: [], bg: [], font: [] });
  assert.strictEqual(r0.admin, false);
  await assert.rejects(() => api.lib('', { op: 'hidden' }), /Connexion requise/);
});

test('masquer un modèle, un fond et une police : visible dans la liste des utilisateurs, réversible', async () => {
  const { api } = make();
  await api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: 'q_besoin' });
  await api.adminOp(ADMIN, { op: 'hide', kind: 'bg', id: 'b1a2b3c' });
  const r = await api.adminOp(ADMIN, { op: 'hide', kind: 'font', id: 'rac' });
  assert.deepStrictEqual(r.hidden, { tpl: ['q_besoin'], bg: ['b1a2b3c'], font: ['rac'] });
  const u = await api.lib(USER, { op: 'hidden' }, Date.now() + 120000);
  assert.deepStrictEqual(u.hidden, { tpl: ['q_besoin'], bg: ['b1a2b3c'], font: ['rac'] });
  assert.strictEqual((await api.lib(ADMIN, { op: 'hidden' })).admin, true);
  // même élément masqué deux fois : une seule entrée
  await api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: 'q_besoin' });
  assert.deepStrictEqual((await api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: 'q_besoin' })).hidden.tpl, ['q_besoin']);
  // remettre
  const back = await api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: 'q_besoin', hidden: false });
  assert.deepStrictEqual(back.hidden.tpl, []);
  assert.deepStrictEqual(back.hidden.font, ['rac']);
});

test('masquer plusieurs éléments d’un coup, puis tout remettre (un type ou tout)', async () => {
  const { api } = make();
  const m = await api.adminOp(ADMIN, { op: 'hide_many', kind: 'font', ids: ['rac', 'fug', 'ato', 'bad id!', ''] });
  assert.deepStrictEqual(m.hidden.font, ['rac', 'fug', 'ato']);
  await api.adminOp(ADMIN, { op: 'hide', kind: 'bg', id: 'bxyz' });
  const r1 = await api.adminOp(ADMIN, { op: 'hide_reset', kind: 'font' });
  assert.deepStrictEqual(r1.hidden, { tpl: [], bg: ['bxyz'], font: [] });
  const r2 = await api.adminOp(ADMIN, { op: 'hide_reset', kind: 'all' });
  assert.deepStrictEqual(r2.hidden, { tpl: [], bg: [], font: [] });
});

test('masquer : types et identifiants contrôlés, éléments de base protégés', async () => {
  const { api } = make();
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'hide', kind: 'users', id: 'abc' }), /Type inconnu/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: '../../x' }), /Élément introuvable/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: 'a'.repeat(60) }), /Élément introuvable/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'hide', kind: 'tpl', id: 'blank' }), /de base/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'hide', kind: 'font', id: 'mon' }), /de base/);
  await assert.rejects(() => api.adminOp(ADMIN, { op: 'hide_reset', kind: 'nimporte' }), /Type inconnu/);
  const m = await api.adminOp(ADMIN, { op: 'hide_many', kind: 'font', ids: ['mon', 'rac'] });
  assert.deepStrictEqual(m.hidden.font, ['rac']);
});

test('masquer : branché côté studio (liste, bouton réservé à l’administrateur, remise en place)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'design-pro.js'), 'utf8');
  ['op: \'hidden\'', 'op: \'hide\'', 'op: \'hide_reset\'', 'data-hidx', 'data-hidmode', 'cn_ds_hidden'].forEach((k) => assert.ok(src.includes(k), 'manque dans design-pro.js : ' + k));
  assert.ok(/HID_ADMIN/.test(src) && /HID_CLEAN/.test(src));
  assert.strictEqual(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => /\.js$/.test(f)).length, 12);
});
