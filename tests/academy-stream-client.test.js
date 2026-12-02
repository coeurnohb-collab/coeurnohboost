// Réception de la réponse en direct côté téléphone (academy-hub.js et academy-learn.js) : lignes NDJSON coupées n'importe où,
// accents coupés en deux, réponse JSON classique (ancien serveur), erreurs, coupure réseau. Le vrai code est extrait des fichiers.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

function extract(file) {
  const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const start = src.indexOf('async function callStream(');
  assert.ok(start > 0, 'callStream introuvable dans ' + file);
  let i = src.indexOf('{', src.indexOf(')', start)), depth = 0, end = -1;
  for (let k = i; k < src.length; k++) {
    const c = src[k];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
  }
  assert.ok(end > 0);
  return src.slice(start, end);
}

function build(file, deps) {
  const code = extract(file);
  const tx = (k) => ({ fail: 'ÉCHEC', slow: 'LENT' }[k] || k);
  const fn = new Function('auth', 'fetch', 'tx', 'AbortController', 'TextDecoder', 'setTimeout', 'clearTimeout', code + '\nreturn callStream;');
  return fn(deps.auth, deps.fetch, tx, AbortController, TextDecoder, setTimeout, clearTimeout);
}

function streamResponse(chunks, type) {
  let i = 0;
  return {
    headers: { get: (k) => (/content-type/i.test(k) ? (type || 'application/x-ndjson; charset=utf-8') : null) },
    body: { getReader: () => ({ read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true }) }) },
    json: async () => { throw new Error('ne doit pas être lu'); }
  };
}
function jsonResponse(obj) {
  return { headers: { get: () => 'application/json' }, body: null, json: async () => obj };
}
const enc = (s) => Buffer.from(s, 'utf8');
const user = { currentUser: { getIdToken: async () => 'TOKEN' } };

['academy-hub.js', 'academy-learn.js'].forEach((file) => {
  test(file + ' : lignes coupées en plein milieu et accent coupé en deux octets → texte exact', async () => {
    const sent = [];
    const all = enc(JSON.stringify({ t: 'd', x: 'Une aiguille é' }) + '\n' + JSON.stringify({ t: 'd', x: 'fine…' }) + '\n' + JSON.stringify({ t: 'end', success: true, reply: 'Une aiguille éfine…' }) + '\n');
    // coupe au milieu du « é » (2 octets) et au milieu d'une ligne
    const cut = all.indexOf(0xC3) + 1;
    const chunks = [all.subarray(0, cut), all.subarray(cut, cut + 7), all.subarray(cut + 7)];
    let body;
    const cs = build(file, { auth: user, fetch: async (url, init) => { body = JSON.parse(init.body); return streamResponse(chunks); } });
    const r = await cs('academy_study', { op: 'course_tutor', message: 'Salut' }, (d) => sent.push(d));
    assert.deepStrictEqual(sent, ['Une aiguille é', 'fine…']);
    assert.strictEqual(sent.join(''), r.reply);
    assert.strictEqual(body.stream, true); assert.strictEqual(body.idToken, 'TOKEN'); assert.strictEqual(body.action, 'academy_study'); assert.strictEqual(body.op, 'course_tutor');
  });

  test(file + ' : dernière ligne sans retour à la ligne, lignes vides et lignes cassées ignorées', async () => {
    const sent = [];
    const text = '\n{"t":"d","x":"A"}\nPAS DU JSON\n{"t":"d","x":"B"}\n{"t":"end","success":true,"reply":"AB"}';
    const cs = build(file, { auth: user, fetch: async () => streamResponse([enc(text)]) });
    const r = await cs('academy_study', {}, (d) => sent.push(d));
    assert.deepStrictEqual(sent, ['A', 'B']); assert.strictEqual(r.reply, 'AB');
  });

  test(file + ' : serveur ancien ou réseau qui regroupe tout (JSON classique) → réponse complète, sans erreur', async () => {
    const sent = [];
    const cs = build(file, { auth: user, fetch: async () => jsonResponse({ success: true, reply: 'Réponse complète' }) });
    const r = await cs('academy_study', {}, (d) => sent.push(d));
    assert.strictEqual(r.reply, 'Réponse complète'); assert.deepStrictEqual(sent, []);
  });

  test(file + ' : navigateur sans lecture en flux → on lit la réponse complète', async () => {
    const res = jsonResponse({ success: true, reply: 'OK' }); res.headers = { get: () => 'application/x-ndjson' };
    const cs = build(file, { auth: user, fetch: async () => res });
    assert.strictEqual((await cs('academy_study', {})).reply, 'OK');
  });

  test(file + ' : erreur du serveur (ligne « end » en échec, JSON en échec, corps vide) → message clair', async () => {
    const mk = (resp) => build(file, { auth: user, fetch: async () => resp });
    await assert.rejects(() => mk(streamResponse([enc('{"t":"end","success":false,"error":"Inscris-toi d’abord."}\n')]))('a', {}), /Inscris-toi/);
    await assert.rejects(() => mk(jsonResponse({ success: false, error: 'Trop de demandes' }))('a', {}), /Trop de demandes/);
    await assert.rejects(() => mk({ headers: { get: () => 'application/json' }, body: null, json: async () => { throw new Error('vide'); } })('a', {}), /ÉCHEC/);
    await assert.rejects(() => mk(jsonResponse({ success: false }))('a', {}), /ÉCHEC/);
  });

  test(file + ' : connexion coupée avant la ligne « end » → échec (jamais un faux succès)', async () => {
    const sent = [];
    const cs = build(file, { auth: user, fetch: async () => streamResponse([enc('{"t":"d","x":"Début"}\n')]) });
    await assert.rejects(() => cs('academy_study', {}, (d) => sent.push(d)), /ÉCHEC/);
    assert.deepStrictEqual(sent, ['Début']);
  });

  test(file + ' : pas connecté → « login » sans appel réseau ; délai dépassé → message', async () => {
    let calls = 0;
    const off = build(file, { auth: { currentUser: null }, fetch: async () => { calls++; return jsonResponse({}); } });
    await assert.rejects(() => off('a', {}), /login/);
    assert.strictEqual(calls, 0);
    const slow = build(file, { auth: user, fetch: async () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); } });
    await assert.rejects(() => slow('a', {}), file === 'academy-hub.js' ? /LENT/ : /ÉCHEC/);
    const net = build(file, { auth: user, fetch: async () => { throw new Error('Failed to fetch'); } });
    await assert.rejects(() => net('a', {}), /Failed to fetch/);
  });
});
