/* Nutzertests 15.12. (17 ahnungslose Testrollen): SL ohne Helden erscheint bei Spielern mit Namen statt «unbekannt»;
   «Du bist am Zug» verschwindet nach Kampfende; ein laut RK klar verfehlter Monsterangriff blockiert den nächsten nicht
   und wird nur nach Rückfrage zum Treffer; besiegte Gegner sind kein Ziel mehr; Zweiter Atem über den Punkt heilt;
   Trefferwürfel bei vollen TP fragt nach.
   Lokaler Broker aedes, Ports 9030/9031. Voraussetzung: python3 build_app.py · Aufruf: node tests/nutzertest.test.js */
const pw = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const ROOT = path.resolve(__dirname, '..', 'app', 'www');
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info).slice(0, 600))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.log('✘ App-Version fehlt (python3 build_app.py)'); process.exit(1); }
  const { Aedes } = require('aedes'); const wsStream = require('websocket-stream');
  const aedes = await Aedes.createBroker(); const bsrv = http.createServer(); wsStream.createServer({ server: bsrv, maxPayload: 8e6 }, aedes.handle); await new Promise((r) => bsrv.listen(9030, r));
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
  const web = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
  await new Promise((r) => web.listen(9031, r));
  const b = await pw.chromium.launch();
  const errs = [];
  const mk = async (name, pl, hero) => {
    const c = await b.newContext();
    await c.addInitScript((pl) => { localStorage.setItem('hb_server', 'custom'); localStorage.setItem('hb_server_url', 'ws://localhost:9030'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('heldenbuch_player', pl); window.__hbWelcomeTest = true; }, pl);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('dialog', (d) => { p.__dlg = (p.__dlg || 0) + 1; d[p.__ans === false ? 'dismiss' : 'accept'](); });
    await p.goto('http://localhost:9031/');
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    if (hero) await p.evaluate((h) => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; const ch = normChar(newChar(h)); S.chars[ch.id] = ch; S.cur = ch.id; ch.play.hp = derive(ch, S.hb).hpMax; commit(false); }, hero);
    else await p.evaluate(() => { S.modal = null; const md = $('#modal'); if (md) md.hidden = true; });
    return p;
  };
  const until = async (p, fn, ms = 15000) => { try { await p.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
  const SL = await mk('SL', 'Mara', null);
  const P = await mk('P', 'Lea', { name: 'Ilva', cls: 'fig' });
  const code = 'bf-' + Math.random().toString(36).slice(2, 8);
  await SL.evaluate((c) => joinCamp(c), code);
  await until(SL, () => !!S.camp && !!DB);
  await SL.evaluate(() => saveMeta({ dm: UID }));
  await P.evaluate((c) => joinCamp(c), code);
  await until(SL, () => Object.values(S.table).some((p) => p.char === 'Ilva'));
  await until(P, () => !!S.meta?.dm);
  /* 1: SL ohne Helden hat kein Spielerdokument – Name kommt aus meta */
  T('SL ohne Helden: kein Spielerdokument', await P.evaluate(() => !S.table[S.meta.dm]));
  T('Spieler sieht «Spielleitung: Mara» statt «unbekannt»', await until(P, () => /Spielleitung: Mara/.test(dmHtml())), await P.evaluate(() => dmHtml()));
  /* Kampf: Ilva am Zug */
  const pu = await P.evaluate(() => UID);
  const mid = await SL.evaluate(() => Object.keys(BESTIARY).find((k) => BESTIARY[k][7] && BESTIARY[k][7].length && +BESTIARY[k][3] <= 15));
  await SL.evaluate((m) => { saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() }); encInsert([{ mid: m, n: 2 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false }); }, mid);
  await until(P, () => (S.combat?.npcs || []).length === 2);
  await SL.evaluate((u) => { const c = S.combat; const k = 'p:' + u; c.turn = k; saveCombat(c); }, pu);
  /* Leiste direkt einblenden (eigene Initiative ist hier nicht Thema) */
  const turnOn = await P.evaluate(() => { turnPill(true); return !!$('#turnpill'); });
  /* 2: Kampfende entfernt «Du bist am Zug» */
  if (turnOn) {
    /* Kampfende (lokal nachgestellt, die Übergabe des Kampfendes prüfen andere Suiten): Leiste muss nach dem Neuzeichnen weg sein */
    T('Kampfende: «Du bist am Zug» verschwindet', await P.evaluate(() => { turnPill(true); const keep = S.combat; S.combat = Object.assign({}, keep, { active: false }); paintTurn(); const ok = !$('#turnpill'); S.combat = keep; return ok; }));
  } else T('Kampfende: «Du bist am Zug» (Vorbedingung: Leiste erschien)', false, await P.evaluate(() => ({ turn: S.combat?.turn, key: 'p:' + UID })));
  await SL.evaluate(() => { const c = S.combat; c.active = true; c.turn = null; saveCombat(c); });
  await until(P, () => !!S.combat?.active);
  /* 3: klar verfehlter Monsterangriff blockiert den nächsten nicht */
  const ids = await SL.evaluate(() => S.combat.npcs.map((n) => n.id));
  const atk = (id) => SL.evaluate((id) => { const t = document.createElement('button'); t.dataset.act = 'npcAtk'; t.dataset.arg = id; t.dataset.j = '0'; document.body.appendChild(t); t.click(); t.remove(); }, id);
  await SL.evaluate((u) => { S.npcA = { tgt: 'p:' + u }; }, pu);
  /* Wurf steuern: natürliche 2 → sicher unter RK */
  await SL.evaluate(() => { window.__mr = Math.random; Math.random = () => 0.05; });
  await atk(ids[0]);
  await sleep(500);
  const miss1 = await SL.evaluate(() => ({ open: !!S.npcA?.name, clear: typeof npcClearMiss === 'function' ? npcClearMiss(S.npcA) : S.npcA?.total < 10, total: S.npcA?.total }));
  T('Vorbedingung: Angriff 1 offen und klar verfehlt', miss1.open && miss1.clear, miss1);
  await atk(ids[1]);
  await sleep(500);
  const st2 = await SL.evaluate(() => ({ name: S.npcA?.name || '', log: S.log.slice(0, 4).map((e) => e.label + ' ' + e.total) }));
  T('Nächster Gegner greift an (kein «Angriff läuft»), Fehlschlag verbucht', /:/.test(st2.name) && st2.log.some((x) => /verfehlt/.test(x)), st2);
  /* 4: Treffer trotz klarem Fehlschlag nur nach Rückfrage */
  await SL.evaluate(() => { window.__cf = 0; window.confirm = () => (window.__cf++, false); });
  await SL.evaluate(() => { const t = document.querySelector('#prompt [data-act="npcHit"]'); if (t) { t.disabled = false; t.click(); } });
  await sleep(300);
  const cf = await SL.evaluate(() => ({ cf: window.__cf, open: !!S.npcA?.name }));
  T('Treffer bei klarem Fehlschlag: Rückfrage, «Nein» würfelt keinen Schaden', cf.cf >= 1 && cf.open, cf);
  await SL.evaluate(() => { Math.random = window.__mr; XA.npcMiss(); });
  /* 5: besiegter Gegner ist kein Ziel mehr */
  await SL.evaluate((id) => { const c = S.combat; const n = c.npcs.find((x) => x.id === id); n.hp = 0; saveCombat(c); }, ids[0]);
  await P.evaluate((id) => { S.tgt = (order().find((x) => x.npc && x.key.includes(id)) || {}).key || ''; }, ids[0]);
  const tg = await until(P, () => S.combat.npcs.some((n) => +n.hp <= 0), 8000) && (await P.evaluate((id) => { const h = tgtSelect(); return { has: h.includes('value="' + (order().find((x) => x.npc && x.key.includes(id)) || {}).key + '"'), tgt: S.tgt, keys: order().map((x) => x.key) }; }, ids[0]));
  T('Besiegter Gegner nicht mehr in der Zielliste, gewähltes Ziel fällt weg', tg && !tg.has && !tg.tgt, tg);
  /* 5b (PO 15.12.): Spielerschaden an Gegnern trägt die SL ein; Spieler sehen keine Gegner-TP im Verlauf */
  const hp0 = await SL.evaluate((id) => S.combat.npcs.find((x) => x.id === id).hp, ids[1]);
  const sent = await P.evaluate((id) => { const r = applyPrompt('n:' + id, 3, 'Langschwert', '', null, null, 'Hieb'); return { r, own: !!document.querySelector('#prompt [data-act="applyDmg"]') }; }, ids[1]);
  T('Spieler: kein eigenes Eintragen, Anfrage geht an die SL', sent.r === true && !sent.own, sent);
  const got = await until(SL, () => !!document.querySelector('#prompt [data-act="dmgReq"]'), 10000);
  T('SL: Anfrage mit Voll/Halb/Verfehlt erscheint', got, await SL.evaluate(() => $('#prompt')?.innerText));
  await SL.evaluate(() => document.querySelector('#prompt [data-act="dmgReq"][data-arg="1"]')?.click());
  await sleep(800);
  const hp1 = await SL.evaluate((id) => S.combat.npcs.find((x) => x.id === id).hp, ids[1]);
  T('SL «Voll»: Gegner verliert 3 TP', hp1 === hp0 - 3, { hp0, hp1 });
  T('Spieler: Kampfverlauf ohne Gegner-TP', await P.evaluate(() => clogView('Goblin erleidet 3 Schaden von Ilva (TP 4)') === 'Goblin erleidet 3 Schaden von Ilva'));
  T('SL: Kampfverlauf mit TP', await SL.evaluate(() => /TP 4/.test(clogView('Goblin erleidet 3 Schaden (TP 4)'))));
  /* 8: «Geschwächt» (Schwächen) gibt dem nächsten Angriff des Gegners Nachteil und verbraucht sich */
  await P.evaluate((id) => mastEff(cur(), 'Geschwächt (Nachteil auf nächsten Angriff)', 'n:' + id), ids[1]);
  const sapOn = await SL.waitForFunction((id) => (S.combat.effects || []).some((f) => f.tgt === 'n:' + id && /^Geschwächt/.test(f.name)), ids[1], { timeout: 10000 }).then(() => true, () => false);
  T('Vorbedingung: Effekt «Geschwächt» kommt bei der SL an', sapOn);
  await atk(ids[1]);
  await sleep(500);
  const sap = await SL.evaluate((id) => { const e = S.log.find((x) => x.sides === 20); return { label: e?.label, detail: e?.detail, left: (S.combat.effects || []).filter((f) => f.tgt === 'n:' + id && /^Geschwächt/.test(f.name)).length }; }, ids[1]);
  T('Geschwächter Gegner greift mit Nachteil an, Effekt verbraucht', /Nachteil: Geschwächt/.test(sap.label) && /^Nachteil/.test(sap.detail) && sap.left === 0, sap);
  await SL.evaluate(() => XA.npcMiss());
  /* 9: Schaden von Hand eingetragen, danach kommt derselbe Treffer an (Offline-Fall) – Warnung statt stillem Doppelschaden */
  const dd = await P.evaluate(() => { S.hitPend = null; orbPrompt(''); let i = $('#hpAmt'), tmp = false; if (!i) { i = document.createElement('input'); i.id = 'hpAmt'; document.body.appendChild(i); tmp = true; } i.value = '4'; const b = document.createElement('button'); b.dataset.act = 'hp'; b.dataset.arg = 'dmg'; document.body.appendChild(b); const hp0 = cur().play.hp; b.click(); b.remove(); if (tmp) i.remove(); const hp = cur().play.hp; hitPrompt({ by: 'Goblin: Krummsäbel', amount: 4, dtype: 'Hieb', t: Date.now() - 60000, fight: S.combat.id, cid: cur().id }); const txt = $('#prompt')?.innerText || ''; S.hitPend = null; orbPrompt(''); return { hp0, hp, txt }; });
  T('Später eintreffender Treffer warnt vor doppeltem Schaden', dd.hp === dd.hp0 - 4 && /schon selbst 4 Schaden/.test(dd.txt), dd);
  /* 13: Todesrettungswurf lässt sich nicht still mit «Zug beenden» überspringen */
  await SL.evaluate((u) => { const c = S.combat; c.turn = 'p:' + u; saveCombat(c); }, pu);
  await until(P, () => S.combat?.turn === 'p:' + UID, 8000);
  const ds = await P.evaluate(() => { const ch = cur(); const hp = ch.play.hp; ch.play.hp = 0; ch.play.stable = false; ch.play.dead = false; turnSt(ch).ds = false; window.__cf = 0; window.confirm = () => (window.__cf++, false); const turn0 = S.combat.turn; const b = document.createElement('button'); b.dataset.act = 'turnEnd'; document.body.appendChild(b); b.click(); b.remove(); const r = { cf: window.__cf, same: S.combat.turn === turn0 }; ch.play.hp = hp; commit(false); return r; });
  T('Bei 0 TP: «Zug beenden» fragt nach dem Todesrettungswurf, «Nein» bleibt am Zug', ds.cf >= 1 && ds.same, ds);
  /* 14: Durchspalten bietet nur andere, lebende Gegner an; ohne zweites Ziel kein leeres Fenster (NT-76, 25.12.) */
  const clv = await P.evaluate((ids) => { const ch = cur(); const go = () => masteryHit(ch, derive(ch, S.hb), { mastery: 'cleave', melee: true, name: 'Test' }, { i: 0, tgt: 'n:' + ids[1] }).prompt || ''; const has = (h, id) => h.includes('data-tgt="n:' + id); const tot = go(); const c0 = S.combat; S.combat = Object.assign({}, c0, { npcs: c0.npcs.map((n) => (n.id === ids[0] ? Object.assign({}, n, { hp: 1, hpMax: 7, v: 3 }) : n)) }); const leb = go(); S.combat = c0; return { erstes: has(tot, ids[1]) || has(leb, ids[1]), besiegt: has(tot, ids[0]), lebt: has(leb, ids[0]), tot: tot.slice(0, 200), leb: leb.slice(0, 300) }; }, ids);
  T('Durchspalten: weder erstes noch besiegtes Ziel wählbar', !clv.erstes && !clv.besiegt, clv);
  T('Durchspalten: lebendes zweites Ziel wird angeboten, ohne eines kein Fenster', clv.lebt && !clv.tot, clv);
  /* 15: Skelett verwundbar gegen Wucht – Hinweis und Vorschlag «Doppelt» */
  const sk = await SL.evaluate(() => ({ w: npcDmgMod('skeleton', 'Wucht'), h: npcDmgMod('skeleton', 'Hieb').sug }));
  T('Skelett: Wucht → Doppelt vorgeschlagen, Hieb → Voll', sk.w.sug === '2' && sk.w.cl.length === 1 && sk.h === '1', sk);
  /* 16: Initiative 999 und 999 temporäre TP nur nach Rückfrage */
  const pl = await P.evaluate(() => { window.__cf = 0; window.confirm = () => (window.__cf++, false); const i0 = S.myInit && S.myInit.v; let im = $('#initMan'), t1 = false; if (!im) { im = document.createElement('input'); im.id = 'initMan'; document.body.appendChild(im); t1 = true; } im.value = '999'; const b = document.createElement('button'); b.dataset.act = 'initSet'; document.body.appendChild(b); b.click(); b.remove(); if (t1) im.remove(); const i1 = S.myInit && S.myInit.v; let ha = $('#hpAmt'), t2 = false; if (!ha) { ha = document.createElement('input'); ha.id = 'hpAmt'; document.body.appendChild(ha); t2 = true; } ha.value = '999'; const tp0 = cur().play.temp || 0; const b2 = document.createElement('button'); b2.dataset.act = 'hp'; b2.dataset.arg = 'temp'; document.body.appendChild(b2); b2.click(); b2.remove(); if (t2) ha.remove(); return { cf: window.__cf, init: i1 === i0, temp: (cur().play.temp || 0) === tp0 }; });
  T('Initiative 999 und 999 temp. TP: Rückfrage, «Nein» übernimmt nichts', pl.cf >= 2 && pl.init && pl.temp, pl);
  /* 21: Streifen-Schaden kommt als Anfrage bei der SL an */
  await SL.evaluate(() => { S.dmgQ = []; S.dmgPend = null; orbPrompt(''); });
  const gz = await P.evaluate((id) => { const ch = cur(); ch.weapons = [{ w: 'greatsword', bonus: 0, mastery: true, ab: 'auto' }]; ch.masteries = ['greatsword']; commit(false); turnReset(ch, true); S.tgt = 'n:' + id; const c = derive(ch, S.hb); const i = c.attacks.findIndex((a) => a.mastery === 'graze'); if (i < 0) return { i, m: c.attacks.map((a) => a.name + ':' + a.mastery) }; weaponAttack(ch, i); return { i, dp: !!S.dp, n: S.dp && S.dp.a ? S.dp.a.name : c.attacks[i].name }; }, ids[1]);
  await sleep(1200);
  await P.evaluate(() => document.querySelector('#prompt [data-act="dpMiss"]')?.click());
  const gzOk = await until(SL, () => /Streifen/.test($('#prompt')?.innerText || '') && !!document.querySelector('#prompt [data-act="dmgReq"]'), 10000);
  T('Streifen bei Fehlschlag: Schaden geht als Anfrage an die SL', gzOk, { gz, sl: await SL.evaluate(() => $('#prompt')?.innerText), p: await P.evaluate(() => S.log.slice(0, 3).map((e) => e.label)) });
  await SL.evaluate(() => document.querySelector('#prompt [data-act="dmgReq"][data-arg="x"]')?.click());
  /* 22: Rettungswurf eines Gegners würfelt die SL */
  await P.evaluate((id) => { S.sv = null; orbPrompt(''); saveDmg({ expr: '2W6', label: 'Testzauber', ab: 'GES', dc: 13, half: true, tgt: 'n:' + id, type: 'Feuer' }); }, ids[1]);
  const svp = await P.evaluate(() => ({ sl: !!document.querySelector('#prompt [data-act="svRes"][data-arg="sl"]'), ok: !!document.querySelector('#prompt [data-act="svRes"][data-arg="ok"]') }));
  T('Spieler: kein «Geschafft/Misslungen», nur «Schaden würfeln – an die SL»', svp.sl && !svp.ok, svp);
  await P.evaluate(() => document.querySelector('#prompt [data-act="svRes"][data-arg="sl"]')?.click());
  const svs = await until(SL, () => /GES-RW SG 13/.test($('#prompt')?.innerText || ''), 10000);
  T('SL: Anfrage mit GES-RW SG 13 (digital gewürfelt oder selbst)', svs, await SL.evaluate(() => $('#prompt')?.innerText));
  await SL.evaluate(() => document.querySelector('#prompt [data-act="dmgReq"][data-arg="x"]')?.click());
  /* 23: gefallenes Ziel wird beim Monsterangriff nicht still vorausgewählt */
  await P.evaluate(() => { cur().play.hp = 0; commit(false); queueMe(); });
  await until(SL, () => Object.values(S.table).some((p) => p.char === 'Ilva' && +p.hp === 0), 10000);
  await SL.evaluate((u) => { S.npcA = { tgt: 'p:' + u }; }, pu);
  await atk(ids[1]);
  await sleep(500);
  const dn = await SL.evaluate(() => ({ tgt: S.npcA?.tgt, txt: $('#prompt')?.innerText || '' }));
  T('Monsterangriff: Ziel mit 0 TP nicht vorausgewählt, als «0 TP» markiert', dn.tgt === '' && /0 TP/.test(dn.txt), dn);
  await SL.evaluate(() => XA.npcMiss());
  await P.evaluate(() => { const ch = cur(); ch.play.hp = derive(ch, S.hb).hpMax; ch.play.dead = false; ch.play.stable = false; ch.play.ds = [0, 0]; if (typeof wakeUp === 'function') wakeUp(ch.play); commit(false); queueMe(); });
  /* 10: Kampfende beendet den Kampfrausch */
  await P.evaluate(() => { cur().play.raging = true; commit(false); });
  await SL.evaluate(() => saveCombat({ id: '', active: false, t: Date.now() }));
  T('Kampfende: Kampfrausch endet', await until(P, () => !S.combat?.active && !cur().play.raging, 10000), await P.evaluate(() => ({ act: S.combat?.active, rage: cur().play.raging })));
  /* 6: Zweiter Atem über den Punkt heilt */
  const sw = await P.evaluate(() => { const ch = cur(); const c = derive(ch, S.hb); ch.play.hp = 3; ch.play.res.sw = 0; commit(false); render(); const pip = document.createElement('button'); pip.dataset.act = 'pip'; pip.dataset.path = 'res.sw'; pip.dataset.arg = '1'; $('#view').appendChild(pip); pip.click(); pip.remove(); return { pip: true, hp: cur().play.hp, used: cur().play.res.sw, max: c.hpMax }; });
  T('Zweiter Atem über den Punkt: Nutzung verbraucht und TP geheilt', sw.pip && sw.used === 1 && sw.hp > 3, sw);
  /* 7: Trefferwürfel bei vollen TP fragt (ausserhalb des Kampfs) */
  await P.evaluate(() => { S.combat = null; S.modal = null; $('#modal').hidden = true; });
  const hd = await P.evaluate(() => { window.__cf = 0; window.confirm = () => (window.__cf++, false); const ch = cur(); ch.play.hp = derive(ch, S.hb).hpMax; ch.play.hdUsed = 0; commit(false); render(); const b = document.createElement('button'); b.dataset.act = 'spendHd'; $('#view').appendChild(b); b.click(); b.remove(); return { act: !!S.combat?.active, hr: rule("hdrest"), pools: derive(cur(), S.hb).hdPool.length, md: S.modal, cf: window.__cf, used: cur().play.hdUsed, dlg: S.modal === 'srest' ? $('#modal').innerText : '' }; });
  T('Trefferwürfel bei vollen TP: Rückfrage bzw. Warnung im Rastfenster, nichts verbraucht', (hd.cf >= 1 || /volle TP/.test(hd.dlg)) && hd.used === 0, hd);
  /* 11: «Liegend» heisst «aufstehen» und endet mit der langen Rast */
  const pr = await P.evaluate(() => { const ch = cur(); condAddManual(ch, ['prone']); commit(false); const h = condBlock(ch.play); doRest(ch, 'long', true); return { chip: /Liegend · aufstehen/.test(h), after: (cur().play.cond || []).includes('prone') }; });
  T('Liegend: Knopf «aufstehen», nach langer Rast nicht mehr liegend', pr.chip && !pr.after, pr);
  /* 12: Heiltrank bei vollen TP fragt, «Nein» verbraucht nichts */
  const pt = await P.evaluate(() => { const ch = cur(); ch.play.hp = derive(ch, S.hb).hpMax; ch.items = [{ uid: 'pt1', id: 'potion-heal', att: false, eq: false, qty: 2, w: '' }]; commit(false); window.__cf = 0; window.confirm = () => (window.__cf++, false); const b = document.createElement('button'); b.dataset.act = 'itDrink'; b.dataset.arg = 'pt1'; $('#view').appendChild(b); b.click(); b.remove(); return { cf: window.__cf, qty: cur().items[0]?.qty }; });
  T('Heiltrank bei vollen TP: Rückfrage, nichts verbraucht', pt.cf >= 1 && pt.qty === 2, pt);
  /* 17: Zahlenfelder halten ihre Grenzen (Magiebonus 999, GES −5) */
  const nb = await P.evaluate(() => { const mk = (bind, v, mn, mx) => { const i = document.createElement('input'); i.type = 'number'; i.dataset.bind = bind; i.dataset.type = 'num'; i.min = mn; i.max = mx; i.value = v; $('#view').appendChild(i); i.dispatchEvent(new Event('change', { bubbles: true })); i.remove(); }; mk('armorBonus', '999', '0', '3'); mk('base.dex', '-5', '1', '20'); return { ab: cur().armorBonus, dex: cur().base.dex }; });
  T('Magiebonus 999 → 3, GES −5 → 1', nb.ab === 3 && nb.dex === 1, nb);
  /* 18: Stufenaufstieg zeigt den tatsächlichen TP-Zuwachs (Zwerg +1 je Stufe) */
  const lu = await P.evaluate(() => { const ch = cur(); ch.species = 'dwarf'; ch.hpMode = 'avg'; commit(false); render(); S.modal = null; const b = document.createElement('button'); b.dataset.act = 'lvlUp'; $('#view').appendChild(b); b.click(); b.remove(); const txt = $('#modal .luhpv b')?.textContent || ''; const pv = luPreview(ch, ch.cls, null); S.modal = null; $('#modal').hidden = true; return { txt, diff: pv.a.hpMax - pv.b.hpMax }; });
  T('Stufenaufstieg: angezeigter TP-Zuwachs = tatsächlicher', new RegExp('^\\+' + lu.diff + ' TP').test(lu.txt), lu);
  /* 19: «Aktiven Helden senden» ohne Held: kein Programmfehler */
  await SL.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'txSend'; document.body.appendChild(b); b.click(); b.remove(); });
  await sleep(300);
  /* 20: eingefügte Einladung im Heldenimport wird erkannt */
  const iv = await P.evaluate(() => { openModal('import'); $('#imText').value = 'Komm an den Tisch!\nRaumcode: test-abc123'; window.__cf = 0; window.confirm = () => (window.__cf++, false); $('#modal [data-act="doImport"]').click(); const r = { cf: window.__cf, err: !$('#imErr').hidden }; S.modal = null; $('#modal').hidden = true; return r; });
  T('Einladung im Heldenimport: Frage «beitreten?» statt Fehlermeldung', iv.cf === 1 && !iv.err, iv);
  /* 24 (PO 15.12.): Magie-Eingeweihter – Zauberattribut ohne Wahl nach Liste */
  const mi = await P.evaluate(() => { const d = (f) => derive(normChar(newChar({ cls: 'fig', level: 4, asi: { 4: { feat: f } }, mi: { asi4: { spell: f === 'mi-wiz' ? 'shield' : 'cure-wounds', cantrips: [] } } })), S.hb).extraSpells.map((e) => e.ab); return { wiz: d('mi-wiz'), cle: d('mi-cle') }; });
  T('Magie-Eingeweihter: Magier INT, Kleriker WEI', mi.wiz.length && mi.wiz.every((a) => a === 'int') && mi.cle.length && mi.cle.every((a) => a === 'wis'), mi);
  /* 25: «Hier noch offen» wächst – der Inhalt darunter bleibt unter dem Finger */
  await P.setViewportSize({ width: 390, height: 700 });
  const jp = await P.evaluate(async () => { S.modal = null; $('#modal').hidden = true; const n = newChar({ name: 'Neuer Held' }); n.building = true; S.chars[n.id] = n; S.cur = n.id; S.view = 'build'; S.step = 1; render(); window.scrollTo(0, 400); await new Promise((r) => setTimeout(r, 50)); const ref = [...document.querySelectorAll('#view .panel *')].find((e) => e.getBoundingClientRect().top > 300); const y0 = ref ? ref.getBoundingClientRect().top : null; const bo = buildOpen; buildOpen = (c) => bo(c).concat([{ st: 1, t: 'Test eins' }, { st: 1, t: 'Test zwei' }]); render(); await new Promise((r) => setTimeout(r, 50)); buildOpen = bo; const ref2 = ref && [...document.querySelectorAll('#view .panel *')].find((e) => e.isEqualNode(ref)); return { y0, y1: ref2 ? ref2.getBoundingClientRect().top : null }; });
  T('«Hier noch offen» verschiebt den Inhalt darunter nicht', jp.y0 !== null && Math.abs(jp.y1 - jp.y0) < 2, jp);
  /* 26: SL-Ablauf – «Beute würfeln» zeigt das Ergebnis (Bereich geht auf) */
  const lr = await SL.evaluate(async () => { S.modal = null; $('#modal').hidden = true; S.view = 'camp'; S.loot = null; S.gPre = null; render(); const det0 = document.querySelector('details.gift'); if (det0) det0.open = false; if (!lootFoes().list.length) S.lastFoes = [{ mid: Object.keys(BESTIARY).find((k) => CR_XP[BESTIARY[k][1]] > 0) }]; XA.lootRoll(); await new Promise((r) => setTimeout(r, 300)); const d = document.querySelector('details.gift'); return { loot: !!S.loot, open: !!d && d.open, res: !!document.querySelector('.lootres') }; });
  T('Beute würfeln: Ergebnis sichtbar (Bereich offen)', lr.loot && lr.open && lr.res, lr);
  /* 27–29: Neuladen mitten im Ablauf – Heilung vor der Zielwahl, Schadensauswertung, kurze Gruppenrast */
  const rl = async () => { await P.reload(); await until(P, () => typeof S !== 'undefined' && !!cur() && !!S.camp && !!DB && !!S.meta, 20000); };
  await P.evaluate(() => { const il = Object.values(S.chars).find((c) => c.name === 'Ilva'); if (il) { S.cur = il.id; S.view = 'sheet'; commit(false); } S.dp = null; S.healPend = null; S.modal = null; $('#modal').hidden = true; orbPrompt(''); healPrompt(cur(), 5, 'Heilendes Wort', false); });
  await sleep(400);
  await rl();
  T('Neuladen vor der Zielwahl: «Heilendes Wort» ist wieder da', await until(P, () => !!S.healPend && /Heilendes Wort/.test($('#prompt')?.innerText || '') && !!document.querySelector('#prompt [data-act="healGo"]'), 12000), await P.evaluate(() => ({ p: $('#prompt')?.innerText, ss: Object.keys(sessionStorage) })));
  await P.evaluate(() => document.querySelector('#prompt [data-act="healGo"][data-arg="x"]')?.click());
  await sleep(300);
  T('… nach «Nur gewürfelt» kommt sie nicht wieder', await P.evaluate(() => !sessionStorage.getItem('hb_open_heal')));
  await P.evaluate((id) => { const ch = cur(); turnReset(ch, true); S.tgt = 'n:' + id; weaponAttack(ch, 0); }, ids[1]);
  await until(P, () => !!document.querySelector('#prompt [data-act="dpMiss"]'), 6000);
  await rl();
  T('Neuladen in der Angriffsauswertung: Auswertung ist wieder da', await until(P, () => !!S.dp && !!document.querySelector('#prompt [data-act="dpMiss"]'), 12000), await P.evaluate(() => ({ p: $('#prompt')?.innerText, ss: Object.keys(sessionStorage) })));
  await P.evaluate(() => { S.dp = null; orbPrompt(''); render(); });
  /* Generalprobe 27.12.: ein offener Angriffszauber verschwand beim Neuladen ohne jeden Hinweis, Platz und Aktion waren weg */
  const hinweis = () => P.evaluate(() => histLoad().filter((h) => /durch das Neuladen abgebrochen/.test(h.label)).length);
  await P.evaluate(() => spellAttack(cur(), { name: 'Lenkendes Geschoss', id: 'guiding-bolt' }, 1, '4W6', '', 'Gleissend', 4));
  await until(P, () => !!document.querySelector('#prompt [data-act="saMiss"]'), 6000);
  await rl();
  T('Neuladen bei offenem Angriffszauber: Hinweis nennt den Zauber', await until(P, () => histLoad().some((h) => /«Lenkendes Geschoss» wurde durch das Neuladen abgebrochen/.test(h.label)), 12000), await P.evaluate(() => [Object.keys(sessionStorage), histLoad()[0]]));
  await P.evaluate(() => spellAttack(cur(), { name: 'Lenkendes Geschoss', id: 'guiding-bolt' }, 1, '4W6', '', 'Gleissend', 4));
  await until(P, () => !!document.querySelector('#prompt [data-act="saMiss"]'), 6000);
  await P.evaluate(() => document.querySelector('#prompt [data-act="saMiss"]').click());
  await sleep(400);
  await rl();
  await sleep(4000);
  T('… nach dem Abschluss kein Hinweis', (await hinweis()) === 1, await hinweis());
  await SL.evaluate(() => { const c = S.combat; c.active = false; saveCombat(c); });
  await until(P, () => !S.combat?.active);
  await SL.evaluate(() => { const t = document.createElement('button'); t.dataset.act = 'grpRest'; t.dataset.arg = 'short'; document.body.appendChild(t); t.click(); t.remove(); });
  const sr1 = await until(P, () => S.modal === 'srest', 10000);
  await rl();
  T('Neuladen bei offener kurzer Gruppenrast: Fenster ist wieder da', sr1 && (await until(P, () => S.modal === 'srest', 12000)), { sr1, m: await P.evaluate(() => S.modal) });
  await P.evaluate(() => document.querySelector('#modal [data-act="srCancel"]')?.click());
  await rl();
  await sleep(1500);
  T('… nach «Abbrechen» nicht nochmals', await P.evaluate(() => S.modal !== 'srest'));
  /* 30–35: Erschaffung und Auffindbarkeit */
  const er = await P.evaluate(async () => {
    S.modal = null; $('#modal').hidden = true; orbPrompt('');
    const n = normChar(newChar({ name: 'Probe', cls: 'fig' })); n.building = true; S.chars[n.id] = n; S.cur = n.id; commit(false);
    XA.kitTake(null, 'cls:0', null, n); const k0 = kitTaken(n, 'cls'), a0 = n.armor;
    XA.kitTake(null, 'cls:1', null, n); const k1 = kitTaken(n, 'cls');
    const click = (act, arg) => { const b = document.createElement('button'); b.dataset.act = act; b.dataset.arg = arg; document.body.appendChild(b); b.click(); b.remove(); };
    n.method = 'pointbuy'; n.base = { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 8 }; commit(false);
    click('method', 'standard'); click('method', 'pointbuy'); const pb = { ...n.base };
    const w = normChar(newChar({ name: 'Zaubrer', cls: 'wiz', bg: 'sage' })); w.building = true; w.mi = { bg: { cantrips: ['light'] } }; S.chars[w.id] = w; S.cur = w.id; S.view = 'build'; S.step = 4; commit(false); render();
    const chipL = [...document.querySelectorAll('[data-act="toggle"][data-val="light"]')].find((b) => /cantrips$/.test(b.dataset.path));
    const mark = chipL ? chipL.textContent : '';
    if (chipL) chipL.click();
    await new Promise((r) => setTimeout(r, 200));
    const toast = $('#mini')?.innerText || '';
    const rk = srchRun('RK').slice(0, 1).map((e) => e.name)[0];
    const ang = srchRun('Angriff').some((e) => e.cat === 'rule' && /Aktionen im Zug/.test(e.name));
    turnPill(true); const tg = !!document.querySelector('#turnpill [data-act="turnGo"]'); turnPill(false);
    const xw = normChar(newChar({ cls: 'fig' })); xw.xp = 300;
    return { k0, a0, k1, armor: n.armor, pb, mark, toast, rk, ang, tg, up: typeof xpCrossed === 'function' ? xpCrossed(xw, 0) : -1, up2: typeof xpCrossed === 'function' ? xpCrossed(xw, 300) : -1 };
  });
  T('Startausrüstung: beim Erschaffen umschaltbar', er.k0 === '0' && er.k1 === '1', er);
  T('Attributsmethode wechseln: Punktekauf bleibt erhalten', er.pb.str === 15 && er.pb.dex === 14, er.pb);
  T('Zaubertrick aus dem Talent ist in der Auswahl markiert', /hast du schon/.test(er.mark), er.mark);
  T('Doppelte Wahl meldet sich sofort', /Doppelt gewählt/.test(er.toast), er.toast);
  T('Suche: «RK» findet Rüstungsklasse, «Angriff» die Aktionen', er.rk === 'RK – Rüstungsklasse' && er.ang, er);
  T('«Du bist am Zug» führt zu Angriff und Aktionen; Stufenaufstieg meldet sich beim Erreichen', er.tg && er.up === 2 && er.up2 === 0, er);
  /* 36: Zugleiste passt auch mit «Angriff · Aktionen» auf schmale Handys */
  const pills = [];
  for (const w of [320, 360, 390]) { await P.setViewportSize({ width: w, height: 740 }); pills.push(await P.evaluate(() => { turnPill(true); const t = $('#turnpill'); t.classList.add('on'); const r = t.getBoundingClientRect(); const ok = r.left >= 0 && r.right <= innerWidth; turnPill(false); return ok; })); }
  T('Zugleiste am Handy ganz sichtbar (320/360/390 px)', pills.every(Boolean), pills);
  /* 37–40: Nutzertests Runde 2 (Haiku/Sonnet) */
  await P.setViewportSize({ width: 1000, height: 800 });
  await SL.evaluate((m) => { saveCombat({ id: 'k' + hpNewId(), active: true, round: 1, turn: null, npcs: [], t: Date.now() }); encInsert([{ mid: m, n: 2 }], 'Test', { groupInit: true, rollHp: false, surprised: false, reserve: false }); S.dmgQ = []; S.dmgPend = null; orbPrompt(''); }, mid);
  await until(P, () => !!S.combat?.active && (S.combat.npcs || []).length === 2);
  await P.evaluate(() => { const il = Object.values(S.chars).find((c) => c.name === 'Ilva'); S.cur = il.id; S.view = 'sheet'; S.modal = null; $('#modal').hidden = true; S.sv = null; S.dp = null; S.healPend = null; orbPrompt(''); render(); });
  const ar = await P.evaluate(() => { saveDmg({ expr: '3W6', label: 'Brennende Hände', ab: 'GES', dc: 13, half: true, type: 'Feuer', areaMax: 40 }); const sel = [...document.querySelectorAll('#prompt input[id^="svArea"]')]; sel.forEach((x) => (x.checked = true)); /* V1: ankreuzen */ const n = sel.length; document.querySelector('#prompt [data-act="svRes"][data-arg="areaSl"]')?.click(); return { n, open: !!S.sv }; });
  const arOk = await until(SL, () => ((S.dmgQ || []).length + (document.querySelector('#prompt [data-act="dmgReq"]') ? 1 : 0)) >= 2 && /RW SG 13/.test($('#prompt')?.innerText || ''), 10000);
  T('Flächenzauber mit SL: Spieler wählt Gegner, je Gegner eine Anfrage mit Rettungswurf an die SL', ar.n >= 2 && !ar.open && arOk, { ar, sl: await SL.evaluate(() => ({ q: (S.dmgQ || []).length, p: $('#prompt')?.innerText })) });
  await SL.evaluate(() => { S.dmgQ = []; document.querySelector('#prompt [data-act="dmgReq"][data-arg="x"]')?.click(); orbPrompt(''); });
  const nh = await SL.evaluate(async () => { $('#mini').innerHTML = ''; const n0 = S.log.length; S.npcA = { name: 'Testgegner: Biss', dmg: '1W6', dtype: 'Stich', nat: 12, total: 15, tgt: '', fightId: S.combat.id }; XA.npcHit(); await new Promise((r) => setTimeout(r, 150)); return { toast: $('#mini').innerText, rolled: S.log.length !== n0, still: !!S.npcA?.name }; });
  T('Gegnerangriff ohne Ziel: erst Ziel wählen, nichts gewürfelt', /Kein Ziel gewählt/.test(nh.toast) && !nh.rolled && nh.still, nh);
  await SL.evaluate(() => { S.npcA = null; orbPrompt(''); });
  const lp = await P.evaluate(() => { S.modal = null; $('#modal').hidden = true; const n = normChar(newChar({ name: 'Offen', cls: 'wiz' })); n.building = true; S.chars[n.id] = n; S.cur = n.id; S.view = 'build'; S.step = STEP_END; render(); const w = derive(n, S.hb).warn.length; let q = 0; window.confirm = () => (q++, false); document.querySelector('.finish [data-act="view"][data-done]').click(); const b1 = !!n.building; window.confirm = () => (q++, true); S.view = 'build'; render(); document.querySelector('.finish [data-act="view"][data-done]').click(); return { w, q, b1, b2: !!n.building }; });
  T('«Losspielen» mit offenen Pflichtpunkten fragt nach', lp.w > 0 && lp.q === 2 && lp.b1 && !lp.b2, lp);
  const lb = await P.evaluate(() => { const n = normChar(newChar({ name: 'Kämpe', cls: 'fig' })); n.building = true; n.weapons = [{ w: 'greatsword', bonus: 0, mastery: false, ab: 'auto' }]; S.chars[n.id] = n; S.cur = n.id; XA.kitTake(null, 'cls:0', null, n); n.weapons.forEach((x) => (x.mastery = false)); S.view = 'build'; S.step = 5; render(); const tx = $('#view').innerText; return { plus: /＋ Meisterschaft/.test(tx), kit: /Stattdessen dieses/.test(tx) && /✓ Übernommen/.test(tx) }; });
  T('Meisterschaft ungewählt mit «＋», Startpaket «✓ Übernommen» / «Stattdessen dieses»', lb.plus && lb.kit, lb);
  T('Keine Programmfehler', !errs.length, errs);
  console.log(`\n${pass} ok, ${fail} fehlgeschlagen`);
  await b.close(); web.close(); bsrv.close(); aedes.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
