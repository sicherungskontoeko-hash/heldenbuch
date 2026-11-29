/* OFFLINE-15: Hinweis nach längerem unfreiwilligem Verbindungsabbruch (bekannte Einschränkung, kein Umbau).
   App-Fassung (app/www) mit echtem HBNET-Zustandswechsel; Netz und Tisch-Senden sind abgeschaltet, Zeit wird vorgestellt.
   Voraussetzung: python3 build_app.py · Aufruf: node tests/offline15.test.js */
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const FILE = path.join(__dirname, '..', 'app', 'www', 'index.html');
const out = []; const T = (n, ok, got) => { out.push(ok); console.log((ok ? '✔ ' : '✘ ') + n + (ok ? '' : '  → ' + JSON.stringify(got))); };
(async () => {
  const srv = http.createServer((q, r) => { if (q.url.split('?')[0] !== '/') { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(FILE)); });
  await new Promise((res) => srv.listen(8851, res));
  const b = await chromium.launch(); const errs = [];
  try {
    const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route((u) => !u.href.startsWith('http://127.0.0.1:8851/'), (r) => r.abort());
    await p.addInitScript(() => { localStorage.setItem('hb_dice_fx', 'aus'); window.__hbWelcomeTest = true; });
    await p.goto('http://127.0.0.1:8851/'); await p.waitForFunction(() => typeof S === 'object' && typeof HBNET === 'object' && document.querySelector('#view *'), null, { timeout: 15000 });
    await p.evaluate(() => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off; writeMe = () => {}; hpRepublish = () => {}; sendHello = () => {}; HBNET.open = () => {}; HBNET.later = () => {}; });
    /* Ablauf: offline gehen, Zeit vorstellen, wieder online; zurück kommt, ob der Hinweis erscheint */
    const run = (o) => p.evaluate(({ camp, want, ms }) => { $('#mini').innerHTML = ''; S.camp = camp; HBNET.state = 'online'; HBNET.want = want; HBNET.setState('offline'); window.__off += ms; HBNET.want = true; HBNET.setState('verbinde'); HBNET.setState('online'); const t = $('#mini').textContent; HBNET.state = 'offline'; return t; }, o);
    let t = await run({ camp: 'raum', want: true, ms: 10000 });
    T('Kurzer Abbruch (10 s): kein Hinweis', !/Wieder verbunden/.test(t), t);
    t = await run({ camp: 'raum', want: true, ms: 125000 });
    T('Langer Abbruch (2 Min.): Hinweis «Wieder verbunden» mit Dauer und Abgleich mit der SL', /Wieder verbunden/.test(t) && /2 Min\./.test(t) && /Spielleitung abgleichen/.test(t), t);
    t = await run({ camp: 'raum', want: false, ms: 600000 });
    T('Tisch selbst verlassen (stop): kein Hinweis', !/Wieder verbunden/.test(t), t);
    t = await run({ camp: '', want: true, ms: 600000 });
    T('Ohne Tisch: kein Hinweis', !/Wieder verbunden/.test(t), t);
    t = await run({ camp: 'raum', want: true, ms: 70000 });
    T('Zähler beginnt nach Rückkehr neu: erneuter langer Abbruch meldet 1 Min.', /Wieder verbunden/.test(t) && /1 Min\./.test(t), t);
    T('Keine Skriptfehler', !errs.length, errs);
  } finally { await b.close(); srv.close(); }
  const ok = out.filter(Boolean).length; console.log(ok + ' / ' + out.length + ' bestanden'); process.exit(ok === out.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
