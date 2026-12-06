// Protection contre le spam : formulaires des mini-sites, signalements, sites suspects, compteur de /sante.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const guard = require('../api/_lib/spam-guard');
const ADMIN = '8BqWONj07hVZePHe2DrkHWYRjse2';
const FUTURE = new Date(Date.now() + 90 * 86400000).toISOString();

// ---------- serveur de pages avec une base en mémoire (collections, where, add, compteurs) ----------
function loadServer(seed, opts) {
  opts = opts || {};
  const cols = {};
  Object.keys(seed || {}).forEach((n) => { cols[n] = new Map(Object.entries(seed[n])); });
  const col = (n) => cols[n] || (cols[n] = new Map());
  let auto = 0;
  const merge = (cur, v) => { const out = Object.assign({}, cur); Object.keys(v).forEach((k) => { const x = v[k]; out[k] = x && x.__inc ? (Number(out[k]) || 0) + x.__inc : x; }); return out; };
  const snapOf = (n, ids) => { const docs = ids.map((id) => ({ id, exists: true, data: () => col(n).get(id) })); return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) }; };
  const ref = (n, id) => ({ id, get: async () => ({ id, exists: col(n).has(id), data: () => col(n).get(id) }), set: async (v, o) => { col(n).set(id, o && o.merge ? merge(col(n).get(id) || {}, v) : v); }, update: async (v) => { col(n).set(id, merge(col(n).get(id) || {}, v)); }, delete: async () => { col(n).delete(id); } });
  const query = (n, filters, lim) => ({
    where(f, op, v) { return query(n, filters.concat([[f, v]]), lim); }, limit(k) { return query(n, filters, k); }, orderBy() { return query(n, filters, lim); },
    get: async () => { const ids = [...col(n).keys()].filter((id) => filters.every(([f, v]) => col(n).get(id)[f] === v)).slice(0, lim || 1e9); return snapOf(n, ids); }
  });
  const db = { collection: (n) => Object.assign(query(n, [], 0), { doc: (id) => ref(n, id == null ? 'auto' + (++auto) : id), add: async (v) => { const id = 'auto' + (++auto); col(n).set(id, v); return { id }; } }), getAll: async (...r) => Promise.all(r.map((x) => x.get())), batch: () => ({ set() {}, update() {}, commit: async () => {} }) };
  const admin = { firestore: Object.assign(() => db, { FieldValue: { increment: (k) => ({ __inc: k }), serverTimestamp: () => 'ts', delete: () => ({ __del: 1 }) } }) };
  const hits = new Map(), pushes = [];
  const origLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (request === 'firebase-admin') return admin;
    if (request === './_lib/security') return {
      initFirebaseAdmin() {}, getBody: (r) => (r && r.body) || {}, verifyCaller: async () => ({ uid: 'x' }),
      enforceRateLimit: async (o) => { const k = o.scope + ':' + o.id; const n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > o.limit) { const e = new Error('Trop de demandes'); e.status = 429; throw e; } },
      cleanText: (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : ''), getClientIp: (r) => (r && r.ip) || '5.5.5.5'
    };
    if (request === './_lib/push') return { sendPushToUser: async (...a) => { pushes.push(a); } };
    if (opts.without && request === './_lib/' + opts.without) { const e = new Error("Cannot find module '" + request + "'"); e.code = 'MODULE_NOT_FOUND'; throw e; }
    return origLoad.call(this, request, ...rest);
  };
  for (const k of Object.keys(require.cache)) if (/api[\\/](render-site\.js|_lib[\\/][\w.-]+\.js)$/.test(k)) delete require.cache[k];
  const h = require('../api/render-site.js');
  Module._load = origLoad;
  return { h, cols, pushes };
}
async function call(h, req) {
  const out = { headers: {}, status: 0, body: '' };
  const res = { headersSent: false, setHeader(k, v) { out.headers[k] = v; }, status(c) { out.status = c; return this; }, send(x) { out.body = x; this.headersSent = true; return this; }, json(x) { out.body = JSON.stringify(x); out.json = x; this.headersSent = true; return this; }, end() { this.headersSent = true; return this; } };
  await h(Object.assign({ method: 'GET', query: {}, headers: { 'user-agent': 'Mozilla/5.0' }, ip: '5.5.5.5' }, req), res);
  return out;
}
const SITE = (extra) => Object.assign({ slug: 'chez-paul', status: 'published', premium: true, premiumUntil: FUTURE, businessName: 'Chez Paul', tagline: 'Cuisine congolaise à Gombe', siteType: 'restaurant', template: 'classique', booking: { enabled: true }, newsletter: { enabled: true }, createdAt: '2026-11-01T10:00:00.000Z' }, extra || {});
const seed = (extra) => ({ mini_sites: { uidA: SITE(extra) } });
const lead = (h, body, ip) => call(h, { method: 'POST', ip: ip || '7.7.7.7', body: Object.assign({ action: 'lead', kind: 'site', id: 'uidA' }, body) });
const MSG = { type: 'message', name: 'Jean Mbala', contact: 'jean@gmail.com', message: 'Bonjour, avez-vous une table pour six personnes samedi soir ?', t: 9000 };

test('anti-spam (règles) : les vrais messages passent, les pourriels sont reconnus', () => {
  const sp = (o) => guard.analyzeMessage(o).spam;
  assert.strictEqual(sp({ name: 'Jean', message: 'Bonjour, je voudrais un rendez-vous pour samedi.' }), false);
  assert.strictEqual(sp({ name: 'Marie', message: 'Voici mon site https://marie-coiffure.com pour que vous voyiez mon travail.' }), false, 'un seul lien légitime');
  assert.strictEqual(sp({ name: 'John', message: 'Hello, do you ship to Lubumbashi? Thank you.' }), false);
  assert.strictEqual(sp({ name: 'Jean', contact: 'jean@gmail.com', message: 'Écrivez-moi à jean@gmail.com ou marie@yahoo.fr pour la réservation, merci.' }), false, 'une adresse e-mail n’est pas un lien');
  assert.strictEqual(sp({ name: 'Patrick', message: 'Mbote, nalingi koyeba ndenge nini nakoki kosomba.' }), false, 'lingála');
  assert.strictEqual(sp({ name: 'Eli', message: 'Le casino de votre hôtel est-il ouvert dimanche ?' }), false, 'mot ambigu seul : pas de blocage');
  assert.strictEqual(sp({ name: 'Anne', message: 'Do you have a weight loss program for diabetic people?' }), false);
  assert.strictEqual(sp({ name: 'Bob', message: 'We offer SEO services and backlinks to rank your website' }), true);
  assert.strictEqual(sp({ name: 'x', message: 'visit http://a.ru http://b.ru http://c.ru' }), true);
  assert.strictEqual(sp({ name: 'x', message: 'http://spam.example.com/x' }), true, 'un lien seul');
  assert.strictEqual(sp({ name: 'Banque', message: 'Votre compte sera suspendu. Entrez votre mot de passe maintenant' }), true, 'hameçonnage');
  assert.strictEqual(sp({ name: 'Ivan', message: 'Привет, это очень интересное предложение для вас и вашего бизнеса http://x.ru' }), true);
  assert.strictEqual(sp({ name: 'x', message: 'buy buy buy buy buy buy buy buy buy buy buy buy' }), true);
  assert.strictEqual(sp({ name: 'x', message: 'weight loss pills click here http://a.com/x' }), true, 'mots ambigus cumulés avec un lien');
  assert.strictEqual(guard.analyzeMessage({ name: 'x', message: 'visit http://a.ru http://b.ru', strict: true }).spam, true, 'page ancienne : seuil plus bas');
  assert.strictEqual(guard.analyzeMessage({ name: 'x', message: 'visit http://a.ru http://b.ru' }).spam, false);
  assert.doesNotThrow(() => guard.analyzeMessage(null)); assert.doesNotThrow(() => guard.analyzeMessage({ message: 12, name: {}, contact: [] }));
  assert.strictEqual(guard.analyzeEmail('a@mailinator.com').spam, true); assert.strictEqual(guard.analyzeEmail('jean@gmail.com').spam, false); assert.strictEqual(guard.analyzeEmail('x').reason, 'invalide');
  assert.deepStrictEqual([300, 1499, 1500, 9000, undefined, null, 'x', -5, NaN].map(guard.formTooFast), [true, true, false, false, false, false, false, false, false]);
  assert.strictEqual(guard.dupKey(['A', 'Hello!!']), guard.dupKey(['a', 'hello']));
  assert.notStrictEqual(guard.dupKey(['a', 'b']), guard.dupKey(['a', 'c']));
  assert.strictEqual(guard.analyzeSite({ businessName: 'Boulangerie Paul', tagline: 'Pain frais', services: [{ name: 'Baguette', desc: 'La meilleure' }] }).suspicious, false);
  assert.strictEqual(guard.analyzeSite({ businessName: 'Banque', about: 'Entrez votre code PIN mobile money pour vérifier votre compte' }).suspicious, true);
  assert.strictEqual(guard.analyzeSite({ businessName: 'X', about: 'Casino en ligne, viagra, backlinks' }).suspicious, true);
  assert.strictEqual(guard.analyzeSite({ businessName: 'Casino de Kinshasa', about: 'Notre salle de jeux casino, ouverte à tous' }).suspicious, false, 'un vrai casino local n’est pas un pourriel');
  assert.doesNotThrow(() => guard.analyzeSite(null));
});

test('formulaires : un vrai message est enregistré et le propriétaire est prévenu', async () => {
  const { h, cols, pushes } = loadServer(seed());
  const r = await lead(h, MSG);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.success, true);
  assert.strictEqual(cols.site_leads.size, 1);
  const stored = [...cols.site_leads.values()][0];
  assert.strictEqual(stored.type, 'message'); assert.strictEqual(stored.name, 'Jean Mbala');
  assert.ok(pushes.length >= 1, 'le propriétaire reçoit une notification');
  assert.ok(![...(cols.spam_stats || new Map()).values()].length, 'aucun spam compté');
});

test('formulaires : pourriel, piège, remplissage trop rapide, doublon → réponse « envoyé » mais rien d’enregistré, et compteur du jour', async () => {
  const { h, cols, pushes } = loadServer(seed());
  const spamMsg = await lead(h, Object.assign({}, MSG, { name: 'Bob', message: 'We offer SEO services and backlinks to rank your website on Google' }), '8.8.8.1');
  assert.strictEqual(spamMsg.status, 200); assert.strictEqual(spamMsg.json.success, true, 'le robot ne sait pas qu’il est arrêté');
  const trap = await lead(h, Object.assign({}, MSG, { hp: 'http://x' }), '8.8.8.2'); assert.strictEqual(trap.json.success, true);
  const fast = await lead(h, Object.assign({}, MSG, { t: 250, message: 'Un autre message tout à fait normal et poli.' }), '8.8.8.3'); assert.strictEqual(fast.json.success, true);
  assert.strictEqual((cols.site_leads || new Map()).size, 0, 'rien enregistré');
  assert.strictEqual(pushes.length, 0, 'propriétaire jamais dérangé');
  const today = [...cols.spam_stats.values()][0];
  assert.strictEqual(today.total, 3); assert.ok(today.r_phrases === 1 && today.r_piege === 1 && today.r_rapide === 1);
  // doublon : le même message deux fois = un seul
  const a = await lead(h, MSG, '9.9.9.1'); const b = await lead(h, MSG, '9.9.9.2');
  assert.strictEqual(a.json.success, true); assert.strictEqual(b.json.success, true);
  assert.strictEqual(cols.site_leads.size, 1, 'doublon gardé une seule fois');
  assert.strictEqual([...cols.spam_stats.values()][0].r_doublon, 1);
  // un autre message du même visiteur passe
  await lead(h, Object.assign({}, MSG, { message: 'Et pour dimanche midi, il reste de la place ?' }), '9.9.9.3');
  assert.strictEqual(cols.site_leads.size, 2);
});

test('formulaires : newsletter (e-mail jetable refusé en silence, e-mail invalide signalé), rendez-vous, page ancienne plus sévère', async () => {
  const { h, cols } = loadServer(seed());
  const bad = await lead(h, { type: 'newsletter', email: 'x@mailinator.com', t: 9000 }, '6.6.6.1'); assert.strictEqual(bad.json.success, true);
  assert.strictEqual((cols.site_leads || new Map()).size, 0);
  const inv = await lead(h, { type: 'newsletter', email: 'pas-un-email', t: 9000 }, '6.6.6.2'); assert.strictEqual(inv.status, 400, 'une vraie personne qui se trompe est prévenue');
  const ok = await lead(h, { type: 'newsletter', email: 'marie@gmail.com', t: 9000 }, '6.6.6.3'); assert.strictEqual(ok.json.success, true);
  assert.strictEqual(cols.site_leads.size, 1);
  const dateIn = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const rdv = await lead(h, { type: 'appointment', name: 'Paul Kasongo', phone: '+243 81 234 5678', date: dateIn, time: '10:30', message: 'Pour deux personnes', t: 8000 }, '6.6.6.4');
  assert.strictEqual(rdv.json.success, true); assert.strictEqual(cols.site_leads.size, 2);
  // ancienne page sans minuterie : 2 liens suffisent pour être arrêté ; avec minuterie, non
  const old = await lead(h, { type: 'message', name: 'Zed', message: 'voir http://a.ru et http://b.ru svp merci beaucoup' }, '6.6.6.5'); assert.strictEqual(old.json.success, true);
  assert.strictEqual(cols.site_leads.size, 2, 'page ancienne : arrêté');
  await lead(h, { type: 'message', name: 'Zed', message: 'voir http://a.ru et http://b.ru svp merci beaucoup', t: 9000 }, '6.6.6.6');
  assert.strictEqual(cols.site_leads.size, 3, 'page récente : accepté (2 liens seulement)');
});

test('signalement : un visiteur signale un site, l’administrateur est prévenu, un seul signalement par personne et par jour', async () => {
  const { h, cols, pushes } = loadServer(seed());
  const rep = (b, ip) => call(h, { method: 'POST', ip: ip || '4.4.4.4', body: Object.assign({ action: 'site_report', id: 'uidA' }, b) });
  const r = await rep({ reason: 'arnaque', message: 'Ils demandent mon code PIN' });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.success, true);
  assert.strictEqual(cols.site_reports.size, 1);
  const doc = [...cols.site_reports.values()][0];
  assert.strictEqual(doc.reason, 'arnaque'); assert.strictEqual(doc.siteId, 'uidA'); assert.ok(!JSON.stringify(doc).includes('4.4.4.4'), 'l’adresse réseau n’est pas gardée');
  assert.ok([...cols.notifications.values()].some((n) => n.uid === ADMIN && n.type === 'report'), 'notification administrateur');
  assert.ok(pushes.some((p) => p[0] === ADMIN));
  await rep({ reason: 'spam' }); assert.strictEqual(cols.site_reports.size, 1, 'même personne, même jour : un seul');
  await rep({ reason: 'bidon' }, '4.4.4.5'); assert.strictEqual(cols.site_reports.size, 2);
  assert.ok([...cols.site_reports.values()].some((x) => x.reason === 'autre'), 'raison inconnue = autre');
  assert.strictEqual((await call(h, { method: 'POST', body: { action: 'site_report', id: 'inconnu' } })).status, 404);
  assert.strictEqual((await call(h, { method: 'POST', body: { action: 'site_report', id: '../x' } })).status, 400);
  assert.strictEqual((await rep({ hp: 'x' }, '4.4.4.6')).json.success, true); assert.strictEqual(cols.site_reports.size, 2, 'piège : rien enregistré');
  for (let i = 0; i < 6; i++) await rep({ reason: 'spam' }, '3.3.3.3');
  assert.strictEqual((await rep({ reason: 'spam' }, '3.3.3.3')).status, 429, 'limite par adresse');
});

test('page d’un site : bouton « Signaler », WhatsApp, minuterie du formulaire, aucun faux pas pour un aperçu', async () => {
  const { h } = loadServer(seed({ premium: false, premiumUntil: '', featureGrants: { publish: FUTURE } }));
  const p = await call(h, { query: { slug: 'chez-paul' } });
  assert.strictEqual(p.status, 200);
  assert.match(p.body, /data-lg="report"[^>]*>Signaler ce site</); assert.match(p.body, /id="lg-report"/); assert.match(p.body, /action:'site_report'/);
  assert.match(p.body, /shareSite\('wa'\)/); assert.match(p.body, /payload\.t=Date\.now\(\)-\(window\.__cnT0/);
  assert.ok(!/utm_source=mini-site|Créé avec|Crée ton propre|Coeurnoh Universe/i.test(p.body.replace(/<script[\s\S]*?<\/script>/g, '')), 'aucune marque ni lien de la plateforme dans le site de l’utilisateur');
  assert.match(p.body, /content="index, follow/);
  const s = await call(h, { query: { sample: 'restaurant' } });
  assert.ok(!/id="lg-report"/.test(s.body), 'pas de signalement sur un exemple');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(p.body.slice(p.body.indexOf('id="lg-report"'), p.body.indexOf('id="lg-report"') + 2500)), 'pas d’emoji');
});

test('site suspect : en ligne pour son propriétaire mais « noindex » et absent des plans du site ; un site normal reste référencé', async () => {
  const { h } = loadServer({ mini_sites: { uidA: SITE(), uidB: SITE({ slug: 'banque-vite', businessName: 'Banque Vite', about: 'Entrez votre code PIN mobile money pour vérifier votre compte' }) } });
  const ok = await call(h, { query: { slug: 'chez-paul' } }), bad = await call(h, { query: { slug: 'banque-vite' } });
  assert.strictEqual(bad.status, 200, 'pas supprimé');
  assert.match(ok.body, /content="index, follow/); assert.match(bad.body, /<meta name="robots" content="noindex, nofollow">/);
  const idx = await call(h, { query: { sitemap: '1' } });
  assert.match(idx.body, /\/s\/chez-paul\/sitemap\.xml/); assert.ok(!/banque-vite/.test(idx.body), 'absent de l’index des plans');
  const pages = await call(h, { query: { sitemap: 'pages' } });
  assert.match(pages.body, /\/s\/chez-paul</); assert.ok(!/banque-vite/.test(pages.body));
  const sm = await call(h, { query: { sitemap: 'site', slug: 'banque-vite' } });
  assert.strictEqual(sm.status, 200); assert.ok(!/<loc>/.test(sm.body), 'plan du site vide pour un site suspect');
});

test('/sante montre le compteur de spam ; sans spam-guard les formulaires fonctionnent encore (non protégés) et /sante le nomme', async () => {
  const a = loadServer(seed());
  await lead(a.h, Object.assign({}, MSG, { message: 'We offer SEO services and backlinks to rank your website' }), '2.2.2.2');
  const s = await call(a.h, { query: { health: '1' } });
  assert.strictEqual(s.status, 200); assert.match(s.body, /Messages de spam arrêtés aujourd’hui : <b>1<\/b>/);
  const b = loadServer(seed(), { without: 'spam-guard' });
  const r = await lead(b.h, MSG); assert.strictEqual(r.status, 200); assert.strictEqual(b.cols.site_leads.size, 1, 'le vrai message est quand même reçu');
  const hs = await call(b.h, { query: { health: '1' } });
  assert.strictEqual(hs.status, 503); assert.ok(hs.body.includes('api/_lib/spam-guard.js'));
  assert.strictEqual((await call(b.h, { query: { slug: 'chez-paul' } })).status, 200, 'les sites restent affichés');
});

test('anti-spam : le fichier est dans api/_lib, aucune fonction Vercel ajoutée, aucun secret ni donnée personnelle gardée', () => {
  assert.ok(fs.existsSync(path.join(root, 'api/_lib/spam-guard.js')));
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((x) => x.endsWith('.js')).length, 12);
  const src = fs.readFileSync(path.join(root, 'api/_lib/spam-guard.js'), 'utf8');
  assert.ok(!/process\.env|apiKey|private_key/i.test(src), 'aucune clé ni variable secrète dans le module');
  const rs = fs.readFileSync(path.join(root, 'api/render-site.js'), 'utf8');
  assert.match(rs, /LEAD_ACTIONS = \['lead', 'site_report'/);
});
