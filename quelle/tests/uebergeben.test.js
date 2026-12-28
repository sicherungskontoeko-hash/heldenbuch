/* PL-05/FC-04 Gegenstand übergeben und PL-06 Gruppenrast-Übersicht (PO 12.12.): Ausrüstung (Teilmenge) und magischer
   Gegenstand gehen von einem Spieler an einen anderen, genau einmal (auch nach Neuladen), beim Geber sofort weg und ohne ↶
   über die Übergabe; die SL sieht nach einer Gruppenrast je Held «erhalten», TP, Trefferwürfel und Zauberplätze.
   Lokaler Broker aedes, Ports 8970/8971. Voraussetzung: python3 build_app.py · Aufruf: node tests/uebergeben.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  let aedes, bsrv;
  const brokerUp = async () => { aedes = await Aedes.createBroker(); bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(8970, r)); };
  /* Server verliert alles: Broker samt gespeicherten Nachrichten neu */
  const brokerLoss = async () => { await new Promise((r) => aedes.close(r)); await new Promise((r) => { bsrv.close(() => r()); bsrv.closeAllConnections?.(); }); await sleep(300); await brokerUp(); };
  await brokerUp();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(8971, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, hero) => {
    const c = await b.newContext();
    await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:8970'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', JSON.stringify({ name: 'Test' })); window.__hbWelcomeTest = true; });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8971/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    return p;
  };
  const st = (p) => p.evaluate(() => ({ active: !!S.combat?.active, round: S.combat?.round, npcs: (S.combat?.npcs || []).length, dm: isDM(), metaDm: S.meta?.dm || null, toasts: $('#mini')?.innerText || '' }));
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', { name: 'Brann', cls: 'fig' });
  const P = await mk('P', { name: 'Ilva', cls: 'wiz' });
  const Q = await mk('Q', { name: 'Kerr', cls: 'fig' });
  const mi = await P.evaluate(() => { const ch = cur(); const k = Object.keys(MAGIC_ITEMS)[0]; ch.inv = [{ n: 'Seil (15 m)', qty: 3, kg: 1 }]; ch.items = [{ uid: 'it1', id: k, att: false, eq: false, qty: 1, w: '' }]; commit(false); return MAGIC_ITEMS[k].name; });
  const code = 'ug-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await Q.evaluate((c) => joinCamp(c), code);
  await until(P, () => !!S.meta?.dm && Object.values(S.table).some((p) => p.char === 'Kerr'));
  await P.evaluate(() => { S.view = 'sheet'; S.mg = 'gear'; render(); });
  T('⇄ an Ausrüstung und magischem Gegenstand', await P.evaluate(() => document.querySelectorAll('[data-act="giveOpen"]').length === 2));
  await P.evaluate(() => document.querySelector('[data-act="giveOpen"][data-kind="inv"]').click());
  const opts = await P.evaluate(() => [...document.querySelectorAll('#modal [data-act="giveGo"]')].map((b) => b.textContent));
  T('Auswahl: nur Mitspieler (nicht die SL ohne Helden-Teilnahme, nicht ich)', opts.length === 1 && /Kerr/.test(opts[0]), opts);
  await P.evaluate(() => { document.getElementById('giveQty').value = '2'; document.querySelector('#modal [data-act="giveGo"]').click(); });
  T('Geber: 1 Seil bleibt', await P.evaluate(() => cur().inv.length === 1 && cur().inv[0].qty === 1));
  T('Empfänger: Seil ×2 mit Gewicht', await until(Q, () => (cur().inv || []).some((g) => g.n === 'Seil (15 m)' && g.qty === 2 && g.kg === 1)), await Q.evaluate(() => cur().inv));
  T('Empfänger sieht eine Meldung', await Q.evaluate(() => /Gegenstand erhalten/.test($('#mini')?.innerText || '')));
  T('Geber: kein ↶ über die Übergabe', await P.evaluate(() => { const id = cur().id; return !(S.undo || []).some((u) => u.id === id); }));
  await P.evaluate(() => { render(); document.querySelector('[data-act="giveOpen"][data-kind="it"]').click(); });
  await P.evaluate(() => document.querySelector('#modal [data-act="giveGo"]').click());
  T('Magischer Gegenstand: beim Geber weg', await P.evaluate(() => !(cur().items || []).length));
  T('… beim Empfänger da (nicht eingestimmt)', await until(Q, (n) => (cur().items || []).some((x) => x.id && !x.att), 10000));
  /* Nutzertest 15.12.: weitergegebene Waffe wechselt auch in die Angriffe */
  const q0 = await Q.evaluate(() => (cur().weapons || []).filter((w) => w.w === 'dagger').length);
  await P.evaluate(() => { const ch = cur(); ch.inv.push({ n: 'Dolch', qty: 1, kg: 0.5 }); ch.weapons = (ch.weapons || []).filter((w) => w.w !== 'dagger').concat([{ w: 'dagger', bonus: 0, mastery: false, ab: 'auto' }]); commit(false); render(); document.querySelector('[data-act="giveOpen"][data-kind="inv"][data-arg="1"]').click(); });
  await P.evaluate(() => document.querySelector('#modal [data-act="giveGo"]').click());
  T('Waffe übergeben: beim Geber nicht mehr in den Angriffen', await P.evaluate(() => !cur().weapons.some((w) => w.w === 'dagger') && !cur().inv.some((g) => g.n === 'Dolch')));
  T('… beim Empfänger in den Angriffen', await until(Q, () => (cur().weapons || []).some((w) => w.w === 'dagger') && (cur().inv || []).some((g) => g.n === 'Dolch'), 10000), { q0 });
  /* Nutzertest 15.12.: Heiltrank einem Mitspieler einflössen */
  await P.evaluate(() => { const ch = cur(); ch.items = (ch.items || []).concat([{ uid: 'pt1', id: 'potion-heal', att: false, eq: false, qty: 1, w: '' }]); commit(false); render(); });
  T('Heiltrank: Knopf «Einflössen …»', await P.evaluate(() => !!document.querySelector('[data-act="itDrink"][data-give="1"]')));
  await Q.evaluate(() => { const ch = cur(); ch.play.hp = 2; commit(false); });
  await P.evaluate(() => document.querySelector('[data-act="itDrink"][data-give="1"]').click());
  const hb = await P.evaluate(() => ({ btns: [...document.querySelectorAll('#prompt [data-act="healGo"]')].map((b) => b.dataset.arg + ' ' + b.textContent), qty: (cur().items || []).filter((x) => x.uid === 'pt1').length }));
  T('… Zielwahl ohne «Auf mich», Trank verbraucht', hb.btns.some((x) => /^u:.*Kerr/.test(x)) && !hb.btns.some((x) => /^me /.test(x)) && hb.qty === 0, hb);
  await P.evaluate(() => [...document.querySelectorAll('#prompt [data-act="healGo"]')].find((b) => /Kerr/.test(b.textContent)).click());
  T('… Kerr bekommt die Heilung zum Eintragen', await until(Q, () => /Heilung|heilt|TP/.test($('#prompt')?.innerText || '') && !!S.hitPend?.heal, 10000), await Q.evaluate(() => $('#prompt')?.innerText));
  await Q.evaluate(() => { S.hitPend = null; orbPrompt(''); });
  /* Nutzertest 15.12.: Münzen übergeben */
  const gq0 = await Q.evaluate(() => +coinsOf(cur()).gm || 0);
  await P.evaluate(() => { coinsOf(cur()).gm = 33; commit(false); render(); document.querySelector('[data-act="giveOpen"][data-kind="coin"][data-arg="gm"]').click(); });
  await P.evaluate(() => { document.getElementById('giveQty').value = '500'; document.querySelector('#modal [data-act="giveGo"]').click(); });
  T('NT-27 500 getippt bei 33 GM: nichts geht weg, das Fenster bleibt', await P.evaluate(() => coinsOf(cur()).gm === 33 && !!document.getElementById('giveQty')));
  await P.evaluate(() => { document.getElementById('giveQty').value = '10'; document.querySelector('#modal [data-act="giveGo"]').click(); });
  T('Gold: Geber hat 10 GM weniger', await P.evaluate(() => coinsOf(cur()).gm === 23));
  T('… Empfänger 10 GM mehr, nicht im Gepäck', await Q.waitForFunction((g) => +coinsOf(cur()).gm === g + 10 && !(cur().inv || []).some((x) => /Goldmünzen/.test(x.n)), gq0, { timeout: 10000 }).then(() => true, () => false), await Q.evaluate(() => ({ gm: coinsOf(cur()).gm, inv: cur().inv })));
  /* Nutzertest 15.12.: Beute «Alle am Tisch» vervielfacht keinen Gegenstand; Rest beim Teilen bleibt sichtbar */
  const lt = await SL.evaluate(() => { S.loot = { xp: 0, gm: 34, items: [], vals: [], scroll: null }; lootToForm(); const rest = 34 % lootHeroes(); return { text: S.gPre.text, rest }; });
  T('Beute teilen: Rest-GM als Notiz', lt.rest === 0 || new RegExp('Rest ' + lt.rest + ' GM').test(lt.text), lt);
  const gi = await SL.evaluate(() => { S.view = 'camp'; S.gPre = null; render(); const k = Object.keys(MAGIC_ITEMS)[0]; const det = document.querySelector('details.gift'); if (det) det.open = true; $('#gTo').value = 'all'; $('#gXp').value = '50'; const sel = $('#gItem'); if (![...sel.options].some((o) => o.value === k)) sel.add(new Option('x', k)); sel.value = k; window.__cf = 0; window.confirm = () => (window.__cf++, false); const n0 = (S.meta.gifts || []).length; document.querySelector('[data-act="gift"]').click(); const g = (S.meta.gifts || []).slice(n0); return { cf: window.__cf, gifts: g.map((x) => ({ to: x.to, xp: x.xp, item: x.item || '' })), keep: S.gPre && S.gPre.item === k }; });
  T('Beute an alle mit Gegenstand: Rückfrage, «Nein» gibt nur EP an alle, Gegenstand bleibt im Formular', gi.cf === 1 && gi.gifts.length === 1 && gi.gifts[0].xp === 50 && !gi.gifts[0].item && gi.keep, gi);
  const gn = await SL.evaluate(() => { S.gPre = null; S.gKeep = null; render(); const det = document.querySelector('details.gift'); if (det) det.open = true; $('#gTo').value = 'all'; $('#gXp').value = '20'; $('#gItem').value = ''; $('#gText').value = 'Sieg über Goblin'; window.__cf = 0; window.confirm = () => (window.__cf++, false); const n0 = (S.meta.gifts || []).length; document.querySelector('[data-act="gift"]').click(); const g = (S.meta.gifts || []).slice(n0); return { cf: window.__cf, gifts: g.map((x) => ({ to: x.to, text: x.text || '' })) }; });
  T('Beute an alle nur mit Notiz «Sieg über …»: keine Rückfrage', gn.cf === 0 && gn.gifts.length === 1 && /Sieg über/.test(gn.gifts[0].text), gn);
  await Q.reload();
  await until(Q, () => typeof S !== 'undefined' && !!S.camp && Object.keys(S.table || {}).length >= 2);
  await sleep(2500);
  const q2 = await Q.evaluate(() => ({ seil: (cur().inv || []).filter((g) => g.n === 'Seil (15 m)').length, items: (cur().items || []).length, dolch: (cur().inv || []).filter((g) => g.n === 'Dolch').length }));
  T('Nach Neuladen nichts doppelt', q2.seil === 1 && q2.items === 1 && q2.dolch === 1, q2);
  /* NT-40: nach dem Neuladen im Reiter Ausrüstung sind die ⇄-Knöpfe da, sobald der Tisch steht */
  await Q.evaluate(() => { S.view = 'sheet'; S.mg = 'gear'; render(); });
  await sleep(300);
  await Q.reload();
  await until(Q, () => typeof S !== 'undefined' && !!S.camp && Object.keys(S.table || {}).length >= 2);
  T('NT-40 ⇄ nach dem Neuladen im Reiter Ausrüstung', await until(Q, () => S.view === 'sheet' && S.mg === 'gear' && !!document.querySelector('[data-act="giveOpen"]'), 6000), await Q.evaluate(() => [S.view, S.mg]));
  /* Gruppenrast-Übersicht */
  await P.evaluate(() => { cur().play.hdUsed = 1; commit(false); });
  await SL.evaluate(() => { const t = document.createElement('button'); t.dataset.act = 'grpRest'; t.dataset.arg = 'short'; document.body.appendChild(t); t.click(); t.remove(); });
  await until(SL, () => !!S.meta?.rest);
  const ok = await until(SL, () => { S.dmOpen = { rest: true }; S.view = 'camp'; render(); const el = document.querySelector('.restov'); return !!el && (el.innerText.match(/✓/g) || []).length === 2; });
  const ov = await SL.evaluate(() => document.querySelector('.restov')?.innerText || '');
  T('SL-Übersicht: beide haben die Rast erhalten', ok, ov);
  T('… mit TP, Trefferwürfeln und Zauberplätzen', /Ilva.*TP \d+\/\d+ · TW 0\/1 · Plätze \d+\/\d+/.test(ov) && /Kerr.*TW 1\/1/.test(ov), ov);
  T('… Art der Rast', /Letzte Gruppenrast: kurz/.test(ov), ov);

  /* Durchspielen der Kampagne 28.12.: Eigene Gegenstände einer geladenen Abenteuerdatei verschwanden beim Verteilen still,
     weil nur das Gerät der SL sie kennt. Jetzt reist die Beschreibung mit und bleibt am Helden. */
  const imp = await SL.evaluate(() => {
    const n = advImport([{ id: 'tst', title: 'Probe', chapters: [{ id: 'k1', title: 'Eins', scenes: [{ id: 's1', title: 'Szene', blocks: [] }] }],
      items: { 'tst-ring': { name: 'Ring der Probe', r: 'selten', ac: 1, text: 'Ein Ring <b>nur</b> für die Probe.', use: { n: 3, reset: 'long', name: 'Schimmer' } }, 'potion-heal': { name: 'Falscher Trank' } } }]);
    return { n, errs: advImport.errs, da: !!MAGIC_ITEMS['tst-ring'], trank: MAGIC_ITEMS['potion-heal'].name };
  });
  T('Abenteuerdatei geladen, überschreibt keinen SRD-Gegenstand', imp.n === 1 && imp.da && !/Falscher/.test(imp.trank), imp);
  T('Spieler kennt den Gegenstand vorher nicht', await P.evaluate(() => !MAGIC_ITEMS['tst-ring']));
  const pid = await P.evaluate(() => UID), qid = await Q.evaluate(() => UID);
  const ac0 = await P.evaluate(() => derive(cur(), S.hb).ac);
  await SL.evaluate((u) => { S.gPre = { to: u, item: 'tst-ring', text: '' }; S.view = 'camp'; render(); window.confirm = () => true; document.querySelector('[data-act="gift"]').click(); }, pid);
  T('Eigener Gegenstand kommt beim Spieler an', await until(P, () => (cur().items || []).some((x) => x.id === 'tst-ring') && itemList(cur()).some((x) => itemDef(x).name === 'Ring der Probe'), 10000), await P.evaluate(() => cur().items));
  T('… und nur bei ihm', await Q.evaluate(() => !(cur().items || []).some((x) => x.id === 'tst-ring')));
  T('… Bonus zählt (RK +1)', (await P.evaluate(() => derive(cur(), S.hb).ac)) === ac0 + 1);
  await P.evaluate(() => commit(false)); await sleep(600);
  await P.reload();
  await until(P, () => typeof S !== 'undefined' && !!S.camp && Object.keys(S.table || {}).length >= 2);
  const pr = await P.evaluate(() => { S.view = 'sheet'; S.mg = 'gear'; render(); return { ac: derive(cur(), S.hb).ac, txt: document.querySelector('#view').innerText.includes('Ring der Probe'), wahl: itemVis()('tst-ring') }; });
  T('… nach dem Neuladen noch da und wirksam, nicht in der Auswahlliste', pr.ac === ac0 + 1 && pr.txt && !pr.wahl, pr);
  await P.evaluate((u) => { const x = cur().items.find((y) => y.id === 'tst-ring'); document.querySelector('[data-act="giveOpen"][data-kind="it"][data-arg="' + x.uid + '"]').click(); document.querySelector('#modal [data-act="giveGo"][data-arg="' + u + '"]').click(); }, qid);
  T('… lässt sich an einen Mitspieler weitergeben', await until(Q, () => itemList(cur()).some((x) => itemDef(x).name === 'Ring der Probe'), 10000), await Q.evaluate(() => cur().items));
  T('… und ist beim Geber weg', await P.evaluate(() => !(cur().items || []).some((x) => x.id === 'tst-ring')));
  const bad = await P.evaluate(() => [advItemLearn('potion-heal', { adv: 'potion', name: 'Falsch' }, true), advItemLearn('__proto__', { adv: 'x', name: 'Falsch' }, true), advItemLearn('x-1', { adv: 'y', name: 'Falsch' }, true), MAGIC_ITEMS['potion-heal'].name]);
  T('Fremde Beschreibung ersetzt keinen SRD-Gegenstand', bad.slice(0, 3).every((x) => x === false) && !/Falsch/.test(bad[3]), bad);
  /* Beuteformular: Auswahl und Beträge überstehen das Neuzeichnen durch eine Meldung vom Tisch */
  const gf = await SL.evaluate(async (u) => {
    S.gPre = { to: 'all', item: 'tst-ring', text: '' }; S.view = 'camp'; render();
    const set = (id, v) => { const e = $('#' + id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    set('gTo', u); set('gGm', '12');
    const alt = $('#gTo'); S.dmOpen = { rest: false, note: true }; paintCamp();
    const r = { neu: $('#gTo') !== alt, to: $('#gTo').value === u, gm: $('#gGm').value };
    S.gPre = { to: 'all', gm: 5, text: '' }; paintCamp();
    r.vorgabe = [$('#gTo').value, $('#gGm').value];
    set('gTo', u); set('gGm', '7'); document.querySelector('[data-act="gift"]').click(); S.dmOpen = { note: false }; paintCamp();
    r.danach = [$('#gTo').value, $('#gGm').value];
    return r;
  }, pid);
  T('Beuteformular: gewählter Held und Betrag bleiben beim Neuzeichnen', gf.neu && gf.to && gf.gm === '12', gf);
  T('… eine neue Vorgabe ersetzt sie, nach dem Verteilen ist es leer', gf.vorgabe.join() === 'all,5' && gf.danach.join() === 'all,', gf);
  /* Abenteuer am Tisch: die Meldungen vom Tisch nehmen der Seite nicht die Gestaltung; Schwierigkeit für die echte Gruppe */
  const av = await SL.evaluate(() => {
    S.view = 'adv'; S.adv = 'tst'; render(); paintCamp();
    const kl = document.querySelector('#view .camp')?.className;
    const x = advXp(advAll().find((A) => A.id === 'tst'), { mobs: [{ mid: 'goblin', n: 2 }] }, 3).txt;
    S.view = 'camp'; render(); paintCamp();
    return { kl, x, n: players().length, tisch: document.querySelector('#view .camp')?.className };
  });
  T('Abenteuer am Tisch behält seine Gestaltung', av.kl === 'camp adv' && av.tisch === 'camp', av);
  T('Schwierigkeit zählt die Helden am Tisch', av.x.includes('für ' + av.n + ' Helden der Stufe 3') && av.x.includes('niedrig ' + 150 * av.n + ' '), av);

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
