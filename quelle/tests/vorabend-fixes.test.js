/* Vorgezogen vor dem ersten Spielabend (PO 8.12.): R4-13 zweiter Todesrettungswurf, R4-14 «Schwächen» stapelt,
   R4-09 ↶ für Monsterschaden, R1-02 Bardische Inspiration an Mitspieler, R3-01 Abfangen beim Geschützten,
   R4-06 halboffene Verbindung. Aufruf: node tests/vorabend-fixes.test.js (braucht index.html und app/Heldenbuch.html) */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.env.FC_TEST_HTML || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  let pass = 0,
    fail = 0;
  const errors = [];
  const t = async (p, name, fn, arg) => {
    try {
      const x = await p.evaluate(fn, arg);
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
    window.mk = (o = {}) => {
      const h = normChar(newChar(o));
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.rules = {};
      S.view = 'sheet';
      S.camp = '';
      UID = null;
      S.table = {};
      S.combat = null;
      S.dp = S.sa = S.orb = S.applyPend = S.hitPend = S.npcDmgLast = S.bInsp = null;
      S.hitQ = [];
      S.undo = [];
      S.redo = [];
      S.modal = null;
      $('#modal').hidden = true;
      orbPrompt('');
      h.play.hp = derive(h, S.hb).hpMax;
      turnReset(h);
      return h;
    };
    window.camp = (h) => {
      UID = 'me';
      S.camp = 'test';
      S.table = { me: { char: h.name }, u2: { char: 'Kerr' } };
      S.combat = {
        id: 'f1',
        active: true,
        turn: 'p:me',
        round: 1,
        npcs: [{ id: 'n', name: 'Ghul', hp: 22, hpMax: 22, v: 2 }],
        effects: []
      };
      S.tgt = 'n:n';
    };
    window.withConfirm = (ans, fn) => {
      const o = window.confirm;
      const asked = [];
      window.confirm = (m) => {
        asked.push(String(m));
        return ans;
      };
      try {
        return { r: fn(), asked };
      } finally {
        window.confirm = o;
      }
    };
  });

  /* ---- R4-13: zweiter Todesrettungswurf im selben Zug ---- */
  await t(p, 'R4-13: erster Todesrettungswurf im Kampf ohne Rückfrage, zweiter fragt nach', () => {
    const h = mk();
    h.play.localFight = true;
    h.play.hp = 0;
    h.play.ds = [0, 0];
    const a = withConfirm(false, () => XA_run('deathRoll'));
    function XA_run(act) {
      const el = document.createElement('button');
      el.dataset.act = act;
      document.body.appendChild(el);
      el.click();
      el.remove();
    }
    const n1 = h.play.ds[0] + h.play.ds[1] + (h.play.stable ? 3 : 0) + (h.play.hp > 0 ? 9 : 0);
    if (h.play.hp > 0) return a.asked.length === 0; /* natürliche 20: wieder auf den Beinen */
    const b2 = withConfirm(false, () => XA_run('deathRoll'));
    const n2 = h.play.ds[0] + h.play.ds[1] + (h.play.stable ? 3 : 0) + (h.play.hp > 0 ? 9 : 0);
    return (
      (a.asked.length === 0 && n1 > 0 && b2.asked.some((m) => /Zweiter Todesrettungswurf/.test(m)) && n2 === n1) || {
        a,
        b2,
        n1,
        n2
      }
    );
  });
  await t(p, 'R4-13: mit «Trotzdem» zählt der zweite Wurf, neuer Zug erlaubt wieder einen', () => {
    const h = mk();
    h.play.localFight = true;
    h.play.hp = 0;
    h.play.ds = [0, 0];
    turnSt(h).ds = true;
    const before = h.play.ds[0] + h.play.ds[1];
    const tap = () => {
      const el = document.createElement('button');
      el.dataset.act = 'deathRoll';
      document.body.appendChild(el);
      el.click();
      el.remove();
    };
    const y = withConfirm(true, tap);
    const mid = h.play.ds[0] + h.play.ds[1] + (h.play.stable ? 3 : 0) + (h.play.hp > 0 ? 9 : 0);
    turnReset(h);
    if (h.play.hp > 0) return true; /* natürliche 20: wieder auf den Beinen, kein weiterer Wurf nötig */
    const z = withConfirm(false, tap);
    return (y.asked.length === 1 && mid > before && z.asked.length === 0) || { y, z, before, mid };
  });
  await t(p, 'R4-13: ausserhalb des Kampfs keine Rückfrage', () => {
    const h = mk();
    h.play.hp = 0;
    h.play.ds = [0, 0];
    turnSt(h).ds = true;
    const tap = () => {
      const el = document.createElement('button');
      el.dataset.act = 'deathRoll';
      document.body.appendChild(el);
      el.click();
      el.remove();
    };
    return withConfirm(false, tap).asked.length === 0;
  });

  /* ---- R4-14: «Schwächen» stapelt nicht ---- */
  await t(p, 'R4-14: dieselbe Meisterschaft auf dasselbe Ziel nur einmal eingetragen', () => {
    const h = mk();
    camp(h);
    const o = window.effSave;
    window.effSave = (x) => {
      S.combat = Object.assign({}, S.combat, { effects: x.effects });
    };
    try {
      for (let i = 0; i < 5; i++) mastEff(h, 'Geschwächt (Nachteil auf nächsten Angriff)', 'n:n');
      mastEff(h, 'Verlangsamt', 'n:n');
      const e = S.combat.effects;
      return (e.filter((x) => /Geschwächt/.test(x.name)).length === 1 && e.length === 2) || e;
    } finally {
      window.effSave = o;
    }
  });

  /* ---- R4-09: ↶ nimmt Monsterschaden zurück ---- */
  await p.evaluate(() => {
    window.mockSave = () => {
      const old = saveCombat;
      saveCombat = async (c) => {
        S.combat = c;
      };
      return () => {
        saveCombat = old;
      };
    };
  });
  await t(p, 'R4-09: ↶ nach Monsterschaden fragt und gibt die TP zurück', () => {
    const h = mk();
    camp(h);
    const u = mockSave();
    try {
      S.undo = [{ id: h.id, snap: undoSnap(h), label: 'Schaden gewürfelt', t: Date.now() - 50 }];
      applyPrompt('n:n', 8, 'Langschwert');
      XA.applyDmg(null, '1');
      const hit = S.combat.npcs[0].hp;
      const r = withConfirm(true, () => undoDo());
      return (
        (hit === 14 &&
          S.combat.npcs[0].hp === 22 &&
          r.asked.some((m) => /Ghul hat durch dich 8 TP verloren/.test(m)) &&
          !S.npcDmgLast) || { hit, now: S.combat.npcs[0].hp, asked: r.asked }
      );
    } finally {
      u();
    }
  });
  await t(p, 'R4-09: «Nur meinen Stand» lässt den Monsterschaden stehen', () => {
    const h = mk();
    camp(h);
    const u = mockSave();
    try {
      S.undo = [{ id: h.id, snap: undoSnap(h), label: 'Schaden gewürfelt', t: Date.now() - 50 }];
      applyPrompt('n:n', 30, 'Langschwert');
      XA.applyDmg(null, '1');
      const r = withConfirm(false, () => undoDo());
      return (S.combat.npcs[0].hp === 0 && r.asked.length === 1 && !S.npcDmgLast) || S.combat.npcs[0];
    } finally {
      u();
    }
  });
  await t(p, 'R4-09: Rücknahme bucht genau den abgezogenen Rest (Ghul bei 3 TP, 8 Schaden → +3)', () => {
    const h = mk();
    camp(h);
    S.combat.npcs[0].hp = 3;
    const u = mockSave();
    try {
      S.undo = [{ id: h.id, snap: undoSnap(h), label: 'Schaden gewürfelt', t: Date.now() - 50 }];
      applyPrompt('n:n', 8, 'Langschwert');
      XA.applyDmg(null, '1');
      withConfirm(true, () => undoDo());
      return S.combat.npcs[0].hp === 3 || S.combat.npcs[0];
    } finally {
      u();
    }
  });
  await t(p, 'R4-09: ein späterer eigener Schritt wird ohne Rückfrage zurückgenommen', () => {
    const h = mk();
    camp(h);
    const u = mockSave();
    try {
      applyPrompt('n:n', 8, 'Langschwert');
      XA.applyDmg(null, '1');
      S.undo = [{ id: h.id, snap: undoSnap(h), label: 'Zugleiste', t: Date.now() + 1000 }];
      const r = withConfirm(true, () => undoDo());
      return (r.asked.length === 0 && S.combat.npcs[0].hp === 14) || { asked: r.asked, hp: S.combat.npcs[0].hp };
    } finally {
      u();
    }
  });

  /* ---- R1-02: Bardische Inspiration ---- */
  await t(p, 'R1-02: Barde wählt am Tisch den Empfänger, geteilter Eintrag nennt ihn', () => {
    const h = mk({ cls: 'brd', level: 1 });
    camp(h);
    S.combat = null;
    turnRun(h, 'f:binsp');
    const btn = document.querySelector('#prompt [data-act="bInspTo"][data-arg="u:u2"]');
    if (!btn) return document.querySelector('#prompt')?.innerHTML || 'kein Dialog';
    btn.click();
    const e = S.log[0];
    return (
      (e.share && /^Inspiration für Kerr · W6 – /.test(e.detail) && e.label === 'Bardische Inspiration → Kerr') || e
    );
  });
  await t(p, 'R1-02: Empfänger erhält den Würfel und kann ihn nach einem misslungenen Wurf addieren', () => {
    const h = mk({ name: 'Kerr' });
    camp(h);
    S.combat = null;
    inspIncoming(
      { char: 'Pip' },
      { label: 'Bardische Inspiration → Kerr', total: 'W6', detail: 'Inspiration für Kerr · W6 – nach …', t: Date.now() }
    );
    const got = h.play.binsp && h.play.binsp.d === 6 && h.play.binsp.by === 'Pip';
    const opt = boostOpts(derive(h, S.hb), 'check').find((x) => x.k === 'binsp');
    inspIncoming({ char: 'Pip' }, { label: 'x', total: 'W6', detail: 'Inspiration für Jemand · W6 – …', t: Date.now() + 1 });
    return (got && opt && opt.expr === '1W6' && h.play.binsp.by === 'Pip') || { binsp: h.play.binsp, opt };
  });
  await t(p, 'R1-02: Einsetzen verbraucht den Würfel', () => {
    const h = mk({ name: 'Kerr' });
    h.play.binsp = { d: 8, by: 'Pip', t: Date.now(), until: Date.now() + 3600e3 };
    const r = d20(2, 'Probe', { kind: 'check' });
    const roll = S.lastRoll;
    const res = withConfirm(true, () => applyBoost(h, 'binsp', 'roll', roll.token, roll.boostRev));
    return (res.r === true && !h.play.binsp && roll.total > r) || { res, binsp: h.play.binsp, r, total: roll.total };
  });

  /* ---- R3-01: Abfangen beim Geschützten ---- */
  await t(p, 'R3-01: offene Schadensabfrage wird um den abgefangenen Betrag verringert', () => {
    const h = mk({ name: 'Kerr' });
    camp(h);
    hitPrompt({ by: 'Ghul', amount: 8, cid: h.id, to: 'me', t: Date.now() });
    interceptIncoming(
      { char: 'Gorm' },
      { label: 'Abfangen', total: 6, detail: 'Abfangen für Kerr · 6 verhindert · 1W6[4]+2 …', t: Date.now() }
    );
    const txt = document.querySelector('#prompt')?.innerText || '';
    return (S.hitPend && S.hitPend.amount === 2 && /Voll \(2\)/.test(txt) && /Gorm fängt 6 ab/.test(txt)) || txt;
  });
  await t(p, 'R3-01: Bollwerk mit gewähltem Mitspieler schreibt «Abfangen für <Name>»', () => {
    const h = mk({ cls: 'hxguard', level: 2, base: { str: 14, dex: 10, con: 14, int: 10, wis: 10, cha: 8 } });
    camp(h);
    S.combat = null;
    const o = window.confirm;
    window.confirm = () => true;
    try {
      turnRun(h, 'f:hx_intercept');
      const sel = document.getElementById('hxGuardTo');
      if (!sel) return 'keine Auswahl';
      sel.value = 'u:u2';
      $('#hxGuardN').value = '8';
      XA.hxGuardGo($('#prompt [data-act=hxGuardGo][data-arg=ok]'), 'ok');
      const e = S.log.find((x) => x.label === 'Abfangen');
      return (e && /^Abfangen für Kerr · \d+ verhindert · /.test(e.detail) && !/SL trägt Fremd-TP ein/.test(e.detail)) || e;
    } finally {
      window.confirm = o;
    }
  });
  await p.close();

  /* ---- R4-06: halboffene Verbindung (App-Fassung mit Online-Tisch) ---- */
  const pa = await b.newPage();
  pa.on('pageerror', (e) => errors.push('app: ' + e.message));
  await pa.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pa.goto('file://' + path.resolve(__dirname, '..', 'app', 'Heldenbuch.html'));
  await pa.waitForFunction(() => typeof HBNET === 'object' && !!document.querySelector('#view *'), null, {
    timeout: 20000
  });
  /* Seit Grosstest 8.12. (R3-01) plant drop() selbst einen neuen Verbindungsversuch. In diesen Tests würde der echte
     Aufbau den nachgebauten Socket ersetzen – darum hier ohne echten Verbindungsaufbau (Erwartungen unverändert). */
  await pa.evaluate(() => {
    window.__open = HBNET.open;
    HBNET.open = () => {};
  });
  const fake = () =>
    pa.evaluate(() => {
      window.__ws = { readyState: 1, sent: 0, closed: 0, send() { this.sent++; }, close() { this.closed++; } };
      HBNET.want = true;
      HBNET.ws = __ws;
      HBNET.handle(0x20, new Uint8Array([0, 0]));
      return HBNET.state;
    });
  await t(pa, 'R4-06: ohne Antwort vom Server wird die Verbindung nach spätestens ~22 s geschlossen', async () => {
    window.__ws = { readyState: 1, sent: 0, closed: 0, send() { this.sent++; }, close() { this.closed++; } };
    HBNET.want = true;
    HBNET.ws = __ws;
    HBNET.handle(0x20, new Uint8Array([0, 0]));
    HBNET.seen = Date.now() - 21000;
    await new Promise((r) => setTimeout(r, 10600));
    const res = { closed: __ws.closed, sent: __ws.sent };
    clearInterval(HBNET.ping);
    return res.closed === 1 || res;
  });
  await t(pa, 'R4-06: mit Antworten bleibt sie offen', async () => {
    window.__ws = { readyState: 1, sent: 0, closed: 0, send() { this.sent++; HBNET.seen = Date.now(); }, close() { this.closed++; } };
    HBNET.ws = __ws;
    HBNET.handle(0x20, new Uint8Array([0, 0]));
    await new Promise((r) => setTimeout(r, 10600));
    const res = { closed: __ws.closed, sent: __ws.sent };
    clearInterval(HBNET.ping);
    return (res.closed === 0 && res.sent >= 1) || res;
  });
  await fake();
  await t(pa, 'R4-06: App wieder sichtbar → Ping, ohne Antwort in 5 s neu verbinden', async () => {
    clearInterval(HBNET.ping);
    __ws.sent = 0;
    HBNET.seen = Date.now() - 1000; /* letztes Lebenszeichen vor dem Aufwachen, nicht in derselben Millisekunde wie der Ping */
    HBNET.kick();
    const sent = __ws.sent;
    await new Promise((r) => setTimeout(r, 5400));
    return (sent === 1 && __ws.closed === 1) || { sent, closed: __ws.closed };
  });
  await pa.evaluate(() => {
    clearInterval(HBNET.ping);
    clearTimeout(HBNET.probeT);
    clearTimeout(HBNET.rt);
    HBNET.open = window.__open;
    HBNET.ws = null;
    HBNET.want = false;
    HBNET.state = 'offline';
  });
  await pa.close();

  if (errors.length) {
    fail++;
    console.log('✘ Browserfehler: ' + errors.join(' | '));
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
