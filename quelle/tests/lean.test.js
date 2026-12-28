/* Lean-Prüfung 27.12. (PO «für den Spieler angenehmer: schauen, suchen, finden, steuern, ohne dass Sachen verloren gehen»).
   Aufruf: node tests/lean.test.js (braucht index.html; Gegenprobe mit FC_TEST_HTML) */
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


  await p.evaluate(() => {
    window.tisch = (o, base) => {
      const h = mk(o, base);
      fight();
      h.play.localFight = false;
      turnReset(h);
      S.tgt = 'n:a';
      S.view = 'sheet';
      S.mg = 'kampf';
      render();
      return h;
    };
    window.seite = (h, mg) => {
      S.view = 'sheet';
      S.mg = mg;
      render();
      return h;
    };
    window.sicht = (el) => !!el && el.checkVisibility() && el.getBoundingClientRect().height > 0;
    window.mit = (v, fn) => {
      const old = Math.random;
      Math.random = () => v;
      try {
        return fn();
      } finally {
        Math.random = old;
      }
    };
    window.CLE = { cls: 'cle', level: 5, sub: 'life', cantrips: ['sacred-flame', 'light'], spells: ['bless', 'cure-wounds', 'healing-word', 'hold-person', 'aid', 'spirit-guardians'] };
  });
  /* ---------- Kampf ---------- */
  await t('Ressourcenpunkt im eigenen Zug: Zweiter Atem heilt und kostet die Bonusaktion', () => {
    const h = tisch({ cls: 'fig', level: 3, sub: 'champ' }, { con: 14 });
    h.play.hp = 5;
    render();
    document.querySelector('[data-act="pip"][data-path="res.sw"]').click();
    const c = cur().play;
    return (c.res.sw === 1 && c.hp > 5 && turnSt(cur()).b === 1) || [c.res.sw, c.hp, turnSt(cur()).b];
  });
  await t('Ressourcenpunkt: Kampfrausch beginnt wirklich, Fluchmarke wird gesetzt', () => {
    let h = tisch({ cls: 'bar', level: 3 });
    document.querySelector('[data-act="pip"][data-path="res.rage"]').click();
    const r = [!!cur().play.raging, turnSt(cur()).b];
    h = tisch({ cls: 'fk', level: 5, sub: 'blade' }, { cha: 16 });
    document.querySelector('[data-act="pip"][data-path="res.mark"]').click();
    r.push(cur().play.res.mark, turnSt(cur()).b, hxMarked(cur(), 'fk', 'n:a'));
    return r.join() === 'true,1,1,1,true' || r;
  });
  await t('Ressourcenpunkt ausserhalb des Kampfs und beim Zurücknehmen: zählt nur', () => {
    const h = mk({ cls: 'bar', level: 3 });
    h.play.localFight = false;
    seite(h, 'kampf');
    const pip = () => document.querySelector('[data-act="pip"][data-path="res.rage"]');
    pip().click();
    const a = [cur().play.res.rage, !!cur().play.raging];
    pip().click();
    a.push(cur().play.res.rage);
    return a.join() === '1,false,0' || a;
  });
  await t('Offener zweiter Angriff: Aktion zeigt «noch 1 Angriff» statt «verbraucht»', () => {
    const h = tisch({ cls: 'fig', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16 });
    const pill = () => document.querySelector('.turnblk .tpill[data-arg="a"]');
    const frei = pill().textContent;
    mit(0.5, () => weaponAttack(h, 1));
    S.dp = null;
    orbPrompt('');
    render();
    const mitte = [pill().textContent, pill().classList.contains('used')];
    mit(0.5, () => weaponAttack(cur(), 1));
    S.dp = null;
    orbPrompt('');
    render();
    const x = [/frei/.test(frei), /noch 1 Angriff/.test(mitte[0]), mitte[1], /verbraucht/.test(pill().textContent), pill().classList.contains('used')];
    return x.join() === 'true,true,false,true,true' || [x, frei, mitte, pill().textContent];
  });
  await t('Ansage steht unter den Angriffen und sendet weiterhin', () => {
    tisch({ cls: 'fig', level: 3, weapons: [{ w: 'longsword' }] });
    const an = document.querySelector('.ansbox'),
      at = document.querySelector('.atks .rb');
    const unten = sicht(an) && an.getBoundingClientRect().top > at.getBoundingClientRect().top;
    document.getElementById('ansX').value = 'Ich werfe Sand';
    document.querySelector('[data-act="ansSend"]').click();
    return (unten && /Ich werfe Sand/.test(document.querySelector('.ansmine')?.textContent || '')) || [unten];
  });
  await t('Erster Angriff steht mindestens 80 px höher als vorher (723 px)', () => {
    tisch({ cls: 'fig', level: 3, weapons: [{ w: 'greatsword' }] }, { str: 16 });
    scrollTo(0, 0);
    const y = Math.round(document.querySelector('.atks .rb').getBoundingClientRect().top);
    return y <= 643 || y;
  });
  await t('Waffe vor waffenlosem Schlag: Aktionsfenster und Gelegenheitsangriff', () => {
    const h = tisch({ cls: 'fig', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16 });
    const o = turnOpts(derive(h, S.hb));
    const a = o.filter((x) => /^atk:/.test(x.id)).map((x) => x.n),
      g = o.filter((x) => /^oa:/.test(x.id)).map((x) => x.n);
    return (a[0] === 'Langschwert' && /Waffenlos/.test(a[a.length - 1]) && /Langschwert/.test(g[0])) || [a, g];
  });
  await t('Trefferfenster: fremde Zusatzwürfel hinter ＋, «Verwerfen» ruhig unter «Verfehlt»', () => {
    const h = tisch({ cls: 'fig', level: 5, weapons: [{ w: 'longsword' }] }, { str: 16 });
    mit(0.5, () => weaponAttack(h, 1));
    if (!document.querySelector('#prompt .dp-card, #prompt [data-act="dpRoll"]')) renderDmgPrompt();
    const d = document.querySelector('#prompt details.bext');
    const zu = !!d && !d.open && !sicht(d.querySelector('[data-act="boostAtk"]'));
    d?.querySelector('summary').click();
    const auf = sicht(d?.querySelector('[data-act="boostAtk"]'));
    const m = document.querySelector('#prompt [data-act="dpMiss"]').getBoundingClientRect(),
      v = document.querySelector('#prompt [data-act="dpCancel"]').getBoundingClientRect();
    return (zu && auf && v.top >= m.bottom) || [zu, auf, m.bottom, v.top];
  });
  await t('«Gegner neben mir» nur mit Fernangriff oder Zaubern, und nie versteckt, wenn an', () => {
    const da = () => !!document.querySelector('.turnblk [data-act="adjFoe"]');
    const r = [];
    tisch({ cls: 'fig', level: 3, weapons: [{ w: 'longsword' }] });
    r.push(da());
    S.adjFoe = true;
    render();
    r.push(da());
    tisch({ cls: 'fig', level: 3, weapons: [{ w: 'longbow' }] });
    r.push(da());
    tisch(CLE, { wis: 16 });
    r.push(da());
    return r.join() === 'false,true,true,true' || r;
  });
  await t('Kurztexte enden an der Wortgrenze', () => {
    const h = tisch({ cls: 'fk', level: 5, sub: 'blade', opts: ['schwaeche', 'stolpern', 'offenbarung'] }, { cha: 16 });
    const L = (derive(h, S.hb).optSets || []).flatMap((o) => (o.chosen || []).map((k) => o.items.find((i) => i.k === k)?.text)).filter(Boolean);
    const x = L.map((s) => cutWord(s, 85));
    return (L.length > 0 && x.every((s, i) => s === L[i] || (/ …$/.test(s) && L[i].startsWith(s.slice(0, -2)) && /\s/.test(L[i][s.length - 2])))) || x;
  });
  /* ---------- Zauber ---------- */
  await t('Zauberkarte: kurzes «Wirken», Grad nur bei höherem Platz, einzeilige Namen unter 70 px', () => {
    const h = mk(CLE, { wis: 16 });
    h.play.localFight = false;
    seite(h, 'zauber');
    const kn = (id) => document.querySelector('#spellsBlk [data-act="castSp"][data-id="' + id + '"]').textContent;
    const a = kn('bless');
    /* lange Namen dürfen umbrechen; gemessen wird die typische Karte (vorher 76 px und mehr) */
    const hs = [...document.querySelectorAll('#spellsBlk details.spell')].map((d) => d.getBoundingClientRect().height).sort((x, y) => x - y);
    const hoch = hs[Math.floor(hs.length / 2)];
    h.play.slots = { 1: 4 };
    render();
    const b = kn('bless');
    return (a === 'Wirken' && b === 'Wirken · Grad 2' && hoch < 70) || [a, b, hoch];
  });
  await t('Zauber suchen: Bonusaktion und Konzentration finden, Zähler nur beim Suchen', () => {
    const h = mk(CLE, { wis: 16 });
    h.play.localFight = false;
    seite(h, 'zauber');
    const q = document.getElementById('sheetSpellQ'),
      n = () => [...document.querySelectorAll('[data-sheet-spell]')].filter((x) => !x.hidden).map((x) => x.querySelector('b').textContent);
    const z0 = document.getElementById('sheetSpellCount').textContent;
    const su = (s) => {
      q.value = s;
      q.dispatchEvent(new Event('input', { bubbles: true }));
      return n();
    };
    const bo = su('Bonusaktion'),
      ko = su('konz');
    return (z0 === '' && bo.includes('Heilendes Wort') && !bo.includes('Segnen') && ko.includes('Segnen') && !ko.includes('Wunden heilen')) || [z0, bo, ko];
  });
  await t('Von der Zauberseite direkt zum Vorbereiten, der freie Zauberangriff bleibt erhalten', () => {
    const h = mk(CLE, { wis: 16 });
    h.play.localFight = false;
    seite(h, 'zauber');
    const frei = sicht([...document.querySelectorAll('#spellsBlk [data-kind="attack:spell"]')][0]);
    document.querySelector('#spellsBlk .prepl').click();
    return (frei && S.view === 'build' && S.step === 4) || [frei, S.view, S.step];
  });
  await t('Aktionsfenster: Zauber nach Grad geordnet, ohne Platz grau mit Grund', () => {
    const h = tisch({ cls: 'wiz', level: 5, cantrips: ['fire-bolt'], spells: ['fireball', 'magic-missile', 'web'], prepared: ['fireball', 'magic-missile', 'web'] }, { int: 16 });
    const sp = () => turnOpts(derive(h, S.hb)).filter((o) => /^sp:/.test(o.id) && o.cost === 'a');
    const L = sp().map((o) => (/Grad (\d)/.exec(o.sub) || [0, 0])[1]);
    const vorher = sp().some((o) => o.empty);
    h.play.slots = { 1: 4, 2: 3, 3: 2 };
    const leer = sp().filter((o) => o.empty),
      trick = sp().find((o) => o.id === 'sp:fire-bolt');
    return (L.join() === [...L].sort().join() && !vorher && leer.length >= 3 && leer.every((o) => /kein Platz frei/.test(o.sub)) && !trick.empty) || [L, vorher, leer.length];
  });
  await t('Heilen: Gegner eingeklappt, aber noch wählbar', () => {
    const h = tisch(CLE, { wis: 16 });
    S.table = { sp: { char: 'Mira', name: 'Anna', hp: 4, hpMax: 20, init: { cid: 'k1', v: 9 } } };
    mit(0.5, () => castSpell(h, 'cure-wounds', 1));
    const g = document.querySelector('#prompt .healfoe');
    const frei = [...document.querySelectorAll('#prompt [data-act="healGo"]')].filter(sicht).map((x) => x.textContent);
    g?.querySelector('summary').click();
    const auf = [...(g?.querySelectorAll('[data-act="healGo"]') || [])].filter(sicht).length;
    return (!!g && !frei.some((x) => /Goblin/.test(x)) && frei.some((x) => /Mira/.test(x)) && auf === 2) || [frei, auf];
  });
  await t('Magisches Geschoss: gewähltes Ziel vorbelegt, −/+ verteilt nie mehr als vorhanden', () => {
    const h = tisch({ cls: 'wiz', level: 5, spells: ['magic-missile'], prepared: ['magic-missile'] }, { int: 16 });
    castSpell(h, 'magic-missile', 1);
    const v = () => S.sv.keys.map((_, i) => +document.getElementById('missile' + i).value);
    const i = S.sv.keys.indexOf('n:a'),
      j = S.sv.keys.indexOf('n:b');
    const a = v();
    const plus = document.querySelector('[data-act="misStep"][data-arg="' + j + ':1"]');
    plus.click();
    const b = v();
    plus.click();
    plus.click();
    plus.click();
    const c = v();
    return (a[i] === 3 && a[j] === 0 && b[i] === 2 && b[j] === 1 && c[i] === 0 && c[j] === 3) || [a, b, c];
  });
  /* ---------- Finden ---------- */
  await t('Suche: alle Filter am Handy erreichbar (nichts links abgeschnitten)', () => {
    mk({ cls: 'fig', level: 1 });
    openSearch();
    const r = [...document.querySelectorAll('.srchcats')].map((e) => Math.round(e.firstElementChild.getBoundingClientRect().left - e.getBoundingClientRect().left));
    S.modal = null;
    document.getElementById('modal').hidden = true;
    return r.every((x) => x >= 0) || r;
  });
  await t('Suche: Fertigkeit, Heiltrank und genauer Name stehen zuoberst', () => {
    const e = (q) => srchRun(q, '', '')[0];
    const r = [e('Wahrnehmung').sub, e('Heiltrank').id, e('Trank der Heilung').id];
    return (/Fertigkeit/.test(r[0]) && r[1] === 'potion-heal' && r[2] === 'potion-heal') || r;
  });
  await t('Ausrüstung zeigt Getragenes und führt zum Ändern', () => {
    const h = mk({ cls: 'fig', level: 3, armor: 'chainmail', shield: true });
    h.play.localFight = false;
    seite(h, 'gear');
    const w = document.querySelector('.worn');
    const tx = w?.textContent || '';
    w?.querySelector('[data-act="gostep"]').click();
    return (/Kettenpanzer/.test(tx) && /Schild/.test(tx) && tx.includes('RK ' + derive(h, S.hb).ac) && S.view === 'build' && S.step === 5) || [tx, S.view, S.step];
  });
  await t('Notizen stehen vor dem Fragebogen, beides ist da', () => {
    const h = mk({ cls: 'fig', level: 3 });
    seite(h, 'notiz');
    const n = document.querySelector('[data-bind="notes"]'),
      g = document.querySelector('.story');
    return (sicht(n) && sicht(g) && n.getBoundingClientRect().top < g.getBoundingClientRect().top) || false;
  });
  await t('Untere Leiste füllt die ganze Breite', () => {
    seite(mk({ cls: 'fig', level: 3 }), 'kampf');
    const b = [...document.querySelectorAll('#bnav .bn button')].map((x) => x.getBoundingClientRect());
    return innerWidth - b[b.length - 1].right < 6 || b.map((x) => x.right);
  });
  /* ---------- Heldenbau ---------- */
  await t('Klerikerin ohne Paket, Rüstung und Waffe gilt nicht als fertig; mit Paket schon', () => {
    const h = mk(CLE, { wis: 16 });
    h.building = true;
    const f = () => buildOpen(derive(h, S.hb)).some((o) => /Startausrüstung/.test(o.t));
    const a = f();
    h.armor = 'chainmail';
    const b = f();
    h.armor = 'none';
    h.building = false;
    return (a && !b && !f()) || [a, b, f()];
  });
  await t('«Weiter» ist am Handy ohne Scrollen erreichbar', () => {
    const h = mk({ cls: 'fig', level: 1 });
    h.building = true;
    S.view = 'build';
    S.step = 0;
    render();
    scrollTo(0, 0);
    const r = document.querySelector('.stepnav .btn:not(.ghost)').getBoundingClientRect(),
      n = document.querySelector('#bnav').getBoundingClientRect();
    return (r.top > 0 && r.bottom <= n.top + 1) || [r.top, r.bottom, n.top];
  });
  await t('Eigene Klasse über die Suche finden: «Maschinist» bietet die erweiterte Auswahl an', () => {
    const h = mk({ cls: 'fig', level: 1 });
    h.building = true;
    S.rules = { homeview: false };
    S.view = 'build';
    S.step = 0;
    render();
    const q = document.getElementById('buildClassQ');
    q.value = 'Maschinist';
    q.dispatchEvent(new Event('input', { bubbles: true }));
    const c = document.getElementById('buildClassQCount');
    const tx = c.textContent;
    c.querySelector('[data-act="homeView"]')?.click();
    const da = [...document.querySelectorAll('[data-act="setCls"]')].some((x) => /Maschinist/.test(x.textContent));
    return (/erweiterten Auswahl/.test(tx) && da) || [tx, da];
  });
  await t('Gesperrte Module stehen eingeklappt am Ende, keines fehlt', () => {
    const h = mk({ cls: 'ma', level: 2 }, { int: 16 });
    h.building = true;
    S.view = 'build';
    S.step = 3;
    render();
    const o = derive(h, S.hb).optSets.find((x) => x.key === 'modules');
    const all = [...document.querySelectorAll('[data-act="toggle"][data-path="' + o.path + '"]')];
    const zu = all.filter((x) => x.closest('.lateo'));
    return (all.length === o.items.length && zu.length === o.items.filter((i) => i.min > o.lvl).length && zu.length > 0 && !document.querySelector('.lateo').open) || [all.length, zu.length];
  });
  await t('Bearbeiten: Titel «Held bearbeiten», unten «Fertig», eine Sprungleiste', () => {
    const h = mk({ cls: 'fig', level: 3 });
    h.building = false;
    seite(h, 'kampf');
    document.querySelector('.smore [data-act="edit"]').click();
    const tx = document.querySelector('#view h1').textContent,
      f = document.querySelector('.stepnav [data-act="editDone"]');
    const steps = sicht(document.querySelector('.build .steps'));
    f?.click();
    return (/Held bearbeiten/.test(tx) && !!f && !steps && S.view === 'sheet') || [tx, !!f, steps, S.view];
  });
  /* ---------- Tisch ---------- */
  await t('Tisch im Kampf: Gruppe zugeklappt, Tipp öffnet, Gefallene öffnen von selbst', () => {
    mk({ cls: 'fig', level: 3 });
    S.table = { sp: { char: 'Mira', name: 'Anna', hp: 4, hpMax: 20, init: { cid: 'k1', v: 9 } } };
    fight('n:a', false);
    S.view = 'camp';
    render();
    const d = () => document.querySelector('.partyd');
    const r = [d().open];
    d().querySelector('summary').click();
    r.push(d().open);
    d().open = false;
    S.table.sp.dead = true;
    campHeadPaint();
    r.push(d().open);
    S.table.sp.dead = false;
    S.combat = null;
    render();
    r.push(d().open);
    return r.join() === 'false,true,true,true' || r;
  });
  await t('Tisch: «Probe anfordern» steht vor Stimmung, Rast und Beute, nichts fehlt', () => {
    mk({ cls: 'fig', level: 3 });
    S.camp = 'RAUM';
    S.meta = { dm: UID, mercy: {} };
    S.table = { sp: { char: 'Mira', name: 'Anna', hp: 4, hpMax: 20 } };
    S.view = 'camp';
    render();
    const y = (q) => document.querySelector('#dmTools ' + q)?.getBoundingClientRect().top;
    const r = [y('.chkreq'), y('.tdm'), y('[data-k="rest"]'), y('[data-k="gift"]')];
    return (r.every((x) => x > 0) && r[0] < Math.min(r[1], r[2], r[3])) || r;
  });
  await t('SL im Kampf: «am Zug» steht im Kasten des Gegners statt dreimal, Spieler sehen es weiter', () => {
    mk({ cls: 'fig', level: 3 });
    fight('n:a', false);
    S.view = 'camp';
    render();
    const box = () => document.querySelector('#fightBox').textContent;
    const li = document.querySelector('.order li[aria-current="true"]');
    const r = [/Goblin a ist am Zug/.test(box()), /Am Zug: /.test(box()), li?.className.includes('now'), sicht(li?.querySelector('.tag.now'))];
    fight('n:a', true);
    render();
    r.push(/Am Zug: Goblin a/.test(box()), sicht(document.querySelector('.order .tag.now')));
    return r.join() === 'true,false,true,false,true,true' || r;
  });
  /* ---------- PO 27.12. «alles gemäss Empfehlung» ---------- */
  await t('Im Kampf fällt nur die Namenskarte weg: Vorteil, Rast-Menü und Umbenennen bleiben; danach ist sie zurück', () => {
    const h = tisch({ cls: 'fig', level: 3 });
    const who = () => sicht(document.querySelector('.shead .who'));
    const r = [who(), sicht(document.querySelector('.sctl [data-act="mode"][data-arg="adv"]')), sicht(document.querySelector('.smore>summary'))];
    document.querySelector('.smore>summary').click();
    r.push(sicht(document.querySelector('.smore [data-act="renameHero"]')));
    S.combat = null;
    S.camp = '';
    h.play.localFight = false;
    render();
    r.push(who());
    return r.join() === 'false,true,true,true,true' || r;
  });
  await t('Gefüllt sind Angriff und gesetzter Vorteil, nicht «Normal» und «Wirken»', () => {
    const h = tisch({ ...CLE, weapons: [{ w: 'mace' }] }, { wis: 16 });
    const voll = (q) => {
      const c = getComputedStyle(document.querySelector(q));
      return c.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor);
    };
    const r = [voll('.sctl [data-arg="normal"]'), voll('.atks .rb')];
    S.mode = 'adv';
    render();
    r.push(voll('.sctl [data-arg="adv"]'));
    S.mode = 'normal';
    seite(h, 'zauber');
    r.push(voll('.btn.cast'));
    return r.join() === 'false,true,true,false' || r;
  });
  await t('Ausrüstung: Kataloge zu, Tipp öffnet, bleiben beim Neuzeichnen offen, Hinzufügen geht; im Heldenbau offen', () => {
    S.dmOpen = {};
    const h = mk({ cls: 'fig', level: 3 });
    h.play.localFight = false;
    seite(h, 'gear');
    const q = () => sicht(document.getElementById('gearCatalogQ')),
      i = () => sicht(document.getElementById('itemCatalogQ'));
    const r = [q(), i()];
    const d = [...document.querySelectorAll('.addgear')];
    d.forEach((x) => x.querySelector('summary').click());
    r.push(q(), i());
    return new Promise((ok) =>
      setTimeout(() => {
        render();
        r.push(q(), i());
        const n = (cur().inv || []).length;
        document.querySelector('[data-act="invNew"]').click();
        r.push((cur().inv || []).length - n, q());
        S.dmOpen = {};
        h.building = true;
        S.view = 'build';
        S.step = 5;
        render();
        r.push(!!document.getElementById('gearCatalogQ') && !document.querySelector('.addgear'));
        h.building = false;
        ok(r.join() === 'false,false,true,true,true,true,1,true,true' || r);
      }, 60)
    );
  });
  /* Generalprobe 27.12.: würfeln und gleich danach die Aktionsliste öffnen */
  await t('Würfelmeldung verdeckt keinen Knopf der Aktionsliste', () => {
    const h = mk({ cls: 'fig', level: 3 });
    h.play.localFight = true;
    seite(h, 'kampf');
    d20(2, 'Initiative');
    const da = !document.getElementById('toast').hidden;
    document.querySelector('[data-act="tPick"][data-arg="b"]').click();
    const weg = document.getElementById('toast').hidden,
      offen = S.modal === 'turn';
    d20(2, 'Wurf danach');
    const wieder = !document.getElementById('toast').hidden;
    S.modal = null;
    document.getElementById('modal').hidden = true;
    return (da && offen && weg && wieder) || [da, offen, weg, wieder];
  });
  await t('Gewürfelter Zauberangriff lässt sich auch bei 0 TP abschliessen (wie bei Waffen)', async () => {
    const h = mk({ cls: 'wiz', level: 3, cantrips: ['fire-bolt'] });
    spellAttack(h, { name: 'Feuerpfeil', id: 'fire-bolt' }, 1, '1W10', '', 'Feuer', 5);
    for (let i = 0; i < 60 && !document.querySelector('#prompt [data-act="saHit"]'); i++)
      await new Promise((r) => setTimeout(r, 50));
    S.sa.fumble = false;
    h.play.hp = 0;
    const da = !!document.querySelector('#prompt [data-act="saHit"]');
    saHit();
    const l = S.log.find((x) => /^Feuerpfeil: Schaden/.test(x.label));
    S.sa = null;
    orbPrompt('');
    return (da && !!l) || [da, S.log.slice(0, 3).map((x) => x.label)];
  });
  await t('Neuer Runenmeister: keine unlösbare Warnung zur Prägung', () => {
    const h = mk({ cls: 'rk', level: 1, opts: ['schutz', 'glut'] });
    const c = derive(h, S.hb),
      r = c.optSets.find((o) => o.key === 'runes');
    return (r.active.length === 1 && !c.warn.some((w) => /Runenprägung/.test(w))) || [r.active, c.warn];
  });
  await t('Doppelte Fertigkeit aus Hintergrund und Volk: Sprung zur Wahl beim Volk', () => {
    const ziel = (o) => {
      const c = derive(mk(o), S.hb),
        w = c.warn.find((x) => /doppelt/.test(x));
      return w ? [w, ...warnTarget(c, w)] : [];
    };
    const bg = Object.keys(BACKGROUNDS).find((k) => (BACKGROUNDS[k].skills || []).includes('ins'));
    const volk = ziel({ cls: 'brd', species: 'elf', bg, speciesSkill: 'ins' });
    const klasse = ziel({ cls: 'wiz', species: 'elf', speciesSkill: 'ins', classSkills: ['ins', 'arc'] });
    return (volk[2] === 'a-spskill' && klasse[2] === 'a-skills') || [bg, volk, klasse];
  });
  await t('Doppelter Zaubertrick aus Volk und Magie-Eingeweihter: Sprung zum Talent, bei der Klasse zu den Tricks', () => {
    const c = (names, w) => warnTarget({ optSets: [], classes: [], sp: { name: 'Tiefling' }, cls: { name: 'Kleriker' },
      spell: { classes: names.map((name) => ({ name })) },
      feats: [{ slot: 'bg', f: { name: 'Magie-Eingeweihter (Kleriker)', mi: 'cle' } }, { slot: 'asi', lv: 4, f: { name: 'Magie-Eingeweihter (Magier)', mi: 'wiz' } }] }, w);
    const x = (a, b) => 'Zauber «Thaumaturgie» doppelt (' + a + ', ' + b + '): eine der Wahlen ändern.';
    const h = mk({ cls: 'fig', species: 'tiefling', bg: 'acolyte' });
    h.mi = { bg: { cantrips: ['thaumaturgy', 'light'], spell: 'bless' } };
    const d = derive(h, S.hb), w = d.warn.find((y) => /Thaumaturgie» doppelt/.test(y));
    const r = [
      w ? warnTarget(d, w).join() : d.warn,
      c(['Kleriker'], x('Kleriker', 'Magie-Eingeweihter (Kleriker)')).join(),
      c([], x('Tiefling', 'Magie-Eingeweihter (Magier)')).join()
    ];
    return r.join(' ') === '1,a-mi-bg 4,a-cantrips 2,a-mi-asi4' || r;
  });
  await t('Neuladen im Heldenbau: weiter am selben Schritt; Bearbeiten und fremde Werte nicht', () => {
    const h = mk({ cls: 'fig' });
    const neu = () => { S.view = 'heroes'; S.step = 0; resumeLoad(); return S.view + S.step; };
    h.building = true;
    S.view = 'build';
    S.step = 3;
    render();
    const a = neu();
    const roh = JSON.parse(localStorage.getItem('hb_resume'));
    localStorage.setItem('hb_resume', JSON.stringify(Object.assign({}, roh, { st: 99 })));
    const b = neu();
    localStorage.setItem('hb_resume', JSON.stringify(roh));
    delete h.building;
    const c = neu();
    S.view = 'build';
    S.step = 2;
    S.edit = null;
    render();
    const d = JSON.parse(localStorage.getItem('hb_resume')).st;
    S.edit = null;
    return [a, b, c, d].join() === 'build3,build0,heroes0,3' || [a, b, c, d];
  });
  await t('Doppeltipp auf «Löschen» löscht den Helden nicht, bewusstes Bestätigen schon', async () => {
    const h = mk({ cls: 'fig' }),
      k = (a) => document.querySelector('[data-act="' + a + '"][data-arg="' + h.id + '"]').click();
    S.view = 'heroes';
    render();
    k('askDel');
    k('delChar');
    const a = !!S.chars[h.id];
    await new Promise((r) => setTimeout(r, 750));
    k('delChar');
    return (a && !S.chars[h.id]) || [a, !!S.chars[h.id]];
  });
  await t('TP folgen dem Maximum beim Bearbeiten, Verwerfen und Kampf schenken nichts', () => {
    const h = mk({ cls: 'sor', level: 3 }, { con: 14 });
    const m0 = derive(h, S.hb).hpMax;
    S.edit = null;
    S.view = 'build';
    S.step = 0;
    h.play.hp = m0 - 5;
    render();
    h.sub = 'draconic';
    commit();
    const a = h.play.hp - m0;
    h.sub = '';
    commit();
    const b = h.play.hp - m0;
    h.sub = 'draconic';
    commit();
    document.querySelector('[data-act="editDrop"]').click();
    const c = h.play.hp - m0;
    S.view = 'build';
    S.edit = null;
    h.play.hp = 0;
    render();
    h.sub = 'draconic';
    commit();
    const d = h.play.hp;
    h.sub = '';
    commit();
    h.play.hp = 5;
    S.combat = { active: true, npcs: [], players: {}, order: [] };
    hpFollowMax(h);
    h.sub = 'draconic';
    hpFollowMax(h);
    const e = h.play.hp;
    S.combat = null;
    S.edit = null;
    S.view = 'sheet';
    return [a, b, c, d, e].join() === '-2,-5,-5,0,5' || [a, b, c, d, e];
  });
  await t('Werte: Attribute und Fertigkeiten vor den Grundwerten, alle Abschnitte da', () => {
    const h = mk({ cls: 'fig', level: 3 });
    h.play.localFight = false;
    seite(h, 'werte');
    const y = ['.abil', '.skills', '.kwerte', '.dl'].map((s) => document.querySelector('#view ' + s)?.getBoundingClientRect().top);
    return y.every((v, i) => v > 0 && (!i || v > y[i - 1])) || y;
  });
  if (errors.length) {
    fail++;
    console.log('✘ Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  }
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
