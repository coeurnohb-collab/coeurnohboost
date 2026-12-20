// Liens de contact : validation des noms/liens, liens fabriqués, bibliothèque de messages (17 catégories), honnêteté par plateforme.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const C = require('../contact-links.js')._t;

test('17 catégories de messages, 3 modèles en français et en anglais, 2 en espagnol et portugais', () => {
  assert.strictEqual(C.CATS.length, 17);
  ['sale', 'order', 'inquiry', 'service', 'booking', 'appointment', 'advert', 'marketing', 'collab', 'partner', 'company', 'complaint', 'payment', 'delivery', 'tracking', 'welcome', 'prospect']
    .forEach((c) => assert.ok(C.CATS.includes(c), c));
  C.CATS.forEach((c) => {
    assert.strictEqual(C.MSG.fr[c].length, 3, 'fr ' + c); assert.strictEqual(C.MSG.en[c].length, 3, 'en ' + c);
    assert.ok(C.MSG.es[c].length >= 2, 'es ' + c); assert.ok(C.MSG.pt[c].length >= 2, 'pt ' + c);
    assert.ok(C.CAT_N[c] && C.CAT_N[c].length === 6 && C.CAT_N[c].every((x) => x.length > 2), 'nom de catégorie ' + c);
  });
  const total = Object.keys(C.MSG).reduce((n, l) => n + C.CATS.reduce((m, c) => m + C.MSG[l][c].length, 0), 0);
  assert.ok(total >= 150, 'au moins 150 modèles, trouvé ' + total);
});

test('chaque modèle est un vrai message : pas de variable inconnue, pas de chiffres inventés, pas d\'émoji, pas de doublon', () => {
  const seen = new Set();
  Object.keys(C.MSG).forEach((l) => C.CATS.forEach((c) => C.MSG[l][c].forEach((m) => {
    assert.ok(m.length > 30 && m.length < 330, l + ' ' + c + ' longueur ' + m.length);
    (m.match(/\{[a-z]+\}/g) || []).forEach((v) => assert.ok(['{nom}', '{entreprise}', '{produit}', '{prix}', '{date}', '{ville}'].includes(v), 'variable inconnue ' + v + ' dans ' + m));
    assert.ok(!/\d/.test(m.replace(/\{[a-z]+\}/g, '')), 'pas de chiffre inventé : ' + m);
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(m), 'pas d\'émoji : ' + m);
    assert.ok(!seen.has(m), 'doublon : ' + m); seen.add(m);
  })));
});

test('personnalisation : ce qui est rempli remplace la variable, le reste apparaît entre crochets', () => {
  const t = C.MSG.fr.sale[0];
  const filled = C.fillTpl(t, { nom: 'Marie', produit: 'robe wax', prix: '25 $', entreprise: 'Zola' }, 'fr');
  assert.match(filled, /Bonjour Marie, je vous propose robe wax au prix de 25 \$/);
  assert.ok(!/\{/.test(filled));
  assert.match(C.fillTpl('Salut {nom} {date}', {}, 'en'), /Salut \[name\] \[date\]/);
  assert.match(C.fillTpl('Hola {ville}', { ville: '  ' }, 'es'), /\[ciudad\]/);
});

test('noms d\'utilisateur et liens collés : acceptés seulement s\'ils correspondent à la plateforme', () => {
  const ok = (p, raw, exp) => assert.strictEqual(C.cleanHandle(p, raw), exp, p + ' ' + raw);
  const no = (p, raw) => assert.strictEqual(C.cleanHandle(p, raw), null, p + ' ' + raw);
  ok('instagram', '@coeurnoh.universe', 'coeurnoh.universe');
  ok('instagram', 'https://www.instagram.com/coeurnoh.universe/?hl=fr', 'coeurnoh.universe');
  ok('instagram', 'instagram.com/coeurnoh', 'coeurnoh');
  ok('instagram', 'https://ig.me/m/coeurnoh', 'coeurnoh');
  no('instagram', 'https://facebook.com/coeurnoh'); no('instagram', 'a b'); no('instagram', 'a'.repeat(31)); no('instagram', 'nom!');
  ok('telegram', 'https://t.me/coeurnoh_bot', 'coeurnoh_bot'); no('telegram', 'abc'); no('telegram', '1abcdef');
  ok('messenger', 'https://m.me/coeurnoh.page', 'coeurnoh.page'); ok('messenger', 'https://www.messenger.com/t/coeurnoh.page', 'coeurnoh.page');
  ok('facebook', 'https://www.facebook.com/coeurnohuniverse', 'coeurnohuniverse'); no('facebook', 'abc');
  ok('tiktok', 'https://www.tiktok.com/@coeurnoh', '@coeurnoh'.slice(1)); ok('tiktok', '@coeurnoh', 'coeurnoh'); no('tiktok', 'x');
  ok('youtube', '@coeurnoh', 'coeurnoh'); ok('youtube', 'https://www.youtube.com/@coeurnoh', 'coeurnoh');
  ok('youtube', 'https://www.youtube.com/channel/UC' + 'a'.repeat(22), 'channel/UC' + 'a'.repeat(22)); no('youtube', 'https://www.youtube.com/channel/UCshort');
  ok('linkedin', 'https://www.linkedin.com/in/jean-dupont/', 'in/jean-dupont'); ok('linkedin', 'company/coeurnoh', 'company/coeurnoh'); ok('linkedin', 'jean-dupont', 'jean-dupont');
  ok('x', 'https://x.com/coeurnoh', 'coeurnoh'); ok('x', 'https://twitter.com/coeurnoh', 'coeurnoh'); no('x', 'a'.repeat(16));
  ok('snapchat', 'https://www.snapchat.com/add/coeurnoh', 'coeurnoh'); no('snapchat', '1abc');
  ok('pinterest', 'https://fr.pinterest.com/coeurnoh/', 'coeurnoh');
  assert.strictEqual(C.cleanHandle('instagram', '   '), '');
  assert.strictEqual(C.cleanHandle('instagram', 'https://'), null);
});

test('liens fabriqués : adresses officielles de chaque plateforme, message encodé seulement là où il est pris en charge', () => {
  assert.strictEqual(C.buildLink('whatsapp', '243812345678', ''), 'https://wa.me/243812345678');
  assert.strictEqual(C.buildLink('whatsapp', '243812345678', 'Bonjour à tous & merci ?'), 'https://wa.me/243812345678?text=Bonjour%20%C3%A0%20tous%20%26%20merci%20%3F');
  assert.strictEqual(C.buildLink('sms', '243812345678', 'Salut'), 'sms:+243812345678?&body=Salut');
  assert.strictEqual(C.buildLink('call', '243812345678', 'ignoré'), 'tel:+243812345678');
  assert.strictEqual(C.buildLink('email', { addr: 'a@b.cd', sj: 'Commande n°', }, 'Salut toi'), 'mailto:a@b.cd?subject=Commande%20n%C2%B0&body=Salut%20toi');
  assert.strictEqual(C.buildLink('email', { addr: 'a@b.cd', sj: '' }, ''), 'mailto:a@b.cd');
  assert.strictEqual(C.buildLink('telegram', 'bot_name', 'Salut'), 'https://t.me/bot_name', 'Telegram : pas de texte prérempli');
  assert.strictEqual(C.buildLink('messenger', 'page.x', 'Salut'), 'https://m.me/page.x');
  assert.strictEqual(C.buildLink('instagram', 'abc', 'Salut'), 'https://ig.me/m/abc');
  assert.strictEqual(C.buildLink('facebook', 'abcde', ''), 'https://www.facebook.com/abcde');
  assert.strictEqual(C.buildLink('tiktok', 'abc', ''), 'https://www.tiktok.com/@abc');
  assert.strictEqual(C.buildLink('youtube', 'abc', ''), 'https://www.youtube.com/@abc');
  assert.strictEqual(C.buildLink('linkedin', 'jean', ''), 'https://www.linkedin.com/in/jean');
  assert.strictEqual(C.buildLink('linkedin', 'company/acme', ''), 'https://www.linkedin.com/company/acme');
  assert.strictEqual(C.buildLink('x', 'abc', ''), 'https://x.com/abc');
  assert.strictEqual(C.buildLink('snapchat', 'abc', ''), 'https://www.snapchat.com/add/abc');
  assert.strictEqual(C.buildLink('pinterest', 'abc', ''), 'https://www.pinterest.com/abc/');
});

test('honnêteté : seules WhatsApp, SMS et e-mail promettent un message prérempli', () => {
  const pre = C.PLAT.filter((p) => p.cap === 'pre').map((p) => p.id).sort();
  assert.deepStrictEqual(pre, ['email', 'sms', 'whatsapp']);
  assert.deepStrictEqual(C.PLAT.filter((p) => p.cap === 'dm').map((p) => p.id).sort(), ['instagram', 'messenger', 'telegram']);
  assert.strictEqual(C.PLAT.length, 14);
  ['cap_pre', 'cap_dm', 'cap_prof', 'cap_none', 'err_handle', 'err_email', 'act_pre_t', 'act_dm', 'act_prof'].forEach((k) => {
    assert.strictEqual(C.U[k].length, 6, k); assert.ok(C.U[k].every((s) => s.length > 6), k);
  });
  assert.match(C.U.cap_prof[0], /limite de la plateforme/); assert.match(C.U.cap_dm[1], /platform limit/);
  Object.keys(C.U).forEach((k) => { if (!/^act_|^cap_/.test(k)) assert.strictEqual(C.U[k].length, 6, k); });
});

test('adresses e-mail : acceptées ou refusées comme il faut', () => {
  ['a@b.co', 'prenom.nom+tag@exemple.org', 'x_y@sub.domaine.cd'].forEach((e) => assert.ok(C.EMAIL_RX.test(e), e));
  ['', 'a@b', 'a b@c.de', '@c.de', 'a@@c.de', 'a@c.d', 'a@c,de'].forEach((e) => assert.ok(!C.EMAIL_RX.test(e), e));
});

test('intégration : outil chargé à la demande, ancien outil gardé en secours, fichier sans émoji ni dégradé', () => {
  const tb = read('toolbox-pro.js');
  assert.match(tb, /builders\.wa = function \(body\)[\s\S]{0,900}CNContact\.mount/);
  assert.match(tb, /builders\.waOld = function/);
  assert.match(tb, /ensureScript\('contact-links\.js\?v=/);
  const src = read('contact-links.js');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(src), 'pas d\'émoji');
  assert.ok(!/(linear|radial|conic)-gradient\(/.test(src), 'pas de dégradé');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(src), 'aucun appel réseau : tout reste sur le téléphone');
  assert.match(read('menu-pro.js'), /tool_wa: \['Liens de contact'/);
});
