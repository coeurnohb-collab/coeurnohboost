// Interfaces « Services & marges », « Tarifs SMM » et « Services en direct » (clients) : contrôles de structure du code livré.
// (Le rendu réel est vérifié séparément dans un navigateur ; ici on empêche les retours en arrière.)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const admin = rd('admin.js'), svc = rd('admin-services.js'), live = rd('services-live.js'), css = rd('admin-pro.css'), html = rd('admin.html'), index = rd('index.html');

function fnBody(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, 'fonction absente : ' + name);
  let depth = 0, j = src.indexOf('{', i);
  const start = j;
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (depth === 0) break; } }
  return src.slice(start, j + 1);
}

test('Tarifs SMM : enregistrement côté serveur validé, fenêtre dans la page, message qui reste affiché', () => {
  const body = fnBody(admin, 'savePricing');
  assert.match(body, /sm_save_prices/, 'passe par l’opération serveur validée');
  assert.match(body, /confirm: true/, 'confirmation envoyée au serveur');
  assert.match(body, /cnAskPriceChange/, 'fenêtre ancien prix / nouveau prix / prix MoreThanPanel');
  assert.ok(!/\balert\(|\bconfirm\(/.test(body.replace(/confirm: true/g, '').replace(/window\.confirm/g, '')), 'plus de fenêtre du navigateur (le téléphone peut la bloquer)');
  assert.match(body, /fallbackOk/, 'repli direct uniquement si le serveur n’a pas pu répondre');
  assert.match(body, /NON enregistrés/, 'un échec est dit clairement');
  assert.match(body, /vérifié/, 'la relecture est annoncée');
  assert.ok(!/setTimeout\([^)]*pricing-saved-msg|classList\.add\('hidden'\)[^;]*3000/.test(body), 'le message ne disparaît pas tout seul');
});

test('Tarifs SMM : un champ invalide est refusé et expliqué (plus remplacé en silence)', () => {
  const body = fnBody(admin, 'pxReadPrices');
  assert.match(body, /v > 0 && v <= 1000/, 'prix compris entre 0 et 1000');
  assert.match(body, /sv-bad/, 'le champ fautif est surligné');
  assert.ok(!/parseFloat\([^)]*\)\s*\|\|/.test(body), 'plus de « || ancien prix » silencieux');
});

test('adminManageCall : chaque échec dit sa vraie cause et signale si l’enregistrement direct reste possible', () => {
  const body = fnBody(admin, 'adminManageCall');
  ['auth', 'network', 'outdated', 'server', 'refused'].forEach((k) => assert.ok(body.includes("'" + k + "'"), 'cause « ' + k + ' » gérée'));
  assert.match(body, /fallbackOk/);
  assert.ok(!/Le serveur n’est pas à jour[^]*Le serveur n’est pas à jour/.test(body), 'message « pas à jour » seulement quand c’est vrai (404 / opération inconnue)');
});

test('Packages, monétisation et ID : plus de prix à 0 enregistré par erreur, plus de alert()', () => {
  ['savePackagesPricing', 'saveMonetizationPricing', 'saveServiceMapPlatform'].forEach((n) => {
    const b = fnBody(admin, n);
    assert.ok(!/\balert\(/.test(b), n + ' : pas de alert()');
    assert.match(b, /pxStatus/, n + ' : état affiché dans la page');
    assert.match(b, /NON enregistr/, n + ' : échec explicite');
  });
  const mon = fnBody(admin, 'saveMonetizationPricing');
  assert.ok(!/parseFloat\([^)]*\)\s*\|\|\s*0/.test(mon), 'monétisation : un champ vide n’est plus enregistré à 0');
  assert.match(mon, /Number\(s\.price\[q\]\) === 0/, 'un prix « à configurer » déjà à 0 reste possible');
  const map = fnBody(admin, 'saveServiceMapPlatform');
  assert.match(map, /\\d\{1,9\}/, 'un ID est un entier');
  assert.match(map, /sm_check_ids/, 'les ID sont vérifiés chez le fournisseur avant enregistrement');
});

test('Services & marges : pilote automatique, filtres cliquables, fenêtres dans la page', () => {
  assert.match(svc, /sm_autopilot_run/);
  assert.match(svc, /sm_autopilot_status/);
  assert.match(svc, /data-sv-filter/, 'cases cliquables');
  ['sans ID', 'ID introuvables', 'à perte', 'à vérifier'].forEach((l) => assert.ok(svc.includes(l), 'filtre « ' + l + ' »'));
  assert.match(svc, /data-ap-open/, '« Voir le service » depuis une action du pilote');
  assert.match(svc, /Voir sur MoreThanPanel/, 'lien du fournisseur sur chaque carte');
  assert.ok(!/\bwindow\.(confirm|alert)\(|(^|[^.\w])(confirm|alert)\(/.test(svc.replace(/\/\*[^]*?\*\//g, '')), 'plus de confirm()/alert() natifs');
  assert.match(svc, /askPriceChange/, 'ancien prix, nouveau prix, prix chez MoreThanPanel');
  assert.match(svc, /Prix chez MoreThanPanel/);
});

test('CSS admin : aucun dégradé', () => {
  assert.ok(!/gradient\(/.test(css), 'admin-pro.css sans gradient()');
});

test('admin.html : versions des fichiers modifiés à jour (le téléphone recharge les nouveaux fichiers)', () => {
  assert.match(html, /admin-pro\.css\?v=11/);
  assert.match(html, /admin\.js\?v=20261230/);
  assert.match(html, /admin-services\.js\?v=4/);
  assert.match(html, /admin-pricing\.js\?v=3/);
  assert.match(html, /admin-watch\.js\?v=3/);
  assert.ok(html.indexOf('admin-services.js') > html.indexOf('admin.js?v='), 'chargé après admin.js');
});

test('Services en direct : fichier autonome branché dans index.html, enveloppe showServices sans la remplacer', () => {
  assert.match(index, /<script src="services-live\.js\?v=\d+" defer><\/script>/);
  assert.ok(index.indexOf('services-live.js') > index.indexOf('app.min.js'), 'chargé après app.min.js');
  assert.match(live, /window\.showServices\s*=/);
  assert.match(live, /orig\.apply\(this, arguments\)/, 'l’écran d’origine s’affiche toujours d’abord');
  assert.match(live, /action: 'services_live'/);
  assert.match(live, /action: 'services_tick'/);
});

test('Services en direct : rien du fournisseur côté client, aucune promesse inventée, couleurs unies', () => {
  const code = live.replace(/\/\*[^]*?\*\//g, '');
  assert.ok(!/morethanpanel|MoreThanPanel|fournisseur|provider/i.test(code.replace(/api\/payments-actions/g, '')), 'aucune mention du fournisseur dans le code client');
  assert.ok(!/garantie|garantee|guarantee|refill|recharge auto|lifetime/i.test(code), 'aucune garantie ni recharge automatique promise');
  assert.ok(!/gradient\(/.test(code), 'aucun dégradé');
  assert.ok(!/f39c1f/i.test(code), 'orange réservé au globe / Vendre / barre active');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(code), 'aucun emoji');
  assert.ok(!/\binnerHTML\s*=\s*[^;]*\+\s*(?:S\.q|e\.target\.value)\b/.test(code), 'la recherche saisie n’est jamais injectée telle quelle');
});

test('Services en direct : textes dans les 7 langues + repli (le lingála retombe sur le français)', () => {
  ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw'].forEach((l) => assert.match(live, new RegExp('\\n    ' + l + ': \\{')));
  const keys = (l) => (live.match(new RegExp('\\n    ' + l + ': \\{([^\\n]*)\\}'))[1].match(/\b[a-zA-Z]+(?=: ')/g) || []).sort();
  const fr = keys('fr');
  ['en', 'es', 'it', 'pt', 'de', 'sw'].forEach((l) => assert.deepStrictEqual(keys(l), fr, 'mêmes clés en ' + l));
  assert.match(live, /l === 'ln' \? 'fr'/);
});

test('Services en direct : le serveur n’envoie ni nom de fournisseur, ni ID, ni coût (vue publique)', () => {
  const core = rd('api/_lib/auto-pilot.js');
  const live2 = core.slice(core.indexOf('async function live()'), core.indexOf('async function tick()'));
  assert.ok(!/\bid:\s*c\.id|cost|\.name\b[^]*providerName|serviceId/.test(live2.replace(/c\.platformName/g, '')), 'vue publique sans ID ni coût');
  assert.match(live2, /price: c\.sell1k/);
});
