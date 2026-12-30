'use strict';
// Studio de design (design-pro.js) : textes en 8 langues, polices, fonds, formats, intégration dans la boîte à outils.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'design-pro.js'), 'utf8');
const tbx = fs.readFileSync(path.join(root, 'toolbox-pro.js'), 'utf8');
const D = require('../design-pro.js');
const T = D._t;

test('le module se charge sans navigateur et expose son API', () => {
  assert.strictEqual(typeof D.mountStudio, 'function');
  assert.strictEqual(typeof D.mountBio, 'function');
  assert.ok(T.DICT && T.FONTS && T.PRESETS && T.FORMATS);
});

test('chaque texte existe dans les 8 langues, non vide, avec les mêmes {0} {1}', () => {
  assert.deepStrictEqual(T.LANGS, ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln']);
  Object.keys(T.DICT).forEach((k) => {
    const row = T.DICT[k];
    assert.strictEqual(row.length, 8, k + ' : 8 langues attendues');
    row.forEach((s, i) => assert.ok(String(s).trim().length > 0, k + ' vide en langue ' + i));
    const ph = (s) => (s.match(/\{\d\}/g) || []).sort().join(',');
    row.forEach((s, i) => assert.strictEqual(ph(s), ph(row[0]), k + ' : variables différentes en langue ' + i));
  });
});

test('toutes les clés utilisées par le code existent dans le dictionnaire', () => {
  const used = new Set();
  const re = /'((?:s|b|pj|l|a|g|ph|k|gd|al|c|d|f|p|x|sh|t|tp|fm|i|id)_[a-z_0-9]+)'/g;
  let m; while ((m = re.exec(src))) used.add(m[1]);
  const dyn = [];
  T.PATS.forEach((v) => dyn.push('p_' + v)); T.TEXS.forEach((v) => dyn.push('x_' + v)); T.FXS.forEach((v) => dyn.push('f_' + v)); T.DECS.forEach((v) => dyn.push('d_' + v));
  T.FORMATS.forEach((f) => dyn.push(f[2])); T.TPLS.forEach((v) => dyn.push('tp_' + v));
  ['sc', 'lx', 'se', 'sa', 'di', 'fu'].forEach((v) => dyn.push('c_' + v));
  ['mot', 'quo', 'ad', 'slo', 'evt', 'cta'].forEach((c) => { dyn.push('i_' + c); [1, 2, 3, 4].forEach((n) => dyn.push('id_' + c + n)); });
  ['solid', 'lin', 'rad', 'mesh'].forEach((v) => dyn.push('k_' + v));
  T.TPL_CATS.forEach((v) => dyn.push('tpc_' + v));
  ['none', 'thirds', 'grid', 'center'].forEach((v) => dyn.push('gd_' + v));
  ['top', 'middle', 'bottom', 'left', 'center', 'right'].forEach((v) => dyn.push('al_' + v));
  ['rect', 'circle', 'ring', 'tri', 'star', 'diamond', 'heart', 'burst', 'arrow'].forEach((v) => dyn.push('sh_' + v));
  ['tpl', 'fmt', 'bg', 'els', 'set', 'prj', 'title', 'subtitle', 'text', 'slogan', 'quote', 'contact', 'price', 'date', 'cta', 'deco'].forEach((v) => dyn.push('t_' + v));
  ['front', 'back', 'up', 'down', 'hide', 'lock', 'dup', 'del', 'text', 'image', 'none'].forEach((v) => dyn.push('l_' + v));
  ['l', 'c', 'r'].forEach((v) => dyn.push('a_' + v));
  dyn.forEach((k) => used.add(k));
  const missing = [...used].filter((k) => !T.DICT[k] && !/_$/.test(k));
  assert.deepStrictEqual(missing, []);
});

test('bibliothèque de polices : au moins 50 polices, sans doublon, toutes classées', () => {
  assert.ok(T.FONTS.length >= 50, 'polices : ' + T.FONTS.length);
  const ids = new Set(), fams = new Set(), cats = new Set(['sa', 'ge', 'mi', 'lx', 'se', 'di', 'hl', 'ft', 'sc', 'sg', 'br', 'hw', 'af', 'fu', 'sm']);
  T.FONTS.forEach((f) => {
    assert.ok(!ids.has(f.id), 'id en double : ' + f.id); ids.add(f.id);
    assert.ok(!fams.has(f.fam + '|' + (f.i ? 'i' : '')), 'police en double : ' + f.fam); fams.add(f.fam + '|' + (f.i ? 'i' : ''));
    assert.ok(cats.has(f.c), f.id + ' : catégorie inconnue ' + f.c);
    assert.ok(f.fb, f.id + ' : police de secours manquante');
  });
  ['sc', 'lx', 'se', 'sa', 'di', 'fu'].forEach((c) => assert.ok(T.FONTS.filter((f) => f.c === c).length >= 6, 'catégorie trop pauvre : ' + c));
  ['sg', 'br', 'af'].forEach((c) => assert.ok(T.FONTS.filter((f) => f.c === c).length >= 14, 'catégorie V64 trop pauvre : ' + c));
  ['Mrs Saint Delafield', 'Herr Von Muellerhoff', 'Monsieur La Doulaise', 'Racing Sans One', 'Antonio', 'Caprasimo', 'Rubik Distressed'].forEach((n) => assert.ok(T.FONTS.some((f) => f.n === n), 'police de tes images absente : ' + n));
  T.FONTS.filter((f) => f.g).forEach((f) => assert.ok(/^[A-Za-z0-9+]+(:wght@[0-9;]+)?$/.test(f.g), 'famille Google mal écrite : ' + f.id));
  ['sa', 'ge', 'mi', 'lx', 'se', 'di', 'hl', 'ft', 'sc', 'sg', 'br', 'hw', 'af', 'fu', 'sm'].forEach((c) => assert.ok(T.DICT['c_' + c] && [].concat(T.DICT['c_' + c]).join('|').split('|').length === 8 && [].concat(T.DICT['c_' + c]).join('|').split('|').every(Boolean), 'nom de catégorie à 8 langues : ' + c));
});

test('polices hébergées chez nous : les fichiers existent', () => {
  T.FONTS.filter((f) => !f.g).forEach((f) => Object.keys(f.files).forEach((w) => assert.ok(fs.existsSync(path.join(root, f.files[w])), 'fichier absent : ' + f.files[w])));
});

test('fonds : au moins 40 modèles, textures papier / froissé / déchiré / bulle / métal / lumière', () => {
  assert.ok(T.PRESETS.length >= 40);
  ['paper', 'crumple', 'torn', 'gold', 'silver', 'brushed', 'marble'].forEach((x) => assert.ok(T.TEXS.indexOf(x) >= 0, 'texture absente : ' + x));
  ['glow', 'rays', 'flare', 'vignette', 'depth'].forEach((x) => assert.ok(T.FXS.indexOf(x) >= 0, 'lumière absente : ' + x));
});

test('formats : réseaux sociaux courants et impression', () => {
  const ids = T.FORMATS.map((f) => f[0]);
  ['ig_post', 'ig_story', 'fb_post', 'tt_post', 'yt_thumb', 'wa_status', 'li_post', 'pin', 'a4', 'a3', 'card', 'invite', 'custom'].forEach((i) => assert.ok(ids.indexOf(i) >= 0, 'format absent : ' + i));
  T.FORMATS.filter((f) => f[0] !== 'custom').forEach((f) => assert.ok(f[3] >= 500 && f[4] >= 500, f[0] + ' : dimensions'));
});

test('règles du produit : pas d\'émoji, pas de dégradé CSS, pas de couleur orange interdite, pas de donnée envoyée', () => {
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), 'émoji dans design-pro.js');
  assert.ok(!/(linear|radial|conic)-gradient\(/i.test(src), 'dégradé CSS');
  // Seule recherche autorisée : la lecture (GET) de photos libres sur Wikimedia Commons, sans aucune donnée personnelle envoyée.
  assert.ok(!/XMLHttpRequest|sendBeacon|WebSocket/.test(src), 'aucune autre méthode réseau');
  assert.strictEqual((src.match(/fetch\(/g) || []).length, 1, 'un seul appel réseau : la recherche de photos libres');
  assert.ok(!/method\s*:\s*['"](POST|PUT|PATCH|DELETE)/i.test(src) && !/\bbody\s*:\s*JSON/.test(src), 'jamais d’envoi de données');
  const hosts = (src.match(/https?:\/\/[a-z0-9.-]+/gi) || []).filter((h) => !/w3\.org/.test(h)).map((h) => h.replace(/^https?:\/\//, ''));
  hosts.forEach((h) => assert.ok(['commons.wikimedia.org', 'upload.wikimedia.org', 'fonts.googleapis.com'].indexOf(h) >= 0, 'hôte non prévu : ' + h));
});

test('boîte à outils : « Texte pour bio » et « Générateur d\'affiche » ouvrent le studio, avec secours', () => {
  assert.match(tbx, /design-pro\.js\?v=/);
  assert.match(tbx, /builders\.font = function \(body\) \{ openDesign\(body, 'bio', builders\.fontText\); \}/);
  assert.match(tbx, /builders\.meme = function \(body\) \{ openDesign\(body, 'poster', builders\.memeOld\); \}/);
  assert.match(tbx, /builders\.fontText = /);
  assert.match(tbx, /builders\.memeOld = /);
  assert.match(tbx, /tr\('ds_fail'\)/);
});

test('aucune nouvelle fonction api/*.js (limite Vercel gratuite : 12)', () => {
  assert.strictEqual(fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js')).length, 12);
});

test('modèles : plus de 30, rangés par catégorie, chacun avec son nom dans les 8 langues', () => {
  const real = T.TPLS.filter((id) => id !== 'blank');
  assert.ok(real.length >= 30, 'au moins 30 modèles, trouvé ' + real.length);
  assert.strictEqual(new Set(T.TPLS).size, T.TPLS.length, 'identifiants uniques');
  real.forEach((id) => assert.ok(T.TPL_CATS.indexOf(T.TPL_META[id]) > 0, 'catégorie manquante : ' + id));
  T.TPL_CATS.slice(1).forEach((c) => assert.ok(real.some((id) => T.TPL_META[id] === c), 'catégorie vide : ' + c));
  assert.deepStrictEqual(T.MISSING, [], 'traductions manquantes');
});

test('formes, formats et filtres ajoutés existent et ont leurs textes', () => {
  ['twt_post', 'fb_event', 'web_banner', 'postcard', 'rollup'].forEach((i) => assert.ok(T.FORMATS.some((f) => f[0] === i), 'format absent : ' + i));
  ['heart', 'burst', 'arrow', 'diamond'].forEach((k) => assert.ok(/'diamond', 'heart', 'burst', 'arrow'/.test(src) && T.DICT['sh_' + k], 'forme sans texte : ' + k));
  ['none', 'bw', 'sepia', 'vivid', 'fade', 'warm', 'cool', 'dark'].forEach((k) => assert.ok(T.DICT['fl_' + k], 'filtre sans texte : ' + k));
});

/* ---------- v62 : les 36 affiches de référence reproduites en modèles modifiables ---------- */
const REF1 = ['ref_agence', 'ref_bday_blue', 'ref_design_prix', 'ref_formation', 'ref_concert', 'ref_bday_ribbons', 'ref_semaine', 'ref_car', 'ref_pourquoi', 'ref_business', 'ref_artiste', 'ref_domaine', 'ref_celebration', 'ref_weekend'];
const REF2 = ['q_besoin', 'q_booster', 'q_qualite', 'q_lipanda', 'q_caleb', 'q_lundi', 'q_dimanche', 'q_semaine_j', 'q_simplicite', 'q_debut', 'q_concevoir', 'q_onedaygo', 'q_formation_ia', 'q_lunettes', 'q_bday_rubans', 'q_bday_bleu', 'q_bday_or', 'q_bday_rouge', 'q_bday_violet', 'q_bday_fenetre'];

test('affiches de référence : 34 modèles exacts, enregistrés, rangés et nommés dans les 8 langues (les 2 doublons sont retirés)', () => {
  REF1.concat(REF2).forEach((id) => {
    assert.ok(T.NT[id], 'construction absente : ' + id);
    assert.ok(T.TPLS.indexOf(id) >= 0, 'absent de la liste : ' + id);
    assert.ok(T.TPL_CATS.indexOf(T.TPL_META[id]) > 0, 'sans catégorie : ' + id);
    assert.ok(T.DICT['tp_' + id] && T.DICT['tp_' + id].length === 8, 'nom manquant : ' + id);
  });
  ['ref_independance', 'ref_happy_bday'].forEach((id) => {
    assert.ok(!T.NT[id] && T.TPLS.indexOf(id) < 0 && !T.TPL_META[id] && !T.DICT['tp_' + id], 'doublon à retirer : ' + id);
    assert.ok(!new RegExp(id).test(src), 'reste du doublon : ' + id);
  });
  assert.deepStrictEqual(T.MISSING, []);
});

test('affiches de référence : chaque modèle se construit, tout est modifiable (textes, formes, photos, icônes), polices connues', () => {
  const fonts = new Set(T.FONTS.map((f) => f.id)), fmts = Object.keys(T.FM);
  REF1.concat(REF2).forEach((id) => {
    const t = T.buildTpl(id);
    assert.ok(fmts.indexOf(t.fm) >= 0, id + ' : format inconnu ' + t.fm);
    assert.ok(t.bg && t.bg.k, id + ' : fond manquant');
    assert.ok(t.els.length >= 10, id + ' : trop peu d’éléments (' + t.els.length + ')');
    const ids = new Set();
    t.els.forEach((e) => {
      assert.ok(!Array.isArray(e), id + ' : liste imbriquée non aplatie');
      assert.ok(['text', 'shape', 'img', 'icon'].indexOf(e.t) >= 0, id + ' : type inconnu ' + e.t);
      assert.ok(!ids.has(e.id), id + ' : identifiant en double'); ids.add(e.id);
      ['x', 'y', 'w'].forEach((p) => assert.ok(Number.isFinite(e[p]), id + ' : ' + p + ' invalide'));
      if (e.t === 'text') { assert.ok(fonts.has(e.f), id + ' : police inconnue ' + e.f); assert.ok(String(e.txt).length > 0, id + ' : texte vide'); }
    });
    assert.ok(t.els.some((e) => e.t === 'text'), id + ' : aucun texte');
    assert.ok(t.els.some((e) => e.t === 'img'), id + ' : aucune photo à remplacer');
  });
});

test('affiches de référence : aucun numéro, e-mail ou nom réel imposé (champs à remplacer)', () => {
  REF1.concat(REF2).forEach((id) => {
    T.buildTpl(id).els.filter((e) => e.t === 'text').forEach((e) => {
      assert.ok(!/\+?243\s?\d{9}/.test(e.txt), id + ' : numéro réel');
      assert.ok(!/@(gmail|yahoo|hotmail)\./i.test(e.txt), id + ' : e-mail réel');
    });
  });
});

test('texte : étirement vertical (curseur « sty ») dessiné, mesuré et traduit', () => {
  assert.match(src, /el\.t === 'text' && el\.sty && el\.sty !== 100\) c\.scale\(1, el\.sty \/ 100\)/);
  assert.match(src, /slider\('sty', 's_sty', 50, 300, 5/);
  assert.ok(T.DICT.s_sty && T.DICT.s_sty.length === 8);
  const stretched = T.buildTpl('ref_domaine').els.filter((e) => e.t === 'text' && e.sty);
  assert.ok(stretched.length >= 2, 'les titres très étroits utilisent l’étirement');
  stretched.forEach((e) => assert.ok(e.sty >= 50 && e.sty <= 300, 'étirement hors limites : ' + e.sty));
});

test('papier bulle supprimé partout ; papier déchiré réglable face par face', () => {
  assert.ok(T.TEXS.indexOf('bubble') < 0, 'texture bulle encore là');
  T.PRESETS.forEach((p) => assert.notStrictEqual(p.tx, 'bubble'));
  assert.ok(!/drawBubbles|tx\s*===?\s*'bubble'|tx:\s*'bubble'|x_bubble/.test(src), 'effet papier bulle encore dans le code');
  // un ancien projet enregistré avec « bulle » retombe sur un fond uni, sans erreur
  assert.strictEqual(T.bgClean({ k: 'solid', c1: '#d6e9f8', tx: 'bubble' }).tx, 'none');
  // réglages indépendants : surface, intérieur, face opposée, bord, transparence, forme, position, orientation
  const b = T.bgClean({ k: 'solid', c1: '#ffffff', c2: '#000000', tb: '#ff00aa', tc: '#eeeeee', tf: 40, tt: 30, tp: 60, tr: 80, to: 400, tsh: 'zig', tx: 'torn' });
  assert.strictEqual(b.c1, '#ffffff'); assert.strictEqual(b.c2, '#000000'); assert.strictEqual(b.tb, '#ff00aa'); assert.strictEqual(b.tc, '#eeeeee');
  assert.strictEqual(b.tf, 40); assert.strictEqual(b.tt, 30); assert.strictEqual(b.tp, 60); assert.strictEqual(b.tr, 80); assert.strictEqual(b.to, 40); assert.strictEqual(b.tsh, 'zig');
  assert.strictEqual(T.bgClean({ tsh: 'nimporte' }).tsh, 'wave');
  ['bg.tb', 'bg.tc', 'bg.tf', 'bg.tt', 'bg.tp', 'bg.tr', 'bg.to', 'data-bgtsh'].forEach((k) => assert.ok(src.indexOf(k) >= 0, 'réglage absent du panneau : ' + k));
});

test('pages multiples : sauvegarde, nettoyage, PDF de plusieurs pages et ZIP', () => {
  // une création à 3 pages revient telle quelle après enregistrement
  const S = T.fromSnap(T.snapOf({ fm: 'ig_post', cw: 1080, ch: 1080, bg: { k: 'solid', c1: '#14263f' }, bgi: 0, dc: 'none', dcc: '', els: [], grid: 'none', gl: [],
    pg: { cur: 1, list: [{ id: 'a1', nm: 'Un', json: '{"els":[]}' }, { id: 'b2', nm: '', json: '' }, { id: 'c3', nm: 'Trois', json: '{"els":[]}' }] } }));
  assert.strictEqual(S.pg.list.length, 3); assert.strictEqual(S.pg.cur, 1);
  assert.deepStrictEqual(S.pg.list.map((p) => p.nm), ['Un', '', 'Trois']);
  assert.strictEqual(S.pg.list[1].json, '', 'la page affichée ne double pas son contenu');
  // une seule page, sans nom : le format d\'avant ne change pas (pas de clé pg)
  assert.ok(!/"pg"/.test(T.snapOf(T.fromSnap(JSON.stringify({ fm: 'ig_post', bg: { k: 'solid' }, els: [] })))));
  // données abîmées : au moins une page, identifiants propres et uniques
  const bad = T.pagesClean({ cur: 99, list: [{ id: '<x>', nm: 5 }, { id: '<x>' }] });
  assert.strictEqual(bad.list.length, 2); assert.notStrictEqual(bad.list[0].id, bad.list[1].id); assert.ok(bad.cur <= 1);
  assert.strictEqual(T.pagesClean(null).list.length, 1);
  assert.ok(T.pagesClean({ list: new Array(80).fill({ id: 'z' }) }).list.length <= 30, 'au plus 30 pages');
  // PDF de 3 pages
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  return Promise.all([T.pdfFromJpegs([1, 2, 3].map(() => ({ jpeg: jpg, w: 100, h: 50 })), 72).text(), T.zipStore([{ name: 'a.png', data: new Uint8Array([1, 2, 3]) }, { name: 'b.png', data: new Uint8Array([4, 5]) }]).arrayBuffer()]).then(([pdf, zip]) => {
    assert.ok(pdf.indexOf('/Count 3') > 0 && (pdf.match(/\/Type \/Page /g) || []).length === 3);
    const dv = new DataView(zip), e = zip.byteLength - 22;
    assert.strictEqual(dv.getUint32(0, true), 0x04034b50); assert.strictEqual(dv.getUint32(e, true), 0x06054b50); assert.strictEqual(dv.getUint16(e + 10, true), 2);
    assert.strictEqual(T.crc32(new TextEncoder().encode('123456789')), 0xCBF43926, 'CRC32 standard');
  });
});

test('icônes : 19 catégories, 170 icônes, chacune dessinée, rangée une seule fois et nommée en 8 langues', () => {
  assert.strictEqual(T.ICON_GROUPS.length, 19);
  const seen = {};
  T.ICON_GROUPS.forEach((g) => {
    assert.ok(g[1].length >= 5, 'catégorie trop petite : ' + g[0]);
    assert.ok(T.DICT['ig_' + g[0]] && T.DICT['ig_' + g[0]].length === 8, 'nom de catégorie manquant : ' + g[0]);
    g[1].forEach((id) => {
      assert.ok(T.ICON_LIB[id], 'icône non dessinée : ' + id);
      assert.ok(!seen[id], 'icône en double : ' + id); seen[id] = 1;
      T.ICON_LIB[id].forEach((layer) => {
        assert.ok(typeof layer[0] === 'string' && /^[Mm]/.test(layer[0]), 'tracé invalide : ' + id);
        assert.ok(!layer[1] || ['a', 'b', 'k', 'w'].indexOf(layer[1]) >= 0, 'teinte inconnue : ' + id);
      });
    });
  });
  assert.strictEqual(Object.keys(seen).length, 170);
  assert.strictEqual(Object.keys(T.ICON_LIB).length, 170, 'aucune icône dessinée mais oubliée dans une catégorie');
});

/* ---------- v63 : 23 catégories demandées, modèles modifiables dans chacune ---------- */
const MISSION_CATS = ['pub', 'corp', 'event', 'bday', 'wed', 'concert', 'resto', 'immo', 'auto', 'tech', 'edu', 'mode', 'beauty', 'social', 'mkt', 'promo', 'card', 'invite', 'banner', 'cover', 'igpost', 'fbpost', 'ytthumb'];
const NEW_TPLS = ['mkt_digital', 'wed_classic', 'wed_floral', 'wed_night', 'con_neon', 'con_stage', 'auto_sale', 'auto_rental', 'auto_garage', 'beauty_spa', 'beauty_makeup', 'beauty_hair', 'mode_lookbook', 'mode_sale', 'banner_promo', 'banner_shop', 'banner_join', 'cover_biz', 'cover_channel', 'cover_video', 'igp_tip', 'igp_launch', 'igp_offer', 'fbp_announce', 'fbp_open', 'fbp_community', 'ytt_howto', 'ytt_vs', 'ytt_top'];

test('23 catégories de modèles : chacune a au moins 3 modèles, un nom en 8 langues et est acceptée par le serveur', () => {
  MISSION_CATS.forEach((c) => {
    assert.ok(T.TPL_CATS.indexOf(c) > 0, 'catégorie absente : ' + c);
    assert.ok(T.DICT['tpc_' + c] && T.DICT['tpc_' + c].length === 8, 'nom de catégorie manquant : ' + c);
    const n = T.TPLS.filter((id) => T.TPL_META[id] === c).length;
    assert.ok(n >= 3, 'moins de 3 modèles dans ' + c + ' : ' + n);
  });
  const server = fs.readFileSync(path.join(root, 'api', '_lib', 'design-templates.js'), 'utf8');
  const cats = (server.match(/const CATS = \[(.*?)\];/) || [, ''])[1].match(/'[a-z]+'/g).map((x) => x.slice(1, -1));
  T.TPL_CATS.slice(1).forEach((c) => assert.ok(cats.indexOf(c) >= 0, 'le serveur ne connaît pas la catégorie ' + c));
});

test('29 nouveaux modèles : formats connus, polices connues, textes traduits, rien de figé', () => {
  NEW_TPLS.forEach((id) => {
    assert.ok(T.TPLS.indexOf(id) > 0, 'modèle non enregistré : ' + id);
    assert.ok(T.DICT['tp_' + id] && T.DICT['tp_' + id].length === 8, 'nom manquant : ' + id);
    const t = T.buildTpl(id);
    assert.ok(T.FORMATS.some((f) => f[0] === t.fm), 'format inconnu : ' + id + ' ' + t.fm);
    assert.ok(t.els.length >= 4, 'modèle trop vide : ' + id);
    assert.ok(t.els.some((e) => e.t === 'text'), 'aucun texte : ' + id);
    t.els.forEach((e) => {
      if (e.t === 'text') { assert.ok(T.FONTS.some((f) => f.id === e.f), 'police inconnue ' + e.f + ' dans ' + id); assert.ok(String(e.txt).length > 0, 'texte vide dans ' + id); }
      if (e.t === 'icon') assert.ok(T.ICON_LIB[e.ic], 'icône inconnue ' + e.ic + ' dans ' + id);
      ['x', 'y'].forEach((a) => assert.ok(e[a] >= -0.1 && e[a] <= 1.1, 'élément hors de la page (' + a + ') dans ' + id));
    });
    if (['wed_classic', 'auto_garage', 'mode_sale', 'banner_join', 'igp_tip', 'fbp_community'].indexOf(id) < 0) assert.ok(t.els.some((e) => e.t === 'img'), 'pas de cadre photo à remplir : ' + id);
  });
});

/* ---------- v64 : modèles tirés des nouvelles images, titres prêts, flou, déchirure fine ---------- */
const V64_TPLS = ['ref_concert_torn', 'ref_savedate', 'ref_wa_qr', 'ref_hashtags', 'ref_headline', 'ref_newpost', 'ref_paper_hole', 'ref_fonts_story', 'ref_signature'];

test('v64 : 9 nouveaux modèles (papier déchiré, calendrier, QR, hashtags, titre, ruban, trou, polices, signature) bien construits', () => {
  assert.ok(/V64 TPL START/.test(src) && /V64 TPL END/.test(src));
  V64_TPLS.forEach((id) => {
    assert.ok(T.TPLS.indexOf(id) > 0, 'non enregistré : ' + id);
    assert.ok(T.TPL_CATS.indexOf(T.TPL_META[id]) > 0, 'catégorie manquante : ' + id);
    assert.ok(T.DICT['tp_' + id] && T.DICT['tp_' + id].length === 8, 'nom manquant : ' + id);
    const t = T.buildTpl(id);
    assert.ok(T.FORMATS.some((f) => f[0] === t.fm), 'format inconnu : ' + id);
    assert.ok(t.els.length >= 3, 'modèle trop vide : ' + id);
    assert.ok(t.els.some((e) => e.t === 'text'), 'aucun texte : ' + id);
    t.els.forEach((e) => {
      ['x', 'y', 'w'].forEach((a) => assert.ok(Number.isFinite(e[a]), id + ' : ' + a + ' invalide'));
      if (e.t === 'text') { assert.ok(T.FONTS.some((f) => f.id === e.f), 'police inconnue ' + e.f + ' dans ' + id); assert.ok(String(e.txt).length > 0, 'texte vide dans ' + id); }
      if (e.t === 'icon') assert.ok(T.ICON_LIB[e.ic], 'icône inconnue ' + e.ic + ' dans ' + id);
      if (e.t === 'shape' && e.kind === 'poly') {
        assert.ok(e.pts.length >= 3, 'polygone trop court dans ' + id);
        e.pts.forEach((p) => assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 0.75 && Math.abs(p[1]) <= 0.75, 'point de polygone invalide dans ' + id));
      }
    });
  });
  // la déchirure est toujours la même (pas de hasard au moment d'ouvrir le modèle)
  assert.deepStrictEqual(T.buildTpl('ref_savedate').els.filter((e) => e.kind === 'poly').map((e) => e.pts), T.buildTpl('ref_savedate').els.filter((e) => e.kind === 'poly').map((e) => e.pts));
  // photo / QR à remplir
  ['ref_concert_torn', 'ref_wa_qr'].forEach((id) => assert.ok(T.buildTpl(id).els.some((e) => e.t === 'img'), 'cadre photo manquant : ' + id));
  // la carte de hashtags a ses 13 cartes sombres et 13 mots colorés
  assert.strictEqual(T.buildTpl('ref_hashtags').els.filter((e) => e.t === 'shape' && e.col === '#1a1a22').length, 13);
  // calendrier : 35 jours + 7 jours de la semaine
  assert.ok(T.buildTpl('ref_savedate').els.filter((e) => e.t === 'text' && /^\d{1,2}$/.test(e.txt)).length >= 36);
  // liste de polices : chaque exemple utilise une police différente et son nom exact est écrit dessous
  const fonts = T.buildTpl('ref_fonts_story').els.filter((e) => e.t === 'text' && !/^\(/.test(e.txt) && e.f !== 'mon' && e.f !== 'pla' && e.f !== 'mrd').map((e) => e.f);
  assert.strictEqual(new Set(fonts).size, fonts.length, 'polices en double dans la liste');
  assert.ok(fonts.length >= 15);
  T.buildTpl('ref_fonts_story').els.filter((e) => e.t === 'text' && /^\(/.test(e.txt) && e.txt !== '(partie 3)').forEach((e) => assert.ok(T.FONTS.some((f) => '(' + f.fam + ')' === e.txt), 'nom de police inexact : ' + e.txt));
});

test('v64 : « Titres prêts » : 44 titres, tous calculés sans erreur et dans la page', () => {
  assert.ok(T.TT_IDS.length >= 40, 'titres : ' + T.TT_IDS.length);
  T.TT_IDS.forEach((id) => {
    const out = T.buildTitle(id, [1080, 1080], { cx: 0.5, cy: 0.5, bw: 0.8 });
    assert.ok(out.length >= 1 && out.some((e) => e.t === 'text'), 'titre sans texte : ' + id);
    out.forEach((e) => {
      ['x', 'y', 'w'].forEach((a) => assert.ok(Number.isFinite(e[a]), id + ' : ' + a + ' invalide'));
      if (e.t === 'text') assert.ok(Number.isFinite(e.sz) && e.sz > 0 && T.FONTS.some((f) => f.id === e.f), id + ' : texte invalide');
    });
  });
  assert.ok(T.DICT.s_titles && T.DICT.s_titles_note);
});

test('v64 : flou réglable sur textes, formes et icônes ; déchirure « fine » ; 3 fonds déchirés ajoutés', () => {
  assert.ok(/function drawBlurEl/.test(src) && /slider\('bl', 's_blur'/.test(src) && T.DICT.s_blur);
  assert.ok(T.buildTpl('ref_newpost').els.some((e) => e.bl > 0 && e.t === 'text') && T.buildTpl('ref_newpost').els.some((e) => e.bl > 0 && e.t === 'shape'));
  assert.ok(T.DICT.s_tsh_fine && /TORN_SHAPES = \[[^\]]*'fine'/.test(src));
  assert.ok((src.match(/tsh: 'fine'/g) || []).length >= 3, 'fonds déchirés fins manquants');
  const c = T.bgClean({ k: 'solid', c1: '#13543e', c2: '#ffffff', tx: 'torn', ti: 55, tf: 0, tsh: 'fine', tr: 90, tp: 50 });
  assert.strictEqual(c.tsh, 'fine');
});

test('v64 : interface du studio : aucun dégradé CSS ni émoji dans le code', () => {
  assert.ok(!/(linear|radial|conic)-gradient\(/.test(src), 'dégradé CSS interdit dans le studio');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src.replace(/[\u2600-\u27BF]/g, (m) => (/[\u2190-\u21FF\u2713\u2715\u2605\u2606]/.test(m) ? '' : m))), 'émoji dans le code');
});

/* ---------- v65 : sélection fiable, plein écran, zoom précis, toucher précis ---------- */
test('v65 : la zone de texte du bas est liée à son élément (plus d’écrasement d’un autre texte)', () => {
  assert.ok(/qtId/.test(src) && /if \(qtId !== el\.id \|\| document\.activeElement !== qtx\)/.test(src), 'rechargement du texte quand la sélection change, même clavier ouvert');
  assert.ok(/if \(qtId !== el\.id\) \{ qtx\.value = el\.txt; qtId = el\.id; fitQt\(\); return; \}/.test(src), 'la frappe ne s’écrit jamais sur un autre élément');
  assert.ok(/data-ktxt data-eid="/.test(src) && /getEl\(t\.getAttribute\('data-eid'\)\)/.test(src), 'le champ Texte du panneau écrit dans son propre élément');
});

test('v65 : plein écran de l’espace de travail, zoom jusqu’à 800 %, préréglages, Ctrl + molette, toucher précis', () => {
  assert.ok(/function setFull\(on\)/.test(src) && /data-bar="zlab"/.test(src) && /ib\('full', 'full', 'b_full'\)/.test(src));
  assert.ok(/ZMAX = 8, ZPRE = \[1, 1\.5, 2, 3, 4, 6, 8\]/.test(src) && !/clamp\(zoom [*/] 1\.3, 1, 6\)/.test(src));
  assert.ok(/visualViewport/.test(src) && /ds-full/.test(src) && /addEventListener\('wheel'/.test(src));
  assert.ok(/var pads = \[3 \* kk\(\), 14 \* kk\(\)\]/.test(src), 'toucher en deux passes');
  ['b_full', 'b_zpre', 'm_full_on', 'm_full_off'].forEach((k) => assert.ok(T.DICT[k] && T.DICT[k].length === 8, 'libellé manquant : ' + k));
});
