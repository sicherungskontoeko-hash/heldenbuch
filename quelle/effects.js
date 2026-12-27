/* ==== Effekt- und Dauer-Tracker (P05): Rundendauer, Rettungswurf-Erinnerungen, Ablauf ==== */
const SAVE_AB = [
  ['', 'kein Rettungswurf'],
  ['str', 'STÄ'],
  ['dex', 'GES'],
  ['con', 'KON'],
  ['int', 'INT'],
  ['wis', 'WEI'],
  ['cha', 'CHA']
];
const effUid = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function durRounds(dur) {
  const d = String(dur || '').toLowerCase();
  if (/sofort|unbegrenzt|bis gebannt|dauerhaft|speziell/.test(d)) return null;
  const m = /(\d+)\s*(runde|minute|stunde)/.exec(d);
  if (!m) return null;
  const n = +m[1];
  return m[2] === 'runde' ? n : m[2] === 'minute' ? n * 10 : n * 600;
}
const effList = () => effPruneChildren((S.combat && S.combat.active && S.combat.effects) || []);
const remList = () => (S.combat && S.combat.active && S.combat.rem) || [];
function partName(key) {
  if (!key) return '';
  const o = order().find((x) => x.key === key);
  if (o) return o.name;
  if (key.startsWith('p:') && S.table[key.slice(2)]) return S.table[key.slice(2)].char;
  return '?';
}
function effUnique(list) {
  let id = effUid(),
    i = 0,
    base = id;
  while (list.some((x) => x.id === id)) id = base + '_' + ++i;
  return id;
}
function effPruneChildren(effects) {
  const roots = new Set(effects.filter((x) => !x.parent).map((x) => x.id));
  return effects.filter((x) => !x.parent || roots.has(x.parent));
}
// saveCombat übernimmt den lokalen Zustand synchron vor dem Netzwerk-Await.
// Diese Rückgabe bestätigt nur die lokale Übernahme, keine Remote-Quittung.
function effSave(patch, cause = null) {
  const c = S.combat;
  if (!c?.active) return false;
  if (Array.isArray(patch.effects)) {
    patch.effects = effPruneChildren(patch.effects);
    const ids = new Set(patch.effects.map((x) => x.id));
    patch.rem = (patch.rem || c.rem || []).filter((r) => ids.has(r.eff));
  }
  try {
    const next = hpPrepareEffects(c, Object.assign({}, c, patch, { t: Date.now() }), cause);
    saveCombat(next);
    const accepted = S.combat;
    return !!(
      accepted?.active &&
      accepted.id === c.id &&
      accepted !== c &&
      accepted.w === UID &&
      (+accepted.rev || 0) > (+c.rev || 0)
    );
  } catch (e) {
    hpWarn(e);
    return false;
  }
}

/* Befall: eine Markierung pro Verursacher und Ziel. Nur bekannte feindliche NSC werden am Tisch automatisch verfolgt. */
const hxBlightDie = (e) => (/^hxblight-w(4|6|8|10)$/.test(e?.spell || '') ? Number(e.spell.slice(10)) : 0);
/* PO 26.12.: ab Stufe 11 (W8) zwei Seuchenwürfel zu Beginn der Züge des Ziels */
const hxBlightN = (die) => (die >= 8 ? 2 : 1);
const hxBlightLimit = (l) => (l >= 17 ? 5 : l >= 11 ? 4 : l >= 5 ? 3 : 2);
function hxBlightTarget(key, c = S.combat) {
  const n = (c?.npcs || []).find((x) => 'n:' + x.id === key && !x.reserve && !x.ally);
  return n && Number.isFinite(n.hp) && n.hp > 0 ? n : null;
}
/* Audit 27.12.: Trägt das gewählte Ziel keinen eigenen Befall, nimmt die App den einzigen befallenen Gegner oder sagt, was fehlt */
function hxBlightAim() {
  if (!onlineFight() || (S.tgt && hxBlightOwn(S.tgt).length)) return null;
  const k = [...new Set(hxBlightOwn().map((e) => e.tgt))];
  if (!k.length) return 'Kein Gegner trägt deinen Befall.';
  if (k.length > 1) return 'Wähle oben einen Gegner, der deinen Befall trägt.';
  S.tgt = k[0];
  return null;
}
function hxBlightOwn(key) {
  return effList().filter(
    (e) => hxBlightDie(e) && e.src === 'p:' + UID && e.left > 0 && hxBlightTarget(e.tgt) && (!key || e.tgt === key)
  );
}
function hxBlightWinner(effects, key, turn) {
  return effects
    .filter((e) => e.tgt === key && hxBlightDie(e) && e.left > 0 && (!turn || e.hxSkipTurn !== turn))
    .sort((a, b) => hxBlightDie(b) - hxBlightDie(a) || String(a.id).localeCompare(String(b.id)))[0];
}
function hxBlightMark(ch, c, key, mode = '', cause = null) {
  if (
    !onlineFight() ||
    !UID ||
    ch !== cur() ||
    !c.lv('hxblight') ||
    !hxBlightTarget(key) ||
    !order().some((x) => x.key === 'p:' + UID)
  )
    return false;
  const own = hxBlightOwn(),
    existing = own.find((e) => e.tgt === key),
    limit = hxBlightLimit(c.lv('hxblight'));
  let remove = null;
  if (!existing && own.length >= limit) {
    remove = own.slice().sort((a, b) => (a.t || 0) - (b.t || 0) || String(a.id).localeCompare(String(b.id)))[0];
    if (!window.confirm('Befall-Limit erreicht. Ältesten eigenen Befall auf ' + partName(remove.tgt) + ' beenden?'))
      return false;
  }
  let eid = existing?.id || effUid();
  if (!existing) {
    let i = 0,
      base = eid;
    while ((S.combat.effects || []).some((x) => x.id === eid)) eid = base + '_' + ++i;
  }
  const die = HX_DIE(c.lv('hxblight')),
    e = {
      id: eid,
      name: 'Befall (W' + die + ')',
      src: 'p:' + UID,
      tgt: key,
      left: c.lv('hxblight') >= 20 || mode === 'sticky' ? 3 : 2,
      at: 'start',
      spell: 'hxblight-w' + die,
      t: Date.now(),
      ...(existing?.hxPaidTurn ? { hxPaidTurn: existing.hxPaidTurn } : {}),
      ...(existing?.hxSkip ? { hxSkip: true } : {}),
      ...(existing?.hxSkipTurn ? { hxSkipTurn: existing.hxSkipTurn } : {})
    };
  const combat = S.combat;
  return (
    effSave(
      {
        effects: (combat.effects || []).filter((x) => x.id !== existing?.id && x.id !== remove?.id).concat(e),
        log: clog(combat, ch.name + ' belegt ' + partName(key) + ' mit Befall')
      },
      cause
    ) !== false
  );
}
function hxFastInit(ch, c) {
  if (c.lv('hxblight') < 15) return;
  const id = onlineFight() ? S.combat.id : 'local';
  if (ch.play.hxFast?.id === id) return;
  if (onlineFight()) {
    ch.play.hxFast = { id, ready: !hxBlightOwn().length };
    commitChar(ch, false);
    return;
  }
  /* Ohne Online-Kampf weiss nur die SL, ob schon etwas befallen ist; der Initiativewurf ist dann schon gemacht (Ja/Nein mit Fortsetzung) */
  ch.play.hxFast = { id, ready: false };
  commitChar(ch, false);
  ynLater('SL: Keine Kreatur ist von dir befallen? Schneller Befall aktivieren.', (ok) => {
    if (ch.play.hxFast?.id !== id) return;
    ch.play.hxFast.ready = !!ok;
    commitChar(ch, false);
  });
}
function hxFastOK(ch, c, a, d) {
  return !!(
    c.lv('hxblight') >= 15 &&
    a?.idx !== undefined &&
    !a.ws &&
    !d.cleave &&
    !d.fumble &&
    inFight(ch) &&
    ch.play.hxFast?.ready === true &&
    ch.play.hxFast.id === (onlineFight() ? S.combat.id : 'local')
  );
}
function hxFastFinish(ch, key, ref, mode) {
  if (
    !mode ||
    ch !== cur() ||
    turnSt(ch) !== ref.turnRef ||
    turnKeyNow(ch) !== ref.turnKey ||
    ref.combatId !== (S.combat?.active ? S.combat.id : null)
  )
    return false;
  const c = derive(ch, S.hb);
  if (!onlineFight()) {
    tLog('Schneller Befall', 'Übertragung ohne Bonusaktion; SL verwaltet Ziel und Reichweite.');
    if (mode === 'burst')
      tRoll(
        (c.lv('hxblight') >= 20 ? '2' : '1') +
          'W' +
          HX_DIE(c.lv('hxblight')) +
          (c.subOf('hxblight') === 'decay' ? '+' + Math.max(1, c.mod.con) : ''),
        'Schneller Befall: nekrotischer Schaden'
      );
    return true;
  }
  if (!key || !hxBlightOwn(key).length) return false;
  if (mode === 'spread') {
    return hxBlightSpreadAsk(ch, c, key, true);
  }
  return hxBlightBurst(ch, c, key);
}
function hxBlightBurst(ch, c, key = S.tgt) {
  const l = c.lv('hxblight'),
    result = rollExpr(
      (l >= 20 ? '2' : '1') +
        'W' +
        HX_DIE(l) +
        (l >= 3 && c.subOf('hxblight') === 'decay' ? '+' + Math.max(1, c.mod.con) : '')
    );
  if (result.invalid) return false;
  pushLog({
    label: 'Übertragung: sofortiger Schaden',
    groups: result.groups,
    total: result.total,
    detail: result.detail + ' · nekrotisch',
    cid: ch.id
  });
  if (onlineFight() && key && hxBlightOwn(key).length && result.total > 0)
    applyPrompt(key, result.total, 'Übertragung', '', null, null, 'Nekrotisch');
  return true;
}
function hxBlightModes(ch, c, a, d) {
  const l = c.lv('hxblight'),
    sub = c.subOf('hxblight'),
    old = !onlineFight() || !!(d.tgt && hxBlightOwn(d.tgt).length);
  if (
    !l ||
    !a ||
    a.idx === undefined ||
    a.ws ||
    d.cleave ||
    offTurn() ||
    d.fumble ||
    !old ||
    (onlineFight() && !hxBlightTarget(d.tgt))
  )
    return [];
  const out = [];
  const avail = (k) => {
    const r = c.res.find((x) => x.k === k),
      u = r ? validResUsed(ch.play, k, r.max) : null;
    return u !== null && u < r.max;
  };
  if (hxBlightHitOK(ch, c, a, d)) {
    if (sub === 'decay' && l >= 6 && l < 20 && avail('hxb_sticky'))
      out.push(['sticky', 'Zäher Befall: 3 Züge (1 Anwendung)']);
    if (sub === 'defile' && l >= 3) {
      out.push(['weak_move', 'Schwache Glieder: −4,5 m']);
      if (l >= 6 && l < 18) out.push(['weak_react', 'Fieberwahn: keine Reaktionen']);
      if (l >= 18) out[out.length - 1] = ['weak_both', 'Siechtum: −4,5 m und keine Reaktionen'];
    }
  }
  if (sub === 'decay' && l >= 10 && !onceUsed(ch, 'hxb_decay'))
    out.push([
      'decay',
      'Aufbrechendes Geschwür: ' + (l >= 18 ? 3 : 2) + 'W' + HX_DIE(l) + ' nekrotisch, Befall bricht auf'
    ]);
  if (sub === 'defile' && l >= 14 && avail('hxb_heal')) out.push(['heal', 'Offene Wunden: Heilung halbiert']);
  return out;
}
function hxBlightHtml(ch, c, a, d) {
  const base = hxBlightHitOK(ch, c, a, d)
    ? '<label class="chk hx-blight-choice"><input type="checkbox" id="hxBlightHit"' +
      (d.hxBlight ? ' checked' : '') +
      '> Befall anwenden / erneuern (SL)</label>'
    : '';
  const modes = hxBlightModes(ch, c, a, d);
  /* Audit 27.12.: Schwache Glieder und Siechtum kosten nichts und sind am Tisch vorgewählt */
  if (d.hxBlightMode === undefined && slAtTable())
    d.hxBlightMode = modes.find(([k]) => k === 'weak_both' || k === 'weak_move')?.[0];
  const fast =
    hxFastOK(ch, c, a, d) && hxBlightHitOK(ch, c, a, d)
      ? '<label class="hx-blight-choice">Schneller Befall (erster Treffer im Kampf)<select id="hxFastMode"><option value="">Nicht einsetzen</option><option value="spread"' +
        (d.hxFastMode === 'spread' ? ' selected' : '') +
        '>Befall und freie Übertragung</option><option value="burst"' +
        (d.hxFastMode === 'burst' ? ' selected' : '') +
        '>Befall und sofortiger Schaden</option></select></label>'
      : '';
  return (
    base +
    fast +
    (modes.length
      ? '<label class="hx-blight-choice">Befall-Folgefähigkeit (bereits befallenes Ziel)<select id="hxBlightMode"><option value="">Keine</option>' +
        modes
          .map(
            ([k, n]) =>
              '<option value="' + k + '"' + (d.hxBlightMode === k ? ' selected' : '') + '>' + esc(n) + '</option>'
          )
          .join('') +
        '</select></label>'
      : '')
  );
}
function hxBlightFollow(ch, key, ref, mode, normal) {
  if (
    ch !== cur() ||
    turnSt(ch) !== ref.turnRef ||
    turnKeyNow(ch) !== ref.turnKey ||
    ref.combatId !== (S.combat?.active ? S.combat.id : null)
  )
    return false;
  const c = derive(ch, S.hb),
    l = c.lv('hxblight'),
    online = onlineFight();
  if (online && !hxBlightTarget(key)) return false;
  const old = online ? hxBlightOwn(key)[0] : null;
  if (mode && (!hxBlightModes(ch, c, ref.a || c.attacks[ref.i], ref).some((x) => x[0] === mode) || (online && !old)))
    return false;
  if (mode === 'decay') {
    if (onceUsed(ch, 'hxb_decay')) return false;
    onceMark(ch, 'hxb_decay');
    if (online) effSave({ effects: effList().filter((x) => x.id !== old.id) });
    const result = rollExpr((l >= 18 ? '3' : '2') + 'W' + HX_DIE(l));
    if (!result.invalid) {
      pushLog({
        label: 'Aufbrechendes Geschwür',
        groups: result.groups,
        total: result.total,
        detail: result.detail + ' · nekrotisch (kein kritischer Zusatzwurf)',
        cid: ch.id
      });
      if (online && result.total > 0)
        applyPrompt(key, result.total, 'Aufbrechendes Geschwür', '', null, null, 'Nekrotisch');
    }
    tLog('Aufbrechendes Geschwür', 'Der Befall bricht auf' + (normal ? ' und setzt sich neu fest.' : '.'));
    commitChar(ch, false);
    return normal ? hxBlightHit(ch, key, ref) : true;
  }
  if (mode === 'sticky' || mode.startsWith('weak_')) {
    if (onceUsed(ch, 'hx_blight_hit')) return false;
    if (mode === 'sticky') {
      const r = c.res.find((x) => x.k === 'hxb_sticky'),
        u = r ? validResUsed(ch.play, r.k, r.max) : null;
      if (u === null || u >= r.max) return false;
      if (online && !hxBlightMark(ch, c, key, 'sticky')) return false;
      ch.play.res[r.k] = u + 1;
      tLog('Zäher Befall', 'Befall für drei eigene Zugbeginne erneuert.');
    } else {
      if (online && !hxBlightMark(ch, c, key)) return false;
      const name =
        mode === 'weak_move'
          ? 'Bewegungsrate −4,5 m'
          : mode === 'weak_react'
            ? 'Keine Reaktionen'
            : 'Bewegungsrate −4,5 m; keine Reaktionen';
      if (online) {
        const e = hxBlightOwn(key)[0];
        effSave({ effects: effList().map((x) => (x.id === e.id ? { ...x, hxSkip: false } : x)) });
        hxBlightStatus(key, 'hxb-weak', name);
      }
      tLog('Schwache Glieder', name + ' bis zum nächsten eigenen Zug.');
    }
    onceMark(ch, 'hx_blight_hit');
    commitChar(ch, false);
    return true;
  }
  if (mode === 'heal') {
    const r = c.res.find((x) => x.k === 'hxb_heal'),
      u = r ? validResUsed(ch.play, r.k, r.max) : null;
    if (u === null || u >= r.max) return false;
    ch.play.res[r.k] = u + 1;
    if (online) {
      hxBlightStatus(key, 'hxb-heal', 'Heilung halbiert');
    }
    tLog('Offene Wunden', 'Heilung halbiert (abgerundet) bis zum nächsten eigenen Zug.');
    commitChar(ch, false);
  }
  if (normal) return hxBlightHit(ch, key, ref);
  return !!mode;
}
function hxBlightStatus(key, spell, name) {
  const all = effList(),
    old = all.find((e) => e.src === 'p:' + UID && e.tgt === key && e.spell === spell);
  let id = old?.id || effUid(),
    i = 0,
    base = id;
  if (!old) while (all.some((e) => e.id === id)) id = base + '_' + ++i;
  effSave({
    effects: all
      .filter((e) => e.id !== old?.id)
      .concat({ id, name, src: 'p:' + UID, tgt: key, left: 1, at: 'start', spell, t: Date.now() })
  });
}
function hxBlightHealFactor(key) {
  return effList().some((e) => e.tgt === key && e.spell === 'hxb-heal' && e.left > 0) ? 0.5 : 1;
}
function hxBlightPrune(c, npcs) {
  return (c.effects || []).filter(
    (e) => !(hxBlightDie(e) || String(e.spell || '').startsWith('hxb-')) || hxBlightTarget(e.tgt, { ...c, npcs })
  );
}
function hxBlightDeath(ch, key, old) {
  if (
    !onlineFight() ||
    !UID ||
    !ch ||
    ch !== cur() ||
    offTurn() ||
    onceUsed(ch, 'hxb_death') ||
    !old.some((e) => hxBlightDie(e) && e.src === 'p:' + UID && e.tgt === key && e.left > 0)
  )
    return false;
  const c = derive(ch, S.hb);
  if (c.lv('hxblight') < 3 || c.subOf('hxblight') !== 'spread') return false;
  const choices = order().filter((x) => x.key !== key && hxBlightTarget(x.key));
  if (!choices.length) return false;
  /* Zielknöpfe statt Nummern; läuft gerade ein Fenster, wartet die Frage kurz */
  const ask = (n) => {
    if (ch !== cur() || offTurn() || onceUsed(ch, 'hxb_death')) return;
    if ((promptOpen() || outgoingResolutionOpen()) && n < 40) return void setTimeout(() => ask(n + 1), 500);
    dmgTgtAsk(
      'Der Schwarm zieht weiter: Der Befall springt auf einen Feind in 3 m',
      (k) => k && hxBlightDeathGo(ch, key, old, k)
    );
  };
  ask(0);
  return true;
}
function hxBlightDeathGo(ch, key, old, to) {
  const c = derive(ch, S.hb),
    target = order().find((x) => x.key === to && x.key !== key && hxBlightTarget(x.key));
  if (!target || offTurn() || onceUsed(ch, 'hxb_death')) return false;
  const mark = old.find((e) => hxBlightDie(e) && e.src === 'p:' + UID && e.tgt === key && e.left > 0),
    /* Buchung, die das Ziel gefällt hat – auch wenn die SL sie eingetragen hat */
    tail = mark ? ':' + key.slice(2) + ':' + mark.id : '',
    hit = tail && (S.combat?.hpDeathKeys || []).filter((x) => String(x).endsWith(tail)).pop(),
    cause = hit
      ? { op: hit.slice(0, -tail.length), target: key.slice(2), mark: mark.id, actor: UID, turn: turnKeyNow(ch) }
      : null;
  if (!cause || (S.combat.hpDeathKeys || []).includes(cause.op + ':' + cause.target + ':' + cause.mark) === false)
    return false;
  if (!hxBlightMark(ch, c, target.key, '', cause)) return false;
  onceMap(ch).hxb_death = { fight: S.combat.id, turn: turnKeyNow(ch) };
  tLog('Der Schwarm zieht weiter', 'Befall ohne Aktion auf ' + target.name + ' übertragen.');
  commitChar(ch, false);
  return true;
}
function hxBlightHitOK(ch, c, a, d) {
  return !!(
    c.lv('hxblight') &&
    a.idx !== undefined &&
    !a.ws &&
    !d.cleave &&
    !offTurn() &&
    !d.fumble &&
    !onceUsed(ch, 'hx_blight_hit') &&
    /* ohne gewähltes Ziel fragt die App nach dem Schaden danach, der Befall geht dann mit */
    (!onlineFight() || !d.tgt || hxBlightTarget(d.tgt))
  );
}
function hxBlightHit(ch, key, ref) {
  if (
    ch !== cur() ||
    turnSt(ch) !== ref.turnRef ||
    turnKeyNow(ch) !== ref.turnKey ||
    ref.combatId !== (S.combat?.active ? S.combat.id : null) ||
    onceUsed(ch, 'hx_blight_hit')
  )
    return false;
  const c = derive(ch, S.hb);
  if (!c.lv('hxblight')) return false;
  if (onlineFight()) {
    if (!hxBlightMark(ch, c, key)) return false;
  } else {
    tLog(
      'Befall',
      'Ziel befallen / erneuert: ' +
        (c.lv('hxblight') >= 20 ? 3 : 2) +
        ' eigene Züge, ' +
        hxBlightN(HX_DIE(c.lv('hxblight'))) +
        'W' +
        HX_DIE(c.lv('hxblight')) +
        ' nekrotisch zu Zielzugbeginn; SL verfolgt Ziel und Limit.'
    );
  }
  onceMark(ch, 'hx_blight_hit');
  commitChar(ch, false);
  return true;
}
/* Audit 27.12. (k2): Die Ziele standen als Nummernliste in window.prompt; die PC-Fassung kennt das nicht, und ein Vertipper
   blieb ohne Meldung. Jetzt Fenster zum Ankreuzen wie bei Flächenzaubern. «free»: Schneller Befall, ohne Bonusaktion. */
function hxBlightSpreadCan(l) {
  return l >= 9;
}
function hxBlightSpreadAsk(ch, c, sourceKey = S.tgt, free = false) {
  if (!onlineFight() || outgoingResolutionOpen()) return false;
  const source = sourceKey && hxBlightOwn(sourceKey)[0];
  if (!source) return false;
  const foes = order().filter((x) => x.key !== source.tgt && hxBlightTarget(x.key));
  if (!foes.length) {
    bannerToast('Übertragung', 'Es gibt keinen weiteren lebenden Gegner.');
    return false;
  }
  const l = c.lv('hxblight'),
    max = hxBlightSpreadMax(ch, c),
    m = l >= 6 && c.subOf('hxblight') === 'spread' ? '6' : l >= 9 ? '4,5' : '3',
    o = (S.hxSpreadPend = { ...resolutionRef(ch), free, source: source.tgt, keys: foes.map((x) => x.key) });
  orbPrompt(
    '<div class="pr resolution-card sv-area"><b>Übertragung von ' +
      esc(partName(source.tgt)) +
      '</b><p>Wer steht höchstens ' +
      m +
      ' m daneben? ' +
      (max > 1 ? (l >= 20 ? 'Höchstens zwei Ziele.' : 'Ein Ziel, ein zweites kostet eine Anwendung.') : 'Ein Ziel.') +
      '</p><div class="sv-area-list">' +
      foes.map((x, i) => areaPick('hxSpr' + i, x, foes.length === 1)).join('') +
      '</div>' +
      (hxBlightSpreadCan(l)
        ? '<label class="chk"><input type="checkbox" id="hxSprMove"> Befall versetzen: ' +
          esc(partName(source.tgt)) +
          ' verliert ihn</label>'
        : '') +
      '<div class="chips end"><button class="btn ghost" data-act="hxSpreadGo" data-arg="x">Abbrechen</button><button class="btn" data-act="hxSpreadGo" data-arg="ok">Übertragen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'hxSpreadGo');
  return true;
}
function hxBlightSpreadMax(ch, c) {
  const r = c.res.find((x) => x.k === 'hxb_spread'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  return c.lv('hxblight') >= 20 || (u !== null && u < r.max) ? 2 : 1;
}
function hxBlightSpreadPlan(ch, c, sourceKey, keys, move) {
  const source = sourceKey && hxBlightOwn(sourceKey)[0],
    l = c.lv('hxblight');
  if (
    !source ||
    !keys.length ||
    keys.length > hxBlightSpreadMax(ch, c) ||
    new Set(keys).size !== keys.length ||
    keys.some((k) => k === source.tgt || !hxBlightTarget(k)) ||
    (move && (!hxBlightSpreadCan(l) || keys.length !== 1))
  )
    return null;
  const own = hxBlightOwn().filter((e) => !move || e.id !== source.id),
    limit = hxBlightLimit(l),
    newCount = keys.filter((k) => !own.some((e) => e.tgt === k)).length,
    overflow = Math.max(0, own.length + newCount - limit),
    drop = own
      .filter((e) => !keys.includes(e.tgt))
      .sort((a, b) => (a.t || 0) - (b.t || 0) || String(a.id).localeCompare(String(b.id)))
      .slice(0, overflow);
  if (
    drop.length !== overflow ||
    (overflow && !window.confirm('Befall-Limit: ' + drop.map((e) => partName(e.tgt)).join(', ') + ' beenden?'))
  )
    return null;
  return {
    source: source.tgt,
    keys,
    drop: drop.map((e) => e.id).concat(move ? [source.id] : []),
    extra: keys.length === 2 && l < 20
  };
}
function hxBlightSpreadRun(ch, c, plan) {
  const combat = S.combat,
    die = HX_DIE(c.lv('hxblight'));
  /* PO 27.12.: Übertragen gibt nur die Restdauer weiter, sonst hielte Hin- und Herübertragen den Befall endlos */
  const rest = +hxBlightOwn(plan.source)[0]?.left || 1;
  let effects = (combat.effects || []).filter((e) => !plan.drop.includes(e.id));
  for (const key of plan.keys) {
    const old = effects.find((e) => hxBlightDie(e) && e.src === 'p:' + UID && e.tgt === key);
    let id = old?.id || effUid(),
      i = 0,
      base = id;
    if (!old) while (effects.some((e) => e.id === id)) id = base + '_' + ++i;
    effects = effects.filter((e) => e.id !== id);
    effects.push({
      id,
      name: 'Befall (W' + die + ')',
      src: 'p:' + UID,
      tgt: key,
      left: Math.max(rest, +old?.left || 0),
      at: 'start',
      spell: 'hxblight-w' + die,
      t: Date.now(),
      ...(old?.hxSkip ? { hxSkip: true } : {}),
      ...(old?.hxSkipTurn ? { hxSkipTurn: old.hxSkipTurn } : {}),
      ...(old?.hxPaidTurn ? { hxPaidTurn: old.hxPaidTurn } : {})
    });
  }
  if (plan.extra) ch.play.res.hxb_spread = (+ch.play.res.hxb_spread || 0) + 1;
  effSave({ effects, log: clog(combat, ch.name + ' überträgt Befall auf ' + plan.keys.map(partName).join(', ')) });
  tLog('Übertragung', 'Befall auf ' + plan.keys.map(partName).join(', ') + ' übertragen; kein sofortiger Schaden.');
}
function hxBlightTickOK() {
  if (!onlineFight()) return true;
  const c = S.combat,
    e = hxBlightWinner(c.effects || [], c.turn, turnKeyNow(cur()));
  return !!(
    e &&
    e.src === 'p:' + UID &&
    hxBlightTarget(c.turn) &&
    !(c.effects || []).some((x) => hxBlightDie(x) && x.tgt === c.turn && x.hxPaidTurn === turnKeyNow(cur()))
  );
}
function hxBlightTick(ch, c) {
  if (!onlineFight())
    return tRoll(
      hxBlightN(HX_DIE(c.lv('hxblight'))) + 'W' + HX_DIE(c.lv('hxblight')),
      'Befall: periodischer nekrotischer Schaden, Ziel und Dauer durch SL'
    );
  if (!hxBlightTickOK()) return false;
  const combat = S.combat,
    e = hxBlightWinner(combat.effects || [], combat.turn, turnKeyNow(ch));
  effSave({
    effects: combat.effects.map((x) => (hxBlightDie(x) && x.tgt === e.tgt ? { ...x, hxPaidTurn: turnKeyNow(ch) } : x))
  });
  const ok = tRoll(
      hxBlightN(hxBlightDie(e)) + 'W' + hxBlightDie(e),
      'Befall: ' + partName(e.tgt) + ' – nekrotischer Schaden (SL wendet an)'
    ),
    n = Number(S.log[0]?.total);
  /* F1: Der Schaden stand nur im Verlauf – jetzt geht er wie jeder andere an die SL */
  if (ok !== false && Number.isSafeInteger(n) && n > 0) applyPrompt(e.tgt, n, 'Befall', '', null, null, 'Nekrotisch');
  return ok;
}
/* Beim Zugwechsel (nur der Auslösende schreibt): Runden herunterzählen, Ablauf, fällige Rettungswürfe */
function effTick(c, oldKey, newKey, round = c.round || 1) {
  const effects = [];
  const rem = (c.rem || []).slice();
  const log = [];
  for (const e of c.effects || []) {
    const x = Object.assign({}, e);
    if ((hxBlightDie(x) || String(x.spell || '').startsWith('hxb-')) && !hxBlightTarget(x.tgt, c)) {
      log.push(x.name + ' endet (Ziel nicht mehr aktiv)');
      continue;
    }
    const owner = x.tick === 'tgt' ? x.tgt : x.src || x.tgt;
    const tracked = hpTrackedEffect(x),
      advanced = tracked ? hpEffectAdvance(x, oldKey, newKey, round) : null;
    if (tracked) {
      if (!advanced) {
        log.push(x.name + (x.tgt ? ' auf ' + partName(x.tgt) : '') + ' endet');
        continue;
      }
      for (const k of Object.keys(x)) if (!(k in advanced)) delete x[k];
      Object.assign(x, advanced);
    } else if (
      x.left != null &&
      owner &&
      ((x.at === 'end' && owner === oldKey) || (x.at !== 'end' && owner === newKey))
    )
      x.left--;
    if (x.left != null && x.left <= 0) {
      log.push(x.name + (x.tgt ? ' auf ' + partName(x.tgt) : '') + ' endet');
      continue;
    }
    if (
      x.save &&
      x.save.ab &&
      x.tgt &&
      !rem.some((r) => r.eff === x.id && r.tgt === x.tgt) &&
      ((x.save.when !== 'start' && x.tgt === oldKey) || (x.save.when === 'start' && x.tgt === newKey))
    )
      rem.push({ id: effUid(), eff: x.id, tgt: x.tgt, ab: x.save.ab, dc: +x.save.dc || 10, name: x.name });
    effects.push(x);
  }
  const key = round + ':' + newKey;
  let skipped = effects.some(
    (x) =>
      hxBlightDie(x) &&
      x.tgt === newKey &&
      x.hxSkipTurn === key &&
      (c.effects || []).some((e) => e.id === x.id && e.hxSkip)
  );
  for (const x of effects)
    if (hxBlightDie(x) && x.tgt === newKey && x.hxSkip) {
      delete x.hxSkip;
      x.hxSkipTurn = key;
      skipped = true;
    }
  const blight = hxBlightWinner(effects, newKey, key);
  if (blight)
    log.push(
      'Befall: ' +
        partName(newKey) +
        ' – ' +
        hxBlightN(hxBlightDie(blight)) +
        'W' +
        hxBlightDie(blight) +
        ' nekrotisch fällig (höchster Seuchenwürfel; SL bestätigt).'
    );
  else if (skipped) log.push('Befall: ' + partName(newKey) + ' – periodischer Schaden ausgesetzt.');
  const kept = effPruneChildren(effects);
  return { effects: kept, rem: rem.filter((r) => kept.some((e) => e.id === r.eff)), log };
}

/* Neuer Effekt, z. B. automatisch beim Wirken eines Zaubers mit Dauer */
function effAddFromSpell(ch, s) {
  const c = S.combat;
  if (!S.camp || !c || !c.active) return;
  const r = durRounds(s.dur);
  if (!r || r > 100) return;
  const me = 'p:' + UID;
  const sv = /(STÄ|GES|KON|INT|WEI|CHA)-Rettungswurf/.exec(s.text);
  const abK = sv ? { STÄ: 'str', GES: 'dex', KON: 'con', INT: 'int', WEI: 'wis', CHA: 'cha' }[sv[1]] : '';
  const d = derive(ch, S.hb);
  const ctx = spellCtx(d, s.id);
  const e = {
    id: effUnique(c.effects || []),
    name: s.name,
    src: me,
    tgt: '',
    left: r,
    at: 'start',
    conc: !!s.conc,
    spell: s.id,
    save:
      abK &&
      (['hold-person', 'hold-monster', 'slow', 'confusion', 'blindness-deafness', 'sleep'].includes(s.id) ||
        /Wiederholung|am Ende jedes/.test(s.text))
        ? { ab: abK, dc: ctx.dc, when: 'end' }
        : null,
    t: Date.now()
  };
  if (s.conc) ch.play.concEff = e.id;
  effSave({
    effects: (c.effects || []).concat([e]),
    log: clog(c, ch.name + ' wirkt ' + s.name + ' (' + r + ' Runden)')
  });
}
/* Initiative (gewürfelt oder eingetragen): neue Reaktion und die Auffrischungen eigener Klassen, einmal je Kampf */
function hxInitRes(ch, c) {
  const id = onlineFight() ? S.combat.id : '';
  if (id) {
    if (ch.play.initF === id) return;
    ch.play.initF = id;
    turnSt(ch).r = 0; /* die Reaktion aus dem letzten Kampf ist wieder frei */
  }
  const P = ch.play,
    back = (k, name) => {
      const r = c.res.find((x) => x.k === k),
        u = r ? validResUsed(P, k, r.max) : null;
      if (!r || u === null || r.max - u >= 2) return;
      P.res[k] = Math.max(0, u - 2);
      tLog(name, 'Beim Initiativewurf: ' + r.n + ' aufgefrischt (' + (r.max - P.res[k]) + ' von ' + r.max + ').');
    };
  const g = c.res.find((x) => x.k === 'genius');
  if (g && validResUsed(P, 'genius', g.max) === 0 && (+P.res?.cells || 0) >= 5) {
    P.res.genius = 1;
    P.res.cells = 0;
    tLog('Genie', 'Beim Initiativewurf: alle Energiezellen zurück.');
  } else if (c.lv('ma') >= 11) back('cells', 'Notreserve');
  if (c.lv('bw') >= 20) back('blood', 'Herr des roten Fadens');
}
/* Dauer einer Klassenfähigkeit – keine Zauberplätze oder Zauber-SG-Abhängigkeit. */
function hxConcTable(ch, key, title, target) {
  if (!UID || !onlineFight() || ch !== cur()) return;
  const c = S.combat,
    me = 'p:' + UID;
  if (!order().some((x) => x.key === me)) return;
  const e = {
    id: effUid(),
    name: title,
    src: me,
    tgt: order().some((x) => x.key === target) ? target : '',
    left: 10,
    at: 'start',
    tick: 'src',
    conc: true,
    spell: key,
    t: Date.now()
  };
  ch.play.concEff = e.id;
  effSave({ effects: (c.effects || []).concat(e), log: clog(c, ch.name + ' nutzt ' + title + ' (10 Runden)') });
}
/* Konzentration endet → zugehörige Effekte entfernen */
function effConcEnd(spellId, effectId) {
  if (!S.camp || !UID || !S.combat?.active) return;
  const camp = S.camp,
    combatId = S.combat.id,
    me = 'p:' + UID;
  /* Snapshot identities, never the entire old combat state. Newly cast spells have new IDs. */
  const ids = new Set(
    effList()
      .filter((e) => e.src === me && e.conc && (effectId ? e.id === effectId : !spellId || e.spell === spellId))
      .map((e) => e.id)
  );
  if (!ids.size) return;
  setTimeout(() => {
    const c = S.combat;
    if (S.camp !== camp || !c?.active || c.id !== combatId) return;
    const keep = (c.effects || []).filter((e) => !ids.has(e.id));
    if (keep.length === (c.effects || []).length) return;
    /* NT-10: gemerkt, damit ↶ die vorherige Konzentration samt Folgewirkungen zurückholen kann */
    const gone = (c.effects || []).filter((e) => ids.has(e.id) || ids.has(e.parent));
    effRemember(c, gone);
    effSave({ effects: keep, rem: (c.rem || []).filter((r) => !ids.has(r.eff)) });
  }, 0);
}
function effRemember(c, effects) {
  S.effGone = [{ fight: c.id, round: c.round || 1, effects }].concat(S.effGone || []).slice(0, 10);
}
/* NT-10 (Nutzertest 24.12.): ↶ nach einem Konzentrationswechsel liess den neuen Zauber am Tisch stehen, und die alte
   Konzentration endete als «Dauer abgelaufen», weil ihr Eintrag schon gelöscht war. was = Eintrag vor dem ↶. */
function effConcUndo(ch, was) {
  const c = S.combat,
    now = ch.play.conc ? ch.play.concEff : null,
    me = 'p:' + UID;
  if (!S.camp || !UID || !c?.active || (was || null) === (now || null)) return;
  const list = c.effects || [];
  const mine = (e) => !!was && e.src === me && (e.id === was || e.parent === was);
  let effects = list.filter((e) => !mine(e));
  const g =
    now && !effects.some((e) => e.id === now)
      ? (S.effGone || []).find((x) => x.fight === c.id && x.effects.some((e) => e.id === now))
      : null;
  if (effects.length !== list.length) effRemember(c, list.filter(mine)); /* für ↷ */
  if (g) {
    const past = Math.max(0, (c.round || 1) - g.round);
    effects = effects.concat(g.effects.map((e) => ({ ...e, left: e.left - past })).filter((e) => e.left > 0));
  }
  if (g || effects.length !== list.length) effSave({ effects });
}
const condKeys = (a) =>
  Array.isArray(a) ? [...new Set(a.filter((k) => typeof k === 'string' && ownKey(COND, k)))] : [];
function condExpanded(a) {
  const out = new Set(condKeys(a));
  for (const k of out) for (const x of COND[k].adds || []) if (ownKey(COND, x)) out.add(x);
  return [...out];
}
/* Lazy migration: old saves did not distinguish explicit from implied conditions. Preserve
   independent roots, infer derived conditions from their parent, and keep prone as a lasting condition. */
function condEnsure(P) {
  if (Array.isArray(P.condManual)) return;
  const auto = new Set(Array.isArray(P.effOwn) ? condKeys(P.effOwn) : condExpanded(P.effCond)),
    old = condKeys(P.cond).filter((k) => !auto.has(k));
  const implied = new Set(old.flatMap((k) => COND[k].adds || []));
  P.condManual = old.filter((k) => !implied.has(k) || k === 'prone');
  if (P.hp != null && P.hp <= 0 && old.includes('unconscious')) {
    P.condDown = true;
    P.condManual = P.condManual.filter((k) => k !== 'unconscious');
  }
}
function condRebuild(P) {
  condEnsure(P);
  const manual = condKeys(P.condManual),
    eff = condKeys(P.effCond);
  P.cond = condExpanded(manual.concat(eff, P.condDown ? ['unconscious'] : []));
  const independent = new Set(condExpanded(manual.concat(P.condDown ? ['unconscious'] : [])));
  P.effOwn = condExpanded(eff).filter((k) => !independent.has(k));
  return P.cond;
}
function condIncap(ch) {
  const P = ch.play;
  if (!P.cond.includes('incapacitated')) return;
  delete P.hxForms;
  delete P.hxThread;
  fxSet(P, 'hxSwarmView', false);
  fxSet(P, 'hxSwarmCloud', false);
  if (P.conc) {
    pushLog({
      cid: ch.id,
      label: 'Konzentration endet',
      total: '✗',
      detail: P.conc.name + ' endet, weil du kampfunfähig bist.'
    });
    endConc(P);
  }
  if (P.raging && (derive(ch, S.hb).lv('bar') < 15 || P.cond.includes('unconscious')))
    rageEnd(P, P.cond.includes('unconscious') ? 'bewusstlos' : 'kampfunfähig');
  if (P.ws) wsEnd(ch, 'kampfunfähig');
}
function condAddManual(ch, conds) {
  const P = ch.play;
  condEnsure(P);
  P.condManual = condKeys(P.condManual.concat(condKeys(conds)));
  condRebuild(P);
  condIncap(ch);
}
function condToggleManual(ch, k) {
  if (!ownKey(COND, k)) return false;
  const P = ch.play;
  condEnsure(P);
  const roots = condKeys(P.condManual);
  P.condManual = roots.includes(k) ? roots.filter((x) => x !== k) : roots.concat(k);
  condRebuild(P);
  condIncap(ch);
  return true;
}
function condClearManual(ch) {
  const P = ch.play;
  condEnsure(P);
  P.condManual = [];
  condRebuild(P);
}
/* Table effects remain separate from independent conditions and from implied conditions. */
const effConds = (e) => condKeys(e.conds || (e.cond ? [e.cond] : []));
function npcConds(x) {
  return condExpanded(
    (x.cond || []).concat(
      effList()
        .filter((e) => e.tgt === 'n:' + x.id)
        .flatMap(effConds)
    )
  );
}
const AC_FX = { 'shield-of-faith': 'sof', haste: 'haste' };
/* NT-95: Wer bekommt den Zauber? Bisher blieb der Effekt ohne Ziel und musste von Hand nachgetragen werden */
function acFxCast(ch, s) {
  const k = AC_FX[s.id];
  if (!k) return false;
  const me = 'p:' + UID,
    id = ch.play.concEff;
  if (!onlineFight() || !id || !effList().some((e) => e.id === id)) {
    /* NT-103: Ausserhalb des Kampfs gibt es keinen Effekt am Tisch – mit Mitspielern trotzdem fragen, statt den Wirker anzunehmen */
    if (S.camp && Object.keys(S.table || {}).some((u) => u !== UID && S.table[u]?.char))
      orbPrompt(
        '<div class="pr"><b>' +
          esc(s.name) +
          ': +2 RK</b><p>Auf wen wirkt der Zauber?</p><div class="chips"><button class="btn sm" data-act="acFxSelf" data-arg="' +
          esc(s.id) +
          '">Auf mich</button><button class="btn sm" data-act="acFxSelf" data-arg="">Auf jemand anderen</button></div></div>',
        { noRoll: true }
      );
    else fxSet(ch.play, k, true, s.id);
    return false;
  }
  const l = order().filter((x) => !x.npc || x.ally);
  if (l.some((x) => x.key === S.tgt)) acFxTo(id, S.tgt);
  else if (l.length < 2) acFxTo(id, me);
  else
    orbPrompt(
      '<div class="pr"><b>' +
        esc(s.name) +
        ': +2 RK</b><p>Auf wen wirkt der Zauber?</p><div class="chips">' +
        l
          .map(
            (x) =>
              '<button class="btn sm" data-act="acFxTo" data-arg="' +
              esc(x.key) +
              '" data-eff="' +
              esc(id) +
              '">' +
              esc(x.key === me ? 'Auf mich' : x.name) +
              '</button>'
          )
          .join('') +
        '</div></div>',
      { noRoll: true }
    );
  return true;
}
function acFxTo(id, key) {
  const c = S.combat,
    e = c?.active && (c.effects || []).find((x) => x.id === id && x.src === 'p:' + UID);
  if (!e || !order().some((x) => x.key === key)) return false;
  return effSave({
    effects: c.effects.map((x) => (x.id === id ? { ...x, tgt: key } : x)),
    log: clog(c, e.name + ' wirkt auf ' + partName(key))
  });
}
XA.acFxSelf = (t, a) => {
  const ch = cur();
  orbPrompt('');
  if (!a) return bannerToast('+2 RK beim Ziel', 'Ausserhalb des Kampfs rechnet ihr sie selbst dazu.');
  if (!ch || !Object.hasOwn(AC_FX, a) || ch.play.conc?.id !== a) return;
  fxSet(ch.play, AC_FX[a], true, a);
  commit();
};
XA.acFxTo = (t, a) => {
  orbPrompt('');
  acFxTo(t.dataset.eff, a);
};
function effSyncMine() {
  const ch = S.chars[S.cur];
  if (!ch || !UID || !S.camp) return;
  /* NT-90 (Nutzertest 25.12.): Nach dem Laden ist der Kampf noch unterwegs – bis dahin nichts beenden, sonst meldet die App
     jedes Mal «Effekt endet», obwohl der Effekt weiterläuft */
  if (!S.combat && S.combatSeen !== S.camp) return;
  const P = ch.play,
    me = 'p:' + UID,
    eff = effList();
  const want = condKeys(eff.filter((e) => e.tgt === me).flatMap(effConds)),
    had = condKeys(P.effCond);
  let changed = false;
  if (want.length || had.length || Array.isArray(P.condManual)) {
    const before = JSON.stringify([P.cond, P.condManual, P.effCond, P.effOwn]);
    condEnsure(P);
    P.effCond = want;
    condRebuild(P);
    changed = before !== JSON.stringify([P.cond, P.condManual, P.effCond, P.effOwn]);
    for (const k of had)
      if (!want.includes(k))
        bannerToast(
          'Effekt endet',
          COND[k].name + (P.cond.includes(k) ? ' besteht aus anderem Grund weiter.' : ' ist vorbei.')
        );
    if (changed) condIncap(ch);
  }
  /* NT-95: Schild des Glaubens und Hast auf mir (auch von Mitspielern) zählen für die RK */
  const acs = [...new Set(eff.filter((e) => e.tgt === me && AC_FX[e.spell]).map((e) => AC_FX[e.spell]))].sort();
  if (acs.join() !== (P.effAc || []).join()) {
    if (acs.length) P.effAc = acs;
    else delete P.effAc;
    changed = true;
  }
  if (P.conc && P.concEff && S.combat?.active && !eff.some((e) => e.id === P.concEff)) {
    const nm = P.conc.name;
    endConc(P);
    bannerToast('Zauber endet', nm + ' wirkt nicht mehr.'); /* Dauer abgelaufen, Ziel befreit oder von der SL beendet */
    changed = true;
  }
  for (const r of remList().filter((r) => r.tgt === me))
    if (!(S.remSeen || {})[r.id]) {
      S.remSeen = Object.assign({}, S.remSeen, { [r.id]: 1 });
      bannerToast('Rettungswurf fällig', AB_K[r.ab] + '-Rettungswurf SG ' + r.dc + ' gegen ' + r.name);
    }
  if (changed) {
    ch.updated = Date.now();
    persist('c', ch.id);
    queueMe();
    if (S.view === 'sheet') render();
  }
}
/* Resolve only the current reminder in the current combat. Never restore stale arrays. */
const remPending = new Set();
const remNpcRolls = new Map();
function remNpcKey(r) {
  return JSON.stringify([S.camp, S.combat?.id, r.id, r.eff, r.tgt]);
}
function remNpcButton(r) {
  if (!npcSaveCan(r.tgt, AB_K[r.ab], 'roll')) return '';
  const result = remNpcRolls.get(remNpcKey(r));
  return (
    '<button class="btn sm ghost" data-act="remNpcRoll" data-arg="' +
    esc(r.id) +
    '"' +
    (result ? ' disabled' : '') +
    '>' +
    (result ? 'RW: ' + (result.save === 'ok' ? 'geschafft' : 'misslungen') : 'Digital würfeln') +
    '</button>'
  );
}

/* NT-96: Rettungswürfe der Gegner, die nach ihrem Zug fällig sind, stehen zuoberst – sonst blieben sie nach «Weiter» offen */
function npcRemBox() {
  const l = remList().filter((r) => r.tgt.startsWith('n:'));
  if (!l.length) return '';
  return (
    '<div class="nturn nrem">' +
    [...new Set(l.map((r) => r.tgt))]
      .map((k) => '<div><b>' + esc(partName(k)) + ': Rettungswurf fällig</b>' + effBadges(k, true, true) + '</div>')
      .join('') +
    '</div>'
  );
}
const ENDS_ON_SAVE = new Set(['hold-person', 'hold-monster', 'hideous-laughter', 'sleep']);
/* f6-13: Diese Zauber enden für ein Ziel, sobald es Schaden erleidet */
const ENDS_ON_HURT = new Set(['sleep', 'hypnotic-pattern']);
function hurtEnds(c, changes) {
  const hit = new Set((changes || []).filter((x) => x.kind === 'delta' && x.value < 0).map((x) => 'n:' + x.target)),
    all = c.effects || [],
    gone = all.filter((e) => ENDS_ON_HURT.has(e.spell) && hit.has(e.tgt));
  if (!gone.length) return c;
  const ids = new Set(gone.map((e) => e.id));
  let effects = all.filter((e) => !ids.has(e.id));
  /* war es das letzte Ziel, endet der Zauber */
  for (const e of gone)
    if (e.parent && !effects.some((x) => x.parent === e.parent)) effects = effects.filter((x) => x.id !== e.parent);
  return Object.assign({}, c, {
    effects,
    rem: (c.rem || []).filter((r) => effects.some((e) => e.id === r.eff)),
    log: clog(
      c,
      [...new Set(gone.map((e) => partName(e.tgt) + ': ' + e.name + ' endet durch den Schaden'))].join(' · ')
    )
  });
}
function remResolve(camp, cid, id, ok) {
  const c = S.combat;
  if (S.camp !== camp || !c?.active || c.id !== cid) return false;
  const r = (c.rem || []).find((x) => x.id === id);
  if (!r) return false;
  const rem = (c.rem || []).filter((x) => x.id !== id && (!ok || x.eff !== r.eff));
  const source = (c.effects || []).find((e) => e.id === r.eff);
  let effects = ok ? (c.effects || []).filter((e) => e.id !== r.eff) : c.effects;
  /* f6-04: Schlaf – der zweite misslungene Rettungswurf macht bewusstlos, danach gibt es keinen weiteren */
  if (!ok && source?.spell === 'sleep')
    effects = effects.map((e) => (e.id === r.eff ? { ...e, conds: ['unconscious'], save: null, note: '' } : e));
  /* NT-102 (Nutzertest 25.12.): War es das letzte Ziel, endet der Zauber – sonst hielt der Wirker die Konzentration weiter */
  if (ok && source?.parent && !effects.some((e) => e.parent === source.parent))
    effects = effects.filter((e) => e.id !== source.parent || !ENDS_ON_SAVE.has(e.spell));
  if (
    !effSave({
      rem,
      effects,
      log: clog(
        c,
        partName(r.tgt) + ': Rettungswurf gegen ' + r.name + (ok ? ' geschafft – Effekt endet' : ' misslungen')
      )
    })
  )
    return false;
  remNpcRolls.delete(remNpcKey(r));
  if (!ok && source?.spell === 'weird-frightened' && r.tgt.startsWith('n:')) {
    const roll = rollExpr('5W10');
    if (!roll.invalid) {
      pushLog({
        label: 'Grauen · ' + partName(r.tgt),
        total: roll.total,
        groups: roll.groups,
        detail: roll.detail + ' · psychischer Folgeschaden; SL prüft Resistenz',
        share: true
      });
      if (cur() && !promptOpen() && !outgoingResolutionOpen() && tgtNpc(r.tgt))
        applyPrompt(r.tgt, roll.total, 'Grauen', '', null, null, 'psychisch');
    }
  }
  return true;
}

/* ---------- Anzeige ---------- */
function effBadges(key, lead, remOnly) {
  const eff = remOnly ? [] : effList().filter((e) => e.tgt === key || (!e.tgt && e.src === key));
  const rem = remList().filter((r) => r.tgt === key && (remOnly || !(lead && key.startsWith('n:'))));
  let h = eff
    .map(
      (e) =>
        '<button class="effb' +
        (e.left != null && e.left <= 1 ? ' soon' : '') +
        (e.tgt ? '' : ' self') +
        '" data-act="effOpen" data-arg="' +
        esc(e.id) +
        '" title="' +
        esc(
          e.name + (e.src ? ' · von ' + partName(e.src) : '') + (e.tgt ? ' · auf ' + partName(e.tgt) : ' · ohne Ziel')
        ) +
        '">' +
        (e.conc ? '<i>K</i>' : '') +
        esc(e.name) +
        (e.cond && ownKey(COND, e.cond) && e.cond !== e.name ? ' · ' + esc(COND[e.cond].name) : '') +
        (e.left != null ? ' <b>' + esc(e.left) + '</b>' : '') +
        '</button>'
    )
    .join('');
  const canRoll = (r) => r.tgt === 'p:' + UID || (lead && r.tgt.startsWith('n:'));
  h += rem
    .map(
      (r) =>
        '<span class="remb">RW ' +
        esc(AB_K[r.ab]) +
        ' SG ' +
        esc(r.dc) +
        ' · ' +
        esc(r.name) +
        (canRoll(r)
          ? /* NT-33: nach dem Würfeln ist der passende Knopf hervorgehoben */
            r.tgt.startsWith('p:')
            ? '<button class="btn sm" data-act="remRoll" data-arg="' + esc(r.id) + '">Würfeln</button>'
            : remNpcButton(r) +
              '<button class="btn sm' +
              (remNpcRolls.get(remNpcKey(r))?.save === 'fail' ? ' ghost' : '') +
              '" data-act="remRes" data-arg="' +
              esc(r.id) +
              '" data-ok="1">Geschafft</button><button class="btn sm' +
              (remNpcRolls.get(remNpcKey(r))?.save === 'fail' ? '' : ' ghost') +
              '" data-act="remRes" data-arg="' +
              esc(r.id) +
              '" data-ok="0">Misslungen</button>'
          : '') +
        '</span>'
    )
    .join('');
  return h ? '<span class="effs">' + h + '</span>' : '';
}
function effMineHtml() {
  if (!S.camp || !UID) return '';
  const me = 'p:' + UID;
  const eff = effList().filter((e) => e.tgt === me || (!e.tgt && e.src === me));
  const rem = remList().filter((r) => r.tgt === me);
  if (!eff.length && !rem.length) return '';
  return '<div class="tnow"><span class="tinfo">Effekte:</span>' + effBadges(me, false) + '</div>';
}
function effForm(editId) {
  const c = S.combat;
  if (!c?.active) return;
  const o = order();
  const e = editId ? effList().find((x) => x.id === editId) : null;
  if (editId && !e) return;
  S.effFormCtx = { camp: S.camp, cid: c.id, id: editId || null };
  const cur0 = curEntry();
  const opts = (sel, withNone) =>
    (withNone ? '<option value="">' + withNone + '</option>' : '') +
    o
      .map(
        (x) =>
          '<option value="' + esc(x.key) + '"' + (x.key === sel ? ' selected' : '') + '>' + esc(x.name) + '</option>'
      )
      .join('');
  const m = $('#modal');
  S.modal = 'eff';
  if (e) {
    m.innerHTML =
      '<div class="dlg effdlg" role="dialog" aria-modal="true" aria-label="Effekt"><div class="dph"><h3>' +
      esc(e.name) +
      '</h3><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
      '<p>' +
      (e.src ? 'Von <b>' + esc(partName(e.src)) + '</b>' : 'Ohne Verursacher') +
      (e.tgt ? ' auf <b>' + esc(partName(e.tgt)) + '</b>' : ' · noch ohne Ziel') +
      (e.conc ? ' · Konzentration' : '') +
      '</p>' +
      (effConds(e).length
        ? '<p class="hint">Zustand: ' +
          esc(condNames(effConds(e))) +
          ' – wird beim Ziel automatisch gesetzt und entfernt.</p>'
        : '') +
      (e.note ? '<p class="hint">' + esc(e.note) + '</p>' : '') +
      (e.parent ? '<p class="hint">An den übergeordneten Zauber gebunden.</p>' : '') +
      (e.save && e.save.ab
        ? '<p class="hint">Rettungswurf ' +
          esc(AB_K[e.save.ab]) +
          ' SG ' +
          esc(e.save.dc) +
          ' am ' +
          (e.save.when === 'start' ? 'Beginn' : 'Ende') +
          ' jedes Zuges des Ziels.</p>'
        : '') +
      '<div class="row">' +
      field('Ziel', '<select id="effTgtE">' + opts(e.tgt, '— ohne Ziel —') + '</select>') +
      field(
        'Runden übrig',
        '<input type="number" id="effLeftE" min="0" value="' + esc(e.left ?? '') + '" placeholder="unbegrenzt">'
      ) +
      '</div>' +
      '<div class="chips end"><button class="btn ghost" data-act="effDel" data-arg="' +
      esc(e.id) +
      '">Effekt beenden</button><button class="btn" data-act="effUpd" data-arg="' +
      esc(e.id) +
      '">Speichern</button></div></div>';
  } else {
    const me = 'p:' + UID;
    m.innerHTML =
      '<div class="dlg effdlg" role="dialog" aria-modal="true" aria-label="Effekt hinzufügen"><div class="dph"><h3>Effekt hinzufügen</h3><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
      '<div class="row">' +
      field(
        'Name',
        '<input type="text" id="effName" list="effNames" placeholder="z. B. Person festhalten">' +
          '<datalist id="effNames">' +
          Object.values(COND)
            .map((x) => '<option value="' + x.name + '">')
            .join('') +
          Object.values(SPELLS)
            .filter((s) => durRounds(s.dur) && durRounds(s.dur) <= 100)
            .map((s) => '<option value="' + esc(s.name) + '">')
            .join('') +
          '</datalist>'
      ) +
      field(
        'Zustand verknüpfen',
        '<select id="effCond"><option value="">— keiner —</option>' +
          Object.entries(COND)
            .map(([k, x]) => '<option value="' + k + '">' + x.name + '</option>')
            .join('') +
          '</select>'
      ) +
      '</div>' +
      '<div class="row">' +
      field(
        'Ziel',
        '<select id="effTgt">' + opts(cur0 && cur0.key !== me ? cur0.key : '', '— ohne Ziel —') + '</select>'
      ) +
      field(
        'Verursacher',
        '<select id="effSrc">' +
          opts(o.some((x) => x.key === me) ? me : cur0 ? cur0.key : '', '— niemand —') +
          '</select>'
      ) +
      '</div>' +
      '<div class="row">' +
      field(
        'Dauer in Runden',
        '<input type="number" id="effLeft" min="1" value="10" placeholder="leer = unbegrenzt">',
        '1 Minute = 10 Runden'
      ) +
      field(
        'Runde zählt',
        '<select id="effAt"><option value="start">zu Beginn des Zuges des Verursachers</option><option value="end">am Ende des Zuges des Verursachers</option></select>'
      ) +
      '</div>' +
      '<div class="row">' +
      field(
        'Rettungswurf',
        '<select id="effAb">' +
          SAVE_AB.map(([k, l]) => '<option value="' + k + '">' + l + '</option>').join('') +
          '</select>'
      ) +
      field('SG', '<input type="number" id="effDc" min="1" value="13">') +
      field(
        'Wann',
        '<select id="effWhen"><option value="end">am Ende jedes Zuges des Ziels</option><option value="start">zu Beginn jedes Zuges des Ziels</option></select>'
      ) +
      '</div>' +
      '<label class="chk"><input type="checkbox" id="effConc"> Konzentration des Verursachers</label>' +
      '<div class="chips end"><button class="btn ghost" data-act="closeModal">Abbrechen</button><button class="btn" data-act="effAdd">Hinzufügen</button></div></div>';
  }
  m.hidden = false;
}
function effFormCurrent(id) {
  const f = S.effFormCtx,
    c = S.combat;
  return !!(f && S.modal === 'eff' && c?.active && f.camp === S.camp && f.cid === c.id && f.id === id);
}
const effPartOK = (k) => typeof k === 'string' && (!k || order().some((x) => x.key === k));
Object.assign(XA, {
  effNew: () => effForm(),
  effOpen: (t, a) => effForm(a),
  effAdd: () => {
    const c = S.combat;
    if (!effFormCurrent(null)) return;
    const v = (id) => ($('#' + id) || {}).value || '';
    const cond = v('effCond');
    if (cond && !ownKey(COND, cond)) return;
    const name = v('effName').trim() || (cond ? COND[cond].name : 'Effekt'),
      left = v('effLeft') === '' ? null : Number(v('effLeft')),
      src = v('effSrc'),
      tgt = v('effTgt'),
      ab = v('effAb'),
      dc = Number(v('effDc')),
      conc = !!$('#effConc')?.checked;
    if (
      name.length > 200 ||
      !effPartOK(src) ||
      !effPartOK(tgt) ||
      (left != null && (!Number.isInteger(left) || left < 1 || left > 100000 || (!src && !tgt))) ||
      (conc && !src) ||
      (ab && (!ownKey(AB_K, ab) || !tgt || !Number.isInteger(dc) || dc < 1 || dc > 100))
    ) {
      bannerToast(
        'Effekt nicht gespeichert',
        'Bitte Namen, Ziel, Verursacher, Dauer und Rettungswurf prüfen. Befristete Effekte benötigen einen Verursacher oder ein Ziel.'
      );
      return;
    }
    const condK =
      cond || (Object.entries(COND).find(([, x]) => x.name.toLowerCase() === name.toLowerCase()) || [])[0] || '';
    const e = {
      id: effUid(),
      name,
      cond: condK,
      src,
      tgt,
      left,
      at: v('effAt') === 'end' ? 'end' : 'start',
      conc,
      save: ab ? { ab, dc, when: v('effWhen') === 'start' ? 'start' : 'end' } : null,
      t: Date.now()
    };
    if (
      effSave({
        effects: (c.effects || []).concat([e]),
        log: clog(c, name + (e.tgt ? ' auf ' + partName(e.tgt) : '') + (left ? ' (' + left + ' Runden)' : ''))
      })
    ) {
      S.modal = null;
      $('#modal').hidden = true;
    }
  },
  effUpd: (t, a) => {
    const c = S.combat;
    if (!effFormCurrent(a)) return;
    const e = effList().find((x) => x.id === a);
    if (!e) return;
    const lv = $('#effLeftE')?.value,
      tg = $('#effTgtE')?.value,
      left = lv === '' ? null : Number(lv);
    if (
      !effPartOK(tg) ||
      (left != null && (!Number.isInteger(left) || left < 0 || left > 100000 || (left > 0 && !e.src && !tg)))
    ) {
      bannerToast('Effekt nicht gespeichert', 'Bitte Ziel und Dauer prüfen.');
      return;
    }
    const effects = (c.effects || [])
      .map((x) => (x.id === a ? { ...x, tgt: tg, left } : x))
      .filter((x) => x.left == null || x.left > 0);
    if (
      effSave({ effects, rem: (c.rem || []).filter((r) => effects.some((x) => x.id === r.eff && x.tgt === r.tgt)) })
    ) {
      S.modal = null;
      $('#modal').hidden = true;
    }
  },
  effDel: (t, a) => {
    const c = S.combat;
    if (!effFormCurrent(a)) return;
    const e = (c.effects || []).find((x) => x.id === a);
    if (!e) return;
    if (
      effSave({
        effects: (c.effects || []).filter((x) => x.id !== a),
        rem: (c.rem || []).filter((r) => r.eff !== a),
        log: clog(c, (e ? e.name : 'Effekt') + ' beendet')
      })
    ) {
      S.modal = null;
      $('#modal').hidden = true;
    }
  },
  remRoll: (t, a, p, ch) => {
    const c = S.combat,
      r = remList().find((x) => x.id === a);
    if (!r || !ch || ch !== cur() || ch.play.dead || !UID || r.tgt !== 'p:' + UID || !ownKey(AB_K, r.ab) || !c?.active)
      return;
    const camp = S.camp,
      cid = c.id,
      key = JSON.stringify([camp, cid, a]);
    if (remPending.has(key)) return;
    remPending.add(key);
    const d = derive(ch, S.hb),
      total = d20(d.saves[r.ab].val, AB_DE[r.ab] + '-Rettungswurf gegen ' + r.name + ' (SG ' + r.dc + ')', {
        kind: 'save:' + r.ab,
        noBoost: true
      });
    saveSecond(ch, total, r.dc, (n) => {
      const ok = typeof n === 'number' && n >= r.dc;
      setTimeout(
        () => {
          remPending.delete(key);
          if (remResolve(camp, cid, a, ok))
            bannerToast(ok ? 'Geschafft!' : 'Misslungen', r.name + (ok ? ' endet.' : ' wirkt weiter.'));
        },
        Math.max(900, rollHoldMs())
      );
    });
  },
  remNpcRoll: (t, a) => {
    const r = remList().find((x) => x.id === a);
    if (!r || !r.tgt.startsWith('n:') || !S.combat?.active || (S.meta.dm && !isDM()) || remNpcRolls.has(remNpcKey(r)))
      return false;
    const result = npcSaveResult(r.tgt, AB_K[r.ab], r.dc, 'roll');
    if (!result) return false;
    remNpcRolls.set(remNpcKey(r), result);
    while (remNpcRolls.size > 100) remNpcRolls.delete(remNpcRolls.keys().next().value);
    pushLog({
      label: r.name + ' · ' + AB_K[r.ab] + '-RW (SG ' + r.dc + ')',
      total: result.save === 'ok' ? '✓' : '✗',
      detail: result.detail,
      share: true
    });
    paintCamp();
    return true;
  },
  remRes: (t, a) => {
    const r = remList().find((x) => x.id === a);
    if (!r || !r.tgt.startsWith('n:') || !S.combat?.active || !['0', '1'].includes(t?.dataset?.ok)) return;
    remResolve(S.camp, S.combat.id, a, t.dataset.ok === '1');
  }
});
