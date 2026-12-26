/* Nutzertest 25.12., fünfter Durchgang (NT-86 bis NT-101) und Entscheide des PO vom 25.12.: Trefferabfrage nach dem Öffnen,
   Arkanum, Niederstrecken, RK durch Zauber, SL-Zugkarte, eigene Klassen, Resistenzen aus dem SRD, Alleskönner.
   Aufruf: node tests/nutzertest-eigene.test.js (braucht index.html) */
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
  await t('NT-86 Eingetragener Treffer: nach dem Schliessen der App keine zweite Abfrage, ein offener kommt wieder', () => {
    mk({ cls: 'fig', level: 3 });
    fight();
    S.combat.hits = [
      { to: UID, by: 'Oger', amount: 7, t: 501, fight: 'k1' },
      { to: UID, by: 'Oger', amount: 9, t: 502, fight: 'k1' }
    ];
    hitDone({ fight: 'k1', t: 501 });
    sessionStorage.clear();
    S.hitSeen = {};
    hitCheck();
    const r = [S.hitPend?.t, (S.hitQ || []).length];
    return r.join() === '502,0' || r;
  });
  await t('NT-87 «Aktionen» wechselt auch aus dem Reiter «Zauber» zum Kampf', () => {
    mk({ cls: 'wiz', level: 5, cantrips: ['fire-bolt'] }, { int: 16 });
    S.view = 'sheet';
    S.mg = 'zauber';
    XA.turnGo();
    return S.mg === 'kampf' || S.mg;
  });
  await t('NT-88 Neues Fenster beginnt oben, dasselbe Fenster behält die Stelle', () => {
    mk({ cls: 'fig', level: 3 });
    const lang = '<p>Zeile</p>'.repeat(120),
      el = document.getElementById('prompt');
    orbPrompt('<div class="pr resolution-card"><b>Eins</b>' + lang + '</div>');
    el.scrollTop = 900;
    orbPrompt('<div class="pr resolution-card"><b>Eins</b>' + lang + '</div>');
    const same = el.scrollTop;
    orbPrompt('<div class="pr resolution-card"><b>Zwei</b>' + lang + '</div>');
    const r = [same > 500, el.scrollTop];
    orbPrompt('');
    return r.join() === 'true,0' || r;
  });
  await t('NT-89 Nach «Losspielen» führt ↶ nicht ins Erschaffen zurück', async () => {
    const h = mk({ cls: 'fig', level: 1, building: true });
    h.building = true;
    S.undo = [{ id: h.id, snap: '{}', after: '{}', label: 'x', t: 1 }];
    const bt = document.createElement('button');
    bt.dataset.act = 'view';
    bt.dataset.arg = 'sheet';
    bt.dataset.done = '1';
    document.body.appendChild(bt);
    bt.click();
    await new Promise((r) => setTimeout(r, 120));
    bt.remove();
    return (S.undo.length === 0 && !h.building) || [S.undo.length, h.building];
  });
  await t('NT-90 Vor dem ersten Kampfstand endet kein Effekt, danach schon', () => {
    const h = mk({ cls: 'fig', level: 3 });
    S.camp = 'RAUM';
    S.combatSeen = '';
    h.play.effCond = ['poisoned'];
    h.play.cond = ['poisoned'];
    effSyncMine();
    const a = h.play.cond.includes('poisoned');
    S.combatSeen = 'RAUM';
    effSyncMine();
    const r = [a, h.play.cond.includes('poisoned')];
    return r.join() === 'true,false' || r;
  });
  const arc = () => {
    const h = mk({ cls: 'wlk', level: 13 }, { cha: 18 });
    return h;
  };
  await p.evaluate('window.arcHero=' + arc.toString());
  await t('NT-91 Mystisches Arkanum ist ein wirkbarer Zauber mit einer Nutzung', () => {
    const h = arcHero();
    h.arcanum = { 6: 'circle-of-death', 7: 'finger-of-death' };
    const c = derive(h, S.hb),
      s = getSpell('circle-of-death');
    const vor = freeRes(c, s)?.k,
      sg = spellCtx(c, s.id).dc;
    castSpell(h, s.id, 6, 'free', 'arc6');
    orbPrompt('');
    S.sv = null;
    const r = [vor, sg === c.spell.dc, h.play.res.arc6, h.play.pact || 0, turnSt(h).a];
    return r.join() === 'arc6,true,1,0,1' || r;
  });
  await t('NT-92 Fehlendes Arkanum steht unter «noch offen» und führt zum Feld', () => {
    const h = arcHero();
    h.arcanum = { 6: 'circle-of-death' };
    const c = derive(h, S.hb),
      w = c.warn.filter((x) => /Arkanum/.test(x));
    const r = [w.length, w[0], warnTarget(c, w[0] || '').join()];
    return r.join('|') === '1|Mystisches Arkanum: Zauber für Grad 7 wählen.|4,a-arcanum' || r;
  });
  await t('NT-93 Niederstrecken ohne freie Bonusaktion: Hinweis wie bei anderen Bonusaktionen', () => {
    const h = mk({ cls: 'pal', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16, cha: 14 });
    const go = (used) => {
      turnReset(h);
      h.play.slots = {};
      if (used) turnSt(h).b = 1;
      weaponAttack(h, 0);
      if (!S.dp) return 'kein Treffer';
      S.dp.crit = S.dp.fumble = false;
      S.dp.smite = 1;
      document.getElementById('mini').innerHTML = '';
      dmgRoll(h);
      const x = /Bonusaktion schon verbraucht/.test(document.getElementById('mini').textContent);
      S.dp = S.applyPend = null;
      orbPrompt('');
      return x;
    };
    const r = [go(false), go(true)];
    return r.join() === 'false,true' || r;
  });
  await t('NT-95 Schild des Glaubens und Hast: +2 RK beim Ziel, nicht beim Wirker, endet mit dem Effekt', () => {
    const h = mk({ cls: 'cle', level: 5, prepared: ['shield-of-faith'] }, { wis: 16 }),
      a = ac(h);
    castSpell(h, 'shield-of-faith', 1);
    const solo = ac(h) - a;
    endConc(h.play);
    const weg = ac(h) - a;
    fight();
    S.combat.effects = [{ id: 'e1', name: 'Hast', src: 'p:x', tgt: 'p:' + UID, left: 5, spell: 'haste' }];
    effSyncMine();
    const ziel = ac(h) - a;
    S.combat.effects[0].tgt = 'p:x';
    effSyncMine();
    const r = [solo, weg, ziel, ac(h) - a];
    return r.join() === '2,0,2,0' || r;
  });
  await t('NT-102 Person festhalten endet beim Wirker, wenn das letzte Ziel sich befreit; mit weiterem Ziel nicht', () => {
    const run = (n) => {
      mk({ cls: 'fig', level: 3 });
      fight('n:a', false);
      const kind = ['a', 'b'].slice(0, n).map((x) => ({ id: 'k' + x, name: 'Person festhalten', src: 'p:x', tgt: 'n:' + x, left: 9, spell: 'hold-person-paralyzed', parent: 'w', save: { ab: 'wis', dc: 14, when: 'end' } }));
      S.combat.effects = [{ id: 'w', name: 'Person festhalten', src: 'p:x', tgt: '', left: 9, conc: true, spell: 'hold-person' }, ...kind];
      S.combat.rem = [{ id: 'r1', eff: 'ka', tgt: 'n:a', ab: 'wis', dc: 14, name: 'Person festhalten' }];
      remResolve('RAUM', 'k1', 'r1', true);
      return S.combat.effects.map((e) => e.id).join('+');
    };
    const r = [run(1), run(2)];
    return r.join() === ',w+kb' || r;
  });
  await t('NT-103 Schild des Glaubens ausserhalb des Kampfs: mit Mitspielern am Tisch fragt die App nach dem Ziel', () => {
    const run = (wahl) => {
      const h = mk({ cls: 'cle', level: 5, prepared: ['shield-of-faith'] }, { wis: 16 }),
        a = ac(h);
      S.camp = 'RAUM';
      S.table = { [UID]: { char: 'T' }, u2: { char: 'Ben' } };
      castSpell(h, 'shield-of-faith', 1);
      const vor = ac(h) - a;
      document.querySelector('#prompt [data-act="acFxSelf"]' + (wahl ? ':not([data-arg=""])' : '[data-arg=""]'))?.click();
      S.table = {};
      return vor + '/' + (ac(h) - a);
    };
    const r = [run(true), run(false)];
    return r.join() === '0/2,0/0' || r;
  });
  await t('PO 25.12. Magierrüstung stellt die RK um und endet mit der langen Rast; von Hand gesetzt bleibt sie', () => {
    const h = mk({ cls: 'wiz', level: 5, spells: ['mage-armor'], prepared: ['mage-armor'] }, { int: 16, dex: 14 }),
      a = ac(h);
    castSpell(h, 'mage-armor', 1);
    const an = ac(h);
    h.play.localFight = false;
    doRest(h, 'long');
    const aus = ac(h);
    h.mageArmor = true;
    doRest(h, 'long');
    const r = [a, an, aus, ac(h)];
    return r.join() === '12,15,12,15' || r;
  });
  await t('PO 25.12. Alleskönner zählt nicht für die Initiative, für ungeübte Proben schon', () => {
    const h = mk({ cls: 'brd', level: 5 }, { dex: 14 }),
      c = derive(h, S.hb);
    const r = [c.init, /Alleskönner/.test(JSON.stringify(c.initParts))];
    return r.join() === '2,false' || r;
  });
  await t('PO 25.12. Resistenzen aus dem SRD: Höllenhund, Skelett, Geist; eigene Monster weiter aus dem Text', () => {
    const f = (m, d) => npcDmgMod(m, d).sug;
    const r = [f('hell-hound', 'Feuer'), f('skeleton', 'Wucht'), f('skeleton', 'Hieb'), f('ghost', 'Schall'), f('ghost', 'nekrotisch'), f('swarm-of-rats', 'Stich'), f('goblin', 'Feuer')];
    return (r.join() === '0,2,1,0.5,0,0.5,1' && /Immun gegen Feuer/.test(mobSaveRow('hell-hound', 'x'))) || r;
  });
  await t('PO 25.12. Jeder Eintrag der Tabelle gehört zu einem Gegner und nennt gültige Schadensarten', () => {
    const ok = 'Säure Kälte Feuer Blitz Gift Schall Nekrotisch Gleissend Psychisch Energie Wucht Hieb Stich'.split(' ');
    const bad = Object.entries(MOB_DMG).filter(([k, d]) => !BESTIARY[k] || Object.entries(d).some(([x, v]) => !'irv'.includes(x) || v.split(' ').some((y) => !ok.includes(y))));
    return bad.length === 0 || bad;
  });
  await t('PO 25.12. Rückfrage nach dem Auslöser nur ohne SL am Tisch', () => {
    const run = (dm) => {
      const h = mk({ cls: 'cle', level: 5 }, { wis: 16 });
      fight();
      S.meta.dm = dm;
      h.play.conc = { id: 'spirit-guardians', name: 'Geisterwächter' };
      h.play.conc.ongoing = { id: 'spirit-guardians', grade: 3, dc: 14, mod: 3, type: 'gleissend', seen: [], key: null, camp: S.camp, fightId: 'k1' };
      XA.ongoingResolve(null, 'spirit-guardians');
      const n = asked.filter((x) => /Gültiger Auslöser/.test(x)).length;
      S.sv = null;
      orbPrompt('');
      return n;
    };
    const r = [run('sl'), run(null)];
    return r.join() === '0,1' || r;
  });
  await t('NT-96 SL-Karte: Zustand und Rettungswurf am Zugende stehen dort, fälliger Wurf bleibt zuoberst', () => {
    mk({ cls: 'fig', level: 3 });
    fight('n:a', false);
    S.combat.npcs[0].cond = ['paralyzed'];
    S.combat.effects = [{ id: 'e1', name: 'Monster festhalten', src: 'p:x', tgt: 'n:a', left: 5, spell: 'hold-monster', save: { ab: 'wis', dc: 15, when: 'end' } }];
    const k = npcTurnBox(S.combat, { id: 'a' });
    S.combat.rem = [{ id: 'r1', eff: 'e1', tgt: 'n:a', ab: 'wis', dc: 15, name: 'Monster festhalten' }];
    const q = typeof npcRemBox === 'function' ? npcRemBox() : '';
    const r = [/Gelähmt: keine Aktionen/.test(k), /Am Zugende WEI-Rettungswurf SG 15/.test(k), /Goblin a: Rettungswurf fällig/.test(q), /data-act="remRes"/.test(q)];
    return r.every(Boolean) || r;
  });
  await t('NT-97 Blutpreis: TP statt Blutladung, einmal pro Zug, nie auf 0', () => {
    const h = mk({ cls: 'bw', level: 5 }, { con: 16 });
    h.play.res = { blood: 3 };
    h.play.hp = 30;
    h.play.temp = 4;
    turnRun(h, 'f:bwprice');
    const a = [h.play.hp, h.play.res.blood, h.play.temp];
    turnRun(h, 'f:bwprice');
    const b2 = [h.play.hp, h.play.res.blood];
    turnReset(h);
    onceMap(h).bw_price = 0;
    h.play.hp = 7;
    turnRun(h, 'f:bwprice');
    const r = [...a, ...b2, h.play.hp];
    return r.join() === '23,2,4,23,2,7' || r;
  });
  await t('NT-98 Fluchmarke versetzen und Roten Faden übertragen kosten keine Nutzung', () => {
    const h = mk({ cls: 'fk', level: 5 }, { cha: 16 });
    h.play.res = { mark: 1 };
    turnRun(h, 'f:fkmove');
    const a = [h.play.res.mark, turnSt(h).b];
    const g = mk({ cls: 'bw', level: 5 }, { con: 16 });
    g.play.res = { blood: 1 };
    turnRun(g, 'f:bwfadenmove');
    const r = [...a, g.play.res.blood, turnSt(g).b];
    return r.join() === '1,1,1,1' || r;
  });
  await t('NT-99 Roter Faden zählt auch bei der Blutlanze, einmal pro Zug', async () => {
    const h = mk({ cls: 'bw', level: 5 }, { con: 16 });
    Math.random = () => 0.7;
    bloodLance(h);
    await new Promise((r) => setTimeout(r, rollHoldMs() + 80));
    const box = document.getElementById('saFaden');
    if (!box) return 'kein Feld: ' + pTxt();
    box.checked = true;
    saHit();
    const l = S.log.find((x) => /Blutlanze.*Schaden/.test(x.label));
    const r = [/inkl\. Roter Faden/.test(l.detail), l.groups.length, !!onceUsed(h, 'xd_bwfaden')];
    S.sa = null;
    orbPrompt('');
    return r.join() === 'true,2,true' || [r, l.detail];
  });
  await t('NT-100 Schmerzensecho und Fluch der Vergeltung: Schaden geht als Anfrage an die SL, Ziel ist der Angreifer', () => {
    const h = mk({ cls: 'bw', level: 5, opts: ['echo'] }, { con: 16 });
    const set = derive(h, S.hb).optSets.find((o) => o.cls === 'bw');
    if (!(set.use || set.chosen).includes('echo')) return 'Ritus nicht gewählt: ' + JSON.stringify(set.chosen);
    fight('n:b');
    S.tgt = 'n:a';
    optUse(h, set.key, 'echo');
    const q = S.log.find((x) => x.nq);
    return (q && q.nq.id === 'b' && q.nq.a > 0 && /nekrotisch/i.test(JSON.stringify(q))) || [q, S.log.slice(0, 3)];
  });
  await t('NT-104 Neuer Held am Tisch bekommt schon die erste Gruppenrast und die erste Belohnung', () => {
    const run = (alt) => {
      const h = mk({ cls: 'fig', level: 3 });
      h.play.localFight = false;
      S.camp = 'RAUM';
      S.meta = { dm: 'sl', mercy: {}, gifts: [], ...(alt ? { rest: { id: 'alt', kind: 'long', t: 1 } } : {}) };
      queueMe();
      h.play.hp = 1;
      S.meta.rest = { id: 'neu', kind: 'long', t: Date.now() };
      S.meta.gifts = [{ id: 'g1', to: 'all', from: 'sl', xp: 50, t: Date.now() + 5 }];
      applyMeta();
      orbPrompt('');
      return (h.play.hp > 1) + '/' + (+h.xp || 0);
    };
    const r = [run(true), run(false)];
    return r.join() === 'true/50,true/50' || r;
  });
  await t('NT-105 Runen und Module: Schaden, Rettungswurf und Zustand gehen als Anfrage an die SL', () => {
    const run = (cls, k, wahl) => {
      const h = mk({ cls, level: 5, opts: [k] }, { int: 18 });
      const set = derive(h, S.hb).optSets.find((o) => o.cls === cls);
      h.play[cls === 'rk' ? 'runeActive' : 'moduleActive'] = [k];
      fight();
      S.tgt = 'n:a';
      optUse(h, set.key, k);
      const el = document.getElementById('prompt'),
        txt = el.textContent,
        o = S.sv || S.sc;
      const x = [o?.ab, o?.dc, o?.type || (o?.conds || []).join(), /Goblin a/.test(txt) && /Goblin b/.test(txt)].join('/');
      S.sv = S.sc = null;
      orbPrompt('');
      return x;
    };
    const r = [run('rk', 'donner'), run('ma', 'flamme'), run('ma', 'haft'), run('ma', 'blend')];
    return r.join() === 'KON/15/Schall/true,GES/15/Feuer/true,GES/15/restrained/true,KON/15/blinded/true' || r;
  });
  await t('NT-106 Schockhandschuh: waffenloser Schlag macht 1W8 + INT Blitz, die Zelle würfelt keinen Schaden', () => {
    const h = mk({ cls: 'ma', level: 5, opts: ['schock'] }, { int: 18, str: 8 });
    h.play.moduleActive = ['schock'];
    const a = derive(h, S.hb).attacks.find((x) => x.unarmed),
      set = derive(h, S.hb).optSets.find((o) => o.cls === 'ma');
    fight();
    optUse(h, set.key, 'schock');
    const r = [a.dmg, a.dtype, S.log.filter((x) => /Schaden/.test(x.label)).length];
    return r.join() === '1W8+4,Blitz,0' || r;
  });
  await t('NT-107 Rückstossdämpfer und Mentale Barriere senken den offenen Treffer', () => {
    const run = (cls, f) => {
      const h = mk({ cls, level: 5, opts: ['daempfer'] }, { int: 18 });
      if (cls === 'ma') h.play.moduleActive = ['daempfer'];
      fight('n:a');
      hitPrompt({ by: 'Oger', amount: 40, dtype: 'Wucht', cid: h.id, to: UID, t: 900, fight: 'k1' });
      f(h);
      const n = S.hitPend?.amount;
      S.hitPend = null;
      orbPrompt('');
      return n < 40 && n > 15;
    };
    const r = [run('ma', (h) => optUse(h, derive(h, S.hb).optSets.find((o) => o.cls === 'ma').key, 'daempfer')), run('hxmind', (h) => turnRun(h, 'f:hx_psi_barrier'))];
    return r.join() === 'true,true' || r;
  });
  await t('NT-107 Wandelpanzer senkt den offenen Treffer ebenfalls', () => {
    const h = mk({ cls: 'hxform', level: 5 }, { con: 18 });
    h.play.hxForms = ['Panzer'];
    fight('n:a');
    hitPrompt({ by: 'Oger', amount: 40, dtype: 'Wucht', cid: h.id, to: UID, t: 901, fight: 'k1' });
    turnRun(h, 'f:hx_form_panzer');
    const n = S.hitPend?.amount;
    S.hitPend = null;
    orbPrompt('');
    return (n < 40 && n > 15) || n;
  });
  await t('NT-108 Überladung: nach einer Waffenrune ein Angriff mit Vorteil, nur gegen dasselbe Ziel, erst ab Stufe 6', () => {
    const run = (level, ziel) => {
      /* F1-02 (Grossprüfung 26.12.): Überladung gehört laut Text nur den Kriegsrunen, der Held braucht diese Tradition */
      const h = mk({ cls: 'rk', level, sub: 'war', opts: ['glut'] }, { int: 18 });
      h.play.runeActive = ['glut'];
      fight();
      S.tgt = 'n:a';
      optUse(h, derive(h, S.hb).optSets.find((o) => o.cls === 'rk').key, 'glut');
      orbPrompt('');
      S.tgt = ziel;
      const hat = () => rollState('attack:str').adv.includes('Überladung');
      const vor = hat();
      d20(5, 'Hieb', { kind: 'attack:str' });
      return vor + '/' + hat();
    };
    const r = [run(6, 'n:a'), run(6, 'n:b'), run(5, 'n:a')];
    return r.join() === 'true/false,false/false,false/false' || r;
  });
  await t('NT-109 Marionettenhieb: im Trefferfenster wählbar, nur vom Träger, einmal je Aktion', () => {
    const run = (origin, puppe) => {
      const h = mk({ cls: 'hxthread', level: 5, sub: 'marionette' }, { int: 18 });
      return saFadenDie(h, { sid: 'hx_thread', origin, puppe })?.die || '-';
    };
    const r = [run('carrier'), run('self'), run('carrier', true)];
    return r.join() === '1W6,-,-' || r;
  });
  await t('NT-110 Zustände aus Runen und Modulen enden zur rechten Zeit, die Bindungsrune mit Rettungswurf am Zugende', () => {
    const run = (dur) => {
      mk({ cls: 'ma', level: 5 });
      fight();
      const me = 'p:' + UID,
        n = S.combat.npcs.find((x) => 'n:' + x.id === 'n:a');
      condApply({ conds: ['restrained'], dur, ab: 'WEI', dc: 15, tgt: 'n:a', label: 'Probe' }, n, me, '');
      let c = S.combat;
      const seq = [me, 'n:a', 'n:b', me, 'n:a', 'n:b'];
      for (let i = 0; i + 1 < seq.length; i++) {
        c = Object.assign({}, c, effTick(c, seq[i], seq[i + 1], 1 + Math.floor(i / 3)));
        if (!(c.effects || []).length) return seq[i] + '>' + seq[i + 1] + '#' + i;
      }
      return 'bleibt/' + (c.rem || []).length;
    };
    const r = ['next', 'end', 'tgt', 'min'].map(run),
      me = 'p:' + UID;
    return r.join() === ['n:b>' + me + '#2', me + '>n:a#3', 'n:a>n:b#1', 'bleibt/1'].join() || r;
  });
  await t('NT-101 Texteingabe vor einer Ja/Nein-Frage: beim Wiederholen des Klicks nicht nochmals fragen', () => {
    mk({ cls: 'fig', level: 3 });
    let n = 0,
      got = null;
    window.prompt = () => (n++, '2');
    const alt = window.confirm;
    window.confirm = ynEcht;
    ynRun(() => {
      const x = (typeof ynPrompt === 'function' ? ynPrompt : window.prompt)('Welches Ziel?', '');
      if (window.confirm('Ist es in Reichweite?')) got = x;
    });
    document.querySelector('#ynDlg [data-yn="1"]').click();
    window.confirm = alt;
    return (n === 1 && got === '2') || [n, got];
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
