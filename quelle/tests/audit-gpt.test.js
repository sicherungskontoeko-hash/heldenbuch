/* ChatGPT-Audit 8.12. (PO: nur Nötiges und Wichtiges): GPT-04/09 Mitteilungen und SL-Hinweise unabhängig von der
   Würfelfreigabe, GPT-01 Ziel-ID, GPT-02 richtiger Treffer beim Abfangen, GPT-03 offene Treffer nach Neuladen,
   GPT-12/13 Export (Zauber aus derive, verbleibende Ressourcen), PO: «Wurf verbessern» nur noch über ＋.
   Aufruf: node tests/audit-gpt.test.js [index.html] */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => r.abort());
  await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
  let pass = 0,
    fail = 0;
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
    window.mk = (o = {}) => {
      const h = normChar(newChar(Object.assign({ cls: 'fig', level: 3 }, o)));
      h.name = o.name || 'Kerr';
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'sheet';
      S.log = [];
      S.hitPend = null;
      S.hitQ = [];
      S.hitSeen = {};
      UID = 'me';
      S.camp = 'raum';
      S.meta = { dm: 'sl' };
      S.table = { me: { char: h.name }, sl: { char: 'SL' }, u2: { char: 'Kerr' } };
      S.combat = { id: 'f1', active: true, turn: 'p:me', round: 1, npcs: [], hits: [] };
      orbPrompt('');
      render();
      return h;
    };
  });

  /* ---- GPT-04 / GPT-09 ---- */
  await t('GPT-04: Würfelfreigabe aus – Heilung an Mitspieler geht raus, gewöhnlicher Wurf nicht', () => {
    mk();
    S.share = false;
    S.secret = false;
    pushLog({ label: 'Probe', total: 12, sides: 20, nat: 10 });
    pushLog({ label: 'Heilendes Wort → Kerr', total: 7, detail: 'Heilung für Kerr – bitte …', share: true, pub: 'all', to: 'u2' });
    const r = meDoc().rolls;
    return (r.length === 1 && r[0].to === 'u2' && !r[0].secret && /Heilung für Kerr/.test(r[0].detail)) || r;
  });
  await t('GPT-04: «nur bei der SL» – Mitteilung an Mitspieler bleibt lesbar (nicht geheim), Würfe geheim', () => {
    mk();
    S.share = true;
    S.secret = true;
    pushLog({ label: 'Probe', total: 12, sides: 20, nat: 10 });
    pushLog({ label: 'Bardische Inspiration → Kerr', total: 'W6', detail: 'Inspiration für Kerr · W6 – …', share: true, pub: 'all', to: 'u2' });
    const r = meDoc().rolls;
    const insp = r.find((x) => /Inspiration/.test(x.label)),
      roll = r.find((x) => x.label === 'Probe');
    return (insp && !insp.secret && roll && roll.secret) || r;
  });
  await t('GPT-09: SL-Hinweis «⚠» erreicht die SL auch ohne Würfelfreigabe, verdeckt', async () => {
    const h = mk();
    h.play.localFight = true;
    S.share = false;
    ruleNote(h, 'Zweite Bonusaktion', 'Nur eine Bonusaktion pro Zug.');
    await new Promise((r) => setTimeout(r, 20));
    const r = meDoc().rolls;
    return (r.length === 1 && r[0].secret && /^⚠ Regel locker/.test(r[0].label)) || r;
  });
  await t('GPT-04: Tischeingang übernimmt «to» bereinigt', () => {
    const d = playerDoc({ char: 'X', rolls: [{ label: 'a', detail: 'b', total: 1, t: 5, to: 'u2' }, { label: 'c', t: 6, to: 7 }] });
    return (d.rolls[0].to === 'u2' && !('to' in d.rolls[1])) || d.rolls;
  });

  /* ---- GPT-01 ---- */
  await t('GPT-01: Mitteilung mit Ziel-ID nur beim adressierten Gerät, auch bei gleichem Namen', () => {
    const h = mk();
    const r = (to) => ({ label: 'x', total: 'W6', detail: 'Inspiration für Kerr · W6 – nach …', t: Date.now() + Math.random(), ...(to ? { to } : {}) });
    inspIncoming({ char: 'Pip' }, r('anderes'));
    const notMine = !h.play.binsp;
    inspIncoming({ char: 'Pip' }, r('me'));
    const mine = !!h.play.binsp;
    delete h.play.binsp;
    h.name = 'Umbenannt';
    inspIncoming({ char: 'Pip' }, r('me'));
    const byId = !!h.play.binsp;
    delete h.play.binsp;
    inspIncoming({ char: 'Pip' }, r(''));
    const oldByName = !h.play.binsp; /* ohne ID: Name zählt, «Umbenannt» ≠ «Kerr» */
    return (notMine && mine && byId && oldByName) || { notMine, mine, byId, oldByName };
  });
  await t('GPT-01: Heilung mit fremder Ziel-ID wird nicht angeboten', () => {
    mk();
    healIncoming({ char: 'Sera' }, { label: 'Heilendes Wort → Kerr', total: 5, detail: 'Heilung für Kerr – bitte …', t: Date.now(), to: 'u2' });
    const a = !S.hitPend;
    healIncoming({ char: 'Sera' }, { label: 'Heilendes Wort → Kerr', total: 5, detail: 'Heilung für Kerr – bitte …', t: Date.now() + 1, to: 'me' });
    return (a && S.hitPend && S.hitPend.heal && S.hitPend.amount === 5) || { a, pend: S.hitPend };
  });

  /* ---- GPT-02 ---- */
  await t('GPT-02: Abfangen trifft den Treffer mit dem gemeldeten Schaden, der andere bleibt', () => {
    const h = mk();
    hitPrompt({ by: 'Ghul', amount: 8, cid: h.id, to: 'me', t: 1 });
    hitPrompt({ by: 'Vampir', amount: 5, cid: h.id, to: 'me', t: 2 });
    interceptIncoming({ char: 'Gorm' }, { label: 'Abfangen', total: 3, detail: 'Abfangen für Kerr · 3 verhindert · 1W6[1]+2 · 3 Schaden verhindert; Verbündeter erleidet noch 2 · 3 …', t: 9, to: 'me' });
    const a = S.hitPend.amount,
      b = S.hitQ[0].amount;
    return (a === 8 && b === 2) || { a, b };
  });
  await t('GPT-02: mehrdeutig (zwei gleiche Treffer) – nichts automatisch geändert', () => {
    const h = mk();
    hitPrompt({ by: 'Ghul 1', amount: 5, cid: h.id, to: 'me', t: 1 });
    hitPrompt({ by: 'Ghul 2', amount: 5, cid: h.id, to: 'me', t: 2 });
    interceptIncoming({ char: 'Gorm' }, { label: 'Abfangen', total: 3, detail: 'Abfangen für Kerr · 3 verhindert · x · 3 Schaden verhindert; Verbündeter erleidet noch 2 · …', t: 9, to: 'me' });
    return (S.hitPend.amount === 5 && S.hitQ[0].amount === 5) || [S.hitPend.amount, S.hitQ[0].amount];
  });

  /* ---- GPT-03 ---- */
  await t('GPT-03: offene Treffer kommen nach dem Neuladen wieder, eingetragene nicht', () => {
    const h = mk();
    try {
      localStorage.removeItem('hb_hit_f1'); /* NT-86: Merker seit 25.12. je Gerät statt je Sitzung */
    } catch (e) {}
    S.combat.hits = [
      { by: 'Ghul', amount: 4, to: 'me', t: 101 },
      { by: 'Ghul', amount: 6, to: 'me', t: 102 }
    ];
    hitCheck();
    const first = S.hitPend && S.hitPend.amount === 4 && S.hitQ.length === 1;
    hitCheck(); /* zweite Momentaufnahme derselben Treffer: nichts doppelt */
    const noDup = S.hitQ.length === 1;
    /* «Neuladen»: Arbeitsspeicher weg */
    S.hitPend = null;
    S.hitQ = [];
    S.hitSeen = {};
    orbPrompt('');
    hitCheck();
    const back = S.hitPend && S.hitPend.amount === 4 && S.hitQ.length === 1;
    XA.hitApply(document.querySelector('#prompt [data-act="hitApply"][data-arg="1"]'), '1');
    S.hitPend = null;
    S.hitQ = [];
    S.hitSeen = {};
    orbPrompt('');
    hitCheck();
    const onlySecond = S.hitPend && S.hitPend.amount === 6 && !S.hitQ.length;
    return (first && noDup && back && onlySecond) || { first, noDup, back, onlySecond, hp: h.play.hp };
  });

  /* ---- GPT-12 / GPT-13 ---- */
  await t('GPT-12: Export nennt Zauber aus derive (inkl. Zaubertricks), ohne Doppel', () => {
    const h = mk({ cls: 'wiz', level: 3 });
    const c = derive(h, S.hb);
    const sp = c.spell.classes[0];
    const want = (sp.cantrips || []).concat(sp.prepared || []).map((id) => getSpell(id, S.hb).name);
    const txt = storySheetText(h, c);
    const miss = want.filter((n) => !txt.includes(n));
    const dup = want.filter((n) => txt.split(n).length > 2);
    return (!miss.length && !dup.length) || { miss, dup, txt: txt.slice(-300) };
  });
  await t('GPT-13: Export zeigt noch verfügbare Plätze und Ressourcen', () => {
    const md = storyHeroMd({ char: 'Sera', hpMax: 17, hp: 10, ac: 12, rs: { s: [[1, 2, 4], [2, 0, 2]], r: [['Arkane Erholung', 1, 1]] }, prof: { s: {} } });
    return /Noch verfügbar: Zauberplätze Grad 1: 2\/4, Grad 2: 0\/2 · Arkane Erholung 1\/1/.test(md) || md;
  });

  /* ---- PO: Wurf verbessern nur über ＋ ---- */
  await t('Wurf verbessern: Standard ohne automatische Leiste, ＋ im Würfelfenster', async () => {
    const h = mk();
    S.camp = '';
    hlSetLevel('std');
    h.play.insp = true;
    d20(2, 'Probe', { kind: 'check' });
    await new Promise((r) => setTimeout(r, 1300));
    const bar = document.getElementById('boostBar');
    return ((!bar || bar.hidden) && !!document.querySelector('#toast .tplus')) || { bar: !!bar && !bar.hidden };
  });

  if (errors.length) {
    fail++;
    console.log('✘ Browserfehler: ' + errors.join(' | '));
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
