// Annuaire des vendeurs (api/_lib/shop-profile.js) : identité de la boutique, recherche, filtres, « en ligne » réel, retrait par l'admin.
// Règles : seuls les champs PUBLICS sortent ; l'état « en ligne » est calculé par le serveur ; un vendeur retiré par l'admin ne peut pas se remettre dedans.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createShopProfile, clean, publicView, norm, CATS } = require('../api/_lib/shop-profile');

const ADMIN = 'ADMIN_UID_123';
const DELETE = { __delete: true };
const CLOUD = (n) => 'https://res.cloudinary.com/demo/image/upload/v1/boutique-images/' + n + '.jpg';

function fakeDb() {
  const cols = {};
  const get = (n) => (cols[n] = cols[n] || new Map());
  const ref = (n, id) => ({
    id, _n: n,
    get: async () => ({ id, exists: get(n).has(id), data: () => get(n).get(id) }),
    set: async (v, opt) => {
      const merged = opt && opt.merge ? Object.assign({}, get(n).get(id) || {}, v) : Object.assign({}, v);
      Object.keys(merged).forEach((k) => { if (merged[k] === DELETE) delete merged[k]; });
      get(n).set(id, merged);
    },
    delete: async () => { get(n).delete(id); }
  });
  const db = {
    collection: (n) => ({
      doc: (id) => ref(n, id),
      where: (field, op, val) => ({
        limit: (lim) => ({
          get: async () => {
            const docs = [...get(n).entries()].filter(([, v]) => v[field] === val).slice(0, lim).map(([id, v]) => ({ id, data: () => v }));
            return { docs };
          }
        })
      })
    }),
    getAll: async (...refs) => Promise.all(refs.map((r) => r.get()))
  };
  return { db, cols, get };
}
const admin = { firestore: { FieldValue: { delete: () => DELETE } } };
function make() { const f = fakeDb(); return Object.assign({ api: createShopProfile({ db: f.db, admin, ADMIN_UID: ADMIN }) }, f); }

async function seed(api, uid, body) { return api.save(uid, body); }

test('identité : nom, présentation, pays, ville, catégories, logo, couverture sont nettoyés', () => {
  const { value } = clean({ shopName: '  Maison Kasa  ', about: 'Vêtements et accessoires.', country: 'cd', city: 'Kinshasa', cats: ['mode', 'mode', 'inconnue', 'beaute'], logo: CLOUD('l'), cover: CLOUD('c') });
  assert.strictEqual(value.shopName, 'Maison Kasa');
  assert.strictEqual(value.country, 'CD');
  assert.deepStrictEqual(value.cats, ['mode', 'beaute']);
  assert.strictEqual(value.logo, CLOUD('l'));
  assert.strictEqual(value.cover, CLOUD('c'));
  const bad = clean({ shopName: 'x', country: 'Congo', logo: 'https://evil.com/a.png', cover: 'javascript:alert(1)', cats: 'mode' }).value;
  assert.strictEqual(bad.country, '', 'le pays doit être un code à 2 lettres');
  assert.strictEqual(bad.logo, '', 'logo : uniquement l\'hébergeur d\'images de l\'application');
  assert.strictEqual(bad.cover, '');
  assert.deepStrictEqual(bad.cats, []);
  assert.strictEqual(clean({ shopName: 'x'.repeat(200) }).value.shopName.length, 60);
  assert.strictEqual(clean({ about: 'y'.repeat(900) }).value.about.length, 300);
});

test('nouveaux réseaux : Messenger, LinkedIn, YouTube, X, Snapchat, Pinterest (nom simple ou lien du bon réseau)', () => {
  const v = clean({ messenger: 'ma.page', linkedin: 'https://www.linkedin.com/in/moi', youtube: '@machaine', x: '@moi', snapchat: 'moi.snap', pinterest: 'https://evil.com/pinterest.com' }).value;
  assert.strictEqual(v.messenger, 'https://m.me/ma.page');
  assert.strictEqual(v.linkedin, 'https://www.linkedin.com/in/moi');
  assert.strictEqual(v.youtube, 'https://www.youtube.com/@machaine');
  assert.strictEqual(v.x, 'https://x.com/moi');
  assert.strictEqual(v.snapchat, 'https://www.snapchat.com/add/moi.snap');
  assert.strictEqual(v.pinterest, '', 'lien d\'un autre site refusé');
});

test('vue publique : l\'identité sort, « listed » seulement avec un nom de boutique, retiré par l\'admin = false', () => {
  assert.strictEqual(publicView({ whatsapp: '243812345678' }).listed, undefined);
  assert.strictEqual(publicView({ shopName: 'A', listed: true }).listed, true);
  assert.strictEqual(publicView({ shopName: 'A', listed: false }).listed, false);
  assert.strictEqual(publicView({ shopName: 'A', listed: true, dirBlocked: true }).listed, false);
  assert.strictEqual(publicView({ shopName: 'A', city: 'Goma', country: 'CD', cats: ['mode'] }).city, 'Goma');
});

test('enregistrer : une boutique avec seulement un nom est gardée ; sans rien du tout elle est supprimée', async () => {
  const { api, get } = make();
  const r = await api.save('uidAAAAAA', { shopName: 'Chez Awa' });
  assert.strictEqual(r.profile.shopName, 'Chez Awa');
  assert.ok(get('shop_profiles').has('uidAAAAAA'));
  await api.save('uidAAAAAA', { whatsapp: '', shopName: '', pay: [], payQr: '', cats: [], listed: true });
  assert.ok(!get('shop_profiles').has('uidAAAAAA'));
});

test('enregistrer : un champ absent (ancienne version de l\'application) n\'efface rien ; un champ envoyé vide est effacé', async () => {
  const { api, get } = make();
  await api.save('uidAAAAAA', { whatsapp: '243812345678', shopName: 'Maison Kasa', country: 'CD', cats: ['mode'], linkedin: 'moi.pro', logo: CLOUD('l'), listed: false });
  // ancienne version : n'envoie que les anciens champs
  await api.save('uidAAAAAA', { whatsapp: '243812345679', facebook: 'ma.page' });
  const d = get('shop_profiles').get('uidAAAAAA');
  assert.strictEqual(d.whatsapp, '243812345679', 'le champ envoyé est mis à jour');
  assert.strictEqual(d.shopName, 'Maison Kasa');
  assert.strictEqual(d.country, 'CD');
  assert.deepStrictEqual(d.cats, ['mode']);
  assert.strictEqual(d.linkedin, 'https://www.linkedin.com/in/moi.pro');
  assert.strictEqual(d.logo, CLOUD('l'));
  assert.strictEqual(d.listed, false, 'le choix « ne pas apparaître » est gardé');
  // champ envoyé vide = effacé
  await api.save('uidAAAAAA', { whatsapp: '243812345679', shopName: '', logo: '', linkedin: '' });
  const e = get('shop_profiles').get('uidAAAAAA');
  assert.strictEqual(e.shopName, '');
  assert.strictEqual(e.logo, '');
  assert.strictEqual(e.linkedin, '');
  assert.strictEqual(e.country, 'CD');
});

test('annuaire : réservé aux personnes connectées', async () => {
  const { api } = make();
  await assert.rejects(() => api.directory('', {}), /Connecte-toi/);
});

test('annuaire : recherche (sans accents), pays, catégorie, tri et totaux', async () => {
  const { api, get } = make();
  await seed(api, 'uidAAAAAA', { shopName: 'Maison Kasa', about: 'Mode africaine élégante', country: 'CD', city: 'Kinshasa', cats: ['mode'], whatsapp: '243812345678' });
  await seed(api, 'uidBBBBBB', { shopName: 'Beauté Naturelle', about: 'Soins et cosmétiques', country: 'CI', city: 'Abidjan', cats: ['beaute'], logo: CLOUD('b'), cover: CLOUD('bc') });
  await seed(api, 'uidCCCCCC', { shopName: 'Librairie Étoile', about: 'Livres numériques', country: 'CD', city: 'Lubumbashi', cats: ['ebooks'] });
  await seed(api, 'uidDDDDDD', { whatsapp: '243812345679' }); // pas de nom de boutique : jamais dans l'annuaire
  get('public_profiles').set('uidAAAAAA', { name: 'Awa K.', verified: true, photoURL: 'https://res.cloudinary.com/demo/image/upload/a.jpg', email: 'prive@x.cd' });
  get('public_profiles').set('uidBBBBBB', { name: 'Bintou' });

  const all = await api.directory('viewerXXXXX', {});
  assert.strictEqual(all.total, 3);
  assert.deepStrictEqual(all.items.map((i) => i.uid)[0], 'uidAAAAAA', 'vérifié en premier');
  assert.ok(!all.items.some((i) => i.uid === 'uidDDDDDD'));
  assert.deepStrictEqual(all.countries.map((c) => c.iso).sort(), ['CD', 'CI']);
  assert.strictEqual(all.countries.find((c) => c.iso === 'CD').n, 2);

  const accents = await api.directory('viewerXXXXX', { q: 'etoile' });
  assert.deepStrictEqual(accents.items.map((i) => i.uid), ['uidCCCCCC'], 'recherche sans accent');
  const byCity = await api.directory('viewerXXXXX', { q: 'abidjan' });
  assert.deepStrictEqual(byCity.items.map((i) => i.uid), ['uidBBBBBB']);
  const cd = await api.directory('viewerXXXXX', { country: 'cd' });
  assert.strictEqual(cd.total, 2);
  const cdMode = await api.directory('viewerXXXXX', { country: 'CD', cat: 'mode' });
  assert.deepStrictEqual(cdMode.items.map((i) => i.uid), ['uidAAAAAA']);
  assert.ok(cd.cats.some((c) => c.id === 'mode') && !cd.cats.some((c) => c.id === 'beaute'), 'les catégories proposées suivent le pays choisi');
  const none = await api.directory('viewerXXXXX', { q: 'zzzzzz' });
  assert.strictEqual(none.total, 0);
  const two = await api.directory('viewerXXXXX', { q: 'kasa mode' });
  assert.strictEqual(two.total, 1, 'tous les mots doivent correspondre');
});

test('annuaire : aucun champ privé ne sort (ni e-mail, ni numéros, ni liens de paiement)', async () => {
  const { api, get } = make();
  await seed(api, 'uidAAAAAA', { shopName: 'Maison Kasa', country: 'CD', email: 'prive@x.cd', whatsapp: '243812345678', call: '243812345670', pay: [{ label: 'Orange Money', url: 'https://pay.exemple.com/x' }] });
  get('public_profiles').set('uidAAAAAA', { name: 'Awa', email: 'prive@x.cd', phone: '+2438' });
  const r = await api.directory('viewerXXXXX', {});
  const s = JSON.stringify(r);
  assert.ok(!/prive@x\.cd|243812345678|243812345670|pay\.exemple|Orange Money|phone/.test(s), 'rien de privé dans la réponse : ' + s);
  assert.deepStrictEqual(r.items[0].channels.sort(), ['call', 'email', 'whatsapp']);
});

test('annuaire : « en ligne » calculé d\'après la présence réelle, jamais pour une personne discrète', async () => {
  const { api, get } = make();
  await seed(api, 'uidAAAAAA', { shopName: 'A boutique' });
  await seed(api, 'uidBBBBBB', { shopName: 'B boutique' });
  await seed(api, 'uidCCCCCC', { shopName: 'C boutique' });
  await seed(api, 'uidDDDDDD', { shopName: 'D boutique' });
  const now = Date.parse('2026-12-18T10:00:00.000Z');
  get('presence').set('uidAAAAAA', { lastActiveAt: '2026-12-18T09:58:00.000Z' });          // 2 min : en ligne
  get('presence').set('uidBBBBBB', { lastActiveAt: '2026-12-18T09:40:00.000Z' });          // 20 min : hors ligne
  get('presence').set('uidCCCCCC', { lastActiveAt: '2026-12-18T09:59:00.000Z' });          // en ligne mais discret
  get('presence_hidden').set('uidCCCCCC', { hidden: true });
  // D : aucune présence
  const r = await api.directory('viewerXXXXX', {}, now);
  const by = Object.fromEntries(r.items.map((i) => [i.uid, i.online]));
  assert.deepStrictEqual(by, { uidAAAAAA: true, uidBBBBBB: false, uidCCCCCC: false, uidDDDDDD: false });
});

test('annuaire : choisir de ne pas apparaître (listed=false) ou être retiré par l\'admin', async () => {
  const { api, get } = make();
  await seed(api, 'uidAAAAAA', { shopName: 'A boutique' });
  await seed(api, 'uidBBBBBB', { shopName: 'B boutique' });
  await seed(api, 'uidCCCCCC', { shopName: 'C boutique', listed: false });
  let r = await api.directory('viewerXXXXX', {});
  assert.deepStrictEqual(r.items.map((i) => i.uid).sort(), ['uidAAAAAA', 'uidBBBBBB']);
  // seul l'admin peut retirer
  await assert.rejects(() => api.adminDirectory('uidAAAAAA', { uid: 'uidBBBBBB', blocked: true }), /réservée/);
  const ok = await api.adminDirectory(ADMIN, { uid: 'uidBBBBBB', blocked: true });
  assert.strictEqual(ok.blocked, true);
  r = await api.directory('viewerXXXXX', {});
  assert.deepStrictEqual(r.items.map((i) => i.uid), ['uidAAAAAA'], 'retiré tout de suite (le cache est vidé)');
  // la personne retirée ne peut pas se remettre dedans en réenregistrant sa boutique
  await api.save('uidBBBBBB', { shopName: 'B boutique', listed: true });
  r = await api.directory('viewerXXXXX', {});
  assert.deepStrictEqual(r.items.map((i) => i.uid), ['uidAAAAAA']);
  assert.ok(get('shop_profiles').get('uidBBBBBB').dirBlocked === true);
  // ses produits / sa boutique restent lisibles (seul l'annuaire est touché)
  const g = await api.get('viewerXXXXX', { uids: ['uidBBBBBB'] });
  assert.strictEqual(g.profiles.uidBBBBBB.shopName, 'B boutique');
  // l'admin peut remettre
  await api.adminDirectory(ADMIN, { uid: 'uidBBBBBB', blocked: false });
  r = await api.directory('viewerXXXXX', {});
  assert.deepStrictEqual(r.items.map((i) => i.uid).sort(), ['uidAAAAAA', 'uidBBBBBB']);
  await assert.rejects(() => api.adminDirectory(ADMIN, { uid: 'x', blocked: true }), /Identifiant/);
});

test('annuaire : pages de 24, page suivante annoncée', async () => {
  const { api } = make();
  for (let i = 0; i < 30; i++) await seed(api, 'uidSeller' + String(i).padStart(3, '0'), { shopName: 'Boutique ' + i });
  const p0 = await api.directory('viewerXXXXX', {});
  assert.strictEqual(p0.items.length, 24);
  assert.strictEqual(p0.more, true);
  assert.strictEqual(p0.total, 30);
  const p1 = await api.directory('viewerXXXXX', { page: 1 });
  assert.strictEqual(p1.items.length, 6);
  assert.strictEqual(p1.more, false);
  const ids = new Set(p0.items.concat(p1.items).map((i) => i.uid));
  assert.strictEqual(ids.size, 30, 'aucune boutique en double ni oubliée');
});

test('annuaire : mise en cache 60 s (peu de lectures), vidée dès qu\'une boutique change', async () => {
  const { api, get } = make();
  await seed(api, 'uidAAAAAA', { shopName: 'A boutique' });
  const t0 = 1000000;
  await api.directory('v1xxxxxxx', {}, t0);
  get('shop_profiles').set('uidZZZZZZ', { shopName: 'Z directe', listed: true });   // écrit « dans le dos » du serveur
  let r = await api.directory('v1xxxxxxx', {}, t0 + 30000);
  assert.strictEqual(r.total, 1, 'dans la minute : on réutilise la liste déjà lue');
  r = await api.directory('v1xxxxxxx', {}, t0 + 61000);
  assert.strictEqual(r.total, 2, 'après 60 s : liste relue');
  await seed(api, 'uidBBBBBB', { shopName: 'B boutique' });
  r = await api.directory('v1xxxxxxx', {}, t0 + 62000);
  assert.strictEqual(r.total, 3, 'une sauvegarde vide le cache tout de suite');
});

test('recherche : norm() retire accents et majuscules', () => {
  assert.strictEqual(norm('  ÉLÉGANCE Café '), 'elegance cafe');
  assert.strictEqual(norm(null), '');
  assert.deepStrictEqual(CATS, ['ebooks', 'beaute', 'mode', 'electronique', 'maison', 'autres']);
});

test('routage : actions shop_directory / shop_directory_block branchées dans payments-core avec limite de fréquence', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'payments-core.js'), 'utf8');
  assert.match(src, /shop_directory:\s*\d+/);
  assert.match(src, /shop_directory_block:\s*\d+/);
  assert.match(src, /action === 'shop_directory'\) return res\.status\(200\)\.json\(await shopProfile\.directory\(uid/);
  assert.match(src, /action === 'shop_directory_block'\) return res\.status\(200\)\.json\(await shopProfile\.adminDirectory\(uid/);
  assert.ok(fs.readdirSync(path.join(__dirname, '..', 'api')).filter((f) => f.endsWith('.js')).length <= 12, 'Vercel gratuit : 12 fonctions au plus');
});
