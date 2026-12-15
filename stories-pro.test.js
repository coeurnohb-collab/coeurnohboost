// Statuts (stories) façon Instagram : écran de création (stories-pro.js), barre, visionneuse (script.js), anneau (style.css).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

function load() {
  const ctx = { console, setTimeout, clearTimeout, Date, Math, String, Object, Array, RegExp, JSON };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('stories-pro.js'), ctx, { filename: 'stories-pro.js' });
  return ctx.CNStories;
}

test('module : 8 langues, mêmes {variables} partout, aucun texte vide', () => {
  const S = load();
  const langs = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  assert.strictEqual(Object.keys(S.D).sort().join(), langs.slice().sort().join());
  const keys = Object.keys(S.D.fr);
  langs.forEach((l) => {
    assert.strictEqual(Object.keys(S.D[l]).sort().join(), keys.slice().sort().join(), l + ' : mêmes clés que le français');
    keys.forEach((k) => {
      assert.ok(String(S.D[l][k]).trim(), l + '.' + k + ' vide');
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      assert.strictEqual(ph(S.D[l][k]), ph(S.D.fr[k]), l + '.' + k + ' : variables différentes');
    });
  });
  assert.strictEqual(S.T('tooBig', { n: 10 }).includes('10'), true);
});

test('statut texte : fonds aux couleurs Instagram, découpe du texte en lignes', () => {
  const S = load();
  assert.ok(S.BGS.length >= 6);
  const first = S.BGS[0];
  assert.strictEqual([first.a, first.b, first.c].join(), '#f09433,#dc2743,#bc1888');
  const ctx = { measureText: (t) => ({ width: String(t).length * 10 }) };
  const lines = S.wrapLines(ctx, 'un deux trois quatre cinq six sept huit', 100);
  assert.ok(lines.length >= 4 && lines.every((l) => l.length * 10 <= 100), 'aucune ligne plus large que la zone');
  const long = S.wrapLines(ctx, 'anticonstitutionnellement', 80);
  assert.ok(long.length >= 3 && long.every((l) => l.length * 10 <= 80), 'un très long mot est coupé');
  assert.strictEqual(JSON.stringify(S.wrapLines(ctx, 'a\n\nb', 100)), '["a","","b"]');
});

test('module : utilise l\'utilisateur et la base fournis par script.js, jamais window.currentUser', () => {
  const src = read('stories-pro.js');
  assert.doesNotMatch(src, /root\.currentUser|root\.db\b/, 'currentUser et db ne sont pas des variables de window');
  assert.match(src, /function open\(file, ctx\)/);
  assert.match(src, /st\.ctx && st\.ctx\.user/);
  // mêmes champs que l'ancien système (règles Firestore inchangées) ; texte de vidéo : repli sans le champ
  assert.match(src, /uid: cu\.uid,[\s\S]{0,200}mediaUrl: up\.url,[\s\S]{0,120}mediaType: vid \? 'video' : 'image',[\s\S]{0,80}createdAt:/);
  // le texte (légende) : champ « caption », avec repli « #cap=… » si les règles refusent le champ ; jamais dessiné sur la photo
  assert.match(src, /add\(Object\.assign\(\{ caption: caption \}, base\)\)\.catch\(function \(e\) \{\s*if \(!isPermission\(e\)\) throw e;[\s\S]{0,160}'#cap=' \+ encodeURIComponent\(caption\)/);
  assert.doesNotMatch(src, /renderPhotoWithText|cns-capshow/, 'plus de texte écrit sur la photo');
  assert.match(src, /renderTextStatus\(txt, st\.bg\)/, 'le statut texte est envoyé comme une image');
  assert.match(src, /MAX_VIDEO_MB = 50/);
  assert.match(src, /if \(!st \|\| st\.busy\) return;/, 'un seul envoi à la fois');
});

test('module : classes préfixées cns- (pas de collision avec les autres modules) et aucun emoji', () => {
  const src = read('stories-pro.js');
  assert.doesNotMatch(src.replace(/cns-/g, ''), /\.sp-|data-sp|class="sp-/, 'ancien préfixe sp- absent');
  assert.doesNotMatch(src, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200B}-\u{200D}]/u, 'ni emoji ni caractère caché');
  ['study-planner.js', 'academy-spend-admin.js'].forEach((f) => { assert.doesNotMatch(read(f), /\.cns-/); });
});

test('script.js : barre (non vues d\'abord), anneau, pause, glisser pour fermer, suppression, ouverture du module', () => {
  const sc = read('script.js');
  assert.match(sc, /sort\(\(a, b\) => \(a\.allSeen - b\.allSeen\)/, 'non vues en premier, comme Instagram');
  assert.match(sc, /openStoryPicker\(\) \{[\s\S]{0,1100}stories-pro\.js\?v=\d+/);
  assert.match(sc, /CNStories\.open\(null, ctx\(\)\)/);
  assert.match(sc, /sc\.onerror = fallback/, 'repli : ancien choix direct d\'un fichier');
  assert.match(sc, /function pauseStory\(\)[\s\S]{0,900}function resumeStory\(\)/);
  assert.match(sc, /function storyPointerDown\(e\)[\s\S]{0,700}pauseStory\(\);/, 'arrêt dès que le doigt touche, comme WhatsApp');
  assert.match(sc, /Date\.now\(\) - pr\.t < 260/, 'appui très court = suivante/précédente');
  assert.match(sc, /function storyPointerUp\(e\)[\s\S]{0,900}pr\.dy > 110[\s\S]{0,60}closeStoryViewer\(\)/);
  assert.match(sc, /rel < 0\.35 \? -1 : 1/, 'bord gauche = précédente');
  assert.match(sc, /timeupdate/, 'la barre suit les vidéos');
  assert.match(sc, /async function deleteOwnStory\(storyId\)[\s\S]{0,500}st\.uid !== currentUser\.uid\) return/, 'on ne supprime que ses propres stories');
  assert.match(sc, /openStoryOptionsMenu\('\$\{escapeForJs\(parts\.url\)\}','\$\{s\.mediaType\}','\$\{isOwn \? s\.id : ''\}'\)/);
  assert.match(sc, /parts\.caption \? `<div class="story-caption-bar" id="story-caption-bar">/, 'légende sous l\'image, hors de la zone du média');
  assert.match(sc, /<\/div>\s*\$\{parts\.caption \? `<div class="story-caption-bar"/, 'après le média, pas dedans');
  assert.match(sc, /function storyParts\(s\)[\s\S]{0,500}indexOf\('#cap='\)/);
  assert.match(sc, /visibilitychange[\s\S]{0,260}renderStoriesBar\(\)/, 'barre remise à jour au retour');
});

test('style.css : anneau aux couleurs d\'Instagram, vu en gris, badge + bleu, sans emoji', () => {
  const css = read('style.css');
  const ring = css.match(/^\.story-ring\{[\s\S]*?\}/m)[0];
  assert.match(ring, /#f09433/);
  assert.match(ring, /#dc2743/);
  assert.match(ring, /#bc1888/);
  assert.match(css, /\.story-ring\.seen\{background:#c7c7cc\}/);
  assert.match(css, /\.story-add-plus\{[\s\S]{0,320}background:#0095f6/);
  assert.match(css, /\.story-viewer-overlay\.story-hold \.story-viewer-header/);
  assert.match(css, /\.story-caption-bar\{/);
  assert.match(css, /touch-action:none/);
  const block = css.slice(css.indexOf('.stories-bar{'), css.indexOf('.story-viewers-sheet'));
  assert.doesNotMatch(block, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
});

test('l\'ancien champ de fichier reste (repli) et la version du module est alignée', () => {
  const html = read('index.html');
  assert.match(html, /id="story-upload-file"[^>]*handleStoryFileChange/);
  assert.match(read('script.js'), /handleStoryFileChange\(event\)/);
});

test('légende : lecture depuis « caption » ou depuis la fin du lien, et le lien du média reste propre', () => {
  const sc = read('script.js');
  const m = sc.match(/function storyParts\(s\) \{[\s\S]*?\n\}\n/)[0];
  const storyParts = new Function(m + '; return storyParts;')();
  const a = storyParts({ mediaUrl: 'https://x/y.jpg', caption: 'Service fiable' });
  assert.strictEqual(a.url, 'https://x/y.jpg'); assert.strictEqual(a.caption, 'Service fiable');
  const b = storyParts({ mediaUrl: 'https://x/y.jpg?alt=media#cap=' + encodeURIComponent('Livraison rapide à Kinshasa') });
  assert.strictEqual(b.url, 'https://x/y.jpg?alt=media'); assert.strictEqual(b.caption, 'Livraison rapide à Kinshasa');
  const c = storyParts({ mediaUrl: 'https://x/y.jpg#cap=%E0%A4%A' });
  assert.strictEqual(c.url, 'https://x/y.jpg'); assert.strictEqual(c.caption, '', 'texte illisible ignoré sans erreur');
  assert.strictEqual(storyParts({ mediaUrl: 'u' }).caption, '');
  assert.strictEqual(storyParts({ mediaUrl: 'u', caption: 'x'.repeat(500) }).caption.length, 200);
});
