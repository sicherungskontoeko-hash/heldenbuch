/* ChatGPT-Gesamtaudit 4.12.2026: FC-002, FC-003, FC-005, FC-008, FC-020 (App-Version mit appnet.js, lokaler Broker
   aedes, Ports 8910/8911). FC-002 Übertragung erst nach bestätigter Speicherung löschen · FC-003 verzögerte SL-Zuweisung
   nur im selben Raum · FC-005 ein Empfang gleichzeitig, Zeitlimit · FC-008 kaputter Raumlink ohne Fehler ·
   FC-020 nach dem Abmelden keine verspätete Meldung.
   Voraussetzung: python3 build_app.py · Aufruf: node tests/audit-fc.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  const aedes = await Aedes.createBroker();
  const bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(8910, r));
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(8911, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, hash = '', clock = false) => { const c = await b.newContext(); await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:8910'); localStorage.setItem('hb_dice_fx', 'aus'); window.__txSet = (v) => { let i = document.getElementById('txCode'); if (!i) { i = document.createElement('input'); i.id = 'txCode'; i.hidden = true; document.body.appendChild(i); } i.value = v; }; }); const pg = await c.newPage(); if (clock) await pg.clock.install(); pg.on('pageerror', (e) => errs.push(name + ': ' + e.message)); await pg.goto('http://localhost:8911/' + hash); if (clock) await pg.clock.runFor(800); else await pg.waitForTimeout(700); await pg.waitForFunction(() => typeof S === 'undefined' || !!document.querySelector('#view *'), null, { timeout: 20000 }); return pg; };
  /* Prüfung über ein frisches Gerät: das sendende Gerät hätte den Stand noch im eigenen Zwischenspeicher */
  const exists = async (_pg, code) => { const pg = await mk('Prüfgerät'); const r = await pg.evaluate((code) => new Promise((res) => { const off = HBDB.doc('transfer/' + code).onSnapshot((s) => { if (!s.exists) return; res(true); setTimeout(off, 0); }); setTimeout(() => res(false), 2500); }), code); await pg.context().close(); return r; };

  /* FC-008 */
  const L = await mk('Link', '#raum=%ZZ');
  let r = await L.evaluate(() => ({ camp: S.camp, view: S.view, hash: location.hash }));
  await sleep(500);
  T('FC-008 Kaputter Raumlink (%ZZ): kein Fehler, kein Raum, Link entfernt', !errs.some((e) => /URI/.test(e)) && !r.camp && r.view !== 'camp' && !r.hash, { r, errs });
  const L2 = await mk('Link2', '#raum=fc-audit-raum-k7m2');
  await L2.waitForTimeout(600);
  r = await L2.evaluate(() => ({ camp: S.camp, view: S.view }));
  T('FC-008 Gültiger Raumlink tritt weiterhin bei', r.camp === 'fc-audit-raum-k7m2' && r.view === 'camp', r);
  await L.context().close(); await L2.context().close();

  /* FC-003 */
  const A = await mk('A');
  r = await A.evaluate(async () => {
    const orig = saveMeta; window.__sm = []; saveMeta = function (p) { window.__sm.push({ camp: S.camp, dm: p && p.dm }); return orig.apply(this, arguments); };
    S.view = 'camp'; render(); document.getElementById('roomName').value = 'Audit Eins'; XA.roomNew(); const first = S.camp;
    await new Promise((x) => setTimeout(x, 200)); joinCamp('fc-audit-anderer-raum-q9');
    await new Promise((x) => setTimeout(x, 2400)); return { first, now: S.camp, calls: window.__sm, dm: S.meta.dm };
  });
  T('FC-003 Raum erstellen, sofort Wechsel: anderer Raum bekommt keine SL-Zuweisung', r.first && r.now === 'fc-audit-anderer-raum-q9' && !r.calls.length && r.dm !== (await A.evaluate(() => UID)), r);
  r = await A.evaluate(async () => {
    window.__sm = []; leaveCamp(); S.view = 'camp'; render(); document.getElementById('roomName').value = 'Audit Zwei'; XA.roomNew(); const room = S.camp;
    await new Promise((x) => setTimeout(x, 2400)); return { room, calls: window.__sm, dm: S.meta.dm === UID };
  });
  T('FC-003 Normaler Raumstart: Ersteller wird SL', r.calls.length === 1 && r.calls[0].camp === r.room && r.dm, r);
  await A.evaluate(() => leaveCamp());

  /* FC-005 */
  const B = await mk('B');
  const code5 = 'FC5' + Math.random().toString(36).slice(2, 5).toUpperCase();
  r = await B.evaluate((code) => {
    const doc0 = HBDB.doc; window.__subs = 0;
    HBDB.doc = function (p) { const d = doc0.apply(this, arguments); if (!String(p).startsWith('transfer/')) return d; const on0 = d.onSnapshot; d.onSnapshot = function () { const off = on0.apply(this, arguments); window.__subs++; let once = false; return () => { if (!once) { once = true; window.__subs--; } return off(); }; }; return d; };
    window.__n0 = Object.keys(S.chars).length; S.view = 'camp'; render(); __txSet(code); XA.txRecv(); XA.txRecv(); return true;
  }, code5);
  await B.waitForTimeout(2200);
  const subs = await B.evaluate(() => window.__subs);
  await A.evaluate(async (code) => { await HBDB.doc('transfer/' + code).set({ heldenbuch: 1, chars: [Object.assign(sampleChar(), { id: 'txfc5', name: 'Doppelklick' })], hb: [], t: Date.now() }); }, code5);
  await B.waitForTimeout(2500);
  r = await B.evaluate(() => ({ added: Object.keys(S.chars).length - window.__n0, names: Object.values(S.chars).filter((c) => c.name === 'Doppelklick').length }));
  T('FC-005 Zweimal «Empfangen»: nur ein aktiver Empfang', subs <= 1, { subs });
  T('FC-005 Zweimal «Empfangen»: Held genau einmal übernommen', r.added === 1 && r.names === 1, r);
  T('FC-002 Erfolgreicher Empfang: Übertragung danach gelöscht', !(await exists(A, code5)));

  /* FC-005 Zeitlimit (mit Playwright-Uhr) */
  const C = await mk('C', '', true);
  r = await C.evaluate(() => { S.view = 'camp'; render(); __txSet('NIXDA9'); XA.txRecv(); return true; });
  await C.clock.runFor(121000);
  r = await C.evaluate(() => ({ stop: txRecvStop, msg: S.log.some((e) => /Nichts empfangen/.test(e.detail || '')) }));
  T('FC-005 Nach dem Zeitlimit: Empfang beendet, Hinweis «Nichts empfangen»', r.stop === null && r.msg, r);
  await C.context().close();

  /* FC-002 Speicherung scheitert: Übertragung bleibt, erneuter Empfang klappt */
  const code2 = 'FC2' + Math.random().toString(36).slice(2, 5).toUpperCase();
  await A.evaluate(async (code) => { await HBDB.doc('transfer/' + code).set({ heldenbuch: 1, chars: [Object.assign(sampleChar(), { id: 'txfc2', name: 'Speicherprobe' })], hb: [], t: Date.now() }); }, code2);
  await B.evaluate((code) => {
    window.__put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (this.name === 'data') throw new DOMException('quota', 'QuotaExceededError'); return window.__put.call(this, v, k); };
    __txSet(code); XA.txRecv();
  }, code2);
  await B.waitForTimeout(3000);
  r = await B.evaluate(() => ({ err: S.saveErr, msg: S.log.some((e) => /Code bleibt gültig/.test(e.detail || '')) }));
  T('FC-002 Speicherung scheitert: Hinweis «Code bleibt gültig»', r.err && r.msg, r);
  T('FC-002 Speicherung scheitert: Übertragung bleibt erhalten', await exists(A, code2));
  await B.evaluate(() => { IDBObjectStore.prototype.put = window.__put; for (const id of Object.keys(S.chars)) if (S.chars[id].name === 'Speicherprobe') delete S.chars[id]; });
  await B.evaluate((code) => { __txSet(code); XA.txRecv(); }, code2);
  await B.waitForTimeout(3500);
  r = await B.evaluate(() => ({ err: S.saveErr, n: Object.values(S.chars).filter((c) => c.name === 'Speicherprobe').length }));
  T('FC-002 Erneuter Empfang nach behobenem Speicher: gespeichert und übernommen', !r.err && r.n === 1, r);
  T('FC-002 Erneuter Empfang: Übertragung danach gelöscht', !(await exists(A, code2)));

  /* FC-020 */
  const code20 = 'FC20' + Math.random().toString(36).slice(2, 5).toUpperCase();
  await B.evaluate((code) => {
    window.__late = 0; const o = hbOpen; let armed = true;
    hbOpen = async function () { if (armed && window.__off20) { armed = false; window.__off20(); } await new Promise((x) => setTimeout(x, 300)); return o.apply(this, arguments); };
    window.__off20 = HBDB.doc('transfer/' + code).onSnapshot((s) => { if (s.exists) window.__late++; });
  }, code20);
  await B.waitForTimeout(1800);
  await A.evaluate(async (code) => { await HBDB.doc('transfer/' + code).set({ x: 1 }); }, code20);
  await B.waitForTimeout(1500);
  r = await B.evaluate(() => window.__late);
  T('FC-020 Abmelden während des Entschlüsselns: keine verspätete Meldung', r === 0, r);
  await A.evaluate(async (code) => { await HBDB.doc('transfer/' + code).delete(); }, code20);

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
