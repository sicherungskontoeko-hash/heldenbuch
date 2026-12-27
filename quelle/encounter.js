/* ==== Gegner- und Begegnungsmanager (P06) ==== */
const CR_XP = {
  0: 10,
  '1/8': 25,
  '1/4': 50,
  '1/2': 100,
  1: 200,
  2: 450,
  3: 700,
  4: 1100,
  5: 1800,
  6: 2300,
  7: 2900,
  8: 3900,
  9: 5000,
  10: 5900,
  11: 7200,
  12: 8400,
  13: 10000,
  14: 11500,
  15: 13000,
  16: 15000,
  17: 18000,
  18: 20000,
  19: 22000,
  20: 25000
};
/* XP-Budget pro Charakter (Niedrig / Moderat / Hoch), SRD 5.2.1 */
const XP_BUDGET = [
  null,
  [50, 75, 100],
  [100, 150, 200],
  [150, 225, 400],
  [250, 375, 500],
  [500, 750, 1100],
  [600, 1000, 1400],
  [750, 1300, 1700],
  [1000, 1700, 2100],
  [1300, 2000, 2600],
  [1600, 2300, 3100],
  [1900, 2900, 4100],
  [2200, 3700, 4700],
  [2600, 4200, 5400],
  [2900, 4900, 6200],
  [3300, 5400, 7800],
  [3800, 6100, 9800],
  [4500, 7200, 11700],
  [5000, 8700, 14200],
  [5500, 10700, 17200],
  [6400, 13200, 22000]
];
const ENC_KEY = 'hb_encounters';
const ENC_LIMIT = 300,
  ENC_ROW_LIMIT = 30,
  ENC_PARTY_LIMIT = 10;
function encInt(v, min, max) {
  const n = Number(v);
  return v !== null && v !== undefined && v !== '' && Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}
function encRows(mobs) {
  if (!Array.isArray(mobs) || mobs.length > ENC_LIMIT) return null;
  const out = [];
  let total = 0;
  for (const m of mobs) {
    if (!m || !ownKey(BESTIARY, m.mid)) return null;
    const n = encInt(m.n, 1, ENC_ROW_LIMIT);
    if (n === null || (total += n) > ENC_LIMIT) return null;
    out.push({ mid: m.mid, n });
  }
  return out;
}
function encDraftRows(mobs) {
  return Array.isArray(mobs) ? encRows(mobs.filter((m) => m?.mid !== '')) : null;
}
function encLoad() {
  try {
    const list = JSON.parse(localStorage.getItem(ENC_KEY) || '[]');
    return Array.isArray(list)
      ? list
          .slice(0, 40)
          .filter((x) => x && typeof x.name === 'string' && encRows(x.mobs)?.length)
          .map((x) => ({ ...x, name: x.name.slice(0, 200), mobs: encRows(x.mobs) }))
      : [];
  } catch (e) {
    return [];
  }
}
function encLead() {
  return !S.meta.dm || isDM();
}
function encParty(np, lv) {
  const n = encInt(np, 1, ENC_PARTY_LIMIT),
    l = encInt(lv, 1, 20);
  return n && l ? Array(n).fill(l) : [];
}
function encWarn() {
  bannerToast('Ungültige Begegnung', '1–30 Monster pro Zeile, höchstens 300 insgesamt. Prüfe die Eingaben.');
  return false;
}
function npcKnownHp(x) {
  return (
    !!x &&
    Number.isSafeInteger(x.hpMax) &&
    x.hpMax > 0 &&
    x.hpMax <= 1e6 &&
    Number.isSafeInteger(x.hp) &&
    x.hp >= 0 &&
    x.hp <= x.hpMax
  );
}
function npcHpDelta(x, n, mode) {
  if (!npcKnownHp(x) || !Number.isSafeInteger(n) || n < 0 || !['heal', 'dmg', 'half'].includes(mode)) return x;
  return {
    ...x,
    hp:
      mode === 'heal'
        ? Math.min(x.hpMax, x.hp + Math.floor(n * hxBlightHealFactor('n:' + x.id)))
        : Math.max(0, x.hp - (mode === 'half' ? Math.floor(n / 2) : n))
  };
}
function npcCtxAttrs() {
  return ' data-npc-room="' + esc(S.camp || '') + '" data-npc-fight="' + esc(S.combat?.id || '') + '"';
}
function npcCtxOK(t, id) {
  const c = S.combat;
  return !!(
    c?.active &&
    encLead() &&
    (!id || (c.npcs || []).some((x) => x.id === id)) &&
    (t?.dataset?.npcFight === undefined ||
      (t.dataset.npcFight === (c.id || '') && t.dataset.npcRoom === (S.camp || '')))
  );
}
function npcModalOK(t, id) {
  return (
    npcCtxOK(t, id) &&
    S.modal === 'npc' &&
    S.npcEdit?.id === id &&
    S.npcEdit.fight === S.combat.id &&
    S.npcEdit.room === S.camp &&
    (t?.dataset?.npcEdit === undefined || t.dataset.npcEdit === S.npcEdit.token)
  );
}
let npcEditSeq = 0;
function encNewId() {
  const c = S.combat,
    used = new Set((c?.npcs || []).map((x) => x.id));
  for (const op of c?.hpOps || []) {
    for (const x of op.changes || []) used.add(x.target);
    for (const x of op.effectTargets || []) used.add(x);
    for (const x of op.retiredTargets || []) used.add(x);
  }
  let id;
  do {
    id = 'n' + hpNewId();
  } while (used.has(id));
  return id;
}
function encStore(list) {
  try {
    const raw = JSON.stringify(list);
    localStorage.setItem(ENC_KEY, raw);
    if (localStorage.getItem(ENC_KEY) !== raw) throw Error('verify');
    return true;
  } catch (e) {
    bannerToast('Begegnung nicht gespeichert', 'Speicher prüfen und erneut versuchen.');
    return false;
  }
}
function partyLevels() {
  return players()
    .filter(([, p]) => p && p.level)
    .map(([, p]) => encInt(p.level, 1, 20) || 1); /* die Spielleitung zählt nur mit, wenn sie selbst mitspielt */
}
function encXp(mobs) {
  return (encRows(mobs) || []).reduce((s, m) => s + (CR_XP[BESTIARY[m.mid][1]] || 0) * m.n, 0);
}
function encRating(xp, levels) {
  if (
    !Array.isArray(levels) ||
    !levels.length ||
    levels.length > 100 ||
    levels.some((l) => encInt(l, 1, 20) === null) ||
    !Number.isFinite(xp) ||
    xp < 0
  )
    return null;
  const b = [0, 1, 2].map((i) => levels.reduce((s, l) => s + XP_BUDGET[Math.max(1, Math.min(20, l))][i], 0));
  const label =
    xp <= 0
      ? '—'
      : xp <= b[0]
        ? 'Niedrig'
        : xp <= b[1]
          ? 'Moderat'
          : xp <= b[2]
            ? 'Hoch'
            : 'Über „Hoch“ – sehr gefährlich';
  return { b, label, cls: xp <= b[0] ? 'lo' : xp <= b[1] ? 'mid' : xp <= b[2] ? 'hi' : 'xx' };
}
/* NT-07 (Nutzertest 24.12.): höchste vergebene Nummer dieser Art. Die Anzahl allein ergab nach dem Entfernen von «1» ein
   zweites «Goblin-Krieger 2». */
function mobNo(list, own) {
  const l = (list || []).filter(own);
  return l.reduce((a, x) => Math.max(a, +(/ (\d{1,4})$/.exec(String(x.name || '')) || [])[1] || 0), l.length);
}
function mkMobs(mid, n, opts, existing) {
  const M = ownKey(BESTIARY, mid) ? BESTIARY[mid] : null;
  n = encInt(n, 1, ENC_ROW_LIMIT);
  if (!M || n === null) return [];
  opts = opts || {};
  const same = mobNo(existing, (x) => x.mid === mid);
  const out = [];
  const d20i = () => {
    const a1 = 1 + Math.floor(rnd() * 20);
    return opts.surprised ? Math.min(a1, 1 + Math.floor(rnd() * 20)) : a1;
  };
  const shared = opts.groupInit ? d20i() : null;
  const grp = opts.groupInit ? encNewId() : null;
  for (let i = 0; i < n; i++) {
    const r = shared ?? d20i();
    const roll = opts.rollHp && /W/i.test(String(M[4] || '')) ? rollExpr(M[4]) : null;
    const hp = roll && !roll.invalid && Number.isFinite(roll.total) ? Math.max(1, roll.total) : M[3];
    out.push({
      id: encNewId(),
      mid,
      name: M[0] + (n > 1 || same ? ' ' + (same + i + 1) : ''),
      v: r + M[6],
      dex: M[6],
      hp,
      hpMax: hp,
      ac: M[2],
      grp,
      cond: [],
      reserve: opts.reserve ? true : undefined
    });
  }
  return out;
}
function encBuild(mobs, label, opts, c) {
  const rows = encRows(mobs),
    all = (c.npcs || []).slice();
  if (!rows?.length || rows.reduce((n, m) => n + m.n, all.length) > ENC_LIMIT) return null;
  const add = [];
  for (const m of rows) add.push(...mkMobs(m.mid, m.n, opts, all.concat(add)));
  const what = rows.map((m) => m.n + '× ' + BESTIARY[m.mid][0]).join(', ');
  return {
    add,
    what,
    doc: {
      ...c,
      npcs: all.concat(add),
      t: Date.now(),
      log: clog(
        c,
        (
          (label ? String(label).slice(0, 200) + ': ' : '') +
          what +
          (opts?.reserve ? ' warten als Verstärkung' : ' treten dem Kampf bei')
        ).slice(0, 1000)
      )
    }
  };
}
function encInsert(mobs, label, opts) {
  const c = S.combat;
  if (!c?.active || !encLead()) return false;
  const r = encBuild(mobs, label, opts, c);
  if (!r) return encWarn();
  saveCombat(r.doc);
  pushLog({
    label: label || 'Gegner',
    total: r.add.length + '×',
    detail:
      r.what + (opts?.reserve ? ' · als Verstärkung bereit (noch nicht in der Reihenfolge)' : ' · Initiative gewürfelt')
  });
  return true;
}

/* ---------- Kompakte Gegnerzeile + Detaildialog ---------- */
function npcBits(x) {
  if (!x.hpMax) return '';
  const dm = isDM() || !S.meta.dm;
  const cond = (typeof npcConds === 'function' ? npcConds(x) : x.cond || [])
    .filter((k) => ownKey(COND, k))
    .map((k) => '<span class="ncond">' + esc(COND[k].name) + '</span>')
    .join('');
  if (!dm) return '<span class="nst">' + npcState(x) + '</span>' + cond;
  const sel = (S.npcSel || []).includes(x.id),
    ctx = npcCtxAttrs();
  const pct = Math.max(0, Math.min(100, (+x.hp / +x.hpMax) * 100)) || 0; /* nur endliche Zahl in CSS */
  return (
    '<span class="nhp' +
    (x.hp <= 0 ? ' dead' : '') +
    '"><i class="nbar"><i style="width:' +
    pct +
    '%"></i></i>TP ' +
    esc(x.hp) +
    '/' +
    esc(x.hpMax) +
    ' · RK ' +
    esc(x.ac) +
    '</span>' +
    cond +
    '<span class="nctl"><input type="number" id="nh_' +
    esc(x.id) +
    '" placeholder="TP" aria-label="Betrag"><button class="btn sm dmg" data-act="npcHp" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    ' data-d="dmg" aria-label="Schaden">−</button><button class="btn sm heal" data-act="npcHp" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    ' data-d="heal" aria-label="Heilen">+</button>' +
    '<button class="btn sm ghost" data-act="npcOpen" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    ' aria-label="Details">⋯</button><button class="nsel' +
    (sel ? ' on' : '') +
    '" data-act="npcSel" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    ' aria-label="Auswählen" title="Für Sammelaktionen auswählen">' +
    (sel ? '✓' : '') +
    '</button></span>'
  );
}
function npcModal(id) {
  if (!id || !npcCtxOK(null, id)) return false;
  const c = S.combat,
    x = (c.npcs || []).find((y) => y.id === id);
  const M = ownKey(BESTIARY, x.mid) ? BESTIARY[x.mid] : null;
  S.npcEdit = { id, fight: c.id, room: S.camp, token: String(++npcEditSeq), hp: x.hp, hpMax: x.hpMax };
  const ctx = npcCtxAttrs() + ' data-npc-edit="' + S.npcEdit.token + '"';
  const m = $('#modal');
  S.modal = 'npc';
  m.innerHTML =
    '<div class="dlg npcdlg" role="dialog" aria-modal="true" aria-label="' +
    esc(x.name) +
    '"><div class="dph">' +
    (typeof mobPic === 'function' ? mobPic(x.mid, 'mpicD') : '') +
    '<h3>' +
    esc(x.name) +
    '</h3><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    (M
      ? '<p class="hint" style="margin-top:0">' +
        esc(M[0]) +
        ' · HG ' +
        esc(M[1]) +
        ' · ' +
        esc(CR_XP[M[1]]) +
        ' EP · Bewegung ' +
        esc(M[5]) +
        '</p>'
      : '') +
    (typeof mobSaveRow === 'function' ? mobSaveRow(x.mid, x.name) : '') +
    '<div class="row npcstats">' +
    field('Name', '<input type="text" id="npcN" value="' + esc(x.name) + '">') +
    field(
      'TP',
      '<input type="number" id="npcHpV" min="0" max="1000000" step="1" value="' +
        esc(x.hp ?? '') +
        '"' +
        (x.compId ? ' disabled' : '') +
        '>'
    ) +
    field(
      'TP-Maximum',
      '<input type="number" id="npcHpM" min="1" max="1000000" step="1" value="' +
        esc(x.hpMax ?? '') +
        '"' +
        (x.compId ? ' disabled' : '') +
        '>'
    ) +
    field(
      'RK',
      '<input type="number" id="npcAc" min="0" max="100" step="1" value="' +
        esc(x.ac ?? '') +
        '"' +
        (x.compId ? ' disabled' : '') +
        '>'
    ) +
    field('Initiative', '<input type="number" id="npcV" value="' + esc(x.v) + '">') +
    '</div>' +
    (x.compId ? '<p class="hint">Begleiter: TP und RK im Begleiterbogen verwalten.</p>' : '') +
    '<h4>Zustände</h4><div class="chips">' +
    Object.entries(COND)
      .map(([k, cd]) =>
        chip(
          (x.cond || []).includes(k),
          cd.name,
          'data-act="npcCond" data-arg="' +
            esc(x.id) +
            '"' +
            ctx +
            ' data-c="' +
            esc(k) +
            '" title="' +
            esc(cd.text) +
            '"'
        )
      )
      .join('') +
    '</div>' +
    (M
      ? '<h4>Angriffe' +
        (c.turn === 'n:' + x.id && typeof mobAtkMax === 'function'
          ? ' <small>' + esc(x.atkN || 0) + ' von ' + esc(mobAtkMax(x.mid)) + ' diesen Zug</small>'
          : '') +
        '</h4><div class="chips">' +
        M[7]
          .map(
            (a, j) =>
              '<button class="btn sm ghost" data-act="npcAtk" data-arg="' +
              esc(x.id) +
              '" data-j="' +
              esc(j) +
              '">' +
              esc(a[0]) +
              ' ' +
              sgn(a[1]) +
              ' · ' +
              esc(a[2]) +
              '</button>'
          )
          .join('') +
        '</div>' +
        (M[8] ? '<p class="hint">' + esc(M[8]) + '</p>' : '')
      : '') +
    '<h4>Notiz</h4><textarea id="npcNote" rows="2" placeholder="z. B. verletzt am Bein, flieht bei halben TP">' +
    esc(x.note || '') +
    '</textarea>' +
    '<div class="chips end"><button class="btn ghost" data-act="npcDup" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    (x.compId ? ' disabled' : '') +
    '>Duplizieren</button><button class="btn ghost" data-act="npcDel" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    '>Entfernen</button><button class="btn" data-act="npcSave" data-arg="' +
    esc(x.id) +
    '"' +
    ctx +
    '>Speichern</button></div></div>';
  m.hidden = false;
}
function npcBulkBar() {
  const sel = (S.npcSel || []).filter((id) => ((S.combat && S.combat.npcs) || []).some((x) => x.id === id));
  S.npcSel = sel;
  const lead = !S.meta.dm || isDM();
  if (!lead || !S.combat || !S.combat.active) return '';
  const npcs = S.combat.npcs || [];
  const grps = Object.create(null);
  const ctx = npcCtxAttrs();
  npcs.forEach((x) => {
    const k = x.mid || x.name;
    (grps[k] = grps[k] || []).push(x.id);
  });
  const quick = Object.entries(grps)
    .filter(([, ids]) => ids.length > 1)
    .map(
      ([k, ids]) =>
        '<button class="chip" ' +
        ctx +
        ' data-act="npcSelGrp" data-arg="' +
        esc(k) +
        '">Alle ' +
        esc((ownKey(BESTIARY, k) ? BESTIARY[k] : [k])[0]) +
        ' (' +
        ids.length +
        ')</button>'
    )
    .join('');
  if (!sel.length) return quick ? '<div class="bulk"><span class="tinfo">Gruppen:</span>' + quick + '</div>' : '';
  return (
    '<div class="bulk on"><b>' +
    sel.length +
    ' ausgewählt</b><input type="number" id="bulkN" placeholder="TP" aria-label="Betrag"><button class="btn sm dmg" ' +
    ctx +
    ' data-act="bulkHp" data-arg="dmg">Schaden</button><button class="btn sm ghost" ' +
    ctx +
    ' data-act="bulkHp" data-arg="half">½ Schaden</button><button class="btn sm heal" ' +
    ctx +
    ' data-act="bulkHp" data-arg="heal">Heilen</button>' +
    '<select id="bulkCond"' +
    ctx +
    ' aria-label="Zustand"><option value="">+ Zustand …</option>' +
    Object.entries(COND)
      .map(([k, cd]) => '<option value="' + k + '">' + cd.name + '</option>')
      .join('') +
    '</select>' +
    '<span class="bsave"><select id="bulkAb" aria-label="Rettungswurf-Attribut"><option value="">Bonus von Hand</option>' +
    MSAVE_AB.map((a, i) => '<option value="' + i + '">' + a + ' (aus den Werten)</option>').join('') +
    '</select><input type="number" id="bulkSv" placeholder="RW-Bonus" aria-label="Rettungswurf-Bonus" value="0"><input type="number" id="bulkDc" placeholder="SG" aria-label="SG"><button class="btn sm ghost" ' +
    ctx +
    ' data-act="bulkSave">Rettungswürfe würfeln</button></span>' +
    quick +
    '<button class="link" data-act="npcSelNone">Auswahl aufheben</button></div>'
  );
}
function encHtml() {
  S.enc = S.enc || { name: '', mobs: [{ mid: '', n: 1 }], lv: '', np: '' };
  const E = S.enc;
  const auto = partyLevels();
  const levels = auto.length ? auto : encParty(E.np, E.lv);
  const valid = encDraftRows(E.mobs) || [];
  const xp = encXp(valid);
  const r = encRating(xp, levels);
  const opts =
    '<option value="">— Monster —</option>' +
    (typeof HABITATS !== 'undefined'
      ? Object.keys(HABITATS)
          .map((h) => {
            const l = Object.entries(BESTIARY)
              .filter(([k]) => mobHab(k)[0] === h)
              .sort((a, b) => crNum(a[1][1]) - crNum(b[1][1]));
            return l.length
              ? '<optgroup label="' +
                  esc(HABITATS[h]) +
                  '">' +
                  l
                    .map(([k, mm]) => '<option value="' + k + '">' + esc(mm[0]) + ' (HG ' + mm[1] + ')</option>')
                    .join('') +
                  '</optgroup>'
              : '';
          })
          .join('')
      : Object.entries(BESTIARY)
          .sort((a, b) => cmpDe(a[1][0], b[1][0]))
          .map(([k, mm]) => '<option value="' + k + '">' + esc(mm[0]) + ' (HG ' + mm[1] + ')</option>')
          .join(''));
  const saved = encLoad();
  return (
    '<div class="dlg encdlg" role="dialog" aria-modal="true" aria-label="Begegnung planen"><div class="dph"><h3>Begegnung planen</h3><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    (typeof encRandBox === 'function' ? encRandBox() : '') +
    '<div class="row">' +
    field(
      'Name der Begegnung',
      '<input type="text" id="encName" value="' + esc(E.name) + '" placeholder="z. B. Hinterhalt am Pass">'
    ) +
    '</div>' +
    '<div class="encmobs">' +
    E.mobs
      .map(
        (mo, i) =>
          '<div class="encm"><select data-enc="mid" data-i="' +
          esc(i) +
          '" aria-label="Monster">' +
          opts.replace('value="' + mo.mid + '"', 'value="' + mo.mid + '" selected') +
          '</select><input type="number" min="1" max="30" value="' +
          mo.n +
          '" data-enc="n" data-i="' +
          esc(i) +
          '" aria-label="Anzahl"><span class="encxp">' +
          (BESTIARY[mo.mid] ? CR_XP[BESTIARY[mo.mid][1]] * mo.n + ' EP' : '') +
          '</span><button class="x" data-act="encRm" data-arg="' +
          esc(i) +
          '" aria-label="Entfernen">×</button></div>'
      )
      .join('') +
    '</div>' +
    '<button class="btn sm ghost" data-act="encAddRow">+ Monster</button>' +
    '<div class="encsum"><div><small>Gesamt</small><b>' +
    xp.toLocaleString('de-CH') +
    ' EP</b></div>' +
    (r
      ? '<div class="encr ' +
        r.cls +
        '"><small>Schwierigkeit für ' +
        levels.length +
        (levels.length === 1 ? ' Held' : ' Helden') +
        ' (Stufe ' +
        [...new Set(levels)].join('/') +
        ')</small><b>' +
        r.label +
        '</b><span>Niedrig ≤ ' +
        r.b[0] +
        ' · Moderat ≤ ' +
        r.b[1] +
        ' · Hoch ≤ ' +
        r.b[2] +
        '</span></div>'
      : '<div class="encr"><small>Gruppe</small><span>Anzahl und Stufe eingeben (oder am Tisch spielen – dann automatisch)</span></div>') +
    '</div>' +
    (auto.length
      ? ''
      : '<div class="row">' +
        field('Anzahl Helden', '<input type="number" min="1" max="10" data-enc="np" value="' + esc(E.np) + '">') +
        field('Stufe', '<input type="number" min="1" max="20" data-enc="lv" value="' + esc(E.lv) + '">') +
        '</div>') +
    '<div class="chips encopt"><label class="chk"><input type="checkbox" id="encGrp"' +
    (S.encGrp !== false ? ' checked' : '') +
    '> gemeinsame Initiative</label><label class="chk"><input type="checkbox" id="encRoll"' +
    (S.encRoll ? ' checked' : '') +
    '> TP würfeln</label>' +
    (S.combat && S.combat.active
      ? '<label class="chk" title="Nachteil auf den Initiativewurf"><input type="checkbox" id="encSur"' +
        (S.encSur ? ' checked' : '') +
        '> überrascht</label><label class="chk" title="Wartet und greift später ein"><input type="checkbox" id="encRes"' +
        (S.encRes ? ' checked' : '') +
        '> als Verstärkung</label>'
      : '') +
    '</div>' +
    (S.combat && S.combat.active && (!S.meta.dm || isDM())
      ? '<details class="encman"><summary>Gegner ohne Werte (nur Name und Initiative)</summary><div class="chips"><input type="text" id="npcName" placeholder="z. B. Hauptmann Vorn" aria-label="Name"><input type="number" id="npcBonus" placeholder="Bonus" aria-label="Initiativebonus" value="0"><button class="btn ghost sm" data-act="npcAdd"' +
        npcCtxAttrs() +
        '>Würfeln und hinzufügen</button></div></details>' +
        ((S.combat.npcs || []).some((x) => x.mid)
          ? '<button class="link" data-act="encFromFight">Gegner aus dem laufenden Kampf übernehmen</button>'
          : '')
      : '') +
    '<div class="chips end">' +
    (S.combat && S.combat.active && (!S.meta.dm || isDM())
      ? '<button class="btn" data-act="encGo"' + (valid.length ? '' : ' disabled') + '>In den Kampf einsetzen</button>'
      : S.camp && (!S.meta.dm || isDM())
        ? '<button class="btn" data-act="encFight"' + (valid.length ? '' : ' disabled') + '>Kampf beginnen</button>'
        : '') +
    '<button class="btn ghost" data-act="encSave"' +
    (valid.length ? '' : ' disabled') +
    '>Als Vorlage speichern</button></div>' +
    (saved.length
      ? '<h4>Gespeicherte Begegnungen</h4><div class="enclist">' +
        saved
          .map(
            (s, i) =>
              '<div class="encs"><div><b>' +
              esc(s.name || 'Begegnung') +
              '</b><small>' +
              esc(s.mobs.map((mo) => mo.n + '× ' + (BESTIARY[mo.mid] || ['?'])[0]).join(', ')) +
              ' · ' +
              encXp(s.mobs).toLocaleString('de-CH') +
              ' EP</small></div><button class="btn sm ghost" data-act="encLoadT" data-arg="' +
              esc(i) +
              '">Laden</button>' +
              (S.combat && S.combat.active && (!S.meta.dm || isDM())
                ? '<button class="btn sm" data-act="encUse" data-arg="' + esc(i) + '">Einsetzen</button>'
                : '') +
              '<button class="x" data-act="encDelT" data-arg="' +
              esc(i) +
              '" aria-label="Löschen">×</button></div>'
          )
          .join('') +
        '</div>'
      : '') +
    '</div>'
  );
}
function encPlanner() {
  const m = $('#modal');
  S.modal = 'enc';
  m.innerHTML = encHtml();
  m.hidden = false;
}
/* K-02 (Grossaudit): Nach einer Zahleneingabe nur EP, Schwierigkeit und Knöpfe nachführen. Ein Neuaufbau ersetzte den Knopf
   unter dem Finger (der Tipp auf «In den Kampf einsetzen» verpuffte) oder öffnete den Dialog nach dem Einsetzen wieder. */
function encRefresh() {
  const m = $('#modal');
  if (S.modal !== 'enc' || !m || m.hidden) return;
  const neu = document.createElement('div');
  neu.innerHTML = encHtml();
  for (const q of ['.encxp', '.encsum']) {
    const from = neu.querySelectorAll(q);
    m.querySelectorAll(q).forEach((x, i) => from[i] && (x.innerHTML = from[i].innerHTML));
  }
  for (const a of ['encGo', 'encFight', 'encSave']) {
    const x = m.querySelector('[data-act="' + a + '"]'),
      y = neu.querySelector('[data-act="' + a + '"]');
    if (x && y) x.disabled = y.disabled;
  }
}
function encOpts() {
  const g = $('#encGrp'),
    r = $('#encRoll'),
    su = $('#encSur'),
    re = $('#encRes');
  if (g) S.encGrp = g.checked;
  if (r) S.encRoll = r.checked;
  if (su) S.encSur = su.checked;
  if (re) S.encRes = re.checked;
  return { groupInit: S.encGrp !== false, rollHp: !!S.encRoll, surprised: !!S.encSur, reserve: !!S.encRes };
}
/* V5 (PO 24.12.): Nach dem Einsetzen ist der Planer leer, sonst kamen die alten Gegner mit der Verstärkung nochmals.
   Dieselbe Gruppe holt «Gegner aus dem laufenden Kampf übernehmen» zurück. */
function encReset() {
  S.enc = { name: '', mobs: [{ mid: '', n: 1 }], lv: S.enc?.lv || '', np: S.enc?.np || '' };
  S.encSur = S.encRes = false;
}
const updNpc = (id, fn, logx, hpSpec) => {
  const c = S.combat;
  if (!id || !npcCtxOK(null, id)) return false;
  const npcs = (c.npcs || []).map((x) => (x.id === id ? fn({ ...x }) : x));
  const next = Object.assign({}, c, {
    npcs,
    effects: hxBlightPrune(c, npcs),
    t: Date.now(),
    log: logx ? clog(c, logx) : c.log
  });
  if (hpSpec) return hpSaveCombat(next, [{ target: id, ...hpSpec }]);
  saveCombat(next);
  return true;
};
Object.assign(XA, {
  npcOpen: (t, a) => {
    if (npcCtxOK(t, a)) npcModal(a);
  },
  npcCond: (t, a) => {
    const k = t?.dataset?.c;
    if (!npcModalOK(t, a) || !ownKey(COND, k)) return false;
    updNpc(a, (x) => {
      const cs = (x.cond || []).slice(),
        i = cs.indexOf(k);
      if (i >= 0) cs.splice(i, 1);
      else cs.push(k);
      return { ...x, cond: cs };
    });
    if (npcModalOK(t, a)) npcModal(a);
    return true;
  },
  npcSave: (t, a) => {
    if (!npcModalOK(t, a)) return false;
    const v = (id) => $('#' + id)?.value;
    const x = S.combat.npcs.find((y) => y.id === a);
    const parse = (id, lo, hi, old) => (v(id) === '' || v(id) == null ? (old ?? undefined) : encInt(v(id), lo, hi));
    let max = parse('npcHpM', 1, 1e6, x.hpMax),
      hp = parse('npcHpV', 0, 1e6, x.hp),
      ac = parse('npcAc', 0, 100, x.ac),
      iv = parse('npcV', -1000, 1000, x.v);
    if ([max, hp, ac, iv].some((q) => q === null) || (hp != null && max == null) || (max != null && hp == null)) {
      bannerToast('Werte prüfen', 'TP und TP-Maximum gemeinsam angeben; nur ganze Zahlen im zulässigen Bereich.');
      return false;
    }
    if (!x.compId) {
      if (hp === S.npcEdit.hp) hp = x.hp;
      if (max === S.npcEdit.hpMax) max = x.hpMax;
    }
    const name = (v('npcN') || x.name).trim().slice(0, 200) || x.name;
    const spec =
      !x.compId && max != null && (hp !== x.hp || max !== x.hpMax)
        ? { kind: 'set', value: Math.min(max, hp), newMax: max }
        : null;
    if (
      !updNpc(
        a,
        (y) => ({
          ...y,
          name,
          ...(!x.compId && max != null ? { hpMax: max, hp: Math.min(max, hp) } : {}),
          ...(!x.compId && ac != null ? { ac } : {}),
          ...(iv != null ? { v: iv } : {}),
          note: (v('npcNote') || '').slice(0, 4000)
        }),
        null,
        spec
      )
    )
      return false;
    S.modal = null;
    S.npcEdit = null;
    $('#modal').hidden = true;
    return true;
  },
  npcDup: (t, a) => {
    if (!npcModalOK(t, a)) return false;
    const c = S.combat,
      x = c.npcs.find((y) => y.id === a);
    if (c.npcs.length >= ENC_LIMIT || x.compId) return false;
    const r = 1 + Math.floor(rnd() * 20);
    const cp = {
      ...x,
      id: encNewId(),
      name: (
        x.name.replace(/ \d+$/, '') +
        ' ' +
        (mobNo(c.npcs, (y) =>
          x.mid ? y.mid === x.mid : String(y.name).replace(/ \d+$/, '') === x.name.replace(/ \d+$/, '')
        ) +
          1)
      ).slice(0, 200),
      v: x.grp ? x.v : r + (+x.dex || 0),
      cond: []
    };
    if (npcKnownHp(x)) cp.hp = x.hpMax;
    for (const k of ['atkN', 'laU', 'lrU', 'rech']) delete cp[k];
    saveCombat({ ...c, npcs: c.npcs.concat(cp), t: Date.now() });
    S.modal = null;
    S.npcEdit = null;
    $('#modal').hidden = true;
    return true;
  },
  npcSel: (t, a) => {
    if (!a || !npcCtxOK(t, a)) return false;
    S.npcSel = S.npcSel || [];
    const i = S.npcSel.indexOf(a);
    if (i >= 0) S.npcSel.splice(i, 1);
    else S.npcSel.push(a);
    paintCamp();
  },
  npcSelGrp: (t, a) => {
    if (!npcCtxOK(t)) return false;
    S.npcSel = (S.combat.npcs || []).filter((x) => (x.mid || x.name) === a).map((x) => x.id);
    paintCamp();
  },
  npcSelNone: () => {
    S.npcSel = [];
    paintCamp();
  },
  bulkHp: (t, a) => {
    if (!npcCtxOK(t) || !['heal', 'dmg', 'half'].includes(a)) return false;
    const c = S.combat,
      n = encInt($('#bulkN')?.value, 1, 1e6);
    if (n === null) return false;
    const sel = S.npcSel || [],
      dead = [],
      eligible = (c.npcs || []).filter((x) => sel.includes(x.id) && npcKnownHp(x));
    if (!eligible.length) return false;
    const npcs = (c.npcs || []).map((x) => {
      if (!eligible.includes(x)) return x;
      const y = npcHpDelta(x, n, a);
      if (y.hp === 0 && x.hp > 0) dead.push(x.name);
      return y;
    });
    const amount = a === 'half' ? Math.floor(n / 2) : n;
    let lg = clog(c, eligible.length + ' Kreaturen: ' + (a === 'heal' ? '+' : '−') + amount + ' TP');
    dead.forEach((d) => (lg = clog({ log: lg }, d + ' ist besiegt')));
    if (
      !hpSaveCombat(
        { ...c, npcs, effects: hxBlightPrune(c, npcs), t: Date.now(), log: lg },
        eligible.map((x) => ({
          target: x.id,
          kind: a === 'heal' ? 'heal' : 'delta',
          value: a === 'heal' ? n : -amount
        }))
      )
    )
      return false;
    if (dead.length) pushLog({ label: dead.length + ' besiegt', total: '†', detail: dead.join(', '), share: true });
    return true;
  },
  bulkSave: (t) => {
    if (!npcCtxOK(t)) return false;
    const c = S.combat,
      b = encInt($('#bulkSv')?.value || '0', -100, 100),
      dc = encInt($('#bulkDc')?.value || '0', 0, 100),
      ab = $('#bulkAb')?.value,
      ai = ab === '' || ab == null ? -1 : encInt(ab, 0, 5);
    if (b === null || dc === null || ai === null) return false;
    const sel = (c.npcs || []).filter((x) => (S.npcSel || []).includes(x.id));
    /* Bonus aus den Monsterwerten (sonst von Hand); gelähmt/betäubt/bewusstlos/versteinert: STÄ und GES misslingen; festgesetzt: Nachteil auf GES. Eine 20 oder 1 hat bei Rettungswürfen keine Sonderwirkung. */
    if (!sel.length) return false;
    const res = sel.map((x) => {
      const sv = ai >= 0 && typeof MOB_SAVES !== 'undefined' && MOB_SAVES[x.mid] ? MOB_SAVES[x.mid][ai] : b;
      const cs = typeof npcConds === 'function' ? npcConds(x) : x.cond || [];
      if (ai >= 0 && ai <= 1 && cs.some((k) => ['paralyzed', 'stunned', 'unconscious', 'petrified'].includes(k)))
        return { x, r: 0, tot: '—', ok: dc ? false : null, auto: true };
      let r = 1 + Math.floor(rnd() * 20);
      let dis = false;
      if (ai === 1 && cs.includes('restrained')) {
        r = Math.min(r, 1 + Math.floor(rnd() * 20));
        dis = true;
      }
      const tot = r + sv;
      return { x, r, tot, ok: dc ? tot >= dc : null, dis };
    });
    pushLog({
      label: (ai >= 0 ? MSAVE_AB[ai] + '-' : '') + 'Rettungswürfe' + (dc ? ' (SG ' + dc + ')' : ''),
      total: dc ? res.filter((q) => q.ok).length + '/' + res.length : '✦',
      detail: res
        .map(
          (q) =>
            q.x.name +
            ' ' +
            (q.auto ? 'misslingt automatisch' : q.tot + (q.dis ? ' (Nachteil)' : '')) +
            (dc && !q.auto ? (q.ok ? ' ✓' : ' ✗') : '')
        )
        .join(' · ')
    });
    if (dc) {
      S.npcSel = res.filter((q) => !q.ok).map((q) => q.x.id);
      bannerToast(
        'Rettungswürfe',
        res.filter((q) => !q.ok).length + ' misslungen – diese bleiben für den vollen Schaden ausgewählt.'
      );
      paintCamp();
    }
  },
  encOpen: () => encPlanner(),
  encAddRow: () => {
    if (!S.enc || S.enc.mobs.length >= ENC_LIMIT) return false;
    S.enc.mobs.push({ mid: '', n: 1 });
    encPlanner();
  },
  encRm: (t, a) => {
    const i = encInt(a, 0, (S.enc?.mobs?.length || 0) - 1);
    if (i === null) return false;
    S.enc.mobs.splice(i, 1);
    if (!S.enc.mobs.length) S.enc.mobs.push({ mid: '', n: 1 });
    encPlanner();
  },
  encSave: () => {
    const E = S.enc;
    if (!E) return false;
    E.name = ($('#encName') || {}).value || E.name;
    const rows = encDraftRows(E.mobs);
    if (!rows?.length) return encWarn();
    const list = encLoad();
    list.unshift({ id: uidX(), name: (E.name || 'Begegnung').slice(0, 200), mobs: rows, t: Date.now() });
    if (!encStore(list.slice(0, 40))) return false;
    bannerToast('Gespeichert', E.name || 'Begegnung');
    encPlanner();
  },
  encLoadT: (t, a) => {
    const s = encLoad()[encInt(a, 0, 39) ?? -1];
    if (!s) return;
    S.enc = {
      name: s.name,
      mobs: s.mobs.map((m) => Object.assign({}, m)),
      lv: (S.enc || {}).lv || '',
      np: (S.enc || {}).np || ''
    };
    encPlanner();
  },
  encDelT: (t, a) => {
    const list = encLoad(),
      i = encInt(a, 0, list.length - 1);
    if (i === null) return false;
    list.splice(i, 1);
    if (!encStore(list)) return false;
    encPlanner();
  },
  encGo: () => {
    const E = S.enc;
    if (!E) return false;
    E.name = ($('#encName') || {}).value || E.name;
    const rows = encDraftRows(E.mobs);
    if (!rows?.length) return encWarn();
    if (!encInsert(rows, E.name, encOpts())) return false;
    encReset();
    S.modal = null;
    $('#modal').hidden = true;
    return true;
  },
  encUse: (t, a) => {
    const s = encLoad()[encInt(a, 0, 39) ?? -1];
    if (!s) return;
    if (!encInsert(s.mobs, s.name, encOpts())) return false;
    S.encSur = S.encRes = false;
    S.modal = null;
    $('#modal').hidden = true;
  },
  encFromFight: () => {
    const c = S.combat;
    if (!npcCtxOK(null)) return false;
    const g = Object.create(null);
    (c.npcs || []).forEach((x) => {
      if (x.mid) g[x.mid] = (g[x.mid] || 0) + 1;
    });
    S.enc = {
      name: '',
      mobs: Object.entries(g).flatMap(([mid, n]) =>
        Array.from({ length: Math.ceil(n / ENC_ROW_LIMIT) }, (_, i) => ({
          mid,
          n: Math.min(ENC_ROW_LIMIT, n - i * ENC_ROW_LIMIT)
        }))
      ),
      lv: '',
      np: ''
    };
    if (!S.enc.mobs.length) S.enc.mobs.push({ mid: '', n: 1 });
    encPlanner();
  }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t && ['encGrp', 'encRoll', 'encSur', 'encRes'].includes(t.id)) {
    encOpts();
    return;
  }
  if (t && t.dataset && t.dataset.enc && S.enc) {
    const k = t.dataset.enc;
    if (k === 'mid' || k === 'n') {
      const mo = S.enc.mobs[+t.dataset.i];
      if (mo) mo[k] = k === 'n' ? encInt(t.value, 1, ENC_ROW_LIMIT) || 1 : ownKey(BESTIARY, t.value) ? t.value : '';
    } else if (k === 'np' || k === 'lv') S.enc[k] = encInt(t.value, 1, k === 'np' ? ENC_PARTY_LIMIT : 20) || '';
    const nm = $('#encName');
    if (nm) S.enc.name = nm.value;
    if (t.tagName === 'INPUT') {
      const v = k === 'n' ? S.enc.mobs[+t.dataset.i]?.n : S.enc[k];
      if (v !== undefined && t.value !== String(v)) t.value = v;
      encRefresh();
    } else encPlanner();
  }
  if (t && t.id === 'bulkCond' && t.value) {
    const k = t.value;
    if (!ownKey(COND, k) || !npcCtxOK(t)) return;
    const c = S.combat,
      sel = S.npcSel || [];
    if (!sel.length) return;
    saveCombat(
      Object.assign({}, c, {
        npcs: (c.npcs || []).map((x) =>
          sel.includes(x.id) ? Object.assign({}, x, { cond: [...new Set((x.cond || []).concat([k]))] }) : x
        ),
        t: Date.now(),
        log: clog(c, sel.length + ' Gegner: ' + COND[k].name)
      })
    );
  }
});

/* ---------- Gegnerangriff: Angriff würfeln → Treffer prüfen (Ziel-RK) → erst dann Schaden ---------- */
function npcTargets() {
  const out = [];
  for (const [uid, p] of players())
    if (p && p.char && !p.dead)
      out.push({ k: 'p:' + uid, name: p.char, ac: +p.ac || 0, down: p.hp !== undefined && +p.hp <= 0 });
  const ch = cur();
  if (ch && !dmOut(UID) && !out.some((t) => t.k === 'p:' + UID)) {
    try {
      out.unshift({ k: 'me', name: ch.name, ac: derive(ch, S.hb).ac });
    } catch (e) {}
  }
  /* Begleiterzüge: Begleiter in der Initiative sind Ziele; der Treffer geht an den Besitzer (TP im Begleiterbogen) */
  for (const n of (S.combat?.active && S.combat.npcs) || [])
    if (n.ally && !n.reserve && n.compId && n.compOwner)
      out.push({ k: 'c:' + n.id, name: n.name, ac: +n.ac || 0, comp: n.compId, owner: n.compOwner });
  return out;
}
/* Held, dem der Begleiter gehört (auf diesem Gerät) */
function compHeroOf(compId) {
  return Object.values(S.chars).find((ch) => (ch.comps || []).some((x) => x.compId === compId)) || null;
}
function critExpr(expr) {
  return String(expr).replace(/(\d*)W(\d+)/g, (m, n, s) => 2 * (+n || 1) + 'W' + s);
}
/* Nutzertest 15.12.: Fehlschlag laut RK des gewählten Ziels (natürliche 1 oder Summe unter RK, ohne erzwungenen Krit) */
function npcClearMiss(o) {
  if (!o?.name) return false;
  if (o.nat === 1) return true;
  if (o.nat === 20 || o.forceCrit) return false;
  const t = npcTargets().find((x) => x.k === o.tgt);
  const ac = t && t.ac ? t.ac + (+o.cover || 0) : 0;
  return !!ac && Number(o.total) < ac;
}
function npcPrompt() {
  const o = S.npcA;
  if (!o?.name) return orbPrompt('');
  if (o.fightId !== undefined && o.fightId !== (S.combat?.id || '')) {
    S.npcA = null;
    return orbPrompt('');
  }
  const tg = npcTargets();
  const t = tg.find((x) => x.k === o.tgt) || null;
  const cv = +o.cover || 0;
  const ac = t && t.ac ? t.ac + cv : 0;
  const acTxt = 'RK ' + ac + (cv ? ' mit Deckung' : '');
  const verdict =
    o.nat === 1
      ? 'Eine natürliche 1 verfehlt immer.'
      : o.nat === 20
        ? 'Natürliche 20: trifft immer – kritischer Treffer, alle Schadenswürfel doppelt.'
        : ac
          ? o.total >= ac
            ? '<b class="okc">Trifft ' + esc(t.name) + '</b> (' + o.total + ' gegen ' + acTxt + ').'
            : '<b class="badc">Verfehlt ' + esc(t.name) + '</b> (' + o.total + ' gegen ' + acTxt + ').'
          : 'Trifft das die RK des Ziels? ' + slTag();
  const hitDefault = o.nat === 20 || (o.nat !== 1 && ac && o.total >= ac);
  const ts = typeof tgtState === 'function' && o.tgt ? tgtState(o.tgt) : null;
  const crit = o.nat === 20 || !!o.forceCrit;
  const opts =
    (typeof npcTgtNote === 'function' ? npcTgtNote(o, true) : '') +
    (ts && ts.crit5 ? chip(!!o.forceCrit, 'Aus 1,5 m: kritisch', 'data-act="npcCrit5"') : '') +
    (o.rider
      ? chip(!!o.riderOn, 'Zusatz: ' + esc(riderShort(o.rider)), 'data-act="npcRider" title="' + esc(o.rider.txt) + '"')
      : '') +
    (t && t.ac && o.nat !== 1 && o.nat !== 20
      ? chip(
          cv > 0,
          cv === 2 ? 'Deckung ½ (+2)' : cv === 5 ? 'Deckung ¾ (+5)' : 'Deckung',
          'data-act="npcCover" data-arg="' +
            (cv === 0 ? 2 : cv === 2 ? 5 : 0) +
            '" title="Antippen: keine → halb (+2) → dreiviertel (+5)"'
        )
      : '');
  const extra =
    (typeof npcTgtNote === 'function' ? npcTgtNote(o) : '') + (opts ? '<div class="chips pxo">' + opts + '</div>' : '');
  orbPrompt(
    '<div class="pr' +
      (crit ? ' crit' : '') +
      '"><b>' +
      esc(o.name) +
      ': Angriff ' +
      o.total +
      (o.re ? ' <small>(' + (o.re === 'adv' ? 'Vorteil' : 'Nachteil') + ')</small>' : '') +
      '</b><p>' +
      verdict +
      '</p>' +
      (tg.length
        ? '<div class="chips"><span class="hint">Ziel:</span>' +
          tg
            .map((x) =>
              chip(
                o.tgt === x.k,
                esc(x.name) + (x.ac ? ' · RK ' + x.ac : '') + (x.down ? ' · 0 TP' : ''),
                'data-act="npcTgt" data-arg="' + esc(x.k) + '"'
              )
            )
            .join('') +
          '</div>'
        : '') +
      extra +
      '<div class="chips end"><button class="btn ghost' +
      (!hitDefault && t ? ' rec' : '') +
      '" data-act="npcMiss">Verfehlt</button><button class="btn' +
      (hitDefault ? ' rec' : '') +
      '" data-act="npcHit"' +
      (o.nat === 1 ? ' disabled' : '') +
      '>' +
      (crit ? 'Kritischen Schaden würfeln' : 'Treffer – Schaden würfeln') +
      '</button></div></div>'
  );
}
XA.npcAtk = (t, a) => {
  const x = ((S.combat && S.combat.npcs) || []).find((y) => y.id === a);
  const M = x && BESTIARY[x.mid];
  const i = Number(t?.dataset?.j);
  if (!M || !Number.isInteger(i) || i < 0 || !M[7]?.[i]) return;
  const at = M[7][i];
  /* ein offener, laut RK klar verfehlter Angriff wird beim nächsten Angriff still als «verfehlt» abgeschlossen */
  if (S.npcA?.name && S.npcA.fightId === (S.combat?.id || '') && npcClearMiss(S.npcA)) XA.npcMiss();
  if (S.npcA?.name && S.npcA.fightId === (S.combat?.id || '')) {
    bannerToast('Angriff läuft', 'Schliesse zuerst den offenen Monsterangriff ab.');
    return;
  }
  /* Nutzertest 15.12.: Nachteil des Gegners aus «Schwächen» (verbraucht sich mit diesem Angriff) und aus Zuständen */
  const sap = (S.combat.effects || []).filter(
    (f) => f.tgt === 'n:' + x.id && f.left > 0 && /^Geschwächt\b/.test(String(f.name || ''))
  );
  const why = condKeys(typeof npcConds === 'function' ? npcConds(x) : x.cond)
    .filter((k) => COND[k]?.fx?.atk === 'dis')
    .map((k) => COND[k].name)
    .concat(sap.length ? ['Geschwächt'] : []);
  const m0 = S.mode;
  if (why.length) S.mode = m0 === 'adv' ? 'normal' : 'dis';
  let tot;
  try {
    tot = rawD20(at[1], x.name + ': ' + at[0] + (why.length ? ' · Nachteil: ' + why.join(', ') : ''), true);
  } finally {
    S.mode = m0;
  }
  if (sap.length && typeof effSave === 'function')
    effSave({ effects: (S.combat.effects || []).filter((f) => !sap.includes(f)) });
  const e = S.log[0];
  if (typeof npcAtkCount === 'function') npcAtkCount(x.id);
  const tg = npcTargets();
  const rd = typeof mobRider === 'function' ? mobRider(x.mid, at[0]) : null;
  S.npcA = {
    fightId: S.combat?.id || '',
    nid: x.id,
    name: x.name + ': ' + at[0],
    dmg: at[2],
    dtype: at[3],
    total: tot,
    nat: e && e.nat,
    bonus: at[1],
    pair: !!(e && e.pair),
    rider: rd,
    riderOn: !!rd && !rd.charge,
    /* Nutzertest 15.12.: ein inzwischen gefallenes Ziel nicht still vorauswählen */
    tgt:
      S.npcA && tg.some((q) => q.k === S.npcA.tgt && !q.down)
        ? S.npcA.tgt
        : tg.length === 1 && !tg[0].down
          ? tg[0].k
          : ''
  };
  /* NT-11 (Nutzertest 24.12.): aus dem Gegnerfenster angegriffen – die Trefferfrage lag unsichtbar dahinter */
  if (S.modal === 'npc') {
    S.modal = null;
    S.npcEdit = null;
    $('#modal').hidden = true;
  }
  const pending = S.npcA;
  setTimeout(
    () => {
      if (S.npcA === pending) npcPrompt();
    },
    typeof d3fx === 'function' && d3fx() === 'voll' ? 950 : 150
  );
  return tot;
};
XA.npcCover = (t, a) => {
  if (!S.npcA) return;
  S.npcA.cover = +a;
  npcPrompt();
};
XA.npcTgt = (t, a) => {
  if (!S.npcA) return;
  S.npcA.tgt = a; /* nochmals antippen wählt nicht ab: das letzte Ziel ist vorgewählt (Nutzertest 24.12.) */
  npcPrompt();
};
XA.npcMiss = () => {
  const o = S.npcA;
  if (!o?.name) return;
  if (o.fightId !== undefined && o.fightId !== (S.combat?.id || '')) {
    S.npcA = null;
    orbPrompt('');
    return;
  }
  /* Ziel-ID: nur der angegriffene Spieler bekommt «verfehlt» als Meldung, alle anderen sehen es im Verlauf */
  const ct = o.tgt && o.tgt.startsWith('c:') ? npcTargets().find((q) => q.k === o.tgt) : null;
  const to = ct ? ct.owner : o.tgt && o.tgt.startsWith('p:') ? o.tgt.slice(2) : '';
  pushLog(Object.assign({ label: o.name, total: 'verfehlt', detail: 'kein Schaden', share: true }, to ? { to } : {}));
  S.npcA = { tgt: o.tgt };
  orbPrompt('');
  hitFlush();
};
/* NT-35 (Nutzertest 24.12.): «Stich + Gift» mit Anteilen («5 Stich + 10 Gift»), wenn sie aus den Würfeln eindeutig sind.
   Steht im Text der Schadensart, damit ältere App-Versionen es ebenfalls anzeigen. */
function dtypeParts(dtype, dmg, groups, amt) {
  const ty = String(dtype || '').split(/\s*\+\s*/),
    g = (groups || []).map((x) => (x.sign || 1) * x.rolls.reduce((a, b) => a + b, 0));
  if (ty.length !== 2 || !ty.every(Boolean)) return dtype;
  const second = g.length === 2 ? g[1] : g.length === 1 && /^\d+\+\d*W/.test(String(dmg).replace(/\s/g, '')) ? g[0] : 0,
    first = amt - second;
  return second > 0 && first > 0 ? first + ' ' + ty[0] + ' + ' + second + ' ' + ty[1] : dtype;
}
/* MA68-12: Treffer einzeln nacheinander (eigene Schadensart, Kritisch, Zusatzeffekt), nie zu einem Sammeltreffer verschmolzen */
function hitFlush() {
  const q = S.hitQ || [];
  if (!q.length) return;
  const h = q.shift();
  S.hitQ = q;
  setTimeout(() => hitPrompt(h), 150);
}
/* Fluch der Schwäche auf diesem Angreifer: Würfel, den die App von seinem Schaden abzieht */
function npcWeakDie(nid) {
  const e =
    nid &&
    (S.combat?.effects || []).find(
      (x) => x.tgt === 'n:' + nid && x.left > 0 && /^Fluch der Schwäche: −1W\d+/.test(String(x.name))
    );
  return e ? /W\d+/.exec(e.name)[0] : '';
}
XA.npcHit = () => {
  const o = S.npcA;
  if (!o?.name || o.nat === 1) return;
  if (o.fightId !== undefined && o.fightId !== (S.combat?.id || '')) {
    S.npcA = null;
    orbPrompt('');
    return;
  }
  /* Nutzertest 15.12. (Runde 2): erst das Ziel, dann würfeln – sonst ist der Schaden gewürfelt und der Angriff verbraucht */
  if (!o.tgt && npcTargets().length) {
    bannerToast('Kein Ziel gewählt', 'Tippe oben auf den Helden, den der Angriff trifft – dann «Treffer».');
    return;
  }
  if (
    npcClearMiss(o) &&
    !window.confirm(
      'Laut RK verfehlt (' + o.total + '). Trotzdem als Treffer werten?\nNur, wenn die SL das so entscheidet.'
    )
  )
    return;
  const crit = o.nat === 20 || !!o.forceCrit;
  if (rollDmg(crit ? critExpr(o.dmg) : o.dmg, o.name + (crit ? ' · kritisch' : '') + ' (' + o.dtype + ')') === false) {
    bannerToast('Schaden nicht gewürfelt', 'Ungültiger Schadensausdruck.');
    return;
  }
  S.npcA = { tgt: o.tgt };
  orbPrompt('');
  const groups = S.log[0]?.groups;
  let amt = Number(S.log[0]?.total);
  /* Audit 27.12.: Fluch der Schwäche stand beim Gegner, der volle Schaden ging trotzdem hinaus */
  const weak = Number.isSafeInteger(amt) && npcWeakDie(o.nid);
  if (weak) {
    const w = rollExpr('1' + weak);
    amt = Math.max(0, amt - w.total);
    pushLog({
      label: o.name + ': Fluch der Schwäche',
      total: '−' + w.total,
      detail: w.detail + ' · bleiben ' + amt + ' Schaden'
    });
    if (!amt) bannerToast('Fluch der Schwäche', 'Der Hieb verliert alle Wucht: kein Schaden.');
  }
  if (!o.tgt && Number.isSafeInteger(amt) && amt > 0) {
    /* R4-02 (Grossrunde 7.12.): ohne Ziel nicht still verlieren */
    bannerToast(
      'Kein Ziel gewählt',
      amt +
        ' Schaden gewürfelt, aber keinem Helden zugestellt. Ziel wählen und erneut angreifen, oder den Schaden am Tisch ansagen.'
    );
    return;
  }
  if (!o.tgt || !Number.isSafeInteger(amt) || amt <= 0) return;
  const h = {
    by: o.name,
    amount: amt,
    dtype: dtypeParts(o.dtype, o.dmg, groups, amt),
    crit,
    atk: o.total,
    nat: o.nat,
    rider: o.riderOn ? o.rider : null,
    t: Date.now()
  };
  const ct = o.tgt.startsWith('c:') ? npcTargets().find((q) => q.k === o.tgt) : null;
  if (o.tgt.startsWith('c:') && !ct) {
    bannerToast('Kein Ziel gewählt', 'Der Begleiter ist nicht mehr in der Initiative. Schaden am Tisch ansagen.');
    return;
  }
  if (ct) h.comp = ct.comp;
  const uid = ct ? ct.owner : o.tgt === 'me' ? UID : o.tgt.slice(2);
  if (uid === UID && ct) {
    const hero = compHeroOf(ct.comp);
    if (!hero) return;
    h.cid = hero.id;
    setTimeout(() => hitPrompt(h), 200);
    hitFlush();
    return;
  }
  if (uid === UID) {
    h.cid = S.cur;
    setTimeout(() => hitPrompt(h), typeof d3fx === 'function' && d3fx() === 'voll' ? 1100 : 200);
    hitFlush();
    return;
  }
  const c = S.combat;
  if (!c) return;
  saveCombat(
    Object.assign({}, c, {
      hits: (c.hits || []).concat([Object.assign({ to: uid }, h)]).slice(-20),
      t: Date.now(),
      log: clog(
        c,
        o.name + ' trifft ' + (ct ? ct.name : (S.table[uid] || {}).char || 'einen Helden') + ': ' + amt + ' ' + o.dtype
      )
    })
  );
  bannerToast(
    /* Nutzertest 15.12.: «zugestellt» versprach mehr, als die App weiss – ob das Gerät gerade verbunden ist, sieht die SL nicht */
    'Schaden gesendet',
    (ct ? ct.name : (S.table[uid] || {}).char || 'Der Held') +
      ' bekommt ' +
      amt +
      ' Schaden zum Eintragen angezeigt. Schläft das Handy gerade, kommt es später an.'
  );
  hitFlush();
};
/* Meldungsrauschen (PO 14.12.): Gegnerwürfe der SL (Bezeichnung «<Gegner>: …») erscheinen bei Spielern nur im Verlauf.
   Wer getroffen wird, sieht die Schadensabfrage mit Angriff und Schaden; ein Fehlschlag mit Ziel-ID kommt beim Ziel an. */
function mobRollQuiet(uid, r) {
  if (!r || !S.meta || !S.meta.dm || String(uid) !== String(S.meta.dm) || isDM()) return false;
  if (typeof r.to === 'string' && r.to === UID) return false;
  const L = String(r.label || '');
  return ((S.combat && S.combat.npcs) || []).some((n) => n && n.name && (L === n.name || L.startsWith(n.name + ': ')));
}
/* Treffer an meinen Helden: anzeigen und auf Wunsch eintragen (Resistenz usw. wählt der Spieler) */
/* MA68-01: Treffer gehört dem Helden, der beim Eintreffen am Tisch war – nicht dem gerade geöffneten */
let hitUiSeq = 0;
function hitButtonOK(t, h) {
  return !!h && (!t || (t.dataset?.hit === String(h.ui) && promptOpen() && $('#prompt').contains(t)));
}
function hitStamp(h) {
  h.ui = ++hitUiSeq;
  document
    .querySelectorAll('#prompt [data-act="hitApply"],#prompt [data-act="hitShield"],#prompt [data-act="hitSilhouette"]')
    .forEach((b) => (b.dataset.hit = String(h.ui)));
}
function hitPrompt(h) {
  if (!h || !Number.isSafeInteger(h.amount) || h.amount < 0) return;
  if (!h.cid) h.cid = S.cur;
  const ch = S.chars[h.cid];
  if (!ch) return;
  if (dpAwaiting() || (S.npcA && S.npcA.name) || (promptOpen() && S.hitPend !== h)) {
    S.hitQ = (S.hitQ || []).concat([h]);
    return;
  }
  S.hitPend = h;
  /* R1-03: Treffer gehört zum laufenden Kampf; endet der Kampf, wird die Abfrage verworfen */
  if (!h.heal && h.fight === undefined) h.fight = S.combat && S.combat.active ? S.combat.id : null;
  /* Grosstest 8.12. R2-03: ganz abgefangener Treffer – keine Abfrage «0 Schaden», gilt als erledigt */
  if (!h.heal && h.amount === 0 && h.icpt && h.icpt.length) {
    S.hitPend = null;
    orbPrompt('');
    hitDone(h);
    bannerToast('Abgefangen', 'Der Treffer (' + String(h.by || '') + ') wurde vollständig abgefangen.');
    hitFlush();
    return;
  }
  if (h.comp) {
    const x = (ch.comps || []).find((y) => y.compId === h.comp);
    if (!x) {
      S.hitPend = null;
      hitDone(h);
      hitFlush();
      return;
    }
    const s = compStat(derive(ch, S.hb), x);
    orbPrompt(
      '<div class="pr"><b>' +
        esc(h.by) +
        ' trifft ' +
        esc(s.name) +
        ': ' +
        esc(h.amount) +
        ' ' +
        esc(h.dtype || '') +
        (h.crit ? ' (kritisch)' : '') +
        '</b><p>Begleiter von ' +
        esc(ch.name) +
        ', jetzt ' +
        esc(compHpValue(x, s)) +
        ' / ' +
        esc(s.hpMax) +
        ' TP. Eintragen?</p><div class="chips end"><button class="btn ghost" data-act="hitApply" data-arg="0">Nicht eintragen</button><button class="btn ghost" data-act="hitApply" data-arg="0.5">Halbiert</button><button class="btn" data-act="hitApply" data-arg="1">Eintragen</button></div></div>'
    );
    hitStamp(h);
    return;
  }
  if (h.heal) {
    orbPrompt(
      '<div class="pr"><b>' +
        esc(h.by) +
        ' heilt ' +
        esc(ch.name) +
        ': ' +
        (h.full ? 'alle TP' : esc(h.amount) + ' TP') +
        '</b><p>' +
        (h.cures && h.cures.length ? 'Beendet ' + esc(condNames(h.cures)) + '. ' : '') +
        'Eintragen?</p><div class="chips end"><button class="btn ghost" data-act="hitApply" data-arg="0">Nicht eintragen</button><button class="btn" data-act="hitApply" data-arg="1">Eintragen</button></div></div>'
    );
    hitStamp(h);
    return;
  }
  const hx = typeof hitExtras === 'function' ? hitExtras(h, ch) : { html: '', half: '', mix: '' };
  /* Nutzertest 15.12.: Treffer kam verspätet (z. B. nach Offline) und der Schaden wurde inzwischen von Hand eingetragen */
  const hitInfo = [esc(h.dtype || ''), h.crit ? 'kritischer Treffer' : '', h.atk != null ? 'Angriff ' + esc(h.atk) : '']
    .filter(Boolean)
    .join(' · ');
  const man = S.hpManual && S.hpManual.cid === ch.id && Number.isFinite(h.t) && S.hpManual.t > h.t ? S.hpManual : null;
  orbPrompt(
    '<div class="pr' +
      (h.crit ? ' crit' : '') +
      '"><b>' +
      esc(h.by) +
      ' trifft ' +
      esc(ch.name) +
      ': ' +
      esc(h.amount) +
      ' Schaden</b><p>' +
      /* NT-08: ohne Schadensart stand hier «. Eintragen?» */
      (hitInfo ? hitInfo + '. ' : '') +
      'Eintragen?' +
      (hx.half || hx.mix ? ' <b class="okc">' + esc(hx.half || hx.mix) + '.</b>' : '') +
      '</p>' +
      (hx.mix
        ? '<div class="chips"><label>Anderer Betrag <input id="hitAmt" type="number" min="0" max="' +
          esc(h.amount) +
          '"' +
          (hx.own != null ? ' value="' + esc(hx.own) + '"' : '') +
          ' step="1" inputmode="numeric"></label><button class="btn sm" data-act="hitApply" data-arg="own">Diesen eintragen</button></div>'
        : '') +
      (man
        ? '<p class="badc">⚠ Du hast nach diesem Treffer schon selbst ' +
          esc(man.n) +
          ' Schaden eingetragen. Wenn das dieser Treffer war: «Nicht eintragen», sonst zählt er doppelt.</p>'
        : '') +
      hx.html +
      '<div class="chips end"><button class="btn' +
      (man ? ' rec' : ' ghost') +
      '" data-act="hitApply" data-arg="0">Nicht eintragen</button><button class="btn' +
      (hx.half && !man ? ' rec' : ' ghost') +
      '" data-act="hitApply" data-arg="0.5">Halb (' +
      esc(Math.floor(h.amount / 2)) +
      ')</button><button class="btn' +
      (hx.half || hx.own != null || man ? ' ghost' : '') +
      '" data-act="hitApply" data-arg="1">Voll (' +
      esc(h.amount) +
      ')</button></div></div>'
  );
  hitStamp(h);
}
XA.hitApply = (t, a) => {
  const h = S.hitPend;
  const ch = h && S.chars[h.cid];
  if (
    !hitButtonOK(t, h) ||
    !ch ||
    !(['0', '0.5', '1', 'own'].includes(String(a)) || (String(a) === '0.25' && t?.dataset?.uncanny)) ||
    !Number.isSafeInteger(h.amount) ||
    h.amount < 0
  )
    return;
  /* R-14: gemischter Schaden mit Teilresistenz – Betrag von Hand */
  let own = null;
  if (a === 'own') {
    const v = $('#hitAmt')?.value;
    own = v === '' || v === undefined ? NaN : Number(v);
    if (h.comp || h.heal || !Number.isSafeInteger(own) || own < 0 || own > h.amount) {
      bannerToast('Betrag prüfen', 'Gib einen Schaden zwischen 0 und ' + h.amount + ' ein.');
      return;
    }
    a = own ? '1' : '0';
  }
  if (
    t?.dataset?.uncanny &&
    (!['0.5', '0.25'].includes(String(a)) || derive(ch, S.hb).lv('rog') < 5 || h.atk == null || canAct(ch))
  )
    return;
  S.hitPend = null;
  orbPrompt('');
  hitDone(h);
  if (hitStale(h)) {
    bannerToast('Kampf beendet', 'Dieser Schaden gehörte zu einem beendeten Kampf und wird nicht mehr eingetragen.');
    return;
  }
  if (h.comp) {
    const x = (ch.comps || []).find((y) => y.compId === h.comp);
    const n = Math.floor(h.amount * +a);
    if (!x || n <= 0) return;
    const s = compStat(derive(ch, S.hb), x),
      old = compHpValue(x, s);
    x.hp = Math.max(0, old - n);
    pushLog({
      cid: ch.id,
      label: s.name + ': Schaden erhalten',
      total: n,
      detail:
        h.by +
        (h.dtype ? ' · ' + h.dtype : '') +
        (+a < 1 ? ' (halbiert)' : '') +
        (old > 0 && x.hp === 0
          ? x.t === 'steed'
            ? ' · Das Ross verschwindet, bis du Ross finden erneut wirkst.'
            : ' · bei 0 TP'
          : ''),
      share: true
    });
    commitChar(ch);
    return;
  }
  if (h.heal) {
    if (String(a) !== '1') return;
    const P = ch.play,
      n = h.full
        ? Math.max(0, derive(ch, S.hb).hpMax - (+P.hp || 0))
        : /: Beistand$/.test(h.by)
          ? hpAidUp(ch, h.amount)
          : h.amount;
    if (n > 0) hpChange(ch, 'heal', n);
    if (h.cures && h.cures.length) {
      condEnsure(P);
      P.condManual = condKeys(P.condManual).filter((k) => !h.cures.includes(k));
      condRebuild(P);
    }
    pushLog({ label: 'Heilung erhalten', total: n, detail: h.by, share: true, cid: ch.id });
    commitChar(ch);
    return;
  }
  const unc = t && t.dataset && t.dataset.uncanny;
  if (unc && typeof tSpend === 'function' && !tSpend(ch, 'r', 'Unglaubliches Ausweichen')) {
    S.hitPend = h;
    return hitPrompt(h);
  }
  const n = own ?? Math.floor(h.amount * +a);
  if (n > 0) {
    if (typeof vfxHint === 'function') vfxHint({ dtype: h.dtype });
    hpChange(ch, 'dmg', n, h.crit);
    pushLog({
      label: 'Schaden erhalten',
      total: n,
      detail:
        h.by +
        (h.dtype ? ' · ' + h.dtype : '') +
        (unc
          ? ' (Unglaubliches Ausweichen' + (+a < 0.5 ? ' und Resistenz' : '') + ')'
          : own != null
            ? ' (Teilresistenz)'
            : +a < 1
              ? ' (halbiert)'
              : ''),
      share: true
    });
    if (unc) commitChar(ch);
  }
  const dl = typeof d3fx === 'function' && d3fx() === 'voll' ? 600 : 150;
  if (h.after && typeof condAsk === 'function')
    setTimeout(() => condAsk(ch, h.after.conds, h.after.fx, h.after.by), dl);
  else if (h.rider && +a !== 0 && !(ch.play.hp <= 0) && typeof riderPrompt === 'function')
    setTimeout(() => riderPrompt(h), dl);
};
/* F3 (Probelauf 7.12.): Heilung durch einen Mitspieler kommt als geteilter Verlaufseintrag («Heilung für <Name> …», rules.js
   healGo). Das Gerät des Geheilten bietet sie wie Schaden zum Eintragen an. Kein neues Netzformat; nur exakter Heldenname. */
/* Grosstest 8.12. R2-02: Heldenname für Zieldialoge; bei gleichem Namen am Tisch mit Spielername bzw. Gerätekürzel */
function tableCharLabel(uid, p) {
  const n = String((p && p.char) || '?');
  const same = Object.entries(S.table || {}).filter(([u, x]) => u !== UID && x && x.char === n).length > 1;
  return same ? n + ' (' + (p.pl || 'Gerät ' + String(uid).slice(-4)) + ')' : n;
}
/* GPT-01 (Audit 8.12.): Mitteilung für dieses Gerät? Mit Ziel-ID genau dieses Gerät, sonst (ältere Absender) exakter Name */
function msgForMe(r, name, me) {
  if (r && typeof r.to === 'string' && r.to) return r.to === UID;
  return !!me && name === me;
}
function healIncoming(p, r) {
  const ch = typeof cur === 'function' ? cur() : null;
  if (!ch || !p || !r || typeof r.detail !== 'string') return;
  const me = String(ch.name || '').replace(/^Beispiel:\s*/, '');
  /* GPT-01: mit Ziel-ID (r.to) zählt nur das adressierte Gerät; ältere Absender ohne ID: exakter Heldenname */
  const hm = /^Heilung für (.+?)(?= (?:·|–) )/.exec(r.detail);
  if (!hm || !msgForMe(r, hm[1], me)) return;
  const rest = r.detail.slice(('Heilung für ' + hm[1]).length);
  if (!/^ (·|–) /.test(rest)) return;
  const full = r.total === 'Alle TP',
    amount = full ? 0 : Number(r.total);
  if (!full && (!Number.isSafeInteger(amount) || amount <= 0 || amount > 9999)) return;
  const cm = /· beendet ([^·–]+)/.exec(rest),
    names = cm ? cm[1].split(',').map((s) => s.trim()) : [];
  const cures = Object.keys(COND).filter((k) => names.includes(COND[k].name));
  hitPrompt({
    heal: true,
    cid: ch.id,
    by: String(p.char || 'Mitspieler') + ': ' + String(r.label || '').split(' → ')[0],
    amount,
    full,
    cures,
    t: r.t
  });
}
/* NT-65 (Nutzertest 24.12.): «Die Sterbenden verschonen» kam beim Sterbenden nur als Text an, er musste weiter würfeln.
   Gleicher Weg wie die Heilung: geteilter Verlaufseintrag mit Ziel-ID, kein neues Netzfeld. */
function stabAsk(ch, name) {
  const l = S.camp ? players().filter(([u, p]) => u !== UID && p && p.hpMax && +p.hp <= 0) : [];
  if (!l.length) return;
  const one = l.length === 1 ? l[0] : l.find(([u]) => S.tgt === 'p:' + u);
  if (one) return stabSend(ch, name, one[0]);
  S.stab = { cid: ch.id, name };
  orbPrompt(
    '<div class="pr"><b>' +
      esc(name) +
      '</b><p>Wen stabilisierst du?</p><div class="chips">' +
      l
        .map(
          ([u, p]) =>
            '<button class="btn sm" data-act="stabGo" data-arg="' +
            esc(u) +
            '">' +
            esc(tableCharLabel(u, p)) +
            '</button>'
        )
        .join('') +
      '</div></div>',
    { noRoll: true }
  );
}
function stabSend(ch, name, uid) {
  const n = (S.table[uid] || {}).char || 'Mitspieler';
  pushLog({
    label: name + ' → ' + n,
    total: '✓',
    detail: 'Stabilisiert ' + n + ' – keine Todesrettungswürfe mehr, bis neuer Schaden kommt',
    cid: ch.id,
    share: true,
    pub: 'all',
    to: uid
  });
}
XA.stabGo = (t, a) => {
  const o = S.stab,
    ch = cur();
  S.stab = null;
  orbPrompt('');
  if (o && ch && ch.id === o.cid && S.table?.[a]) stabSend(ch, o.name, a);
};
function stabIncoming(p, r) {
  const ch = cur();
  if (!ch || !r || r.to !== UID || !/^Stabilisiert /.test(String(r.detail || ''))) return;
  const P = ch.play;
  if (!(P.hp <= 0) || P.dead || P.stable) return;
  stabilize(ch);
  if ($('#prompt [data-act="deathRoll"]')) orbPrompt('');
  bannerToast('Stabil', (p.char || 'Ein Mitspieler') + ' hat ' + ch.name + ' stabilisiert.');
  commitChar(ch);
}
function stabilize(ch) {
  ch.play.stable = true;
  ch.play.ds = [0, 0];
}
/* PO 15.12.: Schaden eines Spielers an einem Gegner kommt als Anfrage bei der SL an (Feld nq im Verlaufseintrag);
   die SL sieht Angriffswurf, RK und TP und trägt mit einem Tipp ein. Mehrere Anfragen warten in S.dmgQ. */
function dmgReqNpc(h) {
  const c = S.combat;
  return c?.active && c.id === h.f ? (c.npcs || []).find((x) => x.id === h.id && !x.reserve) || null : null;
}
/* Schaden ohne eigenen Angriffswurf: Die SL sah dazu den Wurf des letzten anderen Angriffs, oft «Verfehlt» */
const NO_ATK =
  /^(Fluch der Vergeltung|Frostrune|Schmerzensecho|Übertragung|Gezielte Zersetzung|Aufbrechendes Geschwür|Himmlische Vergeltung|Höllische Vergeltung|Stachelwehr|Schwung|Befall|Schwarmstich|Doppelfluch|Knochenspitzen|Dornenrüstung|Ausbreitungswelle|Heimsuchung|Geteiltes Leid|Aufflammende Rune)/;
function dmgReqIncoming(p, r) {
  if (!isDM() || !r || !nvPlain(r.nq)) return;
  const q = r.nq;
  const h = {
    id: q.id,
    f: q.f,
    a: q.a,
    ty: q.ty || '',
    by: String(p.char || p.pl || 'Mitspieler'),
    label: String(r.label || ''),
    t: r.t,
    k: dmgReqKey(p, r),
    src: 'p:' + String(p.uid || ''),
    ...(nvPlain(q.sv) ? { sv: q.sv } : {}),
    ...(nvPlain(q.sv) && nvPlain(q.c) ? { c: q.c } : {})
  };
  const parts = dmgReqParts(q.p, q.a);
  if (parts) h.p = parts;
  if (!dmgReqNpc(h) || dmgDoneHas(h.k) || (S.dmgQ || []).some((x) => x.k === h.k)) return;
  /* W20 desselben Spielers kurz davor: der Angriffswurf – einer mit demselben Namen (Waffe) vor dem jüngsten (GT-07) */
  const w20 = (p.rolls || [])
    /* NT-48 (Nutzertest 24.12.): der nachgebesserte Wurf (Bardische Inspiration …) zählt, nicht der ursprüngliche */
    .filter(
      (x) =>
        (x.sides === 20 || (Number.isFinite(x.total) && /\(nachgebessert\)$/.test(String(x.label || '')))) &&
        x.t <= r.t &&
        r.t - x.t < 120000
    )
    .sort((x, y) => y.t - x.t);
  /* NT-64 (Nutzertest 24.12.): ohne passenden Angriffswurf galt irgendein W20 (Initiative, Probe) als Angriff, bei «Streifen»
     sogar der verfehlte Wurf selbst – vorgeschlagen war «Verfehlt», der Schaden ging verloren */
  const atk =
    h.sv || /: Streifen$/.test(h.label)
      ? null
      : w20.find((x) => h.label && String(x.label || '').startsWith(h.label)) ||
        (NO_ATK.test(h.label) ? null : w20.find((x) => /: Angriff/.test(String(x.label || ''))));
  h.atk = atk ? atk.total : null;
  h.a20 = !!atk && atk.crit === true;
  S.dmgQ = (S.dmgQ || []).concat([h]).slice(-100);
  if (!promptOpen()) dmgReqFlush();
  else if (S.dmgPend && !S.dmgPend.solo && dmgReqSame(S.dmgPend, h) && $('#prompt [data-act="dmgReq"]')) {
    /* weitere Ziele desselben Zaubers treffen ein, während das Fenster schon offen ist: nachführen. Kurz gesperrt, damit
       ein Tipp auf den alten Knopf nicht den neuen auslöst */
    dmgReqShow();
    S.dmgLock = Date.now() + 500;
  }
}
/* V1 (PO 24.12.): Anfragen desselben Zaubers (gleicher Absender, Wurf und SG, binnen 15 s) bestätigt die SL gemeinsam */
function dmgReqSame(a, b) {
  const sig = (x) =>
    JSON.stringify([String(x.k).replace(/:\d+$/, ''), x.f, x.label, x.a, x.ty, x.sv || null, x.c || null, x.p || null]);
  /* NT-80: Umwerfen gehört zu je einem Treffer – nicht mit dem nächsten Ziel zusammenfassen, dessen Treffer noch offen ist */
  return (
    !!a.sv && a.label !== 'Umwerfen' && a !== b && a.id !== b.id && Math.abs(a.t - b.t) < 15000 && sig(a) === sig(b)
  );
}
/* Rettungswurf des Gegners: mit Bestiariumswert gleich digital */
function dmgReqRoll(h, n) {
  if (h.sv && h.svr === undefined)
    h.svr =
      dmgSvr(h.k) ||
      (typeof npcSaveResult === 'function'
        ? dmgSvr(h.k, npcSaveResult('n:' + n.id, h.sv.ab, h.sv.dc, 'roll') || null)
        : null);
}
function dmgReqGroup(h) {
  const ids = new Set();
  return [h].concat((S.dmgQ || []).filter((x) => !x.solo && dmgReqSame(h, x))).filter((x) => {
    const n = dmgReqNpc(x);
    if (!n || ids.has(x.id)) return false;
    ids.add(x.id);
    dmgReqRoll(x, n);
    return !!x.svr; /* ohne bekannten Rettungswurf entscheidet die SL einzeln */
  });
}
function dmgReqGroupPrompt(g, left) {
  const h = g[0],
    what = h.c ? [condNames(condKeys(h.c.l)), h.c.x].filter(Boolean).join(' · ') || 'die Wirkung tritt ein' : '';
  S.dmgGrp = g;
  orbPrompt(
    '<div class="pr sv-area"><b>' +
      esc(h.by) +
      ': ' +
      esc(h.label) +
      (h.c ? '' : ' · ' + esc(h.a) + ' Schaden' + (h.ty ? ' (' + esc(h.ty) + ')' : '')) +
      '</b><p>' +
      esc(h.sv.ab) +
      '-RW SG ' +
      esc(h.sv.dc) +
      (h.c ? ' · misslungen: ' + esc(what) : '') +
      (left > 0 ? ' · danach noch ' + left + ' weitere' : '') +
      '</p><div class="sv-area-list">' +
      g
        .map((x) => {
          const n = dmgReqNpc(x),
            sg = h.c ? null : dmgReqSuggest(x, n);
          if (sg) x.adj = sg.total;
          return (
            '<div class="sv-res"><b>' +
            esc(n.name) +
            '</b>: ' +
            esc(String(x.svr.detail).replace(n.name + ': ', '')) +
            (sg
              ? ' → <b>' +
                (sg.total ? esc(sg.total) + ' Schaden' : 'kein Schaden') +
                '</b>' +
                (n.hpMax ? ' (TP ' + esc(n.hp) + '/' + esc(n.hpMax) + ')' : '') +
                (sg.notes.length ? '<br>⚠ ' + esc(sg.notes.join(' · ')) : '')
              : '') +
            '</div>'
          );
        })
        .join('') +
      '</div><div class="chips end"><button class="btn ghost" data-act="dmgReq" data-arg="solo">Einzeln</button><button class="btn" data-act="dmgReq" data-arg="all">Alle eintragen</button></div></div>',
    { noRoll: true }
  );
}
/* alle Zeilen als eine Buchung; geht das Speichern schief, bleiben alle Anfragen offen (GT-03) */
function dmgReqAll(g) {
  const c = S.combat,
    live = g.filter((x) => dmgReqNpc(x));
  const hit = live.map((x) => ({ x, n: dmgReqNpc(x) })).filter(({ x, n }) => x.adj > 0 && Number.isSafeInteger(n.hp));
  if (hit.length) {
    const hp = new Map(hit.map(({ x, n }) => [n.id, Math.max(0, n.hp - x.adj)]));
    const npcs = c.npcs.map((x) => (hp.has(x.id) ? Object.assign({}, x, { hp: hp.get(x.id) }) : x));
    let log = c.log;
    for (const { x, n } of hit)
      log = clog({ log }, n.name + ' erleidet ' + x.adj + ' Schaden von ' + x.by + ' (TP ' + hp.get(n.id) + ')');
    const ok = hpSaveCombat(
      Object.assign({}, c, {
        npcs,
        effects: typeof hxBlightPrune === 'function' ? hxBlightPrune(c, npcs) : c.effects,
        t: Date.now(),
        log
      }),
      hit.map(({ x, n }) => ({ target: n.id, kind: 'delta', value: -x.adj }))
    );
    if (ok === false) {
      orbPrompt('');
      bannerToast('Nicht eingetragen', 'Der Kampfstand liess sich gerade nicht speichern. Die Anfragen bleiben offen.');
      return;
    }
  }
  for (const { x, n } of hit) if (x.sv && x.svr?.save === 'fail') failRider(x.label, 'n:' + n.id, x.src);
  S.dmgQ = (S.dmgQ || []).filter((x) => !g.includes(x));
  g.forEach((x) => dmgDoneAdd(x.k));
  orbPrompt('');
  setTimeout(() => dmgReqFlush(), 0);
}
/* Grosstest GT (ChatGPT 15.12.): Schlüssel je Anfrage (Gerät + Zeitstempel). Erledigte Anfragen merkt sich das SL-Gerät je Raum,
   damit eine nach dem Neuladen der SL nachgereichte Anfrage ankommt, eine erledigte aber nicht zweimal (GT-05). */
/* p.uid gibt der Empfang mit (Schlüssel der Mitspielerliste) */
function dmgReqKey(p, r) {
  return String(p.uid || p.char || '') + ':' + r.t;
}
function dmgDoneLoad() {
  const k = 'hb_dmgdone_' + (S.camp || '');
  let d = null;
  try {
    d = JSON.parse(localStorage.getItem(k) || 'null');
  } catch (e) {}
  if (!d || !Number.isFinite(d.c) || !Array.isArray(d.k)) {
    d = { c: Date.now(), k: [] };
    try {
      localStorage.setItem(k, JSON.stringify(d));
    } catch (e) {}
  }
  return d;
}
function dmgDoneHas(key) {
  return dmgDoneLoad().k.includes(key);
}
function dmgDoneAdd(key) {
  if (!key) return;
  const d = dmgDoneLoad();
  if (d.k.includes(key)) return;
  d.k = d.k.concat([key]).slice(-300);
  try {
    localStorage.setItem('hb_dmgdone_' + (S.camp || ''), JSON.stringify(d));
  } catch (e) {}
}
/* NT-29 (Nutzertest 24.12.): Lädt die SL bei offener Anfrage neu, bleibt der Rettungswurf des Gegners derselbe */
function dmgSvr(key, r) {
  const d = dmgDoneLoad(),
    l = Array.isArray(d.r) ? d.r : [];
  if (r === undefined) return l.find((x) => Array.isArray(x) && x[0] === key && nvPlain(x[1]))?.[1] || null;
  if (r) {
    d.r = l.concat([[key, r]]).slice(-50);
    try {
      localStorage.setItem('hb_dmgdone_' + (S.camp || ''), JSON.stringify(d));
    } catch (e) {}
  }
  return r;
}
/* nach dem Beitritt: Anfragen aus den letzten 10 Minuten nachholen, aber nur solche nach dem ersten Start dieses Merkers */
function dmgReqLate(r) {
  return !!(r && nvPlain(r.nq) && Number.isFinite(r.t) && Date.now() - r.t < 600000 && r.t > dmgDoneLoad().c);
}
/* GT-04: getrennte Schadensarten (z. B. Waffe + Feuer) – höchstens 8 Teile, Summe = Betrag */
function dmgReqParts(p, a) {
  if (!Array.isArray(p) || p.length < 2 || p.length > 8) return null;
  const ok = p.every(
    (x) =>
      nvPlain(x) && typeof x.type === 'string' && x.type.length <= 40 && Number.isSafeInteger(x.amount) && x.amount >= 0
  );
  return ok && p.reduce((s, x) => s + x.amount, 0) === a ? p.map((x) => ({ type: x.type, amount: x.amount })) : null;
}
/* Vorschlag als Betrag: Rettungswurf (halbiert/0) zuerst, danach Resistenz/Immunität/Verwundbarkeit je Schadensart */
function dmgReqSuggest(h, n) {
  const saveMul = h.sv && h.svr ? (h.svr.save === 'fail' ? 1 : h.sv.h ? 0.5 : 0) : 1;
  const parts = h.p || [{ type: h.ty, amount: h.a }];
  const notes = [];
  let total = 0,
    mod = false;
  for (const x of parts) {
    const m = npcDmgMod(n.mid, x.type);
    notes.push(...m.cl);
    const mul = Number(m.sug);
    if (mul !== 1) mod = true;
    total += Math.floor(Math.floor(x.amount * saveMul) * mul);
  }
  return { total, mod, notes: [...new Set(notes)], known: !h.sv || !!h.svr };
}
/* Nutzertest 15.12.: Verwundbarkeit/Resistenz/Immunität aus den Merkmalen eines Bestiarium-Gegners zur Schadensart
   (Freitext, daher nur Vorschlag): Fundstellen und Vorschlag '0' | '0.5' | '1' | '2' */
function npcDmgMod(mid, dtype) {
  const M = BESTIARY[mid];
  const ty = String(dtype || '')
    .trim()
    .replace(/[^A-Za-zÄÖÜäöü]/g, '');
  /* PO 25.12.: zuerst die Werte aus dem SRD (mobsaves.js), sonst wie bisher der Freitext der Merkmale */
  const d = typeof MOB_DMG !== 'undefined' && Object.hasOwn(MOB_DMG, mid || '') ? MOB_DMG[mid] : null;
  if (d && ty)
    for (const [k, l, sug] of [
      ['i', 'Immun', '0'],
      ['v', 'Verwundbar', '2'],
      ['r', 'Resistent', '0.5']
    ]) {
      const hit = (d[k] || '').split(' ').find((x) => x && x.toLowerCase() === ty.toLowerCase());
      if (hit) return { cl: [l + ' gegen ' + hit], sug };
    }
  const cl =
    ty && M && typeof M[8] === 'string'
      ? M[8]
          .split(/[.;]|,\s*(?=[A-Za-zÄÖÜäöü]+ gegen )/)
          .map((x) => x.trim())
          .filter(
            (x) => / gegen /i.test(x) && new RegExp('(^|[^A-Za-zÄÖÜäöü])' + ty + '($|[^A-Za-zÄÖÜäöü])', 'i').test(x)
          )
      : [];
  const sug = cl.some((x) => /immun/i.test(x))
    ? '0'
    : cl.some((x) => /verwundbar|empfindlich/i.test(x))
      ? '2'
      : cl.some((x) => /resist/i.test(x))
        ? '0.5'
        : '1';
  return { cl, sug };
}
function dmgReqFlush() {
  if (!promptOpen()) dmgReqShow();
}
function dmgReqShow() {
  const q = S.dmgQ || [];
  S.dmgGrp = null;
  if (!q.length || !isDM()) return;
  const h = q[0],
    n = dmgReqNpc(h);
  if (!n) {
    dmgDoneAdd(q.shift().k);
    return dmgReqShow();
  }
  S.dmgPend = h;
  /* Nutzertest 15.12.: Rettungswurf des Gegners würfelt die SL – mit Bestiariumswert gleich digital */
  dmgReqRoll(h, n);
  if (h.svr && !h.solo) {
    const g = dmgReqGroup(h);
    if (g.length > 1) return dmgReqGroupPrompt(g, q.length - g.length);
  }
  if (h.c) return condReqPrompt(h, n, q.length);
  const sg = dmgReqSuggest(h, n),
    cl = sg.notes;
  const std = { x: 0, 0.5: Math.floor(h.a / 2), 1: h.a, 2: h.a * 2 };
  /* Vorschlag: der passende Standardknopf, sonst ein eigener Knopf mit dem errechneten Betrag (z. B. RW geschafft + Resistenz) */
  let sug = !sg.known && !sg.mod ? '' : Object.keys(std).find((k) => std[k] === sg.total) || 'adj';
  if (sug === 'x' && sg.total === 0 && !sg.mod && !(h.sv && h.svr)) sug = '';
  /* NT-36: Angriff unter der RK (keine natürliche 20) – vorgeschlagen war trotzdem «Voll» */
  if (!h.sv && h.atk != null && !h.a20 && n.ac && h.atk < n.ac) sug = 'x';
  h.adj = sg.total;
  const bc = (k) => (k === sug ? 'btn' : 'btn ghost');
  orbPrompt(
    '<div class="pr"><b>' +
      esc(h.by) +
      ': ' +
      esc(h.a) +
      ' Schaden' +
      (h.p
        ? ' (' + h.p.map((x) => esc(x.amount) + ' ' + esc(x.type)).join(' + ') + ')'
        : h.ty
          ? ' (' + esc(h.ty) + ')'
          : '') +
      ' auf ' +
      esc(n.name) +
      '</b><p>' +
      esc(h.label) +
      (h.sv
        ? ' · ' +
          esc(h.sv.ab) +
          '-RW SG ' +
          esc(h.sv.dc) +
          (h.svr ? ': ' + esc(h.svr.detail) : ': selbst würfeln') +
          ' (geschafft: ' +
          (h.sv.h ? 'Halb' : 'kein Schaden') +
          ')'
        : h.atk != null
          ? ' · Angriff ' + esc(h.atk) + (n.ac ? ' gegen RK ' + esc(n.ac) : '')
          : '') +
      (n.hpMax ? ' · TP ' + esc(n.hp) + '/' + esc(n.hpMax) : '') +
      (q.length > 1 ? ' · noch ' + (q.length - 1) + ' weitere' : '') +
      '</p>' +
      (cl.length ? '<p class="badc">⚠ ' + esc(cl.join(' · ')) + '</p>' : '') +
      '<div class="chips end">' +
      (sug === 'adj'
        ? '<button class="btn" data-act="dmgReq" data-arg="adj">Vorschlag (' + esc(sg.total) + ')</button>'
        : '') +
      '<button class="' +
      bc('x') +
      '" data-act="dmgReq" data-arg="x">Verfehlt / nicht</button><button class="' +
      bc('0.5') +
      '" data-act="dmgReq" data-arg="0.5">Halb (' +
      Math.floor(h.a / 2) +
      ')</button><button class="' +
      bc('1') +
      '" data-act="dmgReq" data-arg="1">Voll (' +
      esc(h.a) +
      ')</button><button class="' +
      bc('2') +
      '" data-act="dmgReq" data-arg="2" title="Verwundbarkeit">Doppelt (' +
      h.a * 2 +
      ')</button></div></div>',
    { noRoll: true }
  );
}
/* PO 24.12.: Zustandszauber eines Spielers auf einen Gegner – die SL würfelt den Rettungswurf und trägt den Zustand ein */
function condReqPrompt(h, n, left) {
  const what = [condNames(condKeys(h.c.l)), h.c.x].filter(Boolean).join(' · ') || 'die Wirkung tritt ein';
  const bc = (k) => (h.svr && (h.svr.save === 'fail') === (k === 'cfail') ? 'btn' : 'btn ghost');
  orbPrompt(
    '<div class="pr"><b>' +
      esc(h.by) +
      ': ' +
      esc(h.label) +
      ' auf ' +
      esc(n.name) +
      '</b><p>' +
      esc(h.sv.ab) +
      '-RW SG ' +
      esc(h.sv.dc) +
      (h.svr ? ': ' + esc(h.svr.detail) : ': selbst würfeln') +
      (left > 1 ? ' · noch ' + (left - 1) + ' weitere' : '') +
      '</p><p>Misslungen: ' +
      esc(what) +
      '.' +
      (h.c.k ? ' Geschafft: ' + esc(h.c.k) + '.' : '') +
      '</p><div class="chips end"><button class="' +
      bc('cok') +
      '" data-act="dmgReq" data-arg="cok">Geschafft</button><button class="' +
      bc('cfail') +
      '" data-act="dmgReq" data-arg="cfail">Misslungen' +
      (h.c.l.length ? ' – ' + esc(condNames(condKeys(h.c.l))) : '') +
      '</button></div></div>',
    { noRoll: true }
  );
}
/* NT-47 (Nutzertest 24.12.): Betäubender Schlag, Rettungswurf geschafft – der Vorteil auf den nächsten Angriff steht am Ziel
   (tgtMods, rules.js) und verbraucht sich mit diesem Angriff */
const OK_ADV = 'Angeschlagen (Vorteil auf den nächsten Angriff, halbe Bewegung)';
function okAdvEff(okFx, tgt, src) {
  if (!/nächste Angriff gegen es hat Vorteil/.test(okFx || '') || !onlineFight()) return;
  const l = S.combat.effects || [];
  if (l.some((e) => e.name === OK_ADV && e.src === src && e.tgt === tgt)) return;
  effSave({ effects: l.concat([{ id: effUid(), name: OK_ADV, src, tgt, left: 1, at: 'start', t: Date.now() }]) });
}
function condReqGo(h, a, more) {
  const n = dmgReqNpc(h),
    what = [condNames(condKeys(h.c.l)), h.c.x].filter(Boolean).join(' · '),
    ok = a === 'cok';
  const gone = !!(
    n &&
    !ok &&
    h.c.e &&
    !(S.combat.effects || []).some((e) => e.id === h.c.e && e.src === h.src && !e.tgt)
  );
  const live = n && !ok && !gone && h.a > 0 ? Math.floor(h.a * Number(npcDmgMod(n.mid, h.ty).sug)) : 0;
  if (live > 0 && Number.isSafeInteger(n.hp)) {
    const hp = Math.max(0, n.hp - live),
      c = S.combat;
    if (
      hpSaveCombat(
        Object.assign({}, c, {
          npcs: c.npcs.map((x) => (x.id === n.id ? Object.assign({}, x, { hp }) : x)),
          t: Date.now(),
          log: clog(c, n.name + ' erleidet ' + live + ' Schaden von ' + h.by + ' (TP ' + hp + ')')
        }),
        [{ target: n.id, kind: 'delta', value: -live }]
      ) === false
    ) {
      S.dmgPend = null;
      orbPrompt('');
      bannerToast('Nicht eingetragen', 'Der Kampfstand liess sich gerade nicht speichern. Die Anfrage bleibt offen.');
      return false;
    }
    h.a = 0; /* gebucht: ein zweiter Versuch (Zustand nicht gespeichert) zieht nicht nochmals ab */
  }
  const saved =
    !n ||
    ok ||
    condApply(
      {
        effId: h.c.e,
        spell: h.c.s,
        conds: condKeys(h.c.l),
        fx: h.c.x,
        dur: h.c.d,
        ab: h.sv.ab,
        dc: h.sv.dc,
        tgt: 'n:' + n.id,
        label: h.label
      },
      n,
      h.src,
      what
    );
  /* NT-17: nicht gespeichert → Anfrage bleibt offen (wie GT-03); Zauber schon beendet → ehrlich als wirkungslos melden */
  if (!saved && !gone) {
    S.dmgPend = null;
    orbPrompt('');
    bannerToast('Nicht eingetragen', 'Der Kampfstand liess sich gerade nicht speichern. Die Anfrage bleibt offen.');
    return false;
  }
  if (n)
    pushLog({
      /* NT-78: «Verwandlung ✓» las sich für den Spieler wie ein Erfolg, dabei hatte der Gegner widerstanden */
      label: ok ? n.name + ' widersteht: ' + h.label : h.label + ' wirkt auf ' + n.name,
      total: ok ? '✗' : '✓',
      detail:
        n.name +
        ': ' +
        h.sv.ab +
        '-Rettungswurf ' +
        (ok
          ? 'geschafft' + (h.c.k ? ' – ' + h.c.k : '')
          : 'misslungen' + (gone ? ' – wirkungslos, der Zauber ist schon beendet' : what ? ' – ' + what : '')),
      share: true
    });
  if (n && ok) okAdvEff(h.c.k, 'n:' + n.id, h.src);
  S.dmgQ = (S.dmgQ || []).filter((x) => x !== h);
  dmgDoneAdd(h.k);
  if (more) return true;
  orbPrompt('');
  setTimeout(() => dmgReqFlush(), 0);
  return true;
}
/* Audit 27.12. (k2): Befall zu Beginn des Gegnerzugs – der Hinweis bei der SL ist jetzt ein Knopf. Vorher hing der Schaden
   daran, dass der Spieler seinen Knopf im Aktionsmenü fand, bevor die SL den Zug beendete. */
XA.blightTick = () => {
  const c = S.combat;
  if (!isDM() || !onlineFight()) return;
  const turn = c.round + ':' + c.turn,
    e = hxBlightWinner(c.effects || [], c.turn, turn),
    n = e && hxBlightTarget(c.turn);
  if (!n || (c.effects || []).some((x) => hxBlightDie(x) && x.tgt === c.turn && x.hxPaidTurn === turn)) return;
  const expr = hxBlightN(hxBlightDie(e)) + 'W' + hxBlightDie(e),
    r = rollExpr(expr);
  if (r.invalid) return;
  if (
    effSave({
      effects: c.effects.map((x) =>
        hxBlightDie(x) && x.tgt === e.tgt ? Object.assign({}, x, { hxPaidTurn: turn }) : x
      )
    }) === false
  )
    return;
  pushLog({ label: 'Befall: ' + n.name, groups: r.groups, total: r.total, detail: r.detail + ' · nekrotisch' });
  if (r.total > 0)
    S.dmgQ = (S.dmgQ || []).concat([
      {
        id: n.id,
        f: c.id,
        a: r.total,
        ty: 'Nekrotisch',
        by: partName(e.src),
        label: 'Befall',
        t: Date.now(),
        k: 'befall:' + turn,
        src: e.src,
        atk: null,
        a20: false
      }
    ]);
  dmgReqFlush();
};
XA.dmgReq = (t, a) => {
  const h = S.dmgPend;
  if (Date.now() < (S.dmgLock || 0)) return;
  if (a === 'solo' || a === 'all') {
    const g = S.dmgGrp;
    if (!h || !g || !isDM()) return;
    S.dmgGrp = S.dmgPend = null;
    if (a === 'solo') {
      g.forEach((x) => (x.solo = true));
      return dmgReqShow();
    }
    if (!h.c) return dmgReqAll(g);
    for (const x of g) if (!condReqGo(x, x.svr.save === 'fail' ? 'cfail' : 'cok', true)) return;
    orbPrompt('');
    setTimeout(() => dmgReqFlush(), 0);
    return;
  }
  if (h && h.c && isDM() && ['cok', 'cfail'].includes(String(a))) {
    S.dmgPend = null;
    return condReqGo(h, a);
  }
  if (!h || !isDM() || !['x', '0.5', '1', '2', 'adj'].includes(String(a))) return;
  if (a === 'adj' && !Number.isSafeInteger(h.adj)) return;
  S.dmgPend = null;
  const c = S.combat,
    n = a !== 'x' ? dmgReqNpc(h) : null;
  const dmg = a === 'adj' ? h.adj : Math.floor(h.a * Number(a));
  if (n && Number.isSafeInteger(n.hp) && dmg > 0) {
    const hp = Math.max(0, n.hp - dmg);
    const npcs = c.npcs.map((x) => (x.id === h.id ? Object.assign({}, x, { hp }) : x));
    const ok = hpSaveCombat(
      Object.assign({}, c, {
        npcs,
        effects: typeof hxBlightPrune === 'function' ? hxBlightPrune(c, npcs) : c.effects,
        t: Date.now(),
        log: clog(c, n.name + ' erleidet ' + dmg + ' Schaden von ' + h.by + ' (TP ' + hp + ')')
      }),
      [{ target: h.id, kind: 'delta', value: -dmg }]
    );
    /* GT-03: nicht gespeichert → Anfrage bleibt offen */
    if (ok === false) {
      orbPrompt('');
      bannerToast('Nicht eingetragen', 'Der Kampfstand liess sich gerade nicht speichern. Die Anfrage bleibt offen.');
      return;
    }
  }
  if (a === 'x') {
    mastTakeBack(h);
    /* NT-66: kein Treffer, also auch kein Umwerfen */
    (S.dmgQ || [])
      .filter(
        (x) =>
          x.c &&
          /^(Umwerfen|Druckpunkt|Jagdinstinkt|Fremde Glieder)$/.test(x.label) &&
          x.src === h.src &&
          x.id === h.id &&
          Math.abs(x.t - h.t) < 5000
      )
      .forEach((x) => {
        S.dmgQ = S.dmgQ.filter((y) => y !== x);
        dmgDoneAdd(x.k);
      });
  } else if (h.sv && n && dmg > 0 && (h.svr ? h.svr.save === 'fail' : a !== '0.5'))
    failRider(h.label, 'n:' + n.id, h.src);
  S.dmgQ = (S.dmgQ || []).filter((x) => x !== h);
  dmgDoneAdd(h.k);
  orbPrompt('');
  setTimeout(() => dmgReqFlush(), 0);
};
/* NT-50 (Nutzertest 24.12.): lehnt die SL den Treffer ab, gelten auch «Schwächen» und «Verlangsamen» dieses Treffers nicht.
   Beide Zeitstempel stammen vom Gerät des Spielers. */
function mastTakeBack(h) {
  if (h.sv || !onlineFight()) return;
  const l = S.combat.effects || [],
    k = l.filter(
      (e) =>
        !(
          e.src === h.src &&
          e.tgt === 'n:' + h.id &&
          (/^(Geschwächt|Verlangsamt) \(/.test(String(e.name || '')) ||
            /* Audit 27.12.: auch der Befall dieses Treffers; ein schon laufender (ältere Kennung) bleibt */
            (/^Befall \(/.test(String(e.name || '')) &&
              Math.abs(parseInt(String(e.id).slice(1, 9), 36) - h.t) < 5000)) &&
          Math.abs(e.t - h.t) < 5000
        )
    );
  if (k.length !== l.length) effSave({ effects: k });
}
/* NT-51 (Nutzertest 24.12.): «Gehässiger Spott» – misslungener Rettungswurf heisst auch Nachteil auf den nächsten Angriff.
   Derselbe Eintrag wie bei «Schwächen», der nächste Angriff des Gegners verbraucht ihn. */
/* Audit 27.12.: Schaden mit Rettungswurf, der bei Misserfolg auch festsetzt – der Zustand stand nur beim Spieler */
const FAIL_COND = { Falle: 'tgt', Gravitationsfalle: 'end', 'Garten der Qualen': 'tgt' };
function failRider(label, tgt, src) {
  const bl = /^(?:Heimsuchung|Ansteckende Nähe) \(Befall (W\d+)(, 3 Züge)?\)$/.exec(String(label || ''));
  if (bl && onlineFight() && typeof hxBlightTarget === 'function' && hxBlightTarget(tgt)) {
    const spell = 'hxblight-' + bl[1].toLowerCase(),
      all = S.combat.effects || [],
      old = all.find((e) => e.spell === spell && e.src === src && e.tgt === tgt),
      e = {
        id: effUid(),
        name: 'Befall (' + bl[1] + ')',
        src,
        tgt,
        left: bl[2] ? 3 : 2,
        at: 'start',
        spell,
        t: Date.now()
      };
    effSave({
      effects: old ? all.map((x) => (x === old ? Object.assign({}, x, { left: e.left, t: e.t }) : x)) : all.concat([e])
    });
    return;
  }
  if (nvOwn(FAIL_COND, label) && onlineFight()) {
    const n = tgtNpc(tgt);
    if (n && n.hp !== 0)
      condApply(
        { label, tgt, conds: ['restrained'], dur: FAIL_COND[label], fx: '' },
        n,
        src,
        condNames(['restrained'])
      );
    return;
  }
  if (!/^Gehässiger Spott\b/.test(String(label || '')) || !onlineFight()) return;
  const name = 'Geschwächt (Nachteil auf nächsten Angriff)',
    l = S.combat.effects || [];
  if (l.some((e) => e.name === name && e.tgt === tgt && e.left > 0)) return;
  effSave({ effects: l.concat([{ id: effUid(), name, src, tgt, left: 1, at: 'start', t: Date.now() }]) });
}
/* R1-02 (Grossrunde 7.12.): Bardische Inspiration an einen Mitspieler. Wie F3 ein geteilter Verlaufseintrag
   («Inspiration für <Name> · W6 …»); das Gerät des Empfängers merkt sich den Würfel (play.binsp, 1 Stunde) und bietet
   ihn unter «Wurf verbessern» nach einem misslungenen W20-Wurf an. Kein neues Netzformat. */
function bInspAsk(ch, die) {
  const pl = S.camp && typeof players === 'function' ? players().filter(([u]) => u !== UID) : [];
  if (!pl.length || typeof orbPrompt !== 'function') return;
  S.bInsp = { cid: ch.id, die, t: Date.now() };
  orbPrompt(
    '<div class="pr"><b>Bardische Inspiration (' +
      esc(die) +
      ')</b><p>Wer erhält den Würfel?</p><div class="chips">' +
      pl
        .map(
          ([u, p]) =>
            '<button class="btn sm" data-act="bInspTo" data-arg="u:' +
            esc(u) +
            '">' +
            esc(tableCharLabel(u, p)) +
            '</button>'
        )
        .join('') +
      '<button class="btn sm ghost" data-act="bInspTo" data-arg="x">Andere Kreatur (am Tisch ansagen)</button></div></div>'
  );
}
XA.bInspTo = (t, a) => {
  const b = S.bInsp,
    ch = typeof cur === 'function' ? cur() : null;
  S.bInsp = null;
  if (typeof orbPrompt === 'function') orbPrompt('');
  if (!b || !ch || ch.id !== b.cid || typeof a !== 'string' || !a.startsWith('u:')) return;
  const pl = S.table && S.table[a.slice(2)];
  if (!pl || !pl.char) return;
  pushLog({
    label: 'Bardische Inspiration → ' + pl.char,
    total: b.die,
    detail:
      'Inspiration für ' +
      pl.char +
      ' · ' +
      b.die +
      ' – nach einem misslungenen W20-Wurf unter «Wurf verbessern» addieren',
    cid: ch.id,
    share: true,
    pub: 'all' /* GPT-04 */,
    to: a.slice(2) /* GPT-01 */
  });
};
function inspIncoming(p, r) {
  const ch = typeof cur === 'function' ? cur() : null;
  if (!ch || !p || !r || typeof r.detail !== 'string') return;
  const me = String(ch.name || '').replace(/^Beispiel:\s*/, '');
  const m = /^Inspiration für (.+?) · W(6|8|10|12) – /.exec(r.detail);
  if (!m || !msgForMe(r, m[1], me)) return;
  const t = Number(r.t) || Date.now();
  if (ch.play.binsp && ch.play.binsp.t === t) return;
  ch.play.binsp = { d: +m[2], by: String(p.char || 'Mitspieler').slice(0, 60), t, until: t + 3600000 };
  if (typeof commit === 'function') commit();
  if (typeof bannerToast === 'function')
    bannerToast(
      'Bardische Inspiration',
      ch.play.binsp.by +
        ' gibt dir einen W' +
        m[2] +
        '. Misslingt dir ein W20-Wurf, addierst du ihn unter «Wurf verbessern». Gilt eine Stunde.'
    );
}
/* R3-01 (Grossrunde 7.12.): Ein Mitspieler fängt Schaden für diesen Helden ab («Abfangen für <Name> · N verhindert · …»).
   Die offene Schadensabfrage wird um N verringert; ist keine offen, kommt ein Hinweis zum Korrigieren. */
function interceptIncoming(p, r) {
  const ch = typeof cur === 'function' ? cur() : null;
  if (!ch || !p || !r || typeof r.detail !== 'string') return;
  const me = String(ch.name || '').replace(/^Beispiel:\s*/, '');
  const m = /^Abfangen für (.+?) · (\d{1,7}) verhindert · /.exec(r.detail);
  if (!m || !msgForMe(r, m[1], me)) return;
  const n = Number(m[2]),
    by = String(p.char || 'Mitspieler').slice(0, 60);
  if (!(n > 0)) return;
  const open = (h) => h && !h.heal && h.cid === ch.id && !hitStale(h) && !h.icpt?.includes(r.t);
  /* GPT-02: den Treffer mit dem gemeldeten ursprünglichen Schaden wählen; ist das nicht eindeutig, nichts automatisch ändern */
  const rm = /Verbündeter erleidet noch (\d{1,7})/.exec(r.detail),
    orig = rm ? n + Number(rm[1]) : null;
  const all = [S.hitPend].concat(S.hitQ || []).filter(open);
  const same = orig != null ? all.filter((x) => x.amount === orig) : [];
  const h = same.length === 1 ? same[0] : !same.length && all.length === 1 ? all[0] : null;
  if (!h && all.length > 1) {
    bannerToast(
      'Abgefangen',
      by +
        ' hat ' +
        n +
        ' Schaden für dich abgefangen. Mehrere Treffer sind offen: bitte beim richtigen Treffer ' +
        n +
        ' weniger eintragen.'
    );
    return;
  }
  if (!h) {
    bannerToast(
      'Abgefangen',
      by +
        ' hat ' +
        n +
        ' Schaden für dich abgefangen. Hast du den Treffer schon eingetragen, gib dir ' +
        n +
        ' TP zurück.'
    );
    return;
  }
  const was = h.amount;
  h.amount = Math.max(0, h.amount - n);
  h.icpt = (h.icpt || []).concat([r.t]);
  h.by = String(h.by || '') + ' (' + by + ' fängt ' + (was - h.amount) + ' ab)';
  h.dtype = dtypeBare(h.dtype);
  icptSave(h); /* Grosstest 8.12. R2-01: Reduktion übersteht das Neuladen */
  if (S.hitPend === h) hitPrompt(h);
  bannerToast('Abgefangen', by + ': ' + (was - h.amount) + ' Schaden weniger, noch ' + h.amount + '.');
}
/* Anteile («5 Stich + 10 Gift») stimmen nach einer Verringerung nicht mehr */
const dtypeBare = (x) => String(x || '').replace(/(^|\+ )\d+ /g, '$1');
/* NT-45 (Nutzertest 24.12.): «Angriffe abwehren» und «Steinausdauer» bei offener Schadensfrage ziehen den Wurf gleich ab;
   vorher stand er nur im Verlauf, und die Frage schlug weiter den vollen Schaden vor */
function hitLess(rolled, what, only) {
  const h = S.hitPend;
  if (rolled === false || !h || h.heal || h.comp || h.cid !== S.cur || hitStale(h)) return;
  if (only && !only.test(String(h.dtype || ''))) return;
  const n = Number(S.log[0]?.total);
  if (!Number.isSafeInteger(n) || n <= 0) return;
  const was = h.amount;
  h.amount = Math.max(0, was - n);
  h.icpt = (h.icpt || []).concat([S.log[0].t]);
  h.by = String(h.by || '') + ' (' + what + ' −' + (was - h.amount) + ')';
  h.dtype = dtypeBare(h.dtype);
  icptSave(h);
  hitPrompt(h);
  if (h.amount) bannerToast(what, was - h.amount + ' Schaden weniger, noch ' + h.amount + '.');
}
/* Grosstest 8.12. R2-01: Abfangen-Reduktion je Treffer in der Sitzung merken, damit sie nach dem Neuladen wieder gilt */
function icptSave(h) {
  const f = h.fight || (S.combat && S.combat.id);
  if (!f || !Number.isFinite(h.t)) return;
  try {
    const k = 'hb_icpt_' + f,
      d = JSON.parse(sessionStorage.getItem(k) || '{}');
    d[h.t] = { a: h.amount, by: h.by, i: h.icpt };
    sessionStorage.setItem(k, JSON.stringify(d));
  } catch (e) {}
}
function icptLoad(f, h) {
  try {
    const x = JSON.parse(sessionStorage.getItem('hb_icpt_' + f) || '{}')[h.t];
    if (x && Number.isSafeInteger(x.a) && x.a >= 0 && x.a <= h.amount) {
      h.amount = x.a;
      if (typeof x.by === 'string') h.by = x.by.slice(0, 200);
      if (Array.isArray(x.i)) h.icpt = x.i.slice(0, 20);
    }
  } catch (e) {}
}
/* R1-03 (Grossrunde 7.12.): Schadensabfrage aus einem beendeten Kampf (oder vor einer langen Rast) nicht stehen lassen */
function hitStale(h) {
  return !!(h && !h.heal && h.fight && !(S.combat && S.combat.active && S.combat.id === h.fight));
}
function hitDiscardStale(all) {
  const drop = (h) => h && !h.heal && (all || hitStale(h));
  if (S.hitQ) S.hitQ = S.hitQ.filter((h) => !drop(h));
  if (drop(S.hitPend)) {
    S.hitPend = null;
    orbPrompt('');
    bannerToast('Schaden verworfen', all ? 'Nach der Rast gilt kein offener Schaden mehr.' : 'Der Kampf ist beendet.');
  }
}
/* GPT-03: Treffer erledigt (eingetragen oder «Nicht eintragen») – erst jetzt dauerhaft als gesehen merken */
function hitDone(h) {
  if (!h || h.heal || !h.fight || !Number.isFinite(h.t)) return;
  try {
    /* NT-86 (Nutzertest 25.12.): nicht nur für die Sitzung – nach dem Schliessen und Öffnen der App kam jeder schon
       eingetragene Treffer nochmals. Je Gerät reicht der laufende Kampf, ältere Merker fallen weg. */
    const k = 'hb_hit_' + h.fight;
    if (h.t <= (+localStorage.getItem(k) || 0)) return;
    for (const x of Object.keys(localStorage))
      if (x.startsWith('hb_hit_') && x !== k && Date.now() - (+localStorage.getItem(x) || 0) > 2592e5)
        localStorage.removeItem(x);
    localStorage.setItem(k, String(h.t));
  } catch (e) {}
}
function hitCheck() {
  hitDiscardStale(false);
  const c = S.combat;
  if (!c || !c.hits) return;
  /* GPT-03 (Audit 8.12.): «gesehen» dauerhaft (je Gerät) erst, wenn der Treffer eingetragen oder verworfen ist (hitDone);
     bis dahin nur im Arbeitsspeicher. So kommt eine offene Abfrage nach dem Neuladen wieder, eine erledigte nicht. */
  let seen = 0;
  try {
    seen = +localStorage.getItem('hb_hit_' + c.id) || 0;
  } catch (e) {}
  S.hitSeen = S.hitSeen || {};
  seen = Math.max(seen, S.hitSeen[c.id] || 0);
  const mine = c.hits.filter((h) => h.to === UID && h.t > seen);
  if (!mine.length) return;
  const h = mine[mine.length - 1];
  S.hitSeen[c.id] = h.t;
  mine.forEach((x) => {
    const hero = x.comp ? compHeroOf(x.comp) : null;
    x.cid = hero ? hero.id : S.cur;
    if (!x.comp) icptLoad(c.id, x);
  });
  hitPrompt(mine[0]);
  if (mine.length > 1) S.hitQ = (S.hitQ || []).concat(mine.slice(1));
}

/* Verstärkung: bereitgehaltene Gegner treten bei – neue Initiative, werden einsortiert */
XA.npcJoin = (t, a) => {
  const c = S.combat;
  if (!c) return;
  const grp = t.dataset.grp;
  const ids = (c.npcs || []).filter((x) => x.reserve && (grp ? x.grp === grp : x.id === a)).map((x) => x.id);
  if (!ids.length) return;
  const shared = 1 + Math.floor(rnd() * 20);
  const names = [];
  const npcs = (c.npcs || []).map((x) => {
    if (!ids.includes(x.id)) return x;
    const r = grp ? shared : 1 + Math.floor(rnd() * 20);
    names.push(x.name + ' (' + (r + (+x.dex || 0)) + ')');
    return Object.assign({}, x, { reserve: undefined, v: r + (+x.dex || 0) });
  });
  saveCombat(
    Object.assign({}, c, { npcs, t: Date.now(), log: clog(c, 'Verstärkung: ' + names.join(', ') + ' greift ein') })
  );
  pushLog({
    label: 'Verstärkung greift ein',
    total: names.length + '×',
    detail: names.join(', ') + ' · Initiative gewürfelt',
    share: true
  });
};

/* ---------- Rettungswurf anfordern (SL → Spieler): z. B. Odem oder Feuerball, Schaden wird gleich mitgewürfelt ---------- */
const AB_LIST = [
  ['dex', 'GES'],
  ['con', 'KON'],
  ['wis', 'WEI'],
  ['str', 'STÄ'],
  ['int', 'INT'],
  ['cha', 'CHA']
];
function saveReqForm() {
  const ps = players();
  if (!ps.length) return '';
  const c = S.combat || {};
  const reqs = (c.reqs || []).slice(-3).reverse();
  const F = S.srForm || {};
  const fv = (k, d) => esc(F[k] != null ? F[k] : d);
  return (
    '<details class="fgrp sreq"' +
    (S.sreqOpen ? ' open' : '') +
    '><summary><b>Rettungswurf anfordern</b> <small>z. B. Odem, Feuerball, Gift</small></summary>' +
    '<div class="row">' +
    field('Quelle', '<input type="text" id="srBy" value="' + fv('by', '') + '" placeholder="z. B. Drachenodem">') +
    field(
      'Attribut',
      '<select id="srAb">' +
        AB_LIST.map(
          ([k, l]) => '<option value="' + k + '"' + (F.ab === k ? ' selected' : '') + '>' + l + '</option>'
        ).join('') +
        '</select>'
    ) +
    field('SG', '<input type="number" id="srDc" value="' + fv('dc', '13') + '" min="1" max="30">') +
    '</div>' +
    '<div class="row">' +
    field(
      'Schaden (optional)',
      '<input type="text" id="srDmg" value="' + fv('dmg', '') + '" placeholder="z. B. 8W6">'
    ) +
    field('Schadensart', '<input type="text" id="srTy" value="' + fv('ty', '') + '" placeholder="z. B. Feuer">') +
    '</div>' +
    '<label class="chk"><input type="checkbox" id="srHalf"' +
    (F.half === false ? '' : ' checked') +
    '> halber Schaden bei Erfolg</label>' +
    '<div class="chips"><span class="hint">Wer?</span>' +
    ps
      .map(([u, p]) =>
        chip((S.srTo || []).includes(u), esc(p.char || '?'), 'data-act="srTo" data-arg="' + esc(u) + '"')
      )
      .join('') +
    chip(false, 'alle', 'data-act="srTo" data-arg="*"') +
    '</div>' +
    '<div class="chips end"><button class="btn sm" data-act="srSend">Anfordern</button></div>' +
    (reqs.length
      ? '<div class="srres">' +
        reqs
          .map((r) => {
            const res = (c.saveRes || []).filter((x) => x.id === r.id);
            return (
              '<p><b>' +
              esc(r.by) +
              '</b> · ' +
              esc((AB_LIST.find((a) => a[0] === r.ab) || ['', r.ab])[1]) +
              ' SG ' +
              esc(r.dc) +
              (r.amount ? ' · ' + esc(r.amount) + ' Schaden' : '') +
              ': ' +
              (Array.isArray(r.to) ? r.to : [])
                .map((u) => {
                  const x = res.find((y) => y.uid === u);
                  const nm = esc((S.table[u] || {}).char || '?');
                  return x ? nm + ' ' + esc(x.total) + (x.ok ? ' ✓' : ' ✗') : nm + ' …';
                })
                .join(', ') +
              '</p>'
            );
          })
          .join('') +
        '</div>'
      : '') +
    '</details>'
  );
}
const srGrab = () => {
  const g = (id) => ($('#' + id) || {}).value;
  S.srForm = {
    by: g('srBy'),
    ab: g('srAb'),
    dc: g('srDc'),
    dmg: g('srDmg'),
    ty: g('srTy'),
    half: ($('#srHalf') || {}).checked
  };
};
XA.srTo = (t, a) => {
  srGrab();
  S.sreqOpen = true;
  const all = players().map(([u]) => u);
  let to = (S.srTo || []).slice();
  if (a === '*') to = to.length === all.length ? [] : all;
  else {
    const i = to.indexOf(a);
    if (i >= 0) to.splice(i, 1);
    else to.push(a);
  }
  S.srTo = to;
  paintCamp();
};
XA.srSend = () => {
  const c = S.combat;
  if (!c) return;
  const to = S.srTo || [];
  if (!to.length) {
    bannerToast('Wer soll würfeln?', 'Wähle mindestens einen Helden.');
    return;
  }
  const by = ($('#srBy').value || 'Rettungswurf').trim();
  const ab = $('#srAb').value;
  const dc = Number($('#srDc').value);
  const dmg = ($('#srDmg').value || '').trim();
  const dtype = ($('#srTy').value || '').trim();
  const half = $('#srHalf').checked;
  if (!AB_LIST.some(([k]) => k === ab) || !Number.isInteger(dc) || dc < 1 || dc > 30) {
    bannerToast('Ungültiger Rettungswurf', 'Wähle ein Attribut und einen ganzzahligen SG von 1 bis 30.');
    return;
  }
  let amount = 0;
  if (dmg) {
    if (rollDmg(dmg.replace(/−/g, '-'), by + ' (Schaden' + (dtype ? ', ' + dtype : '') + ')') === false) {
      bannerToast('Ungültiger Schadensausdruck', 'Korrigiere den Ausdruck, z. B. 8W6.');
      return;
    }
    amount = Number(S.log[0]?.total);
    if (!Number.isSafeInteger(amount) || amount < 0) {
      bannerToast('Ungültiger Schaden', 'Der Schaden muss mindestens 0 betragen.');
      return;
    }
  }
  const fx = S.srFx || null;
  S.srFx = null;
  const req = { id: uidX(), by, ab, dc, amount, dtype, half, to: to.slice(), t: Date.now() };
  if (fx) {
    req.fx = fx.txt;
    req.conds = fx.conds;
  }
  saveCombat(
    Object.assign({}, c, {
      reqs: (c.reqs || []).concat([req]).slice(-10),
      t: Date.now(),
      log: clog(
        c,
        by +
          ': ' +
          (AB_LIST.find((x) => x[0] === ab) || ['', ab])[1] +
          '-Rettungswurf SG ' +
          dc +
          ' für ' +
          to.map((u) => (S.table[u] || {}).char || '?').join(', ')
      )
    })
  );
  S.srTo = [];
  S.srForm = null;
  S.sreqOpen = true;
  setTimeout(reqCheck, 50);
};
function reqValid(x, me) {
  return (
    !!x &&
    typeof x.id === 'string' &&
    x.id.length > 0 &&
    Array.isArray(x.to) &&
    x.to.includes(me) &&
    AB_LIST.some(([k]) => k === x.ab) &&
    Number.isSafeInteger(x.dc) &&
    x.dc >= 1 &&
    x.dc <= 100 &&
    (x.amount == null || (Number.isSafeInteger(x.amount) && x.amount >= 0))
  );
}
function reqCheck() {
  const c = S.combat;
  if (!c || !Array.isArray(c.reqs) || !cur()) return;
  const me = String(UID);
  const r = c.reqs.find(
    (x) => reqValid(x, me) && !(c.saveRes || []).some((y) => y.id === x.id && y.uid === me) && !reqSeen(x.id)
  );
  if (!r || S.reqPend || promptOpen() || dpAwaiting()) return;
  S.reqPend = r.id;
  S.reqCid = S.cur;
  S.reqScope = { camp: S.camp, fightId: c.id, uid: me };
  const ch = cur();
  const cc = derive(ch, S.hb);
  const sv = cc.saves[r.ab];
  const ab = (AB_LIST.find((x) => x[0] === r.ab) || ['', r.ab])[1];
  orbPrompt(
    '<div class="pr"><b>' +
      esc(r.by) +
      ': ' +
      esc(ab) +
      '-Rettungswurf SG ' +
      esc(r.dc) +
      '</b><p>Die Spielleitung verlangt einen Rettungswurf von ' +
      esc(ch.name) +
      ' (' +
      sgn(sv.val) +
      ').' +
      (r.amount
        ? ' Schaden: ' +
          esc(r.amount) +
          (r.dtype ? ' ' + esc(r.dtype) : '') +
          (r.half ? ', bei Erfolg die Hälfte.' : ', bei Erfolg keiner.')
        : '') +
      '</p><div class="chips end"><button class="btn" data-act="reqRoll" data-arg="' +
      esc(r.id) +
      '">Rettungswurf würfeln</button></div></div>'
  );
}
const reqSeen = (id) => {
  try {
    return sessionStorage.getItem('hb_req_' + id) === '1';
  } catch (e) {
    return false;
  }
};
XA.reqRoll = (t, a) => {
  if (S.reqPend !== a || !pendingOwnerOK({ cid: S.reqCid }, 'Rettungswurf')) return;
  const c = S.combat;
  const r = c && Array.isArray(c.reqs) && c.reqs.find((x) => x?.id === a);
  const scope = S.reqScope;
  S.reqPend = null;
  S.reqScope = null;
  orbPrompt('');
  if (
    !reqValid(r, String(UID)) ||
    (scope && (scope.camp !== S.camp || scope.fightId !== c.id || scope.uid !== String(UID))) ||
    reqSeen(a) ||
    (c.saveRes || []).some((y) => y.id === a && y.uid === String(UID))
  )
    return;
  try {
    sessionStorage.setItem('hb_req_' + a, '1');
  } catch (e) {}
  const ch = cur();
  const cc = derive(ch, S.hb);
  const first = d20(
    cc.saves[r.ab].val,
    r.by + ': ' + (AB_LIST.find((x) => x[0] === r.ab) || ['', r.ab])[1] + '-Rettungswurf (SG ' + r.dc + ')',
    { kind: 'save:' + r.ab, noBoost: true }
  );
  if (typeof first !== 'number') return;
  saveSecond(ch, first, r.dc, (total) => reqDone(r, ch, cc, total));
};
function reqDone(r, ch, cc, total) {
  const ok = total >= r.dc;
  const c2 = S.combat;
  if (!c2) return;
  saveCombat(
    Object.assign({}, c2, {
      saveRes: (c2.saveRes || []).concat([{ id: r.id, uid: String(UID), total, ok, t: Date.now() }]).slice(-30),
      t: Date.now(),
      log: clog(c2, ch.name + ': ' + total + (ok ? ' – geschafft' : ' – misslungen') + ' (' + r.by + ')')
    })
  );
  const ev =
    r.ab === 'dex' &&
    r.half &&
    typeof hasEvasion === 'function' &&
    hasEvasion(cc) &&
    !(ch.play.cond || []).some((k) =>
      ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(k)
    );
  const after =
    !ok && (r.fx || (r.conds && r.conds.length)) && typeof condAsk === 'function'
      ? { conds: r.conds || [], fx: r.fx || '', by: r.by }
      : null;
  const dl = typeof d3fx === 'function' && d3fx() === 'voll' ? 1200 : 300;
  if (after && !r.amount) setTimeout(() => condAsk(ch, after.conds, after.fx, after.by), dl);
  if (r.amount) {
    const amt = ev ? (ok ? 0 : Math.floor(r.amount / 2)) : ok ? (r.half ? Math.floor(r.amount / 2) : 0) : r.amount;
    if (ev)
      setTimeout(
        () => bannerToast('Entrinnen', ok ? 'Geschafft – gar kein Schaden.' : 'Misslungen – nur die Hälfte.'),
        400
      );
    if (amt > 0)
      setTimeout(
        () =>
          hitPrompt({
            cid: ch.id,
            by: r.by + (ev ? ' (Entrinnen – halber Schaden)' : ok ? ' (geschafft – halber Schaden)' : ''),
            amount: amt,
            dtype: r.dtype,
            crit: false,
            after,
            t: Date.now()
          }),
        dl
      );
    else if (after) setTimeout(() => condAsk(ch, after.conds, after.fx, after.by), dl);
    else bannerToast('Geschafft!', 'Kein Schaden durch ' + r.by + '.');
  }
  setTimeout(reqCheck, 1500);
}
const _hitCheck0 = hitCheck;
hitCheck = function () {
  _hitCheck0();
  reqCheck();
};

/* ---------- FC-11/12: Fertigkeitsproben anfordern und verdeckte SL-Würfe ----------
   Anfrage liegt im Rundenstand (S.meta.chk, nur die letzten 5, 15 Minuten gültig). Ein verborgener SG bleibt nur auf dem
   Gerät der SL (localStorage), nie in der Nachricht. Antwort steht im eigenen Spielerdokument (chk), wie bei Rettungswürfen.
   Verdeckter SL-Wurf: nur lokal, kein Log, keine Nachricht; Modifikator aus passivem Wert oder Eingabe, nie stillschweigend 0. */
const CHK_TTL = 15 * 60 * 1000;
const chkDcMap = () => {
  try {
    const m = JSON.parse(localStorage.getItem('hb_chkdc') || '{}');
    return nvPlain(m) ? m : {};
  } catch (e) {
    return {};
  }
};
const chkMine = () => {
  if (!S.camp) return [];
  if (!S.myChk) {
    try {
      S.myChk = JSON.parse(localStorage.getItem('hb_chk_' + S.camp) || '[]');
    } catch (e) {}
    if (!Array.isArray(S.myChk)) S.myChk = [];
  }
  return S.myChk.slice(-5);
};
const chkLive = () =>
  (Array.isArray(S.meta && S.meta.chk) ? S.meta.chk : []).filter((r) => r && Date.now() - r.t < CHK_TTL);
function chkSection() {
  if (!isDM() || !S.camp) return '';
  const ps = players();
  const F = S.chkF || {};
  const reqs = chkLive().slice(-3).reverse();
  const dcs = chkDcMap();
  const skillSel = (id) =>
    '<select id="' +
    id +
    '">' +
    ALL_SKILLS.map(
      (s) => '<option value="' + s + '"' + (F.sk === s ? ' selected' : '') + '>' + esc(SKILLS[s][0]) + '</option>'
    ).join('') +
    '</select>';
  let h =
    '<section class="blk dmtools chkreq"><h2>Proben</h2><details class="fgrp"' +
    (S.chkOpen ? ' open' : '') +
    '><summary><b>Probe anfordern</b> <small>z. B. Wahrnehmung für alle</small></summary>' +
    '<div class="row">' +
    field('Fertigkeit', skillSel('chkSk')) +
    field(
      'SG (optional)',
      '<input type="number" id="chkDc" min="1" max="40" placeholder="—"' +
        (F.dc ? ' value="' + esc(F.dc) + '"' : '') +
        '>'
    ) +
    '</div>' +
    '<label class="chk"><input type="checkbox" id="chkHide"' +
    (F.hide ? ' checked' : '') +
    '> SG nur bei mir</label>' +
    '<div class="chips"><span class="hint">Wer?</span>' +
    ps
      .map(([u, p]) =>
        chip((S.chkTo || []).includes(u), esc(p.char || '?'), 'data-act="chkTo" data-arg="' + esc(u) + '"')
      )
      .join('') +
    chip(!(S.chkTo || []).length, 'alle', 'data-act="chkTo" data-arg="*"') +
    '</div>' +
    '<div class="chips end"><button class="btn sm" data-act="chkSend">Anfordern</button></div>';
  if (reqs.length)
    h +=
      '<div class="srres">' +
      reqs
        .map((r) => {
          const dc = r.dc || dcs[r.id];
          return (
            '<p><b>' +
            esc((SKILLS[r.sk] || [r.sk])[0]) +
            '</b>' +
            (dc ? ' SG ' + esc(dc) + (r.dc ? '' : ' (verborgen)') : '') +
            ': ' +
            (Array.isArray(r.to) ? r.to : [])
              .map((u) => {
                const a = ((S.table[u] || {}).chk || []).find((x) => x && x.id === r.id);
                const nm = esc((S.table[u] || {}).char || '?');
                return a ? nm + ' ' + esc(a.total) + (dc ? (a.total >= dc ? ' ✓' : ' ✗') : '') : nm + ' …';
              })
              .join(', ') +
            ' <button class="link" data-act="chkClose" data-arg="' +
            esc(r.id) +
            '">schliessen</button></p>'
          );
        })
        .join('') +
      '</div>';
  h +=
    '</details><details class="fgrp"><summary><b>Verdeckt würfeln</b> <small>nur auf deinem Gerät</small></summary><div class="row">' +
    field(
      'Held',
      '<select id="chsWho">' +
        ps.map(([u, p]) => '<option value="' + esc(u) + '">' + esc(p.char || '?') + '</option>').join('') +
        '</select>'
    ) +
    field('Fertigkeit', skillSel('chsSk')) +
    field('Modifikator', '<input type="number" id="chsMod" min="-10" max="30" placeholder="z. B. +5">') +
    '</div>' +
    '<p class="hint">Wahrnehmung, Motiv erkennen und Nachforschungen kennt die App aus den passiven Werten. Andere Modifikatoren bitte eingeben (oder beim Spieler erfragen).</p><div class="chips end"><button class="btn sm" data-act="chsRoll">Verdeckt würfeln</button></div>' +
    (S.chsOut ? '<p class="okc"><b>' + esc(S.chsOut) + '</b></p>' : '') +
    '</details></section>';
  return h;
}
const chkGrab = () => {
  S.chkF = { sk: ($('#chkSk') || {}).value, dc: ($('#chkDc') || {}).value, hide: ($('#chkHide') || {}).checked };
  S.chkOpen = true;
};
XA.chkTo = (t, a) => {
  chkGrab();
  const all = players().map(([u]) => u);
  let to = (S.chkTo || []).slice();
  /* V7 (PO 24.12.): leer heisst «alle»; ein Tipp auf einen Namen wählt nur diesen */
  if (a === '*') to = [];
  else {
    const i = to.indexOf(a);
    if (i >= 0) to.splice(i, 1);
    else to.push(a);
  }
  S.chkTo = to.length === all.length ? [] : to;
  paintCamp();
};
XA.chkSend = () => {
  chkGrab();
  const to = (S.chkTo || []).length ? S.chkTo.filter((u) => S.table[u]) : players().map(([u]) => u);
  if (!to.length) {
    bannerToast('Wer soll würfeln?', 'Wähle mindestens einen Helden.');
    return;
  }
  const sk = S.chkF.sk;
  if (!nvOwn(SKILLS, sk)) return;
  const dc = Math.max(0, Math.min(40, +S.chkF.dc || 0));
  const r = { id: uidX(), sk, to, t: Date.now() };
  if (dc && !S.chkF.hide) r.dc = dc;
  if (dc && S.chkF.hide) {
    const m = chkDcMap();
    m[r.id] = dc;
    const keep = Object.keys(m).slice(-20);
    try {
      localStorage.setItem('hb_chkdc', JSON.stringify(Object.fromEntries(keep.map((k) => [k, m[k]]))));
    } catch (e) {}
  }
  saveMeta({ chk: chkLive().concat([r]).slice(-5) });
  S.chkTo = [];
  S.chkF = { sk };
  S.chkOpen = true;
  paintCamp();
};
XA.chkClose = (t, a) => {
  saveMeta({ chk: chkLive().filter((r) => r.id !== a) });
};
XA.chsRoll = () => {
  const u = ($('#chsWho') || {}).value,
    sk = ($('#chsSk') || {}).value;
  const p = S.table[u];
  if (!p || !nvOwn(SKILLS, sk)) return;
  let mod = ($('#chsMod') || {}).value;
  const pasI = { prc: 0, ins: 1, inv: 2 }[sk];
  if (mod === '' && pasI !== undefined && Array.isArray(p.pas)) mod = p.pas[pasI] - 10;
  if (mod === '' || !Number.isFinite(+mod)) {
    S.chsOut = 'Modifikator fehlt – bitte eingeben (kein Wurf mit unbekanntem Wert).';
    paintCamp();
    return;
  }
  const r = 1 + Math.floor(rnd() * 20);
  S.chsOut = (p.char || '?') + ' · ' + SKILLS[sk][0] + ': ' + (r + +mod) + ' (W20 ' + r + ' ' + sgn(+mod) + ')';
  paintCamp();
};
function chkCheck() {
  const ch = cur();
  if (!ch || !S.camp || isDM() || promptOpen() || S.chkPend) return;
  const me = String(UID);
  const done = chkMine().map((x) => x.id);
  const r = chkLive().find((x) => Array.isArray(x.to) && x.to.includes(me) && !done.includes(x.id));
  if (!r || !nvOwn(SKILLS, r.sk)) return;
  S.chkPend = r.id;
  S.chkCid = ch.id;
  const c = derive(ch, S.hb);
  const sv = c.skills[r.sk];
  orbPrompt(
    '<div class="pr"><b>Probe: ' +
      esc(SKILLS[r.sk][0]) +
      (r.dc ? ' (SG ' + esc(r.dc) + ')' : '') +
      '</b><p>Die Spielleitung verlangt eine Probe von ' +
      esc(ch.name) +
      ' (' +
      sgn(sv.val) +
      ').</p><div class="chips end"><button class="btn ghost" data-act="chkSkip" data-arg="' +
      esc(r.id) +
      '">Nicht jetzt</button><button class="btn" data-act="chkRoll" data-arg="' +
      esc(r.id) +
      '">Würfeln</button></div></div>'
  );
}
const chkStore = (a) => {
  S.myChk = chkMine().concat([a]).slice(-5);
  try {
    localStorage.setItem('hb_chk_' + S.camp, JSON.stringify(S.myChk));
  } catch (e) {}
};
XA.chkRoll = (t, a) => {
  if (S.chkPend !== a || !pendingOwnerOK({ cid: S.chkCid }, 'Probe')) return;
  S.chkPend = null;
  orbPrompt('');
  const r = chkLive().find((x) => x.id === a);
  const ch = cur();
  if (!r || !ch || chkMine().some((x) => x.id === a)) return;
  const c = derive(ch, S.hb);
  const sv = c.skills[r.sk];
  const total = d20(sv.val, 'Probe ' + SKILLS[r.sk][0] + ' (SL)', {
    kind: 'check:' + SKILLS[r.sk][1] + ':' + r.sk + ':' + sv.prof
  });
  if (typeof total !== 'number') return;
  chkStore({ id: a, total, t: Date.now() });
  queueMe();
  setTimeout(chkCheck, 400);
};
XA.chkSkip = (t, a) => {
  if (S.chkPend !== a || !pendingOwnerOK({ cid: S.chkCid }, 'Probe')) return;
  S.chkPend = null;
  orbPrompt('');
  chkStore({ id: a, total: '–', t: Date.now() });
  queueMe();
};
if (typeof dmTools === 'function') {
  const _dmChk0 = dmTools;
  dmTools = function () {
    const h = _dmChk0.apply(this, arguments);
    return chkSection() + h; /* Lean 27.12.: «Probe anfordern» braucht die SL am häufigsten */
  };
}
if (typeof applyMeta === 'function') {
  const _amChk0 = applyMeta;
  applyMeta = function () {
    _amChk0.apply(this, arguments);
    setTimeout(chkCheck, 200);
  };
}
