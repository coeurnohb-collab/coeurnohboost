// Sécurité : un texte écrit par un utilisateur (titre de cours, d'offre, nom d'un pro...) ne doit jamais être mis dans un
// gestionnaire en ligne (onclick="f('...')") avec escapeHtml : le navigateur retransforme &#39; en ' avant d'exécuter le code,
// ce qui permet d'injecter du JavaScript. On utilise escapeForJs (échappement \uXXXX) à la place.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FILES = fs.readdirSync(ROOT).filter((f) => /\.js$/.test(f) && !/^(app\.min|lang-|translations|catalog-data)/.test(f) && !/\s/.test(f));

test("aucun gestionnaire en ligne ne reçoit un texte via escapeHtml / esc dans une chaîne JavaScript", () => {
  const bad = [];
  FILES.forEach((f) => {
    const lines = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (/on(click|change|input|submit|keydown)=\\?"[^"]*'\$\{(escapeHtml|esc)\(/.test(l)) bad.push(f + ':' + (i + 1));
      if (/on(click|change|input|submit|keydown)=\\?"[^"]*\('\s*\+\s*(escapeHtml|esc)\(/.test(l)) bad.push(f + ':' + (i + 1));
    });
  });
  assert.deepStrictEqual(bad, []);
});

test('les prix passés aux gestionnaires en ligne sont convertis en nombre', () => {
  const src = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
  ['openCourseEnroll', 'purchaseBook', 'openContestEntryForm', 'openEditPubForm'].forEach((fn) => {
    const m = src.match(new RegExp('onclick="' + fn + '\\([^"]*"'));
    assert.ok(m, fn);
    assert.match(m[0], /\$\{Number\([^)]*\) \|\| 0\}/, fn);
  });
});
