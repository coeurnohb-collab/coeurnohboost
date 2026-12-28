// Académie : « Enregistrer le cours complet » ne doit plus refuser, certificat professionnel, « Je n'ai pas compris », Douala.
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

test('cours complet : seules les vraies fermetures arrêtent tout, les petites erreurs sont retentées', () => {
  const P = load('fr');
  const fatal = ['Solde insuffisant. Recharge ton portefeuille pour continuer.', '[ESSAI] Ton essai gratuit est terminé.', 'Cette catégorie est réservée aux membres Académie Plus.', 'Cette catégorie est momentanément fermée.', 'Tu as atteint ta limite du jour. Elle repart à zéro demain.', 'Débloque cette catégorie pour 3 $ (30 jours).', 'login'];
  fatal.forEach((m) => assert.strictEqual(P.isFatal(new Error(m)), true, m));
  // Avant : « plus », « ferm », « connect »… arrêtaient tout et le cours était refusé pour rien.
  const harmless = ['Failed to fetch', 'Le tuteur a renvoyé une réponse incomplète. Réessaie dans un instant.', 'Réessaie plus tard.', 'Connexion lente, réessaie.', 'Réponse vide', 'Leçon trop courte.', 'Je ne peux plus ouvrir cette leçon pour le moment.'];
  harmless.forEach((m) => assert.strictEqual(P.isFatal(new Error(m)), false, m));
  assert.strictEqual(P.isFatal(null), false);
});

test('cours complet : 3 essais par leçon, 4 façons de récupérer le cours, copie dans l\'application', () => {
  const src = read('academy-pack.js');
  assert.ok(/for \(var t = 0; t < 3; t\+\+\)/.test(src) && /await sleep\(1500 \+ t \* 1500\)/.test(src), '3 essais avec pause');
  ['data-pk="file"', 'data-pk="share"', 'data-pk="open"', 'data-pk="print"', 'data-pk="keep"'].forEach((a) => assert.ok(src.includes(a), a));
  assert.ok(/navigator\.share\(\{ files:/.test(src) && /canShare/.test(src), 'partage du fichier par le téléphone');
  assert.ok(/window\.open\(url, '_blank'\)/.test(src), 'ouverture dans un onglet si le téléchargement est bloqué');
  assert.ok(/data-pk="partial"/.test(src), 'si une règle arrête tout, on peut continuer avec les leçons déjà prêtes');
  assert.ok(/Date\.now\(\) \+ 25000/.test(src), 'les photos lentes ne bloquent plus le fichier (25 s au total)');
  const hub = read('academy-hub.js');
  assert.ok(/SAVE_MAX = 300/.test(hub) && /function keepPathLessons/.test(hub) && /keepOffline: function/.test(hub));
  assert.ok(/for \(var guard = 0; guard < 14; guard\+\+\)/.test(hub), 'espace plein = on garde moins de leçons au lieu de refuser');
  const P = load('fr');
  ['packShare', 'packOpen', 'packKeep', 'packKept', 'packKeptPart', 'packKeptNone', 'packBuilding', 'packOpenFail', 'packPartial', 'cSkills'].forEach((k) => {
    assert.strictEqual(P.D[k].length, 8, k);
    P.D[k].forEach((s) => assert.ok(s && s.trim()));
  });
});

test('certificat professionnel : rosette, compétences validées, mention, QR, signature, rien ne déborde', () => {
  const P = load('fr');
  const c = { code: 'CNU-AB12-CD34-EF56', studentName: 'Jean Mukendi Tshibangu', courseTitle: 'Karaté pour débutants', issuedAt: Date.UTC(2026, 11, 14), quizAvg: 92, examScore: 88, lessons: 12, level: 1, levelLabel: 'Débutant', domainLabel: 'Sport', hours: 6, skills: ['Bases et postures', 'Katas essentiels', 'Passage de grade'] };
  const svg = P.certSvg(c);
  assert.ok(/<polygon points=/.test(svg), 'sceau en rosette');
  assert.ok(svg.includes('Compétences validées') && svg.includes('Katas essentiels'));
  assert.ok(svg.includes('Très bien') && svg.includes('88 %'));
  assert.ok(svg.includes('Coeurnoh Academy') && svg.includes('Direction de l'));
  assert.ok(!/gradient/i.test(svg), 'aucun dégradé');
  // Un titre sur 3 lignes : pas de ligne « compétences » (elle chevaucherait les faits)
  const long = P.certSvg(Object.assign({}, c, { courseTitle: 'Formation complète et approfondie en gestion de projet agile, leadership d\'équipe, communication professionnelle moderne, négociation commerciale et analyse financière pour entrepreneurs africains' }));
  assert.ok(!long.includes('Compétences validées'));
  // Sans compétences : toujours un certificat valide
  assert.ok(P.certSvg(Object.assign({}, c, { skills: undefined })).startsWith('<svg'));
  ['de', 'sw', 'ln'].forEach((lg) => assert.ok(load(lg).certSvg(c).includes(load(lg).T('cSkills'))));
});

test('certificat modèle « Master Class » : panneau marine + liseré orange, marque « Coeurnoh Academy » seule (sans le logo Multi services), grand titre orange, 8 langues', () => {
  const P = load('fr');
  const c = { code: 'CNU-AB12-CD34-EF56', studentName: 'Jean Mukendi', courseTitle: 'Karaté pour débutants', issuedAt: Date.UTC(2026, 11, 14), quizAvg: 92, lessons: 12 };
  const svg = P.certSvg(c);
  assert.ok(svg.includes('points="0,0 232,0 232,520 470,794 0,794"'), 'panneau marine à angle');
  assert.ok(svg.includes('#e0581c') && svg.includes('#1f2a3a'), 'orange et marine de la marque');
  assert.ok(!/<image /.test(svg) && !/logo-mark/.test(svg), 'plus aucun logo image en haut du certificat');
  assert.ok(!/multi.?services/i.test(svg) && !/Coeurnoh Universe/.test(svg), 'plus de « Coeurnoh Universe Multi services »');
  assert.ok(svg.includes('Coeurnoh <tspan') && svg.includes('>Academy</tspan>'), 'marque « Coeurnoh Academy » propre');
  assert.ok(!/rotate\(-90\)/.test(svg), 'plus de texte vertical dans le panneau');
  assert.ok(!svg.includes(P.T('cScan')) && !svg.includes(P.T('cSecure')), 'pas de phrases en trop sur l\'image (elles sont dans l\'écran de l\'app)');
  assert.ok(svg.includes('>CERTIFICAT<') && svg.includes('DE RÉUSSITE'));
  assert.ok(svg.includes('CNCert Head') && svg.includes('CNCert Script'));
  assert.ok(!/gradient/i.test(svg) && !/Oh.?Yummy/i.test(svg), 'aucun dégradé, aucun nom du modèle copié');
  const w = ['CERTIFICAT', 'CERTIFICATE', 'CERTIFICADO', 'CERTIFICATO', 'CERTIFICADO', 'ZERTIFIKAT', 'CHETI', 'SATIFIKA'];
  ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'].forEach((lg, i) => assert.ok(load(lg).certSvg(c).includes('>' + w[i] + '<'), lg));
  assert.strictEqual(typeof P.loadQr, 'function', 'chargement du logo, des polices et du QR');
});

test('« Je n\'ai pas compris » : explication simplifiée, autre exemple, question libre, dans les 8 langues', () => {
  const hub = read('academy-hub.js');
  assert.ok(/data-act="doubt"/.test(hub) && /case 'doubt'/.test(hub) && /function doubtBlock/.test(hub));
  const m = hub.match(/var DOUBT = \{([\s\S]*?)\n  \};/);
  assert.ok(m, 'dictionnaire DOUBT');
  ['doubtT', 'doubtS', 'doubtSimple', 'doubtEx', 'doubtOwn', 'doubtQ'].forEach((k) => {
    const line = m[1].split('\n').find((l) => l.trim().startsWith(k + ':'));
    assert.ok(line, k);
    assert.strictEqual((line.match(/'[^']*'|"[^"]*"/g) || []).length >= 8, true, k + ' : 8 langues');
  });
});

test('douala et nouvelles langues : domaine trouvable, sujets de départ, honnêteté demandée à l\'assistant', () => {
  const C = require('../api/_lib/academy-catalog');
  const g = C.findGroup('languages', 'douala-duala');
  assert.ok(g, 'Douala existe dans le domaine des langues');
  assert.ok(/Douala/.test(g.label.fr) && g.topics.length >= 10);
  ['ewondo', 'basaa-bassa', 'wolof', 'sango', 'bambara', 'igbo', 'tagalog-filipino'].forEach((id) => assert.ok(C.findGroup('languages', id), id));
  const ai = read('api/_lib/academy-ai.js');
  assert.ok(/ISO 639-3/.test(ai) && /native speaker|locuteur natif/i.test(ai), 'ne jamais inventer des mots dans une langue peu documentée');
});

test('certificat : fenêtre d\'app (pastille, agrandir, infos, actions) et même modèle pour les cours de créateurs', () => {
  const pack = read('academy-pack.js');
  ['cAuth', 'cZoom', 'cHolder', 'cCourse', 'cCodeL', 'cActLink', 'cClose', 'cInstr'].forEach((k) => {
    const P8 = load('fr').D[k];
    assert.strictEqual(P8.length, 8, k + ' : 8 langues');
    P8.forEach((x) => assert.ok(x && x.trim(), k));
  });
  assert.ok(/cnh-cm-info/.test(pack) && /cnh-cz-in/.test(pack) && /data-ct="zoom"/.test(pack), 'fenêtre professionnelle avec plein écran');
  const css = read('academy-ui.css');
  assert.ok(/\.cnh-cz-in\{flex:none/.test(css) && /@media \(orientation:landscape\)\{\.cnh-cz-in/.test(css), 'plein écran : paysage géré');
  assert.ok(!/gradient/i.test(css.slice(css.indexOf('Fenêtre du certificat'))), 'aucun dégradé');
  const studio = read('academy-studio.js');
  assert.ok(/P\.showCert\(ctx, data\)/.test(studio) && /COEURNOH ACADEMY/.test(studio) && !/COEURNOH UNIVERSE · ACADÉMIE/.test(studio), 'les cours de créateurs utilisent le même certificat');
  assert.ok(!/logo-mark/.test(pack.slice(pack.indexOf('function loadCertAssets'), pack.indexOf('function loadQr'))), 'le logo n\'est plus chargé');
});
