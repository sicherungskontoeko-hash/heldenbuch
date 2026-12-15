/* Meldungsrauschen (PO 14.12.): Gegnerwürfe der SL erscheinen bei Spielern nur im Verlauf, nicht als Meldung; das Ziel
   bekommt die Schadensabfrage bzw. «verfehlt». Würfe der Mitspieler bleiben Meldungen. Beute und kurze Gruppenrast melden
   sich nur einmal (keine zweite gleichlautende Meldung).
   Lokaler Broker aedes, Ports 9010/9011. Voraussetzung: python3 build_app.py · Aufruf: node tests/meldungen.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  let aedes, bsrv;
  const brokerUp = async () => { aedes = await Aedes.createBroker(); bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(9010, r)); };
  /* Server verliert alles: Broker samt gespeicherten Nachrichten neu */
  const brokerLoss = async () => { await new Promise((r) => aedes.close(r)); await new Promise((r) => { bsrv.close(() => r()); bsrv.closeAllConnections?.(); }); await sleep(300); await brokerUp(); };
  await brokerUp();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(9011, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, hero) => {
    const c = await b.newContext();
    await c.addInitScript(() => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:9010'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', JSON.stringify({ name: 'Test' })); window.__hbWelcomeTest = true; window.__mini = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.parentElement && n.parentElement.id === 'mini') window.__mini.push(n.innerText.replace(/\s+/g, ' ')); }).observe(document, { childList: true, subtree: true }); });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:9011/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    return p;
  };
  const st = (p) => p.evaluate(() => ({ active: !!S.combat?.active, round: S.combat?.round, npcs: (S.combat?.npcs || []).length, dm: isDM(), metaDm: S.meta?.dm || null, toasts: $('#mini')?.innerText || '' }));
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', { name: 'Brann', cls: 'fig' });
  const P = await mk('P', { name: 'Ilva', cls: 'wiz' });
  const Q = await mk('Q', { name: 'Kerr', cls: 'fig' });
  const code = 'me-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await Q.evaluate((c) => joinCamp(c), code);
  await until(SL, () => Object.values(S.table).some((p) => p.char === 'Kerr') && Object.values(S.table).some((p) => p.char === 'Ilva'));
  await until(P, () => !!S.meta?.dm && Object.values(S.table).some((p) => p.char === 'Kerr'));
  const pu = await P.evaluate(() => UID), qu = await Q.evaluate(() => UID);
  await SL.evaluate(() => { saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() }); encInsert([{ mid: Object.keys(BESTIARY).find((k) => BESTIARY[k][7] && BESTIARY[k][7].length), n: 1 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false }); });
  await until(P, () => (S.combat?.npcs || []).length === 1);
  await until(Q, () => (S.combat?.npcs || []).length === 1);
  const npc = await SL.evaluate(() => ({ id: S.combat.npcs[0].id, name: S.combat.npcs[0].name }));
  await P.evaluate(() => { window.__mini = []; }); await Q.evaluate(() => { window.__mini = []; });
  /* Treffer auf Ilva */
  await SL.evaluate((u) => { S.npcA = { tgt: 'p:' + u }; }, pu);
  /* Wurf fest (natürliche 18): ein laut RK klar verfehlter Angriff wird seit 15.12. nur nach Rückfrage zum Treffer */
  await SL.evaluate(() => { window.__mr0 = window.__mr0 || Math.random; Math.random = () => 0.85; });
  await SL.evaluate((id) => { const t = document.createElement('button'); t.dataset.act = 'npcAtk'; t.dataset.arg = id; t.dataset.j = '0'; document.body.appendChild(t); t.click(); t.remove(); }, npc.id);
  await sleep(600);
  await SL.evaluate(() => { const t = document.querySelector('#prompt [data-act="npcHit"]'); if (t) { t.disabled = false; t.click(); } });
  await SL.evaluate(() => { if (window.__mr0) Math.random = window.__mr0; });
  T('Ilva (Ziel): Schadensabfrage kommt', await until(P, () => /trifft Ilva/.test($('#prompt')?.textContent || '')), await P.evaluate(() => $('#prompt')?.textContent));
  await sleep(1500);
  const re = new RegExp(npc.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':');
  const mq = await Q.evaluate(() => window.__mini);
  T('Kerr (nicht Ziel): keine Meldung zum Gegnerwurf', !mq.some((x) => re.test(x)), mq);
  T('… aber im Verlauf', await Q.evaluate((n) => histLoad().some((e) => String(e.label || '').startsWith(n + ':')), npc.name));
  const mp = await P.evaluate(() => window.__mini);
  T('Ilva: keine zusätzlichen Würfelmeldungen neben der Abfrage', !mp.some((x) => re.test(x)), mp);
  await P.evaluate(() => { const b = document.querySelector('#prompt [data-act="hitApply"][data-arg="1"]'); if (b) b.click(); });
  /* Fehlschlag auf Kerr: nur Kerr bekommt «verfehlt» */
  await P.evaluate(() => { window.__mini = []; }); await Q.evaluate(() => { window.__mini = []; });
  await SL.evaluate((u) => { S.npcA = { tgt: 'p:' + u }; }, qu);
  /* Wurf fest (natürliche 18): ein laut RK klar verfehlter Angriff wird seit 15.12. nur nach Rückfrage zum Treffer */
  await SL.evaluate(() => { window.__mr0 = window.__mr0 || Math.random; Math.random = () => 0.85; });
  await SL.evaluate((id) => { const t = document.createElement('button'); t.dataset.act = 'npcAtk'; t.dataset.arg = id; t.dataset.j = '0'; document.body.appendChild(t); t.click(); t.remove(); }, npc.id);
  await sleep(600);
  await SL.evaluate(() => { const t = document.querySelector('#prompt [data-act="npcMiss"]'); if (t) { t.disabled = false; t.click(); } });
  T('Kerr (Ziel): Meldung «verfehlt»', await until(Q, () => window.__mini.some((x) => /verfehlt/.test(x)), 8000), await Q.evaluate(() => window.__mini));
  await sleep(1000);
  T('Ilva: keine Meldung zum Fehlschlag auf Kerr', await P.evaluate(() => !window.__mini.some((x) => /verfehlt/.test(x))), await P.evaluate(() => window.__mini));
  /* Würfe der Mitspieler bleiben Meldungen */
  await P.evaluate(() => { window.__mini = []; });
  await Q.evaluate(() => { pushLog({ label: 'Wahrnehmung', total: 14, sides: 20, nat: 12, detail: 'W20 12 +2' }); queueMe(); });
  T('Wurf eines Mitspielers bleibt eine Meldung', await until(P, () => window.__mini.some((x) => /Kerr · Wahrnehmung/.test(x)), 8000), await P.evaluate(() => window.__mini));
  /* SL sieht ihre Gegnerwürfe weiter (eigene Meldungen) */
  T('SL: eigene Gegnerwürfe weiter sichtbar', await SL.evaluate((n) => histLoad().some((e) => String(e.label || '').startsWith(n + ':')), npc.name));
  /* SL würfelt «nur bei der SL»: Treffer kommen trotzdem an */
  await SL.evaluate(() => { S.share = true; S.secret = true; });
  await SL.evaluate((u) => { S.npcA = { tgt: 'p:' + u }; }, pu);
  /* Wurf fest (natürliche 18): ein laut RK klar verfehlter Angriff wird seit 15.12. nur nach Rückfrage zum Treffer */
  await SL.evaluate(() => { window.__mr0 = window.__mr0 || Math.random; Math.random = () => 0.85; });
  await SL.evaluate((id) => { const t = document.createElement('button'); t.dataset.act = 'npcAtk'; t.dataset.arg = id; t.dataset.j = '0'; document.body.appendChild(t); t.click(); t.remove(); }, npc.id);
  await sleep(600);
  await SL.evaluate(() => { const t = document.querySelector('#prompt [data-act="npcHit"]'); if (t) { t.disabled = false; t.click(); } });
  await SL.evaluate(() => { if (window.__mr0) Math.random = window.__mr0; });
  T('SL «Würfe nur bei der SL»: Treffer kommt trotzdem an', await until(P, () => /trifft Ilva/.test($('#prompt')?.textContent || '')), await P.evaluate(() => $('#prompt')?.textContent));
  await P.evaluate(() => { const b = document.querySelector('#prompt [data-act="hitApply"][data-arg="1"]'); if (b) b.click(); });
  await SL.evaluate(() => { S.secret = false; });
  await SL.evaluate(() => { const t = document.createElement('button'); t.dataset.act = 'fightEnd'; document.body.appendChild(t); t.click(); t.remove(); });
  await sleep(300);
  await SL.evaluate(() => { const y = document.querySelector('.cfdlg button.btn:not(.ghost)'); if (y) y.click(); });
  T('Kampf beendet', await until(P, () => !S.combat || !S.combat.active, 8000));
  /* Beute: eine Meldung, Verlauf behält «Von der Spielleitung» */
  await P.evaluate(() => { window.__mini = []; });
  await SL.evaluate(() => { S.view = 'camp'; render(); const g = $('#gGm'); if (!g) return; g.value = '7'; $('#gTo').value = 'all'; document.querySelector('[data-act="gift"]').click(); });
  T('Beute kommt an', await until(P, () => (+coinsOf(cur()).gm || 0) >= 7, 8000));
  await sleep(500);
  const ml = await P.evaluate(() => window.__mini);
  T('Beute: nur eine Meldung', ml.filter((x) => /7 GM/.test(x)).length === 1 && ml.some((x) => /Beute erhalten/.test(x)), ml);
  T('… «Von der Spielleitung» im Verlauf', await P.evaluate(() => histLoad().some((e) => e.label === 'Von der Spielleitung' && /7 GM/.test(e.detail))));
  /* Kurze Gruppenrast: Fenster ohne zweite Meldung; lange Rast weiter mit Meldung */
  await P.evaluate(() => { window.__mini = []; S.modal = null; $('#modal').hidden = true; });
  await SL.evaluate(() => { const t = document.createElement('button'); t.dataset.act = 'grpRest'; t.dataset.arg = 'short'; document.body.appendChild(t); t.click(); t.remove(); });
  T('Kurze Rast: Fenster öffnet sich', await until(P, () => S.modal === 'srest' && !$('#modal').hidden, 8000));
  await sleep(400);
  T('… ohne zusätzliche Meldung', await P.evaluate(() => !window.__mini.some((x) => /Kurze Rast/.test(x))), await P.evaluate(() => window.__mini));
  await P.evaluate(() => { S.modal = null; $('#modal').hidden = true; window.__mini = []; });
  await SL.evaluate(() => { window.confirm = () => true; const t = document.createElement('button'); t.dataset.act = 'grpRest'; t.dataset.arg = 'long'; document.body.appendChild(t); t.click(); t.remove(); });
  T('Lange Rast: Meldung bleibt', await until(P, () => window.__mini.some((x) => /Lange Rast/.test(x)), 8000), await P.evaluate(() => window.__mini));

  T('Keine JavaScript-Fehler', errs.length === 0, errs.slice(0, 5));
  await b.close(); web.close(); bsrv.close(); aedes.close();
  console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
  process.exit(fail ? 1 : 0);
})();
