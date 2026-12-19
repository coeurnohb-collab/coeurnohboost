'use strict';
// Boîte à outils : chaque ouverture a son propre conteneur (plus d'écouteurs fantômes), profils de paiement, carte à imprimer.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'toolbox-pro.js'), 'utf8');

test('chaque outil est construit dans un conteneur neuf (sinon les clics se cumulent à chaque ouverture)', () => {
  assert.match(src, /host = body\.ownerDocument\.createElement\('div'\); host\.className = 'tb-tool'; body\.appendChild\(host\);/);
  assert.match(src, /builders\[id\]\(host\);/);
  assert.ok(!/builders\[id\]\(body\);/.test(src));
});

test('le rafraîchissement automatique du convertisseur s\'arrête quand l\'outil n\'est plus à l\'écran', () => {
  assert.match(src, /function live\(el\) \{ return !!\(el && el\.isConnected && !\(el\.closest && el\.closest\('\.hidden'\)\)\); \}/);
  assert.match(src, /if \(!live\(body\)\) \{ clearInterval\(timer\);/);
});

test('QR de paiement : dernières valeurs gardées, profils (8 maximum), carte à imprimer', () => {
  assert.match(src, /cn_tb_qr_last/);
  assert.match(src, /cn_tb_qr_prof/);
  assert.match(src, /slice\(0, 8\)/);
  assert.match(src, /function payCardBlob\(cb\)/);
  assert.match(src, /coeurnoh-carte-paiement\.png/);
  ['pc_btn', 'pc_share', 'pc_title', 'pc_s_momo', 'pc_s_crypto', 'pc_s_link', 'pc_s_paypal', 'pc_s_bank', 'pc_foot', 'pf_title', 'pf_save', 'pf_hint', 'pf_saved'].forEach((k) => assert.match(src, new RegExp('\\n    ' + k + ': \\[')));
});

test('la carte de paiement n\'envoie aucune donnée et ne montre un succès que si le QR existe', () => {
  const block = src.slice(src.indexOf('function payCardBlob'), src.indexOf('function payCardBlob') + 5200);
  assert.match(block, /!current\.matrix\) \{ ctx\.toast\(tr\('qr_need'\)\); return; \}/);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(block));
});
