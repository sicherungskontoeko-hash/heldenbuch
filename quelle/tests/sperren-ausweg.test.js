/* PO 7.12.: Sperren mit Ausweg. Standard «Regeln streng durchsetzen» = aus (nur warnen). Ist es an, hält die App ungültige Zugaktionen
   an, bietet aber «Trotzdem (SL erlaubt)». Jede Abweichung im Kampf (Ausnahme oder lockerer Modus) erscheint als verdeckter
   Verlaufseintrag, den am Tisch nur die Spielleitung sieht. Ausserhalb eines Klicks bleibt die Sperre.
   Aufruf: node tests/sperren-ausweg.test.js [index.html] */
const { chromium } = require('playwright'); const path = require('path');
const target = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'index.html'));
let pass = 0, fail = 0; const T = (n, ok, info) => { if (ok) pass++; else fail++; console.log((ok ? '✔ ' : '✘ ') + n + (ok || info === undefined ? '' : '  → ' + JSON.stringify(info))); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('hb_sample_done', '1'); localStorage.setItem('hb_dice_fx', 'aus'); });
  await p.goto('file://' + target); await p.waitForTimeout(500);
  await p.waitForFunction(() => typeof S === 'undefined' || !!document.querySelector('#view *'), null, { timeout: 20000 });
  const fresh = () => p.evaluate(() => { Object.keys(S.chars).forEach((k) => delete S.chars[k]); const c = sampleChar(); S.chars[c.id] = c; S.cur = c.id; S.view = 'sheet'; S.mg = 'kampf'; S.camp = ''; S.combat = null; S.log = []; hlSetLevel('std'); c.play.localFight = true; render(); });
  /* Zauber über einen echten Klick wirken (gleicher Weg wie die Knöpfe der App) */
  const cast = async (id) => { await p.evaluate((id) => { document.querySelector('#tcast')?.remove(); document.querySelector('#view').insertAdjacentHTML('afterbegin', '<button id="tcast" data-act="castSp" data-id="' + id + '" data-lvl="1" data-mode="slot">x</button>'); }, id); await p.click('#tcast'); await p.waitForTimeout(150); };
  const used = () => p.evaluate(() => +(cur().play.slots || {})[1] || 0);
  const notes = () => p.evaluate(() => S.log.filter((e) => /^⚠ /.test(e.label)).map((e) => ({ l: e.label, secret: !!e.secret, quiet: !!e.quiet })));
  const dlg = () => p.evaluate(() => { const d = document.querySelector('#ynDlg .dlg'); return d ? { txt: d.textContent, yes: d.querySelector('[data-yn="1"]').textContent, no: d.querySelector('[data-yn="0"]').textContent } : null; });

  /* 1. Standard: nur warnen */
  await fresh();
  T('Standard: «Regeln streng durchsetzen» ist aus', await p.evaluate(() => rule('strict') === false && !JSON.parse(localStorage.getItem('hb_rules') || '{}').strict));
  await cast('bless'); await cast('command');
  T('Locker: zweiter Zauberplatz im selben Zug wird ausgeführt', (await used()) === 2, await used());
  T('Locker: kein Dialog', !(await dlg()));
  let n = await notes();
  T('Locker: verdeckter Hinweis «⚠ Regel locker» für die SL, ohne eigenes Wurffenster', n.length === 1 && /Regel locker/.test(n[0].l) && n[0].secret && n[0].quiet, n);
  T('Hinweis reist im Spielerdokument mit, nur für die SL sichtbar', await p.evaluate(() => { S.camp = 'raum'; S.share = true; const e = S.log.find((x) => /^⚠ /.test(x.label)); LOG_PUB.set(e, { room: 'raum', mode: 'public', ch: S.cur }); const r = myRolls().find((x) => /^⚠ /.test(x.label)); S.camp = ''; return !!r && r.secret === true; }));

  /* 2. Streng: Sperre mit Ausweg */
  await fresh();
  await p.evaluate(() => { rule('strict'); S.rules.strict = true; });
  await cast('bless');
  T('Streng: erster Zauberplatz normal', (await used()) === 1 && !(await dlg()));
  await cast('command');
  let d = await dlg();
  T('Streng: zweiter Zauberplatz hält an und fragt die Spielleitung', d && /Frag die Spielleitung/.test(d.txt) && /nur einen Zauberplatz/.test(d.txt) && d.yes === 'Trotzdem (SL erlaubt)' && d.no === 'Nicht ausführen', d);
  T('Streng: vor der Antwort nichts verbraucht', (await used()) === 1);
  await p.click('#ynDlg [data-yn="0"]'); await p.waitForTimeout(150);
  T('«Nicht ausführen»: Zauber bleibt gesperrt, kein Hinweis an die SL', (await used()) === 1 && (await notes()).length === 0, { used: await used(), n: await notes() });
  await cast('command');
  await p.click('#ynDlg [data-yn="1"]'); await p.waitForTimeout(150);
  T('«Trotzdem (SL erlaubt)»: Zauber wird gewirkt', (await used()) === 2, await used());
  n = await notes();
  T('«Trotzdem»: genau ein verdeckter Hinweis «⚠ SL-Ausnahme»', n.length === 1 && /SL-Ausnahme/.test(n[0].l) && n[0].secret, n);

  /* 3. Streng, Aktion verbraucht und zweiter Platz zugleich: eine Frage genügt */
  await fresh();
  await p.evaluate(() => { S.rules.strict = true; });
  await cast('bless');
  await cast('command');
  d = await dlg();
  T('Streng: ein Dialog nennt alle Gründe (Aktion und Zauberplatz)', d && /Aktion schon verbraucht/.test(d.txt) && /nur einen Zauberplatz/.test(d.txt), d);
  await p.click('#ynDlg [data-yn="1"]'); await p.waitForTimeout(150);
  T('Ein «Trotzdem» gilt für den ganzen Klick, keine zweite Frage', (await used()) === 2 && !(await dlg()), { used: await used(), d: await dlg() });

  /* 4. Ohne Klick (Folgeschritte, Aufrufe aus dem Code) bleibt die Sperre */
  await fresh();
  const direct = await p.evaluate(() => { S.rules.strict = true; const ch = cur(); castSpell(ch, 'bless', 1, 'slot'); castSpell(ch, 'command', 1, 'slot'); return +(ch.play.slots || {})[1] || 0; });
  T('Ohne Klick: streng bleibt gesperrt, kein Dialog', direct === 1 && !(await dlg()), direct);

  /* 5. Ausserhalb des Kampfes: kein Hinweis an die SL */
  await fresh();
  await p.evaluate(() => { S.rules.strict = false; cur().play.localFight = false; });
  await cast('bless'); await cast('command');
  T('Ohne Kampf: kein Hinweis an die SL', (await notes()).length === 0, await notes());

  T('Keine Skriptfehler', errs.length === 0, errs);
  await b.close(); console.log(pass + ' / ' + (pass + fail) + ' bestanden'); process.exit(fail ? 1 : 0);
})();
