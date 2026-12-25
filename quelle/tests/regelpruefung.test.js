/* Regelprüfung 24.12. (RK-01 bis RK-07, SRD 5.2.1): Niederstrecken nicht im Rausch und nicht in Tiergestalt, aber mit geworfener
   Nahkampfwaffe; Zauberangriffe im Nahkampf; Schadensart an die SL; Angeborene Zauberei nur für Zauber des Zauberers; Zusatzschaden bei
   Zauberangriffen; Ausweichen mit Resistenz; Treffsicherheit mit Umwerfen und Streifen.
   Aufruf: node tests/regelpruefung.test.js (braucht index.html) */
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
  const PAL = { str: 16, dex: 14, con: 14, int: 8, wis: 16, cha: 16 };

  await p.evaluate((b) => (window.PAL = b), PAL);
  await t('RK-01 im Kampfrausch kein Göttliches Niederstrecken', () => {
    const h = mk({ cls: 'pal', level: 5, multi: [{ cls: 'bar', level: 1 }], armor: 'none', weapons: [{ w: 'longsword' }] }, PAL);
    seq([15, 20]);
    weaponAttack(h, 1);
    const vor = /Niederstrecken/.test(pTxt());
    S.dp = null;
    orbPrompt('');
    turnReset(h);
    h.play.raging = true;
    seq([15, 20]);
    weaponAttack(h, 1);
    const nach = /Niederstrecken/.test(pTxt());
    S.dp.smite = '2';
    dmgRoll(h);
    return (vor && !nach && !h.play.slots[2]) || [vor, nach, h.play.slots];
  });
  await t('RK-01 in Tiergestalt kein Göttliches Niederstrecken', () => {
    const h = mk({ cls: 'dru', level: 4, multi: [{ cls: 'pal', level: 2 }] }, PAL);
    h.play.ws = 'wolf';
    seq([15, 20]);
    weaponAttack(h, 0);
    return (!!S.dp && !/Niederstrecken/.test(pTxt())) || pTxt();
  });
  await t('RK-01 geworfener Speer: Niederstrecken und Strahlende Schläge zählen, Langbogen nicht', () => {
    const h = mk({ cls: 'pal', level: 11, weapons: [{ w: 'javelin' }, { w: 'longbow' }] }, PAL);
    const at = derive(h, S.hb).attacks;
    const probe = (i) => {
      S.dp = null;
      orbPrompt('');
      turnReset(h);
      seq([15, 20]);
      weaponAttack(h, i);
      const x = /Göttliches Niederstrecken/.test(pTxt());
      dmgRoll(h);
      return [x, /Strahlende Schläge/.test(S.log[0].detail)].join();
    };
    const r = [probe(at.findIndex((a) => /geworfen/.test(a.name))), probe(at.findIndex((a) => /Langbogen/.test(a.name)))];
    return r.join('|') === 'true,true|false,false' || [r, at.map((a) => a.name)];
  });
  await t('RK-02 Schockgriff: kein Fernkampf-Nachteil, Vorteil gegen Liegende, kritisch gegen Gelähmte', () => {
    const wurf = (cond, id, adj) => {
      const h = mk({ cls: 'wiz', level: 5, cantrips: ['shocking-grasp', 'fire-bolt'] }, { int: 18 });
      fight(cond);
      S.adjFoe = adj;
      seq([12, 20], [7, 20]);
      castSpell(h, id, 0, 'slot');
      return [S.lastAttack.mode || 'normal', !!S.sa.crit].join();
    };
    const r = [
      wurf([], 'shocking-grasp', true),
      wurf(['prone'], 'shocking-grasp'),
      wurf(['paralyzed'], 'shocking-grasp'),
      wurf(['prone'], 'fire-bolt'),
      wurf([], 'fire-bolt', true)
    ];
    return r.join('|') === 'normal,false|adv,false|adv,true|dis,false|dis,false' || r;
  });
  await t('RK-03 die SL bekommt Schadensart und getrennte Teile', () => {
    const h = mk({ cls: 'pal', level: 5, weapons: [{ w: 'mace' }] }, PAL);
    fight();
    S.meta = { dm: 'andere' };
    const hau = (smite) => {
      S.dp = null;
      turnReset(h);
      seq([15, 20]);
      weaponAttack(h, 1);
      S.dp.smite = smite;
      S.log = [];
      dmgRoll(h);
      const q = S.log.find((x) => x.nq).nq;
      return [q.ty, (q.p || []).map((x) => x.type).join('+'), !q.p || q.p.reduce((a, x) => a + x.amount, 0) === q.a].join();
    };
    const r = [hau(0), hau('1')];
    S.meta = {};
    return r.join('|') === 'Wucht,,true|,Wucht+Gleissend,true' || r;
  });
  await t('RK-04 Angeborene Zauberei nur für Zauber des Zauberers', () => {
    const wurf = (id) => {
      const h = mk(
        { cls: 'wlk', level: 5, multi: [{ cls: 'sor', level: 1, cantrips: ['fire-bolt'] }], cantrips: ['eldritch-blast'] },
        { cha: 18 }
      );
      h.play.fx = { innate: true };
      seq([5, 20], [18, 20]);
      castSpell(h, id, 0, 'slot');
      return S.lastAttack.mode || 'normal';
    };
    const r = [wurf('eldritch-blast'), wurf('fire-bolt')];
    return r.join() === 'normal,adv' || r;
  });
  await t('RK-05 Niedere Elementare zählen beim Zauberangriff, abwählbar; Verhexen bei der Chromatischen Kugel', () => {
    const strahl = (an) => {
      const h = mk({ cls: 'wiz', level: 9, cantrips: ['fire-bolt'], spells: ['chromatic-orb'] }, { int: 18 });
      h.play.fx = { cme: true, cme_L: 5 };
      seq([15, 20]);
      castSpell(h, 'fire-bolt', 0, 'slot');
      renderSaResult(S.sa);
      document.querySelector('#spCme').checked = an;
      saHit();
      return /3W8/.test(S.log[0].detail);
    };
    const h = mk({ cls: 'sor', level: 5, spells: ['chromatic-orb'] }, { cha: 18 });
    h.play.fx = { hex: true };
    seq([15, 20]);
    castSpell(h, 'chromatic-orb', 1, 'slot');
    const b = document.querySelector('#prompt [data-act=orbType]');
    if (b) b.click();
    const k = document.querySelector('#prompt [data-act=orbHit]');
    if (k) k.click();
    const orb = S.log.find((x) => /Kugel.*Schaden/.test(x.label));
    const r = [strahl(true), strahl(false), /inkl\. Verhexen/.test(orb?.detail || '')];
    return r.join() === 'true,false,true' || [r, orb, pTxt()];
  });
  await t('RK-06 Unglaubliches Ausweichen und Resistenz zusammen: 21 → 5', () => {
    const h = mk({ cls: 'bar', level: 3, multi: [{ cls: 'rog', level: 5 }] }, { con: 14 });
    h.play.raging = true;
    const hp = h.play.hp;
    hitPrompt({ cid: h.id, by: 'Oger', amount: 21, dtype: 'Wucht', atk: 18, crit: false, t: Date.now() });
    const b = document.querySelector('#prompt [data-uncanny]');
    const s = b.textContent;
    b.click();
    return (/\(5\)/.test(s) && hp - h.play.hp === 5) || [s, hp - h.play.hp];
  });
  await t('RK-07 Treffsicherheit: Umwerfen und Streifen mit dem Zauberattribut', () => {
    const h = mk(
      { cls: 'fig', level: 1, multi: [{ cls: 'wiz', level: 4 }], weapons: [{ w: 'quarterstaff', mastery: true }, { w: 'greatsword', mastery: true }] },
      { str: 8, int: 18 }
    );
    const o = { bonusPaid: true, trueStrike: { mod: 4, ab: 'int' } };
    fight();
    seq([15, 20]);
    weaponAttack(h, 1, { ...o });
    dmgRoll(h);
    const top = S.log.map((x) => x.detail).join(' ');
    S.dp = S.applyPend = null;
    orbPrompt('');
    turnReset(h);
    seq([2, 20]);
    weaponAttack(h, 2, { ...o });
    S.log = [];
    grazeMiss(h);
    return (/SG 15/.test(top) && S.log[0]?.total === 4) || [top, S.log[0]];
  });
  await t('Schild im Kampfrausch wird nicht angeboten', () => {
    const h = mk({ cls: 'wiz', level: 5, multi: [{ cls: 'bar', level: 1 }], spells: ['shield'] }, { int: 16 });
    const info = () => !!shieldInfo(h, derive(h, S.hb), { atk: 12, nat: 10 });
    const a = info();
    h.play.raging = true;
    return (a && !info()) || [a, info()];
  });
  /* Nutzertest 24.12., Tester 12 */
  await t('NT-32 Mondstrahl ohne Ziel fragt nach dem Gegner', () => {
    const h = mk({ cls: 'dru', level: 5, spells: ['moonbeam'] }, { wis: 16 });
    fight();
    S.meta = { dm: 'andere' };
    S.tgt = '';
    saveDmg({ label: 'Mondstrahl', expr: '2W10', ab: 'KON', dc: 14, half: true, type: 'Gleissend', areaMax: 40, ongoingId: 'moonbeam' });
    /* seit NT-67 über das Fenster zum Ankreuzen: gefragt wird weiterhin, und der Schaden geht an die SL */
    const frage = /Wen trifft es/.test(pTxt());
    document.getElementById('svArea1').checked = true;
    document.querySelector('#prompt [data-act=svRes][data-arg=areaSl]').click();
    const r = [frage, 'n:' + S.log.find((x) => x.nq)?.nq.id];
    S.sv = null;
    S.meta = {};
    return r.join() === 'true,n:b' || r;
  });
  await t('NT-33 Rettungszeile der SL bricht auf dem Handy um, der passende Knopf ist hervorgehoben', () => {
    mk({ cls: 'fig' });
    fight();
    const r = { id: 'r1', eff: 'e1', tgt: 'n:a', ab: 'wis', dc: 14, name: 'Person festhalten' };
    S.combat.rem = [r];
    remNpcRolls.set(remNpcKey(r), { save: 'fail', detail: '' });
    const d = document.createElement('div');
    d.style.width = '300px';
    d.innerHTML = npcRemBox() + effBadges('n:a', true); /* NT-96: Knöpfe seit 25.12. oben im Kampf, in der Gegnerzeile nicht nochmals */
    document.body.appendChild(d);
    const breit = d.scrollWidth,
      g = [...d.querySelectorAll('[data-act=remRes]')].map((x) => x.classList.contains('ghost'));
    d.remove();
    remNpcRolls.clear();
    return (breit <= 300 && g.join() === 'true,false') || [breit, g];
  });
  await t('NT-34 kurze Rast beendet Konzentration auf Person festhalten, nicht auf einen Stundenzauber', () => {
    const nach = (id) => {
      const h = mk({ cls: 'wiz', level: 5, spells: [id] }, { int: 16 });
      h.play.localFight = false;
      h.play.conc = { id, name: id };
      shortRestOpen(h);
      document.querySelector('#modal [data-act=srDone]').click();
      return !!h.play.conc;
    };
    const r = [nach('hold-person'), nach('hex')];
    return r.join() === 'false,true' || r;
  });
  await t('NT-35 gemischter Schaden nennt die Anteile, die App rechnet die Teilresistenz', () => {
    const h = mk({ cls: 'fig', species: 'dwarf' });
    const d = dtypeParts('Stich + Gift', '1W8+3+2W6', [{ rolls: [2], sign: 1 }, { rolls: [4, 6], sign: 1 }], 15),
      e = dtypeParts('Stich + Gift', '1+1W4', [{ rolls: [3], sign: 1 }], 4),
      f = dtypeParts('Hieb', '1W8+3', [{ rolls: [2], sign: 1 }], 5);
    const x = hitExtras({ amount: 15, dtype: d, atk: 14 }, h),
      alt = hitExtras({ amount: 15, dtype: 'Stich + Gift', atk: 14 }, h);
    return (
      (d === '5 Stich + 10 Gift' && e === '1 Stich + 3 Gift' && f === 'Hieb' && x.own === 10 && alt.own === null) || [d, e, f, x, alt]
    );
  });
  await t('NT-36 Angriff auf Gelähmte: Trefferfrage bleibt, die SL sieht «Verfehlt» unter der RK', () => {
    const h = mk({ cls: 'fig', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16 });
    fight(['paralyzed']);
    seq([8, 20], [7, 20]);
    weaponAttack(h, 1, { dist: 'near' });
    const s = pTxt();
    S.dp = null;
    orbPrompt('');
    const vor = (atk, a20) => {
      S.meta = { dm: UID };
      S.combat.npcs[0].ac = 15;
      S.dmgQ = [{ id: 'a', f: 'k1', a: 20, ty: 'Hieb', atk, a20, by: 'Runa', label: 'Langschwert', t: Date.now(), k: 'x' + atk }];
      dmgReqFlush();
      const b = [...document.querySelectorAll('#prompt [data-act=dmgReq]')].find((x) => !x.classList.contains('ghost'));
      S.dmgQ = [];
      S.dmgPend = null;
      orbPrompt('');
      return b?.dataset.arg;
    };
    const r = [vor(14), vor(16), vor(14, true)];
    S.meta = {};
    return (!/Kritischer Treffer!/.test(s) && /Trifft das die RK/.test(s) && r.join() === 'x,1,1') || [s, r];
  });
  await t('NT-37 Punkt bei Tiergestalt und Bardischer Inspiration führt zur Auswahl, ohne vorher zu verbrauchen', () => {
    const tipp = (k) => {
      S.view = 'sheet';
      render();
      const x = document.createElement('button');
      x.dataset.act = 'pip';
      x.dataset.path = 'res.' + k;
      x.dataset.arg = '1';
      const q = [...document.querySelectorAll('[data-path="res.' + k + '"]')][0] || x;
      q.click();
    };
    const d = mk({ cls: 'dru', level: 8 }, { wis: 16 });
    tipp('ws');
    const a = [/Tiergestalt wählen/.test(pTxt()), +d.play.res.ws || 0];
    S.wsPend = null;
    orbPrompt('');
    const h = mk({ cls: 'brd', level: 3 }, { cha: 16 });
    tipp('insp');
    const e = [+h.play.res.insp || 0, turnSt(h).b ? 1 : 0, S.log.some((x) => /Bardische Inspiration/.test(x.label))];
    return (a.join() === 'true,0' && e.join() === '1,1,true') || [a, e, document.querySelector('[data-path="res.insp"]')?.outerHTML];
  });
  /* Nutzertest 24.12., Tester 14 */
  await t('NT-38 bezahlter Zauber lässt sich nach dem Weiterschalten abschliessen, im eigenen nächsten Zug nicht mehr', () => {
    const lauf = (start, drueck, neu) => {
      const h = mk({ cls: 'wiz', level: 5, cantrips: ['fire-bolt'], spells: ['fireball', 'hold-person'] }, { int: 18 });
      h.play.localFight = false;
      fight();
      S.meta = { dm: 'andere' };
      start(h);
      if (neu) {
        S.combat.round = 2;
        turnReset(h);
      } else S.combat.turn = 'n:a';
      S.log = [];
      drueck(h);
      const r = S.log.length > 0;
      S.meta = {};
      S.sa = S.sv = S.sc = S.applyPend = S.tgtAsk = null;
      orbPrompt('');
      return r;
    };
    const feuer = (h) => (seq([15, 20]), castSpell(h, 'fire-bolt', 0, 'slot')),
      treffer = () => (S.sa && renderSaResult(S.sa), S.sa && saHit());
    const halt = (h) => castSpell(h, 'hold-person', 2, 'slot'),
      sl = () => document.querySelector('#prompt [data-act=scRes][data-arg=sl]')?.click();
    const ball = () => saveDmg({ label: 'Heilige Flamme', expr: '1W8', ab: 'GES', dc: 14, half: false, type: 'Gleissend' }),
      wurf = () => document.querySelector('#prompt [data-act=svRes][data-arg=sl]')?.click();
    const r = [lauf(feuer, treffer), lauf(halt, sl), lauf(ball, wurf), lauf(feuer, treffer, true)];
    return r.join() === 'true,true,true,false' || r;
  });
  await t('NT-42 beendete Wirkung steht mit Namen im Verlauf', () => {
    const h = mk({ cls: 'fig', level: 3 }, { str: 16 });
    fxSet(h.play, 'bless', true, 'ally');
    S.view = 'sheet';
    S.mg = 'alle';
    render();
    const k = document.querySelector('[data-act="fx"][data-arg="bless"]');
    if (!k) return 'Knopf fehlt';
    k.click();
    const e = S.log.find((x) => x.label === 'Wirkung beendet');
    return e?.detail === 'Gesegnet (von Verbündeten)' || e;
  });
  /* Zweiter Durchgang, Tester 21 (Barbar und Mönch) */
  await t('NT-43 Kampfrausch ohne Verlängerung endet mit dem eigenen Zug, verlängert läuft er weiter', () => {
    const lauf = (keep) => {
      const h = mk({ cls: 'bar', level: 5 }, { str: 16 });
      h.play.localFight = false;
      fight();
      S.table = { [UID]: { char: 'T', init: { cid: 'k1', v: 9 } } };
      S.meta = { dm: 'andere' };
      S.view = 'sheet';
      render();
      wasMyTurn = true;
      h.play.raging = true;
      h.play.rageKeep = keep;
      S.combat.turn = 'n:a';
      paintTurn();
      const r = h.play.raging;
      S.meta = {};
      return r;
    };
    const r = [lauf(false), lauf(true)];
    return r.join() === 'false,true' || r;
  });
  await t('NT-44 Packen und Stossen: Mönch mit GES, Kämpfer mit STÄ', () => {
    const sg = (o, b) => {
      const h = mk(o, b);
      fight();
      turnRun(h, 'ush:shove');
      const x = S.sc?.dc;
      S.sc = null;
      orbPrompt('');
      return x;
    };
    const r = [sg({ cls: 'mon', level: 5 }, { str: 8, dex: 18 }), sg({ cls: 'fig', level: 5 }, { str: 8, dex: 18 })];
    return r.join() === '15,10' || r;
  });
  await t('NT-45 «Angriffe abwehren» und «Steinausdauer» senken die offene Schadensfrage', () => {
    const lauf = (o, id, dtype, amount, w) => {
      const h = mk(o, { dex: 18, con: 14 });
      fight();
      S.hitQ = [];
      S.hitPend = null;
      hitPrompt({ by: 'Oger: Keule', amount, dtype, atk: 15, t: Date.now() });
      seq(w);
      turnRun(h, 'f:' + id);
      const r = [S.hitPend?.amount ?? 0, promptOpen()].join();
      S.hitPend = null;
      orbPrompt('');
      return r;
    };
    const mon = { cls: 'mon', level: 5 };
    const r = [
      lauf(mon, 'deflect', '9 Wucht + 11 Gift', 20, [3, 10]),
      lauf(mon, 'deflect', 'Wucht', 5, [3, 10]),
      lauf(mon, 'deflect', 'Feuer', 20, [3, 10])
    ];
    return r.join('|') === '8,true|0,false|20,true' || r;
  });
  await t('NT-46 Tollkühner Angriff: die SL sieht den Vorteil gegen den Barbaren', () => {
    const h = mk({ cls: 'bar', level: 5 }, { str: 16 });
    h.play.fx = { reckless: true };
    S.cur = h.id;
    const a = playerDoc(JSON.parse(JSON.stringify(meDoc()))).reck; /* Versand und Empfang */
    S.table = { b: { char: 'Grom', reck: true }, c: { char: 'Lien' } };
    const f = (k) => npcTgtNote({ tgt: k, nat: 9, bonus: 3 });
    return (a === true && /tollkühn.*Vorteil/.test(f('p:b')) && f('p:c') === '') || [a, f('p:b'), f('p:c')];
  });
  await t('NT-47 Betäubender Schlag geschafft: Vorteil gilt für genau den nächsten Angriff', () => {
    const h = mk({ cls: 'mon', level: 5 }, { dex: 18, wis: 14 });
    fight();
    turnRun(h, 'f:stun');
    XA.scRes(document.querySelector('#prompt [data-act="scRes"][data-arg="ok"]'), 'ok');
    const v = () => tgtMods({ type: 'attack', skill: 'melee' }).adv.join();
    const a = v();
    d20(7, 'Waffenloser Schlag', { kind: 'attack:dex:melee' });
    const w = S.log[0].detail;
    return (a === 'Angeschlagen' && v() === '' && !S.combat.effects.length) || [a, v(), w, S.combat.effects];
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
