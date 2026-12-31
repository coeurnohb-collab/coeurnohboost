// Faux Firestore en mémoire pour les tests (sans réseau) : documents, requêtes simples, transactions atomiques.
// Comportements volontairement identiques à Firestore sur les points qui comptent pour l'argent :
// - set(..., {merge:true}) fusionne les sous-objets champ par champ (une clé absente n'est PAS supprimée) ;
// - une transaction lit d'abord, écrit ensuite ; les écritures ne s'appliquent qu'à la fin et rien n'est appliqué si elle échoue.
'use strict';

const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
function deepMerge(base, patch) {
  const out = Object.assign({}, base);
  Object.keys(patch).forEach((k) => { out[k] = isObj(patch[k]) && isObj(out[k]) ? deepMerge(out[k], patch[k]) : clone(patch[k]); });
  return out;
}

function createFakeFirestore() {
  const store = {};
  let auto = 0;
  const col = (n) => (store[n] = store[n] || {});
  const failures = { updateOn: null };   // { col, id } : fait échouer update() sur ce document (test du remboursement en panne)

  function snapOf(c, id, ref) { const d = col(c)[id]; return { id, exists: d !== undefined, ref, data: () => clone(d) }; }
  function docRef(c, id) {
    const ref = {
      id, path: c + '/' + id, _col: c,
      async get() { return snapOf(c, id, ref); },
      async set(d, o) { col(c)[id] = o && o.merge && col(c)[id] ? deepMerge(col(c)[id], d) : clone(d); },
      async update(d) {
        if (failures.updateOn && failures.updateOn.col === c && failures.updateOn.id === id) throw new Error('écriture refusée (test)');
        if (col(c)[id] === undefined) throw new Error('NOT_FOUND ' + c + '/' + id);
        col(c)[id] = Object.assign({}, col(c)[id], clone(d));
      },
      async delete() { delete col(c)[id]; }
    };
    return ref;
  }
  function query(c, filters, order, lim) {
    const q = {
      where(f, op, v) { return query(c, filters.concat([[f, op, v]]), order, lim); },
      orderBy(f, d) { return query(c, filters, [f, d || 'asc'], lim); },
      limit(n) { return query(c, filters, order, n); },
      async get() {
        let ids = Object.keys(col(c)).filter((id) => filters.every(([f, op, v]) => {
          const x = col(c)[id][f]; if (x === undefined) return false;
          if (op === '==') return x === v; if (op === '<') return String(x) < String(v); if (op === '<=') return String(x) <= String(v);
          if (op === '>') return String(x) > String(v); if (op === '>=') return String(x) >= String(v); return false;
        }));
        if (order) ids.sort((a, b) => String(col(c)[a][order[0]]).localeCompare(String(col(c)[b][order[0]])) * (order[1] === 'desc' ? -1 : 1));
        if (lim) ids = ids.slice(0, lim);
        const docs = ids.map((id) => snapOf(c, id, docRef(c, id)));
        return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) };
      }
    };
    return q;
  }
  const db = {
    _store: store, _failures: failures,
    collection(c) {
      const base = query(c, [], null, null);
      return Object.assign(base, { doc: (id) => docRef(c, id || 'auto' + (++auto)), async add(d) { const id = 'auto' + (++auto); col(c)[id] = clone(d); return docRef(c, id); } });
    },
    // Firestore refait tourner la transaction perdante quand deux transactions touchent les mêmes documents en même temps :
    // ici, on les exécute simplement l'une après l'autre (même résultat observable : la 2e voit les écritures de la 1re).
    runTransaction(fn) {
      const run = txChain.then(() => runOne(fn));
      txChain = run.catch(() => {});
      return run;
    }
  };
  let txChain = Promise.resolve();
  async function runOne(fn) {
    const writes = [];
    const tx = {
      async get(ref) { return ref.get(); },
      set(ref, d, o) { writes.push(() => ref.set(d, o)); return tx; },
      update(ref, d) { writes.push(() => ref.update(d)); return tx; },
      delete(ref) { writes.push(() => ref.delete()); return tx; }
    };
    const result = await fn(tx);
    // application atomique : on mémorise l'état avant, on restaure si une écriture échoue
    const before = clone(store);
    try { for (const w of writes) await w(); } catch (e) { Object.keys(store).forEach((k) => delete store[k]); Object.assign(store, before); throw e; }
    return result;
  }
  return db;
}

module.exports = { createFakeFirestore };
