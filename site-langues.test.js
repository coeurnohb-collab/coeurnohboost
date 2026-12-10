// Sites des utilisateurs : les 8 langues de l'application (fr, en, es, it, pt, de, sw, ln).
// Contrôle que chaque texte du site est traduit dans chaque langue, sans trou ni texte vide.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const RT = fs.readFileSync(path.join(ROOT, 'site-runtime.js'), 'utf8');
const LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];

function readDictionary() {
  const D = {};
  const lines = RT.split('\n').filter((l) => /^\s*P\(/.test(l)).join('\n');
  vm.runInNewContext(lines, { P: (...a) => { D[a[0]] = a; } });
  return D;
}
function readUI() {
  const a = RT.indexOf('  var UI = {');
  const b = RT.indexOf('\n  };', a);
  return vm.runInNewContext('(' + RT.slice(a + '  var UI = '.length, b + 4) + ')');
}
const tokens = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');

test('site-runtime : la liste des langues et les codes acceptés contiennent les 8 langues', () => {
  LANGS.forEach((l) => assert.ok(RT.includes("['" + l + "', "), 'langue absente du sélecteur : ' + l));
  assert.match(RT, /LI = \{ fr: 0, en: 1, es: 2, it: 3, pt: 4, de: 5, sw: 6, ln: 7 \}/);
  assert.match(RT, /\(fr\|en\|es\|it\|pt\|de\|sw\|ln\)/);
});

test('dictionnaire des textes du site : chaque entrée a les 8 langues, sans vide', () => {
  const D = readDictionary();
  const keys = Object.keys(D);
  assert.ok(keys.length >= 200, 'dictionnaire trop petit : ' + keys.length);
  keys.forEach((k) => {
    const row = D[k];
    assert.strictEqual(row.length, 8, 'entrée incomplète : ' + k);
    row.forEach((v, i) => {
      assert.ok(typeof v === 'string' && v.trim().length > 0, 'texte vide (' + LANGS[i] + ') : ' + k);
      assert.strictEqual(tokens(v), tokens(k), 'variable différente (' + LANGS[i] + ') : ' + k);
    });
  });
});

test('textes de l\'espace propriétaire : fr, en, de, sw, ln partout ; es/it/pt si fournis', () => {
  const UI = readUI();
  const keys = Object.keys(UI);
  assert.ok(keys.length >= 380, 'trop peu de textes : ' + keys.length);
  keys.forEach((k) => {
    const row = UI[k];
    assert.strictEqual(row.length, 8, 'entrée incomplète : ' + k);
    [0, 1, 5, 6, 7].forEach((i) => assert.ok(String(row[i]).trim(), 'texte vide (' + LANGS[i] + ') : ' + k));
    const filled = [2, 3, 4].filter((i) => String(row[i]).trim());
    assert.ok(filled.length === 0 || filled.length === 3, 'es/it/pt à moitié remplis : ' + k);
    row.forEach((v, i) => { if (String(v).trim()) assert.strictEqual(tokens(v), tokens(row[0]), 'variable différente (' + LANGS[i] + ') : ' + k); });
  });
});

test('textes de chaque activité (site-chrome) : 20 activités x 7 textes dans les 8 langues', () => {
  const chrome = require('../api/_lib/site-chrome.js').TYPE_I18N;
  LANGS.forEach((l) => {
    assert.ok(chrome[l], 'langue absente de site-chrome : ' + l);
    const types = Object.keys(chrome.fr);
    assert.strictEqual(types.length, 20);
    types.forEach((t) => {
      const row = chrome[l][t];
      assert.ok(Array.isArray(row) && row.length === 7, l + '/' + t + ' : 7 textes attendus');
      row.forEach((v) => assert.ok(String(v).trim(), l + '/' + t + ' : texte vide'));
    });
  });
});

test('jours, mots d\'horaires, mois et pluriels : les 8 langues', () => {
  const grab = (name) => { const m = new RegExp('var ' + name + ' = (\\{[\\s\\S]*?\\});\\n').exec(RT); assert.ok(m, name); return vm.runInNewContext('(' + m[1] + ')'); };
  const DAYS = grab('DAYS');
  Object.keys(DAYS).forEach((d) => assert.strictEqual(DAYS[d].length, 7, 'jour : ' + d));
  const WORDS = grab('WORDS');
  Object.keys(WORDS).forEach((w) => assert.strictEqual(WORDS[w].length, 8, 'mot : ' + w));
  const PLUR = grab('PLUR');
  Object.keys(PLUR).forEach((w) => assert.strictEqual(PLUR[w].length, 8, 'pluriel : ' + w));
  const mtr = /var MTR = \[([\s\S]*?)\];\n/.exec(RT);
  assert.ok(mtr);
  const MTR = vm.runInNewContext('[' + mtr[1] + ']');
  assert.strictEqual(MTR.length, 8);
  MTR.slice(1).forEach((m) => assert.strictEqual(m.length, 12));
});

test('serveur des sites : accepte de, sw et ln comme langue', () => {
  const src = fs.readFileSync(path.join(ROOT, 'api/render-site.js'), 'utf8');
  assert.ok(src.includes("['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln']"));
});

test('galerie et page des modèles : textes en allemand, swahili et lingala', () => {
  ['site-gallery.js', 'site-models.js'].forEach((f) => {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    ['de', 'sw', 'ln'].forEach((l) => assert.ok(new RegExp('\\n    ' + l + ': \\{').test(src), f + ' : ' + l));
    assert.ok(src.includes("'fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'"), f + ' : liste des langues');
  });
});
