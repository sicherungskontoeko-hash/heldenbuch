/* Grosstest 8.12. (simulierte Spielabende auf 1.9.81): R3-01 Netz weg → sofort «offline», R2-01 Abfangen übersteht
   Neuladen, R2-03 ganz abgefangener Treffer ohne «0 Schaden»-Abfrage, R2-02 gleiche Heldennamen unterscheidbar,
   R4-06 offene Wahlen im Export. Aufruf: node tests/grosstest2-fixes.test.js (braucht index.html und app/Heldenbuch.html) */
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
    window.mk = () => {
      const h = normChar(newChar({ cls: 'fig', level: 3 }));
      h.name = 'Kerr';
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'sheet';
      S.hitPend = null;
      S.hitQ = [];
      S.hitSeen = {};
      UID = 'me';
      S.camp = 'raum';
      S.meta = { dm: 'sl' };
      S.table = { me: { char: 'Kerr' }, sl: { char: 'SL' } };
      S.combat = { id: 'f9', active: true, turn: 'p:me', round: 1, npcs: [], hits: [] };
      try {
        localStorage.removeItem('hb_hit_f9'); /* NT-86: Merker seit 25.12. je Gerät statt je Sitzung */
        sessionStorage.removeItem('hb_icpt_f9');
      } catch (e) {}
      orbPrompt('');
      render();
      return h;
    };
    window.reload = () => {
      S.hitPend = null;
      S.hitQ = [];
      S.hitSeen = {};
      orbPrompt('');
      S.combat.hits = S.combat.hits.map((x) => ({ by: x.by, amount: x.amount0, amount0: x.amount0, to: x.to, t: x.t }));
      hitCheck();
    };
    window.icpt = (n, rest) =>
      interceptIncoming(
        { char: 'Gorm' },
        {
          label: 'Abfangen',
          total: n,
          detail: 'Abfangen für Kerr · ' + n + ' verhindert · x · ' + n + ' Schaden verhindert; Verbündeter erleidet noch ' + rest + ' · …',
          t: Date.now() + Math.random(),
          to: 'me'
        }
      );
  });
  await t(p, 'R2-01: Abfangen-Reduktion gilt nach dem Neuladen weiter', () => {
    mk();
    S.combat.hits = [{ by: 'Bandit', amount: 7, amount0: 7, to: 'me', t: 501 }];
    hitCheck();
    icpt(3, 4);
    const before = S.hitPend && S.hitPend.amount;
    reload();
    const after = S.hitPend && S.hitPend.amount;
    return (before === 4 && after === 4 && /fängt 3 ab/.test(S.hitPend.by)) || { before, after };
  });
  await t(p, 'R2-03: ganz abgefangener Treffer schliesst die Abfrage, auch nach dem Neuladen', () => {
    mk();
    S.combat.hits = [{ by: 'Bandit', amount: 6, amount0: 6, to: 'me', t: 601 }];
    hitCheck();
    icpt(6, 0);
    const closed = !S.hitPend && !document.querySelector('#prompt [data-act="hitApply"]');
    reload();
    return (closed && !S.hitPend) || { closed, pend: S.hitPend };
  });
  await t(p, 'R2-03: ganz abgefangener zweiter Treffer wird übersprungen, der erste bleibt', () => {
    mk();
    S.combat.hits = [
      { by: 'Ghul', amount: 8, amount0: 8, to: 'me', t: 701 },
      { by: 'Bandit', amount: 3, amount0: 3, to: 'me', t: 702 }
    ];
    hitCheck();
    icpt(3, 0);
    const first = S.hitPend && S.hitPend.amount === 8;
    XA.hitApply(document.querySelector('#prompt [data-act="hitApply"][data-arg="0"]'), '0');
    return new Promise((r) => setTimeout(() => r((first && !S.hitPend && !S.hitQ.length) || { first, pend: S.hitPend, q: S.hitQ }), 400));
  });
  await t(p, 'R2-02: gleiche Heldennamen am Tisch werden im Zieldialog unterschieden', () => {
    mk();
    S.table = { me: { char: 'Pip' }, a1: { char: 'Kerr', pl: 'Anna' }, b2xyz: { char: 'Kerr' }, c3: { char: 'Sera' } };
    const a = tableCharLabel('a1', S.table.a1),
      b = tableCharLabel('b2xyz', S.table.b2xyz),
      c = tableCharLabel('c3', S.table.c3);
    return (a === 'Kerr (Anna)' && b === 'Kerr (Gerät 2xyz)' && c === 'Sera') || [a, b, c];
  });
  await t(p, 'R4-06: Export nennt offene Wahlen', () => {
    const h = mk();
    const c = derive(h, S.hb);
    const txt = storySheetText(h, c);
    return !c.warn.length || txt.includes('Noch offen im Bogen: ' + c.warn[0]) || { warn: c.warn, txt: txt.slice(0, 300) };
  });
  await t(p, 'R1-03/12: Export nennt Rüstung, Ausrüstungsliste, Geld und Meisterschaft', () => {
    const h = mk();
    h.armor = 'chainmail';
    h.shield = true;
    h.inv = [{ n: 'Rucksack', qty: 1 }, { n: 'Wurfspeer', qty: 4 }];
    h.coins = { gm: 15 };
    const c = derive(h, S.hb);
    const txt = storySheetText(h, c);
    const mast = c.attacks.some((a) => a.mastery) ? /Meisterschaft /.test(txt) : true;
    return (/Rüstung: Kettenpanzer \+ Schild/.test(txt) && /Ausrüstung: Rucksack, 4× Wurfspeer/.test(txt) && /Geld: 15 GM/.test(txt) && mast) || txt;
  });
  await t(p, 'R1-02: «Weiter ▸» ohne eigenen Helden (SL) wirft keinen Fehler', () => {
    mk();
    S.chars = {};
    S.cur = null;
    let err = null;
    const o = window.nextTurn;
    window.nextTurn = () => {};
    try {
      const el = document.createElement('button');
      el.dataset.act = 'turnEnd';
      document.body.appendChild(el);
      el.click();
      el.remove();
    } catch (e) {
      err = e.message;
    } finally {
      window.nextTurn = o;
    }
    return !err || err;
  });
  await t(p, 'R1-01: Tipp von einem Geschichte-Feld ins nächste – Fokus bleibt, kein Neuzeichnen dazwischen', async () => {
    const h = mk();
    S.view = 'sheet';
    S.mg = 'notiz';
    render();
    const a = document.querySelector('[data-bind="story.hooks.who"]'),
      b = document.querySelector('[data-bind="story.hooks.goal"]');
    a.focus();
    a.value = 'Schwester';
    a.dispatchEvent(new Event('input', { bubbles: true }));
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    a.dispatchEvent(new Event('change', { bubbles: true }));
    b.focus();
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    return (document.activeElement === b && b.isConnected && h.story.hooks.who === 'Schwester') || {
      active: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.bind,
      conn: b.isConnected
    };
  });
  await p.close();

  /* ---- R3-01: Netz weg (App-Fassung) ---- */
  const pa = await b.newPage();
  pa.on('pageerror', (e) => errors.push('app: ' + e.message));
  await pa.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pa.goto('file://' + path.resolve(__dirname, '..', 'app', 'Heldenbuch.html'));
  await pa.waitForFunction(() => typeof HBNET === 'object' && !!document.querySelector('#view *'), null, { timeout: 20000 });
  await t(pa, 'R3-01: hängender Socket (CLOSING) – App meldet sofort «offline» und plant neuen Versuch', () => {
    let opened = 0;
    const o = HBNET.open;
    HBNET.open = () => {
      opened++;
    };
    const ws = { readyState: 1, send() {}, close() { this.readyState = 2; /* kein onclose: Netz weg */ } };
    HBNET.want = true;
    HBNET.ws = ws;
    HBNET.retry = 0;
    HBNET.handle(0x20, new Uint8Array([0, 0]));
    const on = HBNET.state;
    window.dispatchEvent(new Event('offline'));
    const st = HBNET.state,
      gone = HBNET.ws === null;
    return new Promise((r) =>
      setTimeout(() => {
        HBNET.open = o;
        clearTimeout(HBNET.rt);
        HBNET.want = false;
        r((on === 'online' && st === 'offline' && gone && opened === 1) || { on, st, gone, opened });
      }, 1300)
    );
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
