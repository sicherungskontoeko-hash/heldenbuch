/* Umbau vom 25.12. (PO «baue alles um»): eigene Klassen, Unterklassen und Völker spannender, Vollstrecker härter mit jedem
   eigenen Treffer am selben Ziel. Aufruf: node tests/klassen-umbau.test.js (braucht index.html) */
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

  /* ---------- Vollstrecker: Urteil steigt mit jedem eigenen Treffer ---------- */
  await t('Urteil: Würfelzahl steigt je Stufe wie festgelegt', () => {
    const z = (l) =>
      derive(mk({ cls: 'hxexec', level: l, sub: 'reaper' }), S.hb)
        .dmgExtras.filter((x) => x.hxGroup === 'hxexec')
        .map((x) => x.n)
        .join();
    const r = [z(1), z(8), z(9), z(11), z(17), z(20)].join(' ');
    return r === '1,2 1,2 1,2,3 1,3,4 1,3,4,5 1,3,4,5,6' || r;
  });
  await t('Urteil: App zählt die eigenen Treffer und wählt die Stufe vor (Stufe 17, je Zug ein Treffer)', () => {
    const h = vs(17),
      r = [];
    for (let i = 0; i < 5; i++) {
      r.push(treffer(h));
      zug(h);
    }
    return (
      r.join() === 'hx_exec_full,hx_exec_blood,hx_exec_two,hx_exec_three,hx_exec_three' && h.play.hxHits.t['n:a'] === 5
    ) || [r, h.play.hxHits];
  });
  await t('Urteil: zweiter Angriff im selben Zug zählt mit, Urteil bleibt einmal pro Zug', () => {
    const h = vs(11),
      a = treffer(h),
      b = treffer(h);
    zug(h);
    const c = treffer(h);
    return (a === 'hx_exec_full' && b === '' && c === 'hx_exec_two') || [a, b, c];
  });
  await t('Urteil: jedes Ziel zählt für sich, ein neuer Kampf beginnt bei null', () => {
    const h = vs(11);
    treffer(h);
    zug(h);
    S.tgt = 'n:b';
    const b = treffer(h);
    zug(h);
    S.combat.id = 'k2';
    S.tgt = 'n:a';
    const c = treffer(h);
    return (b === 'hx_exec_full' && c === 'hx_exec_full') || [b, c];
  });
  await t('Urteil: verfehlter oder verworfener Angriff zählt nicht', () => {
    const h = vs(11);
    angriff(h);
    S.dp = null;
    orbPrompt('');
    return !h.play.hxHits || h.play.hxHits;
  });
  await t('Urteil: schon getroffenes Ziel zeigt nur das passende Urteil; abwählbar', () => {
    const h = vs(17);
    treffer(h);
    zug(h);
    angriff(h);
    const chips = [...document.querySelectorAll('#prompt [data-act="dpX"]')].filter((x) => /rteil/.test(x.textContent));
    chips[0].click();
    return (chips.length === 1 && /3W10/.test(chips[0].textContent) && !S.dp.xd.length) || chips.map((x) => x.textContent);
  });
  await t('Urteil: ohne gewähltes Ziel wählt der Spieler wie bisher selbst, der Treffer zählt nach der Zielwahl', () => {
    const h = vs(11);
    S.tgt = '';
    const d = angriff(h),
      leer = !d.xd.length;
    mit(0.5, () => dmgRoll(h));
    document.querySelector('#prompt [data-act="tgtAsk"][data-arg="0"]').click();
    return (leer && h.play.hxHits?.t['n:a'] === 1) || [leer, h.play.hxHits, pTxt()];
  });
  await t('Urteil: andere Klassen zählen nicht mit', () => {
    const h = vs(5, '', { cls: 'fig' });
    treffer(h);
    return h.play.hxHits === undefined;
  });
  await t('Urteil: beschädigte Zählung wird beim Laden entfernt', () => {
    const h = mk({ cls: 'hxexec', level: 5 });
    h.play.hxHits = 'kaputt';
    normChar(h);
    const a = h.play.hxHits === undefined;
    h.play.hxHits = { f: 'k1', t: null };
    normChar(h);
    return a && h.play.hxHits === undefined;
  });
  await t('Letzter Widerstand (15): Fehlschlag trifft doch, einmal pro Rast, nur gegen angeschlagene Ziele', () => {
    const h = vs(15);
    angriff(h);
    const vorher = !!document.querySelector('#prompt [data-act="hxSure"]');
    treffer(h);
    zug(h);
    angriff(h);
    const k = document.querySelector('#prompt [data-act="hxSure"]');
    asked.length = 0;
    k?.click();
    const ok = S.dp.hxSure && h.play.res.hxe_sure === 1 && !asked.length && /Der Angriff trifft/.test(pTxt());
    S.dp = null;
    zug(h);
    angriff(h);
    const weg = !document.querySelector('#prompt [data-act="hxSure"]');
    S.dp = null;
    orbPrompt('');
    S.combat = null;
    doRest(h, 'short', true, true);
    return (!vorher && ok && weg && !h.play.res.hxe_sure) || [vorher, ok, weg, h.play.res.hxe_sure];
  });
  await t('Letzter Widerstand: nicht bei natürlicher 1 und nicht vor Stufe 15', () => {
    const h = vs(15);
    treffer(h);
    zug(h);
    const d = angriff(h);
    d.fumble = true;
    renderDmgPrompt();
    const eins = !document.querySelector('#prompt [data-act="hxSure"]');
    const j = vs(14);
    treffer(j);
    zug(j);
    angriff(j);
    return eins && !document.querySelector('#prompt [data-act="hxSure"]');
  });

  /* ---------- Bollwerk ---------- */
  await t('Bollwerk: Wachthieb ab 1 mit einem, ab 11 mit zwei Abfangwürfeln, Drängende Wacht +1, nur Nahkampf im eigenen Zug', () => {
    const g = (l, sub) => xd({ cls: 'hxguard', level: l, sub }, 'hx_guard_strike');
    const a = g(1, ''),
      b = g(5, 'defier'),
      c = g(11, 'bastion'),
      h = mk({ cls: 'hxguard', level: 11, sub: 'defier' });
    const nah = hxExtraEligible(c, { idx: 0, melee: true }, h),
      fern = hxExtraEligible(c, { idx: 0, melee: false }, h);
    return (a.n === 1 && a.s === 4 && b.n === 2 && b.s === 6 && c.n === 2 && c.s === 8 && nah && !fern && hxExtraKey(c) !== 'hxguard') || [a, b, c, nah, fern];
  });
  await t('Bollwerk: Feste Stellung zweimal, ab 18 dreimal pro kurzer Rast', () => {
    const m = (l) => derive(mk({ cls: 'hxguard', level: l, sub: 'bastion' }), S.hb).res.find((x) => x.k === 'hxg_bastion').max;
    return (m(3) === 2 && m(18) === 3) || [m(3), m(18)];
  });

  /* ---------- Gedankenformer ---------- */
  /* PO 27.12.: INT-Mod kommt ab Stufe 5 dazu (grosspruefung), darunter weiter ohne */
  await t('Nachhall: erst nach Gedankenimpuls, ein Impuls mit 1W10 ohne INT und ohne Zusatzeffekte', () => {
    const h = mk({ cls: 'hxmind', level: 4, sub: 'kinetic' }, { int: 16 });
    act(h, 'hx_echo');
    const vor = !S.sa && !turnSt(h).b;
    act(h, 'hx_mind');
    S.sa = null;
    orbPrompt('');
    act(h, 'hx_echo');
    const o = S.sa,
      ok = o && o.count === 1 && o.expr === '1W10' && turnSt(h).b === 1;
    return (vor && ok && !hxMindHitChoices(h, o).length) || [vor, o && [o.count, o.expr], turnSt(h).b];
  });

  /* ---------- Übrige Klassen und Unterklassen ---------- */
  await t('Kampfingenieur: Waffenmodifikation ab 3 1W6, ab 6 2W6, ab 14 3W6 (PO 26.12.)', () => {
    const m = (l) => xd({ cls: 'ma', level: l, sub: 'combat' }, 'mamod').n;
    return (m(3) === 1 && m(5) === 1 && m(6) === 2 && m(13) === 2 && m(14) === 3) || [m(3), m(5), m(6), m(13), m(14)];
  });
  await t('Fluchklinge: Fluchmarke ab Stufe 11 mit zwei Fluchwürfeln, ein Fluch gibt weiter einen', () => {
    const m = (l) => xd({ cls: 'fk', level: l }, 'fkmark');
    const h = mk({ cls: 'fk', level: 11, opts: ['stolpern'] });
    act(h, 'fkmark');
    const mark = S.log.find((x) => x.label === 'Fluchmarke')?.detail;
    optUse(h, 'curses', 'stolpern');
    const doppel = S.log.find((x) => /^Doppelfluch/.test(x.label));
    return (
      (m(10).n === 1 && m(11).n === 2 && m(11).s === 10 && /2W10/.test(mark) && /1W10/.test(JSON.stringify(doppel))) ||
      [m(10), m(11), mark, doppel]
    );
  });
  await t('Fallen: festgesetzt mit Dauer, Feldtechniker höchstens eine Falle pro Zug', () => {
    const f = (o, n) => derive(mk(o), S.hb).features.find((x) => x.n === n)?.t || '';
    const a = f({ cls: 'ma', level: 6, sub: 'field' }, 'Fallenbauer'),
      b = f({ cls: 'ran', level: 3, sub: 'daemmer' }, 'Fallensteller');
    const d = /bis zum Ende (seines|ihres) nächsten Zuges festgesetzt/;
    return (d.test(a) && /Höchstens eine Falle pro Zug/.test(a) && d.test(b)) || [a, b];
  });
  await t('Wildgestalt: Raubtierflanke 2 Wandelwürfel, nur mit aktiver Klinge', () => {
    const h = mk({ cls: 'hxform', level: 14, sub: 'wild' });
    const x = derive(h, S.hb).dmgExtras.find((y) => y.k === 'hx_form_flank');
    const ohne = hxExtraEligible(x, { idx: 0, melee: true }, h);
    h.play.hxForms = ['Klinge'];
    return (x.n === 2 && x.s === 8 && !ohne && hxExtraEligible(x, { idx: 0, melee: true }, h)) || [x, ohne];
  });
  await t('Mimik: Vertrautes Gesicht ab 3 als Reaktion, ÜB-mal; ab 10 nach kurzer Rast (PO 27.12.)', () => {
    const r = (l) => derive(mk({ cls: 'hxform', level: l, sub: 'mimic' }), S.hb).res.find((x) => x.k === 'hxf_face');
    const a = r(10),
      b = r(9);
    return (!r(2) && r(3).max === 2 && a.max === 4 && a.reset === 'short' && b.reset === 'long') || [a, b];
  });
  await t('Mimik: Vertrautes Gesicht verbraucht Reaktion und Nutzung', () => {
    const h = mk({ cls: 'hxform', level: 10, sub: 'mimic' });
    act(h, 'hx_use_hxf_face');
    return (h.play.res.hxf_face === 1 && turnSt(h).r === 1) || [h.play.res, turnSt(h).r];
  });
  await t('Mondblut: Vollmond einmal pro Zug mit CHA-Mod', () => {
    const h = mk({ cls: 'sor', level: 3, sub: 'moon' }, { cha: 16 });
    act(h, 'xvollmond');
    const n = S.log.find((x) => x.label === 'Vollmond')?.total;
    return (+n === 3 && !turnOpts(derive(h, S.hb)).some((x) => x.id === 'f:xvollmond')) || n;
  });
  await t('Schicksalsspuren: Faden 1W6, ab 10 1W10; Dämmerpfade: Falle als Bonusaktion, ab 11 4W6', () => {
    let h = mk({ cls: 'wiz', level: 3, sub: 'schicksal' });
    act(h, 'xfaden');
    const a = S.log[0].detail;
    h = mk({ cls: 'wiz', level: 10, sub: 'schicksal' });
    act(h, 'xfaden');
    const b = S.log[0].detail;
    h = mk({ cls: 'ran', level: 11, sub: 'daemmer' });
    act(h, 'xfalle');
    const f = S.log.find((x) => x.label === 'Fallensteller')?.detail;
    return (/1W6/.test(a) && /1W10/.test(b) && /4W6/.test(f) && turnSt(h).b === 1 && !turnSt(h).a) || [a, b, f, turnSt(h).b];
  });

  /* ---------- Völker ---------- */
  await t('Hainhüter: Wurzelgriff geht mit SL als Anfrage an die SL, Bonusaktion und Nutzung verbucht', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxleaf' }, { con: 14 });
    fight();
    h.play.localFight = false;
    turnReset(h);
    S.tgt = 'n:a';
    act(h, 'hx_grip');
    return (h.play.res.hxs_grip === 1 && turnSt(h).b === 1 && /SL/.test(pTxt()) && /Wurzelgriff/.test(pTxt())) || [h.play.res, pTxt()];
  });
  await t('Brachar: Vierarmiger Griff teilt die Nutzungen mit Vierarmige Parade', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxferrali' }, { str: 16 });
    act(h, 'hx_fourgrab');
    return (h.play.res.hxs_parry === 1 && turnSt(h).b === 1 && /gepackt/i.test(pTxt())) || [h.play.res, pTxt()];
  });
  await t('Golem: Langer Arm nur aus Lehm', () => {
    const o = (v) =>
      turnOpts(derive(mk({ cls: 'fig', level: 5, species: 'hxgolem', speciesChoice: v }), S.hb)).some((x) => x.id === 'f:hx_arm');
    return o('clay') && !o('ceramic') && !o('forged');
  });
  /* ---------- Gabe und Kehrseite der eigenen Völker, Rettungswürfe an die SL (PO 26.12.) ---------- */
  await t('Jedes eigene Volk hat Gabe und Kehrseite, SRD-Völker nicht; Kasten im Erschaffen, im Bogen und in der Info', () => {
    const eigen = Object.keys(SPECIES).filter((k) => SPECIES[k].home);
    const falsch = Object.keys(SPECIES).filter((k) => !!SP_GABEN[k] !== !!SPECIES[k].home);
    const ohne = eigen.filter((k) => {
      const c = derive(mk({ cls: 'fig', level: 5, species: k }), S.hb),
        x = featList(c.features),
        i = infoContent('sp', k).more;
      return [x, i].some((h) => !/class="gabe"/.test(h) || !/class="kehr"/.test(h) || h.split('class="medal"').length !== 2);
    });
    return (eigen.length === 12 && !falsch.length && !ohne.length) || [eigen.length, falsch, ohne];
  });
  await t('Sporenwolke, Seidenstaub, Schwanzfeger und Wurzelgriff gehen mit SL am Tisch an die SL', () => {
    const r = [];
    for (const [sp, id, viele] of [
      ['mykori', 'spores', 1],
      ['hxleaf', 'hx_grip', 1],
      ['hxsilk', 'hx_dust', 0],
      ['hxtail', 'hx_use_hxs_sweep', 0]
    ]) {
      const h = mk({ cls: 'fig', level: 5, species: sp }, { con: 14, dex: 14 });
      fight();
      h.play.localFight = false;
      turnReset(h);
      S.tgt = 'n:a';
      act(h, id);
      if (viele) document.querySelectorAll('#prompt [id^="scArea"]').forEach((x) => (x.checked = true));
      const b = document.querySelector('#prompt [data-act="scRes"][data-arg="sl"]');
      if (!b) return [sp, 'kein Knopf', pTxt()];
      XA.scRes(b, 'sl');
      const q = S.log.filter((x) => x.nq);
      if (q.length !== (viele ? 2 : 1) || q[0].secret !== true || !(q[0].nq.sv.dc >= 13)) return [sp, q];
      r.push(q[0].nq.c.l.join());
    }
    return r.join('|') === 'poisoned|||prone' || r;
  });
  await t('Sporenwolke: Vergiftet endet am Ende des nächsten Zuges des Mykori', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'mykori' });
    fight();
    h.play.localFight = false;
    S.tgt = 'n:a';
    act(h, 'spores');
    return S.sc?.dur === 'end' && S.sc.areaMax === 2 && turnSt(h).b === 1 && h.play.res.spores === 1;
  });
  await t('Trilaner: Schwanzfeger ohne Bonusaktion, einmal in jedem eigenen Zug', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxtail' }, { dex: 16 });
    act(h, 'hx_use_hxs_sweep');
    const a = [turnSt(h).b, h.play.res.hxs_sweep, /liegend/i.test(pTxt())];
    S.sc = null;
    orbPrompt('');
    act(h, 'hx_use_hxs_sweep');
    const b = h.play.res.hxs_sweep;
    turnReset(h);
    act(h, 'hx_use_hxs_sweep');
    return (a.join() === '0,1,true' && b === 1 && h.play.res.hxs_sweep === 2) || [a, b, h.play.res.hxs_sweep];
  });
  await t('Gratling: Stachelwehr 1W8, ab 5 2W8, ab 11 3W8, im Text und beim Wurf', () => {
    const r = [1, 5, 11].map((level) => {
      const h = mk({ cls: 'fig', level, species: 'hxbone' });
      act(h, 'hx_spikes');
      return [S.log[0].detail.match(/\dW8/)?.[0], derive(h, S.hb).features.find((f) => f.n === 'Stachelwehr').t.match(/\dW8/)[0]].join();
    });
    return r.join(' ') === '1W8,1W8 2W8,2W8 3W8,3W8' || r;
  });
  await t('Oculi: Vorteil auf Initiative', () => {
    const h = mk({ cls: 'wiz', level: 1, species: 'hxoculi' });
    return rollState('init', h).mode === 'adv' && rollState('init', mk({ cls: 'wiz', level: 1 })).mode === 'normal';
  });
  await t('Dämmerling: nach Schattenschritt Vorteil auf genau einen Angriff in diesem Zug', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'vesperkin' });
    act(h, 'vstep');
    const a = rollState('attack:str:melee', h).mode;
    d20(5, 'Hieb', { kind: 'attack:str:melee' });
    const b = rollState('attack:str:melee', h).mode;
    turnReset(h);
    act(h, 'vstep');
    turnReset(h);
    return (a === 'adv' && b === 'normal' && rollState('attack:str:melee', h).mode === 'normal') || [a, b];
  });
  await t('Brachar: Vorteil nur gegen das Ziel, das die eigenen Arme halten', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxferrali' }, { str: 16 });
    fight();
    h.play.localFight = false;
    turnReset(h);
    S.tgt = 'n:a';
    act(h, 'hx_fourgrab');
    XA.scRes(document.querySelector('#prompt [data-act="scRes"][data-arg="sl"]'), 'sl');
    const m = () => rollState('attack:str:melee', h).mode;
    const vorher = m();
    S.combat.npcs.forEach((n) => (n.cond = ['grappled']));
    const a = m();
    S.tgt = 'n:b';
    return (vorher === 'normal' && a === 'adv' && m() === 'normal') || [vorher, a, m(), h.play.hxGrab];
  });
  await t('Golem: Ruhender Kern macht stabil und stellt ihn zu Beginn des nächsten Zuges auf, einmal pro langer Rast', () => {
    const r = [];
    for (const speciesChoice of ['clay', 'ceramic', 'forged']) {
      const h = mk({ cls: 'fig', level: 5, species: 'hxgolem', speciesChoice });
      hpChange(h, 'dmg', h.play.hp);
      const a = [h.play.hp, h.play.stable, h.play.cond.includes('unconscious')];
      turnReset(h);
      const b = [h.play.hp, h.play.cond.length];
      hpChange(h, 'dmg', h.play.hp);
      const c = h.play.stable;
      turnReset(h);
      const d = h.play.hp;
      doRest(h, 'long', true, true);
      r.push([a, b, c, d, +h.play.res.hxsp_kern || 0].join());
    }
    return r.every((x) => x === '0,true,true,8,0,false,0,0') || r;
  });
  await t('Golem: ausserhalb des Kampfes steht er gleich wieder auf, bei massivem Schaden nicht', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxgolem' });
    h.play.localFight = false;
    hpChange(h, 'dmg', h.play.hp);
    const a = h.play.hp;
    const g = mk({ cls: 'fig', level: 5, species: 'hxgolem' });
    hpChange(g, 'dmg', 500);
    turnReset(g);
    return (a === 8 && g.play.dead && !(g.play.hp > 0)) || [a, g.play.dead, g.play.hp];
  });
  await t('Höhlenwanderer: Echogespür startet beim Initiativewurf, verbraucht eine Nutzung und gibt Vorteil auf GES-Rettungswürfe', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxrift' });
    d20(0, 'Initiative', { kind: 'init' });
    d20(0, 'Initiative', { kind: 'init' });
    const a = [turnSt(h).b, h.play.res.hxs_echo, rollState('save:dex', h).mode, rollState('save:con', h).mode];
    h.play.cond = ['deafened'];
    const b = rollState('save:dex', h).mode;
    h.play.cond = [];
    for (let i = 0; i < 10; i++) turnReset(h);
    return (a.join() === '0,1,adv,normal' && b === 'normal' && rollState('save:dex', h).mode === 'normal') || [a, b];
  });
  await t('Mykori: kurze Rast heilt ihn und am Tisch auch Gefährten, ohne Mykori niemanden', () => {
    const r = [];
    for (const [species, tisch] of [
      ['mykori', {}],
      ['human', { m: { char: 'Pilz', species: 'Mykori', level: 9 } }],
      ['human', { m: { char: 'Tot', species: 'Mykori', level: 9, dead: true } }],
      ['human', {}]
    ]) {
      const h = mk({ cls: 'fig', level: 5, species });
      h.play.localFight = false;
      h.play.hp = 1;
      S.camp = 'RAUM';
      S.table = tisch;
      doRest(h, 'short', true, true);
      r.push(h.play.hp - 1);
    }
    S.table = {};
    return (r[0] >= 4 && r[0] <= 9 && r[1] >= 5 && r[1] <= 10 && !r[2] && !r[3]) || r;
  });
  await t('Mykori: kurze Rast lässt volle TP in Ruhe, auch beim noch nie verletzten Helden', () => {
    const r = [null, 'max'].map((v) => {
      const h = mk({ cls: 'fig', level: 5, species: 'mykori' }),
        max = derive(h, S.hb).hpMax;
      h.play.localFight = false;
      h.play.hp = v === null ? null : max;
      doRest(h, 'short', true, true);
      return h.play.hp === null || h.play.hp === max;
    });
    return (r[0] && r[1]) || r;
  });
  await t('Initiative von Hand eintragen geht auch ohne eigenen Helden', () => {
    const old = [S.cur, S.combat, S.myInit, window.onerror];
    let err = '';
    window.onerror = (m) => (err = String(m));
    S.cur = null;
    S.combat = { id: 'kx', active: true, npcs: [], order: [], effects: [], t: 1 };
    const f = document.createElement('div');
    f.innerHTML = '<input id="initMan" value="12"><button data-act="initSet">Eintragen</button>';
    document.body.prepend(f);
    f.querySelector('button').click();
    const v = S.myInit && S.myInit.v;
    f.remove();
    [S.cur, S.combat, S.myInit, window.onerror] = old;
    return (v === 12 && !err) || [v, err];
  });
  await t('Feyri: Schutzversprechen ÜB-mal 1W6, ohne Aktion', () => {
    const h = mk({ cls: 'fig', level: 5, species: 'hxfey' });
    act(h, 'hx_vow');
    const x = S.log[0];
    return (x.label === 'Schutzversprechen' && x.total >= 1 && x.total <= 6 && h.play.res.hxs_vow === 1 && !turnSt(h).a && !turnSt(h).b && derive(h, S.hb).res.find((r) => r.k === 'hxs_vow').max === 3) || x;
  });
  await t('Seidling: Flügelschlag ab Stufe 1, ÜB-mal als Bonusaktion, ohne Gelegenheitsangriffe', () => {
    const r = [1, 5].map((level) => {
      const h = mk({ cls: 'fig', level, species: 'hxsilk' });
      act(h, 'hx_use_hxs_flap');
      const c = derive(h, S.hb);
      return [turnSt(h).b, h.play.res.hxs_flap, c.res.find((x) => x.k === 'hxs_flap').max, /keine Gelegenheitsangriffe/.test(S.log[0].detail)].join();
    });
    return r.join(' ') === '1,1,2,true 1,1,3,true' || r;
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
