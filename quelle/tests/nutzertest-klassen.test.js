/* Nutzertest 24.12., zweiter Durchgang mit anderen Klassen (NT-48 bis NT-63): nachgebesserter Angriff bei der SL, Handauflegen,
   Schwächen nach Ablehnung, Gehässiger Spott, Verhexen (Ziel, Dauer), Anrufungen, Druide, Waldläufer, Tierform, Kacheln.
   Aufruf: node tests/nutzertest-klassen.test.js (braucht index.html) */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.env.FC_TEST_HTML || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  let pass = 0,
    fail = 0;
  const errors = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => r.abort());
  await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => {
    window.confirm = () => true;
    window.mk = (o, base = {}) => {
      const h = normChar(newChar(Object.assign({ name: 'T', species: 'human' }, o)));
      h.base = Object.assign({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, base);
      h.bgPlus = {};
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.rules = {};
      S.mode = 'normal';
      S.camp = '';
      S.combat = null;
      S.dp = S.sa = S.applyPend = null;
      S.log = [];
      h.play.hp = derive(h, S.hb).hpMax;
      UID = UID || 'ich';
      h.play.localFight = true;
      turnReset(h);
      return h;
    };
    window.fight = (cond) => {
      S.camp = 'RAUM';
      S.combat = {
        id: 'k1',
        active: true,
        round: 1,
        turn: 'p:' + UID,
        npcs: ['a', 'b'].map((id) => ({ id, name: 'Goblin ' + id, v: 5, hp: 50, hpMax: 50, ac: 12, cond: id === 'a' ? cond || [] : [] })),
        log: [],
        effects: []
      };
      S.tgt = 'n:a';
      S.adjFoe = false;
      S.distMemo = null;
      S.atkDist = null;
    };
    window.seq = (...v) => {
      const l = v.map(([x, s]) => (x - 0.5) / s);
      Math.random = () => (l.length ? l.shift() : 0.5);
    };
    window.pTxt = () => {
      if (S.dp) renderDmgPrompt();
      return document.getElementById('prompt').textContent;
    };
  });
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
    window.sl = () => {
      const h = mk({ cls: 'fig', level: 5 });
      fight();
      S.meta = { dm: UID };
      S.dmgQ = [];
      S.dmgPend = null;
      orbPrompt('');
      return h;
    };
    window.anfrage = (nq, rolls = [], label = 'Langschwert') => {
      const t = Date.now();
      const e = { label, total: nq.a, detail: '', t, nq: { id: 'a', f: 'k1', ty: '', ...nq } };
      dmgReqIncoming({ uid: 'u1', char: 'Runa', rolls: rolls.map((x, i) => ({ sides: 0, t: t - 1000 + i, ...x })).concat([e]) }, e);
      return t;
    };
    window.wahl = (a) => {
      S.dmgLock = 0;
      XA.dmgReq(document.querySelector('#prompt [data-act="dmgReq"][data-arg="' + a + '"]'), a);
    };
  });
  await t('NT-48 Die SL sieht den nachgebesserten Angriffswert', () => {
    sl();
    anfrage({ a: 9 }, [
      { label: 'Langschwert', total: 11, sides: 20 },
      { label: 'Langschwert (nachgebessert)', total: 16 }
    ]);
    const x = pTxt();
    const ja = document.querySelector('#prompt [data-arg="1"]').className;
    orbPrompt('');
    return (/Angriff 16 gegen RK 12/.test(x) && !/ghost/.test(ja)) || [x, ja];
  });
  await t('NT-49 Handauflegen über den Punktevorrat fragt nach dem Ziel, «Nur Punkte abziehen» bleibt', () => {
    const h = mk({ cls: 'pal', level: 5 }, { cha: 16 });
    h.play.hp = 10;
    S.view = 'sheet';
    S.mg = 'alle';
    render();
    const los = () => {
      document.getElementById('pool_loh').value = '7';
      document.querySelector('[data-act="pool"][data-arg="loh"]').click();
    };
    los();
    const a = [document.getElementById('lohN')?.value, +h.play.res.loh || 0];
    document.querySelector('#prompt [data-arg="me"]').click();
    const c = [h.play.hp, h.play.res.loh, turnSt(h).b];
    turnReset(h);
    los();
    document.querySelector('#prompt [data-arg="pool"]').click();
    const d = [h.play.hp, h.play.res.loh, turnSt(h).b];
    return JSON.stringify([a, c, d]) === '[["7",0],[17,7,1],[17,14,0]]' || [a, c, d];
  });
  await t('NT-50 Lehnt die SL den Treffer ab, verschwindet das Schwächen dieses Treffers; ein älteres bleibt', () => {
    const lauf = (alt, a) => {
      sl();
      const t0 = anfrage({ a: 9 });
      S.combat.effects = [
        { id: 'e1', name: 'Geschwächt (Nachteil auf nächsten Angriff)', src: 'p:u1', tgt: 'n:a', left: 1, at: 'start', t: t0 - alt }
      ];
      wahl(a);
      return S.combat.effects.length;
    };
    const r = [lauf(20, 'x'), lauf(20, '1'), lauf(20000, 'x')];
    return r.join() === '0,1,1' || r;
  });
  await t('NT-51 Gehässiger Spott: misslungen gibt Nachteil auf den nächsten Angriff, geschafft nicht', () => {
    const lauf = (a) => {
      sl();
      anfrage({ a: 4, ty: 'psychisch', sv: { ab: 'WEI', dc: 13, h: 0 } }, [], 'Gehässiger Spott');
      wahl(a);
      return S.combat.effects.filter((e) => /^Geschwächt/.test(e.name) && e.tgt === 'n:a').length;
    };
    const r = [lauf('1'), lauf('x')];
    return r.join() === '1,0' || r;
  });
  await t('NT-52 Vor dem ersten Zug steht nicht «dein Zug»', () => {
    const h = mk({ cls: 'fig', level: 5 });
    fight();
    S.meta = {};
    const z = (turn) => {
      S.combat.turn = turn;
      return /Kampf am Tisch · ([^<]+)</.exec(turnBlock(derive(h, S.hb)))[1];
    };
    const r = [z(null), z('p:' + UID), z('n:a')];
    return r.join('|') === 'beginnt gleich|dein Zug|nicht dein Zug' || r;
  });
  await t('NT-53 Verhexen ohne Ziel fragt zuerst und bezahlt erst danach', () => {
    const h = mk({ cls: 'wlk', level: 5, spells: ['hex'] }, { cha: 16 });
    fight();
    S.tgt = '';
    castSpell(h, 'hex', 3, 'pact');
    const a = [+h.play.pact || 0, /Welchen Gegner/.test(pTxt())];
    document.querySelectorAll('#prompt [data-act="tgtAsk"]')[1].click();
    const c = [h.play.pact, h.play.fx.hexTgt, markOk(h.play, 'hex', 'n:a'), markOk(h.play, 'hex', 'n:b')];
    return JSON.stringify([a, c]) === '[[0,true],[1,"n:b",false,true]]' || [a, c];
  });
  await t('NT-54 Verhexen und Mal des Jägers halten je nach Platzgrad 1, 4, 8 oder 24 Stunden', () => {
    const st = (cls, id, lvl, mode, k) => {
      const h = mk({ cls, level: lvl > 3 ? 9 : 5, spells: [id] }, { cha: 16, wis: 16 });
      if (mode === 'slot') h.play.slots = {};
      castSpell(h, id, lvl, mode);
      return [h.play.conc?.left / 600, h.play.fxDur?.[k] / 600].join('/');
    };
    const r = [st('wlk', 'hex', 3, 'pact', 'hex'), st('wlk', 'hex', 5, 'pact', 'hex'), st('ran', 'hunters-mark', 1, 'slot', 'hm')];
    return r.join() === '8/8,24/24,1/1' || r;
  });
  await t('NT-55 Anrufungen: Falsches Leben gratis (12 temporäre TP), Magierrüstung gratis, beliebig oft', () => {
    const h = mk({ cls: 'wlk', level: 5, invocations: ['vigor', 'shadows', 'visions'] }, { cha: 16 });
    const c = derive(h, S.hb);
    const ex = c.extraSpells.map((x) => x.id);
    const s = getSpell('false-life', S.hb);
    const fr = freeRes(c, s);
    for (let i = 0; i < 2; i++) {
      turnReset(h);
      castSpell(h, 'false-life', 1, 'free', fr.k);
    }
    castSpell(h, 'mage-armor', 1, 'free', 'inf');
    const r = [ex.join('+'), h.play.temp, +h.play.pact || 0, JSON.stringify(h.play.res.inf), S.log.filter((x) => x.total === '✗').length];
    return r.join('|') === 'false-life+mage-armor|12|0||0' || r;
  });
  await t('NT-56/57 Metamagie nennt Kosten, der Zauberwechsel richtet sich nach der Klasse', () => {
    const f = (id) => spellSwapText(derive(mk({ cls: id, level: 5 }), S.hb).spell.classes);
    const x = derive(mk({ cls: 'sor', level: 5 }), S.hb).features.map((y) => JSON.stringify(y)).join();
    const r = [f('sor'), f('wiz'), f('ran')];
    return (/Stufenaufstieg/.test(r[0]) && /Rast darfst du deine Auswahl/.test(r[1]) && /einen Zauber austauschen/.test(r[2]) && /je 2 Zaubereipunkte/.test(x) && /Grad 3 kostet 5/.test(x)) || r;
  });
  await t('NT-58 Druide: Mit Tieren sprechen ist immer vorbereitet und zählt nicht mit', () => {
    const i = derive(mk({ cls: 'dru', level: 1, spells: ['speak-with-animals', 'cure-wounds'] }), S.hb).spell.classes[0];
    return (i.always.includes('speak-with-animals') && i.prepared.join() === 'cure-wounds') || i;
  });
  await t('NT-59 Fesselnder Schlag: Festgesetzt statt Sofortschaden', () => {
    const h = mk({ cls: 'ran', level: 5, spells: ['ensnaring-strike'] }, { wis: 16 });
    fight();
    S.meta = {};
    castSpell(h, 'ensnaring-strike', 1, 'slot');
    const x = [S.sc?.conds?.join(), /1W6 Stichschaden zu Beginn/.test(S.sc?.fx || ''), S.sc?.ab, !!S.sa];
    S.sc = null;
    orbPrompt('');
    return x.join() === 'restrained,true,STÄ,false' || x;
  });
  await t('NT-60 Kästchen: Tiergestalt als Tier und drittes Inspirations-Kästchen verbrauchen nichts ohne Wahl', () => {
    const h = mk({ cls: 'dru', level: 5 }, { wis: 16 });
    fight();
    S.meta = {};
    h.play.ws = 'wolf';
    h.play.res.ws = 1;
    S.view = 'sheet';
    S.mg = 'alle';
    render();
    const l = [...document.querySelectorAll('[data-act="pip"][data-path="res.ws"]')];
    l[l.length - 1].click();
    const a = [l.length, h.play.res.ws, promptOpen() || !document.getElementById('modal').hidden];
    orbPrompt('');
    S.modal = null;
    document.getElementById('modal').hidden = true;
    return JSON.stringify(a) === '[2,1,true]' || a;
  });
  await t('NT-61 Mehrfachangriff der Tierform: Schwarzbär und Braunbär 2, Wolf 1', () => {
    const n = (f) => {
      const h = mk({ cls: 'dru', level: 5 });
      if (f) h.play.ws = f;
      return derive(h, S.hb).attacksPer;
    };
    const r = [n('black-bear'), n('brown-bear'), n('wolf'), n('')];
    return r.join() === '2,2,1,1' || r;
  });
  await t('NT-62 Druidischer und Gesegneter Krieger: nur für die eigene Klasse, zwei Zaubertricks', () => {
    const h = mk({ cls: 'ran', level: 2, styles: ['fs-druid'], mi: { style: { cantrips: ['shillelagh', 'guidance'] } } }, { wis: 16 });
    const c = derive(h, S.hb);
    const e = c.extraSpells.map((x) => x.id + ':' + x.ab).join('+');
    const seite = (o) => {
      mk(o);
      S.view = 'build';
      S.step = 3;
      const st = [];
      for (let i = 0; i < 10; i++) {
        S.step = i;
        render();
        st.push(document.getElementById('view').textContent);
      }
      return [/Druidischer Krieger.{0,4}Statt/.test(st.join()), /Gesegneter Krieger.{0,4}Statt/.test(st.join())].join('/');
    };
    const w = c.warn.filter((x) => /Krieger/.test(x)).length;
    const r = [e, w, seite({ cls: 'ran', level: 2 }), seite({ cls: 'pal', level: 2 }), seite({ cls: 'fig', level: 2 })];
    return r.join('|') === 'shillelagh:wis+guidance:wis|0|true/false|false/true|false/false' || r;
  });
  await t('NT-63 Kachel «Konz.» ist sichtbar, der Zugknopf öffnet «Kampf», Duellieren zählt zweihändig nicht', async () => {
    const h = mk({ cls: 'fig', level: 5, styles: ['fs-duel'], weapons: [{ w: 'longsword' }] }, { str: 16 });
    const a = derive(h, S.hb).attacks.find((x) => x.vers);
    h.play.conc = { id: 'bless', name: 'Segnen' };
    S.view = 'sheet';
    S.mg = 'kampf';
    render();
    await new Promise((r) => setTimeout(r, 600));
    const o = getComputedStyle(document.querySelector('.vb.vconc')).opacity;
    XA.mg(null, 'gear');
    XA.turnGo();
    const r = [o, S.mg, a?.dmg, a?.dmg2];
    return r.join() === '1,kampf,1W8+5,1W10+3' || r;
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
