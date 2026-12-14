/* PL-05/FC-04 Gegenstand übergeben und PL-06 Gruppenrast-Übersicht (PO 12.12.): Ausrüstung (Teilmenge) und magischer
   Gegenstand gehen von einem Spieler an einen anderen, genau einmal (auch nach Neuladen), beim Geber sofort weg und ohne ↶
   über die Übergabe; die SL sieht nach einer Gruppenrast je Held «erhalten», TP, Trefferwürfel und Zauberplätze.
   Lokaler Broker aedes, Ports 8980/8981. Voraussetzung: python3 build_app.py · Aufruf: node tests/uebergeben.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  let aedes, bsrv;
  const brokerUp = async () => { aedes = await Aedes.createBroker(); bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(8980, r)); };
  /* Server verliert alles: Broker samt gespeicherten Nachrichten neu */
  const brokerLoss = async () => { await new Promise((r) => aedes.close(r)); await new Promise((r) => { bsrv.close(() => r()); bsrv.closeAllConnections?.(); }); await sleep(300); await brokerUp(); };
  await brokerUp();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(8981, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, hero) => {
    const c = await b.newContext();
    await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:8980'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', JSON.stringify({ name: 'Test' })); window.__hbWelcomeTest = true; });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8981/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    return p;
  };
  const st = (p) => p.evaluate(() => ({ active: !!S.combat?.active, round: S.combat?.round, npcs: (S.combat?.npcs || []).length, dm: isDM(), metaDm: S.meta?.dm || null, toasts: $('#mini')?.innerText || '' }));
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', { name: 'Brann', cls: 'fig' });
  const P = await mk('P', { name: 'Ilva', cls: 'wiz' });
  const Q = await mk('Q', { name: 'Kerr', cls: 'fig' });
  /* Versionen: SL 1.9.95, Ilva 1.9.94, Kerr ohne Versionsfeld (wie 1.9.91 und älter) */
  await SL.evaluate(() => { window.HB_VER = '1.9.95'; });
  await P.evaluate(() => { window.HB_VER = '1.9.94'; });
  await Q.evaluate(() => { window.HB_VER = undefined; });
  T('Spielerdokument trägt die App-Version', await SL.evaluate(() => meDoc().av === '1.9.95'));
  T('Testfassung ohne Version: kein Feld', await Q.evaluate(() => !('av' in playerDoc(meDoc()))));
  T('Unsinnige Version wird verworfen', await SL.evaluate(() => !('av' in playerDoc(Object.assign(meDoc(), { av: '<b>x</b>' })))));
  const code = 'va-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await Q.evaluate((c) => joinCamp(c), code);
  await until(P, () => !!S.meta?.dm && Object.values(S.table).some((p) => p.char === 'Kerr'));
  T('SL: Hinweis auf ältere Versionen (mit Namen)', await until(SL, () => /Ältere App-Version am Tisch[\s\S]*Ilva \(1\.9\.94\)/.test($('#mini')?.innerText || '') && /Kerr/.test($('#mini')?.innerText || '')), await SL.evaluate(() => $('#mini')?.innerText));
  T('Ilva: Hinweis «Neuere App-Version am Tisch» (1.9.95)', await until(P, () => /Neuere App-Version am Tisch[\s\S]*1\.9\.95/.test($('#mini')?.innerText || '')), await P.evaluate(() => $('#mini')?.innerText));
  T('Kerr (ohne Version): kein Hinweis', await Q.evaluate(() => !/App-Version/.test($('#mini')?.innerText || '')));
  const mark = await SL.evaluate(() => { S.view = 'camp'; render(); return [...document.querySelectorAll('.pm')].map((e) => (e.querySelector('.pmb b')?.innerText || '') + (e.querySelector('.verold') ? '!' : '')); });
  T('Gruppe: «⚠ alte App» bei Ilva und Kerr', mark.filter((x) => /!$/.test(x)).length === 2 && mark.some((x) => /Ilva.*!$/.test(x)) && mark.some((x) => /Kerr.*!$/.test(x)), mark);
  /* Hinweis nur einmal: nach weiteren Schreibvorgängen und Ablauf der Meldung nicht erneut */
  await sleep(5600);
  await P.evaluate(() => { cur().play.hp -= 1; commit(false); queueMe(); });
  await Q.evaluate(() => { cur().play.hp -= 1; commit(false); queueMe(); });
  await sleep(2000);
  T('Hinweis kommt nicht wiederholt', await SL.evaluate(() => !/App-Version/.test($('#mini')?.innerText || '')), await SL.evaluate(() => $('#mini')?.innerText));
  /* Übergabe über Heldenwechsel: Kerrs Gerät holt erst ab, nachdem Ilvas Spieler den Helden gewechselt hat */
  await Q.evaluate(() => { window.__gc = giveCollect; giveCollect = undefined; });
  await P.evaluate(() => { const ch = cur(); ch.inv = [{ n: 'Laterne', qty: 1, kg: 1 }]; commit(false); S.view = 'sheet'; S.mg = 'gear'; render(); });
  await P.evaluate(() => document.querySelector('[data-act="giveOpen"][data-kind="inv"]').click());
  await P.evaluate(() => document.querySelector('#modal [data-act="giveGo"]').click());
  const pg = await P.evaluate(() => ({ inv: cur().inv.length, heroOut: 'giveOut' in cur().play, dev: JSON.parse(localStorage.getItem('hb_giveout') || '[]') }));
  T('Geber: Laterne weg, offene Übergabe am Gerät (mit Raum), nicht am Helden', pg.inv === 0 && !pg.heroOut && pg.dev.length === 1 && pg.dev[0].camp && pg.dev[0].n === 'Laterne', pg);
  const pid = await P.evaluate(() => UID);
  await P.evaluate(() => { const ch = normChar(newChar({ name: 'Sefa', cls: 'fig' })); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); queueMe(); });
  await SL.evaluate((u) => { window.__pid = u; }, pid);
  T('Nach Heldenwechsel: SL sieht Sefa, Übergabe weiter im Spielerdokument', await until(SL, () => S.table[window.__pid]?.char === 'Sefa' && (S.table[window.__pid]?.give || []).some((g) => g.n === 'Laterne'), 10000), await SL.evaluate((u) => S.table[u], pid));
  T('… Spielerdokument ohne Raum-Kennung in der Übergabe', await SL.evaluate((u) => (S.table[u].give || []).every((g) => !('camp' in g)), pid));
  await Q.evaluate(() => { giveCollect = window.__gc; });
  await P.evaluate(() => queueMe());
  T('Empfänger erhält die Laterne trotz Heldenwechsel', await until(Q, () => (cur().inv || []).some((g) => g.n === 'Laterne'), 10000), await Q.evaluate(() => cur().inv));
  T('… mit Absender Sefa', await Q.evaluate(() => /Laterne von Sefa/.test($('#mini')?.innerText || '')));
  await P.evaluate(() => queueMe());
  await sleep(2000);
  T('… genau einmal', await Q.evaluate(() => (cur().inv || []).filter((g) => g.n === 'Laterne').length === 1));
  /* Altbestand: Übergabe am Helden aus 1.9.91 reist weiter mit, ohne Doppel */
  const leg = await P.evaluate(() => { const ch = cur(); ch.play.giveOut = [{ id: 'old1', to: 'x', k: 'inv', n: 'Alt', qty: 1, kg: 0, t: Date.now() }]; const d = meDoc().give; delete ch.play.giveOut; return d.map((g) => g.id || g.n); });
  T('Altbestand am Helden (1.9.91) wird weiter gesendet', leg.includes('old1') && leg.length === 2, leg);
  T('Anderer Raum: offene Übergaben bleiben dort', await P.evaluate(() => { const c = S.camp; S.camp = 'anderer'; const n = meDoc().give.length; S.camp = c; return n === 0; }));

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
