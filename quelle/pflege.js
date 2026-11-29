/* ==== Pflege: Speicher absichern, Sicherung nach dem Spielabend anbieten, Stolpersteine sammeln ==== */
/* Sprache der Seite: für Silbentrennung langer Wörter (z. B. «Drachenblütiger» auf kleinen Karten) und Vorlesefunktionen */
try {
  if (!document.documentElement.lang) document.documentElement.lang = 'de-CH';
} catch (e) {}

/* Dauerhaften Speicher anfragen. Ohne diese Zusage darf der Browser die Daten einer Web-App bei Platznot oder nach
   längerer Pause löschen (v. a. Safari). Chrome und Safari fragen nicht nach; Firefox zeigt eine Rückfrage,
   deshalb dort nur bei installierter App. */
function pfPersist() {
  try {
    const st = navigator.storage;
    if (!st || !st.persist || !st.persisted) return;
    const standalone =
      (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    if (/firefox/i.test(navigator.userAgent) && !standalone) return;
    st.persisted()
      .then((p) => (p ? true : st.persist()))
      .then((ok) => {
        window.HB_PERSIST = !!ok;
      })
      .catch(() => {});
  } catch (e) {}
}
pfPersist();

/* Sicherung nach dem Spielabend: Beim nächsten Start fragt die App einmal, wenn seit der letzten Sicherung
   mindestens 10 eigene Würfe dazugekommen sind und die letzte Sicherung älter als 20 Stunden ist.
   Höchstens einmal pro Tag. In automatischen Tests aus, ausser der Test schaltet es ein. */
const PF_ASK = 'hb_bkAsk',
  PF_GAP = 20 * 3600e3,
  PF_ROLLS = 10;
function pfNum(k) {
  try {
    return +localStorage.getItem(k) || 0;
  } catch (e) {
    return 0;
  }
}
function pfRollsSince(t) {
  const H = typeof histLoad === 'function' ? histLoad() : [];
  return H.filter((x) => x && x.t > t && !x.oth).length;
}
function pfBackupDue() {
  if (!S.chars || !Object.keys(S.chars).length) return 0;
  const now = Date.now(),
    last = pfNum('hb_lastExport');
  if (last && now - last < PF_GAP) return 0;
  if (now - pfNum(PF_ASK) < PF_GAP) return 0;
  const n = pfRollsSince(last);
  return n >= PF_ROLLS ? n : 0;
}
function pfBkHide() {
  const el = $('#pfBk');
  if (el) el.remove();
}
function pfBkShow(n) {
  pfBkHide();
  try {
    localStorage.setItem(PF_ASK, String(Date.now()));
  } catch (e) {}
  const el = document.createElement('div');
  el.id = 'pfBk';
  el.className = 'pfbk';
  el.setAttribute('role', 'status');
  el.innerHTML =
    '<div><b>Spielabend sichern?</b><small>Seit der letzten Sicherung hast du ' +
    n +
    '-mal gewürfelt. Eine Sicherungsdatei schützt deine Helden, falls der Speicher auf diesem Gerät gelöscht wird.</small></div>' +
    '<div class="pfbtn"><button class="btn sm" data-act="pfBkGo">Jetzt sichern</button><button class="btn sm ghost" data-act="pfBkLater">Später</button></div>';
  document.body.appendChild(el);
}
function pfBkCheck() {
  if (navigator.webdriver && !window.__hbBkTest) return;
  const n = pfBackupDue();
  if (!n) return;
  setTimeout(
    () => {
      if (S.modal || S.view === 'build' || $('#pfBk')) return;
      pfBkShow(n);
    },
    window.__hbBkTest ? 50 : 2500
  );
}
setTimeout(pfBkCheck, window.__hbBkTest ? 300 : 1500);

/* ---------- Stolpersteine: was am Spielabend gestört hat, mit Ort und Zeit ---------- */
const ST_KEY = 'hb_stolper',
  ST_MAX = 100;
const ST_VIEW = {
  sheet: 'Bogen',
  build: 'Erschaffung',
  heroes: 'Heldenliste',
  camp: 'Tisch',
  adv: 'Abenteuer',
  spells: 'Zauberbuch',
  mobs: 'Bestiarium',
  hb: 'Hausregeln',
  help: 'Hilfe'
};
const ST_TAB = {
  kampf: 'Kampf',
  werte: 'Werte',
  zauber: 'Zauber',
  faehig: 'Fähigkeiten',
  gear: 'Ausrüstung',
  begleiter: 'Begleiter',
  notiz: 'Notizen'
};
function stLoad() {
  try {
    const L = JSON.parse(localStorage.getItem(ST_KEY) || '[]');
    return Array.isArray(L) ? L : [];
  } catch (e) {
    return [];
  }
}
function stSave(L) {
  try {
    localStorage.setItem(ST_KEY, JSON.stringify(L.slice(-ST_MAX)));
  } catch (e) {}
}
function stVer() {
  return typeof VER !== 'undefined' && typeof BUILD !== 'undefined'
    ? 'App ' + VER + ', Build ' + new Date(BUILD * 1000).toISOString().slice(0, 10)
    : 'Browser-Version';
}
function stCtx() {
  const p = [ST_VIEW[S.view] || S.view || '?'];
  try {
    const ch = typeof cur === 'function' ? cur() : null;
    if (S.view === 'sheet' && S.mg && ST_TAB[S.mg]) p.push('Reiter ' + ST_TAB[S.mg]);
    if (S.view === 'build') p.push('Schritt ' + ((+S.step || 0) + 1));
    if (ch && (S.view === 'sheet' || S.view === 'build')) {
      const c = typeof derive === 'function' ? derive(ch, S.hb) : null;
      p.push((ch.name || 'Held') + (c && c.level ? ', Stufe ' + c.level : ''));
    }
    if (S.combat && S.combat.active) p.push('Kampf, Runde ' + (S.combat.round || 1));
    p.push(window.innerWidth < 700 ? 'Handy' : 'grosser Bildschirm');
    if (typeof hlState === 'function')
      p.push('Hilfe ' + ({ neu: 'Einsteiger', std: 'Standard', pro: 'Erfahren' }[hlState().lvl] || hlState().lvl));
  } catch (e) {}
  return p.join(' · ');
}
const stTime = (t) => {
  const d = new Date(t);
  return (
    d.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit' }) +
    ' ' +
    d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })
  );
};
/* Rückmeldung (PO 29.11.): Art, Absender und Weitergabe an die Spielleitung über das Spielerdokument am Tisch.
   Technische Kennungen (stOpen, 'stolper', hb_stolper) bleiben, damit vorhandene Einträge erhalten bleiben. */
const ST_KIND = { bug: '🐞 Fehler', wunsch: '💡 Wunsch', hinweis: '📝 Hinweis', regel: '📜 Regelfrage' };
const ST_SEND = 20,
  FB_MAX = 500,
  FB_KEY = (camp) => 'hb_fb_' + camp;
const stKind = (k) => ST_KIND[k] || ST_KIND.hinweis;
function stBy() {
  const n = typeof myName === 'function' ? myName() : '';
  let c = '';
  try {
    const ch = typeof cur === 'function' ? cur() : null;
    c = ch ? String(ch.name || '').replace(/^Beispiel:\s*/, '') : '';
  } catch (e) {}
  return n && c ? n + ' (' + c + ')' : n || c || 'Ich';
}
/* Eigene Einträge für das Spielerdokument: nur solche mit Kennung (ältere Stolpersteine bleiben lokal) */
function stMine() {
  return stLoad()
    .filter((x) => x && typeof x.id === 'string' && Number.isFinite(x.t))
    .slice(-ST_SEND)
    .map((x) => ({
      id: x.id,
      t: x.t,
      k: ST_KIND[x.k] ? x.k : 'hinweis',
      x: String(x.x || '').slice(0, 600),
      w: String(x.w || '').slice(0, 300)
    }));
}
function fbLoad(camp) {
  if (!camp) return [];
  try {
    const L = JSON.parse(localStorage.getItem(FB_KEY(camp)) || '[]');
    return Array.isArray(L) ? L : [];
  } catch (e) {
    return [];
  }
}
/* Spielleitung: Rückmeldungen der Mitspieler aus deren Spielerdokumenten einsammeln (geprüft in playerDoc), dauerhaft auf diesem Gerät */
function fbCollect(table) {
  if (!S.camp || typeof isDM !== 'function' || !isDM() || !table) return;
  const L = fbLoad(S.camp),
    seen = new Set(L.map((x) => x.uid + ':' + x.id));
  let n = 0;
  for (const [uid, p] of Object.entries(table)) {
    if (uid === UID || !Array.isArray(p.fb)) continue;
    for (const f of p.fb) {
      const key = uid + ':' + f.id;
      if (seen.has(key)) continue;
      seen.add(key);
      L.push({
        uid,
        id: f.id,
        by: (p.pl ? p.pl + ' (' + p.char + ')' : p.char) || '?',
        t: f.t,
        k: f.k,
        x: f.x,
        w: f.w || ''
      });
      n++;
    }
  }
  if (!n) return;
  try {
    localStorage.setItem(FB_KEY(S.camp), JSON.stringify(L.sort((a, b) => a.t - b.t).slice(-FB_MAX)));
  } catch (e) {}
  if (S.modal === 'stolper') stOpen(true);
}
function stAll() {
  const own = stLoad().map((x) => ({ by: x.by || stBy(), t: x.t, k: x.k, x: x.x, w: x.w }));
  const tab = S.camp && typeof isDM === 'function' && isDM() ? fbLoad(S.camp) : [];
  return own
    .concat(tab)
    .filter((x) => x && Number.isFinite(x.t))
    .sort((a, b) => a.t - b.t);
}
function stText() {
  const L = stAll();
  return (
    'Rückmeldungen aus Fablecrown (' +
    stVer() +
    (S.camp ? ', Tisch ' + S.camp : '') +
    '), ' +
    L.length +
    ' Einträge:\n' +
    L.map((x) => '- ' + stTime(x.t) + ' | ' + x.by + ' | ' + stKind(x.k) + ' | ' + (x.w || '?') + ' | ' + x.x).join(
      '\n'
    )
  );
}
function stOpen(keep) {
  const L = stLoad();
  const m = $('#modal');
  S.modal = 'stolper';
  S.more = false;
  document.querySelectorAll('details.mnu[open]').forEach((d) => {
    d.open = false;
  });
  if (!S.stCtx) S.stCtx = stCtx();
  if (!ST_KIND[S.stKind]) S.stKind = 'bug';
  const dm = !!S.camp && typeof isDM === 'function' && isDM(),
    T = dm ? fbLoad(S.camp) : [],
    all = stAll().length;
  const li = (x, who) =>
    '<li><time>' +
    stTime(x.t) +
    '</time><span>' +
    (who ? '<b>' + esc(who) + '</b> ' : '') +
    esc(stKind(x.k)) +
    ' – ' +
    esc(x.x) +
    '<small>' +
    esc(x.w || '') +
    '</small></span></li>';
  m.innerHTML =
    '<div class="dlg stdlg" role="dialog" aria-modal="true" aria-label="Rückmeldung"><div class="dph"><b>Rückmeldung</b><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    '<p class="hint">Fehler, Wunsch oder Idee melden. Ein Satz genügt – die App merkt sich dazu Zeit, wo du warst und wer du bist.' +
    (S.camp && !dm ? ' Am Tisch geht deine Rückmeldung automatisch an die Spielleitung.' : '') +
    '</p>' +
    '<div class="chips stkind">' +
    Object.entries(ST_KIND)
      .map(
        ([k, l]) =>
          '<button class="chip' +
          (S.stKind === k ? ' on' : '') +
          '" data-act="stKind" data-arg="' +
          esc(k) +
          '" aria-pressed="' +
          (S.stKind === k) +
          '">' +
          esc(l) +
          '</button>'
      )
      .join('') +
    '</div>' +
    '<div class="chradd"><input id="stX" type="text" maxlength="600" enterkeyhint="done" autocomplete="off" placeholder="z. B. «Ich habe den Knopf für Bardische Inspiration nicht gefunden»">' +
    (typeof micBtn === 'function' ? micBtn('stX') : '') +
    '<button class="btn sm" data-act="stAdd">Festhalten</button></div>' +
    '<p class="stctx"><small>Ort: ' +
    esc(S.stCtx) +
    ' · von ' +
    esc(stBy()) +
    '</small></p>' +
    (L.length
      ? '<h4>Deine Rückmeldungen</h4><ul class="stl">' +
        L.slice(-8)
          .reverse()
          .map((x) => li(x))
          .join('') +
        '</ul>' +
        (L.length > 8 ? '<p class="hint">… und ' + (L.length - 8) + ' ältere. «Alle kopieren» nimmt alle mit.</p>' : '')
      : '') +
    (dm
      ? '<h4>Vom Tisch (' +
        T.length +
        ')</h4>' +
        (T.length
          ? '<ul class="stl">' +
            T.slice(-8)
              .reverse()
              .map((x) => li(x, x.by))
              .join('') +
            '</ul>'
          : '<p class="hint">Noch keine Rückmeldungen der Mitspieler.</p>')
      : '') +
    '<div class="chips end">' +
    (all
      ? '<button class="btn ghost" data-act="stCopy">Alle kopieren (' +
        all +
        ')</button>' +
        (navigator.share ? '<button class="btn ghost" data-act="stShare">Teilen</button>' : '')
      : '') +
    (L.length
      ? '<button class="btn ghost" data-act="stClear" data-confirm="Deine Rückmeldungen auf diesem Gerät löschen?">Leeren</button>'
      : '') +
    '<button class="btn" data-act="closeModal">Schliessen</button></div>' +
    (all
      ? '<p class="hint">' +
        (dm ? 'Als Spielleitung kopierst du hier alles vom Tisch als einen Text, nach Zeit geordnet. ' : '') +
        'Schick die Liste nach dem Spielabend an Claude: So wird die nächste Version gezielt besser.</p>'
      : '') +
    '</div>';
  m.hidden = false;
  if (!keep) {
    const i = $('#stX');
    if (i) i.focus();
  }
}
Object.assign(XA, {
  pfBkGo: () => {
    pfBkHide();
    doExport(Object.values(S.chars), 'Fablecrown_Sicherung.json', true);
  },
  pfBkLater: () => {
    pfBkHide();
  },
  stOpen: () => {
    S.stCtx = stCtx();
    stOpen();
  },
  stAdd: () => {
    const el = $('#stX');
    const v = el && el.value.trim();
    if (!v) {
      if (el) el.focus();
      return;
    }
    const L = stLoad();
    L.push({
      id: typeof uidX === 'function' ? uidX() : String(Date.now()),
      t: Date.now(),
      k: ST_KIND[S.stKind] ? S.stKind : 'hinweis',
      by: stBy(),
      x: v.slice(0, 600),
      w: (S.stCtx || stCtx()).slice(0, 300)
    });
    stSave(L);
    stOpen();
    if (S.camp && typeof queueMe === 'function') queueMe(); /* am Tisch: mit dem Spielerdokument an die Spielleitung */
  },
  stKind: (t, a) => {
    if (!ST_KIND[a]) return;
    S.stKind = a;
    const v = ($('#stX') || {}).value || '';
    stOpen(true);
    const i = $('#stX');
    if (i) {
      i.value = v;
      i.focus();
    }
  },
  stCopy: async (t) => {
    const ok = typeof slCopy === 'function' ? await slCopy(stText()) : false;
    if (t) t.textContent = ok ? 'Kopiert ✓' : 'Kopieren ging nicht';
  },
  stShare: () => {
    try {
      navigator.share({ title: 'Rückmeldungen Fablecrown', text: stText() }).catch(() => {});
    } catch (e) {}
  },
  stClear: () => {
    stSave([]);
    stOpen(true);
  }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && !ev.isComposing && ev.target && ev.target.id === 'stX') {
    ev.preventDefault();
    XA.stAdd();
  }
});

/* PC-App: neue Version melden (die Android-App aktualisiert sich selbst, der Browser lädt ohnehin die neueste) */
const PF_SITE = 'https://sicherungskontoeko-hash.github.io/heldenbuch/';
function pfDeskUpdate() {
  const B = +window.HB_BUILD || 0;
  if (!window.hbDesk || !B) return;
  fetch(PF_SITE + 'version.json?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((v) => {
      if (!v || !(+v.build > B + 600)) return; /* 10 Minuten Spielraum zwischen den Bauten */
      try {
        if (+localStorage.getItem('hb_upd_skip') === +v.build) return;
      } catch (e) {}
      if ($('#pfUpd')) return;
      const el = document.createElement('div');
      el.id = 'pfUpd';
      el.className = 'pfbk';
      el.setAttribute('role', 'status');
      el.innerHTML =
        '<div><b>Neue Version ' +
        esc(String(v.version || '')) +
        '</b><small>Die PC-App aktualisiert sich nicht selbst. Herunterladen und installieren – deine Helden bleiben erhalten.</small></div>' +
        '<div class="pfbtn"><a class="btn sm" href="' +
        PF_SITE +
        'download.html" target="_blank" rel="noopener" data-pfupd="go">Herunterladen</a><button class="btn sm ghost" data-pfupd="' +
        +v.build +
        '">Später</button></div>';
      el.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-pfupd]');
        if (!b) return;
        if (b.dataset.pfupd !== 'go') {
          try {
            localStorage.setItem('hb_upd_skip', b.dataset.pfupd);
          } catch (e) {}
        }
        el.remove();
      });
      document.body.appendChild(el);
    })
    .catch(() => {});
}
setTimeout(pfDeskUpdate, window.__hbUpdTest ? 200 : 6000);
