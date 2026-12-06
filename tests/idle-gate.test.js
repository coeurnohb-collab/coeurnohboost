// Chargement échelonné des modules (vitesse sur téléphone) : le « portier » de menu-pro.js et la liste de stability.js.
// Le portier est extrait du fichier réel (entre /*idle-gate:start*/ et /*idle-gate:end*/) et exécuté avec un faux navigateur
// dont on commande le temps : rien n'est simulé dans le code testé.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const menu = read('menu-pro.js');
const GATE = menu.slice(menu.indexOf('/*idle-gate:start*/'), menu.indexOf('/*idle-gate:end*/'));

function env(opts) {
  opts = opts || {};
  let now = 0, seq = 0;
  const timers = new Map(), idle = [];
  const docL = {}, winL = {};
  const add = (box) => (e, f) => { (box[e] = box[e] || []).push(f); };
  const del = (box) => (e, f) => { box[e] = (box[e] || []).filter((x) => x !== f); };
  const document = { hidden: !!opts.hidden, readyState: opts.readyState || 'loading', addEventListener: add(docL), removeEventListener: del(docL) };
  const w = {
    addEventListener: add(winL),
    setTimeout: (f, ms) => { const id = ++seq; timers.set(id, { f, at: now + (ms || 0) }); return id; },
    clearTimeout: (id) => { timers.delete(id); }
  };
  if (opts.idle !== false) w.requestIdleCallback = (f) => { idle.push(f); return idle.length; };
  const sandbox = {
    root: w, document,
    navigator: { connection: opts.connection },
    location: { search: opts.search || '', hash: opts.hash || '' },
    setTimeout: w.setTimeout, clearTimeout: w.clearTimeout
  };
  vm.createContext(sandbox);
  vm.runInContext(GATE, sandbox);
  return {
    gate: w.__cnIdleGate, doc: document, w,
    advance(ms) { const end = now + ms; for (;;) { let best = null; timers.forEach((t, id) => { if (t.at <= end && (!best || t.at < best.t.at)) best = { id, t }; }); if (!best) break; now = best.t.at; timers.delete(best.id); best.t.f(); } now = end; },
    flushIdle() { const l = idle.splice(0); l.forEach((f) => f()); return l.length; },
    emit(target, ev) { (target === 'doc' ? docL : winL)[ev] && (target === 'doc' ? docL : winL)[ev].slice().forEach((f) => f({ type: ev })); },
    listeners(ev) { return (docL[ev] || []).length; }
  };
}
const tasks = (e, n, log) => { for (let i = 0; i < n; i++) e.gate(() => log.push(i)); };

test('portier : rien ne se charge avant que la page soit prête ou que la personne touche l’écran', () => {
  const e = env(); const log = [];
  tasks(e, 10, log);
  assert.deepStrictEqual(log, []);
  e.advance(5000);
  assert.deepStrictEqual(log, [], 'sans événement « load », on attend (plafond à 8 s)');
  assert.strictEqual(e.gate.state().queued, 10);
});

test('portier : après le chargement de la page (+0,9 s), les modules partent 4 par 4, dans l’ordre', () => {
  const e = env(); const log = [];
  tasks(e, 10, log);
  e.emit('win', 'load');
  e.advance(800); assert.deepStrictEqual(log, []);
  e.advance(100); assert.deepStrictEqual(log, [0, 1, 2, 3], 'premier groupe de 4');
  assert.strictEqual(e.flushIdle(), 1); assert.deepStrictEqual(log, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.strictEqual(e.flushIdle(), 1); assert.deepStrictEqual(log, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.strictEqual(e.flushIdle(), 0, 'plus rien à planifier');
  assert.strictEqual(e.listeners('pointerdown'), 0, 'les écouteurs sont retirés');
  assert.strictEqual(e.gate.state().fired, true);
});

test('portier : page déjà chargée au moment de l’inscription, même délai de 0,9 s', () => {
  const e = env({ readyState: 'complete' }); const log = [];
  tasks(e, 2, log);
  e.advance(899); assert.deepStrictEqual(log, []);
  e.advance(2); assert.deepStrictEqual(log, [0, 1]);
});

test('portier : le premier geste (toucher, clavier, défilement) lance tout de suite le chargement, une seule fois', () => {
  ['pointerdown', 'touchstart', 'keydown', 'scroll', 'wheel'].forEach((ev) => {
    const e = env(); const log = [];
    tasks(e, 6, log);
    e.emit('doc', ev);
    assert.deepStrictEqual(log, [0, 1, 2, 3], ev);
    e.emit('doc', ev); e.emit('win', 'load'); e.advance(20000);
    assert.deepStrictEqual(log, [0, 1, 2, 3], 'un 2e geste ou la fin du délai ne relance rien');
    e.flushIdle(); assert.deepStrictEqual(log, [0, 1, 2, 3, 4, 5]);
  });
});

test('portier : plafond de 8 s même si l’événement « load » ne vient jamais', () => {
  const e = env(); const log = [];
  tasks(e, 3, log);
  e.advance(7999); assert.deepStrictEqual(log, []);
  e.advance(2); assert.deepStrictEqual(log, [0, 1, 2]);
});

test('portier : économie de données ou 2G : on attend un vrai geste, pas le défilement', () => {
  [{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }].forEach((connection) => {
    const e = env({ connection }); const log = [];
    tasks(e, 5, log);
    e.emit('win', 'load'); e.advance(10000);
    assert.deepStrictEqual(log, [], JSON.stringify(connection) + ' : rien sans geste');
    assert.strictEqual(e.listeners('scroll'), 0, 'le défilement ne compte pas');
    assert.strictEqual(e.listeners('pointerdown'), 1);
    e.emit('doc', 'scroll'); assert.deepStrictEqual(log, []);
    e.emit('doc', 'pointerdown'); assert.deepStrictEqual(log, [0, 1, 2, 3]);
  });
  // sans geste : 25 s au plus
  const e = env({ connection: { saveData: true } }); const log = [];
  tasks(e, 2, log); e.emit('win', 'load');
  e.advance(24900); assert.deepStrictEqual(log, []);
  e.advance(200); assert.deepStrictEqual(log, [0, 1]);
});

test('portier : une 4G ou une connexion inconnue est traitée normalement', () => {
  [{ effectiveType: '4g', saveData: false }, { effectiveType: '3g' }, undefined].forEach((connection) => {
    const e = env({ connection }); const log = [];
    tasks(e, 1, log); e.emit('win', 'load'); e.advance(1000);
    assert.deepStrictEqual(log, [0], JSON.stringify(connection));
  });
});

test('portier : lien profond (?open=, ?profile=, ?livre=, #…) : tout est chargé tout de suite, comme avant', () => {
  ['?open=messages', '?profile=abc', '?livre=xyz', '?openTab=orders', '?loc=link&t=1', '?go=shop:1', '#panier', '?utm_source=a&open=x'].forEach((q) => {
    const e = env(q[0] === '#' ? { hash: q } : { search: q }); const log = [];
    tasks(e, 6, log);
    assert.deepStrictEqual(log, [0, 1, 2, 3, 4, 5], q);
    e.gate(() => log.push('tard')); assert.strictEqual(log[6], 'tard', 'les suivants partent aussitôt');
  });
});

test('portier : les liens de suivi (utm_*, fbclid, gclid, ref) ne comptent pas comme lien profond', () => {
  ['?utm_source=mini-site', '?utm_source=a&utm_medium=b', '?fbclid=AbC123', '?gclid=zz9', '?ref=amie', '?utm_source=a&fbclid=b', '#'].forEach((q) => {
    const e = env(q[0] === '#' ? { hash: q } : { search: q }); const log = [];
    tasks(e, 2, log);
    assert.deepStrictEqual(log, [], q);
  });
});

test('portier : onglet caché, on attend qu’il redevienne visible (pas de données gaspillées en arrière-plan)', () => {
  const e = env({ hidden: true }); const log = [];
  tasks(e, 2, log); e.emit('win', 'load'); e.advance(20000);
  assert.deepStrictEqual(log, []);
  e.doc.hidden = false; e.emit('doc', 'visibilitychange');
  assert.deepStrictEqual(log, [0, 1]);
});

test('portier : un module qui plante n’empêche pas les autres', () => {
  const e = env(); const log = [];
  e.gate(() => log.push('a')); e.gate(() => { throw new Error('boum'); }); e.gate(() => log.push('c'));
  e.emit('doc', 'pointerdown');
  assert.deepStrictEqual(log, ['a', 'c']);
});

test('portier : inscription après le départ = planifiée au repos ; paramètre invalide ignoré', () => {
  const e = env(); const log = [];
  e.gate(() => log.push(1)); e.emit('doc', 'pointerdown');
  e.gate(() => log.push(2)); e.gate('pas une fonction'); e.gate(null);
  assert.deepStrictEqual(log, [1]);
  e.flushIdle(); assert.deepStrictEqual(log, [1, 2]);
});

test('portier : sans requestIdleCallback (vieux navigateur), repli sur un minuteur de 0,25 s', () => {
  const e = env({ idle: false }); const log = [];
  tasks(e, 6, log); e.emit('doc', 'touchstart');
  assert.deepStrictEqual(log, [0, 1, 2, 3]);
  e.advance(260); assert.deepStrictEqual(log, [0, 1, 2, 3, 4, 5]);
});

test('liste des modules : accueil tout de suite, le reste derrière le portier, aucun doublon de repère', () => {
  const st = read('stability.js');
  const early = st.match(/var EARLY = (\[\[.*?\]\]);/)[1];
  const later = st.match(/var LATER = (\[\[.*?\]\]);/)[1];
  const E = vm.runInNewContext(early), L = vm.runInNewContext(later);
  assert.strictEqual(JSON.stringify(E.map((x) => x[1].split('?')[0])), JSON.stringify(['ui-harmony.js', 'a11y-pro.js', 'pull-refresh.js', 'admin-icons.js', 'billboard.js']));
  assert.strictEqual(L.length, 25);
  const marks = E.concat(L).map((x) => x[0]);
  assert.strictEqual(new Set(marks).size, marks.length, 'un repère identique pour deux modules en empêche un de se charger');
  // repères aussi différents de ceux que menu-pro.js pose lui-même (auth-guard, login-pro, messagerie)
  ['data-cn-ag', 'data-cn-ds'].forEach((m) => assert.ok(!marks.includes(m), m));
  assert.ok(L.some((x) => x[1] === 'location-pro.js' && x[0] === 'data-cn-lq'), 'location-pro.js a son propre repère (il ne se chargeait jamais : même repère que login-pro.js)');
  assert.ok(!E.concat(L).some((x) => x[0] === 'data-cn-lp'), 'data-cn-lp appartient à login-pro.js (menu-pro.js)');
  E.concat(L).forEach((x) => assert.ok(fs.existsSync(path.join(root, x[1].split('?')[0])), x[1] + ' existe'));
  assert.match(st, /var later = function \(f\) \{ if \(typeof window\.__cnIdleGate === 'function'\)/);
  assert.match(st, /LATER\.forEach\(function \(x\) \{ later\(function \(\) \{ addMod\(x\); \}\); \}\);/);
  assert.match(st, /EARLY\.forEach\(addMod\);/);
});

test('menu-pro.js : la connexion sûre (auth-guard) reste immédiate ; login-pro et la messagerie passent par le portier', () => {
  assert.match(menu, /loadHelper\('auth-guard\.js\?v=\d+', 'data-cn-ag'\);/);
  assert.match(menu, /later\(function \(\) \{ loadHelper\('login-pro\.js\?v=\d+', 'data-cn-lp'\); \}\);/);
  assert.match(menu, /later\(function \(\) \{ loadHelper\('messaging-pro\.js\?v=\d+', 'data-cn-ms'\); \}\);/);
  assert.match(menu, /function later\(fn\) \{ if \(typeof root\.__cnIdleGate === 'function'\) root\.__cnIdleGate\(fn\); else fn\(\); \}/);
});

test('aucun module chargé plus tard ne dépend de l’événement « load » de la page (sinon il ne démarrerait jamais)', () => {
  const st = read('stability.js');
  const files = vm.runInNewContext(st.match(/var LATER = (\[\[.*?\]\]);/)[1]).map((x) => x[1].split('?')[0]).concat(['login-pro.js', 'messaging-pro.js']);
  files.forEach((f) => {
    const src = read(f);
    assert.ok(!/window\.addEventListener\(['"]load['"]|window\.onload|addEventListener\(['"]readystatechange['"]/.test(src), f + ' : dépend de « load »');
    // DOMContentLoaded : toujours précédé d'un test sur readyState (sinon le module raterait l'événement)
    if (/addEventListener\(['"]DOMContentLoaded['"]/.test(src)) assert.ok(/readyState|document\.body\)/.test(src), f + ' : DOMContentLoaded sans test readyState');
  });
});
