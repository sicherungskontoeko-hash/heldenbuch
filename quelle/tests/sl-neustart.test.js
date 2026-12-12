/* C-01 (PO 12.12.): Verliert der Server Rundenstand und Kampf und lädt die SL neu, stellt ihr Gerät die Spielleitung
   und den laufenden Kampf aus der lokalen Sicherung (hb_slbak:<Raum>) wieder her. Nicht, wenn inzwischen jemand anderes
   leitet, und nicht mit einer Sicherung älter als 12 h. App-Version mit appnet.js, lokaler Broker aedes, Ports 8940/8941.
   Voraussetzung: python3 build_app.py · Aufruf: node tests/sl-neustart.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  let aedes, bsrv;
  const brokerUp = async () => { aedes = await Aedes.createBroker(); bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(8940, r)); };
  /* Server verliert alles: Broker samt gespeicherten Nachrichten neu */
  const brokerLoss = async () => { await new Promise((r) => aedes.close(r)); await new Promise((r) => { bsrv.close(() => r()); bsrv.closeAllConnections?.(); }); await sleep(300); await brokerUp(); };
  await brokerUp();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(8941, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, hero) => {
    const c = await b.newContext();
    await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:8940'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', JSON.stringify({ name: 'Test' })); window.__hbWelcomeTest = true; });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8941/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    return p;
  };
  const st = (p) => p.evaluate(() => ({ active: !!S.combat?.active, round: S.combat?.round, npcs: (S.combat?.npcs || []).length, dm: isDM(), metaDm: S.meta?.dm || null, toasts: $('#mini')?.innerText || '' }));
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', { name: 'Brann', cls: 'fig' });
  const P = await mk('P', { name: 'Ilva', cls: 'wiz' });

  /* 1. Kampf läuft, Server verliert alles, SL lädt neu */
  const code = 'c01a-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && typeof DB !== 'undefined' && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await until(P, () => !!S.meta?.dm);
  await SL.evaluate(() => { saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() }); encInsert([{ mid: Object.keys(BESTIARY)[0], n: 2 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false }); });
  T('Spieler sieht den Kampf', await until(P, () => !!S.combat?.active && (S.combat.npcs || []).length === 2));
  await P.evaluate(() => setMyInit(12));
  await sleep(800);
  await SL.evaluate(() => { const t = document.createElement('button'); t.dataset.act = 'fightGo'; document.body.appendChild(t); t.click(); t.remove(); });
  await until(SL, () => S.combat?.turn != null, 5000);
  const before = await st(SL);
  T('SL-Gerät sichert Rundenstand und Kampf', await SL.evaluate((c) => { const o = JSON.parse(localStorage.getItem('hb_slbak:' + c) || 'null'); return !!(o && o.uid === UID && o.meta?.dm === UID && o.combat?.active && o.combat.npcs.length === 2); }, code));
  T('Spielergerät sichert nichts', await P.evaluate((c) => !localStorage.getItem('hb_slbak:' + c), code));
  const pBefore = await st(P);
  await brokerLoss();
  await SL.reload();
  T('SL leitet nach Neustart wieder', await until(SL, () => typeof isDM === 'function' && isDM()), await st(SL));
  T('Kampf ist wiederhergestellt', await until(SL, () => !!S.combat?.active && (S.combat.npcs || []).length === 2 && S.combat.round === 1), await st(SL));
  const after = await st(SL);
  T('Meldungen «Spielleitung/Kampf wiederhergestellt»', /Spielleitung wiederhergestellt/.test(after.toasts) || /Kampf wiederhergestellt/.test(after.toasts), after.toasts);
  T('Rundenstand gleich wie vorher', after.round === before.round && after.npcs === before.npcs, { before, after });
  T('Spieler: Kampf unverändert, SL erkannt', await until(P, () => !!S.combat?.active && (S.combat.npcs || []).length === 2 && !!S.meta?.dm && !isDM()), { pBefore, now: await st(P) });

  /* 2. Nach dem Verlust übernimmt jemand anderes, bevor die SL neu lädt → keine Wiederherstellung */
  await brokerLoss();
  await until(P, () => typeof DB !== 'undefined' && !!DB && S.netOk !== false, 8000);
  await sleep(2500);
  const pUid = await P.evaluate(() => { metaRef().set({ dm: UID, mercy: {} }); return UID; });
  await sleep(600);
  await SL.reload();
  await until(SL, () => !!S.meta?.dm, 10000);
  await sleep(6000);
  let s2 = await st(SL);
  T('Andere SL bleibt SL', s2.metaDm === pUid && !s2.dm, s2);
  T('Alte Sicherung wird verworfen', await SL.evaluate((c) => !localStorage.getItem('hb_slbak:' + c), code));

  /* 3. Sicherung älter als 12 h → keine Wiederherstellung */
  const code3 = 'c01b-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => { leaveCamp(); joinCamp(c); }, code3);
  await until(SL, () => !!S.camp && !!DB && S.meta !== undefined);
  await sleep(1200);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await until(SL, (c) => !!localStorage.getItem('hb_slbak:' + S.camp));
  await SL.evaluate(() => { const k = 'hb_slbak:' + S.camp; const o = JSON.parse(localStorage.getItem(k)); o.t = Date.now() - 13 * 3600e3; localStorage.setItem(k, JSON.stringify(o)); });
  await brokerLoss();
  await SL.reload();
  await sleep(9000);
  const s3 = await st(SL);
  T('Alte Sicherung: keine Wiederherstellung', !s3.dm && !s3.metaDm && !/wiederhergestellt/.test(s3.toasts), s3);

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
