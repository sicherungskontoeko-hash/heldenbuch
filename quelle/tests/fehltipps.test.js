/* Fehltipps (PO 12.12.): Heldenwechsel am Tisch, Tisch verlassen, Spielleitung abgeben, Gegner entfernen und Chronik-
   Eintrag löschen nur nach Rückfrage. Aufruf: node tests/fehltipps.test.js [index.html] */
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
  const t = async (name, fn, arg) => {
    try {
      const x = await p.evaluate(fn, arg);
      if (x !== true) throw Error(JSON.stringify(x));
      pass++;
      console.log('✔ ' + name);
    } catch (e) {
      fail++;
      console.log('✘ ' + name + ': ' + e.message);
    }
  };
  const wait = (ms) => p.waitForTimeout(ms);
  await p.evaluate(() => {
    window.two = (camp) => {
      const a = normChar(newChar({ cls: 'fig', name: 'Kerr' }));
      const m = normChar(newChar({ cls: 'wiz', name: 'Mira' }));
      S.chars = { [a.id]: a, [m.id]: m };
      S.cur = a.id;
      S.camp = camp;
      S.combat = null;
      S.modal = null;
      $('#modal').hidden = true;
      S.view = 'heroes';
      render();
      return { a: a.id, m: m.id };
    };
  });
  await t('Ohne Tisch: Heldenwechsel ohne Rückfrage', () => {
    const { m } = two('');
    document.querySelector('.hero [data-act="play"][data-arg="' + m + '"]').click();
    return (S.cur === m && S.modal !== 'confirm') || { cur: S.cur, modal: S.modal };
  });
  await t('Am Tisch: «Spielen» bei anderem Helden fragt, Abbrechen lässt den aktiven Helden', () => {
    const { a, m } = two('raum1');
    const own = document.querySelector('.hero [data-act="play"][data-arg="' + a + '"]');
    const other = document.querySelector('.hero [data-act="play"][data-arg="' + m + '"]');
    const q = other.dataset.confirm || '';
    other.click();
    const asked = S.modal === 'confirm' && S.cur === a && /Am Tisch spielst du gerade Kerr\. Danach sehen alle Mira\./.test($('#modal').textContent);
    document.querySelector('#modal [data-act="closeModal"]').click();
    return (asked && !own.dataset.confirm && S.cur === a) || { q, asked, own: own.dataset.confirm, cur: S.cur };
  });
  await t('Am Tisch: Ja wechselt den Helden', () => {
    const { m } = two('raum1');
    document.querySelector('.hero [data-act="play"][data-arg="' + m + '"]').click();
    document.querySelector('#modal [data-ok]').click();
    return (S.cur === m && S.view === 'sheet') || { cur: S.cur, view: S.view };
  });
  await t('Am Tisch: «Bearbeiten» und «Neuen Helden erschaffen» fragen auch; im Kampf mit Hinweis', () => {
    const { m } = two('raum1');
    S.combat = { id: 'f', active: true, round: 1, npcs: [] };
    render();
    const ed = document.querySelector('.hero [data-act="edit"][data-arg="' + m + '"]').dataset.confirm || '';
    const nw = document.querySelector('[data-act="newChar"]').dataset.confirm || '';
    S.combat = null;
    return (/Mira, auch im laufenden Kampf/.test(ed) && /den neuen Helden/.test(nw)) || { ed, nw };
  });
  await t('«Verlassen» fragt und nennt den Raumcode; Abbrechen bleibt am Tisch', () => {
    two('raum1');
    S.view = 'camp';
    render();
    const btn = document.querySelector('[data-act="campLeave"]');
    if (!btn) return 'kein Knopf';
    btn.click();
    const asked = S.modal === 'confirm' && /Raumcode «raum1»/.test($('#modal').textContent);
    document.querySelector('#modal [data-act="closeModal"]').click();
    return (asked && S.camp === 'raum1') || { asked, camp: S.camp, q: btn.dataset.confirm };
  });
  await t('«abgeben» der Spielleitung hat eine Rückfrage', () => {
    two('raum1');
    UID = 'sl';
    S.meta = { dm: 'sl' };
    S.view = 'camp';
    render();
    const btn = document.querySelector('[data-act="dmDrop"]');
    return (!!btn && /Spielleitung abgeben\?/.test(btn.dataset.confirm || '')) || (btn ? btn.outerHTML : 'kein Knopf');
  });
  await t('Gegner entfernen: Nein lässt ihn im Kampf, Ja entfernt', () => {
    two('raum1');
    UID = 'sl';
    S.meta = { dm: 'sl' };
    S.combat = { id: 'f', active: true, round: 1, turn: null, npcs: [{ id: 'g', name: 'Goblin', hp: 7, hpMax: 7, v: 15 }] };
    const c0 = window.confirm;
    let q = '';
    try {
      npcModal('g');
      window.confirm = (m) => ((q = m), false);
      document.querySelector('[data-act=npcDel]').click();
      const kept = S.combat.npcs.length === 1;
      window.confirm = () => true;
      npcModal('g');
      document.querySelector('[data-act=npcDel]').click();
      return (kept && /«Goblin» aus dem Kampf entfernen\?/.test(q) && S.combat.npcs.length === 0) || { kept, q, n: S.combat.npcs.length };
    } finally {
      window.confirm = c0;
      S.combat = null;
      S.modal = null;
      $('#modal').hidden = true;
    }
  });
  await p.evaluate(() => {
    two('');
    S.view = 'sheet';
    render();
    const o = document.createElement('button');
    o.dataset.act = 'chrOpen';
    document.body.append(o);
    o.click();
    o.remove();
    $('#chrN').value = 'Prunella lügt';
    document.querySelector('[data-act="chrNote"]').click();
  });
  await wait(100);
  const n0 = await p.evaluate(() => chrList().length);
  await p.evaluate(() => [...document.querySelectorAll('.chr .ce [data-act="chrDel"]')].pop().click());
  await wait(100);
  await t('Chronik ×: Ja/Nein über der offenen Chronik, Nein behält den Eintrag', (n) => {
    const d = document.querySelector('#ynDlg');
    const ok = !!d && !d.hidden && /aus der Chronik löschen/.test(d.textContent) && chrList().length === n && !!document.querySelector('.chr');
    d && d.querySelector('[data-yn="0"]').click();
    return ok || { d: !!d, n: chrList().length };
  }, n0);
  await wait(100);
  await p.evaluate(() => [...document.querySelectorAll('.chr .ce [data-act="chrDel"]')].pop().click());
  await wait(100);
  await p.evaluate(() => document.querySelector('#ynDlg [data-yn="1"]').click());
  await wait(150);
  await t('Chronik ×: Ja löscht den Eintrag', (n) => chrList().length === n - 1 || chrList().length, n0);
  if (errors.length) {
    fail++;
    console.log('✘ Browserfehler: ' + errors.join(' | '));
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
