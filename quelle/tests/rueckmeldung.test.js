/* Rückmeldung (PO 29.11.): Erfassen mit Art und Absender, Prüfung fremder Einträge im Spielerdokument,
   Sammeln nur bei der Spielleitung, Gesamttext nach Zeit, sichere Anzeige. Ohne Netz (index.html).
   Aufruf: node tests/rueckmeldung.test.js [pfad/zur/app.html] */
const { chromium } = require('playwright'); const path = require('path');
const target = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const out = []; const T = (n, ok, got) => { out.push(ok); console.log((ok ? '✔ ' : '✘ ') + n + (ok ? '' : '  → ' + JSON.stringify(got))); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  try {
    const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('heldenbuch_player', 'Mia'); window.__hbWelcomeTest = true; });
    await p.goto('file://' + target); await p.waitForFunction(() => typeof S === 'object' && document.querySelector('#view *'), null, { timeout: 15000 });
    await p.evaluate(() => { const ch = normChar(newChar({ name: 'Lyra', cls: 'rog', level: 3 })); S.chars[ch.id] = ch; S.cur = ch.id; S.view = 'sheet'; render(); });
    T('Menüeintrag «💬 Rückmeldung» vorhanden', await p.evaluate(() => { XA.more(); const ok = !!document.querySelector('[data-act="stOpen"]') && /Rückmeldung/.test(document.body.innerHTML); XA.more(); return ok; }));
    let r = await p.evaluate(() => { XA.stOpen(); XA.stKind(null, 'wunsch'); $('#stX').value = 'Bitte grössere Knöpfe'; XA.stAdd(); const L = stLoad(), e = L[L.length - 1]; return { k: e.k, by: e.by, id: typeof e.id, x: e.x, w: e.w, title: $('#modal .dph b').textContent }; });
    T('Erfassen: Art, Absender (Spielername und Held), Kennung, Ort', r.k === 'wunsch' && r.by === 'Mia (Lyra)' && r.id === 'string' && /Bogen/.test(r.w) && r.title === 'Rückmeldung', r);
    T('Eigene Rückmeldung reist im Spielerdokument mit (ohne Absender, Länge begrenzt)', await p.evaluate(() => { const fb = meDoc().fb; return fb.length === 1 && fb[0].k === 'wunsch' && fb[0].x === 'Bitte grössere Knöpfe' && !('by' in fb[0]); }));
    r = await p.evaluate(() => { const v = playerDoc({ char: 'Tor', pl: 'Ben', fb: [{ id: 'ok1', t: 1000, k: 'bug', x: 'Knopf fehlt', w: 'Bogen' }, { id: 'ok2', t: 2000, k: 'bösartig', x: 'falsche Art' }, { id: '__proto__', t: 3000, k: 'bug', x: 'Proto' }, { t: 4000, k: 'bug', x: 'ohne Kennung' }, { id: 'lang', t: 5000, k: 'bug', x: 'x'.repeat(5000) }] }); return v.fb ? v.fb.map((f) => f.id) : 'Feld verworfen'; });
    T('Fremde Rückmeldungen geprüft: unbekannte Art, Prototyp-Kennung, fehlende Kennung oder Übergrösse fallen weg', JSON.stringify(r) === JSON.stringify(['ok1']) || r === 'Feld verworfen', r);
    r = await p.evaluate(() => { S.camp = 'raum'; UID = 'u-sl'; S.meta = { dm: 'andere-sl', mercy: {} }; const tab = { u2: playerDoc({ char: 'Tor', pl: 'Ben', fb: [{ id: 'a1', t: 1000, k: 'bug', x: 'Knopf fehlt', w: 'Bogen' }] }) }; fbCollect(tab); const asPlayer = fbLoad('raum').length; S.meta.dm = UID; fbCollect(tab); fbCollect(tab); return { asPlayer, asDM: fbLoad('raum').length }; });
    T('Sammeln nur auf dem Gerät der Spielleitung, ohne Doppelte', r.asPlayer === 0 && r.asDM === 1, r);
    /* Testabend 16.12.: bis 100 Rückmeldungen je Mitspieler reisen mit und landen bei der SL */
    r = await p.evaluate(() => { const fb = Array.from({ length: 80 }, (_, i) => ({ id: 'm' + i, t: 10000 + i, k: 'hinweis', x: 'Punkt ' + i, w: 'Bogen' })); const tab = { u3: playerDoc({ char: 'Kai', pl: 'Noa', fb }) }; const sent = (tab.u3.fb || []).length; fbCollect(tab); const got = fbLoad('raum').filter((x) => x.uid === 'u3').length; localStorage.setItem(FB_KEY('raum'), JSON.stringify(fbLoad('raum').filter((x) => x.uid !== 'u3'))); return { sent, got }; });
    T('80 Rückmeldungen eines Mitspielers kommen alle bei der SL an', r.sent === 80 && r.got === 80, r);
    r = await p.evaluate(() => { const t = stText(); const lines = t.split('\n').slice(1); return { t, order: lines.length === 2 && /Ben \(Tor\)/.test(lines[0]) && /Mia \(Lyra\)/.test(lines[1]) }; });
    T('Gesamttext: alle Einträge nach Zeit, mit Absender, Art und Ort', r.order && /🐞 Fehler/.test(r.t) && /💡 Wunsch/.test(r.t) && /Tisch raum/.test(r.t), r.t);
    r = await p.evaluate(() => { fbCollect({ u3: playerDoc({ char: '<img src=x onerror=window.__hack=1>', pl: 'X', fb: [{ id: 'h1', t: 9000, k: 'bug', x: '<script>window.__hack=2</script><img src=x onerror=window.__hack=3>', w: '<b>' }] }) }); XA.stOpen(); return { hack: window.__hack || 0, img: !!document.querySelector('#modal img'), dm: /Vom Tisch \(2\)/.test($('#modal').textContent) }; });
    T('Fremder Text wird nie als HTML ausgeführt; SL sieht «Vom Tisch»', r.hack === 0 && !r.img && r.dm, r);
    T('Keine Skriptfehler', !errs.length, errs);
  } finally { await b.close(); }
  const ok = out.filter(Boolean).length; console.log(ok + ' / ' + out.length + ' bestanden'); process.exit(ok === out.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
