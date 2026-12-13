// Académie : centre de formation international — catalogue élargi et recherche dans tous les domaines.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const C = require('../api/_lib/academy-catalog');

test('catalogue : 12 catégories, plus de 180 domaines, plus de 1 200 sujets, tous bilingues', () => {
  assert.strictEqual(C.CATEGORIES.length, 12);
  let groups = 0, topics = 0;
  C.CATEGORIES.forEach((c) => {
    const gids = new Set();
    c.groups.forEach((g) => {
      groups++;
      assert.ok(!gids.has(g.id), 'domaine en double : ' + c.id + '/' + g.id);
      gids.add(g.id);
      assert.ok(g.label.fr && g.label.en, 'libellé manquant : ' + g.id);
      assert.ok(g.topics.length >= 4, 'trop peu de sujets : ' + g.id);
      const tids = new Set();
      g.topics.forEach((t) => {
        topics++;
        assert.ok(t.id && t.fr && t.en, 'sujet incomplet dans ' + g.id);
        assert.ok(!tids.has(t.id), 'sujet en double : ' + g.id + '/' + t.id);
        tids.add(t.id);
      });
    });
  });
  assert.ok(groups >= 180, 'domaines : ' + groups);
  assert.ok(topics >= 1200, 'sujets : ' + topics);
});

test('catalogue : nouveaux domaines utiles présents (langues, métiers, certifications) et retrouvables par findGroup', () => {
  const must = [['languages', 'korean'], ['languages', 'zulu'], ['languages', 'kikongo'], ['tech', 'ux-ui-design'], ['business', 'e-commerce'], ['health', 'dentistry-and-oral-health'], ['arts', 'cooking-and-pastry'], ['career', 'welding-and-metalwork'], ['career', 'automotive-and-motorcycle-mechanics'], ['exams', 'it-certifications'], ['society', 'human-rights-and-citizenship'], ['personal', 'memory-and-learning-techniques']];
  must.forEach(([c, g]) => assert.ok(C.findGroup(c, g), 'manque : ' + c + '/' + g));
  C.findGroup('languages', 'korean') && assert.strictEqual(C.findGroup('languages', 'korean').kind, 'language');
});

test('catalogue : les anciens domaines et leurs identifiants sont intacts (les parcours existants continuent de s\'ouvrir)', () => {
  ['french', 'english', 'swahili', 'lingala'].forEach((g) => assert.ok(C.findGroup('languages', g), g));
  assert.ok(C.findGroup('tech', 'web-development'));
  assert.ok(C.findGroup('sport', 'football-soccer'));
  assert.ok(C.findGroup('society', 'law'));
});

test('hub : barre de recherche en haut de l\'accueil, domaine manquant → création d\'un cours sur le sujet écrit', () => {
  const hub = read('academy-hub.js');
  assert.match(hub, /data-f="gall"/);
  assert.match(hub, /function globalMatches\(q\)/);
  assert.match(hub, /case 'gcreate'/);
  assert.match(hub, /case 'own-cat'/);
  assert.match(hub, /case 'pickcat': renderPickCat\(a\.q\)/);
  // le sujet écrit par l'élève est transmis tel quel (80 caractères au plus) au formulaire de création
  assert.match(hub, /topic: String\(el\.getAttribute\('data-q'\) \|\| ''\)\.slice\(0, 80\)/);
  // la recherche est en tête de page (avant les statistiques)
  assert.ok(hub.indexOf('data-f="gall"') < hub.indexOf("'<div class=\"cnh-stats\">'"));
});

test('fichiers : pas d\'emoji dans les nouveaux textes du catalogue', () => {
  const src = read('api/_lib/academy-catalog-plus.js');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src));
});
