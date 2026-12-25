/* Grossaudit 23.12.: N-01 Beute auf tauber Leitung, N-02 ohne Netz gegeben/angefragt und neu geladen, N-05 SL ohne Helden.
   Jedes Gerät hängt an einem eigenen Zwischenserver (durchlassen, taub, getrennt) vor dem lokalen Broker aedes.
   Port 9051 (Webserver), übrige frei gewählt. Voraussetzung: python3 build_app.py · Aufruf: node tests/grossaudit-netz.test.js */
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
  await new Promise((r) => web.listen(9051, r));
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
    await p.goto('http://localhost:9051/');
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
  const gold = (p) => p.evaluate(() => +coinsOf(cur()).gm || 0);
  const give = (p, gm) =>
    p.evaluate(
      (gm) =>
        void saveMeta({
          gifts: (S.meta.gifts || []).concat([{ id: uidX(), to: 'all', from: UID, gm, t: Date.now() }]).slice(-30)
        }),
      gm
    );
  const pend = (p) => p.evaluate(() => localStorage.getItem('hb_metaq:' + S.camp));

  const SL = await dev('Sam', false),
    A = await dev('Anna', true),
    B = await dev('Ben', true);
  const room = 'grossaudit-' + Math.random().toString(36).slice(2, 9);
  for (const p of [SL, A, B]) await p.evaluate((c) => ((S.view = 'camp'), joinCamp(c), render()), room);
  await until(SL, () => HBNET.state === 'online');
  await sleep(1800);
  await SL.evaluate(() => (isDM() ? null : saveMeta({ dm: UID })));
  for (const p of [A, B]) await until(p, () => S.meta.dm && !isDM());
  await until(SL, () => Object.keys(S.table).length === 2);

  /* N-01 */
  const g0 = await gold(A);
  await give(SL, 10);
  T('Beute normal: kommt an, Vormerkung nach Bestätigung leer', (await until(A, (g) => +coinsOf(cur()).gm === g, g0 + 10)) && (await until(SL, () => !localStorage.getItem('hb_metaq:' + S.camp))));
  SL.px.black();
  await give(SL, 1000);
  await sleep(400);
  T('Taube Leitung: Beute ist vorgemerkt', !!(await pend(SL)));
  await cut(SL);
  T('N-01 Taube Leitung: Beute kommt nach dem Wiederverbinden an', await until(A, (g) => +coinsOf(cur()).gm === g, g0 + 1010), await gold(A));
  T('… Vormerkung danach leer', await until(SL, () => !localStorage.getItem('hb_metaq:' + S.camp)));
  /* N-02 a */
  SL.px.down();
  await sleep(500);
  await give(SL, 100);
  await sleep(500);
  await SL.reload();
  await SL.ready();
  await sleep(1000);
  SL.px.up();
  T('N-02 Ohne Netz gegeben, neu geladen: Beute kommt an', await until(A, (g) => +coinsOf(cur()).gm === g, g0 + 1110, 45000), await gold(A));
  await sleep(2500);
  T('… und nur einmal', (await gold(A)) === g0 + 1110 && (await gold(B)) === g0 + 1110, [await gold(A), await gold(B)]);

  /* N-05 */
  await until(SL, () => isDM());
  await SL.evaluate(() => {
    S.share = true;
    XA.fightStart ? XA.fightStart() : 0;
    const x = document.createElement('button');
    x.dataset.act = 'fightStart';
    document.body.appendChild(x);
    if (!S.combat?.active) x.click();
    x.remove();
  });
  await until(SL, () => S.combat?.active);
  await SL.evaluate(() => encInsert([{ mid: 'goblin', n: 2 }], '', {}));
  for (const p of [A, B]) await until(p, () => S.combat?.active && S.combat.npcs.length === 2);
  const uA = await A.evaluate(() => UID),
    uSL = await SL.evaluate(() => UID);
  T('SL-Gerät hat keinen Helden (Voraussetzung)', await SL.evaluate(() => !cur() && isDM()));
  await SL.evaluate((u) => {
    S.npcA = { tgt: 'p:' + u, name: 'Goblin: Krummsäbel', fightId: S.combat.id };
    XA.npcMiss();
  }, uA);
  for (const [n, p] of [['Ziel', A], ['Mitspieler', B]])
    T('N-05 «verfehlt» der SL ohne Helden erreicht ' + n, await until(p, () => tableRolls().some((r) => /Krummsäbel/.test(r.label)), null, 8000));
  const seen = await A.evaluate((u) => ({ tisch: Object.keys(S.table).includes(u), spieler: players().map((x) => x[1].char), reihe: order().some((x) => x.key === 'p:' + u) }), uSL);
  T('N-05 SL taucht nicht als Mitspieler auf', !seen.tisch && !seen.reihe && seen.spieler.length === 2, seen);

  /* N-02 b */
  A.px.down();
  await sleep(500);
  await A.evaluate(() => void applyPrompt('n:' + S.combat.npcs[0].id, 7, 'Langschwert', '', null, null, 'Hieb'));
  await sleep(400);
  await A.reload();
  await A.ready();
  await sleep(1000);
  A.px.up();
  const got = () => ((S.dmgQ || []).filter((x) => x.a === 7).length + (/Langschwert/.test(document.querySelector('#prompt')?.innerText || '') ? 1 : 0)) > 0;
  T('N-02 Schadensanfrage ohne Netz, neu geladen: SL bekommt sie', await until(SL, got, null, 45000));
  T('… Vormerkung beim Spieler danach leer', await until(A, () => !localStorage.getItem('hb_nqout:' + S.camp)));

  /* Server hat den Rundenstand verloren, während die SL ohne Netz Beute gab: die SL stellt ihn samt Beute wieder her */
  await sleep(500);
  const g3 = await gold(A);
  SL.px.down();
  await sleep(500);
  await give(SL, 7);
  await A.evaluate(() => DB.doc('camp/' + S.camp + '/state/meta').delete());
  await sleep(500);
  SL.px.up();
  T('N-06 Serverstand verloren: SL sendet ihn samt vorgemerkter Beute neu', await until(A, (g) => +coinsOf(cur()).gm === g && !!S.meta.dm, g3 + 7, 45000), [g3, await gold(A)]);

  /* Übernahme: Vormerkung der alten SL verfällt */
  await SL.evaluate(() => {
    S.dmgQ = [];
    const x = document.createElement('button');
    window.confirm = () => true;
    x.dataset.act = 'fightEnd';
    document.body.appendChild(x);
    x.click();
    x.remove();
  });
  await until(B, () => !S.combat?.active, null, 10000);
  SL.px.black();
  await give(SL, 5000);
  await B.evaluate(() => {
    S.combat = null;
    return saveMeta({ dm: UID });
  });
  await until(A, (u) => S.meta.dm !== u, uSL);
  const gB = await gold(A);
  await cut(SL);
  await sleep(3500);
  const o = { sl: await SL.evaluate(() => isDM()), b: await B.evaluate(() => isDM()), gold: (await gold(A)) - gB, pend: await pend(SL) };
  T('Andere SL hat übernommen: alte Vormerkung überschreibt nichts und verfällt', !o.sl && o.b && o.gold === 0 && !o.pend, o);

  /* N-06: gleiche Lage ganz ohne Netz, einmal ohne und einmal mit Neuladen. Jetzt leitet B. */
  const swap = async (alt, neu, reload) => {
    const uAlt = await alt.evaluate(() => UID);
    await sleep(1500);
    alt.px.down();
    await sleep(500);
    await give(alt, 5000);
    if (reload) {
      await alt.reload();
      await alt.ready();
      await sleep(6000);
    }
    await neu.evaluate(() => saveMeta({ dm: UID }));
    await until(A, (u) => S.meta.dm && S.meta.dm !== u, uAlt);
    const g = await gold(A);
    alt.px.up();
    await until(alt, () => typeof HBNET === 'object' && HBNET.state === 'online', null, 45000);
    await sleep(8000);
    return { alt: await alt.evaluate(() => isDM()), neu: await neu.evaluate(() => isDM()), gold: (await gold(A)) - g, pend: await pend(alt) };
  };
  for (const [n, a, b2, r] of [['ohne Neuladen', B, SL, false], ['mit Neuladen', SL, B, true]]) {
    const x = await swap(a, b2, r);
    T('N-06 Ohne Netz Beute gegeben, andere SL übernimmt (' + n + '): neue SL bleibt', !x.alt && x.neu && x.gold === 0 && !x.pend, x);
  }

  T('Keine JavaScript-Fehler', !errs.length, errs.slice(0, 5));
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.log('✘ Abbruch: ' + e.message);
  process.exit(1);
});
