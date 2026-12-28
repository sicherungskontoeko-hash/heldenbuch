/* ---------- Abenteuer: fertige Abenteuer am Tisch leiten ----------
   Kapitel und Szenen mit Vorlesetext, Hinweisen für die Spielleitung, Proben, Kämpfen und Beute.
   Kampf starten, Vorlesetext als Handout teilen und Beute ins Formular „Beute und Erfahrung verteilen“ – je ein Knopf.
   Eingebaut: „Die Machtader“ (adv-machtader.js) und „Das Wirtshaus zum letzten Krug“ (adv-krug.js). Weitere Abenteuer kommen per Datei (Feld extra.adv) dazu.
   Gespeichert in localStorage „hb_adv“: { list: [geladene Abenteuer], st: { <id>: { tab, ch, sc, flags, choice, cnt, on, t } }, last }
   Gegenstände eines Abenteuers (Feld items, Schlüssel „<id>-…“) stehen immer in MAGIC_ITEMS, damit Helden sie behalten.
   In den Auswahllisten erscheinen sie nur, solange das Abenteuer aktiv ist (st.on).
   Monster eines Abenteuers werden beim ersten Kampf als eigene Monster („u-…“) ins Bestiarium gelegt. */
const ADV_KEY = 'hb_adv';
const ADV_BUILTIN = [
  typeof ADV_MACHTADER !== 'undefined' && ADV_MACHTADER,
  typeof ADV_KRUG !== 'undefined' && ADV_KRUG
].filter(Boolean);
function advDb() {
  try {
    const d = JSON.parse(localStorage.getItem(ADV_KEY) || '{}') || {};
    return {
      list: Array.isArray(d.list) ? d.list : [],
      st: d.st && typeof d.st === 'object' ? d.st : {},
      last: d.last || ''
    };
  } catch (e) {
    return { list: [], st: {}, last: '' };
  }
}
let ADV_ON_C = null;
function advSave(d) {
  ADV_ON_C = null;
  try {
    const before = localStorage.getItem(ADV_KEY),
      raw = JSON.stringify(d);
    localStorage.setItem(ADV_KEY, raw);
    if (localStorage.getItem(ADV_KEY) !== raw) throw Error('verify');
    if (typeof vaultAdvChanged === 'function') vaultAdvChanged(before, d);
    return true;
  } catch (e) {
    bannerToast('Nicht gespeichert', 'Der Speicher dieses Browsers ist voll oder nicht verfügbar.');
    return false;
  }
}
const advNewer = (a, b) => (+a.ver || 0) >= (+b.ver || 0);
let ADV_CATALOG_RAW, ADV_CATALOG;
function advAll() {
  let raw;
  try {
    raw = localStorage.getItem(ADV_KEY);
  } catch (e) {
    raw = undefined;
  }
  if (raw !== undefined && ADV_CATALOG && raw === ADV_CATALOG_RAW) return ADV_CATALOG.slice();
  const own = advDb().list.filter(advValid);
  const all = ADV_BUILTIN.filter((b) => !own.some((o) => o.id === b.id && advNewer(o, b))).concat(own);
  ADV_CATALOG_RAW = raw;
  ADV_CATALOG = raw === undefined ? null : all;
  return all.slice();
}
function advGet(id) {
  return advAll().find((a) => a.id === id) || null;
}
const advIsOwn = (id) => advDb().list.some((a) => a.id === id);
/* Prüfung eines Abenteuers aus einer Datei: Kennungen, Kapitel, Szenen und jeder Block nach seiner Art.
   Rückgabe: leer = in Ordnung, sonst der erste Fehler mit Kapitel und Szene. */
const ADV_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const advS = (v) => typeof v === 'string' && v.length <= 20000;
const advSo = (v) => v == null || advS(v);
const advNo = (v) => v == null || (typeof v === 'number' && Number.isFinite(v));
const advLs = (v, f, opt) => (v == null ? !!opt : Array.isArray(v) && v.length <= 500 && v.every(f));
const advTone = (v) => v == null || (typeof v === 'string' && /^[a-z -]{0,30}$/.test(v));
const advObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ADV_BLOCK = {
  p: (b) => advS(b.x),
  sub: (b) => advS(b.x),
  label: (b) => advS(b.x) && advTone(b.tone),
  ol: (b) => advLs(b.items, advS),
  vorlese: (b) => advSo(b.title) && advLs(b.ps, advS),
  dm: (b) => advSo(b.title) && advLs(b.items, advS),
  rp: (b) => advSo(b.title) && advLs(b.items, advS),
  merke: (b) => advSo(b.title) && advLs(b.items, advS) && advLs(b.flags, advS, true),
  loot: (b) => advSo(b.title) && advLs(b.items, advS) && advNo(b.gm) && advNo(b.gmHero) && advLs(b.flags, advS, true),
  probe: (b) => advSo(b.title) && advLs(b.rows, (r) => advLs(r, advS) && r.length >= 2),
  table: (b) => advTone(b.tone) && advLs(b.head, advS) && advLs(b.rows, (r) => advLs(r, advS)),
  items: (b) => advLs(b.rows, (r) => advObj(r) && advS(r.name) && advSo(r.rule) && advSo(r.from) && advSo(r.item)),
  choice: (b) =>
    advS(b.key) &&
    ADV_ID_RE.test(b.key) &&
    advSo(b.title) &&
    advLs(b.head, advS, true) &&
    advLs(
      b.rows,
      (r) =>
        advObj(r) &&
        advSo(r.a) &&
        advSo(r.b) &&
        (r.sets == null || (advObj(r.sets) && Object.values(r.sets).every(advS)))
    ),
  flags: (b) => advSo(b.title) && advLs(b.ids, advS),
  roll: (b) =>
    advSo(b.title) &&
    Number.isInteger(b.die) &&
    b.die > 0 &&
    b.die <= 1000 &&
    advSo(b.note) &&
    advLs(b.rows, (r) => Array.isArray(r) && r.length >= 2 && (advS(r[0]) || Number.isFinite(r[0])) && advS(r[1])),
  counter: (b) =>
    advS(b.id) &&
    ADV_ID_RE.test(b.id) &&
    advSo(b.title) &&
    advNo(b.start) &&
    advNo(b.min) &&
    advNo(b.max) &&
    advTone(b.tone) &&
    advSo(b.icon) &&
    advSo(b.hint) &&
    advLs(b.steps, (x) => Array.isArray(x) && Number.isFinite(x[0]) && advS(x[1]), true),
  kampf: (b) =>
    advSo(b.title) &&
    advSo(b.enc) &&
    ['gegner', 'gelaende', 'taktik', 'ende'].every((k) => advSo(b[k])) &&
    advLs(b.allies, (x) => advObj(x) && advS(x.name) && advSo(x.when) && advSo(x.mid) && advNo(x.hp), true)
};
function advCheck(a) {
  if (!advObj(a) || typeof a.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(a.id))
    return 'Kennung fehlt oder ist ungültig';
  if (!advS(a.title) || !a.title.trim()) return 'Titel fehlt';
  if (!Array.isArray(a.chapters) || !a.chapters.length) return 'keine Kapitel';
  if (
    a.flags != null &&
    !advLs(
      a.flags,
      (f) =>
        advObj(f) &&
        advS(f.id) &&
        ADV_ID_RE.test(f.id) &&
        advSo(f.label) &&
        advObj(f.opts) &&
        Object.values(f.opts).every(advSo)
    )
  )
    return 'Merkpunkte (flags) ungültig';
  for (const k of ['mobs', 'enc', 'figures'])
    if (a[k] != null && !advLs(a[k], advObj)) return 'Liste „' + k + '“ ungültig';
  for (const k of ['lore', 'items', 'overview'])
    if (a[k] != null && typeof a[k] !== 'object') return 'Teil „' + k + '“ ungültig';
  for (const e of a.enc || [])
    if (['mobs', 'reserve'].some((k) => e[k] != null && !advLs(e[k], advObj))) return 'Liste „enc“ ungültig';
  for (const o of a.mobs || [])
    if (['ac', 'hp'].some((k) => o[k] != null && o[k] !== '' && !Number.isFinite(+o[k])))
      return 'Liste „mobs“ ungültig';
  const blockErr = (b) => {
    if (!advObj(b) || typeof b.t !== 'string') return 'Block ohne Art';
    const f = ADV_BLOCK[b.t];
    return !f || f(b) ? '' : 'Block „' + b.t + '“ unvollständig';
  };
  for (let ci = 0; ci < a.chapters.length; ci++) {
    const c = a.chapters[ci],
      cn = 'Kapitel ' + (ci + 1);
    if (!advObj(c) || !advS(c.id) || !ADV_ID_RE.test(c.id)) return cn + ': Kennung fehlt oder ist ungültig';
    const where = cn + (advS(c.title) && c.title ? ' „' + c.title.slice(0, 40) + '“' : '');
    for (const k of ['kicker', 'title', 'sub', 'level'])
      if (!advSo(c[k])) return where + ': Feld „' + k + '“ ist kein Text';
    if (c.intro != null) {
      if (!Array.isArray(c.intro)) return where + ': Einleitung ungültig';
      for (const b of c.intro) {
        const e = blockErr(b);
        if (e) return where + ', Einleitung: ' + e;
      }
    }
    if (!Array.isArray(c.scenes) || !c.scenes.length) return where + ': keine Szenen';
    for (let si = 0; si < c.scenes.length; si++) {
      const sc = c.scenes[si];
      const sn = where + ', Szene ' + (si + 1);
      if (!advObj(sc) || !advS(sc.id) || !ADV_ID_RE.test(sc.id)) return sn + ': Kennung fehlt oder ist ungültig';
      if (!advSo(sc.title)) return sn + ': Titel ist kein Text';
      if (!Array.isArray(sc.blocks)) return sn + ': keine Blöcke';
      for (const b of sc.blocks) {
        const e = blockErr(b);
        if (e) return sn + (sc.title ? ' „' + sc.title.slice(0, 40) + '“' : '') + ': ' + e;
      }
    }
  }
  return '';
}
const ADV_OK = new WeakMap();
function advValid(a) {
  if (!a || typeof a !== 'object') return false;
  let v = ADV_OK.get(a);
  if (v === undefined) {
    v = !advCheck(a);
    ADV_OK.set(a, v);
  }
  return v;
}
/* Aus einer Datei: gültige Abenteuer übernehmen. Ist dieselbe oder eine neuere Fassung schon eingebaut, wird nichts gespeichert. */
function advImport(list) {
  const d = advDb();
  let n = 0;
  advImport.errs = [];
  (Array.isArray(list) ? list : []).forEach((a) => {
    const e = advCheck(a);
    if (e) {
      advImport.errs.push(
        (a && typeof a.title === 'string' && a.title.trim() ? '„' + a.title.trim().slice(0, 40) + '“' : 'Abenteuer') +
          ': ' +
          e
      );
      return;
    }
    n++;
    if (ADV_BUILTIN.some((b) => b.id === a.id && advNewer(b, a))) {
      d.list = d.list.filter((x) => x.id !== a.id);
      return;
    }
    const i = d.list.findIndex((x) => x.id === a.id);
    if (i >= 0) d.list[i] = a;
    else d.list.push(a);
  });
  if (n) {
    if (!advSave(d)) return 0;
    advItemsInstall();
    SRCH_IDX = null;
  }
  return n;
}
/* ---------- Gegenstände der Abenteuer ----------
   Nur bekannte Felder mit passendem Typ, Schlüssel mit dem Präfix des Abenteuers – eine Datei kann so keine SRD-Gegenstände überschreiben. */
const ADV_IT_NUM = ['wpn', 'arm', 'shd', 'ac', 'save', 'dc', 'atk', 'acBare', 'kg', 'init', 'speed'];
const ADV_IT_STR = ['name', 'r', 'text', 'extra', 'extraT', 'drink'];
function advItemClean(x, id) {
  if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !x.name.trim()) return null;
  const o = { adv: id };
  ADV_IT_STR.forEach((k) => {
    if (typeof x[k] === 'string' && x[k]) o[k] = x[k].slice(0, k === 'text' ? 1200 : 80);
  });
  ADV_IT_NUM.forEach((k) => {
    if (Number.isFinite(+x[k]) && +x[k]) o[k] = Math.max(-5, Math.min(k === 'kg' ? 500 : 5, +x[k]));
  });
  ['att', 'cons', 'curse'].forEach((k) => {
    if (x[k]) o[k] = true;
  });
  if (!ITEM_RAR.includes(o.r)) o.r = 'variabel';
  if (o.drink && !/^\d+W\d+(\+\d+)?$/.test(o.drink)) delete o.drink;
  if (o.extra && !/^\d+W\d+(\+\d+)?$/.test(o.extra)) {
    delete o.extra;
    delete o.extraT;
  }
  if (x.use && typeof x.use === 'object' && +x.use.n > 0)
    o.use = {
      n: Math.min(10, Math.floor(+x.use.n)),
      reset: x.use.reset === 'short' ? 'short' : 'long',
      name: String(x.use.name || o.name).slice(0, 80)
    };
  if (x.set && typeof x.set === 'object') {
    const st = {};
    Object.entries(x.set).forEach(([k, v]) => {
      if (['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(k) && +v >= 1 && +v <= 30) st[k] = Math.floor(+v);
    });
    if (Object.keys(st).length) o.set = st;
  }
  return o;
}
function advItemsInstall() {
  if (typeof MAGIC_ITEMS === 'undefined') return 0;
  let n = 0;
  advAll().forEach((A) => {
    if (!A.items || typeof A.items !== 'object') return;
    Object.entries(A.items).forEach(([k, x]) => {
      if (typeof k !== 'string' || k.indexOf(A.id + '-') !== 0 || (MAGIC_ITEMS[k] && MAGIC_ITEMS[k].adv !== A.id))
        return;
      const o = advItemClean(x, A.id);
      if (o) {
        MAGIC_ITEMS[k] = o;
        n++;
      }
    });
  });
  return n;
}
/* Eigene Gegenstände einer geladenen Abenteuerdatei kennt nur das Gerät der SL. Beim Verteilen und Übergeben reist die Beschreibung
   mit (Feld def), der Held behält sie an seinem Gegenstand; advItemLearn nimmt sie beim Empfang und beim Laden des Helden auf. */
function advItemDef(k) {
  const d = typeof MAGIC_ITEMS !== 'undefined' && Object.hasOwn(MAGIC_ITEMS, k) ? MAGIC_ITEMS[k] : null;
  return d && d.adv && !ADV_BUILTIN.some((b) => b.id === d.adv) ? d : undefined;
}
function advItemRead(v) {
  return v && typeof v === 'object' && typeof v.adv === 'string' && ADV_ID_RE.test(v.adv)
    ? advItemClean(v, v.adv)
    : null;
}
/* fresh: kommt gerade von der SL oder einem Mitspieler und ersetzt einen älteren Stand; die eigene Abenteuerdatei geht immer vor */
function advItemLearn(k, v, fresh) {
  const o = typeof MAGIC_ITEMS !== 'undefined' && typeof k === 'string' ? advItemRead(v) : null;
  if (!o || k.length > 80 || k.indexOf(o.adv + '-') !== 0) return false;
  const old = Object.hasOwn(MAGIC_ITEMS, k) ? MAGIC_ITEMS[k] : null;
  if (old && (old.adv !== o.adv || !fresh || advAll().some((A) => A.id === o.adv))) return false;
  MAGIC_ITEMS[k] = o;
  if (typeof SRCH_IDX !== 'undefined') SRCH_IDX = null;
  return true;
}
/* Aktive Abenteuer: deren Gegenstände zeigen die Auswahllisten (Bogen, Beute-Formular, Zufallsbeute, Suche) */
function advActiveIds() {
  if (!ADV_ON_C) {
    const st = advDb().st;
    ADV_ON_C = Object.keys(st).filter((id) => st[id] && st[id].on);
  }
  return ADV_ON_C;
}
function advSetOn(id, on) {
  const d = advDb();
  const s = Object.assign(ADV_ST0(), d.st[id] || {});
  if (!!s.on === !!on) return false;
  s.on = !!on;
  s.t = Date.now();
  d.st[id] = s;
  advSave(d);
  if (typeof SRCH_IDX !== 'undefined') SRCH_IDX = null;
  return true;
}
const advItemCount = (A) =>
  Object.keys(A.items || {}).filter((k) => MAGIC_ITEMS[k] && MAGIC_ITEMS[k].adv === A.id).length;
advItemsInstall();
const ADV_ST0 = () => ({ tab: 'ov', ch: '', sc: '', flags: {}, choice: {}, cnt: {} });
function advSt(id) {
  const s = Object.assign(ADV_ST0(), advDb().st[id] || {});
  ['flags', 'choice', 'cnt'].forEach((k) => {
    if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  });
  return s;
}
function advSetSt(id, fn) {
  const d = advDb();
  const s = Object.assign(ADV_ST0(), d.st[id] || {});
  s.flags = Object.assign({}, s.flags);
  s.choice = Object.assign({}, s.choice);
  s.cnt = Object.assign({}, s.cnt);
  fn(s);
  s.t = Date.now();
  d.st[id] = s;
  d.last = id;
  advSave(d);
}

if (typeof HELP !== 'undefined')
  HELP.abenteuer = [
    'Abenteuer leiten',
    [
      'Unter „Mehr → Abenteuer“ liegen fertige Abenteuer. Eingebaut sind „Die Machtader“ (fünf Helden, Stufe 3, 5 und 11) und „Das Wirtshaus zum letzten Krug“ (lustig, fünf Helden, Stufe 4). Weitere lädst du wie eine Sicherung über „Sicherung oder Held laden“.',
      'Jede Szene hat farbige Kästen: Vorlesetext (bernstein), Spielleitung (blau), Probe (violett), Kampf (rot), Beute (grün), Merke dir und Entscheidung (gold).',
      'Als Spielleitung am Tisch: „Kampf beginnen“ setzt die Gegner mit Initiative in den Kampf, „Als Handout teilen“ schickt den Vorlesetext an alle, „Ins Beute-Formular“ füllt Gold und Gegenstände vor.',
      'Rollenspiel-Kästen (rosa) sagen dir, wie eine Figur spricht und was sie will. Zähler wie Sternepunkte oder Verdacht zählst du mit + und −, Zufallstabellen würfelst du mit einem Knopf.',
      'Manche Abenteuer bringen eigene Gegenstände mit. Sie erscheinen nur in den Auswahllisten, solange du sie unter „Gegenstände aktiv“ einschaltest. „Geben“ schaltet sie automatisch ein.',
      'Entscheidungen der Gruppe hältst du mit einem Tipp fest. Spätere Kapitel zeigen, was sie verändern. Fortschritt und Entscheidungen kommen mit „Alles sichern“ mit.'
    ]
  ];

/* ---------- Hilfen ---------- */
const advMd = (s) =>
  esc(String(s == null ? '' : s))
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*]+)\*/g, '<i>$1</i>');
const advPlain = (s) =>
  String(s == null ? '' : s)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
function advItems(list) {
  let h = '',
    ul = false;
  (list || []).forEach((x) => {
    const li = /^-\s+/.test(x);
    if (li && !ul) {
      h += '<ul>';
      ul = true;
    }
    if (!li && ul) {
      h += '</ul>';
      ul = false;
    }
    h += li ? '<li>' + advMd(x.replace(/^-\s+/, '')) + '</li>' : '<p>' + advMd(x) + '</p>';
  });
  return h + (ul ? '</ul>' : '');
}
const advBox = (kind, icon, title, body, foot) =>
  '<div class="advb ' +
  esc(kind) +
  '"><div class="advbt"><span aria-hidden="true">' +
  icon +
  '</span>' +
  advMd(title) +
  '</div><div class="advbb">' +
  body +
  '</div>' +
  (foot ? '<div class="advbf chips">' + foot + '</div>' : '') +
  '</div>';
const advCtx = () => ({
  camp: !!S.camp,
  dm: typeof isDM === 'function' && isDM(),
  fight: !!(S.combat && S.combat.active)
});
const advCh = (A, id) => A.chapters.find((c) => c.id === id) || A.chapters[0];
const advSc = (C, id) => C.scenes.find((s) => s.id === id) || C.scenes[0];
const advEnc = (A, id) => (A.enc || []).find((e) => e.id === id) || null;
const advMobName = (A, mid) =>
  BESTIARY[mid] ? BESTIARY[mid][0] : ((A.mobs || []).find((o) => 'u-' + o.id === mid) || {}).name || mid;
const advMobRaw = (A, mid) => (A.mobs || []).find((o) => 'u-' + o.id === mid) || null;
/* Pfad eines Blocks: Kapitelnummer.Szenennummer (oder i für die Kapiteleinleitung).Blocknummer */
function advBlockAt(A, path) {
  const [ci, si, bi] = String(path || '').split('.');
  const C = A.chapters[+ci];
  if (!C) return null;
  const list = si === 'i' ? C.intro || [] : (C.scenes[+si] || {}).blocks || [];
  const b = list[+bi];
  return b ? { b, C, Sc: si === 'i' ? null : C.scenes[+si] } : null;
}
/* Monster des Abenteuers ins Bestiarium legen (nur fehlende – eigene Änderungen bleiben) */
function advMobsInstall(A) {
  if (!A || !Array.isArray(A.mobs) || typeof ownMobs !== 'function') return 0;
  const list = ownMobs();
  let n = 0;
  A.mobs.forEach((o) => {
    if (!o || !o.id || !o.name || !CR_XP[o.cr] || list.some((y) => y.id === o.id)) return;
    list.push(o);
    n++;
  });
  if (n) {
    ownMobsStore(list);
    ownMobsLoad();
  }
  return n;
}
function advEncInstall(A) {
  if (!A || typeof encLoad !== 'function') return 0;
  const list = encLoad();
  let n = 0;
  (A.enc || []).forEach((e) => {
    if (!e || !e.id || list.some((y) => y.id === e.id)) return;
    const x = { id: e.id, name: e.name, mobs: e.mobs, t: Date.now() - n };
    list.push(x);
    n++;
  });
  if (n) encStore(list.slice(0, 60));
  return n;
}
/* EP der Begegnung und Grenzen für fünf Helden (DMG 2024) */
function advXp(A, e, lv) {
  const xp = e.mobs.reduce((s, m) => {
    const M = BESTIARY[m.mid];
    const r = advMobRaw(A, m.mid);
    const cr = M ? M[1] : r && r.cr;
    return s + (CR_XP[cr] || 0) * (+m.n || 1);
  }, 0);
  const B = typeof XP_BUDGET !== 'undefined' && XP_BUDGET[lv];
  if (!B) return { xp, txt: xp + ' EP' };
  /* am Tisch zählt die echte Gruppe, ohne Tisch fünf Helden */
  const nh = (typeof players === 'function' && players().length) || 5;
  const [lo, mi, hi] = B.map((x) => x * nh);
  const cat = xp <= lo ? 'niedrig' : xp <= mi ? 'mittel' : xp <= hi ? 'hoch' : '„hoch“ überschritten';
  return {
    xp,
    txt:
      '<b>' +
      xp +
      ' EP · ' +
      cat +
      '</b> <small>für ' +
      (nh === 1 ? '1 Held' : nh + ' Helden') +
      ' der Stufe ' +
      lv +
      ': niedrig ' +
      lo +
      ' · mittel ' +
      mi +
      ' · hoch ' +
      hi +
      '</small>'
  };
}
const advLevel = (C) => +((String(C.level || '').match(/\d+/g) || []).pop() || 0);

/* ---------- Entscheidungen ---------- */
function advFlagChips(A, st, ids) {
  return (
    '<div class="advfl">' +
    ids
      .map((id) => {
        const f = (A.flags || []).find((x) => x.id === id);
        if (!f) return '';
        const v = st.flags[id] || '';
        return (
          '<div class="advflr"><span>' +
          esc(f.label) +
          '</span><div class="chips">' +
          Object.keys(f.opts)
            .map((o) => chip(v === o, esc(o), 'data-act="advFlag" data-arg="' + esc(id) + '" data-v="' + esc(o) + '"'))
            .join('') +
          '</div></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
function advFlagList(A, st, ids) {
  return (
    '<ul class="advfx">' +
    ids
      .map((id) => {
        const f = (A.flags || []).find((x) => x.id === id);
        if (!f) return '';
        const v = st.flags[id];
        return (
          '<li class="' +
          (v ? 'set' : 'open') +
          '"><b>' +
          esc(f.label) +
          ':</b> ' +
          (v
            ? '<span class="advfv">' + esc(v) + '</span> ' + advMd(f.opts[v] || '')
            : '<span class="advfv no">offen</span> <small>' +
              Object.entries(f.opts)
                .filter(([, t]) => t)
                .map(([o, t]) => esc(o) + ': ' + advMd(t))
                .join(' · ') +
              '</small>') +
          '</li>'
        );
      })
      .join('') +
    '</ul>'
  );
}

/* ---------- Blöcke ---------- */
function advBlock(A, b, path, st, X, C) {
  const dmBtn = (act, label, extra) =>
    X.dm
      ? '<button class="btn sm' +
        (extra || '') +
        '" data-act="' +
        esc(act) +
        '" data-arg="' +
        esc(path) +
        '">' +
        label +
        '</button>'
      : '';
  switch (b.t) {
    case 'p':
      return '<p class="advp">' + advMd(b.x) + '</p>';
    case 'sub':
      return '<h4 class="advsub">' + advMd(b.x) + '</h4>';
    case 'label':
      return '<h4 class="advlab ' + esc(b.tone || '') + '">' + advMd(b.x) + '</h4>';
    case 'ol':
      return (
        (b.ul ? '<ul' : '<ol') +
        ' class="advol">' +
        b.items.map((x) => '<li>' + advMd(x) + '</li>').join('') +
        (b.ul ? '</ul>' : '</ol>')
      );
    case 'vorlese':
      return advBox(
        'vor',
        '❧',
        b.title || 'Vorlesetext',
        b.ps.map((p) => '<p>' + advMd(p) + '</p>').join(''),
        dmBtn('advHo', 'Als Handout teilen', ' ghost')
      );
    case 'dm':
      return advBox('dm', '◆', b.title || 'Spielleitung', advItems(b.items));
    case 'rp':
      return advBox('rp', '🎭', b.title || 'Rollenspiel', advItems(b.items));
    case 'counter':
      return advCounter(b, path, st);
    case 'roll':
      return advRollBox(b, path);
    case 'merke':
      return advBox(
        'wahl',
        '!',
        b.title || 'Merke dir',
        advItems(b.items) + (b.flags ? advFlagChips(A, st, b.flags) : '')
      );
    case 'loot': {
      const g = [b.gm && b.gm + ' GM für die Gruppe', b.gmHero && b.gmHero + ' GM je Held'].filter(Boolean).join(' + ');
      return advBox(
        'loot',
        '✦',
        b.title || 'Beute',
        advItems(b.items) +
          (g ? '<p class="advgm">Gold: ' + g + '</p>' : '') +
          (b.flags ? advFlagChips(A, st, b.flags) : ''),
        dmBtn('advLoot', 'Ins Beute-Formular', ' ghost')
      );
    }
    case 'probe':
      return advBox(
        'probe',
        '⚄',
        b.title,
        '<table class="advt">' +
          b.rows.map((r) => '<tr><th>' + advMd(r[0]) + '</th><td>' + advMd(r[1]) + '</td></tr>').join('') +
          '</table>'
      );
    case 'table':
      return (
        '<div class="advtw"><table class="advt ' +
        esc(b.tone || '') +
        '"><thead><tr>' +
        b.head.map((h) => '<th>' + advMd(h) + '</th>').join('') +
        '</tr></thead><tbody>' +
        b.rows
          .map(
            (r) =>
              '<tr>' +
              r
                .map((x, i) => (i === 0 && b.bf ? '<th>' : '<td>') + advMd(x) + (i === 0 && b.bf ? '</th>' : '</td>'))
                .join('') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div>'
      );
    case 'items':
      return (
        '<div class="advtw"><table class="advt loot"><thead><tr><th>Name</th><th>Regel</th><th>Herkunft</th>' +
        (X.dm ? '<th></th>' : '') +
        '</tr></thead><tbody>' +
        b.rows
          .map(
            (r, i) =>
              '<tr><th>' +
              esc(r.name) +
              '</th><td>' +
              advMd(r.rule) +
              '</td><td>' +
              advMd(r.from) +
              '</td>' +
              (X.dm
                ? '<td><button class="btn sm ghost" data-act="advGive" data-arg="' +
                  esc(path) +
                  '" data-i="' +
                  esc(i) +
                  '">Geben</button></td>'
                : '') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div>'
      );
    case 'choice': {
      const on = st.choice[b.key];
      return advBox(
        'wahl',
        '!',
        'Entscheidung · ' + b.title,
        '<div class="advchs">' +
          b.rows
            .map(
              (r, i) =>
                '<button class="advcho' +
                (on === i ? ' on' : '') +
                '" data-act="advChoice" data-arg="' +
                esc(path) +
                '" data-i="' +
                esc(i) +
                '" aria-pressed="' +
                (on === i) +
                '"><b>' +
                advMd(r.a) +
                '</b><span>' +
                advMd(r.b) +
                '</span></button>'
            )
            .join('') +
          '</div><p class="hint">Antippen hält die Entscheidung fest' +
          (Object.keys((b.rows[0] || {}).sets || {}).length ? ' und trägt sie bei „Merke dir“ ein' : '') +
          '.</p>'
      );
    }
    case 'flags':
      return advBox(
        'wahl',
        '⚑',
        b.title || 'Eure Entscheidungen',
        advFlagList(A, st, b.ids) +
          '<p class="hint">Ändern kannst du sie in den Kästen „Merke dir“ der früheren Kapitel oder unter Übersicht.</p>'
      );
    case 'kampf':
      return advKampf(A, b, path, X, C);
    default:
      return '';
  }
}
/* Zähler (Sternepunkte, Verdacht …): Wert je Abenteuer unter st.cnt[id], dieselbe id an mehreren Stellen zeigt denselben Wert */
function advCntVal(b, st) {
  const v = st.cnt[b.id];
  return Number.isFinite(+v) && v !== '' && v != null ? +v : +b.start || 0;
}
function advCounter(b, path, st) {
  const v = advCntVal(b, st);
  const min = b.min != null ? +b.min : -99,
    max = b.max != null ? +b.max : 99;
  const steps = (b.steps || []).slice().sort((x, y) => x[0] - y[0]);
  const reached = steps.filter((x) => (+b.max > 0 && x[0] < 0 ? v <= x[0] : v >= x[0])).pop();
  const body =
    '<div class="advcnt"><button class="btn ghost" data-act="advCnt" data-arg="' +
    esc(path) +
    '" data-d="-1" aria-label="eins weniger"' +
    (v <= min ? ' disabled' : '') +
    '>−</button><output aria-live="polite"><b>' +
    (b.icon ? '<span aria-hidden="true">' + esc(b.icon) + '</span> ' : '') +
    v +
    '</b>' +
    (b.max != null ? '<small>von ' + max + '</small>' : '') +
    '</output><button class="btn ghost" data-act="advCnt" data-arg="' +
    esc(path) +
    '" data-d="1" aria-label="eins mehr"' +
    (v >= max ? ' disabled' : '') +
    '>+</button></div>' +
    (reached ? '<p class="advcnow">' + advMd(reached[1]) + '</p>' : '') +
    (steps.length || b.hint
      ? '<details class="advcdet"><summary>Alle Stufen' +
        (b.hint ? ' und Regel' : '') +
        '</summary>' +
        (steps.length
          ? '<ul class="advcst">' +
            steps
              .map(
                (x) =>
                  '<li class="' +
                  (x === reached ? 'on' : '') +
                  '"><b>' +
                  (x[0] > 0 && b.min < 0 ? '+' : '') +
                  x[0] +
                  '</b><span>' +
                  advMd(x[1]) +
                  '</span></li>'
              )
              .join('') +
            '</ul>'
          : '') +
        (b.hint ? '<p class="hint">' + advMd(b.hint) + '</p>' : '') +
        '</details>'
      : '');
  return advBox((b.tone || 'wahl') + ' cnt', '#', b.title, body);
}
/* Zufallstabelle mit Würfelknopf: der gewürfelte Eintrag leuchtet (nur für diese Sitzung) */
const advRange = (r) => {
  const m = /^(\d+)(?:\s*[–-]\s*(\d+))?$/.exec(String(r).trim());
  return m ? [+m[1], +(m[2] || m[1])] : [0, -1];
};
function advRollBox(b, path) {
  const got = (S.advRoll || {})[path];
  const body =
    '<table class="advt roll">' +
    b.rows
      .map((r) => {
        const [a, z] = advRange(r[0]);
        const on = got >= a && got <= z;
        return '<tr class="' + (on ? 'on' : '') + '"><th>' + esc(r[0]) + '</th><td>' + advMd(r[1]) + '</td></tr>';
      })
      .join('') +
    '</table>' +
    (b.note ? '<p class="hint">' + advMd(b.note) + '</p>' : '');
  return advBox(
    'probe roll',
    '⚄',
    b.title + ' · W' + b.die,
    body,
    '<button class="btn sm" data-act="advRoll" data-arg="' +
      esc(path) +
      '">W' +
      b.die +
      ' würfeln</button>' +
      (got ? '<span class="advgot">Gewürfelt: <b>' + got + '</b></span>' : '')
  );
}
function advKampf(A, b, path, X, C) {
  const e = advEnc(A, b.enc);
  const lv = advLevel(C);
  const rows = [
    ['Gegner', b.gegner],
    ['Gelände', b.gelaende],
    ['Taktik', b.taktik],
    ['Kampfende', b.ende]
  ].filter((r) => r[1]);
  let body =
    '<table class="advt">' +
    rows.map((r) => '<tr><th>' + r[0] + '</th><td>' + advMd(r[1]) + '</td></tr>').join('') +
    '</table>';
  let foot = '';
  if (e) {
    body +=
      '<div class="advmobs">' +
      e.mobs
        .map(
          (m) =>
            '<button class="advmob" data-act="advMob" data-arg="' +
            esc(m.mid) +
            '">' +
            (+m.n > 1 ? m.n + '× ' : '') +
            esc(advMobName(A, m.mid)) +
            '</button>'
        )
        .join('') +
      '</div>';
    body += '<p class="advxp">' + advXp(A, e, lv).txt + '</p>';
    if (e.reserve && e.reserve.length)
      body +=
        '<p class="hint">Startest du den Kampf hier, warten ' +
        e.reserve.map((m) => esc(advMobName(A, m.mid))).join(' und ') +
        ' am Tisch als Verstärkung. Tippe dort auf „Einsetzen“, sobald Phase 2 beginnt.</p>';
    if (!X.camp)
      foot =
        '<span class="hint">Kämpfe startest du am Tisch, wenn du dort die Spielleitung hast.</span><button class="btn sm ghost" data-act="view" data-arg="camp">Zum Tisch</button>';
    else if (!X.dm) foot = '<span class="hint">Nur die Spielleitung startet Kämpfe.</span>';
    else
      foot =
        '<button class="btn sm" data-act="advFight" data-arg="' +
        esc(path) +
        '">' +
        (X.fight ? 'In den laufenden Kampf einsetzen' : '⚔ Kampf beginnen') +
        '</button>' +
        (X.fight ? '<button class="btn sm ghost" data-act="view" data-arg="camp">Zum Kampf</button>' : '') +
        (b.allies || [])
          .map((x, i) =>
            X.fight
              ? '<button class="btn sm ghost" data-act="advAlly" data-arg="' +
                esc(path) +
                '" data-i="' +
                esc(i) +
                '" title="' +
                esc(x.when || '') +
                '">+ ' +
                esc(x.name) +
                ' als Verbündeter</button>'
              : ''
          )
          .join('');
  }
  return advBox('kampf', '⚔', 'Kampf · ' + b.title, body, foot);
}

/* ---------- Ansichten ---------- */
function renderAdv() {
  const A = S.adv && advGet(S.adv);
  if (!A) {
    S.adv = null;
    return advLibrary();
  }
  const st = advSt(A.id);
  const X = advCtx();
  const tabs = [['ov', 'Übersicht']]
    .concat(
      A.chapters.map((c) => [
        'ch:' + c.id,
        c.kicker === 'Zwischenspiel' ? 'Zwischenspiel' + (c.level ? ' ' + c.level.replace(/\s/g, '') : '') : c.kicker
      ])
    )
    .concat([
      ['fig', 'Figuren'],
      ['mob', 'Kreaturen']
    ])
    .concat(advItemCount(A) ? [['it', 'Gegenstände']] : []);
  const cur = st.tab === 'ch' ? 'ch:' + advCh(A, st.ch).id : st.tab;
  let h =
    '<div class="camp adv"><div class="advhead"><button class="link" data-act="advLib">‹ Alle Abenteuer</button><h1>' +
    esc(A.title) +
    '</h1>' +
    (A.meta ? '<p class="hint">' + esc(A.meta) + '</p>' : '') +
    '</div>' +
    '<nav class="advnav chips" aria-label="Kapitel">' +
    tabs.map(([k, l]) => chip(cur === k, esc(l), 'data-act="advTab" data-arg="' + esc(k) + '"')).join('') +
    '</nav>';
  if (st.tab === 'fig') h += advFigures(A);
  else if (st.tab === 'mob') h += advCreatures(A, X);
  else if (st.tab === 'it' && advItemCount(A)) h += advItemsTab(A, st, X);
  else if (st.tab === 'ch') h += advChapter(A, st, X);
  else h += advOverview(A, st, X);
  return h + '</div>';
}
const advCover = (A, cls) =>
  typeof HAS_PIC !== 'undefined' && (HAS_PIC.adv || []).includes(A.id)
    ? '<div class="advcov advcov-' + A.id + (cls ? ' ' + cls : '') + '" aria-hidden="true"></div>'
    : '';
function advLibrary() {
  const all = advAll();
  const d = advDb();
  return (
    '<div class="camp adv"><div class="hero-intro banner" style="' +
    bannerStyle('abenteuer') +
    '"><h1>Abenteuer</h1><p>Fertige Abenteuer zum Leiten: Kapitel für Kapitel mit Vorlesetexten, Proben, Kämpfen auf Knopfdruck und Beute.</p></div>' +
    '<section class="blk"><div class="bhead"><h2>Deine Abenteuer</h2>' +
    (typeof helpBtn === 'function' ? helpBtn('abenteuer') : '') +
    '</div><div class="advlib">' +
    all
      .map((A) => {
        const st = d.st[A.id];
        const where =
          st && st.tab === 'ch'
            ? (() => {
                const C = advCh(A, st.ch);
                const Sc = advSc(C, st.sc);
                return C.kicker + ' · ' + Sc.title;
              })()
            : '';
        return (
          '<article class="advcard' +
          (advCover(A) ? ' wcov' : '') +
          '">' +
          advCover(A) +
          '<h2>' +
          esc(A.title) +
          '</h2>' +
          (A.sub ? '<p class="advsubt">' + esc(A.sub) + '</p>' : '') +
          (A.meta ? '<p class="hint">' + esc(A.meta) + '</p>' : '') +
          (A.quote ? '<p class="advq">' + esc(A.quote) + '</p>' : '') +
          (where ? '<p class="advwhere">Weiter bei: <b>' + esc(where) + '</b></p>' : '') +
          (advItemCount(A) ? advOnRow(A, st && st.on) : '') +
          '<div class="chips"><button class="btn" data-act="advOpen" data-arg="' +
          esc(A.id) +
          '">' +
          (where ? 'Weiterlesen' : 'Öffnen') +
          '</button>' +
          (advIsOwn(A.id)
            ? S.advDel === A.id
              ? '<button class="btn sm ghost warn" data-act="advDel" data-arg="' +
                esc(A.id) +
                '">Wirklich entfernen?</button>'
              : '<button class="btn sm ghost" data-act="advDel" data-arg="' + esc(A.id) + '">Entfernen</button>'
            : '') +
          '</div></article>'
        );
      })
      .join('') +
    '</div>' +
    '<p class="hint">Weitere Abenteuer lädst du wie eine Sicherung: <b>Helden → Sicherung oder Held laden</b>. Fortschritt und Entscheidungen werden auf diesem Gerät gespeichert und sind Teil von „Alles sichern“. Bei verbundenem Vault kann der Fortschritt der eingebauten Abenteuer synchronisiert werden.</p></section></div>'
  );
}
function advOnRow(A, on) {
  return (
    '<label class="advon"><input type="checkbox" data-act="advOn" data-arg="' +
    esc(A.id) +
    '"' +
    (on ? ' checked' : '') +
    '><span><b>' +
    advItemCount(A) +
    ' Gegenstände aktiv</b><small>' +
    (on
      ? 'Sie stehen in den Auswahllisten: Bogen, Beute-Formular, Zufallsbeute, Suche.'
      : 'Aus: Sie stehen in keiner Auswahlliste. Helden, die sie schon haben, behalten sie.') +
    '</small></span></label>'
  );
}
function advOverview(A, st, X) {
  let h =
    '<section class="blk advch">' +
    advCover(A, 'big') +
    '<div class="advkick">Übersicht</div><h2>' +
    esc(A.title) +
    '</h2>' +
    (A.quote ? '<p class="advq">' + esc(A.quote) + '</p>' : '');
  if (A.overview)
    h += advBlock(A, { t: 'table', tone: 'figur', head: A.overview.head, rows: A.overview.rows }, '', st, X, {});
  h +=
    '<div class="chips advgo"><button class="btn" data-act="advTab" data-arg="ch:' +
    esc((A.chapters.find((c) => c.id === st.ch) || A.chapters[0]).id) +
    '">' +
    (st.ch ? 'Weiterlesen' : 'Beginnen: ' + esc(A.chapters[0].kicker)) +
    ' ›</button></div>';
  if (advItemCount(A)) h += advOnRow(A, st.on);
  if ((A.flags || []).length)
    h += advBox(
      'wahl',
      '⚑',
      'Entscheidungen der Gruppe',
      advFlagChips(
        A,
        st,
        A.flags.map((f) => f.id)
      ) +
        '<p class="hint">Sie verändern spätere Kapitel. Die Kästen „Merke dir“ und „Entscheidung“ tragen sie automatisch ein.</p>'
    );
  h += advBox(
    'dm',
    '◆',
    'So leitest du mit Fablecrown',
    advItems([
      '- **Vorlesetext** liest du vor. Mit „Als Handout teilen“ landet er bei allen am Tisch.',
      '- **Kampf beginnen** setzt die Gegner mit Initiative in den Kampf am Tisch. Werte, Aufladung und legendäre Aktionen kennt Fablecrown.',
      '- **Ins Beute-Formular** füllt „Beute und Erfahrung verteilen“ vor. Gold rechnet es auf die Helden am Tisch um.',
      '- Kämpfe und Handouts brauchen einen Tisch, an dem du die Spielleitung hast.'
    ])
  );
  if (A.srd) h += '<p class="hint advsrd">' + esc(A.srd) + '</p>';
  h +=
    '<div class="chips"><button class="btn sm ghost" data-act="advPrep">Monster und Begegnungen ins Bestiarium</button>' +
    (S.advReset === A.id
      ? '<button class="btn sm ghost warn" data-act="advReset">Wirklich alles zurücksetzen?</button>'
      : '<button class="btn sm ghost" data-act="advReset">Fortschritt zurücksetzen</button>') +
    '</div>';
  return h + '</section>';
}
/* NT-25 (Nutzertest 24.12.): paintCamp hält den Knopf aktuell, auch wenn die Szene offen bleibt */
function advAnsHtml() {
  return typeof ansOpenList === 'function' && S.camp && typeof isDM === 'function' && isDM() && ansOpenList().length
    ? '<button class="btn sm" data-act="ansOpen">💬 Ansagen ' + ansOpenList().length + '</button>'
    : '';
}
/* NT-21 (Nutzertest 24.12.): je Gegenstand eine Zeile; Klammern enthalten Hinweise für die SL (Proben, Preise, Folgen) */
function lootLines(items) {
  return items
    .map((x) =>
      advPlain(x)
        .replace(/^-\s+/, '')
        .replace(/\s*\([^()]*\)/g, '')
        .trim()
    )
    .join('\n');
}
function advChapter(A, st, X) {
  const C = advCh(A, st.ch);
  const ci = A.chapters.indexOf(C);
  const Sc = advSc(C, st.sc);
  const si = C.scenes.indexOf(Sc);
  let h =
    '<section class="blk advch"><div class="advhead"><div class="advkick">' +
    esc(C.kicker) +
    (C.level && !/Stufe/.test(C.sub || '') ? ' · Stufe ' + esc(C.level) : '') +
    '</div><div class="chips">' +
    '<span id="advAns">' +
    advAnsHtml() +
    '</span>' +
    '<button class="btn sm ghost" data-act="chrOpen" title="Chronik, Personen, Orte und Aufträge">📜 Chronik</button>' +
    (typeof slBtn === 'function' ? slBtn() : '') +
    '</div></div><h2>' +
    esc(C.title) +
    '</h2>' +
    (C.sub ? '<p class="hint">' + esc(C.sub) + '</p>' : '');
  h += (C.intro || []).map((b, bi) => advBlock(A, b, ci + '.i.' + bi, st, X, C)).join('');
  if (C.scenes.length > 1)
    h +=
      '<nav class="advscn" aria-label="Szenen">' +
      C.scenes
        .map(
          (s, i) =>
            '<button class="' +
            (i === si ? 'on' : '') +
            '" data-act="advScene" data-arg="' +
            esc(s.id) +
            '"><span>' +
            (i + 1) +
            '</span>' +
            esc(s.title) +
            '</button>'
        )
        .join('') +
      '</nav>';
  h +=
    '<h3 class="advsc" id="advSc">' +
    (C.scenes.length > 1 ? '<small>Szene ' + (si + 1) + ' von ' + C.scenes.length + '</small>' : '') +
    esc(Sc.title) +
    '</h3>';
  h += Sc.blocks.map((b, bi) => advBlock(A, b, ci + '.' + si + '.' + bi, st, X, C)).join('');
  const prev = si > 0 ? C.scenes[si - 1].title : ci > 0 ? A.chapters[ci - 1].kicker : '';
  const next =
    si < C.scenes.length - 1
      ? C.scenes[si + 1].title
      : ci < A.chapters.length - 1
        ? A.chapters[ci + 1].kicker + ' · ' + A.chapters[ci + 1].title
        : '';
  h +=
    '<div class="advpn">' +
    (prev
      ? '<button class="btn ghost" data-act="advStep" data-arg="-1">‹ ' + esc(prev) + '</button>'
      : '<span></span>') +
    (next ? '<button class="btn" data-act="advStep" data-arg="1">' + esc(next) + ' ›</button>' : '') +
    '</div>';
  return h + '</section>';
}
function advFigures(A) {
  return (
    '<section class="blk advch"><div class="advkick">Anhang</div><h2>Die Figuren</h2><div class="advfigs">' +
    (A.figures || [])
      .map(
        (f) =>
          '<article class="advfig"><header><b>' +
          esc(f.name) +
          '</b><small>' +
          esc(f.role || '') +
          '</small></header>' +
          (f.fields || []).map(([k, v]) => '<p><b>' + esc(k) + ':</b> ' + advMd(v) + '</p>').join('') +
          (f.quote ? '<p class="advq">' + esc(f.quote) + '</p>' : '') +
          '</article>'
      )
      .join('') +
    '</div></section>'
  );
}
function advCreatures(A, X) {
  const L = A.lore || {};
  const groups = {};
  const seen = new Set();
  const add = (mid, ch) => {
    if (seen.has(mid)) return;
    const M = BESTIARY[mid];
    const r = advMobRaw(A, mid);
    if (!M && !r) return;
    seen.add(mid);
    (groups[ch] = groups[ch] || []).push({
      mid,
      name: (L[mid.replace(/^u-/, '')] || {}).title || (M ? M[0] : r.name),
      cr: M ? M[1] : r.cr,
      ac: M ? M[2] : r.ac,
      hp: M ? M[3] : r.hp
    });
  };
  Object.keys(L).forEach((k) => add(advMobRaw(A, 'u-' + k) ? 'u-' + k : k, L[k].ch || ''));
  (A.mobs || []).forEach((o) => add('u-' + o.id, ''));
  const order = A.chapters.map((c) => c.id).concat(['']);
  const ents = Object.entries(groups).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const chName = (id) => {
    const c = A.chapters.find((x) => x.id === id);
    return c ? c.kicker + ' · ' + c.title : 'Weitere';
  };
  return (
    '<section class="blk advch"><div class="advkick">Anhang</div><h2>Kreaturen</h2><p class="hint">Antippen zeigt Aussehen, Geschichte, Kampfweise und Schwächen. Die vollen Werte stehen im Bestiarium unter „✎ Eigene“.</p>' +
    ents
      .map(
        ([ch, list]) =>
          '<h3 class="advsc">' +
          esc(chName(ch)) +
          '</h3><div class="advmobs big">' +
          list
            .map(
              (o) =>
                '<button class="advmob" data-act="advMob" data-arg="' +
                esc(o.mid) +
                '"><b>' +
                esc(o.name) +
                '</b><small>HG ' +
                esc(o.cr) +
                ' · RK ' +
                esc(o.ac) +
                ' · TP ' +
                esc(o.hp) +
                '</small></button>'
            )
            .join('') +
          '</div>'
      )
      .join('') +
    '<div class="chips"><button class="btn sm ghost" data-act="advPrep">Monster und Begegnungen ins Bestiarium</button></div>' +
    (A.srd ? '<p class="hint advsrd">' + esc(A.srd) + '</p>' : '') +
    '</section>'
  );
}
function advItemsTab(A, st, X) {
  const keys = Object.keys(A.items || {}).filter((k) => MAGIC_ITEMS[k] && MAGIC_ITEMS[k].adv === A.id);
  const where = {};
  A.chapters.forEach((c) =>
    c.scenes.forEach((s) =>
      s.blocks.forEach((b) => {
        if (b.t === 'items')
          (b.rows || []).forEach((r) => {
            if (r.item && !where[r.item]) where[r.item] = c.kicker + ' · ' + s.title + (r.from ? ': ' + r.from : '');
          });
      })
    )
  );
  const tags = (d) =>
    [
      d.att && '◈ Einstimmung',
      d.curse && '☠ verflucht',
      d.cons && 'Verbrauchsgut',
      d.use && d.use.n + '× pro ' + (d.use.reset === 'short' ? 'kurzer' : 'langer') + ' Rast'
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    '<section class="blk advch"><div class="advkick">Anhang</div><h2>Gegenstände</h2><p class="hint">Waffen, Rüstungen und Kuriositäten aus diesem Abenteuer. Werte wie +1 auf Waffe oder RK rechnet der Heldenbogen selbst, sobald ein Held den Gegenstand trägt.</p>' +
    advOnRow(A, st.on) +
    ITEM_RAR.filter((r) => keys.some((k) => MAGIC_ITEMS[k].r === r))
      .map(
        (r) =>
          '<h3 class="advsc">' +
          esc(r[0].toUpperCase() + r.slice(1)) +
          '</h3><div class="advits">' +
          keys
            .filter((k) => MAGIC_ITEMS[k].r === r)
            .sort((a, b) => cmpDe(MAGIC_ITEMS[a].name, MAGIC_ITEMS[b].name))
            .map((k) => {
              const d = MAGIC_ITEMS[k];
              return (
                '<article class="advit"><header><b>' +
                esc(d.name) +
                '</b><small>' +
                esc(tags(d) || d.r) +
                '</small></header><p>' +
                advMd(d.text) +
                '</p>' +
                (where[k] ? '<p class="hint">Fundort: ' + advMd(where[k]) + '</p>' : '') +
                (X.dm
                  ? '<div class="chips"><button class="btn sm ghost" data-act="advGiveK" data-arg="' +
                    esc(k) +
                    '">Geben</button></div>'
                  : '') +
                '</article>'
              );
            })
            .join('') +
          '</div>'
      )
      .join('') +
    (X.dm ? '' : '<p class="hint">Geben kann die Spielleitung am Tisch.</p>') +
    '</section>'
  );
}
function advMobModal(A, mid) {
  const o = advMobRaw(A, mid);
  const M = BESTIARY[mid];
  const L = (A.lore || {})[mid.replace(/^u-/, '')] || {};
  if (!o && !M) return;
  const name = M ? M[0] : o.name;
  const cr = M ? M[1] : o.cr;
  const ac = M ? M[2] : o.ac;
  const hp = M ? M[3] : o.hp;
  const spd = M ? M[5] : o.spd;
  const txt = M ? M[8] : o.txt;
  const atks = M ? M[7] : o.atks || [];
  const m = $('#modal');
  S.modal = 'advMob';
  m.innerHTML =
    '<div class="dlg advdlg" role="dialog" aria-modal="true" aria-label="' +
    esc(name) +
    '"><h2>' +
    esc(L.title || name) +
    '</h2><p class="hint">HG ' +
    esc(cr) +
    ' (' +
    (CR_XP[cr] || 0) +
    ' EP) · RK ' +
    esc(ac) +
    ' · TP ' +
    esc(hp) +
    ' · ' +
    esc(spd) +
    '</p>' +
    (L.look ? '<p><b>Aussehen:</b> ' + advMd(L.look) + '</p>' : '') +
    (L.lore ? '<p><b>Geschichte:</b> ' + advMd(L.lore) + '</p>' : '') +
    (L.fight ? '<p><b>Im Kampf:</b> ' + advMd(L.fight) + '</p>' : '') +
    '<p><b>Angriffe:</b> ' +
    atks.map((a) => esc(a[0]) + ' ' + esc(sgn(a[1])) + ' (' + esc(a[2]) + ' ' + esc(a[3]) + ')').join(' · ') +
    '</p>' +
    (L.weak && L.weak.length ? advBox('schwach', '⚡', 'Schwächen', advItems(L.weak.map((w) => '- ' + w))) : '') +
    '<details class="advraw"><summary>Werte und Fähigkeiten</summary><p>' +
    esc(txt) +
    '</p></details>' +
    '<div class="chips"><button class="btn ghost" data-act="closeModal">Schliessen</button><button class="btn" data-act="advBest" data-arg="' +
    esc(name) +
    '">Im Bestiarium</button></div></div>';
  m.hidden = false;
}
/* Leiste für die Spielleitung am Tisch: zurück ins laufende Abenteuer */
function advCampBar() {
  if (!(typeof isDM === 'function' && isDM())) return '';
  const d = advDb();
  const A = d.last && advGet(d.last);
  if (!A) return '';
  const st = advSt(A.id);
  if (st.tab !== 'ch') return '';
  const C = advCh(A, st.ch);
  const Sc = advSc(C, st.sc);
  return (
    '<div class="advbar"><span aria-hidden="true">📖</span><span><b>' +
    esc(A.title) +
    '</b> · ' +
    esc(C.kicker) +
    ' · ' +
    esc(Sc.title) +
    '</span><button class="btn sm ghost" data-act="advResume">Weiterlesen ›</button></div>'
  );
}
if (typeof dmTools === 'function') {
  const _advDm0 = dmTools;
  dmTools = function () {
    const h = _advDm0.apply(this, arguments);
    return h ? advCampBar() + h : h;
  };
}

/* ---------- Aktionen ---------- */
function advGoScene() {
  render();
  const el = $('#advSc');
  if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
}
function advResumeHtml() {
  const d = advDb();
  const A = d.last && advGet(d.last);
  if (!A) return '';
  const st = advSt(A.id),
    C = advCh(A, st.ch),
    Sc = C && advSc(C, st.sc);
  return (
    '<div class="advbar"><span aria-hidden="true">📖</span><span><b>' +
    esc(A.title) +
    '</b>' +
    (st.tab === 'ch' && Sc ? ' · ' + esc(Sc.title) : '') +
    '</span><button class="btn sm ghost" data-act="advResume">Abenteuer fortsetzen</button></div>'
  );
}
const advCurA = () => S.adv && advGet(S.adv);
Object.assign(XA, {
  advOpen: (t, a) => {
    const A = advGet(a);
    if (!A) return;
    S.adv = a;
    S.advDel = null;
    const d = advDb();
    d.last = a;
    advSave(d);
    S.view = 'adv';
    render();
    window.scrollTo(0, 0);
  },
  advLib: () => {
    S.adv = null;
    render();
    window.scrollTo(0, 0);
  },
  advResume: () => {
    const d = advDb();
    if (!advGet(d.last)) return;
    S.adv = d.last;
    S.view = 'adv';
    render();
    window.scrollTo(0, 0);
  },
  advTab: (t, a) => {
    const A = advCurA();
    if (!A) return;
    advSetSt(A.id, (s) => {
      if (/^ch:/.test(a)) {
        const id = a.slice(3);
        if (s.ch !== id) {
          s.ch = id;
          s.sc = advCh(A, id).scenes[0].id;
        }
        s.tab = 'ch';
      } else s.tab = a;
    });
    render();
    window.scrollTo(0, 0);
  },
  advScene: (t, a) => {
    const A = advCurA();
    if (!A) return;
    advSetSt(A.id, (s) => {
      s.sc = a;
    });
    advGoScene();
  },
  advStep: (t, a) => {
    const A = advCurA();
    if (!A) return;
    const st = advSt(A.id);
    const C = advCh(A, st.ch);
    const ci = A.chapters.indexOf(C);
    const si = C.scenes.indexOf(advSc(C, st.sc));
    let nc = ci,
      ns = si + +a;
    if (ns < 0) {
      nc = ci - 1;
      if (nc < 0) return;
      ns = A.chapters[nc].scenes.length - 1;
    } else if (ns >= C.scenes.length) {
      nc = ci + 1;
      if (nc >= A.chapters.length) return;
      ns = 0;
    }
    const C2 = A.chapters[nc];
    advSetSt(A.id, (s) => {
      s.tab = 'ch';
      s.ch = C2.id;
      s.sc = C2.scenes[ns].id;
    });
    render();
    const el = $('.advch');
    if (el) el.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  },
  advFlag: (t, a) => {
    const A = advCurA();
    if (!A) return;
    const v = t.dataset.v;
    advSetSt(A.id, (s) => {
      if (s.flags[a] === v) delete s.flags[a];
      else s.flags[a] = v;
    });
    render();
  },
  advChoice: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    if (!r || r.b.t !== 'choice') return;
    const i = +t.dataset.i;
    const row = r.b.rows[i];
    if (!row) return;
    advSetSt(A.id, (s) => {
      if (s.choice[r.b.key] === i) {
        delete s.choice[r.b.key];
        return;
      }
      s.choice[r.b.key] = i;
      Object.assign(s.flags, row.sets || {});
    });
    render();
  },
  advHo: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    if (!r || r.b.t !== 'vorlese') return;
    if (!(typeof isDM === 'function' && isDM())) {
      bannerToast('Nur die Spielleitung', 'Handouts teilt die Spielleitung am Tisch.');
      return;
    }
    const own = String(r.b.title || '').replace(/^Vorlesetext(\s*·\s*)?/, '');
    /* NT-24: «Bei 5 Punkten oder mehr» und «Phase 2» sind Hinweise für die SL, kein Titel für die Spieler */
    const title = own && !/^(Bei|Wenn|Falls|Phase)\b/.test(own) ? own : r.Sc ? r.Sc.title : r.C.title;
    saveMeta({
      handouts: (S.meta.handouts || [])
        .concat([{ id: uidX(), title, text: r.b.ps.map(advPlain).join('\n\n'), t: Date.now() }])
        .slice(-20)
    });
    bannerToast('Handout geteilt', '„' + title + '“ ist jetzt bei allen am Tisch unter Handouts.');
  },
  advLoot: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    if (!r || r.b.t !== 'loot') return;
    if (!(typeof isDM === 'function' && isDM())) {
      bannerToast('Nur die Spielleitung', 'Beute verteilt die Spielleitung am Tisch.');
      return;
    }
    const nh = typeof lootHeroes === 'function' ? lootHeroes() : 5;
    const gm = Math.floor((+r.b.gm || 0) / nh) + (+r.b.gmHero || 0);
    S.gPre = {
      to: 'all',
      xp: '',
      gm: gm || '',
      item: '',
      text: lootLines(r.b.items)
    };
    S.gPre.lootText = S.gPre.text; /* fragt vor «an alle», wie gewürfelte Beute */
    S.view = 'camp';
    render();
    advGlowGift();
    bannerToast('Beute im Formular', 'Den Eintrag lesen die Spieler genau so. Streiche, was sie nicht wissen sollen.');
  },
  advGive: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    const row = r && r.b.t === 'items' && r.b.rows[+t.dataset.i];
    if (!row) return;
    if (!(typeof isDM === 'function' && isDM())) return;
    if (MAGIC_ITEMS[row.item] && MAGIC_ITEMS[row.item].adv) advSetOn(MAGIC_ITEMS[row.item].adv, true);
    S.gPre = {
      to: 'all',
      xp: '',
      gm: '',
      item: MAGIC_ITEMS[row.item] ? row.item : '',
      /* NT-22: heisst der Gegenstand schon so, kam er doppelt an (magischer Gegenstand und Ausrüstung) */
      text:
        MAGIC_ITEMS[row.item] && MAGIC_ITEMS[row.item].name === row.name
          ? ''
          : row.name + ' (' + advPlain(row.rule) + ')'
    };
    S.view = 'camp';
    render();
    advGlowGift();
    bannerToast(row.name, 'Wähle oben im Formular, welcher Held ihn bekommt.');
  },
  advFight: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    const e = r && r.b.t === 'kampf' && advEnc(A, r.b.enc);
    if (!e) return;
    if (!(typeof isDM === 'function' && isDM())) {
      bannerToast('Nur die Spielleitung', 'Kämpfe startet die Spielleitung am Tisch.');
      return;
    }
    const added = advMobsInstall(A);
    const mobs = e.mobs.filter((m) => BESTIARY[m.mid] && +m.n > 0);
    if (!mobs.length) {
      bannerToast('Keine Gegner', 'Die Monster dieses Kampfs fehlen im Bestiarium.');
      return;
    }
    const o = { groupInit: S.encGrp !== false, rollHp: !!S.encRoll, surprised: false, reserve: false };
    if (!(S.combat && S.combat.active)) {
      S.myInit = null;
      saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() });
    }
    encInsert(mobs, r.b.title, o);
    const res = (e.reserve || []).filter((m) => BESTIARY[m.mid] && +m.n > 0);
    if (res.length) encInsert(res, r.b.title + ' · später', Object.assign({}, o, { reserve: true }));
    if (added)
      bannerToast('Bestiarium ergänzt', added + ' Kreaturen aus „' + A.title + '“ sind jetzt unter „✎ Eigene“.');
    S.view = 'camp';
    render();
    window.scrollTo(0, 0);
  },
  advAlly: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    const x = r && (r.b.allies || [])[+t.dataset.i];
    const c = S.combat;
    if (!x || !c || !c.active) return;
    advMobsInstall(A);
    const M = BESTIARY[x.mid];
    const ini = M ? +M[6] || 0 : 0;
    const d = 1 + Math.floor(rnd() * 20);
    const hp = +x.hp || (M ? M[3] : 10);
    saveCombat(
      Object.assign({}, c, {
        npcs: (c.npcs || []).concat([
          {
            id: encNewId(),
            mid: M ? x.mid : undefined,
            name: x.name,
            v: d + ini,
            dex: ini,
            hp,
            hpMax: hp,
            ac: M ? M[2] : 10,
            ally: true,
            cond: []
          }
        ]),
        t: Date.now()
      })
    );
    pushLog({
      label: x.name + ': Initiative',
      total: d + ini,
      detail: 'W20 ' + d + ' ' + sgn(ini) + ' · kämpft auf eurer Seite',
      sides: 20,
      nat: d
    });
    S.view = 'camp';
    render();
  },
  advMob: (t, a) => {
    const A = advCurA();
    if (A) advMobModal(A, a);
  },
  advGiveK: (t, a) => {
    const d = MAGIC_ITEMS[a];
    if (!d || !d.adv || !(typeof isDM === 'function' && isDM())) return;
    advSetOn(d.adv, true);
    S.gPre = { to: 'all', xp: '', gm: '', item: a, text: '' };
    S.view = 'camp';
    render();
    advGlowGift();
    bannerToast(d.name, 'Wähle oben im Formular, welcher Held ihn bekommt.');
  },
  advOn: (t, a) => {
    if (!advGet(a)) return;
    advSetOn(a, !!t.checked);
    render();
  },
  advCnt: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    if (!r || r.b.t !== 'counter') return;
    const b = r.b;
    advSetSt(A.id, (s) => {
      const v = advCntVal(b, s) + (+t.dataset.d || 0);
      s.cnt[b.id] = Math.max(b.min != null ? +b.min : -99, Math.min(b.max != null ? +b.max : 99, v));
    });
    render();
  },
  advRoll: (t, a) => {
    const A = advCurA();
    const r = A && advBlockAt(A, a);
    if (!r || r.b.t !== 'roll') return;
    const n = 1 + Math.floor(rnd() * (+r.b.die || 6));
    S.advRoll = Object.assign({}, S.advRoll, { [a]: n });
    const row = r.b.rows.find((x) => {
      const [lo, hi] = advRange(x[0]);
      return n >= lo && n <= hi;
    });
    if (typeof pushLog === 'function')
      pushLog({
        label: r.b.title,
        total: n,
        detail: 'W' + r.b.die + (row ? ' · ' + advPlain(row[1]).slice(0, 140) : ''),
        sides: +r.b.die,
        nat: n,
        secret: true
      }); /* Tabellen der Spielleitung verraten nichts am Tisch */
    render();
  },
  advBest: (t, a) => {
    const A = advCurA();
    advMobsInstall(A);
    S.modal = null;
    $('#modal').hidden = true;
    S.mq = a;
    S.mhab = 'own';
    S.view = 'mobs';
    render();
    window.scrollTo(0, 0);
  },
  advPrep: () => {
    const A = advCurA();
    if (!A) return;
    const m = advMobsInstall(A);
    const e = advEncInstall(A);
    bannerToast(
      m || e ? 'Bestiarium ergänzt' : 'Schon da',
      m || e
        ? [m && m + ' Kreaturen unter „✎ Eigene“', e && e + ' Begegnungen im Planer'].filter(Boolean).join(', ') + '.'
        : 'Alle Kreaturen und Begegnungen sind bereits im Bestiarium.'
    );
  },
  advReset: () => {
    const A = advCurA();
    if (!A) return;
    if (S.advReset !== A.id) {
      S.advReset = A.id;
      render();
      return;
    }
    S.advReset = null;
    const d = advDb();
    const on = d.st[A.id] && d.st[A.id].on;
    delete d.st[A.id];
    if (on) d.st[A.id] = Object.assign(ADV_ST0(), { on: true, t: Date.now() });
    advSave(d);
    render();
    bannerToast('Zurückgesetzt', 'Fortschritt und Entscheidungen von „' + A.title + '“ sind gelöscht.');
  },
  advDel: (t, a) => {
    if (S.advDel !== a) {
      S.advDel = a;
      render();
      return;
    }
    S.advDel = null;
    const d = advDb();
    d.list = d.list.filter((x) => x.id !== a);
    delete d.st[a];
    if (d.last === a) d.last = '';
    advSave(d);
    SRCH_IDX = null;
    render();
  }
});
function advGlowGift() {
  setTimeout(() => {
    const b = $('[data-act="gift"]');
    if (b) {
      b.scrollIntoView({ block: 'center', behavior: 'smooth' });
      b.classList.add('glowbtn');
      setTimeout(() => b.classList.remove('glowbtn'), 2400);
    }
  }, 80);
}
