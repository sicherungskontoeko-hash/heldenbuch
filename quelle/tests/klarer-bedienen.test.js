/* PO 21.12.: nichts still verändern – Klassenwechsel fragt nach und sagt, was angepasst wurde; fehlende Waffe als offener
   Punkt; Angriffsknopf beschriftet; «⚠ N offen» auch eingeklappt. Aufruf: node tests/klarer-bedienen.test.js [index.html] */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => r.abort());
  await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
  let pass = 0,
    fail = 0;
  const T = (name, ok, info) => {
    if (ok) {
      pass++;
      console.log('✔ ' + name);
    } else {
      fail++;
      console.log('✘ ' + name + ': ' + JSON.stringify(info));
    }
  };
  const r = await p.evaluate(() => {
    const out = {};
    const mk = (o) => {
      const h = normChar(Object.assign(newChar({ name: 'Test' }), o, { building: true }));
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'build';
      S.step = 0;
      S.modal = null;
      $('#modal').hidden = true;
      render();
      return h;
    };
    const click = (sel) => document.querySelector(sel).click();
    let asked = [];
    const conf = window.confirm;
    /* 1 Klassenwechsel mit Wahl: fragt, Nein lässt alles stehen */
    let h = mk({ cls: 'cle', cantrips: ['light'], spells: ['bless'], classSkills: ['his'] });
    window.confirm = (m) => (asked.push(m), false);
    click('[data-act="setCls"][data-arg="wiz"]');
    out.noKeep = { cls: h.cls, sp: h.spells.length, q: asked[0] || '' };
    /* Ja wechselt */
    asked = [];
    window.confirm = (m) => (asked.push(m), true);
    click('[data-act="setCls"][data-arg="wiz"]');
    out.yes = { cls: h.cls, sp: h.spells.length + h.cantrips.length, toast: document.querySelector('#mini') ? document.querySelector('#mini').innerText : '' };
    /* ohne Wahl: keine Rückfrage */
    h = mk({ cls: 'fig' });
    asked = [];
    click('[data-act="setCls"][data-arg="rog"]');
    out.free = { cls: h.cls, asked: asked.length };
    window.confirm = conf;
    /* 2 fehlende Waffe */
    h = mk({ cls: 'fig' });
    S.step = STEP_END;
    render();
    out.noW = { open: /Keine Waffe eingetragen/.test(document.body.innerText) };
    goWarn(derive(h, S.hb), 'Keine Waffe eingetragen (Ausrüstung)');
    out.noW.step = S.step;
    h = mk({ cls: 'mon' });
    S.step = STEP_END;
    render();
    out.monk = /Keine Waffe eingetragen/.test(document.body.innerText);
    h = mk({ cls: 'wiz', cantrips: ['fire-bolt'] });
    S.step = STEP_END;
    render();
    out.wiz = /Keine Waffe eingetragen/.test(document.body.innerText);
    h = mk({ cls: 'fig' });
    asked = [];
    window.confirm = (m) => (asked.push(m), false);
    S.step = STEP_END;
    render();
    click('.stepnav [data-done]');
    out.go = asked.join(' | ');
    window.confirm = conf;
    /* 3 Angriffsknopf */
    h = mk({ cls: 'fig', weapons: [{ w: 'longsword', bonus: 0, mastery: false, ab: 'auto' }] });
    delete h.building;
    S.view = 'sheet';
    render();
    const ab = document.querySelector('[data-act="atk"]');
    out.atk = ab ? { t: ab.textContent, a: ab.getAttribute('aria-label') } : null;
    return out;
  });
  T('Klassenwechsel mit gewählten Zaubern/Fertigkeiten fragt und nennt, was verloren geht', /Zauber/.test(r.noKeep.q) && /Fertigkeiten der Klasse/.test(r.noKeep.q) && /Magier/.test(r.noKeep.q), r.noKeep);
  T('«Nein» lässt Klasse und Wahl stehen', r.noKeep.cls === 'cle' && r.noKeep.sp === 1, r.noKeep);
  T('«Ja» wechselt und leert die Wahl', r.yes.cls === 'wiz' && r.yes.sp === 0, r.yes);
  T('Nach dem Wechsel Hinweis, was angepasst wurde', /Klasse gewechselt/.test(r.yes.toast) && /Attributswerte nach Magier/.test(r.yes.toast), r.yes);
  T('Ohne getroffene Wahl wechselt die Klasse ohne Rückfrage', r.free.cls === 'rog' && r.free.asked === 0, r.free);
  T('Kämpfer ohne Waffe: offener Punkt «Keine Waffe eingetragen», führt zur Ausrüstung', r.noW.open && r.noW.step === 5, r.noW);
  T('Mönch und Magier mit Zaubertrick: kein Waffenhinweis', !r.monk && !r.wiz, r);
  T('«Losspielen» nennt die fehlende Waffe', /Keine Waffe eingetragen/.test(r.go), r.go);
  T('Angriffsknopf heisst «+N Angriff» und hat eine Beschriftung für Vorleser', r.atk && /^\+\d+ Angriff$/.test(r.atk.t.trim()) && /Angriff mit Langschwert/.test(r.atk.a), r.atk);
  const narrow = await p.evaluate(() => {
    const h = normChar(Object.assign(newChar({ name: 'Test' }), { building: true, species: '', bg: '' }));
    S.chars = { [h.id]: h };
    S.cur = h.id;
    S.view = 'build';
    S.step = 0;
    render();
    const s = document.querySelector('.summary:not(.open) .swarn');
    return s ? s.innerText.replace(/\s+/g, ' ').trim() : null;
  });
  T('Eingeklappter Kopf zeigt «⚠ N offen»', narrow && /^⚠ \d+ offen$/.test(narrow), narrow);
  T('Keine Seitenfehler', !errors.length, errors);
  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
