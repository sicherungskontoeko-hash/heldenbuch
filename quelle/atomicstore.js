/* Atomarer Charakter-/Hausregelspeicher. Ein Read-Modify-Write findet vollständig in
   EINER IndexedDB readwrite-Transaktion statt. Alte localStorage-Daten werden nur
   beim erstmaligen Anlegen übernommen. Keine stille Rückkehr zu last-writer-wins. */
function atomicClone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}
function atomicEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function atomicMergeRecord(base, mine, theirs) {
  if (atomicEqual(mine, theirs) || atomicEqual(base, theirs)) return { v: mine, clash: false };
  if (atomicEqual(base, mine)) return { v: theirs, clash: false };
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (obj(base) && obj(mine) && obj(theirs)) {
    const v = {};
    let clash = false;
    for (const k of new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)])) {
      if (['__proto__', 'constructor', 'prototype'].includes(k)) continue;
      const r = atomicMergeRecord(base[k], mine[k], theirs[k]);
      if (r.v !== undefined) v[k] = r.v;
      clash = clash || r.clash;
    }
    return { v, clash };
  }
  // Deletion vs. change: preserve the surviving record and record the conflict.
  return { v: mine === undefined ? theirs : mine, clash: true };
}
function atomicIntentValid(intent) {
  if (
    !intent ||
    typeof intent.id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,80}$/.test(intent.id) ||
    !Array.isArray(intent.patches) ||
    intent.patches.length > 20000 ||
    typeof intent.curChanged !== 'boolean'
  )
    throw Error('Ungültige Schreibabsicht');
  const seen = new Set();
  for (const p of intent.patches) {
    if (
      !p ||
      !['chars', 'hb'].includes(p.kind) ||
      typeof p.id !== 'string' ||
      !/^[A-Za-z0-9_-]{1,80}$/.test(p.id) ||
      ['__proto__', 'constructor', 'prototype'].includes(p.id) ||
      seen.has(p.kind + ':' + p.id)
    )
      throw Error('Ungültiger Speicherschlüssel');
    seen.add(p.kind + ':' + p.id);
  }
  return intent;
}
function atomicApply(state, intent) {
  atomicIntentValid(intent);
  const out = atomicClone(state || { v: 2, chars: {}, hb: {}, cur: null });
  const conflicts = [];
  for (const p of intent.patches) {
    const map = out[p.kind];
    if (!map || ['__proto__', 'constructor', 'prototype'].includes(p.id)) throw Error('Ungültiger Speicherschlüssel');
    const theirs = Object.hasOwn(map, p.id) ? map[p.id] : undefined,
      r = atomicMergeRecord(p.base, p.mine, theirs);
    if (r.clash) {
      conflicts.push({ kind: p.kind, id: p.id, base: p.base, mine: p.mine, theirs });
      // Make the competing record visible and exportable, not just a hidden log.
      if (intent.id !== 'refresh' && theirs && typeof theirs === 'object' && p.mine !== undefined) {
        let copyId =
          (p.kind === 'chars' ? 'c' : 'h') +
          '_conflict_' +
          intent.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 32) +
          '_' +
          conflicts.length;
        while (Object.hasOwn(map, copyId)) copyId += 'x';
        map[copyId] = {
          ...atomicClone(theirs),
          id: copyId,
          name: String(theirs.name || 'Eintrag').slice(0, 42) + ' (anderer Tab)'
        };
      }
    }
    if (r.v === undefined) delete map[p.id];
    else map[p.id] = r.v;
  }
  if (intent.curChanged) out.cur = intent.cur ?? null;
  return { state: out, conflicts };
}
function atomicIntent(base, mine, keys, id) {
  const patches = [];
  for (const [kind, prefix] of [
    ['chars', 'c_'],
    ['hb', 'h_']
  ])
    for (const k of new Set([...Object.keys(base?.[kind] || {}), ...Object.keys(mine[kind] || {})])) {
      if (keys && !keys.includes(prefix + k)) continue;
      const b = base?.[kind]?.[k],
        m = mine[kind]?.[k];
      if (!atomicEqual(b, m)) patches.push({ kind, id: k, base: atomicClone(b), mine: atomicClone(m) });
    }
  return { id, patches, curChanged: base?.cur !== mine.cur, cur: mine.cur };
}
function atomicOpen(factory, legacy, normalize) {
  return new Promise((resolve, reject) => {
    const req = factory.open('fablecrown-local', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('data');
      db.createObjectStore('applied');
      db.createObjectStore('conflicts');
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('Datenbank durch anderes Fenster blockiert'));
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      const tx = db.transaction('data', 'readwrite'),
        s = tx.objectStore('data'),
        r = s.get('main');
      let value;
      r.onsuccess = () => {
        try {
          const prior = r.result;
          value =
            prior === undefined
              ? (typeof legacy === 'function' ? legacy() : legacy) || { v: 2, chars: {}, hb: {}, cur: null }
              : prior;
          if (normalize) value = normalize(value);
          if (prior === undefined || !atomicEqual(prior, value)) s.put(value, 'main');
        } catch (e) {
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve({ db, state: value });
      tx.onabort = () => {
        db.close();
        reject(tx.error || Error('Migration abgebrochen'));
      };
    };
  });
}
function atomicRead(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('data', 'readonly'),
      r = tx.objectStore('data').get('main');
    tx.oncomplete = () => resolve(r.result);
    tx.onabort = () => reject(tx.error || Error('Lesen abgebrochen'));
  });
}
function atomicCommit(db, intent, normalize) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['data', 'applied', 'conflicts'], 'readwrite'),
      data = tx.objectStore('data'),
      applied = tx.objectStore('applied'),
      r = data.get('main'),
      seen = applied.get(intent.id);
    let result,
      handled = false;
    const work = () => {
      if (handled || r.readyState !== 'done' || seen.readyState !== 'done') return;
      handled = true;
      try {
        if (seen.result) {
          result = { state: r.result, conflicts: [], duplicate: true };
          return;
        }
        result = atomicApply(r.result, intent);
        if (normalize) result.state = normalize(result.state);
        result.state.atomicRevision = (r.result?.atomicRevision || 0) + 1;
        data.put(result.state, 'main');
        if (result.conflicts.length) tx.objectStore('conflicts').put(result.conflicts, intent.id);
        applied.put(true, intent.id);
      } catch (e) {
        tx.abort();
      }
    };
    r.onsuccess = seen.onsuccess = work;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || Error('Speichertransaktion abgebrochen'));
  });
}
