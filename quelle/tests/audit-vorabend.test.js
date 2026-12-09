/* Audit 9.12. (vor dem Spielabend, PO «ja» zu allen empfohlenen Punkten): B-01 SL übernehmen nur nach Rückfrage,
   C-03 Tippen schickt das Spielerdokument nicht nach jeder Pause, C-02 «Alles sichern» trotz beschädigtem TP-Journal,
   C-04 SL sendet den Kampfstand nach einem Funkloch neu, B-03 Raumcode aus Link/Einladung, A-02 Doppel-Warnung nur bei
   Wahl, A-03/A-04/A-05 Hintergrundbonus und Attribute, B-07 «Losspielen» als Hauptknopf, D-04 Urwissen aus der
   Barbarenliste. Aufruf: node tests/audit-vorabend.test.js (braucht index.html) */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  let pass = 0,
    fail = 0;
  const errors = [];
  const t = async (p, name, fn) => {
    try {
      const x = await p.evaluate(fn);
      if (x !== true) throw Error(JSON.stringify(x));
      pass++;
      console.log('✔ ' + name);
    } catch (e) {
      fail++;
      console.log('✘ ' + name + ': ' + e.message);
    }
  };
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => r.abort());
  await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => {
    window.mk = (o) => {
      const h = normChar(newChar(Object.assign({ cls: 'fig', level: 3 }, o || {})));
      h.name = 'Kerr';
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'sheet';
      UID = 'me';
      S.camp = '';
      S.meta = { dm: null, mercy: {} };
      S.table = {};
      S.combat = null;
      return h;
    };
    /* Klick über den echten Handler (XA-Aktionen mit ch/arg aus dem Knopf) */
    window.tap = (act, arg, extra) => {
      const el = document.createElement('button');
      el.dataset.act = act;
      if (arg !== undefined) el.dataset.arg = arg;
      Object.assign(el.dataset, extra || {});
      document.body.appendChild(el);
      el.click();
      el.remove();
    };
  });

  await t(p, 'B-01: «übernehmen» fragt nach; Nein lässt die Spielleitung, wie sie ist', () => {
    mk();
    S.camp = 'raum';
    S.meta = { dm: 'sl', mercy: {} };
    S.table = { sl: { char: 'Ada', pl: 'Manu' } };
    const o = window.confirm;
    let q = '';
    window.confirm = (m) => ((q = m), false);
    try {
      tap('dmTake');
    } finally {
      window.confirm = o;
    }
    return (S.meta.dm === 'sl' && /^Manu leitet die Runde\. Wirklich selbst übernehmen\?/.test(q)) || { dm: S.meta.dm, q };
  });
  await t(p, 'B-01: Ja übernimmt; ohne bisherige SL keine Rückfrage', () => {
    mk();
    S.camp = 'raum';
    S.meta = { dm: 'sl', mercy: {} };
    S.table = { sl: { char: 'Ada' } };
    const o = window.confirm;
    let n = 0;
    window.confirm = () => (n++, true);
    try {
      tap('dmTake');
      const a = S.meta.dm;
      S.meta = { dm: null, mercy: {} };
      tap('dmTake');
      return (a === 'me' && S.meta.dm === 'me' && n === 1) || { a, b: S.meta.dm, n };
    } finally {
      window.confirm = o;
    }
  });

  await t(p, 'C-03: Tippen in der Vorgeschichte sendet erst nach Ruhe oder beim Verlassen des Felds', async () => {
    const h = mk();
    let writes = 0;
    const db0 = DB;
    DB = { collection: () => ({ doc: () => ({ set: async () => void writes++ }) }) };
    try {
      S.camp = 'raum';
      S.mg = 'notiz';
      render();
      const ta = document.querySelector('[data-bind="story.text"]');
      for (const ch of 'Einst') {
        ta.value += ch;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 300));
      }
      const typing = writes;
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 450));
      return (typing === 0 && writes === 1 && h.story.text === 'Einst') || { typing, writes, text: h.story.text };
    } finally {
      clearTimeout(meTimer);
      DB = db0;
      S.camp = '';
    }
  });

  await t(p, 'C-02: beschädigter TP-Journal-Eintrag – Helden werden trotzdem gesichert', async () => {
    const h = mk();
    localStorage.setItem('hb_hp_tx_v1:camp/raum/hp/k1/ops:abc', '{kaputt');
    const saved = [],
      c0 = window.claude;
    window.claude = { use: async () => ({ save: async (o) => void saved.push(o) }) };
    try {
      await doExport([h], 'test.json', true);
    } finally {
      window.claude = c0;
      localStorage.removeItem('hb_hp_tx_v1:camp/raum/hp/k1/ops:abc');
    }
    const f = saved.find((x) => x.filename === 'test.json');
    if (!f) return { saved: saved.map((x) => x.filename) };
    const d = JSON.parse(f.data);
    let plan = null;
    try {
      plan = importPlan(f.data);
    } catch (e) {
      plan = e.message;
    }
    return (
      (d.chars.length === 1 && d.chars[0].name === 'Kerr' && !('hpJournal' in d.extra) && plan && plan.chars && plan.chars.length === 1) || {
        n: d.chars.length,
        keys: Object.keys(d.extra),
        plan
      }
    );
  });
  await t(p, 'C-02: unbeschädigt bleibt die Sicherung vollständig', async () => {
    const h = mk();
    const saved = [],
      c0 = window.claude;
    window.claude = { use: async () => ({ save: async (o) => void saved.push(o) }) };
    try {
      await doExport([h], 'test.json', true);
    } finally {
      window.claude = c0;
    }
    const d = JSON.parse(saved[0].data);
    return (saved.length === 1 && Array.isArray(d.extra.hpJournal)) || { n: saved.length, keys: Object.keys(d.extra) };
  });

  await t(p, 'C-04: SL sendet den laufenden Kampf nach dem Wiederverbinden neu, Spieler nicht', () => {
    mk();
    const sets = [],
      db0 = DB;
    DB = { doc: (path) => ({ set: async (v) => void sets.push([path, v.round]) }) };
    try {
      S.camp = 'raum';
      S.meta = { dm: 'me', mercy: {} };
      S.combatPend = null;
      S.combat = { id: 'f1', active: true, round: 3, turn: 'p:me', w: 'me', npcs: [], hits: [] };
      combatRepublish();
      const sl = sets.length;
      S.meta = { dm: 'sl', mercy: {} };
      combatRepublish();
      return (sl === 1 && sets.length === 1 && sets[0][0] === 'camp/raum/state/combat' && sets[0][1] === 3) || { sl, sets };
    } finally {
      DB = db0;
      S.combat = null;
      S.camp = '';
    }
  });

  await t(p, 'B-03: Raumcode aus Link, ganzer Einladung oder reinem Code', () => {
    const inv =
      'Komm an unseren Tisch in Fablecrown! ⚔\nhttps://x.github.io/heldenbuch/#raum=runde-ab3k&srv=emqx\nRaumcode: runde-ab3k\nÖffne Fablecrown …';
    const a = campSlug(campCodeFrom(inv)),
      b = campSlug(campCodeFrom('https://x/#raum=drachen-x7%2Dq')),
      c = campSlug(campCodeFrom('Raumcode: Schatten-9')),
      d = campSlug(campCodeFrom('schatten-von-valdris'));
    return (a === 'runde-ab3k' && b === 'drachen-x7-q' && c === 'schatten-9' && d === 'schatten-von-valdris') || [a, b, c, d];
  });

  await t(p, 'A-02: zwei feste Quellen (Hintergrund + Himmelskunde) ohne «eine andere wählen»', () => {
    const h = mk({ cls: 'brd', level: 3 });
    h.sub = 'stars';
    h.bg = 'sage';
    const c = derive(h, S.hb);
    return !c.warn.some((w) => /doppelt/.test(w)) || c.warn;
  });
  await t(p, 'A-02: selbst gewählte Klassenfertigkeit doppelt zum Hintergrund warnt weiterhin', () => {
    const h = mk({ cls: 'brd', level: 3 });
    h.bg = 'sage';
    h.classSkills = ['his', 'ath', 'prf'];
    const c = derive(h, S.hb);
    return c.warn.some((w) => /Fertigkeit «.+» doppelt/.test(w)) || c.warn;
  });

  await t(p, 'A-03: Wechsel auf «+2 und +1» belegt nach der Klasse vor', () => {
    const h = mk({ cls: 'wiz', level: 1 });
    h.bg = 'sage';
    h.bgMode = '111';
    h.bgPlus = { con: 1, int: 1, wis: 1 };
    tap('bgMode', '21');
    return (h.bgPlus.int === 2 && Object.values(h.bgPlus).filter((v) => +v).length === 2) || h.bgPlus;
  });
  await t(p, 'A-04: eigener Hintergrund mit nur einem Attribut gibt keine kaputte Vorbelegung', () => {
    const h = mk();
    h.bgMode = '21';
    const o = window.bgOf;
    window.bgOf = () => ({ name: 'Eigen', abil: ['str'] });
    try {
      const x = bgAutoPlus(h, 'fig'),
        y = (window.bgOf = () => ({ abil: ['str', 'foo', 'con'] }), bgAutoPlus(h, 'fig'));
      return (JSON.stringify(x) === '{}' && !('undefined' in y) && !('foo' in y) && y.str === 2 && y.con === 1) || { x, y };
    } finally {
      window.bgOf = o;
    }
  });
  await t(p, 'A-05: Punktekauf mit zufällig gleichen Werten springt beim Klassenwechsel nicht', () => {
    const h = mk({ cls: 'fig', level: 1 });
    h.method = 'pointbuy';
    h.base = abilAuto(Object.assign({}, h, { method: 'standard' }), 'fig');
    const before = JSON.stringify(h.base);
    tap('setCls', 'wiz');
    const keep = JSON.stringify(h.base) === before;
    const g = mk({ cls: 'fig', level: 1 });
    g.method = 'standard';
    g.base = abilAuto(g, 'fig');
    tap('setCls', 'wiz');
    return (keep && g.base.int === 15) || { keep, g: g.base };
  });

  await t(p, 'B-07: Abschluss im Heldenbau – Hauptknopf «Losspielen», Sichern als Zweitknopf', () => {
    mk();
    S.view = 'build';
    S.step = STEPS.length - 1;
    render();
    const bs = [...document.querySelectorAll('.finish .chips .btn')];
    return (
      (bs[0] && bs[0].dataset.act === 'view' && /Losspielen/.test(bs[0].textContent) && !bs[0].classList.contains('ghost') && bs[1] && bs[1].dataset.act === 'exportOne' && bs[1].classList.contains('ghost')) ||
      bs.map((x) => x.className + ':' + x.textContent)
    );
  });

  await t(p, 'D-04: Urwissen ausserhalb der Barbarenliste meldet sich, aus der Liste nicht', () => {
    const h = mk({ cls: 'bar', level: 3 });
    const n = derive(h, S.hb).extraN,
      fill = ['arc', 'his', 'rel', 'inv'].slice(0, n - 1);
    h.extraSkills = ['dec'].concat(fill);
    const bad = derive(h, S.hb).warn.some((w) => /^Urwissen:/.test(w));
    h.extraSkills = ['ath'].concat(fill);
    const ok = !derive(h, S.hb).warn.some((w) => /^Urwissen:/.test(w));
    return (bad && ok) || { bad, ok };
  });
  await t(p, 'D-04: letzter freier Platz bietet nur die Barbarenliste an', () => {
    const h = mk({ cls: 'bar', level: 3 });
    h.extraSkills = ['his', 'rel', 'inv'].slice(0, derive(h, S.hb).extraN - 1);
    S.view = 'build';
    S.step = 3;
    render();
    const chip = (s) => document.querySelector('[data-path="extraSkills"][data-val="' + s + '"]');
    const arc = chip('arc'),
      ath = chip('ath');
    return (!!arc && arc.disabled && !!ath && !ath.disabled) || { arc: arc && arc.disabled, ath: ath && ath.disabled };
  });

  await p.close();
  if (errors.length) {
    fail++;
    console.log('✘ Browserfehler: ' + errors.join(' | '));
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
