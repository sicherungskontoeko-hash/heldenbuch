/* ==== Abenteuerverfolgung: Chronik der Spielleitung und Ansagen der Spieler ====
   Chronik: schreibt auf dem Gerät der Spielleitung automatisch mit, was passiert (Szenen, Handouts, Kämpfe, Beute,
   Entscheidungen, Rasten, Helden am Boden, Stufenaufstiege, erledigte Ansagen) – je Abenteuer bzw. Tisch, atomar in IndexedDB; „hb_chronik“ ist nur die Altdatenquelle.
   Ansagen: Spieler schreiben oder diktieren (Tastatur-Mikrofon) „Was tust du?“; das geht über ihr Tisch-Dokument (Feld ans) an die Spielleitung.
   Erledigte Ansagen markiert die Spielleitung (Meta ansSeen), die Spieler sehen „✓ gesehen“. Beides fliesst in die Claude-Lage. */
const CHR_KEY = 'hb_chronik',
  CHR_MAX = 400;
const CHR_ICON = {
  abend: '📅',
  szene: '📖',
  handout: '📜',
  kampf: '⚔',
  kende: '🏁',
  beute: '💰',
  wahl: '⚖',
  rast: '☾',
  ansage: '💬',
  notiz: '✎',
  stufe: '⬆',
  boden: '✚',
  tod: '✝',
  person: '☺',
  ort: '⌂',
  auftrag: '❖'
};
let chrUnreadable = false;
const CHR_OUT = 'hb_chr_pending:';
const chrBadBook = (key) => key in Object.prototype || key === 'prototype';
const chrBases = new WeakMap(),
  chrClone = (d) => JSON.parse(JSON.stringify(d)),
  chrEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let chrCache = null,
  chrDB = null,
  chrQueue = Promise.resolve(),
  chrBusy = 0,
  chrFailed = false,
  chrBrokenPending = false,
  chrChannel = null,
  chrSeq = 0,
  chrStamp = 0,
  chrEpoch = 0;
function chrParse(raw) {
  const d = raw === null ? {} : JSON.parse(raw);
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error('Ungültiger Chronikspeicher');
  for (const [key, L] of Object.entries(d)) {
    if (chrBadBook(key) || !Array.isArray(L)) throw Error('Ungültiges Chronikbuch');
    const seen = new Set();
    for (const e of L) {
      if (!e || typeof e.id !== 'string' || !e.id || seen.has(e.id) || !Number.isFinite(e.t) || typeof e.x !== 'string')
        throw Error('Ungültiger Chronikeintrag');
      seen.add(e.id);
    }
  }
  return d;
}
function chrNative() {
  return typeof atomicRequired !== 'undefined' && atomicRequired;
}
function chrReadStrict(raw) {
  if (arguments.length) return chrParse(raw);
  if (!chrNative()) return chrParse(localStorage.getItem(CHR_KEY));
  if (!chrCache) throw Error('Chronikdatenbank nicht bereit');
  return chrClone(chrCache);
}
function chrDb() {
  try {
    const d = chrReadStrict();
    chrBases.set(d, chrClone(d));
    chrUnreadable = false;
    return d;
  } catch (e) {
    if (!chrUnreadable && typeof bannerToast === 'function')
      bannerToast(
        'Chronik nicht lesbar',
        'Originaldaten bleiben unverändert. Über «Alles sichern» lassen sich beschädigte Rohdaten retten.'
      );
    chrUnreadable = true;
    return {};
  }
}
function chrIntent(base, mine, id) {
  const patches = [];
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    const a = new Map((base[key] || []).map((e) => [e.id, e])),
      b = new Map((mine[key] || []).map((e) => [e.id, e]));
    for (const k of new Set([...a.keys(), ...b.keys()]))
      if (!chrEqual(a.get(k), b.get(k))) patches.push({ book: key, id: k, base: a.get(k), mine: b.get(k) });
  }
  return { id, patches };
}
function chrIntentValid(x) {
  if (
    !x ||
    typeof x.id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,80}$/.test(x.id) ||
    !Array.isArray(x.patches) ||
    x.patches.length > 20000
  )
    throw Error('Ungültige Chronikbuchung');
  const seen = new Set();
  for (const p of x.patches) {
    if (!p || typeof p.book !== 'string' || !p.book || chrBadBook(p.book) || typeof p.id !== 'string' || !p.id)
      throw Error('Ungültige Chronikbuchung');
    const k = JSON.stringify([p.book, p.id]);
    if (seen.has(k) || (p.base === undefined && p.mine === undefined)) throw Error('Doppelte Chronikbuchung');
    seen.add(k);
    for (const e of [p.base, p.mine])
      if (e !== undefined) {
        if (e.id !== p.id) throw Error('Chronik-ID stimmt nicht');
        chrParse(JSON.stringify({ [p.book]: [e] }));
      }
  }
  return x;
}
function chrApply(state, intent) {
  chrIntentValid(intent);
  const d = chrClone(state),
    conflicts = [];
  for (const p of intent.patches) {
    const L = d[p.book] || (d[p.book] = []),
      i = L.findIndex((e) => e.id === p.id),
      old = L[i];
    if (chrEqual(old, p.mine)) continue;
    if (chrEqual(old, p.base)) {
      if (p.mine === undefined) {
        if (i >= 0) L.splice(i, 1);
      } else if (i >= 0) L[i] = chrClone(p.mine);
      else L.push(chrClone(p.mine));
      continue;
    }
    // A concurrent edit or deletion is not silently overwritten. Keep the
    // competing value as a separate, stable entry (deletion vs edit keeps edit).
    conflicts.push({ book: p.book, id: p.id });
    if (p.mine !== undefined) {
      let id = 'chr_conflict_' + intent.id + '_' + conflicts.length;
      while (L.some((e) => e.id === id && !chrEqual(e, { ...p.mine, id }))) id += 'x';
      if (!L.some((e) => e.id === id)) L.push({ ...chrClone(p.mine), id });
    }
  }
  for (const L of Object.values(d))
    L.sort(
      (a, b) =>
        a.t - b.t || (a.k === 'abend' ? -1 : 0) - (b.k === 'abend' ? -1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );
  return { books: d, conflicts };
}
// One readwrite transaction reads the authoritative chronicle, applies entry
// changes and records the intent ID. Crash/retry cannot apply an intent twice.
function chrTx(db, intent = null, init = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(intent ? ['data', 'applied'] : ['data'], intent || init ? 'readwrite' : 'readonly'),
      store = tx.objectStore('data'),
      r = store.get('chronik'),
      applied = intent ? tx.objectStore('applied') : null,
      seen = applied?.get('chr:' + intent.id);
    let result,
      done = false;
    const work = () => {
      if (done || r.readyState !== 'done' || (seen && seen.readyState !== 'done')) return;
      done = true;
      try {
        let books = r.result;
        if (books === undefined) {
          if (!init) throw Error('Chronik nicht migriert');
          books = chrParse(localStorage.getItem(CHR_KEY));
          store.put(books, 'chronik');
        } else books = chrParse(JSON.stringify(books));
        result = { books, conflicts: [] };
        if (intent && !seen.result) {
          result = chrApply(books, intent);
          store.put(result.books, 'chronik');
          applied.put(true, 'chr:' + intent.id);
        }
      } catch (e) {
        tx.abort();
      }
    };
    r.onsuccess = work;
    if (seen) seen.onsuccess = work;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || Error('Chroniktransaktion abgebrochen'));
  });
}
function chrPending() {
  const out = [];
  let broken = false;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(CHR_OUT)) continue;
    const raw = localStorage.getItem(k);
    if (raw === null) continue;
    try {
      const x = chrIntentValid(JSON.parse(raw));
      if (k !== CHR_OUT + x.id) throw Error('Kennung');
      out.push({ k, x });
    } catch (e) {
      broken = true;
    }
  }
  if (broken && !chrBrokenPending)
    bannerToast(
      'Chronikbuchung beschädigt',
      'Gültige Buchungen werden weiter verarbeitet. Beschädigte Rohdaten bleiben erhalten.'
    );
  chrBrokenPending = broken;
  return out.sort((a, b) => (a.x.at || 0) - (b.x.at || 0) || (a.x.seq || 0) - (b.x.seq || 0) || a.k.localeCompare(b.k));
}
function chrWarn() {
  chrFailed = true;
  if (typeof bannerToast === 'function')
    bannerToast(
      'Chronik nicht bestätigt',
      'Ausstehende Änderungen bleiben zur Wiederholung gespeichert. Bitte nicht löschen.'
    );
}
async function chrDrain() {
  for (const { k, x } of chrPending()) {
    const r = await chrTx(chrDB, x);
    if (r.conflicts.length)
      bannerToast('Chronik: gleichzeitige Änderungen', 'Konkurrierende Einträge bleiben erhalten.');
    localStorage.removeItem(k);
  }
  return (await chrTx(chrDB)).books;
}
function chrRefresh() {
  if (!chrDB || chrBusy || chrFailed) return;
  const epoch = ++chrEpoch;
  chrTx(chrDB)
    .then((r) => {
      if (epoch === chrEpoch && !chrBusy && !chrFailed) {
        chrCache = r.books;
        if (S.modal === 'chronik') chrRefreshRows(chrWhere().key);
      }
    })
    .catch(chrWarn);
}
async function chrAtomicStart(db) {
  if (!db) throw Error('Chronikdatenbank nicht verfügbar');
  const r = await chrTx(db, null, true);
  chrDB = db;
  chrCache = r.books;
  try {
    chrCache = await chrDrain();
  } catch (e) {
    chrWarn();
    try {
      chrCache = (await chrTx(db)).books;
    } catch (ignore) {}
  }
  if (typeof BroadcastChannel === 'function') {
    chrChannel = new BroadcastChannel('fablecrown-chronik');
    chrChannel.onmessage = chrRefresh;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') chrRefresh();
  });
}
function chrEnqueue() {
  chrEpoch++;
  chrBusy++;
  chrQueue = chrQueue.then(async () => {
    try {
      const books = await chrDrain();
      chrFailed = false;
      if (chrBusy === 1) chrCache = books;
      chrChannel?.postMessage('changed');
    } catch (e) {
      chrWarn();
    } finally {
      chrBusy--;
      if (!chrBusy && !chrFailed && S.modal === 'chronik') chrRefreshRows(chrWhere().key);
    }
  });
  return chrQueue;
}
async function chrFlush() {
  if (!chrNative()) return;
  if (!chrDB || !chrCache) throw Error('Chronikdatenbank nicht bereit');
  await chrEnqueue();
  if (chrFailed || chrBrokenPending) throw Error('Chronik nicht vollständig gespeichert');
}
function chrId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : typeof crypto !== 'undefined' && crypto.getRandomValues
      ? Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('')
      : uidX();
}
function chrSaveDb(d) {
  try {
    const mine = chrParse(JSON.stringify(d)),
      current = chrReadStrict(),
      base = chrBases.get(d) || current,
      id = chrId(),
      intent = chrIntent(base, mine, id);
    if (!intent.patches.length) return true;
    if (!chrNative()) {
      // Legacy about:blank fixture: merge by entry, no native transaction claim.
      const old = localStorage.getItem(CHR_KEY),
        next = chrApply(chrParse(old), intent).books,
        raw = JSON.stringify(next);
      localStorage.setItem(CHR_KEY, raw);
      if (localStorage.getItem(CHR_KEY) !== raw) throw Error('Speicherung nicht bestätigt');
      if (typeof vaultBookChanged === 'function') vaultBookChanged('j', old, next);
      return true;
    }
    if (!chrDB) throw Error('Chronikdatenbank nicht bereit');
    chrStamp = Math.max(Date.now(), chrStamp + 1);
    intent.at = chrStamp;
    intent.seq = ++chrSeq;
    const next = chrApply(current, intent).books,
      raw = JSON.stringify(intent),
      key = CHR_OUT + id;
    if (localStorage.getItem(key) !== null) throw Error('Chronikbuchung bereits vorhanden');
    localStorage.setItem(key, raw);
    if (localStorage.getItem(key) !== raw) throw Error('Chronikbuchung nicht bestätigt');
    chrCache = next;
    chrEnqueue();
    if (typeof vaultBookChanged === 'function') vaultBookChanged('j', JSON.stringify(current), next);
    return true;
  } catch (e) {
    if (typeof bannerToast === 'function')
      bannerToast(
        'Chronik nicht gespeichert',
        'Speicher beschädigt oder voll. Originaldaten bleiben erhalten; bitte Sicherung erstellen.'
      );
    return false;
  }
}
/* Wohin gehört ein Eintrag? Zum zuletzt geöffneten Abenteuer, sonst zum Tisch */
function chrWhere(activeOnly) {
  if (!activeOnly && S.kbKey && S.modal === 'chronik' && typeof kbKeyName === 'function')
    return { key: S.kbKey, name: kbKeyName(S.kbKey) };
  let a = '';
  try {
    a = typeof advDb === 'function' ? advDb().last : '';
  } catch (e) {}
  if (a && typeof advGet === 'function' && advGet(a)) return { key: 'adv:' + a, name: advGet(a).title };
  if (S.camp) return { key: 'tisch:' + S.camp, name: 'Tisch ' + S.camp };
  return { key: 'frei', name: 'Ohne Abenteuer' };
}
function chrList(key) {
  const d = chrDb();
  return Array.isArray(d[key || chrWhere().key]) ? d[key || chrWhere().key] : [];
}
const chrMine = () =>
  !S.camp || (typeof isDM === 'function' && isDM()); /* nur die Spielleitung (oder ohne Tisch) schreibt mit */
function chrAdd(k, x, force, bookKey, entryId, entryTime) {
  if (!x || (!force && !chrMine())) return;
  const w = bookKey ? { key: bookKey } : chrWhere(!force);
  const d = chrDb();
  const L = Array.isArray(d[w.key]) ? d[w.key] : [];
  const now = Date.now();
  if (entryId) {
    const previous = Object.values(d)
      .flat()
      .find((e) => e.id === entryId);
    if (previous) return previous.k === k && previous.x === String(x).slice(0, 400);
  }
  const last = L[L.length - 1];
  if (!entryId && k !== 'notiz' && last && last.k === k && last.x === x && now - last.t < 15 * 60000)
    return; /* doppelt */
  if (k === 'szene') {
    const ls = [...L].reverse().find((e) => e.k === 'szene');
    if (ls && ls.x === x && !L.slice(L.indexOf(ls) + 1).some((e) => e.k === 'abend')) return;
  }
  if (k !== 'abend' && (!last || now - last.t > 6 * 3600000))
    L.push({
      id: chrId(),
      t: now,
      k: 'abend',
      x: 'Spielabend · ' + new Date(now).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })
    });
  L.push({ id: entryId || chrId(), t: Number.isFinite(entryTime) ? entryTime : now, k, x: String(x).slice(0, 400) });
  if (L.length > CHR_MAX) L.splice(0, L.length - CHR_MAX);
  d[w.key] = L;
  if (!chrSaveDb(d)) return false;
  if (S.modal === 'chronik' && (!S.kbTab || S.kbTab === 'chr')) chrRefreshRows(w.key);
  return true;
}
/* Text für Claude und zum Kopieren */
function chrText(n, key) {
  const L = chrList(key).slice(-(n || 999));
  return L.map((e) =>
    e.k === 'abend'
      ? '\n' + e.x
      : '- ' + new Date(e.t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) + ' ' + e.x
  )
    .join('\n')
    .trim();
}
function chrRows(L) {
  return L.map((e) =>
    e.k === 'abend'
      ? '<li class="cabend">' + esc(e.x) + '</li>'
      : '<li class="ce" data-chr-entry="' +
        esc(e.id) +
        '"><time>' +
        new Date(e.t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) +
        '</time><span class="ci" aria-hidden="true">' +
        (CHR_ICON[e.k] || '•') +
        '</span><span class="cx">' +
        esc(e.x) +
        '</span><button class="x" data-act="chrDel" data-arg="' +
        esc(e.id) +
        '" aria-label="Eintrag löschen">×</button></li>'
  ).join('');
}
function chrSearchHtml(id, title) {
  return (
    '<div class="booksearch"><input type="search" id="' +
    id +
    '" aria-label="' +
    title +
    '" placeholder="' +
    title +
    '" autocomplete="off"><span id="' +
    id +
    'Count" role="status" aria-live="polite"></span></div>'
  );
}
function chrFilter() {
  const q = $('#chrQ'),
    list = $('#chrList'),
    count = $('#chrQCount');
  if (!q || !list || !count) return;
  const words = fold(q.value).split(/\s+/).filter(Boolean);
  let n = 0,
    total = 0;
  let head = null,
    group = 0;
  function finish() {
    if (head) head.hidden = !!words.length && !group;
  }
  for (const row of list.children) {
    if (row.classList.contains('cabend')) {
      finish();
      head = row;
      group = 0;
      continue;
    }
    total++;
    const hay = fold(row.textContent);
    row.hidden = !words.every((w) => hay.includes(w));
    if (!row.hidden) {
      n++;
      group++;
    }
  }
  finish();
  count.textContent = n + ' von ' + total + ' Einträgen' + (n || !words.length ? '' : ' – keine Treffer');
}
function chrRefreshRows(key) {
  const list = $('#chrList');
  if (!list || list.dataset.book !== key) return;
  const bottom = list.scrollHeight - list.clientHeight - list.scrollTop <= 24,
    top = list.scrollTop;
  list.innerHTML = chrRows(chrList(key));
  const hint = $('#chrEmpty');
  if (hint) hint.hidden = !!list.children.length;
  for (const b of document.querySelectorAll('#modal [data-act="chrCopy"],#modal [data-act="chrRecap"]'))
    b.disabled = !list.children.length;
  chrFilter();
  list.scrollTop = bottom && !$('#chrQ').value ? list.scrollHeight : top;
}
function chrOpen(keep) {
  const w = chrWhere();
  const L = chrList(w.key);
  const m = $('#modal');
  S.modal = 'chronik';
  S.more = false;
  document.querySelectorAll('details.mnu[open]').forEach((d) => {
    d.open = false;
  });
  m.innerHTML =
    '<div class="dlg chrdlg" role="dialog" aria-modal="true" aria-label="Chronik"><div class="dph"><b>Chronik · ' +
    esc(w.name) +
    '</b><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    (typeof kbTabs === 'function' ? kbTabs() : '') +
    chrSearchHtml('chrQ', 'Chronik durchsuchen') +
    '<ul class="chr" id="chrList" data-book="' +
    esc(w.key) +
    '">' +
    chrRows(L) +
    '</ul>' +
    '<p id="chrEmpty" class="hint"' +
    (L.length ? ' hidden' : '') +
    '>Noch nichts aufgeschrieben. Die Chronik füllt sich von selbst: Szenen, Handouts, Kämpfe, Beute, Entscheidungen, Rasten, Stufenaufstiege und erledigte Ansagen. Eigene Notizen kannst du unten ergänzen.</p>' +
    '<div class="chradd"><input id="chrN" type="text" maxlength="400" aria-label="Eigene Notiz" placeholder="Notiz, z. B. «Die Helden haben Prunella die Wahrheit gesagt»" enterkeyhint="done">' +
    micBtn('chrN') +
    '<button class="btn sm" data-act="chrNote">Eintragen</button></div>' +
    '<div class="chips end"><button class="btn ghost sm" data-act="chrAbend">Neuer Spielabend</button><button class="btn ghost sm" data-act="chrCopy"' +
    (L.length ? '' : ' disabled') +
    '>Kopieren</button><button class="btn sm" data-act="chrRecap"' +
    (L.length ? '' : ' disabled') +
    '>✦ Was bisher geschah</button></div></div>';
  m.hidden = false;
  const l = $('#chrList');
  if (l) l.scrollTop = l.scrollHeight;
  chrFilter();
}

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'chrQ') chrFilter();
});
/* ---------- Ansagen der Spieler ---------- */
function ansStoreKey() {
  return 'hb_ans_' + (S.camp || '');
}
function ansMine() {
  if (!S.camp) return [];
  if (!S.myAns) {
    try {
      S.myAns = JSON.parse(localStorage.getItem(ansStoreKey()) || '[]');
    } catch (e) {
      S.myAns = [];
    }
    if (!Array.isArray(S.myAns)) S.myAns = [];
  }
  return S.myAns.slice(-5);
}
const ansSeen = () => (S.meta && Array.isArray(S.meta.ansSeen) ? S.meta.ansSeen : []);
/* Offene Ansagen aller Spieler (für die Spielleitung), älteste zuerst */
function ansOpenList() {
  const seen = ansSeen();
  const out = [];
  if (typeof players === 'function')
    for (const [u, p] of players())
      for (const a of p && Array.isArray(p.ans) ? p.ans : [])
        if (a && a.id && !seen.includes(a.id) && (!S.ansHidden || !S.ansHidden.includes(a.id)))
          out.push({ uid: u, who: p.char || '?', id: a.id, t: a.t, x: String(a.x || '').slice(0, 400) });
  return out.sort((a, b) => a.t - b.t);
}
function ansBox(where) {
  if (!S.camp || (typeof isDM === 'function' && isDM())) return '';
  const mine = ansMine();
  const seen = ansSeen();
  return (
    '<div class="ansbox"' +
    (where === 'sheet' ? ' data-grp="kampf"' : '') +
    '><label for="ansX"><b>Was tust du?</b> <small>Ansage an die Spielleitung</small></label><div class="ansrow"><input id="ansX" type="text" enterkeyhint="send" autocomplete="off" placeholder="z. B. «Ich verwirre den Elch mit einem Spiegel»">' +
    micBtn('ansX') +
    '<button class="btn sm" data-act="ansSend">Ansagen</button></div>' +
    hlTip('Sprechen statt tippen: im Textfeld das Mikrofon der Handytastatur antippen.') +
    (mine.length
      ? '<ul class="ansmine">' +
        mine
          .slice(-2)
          .reverse()
          .map(
            (a) =>
              '<li>' +
              esc(a.x) +
              ' <small>' +
              (seen.includes(a.id) ? '✓ gesehen' : 'gesendet ' + ago(a.t)) +
              '</small></li>'
          )
          .join('') +
        '</ul>'
      : '') +
    '</div>'
  );
}
function ansDmHtml(compact) {
  const L = ansOpenList();
  if (!L.length) return compact ? '' : '<p class="hint">Keine offenen Ansagen.</p>';
  return (
    '<div class="ansdm"><b>Ansagen <span class="cnt">' +
    L.length +
    '</span></b><ul>' +
    L.map(
      (a) =>
        '<li><span><b>' +
        esc(a.who) +
        '</b> <small>' +
        ago(a.t) +
        '</small><br>' +
        esc(a.x) +
        '</span><button class="chip" data-act="ansOk" data-arg="' +
        esc(a.id) +
        '" title="Erledigt – kommt in die Chronik">✓</button></li>'
    ).join('') +
    '</ul><div class="chips"><button class="btn sm" data-act="ansClaude">✦ An Claude</button>' +
    (L.length > 1 ? '<button class="btn sm ghost" data-act="ansAll">Alle ✓</button>' : '') +
    '</div></div>'
  );
}
async function ansMark(ids) {
  const camp = S.camp,
    L = ansOpenList().filter((a) => ids.includes(a.id));
  if (!camp || !chrMine() || !L.length) return;
  try {
    const existing = Object.values(chrReadStrict()).flat(),
      candidates = [];
    let retry = false;
    for (const a of L) {
      const entryId = 'ans:' + encodeURIComponent(JSON.stringify([camp, a.uid, a.id])),
        text = (a.who + ': ' + a.x).slice(0, 400);
      if (existing.some((e) => e.id === entryId)) retry = true;
      if (chrAdd('ansage', text, false, undefined, entryId, a.t) === true) candidates.push({ id: a.id, entryId, text });
    }
    if (!candidates.length) return;
    // Staging is not a commit. Read the actual committed chronicle before acknowledging.
    if (chrNative()) {
      if (retry) await chrEnqueue();
      else await chrQueue;
    }
    const books = chrNative() ? (await chrTx(chrDB)).books : chrReadStrict(),
      entries = Object.values(books).flat();
    if (S.camp !== camp || !chrMine()) return;
    const confirmed = candidates
      .filter((a) => entries.some((e) => e.id === a.entryId && e.k === 'ansage' && e.x === a.text))
      .map((a) => a.id);
    if (!confirmed.length) return;
    S.ansHidden = [...new Set((S.ansHidden || []).concat(confirmed))];
    if (typeof saveMeta === 'function')
      await saveMeta({ ansSeen: [...new Set(ansSeen().concat(confirmed))].slice(-120) });
    if (typeof paintCamp === 'function') paintCamp();
    if (S.modal === 'ansagen') ansModal();
  } catch (e) {
    chrWarn();
  }
}
function ansModal() {
  const m = $('#modal');
  S.modal = 'ansagen';
  m.innerHTML =
    '<div class="dlg" role="dialog" aria-modal="true" aria-label="Ansagen"><div class="dph"><b>Ansagen der Spieler</b><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    ansDmHtml(false) +
    '</div>';
  m.hidden = false;
}

/* ---------- Mikrofon (nur in claude.ai mit der Fähigkeit „dictation“; sonst das Mikrofon der Tastatur) ---------- */
let HB_DICT = null;
const micBtn = (id) =>
  '<button type="button" class="micbtn" data-act="mic" data-arg="' +
  esc(id) +
  '"' +
  (HB_DICT ? '' : ' hidden') +
  ' aria-label="Sprechen" title="Sprechen">🎤</button>';
setTimeout(() => {
  try {
    if (typeof isApp === 'function' && isApp()) return;
    if (window.claude && window.claude.use)
      window.claude
        .use('dictation')
        .then((d) => {
          if (!d) return;
          HB_DICT = d;
          let base = '';
          d.onPartial(({ text }) => {
            const el = S.micEl && document.getElementById(S.micEl);
            if (el) el.value = base + text;
          });
          d.onFinal(({ text }) => {
            const el = S.micEl && document.getElementById(S.micEl);
            if (el) {
              base = base + text + ' ';
              el.value = base;
            }
          });
          d.onState(({ state }) => {
            S.micOn = state === 'listening';
            document
              .querySelectorAll('.micbtn')
              .forEach((b) => b.classList.toggle('on', S.micOn && b.dataset.arg === S.micEl));
            if (S.micOn) {
              const el = document.getElementById(S.micEl);
              base = el && el.value ? el.value.replace(/\s*$/, ' ') : '';
            }
          });
          document.querySelectorAll('.micbtn').forEach((b) => {
            b.hidden = false;
          });
        })
        .catch(() => {});
  } catch (e) {}
}, 0);

/* ---------- Aktionen ---------- */
Object.assign(XA, {
  chrOpen: () => chrOpen(),
  chrDel: (t, a) => {
    const w = chrWhere();
    const d = chrDb();
    d[w.key] = (d[w.key] || []).filter((e) => e.id !== a);
    if (chrSaveDb(d)) chrRefreshRows(w.key);
  },
  chrNote: () => {
    const el = $('#chrN');
    const v = el && el.value.trim();
    if (!v) {
      if (el) el.focus();
      return;
    }
    if (chrAdd('notiz', v, true)) {
      el.value = '';
      el.focus();
    }
  },
  chrAbend: () => {
    const w = chrWhere();
    const d = chrDb();
    const L = d[w.key] || [];
    L.push({
      id: chrId(),
      t: Date.now(),
      k: 'abend',
      x: 'Spielabend · ' + new Date().toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })
    });
    d[w.key] = L.slice(-CHR_MAX);
    if (chrSaveDb(d)) chrRefreshRows(w.key);
  },
  chrCopy: async () => {
    const ok = typeof slCopy === 'function' && (await slCopy('Chronik · ' + chrWhere().name + '\n' + chrText()));
    bannerToast(ok ? 'Chronik kopiert' : 'Kopieren nicht möglich', '');
  },
  chrRecap: () => {
    S.slQ =
      'Schreibe einen Rückblick «Was bisher geschah» zum Vorlesen am Anfang des Spielabends: 6–8 Sätze, lebendig erzählt, nur was die Helden selbst wissen (keine Geheimnisse der Spielleitung), mit einem Satz am Schluss, wo sie jetzt stehen. Grundlage ist die Chronik.';
    if (typeof slOpen === 'function') slOpen();
  },
  ansSend: () => {
    const el = $('#ansX');
    const v = el && el.value.trim();
    if (!v) {
      if (el) el.focus();
      return;
    }
    ansMine();
    S.myAns.push({ id: uidX(), t: Date.now(), x: v.slice(0, 400) });
    S.myAns = S.myAns.slice(-10);
    try {
      localStorage.setItem(ansStoreKey(), JSON.stringify(S.myAns));
    } catch (e) {}
    if (S.micOn && HB_DICT) HB_DICT.stop().catch(() => {});
    el.value = '';
    if (typeof queueMe === 'function') queueMe();
    bannerToast('Angesagt', 'Die Spielleitung sieht deine Ansage.');
    render();
  },
  ansOk: (t, a) => ansMark([a]),
  ansAll: () => ansMark(ansOpenList().map((a) => a.id)),
  ansOpen: () => ansModal(),
  ansClaude: () => {
    const L = ansOpenList();
    S.slQ =
      'Die Spieler sagen an:\n' +
      L.map((a) => '- ' + a.who + ': ' + a.x).join('\n') +
      '\nWas passiert? Nenne pro Held die nötige Probe mit SG (falls eine nötig ist) und was bei Erfolg und Misserfolg geschieht. Kurz.';
    if (typeof slOpen === 'function') slOpen();
  },
  mic: (t, a) => {
    const d = HB_DICT;
    if (!d) return;
    if (S.micOn) {
      d.stop().catch(() => {});
      return;
    }
    S.micEl = a;
    d.start().catch((e) => {
      if (e && e.code === 'not_granted') {
        HB_DICT = null;
        document.querySelectorAll('.micbtn').forEach((b) => {
          b.hidden = true;
        });
      }
    });
  }
});
/* Enter sendet Ansage bzw. Notiz */
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  const id = ev.target && ev.target.id;
  if (id === 'ansX') {
    ev.preventDefault();
    XA.ansSend();
  } else if (id === 'chrN') {
    ev.preventDefault();
    XA.chrNote();
  }
});

/* ---------- Automatisch mitschreiben: nach den Aktionen der Spielleitung ---------- */
function chrScene() {
  try {
    const A = advCurA && advCurA();
    if (!A) return '';
    const st = advSt(A.id);
    if (st.tab !== 'ch') return '';
    const C = advCh(A, st.ch);
    const Sc = advSc(C, st.sc);
    return (C.kicker || C.title) + ' · ' + Sc.title;
  } catch (e) {
    return '';
  }
}
function chrFight(c) {
  const n = {};
  (c.npcs || [])
    .filter((x) => !x.reserve && !x.ally)
    .forEach((x) => {
      const b = String(x.name).replace(/\s+\d+$/, '');
      n[b] = (n[b] || 0) + 1;
    });
  return Object.entries(n)
    .map(([k, v]) => (v > 1 ? v + '× ' : '') + k)
    .join(', ');
}
// Only an accepted explicit close may create a completed-fight entry.
// An optimistic send or click is not a confirmed lifecycle transition.
function chrCombatClosed(c, next) {
  if (!c?.active || next?.active !== false || next.hpClosed !== c.id || !chrMine()) return false;
  const foes = (c.npcs || []).filter((x) => !x.reserve && !x.ally && x.hpMax),
    down = foes.filter((x) => x.hp <= 0).length;
  const pcs =
    typeof players === 'function'
      ? players()
          .filter(([, p]) => p.hp <= 0)
          .map(([, p]) => p.char)
      : [];
  return chrAdd(
    'kende',
    'Kampf vorbei nach ' +
      (c.round || 1) +
      (c.round > 1 ? ' Runden' : ' Runde') +
      (foes.length ? ': ' + down + ' von ' + foes.length + ' Gegnern besiegt' : '') +
      (pcs.length ? '; am Boden: ' + pcs.join(', ') : ''),
    false,
    undefined,
    'kende:' + encodeURIComponent(JSON.stringify([S.camp, c.id]))
  );
}
document.addEventListener(
  'click',
  (ev) => {
    const t = ev.target.closest && ev.target.closest('[data-act]');
    if (!t) return;
    const a = t.dataset.act;
    setTimeout(() => {
      try {
        if (!chrMine()) return;
        if (a === 'advScene' || a === 'advStep' || (a === 'advTab' && /^ch:/.test(t.dataset.arg || ''))) {
          const s = chrScene();
          if (s) chrAdd('szene', s);
        } else if (a === 'advHo' || a === 'hoAdd') {
          const h = ((S.meta && S.meta.handouts) || []).slice(-1)[0];
          if (h && Date.now() - h.t < 5000) chrAdd('handout', 'Handout geteilt: ' + (h.title || 'ohne Titel'));
        } else if (a === 'fightGo' && S.combat && S.combat.active) {
          const pc =
            typeof players === 'function'
              ? players()
                  .filter(([u, p]) => p.init && p.init.cid === S.combat.id && !p.init.away)
                  .map(([, p]) => p.char)
              : [];
          const f = chrFight(S.combat);
          chrAdd('kampf', 'Kampf beginnt' + (pc.length ? ': ' + pc.join(', ') : '') + (f ? ' gegen ' + f : ''));
        } else if (a === 'advFight' && S.combat && S.combat.active && !S.camp) {
          const f = chrFight(S.combat);
          if (f) chrAdd('kampf', 'Kampf: ' + f);
        } else if (a === 'gift') {
          const g = ((S.meta && S.meta.gifts) || []).slice(-1)[0];
          if (g && Date.now() - g.t < 5000)
            chrAdd(
              'beute',
              'Beute an ' +
                (g.to === 'all' ? 'alle' : (S.table[g.to] || {}).char || '?') +
                ': ' +
                [
                  g.xp && g.xp + ' EP',
                  g.gm && g.gm + ' GM',
                  g.item && MAGIC_ITEMS[g.item] && MAGIC_ITEMS[g.item].name,
                  g.text && (g.text.length > 90 ? g.text.slice(0, 90).replace(/\s\S*$/, '') + ' …' : g.text)
                ]
                  .filter(Boolean)
                  .join(', ')
            );
        } else if (a === 'grpRest') chrAdd('rast', t.dataset.arg === 'long' ? 'Lange Rast' : 'Kurze Rast');
        else if (a === 'advFlag') {
          const A = advCurA();
          const f = A && (A.flags || []).find((x) => x.id === t.dataset.arg);
          const v = A && advSt(A.id).flags[t.dataset.arg];
          if (f && v) chrAdd('wahl', f.label + ': ' + v);
        } else if (a === 'advChoice') {
          const A = advCurA();
          const r = A && advBlockAt(A, t.dataset.arg);
          const st = A && advSt(A.id);
          const i = r && st.choice[r.b.key];
          if (r && i != null && r.b.rows[i])
            chrAdd('wahl', (r.b.title || 'Entscheidung') + ': ' + advPlain(r.b.rows[i].a || ''));
        }
      } catch (e) {}
    }, 60);
  },
  true
);
/* Am Tisch beobachten: Helden am Boden, Tod, Stufenaufstieg, neue Ansagen */
function chrWatch() {
  if (!S.camp || !(typeof isDM === 'function' && isDM()) || typeof players !== 'function') return;
  S.chrSeen = S.chrSeen || {};
  const fresh = !S.chrInit;
  S.chrInit = true;
  for (const [u, p] of players()) {
    if (!p || !p.char) continue;
    const prev = S.chrSeen[u];
    if (prev && !fresh) {
      if (p.hp <= 0 && prev.hp > 0 && !p.dead) chrAdd('boden', p.char + ' geht zu Boden');
      if (p.dead && !prev.dead) chrAdd('tod', p.char + ' stirbt');
      if (+p.level > +prev.level) chrAdd('stufe', p.char + ' erreicht Stufe ' + p.level);
      for (const a of p.ans || [])
        if (!(prev.ans || []).includes(a.id) && !ansSeen().includes(a.id))
          bannerToast('Ansage von ' + p.char, String(a.x).slice(0, 120));
    }
    S.chrSeen[u] = { hp: p.hp, dead: !!p.dead, level: p.level, ans: (p.ans || []).map((a) => a.id) };
  }
}
setTimeout(() => {
  if (typeof paintCamp === 'function') {
    const p0 = paintCamp;
    paintCamp = function () {
      const r = p0.apply(this, arguments);
      try {
        chrWatch();
      } catch (e) {}
      return r;
    };
  }
}, 0);
/* Werkzeuge der Spielleitung: Ansagen und Chronik oben; für Spieler das Ansagefeld */
if (typeof dmTools === 'function') {
  const _chDm0 = dmTools;
  dmTools = function () {
    const h = _chDm0.apply(this, arguments);
    if (!S.camp) return h;
    if (typeof isDM === 'function' && isDM()) {
      const cb =
        '<button class="btn sm ghost" data-act="chrOpen" title="Chronik, Personen, Orte und Aufträge">📜 Chronik <small>' +
        chrList().filter((e) => e.k !== 'abend').length +
        '</small></button>';
      return (
        ansDmHtml(true) +
        (h.indexOf('<div class="slrow">') >= 0
          ? h.replace('<div class="slrow">', '<div class="slrow">' + cb)
          : '<div class="slrow">' + cb + '</div>' + h)
      );
    }
    return ansBox('camp') + h;
  };
}
