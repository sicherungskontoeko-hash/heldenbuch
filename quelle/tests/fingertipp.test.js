/* Generalprobe 27.12.: Der erste Fingertipp nach einer Eingabe darf nicht verloren gehen. Am Handy verlässt der Tipp das Feld erst
   nach «pointerup»; die Prüfungen mit der Maus sehen das nicht. Aufruf: node tests/fingertipp.test.js (Gegenprobe: FC_TEST_HTML) */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.env.FC_TEST_HTML || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:x=>m.has(x)?m.get(x):null,setItem:(x,v)=>m.set(x,String(v)),removeItem:x=>m.delete(x),clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}},configurable:true})}})()</script>`;
(async () => {
  const b = await chromium.launch();
  let pass = 0,
    fail = 0;
  const errors = [];
  const T = (n, ok, d) => {
    ok ? pass++ : fail++;
    console.log((ok ? '✔ ' : '✘ ') + n + (ok ? '' : ' → ' + JSON.stringify(d)));
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const finger of [true, false]) {
    const art = finger ? 'Finger' : 'Maus';
    const c = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: finger,
      isMobile: finger,
      reducedMotion: 'reduce'
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => r.abort());
    await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
    const tipp = async (l) => {
      await l.scrollIntoViewIfNeeded();
      await sleep(80);
      await (finger ? l.tap({ force: true }) : l.click({ force: true }));
    };
    const karte = (n) => p.locator('[data-act="setCls"]:visible').filter({ hasText: n }).first();
    const name = p.locator('#view [data-bind="name"]').first();
    const neu = (klasse) =>
      p.evaluate((k) => {
        const h = normChar(newChar({ name: 'T', species: 'human', cls: k }));
        h.building = true;
        S.chars = { [h.id]: h };
        S.cur = h.id;
        S.modal = null;
        document.getElementById('modal').hidden = true;
        S.view = 'build';
        S.step = 0;
        render();
      }, klasse);

    await neu('fig');
    await tipp(name);
    await p.keyboard.type('Ada');
    await tipp(karte('Barbar'));
    await sleep(250);
    let r = await p.evaluate(() => [cur().name, cur().cls, document.querySelector('#view [data-bind="name"]').value]);
    T(art + ': Name eintippen, dann Klasse antippen – der erste Tipp zählt', /Ada/.test(r[0]) && r[1] === 'bar', r);

    await neu('fig');
    await tipp(name);
    await p.keyboard.type('Ada');
    await tipp(p.locator('#buildClassQ'));
    await sleep(250);
    await p.keyboard.type('Magier');
    await sleep(400);
    r = await p.evaluate(() => [
      cur().name,
      document.activeElement?.id,
      document.querySelector('#buildClassQ').value,
      [...document.querySelectorAll('[data-act="setCls"]')].filter((x) => x.checkVisibility()).length
    ]);
    T(art + ': Name eintippen, dann Klasse suchen – Suchfeld behält Fokus und Text', r[2] === 'Magier' && r[3] === 1, r);
    await tipp(karte('Magier'));
    await sleep(250);
    r = await p.evaluate(() => [cur().name, cur().cls]);
    T(art + ': … und die gefundene Klasse ist mit dem ersten Tipp gewählt', /Ada/.test(r[0]) && r[1] === 'wiz', r);

    await neu('fig');
    await tipp(name);
    await p.keyboard.type('Ada');
    await tipp(p.locator('.stepnav button').last());
    await sleep(250);
    r = await p.evaluate(() => [cur().name, S.step]);
    T(art + ': Name eintippen, dann «Weiter» – der erste Tipp zählt', /Ada/.test(r[0]) && r[1] === 1, r);

    /* Ein Wisch mit dem Finger endet mit pointercancel; danach zeichnet die App sofort wieder */
    r = await p.evaluate(() => {
      S.step = 0;
      render();
      const f = document.querySelector('#view [data-bind="name"]');
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      document.body.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
      f.value = 'Nach dem Wischen';
      f.dispatchEvent(new Event('input', { bubbles: true }));
      f.dispatchEvent(new Event('change', { bubbles: true }));
      return [cur().name, !f.isConnected];
    });
    T(art + ': nach einem Wisch wird die Anzeige sofort nachgeführt', r[0] === 'Nach dem Wischen' && r[1], r);
    await c.close();
  }
  T('Keine Skriptfehler', !errors.length, errors);
  await b.close();
  console.log(pass + ' / ' + (pass + fail) + ' bestanden');
  process.exit(fail ? 1 : 0);
})();
