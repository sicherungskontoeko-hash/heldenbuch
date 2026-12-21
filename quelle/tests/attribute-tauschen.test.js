/* PO 20.12.: Standard- und 4W6-Werte als Vorrat sichtbar, Wählen tauscht statt doppelt, «Selbst verteilen» leert,
   «Vorschlag übernehmen» verteilt wieder nach Klasse. Bedienung über die sichtbaren Auswahlfelder und Knöpfe.
   Aufruf: node tests/attribute-tauschen.test.js [index.html] */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => r.abort());
  await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
  let pass = 0,
    fail = 0;
  const T = (name, ok, info) => {
    if (ok) {
      pass++;
      console.log('✔ ' + name);
    } else {
      fail++;
      console.log('✘ ' + name + ': ' + JSON.stringify(info));
    }
  };
  const st = () =>
    p.evaluate(() => ({
      base: { ...cur().base },
      pool: [...document.querySelectorAll('.abpool .abpv')].map((x) => x.textContent),
      res: [...document.querySelectorAll('#a-abil .abres b')].map((x) => x.textContent),
      btn: [...document.querySelectorAll('.btn')].map((x) => x.textContent).filter((x) => /verteilen|Vorschlag|würfeln/.test(x)),
      warn: derive(cur(), S.hb).warn.filter((w) => /Standardwerte|4W6/.test(w))
    }));
  await p.evaluate(() => {
    const h = normChar(newChar({ cls: 'wiz' }));
    h.method = 'standard';
    h.base = abilAuto(h, 'wiz');
    S.chars = { [h.id]: h };
    S.cur = h.id;
    S.view = 'build';
    S.step = 2;
    S.camp = '';
    S.modal = null;
    $('#modal').hidden = true;
    render();
  });
  let s = await st();
  T('Standardwerte: Vorrat sichtbar, alle vergeben, INT 15 beim Magier', s.pool.length === 6 && s.pool.every((x) => !/frei/.test(x)) && s.base.int === 15 && s.pool[0] === '15INT', s);
  /* Gegenprobe-Kern: Auswahlfelder mit data-type num ergaben über die Grenzprüfung NaN (Ergebnis 8) */
  await p.selectOption('select[data-bind="base.wis"]', '12');
  s = await st();
  T('Auswahl ergibt eine Zahl, nicht NaN', s.base.wis === 12 && s.res[4] !== '8', s);
  const fromDex = s.base.dex;
  await p.selectOption('select[data-bind="base.dex"]', '15');
  s = await st();
  T('Wählen tauscht: GES 15, INT bekommt den alten GES-Wert, kein Wert doppelt', s.base.dex === 15 && s.base.int === fromDex && !s.warn.length, s);
  T('«Vorschlag übernehmen» erscheint nach Abweichen', s.btn.includes('Vorschlag übernehmen'), s.btn);
  await p.click('button[data-act="abilClear"]');
  s = await st();
  T('«Selbst verteilen» leert alle Attribute, Vorrat ganz frei, Ergebnis «–»', Object.keys(s.base).length === 0 && s.pool.every((x) => /frei/.test(x)) && s.res.every((x) => x === '–'), s);
  T('Leere Attribute: «Losspielen» bekommt einen offenen Punkt', s.warn.length === 1, s.warn);
  await p.selectOption('select[data-bind="base.str"]', '15');
  await p.selectOption('select[data-bind="base.con"]', '15');
  s = await st();
  T('Freier Wert auf leeres Attribut, dann derselbe Wert woanders: wandert, STÄ wieder leer', s.base.con === 15 && s.base.str === undefined && s.pool.filter((x) => /frei/.test(x)).length === 5, s);
  await p.selectOption('select[data-bind="base.con"]', '');
  s = await st();
  T('«–» gibt einen Wert in den Vorrat zurück', s.base.con === undefined && s.pool.every((x) => /frei/.test(x)), s);
  await p.click('button[data-act="abilSuggest"]');
  s = await st();
  T('«Vorschlag übernehmen» verteilt nach Klasse', s.base.int === 15 && !s.warn.length && !s.btn.includes('Vorschlag übernehmen'), s);

  /* 4W6 mit doppelten Werten */
  await p.evaluate(() => {
    const h = cur();
    h.method = 'roll';
    h.rolled = [15, 15, 12, 11, 10, 9];
    abilAssign(h, h.rolled);
    render();
  });
  s = await st();
  T('4W6: Vorrat zeigt die sechs gewürfelten Werte, Neu würfeln vorhanden', s.pool.map((x) => parseInt(x)).join() === '15,15,12,11,10,9' && s.btn.includes('Neu würfeln'), s);
  const pr = await p.evaluate(() => CLASSES.wiz.prim.concat(ABIL_NEXT).filter((a, i, l) => l.indexOf(a) === i));
  await p.click('button[data-act="abilClear"]');
  await p.selectOption('select[data-bind="base.' + pr[0] + '"]', '15');
  await p.selectOption('select[data-bind="base.' + pr[1] + '"]', '15');
  s = await st();
  T('Zweite 15 ist frei: kein Tausch, beide Attribute haben 15', s.base[pr[0]] === 15 && s.base[pr[1]] === 15, s);
  await p.selectOption('select[data-bind="base.' + pr[2] + '"]', '15');
  s = await st();
  T('Dritte 15 gibt es nicht: tauscht mit einem Attribut, das 15 hat (dieses wird leer)', s.base[pr[2]] === 15 && [pr[0], pr[1]].filter((a) => s.base[a] === 15).length === 1, s);
  await p.click('button[data-act="abilSuggest"]');
  s = await st();
  T('4W6 «Vorschlag übernehmen»: alles verteilt, keine Warnung', !s.warn.length && Object.keys(s.base).length === 6, s);

  /* Freie Eingabe nach «Selbst verteilen» hat wieder Zahlen */
  await p.click('button[data-act="abilClear"]');
  await p.click('[data-act="method"][data-arg="manual"]');
  s = await st();
  T('Wechsel zu «Frei eingeben» nach Leeren: alle Attribute 8, keine leeren Felder', ['str', 'dex', 'con', 'int', 'wis', 'cha'].every((a) => s.base[a] === 8), s);
  /* PO 20.12.: Neuer Held über den Knopf – Volk, Hintergrund und Herkunftstalent nicht vorgewählt */
  const nh = await p.evaluate(() => {
    S.chars = {};
    S.cur = null;
    S.view = 'heroes';
    render();
    const b = [...document.querySelectorAll('[data-act="newChar"]')][0];
    if (!b) return { noBtn: true };
    b.click();
    const h = cur();
    const w = derive(h, S.hb).warn;
    S.step = 1;
    render();
    const on = [...document.querySelectorAll('.card.on')].map((x) => x.textContent.trim().slice(0, 20));
    const hint = /Noch kein Hintergrund gewählt/.test(document.body.innerText);
    goWarn(derive(h, S.hb), 'Hintergrund wählen.');
    const toBg = S.step === 1;
    const valid = validateChar(JSON.parse(JSON.stringify(h)));
    return { valid, sp: h.species, bg: h.bg, hf: h.humanFeat, plus: h.bgPlus, w: w.slice(0, 3), on, hint, toBg };
  });
  T(
    'Neuer Held: Volk und Hintergrund leer, keine Boni, offene Punkte «Volk wählen» und «Hintergrund wählen»',
    nh.sp === '' && nh.bg === '' && !Object.keys(nh.plus || {}).length && nh.w.includes('Volk wählen.') && nh.w.includes('Hintergrund wählen.') && !(nh.valid || []).length,
    nh
  );
  T('Herkunft: keine Volk- oder Hintergrundkarte vorgewählt, Hinweis sichtbar, offener Punkt führt hin', nh.hint && nh.toBg && !nh.on.some((x) => /Mensch|Soldat/.test(x)), nh);
  const pk = await p.evaluate(() => {
    document.querySelector('[data-act="setSpecies"][data-arg="human"]').click();
    document.querySelector('[data-act="setBg"][data-arg="sage"]').click();
    const h = cur(),
      c = derive(h, S.hb);
    return { sp: h.species, bg: h.bg, hf: h.humanFeat, w: c.warn.filter((x) => /Volk|Hintergrund wählen|Herkunftstalent/.test(x)), valid: validateChar(JSON.parse(JSON.stringify(h))) };
  });
  T('Mensch gewählt: Herkunftstalent bleibt offen («Mensch (Vielseitig): Herkunftstalent wählen.»)', pk.sp === 'human' && pk.hf === '' && pk.w.join() === 'Mensch (Vielseitig): Herkunftstalent wählen.', pk);
  T('Hintergrund gewählt: «Hintergrund wählen» weg, Weiser gesetzt', pk.bg === 'sage' && !pk.w.some((x) => /^Hintergrund wählen/.test(x)), pk);
  T('Keine Seitenfehler', !errors.length, errors);
  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
