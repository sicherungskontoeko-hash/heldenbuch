/* Grosstest ChatGPT 15.12. (GT-01 bis GT-07): Schadensanfragen an die SL gehen nicht verloren – gleiche Millisekunde,
   viele Anfragen, fehlgeschlagenes Speichern, Neuladen der SL; Teilschäden und Rettungswurf mit Resistenz/Immunität;
   Angriffswurf mit gleichem Namen; geheilte Ziele überstehen Neuladen.
   Lokaler Broker aedes, Ports 9040/9041. Voraussetzung: python3 build_app.py · Aufruf: node tests/grosstest-gt.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  const aedes = await Aedes.createBroker(); const bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(9040, r));
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(9041, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, pl, hero) => {
    const c = await b.newContext();
    await c.addInitScript((pl) => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:9040'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', pl); window.__hbWelcomeTest = true; }, pl);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => { p.__dlg = (p.__dlg || 0) + 1; d[p.__ans === false ? 'dismiss' : 'accept'](); });
    await p.goto('http://localhost:9041/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    if (hero) await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    else await p.evaluate(() => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; });
    return p;
  };
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', 'Mara', null);
  const P = await mk('P', 'Lea', { name: 'Ilva', cls: 'fig' });
  const code = 'gt-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await until(SL, () => Object.values(S.table).some((p) => p.char === 'Ilva'));
  await until(P, () => !!S.meta?.dm);
  const mid = await SL.evaluate(() => Object.keys(BESTIARY).find((k) => +BESTIARY[k][3] <= 15 && npcDmgMod(k, 'Feuer').sug === '1'));
  await SL.evaluate((m) => { saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() }); encInsert([{ mid: m, n: 3 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false }); }, mid);
  await until(P, () => (S.combat?.npcs || []).length === 3);
  const open = () => SL.evaluate(() => (S.dmgQ || []).length + (S.dmgPend && !(S.dmgQ || []).includes(S.dmgPend) ? 1 : 0));
  const clear = () => SL.evaluate(() => { S.dmgQ = []; S.dmgPend = null; orbPrompt(''); });
  await clear();

  /* GT-01: drei Anfragen in derselben Millisekunde (Flächenzauber) kommen alle an */
  await P.evaluate(() => { const old = Date.now; const fixed = old(); Date.now = () => fixed; try { for (const n of S.combat.npcs) applyPrompt('n:' + n.id, 9, 'Feuerball', '', null, null, 'Feuer', { save: { ab: 'GES', dc: 13, h: 1 } }); } finally { Date.now = old; } queueMe(); });
  let ok = await until(SL, () => (S.dmgQ || []).length >= 3, 10000);
  T('GT-01: drei Anfragen in derselben Millisekunde kommen alle bei der SL an', ok, await open());
  await clear();

  /* GT-04: Teilschäden (Waffe + Feuer) kommen getrennt an */
  await P.evaluate(() => applyPrompt('n:' + S.combat.npcs[0].id, 20, 'Flammenzunge', '', null, { parts: [{ type: 'Hieb', amount: 8 }, { type: 'Feuer', amount: 12 }] }, 'Hieb'));
  ok = await until(SL, () => (S.dmgQ || []).some((h) => JSON.stringify(h.p) === JSON.stringify([{ type: 'Hieb', amount: 8 }, { type: 'Feuer', amount: 12 }])), 10000);
  T('GT-04: getrennte Schadensarten kommen bei der SL an und stehen in der Abfrage', ok && (await SL.evaluate(() => /8 Hieb \+ 12 Feuer/.test($('#prompt')?.innerText || ''))), await SL.evaluate(() => ({ q: S.dmgQ, p: $('#prompt')?.innerText })));
  await clear();

  /* GT-04: Rettungswurf geschafft + Resistenz = Viertel; Immunität bleibt trotz misslungenem RW */
  const res = await SL.evaluate(() => {
    const out = {};
    const keep = window.npcSaveResult;
    const n = S.combat.npcs[0];
    /* Bestiarium-Texte nennen kaum Resistenzen: zwei Testeinträge auf Grundlage des Gegners */
    const rm = '__gt_res', im = '__gt_imm';
    BESTIARY[rm] = BESTIARY[n.mid].slice(); BESTIARY[rm][8] = 'Resistenz gegen Feuer.';
    BESTIARY[im] = BESTIARY[n.mid].slice(); BESTIARY[im][8] = 'Immunität gegen Feuer.';
    out.mods = [npcDmgMod(rm, 'Feuer').sug, npcDmgMod(im, 'Feuer').sug];
    const midKeep = n.mid;
    try {
      n.mid = rm;
      window.npcSaveResult = () => ({ save: 'ok', detail: 'geschafft' });
      dmgReqIncoming({ char: 'Magier', uid: 'x1', rolls: [] }, { label: 'Feuerball', t: Date.now(), nq: { id: n.id, f: S.combat.id, a: 20, ty: 'Feuer', sv: { ab: 'GES', dc: 13, h: 1 } } });
      out.resist = $('#prompt [data-act="dmgReq"].btn:not(.ghost)')?.textContent;
      S.dmgQ = []; S.dmgPend = null; orbPrompt('');
      n.mid = im;
      window.npcSaveResult = () => ({ save: 'fail', detail: 'misslungen' });
      dmgReqIncoming({ char: 'Magier', uid: 'x1', rolls: [] }, { label: 'Feuerball', t: Date.now() + 1, nq: { id: n.id, f: S.combat.id, a: 20, ty: 'Feuer', sv: { ab: 'GES', dc: 13, h: 1 } } });
      out.immune = $('#prompt [data-act="dmgReq"].btn:not(.ghost)')?.dataset.arg;
    } finally { window.npcSaveResult = keep; n.mid = midKeep; delete BESTIARY[rm]; delete BESTIARY[im]; S.dmgQ = []; S.dmgPend = null; orbPrompt(''); }
    return out;
  });
  T('GT-04: RW geschafft und Resistenz schlägt 5 von 20 vor', /\(5\)/.test(res.resist || ''), res);
  T('GT-04: Immunität bleibt bei misslungenem RW der Vorschlag', res.immune === 'x', res);

  /* GT-03: Kampfstand nicht gespeichert → Anfrage bleibt offen */
  const r3 = await SL.evaluate(() => {
    const keep = window.hpSaveCombat;
    const n = S.combat.npcs[0];
    try {
      window.hpSaveCombat = () => false;
      dmgReqIncoming({ char: 'Ilva', uid: 'x2', rolls: [] }, { label: 'Langschwert', t: Date.now(), nq: { id: n.id, f: S.combat.id, a: 7 } });
      document.querySelector('#prompt [data-act="dmgReq"][data-arg="1"]')?.click();
      return { q: (S.dmgQ || []).length, hp: S.combat.npcs[0].hp === n.hp };
    } finally { window.hpSaveCombat = keep; }
  });
  T('GT-03: fehlgeschlagene TP-Buchung behält die Anfrage', r3.q === 1, r3);
  await clear();

  /* GT-02: 40 Anfragen in der Warteschlange der SL */
  const q40 = await SL.evaluate(() => { const n = S.combat.npcs[0]; const t = Date.now(); for (let i = 0; i < 40; i++) dmgReqIncoming({ char: 'Ilva', uid: 'x3', rolls: [] }, { label: 'Pfeil', t: t + i, nq: { id: n.id, f: S.combat.id, a: 1 } }); return (S.dmgQ || []).length; });
  T('GT-02: 40 Anfragen bleiben in der Warteschlange der SL', q40 === 40, q40);
  await clear();

  /* GT-07: Angriffswurf mit demselben Namen statt späterer Probe */
  const atk = await SL.evaluate(() => { const n = S.combat.npcs[0]; const t = Date.now(); dmgReqIncoming({ char: 'Ilva', uid: 'x4', rolls: [{ sides: 20, t: t - 200, total: 19, label: 'Langschwert' }, { sides: 20, t: t - 100, total: 4, label: 'Wahrnehmung' }] }, { label: 'Langschwert', t, nq: { id: n.id, f: S.combat.id, a: 10 } }); return (S.dmgQ || [])[0]?.atk; });
  T('GT-07: Angriffswurf «Langschwert» statt späterer Wahrnehmung', atk === 19, atk);
  await clear();

  /* GT-05: Anfrage liegt offen bei der SL, SL lädt neu → Anfrage kommt wieder; erledigt → kommt nach Neuladen nicht nochmal */
  const rlSL = async () => { await SL.reload(); await until(SL, () => typeof S !== 'undefined' && !!S.camp && !!DB && !!S.combat?.active, 20000); };
  await P.evaluate(() => { applyPrompt('n:' + S.combat.npcs[1].id, 6, 'Kurzschwert', '', null, null, 'Stich'); queueMe(); });
  await until(SL, () => (S.dmgQ || []).some((h) => h.label === 'Kurzschwert'), 10000);
  await rlSL();
  ok = await until(SL, () => (S.dmgQ || []).some((h) => h.label === 'Kurzschwert'), 10000);
  T('GT-05: offene Anfrage ist nach Neuladen der SL wieder da', ok, await SL.evaluate(() => S.dmgQ));
  /* seit NT-66 liegt die älteste Anfrage zuoberst (vorher die neueste): alle offenen erledigen */
  for (let i = 0; i < 40 && (await SL.evaluate(() => (S.dmgQ || []).length)); i++) {
    await SL.evaluate(() => { S.dmgLock = 0; const b = document.querySelector('#prompt [data-act="dmgReq"][data-arg="x"]') || document.querySelector('#prompt [data-act="dmgReq"][data-arg="solo"]'); if (b) b.click(); });
    await sleep(60);
  }
  T('GT-05: alle offenen Anfragen erledigt', await SL.evaluate(() => !(S.dmgQ || []).length));
  await rlSL();
  await sleep(2500);
  T('GT-05: erledigte Anfrage kommt nach erneutem Neuladen nicht nochmal', await SL.evaluate(() => !(S.dmgQ || []).some((h) => h.label === 'Kurzschwert')), await SL.evaluate(() => S.dmgQ));

  /* GT-06: schon geheilte Ziele bleiben nach Neuladen gemerkt, auch im gleich gespeicherten Stand */
  await P.evaluate(() => { healPrompt(cur(), 5, 'Massenheilung', 3); S.healPend.done.push('zz'); openTrack(); });
  await P.reload(); await until(P, () => typeof S !== 'undefined' && !!S.healPend, 20000);
  const h6 = await P.evaluate(() => ({ done: S.healPend?.done, st: JSON.parse(sessionStorage.getItem('hb_open_heal') || 'null')?.data?.done }));
  T('GT-06: geheiltes Ziel nach Neuladen gemerkt, auch im Speicher', (h6.done || []).includes('zz') && (h6.st || []).includes('zz'), h6);

  T('Keine Programmfehler', !errs.length, errs);
  console.log(pass + ' ok, ' + fail + ' fehlgeschlagen');
  await b.close(); web.close(); bsrv.close(); aedes.close();
  process.exit(fail ? 1 : 0);
})();
