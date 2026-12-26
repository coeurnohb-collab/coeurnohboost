'use strict';
// Légendes pour publications (captions-pro.js) : 8 langues, 4 tons, 3 longueurs, limites des réseaux.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'captions-pro.js'), 'utf8');
const tbx = fs.readFileSync(path.join(root, 'toolbox-pro.js'), 'utf8');
const C = require('../captions-pro.js');
const LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];

test('chaque langue a ses ouvertures, phrases, appels à l\'action et phrases de lieu', () => {
  assert.deepStrictEqual(C.LANGS, LANGS);
  LANGS.forEach((l) => {
    const d = C._D[l];
    assert.ok(d && d.def, l + ' : sujet par défaut');
    C.TONES.forEach((t) => { assert.strictEqual(d[t].length, 4, l + ' ' + t); d[t].forEach((s) => assert.ok(s.indexOf('{t}') >= 0, l + ' ' + t + ' sans {t} : ' + s)); });
    assert.strictEqual(d.body.length, 6, l + ' phrases'); assert.strictEqual(d.cta.length, 6, l + ' appels');
    assert.strictEqual(d.city.length, 2, l + ' lieu'); d.city.forEach((s) => assert.ok(s.indexOf('{c}') >= 0, l + ' lieu sans {c}'));
  });
});

test('aucun texte ne se répète d\'une langue à l\'autre par oubli de traduction (sauf noms propres)', () => {
  ['warm', 'pro', 'insp', 'promo', 'body', 'cta'].forEach((k) => {
    C._D.fr[k].forEach((s, i) => ['en', 'es', 'it', 'pt', 'de', 'sw', 'ln'].forEach((l) => assert.notStrictEqual(C._D[l][k][i], s, l + ' ' + k + ' ' + i + ' identique au français')));
  });
});

test('trois légendes différentes, jamais de {t} ou {c} resté dans le texte', () => {
  LANGS.forEach((l) => C.TONES.forEach((t) => C.LENS.forEach((len) => {
    const r = C.make({ lang: l, tone: t, len: len, topic: 'coiffure', city: 'Goma', platform: 'instagram', tags: ['#a', '#bb'], seed: 0 });
    assert.strictEqual(r.length, 3);
    assert.strictEqual(new Set(r.map((v) => v.text)).size, 3, l + t + len);
    r.forEach((v) => { assert.ok(!/\{[tc]\}/.test(v.text), 'variable restante'); assert.ok(v.text.length <= v.limit); assert.strictEqual(v.chars, v.text.length); });
  })));
});

test('le sujet vide est remplacé, le lieu n\'apparaît que dans la version longue', () => {
  LANGS.forEach((l) => { const r = C.make({ lang: l, tone: 'pro', len: 'm', topic: '', city: '', platform: 'instagram' }); assert.ok(r[0].text.toLowerCase().indexOf(C._D[l].def.toLowerCase()) >= 0, l); });
  assert.ok(C.make({ lang: 'fr', tone: 'pro', len: 'l', topic: 'x', city: 'Matadi' })[0].text.indexOf('Matadi') >= 0);
  assert.ok(C.make({ lang: 'fr', tone: 'pro', len: 's', topic: 'x', city: 'Matadi' })[0].text.indexOf('Matadi') < 0);
});

test('la limite du réseau est respectée (X : 280 caractères), hashtags compris', () => {
  const tags = []; for (let i = 0; i < 30; i++) tags.push('#motclef' + i);
  LANGS.forEach((l) => C.make({ lang: l, tone: 'promo', len: 'l', topic: 'Vente de téléphones neufs et occasion', city: 'Lubumbashi', platform: 'x', tags: tags, seed: 2 }).forEach((v) => assert.ok(v.text.length <= 280, l + ' : ' + v.text.length)));
});

test('même réglage = même texte ; « autres légendes » change le texte', () => {
  const a = C.make({ lang: 'fr', tone: 'warm', len: 'm', topic: 't', seed: 0 })[0].text;
  assert.strictEqual(C.make({ lang: 'fr', tone: 'warm', len: 'm', topic: 't', seed: 0 })[0].text, a);
  assert.notStrictEqual(C.make({ lang: 'fr', tone: 'warm', len: 'm', topic: 't', seed: 1 })[0].text, a);
});

test('règles du produit : pas d\'émoji, pas de chiffre ou d\'avis inventé, aucune requête réseau', () => {
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), 'émoji');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(src));
  LANGS.forEach((l) => { const d = C._D[l]; [].concat(d.warm, d.pro, d.insp, d.promo, d.body, d.cta, d.city).forEach((s) => assert.ok(!/\d/.test(s), l + ' chiffre dans : ' + s)); });
});

test('boîte à outils : le générateur de hashtags charge les légendes et les copie', () => {
  assert.match(tbx, /captions-pro\.js\?v=/);
  assert.match(tbx, /id="tbh-cap"/);
  assert.match(tbx, /data-capcopy/);
  assert.match(tbx, /tr\('hs_cap_fail'\)/);
});
