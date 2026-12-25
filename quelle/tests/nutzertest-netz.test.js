/* Nutzertest 24.12.: NT-28 Zugwechsel und Wirkungen auf tauber Leitung («Online», aber nichts kommt durch), NT-29 Rettungswurf des
   Gegners bleibt beim Neuladen der SL gleich, NT-30 neuer Name der SL, NT-31 keine Startmeldung nach dem Neuladen.
   Jedes Gerät hängt an einem eigenen Zwischenserver (durchlassen, taub, getrennt) vor dem lokalen Broker aedes.
   Port 9053 (Webserver). Voraussetzung: python3 build_app.py · Aufruf: node tests/nutzertest-netz.test.js */
const pw = require('playwright'),
  path = require('path'),
  fs = require('fs'),
  http = require('http'),
  net = require('net');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0,
  fail = 0;
const T = (n, ok, info) => {
  ok ? pass++ : fail++;
  console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600)));
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function proxy(port) {
  const P = { mode: 'pass', socks: new Set() };
  const s = net.createServer((c) => {
    if (P.mode === 'stumm') return c.on('error', () => {}); /* nimmt an, antwortet nie */
    if (P.mode !== 'pass') return c.destroy();
    const u = net.connect(port, '127.0.0.1'),
      x = { c, u };
    P.socks.add(x);
    c.on('data', (d) => P.mode === 'pass' && !x.dead && u.write(d));
    u.on('data', (d) => P.mode === 'pass' && !x.dead && c.write(d));
    const end = () => {
      P.socks.delete(x);
      c.destroy();
      u.destroy();
    };
    for (const k of [c, u]) k.on('close', end), k.on('error', () => {});
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  P.url = 'ws://localhost:' + s.address().port;
  P.black = () => ((P.mode = 'black'), P.socks.forEach((x) => (x.dead = true)));
  P.down = () => ((P.mode = 'down'), [...P.socks].forEach((x) => (x.c.destroy(), x.u.destroy())));
  P.up = () => (P.mode = 'pass');
  return P;
}
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    console.log('✘ App-Version fehlt (python3 build_app.py)');
    process.exit(1);
  }
  const { Aedes } = require('aedes'),
    wsStream = require('websocket-stream');
  const aedes = await Aedes.createBroker(),
    bsrv = http.createServer();
  wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle);
  await new Promise((r) => bsrv.listen(0, r));
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
  const web = http.createServer((q, s) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) return s.writeHead(404), s.end();
    s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(s);
  });
  await new Promise((r) => web.listen(9053, r));
  const b = await pw.chromium.launch(),
    errs = [];
  const until = async (p, fn, arg, ms = 30000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      try {
        if (await p.evaluate(fn, arg)) return true;
      } catch (e) {}
      await sleep(150);
    }
    return false;
  };
  const dev = async (name, hero) => {
    const px = await proxy(bsrv.address().port),
      c = await b.newContext({ serviceWorkers: 'block' });
    await c.addInitScript(
      ([url, n]) => {
        localStorage.setItem('hb_server', 'custom');
        localStorage.setItem('hb_server_url', url);
        localStorage.setItem('hb_dice_fx', 'aus');
        localStorage.setItem('hb_sample_done', '1');
        localStorage.setItem('heldenbuch_player', n);
        window.__hbWelcomeTest = true;
      },
      [px.url, name]
    );
    const p = await c.newPage();
    p.px = px;
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => d.accept());
    p.ready = () =>
      p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 30000 });
    await p.goto('http://localhost:9053/');
    await p.ready();
    if (hero)
      await p.evaluate((n) => {
        const h = normChar(newChar({ name: n, cls: 'fig', level: 5 }));
        S.chars[h.id] = h;
        S.cur = h.id;
        commit();
      }, name);
    return p;
  };
  const cut = async (p) => {
    await p.evaluate(() => HBNET.drop());
    p.px.up();
    return until(p, () => HBNET.state === 'online');
  };
  const klick = (p, act) =>
    p.evaluate((a) => {
      const x = document.createElement('button');
      x.dataset.act = a;
      document.body.appendChild(x);
      x.click();
      x.remove();
    }, act);
  const turn = (p) => p.evaluate(() => (S.combat?.active ? S.combat.round + ':' + S.combat.turn : ''));
  const eff = (p) => p.evaluate(() => (S.combat?.effects || []).map((e) => e.name).join());
  const gleich = async (t) => {
    const f = (x) => S.combat?.active && S.combat.round + ':' + S.combat.turn === x;
    for (const p of [SL, A, B]) if (!(await until(p, f, t, 8000))) return false;
    return true;
  };

  const SL = await dev('Sam', false),
    A = await dev('Anna', true),
    B = await dev('Ben', true);
  const room = 'nutzertest-' + Math.random().toString(36).slice(2, 9);
  for (const p of [SL, A, B]) await p.evaluate((c) => ((S.view = 'camp'), joinCamp(c), render()), room);
  await until(SL, () => HBNET.state === 'online');
  await sleep(1500);
  await SL.evaluate(() => (isDM() ? null : saveMeta({ dm: UID })));
  for (const p of [A, B]) await until(p, () => S.meta.dm && !isDM());
  await until(SL, () => Object.keys(S.table).length === 2);

  /* NT-30 */
  await SL.evaluate(() => {
    welcomeOpen(true);
    $('#wName').value = 'Samuel';
    document.querySelector('#modal [data-act="welcomeGo"]').click();
  });
  T('NT-30 neuer Name der SL kommt bei den Spielern an', await until(A, () => S.meta.dmName === 'Samuel', null, 5000), await A.evaluate(() => S.meta.dmName));

  await klick(SL, 'fightStart');
  await until(SL, () => S.combat?.active);
  await SL.evaluate(() => encInsert([{ mid: 'goblin', n: 2 }], '', {}));
  for (const p of [A, B]) await until(p, () => S.combat?.active && S.combat.npcs.length === 2);
  await A.evaluate(() => setMyInit(40));
  await B.evaluate(() => setMyInit(30));
  await until(SL, () => order().filter((x) => x.v >= 30).length === 2);
  await klick(SL, 'fightGo');
  const uA = await A.evaluate(() => UID),
    uB = await B.evaluate(() => UID);
  T('Ausgangslage: Anna ist am Zug', await gleich('1:p:' + uA), [await turn(SL), await turn(A)]);

  /* NT-28 Spieler */
  await sleep(500);
  A.px.black();
  await A.evaluate(() => effSave({ effects: (S.combat.effects || []).concat([{ id: effUid(), name: 'Segnen', src: 'p:' + UID, tgt: 'p:' + UID, left: 10, at: 'start', t: Date.now() }]) }));
  await klick(A, 'turnEnd');
  await until(A, (u) => S.combat.turn === 'p:' + u, uB);
  /* so lange wie im Spiel, bis die App den Abriss bemerkt: länger als die Abgleichfrist von 15 s */
  await A.evaluate(() => S.combatPend && (S.combatPend.at -= 20000));
  await cut(A);
  T('NT-28 Spieler auf tauber Leitung: Zugende kommt nach dem Wiederverbinden an', await gleich('1:p:' + uB), [await turn(SL), await turn(A), await turn(B)]);
  T('… und die Wirkung auch', /Segnen/.test(await eff(SL)) && /Segnen/.test(await eff(B)), [await eff(SL), await eff(B)]);
  T('… nichts bleibt offen', await until(A, () => !HBNET.unack.size && !HBNET.queue.size, null, 5000));

  /* NT-28 SL */
  await sleep(500);
  const nx = await SL.evaluate(() => order().filter((x) => !skipTurn(x))[2].key);
  SL.px.black();
  await klick(SL, 'turnEnd');
  await SL.evaluate(() => S.combatPend && (S.combatPend.at -= 20000));
  await cut(SL);
  T('NT-28 SL auf tauber Leitung: der Zug kommt bei allen an', await gleich('1:' + nx), [await turn(SL), await turn(A), await turn(B), nx]);

  /* Überholt: ein Spieler ist taub, die SL schaltet weiter; der alte Stand darf nichts zurückdrehen */
  await sleep(500);
  await B.evaluate(() => effSave({ effects: (S.combat.effects || []).concat([{ id: effUid(), name: 'Heldenmut', src: 'p:' + UID, tgt: 'p:' + UID, left: 10, at: 'start', t: Date.now() }]) }));
  await until(SL, () => (S.combat.effects || []).some((e) => e.name === 'Heldenmut'));
  B.px.black();
  await B.evaluate(() => effSave({ effects: (S.combat.effects || []).concat([{ id: effUid(), name: 'Schutz', src: 'p:' + UID, tgt: 'p:' + UID, left: 10, at: 'start', t: Date.now() }]) }));
  await sleep(300);
  await klick(SL, 'turnEnd');
  await sleep(400);
  await klick(SL, 'turnEnd');
  await sleep(400);
  const tSL = await turn(SL);
  await cut(B);
  T('Die SL hat zweimal weitergeschaltet: ihr Stand gilt überall', await gleich(tSL), [tSL, await turn(SL), await turn(A), await turn(B)]);
  await sleep(1500);
  T('… und bleibt', (await turn(SL)) === tSL && (await turn(A)) === tSL, [await turn(SL), await turn(A)]);
  await A.reload();
  await A.ready();
  T('… auch für jemanden, der danach neu lädt', await until(A, (t) => S.combat?.active && S.combat.round + ':' + S.combat.turn === t, tSL, 12000), [tSL, await turn(A)]);

  /* NT-39 */
  await SL.evaluate(() => ((S.view = 'camp'), (S.modal = null), ($('#modal').hidden = true), orbPrompt(''), render()));
  const n0 = await SL.evaluate(() => [order().filter((x) => !skipTurn(x)).findIndex((x) => x.key === S.combat.turn), order().filter((x) => !skipTurn(x)).length]);
  await SL.locator('[data-act="turnEnd"]:visible').first().dblclick({ delay: 20 });
  await sleep(500);
  const n1 = await SL.evaluate(() => order().filter((x) => !skipTurn(x)).findIndex((x) => x.key === S.combat.turn));
  T('NT-39 Doppeltipp auf «Weiter» schaltet nur einen Zug weiter', n1 === (n0[0] + 1) % n0[1], [n0, n1]);

  /* NT-29, NT-31 */
  await B.evaluate(() =>
    pushLog({
      label: 'Heilige Flamme',
      total: 7,
      detail: 'Schaden',
      share: true,
      pub: 'sl',
      nq: { id: S.combat.npcs[0].id, f: S.combat.id, a: 7, ty: 'Gleissend', sv: { ab: 'GES', dc: 13, h: 0 } }
    })
  );
  const wurf = () => ((S.dmgQ || [])[0]?.svr?.detail) || '';
  const da = await until(SL, wurf, null, 6000);
  if (!da) console.log('  (Anfrage: ' + JSON.stringify(await SL.evaluate(() => S.dmgQ)) + ')');
  const w = [await SL.evaluate(wurf)];
  let start = false;
  for (let i = 0; i < 3; i++) {
    await SL.reload();
    await SL.ready();
    await SL.evaluate(() => {
      const f = bannerToast;
      window.__bt = [];
      bannerToast = (a, ...r) => (window.__bt.push(a), f(a, ...r));
    });
    await until(SL, wurf, null, 8000);
    w.push(await SL.evaluate(wurf));
    start = start || (await SL.evaluate(() => window.__bt.includes('Kampf beginnt!') || /Kampf beginnt!/.test(document.body.innerText)));
  }
  T('NT-29 Rettungswurf des Gegners bleibt nach dem Neuladen gleich', !!w[0] && w.every((x) => x === w[0]), w);
  T('NT-31 keine Meldung «Kampf beginnt!» bei der SL nach dem Neuladen', !start);

  /* NT-94: Server nimmt die Verbindung an, antwortet aber nicht – bisher blieb es minutenlang bei «Verbinde …» */
  const stumm = async () => {
    B.px.mode = 'stumm';
    await B.evaluate(() => (HBNET.drop(), HBNET.kick()));
    await until(B, () => HBNET.state === 'verbinde', null, 5000);
    await sleep(4500);
    B.px.up();
  };
  await stumm();
  const t1 = Date.now(),
    auto = await until(B, () => HBNET.state === 'online', null, 20000);
  T('NT-94 hängender Verbindungsversuch wird von selbst erneuert', auto, Date.now() - t1);
  await stumm();
  await B.evaluate(() => HBNET.kick());
  T('NT-94 Antippen bricht den hängenden Versuch ab', await until(B, () => HBNET.state === 'online', null, 3000));

  T('Keine JavaScript-Fehler', !errs.length, errs.slice(0, 5));
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.log('✘ Abbruch: ' + e.message);
  process.exit(1);
});
