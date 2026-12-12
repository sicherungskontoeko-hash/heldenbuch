/* Begleiterzüge (PO 12.12., Liste «Nach dem Spielabend»): Ist der eigene Begleiter am Zug, beendet der Besitzer dessen Zug;
   Ross und Wildgefährte teilen die Initiative des Besitzers und kommen direkt nach ihm;
   Monsterangriffe der SL können Begleiter in der Initiative treffen, der Treffer kommt beim Besitzer zum Eintragen auf den
   Begleiter (nicht auf den Helden). Lokaler Broker aedes, Ports 8960/8961.
   Voraussetzung: python3 build_app.py · Aufruf: node tests/begleiterzug.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  let aedes, bsrv;
  const brokerUp = async () => { aedes = await Aedes.createBroker(); bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(8960, r)); };
  /* Server verliert alles: Broker samt gespeicherten Nachrichten neu */
  const brokerLoss = async () => { await new Promise((r) => aedes.close(r)); await new Promise((r) => { bsrv.close(() => r()); bsrv.closeAllConnections?.(); }); await sleep(300); await brokerUp(); };
  await brokerUp();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(8961, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, hero) => {
    const c = await b.newContext();
    await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:8960'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', JSON.stringify({ name: 'Test' })); window.__hbWelcomeTest = true; });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8961/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    return p;
  };
  const st = (p) => p.evaluate(() => ({ active: !!S.combat?.active, round: S.combat?.round, npcs: (S.combat?.npcs || []).length, dm: isDM(), metaDm: S.meta?.dm || null, toasts: $('#mini')?.innerText || '' }));
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', { name: 'Brann', cls: 'fig' });
  const P = await mk('P', { name: 'Ilva', cls: 'rgr' });
  await P.evaluate(() => { const ch = cur(); ch.comps = [{ t: 'mastiff', name: 'Grimm', hp: null }]; commit(false); });
  const code = 'bz-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await until(P, () => !!S.meta?.dm);
  await SL.evaluate(() => { saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() }); encInsert([{ mid: Object.keys(BESTIARY)[0], n: 1 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false }); });
  await until(P, () => !!S.combat?.active && (S.combat.npcs || []).length === 1);
  await P.evaluate(() => setMyInit(15));
  await P.evaluate(() => { S.view = 'sheet'; S.mg = 'begleiter'; render(); document.querySelector('[data-act="compInit"]').click(); });
  T('Begleiter steht in der Initiative', await until(SL, () => (S.combat.npcs || []).some((n) => n.ally && n.compId && n.ac > 0)), await SL.evaluate(() => S.combat.npcs));
  const compKey = await SL.evaluate(() => 'n:' + S.combat.npcs.find((n) => n.ally).id);
  await SL.evaluate(() => { const t = document.createElement('button'); t.dataset.act = 'fightGo'; document.body.appendChild(t); t.click(); t.remove(); });
  await until(SL, () => S.combat?.turn != null, 5000);
  await SL.evaluate((k) => saveCombat(Object.assign({}, S.combat, { turn: k, t: Date.now() })), compKey);
  T('Besitzer sieht «Begleiterzug beenden»', await until(P, () => /Dein Begleiter ist am Zug/.test($('#turnbar')?.innerText || '') && !!document.querySelector('#turnbar [data-act="turnEnd"][data-comp]')), await P.evaluate(() => $('#turnbar')?.innerText));
  await SL.waitForFunction((k) => S.combat.turn === k, compKey, { timeout: 6000 }).catch(() => {});
  T('SL sieht «Weiter ▸», kein «Begleiterzug beenden»', await SL.evaluate(() => { paintTurn(); return !document.querySelector('#turnbar [data-comp]') && /Weiter/.test($('#turnbar').innerText); }));
  const pTurn0 = await P.evaluate(() => JSON.stringify(cur().play.turn));
  await P.evaluate(() => document.querySelector('#turnbar [data-act="turnEnd"][data-comp]').click());
  T('Begleiterzug endet, nächster ist am Zug', await SL.waitForFunction((k) => S.combat.turn && S.combat.turn !== k, compKey, { timeout: 6000 }).then(() => true, () => false));
  await P.waitForFunction((k) => S.combat.turn !== k, compKey, { timeout: 6000 }).catch(() => {});
  await sleep(300);
  const pNow = await P.evaluate(() => ({ turn: JSON.stringify(cur().play.turn), mine: S.combat.turn === 'p:' + UID }));
  /* Ist danach der Held selbst dran, beginnt sein Zug regulär neu – dann gibt es nichts zu vergleichen */
  T('Eigener Zugstand unverändert', pNow.mine || pNow.turn === pTurn0, { pTurn0, pNow });
  /* Monsterangriff auf den Begleiter */
  const tg = await SL.evaluate(() => npcTargets().map((x) => x.k + '|' + x.name));
  T('SL kann den Begleiter als Ziel wählen', tg.some((x) => x.startsWith('c:') && /Grimm/.test(x)), tg);
  const hp0 = await P.evaluate(() => ({ hero: cur().play.hp, comp: compHpValue(cur().comps[0], compStat(derive(cur(), S.hb), cur().comps[0])) }));
  await SL.evaluate(() => { const k = npcTargets().find((x) => x.k.startsWith('c:')).k; S.npcA = { fightId: S.combat.id, name: 'Wolf: Biss', dmg: '5', dtype: 'Stich', total: 18, nat: 12, bonus: 4, tgt: k }; XA.npcHit(); });
  T('Besitzer bekommt den Treffer für den Begleiter', await until(P, () => /trifft Grimm: 5 Stich/.test($('#prompt')?.innerText || '')), await P.evaluate(() => ({ pr: $('#prompt')?.innerText, hits: S.combat.hits, turn: S.combat.turn })));
  await P.evaluate(() => document.querySelector('#prompt [data-act="hitApply"][data-arg="1"]').click());
  await sleep(400);
  const hp1 = await P.evaluate(() => ({ hero: cur().play.hp, comp: compHpValue(cur().comps[0], compStat(derive(cur(), S.hb), cur().comps[0])) }));
  T('Begleiter verliert 5 TP, Held nicht', hp1.comp === hp0.comp - 5 && hp1.hero === hp0.hero, { hp0, hp1 });
  T('Kein zweites Angebot nach Neuladen', await (async () => { await P.reload(); await until(P, () => typeof S !== 'undefined' && !!S.combat?.active); await sleep(1500); return !/trifft Grimm/.test(await P.evaluate(() => $('#prompt')?.innerText || '')); })());

  /* PO 12.12.: Ross/Wildgefährte teilen die Initiative des Besitzers (SRD 5.2.1 Find Steed), kommen direkt nach ihm */
  await P.evaluate(() => { const ch = cur(); ch.comps.push({ t: 'w-wolf', name: 'Fang', hp: null }); commit(false); S.view = 'sheet'; S.mg = 'begleiter'; render(); });
  T('Hinweis «Teilt deine Initiative»', await P.evaluate(() => /Teilt deine Initiative/.test(document.getElementById('compBlk')?.innerText || '')));
  await P.evaluate(() => [...document.querySelectorAll('[data-act="compInit"]')].find((b) => !b.disabled).click());
  T('Wolf steht direkt nach dem Besitzer', await until(SL, () => { const o = order(); const i = o.findIndex((x) => /^Fang/.test(x.name)); return i > 0 && o[i - 1].key.startsWith('p:') && o[i].after === o[i - 1].key; }), await SL.evaluate(() => order().map((x) => x.name + ':' + x.v)));
  T('… mit derselben Initiative, ohne eigenen Wurf', await SL.evaluate(() => { const o = order(); const i = o.findIndex((x) => /^Fang/.test(x.name)); return o[i].v === o[i - 1].v; }));
  T('Eigener Begleiter (nicht geteilt) würfelt weiter selbst', await SL.evaluate(() => !S.combat.npcs.find((n) => /^Grimm/.test(n.name)).after));

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
