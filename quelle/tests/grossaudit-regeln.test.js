/* Grossaudit 23.12. (R-01 bis R-05): Schwere Waffen, Kerbe nur ein Zusatzangriff, Durstige/Verschlingende Klinge,
   Todesrettungswurf mit Boni, Durchspalten mit magischem Bonus. Würfel über Math.random festgelegt.
   Aufruf: node tests/grossaudit-regeln.test.js (braucht index.html) */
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
      h.play.localFight = true;
      turnReset(h);
      return h;
    };
    /* Würfelfolge: [Auge, Seiten], danach die Mitte */
    window.dice = (seq, f) => {
      const m = Math.random;
      let i = 0;
      Math.random = () => (i < seq.length ? (seq[i][0] - 0.5) / seq[i++][1] : 0.5);
      try {
        return f();
      } finally {
        Math.random = m;
      }
    };
    window.death = (h, seq, mode) => {
      h.play.hp = 0;
      h.play.ds = [0, 0];
      h.play.stable = false;
      turnSt(h).ds = false;
      S.mode = mode || 'normal';
      S.log = [];
      dice(seq, () => {
        const x = document.createElement('button');
        x.dataset.act = 'deathRoll';
        document.body.appendChild(x);
        x.click();
        x.remove();
      });
      return { ds: h.play.ds.join(), total: S.log[0]?.total, d: S.log[0]?.detail };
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
  await t('R-01 Schwere Waffe: Nachteil bei STÄ/GES unter 13, sonst nicht', () => {
    const go = (w, base) => {
      const h = mk({ cls: 'fig', level: 5 }, base);
      h.weapons = [{ w }];
      const i = derive(h, S.hb).attacks.findIndex((a) => a.idx === 0);
      weaponAttack(h, i);
      const m = S.lastAttack.mode,
        d = S.log[0].detail;
      S.dp = null;
      return m + (/Schwere Waffe/.test(d) ? '!' : '');
    };
    const r = [
      go('greatsword', { str: 12, dex: 18 }),
      go('greatsword', { str: 13 }),
      go('longbow', { str: 18, dex: 12 }),
      go('longbow', { dex: 13 }),
      go('longsword', { str: 8 })
    ];
    return r.join() === 'dis!,normal,dis!,normal,normal' || r;
  });
  await t('R-01 Schwere Waffe: Nachteil und gewählter Vorteil heben sich auf', () => {
    const h = mk({ cls: 'fig', level: 5 }, { str: 8 });
    h.weapons = [{ w: 'greatsword' }];
    S.mode = 'adv';
    weaponAttack(h, derive(h, S.hb).attacks.findIndex((a) => a.idx === 0));
    S.dp = null;
    return S.lastAttack.mode === 'normal' || S.lastAttack;
  });
  await t('R-02 Kerbe: Zusatzangriff kostet keine Bonusaktion und geht nur einmal pro Zug', () => {
    const h = mk({ cls: 'rog', level: 1 }, { dex: 16 });
    h.weapons = [{ w: 'shortsword' }, { w: 'dagger', mastery: true }];
    const ix = (k) => derive(h, S.hb).attacks.findIndex((a) => a.idx === k && !a.thrown);
    const off = () => turnOpts(derive(h, S.hb)).filter((o) => o.id.startsWith('off:'));
    const run = (id) => {
      S.dp = null;
      turnRun(h, id);
      S.dp = null;
    };
    run('atk:' + ix(0));
    const a = off().map((o) => o.cost).join();
    run('off:' + ix(1));
    const b0 = turnSt(h).b,
      after = off().length;
    /* Umgehung bei strengen Regeln ohne SL-Ausnahme: kein weiterer Angriff */
    S.rules = { strict: true };
    const strict = rule('strict');
    const c0 = window.confirm;
    window.confirm = () => false;
    S.log = [];
    run('off:' + ix(1));
    window.confirm = c0;
    const n = S.log.filter((e) => /Dolch: Angriff/.test(e.label)).length,
      b1 = turnSt(h).b;
    S.rules = {};
    turnReset(h);
    run('atk:' + ix(0));
    return (
      (a === 'f' && b0 === 0 && after === 0 && strict && n === 0 && b1 === 0 && off().length === 1) ||
      { a, b0, after, strict, n, b1, neu: off().length }
    );
  });
  await t('R-02 Ohne Kerbe: Zusatzangriff kostet die Bonusaktion, danach kein zweiter', () => {
    const h = mk({ cls: 'rog', level: 1 }, { dex: 16 });
    h.weapons = [{ w: 'shortsword' }, { w: 'dagger' }];
    const ix = (k) => derive(h, S.hb).attacks.findIndex((a) => a.idx === k && !a.thrown);
    turnRun(h, 'atk:' + ix(0));
    S.dp = null;
    turnRun(h, 'off:' + ix(1));
    S.dp = null;
    const n = turnOpts(derive(h, S.hb)).filter((o) => o.id.startsWith('off:')).length;
    return (turnSt(h).b === 1 && n === 0) || { b: turnSt(h).b, n };
  });
  await t('R-03 Durstige Klinge 2, Verschlingende Klinge 3 Angriffe, ohne Anrufung oder unter Stufe 5 nur 1', () => {
    const n = (level, inv) => {
      const h = mk({ cls: 'wlk', level }, { cha: 16 });
      h.invocations = inv;
      return derive(h, S.hb).attacksPer;
    };
    const r = [
      n(5, ['blade', 'thirsting']),
      n(12, ['blade', 'thirsting', 'devouring']),
      n(11, ['blade', 'thirsting', 'devouring']),
      n(5, ['blade']),
      n(4, ['blade', 'thirsting'])
    ];
    return r.join() === '2,3,2,1,1' || r;
  });
  await t('R-03 Durstige Klinge: zwei Angriffe kosten eine Aktion', () => {
    const h = mk({ cls: 'wlk', level: 5 }, { cha: 16 });
    h.invocations = ['blade', 'thirsting'];
    h.weapons = [{ w: 'longsword' }];
    const i = derive(h, S.hb).attacks.findIndex((a) => a.idx === 0);
    for (let k = 0; k < 2; k++) {
      turnRun(h, 'atk:' + i);
      S.dp = null;
    }
    return (turnSt(h).a === 1 && turnSt(h).atk === 2) || turnSt(h);
  });
  await t('R-04 Todesrettungswurf: Segnen, Umhang des Schutzes und «Sonstiges» zählen', () => {
    const a = mk({ cls: 'fig', level: 5 });
    const plain = death(a, [[9, 20]]);
    a.play.fx = { bless: true };
    const bless = death(a, [
      [9, 20],
      [4, 4]
    ]);
    const c = mk({ cls: 'fig', level: 5 });
    c.items = [{ uid: 'u1', id: 'cloak-protection', att: true, eq: true, qty: 1, w: '' }];
    const cloak = death(c, [[9, 20]]);
    const m = mk({ cls: 'fig', level: 5 });
    m.misc.save = 1;
    const misc = death(m, [[9, 20]]);
    return (
      (plain.ds === '0,1' && bless.ds === '1,0' && bless.total === 13 && cloak.ds === '1,0' && misc.ds === '1,0') ||
      { plain, bless, cloak, misc }
    );
  });
  await t('R-04 Natürliche 1 und 20 bleiben unverändert, Erschöpfung zählt weiter', () => {
    const a = mk({ cls: 'fig', level: 5 });
    a.misc.save = 5;
    const one = death(a, [[1, 20]]);
    const x = mk({ cls: 'fig', level: 5 });
    x.misc.save = 1;
    x.play.exh = 1;
    const ex = death(x, [[10, 20]]);
    const y = mk({ cls: 'fig', level: 5 });
    y.misc.save = -5;
    death(y, [[20, 20]]);
    return (one.ds === '0,2' && ex.ds === '0,1' && ex.total === 9 && y.play.hp === 1) || { one, ex, hp: y.play.hp };
  });
  await t('R-04 Gewählter Vorteil und Nachteil gelten auch beim Todesrettungswurf', () => {
    const a = mk({ cls: 'fig', level: 5 });
    const two = [
      [5, 20],
      [15, 20]
    ];
    const adv = death(a, two, 'adv').ds,
      dis = death(a, [two[1], two[0]], 'dis').ds,
      none = death(a, two).ds;
    S.mode = 'normal';
    return (adv === '1,0' && dis === '0,1' && none === '0,1') || { adv, dis, none };
  });
  await t('R-05 Durchspalten: Attributsmodifikator entfällt, magischer Bonus und negativer Modifikator bleiben', () => {
    const go = (str, cleave) => {
      const h = mk({ cls: 'fig', level: 5 }, { str });
      h.weapons = [{ w: 'greataxe', bonus: 2 }];
      const c = derive(h, S.hb),
        i = c.attacks.findIndex((x) => x.idx === 0);
      S.dp = { cid: h.id, i, a: c.attacks[i], crit: false, total: 20, xd: [], cleave, tgt: '', owner: h, smite: 0 };
      dice([[8, 12]], () => dmgRoll(h));
      return S.log[0].total;
    };
    const r = [go(16, false), go(16, true), go(8, true)];
    return r.join() === '13,10,9' || r;
  });
  if (errors.length) {
    fail++;
    console.log('✘ JavaScript-Fehler: ' + errors.slice(0, 3).join(' | '));
  } else pass++, console.log('✔ Keine JavaScript-Fehler');
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
