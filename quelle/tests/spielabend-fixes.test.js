/* Korrekturen vor dem Spielabend (PO 7.12.): ChatGPT-Audit PL-01–PL-03 und Probelauf F1–F8.
   PL-01 ungültige eigene Würfeleingabe bricht ab und bleibt zum Korrigieren stehen · PL-02 Aufbauressourcen beginnen leer ·
   PL-03 Wechsel von Klasse/Hintergrund nimmt das alte Startpaket heraus (auch Altbestand per Knopf) · F1 erster Tipp nach
   Zahleneingabe im Begegnungsplaner wirkt · F2 −/+ ohne Betrag meldet sich · F3 Heilung durch Mitspieler zum Eintragen ·
   F4 Rast im Kampf mit Ausweg · F5 Handy: bei offenem Dialog nur eine kompakte Mitspieler-Meldung · F7 SL-Hinweis nennt den Grund ·
   F8 Heilziele: Gegner zuletzt, ohne TP.
   Aufruf: node tests/spielabend-fixes.test.js [index.html] */
const { chromium } = require('playwright'); const path = require('path');
const target = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'index.html'));
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info))); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('hb_dice_fx', 'aus'); localStorage.setItem('hb_w3d', '0'); });
  await p.goto('file://' + target); await p.waitForTimeout(500);
  await p.waitForFunction(() => typeof S === 'undefined' || !!document.querySelector('#view *'), null, { timeout: 20000 });
  const W = (ms) => p.waitForTimeout(ms);
  /* Knopf mit data-act einfügen und echt anklicken (gleicher Weg wie die App-Knöpfe, mit Klick-Rahmen) */
  const tap = async (act, arg, extra) => { await p.evaluate(([act, arg, extra]) => { document.querySelector('#tbtn')?.remove(); const b = document.createElement('button'); b.id = 'tbtn'; b.dataset.act = act; if (arg !== undefined) b.dataset.arg = arg; Object.assign(b.dataset, extra || {}); b.textContent = 'x'; document.querySelector('#view').prepend(b); }, [act, arg, extra]); await p.click('#tbtn'); await W(150); };
  const fresh = (o) => p.evaluate((o) => { Object.keys(S.chars).forEach((k) => delete S.chars[k]); const c = o ? normChar(newChar(o)) : sampleChar(); S.chars[c.id] = c; S.cur = c.id; S.view = 'sheet'; S.mg = 'kampf'; S.camp = ''; S.combat = null; S.log = []; S.rules = null; localStorage.removeItem('hb_rules'); hlSetLevel('std'); render(); }, o);

  /* ---- PL-03 Startausrüstung ---- */
  await fresh({ name: 'Kit', cls: 'fig', species: 'human' });
  await p.evaluate(() => { S.view = 'build'; render(); XA.kitTake(null, 'cls:0'); });
  let r = await p.evaluate(() => { const ch = cur(); return { arm: ch.armor, w: ch.weapons.map((x) => x.w), gm: +coinsOf(ch).gm || 0, inv: ch.inv.map((x) => x.n + ':' + x.qty) }; });
  T('PL-03: Kämpfer-Paket A eingetragen (Kettenhemd, Waffen, Gold)', r.arm === 'chainmail' && r.w.includes('greatsword') && r.gm === 4, r);
  /* PO 21.12.: Klassenwechsel fragt jetzt, weil das Startpaket herausgenommen wird – bestätigen und die Frage mitprüfen */
  await p.evaluate(() => { window.__q = ''; window.confirm = (m) => ((window.__q = m), true); });
  await tap('setCls', 'wiz');
  T('PL-03: Klassenwechsel nennt das Startpaket in der Rückfrage', await p.evaluate(() => /Startpaket der Klasse/.test(window.__q)), await p.evaluate(() => window.__q));
  r = await p.evaluate(() => { const ch = cur(); return { cls: ch.cls, arm: ch.armor, w: ch.weapons.map((x) => x.w), gm: +coinsOf(ch).gm || 0, inv: ch.inv.map((x) => x.n + ':' + x.qty), kit: ch.startKit }; });
  T('PL-03: Klassenwechsel nimmt das alte Paket heraus (keine Rüstung ohne Übung)', r.cls === 'wiz' && r.arm === 'none' && !r.w.includes('greatsword') && !r.w.includes('javelin') && r.gm === 0 && !r.inv.some((x) => /Dungeonpaket|Wurfspeer/.test(x)) && !(r.kit && r.kit.cls), r);
  await p.evaluate(() => { XA.kitTake(null, 'cls:0'); });
  r = await p.evaluate(() => { const ch = cur(); return { w: ch.weapons.map((x) => x.w), gm: +coinsOf(ch).gm || 0 }; });
  T('PL-03: neues Paket ohne Verdoppelung', r.w.includes('quarterstaff') && !r.w.includes('greatsword') && r.gm === 5, r);
  await p.evaluate(() => { const ch = cur(); ch.inv.push({ n: 'Mein Talisman', qty: 1, kg: 0 }); });
  await tap('setCls', 'fig');
  T('PL-03: Selbst Eingetragenes bleibt beim Wechsel', await p.evaluate(() => cur().inv.some((x) => x.n === 'Mein Talisman')));
  /* Altbestand: Paket einer früheren Klasse noch eingetragen → Hinweis mit Knopf */
  await p.evaluate(() => { const ch = cur(); ch.startKit = {}; kitApply(ch, START_KITS.fig[0]); ch.startKit = { cls: 'fig:0' }; ch.cls = 'wiz'; S.view = 'build'; for (let st = 0; st < 9; st++) { S.step = st; render(); if (document.querySelector('[data-act="kitUndo"]')) break; } });
  r = await p.evaluate(() => ({ btn: !!document.querySelector('[data-act="kitUndo"][data-arg="cls"]'), txt: (document.querySelector('[data-act="kitUndo"]')?.parentElement?.textContent || '') }));
  T('PL-03: Altbestand zeigt «Altes Paket entfernen» mit Inhalt', r.btn && /Kettenpanzer/.test(r.txt), r);
  await p.click('[data-act="kitUndo"][data-arg="cls"]'); await W(150);
  r = await p.evaluate(() => { const ch = cur(); return { arm: ch.armor, w: ch.weapons.map((x) => x.w), btn: !!document.querySelector('[data-act="kitUndo"]') }; });
  T('PL-03: Knopf entfernt Rüstung und Waffen des alten Pakets', r.arm === 'none' && !r.w.includes('greatsword') && !r.btn, r);

  /* ---- PL-02 Aufbauressource ---- */
  await fresh({ name: 'Takt', cls: 'brd', species: 'human', level: 3 });
  r = await p.evaluate(() => { const ch = cur(); ch.sub = 'klingentakt'; commit(); const c = derive(ch, S.hb); const t = c.res.find((x) => x.k === 'takt'); return { has: !!t, used: ch.play.res.takt, max: t && t.max }; });
  T('PL-02: Klingentakt beginnt mit 0 verfügbaren Taktpunkten', r.has && r.used === r.max, r);
  r = await p.evaluate(() => { const ch = cur(); ch.play.res.takt = 1; commit(); return ch.play.res.takt; });
  T('PL-02: vorhandener Stand wird nicht überschrieben', r === 1, r);

  /* ---- PL-01 eigene Würfel ---- */
  await fresh();
  await p.evaluate(() => { localStorage.setItem('hb_echt', '1'); render(); });
  const STR = { mod: '3', kind: 'check:str', label: 'Stärke-Wurf' };
  await p.evaluate(() => { S.echtV = '25'; S.log = []; });
  await tap('d20', undefined, STR); await W(100);
  r = await p.evaluate(() => ({ log: S.log.length, v: S.echtV, mini: document.querySelector('#mini').textContent }));
  T('PL-01: ungültiger W20 (25) würfelt nicht, Eingabe bleibt stehen', r.log === 0 && r.v === '25' && /Wurf ungültig: 25/.test(r.mini), r);
  await p.evaluate(() => { S.echtV = '15'; });
  await tap('d20', undefined, STR); await W(100);
  r = await p.evaluate(() => ({ log: S.log.length, nat: S.log[0] && S.log[0].nat, v: S.echtV }));
  T('PL-01: gültiger W20 (15) wird übernommen', r.log === 1 && r.nat === 15 && r.v === '', r);
  await p.evaluate(() => { const ch = cur(); ch.play.localFight = true; turnReset(ch); S.echtV = '30'; S.log = []; render(); });
  await tap('atk', '0');
  r = await p.evaluate(() => ({ a: turnSt(cur()).a, log: S.log.length, v: S.echtV, prompt: !document.querySelector('#prompt')?.hidden && document.querySelector('#prompt')?.textContent.length > 0 }));
  T('PL-01: Angriff mit ungültigem Wurf bucht keine Aktion', r.a === 0 && r.log === 0 && r.v === '30', r);
  await p.evaluate(() => { localStorage.removeItem('hb_echt'); S.echtV = ''; cur().play.localFight = false; orbPrompt(''); S.dp = null; render(); });

  /* ---- F4 Rast im Kampf ---- */
  await fresh();
  await p.evaluate(() => { const ch = cur(); ch.play.localFight = true; ch.play.hp = 10; render(); });
  await tap('rest', 'long');
  let d = await p.evaluate(() => { const x = document.querySelector('#ynDlg .dlg'); return x ? x.textContent : ''; });
  T('F4: Rast im Kampf fragt «Trotzdem (SL erlaubt)»', /Keine Rast im Kampf/.test(d) && /Trotzdem \(SL erlaubt\)/.test(d), d);
  if (d) { await p.click('#ynDlg [data-yn="1"]'); await W(250); }
  r = await p.evaluate(() => { const ch = cur(); return { hp: ch.play.hp, max: derive(ch, S.hb).hpMax, note: S.log.some((e) => /SL-Ausnahme: Keine Rast im Kampf – Der Kampf läuft noch/.test(e.label)) }; });
  T('F4/F7: «Trotzdem» rastet, SL-Hinweis nennt den Grund', r.hp === r.max && r.note, r);

  /* ---- F7 Grund im Hinweis ---- */
  await fresh();
  await p.evaluate(() => { const ch = cur(); ch.play.localFight = true; render(); });
  await p.evaluate(() => { document.querySelector('#view').insertAdjacentHTML('afterbegin', '<button id="c1" data-act="castSp" data-id="bless" data-lvl="1" data-mode="slot">x</button><button id="c2" data-act="castSp" data-id="command" data-lvl="1" data-mode="slot">y</button>'); });
  await p.click('#c1'); await W(100); await p.evaluate(() => { document.querySelector('#view').insertAdjacentHTML('afterbegin', '<button id="c2" data-act="castSp" data-id="command" data-lvl="1" data-mode="slot">y</button>'); }); await p.click('#c2'); await W(150);
  r = await p.evaluate(() => S.log.filter((e) => /^⚠/.test(e.label)).map((e) => e.label));
  T('F7: lockerer Hinweis nennt Zauber und beide Gründe', r.some((l) => /Regel locker: Befehl – Aktion schon verbraucht; Pro Zug darfst du nur einen Zauberplatz verbrauchen/.test(l)), r);
  await p.evaluate(() => { orbPrompt(''); S.sa = null; S.hitQ = []; S.hitPend = null; });

  /* ---- F3 Heilung durch Mitspieler ---- */
  await fresh();
  await p.evaluate(() => { orbPrompt(''); S.sa = null; S.hitQ = []; S.hitPend = null; const ch = cur(); ch.play.hp = 0; ch.play.cond = ['unconscious', 'prone', 'poisoned']; ch.play.condManual = ['poisoned']; render(); const me = ch.name.replace(/^Beispiel:\s*/, ''); healIncoming({ char: 'Sera' }, { label: 'Heilendes Wort → ' + me, total: 7, detail: 'Heilung für ' + me + ' · beendet Vergiftet – bitte auf dem eigenen Bogen eintragen', t: Date.now() }); });
  await W(100);
  d = await p.evaluate(() => document.querySelector('#prompt')?.textContent || '');
  T('F3: Heilung durch Mitspieler erscheint zum Eintragen', /Sera: Heilendes Wort heilt .*: 7 TP/.test(d) && /Vergiftet/.test(d), d);
  await p.click('#prompt [data-act="hitApply"][data-arg="1"]'); await W(150);
  r = await p.evaluate(() => { const P = cur().play; return { hp: P.hp, cond: P.cond }; });
  T('F3: «Eintragen» heilt, weckt auf und beendet Vergiftet', r.hp === 7 && !r.cond.includes('unconscious') && !r.cond.includes('poisoned'), r);
  r = await p.evaluate(() => { const before = !!S.hitPend; healIncoming({ char: 'Sera' }, { label: 'X → Jemand', total: 5, detail: 'Heilung für Jemand anders – bitte …', t: Date.now() }); return before || !!S.hitPend; });
  T('F3: Heilung für andere Helden wird nicht angeboten', r === false, r);

  /* ---- F8 Heilziele ---- */
  await fresh();
  r = await p.evaluate(() => { const ch = cur(); S.camp = 'raum'; UID = 'ich'; S.meta = { dm: 'sl', mercy: {} }; S.table = { ich: { char: ch.name }, u2: { char: 'Lyra' } };
    S.combat = { id: 'k1', active: true, round: 1, turn: 'p:ich', npcs: [{ id: 'n1', name: 'Goblin', hp: 5, hpMax: 7, init: 12 }, { id: 'n2', name: 'Wolf (Begleiter)', hp: 9, hpMax: 11, init: 10, ally: true }] };
    healPrompt(ch, 6, 'Wunden heilen', false); const t = document.querySelector('#prompt').textContent; const order = [...document.querySelectorAll('#prompt [data-act="healGo"]')].map((b) => b.textContent); return { t, order }; });
  const iGob = r.order.findIndex((x) => /Goblin/.test(x)), iLyra = r.order.findIndex((x) => /Lyra/.test(x));
  T('F8: Gegner ohne TP und nach den Mitspielern, Begleiter mit TP', iGob > iLyra && !/Goblin \(5\/7\)/.test(r.t) && /Goblin \(Gegner\)/.test(r.t) && /Wolf \(Begleiter\) \(9\/11\)/.test(r.t), r);
  await p.evaluate(() => { orbPrompt(''); S.healPend = null; S.combat = null; S.camp = ''; S.table = {}; });

  /* ---- F2 −/+ ohne Betrag ---- */
  r = await p.evaluate(() => { S.camp = ''; S.combat = { id: 'k2', active: true, round: 1, turn: '', npcs: [{ id: 'g1', name: 'Goblin', hp: 7, hpMax: 7, init: 5 }] }; const t = document.createElement('button'); t.dataset.d = 'dmg'; t.dataset.act = 'npcHp'; const before = S.combat.npcs[0].hp; let msg = ''; const old = bannerToast, oldCtx = npcCtxOK; bannerToast = (a, b) => { msg = a + ': ' + b; }; npcCtxOK = () => true; try { XA.npcHp(t, 'g1'); } finally { bannerToast = old; npcCtxOK = oldCtx; } const res = { msg, hp: S.combat.npcs[0].hp, before }; S.combat = null; return res; });
  T('F2: «−» ohne Betrag meldet «Betrag fehlt» statt still nichts', /Betrag fehlt/.test(r.msg) && r.hp === r.before, r);

  /* ---- F5 Handy: Mitspieler-Meldungen bei offenem Dialog ---- */
  r = await p.evaluate(() => { const m = document.querySelector('#mini'); m.innerHTML = '<div class="mt" id="mt1"><span class="sigil"></span><div><small>A · Initiative</small><b>14</b></div></div><div class="mt" id="mt2"><span class="sigil"></span><div><small>B · Initiative</small><b>9</b></div></div>'; orbPrompt('<div class="pr"><b>Test</b></div>'); const v = (id) => getComputedStyle(document.getElementById(id)).display; const s = getComputedStyle(document.querySelector('#mt1 .sigil')).display; const res = { first: v('mt1'), second: v('mt2'), sigil: s }; orbPrompt(''); m.innerHTML = ''; return res; });
  T('F5: Handy mit Dialog – nur die neueste Meldung, ohne Wappen', r.first !== 'none' && r.second === 'none' && r.sigil === 'none', r);

  /* ---- F1 Begegnungsplaner: Zahl eintippen, sofort tippen ---- */
  await fresh();
  r = await p.evaluate(() => { S.view = 'camp'; render(); encPlanner(); const k = Object.keys(BESTIARY)[0]; S.enc.mobs = [{ mid: k, n: 1 }]; encPlanner(); return { open: !!document.querySelector('#modal [data-enc="n"]'), rows: S.enc.mobs.length }; });
  await p.fill('#modal input[data-enc="n"]', '2');
  await p.click('#modal [data-act="encAddRow"]'); await W(200);
  r = await p.evaluate(() => ({ rows: S.enc.mobs.length, n: S.enc.mobs[0].n, inputs: document.querySelectorAll('#modal [data-enc="n"]').length }));
  T('F1: Zahl eintippen und direkt «+ Monster»: Zahl übernommen und Tipp wirkt', r.rows === 2 && r.n === 2 && r.inputs === 2, r);
  await p.evaluate(() => { $('#modal').hidden = true; S.modal = null; S.enc = null; });

  T('Keine Skriptfehler', errs.length === 0, errs);
  await b.close(); console.log(pass + ' / ' + (pass + fail) + ' bestanden'); process.exit(fail ? 1 : 0);
})();
