/* Grossprüfung 1.9.101 (PO 26.12. «Fehler klar beheben» und «unsere eigenen Klassen auf Level A»): die zugesagten Fehler und
   die neuen Knöpfe der eigenen Klassen. Aufruf: node tests/grosspruefung.test.js (braucht index.html) */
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
    window.ynEcht = window.confirm;
    window.asked = [];
    window.confirm = (m) => (asked.push(m), true);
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
      S.meta = { dm: null, mercy: {} };
      S.dp = S.sa = S.sv = S.applyPend = S.tgtAsk = S.hitPend = null;
      S.hitQ = [];
      S.log = [];
      S.undo = [];
      S.redo = [];
      S.tgt = '';
      asked.length = 0;
      orbPrompt('');
      h.play.hp = derive(h, S.hb).hpMax;
      UID = UID || 'ich';
      h.play.localFight = true;
      turnReset(h);
      return h;
    };
    /* Tisch mit SL «sl», ich als Spieler */
    window.fight = (turn, sl = true) => {
      S.camp = 'RAUM';
      S.meta = { dm: sl ? 'sl' : UID, mercy: {} };
      S.combat = {
        id: 'k1',
        active: true,
        round: 1,
        turn: turn || 'p:' + UID,
        order: [],
        npcs: ['a', 'b'].map((id) => ({ id, name: 'Goblin ' + id, v: 5, hp: 50, hpMax: 50, ac: 12, cond: [] })),
        log: [],
        effects: []
      };
      S.combatSeen = 'RAUM';
      S.adjFoe = false;
      S.distMemo = S.atkDist = null;
    };
    window.pTxt = () => document.getElementById('prompt').textContent;
    window.ac = (h) => derive(h, S.hb).ac;
  });
  const t = async (name, fn) => {
    try {
      const x = await p.evaluate(fn);
      if (x !== true) throw Error(JSON.stringify(x));
      pass++;
      console.log('✔ ' + name);
    } catch (e) {
      fail++;
      console.log('✘ ' + name + ': ' + String(e.message).slice(0, 400));
    }
  };

  /* Treffer auf n:a: Angriff ohne natürliche 1/20, Schaden wird gebucht, Meldungen geschlossen */
  await p.evaluate(() => {
    window.vs = (level, sub = 'reaper', o = {}) => {
      const h = mk({ cls: 'hxexec', level, sub, weapons: [{ w: 'longsword' }], ...o }, { str: 16 });
      fight();
      h.play.localFight = false;
      turnReset(h);
      S.tgt = 'n:a';
      return h;
    };
    window.mit = (v, fn) => {
      const old = Math.random;
      Math.random = () => v;
      try {
        return fn();
      } finally {
        Math.random = old;
      }
    };
    window.angriff = (h) => {
      S.dp = null;
      mit(0.5, () => weaponAttack(h, derive(h, S.hb).attacks.findIndex((a) => a.idx === 0)));
      if (S.dp && S.dp.ui === undefined) renderDmgPrompt();
      return S.dp;
    };
    window.treffer = (h) => {
      const d = angriff(h),
        xd = d.xd.slice();
      mit(0.5, () => dmgRoll(h));
      S.applyPend = S.dp = S.tgtAsk = null;
      orbPrompt('');
      return xd[0] || '';
    };
    window.zug = (h) => turnReset(h);
    window.xd = (o, k, base) => derive(mk(o, base), S.hb).dmgExtras.find((x) => x.k === k);
    window.act = (h, id) => {
      turnRun(h, 'f:' + id);
      return h;
    };
  });


  await p.evaluate(() => {
    /* Held am Tisch mit SL, eigener Zug, Ziel Goblin a */
    window.tisch = (o, base) => {
      const h = mk(o, base);
      fight();
      h.play.localFight = false;
      turnReset(h);
      S.tgt = 'n:a';
      return h;
    };
    window.opt = (h, id) => turnOpts(derive(h, S.hb)).find((x) => x.id === 'f:' + id);
    window.nq = () => S.log.filter((x) => x.nq).map((x) => x.nq);
    window.drueck = (act, arg) => {
      const b = [...document.querySelectorAll('#prompt [data-act="' + act + '"]')].find((x) => arg === undefined || x.dataset.arg === arg);
      if (b) b.click();
      return !!b;
    };
  });

  /* ---------- Die 15 zugesagten Fehler ---------- */
  await t('1 Urhaut: RK 13 + WEI, Klauen 1W8/2W6 + WEI, +3 m, ab 6 zwei Angriffe, ab 10 Resistenz nach Wahl', () => {
    const o = (l) => ({ cls: 'dru', level: l, sub: 'urhaut' });
    let h = mk(o(3), { wis: 16 });
    const v = derive(h, S.hb);
    act(h, 'urhaut');
    let c = derive(h, S.hb),
      k = c.attacks.find((a) => /Klauen/.test(a.name));
    const a = c.ac === 16 && c.speed === v.speed + 3 && k?.die === '1W8' && k.dmod === 3 && k.atk === 5 && c.attacksPer === 1 && h.play.res.ws === 1;
    h = mk(o(10), { wis: 16 });
    act(h, 'urhaut');
    const frage = /Zähes Fell/.test(pTxt());
    drueck('urhautRes', 'Feuer');
    c = derive(h, S.hb);
    k = c.attacks.find((x) => /Klauen/.test(x.name));
    const res = heroRes(h, c).some((x) => x[0] === 'Feuer');
    act(h, 'urhautoff');
    return (a && frage && res && c.attacksPer === 2 && k.die === '2W6' && derive(h, S.hb).ac !== 16) || [a, frage, res, c.attacksPer, k && k.die];
  });
  await t('1 Urbestie: nur in der Urhaut, Klauen +2W8 vorgewählt, 1× je langer Rast', () => {
    const h = mk({ cls: 'dru', level: 14, sub: 'urhaut' }, { wis: 16 });
    const vor = !opt(h, 'urbestie');
    act(h, 'urhaut');
    orbPrompt('');
    act(h, 'urbestie');
    const i = derive(h, S.hb).attacks.findIndex((a) => a.claw);
    mit(0.5, () => weaponAttack(h, i));
    return (vor && h.play.res.urbestie === 1 && S.dp?.xd.includes('urbestie')) || [vor, h.play.res, S.dp && S.dp.xd];
  });
  await t('2 Klingentakt ab 6: zwei Angriffe', () => {
    const n = (l) => derive(mk({ cls: 'brd', level: l, sub: 'klingentakt' }), S.hb).attacksPer;
    return (n(5) === 1 && n(6) === 2) || [n(5), n(6)];
  });
  await t('3 Angeborene Zauberei: SG +1, solange sie wirkt', () => {
    const h = mk({ cls: 'sor', level: 3 }, { cha: 16 });
    const a = derive(h, S.hb).spell.dc;
    fxSet(h.play, 'innate', true);
    const b = derive(h, S.hb).spell.dc;
    return b === a + 1 || [a, b];
  });
  await t('5 Gewährte Flüche gelten ohne Mindeststufe (Schwarzdornen 3, Bannrichter 3)', () => {
    const f = (sub) => derive(mk({ cls: 'fk', level: 3, sub }), S.hb).optSets.find((o) => o.key === 'curses');
    const has = (o, k) => o.use.includes(k);
    const d = f('dornen'),
      j = f('judge');
    return (has(d, 'fesseln') && has(j, 'schweigen')) || [d, j];
  });
  await t('6 Runensturm: Knopf, 1 Minute, danach Runenklinge drei Würfel, vorher einer', () => {
    const h = mk({ cls: 'rk', level: 18, sub: 'war' });
    const n = () => derive(h, S.hb).dmgExtras.find((x) => x.k === 'rkklinge').n;
    const a = n();
    act(h, 'rk_sturm');
    return (a === 1 && n() === 3 && h.play.fxDur.rksturm === 10 && h.play.res.rksturm === 1) || [a, n(), h.play.fxDur];
  });
  await t('8 Beistand: Maximum und aktuelle TP +5 (Grad 3: +10), stapelt nicht, endet mit der langen Rast', () => {
    const h = mk({ cls: 'fig', level: 5 });
    const max = derive(h, S.hb).hpMax;
    h.play.hp = max - 3;
    healPrompt(h, 5, 'Beistand', 3);
    drueck('healGo', 'me');
    const a = [derive(h, S.hb).hpMax - max, h.play.hp - max];
    S.healPend = null;
    healPrompt(h, 10, 'Beistand', 3);
    drueck('healGo', 'me');
    const b = [derive(h, S.hb).hpMax - max, h.play.hp - max];
    S.healPend = null;
    h.play.localFight = false;
    doRest(h, 'long', true);
    const e = [derive(h, S.hb).hpMax - max, h.play.hp - max];
    return JSON.stringify([a, b, e]) === '[[5,2],[10,7],[0,0]]' || [a, b, e];
  });
  await t('8 Beistand vom Mitspieler: hebt auch hier das Maximum', () => {
    const h = mk({ cls: 'fig', level: 5, name: 'Bea' });
    const max = derive(h, S.hb).hpMax;
    healIncoming({ char: 'Anna' }, { t: 5, label: 'Beistand → Bea', total: 5, detail: 'Heilung für Bea · Beistand', to: UID });
    const f = /Beistand/.test(pTxt());
    drueck('hitApply', '1');
    return (f && derive(h, S.hb).hpMax === max + 5 && h.play.hp === max + 5) || [f, derive(h, S.hb).hpMax - max, h.play.hp - max];
  });
  await t('8 Beistand wirken: Zielwahl für drei, +5 TP', () => {
    const h = mk({ cls: 'cle', level: 5, prepared: ['aid'], spells: ['aid'] }, { wis: 16 });
    castSpell(h, 'aid', 2);
    return (S.healPend?.amount === 5 && S.healPend.multi === 3) || [S.healPend && [S.healPend.amount, S.healPend.multi], pTxt().slice(0, 200)];
  });
  await t('9 Vorausblick nach misslungenem Rettungswurf gegen eine Fähigkeit: +1W6, Reaktion und Nutzung', () => {
    const h = tisch({ cls: 'fig', level: 5, species: 'hxoculi' });
    let n = null;
    mit(0.2, () => d20(0, 'Rettungswurf (SG 30)', { kind: 'save:wis', noBoost: true }));
    const vor = S.lastRoll.total;
    saveSecond(h, vor, vor + 1, (x) => (n = x));
    const frage = n === null && /Vorausblick/.test(pTxt());
    const q = asked.length;
    drueck('saveBoost', 'hxfore');
    return (frage && n > vor && asked.length === q && h.play.res.hxs_fore === 1 && turnSt(h).r === 1) || [frage, vor, n, h.play.res];
  });
  await t('9 Ohne passende Fähigkeit bleibt der Ablauf sofort wie bisher', () => {
    const h = tisch({ cls: 'fig', level: 5, species: 'dwarf' });
    let n = null;
    mit(0.2, () => d20(0, 'Rettungswurf', { kind: 'save:wis', noBoost: true }));
    saveSecond(h, S.lastRoll.total, 30, (x) => (n = x));
    return n === S.lastRoll.total || n;
  });
  await t('9 Konzentration: Heldeninspiration rettet sie, «Misslungen lassen» beendet sie', () => {
    const lauf = (arg) => {
      const h = tisch({ cls: 'cle', level: 5 });
      h.play.insp = true;
      h.play.conc = { id: 'bless', name: 'Segnen' };
      mit(0.05, () => concCheck(h, 5));
      const offen = !!h.play.conc && /verbessern/.test(pTxt());
      mit(0.95, () => drueck('saveBoost', arg));
      return [offen, !!h.play.conc, !!h.play.insp].join();
    };
    const r = [lauf('insp'), lauf('no')];
    return r.join(' ') === 'true,true,false true,false,true' || r;
  });
  await t('9 Vorausblick im Trefferfenster von Zauberangriffen', () => {
    const h = tisch({ cls: 'wlk', level: 5, species: 'hxoculi' }, { cha: 16 });
    mit(0.3, () => spellAttack(h, { name: 'Strahl', id: 'x' }, 1, '1W10', '', 'Energie', 6, { kind: 'attack:spell:ranged', dtype: 'Energie' }));
    if (S.sa && !document.querySelector('#prompt [data-act="saHit"]')) renderSaResult(S.sa);
    const vor = S.sa?.total;
    const da = drueck('saFore');
    return (da && S.sa.total > vor && h.play.res.hxs_fore === 1 && !document.querySelector('#prompt [data-act="saFore"]')) || [da, vor, S.sa && S.sa.total];
  });
  await t('11 Nach einer Rast und beim Initiativewurf ist die Reaktion wieder frei', () => {
    const h = mk({ cls: 'fig', level: 5 });
    turnSt(h).r = 1;
    h.play.localFight = false;
    doRest(h, 'short', true);
    const a = !turnSt(h).r;
    fight();
    turnSt(h).r = 1;
    hxInitRes(h, derive(h, S.hb));
    const b = !turnSt(h).r;
    turnSt(h).r = 1;
    hxInitRes(h, derive(h, S.hb));
    return (a && b && turnSt(h).r === 1) || [a, b, turnSt(h).r];
  });
  await t('4 Volkszauber und Magie-Eingeweihter: auch mit Zauberplätzen wirkbar', () => {
    const h = mk({ cls: 'cle', level: 5, species: 'tiefling', speciesChoice: Object.keys(SPECIES.tiefling.choice.opts)[0] }, { cha: 16 });
    const x = derive(h, S.hb).extraSpells.filter((e) => getSpell(e.id, S.hb)?.lvl > 0);
    return (x.length > 0 && x.every((e) => e.slots)) || x;
  });
  await t('14 «Der Schwarm zieht weiter» auch, wenn die SL den Treffer einträgt', async () => {
    const h = tisch({ cls: 'hxblight', level: 5, sub: 'spread' });
    S.table = { [UID]: { char: h.name, init: { cid: 'k1', v: 20 }, hp: h.play.hp, hpMax: h.play.hp } };
    const alt = saveCombat;
    saveCombat = (x) => {
      S.combat = Object.assign({}, x, { rev: Math.max(+S.combat?.rev || 0, +x?.rev || 0) + 1, w: UID });
    };
    try {
      hxBlightMark(h, derive(h, S.hb), 'n:a');
      /* Buchung der SL: dieselbe TP-Transaktion, hier ohne eigenen Trefferdialog */
      const prev = JSON.parse(JSON.stringify(S.combat));
      hpSaveCombat({ ...S.combat, npcs: S.combat.npcs.map((n) => (n.id === 'a' ? { ...n, hp: 0 } : n)) }, [
        { kind: 'delta', target: 'a', value: -50 }
      ]);
      hpRemoteDeath(prev, S.combat);
      await new Promise((r) => setTimeout(r, 300));
      const f = /Der Schwarm zieht weiter/.test(pTxt());
      drueck('tgtAsk', '0');
      return (f && hxBlightOwn('n:b').length === 1 && !turnSt(h).b) || [f, S.combat.effects, pTxt()];
    } finally {
      saveCombat = alt;
    }
  });
  await t('12 Psionische Welle trifft mehrere Ziele: Ankreuzliste statt eines Ziels', () => {
    const h = tisch({ cls: 'hxmind', level: 18, sub: 'kinetic' }, { int: 16 });
    const id = turnOpts(derive(h, S.hb)).find((x) => /Psionische Welle/.test(x.n))?.id;
    if (id) turnRun(h, id);
    return /Goblin a/.test(pTxt()) && /Goblin b/.test(pTxt()) ? true : [id, pTxt()];
  });
  await t('12 Hypnotisches Muster und Schlaf enden bei Schaden', () => {
    tisch({ cls: 'fig', level: 5 });
    S.combat.effects = [
      { id: 'e1', src: 'p:x', tgt: 'n:a', name: 'Hypnotisches Muster', spell: 'hypnotic-pattern', conds: ['charmed', 'incapacitated'], left: 10 },
      { id: 'e2', src: 'p:x', tgt: 'n:b', name: 'Hypnotisches Muster', spell: 'hypnotic-pattern', conds: ['charmed', 'incapacitated'], left: 10 }
    ];
    const c = hurtEnds(S.combat, [{ kind: 'delta', target: 'a', value: -5 }]);
    return (c.effects || []).map((x) => x.id).join() === 'e2' || c.effects;
  });
  await t('13 Herausforderung und Ruf: Rettungswurf geht an die SL, Wachthieb danach vorgewählt', () => {
    const h = tisch({ cls: 'hxguard', level: 5, sub: 'defier', weapons: [{ w: 'longsword' }] }, { str: 16, con: 16 });
    act(h, 'hx_challenge');
    if (!nq().length) drueck('scRes', 'sl');
    const q = nq()[0];
    S.sc = null;
    orbPrompt('');
    const d = angriff(h);
    return (q?.sv?.ab === 'WEI' && q.sv.dc === 14 && q.c.d === 'next' && d.xd.includes('hx_guard_strike')) || [q, d && d.xd, pTxt()];
  });
  await t('13 Bei der SL steht die Herausforderung danach als Effekt am Gegner', () => {
    tisch({ cls: 'fig', level: 5 });
    S.meta.dm = UID;
    const n = S.combat.npcs[0];
    const o = { label: 'Herausforderung', ab: 'WEI', dc: 14, conds: [], fx: 'Angriffe gegen andere mit Nachteil', dur: 'next', tgt: 'n:a', cid: S.cur };
    condApply(o, 'n:a');
    const e = effList().find((x) => x.tgt === 'n:a');
    return (!!e && /Herausforderung/.test(e.name) && /Nachteil/.test(e.note || '') && !!n) || [effList(), S.log[0]];
  });
  await t('27.12. Herausforderung zwingt: Die SL liest «muss auf … losgehen», eine Runde lang', () => {
    const h = tisch({ cls: 'hxguard', level: 1, weapons: [{ w: 'longsword' }], name: 'Berta' }, { str: 16, con: 16 });
    act(h, 'hx_challenge');
    if (!nq().length) drueck('scRes', 'sl');
    const q = nq()[0];
    return (/muss auf Berta losgehen und nur dort angreifen/.test(q?.c?.x) && q.c.d === 'next' && q.sv.dc === 13) || q;
  });
  await t('27.12. Kein Vorbeikommen: nur Gelegenheitsangriff im Nahkampf, ab Stufe 3', () => {
    const lauf = (level, how) => {
      const h = tisch({ cls: 'hxguard', level, sub: level >= 3 ? 'bastion' : '', weapons: [{ w: 'longsword' }] }, { str: 16 });
      if (how) S.combat.turn = 'n:a';
      S.dp = null;
      mit(0.5, () => (how ? turnRun(h, 'oa:' + derive(h, S.hb).attacks.findIndex((a) => a.idx === 0)) : angriff(h)));
      if (S.dp && S.dp.ui === undefined) renderDmgPrompt();
      if (!S.dp) return 'kein Angriff ' + level + how;
      mit(0.5, () => dmgRoll(h));
      const r =
        S.log.some((x) => /Kein Vorbeikommen: Bewegungsrate des Ziels 0/.test(x.detail || '')) &&
        /* Audit 27.12.: Die SL muss es beim Gegner sehen */
        S.combat.effects.some((e) => /^Kein Vorbeikommen/.test(e.name) && e.tgt === 'n:a');
      S.applyPend = S.dp = S.tgtAsk = null;
      orbPrompt('');
      return r;
    };
    const r = [lauf(3, true), lauf(2, true), lauf(3, false)];
    return r.join() === 'true,false,false' || r;
  });
  await t('27.12. Zorniger Gegenschlag auch, wenn der Herausgeforderte dich verfehlt', () => {
    const h = tisch({ cls: 'hxguard', level: 10, sub: 'defier', weapons: [{ w: 'longsword' }] }, { str: 16 });
    S.combat.turn = 'n:a';
    const o = opt(h, 'hx_counter');
    turnRun(h, 'f:hx_counter');
    return (/dich verfehlt oder/.test(o?.sub || '') && !!S.dp && turnSt(h).r > 0) || [o, !!S.dp, turnSt(h)];
  });
  await t('15 Schaden ohne Angriffswurf zeigt der SL keinen fremden Wurf', () => {
    tisch({ cls: 'fig', level: 5 });
    S.meta.dm = UID;
    const lauf = (f) => {
      S.dmgQ = [];
      orbPrompt('');
      const now = Date.now();
      const p1 = { char: 'Bea', rolls: [{ label: 'Langschwert: Angriff', total: 9, sides: 20, nat: 4, t: now - 500, detail: 'W20 4 +5' }] };
      dmgReqIncoming(p1, { t: now, label: f + ' → Goblin a', total: 5, detail: '', nq: { id: 'a', f: 'k1', a: 5, ty: 'Feuer' }, ...{} });
      return JSON.stringify(S.dmgQ) + pTxt();
    };
    const a = lauf('Fluch der Vergeltung');
    return !/"atk":9|Angriff 9/.test(a) && /"atk":null/.test(a) || a.slice(0, 500);
  });

  /* ---------- Knöpfe Kleriker und Mönch ---------- */
  await t('Gezeitenschub: Göttliche Macht, 2W8 + Stufe, STÄ-Rettungswurf an die SL', () => {
    const h = tisch({ cls: 'cle', level: 5, sub: 'tide' }, { wis: 16 });
    act(h, 'xgezeiten');
    return (h.play.res.cd === 1 && turnSt(h).a === 1 && /Gezeitenschub/.test(pTxt())) || [h.play.res, pTxt()];
  });
  await t('Wasserpeitsche: Teil der Angriffsaktion, 1 Fokus, Umwerfen geht an die SL; ab 17 einmal pro Zug gratis', () => {
    const h = tisch({ cls: 'mon', level: 5, sub: 'water' }, { dex: 16, wis: 16 });
    mit(0.5, () => act(h, 'xpeitsche_prone'));
    if (S.dp && S.dp.ui === undefined) renderDmgPrompt();
    mit(0.5, () => dmgRoll(h));
    const q = nq().find((x) => x.c?.l?.includes('prone'));
    const a = h.play.res.focus === 1 && turnSt(h).a === 1 && !!q && q.sv.ab === 'STÄ' && q.sv.dc === 14;
    const g = mk({ cls: 'mon', level: 17, sub: 'water' }, { dex: 16, wis: 16 });
    mit(0.5, () => act(g, 'xpeitsche_pull'));
    return (a && !g.play.res.focus && onceUsed(g, 'whip')) || [h.play.res, turnSt(h), q, g.play.res];
  });

  /* ---------- Eigene Klassen: neue Knöpfe lassen sich ausführen, allein und mit SL ---------- */
  const KNOEPFE = [
    ['rk', 18, 'war', 'rk_sturm'], ['rk', 3, 'shift', 'rk_gleit'], ['rk', 14, 'shift', 'rk_phase'], ['rk', 14, 'guard', 'rk_boll'],
    ['rk', 10, 'stern', 'rk_kreis'], ['rk', 18, 'stern', 'rk_himmel'], ['fk', 3, 'shadow', 'fk_step'], ['fk', 14, 'shadow', 'fk_invis'],
    ['fk', 10, 'judge', 'fk_urteil'], ['fk', 18, 'judge', 'fk_last'], ['fk', 14, 'dornen', 'fk_brecher'], ['fk', 18, 'dornen', 'fk_krone'],
    ['bw', 14, 'dorn', 'bw_wall'], ['bw', 18, 'dorn', 'bw_garten'], ['bw', 3, 'dorn', 'xdornsiegel'], ['bw', 18, 'vein', 'bw_herz'],
    ['bw', 14, 'vein', 'bw_mario'], ['bw', 6, 'vein', 'bw_knot'], ['bw', 9, 'vein', 'bwbann'], ['bw', 14, 'life', 'bw_netz'],
    ['ma', 3, 'field', 'ma_trap'], ['ma', 14, 'field', 'ma_wall'], ['ma', 3, 'alch', 'ma_vial'], ['ma', 3, 'alch', 'ma_vial_acid'],
    ['ma', 3, 'alch', 'ma_vial_heal'], ['ma', 14, 'alch', 'ma_glue'], ['ma', 18, 'alch', 'ma_werk'], ['ma', 18, 'schwarm', 'ma_storm'],
    ['ma', 3, 'schwarm', 'xdrohne'], ['hxguard', 14, 'defier', 'hx_roar'], ['hxguard', 3, 'bastion', 'hx_fortify'],
    ['hxform', 14, 'horror', 'hx_use_hxf_dread'], ['hxform', 3, 'mimic', 'hx_use_hxf_face'], ['hxthread', 15, 'threads', 'hx_thread_storm'],
    ['hxthread', 20, 'threads', 'hx_thread_storm_force'], ['mon', 11, 'water', 'xstrudel']
  ];
  for (const [cls, level, sub, id] of KNOEPFE)
    await t('Knopf ' + id + ' (' + cls + ' ' + level + '): da, zahlt und wirkt, allein und mit SL', `(${((cls, level, sub, id) => {
      const lauf = (sl) => {
        const o = { cls, level, sub, weapons: [{ w: 'longsword' }] },
          b = { str: 14, dex: 14, con: 16, int: 16, wis: 14, cha: 16 };
        const h = sl ? tisch(o, b) : mk(o, b);
        if (id === 'fk_brecher') h.play.cond = [];
        const c = opt(h, id);
        if (!c) return 'fehlt';
        const vor = JSON.stringify([h.play.res, turnSt(h)]);
        mit(0.5, () => act(h, id));
        if (S.log.some((x) => x.total === '✗')) return S.log[0].detail;
        if (JSON.stringify([h.play.res, turnSt(h)]) === vor) return 'nichts verbucht';
        return S.log.length || pTxt() ? 'ok' : 'ohne Wirkung';
      };
      const r = [lauf(false), lauf(true)];
      return r.join() === 'ok,ok' || r;
    }).toString()})(${JSON.stringify(cls)},${level},${JSON.stringify(sub)},${JSON.stringify(id)})`);

  /* ---------- Eigene Klassen: neue Mechanik ---------- */
  await t('Runenmeister: Versetzen, Glutrune, Titanenrune als Zusatzwürfel; Vorzeichen auf Initiative', () => {
    const k = (o) => derive(mk({ cls: 'rk', ...o }, { int: 16 }), S.hb);
    const a = k({ level: 6, sub: 'shift' }).dmgExtras.some((x) => x.k === 'rkversetz'),
      b = k({ level: 6, sub: 'stern' }).init === 3,
      e = !k({ level: 5, sub: 'shift' }).dmgExtras.some((x) => x.k === 'rkversetz');
    return (a && b && e) || [a, k({ level: 6, sub: 'stern' }).init, e];
  });
  await t('Fluchklinge: Fluch mit Rettungswurf geht mit Fluch-SG an die SL; Bannrichter behält den Fluchschaden', () => {
    const h = tisch({ cls: 'fk', level: 9, sub: 'judge', opts: ['angst'] }, { int: 10, cha: 16 });
    act(h, 'fkmark');
    optUse(h, 'curses', 'angst');
    if (!nq().length) drueck('scRes', 'sl');
    const q = nq()[0],
      sg = derive(h, S.hb).classDC.find((x) => x[0] === 'Fluch-SG')[1];
    return (q?.sv.dc === sg && q.c.l.includes('frightened') && !onceUsed(h, 'xd_fkmark')) || [q, sg, S.log.slice(0, 3)];
  });
  await t('Fluchmarke und Roter Faden: Zusatzwürfel nur am markierten Ziel vorgewählt', () => {
    const h = tisch({ cls: 'fk', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16 });
    act(h, 'fkmark');
    const a = angriff(h).xd.includes('fkmark');
    S.dp = null;
    S.tgt = 'n:b';
    turnReset(h);
    return (a && !angriff(h).xd.includes('fkmark')) || a;
  });
  await t('Schattenjäger: Schattenschritt gibt Vorteil auf den nächsten Angriff und ab 10 den Zusatzwürfel', () => {
    const h = tisch({ cls: 'fk', level: 10, sub: 'shadow', weapons: [{ w: 'longsword' }] }, { str: 16 });
    act(h, 'fk_step');
    const d = angriff(h),
      v = /Schattenschritt/.test(JSON.stringify(S.log[0]) + JSON.stringify(S.lastRoll) + pTxt());
    return (d.xd.includes('fkshade') && v && turnSt(h).hxShade === 2) || [d.xd, v, turnSt(h).hxShade];
  });
  await t('Maschinist: Überladene Geschosse ab 5 (PO 27.12., vorher 11) nur mit Armbrust, Feuerwaffe oder Schockhandschuh vorgewählt', () => {
    const w = (id, level) => angriff(tisch({ cls: 'ma', level, sub: 'alch', weapons: [{ w: id }] }, { int: 16, dex: 14 })).xd.includes('maover');
    const r = [w('lcrossbow', 5), w('longsword', 11), w('lcrossbow', 4)];
    return r.join() === 'true,false,false' || r;
  });
  await t('Maschinist: Drohnen greifen mit Angriffswurf an, ab 10 zwei, nie mehr als vorhanden', () => {
    const h = tisch({ cls: 'ma', level: 10, sub: 'schwarm' }, { int: 16 });
    act(h, 'xdrohne');
    const a = S.sa?.count;
    const g = tisch({ cls: 'ma', level: 10, sub: 'schwarm' }, { int: 16 });
    g.play.res.drohnen = derive(g, S.hb).res.find((r) => r.k === 'drohnen').max;
    act(g, 'xdrohne');
    return (a === 2 && !S.sa) || [a, S.sa && S.sa.count];
  });
  await t('Maschinist: Falle nur einmal pro Zug und als Teil der Angriffsaktion', () => {
    const h = mk({ cls: 'ma', level: 6, sub: 'field' }, { int: 16 });
    act(h, 'ma_trap');
    const a = [turnSt(h).atk, h.play.res.cells];
    S.sv = null;
    orbPrompt('');
    act(h, 'ma_trap');
    return (a.join() === '1,1' && h.play.res.cells === 1) || [a, h.play.res];
  });
  await t('Vollstrecker: Nachsetzen gilt als angeschlagen und erlaubt das Urteil ein zweites Mal', () => {
    const h = vs(5);
    treffer(h);
    S.combat.npcs[0].hp = 0;
    S.tgt = 'n:b';
    mit(0.5, () => weaponAttack(h, derive(h, S.hb).attacks.findIndex((a) => a.idx === 0), { bonusPaid: true, reap: true }));
    const d = S.dp;
    return (d.reap && d.xd.some((k) => /^hx_exec/.test(k) && k !== 'hx_exec_full')) || [d && d.xd, d && d.reap];
  });
  await t('Vollstrecker: Druckpunkt geht mit SG +2 ab 18 an die SL, Schwung fragt nach dem zweiten Ziel', () => {
    const dc = (l) => {
      const h = vs(l, 'tormentor');
      treffer(h);
      zug(h);
      angriff(h);
      document.querySelector('#hxJudgment').value = 'pressure';
      mit(0.5, () => dmgRoll(h));
      const q = nq().find((x) => x.sv?.ab === 'KON');
      return q && [q.sv.dc - (8 + derive(h, S.hb).pb + 3), q.c.d].join();
    };
    const h = vs(10);
    treffer(h);
    zug(h);
    angriff(h);
    document.querySelector('#hxJudgment').value = 'swing';
    mit(0.5, () => dmgRoll(h));
    drueck('applyDmg', '1');
    const s = /Schwung/.test(pTxt()) || nq().length > 1;
    const r = [dc(6), dc(18), s];
    return r.join(' ') === '0,next 2,next true' || r;
  });
  await t('Formwandler: Klinge 1/2/3 Würfel, Greifer der Schreckenform schneiden mit', () => {
    const n = (l) => xd({ cls: 'hxform', level: l }, 'hx_form_blade')?.n;
    const h = (l, f, sub) => {
      const x = mk({ cls: 'hxform', level: l, sub });
      x.play.hxForms = [f];
      return derive(x, S.hb).dmgExtras.find((y) => y.k === 'hx_form_blade');
    };
    const r = [h(3, 'Klinge', 'wild')?.n, h(11, 'Klinge', 'wild')?.n, h(17, 'Klinge', 'wild')?.n, !!h(3, 'Greifer', 'horror'), !!h(3, 'Greifer', 'wild')];
    return r.join() === '1,2,3,true,false' || [r, n(3)];
  });
  await t('Mimik: Gestohlener Augenblick gibt ab 10 Vorteil auf den nächsten Angriff, auch über den Zugwechsel', () => {
    const h = tisch({ cls: 'hxform', level: 10, sub: 'mimic', weapons: [{ w: 'longsword' }] }, { str: 16 });
    S.combat.turn = 'n:a';
    act(h, 'hx_use_hxf_face');
    const m = h.play.fx.hxFace;
    S.combat.turn = 'p:' + UID;
    turnReset(h);
    angriff(h);
    return (m === 'n:a' && !h.play.fx.hxFace) || [m, h.play.fx];
  });
  await t('Gedankenformer: Ablenkung geht nach dem Treffer ohne Rückfrage an die SL', () => {
    const h = tisch({ cls: 'hxmind', level: 5, sub: 'dominion' }, { int: 16 });
    mit(0.6, () => act(h, 'hx_mind'));
    if (!S.sa) return ['kein Angriff', pTxt()];
    renderSaResult(S.sa);
    document.querySelector('#hxMindHit').value = 'distract';
    const vor = asked.length;
    mit(0.6, () => saHit());
    const q = nq().find((x) => x.sv?.ab === 'WEI');
    return (q && q.sv.dc === 14 && q.c.d === 'next' && asked.length === vor) || [q, asked.slice(vor), pTxt()];
  });
  await t('Fadenlenker: Gespannter Faden einmal je Aktion vom Träger aus', () => {
    const h = tisch({ cls: 'hxthread', level: 5 }, { int: 16 });
    mit(0.6, () => act(h, 'hx_thread'));
    if (!S.sa) return ['kein Angriff', pTxt()];
    Object.assign(S.sa, { origin: 'carrier' });
    renderSaResult(S.sa);
    mit(0.6, () => saHit());
    return S.log.some((x) => /Gespannter Faden/.test(JSON.stringify(x))) || S.log.slice(0, 2);
  });
  await t('Seuchenträger: Befall ist beim ersten Treffer vorgewählt, ab 11 ticken zwei Würfel', () => {
    const h = tisch({ cls: 'hxblight', level: 11, weapons: [{ w: 'longsword' }] }, { str: 16, con: 16 });
    const d = angriff(h);
    return (d.hxBlight === true && hxBlightN(8) === 2 && hxBlightN(6) === 1) || [d.hxBlight];
  });
  await t('Blutweber: Aderbann setzt Konzentration und geht an die SL; Blutpreis auch bei nie verletzten Helden', () => {
    const h = tisch({ cls: 'bw', level: 9, sub: 'vein' }, { con: 16 });
    act(h, 'bwbann');
    if (!nq().length) drueck('scRes', 'sl');
    const a = h.play.conc?.id === 'bwbann' && nq()[0]?.c.l.includes('restrained');
    const g = mk({ cls: 'bw', level: 5 }, { con: 16 });
    g.play.hp = null;
    g.play.res.blood = 1;
    act(g, 'bwprice');
    return (a && g.play.hp > 0 && g.play.hp < derive(g, S.hb).hpMax) || [h.play.conc, nq(), g.play.hp, S.log[0]];
  });
  await t('Schlachtblut 18: Unsterbliches Blut fängt den Fall auf 0 TP einmal auf', () => {
    const h = mk({ cls: 'bw', level: 18, sub: 'battle' }, { con: 16 });
    const max = derive(h, S.hb).hpMax;
    hpChange(h, 'dmg', max);
    const a = h.play.hp;
    hpChange(h, 'dmg', a);
    return (a === Math.floor(max / 2) && h.play.hp === 0) || [a, max, h.play.hp];
  });

  /* ---------- PO 27.12.: Formwandler, Fadenlenker und Vollstrecker auf A, Befunde des Klassenaudits ---------- */
  await p.evaluate(() => {
    window.spieler = (o, base, tgt = 'n:a') => {
      const h = mk(o, base);
      fight();
      h.play.localFight = false;
      turnReset(h);
      S.tgt = tgt;
      return h;
    };
    window.kon = { con: 16 };
    window.nqs = () => S.log.filter((x) => x.nq).map((x) => [x.label, x.nq.a, x.nq.sv && x.nq.sv.ab, x.nq.c && x.nq.c.l]);
    window.opts = (h) => turnOpts(derive(h, S.hb)).map((o) => o.id.replace(/^f:/, ''));
    window.traeger = (h) => ((h.play.hxThread = true), h);
    /* Spieler schickt ab, was gerade offen ist (Zustand oder Schaden mit Rettungswurf) */
    window.weiter = () => {
      if (S.sv?.slArea) {
        document.querySelectorAll('#prompt input[id^="svArea"]').forEach((e) => (e.checked = true));
        XA.svRes(null, 'areaSl');
      } else if (S.sv) XA.svRes(null, 'sl');
    };
    /* ich bin die SL, «sp» spielt mit */
    window.slSeite = () => {
      const h = mk({ cls: 'fig', level: 5 });
      fight('n:a');
      S.meta = { dm: UID, mercy: {} };
      S.table = { sp: { char: 'Spieler', uid: 'sp', hp: 30, hpMax: 30, init: { cid: 'k1', v: 9 } } };
      S.dmgQ = [];
      S.dmgLock = 0;
      return h;
    };
    window.anfrage = (o) => {
      S.dmgQ = [{ id: 'a', f: 'k1', by: 'Spieler', src: 'p:sp', t: Date.now(), k: 'sp:' + Math.random(), ty: '', atk: null, ...o }];
      orbPrompt('');
      dmgReqShow();
    };
  });
  await t('Formwandler: ab 1 eine, ab 7 zwei Anpassungen; Flügel ab 9; ab 13 Wechsel ohne Aktion', () => {
    const o = (l) => turnOpts(derive(mk({ cls: 'hxform', level: l }), S.hb)).filter((x) => /^f:hx_form_\d/.test(x.id));
    const r = [1, 7, 9, 13].map((l) => [o(l).length, o(l)[0].cost, o(l).some((x) => /Flügel/.test(x.n))]);
    return (
      JSON.stringify(r) ===
        JSON.stringify([
          [4, 'b', false],
          [6, 'b', false],
          [10, 'b', true],
          [10, 'f', true]
        ]) || r
    );
  });
  await t('Formwandler: Auswahl der Bonusaktion zeigt ab 7 einen Knopf, Ankreuzen wandelt', () => {
    const h = mk({ cls: 'hxform', level: 9 });
    openTurnPicker('b');
    const k = [...document.querySelectorAll('#modal .tgo[data-arg^="f:hx_form"]')].map((e) => e.dataset.arg);
    XA.tUse(null, 'f:hx_form_pick', null, h);
    document.getElementById('hxFm0').checked = true;
    XA.hxFormGo(null, 'ok');
    const eins = !h.play.hxForms;
    document.getElementById('hxFm4').checked = true;
    XA.hxFormGo(null, 'ok');
    return (
      (JSON.stringify(k) === '["f:hx_form_pick"]' && eins && h.play.hxForms.join() === 'Klinge,Flügel' && turnSt(h).b === 1) ||
      [k, eins, h.play.hxForms, turnSt(h).b]
    );
  });
  /* ---------- PO 27.12.: Blutweber, Maschinist und Gedankenformer auf A, Schlupflöcher ---------- */
  await t('Blutweber: Blutladungen 3/4/5/6, Kriegsblut ab 10 drei Würfel, Straffer Faden nur Aderkunde ab 10', () => {
    const l = (n) => derive(mk({ cls: 'bw', level: n }), S.hb).res.find((x) => x.k === 'blood').max,
      k = (level, sub, id) => xd({ cls: 'bw', level, sub }, id)?.n;
    const r = [l(1), l(5), l(11), l(17), k(9, 'battle', 'bwkrieg'), k(10, 'battle', 'bwkrieg'), k(9, 'vein', 'bwfaden'), k(10, 'vein', 'bwfaden'), k(10, 'life', 'bwfaden')];
    const h = mk({ cls: 'bw', level: 10, sub: 'vein' });
    r.push(saFadenDie(h, { sid: 'blood-lance' }).die);
    return r.join() === '3,4,5,6,2,3,1,2,1,2W8' || r;
  });
  await t('Blutrausch: ab 6 halbe, ab 10 volle temporäre TP des Blutpreises, vorher keine', () => {
    const w = (level) => {
      const h = spieler({ cls: 'bw', level, sub: 'battle' }, kon);
      h.play.res.blood = 1;
      act(h, 'bwprice');
      return h.play.temp || 0;
    };
    const r = [w(5), w(6), w(10)];
    return r.join() === '0,4,12' || r;
  });
  await t('Blutstillung: freie Ladungen heilen voll, mit Blutpreis bezahlte höchstens die geopferten TP, nach der Rast wieder voll', () => {
    const h = mk({ cls: 'bw', level: 3, sub: 'life' }, { con: 18 });
    h.play.localFight = false;
    const heil = () => {
      act(h, 'bwheal');
      const n = S.healPend?.amount;
      S.healPend = null;
      orbPrompt('');
      return n;
    };
    const preis = () => {
      act(h, 'bwprice');
      h.play.hp = derive(h, S.hb).hpMax;
    };
    const r = [];
    mit(0.99, () => {
      r.push(heil(), heil(), heil());
      preis();
      r.push(heil());
      preis();
      r.push(heil());
      doRest(h, 'short', true, true);
      r.push(heil());
    });
    return r.join() === '20,20,20,5,5,20' || r;
  });
  await t('Blutstillung: eine für anderes bezahlte Ladung deckelt eine freie Heilung nicht', () => {
    const h = mk({ cls: 'bw', level: 3, sub: 'life' }, { con: 18 });
    h.play.localFight = false;
    act(h, 'bwfaden');
    orbPrompt('');
    act(h, 'bwprice');
    h.play.hp = derive(h, S.hb).hpMax;
    S.healPend = S.tgtAsk = null;
    let n;
    mit(0.99, () => {
      act(h, 'bwheal');
      n = S.healPend?.amount;
    });
    return n === 20 || [n, h.play.bwPay, h.play.res];
  });
  await t('Maschinist: Kampfstil ab 2, Überladene Geschosse 1/2/3W6, Falle nennt die Obergrenze', () => {
    const s = (l) => derive(mk({ cls: 'ma', level: l }), S.hb).styleN,
      o = (l) => xd({ cls: 'ma', level: l }, 'maover')?.n;
    const h = tisch({ cls: 'ma', level: 5, sub: 'field' }, { int: 16 }),
      f = opt(h, 'ma_trap').sub;
    const r = [s(1), s(2), o(4), o(5), o(11), o(17), /höchstens 3 gelegt/.test(typeof f === 'function' ? f(derive(h, S.hb)) : f)];
    return r.join() === '0,1,,1,2,3,true' || r;
  });
  await t('Gedankenformer: Nachhall ab 5 mit INT-Mod', () => {
    const w = (level) => {
      const h = mk({ cls: 'hxmind', level }, { int: 16 });
      act(h, 'hx_mind');
      S.sa = null;
      orbPrompt('');
      act(h, 'hx_echo');
      return S.sa?.expr;
    };
    const r = [w(4), w(5)];
    return r.join() === '1W10,1W10+3' || r;
  });
  await t('Fernkraft ab 10: Telekinetischer Stoss 12 m und liegend, geht so an die SL; andere Schulen 6 m', () => {
    const w = (level, sub) => {
      const h = spieler({ cls: 'hxmind', level, sub }, { int: 16 });
      const o = { sid: 'hx_mind', phase: 'result', tgt: 'n:a' };
      const x = hxMindHitChoices(h, o).find((y) => y.id === 'tele');
      if (!x) return 'fehlt';
      S.log = [];
      hxMindSend(h, o, [x]);
      const q = S.log.find((y) => y.nq)?.nq;
      return [/12 m/.test(x.text), !!q?.c?.l?.includes('prone')].join('/');
    };
    const r = [w(9, 'kinetic'), w(10, 'kinetic'), w(10, 'dominion')];
    return r.join() === 'false/false,true/true,false/false' || r;
  });
  await t('Übertragung gibt nur die Restdauer weiter, ein längerer Befall des Ziels bleibt', () => {
    const w = (von, zu) => {
      const h = spieler({ cls: 'hxblight', level: 5 }, kon),
        bef = (id, tgt, left) => ({ id, name: 'Befall (W6)', src: 'p:' + UID, tgt, left, at: 'start', spell: 'hxblight-w6', t: 1 });
      S.combat.effects = [bef('e1', 'n:a', von)].concat(zu ? [bef('e2', 'n:b', zu)] : []);
      const c = derive(h, S.hb);
      hxBlightSpreadRun(h, c, hxBlightSpreadPlan(h, c, 'n:a', ['n:b'], false));
      return S.combat.effects.find((e) => e.tgt === 'n:b')?.left;
    };
    const r = [w(2), w(1), w(1, 2)];
    return r.join() === '2,1,2' || r;
  });
  /* ---------- PO 27.12.: sechs neue Reaktionen ---------- */
  await t('Neue Reaktionen: ab Stufe 3 da, vorher nicht, und jede kostet die Reaktion', () => {
    const r = [['rk', 'rk_flare'], ['bw', 'bw_tug'], ['fk', 'fk_eye'], ['ma', 'ma_recoil'], ['hxexec', 'hx_chase'], ['hxblight', 'hx_contact']].map(([cls, id]) => {
      const w = (level) => {
        const h = spieler({ cls, level, ...(cls === 'rk' ? { runes: ['schutz', 'glut'], opts: ['schutz', 'glut'] } : {}) }, { con: 16, int: 16, cha: 16 });
        if (cls === 'rk') h.play.runeActive = ['glut'];
        S.combat.turn = 'n:a';
        if (!opt(h, id)) return 'fehlt';
        act(h, id);
        return turnSt(h).r;
      };
      return [id, w(2), w(3)].join(':');
    });
    return r.every((x) => /:fehlt:1$/.test(x)) || r;
  });
  await t('Böser Blick: ÜB-mal pro langer Rast, danach gesperrt; die lange Rast füllt auf, die kurze nicht', () => {
    const h = spieler({ cls: 'fk', level: 5 }, { cha: 16 });
    const max = derive(h, S.hb).res.find((x) => x.k === 'fkeye')?.max;
    const nutze = () => {
      turnReset(h);
      act(h, 'fk_eye');
      return [turnSt(h).r, +h.play.res.fkeye || 0].join('/');
    };
    const r = [max, nutze(), nutze(), nutze(), nutze()];
    S.combat = null;
    doRest(h, 'short');
    r.push(+h.play.res.fkeye || 0);
    doRest(h, 'long');
    r.push(+h.play.res.fkeye || 0);
    return r.join() === '3,1/1,1/2,1/3,0/3,3,0' || r;
  });
  await t('Ansteckende Nähe und Rückstossladung gehen ohne Fenster an die SL, gegen den Gegner am Zug', () => {
    const w = (o, base, id) => {
      const h = spieler(o, base, 'n:b');
      S.combat.turn = 'n:a';
      act(h, id);
      const q = S.log.find((x) => x.nq);
      return [q?.label, q?.nq.id, q?.nq.sv.ab, q?.nq.sv.dc, !!S.sc, +h.play.res.cells || 0];
    };
    const r = [w({ cls: 'hxblight', level: 5 }, { con: 16 }, 'hx_contact'), w({ cls: 'ma', level: 5 }, { int: 16 }, 'ma_recoil')];
    return JSON.stringify(r) === '[["Ansteckende Nähe (Befall W6)","a","KON",14,false,0],["Rückstossladung","a","STÄ",14,false,1]]' || r;
  });
  await t('SL: misslungener KON-Wurf gegen Ansteckende Nähe setzt echten Befall, geschafft nichts', () => {
    const w = (a) => {
      slSeite();
      S.combat.effects = [];
      condReqGo({ id: 'a', f: 'k1', a: 0, ty: '', by: 'Sp', src: 'p:sp', t: 1, label: 'Ansteckende Nähe (Befall W8)', sv: { ab: 'KON', dc: 14 }, c: { l: [], x: 'befallen', k: '', e: '', s: '', d: '' } }, a);
      return S.combat.effects.map((e) => [e.name, e.spell, e.src, e.tgt, e.left].join());
    };
    const tisch = S.table;
    const r = [w('cfail'), w('cok')];
    S.table = tisch;
    return JSON.stringify(r) === '[["Befall (W8),hxblight-w8,p:sp,n:a,2"],[]]' || r;
  });
  await t('Ansteckende Nähe: am Befall-Limit gesperrt und ohne Verbrauch, ein schon befallener Angreifer bleibt möglich', () => {
    const w = (tgts) => {
      const h = spieler({ cls: 'hxblight', level: 3 }, { con: 16 });
      S.combat.npcs.push({ id: 'c', name: 'Goblin c', v: 5, hp: 50, hpMax: 50, ac: 12, cond: [] });
      S.combat.turn = 'n:a';
      S.combat.effects = tgts.map((x, i) => ({ id: 'e' + i, name: 'Befall (W4)', src: 'p:' + UID, tgt: 'n:' + x, left: 2, at: 'start', spell: 'hxblight-w4', t: 1 }));
      act(h, 'hx_contact');
      return !!turnSt(h).r;
    };
    const r = [hxBlightLimit(3), w(['b', 'c']), w(['a', 'b']), w(['b'])];
    return r.join() === '2,false,true,true' || r;
  });
  await t('Aufflammende Rune: 1 Runenwürfel Energie an den Angreifer, die Rune bleibt unverbraucht; ohne aktive Rune fehlt sie', () => {
    const w = (runeActive) => {
      const h = spieler({ cls: 'rk', level: 5, runes: ['schutz', 'glut'], opts: ['schutz', 'glut'] }, { int: 16 }, 'n:b');
      h.play.runeActive = runeActive;
      S.combat.turn = 'n:a';
      if (!opt(h, 'rk_flare')) return 'fehlt';
      mit(0.99, () => act(h, 'rk_flare'));
      const q = S.log.find((x) => x.nq);
      return [q?.label, q?.nq.id, q?.nq.a, q?.nq.ty, +h.play.res.rune || 0].join();
    };
    const r = [w(['glut']), w([])];
    return JSON.stringify(r) === '["Aufflammende Rune,a,8,Energie,0","fehlt"]' || r;
  });
  /* ---------- Grossaudit 27.12.: Text und Knopf ---------- */
  await t('Fluchmarke ohne gewähltes Ziel fragt, wen sie trifft, und wählt den Würfel danach vor', () => {
    const h = spieler({ cls: 'fk', level: 5 }, { cha: 16 }, '');
    act(h, 'fkmark');
    const frage = !!S.tgtAsk;
    [...document.querySelectorAll('#prompt [data-act="tgtAsk"]')].find((b) => /Goblin b/.test(b.textContent))?.click();
    return (frage && hxMarked(h, 'fk', 'n:b')) || [frage, h.play.hxMk];
  });
  await t('Schwäche lesen: das erfragte Ziel ist danach auch das gewählte Ziel', () => {
    const h = spieler({ cls: 'hxexec', level: 5 }, { str: 16 }, '');
    act(h, 'hx_read');
    [...document.querySelectorAll('#prompt [data-act="tgtAsk"]')].find((b) => /Goblin b/.test(b.textContent))?.click();
    return (S.tgt === 'n:b' && hxHits(h, 'n:b') === 1) || [S.tgt, h.play.hxHits];
  });
  await t('Nachsetzen nach einem kritischen Treffer: fragt nach einer anderen Kreatur', () => {
    const h = spieler({ cls: 'hxexec', level: 5, sub: 'reaper', weapons: [{ w: 'longsword' }] }, { str: 16 });
    turnSt(h).hxLast = 'n:a';
    act(h, 'hx_reap');
    const ziele = [...document.querySelectorAll('#prompt [data-act="tgtAsk"]')].map((b) => b.textContent);
    return (!!S.tgtAsk && ziele.some((x) => /Goblin b/.test(x)) && !ziele.some((x) => /Goblin a/.test(x))) || ziele;
  });
  await t('Zieloptik: der nächste Fernkampfangriff hat Vorteil, ein Nahkampfangriff nicht, danach verbraucht', () => {
    const h = spieler({ cls: 'ma', level: 5, opts: ['optik'], modules: ['optik'] }, { int: 16 });
    turnSt(h).maOptik = true;
    const w = (kind) => rollState(kind, h).adv.includes('Zieloptik');
    const vor = [w('attack:int:ranged'), w('attack:dex'), w('attack:str:melee')];
    d20(5, 'Schuss', { kind: 'attack:dex' });
    return [...vor, w('attack:dex')].join() === 'true,true,false,false' || [vor, w('attack:dex'), turnSt(h).maOptik];
  });
  await t('Fluch der Schwäche: die App zieht den Fluchwürfel vom Schaden des Gegners ab', () => {
    const w = (fluch) => {
      slSeite();
      S.combat.effects = fluch ? [{ id: 'w', name: 'Fluch der Schwäche: −1W8 auf seine Schadenswürfe', src: 'p:sp', tgt: 'n:a', left: 1, at: 'start', t: 1 }] : [];
      S.npcA = { name: 'Goblin a', nid: 'a', nat: 15, total: 20, dmg: '1W1+17', dtype: 'Hieb', tgt: 'u:sp', fightId: 'k1' };
      mit(0.99, () => XA.npcHit());
      return S.combat.hits?.at(-1)?.amount;
    };
    const tisch = S.table;
    const r = [w(false), w(true)];
    S.table = tisch;
    return r.join() === '18,10' || r;
  });
  await t('Bannrichter 11: ein Fluch gibt nie einen zusätzlichen Doppelfluch-Würfel', () => {
    const w = (sub, marke) => {
      const h = spieler({ cls: 'fk', level: 11, sub, opts: ['stolpern'] }, { cha: 16 });
      if (marke) onceMark(h, 'xd_fkmark');
      optUse(h, 'curses', 'stolpern');
      return S.log.some((x) => /^Doppelfluch/.test(x.label));
    };
    const r = [w('judge', false), w('judge', true), w('shadow', false)];
    return r.join() === 'false,false,true' || r;
  });
  await t('Schwarzdornen: Widerhaken steht beim Gegner, Dornenkette trifft mehrere Kreaturen', () => {
    const h = spieler({ cls: 'fk', level: 11, sub: 'dornen', opts: ['stolpern'] }, { cha: 16 });
    optUse(h, 'curses', 'stolpern');
    orbPrompt('');
    S.applyPend = null;
    const haken = S.combat.effects.some((e) => /^Widerhaken/.test(e.name) && e.tgt === 'n:a');
    act(h, 'fk_chain');
    const wahl = (n) => [...document.querySelectorAll('#prompt [data-act="tgtAsk"]')].find((b) => b.textContent.includes(n))?.click();
    wahl('Goblin a');
    const doppelt = [...document.querySelectorAll('#prompt [data-act="tgtAsk"]')].some((b) => /Goblin a/.test(b.textContent));
    wahl('Goblin b');
    const q = S.log.filter((x) => x.nq && x.label === 'Dornenkette').map((x) => x.nq.id);
    return (haken && !doppelt && q.sort().join() === 'a,b') || [haken, doppelt, q, S.combat.effects.map((e) => e.name)];
  });
  await t('Hunger der Klinge: Treffer am markierten Ziel gibt CHA-Mod temporäre TP, einmal pro Zug und erst ab 6', () => {
    const w = (level, marke) => {
      const h = spieler({ cls: 'fk', level, sub: 'blade', weapons: [{ w: 'longsword' }] }, { cha: 16 });
      if (marke) h.play.hxMk = { f: 'k1', fk: 'n:a' };
      treffer(h);
      return +h.play.temp || 0;
    };
    const r = [w(6, true), w(6, false), w(5, true)];
    return r.join() === '3,0,0' || r;
  });
  await t('Meisterklinge 18: ein kritischer Treffer löst zusätzlich einen Fluch aus, die Marke wirkt trotzdem', () => {
    const w = (crit) => {
      const h = spieler({ cls: 'fk', level: 18, sub: 'blade', opts: ['stolpern'], weapons: [{ w: 'longsword' }] }, { cha: 16 });
      h.play.hxMk = { f: 'k1', fk: 'n:a' };
      onceMark(h, 'fkcurse');
      angriff(h);
      S.dp.crit = crit;
      const ok = optUse(h, 'curses', 'stolpern') !== false;
      const r = [ok, S.dp.xd.includes('fkmark'), /Stolpern/.test(S.dp.curse || '')];
      S.dp = null;
      orbPrompt('');
      return r.join('/');
    };
    const r = [w(true), w(false)];
    return r.join() === 'true/true/true,false/true/false' || r;
  });
  await t('Schutzschwarm fragt, wen er schützt, und schickt die Minderung an den Mitspieler', () => {
    const h = spieler({ cls: 'ma', level: 6, sub: 'schwarm' }, { int: 16 });
    const tisch = S.table;
    S.table = { sp: { char: 'Mira', hp: 10, hpMax: 20 }, [UID]: { char: h.name } };
    act(h, 'xschutzschwarm');
    const da = !!S.hxShieldPend;
    XA.hxShieldGo(null, '0');
    S.table = tisch;
    return (da && S.log.some((x) => x.to === 'sp' && /^Abfangen für Mira · \d+ verhindert/.test(x.detail || ''))) || [da, S.log.slice(0, 2)];
  });
  await t('Gegenschlag bei offener Schadensfrage: die Frage kommt zurück, der Treffer geht nicht verloren', async () => {
    const w = async (o, base, id) => {
      const h = spieler(o, base);
      S.combat.turn = 'n:a';
      S.hitQ = [];
      hitPrompt({ cid: h.id, amount: 7, by: 'Goblin a', atk: 18, total: 18, hid: id });
      const offen = !!S.hitPend;
      act(h, id);
      for (let i = 0; i < 40 && !(S.hitPend && S.hitPend.amount === 7 && promptOpen()); i++) await new Promise((r) => setTimeout(r, 50));
      const wieder = S.hitPend?.amount === 7 && /7/.test(document.getElementById('prompt').textContent);
      const einmal = !(S.hitQ || []).length;
      S.hitPend = null;
      S.hitQ = [];
      orbPrompt('');
      return [offen, S.log.some((x) => x.nq), wieder, einmal].join('/');
    };
    const r = [
      await w({ cls: 'rk', level: 5, opts: ['schutz'] }, { int: 16 }, 'rk_flare'),
      await w({ cls: 'hxguard', level: 5, sp: 'hxgolem' }, { con: 16 }, 'nix')
    ];
    return (r[0] === 'true/true/true/true' && r[1] === 'true/false/true/true') || r;
  });
  await t('Waffenrune bei offenem Trefferfenster: der Treffer bleibt, die Rune wirkt nach dem Schaden', () => {
    const w = (k) => {
      const h = spieler({ cls: 'rk', level: 5, opts: [k], weapons: [{ w: 'longsword' }] }, { str: 16, int: 16 });
      h.play.runeActive = [k];
      angriff(h);
      const vor = !!S.dp;
      optUse(h, 'runes', k);
      const da = !!S.dp;
      mit(0.5, () => dmgRoll(h));
      const sg = !!(S.sc || S.sv);
      weiter();
      if (S.sc) condToSl(S.sc, ['n:a']);
      const q = S.log.filter((x) => x.nq).length;
      S.applyPend = S.dp = S.sc = S.sv = S.tgtAsk = null;
      orbPrompt('');
      return [k, vor, da, sg, q].join('/');
    };
    const r = [w('bann'), w('donner')];
    return r.join() === 'bann/true/true/true/2,donner/true/true/true/3' || r;
  });
  await t('Runenmeister: die geschenkte Rune der Tradition ist von Anfang an aktiv', () => {
    const o = (runeActive) => {
      const h = mk({ cls: 'rk', level: 5, sub: 'war', opts: ['schutz', 'frost', 'leben'] }, { int: 16 });
      if (runeActive) h.play.runeActive = runeActive;
      return derive(h, S.hb).optSets.find((x) => x.key === 'runes').active.join();
    };
    return (o() === 'glut,schutz' && o(['frost']) === 'frost') || [o(), o(['frost'])];
  });
  await t('Roter Faden ohne gewähltes Ziel: die erfragte Kreatur ist danach das gewählte Ziel', () => {
    const h = spieler({ cls: 'bw', level: 5 }, { con: 16 }, '');
    act(h, 'bwfaden');
    const frage = !!S.tgtAsk;
    [...document.querySelectorAll('#prompt [data-act="tgtAsk"]')].find((b) => /Goblin b/.test(b.textContent))?.click();
    return (frage && S.tgt === 'n:b' && hxMarked(h, 'bw', 'n:b')) || [frage, S.tgt, opts(h)];
  });
  await t('Blutbann fragt mit SL nicht nach und schickt ihr den KON-Rettungswurf', () => {
    const h = spieler({ cls: 'bw', level: 15 }, { con: 16 });
    S.combat.turn = 'n:a';
    let gefragt = 0;
    const alt = window.confirm;
    window.confirm = () => (gefragt++, true);
    act(h, 'bwspell');
    window.confirm = alt;
    if (S.sc) condToSl(S.sc, ['n:a']);
    const q = nqs()[0];
    return (!gefragt && q?.[0] === 'Blutbann' && q[2] === 'KON') || [gefragt, q];
  });
  await t('Zweiter Herzschlag: hebt den Mitspieler auf die Hälfte seines Maximums, einmal je langer Rast', () => {
    const h = spieler({ cls: 'bw', level: 18, sub: 'life' }, { con: 16 });
    const tisch = S.table;
    S.table = { sp: { char: 'Mira', hp: 0, hpMax: 41 }, [UID]: { char: h.name } };
    act(h, 'bw_heart2');
    const da = !!S.healPend;
    XA.healGo(document.querySelector('#prompt [data-arg="u:sp"]'), 'u:sp');
    S.table = tisch;
    const e = S.log.find((x) => /Zweiter Herzschlag/.test(x.label));
    return (da && e?.total === 20 && e.to === 'sp' && h.play.res.bwherz2 === 1 && !opts(mk({ cls: 'bw', level: 17, sub: 'life' })).includes('bw_heart2')) || [da, e, h.play.res];
  });
  await t('Gedankenimpuls und Fadenschlag stehen auf dem Bogen unter Angriffe und im Aktionsfenster zuoberst', () => {
    const w = (cls, id) => {
      const h = spieler({ cls, level: 5, weapons: [{ w: 'dagger' }] }, { int: 16 });
      S.view = 'sheet';
      render();
      const knopf = !!document.querySelector('.atks [data-act="tUse"][data-arg="f:' + id + '"]');
      openTurnPicker('a');
      const erst = document.querySelector('#modal .trow [data-act="tUse"]')?.dataset.arg;
      S.modal = null;
      document.getElementById('modal').hidden = true;
      return [h.cls, knopf, erst].join('/');
    };
    const r = [w('hxmind', 'hx_mind'), w('hxthread', 'hx_thread'), w('fig', 'hx_mind')];
    /* Lean 27.12.: beim Kämpfer steht die Waffe (atk:1) vor dem waffenlosen Schlag (atk:0), wie auf dem Bogen */
    return r.join() === 'hxmind/true/f:hx_mind,hxthread/true/f:hx_thread,fig/false/atk:1' || r;
  });
  await t('Wirkung nach einem Treffer: die SL bekommt zuerst den Schaden, dann den Rettungswurf', () => {
    const w = (cls, sel, wert) => {
      const h = spieler({ cls, level: 7 }, { int: 16 });
      h.play.hxThread = true;
      mit(0.7, () => act(h, cls === 'hxmind' ? 'hx_mind' : 'hx_thread'));
      if (S.sa?.phase === 'next') mit(0.7, () => saStartNext(S.sa));
      if (S.sa?.phase === 'origin') mit(0.7, () => document.querySelector('#prompt [data-act="saOrigin"][data-arg="self"]').click());
      renderSaResult(S.sa);
      const e = document.getElementById(sel);
      if (!e) return 'ohne Auswahl ' + S.sa?.phase + document.getElementById('prompt').textContent.slice(0, 90);
      e.value = wert;
      mit(0.7, () => saHit());
      const q = nqs().reverse();
      S.sa = null;
      orbPrompt('');
      return q.map((x) => (x[1] > 0 ? 'Schaden' : x[2])).join('>');
    };
    const r = [w('hxmind', 'hxMindHit', 'push'), w('hxthread', 'saNet', 'hold')];
    return r.join() === 'Schaden>STÄ,Schaden>STÄ' || r;
  });
  await t('Fadenschlag mit Träger: der nächste Schlag fragt gleich nach dem Ursprung', () => {
    const h = traeger(spieler({ cls: 'hxthread', level: 11, sub: 'marionette' }, { int: 16 }));
    mit(0.7, () => act(h, 'hx_thread'));
    if (S.sa?.phase === 'next') saStartNext(S.sa);
    mit(0.7, () => document.querySelector('#prompt [data-act="saOrigin"][data-arg="carrier"]').click());
    renderSaResult(S.sa);
    const vor = !!document.getElementById('saFaden')?.checked;
    mit(0.7, () => saHit());
    const r = [vor, S.sa?.k, S.sa?.phase];
    S.sa = null;
    orbPrompt('');
    return r.join() === 'true,2,origin' || r;
  });
  await t('Sicherer Faden fragt mit SL am Tisch nicht nach', () => {
    const h = traeger(spieler({ cls: 'hxthread', level: 6, sub: 'threads' }, { int: 16 }));
    let n = 0;
    const alt = window.confirm;
    window.confirm = () => (n++, true);
    act(h, 'hx_safe_thread');
    window.confirm = alt;
    return (n === 0 && turnSt(h).b > 0) || [n, turnSt(h).b];
  });
  await t('Waffenrune vorgemerkt und verfehlt: die Rune bleibt unverbraucht', () => {
    const h = spieler({ cls: 'rk', level: 5, opts: ['bann'], weapons: [{ w: 'longsword' }] }, { str: 16, int: 16 });
    h.play.runeActive = ['bann'];
    angriff(h);
    optUse(h, 'runes', 'bann');
    const weg = h.play.runeUse?.bann;
    document.querySelector('#prompt [data-act="dpMiss"]')?.click();
    return (weg === 1 && !h.play.runeUse.bann && !S.dp) || [weg, h.play.runeUse, !!S.dp];
  });
  await t('Abfangen am Tisch: ein Tipp auf den Mitspieler, sein Treffer ist bekannt, du trägst die Hälfte', () => {
    const w = (treffer) => {
      const h = spieler({ cls: 'hxguard', level: 5, sub: 'bastion' }, { con: 16 });
      const tisch = S.table,
        hp = h.play.hp;
      S.combat.turn = 'n:a';
      S.combat.hits = treffer ? [{ to: 'sp', amount: treffer, t: Date.now(), by: 'Goblin a' }] : [];
      S.table = { sp: { char: 'Mira', hp: 10, hpMax: 20 }, [UID]: { char: h.name } };
      asked.length = 0;
      act(h, 'hx_intercept');
      const b = document.querySelector('#prompt [data-act="hxGuardGo"][data-arg="p0"]'),
        txt = b?.textContent || '',
        feld = !!document.getElementById('hxGuardN');
      mit(0.99, () => XA.hxGuardGo(b, 'p0'));
      S.table = tisch;
      const e = S.log.find((x) => x.label === 'Abfangen');
      return [asked.length, feld, / 4 Schaden/.test(txt), e?.total, e?.to, hp - h.play.hp].join('/');
    };
    /* 1W6 (6) + KON 3 + ÜB 3 = 12 */
    const r = [w(4), w(0)];
    return r.join() === '0/false/true/4/sp/2,0/false/false/12/sp/6' || r;
  });
  await t('Sofortschaden und Übertragung finden den einzigen befallenen Gegner selbst', () => {
    const w = (tgts) => {
      const h = spieler({ cls: 'hxblight', level: 5 }, { con: 16 }, 'n:b');
      S.combat.effects = tgts.map((x, i) => ({ id: 'e' + i, name: 'Befall (W8)', src: 'p:' + UID, tgt: x, left: 2, at: 'start', spell: 'hxblight-w8', t: 1 }));
      act(h, 'hx_blight_burst');
      return [S.tgt, turnSt(h).b].join('/');
    };
    const r = [w(['n:a']), w([])];
    return r.join() === 'n:a/1,n:b/0' || r;
  });
  await t('Wandelgestalt wechseln: eine weitere Wahl löst die älteste ab', () => {
    const h = spieler({ cls: 'hxform', level: 11 }, { con: 16 });
    h.play.hxForms = ['Klinge', 'Panzer'];
    hxFormPick(h);
    const b = (n) => document.getElementById('hxFm' + HX_FORMS.indexOf(n));
    b('Greifer').click();
    const r = HX_FORMS.filter((n) => b(n)?.checked).join();
    orbPrompt('');
    return r === 'Panzer,Greifer' || r;
  });
  await t('Kostenlose Treffer-Effekte sind am Tisch vorgewählt, «Keiner» bleibt gewählt, Schwung nie', () => {
    const w = (cls, sub, level, vor) => {
      const h = spieler({ cls, sub, level, weapons: [{ w: 'longsword' }] }, { str: 16, con: 16 });
      vor?.(h);
      angriff(h);
      const e = document.getElementById('hxJudgment'),
        erst = e?.value;
      if (e) {
        e.value = '';
        S.dp.hxJudgment = '';
        renderDmgPrompt();
      }
      const danach = document.getElementById('hxJudgment')?.value;
      S.dp = null;
      orbPrompt('');
      return [erst, danach].join('/');
    };
    const treffer1 = (h) => (h.play.hxHits = { f: 'k1', t: { 'n:a': 1 } });
    const r = [
      w('hxexec', 'tormentor', 5, treffer1),
      w('hxexec', 'reaper', 10, treffer1),
      w('hxform', 'horror', 5, (h) => (h.play.hxForms = ['Greifer']))
    ];
    return r.join() === 'pressure/,/,form_pull/' || r;
  });
  await t('Scharfrichter 14: natürliche 19 gegen ein schon getroffenes Ziel ist kritisch vorgewählt', () => {
    const w = (hits) => {
      const h = spieler({ cls: 'hxexec', level: 14, sub: 'headsman', weapons: [{ w: 'longsword' }] }, { str: 16 });
      if (hits) h.play.hxHits = { f: 'k1', t: { 'n:a': hits } };
      S.dp = null;
      mit(0.92, () => weaponAttack(h, derive(h, S.hb).attacks.findIndex((a) => a.idx === 0)));
      if (S.dp && S.dp.ui === undefined) renderDmgPrompt();
      const r = [S.dp?.nat, !!S.dp?.crit].join('/');
      S.dp = null;
      orbPrompt('');
      return r;
    };
    const r = [w(1), w(0)];
    return r.join() === '19/true,19/false' || r;
  });
  await t('Rückfrage: «Nein» führt nichts aus, auch wenn sich der Held inzwischen geändert hat', () => {
    const wechsel = (dazwischen) => {
      const m = mk({ cls: 'ran', level: 5 });
      const h = mk({ cls: 'cle', level: 6, sub: 'life', cantrips: ['light'] });
      S.chars[m.id] = m;
      h.play.hp = derive(h, S.hb).hpMax;
      S.view = 'build';
      S.step = 0;
      const cf = window.confirm;
      window.confirm = ynConfirm;
      try {
        render();
        document.querySelector('#view [data-act="setCls"][data-arg="wiz"]').click();
        const da = !document.getElementById('ynDlg').hidden;
        dazwischen(h, m);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return [da, h.cls, h.play.hp <= derive(h, S.hb).hpMax];
      } finally {
        window.confirm = cf;
        S.view = 'sheet';
        S.step = 0;
      }
    };
    const leer = (h) => Object.assign(h, { sub: '', cantrips: [], classSkills: [] });
    const r = [wechsel(() => {}), wechsel(leer), wechsel((h, m) => { leer(h); S.cur = m.id; })];
    return r.every((x) => x.join() === 'true,cle,true') || r;
  });
  await t('Formwandler ab 11: Klinge wirkt bei zwei Treffern pro Zug, vorher bei einem, ein dritter bleibt ohne', () => {
    const w = (level) => {
      const h = spieler({ cls: 'hxform', level, weapons: [{ w: 'longsword' }] }, kon);
      h.play.hxForms = ['Klinge'];
      return [1, 2, 3].map(() => {
        turnSt(h).a = 0;
        turnSt(h).atk = 0;
        const da = angriff(h).xd.includes('hx_form_blade');
        mit(0.5, () => dmgRoll(h));
        return da;
      });
    };
    const r = [w(5), w(11)];
    return JSON.stringify(r) === '[[true,false,false],[true,true,false]]' || r;
  });
  await t('Wildgestalt 3: Jagdinstinkt geht mit dem Schaden als Rettungswurf an die SL', () => {
    const h = spieler({ cls: 'hxform', level: 3, sub: 'wild', weapons: [{ w: 'longsword' }] }, kon);
    h.play.hxForms = ['Klinge'];
    angriff(h);
    document.getElementById('hxJudgment').value = 'form_prone';
    mit(0.5, () => dmgRoll(h));
    const q = nqs();
    return (q.length === 2 && q.some((x) => x[0] === 'Jagdinstinkt' && x[2] === 'STÄ' && /prone/.test(JSON.stringify(x[3])))) || q;
  });
  await t('Schreckenform 3: Fremde Glieder nur mit Greifer', () => {
    const w = (f) => {
      const h = spieler({ cls: 'hxform', level: 3, sub: 'horror', weapons: [{ w: 'longsword' }] }, kon);
      h.play.hxForms = f;
      angriff(h);
      return [...(document.getElementById('hxJudgment')?.options || [])].map((x) => x.value).filter(Boolean);
    };
    const r = [w(['Greifer']), w(['Panzer'])];
    return JSON.stringify(r) === '[["form_pull"],[]]' || r;
  });
  await t('Vollstrecker 2: Schwäche lesen zählt wie ein Treffer, danach verschwindet der Knopf', () => {
    const h = vs(5);
    const vor = opts(h).includes('hx_read');
    act(h, 'hx_read');
    return (vor && hxHits(h, 'n:a') === 1 && turnSt(h).b === 1 && !opts(h).includes('hx_read')) || [vor, hxHits(h, 'n:a')];
  });
  await t('Vollstrecker 13: Keine Gnade ist ein Angriff mit der Reaktion', () => {
    const h = vs(13);
    act(h, 'hx_mercy');
    const ok = !!S.dp && turnSt(h).r === 1;
    return (ok && !opts(vs(12)).includes('hx_mercy')) || [!!S.dp, turnSt(h).r];
  });
  await t('Bedränger 6: Druckpunkt sagt der SL Nachteil auf den nächsten Angriff und halbierte Heilung', () => {
    const h = vs(6, 'tormentor');
    hxHitSet(h, 'n:a', 1);
    angriff(h);
    document.getElementById('hxJudgment').value = 'pressure';
    mit(0.5, () => dmgRoll(h));
    const x = S.log.find((y) => y.nq?.c);
    return /Nachteil auf den nächsten Angriff, keine Reaktionen, Heilung halbiert/.test(JSON.stringify(x?.nq.c)) || x;
  });
  await t('Fadenlenker: Stolperfäden ab 3 (Reaktion), Fangnetz ab 9 (Bonusaktion, Ankreuzen, je kurzer Rast)', () => {
    const h = traeger(spieler({ cls: 'hxthread', level: 9, sub: 'threads' }, { int: 16 }));
    const a = opts(h);
    act(h, 'hx_thread_net');
    const zwei = document.querySelectorAll('#prompt input[type=checkbox]').length;
    const r = h.play.res.hxt_net;
    S.sc = null;
    orbPrompt('');
    act(h, 'hx_thread_trip');
    return (
      (a.includes('hx_thread_trip') && a.includes('hx_thread_net') && zwei === 2 && r === 1 && turnSt(h).r === 1 && !!S.sa) ||
      [a, zwei, r, turnSt(h).r, !!S.sa]
    );
  });
  await t('Schwarmkunst: Schwarmstich nur, wenn der Faden vom Träger kommt', () => {
    const h = traeger(spieler({ cls: 'hxthread', level: 3, sub: 'swarm' }, { int: 16 }));
    const w = (origin) => saSwarmDie(h, { sid: 'hx_thread', origin });
    return (!!w('carrier') && !w('self')) || [w('carrier'), w('self')];
  });
  await t('Seuchenträger: Übertragung zum Ankreuzen statt Texteingabe, Bonusaktion erst beim Übertragen', () => {
    const h = spieler({ cls: 'hxblight', level: 5, sub: 'spread' }, kon);
    let gefragt = 0;
    window.prompt = () => (gefragt++, null);
    hxBlightMark(h, derive(h, S.hb), 'n:a');
    act(h, 'hx_blight_spread');
    const vor = turnSt(h).b;
    const kreuz = document.getElementById('hxSpr0');
    if (kreuz) kreuz.checked = true;
    XA.hxSpreadGo?.(null, 'ok');
    return (!gefragt && !vor && hxBlightOwn('n:b').length === 1 && turnSt(h).b === 1) || [gefragt, vor, S.combat.effects];
  });
  await t('Seuchenträger 14: Heimsuchung geht zum Ankreuzen an die SL, der Rettungswurf ist ihre Sache', () => {
    const h = spieler({ cls: 'hxblight', level: 14, sub: 'spread' }, kon);
    act(h, 'hx_use_hxb_wave');
    weiter();
    const q = nqs();
    return (q.length === 2 && q.every((x) => x[0] === 'Heimsuchung (Befall W8)' && x[2] === 'KON')) || [q, pTxt()];
  });
  await t('SL: misslungene Heimsuchung bucht Schaden und legt Befall, geschaffte nicht', () => {
    const w = (save) => {
      slSeite();
      anfrage({ a: 10, label: 'Heimsuchung (Befall W8)', sv: { ab: 'KON', dc: 15, h: true }, svr: { save, detail: 'x' } });
      XA.dmgReq(null, save === 'fail' ? '1' : '0.5');
      return [S.combat.npcs[0].hp, S.combat.effects.map((e) => [e.name, e.src, e.tgt, e.left])];
    };
    const r = [w('fail'), w('ok')];
    return JSON.stringify(r) === '[[40,[["Befall (W8)","p:sp","n:a",2]]],[45,[]]]' || r;
  });
  await t('SL: misslungene Falle und Gravitationsfalle setzen das Ziel fest, geschaffte nicht', () => {
    const w = (label, save) => {
      slSeite();
      anfrage({ a: 10, label, sv: { ab: 'GES', dc: 15, h: true }, svr: { save, detail: 'x' } });
      XA.dmgReq(null, save === 'fail' ? '1' : '0.5');
      return S.combat.npcs[0].cond?.includes('restrained') || S.combat.effects.some((e) => (e.conds || []).includes('restrained'));
    };
    const r = [w('Falle', 'fail'), w('Gravitationsfalle', 'fail'), w('Falle', 'ok')];
    return JSON.stringify(r) === '[true,true,false]' || r;
  });
  await t('SL: Befall zu Beginn des Gegnerzugs ist ein Knopf und bucht einmal je Zug', () => {
    slSeite();
    S.combat.effects = [{ id: 'e1', name: 'Befall (W8)', src: 'p:sp', tgt: 'n:a', left: 2, at: 'start', spell: 'hxblight-w8', t: 1 }];
    XA.blightTick();
    const a = S.dmgQ[0]?.a;
    XA.dmgReq(null, '1');
    const hp = S.combat.npcs[0].hp;
    XA.blightTick();
    return (a >= 2 && a <= 16 && hp === 50 - a && !S.dmgQ.length) || [a, hp, S.dmgQ];
  });
  await t('SL: «Verfehlt» nimmt neuen Befall und Druckpunkt zurück, ein älterer Befall bleibt', () => {
    slSeite();
    const now = Date.now(),
      id = (x) => 'e' + x.toString(36) + 'abc';
    S.combat.effects = [
      { id: id(now), name: 'Befall (W8)', src: 'p:sp', tgt: 'n:a', left: 2, at: 'start', spell: 'hxblight-w8', t: now },
      { id: id(now - 60000), name: 'Befall (W8)', src: 'p:sp', tgt: 'n:a', left: 2, at: 'start', spell: 'hxblight-w8', t: now }
    ];
    anfrage({ a: 9, label: 'Langschwert' });
    S.dmgQ.push({ ...S.dmgQ[0], k: 'sp:2', label: 'Druckpunkt', sv: { ab: 'KON', dc: 13 }, c: { l: [], x: 'y' } });
    S.dmgPend = S.dmgQ[0];
    XA.dmgReq(null, 'x');
    return (S.combat.effects.length === 1 && S.combat.effects[0].id === id(now - 60000) && !S.dmgQ.length) || [S.combat.effects, S.dmgQ];
  });
  await t('SL: Herausgeforderter greift einen anderen an: Nachteil steht im Angriffsfenster, gegen das Bollwerk nicht', () => {
    slSeite();
    S.combat.effects = [
      { id: 'e1', name: 'Herausforderung', src: 'p:sp', tgt: 'n:a', left: 1, at: 'start', t: 1 },
      { id: 'e2', name: 'Schüttelfrost', src: 'p:sp', tgt: 'n:b', left: 1, at: 'start', note: 'Nachteil auf Angriffe', t: 1 }
    ];
    const w = (nid, tgt) => npcTgtNote({ nid, tgt, name: 'x' });
    const r = [w('a', 'me'), w('a', 'p:sp'), w('b', 'p:sp')].map((x) => /Nachteil/.test(x));
    return JSON.stringify(r) === '[true,false,true]' || [r, w('a', 'me')];
  });
  await t('Fluchklinge: Fluch bei offenem Trefferfenster wartet, der Treffer bleibt und beides kommt an', () => {
    const h = spieler({ cls: 'fk', level: 5, opts: ['angst'], weapons: [{ w: 'longsword' }] }, { str: 16, cha: 16 });
    angriff(h);
    optUse(h, 'curses', 'angst');
    const da = !!S.dp;
    mit(0.5, () => dmgRoll(h));
    if (S.sc) condToSl(S.sc, [S.tgt]);
    const q = nqs();
    return (da && q.length === 2 && /Fluch der Angst/.test(q[0][0]) && !q[1][2]) || [da, q, pTxt()];
  });
  await t('Fluchklinge: verfehlt der Angriff, bleibt der vorgemerkte Fluch verfügbar', () => {
    const h = spieler({ cls: 'fk', level: 5, opts: ['angst'], weapons: [{ w: 'longsword' }] }, { str: 16, cha: 16 });
    angriff(h);
    optUse(h, 'curses', 'angst');
    const weg = onceUsed(h, 'fkcurse');
    document.querySelector('#prompt [data-act="dpMiss"]').click();
    return (weg && !onceUsed(h, 'fkcurse') && !S.dp && !nqs().length) || [weg, onceUsed(h, 'fkcurse'), nqs()];
  });
  await t('Fluchklinge 11: Doppelfluch auch bei Schwäche, Stolpern und Verwundbarkeit an die SL, Fluch steht beim Gegner', () => {
    const r = ['schwaeche', 'stolpern', 'verwundbar'].map((k) => {
      const h = spieler({ cls: 'fk', level: 11, opts: [k] }, { cha: 16 });
      optUse(h, 'curses', k);
      return [nqs().map((x) => x[0]).join(), S.combat.effects.filter((e) => e.tgt === 'n:a' && /^Fluch de/.test(e.name)).length];
    });
    return r.every((x) => x[0] === 'Doppelfluch' && x[1] === 1) || r;
  });
  await t('Fluchklinge 13: Springende Marke kostet die Reaktion, nicht die Bonusaktion', () => {
    const h = spieler({ cls: 'fk', level: 13 }, { cha: 16 }, 'n:b');
    act(h, 'fkjump');
    return (turnSt(h).r === 1 && !turnSt(h).b && h.play.hxMk?.fk === 'n:b') || [turnSt(h), h.play.hxMk];
  });
  await t('Maschinist: gelegte Falle löst ohne Zelle aus, ab 9 mit INT', () => {
    const h = spieler({ cls: 'ma', level: 9, sub: 'field' }, { int: 16 });
    const z = JSON.stringify(h.play.res);
    act(h, 'ma_trap_go');
    const e = S.sv?.expr;
    return (e === '2W10+12' && JSON.stringify(h.play.res) === z) || [e, h.play.res];
  });
  await t('Blutweber: Roter Faden ohne Ziel fragt nach dem Gegner', () => {
    const h = spieler({ cls: 'bw', level: 5, sub: 'vein' }, kon, '');
    act(h, 'bwfaden');
    XA.tgtAsk(null, '1');
    return h.play.hxMk?.bw === 'n:b' || [h.play.hxMk, pTxt()];
  });
  await t('Blutweber: Lebensfluss zahlt eigene TP, höchstens die doppelte Stufe', () => {
    const h = spieler({ cls: 'bw', level: 5, sub: 'life' }, kon);
    act(h, 'bw_flow');
    const f = document.getElementById('bwFlowN'),
      vor = h.play.hp;
    f.value = 11;
    XA.bwFlowGo(null);
    const zu = h.play.hp === vor;
    f.value = 10;
    XA.bwFlowGo(null);
    return (zu && h.play.hp === vor - 10 && S.healPend?.amount === 10 && turnSt(h).b === 1) || [zu, vor, h.play.hp, S.healPend];
  });
  await t('Blutweber: Geteiltes Leid halbiert den offenen Treffer und schickt die andere Hälfte an die SL', () => {
    const h = spieler({ cls: 'bw', level: 10, sub: 'vein' }, kon);
    h.play.hxMk = { f: 'k1', bw: 'n:a' };
    S.hitPend = { cid: h.id, amount: 15, by: 'Oger', t: Date.now(), fight: 'k1', dtype: 'Wucht' };
    act(h, 'bw_pain');
    return (S.hitPend?.amount === 8 && nqs()[0]?.[1] === 7 && turnSt(h).r === 1) || [S.hitPend, nqs(), S.log[0]];
  });
  await t('Blutnebel setzt die Konzentration', () => {
    const h = mk({ cls: 'bw', level: 9, opts: ['nebel'] }, kon);
    optUse(h, 'rites', 'nebel');
    return h.play.conc?.name === 'Blutnebel' || h.play.conc;
  });
  await t('Gedankenformer: Gedankenlesen und Unterbrechung würfelt die SL', () => {
    const w = (id) => {
      const h = spieler({ cls: 'hxmind', level: 14, sub: 'dominion' }, { int: 16 });
      act(h, id);
      if (id === 'hx_use_hxm_read' && h.play.conc?.id !== 'hxm_read') return 'keine Konzentration';
      if (S.sc) condToSl(S.sc, ['n:a']);
      return nqs()[0];
    };
    const r = [w('hx_use_hxm_read'), w('hx_use_hxm_interrupt')];
    return r.every((x) => x && x[2] === 'WEI') || [r, pTxt()];
  });
  await t('Fadenlenker: Blockierpuppe schützt den gewählten Mitspieler, nicht dich', () => {
    const h = traeger(spieler({ cls: 'hxthread', level: 10, sub: 'marionette' }, { int: 16 }));
    S.table = { sp: { char: 'Mira', hp: 10, hpMax: 20 }, [UID]: { char: h.name } };
    S.hitPend = null;
    act(h, 'hx_use_hxt_block');
    const b = [...document.querySelectorAll('#prompt [data-act="hxShieldGo"]')].map((x) => x.textContent);
    XA.hxShieldGo(null, '0');
    return (/^Abfangen für Mira · \d+ verhindert · /.test(S.log[0].detail) && S.log[0].to === 'sp') || [b, S.log[0]];
  });
  /* ---------- PO 27.12. «ja, alles einbauen und danach die Stärke nachrechnen»: 18 Vereinfachungen ---------- */
  await t('Verspäteter Treffer ohne Vollstrecker schreibt nicht in den Zugzustand', () => {
    const h = spieler({ cls: 'fig', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16 });
    treffer(h);
    return turnSt(h).hxLast === undefined || turnSt(h).hxLast;
  });
  await t('Verfluchte Klinge 3: Blutzoll nur mit gebundener Klinge, opfert ÜB TP, 1 Fluchwürfel nekrotisch, nie unter 1 TP', () => {
    const w = (sub, hp) => {
      const h = spieler({ cls: 'fk', level: 5, sub, opts: ['schwaeche'], weapons: [{ w: 'longsword', bound: true }] }, { cha: 16, str: 14 });
      if (hp) h.play.hp = hp;
      else h.play.hp = null;
      angriff(h);
      const c = derive(h, S.hb),
        chip = !!document.querySelector('#prompt [data-act="dpX"][data-arg="fkzoll"], #prompt [data-arg="fkzoll"]'),
        vor = S.dp.xd.includes('fkzoll');
      if (!chip) return 'kein';
      S.dp.xd.push('fkzoll');
      mit(0.5, () => dmgRoll(h));
      return [vor, c.hpMax - h.play.hp - c.pb, S.log.some((x) => /1W8\[5\] Blutzoll/.test(x.detail)) && S.log.some((x) => x.nq?.p?.some((y) => y.type === 'Nekrotisch'))].join('/');
    };
    const r = [w('blade'), w('blade', 3), w('judge')];
    return r.join() === 'false/0/true,kein,kein' || r;
  });
  await t('Letzter Halt gilt für alle Pfade des Bollwerks bei gewöhnlichem Schaden, einmal', () => {
    const r = ['protector', 'bastion', 'challenger'].map((sub) => {
      const h = spieler({ cls: 'hxguard', level: 15, sub }, { con: 16 });
      h.play.hp = 5;
      hpChange(h, 'dmg', 9);
      const a = h.play.hp;
      hpChange(h, 'dmg', 9);
      return a + '>' + h.play.hp;
    });
    return r.join() === '1>0,1>0,1>0' || r;
  });
  await t('Druckpunkt: eine Wirkung statt Auswahl, sie wächst mit 6, 10 und 14; die SL sieht den Nachteil', () => {
    const w = (l) => {
      const h = vs(l, 'tormentor');
      hxHitSet(h, 'n:a', 1);
      angriff(h);
      const o = [...document.getElementById('hxJudgment').options].filter((x) => x.value).map((x) => x.value);
      mit(0.5, () => dmgRoll(h));
      const n = S.log.find((y) => y.nq?.c)?.nq.c;
      return [o.join('+'), JSON.stringify(n)];
    };
    const [a, b, c, d] = [3, 6, 10, 14].map(w);
    const ok =
      [a, b, c, d].every((x) => x[0] === 'pressure') &&
      /den nächsten Angriff/.test(a[1]) && !/Reaktionen/.test(a[1]) &&
      /keine Reaktionen, Heilung halbiert/.test(b[1]) && !/4,5/.test(b[1]) &&
      /4,5 m/.test(c[1]) && /alle Angriffe/.test(d[1]);
    S.combat.effects = [{ id: 'x', name: 'Druckpunkt', src: 'p:' + UID, tgt: 'n:a', left: 1, note: 'Nachteil auf alle Angriffe, keine Reaktionen' }];
    return (ok && npcSelfDis({ nid: 'a', tgt: 'p:' + UID }).length === 1) || [a, b, c, d];
  });
  await t('Geteilter Schutz 6: Schutzrune zweimal und für einen Mitspieler; eigener offener Treffer geht vor', () => {
    const h = spieler({ cls: 'rk', level: 6, sub: 'guard', opts: ['leben', 'glut', 'sturm'] }, { int: 16 }, '');
    h.play.runeActive = ['schutz'];
    S.table = { sp: { char: 'Mira', hp: 10, hpMax: 20 }, [UID]: { char: h.name } };
    const max = runeUses(derive(h, S.hb), derive(h, S.hb).optSets[0], 'schutz');
    mit(0.5, () => optUse(h, 'runes', 'schutz'));
    const b = [...document.querySelectorAll('#prompt [data-act="hxShieldGo"]')].map((x) => x.textContent);
    XA.hxShieldGo(null, 'x');
    turnReset(h);
    S.hitPend = { cid: h.id, amount: 20, by: 'Goblin a: Krummsäbel', atk: 15, fight: 'k1', t: Date.now() };
    mit(0.5, () => optUse(h, 'runes', 'schutz'));
    const am = S.hitPend?.amount;
    S.hitPend = null;
    return (max === 2 && b[0] === 'Mira' && am < 20) || [max, b, am];
  });
  await t('Marionettentausch: Bonusaktion ohne Zähler, nur mit Träger', () => {
    const h = spieler({ cls: 'hxthread', level: 6, sub: 'marionette' }, { int: 16 });
    const ohne = opts(h).includes('hx_thread_swap');
    traeger(h);
    const mitT = opts(h).includes('hx_thread_swap');
    act(h, 'hx_thread_swap');
    const c = derive(h, S.hb);
    return (!ohne && mitT && turnSt(h).b === 1 && !c.res.some((x) => x.k === 'hxt_swap')) || [ohne, mitT, turnSt(h).b];
  });
  await t('Gedankenbrecher: Erschütterung 6, Klarer Blick 18, Fokussierter Schlag ohne Ressource', () => {
    const f = (l) => derive(mk({ cls: 'hxmind', level: l, sub: 'fracture' }, { int: 16 }), S.hb);
    const has = (l, n) => f(l).features.some((x) => x.n === n);
    return (
      (has(6, 'Erschütterung') && !has(6, 'Klarer Blick') && has(18, 'Klarer Blick') && !f(14).res.some((x) => x.k === 'hxm_focus')) || [has(6, 'Erschütterung')]
    );
  });
  await t('Fäulnis: Geschwür ist vorgewählt, der Befall bleibt; Dauer 3 ab Stufe 6, chronisch ohne Zahl', () => {
    const w = (l) => {
      const h = spieler({ cls: 'hxblight', level: l, sub: 'decay', weapons: [{ w: 'longsword' }] }, { str: 16, con: 16 });
      S.table = { [UID]: { char: 'T', hp: 20, hpMax: 20, init: { cid: 'k1', v: 20 } } };
      const alt = saveCombat;
      saveCombat = (x) => (S.combat = Object.assign({}, x, { rev: (+S.combat.rev || 0) + 1, w: UID }));
      try {
        hxBlightMark(h, derive(h, S.hb), 'n:a');
        angriff(h);
        const m = document.getElementById('hxBlightMode')?.value;
        const e = hxBlightOwn('n:a')[0];
        return [m, e.left, /<b>/.test(effBadges('n:a', false))].join('/');
      } finally {
        saveCombat = alt;
      }
    };
    const r = [w(6), w(10), w(14)];
    return r.join() === '/3/true,decay/3/true,decay/99/false' || r;
  });
  await t('Siechtum 3: Schwache Glieder auch bei neuem Befall vorgewählt und eingetragen', () => {
    const h = spieler({ cls: 'hxblight', level: 3, sub: 'defile', weapons: [{ w: 'longsword' }] }, { str: 16, con: 16 });
    S.table = { [UID]: { char: 'T', hp: 20, hpMax: 20, init: { cid: 'k1', v: 20 } } };
    const alt = saveCombat;
    saveCombat = (x) => (S.combat = Object.assign({}, x, { rev: (+S.combat.rev || 0) + 1, w: UID }));
    try {
      angriff(h);
      const m = document.getElementById('hxBlightMode')?.value;
      const ok = hxBlightFollow(h, 'n:a', { ...S.dp, tgt: 'n:a' }, 'weak_move', true);
      const n = S.combat.effects.map((e) => e.name).sort();
      return (m === 'weak_move' && ok && n.join() === 'Befall (W4),Bewegungsrate −4,5 m') || [m, ok, n];
    } finally {
      saveCombat = alt;
    }
  });
  await t('Vertrautes Gesicht: neuer Wurf verfehlt = Treffer weg, trifft = Treffer bleibt offen; danach Vorteil', () => {
    const w = (v) => {
      const h = spieler({ cls: 'hxform', level: 5, sub: 'mimic' }, { con: 16 }, 'n:b');
      S.combat.npcs[0].mid = 'goblin';
      S.combat.turn = 'n:a';
      const at = BESTIARY.goblin[7][0];
      hitPrompt({ cid: h.id, amount: 7, by: 'Goblin a: ' + at[0], atk: 18, dtype: 'Hieb', fight: 'k1', t: Date.now() });
      mit(v, () => act(h, 'hx_use_hxf_face'));
      const r = [!!S.hitPend, S.hitPend?.amount, h.play.fx.hxFace, turnSt(h).r, h.play.hp === derive(h, S.hb).hpMax].join('/');
      S.hitPend = null;
      S.hitQ = [];
      orbPrompt('');
      return r;
    };
    const r = [w(0.05), w(0.9)];
    return r.join() === 'false//n:a/1/true,true/7/n:a/1/true' || r;
  });
  await t('Maschinist: eine Modulzahl 2/3/4/5/6, keine zweite Liste, ausserhalb des Kampfs antippen', () => {
    const n = [1, 3, 7, 11, 15].map((l) => derive(mk({ cls: 'ma', level: l }), S.hb).optSets[0].n);
    const tab = Object.keys(CLASSES).length && JSON.stringify(derive(mk({ cls: 'ma', level: 5 }), S.hb).features.map((x) => x.n));
    return (n.join() === '2,3,4,5,6' && !/Schnellbau|Schnellwechsel/.test(tab)) || [n, tab];
  });
  await t('Urteil: Würfel wie bisher (2/3/4/5/6, ab 11 +1 gegen angeschlagene)', () => {
    const w = (l, k) => {
      const h = vs(l, 'headsman');
      if (k) hxHitSet(h, 'n:a', k);
      angriff(h);
      const x = derive(h, S.hb).dmgExtras.find((y) => S.dp.xd.includes(y.k) && y.hxGroup === 'hxexec');
      return x?.n;
    };
    const r = [w(1, 0), w(1, 5), w(9, 5), w(11, 1), w(11, 5), w(17, 5), w(20, 9)];
    return r.join() === '1,2,3,3,4,5,6' || r;
  });
  await t('Flüche stehen im Trefferfenster und lösen von dort aus; ohne Treffer bleiben sie', () => {
    const h = spieler({ cls: 'fk', level: 5, sub: 'blade', opts: ['schwaeche', 'stolpern', 'offenbarung'], weapons: [{ w: 'longsword', bound: true }] }, { cha: 16, str: 14 });
    h.play.hxMk = { f: 'k1', fk: 'n:a' };
      angriff(h);
      const b = [...document.querySelectorAll('#prompt [data-act="optUse"]')].map((x) => x.textContent);
      optUse(h, 'curses', 'stolpern');
      const vor = /Vorgemerkt: Fluch des Stolperns/.test(pTxt()),
        rest = document.querySelectorAll('#prompt [data-act="optUse"]').length;
      return (b.join() === 'Schwäche,Stolpern' && vor && !rest && !!S.dp) || [b, vor, rest];
  });
  await t('Schwarmträger: Weitergabe auch ausserhalb des eigenen Zuges, einmal pro Runde', () => {
    const h = spieler({ cls: 'hxblight', level: 3, sub: 'spread' }, { con: 16 });
    const old = [{ id: 'e', name: 'Befall (W6)', src: 'p:' + UID, tgt: 'n:a', left: 2, at: 'start', spell: 'hxblight-w6', t: 1 }];
    S.combat.effects = old;
    S.combat.turn = 'n:a';
    const a = hxBlightDeath(h, 'n:a', old) !== false;
    S.tgtAsk = null;
    orbPrompt('');
    h.play.hxJump = 'k1:1';
    const b = hxBlightDeath(h, 'n:a', old) === false;
    S.combat.round = 2;
    const c = hxBlightDeath(h, 'n:a', old) !== false;
    return (a && b && c) || [a, b, c];
  });
  await t('Formwandler: Schwingen ab 9, Formfestigkeit und Initiative-Auswahl entfallen', () => {
    const n = derive(mk({ cls: 'hxform', level: 20 }), S.hb).features.map((x) => x.n);
    return (n.includes('Schwingen') && !n.includes('Formfestigkeit') && !n.includes('Verstärkte Sehnen') && typeof hxInitApply === 'undefined') || n;
  });
  await t('Gedankenformer: eine Effektliste, freier Effekt der Schule vorgewählt', () => {
    const h = tisch({ cls: 'hxmind', level: 9, sub: 'dominion' }, { int: 16 });
    mit(0.6, () => act(h, 'hx_mind'));
    renderSaResult(S.sa);
    const e = document.getElementById('hxMindHit');
    const r = [e?.value, !!document.getElementById('hxMindPsi'), [...e.options].some((x) => x.value === 'bind')];
    S.sa = null;
    orbPrompt('');
    return r.join() === 'distract,false,true' || r;
  });
  await t('Fadenlenker 10: Fangnetz zweimal, keine Fadenschlinge', () => {
    const r = (l, sub) => derive(mk({ cls: 'hxthread', level: l, sub }, { int: 16 }), S.hb).res;
    const m = (l, sub) => r(l, sub).find((x) => x.k === 'hxt_net')?.max;
    return (m(9, 'threads') === 1 && m(10, 'threads') === 2 && m(10, 'swarm') === 1 && !r(10, 'threads').some((x) => x.k === 'hxt_snare')) || [m(9, 'threads'), m(10, 'threads'), m(10, 'swarm')];
  });
  await t('Gemeinsamer Puls: heilt den Blutweber erst mit der Heilung des anderen, nicht bei Blutpreis', () => {
    const w = (pay) => {
      const h = spieler({ cls: 'bw', level: 6, sub: 'life', opts: [] }, { con: 16 });
      h.play.hp = 1;
      if (pay) {
        const max = derive(h, S.hb).res.find((x) => x.k === 'blood').max;
        h.play.bwPay = { n: 1, r: max, c: 0 };
        h.play.res.blood = max - 1;
      }
      mit(0.5, () => act(h, 'bwheal'));
      const vor = h.play.hp;
      XA.healGo({ isConnected: true, dataset: {}, tagName: 'X' }, 'x', null, h);
      const b = document.querySelector('#prompt [data-act="healGo"][data-arg="x"]');
      if (b) b.click();
      return [vor, h.play.hp].join('>');
    };
    const r = [w(false), w(true)];
    return r.join() === '1>7,1>1' || r;
  });
  await t('Glutrune: 2 Runenwürfel Feuer im selben Wurf, bei kritischem Treffer nicht verdoppelt, verfehlt kommt sie zurück', () => {
    const w = (crit, miss) => {
      const h = spieler({ cls: 'rk', level: 5, sub: 'war', opts: ['schutz'], weapons: [{ w: 'longsword' }] }, { int: 16, str: 14 });
      h.play.runeActive = ['glut'];
      angriff(h);
      S.dp.crit = crit;
      optUse(h, 'runes', 'glut');
      const nach = h.play.res.rune;
      if (miss) {
        drueck('dpMiss');
        return [nach, h.play.res.rune || 0].join('>');
      }
      mit(0.5, () => dmgRoll(h));
      return (
        (S.log.some((x) => / 2W8\[[^\]]*\] Glutrune \(Feuer\)/.test(x.detail)) ? '2' : '') +
        (S.log.some((x) => x.nq?.p?.some((y) => y.type === 'Feuer')) ? ' Feuer' : '') +
        (S.combat.effects.length ? ' Effekt' : '')
      );
    };
    const r = [w(false), w(true), w(false, true)];
    return r.join() === '2 Feuer,2 Feuer,1>0' || r;
  });
  await t('Keine Reste in den eigenen Klassen: «Neu:», «Impulse» beim Fadenlenker, entfallene Zähler', () => {
    const x = Object.entries(CLASSES)
      .filter(([k]) => /^(rk|bw|fk|ma|hx)/.test(k))
      .map(([k, v]) => [k, JSON.stringify(v)]);
    const neu = x.filter(([, v]) => /Neu: |Kein automatisches Töten|Kein vierter Platz|Fadengriff für Objekte bleibt/.test(v)).map(([k]) => k);
    return (!neu.length && !/Impulse/.test(x.find(([k]) => k === 'hxthread')[1])) || neu;
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
