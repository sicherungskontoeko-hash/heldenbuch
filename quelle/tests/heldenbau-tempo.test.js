/* Heldenbau am Spielabend (PO 9.12., Grosstest R1-04/05/06/07/11): Werte und Hintergrundbonus folgen der Klasse,
   Hinweis bei doppelt gewählten Fertigkeiten und Zaubern, Sprachen als offener Punkt, Ziel-Liste Gegner zuerst.
   Aufruf: node tests/heldenbau-tempo.test.js [index.html] */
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
  const t = async (name, fn) => {
    try {
      const x = await p.evaluate(fn);
      if (x !== true) throw Error(JSON.stringify(x));
      pass++;
      console.log('✔ ' + name);
    } catch (e) {
      fail++;
      console.log('✘ ' + name + ': ' + e.message);
    }
  };
  await p.evaluate(() => {
    window.fresh = () => {
      const h = normChar(newChar());
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'build';
      S.step = 0;
      S.camp = '';
      S.combat = null;
      render();
      return h;
    };
    window.act = (a, arg) => {
      const el = document.createElement('button');
      el.dataset.act = a;
      el.dataset.arg = arg;
      document.body.appendChild(el);
      el.click();
      el.remove();
    };
  });
  await t('R1-04: Magier bekommt die höchsten Standardwerte auf seine Hauptattribute', () => {
    const h = fresh();
    act('setCls', 'wiz');
    const prim = CLASSES.wiz.prim;
    return (h.base[prim[0]] === 15 && h.base[prim[0]] >= Math.max(...AB.map((k) => h.base[k]))) || h.base;
  });
  await t('R1-04: selbst verteilte Werte bleiben beim Klassenwechsel', () => {
    const h = fresh();
    h.base = { str: 8, dex: 15, con: 14, int: 13, wis: 12, cha: 10 };
    act('setCls', 'brd');
    return (h.base.dex === 15 && h.base.str === 8) || h.base;
  });
  await t('R1-04: 4W6-Werte folgen bei unberührter Verteilung der neuen Klasse', () => {
    const h = fresh();
    h.method = 'roll';
    h.rolled = [17, 14, 12, 11, 9, 7];
    abilAssign(h, h.rolled);
    act('setCls', 'wiz');
    return h.base[CLASSES.wiz.prim[0]] === 17 || h.base;
  });
  await t('R1-04: zurück auf «Standardwerte» – Verteilung nach Empfehlung der Klasse, nicht die gewürfelten Werte', () => {
    const h = fresh();
    act('setCls', 'wiz');
    h.method = 'roll';
    h.rolled = [18, 17, 16, 15, 14, 13];
    abilAssign(h, h.rolled);
    act('method', 'standard');
    const p = CLASSES.wiz.prim[0];
    return (h.base[p] === 15 && Math.max(...AB.map((k) => h.base[k])) === 15 && Math.min(...AB.map((k) => h.base[k])) === 8) || h.base;
  });
  await t('R1-04: Hintergrundbonus +2 auf das Hauptattribut der Klasse', () => {
    const h = fresh();
    act('setCls', 'wiz');
    const bg = Object.keys(BACKGROUNDS).find((k) => (BACKGROUNDS[k].abil || []).includes(CLASSES.wiz.prim[0]));
    act('setBg', bg);
    return +h.bgPlus[CLASSES.wiz.prim[0]] === 2 || { bg, plus: h.bgPlus };
  });
  await t('R1-04: Klassenwechsel nach unberührtem Hintergrund verschiebt auch den Bonus', () => {
    const h = fresh();
    const bg = Object.keys(BACKGROUNDS).find((k) => {
      const a = BACKGROUNDS[k].abil || [];
      return a.includes(CLASSES.wiz.prim[0]) && a.includes(CLASSES.fig.prim[0]);
    });
    if (!bg) return true; /* kein Hintergrund mit beiden – nichts zu prüfen */
    act('setBg', bg);
    act('setCls', 'wiz');
    return +h.bgPlus[CLASSES.wiz.prim[0]] === 2 || h.bgPlus;
  });
  await t('G-01: unberührter Standard-Hintergrund folgt der Klasse (Magier → Empfehlung mit INT +2)', () => {
    const h = fresh();
    const bg0 = h.bg;
    act('setCls', 'wiz');
    const p = CLASSES.wiz.prim[0];
    return (h.bg !== bg0 && (BACKGROUNDS[h.bg].abil || []).includes(p) && +h.bgPlus[p] === 2 && h.base[p] + 2 >= Math.max(...AB.map((k) => h.base[k] + (+h.bgPlus[k] || 0)))) || { bg: h.bg, plus: h.bgPlus, base: h.base };
  });
  await t('G-02: nach dem Hauptattribut kommt Konstitution, Stärke zuletzt (Magier)', () => {
    const h = fresh();
    act('setCls', 'wiz');
    return (h.base.int === 15 && h.base.con === 14 && h.base.dex === 13 && h.base.str === 8) || h.base;
  });
  await t('G-01: selbst gewählter Hintergrund bleibt beim Klassenwechsel', () => {
    const h = fresh();
    const own = Object.keys(BACKGROUNDS).find((k) => k !== h.bg && !(BACKGROUNDS[k].abil || []).includes(CLASSES.wiz.prim[0]));
    act('setBg', own);
    act('setCls', 'wiz');
    return h.bg === own || h.bg;
  });
  await t('R1-05: doppelt gewählte Fertigkeit erscheint unter «Hier noch offen»', () => {
    const h = fresh();
    const bgSk = (bgOf(h).skills || [])[0];
    h.classSkills = [bgSk].concat(CLASSES.fig.skills.filter((s) => s !== bgSk).slice(0, 1));
    const c = derive(h, S.hb);
    const w = c.warn.find((x) => x.includes('«' + SKILLS[bgSk][0] + '» doppelt'));
    return (!!w && warnTarget(c, w)[0] === 3) || c.warn;
  });
  await t('R1-06: derselbe Zauber aus Klasse und Zusatz erscheint als doppelt', () => {
    const h = fresh();
    act('setCls', 'wiz');
    const id = 'fire-bolt';
    h.cantrips = [id];
    h.bonusSpells = [{ id, src: 'Test-Talent', ab: 'int' }];
    const c = derive(h, S.hb);
    const w = c.warn.find((x) => /^Zauber «.+» doppelt/.test(x));
    return (!!w && warnTarget(c, w)[0] === 4) || c.warn;
  });
  await t('R1-07: fehlende Sprachen als weicher Punkt, verschwindet nach der Wahl', () => {
    const h = fresh();
    const a = buildOpen(derive(h, S.hb)).some((o) => /^Sprachen: noch 2 wählen/.test(o.t) && o.st === STEP_END); /* Abschluss, seit 12.12. nach dem Schritt Geschichte */
    const warnBefore = derive(h, S.hb).warn.some((x) => /Sprachen/.test(x));
    h.languages = 'Gemeinsprache, Elfisch, Zwergisch';
    const bOk = !buildOpen(derive(h, S.hb)).some((o) => /^Sprachen/.test(o.t));
    return (a && bOk && !warnBefore) || { a, bOk, warnBefore };
  });
  await t('R1-11: Ziel-Liste zeigt Gegner zuerst, Mitspieler darunter', () => {
    const h = fresh();
    UID = 'me';
    S.camp = 't';
    S.meta = { dm: 'sl' };
    S.table = { me: { char: h.name, init: { v: 12, cid: 'f' } }, u2: { char: 'Kerr', init: { v: 18, cid: 'f' } } };
    S.combat = { id: 'f', active: true, round: 1, turn: 'p:me', npcs: [{ id: 'g', name: 'Goblin', hp: 7, hpMax: 7, v: 15 }] };
    const html = tgtSelect(derive(h, S.hb));
    const gi = html.indexOf('optgroup label="Gegner"'),
      fi = html.indexOf('optgroup label="Verbündete"');
    return (gi >= 0 && fi > gi && html.indexOf('Goblin') < html.indexOf('Kerr')) || html.slice(0, 400);
  });
  if (errors.length) {
    fail++;
    console.log('✘ Browserfehler: ' + errors.join(' | '));
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
