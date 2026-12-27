/* ==== Bedienkomfort: Rückgängig (P04), Bestätigungen, automatisches Seitenlayout ==== */
/* ---------- Ja/Nein in der App (Rückmeldung Manu, PO 3.12.) ----------
   Die Rückfragen der App (window.confirm) zeigen eigene Knöpfe «Ja» und «Nein» statt der Browser-Abfrage «OK/Abbrechen».
   Ablauf: Der Klick läuft zuerst ohne Antwort. Erreicht er eine Rückfrage, bevor sich irgendetwas verändert hat (Helden,
   Hausregeln, Verlauf, Kampf, Tisch-Sendungen gleich wie vor dem Klick), bricht er dort ab; die App zeigt die Frage und
   löst denselben Klick mit der Antwort erneut aus. Hat sich vor der Frage schon etwas verändert, wäre eine Wiederholung
   doppelt – dann fragt die App wie bisher über den Browser, mit dem Hinweis «OK = Ja · Abbrechen = Nein». */
class YnAsk extends Error {}
const YN = {
  ans: [],
  ctx: null,
  native: typeof window.confirm === 'function' ? window.confirm.bind(window) : () => false
};
/* Fingerabdruck des ganzen App-Zustands S, ohne reine Anzeige-Schalter und ohne die Rückgängig-Stapel (die sich nur zusammen
   mit den Helden ändern). Zu streng ist unschädlich (dann Browser-Abfrage), zu locker nicht – im Zweifel gehört ein Schlüssel hinein. */
const YN_UI = new Set(
  'view step modal more mg open logOpen logFilter warnOpen sumOpen hpOpen tInfo turnPickK sf srchLast kbTab kbOpenId kbpOpen kbKey kbKey0 brOpen chkOpen dmOpen sreqOpen stNewOpen vfxMore vfxMoreDice saving store hl hlFine histF histN undo redo'.split(
    ' '
  )
);
function ynSig() {
  try {
    return JSON.stringify([S, typeof HBNET !== 'undefined' && HBNET ? HBNET.sent || 0 : 0], function (k, v) {
      return this === S && YN_UI.has(k) ? undefined : v;
    });
  } catch (e) {
    return 'x' + Math.random(); /* nicht vergleichbar: lieber über den Browser fragen */
  }
}
function ynConfirm(m) {
  const s = String(m ?? '');
  const i = YN.ans.findIndex((x) => x.m === s);
  if (i >= 0) return YN.ans.splice(i, 1)[0].a;
  const x = YN.ctx;
  if (x && !x.asked && !document.getElementById('ynDlg')?.childElementCount && ynSig() === x.sig) {
    x.asked = s;
    throw new YnAsk(s);
  }
  return YN.native(/OK\s*=/.test(s) ? s : s + '\n\nOK = Ja · Abbrechen = Nein');
}
window.confirm = ynConfirm;
/* NT-101: Texteingabe vor einer Ja/Nein-Frage – beim Wiederholen des Klicks gilt die erste Eingabe, statt nochmals zu fragen */
function ynPrompt(m, d) {
  const k = '\0' + m,
    i = YN.ans.findIndex((x) => x.m === k);
  if (i >= 0) return YN.ans.splice(i, 1)[0].a;
  const a = window.prompt(m, d);
  if (YN.ctx) YN.ctx.ans.push({ m: k, a });
  return a;
}
/* gewählter Held und sein Stand (ohne Zeitstempel) */
const ynHero = () => [S.cur, JSON.stringify({ ...S.chars[S.cur], updated: 0 })];
/* Führt einen Klick aus; bei offener Rückfrage Dialog zeigen und mit der Antwort wiederholen */
function ynRun(run, ans, act = undoPending && undoPending.act) {
  const prev = YN.ctx,
    prevAns = YN.ans;
  const x = (YN.ctx = { sig: ynSig(), asked: null, ans: ans || [] });
  YN.ans = x.ans.slice();
  let thrown = false;
  try {
    run();
  } catch (e) {
    /* PL-01: ungültige Würfeleingabe vor jeder Veränderung – Klick abbrechen, Eingabe bleibt stehen */
    if (typeof EchtBad !== 'undefined' && e instanceof EchtBad) {
      const [t, ...m] = String(e.message).split('\n');
      bannerToast(t, m.join(' '));
      const el = document.getElementById('echtIn');
      if (el && typeof el.focus === 'function') el.focus();
      return;
    }
    if (!(e instanceof YnAsk)) throw e;
    thrown = true;
  } finally {
    YN.ctx = prev;
    YN.ans = prevAns;
  }
  if (!x.asked) return;
  /* Rückfrage unterwegs abgefangen und danach weitergearbeitet: nicht wiederholen, sonst würde etwas doppelt geschehen */
  if (!thrown && ynSig() !== x.sig) return console.warn('Rückfrage übersprungen:', x.asked);
  const hero0 = ynHero();
  ynShow(x.asked, (a) => {
    /* Affentest 27.12.: Hat sich der Held geändert, solange die Frage offen war, fragt die Wiederholung vielleicht nicht
       mehr – «Nein» hätte die Handlung dann trotzdem ausgeführt. Anderer Held: auch «Ja» gilt nicht mehr. */
    const hero1 = ynHero();
    if (hero1[0] !== hero0[0] || (!a && hero1[1] !== hero0[1])) {
      bannerToast('Abgebrochen', 'Der Held hat sich inzwischen geändert. Tippe bei Bedarf nochmals.');
      return;
    }
    /* NT-19: die Antwort führt die Handlung erst aus – sonst fehlte der Schritt bei ↶ und «Zug zurückspulen» */
    if (act) undoBefore(act);
    ynRun(run, x.ans.concat({ m: x.asked, a }), act);
  });
}
/* Frage, deren Antwort erst nach einer bereits geschehenen Wirkung gebraucht wird (z. B. «War der neue Wurf erfolgreich?»):
   kein Wiederholen, sondern Dialog zeigen und mit der Antwort fortfahren. Ist window.confirm ersetzt (Einbettung, Tests),
   wird wie bisher synchron gefragt. */
function ynLater(m, cont) {
  if (window.confirm !== ynConfirm || document.getElementById('ynDlg')?.childElementCount)
    return cont(
      window.confirm === ynConfirm ? YN.native(String(m) + '\n\nOK = Ja · Abbrechen = Nein') : window.confirm(m)
    );
  const act = undoPending && undoPending.act;
  ynShow(m, (a) => {
    if (act) undoBefore(act);
    ynRun(() => cont(a), null, act);
  });
}
/* Nach einem Neuaufbau der Ansicht: derselbe Knopf (gleiche Aktion, gleiches Argument, gleicher Pfad) im aktuellen DOM */
function ynTwin(t) {
  const d = t && t.dataset;
  if (!d || !d.act) return null;
  return (
    [...document.querySelectorAll('[data-act]')].find(
      (x) => x.dataset.act === d.act && x.dataset.arg === d.arg && x.dataset.path === d.path
    ) || null
  );
}
function ynShow(m, done) {
  let d = document.getElementById('ynDlg');
  if (!d) {
    d = document.createElement('div');
    d.id = 'ynDlg';
    document.body.appendChild(d);
  }
  const back = document.activeElement;
  let q = String(m),
    yes = 'Ja',
    no = 'Nein';
  const sl = /^SL:\s*/.test(q);
  q = q.replace(/^SL:\s*/, '');
  /* Eigene Zuordnung in der Frage («OK = misslungen, Abbrechen = geschafft») wird zur Beschriftung der Knöpfe */
  const map = /\s*OK = ([^,.]+), Abbrechen = ([^,.]+)\.?\s*$/.exec(q);
  if (map) {
    yes = map[1].trim();
    no = map[2].trim();
    q = q.slice(0, map.index);
  }
  d.innerHTML =
    '<div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="ynQ">' +
    (sl ? '<p class="ynsl">Frag die Spielleitung</p>' : '') +
    '<p id="ynQ"></p><p class="ynhint" hidden></p><div class="chips end"><button class="btn ghost" data-yn="0"></button><button class="btn" data-yn="1"></button></div></div>';
  /* Erste Zeile = die eine Frage, weitere Zeilen = kleiner Hinweis (Bedingungen, Folgen) */
  const [head, ...rest] = q.split('\n').filter((x) => x.trim());
  d.querySelector('#ynQ').textContent = head || q;
  if (rest.length) {
    const h = d.querySelector('.ynhint');
    h.textContent = rest.join(' ');
    h.hidden = false;
  }
  d.querySelector('[data-yn="0"]').textContent = no;
  d.querySelector('[data-yn="1"]').textContent = yes;
  d.hidden = false;
  const close = (a) => {
    document.removeEventListener('keydown', key, true);
    d.hidden = true;
    d.replaceChildren();
    if (back && back.isConnected && typeof back.focus === 'function') back.focus();
    done(a);
  };
  const key = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(false);
    }
  };
  d.onclick = (e) => {
    const b = e.target.closest('[data-yn]');
    e.stopPropagation();
    if (b) close(b.dataset.yn === '1');
  };
  document.addEventListener('keydown', key, true);
  d.querySelector('[data-yn="1"]').focus();
}
const UNDO_MAX = 25;
const UNDO_LABEL = {
  hp: 'TP-Änderung',
  pool: 'Pool ausgegeben',
  pip: 'Ressource',
  resUse: 'Ressource',
  cond: 'Zustand',
  condClear: 'Zustände entfernt',
  rest: 'Rast',
  castSp: 'Zauber gewirkt',
  tUse: 'Aktion',
  tLoh: 'Handauflegen',
  tNew: 'Neuer Zug',
  tToggle: 'Zugleiste',
  tMove: 'Bewegung',
  fx: 'Effekt',
  flip: 'Umschalter',
  spendHd: 'Trefferwürfel',
  deathRoll: 'Todesrettungswurf',
  dpRoll: 'Schaden gewürfelt',
  saHit: 'Schaden gewürfelt',
  optUse: 'Klassenoption',
  itDrink: 'Trank getrunken',
  itQty: 'Anzahl geändert',
  itUse: 'Gegenstand benutzt',
  rage: 'Kampfrausch',
  remRoll: 'Rettungswurf',
  compHp: 'Begleiter-TP',
  xpAdd: 'Erfahrung',
  luGo: 'Stufenaufstieg'
};
const undoSnap = (ch) =>
  JSON.stringify({
    play: ch.play,
    mageArmor: !!ch.mageArmor /* wird beim Wirken gesetzt (PO 25.12.) */,
    items: ch.items || [],
    coins: ch.coins || null,
    inv: ch.inv || [],
    comps: ch.comps || [],
    xp: ch.xp || 0,
    level: ch.level,
    multi: ch.multi || [],
    hpRolls: ch.hpRolls || {}
  });
/* D-11 (Grossaudit): ↶ setzte früher den ganzen Stand zurück und nahm dabei Beute, Heilung oder Eingetipptes von danach mit.
   Jetzt wird nur der Schritt selbst (Unterschied from → to) auf den aktuellen Stand now übertragen; Zahlen als Differenz. */
const undoEq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const undoObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
function undoMove(from, to, now, path = '') {
  if (undoEq(from, to) || undoEq(now, to)) return now;
  if (undoEq(now, from)) return to;
  if (/^(play\/hp|xp|coins\/\w+|(inv|items)\/.*\/qty)$/.test(path)) {
    const v = (+now || 0) + (+to || 0) - (+from || 0);
    return Math.max(0, Math.round(v * 100) / 100);
  }
  if (['inv', 'items', 'comps'].includes(path) && [from, to, now].every(Array.isArray)) {
    const keyed = (list) => {
      const n = {},
        m = new Map();
      for (const x of list) {
        const k = String((x && (x.id || x.n)) || JSON.stringify(x));
        n[k] = (n[k] || 0) + 1;
        m.set(k + '#' + n[k], x);
      }
      return m;
    };
    const F = keyed(from),
      T = keyed(to),
      N = keyed(now),
      out = [];
    for (const [k, x] of N) {
      if (T.has(k) || !F.has(k)) out.push(F.has(k) ? undoMove(F.get(k), T.get(k), x, path + '/x') : x);
      else {
        /* der Schritt hat es hinzugefügt: nur seine Menge wieder herausnehmen */
        const left = (+x.qty || 0) - (+F.get(k).qty || 0);
        if (left > 0) out.push({ ...x, qty: left });
      }
    }
    [...T].forEach(([k, x], i) => {
      if (F.has(k)) return;
      const j = out.findIndex((y) => N.get(k) === y);
      if (j < 0) out.splice(Math.min(i, out.length), 0, x);
      else if (Number.isFinite(+x.qty)) out[j] = { ...out[j], qty: (+out[j].qty || 0) + +x.qty };
    });
    return out;
  }
  if ((path === '' || path === 'play' || path === 'coins' || /\/x$/.test(path)) && [from, to, now].every(undoObj)) {
    const out = { ...now };
    for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) {
      if (undoEq(from[k], to[k])) continue;
      const v = undoMove(from[k], to[k], now[k], path ? path + '/' + k : k);
      if (v === undefined) delete out[k];
      else out[k] = v;
    }
    return out;
  }
  return to;
}
let undoPending = null;
function undoBefore(act) {
  if (act === 'undo' || act === 'undoAll' || act === 'redo' || act === 'turnBack' || act === 'turnBackGo') return;
  const ch = S.chars && S.chars[S.cur];
  if (!ch) return;
  if (undoPending) return;
  undoPending = { id: ch.id, snap: undoSnap(ch), act, t0: Date.now() };
  setTimeout(() => {
    const p = undoPending;
    undoPending = null;
    const c2 = S.chars[p.id];
    if (!c2 || p.drop) return;
    const after = undoSnap(c2);
    if (after === p.snap) return;
    S.undo = S.undo || [];
    S.undo.push({ id: p.id, snap: p.snap, after, label: UNDO_LABEL[p.act] || 'Änderung', t0: p.t0, t: Date.now() });
    if (S.undo.length > UNDO_MAX) S.undo.shift();
    S.redo = (S.redo || []).filter((r) => r.id !== p.id); /* neue Änderung: Wiederholen verfällt */
    undoBar();
  }, 30);
}
/* Schritte eines Helden vergessen, auch den gerade laufenden (Erschaffen abgeschlossen) */
function undoForget(id) {
  if (undoPending && undoPending.id === id) undoPending.drop = true;
  S.undo = (S.undo || []).filter((x) => x.id !== id);
  S.redo = (S.redo || []).filter((x) => x.id !== id);
}
function undoBtnsRefresh(flash) {
  const nav = document.querySelector('.mnav[aria-label="Seiten des Bogens"]');
  if (!nav) return false;
  const ub = nav.querySelector('.udo');
  const h = undoBtns();
  if (ub) {
    if (h) ub.outerHTML = h;
    else ub.remove();
  } else if (h) nav.insertAdjacentHTML('beforeend', h);
  if (typeof mnavReveal === 'function') mnavReveal(nav); /* aktiver Reiter nicht unter dem ↶ */
  if (flash) {
    const b = nav.querySelector('.undobtn');
    if (b) {
      b.classList.add('neu');
      setTimeout(() => b.classList.remove('neu'), 1200);
    }
  }
  return nav.getClientRects().length > 0;
}
/* Nach einer Änderung: Auf dem Bogen leuchtet der feste Rückgängig-Knopf kurz auf (keine schwebende Leiste, die Inhalt verdeckt).
   In anderen Ansichten erscheint die kleine Leiste unten für 6 Sekunden. */
function hideUndoBar(el = document.getElementById('undoBar')) {
  clearTimeout(undoBar.tm);
  clearTimeout(undoBar.fade);
  if (el) {
    el.hidden = true;
    el.replaceChildren();
    el.classList.remove('out');
    delete el.dataset.hero;
  }
}
function undoBarSync() {
  const el = document.getElementById('undoBar');
  if (el && !el.hidden && (S.view === 'sheet' || el.dataset.hero !== S.cur || !undoN())) hideUndoBar(el);
}
function undoBar() {
  let el = document.getElementById('undoBar');
  if (!el) {
    el = document.createElement('div');
    el.id = 'undoBar';
    document.body.appendChild(el);
  }
  S.undo = S.undo || [];
  const last = S.undo.filter((u) => u.id === S.cur).pop();
  const onSheet = undoBtnsRefresh(!!last) && S.view === 'sheet';
  if (!last || onSheet) {
    hideUndoBar(el);
    return;
  }
  clearTimeout(undoBar.tm);
  clearTimeout(undoBar.fade);
  el.dataset.hero = S.cur;
  el.innerHTML = '<span>' + esc(last.label) + '</span><button data-act="undo">↶ Rückgängig</button>';
  el.hidden = false;
  el.classList.remove('out');
  void el.offsetWidth;
  undoBar.tm = setTimeout(() => {
    el.classList.add('out');
    undoBar.fade = setTimeout(() => hideUndoBar(el), 350);
  }, 6000);
}
/* den Schritt snap → after am Helden zurücknehmen */
function undoApply(ch, snap, after) {
  const now = JSON.parse(undoSnap(ch)),
    d = undoMove(after ? JSON.parse(after) : now, JSON.parse(snap), now),
    conc = ch.play.concEff;
  Object.assign(ch, {
    play: d.play,
    mageArmor: d.mageArmor,
    items: d.items,
    inv: d.inv,
    comps: d.comps,
    xp: d.xp,
    level: d.level,
    multi: d.multi,
    hpRolls: d.hpRolls
  });
  if (d.coins) ch.coins = d.coins;
  if (typeof effConcUndo === 'function') effConcUndo(ch, conc);
  if (after) ch.play.hp = Math.min(+ch.play.hp || 0, derive(ch, S.hb).hpMax);
  if (typeof orbPrompt === 'function') {
    S.dp = null;
    S.sa = null;
    orbPrompt('');
  }
}
const undoN = () => (S.undo || []).filter((u) => u.id === S.cur).length,
  redoN = () => (S.redo || []).filter((u) => u.id === S.cur).length;
function undoDo() {
  S.undo = S.undo || [];
  let i = -1;
  for (let k = S.undo.length - 1; k >= 0; k--)
    if (S.undo[k].id === S.cur) {
      i = k;
      break;
    }
  if (i < 0) return;
  const back = npcDmgUndoAsk(S.undo[i].id, S.undo[i].t);
  const u = S.undo.splice(i, 1)[0];
  const ch = S.chars[u.id];
  if (!ch) return;
  S.redo = S.redo || [];
  const was = undoSnap(ch);
  undoApply(ch, u.snap, u.after);
  S.redo.push({ id: u.id, snap: was, after: undoSnap(ch), label: u.label, t0: u.t0, t: u.t });
  if (S.redo.length > UNDO_MAX) S.redo.shift();
  vfxQuiet();
  commit();
  bannerToast('Rückgängig gemacht', u.label + npcDmgUndoDone(back));
  hideUndoBar();
}
/* R4-09: Schaden, den dieser Held zuletzt bei einem Monster eingetragen hat, beim ↶ auf Nachfrage zurückgeben.
   Nur wenn seither am Helden nichts mehr geändert wurde (sinceT = Zeit des zurückgenommenen Schritts). */
function npcDmgUndoAsk(chId, sinceT) {
  const x = S.npcDmgLast;
  if (!x || x.ch !== chId || x.t < sinceT || !S.combat?.active || S.combat.id !== x.fight) return null;
  return confirm(
    'Auch den Schaden am Monster zurücknehmen?\n' +
      x.name +
      ' hat durch dich ' +
      x.back +
      ' TP verloren. «Ja» gibt sie zurück, für alle am Tisch.\nOK = Ja zurücknehmen, Abbrechen = Nur meinen Stand'
  )
    ? x
    : false;
}
function npcDmgUndoDone(x) {
  if (x === null) return '';
  S.npcDmgLast = null;
  if (!x) return '';
  return typeof npcDmgRevert === 'function' && npcDmgRevert(x)
    ? ' · ' + x.name + ' +' + x.back + ' TP'
    : ' · Monsterschaden nicht zurückgenommen (Kampf geändert) – bitte der SL sagen';
}
/* Wiederholen: den zuletzt zurückgenommenen Schritt wieder anwenden */
function redoDo() {
  S.redo = S.redo || [];
  let i = -1;
  for (let k = S.redo.length - 1; k >= 0; k--)
    if (S.redo[k].id === S.cur) {
      i = k;
      break;
    }
  if (i < 0) return;
  const r = S.redo.splice(i, 1)[0];
  const ch = S.chars[r.id];
  if (!ch) return;
  S.undo = S.undo || [];
  const was = undoSnap(ch);
  undoApply(ch, r.snap, r.after);
  S.undo.push({ id: r.id, snap: was, after: undoSnap(ch), label: r.label, t0: r.t0, t: r.t });
  vfxQuiet();
  commit();
  bannerToast('Wiederholt', r.label);
}
/* Zug zurückspulen: Stand zu Beginn des eigenen Zuges (gemerkt bei „Neuer Zug“ bzw. Zugbeginn am Tisch) */
function turnMark(ch) {
  S.turnSnap = S.turnSnap || {};
  S.turnSnap[ch.id] = { snap: undoSnap(ch), t: Date.now() };
}
function turnSince(ch) {
  const m = S.turnSnap && S.turnSnap[ch.id];
  return m ? (S.undo || []).filter((u) => u.id === ch.id && u.t >= m.t) : [];
}
function turnBackOpen() {
  const ch = S.chars[S.cur];
  const m = ch && S.turnSnap && S.turnSnap[ch.id];
  const list = ch ? turnSince(ch) : [];
  const md = $('#modal');
  S.modal = 'turnback';
  document.querySelectorAll('details.mnu[open]').forEach((d) => {
    d.open = false;
  });
  md.innerHTML =
    '<div class="dlg cfdlg" role="dialog" aria-modal="true" aria-label="Zug zurückspulen"><div class="dph"><b>Zug zurückspulen</b><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    (!m
      ? '<p>Noch kein Zugbeginn gemerkt. Der Stand wird bei «Neuer Zug» oder zu Beginn deines Zuges am Tisch festgehalten.</p><div class="chips end"><button class="btn" data-act="closeModal">Schliessen</button></div>'
      : !list.length
        ? '<p>Seit Beginn deines Zuges hat sich nichts geändert.</p><div class="chips end"><button class="btn" data-act="closeModal">Schliessen</button></div>'
        : '<p>Alles seit Beginn deines Zuges wird zurückgenommen:</p><ul class="tblist">' +
          list.map((u) => '<li>' + esc(u.label) + '</li>').join('') +
          '</ul><p class="hint">Gewürfelte Ergebnisse bleiben im Würfelverlauf stehen. Deinen letzten Schaden an einem Monster gibt die App auf Nachfrage zurück; anderen Schaden korrigiert die Spielleitung. «Wiederholen» holt den Stand zurück.</p>' +
          '<div class="chips end"><button class="btn ghost" data-act="closeModal">Abbrechen</button><button class="btn" data-act="turnBackGo">⟲ Zurückspulen</button></div>') +
    '</div>';
  md.hidden = false;
}
function turnBackGo() {
  const ch = S.chars[S.cur];
  const m = ch && S.turnSnap && S.turnSnap[ch.id];
  if (!m) return;
  const back = npcDmgUndoAsk(ch.id, m.t);
  /* D-11: eigene Schritte seit dem Zugbeginn zusammenzählen; was von aussen kam (Beute, Treffer), bleibt */
  const steps = turnSince(ch),
    n = steps.length;
  const own = steps.every((u) => u.after)
    ? steps.reduce(
        (x, u) => undoMove(JSON.parse(u.t0 <= m.t ? m.snap : u.snap), JSON.parse(u.after), x),
        JSON.parse(m.snap)
      )
    : null;
  S.undo = (S.undo || []).filter((u) => !(u.id === ch.id && u.t >= m.t));
  S.redo = (S.redo || []).filter((r) => r.id !== ch.id);
  const was = undoSnap(ch);
  if (own) own.play.turn = JSON.parse(was).play.turn; /* der Zugstand selbst geht immer ganz auf den Zugbeginn */
  undoApply(ch, m.snap, own && JSON.stringify(own));
  S.redo.push({ id: ch.id, snap: was, after: undoSnap(ch), label: 'Zug zurückgespult', t0: Date.now(), t: Date.now() });
  S.modal = null;
  $('#modal').hidden = true;
  vfxQuiet();
  commit();
  bannerToast('Zug zurückgespult', n + (n === 1 ? ' Schritt' : ' Schritte') + ' zurückgenommen' + npcDmgUndoDone(back));
}
XA.undo = () => undoDo();
XA.redo = () => redoDo();
XA.turnBack = () => turnBackOpen();
XA.turnBackGo = () => turnBackGo();
/* Rückgängig/Wiederholen fest in der Reiterleiste (bleibt am rechten Rand sichtbar) */
function undoBtns() {
  if (typeof S === 'undefined') return '';
  const u = undoN(),
    r = redoN();
  if (!u && !r) return ''; /* nichts rückgängig zu machen: kein Knopf, mehr Platz für die Reiter */
  return (
    '<span class="udo"><button class="undobtn" data-act="undo" title="Letzte Änderung rückgängig (Strg+Z)" aria-label="Rückgängig"' +
    (u ? '' : ' disabled') +
    '>↶<b>' +
    (u || '') +
    '</b></button>' +
    (r
      ? '<button class="redobtn" data-act="redo" title="Wiederholen (Strg+Y)" aria-label="Wiederholen">↷<b>' +
        r +
        '</b></button>'
      : '') +
    '</span>'
  );
}

/* Bestätigung vor kritischen Aktionen: Knöpfe mit data-confirm */
function confirmAsk(t) {
  const attrs = Object.entries(t.dataset)
    .filter(([k]) => k !== 'confirm')
    .map(([k, v]) => 'data-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()) + '="' + esc(v) + '"')
    .join(' ');
  const m = $('#modal');
  S.modal = 'confirm';
  m.innerHTML =
    '<div class="dlg cfdlg" role="alertdialog" aria-modal="true" aria-label="Bestätigen"><h3>Sicher?</h3><p>' +
    esc(t.dataset.confirm) +
    '</p><div class="chips end"><button class="btn ghost" data-act="closeModal">Abbrechen</button><button class="btn" ' +
    attrs +
    ' data-ok="1">Ja, ausführen</button></div></div>';
  m.hidden = false;
}
document.addEventListener(
  'click',
  (ev) => {
    const t = ev.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.confirm && !t.dataset.ok) {
      ev.stopImmediatePropagation();
      ev.preventDefault();
      confirmAsk(t);
      return;
    }
    if (t.dataset.ok && S.modal === 'confirm') {
      S.modal = null;
      $('#modal').hidden = true;
    }
    undoBefore(t.dataset.act);
  },
  true
);
document.addEventListener(
  'change',
  (ev) => {
    const t = ev.target;
    if (t && t.dataset && t.dataset.bind && /^play\./.test(t.dataset.bind)) undoBefore('flip');
  },
  true
);
document.addEventListener('keydown', (ev) => {
  const tag = (ev.target && ev.target.tagName) || '';
  if ((ev.ctrlKey || ev.metaKey) && !['INPUT', 'TEXTAREA'].includes(tag)) {
    const k = ev.key.toLowerCase();
    if (k === 'z' && !ev.shiftKey) {
      ev.preventDefault();
      undoDo();
    } else if (k === 'y' || (k === 'z' && ev.shiftKey)) {
      ev.preventDefault();
      redoDo();
    }
  }
});

/* ---------- Automatisches Seitenlayout: Blöcke gleichmässig auf zwei Spalten verteilen ---------- */
function layoutSheet() {
  const tp = document.getElementById('top');
  if (tp) {
    const th = tp.offsetHeight + 'px';
    if (layoutSheet.th !== th) {
      document.documentElement.style.setProperty('--toph', th);
      layoutSheet.th = th;
    }
  }
  const sh = document.querySelector('.sheet');
  if (!sh) return;
  const cols = sh.querySelector('.cols');
  if (!cols) return;
  const parts = [...cols.querySelectorAll(':scope > .col')];
  if (parts.length < 2) return;
  if (!layoutSheet.orig) layoutSheet.orig = new WeakMap();
  if (!layoutSheet.orig.has(cols))
    layoutSheet.orig.set(
      cols,
      parts.map((p) => [...p.children])
    );
  const orig = layoutSheet.orig.get(cols);
  if (!sh.hasAttribute('data-mg')) {
    cols.classList.remove('one', 'even');
    return;
  }
  const blocks = orig.flat();
  const vis = blocks.filter((b) => getComputedStyle(b).display !== 'none');
  cols.classList.toggle('one', vis.length <= 1);
  if (window.innerWidth < 1000 || vis.length <= 1) {
    if (cols.classList.contains('even')) orig.forEach((list, i) => list.forEach((b) => parts[i].appendChild(b)));
    cols.classList.remove('even');
    return;
  }
  cols.classList.add('even');
  const h = [0, 0];
  const order = [[], []];
  for (const b of vis) {
    const k = h[0] <= h[1] ? 0 : 1;
    order[k].push(b);
    h[k] += b.getBoundingClientRect().height + 16;
  }
  /* Feinschliff: grossen Block, der eine Spalte überlaufen lässt, auf die andere Seite verschieben */
  order[1].push(...blocks.filter((b) => !vis.includes(b)));
  // Nur tatsächlich verschobene Blöcke umhängen. Unveränderte Eingaben behalten Fokus und Auswahl.
  for (let i = 0; i < 2; i++) {
    let next = parts[i].firstElementChild;
    for (const b of order[i]) {
      if (b === next) next = next.nextElementSibling;
      else parts[i].insertBefore(b, next);
    }
  }
}
let layoutTm = null,
  layoutWidth = window.innerWidth;
window.addEventListener('resize', () => {
  if (window.innerWidth === layoutWidth) return;
  layoutWidth = window.innerWidth;
  clearTimeout(layoutTm);
  layoutTm = setTimeout(() => {
    if (S.view === 'sheet') {
      const a = document.activeElement;
      const start = a?.selectionStart,
        end = a?.selectionEnd;
      layoutSheet();
      if (a?.isConnected && a !== document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName)) {
        a.focus({ preventScroll: true });
        if (start != null && end != null)
          try {
            a.setSelectionRange(start, end);
          } catch (e) {}
      }
    }
  }, 250);
});
