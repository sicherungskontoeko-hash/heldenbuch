/* Nutzertest 24.12., zweiter Durchgang mit anderen Klassen (NT-48 bis NT-85): nachgebesserter Angriff bei der SL, Handauflegen,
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
      const t = (window.anfT = Math.max(Date.now(), (window.anfT || 0) + 1)); /* je Anfrage eindeutig wie pushLog */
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
      /* Lean 27.12.: «Kampf am Tisch» steht nicht mehr davor (die Zugleiste oben sagt es schon); der Zugstand bleibt geprüft */
      return /class="tinfo">⚔ ([^<]+)</.exec(turnBlock(derive(h, S.hb)))[1];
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
  /* ---- dritter Durchgang (NT-64 bis NT-73) ---- */
  await p.evaluate(() => {
    /* Spieler am Tisch mit SL «sl» und zwei Mitspielern */
    window.sp = (o, base) => {
      const h = mk(o, base);
      fight();
      S.meta = { dm: 'sl' };
      S.table = {
        [UID]: { char: h.name, hp: 10, hpMax: 10, rolls: [] },
        u1: { char: 'Runa', hp: 0, hpMax: 20, rolls: [] },
        u2: { char: 'Borin', hp: 9, hpMax: 20, rolls: [] }
      };
      S.sv = S.sc = S.healPend = S.tgtAsk = null;
      orbPrompt('');
      return h;
    };
    window.tap = (sel) => {
      const e = document.querySelector('#prompt ' + sel);
      if (!e) throw Error('fehlt: ' + sel + ' in ' + document.getElementById('prompt').textContent);
      e.click();
    };
    window.nqs = () => S.log.filter((x) => x.nq);
  });
  await t('NT-64 Die SL sieht als Angriff nur einen Angriffswurf, nie Initiative oder Probe; Streifen ist kein Fehlschlag', () => {
    const lauf = (nq, rolls, label) => {
      sl();
      S.combat.npcs[0].ac = 18;
      anfrage(nq, rolls, label);
      const r = [S.dmgPend.atk, /btn ghost/.test(document.querySelector('#prompt [data-arg="x"]').className)];
      orbPrompt('');
      return r.join('/');
    };
    const r = [
      lauf({ a: 4 }, [{ label: 'Zweihandschwert: Angriff', total: 17, sides: 20 }], 'Zweihandschwert: Streifen'),
      lauf({ a: 9, sv: { ab: 'WEI', dc: 15, h: 1 } }, [{ label: 'Initiative', total: 7, sides: 20 }], 'Geisterwächter · Folgewirkung'),
      lauf({ a: 9 }, [{ label: 'Motiv erkennen', total: 11, sides: 20 }], 'Zauberfeuer'),
      lauf({ a: 9 }, [{ label: 'Dolch: Angriff', total: 11, sides: 20 }], 'Dolch')
    ];
    return (r[0] === '/true' && r[1].startsWith('/') && r[2] === '/true' && r[3] === '11/false') || r;
  });
  await t('NT-65 Die Sterbenden verschonen: der einzige Sterbende wird adressiert und ist auf seinem Gerät stabil', () => {
    const h = sp({ cls: 'cle', level: 5 }, { wis: 16 });
    h.cantrips = ['spare-the-dying'];
    castSpell(h, 'spare-the-dying', 0);
    const e = S.log.find((x) => x.to === 'u1');
    if (!e) return S.log.slice(0, 3).map((x) => x.label + ':' + x.detail);
    /* Empfänger */
    const z = mk({ cls: 'fig', level: 5 });
    fight();
    z.play.hp = 0;
    z.play.ds = [1, 2];
    orbPrompt('<div class="pr"><button data-act="deathRoll">x</button></div>');
    stabIncoming({ char: 'Oda' }, { ...e, to: 'fremd' });
    const vor = !!z.play.stable;
    stabIncoming({ char: 'Oda' }, { ...e, to: UID });
    const r = [vor, z.play.stable, z.play.ds.join(), !document.querySelector('#prompt [data-act="deathRoll"]')];
    return r.join('|') === 'false|true|0,0|true' || r;
  });
  await t('NT-65 Drei von Hand angekreuzte Erfolge stabilisieren, der Bogen sagt es', () => {
    const z = mk({ cls: 'fig', level: 5 });
    z.play.hp = 0;
    S.view = 'sheet';
    S.mg = 'alle';
    render();
    for (let i = 0; i < 3; i++) document.querySelectorAll('.death [data-path="ds0"]')[i].click();
    const x = document.querySelector('.death').textContent;
    return (z.play.stable === true && /Stabil/.test(x) && !document.querySelector('.death [data-act="deathRoll"]')) || x;
  });
  await t('NT-66 Umwerfen: die SL bekommt den Rettungswurf, der Spieler wird nicht gefragt', () => {
    const h = sp({ cls: 'fig', level: 5 }, { str: 16 });
    const m = masteryHit(h, derive(h, S.hb), { mastery: 'topple', ab: 'str' }, { tgt: 'n:a' });
    m.toSl?.();
    const q = nqs()[0]?.nq;
    const r = [m.prompt || '', q?.sv?.ab, q?.sv?.dc, q?.c?.l?.join()];
    return r.join('|') === '|KON|14|prone' || r;
  });
  await t('NT-66 «Verfehlt» nimmt das Umwerfen dieses Treffers mit, «Voll» lässt es stehen', () => {
    const lauf = (a) => {
      sl();
      anfrage({ a: 9 });
      anfrage({ a: 0, sv: { ab: 'KON', dc: 14, h: 0 }, c: { l: ['prone'], x: '', k: '', e: '', s: '', d: '' } }, [], 'Umwerfen');
      wahl(a);
      const n = S.dmgQ.length;
      orbPrompt('');
      return n;
    };
    const r = [lauf('x'), lauf('1')];
    return r.join() === '0,1' || r;
  });
  await t('NT-66 Untote vertreiben: Untote ankreuzen, die SL würfelt; der Schaden steht dabei', () => {
    const h = sp({ cls: 'cle', level: 5 }, { wis: 16 });
    S.tgt = '';
    turnRun(h, 'f:turnu');
    const x = pTxt();
    document.getElementById('scArea1').checked = true;
    S.sc.ready = 0;
    tap('[data-act="scRes"][data-arg="sl"]');
    const q = nqs().map((e) => e.nq);
    const r = [q.length, q[0]?.id, q[0]?.sv?.ab, q[0]?.c?.l?.join(), /gleissender Schaden/.test(q[0]?.c?.x)];
    return r.join('|') === '1|b|WEI|frightened,incapacitated|true' || [r, x];
  });
  await t('NT-67 Geisterwächter: Folgewirkung über das Fenster zum Ankreuzen, SL würfelt, im selben Zug nicht doppelt', () => {
    const h = sp({ cls: 'cle', level: 5 }, { wis: 16 });
    h.play.conc = { id: 'spirit-guardians', name: 'Geisterwächter' };
    h.play.conc.ongoing = { id: 'spirit-guardians', grade: 3, dc: 14, mod: 3, type: 'gleissend', seen: [], key: null, camp: S.camp, fightId: 'k1' };
    S.tgt = '';
    XA.ongoingResolve(null, 'spirit-guardians');
    const n = document.querySelectorAll('#prompt .sv-pick').length;
    document.getElementById('svArea0').checked = true;
    tap('[data-act="svRes"][data-arg="areaSl"]');
    const q = nqs().map((e) => e.nq);
    XA.ongoingResolve(null, 'spirit-guardians');
    const rest = [...document.querySelectorAll('#prompt .sv-pick')].map((e) => e.textContent).join();
    const r = [n, q.length, q[0]?.id, q[0]?.sv?.dc, q[0]?.sv?.h, rest];
    return r.join('|') === '2|1|a|14|1|Goblin b' || r;
  });
  await t('NT-68 Das Fenster «Kampf!» schliesst sich, wenn der Kampf vorher endet', () => {
    mk({ cls: 'fig', level: 1 });
    fight();
    S.meta = { dm: 'sl' };
    S.table = {};
    S.myInit = null;
    S.initCalled = null;
    S.modal = null;
    initCall();
    const auf = S.modal;
    paintTurn();
    const noch = S.modal;
    S.combat = { ...S.combat, active: false };
    paintTurn();
    const r = [auf, noch, S.modal, document.getElementById('modal').hidden];
    return r.join('|') === 'initcall|initcall||true' || r;
  });
  await t('NT-69 «Nur einige …»: die SL ohne Helden sieht kein «Eingreifen», ein nicht gewählter Spieler schon', () => {
    mk({ cls: 'fig', level: 1 });
    fight();
    S.combat.inv = ['u1'];
    S.table = { u1: { char: 'Runa', rolls: [] } };
    S.myInit = null;
    let bar = document.getElementById('turnbar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'turnbar';
      document.body.append(bar);
    }
    const lauf = (dm) => {
      S.meta = { dm };
      paintTurn();
      return /Eingreifen/.test(bar.textContent);
    };
    const r = [lauf(UID), lauf('sl')];
    return r.join() === 'false,true' || r;
  });
  await t('NT-70 Gewürfelte Beute: an einen Helden gehen alle Münzen, an alle der Anteil; nach dem Verteilen kommt nichts nach', () => {
    sl();
    S.table = { u1: { char: 'Runa', rolls: [] }, u2: { char: 'Borin', rolls: [] } };
    const box = document.createElement('div');
    box.innerHTML =
      '<select id="gTo"><option value="all">a</option><option value="u1">r</option></select><input id="gXp"><input id="gGm"><input id="gItem"><input id="gText">';
    document.body.append(box);
    const pc = window.paintCamp;
    window.paintCamp = () => {};
    S.gPre = null;
    S.loot = { gm: 47, xp: 100, vals: [], items: [], scroll: null, foes: [{}] };
    lootToForm();
    const a = [S.gPre.gm, S.gPre.text];
    const wahlAn = (v) => {
      document.getElementById('gTo').value = v;
      document.getElementById('gTo').dispatchEvent(new Event('change', { bubbles: true }));
      return [S.gPre.gm, S.gPre.text];
    };
    const c = wahlAn('u1'),
      d = wahlAn('all');
    S.gPre = { to: '', item: 'x' }; /* Gegenstand noch offen: Gold ist schon verteilt */
    wahlAn('u1');
    const e = S.gPre.gm;
    window.paintCamp = pc;
    box.remove();
    return JSON.stringify([a, c, d, e ?? null]) === '[[23,"Rest 1 GM"],[47,""],[23,"Rest 1 GM"],null]' || [a, c, d, e];
  });
  await t('NT-71 Feuerball: auch «Gegner ohne Werte» lassen sich ankreuzen, besiegte nicht', () => {
    sp({ cls: 'wiz', level: 5 }, { int: 16 });
    S.combat.npcs.push({ id: 'c', name: 'Späher', v: 3, cond: [] }, { id: 'd', name: 'Tot', v: 2, hp: 0, hpMax: 9, cond: [] });
    saveDmg({ label: 'Feuerball', expr: '8W6', ab: 'GES', dc: 14, half: true, type: 'Feuer', areaMax: 40 });
    const l = [...document.querySelectorAll('#prompt .sv-pick')].map((e) => e.textContent).join();
    document.getElementById('svArea2').checked = true;
    tap('[data-act="svRes"][data-arg="areaSl"]');
    return (l === 'Goblin a,Goblin b,Späher' && nqs()[0]?.nq.id === 'c') || [l, nqs().length];
  });
  await t('NT-72 Bewahrung des Lebens: die TP lassen sich verteilen', () => {
    const h = sp({ cls: 'cle', level: 5, subs: { cle: 'life' } }, { wis: 16 });
    h.sub = 'life';
    turnRun(h, 'f:preserve');
    return document.getElementById('healPoolAmount')?.value === '25' || [pTxt(), S.log[0]];
  });
  await t('NT-74 Sprachen: Schurken wählen drei, die Klassensprache zählt nicht mit; andere zwei', () => {
    const f = (cls, languages) => /Noch <b>(\d)|gewählt\./.exec(langPicker({ cls, languages }))?.[1] || 'voll';
    const r = [f('rog', 'Gemeinsprache, Diebessprache, Elfisch'), f('dru', 'Druidisch, Elfisch'), f('fig', 'Elfisch, Orkisch')];
    return r.join() === '2,1,voll' || r;
  });
  /* ---- vierter Durchgang (NT-75 bis NT-85) ---- */
  await t('NT-75 Übergebener Umhang des Schutzes wirkt beim neuen Besitzer, alte Übergaben werden beim Laden geheilt', () => {
    const h = mk({ cls: 'wiz', level: 5 });
    const id = Object.keys(MAGIC_ITEMS).find((k) => MAGIC_ITEMS[k].name === 'Umhang des Schutzes');
    const ac0 = derive(h, S.hb).ac;
    S.camp = 'RAUM';
    giveCollect({ u1: { char: 'Grom', give: [{ id: 'g' + Date.now(), to: UID, k: 'it', mi: id, n: 'Umhang', qty: 1, t: Date.now() }] } });
    const x = h.items?.at(-1);
    if (!x) return 'nicht angekommen';
    x.att = true;
    const neu = derive(h, S.hb).ac - ac0;
    x.eq = false; /* so kamen Übergaben seit dem 12.12. an */
    const alt = derive(h, S.hb).ac - ac0;
    normChar(h);
    const r = [neu, alt, derive(h, S.hb).ac - ac0];
    return r.join() === '1,0,1' || r;
  });
  await t('NT-76 Durchspalten: ohne zweites Ziel kein Fenster; ein offenes schliesst mit dem Zugwechsel', () => {
    const h = sp({ cls: 'fig', level: 5 }, { str: 16 });
    const m = () => masteryHit(h, derive(h, S.hb), { mastery: 'cleave', ab: 'str', melee: true }, { tgt: 'n:a', i: 0 });
    const mit = !!m().prompt;
    orbPrompt(m().prompt);
    let bar = document.getElementById('turnbar');
    paintTurn();
    const offen = !!document.querySelector('#prompt [data-act=cleave]');
    S.combat.turn = 'n:a';
    paintTurn();
    const zu = !document.querySelector('#prompt [data-act=cleave]');
    S.combat.npcs.pop();
    const r = [mit, !!bar, offen, zu, m().prompt || ''];
    return r.join('|') === 'true|true|true|true|' || r;
  });
  await t('NT-77 Ermächtigte Hervorrufung: +INT-Mod bei Magier-Hervorrufungen ab Stufe 10, sonst nicht', () => {
    const lauf = (level, sub, id, lvl) => {
      const h = mk({ cls: 'wiz', level, sub, cantrips: ['fire-bolt'], spells: ['fireball', 'phantasmal-force', 'ice-storm'] }, { int: 18 });
      S.sv = S.sc = null;
      orbPrompt('');
      castSpell(h, id, lvl);
      const x = S.sv?.expr || S.sa?.expr || S.sa?.o?.expr || pTxt();
      S.sv = S.sa = null;
      orbPrompt('');
      return x;
    };
    const r = [lauf(10, 'evoker', 'fireball', 3), lauf(9, 'evoker', 'fireball', 3), lauf(10, 'evoker', 'fire-bolt', 0), lauf(10, 'evoker', 'ice-storm', 4)];
    return (r[0] === '8W6+4' && r[1] === '8W6' && /2W10\+4/.test(r[2]) && /\+4$/.test(r[3])) || r;
  });
  await t('NT-77 Ermächtigter Eissturm: der Zuschlag zählt zur ersten Schadensart, die Arten bleiben getrennt', () => {
    const h = mk({ cls: 'wiz', level: 10, sub: 'evoker', spells: ['ice-storm'] }, { int: 18 });
    S.sv = null;
    castSpell(h, 'ice-storm', 4);
    XA.svRes(document.querySelector('#prompt [data-act=svRes][data-arg=fail]'), 'fail');
    const e = S.log.find((x) => x.damageParts);
    const r = e && [e.damageParts.length, e.damageParts.reduce((s, x) => s + x.amount, 0) === e.total, e.damageParts[0].amount - e.groups[0].rolls.reduce((s, x) => s + x, 0)];
    orbPrompt('');
    return String(r) === '2,true,4' || r || S.log[0];
  });
  await t('NT-78 Widersteht der Gegner, liest der Spieler das auch so', () => {
    sl();
    const c = { l: ['paralyzed'], x: '', k: '', e: '', s: '', d: '' };
    anfrage({ a: 0, sv: { ab: 'WEI', dc: 14, h: 0 }, c }, [], 'Person festhalten');
    wahl('cok');
    const a = S.log[0].label + S.log[0].total;
    anfrage({ a: 0, sv: { ab: 'WEI', dc: 14, h: 0 }, c }, [], 'Person festhalten');
    wahl('cfail');
    const r = [a, S.log[0].label + S.log[0].total];
    return r.join('|') === 'Goblin a widersteht: Person festhalten✗|Person festhalten wirkt auf Goblin a✓' || r;
  });
  await t('NT-79 Aufstieg: eine freie Waffenmeisterschaft steht unter «Jetzt entscheiden»', () => {
    const h = mk({ cls: 'bar', level: 10 });
    h.weapons = [{ w: 'greataxe', mastery: true }, { w: 'handaxe', mastery: true }, { w: 'spear', mastery: true }, { w: 'club' }];
    const a = luOpen(derive(h, S.hb)).filter((x) => /Waffenmeisterschaften: noch 1/.test(x)).length;
    h.weapons[3].mastery = true;
    const r = [a, luOpen(derive(h, S.hb)).filter((x) => /Waffenmeisterschaften: noch/.test(x)).length];
    return r.join() === '1,0' || r;
  });
  await t('NT-80 Umwerfen auf zwei Ziele: der zweite Treffer wird vor seinem Umwerfen bestätigt', () => {
    sl();
    const c = { l: ['prone'], x: '', k: '', e: '', s: '', d: '' },
      sv = { ab: 'KON', dc: 40, h: 0 };
    S.combat.npcs.forEach((n) => (n.mid = 'ogre')); /* mit Bestiariumswerten würfelt die App den Rettungswurf */
    anfrage({ a: 9 });
    anfrage({ a: 0, sv, c }, [], 'Umwerfen');
    anfrage({ a: 7, id: 'b' });
    anfrage({ a: 0, id: 'b', sv, c }, [], 'Umwerfen');
    wahl('1');
    dmgReqFlush();
    wahl(document.querySelector('#prompt [data-act=dmgReq][data-arg=all]') ? 'all' : 'cfail');
    dmgReqFlush();
    const h = S.dmgPend;
    wahl('x');
    const r = [h?.id, h?.a, S.dmgQ.length, S.combat.npcs[1].cond.length];
    orbPrompt('');
    return r.join() === 'b,7,0,0' || r;
  });
  await t('NT-81 Untote versengen: die SL bucht den Schaden mit dem Zustand, bei geschafftem Rettungswurf nichts', () => {
    const lauf = (a) => {
      sl();
      anfrage({ a: 18, ty: 'gleissend', sv: { ab: 'WEI', dc: 14, h: 0 }, c: { l: ['frightened'], x: '', k: '', e: '', s: '', d: '' } }, [], 'Untote vertreiben');
      wahl(a);
      orbPrompt('');
      return S.combat.npcs[0].hp + ':' + S.combat.npcs[0].cond.join();
    };
    const r = [lauf('cfail'), lauf('cok')];
    return r.join('|') === '32:frightened|50:' || r;
  });
  await t('NT-82 Bewahrung des Lebens heilt höchstens bis zur Hälfte des Maximums', () => {
    const h = sp({ cls: 'cle', level: 5, sub: 'life' }, { wis: 16 });
    turnRun(h, 'f:preserve');
    const go = (u) => XA.healGo(document.querySelector('#prompt [data-act=healGo][data-arg="' + u + '"]'), u, '', h);
    go('u:u1');
    const vor = [document.getElementById('healPoolAmount').value, S.healPend.pool];
    go('u:u1');
    const e = S.log[0];
    const r = [...vor, e.total, e.to, S.healPend.pool, /Hälfte des Maximums/.test(pTxt())];
    return r.join() === '10,25,10,u1,15,true' || r;
  });
  await t('NT-84 Bewusstlos gibt es weder Schild noch Unglaubliches Ausweichen', () => {
    const h = mk({ cls: 'wiz', level: 5, spells: ['shield'], prepared: ['shield'] }, { int: 16 });
    const c = derive(h, S.hb),
      hit = { atk: c.ac + 1, amount: 5, dtype: 'Hieb', by: 'x' };
    const wach = /hitShield/.test(hitExtras(hit, h).html);
    h.play.hp = 0;
    const r = [wach, /hitShield/.test(hitExtras(hit, h).html)];
    return r.join() === 'true,false' || r;
  });
  await t('NT-85 Geisterwächter: sind alle Gegner im Zug schon dran, öffnet kein altes Fenster', () => {
    const h = sp({ cls: 'cle', level: 5 }, { wis: 16 });
    h.play.conc = { id: 'spirit-guardians', name: 'Geisterwächter' };
    h.play.conc.ongoing = { id: 'spirit-guardians', grade: 3, dc: 14, mod: 3, type: 'gleissend', seen: [], key: null, camp: S.camp, fightId: 'k1' };
    ongoingMark(h, 'spirit-guardians', ['n:a', 'n:b']);
    XA.ongoingResolve(null, 'spirit-guardians');
    return (document.getElementById('prompt').hidden && !S.sv) || pTxt();
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
