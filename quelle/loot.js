/* ---------- ✦ Beute würfeln nach Herausforderungsgrad (eigene Tabellen) ----------
   Quelle: besiegte Gegner des laufenden Kampfs (sonst alle Gegner, sonst die des zuletzt beendeten Kampfs).
   Ergebnis: Münzen, Wertsachen, magische Gegenstände (aus MAGIC_ITEMS nach Seltenheit), EP – füllt auf Wunsch das Verteilen-Formular. */
const LOOT_GEMS = [
  [
    10,
    [
      'ein trüber Blutstein',
      'ein Beutel Flussperlen',
      'ein Achat mit Bänderung',
      'eine angelaufene Kupferbrosche',
      'ein Satz beinerner Würfel'
    ]
  ],
  [
    25,
    [
      'eine silberne Gürtelschnalle mit Rabenmotiv',
      'ein Mondstein, kaum grösser als ein Fingernagel',
      'ein bemalter Holzanhänger aus Valdris',
      'ein Jaspis in Messingfassung'
    ]
  ],
  [
    50,
    [
      'ein Onyx mit eingeritzter Rune',
      'ein Karneol, rot wie Glut',
      'eine Silberkette mit Bernstein',
      'ein kleiner Zinnspiegel mit Elfenmuster'
    ]
  ],
  [
    250,
    [
      'ein geschliffener Granat',
      'ein Jadeamulett in Drachenform',
      'ein goldener Siegelring mit fremdem Wappen',
      'eine Elfenbeinstatuette einer Göttin'
    ]
  ],
  [
    750,
    [
      'ein tiefblauer Saphir',
      'eine Goldkrone mit Perlen',
      'ein Kelch aus Weissgold mit Granaten',
      'ein Wandteppich aus Seide, kunstvoll bestickt'
    ]
  ],
  [
    2500,
    [
      'ein Smaragd von der Grösse einer Walnuss',
      'ein schwarzer Opal, in dem Sterne zu treiben scheinen',
      'ein juwelenbesetztes Zepter eines vergessenen Königs'
    ]
  ]
];
const LOOT_RAR = [
  /* Gewichte je Stufe der Gefahr */ { gewöhnlich: 55, ungewöhnlich: 40, selten: 5 },
  { gewöhnlich: 20, ungewöhnlich: 50, selten: 27, 'sehr selten': 3 },
  { ungewöhnlich: 25, selten: 45, 'sehr selten': 27, legendär: 3 },
  { selten: 30, 'sehr selten': 55, legendär: 15 }
];
const lootTier = (n) => (n <= 4 ? 0 : n <= 10 ? 1 : n <= 16 ? 2 : 3);
const lootD = (n, s) => {
  let t = 0;
  for (let i = 0; i < n; i++) t += 1 + Math.floor(rnd() * s);
  return t;
};
const lootPick = (a) => a[Math.floor(rnd() * a.length)];
function lootWeighted(w) {
  const tot = Object.values(w).reduce((s, x) => s + x, 0);
  let r = rnd() * tot;
  for (const [k, x] of Object.entries(w)) {
    r -= x;
    if (r < 0) return k;
  }
  return Object.keys(w)[0];
}
function lootFoes() {
  const c = S.combat;
  const live = c && c.active ? (c.npcs || []).filter((x) => !x.ally && !x.reserve) : [];
  if (live.length) {
    const dead = live.filter((x) => x.hpMax > 0 && x.hp <= 0);
    return { list: dead.length ? dead : live, src: dead.length ? 'besiegt' : 'alle Gegner' };
  }
  return { list: S.lastFoes || [], src: 'letzter Kampf' };
}
function lootGen(foes, hoard) {
  const crs = foes.map((x) => (BESTIARY[x.mid] || [])[1]).filter((cr) => CR_XP[cr] != null);
  if (!crs.length) return null;
  const maxN = Math.max(...crs.map(crNum));
  const tier = lootTier(maxN);
  const coin = (cr) => {
    const n = crNum(cr),
      t = lootTier(n);
    return t === 0
      ? lootD(2, 6) * 2 + Math.round(n * 5)
      : t === 1
        ? lootD(4, 6) * 10
        : t === 2
          ? lootD(4, 6) * 40
          : lootD(6, 6) * 150;
  };
  let gm = crs.reduce((s, cr) => s + coin(cr), 0);
  if (hoard) gm = gm * 4 + [50, 400, 2500, 15000][tier];
  const vals = [];
  const vRoll = hoard ? 1 + lootD(1, 3) : rnd() < 0.4 ? 1 : 0;
  for (let i = 0; i < vRoll; i++) {
    const g = LOOT_GEMS[Math.min(LOOT_GEMS.length - 1, tier * 1 + Math.floor(rnd() * 2) + (tier ? 1 : 0))];
    vals.push({ n: lootPick(g[1]), v: g[0] });
  }
  const vis = typeof itemVis === 'function' ? itemVis() : () => true;
  const items = [];
  let scroll = null;
  const nItems = hoard ? 1 + lootD(1, 2) : rnd() < Math.min(0.6, 0.25 + 0.05 * (foes.length - 1) + 0.1 * tier) ? 1 : 0;
  for (let i = 0; i < nItems; i++) {
    if (rnd() < 0.15) {
      const lv = [lootD(1, 2), 1 + lootD(1, 3), 3 + lootD(1, 3), 5 + lootD(1, 4)][tier];
      scroll = 'Zauberschriftrolle (Grad ' + Math.min(9, lv) + ')';
      continue;
    }
    const r = lootWeighted(LOOT_RAR[tier]);
    const pool = Object.keys(MAGIC_ITEMS).filter(
      (k) => MAGIC_ITEMS[k].r === r && !MAGIC_ITEMS[k].orig && !items.includes(k) && (!MAGIC_ITEMS[k].adv || vis(k))
    );
    if (pool.length) items.push(lootPick(pool));
  }
  if (!hoard && !items.length && tier === 0 && rnd() < 0.3) items.push('potion-heal');
  const xp = foes.reduce((s, x) => s + (CR_XP[(BESTIARY[x.mid] || [])[1]] || 0), 0);
  return { gm, vals, items, scroll, xp, tier, n: foes.length, hoard: !!hoard, t: Date.now() };
}
const lootHeroes = () => Math.max(1, players().length);
function lootBox() {
  const L = S.loot;
  const f = lootFoes();
  const nh = lootHeroes();
  let h =
    '<div class="lootbar"><button class="btn sm ghost" data-act="lootRoll"' +
    (f.list.length ? '' : ' disabled title="Erst Gegner in einen Kampf setzen"') +
    '>🎲 Beute würfeln</button><label class="chk" title="Versteck, Schatzkammer oder Anführer: deutlich mehr"><input type="checkbox" id="lootHoard"' +
    (S.lootHoard ? ' checked' : '') +
    '> Hort</label><span class="hint">' +
    (f.list.length ? f.list.length + ' Gegner (' + f.src + ')' : 'noch keine Gegner') +
    '</span></div>';
  if (!L) return h;
  const per = Math.floor(L.gm / nh);
  const valSum = L.vals.reduce((s, v) => s + v.v, 0);
  h +=
    '<div class="lootres"><p><b>' +
    L.gm.toLocaleString('de-CH') +
    ' GM</b> in Münzen' +
    (nh > 1 ? ' · ' + per.toLocaleString('de-CH') + ' je Held' : '') +
    ' · <b>' +
    L.xp.toLocaleString('de-CH') +
    ' EP</b>' +
    (lootXpDone(L)
      ? ' (schon verteilt)'
      : nh > 1
        ? ' (' + Math.floor(L.xp / nh).toLocaleString('de-CH') + ' je Held)'
        : '') +
    '</p>' +
    (L.vals.length
      ? '<p class="lootv">Wertsachen (' +
        valSum.toLocaleString('de-CH') +
        ' GM): ' +
        L.vals.map((v) => esc(v.n) + ' <small>' + v.v + ' GM</small>').join(' · ') +
        '</p>'
      : '') +
    (L.items.length || L.scroll
      ? '<div class="chips lootit">' +
        L.items
          .map(
            (k) =>
              '<button class="chip' +
              (S.lootSel === k ? ' on' : '') +
              '" data-act="lootItem" data-arg="' +
              esc(k) +
              '" title="' +
              esc(MAGIC_ITEMS[k].text) +
              '">✦ ' +
              esc(MAGIC_ITEMS[k].name) +
              ' <small>' +
              MAGIC_ITEMS[k].r +
              '</small></button>'
          )
          .join('') +
        (L.scroll ? '<span class="chip ro">📜 ' + esc(L.scroll) + '</span>' : '') +
        '</div>'
      : '<p class="hint">Kein magischer Gegenstand dabei.</p>') +
    '<p class="hint">Steht unten schon im Formular' +
    (L.items.length > 1 ? '. Gegenstand antippen zum Wechseln' : '') +
    ', danach «Verteilen».</p></div>';
  return h;
}
Object.assign(XA, {
  lootRoll: () => {
    const f = lootFoes();
    S.lootHoard = !!($('#lootHoard') || {}).checked;
    const L = lootGen(f.list, S.lootHoard);
    if (!L) {
      bannerToast('Keine Gegner', 'Setze zuerst Gegner aus dem Bestiarium in einen Kampf.');
      return;
    }
    L.foes = f.list;
    S.loot = L;
    S.lootSel = L.items[0] || null;
    /* V4 (PO 24.12.): gleich ins Formular, ohne Zwischenschritt */
    lootToForm();
    /* Nutzertest 15.12.: Ergebnis zeigen – es steht im (sonst zugeklappten) Bereich «Beute und Erfahrung verteilen» */
    setTimeout(() => {
      const r = $('.lootres');
      if (r) r.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 60);
  },
  lootItem: (t, a) => {
    S.lootSel = S.lootSel === a ? null : a;
    lootToForm(true);
  }
});
/* Was die SL von Hand getippt oder gewählt hat, bleibt stehen; nur die Vorgaben der letzten gewürfelten Beute werden ersetzt */
function lootToForm(byChip) {
  const L = S.loot;
  if (!L) return;
  const nh = lootHeroes(),
    old = S.gPre || {};
  L.filled = true;
  /* NT-70 (Nutzertest 24.12.): an einen einzelnen Helden gehen alle Münzen, nicht nur sein Anteil (der Rest war still weg) */
  const to1 = $('#gTo')?.value || old.to || 'all',
    share = to1 === 'all' ? nh : 1;
  const rest = L.items
    .filter((k) => k !== S.lootSel)
    .map((k) => MAGIC_ITEMS[k].name)
    .concat(
      L.scroll ? [L.scroll] : [],
      L.vals.map((v) => v.n + ' (' + v.v + ' GM)'),
      /* Nutzertest 15.12.: Rest beim Teilen nicht still verlieren */
      share > 1 && L.gm % share ? ['Rest ' + (L.gm % share) + ' GM'] : []
    );
  S.gPre = {
    to: 'all',
    xp: (!lootXpDone(L) && Math.floor(L.xp / nh)) || '',
    gm: Math.floor(L.gm / share) || '',
    roll: true,
    item: S.lootSel || '',
    text: rest.join(', '),
    lootText: rest.join(', '),
    xpOf: L.foes
  };
  const hand = {};
  for (const [k, id] of Object.entries({ to: 'gTo', xp: 'gXp', gm: 'gGm', item: 'gItem', text: 'gText' })) {
    const v = $('#' + id)?.value;
    if (!v || v === 'all' || (byChip && k === 'item')) continue;
    const own = v !== String(old[k] ?? '') ? v : old.hand?.[k];
    if (own) hand[k] = own;
  }
  Object.assign(S.gPre, hand, { hand });
  /* freier Eintrag: Getipptes und Wertsachen zusammen, sonst fehlte eines von beiden */
  if (hand.text) S.gPre.text = S.gPre.lootText = [hand.text, rest.join(', ')].filter(Boolean).join('\n');
  /* NT-83 (Nutzertest 25.12.): paintCamp zeichnet nicht, solange ein Feld den Fokus hat – nach dem Tipp auf «An» blieben die
     alten Beträge und Texte stehen, und die Rückfrage vor «an alle» erkannte die Wertsachen nicht mehr */
  if ($('#dmTools')?.contains(document.activeElement)) document.activeElement.blur();
  paintCamp(true);
}
document.addEventListener('change', (ev) => {
  if (ev.target?.id === 'gTo' && S.loot && S.gPre?.roll) {
    /* «Alle» nach einem Helden: die Handauswahl nicht aus der letzten Vorgabe zurückholen */
    if (ev.target.value === 'all' && S.gPre.hand) delete S.gPre.hand.to;
    lootToForm();
  }
});
/* Jede Meldung vom Tisch kann das Formular neu zeichnen: Was die SL schon gewählt oder getippt hat, bleibt stehen.
   Sonst sprang «An» auf «Alle am Tisch» zurück. Eine neue Vorgabe (S.gPre) ersetzt es wie bisher. */
const GIFT_F = ['gTo', 'gXp', 'gGm', 'gItem', 'gText', 'gInsp'];
function giftNote(ev) {
  const e = ev.target;
  if (!GIFT_F.includes(e?.id)) return;
  const pre = S.gPre || null;
  if (!S.gIn || S.gIn.pre !== pre) S.gIn = { pre, v: {} };
  S.gIn.v[e.id] = e.type === 'checkbox' ? e.checked : e.value;
}
document.addEventListener('input', giftNote);
document.addEventListener('change', giftNote);
function giftRestore() {
  if (!S.gIn || S.gIn.pre !== (S.gPre || null)) return;
  for (const [id, v] of Object.entries(S.gIn.v)) {
    const e = $('#' + id);
    if (!e || (e.tagName === 'SELECT' && ![...e.options].some((o) => o.value === v))) continue;
    if (e.type === 'checkbox') e.checked = v;
    else e.value = v;
  }
}
/* Gegner merken, bevor ein Kampf beendet wird (danach sind sie weg) */
document.addEventListener(
  'click',
  (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest('[data-act="fightEnd"]');
    if (!t || !S.combat || !S.combat.active) return;
    const l = (S.combat.npcs || []).filter((x) => !x.ally && !x.reserve);
    if (l.length) {
      const dead = l.filter((x) => x.hpMax > 0 && x.hp <= 0);
      S.lastFoes = (dead.length ? dead : l).map((x) => ({ mid: x.mid, hp: x.hp, hpMax: x.hpMax }));
      const xp = dead.reduce((s2, x) => s2 + (CR_XP[(BESTIARY[x.mid] || [])[1]] || 0), 0);
      const cnt = {};
      dead.forEach((x) => {
        const n = (BESTIARY[x.mid] || [x.name || '?'])[0];
        cnt[n] = (cnt[n] || 0) + 1;
      });
      S.fightDone = dead.length
        ? {
            xp,
            n: dead.length,
            names: Object.entries(cnt)
              .map(([n, k]) => (k > 1 ? k + '× ' : '') + n)
              .join(', '),
            t: Date.now()
          }
        : null;
    }
  },
  true
);
/* Nach dem Kampf: besiegte Gegner und ihre EP direkt vorschlagen */
function fightDoneBox() {
  const F = S.fightDone;
  if (!F || Date.now() - F.t > 3 * 3600e3) return '';
  const nh = lootHeroes();
  const per = Math.floor(F.xp / nh);
  return (
    '<div class="fdone"><div><b>Kampf vorbei: ' +
    F.n +
    ' Gegner besiegt</b><small>' +
    esc(F.names) +
    ' · ' +
    F.xp.toLocaleString('de-CH') +
    ' EP' +
    (nh > 1 ? ' (' + per.toLocaleString('de-CH') + ' je Held)' : '') +
    '</small></div>' +
    '<div class="chips"><button class="btn sm" data-act="fdXp">EP verteilen</button><button class="btn sm ghost" data-act="lootRoll">🎲 Beute würfeln</button><button class="x" data-act="fdClose" aria-label="Schliessen">×</button></div></div>'
  );
}
Object.assign(XA, {
  fdXp: () => {
    const F = S.fightDone;
    if (!F) return;
    const nh = lootHeroes();
    S.gPre = Object.assign({}, S.gPre || {}, {
      to: 'all',
      xp: Math.floor(F.xp / nh) || '',
      xpOf: S.lastFoes,
      text: (S.gPre && S.gPre.text) || 'Sieg über ' + F.names
    });
    S.fightDone = null;
    paintCamp(true);
    setTimeout(() => {
      const b = $('[data-act="gift"]');
      if (b) {
        b.scrollIntoView({ block: 'center', behavior: 'smooth' });
        b.classList.add('glowbtn');
        setTimeout(() => b.classList.remove('glowbtn'), 2400);
      }
    }, 60);
  },
  fdClose: () => {
    S.fightDone = null;
    paintCamp(true);
  }
});
/* Nach dem Verteilen: Vorbelegung und Beute leeren */
const _gift0 = XA.gift;
/* NT-26 (Nutzertest 24.12.): EP eines Kampfs nur einmal vorschlagen, ob über «EP verteilen» oder die gewürfelte Beute */
function lootXpDone(L) {
  return !!L?.foes?.length && S.xpDone === L.foes;
}
XA.gift = function () {
  S.gKeep = null;
  const n0 = S.meta?.gifts?.at(-1)?.id,
    xpOf = S.gPre?.xpOf;
  const r = _gift0.apply(this, arguments);
  /* Nutzertest 15.12.: Gegenstand nicht an alle – bleibt für einen Helden im Formular */
  const keep = S.gKeep;
  S.gKeep = null;
  S.gPre = keep;
  const g = S.meta?.gifts?.at(-1),
    sent = !!g && g.id !== n0;
  if (sent || keep) S.gIn = null;
  if (sent && g.xp && xpOf) {
    S.xpDone = xpOf;
    if (xpOf === S.lastFoes) S.fightDone = null;
  }
  if (!keep) {
    /* gewürfelt, aber noch nicht übernommen: bleibt stehen, sonst wäre die Beute ohne Meldung weg */
    if (sent && S.loot?.filled) {
      S.loot = null;
      S.lootSel = null;
    }
    /* NT-41 (Nutzertest 24.12.): ein von Hand getippter Betrag blieb stehen und ging mit der nächsten Beute nochmals mit */
    if (sent)
      for (const id of ['gXp', 'gGm', 'gItem', 'gText']) {
        const e = $('#' + id);
        if (e) e.value = '';
      }
    if (sent && $('#gInsp')) $('#gInsp').checked = false;
  } else paintCamp(true);
  return r;
};
