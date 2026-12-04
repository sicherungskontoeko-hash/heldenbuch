/* Design 4.12.: Obsidian als Standard nur für neue Installationen, bestehende Wahl bleibt, Schriftprofil Royal/Original,
   Ressourcen- und Warnflächen-Töne lesbar. Aufruf: node tests/design-obsidian.test.js */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let ok = 0, n = 0;
  const T = (name, pass, info) => { n++; if (pass) ok++; console.log((pass ? '✔ ' : '✘ ') + name + (pass ? '' : '  → ' + JSON.stringify(info))); };
  const open = async (pre) => {
    const ctx = await b.newContext();
    if (pre) await ctx.addInitScript((pre) => { if (!sessionStorage.getItem('pre')) { for (const [k, v] of Object.entries(pre)) localStorage.setItem(k, v); sessionStorage.setItem('pre', '1'); } }, pre);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL);
    await p.waitForFunction(() => typeof S !== 'undefined' && !!document.querySelector('#view *'), null, { timeout: 20000 });
    return { ctx, p };
  };
  /* 1. Neue Installation */
  {
    const { ctx, p } = await open();
    const r = await p.evaluate(() => ({ th: document.documentElement.dataset.theme, fp: document.documentElement.dataset.fp, saved: localStorage.getItem('hb_theme'), font: getComputedStyle(document.body).fontFamily }));
    T('Neue Installation startet mit Obsidian', r.th === 'obsidian' && r.saved === 'obsidian', r);
    T('Neue Installation: Schriftprofil Royal mit Inter', r.fp === 'royal' && /^"?Inter/.test(r.font), r);
    await ctx.close();
  }
  /* 2. Bestehende Installation ohne eigene Wahl behält Warm */
  {
    const { ctx, p } = await open({ hb_rules: '{}', hb_sample_done: '1' });
    const r = await p.evaluate(() => ({ th: document.documentElement.dataset.theme, saved: localStorage.getItem('hb_theme') }));
    T('Bestehende Installation ohne Wahl bleibt bei Warm', r.th === 'warm' && r.saved === 'warm', r);
    await ctx.close();
  }
  /* 3. Eigene Wahl bleibt, Profile schalten nur das Aussehen */
  {
    const { ctx, p } = await open({ hb_theme: 'kalt', hb_sample_done: '1' });
    const r = await p.evaluate(() => {
      const out = { th: document.documentElement.dataset.theme };
      const fd = () => getComputedStyle(document.documentElement).getPropertyValue('--f-display');
      setTheme('episch');
      out.royalDisp = fd();
      setFp('original');
      out.origDisp = fd();
      out.origBody = getComputedStyle(document.body).fontFamily;
      out.saved = localStorage.getItem('hb_fp');
      setFp('royal');
      out.back = document.documentElement.dataset.fp;
      return out;
    });
    T('Gespeicherte Stimmung «Kalt» bleibt erhalten', r.th === 'kalt', r);
    T('Royal: Titel in Cinzel auch bei «Episch»', /^\s*"Cinzel"/.test(r.royalDisp), r);
    T('Original: Schrift der Stimmung (Cinzel Decorative, Alegreya Sans)', /Cinzel Decorative/.test(r.origDisp) && /Alegreya Sans/.test(r.origBody) && r.saved === 'original', r);
    T('Zurück auf Royal', r.back === 'royal', r);
    await ctx.close();
  }
  /* 4. Töne in allen Stimmungen */
  {
    const { ctx, p } = await open({ hb_sample_done: '1' });
    const bad = await p.evaluate(() => {
      const out = [];
      for (const k of Object.keys(THEMES)) {
        document.documentElement.dataset.theme = k;
        const cs = getComputedStyle(document.documentElement);
        const v = (x) => cs.getPropertyValue('--' + x).trim();
        for (const g of ['bg', 'surface', 'raised'].map(v)) {
          const r = contrast(v('res-t'), g);
          if (r < 4.5) out.push(k + ' res-t ' + r.toFixed(2));
        }
        const w = contrast(v('on-wine'), v('wine'));
        if (w < 4.5) out.push(k + ' on-wine ' + w.toFixed(2));
      }
      return out;
    });
    T('Ressourcenton und Schrift auf Warnflächen lesbar (4,5:1) in allen Stimmungen', !bad.length, bad);
    await ctx.close();
  }
  /* 5. Bogen im Profil Royal: Zahlen in Inter, Trefferwurf als Akzentknopf, Kästchen ohne Leuchten */
  {
    const { ctx, p } = await open({ hb_sample_done: '1', hb_theme: 'obsidian' });
    const r = await p.evaluate(() => {
      $('#modal').hidden = true;
      S.modal = null;
      const h = normChar(newChar({ cls: 'pal', level: 5, name: 'Aldric', species: 'human', weapons: [{ w: 'longsword' }] }));
      S.chars = { [h.id]: h };
      S.cur = h.id;
      S.view = 'sheet';
      S.mg = 'kampf';
      render();
      const q = (s) => document.querySelector(s);
      const vb = q('.vb b'), rb = q('.atk .rb:not(.dmgb)'), pip = q('.res .pip');
      return {
        vb: vb && getComputedStyle(vb).fontFamily,
        rbBg: rb && getComputedStyle(rb).backgroundColor,
        gold: getComputedStyle(document.documentElement).getPropertyValue('--gold').trim(),
        pipShadow: pip && getComputedStyle(pip).boxShadow
      };
    });
    const hex = (c) => '#' + (c || '').match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase();
    T('Royal: Werte im Kopf in Inter', /^"?Inter/.test(r.vb || ''), r);
    T('Royal: Trefferwurf-Knopf in Akzentfarbe', r.rbBg && hex(r.rbBg) === r.gold.toUpperCase(), r);
    T('Royal: Ressourcen-Kästchen ohne Leuchten', !r.pipShadow || r.pipShadow === 'none', r);
    await ctx.close();
  }
  if (errs.length) console.log('✘ Skriptfehler: ' + errs.join(' | '));
  console.log(ok + ' / ' + n + ' bestanden');
  await b.close();
  process.exit(ok === n && !errs.length ? 0 : 1);
})();
