/* Würfelergebnis bleibt stehen (PO 4.12.): nach einem Angriffswurf rollt der Würfel aus, das Ergebnis steht eine Sekunde
   allein, erst dann öffnet das Schadensfenster. Ohne Würfelanimation wie bisher nach 650 ms. Aufruf: node tests/wuerfel-pause.test.js */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let ok = 0, n = 0;
  const T = (name, pass, info) => { n++; if (pass) ok++; console.log((pass ? '✔ ' : '✘ ') + name + (pass ? '' : '  → ' + JSON.stringify(info))); };
  const open = async (diceFx) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((d) => { localStorage.setItem('hb_sample_done', '1'); if (d) localStorage.setItem('hb_dice_fx', d); }, diceFx);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL);
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    return { ctx, p };
  };
  const ATTACK = () => {
    $('#modal').hidden = true;
    S.modal = null;
    const h = normChar(newChar({ name: 'Mira', cls: 'fig', level: 5, species: 'human', weapons: [{ w: 'longsword' }] }));
    h.play.localFight = true;
    S.chars = { [h.id]: h };
    S.cur = h.id;
    S.view = 'sheet';
    S.mg = 'kampf';
    S.dp = S.sa = null;
    render();
    turnReset(h);
    window.__t0 = performance.now();
    weaponAttack(h, derive(h, S.hb).attacks.findIndex((a) => a.idx === 0));
    return !!S.dp;
  };
  const state = () => ({ dp: !!S.dp, ui: S.dp ? S.dp.ui !== undefined : null, prompt: !$('#prompt').hidden, t: Math.round(performance.now() - window.__t0) });
  /* Würfel normal (Standard) */
  {
    const { ctx, p } = await open();
    T('Wartezeit: Würfel normal 850 ms + 1 s Ergebnis', (await p.evaluate(() => rollHoldMs())) === 1850);
    T('Angriff startet Schadenswurf', await p.evaluate(ATTACK));
    await p.waitForTimeout(1300);
    const mid = await p.evaluate(state);
    T('Nach 1,3 s: Ergebnis steht noch allein, Schadensfenster noch zu', mid.dp && mid.ui === false && !mid.prompt, mid);
    await p.waitForTimeout(900);
    const end = await p.evaluate(state);
    T('Nach gut 2 s: Schadensfenster offen', end.ui === true, end);
    await p.evaluate(() => vfxSet('roll', 'kurz'));
    T('Wartezeit: Würfel kurz 300 ms + 1 s', (await p.evaluate(() => rollHoldMs())) === 1300);
    await ctx.close();
  }
  /* Würfel aus: unverändert 650 ms */
  {
    const { ctx, p } = await open('aus');
    T('Wartezeit ohne Würfelanimation unverändert 650 ms', (await p.evaluate(() => rollHoldMs())) === 650);
    await p.evaluate(ATTACK);
    await p.waitForTimeout(1000);
    const s = await p.evaluate(state);
    T('Ohne Animation: Schadensfenster nach 1 s offen', s.ui === true, s);
    await ctx.close();
  }
  if (errs.length) console.log('✘ Skriptfehler: ' + errs.join(' | '));
  console.log(ok + ' / ' + n + ' bestanden');
  await b.close();
  process.exit(ok === n && !errs.length ? 0 : 1);
})();
