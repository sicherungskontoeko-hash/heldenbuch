/* Geschichte (PO 8.12.): Vorgeschichte, Haken, Stärken, Schwächen, Aussehen im Bogen (Eigenheiten vom PO verworfen);
   Profil über den Tisch; Ansicht und Export für die Spielleitung. Aufruf: node tests/geschichte.test.js [index.html] */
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
  await p.evaluate(() => {
    window.mk = () => {
      const h = normChar(newChar({ cls: 'fig', level: 3 }));
      h.name = 'Kerr';
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'sheet';
      S.mg = 'notiz';
      S.camp = '';
      S.modal = null;
      $('#modal').hidden = true;
      render();
      return h;
    };
  });
  await t('Reiter heisst «Geschichte» und zeigt Haken, Vorgeschichte, Listen, Aussehen', () => {
    mk();
    const nav = document.querySelector('.mnav [data-arg="notiz"]')?.textContent;
    const sec = document.querySelector('section.story');
    return (
      (nav === 'Geschichte' &&
        !!sec &&
        sec.querySelectorAll('[data-bind^="story.hooks."]').length === 5 &&
        !!sec.querySelector('textarea[data-bind="story.text"][maxlength="10000"]') &&
        !sec.querySelector('select[data-story-add="quirks"]') && ['traits', 'flaws'].every((k) => sec.querySelector('select[data-story-add="' + k + '"]')) &&
        sec.querySelectorAll('[data-bind^="story.look."]').length === 7) || { nav, sec: !!sec }
    );
  });
  await t('Schwäche aus der Liste wählen: gespeichert, mit Erklärung angezeigt', () => {
    const h = mk();
    const s = document.querySelector('select[data-story-add="flaws"]');
    s.value = 'Ein unbedachter Schwur';
    s.dispatchEvent(new Event('change', { bubbles: true }));
    const li = document.querySelector('[data-story="flaws"] .storyitems li');
    return (
      (h.story.flaws[0] === 'Ein unbedachter Schwur' && /einer Fee etwas versprochen/.test(li?.textContent || '')) || h.story
    );
  });
  await t('Schwäche aus der alten Liste (bis 1.9.89): Erklärung bleibt, wird nicht mehr angeboten', () => {
    const h = mk();
    h.story = { flaws: ['Spielsüchtig'] };
    render();
    const li = document.querySelector('[data-story="flaws"] .storyitems li');
    const opts = [...document.querySelectorAll('select[data-story-add="flaws"] option')].map((o) => o.value);
    return (/setzt man mehr, als man hat/.test(li?.textContent || '') && !opts.includes('Spielsüchtig') && opts.includes('Würfel im Blut')) || { li: li?.textContent, n: opts.length };
  });
  await t('Schwächen: Gruppen im Auswahlfeld, SL-Hinweis, Vorlage «Angst vor …» füllt das eigene Feld', () => {
    const h = mk();
    const sel = document.querySelector('select[data-story-add="flaws"]');
    const groups = [...sel.querySelectorAll('optgroup')].map((g) => g.label);
    sel.value = 'tpl:Angst vor ';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const own = document.getElementById('storyOwn_flaws');
    const filled = own.value === 'Angst vor ' && !(h.story && h.story.flaws && h.story.flaws.length);
    own.value = 'Angst vor Eulen';
    document.querySelector('[data-act="storyAdd"][data-arg="flaws"]').click();
    const li = document.querySelector('[data-story="flaws"] .storyitems li');
    const sl = li && li.querySelector('.storysl');
    const roll = STORY_LISTS.flaws.list().every(([n]) => !/…/.test(n));
    return (
      (['Ängste', 'Süchte', 'Macken', 'Charakter', 'Vergangenheit', 'Selbst ergänzen'].every((g) => groups.includes(g)) &&
        filled &&
        h.story.flaws[0] === 'Angst vor Eulen' &&
        /kostet dich Überwindung/.test(li.textContent) &&
        !!sl &&
        /^SL: /.test(sl.textContent) &&
        roll) || { groups, filled, flaws: h.story && h.story.flaws, li: li && li.textContent }
    );
  });
  await t('Eigene Stärke eintragen, Eintrag entfernen, Würfeln gibt je einen neuen', () => {
    const h = mk();
    document.getElementById('storyOwn_traits').value = 'Kann jeden Knoten lösen';
    document.querySelector('[data-act="storyAdd"][data-arg="traits"]').click();
    const own = h.story.traits[0] === 'Kann jeden Knoten lösen';
    document.querySelector('[data-act="storyDel"][data-arg="traits:0"]').click();
    const gone = !h.story.traits.length;
    document.querySelector('[data-act="storyRoll"]').click();
    const r = ['traits', 'flaws'].every((k) => h.story[k].length === 1) && !h.story.quirks;
    return (own && gone && r) || { own, gone, story: h.story };
  });
  await t('Vorgeschichte und Haken tippen speichert im Helden', () => {
    const h = mk();
    const ta = document.querySelector('textarea[data-bind="story.text"]');
    ta.value = 'Aufgewachsen am Hafen von Valdris.';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    const hk = document.querySelector('[data-bind="story.hooks.who"]');
    hk.value = 'Schwester Mara, Schmugglerin';
    hk.dispatchEvent(new Event('input', { bubbles: true }));
    return (h.story.text === 'Aufgewachsen am Hafen von Valdris.' && h.story.hooks.who === 'Schwester Mara, Schmugglerin') || h.story;
  });
  await t('Prüfung: gültige Geschichte geht durch, falscher Typ wird gemeldet, zu Langes gekürzt', () => {
    const h = mk();
    h.story = { text: 'x'.repeat(20000), flaws: ['Stolz'], hooks: { goal: 'Rache' } };
    const ok = validateChar(JSON.parse(JSON.stringify(h))).length === 0;
    const bad = JSON.parse(JSON.stringify(h));
    bad.story.flaws = [5];
    const err = validateChar(bad).some((e) => /story\.flaws/.test(e));
    const n = normChar(JSON.parse(JSON.stringify(h)));
    return (ok && err && n.story.text.length === 10000) || { ok, err, len: n.story.text.length };
  });
  await t('Eingeschleuster Text wird nicht ausgeführt (Bogen und SL-Ansicht)', () => {
    const h = mk();
    window.__x = 0;
    const X = '<img src=x onerror="window.__x=1">';
    h.story = { text: X, flaws: [X], hooks: { who: X } };
    render();
    const inSheet = document.querySelectorAll('section.story img').length;
    UID = 'sl';
    S.camp = 't';
    S.meta = { dm: 'sl' };
    S.table = { sl: { char: 'SL' }, u2: { char: 'Kerr', prof: storyProf(h, derive(h, S.hb)) } };
    storyOpen('u2');
    const inDlg = document.querySelectorAll('#modal img').length;
    return (inSheet === 0 && inDlg === 0 && window.__x === 0) || { inSheet, inDlg };
  });
  await t('Tisch: Spielerdokument trägt das Profil, Eingang wird bereinigt', () => {
    const h = mk();
    h.story = { text: 'Hafen', flaws: ['Stolz'] };
    const doc = meDoc();
    const ok = doc.prof && doc.prof.s.flaws[0] === 'Stolz' && /RK \d+/.test(doc.prof.sheet) && /Attribute: /.test(doc.prof.sheet);
    const inn = playerDoc({
      char: 'X',
      prof: { s: { text: 'y'.repeat(20000), flaws: ['A', 5, '<b>'], evil: 1 }, sheet: 'S', bad: 2 }
    }).prof;
    return (
      (ok && inn.s.text.length === 10000 && JSON.stringify(inn.s.flaws) === '["A","<b>"]' && !('evil' in inn.s) && !('bad' in inn)) || {
        prof: doc.prof,
        inn
      }
    );
  });
  await t('SL: Gruppe zeigt «📜 Geschichte» und Export; Export enthält alles für Claude', () => {
    const h = mk();
    h.story = { text: 'Aufgewachsen am Hafen.', flaws: ['Spielsüchtig'], traits: ['Lässt niemanden zurück'], hooks: { goal: 'Den Vater finden' }, look: { age: '27' } };
    h.appearance = 'Trägt einen roten Mantel';
    UID = 'sl';
    S.camp = 'valdris';
    S.meta = { dm: 'sl' };
    S.table = {
      sl: { char: 'SL' },
      u2: { char: 'Kerr', pl: 'Anna', clsName: 'Kämpfer', level: 3, species: 'Mensch', hp: 20, hpMax: 28, ac: 16, prof: storyProf(h, derive(h, S.hb)) },
      u3: { char: 'Pip', clsName: 'Barde', level: 3 }
    };
    const party = partyHtml();
    const md = storyGroupMd();
    const need = [
      'Aktuell: TP 20/28 · RK 16',
      'Angriffe: ',
      '## Kerr – Mensch Kämpfer Stufe 3 (gespielt von Anna)',
      '### Vorgeschichte',
      'Aufgewachsen am Hafen.',
      '- Spielsüchtig: Wird irgendwo gespielt',
      '- Was willst du erreichen? Den Vater finden',
      'Alter: 27',
      'Trägt einen roten Mantel',
      '### Werte und Fähigkeiten',
      '## Pip',
      'Noch keine Geschichte'
    ];
    const miss = need.filter((x) => !md.includes(x));
    return (
      (/data-act="storyOpen" data-arg="u2"/.test(party) && /data-act="storyExport"/.test(party) && /noch leer/.test(party) && !miss.length) || {
        miss,
        party: party.slice(0, 300)
      }
    );
  });
  await t('SL: einzelner Held exportierbar, kein KI-Auftrag im Export (PO)', () => {
    const md1 = storyGroupMd('u2'),
      all = storyGroupMd();
    storyOpen('u2');
    const btn = !!document.querySelector('#modal [data-act="storyExport"][data-arg="u2"]');
    return (
      (/^# Fablecrown – Held Kerr am Tisch «valdris» \(Stand [^,]+, Stufe 3\)/.test(md1) &&
        !md1.includes('## Pip') &&
        all.includes('## Pip') &&
        !/Anleitung|Prüfe, ob/.test(all) &&
        btn) || { head: md1.slice(0, 120), btn }
    );
  });
  await t('Mitspieler (nicht SL) sehen weder Knopf noch Export', () => {
    const h = mk();
    UID = 'u3';
    S.camp = 'valdris';
    S.meta = { dm: 'sl' };
    S.table = { sl: { char: 'SL' }, u2: { char: 'Kerr', prof: storyProf(h, derive(h, S.hb)) }, u3: { char: 'Pip' } };
    S.modal = null;
    $('#modal').hidden = true;
    XA.storyOpen(null, 'u2');
    const party = partyHtml();
    return (!/storyOpen|storyExport/.test(party) && $('#modal').hidden) || party.slice(0, 200);
  });
  await t('Heldenbau-Abschluss verweist auf «Geschichte»', () => {
    mk();
    S.view = 'build';
    S.step = STEPS.length - 1; /* seit 12.12. steht «Geschichte» als eigener Schritt vor dem Abschluss */
    render();
    return /unter Geschichte ein/.test(document.querySelector('.storyhint')?.textContent || '') || 'kein Hinweis';
  });
  if (errors.length) {
    fail++;
    console.log('✘ Browserfehler: ' + errors.join(' | '));
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
