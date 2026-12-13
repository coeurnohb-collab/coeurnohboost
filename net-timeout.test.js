// api/_lib/net.js : les appels sortants ont un délai maximum (une panne d'un service externe ne bloque plus la fonction).
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const net = require('../api/_lib/net');

test('fetchTimeout : coupe un service qui ne répond pas, et isTimeout le reconnaît', async () => {
  const srv = http.createServer(() => { /* ne répond jamais */ });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const t0 = Date.now();
  let err = null;
  try { await net.fetchTimeout(url, {}, 300); } catch (e) { err = e; }
  srv.closeAllConnections && srv.closeAllConnections();
  srv.close();
  assert.ok(err, 'doit échouer');
  assert.ok(net.isTimeout(err), 'reconnu comme un délai dépassé');
  assert.ok(Date.now() - t0 < 3000, 'coupé rapidement');
});

test('fetchTimeout : une réponse normale passe', async () => {
  const srv = http.createServer((q, s) => { s.setHeader('content-type', 'application/json'); s.end('{"ok":true}'); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const r = await net.fetchTimeout('http://127.0.0.1:' + srv.address().port + '/', {}, 2000);
  assert.strictEqual((await r.json()).ok, true);
  assert.strictEqual(net.isTimeout(new Error('autre')), false);
  srv.close();
});
