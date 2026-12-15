/* Korrekturen aus der Grossrunde (4 simulierte Spielabende, PO 7.12.):
   R1-01 kein verschluckter Tipp nach Texteingabe · R4-02 Monstertreffer ohne Ziel meldet sich · R4-01 Tippfehler im TP-Feld
   tötet nicht ohne Rückfrage, ↶ bleibt beim gefallenen Helden erreichbar · R1-03 Schadensabfrage aus beendetem Kampf oder vor
   langer Rast wird verworfen · R1-04 Gruppenrast lang fragt · R4-05 sofort neu verbinden, Anzeige «offline» · R4-03 ältere
   Sicherung macht den neueren Stand nicht inaktiv · Legende «ÜB» · Konzentrationswurf trotz ungültiger eigener Würfelzahl.
   Aufruf: node tests/grossrunde-fixes.test.js [index.html] */
const { chromium } = require('playwright'); const path = require('path');
const target = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'index.html'));
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info))); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_w3d', '0'); });
  await p.goto('file://' + target); await p.waitForTimeout(500);
  await p.waitForFunction(() => typeof S === 'undefined' || !!document.querySelector('#view *'), null, { timeout: 20000 });
  const W = (ms) => p.waitForTimeout(ms);
  const tap = async (act, arg, extra) => { await p.evaluate(([act, arg, extra]) => { document.querySelector('#tbtn')?.remove(); const b = document.createElement('button'); b.id = 'tbtn'; b.dataset.act = act; if (arg !== undefined) b.dataset.arg = arg; Object.assign(b.dataset, extra || {}); b.textContent = 'x'; document.querySelector('#view').prepend(b); }, [act, arg, extra]); await p.click('#tbtn'); await W(150); };
  const fresh = (o) => p.evaluate((o) => { Object.keys(S.chars).forEach((k) => delete S.chars[k]); const c = o ? normChar(newChar(o)) : sampleChar(); S.chars[c.id] = c; S.cur = c.id; S.view = 'sheet'; S.mg = 'kampf'; S.camp = ''; S.combat = null; S.log = []; S.hitPend = null; S.hitQ = []; orbPrompt(''); hlSetLevel('std'); render(); }, o);
  const mini = () => p.evaluate(() => document.querySelector('#mini').textContent);

  /* ---- R1-01: Name eintippen, direkt Klasse antippen ---- */
  await fresh({ name: 'Neu', cls: 'fig', species: 'human' });
  const st = await p.evaluate(() => { S.view = 'build'; for (let s = 0; s < 9; s++) { S.step = s; render(); if (document.querySelector('button[data-act="setCls"][data-arg="bar"]') && document.querySelector('#view input[type="text"]')) return s; } return -1; });
  const nameSel = await p.evaluate(() => { const i = [...document.querySelectorAll('#view input[type="text"]')].find((x) => x.offsetParent); if (!i) return null; i.id = i.id || 'tname'; return '#' + i.id; });
  if (nameSel) { await p.fill(nameSel, 'Grosha'); await p.click('button[data-act="setCls"][data-arg="bar"]'); await W(250); }
  let r = await p.evaluate(() => ({ cls: cur().cls, name: cur().name }));
  T('R1-01: Name tippen, dann direkt «Barbar»: Klasse wechselt beim ersten Tipp', st >= 0 && nameSel && r.cls === 'bar', { st, nameSel, r });

  /* ---- R4-02: Monstertreffer ohne Ziel ---- */
  await fresh();
  await p.evaluate(() => { $('#mini').innerHTML = ''; S.npcA = { name: 'Goblin: Krummsäbel', dmg: '1W6+2', dtype: 'Hieb', nat: 12, total: 15, tgt: '' }; XA.npcHit(); });
  await W(100);
  T('R4-02: Treffer ohne Ziel meldet «Kein Ziel gewählt»', /Kein Ziel gewählt/.test(await mini()), await mini());
  /* Nutzertests Runde 2: ohne Ziel bleibt der Gegnerangriff offen (Ziel wählen, dann «Treffer») – künstlich gesetzten Angriff hier schliessen */
  await p.evaluate(() => { S.npcA = null; });

  /* ---- R4-01: Tippfehler im TP-Feld ---- */
  await fresh();
  await p.evaluate(() => { S.hpOpen = true; render(); });
  await p.fill('#hpAmt', '200'); await p.click('[data-act="hp"][data-arg="dmg"]'); await W(150);
  let d = await p.evaluate(() => document.querySelector('#ynDlg .dlg')?.textContent || '');
  T('R4-01: 200 Schaden fragt nach (massiver Schaden, sofortiger Tod)', /200 Schaden eintragen\?/.test(d) && /stirbt sofort/.test(d), d);
  await p.click('#ynDlg [data-yn="0"]'); await W(150);
  r = await p.evaluate(() => ({ hp: cur().play.hp, dead: !!cur().play.dead }));
  T('R4-01: «Nein» lässt den Helden unverändert', !r.dead && (r.hp == null || r.hp > 0), r);
  await p.evaluate(() => { S.hpOpen = true; render(); });
  await p.fill('#hpAmt', '5'); await p.click('[data-act="hp"][data-arg="dmg"]'); await W(150);
  T('R4-01: normaler Schaden ohne Rückfrage', await p.evaluate(() => !document.querySelector('#ynDlg .dlg') && cur().play.hp === derive(cur(), S.hb).hpMax - 5));
  r = await p.evaluate(() => { const ch = cur(); ch.play.dead = true; render(); const u = document.querySelector('.sheet.fallen .udo button'); return u ? getComputedStyle(u).pointerEvents : 'kein ↶'; });
  T('R4-01: ↶ beim gefallenen Helden anklickbar', r === 'auto', r);
  await p.evaluate(() => { cur().play.dead = false; render(); });

  /* ---- R1-03: Schadensabfrage aus beendetem Kampf ---- */
  await fresh();
  r = await p.evaluate(() => { S.combat = { id: 'k1', active: true, round: 1, npcs: [] }; hitPrompt({ cid: S.cur, by: 'Goblin', amount: 6, dtype: 'Hieb', t: Date.now() }); const open = !!S.hitPend; S.combat = { id: 'k1', active: false }; hitCheck(); return { open, after: !!S.hitPend, prompt: (document.querySelector('#prompt')?.textContent || '').length }; });
  T('R1-03: Kampfende verwirft die offene Schadensabfrage', r.open && !r.after && /Schaden verworfen/.test(await mini()), r);
  r = await p.evaluate(() => { S.combat = { id: 'k2', active: true, round: 1, npcs: [] }; hitPrompt({ cid: S.cur, by: 'Wolf', amount: 4, dtype: 'Stich', t: Date.now() }); S.combat = null; const hp0 = cur().play.hp; const b = document.querySelector('#prompt [data-act="hitApply"][data-arg="1"]'); return { b: !!b, hp0 }; });
  if (r.b) { await p.click('#prompt [data-act="hitApply"][data-arg="1"]'); await W(150); }
  r = await p.evaluate(() => ({ hp: cur().play.hp, max: derive(cur(), S.hb).hpMax }));
  T('R1-03: «Voll» nach Kampfende trägt keinen Schaden mehr ein', r.hp == null || r.hp === r.max, r);
  r = await p.evaluate(() => { S.combat = { id: 'k3', active: true, round: 1, npcs: [] }; hitPrompt({ cid: S.cur, by: 'Ork', amount: 7, dtype: 'Hieb', t: Date.now() }); S.combat = null; doRest(cur(), 'long', true); return !!S.hitPend; });
  T('R1-03: lange Rast verwirft offene Schadensabfrage', r === false, r);

  /* ---- R1-04: Gruppenrast lang fragt ---- */
  await fresh();
  await p.evaluate(() => { S.camp = 'raum'; UID = 'sl'; S.meta = { dm: 'sl', mercy: {} }; S.table = {}; });
  await tap('grpRest', 'long');
  d = await p.evaluate(() => document.querySelector('#ynDlg .dlg')?.textContent || '');
  T('R1-04: «Lange Rast für die ganze Gruppe?» mit Rückfrage', /Lange Rast für die ganze Gruppe\?/.test(d), d);
  if (d) { await p.click('#ynDlg [data-yn="0"]'); await W(100); }
  T('R1-04: «Nein» rastet nicht', await p.evaluate(() => !(S.meta.rest && S.meta.rest.kind === 'long')));
  await p.evaluate(() => { S.camp = ''; S.meta = { dm: null, mercy: {} }; });

  /* ---- R4-05: sofort neu verbinden, Anzeige offline (nur in der App-Fassung mit Online-Tisch) ---- */
  const pa = await ctx.newPage(); pa.on('pageerror', (e) => errs.push('app: ' + e.message));
  await pa.goto('file://' + path.resolve(__dirname, '..', 'app', 'Heldenbuch.html')); await pa.waitForTimeout(800);
  await pa.waitForFunction(() => typeof HBNET === 'object' && !!document.querySelector('#view *'), null, { timeout: 20000 });
  r = await pa.evaluate(async () => { let opened = 0; const o = HBNET.open; HBNET.open = () => { opened++; }; HBNET.want = true; HBNET.ws = null; HBNET.state = 'offline'; HBNET.retry = 5; window.dispatchEvent(new Event('online')); const res = { opened, retry: HBNET.retry }; HBNET.open = o; return res; });
  T('R4-05: Netz zurück → sofort neuer Verbindungsversuch', r.opened === 1 && r.retry === 0, r);
  r = await pa.evaluate(async () => { const o = HBNET.open; HBNET.open = () => {}; S.camp = 'raum'; HBNET.want = true; HBNET.state = 'online'; HBNET.setState('offline'); const early = !!document.getElementById('netPill'); await new Promise((res) => setTimeout(res, 2300)); const late = document.getElementById('netPill')?.textContent || ''; HBNET.setState('online'); const gone = !document.getElementById('netPill'); HBNET.want = false; HBNET.state = 'offline'; S.camp = ''; HBNET.open = o; return { early, late, gone }; });
  T('R4-05: Anzeige «offline» erst nach 2 s, verschwindet wieder', !r.early && /offline/.test(r.late) && r.gone, r);
  await pa.close();

  /* ---- R4-03: ältere Sicherung ---- */
  await fresh({ name: 'Brann', cls: 'fig', species: 'dwarf' });
  r = await p.evaluate(() => { const ch = cur(); const old = JSON.parse(JSON.stringify(ch)); old.updated = Date.now() - 3600e3; old.play.hp = 3; ch.updated = Date.now(); const id = ch.id; const res = importJson(JSON.stringify({ heldenbuch: 1, chars: [old] })); const all = Object.values(S.chars).map((c) => c.name); return { res, active: S.cur === id, names: all }; });
  T('R4-03: ältere Sicherung als datierte Kopie, aktueller Stand bleibt aktiv', r.active && r.names.length === 2 && r.names.some((n) => /^Brann \(Sicherung vom /.test(n)) && /Ältere Sicherung geladen/.test(await mini()), r);

  /* ---- Legende ÜB ---- */
  T('R3-04: Legende im Aktionsmenü erklärt ÜB', await p.evaluate(() => { const s = [...document.scripts].map((x) => x.textContent).join(''); return /ÜB = Übungsbonus/.test(s); }));

  /* ---- Konzentration trotz ungültiger eigener Würfelzahl ---- */
  await fresh();
  r = await p.evaluate(() => { localStorage.setItem('hb_echt', '1'); const ch = cur(); ch.play.conc = { id: 'bless', name: 'Segnen' }; S.echtV = '25'; concCheck(ch, 4); const res = { conc: !!ch.play.conc || S.log.some((e) => /Konzentration/.test(e.label)), logged: S.log.some((e) => /Konzentration Segnen/.test(e.label)) }; localStorage.removeItem('hb_echt'); S.echtV = ''; return res; });
  T('Konzentrationswurf wird gewürfelt, auch wenn eine ungültige eigene Zahl im Feld steht', r.logged, r);

  T('Keine Skriptfehler', errs.length === 0, errs);
  await b.close(); console.log(pass + ' / ' + (pass + fail) + ' bestanden'); process.exit(fail ? 1 : 0);
})();
