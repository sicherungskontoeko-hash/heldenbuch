/* Nutzertest 24.12. am Tisch: NT-10 (↶ nach Konzentrationswechsel), NT-11 (Trefferfrage aus dem Gegnerfenster),
   NT-12 (Meisterschaft mit nachträglich gewähltem Ziel), NT-13 (Todesrettung erst im nächsten Zug), NT-14 (kurze Rast beendet
   kurze Wirkungen), NT-15 (Tatendrang über das Kästchen). Aufruf wie vor-spielabend.test.js */
const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const { Aedes } = require('aedes'),
  ws = require('websocket-stream');
const ROOT = process.env.FC_WWW || path.join(__dirname, '../app/www');
let pass = 0,
  fail = 0;
const T = (n, ok, got) => {
  ok ? pass++ : fail++;
  console.log((ok ? '✔ ' : '✘ ') + n + (ok ? '' : '  → ' + JSON.stringify(got)));
};
const until = async (p, fn, arg, ms = 8000) =>
  p
    .waitForFunction(fn, arg, { timeout: ms, polling: 100 })
    .then(() => true)
    .catch(() => false);
(async () => {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
  const web = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise((r) => web.listen(0, r));
  const url = 'http://localhost:' + web.address().port + '/';
  const br = await Aedes.createBroker(),
    bs = http.createServer();
  ws.createServer({ server: bs }, br.handle);
  await new Promise((r) => bs.listen(0, r));
  const b = await chromium.launch(),
    errs = [];
  const open = async (name) => {
    const ctx = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block'
    });
    await ctx.addInitScript(
      ([n, u]) => {
        localStorage.setItem('hb_player', n);
        localStorage.setItem('hb_dice_fx', 'aus');
        localStorage.setItem('hb_server', 'custom');
        localStorage.setItem('hb_server_url', u);
      },
      [name, 'ws://localhost:' + bs.address().port]
    );
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => d.accept());
    await p.goto(url);
    await until(p, () => typeof S === 'object' && !!document.querySelector('#view *'), null, 30000);
    return p;
  };
  const yes = async (p) => {
    const y = p.locator('#ynDlg button:visible');
    if (await y.count()) await y.filter({ hasText: /^(Ja|OK)/ }).first().click();
  };
  const hero = (p, o, base) =>
    p.evaluate(
      ([o, base]) => {
        const ch = normChar(newChar(o));
        Object.assign(ch, { building: false, hpMode: 'avg' });
        if (base) ch.base = base;
        ch.bgPlus = {};
        S.chars = { [ch.id]: ch };
        S.cur = ch.id;
        ch.play.hp = derive(ch, S.hb).hpMax;
        S.view = 'sheet';
        commit();
        render();
      },
      [o, base]
    );
  try {
    const sl = await open('SL'),
      pl = await open('Kaya');
    await hero(
      pl,
      { name: 'Kaya', cls: 'fig', level: 5, species: 'human', bg: 'soldier', weapons: [{ w: 'longsword', mastery: true }], armor: 'chain' },
      { str: 16, dex: 12, con: 14, int: 10, wis: 14, cha: 10 }
    );
    await pl.evaluate(() => {
      const ch = cur();
      ch.multi = [{ cls: 'cle', level: 5 }];
      ch.spells = ['bless', 'spirit-guardians'];
      ch.play.hp = 40;
      commit();
    });
    await sl.evaluate(() => {
      S.view = 'camp';
      render();
    });
    await sl.locator('[data-act=roomNew]').click();
    await until(sl, () => S.camp && isDM());
    await pl.evaluate((c) => joinCamp(c), await sl.evaluate(() => S.camp));
    T('Tisch steht', await until(sl, () => Object.values(S.table).some((x) => x.char === 'Kaya'), null, 20000));
    await sl.evaluate(() => {
      saveCombat({ id: 'k' + Date.now(), active: true, round: 1, turn: null, npcs: [], rev: 1, t: Date.now() });
      const mid = Object.keys(BESTIARY).find((k) => BESTIARY[k][7]?.length && /W/.test(BESTIARY[k][7][0][2]));
      encInsert([{ mid, n: 3 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false });
    });
    await until(pl, () => S.combat && S.combat.npcs.length === 3);
    const me = await pl.evaluate(() => {
      S.myInit = { cid: S.combat.id, v: 25 };
      S.pub = 1;
      queueMe();
      return 'p:' + UID;
    });
    await until(sl, (m) => order().some((x) => x.key === m), me);
    const myTurn = async () => {
      await sl.evaluate((m) => saveCombat({ ...S.combat, turn: m, t: Date.now() }), me);
      await until(pl, (m) => S.combat && S.combat.turn === m, me);
      await pl.evaluate(() => {
        $('#modal').hidden = true;
        S.modal = null;
        S.initAsk = null;
        S.tgt = '';
        orbPrompt('');
        S.view = 'sheet';
        render();
      });
      await pl.waitForTimeout(150);
    };
    await myTurn();

    /* NT-10: Segnen läuft, Geisterwächter löst es ab, ↶ */
    const conc = () =>
      pl.evaluate(() => [
        cur().play.conc?.id || '',
        (S.combat.effects || [])
          .filter((e) => e.conc)
          .map((e) => e.spell)
          .join()
      ]);
    const wirke = (id, slot) =>
      pl.evaluate(
        ([id, slot]) => {
          turnReset(cur());
          undoBefore('cast');
          castSpell(cur(), id, slot);
          orbPrompt('');
        },
        [id, slot]
      );
    await wirke('bless', 1);
    await pl.waitForTimeout(150);
    const c1 = await conc();
    await wirke('spirit-guardians', 3);
    await pl.waitForTimeout(150);
    const c2 = await conc();
    await pl.evaluate(() => undoDo());
    await pl.waitForTimeout(400);
    const c3 = await conc();
    await pl.evaluate(() => redoDo());
    await pl.waitForTimeout(400);
    const c4 = await conc();
    T(
      'NT-10 ↶ bringt die vorherige Konzentration zurück, ↷ die neue',
      JSON.stringify([c1, c2, c3, c4]) ===
        '[["bless","bless"],["spirit-guardians","spirit-guardians"],["bless","bless"],["spirit-guardians","spirit-guardians"]]',
      [c1, c2, c3, c4]
    );
    await pl.evaluate(() => undoDo());
    T(
      'NT-10 die SL sieht denselben Stand',
      await until(
        sl,
        () =>
          (S.combat.effects || [])
            .filter((e) => e.conc)
            .map((e) => e.spell)
            .join() === 'bless'
      ),
      await sl.evaluate(() => S.combat.effects)
    );
    await pl.evaluate(() => {
      undoBefore('endConc');
      endConc(cur().play);
      commit();
    });
    await pl.waitForTimeout(150);

    /* NT-12: Langschwert ohne Ziel, erst nach dem Treffer gewählt */
    const mast = await pl.evaluate(() => {
      S.tgt = '';
      turnReset(cur(), true);
      const i = derive(cur(), S.hb).attacks.findIndex((a) => a.mastery === 'sap');
      if (i < 0) return 'keine Meisterschaft';
      weaponAttack(cur(), i);
      S.dp.fumble = false;
      dmgRoll(cur());
      return !!S.tgtAsk;
    });
    if (mast === true) await pl.locator('[data-act=tgtAsk]').first().click();
    T(
      'NT-12 Schwächen landet beim nachträglich gewählten Ziel',
      mast === true && (await until(sl, () => (S.combat.effects || []).some((e) => /^Geschwächt/.test(e.name)))),
      [mast, await pl.evaluate(() => S.combat.effects)]
    );
    await pl.evaluate(() => orbPrompt(''));

    /* die Schadensanfrage dazu bei der SL abschliessen, sonst verdeckt sie je nach Reihenfolge die späteren */
    await until(sl, () => (S.dmgQ || []).length > 0);
    await sl.evaluate(() => {
      S.dmgQ = [];
      S.dmgPend = null;
      orbPrompt('');
    });

    /* NT-15: Tatendrang über das Kästchen bei den Ressourcen */
    const surge = await pl.evaluate(() => {
      S.dp = null;
      cur().play.res.as = 0;
      turnReset(cur(), true);
      turnSt(cur()).a = 1;
      S.tab = 'feat';
      render();
      const b = [...document.querySelectorAll('[data-act="pip"][data-path="res.as"]')][0];
      if (!b) return 'kein Kästchen';
      b.click();
      return [turnSt(cur()).aMax, cur().play.res.as];
    });
    T('NT-15 Tatendrang über das Kästchen gibt die Aktion', JSON.stringify(surge) === '[2,1]', surge);

    /* NT-13: im eigenen Zug auf 0 TP gefallen */
    const down = await pl.evaluate(() => {
      const ch = cur();
      ch.play.hp = 20;
      turnMark(ch);
      ch.play.hp = 0;
      const a = downAtTurnStart(ch);
      turnMark(ch);
      const b = downAtTurnStart(ch);
      ch.play.hp = 40;
      return [a, b];
    });
    T('NT-13 Todesrettungswurf erst ab dem nächsten Zugbeginn', JSON.stringify(down) === '[false,true]', down);

    /* NT-16: Gegner ohne Werte als gewähltes Ziel; NT-17: Anfrage bleibt offen, solange nicht gespeichert werden kann */
    await sl.evaluate(() =>
      saveCombat({
        ...S.combat,
        npcs: S.combat.npcs.concat([{ id: 'owerte', name: 'Schatten', v: 2, dex: 0 }]),
        t: Date.now()
      })
    );
    await until(pl, () => S.combat.npcs.some((x) => x.id === 'owerte'));
    await pl.evaluate(() => {
      S.tgt = 'n:owerte';
      orbPrompt('');
      turnReset(cur(), true);
      cur().spells = ['hold-person'];
      castSpell(cur(), 'hold-person', 2);
    });
    const knopf = await until(pl, () => !!document.querySelector('#prompt [data-act=scRes][data-arg=sl]'));
    if (knopf) await pl.locator('#prompt [data-act=scRes][data-arg=sl]').click();
    T(
      'NT-16 Zustand auf «Gegner ohne Werte» kommt bei der SL an',
      await until(sl, () => !!document.querySelector('#prompt [data-act=dmgReq][data-arg=cfail]')),
      [knopf, await pl.evaluate(() => $('#prompt').innerText)]
    );
    const nt17 = await sl.evaluate(() => {
      const sc = saveCombat,
        vor = (S.dmgQ || []).length;
      saveCombat = () => {};
      document.querySelector('#prompt [data-act=dmgReq][data-arg=cfail]').click();
      const offen = vor - (S.dmgQ || []).length;
      saveCombat = sc;
      dmgReqFlush();
      return offen;
    });
    const wieder = await until(sl, () => !!document.querySelector('#prompt [data-act=dmgReq][data-arg=cfail]'));
    if (wieder) await sl.locator('#prompt [data-act=dmgReq][data-arg=cfail]').click();
    T(
      'NT-17 nicht gespeichert: Anfrage bleibt offen und lässt sich nachholen',
      nt17 === 0 &&
        wieder &&
        (await until(sl, () => (S.combat.effects || []).some((e) => e.tgt === 'n:owerte' && e.conds?.length))),
      [nt17, wieder, await sl.evaluate(() => S.combat.effects)]
    );

    /* NT-11: SL greift aus dem Gegnerfenster an */
    await sl.evaluate(() => {
      const x = S.combat.npcs[0];
      npcModal(x.id);
      XA.npcAtk({ dataset: { j: '0' } }, x.id);
    });
    T(
      'NT-11 Trefferfrage liegt nicht hinter dem Gegnerfenster',
      await until(sl, () => !$('#prompt').hidden && $('#modal').hidden),
      await sl.evaluate(() => [$('#prompt').hidden, $('#modal').hidden])
    );

    /* Zugleiste: besiegte Gegner nicht als Nächste nennen */
    const danach = await sl.evaluate((m) => {
      const o = order(),
        i = o.findIndex((x) => x.key === m),
        tot = o[(i + 1) % o.length],
        dann = o[(i + 2) % o.length];
      saveCombat({
        ...S.combat,
        turn: m,
        npcs: S.combat.npcs.map((x) => ('n:' + x.id === tot.key ? { ...x, hp: 0 } : x)),
        t: Date.now()
      });
      paintTurn();
      return [$('#turnbar').innerText.includes('danach ' + dann.name), $('#turnbar').innerText];
    }, me);
    T('Zugleiste überspringt besiegte Gegner', danach[0], danach);

    /* NT-14: kurze Rast nach dem Kampf */
    await sl.evaluate(() => {
      S.npcA = null;
      saveCombat({ id: '', active: false, t: Date.now() });
    });
    await until(pl, () => !S.combat?.active);
    const rast = await pl.evaluate(() => {
      const P = cur().play;
      fxSet(P, 'bless', true, 'ally');
      fxSet(P, 'hex', 'x');
      commit();
      shortRestOpen(cur());
      document.querySelector('#modal [data-act=srDone]').click();
      return [!!P.fx.bless, !!P.fx.hex, S.modal];
    });
    T('NT-14 Kurze Rast beendet Segnen, nicht aber einstündige Wirkungen', !rast[0] && rast[1], rast);
    /* NT-20: lange Gruppenrast – ↶ von vorher bringt keine alten Zauberplätze zurück */
    await pl.evaluate(() => {
      $('#modal').hidden = true;
      S.modal = null;
      const P = cur().play;
      P.slots = { 1: 2 };
      undoBefore('cast');
      P.slots = { 1: 3 };
      commit();
    });
    await pl.waitForTimeout(80);
    const vorRast = await pl.evaluate(() => S.undo.filter((u) => u.id === S.cur).length);
    await sl.evaluate(() => saveMeta({ rest: { id: 'nt20', kind: 'long', t: Date.now() } }));
    const gerastet = await until(pl, () => !cur().play.slots[1]);
    const nachRast = await pl.evaluate(() => {
      undoDo();
      return +cur().play.slots[1] || 0;
    });
    T('NT-20 ↶ nach der Gruppenrast lässt die Zauberplätze voll', vorRast > 0 && gerastet && nachRast === 0, [
      vorRast,
      gerastet,
      nachRast
    ]);
    T('keine Programmfehler', !errs.length, errs);
  } catch (e) {
    T('Ablauf ohne Abbruch', false, e.message);
  }
  await b.close();
  web.close();
  bs.close();
  br.close();
  console.log(pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
