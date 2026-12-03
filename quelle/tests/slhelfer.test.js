/* Claude als Helfer der Spielleitung: Lagebericht, Kopieren, Assistent (mit nachgebildeter sample-Fähigkeit).
   Aufruf: node tests/slhelfer.test.js [app.html] */
const { chromium } = require('playwright');
const path = require('path');
const target = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
(async () => {
  const b = await chromium.launch(); const errs = []; const out = []; const T = (n, ok, got) => out.push({ n, ok: !!ok, got });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + target); await p.waitForTimeout(450); await p.waitForFunction(() => typeof S === 'undefined' || !!document.querySelector('#view *'), null, { timeout: 20000 });
  await p.evaluate(() => { localStorage.setItem('hb_dice_fx', 'aus'); const s = sampleChar(); S.chars[s.id] = s; S.cur = s.id; d20(3, 'Stärke-Wurf', { kind: 'check:str' }); const d = advDb(); d.last = 'krug'; advSave(d); advSetSt('krug', (st) => { st.tab = 'ch'; st.ch = 'a2'; st.flags = { zwick: 'gut' }; return st; }); S.adv = 'krug'; S.view = 'adv'; render(); });
  const L = await p.evaluate(() => slLage('Wie reagiert der Elch?'));
  T('Lage: Rolle und Sprache für Claude', /Co-Spielleiter/.test(L) && /Schweizer Rechtschreibung/.test(L));
  T('Lage: Abenteuer, Hintergrund, Szene', /Wirtshaus zum letzten Krug/.test(L) && /Hintergrund/.test(L) && /Szene: Der Eingang/.test(L) && /Vorlesetext/.test(L));
  T('Lage: Entscheidungen bisher', /Schmuddeliger Gast am Morgen: gut/.test(L));
  T('Lage: Gruppe mit TP und RK', /Brann.*TP \d+\/\d+, RK \d+/.test(L));
  T('Lage: letzte Würfe mit Details', /Letzte Würfe[\s\S]*Stärke-Wurf = \d+ \(W20/.test(L));
  T('Lage: Frage am Ende', /## Frage der Spielleitung\nWie reagiert der Elch\?$/.test(L));
  T('Lage bleibt handlich (< 9000 Zeichen)', L.length < 9000, L.length);
  T('Knopf im Abenteuer', await p.evaluate(() => !!document.querySelector('.advhead [data-act="slOpen"]')));
  await p.tap('.advhead [data-act="slOpen"]'); await p.waitForTimeout(200);
  T('Dialog ohne Claude-Anbindung: «Lage kopieren»', await p.evaluate(() => S.modal === 'slh' && !!document.querySelector('.sldlg [data-act="slCopy"]') && !document.querySelector('[data-act="slAsk"]')));
  await p.tap('.slq [data-arg="nsc"]'); await p.waitForTimeout(80);
  T('Schnellwahl füllt die Frage', await p.evaluate(() => /Nebenfigur/.test($('#slQ').value)));
  await p.tap('.sldlg [data-act="slCopy"]'); await p.waitForTimeout(250);
  const clip = await p.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR ' + e.message; } });
  T('Kopieren legt die Lage samt Frage in die Zwischenablage', /Lage am Spieltisch/.test(clip) && /Nebenfigur/.test(clip), clip.slice(0, 80));
  /* Kampf am Tisch als Spielleitung */
  T('Lage: Kampf mit Reihenfolge und Gegner-TP', await p.evaluate(() => { UID = 'dm1'; S.camp = 'r'; S.meta = { dm: 'dm1' }; S.table = { dm1: { char: 'SL' }, u2: { char: 'Lyra', clsName: 'Magierin', level: 5, hp: 20, hpMax: 32, ac: 12, cond: ['Liegend'], init: { cid: 'k1', v: 15 } } }; S.combat = { id: 'k1', active: true, round: 2, turn: 'n:g1', npcs: [{ id: 'g1', mid: 'goblin', name: 'Goblin 1', v: 12, hp: 3, hpMax: 7, ac: 15, cond: [] }] }; const t = slLage(''); return /## Kampf · Runde 2 · am Zug: Goblin 1/.test(t) && /Goblin 1 \(Gegner\): TP 3\/7, RK 15/.test(t) && /Lyra \(Magierin 5\): TP 20\/32, RK 12, Liegend/.test(t); }));
  T('Knopf in den Werkzeugen der Spielleitung', await p.evaluate(() => /slOpen/.test(dmTools())));
  /* Die direkte Anbindung (claude.ai, Fähigkeit sample) ist seit PO 30.11. entfernt: auch ein Anbieter mit «sample» ändert den Dialog nicht */
  await p.evaluate(() => { window.__asked = 0; window.claude = Object.assign({}, window.claude || {}, { use: async (n) => { if (n === 'sample') window.__asked++; return null; } }); XA.slOpen(); });
  await p.waitForTimeout(200);
  T('Ohne Direktanbindung: kein «Claude fragen», nur «Lage kopieren»', await p.evaluate(() => !document.querySelector('[data-act="slAsk"]') && !!document.querySelector('.sldlg [data-act="slCopy"]') && window.__asked === 0));
  T('kein Querscrollen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.sldlg').scrollWidth <= document.querySelector('.sldlg').clientWidth + 1));
  await ctx.close();
  T('Keine Skriptfehler', errs.length === 0, errs);
  out.forEach((r) => console.log((r.ok ? '✔ ' : '✘ ') + r.n + (r.ok ? '' : '  → ' + JSON.stringify(r.got))));
  const f = out.filter((r) => !r.ok).length; console.log((out.length - f) + ' / ' + out.length + ' bestanden'); await b.close(); process.exit(f ? 1 : 0);
})();
