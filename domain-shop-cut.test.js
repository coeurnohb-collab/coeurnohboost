// Achat de domaine : coupure réseau pendant l'achat = on vérifie l'état réel au lieu de laisser réessayer à l'aveugle.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'domain-shop.js'), 'utf8');

test('coupure réseau : message clair FR/EN, état rechargé, pas de nouvel achat automatique', () => {
  assert.match(src, /err_cut: 'La connexion a été coupée pendant l’achat/);
  assert.match(src, /err_cut: 'The connection dropped during the purchase/);
  assert.match(src, /en\.net = true; reject\(en\)/, 'seules les vraies coupures sont marquées');
  assert.match(src, /if \(e\.net\) \{\s*closeSheet\(\); toast\(L\('err_cut'\), 'info'\);\s*setTimeout\(function \(\) \{ load\(true\); \}, 1500\);\s*return;/);
  // « il faut se connecter » ne doit pas passer pour une coupure
  assert.match(src, /reject\(new Error\(L\('need_login'\)\)\)/);
});

test('l\'achat côté serveur reste protégé : une commande par personne, remboursement si le registre refuse', () => {
  const sd = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'site-domain.js'), 'utf8');
  assert.match(sd, /await refund\(uid, msg\);\s*throw err\(502, msg, r\.code \|\| 'failed', \{ refunded: true \}\)/);
  assert.match(sd, /if \(r\.unknown\) \{ await review\(/);
  assert.match(sd, /collection\('domain_orders'\)\.doc\(uid\)/);
});
