/* Nutzertest 24.12. (NT-21 bis NT-26): Beute aus dem Abenteuer ohne SL-Hinweise und je Zeile ein Eintrag, Gegenstand nur einmal,
   offenes Handout bleibt offen, Handout-Titel ohne SL-Bedingung, Ansagen-Knopf in der Szene aktuell, gewürfelte Beute und EP.
   Aufruf: node tests/nutzertest-abenteuer.test.js (braucht index.html) */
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
    /* Held am Tisch, der die Beute empfängt; die SL ist dasselbe Gerät (UID wechselt nur die Rolle) */
    window.held = () => {
      const h = normChar(newChar({ name: 'Ilva', cls: 'fig', species: 'human' }));
      S.chars = { [h.id]: h };
      S.cur = h.id;
      h.inv = [];
      h.items = [];
      return h;
    };
    window.tisch = () => {
      UID = 'ich';
      const h = held();
      S.camp = 'RAUM';
      S.combat = null;
      S.table = { a: { char: 'Ilva', t: Date.now() }, b: { char: 'Borin', t: Date.now() } };
      S.meta = { dm: UID, gifts: [], handouts: [] };
      S.loot = S.gPre = S.gKeep = S.fightDone = S.lastFoes = S.xpDone = null;
      S.log = [];
      return h;
    };
    window.adv = (id, ch, sc) => {
      S.adv = id;
      advSetSt(id, (st) => Object.assign(st, { ch, sc }));
      S.view = 'adv';
      render();
    };
    window.pfad = (A, f) => {
      for (let c = 0; c < A.chapters.length; c++)
        for (let s = 0; s < A.chapters[c].scenes.length; s++) {
          const i = A.chapters[c].scenes[s].blocks.findIndex(f);
          if (i >= 0) return c + '.' + s + '.' + i;
        }
      return '';
    };
    window.empfang = (g) => {
      const h = tisch();
      h.play.camps = { RAUM: 1 };
      h.play.gifts = [];
      S.meta.dm = 'sl';
      S.meta.gifts = [Object.assign({ id: 'g' + Math.random(), to: 'all', from: 'sl', xp: 0, gm: 0, item: '', text: '', t: Date.now() }, g)];
      applyMeta();
      return h;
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
  await t('NT-83 Wertsachen aus der Beute: Rückfrage vor «an alle» auch nach Goldänderung und Empfängerwechsel', () => {
    tisch();
    S.view = 'camp';
    S.loot = { gm: 47, xp: 100, vals: [{ n: 'ein geschliffener Granat', v: 250 }], items: [], scroll: null, foes: [{}] };
    render();
    lootToForm();
    const F = (id) => document.getElementById(id);
    const wahlAn = (v) => {
      F('gTo').value = v;
      F('gTo').dispatchEvent(new Event('change', { bubbles: true }));
    };
    F('gGm').focus();
    F('gGm').value = '50';
    F('gGm').dispatchEvent(new Event('input', { bubbles: true }));
    wahlAn('b');
    const an = F('gText').value;
    wahlAn('all');
    const text = F('gText').value,
      gm = F('gGm').value;
    let fragen = 0;
    const c0 = window.confirm;
    window.confirm = () => (fragen++, false);
    XA.gift(document.querySelector('[data-act=gift]'), '');
    window.confirm = c0;
    const g = S.meta.gifts.at(-1);
    const r = [an, text, gm, fragen, g?.gm, g?.text || ''];
    return (fragen === 1 && !g?.text && an === 'ein geschliffener Granat (250 GM)' && text === 'ein geschliffener Granat (250 GM), Rest 1 GM') || r;
  });
  await t('NT-21 Beute aus dem Abenteuer: ohne Klammerhinweise, je Gegenstand eine Zeile, fragt vor «an alle»', () => {
    tisch();
    const A = advGet('krug');
    adv('krug', 'k2', '');
    XA.advLoot(null, pfad(A, (x) => x.t === 'loot' && /Riesenkrabben/.test(x.items.join())));
    const v = $('#gText').value,
      z = v.split('\n').length;
    let n = 0;
    window.confirm = () => (n++, false);
    document.querySelector('[data-act="gift"]').click();
    window.confirm = () => true;
    return (!/Sternepunkt|Gorm macht/.test(v) && /Riesenkrabben/.test(v) && z === 3 && n === 1 && !S.meta.gifts.length) || [v, z, n];
  });
  await t('NT-21 Empfang: je Zeile ein Eintrag, «Sieg über …» ist kein Gegenstand', () => {
    const a = empfang({ text: '12 Flaschen guter Wein\n2 Tränke der Heilung' }).inv.map((x) => x.n);
    const c = empfang({ text: 'Sieg über 2× Goblin', xp: 50 });
    return (a.join('|') === '12 Flaschen guter Wein|2 Tränke der Heilung' && !c.inv.length && c.xp === 50) || [a, c.inv, c.xp];
  });
  await t('NT-22 «Geben» füllt den Gegenstand nur einmal, der Name aus der Geschichte bleibt', () => {
    const probe = (id, name) => {
      tisch();
      const A = advGet(id),
        P = pfad(A, (x) => x.t === 'items' && x.rows.some((r) => r.name === name)),
        [c, s, i] = P.split('.'),
        row = A.chapters[c].scenes[s].blocks[i].rows.findIndex((r) => r.name === name);
      adv(id, A.chapters[c].id, A.chapters[c].scenes[s].id);
      const e = document.createElement('i');
      e.dataset.i = row;
      XA.advGive(e, P);
      return [$('#gItem').value, $('#gText').value];
    };
    const r = [probe('krug', 'Hildegards Deckel'), probe('machtader', 'Lichtmantel')];
    return (r[0].join() === 'krug-mimikenschild,' && r[1][0] === 'cloak-protection' && /Lichtmantel/.test(r[1][1])) || r;
  });
  await t('NT-23 ein offenes Handout bleibt offen, wenn die Zeitangabe weiterspringt', async () => {
    tisch();
    S.meta.dm = 'sl';
    S.meta.handouts = [{ id: 'h1', title: 'Brief', text: 'Lies mich', t: Date.now() - 121e3 }];
    S.view = 'camp';
    render();
    document.querySelector('details.ho').open = true;
    await new Promise((r) => setTimeout(r, 60));
    S.meta.handouts[0].t -= 60e3;
    paintCamp(true);
    render();
    return document.querySelector('details.ho').open || document.querySelector('details.ho').outerHTML;
  });
  await t('NT-24 der Titel eines Handouts verrät keine Bedingung', () => {
    tisch();
    const A = advGet('krug'),
      P = pfad(A, (x) => x.t === 'vorlese' && /Bei 5 Punkten/.test(x.title || '')),
      Q = pfad(A, (x) => x.t === 'vorlese' && /Die Vollmacht/.test(x.title || ''));
    S.adv = 'krug';
    XA.advHo(null, P);
    XA.advHo(null, Q);
    const l = S.meta.handouts.map((x) => x.title);
    return (l[0] && !/Punkten/.test(l[0]) && l[1] === 'Die Vollmacht') || l;
  });
  await t('NT-25 «Ansagen» erscheint und verschwindet, ohne die Szene neu zu öffnen', () => {
    tisch();
    S.adv = 'krug';
    S.view = 'adv';
    XA.advTab(null, 'ch:' + advGet('krug').chapters[1].id);
    const da = () => !!document.querySelector('#advAns [data-act="ansOpen"]');
    const r = [da()];
    S.table.a.ans = [{ id: 'x1', t: Date.now(), x: 'Ich lausche' }];
    paintCamp();
    r.push(da());
    S.meta.ansSeen = ['x1'];
    paintCamp();
    r.push(da());
    return r.join() === 'false,true,false' || [r, players()];
  });
  await t('NT-26 gewürfelte Beute geht beim Verteilen nicht verloren, EP nur einmal', () => {
    tisch();
    const L = () => ({ xp: 100, gm: 40, items: [], vals: [], scroll: null, foes: S.lastFoes });
    S.lastFoes = [{ mid: 'goblin', hp: 0, hpMax: 7 }];
    S.fightDone = { xp: 100, n: 1, names: 'Goblin', t: Date.now() };
    S.loot = L();
    S.view = 'camp';
    render();
    $('#gInsp').checked = true;
    XA.gift();
    const bleibt = !!S.loot;
    XA.fdXp();
    render();
    const ep1 = $('#gXp').value;
    XA.gift();
    render();
    lootToForm();
    render();
    const ep2 = $('#gXp').value,
      gm = $('#gGm').value;
    XA.gift();
    return (bleibt && ep1 === '50' && ep2 === '' && gm === '20' && !S.loot) || [bleibt, ep1, ep2, gm, S.loot];
  });
  await t('NT-41 von Hand getippter Betrag geht mit der nächsten Beute nicht nochmals mit', () => {
    tisch();
    S.view = 'camp';
    render();
    $('#gTo').value = 'a';
    $('#gGm').value = '10';
    XA.gift();
    paintCamp();
    $('#gGm').value = '10';
    XA.gift();
    paintCamp();
    $('#gText').value = 'Seil';
    XA.gift();
    const g = S.meta.gifts.map((x) => x.gm + x.text);
    return g.join() === '10,10,0Seil' || g;
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
