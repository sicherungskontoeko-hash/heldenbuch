/* Erschaffen findet einmal statt (PO 12.12.): neuer Held ist «im Bau», bis «Losspielen»; danach kein Reiter «Erschaffen»,
   Bearbeiten und Stufenaufstieg über den Bogen; Schritt «Geschichte» vor dem Abschluss.
   Aufruf: node tests/erschaffen-einmal.test.js [index.html] */
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../index.html'), 'utf8');
const stub = `<script>(()=>{for(const k of ['localStorage','sessionStorage']){const m=new Map([['hb_sample_done','1'],['hb_dice_fx','aus'],['hb_name','Test']]);Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size},clear:()=>m.clear()}})}window.__hbWelcomeTest=true;})();</script>`;
(async () => {
  const b = await chromium.launch();
  let pass = 0,
    fail = 0;
  for (const vp of [
    { width: 390, height: 844 },
    { width: 1280, height: 900 }
  ]) {
    const p = await b.newPage({ viewport: vp, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (r) => r.abort());
    await p.setContent(stub + html, { waitUntil: 'domcontentloaded' });
    const pre = vp.width + ' px: ';
    const t = async (name, fn, arg) => {
      try {
        const x = await p.evaluate(fn, arg);
        if (x !== true) throw Error(JSON.stringify(x));
        pass++;
        console.log('✔ ' + pre + name);
      } catch (e) {
        fail++;
        console.log('✘ ' + pre + name + ': ' + e.message);
      }
    };
    await p.evaluate(() => {
      window.navTabs = () =>
        [...document.querySelectorAll('#top .tabs [data-act="view"], #bnav .bn [data-act="view"]')]
          .filter((x) => x.offsetParent)
          .map((x) => x.dataset.arg + ':' + x.textContent.trim());
      window.reset = () => {
        S.chars = {};
        S.cur = null;
        S.edit = null;
        S.view = 'heroes';
        S.modal = null;
        $('#modal').hidden = true;
        render();
      };
    });
    await t('Neuer Held ist im Bau: Reiter «Erschaffen» sichtbar, Schritt 1', () => {
      reset();
      document.querySelector('[data-act="newChar"]').click();
      const ch = cur();
      return (
        (ch.building === true && S.view === 'build' && S.step === 0 && !S.edit && navTabs().some((x) => x === 'build:Erschaffen')) || {
          b: ch.building,
          v: S.view,
          tabs: navTabs()
        }
      );
    });
    await t('«Bogen» antippen beendet das Erschaffen nicht', () => {
      document.querySelector('[data-act="view"][data-arg="sheet"]:not([data-done])').click();
      return (cur().building === true && navTabs().some((x) => x === 'build:Erschaffen')) || navTabs();
    });
    await t('Schritt «Geschichte» vor dem Abschluss: Stärken, Schwächen, Ziel, Vorgeschichte, 🎲', () => {
      S.view = 'build';
      S.step = STEP_STORY;
      render();
      const sec = document.querySelector('#view section.storybuild');
      return (
        (STEPS[STEP_STORY] === 'Geschichte' &&
          STEP_STORY === STEPS.length - 2 &&
          !!sec &&
          !!sec.querySelector('select[data-story-add="traits"]') &&
          !!sec.querySelector('select[data-story-add="flaws"]') &&
          !!sec.querySelector('[data-bind="story.hooks.goal"]') &&
          !!sec.querySelector('textarea[data-bind="story.text"]') &&
          !!sec.querySelector('[data-act="storyRoll"]') &&
          /Schritt 7 von 8/.test(document.querySelector('.bstep')?.textContent || '')) || { sec: !!sec, step: document.querySelector('.bstep')?.textContent }
      );
    });
    await t('Schwäche im Heldenbau wählen speichert im Helden, Würfeln füllt beide Listen', () => {
      const s = document.querySelector('#view select[data-story-add="flaws"]');
      s.value = 'Steckbrief';
      s.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('#view [data-act="storyRoll"]').click();
      const st = cur().story || {};
      return (
        ((st.flaws || []).includes('Steckbrief') && (st.traits || []).length >= 1 && /hängt dein Gesicht/.test(document.querySelector('#view .storybuild').textContent)) ||
        st
      );
    });
    await t('Kein Eintrag doppelt im Auswahlfeld', () => {
      const v = [...document.querySelectorAll('#view select[data-story-add="flaws"] option')].map((o) => o.value).filter(Boolean);
      return v.length === new Set(v).size || v.length;
    });
    await t('Ziel tippen speichert ohne Neuzeichnen', () => {
      const i = document.querySelector('#view [data-bind="story.hooks.goal"]');
      i.value = 'Den Vater finden';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
      return (cur().story.hooks || {}).goal === 'Den Vater finden' || cur().story;
    });
    await t('«Losspielen» schliesst ab: kein «building», Bogen, Reiter «Erschaffen» weg', () => {
      S.step = STEP_END;
      render();
      /* Nutzertests Runde 2: offene Pflichtwahlen (hier Kampfstil, Fertigkeiten) – «Losspielen» fragt, «Ja» schliesst ab */
      const oc = window.confirm;
      let asked = '';
      window.confirm = (m) => ((asked = m), true);
      document.querySelector('.finish [data-act="view"][data-done]').click();
      window.confirm = oc;
      return (/^Noch offen: .*Trotzdem losspielen\?/s.test(asked) && cur().building === undefined && S.view === 'sheet' && !navTabs().some((x) => x.startsWith('build:'))) || {
        asked,
        b: cur().building,
        v: S.view,
        tabs: navTabs()
      };
    });
    await t('Bogen-Menü: «✎ Held bearbeiten» öffnet Bearbeiten mit Fertig/Verwerfen, Reiter heisst «Bearbeiten»', () => {
      const btn = document.querySelector('.smore [data-act="edit"]');
      if (!btn) return 'kein Knopf';
      btn.click();
      return (
        (S.view === 'build' && S.edit && S.edit.id === cur().id && !!document.querySelector('.edbar [data-act="editDone"]') && navTabs().some((x) => x === 'build:Bearbeiten')) || navTabs()
      );
    });
    await t('Klasse: Hinweis mit geführtem Stufenaufstieg im Bearbeiten', () => {
      S.step = 0;
      render();
      return !!document.querySelector('.lvhint [data-act="lvlUp"]') || 'kein Hinweis';
    });
    await t('Verwerfen stellt den Stand vor dem Bearbeiten her', () => {
      const n0 = cur().name;
      cur().name = 'Anders';
      document.querySelector('.edbar [data-act="editDrop"]').click();
      return (cur().name === n0 && S.view === 'sheet' && !S.edit) || { n: cur().name, v: S.view };
    });
    await t('Bisheriger Held (ohne Feld) gilt als fertig; Sprung zu offener Auswahl öffnet Bearbeiten', () => {
      const h = normChar(newChar({ cls: 'wiz', level: 1, name: 'Alt' }));
      delete h.building;
      S.chars[h.id] = h;
      S.cur = h.id;
      S.view = 'sheet';
      S.edit = null;
      render();
      const noTab = !navTabs().some((x) => x.startsWith('build:'));
      const c = derive(h, S.hb);
      if (!c.warn.length) return 'keine offene Auswahl';
      goWarn(c, c.warn[0]);
      return (noTab && S.view === 'build' && S.edit && S.edit.id === h.id && !!document.querySelector('.edbar')) || { noTab, v: S.view };
    });
    await t('Stufenaufstieg aus dem Bogen-Menü öffnet den Assistenten', () => {
      S.edit = null;
      S.view = 'sheet';
      render();
      document.querySelector('.smore [data-act="lvlUp"]').click();
      const ok = S.modal === 'lvl' && !!document.querySelector('#modal .luwiz');
      S.modal = null;
      S.lu = null;
      $('#modal').hidden = true;
      return ok || 'kein Assistent';
    });
    await t('Feld bleibt beim Speichern erhalten und wird geprüft', () => {
      const h = normChar(newChar({ cls: 'fig' }));
      h.building = true;
      const back = normChar(JSON.parse(JSON.stringify(h)));
      const bad = Object.assign(JSON.parse(JSON.stringify(h)), { building: 'ja' });
      return (back.building === true && validateChar(h).length === 0 && validateChar(bad).some((e) => /building/.test(e))) || {
        back: back.building,
        ok: validateChar(h),
        bad: validateChar(bad)
      };
    });
    await t('Heldenliste: im Bau «Weiter erschaffen» führt ohne Bearbeiten-Balken zurück', () => {
      const h = normChar(newChar({ cls: 'fig', name: 'Neu' }));
      h.building = true;
      S.chars[h.id] = h;
      S.view = 'heroes';
      S.edit = null;
      render();
      const b = [...document.querySelectorAll('.hero [data-act="edit"]')].find((x) => x.dataset.arg === h.id);
      if (!b || b.textContent !== 'Weiter erschaffen') return b && b.textContent;
      b.click();
      return (S.view === 'build' && !S.edit && !document.querySelector('.edbar')) || { v: S.view, e: !!S.edit };
    });
    if (errors.length) {
      fail++;
      console.log('✘ ' + pre + 'Browserfehler: ' + errors.join(' | '));
    }
    await p.close();
  }
  console.log(`${pass} / ${pass + fail} bestanden`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
