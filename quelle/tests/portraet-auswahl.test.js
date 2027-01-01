/* PO 31.12.: vordefinierte Bilder als Porträt – die vorhandenen Klassen-, Unterklassen-, Volk- und Hintergrundbilder stehen
   zur Wahl, passende zuerst. Aufruf: node tests/portraet-auswahl.test.js [index.html] */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/*', (r) => r.abort());
  await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!document.querySelector('#view *'), null, { timeout: 20000 });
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
  await p.evaluate(() => {
    const h = normChar(
      Object.assign(newChar({ name: 'Mira', cls: 'wiz', species: 'elf', bg: 'sage' }), { building: true })
    );
    S.chars = { [h.id]: h };
    S.cur = h.id;
    S.view = 'build';
    S.step = STEP_END;
    S.modal = null;
    $('#modal').hidden = true;
    render();
  });
  const args = (sel) => p.$$eval(sel + ' [data-act="portrait"]', (l) => l.map((x) => x.dataset.arg));
  const fit = await args('.ppfit');
  T(
    'Passende Bilder zuerst: Elf als Frau und Mann, Magier samt Unterklassen, Weiser',
    fit.slice(0, 3).join() === 'art:sp-elf-f,art:sp-elf-m,art:cls-wiz' &&
      fit.includes('art:sub-wiz-evoker') &&
      fit.includes('art:bg-sage'),
    fit
  );
  const sp = await p.evaluate(() =>
    Object.keys(SPECIES).filter((k) => ['m', 'f'].some((x) => !portraitPic('art:sp-' + k + '-' + x)))
  );
  T('Jedes Volk gibt es als Frau und als Mann', sp.length === 0, sp);
  const all = await args('.ppall');
  const mehr = await p.evaluate(() => {
    const alt = S.rules.homeview;
    S.rules.homeview = !rule('homeview');
    const n = portraitSets(cur()).all.reduce((x, g) => x + g[1].length, 0);
    S.rules.homeview = alt;
    return n;
  });
  T(
    'Alle Bilder: ohne Doppelte; eigene Klassen und Völker folgen dem Schalter «Auswahl»',
    all.length > 60 && new Set(all).size === all.length && Math.max(mehr, all.length) > 130 && mehr !== all.length,
    [all.length, mehr]
  );
  T('«Alle Bilder» ist anfangs zu', await p.$eval('.ppall', (d) => !d.open));
  await p.evaluate(() => document.querySelector('.ppall').setAttribute('open', ''));
  await p.waitForFunction(() => S.dmOpen && S.dmOpen.ppall);
  const look = await p.$$eval('.ppick .sigil.art', (l) =>
    l.map((x) => getComputedStyle(x).backgroundImage).filter((u) => !/^url\("?(data:image|blob:)/.test(u))
  );
  T('Jede Auswahl zeigt ein Bild', look.length === 0, look);
  T(
    'Beschriftung vorhanden, kein Querscrollen am Handy',
    await p.evaluate(
      () =>
        [...document.querySelectorAll('.ppk small')].every(
          (x) => x.textContent.trim() && !/undefined/.test(x.textContent)
        ) && document.documentElement.scrollWidth <= innerWidth
    )
  );
  if (process.env.BILD) await p.locator('#a-portrait').evaluate((e) => e.scrollIntoView());
  if (process.env.BILD) await p.screenshot({ path: process.env.BILD + '-wahl.png' });
  if (process.env.BILD) {
    await p.locator('.ppall').evaluate((e) => e.scrollIntoView());
    await p.screenshot({ path: process.env.BILD + '-alle.png' });
  }
  await p.click('.ppall [data-arg="art:sp-dwarf-f"]');
  const r = await p.evaluate(() => ({
    pt: cur().portrait,
    open: document.querySelector('.ppall').open,
    on: [...document.querySelectorAll('.ppk.on')].map((x) => x.dataset.arg),
    kept: normChar(JSON.parse(JSON.stringify(cur()))).portrait,
    doc: playerDoc(cur()).portrait,
    pimg: playerDoc(cur()).pimg,
    table: psig({ char: 'Mira', cls: 'wiz', portrait: 'art:sp-dwarf-f' })
  }));
  T('Antippen wählt das Bild, die Liste bleibt offen', r.pt === 'art:sp-dwarf-f' && r.open && r.on.includes(r.pt), r);
  T('Bleibt beim Speichern erhalten', r.kept === 'art:sp-dwarf-f', r.kept);
  T('Am Tisch geht nur die Kennung mit, kein Bild', r.doc === 'art:sp-dwarf-f' && !r.pimg, r);
  T('Mitspieler sehen das Bild', /pic-sp-dwarf.*background-position/.test(r.table), r.table);
  const bad = await p.evaluate(() =>
    ['art:cls-__proto__', 'art:sp-elf', 'art:sp-elf-x', 'art:cls-wiz-m', 'art:sub-x"onx', 'art:sp-constructor-m', 'art:']
      .map((x) => sigil({ name: 'X', cls: 'wiz', portrait: x }))
      .filter((h) => !/class="sigil crest"/.test(h))
  );
  T('Unbekannte Kennung zeigt das Wappen', bad.length === 0, bad);
  T(
    'Bisherige Bilder bleiben gültig',
    await p.evaluate(() => /background-image:url/.test(sigil({ name: 'X', cls: 'wiz', portrait: 'art:magier' })))
  );
  if (process.env.BILD) {
    await p.evaluate(() => {
      cur().portrait = 'art:sp-elf-f';
      cur().building = false;
      S.view = 'heroes';
      render();
    });
    await p.screenshot({ path: process.env.BILD + '-helden.png' });
  }
  T('Keine Seitenfehler', errors.length === 0, errors);
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
