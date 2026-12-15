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

test('textes stylés : 65 styles, accents gardés, retournement, trait et espacement', () => {
  assert.ok(t.FSTYLES.length >= 60, '60 styles ou plus');
  assert.strictEqual(new Set(t.FSTYLES.map((s) => s.id)).size, t.FSTYLES.length, 'identifiants uniques');
  const byId = (id) => t.FSTYLES.find((s) => s.id === id);
  const bold = t.styleText('Café 26', byId('bold'));
  assert.ok(bold.includes('́'), 'accent conservé');
  assert.ok(!/[a-z]/.test(bold.replace(/[̀-ͯ]/g, '')), 'lettres converties');
  assert.strictEqual(t.styleText('abc', { flip: 1 }), 'ɔqɐ');
  assert.strictEqual(t.styleText('ab', { comb: '̶' }), 'a̶b̶');
  assert.strictEqual(t.styleText('Hello', byId('double')).startsWith('ℍ'), true, 'double barre : H réservé');
  assert.strictEqual(t.styleText('Coeurnoh Pro', byId('sp_plain_sp')), 'C o e u r n o h   P r o');
  assert.strictEqual(t.styleText('ab', byId('sp_plain_dot')), 'a·b');
  assert.strictEqual(t.styleText('ab cd', byId('mx_bold_plain')), '𝐚𝐛 cd');
  assert.strictEqual(t.styleText('Eau', byId('script')).startsWith('ℰ'), true, 'script : E réservé');
  ['bold', 'sup', 'sub', 'small', 'square', 'paren', 'circle', 'fraktur', 'mono'].forEach((id) => assert.notStrictEqual(t.styleText('Test 1', byId(id)), 'Test 1', id));
  t.FSTYLES.forEach((s) => assert.ok(t.styleText('Coeurnoh', s).length > 0, s.id));
  assert.strictEqual(t.DECORS[0], 'none');
  assert.ok(t.DECORS.length >= 12, 'cadres simples et pro');
});

test('textes stylés : casse, modèles de bio, cadre, position (gauche, centre, droite)', () => {
  assert.strictEqual(t.applyCase('marie TSHALA', 'up'), 'MARIE TSHALA');
  assert.strictEqual(t.applyCase('Marie TSHALA', 'lo'), 'marie tshala');
  assert.strictEqual(t.applyCase('marie tshala-kabila', 'ti'), 'Marie Tshala-Kabila');
  const S = { m: 'pro', t: '', n: 'Marie', j: 'Couture', c: 'Goma', k: '+243 81 000 0000' };
  assert.strictEqual(t.composeBio(S), 'Marie\nCouture | Goma\n+243 81 000 0000');
  assert.strictEqual(t.composeBio(Object.assign({}, S, { m: 'bullets' })), 'Marie\n▪ Couture\n▪ Goma\n▪ +243 81 000 0000');
  assert.strictEqual(t.composeBio(Object.assign({}, S, { m: 'free', t: 'libre' })), 'libre');
  const o = { fr: 'dash', fp: 'around', ru: 'none', rp: 'both', al: 'l', ind: 0 };
  assert.strictEqual(t.arrange(['Marie'], o)[0], '— Marie —');
  assert.strictEqual(t.arrange(['Marie'], Object.assign({}, o, { fp: 'before' }))[0], '— Marie');
  assert.strictEqual(t.arrange(['Marie'], Object.assign({}, o, { fr: 'none', ind: 3 }))[0], '⠀⠀⠀Marie');
  const c = t.arrange(['Marie Tshala', 'Go'], Object.assign({}, o, { fr: 'none', al: 'c' }));
  assert.ok(c[1].startsWith('⠀') && !c[0].startsWith('⠀'), 'la ligne courte est centrée sous la longue');
  const r = t.arrange(['Marie Tshala', 'Go'], Object.assign({}, o, { fr: 'none', al: 'r' }));
  assert.ok(r[1].length > c[1].length, 'à droite = plus de décalage qu\'au centre');
  const lines = t.arrange(['Marie'], Object.assign({}, o, { fr: 'none', ru: 'thin', rp: 'both' }));
  assert.strictEqual(lines.length, 3);
  assert.ok(/^─+$/.test(lines[0]) && /^─+$/.test(lines[2]));
});

test('paiement : IBAN contrôlé, adresses crypto, montants sans erreur d\'arrondi', () => {
  assert.strictEqual(t.ibanOk('DE89 3704 0044 0532 0130 00'), 'DE89370400440532013000');
  assert.strictEqual(t.ibanOk('DE89 3704 0044 0532 0130 01'), '');
  assert.strictEqual(t.ibanOk('FR1420041010050500013M02606'), 'FR1420041010050500013M02606');
  assert.strictEqual(t.toUnits('1.5', 18), '1500000000000000000');
  assert.strictEqual(t.toUnits('0.000001', 18), '1000000000000');
  assert.strictEqual(t.cryptoUri('BTC', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', '0.0150', 'Boutique'), 'bitcoin:bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq?amount=0.015&label=Boutique');
  assert.strictEqual(t.cryptoUri('ETH', '0x32Be343B94f860124dC4fEe278FDCBD38C102D88', '1', ''), 'ethereum:0x32Be343B94f860124dC4fEe278FDCBD38C102D88?value=1000000000000000000');
  assert.strictEqual(t.cryptoUri('USDT', 'TQrY8tryqsYVCYS3MFbtffiPp2ccyn4STm', '5', ''), 'TQrY8tryqsYVCYS3MFbtffiPp2ccyn4STm', 'jeton : adresse seule');
  assert.ok(t.ADDR_RE.btc.test('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2') && !t.ADDR_RE.btc.test('0xabc'));
  assert.ok(t.ADDR_RE.evm.test('0x32Be343B94f860124dC4fEe278FDCBD38C102D88') && !t.ADDR_RE.evm.test('0x32Be'));
  assert.ok(t.ADDR_RE.tron.test('TQrY8tryqsYVCYS3MFbtffiPp2ccyn4STm'));
  assert.strictEqual(t.coinFamily('USDT', 'TRC20'), 'tron');
  assert.strictEqual(t.coinFamily('USDT', 'ERC20'), 'evm');
  assert.strictEqual(t.coinFamily('USDC', 'Solana'), 'sol');
});

test('pays : ~200 pays avec indicatif et devise, recherche par nom, devise rattachée à son pays', () => {
  assert.ok(t.CDATA.length >= 190);
  assert.strictEqual(new Set(t.CDATA.map((c) => c.iso)).size, t.CDATA.length, 'un seul exemplaire par pays');
  assert.ok(t.CDATA.every((c) => /^[A-Z]{2}$/.test(c.iso) && /^\d{1,3}$/.test(c.dial) && /^[A-Z]{3}$/.test(c.cur)));
  const get = (iso) => t.CDATA.find((c) => c.iso === iso);
  assert.deepStrictEqual([get('CD').dial, get('CD').cur], ['243', 'CDF']);
  assert.deepStrictEqual([get('CG').dial, get('CG').cur], ['242', 'XAF']);
  assert.deepStrictEqual([get('CI').dial, get('CI').cur], ['225', 'XOF']);
  assert.strictEqual(t.norm('Côte d\'Ivoire'), 'cote d ivoire');
  assert.ok(Object.values(t.TZ_C).every((iso) => t.CDATA.some((c) => c.iso === iso)), 'fuseaux : pays connus');
  assert.ok(t.COUNTRIES.length === t.CDATA.length);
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
  assert.ok(!/(linear|radial|conic)-gradient\(/i.test(src), 'aucun dégradé CSS (les dégradés sont dessinés dans l\'affiche, à la demande)');
  assert.ok(!/f39c1f/i.test(src), 'pas d\'orange');
  assert.ok(!/eval\(|new Function|document\.write/.test(src));
  assert.ok(!/\.sw\b.*localStorage\.removeItem|localStorage\.clear/.test(src));
});
