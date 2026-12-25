/* Übertragung verschiebt (PO 12.12.): Empfänger bestätigt (transfer/<Code>/got), Sendegerät fragt «Hier entfernen?»;
   Ja entfernt den Helden (am Tisch: Tisch verlassen), Nein behält ihn; Bestätigung überlebt einen Neustart des Senders.
   App-Version mit appnet.js, lokaler Broker aedes, Ports 8920/8921.
   Voraussetzung: python3 build_app.py · Aufruf: node tests/uebertragung.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  const aedes = await Aedes.createBroker();
  const bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(8920, r));
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(8921, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mkCtx = async () => { const c = await b.newContext(); await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:8920'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); window.__hbWelcomeTest = true; window.__txSet = (v) => { let i = document.getElementById('txCode'); if (!i) { i = document.createElement('input'); i.id = 'txCode'; i.hidden = true; document.body.appendChild(i); } i.value = v; }; }); return c; };
  const open = async (c, name) => { const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(name + ': ' + e.message)); await pg.goto('http://localhost:8921/'); await pg.waitForTimeout(700); await pg.waitForFunction(() => typeof S === 'undefined' || !!document.querySelector('#view *'), null, { timeout: 20000 }); return pg; };
  const hero = (pg, name) => pg.evaluate((name) => { const h = normChar(newChar({ cls: 'fig', name })); S.chars[h.id] = h; S.cur = h.id; persist('c', h.id); S.view = 'camp'; render(); return h.id; }, name);
  const send = (pg) => pg.evaluate(() => { XA.txSend(null, null, null, cur()); return S.txCode; });
  const recv = async (pg, code) => { await pg.evaluate((code) => { S.view = 'camp'; render(); __txSet(code); XA.txRecv(); }, code); };
  const yn = (pg) => pg.evaluate(() => { const d = document.getElementById('ynDlg'); return d && !d.hidden ? d.textContent : ''; });

  /* 1. Ja: Held wird auf dem Sendegerät entfernt */
  const cA = await mkCtx(), A = await open(cA, 'A');
  const cB = await mkCtx(), B = await open(cB, 'B');
  const idA = await hero(A, 'Kerr');
  let code = await send(A);
  T('Senden merkt sich den offenen Code', await A.evaluate((code) => JSON.parse(localStorage.getItem('hb_txOut') || 'null')?.code === code, code), code);
  await sleep(600);
  await recv(B, code);
  await sleep(3500);
  T('Empfänger hat den Helden', await B.evaluate(() => Object.values(S.chars).some((c) => c.name === 'Kerr')));
  let q = await yn(A);
  T('Sendegerät fragt «Hier entfernen?»', /Kerr ist jetzt auf dem anderen Gerät\. Hier entfernen\?/.test(q), q);
  await A.evaluate(() => document.querySelector('#ynDlg [data-yn="1"]').click());
  await sleep(300);
  let r = await A.evaluate((id) => ({ gone: !S.chars[id], out: localStorage.getItem('hb_txOut') }), idA);
  T('Ja: Held auf dem Sendegerät entfernt, offener Code gelöscht', r.gone && !r.out, r);

  /* 2. Nein: Held bleibt */
  const idA2 = await hero(A, 'Mira');
  code = await send(A);
  await sleep(600);
  await recv(B, code);
  await sleep(3500);
  q = await yn(A);
  await A.evaluate(() => document.querySelector('#ynDlg [data-yn="0"]').click());
  await sleep(200);
  T('Nein: Held bleibt auf dem Sendegerät', /Mira/.test(q) && (await A.evaluate((id) => !!S.chars[id], idA2)), q);

  /* 3. Sender war beim Empfang zu: Frage beim nächsten Start */
  const idA3 = await hero(A, 'Pip');
  code = await send(A);
  await sleep(800);
  await A.close();
  await recv(B, code);
  await sleep(3500);
  const A2 = await open(cA, 'A2');
  await sleep(3500);
  q = await yn(A2);
  T('Sender war geschlossen: Frage kommt beim nächsten Start', /Pip ist jetzt auf dem anderen Gerät/.test(q), q);
  await A2.evaluate(() => document.querySelector('#ynDlg [data-yn="1"]').click());
  await sleep(300);
  T('… und Ja entfernt ihn', await A2.evaluate((id) => !S.chars[id], idA3));

  /* 4. Ohne Empfang keine Frage */
  await hero(A2, 'Lyra');
  await send(A2);
  await sleep(2500);
  T('Ohne Empfang: keine Frage, Held bleibt', !(await yn(A2)) && (await A2.evaluate(() => Object.values(S.chars).some((c) => c.name === 'Lyra'))));

  /* 5. D-01 (Grossaudit): seit dem Senden weitergespielt → Warnung, Vorgabe «Behalten» */
  const idN = await hero(A2, 'Nora');
  code = await send(A2);
  await sleep(600);
  await A2.evaluate(() => { coinsOf(cur()).gm = 500; commit(); });
  await recv(B, code);
  await sleep(3500);
  q = await yn(A2);
  const focus = await A2.evaluate(() => document.activeElement?.dataset?.yn);
  T('D-01 Seit dem Senden verändert: Sendegerät warnt, Vorgabe Behalten', /Nora hat sich hier seit dem Senden verändert/.test(q) && /Behalten/.test(q) && focus === '0', { q, focus });
  await A2.evaluate(() => document.querySelector('#ynDlg [data-yn="0"]').click());
  await sleep(200);
  T('… Behalten lässt den neueren Stand hier', await A2.evaluate((id) => +S.chars[id]?.coins?.gm === 500 || +coinsOf(S.chars[id]).gm === 500, idN));

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
