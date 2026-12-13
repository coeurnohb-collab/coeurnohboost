// Académie, côté téléphone : « Télécharger le cours complet » (payant) et certificat de fin de parcours.
// Fichiers : academy-pack.js, academy-hub.js, academy-ui.css. Le serveur est testé à part (tests/academy-pack.test.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function load(lang) {
  const ctx = { setTimeout, clearTimeout, console, currentLang: lang || 'fr', Promise, Date, Math, JSON, Object, Array, String, Number, RegExp, URL, encodeURIComponent };
  ctx.window = ctx;
  ctx.navigator = {};
  ctx.document = { getElementById: () => null, querySelector: () => null, createElement: () => ({}), head: { appendChild() {} }, body: { appendChild() {} } };
  vm.createContext(ctx);
  vm.runInContext(read('academy-pack.js'), ctx, { filename: 'academy-pack.js' });
  return ctx.CNAcadPack;
}

test('textes du cours complet et du certificat : 8 langues, jamais vides, mêmes {variables}', () => {
  const P = load('fr');
  const keys = Object.keys(P.D);
  assert.ok(keys.length > 50);
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  keys.forEach((k) => {
    assert.strictEqual(P.D[k].length, 8, k + ' doit avoir 8 langues');
    P.D[k].forEach((s, i) => {
      assert.ok(typeof s === 'string' && s.trim().length > 0, k + '/' + P.LG[i] + ' vide');
      assert.strictEqual(ph(s), ph(P.D[k][0]), k + '/' + P.LG[i] + ' : variables différentes du français');
    });
  });
});

test('certificat : nom, cours, code et lien de vérification présents ; texte échappé ; titres longs sur 3 lignes maximum', () => {
  const P = load('en');
  const svg = P.certSvg({ code: 'CNU-AB12-CD34-EF56', studentName: 'Anna <script>alert(1)</script> & Co', courseTitle: 'Marketing digital pour les débutants : stratégie, réseaux sociaux, publicité en ligne et gestion de communauté pour petites entreprises africaines', issuedAt: Date.UTC(2026, 11, 12), quizAvg: 87, lessons: 24, levelLabel: 'Beginner', domainLabel: 'Business', hours: 36 });
  assert.ok(svg.startsWith('<svg'));
  assert.match(svg, /Certificate of Achievement/);
  assert.match(svg, /CNU-AB12-CD34-EF56/);
  assert.ok(!/<script/i.test(svg), 'le nom ne doit jamais devenir du code');
  assert.match(svg, /&lt;script&gt;/);
  assert.match(svg, /87 %/);
  // titre : au plus 3 lignes de grande police (taille 24 à 32)
  const titleLines = (svg.match(/font-size="(24|27|32)" font-weight="700" fill="#28374f"/g) || []).length;
  assert.ok(titleLines >= 1 && titleLines <= 3, 'lignes de titre : ' + titleLines);
  assert.match(P.verifyUrl('CNU-AB12-CD34-EF56'), /^https:\/\/coeurnohuniverse\.com\/\?cert=CNU-AB12-CD34-EF56$/);
});

test('certificat : sans note ni heures, la ligne de faits ne contient que ce qui existe', () => {
  const P = load('fr');
  const svg = P.certSvg({ code: 'CNU-AAAA-BBBB-CCCC', studentName: 'Marie', courseTitle: 'Cuisine', issuedAt: Date.now() });
  assert.ok(!/MOYENNE AUX QUIZ/.test(svg));
  assert.ok(!/DURÉE/.test(svg));
  assert.match(svg, /Certificat de réussite/);
});

test('hub : bouton « cours complet » dans la leçon, chargement à la demande, certificat serveur, félicitations', () => {
  const hub = read('academy-hub.js');
  assert.match(hub, /data-act="pack"/);
  assert.match(hub, /case 'pack': openPack\(\)/);
  assert.match(hub, /case 'cert': openCert\(\)/);
  assert.match(hub, /academy-pack\.js\?v=/);
  assert.match(hub, /function docInner\(d\)/);
  assert.match(hub, /P\.celebrate\(packCtx\(\)\)/);
  assert.match(hub, /S\.packInfo = r\.pack/);
  // le bouton n'apparaît pas dans la copie hors connexion (pas de parcours)
  assert.match(hub, /S\.path && !S\.sv && \(packInfo\(\)\.enabled \|\| S\.path\.packOwned\)/);
  // si le module ne charge pas, l'ancienne attestation reste disponible
  assert.match(hub, /else openAttest\(\)/);
});

test('module : un seul achat, leçons demandées avec pack:true, certificat par op « cert », QR vers ?cert=', () => {
  const src = read('academy-pack.js');
  assert.match(src, /op: 'pack_buy'/);
  assert.match(src, /op: 'lesson', pathId: path\.id, lessonId: it\.id, pack: true/);
  assert.match(src, /op: 'cert'/);
  assert.match(src, /coeurnohuniverse\.com\/\?cert=/);
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), 'aucun emoji');
});

test('styles : aperçu du certificat sans dégradé', () => {
  const css = read('academy-ui.css');
  const i = css.indexOf('.cnh-cert{');
  assert.ok(i > 0);
  assert.ok(!/gradient/.test(css.slice(i, i + 300)));
});
