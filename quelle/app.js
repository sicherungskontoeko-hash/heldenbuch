/* ==== Heldenbuch – Oberfläche ==== */
const S = {
  chars: {},
  hb: {},
  cur: null,
  view: 'heroes',
  step: 0,
  mode: 'normal',
  log: [],
  sf: { q: '', lvl: 'all', cls: 'all' },
  hbEdit: null,
  confirm: null,
  open: {},
  store: 'local',
  saving: '',
  camp: '',
  share: true,
  table: {},
  campErr: '',
  combat: null,
  myInit: null,
  logOpen: false,
  logFilter: 'all',
  npcRoll: false,
  meta: { dm: null, mercy: {} },
  mercyQ: []
};
/* Eigene Initiative merken: übersteht Neuladen und App-Neustart mitten im Kampf (sonst fiele der Held aus der Reihenfolge) */
(() => {
  let mi = null;
  try {
    const o = JSON.parse(localStorage.getItem('heldenbuch_myinit') || 'null');
    if (o && o.camp && o.v) mi = o;
  } catch (e) {}
  Object.defineProperty(S, 'myInit', {
    configurable: true,
    enumerable: true,
    get: () => (mi && mi.camp === S.camp ? mi.v : null),
    set: (v) => {
      mi = v ? { camp: S.camp, v } : null;
      try {
        localStorage.setItem('heldenbuch_myinit', JSON.stringify(mi));
      } catch (e) {}
    }
  });
})();
const $ = (s, r = document) => r.querySelector(s);
const cur = () => S.chars[S.cur];
const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setP(o, p, v) {
  const ks = p.split('.');
  let t = o;
  ks.slice(0, -1).forEach((k) => {
    if (t[k] == null || typeof t[k] !== 'object') t[k] = {};
    t = t[k];
  });
  t[ks[ks.length - 1]] = v;
}
const RESET_DE = { short: 'kurze Rast', long: 'lange Rast' };
const STEPS = [
  'Klasse',
  'Herkunft',
  'Attribute',
  'Fertigkeiten und Talente',
  'Zauber',
  'Ausrüstung',
  'Geschichte',
  'Abschluss'
];
/* PO 12.12.: eigener Schritt «Geschichte» vor dem Abschluss; Abschluss bleibt der letzte Schritt */
const STEP_STORY = STEPS.indexOf('Geschichte'),
  STEP_END = STEPS.length - 1;

/* ---------- Speicherung ---------- */
let DB = null,
  UID = null;
const timers = {};
/* Gesamtstand im Browser. Je Aufruf werden nur die genannten Datensätze geschrieben, damit ein zweiter Tab nichts überschreibt. */
let LS_LAST = null;
let atomicDB = null,
  atomicBase = null,
  atomicBusy = 0,
  atomicFailed = false,
  atomicUnstaged = false,
  atomicChannel = null,
  atomicQueue = Promise.resolve(),
  atomicWanted = null,
  atomicSeq = 0,
  atomicStamp = 0,
  atomicSeenRevision = -1,
  atomicCorruptPending = false;
const ATOMIC_OUT = 'hb_atomic_pending:';
function atomicCurrent() {
  const chars = { ...S.chars };
  for (const [i, b] of S.broken || []) if (!Object.hasOwn(chars, i)) chars[i] = b.c;
  return atomicClone({ v: 2, chars, hb: S.hb, cur: S.cur });
}
function atomicError(e) {
  atomicFailed = true;
  S.saveErr = true;
  paintSave();
  bannerToast(
    'Speicherung nicht bestätigt',
    'Änderungen sind noch nicht sicher gespeichert. Bitte exportieren und die Anwendung nicht schliessen.'
  );
  console.warn('Lokale Datenbank:', e);
}
// Normalize old character records once, inside the migration transaction, so the
// persisted merge base and the rendered model agree. Invalid records are kept
// unchanged for the existing damaged-character recovery path.
function atomicNormalizeState(d) {
  if (!d || d.v !== 2 || !nvPlain(d.chars) || !nvPlain(d.hb)) throw Error('Ungültiger Datenbankstand');
  const out = atomicClone(d);
  for (const [id, c] of Object.entries(out.chars)) {
    if (nvProto(id) || !nvPlain(c) || (c.id !== undefined && c.id !== id) || charShapeErrors(c).length) continue;
    try {
      const copy = atomicClone(c);
      if (copy.id === undefined) copy.id = id;
      if (copy.updated === undefined) copy.updated = 0;
      out.chars[id] = normChar(copy);
    } catch (e) {
      /* original retained for recovery */
    }
  }
  return out;
}
function atomicEditing() {
  const a = document.activeElement;
  return (
    !!a &&
    (a.tagName === 'TEXTAREA' ||
      a.tagName === 'SELECT' ||
      a.isContentEditable ||
      (a.tagName === 'INPUT' && !/^(button|checkbox|radio|range|file|submit|reset)$/i.test(a.type || '')))
  );
}
function atomicAdopt(d) {
  if (!d || d.v !== 2 || !nvPlain(d.chars) || !nvPlain(d.hb)) throw Error('Ungültiger Datenbankstand');
  if ((d.atomicRevision || 0) < atomicSeenRevision) return;
  // Do not rebase unstaged edits: otherwise a conflicting external value could
  // be silently forgotten when the next intent is formed.
  const mine = atomicCurrent(),
    patch = atomicIntent(atomicBase, mine, null, 'refresh');
  if (patch.patches.length) {
    atomicWanted = d;
    return;
  }
  // A focused input still belongs to the rendered character. Never retarget it
  // by switching S.cur or replacing its model while that input is being edited.
  if (atomicEditing()) {
    atomicWanted = d;
    return;
  }
  atomicBase = atomicClone(d);
  atomicSeenRevision = d.atomicRevision || 0;
  LS_LAST = JSON.stringify(d);
  const selected = S.cur,
    old = S.chars,
    view = S.view,
    hadBroken = S.broken.size;
  S.broken.clear();
  const next = charsSafe(atomicClone(d.chars), 'Gerät');
  for (const [id, c] of Object.entries(next)) if (atomicEqual(old[id], c)) next[id] = old[id];
  // Own confirmed write reads back the state already shown: re-rendering it would
  // only replace the DOM and cut running feedback animations (damage, conditions).
  const same =
    !hadBroken &&
    !S.broken.size &&
    Object.keys(old).length === Object.keys(next).length &&
    Object.entries(next).every(([id, c]) => old[id] === c) &&
    atomicEqual(S.hb, d.hb);
  S.chars = next;
  S.hb = atomicClone(d.hb);
  S.cur = S.chars[selected] ? selected : Object.keys(S.chars)[0] || null;
  if (!S.cur && (S.view === 'sheet' || S.view === 'build')) S.view = 'heroes';
  atomicWanted = null;
  if (!same || S.cur !== selected || S.view !== view) render();
}
function atomicPending() {
  const pending = [],
    broken = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(ATOMIC_OUT)) continue;
    const text = localStorage.getItem(k);
    if (text === null) continue;
    try {
      const intent = atomicIntentValid(JSON.parse(text));
      if (k !== ATOMIC_OUT + intent.id) throw Error('Ungültige ausstehende Speicherung');
      pending.push({ k, intent });
    } catch (e) {
      broken.push(k); /* original remains untouched for recovery */
    }
  }
  if (broken.length && !atomicCorruptPending) {
    bannerToast(
      'Beschädigte ausstehende Speicherung',
      'Gültige Änderungen werden weiter gespeichert. Beschädigte Originaleinträge bleiben erhalten; bitte Gerätedaten sichern.'
    );
  }
  atomicCorruptPending = broken.length > 0;
  return pending.sort(
    (a, b) =>
      (a.intent.at || 0) - (b.intent.at || 0) || (a.intent.seq || 0) - (b.intent.seq || 0) || a.k.localeCompare(b.k)
  );
}
async function atomicDrain() {
  for (const { k, intent } of atomicPending()) {
    await atomicCommit(atomicDB, intent, atomicNormalizeState);
    localStorage.removeItem(k);
  }
}
function atomicRefresh() {
  if (!atomicDB || atomicBusy || atomicFailed) return;
  atomicRead(atomicDB)
    .then((d) => {
      if (!atomicBusy && !atomicFailed) atomicAdopt(d);
    })
    .catch(atomicError);
}
function atomicEnqueue(intent) {
  atomicBusy++;
  paintSave();
  atomicQueue = atomicQueue.then(async () => {
    try {
      if (atomicFailed) {
        await atomicDrain();
        if (!atomicUnstaged) {
          atomicFailed = false;
          S.saveErr = false;
        }
      }
      const result = await atomicCommit(atomicDB, intent, atomicNormalizeState);
      try {
        localStorage.removeItem(ATOMIC_OUT + intent.id);
      } catch (e) {}
      if (result.conflicts.length)
        bannerToast(
          'Gleichzeitige Änderungen',
          'Ein Feld wurde auf zwei Geräten geändert. Der andere Stand wurde als zusätzliche Kopie erhalten.'
        );
      atomicWanted = result.state;
      atomicChannel?.postMessage('changed');
    } catch (e) {
      atomicError(e);
    } finally {
      atomicBusy--;
      if (!atomicBusy && !atomicFailed && atomicWanted) {
        try {
          const latest = await atomicRead(atomicDB);
          if (!atomicBusy && !atomicFailed && !atomicUnstaged) {
            atomicWanted = null;
            atomicAdopt(latest);
            S.saveErr = false;
          }
        } catch (e) {
          atomicError(e);
        }
      }
      paintSave();
    }
  });
  return atomicQueue;
}
function atomicStage(keys) {
  if (!atomicDB || !atomicBase) {
    atomicError(Error('IndexedDB nicht verfügbar'));
    return;
  }
  const mine = atomicCurrent(),
    id = crypto.randomUUID
      ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
  atomicStamp = Math.max(Date.now(), atomicStamp + 1);
  const intent = {
    ...atomicIntent(atomicBase, mine, atomicFailed || atomicUnstaged ? null : keys, id),
    at: atomicStamp,
    seq: ++atomicSeq
  };
  if (!intent.patches.length && !intent.curChanged) {
    atomicUnstaged = false;
    if (atomicFailed) {
      atomicQueue = atomicQueue.then(async () => {
        try {
          await atomicDrain();
          if (!atomicUnstaged) {
            atomicFailed = false;
            S.saveErr = false;
            atomicRefresh();
          }
          paintSave();
        } catch (e) {
          atomicError(e);
        }
      });
    }
    return atomicQueue;
  }
  try {
    localStorage.setItem(ATOMIC_OUT + id, JSON.stringify(intent));
    if (localStorage.getItem(ATOMIC_OUT + id) === null) throw Error('Schreibabsicht nicht gespeichert');
  } catch (e) {
    atomicUnstaged = true;
    atomicError(e);
    return;
  }
  // An older queued commit must never acknowledge a newer edit that failed to reach the outbox.
  atomicUnstaged = false;
  atomicBase = atomicApply(atomicBase, intent).state;
  return atomicEnqueue(intent);
}
async function atomicStart() {
  const legacy = () => {
    const raw = localStorage.getItem('heldenbuch');
    if (!raw) {
      // Older native app builds kept a secondary local DB copy. Recover only
      // when no canonical legacy snapshot exists; never resurrect deleted records.
      const recovered = { v: 2, chars: {}, hb: {}, cur: null };
      if (typeof hbUid === 'function') {
        const prefix = 'hbdb:data/users/' + hbUid() + '/';
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k?.startsWith(prefix)) continue;
          try {
            const v = JSON.parse(localStorage.getItem(k)),
              o = JSON.parse(v.json);
            if (v.kind === 'c' && nvPlain(o) && typeof o.id === 'string' && !nvProto(o.id)) recovered.chars[o.id] = o;
            else if (v.kind === 'h' && nvPlain(o) && typeof o.id === 'string' && !nvProto(o.id)) recovered.hb[o.id] = o;
          } catch (e) {
            /* original mirror remains intact */
          }
        }
      }
      return recovered;
    }
    // HB-25: same pre-migration backup as lsGet(); IndexedDB migration must not skip it.
    if (typeof backupOnce === 'function' && /"v":\s*2/.test(raw) === false) backupOnce(raw);
    try {
      const d = JSON.parse(raw);
      if (!nvPlain(d) || !nvPlain(d.chars)) throw Error('form');
      return { ...d, v: 2, hb: nvPlain(d.hb) ? d.hb : {} };
    } catch (e) {
      try {
        localStorage.setItem('heldenbuch_defekt', raw);
      } catch (x) {}
      throw Error('Altdaten beschädigt; Original bleibt erhalten');
    }
  };
  const opened = await atomicOpen(indexedDB, legacy, atomicNormalizeState);
  atomicDB = opened.db;
  // A failed outbox replay is not permission to display the obsolete localStorage
  // migration source. Read the latest committed DB even if replay partially failed.
  let state = opened.state;
  try {
    await atomicDrain();
  } catch (e) {
    atomicError(e);
  }
  try {
    state = await atomicRead(atomicDB);
  } catch (e) {
    atomicError(e);
  }
  atomicBase = atomicClone(state);
  atomicSeenRevision = state.atomicRevision || 0;
  LS_LAST = JSON.stringify(state);
  if (typeof BroadcastChannel === 'function') {
    atomicChannel = new BroadcastChannel('fablecrown-local');
    atomicChannel.onmessage = atomicRefresh;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') atomicRefresh();
  });
  document.addEventListener('focusout', () =>
    setTimeout(() => {
      if (!atomicEditing() && atomicWanted) atomicRefresh();
    }, 0)
  );
  return state;
}
// about:blank is the explicit legacy test fixture; actual file and web origins must use IndexedDB.
const atomicRequired = typeof location !== 'undefined' && location.href !== 'about:blank';
function lsGet() {
  let raw = null;
  try {
    raw = localStorage.getItem('heldenbuch');
    LS_LAST = raw;
    if (raw && typeof backupOnce === 'function' && /"v":\s*2/.test(raw) === false) backupOnce(raw);
    const d = JSON.parse(raw || 'null');
    if (raw && (!d || typeof d !== 'object' || (d.chars != null && !nvPlain(d.chars)))) throw new Error('form');
    return d;
  } catch (e) {
    /* Unlesbarer Gesamtstand: Rohtext aufbewahren, bevor ihn ein Speichern überschreibt (GK-03) */ if (raw) {
      try {
        if (localStorage.getItem('heldenbuch_defekt') !== raw) localStorage.setItem('heldenbuch_defekt', raw);
        S.lsDefekt = true;
      } catch (x) {
        S.lsDefekt = 'voll';
      }
    }
    return null;
  }
}
function lsSet(keys) {
  if (atomicRequired) return atomicStage(keys);
  /* Nur noch die about:blank-Testfixture schreibt den Gesamtstand direkt in localStorage. Der frühere Mehrtab-Abgleich
     über localStorage (EXT_HOLD/merge3/extMerge/lsExternal, FC68-01) ist seit IndexedDB (dd76738, dev.119) in der App
     nie mehr erreicht worden und wurde entfernt (PO 29.11.); Mehrtab-Zusammenführung leistet atomicCommit. */
  let chars = S.chars,
    hb = S.hb;
  if (S.broken && S.broken.size) {
    chars = Object.assign({}, chars);
    for (const [i, b] of S.broken)
      if (!Object.prototype.hasOwnProperty.call(chars, i))
        Object.defineProperty(chars, i, { value: b.c, enumerable: true, writable: true, configurable: true });
  } /* beschädigte Helden bleiben gespeichert */
  const data = JSON.stringify({ v: 2, chars, hb, cur: S.cur });
  try {
    localStorage.setItem('heldenbuch', data);
    if (localStorage.getItem('heldenbuch') !== data) throw new Error('verify');
    LS_LAST = data;
    if (S.saveErr) {
      S.saveErr = false;
      paintSave();
    }
  } catch (e) {
    if (!S.saveErr) {
      S.saveErr = true;
      bannerToast(
        'Speichern im Browser fehlgeschlagen',
        (e && /quota/i.test(e.name + e.message) ? 'Der Speicher ist voll. ' : '') +
          'Sichere deine Helden jetzt unter „Helden“ mit „Alles sichern“.'
      );
    }
    paintSave();
  }
}
/* Verzögerte Schreibvorgänge; beim Verlassen der Seite sofort ausführen. */
const LATER = {};
function later(key, ms, fn) {
  clearTimeout(timers[key]);
  LATER[key] = fn;
  timers[key] = setTimeout(() => {
    delete LATER[key];
    delete timers[key];
    fn();
  }, ms);
}
function flushLater() {
  for (const k of Object.keys(LATER)) {
    const fn = LATER[k];
    delete LATER[k];
    clearTimeout(timers[k]);
    delete timers[k];
    try {
      fn();
    } catch (e) {}
  }
}
/* Speichern: nur noch lokal (IndexedDB) und optional der Vault. Die frühere Einzelkopie im Claude-Konto
   (Claude-Artifact-Fassung, hb_pend:, data/users/…) ist entfernt (PO 30.11.). */
function persist(kind, id) {
  lsSet([kind + '_' + id]);
  if (typeof vaultMark === 'function') vaultMark(kind, id);
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', flushLater);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushLater();
  });
}
function paintSave() {
  const el = $('#saveState');
  if (!el) return;
  if (atomicCorruptPending) {
    el.textContent = '⚠ Beschädigte ausstehende Speicherung – Original erhalten';
    return;
  }
  if (atomicRequired && atomicBusy && !S.saveErr) {
    el.textContent = 'Speichert lokal …';
    return;
  }
  if (S.saveErr) {
    el.textContent = '⚠ Nicht gespeichert – bitte exportieren';
    return;
  }
  el.textContent = 'Nur in diesem Browser gespeichert';
  if (typeof vaultSaveTxt === 'function') el.textContent += vaultSaveTxt();
}
/* Verbindet die App-Datenbank (appnet.js, HBDB) für den Online-Tisch. Andere Anbieter (früher claude.ai) werden nicht mehr genutzt. */
async function connectDb() {
  try {
    if (!window.claude || !window.claude.use || typeof HBDB === 'undefined') return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || db !== HBDB || !user) return;
    const id = await user.id();
    if (!id) return;
    DB = db;
    UID = id;
    S.store = 'local';
    if (S.camp) joinCamp(S.camp, true);
    if (isApp()) appAutoJoin();
    render();
  } catch (e) {
    DB = null;
    S.store = 'local';
    paintSave();
  }
}

/* FC68-06: nur erlaubte Formen, ohne Doppel, Anzahl nach Formwandler-Stufe (1 / ab 7: 2 / auf 20: 3), Flügel ab 9 (PO 27.12.) */
function hxFormsClean(c) {
  if (!c || !c.play || !Array.isArray(c.play.hxForms)) return;
  const l =
    c.cls === 'hxform'
      ? Math.max(1, +c.level || 1)
      : +((Array.isArray(c.multi) ? c.multi : []).find((m) => m && m.cls === 'hxform') || {}).level || 0;
  let f = [...new Set(c.play.hxForms.filter((x) => ['Klinge', 'Panzer', 'Greifer', 'Sehne', 'Flügel'].includes(x)))];
  if (l < 9) f = f.filter((x) => x !== 'Flügel');
  f = f.slice(0, l >= 20 ? 3 : l >= 7 ? 2 : l > 0 ? 1 : 0);
  if (f.length) c.play.hxForms = f;
  else delete c.play.hxForms;
}
/* Sprachen (Rückmeldung 1.12.): Auswahl als Knöpfe; gespeichert bleibt die bisherige Textliste «Gemeinsprache, Elfisch» */
const LANGS_STD = [
  'Gemeinsprache',
  'Gemeinsame Zeichensprache',
  'Drakonisch',
  'Elfisch',
  'Gnomisch',
  'Goblinisch',
  'Halblingisch',
  'Orkisch',
  'Riesisch',
  'Zwergisch'
];
const LANGS_RARE = [
  'Abyssisch',
  'Diebessprache',
  'Druidisch',
  'Himmlisch',
  'Infernalisch',
  'Sylvanisch',
  'Tiefensprache',
  'Unterreichsprache',
  'Urtümlich'
];
function langList(ch) {
  return String(ch.languages || '')
    .split(/\s*[,;]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
}
/* NT-74 (Nutzertest 24.12., SRD «Thieves' Cant and one other language of your choice»): Schurken wählen eine Sprache mehr;
   die Klassensprache selbst zählt nicht mit */
const LANG_CLS = { rog: 'Diebessprache', dru: 'Druidisch' };
const langFree = (ch) => (ch.cls === 'rog' ? 3 : 2);
const langLeft = (ch) =>
  langFree(ch) - langList(ch).filter((n) => n !== 'Gemeinsprache' && n !== LANG_CLS[ch.cls]).length;
function langPicker(ch) {
  const have = langList(ch);
  const row = (l) => l.map((n) => chip(have.includes(n), n, 'data-act="langT" data-arg="' + esc(n) + '"')).join('');
  const free = langFree(ch),
    own = LANG_CLS[ch.cls],
    left = langLeft(ch);
  return (
    '<h3 id="a-lang">Sprachen</h3><p class="hint">Du sprichst die Gemeinsprache und ' +
    (free > 2 ? 'drei' : 'zwei') +
    ' weitere Sprachen deiner Wahl. ' +
    (own ? 'Dazu kennst du ' + own + '. ' : 'Manche Merkmale geben mehr. ') +
    (left > 0 ? 'Noch <b>' + left + '</b> frei.' : (free > 2 ? 'Drei' : 'Zwei') + ' weitere gewählt.') +
    '</p><div class="chips">' +
    row(LANGS_STD) +
    '</div><details class="langrare"><summary>Seltene Sprachen</summary><div class="chips">' +
    row(LANGS_RARE) +
    '</div></details>'
  );
}
/* 4W6-Attribute: gültig sind genau sechs ganze Zahlen 3–18 */
function abilRolled(ch) {
  const r = ch && ch.rolled;
  return Array.isArray(r) && r.length === 6 && r.every((v) => Number.isSafeInteger(v) && v >= 3 && v <= 18)
    ? r.slice()
    : null;
}
/* G-02 (Grosstest 11.12.): nach den Hauptattributen zuerst Konstitution (TP) und Geschicklichkeit (RK, Initiative),
   Stärke zuletzt – vorher lag z. B. beim Magier die 14 auf Stärke */
const ABIL_NEXT = ['con', 'dex', 'wis', 'cha', 'int', 'str'];
function abilOrder(cls) {
  const prim = (CLASSES[cls] && CLASSES[cls].prim) || [];
  return prim.concat(ABIL_NEXT.filter((a) => !prim.includes(a)));
}
/* Höchste Werte zuerst auf die Hauptattribute der Klasse, dann nach abilOrder */
function abilAssign(ch, vals) {
  const order = abilOrder(ch.cls);
  const sorted = vals.slice().sort((x, y) => y - x);
  ch.base = {};
  order.forEach((a, i) => (ch.base[a] = sorted[i]));
}
/* PO 9.12. (Grosstest R1-04): Unberührte Standard- bzw. 4W6-Werte und Hintergrundboni folgen der Klasse –
   die höchsten Werte und +2 liegen von Anfang an auf ihren Hauptattributen. Selbst Verteiltes bleibt unangetastet. */
const ABIL_STD = [15, 14, 13, 12, 10, 8];
function abilAuto(ch, cls) {
  const order = abilOrder(cls);
  /* Standardwerte und 4W6 sind getrennte Wege: gewürfelte Werte nur, solange «4W6 würfeln» gewählt ist */
  const sorted = ((ch.method === 'roll' && abilRolled(ch)) || ABIL_STD).slice().sort((x, y) => y - x);
  const b = {};
  order.forEach((a, i) => (b[a] = sorted[i]));
  return b;
}
/* PO 20.12.: Standard- und 4W6-Werte bilden einen Vorrat. Wählen tauscht mit dem Attribut, das den Wert schon hat;
   «Selbst verteilen» leert alle Attribute (fehlende Werte rechnet derive als 8, «Losspielen» fragt nach). */
function abilPool(ch) {
  if (ch.method === 'roll') return abilRolled(ch);
  if (ch.method === 'standard') return ABIL_STD.slice();
  return null;
}
function abilPick(ch, k, v) {
  const pool = abilPool(ch);
  if (!pool || !AB.includes(k)) return false;
  ch.base = ch.base && typeof ch.base === 'object' ? ch.base : {};
  if (!v) {
    delete ch.base[k];
    return true;
  }
  if (!pool.includes(v)) return true;
  const old = +ch.base[k];
  const others = AB.filter((a) => a !== k && +ch.base[a] === v);
  if (others.length && pool.filter((x) => x === v).length <= others.length) {
    if (pool.includes(old)) ch.base[others[0]] = old;
    else delete ch.base[others[0]];
  }
  ch.base[k] = v;
  return true;
}
/* Vorrat anzeigen: freie Werte hervorgehoben, vergebene mit Attributkürzel */
function abilPoolHtml(ch, pool) {
  const slots = pool
    .slice()
    .sort((x, y) => y - x)
    .map((v) => ({ v, a: null }));
  AB.forEach((a) => {
    const s = slots.find((x) => !x.a && x.v === +ch.base[a]);
    if (s) s.a = a;
  });
  return (
    '<div class="abpool" aria-label="Werte zum Verteilen">' +
    slots
      .map(
        (x) =>
          '<span class="abpv' +
          (x.a ? ' used' : '') +
          '">' +
          x.v +
          '<small>' +
          (x.a ? AB_K[x.a] : 'frei') +
          '</small></span>'
      )
      .join('') +
    '</div>'
  );
}
const abilSame = (a, b) => !!a && !!b && AB.every((k) => +a[k] === +b[k]);
function bgAutoPlus(ch, cls) {
  const b = bgOf(ch),
    out = {};
  if (!b || !Array.isArray(b.abil)) return out;
  /* A-04 (Audit 9.12.): eigene Hintergründe mit fehlenden oder unbekannten Attributen ergeben keine Vorbelegung */
  const abil = [...new Set(b.abil)].filter((a) => AB.includes(a));
  if (ch.bgMode !== '21') {
    abil.forEach((a) => (out[a] = 1));
    return out;
  }
  if (abil.length < 2) return out;
  const prim = (CLASSES[cls] && CLASSES[cls].prim) || [];
  const rank = (a) => (prim.includes(a) ? prim.indexOf(a) : 9);
  const s = abil.sort((x, y) => rank(x) - rank(y));
  out[s[0]] = 2;
  out[s[1]] = 1;
  return out;
}
function bgPlusSame(a, b) {
  const k = (o) =>
    JSON.stringify(
      Object.entries(o || {})
        .filter(([, v]) => +v)
        .sort()
    );
  return k(a) === k(b);
}
function normChar(c) {
  if (c && typeof migrateChar === 'function') migrateChar(c);
  const d = newChar();
  for (const k of Object.keys(d)) if (c[k] === undefined) c[k] = d[k];
  c.play = Object.assign(d.play, c.play && typeof c.play === 'object' ? c.play : {});
  for (const k of ['hp', 'temp', 'hdUsed', 'pact', 'exh']) if (c.play[k] != null) c.play[k] = Number(c.play[k]);
  for (const k of ['slots', 'res', 'hdBy'])
    if (c.play[k] && typeof c.play[k] === 'object')
      for (const id of Object.keys(c.play[k])) c.play[k][id] = Number(c.play[k][id]);
  if (Array.isArray(c.play.ds)) c.play.ds = c.play.ds.map(Number);
  if (c.play.hpAid !== undefined && !(Number.isInteger(c.play.hpAid) && c.play.hpAid > 0 && c.play.hpAid <= 45))
    delete c.play.hpAid;
  /* Gegenstände aus einer Abenteuerdatei bringen ihre Beschreibung mit */
  if (typeof advItemLearn === 'function' && Array.isArray(c.items))
    for (const x of c.items) if (x && x.def) advItemLearn(x.id, x.def);
  c.misc = Object.assign(d.misc, c.misc && typeof c.misc === 'object' ? c.misc : {});
  if (!Array.isArray(c.play.cond)) c.play.cond = [];
  if (c.play.hxForms !== undefined && !Array.isArray(c.play.hxForms)) delete c.play.hxForms;
  if (
    c.play.hxHits !== undefined &&
    (typeof c.play.hxHits?.f !== 'string' || !c.play.hxHits.t || typeof c.play.hxHits.t !== 'object')
  )
    delete c.play.hxHits;
  /* Wandelgestalt ist nur ein Zug-Zustand */ hxFormsClean(c);
  if (c.rolled !== undefined && !abilRolled(c)) delete c.rolled;
  if (c.story !== undefined && typeof storyClean === 'function') c.story = storyClean(c.story); /* PO 8.12. */
  if (
    c.startKit !== undefined &&
    !(
      c.startKit &&
      typeof c.startKit === 'object' &&
      !Array.isArray(c.startKit) &&
      Object.entries(c.startKit).every(([k, v]) => ['cls', 'bg'].includes(k) && typeof v === 'string')
    )
  )
    delete c.startKit;
  if (c.favs !== undefined && !(Array.isArray(c.favs) && c.favs.every((x) => typeof x === 'string'))) delete c.favs;
  if (!Array.isArray(c.play.ds)) c.play.ds = [0, 0];
  /* NT-75 (Nutzertest 25.12.): Übergaben kamen seit dem 12.12. als «nicht getragen» an und wirkten nie. Einen Schalter dafür
     gibt es nicht, false kann also nur von dort stammen. */
  if (Array.isArray(c.items)) for (const x of c.items) if (x && x.eq === false) x.eq = true;
  if (c.alignment && typeof alignKey === 'function') {
    const ak = alignKey(c.alignment);
    if (ak) c.alignment = ALIGN[ak].name;
  }
  return c;
}
/* ---------- Beispiel ---------- */
function sampleChar() {
  return newChar({
    name: 'Beispiel: Brann Eisenfaust',
    cls: 'pal',
    level: 3,
    sub: 'devotion',
    species: 'dwarf',
    bg: 'soldier',
    bgPlus: { str: 2, con: 1 },
    base: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
    classSkills: ['ath', 'per'],
    styles: ['fs-defense'],
    armor: 'chainmail',
    shield: true,
    weapons: [
      { w: 'longsword', mastery: true },
      { w: 'javelin', mastery: true }
    ],
    spells: ['bless', 'command', 'cure-wounds', 'heroism'],
    alignment: 'Rechtschaffen gut',
    languages: 'Gemeinsprache, Zwergisch',
    notes: 'Das ist ein Beispielcharakter. Unter „Helden“ kannst du deinen eigenen erschaffen.',
    gold: 14
  });
}

/* ---------- Würfeln ---------- */
function innateSpell(c) {
  const id = S.atkSpell,
    cls = id ? spellCtx(c, id).cls : null;
  return id ? cls === 'sor' : (c.char.multi || []).length === 0;
}
function parseKind(k) {
  const p = String(k || 'check').split(':');
  return { type: p[0], ab: p[1] || null, skill: p[2] || null, prof: +(p[3] || 0) };
}
function rollState(kind, ch = cur()) {
  const k = typeof kind === 'object' ? kind : parseKind(kind);
  const cond = (ch?.play?.cond || []).filter((x) => COND[x]);
  const adv = [],
    dis = [];
  let fail = null;
  for (const x of cond) {
    const e = COND[x].fx || {};
    const n = COND[x].name;
    if (k.type === 'attack') {
      if (e.atk === 'dis') dis.push(n);
      if (e.atk === 'adv') adv.push(n);
    }
    if (k.type === 'check' || k.type === 'init') {
      if (e.check === 'dis') dis.push(n);
    }
    if (k.type === 'init') {
      if (e.init === 'dis' || e.incap) dis.push(n);
      if (e.init === 'adv') adv.push(n);
    }
    if (k.type === 'save') {
      if (e.autofail && (k.ab === 'str' || k.ab === 'dex')) fail = n;
      if (e.dexdis && k.ab === 'dex') dis.push(n);
    }
  }
  let c = null;
  try {
    c = ch && derive(ch, S.hb);
  } catch (x) {}
  if (c) {
    const P = ch.play;
    if (k.type === 'init' && c.initAdv) adv.push(ch.species === 'hxoculi' ? 'Wacher als wach' : 'Klassenmerkmal');
    if (k.type === 'init' && S.combat && S.combat.active && (S.combat.surp || []).includes(UID)) dis.push('Überrascht');
    if (
      k.type === 'check' &&
      k.skill === 'ins' &&
      itemList(ch).some((x) => x.id === 'fc-hidden-intent-eye' && itemActive(x, ch, c))
    )
      adv.push('Auge der verborgenen Absichten');
    if (k.type === 'check' && k.skill === 'ste' && c.armorStealthDis) dis.push('Rüstung');
    const ab = k.type === 'init' ? 'dex' : k.ab;
    if (c.armorNonProf && (ab === 'str' || ab === 'dex')) dis.push('Rüstung ohne Übung');
    if (c.lv('bar') && P.raging && !c.heavyArmor && ab === 'str' && (k.type === 'check' || k.type === 'save'))
      adv.push('Kampfrausch');
    if (
      c.lv('bar') >= 2 &&
      k.type === 'save' &&
      k.ab === 'dex' &&
      !cond.some((x) => INCAP.includes(x)) &&
      !P.dead &&
      !(P.hp != null && +P.hp <= 0)
    )
      adv.push('Gefahrengespür');
    if (
      P.fx &&
      P.fx.dodge &&
      k.type === 'save' &&
      k.ab === 'dex' &&
      !cond.some((x) => ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(x))
    )
      adv.push('Ausweichen');
    if (P.fx && P.fx.hxEcho && k.type === 'save' && k.ab === 'dex' && !cond.includes('deafened'))
      adv.push('Echogespür');
    if (ch.species === 'gnome' && k.type === 'save' && ['int', 'wis', 'cha'].includes(k.ab))
      adv.push('Gnomische Gerissenheit');
    if (c.lv('fig') >= 3 && c.subOf('fig') === 'champion' && k.type === 'check' && k.skill === 'ath')
      adv.push('Bemerkenswerter Athlet');
    if (k.type === 'save' && k.skill === 'conc' && c.lv('wlk') && (ch.invocations || []).includes('mind'))
      adv.push('Schauerlicher Geist');
    const fx = P.fx || {};
    if (k.type === 'attack' && fx.aim && !offTurn()) adv.push('Ruhiges Zielen');
    if (k.type === 'attack' && c.lv('bar') >= 2 && fx.reckless && k.ab === 'str') adv.push('Tollkühner Angriff');
    /* NT-108 (Nutzertest 25.12.): Überladung (Runenmeister 6) stand nur im Text */
    if (k.type === 'attack' && !offTurn() && turnSt(ch).runeOver && turnSt(ch).runeOver === (S.tgt || '-'))
      adv.push('Überladung');
    if (k.type === 'attack' && !offTurn() && turnSt(ch).hxNight) adv.push('Nachtjäger');
    if (k.type === 'attack' && !offTurn() && turnSt(ch).hxShade === 1) adv.push('Schattenschritt');
    if (k.type === 'attack' && k.skill !== 'melee' && turnSt(ch).maOptik) adv.push('Zieloptik');
    if (k.type === 'attack' && !offTurn() && fx.hxFace && (fx.hxFace === true || fx.hxFace === S.tgt))
      adv.push('Vertrautes Gesicht');
    /* RK-04: nur Zauber des Zauberers; ohne bekannten Zauber gilt es, wenn die Klasse allein ist */
    if (k.type === 'attack' && fx.innate && k.ab === 'spell' && innateSpell(c)) adv.push('Angeborene Zauberei');
  }
  if (typeof tgtMods === 'function') {
    const tm = tgtMods(k);
    adv.push(...tm.adv);
    dis.push(...tm.dis);
  }
  if (ch === cur() && S.mode === 'adv') adv.unshift('gewählt');
  if (ch === cur() && S.mode === 'dis') dis.unshift('gewählt');
  const mode = adv.length && dis.length ? 'normal' : adv.length ? 'adv' : dis.length ? 'dis' : 'normal';
  return { mode, adv, dis, fail, k, c };
}
/* ---------- Eigene Würfel (Würfel-Set → «Eigene Würfel»): Wert ins Feld «Wurf» im Bogenkopf, dann den Wurf antippen ---------- */
const echtOn = () => {
  try {
    return localStorage.getItem('hb_echt') === '1';
  } catch (e) {
    return false;
  }
};
/* sides 20: ein oder zwei W20-Werte · sides 0: Augensumme zwischen lo und hi.
   PL-01 (Audit 7.12., FC-009): Ungültig während eines Klicks, in dem sich noch nichts verändert hat → der Klick bricht ab
   (EchtBad, ux.js ynRun), die Eingabe bleibt zum Korrigieren stehen, nichts wird verbraucht. Nur wenn im selben Klick schon
   etwas gebucht wurde, würfelt die App wie bisher selbst und sagt es. */
class EchtBad extends Error {}
const echtVals = (raw) =>
  raw
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(Number);
const echtOk = (sides, lo, hi, v) =>
  sides === 20
    ? v.length >= 1 && v.length <= 2 && v.every((x) => x >= 1 && x <= 20)
    : v.length >= 1 && v.reduce((a, b) => a + b, 0) >= lo && v.reduce((a, b) => a + b, 0) <= hi;
const echtRule = (sides, lo, hi) =>
  sides === 20 ? 'Ein W20 zeigt 1 bis 20.' : 'Die Würfel ergeben ' + lo + ' bis ' + hi + '.';
function echtAbortable() {
  const x = typeof YN !== 'undefined' ? YN.ctx : null;
  return !!(x && typeof ynSig === 'function' && ynSig() === x.sig);
}
/* Vorab prüfen, ohne etwas zu verbrauchen (z. B. vor dem Buchen eines Angriffs). true = ungültig, Handlung nicht ausführen. */
function echtPeekBad(sides, lo, hi) {
  if (!echtOn()) return false;
  const raw = String(S.echtV || '').trim();
  if (!raw || echtOk(sides, lo, hi, echtVals(raw))) return false;
  const t = 'Wurf ungültig: ' + raw,
    m = echtRule(sides, lo, hi) + ' Korrigiere die Zahl und tippe nochmals.';
  if (echtAbortable()) throw new EchtBad(t + '\n' + m);
  if (typeof bannerToast === 'function') bannerToast(t, m);
  return true;
}
function echtTake(sides, lo, hi) {
  if (!echtOn()) return null;
  const raw = String(S.echtV || '').trim();
  if (!raw) return null;
  /* Nutzertest 15.12.: ein vergessener Wert von vor Minuten zählt nicht still für einen ganz anderen Wurf */
  if (S.echtT && Date.now() - S.echtT > 180000) {
    S.echtV = '';
    const el0 = document.getElementById('echtIn');
    if (el0) el0.value = '';
    if (typeof bannerToast === 'function')
      setTimeout(
        () => bannerToast('Alter Wurf verworfen', raw + ' stand seit Minuten im Feld. Die App hat selbst gewürfelt.'),
        50
      );
    return null;
  }
  const v = echtVals(raw);
  const ok = echtOk(sides, lo, hi, v);
  if (!ok && echtAbortable())
    throw new EchtBad(
      'Wurf ungültig: ' + raw + '\n' + echtRule(sides, lo, hi) + ' Korrigiere die Zahl und tippe nochmals.'
    );
  S.echtV = '';
  const el = document.getElementById('echtIn');
  if (el) el.value = '';
  if (!ok) {
    if (typeof bannerToast === 'function')
      setTimeout(
        () => bannerToast('Wurf ungültig: ' + raw, echtRule(sides, lo, hi) + ' Die App hat selbst gewürfelt.'),
        50
      );
    return null;
  }
  if (sides !== 20) {
    S.echtSum = Date.now();
    return [v.reduce((a, b) => a + b, 0)];
  }
  return v;
}
function echtField() {
  if (!echtOn()) return '';
  return (
    '<label class="echtf" title="Eigene Würfel: Zeigt dein W20 z. B. 17, trage 17 ein und tippe dann den Wurf an. Bei Vorteil oder Nachteil beide Werte (17 9). Beim Schaden die Augensumme aller Würfel. Leer: Die App würfelt."><span>Wurf</span><input id="echtIn" type="text" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="W20" aria-label="Echter Würfelwert" value="' +
    esc(S.echtV || '') +
    '"></label>'
  );
}
document.addEventListener('input', (ev) => {
  if (ev.target && ev.target.id === 'echtIn') {
    ev.target.value = ev.target.value.replace(/[^0-9 /,]/g, '');
    S.echtV = ev.target.value;
    S.echtT = Date.now();
  }
});
let fcRollSeq = 0;
function d20(mod, label, opts = {}) {
  const ch = opts.saveChar || cur();
  const boundSave = !!opts.saveChar;
  if (boundSave && (S.chars[ch.id] !== ch || parseKind(opts.kind).type !== 'save')) return null;
  /* PL-01: nur abbrechen, solange sich im Klick noch nichts verändert hat; sonst (z. B. Konzentrationswurf nach Schaden)
     würfelt echtTake wie bisher selbst, statt den Wurf ausfallen zu lassen */
  if (!opts.preview && ch === cur() && echtAbortable() && echtPeekBad(20)) return null;
  if (ch === cur()) {
    if (S.lastRoll) S.lastRoll.boostClosed = true;
    S.lastRoll = null;
    if (typeof boostHide === 'function') boostHide();
  }
  if (ch?.play?.dead) {
    pushLog({ label, total: '✗', detail: 'Dein Held ist gefallen.', ...(boundSave ? { cid: ch.id } : {}) });
    return null;
  }
  /* MA68-18: Die Wahl gilt erst beim ersten tatsächlichen Angriffswurf im eigenen Zug. Vorschauen ändern nichts. */
  const kind = typeof opts.kind === 'object' ? opts.kind : parseKind(opts.kind);
  if (!opts.preview && ch && kind.type === 'attack' && !offTurn() && !canAct(ch) && derive(ch, S.hb).lv('bar') >= 2) {
    const t = turnSt(ch);
    if (!t.attackRolled && t.recklessArmed) {
      ch.play.fx = ch.play.fx || {};
      ch.play.fx.reckless = true;
      bannerToast(
        'Tollkühner Angriff',
        'Bis zum Beginn deines nächsten Zuges: Vorteil auf deine Stärke-Angriffswürfe; Angriffe gegen dich haben ebenfalls Vorteil.'
      );
    }
    t.attackRolled = true;
    delete t.recklessArmed;
  }
  const st = rollState(opts.kind, ch);
  const k = st.k,
    c = st.c;
  if (!opts.preview && k.type === 'attack' && opts.hxAdv) {
    st.adv.push(opts.hxAdv);
    st.mode = st.dis.length ? 'normal' : 'adv';
  }
  if (k.type === 'attack' && opts.dis) {
    st.dis.push(opts.dis);
    st.mode = st.adv.length ? 'normal' : 'dis';
  }
  if (st.fail) {
    pushLog({
      label,
      total: '✗',
      detail: 'Misslingt automatisch (' + st.fail + ')',
      fumble: true,
      share: true,
      ...(boundSave ? { cid: ch.id } : {})
    });
    return null;
  }
  const ex = +(ch?.play?.exh || 0) * 2;
  let r1 = 1 + Math.floor(rnd() * 20),
    r2 = 1 + Math.floor(rnd() * 20);
  const notes = [];
  /* Eigene Würfel: eingegebene Werte statt der App-Würfel (bei Vorteil/Nachteil zwei; fehlt der zweite, würfelt die App ihn) */
  const ev = opts.preview || ch !== cur() ? null : echtTake(20);
  let real = '';
  if (ev) {
    r1 = ev[0];
    if (ev.length > 1) r2 = ev[1];
    real = st.mode === 'normal' || ev.length > 1 ? 'echter Würfel' : 'echter Würfel, zweiter W20 von der App';
  }
  if (ch && ch.species === 'halfling') {
    const keepIdx = st.mode === 'adv' ? (r1 >= r2 ? 1 : 2) : st.mode === 'dis' ? (r1 <= r2 ? 1 : 2) : 1;
    if (keepIdx === 1 && r1 === 1) {
      r1 = 1 + Math.floor(rnd() * 20);
      notes.push('Glück: die 1 neu gewürfelt → ' + r1 + (real ? ' (von der App)' : ''));
    } else if (keepIdx === 2 && r2 === 1) {
      r2 = 1 + Math.floor(rnd() * 20);
      notes.push('Glück: die 1 neu gewürfelt → ' + r2 + (real ? ' (von der App)' : ''));
    }
  }
  if (real) notes.unshift(real);
  let use = r1,
    how = '';
  if (st.mode === 'adv') {
    use = Math.max(r1, r2);
    how = 'Vorteil ' + r1 + '/' + r2;
  }
  if (st.mode === 'dis') {
    use = Math.min(r1, r2);
    how = 'Nachteil ' + r1 + '/' + r2;
  }
  let eff = use;
  if (c && c.lv('rog') >= 7 && k.type === 'check' && k.prof && use < 10) {
    eff = 10;
    notes.push('Verlässliches Talent: ' + use + ' zählt als 10');
  }
  let bonus = 0;
  if (ch?.play?.fx?.bless && (k.type === 'attack' || k.type === 'save')) {
    const b = 1 + Math.floor(rnd() * 4);
    bonus += b;
    notes.push('Segnen +1W4 [' + b + ']');
  }
  const ca = st.adv.filter((x) => x !== 'gewählt'),
    cd = st.dis.filter((x) => x !== 'gewählt');
  if (st.mode === 'adv' && ca.length) notes.push('Vorteil durch ' + ca.join(', '));
  if (st.mode === 'dis' && cd.length) notes.push('Nachteil durch ' + cd.join(', '));
  if (st.mode === 'normal' && st.adv.length && st.dis.length)
    notes.push(
      'Vor- und Nachteil heben sich auf (' +
        st.adv
          .concat(st.dis)
          .map((x) => (x === 'gewählt' ? 'Auswahl' : x))
          .join(', ') +
        ')'
    );
  const total = eff + mod - ex + bonus;
  const crit = k.type === 'attack' && use >= (opts.crit || 20),
    fumble = k.type === 'attack' && use === 1;
  if (k.type === 'attack' && ch && st.adv.includes('Bedrängen')) fxSet(ch.play, 'vex', false);
  if (k.type === 'attack' && !opts.preview && st.adv.includes('Angeschlagen') && onlineFight())
    effSave({
      effects: (S.combat.effects || []).filter(
        (e) => !(e.tgt === S.tgt && /^Angeschlagen\b/.test(String(e.name || '')))
      )
    });
  if (k.type === 'attack' && ch?.play.fx?.aim && !opts.preview && !offTurn()) {
    turnSt(ch).aimLocked = true;
    fxSet(ch.play, 'aim', false);
  }
  if (!opts.preview && ch && st.adv.includes('Überladung')) delete turnSt(ch).runeOver;
  if (!opts.preview && ch && st.adv.includes('Nachtjäger')) delete turnSt(ch).hxNight;
  if (!opts.preview && ch && st.adv.includes('Schattenschritt')) turnSt(ch).hxShade = 2;
  if (!opts.preview && ch && st.adv.includes('Zieloptik')) delete turnSt(ch).maOptik;
  /* Mimik ab 18 (Unlesbare Gestalt): Vorteil auf alle Angriffe gegen diese Kreatur, nicht nur auf den nächsten */
  if (!opts.preview && ch && st.adv.includes('Vertrautes Gesicht') && derive(ch, S.hb).lv('hxform') < 18)
    fxSet(ch.play, 'hxFace', false);
  if (k.type === 'attack') S.lastAttack = { crit, fumble, total, nat: use, mode: st.mode };
  if (k.type === 'init' && !opts.preview && S.combat && S.combat.active) setMyInit(total);
  /* Ohne Online-Tisch: Initiative würfeln heisst «der Kampf beginnt» – Kampfmodus an, damit die Zugregeln gelten */
  if (
    k.type === 'init' &&
    ch &&
    !onlineFight() &&
    !ch.play.localFight &&
    typeof turnTrack === 'function' &&
    turnTrack() &&
    !opts.preview
  ) {
    ch.play.localFight = true;
    if (typeof turnReset === 'function') turnReset(ch);
    setTimeout(() => commit(), 0);
    bannerToast(
      'Kampfmodus an',
      'Die App zählt jetzt deinen Zug: Aktion, Bonusaktion, Reaktion und nur ein Zauberplatz pro Zug. Ausschalten über «⚔ Kampfmodus».'
    );
  }
  const prts = opts.parts || (c && typeof partsFor === 'function' ? partsFor(c, opts.kind) : null);
  if (ch && ch === cur())
    S.lastRoll = {
      label,
      mod: mod + bonus - ex,
      total,
      type: k.type,
      ab: k.ab,
      nat: use,
      cid: ch?.id,
      token: ++fcRollSeq,
      actualNat: use,
      critRange: opts.crit || 20,
      preview: !!opts.preview,
      noBoost: !!opts.noBoost || k.type === 'init',
      floor: c && c.lv('rog') >= 7 && k.type === 'check' && k.prof ? 10 : 1,
      boostUntil: Date.now() + 30000,
      turnRef: turnSt(ch),
      turnKey: turnKeyNow(ch),
      combatId: S.combat?.active ? S.combat.id : null,
      boostRev: 0
    };
  if (k.type === 'init' && !opts.preview && ch === cur() && c) hxInitRes(ch, c);
  if (k.type === 'init' && !opts.preview && ch === cur() && c?.lv('hxblight') >= 15) hxFastInit(ch, c);
  if (k.type === 'init' && !opts.preview && ch === cur() && c) hxEchoInit(ch, c);
  let boost = 0;
  if (k.type === 'attack') S.lastAtkRoll = S.lastRoll;
  else if (ch === cur() && ch && !S.lastRoll.noBoost && !opts.preview && typeof showBoost === 'function' && c) {
    const roll = S.lastRoll;
    if (typeof boostAuto !== 'function' || boostAuto(c, k.type))
      setTimeout(
        () => {
          if (cur()?.id === roll.cid && S.lastRoll === roll) showBoost(c, roll);
        },
        Math.max(900, rollHoldMs())
      );
    else boost = 1;
  }
  pushLog({
    label,
    total,
    detail:
      (how || 'W20 ' + use) +
      ' ' +
      sgn(mod) +
      (prts && prts.length > 1 ? ' (' + prts.join(', ') + ')' : '') +
      (ex ? ' −' + ex + ' Erschöpfung' : '') +
      (notes.length ? ' · ' + notes.join(' · ') : ''),
    crit,
    fumble,
    sides: 20,
    nat: use,
    pair: st.mode !== 'normal' ? [r1, r2] : null,
    keep: use === r1 ? 0 : 1,
    adv: st.mode === 'adv',
    boost,
    boostToken: ch === cur() ? S.lastRoll?.token : null,
    kt: k.type,
    ...(boundSave ? { cid: ch.id } : {})
  });
  return total;
}
/* Würfel aus Teilen rollen (Schaden mit Krit, Kampfstilen usw.) */
function rollParts(parts, flat) {
  const groups = [];
  const det = [];
  let total = 0;
  /* Eigene Würfel: eingegebene Augensumme aller Würfel, Boni rechnet die App dazu */
  const dz = parts.filter((p) => p.n && p.s);
  const real = dz.length
    ? echtTake(
        0,
        dz.reduce((a, p) => a + p.n, 0),
        dz.reduce((a, p) => a + p.n * p.s, 0)
      )
    : null;
  if (real) {
    const v = real[0];
    return {
      total: v + (flat || 0),
      groups: [],
      real: true,
      detail:
        'echte Würfel ' +
        v +
        ' (' +
        dz.map((p) => p.n + 'W' + p.s + ' ' + p.tag).join(' + ') +
        ')' +
        (flat ? ' ' + sgn(flat) : '') +
        /* Nutzertest 15.12.: bei der Augensumme kennt die App die einzelnen Würfel nicht */
        (dz.some((p) => p.gwf)
          ? ' · grosse Waffen: gewürfelte 1 und 2 als 3 zählen (in der Summe selbst anrechnen)'
          : '')
    };
  }
  for (const p of parts) {
    if (!p.n || !p.s) continue;
    let r = Array.from({ length: p.n }, () => 1 + Math.floor(rnd() * p.s));
    let note = '';
    if (p.savage) {
      const r2 = Array.from({ length: p.n }, () => 1 + Math.floor(rnd() * p.s));
      const a = r.reduce((x, y) => x + y, 0),
        b = r2.reduce((x, y) => x + y, 0);
      note = ' (Wilder Angreifer: ' + a + ' oder ' + b + ')';
      if (b > a) r = r2;
    }
    let eff = r;
    if (p.hxFloor2) {
      eff = eff.map((v) => Math.max(2, v));
      note += ' (Letzter Widerstand: 1 zählt als 2)';
    }
    if (p.gwf) {
      eff = r.map((v) => (v <= 2 ? 3 : v));
      if (eff.some((v, i) => v !== r[i])) note += ' (grosse Waffen: 1–2 zählen als 3)';
    }
    total += eff.reduce((x, y) => x + y, 0);
    groups.push({ sides: p.s, rolls: eff, sign: 1, ...(p.dtype ? { dtype: p.dtype } : {}) });
    det.push(p.n + 'W' + p.s + '[' + eff.join(',') + '] ' + p.tag + note);
  }
  if (flat) {
    total += flat;
    det.push(sgn(flat));
  }
  return { total, groups, detail: det.join(' + ').replace(/\+ ([+−])/g, '$1') };
}
const dieOf = (d) => {
  const m = /^(\d+)W(\d+)$/.exec(d || '');
  return m ? { n: +m[1], s: +m[2] } : null;
};

/* ---------- Waffenangriff: Angriff → Treffer? → Schaden ---------- */
function weaponAttack(ch, i, o = {}) {
  if (!ch || ch !== cur()) return;
  if (outgoingResolutionOpen() || specialSpellLive()) {
    bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
    return;
  }
  if (echtPeekBad(20)) return; /* PL-01: Angriffswurf vor dem Buchen der Aktion prüfen */
  const c = derive(ch, S.hb);
  let a = c.attacks[i];
  if (!a) return;
  if (a.magicAttack === 'blood-lance') {
    if (o.how || o.off || o.bonusPaid || o.trueStrike || o.cleave) return;
    return bloodLance(ch, false);
  }
  if (S.sa) saStale();
  if (S.dp) damagePendingOK(S.dp, S.chars[S.dp.cid]);
  if (
    S.applyPend &&
    (!promptOpen() ||
      !document.querySelector('#prompt [data-act=applyDmg]') ||
      S.applyPend.fightId !== (S.combat?.id || ''))
  )
    S.applyPend = null;
  if (S.sa || S.dp || S.applyPend) {
    bannerToast('Angriff läuft', 'Schliesse zuerst den laufenden Angriffs- oder Schadensdialog ab.');
    return;
  }
  if (
    o.trueStrike &&
    o.trueStrike.weapons &&
    !o.trueStrike.weapons.some((w) => w.i === i && w.idx === a.idx && ch.weapons[w.idx] === w.ref && a.prof && !a.ws)
  )
    return;
  if (o.trueStrike)
    a = Object.assign({}, a, {
      tsMod: o.trueStrike.mod /* RK-07: Umwerfen und Streifen rechnen mit dem Attribut des Angriffswurfs */,
      atk: a.atk - c.mod[a.ab] + o.trueStrike.mod,
      dmod: a.dmod - c.mod[a.ab] + o.trueStrike.mod,
      atkParts: ['Treffsicherheit: ' + AB_K[o.trueStrike.ab] + ' ' + sgn(o.trueStrike.mod)].concat(
        (a.atkParts || []).slice(1)
      )
    });
  if (o.dist === undefined) {
    const nd = needDist(ch);
    if (nd === 'ask') return distPrompt(i, o);
    if (nd) o = Object.assign({}, o, { dist: nd });
  }
  if (
    o.flurry &&
    (!a.unarmed ||
      c.lv('mon') < 2 ||
      !(turnSt(ch).bonusAtk > 0) ||
      (canAct(ch) && !ruleGate(ch, 'Schlaghagel: ' + canAct(ch), null, true)) ||
      !offTurnGate('Schlaghagel'))
  )
    return;
  S.atkDist = o.dist || null;
  let how = o.how;
  if (o.off && a.mastery === 'nick' && !onceUsed(ch, 'nick')) how = 'nick';
  if (o.off && !o.bonusPaid) {
    const t0 = turnSt(ch);
    const okOff = !turnTrack() || (t0.lightIdx != null && t0.lightIdx !== a.idx);
    if (
      !okOff &&
      !ruleGate(
        ch,
        'Der Zusatzangriff mit einer leichten Waffe setzt voraus, dass du in diesem Zug mit der Angriffsaktion schon mit einer anderen leichten Waffe angegriffen hast.',
        'Zweitwaffe nicht möglich'
      )
    )
      return;
    /* R-02: Kerbe verschiebt den Zusatzangriff nur in die Angriffsaktion, sie gibt keinen zweiten dazu */
    if (
      onceUsed(ch, 'off') &&
      !ruleGate(
        ch,
        'Der Zusatzangriff mit einer leichten Waffe geht nur einmal pro Zug, auch mit Kerbe.',
        'Zweitwaffe schon benutzt'
      )
    )
      return;
  }
  if (typeof tCountAttack === 'function' && !o.bonusPaid && !tCountAttack(ch, c, how)) return;
  if (!o.off && !o.bonusPaid && (!how || how === 'action') && a.light && a.idx !== undefined)
    turnSt(ch).lightIdx = a.idx;
  if (how === 'nick') onceMark(ch, 'nick');
  if (o.off && !o.bonusPaid) onceMark(ch, 'off');
  if (ch.play.raging) ch.play.rageKeep = true;
  S.lastAttack = null;
  const fx = ch.play.fx || {};
  const holy = fx.sacred && a.melee && a.idx !== undefined ? Math.max(1, c.mod.cha) : 0;
  const tg = typeof tgtEntry === 'function' ? tgtEntry() : null;
  const hxStrike = a.idx !== undefined && !a.ws && hxStrikeUse(ch, c);
  const total = d20(
    a.atk + holy,
    a.name +
      ': Angriff' +
      (o.cleave ? ' (Durchspalten)' : '') +
      (holy ? ' (Heilige Waffe +' + holy + ')' : '') +
      (hxStrike ? ' (Henkersschlag: Vorteil, kritisch ab 18)' : '') +
      (tg ? ' gegen ' + tg.name : ''),
    {
      kind: 'attack:' + (o.trueStrike ? 'spell' : a.ab) + (a.melee ? ':melee' : ''),
      crit: hxStrike ? Math.min(c.critRange, 18) : c.critRange,
      ...(hxStrike || o.adv ? { hxAdv: hxStrike ? 'Henkersschlag' : o.adv } : {}),
      ...(a.heavyDis ? { dis: 'Schwere Waffe (' + (a.ranged ? 'GES' : 'STÄ') + ' unter 13)' } : {}),
      parts: (a.atkParts || []).concat(holy ? ['Heilige Waffe +' + holy] : [])
    }
  );
  if (total === null) return;
  if (o.flurry) {
    turnSt(ch).bonusAtk--;
    tRefresh(ch);
  }
  const la = S.lastAttack || {};
  const sneakOk =
    !!c.lv('rog') && (a.finesse || (a.ranged && !a.thrown)) && !onceUsed(ch, 'sneak') && la.mode !== 'dis';
  const auto = typeof tgtAutoCrit === 'function' && tgtAutoCrit(a);
  S.atkDist = null;
  S.dp = {
    promptRev: orbPrompt.rev || 0,
    attackRoll: S.lastAtkRoll,
    cid: ch.id,
    camp: S.camp,
    turnRef: turnSt(ch),
    turnKey: turnKeyNow(ch),
    combatId: S.combat?.active ? S.combat.id : null,
    i,
    a,
    hxAttackAction: !o.bonusPaid && !o.trueStrike && !o.cleave && (!how || how === 'action' || how === 'nick'),
    crit: !!la.crit || (!la.fumble && auto),
    crit0: !!la.crit,
    autoCrit: auto,
    nat: la.nat || 0,
    xd: [],
    fumble: !!la.fumble,
    total,
    mode: la.mode,
    two: !!a.twoOnly,
    sneak: sneakOk && la.mode === 'adv',
    smite: 0,
    fiend: false,
    off: !!o.off,
    cleave: !!o.cleave,
    savage: !onceUsed(ch, 'savage'),
    reap: !!o.reap,
    whip: o.whip || null,
    ts: o.trueStrike || null,
    tgt: tg ? tg.key : '',
    hxStop: how === 'reaction' && !!a.melee && c.lv('hxguard') >= 3
  };
  // Ursprüngliche Zugmerker und Schadenskontext erhalten; den nächsten Zug nie belasten.
  Object.assign(S.dp, {
    owner: ch,
    localFight: !!ch.play.localFight,
    onceAtAttack: { ...onceMap(ch) },
    fxAtAttack: { ...(ch.play.fx || {}) },
    rageAtAttack: !!ch.play.raging,
    formsAtAttack: Array.isArray(ch.play.hxForms) ? [...ch.play.hxForms] : [],
    ownAtAttack: !offTurn(),
    toothStageAtAttack: hungryToothStage(ch, c, a)
  });
  hxJudgePick(ch, c, a, S.dp);
  const pending = S.dp;
  setTimeout(() => {
    if (S.dp === pending && damagePendingOK(pending, ch)) {
      if (pending.ui === undefined) renderDmgPrompt();
    }
  }, rollHoldMs());
}
/* Waffenangriffe besitzen wie Strahlen eigene UI-Identität. Veraltete oder verdrängte Dialoge
   dürfen weder eine neue Aktion blockieren noch einen anderen Dialog schliessen. */
let dpUiSeq = 0;
function dpVisible(d) {
  return !!d && d.ui !== undefined && promptOpen() && !!$('#prompt [data-dp="' + d.ui + '"]');
}
function dpDiscard(d, notify = false) {
  if (!d || S.dp !== d) return false;
  const shown = dpVisible(d);
  S.dp = null;
  if (shown) orbPrompt('');
  else if (!promptOpen()) {
    clearTimeout(orbPrompt.idle);
    orbPrompt.idle = setTimeout(promptIdle, 300);
  }
  if (notify)
    bannerToast(
      'Angriff abgebrochen',
      'Held, Raum, Kampf oder Dialog wurde gewechselt. Verbrauchte Aktionen bleiben verbraucht.'
    );
  return false;
}
/* RK-01 (Regelprüfung 24.12., SRD 5.2.1): Göttliches Niederstrecken ist ein Zauber (nicht im Kampfrausch, nicht in Tiergestalt
   vor Tierzauber, Druide 18) und gilt für Nahkampfwaffen, auch geworfene */
const MELEE_TOUCH = new Set(['shocking-grasp', 'chill-touch', 'vampiric-touch', 'flame-blade']);
/* Die Waffe oder Hand schlägt zu, nicht der Wirkende: Abstand zum Ziel unbekannt */
const MELEE_SPELL = new Set(['spiritual-weapon', 'arcane-hand', 'arcane-sword', 'conjure-fey']);
const spCmeHtml = (P) =>
  P.fx && P.fx.cme
    ? '<label class="chk"><input type="checkbox" id="spCme" checked> Niedere Elementare: Ziel in deiner 4,5-m-Emanation</label>'
    : '';
function smiteOK(ch, c, a) {
  const P = ch.play;
  return c.lv('pal') >= 2 && (!a.ranged || !!a.thrownMelee) && !P.raging && (!P.ws || c.lv('dru') >= 18);
}
function dpSameTurn(d, ch) {
  return !d.leftTurn && (!d.turnRef || (d.turnRef === turnSt(ch) && d.turnKey === turnKeyNow(ch)));
}
function dpOnceUsed(d, ch, k) {
  return dpSameTurn(d, ch) ? onceUsed(ch, k) : turnTrack() && !!d.onceAtAttack?.[k];
}
function dpOnceMark(d, ch, k) {
  if (dpSameTurn(d, ch)) onceMark(ch, k);
  else if (d.onceAtAttack) d.onceAtAttack[k] = 1;
}
function damagePendingOK(d, ch) {
  if (!d || S.dp !== d) return false;
  if (
    !ch ||
    ch !== cur() ||
    (d.cid && d.cid !== ch.id) ||
    S.chars[ch.id] !== ch ||
    (d.owner && d.owner !== ch) ||
    (d.turnRef &&
      ((!d.owner && !dpSameTurn(d, ch)) ||
        d.combatId !== (S.combat?.active ? S.combat.id : null) ||
        (d.camp !== undefined && d.camp !== S.camp))) ||
    (d.localFight !== undefined && d.localFight !== !!ch.play.localFight) ||
    (d.ui !== undefined && !dpVisible(d)) ||
    (d.ui === undefined && d.promptRev !== undefined && d.promptRev !== (orbPrompt.rev || 0))
  )
    return dpDiscard(d, true);
  if (!dpSameTurn(d, ch)) d.leftTurn = true;
  return true;
}
function dpRefreshTurn() {
  const d = S.dp,
    ch = d && S.chars[d.cid];
  if (d && damagePendingOK(d, ch) && d.ui !== undefined && d.lateUi !== !dpSameTurn(d, ch)) renderDmgPrompt();
}
function dpAwaiting() {
  const d = S.dp;
  return !!d && d.ui === undefined && damagePendingOK(d, S.chars[d.cid]);
}
function dpStamp(d) {
  d.ui = ++dpUiSeq;
  document
    .querySelectorAll(
      '#prompt [data-act^="dp"],#prompt [data-act="hxEdge"],#prompt [data-act="hxSure"],#prompt #hxJudgment,#prompt #hxBlightHit,#prompt #hxBlightMode,#prompt #hxFastMode'
    )
    .forEach((b) => (b.dataset.dp = String(d.ui)));
}
function dpButtonOK(t, ch) {
  const d = S.dp;
  return !!d && t?.dataset?.dp === String(d.ui) && $('#prompt').contains(t) && dpVisible(d) && damagePendingOK(d, ch);
}
/* Scharfe Kante: additiver Bonus, keine Änderung des natürlichen W20. */
function hxEdgeOK(ch, c, d) {
  return !!(
    d &&
    dpSameTurn(d, ch) &&
    d.cid === ch.id &&
    d.hxAttackAction &&
    d.a?.idx !== undefined &&
    c.lv('hxexec') >= 10 &&
    c.subOf('hxexec') === 'headsman' &&
    !offTurn() &&
    !canAct(ch) &&
    !turnSt(ch).hxEdgeUsed &&
    !d.fumble &&
    !d.crit &&
    d.attackRoll?.token &&
    Number.isInteger(d.total)
  );
}
function hxEdgeApply(ch, token) {
  const d = S.dp;
  if (
    !ch ||
    ch !== cur() ||
    !d ||
    !damagePendingOK(d, ch) ||
    !promptOpen() ||
    String(d.attackRoll?.token) !== String(token) ||
    !hxEdgeOK(ch, derive(ch, S.hb), d)
  )
    return false;
  if (
    !window.confirm(
      'Scharfe Kante: Ist das verfehlte Ziel angeschlagen?\n' +
        hxBloodyHint(derive(ch, S.hb)) +
        ' Dein Ergebnis steigt dann um 1.'
    )
  )
    return false;
  turnSt(ch).hxEdgeUsed = true;
  d.total++;
  d.attackRoll.total++;
  d.attackRoll.mod++;
  tLog('Scharfe Kante', 'Angriff ' + (d.total - 1) + ' → ' + d.total + '; natürlicher W20 unverändert.');
  commitChar(ch, false);
  renderDmgPrompt();
  return true;
}
/* Vollstrecker (PO 25.12.): die App zählt die eigenen Waffentreffer je Ziel in diesem Kampf und wählt das passende Urteil vor */
function hxHits(ch, key) {
  const h = ch.play.hxHits;
  if (!key || !onlineFight()) return null;
  return h && h.f === S.combat.id ? Math.max(0, +h.t?.[key] || 0) : 0;
}
function hxHitAdd(ch, c, a, key) {
  if (!key || a.idx === undefined || !c.lv('hxexec') || !onlineFight()) return;
  hxHitSet(ch, key, hxHits(ch, key) + 1);
}
function hxHitSet(ch, key, n) {
  const old = ch.play.hxHits?.f === S.combat.id ? ch.play.hxHits.t : {};
  ch.play.hxHits = { f: S.combat.id, t: { ...old, [key]: n } };
}
/* Bollwerk: in diesem Zug herausgefordert (auch bei geschafftem Rettungswurf); '*' = am Tisch bestimmt */
function hxDareMark(ch, key) {
  const t = turnSt(ch);
  t.hxDare = [...new Set((Array.isArray(t.hxDare) ? t.hxDare : []).concat(key || '*'))].slice(-10);
}
function hxDared(ch, key) {
  const l = turnSt(ch).hxDare;
  return Array.isArray(l) && !offTurn() && (l.includes(key || '*') || l.includes('*') || (!key && l.length > 0));
}
/* Marken eigener Klassen (Fluchmarke, Roter Faden): Ziel merken, damit der Zusatzschaden vorgewählt ist */
function hxMarkSet(ch, k) {
  if (!onlineFight()) return;
  const m = ch.play.hxMk?.f === S.combat.id ? ch.play.hxMk : { f: S.combat.id };
  ch.play.hxMk = { ...m, [k]: S.tgt || '' };
}
/* Audit 27.12.: ohne gewähltes Ziel blieb die Marke leer, und kein Treffer wählte den Zusatzschaden vor */
function hxMarkAsk(ch, k, what) {
  hxMarkSet(ch, k);
  if (!tgtNpc(S.tgt))
    dmgTgtAsk(what + ': Wen markierst du?', (key) => {
      if (!key) return;
      S.tgt = key;
      ch.play.hxMk = { ...ch.play.hxMk, [k]: key };
      commitChar(ch, false);
    });
}
/* Schwächender Faden (Aderkunde 3): −1W4 auf Rettungswürfe der markierten Kreatur; steht jetzt in der Anfrage an die SL */
const bwWeak = (ch, c) =>
  c.lv('bw') >= 3 && c.subOf('bw') === 'vein' && hxMarked(ch, 'bw', S.tgt)
    ? '; Schwächender Faden: Rettungswurf −1W4'
    : '';
const hxMarked = (ch, k, key) => !!key && onlineFight() && ch.play.hxMk?.f === S.combat.id && ch.play.hxMk[k] === key;
/* Treffer dieses Vollstreckers am Ziel; beim Nachsetzen gilt das neue Ziel schon als angeschlagen */
function hxHitsAt(ch, d) {
  const n = hxHits(ch, d.tgt);
  return d.reap ? Math.max(1, n || 0) : n;
}
function hxJudgeKey(ch, c, d) {
  const n = hxHitsAt(ch, d);
  return n === null ? '' : HX_JUDGE_KEYS[Math.min(n, hxJudgeSteps(c.lv('hxexec')).length - 1)];
}
function hxJudgePick(ch, c, a, d) {
  /* F2-08: Wer die Klinge gewählt hat, bekommt ihren Würfel ohne weiteren Tipp; ebenso Wachthieb gegen ein herausgefordertes Ziel */
  const weapon = a.idx !== undefined && !a.ws,
    rune =
      weapon && (c.optSets || []).some((o) => o.key === 'runes' && o.active.some((r) => RUNES[r]?.[1] === 'Waffe')),
    pick = {
      hx_form_blade: true,
      hx_guard_strike: hxDared(ch, d.tgt),
      rkklinge: rune,
      rkschlag: rune,
      rkversetz: rune,
      rkglut: weapon,
      rktitan: true,
      urbestie: !!a.claw,
      mamod: weapon,
      maover: hxOverloadOK(a),
      fkmark: weapon && hxMarked(ch, 'fk', d.tgt),
      bwfaden: hxMarked(ch, 'bw', d.tgt),
      fkshade: weapon && !!turnSt(ch).hxShade
    };
  for (const y of d.fumble ? [] : c.dmgExtras)
    if (
      pick[y.k] === true &&
      !(d.xd || []).includes(y.k) &&
      hxExtraEligible(y, a, ch, d) &&
      !dpOnceUsed(d, ch, 'xd_' + hxExtraKey(y, d))
    )
      d.xd.push(y.k);
  const x = c.lv('hxexec') && !d.fumble && c.dmgExtras.find((y) => y.k === hxJudgeKey(ch, c, d));
  if (x && hxExtraEligible(x, a, ch, d) && !dpOnceUsed(d, ch, 'xd_' + hxExtraKey(x, d))) d.xd.push(x.k);
  /* Befall gehört zum ersten Treffer im Zug: vorgewählt, solange dafür kein anderer Befall enden muss */
  if (
    c.lv('hxblight') &&
    d.hxBlight === undefined &&
    hxBlightHitOK(ch, c, a, d) &&
    (!onlineFight() || (d.tgt && hxBlightOwn(d.tgt).length) || hxBlightOwn().length < hxBlightLimit(c.lv('hxblight')))
  )
    d.hxBlight = true;
}
/* Überladene Geschosse (Maschinist ab 5) */
const hxOverloadOK = (a) =>
  /armbrust|pistole|muskete|schockhandschuh/i.test(String(a.name || '') + ' ' + (a.wid || ''));
/* Letzter Widerstand (Vollstrecker 15): Fehlschlag gegen ein angeschlagenes Ziel zählt als Treffer, kein kritischer */
function hxSureOK(ch, c, d) {
  const r = c.res.find((x) => x.k === 'hxe_sure'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  return !!(
    d &&
    r &&
    u !== null &&
    u < r.max &&
    dpSameTurn(d, ch) &&
    d.cid === ch.id &&
    d.a?.idx !== undefined &&
    !canAct(ch) &&
    !d.fumble &&
    !d.crit &&
    !d.hxSure &&
    hxHits(ch, d.tgt) !== 0 &&
    d.attackRoll?.token
  );
}
function hxSureApply(ch, token) {
  const d = S.dp;
  if (
    !ch ||
    ch !== cur() ||
    !d ||
    !damagePendingOK(d, ch) ||
    !promptOpen() ||
    String(d.attackRoll?.token) !== String(token)
  )
    return false;
  const c = derive(ch, S.hb);
  if (!hxSureOK(ch, c, d)) return false;
  if (
    !hxHits(ch, d.tgt) &&
    !window.confirm('Letzter Widerstand: Ist das verfehlte Ziel angeschlagen?\n' + hxBloodyHint(c))
  )
    return false;
  ch.play.res.hxe_sure = (+ch.play.res.hxe_sure || 0) + 1;
  d.hxSure = true;
  tLog('Letzter Widerstand', 'Der verfehlte Angriff trifft doch (kein kritischer Treffer).');
  commitChar(ch, false);
  renderDmgPrompt();
  return true;
}
const hxSwingN = (l) => (l >= 18 ? 3 : l >= 14 ? 2 : 1);
/* Formwandler (PO 27.12.): Jagdinstinkt und Fremde Glieder standen nur im Text; der Rettungswurf geht jetzt an die SL */
function hxFormHit(ch, c, a, d) {
  const l = c.lv('hxform'),
    sub = c.subOf('hxform'),
    on = (f) => (d.formsAtAttack || []).includes(f);
  if (l < 3 || d.fumble || offTurn() || onceUsed(ch, 'hx_form_hit') || !(a.melee || a.ws)) return [];
  if (sub === 'wild' && on('Klinge')) return [['form_prone', 'Jagdinstinkt: umwerfen (STÄ-Rettungswurf)']];
  if (sub === 'horror' && on('Greifer')) return [['form_pull', 'Fremde Glieder: 1,5 m heranziehen (STÄ-Rettungswurf)']];
  return [];
}
function hxJudgmentChoices(ch, c, a, d) {
  return hxFormHit(ch, c, a, d).concat(hxJudgeFollow(ch, c, a, d));
}
function hxJudgeFollow(ch, c, a, d) {
  const l = c.lv('hxexec'),
    sub = c.subOf('hxexec'),
    x = (c.dmgExtras || []).find((y) => hxWounded(y.k) && (d.xd || []).includes(y.k));
  if (!x || !hxExtraEligible(x, a, ch, d) || onceUsed(ch, 'xd_' + hxExtraKey(x, d)) || d.fumble) return [];
  const out = [];
  const r = c.res.find((y) => y.k === 'hxe_swing'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  if (sub === 'reaper' && l >= 10 && u !== null && u < r.max && !onceUsed(ch, 'hx_swing'))
    out.push(['swing', 'Schwung (' + hxSwingN(l) + 'W' + x.s + ' an ein zweites Ziel)']);
  if (sub === 'tormentor' && l >= 3) {
    out.push([
      'pressure',
      'Druckpunkt: Nachteil auf ' +
        (l >= 14 ? 'alle Angriffe' : 'den nächsten Angriff') +
        (l >= 6 ? ', keine Reaktionen, halbe Heilung' : '') +
        (l >= 10 ? ', −4,5 m' : '')
    ]);
  }
  return out;
}
function hxJudgmentHtml(ch, c, a, d) {
  const opts = hxJudgmentChoices(ch, c, a, d);
  /* Audit 27.12.: kostenlose Wirkungen (Umwerfen, Heranziehen, Druckpunkt) sind am Tisch vorgewählt */
  if (d.hxJudgment === undefined && slAtTable()) d.hxJudgment = opts.find(([k]) => k !== 'swing')?.[0];
  return opts.length
    ? '<label class="burst-type">' +
        (/^form_/.test(opts[0][0]) ? 'Treffer-Effekt' : 'Urteil – optionaler Folgeeffekt') +
        ' <select id="hxJudgment"><option value="">Keiner</option>' +
        opts
          .map(
            ([k, n]) =>
              '<option value="' + k + '"' + (d.hxJudgment === k ? ' selected' : '') + '>' + esc(n) + '</option>'
          )
          .join('') +
        '</select></label>'
    : '';
}
/* PO 27.12.: Flüche stehen dort, wo man sie braucht – im Trefferfenster. Ein Tipp merkt den Fluch vor, der Schaden kommt zuerst. */
function fkCurseHtml(ch, c, a, d) {
  const o = c.lv('fk') >= 2 && !d.fumble && a.idx !== undefined && c.optSets.find((x) => x.key === 'curses');
  if (!o || (onlineFight() && ch.play.hxMk?.f === S.combat.id && !hxMarked(ch, 'fk', d.tgt))) return '';
  if (d.curse) return '<p>Vorgemerkt: ' + esc(d.curse) + '. Wirkt nach dem Schaden.</p>';
  if (typeof optInfo !== 'function') return '';
  const list = o.use
    .map((k) => o.items.find((x) => x.k === k))
    .filter((it) => {
      const i = optInfo(ch, c, o, it);
      return i.available && i.act === 'f' && !i.empty;
    });
  if (!list.length) return '';
  const extra = fkCritCurse(ch, c) || (c.lv('fk') >= 3 && c.subOf('fk') === 'judge');
  return (
    '<p>' +
    (extra ? 'Fluch zusätzlich auslösen:' : 'Fluch statt Fluchschaden:') +
    '</p><div class="chips">' +
    list
      .map(
        (it) =>
          '<button class="chip" title="' +
          esc(it.text) +
          '" data-act="optUse" data-set="curses" data-arg="' +
          esc(it.k) +
          '">' +
          esc(it.name.replace(/^Fluch der /, '').replace(/^Fluch des (.+)s$/, '$1')) +
          '</button>'
      )
      .join('') +
    '</div>'
  );
}
function renderDmgPrompt() {
  const d = S.dp;
  if (!d) return orbPrompt('');
  const ch = S.chars[d.cid] || (!d.cid ? cur() : null);
  if (!damagePendingOK(d, ch)) return;
  if (ch) openSave('dp', d);
  const c = derive(ch, S.hb);
  const a = d.a || c.attacks[d.i];
  const P = ch.play;
  const inF = inFight(ch);
  const late = !dpSameTurn(d, ch);
  const fxP = late && d.fxAtAttack ? { ...P, fx: d.fxAtAttack, raging: d.rageAtAttack } : P;
  d.lateUi = late;
  const opts = [];
  const tooth = late ? (d.toothStageAtAttack ?? 0) : hungryToothStage(ch, c, a);
  if (tooth >= 2) {
    const used = dpOnceUsed(d, ch, 'fc_tooth');
    opts.push(
      chip(
        d.tooth !== false && !used,
        'Hungriger Zahn +' +
          (tooth === 2 ? '1W6' : tooth === 3 ? '1W8' : '2W8') +
          ' nekrotisch' +
          (used ? ' – schon genutzt' : ''),
        'data-act="dpT" data-arg="tooth"',
        used
      )
    );
    if (d.tooth === undefined) d.tooth = true;
  }
  if (a.vers) {
    if (ch.shield) d.two = false;
    opts.push(
      chip(
        d.two,
        'Zweihändig geführt (' + a.vers + ')' + (ch.shield ? ' – nicht mit Schild' : ''),
        'data-act="dpT" data-arg="two"',
        !!ch.shield
      )
    );
  }
  if (c.lv('rog') && (a.finesse || (a.ranged && !a.thrown))) {
    const used = dpOnceUsed(d, ch, 'sneak');
    const dis = d.mode === 'dis';
    opts.push(
      chip(
        d.sneak,
        'Hinterhältiger Angriff ' +
          c.sneak +
          (used
            ? ' – in diesem Zug schon genutzt'
            : dis
              ? ' – nicht mit Nachteil'
              : d.mode === 'adv'
                ? ''
                : ' (nur mit Verbündetem neben dem Ziel)'),
        'data-act="dpT" data-arg="sneak"',
        used || dis
      )
    );
  }
  if (d.autoCrit && !d.fumble)
    opts.push(
      chip(d.crit, 'Ziel gelähmt/bewusstlos: Nahkampftreffer aus 1,5 m ist kritisch', 'data-act="dpT" data-arg="crit"')
    );
  if (a.light && !d.cleave)
    opts.push(
      chip(
        d.off,
        'Zusatzangriff mit Zweitwaffe',
        'data-act="dpT" data-arg="off" title="Ohne Attributsmodifikator, ausser mit Kampf mit zwei Waffen"'
      )
    );
  if (a.idx !== undefined && c.feats.some((x) => x.id === 'savage')) {
    const used = dpOnceUsed(d, ch, 'savage');
    opts.push(
      chip(
        d.savage && !used,
        'Wilder Angreifer (1× pro Zug)' + (used ? ' – schon genutzt' : ''),
        'data-act="dpT" data-arg="savage"',
        used
      )
    );
  }
  if (
    c.critMark &&
    !d.attackRoll?.artificial &&
    !d.fumble &&
    (d.crit0 === undefined ? !d.crit : !d.crit0) &&
    d.nat >= c.critMark
  )
    opts.push(
      chip(d.crit, 'Gegen ' + c.critMarkLabel + ': kritisch (' + c.critMark + '+)', 'data-act="dpT" data-arg="crit"')
    );
  if (
    c.lv('hxexec') >= 14 &&
    c.subOf('hxexec') === 'headsman' &&
    a.idx !== undefined &&
    !d.attackRoll?.artificial &&
    !d.fumble &&
    !d.crit0 &&
    d.nat === 19
  ) {
    /* gezähltes Ziel: kritisch ist vorgewählt */
    if (d.hx19 === undefined) {
      d.hx19 = true;
      if (hxHits(ch, d.tgt) > 0) d.crit = true;
    }
    opts.push(chip(d.crit, 'Scharfrichter: Ziel schon von dir getroffen (kritisch)', 'data-act="dpT" data-arg="crit"'));
  }
  const bo =
    !late && typeof boostOpts === 'function'
      ? boostOpts(c, 'attack').filter((x) => boostOptionOK(d.attackRoll, x, d.fumble))
      : [];
  const bown = bo.filter((x) => !x.ext);
  const bext = bo.filter((x) => x.ext && ['xW4', 'xW6', 'xW8'].includes(x.k));
  if (!late && (!d.fumble || bown.some((x) => x.how !== 'add')) && (bown.length || bext.length))
    opts.push(
      (bown.length ? '<span class="bsep">Nachbessern:</span>' : '') +
        bown
          .map(
            (x) =>
              '<button class="chip" data-act="boostAtk" data-arg="' +
              esc(x.k + ':' + (d.attackRoll?.token || '')) +
              '">' +
              esc(x.label) +
              '</button>'
          )
          .join('') +
        /* Lean 27.12.: fremde Zusatzwürfel nur auf Wunsch (PO: «Wurf verbessern» nur über ＋) */
        (bext.length
          ? '<details class="bext"><summary class="chip">＋ Nachbessern</summary><span>' +
            bext
              .map(
                (x) =>
                  '<button class="chip" data-act="boostAtk" data-arg="' +
                  esc(x.k + ':' + (d.attackRoll?.token || '')) +
                  '">' +
                  x.label +
                  '</button>'
              )
              .join('') +
            '</span></details>'
          : '')
    );
  /* Vollstrecker: hat die App schon Treffer an diesem Ziel gezählt, steht nur das passende Urteil da */
  const judge = hxHitsAt(ch, d) ? hxJudgeKey(ch, c, d) : '';
  (c.dmgExtras || [])
    .filter((x) => hxExtraEligible(x, a, ch, d) && (!judge || x.hxGroup !== 'hxexec' || x.k === judge))
    .forEach((x) => {
      const r = x.res && c.res.find((y) => y.k === x.res);
      const left = r ? r.max - (+P.res[x.res] || 0) : 1;
      const used = !XD_MULTI.has(x.k) && dpOnceUsed(d, ch, 'xd_' + hxExtraKey(x, d));
      opts.push(
        chip(
          (d.xd || []).includes(x.k) && !used,
          esc(x.label) +
            (x.n ? ' +' + x.n + 'W' + x.s : '') +
            (x.flat ? ' +' + x.flat : '') +
            (used ? ' – schon genutzt' : ''),
          'data-act="dpX" data-arg="' + esc(x.k) + '"',
          !left || used
        )
      );
    });
  for (const [k, R] of Object.entries(RIDERS))
    if (fxP.fx && fxP.fx[k] && (k !== 'ewpn' || a.idx !== undefined)) {
      const on = d['r_' + k] !== false;
      opts.push(
        chip(
          on,
          R.tag + ' +' + R.n(+fxP.fx[k + '_L'] || 1) + 'W' + R.s + (R.ask ? ' (' + R.ask + '?)' : ''),
          'data-act="dpR" data-arg="' + esc(k) + '"'
        )
      );
    }
  if (fxP.fx && fxP.fx.hm) {
    const ok = markOk(fxP, 'hm', d.tgt);
    const on = ok && d.hm !== false;
    d.hm = on;
    opts.push(
      chip(
        on,
        'Mal des Jägers +1W' +
          (c.lv('ran') >= 20 ? 10 : 6) +
          (fxP.fx.hmTgt ? ' (auf ' + partName(fxP.fx.hmTgt) + ')' : ' (gegen das markierte Ziel)') +
          (ok ? '' : ' – nicht das markierte Ziel'),
        'data-act="dpT" data-arg="hm"',
        !ok
      )
    );
  }
  if (fxP.fx && fxP.fx.hex) {
    const ok = markOk(fxP, 'hex', d.tgt);
    const on = ok && d.hex !== false;
    d.hex = on;
    opts.push(
      chip(
        on,
        'Verhexen +1W6' +
          (fxP.fx.hexTgt ? ' (auf ' + partName(fxP.fx.hexTgt) + ')' : ' (gegen das verhexte Ziel)') +
          (ok ? '' : ' – nicht das verhexte Ziel'),
        'data-act="dpT" data-arg="hex"',
        !ok
      )
    );
  }
  let smite = '';
  if (!late && smiteOK(ch, c, a)) {
    const lv = slotLevels(c, getSpell('divine-smite'));
    const free = c.res.find((r) => r.k === 'smite');
    const freeLeft = free ? free.max - (+P.res.smite || 0) : 0;
    const pa = pactAvail(c, getSpell('divine-smite'));
    const choices = (freeLeft ? [['free', 'Gratis (Grad 1)']] : [])
      .concat(lv.map((g) => [String(g), 'Grad ' + g]))
      .concat(pa ? [['pact', 'Paktplatz (Grad ' + pa + ')']] : []);
    const sBlock = inF && rule('strict') ? (tLeft(ch, 'b') <= 0 ? 'Bonusaktion schon verbraucht' : canAct(ch)) : null;
    const slotBlock = inF && rule('strict') && turnTrack() && turnSt(ch).slotSpell && !offTurn();
    const ch2 = sBlock ? [] : slotBlock ? choices.filter(([v]) => v === 'free') : choices;
    if (choices.length && !ch2.length)
      smite =
        '<div class="dpsm"><span>Göttliches Niederstrecken: nicht möglich – ' +
        esc(sBlock || 'in diesem Zug wurde schon ein Zauberplatz verbraucht') +
        '.</span></div>';
    else if (ch2 !== choices) {
      const keep = ch2.slice();
      choices.length = 0;
      choices.push(...keep);
    }
    if (choices.length && !smite)
      smite =
        '<div class="dpsm"><span>Göttliches Niederstrecken (Bonusaktion):</span>' +
        chip(!d.smite, 'Nein', 'data-act="dpSmite" data-arg="0"') +
        choices
          .map(([v, l]) => chip(String(d.smite) === v, l, 'data-act="dpSmite" data-arg="' + esc(v) + '"'))
          .join('') +
        (d.smite ? chip(d.fiend, 'Gegen Unhold/Untoten (+1W8)', 'data-act="dpT" data-arg="fiend"') : '') +
        '</div>';
  }
  const fx = [];
  if (fxP.fx && fxP.fx.df && a.idx !== undefined) fx.push('Göttliche Gunst');
  if (fxP.raging && a.rage) fx.push('Kampfrausch +' + c.rageDmg);
  if (a.mastery && MASTERY[a.mastery]) fx.push('Meisterschaft ' + MASTERY[a.mastery][0]);
  if (d.ts) fx.push('Treffsicherheit');
  if (c.lv('pal') >= 11 && (!a.ranged || a.thrownMelee)) fx.push('Strahlende Schläge');
  orbPrompt(
    '<div class="pr resolution-card dp-card' +
      (d.crit ? ' crit' : '') +
      '"><b>' +
      esc(a.name) +
      ': ' +
      (d.crit && !(d.autoCrit && !d.crit0) ? 'Kritischer Treffer! ' : '') +
      'Angriff ' +
      d.total +
      '</b><p>' +
      (d.crit
        ? d.autoCrit && !d.crit0
          ? /* NT-36: gelähmt oder bewusstlos heisst kritisch, wenn der Angriff trifft – nicht automatisch getroffen */
            'Trifft das die RK des Ziels? ' +
            slTag() +
            ' Wenn ja, ist es ein kritischer Treffer (Ziel gelähmt oder bewusstlos).'
          : 'Alle Schadenswürfel werden verdoppelt.'
        : d.fumble
          ? 'Eine natürliche 1 verfehlt immer.'
          : d.hxSure
            ? 'Letzter Widerstand: Der Angriff trifft.'
            : 'Trifft das die RK des Ziels? ' + slTag() + '') +
      (fx.length ? ' Automatisch dabei: ' + fx.join(', ') + '.' : '') +
      '</p>' +
      (opts.length ? '<div class="chips">' + opts.join('') + '</div>' : '') +
      (late ? '' : fcAttackItemHtml(ch, d.attackRoll, 'weapon')) +
      (hxEdgeOK(ch, c, d)
        ? '<button class="btn sm ghost" data-act="hxEdge" data-arg="' +
          d.attackRoll.token +
          '">Scharfe Kante: +1 bei Fehlschlag (SL)</button>'
        : '') +
      (hxSureOK(ch, c, d)
        ? '<button class="btn sm ghost" data-act="hxSure" data-arg="' +
          d.attackRoll.token +
          '">Verfehlt? Letzter Widerstand: trifft doch (1×)</button>'
        : '') +
      smite +
      (late ? '' : fkCurseHtml(ch, c, a, d)) +
      (late
        ? '<p>Vorheriger Zug: Treffer wird abgeschlossen. Zeitgebundene Folgefähigkeiten prüft die SL; keine neue Aktion wird verbraucht.</p>'
        : hxJudgmentHtml(ch, c, a, d) + hxBlightHtml(ch, c, a, d)) +
      '<div class="chips end"><button class="btn" data-act="dpRoll"' +
      (d.fumble ? ' disabled' : '') +
      '>' +
      (d.crit ? 'Kritischen Schaden würfeln' : 'Treffer – Schaden würfeln') +
      '</button><button class="btn ghost" data-act="dpMiss">Verfehlt</button><button class="btn ghost quietb" data-act="dpCancel">Verwerfen</button></div></div>'
  );
  dpStamp(d);
}
function dmgRoll(ch) {
  const d = S.dp;
  if (!pendingOwnerOK(d, 'Schadenswurf') || !ch || ch !== cur() || d.fumble || !damagePendingOK(d, ch)) return;
  if (echtPeekBad(0, 1, 9999)) return; /* PL-01: Grobprüfung vor jedem Verbrauch; Bereich prüft rollParts */
  const c = derive(ch, S.hb);
  const a = d.a || c.attacks[d.i];
  const P = ch.play;
  const late = !dpSameTurn(d, ch);
  const fxP = late && d.fxAtAttack ? { ...P, fx: d.fxAtAttack, raging: d.rageAtAttack } : P;
  if (d.tgt && onlineFight() && !order().some((x) => x.key === d.tgt)) {
    d.tgt = '';
    bannerToast('Ziel nicht mehr im Kampf', 'Zielgebundene Boni entfallen.');
  }
  const fast = late ? '' : $('#hxFastMode')?.value || '',
    fastEligible = !late && hxFastOK(ch, c, a, d);
  if (fast && (!fastEligible || !['spread', 'burst'].includes(fast) || !hxBlightHitOK(ch, c, a, d))) return;
  const blightMode = late ? '' : $('#hxBlightMode')?.value || '';
  if (fast && blightMode) {
    bannerToast('Schneller Befall', 'Wähle entweder Schneller Befall oder die andere Folgefähigkeit.');
    return;
  }
  if (
    blightMode &&
    (!hxBlightModes(ch, c, a, d).some((x) => x[0] === blightMode) ||
      (!blightMode.startsWith('weak_') &&
        !(d.tgt && onlineFight() && hxBlightOwn(d.tgt).length) &&
        !window.confirm(
          'SL: Ist das Ziel schon von dir befallen?\nDie Folgefähigkeit wirkt nur auf ein lebendes, befallenes Ziel.'
        )))
  )
    return;
  const blight =
    !late &&
    !['weak_move', 'weak_react', 'weak_both'].includes(blightMode) &&
    (!!$('#hxBlightHit')?.checked || !!fast) &&
    hxBlightHitOK(ch, c, a, d) &&
    (slAtTable() ||
      window.confirm('SL: Befall auf das Ziel legen?\nNur bei einem lebenden Feind, der den Treffer überlebt.'));
  const judgment = late ? '' : $('#hxJudgment')?.value || '';
  if (judgment && !hxJudgmentChoices(ch, c, a, d).some((x) => x[0] === judgment)) {
    bannerToast('Urteil', 'Folgeeffekt nicht mehr verfügbar.');
    renderDmgPrompt();
    return;
  }
  if (
    judgment === 'swing' &&
    !slAtTable() &&
    !window.confirm(
      'Schwung: Steht eine zweite feindliche Kreatur höchstens ' +
        (c.lv('hxexec') >= 14 ? '3' : '1,5') +
        ' m vom Ziel entfernt?\nSie bekommt den Schwung-Schaden; die SL bestätigt.'
    )
  )
    return;
  if (
    judgment &&
    judgment !== 'swing' &&
    !/^form_/.test(judgment) &&
    !slAtTable() &&
    !window.confirm(
      'Urteil mit Folgeeffekt: Ist das Ziel angeschlagen?\n' +
        hxBloodyHint(c) +
        ' Es muss ein Feind bei Bewusstsein sein.'
    )
  )
    return;
  const parts = [];
  let flat = a.dmod;
  const once = [];
  /* R-05 (Grossaudit): beim zweiten Ziel entfällt nur ein positiver Attributsmodifikator, magische Boni bleiben */
  if (d.cleave) flat -= Math.max(0, +c.mod[a.ab] || 0);
  const base = dieOf(d.two && a.vers && !ch.shield ? a.vers : a.die);
  const gwf = c.feats.some((x) => x.id === 'fs-gwf') && a.gwf && (a.twoOnly || d.two);
  const sav = a.idx !== undefined && d.savage && c.feats.some((x) => x.id === 'savage') && !dpOnceUsed(d, ch, 'savage');
  if (sav) once.push('savage');
  if (base) parts.push({ n: base.n, s: base.s, tag: a.name.replace(/ \+\d$/, ''), gwf, savage: sav });
  if (d.ts) {
    const tsd = spellDice(getSpell('true-strike'), 0, c, d.ts.mod);
    const m2 = tsd && /^(\d+)W(\d+)/.exec(tsd);
    if (m2) parts.push({ n: +m2[1], s: +m2[2], tag: 'Treffsicherheit (gleissend)' });
  }
  if (a.duel && (d.two || d.off)) flat -= a.duel;
  /* Zusatzangriff mit leichter Waffe: nur ein positiver Attributsmodifikator entfällt, magische Boni bleiben */
  if (d.off && !c.feats.some((x) => x.id === 'fs-twf')) flat -= Math.max(0, +c.mod[a.ab] || 0);
  const tooth = late ? (d.toothStageAtAttack ?? 0) : hungryToothStage(ch, c, a);
  if (tooth >= 2 && d.tooth !== false && !dpOnceUsed(d, ch, 'fc_tooth')) {
    parts.push({
      n: tooth === 4 ? 2 : 1,
      s: tooth === 2 ? 6 : 8,
      tag: 'Hungriger Zahn (nekrotisch)',
      dtype: 'Nekrotisch'
    });
    once.push('fc_tooth');
  }
  if (fxP.raging && a.rage) flat += c.rageDmg;
  if (
    d.sneak &&
    c.lv('rog') &&
    (a.finesse || (a.ranged && !a.thrown)) &&
    !dpOnceUsed(d, ch, 'sneak') &&
    d.mode !== 'dis'
  ) {
    parts.push({ n: Math.ceil(c.lv('rog') / 2), s: 6, tag: 'Hinterhältig' });
    once.push('sneak');
  }
  if (fxP.fx && fxP.fx.hm && d.hm !== false && markOk(fxP, 'hm', d.tgt))
    parts.push({ n: 1, s: c.lv('ran') >= 20 ? 10 : 6, tag: 'Mal des Jägers', ty: 'Energie' });
  if (fxP.fx && fxP.fx.df && a.idx !== undefined) parts.push({ n: 1, s: 4, tag: 'Göttliche Gunst', ty: 'Gleissend' });
  for (const [k, R] of Object.entries(RIDERS))
    if (fxP.fx && fxP.fx[k] && (k !== 'ewpn' || a.idx !== undefined) && d['r_' + k] !== false)
      parts.push({ n: R.n(+fxP.fx[k + '_L'] || 1), s: R.s, tag: R.tag, ty: R.ty });
  if (fxP.fx && fxP.fx.hex && d.hex !== false && markOk(fxP, 'hex', d.tgt))
    parts.push({ n: 1, s: 6, tag: 'Verhexen (nekrotisch)', ty: 'nekrotisch' });
  if (c.lv('pal') >= 11 && (!a.ranged || a.thrownMelee))
    parts.push({ n: 1, s: 8, tag: 'Strahlende Schläge', ty: 'Gleissend' });
  let smiteNote = '';
  const hxGroups = new Set();
  let hxJudged = null;
  for (const x of (c.dmgExtras || []).filter((y) => (d.xd || []).includes(y.k) && hxExtraEligible(y, a, ch, d))) {
    if (x.hxGroup) {
      if (hxGroups.has(x.hxGroup)) continue;
      hxGroups.add(x.hxGroup);
    }
    if (!XD_MULTI.has(x.k)) {
      if (dpOnceUsed(d, ch, 'xd_' + hxExtraKey(x, d))) continue;
      /* Klinge des Formwandlers ab 11: zweimal pro Zug, erst der zweite Treffer sperrt */
      const ok1 = 'xd_' + hxExtraKey(x, d) + '_1';
      once.push(x.twice && !dpOnceUsed(d, ch, ok1) ? ok1 : 'xd_' + hxExtraKey(x, d));
    }
    if (x.res) {
      const r = c.res.find((y) => y.k === x.res);
      const used = +P.res[x.res] || 0;
      if (!r || used >= r.max) continue;
      P.res[x.res] = used + 1;
      smiteNote += ' · ' + r.n + ' verbraucht';
    }
    if (x.hpCost) {
      P.hp = Math.max(1, (P.hp ?? c.hpMax) - x.hpCost);
      smiteNote += ' · Blutzoll: ' + x.hpCost + ' TP geopfert';
    }
    if (x.hxGroup === 'hxexec') hxJudged = x.k;
    if (x.n)
      parts.push({
        n: x.n,
        s: x.s,
        ...(x.ty ? { ty: x.ty } : {}),
        hxFloor2: x.hxGroup === 'hxexec' && c.lv('hxexec') >= 15 && x.k !== 'hx_exec_full',
        tag: x.label.replace(/ \(.*\)$/, '') + (x.note ? ' (' + x.note + ')' : '')
      });
    if (x.flat) flat += x.flat;
  }
  if (d.smite) {
    const inF = inFight(ch);
    const so = late || (inF && rule('strict') && offTurn());
    const sb = inF && rule('strict') && (tLeft(ch, 'b') <= 0 || canAct(ch));
    const sl = inF && rule('strict') && turnTrack() && d.smite !== 'free' && turnSt(ch).slotSpell && !offTurn();
    if (so || sb || sl) {
      smiteNote +=
        ' · Niederstrecken nicht möglich (' +
        (so
          ? 'nicht dein Zug – Bonusaktion nur im eigenen Zug'
          : sb
            ? 'keine Bonusaktion'
            : 'schon ein Zauberplatz in diesem Zug') +
        ')';
      d.smite = 0;
    }
  }
  if (d.smite) {
    const sp = getSpell('divine-smite'),
      free = c.res.find((r) => r.k === 'smite');
    const valid =
      smiteOK(ch, c, a) &&
      sp &&
      (d.smite === 'free'
        ? free && (+P.res.smite || 0) < free.max
        : d.smite === 'pact'
          ? pactAvail(c, sp) > 0
          : slotLevels(c, sp).includes(+d.smite));
    if (!valid) {
      smiteNote += ' · Niederstrecken nicht möglich (kein gültiger Zauberplatz oder keine freie Anwendung)';
      d.smite = 0;
    }
  }
  if (d.smite) {
    let lvl = 1;
    if (d.smite === 'free') {
      P.res.smite = (+P.res.smite || 0) + 1;
      smiteNote = ' · freies Niederstrecken verbraucht';
    } else if (d.smite === 'pact') {
      lvl = c.spell.pact.lvl;
      P.pact = (+P.pact || 0) + 1;
      smiteNote = ' · Paktplatz (Grad ' + lvl + ') für Niederstrecken verbraucht';
    } else {
      lvl = +d.smite;
      P.slots[lvl] = (+P.slots[lvl] || 0) + 1;
      smiteNote = ' · Platz Grad ' + lvl + ' für Niederstrecken verbraucht';
    }
    parts.push({ n: 1 + lvl + (d.fiend ? 1 : 0), s: 8, tag: 'Niederstrecken', ty: 'Gleissend' });
    /* NT-93 (Nutzertest 25.12.): bei lockeren Regeln derselbe Hinweis wie bei jeder anderen Bonusaktion */
    if (inFight(ch) && !rule('strict')) {
      const why = [
        tLeft(ch, 'b') <= 0 ? 'Bonusaktion schon verbraucht' : '',
        d.smite !== 'free' && turnTrack() && turnSt(ch).slotSpell && !offTurn() ? 'zweiter Zauberplatz im Zug' : ''
      ].filter(Boolean);
      if (why.length) {
        bannerToast(why[0], 'Göttliches Niederstrecken wurde trotzdem ausgeführt (Regeln locker).');
        ruleNote(ch, why[0], 'Göttliches Niederstrecken: ' + why.join(', ') + '.', false);
      }
    }
    if (typeof tSpend === 'function') tSpend(ch, 'b', 'Göttliches Niederstrecken', true);
    if (d.smite !== 'free' && !offTurn()) turnSt(ch).slotSpell = true;
  }
  if (d.crit)
    parts.forEach((p) => {
      p.n *= 2;
    });
  if (d.runeHit) parts.push(d.runeHit); /* Glutrune: nicht kritisch, eigene Schadensart */
  const r = rollParts(parts, flat);
  const toothRolled = parts.some((p) => p.dtype === 'Nekrotisch');
  const toothAmount = (r.groups || [])
    .filter((g) => g.dtype === 'Nekrotisch')
    .reduce((sum, g) => sum + g.rolls.reduce((a, b) => a + b, 0), 0);
  r.total = Math.max(r.real ? 0 : toothAmount, r.total);
  once.forEach((k) => dpOnceMark(d, ch, k));
  if (
    hxWounded(hxJudged) &&
    c.lv('hxexec') >= 6 &&
    c.subOf('hxexec') === 'headsman' &&
    !dpOnceUsed(d, ch, 'hx_steadfast')
  ) {
    dpOnceMark(d, ch, 'hx_steadfast');
    P.temp = Math.max(+P.temp || 0, c.pb);
    tLog('Unnachgiebig', 'Temporäre TP in Höhe des ÜB (' + c.pb + '); höherer vorhandener Wert bleibt erhalten.');
  }
  let swing = 0;
  if (judgment === 'swing') {
    P.res.hxe_swing = (+P.res.hxe_swing || 0) + 1;
    onceMark(ch, 'hx_swing');
    rollDmg(
      hxSwingN(c.lv('hxexec')) + 'W' + HX_DIE(c.lv('hxexec')),
      'Schwung – zweites Ziel (' + a.dtype + ', kein kritischer Schaden; SL wendet an)'
    );
    swing = Number(S.log[0]?.total) || 0;
  }
  let press = d.whip
    ? {
        label: 'Wasserpeitsche',
        ab: 'STÄ',
        dc: 8 + c.pb + c.mod.wis,
        conds: d.whip === 'prone' ? ['prone'] : [],
        fx: d.whip === 'prone' ? '' : 'bis zu 3 m herangezogen'
      }
    : null;
  if (judgment.startsWith('form_')) {
    onceMark(ch, 'hx_form_hit');
    press = {
      label: judgment === 'form_prone' ? 'Jagdinstinkt' : 'Fremde Glieder',
      ab: 'STÄ',
      dc: 8 + c.pb + c.mod.con,
      conds: judgment === 'form_prone' ? ['prone'] : [],
      fx: judgment === 'form_prone' ? '' : '1,5 m herangezogen'
    };
  }
  if (judgment === 'pressure') {
    const l = c.lv('hxexec');
    press = {
      label: 'Druckpunkt',
      ab: 'KON',
      dc: 8 + c.pb + c.mod[a.ab === 'dex' ? 'dex' : 'str'] + (l >= 18 ? 2 : 0),
      conds: [],
      dur: 'next',
      fx:
        (l >= 14 ? 'Nachteil auf alle Angriffe' : 'Nachteil auf den nächsten Angriff') +
        (l >= 6 ? ', keine Reaktionen, Heilung halbiert' : '') +
        (l >= 10 ? ', Bewegungsrate −4,5 m' : '') +
        ' bis zum Beginn des nächsten Zuges von ' +
        (ch.name || 'dir')
    };
  }
  let mast =
    late && ['sap', 'slow', 'vex', 'cleave'].includes(a.mastery)
      ? {
          note: 'Meisterschaft ' + MASTERY[a.mastery][0] + ': ursprünglichen Zeitpunkt und Folgeeffekt durch SL prüfen.'
        }
      : masteryHit(ch, c, a, d);
  if (d.hxStop) smiteNote += ' · Kein Vorbeikommen: Bewegungsrate des Ziels 0 bis zum Ende dieses Zuges';
  /* Audit 27.12.: Hunger der Klinge stand nur im Text */
  if (
    c.lv('fk') >= 6 &&
    c.subOf('fk') === 'blade' &&
    a.melee &&
    a.idx !== undefined &&
    c.mod.cha > 0 &&
    (hxMarked(ch, 'fk', d.tgt) || (d.xd || []).includes('fkmark')) &&
    !onceUsed(ch, 'fk_hunger')
  ) {
    onceMark(ch, 'fk_hunger');
    if (c.mod.cha > (+ch.play.temp || 0)) {
      ch.play.temp = c.mod.cha;
      smiteNote += ' · Hunger der Klinge: ' + c.mod.cha + ' temporäre TP';
    }
  }
  if (late) smiteNote += ' · Vorheriger Zug – zeitgebundene Folgefähigkeiten durch SL prüfen.';
  pushLog({
    label: a.name + ': Schaden' + (d.crit ? ' (kritisch)' : '') + (d.cleave ? ' (Durchspalten)' : ''),
    groups: r.groups,
    total: r.total,
    detail: r.detail + (a.dtype ? ' · ' + a.dtype : '') + smiteNote + (mast.note ? ' · ' + mast.note : ''),
    sides: base ? base.s : 0,
    nat: r.total,
    crit: d.crit
  });
  const split = toothRolled
    ? r.real
      ? { manual: true }
      : { tooth: toothAmount, other: Math.max(0, r.total - toothAmount) }
    : null;
  /* RK-03 (Regelprüfung 24.12.): die SL bekommt die Schadensart, bei Zusatzwürfeln je Art getrennt. Vorher kam nur die Summe an,
     Verwundbarkeit und Resistenz blieben ohne Hinweis. */
  const dice = parts.filter((p) => p.n && p.s),
    typed = {};
  let sendType = a.dtype || '',
    sendSplit = split;
  if (dice.some((p) => p.ty) && !split) {
    if (!r.real && a.dtype && r.groups.length === dice.length) {
      dice.forEach((p, i) => {
        if (p.ty) typed[p.ty] = (typed[p.ty] || 0) + r.groups[i].rolls.reduce((x, y) => x + y, 0);
      });
      const extra = Object.entries(typed).map(([type, amount]) => ({ type, amount })),
        own = r.total - extra.reduce((x, p) => x + p.amount, 0);
      if (own >= 0 && S.meta?.dm && !isDM() && onlineFight())
        sendSplit = { parts: [{ type: a.dtype, amount: own }, ...extra] };
    }
    sendType = '';
  } else if (split) sendType = '';
  if (fastEligible) ch.play.hxFast.ready = false;
  hxHitAdd(ch, c, a, d.tgt);
  if (d.tgt && !late && c.lv('hxexec')) turnSt(ch).hxLast = d.tgt;
  if (d.hxStop && d.tgt) {
    /* Audit 27.12.: Die SL sah nichts davon */
    S.tgt = d.tgt;
    if (typeof foeNote === 'function') foeNote(ch, 'Kein Vorbeikommen: Bewegungsrate 0 bis zum Ende dieses Zuges');
  }
  S.dp = null;
  commit();
  const follow =
    blight || blightMode
      ? () => {
          const ok = hxBlightFollow(ch, d.tgt, d, blightMode, blight);
          if (ok && fast) hxFastFinish(ch, d.tgt, d, fast);
        }
      : null;
  const after = () => {
    if (press) hitCond({ ...press, tgt: d.tgt }); /* erst der Treffer, dann der Rettungswurf */
    if (follow) follow();
    if (d.then) d.then(d.tgt); /* Fluch, der während des Treffers eingesetzt wurde */
    if (swing > 0)
      dmgTgtAsk(
        'Schwung: ' + swing + ' Schaden an ein zweites Ziel',
        (k) => k && k !== d.tgt && applyPrompt(k, swing, 'Schwung', '', null, null, a.dtype || ''),
        { rolled: true, not: d.tgt }
      );
  };
  const apply = () => {
    if (d.tgt && d.tgt.startsWith('n:') && onlineFight())
      applyPrompt(
        d.tgt,
        r.total,
        a.name,
        mast.prompt || '',
        press || follow || swing > 0 || d.then ? after : null,
        sendSplit,
        sendType || undefined,
        {
          weaponDamage: true
        }
      );
    else {
      after();
      if (!S.tgtAsk) orbPrompt(mast.prompt || '');
    }
    if (mast.toSl) mast.toSl();
  };
  /* B-01 (Grossaudit): ohne Ziel nachfragen statt den Schaden still verpuffen zu lassen */
  if (
    !d.tgt &&
    r.total > 0 &&
    typeof dmgTgtAsk === 'function' &&
    dmgTgtAsk(
      a.name + ': ' + r.total + ' Schaden',
      (k) => {
        d.tgt = k;
        if (k)
          S.tgt =
            k; /* Audit 27.12.: das gewählte Ziel gilt weiter, sonst fehlt das Urteil auch beim nächsten Treffer */
        if (k && c.lv('hxexec')) {
          hxHitAdd(ch, c, a, k);
          commitChar(ch, false);
        }
        /* NT-12 (Nutzertest 24.12.): Schwächen, Verlangsamen, Bedrängen und Umwerfen brauchen das eben gewählte Ziel */
        if (k && !late && dpSameTurn(d, ch) && ['sap', 'slow', 'vex', 'topple'].includes(a.mastery)) {
          mast = masteryHit(ch, c, a, d);
          commit();
        }
        apply();
      },
      { rolled: true }
    )
  )
    return;
  apply();
}

/* ---------- Angriffszauber und eigene Magieangriffe: getrennte Treffer je Strahl ---------- */
function bloodLance(ch, single) {
  if (!ch || ch !== cur()) return false;
  if (outgoingResolutionOpen() || specialSpellLive()) {
    bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
    return false;
  }
  const c = derive(ch, S.hb),
    a = c.attacks.find((x) => x.magicAttack === 'blood-lance');
  if (!a || !c.lv('bw')) return false;
  if (S.sa) saStale();
  if (S.sa || S.dp) {
    bannerToast('Angriff läuft', 'Schliesse zuerst den laufenden Angriffs-/Schadensdialog ab.');
    return false;
  }
  const t = turnSt(ch);
  if (single) {
    if (c.lv('bw') < 6 || c.subOf('bw') !== 'battle') return false;
    if (t.atk > 0 && t.atk < c.attacksPer && t.bloodSub && inFight(ch) && turnTrack() && rule('strict')) {
      const msg = 'Nur ein Strahl darf einen Angriff derselben Angriffsaktion ersetzen.';
      if (!strictPass(ch, 'Blutlanze', msg)) {
        bannerToast('Blutlanze', msg);
        return false;
      }
    }
    if (!tCountAttack(ch, c, '', 'Blutlanze')) return false;
    t.bloodSub = true;
  } else {
    if (!tMagicOk(ch) && inFight(ch)) {
      const msg = 'Blutlanze benötigt eine freie normale Aktion (nicht Tatendrang).';
      if (rule('strict') && turnTrack()) {
        if (!strictPass(ch, 'Keine Magieaktion', msg)) {
          bannerToast('Keine Magieaktion', msg);
          return false;
        }
      } else {
        bannerToast('Keine Magieaktion', 'Blutlanze trotzdem ausgeführt (Regeln locker).');
        ruleNote(ch, 'Keine Magieaktion', msg, false);
      }
    }
    if (!tSpend(ch, 'a', 'Blutlanze')) return false;
    t.atk = 0;
    tMagicUse(ch);
  }
  if (ch.play.raging) ch.play.rageKeep = true; /* Klassenmerkmal, kein Zauber */
  const rit = c.optSets.find((o) => o.cls === 'bw');
  const tail =
    (rit?.use.includes('ausbluten') ? 'Ausbluten: Bewegungsrate −3 m bis zu deinem nächsten Zug (SL). ' : '') + '';
  commitChar(ch);
  spellAttack(
    ch,
    { name: 'Blutlanze', id: 'blood-lance' },
    single ? 1 : a.rays,
    a.dmg.replace('−', '-'),
    tail,
    'Nekrotisch',
    a.atk,
    { kind: 'attack:con:ranged', dtype: 'Nekrotisch' }
  );
  return true;
}
function spellAttack(ch, s, count, expr, tail, note, atk, options = {}) {
  if (!ch || ch !== cur() || S.sa || S.dp) return false;
  S.sa = {
    name: s.name,
    sid: s.id,
    k: 1,
    count,
    expr,
    tail,
    note: note || '',
    atk,
    tgt: S.tgt || '',
    cid: ch.id,
    late: true,
    turnRef: turnSt(ch),
    turnKey: turnKeyNow(ch),
    fightId: S.combat?.id || '',
    camp: S.camp,
    concRef: s.conc && ch.play.conc?.id === s.id ? ch.play.conc : null,
    phase: 'next',
    kind: options.kind || '' /* leer: saAttack entscheidet Nah- oder Fernkampf nach dem Zauber (RK-02) */,
    dtype: options.dtype || '',
    ice: s.id === 'ice-knife' ? S.iceKnife : null
  };
  S.iceKnife = null;
  saStartNext(S.sa);
  return true;
}
/* Angriffsdialog gehört zum auslösenden Helden: nach einem Heldenwechsel abbrechen */
function saStale() {
  const o = S.sa;
  if (!o) return false;
  const ch = cur();
  if (
    ch &&
    (!o.cid || ch.id === o.cid) &&
    (!o.turnRef ||
      (resolutionTurnOK(o, ch) &&
        (S.combat?.id || '') === o.fightId &&
        (o.camp === undefined || o.camp === S.camp) &&
        (!o.concRef || ch.play.conc === o.concRef)))
  )
    return false;
  S.sa = null;
  S.iceKnife = null;
  orbPrompt('');
  bannerToast('Angriff abgebrochen', 'Held, Raum, Kampf, Zug oder Konzentration wurde gewechselt.');
  return true;
}
function saStartNext(o) {
  if (!o || S.sa !== o || saStale() || o.phase !== 'next') return false;
  if (!/^hx_thread/.test(o.sid || '')) return saAttack();
  const ch = cur(),
    c = derive(ch, S.hb);
  if (o.sid === 'hx_thread_trip') {
    o.origin = 'carrier';
    return saAttack();
  }
  if (!hxThreadLive(ch, c)) {
    /* erst fragen, dann den Angriffszustand ändern (Ja/Nein-Rückfrage ohne Nebenwirkung) */
    const ok =
      slAtTable() ||
      window.confirm(
        'SL: Siehst du das Ziel, und ist es höchstens 9 m von dir entfernt?\nZiele hinter vollständiger Deckung gehen nicht.'
      );
    o.origin = 'self';
    if (!ok) {
      o.phase = 'origin';
      orbPrompt(
        '<div class="pr resolution-card hx-cell"><b>' +
          esc(o.name) +
          '</b><p>Bestätige ein gültiges Ziel oder verwirf den Rest.</p><div class="chips"><button class="btn" data-act="saOrigin" data-arg="self">Vom Helden</button><button class="btn ghost" data-act="saCancel">Rest verwerfen</button></div></div>'
      );
      saStamp(o);
      return false;
    }
    return saAttack();
  }
  o.origin = 'self';
  o.phase = 'origin';
  orbPrompt(
    '<div class="pr resolution-card hx-cell"><b>' +
      esc(o.name) +
      ' · ' +
      o.k +
      ' von ' +
      o.count +
      '</b><p>Ursprung für diesen Angriff wählen. Ziel muss sichtbar und innerhalb 9 m vom Ursprung sein; vollständige Deckung verhindert den Angriff. SL prüft Position.' +
      (o.k > 1 ? ' Ein anderes Ziel wählst du vorher oben im Kampf.' : '') +
      '</p><div class="chips"><button class="btn" data-act="saOrigin" data-arg="self">Vom Helden</button><button class="btn" data-act="saOrigin" data-arg="carrier">Vom Fadenträger</button>' +
      '<button class="btn ghost" data-act="saCancel">Rest verwerfen</button></div></div>'
  );
  saStamp(o);
  return true;
}
function saOrigin(t, arg) {
  const o = S.sa;
  if (!saButtonOK(t, 'origin') || !['self', 'carrier'].includes(arg)) return false;
  const ch = cur(),
    c = derive(ch, S.hb);
  if (canAct(ch)) return false;
  if (arg !== 'self' && !hxThreadLive(ch, c)) {
    bannerToast('Kein Träger', 'Der Fadenträger ist nicht mehr aktiv.');
    return false;
  }
  if (
    !slAtTable() &&
    !window.confirm(
      'SL: Siehst du das Ziel, und ist es höchstens 9 m vom gewählten Ausgangspunkt entfernt?\nZiele hinter vollständiger Deckung gehen nicht.'
    )
  )
    return false;
  o.origin = arg;
  o.phase = 'next';
  saAttack();
  return true;
}
function saAttack() {
  const o = S.sa;
  if (!o || saStale() || o.phase !== 'next') return;
  const ch = cur(),
    c = derive(ch, S.hb);
  if (canAct(ch)) {
    saCancel();
    return false;
  }
  /* Erst fragen, dann den Angriff in Gang setzen: so kann die Ja/Nein-Rückfrage den Klick ohne Nebenwirkung wiederholen */
  const tgt = o.sid === 'witch-bolt' && o.concRef?.bolt ? o.concRef.bolt.tgt : S.tgt || '';
  const lbl =
    o.name +
    (o.count > 1 ? ' · ' + o.k + '/' + o.count : '') +
    ': Angriff' +
    (o.origin ? ' (' + (o.origin === 'carrier' ? 'Fadenträger' : 'Held') + ')' : '');
  const focus =
    ['hx_mind', 'hx_mind_force'].includes(o.sid) &&
    o.k > 1 &&
    o.k === o.count &&
    o.hxPulseHits?.includes(tgt) &&
    c.lv('hxmind') >= 14 &&
    c.subOf('hxmind') === 'fracture';
  o.phase = 'rolling';
  o.tgt = tgt;
  S.lastAttack = null;
  /* RK-02 (Regelprüfung 24.12.): Zauberangriffe im Nahkampf sind keine Fernkampfangriffe; Berührung heisst immer in 1,5 m */
  const touch = MELEE_TOUCH.has(o.sid),
    dist0 = S.atkDist;
  S.atkSpell = o.sid || '';
  if (touch) S.atkDist = 'near';
  let total, touchCrit;
  try {
    total = d20(o.atk ?? c.spell.atk, lbl, {
      kind: o.kind || (touch || MELEE_SPELL.has(o.sid) ? 'attack:spell:melee' : 'attack:spell'),
      crit: 20,
      hxAdv: focus ? 'Fokussierter Schlag' : null
    });
    touchCrit = touch && tgtAutoCrit(o);
  } finally {
    S.atkSpell = '';
    S.atkDist = dist0;
  }
  if (total === null) {
    S.sa = null;
    return;
  }
  const crit0 = !!S.lastAttack?.crit;
  if (touchCrit && S.lastAttack && !S.lastAttack.fumble) S.lastAttack.crit = true; /* gelähmt oder bewusstlos, 1,5 m */
  const la = S.lastAttack || {};
  o.crit = !!la.crit;
  o.autoCrit = !!touchCrit && !crit0;
  o.fumble = !!la.fumble;
  o.phase = 'result';
  o.total = total;
  o.attackRoll = S.lastAtkRoll;
  const k = o.k;
  setTimeout(() => {
    if (S.sa === o && o.k === k && o.phase === 'result' && !saStale()) renderSaResult(o);
  }, rollHoldMs());
}
const ORB_TYPES = ['Säure', 'Kälte', 'Feuer', 'Blitz', 'Gift', 'Schall'];
const BURST_TYPES = [...ORB_TYPES, 'psychisch'];
let saUiSeq = 0;
function saStamp(o) {
  o.ui = ++saUiSeq;
  openNote(o.name, o.cid);
  document
    .querySelectorAll(
      '#prompt [data-act="saHit"],#prompt [data-act="saFore"],#prompt [data-act="saMiss"],#prompt [data-act="saCancel"],#prompt [data-act="saRollNext"],#prompt [data-act="saOrigin"]'
    )
    .forEach((b) => (b.dataset.sa = String(o.ui)));
}
function saButtonOK(t, phase) {
  const o = S.sa;
  return (
    !!o &&
    o.phase === phase &&
    t?.dataset?.sa === String(o.ui) &&
    !!document.getElementById('prompt')?.contains(t) &&
    promptOpen() &&
    !saStale()
  );
}
function hxMindHitChoices(ch, o) {
  if (!ch || !o || !['hx_mind', 'hx_mind_force'].includes(o.sid) || o.fumble || canAct(ch) || offTurn()) return [];
  const c = derive(ch, S.hb),
    l = c.lv('hxmind'),
    sub = l >= 3 ? c.subOf('hxmind') : null;
  if (!l) return [];
  const dc = 8 + c.pb + c.mod.int,
    opts = [],
    r = c.res.find((x) => x.k === 'hxm_psi'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  const add = (id, n, text, cost = 0) => opts.push({ id, n, text, cost });
  const pushFree = !o.hxBaseUsed;
  if (pushFree)
    add(
      'push',
      'Gedankenstoss',
      'Ziel höchstens gross; STÄ-RW SG ' +
        dc +
        '; Misserfolg: ' +
        (sub === 'kinetic' ? (l >= 10 ? '6' : '3') + ' m stossen oder ziehen' : '1,5 m wegstossen') +
        '.'
    );
  if (
    sub === 'dominion' &&
    (pushFree ||
      (l >= 18 &&
        o.hxBaseUsed === 'distract' &&
        o.hxDistractTargets?.length === 1 &&
        o.tgt &&
        o.hxDistractTargets[0] &&
        o.tgt !== o.hxDistractTargets[0]))
  )
    add(
      'distract',
      'Ablenkung',
      'WEI-RW SG ' +
        dc +
        '; bei Misserfolg keine Gelegenheitsangriffe und Nachteil auf den nächsten Angriff' +
        (l >= 10 ? ', der nächste Angriff eines Gefährten hat Vorteil' : '') +
        ' bis zum Beginn deines nächsten Zuges.'
    );
  if (sub === 'fracture' && pushFree && !onceUsed(ch, 'hx_mentalbreak'))
    add(
      'fracture',
      'Mentalbruch',
      'Zusatzschaden ' +
        (l >= 18 ? '2W6' : l >= 10 ? '1W8' : '1W6') +
        ' psychisch.' +
        (l >= 6 ? ' Erschütterung: Nachteil auf den Konzentrationsrettungswurf durch diesen Treffer.' : '')
    );
  if (r && u !== null && !onceUsed(ch, 'hx_psi')) {
    if (l >= 2 && pushFree && u + 1 <= r.max)
      add(
        'tele',
        'Telekinetischer Stoss (1 Psionikpunkt)',
        'Ziel höchstens gross; STÄ-RW SG ' +
          dc +
          '; bei Misserfolg ' +
          (sub === 'kinetic' && l >= 10
            ? 'bis 12 m wegschleudern und liegend.'
            : 'bis 6 m wegstossen (keine Hindernisse).'),
        1
      );
    if (l >= 5 && u + 1 <= r.max)
      add(
        'bind',
        'Mentale Fessel (1 Psionikpunkt)',
        'WEI-RW SG ' + dc + '; bei Misserfolg Bewegungsrate 0 bis zum Beginn deines nächsten Zuges (kein Zustand).',
        1
      );
    if (l >= 9 && u + 2 <= r.max)
      add(
        'break',
        'Gedankenbruch (2 Psionikpunkte)',
        'WEI-RW SG ' + dc + '; bei Misserfolg Nachteil auf Angriffe bis zum Beginn deines nächsten Zuges.',
        2
      );
  }
  return opts;
}
function hxMindHitHtml(o) {
  const opts = hxMindHitChoices(cur(), o);
  if (!opts.length) return '';
  /* PO 27.12.: eine Liste, höchstens ein Effekt pro Treffer; am Tisch ist der kostenlose Effekt der Schule vorgewählt */
  const c = derive(cur(), S.hb),
    pre =
      slAtTable() && c.lv('hxmind') >= 3
        ? { kinetic: 'push', dominion: 'distract', fracture: 'fracture' }[c.subOf('hxmind')]
        : '';
  return (
    '<label class="burst-type">Treffer-Effekt <select id="hxMindHit"><option value="">Keiner</option>' +
    opts
      .map((x) => '<option value="' + x.id + '"' + (x.id === pre ? ' selected' : '') + '>' + esc(x.n) + '</option>')
      .join('') +
    '</select></label>'
  );
}
function hxMindApplyHit(ch, o, ids) {
  if (!ids.length) return [];
  if (o.phase !== 'result') return false;
  const choices = hxMindHitChoices(ch, o),
    xs = ids.map((id) => choices.find((x) => x.id === id));
  if (ids.length > 1 || xs.some((x) => !x)) {
    bannerToast('Effekt nicht möglich', 'Ein Treffer trägt höchstens einen Zusatzeffekt.');
    return false;
  }
  if (
    !slAtTable() &&
    !window.confirm('SL: Gelten diese Wirkungen für dein Ziel?\n' + xs.map((x) => x.n + ' – ' + x.text).join(' · '))
  )
    return false;
  for (const x of xs) {
    const id = x.id;
    if (x.cost) {
      ch.play.res.hxm_psi = (+ch.play.res.hxm_psi || 0) + x.cost;
      onceMark(ch, 'hx_psi');
    }
    if (['push', 'tele', 'distract', 'fracture'].includes(id)) o.hxBaseUsed = id;
    if (id === 'distract') (o.hxDistractTargets ||= []).push(o.tgt);
    if (id === 'fracture') onceMark(ch, 'hx_mentalbreak');
    /* mit SL am Tisch geht der Rettungswurf nach der Zielwahl an sie (hxMindSend) */
    if (id === 'fracture' || !slAtTable() || isDM())
      pushLog({ cid: ch.id, label: x.n, total: '✦', detail: x.text + ' · SL verwaltet Fremdeffekte.', share: true });
  }
  commitChar(ch, false);
  return xs;
}
function hxMindSend(ch, o, xs) {
  if (!xs.length || !slAtTable() || isDM()) return;
  const c = derive(ch, S.hb),
    until = ' bis zum Beginn des nächsten Zuges von ' + (ch.name || 'dir');
  for (const x of xs) {
    const move = { push: 'STÄ', tele: 'STÄ' }[x.id];
    if (x.id === 'fracture') continue;
    hitCond({
      label: x.n.replace(/ \(.*$/, ''),
      ab: move || 'WEI',
      dc: 8 + c.pb + c.mod.int,
      conds: x.id === 'tele' && c.lv('hxmind') >= 10 && c.subOf('hxmind') === 'kinetic' ? ['prone'] : [],
      tgt: o.tgt,
      ...(move ? {} : { dur: 'next' }),
      fx: move
        ? x.text.replace(/^.*Misserfolg:? ?/i, '').replace(/\.$/, '')
        : x.id === 'bind'
          ? 'Bewegungsrate 0' + until
          : x.id === 'break'
            ? 'Nachteil auf Angriffe' + until
            : 'keine Gelegenheitsangriffe, Nachteil auf den nächsten Angriff' +
              (c.lv('hxmind') >= 10 ? ', nächster Angriff eines Gefährten mit Vorteil' : '') +
              until
    });
  }
}
/* Schwarmstich / Breiter Schwarm: einmal je Fadenschlag-Aktion Stichschaden an weitere Feinde neben dem Ziel */
function saSwarmDie(ch, o) {
  const c = ch && derive(ch, S.hb),
    l = c ? c.lv('hxthread') : 0;
  return saThreadAct(o) && l >= 3 && c.subOf('hxthread') === 'swarm' && o.origin === 'carrier' && !o.swarm
    ? { die: (l >= 14 ? '1W8' : '1W6') + (c.mod.int ? sgn(c.mod.int).replace('−', '-') : ''), n: l >= 18 ? 2 : 1 }
    : null;
}
/* Fadenschlag-Aktion; der einzelne Schlag der Stolperfäden (Reaktion) löst keine Zusätze aus */
const saThreadAct = (o) => /^hx_thread/.test(o.sid || '') && o.sid !== 'hx_thread_trip';
/* Fadennetz (Fadenlenker 7): einmal je Fadenschlag-Aktion, der Rettungswurf geht an die SL */
function saNetHtml(ch, o) {
  const c = ch && derive(ch, S.hb);
  if (!c || !saThreadAct(o) || c.lv('hxthread') < 7 || o.net || o.fumble) return '';
  return (
    '<label class="burst-type">Fadennetz (STÄ-Rettungswurf) <select id="saNet"><option value="">Keines</option><option value="pull">Bis ' +
    saNetM(c) +
    ' m zum Ursprung ziehen</option><option value="hold">Festhalten (Bewegungsrate 0)</option></select></label>'
  );
}
const saNetM = (c) => (c.subOf('hxthread') === 'threads' && c.lv('hxthread') >= 14 ? 6 : 3);
function saNetSend(ch, o, how) {
  const c = derive(ch, S.hb);
  hitCond({
    label: 'Fadennetz',
    ab: 'STÄ',
    dc: 8 + c.pb + c.mod.int,
    conds: [],
    tgt: o.tgt,
    ...(how === 'hold' ? { dur: 'next' } : {}),
    fx:
      how === 'hold'
        ? 'Bewegungsrate 0 bis zum Beginn des nächsten Zuges von ' + (ch.name || 'dir')
        : 'bis ' + saNetM(c) + ' m zum Ursprung gezogen'
  });
}
function saSwarmGo(o, n, next) {
  const seen = [o.tgt];
  const step = (left) => {
    if (left <= 0) return next();
    const r = rollExpr(o.swarmDie),
      go = (k) => {
        if (!k || seen.includes(k)) return next();
        seen.push(k);
        applyPrompt(k, r.total, 'Schwarmstich', '', () => step(left - 1), null, 'Stich');
      };
    pushLog({
      label: 'Schwarmstich: Schaden',
      total: r.total,
      groups: r.groups,
      detail: r.detail + ' · Stich · weiterer Feind neben dem Ziel',
      cid: o.cid
    });
    if (!dmgTgtAsk('Schwarmstich: ' + r.total + ' Schaden an einen weiteren Feind', go, { rolled: true, not: o.tgt }))
      next();
  };
  step(n);
}
/* Vorausblick (Oculi) bei Zauberangriffen: das Trefferfenster der Strahlen hatte keinen Knopf zum Nachbessern */
function saForeOK(ch, o) {
  if (!ch || ch.species !== 'hxoculi' || o.fumble || o.crit || o.fore || canAct(ch)) return false;
  const r = derive(ch, S.hb).res.find((x) => x.k === 'hxs_fore'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  return !!r && u !== null && u < r.max && (!inFight(ch) || tLeft(ch, 'r') > 0);
}
function saFore(t) {
  const o = S.sa,
    ch = cur();
  if (!saButtonOK(t, 'result') || !saForeOK(ch, o) || !tSpend(ch, 'r', 'Vorausblick')) return false;
  ch.play.res.hxs_fore = (+ch.play.res.hxs_fore || 0) + 1;
  const r = rollExpr('1W6'),
    was = o.total;
  o.fore = true;
  o.total += r.total;
  if (o.attackRoll) {
    o.attackRoll.total += r.total;
    o.attackRoll.mod += r.total;
  }
  pushLog({
    label: (o.attackRoll?.label || o.name + ': Angriff') + ' (nachgebessert)',
    total: o.total,
    detail: was + ' → ' + o.total + ' · Vorausblick [' + r.total + ']',
    share: true
  });
  commitChar(ch, false);
  renderSaResult(o);
  return true;
}
/* NT-99: Roter Faden gilt für jeden Schaden, also auch für die Blutlanze (einmal pro Zug, gemeinsam mit den Waffen gezählt).
   NT-109: Marionettenhieb, einmal je Fadenschlag-Aktion bei einem Treffer vom Träger */
function saFadenDie(ch, o) {
  const c = ch && derive(ch, S.hb);
  if (!c) return null;
  if (o.sid === 'blood-lance' && c.lv('bw') >= 2 && !onceUsed(ch, 'xd_bwfaden'))
    return { die: bwThreadN(c) + RW_DIE(c.lv('bw')), n: 'Roter Faden', q: 'Ziel ist markiert', ty: 'Nekrotisch' };
  const l = c.lv('hxthread');
  if (saThreadAct(o) && l >= 3 && c.subOf('hxthread') === 'marionette' && o.origin === 'carrier' && !o.puppe)
    return {
      die: '1W' + (l >= 18 ? 10 : l >= 14 ? 8 : 6),
      n: 'Marionettenhieb',
      q: 'Ziel höchstens 1,5 m vom Träger',
      ty: 'Hieb'
    };
  return null;
}
function renderSaResult(o) {
  const faden = saFadenDie(cur(), o),
    swarm = !o.fumble && slFoesMany() ? saSwarmDie(cur(), o) : null;
  if (S.sa !== o || o.phase !== 'result' || saStale()) return;
  orbPrompt(
    '<div class="pr resolution-card' +
      (o.crit ? ' crit' : '') +
      '"><b>' +
      esc(o.name) +
      (o.count > 1 ? ' · ' + o.k + ' von ' + o.count : '') +
      ': ' +
      (o.crit && !o.autoCrit ? 'Kritischer Treffer! ' : '') +
      'Angriff ' +
      o.total +
      '</b><p>' +
      (o.crit
        ? o.autoCrit
          ? 'Trifft das die RK des Ziels? ' + slTag() + ' Wenn ja, ist es ein kritischer Treffer.'
          : 'Die Schadenswürfel werden verdoppelt.'
        : o.fumble
          ? 'Eine natürliche 1 verfehlt immer.'
          : 'Trifft das die RK des Ziels? ' + slTag()) +
      (o.count > 1
        ? ['hx_mind', 'hx_mind_force'].includes(o.sid)
          ? ' Jeder Impuls darf ein anderes Ziel treffen.'
          : /^hx_thread/.test(o.sid || '')
            ? ' Jeder Fadenschlag darf ein anderes Ziel treffen.'
            : ' Jeder Strahl darf ein anderes Ziel treffen.'
        : '') +
      '</p>' +
      (o.sid === 'sorcerous-burst'
        ? '<label class="burst-type">Schadensart <select id="burstType"><option value="">Bitte wählen</option>' +
          BURST_TYPES.map((x) => '<option>' + esc(x) + '</option>').join('') +
          '</select></label>'
        : '') +
      spCmeHtml(cur().play) +
      (faden
        ? '<label class="chk"><input type="checkbox" id="saFaden"' +
          (o.sid !== 'blood-lance' || hxMarked(cur(), 'bw', o.tgt) ? ' checked' : '') +
          '> ' +
          esc(faden.n + ': ' + faden.q + ' (+' + faden.die) +
          ')</label>'
        : '') +
      (swarm
        ? '<label class="chk"><input type="checkbox" id="saSwarm" checked> Schwarmstich: ' +
          (swarm.n > 1 ? 'bis zu zwei weitere Feinde' : 'ein weiterer Feind') +
          ' neben dem Ziel (je ' +
          swarm.die +
          ')</label>'
        : '') +
      (saForeOK(cur(), o)
        ? '<div class="chips"><button class="chip" data-act="saFore">Vorausblick +1W6 (Reaktion)</button></div>'
        : '') +
      hxMindHitHtml(o) +
      saNetHtml(cur(), o) +
      fcAttackItemHtml(cur(), o.attackRoll, 'spell') +
      '<div class="chips end"><button class="btn ghost" data-act="saCancel">Abbrechen</button><button class="btn ghost" data-act="saMiss">Verfehlt</button><button class="btn" data-act="saHit"' +
      (o.fumble ? ' disabled' : '') +
      '>' +
      (o.crit ? 'Kritischen Schaden würfeln' : 'Treffer – Schaden würfeln') +
      '</button></div></div>'
  );
  saStamp(o);
}
function saAdvance(o) {
  if (S.sa !== o || saStale() || o.phase !== 'resolved') return;
  orbPrompt('');
  if (o.k < o.count) {
    o.k++;
    o.phase = 'next';
    /* Audit 27.12.: Mit Fadenträger steht die Wahl des Ursprungs gleich hier, statt nach einem Zwischenfenster */
    if (saThreadAct(o) && hxThreadLive(cur(), derive(cur(), S.hb))) return void saStartNext(o);
    orbPrompt(
      '<div class="pr"><b>' +
        esc(o.name) +
        ' · ' +
        o.k +
        ' von ' +
        o.count +
        '</b><p>Wähle bei Bedarf ein anderes Ziel, dann würfle den nächsten Angriff.</p><div class="chips end"><button class="btn ghost" data-act="saCancel">Rest verwerfen</button><button class="btn" data-act="saRollNext">Nächster Angriff</button></div></div>'
    );
    saStamp(o);
  } else {
    S.sa = null;
    iceKnifeBurst(o.ice, o.cid);
  }
}
function saCancel() {
  const o = S.sa;
  if (!o || saStale()) return;
  S.sa = null;
  S.iceKnife = null;
  orbPrompt('');
  if (o.ice) iceKnifeBurst(o.ice, o.cid);
  pushLog({
    label: o.name,
    total: '–',
    detail: 'Restliche Angriffe verworfen; verbrauchte Ressourcen bleiben verbraucht.'
  });
}
function saNext() {
  const o = S.sa;
  if (!o || saStale() || o.phase !== 'result') return;
  o.phase = 'resolved';
  saAdvance(o);
}
/* Eismesser: Explosion gehört zur ursprünglichen Sequenz, nicht zum nächsten beliebigen Zauber. */
function iceKnifeBurst(k, cid) {
  if (!k || cur()?.id !== cid) return;
  {
    if (typeof saveDmg === 'function')
      saveDmg({
        label: 'Eismesser: Explosion (1,5 m um das Ziel)',
        expr: k.expr,
        ab: 'GES',
        dc: k.dc,
        half: false,
        type: 'Kälte',
        tgt: k.tgt
      });
    else rollDmg(k.expr, 'Eismesser: Explosion');
  }
}
function saHit() {
  const o = S.sa;
  if (!o || saStale() || o.phase !== 'result' || o.fumble) return;
  if (o.sid === 'sorcerous-burst') {
    const dtype = $('#burstType')?.value;
    if (!BURST_TYPES.includes(dtype)) {
      bannerToast('Schadensart wählen', 'Wähle die Schadensart des Zauberausbruchs.');
      return;
    }
    o.dtype = dtype;
  }
  const ch = cur(),
    P = ch.play,
    c = derive(ch, S.hb);
  /* Generalprobe 27.12.: Der Angriffswurf ist gefallen, also darf der Schaden wie bei Waffen noch gewürfelt werden (GK05-T08). Vorher
     tat «Treffer» nichts, wenn ein verspäteter Treffer den Helden inzwischen auf 0 TP gebracht hatte. */
  const choices = [$('#hxMindHit')?.value].filter(Boolean);
  const hx = hxMindApplyHit(ch, o, choices);
  if (hx === false) return;
  (o.hxPulseHits ||= []).push(o.tgt);
  o.phase = 'resolved';
  let base = o.expr;
  const add = [],
    extraTypes = [];
  if (hx.some((x) => x.id === 'fracture')) {
    const l = c.lv('hxmind');
    base += '+' + (l >= 18 ? '2W6' : l >= 10 ? '1W8' : '1W6');
    add.push('Mentalbruch');
    extraTypes.push('Psychisch');
  }
  if (P.fx && P.fx.hm && markOk(P, 'hm', o.tgt || '')) {
    base += '+1W' + (c.lv('ran') >= 20 ? 10 : 6);
    add.push('Mal des Jägers');
    extraTypes.push('Energie');
  }
  if (P.fx && P.fx.hex && markOk(P, 'hex', o.tgt || '')) {
    base += '+1W6';
    add.push('Verhexen');
    extraTypes.push('nekrotisch');
  }
  /* RK-05: Niedere Elementare beschwören gilt für jeden Angriff in der Emanation, auch mit Zaubern */
  if (P.fx && P.fx.cme && $('#spCme')?.checked) {
    base += '+' + RIDERS.cme.n(+P.fx.cme_L || 1) + 'W8';
    add.push(RIDERS.cme.tag);
    extraTypes.push(RIDERS.cme.ty);
  }
  /* Gespannter Faden (Fadenlenker 2): einmal je Aktion, wenn der Schlag vom Träger ausgeht */
  if (saThreadAct(o) && c.lv('hxthread') >= 2 && o.origin === 'carrier' && !o.taut) {
    base += '+1W6';
    add.push('Gespannter Faden');
    extraTypes.push('Hieb');
    o.taut = true;
  }
  const net = saNetHtml(ch, o) && ['pull', 'hold'].includes($('#saNet')?.value) ? $('#saNet').value : '';
  if (net) o.net = true;
  const swarm = $('#saSwarm')?.checked && saSwarmDie(ch, o);
  if (swarm) {
    o.swarm = true;
    o.swarmDie = swarm.die;
  }
  const faden = $('#saFaden')?.checked && saFadenDie(ch, o);
  if (faden) {
    base += '+' + faden.die;
    add.push(faden.n);
    extraTypes.push(faden.ty);
    if (o.sid === 'blood-lance') onceMark(ch, 'xd_bwfaden');
    else o.puppe = true;
  }
  const expr = o.crit ? base.replace(/(\d+)W(\d+)/g, (m, n, d) => 2 * n + 'W' + d) : base;
  const r = rollExpr(expr),
    mm = /W(\d+)/.exec(expr);
  if (r.invalid) {
    pushLog({
      label: o.name,
      total: '✦',
      detail: 'Kein gültiger Schadensausdruck hinterlegt – Wirkung durch SL prüfen.'
    });
    saAdvance(o);
    return;
  }
  r.total = Math.max(0, r.total);
  const extraRolls = !r.real && add.length ? r.groups.slice(-add.length) : [];
  if (o.sid === 'sorcerous-burst' && !r.real) burstExplode(r, Math.max(0, spellCtx(c, 'sorcerous-burst').mod));
  pushLog({
    label: o.name + (o.count > 1 ? ' · ' + o.k + '/' + o.count : '') + ': Schaden' + (o.crit ? ' (kritisch)' : ''),
    groups: r.groups,
    total: r.total,
    detail:
      r.detail +
      (o.dtype ? ' · ' + o.dtype : '') +
      (o.sid === 'sorcerous-burst' && r.real
        ? ' · Physische W8: zusätzliche W8 bei gewürfelten Achten manuell ermitteln. Gesamtwirkung durch SL.'
        : '') +
      (o.note ? ' · ' + o.note : '') +
      (add.length ? ' · inkl. ' + add.join(', ') : '') +
      (o.tail ? ' · ' + o.tail : ''),
    sides: mm ? +mm[1] : 0,
    nat: r.total,
    crit: o.crit
  });
  const dtype = o.dtype || SPELL_DATA[o.sid]?.type || '';
  let split = null,
    baseDamage = r.total;
  if (add.length) {
    if (!r.real && r.groups.length > add.length && dtype) {
      const extras = extraRolls.map((g, i) => ({ type: extraTypes[i], amount: g.rolls.reduce((a, b) => a + b, 0) }));
      baseDamage = Math.max(0, r.total - extras.reduce((a, p) => a + p.amount, 0));
      if (baseDamage + extras.reduce((a, p) => a + p.amount, 0) === r.total)
        split = { parts: [{ type: dtype, amount: baseDamage }, ...extras] };
      else split = { manual: true };
    } else split = { manual: true };
  }
  const after = () => {
    if (S.sa !== o) return;
    if (o.sid === 'vampiric-touch') {
      const max = Math.min(r.total, baseDamage) * 2;
      saAdvance(o);
      if (cur() === ch && max > 0) vampHealPrompt(ch, max, r.real && add.length ? null : baseDamage);
    } else if (swarm) saSwarmGo(o, swarm.n, () => saAdvance(o)); /* saAdvance prüft selbst, ob der Angriff noch läuft */
    else saAdvance(o);
  };
  /* Audit 27.12.: Die SL entscheidet zuerst über den Treffer, erst danach kommt der Rettungswurf der Wirkung */
  const rider = () => {
    hxMindSend(ch, o, hx);
    if (net) saNetSend(ch, o, net);
  };
  const apply = () => {
    if (
      o.tgt &&
      o.tgt.startsWith('n:') &&
      typeof onlineFight === 'function' &&
      onlineFight() &&
      !(o.sid === 'sorcerous-burst' && r.real)
    )
      return applyPrompt(
        o.tgt,
        r.total,
        o.name,
        '',
        () => {
          rider();
          after();
        },
        split,
        add.length ? '' : dtype
      );
    rider();
    after();
  };
  /* B-01 (Grossaudit): wie beim Waffenangriff */
  if (
    !o.tgt &&
    r.total > 0 &&
    !(o.sid === 'sorcerous-burst' && r.real) &&
    typeof dmgTgtAsk === 'function' &&
    dmgTgtAsk(o.name + ': ' + r.total + ' Schaden', (k) => {
      o.tgt = k;
      if (k && o.sid === 'witch-bolt' && o.concRef?.bolt && !o.concRef.bolt.tgt) o.concRef.bolt.tgt = k;
      apply();
    })
  )
    return;
  apply();
}
/* Vampirgriff: SL bestätigt den tatsächlich durch den Zauber verursachten nekrotischen Schaden.
   Andere Schadensquellen (auch Verhexen) sind keine Heilungsgrundlage. */
function vampHealPrompt(ch, max, base) {
  if (!ch || cur() !== ch || ch.play.dead || !Number.isSafeInteger(max) || max < 1 || outgoingResolutionOpen())
    return false;
  S.vampPend = { ...resolutionRef(ch), late: true, max };
  orbPrompt(
    '<div class="pr resolution-card loh-card"><b>Vampirgriff: Heilung</b><p>SL bestätigt nur den tatsächlich durch Vampirgriff verursachten nekrotischen Schaden nach Resistenz, Immunität oder Verwundbarkeit. Zusatzschaden anderer Quellen zählt nicht.</p><label>Tatsächlicher Schaden <input id="vampDamage" type="number" min="0" max="' +
      max +
      '" step="1" inputmode="numeric" value="' +
      (base === null ? '' : base) +
      '"></label><div class="chips"><button class="btn" data-act="vampHeal" data-arg="ok">Hälfte heilen</button><button class="btn ghost" data-act="vampHeal" data-arg="x">Keine Heilung</button></div></div>'
  );
  resolutionStamp(S.vampPend, 'vampHeal');
  return true;
}
XA.vampHeal = (t, a) => {
  const o = S.vampPend;
  if (
    !o ||
    !['ok', 'x'].includes(a) ||
    !resolutionButtonOK(t, o, 'vampHeal') ||
    !resolutionLive('vampPend', 'vampHeal') ||
    !pendingOwnerOK(o, 'Vampirgriff')
  )
    return;
  const ch = S.chars[o.cid];
  if (a === 'x') {
    resolutionDiscard('vampPend', 'vampHeal');
    return;
  }
  const raw = $('#vampDamage')?.value,
    n = Number(raw);
  if (raw == null || raw === '' || !Number.isSafeInteger(n) || n < 0 || n > o.max) return;
  resolutionDiscard('vampPend', 'vampHeal');
  const old = ch.play.hp ?? derive(ch, S.hb).hpMax;
  if (n >= 2) hpChange(ch, 'heal', Math.floor(n / 2));
  pushLog({
    label: 'Vampirgriff: Heilung',
    total: Math.max(0, (ch.play.hp ?? old) - old),
    detail: 'Bestätigter nekrotischer Schaden ' + n + ' · Heilung höchstens ' + Math.floor(n / 2) + ' TP',
    cid: ch.id,
    share: true
  });
};
function rollDmg(expr, label) {
  const r = rollExpr(expr);
  if (r.invalid) {
    pushLog({ label, total: '✗', detail: r.detail });
    return false;
  }
  const m = /W(\d+)/.exec(String(expr));
  const g = /\[([\d,]+)\]/.exec(r.detail);
  pushLog({
    label,
    groups: r.groups,
    total: r.total,
    detail: r.detail,
    sides: m ? +m[1] : 0,
    nat: g ? g[1].split(',').reduce((a, b) => a + +b, 0) : r.total
  });
}
/* Veröffentlichung eines eigenen Eintrags wird beim Entstehen festgehalten und nie umklassifiziert (GK-02): Raum, Modus, Held.
   Die Angaben liegen nur hier (WeakMap), nicht im Eintrag selbst: Kopien, Importe und fremde Würfe haben keine und gelten als privat. */
const LOG_PUB = new WeakMap();
function pushLog(e) {
  if (S.echtSum && Date.now() - S.echtSum < 3000 && e.sides !== 20) {
    e.sides = 0;
    e.groups = null;
    e.pair = null;
    e.real = true;
  }
  S.echtSum = 0;
  /* GT-01 (Grosstest 15.12.): Zeitstempel je Gerät eindeutig – er ist der Schlüssel beim Empfänger (uid:t);
     mehrere Einträge in derselben Millisekunde (Flächenzauber an die SL) gingen sonst bis auf einen verloren */
  e.t = Math.max(Date.now(), (pushLog.lastT || 0) + 1);
  pushLog.lastT = e.t;
  /* GPT-04/09 (Audit 8.12.): Mitteilungen an Mitspieler (pub 'all': Heilung, Inspiration, Abfangen) und Hinweise an die
     SL (pub 'sl') gehen unabhängig von der freiwilligen Würfelfreigabe raus; gewöhnliche Würfe folgen weiter S.share/S.secret. */
  const pub = e.pub === 'all' || e.pub === 'sl' ? e.pub : '';
  delete e.pub;
  if ((S.secret && pub !== 'all') || pub === 'sl') e.secret = true;
  const owner = e.cid ? S.chars[e.cid] : cur();
  const activeOwner = !e.cid || e.cid === S.cur;
  LOG_PUB.set(
    e,
    activeOwner && S.camp && (S.share || pub)
      ? { room: S.camp, mode: pub === 'all' ? 'public' : e.secret ? 'secret' : 'public', ch: S.cur, pub }
      : { room: '', mode: 'private', ch: e.cid || S.cur }
  );
  if (e.sides && !e.dset && typeof d3setOf === 'function') e.dset = d3setOf(owner);
  const d3on = typeof d3ok === 'function' && d3ok(e.sides);
  if (!d3on && e.sides === 20 && (e.nat === 20 || e.nat === 1) && typeof themeBurst === 'function') {
    const k = e.nat === 1 ? 'fumble' : 'crit';
    setTimeout(() => themeBurst(k), 820);
  }
  /* nur ohne 3D-Würfel; themeBurst prüft selbst die Einstellung */ S.log.unshift(e);
  S.log = S.log.slice(0, 30);
  if (typeof histAdd === 'function') histAdd(e, e.cid && owner ? owner.name : undefined);
  if (!e.quiet) showToast(e); /* quiet: Hinweis für die SL (ruleNote), der Spieler sah schon die Meldung */
  const l = $('#log');
  if (l) l.innerHTML = logHtml();
  if ((e.sides || e.share) && !e.preview) shareRoll(e);
}
/* ---------- Würfelschale: viele Würfel über den Bildschirm ---------- */
function hideRollToast(t, seq) {
  if (seq !== showToast.seq) return;
  clearTimeout(showToast.tm);
  t.hidden = true;
  t.onclick = null;
  t.replaceChildren();
}
function showMulti(e, flat, seq) {
  const t = $('#toast');
  const tray = $('#tray');
  if (seq === undefined) seq = showToast.seq = (showToast.seq || 0) + 1;
  showToast.hs = showToast.hs || [];
  clearTimeout(showMulti.fade);
  clearTimeout(showMulti.fade2);
  clearInterval(showMulti.iv);
  clearTimeout(showMulti.st);
  const extra = Math.max(0, flat.length - 30);
  const list = flat.slice(0, 30);
  const n = list.length;
  let reduce = false;
  try {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (x) {}
  const has3 = typeof d3ok === 'function';
  const set = has3 ? e.dset || d3setOf(cur()) : '';
  const rollMs = typeof vfxRollMs === 'function' ? vfxRollMs() : 850;
  if (!rollMs) reduce = true;
  const live3 =
    has3 &&
    n <=
      ({ eco: 2, balanced: 4, max: 6 }[typeof vfxTier === 'function' ? vfxTier() : 'balanced'] ||
        4); /* so viele Würfel drehen sich echt, sonst einfache Darstellung */
  const art =
    has3 &&
    n <= 12 &&
    typeof W3D !== 'undefined'; /* Artefaktwürfel (WebGL) bis 12 Würfel, sonst bisherige Darstellung */
  /* Über dem Animationsbudget direkt das Artefakt-Ergebnis zeigen, nicht erst im alten Stil rollen. */
  if (
    art &&
    !reduce &&
    list.every((d) => d3ok(d.sides) && W3D.supports(d.sides, set)) &&
    (!live3 || list.some((d) => !W3D.canAnimate(d.sides, set))) &&
    W3D.ok()
  )
    reduce = true;
  const d3h = (d, v, cls) =>
    '<span class="die d3 ' +
    cls +
    '" style="--dg:' +
    D3_SETS[set].glow +
    '">' +
    d3svg(d.sides, v, set, {
      gold: / crit/.test(cls) && d.sides === 20,
      dead: / fum/.test(cls) && d.sides === 20,
      cracks: / fum/.test(cls) && d.sides === 20,
      thin: n > 6
    }) +
    '</span>';
  const W = window.innerWidth,
    H = window.innerHeight;
  const areaW = W * 0.86,
    areaH = H * 0.52,
    top0 = H * 0.2;
  const cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt((n * areaW) / areaH))));
  const rows = Math.ceil(n / cols);
  const cell = Math.min(areaW / cols, areaH / rows, 110);
  const size = Math.max(36, Math.min(84, cell * 0.8));
  const x0 = (W - cols * cell) / 2,
    y0 = top0 + (areaH - rows * cell) / 2;
  tray.innerHTML = '';
  tray.classList.remove('fade');
  tray.hidden = false;
  const els = list.map((d, i) => {
    const r = Math.floor(i / cols),
      col = i % cols;
    const jx = (vrand() - 0.5) * cell * 0.18,
      jy = (vrand() - 0.5) * cell * 0.18;
    const el = document.createElement('div');
    el.className = 'tdie' + (reduce ? '' : ' fly');
    const side = Math.floor(vrand() * 4);
    const fx = side === 0 ? -W * 0.6 : side === 1 ? W * 0.6 : (vrand() - 0.5) * W;
    const fy = side === 2 ? -H * 0.6 : side === 3 ? H * 0.6 : (vrand() - 0.5) * H;
    el.style.cssText =
      'left:' +
      (x0 + col * cell + (cell - size) / 2 + jx) +
      'px;top:' +
      (y0 + r * cell + (cell - size) / 2 + jy) +
      'px;width:' +
      size +
      'px;height:' +
      size +
      'px;--fx:' +
      fx +
      'px;--fy:' +
      fy +
      'px;--rot:' +
      (vrand() < 0.5 ? -1 : 1) * (360 + vrand() * 540) +
      'deg;--fr:' +
      (vrand() - 0.5) * 30 +
      'deg;animation-delay:' +
      i * 28 +
      'ms;animation-duration:' +
      Math.max(0.25, rollMs / 1000).toFixed(2) +
      's';
    tray.appendChild(el); /* Der Renderer benötigt die tatsächliche Layoutgrösse. */
    if (has3 && d3ok(d.sides)) {
      el.dataset.d3 = '1';
      if (live3 && !reduce) {
        el.innerHTML = '<span class="die d3 rolling3" style="--dg:' + D3_SETS[set].glow + '"></span>';
        const o = { dur: Math.round(rollMs * 0.82) + i * 60 };
        el._h =
          (art && W3D.supports(d.sides, set) && W3D.roll(el.firstChild, d.sides, d.v, set, o)) ||
          d3roll(el.firstChild, d.sides, d.v, set, o);
        showToast.hs.push(el._h);
      } else el.innerHTML = d3h(d, reduce ? d.v : 1 + Math.floor(vrand() * d.sides), 'rolling-x');
    } else el.innerHTML = dieSvg(d.sides, reduce ? d.v : 1 + Math.floor(vrand() * d.sides), 'rolling-x');
    return el;
  });
  const head = '<div class="tl">' + esc(e.label) + ' · ' + flat.length + ' Würfel</div>';
  t.hidden = false;
  t.classList.remove('pop');
  void t.offsetWidth;
  t.classList.add('pop');
  t.innerHTML = '<div class="tt">' + head + '<div class="tv dim">…</div></div>';
  const land = () => {
    if (seq !== showToast.seq) return;
    clearInterval(showMulti.iv);
    t.onclick = () => {
      hideRollToast(t, seq);
      if (typeof histOpen === 'function') XA.histOpen();
    };
    /* Höchst- und Tiefstwert nur leise markieren: kein Krit, keine natürliche 20/1 */
    els.forEach((el, i) => {
      const d = list[i];
      const pair = (e.pairVals || []).includes(d.v);
      const cls = pair ? ' pair' : d.v === d.sides ? ' max' : d.v === 1 ? ' min' : '';
      if (el.dataset.d3) {
        if (el._h) el._h.skip();
        el.innerHTML = d3h(d, d.v, 'land' + cls + (d.neg ? ' neg' : ''));
        if (art && W3D.supports(d.sides, set)) {
          const dv = el.firstChild,
            svg = dv.innerHTML;
          if (!W3D.still(dv, d.sides, d.v, set, {})) dv.innerHTML = svg;
        }
        return;
      }
      const tx = el.querySelector('text');
      if (tx) tx.textContent = d.v;
      el.firstChild.className = 'die land' + cls + (d.neg ? ' neg' : '');
    });
    if (has3) d3snd('land', n, set);
    if (typeof vfxVibrate === 'function') vfxVibrate('land');
    if ((e.pairVals || []).length) {
      const pb = document.createElement('div');
      pb.className = 'tpair';
      pb.textContent = 'Pasch!';
      tray.appendChild(pb);
    }
    t.innerHTML =
      '<div class="tt">' +
      head +
      '<div class="tv">' +
      esc(e.total) +
      '</div><div class="td">' +
      esc(e.detail) +
      (extra ? ' · ' + extra + ' weitere Würfel nicht gezeigt' : '') +
      '</div></div>';
    let sb = tray.querySelector('.tsum');
    if (!sb) {
      sb = document.createElement('div');
      sb.className = 'tsum';
      tray.appendChild(sb);
    }
    sb.innerHTML = '<span>' + esc(e.label) + '</span><b>' + esc(e.total) + '</b>';
    showMulti.fade = setTimeout(() => {
      tray.classList.add('fade');
      showMulti.fade2 = setTimeout(() => {
        if (seq !== showToast.seq) return;
        tray.hidden = true;
        tray.innerHTML = '';
      }, 600);
    }, 3600);
    showToast.tm = setTimeout(() => hideRollToast(t, seq), 7000);
  };
  if (reduce) return land();
  if (has3) {
    d3snd('roll', n, set);
    t.onclick = () => {
      if (seq !== showToast.seq) return;
      clearTimeout(showMulti.st);
      t.onclick = null;
      land();
    };
  }
  showMulti.iv = setInterval(
    () =>
      els.forEach((el, i) => {
        if (el.dataset.d3) return;
        const tx = el.querySelector('text');
        if (tx) tx.textContent = 1 + Math.floor(vrand() * list[i].sides);
      }),
    80
  );
  showMulti.st = setTimeout(land, rollMs + n * 28);
}

/* ---------- Freier Würfelbecher ---------- */
function renderDicePanel() {
  const d = S.dr || (S.dr = { n: 1, d: 20, mod: 0 });
  const expr = d.n + 'W' + d.d + (d.mod ? sgn(d.mod).replace('−', '-') : '');
  $('#dicePanel').innerHTML =
    '<div class="dph"><h3>Würfelbecher</h3><button class="link" data-act="histOpen">Verlauf</button><button class="x" data-act="drClose" aria-label="Schliessen">×</button></div>' +
    '<div class="chips">' +
    [4, 6, 8, 10, 12, 20, 100]
      .map((s) => chip(d.d === s, 'W' + s, 'data-act="drDie" data-arg="' + esc(s) + '"'))
      .join('') +
    '</div>' +
    '<div class="dprow"><span>Anzahl</span><div class="stepper"><button data-act="drN" data-arg="-1" aria-label="weniger">−</button><b>' +
    d.n +
    '</b><button data-act="drN" data-arg="1" aria-label="mehr">+</button></div><div class="chips">' +
    [2, 4, 6, 8, 10, 20, 30]
      .map((v) => chip(d.n === v, String(v), 'data-act="drSet" data-arg="' + esc(v) + '"'))
      .join('') +
    '</div></div>' +
    '<div class="dprow"><span>Bonus</span><div class="stepper"><button data-act="drM" data-arg="-1" aria-label="weniger">−</button><b>' +
    sgn(d.mod) +
    '</b><button data-act="drM" data-arg="1" aria-label="mehr">+</button></div></div>' +
    (typeof diceRow === 'function' ? diceRow(cur(), true) : '') +
    '<button class="btn big" data-act="drRoll">' +
    esc(expr.replace('-', '−')) +
    ' würfeln</button>';
}

function dieSvg(sides, n, cls) {
  let shape;
  if (sides === 20)
    shape =
      '<polygon class="df" points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5"/><polygon class="dl" points="32,15 50,44 14,44"/><path class="dl" d="M32 3 32 15M57 17.5 50 44M7 17.5 14 44M32 61 50 44M32 61 14 44"/>';
  else if (sides === 6) shape = '<rect class="df" x="8" y="8" width="48" height="48" rx="9"/>';
  else if (sides === 4) shape = '<polygon class="df" points="32,5 60,56 4,56"/>';
  else shape = '<polygon class="df" points="32,3 60,32 32,61 4,32"/><path class="dl" d="M4 32H60"/>';
  const ty = sides === 20 ? 38 : sides === 4 ? 46 : 38;
  return (
    '<span class="die ' +
    (cls || '') +
    '"><svg viewBox="0 0 64 64" aria-hidden="true">' +
    shape +
    '<text x="32" y="' +
    ty +
    '" text-anchor="middle">' +
    n +
    '</text></svg></span>'
  );
}
function showToast(e) {
  const t = $('#toast');
  clearTimeout(showToast.tm);
  clearInterval(showToast.iv);
  clearTimeout(showToast.st);
  /* Neue Anzeige: eigene Nummer; alte Animationen (Einzel- und Mehrfachwurf) dürfen das Ergebnis danach nicht mehr überschreiben */
  const seq = (showToast.seq = (showToast.seq || 0) + 1);
  t.onclick = null;
  const hsOld = showToast.hs || [];
  showToast.hs = [];
  hsOld.forEach((h) => {
    try {
      h && h.skip();
    } catch (x) {}
  });
  clearTimeout(showMulti.fade);
  clearTimeout(showMulti.fade2);
  clearInterval(showMulti.iv);
  clearTimeout(showMulti.st);
  document.querySelectorAll('.d3stage').forEach((x) => x.remove());
  document
    .querySelectorAll('.d3quake')
    .forEach((x) => x.classList.remove('d3quake')); /* neuer Wurf: alte grosse Effekte weg */
  const flat = (e.groups || []).flatMap((g) => g.rolls.map((v) => ({ v, sides: g.sides, neg: g.sign < 0 })));
  if (flat.length > 1) return showMulti(e, flat, seq);
  {
    const tray = $('#tray');
    if (tray) {
      tray.hidden = true;
      tray.replaceChildren();
    }
  } /* Schale eines früheren Mehrfachwurfs weg */
  const sides = e.sides || 0;
  if (!sides && !flat.length) {
    /* kein Würfelwurf (Ereignis, Hinweis): kleine Meldung statt Würfelfenster */
    hideRollToast(t, seq);
    const tot =
      typeof e.total === 'number' || /^\d/.test(String(e.total)) ? ': ' + e.total : e.total === '✗' ? ' ✗' : '';
    return bannerToast(
      e.label + tot,
      /* NT-02: nie mitten im Wort abbrechen («Konzentration a») */
      String(e.detail || '')
        .replace(/<[^>]*>/g, '')
        .replace(/^([\s\S]{0,220})\s[\s\S]*$/, (all, x) => (all.length <= 220 ? all : x + ' …'))
    );
  }
  const head =
    '<div class="tl">' +
    esc(e.label) +
    (e.pair ? ' <span class="mode">' + (e.adv ? 'Vorteil' : 'Nachteil') + '</span>' : '') +
    '</div>';
  const vals = e.pair || (flat.length === 1 ? [flat[0].v] : sides ? [e.nat ?? e.total] : []);
  const keep = e.pair ? e.keep : 0;
  const hl = e.crit ? ' crit' : e.fumble ? ' fum' : '';
  const use3 = typeof d3ok === 'function' && d3ok(sides);
  const set = use3 ? e.dset || d3setOf(cur()) : '';
  const rollMs = typeof vfxRollMs === 'function' ? vfxRollMs() : 850;
  const crl = use3 && typeof d3critLv === 'function' ? d3critLv() : 'aus';
  const nat = sides === 20 ? +vals[keep] : 0; /* natürliche 20/1 aus dem behaltenen W20, unabhängig vom Regel-Krit */
  /* Artefaktwürfel (Standard): räumliche WebGL-Würfel; bei langsamen Geräten Standbild, ohne WebGL oder bei Kontextverlust bisherige Darstellung */
  const art = use3 && typeof W3D !== 'undefined' && W3D.supports(sides, set);
  const wide =
    art && sides === 100
      ? ' w100'
      : art && sides === 4
        ? ' w4'
        : ''; /* W100 als Artefakt: Zehner- und Einerwürfel nebeneinander; W4 (Eckzahlen) und W100 auf dem Handy grösser */
  const dieH = (v, cls) =>
    use3
      ? '<span class="die d3 ' +
        cls +
        wide +
        '" style="--dg:' +
        D3_SETS[set].glow +
        '">' +
        d3svg(sides, v, set, {
          gold: / crit/.test(cls) && sides === 20,
          dead: / fum/.test(cls) && sides === 20,
          cracks: / fum/.test(cls) && sides === 20
        }) +
        '</span>'
      : dieSvg(sides, v, cls);
  const final = () => {
    if (seq !== showToast.seq) return;
    clearInterval(showToast.iv);
    t.onclick = (ev) => {
      if (ev.target.closest('[data-act]')) return;
      hideRollToast(t, seq);
      if (typeof histOpen === 'function') XA.histOpen();
    };
    const dice = vals.map((v, i) => dieH(v, 'land' + (i === keep ? hl : ' drop'))).join('');
    const tip = typeof rollTip === 'function' ? rollTip(e) : '';
    t.innerHTML =
      '<div class="trow"><div class="dice' +
      wide +
      '">' +
      dice +
      '</div><div class="tt">' +
      head +
      '<div class="tv' +
      hl +
      '">' +
      esc(e.total) +
      '</div><div class="td">' +
      esc(e.detail) +
      (e.crit ? ' · Kritischer Treffer' + (nat && nat < 20 ? ' (erweiterter Bereich)' : '') + '!' : '') +
      '</div></div>' +
      (e.boost && !e.preview
        ? '<button class="tplus" data-act="boostOpen" data-arg="' +
          esc(String(e.boostToken || '')) +
          '" aria-label="Nachbessern: Inspiration, Glückskind, Würfel von Verbündeten" title="Nachbessern">＋</button>'
        : '') +
      '</div>' +
      (tip ? '<div class="ttip">' + tip + '</div>' : '');
    if (art)
      t.querySelectorAll('.die.d3').forEach((el, i) => {
        const svg = el.innerHTML;
        if (!W3D.still(el, sides, vals[i], set, { gold: i === keep && nat === 20, dim: i !== keep || nat === 1 }))
          el.innerHTML = svg;
        else if (i === keep && nat === 1 && typeof d3cracks === 'function')
          el.insertAdjacentHTML(
            'beforeend',
            '<svg class="d3s d3crkov" viewBox="0 0 100 100" aria-hidden="true">' + d3cracks(D3_SETS[set]) + '</svg>'
          ); /* Risse im Würfel wie bisher */
      });
    if (use3) {
      d3snd('land', 1, set);
      if (nat !== 20 && nat !== 1 && typeof vfxVibrate === 'function') vfxVibrate('land');
      if (nat === 20 || nat === 1) {
        const el = t.querySelectorAll('.die')[keep];
        d3effect(el, set, nat === 20 ? 'n20' : 'n1', crl);
        d3snd(nat === 20 ? 'n20' : 'n1');
        if (typeof vfxVibrate === 'function') vfxVibrate(nat === 20 ? 'n20' : 'n1');
      }
    }
    showToast.tm = setTimeout(() => hideRollToast(t, seq), tip ? 9000 : 6500);
  };
  t.hidden = false;
  t.classList.remove('pop');
  void t.offsetWidth;
  t.classList.add('pop');
  let reduce = false;
  try {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (x) {}
  if (use3) {
    if (!rollMs || reduce || (art && !W3D.canAnimate(sides, set))) return final();
    t.innerHTML =
      '<div class="trow"><div class="dice' +
      wide +
      '">' +
      vals
        .map(() => '<span class="die d3 rolling3' + wide + '" style="--dg:' + D3_SETS[set].glow + '"></span>')
        .join('') +
      '</div><div class="tt">' +
      head +
      '<div class="tv dim">…</div></div></div>';
    d3snd('roll', vals.length, set);
    let left = vals.length;
    const hs = [];
    t.querySelectorAll('.die').forEach((el, i) => {
      const o = {
        dur: Math.round(rollMs * 0.9) + i * (rollMs > 400 ? 140 : 50),
        onDone: () => {
          if (--left === 0) final();
        }
      };
      hs.push((art && W3D.roll(el, sides, vals[i], set, o)) || d3roll(el, sides, vals[i], set, o));
    });
    showToast.hs = hs;
    t.onclick = () => {
      hs.forEach((h) => h.skip());
    };
    return;
  }
  if (!sides || reduce || !rollMs) return final();
  const flick = () => 1 + Math.floor(vrand() * sides);
  t.innerHTML =
    '<div class="trow"><div class="dice">' +
    vals.map((_, i) => dieSvg(sides, flick(), 'rolling' + (i ? ' r2' : ''))).join('') +
    '</div><div class="tt">' +
    head +
    '<div class="tv dim">…</div></div></div>';
  showToast.iv = setInterval(() => {
    t.querySelectorAll('.die text').forEach((x) => {
      x.textContent = flick();
    });
  }, 70);
  showToast.st = setTimeout(final, Math.min(e.pair ? 950 : 750, rollMs));
}
const logHtml = () =>
  S.log.length
    ? S.log
        .map(
          (e) =>
            '<li><span>' +
            esc(e.label) +
            '</span><b' +
            (e.crit ? ' class="crit"' : '') +
            '>' +
            esc(e.total) +
            '</b><small>' +
            esc(e.detail) +
            '</small></li>'
        )
        .join('')
    : '<li class="empty">Noch nichts gewürfelt. Tippe auf einen Wert.</li>';

/* ---------- Bausteine ---------- */
const chip = (on, label, attrs, dis) =>
  '<button type="button" class="chip' +
  (on ? ' on' : '') +
  '"' +
  (dis && !on ? ' disabled' : '') +
  ' ' +
  attrs +
  '>' +
  label +
  '</button>';
const sel = (path, val, opts, extra = '') =>
  '<select data-bind="' +
  esc(path) +
  '" ' +
  extra +
  '>' +
  opts
    .map(
      ([v, l]) =>
        '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>'
    )
    .join('') +
  '</select>';
const num = (path, val, extra = '') =>
  '<input type="number" inputmode="numeric" data-bind="' +
  esc(path) +
  '" data-type="num" value="' +
  esc(val) +
  '" ' +
  extra +
  '>';
const txt = (path, val, ph = '', extra = '') =>
  '<input type="text" data-bind="' +
  esc(path) +
  '" value="' +
  esc(val) +
  '" placeholder="' +
  esc(ph) +
  '" ' +
  extra +
  '>';
const area = (path, val, ph = '', rows = 4) =>
  '<textarea data-bind="' +
  esc(path) +
  '" data-norender rows="' +
  rows +
  '" placeholder="' +
  esc(ph) +
  '">' +
  esc(val) +
  '</textarea>';
const field = (label, inner, hint) =>
  '<label class="fld"><span>' + label + '</span>' + inner + (hint ? '<em>' + hint + '</em>' : '') + '</label>';
const abOpts = (list) => (list || AB).map((k) => [k, AB_DE[k]]);
function featOptions(cat, hb, cls, lv) {
  const o = [];
  for (const [id, f] of Object.entries(FEATS)) {
    if (f.minLevel && lv < f.minLevel) continue;
    if (cat === 'origin' && f.cat !== 'origin') continue;
    if (
      cat === 'asi' &&
      !(
        f.cat === 'general' ||
        f.cat === 'origin' ||
        (f.cat === 'epic' && lv >= 19) ||
        (f.cat === 'style' && cls.fightingStyle)
      )
    )
      continue;
    if (cat === 'style' && f.cat !== 'style') continue;
    if (cat === 'asi' && f.onlyCls) continue; /* Klassenwahl statt Talent */
    o.push([
      id,
      f.name +
        (f.orig ? ' ✦' : '') +
        (f.src === 'phb' ? ' (PHB)' : '') +
        (cat === 'asi' && f.cat === 'origin' ? ' (Herkunft)' : '')
    ]);
  }
  for (const h of Object.values(hb))
    if (
      h.kind === 'feat' &&
      (cat === 'asi' || (h.cat || 'general') === cat || (cat === 'origin' && h.cat === 'origin'))
    )
      o.push(['hb:' + h.id, h.name + ' (Hausregel)']);
  return o;
}
const spellName = (id) => (getSpell(id, S.hb) || { name: id }).name;

/* ---------- Kopfzeile ---------- */
const HUE = {
  bar: '#C8553D',
  brd: '#C77DBA',
  cle: '#E8C66A',
  dru: '#7FA65A',
  fig: '#B8875A',
  mon: '#5FA8A0',
  pal: '#E2AE52',
  ran: '#6E9F6A',
  rog: '#8C8FA8',
  sor: '#D9603B',
  wlk: '#9A6BD1',
  wiz: '#5B8FD9'
};
/* Nur echte Rasterbilder als Porträt: fremde Daten vom Tisch oder aus Dateien gelangen sonst in ein Style-Attribut */
const safeImg = (d) =>
  typeof d === 'string' && d.length < 4e6 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(d)
    ? d
    : '';
const ownKey = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function sigil(ch, extra) {
  const pt = typeof ch.portrait === 'string' ? ch.portrait : '';
  const cls = ownKey(HUE, ch.cls) ? ch.cls : '';
  const img = pt === 'img' ? safeImg(ch.portraitImg) : '';
  if (img)
    return (
      '<span class="sigil art" style="background-image:url(' +
      imgUrl(img) +
      ')"' +
      (extra || '') +
      ' aria-hidden="true"></span>'
    );
  if (pt.startsWith('art:') && ownKey(ART, pt.slice(4)))
    return (
      '<span class="sigil art" style="background-image:url(' +
      imgUrl(ART[pt.slice(4)]) +
      ')"' +
      (extra || '') +
      ' aria-hidden="true"></span>'
    );
  const pic = typeof portraitPic === 'function' ? portraitPic(pt, extra) : '';
  if (pic) return pic;
  if (pt === 'ini' || !ownKey(CREST, cls)) {
    const ini =
      String(ch.name || '?')
        .replace(/^Beispiel:\s*/, '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase() || '?';
    return (
      '<span class="sigil" style="--h:' +
      (HUE[cls] || 'var(--gold)') +
      '"' +
      (extra || '') +
      ' aria-hidden="true">' +
      esc(ini) +
      '</span>'
    );
  }
  return (
    '<span class="sigil crest" style="--h:' +
    (HUE[cls] || 'var(--gold)') +
    '"' +
    (extra || '') +
    ' aria-hidden="true">' +
    crestSvg(cls) +
    '</span>'
  );
}
const psig = (p) => sigil({ name: p.char, cls: p.cls, portrait: p.portrait, portraitImg: p.pimg });
/* Bildmarke Fablecrown (Krone mit Feder), aus marke/Fablecrown_Logo_Original.png abgeleitet: marke/icons.py → marke/header-96.webp */
const LOGO =
  '<img class="mark" src="data:image/webp;base64,UklGRjQMAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSDICAAABoATJtmnbGgvPtm2bPdu2rZ5t+9tu2rZt2zb3WmuOz6s9I37zR8QEoODWAbbftpveC8xh/OjWdX0AOIsiNw5ovfOZxBzHJzY2B5wpIge0u+RXkjFJPiRFkj+f3wKwReJR4dAvZEjMdQrkDztLwxeBR78XySjMvQTy8W7whTEOS35jEKoogT9NhyuYcdhNRqoZyXXwBfLYzyBUVCI3wxfAYyczoaoSuBb+XxzmMgiVlcgxcP9g0f6XJFQ3ydeNjQVgrH+ckQpH3gYHwGEtA1UOnA4HY2p8mZJOSd6tYIzHdgYqHbka3lT6VJJWSd4sbTCLkWonjgRuEsWCXI4631D0En5UeToTFRcOP4NRs8h9DzJplnjX5xTNhO9S+9/V+9///4Hla4puP7/IpJnwnasZNYu8ZZV2m7pkVD329i8y6ZX4WmkcYdAr8BTQWUSvxP6weECiVlGestZjPPXiLHhY+zijTkleLm0MHAZoFTgRDoDDVQwaRd4BBwDW1v5Mkj4Sf2xp7N/gMIpB1Mm4CA7/7LGDmTYZL4THvxqPy5jpkvEO78y/wVh7IzNNMj5WyVgU1JqyVzOIGhkfqgqLghuYs8moQ0q8tgIsCmsslv/MIPmTQO4GLApvHLrcTwbJlwTy5cGwBkXqYVZ9RMYoeZEYyW93V4RDUVuDmts/ICkxSUmTFBPJz483BRyK0QGVpl/7BXP67a2LawLOoFiNB1Bv8pE73vm9ZKX37zs9vTEAb1FYVlA4INwJAAAwLACdASpgAGAAPj0YiUMiIaEWrVZ4IAPEtQBa5/RgF+5/Iz2WeYesb4BGEfePs/7L/O+0blqvWJ5h/2f9cP0Rf5D1AP6h/l+sV9AD9ZvTg/cb4Pv2+/cH2h///diumD8mex+Ty++boz+3eoF+K/xP+3flV/R+PgAB+Tfy7/Kfmr/hOeTuX/+DxotAD85/8j2Wf4//n/5T8yvaz+b/3P/h/5P4Bf5N/Qv9p/eP3k/x3gU/aP2bf2vKnw44Kd8t5lRDnWu3yfOw47WlCleGyd6NuApOTE+kkij5jY2blyNNvHMl7iriLc66B1bL2LUSyIAB9bfnPXINVXqscSqtjMgDFrg7k1ls27b+DZ22osXZrMWrpY+jTkfWlVXv3NBH2fYXaGx3MRMU59clOdtny2wayYpO4V24jWzkGsDcALZlAgukes1YLeRFnLXc9JsVsoa2zujjp9MtuGOCVAy3aZTbylVsR7sb2oYv2AD+/3yBtscBfP95H3qLPqU2KmQO+hxV86bLmK8r9TNHQ6Jc8NqBn/SjUtwMRL7z4+xfz2lPHaotxi8S3f7My0b+bqb+Vvu2jsVnxJe64j7hezW550H/s8nukKzvjLGWNp7BZ3ORkP/v8bjRLLleiJl+KPnePXyyYr0yFFmNwF4fHClmSHHjpckzKgU1I/MyNY/s7qfTeQFVxvSrVirkfNT3tGztjn82IlUT2qpQo2JUjGmOpS6ZPUVaXXTmJgCkmGXEmm4K79Y4y8PKUMlYpBQv1xJt+VSYQhAqJWA/sFoQRXPwpS0R1eZZqCwrB2zlEYumOb57Q29bF1AVsdYDWcqqUiH5v3OPpD/T8RDIbzEIVEb5bsb7o8b60ke+D6az0uEqeMoe7O013bdUsb7LoboKuXwzGE/2MwqOm0wHyTZvrIs+B4lYmpfpDdAOFI8c9CtfdDb77+eV0IOu50Gd8KuG4UL+cv63oEID39FB7F7ixA+67U/fLU/7/++mKegSkfWcygxf1CJD0tR3CY7rCk/pSlNiXu43GTT8HWtzdx/9ZXgTKnTzFbcG1liJ7/8p5iNhU+AOOAvBV/nYz3pvjjAOrhJbRw4Tme1hHphzvZMMDpbeMjPCy6OoCvwH0cYdUiiaJaXFtqIqBdIMpI20ZVpLmf8kb32OUMMhCwXHk7pKzxW7/sH8VgquTapyK/8E6ch1p7jbD0fTLQl3bPOdgm9+w6f6G21+n1gcntYNSdzvPea6CUL8zWsogx0KuWfVFL3zMZF8uYRWy59/CDj5F4mMnszCrZCxMuR+IpQ62scKiEdAIQnFP5eimcKB4WUks5LMIp/+DIrwlPyKFvycLIC2Y7TRuZuSWUW9hyGW3huPhqg1lE1vH42tUaWdfzef58WqXlWWjGUFS5EAG569n0S4lHEXIonIBSontEuuH3IxYVlxIjnB3iZ24gN7bOAZl4g6DjSn+3EM6e+xwBdiqawHTdARpHw/WGauYjs7911FeHpCjCOP2mghe1N3iC5ttv/o73s+WfPQPiqzwOGvluTP4dOxVrucCNMZb9UW3Yit9lBr5bzFa93Y2jErh+AiwQb9mQsVOdT24L7x9u3KqffwCeEoESjtOytQv8ZyaQbxijlKm1s/OFRZ0PHfwJdMOUCQJBsuP4aw5LNNT3dJPS3fHctmQUHGBU+N7NNX8jpvAkbxzppbpiuP3OnSozluVdlLRyachUrg4dBzwwgDXbsAfGHss2voPoSs52tUdkK1zbHzX6oUv8g+rsAQ4SmvJnCxnXo+D+tQcHf9KIZch1MEj/8AiCy9tv9wTTC4EC4Y1T6DqGanMGUnoC8/waVHz2XItwB5Eg//+Bnl7tYSan9pKsu+Py1SsDkxqqdTLyEXuC/Gey7qCs23et3en9rnr6o5bwBqkS/c+48ufzw3U3d50OtzOQ7Zq3RTL+OaLh2DcSs0dGiDDtzdnVWA8DDZ4tkeVFOLjrXBlbCp2Ookk3/n2OVPv5dxSj3Lj2WG4sQY0I87OUN1JKOjKNqG8PsXcKF9d7RD79vL1glw9ViwQ8BIddxWK/SbJdrz2Q/AK4k5IkWmHIBwh5Reha+AYZ33BUS85VWdQi4q5ufUcjOKfBpNZx/YXZgH5MSfcj/RHpKDKdGXf3PCrLkp1WL8b4cswNi+FP9TcGznzyRRrDeP8l6cQ639emFUqvys/8AVr4BQ4n4MtmAOMK7rc1EBO+JvIHeEHa1+FIkpAS8BtWbFVUbFK9i3AWnlIy01NpCj239FoKQorkbSHgeyzRVndGha2vOaKbIP0APlRYjZCkxv/IdzOVZQXfgq30SlR7UQjwc8F1HkP4DqasI0EtJfXDFPV7NeVNb/5uZ6VGPv6iRQD1TYpBcEAsDPQsboP5sVZHdLJyMRmpGScHc3xV25bCfg8I8zN24jLFnXjXHLNAFwVLf/Im+5ln3riADTsq/tgl/Skqr35QG+w0nuiUFVR6gdqjvtNGjEUQStsBG9nKy4Xj46s943iGIFlatSPyXpXpvg27ld7dJgOpSIqg//XtrzAi5hbbk10xbYS4TvSERh9gyi7DesmrdswOIyvJo/SYcFuyN6kIfOEnyCYDNclvfxnemnGKfBt0Z8K8zEy7iQbpA53jMiMcYkTNCH/I2LnVfUStRqyCX4oi+QsNcxyl9omUmMfkIRWip++XB0BPtpg4AsW1AQa/sAF5Qsys6jYtSZbSf9nKD/607bvdn5OAoMC2IXuQg29kwaqVCXy7F+JTog+Uwdf+4ICXmJtOSAehvjcBZIFm3KcgO3Al6L7ubYQNhC5/FWsSsd5Inh5BB1ER48IcOeYcZHs/vpBSf1Zmr25Kp//nqdBvPet1Et2c+pXiCxb3mBZMEQydVrjRSaLSM3ebuEA8N42NPBjys2sY62zh9xBUr91VFkEXN5L4efJhkmwDg2UX9F9MjXdtPaEQ75BMyqOUWz9lgQFpuurLJAwH3ZQw317NfqU2K+2RMhMLV99aE0GNfUS9c5cQOo+7KdUODnb51WmGQOrfIXKqz9lv3KIavb3UJ7iDRc/2LmagF6Idu+eoBv34oFX0W/HSkxxdsDpBL4+dkJmrKJD7GbxU6/BYsRlz090Ylap6tb6ALLJ1JL/rsVCjnqFtJyuvgH5xiqtGz7NyFLMCRTAtNPA/B/9gMB/WFTppGY9lZu2zh3kGwu4hhvj54ORTHUr7k4Jnb/uLDOboYl6bpSvPJTkszbwJYViDZFVfHFXHZNSYBkLaTwAr/BETk5EIjfSGeF3ZFNJjkQW1cyNF9oreD5OsrrAXcmBadjgpoZvEEpMPcbka39kkfQYZ00CJ2Isr9K36eNzi6wWgxgUB1+1Qa7fvnJr2Pz0AP3FeCU58X1AAAA" alt="" width="30" height="30" decoding="async">';
/* Keep unchanged navigation DOM (focus, open menus, decoded images). Dynamic status is painted separately. */
const NAV_MARKUP = new WeakMap();
function navPaint(el, html) {
  if (!el) return;
  if (NAV_MARKUP.get(el) === html && el.firstElementChild) return;
  el.innerHTML = html;
  NAV_MARKUP.set(el, html);
}
/* PO 12.12.: Erschaffen findet einmal statt. Der Reiter erscheint nur, solange der aktive Held im Bau ist (oder kein Held
   da ist); einen fertigen Helden bearbeitet man über den Bogen («✎ Held bearbeiten», «Stufenaufstieg»), dann heisst er
   «Bearbeiten». Helden ohne Feld «building» (alle bisherigen) gelten als fertig. */
function navBuild() {
  const ch = cur();
  if (!ch || ch.building) return [['build', 'Erschaffen']];
  return S.view === 'build' ? [['build', 'Bearbeiten']] : [];
}
function renderTop() {
  const ch = cur();
  const tabs = [['heroes', 'Helden'], ['sheet', 'Bogen'], ...navBuild(), ['camp', 'Tisch'], ['spells', 'Zauberbuch']];
  const more = [
    ['adv', 'Abenteuer'],
    ['mobs', 'Bestiarium'],
    ['hb', 'Hausregeln'],
    ['help', 'Hilfe']
  ];
  const moreOn = more.some(([k]) => S.view === k);
  navPaint(
    $('#top'),
    '<div class="wrap"><div class="bar"><button class="brand" data-act="view" data-arg="heroes">' +
      LOGO +
      'Fablecrown</button>' +
      '<nav class="tabs" role="tablist">' +
      tabs
        .map(
          ([k, l]) =>
            '<button role="tab" aria-selected="' +
            (S.view === k) +
            '" class="' +
            (S.view === k ? 'on' : '') +
            '" data-act="view" data-arg="' +
            esc(k) +
            '">' +
            l +
            '</button>'
        )
        .join('') +
      '<details class="mnu tmore"><summary class="' +
      (moreOn ? 'on' : '') +
      '">' +
      (moreOn ? more.find(([k]) => S.view === k)[1] : 'Mehr') +
      ' <span aria-hidden="true">▾</span></summary><div class="mnul">' +
      more
        .map(
          ([k, l]) =>
            '<button class="' +
            (S.view === k ? 'on' : '') +
            '" data-act="view" data-arg="' +
            esc(k) +
            '">' +
            l +
            '</button>'
        )
        .join('') +
      '<hr><button data-act="histOpen">Würfelverlauf</button><button data-act="chrOpen">📜 Chronik und Personen</button><button data-act="slOpen">✦ Claude fragen</button><button data-act="hlOpen">Hilfen: ' +
      hlLabel() +
      '</button><button data-act="stOpen">💬 Rückmeldung</button></div></details></nav>' +
      '<button class="mbtn mwarn" data-act="warnOpen" hidden aria-label="Offene Punkte"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4.5M12 17.2v.1"/></svg><b></b></button><button class="mbtn mdice" data-act="drOpen" aria-label="Würfelbecher"><svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,4 56,18 56,46 32,60 8,46 8,18"/><polygon points="32,18 46,42 18,42"/></svg></button>' +
      '<button class="tbtn tsearch" data-act="search" title="Suchen (Strg+K oder /)" aria-label="Suchen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button>' +
      '<button class="tbtn" data-act="themeOpen" title="Stimmung wählen" aria-label="Stimmung wählen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-1 .8-1.7 1.9-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8Z"/><circle cx="7.5" cy="11" r="1.3"/><circle cx="10.5" cy="7" r="1.3"/><circle cx="15" cy="7.5" r="1.3"/></svg></button>' +
      (ch
        ? '<button class="curhero" data-act="view" data-arg="heroes" title="Helden wechseln">' +
          sigil(ch) +
          '<span>' +
          esc(ch.name.replace(/^Beispiel:\s*/, '')) +
          '</span></button>'
        : '') +
      '</div><span id="saveState" class="savest"></span></div><div id="turnbar"></div>'
  );
  paintSave();
  paintTurn();
  navPaint($('#bnav'), bnavHtml());
}

/* ---------- Heldenauswahl ---------- */
let heroFilterDraft = '';
function heroFilterPaint() {
  const input = $('#heroFilterQ'),
    count = $('#heroFilterCount');
  if (!input || !count || S.view !== 'heroes') return;
  let n = 0;
  const matches = sheetSearchMatcher(input.value),
    rows = document.querySelectorAll('#view .heroes article[data-hero-search]');
  for (const row of rows) {
    row.hidden = !matches(row.dataset.heroSearch);
    if (!row.hidden) n++;
  }
  count.textContent = n + ' von ' + rows.length + ' Helden' + (n ? '' : ' – keine Treffer');
}
function heroFilterRestore() {
  const input = $('#heroFilterQ');
  if (!input) return;
  input.value = heroFilterDraft;
  heroFilterPaint();
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'heroFilterQ' && S.view === 'heroes' && e.target.isConnected) {
    heroFilterDraft = e.target.value;
    heroFilterPaint();
  }
});
function renderHeroes() {
  const ids = Object.keys(S.chars).sort((a, b) => (S.chars[b].updated || 0) - (S.chars[a].updated || 0));
  const failed = [];
  let h =
    '<div class="hero-intro banner' +
    (ids.length ? ' hintro' : '') +
    '" style="' +
    bannerStyle('paladin') +
    '"><h1>Deine Helden</h1><p>Wähle einen Helden zum Spielen, erschaffe einen neuen oder lade einen gesicherten Helden aus einer Datei.</p></div>' +
    backupLine(ids.length) +
    (typeof advResumeHtml === 'function' ? advResumeHtml() : '') +
    (ids.length > 1
      ? '<div class="sheetfilter"><label for="heroFilterQ">Helden suchen</label><input type="search" id="heroFilterQ" placeholder="Name, Klasse, Volk …" autocomplete="off"><small id="heroFilterCount" aria-live="polite"></small></div>'
      : '') +
    '<div class="heroes">';
  /* UX09-01: Der aktive, darstellbare Held steht vor «Neuen Helden erschaffen»; ohne Helden bleibt Erschaffen die Hauptaktion. */
  /* PO 12.12. (Fehltipps): Am Tisch sehen alle den aktiven Helden – Wechsel nur nach Rückfrage */
  const swCf = (toName, toId) => {
    const ch0 = cur();
    if (!S.camp || !ch0 || toId === ch0.id) return '';
    return (
      ' data-confirm="' +
      esc(
        'Am Tisch spielst du gerade ' +
          ch0.name +
          '. Danach sehen alle ' +
          toName +
          (S.combat && S.combat.active ? ', auch im laufenden Kampf.' : '.')
      ) +
      '"'
    );
  };
  const newHero =
    '<button class="newhero" data-act="newChar"' +
    swCf('den neuen Helden', '') +
    '><span class="plus">+</span><b>Neuen Helden erschaffen</b><span>Schritt für Schritt, alles wird für dich berechnet.</span></button>';
  let first = '',
    rest = '';
  for (const id of ids) {
    const ch = S.chars[id];
    let c;
    try {
      c = derive(ch, S.hb);
    } catch (e) {
      failed.push({
        id,
        name: typeof ch.name === 'string' ? ch.name : 'Held',
        why: String((e && e.message) || e).slice(0, 80)
      });
      continue;
    }
    const conf = S.confirm === 'del:' + id;
    const card =
      '<article class="hero' +
      (id === S.cur ? ' cur' : '') +
      '" data-hero-search="' +
      esc([ch.name, c.classLabel, c.subName, c.sp.name, c.bg.name].filter(Boolean).join(' ')) +
      '">' +
      (id === S.cur ? '<span class="curlbl">Aktiv</span>' : '') +
      sigil(ch) +
      '<div><h3>' +
      esc(ch.name) +
      '</h3><p>' +
      c.classLabel +
      (c.hasSub && !c.multi && c.subName ? ' · ' + esc(c.subName) : '') +
      '<br class="hbr"><span class="hdot"> · </span>' +
      c.sp.name +
      ' · ' +
      esc(c.bg.name) +
      '</p></div>' +
      '<div class="mini"><span><b>' +
      c.ac +
      '</b>RK</span><span><b>' +
      c.hpMax +
      '</b>TP</span><span><b>' +
      sgn(c.init) +
      '</b>Init</span></div>' +
      (c.warn.length ? '<p class="warnline">' + c.warn.length + ' Auswahl(en) offen</p>' : '') +
      '<div class="acts"><button class="btn" data-act="play" data-arg="' +
      esc(id) +
      '"' +
      swCf(ch.name, id) +
      '>Spielen</button><button class="btn ghost" data-act="edit" data-arg="' +
      esc(id) +
      '"' +
      swCf(ch.name, id) +
      '>' +
      (ch.building ? 'Weiter erschaffen' : 'Bearbeiten') +
      '</button></div>' +
      '<div class="acts2"><button data-act="exportOne" data-arg="' +
      esc(id) +
      '">Exportieren</button><button data-act="dupChar" data-arg="' +
      esc(id) +
      '">Duplizieren</button>' +
      (conf
        ? '<button class="del" data-act="delChar" data-arg="' +
          esc(id) +
          '">Wirklich löschen?</button><button data-act="noDel">Nein</button>'
        : '<button class="del" data-act="askDel" data-arg="' + esc(id) + '">Löschen</button>') +
      '</div></article>';
    if (id === S.cur && !first) first = card;
    else rest += card;
  }
  h +=
    first +
    newHero +
    rest +
    '</div>' +
    brokenHtml(failed) +
    (isApp() ? transferHtml() : '') +
    '<div class="herobar"><label class="btn ghost filebtn" title="Fablecrown- oder Heldenbuch-Datei (.json) oder Charakterbogen-PDF aus D&amp;D Beyond">Sicherung oder Held laden<input type="file" id="importFile" accept=".json,application/json,.pdf,application/pdf"></label><button class="btn ghost" data-act="importText">Text einfügen</button>' +
    (typeof vaultBtn === 'function' ? vaultBtn() : '') +
    '<button class="btn ghost" data-act="exportAll" title="Helden, Hausregeln, Abenteuerfortschritt, Chronik und weitere lokale Spieldaten in einer Datei">Alles sichern</button></div>' +
    (!vaultOn()
      ? '<p class="hint">Deine Spieldaten liegen auf diesem Gerät. Für einen Gerätewechsel «Alles sichern» wählen und die Sicherung auf dem anderen Gerät laden. Automatische Synchronisation ist derzeit nicht verbunden.</p>'
      : '');
  return h;
}

/* ---------- Export / Import ---------- */
/* miss (Liste): C-02 (Audit 9.12.) – unlesbare Zusatzteile weglassen und hier nennen statt die ganze Sicherung abzubrechen */
function exportData(list, full, miss) {
  const d = { heldenbuch: 1, exportiert: new Date().toISOString(), chars: list, hb: Object.values(S.hb) };
  if (full) d.extra = backupExtras(miss);
  return JSON.stringify(d, null, 2);
}
const EXTRA_LABEL = {
  chr: 'Chronik',
  stand: 'Kampfstand',
  kb: 'Kampagnenbuch',
  hpJournal: 'TP-Journal',
  hpClosed: 'TP-Journal',
  hpLifecycle: 'TP-Journal',
  hpEndPending: 'TP-Journal'
};
/* „Alles sichern“: neben Helden und Hausregeln auch eigene Monster, gespeicherte Begegnungen und SL-Notizen (liegen sonst nur im Browser) */
function backupExtras(miss) {
  const notes = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf('heldenbuch_dm_') === 0 && localStorage.getItem(k))
        notes[k.slice(14)] = localStorage.getItem(k);
    }
  } catch (e) {}
  const ad = typeof advDb === 'function' ? advDb() : null;
  const x = {
    mobs: typeof ownMobs === 'function' ? ownMobs() : [],
    enc: typeof encLoad === 'function' ? encLoad() : [],
    dmNotes: notes,
    player: typeof myName === 'function' ? myName() : '',
    adv: ad ? ad.list : [],
    advSt: ad ? ad.st : {},
    advLast: ad ? ad.last : ''
  };
  const part = (k, fn) => {
    try {
      x[k] = fn();
    } catch (e) {
      if (!Array.isArray(miss)) throw e;
      miss.push(k);
    }
  };
  part('chr', () => (typeof chrReadStrict === 'function' ? chrReadStrict() : {}));
  part('kb', () => (typeof kbDb === 'function' ? kbDb() : {}));
  part('stand', () => (typeof standReadStrict === 'function' ? standReadStrict() : {}));
  part('hpJournal', hpJournalBackup);
  part('hpClosed', hpClosedBackup);
  part('hpLifecycle', hpLifeRecords);
  part('hpEndPending', hpEndRecords);
  return x;
}
// QA-01/MAX-09: optionaler Zusatz in v1-Sicherungen. Alte Dateien ohne Journal bleiben gültig.
const hpJournalScopeOK = (scope) =>
  typeof scope === 'string' && /^camp\/[a-z0-9-]{1,40}\/hp\/[A-Za-z0-9_-]{1,40}\/ops$/.test(scope);
function hpJournalEntry(scope, entry) {
  if (!hpJournalScopeOK(scope) || !nvPlain(entry) || typeof entry.ack !== 'boolean')
    throw new NvErr('Ungültiger TP-Journal-Kontext');
  return { scope, op: hpTxValidate(entry.op), ack: entry.ack };
}
function hpJournalBackup() {
  const out = [],
    prefix = 'hb_hp_tx_v1:';
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const pos = key.lastIndexOf(':'),
      scope = key.slice(prefix.length, pos),
      entry = hpJournalEntry(scope, JSON.parse(localStorage.getItem(key)));
    if (key !== hpDiskPrefix(scope) + entry.op.id) throw new NvErr('TP-Journal-ID');
    out.push(entry);
  }
  return out;
}
// R108-07: optional additive backup metadata; old backups without it are
// still valid. Completion markers are monotonically merged, never deleted.
function hpClosedBackup() {
  const scopes = new Set(hpClosedPending.keys()),
    prefix = hpClosedDiskKey('');
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(prefix)) continue;
    const scope = k.slice(prefix.length);
    if (!hpJournalScopeOK(scope) || localStorage.getItem(k) !== '1') throw new NvErr('Ungültiger Kampfabschlussmarker');
    scopes.add(scope);
  }
  return [...scopes].sort();
}
function hpEndBackupErrors(L) {
  if (L === undefined) return [];
  if (!Array.isArray(L)) return ['extra.hpEndPending: Liste erwartet'];
  const errors = [],
    seen = new Set();
  for (const e of L) {
    try {
      const doc = hpEndValidate(e.camp, e.doc),
        key = hpEndKey(e.camp, doc),
        raw = localStorage.getItem(key);
      if (seen.has(key) || (raw !== null && raw !== JSON.stringify(doc))) throw Error('Widerspruch');
      if (e.camp === S.camp && S.camp) throw Error('Tisch zuerst verlassen');
      seen.add(key);
    } catch (err) {
      errors.push('extra.hpEndPending: ' + err.message);
      if (errors.length >= 30) break;
    }
  }
  return errors;
}
function hpEndRestore(L, done) {
  if (!Array.isArray(L)) return;
  let n = 0;
  for (const e of L) {
    try {
      hpEndStore(e.camp, e.doc);
      n++;
    } catch (err) {
      done.failed.push('Ausstehender Kampfabschluss');
    }
  }
  if (n) done.push('Ausstehende Kampfabschlüsse (' + n + ')');
}
function hpLifeBackupErrors(L) {
  if (L === undefined) return [];
  if (!Array.isArray(L)) return ['extra.hpLifecycle: Liste erwartet'];
  const errors = [],
    seen = new Set();
  for (const e of L) {
    try {
      if (!nvPlain(e) || typeof e.camp !== 'string' || !/^[a-z0-9-]{1,40}$/.test(e.camp)) throw Error('Tisch');
      const life = hpLifecycleSchema(e.life, 'Kampf-Lebenszyklus'),
        k = hpLifeKey(e.camp, life);
      if (seen.has(k)) throw Error('doppelter Lebenszyklus');
      seen.add(k);
      const raw = localStorage.getItem(k);
      if (raw && raw !== JSON.stringify(life)) throw Error('Widerspruch');
      if (
        e.camp === S.camp &&
        S.combat?.active &&
        S.combat.hpLifecycle &&
        hpLifeCompare(life, S.combat.hpLifecycle) > 0
      )
        throw Error('aktiver Kampf; Tisch zuerst verlassen');
    } catch (x) {
      errors.push('extra.hpLifecycle: ' + x.message);
      if (errors.length >= 30) break;
    }
  }
  return errors;
}
function hpLifeRestore(L, done) {
  if (!Array.isArray(L)) return;
  let n = 0;
  for (const e of L) {
    try {
      hpLifePersist(hpLifecycleSchema(e.life, 'Kampf-Lebenszyklus'), e.camp);
      n++;
    } catch (x) {
      done.failed.push('Kampf-Lebenszyklus');
    }
  }
  if (n) done.push('Kampf-Lebenszyklen (' + n + ')');
}
function hpClosedErrors(L) {
  if (L === undefined) return [];
  if (!Array.isArray(L)) return ['extra.hpClosed: Liste erwartet'];
  const E = [],
    seen = new Set(),
    active = [S.combat, hpAwaitSnapshot].filter((c) => c?.active).map((c) => hpScopeOf(S.camp, c.id));
  for (const [i, scope] of L.entries()) {
    if (!hpJournalScopeOK(scope) || seen.has(scope))
      E.push('extra.hpClosed[' + i + ']: ungültiger oder doppelter Kampfabschluss');
    else if (active.includes(scope))
      E.push('extra.hpClosed[' + i + ']: aktiver Kampf steht im Widerspruch zur Sicherung; Tisch zuerst verlassen');
    seen.add(scope);
    if (E.length >= 30) break;
  }
  return E;
}
function hpRestoreClosed(L, done) {
  if (!Array.isArray(L)) return;
  let n = 0;
  for (const scope of L) {
    try {
      if (!hpJournalScopeOK(scope)) throw new NvErr('Kampfabschluss-Kontext');
      const k = hpClosedDiskKey(scope);
      localStorage.setItem(k, '1');
      if (localStorage.getItem(k) !== '1') throw Error('verify');
      n++;
    } catch (e) {
      done.failed.push('Kampfabschlussmarker ' + String(scope).slice(0, 90));
    }
  }
  if (n) done.push('Kampfabschlüsse (' + n + ')');
}
function hpJournalErrors(L) {
  if (L === undefined) return [];
  if (!Array.isArray(L)) return ['extra.hpJournal: Liste erwartet'];
  const errors = [],
    seen = new Set();
  for (const [i, e] of L.entries()) {
    try {
      const x = hpJournalEntry(e?.scope, e),
        k = hpDiskPrefix(x.scope) + x.op.id;
      if (seen.has(k)) throw new NvErr('doppelte Journal-ID');
      seen.add(k);
      const raw = localStorage.getItem(k);
      if (raw) {
        const old = hpJournalEntry(x.scope, JSON.parse(raw));
        if (JSON.stringify(old.op) !== JSON.stringify(x.op)) throw new NvErr('Widerspruch zum lokalen Journal');
      }
    } catch (err) {
      errors.push('extra.hpJournal[' + i + ']: ' + String(err.message || err));
      if (errors.length >= 30) break;
    }
  }
  return errors;
}
function hpRestoreJournal(L, done) {
  if (!Array.isArray(L) || !L.length) return;
  let n = 0;
  for (const e of L) {
    try {
      const x = hpJournalEntry(e.scope, e),
        k = hpDiskPrefix(x.scope) + x.op.id,
        raw = localStorage.getItem(k),
        old = raw ? hpJournalEntry(x.scope, JSON.parse(raw)) : null;
      if (old && JSON.stringify(old.op) !== JSON.stringify(x.op)) throw new NvErr('Widerspruch');
      const next = JSON.stringify({ op: x.op, ack: x.ack || !!old?.ack });
      localStorage.setItem(k, next);
      if (localStorage.getItem(k) !== next) throw Error('verify');
      n++;
    } catch (err) {
      done.failed.push('TP-Journal ' + String(e?.op?.id || '').slice(0, 32));
    }
  }
  if (n) {
    done.push('TP-Journal (' + n + ')');
    if (S.camp)
      bannerToast(
        'TP-Journal wiederhergestellt',
        'Zum Abgleich der Buchungen den passenden Tisch erneut betreten. Alte Kämpfe werden nicht automatisch aktiviert.'
      );
  }
}
function restoreExtras(x) {
  if (!x || typeof x !== 'object') return [];
  const done = [];
  done.failed = [];
  if (typeof x.player === 'string' && x.player.trim() && typeof myName === 'function' && !myName()) {
    const name = x.player.trim().slice(0, 24);
    setMyName(name);
    if (myName() === name) done.push('dein Name');
    else done.failed.push('Spielername');
  }
  if (Array.isArray(x.mobs) && x.mobs.length && typeof ownMobsStore === 'function') {
    const list = ownMobs();
    let n = 0;
    x.mobs.forEach((o) => {
      if (!ownMobValid(o)) {
        done.failed.push('ungültiges Monster');
        return;
      }
      const i = list.findIndex((y) => y?.id === o.id);
      if (i >= 0) list[i] = o;
      else list.push(o);
      n++;
    });
    if (n && ownMobsStore(list)) {
      ownMobsLoad();
      done.push(n + ' eigene Monster');
    } else if (n) done.failed.push('eigene Monster');
  }
  if (Array.isArray(x.enc) && x.enc.length && typeof encStore === 'function') {
    const list = encLoad();
    let n = 0;
    x.enc.forEach((e) => {
      if (!e || !e.id || list.some((y) => y.id === e.id)) return;
      if (!encRows(e.mobs)?.length || list.length >= 40) {
        done.failed.push('Begegnung ' + String(e.name || e.id));
        return;
      }
      list.push(e);
      n++;
    });
    if (n && encStore(list)) done.push(n + ' Begegnungen');
    else if (n) done.failed.push('Begegnungen');
  }
  if (x.dmNotes && typeof x.dmNotes === 'object') {
    let n = 0;
    Object.entries(x.dmNotes).forEach(([room, txt]) => {
      if (typeof txt !== 'string' || !txt) return;
      try {
        const k = 'heldenbuch_dm_' + room;
        const cur0 = localStorage.getItem(k) || '';
        const sep = '\n\n— aus der Sicherung —\n';
        if (cur0 === txt || cur0.split(sep).includes(txt)) return;
        const next = cur0 ? cur0 + sep + txt : txt;
        localStorage.setItem(k, next);
        if (localStorage.getItem(k) !== next) throw Error('verify');
        n++;
      } catch (e) {
        done.failed.push('SL-Notiz');
      }
    });
    if (n) done.push('SL-Notizen (' + n + ' Runde' + (n > 1 ? 'n' : '') + ')');
  }
  /* Chronik und Kampagnenbuch: Einträge je Buch zusammenführen (nach id), nichts Vorhandenes überschreiben */
  for (const [f, rd, wr, lab] of [
    ['chr', 'chrDb', 'chrSaveDb', 'Chronik'],
    ['kb', 'kbDb', 'kbSaveDb', 'Personen, Orte, Aufträge']
  ]) {
    if (!x[f] || typeof x[f] !== 'object' || typeof window[rd] !== 'function') continue;
    const d = window[rd]();
    let n = 0;
    Object.entries(x[f]).forEach(([k, L]) => {
      if (!Array.isArray(L) || !/^(adv:[a-z0-9-]{1,40}|tisch:.{1,60}|frei)$/.test(k)) return;
      const have = new Set((d[k] || []).map((e) => e && e.id));
      const add = L.filter((e) => e && e.id && typeof e.t === 'number' && !have.has(e.id));
      if (add.length) {
        d[k] = (d[k] || []).concat(add).sort((a, b) => a.t - b.t);
        n += add.length;
      }
    });
    if (n) {
      if (window[wr](d)) done.push(lab + ' (' + n + ')');
      else done.failed.push(lab);
    }
  }
  /* Spielstand: Abende nach id zusammenführen, beim Gesamtstand gilt der neuere */
  if (x.stand && typeof x.stand === 'object' && typeof standDb === 'function') {
    const d = standDb();
    let n = 0;
    Object.entries(x.stand).forEach(([k, v]) => {
      if (!v || typeof v !== 'object' || !/^(adv:[a-z0-9-]{1,40}|tisch:.{1,60}|frei)$/.test(k)) return;
      const cur0 = d[k] || {};
      const have = new Set((cur0.abende || []).map((a) => a && a.id));
      const add = (Array.isArray(v.abende) ? v.abende : []).filter(
        (a) => a && a.id && typeof a.t === 'number' && typeof a.x === 'string' && !have.has(a.id)
      );
      const g =
        v.gesamt && typeof v.gesamt.x === 'string' && (!cur0.gesamt || (+v.gesamt.t || 0) > (+cur0.gesamt.t || 0))
          ? v.gesamt
          : cur0.gesamt;
      if (add.length || g !== cur0.gesamt) {
        d[k] = { gesamt: g || null, abende: (cur0.abende || []).concat(add).sort((a, b) => a.t - b.t) };
        n += add.length || 1;
      }
    });
    if (n) {
      if (standSaveDb(d)) done.push('Spielstand (' + n + ')');
      else done.failed.push('Spielstand');
    }
  }
  if (Array.isArray(x.adv) && x.adv.length && typeof advImport === 'function') {
    const n = advImport(x.adv);
    if (advImport.errs && advImport.errs.length) {
      done.failed.push('Abenteuer: ' + advImport.errs.slice(0, 3).join(' · '));
      bannerToast('Abenteuer nicht geladen', advImport.errs.slice(0, 3).join(' · '));
    }
    if (!n) done.failed.push('Abenteuer');
    if (n)
      done.push(
        n === 1
          ? 'das Abenteuer „' + String((x.adv.find((a) => a && a.title) || {}).title || '').slice(0, 40) + '“'
          : n + ' Abenteuer'
      );
  }
  if (x.advSt && typeof x.advSt === 'object' && typeof advDb === 'function') {
    const d = advDb();
    let n = 0;
    Object.entries(x.advSt).forEach(([id, st]) => {
      if (!st || typeof st !== 'object' || !/^[A-Za-z0-9_-]{1,40}$/.test(id) || nvProto(id) || Array.isArray(st))
        return;
      if (d.st[id] && (+d.st[id].t || 0) >= (+st.t || 0)) return;
      d.st[id] = st;
      n++;
    });
    if (!d.last && typeof x.advLast === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x.advLast) && advGet(x.advLast)) {
      d.last = x.advLast;
      n++;
    }
    if (n) {
      if (advSave(d)) done.push('Abenteuer-Fortschritt');
      else done.failed.push('Abenteuer-Fortschritt');
    }
  }
  hpRestoreClosed(x.hpClosed, done);
  hpLifeRestore(x.hpLifecycle, done);
  hpRestoreJournal(x.hpJournal, done);
  hpEndRestore(x.hpEndPending, done);
  return done;
}
function backupLine(n) {
  if (!n) return '';
  let t = 0;
  try {
    t = +localStorage.getItem('hb_lastExport') || 0;
  } catch (e) {}
  const days = t ? Math.floor((Date.now() - t) / 864e5) : null;
  const warn = days === null || days >= 14;
  return (
    '<p class="backupline' +
    (warn ? ' warn' : '') +
    '">' +
    (days === null
      ? 'Noch keine Sicherung exportiert.'
      : 'Letzter Sicherungsexport: ' +
        (days === 0 ? 'heute' : 'vor ' + days + ' Tag' + (days === 1 ? '' : 'en')) +
        '.') +
    (warn
      ? ' Der Browser-Speicher ist kein Archiv – <button class="link" data-act="exportAll">jetzt alles sichern</button>.'
      : '') +
    '</p>'
  );
}
function markExported() {
  try {
    localStorage.setItem('hb_lastExport', String(Date.now()));
  } catch (e) {}
}
// A recovery export is explicitly not a complete/valid import file. It retains
// the exact unreadable strings for manual recovery without changing local data.
function bookRecoveryData() {
  const raw = {};
  for (const [key, read] of [
    [CHR_KEY, chrReadStrict],
    [ST_DB, standReadStrict]
  ]) {
    try {
      read();
    } catch (e) {
      const text = localStorage.getItem(key);
      if (text !== null) raw[key] = text;
    }
  }
  if (typeof CHR_OUT !== 'undefined')
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(CHR_OUT)) raw[k] = localStorage.getItem(k);
    }
  return Object.keys(raw).length ? JSON.stringify({ fablecrownRecovery: 1, raw }, null, 2) : null;
}
async function doExport(list, fname, full) {
  let data,
    miss = [];
  try {
    if (full && typeof chrFlush === 'function') await chrFlush();
    data = exportData(list, full);
  } catch (e) {
    /* C-02 (Audit 9.12.): ein beschädigter Zusatzteil (z. B. ein TP-Journal-Eintrag) darf die Heldensicherung nicht verhindern */
    if (full)
      try {
        data = exportData(list, full, miss);
      } catch (e2) {
        data = null;
      }
  }
  if (data && miss.length) {
    let recovery = null;
    try {
      recovery = bookRecoveryData();
    } catch (ignore) {}
    bannerToast(
      'Sicherung ohne ' + [...new Set(miss.map((k) => EXTRA_LABEL[k] || k))].join(', '),
      'Helden und übrige Daten sind gesichert. Der beschädigte Teil fehlt in der Datei' +
        (recovery ? '; seine Rohdaten kommen als eigene Rettungsdatei.' : '.') +
        ' Originale nicht löschen.'
    );
    try {
      const d = await (window.claude && window.claude.use ? window.claude.use('downloads') : null);
      if (!d) throw new Error('none');
      await d.save({ filename: fname, data });
      pushLog({ label: 'Exportiert (unvollständig)', total: '✓', detail: fname + ' gespeichert' });
      if (recovery) await d.save({ filename: 'Fablecrown_Rohdaten_Rettung.json', data: recovery });
    } catch (err) {
      if (err?.code !== 'declined') openModal('export', data);
    }
    return;
  }
  if (!data) {
    let recovery = null;
    try {
      if (full) recovery = bookRecoveryData();
    } catch (ignore) {}
    if (recovery) {
      bannerToast(
        'Keine vollständige Sicherung',
        'Beschädigte Rohdaten werden separat zur Rettung angeboten. Originale nicht löschen.'
      );
      try {
        const d = await window.claude.use('downloads');
        if (!d) throw Error('none');
        await d.save({ filename: 'Fablecrown_Rohdaten_Rettung.json', data: recovery });
      } catch (err) {
        if (err?.code !== 'declined') openModal('recoveryExport', recovery);
      }
      return;
    }
    bannerToast(
      'Sicherung nicht erstellt',
      'TP-Journal oder lokaler Speicher fehlerhaft. Vor dem Löschen Daten prüfen.'
    );
    return;
  }
  try {
    const d = await (window.claude && window.claude.use ? window.claude.use('downloads') : null);
    if (!d) throw new Error('none');
    await d.save({ filename: fname, data });
    if (full) markExported();
    pushLog({ label: 'Exportiert', total: '✓', detail: fname + ' gespeichert' });
  } catch (e) {
    if (e && e.code === 'declined') return;
    openModal('export', data);
  }
}
function fileName(ch) {
  return (
    (ch.name || 'held')
      .replace(/^Beispiel:\s*/, '')
      .replace(/[^\wäöüÄÖÜss -]/g, '')
      .trim()
      .replace(/\s+/g, '_') + '_Fablecrown.json'
  );
}
/* Import in zwei Schritten (GK-03): erst den ganzen Plan prüfen, ohne etwas zu verändern, dann übernehmen.
   Kein Teilimport: ein ungültiger Held, eine ungültige Hausregel oder ein ungültiger Zusatzteil verhindert alles. */
const IMPORT_MAX = 60e6,
  IMPORT_CHARS = 500;
const EXTRA_SHAPE = {
  player: 'string',
  mobs: 'list',
  enc: 'list',
  dmNotes: 'obj',
  chr: 'obj',
  kb: 'obj',
  stand: 'obj',
  adv: 'list',
  advSt: 'obj',
  advLast: 'string',
  hpJournal: 'list',
  hpClosed: 'list',
  hpLifecycle: 'list',
  hpEndPending: 'list'
};
function extraErrors(x) {
  if (x === undefined || x === null) return [];
  if (!nvPlain(x)) return ['extra: erwartet ein Objekt'];
  const E = jsonShapeErrors(x, 'extra', 2e6);
  if (E.length) return E;
  for (const [k, t] of Object.entries(EXTRA_SHAPE)) {
    const v = x[k];
    if (v === undefined) continue;
    if (t === 'string' ? typeof v !== 'string' : t === 'list' ? !Array.isArray(v) : !nvPlain(v))
      E.push('extra.' + k + ': erwartet ' + (t === 'string' ? 'Text' : t === 'list' ? 'eine Liste' : 'ein Objekt'));
  }
  if (!E.length) {
    E.push(
      ...hpJournalErrors(x.hpJournal),
      ...hpClosedErrors(x.hpClosed),
      ...hpLifeBackupErrors(x.hpLifecycle),
      ...hpEndBackupErrors(x.hpEndPending)
    );
    const bookKey = (k) => /^(adv:[a-z0-9-]{1,40}|tisch:.{1,60}|frei)$/.test(k);
    const entry = (e) => nvPlain(e) && typeof e.id === 'string' && !!e.id && Number.isFinite(e.t);
    if (x.dmNotes)
      for (const [k, v] of Object.entries(x.dmNotes))
        if (typeof v !== 'string') E.push('extra.dmNotes.' + k + ': Text erwartet');
    for (const f of ['chr', 'kb'])
      if (x[f])
        for (const [k, L] of Object.entries(x[f])) {
          if (!bookKey(k) || !Array.isArray(L)) {
            E.push('extra.' + f + '.' + k + ': gültiges Buch mit Liste erwartet');
            continue;
          }
          L.forEach((e, i) => {
            if (
              !entry(e) ||
              (f === 'chr' ? typeof e.x !== 'string' : !['p', 'o', 'a'].includes(e.typ) || typeof e.n !== 'string')
            )
              E.push('extra.' + f + '.' + k + '[' + i + ']: ungültiger Eintrag');
          });
        }
    if (x.stand)
      for (const [k, v] of Object.entries(x.stand)) {
        if (!bookKey(k) || !nvPlain(v)) {
          E.push('extra.stand.' + k + ': ungültiger Spielstand');
          continue;
        }
        if (
          v.abende !== undefined &&
          (!Array.isArray(v.abende) || v.abende.some((a) => !entry(a) || typeof a.x !== 'string'))
        )
          E.push('extra.stand.' + k + '.abende: ungültiger Spielabend');
        if (v.gesamt != null && (!nvPlain(v.gesamt) || typeof v.gesamt.x !== 'string' || !Number.isFinite(v.gesamt.t)))
          E.push('extra.stand.' + k + '.gesamt: ungültiger Gesamtstand');
      }
    if (x.advSt)
      for (const [k, v] of Object.entries(x.advSt)) {
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(k) || !nvPlain(v)) {
          E.push('extra.advSt.' + k + ': ungültiger Abenteuerstand');
          continue;
        }
        for (const f of ['flags', 'choice', 'cnt'])
          if (v[f] !== undefined && !nvPlain(v[f])) E.push('extra.advSt.' + k + '.' + f + ': Objekt erwartet');
        for (const f of ['tab', 'ch', 'sc'])
          if (v[f] !== undefined && typeof v[f] !== 'string') E.push('extra.advSt.' + k + '.' + f + ': Text erwartet');
        if (v.t !== undefined && !Number.isFinite(v.t)) E.push('extra.advSt.' + k + '.t: Zahl erwartet');
      }
    if (x.advLast && !/^[A-Za-z0-9_-]{1,40}$/.test(x.advLast)) E.push('extra.advLast: ungültige Abenteuer-ID');
    const dup = (L, path) => {
      if (!Array.isArray(L)) return;
      const seen = new Set();
      for (const e of L) {
        if (!e || typeof e.id !== 'string') continue;
        if (seen.has(e.id)) E.push(path + ': doppelte ID ' + e.id);
        seen.add(e.id);
      }
    };
    for (const f of ['chr', 'kb']) if (x[f]) for (const [k, L] of Object.entries(x[f])) dup(L, 'extra.' + f + '.' + k);
    if (x.stand) for (const [k, v] of Object.entries(x.stand)) dup(v?.abende, 'extra.stand.' + k + '.abende');
    for (const f of ['mobs', 'enc', 'adv']) dup(x[f], 'extra.' + f);
    if (Array.isArray(x.mobs))
      x.mobs.forEach((m, i) => {
        if (!ownMobValid(m)) E.push('extra.mobs[' + i + ']: ungültiges Monster');
      });
    if (Array.isArray(x.enc)) {
      const mids = new Set([...Object.keys(BESTIARY), ...(x.mobs || []).filter(ownMobValid).map((m) => 'u-' + m.id)]);
      x.enc.forEach((e, i) => {
        let total = 0;
        if (
          !nvPlain(e) ||
          typeof e.id !== 'string' ||
          !e.id ||
          typeof e.name !== 'string' ||
          !Array.isArray(e.mobs) ||
          !e.mobs.length ||
          e.mobs.some(
            (m) =>
              !nvPlain(m) ||
              !mids.has(m.mid) ||
              encInt(m.n, 1, ENC_ROW_LIMIT) === null ||
              (total += Number(m.n)) > ENC_LIMIT
          )
        )
          E.push('extra.enc[' + i + ']: ungültige Begegnung');
      });
    }
    if (Array.isArray(x.adv))
      x.adv.forEach((a, i) => {
        const err = advCheck(a);
        if (err) E.push('extra.adv[' + i + ']: ' + err);
      });
  }
  return E;
}
function importPlan(text) {
  if (typeof text !== 'string') throw new Error('Kein gültiger Heldentext.');
  if (text.length > IMPORT_MAX) throw new Error('Nicht geladen – die Datei ist zu gross (höchstens 60 MB).');
  let d;
  try {
    d = JSON.parse(text);
  } catch (e) {
    throw new Error('Kein gültiger Heldentext (JSON fehlerhaft).');
  }
  if (!nvPlain(d)) throw new Error('Im Text wurde kein Held gefunden.');
  if (d.chars !== undefined && !Array.isArray(d.chars)) throw new Error('Nicht geladen – chars: erwartet eine Liste.');
  let list = Array.isArray(d.chars) ? d.chars : d.id && d.cls ? [d] : [];
  /* FC68-07: Hausregel mit vorhandener ID: gleich → nicht nochmals, abweichend → als Kopie mit neuer ID, Verweise der mitgelieferten Helden umgestellt */
  const hbMap = Object.create(null),
    hbNotes = [];
  if (Array.isArray(d.hb)) {
    const seen = new Set();
    for (const h of d.hb) {
      const err = validHb(h);
      if (err) throw new Error('Nicht geladen – Hausregel: ' + err);
      if (seen.has(h.id)) throw new Error('Nicht geladen – doppelte Hausregel-ID: ' + h.id);
      seen.add(h.id);
    }
  }
  if (Array.isArray(d.hb))
    d.hb = d.hb
      .map((h) => {
        if (!nvPlain(h) || typeof h.id !== 'string' || !Object.prototype.hasOwnProperty.call(S.hb, h.id)) return h;
        if (JSON.stringify(S.hb[h.id]) === JSON.stringify(h)) return null;
        let nid;
        do {
          nid = h.id.slice(0, 50) + '_' + Math.random().toString(36).slice(2, 7);
        } while (nvOwn(S.hb, nid) || Object.values(hbMap).includes(nid) || d.hb.some((x) => x?.id === nid));
        hbMap[h.id] = nid;
        const nm = String(h.name || 'Hausregel').slice(0, 45) + ' (importiert)';
        hbNotes.push(
          'Hausregel „' + String(h.name || h.id).slice(0, 40) + '“ gab es schon anders – als „' + nm + '“ übernommen'
        );
        return Object.assign({}, h, { id: nid, name: nm });
      })
      .filter(Boolean);
  if (Object.keys(hbMap).length)
    list = list.map((c) => {
      if (!nvPlain(c)) return c;
      const n = JSON.parse(JSON.stringify(c));
      const raw = (id) => (typeof id === 'string' && nvOwn(hbMap, id) ? hbMap[id] : id);
      const ref = (id) => (typeof id === 'string' && id.startsWith('hb:') ? 'hb:' + raw(id.slice(3)) : id);
      const arr = (o, k, f = ref) => {
        if (Array.isArray(o[k])) o[k] = o[k].map(f);
      };
      arr(n, 'homebrew', raw);
      for (const k of ['bg', 'humanFeat', 'lessonsFeat', 'bgFeat']) if (k in n) n[k] = ref(n[k]);
      if (nvPlain(n.bgCustom) && 'feat' in n.bgCustom) n.bgCustom.feat = ref(n.bgCustom.feat);
      if (nvPlain(n.asi)) for (const a of Object.values(n.asi)) if (nvPlain(a) && 'feat' in a) a.feat = ref(a.feat);
      for (const m of [n, ...(Array.isArray(n.multi) ? n.multi : [])])
        if (nvPlain(m)) {
          for (const k of ['spells', 'cantrips', 'book', 'subSpells', 'styles']) arr(m, k);
          if (nvPlain(m.arcanum)) for (const k of Object.keys(m.arcanum)) m.arcanum[k] = ref(m.arcanum[k]);
        }
      if (nvPlain(n.mi))
        for (const m of Object.values(n.mi))
          if (nvPlain(m)) {
            arr(m, 'cantrips');
            if ('spell' in m) m.spell = ref(m.spell);
          }
      arr(n, 'bonusSpells', (v) => (nvPlain(v) ? { ...v, id: ref(v.id) } : ref(v)));
      if (nvPlain(n.play?.res))
        for (const [old, id] of Object.entries(hbMap)) {
          const k = 'hb_' + old;
          if (nvOwn(n.play.res, k)) {
            n.play.res['hb_' + id] = n.play.res[k];
            delete n.play.res[k];
          }
        }
      return n;
    });
  if (!list.length && !d.extra) throw new Error('Im Text wurde kein Held gefunden.');
  if (list.length > IMPORT_CHARS)
    throw new Error('Nicht geladen – zu viele Helden in einer Datei (höchstens ' + IMPORT_CHARS + ').');
  const who = (c, i) =>
    (c && typeof c.name === 'string' && c.name.trim() ? '„' + c.name.trim().slice(0, 40) + '“ ' : '') +
    '(chars[' +
    i +
    '])';
  /* Meldung mit Feldpfad, z. B. «chars[0].play.res: erwartet ein Objekt» */
  const at = (i, m) => {
    const b = 'chars[' + i + ']';
    return /^Held[.[]/.test(m) ? m.replace(/^Held/, b) : /^[A-Za-z]+[.[:]/.test(m) ? b + '.' + m : b + ': ' + m;
  };
  const errs = [];
  list.forEach((c, i) => {
    const e = validateChar(c);
    if (e.length)
      errs.push(
        (c && typeof c.name === 'string' && c.name.trim() ? '„' + c.name.trim().slice(0, 40) + '“: ' : '') +
          e
            .slice(0, 5)
            .map((m) => at(i, m))
            .join(' · ')
      );
  });
  if (errs.length)
    throw new Error('Nicht geladen – bestehende Helden bleiben unverändert. ' + errs.slice(0, 4).join(' | '));
  if (d.hb !== undefined && !Array.isArray(d.hb)) throw new Error('Nicht geladen – hb: erwartet eine Liste.');
  const hbErrs = [];
  (d.hb || []).forEach((h, i) => {
    const e = validHb(h);
    if (e)
      hbErrs.push(
        'Hausregel ' +
          (i + 1) +
          (h && typeof h.name === 'string' && h.name.trim() ? ' „' + h.name.trim().slice(0, 40) + '“' : '') +
          ' (hb[' +
          i +
          ']): ' +
          e
      );
  });
  if (hbErrs.length)
    throw new Error(
      'Nicht geladen – bestehende Helden und Hausregeln bleiben unverändert. ' + hbErrs.slice(0, 4).join(' | ')
    );
  const exErrs = extraErrors(d.extra);
  if (exErrs.length) throw new Error('Nicht geladen – Zusatzdaten ungültig: ' + exErrs.slice(0, 4).join(' | '));
  /* Mitgelieferte Hausregeln zuerst nur hier verfügbar machen, damit Verweise darauf gelten */
  const hbStage = Object.assign({}, S.hb);
  for (const h of d.hb || []) hbStage[h.id] = h;
  const notes = [];
  const chars = list.map((c, i) => {
    const n = normChar(JSON.parse(JSON.stringify(c)));
    notes.push(...cleanRefs(n, hbStage));
    try {
      derive(n, hbStage);
    } catch (e) {
      throw new Error(
        'Nicht geladen – ' +
          who(c, i) +
          ': Werte lassen sich nicht berechnen (' +
          String((e && e.message) || e).slice(0, 120) +
          ').'
      );
    }
    return n;
  });
  return { chars, hb: d.hb || [], extra: d.extra, notes: hbNotes.concat(notes) };
}
function importJson(text) {
  const P = importPlan(text);
  P.hb.forEach((h) => {
    S.hb[h.id] = h;
    persist('h', h.id);
  });
  let last = null;
  const older = [],
    same = [];
  P.chars.forEach((n) => {
    /* R4-03 (Grossrunde 7.12.): Gibt es denselben Helden schon in neuerem Stand, bleibt dieser aktiv; die Sicherung kommt als
       gekennzeichnete Kopie dazu. Überschrieben wird wie bisher nie. */
    const had = typeof n.id === 'string' && ownKey(S.chars, n.id) ? S.chars[n.id] : null;
    /* NT-06 (Nutzertest 24.12.): dieselbe Sicherung zweimal geladen ergab zwei gleiche Helden ohne Unterschied */
    if (had && +had.updated > 0 && +had.updated === +n.updated && JSON.stringify(had) === JSON.stringify(n)) {
      same.push(had.name);
      last = last || n.id;
      return;
    }
    const isOlder = !!had && +had.updated > 0 && +n.updated > 0 && +n.updated < +had.updated;
    if (
      typeof n.id !== 'string' ||
      !/^[A-Za-z0-9_-]{1,60}$/.test(n.id) ||
      nvProto(n.id) ||
      S.chars[n.id] ||
      (S.broken && S.broken.has(n.id))
    )
      n.id = freshId();
    if (isOlder) {
      const d = new Date(+n.updated);
      n.name =
        String(n.name || 'Held') +
        ' (Sicherung vom ' +
        d.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit' }) +
        ' ' +
        d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) +
        ')';
      older.push(had.name);
    }
    S.chars[n.id] = n;
    persist('c', n.id);
    if (!isOlder) last = n.id;
  });
  if (older.length)
    bannerToast(
      'Ältere Sicherung geladen',
      'Dein aktueller Stand von ' +
        older.join(', ') +
        ' bleibt aktiv. Die Sicherung liegt als Kopie mit Datum in deinen Helden.'
    );
  if (same.length)
    bannerToast('Schon vorhanden', same.join(', ') + ' liegt in genau diesem Stand bereits auf diesem Gerät.');
  if (P.notes.length) bannerToast('Beim Laden bereinigt', P.notes.join(' · '));
  const ex = restoreExtras(P.extra);
  const d = { extra: P.extra };
  const list = P.chars;
  const advOnly =
    !list.length &&
    d.extra &&
    Array.isArray(d.extra.adv) &&
    d.extra.adv.some((a) => typeof advGet === 'function' && a && advGet(a.id));
  if (last) S.cur = last;
  S.view = advOnly ? 'adv' : 'heroes';
  if (advOnly) S.adv = d.extra.adv.find((a) => a && advGet(a.id)).id;
  S.modal = null;
  render();
  /* Speicherfehler nie als Erfolg melden */
  if (ex.failed?.length) {
    pushLog({
      label: 'Teilweise geladen',
      total: '⚠',
      detail:
        'Nicht übernommen: ' + [...new Set(ex.failed)].join(', ') + '. Originaldatei behalten; Speicheranzeige prüfen.'
    });
    return 'failed';
  }
  /* Rückgabe (FC-002): 'ok' | 'pending' (Speicherung läuft) | 'unsaved' | 'failed' – die Übertragung löscht erst nach Bestätigung */
  if (atomicRequired && atomicBusy && !S.saveErr) {
    pushLog({
      label: 'Geladen – Speicherung läuft',
      total: '…',
      detail: 'Die lokale Speicherung ist noch nicht bestätigt. Bitte warte auf die Speicheranzeige.'
    });
    return 'pending';
  }
  if (S.saveErr) {
    pushLog({
      label: 'Geladen, aber nicht gespeichert',
      total: '⚠',
      detail:
        'Der Browserspeicher ist voll oder gesperrt. Die Helden sind nur bis zum Schliessen geöffnet – jetzt über „Exportieren“ sichern.'
    });
    return 'unsaved';
  }
  pushLog({
    label: 'Geladen',
    total: list.length || '✓',
    detail: !list.length
      ? 'Geladen: ' + (ex.join(', ') || 'nichts Neues')
      : (list.length === 1 ? '„' + list[0].name + '“ ist jetzt in deinen Helden' : list.length + ' Helden importiert') +
        (ex.length ? ' · dazu ' + ex.join(', ') : '')
  });
  return 'ok';
}
function openModal(kind, data) {
  S.modal = kind;
  const m = $('#modal');
  if (kind === 'recoveryExport')
    m.innerHTML =
      '<div class="dlg" role="dialog" aria-modal="true" aria-label="Beschädigte Rohdaten sichern"><h2>Beschädigte Rohdaten sichern</h2><p class="hint">Dies ist keine vollständige Sicherung und kann nicht regulär importiert werden. Kopiere die unveränderten Rohdaten in eine separate Datei zur Datenrettung. Lösche die Originaldaten nicht.</p><textarea id="exText" readonly>' +
      esc(data) +
      '</textarea><div class="chips"><button class="btn ghost" data-act="closeModal">Schliessen</button><button class="btn" data-act="copyEx">Text kopieren</button></div></div>';
  else if (kind === 'invite')
    /* Nutzertest 15.12.: Einladung (Kopieren gesperrt) nicht unter dem Titel «Helden exportieren» */
    m.innerHTML =
      '<div class="dlg" role="dialog" aria-modal="true" aria-label="Einladung"><h2>Einladung</h2><p class="hint">Kopieren ging hier nicht direkt. Markiere den Text und schick ihn deinen Mitspielern.</p><textarea id="exText" readonly>' +
      esc(data) +
      '</textarea><div class="chips"><button class="btn ghost" data-act="closeModal">Schliessen</button><button class="btn" data-act="copyEx">Text kopieren</button></div></div>';
  else if (kind === 'export')
    m.innerHTML =
      '<div class="dlg" role="dialog" aria-modal="true" aria-label="Helden exportieren"><h2>Helden exportieren</h2><p class="hint">Der direkte Download ist hier nicht verfügbar. Kopiere den Text und speichere ihn als Datei (z. B. <b>held.json</b>) oder schick ihn dir selbst. Über „Text einfügen“ lädst du ihn später wieder.</p><textarea id="exText" readonly>' +
      esc(data) +
      '</textarea><div class="chips"><button class="btn ghost" data-act="closeModal">Schliessen</button><button class="btn" data-act="copyEx">Text kopieren</button></div></div>';
  if (kind === 'import')
    m.innerHTML =
      '<div class="dlg" role="dialog" aria-modal="true" aria-label="Helden laden"><h2>Helden aus Text laden</h2><p class="hint">Füge hier den exportierten Heldentext ein.</p><textarea id="imText" placeholder="{ &quot;heldenbuch&quot;: 1, … }"></textarea><p class="hint" id="imErr" hidden></p><div class="chips"><button class="btn ghost" data-act="closeModal">Abbrechen</button><button class="btn" data-act="doImport">Laden</button></div></div>';
  if (kind === 'export' && typeof backupInfo === 'function') {
    const bi = backupInfo();
    const dl = m.querySelector('.dlg');
    if (bi && dl)
      dl.insertAdjacentHTML(
        'beforeend',
        '<p class="hint">Automatische Sicherung vor der letzten Umstellung des Datenformats: ' +
          bi.n +
          ' Held(en). <button class="btn sm ghost" data-act="restoreBackup">Als Kopie wiederherstellen</button></p>'
      );
  }
  m.hidden = false;
  const ta = m.querySelector('textarea');
  if (ta) ta.focus();
}

/* ---------- Builder ---------- */
const picOf = (kind, k) =>
  typeof HAS_PIC !== 'undefined' && (HAS_PIC[kind] || []).includes(k)
    ? '<span class="cpic pic-' + kind + '-' + k + '" aria-hidden="true"></span>'
    : '';
/* Unterklassen ohne eigenes Bild (Erweiterung): das Bild der Klasse */
const subPic = (ck, id) =>
  typeof SUB_PIC !== 'undefined' && SUB_PIC.includes(ck + '-' + id)
    ? '<span class="opic pic-sub-' + ck + '-' + id + '" aria-hidden="true"></span>'
    : typeof HAS_PIC !== 'undefined' && (HAS_PIC.cls || []).includes(ck)
      ? '<span class="opic pic-cls-' + ck + '" aria-hidden="true"></span>'
      : '';
function flavBox(n, t, kind, k) {
  if (!t) return '';
  const pic = kind ? picOf(kind, k).replace('cpic', 'fpic') : '';
  return (
    '<div class="flav' +
    (pic ? ' wpic' : '') +
    (kind === 'sp' || kind === 'bg' ? ' wide' : '') +
    '">' +
    pic +
    '<p><b>' +
    esc(n) +
    '</b> – ' +
    esc(t.replace(/^✦ /, '')) +
    '</p></div>'
  );
}
function slimBanner(k, t, p) {
  return '<div class="hero-intro banner slim" style="' + bannerStyle(k) + '"><h1>' + t + '</h1><p>' + p + '</p></div>';
}
/* Lean 27.12.: erst später wählbare Optionen (Module, Runen …) stehen eingeklappt am Ende. Einträge: [html, gesperrt, Stufe] */
function lateOpts(L) {
  const now = L.filter((x) => !x[1]),
    late = L.filter((x) => x[1]);
  const lv = [...new Set(late.map((x) => x[2]))].sort((a, b) => a - b);
  return (
    '<div class="opts">' +
    now.map((x) => x[0]).join('') +
    '</div>' +
    (late.length
      ? '<details class="dmd lateo" data-k="lateo"><summary>Später wählbar (' +
        late.length +
        ', ab Stufe ' +
        lv.join(' und ') +
        ')</summary><div class="opts">' +
        late.map((x) => x[0]).join('') +
        '</div></details>'
      : '')
  );
}
/* Offene Auswahl beim Erschaffen (Rückmeldung 3.12.): Warnungen plus weiche Punkte, die keine Warnung sind (Meisterschaften) */
function buildOpen(c) {
  const ch = c.char;
  const out = c.warn.map((w) => ({ t: w, st: warnTarget(c, w)[0] }));
  const ws = ch.weapons || [];
  const can = Math.min(c.masteryN || 0, new Set(ws.map((w) => w.w)).size);
  const used = ws.filter((w) => w.mastery).length;
  /* PO 21.12.: fehlende Waffe nennen (Mönche kämpfen waffenlos, Zauberkundige mit Zaubertricks) */
  if (buildNoWeapon(ch)) out.push({ t: 'Keine Waffe eingetragen (Ausrüstung)', st: 5 });
  else if (buildNoKit(ch)) out.push({ t: 'Startausrüstung noch nicht gewählt', st: 5 });
  if (c.masteryN && used < can)
    out.push({ t: 'Waffenmeisterschaften: noch ' + (can - used) + ' wählen (bei deinen Waffen antippen)', st: 5 });
  /* PO 9.12. (Grosstest R1-07): Sprachen als weicher Punkt, keine Warnung */
  const langN = langLeft(ch);
  if (langN > 0) out.push({ t: 'Sprachen: noch ' + langN + ' wählen', st: STEP_END });
  return out;
}
/* Lean 27.12.: Zauberkundige ohne Paket, Waffe und Rüstung galten als fertig (Klerikerin mit RK 11) */
function buildNoKit(ch) {
  return (
    !!ch.building &&
    !(ch.weapons || []).length &&
    (!ch.armor || ch.armor === 'none') &&
    typeof kitTaken === 'function' &&
    !!START_KITS[ch.cls] &&
    kitTaken(ch, 'cls') === null
  );
}
function buildNoWeapon(ch) {
  return !(ch.weapons || []).length && ch.cls !== 'mon' && !(ch.cantrips || []).length;
}
function buildOpenHtml(c, list) {
  return list
    .map(
      (o) =>
        '<li><button class="btn ghost sm" data-act="goopen" data-arg="' +
        esc(o.t) +
        '">' +
        esc(o.t) +
        ' →</button></li>'
    )
    .join('');
}
/* Hintergrund, der die Hauptattribute der Klasse steigern kann; bei Gleichstand der mit passendem Herkunftstalent */
function bgSuggest(c) {
  const prim = c.cls.prim || [];
  return Object.entries(BACKGROUNDS)
    .filter(([, b]) => b.abil)
    .map(([k, b]) => [
      k,
      b.abil.filter((a) => prim.includes(a)).length * 10 +
        (b.abil.includes(prim[0]) ? 5 : 0) +
        (b.abil.includes('con') ? 1 : 0) +
        (b.feat === 'mi-' + c.char.cls ? 3 : 0)
    ])
    .sort((x, y) => y[1] - x[1])[0]?.[0];
}
function renderBuild(c) {
  const ch = c.char,
    hb = S.hb;
  let body = '';
  const st = S.step;
  const openHere = buildOpen(c).filter((o) => o.st === st);
  if (openHere.length && st !== STEP_END)
    body += '<div class="stepopen"><b>Hier noch offen:</b><ul>' + buildOpenHtml(c, openHere) + '</ul></div>';
  if (st === 0) {
    body +=
      '<div class="class-pickers"><div class="row hname">' +
      field(
        'Name deines Helden',
        txt('name', ch.name === 'Neuer Held' ? '' : ch.name, 'z. B. Brakk Eisenfaust', 'autocomplete="off"')
      ) +
      '</div>';
    body +=
      buildFilterHtml('buildClassQ', 'Klasse suchen') +
      '</div><div class="cards pics">' +
      Object.entries(CLASSES)
        .filter(([k, C]) => homeOk(C, ch.cls === k))
        .map(
          ([k, C]) =>
            '<button class="card haspic' +
            (ch.cls === k ? ' on' : '') +
            '" data-act="setCls" data-arg="' +
            esc(k) +
            '">' +
            picOf('cls', k) +
            '<b>' +
            C.name +
            '</b><small>W' +
            C.hd +
            ' · ' +
            C.prim.map((a) => AB_K[a]).join('/') +
            (C.caster ? ' · Zauber' : '') +
            '</small><small class="sub">' +
            (C.subs ? C.subs.length + ' Unterklassen' : C.sub.name) +
            (C.home ? ' · ✦ Fablecrown' : '') +
            '</small>' +
            ii('cls', k, C.name) +
            '</button>'
        )
        .join('') +
      '</div>' +
      homeToggle() +
      flavBox(c.cls.name, c.cls.flavor, 'cls', ch.cls);
    if (!ch.building && c.level < 20)
      body +=
        '<p class="hint lvhint">Neue Stufe erreicht? <button class="btn sm" data-act="lvlUp">⬆ Stufenaufstieg</button> führt dich durch Trefferpunkte, neue Fähigkeiten und deine Wahlen. Die Zahl unten änderst du nur zum Korrigieren.</p>';
    /* Start auf höherer Stufe (PO 12.12.): Die Wahlen dieser Stufen führt «Hier noch offen» mit Sprung zum passenden Schritt */
    if (ch.building)
      body +=
        '<p class="hint lvhint">Beginnt eure Runde auf einer höheren Stufe? Stelle sie hier ein. Was dadurch dazukommt (Unterklasse, Attributserhöhung, Zauber, Expertise …), steht danach oben unter «Hier noch offen» – antippen führt zum richtigen Schritt.</p>';
    body +=
      '<div class="row">' +
      field(
        'Stufe',
        '<div class="stepper"><button data-act="lvl" data-arg="-1" aria-label="Stufe senken">−</button><b>' +
          ch.level +
          '</b><button data-act="lvl" data-arg="1" aria-label="Stufe erhöhen">+</button></div>',
        'Übungsbonus ' + sgn(c.pb)
      ) +
      field(
        'Trefferpunkte pro Stufe',
        sel('hpMode', ch.hpMode, [
          ['avg', 'Durchschnitt (' + (c.hd / 2 + 1) + ')'],
          ['roll', 'Selbst gewürfelt']
        ])
      ) +
      '</div>';
    if (ch.hpMode === 'roll' && ch.level > 1) {
      body +=
        '<div class="rolls">' +
        Array.from({ length: ch.level - 1 }, (_, i) => i + 2)
          .map((l) =>
            field(
              c.cls.name + ' ' + l + ' (W' + c.hd + ')',
              num('hpRolls.' + l, ch.hpRolls[l] || '', 'min="1" max="' + c.hd + '"')
            )
          )
          .join('') +
        '</div>';
    }
    if (c.cls.order)
      body +=
        '<h3 id="a-order">' +
        c.cls.order.label +
        '</h3><div class="opts">' +
        Object.entries(c.cls.order.opts)
          .map(
            ([k, [n, t]]) =>
              '<button class="opt' +
              (ch.order === k ? ' on' : '') +
              '" data-act="pick" data-path="order" data-val="' +
              esc(k) +
              '"><b>' +
              n +
              '</b><span>' +
              t +
              '</span></button>'
          )
          .join('') +
        '</div>';
    if (ch.cls === 'dru' && c.lv('dru') >= 3 && c.subOf('dru') === 'land')
      body +=
        '<h3>Landschaft (Zirkel des Landes)</h3><div class="chips">' +
        Object.entries(LAND)
          .map(([k, l]) => chip(ch.land === k, l.name, 'data-act="pick" data-path="land" data-val="' + esc(k) + '"'))
          .join('') +
        '</div>';
    body +=
      '<h3>' +
      c.cls.name +
      ' bis Stufe ' +
      ch.level +
      '</h3><div class="tbl"><table><tbody>' +
      c.cls
        .table(ch.level)
        .map(
          ([a, b]) =>
            '<tr><th>' +
            a +
            (c.features.some((x) => x.n === a || String(a).startsWith(x.n)) ? ii('ft', a, a) : '') +
            '</th><td>' +
            b +
            '</td></tr>'
        )
        .join('') +
      (c.hasSub
        ? '<tr><th>Unterklasse</th><td>' +
          (esc(c.subName) || 'noch wählen (' + (c.cls.subs || []).length + ' zur Wahl)') +
          '</td></tr>'
        : '<tr><th>Unterklasse</th><td>ab Stufe 3' +
          (c.cls.subs ? ' (' + c.cls.subs.length + ' zur Wahl)' : ': ' + c.cls.sub.name) +
          '</td></tr>') +
      '</tbody></table></div>';
    if (c.cls.subs && ch.level >= 3)
      body +=
        '<h3 id="a-sub">Unterklasse</h3><div class="opts">' +
        c.cls.subs
          .map(
            (sb) =>
              '<button class="opt' +
              (subPic(ch.cls, sb.id) ? ' haspic' : '') +
              (ch.sub === sb.id ? ' on' : '') +
              '" data-act="pick" data-path="sub" data-val="' +
              esc(sb.id) +
              '">' +
              subPic(ch.cls, sb.id) +
              '<b>' +
              sb.name +
              '</b><span>' +
              esc(sb.desc || sb.feats[0][1] + ': ' + sb.feats[0][2]) +
              '</span>' +
              (sb.desc
                ? '<small class="ofeat">Ab Stufe 3: ' +
                  esc(
                    sb.feats
                      .filter((f) => f[0] <= 3)
                      .map((f) => f[1])
                      .join(', ')
                  ) +
                  '</small>'
                : '') +
              ii('sub', ch.cls + '/' + sb.id, sb.name) +
              '</button>'
          )
          .join('') +
        subEigenBtn(ch, '') +
        '</div>' +
        subEigenEdit(ch, '', ch.cls, hb);
    body += featList(c.features.filter((f) => f.src === c.cls.name || f.src === c.subName));
    body += mcSection(c);
  }
  if (st === 1) {
    body +=
      '<h2 id="a-species">Spezies</h2>' +
      buildFilterHtml('buildSpeciesQ', 'Völker durchsuchen') +
      '<div class="cards pics sp">' +
      Object.entries(SPECIES)
        .filter(([k, s]) => homeOk(s, ch.species === k))
        .map(
          ([k, s]) =>
            '<button class="card haspic' +
            (ch.species === k ? ' on' : '') +
            '" data-act="setSpecies" data-arg="' +
            esc(k) +
            '">' +
            picOf('sp', k) +
            '<b>' +
            s.name +
            '</b><small>' +
            s.size +
            ' · ' +
            fmtM(s.speed) +
            (s.dv ? ' · Dunkelsicht' : '') +
            '</small>' +
            ii('sp', k, s.name) +
            '</button>'
        )
        .join('') +
      '</div>' +
      homeToggle() +
      flavBox(
        SPECIES[ch.species] && SPECIES[ch.species].name,
        SPECIES[ch.species] && SPECIES[ch.species].flavor,
        'sp',
        ch.species
      );
    const sp = c.sp;
    if (sp.choice)
      body +=
        '<h3>' +
        sp.choice.label +
        '</h3><div class="chips">' +
        Object.entries(sp.choice.opts)
          .map(([k, l]) =>
            chip(ch.speciesChoice === k, l, 'data-act="pick" data-path="speciesChoice" data-val="' + esc(k) + '"')
          )
          .join('') +
        '</div>';
    if (sp.skillPick)
      body +=
        '<h3 id="a-spskill">Fertigkeit (' +
        sp.name +
        ')</h3><div class="chips">' +
        sp.skillPick
          .map((s) =>
            chipI(
              ch.speciesSkill === s,
              SKILLS[s][0],
              'data-act="pick" data-path="speciesSkill" data-val="' + esc(s) + '"',
              false,
              'sk',
              s,
              SKILLS[s][0]
            )
          )
          .join('') +
        '</div>';
    if (sp.spellAbility)
      body +=
        '<div class="row">' +
        field(
          'Zauberattribut für Spezies-Zauber',
          sel('speciesSpellAbility', ch.speciesSpellAbility, abOpts(['int', 'wis', 'cha']))
        ) +
        '</div>';
    if (sp.bonusFeat)
      body +=
        '<div class="row" id="a-hfeat">' +
        field(
          'Herkunftstalent (Vielseitig)',
          sel('humanFeat', ch.humanFeat || '', [['', '— Talent wählen —']].concat(featOptions('origin', hb)))
        ) +
        '</div>' +
        (featById(ch.humanFeat, hb) ? '<p class="hint">' + esc(featById(ch.humanFeat, hb).text) + '</p>' : '') +
        miPicker(c, 'human');
    body += featList(c.features.filter((f) => f.src === sp.name));
    body +=
      '<h2 id="a-bg">Hintergrund</h2>' +
      (() => {
        const best = bgSuggest(c);
        return best && best !== ch.bg && ch.bg !== 'custom'
          ? '<p class="hint bgsug">Für ' +
              esc(c.cls.name) +
              ' passt meist <b>' +
              esc(BACKGROUNDS[best].name) +
              '</b>: Es kann ' +
              BACKGROUNDS[best].abil.map((a) => AB_DE[a]).join(', ') +
              ' steigern.' +
              (ch.bg ? ' Gewählt ist ' + esc(bgOf(ch).name) + '.' : '') +
              ' <button class="btn ghost sm" data-act="setBg" data-arg="' +
              esc(best) +
              '">' +
              esc(BACKGROUNDS[best].name) +
              ' wählen</button></p>'
          : '';
      })() +
      buildFilterHtml('buildBgQ', 'Hintergründe durchsuchen') +
      '<div class="cards pics sp bgs">' +
      Object.entries(BACKGROUNDS)
        .map(
          ([k, b]) =>
            '<button class="card haspic' +
            (ch.bg === k ? ' on' : '') +
            '" data-act="setBg" data-arg="' +
            esc(k) +
            '">' +
            (picOf('bg', k) || '<span class="cpic nopic" aria-hidden="true">✎</span>') +
            '<b>' +
            b.name +
            '</b><small>' +
            (b.abil ? b.abil.map((a) => AB_K[a]).join(', ') + ' · ' + FEATS[b.feat].name : 'Selbst zusammenstellen') +
            '</small>' +
            ii('bg', k, b.name) +
            '</button>'
        )
        .join('') +
      '</div>' +
      flavBox(bgOf(ch).name, (BACKGROUNDS[ch.bg] || {}).flavor, 'bg', ch.bg);
    if (ch.bg === 'custom') {
      const bc = ch.bgCustom;
      body +=
        '<div class="box"><div class="row">' +
        field('Name', txt('bgCustom.name', bc.name, 'z. B. Schmied')) +
        '<span id="a-bgfeat"></span>' +
        field(
          'Herkunftstalent',
          sel('bgCustom.feat', bc.feat || '', [['', '— Talent wählen —']].concat(featOptions('origin', hb)))
        ) +
        '</div>' +
        '<h4>Drei Attribute</h4><div class="chips">' +
        AB.map((a) =>
          chip(
            bc.abil.includes(a),
            AB_DE[a],
            'data-act="toggle" data-path="bgCustom.abil" data-val="' + esc(a) + '" data-max="3"',
            bc.abil.length >= 3
          )
        ).join('') +
        '</div>' +
        '<h4>Zwei Fertigkeiten</h4><div class="chips">' +
        ALL_SKILLS.map((s) =>
          chipI(
            bc.skills.includes(s),
            SKILLS[s][0],
            'data-act="toggle" data-path="bgCustom.skills" data-val="' + esc(s) + '" data-max="2"',
            bc.skills.length >= 2,
            'sk',
            s,
            SKILLS[s][0]
          )
        ).join('') +
        '</div></div>';
    }
    const bg = c.bg;
    if (!ch.bg)
      body +=
        '<p class="hint">Noch kein Hintergrund gewählt. Er gibt dir Attributsboni, zwei Fertigkeiten und ein Herkunftstalent.</p>';
    else {
      body +=
        '<h3 id="a-bgplus">Attributsboni aus „' +
        esc(bg.name) +
        '“</h3><div class="chips">' +
        chip(ch.bgMode === '21', '+2 und +1', 'data-act="bgMode" data-arg="21"') +
        chip(ch.bgMode === '111', '+1 / +1 / +1', 'data-act="bgMode" data-arg="111"') +
        '</div>';
      body +=
        '<div class="bgplus">' +
        (bg.abil || [])
          .map(
            (a) =>
              '<div class="bp"><span>' +
              AB_DE[a] +
              '</span><div class="chips">' +
              (ch.bgMode === '21' ? [0, 1, 2] : [0, 1])
                .map((v) =>
                  chip(
                    (+ch.bgPlus[a] || 0) === v,
                    v ? '+' + v : '0',
                    'data-act="bgPlus" data-path="' + esc(a) + '" data-val="' + esc(v) + '"'
                  )
                )
                .join('') +
              '</div></div>'
          )
          .join('') +
        '</div>';
      /* Herkunftstalent: laut Regeln fest an den Hintergrund gebunden; frei wählbar nur als Hausregel (Regeloptionen) */
      if (ch.bg !== 'custom' && featById(bg.feat, hb)) {
        const own = BACKGROUNDS[ch.bg] ? FEATS[BACKGROUNDS[ch.bg].feat] : null;
        const swapped = ch.bgFeat && BACKGROUNDS[ch.bg] && ch.bgFeat !== BACKGROUNDS[ch.bg].feat;
        if (rule('bgfeat') && !swapped)
          body +=
            '<div class="row"><div class="fld"><span>Herkunftstalent</span><b class="fixed">' +
            esc(featById(bg.feat, hb).name) +
            '</b></div></div><p class="hint">' +
            esc(featById(bg.feat, hb).text) +
            ' <em>(Gehört fest zu ' +
            esc(bg.name) +
            '. Ein anderes Talent: «Eigener Hintergrund» oder unter Mehr › Hausregeln › Regeloptionen freischalten.)</em></p>';
        else
          body +=
            '<div class="row">' +
            field('Herkunftstalent', sel('bgFeat', ch.bgFeat || bg.feat, featOptions('origin', hb))) +
            '</div><p class="hint">' +
            esc(featById(ch.bgFeat || bg.feat, hb).text) +
            (own
              ? ' <em>(Laut Regeln gehört „' +
                esc(own.name) +
                '“ zu ' +
                esc(bg.name) +
                ' – ein anderes Talent zu wählen ist eine Hausregel.)</em>'
              : '') +
            '</p>' +
            (swapped && rule('bgfeat')
              ? '<p class="hint warnc">Dieser Held hat ein anderes Herkunftstalent als sein Hintergrund vorsieht. <button type="button" class="link" data-act="bgFeatReset">Auf „' +
                esc(own ? own.name : '') +
                '“ zurücksetzen</button></p>'
              : '');
      }
      body +=
        '<p class="hint">Fertigkeiten: ' +
        (bg.skills || []).map((s) => SKILLS[s][0]).join(', ') +
        (bg.tool ? ' · Werkzeug: ' + bg.tool : '') +
        (bg.equip ? '<br>Ausrüstung: ' + bg.equip : '') +
        '</p>';
      body += miPicker(c, 'bg');
    }
  }
  if (st === 2) {
    body +=
      '<h2>Attributswerte</h2><div class="chips">' +
      [
        ['standard', 'Standardwerte'],
        ['pointbuy', 'Punktekauf (27)'],
        ['roll', '4W6 würfeln'],
        ['manual', 'Frei eingeben']
      ]
        .map(([k, l]) => chip(ch.method === k, l, 'data-act="method" data-arg="' + esc(k) + '"'))
        .join('') +
      '</div>';
    if (ch.method === 'pointbuy')
      body +=
        '<p class="hint">Punkte: <b>' + (c.pointsUsed ?? 0) + '</b> / 27 · Werte 8–15, 14 kostet 7, 15 kostet 9.</p>';
    /* Rückmeldung 1.12.: 4W6 würfeln, tiefsten Würfel streichen, die sechs Werte frei verteilen */
    const rolled = abilRolled(ch);
    const pool = abilPool(ch);
    if (ch.method === 'roll' && !rolled)
      body +=
        '<p class="hint">Die App würfelt sechsmal 4W6 und streicht jedes Mal den tiefsten Würfel. Die sechs Werte verteilst du danach auf die Attribute; die App setzt die höchsten zuerst auf die wichtigsten Attribute deiner Klasse.</p><div class="chips"><button class="btn" data-act="rollAbil">Sechs Werte würfeln</button></div>';
    if (pool) {
      const empty = AB.some((a) => !(+ch.base[a] > 0));
      body +=
        '<p class="hint">' +
        (ch.method === 'roll' ? 'Gewürfelt' : 'Standardwerte') +
        ': Jeden Wert genau einmal verteilen. Wählst du bei einem Attribut einen Wert, der schon vergeben ist, tauschen die beiden. Für ' +
        c.cls.name +
        ' zuerst ' +
        c.cls.prim.map((a) => AB_DE[a]).join(' und ') +
        '.</p>' +
        abilPoolHtml(ch, pool) +
        '<div class="chips">' +
        (AB.some((a) => +ch.base[a] > 0)
          ? '<button class="btn ghost sm" data-act="abilClear">Selbst verteilen</button>'
          : '') +
        (empty || !abilSame(ch.base, abilAuto(ch, ch.cls))
          ? '<button class="btn ghost sm" data-act="abilSuggest">Vorschlag übernehmen</button>'
          : '') +
        (ch.method === 'roll'
          ? '<button class="btn ghost sm" data-act="rollAbil" data-confirm="Neu würfeln? Die bisherigen sechs Werte gehen verloren. Würfle nur neu, wenn die SL einverstanden ist.">Neu würfeln</button>'
          : '') +
        '</div>';
    }
    if (ch.method === 'manual')
      body += '<p class="hint">Trage Werte von 3 bis 20 ein, zum Beispiel mit echten Würfeln gewürfelte.</p>';
    body +=
      '<div class="abgrid" id="a-abil">' +
      AB.map((a) => {
        let inp;
        if (pool)
          inp = sel(
            'base.' + a,
            +ch.base[a] > 0 ? ch.base[a] : '',
            [['', '–']].concat([...new Set(pool)].sort((x, y) => y - x).map((v) => [v, v])),
            'data-type="num" aria-label="' + AB_DE[a] + '"'
          );
        else if (ch.method === 'roll') inp = '<b>–</b>';
        else if (ch.method === 'pointbuy')
          inp =
            '<div class="stepper"><button data-act="pb" data-path="' +
            esc(a) +
            '" data-arg="-1" aria-label="weniger">−</button><b>' +
            ch.base[a] +
            '</b><button data-act="pb" data-path="' +
            esc(a) +
            '" data-arg="1" aria-label="mehr">+</button></div>';
        else inp = num('base.' + a, ch.base[a], 'min="1" max="20" aria-label="' + AB_DE[a] + '"');
        return (
          '<div class="abbox' +
          (c.cls.prim.includes(a) ? ' prim' : '') +
          '"><span class="abn">' +
          AB_DE[a].replace(
            'Geschicklichkeit',
            'Geschick­lichkeit'
          ) /* weicher Trennstrich: «GESCHICK-LICHKEIT» statt Bruch mitten im Wort */ +
          ii('ab', a, AB_DE[a]) +
          '</span>' +
          inp +
          (pool && !(+ch.base[a] > 0)
            ? '<div class="abres"><b>–</b><span></span></div><small>' /* noch nicht verteilt */
            : '<div class="abres"><b>' + c.abil[a] + '</b><span>' + sgn(c.mod[a]) + '</span></div><small>') +
          c.breakdown[a].slice(1).join(' · ') +
          '</small></div>'
        );
      }).join('') +
      '</div>';
    const lvls = c.asiSlots;
    if (lvls.length) {
      body += '<h3>Attributswerterhöhungen und Talente</h3>';
      body += lvls
        .map((slot) => {
          const lv = slot.key;
          const a = ch.asi[lv] || {};
          const fid = a.feat || (slot.al === 19 ? '' : 'asi');
          const f = featById(fid, hb);
          let pl = '';
          if (f && f.asi)
            pl =
              '<div class="asiplus">' +
              AB.map(
                (k) =>
                  '<div class="bp"><span>' +
                  AB_K[k] +
                  '</span><div class="chips">' +
                  [0, 1, 2]
                    .map((v) =>
                      chip(
                        (+(a.plus || {})[k] || 0) === v,
                        v ? '+' + v : '0',
                        'data-act="asiPlus" data-arg="' +
                          esc(lv) +
                          '" data-path="' +
                          esc(k) +
                          '" data-val="' +
                          esc(v) +
                          '"'
                      )
                    )
                    .join('') +
                  '</div></div>'
              ).join('') +
              '</div>';
          else if (f && f.plus)
            pl =
              '<div class="chips">' +
              f.plus
                .map((k) =>
                  chip(
                    (a.plus || {})[k],
                    AB_DE[k] + ' +1',
                    'data-act="asiOne" data-arg="' + esc(lv) + '" data-path="' + esc(k) + '"'
                  )
                )
                .join('') +
              '</div>';
          if (f && f.saveChoice)
            pl +=
              '<h4>Rettungswurf mit Übung</h4><div class="chips">' +
              f.saveChoice
                .map((k) =>
                  chip(
                    a.save === k,
                    AB_DE[k],
                    'data-act="asiSave" data-arg="' + esc(lv) + '" data-path="' + esc(k) + '"',
                    c.cls.saves.includes(k)
                  )
                )
                .join('') +
              '</div>';
          return (
            '<div class="box" id="a-asi-' +
            lv +
            '"><div class="row">' +
            field(
              slot.label + (slot.al === 19 ? ' (Epische Gabe)' : ''),
              sel(
                'asi.' + lv + '.feat',
                fid,
                (slot.al === 19 ? [['', '— wählen —']] : []).concat(
                  featOptions('asi', hb, { fightingStyle: c.styleN }, slot.al)
                )
              )
            ) +
            '</div>' +
            (f ? '<p class="hint">' + esc(f.text) + '</p>' : '') +
            pl +
            (f && f.mi ? miPicker(c, 'asi' + lv) : '') +
            '</div>'
          );
        })
        .join('');
    }
  }
  if (st === 3) {
    const C = c.cls;
    body +=
      '<h2 id="a-skills">Fertigkeiten</h2><p class="hint">' +
      C.name +
      ': wähle ' +
      C.skillN +
      '. Vom Hintergrund: ' +
      (c.bg.skills || []).map((s) => SKILLS[s][0]).join(', ') +
      '.</p><div class="chips">' +
      C.skills
        .map((s) => {
          const fromBg = (c.bg.skills || []).includes(s);
          return chipI(
            ch.classSkills.includes(s),
            SKILLS[s][0] + (fromBg ? ' (Hintergrund)' : ''),
            'data-act="toggle" data-path="classSkills" data-val="' + esc(s) + '" data-max="' + esc(C.skillN) + '"',
            ch.classSkills.length >= C.skillN || fromBg,
            'sk',
            s,
            SKILLS[s][0]
          );
        })
        .join('') +
      '</div>';
    if (c.extraN)
      body +=
        '<h3 id="a-extra">Zusätzliche Fertigkeiten (' +
        c.extraN +
        ')</h3><p class="hint">Wähle ' +
        c.extraN +
        ' Fertigkeit' +
        (c.extraN > 1 ? 'en' : '') +
        ', in denen du zusätzlich geübt bist (Übungsbonus auf diese Würfe). Grund: ' +
        c.extraSrc.join(', ') +
        '.' +
        (c.extraBar
          ? ' Urwissen: eine davon aus der Barbarenliste (' +
            CLASSES.bar.skills.map((s) => SKILLS[s][0]).join(', ') +
            ').'
          : '') +
        '</p><div class="chips">' +
        ALL_SKILLS.map((s) =>
          chipI(
            ch.extraSkills.includes(s),
            SKILLS[s][0],
            'data-act="toggle" data-path="extraSkills" data-val="' + esc(s) + '" data-max="' + esc(c.extraN) + '"',
            ch.extraSkills.length >= c.extraN ||
              /* D-04: der letzte freie Platz muss an die Barbarenliste, solange dort noch nichts gewählt ist */
              (!!c.extraBar &&
                !ch.extraSkills.includes(s) &&
                !CLASSES.bar.skills.includes(s) &&
                ch.extraSkills.length === c.extraN - 1 &&
                !ch.extraSkills.some((x) => CLASSES.bar.skills.includes(x))),
            'sk',
            s,
            SKILLS[s][0]
          )
        ).join('') +
        '</div>';
    if ((ch.freeSkills || []).length || (ch.freeExp || []).length)
      body +=
        '<h3 id="a-free">Übernommene Übungen</h3><p class="hint">Aus dem Import (z. B. D&amp;D Beyond) ohne Regelquelle in Fablecrown. Antippen entfernt.</p><div class="chips">' +
        (ch.freeSkills || [])
          .filter((s) => SKILLS[s])
          .map((s) => chip(true, SKILLS[s][0], 'data-act="toggle" data-path="freeSkills" data-val="' + esc(s) + '"'))
          .join('') +
        (ch.freeExp || [])
          .filter((s) => SKILLS[s])
          .map((s) =>
            chip(true, SKILLS[s][0] + ' (Expertise)', 'data-act="toggle" data-path="freeExp" data-val="' + esc(s) + '"')
          )
          .join('') +
        '</div>';
    if (c.expN)
      body +=
        '<h3 id="a-exp">Expertise (' +
        c.expN +
        ')</h3><div class="chips">' +
        ALL_SKILLS.filter((s) => c.skills[s].prof && (!c.expFrom || c.expFrom.includes(s)))
          .map((s) =>
            chipI(
              ch.expertise.includes(s),
              SKILLS[s][0],
              'data-act="toggle" data-path="expertise" data-val="' + esc(s) + '" data-max="' + esc(c.expN) + '"',
              ch.expertise.filter((x) => c.skills[x].prof).length >= c.expN,
              'sk',
              s,
              SKILLS[s][0]
            )
          )
          .join('') +
        '</div>';
    body +=
      '<details class="dmd" data-k="skillvals"><summary>Alle Fertigkeitswerte</summary><div class="skillgrid">' +
      ALL_SKILLS.map(
        (s) =>
          '<div class="sk' +
          (c.skills[s].prof ? ' p' + c.skills[s].prof : '') +
          '"><span>' +
          SKILLS[s][0] +
          ' <small>' +
          AB_K[SKILLS[s][1]] +
          '</small></span><b>' +
          sgn(c.skills[s].val) +
          '</b></div>'
      ).join('') +
      '</div></details>';
    const styleN = c.styleN;
    if (styleN) {
      body +=
        '<h3 id="a-style">Kampfstil (' +
        styleN +
        ')</h3><div class="opts">' +
        featOptions('style', S.hb)
          .filter(([id]) => !FEATS[id]?.onlyCls || c.lv(FEATS[id].onlyCls) > 0 || ch.styles.includes(id))
          .map(([id, n]) => {
            const f = featById(id, S.hb);
            return (
              '<button class="opt' +
              (ch.styles.includes(id) ? ' on' : '') +
              '" data-act="toggle" data-path="styles" data-val="' +
              esc(id) +
              '" data-max="' +
              esc(styleN) +
              '"><b>' +
              esc(n.replace('Kampfstil: ', '')) +
              '</b><span>' +
              esc(f.text) +
              '</span></button>'
            );
          })
          .join('') +
        '</div>' +
        miPicker(c, 'style');
    }
    if (c.lv('wlk')) {
      body +=
        '<h3 id="a-inv">Schauerliche Anrufungen (' +
        c.invN +
        ')</h3><div class="opts">' +
        Object.entries(INVOCATIONS)
          .map(([k, [n, t, lv]]) =>
            c.lv('wlk') >= lv || ch.invocations.includes(k)
              ? '<button class="opt' +
                (ch.invocations.includes(k) ? ' on' : '') +
                '" data-act="toggle" data-path="invocations" data-val="' +
                esc(k) +
                '" data-max="' +
                esc(c.invN) +
                '"><b>' +
                n +
                '</b><span>' +
                t +
                '</span></button>'
              : ''
          )
          .join('') +
        '</div>';
      if ((ch.invocations || []).includes('lessons'))
        body +=
          '<div class="row">' +
          field(
            'Herkunftstalent (Lehren der Ersten)',
            sel('lessonsFeat', ch.lessonsFeat || '', [['', '— wählen —']].concat(featOptions('origin', hb)))
          ) +
          '</div>' +
          (featById(ch.lessonsFeat, hb) ? '<p class="hint">' + esc(featById(ch.lessonsFeat, hb).text) + '</p>' : '') +
          miPicker(c, 'lessons');
    }
    (c.optSets || []).forEach((o) => {
      body +=
        '<h3 id="a-opt-' +
        o.key +
        '">' +
        o.label +
        ' <span class="cnt">' +
        o.chosen.length +
        ' / ' +
        o.n +
        '</span></h3>' +
        lateOpts(
          o.items.map((it) => {
            const html = optCard(it);
            return [html, it.min > o.lvl && !o.chosen.includes(it.k) && !(o.granted || []).includes(it.k), it.min];
          })
        );
      function optCard(it) {
        if ((o.granted || []).includes(it.k))
          return (
            '<button class="opt on" disabled title="Durch deine Unterklasse bekannt"><b>' +
            esc(it.name) +
            ' <small>Unterklasse</small></b><span>' +
            esc(it.text) +
            '</span></button>'
          );
        const on = o.chosen.includes(it.k);
        const locked = it.min > o.lvl;
        return (
          '<button class="opt' +
          (on ? ' on' : '') +
          '"' +
          (locked && !on ? ' disabled' : '') +
          ' data-act="toggle" data-path="' +
          esc(o.path) +
          '" data-val="' +
          esc(it.k) +
          '" data-max="' +
          esc(o.n) +
          '"><b>' +
          esc(it.name) +
          (it.min > 1 ? ' <small>ab Stufe ' + it.min + '</small>' : '') +
          '</b><span>' +
          esc(it.text) +
          '</span></button>'
        );
      }
    });
    body += '<h3>Talente</h3>' + featList(c.features.filter((f) => f.feat));
  }
  if (st === 4) {
    const sc = c.spell;
    if (!sc.has && !c.extraSpells.length)
      body +=
        '<h2>Zauber</h2><p class="empty">' +
        c.classLabel +
        ' wirkt keine Zauber' +
        '. Zauber aus Spezies oder Talenten erscheinen hier automatisch.</p>';
    if (sc.has) {
      body +=
        '<h2>Zauber</h2><p class="hint">' +
        (sc.slots.length ? 'Zauberplätze: ' + sc.slots.map((n, i) => 'Grad ' + (i + 1) + ': ' + n).join(' · ') : '') +
        (sc.slots.length && sc.pact ? ' · ' : '') +
        (sc.pact ? 'Paktplätze: ' + sc.pact.n + '× Grad ' + sc.pact.lvl : '') +
        (sc.classes.length > 1
          ? '<br>Mit Multiclassing werden die Zauberplätze gemeinsam berechnet; vorbereiten kannst du pro Klasse nur Zauber bis zu dem Grad, den die Klasse allein erreichen würde.'
          : '') +
        '</p><p class="hint spleg">So liest du die Liste: <b>Zaubertricks</b> wirkst du beliebig oft, ohne Zauberplatz. <b>Vorbereitete Zauber</b> kosten einen Zauberplatz. ' +
        esc(spellSwapText(sc.classes)) +
        ' <b>K</b> = Konzentration (nur ein solcher Zauber gleichzeitig), <b>R</b> = als Ritual ohne Zauberplatz möglich (10 Minuten länger). <b>Zauber-SG</b> = Schwierigkeitsgrad, den Gegner mit ihrem Rettungswurf schaffen müssen. Immer vorbereitete Zauber zählen nicht mit.</p>';
      sc.classes.forEach((info, ix) => {
        const chosenC = getP(ch, info.path + 'cantrips') || [];
        const chosenP = getP(ch, info.path + 'spells') || [];
        body +=
          (sc.classes.length > 1 ? '<h3 class="clsh">' + info.name + '</h3>' : '') +
          '<div class="stats3"><div><span>Zauber-SG</span><b>' +
          info.dc +
          '</b></div><div><span>Zauberangriff</span><b>' +
          sgn(info.atk) +
          '</b></div><div><span>Attribut</span><b>' +
          AB_K[info.ability] +
          '</b></div><div><span>Bis Grad</span><b>' +
          info.maxLvl +
          '</b></div></div>';
        if (info.always.length)
          body +=
            '<h4>Immer vorbereitet</h4><div class="chips">' +
            info.always
              .map((id) => '<span class="tag wi">' + esc(spellName(id)) + ii('sp1', id, spellName(id)) + '</span>')
              .join('') +
            '</div>';
        if (info.cantripN)
          body +=
            '<h3' +
            (ix === 0 ? ' id="a-cantrips"' : '') +
            '>Zaubertricks <span class="cnt">' +
            info.cantrips.length +
            ' / ' +
            info.cantripN +
            '</span></h3>' +
            spellPicker(
              info.list.filter((x) => x.lvl === 0),
              chosenC,
              info.path + 'cantrips',
              info.cantripN,
              info.always,
              Object.fromEntries((c.extraSpells || []).map((e) => [e.id, e.src]))
            );
        body +=
          '<h3' +
          (ix === 0 ? ' id="a-prep"' : '') +
          '>Vorbereitete Zauber <span class="cnt">' +
          info.prepared.length +
          ' / ' +
          info.prepN +
          '</span></h3>';
        body += spellPicker(
          info.list.filter((x) => x.lvl > 0 && x.lvl <= info.maxLvl),
          chosenP,
          info.path + 'spells',
          info.prepN,
          info.always
        );
        if (info.id === 'wiz') {
          const bookMax = Math.max(0, 6 + 2 * (c.lv('wiz') - 1) - info.prepared.length);
          const bk = getP(ch, info.path + 'book') || [];
          body +=
            '<h3>Weitere Rituale im Zauberbuch <span class="cnt">' +
            bk.length +
            ' / ' +
            bookMax +
            '</span></h3><p class="hint">Rituale aus deinem Zauberbuch darfst du wirken, ohne sie vorzubereiten (Ritualkundiger). Vorbereitete Zauber stehen ohnehin im Buch.</p>' +
            spellPicker(
              info.list.filter((x) => x.lvl > 0 && x.lvl <= info.maxLvl && x.ritual && !chosenP.includes(x.id)),
              bk,
              info.path + 'book',
              bookMax,
              []
            );
        }
        if (info.arcanum && info.arcanum.length) {
          const arc = getP(ch, info.path + 'arcanum') || {};
          body +=
            '<h3 id="a-arcanum">Mystisches Arkanum</h3><div class="row">' +
            info.arcanum
              .map((g) =>
                field(
                  'Grad ' + g,
                  sel(
                    info.path + 'arcanum.' + g,
                    arc[g] || '',
                    [['', '— wählen —']].concat(info.list.filter((x) => x.lvl === g).map((x) => [x.id, x.name]))
                  )
                )
              )
              .join('') +
            '</div>';
        }
      });
    }
    if (c.extraSpells.length)
      body +=
        '<h3>Weitere Zauber</h3><ul class="plain">' +
        c.extraSpells
          .map(
            (e) =>
              '<li><b>' +
              esc(spellName(e.id)) +
              '</b>' +
              ii('sp1', e.id, spellName(e.id)) +
              ' · ' +
              esc(e.src) +
              ' · SG ' +
              e.dc +
              ', Angriff ' +
              sgn(e.atk) +
              ' (' +
              AB_K[e.ab] +
              ')</li>'
          )
          .join('') +
        '</ul>';
  }
  if (st === 5) {
    const armorOpts = Object.entries(ARMOR).map(([k, a]) => [
      k,
      a.name +
        (a.ac ? ' (RK ' + a.ac + (a.type === 'light' ? ' + GES' : a.type === 'medium' ? ' + GES max 2' : '') + ')' : '')
    ]);
    body += kitBlock(ch, c);
    body +=
      '<h2 id="a-armor">Rüstung</h2><div class="row">' +
      field('Rüstung', sel('armor', ch.armor, armorOpts)) +
      field('Magiebonus Rüstung', num('armorBonus', ch.armorBonus, 'min="0" max="3"')) +
      '</div>';
    body +=
      '<div class="chips">' +
      chip(ch.shield, 'Schild (+2)', 'data-act="flip" data-path="shield"') +
      chip(ch.mageArmor, 'Magierrüstung aktiv', 'data-act="flip" data-path="mageArmor"') +
      '</div>' +
      (ch.shield
        ? '<div class="row">' +
          field('Magiebonus Schild', num('shieldBonus', ch.shieldBonus, 'min="0" max="3"')) +
          '</div>'
        : '');
    body += '<p class="calc">RK <b>' + c.ac + '</b> = ' + c.acParts.join(' + ') + '</p>';
    body +=
      '<h2 id="a-weapons">Waffen</h2><div class="row">' +
      field(
        'Waffe hinzufügen',
        '<select id="addW"><option value="">— Waffe wählen —</option><optgroup label="Einfache Waffen">' +
          Object.entries(WEAPONS)
            .filter(([, w]) => w[1] === 's')
            .map(([k, w]) => '<option value="' + k + '">' + w[0] + ' (' + w[3] + ')</option>')
            .join('') +
          '</optgroup><optgroup label="Kriegswaffen">' +
          Object.entries(WEAPONS)
            .filter(([, w]) => w[1] === 'm')
            .map(([k, w]) => '<option value="' + k + '">' + w[0] + ' (' + w[3] + ')</option>')
            .join('') +
          '</optgroup></select>'
      ) +
      '</div>';
    if (c.masteryN)
      body +=
        '<p class="hint">Waffenmeisterschaften: ' +
        ch.weapons.filter((w) => w.mastery).length +
        ' / ' +
        c.masteryN +
        '</p>';
    body +=
      '<div class="wlist">' +
      ch.weapons
        .map((w, i) => {
          const W = WEAPONS[w.w];
          if (!W) return '';
          const a = c.attacks.find((x) => x.idx === i);
          return (
            '<div class="wrow"><div class="wn"><b>' +
            W[0] +
            ii('w', w.w, W[0]) +
            '</b><small>' +
            a.props +
            '</small></div><div class="wv">' +
            sgn(a.atk) +
            ' · ' +
            a.dmg +
            (a.dmg2 ? ' / ' + a.dmg2 : '') +
            ' ' +
            a.dtype +
            '</div>' +
            field('Bonus', num('weapons.' + i + '.bonus', w.bonus || 0, 'min="0" max="3"')) +
            field(
              'Attribut',
              sel('weapons.' + i + '.ab', w.ab || 'auto', [
                ['auto', 'Automatisch'],
                ['str', 'STÄ'],
                ['dex', 'GES'],
                ['cha', 'CHA'],
                ['wis', 'WEI'],
                ['int', 'INT']
              ])
            ) +
            (c.masteryN
              ? chip(
                  w.mastery,
                  /* Nutzertest 15.12. (Runde 2): ungewählt sah wie schon eingetragen aus */
                  (w.mastery ? '✓ ' : '＋ ') + 'Meisterschaft: ' + MASTERY[W[6]][0],
                  'data-act="flip" data-path="weapons.' + i + '.mastery" title="' + esc(MASTERY[W[6]][1]) + '"'
                )
              : '') +
            '<button class="x" data-act="rmW" data-arg="' +
            esc(i) +
            '" aria-label="Entfernen">×</button></div>'
          );
        })
        .join('') +
      '</div>';
    /* Rückmeldung 3.12.: Katalog, Hausregeln und Zusatzboni eingeklappt – für den ersten Helden genügen Paket, Rüstung, Waffen */
    body +=
      '<details class="dmd moregear" data-k="moregear"' +
      (S.dmOpen?.moregear ? ' open' : '') +
      '><summary>Weitere Ausrüstung, magische Gegenstände und Boni <small>(optional)</small></summary>';
    body += '<h2>Hausregeln und Gegenstände</h2>';
    const hbs = Object.values(S.hb).filter((h) => h.kind !== 'spell');
    body += hbs.length
      ? '<div class="opts">' +
        hbs
          .map(
            (h) =>
              '<button class="opt' +
              (ch.homebrew.includes(h.id) ? ' on' : '') +
              '" data-act="toggle" data-path="homebrew" data-val="' +
              esc(h.id) +
              '"><b>' +
              esc(h.name) +
              '</b><span>' +
              esc({ feature: 'Merkmal', item: 'Gegenstand', feat: 'Talent' }[h.kind] || '') +
              bonusText(h) +
              '</span></button>'
          )
          .join('') +
        '</div>'
      : '<p class="empty">Noch keine Hausregeln. Lege unter „Hausregeln“ eigene Merkmale oder Gegenstände an (z. B. deine Äthermaschine) und hake sie hier an.</p>';
    body +=
      '<h3>Sonstige Boni</h3><div class="row misc">' +
      [
        ['ac', 'RK'],
        ['save', 'Rettungswürfe'],
        ['dc', 'Zauber-SG'],
        ['atk', 'Angriff'],
        ['init', 'Initiative'],
        ['hp', 'TP-Maximum'],
        ['speed', 'Bewegung (m)']
      ]
        .map(([k, l]) =>
          field(
            l,
            num(
              'misc.' + k,
              ch.misc[k] || 0,
              k === 'hp' ? 'min="-200" max="500"' : k === 'speed' ? 'min="-30" max="60"' : 'min="-20" max="20"'
            )
          )
        )
        .join('') +
      '</div>';
    body += gearBlock(c, true) + '</details>';
  }
  if (st === STEP_STORY && typeof storyBuildHtml === 'function') body += storyBuildHtml(ch);
  if (st === STEP_END) {
    body +=
      '<h2>Abschluss</h2><p class="hint">Name, Bild und Sprachen. Danach kannst du deinen Helden sichern und losspielen.</p><div class="row">' +
      field(
        'Name',
        txt('name', ch.name === 'Neuer Held' ? '' : ch.name, 'z. B. Brakk Eisenfaust', 'autocomplete="off"')
      ) +
      field('Spieler', txt('player', ch.player)) +
      '</div><h3>Porträt</h3>' +
      portraitPicker(ch) +
      (typeof diceRow === 'function' ? '<h3>Würfel-Set</h3>' + diceRow(ch) : '') +
      alignPicker(ch) +
      langPicker(ch) +
      '<div class="row">' +
      field('Sprachen', txt('languages', ch.languages)) +
      '</div>' +
      '<p class="hint storyhint">📜 Aussehen und weitere Fragen zur Vorgeschichte trägst du im Bogen unter <b>Geschichte</b> ein – jetzt oder später. Die Spielleitung sieht sie am Tisch.</p>' +
      field('Notizen', area('notes', ch.notes, 'Kampagnennotizen …', 6));
    body +=
      '<div class="finish"><h3>' +
      (c.warn.length ? 'Fast geschafft' : 'Dein Held ist bereit') +
      '</h3><p class="hint" style="margin:0">' +
      (c.warn.length
        ? 'Noch offen – antippen führt direkt hin. Du kannst trotzdem schon losspielen.'
        : 'Bist du im Raum am Tisch, sieht die Spielleitung deinen Helden jetzt.') +
      '</p>' +
      (buildOpen(c).length ? '<ul class="openlist">' + buildOpenHtml(c, buildOpen(c)) + '</ul>' : '') +
      /* B-07 (Audit 9.12.): am Spielabend zuerst losspielen; Datei-Sicherung ist der zweite Schritt */
      '<div class="chips"><button class="btn big" data-act="view" data-arg="sheet" data-done="1">Losspielen →</button><button class="btn big ghost" data-act="exportOne" data-arg="' +
      esc(ch.id) +
      '" title="Als Datei sichern, um den Helden später wieder zu laden oder weiterzugeben">Als Datei sichern</button></div></div>';
  }
  const editing = !!(S.edit && S.edit.id === ch.id);
  const nav = editing
    ? '<div class="stepnav"><button class="btn" data-act="editDone">Fertig</button></div>'
    : '<div class="stepnav">' +
      (st > 0
        ? '<button class="btn ghost" data-act="step" data-arg="' + (st - 1) + '">← ' + STEPS[st - 1] + '</button>'
        : '<span></span>') +
      (st < STEPS.length - 1
        ? '<button class="btn" data-act="step" data-arg="' + (st + 1) + '">' + STEPS[st + 1] + ' →</button>'
        : '<button class="btn" data-act="view" data-arg="sheet" data-done="1">Losspielen →</button>') +
      '</div>';
  /* FC-22 Charaktereditor: bestehender Held, direkt zur Kategorie springen; Verwerfen stellt nur die Konfiguration wieder her */
  const edBar =
    S.edit && S.edit.id === ch.id
      ? '<div class="box edbar"><b>Bearbeiten: ' +
        esc(ch.name) +
        '</b><p class="hint">Springe direkt zu dem, was du ändern willst. TP, Inventar, Notizen und Spielstand bleiben unberührt.</p><div class="chips">' +
        STEPS.map(
          (s, i) =>
            '<button class="btn sm' +
            (i === st ? '' : ' ghost') +
            '" data-act="step" data-arg="' +
            esc(i) +
            '">' +
            esc(i === STEPS.length - 1 ? 'Name, Bild, Übersicht' : s) +
            '</button>'
        ).join('') +
        '</div><div class="chips end"><button class="btn sm ghost" data-act="editDrop">Änderungen verwerfen</button><button class="btn sm" data-act="editDone">Fertig</button></div></div>'
      : '';
  return (
    edBar +
    '<div class="build' +
    (editing ? ' editing' : '') +
    '"><ol class="steps" aria-label="Schritte">' +
    STEPS.map(
      (s, i) =>
        '<li><button class="' +
        (i === st ? 'on' : '') +
        '" data-act="step" data-arg="' +
        esc(i) +
        '"' +
        (i === st ? ' aria-current="step"' : '') +
        ' title="' +
        esc(s) +
        '"><span>' +
        (i + 1) +
        '</span><em>' +
        s +
        '</em></button></li>'
    ).join('') +
    '</ol><section class="panel">' +
    body +
    nav +
    '</section>' +
    summary(c) +
    '</div>'
  );
}
function bonusText(h) {
  const b = [];
  if (+h.ac) b.push('RK ' + sgn(+h.ac));
  if (+h.save) b.push('RW ' + sgn(+h.save));
  if (+h.atk) b.push('Zauberangriff ' + sgn(+h.atk));
  if (+h.dc) b.push('SG ' + sgn(+h.dc));
  if (+h.hpPerLevel) b.push('+' + h.hpPerLevel + ' TP/Stufe');
  if (+h.init) b.push('Init ' + sgn(+h.init));
  if (+h.speed) b.push('+' + h.speed + ' m');
  if (+h.uses) b.push(h.uses + '× pro ' + RESET_DE[h.reset || 'long']);
  return b.length ? ' · ' + b.join(', ') : '';
}
/* NT-57 (Nutzertest 24.12.): Wann vorbereitete Zauber wechseln, hängt an der Klasse (SRD «Changing Your Prepared Spells») */
function spellSwapText(l) {
  const one = [];
  for (const [ids, t] of [
    [['cle', 'dru', 'wiz'], 'nach einer langen Rast darfst du deine Auswahl ändern'],
    [['pal', 'ran'], 'nach einer langen Rast darfst du einen Zauber austauschen'],
    [['brd', 'sor', 'wlk'], 'bei jedem Stufenaufstieg darfst du einen Zauber austauschen']
  ]) {
    const n = l.filter((x) => ids.includes(x.id)).map((x) => x.name);
    if (n.length) one.push((l.length > 1 ? n.join(', ') + ': ' : '') + t);
  }
  return one.length
    ? one.map((x) => x[0].toUpperCase() + x.slice(1) + '.').join(' ')
    : 'Wann du sie wechselst, steht bei deiner Klasse.';
}
function miPicker(c, slot) {
  const x = c.feats.find((f) => (f.slot === 'asi' ? 'asi' + f.lv : f.slot) === slot && f.f.mi);
  if (!x) return '';
  const ch = c.char;
  const m = ch.mi[slot] || {};
  const list = spellList(x.f.mi, S.hb);
  const nC = x.f.miC || 2;
  return (
    '<div class="box" id="a-mi-' +
    slot +
    '"><h4>' +
    esc(x.f.name) +
    '</h4><div class="row">' +
    (x.f.miAb
      ? ''
      : field(
          'Zauberattribut',
          sel('mi.' + slot + '.ability', m.ability || miAbDefault(x.f.mi), abOpts(['int', 'wis', 'cha']))
        )) +
    (x.f.miSpell === false
      ? ''
      : field(
          'Grad-1-Zauber',
          sel(
            'mi.' + slot + '.spell',
            m.spell || '',
            [['', '— wählen —']].concat(list.filter((s) => s.lvl === 1).map((s) => [s.id, s.name]))
          )
        )) +
    '</div>' +
    '<h4>' +
    nC +
    ' Zaubertrick' +
    (nC > 1 ? 's' : '') +
    '</h4><div class="chips">' +
    list
      .filter((s) => s.lvl === 0)
      .map((s) =>
        chipI(
          (m.cantrips || []).includes(s.id),
          s.name,
          'data-act="toggle" data-path="mi.' +
            slot +
            '.cantrips" data-val="' +
            esc(s.id) +
            '" data-max="' +
            esc(nC) +
            '"',
          (m.cantrips || []).length >= nC,
          'sp1',
          s.id,
          s.name
        )
      )
      .join('') +
    '</div></div>'
  );
}
const METHOD_MEM = {};
/* Nutzertest 15.12.: Zauber, die der Held schon aus einer anderen Quelle kennt (Volk, Talent …), sind in der Auswahl markiert */
function spellPicker(list, chosen, path, max, always, known) {
  const by = {};
  list.forEach((s) => (by[s.lvl] = by[s.lvl] || []).push(s));
  const full = chosen.filter((id) => !always.includes(id)).length >= max;
  return Object.entries(by)
    .map(
      ([lv, arr]) =>
        (lv > 0 ? '<h4 data-g="' + lv + '">Grad ' + lv + '</h4>' : '') +
        '<div class="chips">' +
        arr
          .map((s) =>
            always.includes(s.id)
              ? ''
              : chipI(
                  chosen.includes(s.id),
                  esc(s.name) +
                    (s.conc ? ' <i>K</i>' : '') +
                    (s.ritual ? ' <i>R</i>' : '') +
                    (known && known[s.id] && !chosen.includes(s.id)
                      ? ' <small>· hast du schon (' + esc(known[s.id]) + ')</small>'
                      : ''),
                  'data-act="toggle" data-path="' + esc(path) + '" data-val="' + esc(s.id) + '"',
                  full,
                  'sp1',
                  s.id,
                  s.name
                )
          )
          .join('') +
        '</div>'
    )
    .join('');
}
function featList(fl) {
  if (!fl.length) return '';
  return (
    '<div class="feats">' +
    fl
      .map((f, i) =>
        /* Gabe und Kehrseite stehen im Merkmalsbestand hintereinander und bilden zusammen einen Kasten */
        f.gk
          ? f.gk === 'g'
            ? medalHtml([f].concat(fl[i + 1]?.gk === 'k' ? fl[i + 1] : []))
            : ''
          : '<details><summary><b>' +
            esc(f.n) +
            '</b><small>' +
            (f.lv ? 'Stufe ' + f.lv + ' · ' : '') +
            esc(f.src) +
            '</small></summary><p>' +
            esc(f.t) +
            '</p>' +
            (String(f.t || '').length > 240
              ? '<button type="button" class="link dclose" data-act="dClose">▲ zuklappen</button>'
              : '') +
            '</details>'
      )
      .join('') +
    '</div>'
  );
}
function summary(c) {
  return (
    '<aside class="summary' +
    (S.sumOpen ? ' open' : '') +
    '" aria-label="Live-Werte"><div class="shd">' +
    sigil(c.char) +
    '<div><h3>' +
    esc(c.char.name) +
    '</h3><p class="sub">' +
    c.classLabel +
    (c.hasSub && !c.multi && c.subName ? ' · ' + esc(c.subName) : '') +
    '<br>' +
    c.sp.name +
    ' · ' +
    esc(c.bg.name) +
    '</p></div><button type="button" class="sumtg" data-act="sumToggle" aria-expanded="' +
    !!S.sumOpen +
    '" aria-label="Alle Werte ein- oder ausblenden">▾</button></div>' +
    '<p class="smini">RK <b>' +
    c.ac +
    '</b> · TP <b>' +
    c.hpMax +
    '</b> · Init <b>' +
    sgn(c.init) +
    '</b>' +
    (c.spell.has ? ' · SG <b>' + c.spell.dc + '</b>' : '') +
    '</p>' +
    '<div class="sgrid"><div><span>RK</span><b>' +
    c.ac +
    '</b></div><div><span>TP</span><b>' +
    c.hpMax +
    '</b></div><div><span>Initiative</span><b>' +
    sgn(c.init) +
    '</b></div><div><span>Bewegung</span><b>' +
    fmtM(c.speed) +
    '</b></div><div><span>Übungsbonus</span><b>' +
    sgn(c.pb) +
    '</b></div>' +
    (c.spell.has
      ? '<div><span>Zauber-SG</span><b>' + c.spell.dc + '</b></div>'
      : '<div><span>Passive Wahrn.</span><b>' + c.passive + '</b></div>') +
    '</div>' +
    '<div class="abmini">' +
    AB.map(
      (a) => '<div><span>' + AB_K[a] + '</span><b>' + c.abil[a] + '</b><small>' + sgn(c.mod[a]) + '</small></div>'
    ).join('') +
    '</div>' +
    (c.warn.length
      ? '<button type="button" class="swarn" data-act="warnOpen" aria-label="' +
        c.warn.length +
        ' noch offen – anzeigen">⚠ ' +
        c.warn.length +
        '<i>&nbsp;offen</i> <span>anzeigen</span></button>'
      : '<p class="ok">✓ Alles ausgewählt.</p>') +
    '</aside>'
  );
}

function mcSection(c) {
  const ch = c.char;
  const total = c.level;
  let h =
    '<h2 id="a-multi" class="mch">Multiclassing <small>Gesamtstufe ' +
    total +
    ' / 20</small></h2><p class="hint">Mit Multiclassing nimmst du Stufen in einer weiteren Klasse. Voraussetzung: mindestens 13 im Hauptattribut der bisherigen und der neuen Klasse. Rettungswürfe gibt nur die erste Klasse; von weiteren Klassen bekommst du nur einen Teil der Übungen. Zauberplätze werden gemeinsam berechnet, Paktplätze bleiben getrennt.</p>';
  (ch.multi || []).forEach((m, i) => {
    const C = CLASSES[m.cls];
    if (!C) return;
    h +=
      '<div class="box mcbox"><div class="mcrow"><b>' +
      C.name +
      '</b><div class="stepper sm"><button data-act="mcLvl" data-arg="' +
      esc(i) +
      '" data-d="-1" aria-label="Stufe senken">−</button><b>' +
      m.level +
      '</b><button data-act="mcLvl" data-arg="' +
      esc(i) +
      '" data-d="1" aria-label="Stufe erhöhen">+</button></div><span class="hint" style="margin:0">W' +
      C.hd +
      (m.level >= 3
        ? ' · ' + esc(((c.classes || []).find((e) => e.id === m.cls) || {}).subName || '')
        : ' · Unterklasse ab Stufe 3') +
      '</span><button class="x" data-act="mcDel" data-arg="' +
      esc(i) +
      '" aria-label="Klasse entfernen">×</button></div>';
    if (C.order)
      h +=
        '<div class="opts">' +
        Object.entries(C.order.opts)
          .map(
            ([k, [n, t]]) =>
              '<button class="opt' +
              (m.order === k ? ' on' : '') +
              '" data-act="pick" data-path="multi.' +
              i +
              '.order" data-val="' +
              esc(k) +
              '"><b>' +
              n +
              '</b><span>' +
              t +
              '</span></button>'
          )
          .join('') +
        '</div>';
    if (m.cls === 'dru' && m.level >= 3 && c.subOf('dru') === 'land')
      h +=
        '<div class="chips">' +
        Object.entries(LAND)
          .map(([k, l]) =>
            chip(
              (m.land || 'temperate') === k,
              l.name,
              'data-act="pick" data-path="multi.' + i + '.land" data-val="' + esc(k) + '"'
            )
          )
          .join('') +
        '</div>';
    const ce = (c.classes || []).find((e) => e.id === m.cls) || {};
    if (C.subs && m.level >= 3)
      h +=
        '<div class="opts">' +
        C.subs
          .map(
            (sb) =>
              '<button class="opt' +
              (subPic(m.cls, sb.id) ? ' haspic' : '') +
              (m.sub === sb.id ? ' on' : '') +
              '" data-act="pick" data-path="multi.' +
              i +
              '.sub" data-val="' +
              esc(sb.id) +
              '">' +
              subPic(m.cls, sb.id) +
              '<b>' +
              sb.name +
              '</b><span>' +
              esc(sb.desc || sb.feats[0][1]) +
              '</span>' +
              ii('sub', m.cls + '/' + sb.id, sb.name) +
              '</button>'
          )
          .join('') +
        subEigenBtn(m, 'multi.' + i + '.') +
        '</div>' +
        subEigenEdit(m, 'multi.' + i + '.', m.cls, S.hb);
    h += featList(c.features.filter((f) => f.src === C.name || f.src === ce.subName));
    h += '</div>';
  });
  const used = [ch.cls].concat((ch.multi || []).map((m) => m.cls));
  if (total < 20)
    h +=
      '<div class="row">' +
      field(
        'Weitere Klasse hinzufügen',
        '<select id="addMc"><option value="">— Klasse wählen —</option>' +
          Object.entries(CLASSES)
            .filter(([, C]) => homeOk(C))
            .filter(([k]) => !used.includes(k))
            .map(([k, C]) => {
              const why = mcBlock(ch, k);
              return (
                '<option value="' +
                k +
                '"' +
                (why ? ' disabled' : '') +
                '>' +
                C.name +
                (why ? ' (' + esc(why) + ')' : '') +
                '</option>'
              );
            })
            .join('') +
          '</select>'
      ) +
      '</div>';
  return h;
}

/* ---------- Charakterbogen ---------- */
/* Anzeige-Reihenfolge der Angriffe (Indizes bleiben): Waffen, darunter ihre Wurfvariante, waffenloser Schlag zuletzt (ausser Mönch) */
function atkOrder(c) {
  const A = c.attacks;
  const unarmed = A.findIndex((a) => a.name === 'Waffenloser Schlag' && a.idx === undefined);
  const out = [];
  A.forEach((a, i) => {
    if (i === unarmed || a.thrown) return;
    out.push(i);
    A.forEach((t, j) => {
      if (t.thrown && t.idx === a.idx && a.idx !== undefined) out.push(j);
    });
  });
  A.forEach((a, j) => {
    if (a.thrown && !out.includes(j)) out.push(j);
  });
  if (unarmed >= 0) {
    if (c.martialArts || !out.length) out.unshift(unarmed);
    else out.push(unarmed);
  }
  return out;
}
/* Audit 27.12.: Gedankenimpuls und Fadenschlag sind der Hauptangriff ihrer Klasse und fehlten unter «Angriffe» */
function hxPulseRow(c) {
  return [
    ['hxmind', 'f:hx_mind', 'Gedankenimpuls', 'Psychisch'],
    ['hxthread', 'f:hx_thread', 'Fadenschlag', 'Hieb']
  ]
    .filter(([cid]) => c.lv(cid) > 0)
    .map(([cid, id, n, ty]) => {
      const k = HX_PULSE(c.lv(cid));
      return (
        '<div class="atk"><div class="an"><b>' +
        n +
        '</b><small>Magieaktion · ' +
        (k === 1 ? '1 Angriff' : k + ' Angriffe') +
        ' · ' +
        (cid === 'hxmind' ? (c.lv(cid) >= 9 ? '27 m' : '18 m') : '9 m von dir oder vom Träger') +
        ' · je ' +
        esc(hxPulseDie(c, cid) + sgn(c.mod.int)) +
        ' ' +
        ty +
        '</small></div><button class="rb" data-act="tUse" data-arg="' +
        id +
        '" aria-label="Angriff mit ' +
        n +
        ' würfeln">' +
        sgn(c.pb + c.mod.int + (+c.char.misc.atk || 0)) +
        ' <small>Angriff</small></button></div>'
      );
    })
    .join('');
}
/* Zaubertricks mit Schaden gehören zu den Angriffen: kein Wechsel auf „Zauber“ im Kampf */
function atkCantrips(c) {
  if (!c.spell || (!c.spell.has && !(c.extraSpells || []).length)) return '';
  const seen = new Set();
  const list = [];
  for (const info of c.spell.classes || [])
    (info.cantrips || []).forEach((id) => {
      if (!seen.has(id)) {
        seen.add(id);
        list.push({ id, tag: '' });
      }
    });
  (c.extraSpells || []).forEach((e) => {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      list.push({ id: e.id, tag: e.src + ' · SG ' + e.dc, extra: true });
    }
  });
  const dmg = list
    .map((x) => Object.assign(x, { s: getSpell(x.id, S.hb) }))
    .filter(
      (x) =>
        x.s &&
        x.s.lvl === 0 &&
        typeof SPELL_DATA !== 'undefined' &&
        SPELL_DATA[x.id] &&
        SPELL_DATA[x.id].n &&
        !SPELL_DATA[x.id].heal
    );
  if (!dmg.length) return '';
  return '<div class="atkcant"><h4>Zaubertricks</h4>' + dmg.map((x) => castCard(x, c)).join('') + '</div>';
}
/* Immer sichtbare Kernwerte (schmale Leiste) und das TP-Feld */
function vbarHtml(c) {
  const P = c.char.play;
  const pct = Math.max(0, Math.min(100, (P.hp / c.hpMax) * 100));
  const conds = (P.cond || [])
    .filter((k) => COND[k])
    .map((k) => COND[k].name)
    .concat(+P.exh ? ['Erschöpfung ' + P.exh] : []);
  const st = P.hp <= 0 ? ' down' : P.hp <= c.hpMax / 4 ? ' crit' : P.hp <= c.hpMax / 2 ? ' low' : '';
  return (
    '<div class="vrow"><div class="vbar">' +
    '<button type="button" class="vb hpb' +
    st +
    '" data-act="hpTog" aria-expanded="' +
    !!S.hpOpen +
    '" title="Schaden oder Heilung eintragen"><span>TP</span><b>' +
    P.hp +
    '<small>/' +
    c.hpMax +
    '</small>' +
    (P.temp ? '<em>+' + P.temp + '</em>' : '') +
    '</b><i class="hpbar"><i style="width:' +
    pct +
    '%"></i></i><u aria-hidden="true">±</u></button>' +
    '<div class="vb" title="' +
    esc('Rüstungsklasse: ' + c.acParts.join(' + ')) +
    '"><span>RK</span><b>' +
    c.ac +
    '</b></div>' +
    '<button type="button" class="vb roll" data-act="d20" data-kind="init" data-mod="' +
    esc(c.init) +
    '" data-label="Initiative" title="Initiative würfeln' +
    (c.initAdv ? ' (mit Vorteil)' : '') +
    '"><span>Init.' +
    (c.initAdv ? ' V' : '') +
    '</span><b>' +
    sgn(c.init) +
    '</b></button>' +
    '<div class="vb" title="Bewegung"><span>Bew.</span><b>' +
    fmtM(c.speed) +
    '</b></div>' +
    (P.conc
      ? '<button type="button" class="vb vconc" data-act="goConds" title="Konzentration: ' +
        esc(P.conc.name) +
        '"><span>Konz.</span><b>' +
        esc(P.conc.name) +
        '</b></button>'
      : '') +
    (conds.length
      ? '<button type="button" class="vb vcond" data-act="goConds" title="' +
        esc(conds.join(', ')) +
        '"><span>Zustand</span><b>' +
        esc(conds.join(', ')) +
        '</b></button>'
      : '') +
    '</div><div class="hpctl"><input type="number" id="hpAmt" inputmode="numeric" min="0" placeholder="TP" aria-label="Betrag"><button class="btn sm dmg" data-act="hp" data-arg="dmg">Schaden</button><button class="btn sm heal" data-act="hp" data-arg="heal">Heilen</button><button class="btn sm ghost" data-act="hp" data-arg="temp">Temp.</button><button type="button" class="x hpx" data-act="hpTog" aria-label="Schliessen">×</button>' +
    hlTip(
      'Zahl eingeben, dann «Schaden» oder «Heilen». Temporäre TP verlierst du zuerst. Bei 0 TP gehst du zu Boden und würfelst Todesrettungswürfe.'
    ) +
    '</div></div>'
  );
}
Object.assign(XA, {
  dClose: (t) => {
    const d = t.closest('details');
    if (!d) return;
    d.open = false;
    const r = d.getBoundingClientRect();
    if (r.top < 120) window.scrollBy(0, r.top - 140);
  },
  hpTog: () => {
    S.hpOpen = !S.hpOpen;
    render();
    if (S.hpOpen)
      setTimeout(() => {
        const i = $('#hpAmt');
        if (i) i.focus();
      }, 30);
  },
  goConds: () => {
    if (S.mg !== 'alle' && S.mg !== 'kampf') {
      S.mg = 'kampf';
      render();
    }
    const el = $('#conds');
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }
  }
});
/* Alle Grundwerte mit Rechenweg, Trefferwürfeln und Erfahrung (Reiter „Werte“) */
function statsBlock(c) {
  const P = c.char.play;
  return (
    '<section class="blk kwerte" data-grp="werte"><h2>Grundwerte und Stufe</h2><div class="vitals">' +
    (explainOn()
      ? '<div class="vt ac" title="' +
        esc(c.acParts.join(' + ')) +
        '"><span>RK</span><b>' +
        c.ac +
        '</b>' +
        xpl(c.acParts) +
        '</div>' +
        '<button class="vt roll" data-act="d20" data-kind="init" data-mod="' +
        esc(c.init) +
        '" data-label="Initiative"><span>Initiative' +
        (c.initAdv ? ' (Vorteil)' : '') +
        '</span><b>' +
        sgn(c.init) +
        '</b>' +
        xpl(c.initParts) +
        '</button>' +
        '<div class="vt"><span>Bewegung</span><b>' +
        fmtM(c.speed) +
        '</b>' +
        xpl(c.speedParts) +
        '</div>'
      : '') +
    '<div class="vt"><span>Übungsbonus</span><b>' +
    sgn(c.pb) +
    '</b></div>' +
    '<div class="vt"><span>Passive Wahrn.</span><b>' +
    c.passive +
    '</b></div>' +
    '<div class="vt"><span>Trefferwürfel</span><b>' +
    (c.level - P.hdUsed) +
    '<small>/' +
    c.level +
    ' ' +
    c.hdPool.map((x) => 'W' + x.d + (c.hdPool.length > 1 ? '×' + x.n : '')).join(' ') +
    '</small></b>' +
    (P.hdUsed < c.level ? '<button class="link" data-act="spendHd">einen ausgeben</button>' : '') +
    '</div>' +
    '</div>' +
    hlTip(
      '<b>RK</b> muss ein Angriff erreichen, um dich zu treffen. <b>Initiative</b> zu Kampfbeginn antippen: Sie bestimmt, wann du dran bist. <b>Übungsbonus</b> zählt bei allem, worin du geübt bist (schon eingerechnet). <b>Passive Wahrnehmung</b>: was du bemerkst, ohne zu würfeln. <b>Trefferwürfel</b> heilen dich in einer kurzen Rast.',
      'p'
    ) +
    xpLine(c) +
    '</section>'
  );
}
function renderSheet(c) {
  const ch = c.char,
    P = ch.play;
  if (P.hp == null || P.hp > c.hpMax) P.hp = Math.min(P.hp ?? c.hpMax, c.hpMax);
  let h = P.dead
    ? fallenHtml(ch, c) + '<div class="sheet fallen" aria-hidden="true" inert>'
    : '<div class="sheet' +
      (explainOn() ? ' explain' : '') +
      (inFight(ch) ? ' infight' : '') +
      '"' +
      (mgOf(c) === 'alle' ? '' : ' data-mg="' + mgOf(c) + '"') +
      '>';
  /* Kopf wie die Banner der anderen Seiten: Rahmen mit dem Bild der Klasse rechts, ohne zusätzliche Höhe */
  const shArt = typeof bannerStyle === 'function' ? bannerStyle('bogen') : '';
  h +=
    '<header class="shead"><div class="who' +
    (shArt ? ' hasart' : '') +
    '"' +
    (shArt ? ' style="' + shArt + '"' : '') +
    '>' +
    sigil(ch) +
    '<div><h1><button type="button" class="hrn" data-act="renameHero" title="Namen ändern">' +
    esc(ch.name) +
    '<span aria-hidden="true">✎</span></button></h1><p>' +
    c.classLabel +
    (c.hasSub && !c.multi && c.subName ? ' (' + esc(c.subName) + ')' : '') +
    '<span class="shx"> · ' +
    c.sp.name +
    ' · ' +
    esc(c.bg.name) +
    (ch.alignment
      ? ' · ' +
        esc(ch.alignment) +
        (typeof alignKey === 'function' && alignKey(ch.alignment)
          ? ' ' + ii('al', alignKey(ch.alignment), ch.alignment)
          : '')
      : '') +
    '</span></p></div></div>' +
    '<div class="sctl"><div class="seg" role="group" aria-label="Würfelmodus">' +
    [
      ['dis', 'Nachteil'],
      ['normal', 'Normal'],
      ['adv', 'Vorteil']
    ]
      .map(
        ([k, l]) =>
          '<button class="' +
          (S.mode === k ? 'on' : '') +
          '" data-act="mode" data-arg="' +
          esc(k) +
          '">' +
          l +
          '</button>'
      )
      .join('') +
    '</div>' +
    echtField() +
    '<details class="mnu smore"><summary class="btn ghost" aria-label="Rast und weitere Aktionen" title="Rast und weitere Aktionen">Rast · ⋯</summary><div class="mnul"><button data-act="rest" data-arg="short">Kurze Rast</button><button data-act="rest" data-arg="long" data-confirm="Lange Rast: TP, Trefferwürfel, Zauberplätze und alle Ressourcen werden zurückgesetzt.">Lange Rast</button><hr><button data-act="exportOne" data-arg="' +
    esc(ch.id) +
    '">Exportieren</button><button data-act="print">Drucken</button><button data-act="renameHero">Namen ändern</button><button data-act="edit" data-arg="' +
    esc(ch.id) +
    '">✎ Held bearbeiten</button>' +
    (c.level < 20
      ? '<button data-act="lvlUp">⬆ Stufenaufstieg' +
        (XP_LV[c.level] != null && (+ch.xp || 0) >= XP_LV[c.level] ? ' möglich!' : '') +
        '</button>'
      : '') +
    '<button data-act="diceOpen">Würfel-Set</button><hr><button data-act="turnBack">⟲ Zug zurückspulen</button><button data-act="histOpen">Würfelverlauf</button><button data-act="hlOpen">Hilfen: ' +
    hlLabel() +
    '</button><button data-act="stOpen">💬 Rückmeldung</button><button data-act="explain">Rechenweg ' +
    (explainOn() ? 'ausblenden' : 'anzeigen') +
    '</button></div></details></div></header>' +
    hlTip(
      'Würfelmodus: Bei <b>Vorteil</b> würfelst du zwei W20 und nimmst den höheren, bei <b>Nachteil</b> den niedrigeren. Viele Fälle (Zustände, Ziel) erkennt die App selbst – sonst sagt es dir die Spielleitung.',
      'p'
    );
  /* Kopfleiste: Reiter und die Kernwerte (TP, RK, Initiative, Bewegung, Konzentration, Zustände) – bleibt beim Scrollen oben */
  h += '<div class="shbar' + (S.hpOpen || P.hp <= 0 ? ' hpo' : '') + '">' + sheetNav(c) + vbarHtml(c) + '</div>';
  if (typeof hintBlock === 'function') h += hintBlock(c);
  if (!P.dead && typeof turnBlock === 'function') h += turnBlock(c);
  if (P.hp <= 0)
    h +=
      '<div class="death" data-grp="kampf werte zauber faehig gear begleiter notiz"><b>Todesrettungswürfe</b>' +
      (P.stable ? '<span class="okc">Stabil: keine Würfe mehr, bis du Schaden nimmst.</span>' : '') +
      '<div class="dsr"><span>Erfolge</span>' +
      pips('ds0', 3, P.ds[0], 'Todesrettungswurf Erfolg', ['angekreuzt', 'offen']) +
      '</div><div class="dsr"><span>Fehlschläge</span>' +
      pips('ds1', 3, P.ds[1], 'Todesrettungswurf Fehlschlag', ['angekreuzt', 'offen']) +
      '</div>' +
      (P.stable ? '' : '<button class="btn sm" data-act="deathRoll">Würfeln</button>') +
      '</div>';
  /* Am Handy rücken ruhige Zeilen (nichts aktiv) hinter die Angriffe – siehe CSS «M01». Aktives bleibt oben. */
  const fxOn = Object.entries(P.fx || {}).some(([k, v]) => v && !k.endsWith('_L') && !k.endsWith('Tgt'));
  const quiet = !P.insp && !P.raging && !c.lv('bar') && !P.conc && !fxOn;
  h +=
    '<div class="strow' +
    (quiet ? ' quiet' : '') +
    '" data-grp="kampf"><div class="chips">' +
    chip(P.insp, 'Heldeninspiration', 'data-act="flip" data-path="play.insp"') +
    (c.lv('bar')
      ? chip(
          P.raging,
          P.raging ? 'Kampfrausch aktiv (+' + c.rageDmg + ' Schaden)' : 'Kampfrausch beginnen',
          'data-act="rage"'
        )
      : '') +
    fxChips(c) +
    (P.conc
      ? '<span class="concchip">Konzentration: <b>' +
        esc(P.conc.name) +
        (Number.isSafeInteger(P.conc.left) && P.conc.left > 0
          ? ' · ' + P.conc.left + ' Rd.'
          : ['hxm_read', 'hxm_field'].includes(P.conc.id) && Number.isFinite(P.fxDur?.[P.conc.id])
            ? ' · ' + P.fxDur[P.conc.id] + ' Rd.'
            : '') +
        '</b><button class="x" data-act="concEnd" aria-label="Konzentration beenden">×</button></span>'
      : '') +
    '</div>' +
    '</div>';
  h += condBlock(P);
  h += '<div class="cols"><div class="col">';
  h +=
    '<section class="blk" data-grp="werte"><h2>Attribute und Rettungswürfe</h2>' +
    hlTip(
      'Oben antippen: Attributswurf. «RW» antippen: Rettungswurf, wenn du etwas abwehren musst. Hervorgehoben = geübt.',
      'p'
    ) +
    '<div class="abil">' +
    AB.map(
      (a) =>
        '<div class="ab"><button class="abm" data-act="d20" data-kind="check:' +
        a +
        '" data-mod="' +
        c.checkVal[a] +
        '" data-label="' +
        AB_DE[a] +
        '-Wurf" title="Attributsprobe ' +
        sgn(c.checkVal[a]) +
        '" aria-label="' +
        AB_DE[a] +
        '-Probe ' +
        sgn(c.checkVal[a]) +
        '"><span>' +
        AB_K[a] +
        '</span><b>' +
        sgn(c.mod[a]) +
        '</b><small>' +
        c.abil[a] +
        '</small></button><button class="sv' +
        (c.saves[a].prof ? ' p' : '') +
        '" data-act="d20" data-kind="save:' +
        a +
        '" data-mod="' +
        c.saves[a].val +
        '" data-label="' +
        AB_DE[a] +
        '-Rettungswurf" title="' +
        esc(c.saves[a].parts.join(' + ')) +
        '">RW ' +
        sgn(c.saves[a].val) +
        '</button>' +
        '<button type="button" class="ii abii" data-act="info" data-arg="ab:' +
        a +
        '" aria-label="Erklärung zu ' +
        AB_DE[a] +
        '" title="Wofür?">i</button>' +
        xpl(c.breakdown[a]) +
        xpl(c.saves[a].parts) +
        '</div>'
    ).join('') +
    '</div></section>';
  h +=
    '<section class="blk" data-grp="werte"><h2>Fertigkeiten</h2>' +
    hlTip('Die Spielleitung sagt, welche Fertigkeit gefragt ist. Antippen würfelt. Gefüllter Kreis = geübt.', 'p') +
    '<ul class="skills">' +
    ALL_SKILLS.map(
      (s) =>
        '<li><button data-act="d20" data-kind="check:' +
        SKILLS[s][1] +
        ':' +
        s +
        ':' +
        c.skills[s].prof +
        '" data-mod="' +
        c.skills[s].val +
        '" data-label="' +
        SKILLS[s][0] +
        '"><i class="pp p' +
        c.skills[s].prof +
        '" aria-label="' +
        ['ungeübt', 'geübt', 'Expertise'][c.skills[s].prof] +
        '"></i><span>' +
        SKILLS[s][0] +
        ' <small>' +
        AB_K[SKILLS[s][1]] +
        '</small>' +
        xpl(c.skills[s].parts) +
        '</span><b>' +
        sgn(c.skills[s].val) +
        '</b></button><button type="button" class="ii" data-act="info" data-arg="sk:' +
        s +
        '" aria-label="Erklärung zu ' +
        SKILLS[s][0] +
        '" title="Wofür?">i</button></li>'
    ).join('') +
    '</ul></section>';
  h += statsBlock(c); /* Lean 27.12. (PO): zuerst, was gewürfelt wird, dann zum Nachschlagen */
  h +=
    '<section class="blk" data-grp="werte"><h2>Übungen</h2><dl class="dl"><dt>Rüstung</dt><dd>' +
    c.profText.armor +
    '</dd><dt>Waffen</dt><dd>' +
    c.profText.weapons +
    '</dd><dt>Werkzeuge</dt><dd>' +
    esc(c.profText.tools) +
    '</dd><dt>Sprachen</dt><dd>' +
    esc(ch.languages) +
    '</dd>' +
    (c.dv || c.truesight
      ? '<dt>Sinne</dt><dd>' +
        [c.dv ? 'Dunkelsicht ' + fmtM(c.dv) : '', c.truesight ? 'Wahrsicht ' + fmtM(c.truesight) : '']
          .filter(Boolean)
          .join(' · ') +
        '</dd>'
      : '') +
    '</dl></section>';
  h += '</div><div class="col wide">';
  const order = atkOrder(c);
  h +=
    '<section class="blk" data-grp="kampf"><h2>Angriffe <small>' +
    c.attacksPer +
    ' pro Angriffsaktion' +
    (c.sneak ? ' · Hinterhältig ' + c.sneak : '') +
    (c.critRange < 20 ? ' · krit. ab ' + c.critRange : '') +
    '</small></h2>' +
    hlTip(
      'Erst den Angriffsbonus antippen. Sagt die Spielleitung «Treffer», würfelst du im Fenster den Schaden.',
      'p'
    ) +
    /* Rückmeldung 3.12.: ohne Waffe und Rüstung sieht der Bogen sonst «fertig» aus */
    (!(ch.weapons || []).length && (!ch.armor || ch.armor === 'none') && !ch.shield
      ? '<p class="hint">Noch keine Waffe und keine Rüstung eingetragen. <button class="btn ghost sm" data-act="gostep" data-arg="5">Ausrüstung wählen</button></p>'
      : '') +
    '<div class="atks">' +
    hxPulseRow(c) +
    order
      .map((ai) => {
        const a = c.attacks[ai];
        const rage = a.rage && P.raging ? c.rageDmg : 0;
        const dm = (d) => (rage ? d + '+' + rage : d);
        const sub = a.thrown && order.some((j) => j !== ai && c.attacks[j].idx === a.idx && !c.attacks[j].thrown);
        return (
          '<div class="atk' +
          (sub ? ' sub' : '') +
          '"><div class="an"><b>' +
          (sub ? '<span aria-hidden="true">↳ </span>geworfen' : esc(a.name)) +
          '</b>' +
          xpl(
            a.atkParts ? ['Angriff: ' + a.atkParts.join(' + '), 'Schaden: ' + (a.dmgParts || []).join(' + ')] : null
          ) +
          '<small>' +
          esc(a.props) +
          (a.mastery
            ? ' · <abbr title="' + esc(MASTERY[a.mastery][1]) + '">' + MASTERY[a.mastery][0] + '</abbr>'
            : '') +
          '</small></div>' +
          '<button class="rb" data-act="atk" data-arg="' +
          esc(ai) +
          '" aria-label="Angriff mit ' +
          esc(a.name) +
          ' würfeln">' +
          sgn(a.atk) +
          ' <small>Angriff</small></button>' +
          '<button class="rb dmgb" data-act="dmg" data-expr="' +
          esc(dm(a.dmg)) +
          '" data-label="' +
          esc(a.name) +
          ': Schaden">' +
          esc(dm(a.dmg)) +
          ' <small>' +
          a.dtype +
          '</small></button>' +
          (a.dmg2 && !ch.shield
            ? '<button class="rb dmgb" data-act="dmg" data-expr="' +
              esc(dm(a.dmg2)) +
              '" data-label="' +
              esc(a.name) +
              ' zweihändig">' +
              esc(dm(a.dmg2)) +
              ' <small>2H</small></button>'
            : '') +
          '</div>'
        );
      })
      .join('') +
    atkCantrips(c) +
    (c.sneak
      ? '<div class="atk"><div class="an"><b>Hinterhältiger Angriff</b><small>1× pro Zug</small></div><button class="rb dmgb" data-act="dmg" data-expr="' +
        esc(c.sneak) +
        '" data-label="Hinterhältiger Angriff">' +
        c.sneak +
        '</button></div>'
      : '') +
    '</div></section>';
  /* Lean 27.12.: die Ansage steht unter den Angriffen, nicht mehr zwischen Ziel und Angriff */
  if (S.camp && typeof ansBox === 'function') h += ansBox('sheet');
  if (!c.res.length && c.classDC && c.classDC.length)
    h +=
      '<section class="blk" data-grp="kampf faehig"><h2>Klassen-SG <small>' +
      c.classDC.map(([l, v]) => l + ' ' + v).join(' · ') +
      '</small></h2></section>';
  if (!c.res.length) h += slotsMini(c);
  if (c.spell.has || c.extraSpells.length) h += spellBlock(c);
  if (c.res.length)
    h +=
      '<section class="blk" data-grp="kampf faehig"><h2>Ressourcen' +
      (c.classDC && c.classDC.length
        ? ' <small>' + c.classDC.map(([l, v]) => l + ' ' + v).join(' · ') + '</small>'
        : '') +
      '</h2>' +
      hlTip(
        'Fähigkeiten mit begrenzten Nutzungen. Gefüllt = noch verfügbar; antippen verbraucht eine. Rasten füllen sie wieder auf.',
        'p'
      ) +
      slotsRows(c) +
      '<div class="res">' +
      c.res
        .map((r) => {
          const used = +P.res[r.k] || 0;
          if (r.pool)
            return (
              '<div class="rs rpool"><div><b>' +
              resName(c, r) +
              '</b><small>' +
              (r.max - used) +
              ' von ' +
              r.max +
              ' · ' +
              RESET_DE[r.reset] +
              '</small></div><div class="pool"><input type="number" id="pool_' +
              r.k +
              '" min="1" placeholder="TP" aria-label="Punkte"><button class="btn sm" data-act="pool" data-owner="' +
              esc(c.char.id) +
              '" data-arg="' +
              esc(r.k) +
              '" data-max="' +
              esc(r.max) +
              '">Ausgeben</button></div>' +
              resWhy(c, r) +
              '</div>'
            );
          return (
            '<div class="rs"><div><b>' +
            resName(c, r) +
            '</b><small>' +
            RESET_DE[r.reset] +
            (r.note ? ' · ' + r.note : '') +
            /* nicht als note: doRest gibt Ressourcen mit note bei der kurzen Rast eine Nutzung zurück */
            (typeof SLOT_REST !== 'undefined' && Object.prototype.hasOwnProperty.call(SLOT_REST, r.k)
              ? ' · Plätze wählst du bei der kurzen Rast'
              : '') +
            '</small></div>' +
            (r.max > 8
              ? '<div class="stepper sm"><button data-act="resUse" data-arg="' +
                esc(r.k) +
                '" data-max="' +
                esc(r.max) +
                '" data-d="1" aria-label="verbrauchen">−</button><b>' +
                (r.max - used) +
                '/' +
                r.max +
                '</b><button data-act="resUse" data-arg="' +
                esc(r.k) +
                '" data-max="' +
                esc(r.max) +
                '" data-d="-1" aria-label="zurück">+</button></div>'
              : pips('res.' + r.k, r.max, used, resLabel(c, r))) +
            resWhy(c, r) +
            '</div>'
          );
        })
        .join('') +
      '</div></section>';
  h += optBlock(c);
  h += compBlock(c);
  h += '<section class="blk" data-grp="faehig"><h2>Merkmale und Talente</h2>' + featList(c.features) + '</section>';
  if (['gear', 'alle'].includes(mgOf(c)))
    h += '<section class="blk gear" data-grp="gear">' + gearBlock(c) + '</section>';
  /* Lean 27.12.: Notizen braucht man jeden Abend, sie stehen vor dem Fragebogen */
  h +=
    '<section class="blk" data-grp="notiz"><h2>Notizen</h2>' +
    area('notes', ch.notes, 'Notizen, Kampagne …', 6) +
    '</section>';
  if (typeof storyBlock === 'function') h += storyBlock(ch); /* PO 8.12.: Vorgeschichte, Stärken, Schwächen */
  h +=
    '</div></div><div class="logs" data-grp="notiz kampf">' +
    (S.camp
      ? '<section class="blk logblk"><h2>Am Tisch <small>' +
        esc(S.camp) +
        '</small></h2><div id="tableBox">' +
        tableBox(6) +
        '</div></section>'
      : '') +
    '<section class="blk logblk"><h2>Dein Verlauf <button class="link" data-act="histOpen">alle Würfe</button></h2><ul id="log" class="log">' +
    logHtml() +
    '</ul></section></div></div>';
  return h;
}
function fxChips(c) {
  const P = c.char.play,
    fx = P.fx || {};
  const out = [];
  const own = (k) => P.conc && P.fxSrc && P.fxSrc[k] === P.conc.id;
  /* Eigene Zauber wirkst du über die Zauberliste (mit Kosten). Hier nur: Wirkungen von Verbündeten eintragen oder laufende beenden. */
  if (fx.bless && own('bless'))
    out.push(chip(true, 'Segnen (eigener Zauber) beenden ×', 'data-act="fx" data-arg="bless"'));
  else
    out.push(
      chip(
        fx.bless,
        fx.bless ? 'Gesegnet (von Verbündeten) ×' : '+ Gesegnet',
        'data-act="fx" data-arg="bless" title="Ein Verbündeter hat Segnen auf dich gewirkt: +1W4 auf Angriffe und Rettungswürfe, 1 Minute. Kostet dich nichts."'
      )
    );
  if (fx.hm) out.push(chip(true, 'Mal des Jägers beenden ×', 'data-act="fx" data-arg="hm"'));
  if (fx.hex) out.push(chip(true, 'Verhexen beenden ×', 'data-act="fx" data-arg="hex"'));
  if (fx.df) out.push(chip(true, 'Göttliche Gunst beenden ×', 'data-act="fx" data-arg="df"'));
  if (fx.shield) out.push(chip(true, 'Schild (+5 RK) beenden ×', 'data-act="fx" data-arg="shield"'));
  return out.join('');
}
function endConc(P) {
  if (!P.conc) return;
  const map = { bless: 'bless', 'hunters-mark': 'hm', hex: 'hex', 'divine-favor': 'df' };
  const f = map[P.conc.id];
  if (f && P.fx && (!P.fxSrc || P.fxSrc[f] === P.conc.id || (!Object.hasOwn(P.fxSrc, f) && f !== 'bless'))) {
    delete P.fx[f];
    if (P.fxDur) delete P.fxDur[f];
  }
  if (P.fxSrc)
    for (const [k, v] of Object.entries(P.fxSrc))
      if (v === P.conc.id) {
        if (P.fx) delete P.fx[k];
        if (P.fxDur) delete P.fxDur[k];
        delete P.fxSrc[k];
      }
  const old = P.conc.id,
    eff = P.concEff;
  P.conc = null;
  P.concEff = null;
  if (typeof effConcEnd === 'function' && (eff || cur()?.play === P)) effConcEnd(old, eff);
}
function condBlock(P) {
  const on = condKeys(P.cond);
  const manual = Array.isArray(P.condManual)
    ? condKeys(P.condManual)
    : on.filter(
        (k) =>
          !condKeys(P.effOwn).includes(k) &&
          (!on.some((parent) => parent !== k && (COND[parent].adds || []).includes(k)) || k === 'prone')
      );
  const head =
    '<h2>Zustände <small>' +
    (on.length ? on.length + ' aktiv · wirken automatisch auf deine Würfe' : 'keine') +
    '</small></h2>';
  const tip = hlTip(
    'Zustände manuell eintragen oder über einen Spieltisch-Effekt setzen. «+ manuell» fügt eine unabhängige Ursache hinzu. «×» entfernt nur diese Ursache.',
    'p'
  );
  const exh =
    '<label class="exh">Erschöpfung ' +
    sel(
      'play.exh',
      P.exh,
      [0, 1, 2, 3, 4, 5, 6].map((v) => [v, v ? 'Stufe ' + v + ' (−' + 2 * v + ' auf W20)' : 'keine'])
    ) +
    '</label>';
  const chips =
    '<div class="chips">' +
    on
      .map((k) =>
        chip(
          true,
          /* Nutzertest 15.12.: «Liegend ×» wurde nicht als Aufstehen erkannt */
          COND[k].name + (manual.includes(k) ? (k === 'prone' ? ' · aufstehen ×' : ' ×') : ' · + manuell'),
          'data-act="cond" data-arg="' +
            esc(k) +
            '" title="' +
            esc(
              COND[k].text +
                (manual.includes(k)
                  ? ' – manuelle Ursache entfernen'
                  : ' – durch andere Ursache aktiv; antippen für unabhängige manuelle Ursache')
            ) +
            '"'
        )
      )
      .join('') +
    '<details class="condpick"' +
    (S.condOpen ? ' open' : '') +
    '><summary>+ Zustand</summary><div class="chips">' +
    Object.entries(COND)
      .filter(([k]) => !on.includes(k))
      .map(([k, c]) => chip(false, c.name, 'data-act="cond" data-arg="' + esc(k) + '" title="' + esc(c.text) + '"'))
      .join('') +
    '</div></details>' +
    (manual.length > 1 ? '<button class="link" data-act="condClear">manuelle Zustände entfernen</button>' : '') +
    exh +
    '</div>';
  /* ohne Zustände nur eine Zeile */
  let h =
    '<section class="blk conds' +
    (on.length ? '' : ' none') +
    (on.length || +P.exh ? '' : ' quiet') +
    '" id="conds" data-grp="kampf">' +
    (on.length ? head + tip + chips : '<div class="cline">' + head + chips + '</div>' + tip);
  if (on.length)
    h +=
      '<details class="condlist"><summary>Was bewirken sie?</summary>' +
      on
        .map(
          (k) =>
            '<div class="cd"><b>' +
            COND[k].name +
            '</b><p>' +
            esc(COND[k].text) +
            '</p>' +
            (COND[k].auto ? '<small>Automatisch: ' + COND[k].auto + '</small>' : '') +
            '</div>'
        )
        .join('') +
      '</details>';
  return h + '</section>';
}
function slotsRows(c) {
  const sc = c.spell,
    P = c.char.play;
  if (!sc.has || (!sc.slots.length && !sc.pact)) return '';
  return (
    '<div class="rs slotrs"><div><b>Zauberplätze' +
    infoBtn('slots', 'Zauberplätze') +
    '</b><small>' +
    (sc.pact && !sc.slots.length ? 'kurze Rast' : 'lange Rast') +
    '</small></div><div class="slrow">' +
    sc.slots
      .map(
        (n, i) =>
          '<div class="sl" data-g="' +
          (i + 1) +
          '"><small>Grad ' +
          (i + 1) +
          '</small>' +
          pips('slots.' + (i + 1), n, +P.slots[i + 1] || 0, 'Zauberplatz Grad ' + (i + 1)) +
          '</div>'
      )
      .join('') +
    (sc.pact
      ? '<div class="sl" data-g="' +
        sc.pact.lvl +
        '"><small>Pakt (Grad ' +
        sc.pact.lvl +
        ')</small>' +
        pips('pact', sc.pact.n, +P.pact || 0, 'Paktplatz Grad ' + sc.pact.lvl) +
        '</div>'
      : '') +
    '</div>' +
    resDet(
      'slots',
      'Zauberplätze sind deine Zauberkraft. Ein Zauber ab Grad 1 verbraucht beim Wirken einen Platz seines Grades oder höher; ein höherer Platz verstärkt viele Zauber. Zaubertricks und Rituale brauchen keinen Platz. Pro Zug darfst du nur einen Zauberplatz verbrauchen, egal ob mit Aktion, Bonusaktion oder Reaktion – auch Göttliches Niederstrecken zählt dazu. Zauber ohne Platz (z. B. von deinem Volk oder einem Talent) gehen zusätzlich, solange du Aktionen hast. Eine lange Rast füllt alle Plätze wieder auf.' +
        (sc.pact
          ? ' Paktplätze (Hexenmeister) haben immer den höchsten Paktgrad und kehren schon nach einer kurzen Rast zurück.'
          : ''),
      'Regel (D&D 2024)'
    ) +
    '</div>'
  );
}
/* ---------- Ressourcen: aufklappbare Erklärung (Merkmal, Talent, Zauber oder Hausregel) ---------- */
const RES_ALIAS = {
  hxm_psi: 'Psionikenergie',
  smite: 'Niederstrecken des Paladins',
  fe: 'Bevorzugter Feind',
  sp: 'Quelle der Magie',
  nrs: 'Natürliche Erholung',
  focus: 'Mönchsfokus',
  steed: 'Treues Reittier',
  rune: 'Runenprägung',
  cells: 'Gerätemodule',
  swa: 'Gnomische Abstammung',
  takt: 'Taktgefühl',
  tide17: 'Herr der Gezeiten',
  arkan: 'Klingenzeichen',
  gift: 'Giftkunde',
  trug: 'Täuschungsbild',
  faden: 'Fadenlesen',
  drohnen: 'Drohnenschwarm'
};
const resNorm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9äöüß]+/g, ' ')
    .trim();
function resInfo(c, r) {
  if (/^sp_/.test(r.k)) {
    const s = getSpell(r.k.slice(3), S.hb);
    if (s)
      return {
        t: s.text,
        src:
          'Zauber, ' +
          s.time +
          ' · einmal ohne Zauberplatz, wieder nach einer ' +
          (r.reset === 'short' ? 'kurzen' : 'langen') +
          ' Rast'
      };
  }
  if (r.k.startsWith('hb_it_')) {
    const it = itemList(c.char).find((x) => x.uid === r.k.slice(6));
    if (it) return { t: itemDef(it).text, src: 'Magischer Gegenstand · manueller Nutzungszähler' };
  }
  if (/^hb_/.test(r.k)) {
    const h = (S.hb || {})[r.k.slice(3)];
    if (h && h.text) return { t: h.text, src: 'Hausregel' };
  }
  const want = resNorm(RES_ALIAS[r.k] || r.n);
  const fl = c.features || [];
  if (!want) return null;
  const f =
    fl.find((x) => resNorm(x.n) === want) ||
    fl.find((x) => {
      const n = resNorm(x.n);
      return n.length > 3 && (n.startsWith(want + ' ') || want.startsWith(n + ' '));
    });
  if (f && f.t) return { t: f.t, src: (f.src || '') + (f.lv ? ' · Stufe ' + f.lv : '') };
  /* Zauber ohne Platz, der nur als Name in der Ressource steht (z. B. «Federfall (gratis)») */
  const sp = allSpells(S.hb).find((x) => resNorm(x.name) === want);
  return sp
    ? {
        t: sp.text,
        src:
          'Zauber, ' +
          sp.time +
          ' · ohne Zauberplatz, wieder nach einer ' +
          (r.reset === 'short' ? 'kurzen' : 'langen') +
          ' Rast'
      }
    : null;
}
/* ⓘ neben dem Namen klappt die Erklärung unter der Zeile auf; offen bleibt sie auch nach dem Neuzeichnen (S.rinf) */
const rinfOpen = (k) => !!(S.rinf && S.rinf[k]);
const infoBtn = (k, name) =>
  '<button type="button" class="rii" data-act="resInfo" data-arg="' +
  esc(k) +
  '" aria-expanded="' +
  rinfOpen(k) +
  '" aria-label="Erklärung: ' +
  esc(name) +
  '" title="Was ist das?">ⓘ</button>';
const resDet = (k, text, src) =>
  '<div class="rinf"' +
  (rinfOpen(k) ? '' : ' hidden') +
  ' data-k="' +
  esc(k) +
  '"><p>' +
  esc(text) +
  '</p>' +
  (src ? '<small>' + esc(src) + '</small>' : '') +
  '</div>';
/* Name mit ⓘ: das letzte Wort bleibt mit dem Symbol zusammen (kein ⓘ allein auf einer Zeile) */
/* Klassenzusatz wie «(Paladin)» nur bei mehreren Klassen; er unterscheidet dann gleichnamige Ressourcen */
const resLabel = (c, r) =>
  c.multi
    ? r.n
    : r.n.replace(
        new RegExp(
          '\\s*\\((' +
            Object.values(CLASSES)
              .map((C) => C.name)
              .join('|') +
            ')\\)$'
        ),
        ''
      );
const resName = (c, r) => {
  const n = resLabel(c, r);
  if (!resInfo(c, r)) return esc(n);
  const i = n.lastIndexOf(' ');
  return esc(n.slice(0, i + 1)) + '<span class="nw">' + esc(n.slice(i + 1)) + infoBtn(r.k, n) + '</span>';
};
const resWhy = (c, r) => {
  const i = resInfo(c, r);
  return i ? resDet(r.k, i.t, i.src) : '';
};
XA.resInfo = (t, a) => {
  S.rinf = S.rinf || {};
  S.rinf[a] = !S.rinf[a];
  const row = t.closest('.rs');
  const d = row && row.querySelector('.rinf');
  if (d) d.hidden = !S.rinf[a];
  t.setAttribute('aria-expanded', String(!!S.rinf[a]));
};
function slotsMini(c) {
  const sc = c.spell,
    P = c.char.play;
  if (!sc.has || (!sc.slots.length && !sc.pact)) return '';
  return (
    '<section class="blk slotmini" data-grp="kampf"><h2>Zauberplätze</h2>' +
    hlTip(
      'Zauber ab Grad 1 verbrauchen einen Platz, Zaubertricks sind gratis. Wirken über die Zugleiste oder die Seite «Zauber». Nach einer langen Rast ist alles wieder voll.',
      'p'
    ) +
    '<div class="slrow">' +
    sc.slots
      .map(
        (n, i) =>
          '<div class="sl" data-g="' +
          (i + 1) +
          '"><small>Grad ' +
          (i + 1) +
          '</small>' +
          pips('slots.' + (i + 1), n, +P.slots[i + 1] || 0, 'Zauberplatz Grad ' + (i + 1)) +
          '</div>'
      )
      .join('') +
    (sc.pact
      ? '<div class="sl" data-g="' +
        sc.pact.lvl +
        '"><small>Pakt (Grad ' +
        sc.pact.lvl +
        ')</small>' +
        pips('pact', sc.pact.n, +P.pact || 0, 'Paktplatz Grad ' + sc.pact.lvl) +
        '</div>'
      : '') +
    '</div></section>'
  );
}
/* UX10-02: Jeder Punkt nennt Art, Nummer und Zustand (Screenreader, Fehlgriffe erkennbar); aria-pressed = verbraucht/angekreuzt. */
function pips(path, max, used, label, words) {
  const what = label || 'Punkt',
    [on, off] = words || ['verbraucht', 'verfügbar'];
  return (
    '<div class="pips" role="group" aria-label="' +
    esc(what) +
    '">' +
    Array.from(
      { length: max },
      (_, i) =>
        '<button class="pip' +
        (i < used ? ' used' : '') +
        '" data-act="pip" data-path="' +
        esc(path) +
        '" data-arg="' +
        (i < used ? i : i + 1) +
        '" aria-pressed="' +
        (i < used) +
        '" aria-label="' +
        esc(what + ': ' + (i + 1) + ' von ' + max + ', ' + (i < used ? on : off)) +
        '"></button>'
    ).join('') +
    '</div>'
  );
}
function spellBlock(c) {
  const ch = c.char,
    P = ch.play,
    sc = c.spell;
  let h =
    '<section class="blk" id="spellsBlk" data-grp="zauber"><h2>Zauber' +
    (sc.has
      ? ' <small>' +
        sc.classes
          .map(
            (x) =>
              (sc.classes.length > 1 ? x.name + ' ' : '') +
              'SG ' +
              x.dc +
              ' · Angriff ' +
              sgn(x.atk) +
              ' · ' +
              AB_K[x.ability]
          )
          .join(' | ') +
        '</small>'
      : '') +
    '</h2>' +
    (sc.has
      ? sc.classes
          .map((x) => xpl(['SG: ' + x.dcParts.join(' + ')]) + xpl(['Angriff: ' + x.atkParts.join(' + ')]))
          .join('')
      : '');
  h += hlTip(
    '«Wirken» verbraucht den passenden Zauberplatz und würfelt gleich Angriff oder Schaden. Zaubertricks kosten nichts. Konzentrationszauber: nur einer zugleich.',
    'p'
  );
  if (sc.has) {
    h += '<div class="slots">';
    sc.slots.forEach((n, i) => {
      h +=
        '<div class="sl" data-g="' +
        (i + 1) +
        '"><span>Grad ' +
        (i + 1) +
        '</span>' +
        pips('slots.' + (i + 1), n, +(P.slots[i + 1] || 0), 'Zauberplatz Grad ' + (i + 1)) +
        '</div>';
    });
    if (sc.pact)
      h +=
        '<div class="sl" data-g="' +
        sc.pact.lvl +
        '"><span>Paktplätze · Grad ' +
        sc.pact.lvl +
        '</span>' +
        pips('pact', sc.pact.n, +P.pact || 0, 'Paktplatz Grad ' + sc.pact.lvl) +
        '</div>';
    /* Lean 27.12.: Weg zum Vorbereiten auf der Zauberseite (Wechsel nach der langen Rast) */
    if (!inFight(ch) && ['cle', 'dru', 'pal', 'ran', 'wiz'].some((k) => c.lv(k)))
      h += '<button class="btn sm ghost prepl" data-act="gostep" data-arg="4">Vorbereitete ändern</button>';
    h += '</div>';
  }
  const seen = new Set();
  const all = [];
  for (const info of sc.classes || []) {
    const t = sc.classes.length > 1 ? info.name : '';
    info.always.forEach((id) => {
      if (!seen.has(id)) {
        seen.add(id);
        all.push({ id, s: getSpell(id, S.hb), tag: (t ? t + ' · ' : '') + 'immer' });
      }
    });
    info.cantrips.concat(info.prepared).forEach((id) => {
      if (!seen.has(id)) {
        seen.add(id);
        all.push({ id, s: getSpell(id, S.hb), tag: t });
      }
    });
  }
  c.extraSpells.forEach((e) => {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      all.push({
        id: e.id,
        s: getSpell(e.id, S.hb),
        tag: e.src + ' · SG ' + e.dc,
        extra: true,
        slots: e.slots
      });
    }
  });
  for (let k = all.length - 1; k >= 0; k--) if (!all[k].s) all.splice(k, 1);
  all.sort((a, b) => a.s.lvl - b.s.lvl || cmpDe(a.s.name, b.s.name));
  let lv = -1;
  h +=
    '<div class="sheetfilter"><input type="search" id="sheetSpellQ" aria-label="Deine Zauber durchsuchen" placeholder="Name, Grad oder Bonusaktion …" autocomplete="off"><small id="sheetSpellCount" aria-live="polite"></small></div><div class="splist">';
  for (const x of all) {
    if (x.s.lvl !== lv) {
      lv = x.s.lvl;
      h += '<h4' + (lv ? ' data-g="' + lv + '">Grad ' + lv : '>Zaubertricks') + '</h4>';
    }
    h += castCard(x, c);
  }
  if (c.lv('wiz') && typeof spellBookOf === 'function') {
    const bk = [...spellBookOf(ch, c)]
      .filter((id) => !seen.has(id))
      .map((id) => getSpell(id, S.hb))
      .filter((x) => x && x.ritual)
      .sort((a, b) => a.lvl - b.lvl);
    if (bk.length) {
      h += '<h4>Rituale aus dem Zauberbuch</h4>';
      bk.forEach((s2) => {
        h += castCard({ id: s2.id, s: s2, tag: 'Zauberbuch · nur als Ritual', ritualOnly: true }, c);
      });
    }
  }
  if (!all.length)
    h +=
      '<p class="empty">Noch keine Zauber gewählt. <button class="link" data-act="gostep" data-arg="4">Zauber auswählen</button></p>';
  /* Lean 27.12.: «Wirken» würfelt den Angriff selbst; der freie Wurf steht am Listenende */
  return (
    h +
    '</div>' +
    (sc.has
      ? '<button class="btn sm ghost spatk" data-act="d20" data-kind="attack:spell" data-mod="' +
        esc(sc.atk) +
        '" data-label="Zauberangriff">Zauberangriff würfeln</button>'
      : '') +
    '</section>'
  );
}
/* ---------- Zauber wirken ---------- */
function slotLevels(c, s) {
  const sc = c.spell,
    P = c.char.play;
  if (!sc.has || !s.lvl) return [];
  const out = [];
  for (let g = s.lvl; g <= sc.slots.length; g++) if ((+P.slots[g] || 0) < sc.slots[g - 1]) out.push(g);
  return out;
}
function pactAvail(c, s) {
  const sc = c.spell,
    P = c.char.play;
  return sc.pact && s.lvl && s.lvl <= sc.pact.lvl && (+P.pact || 0) < sc.pact.n ? sc.pact.lvl : 0;
}
function spellCtx(c, id) {
  const ex = c.extraSpells.find((e) => e.id === id);
  const info = c.spell.byId && c.spell.byId[id];
  if (info) return { mod: info.mod, dc: info.dc, atk: info.atk, ability: info.ability, cls: info.id };
  if (ex) return { mod: c.mod[ex.ab], dc: ex.dc, atk: ex.atk, ability: ex.ab, cls: null, extra: true };
  return { mod: c.spell.mod || 0, dc: c.spell.dc, atk: c.spell.atk, ability: c.spell.ability, cls: null };
}
/* Nur die konkret zu diesem Zauber gehörenden Ressourcen zulassen. Gleichnamige Zauber sind nicht austauschbar. */
function freeSpellResources(c, s) {
  const special = { 'divine-smite': 'smite', 'find-steed': 'steed', 'hunters-mark': 'fe' };
  /* NT-55: «beliebig oft ohne Zauberplatz» (Anrufungen) – eine Nutzung, die nie verbraucht wird */
  const inf = c.atWill && c.atWill[s.id] ? [{ k: 'inf', n: c.atWill[s.id], max: 1, inf: true }] : [];
  return inf.concat(c.res.filter((r) => r.spellId === s.id || (special[s.id] && r.k === special[s.id])));
}
function freeRes(c, s) {
  const l = freeSpellResources(c, s),
    P = c.char.play;
  return l.find((r) => (+P.res[r.k] || 0) < r.max) || l[0] || null;
}
const HEAL_SPELLS = new Set([
  'cure-wounds',
  'healing-word',
  'mass-cure-wounds',
  'mass-healing-word',
  'prayer-of-healing',
  'heal',
  'regenerate',
  'aura-of-vitality'
]);
/* Strukturierte Schadenswerte für Zauber mit mehreren Schadensanteilen (statt Textauswertung) */
const SPELL_DMG = {
  'ice-storm': (L) => 2 + Math.max(0, L - 4) + 'W10+4W6',
  'flame-strike': (L) => 5 + Math.max(0, L - 5) + 'W6+' + (5 + Math.max(0, L - 5)) + 'W6',
  'meteor-swarm': () => '20W6+20W6',
  'ice-knife': () => '1W10',
  'summon-beast': (L) => '1W8+' + (4 + L),
  'summon-fey': (L) => '2W6+' + (3 + L),
  'summon-undead': (L) => '1W8+' + (3 + L),
  'summon-aberration': (L) => '1W8+' + (3 + L),
  'summon-construct': (L) => '1W8+' + (4 + L),
  'summon-elemental': (L) => '1W10+' + (4 + L),
  'summon-celestial': (L) => '2W6+' + (2 + L),
  'summon-fiend': (L) => '1W12+' + (3 + L)
};
function spellDice(s, lvl, c, abMod, opt) {
  if (SPELL_DMG[s.id]) return SPELL_DMG[s.id](lvl || s.lvl, c, abMod);
  if (s.id === 'shillelagh') return c.level >= 17 ? '2W6' : '1W' + (c.level >= 11 ? 12 : c.level >= 5 ? 10 : 8);
  if (s.id === 'true-strike') return c.level >= 5 ? (c.level >= 17 ? 3 : c.level >= 11 ? 2 : 1) + 'W6' : null;
  if (s.id === 'false-life') return '2W4' + sgn(4 + 5 * Math.max(0, lvl - 1));
  const e = typeof SPELL_DATA !== 'undefined' ? SPELL_DATA[s.id] : null;
  if (!e) return String(s.id).startsWith('hb:') ? spellDiceText(s, lvl, c, abMod, opt) : null;
  let n = e.n;
  if (e.up && lvl > s.lvl) n += e.up * (lvl - s.lvl);
  if (e.cant) n *= c.level >= 17 ? 4 : c.level >= 11 ? 3 : c.level >= 5 ? 2 : 1;
  const bonus = e.mod ? abMod : e.flat || 0;
  const healer =
    c.lv('cle') >= 3 && c.subOf('cle') === 'life' && s.lvl > 0 && HEAL_SPELLS.has(s.id) && !(opt && opt.noSlot)
      ? 2 + lvl
      : 0;
  return n + 'W' + e.s + (bonus + healer ? sgn(bonus + healer) : '');
}
const MIXED_SPELL_TYPES = {
  'ice-storm': ['Wucht', 'Kälte'],
  'flame-strike': ['Feuer', 'gleissend'],
  'meteor-swarm': ['Feuer', 'Wucht']
};
/* Nur noch für eigene Hausregel-Zauber: Würfel aus dem eigenen Beschreibungstext */
function spellDiceText(s, lvl, c, abMod, opt) {
  const m = /(\d+)W(\d+)(\s*\+\s*Zaubermod|\s*\+\s*(\d+))?/.exec(s.text);
  if (!m) return null;
  let n = +m[1];
  const d = +m[2];
  const up = /\+(\d+)W(\d+) pro höherem Grad/.exec(s.text);
  if (up && +up[2] === d && lvl > s.lvl) n += +up[1] * (lvl - s.lvl);
  if (s.lvl === 0 && /Skaliert|Steigt auf/.test(s.text))
    n *= c.level >= 17 ? 4 : c.level >= 11 ? 3 : c.level >= 5 ? 2 : 1;
  let bonus = 0;
  if (m[3] && /Zaubermod/.test(m[3])) bonus = abMod;
  else if (m[4]) bonus = +m[4];
  const healer =
    c.lv('cle') >= 3 && c.subOf('cle') === 'life' && s.lvl > 0 && HEAL_SPELLS.has(s.id) && !(opt && opt.noSlot)
      ? 2 + lvl
      : 0;
  return n + 'W' + d + (bonus + healer ? sgn(bonus + healer) : '');
}
function castCard(x, c) {
  const s = x.s,
    P = c.char.play,
    sc = c.spell;
  const isExtra = (!!x.extra && !x.slots) || !!x.ritualOnly;
  const lv = isExtra ? [] : slotLevels(c, s);
  const pa = isExtra ? 0 : pactAvail(c, s);
  const ctx = spellCtx(c, s.id);
  const preferPact = pa && (ctx.cls === 'wlk' || !lv.length);
  const fr = s.lvl > 0 ? freeRes(c, s) : null;
  const frLeft = fr ? fr.max - (+P.res[fr.k] || 0) : 0;
  let btns = '';
  if (x.ritualOnly)
    btns =
      '<button class="btn sm ghost" data-act="castSp" data-id="' +
      esc(s.id) +
      '" data-lvl="' +
      esc(s.lvl) +
      '" data-mode="ritual" title="Dauert 10 Minuten länger, verbraucht keinen Platz">Als Ritual wirken</button>';
  else if (s.lvl === 0)
    btns = '<button class="btn sm cast" data-act="castSp" data-id="' + esc(s.id) + '" data-lvl="0">Wirken</button>';
  else {
    if (fr && frLeft > 0)
      btns +=
        '<button class="btn sm cast" data-act="castSp" data-id="' +
        esc(s.id) +
        '" data-lvl="' +
        esc(s.lvl) +
        '" data-mode="free" data-res="' +
        esc(fr.k) +
        '">Gratis wirken</button>';
    if (preferPact)
      btns +=
        '<button class="btn sm ' +
        (fr && frLeft > 0 ? 'ghost ' : '') +
        'cast" data-act="castSp" data-id="' +
        esc(s.id) +
        '" data-lvl="' +
        esc(pa) +
        '" data-mode="pact">Wirken' +
        (pa > s.lvl ? ' · Grad ' + pa : '') +
        '</button>';
    else if (lv.length)
      btns +=
        '<button class="btn sm ' +
        (fr && frLeft > 0 ? 'ghost ' : '') +
        'cast" data-act="castSp" data-id="' +
        esc(s.id) +
        '" data-lvl="' +
        esc(lv[0]) +
        '">Wirken' +
        /* Lean 27.12.: der Grad steht schon in der Überschrift; genannt wird nur ein höherer Platz */
        (lv[0] > s.lvl ? ' · Grad ' + lv[0] : '') +
        '</button>';
    if (!btns && !isExtra) btns = '<span class="noslot">kein Platz frei</span>';
    if (s.ritual && !isExtra && sc.has)
      btns +=
        '<button class="btn sm ghost" data-act="castSp" data-id="' +
        esc(s.id) +
        '" data-lvl="' +
        esc(s.lvl) +
        '" data-mode="ritual" title="Dauert 10 Minuten länger, verbraucht keinen Platz">Ritual</button>';
  }
  const abMod = ctx.mod;
  const dice = spellDice(s, s.lvl, c, abMod);
  const upOpts = (preferPact ? lv : lv.slice(1))
    .map((g) => ['slot', g])
    .concat(pa && !preferPact ? [['pact', pa]] : []);
  const isConc = P.conc && P.conc.id === s.id;
  return (
    '<details class="spell' +
    (isConc ? ' concon' : '') +
    '" data-sheet-spell="' +
    esc(
      s.name +
        ' ' +
        (s.en || '') +
        ' ' +
        (s.lvl ? 'Grad ' + s.lvl : 'Zaubertrick') +
        ' ' +
        s.time +
        (s.conc ? ' Konzentration' : '')
    ) +
    '"><summary><span class="sn"><b>' +
    esc(s.name) +
    '</b>' +
    (s.conc ? '<i title="Konzentration">K</i>' : '') +
    (s.ritual ? '<i title="Ritual">R</i>' : '') +
    (s.matCost ? '<i class="gm" title="' + esc(s.mat) + '">GM</i>' : '') +
    (x.tag ? '<em>' + esc(x.tag) + '</em>' : '') +
    (isConc ? '<em class="cc">aktiv</em>' : '') +
    '</span><small>' +
    esc(s.time) +
    ' · ' +
    esc(s.range) +
    '</small><span class="castbtns">' +
    btns +
    '</span></summary>' +
    '<div class="sbody">' +
    spellBodyHtml(s) +
    (upOpts.length
      ? '<div class="chips upc"><span>Anders wirken:</span>' +
        upOpts
          .map(
            ([m, g]) =>
              '<button class="btn sm ghost" data-act="castSp" data-id="' +
              esc(s.id) +
              '" data-lvl="' +
              esc(g) +
              '"' +
              (m === 'pact' ? ' data-mode="pact"' : '') +
              '>' +
              (m === 'pact' ? 'Paktplatz (Grad ' + g + ')' : 'Grad ' + g) +
              (spellDice(s, g, c, abMod) && spellDice(s, g, c, abMod) !== dice
                ? ' · ' + spellDice(s, g, c, abMod)
                : '') +
              '</button>'
          )
          .join('') +
        '</div>'
      : '') +
    (s.id === 'conjure-elemental' && isConc ? elementalCard(P.conc) : '') +
    (s.id === 'flaming-sphere' && isConc ? sphereCard(P.conc) : '') +
    (isConc && (ONGOING_AREA[s.id] || s.id === 'aura-of-vitality') ? ongoingCard(c.char, s) : '') +
    (dice
      ? '<div class="chips"><button class="btn sm ghost" data-act="dmg" data-expr="' +
        esc(dice) +
        '" data-label="' +
        esc(s.name) +
        '">Nur würfeln: ' +
        esc(dice) +
        '</button></div>'
      : '') +
    (String(s.text || '').length > 240
      ? '<button type="button" class="link dclose" data-act="dClose">▲ zuklappen</button>'
      : '') +
    '</div></details>'
  );
}
const NO_ROLL = new Set([
  'shield',
  'conjure-minor-elementals',
  'bless',
  'bane',
  'guidance',
  'resistance',
  'blade-ward',
  'hex',
  'hunters-mark',
  'divine-favor',
  'crusaders-mantle',
  'elemental-weapon',
  'alter-self',
  'enlarge-reduce',
  'ray-of-enfeeblement',
  'bestow-curse',
  'contact-other-plane',
  'dream',
  'shillelagh',
  'symbol',
  'glyph-of-warding',
  'forbiddance',
  'geas',
  'faithful-hound',
  'giant-insect',
  'armor-of-agathys',
  'magic-weapon',
  'heroism'
]);
const MARK_HOURS = {
  hex: (L) => (L >= 5 ? 24 : L >= 3 ? 8 : L >= 2 ? 4 : 1),
  'hunters-mark': (L) => (L >= 5 ? 24 : L >= 3 ? 8 : 1)
};
function castSpell(ch, id, lvl, mode, resKey, noAsk) {
  const c = derive(ch, S.hb);
  const P = ch.play;
  const s = getSpell(id, S.hb);
  if (!s) return;
  if (ch !== cur() || !spellGate(ch, c, s, lvl, mode)) return;
  if (specialSpellLive() || outgoingResolutionOpen()) {
    bannerToast('Offene Zauberwirkung', 'Schliesse die aktuelle Auswertung zuerst ab.');
    return;
  }
  if (S.sa) saStale();
  if (S.dp) {
    const owner = S.dp.cid ? S.chars[S.dp.cid] : ch;
    if (!owner) S.dp = null;
    else damagePendingOK(S.dp, owner);
  }
  if ((S.sa || S.dp) && id !== 'shield') {
    pushLog({ label: s.name, total: '✗', detail: 'Laufenden Angriffs-/Schadensdialog zuerst abschliessen.' });
    return;
  }
  /* NT-53 (Nutzertest 24.12.): ohne gewähltes Ziel wirkte die Markierung auf jeden Gegner – zuerst fragen, erst danach bezahlen */
  if (
    MARK_HOURS[id] &&
    !noAsk &&
    !S.tgt &&
    onlineFight() &&
    dmgTgtAsk(s.name, (k) => {
      if (k) S.tgt = k;
      castSpell(ch, id, lvl, mode, resKey, true);
    })
  )
    return;
  if (id === 'true-strike' && !c.attacks.some((x) => x.idx !== undefined && x.prof && !x.ws)) {
    bannerToast('Treffsicherheit', 'Keine geeignete Waffe mit Übung.');
    return;
  }
  let used = '';
  let slotUsed = false;
  if (s.lvl > 0 && mode === 'free') {
    const r = freeSpellResources(c, s).find((x) => x.k === resKey);
    if (!r || (+P.res[r.k] || 0) >= r.max) {
      pushLog({ label: s.name, total: '✗', detail: 'Keine passende freie Nutzung verfügbar' });
      return;
    }
    if (!r.inf) P.res[r.k] = (+P.res[r.k] || 0) + 1;
    used = 'gratis (' + r.n + ')';
  } else if (s.lvl > 0 && mode !== 'ritual') {
    if (mode === 'pact') {
      if ((+P.pact || 0) >= c.spell.pact.n) {
        pushLog({ label: s.name, total: '✗', detail: 'Kein Paktplatz frei' });
        return;
      }
      P.pact = (+P.pact || 0) + 1;
      lvl = c.spell.pact.lvl;
      used = 'Paktplatz Grad ' + lvl;
      slotUsed = true;
    } else {
      if ((+P.slots[lvl] || 0) >= (c.spell.slots[lvl - 1] || 0)) {
        pushLog({ label: s.name, total: '✗', detail: 'Kein Platz von Grad ' + lvl + ' frei' });
        return;
      }
      P.slots[lvl] = (+P.slots[lvl] || 0) + 1;
      used = 'Platz Grad ' + lvl;
      slotUsed = true;
    }
  } else if (mode === 'ritual') used = 'als Ritual';
  if (mode !== 'ritual' && typeof tCountSpell === 'function') tCountSpell(ch, s, lvl, slotUsed);
  let concNote = '';
  if (s.conc) {
    if (P.conc) {
      concNote = ' · Konzentration auf ' + P.conc.name + ' endet';
      endConc(P);
    }
    P.conc = { id, name: s.name };
    const rounds = durRounds(s.dur);
    if (Number.isSafeInteger(rounds) && rounds > 0) P.conc.left = rounds;
  }
  /* NT-54 (Nutzertest 24.12.): Verhexen und Mal des Jägers halten mit höherem Platz länger (SRD «Using a Higher-Level Spell Slot») */
  const hours = MARK_HOURS[id]?.(lvl || s.lvl);
  if (hours && P.conc) P.conc.left = 600 * hours;
  if (typeof effAddFromSpell === 'function') effAddFromSpell(ch, s);
  P.fx = P.fx || {};
  if (FX_SPELL[id]) fxSet(P, FX_SPELL[id], true, s.conc ? id : null);
  if (hours) P.fxDur[FX_SPELL[id]] = 600 * hours;
  if (FOLLOW[id]) {
    P.fx['fo_' + id + '_L'] = lvl || s.lvl;
    if (s.conc && P.conc) {
      const fc = spellCtx(c, id);
      P.conc.follow = { id, grade: lvl || s.lvl, mod: fc.mod, atk: fc.atk, dc: fc.dc };
    }
  }
  if (id === 'heat-metal' && P.conc)
    P.conc.heatTarget = { tgt: S.tgt || '', camp: S.camp, fightId: S.combat?.active ? S.combat.id : null };
  if (id === 'witch-bolt' && P.conc) {
    P.conc.bolt = { tgt: S.tgt || '', camp: S.camp, fightId: S.combat?.active ? S.combat.id : null };
    turnSt(ch).witchCast = true;
  }
  if (RIDERS[FX_SPELL[id]]) P.fx[FX_SPELL[id] + '_L'] = lvl || s.lvl;
  if (typeof acFxCast === 'function') acFxCast(ch, s);
  /* PO 25.12.: Magierrüstung stellt die RK beim Wirken selbst um (nur ohne Rüstung; auf Mitspieler gewirkt schalten diese sie
     selbst ein). Sie hält 8 Stunden und endet deshalb mit der langen Rast. */
  if (
    id === 'mage-armor' &&
    !ch.mageArmor &&
    c.armorType === 'none' &&
    !/^p:/.test(S.tgt && S.tgt !== 'p:' + UID ? S.tgt : '')
  ) {
    ch.mageArmor = true;
    P.mageCast = true;
    bannerToast('Magierrüstung', 'Deine RK ist jetzt ' + derive(ch, S.hb).ac + '.');
  }
  if (id === 'shield') {
    commit();
    pushLog({
      label: s.name,
      total: '+5 RK',
      detail:
        (used ? used + ' verbraucht · ' : '') +
        'RK +5 bis zum Beginn deines nächsten Zuges, auch gegen den auslösenden Angriff. Magisches Geschoss trifft dich nicht.',
      share: true
    });
    return;
  }
  if (id === 'hunters-mark') P.fx.hmTgt = S.tgt || null;
  if (id === 'hex') P.fx.hexTgt = S.tgt || null;
  if (id === 'produce-flame') {
    fxSet(P, 'flame', true);
    pushLog({
      label: s.name,
      total: '✦',
      detail:
        'Eine Flamme in deiner Hand (10 Minuten). Werfen: „Flamme werfen“ in der Zugleiste (Magieaktion, Zauberangriff).',
      share: true
    });
    commit();
    return;
  }
  if (id === 'true-strike') {
    const ctxT = spellCtx(c, id);
    commitChar(ch);
    const o = (S.tsPend = {
      ...resolutionRef(ch),
      ab: ctxT.ability,
      mod: ctxT.mod,
      weapons: c.attacks
        .map((x, i) => (x.idx !== undefined && x.prof && !x.ws ? { i, ref: ch.weapons[x.idx], idx: x.idx } : null))
        .filter(Boolean)
    });
    orbPrompt(
      '<div class="pr resolution-card ws-card"><b>Treffsicherheit: Waffe wählen</b><p>Angriff und Schaden mit ' +
        AB_K[ctxT.ability] +
        ' ' +
        sgn(ctxT.mod) +
        '. Schaden darf gleissend sein (SL).' +
        (c.level >= 5 ? ' Zusätzlicher gleissender Schaden: ' + spellDice(s, 0, c, ctxT.mod) + '.' : '') +
        '</p><div class="chips">' +
        o.weapons
          .map(
            (w) =>
              '<button class="btn" data-act="tsGo" data-arg="' + w.i + '">' + esc(c.attacks[w.i].name) + '</button>'
          )
          .join('') +
        '<button class="btn ghost" data-act="tsGo" data-arg="x">Abbrechen (Aktion verbraucht)</button></div></div>',
      { noRoll: true }
    );
    resolutionStamp(o, 'tsGo');
    return;
  }
  const ctxS = spellCtx(c, id);
  const abMod = ctxS.mod;
  ongoingSnapshot(ch, s, lvl || s.lvl, ctxS);
  if (id === 'aura-of-vitality') {
    commit();
    return auraPulse(ch);
  }
  if (id === 'flame-blade' || id === 'spirit-guardians') {
    commit();
    pushLog({
      label: s.name,
      total: '✦',
      detail:
        used +
        ' · Wirkung aktiv. ' +
        (id === 'flame-blade' ? 'Angriff als separate Magieaktion.' : 'Schaden nur bei bestätigtem Auslöser.'),
      cid: ch.id,
      share: true
    });
    return;
  }
  /* NT-77 (Nutzertest 25.12., SRD «Empowered Evocation»): INT-Mod auf einen Schadenswurf der Magier-Hervorrufung */
  const evo =
    s.school === 'evo' && ctxS.cls === 'wiz' && c.lv('wiz') >= 10 && c.subOf('wiz') === 'evoker' ? c.mod.int : 0;
  const evoAdd = (x) => (evo > 0 && x ? x + '+' + evo : x);
  const dice = spellDice(s, lvl || s.lvl, c, abMod, { noSlot: s.lvl > 0 && !slotUsed });
  const label = s.name + (s.lvl && lvl > s.lvl ? ' (Grad ' + lvl + ')' : '');
  if (id === 'chromatic-orb') {
    commit();
    return chromaticOrb(
      ch,
      lvl || 1,
      used,
      concNote + (evo > 0 ? ' · Ermächtigte Hervorrufung: +' + evo + ' auf einen Schadenswurf' : '')
    );
  }
  if (id === 'prismatic-spray' || id === 'power-word-kill' || id === 'toll-the-dead') {
    commit();
    return specialSpellStart(ch, id, ctxS.dc, used);
  }
  if (id === 'flaming-sphere') {
    P.conc.sphereGrade = lvl || s.lvl;
    P.conc.sphereDC = ctxS.dc;
    commit();
    pushLog({
      label,
      total: '✦',
      detail:
        used +
        ' · Feuerkugel erscheint in freiem Feld. Noch kein Schaden. Bewegung und Auslöser in der Zauberkarte verwalten.' +
        concNote,
      share: true
    });
    return;
  }
  if (id === 'conjure-elemental') {
    P.conc.elementalGrade = lvl;
    P.conc.elementalDC = ctxS.dc;
    commit();
    pushLog({
      label,
      total: '✦',
      detail:
        used +
        ' · Geist erscheint; noch kein Schaden. Element wählen und Auslöser in der Zauberkarte auswerten. ' +
        concNote,
      share: true
    });
    return;
  }
  const scd = typeof SPELL_COND !== 'undefined' && SPELL_COND[id];
  const scAb =
    scd &&
    (((typeof SPELL_DATA !== 'undefined' && SPELL_DATA[id]) || {}).save
      ? AB_K[SPELL_DATA[id].save]
      : (/(STÄ|GES|KON|INT|WEI|CHA)-Rettungswurf/.exec(s.text) || [])[1]);
  if (scAb && typeof saveCond === 'function') {
    commit();
    return saveCond({
      label,
      ab: scAb,
      dc: ctxS.dc,
      conds: scd[0],
      fx: typeof scd[1] === 'function' ? scd[1](lvl || s.lvl) : scd[1],
      spell: id,
      areaMax: condSpellLimit(id, lvl || s.lvl),
      tail: [
        used ? used + ' verbraucht' : '',
        concNote.replace(/^ · /, ''),
        s.matUsed ? 'Material verbraucht: ' + s.mat : ''
      ]
        .filter(Boolean)
        .join(' · ')
    });
  }
  if (NO_ROLL.has(id) || id.startsWith('summon-')) {
    const svN = /(STÄ|GES|KON|INT|WEI|CHA)-Rettungswurf/.exec(s.text);
    pushLog({
      label,
      total: '✦',
      detail:
        (used ? used + ' verbraucht' : s.lvl ? 'gewirkt' : 'Zaubertrick') +
        concNote +
        (svN ? ' · ' + svN[1] + '-Rettungswurf gegen SG ' + spellCtx(c, id).dc : '') +
        (s.matUsed ? ' · Material verbraucht: ' + s.mat : ''),
      share: true
    });
    commit();
    return;
  }
  const L2 = lvl || s.lvl;
  let tailX =
    (used ? used + ' verbraucht' : s.lvl ? '' : 'Zaubertrick') +
    concNote +
    (s.matUsed ? ' · Material verbraucht: ' + s.mat : '');
  if (id === 'magic-missile') {
    const n = 3 + Math.max(0, L2 - 1);
    if (evo > 0) tailX += ' · Ermächtigte Hervorrufung: +' + evo + ' auf ein Geschoss';
    commit();
    if (!missileAsk(ch, n, s.name, tailX)) missileRoll(n, s.name, tailX);
    return;
  }
  const sdat = (typeof SPELL_DATA !== 'undefined' && SPELL_DATA[id]) || null;
  if ((sdat ? !!sdat.atk : /Zauberangriff/.test(s.text)) && id !== 'true-strike') {
    let count = 1,
      expr = (spellDice(s, L2, c, abMod) || '').replace('−', '-'),
      note = '';
    if (evo > 0 && id !== 'scorching-ray') {
      expr = evoAdd(expr);
      note = 'Ermächtigte Hervorrufung +' + evo;
    } else if (evo > 0) note = 'Ermächtigte Hervorrufung: +' + evo + ' auf einen der Strahlen';
    if (id === 'eldritch-blast') {
      count = c.level >= 17 ? 4 : c.level >= 11 ? 3 : c.level >= 5 ? 2 : 1;
      const ag = (ch.invocations || []).includes('agonizing') ? c.mod.cha : 0;
      expr = '1W10' + (ag ? (ag > 0 ? '+' : '-') + Math.abs(ag) : '');
      if (ag) note = 'Quälender Strahl ' + sgn(ag);
    }
    if (id === 'scorching-ray') {
      count = 3 + Math.max(0, L2 - 2);
      expr = '2W6';
    }
    if (id === 'spiritual-weapon')
      expr = 1 + Math.max(0, L2 - 2) + 'W8' + (abMod ? (abMod > 0 ? '+' : '-') + Math.abs(abMod) : '');
    commit();
    if (id === 'ice-knife') S.iceKnife = { expr: 2 + Math.max(0, L2 - 1) + 'W6', dc: ctxS.dc, tgt: S.tgt || '' };
    return spellAttack(ch, s, count, expr, tailX, note, ctxS.atk);
  }
  const sv = sdat && sdat.save ? [0, AB_K[sdat.save]] : /(STÄ|GES|KON|INT|WEI|CHA)-Rettungswurf/.exec(s.text);
  const saveNote = sv
    ? ' · Ziele: ' +
      sv[1] +
      '-Rettungswurf gegen SG ' +
      ctxS.dc +
      (sdat && sdat.half ? ', bei Erfolg halber Schaden' : '') +
      (sdat && sdat.type ? ' · ' + sdat.type : '') +
      ' · Rettungswurf und Anwendung: Spielleitung'
    : '';

  const tail =
    (used ? used + ' verbraucht' : 'Zaubertrick') +
    concNote +
    saveNote +
    (s.matUsed ? ' · Material verbraucht: ' + s.mat : '');
  if (id === 'spare-the-dying') {
    pushLog({ label, total: '✦', detail: 'Eine Kreatur mit 0 TP wird stabil · ' + tail, cid: ch.id, share: true });
    commit();
    return stabAsk(ch, s.name);
  }
  /* MA68-15: Heilung (Heal) – feste 70 TP, +10 je Grad über 6, Jünger des Lebens dazu; beendet blind, taub, vergiftet */
  if (id === 'heal') {
    const life = c.lv('cle') >= 3 && c.subOf('cle') === 'life' && slotUsed ? 2 + L2 : 0;
    const amt = 70 + 10 * Math.max(0, L2 - 6) + life;
    pushLog({
      label,
      total: amt,
      detail:
        amt +
        ' TP Heilung' +
        (life ? ' (inkl. Jünger des Lebens +' + life + ')' : '') +
        ' · beendet beim Ziel blind, taub und vergiftet · ' +
        tail,
      share: true
    });
    commit();
    return healPrompt(ch, amt, s.name, false, { cures: ['blinded', 'deafened', 'poisoned'] });
  }
  if (id === 'mass-heal' || id === 'power-word-heal') {
    commit();
    return id === 'mass-heal'
      ? healPrompt(ch, 700, s.name, true, { pool: true, cures: ['blinded', 'deafened', 'poisoned'] })
      : healPrompt(ch, 1, s.name, false, {
          full: true,
          cures: ['charmed', 'frightened', 'paralyzed', 'poisoned', 'stunned']
        });
  }
  /* Beistand: TP-Maximum und aktuelle TP +5 je Grad über 1, bis zu drei Ziele, 8 Stunden */
  if (id === 'aid') {
    const n = 5 * Math.max(1, L2 - 1);
    pushLog({ label, total: '+' + n, detail: 'TP-Maximum und aktuelle TP +' + n + ' · ' + tail, share: true });
    commit();
    return healPrompt(ch, n, s.name, 3);
  }
  /* MA68-16: Falsches Leben – temporäre TP (2W4 + 4, +5 je höherem Grad), ersetzen nur geringere temporäre TP */
  if (id === 'false-life') {
    const r =
      resKey === 'inf'
        ? { total: 12, detail: '2W4+4, Würfel zählen als Maximum' }
        : rollExpr('2W4+' + (4 + 5 * Math.max(0, L2 - 1)));
    const old = +P.temp || 0;
    if (r.total > old) P.temp = r.total;
    pushLog({
      label,
      groups: r.groups,
      total: r.total,
      detail:
        r.detail +
        ' · ' +
        (r.total > old
          ? 'temporäre TP jetzt ' + r.total
          : 'du behältst deine ' + old + ' temporären TP (temporäre TP addieren sich nicht)') +
        ' · ' +
        tail,
      sides: 4,
      nat: r.total,
      share: true
    });
    commit();
    return;
  }
  if (id === 'heat-metal') {
    commit();
    return heatMetalDamage(ch, dice, s.name);
  }
  if (dice && sv && !HEAL_SPELLS.has(id) && typeof saveDmg === 'function') {
    commit();
    return saveDmg({
      label,
      expr: evoAdd(dice),
      flat: Math.max(0, evo),
      ab: sv[1],
      dc: ctxS.dc,
      half: sdat ? !!sdat.half : /Hälfte|halbe[nr]? Schaden/.test(s.text),
      type: (sdat && sdat.type) || '',
      types: MIXED_SPELL_TYPES[id],
      areaMax: id === 'chain-lightning' ? 4 + Math.max(0, L2 - 6) : SAVE_AREA_LIMIT[id],
      concRef: s.conc ? P.conc : null,
      ongoingId: ONGOING_AREA[id]?.once ? id : null,
      failConds: SPELL_FAIL_EFFECT[id]?.conds,
      failEffect: id,
      tail:
        (used ? used + ' verbraucht' : s.lvl ? '' : 'Zaubertrick') +
        concNote +
        (evo > 0 ? ' · Ermächtigte Hervorrufung +' + evo : '') +
        (s.matUsed ? ' · Material verbraucht: ' + s.mat : '')
    });
  }
  if (dice) {
    const r = rollExpr(dice);
    const mm = /W(\d+)/.exec(dice);
    const g = /\[([\d,]+)\]/.exec(r.detail);
    pushLog({
      label,
      groups: r.groups,
      total: r.total,
      detail: r.detail + ' · ' + tail,
      sides: mm ? +mm[1] : 0,
      nat: g ? g[1].split(',').reduce((a, b) => a + +b, 0) : r.total
    });
    if (HEAL_SPELLS.has(id)) {
      commit();
      return healPrompt(ch, r.total, s.name, id === 'prayer-of-healing' ? 5 : /mass/.test(id) ? 6 : false, {
        prayer: id === 'prayer-of-healing'
      });
    }
  } else pushLog({ label, total: '✦', detail: tail, share: true });
  commit();
}
/* Chromatische Kugel: Schritt für Schritt, Sprünge löst der Spieler aus */
/* Abfrage am unteren Rand (nur eine zugleich). Eingehende Abfragen (Treffer, Rettungswurf-Anforderung) warten, solange etwas offen ist;
   verdrängt eine eigene Aktion eine offene eingehende Abfrage, kommt diese danach wieder. */
function orbPrompt(html, options = {}) {
  orbPrompt.rev = (orbPrompt.rev || 0) + 1;
  const p = $('#prompt');
  if (!html) {
    /* Audit 27.12.: Ein Gegenschlag (Schmerzensecho, Frostrune, Aufflammende Rune …) schloss die offene Schadensfrage, und der
       Held verlor keine TP. Sie kommt jetzt zurück, sobald der Dialog frei ist. */
    if (S.hitPend && !p.hidden) {
      S.hitQ = [S.hitPend].concat(S.hitQ || []);
      S.hitPend = null;
    }
    if (openLive.size) setTimeout(openTrack, 0); /* abgeschlossene Auswertung nicht nach Neuladen zurückholen */
    p.hidden = true;
    p.innerHTML = '';
    clearTimeout(orbPrompt.idle);
    orbPrompt.idle = setTimeout(promptIdle, 300);
    return;
  }
  if (!p.hidden) {
    if (S.hitPend && html.indexOf('data-act="hitApply"') < 0) {
      S.hitQ = [S.hitPend].concat(S.hitQ || []);
      S.hitPend = null;
    }
    if (S.reqPend && html.indexOf('data-act="reqRoll"') < 0) S.reqPend = null;
  }
  if (p.hidden) {
    const e = S.log[0];
    orbPrompt.roll = e && e.sides && !e.preview && Date.now() - e.t < 4000 ? e : null;
  }
  if (options.noRoll) orbPrompt.roll = null;
  const r = orbPrompt.roll;
  /* NT-88 (Nutzertest 25.12.): ein neues langes Fenster begann dort, wohin im vorherigen geblättert war (oft ganz unten) */
  const ttl = (/<b[^>]*>(.*?)<\/b>/.exec(html) || [])[1] || '',
    fresh = p.hidden || ttl !== orbPrompt.ttl;
  orbPrompt.ttl = ttl;
  /* Steht Wurf und Ergebnis schon in der Rückfrage, zeigt der Streifen nur noch die Würfeldetails (eine Zeile statt Doppelung) */
  const ptxt = r
    ? html
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .toLowerCase()
    : '';
  const dup =
    r && ptxt.includes(String(r.total).toLowerCase()) && ptxt.includes(String(r.label).toLowerCase().slice(0, 14));
  p.innerHTML =
    (r
      ? dup
        ? '<div class="prroll mini" data-act="histOpen" title="Würfelverlauf öffnen"><small>' +
          esc(r.detail || '') +
          '</small><i>Verlauf ›</i></div>'
        : '<div class="prroll" data-act="histOpen" title="Würfelverlauf öffnen"><span>' +
          esc(r.label) +
          '</span><b' +
          (r.crit ? ' class="crit"' : r.fumble ? ' class="fum"' : '') +
          '>' +
          esc(String(r.total)) +
          '</b><small>' +
          esc(r.detail || '') +
          '</small></div>'
      : '') + html;
  p.hidden = false;
  if (fresh) p.scrollTop = 0;
}
/* Eine begonnene Handlung bleibt an den ursprünglichen Helden gebunden. */
function pendingOwnerOK(p, label) {
  if (!p) return false;
  if (!p.cid || p.cid === cur()?.id) return true;
  const owner = S.chars[p.cid];
  if (!owner) {
    orbPrompt('');
    bannerToast(label + ' abgebrochen', 'Der ursprüngliche Held ist nicht mehr vorhanden.');
  } else
    bannerToast(label + ': Held gewechselt', 'Wechsle zu ' + owner.name + ' zurück, um diese Handlung abzuschliessen.');
  return false;
}
const promptOpen = () => {
  const p = $('#prompt');
  return !!(p && !p.hidden);
};
let resolutionSeq = 0;
function resolutionRef(ch) {
  return {
    tx: ++resolutionSeq,
    cid: ch?.id,
    camp: S.camp,
    fightId: S.combat?.active ? S.combat.id : null,
    turnRef: ch ? turnSt(ch) : null,
    turnKey: ch ? turnKeyNow(ch) : null
  };
}
/* NT-38 (Nutzertest 24.12., wie GK05-T08): Ist die Handlung schon bezahlt (Zauberplatz weg, Wurf offen), darf sie nach einem
   Weiterschalten noch abgeschlossen werden – bis der eigene nächste Zug beginnt. Vorher war der Zauber ohne Meldung verloren. */
function resolutionTurnOK(o, ch) {
  if (o.turnRef !== turnSt(ch)) return false;
  return o.turnKey === turnKeyNow(ch) || (o.late === true && onlineFight() && S.combat.turn !== 'p:' + UID);
}
function resolutionCurrent(o) {
  const ch = o?.cid ? S.chars[o.cid] : null;
  return (
    !!o &&
    (!o.cid || !!ch) &&
    o.camp === S.camp &&
    o.fightId === (S.combat?.active ? S.combat.id : null) &&
    (!ch ||
      ((o.weaponDamage === true ? o.owner === ch && !!ch.play.localFight === o.localFight : resolutionTurnOK(o, ch)) &&
        (!o.concRef || ch.play.conc === o.concRef)))
  );
}
function resolutionStamp(o, act) {
  if (/^(svRes|tgtAsk)$/.test(act)) openNote(o.label || o.title, o.cid);
  document.querySelectorAll('#prompt [data-act="' + act + '"]').forEach((b) => (b.dataset.resolve = String(o.tx)));
}
function resolutionVisible(o, act) {
  return (
    !!o && promptOpen() && !!document.querySelector('#prompt [data-act="' + act + '"][data-resolve="' + o.tx + '"]')
  );
}
function resolutionButtonOK(t, o, act) {
  return (
    !t ||
    (t.dataset?.resolve === String(o.tx) && t.dataset?.act === act && document.getElementById('prompt').contains(t))
  );
}
function resolutionDiscard(key, act) {
  const o = S[key];
  if (resolutionVisible(o, act)) orbPrompt('');
  S[key] = null;
}
function resolutionLive(key, act) {
  const o = S[key];
  if (!o) return false;
  if (!resolutionCurrent(o) || !resolutionVisible(o, act)) {
    resolutionDiscard(key, act);
    return false;
  }
  return true;
}
function outgoingResolutionOpen() {
  return (
    resolutionLive('hxGuardPend', 'hxGuardGo') ||
    resolutionLive('hxShieldPend', 'hxShieldGo') ||
    resolutionLive('hxSpreadPend', 'hxSpreadGo') ||
    resolutionLive('bwFlowPend', 'bwFlowGo') ||
    resolutionLive('hxCellPend', 'hxCellGo') ||
    resolutionLive('wsPend', 'wsGo') ||
    resolutionLive('wsRecoverPend', 'wsRecoverGo') ||
    resolutionLive('tsPend', 'tsGo') ||
    resolutionLive('distPend', 'atkDist') ||
    resolutionLive('readyCtx', 'readyGo') ||
    resolutionLive('arcanePend', 'arcaneGo') ||
    resolutionLive('sv', 'svRes') ||
    resolutionLive('tgtAsk', 'tgtAsk') ||
    resolutionLive('applyPend', 'applyDmg') ||
    resolutionLive('healPend', 'healGo') ||
    resolutionLive('sc', 'scRes') ||
    resolutionLive('lohPend', 'tLoh') ||
    resolutionLive('vampPend', 'vampHeal') ||
    orbLive()
  );
}
/* Nutzertest 15.12. (Neuladen mitten im Ablauf): Platz und Aktion sind beim Wirken/Angreifen schon verbraucht. Eine offene
   Zielwahl der Heilung und die Schadensauswertung eines Angriffs überstehen deshalb ein Neuladen im selben Tab
   (sessionStorage, 10 Minuten, nur derselbe Raum, Held und Kampf). Kein neues Speicherformat. */
const OPEN_BOOT = Date.now() + '-' + Math.random();
const openLive = new Set();
function openSave(kind, data) {
  try {
    sessionStorage.setItem(
      'hb_open_' + kind,
      JSON.stringify({ boot: OPEN_BOOT, t: Date.now(), camp: S.camp || '', data }, (k, v) =>
        k === 'owner' || k === 'turnRef' || k === 'concRef' ? undefined : v
      )
    );
    openLive.add(kind);
  } catch (e) {}
}
function openDrop(kind) {
  openLive.delete(kind);
  try {
    sessionStorage.removeItem('hb_open_' + kind);
  } catch (e) {}
}
/* Generalprobe 27.12.: Ein offener Angriffszauber (Strahl, Geschosse, Rettungswurf) kommt nach dem Neuladen nicht wieder, Platz und
   Aktion waren aber weg, ohne Hinweis. Gemerkt wird nur der Name, die Auswertung selbst wird nicht nachgebaut. */
function openNote(name, cid) {
  if (cid && name) openSave('note', { cid, name: String(name), combatId: S.combat?.active ? S.combat.id : null });
}
function healSnap(h) {
  return {
    cid: h.cid,
    amount: h.pool !== null ? h.pool : h.amount,
    name: h.name,
    multi: h.multi,
    prayer: h.prayer,
    allowSelf: h.allowSelf,
    pool: h.pool !== null,
    full: h.full,
    toHalf: h.toHalf,
    cures: h.cures,
    conc: !!h.concRef,
    done: h.done,
    combatId: h.combatId
  };
}
/* nach jedem Neuzeichnen: erledigte Abläufe vergessen, Fortschritt der Heilung (erledigte Ziele, Pool) nachführen */
function openTrack() {
  if (openLive.has('heal')) {
    if (!S.healPend) openDrop('heal');
    else openSave('heal', healSnap(S.healPend));
  }
  if (openLive.has('dp') && !S.dp) openDrop('dp');
  if (openLive.has('note') && !S.sa && !S.sv && !S.orb && !S.tgtAsk) openDrop('note');
}
function openResume(n = 0) {
  for (const kind of ['dp', 'heal', 'note']) {
    let r = null;
    try {
      r = JSON.parse(sessionStorage.getItem('hb_open_' + kind) || 'null');
    } catch (e) {}
    if (!nvPlain(r) || r.boot === OPEN_BOOT) continue;
    const d = r.data;
    const ch = nvPlain(d) && typeof d.cid === 'string' && nvOwn(S.chars, d.cid) ? S.chars[d.cid] : null;
    const fight = S.combat?.active ? S.combat.id : null;
    /* Raum und Kampf kommen erst über das Netz – kurz warten */
    if (ch && r.camp && (!DB || !S.meta || (d.combatId && fight !== d.combatId)) && n < 24)
      return setTimeout(() => openResume(n + 1), 500);
    openDrop(kind);
    if (!ch || ch !== cur() || !(Date.now() - r.t < 600000) || r.camp !== (S.camp || '')) continue;
    if ((d.combatId || null) !== fight) continue;
    if (kind === 'note') {
      const was = '«' + d.name + '» wurde durch das Neuladen abgebrochen';
      pushLog({
        label: was,
        total: '↻',
        detail:
          'Führe es nochmals aus. Den verbrauchten Zauberplatz oder Punkt gibst du mit einem Tipp auf den Punkt zurück.',
        quiet: true
      });
      bannerToast(was, 'Nochmals ausführen, verbrauchten Zauberplatz mit einem Tipp auf den Punkt zurückgeben.');
      return;
    }
    if (promptOpen() || outgoingResolutionOpen() || S.dp) continue;
    try {
      if (kind === 'heal') {
        if (d.conc && !ch.play.conc) continue;
        healPrompt(ch, d.amount, d.name, d.multi, {
          allowSelf: d.allowSelf,
          prayer: d.prayer,
          pool: d.pool,
          full: d.full,
          cures: d.cures,
          concRef: d.conc ? ch.play.conc : null,
          done: d.done /* GT-06: schon geheilte Ziele gleich mitgeben, damit auch das erste Speichern sie enthält */
        });
      } else {
        const x = Object.assign(d, { owner: ch, turnRef: turnSt(ch), promptRev: orbPrompt.rev || 0 });
        delete x.ui;
        if (x.turnKey !== turnKeyNow(ch)) x.leftTurn = true;
        S.dp = x;
        renderDmgPrompt();
        if (S.dp !== x) continue;
      }
      bannerToast('Fortgesetzt', 'Die offene Auswertung von vor dem Neuladen ist wieder da.');
    } catch (e) {}
    return;
  }
}
function promptIdle() {
  if (promptOpen() || dpAwaiting()) return;
  if (typeof hitFlush === 'function') hitFlush();
  if (!promptOpen() && typeof reqCheck === 'function') reqCheck();
  if (!promptOpen() && typeof dmgReqFlush === 'function') dmgReqFlush();
}
/* Chromatische Kugel: Wahl der Schadensart, einmalige Ziele und endliche Sequenz. */
let orbUiSeq = 0;
function orbStamp(o) {
  o.ui = ++orbUiSeq;
  openNote('Chromatische Kugel', o.cid);
  document.querySelectorAll('#prompt [data-act^="orb"]').forEach((b) => (b.dataset.orb = String(o.ui)));
}
function orbButtonOK(t, o) {
  return !t || (!!o && t.dataset?.orb === String(o.ui) && $('#prompt').contains(t));
}
function orbLive() {
  const o = S.orb;
  if (!o) return false;
  if (o.phase === 'applying') {
    if (o.turnRef && !resolutionCurrent(o)) S.orb = null;
    return false;
  }
  if (!o.phase || !o.turnRef) return false;
  if (!resolutionCurrent(o) || !promptOpen() || !$('#prompt [data-orb="' + o.ui + '"]')) {
    if ($('#prompt [data-orb="' + o.ui + '"]')) orbPrompt('');
    S.orb = null;
    return false;
  }
  return true;
}
function orbOwner(o) {
  if (!o || !pendingOwnerOK(o, 'Chromatische Kugel')) return false;
  if (o.turnRef && !resolutionCurrent(o)) {
    S.orb = null;
    orbPrompt('');
    return false;
  }
  return true;
}
function chromaticOrb(ch, lvl, used, concNote) {
  if (!ch || cur() !== ch || !Number.isSafeInteger(lvl) || lvl < 1 || lvl > 9) return false;
  const o = (S.orb = {
    ...resolutionRef(ch),
    late: true,
    lvl,
    n: 3 + Math.max(0, lvl - 1),
    max: lvl,
    i: 0,
    used,
    conc: concNote || '',
    phase: 'choose',
    seen: [],
    atk: spellCtx(derive(ch, S.hb), 'chromatic-orb').atk
  });
  orbPrompt(
    '<div class="pr resolution-card"><b>Chromatische Kugel: Schadensart</b><p>Die Wahl gilt für sämtliche Sprünge.</p><div class="chips">' +
      ORB_TYPES.map(
        (x) => '<button class="btn ghost" data-act="orbType" data-arg="' + esc(x) + '">' + esc(x) + '</button>'
      ).join('') +
      '<button class="btn ghost" data-act="orbStop">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  orbStamp(o);
  return true;
}
function orbType(t, a) {
  const o = S.orb;
  if (!orbOwner(o) || !orbButtonOK(t, o) || o.phase !== 'choose' || !ORB_TYPES.includes(a)) return;
  o.dtype = a;
  o.phase = 'next';
  orbAttack();
}
function orbAttack() {
  const o = S.orb;
  if (!orbOwner(o) || (o.phase && o.phase !== 'next')) return false;
  const ch = cur(),
    c = derive(ch, S.hb),
    who = o.i === 0 ? 'Ziel 1' : 'Ziel ' + (o.i + 1) + ' (Sprung ' + o.i + ' von ' + o.max + ')';
  o.tgt = S.tgt || '';
  o.seen = o.seen || [];
  if (o.tgt && o.seen.includes(o.tgt)) return false;
  if (o.tgt) o.seen.push(o.tgt);
  o.phase = 'rolling';
  S.lastAttack = null;
  S.atkSpell = 'chromatic-orb';
  let total;
  try {
    total = d20(o.atk ?? spellCtx(c, 'chromatic-orb').atk, 'Chromatische Kugel · ' + who + ': Angriff', {
      kind: 'attack:spell',
      crit: 20
    });
  } finally {
    S.atkSpell = '';
  }
  if (total === null) {
    S.orb = null;
    orbPrompt('');
    return false;
  }
  const la = S.lastAttack || {};
  o.crit = !!la.crit;
  o.fumble = !!la.fumble;
  o.phase = 'result';
  orbPrompt(
    '<div class="pr resolution-card' +
      (o.crit ? ' crit' : '') +
      '"><b>Chromatische Kugel · ' +
      esc(who) +
      (o.dtype ? ' · ' + esc(o.dtype) : '') +
      (o.crit ? ': Kritischer Treffer!' : '') +
      '</b><p>Angriffswurf: <strong>' +
      esc(total) +
      '</strong>. ' +
      (o.crit
        ? 'Die Schadenswürfel werden verdoppelt.'
        : o.fumble
          ? 'Eine natürliche 1 verfehlt immer.'
          : 'Trifft das die RK des Ziels? ' + slTag()) +
      '</p>' +
      spCmeHtml(ch.play) +
      '<div class="chips"><button class="btn ghost" data-act="orbMiss">Verfehlt</button><button class="btn" data-act="orbHit"' +
      (o.fumble ? ' disabled' : '') +
      '>' +
      (o.crit ? 'Kritischen Schaden würfeln' : 'Treffer – Schaden würfeln') +
      '</button></div></div>'
  );
  orbStamp(o);
  return true;
}
function orbAfterDamage(o, pairs, physical) {
  if (S.orb !== o || !orbOwner(o)) return;
  if (o.i >= o.max || (!physical && !pairs.length)) {
    S.orb = null;
    orbPrompt('');
    return;
  }
  if (physical) {
    o.phase = 'physical';
    orbPrompt(
      '<div class="pr resolution-card"><b>Physische Würfel: Pasch?</b><p>Die Augensumme verrät keine Einzelwerte. Bestätige, ob mindestens zwei W8 dieselbe Augenzahl zeigen.</p><div class="chips"><button class="btn ghost" data-act="orbStop">Kein Pasch</button><button class="btn" data-act="orbPair">Pasch bestätigt</button></div></div>'
    );
    orbStamp(o);
    return;
  }
  orbLeapPrompt(o, pairs);
}
function orbLeapPrompt(o, pairs) {
  o.phase = 'leap';
  const left = o.max - o.i;
  orbPrompt(
    '<div class="pr pair resolution-card"><b>Pasch' +
      (pairs.length ? ' (' + pairs.join(', ') + ')' : '') +
      '! Die Kugel kann springen.</b><p>Wähle ein bisher nicht angegriffenes Ziel in höchstens 9 m vom letzten Ziel. Noch ' +
      left +
      ' ' +
      (left === 1 ? 'Sprung' : 'Sprünge') +
      ' möglich. Entfernung und nicht digital erfasste Ziele bestätigt die SL.</p><div class="chips"><button class="btn ghost" data-act="orbStop">Nicht springen</button><button class="btn" data-act="orbLeap">Neues Ziel bestätigt – Angriff</button></div></div>'
  );
  orbStamp(o);
}
function orbHit(t) {
  const o = S.orb;
  if (!orbOwner(o) || !orbButtonOK(t, o) || o.phase !== 'result' || o.fumble) return;
  o.phase = 'applying';
  const crit = !!o.crit,
    P = cur().play,
    /* RK-05: Mal des Jägers, Verhexen und Niedere Elementare zählen auch bei der Kugel */
    plus = [];
  if (P.fx && P.fx.hm && markOk(P, 'hm', o.tgt || ''))
    plus.push([1, derive(cur(), S.hb).lv('ran') >= 20 ? 10 : 6, 'Energie', 'Mal des Jägers']);
  if (P.fx && P.fx.hex && markOk(P, 'hex', o.tgt || '')) plus.push([1, 6, 'nekrotisch', 'Verhexen']);
  if (P.fx && P.fx.cme && $('#spCme')?.checked)
    plus.push([RIDERS.cme.n(+P.fx.cme_L || 1), 8, RIDERS.cme.ty, RIDERS.cme.tag]);
  const f = crit ? 2 : 1,
    r = rollExpr([[o.n, 8], ...plus].map(([n, s]) => n * f + 'W' + s).join('+'));
  if (r.invalid) {
    S.orb = null;
    orbPrompt('');
    return;
  }
  const rolls = r.groups?.[0]?.rolls || [],
    cnt = {};
  rolls.forEach((v) => (cnt[v] = (cnt[v] || 0) + 1));
  const pairs = Object.keys(cnt)
    .filter((v) => cnt[v] > 1)
    .map(Number);
  const who = 'Ziel ' + (o.i + 1),
    tail =
      (o.i === 0 && o.used ? ' · ' + o.used + ' verbraucht' : '') +
      (o.i === 0 ? o.conc : '') +
      (pairs.length ? ' · Pasch (' + pairs.join(', ') + ')' : '');
  pushLog({
    label: 'Chromatische Kugel · ' + who + ': ' + (crit ? 'kritischer ' : '') + 'Schaden',
    crit,
    groups: r.groups,
    total: r.total,
    detail:
      r.detail +
      (o.dtype ? ' · ' + o.dtype : '') +
      (plus.length ? ' · inkl. ' + plus.map((x) => x[3]).join(', ') : '') +
      tail +
      (r.real ? ' · Pasch manuell bestätigen.' : ''),
    sides: 8,
    nat: r.total,
    pairVals: pairs,
    cid: o.cid
  });
  const split =
    plus.length && !r.real && r.groups?.length === plus.length + 1
      ? {
          parts: r.groups.map((g, i) => ({
            type: i ? plus[i - 1][2] : o.dtype || '',
            amount: g.rolls.reduce((a, b) => a + b, 0)
          }))
        }
      : null;
  const after = () => orbAfterDamage(o, pairs, !!r.real);
  const apply = () =>
    o.tgt?.startsWith('n:') && onlineFight()
      ? applyPrompt(o.tgt, r.total, 'Chromatische Kugel', '', after, split, plus.length ? undefined : o.dtype)
      : after();
  /* B-01 (Grossaudit): wie beim Waffenangriff */
  if (
    !o.tgt &&
    typeof dmgTgtAsk === 'function' &&
    dmgTgtAsk('Chromatische Kugel: ' + r.total + ' Schaden', (k) => {
      o.tgt = k;
      if (k) o.seen.push(k);
      apply();
    })
  )
    return;
  return apply();
}
function orbPair(t) {
  const o = S.orb;
  if (!orbOwner(o) || !orbButtonOK(t, o) || o.phase !== 'physical' || o.i >= o.max) return;
  orbLeapPrompt(o, []);
}
function orbLeap(t) {
  const o = S.orb;
  if (!orbOwner(o) || !orbButtonOK(t, o) || o.phase !== 'leap' || o.i >= o.max) return;
  if (S.tgt && o.seen.includes(S.tgt)) {
    bannerToast('Ziel bereits angegriffen', 'Wähle eine andere Kreatur.');
    return;
  }
  o.i++;
  o.phase = 'next';
  orbAttack();
}
function orbStop(t, miss) {
  const o = S.orb;
  if (
    !orbOwner(o) ||
    !orbButtonOK(t, o) ||
    !(miss ? o.phase === 'result' : ['choose', 'leap', 'physical'].includes(o.phase))
  )
    return;
  S.orb = null;
  orbPrompt('');
}
function concCheck(ch, dmg) {
  const P = ch.play;
  if (!P.conc || dmg <= 0) return;
  const c = derive(ch, S.hb);
  const dc = Math.min(30, Math.max(10, Math.floor(dmg / 2)));
  const total = d20(
    c.saves.con.val,
    (ch === cur() ? '' : ch.name + ': ') + 'Konzentration ' + P.conc.name + ' (SG ' + dc + ')',
    { kind: 'save:con:conc', saveChar: ch, noBoost: true }
  );
  if (total === null) return endConc(P);
  const conc = P.conc;
  let now = true;
  saveSecond(ch, total, dc, (n) => {
    if (typeof n !== 'number' || n >= dc || P.conc !== conc) return;
    setTimeout(() => bannerToast('Konzentration verloren', conc.name + ' endet.'), 900);
    endConc(P);
    if (!now) commitChar(ch);
  });
  now = false;
}
/* Zaubertext (Stimmung, Grad, Schule, Komponenten, Dauer, Text, Material) – gleich im Bogen und im Zauberbuch */
function spellBodyHtml(s) {
  return (
    (typeof SPELL_FLAV !== 'undefined' && SPELL_FLAV[s.id]
      ? '<p class="sflav">' + esc(SPELL_FLAV[s.id]) + '</p>'
      : '') +
    '<p class="meta">' +
    (s.lvl ? 'Grad ' + s.lvl : 'Zaubertrick') +
    ', ' +
    SCHOOL[s.school] +
    ' · ' +
    esc(s.comp) +
    ' · ' +
    esc(s.dur) +
    (s.conc ? ' (Konzentration)' : '') +
    ' · <span lang="en">' +
    esc(s.en) +
    '</span></p><p>' +
    esc(s.text) +
    '</p>' +
    (s.mat
      ? '<p class="mat' +
        (s.matCost ? ' cost' : '') +
        '"><b>Material:</b> ' +
        esc(s.mat) +
        (s.matUsed ? ' <span class="used">wird verbraucht</span>' : '') +
        (s.matCost ? '' : ' <small>(oder Zauberfokus / Komponentenbeutel)</small>') +
        '</p>'
      : '')
  );
}
function spellCard(s, tag, cast, lazy = false) {
  const dice = lazy ? null : (s.text.match(/\d+W\d+(?:\s?\+\s?\d+)?/) || [])[0];
  return (
    '<details class="spell"' +
    (lazy ? ' data-bookspell="' + esc(s.id) + '"' : '') +
    '><summary><b>' +
    esc(s.name) +
    '</b>' +
    (s.conc ? '<i title="Konzentration">K</i>' : '') +
    (s.ritual ? '<i title="Ritual">R</i>' : '') +
    (s.matCost ? '<i class="gm" title="' + esc(s.mat) + '">GM</i>' : '') +
    (tag ? '<em>' + esc(tag) + '</em>' : '') +
    '<small>' +
    esc(s.time) +
    ' · ' +
    esc(s.range) +
    '</small></summary>' +
    (lazy
      ? '</details>'
      : '<div class="sbody">' +
        spellBodyHtml(s) +
        '<div class="chips">' +
        (cast
          ? '<button class="btn sm" data-act="cast" data-arg="' +
            esc(s.lvl) +
            '" data-label="' +
            esc(s.name) +
            '">Wirken (Platz verbrauchen)</button>'
          : '') +
        (dice
          ? '<button class="btn sm ghost" data-act="dmg" data-expr="' +
            esc(dice.replace(/\s/g, '')) +
            '" data-label="' +
            esc(s.name) +
            '">' +
            esc(dice) +
            ' würfeln</button>'
          : '') +
        '</div></div></details>')
  );
}

/* ---------- Zauber-Nachschlagewerk ---------- */
/* Umschalter direkt an der Klassen- und Spezieswahl: Standard (SRD) oder erweitert (mit eigenen Klassen und Völkern) */
function homeToggle() {
  const on = rule('homeview');
  return (
    '<div class="homeview"><span>Auswahl</span><div class="seg"><button class="' +
    (on ? '' : 'on') +
    '" data-act="homeView" data-arg="0">Standard</button><button class="' +
    (on ? 'on' : '') +
    '" data-act="homeView" data-arg="1">Erweitert</button></div><small>' +
    (on ? 'mit eigenen Klassen und Völkern' : 'ohne die eigenen Klassen und Völker') +
    '</small></div>'
  );
}
XA.homeView = (t, a) => {
  rule('homeview');
  S.rules.homeview = a === '1';
  try {
    localStorage.setItem('hb_rules', JSON.stringify(S.rules));
  } catch (e) {}
  SRCH_HOME = null;
  render();
};
document.addEventListener(
  'toggle',
  (ev) => {
    const d = ev.target;
    if (!d?.matches?.('details[data-bookspell]') || !d.open || d.querySelector('.sbody')) return;
    const s = getSpell(d.dataset.bookspell, S.hb);
    if (!s) return;
    const temp = document.createElement('template');
    temp.innerHTML = spellCard(s, '', false);
    const body = temp.content.querySelector('.sbody');
    if (body) d.appendChild(body);
  },
  true
);
function spellBookResults() {
  const f = S.sf;
  const q = f.q.trim().toLowerCase();
  const list = allSpells(S.hb).filter(
    (s) =>
      (f.lvl === 'all' || s.lvl === +f.lvl) &&
      (f.cls === 'all' || s.classes.includes(f.cls)) &&
      (!q || (s.name + ' ' + s.en + ' ' + s.text).toLowerCase().includes(q))
  );
  return (
    '<p class="hint" role="status">' +
    list.length +
    ' Zauber · SRD 5.2.1 und gekennzeichnete Fablecrown-Eigeninhalte. Weitere eigene Zauber über „Hausregeln“.</p><div class="splist cvl">' +
    list
      .map((s) =>
        spellCard(
          s,
          s.home
            ? 'Hausregel'
            : s.orig
              ? '✦ Fablecrown · ' +
                s.classes
                  .map((k) => (CLASSES[k] || {}).name)
                  .filter(Boolean)
                  .join(', ')
              : s.classes
                  .map((k) => (CLASSES[k] || {}).name)
                  .filter(Boolean)
                  .join(', '),
          false,
          true
        )
      )
      .join('') +
    '</div>'
  );
}
function paintSpellBookResults() {
  const el = $('#spellBookResults');
  if (!el || S.view !== 'spells') return;
  cvStop();
  el.innerHTML = spellBookResults();
}
function renderSpellBook() {
  const f = S.sf;
  return (
    '<div class="book"><div class="filters"><input type="search" id="sq" value="' +
    esc(f.q) +
    '" placeholder="Zauber suchen (deutsch oder englisch) …" aria-label="Suche">' +
    '<select id="sl" aria-label="Grad">' +
    [
      ['all', 'Alle Grade'],
      ['0', 'Zaubertricks']
    ]
      .concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => [String(g), 'Grad ' + g]))
      .map(([v, l]) => '<option value="' + v + '"' + (f.lvl === v ? ' selected' : '') + '>' + l + '</option>')
      .join('') +
    '</select>' +
    '<select id="sc" aria-label="Klasse"><option value="all">Alle Klassen</option>' +
    Object.entries(CLASSES)
      .filter(([k, C]) => C.caster && homeOk(C, f.cls === k))
      .map(([k, C]) => '<option value="' + k + '"' + (f.cls === k ? ' selected' : '') + '>' + C.name + '</option>')
      .join('') +
    '</select></div>' +
    '<div id="spellBookResults">' +
    spellBookResults() +
    '</div></div>'
  );
}

/* ---------- Eigene Unterklasse (z. B. aus D&D Beyond) ---------- */
function subEigenBtn(m, pre) {
  const on = m.sub === 'eigen';
  return (
    '<button class="opt haspic' +
    (on ? ' on' : '') +
    '" data-act="pick" data-path="' +
    pre +
    'sub" data-val="eigen"><span class="opic pic-sub-eigen" aria-hidden="true"></span><b>' +
    (on && m.subName ? esc(m.subName) : 'Eigene Unterklasse') +
    '</b><span>Für Unterklassen ausserhalb des SRD, z. B. aus D&amp;D Beyond. Merkmale trägst du als Hausregel ein.</span></button>'
  );
}
function subEigenEdit(m, pre, clsId, hb) {
  if (m.sub !== 'eigen') return '';
  const have = m.subSpells || [];
  const list = spellList(clsId, hb)
    .filter((s) => s.lvl > 0 && !have.includes(s.id))
    .sort((a, b) => a.lvl - b.lvl || cmpDe(a.name, b.name));
  return (
    '<div class="box" id="a-subeigen"><div class="row">' +
    field('Name der Unterklasse', txt(pre + 'subName', m.subName || '', 'z. B. Schwur der Rache')) +
    '</div>' +
    '<h4>Immer vorbereitete Zauber</h4>' +
    (have.length
      ? '<div class="chips">' +
        have
          .map((id) => {
            const sp = getSpell(id, hb);
            return sp
              ? chip(
                  true,
                  sp.name,
                  'data-act="toggle" data-path="' +
                    pre +
                    'subSpells" data-val="' +
                    esc(id) +
                    '" title="Antippen entfernt"'
                )
              : '';
          })
          .join('') +
        '</div>'
      : '') +
    '<select id="subSpAdd" data-pre="' +
    esc(pre) +
    '" aria-label="Zauber hinzufügen"><option value="">+ Zauber hinzufügen …</option>' +
    list.map((s) => '<option value="' + s.id + '">' + esc(s.name) + ' (Grad ' + esc(s.lvl) + ')</option>').join('') +
    '</select>' +
    '<p class="hint">Merkmale der Unterklasse unter <b>Hausregeln</b> als «Merkmal / Fähigkeit» eintragen und dem Helden zuweisen.</p></div>'
  );
}

/* ---------- Hausregeln ---------- */
const HB_KIND = { feature: 'Merkmal / Fähigkeit', item: 'Magischer Gegenstand', feat: 'Talent', spell: 'Zauber' };
function renderHB() {
  const e = S.hbEdit;
  let h =
    '<div class="hbwrap"><section class="panel"><h2>Hausregeln</h2><p class="hint">Hier trägst du eigene Inhalte ein – z. B. die Äthermaschine deines Paladins, ein Reittier-Merkmal oder Talente aus deinen Büchern in eigenen Worten. Zahlen wie RK oder TP pro Stufe rechnet die App automatisch mit ein, sobald du den Eintrag unter Erstellen → Ausrüstung anhakst. Zauber erscheinen direkt in den Zauberlisten der gewählten Klassen.</p>';
  const list = Object.values(S.hb).sort((a, b) => cmpDe(a.name, b.name));
  h += list.length
    ? '<div class="hblist">' +
      list
        .map(
          (x) =>
            '<div class="hbi"><div><b>' +
            esc(x.name) +
            '</b><small>' +
            HB_KIND[x.kind] +
            (x.kind === 'spell' ? ' · Grad ' + esc(x.lvl || 0) : bonusText(x)) +
            '</small></div><button class="btn sm ghost" data-act="hbEdit" data-arg="' +
            esc(x.id) +
            '">Bearbeiten</button></div>'
        )
        .join('') +
      '</div>'
    : '<p class="empty">Noch keine Einträge.</p>';
  h +=
    '<div class="chips">' +
    Object.entries(HB_KIND)
      .map(([k, l]) => '<button class="btn sm" data-act="hbNew" data-arg="' + esc(k) + '">+ ' + l + '</button>')
      .join('') +
    '</div></section>';
  if (e) {
    const b = 'hbe.';
    h +=
      '<section class="panel"><h2>' +
      (S.hb[e.id] ? 'Bearbeiten' : 'Neu') +
      ': ' +
      HB_KIND[e.kind] +
      '</h2><div class="row">' +
      field('Name', txt(b + 'name', e.name, 'z. B. Äthermaschine')) +
      '</div>' +
      field(
        'Beschreibung',
        area(b + 'text', e.text, 'Was macht es? In eigenen Worten.', 4).replace(
          'data-norender',
          'data-norender data-hb'
        )
      );
    if (e.kind === 'spell') {
      h +=
        '<div class="row">' +
        field(
          'Grad',
          sel(
            b + 'lvl',
            e.lvl || 0,
            [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => [v, v ? 'Grad ' + v : 'Zaubertrick']),
            'data-type="num"'
          )
        ) +
        field('Schule', sel(b + 'school', e.school || 'evo', Object.entries(SCHOOL))) +
        field('Zeitaufwand', txt(b + 'time', e.time || 'Aktion')) +
        field('Reichweite', txt(b + 'range', e.range || '18 m')) +
        field('Komponenten', txt(b + 'comp', e.comp || 'V, G')) +
        field('Dauer', txt(b + 'dur', e.dur || 'Sofort')) +
        '</div>';
      h +=
        '<h4>Klassen</h4><div class="chips">' +
        Object.entries(CLASSES)
          .filter(([, C]) => C.caster)
          .map(([k, C]) =>
            chip(
              (e.classes || []).includes(k),
              C.name,
              'data-act="hbToggle" data-path="classes" data-val="' + esc(k) + '"'
            )
          )
          .join('') +
        '</div><div class="chips">' +
        chip(e.conc, 'Konzentration', 'data-act="hbFlip" data-path="conc"') +
        chip(e.ritual, 'Ritual', 'data-act="hbFlip" data-path="ritual"') +
        '</div>';
    } else {
      if (e.kind === 'feat')
        h +=
          '<div class="row">' +
          field(
            'Art',
            sel(b + 'cat', e.cat || 'general', [
              ['origin', 'Herkunftstalent'],
              ['general', 'Allgemeines Talent']
            ])
          ) +
          '</div><h4>+1 auf eines dieser Attribute (optional)</h4><div class="chips">' +
          AB.map((a) =>
            chip((e.plus || []).includes(a), AB_DE[a], 'data-act="hbToggle" data-path="plus" data-val="' + esc(a) + '"')
          ).join('') +
          '</div>';
      h +=
        '<h4>Automatische Boni</h4><div class="row misc">' +
        [
          ['ac', 'RK'],
          ['save', 'Rettungswürfe'],
          ['atk', 'Zauberangriff'],
          ['dc', 'Zauber-SG'],
          ['init', 'Initiative'],
          ['hpPerLevel', 'TP pro Stufe'],
          ['speed', 'Bewegung (m)']
        ]
          .filter(([k]) => e.kind !== 'feat' || !['save', 'atk', 'dc'].includes(k))
          .map(([k, l]) => field(l, num(b + k, e[k] || 0)))
          .join('') +
        '</div>';
      if (e.kind !== 'feat')
        h +=
          '<div class="row">' +
          field('Nutzungen (0 = unbegrenzt)', num(b + 'uses', e.uses || 0, 'min="0"')) +
          field(
            'Zurück bei',
            sel(b + 'reset', e.reset || 'long', [
              ['long', 'langer Rast'],
              ['short', 'kurzer Rast']
            ])
          ) +
          '</div>';
    }
    h +=
      '<div class="stepnav"><span>' +
      (S.hb[e.id]
        ? S.confirm === 'hb'
          ? '<button class="btn danger" data-act="hbDel">Wirklich löschen</button>'
          : '<button class="btn ghost" data-act="hbAskDel">Löschen</button>'
        : '') +
      '</span><span><button class="btn ghost" data-act="hbCancel">Abbrechen</button> <button class="btn" data-act="hbSave">Speichern</button></span></div></section>';
  }
  return h + (typeof rulesBlock === 'function' ? rulesBlock() : '') + '</div>';
}

/* ---------- Kampagne: gemeinsamer Würfeltisch ---------- */
let campUnsub = null,
  meTimer = null,
  meBusy = false,
  meDirty = false,
  campJoinedAt = 0;
const seen = new Set();
const campSlug = (v) =>
  String(v)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
/* Ehrlich bleiben: «nur bei der SL» blendet aus, ist aber kein Schutz vor Mitspielern mit eigener Technik */
const SECRET_NOTE = () =>
  S.share && S.secret
    ? '<p class="hint secnote">Die Apps der Mitspieler zeigen diese Würfe nicht an. Wer den Raumcode kennt, kann sie mit eigener Technik trotzdem lesen. Für echte Geheimnisse: verdeckt würfeln und das Ergebnis der Spielleitung sagen.</p>'
    : '';
function saveCampPref() {
  try {
    localStorage.setItem('heldenbuch_camp', JSON.stringify({ code: S.camp, share: S.share, secret: !!S.secret }));
  } catch (e) {}
}
/* Nur ausdrücklich für genau diesen Raum und diesen Helden freigegebene eigene Würfe; ohne Angaben: nicht teilbar (fail closed) */
function myRolls(onlyPub) {
  const room = S.camp,
    ch = S.cur;
  return S.log
    .filter((e) => {
      const m = LOG_PUB.get(e);
      return (
        !!m &&
        m.mode !== 'private' &&
        m.room === room &&
        m.ch === ch &&
        (e.sides || e.share) &&
        !e.preview &&
        (!onlyPub || !!m.pub)
      );
    })
    .slice(0, 30)
    .map((e) => ({
      label: e.label,
      total: e.total,
      detail: e.detail,
      crit: !!e.crit,
      fumble: !!e.fumble,
      t: e.t,
      secret: LOG_PUB.get(e).mode === 'secret' || !!e.secret,
      sides: e.sides || 0,
      nat: e.nat || 0,
      dset: e.dset || '',
      ...(e.to ? { to: e.to } : {}) /* GPT-01: Ziel-Gerät einer Mitteilung */,
      ...(e.nq ? { nq: e.nq } : {}) /* PO 15.12.: Schadensanfrage an die SL */
    }));
}
/* N-02 (Grossaudit): Schadensanfragen an die SL stehen nur im Verlauf (Arbeitsspeicher). Ohne Netz geschickt und neu geladen,
   waren sie weg. Darum je Raum auf dem Gerät (hb_nqout:<Raum>), bis der Server das eigene Spielerdokument damit zurückmeldet,
   höchstens 10 min (wie dmgReqLate). Doppelt eintragen kann die SL sie nicht: der Schlüssel uid:t bleibt gleich. */
const NQ_OUT = 'hb_nqout:',
  NQ_OUT_MS = 600000;
function nqOutGet() {
  try {
    const a = JSON.parse(localStorage.getItem(NQ_OUT + S.camp) || '[]');
    return (Array.isArray(a) ? a : []).filter(
      (x) => nvPlain(x) && nvPlain(x.e) && nvPlain(x.e.nq) && Date.now() - x.e.t < NQ_OUT_MS
    );
  } catch (e) {
    return [];
  }
}
function nqOutSet(a) {
  try {
    if (a.length) localStorage.setItem(NQ_OUT + S.camp, JSON.stringify(a.slice(-30)));
    else localStorage.removeItem(NQ_OUT + S.camp);
  } catch (e) {}
}
function nqOutAdd(e) {
  if (S.camp && e && e.nq) nqOutSet(nqOutGet().concat([{ ch: S.cur, e }]));
}
function nqOutSeen(me) {
  const a = nqOutGet();
  if (!a.length || !me) return;
  const left = a.filter((x) => !(me.rolls || []).some((r) => r.nq && r.t === x.e.t));
  if (left.length !== a.length) nqOutSet(left);
}
function nqOutRestore() {
  for (const x of nqOutGet()) {
    if (S.log.some((e) => e.t === x.e.t)) continue;
    LOG_PUB.set(x.e, { room: S.camp, mode: 'secret', ch: x.ch, pub: 'sl' });
    S.log.push(x.e);
  }
  S.log.sort((a, b) => b.t - a.t);
}
/* FC-29: verbleibende Ressourcen kompakt (keine Inventare, Notizen oder Rohdaten), nur Zahlen und Ressourcennamen */
function resSummary(c, P) {
  const o = {};
  const left = (m, u) => Math.max(0, m - (+u || 0));
  const sl = (c.spell && c.spell.slots) || [];
  if (sl.length) o.s = sl.map((m, i) => [i + 1, left(m, (P.slots || {})[i + 1]), m]).filter((x) => x[2] > 0);
  const pc = c.spell && c.spell.pact;
  if (pc && pc.n) o.p = [left(pc.n, P.pact), pc.n, pc.lvl];
  o.r = (c.res || [])
    .filter((r) => r.max > 0 && r.max < 100 && !r.pool)
    .slice(0, 8)
    .map((r) => [String(r.n).slice(0, 40), left(r.max, (P.res || {})[r.k]), r.max]);
  if (c.level > 0) o.h = [left(c.level, P.hdUsed), c.level]; /* PL-06: Trefferwürfel */
  return o;
}
/* N-05 (Grossaudit): eine SL ohne eigenen Helden schickt nur Name und geteilte Würfe (sl: true). Empfänger halten das
   getrennt in S.tableSl, damit sie nie als Mitspieler in Gruppe, Rast, Übergaben oder Initiative auftaucht. */
function slDoc() {
  return {
    sl: true,
    hpProtocol: DB?.hpTransactions ? 7 : 0,
    char: 'Spielleitung',
    pl: typeof myName === 'function' ? myName() : '',
    rolls: S.share ? myRolls() : myRolls(true),
    t: Date.now()
  };
}
const canWriteMe = () => !!(S.camp && DB && (cur() || isDM()));
function meDoc() {
  const ch = cur();
  if (!ch) return slDoc();
  let c = null;
  try {
    c = derive(ch, S.hb);
  } catch (e) {}
  return {
    hpProtocol: DB?.hpTransactions ? 7 : 0,
    char: ch.name.replace(/^Beispiel:\s*/, ''),
    pl: typeof myName === 'function' ? myName() : '',
    cls: ch.cls,
    pas: c ? [c.passive, 10 + c.skills.ins.val, 10 + c.skills.inv.val] : null,
    dv: c && +c.dv > 0 ? +c.dv : 0,
    rs: c ? resSummary(c, ch.play) : null,
    portrait: ch.portrait || '',
    pimg: ch.portrait === 'img' ? ch.portraitImg || '' : '',
    clsName: c ? (c.multi ? c.classLabel.replace(/ \d+/g, '') : c.cls.name) : '',
    level: c ? c.level : ch.level,
    species: c ? c.sp.name : '',
    hp: c ? Math.min(ch.play.hp ?? c.hpMax, c.hpMax) : (ch.play.hp ?? 0),
    hpMax: c ? c.hpMax : 0,
    temp: ch.play.temp || 0,
    ac: c ? c.ac : 0,
    dodge: !!(ch.play.fx || {}).dodge,
    /* NT-46 (Nutzertest 24.12.): Tollkühner Angriff – die SL sah nichts davon, dass Angriffe gegen den Barbaren Vorteil haben */
    ...((ch.play.fx || {}).reckless ? { reck: true } : {}),
    cond: (ch.play.cond || []).filter((k) => COND[k]).map((k) => COND[k].name),
    rolls: S.share ? myRolls() : myRolls(true) /* GPT-04/09: Mitteilungen und SL-Hinweise auch ohne Würfelfreigabe */,
    ans: typeof ansMine === 'function' ? ansMine() : [],
    chk: typeof chkMine === 'function' ? chkMine() : [],
    init: S.myInit,
    dex: c ? c.mod.dex : 0,
    dead: !!ch.play.dead,
    deadAt: ch.play.deadAt || 0,
    deathFinal: !!ch.play.deathFinal,
    dice: ch.dice || '',
    diceAt: ch.diceAt || 0,
    fb: typeof stMine === 'function' ? stMine() : [],
    /* PO 8.12.: Profil mit Geschichte und Werten für die Spielleitung (geschichte.js) */
    prof: typeof storyProf === 'function' ? storyProf(ch, c) : undefined,
    /* PL-06/PL-05: zuletzt erhaltene Gruppenrast in diesem Raum, offene Übergaben an Mitspieler */
    rest: (S.camp && nvPlain(ch.play.restBy) && ch.play.restBy[S.camp]) || '',
    give: typeof giveOutList === 'function' ? giveOutList(ch) : [],
    /* App-Version für den Hinweis «ältere Version am Tisch» */
    av: typeof window.HB_VER === 'string' ? window.HB_VER.slice(0, 20) : '',
    t: Date.now()
  };
}
/* C-03 (Audit 9.12.): Tippen in Textfeldern (Geschichte, Notizen) schickt das ganze Spielerdokument erst nach 3 s Ruhe oder
   beim Verlassen des Felds (change), nicht nach jeder kurzen Tipppause */
let meSlow = false;
function queueMe() {
  /* NT-104 (Nutzertest 25.12.): Ein neuer Held kam erst mit der nächsten Meldung der SL am Tisch an und verpasste genau diese
     (erste Gruppenrast, erste Belohnung). Darum den Stand beim ersten Senden festhalten. */
  const h = cur();
  if (h && S.camp && (S.meta?.dm || S.meta?.rest) && !h.play.camps?.[S.camp] && typeof applyMeta === 'function')
    applyMeta();
  const slow = meSlow;
  meSlow = false;
  if (!canWriteMe()) return;
  clearTimeout(meTimer);
  meTimer = setTimeout(writeMe, slow ? 3000 : 250);
}
async function writeMe() {
  if (!canWriteMe()) return;
  if (meBusy) {
    meDirty = true;
    return;
  }
  meBusy = true;
  try {
    await DB.collection('camp/' + S.camp + '/players')
      .doc(UID)
      .set(meDoc());
    if (S.campErr) {
      S.campErr = '';
      paintCamp();
    }
  } catch (e) {
    S.campErr = e && (e.code === 'invalid_argument' || e.code === 'permission_denied') ? 'noaccess' : 'fail';
    paintCamp();
  }
  meBusy = false;
  if (meDirty) {
    meDirty = false;
    writeMe();
  }
}
function shareRoll() {
  queueMe();
}
/* Spielerdokument vom Tisch: Typen und Mengen prüfen, Unlesbares verwerfen statt die ganze Aktualisierung abzubrechen */
function playerDoc(v) {
  if (!nvPlain(v)) return null;
  /* Ausdrückliche Feldliste (wie meDoc sie schreibt): Unbekanntes wird nicht übernommen, ein unlesbares Feld fällt einzeln weg */
  const p = {};
  const take = (k, s) => {
    if (!nvOwn(v, k) || v[k] === undefined) return;
    try {
      const y = s(v[k], k);
      if (y !== undefined) p[k] = y;
    } catch (e) {
      if (!(e instanceof NvErr)) throw e;
    }
  };
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
  p.char = str(v.char, 60) || '?';
  p.pl = str(v.pl, 40);
  p.cls = str(v.cls, 20);
  p.clsName = str(v.clsName, 80);
  p.portrait = str(v.portrait, 40);
  p.pimg = safeImg(v.pimg);
  p.rolls = (Array.isArray(v.rolls) ? v.rolls : [])
    .filter((r) => nvPlain(r) && Number.isFinite(r.t))
    .slice(-40)
    .map((r) => ({
      label: str(r.label, 200),
      detail: str(r.detail, 400),
      total:
        typeof r.total === 'number' && Number.isFinite(r.total)
          ? r.total
          : typeof r.total === 'string'
            ? r.total.slice(0, 20)
            : '?',
      crit: r.crit === true,
      fumble: r.fumble === true,
      t: r.t,
      secret: r.secret === true,
      sides: Number.isInteger(r.sides) && r.sides >= 0 && r.sides <= 100 ? r.sides : 0,
      nat: Number.isFinite(r.nat) ? r.nat : undefined,
      dset: typeof r.dset === 'string' && typeof D3_SETS !== 'undefined' && ownKey(D3_SETS, r.dset) ? r.dset : '',
      ...(typeof r.to === 'string' && r.to ? { to: r.to.slice(0, 80) } : {}),
      ...(nvPlain(r.nq) &&
      typeof r.nq.id === 'string' &&
      /^[\w-]{1,60}$/.test(r.nq.id) &&
      Number.isSafeInteger(r.nq.a) &&
      r.nq.a >= 0 &&
      r.nq.a <= 99999
        ? {
            nq: {
              id: r.nq.id,
              f: typeof r.nq.f === 'string' ? r.nq.f.slice(0, 80) : '',
              a: r.nq.a,
              ty: typeof r.nq.ty === 'string' ? r.nq.ty.slice(0, 40) : '',
              /* Rettungswurf, den die SL für den Gegner würfelt */
              ...(nvPlain(r.nq.sv) &&
              typeof r.nq.sv.ab === 'string' &&
              Number.isSafeInteger(r.nq.sv.dc) &&
              r.nq.sv.dc >= 1 &&
              r.nq.sv.dc <= 40
                ? { sv: { ab: r.nq.sv.ab.slice(0, 12), dc: r.nq.sv.dc, h: r.nq.sv.h ? 1 : 0 } }
                : {}),
              /* GT-04: Teilschäden je Schadensart */
              /* PO 24.12.: Zustand bei misslungenem Rettungswurf (l Zustände, x/k Wirkung, e/s Zaubereffekt, d Dauer) */
              ...(nvPlain(r.nq.c) && Array.isArray(r.nq.c.l)
                ? {
                    c: Object.assign(
                      { l: r.nq.c.l.filter((x) => typeof x === 'string' && ownKey(COND, x)).slice(0, 8) },
                      Object.fromEntries(
                        ['x', 'k', 'e', 's', 'd'].map((k) => [
                          k,
                          typeof r.nq.c[k] === 'string' ? r.nq.c[k].slice(0, 160) : ''
                        ])
                      )
                    )
                  }
                : {}),
              ...(typeof dmgReqParts === 'function' && dmgReqParts(r.nq.p, r.nq.a)
                ? { p: dmgReqParts(r.nq.p, r.nq.a) }
                : {})
            }
          }
        : {})
    }));
  for (const k of ['hp', 'hpMax', 'temp']) take(k, NV.num(0, 1e6, true));
  if (p.hp !== undefined && p.hpMax !== undefined && p.hp > p.hpMax) delete p.hp;
  for (const k of ['ac', 'dex', 'level']) take(k, NV.num(-1e6, 1e6));
  take('cond', (x, q) => NV.arr(NV.text(60), 60)(x, q).slice(0, 30));
  take(
    'init',
    NV.nul(NV.obj({ v: NV_N(-1000, 1000), cid: (x, q) => (x === '' ? '' : NV_I(x, q)), away: NV.bool }, [], false))
  );
  if (p.init && (!p.init.cid || (!p.init.away && !Number.isFinite(p.init.v)))) delete p.init;
  take('pas', NV.nul(NV.arr(NV.num(-100, 100), 3)));
  take('dv', NV.num(0, 1000));
  take('sl', NV.bool);
  take('hpProtocol', NV.en([0, 1, 2, 3, 4, 5, 6, 7]));
  take('rs', (x) => {
    if (!nvPlain(x)) return undefined;
    const n = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b ? v : null);
    const tri = (L, f) => (Array.isArray(L) ? L.slice(0, 12).map(f).filter(Boolean) : undefined);
    const o = {
      s: tri(x.s, (e) =>
        Array.isArray(e) && n(e[0], 1, 9) != null && n(e[1], 0, 99) != null && n(e[2], 0, 99) != null
          ? [e[0], e[1], e[2]]
          : null
      ),
      r: tri(x.r, (e) =>
        Array.isArray(e) && typeof e[0] === 'string' && n(e[1], 0, 999) != null && n(e[2], 0, 999) != null
          ? [e[0].slice(0, 40), e[1], e[2]]
          : null
      )
    };
    if (Array.isArray(x.p) && n(x.p[0], 0, 9) != null && n(x.p[1], 0, 9) != null && n(x.p[2], 1, 9) != null)
      o.p = [x.p[0], x.p[1], x.p[2]];
    if (Array.isArray(x.h) && n(x.h[0], 0, 99) != null && n(x.h[1], 1, 99) != null) o.h = [x.h[0], x.h[1]];
    return o;
  });
  take('rest', (x) => (typeof x === 'string' && x.length <= 60 ? x : undefined));
  take('av', (x) => (typeof x === 'string' && /^\d{1,4}(\.\d{1,6}){0,3}$/.test(x) ? x : undefined));
  take('give', (x, q) =>
    NV.arr(
      NV.obj(
        {
          id: NV_I,
          to: NV_U,
          k: NV.en(['it', 'inv']),
          mi: NV.text(80),
          def: nvItemDef,
          n: NV.text(200),
          qty: NV.num(1, 9999),
          kg: NV.num(0, 1e4),
          cur: NV.en(['pm', 'gm', 'em', 'sm', 'km']),
          t: NV_T
        },
        ['id', 'to', 'k', 'qty', 't'],
        false
      ),
      10
    )(x, q)
  );
  take('chk', (x, q) =>
    NV.arr(
      NV.obj({ id: NV_I, total: (v, p) => (v === '–' ? v : NV.num(-100, 200)(v, p)), t: NV_T }, ['id'], false),
      10
    )(x, q).slice(-5)
  );
  take('ans', (x, q) => NV.arr(NV.obj({ id: NV_I, t: NV_T, x: NV.text(400) }, ['id'], false), 20)(x, q).slice(-10));
  /* Rückmeldungen (Fehler, Wunsch, Hinweis, Regelfrage) für die Spielleitung; nur Text, Länge begrenzt */
  take('fb', (x, q) =>
    NV.arr(
      NV.obj(
        { id: NV_I, t: NV_T, k: NV.en(['bug', 'wunsch', 'hinweis', 'regel']), x: NV.text(600), w: NV.text(300) },
        ['id', 't', 'x'],
        false
      ),
      100
    )(x, q).slice(-100)
  );
  for (const k of ['dead', 'deathFinal', 'dodge', 'reck']) take(k, NV.bool);
  for (const k of ['deadAt', 'diceAt', 't']) take(k, NV_T);
  take('species', NV.text(80));
  take('prof', (x) => (typeof storyProfIn === 'function' ? storyProfIn(x) : undefined));
  take('dice', (x, q) => {
    const d = NV.str(40, /^[A-Za-z0-9_-]*$/)(x, q);
    return d && (nvProto(d) || (typeof D3_SETS !== 'undefined' && !ownKey(D3_SETS, d))) ? '' : d;
  });
  return p;
}
/* B-03 (Audit 9.12.): eingefügter Einladungslink oder ganzer Einladungstext → nur der Raumcode */
function campCodeFrom(v) {
  const s = String(v ?? '').trim();
  let m = /[#&?]raum=([^&\s#]+)/.exec(s);
  if (m)
    try {
      return decodeURIComponent(m[1]);
    } catch (e) {}
  m = /Raumcode:\s*(\S+)/i.exec(s);
  return m ? m[1] : s;
}
const CAMP_EMPTY_MS = 9000;
function joinCamp(v, silent) {
  const code = campSlug(campCodeFrom(v));
  if (!code) return;
  if (isApp() && typeof HB_NOCRYPTO !== 'undefined' && HB_NOCRYPTO) {
    bannerToast(
      'Online-Tisch nicht verfügbar',
      'Ohne sichere Verschlüsselung (WebCrypto) verbindet sich Fablecrown nicht. Öffne die App über https oder installiert.'
    );
    return;
  }
  if (campUnsub) {
    try {
      campUnsub();
    } catch (e) {}
    campUnsub = null;
  }
  if (S.camp !== code) {
    hpStop();
    S.combat = null;
    S.combatRemote = null;
    S.combatPend = null;
    S.myInit = null;
    S.meta = { dm: null, mercy: {} };
  } /* neuer Raum: nichts vom alten zeigen */
  S.camp = code;
  S.combatMetaReady = false;
  S.combatMetaWait = [];
  S.table = {};
  S.tableSl = {};
  S.campErr = '';
  campJoinedAt = Date.now();
  seen.clear();
  nqOutRestore();
  if (typeof dmgDoneLoad === 'function') dmgDoneLoad(); /* GT-05: Merker anlegen, bevor Anfragen eintreffen */
  saveCampPref();
  if (!DB) {
    S.campErr = 'nodb';
    if (!silent) render();
    return;
  }
  campUnsub = DB.collection('camp/' + code + '/players').onSnapshot(
    (snap) => {
      if (S.camp !== code) return;
      const table = {};
      snap.docs.forEach((d) => {
        try {
          const v = playerDoc(d.data());
          if (v && typeof d.id === 'string' && NV_UID.test(d.id) && !nvProto(d.id)) table[d.id] = v;
        } catch (e) {}
      });
      setTimeout(() => {
        if (typeof d3conflict === 'function')
          try {
            d3conflict();
          } catch (e) {}
      }, 0);
      /* NT-66: in der Reihenfolge des Spielers (erst der Treffer, dann das Umwerfen) */
      for (const [uid, p] of Object.entries(table))
        for (const r of p.rolls.slice().sort((x, y) => x.t - y.t)) {
          try {
            const k = uid + ':' + r.t;
            if (!seen.has(k)) {
              seen.add(k);
              /* GT-05: Schadensanfrage, die während des Neuladens der SL kam, wird nachgeholt (nur einmal, dmgDone*) */
              if (
                uid !== UID &&
                r.t <= campJoinedAt &&
                r.nq &&
                isDM() &&
                typeof dmgReqLate === 'function' &&
                dmgReqLate(r)
              )
                dmgReqIncoming(Object.assign({ uid }, p), r);
              else if (uid !== UID && r.t > campJoinedAt && (!r.secret || isDM())) {
                if (!(typeof mobRollQuiet === 'function' && mobRollQuiet(uid, r))) miniToast(p, r);
                if (typeof histAdd === 'function') histAdd(r, p.char, true);
                if (r.nq && typeof dmgReqIncoming === 'function')
                  dmgReqIncoming(Object.assign({ uid }, p), r); /* PO 15.12. */
                if (!r.secret && typeof healIncoming === 'function') healIncoming(p, r); /* F3 */
                if (!r.secret && typeof stabIncoming === 'function') stabIncoming(p, r); /* NT-65 */
                if (!r.secret && typeof inspIncoming === 'function') inspIncoming(p, r); /* R1-02 */
                if (!r.secret && typeof interceptIncoming === 'function') interceptIncoming(p, r); /* R3-01 */
              }
            }
          } catch (e) {}
        }
      S.tableSl = {};
      for (const [u, p] of Object.entries(table))
        if (p.sl) {
          S.tableSl[u] = p;
          delete table[u];
        }
      S.table = table;
      nqOutSeen(table[UID]);
      hpCheckPeers();
      try {
        if (typeof fbCollect === 'function') fbCollect(table);
      } catch (e) {}
      try {
        if (typeof giveCollect === 'function') giveCollect(table); /* PL-05 */
      } catch (e) {}
      try {
        if (typeof verCheck === 'function') verCheck(table);
      } catch (e) {}
      paintCamp();
    },
    (e) => {
      S.campErr = 'fail';
      paintCamp();
    }
  );
  writeMe();
  subCombat();
  subMeta();
  subHello();
  setTimeout(sendHello, 1500);
  /* B-03: Wer von Hand beitritt und nach ein paar Sekunden niemanden antrifft, hat sich vielleicht vertippt */
  if (!silent) {
    const at = campJoinedAt;
    setTimeout(() => {
      if (S.camp !== code || campJoinedAt !== at || S.meta.dm || Object.keys(S.table).some((k) => k !== UID)) return;
      if (typeof HBNET !== 'undefined' && HBNET && HBNET.state !== 'online') return;
      bannerToast(
        'Noch niemand in diesem Raum',
        'Stimmt der Raumcode «' +
          code +
          '»? Vergleiche ihn mit dem Code deiner Spielleitung. Eröffnest du den Tisch selbst, ist das normal.'
      );
    }, CAMP_EMPTY_MS);
  }
  if (!silent) render();
}
/* Abgleich beim Beitreten und nach einem Verbindungsabbruch: Das Gerät bittet alle, ihren Stand nochmals zu senden.
   Öffentliche Server halten gespeicherte Nachrichten nicht immer zuverlässig (im Test bei EMQX beobachtet);
   so kommt ein neu verbundenes Gerät trotzdem sofort zu Mitspielern, Spielleitung und laufendem Kampf. */
let helloUnsub = null,
  helloLast = 0,
  helloReplyTm = 0,
  helloReplyLast = 0;
const helloSeen = new Set();
const helloRef = () => DB.doc('camp/' + S.camp + '/sync/hello');
function sendHello(force) {
  if (!DB || !S.camp || !UID) return;
  const r = helloRef();
  if (typeof r.ping !== 'function') return;
  const now = Date.now();
  if (!force && now - helloLast < 8000) return;
  helloLast = now;
  r.ping({ from: UID, id: uidX(), t: now }).catch(() => {});
}
function subHello() {
  if (helloUnsub) {
    try {
      helloUnsub();
    } catch (e) {}
    helloUnsub = null;
  }
  clearTimeout(helloReplyTm);
  helloReplyTm = 0;
  if (!DB || !S.camp) return;
  const r = helloRef();
  if (typeof r.ping !== 'function') return;
  const camp0 = S.camp;
  try {
    helloUnsub = r.onSnapshot(
      (d) => {
        if (S.camp !== camp0) return;
        const v = d && d.exists ? d.data() : null;
        if (
          !v ||
          typeof v !== 'object' ||
          v.from === UID ||
          typeof v.id !== 'string' ||
          helloSeen.has(v.id) ||
          Math.abs(Date.now() - (+v.t || 0)) > 120000
        )
          return;
        hpRepublish();
        helloSeen.add(v.id);
        while (helloSeen.size > 200) helloSeen.delete(helloSeen.values().next().value); /* Speicher begrenzen */
        if (helloReplyTm) return; /* viele Anfragen kurz nacheinander: eine gemeinsame Antwort */
        const camp = S.camp;
        const wait = Math.max(150 + Math.random() * 900, helloReplyLast + 3000 - Date.now());
        helloReplyTm = setTimeout(() => {
          helloReplyTm = 0;
          if (S.camp !== camp) return;
          helloReplyLast = Date.now();
          writeMe();
          if (isDM()) {
            metaRef()
              .set(S.meta)
              .catch(() => {});
            if (S.combat && !hpEndBlocked())
              combatRef()
                .set(hpWire(S.combat, !!DB?.hpTransactions))
                .catch(() => {});
          }
        }, wait);
      },
      () => {}
    );
  } catch (e) {
    helloUnsub = null;
  }
}
/* OFFLINE-15 (bekannte Einschränkung, PO 29.11.): nach einem längeren unfreiwilligen Verbindungsabbruch ehrlich auf einen Abgleich hinweisen; die Verbindungsanzeige allein garantiert keinen vollständigen Stand. */
const OFFLINE_HINT_MS = 60000;
let hbOfflineSince = 0;
if (typeof HBNET !== 'undefined' && HBNET.onState)
  HBNET.onState((st) => {
    if (st === 'offline') {
      if (!HBNET.want) hbOfflineSince = 0;
      else if (!hbOfflineSince) hbOfflineSince = Date.now();
      return;
    }
    if (st !== 'online') return;
    netEpoch++;
    netOnlineAt = Date.now();
    setTimeout(metaPendFallback, NET_SETTLE_MS + 100);
    const away = hbOfflineSince ? Date.now() - hbOfflineSince : 0;
    hbOfflineSince = 0;
    if (!S.camp) return;
    setTimeout(() => {
      writeMe();
      hpRepublish();
      combatRepublish();
      sendHello(true);
    }, 800);
    if (away >= OFFLINE_HINT_MS)
      bannerToast(
        'Wieder verbunden',
        'Die Verbindung war ' +
          Math.round(away / 60000) +
          ' Min. unterbrochen. Was in dieser Zeit am Tisch geschah, kommt nicht immer vollständig an – bitte TP und Zustände kurz mit der Spielleitung abgleichen.'
      );
  });
/* C-04 (Audit 9.12.): Nach einem Funkloch sendet die SL den laufenden Kampfstand (Zug, Runde, Gegner) unverändert noch einmal.
   Hat der öffentliche Server die gespeicherte Nachricht verloren, sehen Spieler, die neu verbinden, sonst keinen Kampf. */
function combatRepublish() {
  const c = S.combat;
  if (!c?.active || !isDM() || c.w !== UID || hpAwaitSnapshot || S.combatPend) return;
  try {
    combatRef()
      .set(hpWire(c, !!DB?.hpTransactions))
      .catch(() => {});
  } catch (e) {}
}
/* C-01 (PO 12.12.): Öffentliche Server verlieren manchmal gespeicherte Nachrichten. Lädt die SL dann neu, wäre sie nicht
   mehr Spielleitung und der Kampf weg (nachgestellt). Das SL-Gerät sichert deshalb je Raum den letzten Rundenstand und
   den laufenden Kampf (hb_slbak:<Raum>, höchstens 12 h). Hat der Server keinen Rundenstand mehr, stellt es ihn wieder her
   (nur wenn dieses Gerät die SL war und niemand sonst übernommen hat), danach den laufenden Kampf. */
const SL_BAK = 'hb_slbak:',
  SL_BAK_MS = 12 * 3600e3;
function slBakGet(room) {
  try {
    const o = JSON.parse(localStorage.getItem(SL_BAK + room) || 'null');
    return o && typeof o === 'object' && o.uid === UID && Date.now() - (+o.t || 0) < SL_BAK_MS ? o : null;
  } catch (e) {
    return null;
  }
}
function slBakPut(part, doc) {
  if (!S.camp || !UID) return;
  try {
    const o = slBakGet(S.camp) || { uid: UID };
    o.t = Date.now();
    if (part === 'combat' && !(doc && doc.active)) delete o.combat;
    else o[part] = doc;
    localStorage.setItem(SL_BAK + S.camp, JSON.stringify(o));
  } catch (e) {}
}
function slBakDrop() {
  try {
    localStorage.removeItem(SL_BAK + S.camp);
  } catch (e) {}
}
let slRestoreTm = 0;
function slRestoreSoon(tries = 4, ms = 3000) {
  clearTimeout(slRestoreTm);
  const room = S.camp;
  slRestoreTm = setTimeout(() => {
    slRestoreTm = 0;
    if (!room || S.camp !== room || !DB) return;
    const o = slBakGet(room);
    if (!o) return;
    /* N-06: erst wiederherstellen, wenn sicher ist, dass der Server wirklich keinen Stand hat */
    if (!netSettled()) return slRestoreSoon(tries, 1000);
    if (S.metaMissing && o.meta && o.meta.dm === UID) {
      metaRef()
        .set(o.meta)
        .catch(() => {});
      bannerToast('Spielleitung wiederhergestellt', 'Der Server hatte den Rundenstand verloren. Du leitest wieder.');
      if (o.combat) slRestoreSoon(tries, 1200);
      return;
    }
    if (!o.combat || !o.combat.active || S.combat || S.combatRemote || hpAwaitSnapshot) return;
    if (!isDM()) {
      if (tries > 0) slRestoreSoon(tries - 1, 1200);
      return;
    }
    combatRef()
      .set(o.combat)
      .catch(() => {});
    bannerToast(
      'Kampf wiederhergestellt',
      'Der Server hatte den laufenden Kampf verloren. Runde ' + (o.combat.round || 1) + '.'
    );
  }, ms);
}
function leaveCamp() {
  if (campUnsub) {
    try {
      campUnsub();
    } catch (e) {}
    campUnsub = null;
  }
  if (helloUnsub) {
    try {
      helloUnsub();
    } catch (e) {}
    helloUnsub = null;
  }
  clearTimeout(helloReplyTm);
  helloReplyTm = 0;
  if (DB && S.camp && UID)
    DB.collection('camp/' + S.camp + '/players')
      .doc(UID)
      .delete()
      .catch(() => {});
  if (combatUnsub) {
    try {
      combatUnsub();
    } catch (e) {}
    combatUnsub = null;
  }
  if (metaUnsub) {
    try {
      metaUnsub();
    } catch (e) {}
    metaUnsub = null;
  }
  hpStop();
  S.meta = { dm: null, mercy: {} };
  S.camp = '';
  S.table = {};
  S.tableSl = {};
  S.campErr = '';
  S.combat = null;
  S.combatRemote = null;
  S.combatPend = null;
  S.myInit = null;
  saveCampPref();
  document.body.classList.remove('myturn');
}
function tableRolls() {
  const all = [];
  for (const [uid, p] of Object.entries(S.table).concat(Object.entries(S.tableSl || {})))
    for (const r of p.rolls || [])
      if (!r.secret || uid === UID || isDM())
        all.push(
          Object.assign(
            {
              uid,
              who: p.char + (r.secret ? ' (geheim)' : ''),
              cls: p.cls,
              portrait: p.portrait,
              pimg: p.pimg,
              me: uid === UID
            },
            r
          )
        );
  return all.sort((a, b) => b.t - a.t);
}
function ago(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 45
    ? 'gerade eben'
    : s < 3600
      ? 'vor ' + Math.max(1, Math.round(s / 60)) + ' Min.'
      : s < 86400
        ? 'vor ' + Math.round(s / 3600) + ' Std.'
        : 'vor ' + Math.round(s / 86400) + ' Tg.';
}
function miniToast(p, r) {
  const m = $('#mini');
  if (!m) return;
  const el = document.createElement('div');
  el.className = 'mt';
  const md =
    r.sides && typeof d3ok === 'function' && d3ok(r.sides) && d3fx() !== 'aus'
      ? '<span class="mdie" style="--dg:' +
        (D3_SETS[r.dset] || D3_SETS.klassik).glow +
        '">' +
        d3svg(r.sides, r.nat || (typeof r.total === 'number' ? r.total : 1), r.dset || 'klassik', {
          gold: r.crit && r.sides === 20,
          cracks: r.fumble && r.sides === 20,
          dead: r.fumble && r.sides === 20,
          thin: true
        }) +
        '</span>'
      : '';
  el.innerHTML =
    psig(p) +
    '<div><small>' +
    esc(p.char) +
    ' · ' +
    esc(r.label) +
    '</small><b class="' +
    (r.crit ? 'crit' : r.fumble ? 'fum' : '') +
    '">' +
    esc(r.total) +
    '</b></div>' +
    md;
  m.prepend(el);
  while (m.children.length > 3) m.lastElementChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 400);
  }, 7000);
  while (m.children.length > 3) m.lastChild.remove();
}
function campStatus() {
  if (hpEndBlocked())
    return '<p class="cstat bad">Kampfabschluss wartet auf Bestätigung. Nicht neu starten, bis der Abschluss übertragen wurde.</p>';
  if (isApp()) return appCampStatus();
  if (S.campErr === 'nodb')
    return '<p class="cstat bad">Der gemeinsame Tisch braucht eine Anmeldung bei Claude. In dieser Ansicht ist das nicht verfügbar – deine Würfe bleiben lokal.</p>';
  if (S.campErr === 'noaccess')
    return '<p class="cstat bad">Du kannst mitlesen, aber deine Würfe werden nicht geteilt: Dein Zugang erlaubt kein Schreiben. Die Person, die Fablecrown mit dir geteilt hat, muss dich als <b>Bearbeiter</b> einladen.</p>';
  if (S.campErr === 'fail')
    return '<p class="cstat bad">Verbindung zum Tisch unterbrochen. Lade die Seite neu, wenn es so bleibt.</p>';
  return (
    '<p class="cstat ok">● Verbunden' +
    (!S.share
      ? ' – du würfelst verdeckt'
      : S.secret
        ? ' – deine Würfe erscheinen nur bei der Spielleitung'
        : ' – deine Würfe werden geteilt') +
    '</p>' +
    SECRET_NOTE()
  );
}
function partyHtml() {
  const ps = players().sort((a, b) => cmpDe(a[1].char || '', b[1].char || ''));
  const dmP = S.meta.dm && S.table[S.meta.dm];
  const dmLine =
    dmP && dmOut(S.meta.dm)
      ? '<p class="hint pmdm">Spielleitung: <b>' +
        esc(dmP.pl || dmP.char || '?') +
        '</b>' +
        (S.meta.dm === UID ? ' (du)' : '') +
        '</p>'
      : '';
  if (!ps.length) return dmLine + '<p class="empty">Noch niemand am Tisch.</p>';
  return (
    dmLine +
    '<div class="party">' +
    ps
      .map(([uid, p]) => {
        const pct = p.hpMax && Number.isFinite(p.hp) ? Math.max(0, Math.min(100, (p.hp / p.hpMax) * 100)) : 0;
        return (
          '<div class="pm' +
          (uid === UID ? ' me' : '') +
          '">' +
          psig(p) +
          '<div class="pmb"><b>' +
          esc(p.char) +
          plLabel(p) +
          (uid === UID ? ' <small>(du)</small>' : '') +
          (typeof verDiff === 'function' && verDiff(uid, p) < 0
            ? ' <small class="verold" title="Ältere App-Version: bitte aktualisieren">⚠ alte App</small>'
            : '') +
          '</b><small>' +
          esc(p.clsName) +
          ' ' +
          esc(p.level) +
          ' · ' +
          esc(p.species) +
          '</small>' +
          (p.pas && (isDM() || !S.meta.dm)
            ? '<small class="pmpas" title="Passive Werte">Wahrn. <b>' +
              esc(p.pas[0]) +
              '</b> · Motiv <b>' +
              esc(p.pas[1]) +
              '</b> · Nachf. <b>' +
              esc(p.pas[2]) +
              '</b>' +
              (p.dv ? ' · Dunkelsicht <b>' + esc(p.dv) + ' m</b>' : '') +
              '</small>' +
              (isDM() && p.rs && ((p.rs.s || []).length || p.rs.p || (p.rs.r || []).length)
                ? '<details class="pmrs"><summary>Ressourcen</summary><small>' +
                  [
                    (p.rs.s || []).length
                      ? 'Plätze ' + p.rs.s.map((e) => esc(e[0]) + ': ' + esc(e[1]) + '/' + esc(e[2])).join(' · ')
                      : '',
                    p.rs.p ? 'Pakt (Grad ' + esc(p.rs.p[2]) + '): ' + esc(p.rs.p[0]) + '/' + esc(p.rs.p[1]) : '',
                    (p.rs.r || []).map((e) => esc(e[0]) + ' ' + esc(e[1]) + '/' + esc(e[2])).join(' · ')
                  ]
                    .filter(Boolean)
                    .join('<br>') +
                  '</small></details>'
                : '')
            : '') +
          '<div class="pmhp"><span>TP ' +
          esc(p.hp ?? '–') +
          '/' +
          esc(p.hpMax ?? '–') +
          (p.temp ? ' +' + esc(p.temp) : '') +
          '</span><span>RK ' +
          esc(p.ac) +
          '</span></div><div class="hpbar"><i style="width:' +
          pct +
          '%"></i></div>' +
          (p.cond && p.cond.length
            ? '<div class="pmc">' + p.cond.map((c) => '<span>' + esc(c) + '</span>').join('') + '</div>'
            : '') +
          (uid === S.meta.dm ? '<div class="pmc dm"><span>Spielleitung</span></div>' : '') +
          /* PO 8.12.: Geschichte des Helden für die Spielleitung */
          (isDM() && uid !== UID && typeof storyHas === 'function'
            ? '<button class="btn sm ghost pmstory" data-act="storyOpen" data-arg="' +
              esc(uid) +
              '">📜 Geschichte' +
              (storyHas(p.prof) ? '' : ' (noch leer)') +
              '</button>'
            : '') +
          (p.dead
            ? '<div class="pmdead"><b>Gefallen' +
              (p.deathFinal ? ' – Tod bestätigt' : ' – wartet auf Gnade') +
              '</b>' +
              (isDM()
                ? '<div class="chips"><button class="btn sm" data-act="mercy" data-arg="' +
                  esc(uid) +
                  '">Gnade zeigen</button>' +
                  (p.deathFinal
                    ? ''
                    : '<button class="btn sm ghost" data-act="doom" data-arg="' +
                      esc(uid) +
                      '">Tod bestätigen</button>') +
                  '</div>'
                : '') +
              '</div>'
            : '') +
          '</div></div>'
        );
      })
      .join('') +
    '</div>' +
    (isDM() && typeof storyGroupMd === 'function' && ps.some(([u]) => u !== UID)
      ? '<div class="chips"><button class="btn sm" data-act="storyExport" title="Alle Helden mit Geschichte, Werten und Fähigkeiten als Datei, z. B. zum Hochladen bei Claude">📜 Gruppe exportieren (für Claude)</button></div>'
      : '')
  );
}
/* V2 (PO 24.12.): Während des Kampfs ist der Tischkopf eine Zeile (Raum, Verbindung); alles Übrige liegt unter «⋯» */
const campHeadCls = () => (S.combat?.active ? ' infight' + (S.campHd ? ' hdopen' : '') : '');
const partyOpen = () => !S.combat?.active || players().some(([, p]) => p.dead);
function campHeadPaint() {
  /* nur der Tisch selbst: Abenteuer, Bestiarium und Hilfe tragen auch «camp» und verloren sonst ihre Gestaltung */
  const el = $('.camp .chmore')?.closest('.camp');
  if (!el) return;
  if (!S.combat?.active) S.campHd = false;
  el.className = 'camp' + campHeadCls();
  $('.chmore', el)?.setAttribute('aria-expanded', String(!!S.campHd));
  /* Lean 27.12.: Im Kampf zeigt die Reihenfolge TP, RK und Zustände; die Gruppe klappt beim Kampfbeginn einmal zu.
     Danach entscheidet der Tipp. Wartet jemand auf Gnade, geht sie von selbst auf. */
  const pd = $('.partyd', el);
  const mode = (S.combat?.active ? 'k' : 'r') + (players().some(([, p]) => p.dead) ? 'd' : '');
  if (pd && pd.dataset.mode !== mode) {
    if (pd.dataset.mode !== undefined || S.partyMode !== mode) pd.open = partyOpen();
    pd.dataset.mode = S.partyMode = mode;
  }
}
function renderCamp() {
  if (!S.camp && isApp()) return appJoinHtml();
  if (!S.camp) {
    return (
      '<div class="campjoin"><div class="hero-intro banner" style="' +
      bannerStyle('waldlaeufer') +
      '"><h1>Gemeinsamer Tisch</h1><p>Alle, die derselben Kampagne beitreten, sehen die Würfe der anderen live – und eine Übersicht der Gruppe mit TP, RK und Zuständen.</p></div>' +
      '<section class="panel"><h2>Kampagne beitreten</h2><p class="hint">Gib einen Namen ein, den alle in deiner Gruppe gleich schreiben, z. B. <b>schatten-von-valdris</b>. Wer zuerst beitritt, eröffnet den Tisch.</p><p class="hint">Datenschutz: Die Tischdaten liegen im Speicher dieser geteilten Seite. Wer den Link zur Seite und den Kampagnennamen kennt, kann mitlesen – wähle einen schwer erratbaren Namen (z. B. mit angehängten Zufallszeichen) und schreib nichts Vertrauliches in den Tisch.</p><div class="row"><label class="fld"><span>Kampagnenname</span><input type="text" id="campCode" placeholder="z. B. schatten-von-valdris" autocomplete="off"></label></div><div class="chips"><button class="btn big" data-act="campJoin">Beitreten</button></div>' +
      '<h3>So holst du deine Mitspieler dazu</h3><ol class="steps2"><li>Öffne oben rechts in Fablecrown das Menü <b>Teilen</b>.</li><li>Lade jeden Mitspieler per E-Mail als <b>Bearbeiter</b> ein. Nur dann dürfen ihre Würfe am Tisch erscheinen.</li><li>Alle öffnen Fablecrown, legen ihren Helden an und treten mit demselben Namen bei.</li></ol><p class="hint">Den Link und den Kampagnennamen kannst du danach per WhatsApp verschicken.</p><p class="hint">Jeder sieht nur seine eigenen Helden. Am Tisch geteilt werden Name, Klasse, TP, RK, Zustände, Würfe und für die Spielleitung die Geschichte mit Werten und Fähigkeiten.</p></section></div>'
    );
  }
  return (
    '<div class="camp' +
    campHeadCls() +
    '"><header class="shead"><div><h1>' +
    esc(S.camp) +
    '</h1><button class="btn sm ghost chmore" data-act="campHead" aria-label="Tisch: Einstellungen und Einladen" aria-expanded="' +
    !!S.campHd +
    '">⋯</button><div id="campStat">' +
    campStatus() +
    '</div>' +
    myNameLine() +
    '<div id="dmBox" class="dmbox">' +
    dmHtml() +
    '</div></div><div class="sctl">' +
    chip(
      S.share,
      !S.share ? 'Verdeckt würfeln' : S.secret ? 'Würfe nur bei der SL' : 'Würfe teilen: an',
      'data-act="campShare" title="Antippen zum Wechseln: alle sehen – nur bei der Spielleitung angezeigt – niemand sieht. Hinweis: Im Raum sind die Würfe verschlüsselt, aber nicht vor Mitspielern mit eigener Technik geschützt. Für echte Geheimnisse verdeckt würfeln."'
    ) +
    '<button class="btn ghost" data-act="campLeave" data-confirm="Tisch verlassen? Zurück kommst du nur mit dem Raumcode «' +
    esc(S.camp) +
    '».">Verlassen</button></div></header>' +
    (players().length
      ? '<details class="invbar small"><summary>Mitspieler einladen</summary>' + inviteHtml() + '</details>'
      : '<div class="invbar"><span class="hint" style="margin:0">Mitspieler einladen:</span>' +
        inviteHtml() +
        '</div>') +
    '<section class="blk fight" id="fightBox">' +
    fightHtml() +
    '</section>' +
    '<div id="dmTools">' +
    dmTools() +
    '</div>' +
    '<div class="cols"><details class="blk partyd"' +
    (partyOpen() ? ' open' : '') +
    '><summary><h2>Die Gruppe <small>' +
    players().length +
    '</small></h2></summary><div id="partyBox">' +
    partyHtml() +
    '</div></details><section class="blk"><h2>Würfe am Tisch</h2><div id="tableBox">' +
    tableBox(12) +
    '</div></section></div></div>'
  );
}
function tableBox(n) {
  const all = tableRolls();
  const plist = Object.entries(S.table).map(([uid, p]) => [uid, p.char]);
  const list = S.logFilter === 'all' ? all : all.filter((r) => r.uid === S.logFilter);
  const shown = S.logOpen ? list : list.slice(0, n);
  let h = '';
  if (S.logOpen && plist.length > 1)
    h +=
      '<div class="chips lf">' +
      chip(S.logFilter === 'all', 'Alle', 'data-act="logFilter" data-arg="all"') +
      plist
        .map(([uid, name]) => chip(S.logFilter === uid, esc(name), 'data-act="logFilter" data-arg="' + esc(uid) + '"'))
        .join('') +
      '</div>';
  h += '<ul id="tablelog" class="log tlog' + (S.logOpen ? ' open' : '') + '">' + rollItems(shown) + '</ul>';
  if (list.length > n || S.logOpen)
    h +=
      '<button class="link more" data-act="logOpen">' +
      (S.logOpen ? 'Weniger anzeigen' : 'Alle ' + list.length + ' Würfe anzeigen') +
      '</button>';
  return h;
}
function rollItems(r) {
  if (!r.length) return '<li class="empty">Noch keine Würfe am Tisch. Sobald jemand würfelt, erscheint es hier.</li>';
  return r
    .map(
      (x) =>
        '<li class="' +
        (x.me ? 'me' : '') +
        '">' +
        sigil({ name: x.who, cls: x.cls, portrait: x.portrait, portraitImg: x.pimg }) +
        '<div><span><b class="who">' +
        esc(x.who) +
        '</b> · ' +
        esc(x.label) +
        '</span><small>' +
        esc(x.detail) +
        ' · ' +
        ago(x.t) +
        '</small></div><b class="tot' +
        (x.crit ? ' crit' : x.fumble ? ' fum' : '') +
        '">' +
        esc(x.total) +
        '</b></li>'
    )
    .join('');
}
/* Ein Kasten wird nur neu aufgebaut, wenn sich sein Inhalt wirklich geändert hat (jede Meldung eines Mitspielers löst paintCamp aus) */
function boxHtml(el, h) {
  if (el._hb === h) return false;
  el.innerHTML = h;
  el._hb = h;
  return true;
}
function paintCamp() {
  applyTheme();
  campHeadPaint();
  let chg = false;
  const dmb = $('#dmBox');
  if (dmb) chg = boxHtml(dmb, dmHtml()) || chg;
  const dmt = $('#dmTools');
  if (dmt) {
    const ae = document.activeElement;
    if (!(ae && dmt.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')))
      if (boxHtml(dmt, dmTools())) {
        chg = true;
        if (typeof giftRestore === 'function') giftRestore();
      }
  }
  checkMercy();
  const an = $('#advAns');
  if (an && typeof advAnsHtml === 'function' && an.innerHTML !== advAnsHtml()) an.innerHTML = advAnsHtml();
  const b = $('#partyBox');
  if (b) chg = boxHtml(b, partyHtml()) || chg;
  const c = $('#campStat');
  if (c) chg = boxHtml(c, campStatus()) || chg;
  const t = $('#tableBox');
  if (t) chg = boxHtml(t, tableBox(S.view === 'camp' ? 12 : 6)) || chg;
  const f = $('#fightBox');
  if (f) {
    const ae = document.activeElement;
    const typing = ae && f.contains(ae) && ((ae.tagName === 'INPUT' && ae.value) || ae.tagName === 'SELECT');
    if (!typing) chg = boxHtml(f, fightHtml()) || chg;
  }
  if (chg && typeof addHelp === 'function') {
    try {
      addHelp();
    } catch (e) {}
  }
  paintTurn();
  sheetFight();
  sheetGive();
  if (typeof effSyncMine === 'function') effSyncMine();
}
/* NT-04 (Nutzertest 24.12.): Der Bogen zeigte nach dem Kampfende weiter «Kampf am Tisch · dein Zug» mit alten Gegnern; auch
   Verstärkung oder ein Weiterschalten der SL kam in Zugleiste und Zielliste nicht an. Neu gezeichnet wird nur bei Änderung. */
let sheetFightSig = null,
  turnEndAt = 0,
  sheetGiveSig = '';
/* NT-40 (Nutzertest 24.12.): nach dem Neuladen im Reiter «Ausrüstung» fehlten die ⇄-Knöpfe, bis man einen Reiter antippte */
function sheetGive() {
  if (typeof giveTargets !== 'function') return;
  const sig = S.camp + ':' + giveTargets().map(([u]) => u);
  if (sig === sheetGiveSig) return;
  const ae = document.activeElement;
  if (S.view === 'sheet' && ['gear', 'alle'].includes(S.mg) && !S.modal && !promptOpen()) {
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return; /* beim Tippen nicht neu zeichnen, später */
    sheetGiveSig = sig;
    render();
  } else sheetGiveSig = sig;
}
function sheetFight() {
  if (typeof turnBlock !== 'function' || typeof onlineFight !== 'function') return;
  const on = onlineFight();
  const sig = on
    ? JSON.stringify([
        S.combat.id,
        offTurn(),
        order().map((x) => [x.key, x.name, x.cond, x.npc && x.hpMax > 0 && x.hp <= 0])
      ])
    : '';
  if (sig === sheetFightSig) return;
  const el = document.querySelector('.turnblk'),
    ch = S.view === 'sheet' && S.chars[S.cur];
  if (el && ch) {
    if (el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT')
      return; /* offene Zielliste: später */
    el.outerHTML = turnBlock(derive(ch, S.hb));
    if (typeof addHelp === 'function') addHelp();
  }
  sheetFightSig = sig;
}

/* ---------- Tod, Spielleitung & Gnade ---------- */
let metaUnsub = null;
const metaRef = () => DB.doc('camp/' + S.camp + '/state/meta');
const isDM = () => !!(S.camp && UID && S.meta.dm === UID);
/* Die Spielleitung kämpft nicht mit – ausser sie schaltet „Ich spiele selbst mit“ ein */
const dmOut = (uid) => !!(S.meta && S.meta.dm && String(uid) === String(S.meta.dm) && !S.meta.dmPlays);
const players = () => Object.entries(S.table || {}).filter(([u]) => !dmOut(u));
function knockOut(P) {
  delete P.hxForms;
  delete P.hxThread;
  fxSet(P, 'hxSwarmView', false);
  fxSet(P, 'hxSwarmCloud', false);
  condEnsure(P);
  P.condDown = true;
  P.condManual = condKeys(P.condManual.concat('prone'));
  condRebuild(P);
  if (P.conc) endConc(P);
  P.raging = false;
  P.rageKeep = false;
  P.ws = null;
  delete P.wsLeft;
  P.stable = false;
  pushLog({
    label: '0 Trefferpunkte',
    total: '0',
    detail: 'Du bist bewusstlos und liegst am Boden. Ab jetzt: Todesrettungswürfe.'
  });
}
function wakeUp(P) {
  P.stable = false;
  const legacy = !Array.isArray(P.condManual);
  condEnsure(P);
  if (legacy) P.condManual = P.condManual.filter((k) => k !== 'unconscious');
  P.condDown = false;
  condRebuild(P);
}
function fall(P) {
  if (P.dead) return;
  delete P.hxForms;
  delete P.hxThread;
  fxSet(P, 'hxSwarmView', false);
  fxSet(P, 'hxSwarmCloud', false);
  if (P.conc) endConc(P);
  P.ws = null;
  delete P.wsLeft;
  P.dead = true;
  P.deadAt = Date.now();
  P.deathFinal = false;
  setTimeout(() => {
    render();
    window.scrollTo(0, 0);
  }, 900);
}
function subMeta() {
  if (metaUnsub) {
    try {
      metaUnsub();
    } catch (e) {}
    metaUnsub = null;
  }
  if (!DB || !S.camp) return;
  const camp = S.camp;
  metaPendLoad();
  try {
    metaUnsub = metaRef().onSnapshot(
      (snap) => {
        if (S.camp !== camp) return;
        const raw = snap && snap.exists ? metaPendMerge(snap.data()) : null;
        const chk = validateMetaDoc(!!(snap && snap.exists), raw);
        if (!chk.ok) {
          nvWarn('Rundenstand');
          return;
        }
        const wasDm = isDM();
        S.meta = Object.assign({ dm: null, mercy: {} }, chk.doc || {});
        S.metaMissing = !(snap && snap.exists);
        if (chk.doc && S.meta.dm === UID) {
          slBakPut('meta', raw);
          /* bestehende Runden: Namen der SL nachtragen, damit Spieler nicht «unbekannt» sehen */
          const nm = dmOwnName();
          if (nm && S.meta.dmName !== nm) setTimeout(() => isDM() && saveMeta({ dmName: nm }), 0);
        } else if (chk.doc && S.meta.dm) slBakDrop();
        else if (S.metaMissing) slRestoreSoon();
        /* B-01: die bisherige SL erfährt, dass jemand anderes übernommen hat */
        if (wasDm && S.meta.dm && S.meta.dm !== UID) {
          bannerToast('Spielleitung gewechselt', dmLabel('Ein anderes Gerät') + ' leitet jetzt die Runde.');
        }
        S.combatMetaReady = true;
        const waiting = S.combatMetaWait || [];
        S.combatMetaWait = [];
        for (const c of waiting) hpAcceptCombat(c);
        hpRetryEnd();
        applyMercy();
        applyMeta();
        paintCamp();
      },
      () => {}
    );
  } catch (e) {
    metaUnsub = null;
  }
}
/* N-01/N-02 (Grossaudit): Tischdaten der SL (Beute, Rast, Proben, Handouts) gehen mit QoS 0 raus – auf einer tauben Leitung
   oder beim Neuladen ohne Netz still verloren. Deshalb je Raum vormerken (hb_metaq:<Raum>, höchstens 12 h), bis der Server
   sie zurückmeldet. Kommt nach dem Wiederverbinden der alte Stand, gilt die Vormerkung und wird einmal neu gesendet.
   Hat inzwischen jemand anderes die Spielleitung, verfällt sie. */
const META_Q = 'hb_metaq:',
  META_Q_MS = 12 * 3600e3;
let metaPend = null,
  netEpoch = 0,
  netOnlineAt = 0;
/* N-06 (Grossaudit): Ohne Netz nichts auf Vorrat senden – die Warteschlange überschriebe sonst beim Verbinden den Stand einer
   SL, die inzwischen übernommen hat. netSettled: verbunden, und der Stand vom Server hatte Zeit anzukommen. */
const NET_SETTLE_MS = 4000;
const netOnline = () => typeof HBDB === 'undefined' || DB !== HBDB || HBNET.state === 'online';
const netSettled = () => netOnline() && Date.now() - netOnlineAt >= NET_SETTLE_MS;
/* Hat der Server keinen Rundenstand mehr, kommt nach dem Verbinden keiner an: dann den eigenen mit der Vormerkung senden */
function metaPendFallback() {
  if (!metaPend || metaPend.net === netEpoch || !DB || !netSettled() || !isDM()) return;
  metaPend.net = netEpoch;
  metaRef()
    .set(S.meta)
    .catch(() => {});
}
function metaPendLoad() {
  metaPend = null;
  try {
    const o = JSON.parse(localStorage.getItem(META_Q + S.camp) || 'null');
    if (o && nvPlain(o.patch) && o.uid === UID && Date.now() - (+o.t || 0) < META_Q_MS)
      metaPend = Object.assign(o, { net: -1 });
  } catch (e) {}
}
function metaPendSet(patch) {
  if (patch)
    metaPend = {
      uid: UID,
      t: Date.now(),
      net: netEpoch,
      patch: Object.assign({}, metaPend && metaPend.patch, JSON.parse(JSON.stringify(patch)))
    };
  else metaPend = null;
  try {
    if (metaPend) localStorage.setItem(META_Q + S.camp, JSON.stringify(metaPend));
    else localStorage.removeItem(META_Q + S.camp);
  } catch (e) {}
}
/* Stand vom Server gegen die Vormerkung: bestätigt, verfallen oder noch offen (dann mit den eigenen Änderungen) */
function metaPendMerge(raw) {
  if (!metaPend || !nvPlain(raw)) return raw;
  const p = metaPend.patch;
  const same = (k) => JSON.stringify(raw[k] ?? null) === JSON.stringify(p[k] ?? null);
  if (Object.keys(p).every(same) || (raw.dm !== UID && !(!raw.dm && p.dm === UID))) {
    metaPendSet(null);
    return raw;
  }
  const next = Object.assign({}, raw, p);
  if (metaPend.net !== netEpoch && netOnline()) {
    metaPend.net = netEpoch;
    metaRef()
      .set(next)
      .catch(() => {});
  }
  return next;
}
async function saveMeta(patch) {
  if (hpAuthorityMode() && S.combat?.active && Object.hasOwn(patch, 'dm') && patch.dm !== S.meta.dm) {
    bannerToast(
      'Spielleitung im laufenden Kampf',
      'Bitte den Kampf zuerst abschliessen. Danach kann die Spielleitung wechseln.'
    );
    return;
  }
  const next = Object.assign({}, S.meta, patch);
  if (next.dm === undefined) next.dm = null;
  /* Nutzertest 15.12.: eine SL ohne eigenen Helden schreibt kein Spielerdokument – ihr Name steht darum in meta */
  if (Object.hasOwn(patch, 'dm')) next.dmName = patch.dm === UID ? dmOwnName() : '';
  if (!next.mercy) next.mercy = {};
  S.meta = next;
  metaPendSet(next.dm === UID ? Object.assign({}, patch, 'dm' in patch ? { dmName: next.dmName } : {}) : null);
  paintCamp();
  /* N-06: ohne Netz nur vormerken; gesendet wird nach dem Abgleich mit dem Server. Eine ausdrückliche Übernahme geht wie bisher raus. */
  if (metaPend && !('dm' in metaPend.patch) && !netOnline()) return;
  try {
    await metaRef().set(next);
  } catch (e) {
    S.campErr = 'noaccess';
    paintCamp();
  }
}
function applyMercy() {
  const ch = cur();
  if (!ch || !UID) return;
  const P = ch.play;
  const m = S.meta.mercy[UID];
  if (!P.dead || !m || m.deadAt !== P.deadAt || m.applied === P.deadAt) return;
  if (m.d === 'mercy') {
    P.dead = false;
    P.deathFinal = false;
    P.hp = Math.max(1, P.hp || 0);
    P.ds = [0, 0];
    wakeUp(P);
    bannerToast('Die Spielleitung zeigt Gnade', ch.name + ' kehrt mit 1 TP zurück.');
  }
  if (m.d === 'death') {
    P.deathFinal = true;
    bannerToast('Der Tod ist endgültig', ch.name + ' ist gefallen.');
  }
  m.applied = P.deadAt;
  commit();
}
function checkMercy() {
  if (!isDM()) {
    S.mercyQ = [];
    return;
  }
  const q = Object.entries(S.table)
    .filter(([uid, p]) => p.dead && !p.deathFinal && !(S.meta.mercy[uid] && S.meta.mercy[uid].deadAt === p.deadAt))
    .map(([uid]) => uid);
  S.mercyQ = q;
  const m = $('#modal');
  if (q.length && (m.hidden || S.modal === 'mercy')) {
    const uid = q[0],
      p = S.table[uid];
    S.modal = 'mercy';
    m.innerHTML =
      '<div class="dlg mercy" role="alertdialog" aria-modal="true" aria-labelledby="mercyT">' +
      psig(p) +
      '<h2 id="mercyT">Gnade zeigen?</h2><p><b>' +
      esc(p.char) +
      '</b> (' +
      esc(p.clsName) +
      ' ' +
      esc(p.level) +
      ') hat den dritten Todesrettungswurf verfehlt und ist gefallen.</p><p class="hint">Zeigst du Gnade, kehrt der Held mit 1 TP zurück. Sonst bleibt sein Bogen gesperrt – du kannst ihn später in der Gruppenübersicht trotzdem noch zurückholen.</p><div class="chips"><button class="btn ghost" data-act="doom" data-arg="' +
      esc(uid) +
      '">Der Tod ist endgültig</button><button class="btn big" data-act="mercy" data-arg="' +
      esc(uid) +
      '">Gnade zeigen</button></div></div>';
    m.hidden = false;
  } else if (!q.length && S.modal === 'mercy') {
    m.hidden = true;
    S.modal = null;
  }
}
function decide(uid, d) {
  const p = S.table[uid];
  if (!p) return;
  const mercy = Object.assign({}, S.meta.mercy, { [uid]: { d, deadAt: p.deadAt, t: Date.now() } });
  saveMeta({ mercy });
  if (S.modal === 'mercy') {
    $('#modal').hidden = true;
    S.modal = null;
  }
  pushLog({
    label: d === 'mercy' ? 'Gnade für ' + p.char : 'Tod von ' + p.char,
    total: d === 'mercy' ? '✓' : '†',
    detail: d === 'mercy' ? 'Kehrt mit 1 TP zurück' : 'Der Tod ist endgültig'
  });
}
function dmOwnName() {
  const ch = cur();
  return String((typeof myName === 'function' && myName()) || (ch && ch.name) || '').slice(0, 60);
}
/* Anzeigename der Spielleitung: Spielerdokument, sonst der in meta gespeicherte Name */
function dmLabel(fallback) {
  const dm = S.meta.dm,
    p = dm && S.table[dm];
  return (p && p.pl) || S.meta.dmName || (p && p.char) || fallback;
}
function dmHtml() {
  if (!S.camp) return '';
  const dm = S.meta.dm;
  if (isDM())
    return (
      '<span class="dmlbl">Du leitest die Runde</span> <button class="link" data-act="dmDrop" data-confirm="Spielleitung abgeben? Danach kann jemand anderes am Tisch sie übernehmen."' +
      (hpAuthorityMode() && S.combat?.active ? ' disabled' : '') +
      '>abgeben</button> · <label class="chk dmplay" title="Nur wenn du als Spielleitung auch einen eigenen Helden im Kampf führst"><input type="checkbox" id="dmPlays"' +
      (S.meta.dmPlays ? ' checked' : '') +
      '> Ich spiele selbst mit</label>'
    );
  return (
    '<span class="dmlbl">Spielleitung: ' +
    (dm ? esc(dmLabel('unbekannt')) : 'noch niemand') +
    '</span> <button class="link" data-act="dmTake"' +
    (hpAuthorityMode() && S.combat?.active ? ' disabled' : '') +
    '>' +
    (dm ? 'übernehmen' : 'Ich leite die Runde') +
    '</button>' +
    /* Nutzertest 24.12.: ein Tippfehler im Raumcode führt still in einen leeren Raum */
    (!dm &&
    (typeof HBNET === 'undefined' || HBNET.state === 'online') &&
    !Object.keys(S.table || {}).some((id) => id !== UID)
      ? '<p class="alone">Hier ist noch niemand. Bist du zu früh, oder stimmt der Raumcode nicht? Vergleiche ihn mit der Einladung. Falls er falsch ist: «Verlassen» und neu beitreten.</p>'
      : '')
  );
}
function fallenHtml(ch, c) {
  const P = ch.play;
  const inCamp = !!S.camp;
  return (
    '<div class="fallencard"><div class="stone">' +
    sigil(ch) +
    '<h1>' +
    esc(ch.name.replace(/^Beispiel:\s*/, '')) +
    '</h1><p class="ep">' +
    c.classLabel +
    ' · ' +
    c.sp.name +
    '</p><p class="rip">Gefallen</p>' +
    '<p>' +
    (P.deathFinal
      ? 'Die Spielleitung hat entschieden: Der Tod ist endgültig. Nur sie kann deinen Helden noch zurückholen.'
      : inCamp
        ? 'Dein Bogen ist gesperrt. Die Spielleitung entscheidet jetzt, ob sie Gnade zeigt.'
        : 'Dein Bogen ist gesperrt. Nur die Spielleitung darf deinen Helden zurückholen – tritt dazu einer Kampagne bei.') +
    '</p>' +
    (inCamp
      ? '<p class="wait">' + (P.deathFinal ? '' : '<span class="pulse"></span> Warte auf die Spielleitung …') + '</p>'
      : '<details class="dmonly"><summary>Ich bin selbst die Spielleitung</summary><p class="hint">Ohne Kampagne gibt es keine zweite Person, die entscheiden kann. Nur benutzen, wenn du die Runde leitest.</p><button class="btn sm" data-act="selfMercy">Gnade zeigen (1 TP)</button></details>') +
    '<div class="chips"><button class="btn ghost" data-act="view" data-arg="heroes">Anderen Helden wählen</button>' +
    (inCamp ? '<button class="btn ghost" data-act="view" data-arg="camp">Zur Kampagne</button>' : '') +
    '</div></div></div>'
  );
}

/* ---------- Kampf & Initiative ---------- */
let combatUnsub = null,
  wasMyTurn = false;
/* Inhalt eines Kampfstands ohne Verwaltungsfelder – nur echte Unterschiede lösen ein Zusammenführen aus (sonst schaukeln sich Geräte auf) */
const combatSig = (c) => {
  const x = Object.assign({}, c);
  delete x.rev;
  delete x.w;
  delete x.t;
  return JSON.stringify(x);
};
const combatRef = () => DB.doc('camp/' + S.camp + '/state/combat');
/* QA-01: eigenes, unveränderliches retained-Dokument je Buchung. Der gemeinsame
   Kampf-Snapshot ist eine zusätzliche Kopie, nicht mehr die einzige Übertragung.
   Lokale Buchung vor Anzeige dauerhaft ablegen; Wiederholung benutzt dieselbe ID. */
let hpUnsub = null,
  hpScope = '',
  hpSent = new Set(),
  hpInbox = new Map(),
  hpAwaitSnapshot = null,
  hpAwaitTimer = null;
const hpClosing = new Map(),
  hpClosedSeen = new Set(),
  hpClosedPending = new Map();
const hpScopeOf = (camp, fight) => (camp && fight ? 'camp/' + camp + '/hp/' + fight + '/ops' : '');
const hpDiskPrefix = (scope) => 'hb_hp_tx_v1:' + scope + ':';
// Bestätigte Kampfabschlüsse sind getrennt vom bereinigten TP-Journal dauerhaft markiert.
const hpClosedDiskKey = (scope) => 'hb_hp_closed_v1:' + scope;
function hpIsClosed(scope) {
  if (!scope) return false;
  if (hpClosedSeen.has(scope) || hpClosedPending.has(scope)) return true;
  try {
    return localStorage.getItem(hpClosedDiskKey(scope)) === '1';
  } catch (e) {
    hpWarn();
    return false;
  }
}
function hpLocalOps(scope) {
  if (!scope || !DB?.hpTransactions) return [];
  const out = [],
    prefix = hpDiskPrefix(scope);
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(prefix)) continue;
    const entry = JSON.parse(localStorage.getItem(k));
    const op = hpTxValidate(entry.op);
    if (typeof entry.ack !== 'boolean' || k !== prefix + op.id) throw new NvErr('TP-Journal-ID');
    out.push(op);
  }
  return hpTxUnion(out);
}
// Empfangene Segmente sind auch auf dem Gerät wiederherstellbar. Bei Platzmangel
// bleibt die Nachricht im Speicher/Netz und der Benutzer erhält eine Warnung.
function hpRemember(scope, ops, confirmed = true) {
  const prefix = hpDiskPrefix(scope);
  for (const op of ops) {
    try {
      const key = prefix + op.id,
        raw = localStorage.getItem(key);
      if (raw) {
        const old = JSON.parse(raw);
        if (JSON.stringify(hpTxValidate(old.op)) !== JSON.stringify(op)) throw new NvErr('Widersprüchliche TP-ID');
        if (old.ack === true) continue;
      }
      const value = JSON.stringify({ op, ack: confirmed });
      localStorage.setItem(key, value);
      if (localStorage.getItem(key) !== value) throw new NvErr('TP-Speicher');
    } catch (e) {
      hpWarn();
    }
  }
}
/* Nur ein bestätigter Abschlussmarker räumt das Journal des alten Kampfs auf.
   Nicht bestätigte lokale Buchungen bleiben für eine spätere Diagnose erhalten. */
function hpConfirmClosed(c) {
  if (!DB?.hpTransactions || !c?.hpClosed || (c.active && c.id === c.hpClosed)) return;
  const scope = hpScopeOf(S.camp, c.hpClosed);
  if (!scope || hpClosedSeen.has(scope)) return;
  // Keep the observed closure in memory while persistent storage is failing.
  // No journal or retained message may be deleted before the marker is durable.
  hpClosedPending.set(scope, c);
  try {
    const k = hpClosedDiskKey(scope);
    localStorage.setItem(k, '1');
    if (localStorage.getItem(k) !== '1') throw new NvErr('Kampfabschluss-Speicher');
  } catch (e) {
    hpWarn();
    return;
  } // ohne dauerhaft bestätigten Abschluss keine Journalbereinigung
  try {
    const prefix = hpDiskPrefix(scope),
      keys = [];
    let pending = false;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) keys.push(k);
    }
    for (const k of keys) {
      try {
        const e = JSON.parse(localStorage.getItem(k));
        if (e.ack === true && k === prefix + hpTxValidate(e.op).id) localStorage.removeItem(k);
        else pending = true;
      } catch (e) {
        pending = true;
      }
    }
    if (pending)
      bannerToast(
        'Offene TP-Buchung im beendeten Kampf',
        'Nicht bestätigte Buchungen bleiben auf diesem Gerät erhalten. Bitte die Spielleitung informieren.'
      );
    hpClosedPending.delete(scope);
    hpClosedSeen.add(scope);
    if (hpClosedSeen.size > 100) hpClosedSeen.delete(hpClosedSeen.values().next().value);
  } catch (e) {
    hpWarn();
  }
  const closing = hpClosing.get(scope);
  if (closing && c.w === UID) {
    hpClosing.delete(scope);
    for (const id of closing)
      DB.hpTransactions(scope)
        .doc(id)
        .delete()
        .catch(() => hpWarn());
  }
}
function hpRetryClosed() {
  for (const [scope, c] of hpClosedPending) if (scope === hpScopeOf(S.camp, c.hpClosed)) hpConfirmClosed(c);
}
let hpLegacyWarning = 0;
function hpWarnLegacy() {
  if (Date.now() - hpLegacyWarning < 30000) return;
  hpLegacyWarning = Date.now();
  bannerToast(
    'Unterschiedliche App-Versionen',
    'Für gemeinsame TP-Buchungen müssen alle Geräte aktualisiert sein. Alte TP-Nachrichten werden nicht übernommen; bitte alte Kämpfe vor dem Update abschliessen.'
  );
}
function hpIncompatible() {
  return (
    !!DB?.hpTransactions &&
    Object.entries(S.table || {}).some(
      ([id, p]) => id !== UID && p.hpProtocol !== 7 && Math.abs(Date.now() - (p.t || 0)) < 120000
    )
  );
}
function hpCheckPeers() {
  if (hpIncompatible()) hpWarnLegacy();
}
function hpWarn(error) {
  if (error instanceof HpEffectCapacityErr) {
    bannerToast(
      'Effektlimit überschritten',
      'Der neue Kampfstand wurde nicht übernommen. Bitte die Spielleitung informieren und die Effekte und Erinnerungen abgleichen.'
    );
    return;
  }
  if (error instanceof HpCapacityErr) {
    bannerToast(
      'Gegnerlimit überschritten',
      'Der letzte gültige Kampfstand bleibt erhalten. Bitte die Spielleitung informieren und die konkurrierenden Gegnerbuchungen abgleichen.'
    );
    return;
  }
  bannerToast(
    'TP-Buchung nicht synchronisiert',
    'TP-Journal oder Gerätespeicher nicht verfügbar. Bitte die Spielleitung informieren und den Kampfstand prüfen.'
  );
}
function hpPublish(scope, ops, force = false) {
  if (!DB?.hpTransactions || !scope) return;
  for (const op of ops) {
    const key = scope + ':' + op.id;
    if (!force && hpSent.has(key)) continue;
    hpSent.add(key);
    try {
      DB.hpTransactions(scope)
        .doc(op.id)
        .set(op)
        .catch(() => {
          hpSent.delete(key);
          hpWarn();
        });
    } catch (e) {
      hpSent.delete(key);
      hpWarn();
    }
  }
}
function hpRepublish() {
  hpRetryClosed();
  hpRetryEnd();
  const c = hpAwaitSnapshot || S.combat;
  if (!hpScope || !c?.active || hpScope !== hpScopeOf(S.camp, c.id)) return;
  try {
    hpPublish(hpScope, hpTxUnion(hpLocalOps(hpScope), c.hpOps), true);
  } catch (e) {
    hpWarn();
  }
}
function hpStop(clearPending = true) {
  if (hpUnsub)
    try {
      hpUnsub();
    } catch (e) {}
  if (hpScope && DB?.forgetHp) DB.forgetHp(hpScope);
  hpUnsub = null;
  hpScope = '';
  hpSent.clear();
  hpInbox.clear();
  if (clearPending) {
    S.combatMergeBase = null;
    hpAwaitSnapshot = null;
    clearTimeout(hpAwaitTimer);
    hpAwaitTimer = null;
  }
}
function hpWaitRetry() {
  clearTimeout(hpAwaitTimer);
  hpAwaitTimer = null;
  if (!hpAwaitSnapshot || typeof sendHello !== 'function') return;
  hpAwaitTimer = setTimeout(() => {
    if (hpAwaitSnapshot) {
      try {
        sendHello(true);
      } catch (e) {
        hpWarn();
      }
      hpWaitRetry();
    }
  }, 5000);
}
function hpMergeSnapshot(c, prev) {
  if (!c?.active) return c;
  const same = prev?.id === c.id && prev.active;
  /* Nur Protokoll 7; Protokoll 6 (dev.118–dev.197) wird seit PO 30.11. nicht mehr angenommen */
  if (DB?.hpTransactions && same && prev.hpOps?.length && c.hpProtocol !== 7) hpWarnLegacy();
  const scope = hpScopeOf(S.camp, c.id);
  let local = [];
  try {
    local = hpLocalOps(scope);
  } catch (e) {
    hpWarn();
  }
  const ops = hpTxUnion(c.hpOps, same ? prev.hpOps : null, local, scope === hpScope ? [...hpInbox.values()] : []);
  if (c.hpManifest) {
    const known = new Set(ops.map((x) => x.id));
    if (c.hpManifest.some((seg) => seg.some((id) => !known.has(id)))) return undefined;
  }
  let ready = { ...c, hpOps: ops };
  delete ready.hpManifest;
  // Old snapshots have no structural operations. Only equal-revision sibling
  // snapshots can be reconciled without inventing historical removals.
  if (same && c.rev === prev.rev && !ops.some((x) => x.npcPatch?.length) && c.w !== prev.w) {
    const preferred = String(c.w || '') >= String(prev.w || '') ? c : prev,
      other = preferred === c ? prev : c;
    const m = new Map((other.npcs || []).map((n) => [n.id, n]));
    for (const n of preferred.npcs || []) m.set(n.id, n);
    const retired = new Set(ops.flatMap((o) => o.retiredTargets || []));
    ready.npcs = [...m.values()]
      .filter((n) => !retired.has(n.id))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  try {
    return hpTxProject(ready);
  } catch (e) {
    if ((e instanceof HpCapacityErr || e instanceof HpEffectCapacityErr) && DB?.hpTransactions)
      hpRemember(scope, ops, false);
    throw e;
  }
}
function hpRemoteDeath(prev, next) {
  if ((next?.hpInvalidTransfers || []).some((id) => !(prev?.hpInvalidTransfers || []).includes(id)))
    bannerToast(
      'Befall: Weiterziehen korrigiert',
      'Eine verspätete Buchung hat den Tod aufgehoben. Befall und Zugbindung wurden neu berechnet. Bereits ausgeführte Folgeaktionen bitte mit der Spielleitung prüfen.'
    );
  if (!prev?.active || !next?.active || prev.id !== next.id || typeof hxBlightDie !== 'function') return;
  const dead = (prev.npcs || []).filter(
    (n) =>
      n.hp > 0 &&
      (next.npcs || []).some((x) => x.id === n.id && x.hp === 0) &&
      (prev.effects || []).some((e) => hxBlightDie(e) && e.tgt === 'n:' + n.id && e.left > 0)
  );
  const me = typeof cur === 'function' ? cur() : null,
    mine =
      me &&
      dead.find((n) =>
        (prev.effects || []).some((e) => hxBlightDie(e) && e.src === 'p:' + UID && e.tgt === 'n:' + n.id)
      );
  if (mine) {
    /* Trägt die SL den Schaden ein, kam die Frage nach der Weitergabe nie (Grossprüfung) */
    const c = derive(me, S.hb);
    if (c.lv('hxblight') >= 3 && c.subOf('hxblight') === 'spread')
      setTimeout(() => hxBlightDeath(me, 'n:' + mine.id, prev.effects || []), 60);
    return;
  }
  if (dead.length)
    bannerToast(
      'Befall: Ziel auf 0 TP',
      'Bei gemeinsam verbuchtem Schaden mögliche Weitergabe und Zugbindung am Spieltisch prüfen.'
    );
}
function hpSync(c) {
  const scope = c?.active ? hpScopeOf(S.camp, c.id) : '';
  if (scope === hpScope) return;
  hpStop(false);
  if (!scope) return;
  hpScope = scope;
  if (!DB?.hpTransactions) return;
  try {
    hpUnsub = DB.hpTransactions(scope).onSnapshot((snap) => {
      if (hpScope !== scope) return;
      try {
        const ops = [];
        for (const d of snap.docs) {
          try {
            const x = hpTxValidate(d.data());
            if (d.id !== x.id) throw new NvErr('TP-Journal-ID');
            const prior = hpInbox.get(x.id);
            if (prior && JSON.stringify(prior) !== JSON.stringify(x)) throw new NvErr('TP-ID-Konflikt');
            hpInbox.set(x.id, x);
            ops.push(x);
          } catch (e) {
            nvWarn('TP-Journal');
          }
        }
        hpRemember(scope, ops);
        if (hpAwaitSnapshot && scope === hpScopeOf(S.camp, hpAwaitSnapshot.id)) {
          hpAcceptCombat(hpAwaitSnapshot);
          if (hpAwaitSnapshot) return;
        }
        if (!S.combat?.active || scope !== hpScopeOf(S.camp, S.combat.id)) return;
        const prev = S.combat,
          next = hpTxProject(prev, ops);
        if (combatSig(prev) !== combatSig(next)) {
          S.combat = next;
          hpRemoteDeath(prev, next);
          paintCamp();
        }
      } catch (e) {
        hpWarn(e);
      }
    }, hpWarn);
    hpRepublish();
  } catch (e) {
    hpWarn();
  }
}
function hpNewId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
}
function hpWriteOp(scope, op) {
  if (scope && DB?.hpTransactions) {
    const key = hpDiskPrefix(scope) + op.id,
      raw = JSON.stringify({ op, ack: false });
    if (localStorage.getItem(key) !== null) throw new NvErr('TP-ID bereits vorhanden');
    try {
      localStorage.setItem(key, raw);
      if (localStorage.getItem(key) !== raw) throw new Error('TP-Speicher');
    } catch (e) {
      try {
        localStorage.removeItem(key);
      } catch (ignore) {}
      throw e;
    }
  }
  hpPublish(scope, [op]);
}
function hpSaveCombat(c, changes) {
  const base = S.combat;
  if (typeof hurtEnds === 'function') c = hurtEnds(c, changes);
  if (!hpLifeCurrent(base)) {
    hpWarn();
    return false;
  }
  if (hpAwaitSnapshot) {
    hpWarn();
    return false;
  }
  if (!base?.active || base.id !== c.id) return false;
  if (hpIncompatible()) {
    hpWarnLegacy();
    return false;
  }
  try {
    const scope = hpScopeOf(S.camp, c.id),
      ready = hpTxProject(base, hpLocalOps(scope));
    const id = hpNewId();
    const op = hpTxMake(ready, changes, id, [], null, null, null, null, hpNpcDiff(base.npcs, c.npcs)),
      next = hpTxProject(c, ready.hpOps, [op]);
    hpWire(next, !!DB?.hpTransactions);
    hpWriteOp(scope, op);
    saveCombat(next);
    S.lastHpTx = { fight: c.id, id: op.id };
    return true;
  } catch (e) {
    hpWarn(e);
    return false;
  }
}
// Within one fight an already removed target must never be added with
// the same ID. Reserve/ally changes keep the existing target in the list.
// Historical snapshots without a known prior removal cannot be disambiguated.
function hpResolveOrder(ids) {
  const c = S.combat;
  if (!c?.active || !hpLifeCurrent(c) || hpAwaitSnapshot || hpIncompatible()) return false;
  try {
    const scope = hpScopeOf(S.camp, c.id),
      ready = hpTxProject(c, hpLocalOps(scope)),
      op = hpOrderMake(ready, ids, UID, hpNewId()),
      next = hpTxProject(ready, [op]);
    hpWire(next, !!DB?.hpTransactions);
    hpWriteOp(scope, op);
    saveCombat(next);
    return true;
  } catch (e) {
    hpWarn();
    return false;
  }
}
function hpReusesTarget(previous, next, allowRetiredProjection = false) {
  if (!previous?.active || !next?.active || previous.id !== next.id) return false;
  const present = new Set((previous.npcs || []).map((n) => n.id));
  const past = new Set(
    (previous.hpOps || []).flatMap((op) => [...(op.effectTargets || []), ...(op.retiredTargets || [])])
  );
  // Explicitly retired targets can be filtered by the incoming journal projection.
  // An unrelated retirement must not waive the guard for ambiguous legacy IDs.
  const retired = allowRetiredProjection
    ? new Set((previous.hpOps || []).flatMap((op) => op.retiredTargets || []))
    : new Set();
  return (next.npcs || []).some((n) => !present.has(n.id) && past.has(n.id) && !retired.has(n.id));
}
// Shared room-code transport is a trusted-table model, not cryptographic per-user authentication.
// Enforce SL boundaries for ordinary clients independently of the mutable snapshot writer.
function hpAuthorityMode() {
  return !!DB?.hpTransactions && !!S.meta;
}
function hpCanLead() {
  return !hpAuthorityMode() || !!(S.combatMetaReady && UID && S.meta.dm === UID);
}
function hpLifeCurrent(c) {
  if (!hpAuthorityMode()) return true;
  if (hpEndBlocked()) return false;
  try {
    const life = hpLifeLatest();
    return !!(S.combatMetaReady && c?.hpLifecycle && life && hpLifeCompare(c.hpLifecycle, life) === 0);
  } catch (e) {
    return false;
  }
}
const HP_LIFE_PREFIX = 'hb_combat_lifecycle_v1:';
function hpLifeKey(camp, life) {
  return HP_LIFE_PREFIX + camp + ':' + life.seq + ':' + life.token;
}
function hpLifeRecords(camp = null) {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(HP_LIFE_PREFIX)) continue;
    const room = k.slice(HP_LIFE_PREFIX.length).split(':')[0];
    if (camp !== null && room !== camp) continue;
    const life = hpLifecycleSchema(JSON.parse(localStorage.getItem(k)), 'Kampf-Lebenszyklus');
    if (!/^[a-z0-9-]{1,40}$/.test(room) || k !== hpLifeKey(room, life)) throw Error('Ungültiger Kampf-Lebenszyklus');
    out.push({ camp: room, life });
  }
  return out;
}
function hpLifeRead() {
  return (
    hpLifeRecords(S.camp)
      .map((x) => x.life)
      .sort((a, b) => hpLifeCompare(b, a))[0] || null
  );
}
function hpLifeLatest() {
  const list = [hpLifeRead(), S.combat?.hpLifecycle, S.combatRemote?.hpLifecycle, hpAwaitSnapshot?.hpLifecycle].filter(
    Boolean
  );
  return list.sort((a, b) => hpLifeCompare(b, a))[0] || null;
}
function hpLifePersist(life, camp = S.camp) {
  const k = hpLifeKey(camp, life),
    raw = JSON.stringify(life),
    old = localStorage.getItem(k);
  if (old !== null && old !== raw) throw Error('Widersprüchlicher Kampf-Lebenszyklus');
  localStorage.setItem(k, raw);
  if (localStorage.getItem(k) !== raw) throw Error('Kampf-Lebenszyklus nicht gespeichert');
}
// Durable close intent, distinct from the committed lifecycle. A transport
// send (or local cache) is not a received/confirmed close. Keep the active
// fight visible until the authoritative close snapshot actually arrives.
const HP_END_OUT = 'hb_combat_end_pending_v1:';
let hpEndRetryTimer = null;
const hpEndSending = new Set();
function hpEndKey(camp, doc) {
  return HP_END_OUT + camp + ':' + doc.hpLifecycle.token;
}
function hpEndValidate(camp, doc) {
  if (typeof camp !== 'string' || !/^[a-z0-9-]{1,40}$/.test(camp)) throw Error('Ungültiger Tisch für Kampfabschluss');
  const v = validateCombatDoc(true, doc),
    c = v.doc;
  if (
    !v.ok ||
    !c ||
    c.active !== false ||
    c.id !== '' ||
    c.hpProtocol !== 7 ||
    !c.hpClosed ||
    c.hpLifecycle?.leader !== c.w
  )
    throw Error('Ungültiger ausstehender Kampfabschluss');
  return c;
}
function hpEndRecords(camp = null) {
  const rows = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(HP_END_OUT)) continue;
    const room = k.slice(HP_END_OUT.length).split(':')[0];
    if (camp !== null && room !== camp) continue;
    const stored = JSON.parse(localStorage.getItem(k));
    /* Ein vor dem Update gespeicherter Abschluss mit Protokoll 6 wird einmalig auf 7 gehoben (ein Abschluss hat keine TP-Buchungen,
       der Unterschied 6/7 betrifft ihn nicht). Sonst bliebe der Kampf auf diesem Gerät gesperrt (hpEndBlocked). */
    const upgrade = nvPlain(stored) && stored.hpProtocol === 6;
    const doc = hpEndValidate(room, upgrade ? { ...stored, hpProtocol: 7 } : stored);
    if (k !== hpEndKey(room, doc)) throw Error('Widersprüchlicher Abschluss-Schlüssel');
    if (upgrade) localStorage.setItem(k, JSON.stringify(doc));
    rows.push({ camp: room, doc });
  }
  return rows;
}
function hpEndStore(camp, doc) {
  const c = hpEndValidate(camp, doc),
    key = hpEndKey(camp, c),
    raw = JSON.stringify(c),
    old = localStorage.getItem(key);
  if (old !== null && old !== raw) throw Error('Widersprüchlicher Abschlussauftrag');
  localStorage.setItem(key, raw);
  if (localStorage.getItem(key) !== raw) throw Error('Abschlussauftrag nicht gespeichert');
  return c;
}
function hpEndConfirmed(camp, doc) {
  return localStorage.getItem(hpClosedDiskKey(hpScopeOf(camp, doc.hpClosed))) === '1';
}
function hpEndPending() {
  const life = hpLifeRead();
  return (
    hpEndRecords(S.camp)
      .filter(({ camp, doc }) => !hpEndConfirmed(camp, doc) && (!life || hpLifeCompare(doc.hpLifecycle, life) >= 0))
      .sort((a, b) => hpLifeCompare(b.doc.hpLifecycle, a.doc.hpLifecycle))[0] || null
  );
}
function hpEndBlocked() {
  if (!hpAuthorityMode() || !S.camp) return false;
  try {
    return !!hpEndPending();
  } catch (e) {
    hpWarn();
    return true;
  }
}
function hpEndAck() {
  try {
    for (const { camp, doc } of hpEndRecords(S.camp))
      if (hpEndConfirmed(camp, doc)) localStorage.removeItem(hpEndKey(camp, doc));
  } catch (e) {
    hpWarn();
  }
}
function hpRetryEnd() {
  if (!hpAuthorityMode() || !S.camp || !hpCanLead()) return Promise.resolve(false);
  let entry;
  try {
    hpEndAck();
    entry = hpEndPending();
    // dev.141 and earlier persisted the inactive lifecycle before publication.
    // Reissue that same token if its completion was never confirmed; do not
    // invent a new lifecycle or allow the older fight to reopen.
    if (!entry) {
      const life = hpLifeRead();
      if (
        life &&
        !life.active &&
        life.closed &&
        life.leader === UID &&
        !hpEndConfirmed(S.camp, { hpClosed: life.closed })
      ) {
        entry = {
          camp: S.camp,
          doc: hpEndStore(S.camp, {
            id: '',
            active: false,
            rev: 0,
            w: UID,
            hpProtocol: 7,
            hpClosed: life.closed,
            hpLifecycle: life
          })
        };
      }
    }
  } catch (e) {
    hpWarn();
    return Promise.resolve(false);
  }
  if (!entry || entry.doc.hpLifecycle.leader !== UID) return Promise.resolve(false);
  const { camp, doc } = entry,
    key = hpEndKey(camp, doc);
  if (hpEndSending.has(key)) return Promise.resolve(false);
  hpEndSending.add(key);
  let sent;
  try {
    sent = DB.doc('camp/' + camp + '/state/combat').set(doc, { cache: false });
  } catch (e) {
    sent = Promise.reject(e);
  }
  return Promise.resolve(sent)
    .then(
      () => true,
      () => false
    )
    .finally(() => {
      hpEndSending.delete(key);
      if (S.camp !== camp) return;
      try {
        if (hpEndConfirmed(camp, doc)) {
          hpEndAck();
          return;
        }
      } catch (e) {
        hpWarn();
      }
      clearTimeout(hpEndRetryTimer);
      hpEndRetryTimer = setTimeout(() => {
        hpEndRetryTimer = null;
        if (S.camp === camp) hpRetryEnd();
      }, 5000);
      hpEndRetryTimer?.unref?.();
    });
}
function hpLifeGate(incoming) {
  if (!hpAuthorityMode()) return { ok: true, changed: false };
  if (!S.combatMetaReady) {
    const q = S.combatMetaWait || (S.combatMetaWait = []);
    if (q.length < 64) q.push(incoming);
    else hpWarn();
    return { ok: false };
  }
  if (!incoming.hpLifecycle || incoming.hpProtocol !== 7) {
    hpWarnLegacy();
    return { ok: false };
  }
  try {
    const a = incoming.hpLifecycle,
      b = hpLifeLatest();
    if (!hpLifeMatches(a, incoming)) return { ok: false };
    const rank = b ? hpLifeCompare(a, b) : 1;
    if (rank < 0) return { ok: false };
    if (rank === 0) {
      if (JSON.stringify(a) !== JSON.stringify(b)) return { ok: false };
      const visible = [S.combat?.hpLifecycle, hpAwaitSnapshot?.hpLifecycle]
        .filter(Boolean)
        .sort((x, y) => hpLifeCompare(y, x))[0];
      return { ok: true, changed: !visible || hpLifeCompare(a, visible) !== 0 };
    }
    // New boundary must be issued by the current SL. A retained snapshot may
    // have a later player writer; the stable authority record remains the same.
    if (!S.meta.dm || a.leader !== S.meta.dm) {
      nvWarn('Kampfleitung');
      return { ok: false };
    }
    if (b && b.active && a.fight === b.fight && a.active) return { ok: false };
    if (b && a.seq > b.seq && b.active && a.seq === b.seq + 1 && a.closed !== b.fight) {
      nvWarn('Kampfabschluss');
      return { ok: false };
    }
    hpLifePersist(a);
    return { ok: true, changed: true };
  } catch (e) {
    hpWarn();
    return { ok: false };
  }
}
// A higher transport revision does not prove a newer turn within a round.
// Use only unambiguous, journal-proven transitions (not initiative sort order).
// Competing branches or incomplete manifests still need structural reconciliation.
function hpCompareTurnProgress(incoming, known) {
  if (
    !incoming?.active ||
    !known?.active ||
    incoming.id !== known.id ||
    incoming.round !== known.round ||
    incoming.turn === known.turn ||
    incoming.hpManifest ||
    known.hpManifest
  )
    return 0;
  if (incoming.hpLifecycle && known.hpLifecycle && hpLifeCompare(incoming.hpLifecycle, known.hpLifecycle) !== 0)
    return 0;
  const edges = new Map();
  for (const op of [...(incoming.hpOps || []), ...(known.hpOps || [])]) {
    const t = op.effectTurn;
    if (!t || t.fromRound !== known.round || t.round !== known.round) continue;
    const from = t.old || null,
      to = t.next;
    if (!edges.has(from)) edges.set(from, new Set());
    edges.get(from).add(to);
  }
  const reaches = (from, to) => {
    const visited = new Set([from]),
      queue = [from];
    for (let i = 0; i < queue.length; i++) {
      for (const next of edges.get(queue[i]) || []) {
        if (next === to) return true;
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return false;
  };
  const forward = reaches(known.turn || null, incoming.turn || null),
    backward = reaches(incoming.turn || null, known.turn || null);
  return forward === backward ? 0 : forward ? 1 : -1;
}
function hpAcceptCombat(incoming) {
  if (incoming || (typeof HBNET !== 'undefined' && HBNET.state === 'online'))
    S.combatSeen = S.camp; /* NT-90: ab jetzt ist der Kampfstand bekannt */
  hpRetryClosed();
  hpEndAck();
  // A missing retained document is not a fight-end command. After an
  // explicit closure, however, it is a valid deletion of the inactive state.
  if (!incoming) {
    if (S.combat?.active || S.combatRemote?.active || hpAwaitSnapshot?.active || hpEndBlocked()) return;
    S.combat = S.combatRemote = S.combatPend = S.combatMergeBase = null;
    hpSync(null);
    paintCamp();
    return;
  }
  if (incoming?.active && hpIsClosed(hpScopeOf(S.camp, incoming.id))) return;
  const authority = hpLifeGate(incoming);
  if (!authority.ok) return;
  const prev = S.combat,
    remote = S.combatRemote;
  // Resolve same-fight manifests before comparing transport revisions or turn
  // progress. A manifest may contain the decisive transition even at a lower
  // revision. Never advance or roll back on an incomplete journal.
  if (incoming.hpManifest && prev?.active && incoming.active && prev.id === incoming.id) {
    let hydrated;
    try {
      hydrated = hpMergeSnapshot(incoming, prev);
    } catch (e) {
      hpWarn();
      return;
    }
    if (hydrated === undefined) {
      const first = !hpAwaitSnapshot || hpAwaitSnapshot.id !== incoming.id;
      hpAwaitSnapshot = incoming;
      hpSync(incoming);
      if (first) {
        bannerToast(
          'Kampfstand wird abgeglichen',
          'Das vollständige TP-Journal fehlt noch. Neue Buchungen sind bis zum Abgleich gesperrt.'
        );
        hpWaitRetry();
      }
      return;
    }
    // This manifest is complete; do not recursively reprocess it in the
    // stale-snapshot branch below. Other pending snapshots remain untouched.
    if (hpAwaitSnapshot === incoming) {
      hpAwaitSnapshot = null;
      clearTimeout(hpAwaitTimer);
      hpAwaitTimer = null;
    }
    incoming = hydrated;
  }
  const newest = [prev, remote, hpAwaitSnapshot].filter(Boolean).sort((a, b) => (+b.rev || 0) - (+a.rev || 0))[0];
  if (!authority.changed && incoming && newest && incoming.active && newest.hpClosed === incoming.id) return;
  // Equal revisions of distinct fights must not depend on delivery order.
  // An explicit closure of the competing fight takes precedence; otherwise
  // use a stable fight-ID order (not a wall-clock or arrival-time decision).
  if (
    !authority.changed &&
    incoming &&
    newest &&
    (+incoming.rev || 0) === (+newest.rev || 0) &&
    (incoming.id !== newest.id || incoming.active !== newest.active)
  ) {
    const closes = incoming.hpClosed && incoming.hpClosed === newest.id;
    const rank = (c) => [c.active ? 0 : 1, String(c.id || '')];
    const a = rank(incoming),
      b = rank(newest);
    if (!closes && (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]))) return;
  }
  // Revision is a transport counter, not a proof of gameplay freshness.
  // A disconnected writer can accumulate higher revisions in an older round.
  // Round is monotone within the same fight; only a new lifecycle resets it.
  const sameRounds = [prev, remote, hpAwaitSnapshot]
    .filter((x) => x?.active && x.id === incoming.id)
    .map((x) => x.round || 0);
  const knownRound = sameRounds.length ? Math.max(...sameRounds) : 0;
  // Die frühere Ausnahme «legacyCorrection» für alte Kampfdokumente ganz ohne Protokoll und Journal ist entfernt (PO 30.11.).
  const olderRound = !authority.changed && incoming.active && knownRound > incoming.round;
  const newerRound = !authority.changed && incoming.active && knownRound > 0 && knownRound < incoming.round;
  const turnProgress =
    authority.changed || olderRound || newerRound
      ? 0
      : hpCompareTurnProgress(incoming, prev || remote || hpAwaitSnapshot);
  const olderTurn = turnProgress < 0,
    newerTurn = turnProgress > 0;
  // Acknowledging our own snapshot must not erase its common ancestor.
  const siblingBase =
    !authority.changed &&
    prev?.active &&
    incoming.active &&
    prev.id === incoming.id &&
    prev.rev === incoming.rev &&
    prev.w !== incoming.w &&
    incoming.w
      ? [remote, S.combatMergeBase, S.combatPend?.base].find(
          (b) => b?.active && b.id === incoming.id && b.rev === incoming.rev - 1
        )
      : null;
  if (
    !authority.changed &&
    !newerRound &&
    !newerTurn &&
    incoming &&
    newest &&
    ((+incoming.rev || 0) < (+newest.rev || 0) || olderRound || olderTurn)
  ) {
    if (incoming.id !== newest.id || !incoming.active || !newest.active) return;
    // A still-pending local write may be reconciled with a concurrent remote
    // change, but never with a snapshot older than its confirmed merge base.
    const p = S.combatPend,
      canMerge =
        !olderRound &&
        !olderTurn &&
        !hpAwaitSnapshot &&
        p &&
        p.base?.id === incoming.id &&
        p.ours?.id === incoming.id &&
        incoming.w &&
        incoming.w !== UID &&
        Date.now() - p.at < 15000 &&
        (+incoming.rev || 0) >= (+p.base.rev || 0) &&
        (+incoming.rev || 0) >= (+remote?.rev || 0);
    if (!canMerge && !siblingBase) {
      // A late snapshot may contain valid independent TP operations. Merge
      // those only; never roll back round, turn, or other snapshot fields.
      try {
        const scope = hpScopeOf(S.camp, incoming.id),
          ops = hpTxUnion(incoming.hpOps);
        if (ops.length) hpRemember(scope, ops, false);
        if (hpAwaitSnapshot?.id === incoming.id) {
          hpAwaitSnapshot = { ...hpAwaitSnapshot, hpOps: hpTxUnion(hpAwaitSnapshot.hpOps, ops) };
          hpAcceptCombat(hpAwaitSnapshot);
          return;
        }
        if (prev?.id === incoming.id && prev.active) {
          const next = hpTxProject(prev, ops);
          S.combat = next;
          hpRemoteDeath(prev, next);
          paintCamp();
        }
        if (remote?.id === incoming.id && remote.active) S.combatRemote = hpTxProject(remote, ops);
      } catch (e) {
        hpWarn(e);
      }
      return;
    }
  }
  // A snapshot may still list a retired target while carrying other valid events.
  // Retirements are replayed below; do not drop unrelated additions or damage.
  if (hpReusesTarget(prev, incoming, true)) {
    nvWarn('Kampfstand');
    return;
  }
  let d;
  try {
    d = hpMergeSnapshot(incoming, prev);
  } catch (e) {
    hpWarn(e);
    return;
  }
  if (d === undefined) {
    const first = !hpAwaitSnapshot || hpAwaitSnapshot.id !== incoming.id;
    hpAwaitSnapshot = incoming;
    hpSync(incoming);
    if (first) {
      bannerToast(
        'Kampfstand wird abgeglichen',
        'Das vollständige TP-Journal fehlt noch. Neue Buchungen sind bis zum Abgleich gesperrt.'
      );
      hpWaitRetry();
    }
    return;
  }
  hpAwaitSnapshot = null;
  clearTimeout(hpAwaitTimer);
  hpAwaitTimer = null;
  hpConfirmClosed(incoming);
  hpEndAck();
  if (d?.active && DB?.hpTransactions && incoming?.hpOps) hpRemember(hpScopeOf(S.camp, d.id), incoming.hpOps, false);
  if (authority.changed || !d.active || remote?.id !== d.id) S.combatMergeBase = null;
  else if (remote.rev < d.rev) S.combatMergeBase = remote;
  S.combatRemote = d;
  if (authority.changed || newerRound || newerTurn) S.combatPend = null;
  const pend = S.combatPend;
  const mergeBase =
    siblingBase ||
    (!olderRound && !olderTurn && pend && d.w && d.w !== UID && d.rev <= pend.ours.rev && Date.now() - pend.at < 15000
      ? pend.base
      : null);
  if (mergeBase) {
    S.combatPend = null;
    let merged;
    try {
      const ours = siblingBase ? prev : pend.ours;
      // Resolve turn progress before using a stable writer tie-break for other fields.
      const incomingWins =
        siblingBase && (newerRound || newerTurn || (!olderRound && !olderTurn && String(d.w) > String(ours.w)));
      merged = incomingWins ? mergeCombat(mergeBase, d, ours) : mergeCombat(mergeBase, ours, d);
    } catch (e) {
      hpWarn(e);
      return;
    }
    if (combatSig(merged) !== combatSig(d)) {
      S.combat = { ...d, rev: Math.max(d.rev || 0, prev?.rev || 0) };
      saveCombat(merged);
      return;
    }
  }
  if (pend && Date.now() - pend.at >= 15000) S.combatPend = null;
  // Compatibility: a complete, newer snapshot may carry a valid text-only
  // NPC name edit without a structural event. Only the SL translates it to
  // the existing journal, and only with the identical confirmed history.
  let nameEdits = null;
  if (
    !mergeBase &&
    !authority.changed &&
    hpAuthorityMode() &&
    hpCanLead() &&
    prev?.active &&
    d.active &&
    prev.id === d.id &&
    prev.rev < d.rev &&
    prev.round === d.round &&
    prev.turn === d.turn &&
    incoming.npcs?.length === d.npcs?.length &&
    d.npcs.some((n) => incoming.npcs.some((x) => x.id === n.id && x.name !== n.name)) &&
    J(hpTxUnion(incoming.hpOps)) === J(d.hpOps) &&
    J(hpTxUnion(prev.hpOps)) === J(d.hpOps)
  ) {
    const raw = new Map(incoming.npcs.map((n) => [n.id, n]));
    if (
      d.npcs.every(
        (n) =>
          raw.has(n.id) &&
          J(hpNpcValue({ ...n, name: '' }, 'Gegner')) === J(hpNpcValue({ ...raw.get(n.id), name: '' }, 'Gegner'))
      )
    )
      nameEdits = d.npcs.map((n) => ({ ...n, name: raw.get(n.id).name }));
  }
  S.combat = d;
  hpSync(d);
  if (d?.active === false && d.hpClosed && typeof chrCombatClosed === 'function') {
    const prior = [prev, remote, pend?.base].find((x) => x?.active && x.id === d.hpClosed);
    if (prior)
      try {
        chrCombatClosed(prior, d);
      } catch (e) {
        if (typeof chrWarn === 'function') chrWarn();
      }
  }
  if (!d?.active && prev?.active && S.myInit?.cid === prev.id) {
    S.myInit = null;
    if (typeof queueMe === 'function') queueMe();
  }
  hpRemoteDeath(prev, d);
  /* Nutzertest 15.12.: ohne laufenden Kampf gibt es keinen Zug mehr, der den Kampfrausch aufrechterhält */
  if (!d?.active && typeof rageEnd === 'function') {
    const rc = typeof cur === 'function' ? cur() : null;
    if (rc && rc.play && rc.play.raging && !rc.play.localFight) {
      rageEnd(rc.play, 'Kampf beendet');
      commitChar(rc);
    }
  }
  if (typeof hitCheck === 'function') setTimeout(hitCheck, 0);
  if (S.combat && S.combat.active && (!prev || !prev.active || prev.id !== S.combat.id)) {
    if (!S.myInit || S.myInit.cid !== S.combat.id) {
      /* NT-31: nicht bei der SL, die ihn selbst begonnen oder neu geladen hat (die Meldung lag über der Kampfliste) */
      if (!(typeof initCall === 'function' && initCall()) && !isDM() && !slBakGet(S.camp))
        bannerToast('Kampf beginnt!', 'Würfelt Initiative.');
    }
  }
  paintCamp();
  if (nameEdits && S.combat === d) saveCombat({ ...d, npcs: nameEdits });
}
function subCombat() {
  if (combatUnsub) {
    try {
      combatUnsub();
    } catch (e) {}
    combatUnsub = null;
  }
  if (!DB || !S.camp) return;
  const camp = S.camp;
  try {
    combatUnsub = combatRef().onSnapshot(
      (snap) => {
        if (S.camp !== camp) return;
        const chk = validateCombatDoc(!!snap?.exists, snap?.exists ? snap.data() : null);
        if (!chk.ok) {
          nvWarn('Kampfstand');
          return;
        }
        if (typeof slBakPut === 'function') {
          /* Teilstück-Tests laden subCombat ohne SL-Sicherung */
          if (chk.doc && isDM()) slBakPut('combat', snap.data());
          else if (!chk.doc) slRestoreSoon();
        }
        hpAcceptCombat(chk.doc);
      },
      () => {}
    );
  } catch (e) {
    combatUnsub = null;
  }
}
// Der Aufrufer erhält eine synchrone, überprüfbare Zusage vor Ressourcenverbrauch.
function hpPrepareEffects(previous, c, cause = null, turn = null) {
  hpAssertEffectCapacity(c);
  if (hpAwaitSnapshot) throw new NvErr('TP-Journal noch nicht vollständig');
  if (!c?.active || !previous?.active || previous.id !== c.id) return c;
  if (!hpLifeCurrent(previous)) throw new NvErr('Kampf-Lebenszyklus veraltet');
  const oldIds = new Set((previous.hpOps || []).map((x) => x.id));
  const hasNew = (c.hpOps || []).some((x) => !oldIds.has(x.id));
  const structuralBase = hpTxProject(previous, c.hpOps);
  // Direct snapshot edits also need a journal event; otherwise replay restores the old TP.
  const changes = hasNew
    ? []
    : (c.npcs || []).flatMap((n) => {
        const old = (structuralBase.npcs || []).find((x) => x.id === n.id);
        if (
          !old ||
          (n.hp === old.hp && n.hpMax === old.hpMax) ||
          !Number.isSafeInteger(n.hp) ||
          !Number.isSafeInteger(n.hpMax) ||
          n.hpMax <= 0
        )
          return [];
        return [
          old.hpMax === n.hpMax && Number.isSafeInteger(old.hp)
            ? { target: n.id, kind: 'delta', value: n.hp - old.hp }
            : { target: n.id, kind: 'set', value: n.hp, newMax: n.hpMax }
        ];
      });
  const npcPatch = hpNpcDiff(structuralBase.npcs, c.npcs);
  if (hasNew && !npcPatch.length) return c;
  const nextNpcs = new Map((c.npcs || []).map((n) => [n.id, n]));
  const targets = (previous.npcs || [])
    .filter(
      (n) => !n.reserve && !n.ally && (!nextNpcs.has(n.id) || nextNpcs.get(n.id).reserve || nextNpcs.get(n.id).ally)
    )
    .map((n) => n.id);
  const retired = (previous.npcs || []).filter((n) => !nextNpcs.has(n.id)).map((n) => n.id);
  const patch = turn || hasNew ? [] : hpEffectDiff(previous.effects, c.effects);
  if (!patch.length && !turn && !targets.length && !retired.length && !npcPatch.length && !changes.length) return c;
  if (hpIncompatible()) {
    hpWarnLegacy();
    throw new NvErr('inkompatibles TP-Protokoll');
  }
  const scope = hpScopeOf(S.camp, c.id),
    ready = hpTxProject(structuralBase, hpLocalOps(scope));
  const op = hpTxMake(ready, changes, hpNewId(), patch, cause, turn, targets, retired, npcPatch),
    next = hpTxProject(c, ready.hpOps, [op]);
  if (cause && next.hpInvalidTransfers?.includes(op.id)) throw new NvErr('Weitergabe ohne gültigen Tod');
  hpWire(next, !!DB?.hpTransactions);
  hpWriteOp(scope, op);
  return next;
}
async function saveCombat(c) {
  if (hpEndBlocked()) {
    bannerToast('Kampfabschluss ausstehend', 'Bitte auf die bestätigte Übertragung warten.');
    hpRetryEnd();
    return;
  }
  if (hpAwaitSnapshot) {
    hpWarn();
    return;
  }
  if (hpReusesTarget(S.combat, c)) {
    hpWarn();
    return;
  }
  // Never emit a snapshot peers cannot accept; retain conflicting journal evidence.
  try {
    if (c?.active) {
      hpAssertCapacity(c.npcs);
      hpAssertEffectCapacity(c);
    }
    if (S.combat?.active && c?.active && S.combat.id === c.id) {
      const local = hpLocalOps(hpScopeOf(S.camp, c.id)),
        known = new Set((S.combat.hpOps || []).map((o) => o.id));
      if (local.some((o) => !known.has(o.id))) hpTxProject(S.combat, local);
    }
  } catch (e) {
    hpWarn(e);
    return;
  }
  const base = S.combatRemote || S.combat;
  const boundary = !S.combat?.active || !c.active || S.combat.id !== c.id;
  if (hpAuthorityMode()) {
    if (boundary && !hpCanLead()) {
      bannerToast('Nur die Spielleitung', 'Kämpfe starten und beenden darf nur die aktive Spielleitung.');
      return;
    }
    if (boundary && hpIncompatible()) {
      hpWarnLegacy();
      return;
    }
    if (!boundary && (!hpLifeCurrent(S.combat) || S.combat.hpProtocol !== 7)) {
      hpWarnLegacy();
      return;
    }
  }
  if (S.combat?.active && S.combat.id && (!c.active || c.id !== S.combat.id)) {
    const old = S.combat,
      scope = hpScopeOf(S.camp, old.id);
    c = { ...c, hpClosed: old.id };
    if (scope && DB?.hpTransactions) {
      hpClosing.set(scope, new Set((old.hpOps || []).map((x) => x.id)));
      if (hpClosing.size > 20) hpClosing.delete(hpClosing.keys().next().value);
    }
  }
  if (hpAuthorityMode()) {
    try {
      if (boundary) {
        const last = hpLifeLatest();
        const life = {
          seq: (last?.seq || 0) + 1,
          token: hpNewId(),
          leader: UID,
          fight: c.id || '',
          active: !!c.active,
          ...(c.hpClosed ? { closed: c.hpClosed } : {})
        };
        c = { ...c, hpLifecycle: hpLifecycleSchema(life, 'Kampf-Lebenszyklus'), hpProtocol: 7 };
      } else
        c = {
          ...c,
          hpLifecycle: S.combat.hpLifecycle,
          hpProtocol: 7,
          ...(S.combat.hpClosed ? { hpClosed: S.combat.hpClosed } : {})
        };
    } catch (e) {
      hpWarn();
      return;
    }
  }
  try {
    if (boundary && c.active && hpAuthorityMode() && c.npcs?.length) {
      const seed = hpTxMake(c, [], hpNewId(), [], null, null, null, null, hpNpcDiff([], c.npcs)),
        next = hpTxProject(c, [seed]);
      hpWire(next, !!DB?.hpTransactions);
      hpWriteOp(hpScopeOf(S.camp, c.id), seed);
      c = next;
    } else c = hpPrepareEffects(S.combat, c);
  } catch (e) {
    hpWarn(e);
    return;
  }
  try {
    if (c?.active)
      c = hpTxProject({ ...c, hpProtocol: c.hpLifecycle ? 7 : 5 }, S.combat?.id === c.id ? S.combat.hpOps : null);
  } catch (e) {
    hpWarn(e);
    return;
  }
  c = Object.assign({}, c, { rev: Math.max(+base?.rev || 0, +S.combat?.rev || 0) + 1, w: UID });
  let wire;
  try {
    wire = hpWire(c, !!DB?.hpTransactions);
    if (hpAuthorityMode() && boundary && c.active === false && c.hpClosed) {
      hpEndStore(S.camp, wire);
      /* NT-05: nur melden, wenn die Bestätigung wirklich ausbleibt – sonst stand das nach jedem Kampf da */
      setTimeout(() => {
        if (hpEndBlocked())
          bannerToast('Kampfabschluss ausstehend', 'Der Abschluss wird erneut gesendet, bis er empfangen wurde.');
      }, 4000);
      paintCamp();
      await hpRetryEnd();
      return;
    }
    if (hpAuthorityMode() && boundary) hpLifePersist(c.hpLifecycle);
  } catch (e) {
    hpWarn();
    return;
  }
  S.combatPend = { base, ours: c, at: Date.now() };
  S.combat = c;
  hpSync(c);
  if (wire.hpManifest) hpPublish(hpScopeOf(S.camp, c.id), c.hpOps);
  paintCamp();
  try {
    await combatRef().set(wire);
  } catch (e) {
    S.campErr = 'noaccess';
    paintCamp();
  }
}
function setMyInit(v) {
  S.myInit = { v: +v, cid: S.combat.id };
  if (S.modal === 'initcall') {
    S.modal = null;
    const m = $('#modal');
    if (m) m.hidden = true;
  }
  queueMe();
  setTimeout(paintCamp, 50);
}
/* Helden in der Initiative: TP auf einen Blick (wie bei den Gegnern) */
function pcBits(x) {
  if (!x.hpMax || !Number.isFinite(x.hp)) return '';
  const pct = Math.max(0, Math.min(100, (+x.hp / +x.hpMax) * 100)) || 0;
  const p = (S.table || {})[x.key.slice(2)] || {};
  const cond = (p.cond || []).map((n) => '<span class="ncond">' + esc(n) + '</span>').join('');
  return (
    '<span class="pchp' +
    (x.hp <= 0 ? ' down' : pct <= 25 ? ' crit' : pct <= 50 ? ' low' : '') +
    '"><i style="width:' +
    pct +
    '%"></i></span><span class="nhp">TP ' +
    esc(x.hp) +
    '/' +
    esc(x.hpMax) +
    (p.ac ? ' · RK ' + esc(p.ac) : '') +
    '</span>' +
    cond
  );
}
function order() {
  const c = S.combat;
  if (!c || !c.active) return [];
  const list = [];
  for (const [uid, p] of players())
    if (p.init && p.init.cid === c.id && !p.init.away)
      list.push({
        key: 'p:' + uid,
        name: p.char,
        cls: p.cls,
        portrait: p.portrait,
        pimg: p.pimg,
        v: +p.init.v,
        dex: +p.dex || 0,
        me: uid === UID,
        hp: p.hp,
        hpMax: p.hpMax,
        dead: !!p.dead,
        cond: condExpanded(
          (Array.isArray(p.cond) ? p.cond.map((k) => (ownKey(COND, k) ? k : condKeyOf(k))) : []).concat(
            effList()
              .filter((e) => e.tgt === 'p:' + uid)
              .flatMap(effConds)
          )
        )
      });
  for (const n of c.npcs || [])
    if (!n.reserve)
      list.push({
        key: 'n:' + n.id,
        id: n.id,
        name: n.name,
        cls: 'npc',
        v: +n.v,
        dex: +n.dex || 0,
        npc: true,
        ally: !!n.ally,
        compOwner: (n.compId && n.compOwner) || '',
        after: typeof n.after === 'string' ? n.after : '',
        hp: n.hp,
        hpMax: n.hpMax,
        ac: n.ac,
        mid: n.mid,
        cond: npcConds(n),
        note: n.note || ''
      });
  list.sort(initCompare);
  /* Begleiter mit geteilter Initiative (Feld `after`) direkt hinter ihren Besitzer; fehlt der, gilt die Sortierung */
  const out = list.filter((x) => !x.after || !list.some((y) => y.key === x.after && !y.after));
  for (const x of list)
    if (x.after && list.some((y) => y.key === x.after && !y.after)) {
      let j = out.findIndex((y) => y.key === x.after) + 1;
      while (j < out.length && out[j].after === x.after) j++;
      out.splice(j, 0, x);
    }
  return out;
}
const notIn = (uid, p) => {
  const c = S.combat;
  return !!(c && c.inv && !c.inv.includes(uid) && !(p && p.init && p.init.cid === c.id && !p.init.away));
}; /* nicht ausgewählt: wie „noch nicht dabei“, bis er eingreift */
function waiting() {
  const c = S.combat;
  if (!c || !c.active) return [];
  return players()
    .filter(([u, p]) => !(p.init && p.init.cid === c.id) && !notIn(u, p))
    .map(([uid, p]) => ({ uid, name: p.char, me: uid === UID }));
}
function awayList() {
  const c = S.combat;
  if (!c || !c.active) return [];
  return players()
    .filter(([u, p]) => (p.init && p.init.cid === c.id && p.init.away) || notIn(u, p))
    .map(([uid, p]) => ({ uid, name: p.char, me: uid === UID }));
}
const skipTurn = (x) => (x.npc && x.hpMax > 0 && x.hp <= 0) || (!x.npc && x.dead);
// Same comparator for sorting and resuming after removal. ID is only the
// final technical tie-breaker when the existing initiative criteria all tie.
function initCompare(a, b) {
  const ak = String(a.key || ''),
    bk = String(b.key || '');
  return b.v - a.v || b.dex - a.dex || cmpDe(a.name, b.name) || (ak < bk ? -1 : ak > bk ? 1 : 0);
}
function initAfter(a, b) {
  return initCompare(a, b) > 0;
}
function curEntry() {
  const o = order();
  return o.find((x) => x.key === (S.combat && S.combat.turn)) || null;
}
/* NT-13: Wer erst im eigenen Zug auf 0 TP fällt, würfelt den Todesrettungswurf erst zu Beginn des nächsten Zugs */
function downAtTurnStart(ch) {
  const m = S.turnSnap && S.turnSnap[ch.id];
  return !m || JSON.parse(m.snap).play.hp === 0;
}
function nextTurn() {
  const c = S.combat;
  const o = order();
  if (!o.length) return;
  let i = o.findIndex((x) => x.key === c.turn);
  let round = c.round || 1;
  if (i < 0 && c.turnAt) {
    i = -1;
    for (let k = 0; k < o.length; k++) if (!initAfter(o[k], { ...c.turnAt, key: c.turn })) i = k;
  } /* der Aktuelle wurde entfernt: an seiner Stelle weitermachen */ else if (i < 0) i = -1;
  let ni = i;
  for (let tries = 0; tries < o.length; tries++) {
    ni++;
    if (ni >= o.length) {
      ni = 0;
      round++;
    }
    if (!skipTurn(o[ni])) break;
  } /* besiegte Gegner überspringen */
  if (skipTurn(o[ni])) return;
  const tk =
    typeof effTick === 'function' ? effTick(c, c.turn, o[ni].key, round) : { effects: c.effects, rem: c.rem, log: [] };
  let lg = clog(c, 'Runde ' + round + ': ' + o[ni].name + ' ist am Zug');
  tk.log.forEach((x) => {
    lg = clog({ log: lg }, x);
  });
  const mf =
    typeof mobTurnStart === 'function'
      ? mobTurnStart(c, o[ni].key)
      : null; /* Aufladung würfeln, legendäre Aktionen auffrischen */
  const nk = o[ni].key;
  const npcs0 = (mf || c.npcs || []).map((x) =>
    'n:' + x.id === nk && x.atkN ? Object.assign({}, x, { atkN: 0 }) : x
  ); /* neuer Zug: Angriffe wieder bei 0 */
  const next = Object.assign(
    {},
    c,
    { npcs: npcs0 },
    {
      turn: o[ni].key,
      turnAt: { v: o[ni].v, dex: o[ni].dex, name: o[ni].name },
      round,
      t: Date.now(),
      effects: tk.effects || [],
      rem: tk.rem || [],
      log: lg
    }
  );
  try {
    saveCombat(
      hpPrepareEffects(c, next, null, { old: c.turn || null, next: o[ni].key, fromRound: c.round || 1, round })
    );
  } catch (e) {
    hpWarn();
    return;
  }
  if (mf && typeof mobTurnNote === 'function') mobTurnNote(c, mf, o[ni].key);
}
/* PO 15.12.: Spieler sehen im Kampfverlauf keine Gegner-TP (nur die SL bzw. ein Tisch ohne SL) */
function clogView(x) {
  if (isDM() || !S.meta.dm) return x;
  return String(x)
    .replace(/ \(↶, TP -?\d+\)/g, ' (↶)')
    .replace(/ \(TP -?\d+\)/g, '');
}
function clog(c, x) {
  return ((c && c.log) || []).concat([{ t: Date.now(), x }]).slice(-25);
}
function hpOrderLabel(op, c) {
  const by = new Map((c.npcs || []).map((n) => [n.id, n.name]));
  return (op.changes || [])
    .map(
      (x) =>
        (by.get(x.target) || x.target) +
        ': ' +
        (x.kind === 'set'
          ? 'TP auf ' + x.value
          : x.kind === 'full' || x.kind === 'healFull'
            ? 'Heilung bis Maximum'
            : (x.value > 0 ? '+' : '') + x.value + ' TP')
    )
    .concat(
      (op.effectPatch || []).map(
        (x) => 'Befall ' + (x.kind === 'remove' ? 'entfernen' : x.kind === 'add' ? 'hinzufügen' : 'ändern')
      )
    )
    .join(' · ');
}
function hpOrderDialog() {
  const c = S.combat,
    ctx = hpOrderContext(c),
    p = S.hpOrderChoice;
  if (!p || !ctx || ctx.decider !== UID || p.fight !== c.id || !hpSameContext(p.context, ctx)) {
    S.hpOrderChoice = null;
    return;
  }
  const group = hpOrderGroups(c).find((g) => g.length === p.ids.length && g.every((x) => p.ids.includes(x.id)));
  if (!group) {
    bannerToast('Kampfstand geändert', 'Bitte die Reihenfolge erneut auswählen.');
    S.hpOrderChoice = null;
    return;
  }
  const map = new Map(group.map((x) => [x.id, x]));
  S.modal = 'hporder';
  const m = $('#modal');
  m.innerHTML =
    '<div class="dlg" role="dialog" aria-modal="true" aria-label="Gleichzeitige Effekte"><div class="dph"><h3>Gleichzeitige Effekte</h3><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div><p class="hint">Nur wenn diese Effekte am Spieltisch tatsächlich gleichzeitig eintreten, bestimmt die Person am Zug ihre Reihenfolge. Blosse Netzwerkgleichzeitigkeit ist kein Regelereignis. Bereits verbrauchte Ressourcen oder Folgeaktionen mit der SL prüfen.</p><ol>' +
    p.ids
      .map(
        (id, i) =>
          '<li>' +
          esc(hpOrderLabel(map.get(id), c)) +
          ' <button class="btn sm ghost" data-act="hpOrderMove" data-arg="' +
          i +
          '" data-dir="-1" aria-label="Früher"' +
          (i === 0 ? ' disabled' : '') +
          '>↑</button> <button class="btn sm ghost" data-act="hpOrderMove" data-arg="' +
          i +
          '" data-dir="1" aria-label="Später"' +
          (i === p.ids.length - 1 ? ' disabled' : '') +
          '>↓</button></li>'
      )
      .join('') +
    '</ol><div class="chips"><button class="btn ghost" data-act="closeModal">Abbrechen</button><button class="btn" data-act="hpOrderApply">Als gleichzeitig bestätigen</button></div></div>';
  m.hidden = false;
}
Object.assign(XA, {
  hpOrderOpen: (t, a) => {
    const c = S.combat,
      context = hpOrderContext(c);
    if (!context || context.decider !== UID) return;
    const g = hpOrderGroups(c).find((g) => g[0].clock === Number(a));
    if (!g) return;
    S.hpOrderChoice = { fight: c.id, context, ids: g.map((x) => x.id) };
    hpOrderDialog();
  },
  hpOrderMove: (t, a) => {
    const p = S.hpOrderChoice,
      i = Number(a),
      j = i + Number(t.dataset.dir);
    if (
      !p ||
      !Number.isInteger(i) ||
      !Number.isInteger(j) ||
      i < 0 ||
      j < 0 ||
      i >= p.ids.length ||
      j >= p.ids.length ||
      Math.abs(i - j) !== 1
    )
      return;
    [p.ids[i], p.ids[j]] = [p.ids[j], p.ids[i]];
    hpOrderDialog();
  },
  hpOrderApply: () => {
    const p = S.hpOrderChoice,
      c = S.combat,
      ctx = hpOrderContext(c);
    if (!p || p.fight !== c?.id || !hpSameContext(p.context, ctx) || ctx.decider !== UID) return;
    if (hpResolveOrder(p.ids)) {
      S.hpOrderChoice = null;
      S.modal = null;
      $('#modal').hidden = true;
      bannerToast('Reihenfolge übernommen', 'Die gemeinsame TP-/Befall-Historie wurde neu ausgewertet.');
    }
  }
});
function fightHtml() {
  const c = S.combat;
  const lead = hpAuthorityMode() ? hpCanLead() : !S.meta.dm || isDM();
  if (!c || !c.active)
    return (
      '<div class="fhead"><div><h2>Kampf</h2><p class="hint" style="margin:0">' +
      (lead
        ? 'Starte einen Kampf: Alle würfeln Initiative, die App sortiert die Reihenfolge und zeigt, wer am Zug ist.'
        : 'Die Spielleitung startet den Kampf. Dann würfelst du hier oder auf dem Bogen deine Initiative.') +
      '</p></div>' +
      (lead && typeof fightDoneBox === 'function' ? fightDoneBox() : '') +
      (lead
        ? '<div class="chips"><button class="btn big" data-act="fightStart">Kampf beginnen</button>' +
          (players().length > 1 ? '<button class="btn ghost sm" data-act="fightPick">Nur einige …</button>' : '') +
          '</div>'
        : '') +
      '</div>'
    );
  const o = order(),
    w = waiting(),
    cur = curEntry();
  let h =
    '<div class="fhead"><div><h2>Kampf · Runde ' +
    esc(c.round || 1) +
    '</h2><p class="hint" style="margin:0">' +
    (c.turn
      ? cur
        ? lead && cur.npc && typeof npcTurnBox === 'function'
          ? '' /* Lean 27.12.: steht gleich darunter im Kasten des Gegners und oben in der Zugleiste */
          : 'Am Zug: <b>' + esc(cur.name) + '</b>'
        : ''
      : 'Alle würfeln Initiative (auf dem Bogen oder hier). Dann „Ersten Zug starten“.') +
    '</p></div><div class="chips">' +
    (!c.turn && lead
      ? '<button class="btn" data-act="fightGo"' + (o.length ? '' : ' disabled') + '>Ersten Zug starten</button>'
      : '') +
    (lead && c.turn
      ? '<button class="btn ghost sm" data-act="fightReset" data-confirm="Neue Begegnung? Alle würfeln neu Initiative, Runde, Zug und Effekte werden zurückgesetzt. Besiegte Gegner verschwinden, die übrigen bleiben." title="Neuer Kampf mit denselben Teilnehmern – alle würfeln neu Initiative">Neue Begegnung</button>'
      : '') +
    (lead
      ? '<button class="btn ghost sm" data-act="fightEnd" data-confirm="Kampf beenden? Initiative, Gegner und Effekte werden für alle gelöscht.">Kampf beenden</button>'
      : '') +
    '</div></div>';
  if (hpOrderContext(c)?.decider === UID) {
    const groups = hpOrderGroups(c);
    if (groups.length)
      h +=
        '<div class="fgrp"><b>Gleichzeitige Effekte</b><p class="hint">Nur bei tatsächlich gleichzeitigen Spieleffekten die Reihenfolge bestimmen.</p>' +
        groups
          .map(
            (g) =>
              '<button class="btn ghost sm" data-act="hpOrderOpen" data-arg="' +
              g[0].clock +
              '">' +
              g.length +
              ' Effekte ordnen</button>'
          )
          .join(' ') +
        '</div>';
  }
  if (lead && typeof npcRemBox === 'function') h += npcRemBox();
  if (lead && cur && cur.npc && typeof npcTurnBox === 'function') h += npcTurnBox(c, cur);
  h +=
    '<ol class="order">' +
    (o.length
      ? o
          .map(
            (x) =>
              '<li class="' +
              (x.key === c.turn ? 'now' : '') +
              (x.me ? ' me' : '') +
              (x.npc ? ' npc' : '') +
              '"' +
              (x.key === c.turn ? ' aria-current="true"' : '') +
              '><span class="iv">' +
              esc(x.v) +
              '</span>' +
              (x.npc
                ? (typeof mobPic === 'function' && mobPic(x.mid, 'sigil npc pic')) ||
                  '<span class="sigil npc" aria-hidden="true">⚔</span>'
                : sigil({ name: x.name, cls: x.cls, portrait: x.portrait, portraitImg: x.pimg })) +
              '<span class="on">' +
              esc(x.name) +
              (x.me ? ' <small>(du)</small>' : '') +
              (x.npc ? ' <small>' + (x.ally ? 'Begleiter' : 'Gegner') + '</small>' : '') +
              '</span>' +
              (x.npc ? npcBits(x) : pcBits(x)) +
              (typeof effBadges === 'function' ? effBadges(x.key, lead) : '') +
              (x.key === c.turn ? '<span class="tag now">am Zug</span>' : '') +
              '</li>'
          )
          .join('')
      : '<li class="empty">Noch keine Initiative gewürfelt.</li>') +
    '</ol>';
  if (c.log && c.log.length)
    h +=
      '<details class="clog"><summary>Verlauf <small>' +
      c.log.length +
      '</small></summary><ul>' +
      c.log
        .slice()
        .reverse()
        .slice(0, 12)
        .map(
          (e) =>
            '<li><span>' +
            new Date(e.t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) +
            '</span>' +
            esc(clogView(e.x)) +
            '</li>'
        )
        .join('') +
      '</ul></details>';
  if (w.length)
    h += '<p class="hint">Würfelt noch: ' + w.map((x) => esc(x.name) + (x.me ? ' (du)' : '')).join(', ') + '</p>';
  if (lead && !c.turn && players().length)
    h +=
      '<div class="fgrp"><b>Überrascht? <small>Nachteil auf den Initiativewurf</small></b><div class="chips">' +
      players()
        .map(([u, p]) =>
          chip((c.surp || []).includes(u), esc(p.char || '?'), 'data-act="surpTog" data-arg="' + esc(u) + '"')
        )
        .join('') +
      '</div><p class="hint">Gegner überrascht: beim Hinzufügen „überrascht“ ankreuzen.</p></div>';
  const aw = awayList();
  if (aw.length)
    h +=
      '<p class="hint">Noch nicht im Kampf (zu weit weg): ' +
      aw.map((x) => esc(x.name) + (x.me ? ' (du)' : '')).join(', ') +
      ' – sie würfeln Initiative, sobald sie eingreifen, und werden einsortiert.</p>';
  if (lead && typeof saveReqForm === 'function') h += saveReqForm();
  const rs = (c.npcs || []).filter((x) => x.reserve);
  if (rs.length && lead) {
    const gs = {};
    rs.forEach((x) => {
      const k = x.grp || x.id;
      (gs[k] = gs[k] || []).push(x);
    });
    h +=
      '<div class="fgrp reserve"><b>Verstärkung (wartet)</b><div class="chips">' +
      Object.values(gs)
        .map(
          (g) =>
            '<button class="btn sm ghost" data-act="npcJoin" data-arg="' +
            esc(g[0].id) +
            '"' +
            (g[0].grp && g.length > 1 ? ' data-grp="' + esc(g[0].grp) + '"' : '') +
            '>' +
            esc(g.length > 1 ? g.length + '× ' + (BESTIARY[g[0].mid] || [g[0].name])[0] : g[0].name) +
            ' greift ein</button>'
        )
        .join('') +
      '</div></div>';
  }
  const meIn = !w.some((x) => x.me);
  if (typeof npcBulkBar === 'function') h += npcBulkBar();
  if (o.length)
    h +=
      '<div class="chips" style="margin:4px 0 10px"><button class="btn ghost sm" data-act="effNew">+ Effekt / Zustand mit Dauer</button>' +
      (lead ? '<button class="btn ghost sm" data-act="encOpen">+ Gegner</button>' : '') +
      '</div>';
  const initDone =
    c.turn &&
    meIn &&
    !(S.myInit && S.myInit.away && S.myInit.cid === c.id) &&
    !(
      typeof notIn === 'function' &&
      notIn(UID, S.table[UID]) &&
      !(S.myInit && S.myInit.cid === c.id)
    ); /* Kampf läuft und Initiative steht: kein „Neu würfeln“ mehr */
  h +=
    '<div class="fctl">' +
    (dmOut(UID) || initDone
      ? ''
      : '<div class="fgrp"><b>Deine Initiative</b><div class="chips"><button class="btn sm" data-act="initRoll">' +
        ((S.myInit && S.myInit.away && S.myInit.cid === c.id) ||
        (notIn(UID, S.table[UID]) && !(S.myInit && S.myInit.cid === c.id))
          ? 'Eingreifen: Initiative würfeln'
          : meIn
            ? 'Neu würfeln'
            : 'Initiative würfeln') +
        '</button>' +
        (!(S.myInit && S.myInit.away && S.myInit.cid === c.id)
          ? '<button class="btn ghost sm" data-act="initAway" title="Dein Held ist noch zu weit weg und greift später ein">Noch nicht dabei</button>'
          : '') +
        '<input type="number" id="initMan" placeholder="Wert" aria-label="Eigene Initiative eintragen"><button class="btn ghost sm" data-act="initSet">Eintragen</button></div></div>') +
    (lead && !o.length
      ? '<div class="fgrp"><b>Gegner</b><div class="chips"><button class="btn sm" data-act="encOpen">+ Gegner hinzufügen</button></div></div>'
      : '') +
    '</div>';
  return h;
}
function paintTurn() {
  hxCoreAfter();
  if (S.restWait && !onlineFight()) setTimeout(restWaitCheck, 0); /* K-03: vorgemerkte Gruppenrast nach dem Kampfende */
  /* NT-68 (Nutzertest 24.12.): endet der Kampf, bevor alle gewürfelt haben, blieb das Fenster «Kampf!» mit totem Knopf stehen */
  if (S.modal === 'initcall' && !(S.camp && S.combat?.active && S.combat.id === S.initCalled)) {
    S.modal = null;
    const m = $('#modal');
    if (m) m.hidden = true;
  }
  const el = $('#turnbar');
  if (!el) {
    if (!S.camp || !S.combat?.active) turnPill(false); /* Kampfende in einer anderen Ansicht */
    return;
  }
  dpRefreshTurn();
  const c = S.combat;
  if (!S.camp || !c || !c.active) {
    el.innerHTML = '';
    document.body.classList.remove('myturn');
    turnPill(false); /* Nutzertest 15.12.: schwebendes «Du bist am Zug» nach Kampfende entfernen */
    wasMyTurn = false;
    return;
  }
  const o = order(),
    cur = curEntry();
  const mine = cur && cur.key === 'p:' + UID;
  /* Begleiterzüge: Ist der eigene Begleiter am Zug, beendet der Besitzer dessen Zug (nicht nur die SL) */
  const myComp = !!(cur && cur.npc && cur.ally && UID && cur.compOwner === UID);
  let next = null;
  if (cur) {
    const i = o.findIndex((x) => x.key === cur.key);
    /* besiegte Gegner werden übersprungen, also auch hier nicht als Nächste nennen */
    next =
      o
        .slice(i + 1)
        .concat(o.slice(0, i + 1))
        .find((x) => !skipTurn(x)) || null;
  }
  /* K-01 (Grossaudit): Figur am Zug gelöscht oder Spieler weg – der Kampf läuft weiter, «Weiter ▸» bleibt */
  const gone = !cur && !!c.turn && o.length > 0;
  /* NT-76: ein liegen gebliebenes «Durchspalten» gehört zum eigenen Zug und hielt sonst die Schadensabfrage zurück */
  if (cur && !mine && $('#prompt [data-act="cleave"]')) orbPrompt('');
  const meWaiting = waiting().some((x) => x.me);
  const meAway =
    /* NT-69: die SL ohne eigenen Helden greift nicht ein («Nur einige …» zeigte ihr einen toten Knopf) */
    !dmOut(UID) &&
    ((S.myInit && S.myInit.away && S.myInit.cid === c.id) ||
      (notIn(UID, S.table[UID]) && !(S.myInit && S.myInit.cid === c.id && !S.myInit.away)));
  el.innerHTML =
    '<div class="wrap tb' +
    (mine ? ' mine' : '') +
    '"><span class="tbr">Runde ' +
    esc(c.round || 1) +
    '</span>' +
    (mine
      ? '<b class="tbme">Du bist am Zug!</b>'
      : gone
        ? '<span>Wer am Zug war, ist nicht mehr dabei</span>'
        : myComp
          ? '<b class="tbme">Dein Begleiter ist am Zug: ' + esc(cur.name) + '</b>'
          : cur
            ? '<span>Am Zug: <b>' +
              esc(cur.name) +
              '</b>' +
              (next
                ? next.key === 'p:' + UID
                  ? ' · <b class="tbnext">danach du</b>'
                  : ' · danach ' + esc(next.name)
                : '') +
              '</span>'
            : '<span>Kampf beginnt – Initiative würfeln</span>') +
    '<span class="tbsp"></span>' +
    (meAway
      ? '<span class="tbaway">Du bist noch nicht im Kampf</span><button class="btn sm" data-act="initRoll">Eingreifen</button>'
      : meWaiting
        ? '<button class="btn sm" data-act="initRoll">Initiative würfeln</button><button class="btn sm ghost" data-act="initAway">Noch nicht dabei</button>'
        : '') +
    (mine
      ? '<button class="btn sm glowbtn" data-act="turnEnd">Zug beenden</button>'
      : myComp
        ? '<button class="btn sm glowbtn" data-act="turnEnd" data-comp="' +
          esc(cur.key) +
          '">Begleiterzug beenden</button>'
        : (cur || gone) && (!S.meta.dm || isDM())
          ? '<button class="btn sm ghost" data-act="turnEnd" title="Gegner oder abwesende Spieler: weiter zum Nächsten">Weiter ▸</button>'
          : '') +
    (S.view !== 'camp' ? '<button class="link" data-act="view" data-arg="camp">Reihenfolge</button>' : '') +
    '</div>';
  document.body.classList.toggle('myturn', !!mine);
  /* F6: Der Zug ist am Helden vermerkt (Kampf, Runde, Zugplatz). Nach Neuladen, Wiederverbinden oder Heldenwechsel
     mitten im eigenen Zug bleibt verbraucht, was verbraucht ist, und Zugbeginn-Effekte laufen nicht ein zweites Mal. */
  const turnAt = (c.id || '') + '|' + (c.round || 1) + '|' + c.turn;
  const meNow = S.chars[S.cur];
  const sameTurn = !!(mine && !wasMyTurn && meNow && meNow.play.turn && meNow.play.turn.at === turnAt);
  if (mine && !wasMyTurn && meNow && !sameTurn && typeof turnReset === 'function') {
    const me = meNow;
    setTimeout(() => {
      turnReset(me);
      me.play.turn.at = turnAt;
      if (S.chars[S.cur] === me) commit();
    }, 0);
  }
  if (mine && !wasMyTurn && !sameTurn && typeof vfxTurn === 'function')
    setTimeout(vfxTurn, 0); /* goldener Impuls; Vibration nur mit Einwilligung */
  if (mine && !wasMyTurn && !sameTurn) turnCall(c.round || 1);
  /* NT-43 (Nutzertest 24.12.): ein nicht verlängerter Kampfrausch endet mit dem eigenen Zug, nicht erst zu Beginn des nächsten
     (SRD «lasts until the end of your next turn»); bis dahin galt die Resistenz eine Runde zu lang */
  if (wasMyTurn && !mine && meNow?.play.raging && !meNow.play.rageKeep) {
    rageEnd(meNow.play, 'in diesem Zug weder angegriffen, einen Rettungswurf erzwungen noch verlängert');
    setTimeout(() => S.chars[S.cur] === meNow && commit(), 0);
  }
  turnPill(!!mine);
  wasMyTurn = !!mine;
}
/* Eigener Zug gut sichtbar: grosse Ansage zu Zugbeginn (wird auch vorgelesen) und ein schwebender Knopf «Zug beenden»,
   solange die Zugleiste oben weggescrollt ist. Über dem Würfelfenster nie: dort steht das Ergebnis. */
function turnCall(round) {
  document.querySelectorAll('.turncall').forEach((x) => x.remove());
  const ch = S.chars[S.cur];
  const el = document.createElement('div');
  el.className = 'turncall';
  el.setAttribute('role', 'status');
  el.innerHTML =
    '<small>Runde ' + esc(round) + '</small><b>Du bist am Zug!</b>' + (ch ? '<span>' + esc(ch.name) + '</span>' : '');
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1900);
}
function turnPill(mine) {
  let p = $('#turnpill');
  if (!mine) {
    if (p) p.remove();
    return;
  }
  if (!p) {
    p = document.createElement('div');
    p.id = 'turnpill';
    /* Nutzertest 15.12.: in der Tisch-Ansicht fehlte der Weg zum Angriff */
    p.innerHTML =
      '<b>⚔<span class="tpx"> Du bist am Zug</span></b><button class="btn sm ghost" data-act="turnGo" aria-label="Angriff und Aktionen"><span class="tpx">Angriff · </span>Aktionen</button><button class="btn sm glowbtn" data-act="turnEnd">Zug beenden</button>';
    document.body.appendChild(p);
    /* B-02 (Grossaudit): Höhe der Würfelmeldung, damit der Knopf darüber steht statt darunter zu verschwinden */
    const toast = $('#toast');
    if (toast && typeof ResizeObserver === 'function')
      new ResizeObserver((_, ro) => {
        if (!p.isConnected) return ro.disconnect();
        const h = Math.ceil(toast.getBoundingClientRect().height);
        p.style.setProperty('--toast-h', (h ? h + 8 : 0) + 'px');
      }).observe(toast);
  }
  turnPillVis();
}
XA.turnGo = () => {
  /* NT-63 (Nutzertest 24.12.): aus «Fähigkeiten» oder «Ausrüstung» sprang der Knopf nur nach oben, die Angriffe stehen im Reiter «Kampf» */
  const ch = cur();
  if (!ch) return;
  const tab = !['kampf', 'alle'].includes(
    mgOf(derive(ch, S.hb))
  ); /* NT-87: ohne Werte brach es im Reiter «Zauber» ab */
  if (S.view !== 'sheet' || tab) {
    S.view = 'sheet';
    if (tab) XA.mg(null, 'kampf');
    else render();
  }
  setTimeout(() => {
    const tb = $('#turnbar');
    if (tb) tb.scrollIntoView({ block: 'center', behavior: 'smooth' });
    turnPillVis();
  }, 30);
};
function turnPillVis() {
  const p = $('#turnpill');
  if (!p) return;
  const tb = $('#turnbar');
  const r = tb && tb.getBoundingClientRect();
  p.classList.toggle('on', !r || !r.height || r.bottom < 70 || r.top > innerHeight);
}
addEventListener(
  'scroll',
  () => {
    if ($('#turnpill')) turnPillVis();
  },
  { passive: true }
);
function bannerToast(title, text) {
  const m = $('#mini');
  if (!m) return;
  const el = document.createElement('div');
  el.className = 'mt big';
  el.innerHTML = '<div><b>' + esc(title) + '</b><small>' + esc(text) + '</small></div>';
  m.prepend(el);
  while (m.children.length > 3) m.lastElementChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 400);
  }, 5000);
}
setInterval(() => {
  if (S.camp) paintCamp();
}, 30000);

/* ---------- Hinweis -> Feld ---------- */
function warnTarget(c, w) {
  const m = /^Stufe (\d+):/.exec(w);
  if (m) return [2, 'a-asi-' + m[1]];
  const mm = /^(.+)-Stufe (\d+):/.exec(w);
  if (mm) {
    const e = (c.classes || []).find((x) => x.C.name === mm[1]);
    if (e) return [2, 'a-asi-' + (e.primary ? '' : e.id) + mm[2]];
  }
  if (/^Multiclassing|Gesamtstufe/.test(w)) return [0, 'a-multi'];
  const um = /^Unterklasse wählen \((.+)\)/.exec(w);
  if (um) return [0, um[1] === c.cls.name ? 'a-sub' : 'a-multi'];
  const om = (c.optSets || []).find((o) => w.startsWith(o.label + ':'));
  if (om) return [3, 'a-opt-' + om.key];
  if (/^Kampfstil/.test(w)) return [3, 'a-style'];
  if (/^Einstimmung/.test(w)) return [5, 'a-items'];
  if (/^Hintergrund-Boni/.test(w)) return [1, 'a-bgplus'];
  if (/^Volk wählen/.test(w)) return [1, 'a-species'];
  if (/^Hintergrund wählen/.test(w)) return [1, 'a-bg'];
  if (/^(Punktekauf|Standardwerte|4W6 würfeln|Basiswerte)/.test(w)) return [2, 'a-abil'];
  if (/zusätzliche Fertigkeit/.test(w)) return [3, 'a-extra'];
  if (/^Expertise/.test(w)) return [3, 'a-exp'];
  if (/^Anrufungen/.test(w)) return [3, 'a-inv'];
  if (/^Mystisches Arkanum/.test(w)) return [4, 'a-arcanum'];
  if (/Zaubertricks/.test(w)) return [4, 'a-cantrips'];
  if (/vorbereitete Zauber|Vorbereitete Zauber/.test(w)) return [4, 'a-prep'];
  if (/Waffenmeisterschaften|^Keine Waffe eingetragen/.test(w)) return [5, 'a-weapons'];
  if (/^Startausrüstung/.test(w)) return [5, null];
  if (/^Keine Übung mit/.test(w))
    return Object.values(ARMOR).some((a) => w.includes(a.name)) || /Schild/.test(w) ? [5, 'a-armor'] : [5, 'a-weapons'];
  if (/Ordnung wählen/.test(w)) return [0, 'a-order'];
  if (/^Sprachen/.test(w)) return [STEP_END, 'a-lang'];
  const miZiel = (x) => {
    const slot = x ? (x.slot === 'asi' ? 'asi' + x.lv : x.slot) : 'bg';
    return [slot.startsWith('asi') ? 2 : 1, 'a-mi-' + slot];
  };
  const dz = /^Zauber «.+» doppelt \((.+)\):/.exec(w);
  if (dz) {
    /* Abendprobe 28.12.: doppelt aus Volk und Magie-Eingeweihter lässt sich nur beim Talent ändern, nicht bei der Klasse */
    const klasse = ((c.spell && c.spell.classes) || []).some((k) => dz[1].startsWith(k.name + ', '));
    const x = klasse ? null : c.feats.filter((f) => f.f.mi && dz[1].includes(f.f.name)).pop();
    return x ? miZiel(x) : [4, 'a-cantrips'];
  }
  if (/: Zauber wählen/.test(w)) return miZiel(c.feats.find((f) => f.f.mi && w.startsWith(f.f.name)));
  if (/\(Vielseitig\): Herkunftstalent wählen/.test(w)) return [1, 'a-hfeat'];
  if (/^Eigener Hintergrund: Herkunftstalent/.test(w)) return [1, 'a-bgfeat'];
  if (w.startsWith(c.sp.name + ':')) return [1, 'a-spskill'];
  /* Generalprobe 27.12.: Doppelte Fertigkeit aus Hintergrund und Volk lässt sich nur beim Volk ändern */
  if (/^Fertigkeit «.+» doppelt/.test(w) && c.sp.skillPick && w.includes(c.sp.name) && !w.includes(c.cls.name))
    return [1, 'a-spskill'];
  if (/Fertigkeit/.test(w)) return [3, 'a-skills'];
  return [0, null];
}
function goWarn(c, w) {
  if (!w) return;
  const [st, id] = warnTarget(c, w);
  S.view = 'build';
  S.step = st;
  render();
  const el = id && document.getElementById(id);
  if (el) {
    const det = el.closest('details');
    if (det && !det.open) det.open = true; /* Ziel in einem eingeklappten Bereich */
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  } else window.scrollTo(0, 0);
}

/* ---------- Render ---------- */
let rendering = false;
/* Reihenfolge: erst alles einfügen (Hilfe-Knöpfe), dann einmal messen (Seitenlayout) – so rechnet der Browser das Layout nur einmal */
/* FC-31 Wiederaufnahme: letzte Hauptansicht (Held, Bogen-Reiter, Abenteuer) gerätelokal merken; nie Dialoge oder halbe Abläufe */
const RESUME_VIEWS = ['sheet', 'camp', 'adv', 'spells', 'mobs', 'hb', 'help', 'heroes', 'build'];
/* Abendprobe 28.12.: Handys entladen die App im Hintergrund – ein Held im Bau geht am selben Schritt weiter.
   Nur Erschaffen: beim Bearbeiten wäre nach dem Neuladen der Stand für «Verwerfen» weg. */
const buildResumable = (id) => !!(typeof id === 'string' && nvOwn(S.chars, id) && S.chars[id].building);
let RESUME_LAST = '';
function resumeSave() {
  if (!RESUME_VIEWS.includes(S.view) || (typeof sheetPrintRestore !== 'undefined' && sheetPrintRestore)) return;
  if (S.view === 'build' && !buildResumable(S.cur)) return;
  const o = { v: S.view, c: S.cur || '', mg: sheetGroupValid(S.mg) ? S.mg : '', adv: S.adv || '' };
  if (S.view === 'build') o.st = S.step;
  const v = JSON.stringify(o);
  if (v === RESUME_LAST) return;
  try {
    localStorage.setItem('hb_resume', v);
    if (localStorage.getItem('hb_resume') === v) RESUME_LAST = v;
  } catch (e) {}
}
function resumeLoad() {
  let r = null;
  try {
    r = JSON.parse(localStorage.getItem('hb_resume') || 'null');
  } catch (e) {}
  if (!nvPlain(r) || !RESUME_VIEWS.includes(r.v)) return;
  if (r.v === 'sheet' && !(typeof r.c === 'string' && nvOwn(S.chars, r.c))) return;
  if (r.v === 'build') {
    if (!buildResumable(r.c)) return;
    S.step = Number.isInteger(r.st) && r.st >= 0 && r.st < STEPS.length ? r.st : 0;
  }
  if (typeof r.c === 'string' && nvOwn(S.chars, r.c)) S.cur = r.c;
  if (r.v === 'adv' && r.adv && !(typeof advGet === 'function' && advGet(r.adv))) r.adv = '';
  S.view = r.v;
  if (r.v === 'adv') S.adv = r.adv || null;
  if (sheetGroupValid(r.mg)) S.mg = r.mg;
  else S.mg = undefined;
}
/* R1-01 (Grossrunde 7.12.): Verlässt man ein Eingabefeld, indem man direkt auf einen Knopf tippt, feuert «change» mitten im Tipp
   (Finger noch unten). Ein Neuzeichnen in diesem Moment ersetzt den Knopf, der Tipp geht verloren (z. B. Name eintippen, dann
   Klasse wählen). Deshalb: Neuzeichnen aus einem solchen «change» erst nach dem Loslassen; der Zustand ist schon gespeichert. */
const PTR_CHG = { down: false, chg: false, deferred: false };
/* Generalprobe 27.12.: Am Handy kommt «pointerup» vor «mousedown», und erst dort verlässt der Tipp das Feld («change»). Der Schutz
   war dann schon aus, der erste Tipp nach jeder Eingabe ging verloren. Deshalb gilt er auch zwischen mousedown und mouseup;
   beim Wischen kommt statt pointerup nur pointercancel. */
for (const e of ['pointerdown', 'mousedown']) document.addEventListener(e, () => (PTR_CHG.down = true), true);
for (const e of ['pointerup', 'mouseup', 'pointercancel'])
  document.addEventListener(
    e,
    () => {
      PTR_CHG.down = false;
      PTR_CHG.chg = false;
      if (!PTR_CHG.deferred) return;
      PTR_CHG.deferred = false;
      setTimeout(ptrRenderWhenFree, 0);
    },
    true
  );
/* Grosstest 8.12. (R1-01): Ging der Tipp in ein anderes Eingabefeld, würde das Neuzeichnen genau dieses Feld ersetzen
   (Fokus und Tastatur weg). Dann erst neu zeichnen, wenn kein Eingabefeld mehr aktiv ist. */
function ptrRenderWhenFree() {
  if (PTR_CHG.down) {
    PTR_CHG.deferred = true;
    return;
  }
  const a = document.activeElement;
  const editable =
    a &&
    a !== document.body &&
    a.isConnected &&
    (a.tagName === 'TEXTAREA' ||
      a.tagName === 'SELECT' ||
      (a.tagName === 'INPUT' && !/^(button|checkbox|radio|submit|range|file|color|reset)$/i.test(a.type || '')));
  if (!editable) return render();
  a.addEventListener('focusout', () => setTimeout(ptrRenderWhenFree, 0), { once: true });
}
document.addEventListener(
  'change',
  (ev) => {
    if (!PTR_CHG.down || !ev.target || ev.target.tagName !== 'INPUT') return;
    PTR_CHG.chg = true; /* Mikroaufgaben liefen schon zwischen zwei Listenern – erst nach dem ganzen Ereignis zurücksetzen */
    setTimeout(() => (PTR_CHG.chg = false), 0);
  },
  true
);
const RENDERED = { view: '', step: -1 };
function render() {
  if (PTR_CHG.chg) {
    PTR_CHG.deferred = true;
    return;
  }
  if (rendering) return;
  rendering = true;
  /* Nutzertest 15.12.: «Hier noch offen» oben im Schritt wächst/schrumpft – den Rest nicht unter dem Finger verschieben */
  const soView = S.view,
    soStep = S.step,
    soEl = soView === 'build' ? document.querySelector('.stepopen') : null,
    soH = soEl ? soEl.offsetHeight + 14 : 0,
    soWas = soView === 'build' && RENDERED.view === 'build' && RENDERED.step === soStep;
  try {
    render0();
    openTrack();
  } finally {
    rendering = false;
  }
  if (soWas && S.view === 'build' && S.step === soStep && window.scrollY > 0) {
    const so1 = document.querySelector('.stepopen'),
      d = (so1 ? so1.offsetHeight + 14 : 0) - soH;
    if (d && Math.abs(d) < 2000) window.scrollBy(0, d);
  }
  RENDERED.view = S.view;
  RENDERED.step = S.step;
  resumeSave();
  {
    const fa = document.querySelector('.foot.srdattr');
    if (fa) fa.hidden = S.view === 'help';
  }
  /* Lizenztext nur einmal: in der Hilfe steht er schon */ if (typeof paintWarn === 'function') {
    try {
      paintWarn();
    } catch (e) {}
  }
  if (typeof addHelp === 'function') {
    try {
      addHelp();
    } catch (e) {}
  }
  if (S.view === 'sheet' && typeof layoutSheet === 'function') {
    try {
      layoutSheet();
    } catch (e) {}
  }
  if (typeof undoBarSync === 'function') undoBarSync();
}
/* Lange Listen (Zauber, Bestiarium) zeichnet der Browser nur, soweit sie sichtbar sind (content-visibility). Damit beim
   Neuzeichnen nichts springt, bekommen die neuen Einträge die Höhen der alten mit – die Seite liegt danach exakt gleich. */
const cvKey = (el) => {
  const b = el.querySelector('summary b');
  return b ? b.textContent : '';
};
function cvKeep(v) {
  const items = v.querySelectorAll('.cvl>details');
  if (!items.length) return null;
  const cs = getComputedStyle(items[0]);
  const pad =
    (parseFloat(cs.paddingTop) || 0) +
    (parseFloat(cs.paddingBottom) || 0) +
    (parseFloat(cs.borderTopWidth) || 0) +
    (parseFloat(cs.borderBottomWidth) || 0);
  const keep = [];
  let anchor = null;
  for (let i = 0; i < items.length; i++) {
    const el = items[i],
      key = cvKey(el),
      rect = el.getBoundingClientRect();
    keep.push([key, Math.max(0, rect.height - pad)]);
    if (!anchor && (rect.bottom > 0 || i === items.length - 1)) anchor = { i, k: key, top: rect.top };
  }
  return { keep, anchor };
}
function cvApply(v, keep) {
  const items = v.querySelectorAll('.cvl>details');
  if (items.length !== keep.length) return;
  for (let i = 0; i < items.length; i++)
    if (cvKey(items[i]) === keep[i][0]) items[i].style.containIntrinsicSize = 'auto ' + keep[i][1] + 'px';
}
/* Zusätzlich: den obersten sichtbaren Eintrag festhalten. Zeichnet der Browser im nächsten Bild weitere Einträge mit ihrer
   echten Höhe, rückt ein ResizeObserver (läuft vor dem Malen) die Seite sofort zurück – man sieht keinen Sprung. */
function cvFix(v, a) {
  const el = v.querySelectorAll('.cvl>details')[a.i];
  if (!el || cvKey(el) !== a.k) return false;
  const d = el.getBoundingClientRect().top - a.top;
  if (Math.abs(d) >= 0.5) window.scrollBy(0, d);
  return true;
}
let cvRO = null;
const cvStop = () => {
  if (cvRO) {
    cvRO.disconnect();
    cvRO = null;
  }
};
function cvHold(v, a) {
  cvStop();
  if (!cvFix(v, a) || typeof ResizeObserver !== 'function') return;
  const ro = new ResizeObserver(() => {
    if (cvRO === ro) cvFix(v, a);
  });
  cvRO = ro;
  v.querySelectorAll('.cvl').forEach((l) => ro.observe(l));
  let n = 0;
  const step = () => {
    if (cvRO !== ro) return;
    if (++n < 3) requestAnimationFrame(step);
    else cvStop();
  };
  requestAnimationFrame(step);
}
/* Wer selbst scrollt, hat Vorrang */
['wheel', 'touchmove', 'keydown'].forEach((t) => window.addEventListener(t, cvStop, { passive: true }));
function render0() {
  applyTheme();
  /* PO 29.11.: kein automatischer Beispielheld mehr beim ersten Start (von Hand weiterhin über loadSample) */
  if (!cur()) S.cur = Object.keys(S.chars)[0] || null;
  dpRefreshTurn();
  renderTop();
  const v = $('#view');
  const y = window.scrollY;
  cvStop();
  if (!cur() && (S.view === 'sheet' || S.view === 'build')) {
    sheetSearchReset();
    v.innerHTML = noHeroView();
    window.scrollTo(0, y);
    return;
  }
  /* PO 12.12.: ein fertiger Held kommt nur im Bearbeiten-Modus in die Erschaffen-Schritte (Fertig / Verwerfen) */
  if (S.view === 'build' && cur() && !cur().building && !(S.edit && S.edit.id === cur().id))
    S.edit = { id: cur().id, snap: JSON.parse(JSON.stringify(cur())) };
  const c = cur() && ['sheet', 'build'].includes(S.view) ? derive(cur(), S.hb) : null;
  hpSeen(S.view === 'build' ? cur() : null, c && c.hpMax);
  const saved = y > 0 ? cvKeep(v) : null;
  v.innerHTML =
    S.view === 'camp'
      ? renderCamp()
      : S.view === 'heroes'
        ? renderHeroes()
        : S.view === 'build'
          ? slimBanner(
              'erschaffen',
              (S.edit && cur() && S.edit.id === cur().id ? 'Held bearbeiten' : 'Held erschaffen') +
                '<small class="bstep">Schritt ' +
                ((+S.step || 0) + 1) +
                ' von ' +
                STEPS.length +
                ' · ' +
                esc(STEPS[+S.step || 0]) +
                '</small>',
              'Schritt für Schritt von der Klasse bis zur Ausrüstung – die App rechnet alles mit.'
            ) + renderBuild(c)
          : S.view === 'spells'
            ? slimBanner(
                'zauberbuch',
                'Zauberbuch',
                'Zauber des SRD 5.2.1 und Fablecrown-Eigeninhalte – nach Namen und Eigenschaften durchsuchbar.'
              ) + renderSpellBook()
            : S.view === 'hb'
              ? slimBanner('hausregeln', 'Hausregeln', 'Eigene Inhalte und Regeloptionen für deinen Tisch.') +
                renderHB()
              : S.view === 'mobs'
                ? '<div class="camp">' + bestiaryView() + '</div>'
                : S.view === 'adv' && typeof renderAdv === 'function'
                  ? renderAdv()
                  : S.view === 'help'
                    ? helpView()
                    : renderSheet(c);
  if (typeof sheetSearchRestore === 'function') sheetSearchRestore();
  if (S.view === 'heroes') heroFilterRestore();
  if (saved) cvApply(v, saved.keep);
  window.scrollTo(0, y);
  if (saved?.anchor) cvHold(v, saved.anchor);
}
/* TP nie über dem Maximum speichern: Stufe senken oder Klasse/Spezies wechseln im Erschaffen kann das Maximum verkleinern.
   Sonst sähen andere am Tisch z. B. «44/38», bis der Bogen einmal geöffnet wird. */
function hpClamp(ch) {
  try {
    const P = ch.play;
    if (!P || P.hp == null) return;
    const m = derive(ch, S.hb).hpMax;
    if (P.hp > m) P.hp = m;
  } catch (e) {}
}
/* Zielbezogene Änderungen immer mit der ID des tatsächlich betroffenen Helden speichern (Vault-Markierung inklusive). */
/* Abendprobe 28.12.: Steigt das TP-Maximum beim Bearbeiten (Drachen-Unterklasse, KON, Zäh), steigen die aktuellen TP mit –
   der erlittene Schaden bleibt gleich. Nur ausserhalb eines Kampfs und nur, wenn die Handlung die TP nicht selbst gesetzt hat. */
let HP_SEEN = null;
const hpSeen = (ch, max) => {
  HP_SEEN = ch && ch.play ? { id: ch.id, max, hp: ch.play.hp } : null;
};
function hpFollowMax(ch) {
  const a = HP_SEEN,
    P = ch.play;
  if (S.view !== 'build' || !a || a.id !== ch.id || ch.building || !P || P.hp !== a.hp || !(P.hp > 0)) return;
  if (S.combat && S.combat.active) return;
  let max;
  try {
    max = derive(ch, S.hb).hpMax;
  } catch (e) {
    return;
  }
  if (max !== a.max) P.hp = Math.min(max, Math.max(1, P.hp + max - a.max));
  hpSeen(ch, max);
}
function commitChar(ch, rerender = true) {
  if (ch) {
    ch.updated = Date.now();
    hpFollowMax(ch);
    hpClamp(ch);
    resBuildInit(ch);
    if (ch === cur() && typeof vfxObserve === 'function') vfxObserve(ch);
    persist('c', ch.id);
  }
  queueMe();
  if (rerender) render();
}
function commit(rerender = true) {
  commitChar(cur(), rerender);
}
/* PL-02 (Audit 7.12.): Aufbauressourcen (z. B. Taktpunkte) beginnen leer. Gespeichert wird «verbraucht»; fehlt der Wert beim
   ersten Erwerb, gilt alles als verbraucht (0 verfügbar). Ein vorhandener Stand wird nie überschrieben. */
function resBuildInit(ch) {
  if (!ch || !ch.play) return;
  let c = null;
  try {
    c = derive(ch, S.hb);
  } catch (e) {
    return;
  }
  ch.play.res = ch.play.res && typeof ch.play.res === 'object' ? ch.play.res : {};
  for (const r of c.res || []) if (r.build && ch.play.res[r.k] === undefined) ch.play.res[r.k] = r.max;
}
function noHeroView() {
  return (
    '<div class="camp"><div class="hero-intro banner" style="' +
    bannerStyle('paladin') +
    '"><h1>Noch kein Held</h1><p>Du hast im Moment keinen Helden. Erschaffe einen neuen oder lade einen gesicherten Helden.</p><div class="chips"><button class="btn big" data-act="newChar">Neuen Helden erschaffen</button><button class="btn ghost" data-act="loadSample">Beispielheld ansehen</button><button class="btn ghost" data-act="view" data-arg="heroes">Zu den Helden</button></div></div></div>'
  );
}

/* TP ändern (Schaden mit Temp-TP, 0 TP, Todesrettung, Massiver Schaden, Konzentration; Heilung; Temp-TP) */
const ETERNITY_Q = 'Ewigkeitsrune aktivieren? Statt auf 0 TP zu fallen, bleibst du bei 1 TP und erhältst temporäre TP.';
function eternityReady(ch, c) {
  const P = ch.play,
    r = c.res.find((x) => x.k === 'rkewig');
  return (
    !P.dead &&
    !!r &&
    (+P.res.rkewig || 0) < r.max &&
    c.optSets.some((o) => o.key === 'runes' && o.active.includes('ewig'))
  );
}
/* pre: vorab gegebene Antwort (hpChange fragt, bevor der Schaden abgezogen wird – Ja/Nein in der App) */
function eternityRescue(ch, c, pre) {
  const P = ch.play;
  if (P.hp !== 0 || !eternityReady(ch, c)) return false;
  if (!(pre === undefined ? window.confirm(ETERNITY_Q) : pre)) return false;
  const roll = rollExpr('2' + RW_DIE(c.lv('rk')) + sgn(c.mod.int));
  if (roll.invalid) return false;
  P.res.rkewig = (+P.res.rkewig || 0) + 1;
  P.hp = 1;
  P.temp = Math.max(+P.temp || 0, roll.total, 0);
  P.ds = [0, 0];
  wakeUp(P);
  pushLog({
    cid: ch.id,
    label: 'Ewigkeitsrune',
    total: 1,
    detail: roll.detail + ' · ' + P.temp + ' temporäre TP',
    share: true
  });
  return true;
}
/* Beistand hebt zuerst das Maximum, stapelt aber nicht. Rückgabe: um so viel steigen auch die aktuellen TP */
function hpAidUp(ch, n) {
  if (!Number.isInteger(n) || n <= 0 || n > 45) return 0;
  const P = ch.play,
    old = +P.hpAid || 0;
  if (P.hp == null) P.hp = derive(ch, S.hb).hpMax;
  if (n <= old) {
    bannerToast('Beistand wirkt schon', 'Der Zauber stapelt nicht mit sich selbst.');
    return 0;
  }
  P.hpAid = n;
  return n - old;
}
function hpChange(ch, arg, n, crit, source) {
  if (
    !ch ||
    S.chars[ch.id] !== ch ||
    !['dmg', 'heal', 'temp'].includes(arg) ||
    !Number.isSafeInteger(n) ||
    n <= 0 ||
    ch.play.dead
  )
    return false;
  const c = derive(ch, S.hb);
  const P = ch.play;
  if (P.hp == null) P.hp = c.hpMax;
  if (arg === 'dmg') {
    /* Würde der Schaden dich auf 0 TP bringen und ist die Ewigkeitsrune bereit: vor jeder Änderung fragen */
    const left = n - Math.min(+P.temp || 0, n);
    const eterPre =
      P.hp > 0 && left >= P.hp && left - P.hp < c.hpMax && eternityReady(ch, c)
        ? window.confirm(ETERNITY_Q)
        : undefined;
    let d = n;
    const ab = Math.min(P.temp, d);
    P.temp -= ab;
    d -= ab;
    const before = P.hp;
    if (before <= 0 && n > 0) {
      if (n >= c.hpMax) {
        pushLog({
          label: 'Massiver Schaden',
          total: '†',
          detail: n + ' Schaden bei 0 TP ist mindestens so hoch wie dein TP-Maximum – sofortiger Tod.'
        });
        fall(P);
      } else {
        const wasStable = P.stable;
        P.stable = false;
        P.ds[1] = Math.min(3, (P.ds[1] || 0) + (crit ? 2 : 1));
        pushLog({
          label: 'Schaden bei 0 TP',
          total: P.ds[1] + '/3',
          detail:
            (wasStable ? 'Du bist nicht mehr stabil. ' : '') +
            (crit
              ? '2 Fehlschläge (kritischer Treffer).'
              : '1 Fehlschlag beim Todesrettungswurf. War es ein kritischer Treffer, hake einen zweiten ab.')
        });
        if (P.ds[1] >= 3) fall(P);
      }
    } else {
      P.hp = Math.max(0, before - d);
      if (P.hp <= 0) {
        const over = d - before;
        const relR = c.res.find((r) => r.k === 'rel');
        if (over >= c.hpMax) {
          pushLog({
            label: 'Massiver Schaden',
            total: '†',
            detail: 'Der Restschaden (' + over + ') ist mindestens so hoch wie dein TP-Maximum – sofortiger Tod.'
          });
          fall(P);
        } else if (
          c.lv('hxguard') >= 15 &&
          c.res.some(
            (r) => r.k === 'hxg_hold' && validResUsed(P, r.k, r.max) !== null && validResUsed(P, r.k, r.max) < r.max
          )
        ) {
          P.res.hxg_hold = (+P.res.hxg_hold || 0) + 1;
          P.hp = 1;
          pushLog({
            cid: ch.id,
            label: 'Letzter Halt',
            total: 1,
            detail: 'Statt auf 0 TP zu fallen, bleibst du mit 1 TP stehen (1× pro langer Rast).'
          });
          if (P.conc) concCheck(ch, n);
        } else if (c.res.some((r) => r.k === 'bwundying' && (+P.res.bwundying || 0) < r.max)) {
          /* Schlachtblut 18: ohne Rückfrage, wie die Ausdauer des Orks */
          P.res.bwundying = (+P.res.bwundying || 0) + 1;
          P.hp = Math.max(1, Math.floor(c.hpMax / 2));
          pushLog({
            cid: ch.id,
            label: 'Unsterbliches Blut',
            total: P.hp,
            detail: 'Statt auf 0 TP fällst du auf die Hälfte deiner maximalen TP (1× pro langer Rast).'
          });
          if (P.conc) concCheck(ch, n);
        } else if (relR && (+P.res.rel || 0) < relR.max) {
          P.res.rel = (+P.res.rel || 0) + 1;
          P.hp = 1;
          pushLog({
            label: 'Unerbittliche Ausdauer',
            total: '1',
            detail: 'Statt auf 0 fällst du auf 1 TP (1× pro langer Rast).'
          });
          if (P.conc) concCheck(ch, n);
        } else if (P.raging && c.lv('bar') >= 11) {
          const dc = 10 + 5 * (+P.relRage || 0);
          const rr = 1 + Math.floor(rnd() * 20);
          const tot = rr + c.saves.con.val;
          P.relRage = (+P.relRage || 0) + 1;
          if (tot >= dc) {
            P.hp = 2 * c.lv('bar');
            pushLog({
              label: 'Unbändiger Kampfrausch',
              total: tot,
              detail:
                'KON-Rettungswurf SG ' +
                dc +
                ' geschafft (W20 ' +
                rr +
                ' ' +
                sgn(c.saves.con.val) +
                '): Du hast ' +
                P.hp +
                ' TP.',
              sides: 20,
              nat: rr
            });
            if (P.conc) concCheck(ch, n);
          } else {
            pushLog({
              label: 'Unbändiger Kampfrausch',
              total: tot,
              detail: 'KON-Rettungswurf SG ' + dc + ' misslungen.',
              sides: 20,
              nat: rr
            });
            if (eternityRescue(ch, c, eterPre) || phoenixRescue(ch, c)) {
              if (P.conc) concCheck(ch, n);
            } else {
              knockOut(P);
              hxCoreDown(ch, c);
            }
          }
        } else {
          if (eternityRescue(ch, c, eterPre) || phoenixRescue(ch, c)) {
            if (P.conc) concCheck(ch, n);
          } else {
            knockOut(P);
            hxCoreDown(ch, c);
          }
        }
      } else if (P.conc) concCheck(ch, n);
    }
  }
  if (arg === 'heal') {
    if (P.dead) return false;
    if (P.hp <= 0) {
      P.ds = [0, 0];
      P.stable = false;
      wakeUp(P);
    }
    P.hp = Math.min(c.hpMax, P.hp + n);
  }
  if (arg === 'temp') P.temp = Math.max(P.temp, n);
  commitChar(ch);
  return true;
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act,
    arg = t.dataset.arg,
    path = t.dataset.path,
    ch = cur();
  if (/^lu(?:[A-Z]|$)/.test(act) && !t.isConnected) return;
  const A = {
    view: () => {
      /* PO 12.12.: «Losspielen» schliesst das Erschaffen ab; danach Bearbeiten und Stufenaufstieg über den Bogen */
      if (t.dataset.done && ch) {
        /* Nutzertest 15.12. (Runde 2): offene Pflichtpunkte (Zauber, Fertigkeiten …) beim ersten Losspielen nachfragen */
        const wo = ch.building
          ? (buildNoWeapon(ch)
              ? ['Keine Waffe eingetragen (Ausrüstung)']
              : buildNoKit(ch)
                ? ['Startausrüstung noch nicht gewählt']
                : []
            ).concat(derive(ch, S.hb).warn)
          : [];
        if (
          wo.length &&
          !confirm(
            'Noch offen: ' +
              wo.slice(0, 3).join(' · ') +
              (wo.length > 3 ? ' (und ' + (wo.length - 3) + ' weitere)' : '') +
              '\nTrotzdem losspielen? Nachholen kannst du es später unter «Bearbeiten».'
          )
        )
          return;
        delete ch.building;
        undoForget(ch.id); /* NT-89: ↶ auf dem Bogen führte sonst zurück in den halbfertigen Helden (0 TP) */
        if (S.edit && S.edit.id === ch.id) S.edit = null;
        persist('c', ch.id);
      }
      S.view = arg;
      S.confirm = null;
      S.more = false;
      render();
      window.scrollTo(0, 0);
    },
    step: () => {
      if (!t.isConnected || !/^\d+$/.test(arg) || +arg >= STEPS.length) return;
      S.step = +arg;
      render();
      window.scrollTo(0, 0);
    },
    gowarn: () => {
      const c = derive(ch, S.hb);
      if (window.innerWidth < 1100) S.warnOpen = false;
      goWarn(c, c.warn[+arg]);
    },
    gostep: () => {
      S.view = 'build';
      S.step = +arg;
      render();
      window.scrollTo(0, 0);
    },
    newChar: () => {
      /* PO 20.12.: Volk und Hintergrund frei wählen, nichts vorgeben */
      const n = newChar({ name: 'Neuer Held', species: '', bg: '', bgPlus: {} });
      if (typeof myName === 'function' && myName() && !n.player) n.player = myName();
      n.building = true; /* PO 12.12.: im Bau, bis «Losspielen» */
      S.chars[n.id] = n;
      S.cur = n.id;
      S.view = 'build';
      S.step = 0;
      S.confirm = null;
      persist('c', n.id);
      render();
      window.scrollTo(0, 0);
    },
    dupChar: () => {
      const src = S.chars[arg] || ch;
      const n = JSON.parse(JSON.stringify(src));
      n.id = newChar().id;
      n.name = n.name.replace(/^Beispiel:\s*/, '') + ' (Kopie)';
      n.updated = Date.now();
      S.chars[n.id] = n;
      persist('c', n.id);
      render();
    },
    askDel: () => {
      S.confirm = 'del:' + arg;
      S.confirmAt = Date.now();
      render();
    },
    noDel: () => {
      S.confirm = null;
      render();
    },
    delChar: () => {
      /* Abendprobe 28.12.: «Wirklich löschen?» erscheint unter demselben Finger – ein Doppeltipp darf den Helden nicht löschen */
      if (Date.now() - (S.confirmAt || 0) < 700) return;
      delete S.chars[arg];
      persist('c', arg);
      if (S.cur === arg) S.cur = Object.keys(S.chars)[0] || null;
      S.confirm = null;
      try {
        localStorage.setItem('hb_sample_done', '1');
      } catch (e) {}
      if (!S.cur && (S.view === 'sheet' || S.view === 'build')) S.view = 'heroes';
      render();
    },
    loadSample: () => {
      const s = sampleChar();
      S.chars[s.id] = s;
      S.cur = s.id;
      persist('c', s.id);
      S.view = 'sheet';
      render();
    },
    play: () => {
      S.cur = arg;
      S.view = 'sheet';
      S.confirm = null;
      lsSet([]);
      render();
      window.scrollTo(0, 0);
    },
    edit: () => {
      S.cur = arg;
      const c0 = S.chars[arg];
      const bau = !!(c0 && c0.building);
      S.edit = c0 && !bau ? { id: arg, snap: JSON.parse(JSON.stringify(c0)) } : null;
      S.view = 'build';
      S.step = c0 && !bau ? STEPS.length - 1 : 0;
      S.confirm = null;
      lsSet([]);
      render();
      window.scrollTo(0, 0);
    },
    editDone: () => {
      S.edit = null;
      S.view = 'sheet';
      render();
      window.scrollTo(0, 0);
    },
    editDrop: () => {
      const e = S.edit;
      const c0 = e && S.chars[e.id];
      if (!c0) {
        S.edit = null;
        return;
      }
      /* D-10 (Grossaudit): Inventar und Gold bleiben, darum die Startpakete von vor dem Bearbeiten wiederherstellen */
      const kits = ['cls', 'bg'].filter(
        (s) => (e.kit || {})[s] || (c0.startKit || {})[s] !== (e.snap.startKit || {})[s]
      ); /* NT-18: auch über einen Umweg zurück zum selben Paket */
      kits.forEach((s) => kitUndo(c0, s));
      const KEEP = ['id', 'play', 'items', 'inv', 'coins', 'comps', 'xp', 'notes', 'updated'];
      for (const k of Object.keys(c0)) if (!KEEP.includes(k)) delete c0[k];
      for (const [k, v] of Object.entries(e.snap)) if (!KEEP.includes(k)) c0[k] = v;
      for (const s of kits) {
        /* Waffen und Rüstung stehen schon im alten Stand: hier nur, was von Inventar und Gold herauskam (NT-01) */
        const x = (e.kit || {})[s];
        if (!x || !kitOf(c0, s)) continue;
        c0.inv = undoMove(x.left.inv, x.had.inv, c0.inv || [], 'inv');
        c0.coins = undoMove(x.left.coins, x.had.coins, coinsOf(c0), 'coins');
      }
      S.edit = null;
      S.cur = c0.id;
      hpFollowMax(c0); /* noch in der Bau-Ansicht: TP gehen mit dem Maximum zurück */
      S.view = 'sheet';
      commit();
      window.scrollTo(0, 0);
      bannerToast('Änderungen verworfen', 'Werte wie vor dem Bearbeiten; TP, Inventar und Notizen bleiben aktuell.');
    },
    exportOne: () => {
      const c = S.chars[arg] || ch;
      doExport([c], fileName(c));
    },
    exportAll: () => doExport(Object.values(S.chars), 'Fablecrown_Sicherung.json', true),
    importText: () => openModal('import'),
    closeModal: () => {
      if (S.modal === 'lvl') S.lu = null;
      S.modal = null;
      $('#modal').hidden = true;
    },
    copyEx: async () => {
      const ta = $('#exText');
      try {
        await navigator.clipboard.writeText(ta.value);
        t.textContent = 'Kopiert ✓';
      } catch (e) {
        ta.focus();
        ta.select();
        t.textContent = 'Markiert – jetzt kopieren';
      }
    },
    doImport: () => {
      /* Nutzertest 15.12.: eine eingefügte Einladung ist kein Held – direkt dem Tisch beitreten */
      const raw = $('#imText').value || '';
      if (!/^\s*[{[]/.test(raw) && /[#&?]raum=|Raumcode:/i.test(raw) && campSlug(campCodeFrom(raw))) {
        if (!confirm('Das ist eine Einladung zum Spieltisch. Jetzt beitreten?')) return;
        S.modal = null;
        $('#modal').hidden = true;
        S.view = 'camp';
        joinCamp(raw);
        render();
        return;
      }
      try {
        importJson($('#imText').value);
        $('#modal').hidden = true;
      } catch (e) {
        const er = $('#imErr');
        er.hidden = false;
        er.textContent =
          (e && e.message ? e.message : 'Das sieht nicht nach einem exportierten Helden aus.') +
          ' Bitte den ganzen Text einfügen.';
      }
    },
    setCls: () => {
      if (ch.cls !== arg && CLASSES[arg]) {
        /* PO 21.12.: Klassenwechsel nicht still – vorher sagen, was verloren geht, danach, was angepasst wurde */
        const lost = [
          [(ch.classSkills || []).length, 'Fertigkeiten der Klasse'],
          [(ch.expertise || []).length, 'Expertise'],
          [(ch.cantrips || []).length + (ch.spells || []).length, 'Zauber'],
          [ch.sub, 'Unterklasse'],
          [(ch.styles || []).length, 'Kampfstil'],
          [(ch.invocations || []).length, 'Anrufungen'],
          [(ch.opts || []).length, 'Klassenoptionen'],
          [ch.order, 'Ordnung'],
          [ch.startKit && ch.startKit.cls, 'Startpaket der Klasse']
        ]
          .filter(([v]) => v)
          .map(([, l]) => l);
        if (
          lost.length &&
          !confirm(
            'Klasse zu ' +
              CLASSES[arg].name +
              ' wechseln?\nDabei geht verloren: ' +
              lost.join(', ') +
              '.\nDu wählst es für die neue Klasse neu.'
          )
        )
          return;
        const base0 = JSON.stringify(ch.base),
          bg0 = ch.bg,
          plus0 = JSON.stringify(ch.bgPlus || {});
        /* PO 9.12.: unberührte Werte gehören zur alten Klasse → für die neue Klasse neu verteilen */
        const b0 = bgOf(ch),
          oldPlus =
            b0 && Array.isArray(b0.abil) && b0.abil.length >= 3 && ch.bgMode === '21'
              ? { [b0.abil[0]]: 2, [b0.abil[2]]: 1 }
              : null;
        /* A-05 (Audit 9.12.): nur Standardwerte und 4W6 folgen der Klasse; Punktekauf und freie Werte bleiben, wie sie sind */
        const autoAbil =
          (ch.method === 'standard' || ch.method === 'roll') &&
          (abilSame(ch.base, abilAuto(ch, ch.cls)) || (ch.method === 'standard' && abilSame(ch.base, newChar().base)));
        const autoBg = bgPlusSame(ch.bgPlus, bgAutoPlus(ch, ch.cls)) || (oldPlus && bgPlusSame(ch.bgPlus, oldPlus));
        /* G-01 (Grosstest 11.12.): unberührter Standard-Hintergrund (Soldat) folgt der Empfehlung der Klasse –
           sonst landet z. B. der Magier ohne Zutun bei STÄ 16 und INT 15 */
        const autoBgPick = autoBg && ch.bg === newChar().bg && !ch.bgFeat && !(ch.startKit && ch.startKit.bg);
        if (autoAbil) ch.base = abilAuto(ch, arg);
        if (autoBgPick) {
          const sg = bgSuggest({ cls: CLASSES[arg], char: Object.assign({}, ch, { cls: arg }) });
          if (sg && sg !== ch.bg && BACKGROUNDS[sg]) {
            if (typeof kitUndo === 'function') kitUndo(ch, 'bg');
            ch.bg = sg;
          }
        }
        if (autoBg) ch.bgPlus = bgAutoPlus(ch, arg);
        if (typeof kitUndo === 'function') kitUndo(ch, 'cls'); /* PL-03: Startpaket der alten Klasse heraus */
        ch.multi = (ch.multi || []).filter((m) => m.cls !== arg);
        ch.sub = '';
        ch.opts = [];
        ch.cls = arg;
        ch.classSkills = [];
        ch.expertise = [];
        ch.order = '';
        ch.cantrips = [];
        ch.spells = [];
        ch.styles = [];
        ch.invocations = [];
        const adj = [];
        if (JSON.stringify(ch.base) !== base0) adj.push('Attributswerte nach ' + CLASSES[arg].name + ' verteilt');
        if (ch.bg !== bg0) adj.push('Hintergrund ' + bgOf(ch).name + ' gewählt');
        else if (JSON.stringify(ch.bgPlus || {}) !== plus0) adj.push('Hintergrund-Boni auf die neuen Hauptattribute');
        if (adj.length) bannerToast('Klasse gewechselt', 'Angepasst: ' + adj.join(' · ') + '. Du kannst alles ändern.');
      }
      commit();
    },
    setSpecies: () => {
      if (ch.species !== arg) {
        ch.species = arg;
        ch.speciesChoice = SPECIES[arg].choice ? Object.keys(SPECIES[arg].choice.opts)[0] : '';
        ch.speciesSkill = '';
      }
      commit();
    },
    bgFeatReset: () => {
      ch.bgFeat = '';
      commit();
    },
    setBg: () => {
      if (ch.bg !== arg && typeof kitUndo === 'function') kitUndo(ch, 'bg'); /* PL-03 */
      ch.bg = arg;
      ch.bgFeat = '';
      ch.bgPlus = bgAutoPlus(ch, ch.cls); /* PO 9.12.: +2/+1 auf die Hauptattribute der Klasse */
      commit();
    },
    bgMode: () => {
      ch.bgMode = arg;
      /* A-03 (Audit 9.12.): auch «+2 und +1» wird wie bei der Hintergrundwahl nach der Klasse vorbelegt */
      ch.bgPlus = bgAutoPlus(ch, ch.cls);
      commit();
    },
    bgPlus: () => {
      const v = +t.dataset.val;
      if (ch.bgMode === '21' && v) for (const k of Object.keys(ch.bgPlus)) if (+ch.bgPlus[k] === v) ch.bgPlus[k] = 0;
      ch.bgPlus[path] = v;
      commit();
    },
    lvl: () => {
      const others = (ch.multi || []).reduce((a, m) => a + (+m.level || 0), 0);
      ch.level = Math.max(1, Math.min(20 - others, ch.level + +arg));
      commit();
    },
    mcLvl: () => {
      const m = ch.multi[+arg];
      if (!m) return;
      const others = ch.level + ch.multi.reduce((a, x, i) => a + (i === +arg ? 0 : +x.level || 0), 0);
      m.level = Math.max(1, Math.min(20 - others, m.level + +t.dataset.d));
      commit();
    },
    mcDel: () => {
      ch.multi.splice(+arg, 1);
      commit();
    },
    method: () => {
      /* Nutzertest 15.12.: Hin- und Herschalten löscht den Punktekauf bzw. freie Werte nicht (Merker bis zum Neuladen) */
      const mem = (METHOD_MEM[ch.id] = METHOD_MEM[ch.id] || {});
      if (ch.method === 'pointbuy' || ch.method === 'manual') mem[ch.method] = { ...ch.base };
      const back = (arg === 'pointbuy' || arg === 'manual') && ch.method !== arg ? mem[arg] : null;
      ch.method = arg;
      if (arg === 'standard') ch.base = abilAuto(ch, ch.cls); /* PO 9.12.: Standardwerte nach Empfehlung der Klasse */
      if (arg === 'pointbuy') ch.base = back ? { ...back } : { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
      if (arg === 'manual' && back) ch.base = { ...back };
      if (arg === 'manual') AB.forEach((a) => +ch.base[a] > 0 || (ch.base[a] = 8)); /* nach «Selbst verteilen» */
      if (arg === 'roll' && abilRolled(ch)) abilAssign(ch, abilRolled(ch));
      commit();
    },
    goopen: () => goWarn(derive(ch, S.hb), arg),
    langT: () => {
      const l = langList(ch);
      const i = l.indexOf(arg);
      if (i >= 0) l.splice(i, 1);
      else l.push(arg);
      ch.languages = l.join(', ');
      commit();
    },
    rollAbil: () => {
      const vals = [],
        det = [];
      for (let i = 0; i < 6; i++) {
        const d = [0, 0, 0, 0].map(() => 1 + Math.floor(rnd() * 6)).sort((x, y) => y - x);
        vals.push(d[0] + d[1] + d[2]);
        det.push(d[0] + d[1] + d[2] + ' (' + d.slice(0, 3).join('+') + ', ' + d[3] + ' gestrichen)');
      }
      ch.method = 'roll';
      ch.rolled = vals;
      abilAssign(ch, vals);
      pushLog({ label: 'Attributswerte (4W6, tiefsten streichen)', total: Math.max(...vals), detail: det.join(' · ') });
      commit();
    },
    abilClear: () => {
      if (!abilPool(ch)) return;
      ch.base = {};
      commit();
    },
    abilSuggest: () => {
      if (!abilPool(ch)) return;
      ch.base = abilAuto(ch, ch.cls);
      commit();
    },
    pb: () => {
      ch.base[path] = Math.max(8, Math.min(15, ch.base[path] + +arg));
      commit();
    },
    asiPlus: () => {
      const a = (ch.asi[arg] = ch.asi[arg] || { feat: 'asi' });
      a.plus = a.plus || {};
      a.plus[path] = +t.dataset.val;
      commit();
    },
    asiSave: () => {
      const a = (ch.asi[arg] = ch.asi[arg] || {});
      a.save = path;
      commit();
    },
    asiOne: () => {
      const a = (ch.asi[arg] = ch.asi[arg] || {});
      a.plus = { [path]: 1 };
      commit();
    },
    pick: () => {
      setP(ch, path, t.dataset.val);
      commit();
    },
    flip: () => {
      setP(ch, path, !getP(ch, path));
      commit();
    },
    toggle: () => {
      let a = getP(ch, path);
      if (!Array.isArray(a)) {
        a = [];
        setP(ch, path, a);
      }
      const v = t.dataset.val,
        i = a.indexOf(v);
      /* Nutzertest 15.12.: die Warnung «doppelt» steht oben im Schritt, oft ausserhalb des Bildschirms – neu entstandene direkt melden */
      const dup = () => derive(ch, S.hb).warn.filter((w) => /doppelt/.test(w));
      const d0 = i < 0 ? dup() : null;
      if (i >= 0) a.splice(i, 1);
      else {
        const mx = +t.dataset.max || 99;
        if (a.length >= mx) a.shift();
        a.push(v);
      }
      commit();
      if (d0) {
        const nw = dup().filter((w) => !d0.includes(w));
        if (nw.length) bannerToast('Doppelt gewählt', nw[0]);
      }
    },
    rmW: () => removeWeapon(ch, +arg),
    mode: () => {
      S.mode = arg;
      render();
    },
    d20: () => {
      const c = derive(ch, S.hb);
      d20(+t.dataset.mod, t.dataset.label, { kind: t.dataset.kind || 'check', crit: c.critRange });
    },
    dmg: () => rollDmg(t.dataset.expr, t.dataset.label),
    hp: () => {
      const n = Math.max(0, +$('#hpAmt').value || 0);
      if (!n) {
        $('#hpAmt').focus();
        return;
      }
      /* R4-01 (Grossrunde 7.12.): Ein Tippfehler (200 statt 20) darf nicht ohne Rückfrage sofort töten */
      if (arg === 'dmg') {
        const c = derive(ch, S.hb),
          hp = ch.play.hp == null ? c.hpMax : +ch.play.hp,
          rest = n - hp - (+ch.play.temp || 0);
        if (
          !ch.play.dead &&
          rest >= c.hpMax &&
          !confirm(
            n +
              ' Schaden eintragen?\nDas ist massiver Schaden: ' +
              ch.name +
              ' stirbt sofort. Bei einem Tippfehler «Nein» wählen. OK = Ja eintragen, Abbrechen = Nein'
          )
        )
          return;
      }
      if (arg === 'temp') {
        const mx = derive(ch, S.hb).hpMax;
        if (
          n > Math.max(50, mx) &&
          !confirm(n + ' temporäre TP eintragen?\nDas ist mehr als dein TP-Maximum (' + mx + ').')
        )
          return;
      }
      S.hpOpen = false;
      /* Nutzertest 15.12.: von Hand eingetragener Schaden – ein später eintreffender Treffer fragt dann nach (Offline-Fall) */
      if (arg === 'dmg') S.hpManual = { cid: ch.id, t: Date.now(), n };
      hpChange(ch, arg, n);
    },
    spendHd: () => {
      const c = derive(ch, S.hb);
      if (rule('hdrest') || c.hdPool.length > 1) return shortRestOpen(ch);
      const pools = hdPools(c, ch.play);
      const p = pools.find((x) => x.used < x.n);
      const hpNow = ch.play.hp == null ? c.hpMax : ch.play.hp;
      if (p && hpNow >= c.hpMax && !confirm('Du hast volle TP. Trefferwürfel trotzdem ausgeben?\nEr heilt nichts.'))
        return;
      if (p && spendHdDie(ch, p.d)) commit();
    },
    deathRoll: () => {
      if (!ch || (arg && arg !== ch.id)) return;
      const c = derive(ch, S.hb);
      const P = ch.play;
      if (P.hp == null) P.hp = c.hpMax;
      if (P.stable) {
        pushLog({
          label: 'Todesrettungswurf',
          total: '✓',
          detail: 'Du bist stabil – keine Todesrettungswürfe mehr, bis du Schaden nimmst.'
        });
        return;
      }
      if (P.hp > 0 || P.dead) return;
      /* R4-13: im Kampf zählt pro Zug nur ein Todesrettungswurf (oft ein doppelter Tipp) */
      const fightNow = typeof inFight === 'function' && inFight(ch);
      if (fightNow && turnSt(ch).ds) {
        const t = 'Zweiter Todesrettungswurf',
          m =
            'In diesem Zug hast du schon einen Todesrettungswurf gemacht. Pro Zug zählt nur einer. Ein neuer Zug beginnt mit «Neuer Zug» oder beim Zugwechsel am Tisch.';
        if (!confirm(t + '?\n' + m + '\nOK = Trotzdem würfeln, Abbrechen = Nicht würfeln')) return;
        if (typeof ruleNote === 'function') ruleNote(ch, t, m);
      }
      const notes = [];
      const ev = echtTake(20);
      let r = ev ? ev[0] : 1 + Math.floor(rnd() * 20);
      if (ev) notes.push('echter Würfel');
      if (ch.species === 'halfling' && r === 1) {
        r = 1 + Math.floor(rnd() * 20);
        notes.push('Glück: 1 neu gewürfelt');
      }
      const survivor = c.lv('fig') >= 18 && c.subOf('fig') === 'champion',
        lifeRune = c.optSets?.find((o) => o.key === 'runes')?.active.includes('leben');
      /* R-04: der Schalter Vorteil/Nachteil gilt wie bei jedem anderen Wurf (z. B. Leuchtfeuer der Hoffnung) */
      const dsAdv = survivor || lifeRune || S.mode === 'adv',
        dsDis = S.mode === 'dis';
      if (dsAdv !== dsDis) {
        let r2 = ev && ev[1] ? ev[1] : 1 + Math.floor(rnd() * 20);
        if (ch.species === 'halfling' && r2 === 1) r2 = 1 + Math.floor(rnd() * 20);
        notes.push(
          (survivor ? 'Überlebender' : lifeRune ? 'Lebensrune' : 'gewählt') +
            ': ' +
            (dsAdv ? 'Vorteil ' : 'Nachteil ') +
            r +
            '/' +
            r2
        );
        r = dsAdv ? Math.max(r, r2) : Math.min(r, r2);
      }
      if (survivor && r >= 18) {
        r = 20;
        notes.push('18–20 zählt als 20');
      }
      const ex = 2 * (+P.exh || 0);
      let eff = r;
      if (r !== 20 && r !== 1) {
        if (ex) notes.push('Erschöpfung −' + ex);
        if (c.saveAll) notes.push('Boni auf Rettungswürfe ' + sgn(c.saveAll));
        eff += c.saveAll - ex;
        if (P.fx?.bless) {
          const b = 1 + Math.floor(rnd() * 4);
          notes.push('Segnen +1W4 [' + b + ']');
          eff += b;
        }
      }
      let msg = '';
      if (r === 20) {
        P.hp = 1;
        P.ds = [0, 0];
        P.stable = false;
        wakeUp(P);
        msg =
          'Natürliche 20: Du erhältst 1 TP zurück.' +
          (P.cond.includes('unconscious')
            ? ' Ein anderer Effekt hält dich weiterhin bewusstlos.'
            : ' Du bist wieder bei Bewusstsein.');
      } else if (r === 1) {
        P.ds[1] = Math.min(3, P.ds[1] + 2);
        msg = 'Natürliche 1: zwei Fehlschläge';
      } else if (eff >= 10) {
        P.ds[0] = Math.min(3, P.ds[0] + 1);
        msg = 'Erfolg';
      } else {
        P.ds[1] = Math.min(3, P.ds[1] + 1);
        msg = 'Fehlschlag';
      }
      if (P.ds[0] >= 3 && P.hp <= 0) {
        msg += ' – stabil (bewusstlos, 0 TP, keine weiteren Würfe)';
        P.stable = true;
        P.ds = [0, 0];
      }
      if (P.ds[1] >= 3) {
        msg += ' – gefallen';
        fall(P);
      }
      if (fightNow) turnSt(ch).ds = true;
      pushLog({
        label: 'Todesrettungswurf',
        total: eff,
        detail: msg + (notes.length ? ' · ' + notes.join(' · ') : ''),
        sides: 20,
        nat: r,
        crit: r === 20,
        fumble: r === 1
      });
      commit();
    },
    pip: () => {
      const P = ch.play;
      const v = +arg;
      if (!Number.isInteger(v) || v < 0) return;
      const c = derive(ch, S.hb);
      if (path === 'ds0' && v <= 3) {
        P.ds[0] = v;
        /* NT-65: drei von Hand angekreuzte Erfolge stabilisieren wie drei gewürfelte */
        if (v >= 3 && P.hp <= 0) {
          P.stable = true;
          P.ds = [0, 0];
        }
      } else if (path === 'ds1' && v <= 3) {
        P.ds[1] = v;
        if (v >= 3) fall(P);
      } else if (path === 'pact' && c.spell.pact && v <= c.spell.pact.n) P.pact = v;
      else if (/^slots\.[1-9]$/.test(path) && v <= (c.spell.slots[+path.slice(6) - 1] || 0)) P.slots[path.slice(6)] = v;
      else if (path.startsWith('res.') && c.res.some((r) => r.k === path.slice(4) && v <= r.max)) {
        const was = +P.res[path.slice(4)] || 0;
        /* NT-15 (Nutzertest 24.12.): Tatendrang über den Punkt verbrauchte nur die Nutzung, die Aktion blieb verbraucht */
        if (path === 'res.as' && v > was && inFight(ch) && !offTurn() && !turnSt(ch).aSurge)
          return turnRun(ch, 'f:surge');
        /* NT-37 (zwei Tester): ebenso Tiergestalt (ohne Formwahl) und Bardische Inspiration (ohne Empfänger) */
        if (path === 'res.ws' && v > was && !offTurn()) return turnRun(ch, 'f:wshape');
        if (path === 'res.insp' && v > was && inFight(ch) && !offTurn() && !turnSt(ch).b) return turnRun(ch, 'f:binsp');
        /* Lean 27.12.: jede Ressource mit genau einer Fähigkeit löst sie im eigenen Zug aus (Zweiter Atem kostete über den
           Punkt keine Bonusaktion, Fluchmarke und Kampfrausch zählten nur die Nutzung) */
        const pf = v === was + 1 && inFight(ch) && !offTurn() ? pipFeat(c, path.slice(4)) : null;
        if (pf) return turnRun(ch, 'f:' + pf.id);
        P.res[path.slice(4)] = v;
        /* Nutzertest 15.12.: Zweiter Atem über den Punkt antippen heilt auch (vorher nur Nutzung verbraucht) */
        if (path === 'res.sw' && v === was + 1 && c.lv('fig') > 0)
          tHealSelf(ch, c, '1W10+' + c.lv('fig'), 'Zweiter Atem');
      } else return;
      commitChar(ch);
    },
    campJoin: () => {
      const v = ($('#campCode').value || '').trim();
      if (!v) {
        $('#campCode').focus();
        return;
      }
      joinCamp(v);
    },
    campLeave: () => {
      leaveCamp();
      render();
    },
    campShare: () => {
      if (S.share && !S.secret) S.secret = true;
      else if (S.share) {
        S.share = false;
        S.secret = false;
      } else S.share = true;
      saveCampPref();
      queueMe();
      render();
    },
    mercy: () => decide(arg, 'mercy'),
    doom: () => decide(arg, 'death'),
    dmTake: () => {
      /* B-01 (Audit 9.12.): Übernahme einer bestehenden Spielleitung nur nach Rückfrage, ein Fehltipp kostet sonst die SL-Werkzeuge */
      const dm = S.meta.dm;
      if (
        dm &&
        dm !== UID &&
        !window.confirm(
          dmLabel('Jemand anderes') +
            ' leitet die Runde. Wirklich selbst übernehmen?\nDie bisherige Spielleitung verliert dann ihre SL-Werkzeuge. Nur tun, wenn ihr das am Tisch so abgemacht habt.'
        )
      )
        return;
      saveMeta({ dm: UID });
    },
    dmDrop: () => saveMeta({ dm: null }),
    selfMercy: () => {
      const P = ch.play;
      P.dead = false;
      P.deathFinal = false;
      P.hp = 1;
      P.ds = [0, 0];
      wakeUp(P);
      pushLog({ label: 'Gnade', total: '✓', detail: ch.name + ' kehrt mit 1 TP zurück' });
      commit();
    },
    logOpen: () => {
      S.logOpen = !S.logOpen;
      paintCamp();
    },
    logFilter: () => {
      S.logFilter = arg;
      paintCamp();
    },
    fightStart: () => {
      if (hpEndBlocked()) {
        hpRetryEnd();
        return;
      }
      if (!hpCanLead()) {
        bannerToast('Nur die Spielleitung', 'Bitte zuerst die Spielleitung festlegen.');
        return;
      }
      S.myInit = null;
      const inv = S.modal === 'fightpick' && Array.isArray(S.fightInv) ? S.fightInv.slice() : null;
      if (S.modal === 'fightpick') {
        S.modal = null;
        $('#modal').hidden = true;
      }
      saveCombat(
        Object.assign(
          { id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() },
          inv ? { inv } : {}
        )
      );
      /* V6 (PO 24.12.): Die SL ohne eigenen Helden wählt als Nächstes ohnehin die Gegner */
      if (isDM() && dmOut(UID) && typeof encPlanner === 'function') {
        S.enc = S.enc || { name: '', mobs: [{ mid: '', n: 1 }], lv: '', np: '' };
        encPlanner();
      }
      setTimeout(() => {
        if (typeof initCall === 'function') initCall();
      }, 300);
    },
    campHead: () => {
      S.campHd = !S.campHd;
      campHeadPaint();
    },
    fightGo: () => {
      const o = order().filter((x) => !skipTurn(x));
      if (o.length)
        saveCombat(
          Object.assign({}, S.combat, {
            turn: o[0].key,
            turnAt: { v: o[0].v, dex: o[0].dex, name: o[0].name },
            round: 1,
            t: Date.now(),
            log: clog(S.combat, 'Kampf beginnt – Runde 1: ' + o[0].name + ' ist am Zug')
          })
        );
    },
    fightReset: () => {
      if (hpEndBlocked()) {
        hpRetryEnd();
        return;
      }
      if (!hpCanLead()) return;
      const c = S.combat;
      if (!c) return;
      const gr = {};
      const npcs = (c.npcs || [])
        .filter((x) => !(x.hpMax > 0 && x.hp <= 0))
        .map((x) => {
          const r = x.grp ? (gr[x.grp] = gr[x.grp] || 1 + Math.floor(rnd() * 20)) : 1 + Math.floor(rnd() * 20);
          return Object.assign({}, x, { v: r + (+x.dex || 0) });
        });
      S.myInit = null;
      queueMe();
      saveCombat({
        id: 'k' + hpNewId(),
        active: true,
        round: 1,
        turn: null,
        npcs,
        t: Date.now(),
        effects: [],
        rem: [],
        log: [{ t: Date.now(), x: 'Neue Begegnung – alle würfeln neu Initiative, besiegte Gegner entfernt' }]
      });
    },
    fightEnd: () => {
      if (!hpCanLead()) return;
      saveCombat({ id: '', active: false, t: Date.now() });
      if (!hpAuthorityMode()) {
        S.myInit = null;
        queueMe();
      }
    },
    turnEnd: () => {
      if (hpEndBlocked()) {
        hpRetryEnd();
        return;
      }
      if (t?.dataset?.comp) {
        /* Begleiterzug: nur solange genau dieser Begleiter am Zug ist; der eigene Zugstand bleibt */
        if (S.combat?.active && S.combat.turn === t.dataset.comp) nextTurn();
        return;
      }
      /* NT-39 (Nutzertest 24.12.): ein schneller Doppeltipp auf «Weiter» übersprang ohne Meldung einen Zug */
      if (ev.isTrusted) {
        if (Date.now() - turnEndAt < 500) return;
        turnEndAt = Date.now();
      }
      /* V3 (PO 24.12.): Ein laut RK klarer Fehlschlag wird mit «Weiter» abgeschlossen; ein möglicher Treffer bleibt offen */
      if (
        isDM() &&
        S.npcA?.name &&
        S.npcA.fightId === (S.combat?.id || '') &&
        typeof npcClearMiss === 'function' &&
        npcClearMiss(S.npcA)
      )
        XA.npcMiss();
      /* Nutzertest 15.12.: bei 0 TP gehört der Todesrettungswurf zum Zug – nicht still überspringen */
      if (
        ch &&
        S.combat?.active &&
        S.combat.turn === 'p:' + UID &&
        ch.play.hp === 0 &&
        !ch.play.dead &&
        !ch.play.stable &&
        !turnSt(ch).ds &&
        downAtTurnStart(ch) &&
        !confirm(
          'Todesrettungswurf noch nicht gewürfelt. Zug trotzdem beenden?\nBei 0 TP würfelst du zu Beginn jedes Zuges einen.'
        )
      )
        return;
      nextTurn();
      /* Grosstest 8.12. (R1-02): SL ohne eigenen Helden – nichts zurückzusetzen */
      if (ch && typeof turnReset === 'function') {
        turnReset(ch, true);
        commit();
      }
    },
    initRoll: () => {
      const c = derive(ch, S.hb);
      if (!S.combat || !S.combat.active) return;
      if (S.modal === 'initcall') {
        S.modal = null;
        $('#modal').hidden = true;
      }
      d20(c.init, 'Initiative', { kind: 'init' });
    },
    surpTog: () => {
      const c = S.combat;
      if (!c) return;
      const sp = (c.surp || []).slice();
      const i = sp.indexOf(arg);
      if (i >= 0) sp.splice(i, 1);
      else sp.push(arg);
      saveCombat(Object.assign({}, c, { surp: sp, t: Date.now() }));
    },
    initAway: () => {
      if (!S.combat || !S.combat.active) return;
      if (S.modal === 'initcall') {
        S.modal = null;
        $('#modal').hidden = true;
      }
      S.myInit = { cid: S.combat.id, away: true };
      queueMe();
      pushLog({
        label: 'Noch nicht im Kampf',
        total: '…',
        detail: ch.name + ' ist noch zu weit weg und greift später ein.',
        share: true
      });
      setTimeout(paintCamp, 50);
    },
    initSet: () => {
      const v = $('#initMan').value;
      if (v === '' || !S.combat) {
        $('#initMan').focus();
        return;
      }
      /* Nutzertest 15.12.: Tippfehler (999) nicht ohne Rückfrage übernehmen */
      if (
        !Number.isFinite(+v) ||
        ((+v < -10 || +v > 40) && !confirm('Initiative ' + v + ' eintragen?\nÜblich sind Werte zwischen 1 und 30.'))
      )
        return;
      /* von Hand eingetragen (echter Würfel): dieselben Folgen wie beim Wurf in der App */
      if (ch) {
        const ic = derive(ch, S.hb);
        hxInitRes(ch, ic);
        if (ic.lv('hxblight') >= 15) hxFastInit(ch, ic);
        hxEchoInit(ch, ic);
      }
      setMyInit(+v);
      pushLog({ label: 'Initiative (eingetragen)', total: +v, detail: 'von Hand', share: true });
      if (ch) hxEchoInit(ch, derive(ch, S.hb));
    },
    npcAdd: () => {
      const c = S.combat;
      if (!npcCtxOK(t) || (c.npcs || []).length >= ENC_LIMIT) return;
      const n = ($('#npcName')?.value || '').trim().slice(0, 200) || 'Gegner',
        b = encInt($('#npcBonus')?.value || '0', -100, 100);
      if (b === null) return;
      const r = 1 + Math.floor(rnd() * 20);
      saveCombat(
        Object.assign({}, c, {
          npcs: (c.npcs || []).concat([{ id: encNewId(), name: n, v: r + b, dex: b }]),
          t: Date.now(),
          log: clog(c, n + ' tritt dem Kampf bei (Initiative ' + (r + b) + ')')
        })
      );
      pushLog({ label: n + ': Initiative', total: r + b, detail: 'W20 ' + r + ' ' + sgn(b), sides: 20, nat: r });
    },
    npcDel: () => {
      if (!npcModalOK(t, arg)) return;
      /* PO 12.12. (Fehltipps): «Entfernen» steht neben «Duplizieren»; TP und Zustände wären weg */
      const nm = (S.combat.npcs || []).find((x) => x.id === arg);
      if (!confirm('«' + ((nm && nm.name) || 'Gegner') + '» aus dem Kampf entfernen?\nTP und Zustände gehen verloren.'))
        return;
      S.npcEdit = null;
      if (S.modal === 'npc') {
        S.modal = null;
        $('#modal').hidden = true;
      }
      const c = S.combat;
      saveCombat(
        Object.assign({}, c, {
          npcs: (c.npcs || []).filter((x) => x.id !== arg),
          effects: (c.effects || []).filter((e) => e.tgt !== 'n:' + arg && e.src !== 'n:' + arg),
          rem: (c.rem || []).filter((r) => r.tgt !== 'n:' + arg)
        })
      );
      /* NT-03 (Nutzertest 24.12.): turn: null hiess «Kampf noch nicht gestartet» und warf alle auf Runde 1 zurück.
         Jetzt ist einfach der Nächste an der Reihe (turnAt merkt sich den Platz). */
      if (c.turn === 'n:' + arg && !(S.combat.npcs || []).some((x) => x.id === arg)) nextTurn();
    },
    cond: () => {
      if (condToggleManual(ch, arg)) commitChar(ch);
    },
    condClear: () => {
      condClearManual(ch);
      commitChar(ch);
    },
    resUse: () => {
      const P = ch.play,
        r = derive(ch, S.hb).res.find((x) => x.k === arg),
        d = +t.dataset.d;
      if (!r || ![1, -1].includes(d)) return;
      P.res[arg] = Math.max(0, Math.min(r.max, (+P.res[arg] || 0) + d));
      commitChar(ch);
    },
    pool: () => {
      const r = derive(ch, S.hb).res.find((x) => x.k === arg),
        n = encInt(document.getElementById('pool_' + arg)?.value, 1, 1e6),
        P = ch.play;
      if (!r?.pool || n === null || (t.dataset.owner !== undefined && t.dataset.owner !== ch.id)) return;
      const used = Number(P.res[arg] ?? 0);
      if (!Number.isSafeInteger(used) || used < 0 || used > r.max) return;
      const left = r.max - used,
        use = Math.min(n, left);
      if (use <= 0) return;
      /* NT-49 (Nutzertest 24.12.): Handauflegen über den Punktevorrat zog nur ab – ohne Ziel, ohne Heilung, ohne Bonusaktion */
      if (arg === 'loh') return void tLohPrompt(ch, derive(ch, S.hb), use);
      P.res[arg] = used + use;
      pushLog({ label: 'Pool ausgegeben', total: use, detail: 'Noch ' + (left - use) + ' übrig' });
      commit();
    },
    cast: () => {
      const c = derive(ch, S.hb);
      const P = ch.play;
      const lv = +arg;
      let ok = false;
      const wantPact = t.dataset.mode === 'pact';
      if (!wantPact)
        for (let g = lv; g <= c.spell.slots.length; g++) {
          if ((+P.slots[g] || 0) < c.spell.slots[g - 1]) {
            P.slots[g] = (+P.slots[g] || 0) + 1;
            ok = 'Platz Grad ' + g;
            break;
          }
        }
      if (!ok && c.spell.pact && (+P.pact || 0) < c.spell.pact.n && lv <= c.spell.pact.lvl) {
        P.pact = (+P.pact || 0) + 1;
        ok = 'Paktplatz Grad ' + c.spell.pact.lvl;
      }
      pushLog({
        label: t.dataset.label,
        total: ok ? '✓' : '✗',
        detail: ok ? ok + ' verbraucht' : 'Kein freier Zauberplatz'
      });
      commit();
    },
    drOpen: () => {
      const p = $('#dicePanel');
      p.hidden = !p.hidden;
      if (!p.hidden) renderDicePanel();
    },
    drClose: () => {
      $('#dicePanel').hidden = true;
    },
    drDie: () => {
      S.dr.d = +arg;
      renderDicePanel();
    },
    drN: () => {
      S.dr.n = Math.max(1, Math.min(30, S.dr.n + +arg));
      renderDicePanel();
    },
    drSet: () => {
      S.dr.n = +arg;
      renderDicePanel();
    },
    drM: () => {
      S.dr.mod = Math.max(-20, Math.min(30, S.dr.mod + +arg));
      renderDicePanel();
    },
    drRoll: () => {
      const d = S.dr;
      $('#dicePanel').hidden = true;
      rollDmg(
        d.n + 'W' + d.d + (d.mod ? (d.mod > 0 ? '+' : '-') + Math.abs(d.mod) : ''),
        'Würfelbecher ' + d.n + 'W' + d.d + (d.mod ? sgn(d.mod) : '')
      );
    },
    atk: () => weaponAttack(ch, +arg),
    dpT: () => {
      if (pendingOwnerOK(S.dp, 'Schadenswurf')) {
        S.dp[arg] = !S.dp[arg];
        renderDmgPrompt();
      }
    },
    dpR: () => {
      if (pendingOwnerOK(S.dp, 'Schadenswurf')) {
        S.dp['r_' + arg] = S.dp['r_' + arg] === false;
        renderDmgPrompt();
      }
    },
    dpX: () => {
      if (pendingOwnerOK(S.dp, 'Schadenswurf')) {
        const x = S.dp.xd || (S.dp.xd = []);
        const i = x.indexOf(arg);
        if (i >= 0) x.splice(i, 1);
        else {
          const extras = derive(ch, S.hb).dmgExtras,
            z = extras.find((y) => y.k === arg);
          if (z && z.hxGroup) {
            const group = new Set(extras.filter((y) => y.hxGroup === z.hxGroup).map((y) => y.k));
            for (let j = x.length - 1; j >= 0; j--) if (group.has(x[j])) x.splice(j, 1);
          }
          x.push(arg);
        }
        renderDmgPrompt();
      }
    },
    dpSmite: () => {
      if (pendingOwnerOK(S.dp, 'Schadenswurf')) {
        S.dp.smite = arg === '0' ? 0 : arg;
        renderDmgPrompt();
      }
    },
    dpMiss: () => {
      if (!pendingOwnerOK(S.dp, 'Schadenswurf') || !damagePendingOK(S.dp, ch)) return;
      const gz = grazeMiss(ch);
      (S.dp.back || []).forEach((f) => typeof f === 'function' && f());
      if (S.dp.curse) {
        /* der vorgemerkte Fluch braucht einen Treffer und bleibt dir */
        delete onceMap(ch).fkcurse;
        delete onceMap(ch).xd_fkmark;
        commitChar(ch, false);
      }
      S.dp = null;
      orbPrompt('');
      /* Nutzertest 15.12.: Streifen-Schaden kommt am Gegner an (am Tisch über die SL, sonst zum Eintragen) */
      if (gz && gz.tgt && typeof applyPrompt === 'function')
        applyPrompt(gz.tgt, gz.v, gz.label, '', null, null, gz.dtype);
    },
    dpCancel: () => {
      dpDiscard(S.dp);
      bannerToast(
        'Angriff verworfen',
        'Die verbrauchte Aktion bleibt verbraucht. Kein Schaden oder Fehlschlagseffekt.'
      );
    },
    hxEdge: () => hxEdgeApply(ch, arg),
    hxSure: () => hxSureApply(ch, arg),
    dpRoll: () => dmgRoll(ch),
    saHit: () => {
      if (saButtonOK(t, 'result')) saHit();
    },
    saFore: () => saFore(t),
    saMiss: () => {
      if (saButtonOK(t, 'result')) saNext();
    },
    saCancel: () => {
      if (saButtonOK(t, 'result') || saButtonOK(t, 'next') || saButtonOK(t, 'origin')) saCancel();
    },
    saOrigin: () => saOrigin(t, arg),
    saRollNext: () => {
      if (saButtonOK(t, 'next')) saStartNext(S.sa);
    },
    fx: () => {
      const P = ch.play;
      P.fx = P.fx || {};
      const on = !!P.fx[arg];
      if (on) {
        if (P.conc && P.fxSrc && P.fxSrc[arg] === P.conc.id) endConc(P);
        else fxSet(P, arg, false);
        pushLog({
          label: 'Wirkung beendet',
          total: '✦',
          detail: String(t?.textContent || arg)
            .replace(/( beenden)?\s*×.*$/, '')
            .trim() /* NT-42: Name statt «bless» */
        });
        return commit();
      }
      if (arg !== 'bless') return;
      fxSet(P, 'bless', true, 'ally');
      pushLog({
        label: 'Gesegnet',
        total: '✦',
        detail: 'Von einem Verbündeten erhalten (manuell eingetragen, ohne eigene Kosten) · 1 Minute',
        share: true
      });
      commit();
    },
    rage: () => {
      const P = ch.play;
      if (P.raging) {
        rageEnd(P, 'freiwillig beendet');
        return commit();
      }
      turnRun(ch, 'f:rage');
    },
    orbHit: () => orbHit(t),
    orbMiss: () => orbStop(t, true),
    orbStop: () => orbStop(t, false),
    orbType: () => orbType(t, arg),
    orbPair: () => orbPair(t),
    orbLeap: () => orbLeap(t),
    castSp: () => castSpell(ch, t.dataset.id, +t.dataset.lvl, t.dataset.mode || 'slot', t.dataset.res),
    concEnd: () => {
      endConc(ch.play);
      commit();
    },
    rest: () => {
      if (arg === 'short') {
        shortRestOpen(ch);
        return;
      }
      doRest(ch, arg);
    },
    hbNew: () => {
      S.hbEdit = { id: 'h' + Date.now().toString(36), kind: arg, name: '', text: '', classes: [], plus: [] };
      S.confirm = null;
      render();
    },
    hbEdit: () => {
      S.hbEdit = JSON.parse(JSON.stringify(S.hb[arg]));
      S.confirm = null;
      render();
    },
    hbCancel: () => {
      S.hbEdit = null;
      render();
    },
    hbToggle: () => {
      const a = (S.hbEdit[path] = S.hbEdit[path] || []);
      const i = a.indexOf(t.dataset.val);
      if (i >= 0) a.splice(i, 1);
      else a.push(t.dataset.val);
      render();
    },
    hbFlip: () => {
      S.hbEdit[path] = !S.hbEdit[path];
      render();
    },
    hbSave: () => {
      const e = S.hbEdit;
      if (!e.name.trim()) {
        const i = $('[data-bind="hbe.name"]');
        i.focus();
        i.placeholder = 'Bitte einen Namen eingeben';
        return;
      }
      S.hb[e.id] = e;
      persist('h', e.id);
      S.hbEdit = null;
      render();
    },
    hbAskDel: () => {
      S.confirm = 'hb';
      render();
    },
    hbDel: () => {
      const id = S.hbEdit.id;
      delete S.hb[id];
      persist('h', id);
      Object.values(S.chars).forEach((c) => {
        if (c.homebrew.includes(id)) {
          c.homebrew = c.homebrew.filter((x) => x !== id);
          persist('c', c.id);
        }
      });
      S.hbEdit = null;
      S.confirm = null;
      render();
    }
  };
  if ((act.startsWith('dp') || act === 'hxEdge' || act === 'hxSure') && !dpButtonOK(t, ch)) {
    ev.preventDefault();
    return;
  }
  /* Rückfragen erscheinen als Ja/Nein-Dialog; der Klick wird danach mit der Antwort wiederholt (ux.js, ynRun) */
  if (A[act]) {
    ev.preventDefault();
    ynRun(() => A[act]());
  } else if (XA[act]) {
    ev.preventDefault();
    ynRun(() => XA[act](t.isConnected ? t : ynTwin(t) || t, arg, path, ch));
  }
});
function onBind(ev) {
  const t = ev.target;
  if (!t.dataset || !t.dataset.bind || !t.isConnected) return;
  let v = t.value;
  if (t.dataset.type === 'num') v = v === '' ? 0 : +v;
  /* Nutzertest 15.12.: Zahlenfelder halten ihre Grenzen ein (z. B. Magiebonus 999 ergab RK 1016, INT 0 zeigte 0 und rechnete 8) */
  /* Nur Eingabefelder haben min/max; Auswahlfelder (Standard-/4W6-Werte) ergaben sonst NaN (PO 20.12.) */
  if (t.dataset.type === 'num' && ev.type === 'change' && t.tagName === 'INPUT') {
    const lo = t.min !== '' ? +t.min : -Infinity,
      hi = t.max !== '' ? +t.max : Infinity;
    const w = !Number.isFinite(v) ? (Number.isFinite(lo) ? lo : 0) : Math.min(hi, Math.max(lo, v));
    if (w !== v) {
      v = w;
      t.value = String(w);
      if (typeof bannerToast === 'function')
        bannerToast(
          'Wert angepasst',
          'Erlaubt ist ' + (Number.isFinite(lo) ? lo : '…') + ' bis ' + (Number.isFinite(hi) ? hi : '…') + '.'
        );
    }
  }
  const p = t.dataset.bind;
  if (p.startsWith('hbe.')) {
    S.hbEdit[p.slice(4)] = v;
    if (ev.type === 'change' && t.tagName === 'SELECT') render();
    return;
  }
  const ch = cur();
  if (!ch) return;
  const bm = /^base\.(\w+)$/.exec(p);
  if (bm && t.tagName === 'SELECT' && abilPick(ch, bm[1], v)) {
    commit();
    return;
  }
  setP(ch, p, v);
  if (p === 'name' && !String(v).trim()) ch.name = 'Neuer Held';
  if (p === 'name')
    document.querySelectorAll('.summary h3').forEach((h) => {
      h.textContent = ch.name;
    });
  const fm = /^asi\.(\d+)\.feat$/.exec(p);
  if (fm) {
    ch.asi[fm[1]].plus = {};
    delete ch.asi[fm[1]].save;
  }
  if (p === 'play.exh') {
    v = +v;
    if (v >= 6 && !ch.play.dead) {
      pushLog({
        label: 'Erschöpfung Stufe 6',
        total: '†',
        detail: 'Auf der sechsten Erschöpfungsstufe stirbt ein Held.'
      });
      fall(ch.play);
    }
  }
  const norender = t.hasAttribute('data-norender') || ev.type === 'input';
  if (ev.type === 'input') meSlow = true;
  commit(!norender);
}
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset && t.dataset.bind && (t.tagName === 'TEXTAREA' || t.type === 'text')) onBind(ev);
  if (t.id === 'sq') {
    S.sf.q = t.value;
    paintSpellBookResults();
  }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'hxJudgment') {
    if (dpButtonOK(t, cur())) S.dp.hxJudgment = t.value;
    return;
  }
  if (t.id === 'hxFastMode') {
    if (dpButtonOK(t, cur())) S.dp.hxFastMode = t.value;
    return;
  }
  if (t.id === 'hxBlightMode') {
    if (dpButtonOK(t, cur())) S.dp.hxBlightMode = t.value;
    return;
  }
  if (t.id === 'hxBlightHit') {
    if (dpButtonOK(t, cur())) S.dp.hxBlight = t.checked;
    return;
  }
  if (xChange(t)) return;
  if (t.id === 'addMc' && t.value) {
    const ch = cur();
    ch.multi = ch.multi || [];
    {
      const why = mcBlock(ch, t.value);
      if (why) {
        bannerToast('Multiclassing nicht möglich', CLASSES[t.value].name + ': ' + why + '.');
        t.value = '';
        return;
      }
    }
    const total = ch.level + ch.multi.reduce((a, m) => a + (+m.level || 0), 0);
    if (total < 20)
      ch.multi.push({ cls: t.value, level: 1, order: '', land: 'temperate', cantrips: [], spells: [], arcanum: {} });
    commit();
    return;
  }
  if (t.id === 'addW' && t.value) {
    cur().weapons.push({ w: t.value, bonus: 0, mastery: false, ab: 'auto' });
    commit();
    return;
  }
  if (t.id === 'sl') {
    S.sf.lvl = t.value;
    paintSpellBookResults();
    return;
  }
  if (t.id === 'sc') {
    S.sf.cls = t.value;
    paintSpellBookResults();
    return;
  }
  if (
    t.id === 'importFile' &&
    t.files[0] &&
    typeof ddbImportFile === 'function' &&
    (/\.pdf$/i.test(t.files[0].name || '') || t.files[0].type === 'application/pdf')
  ) {
    ddbImportFile(t.files[0]);
    t.value = '';
    return;
  }
  if (t.id === 'importFile' && t.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        importJson(r.result);
      } catch (e) {
        pushLog({
          label: 'Datei laden',
          total: '✗',
          detail: (e && e.message) || 'Die Datei ist keine Fablecrown-Datei.'
        });
      }
    };
    r.readAsText(t.files[0]);
    t.value = '';
    return;
  }
  if (t.dataset && t.dataset.bind && t.tagName === 'TEXTAREA')
    queueMe(); /* C-03: Feld verlassen → gleich an den Tisch, nicht erst nach der Tipp-Ruhe */
  else if (t.dataset && t.dataset.bind && !(t.tagName === 'TEXTAREA' || t.type === 'text')) onBind(ev);
  else if (t.dataset && t.dataset.bind && t.type === 'text' && !t.dataset.bind.startsWith('hbe.')) {
    commit(
      !t.hasAttribute('data-norender')
    ); /* Grosstest 8.12.: Felder ohne Folgen für die Anzeige (Geschichte) nicht neu zeichnen */
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'campCode') {
    e.preventDefault();
    const v = e.target.value.trim();
    if (v) joinCamp(v);
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#modal').hidden && S.modal !== 'welcome') {
    $('#modal').hidden = true;
    S.modal = null;
  }
});
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal' && S.modal !== 'welcome') {
    e.target.hidden = true;
    S.modal = null;
  }
});
function embers() {
  applyTheme();
  if (!FX) startFx();
}

/* ---------- Beschädigte gespeicherte Helden (GK-03) ----------
   Nicht öffnen, nicht stillschweigend löschen oder überschreiben: sie bleiben gespeichert, bis sie exportiert oder entfernt werden. */
S.broken = new Map();
function charSafe(id, c, src) {
  if (typeof id !== 'string' || nvProto(id)) return null;
  const e = nvPlain(c) ? charShapeErrors(c) : ['Held: kein Heldenobjekt'];
  if (nvPlain(c) && c.id !== undefined && c.id !== id) e.push('Held: Kennung widerspricht dem Speicherschlüssel');
  if (!e.length) {
    try {
      return normChar(c.id === undefined ? { ...c, id } : c);
    } catch (x) {
      e.push('Held: lässt sich nicht einlesen (' + String(x.message).slice(0, 80) + ')');
    }
  }
  S.broken.set(id, { c, err: e, src });
  return null;
}
function charsSafe(map, src) {
  const out = {};
  if (!nvPlain(map)) return out;
  for (const [id, c] of Object.entries(map)) {
    const n = charSafe(id, c, src);
    if (n) out[id] = n;
  }
  return out;
}
function brokenHtml(failed) {
  const L = [...S.broken.entries()]
    .map(([id, b]) => ({
      id,
      name: nvPlain(b.c) && typeof b.c.name === 'string' ? b.c.name : 'Unbenannter Held',
      why: b.err[0] || '',
      act: 'brokenExport',
      del: 'brokenDel'
    }))
    .concat(
      failed.map((x) => ({
        id: x.id,
        name: x.name,
        why: 'Werte lassen sich nicht berechnen: ' + x.why,
        act: 'exportOne',
        del: 'delChar'
      }))
    );
  if (!L.length) return '';
  return (
    '<section class="panel brokenp"><h2>Beschädigte Helden</h2><p class="hint">Diese Helden sind fehlerhaft gespeichert und werden nicht geöffnet. Sie bleiben unverändert erhalten. Exportiere sie zur Rettung oder entferne sie.</p><ul>' +
    L.map(
      (x) =>
        '<li><b>' +
        esc(x.name) +
        '</b> <small>' +
        esc(x.why) +
        '</small> <button class="btn sm ghost" data-act="' +
        x.act +
        '" data-arg="' +
        esc(x.id) +
        '">Exportieren</button> <button class="btn sm ghost" data-act="' +
        x.del +
        '" data-arg="' +
        esc(x.id) +
        '"' +
        ' data-confirm="Beschädigten Helden «' +
        esc(x.name) +
        '» endgültig entfernen? Exportiere ihn vorher, wenn du ihn retten willst.">Entfernen</button></li>'
    ).join('') +
    '</ul></section>'
  );
}
Object.assign(XA, {
  brokenExport: (t, a) => {
    const b = S.broken.get(a);
    if (!b) return;
    doExport([b.c], 'Beschaedigt_' + fileName(nvPlain(b.c) ? b.c : {}));
  },
  brokenDel: (t, a) => {
    if (!S.broken.has(a)) return;
    S.broken.delete(a);
    persist('c', a);
    render();
  }
});
/* ---------- Start ---------- */
(async function boot() {
  let l;
  if (atomicRequired) {
    try {
      l = await atomicStart();
    } catch (e) {
      l = lsGet();
      atomicError(e);
    }
  } else l = lsGet();
  if (atomicRequired && typeof chrAtomicStart === 'function') {
    try {
      await chrAtomicStart(atomicDB);
    } catch (e) {
      if (typeof chrWarn === 'function') chrWarn();
    }
  }
  if (l && l.chars) {
    S.chars = charsSafe(l.chars, 'Gerät');
    S.hb = nvPlain(l.hb) ? l.hb : {};
    S.cur = l.cur;
  }
  if (S.broken.size || S.lsDefekt)
    setTimeout(
      () =>
        bannerToast(
          'Beschädigte Daten gefunden',
          S.lsDefekt === 'voll'
            ? 'Der gespeicherte Stand ist unlesbar und der Speicher voll. Bitte nichts ändern und Hilfe holen.'
            : S.broken.size
              ? S.broken.size +
                ' Held(en) sind beschädigt und werden nicht geöffnet. Sie bleiben gespeichert – unter «Helden» exportieren oder entfernen.'
              : 'Der gespeicherte Stand war unlesbar. Eine Kopie liegt unter «heldenbuch_defekt» im Browser.'
        ),
      600
    );
  if (!S.chars[S.cur]) S.cur = Object.keys(S.chars)[0] || null;
  try {
    resumeLoad();
  } catch (e) {}
  try {
    const cp = JSON.parse(localStorage.getItem('heldenbuch_camp') || 'null');
    if (cp) {
      S.camp = cp.code || '';
      S.share = cp.share !== false;
      S.secret = !!cp.secret;
    }
  } catch (e) {}
  try {
    if (typeof vaultInit === 'function') vaultInit();
  } catch (e) {}
  render();
  if (typeof welcomeNeeded === 'function' && welcomeNeeded()) welcomeOpen();
  embers();
  connectDb();
  setTimeout(openResume, 300);
})();
/* Leerlauf: Monsterbilder vorab in Blob-Adressen umwandeln, damit das erste Öffnen des Bestiariums nicht stockt */
(function imgWarm() {
  const ric = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 5000 }) : setTimeout(f, 60));
  let L = null,
    i = 0;
  const step = (dl) => {
    if (!BLOB_OK) return;
    if (document.hidden) return ric(step);
    L = L || Object.values(MOB_PIC).filter((d) => d.length >= 3000 && !BLOB_URL.has(d));
    const end = performance.now() + 6;
    let n = 0;
    while (i < L.length && (!n++ || (dl && !dl.didTimeout ? dl.timeRemaining() > 3 : performance.now() < end)))
      imgUrl(L[i++]);
    if (i < L.length) ric(step);
  };
  setTimeout(() => ric(step), 4000);
})();
