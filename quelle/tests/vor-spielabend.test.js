/* Paket vor dem Spielabend (Grossaudit 24.12.): B-01, B-02, B-06, B-07, K-01, K-02, K-03, D-10, D-11, R-14, R-15,
   Rettungswürfe von Gegnern bei Zuständen würfelt die SL. Echter Tisch über einen lokalen Broker, Handy-Ansicht.
   Aufruf: node tests/vor-spielabend.test.js (braucht app/www; anderer Stand über FC_WWW=<Ordner>) */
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
      pl = await open('Mira');
    await hero(
      pl,
      {
        name: 'Mira',
        cls: 'wiz',
        level: 5,
        species: 'human',
        bg: 'sage',
        weapons: [{ w: 'dagger' }],
        spells: ['hold-person', 'magic-missile']
      },
      { str: 10, dex: 14, con: 12, int: 16, wis: 10, cha: 10 }
    );
    await sl.evaluate(() => {
      S.view = 'camp';
      render();
    });
    await sl.locator('[data-act=roomNew]').click();
    await until(sl, () => S.camp && isDM());
    const code = await sl.evaluate(() => S.camp);
    await pl.evaluate((c) => joinCamp(c), code);
    T(
      'Tisch steht',
      await until(sl, () => Object.values(S.table).some((x) => x.char === 'Mira'), null, 20000)
    );
    const fight = (n = 2) =>
      sl.evaluate((n) => {
        saveCombat({ id: 'k' + Date.now(), active: true, round: 1, turn: null, npcs: [], rev: 1, t: Date.now() });
        encInsert([{ mid: 'goblin' in BESTIARY ? 'goblin' : Object.keys(BESTIARY)[0], n }], 'Test', {
          groupInit: true,
          rollHp: false,
          surprised: false,
          reserve: false
        });
      }, n);
    const turn = async () => {
      const u = await pl.evaluate(() => UID);
      await sl.evaluate((u) => saveCombat({ ...S.combat, turn: 'p:' + u, t: Date.now() }), u);
      await until(pl, (u) => S.combat && S.combat.turn === 'p:' + u, u);
      await pl.evaluate(() => {
        $('#modal').hidden = true;
        S.modal = null;
        S.initAsk = null;
        S.tgt = '';
        orbPrompt('');
        S.view = 'sheet';
        render();
      });
    };
    await fight();
    await until(pl, () => S.combat && S.combat.npcs.length === 2);
    await turn();

    /* B-01: Schaden ohne gewähltes Ziel */
    await pl.evaluate(() => {
      S.sv = null;
      S.sc = null;
      orbPrompt('');
      saveDmg({ label: 'Strahl', expr: '8', ab: 'GES', dc: 13, half: true, type: 'Feuer' });
    });
    const ask = pl.locator('#prompt [data-act=tgtAsk]');
    const keys = await pl.evaluate(() => (S.tgtAsk ? S.tgtAsk.keys : []));
    T('B-01 Zauber ohne Ziel fragt nach dem Gegner', (await ask.count()) === 4, await pl.locator('#prompt').innerText());
    if (await ask.count()) await ask.first().click();
    T(
      'B-01 danach geht es mit diesem Ziel an die SL',
      await until(pl, (k) => !!S.sv && S.sv.tgt === k, keys[0], 3000),
      await pl.evaluate(() => S.sv && S.sv.tgt)
    );
    await pl.evaluate(() => {
      S.sv = null;
      orbPrompt('');
      S.log = [];
      weaponAttack(cur(), 1);
    });
    /* Bei einer 1 ist der Knopf gesperrt: neu angreifen */
    for (let i = 0; i < 6; i++) {
      if (await until(pl, () => !!document.querySelector('#prompt [data-act=dpRoll]:not(:disabled)'), null, 1500)) break;
      await pl.evaluate(() => {
        S.dp = null;
        orbPrompt('');
        turnReset(cur());
        weaponAttack(cur(), 1);
      });
    }
    await pl.locator('#prompt [data-act=dpRoll]').first().click();
    T(
      'B-01 Waffentreffer ohne Ziel fragt nach dem Gegner',
      await until(pl, () => !!document.querySelector('#prompt [data-act=tgtAsk]'), null, 4000),
      await pl.locator('#prompt').innerText()
    );
    if (await ask.count()) await ask.nth(1).click();
    const send = pl.locator('#prompt [data-act=applyDmg]').first();
    if (await until(pl, () => !!document.querySelector('#prompt [data-act=applyDmg]'), null, 1500)) await send.click();
    T(
      'B-01 die SL erhält den Schaden am gewählten Gegner',
      await until(sl, (k) => !!S.dmgPend && 'n:' + S.dmgPend.id === k, keys[1]),
      await sl.evaluate(() => [S.dmgPend, S.dmgQ])
    );
    await sl.evaluate(() => {
      S.dmgPend = null;
      S.dmgQ = [];
      orbPrompt('');
    });

    /* PO 24.12.: Person festhalten – die SL würfelt und trägt ein */
    await turn();
    await pl.evaluate(() => {
      const ch = cur();
      ch.play.slots = {};
      turnReset(ch);
      S.dp = S.sa = S.sv = S.sc = S.tgtAsk = S.applyPend = null;
      orbPrompt('');
      castSpell(ch, 'hold-person', 2, 'slot');
    });
    await until(pl, () => !!document.querySelector('#prompt [data-act]'), null, 4000);
    if (await ask.count()) await ask.first().click();
    T(
      'Person festhalten: der Spieler entscheidet den Wurf des Gegners nicht',
      await pl.evaluate(
        () => !document.querySelector('#prompt [data-act=scRes][data-arg=roll],#prompt [data-act=scRes][data-arg=fail]')
      ),
      await pl.locator('#prompt').innerText()
    );
    T(
      'Die SL bekommt den Rettungswurf',
      await until(sl, () => !!document.querySelector('#prompt [data-act=dmgReq][data-arg=cfail]')),
      await sl.locator('#prompt').innerText()
    );
    const cf = sl.locator('#prompt [data-arg=cfail]');
    if (await cf.count()) await cf.click();
    const held = (k) => (S.combat.effects || []).some((e) => e.tgt === k && (e.conds || []).includes('paralyzed'));
    T(
      'Misslungen: Gegner ist gelähmt, auch beim Spieler',
      (await until(sl, held, keys[0])) && (await until(pl, held, keys[0])),
      await sl.evaluate(() => S.combat.effects)
    );
    await pl.evaluate(() => {
      const t = document.querySelector('[data-act=concEnd]') || document.createElement('button');
      t.dataset.act = 'concEnd';
      if (!t.isConnected) document.body.appendChild(t);
      t.click();
    });
    await pl.waitForTimeout(300);
    await yes(pl);
    T(
      'Endet die Konzentration des Spielers, endet auch die Lähmung',
      await until(sl, () => !(S.combat.effects || []).some((e) => (e.conds || []).includes('paralyzed'))),
      [await pl.evaluate(() => cur().play.conc), await sl.evaluate(() => S.combat.effects)]
    );

    /* K-01: wer am Zug war, ist weg */
    await sl.evaluate(() => {
      const c = S.combat;
      saveCombat({ ...c, turn: 'n:gibtsnicht', t: Date.now() });
      S.view = 'camp';
      render();
      paintTurn();
    });
    T(
      'K-01 die SL kann weiterschalten, wenn der am Zug fehlt',
      await sl.evaluate(() => /Weiter/.test(document.querySelector('#turnbar').innerText + document.body.innerText)) &&
        (await sl.evaluate(() => !!document.querySelector('#turnbar [data-act=turnEnd]'))),
      await sl.evaluate(() => document.querySelector('#turnbar').innerHTML.slice(0, 500))
    );

    /* K-02: Tipp auf «Einsetzen» gleich nach einer Zahleneingabe */
    await sl.evaluate(() => {
      const c = S.combat;
      saveCombat({ ...c, turn: null, t: Date.now() });
      orbPrompt('');
      XA.encOpen(null, '');
    });
    T(
      'K-02 der Knopf bleibt nach einer Zahleneingabe derselbe',
      await sl.evaluate(() => {
        const sel = '#modal [data-act=encGo],#modal [data-act=encFight],#modal [data-act=encSave]';
        const k = document.querySelector(sel);
        const f = document.querySelector('#modal input[type=number]');
        f.value = '3';
        f.dispatchEvent(new Event('input', { bubbles: true }));
        f.dispatchEvent(new Event('change', { bubbles: true }));
        return !!k && k.isConnected && f.isConnected;
      })
    );
    await sl.evaluate(() => XA.closeModal?.() || (($('#modal').hidden = true), (S.modal = null)));

    /* K-03: Gruppenrast im laufenden Kampf */
    await pl.evaluate(() => {
      const ch = cur();
      ch.play.hp = 3;
      ch.play.slots = { 1: 2 };
      commit();
    });
    await sl.evaluate(() => {
      const t = document.createElement('button');
      XA.grpRest(t, 'long');
    });
    await sl.waitForTimeout(300);
    await yes(sl);
    await until(pl, () => S.meta.rest, null, 5000);
    await pl.waitForTimeout(500);
    T(
      'K-03 Rast im Kampf wirkt noch nicht und gilt nicht als erhalten',
      await pl.evaluate(() => !!S.meta.rest && cur().play.hp === 3 && cur().play.restSeen !== S.meta.rest.id),
      await pl.evaluate(() => [S.meta.rest, cur().play.hp, cur().play.restSeen])
    );
    await sl.evaluate(() => {
      S.view = 'camp';
      render();
      const t = document.createElement('button');
      t.dataset.act = 'fightEnd';
      document.body.appendChild(t);
      t.click();
      t.remove();
    });
    await sl.waitForTimeout(300);
    await yes(sl);
    T(
      'K-03 nach dem Kampfende kommt die Rast an',
      await until(pl, () => cur().play.hp === derive(cur(), S.hb).hpMax && !+cur().play.slots[1]),
      await pl.evaluate(() => [cur().play.hp, cur().play.slots, S.combat && S.combat.active, S.restWait])
    );
  } catch (e) {
    T('Ablauf am Tisch ohne Abbruch', false, e.message.slice(0, 400));
  }

  try {
    const p = await open('Solo');
    /* D-11: Rückgängig nimmt nur den Schritt zurück */
    await hero(p, { name: 'Borin', cls: 'fig', level: 5, species: 'dwarf', bg: 'soldier' });
    const d11 = await p.evaluate(async () => {
      const w = () => new Promise((r) => setTimeout(r, 80));
      const ch = cur(),
        max = ch.play.hp;
      ch.coins = { pm: 0, gm: 50, em: 0, sm: 0, km: 0 };
      ch.inv = [{ n: 'Fackel', qty: 5, kg: 0.5 }];
      await w();
      undoBefore('hp');
      hpChange(ch, 'dmg', 7);
      ch.coins.gm -= 10;
      ch.inv[0].qty -= 1;
      commit();
      await w();
      ch.coins.gm += 500;
      ch.inv.push({ n: 'Rubin', qty: 1, kg: 0 });
      ch.inv[0].qty += 3;
      hpChange(ch, 'dmg', 4);
      commit();
      undoDo();
      const c = cur(),
        a = [max - c.play.hp, c.coins.gm, c.inv.map((x) => x.qty + x.n)];
      redoDo();
      return [a, [max - c.play.hp, c.coins.gm, c.inv.map((x) => x.qty + x.n)]];
    });
    T(
      'D-11 ↶ lässt Beute und späteren Schaden stehen',
      JSON.stringify(d11[0]) === JSON.stringify([4, 550, ['8Fackel', '1Rubin']]),
      d11
    );
    T('D-11 Wiederholen', JSON.stringify(d11[1]) === JSON.stringify([11, 540, ['7Fackel', '1Rubin']]), d11);
    const back = await p.evaluate(async () => {
      const w = () => new Promise((r) => setTimeout(r, 80));
      const ch = cur();
      ch.play.hp = 40;
      turnMark(ch);
      await w();
      for (const n of [5, 6]) {
        undoBefore('hp');
        hpChange(ch, 'dmg', n);
        await w();
      }
      ch.coins.gm = 1000;
      turnBackGo();
      return [cur().play.hp, cur().coins.gm];
    });
    T('D-11 Zug zurückspulen lässt Beute stehen', JSON.stringify(back) === '[40,1000]', back);

    /* D-10: Änderungen verwerfen */
    const d10 = await p.evaluate(() => {
      const kit = () => JSON.stringify([cur().coins.gm, cur().inv.map((x) => x.qty + x.n).sort(), cur().startKit]);
      const ch = cur();
      ch.coins = { pm: 0, gm: 0, em: 0, sm: 0, km: 0 };
      ch.inv = [];
      ch.startKit = {};
      const go = (act, arg) => {
        const t = document.createElement('button');
        t.dataset.act = act;
        t.dataset.arg = arg || '';
        document.body.appendChild(t);
        t.click();
        t.remove();
      };
      go('kitTake', 'bg:0');
      const before = kit();
      S.edit = { id: ch.id, snap: JSON.parse(JSON.stringify(ch)) };
      kitUndo(ch, 'bg');
      ch.bg = 'sage';
      go('editDrop');
      const a = kit() === before;
      cur().startKit = {};
      cur().coins.gm = 0;
      cur().inv = [];
      const out = [];
      for (let i = 0; i < 3; i++) {
        S.edit = { id: ch.id, snap: JSON.parse(JSON.stringify(cur())) };
        go('kitTake', 'bg:1');
        out.push(cur().coins.gm);
        go('editDrop');
        out.push(cur().coins.gm);
      }
      return [a, out, before, kit()];
    });
    T('D-10 Verwerfen stellt das Startpaket wieder her', d10[0], d10);
    T('D-10 Goldpaket nehmen und verwerfen vermehrt kein Gold', JSON.stringify(d10[1]) === '[50,0,50,0,50,0]', d10[1]);

    /* NT-01 (Nutzertest 24.12.): ausgegebenes Startgold und weggelegte Sachen kommen beim Verwerfen nicht zurück */
    const nt01 = await p.evaluate(() => {
      const ch = cur();
      const go = (act, arg) => {
        const t = document.createElement('button');
        t.dataset.act = act;
        t.dataset.arg = arg || '';
        document.body.appendChild(t);
        t.click();
        t.remove();
      };
      const stand = () => JSON.stringify([cur().coins, cur().inv.map((x) => x.qty + ' ' + x.n).sort(), cur().startKit]);
      ch.bg = 'soldier';
      ch.coins = { pm: 0, gm: 0, em: 0, sm: 0, km: 0 };
      ch.inv = [];
      ch.startKit = {};
      go('kitTake', 'bg:0');
      const paket = cur().inv.length;
      cur().coins.gm = 2;
      cur().inv.splice(0, 1);
      cur().inv.push({ n: 'Seil', qty: 1, kg: 5 });
      const vor = stand();
      S.edit = { id: ch.id, snap: JSON.parse(JSON.stringify(cur())) };
      kitUndo(cur(), 'bg');
      cur().bg = 'sage';
      go('kitTake', 'bg:1');
      /* Beute während des Bearbeitens bleibt */
      cur().coins.gm += 100;
      const mitten = cur().coins.gm;
      go('editDrop');
      const nach = JSON.parse(stand());
      const beute = nach[0].gm - 100;
      nach[0].gm = beute;
      return { paket, mitten, ok: JSON.stringify(nach) === vor, vor, nach };
    });
    T(
      'NT-01 Verwerfen gibt nur zurück, was vom Startpaket noch da war; Beute von danach bleibt',
      nt01.paket > 2 && nt01.mitten === 150 && nt01.ok,
      nt01
    );

    /* NT-02: langer Hinweis bricht nicht mitten im Wort ab */
    const nt02 = await p.evaluate(() => {
      const satz =
        'Platz Grad 2 · Feuerkugel erscheint in freiem Feld. Noch kein Schaden. Bewegung und Auslöser in der Zauberkarte verwalten. · Konzentration auf Schlaf endet';
      const lies = (d) => {
        showToast({ label: 'Hinweis', total: '✦', detail: d });
        return document.querySelector('#mini .mt.big small').textContent;
      };
      return [lies(satz) === satz, lies('langes Wort '.repeat(40))];
    });
    T(
      'NT-02 Langer Hinweis zeigt das Ende der Konzentration und bricht am Wortende ab',
      nt02[0] && /(langes|Wort) …$/.test(nt02[1]) && nt02[1].length < 230,
      nt02
    );

    /* R-14: gemischter Schaden */
    const mix = (dt) =>
      p.evaluate((dt) => {
        S.hitPend = null;
        orbPrompt('');
        hitPrompt({ cid: S.cur, by: 'Riesenspinne', amount: 21, dtype: dt, atk: 18 });
        return [
          document.querySelector('#prompt .btn.rec')?.innerText || '',
          !!document.querySelector('#prompt #hitAmt')
        ];
      }, dt);
    const m1 = await mix('Stich + Gift'),
      m2 = await mix('Gift');
    T('R-14 Stich + Gift schlägt nicht «Halb» vor, sondern einen eigenen Betrag', !/Halb/.test(m1[0]) && m1[1], m1);
    T('R-14 reines Gift weiterhin «Halb»', /Halb/.test(m2[0]) && !m2[1], m2);
    await mix('Stich + Gift');
    const own = await p.evaluate(() => {
      const h0 = cur().play.hp;
      if (!$('#hitAmt')) return null;
      $('#hitAmt').value = '16';
      document.querySelector('#prompt [data-arg=own]').click();
      return h0 - cur().play.hp;
    });
    T('R-14 eigener Betrag wird eingetragen', own === 16, own);

    /* R-15: Tiergestalt nach SRD 5.2.1 */
    await hero(
      p,
      { name: 'Runa', cls: 'dru', level: 8, sub: 'moon', species: 'human', bg: 'sage' },
      { str: 8, dex: 12, con: 14, int: 10, wis: 16, cha: 10 }
    );
    const ws = await p.evaluate(() => {
      const f = (k) => {
        cur().play.ws = k;
        const c = derive(cur(), S.hb);
        return [c.mod.str, c.mod.dex, c.mod.con, c.skills.prc.val, c.skills.ste.val, c.saves.dex.val, c.saves.con.val];
      };
      return { wolf: f('wolf'), rat: f('giant-rat'), spider: f('giant-spider'), dire: f('dire-wolf') };
    });
    T(
      'R-15 Wolf: 14/15/12, Wahrnehmung +6 (eigene WEI mit Übung), Heimlichkeit +5',
      JSON.stringify(ws.wolf) === '[2,2,1,6,5,2,1]',
      ws.wolf
    );
    T('R-15 Riesenratte: GES-Rettungswurf mit Übung', ws.rat[5] === 6, ws.rat);
    T('R-15 Riesenspinne: Heimlichkeit +7', ws.spider[4] === 7, ws.spider);
    T('R-15 Schreckenswolf: 17/15/15', JSON.stringify(ws.dire.slice(0, 3)) === '[3,2,2]', ws.dire);

    /* Import: ungültige Werte werden abgelehnt oder bereinigt */
    const imp = await p.evaluate(() => {
      const adv = (over) => {
        const a = JSON.parse(JSON.stringify(ADV_BUILTIN[0]));
        a.id = 'test';
        over(a);
        return advCheck(a);
      };
      const ch = newChar({ name: 'X' });
      ch.favs = 'x';
      return [
        validHb({ id: 'h1', kind: 'spell', name: 'Funke', lvl: 'drei' }),
        validHb({ id: 'h1', kind: 'spell', name: 'Funke', lvl: '3' }),
        adv(() => {}),
        adv((a) => (a.mobs[0].ac = 'viel')),
        adv((a) => (a.enc[0].reserve = 'x')),
        normChar(ch).favs === undefined
      ];
    });
    T(
      'Import: Zaubergrad, Kreaturenwerte, Verstärkung und Favoriten werden geprüft',
      !!imp[0] && !imp[1] && !imp[2] && !!imp[3] && !!imp[4] && imp[5],
      imp
    );

    /* B-06/B-07: lange Menüs auf niedrigem Bildschirm bedienbar */
    await p.setViewportSize({ width: 390, height: 480 });
    const css = await p.evaluate(() => {
      const chk = (e) => {
        if (!e) return null;
        const s = getComputedStyle(e);
        return s.overflowY === 'auto' && parseFloat(s.maxHeight) < innerHeight;
      };
      let m = document.querySelector('.mnul');
      if (!m) {
        m = document.createElement('div');
        m.className = 'mnul';
        document.body.appendChild(m);
      }
      return [chk(m), chk(document.querySelector('#dicePanel'))];
    });
    T('B-06/B-07 Menü und Würfelfeld scrollen auf niedrigem Bildschirm', css[0] === true && css[1] === true, css);
  } catch (e) {
    T('Ablauf am Bogen ohne Abbruch', false, e.message.slice(0, 400));
  }
  T('keine Skriptfehler', !errs.length, errs);
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
