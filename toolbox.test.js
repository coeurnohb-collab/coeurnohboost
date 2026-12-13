'use strict';
// Boîte à outils v2 (toolbox-pro.js) : textes en 8 langues, numéros, styles de texte, hashtags, taux de change, QR.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'toolbox-pro.js'), 'utf8');
global.window = global; global.self = global;
require(path.join(ROOT, 'qr-lite.js'));
const TB = require(path.join(ROOT, 'toolbox-pro.js'));
const t = TB._t;

test('chaque texte existe dans les 8 langues, sans trou, avec les mêmes {0}', () => {
  const keys = Object.keys(t.T);
  assert.ok(keys.length > 110, 'dictionnaire complet');
  keys.forEach((k) => {
    const row = t.T[k];
    assert.strictEqual(row.length, 8, k + ' : 8 colonnes');
    const ph = (s) => (s.match(/\{\d\}/g) || []).sort().join();
    row.forEach((s, i) => {
      assert.ok(typeof s === 'string' && s.trim().length > 0, k + ' vide en ' + t.LANGS[i]);
      assert.strictEqual(ph(s), ph(row[0]), k + ' : {0} différent en ' + t.LANGS[i]);
    });
  });
});

test('toutes les clés tr(...) du fichier existent (directes et construites)', () => {
  const direct = new Set();
  const re = /\btr\('([a-z0-9_]+)'/g; let m;
  while ((m = re.exec(src))) direct.add(m[1]);
  direct.forEach((k) => { if (!/_$/.test(k)) assert.ok(t.T[k], 'clé manquante : ' + k); });
  ['info', 'order', 'price', 'book', 'help'].forEach((k) => { assert.ok(t.T['wa_l_' + k] && t.T['wa_x_' + k], 'wa ' + k); });
  ['hi', 'quote', 'promo', 'photo'].forEach((k) => assert.ok(t.T['ps_s_' + k], 'ps_s_' + k));
  ['sq', 'pt', 'st', 'ls'].forEach((k) => assert.ok(t.T['ps_f_' + k], 'ps_f_' + k));
  ['mod', 'cla', 'imp'].forEach((k) => assert.ok(t.T['ps_fn_' + k], 'ps_fn_' + k));
  ['top', 'mid', 'bot'].forEach((k) => assert.ok(t.T['ps_' + k], 'ps_' + k));
  ['cd', 'af', 'wd'].forEach((k) => assert.ok(t.T['hs_r_' + k], 'hs_r_' + k));
  ['text', 'wa', 'wifi', 'card', 'mail', 'sms', 'tel', 'geo'].forEach((k) => assert.ok(t.T['qr_t_' + (k === 'text' ? 'text' : k)], 'qr_t_' + k));
  ['realestate', 'education', 'health', 'agri', 'auto', 'events', 'family', 'art'].forEach((k) => assert.ok(t.T['n_' + k], 'n_' + k));
});

test('numéros : indicatif ajouté, 0 initial retiré, formats internationaux gardés, invalide refusé', () => {
  assert.strictEqual(t.fullNumber('243', '081 234 5678'), '243812345678');
  assert.strictEqual(t.fullNumber('243', '0812345678'), '243812345678');
  assert.strictEqual(t.fullNumber('243', '+243 81 234 5678'), '243812345678');
  assert.strictEqual(t.fullNumber('243', '00243812345678'), '243812345678');
  assert.strictEqual(t.fullNumber('243', '243812345678'), '243812345678');
  assert.strictEqual(t.fullNumber('243', '+33 6 12 34 56 78'), '33612345678');
  assert.strictEqual(t.fullNumber('243', ''), '');
  assert.strictEqual(t.fullNumber('243', '12'), null);
  assert.strictEqual(t.fullNumber('243', '1234567890123456789'), null);
  assert.ok(t.COUNTRIES.some((c) => c[0] === 'CD' && c[1] === '243'));
});

test('textes stylés : accents gardés, 16 styles, retournement et barré', () => {
  assert.strictEqual(t.FSTYLES.length, 16);
  const bold = t.styleText('Café 26', t.FSTYLES[0]);
  assert.ok(bold.includes('́'), 'accent conservé');
  assert.ok(!/[a-z]/.test(bold.replace(/[̀-ͯ]/g, '')), 'lettres converties');
  assert.strictEqual(t.styleText('abc', { flip: 1 }), 'ɔqɐ');
  assert.strictEqual(t.styleText('ab', { comb: '̶' }), 'a̶b̶');
  assert.strictEqual(t.styleText('Hello', t.FSTYLES[5]).startsWith('ℍ'), true, 'double barre : H réservé');
  assert.strictEqual(t.DECORS[0], '{}');
});

test('hashtags : mot-clé d\'abord, sans doublon, ville ajoutée, limite de 48', () => {
  const a = t.makeTags('Kinshasa Mode', 'fashion', 'cd', 'Lubumbashi');
  assert.strictEqual(a[0], '#kinshasamode');
  assert.ok(a.includes('#lubumbashi') && a.includes('#lubumbashilife'));
  assert.ok(a.every((x) => /^#[a-z0-9]+$/.test(x)), 'caractères sûrs');
  assert.strictEqual(new Set(a).size, a.length, 'sans doublon');
  assert.ok(a.length <= 48 && a.length >= 20);
  const b = t.makeTags('', 'agri', 'af', '');
  assert.ok(b.length >= 15 && b.includes('#agriculture'), 'sans mot-clé : idées de la niche');
  assert.strictEqual(t.makeTags('Café été', 'general', 'wd', '')[0], '#cafeete', 'accents retirés');
});

test('taux de change : 4 sources, lecture sûre, refus des données invalides', () => {
  const S = t.FX_SOURCES;
  assert.strictEqual(S.length, 4);
  assert.ok(/moneyconvert/.test(S[0].url) && /open\.er-api/.test(S[1].url));
  const mc = S[0].parse({ base: 'USD', ts: '2026-12-10T07:07:19Z', rates: { CDF: 2315.5, EUR: 0.92, BAD: 'x', xx: 3 } });
  assert.strictEqual(mc.rates.USD, 1); assert.strictEqual(mc.rates.CDF, 2315.5); assert.ok(!('BAD' in mc.rates) && !('xx' in mc.rates));
  assert.ok(mc.t > 1e12);
  const er = S[1].parse({ result: 'success', rates: { USD: 1, CDF: 2300 }, time_last_update_unix: 1765324800 });
  assert.strictEqual(er.t, 1765324800000);
  const cd = S[2].parse({ date: '2026-12-10', usd: { cdf: 2310, eur: 0.9, 'bad-code': 5 } });
  assert.strictEqual(cd.rates.CDF, 2310); assert.ok(!('BAD-CODE' in cd.rates));
  assert.throws(() => S[0].parse(null)); assert.throws(() => S[1].parse({ result: 'error' })); assert.throws(() => S[3].parse({}));
});

test('QR : jusqu\'à ~660 octets, au-delà refusé, SVG propre, Wi-Fi protégé', () => {
  const enc = global.CNQR.encode;
  const big = 'a'.repeat(660), tooBig = 'a'.repeat(700);
  const m = enc(big);
  assert.ok(m && (m.length - 17) / 4 === 20, 'version 20 pour 660 octets');
  assert.strictEqual(enc(tooBig), null);
  assert.ok(enc('x'.repeat(214)) && (enc('x'.repeat(214)).length - 17) / 4 === 11, 'v11 au-delà de 213');
  const svg = t.qrSvg(enc('https://coeurnohuniverse.com'), '#14263f', '#ffffff', 'rounded');
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+"/);
  assert.ok(!/<script|onload|javascript:/i.test(svg));
  assert.strictEqual(t.wifiEsc('a;b:c,d"e'+String.fromCharCode(92)+'f'), 'a'+String.fromCharCode(92)+';b'+String.fromCharCode(92)+':c'+String.fromCharCode(92)+',d'+String.fromCharCode(92)+'"e'+String.fromCharCode(92,92)+'f');
  assert.ok(t.contrast('#000000', '#ffffff') > 20 && t.contrast('#777777', '#888888') < 2);
});

test('branchement : menu-pro charge toolbox-pro, garde l\'ancien code en secours, CSP à jour', () => {
  const menu = fs.readFileSync(path.join(ROOT, 'menu-pro.js'), 'utf8');
  assert.match(menu, /var TOOLBOX_IDS = \{ qr: 1, wa: 1, font: 1, fx: 1, meme: 1, hash: 1 \}/);
  assert.match(menu, /withToolbox\(function \(tb\)[\s\S]*?\}, legacy\)/, 'repli sur l\'ancien outil si le fichier ne charge pas');
  const verMenu = /toolbox-pro\.js\?v=(\d+)/.exec(menu)[1];
  assert.ok(verMenu.length >= 8);
  const csp = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  ['https://cdn.moneyconvert.net', 'https://cdn.jsdelivr.net', 'https://latest.currency-api.pages.dev', 'https://open.er-api.com'].forEach((h) => assert.ok(csp.includes(h), h));
  const bundled = fs.readFileSync(path.join(ROOT, 'tools', 'build.js'), 'utf8');
  assert.ok(!/toolbox-pro/.test(bundled), 'chargé à la demande, hors du paquet principal');
});

test('règles de style : pas d\'emoji, pas de dégradé, pas d\'orange, pas de innerHTML non protégé', () => {
  assert.ok(!/[\u{1F300}-\u{1FAFF}✅❌]/u.test(src), 'aucun emoji');
  assert.ok(!/gradient/i.test(src), 'aucun dégradé');
  assert.ok(!/f39c1f/i.test(src), 'pas d\'orange');
  assert.ok(!/eval\(|new Function|document\.write/.test(src));
  assert.ok(!/\.sw\b.*localStorage\.removeItem|localStorage\.clear/.test(src));
});
