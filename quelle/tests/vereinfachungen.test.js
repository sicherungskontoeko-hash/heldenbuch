/* Vereinfachungen V1 bis V7 (PO 24.12.): Flächenzauber gemeinsam bestätigen, Tischkopf im Kampf zugeklappt, «Weiter» schliesst einen klaren Fehlschlag ab, gewürfelte Beute
   steht gleich im Formular, Begegnungsplaner nach dem Einsetzen leer, «Kampf beginnen» öffnet die Gegnerwahl, Probe ohne Auswahl für alle.
   Aufruf: node tests/vereinfachungen.test.js (braucht index.html) */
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
    window.tisch = (npcs) => {
      UID = 'sl';
      S.chars = {};
      S.cur = null;
      S.camp = 'RAUM';
      S.meta = { dm: 'sl', gifts: [], chk: [] };
      S.table = {
        sl: { char: '?', t: Date.now() },
        a: { char: 'Mira', cls: 'wiz', hp: 20, hpMax: 20, ac: 12, t: Date.now() },
        b: { char: 'Borin', cls: 'fig', hp: 20, hpMax: 20, ac: 16, t: Date.now() }
      };
      S.combat = npcs ? { id: 'k1', active: true, round: 1, turn: 'n:x', npcs, t: 1, init: {} } : null;
      S.loot = S.gPre = S.gKeep = S.lastFoes = S.enc = S.npcA = S.fightDone = S.xpDone = null;
      S.chkTo = S.srTo = [];
      S.encRes = S.encSur = S.campHd = false;
      S.log = [];
      S.modal = null;
      $('#modal').hidden = true;
      orbPrompt('');
      S.view = 'camp';
      render();
    };
    window.gob = (id, n) => ({ id, mid: 'goblin', name: n, hp: 7, hpMax: 7, v: 15, dex: 2 });
    window.da = (q) => {
      const e = document.querySelector(q);
      return !!e && e.getClientRects().length > 0;
    };
    window.tipp = (q) => document.querySelector(q).click();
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

  await t('V2 Tischkopf: im Kampf eine Zeile, «⋯» zeigt alles, nach dem Kampf wie vorher', () => {
    const teile = ['.mename', '#dmBox', '.shead [data-act="campShare"]', '.shead [data-act="campLeave"]', '.invbar'];
    const zu = () => teile.map((q) => da('.camp ' + q)).join();
    tisch();
    const ohne = [zu(), da('.chmore')];
    S.combat = { id: 'k1', active: true, round: 1, turn: 'n:x', npcs: [gob('x', 'Goblin')], t: 1, init: {} };
    paintCamp();
    const kampf = [zu(), da('.chmore'), da('#campStat .cstat')];
    tipp('.chmore');
    const offen = zu();
    paintCamp();
    const bleibt = zu();
    S.combat = null;
    paintCamp();
    const r = [ohne, kampf, offen, bleibt, zu(), da('.chmore')];
    const ja = 'true,true,true,true,true',
      nein = 'false,false,false,false,false';
    return JSON.stringify(r) === JSON.stringify([[ja, false], [nein, true, true], ja, ja, ja, false]) || r;
  });
  await t('V3 «Weiter» schliesst nur einen klaren Fehlschlag ab', () => {
    const lauf = (total) => {
      tisch([gob('x', 'Goblin 1'), { ...gob('y', 'Goblin 2'), v: 10 }]);
      S.npcA = { name: 'Goblin 1: Biss', nat: 9, total, dmg: '1W6', dtype: 'Stich', tgt: 'p:b', fightId: 'k1' };
      npcPrompt();
      tipp('[data-act="turnEnd"]');
      return [S.combat.turn, !!S.npcA?.name, S.log.some((x) => x.total === 'verfehlt')].join();
    };
    const r = [lauf(12), lauf(18)];
    return (/^(?!n:x).*,false,true$/.test(r[0]) && /^(?!n:x).*,true,false$/.test(r[1])) || r;
  });
  await t('V4 gewürfelte Beute steht gleich im Formular, Getipptes bleibt', () => {
    tisch([
      { ...gob('x', 'Goblin 1'), hp: 0 },
      { ...gob('y', 'Goblin 2'), hp: 0 }
    ]);
    $('#gText').value = 'Seil';
    tipp('[data-act="lootRoll"]');
    const f = () => [$('#gXp').value, +$('#gGm').value, $('#gText').value];
    const a = f(),
      soll = Math.floor(S.loot.gm / 2);
    S.loot = { ...S.loot, items: ['potion-heal', 'bag-holding'].filter((k) => MAGIC_ITEMS[k]) };
    const it = S.loot.items[0];
    S.lootSel = null;
    paintCamp(true);
    tipp('[data-act="lootItem"]');
    const b = $('#gItem').value;
    tipp('[data-act="lootRoll"]');
    const c = f();
    tipp('[data-act="gift"]');
    const g = S.meta.gifts[0];
    const ok =
      a[0] === '50' &&
      a[1] === soll &&
      a[2].split('\n')[0] === 'Seil' &&
      b === it &&
      c[0] === '50' &&
      c[2].split('\n')[0] === 'Seil' &&
      g?.xp === 50 &&
      g.gm === c[1] &&
      !S.loot &&
      !document.querySelector('[data-act="lootFill"]');
    return ok || [a, soll, b, it, c, g];
  });
  await t('V5 Begegnungsplaner nach dem Einsetzen leer, auch «Verstärkung» und «überrascht»', () => {
    tisch([gob('x', 'Goblin 1')]);
    S.enc = { name: 'Rudel', mobs: [{ mid: 'wolf', n: 2 }], lv: 3, np: 4 };
    S.encRes = S.encSur = true;
    encPlanner();
    tipp('#modal [data-act="encGo"]');
    const n = S.combat.npcs.length;
    const r = [n, S.enc.mobs.map((x) => x.mid + x.n).join(), S.enc.name, S.enc.lv, S.enc.np, S.encRes, S.encSur];
    return r.join('|') === '3|1||3|4|false|false' || r;
  });
  await t('V6 «Kampf beginnen» öffnet bei der SL ohne Helden die Gegnerwahl', () => {
    tisch();
    tipp('#fightBox [data-act="fightStart"]');
    const a = [S.combat?.active, S.modal, da('#modal [data-act="encGo"]')];
    tisch();
    S.meta.dmPlays = true;
    render();
    tipp('#fightBox [data-act="fightStart"]');
    const b = [S.combat?.active, S.modal === 'enc'];
    return (a.join() === 'true,enc,true' && b.join() === 'true,false') || [a, b];
  });
  await t('V7 Probe ohne Auswahl gilt für alle, ein Name wählt nur diesen', () => {
    tisch();
    S.chkOpen = true;
    paintCamp();
    const an = () => [...document.querySelectorAll('.chkreq .chip.on')].map((x) => x.textContent.trim()).join();
    const a = an();
    tipp('[data-act="chkSend"]');
    tipp('[data-act="chkTo"][data-arg="a"]');
    const b = an();
    tipp('[data-act="chkSend"]');
    const to = S.meta.chk.map((x) => x.to.join('+')).join();
    /* gewählter Held inzwischen weg: nicht still alle fragen */
    S.chkTo = ['weg'];
    tipp('[data-act="chkSend"]');
    return (a === 'alle' && b === 'Mira' && to === 'a+b,a' && S.meta.chk.length === 2) || [a, b, to, S.meta.chk.length];
  });
  /* V1: Flächenzauber */
  await p.evaluate(() => {
    window.anf = (id, o = {}) => {
      window.__t = (window.__t || Date.now()) + 1;
      dmgReqIncoming(
        { uid: 'a', char: 'Mira', rolls: [] },
        {
          label: 'Feuerball',
          t: window.__t,
          nq: { id, f: 'k1', a: 21, ty: 'Feuer', sv: { ab: 'GES', dc: 14, h: 1 }, ...o }
        }
      );
      S.dmgLock = 0;
    };
    window.feld = () => {
      tisch(['x', 'y', 'z'].map((i, k) => ({ ...gob(i, 'Goblin ' + (k + 1)), hp: 40, hpMax: 40 })));
      S.dmgQ = [];
      S.dmgPend = S.dmgGrp = null;
      localStorage.removeItem('hb_dmgdone_RAUM');
    };
    window.pt = () => (promptOpen() ? $('#prompt').innerText : '');
    window.tps = () => S.combat.npcs.map((n) => n.hp).join();
  });
  await t('V1 SL: drei Anfragen eines Zaubers, ein Fenster, eine Buchung', () => {
    feld();
    ['x', 'y', 'z'].forEach((i) => anf(i));
    const soll = S.dmgQ.map((h) => 40 - (h.svr.save === 'fail' ? 21 : 10)).join(),
      rev = S.combat.rev || 0,
      n = document.querySelectorAll('#prompt .sv-res').length;
    let buchungen = 0;
    const o = hpSaveCombat;
    window.hpSaveCombat = (...a) => (buchungen++, o(...a));
    tipp('#prompt [data-arg="all"]');
    window.hpSaveCombat = o;
    const r = [n, tps() === soll, buchungen, S.dmgQ.length, pt()];
    /* dieselben Anfragen nochmals (Neuladen): nichts doppelt */
    window.__t -= 3;
    ['x', 'y', 'z'].forEach((i) => anf(i));
    return (r.join('|') === '3|true|1|0|' && tps() === soll && !S.dmgQ.length) || [r, soll, tps(), rev];
  });
  await t('V1 SL: «Einzeln» zeigt wie bisher jeden Gegner für sich', () => {
    feld();
    ['x', 'y'].forEach((i) => anf(i));
    tipp('#prompt [data-arg="solo"]');
    const a = [!!document.querySelector('#prompt [data-arg="0.5"]'), S.dmgQ.length, /Goblin 1/.test(pt())];
    tipp('#prompt [data-act="dmgReq"][data-arg="x"]');
    return (a.join() === 'true,2,true' && S.dmgQ.length === 1 && tps() === '40,40,40') || [a, S.dmgQ.length, tps()];
  });
  await t('V1 SL: anderer Zauber, anderer Absender oder Waffenschaden bleiben getrennt', () => {
    feld();
    anf('x');
    anf('y', { a: 9 });
    anf('z', { sv: undefined });
    anf('x');
    return (!document.querySelector('#prompt .sv-res') && S.dmgQ.length === 4) || [pt(), S.dmgQ.length];
  });
  await t('V1 SL: scheitert das Speichern, bleiben alle Anfragen offen', () => {
    feld();
    ['x', 'y'].forEach((i) => anf(i));
    const o = hpSaveCombat;
    window.hpSaveCombat = () => false;
    tipp('#prompt [data-arg="all"]');
    window.hpSaveCombat = o;
    return (S.dmgQ.length === 2 && tps() === '40,40,40' && !dmgDoneHas(S.dmgQ[0].k)) || [S.dmgQ.length, tps()];
  });
  await t('V1 SL: nachträglich eintreffendes Ziel, alter Tipp löst nichts aus', () => {
    feld();
    anf('x');
    const einzeln = !document.querySelector('#prompt .sv-res');
    anf('y');
    S.dmgLock = Date.now() + 500;
    const n = document.querySelectorAll('#prompt .sv-res').length;
    tipp('#prompt [data-arg="all"]');
    const zu = tps();
    S.dmgLock = 0;
    tipp('#prompt [data-arg="all"]');
    return (einzeln && n === 2 && zu === '40,40,40' && tps() !== zu && !S.dmgQ.length) || [einzeln, n, zu, tps()];
  });
  await t('V1 SL: Zustand auf mehrere Gegner mit einem Tipp', () => {
    feld();
    const c = { l: ['paralyzed'], x: '', k: '', e: '', s: 'hold-person', d: '' };
    ['x', 'y', 'z'].forEach((i) => anf(i, { a: 0, ty: '', sv: { ab: 'WEI', dc: 14, h: 0 }, c }));
    const soll = S.dmgQ.map((h) => h.svr.save === 'fail').join(),
      n = document.querySelectorAll('#prompt .sv-res').length;
    tipp('#prompt [data-arg="all"]');
    const ist = S.combat.npcs.map((x) => npcConds(x).includes('paralyzed')).join();
    return (n === 3 && ist === soll && !S.dmgQ.length && !pt()) || [n, soll, ist, S.dmgQ.length, pt()];
  });
  await t('V1 Spieler: Gegner ankreuzen, nur die angekreuzten gehen an die SL', () => {
    feld();
    UID = 'a';
    const h = normChar(newChar({ name: 'Mira', cls: 'wiz', level: 5, species: 'human' }));
    S.chars = { [h.id]: h };
    S.cur = h.id;
    S.tgt = 'n:x';
    S.table.a.init = { cid: 'k1', v: 12 };
    S.combat.turn = 'p:a';
    saveDmg({ label: 'Feuerball', expr: '8W6', ab: 'GES', dc: 14, half: true, type: 'Feuer', areaMax: 40 });
    const k = [...document.querySelectorAll('#prompt input[type=checkbox]')];
    const a = k.map((x) => x.checked).join(),
      hoch = Math.min(...k.map((x) => x.closest('label').getBoundingClientRect().height));
    k[2].click();
    S.log = [];
    tipp('#prompt [data-arg="areaSl"]');
    const ids = S.log.filter((x) => x.nq).map((x) => x.nq.id);
    return (a === 'true,false,false' && hoch >= 44 && ids.sort().join() === 'x,z') || [a, hoch, ids];
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
