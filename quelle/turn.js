/* ==== Zugleiste: Aktion, Bonusaktion, Reaktion, Bewegung + Favoriten (P01/P03) ==== */
const COST_DE = { a: 'Aktion', b: 'Bonusaktion', r: 'Reaktion', f: 'frei' };
const COST_K = { a: 'A', b: 'B', r: 'R', f: '✦' };

function turnSt(ch) {
  const P = ch.play;
  if (!P.turn || typeof P.turn !== 'object') P.turn = {};
  const t = P.turn;
  for (const [k, v] of Object.entries({
    a: 0,
    aMax: 1,
    b: 0,
    r: 0,
    atk: 0,
    mv: 0,
    mvMax: 0,
    bonusAtk: 0,
    bSpell: false
  }))
    if (t[k] === undefined) t[k] = v;
  return t;
}
function turnReset(ch, keepReaction) {
  const t = turnSt(ch);
  const r = t.r;
  if (!keepReaction) delete ch.play.ready; /* Vorbereitete Handlung verfällt zu Beginn des nächsten eigenen Zugs */
  ch.play.turn = {
    a: 0,
    aMax: 1,
    b: 0,
    r: keepReaction ? r : 0,
    atk: 0,
    mv: 0,
    mvMax: 0,
    bonusAtk: 0,
    bSpell: false,
    slotSpell: false,
    lightIdx: null,
    aMagic: 0,
    aSurge: 0,
    ...(keepReaction && t.auraPulse ? { auraPulse: true } : {})
  };
  const fx = ch.play.fx || {};
  if (!keepReaction) {
    delete fx.reckless;
    delete fx.dodge;
  }
  delete fx.aim;
  ch.play.fx = fx;
  if (!keepReaction && typeof startOfTurn === 'function') {
    try {
      startOfTurn(ch);
    } catch (e) {}
  }
  if (!keepReaction && typeof turnMark === 'function')
    setTimeout(() => turnMark(ch), 40); /* nach der Undo-Erfassung von „Neuer Zug“ */
}
/* NT-44 (Nutzertest 24.12.): Packen und Stossen – Mönche nehmen GES, wenn sie höher ist (SRD «Dexterous Attacks») */
const ushDcOf = (c) => 8 + c.pb + (c.martialArts ? Math.max(c.mod.str, c.mod.dex) : c.mod.str);
/* Magieaktion: nicht mit der Zusatzaktion aus Tatendrang (D&D 2024) */
const tMagicOk = (ch) => {
  const t = turnSt(ch);
  if (t.a >= t.aMax) return false;
  if (!t.aSurge) return true;
  return (t.aPre || 0) + (t.aMagicPost || 0) < t.aMax - t.aSurge;
}; /* vor Tatendrang verbrauchte Aktionen belegen normale Aktionen */
const tMagicUse = (ch) => {
  const t = turnSt(ch);
  t.aMagic = (t.aMagic || 0) + 1;
  if (t.aSurge) t.aMagicPost = (t.aMagicPost || 0) + 1;
};
const aimLocked = (ch) => !!(turnSt(ch).aimLocked || ch.play.fx?.aim);
const tMovementMax = (ch, c) => (aimLocked(ch) ? 0 : Math.max(0, c.speed + (turnSt(ch).mvMax || 0)));
const tLeft = (ch, k) => {
  if (!turnTrack()) return 1;
  const t = turnSt(ch);
  return k === 'a' ? t.aMax - t.a : k === 'b' ? 1 - t.b : k === 'r' ? 1 - t.r : 1;
};
/* Ausserhalb des eigenen Zugs am Tisch gibt es nur Reaktionen und freie Handlungen: neue Aktionen, Bonusaktionen und
   weitere Teilangriffe sind im strengen Modus gesperrt, im lockeren Modus mit Hinweis erlaubt (GK-04/05). Rückgabe true = erlaubt. */
function offTurnGate(label) {
  if (typeof offTurn !== 'function' || !offTurn()) return true;
  const msg = label + ': Aktion und Bonusaktion gehen nur im eigenen Zug. Jetzt höchstens eine Reaktion.';
  if (rule('strict')) {
    if (strictPass(cur(), 'Nicht dein Zug', msg)) return true;
    bannerToast('Nicht dein Zug', msg);
    return false;
  }
  bannerToast('Nicht dein Zug', label + ' wurde trotzdem ausgeführt (Regeln locker).');
  ruleNote(cur(), 'Nicht dein Zug', msg, false);
  return true;
}
/* Verbucht Aktion/Bonusaktion/Reaktion. Rückgabe false = blockiert (strenger Modus im Kampf), dann wurde nichts verändert. */
function tSpend(ch, k, label, force) {
  if (k === 'f') return true;
  if (!force) {
    const why = canAct(ch);
    if (why && !ruleGate(ch, label + ': ' + why, label + ' nicht möglich', true)) return false;
    if ((k === 'a' || k === 'b') && !offTurnGate(label)) return false;
    if (tLeft(ch, k) <= 0) {
      const ttl = COST_DE[k] + ' schon verbraucht';
      const msg =
        label +
        ' ist in diesem Zug nicht mehr möglich. Ein neuer Zug beginnt mit «Neuer Zug» oder beim Zugwechsel am Tisch.';
      if (inFight(ch) && rule('strict')) {
        if (!strictPass(ch, ttl, msg)) {
          bannerToast(ttl, msg);
          return false;
        }
      } else if (inFight(ch)) {
        bannerToast(ttl, label + ' wurde trotzdem ausgeführt (Regeln locker).');
        ruleNote(ch, ttl, label + ' trotz verbrauchter ' + COST_DE[k] + '.', false);
      }
    }
  }
  const t = turnSt(ch);
  if (k === 'a') t.a++;
  else if (k === 'b') t.b = 1;
  else if (k === 'r') t.r = 1;
  tRefresh(ch);
  return true;
}
function tRefresh(ch) {
  setTimeout(() => {
    if (!ch || S.chars[ch.id] !== ch) return;
    try {
      commitChar(ch, false);
    } catch (e) {}
    if (cur() !== ch) return;
    const el = document.querySelector('.turnblk');
    if (el) el.outerHTML = turnBlock(derive(ch, S.hb));
    addHelp();
  }, 0);
}
/* Wird von weaponAttack aufgerufen – zählt Angriffe der Angriffsaktion */
function tCountAttack(ch, c, how, src) {
  const t = turnSt(ch);
  /* bereits bezahlte Teilangriffe: kein neuer Verbrauch, aber nur im eigenen Zug (GK-05); Gelegenheitsangriffe bleiben Reaktionen */
  if (how === 'bonus') {
    if (t.bonusAtk > 0) {
      const why = canAct(ch);
      if (why && !ruleGate(ch, why, null, true)) return false;
      if (!offTurnGate(src || 'Bonusangriff')) return false;
      t.bonusAtk--;
      tRefresh(ch);
      return true;
    }
    return tSpend(ch, 'b', src || 'Bonusangriff');
  }
  if (how === 'nick') {
    const why = canAct(ch);
    if (why && !ruleGate(ch, why, null, true)) return false;
    if (!offTurnGate(src || 'Zusatzangriff (Kerbe)')) return false;
    tRefresh(ch);
    return true;
  }
  if (how === 'reaction') return tSpend(ch, 'r', src || 'Gelegenheitsangriff');
  if (t.atk > 0 && t.atk < c.attacksPer) {
    const why = canAct(ch);
    if (why && !ruleGate(ch, why, null, true)) return false;
    if (!offTurnGate(src || 'Angriff')) return false;
    t.atk++;
    tRefresh(ch);
    return true;
  }
  if (!tSpend(ch, 'a', 'Angriff')) return false;
  t.atk = 1;
  t.bloodSub = false;
  t.breathSub = false;
  t.hxEdgeUsed = false;
  return true;
}
/* Wird von castSpell aufgerufen – Zauber nach Zeitaufwand verbuchen (Prüfung vorher in spellCheck) */
function spellCost(s) {
  const tm = String(s.time || '');
  if (/^Reaktion/.test(tm)) return 'r';
  if (/^Bonusaktion/.test(tm)) return 'b';
  if (/^Aktion/.test(tm)) return 'a';
  return null;
}
function tCountSpell(ch, s, lvl, usedSlot) {
  const k = spellCost(s);
  const t = turnSt(ch);
  if (usedSlot && !offTurn()) t.slotSpell = true;
  if (!k) return;
  if (k === 'a') {
    t.atk = 0;
    tMagicUse(ch);
  }
  tSpend(ch, k, s.name, true);
}

/* ---------- Was kann der Held? ---------- */
function attackBusy(ch) {
  if (S.sa) saStale();
  if (S.dp) {
    const owner = S.chars[S.dp.cid];
    if (!owner) S.dp = null;
    else damagePendingOK(S.dp, owner);
  }
  return !!(S.sa || S.dp);
}
const tRoll = (expr, label) => rollDmg(expr, label);
/* Schaden mit Rettungswurf des Ziels: erst Ausgang wählen, dann würfeln (savedmg.js) */
const tSave = (expr, label, ab, dc, half, type, areaMax) =>
  typeof saveDmg === 'function'
    ? saveDmg({ label, expr, ab, dc, half, type: type || '', areaMax })
    : tRoll(expr, label + ' (' + ab + '-RW SG ' + dc + (half ? ' halbiert' : '') + ')');
function tHealSelf(ch, c, expr, label, temp, minimum = 0, cap = Infinity) {
  if (!ch || S.chars[ch.id] !== ch || ch.play.dead) return false;
  const r = rollExpr(expr);
  if (r.invalid) return false;
  const P = ch.play;
  const n = Math.min(cap, Math.max(minimum, r.total));
  const before = temp ? P.temp || 0 : (P.hp ?? c.hpMax);
  if (n > 0 && !hpChange(ch, temp ? 'temp' : 'heal', n)) return false;
  pushLog({
    label,
    total: n,
    detail:
      r.detail +
      (n < r.total ? ' · Blutpreis: höchstens ' + cap : '') +
      (temp ? ' · temporäre TP jetzt ' + (P.temp || 0) : ' · TP jetzt ' + (P.hp ?? c.hpMax) + '/' + c.hpMax) +
      ' · tatsächlich +' +
      Math.max(0, (temp ? P.temp || 0 : (P.hp ?? c.hpMax)) - before),
    groups: r.groups,
    sides: (r.groups[0] || {}).sides || 0,
    nat: n,
    cid: ch.id
  });
  return true;
}
const tLog = (label, detail) => pushLog({ label, total: '✦', detail, share: true });
const dragonBreathType = (ch) =>
  ({
    black: 'Säure',
    blue: 'Blitz',
    brass: 'Feuer',
    bronze: 'Blitz',
    copper: 'Säure',
    gold: 'Feuer',
    green: 'Gift',
    red: 'Feuer',
    silver: 'Kälte',
    white: 'Kälte'
  })[ch.speciesChoice] || '';
const bwHealExpr = (c) =>
  '2' + RW_DIE(c.lv('bw')) + sgn(c.mod.con * (c.lv('bw') >= 3 && c.subOf('bw') === 'life' ? 2 : 1)).replace('−', '-');
const maDie = (c) =>
  'W' +
  step(6, [
    [5, 8],
    [11, 10],
    [17, 12]
  ])(c.lv('mon'));

const bwPrice = (c) => (c.lv('bw') >= 13 ? Math.ceil(c.lv('bw') / 2) : c.lv('bw') + 2);
/* Roter Faden: Aderkunde ab 10 zwei Blutwürfel (PO 27.12.) */
const bwThreadN = (c) => (c.lv('bw') >= 10 && c.subOf('bw') === 'vein' ? 2 : 1);
/* PO 27.12.: Mit Blutpreis bezahlte Blutstillung heilt höchstens die geopferten TP (sonst Endlosheilung). Gezählt wird je Rast
   (play.bwPay: n Blutpreise, r freie, c gedeckelte Heilungen); bezahlte Ladungen gelten zuerst als für anderes verbraucht. */
function bwHealCap(ch, c, preview) {
  const P = ch.play,
    p = P.bwPay || { n: 0, r: 0, c: 0 },
    max = c.res.find((x) => x.k === 'blood')?.max || 0;
  if (!p.n && !preview) {
    P.bwPay = { ...p, r: p.r + 1 };
    return Infinity;
  }
  const other = (+P.res?.blood || 0) + p.n - (preview ? 0 : 1) - p.r - p.c,
    viaPrice = Math.max(0, Math.min(other, p.n - p.c)),
    free = max - p.r - (other - viaPrice) > 0;
  if (!preview) P.bwPay = free ? { ...p, r: p.r + 1 } : { ...p, c: p.c + 1 };
  return free ? Infinity : bwPrice(c);
}
const bwHealSub = (c) =>
  bwHealExpr(c) +
  ' TP' +
  (bwHealCap(c.char, c, true) < Infinity ? ', mit Blutpreis bezahlt höchstens ' + bwPrice(c) : '');
const FEAT_ACTIONS = [
  /* Barbar */
  {
    id: 'rage',
    n: 'Kampfrausch beginnen',
    cost: 'b',
    res: 'rage',
    when: (c) => c.lv('bar') && !c.char.play.raging,
    check: (ch, c) => (c.heavyArmor ? 'In schwerer Rüstung kannst du keinen Kampfrausch beginnen.' : null),
    run: (ch, c) => rageStart(ch, c)
  },
  {
    id: 'rageext',
    n: 'Kampfrausch verlängern',
    cost: 'b',
    when: (c) => c.lv('bar') && c.char.play.raging && !c.char.play.rageKeep && c.lv('bar') < 15,
    sub: 'falls du in diesem Zug weder angreifst noch einen Rettungswurf erzwingst',
    run: (ch) => {
      ch.play.rageKeep = true;
      tLog('Kampfrausch', 'verlängert bis zum Ende deines nächsten Zuges');
    }
  },
  {
    id: 'rageoff',
    n: 'Kampfrausch beenden',
    cost: 'f',
    when: (c) => c.lv('bar') && c.char.play.raging,
    run: (ch) => rageEnd(ch.play, 'freiwillig beendet')
  },
  {
    id: 'ragesave',
    n: 'Rettungswurf erzwungen',
    cost: 'f',
    when: (c) => c.lv('bar') && c.char.play.raging && !c.char.play.rageKeep,
    sub: 'hält den Kampfrausch aufrecht',
    run: (ch) => {
      ch.play.rageKeep = true;
      tLog('Kampfrausch', 'bleibt bestehen (Rettungswurf erzwungen)');
    }
  },
  {
    id: 'reckless',
    n: 'Tollkühner Angriff',
    cost: 'f',
    active: true,
    sub: 'Vor dem ersten Angriffswurf im eigenen Zug wählen',
    when: (c) =>
      c.lv('bar') >= 2 &&
      !offTurn() &&
      !canAct(c.char) &&
      !turnSt(c.char).attackRolled &&
      !(c.char.play.fx || {}).reckless &&
      !turnSt(c.char).recklessArmed,
    check: (ch, c) =>
      c.lv('bar') < 2
        ? 'Erfordert Barbar Stufe 2.'
        : offTurn()
          ? 'Nur im eigenen Zug möglich.'
          : turnSt(ch).attackRolled || (ch.play.fx || {}).reckless
            ? 'Nur beim ersten Angriffswurf im eigenen Zug möglich.'
            : turnSt(ch).recklessArmed
              ? 'Bereits für den ersten Angriff gewählt.'
              : null,
    run: (ch) => {
      turnSt(ch).recklessArmed = true;
      tLog(
        'Tollkühner Angriff',
        'Für deinen ersten Angriffswurf gewählt. Stärke-Angriffe und Angriffe gegen dich haben dann bis zum Beginn deines nächsten Zuges Vorteil.'
      );
    }
  },
  {
    id: 'ipres',
    n: 'Einschüchternde Präsenz',
    cost: 'b',
    res: 'ip',
    when: (c) => c.lv('bar') >= 14 && c.subOf('bar') === 'berserker',
    sub: (c) => 'WEI-RW SG ' + (8 + c.mod.str + c.pb),
    run: (ch, c) =>
      tLog(
        'Einschüchternde Präsenz',
        'Kreaturen in 9 m: WEI-Rettungswurf SG ' + (8 + c.mod.str + c.pb) + ' oder 1 Minute verängstigt.'
      )
  },
  /* Barde */
  {
    id: 'binsp',
    n: 'Bardische Inspiration',
    cost: 'b',
    res: 'insp',
    when: (c) => c.lv('brd'),
    sub: (c) =>
      c.res
        .find((r) => r.k === 'insp')
        .n.replace(/^.*\(/, '')
        .replace(')', ''),
    run: (ch, c) => {
      const die = c.res
        .find((r) => r.k === 'insp')
        .n.replace(/^.*\(/, '')
        .replace(')', '');
      tLog('Bardische Inspiration', 'Eine Kreatur in 18 m erhält einen Inspirationswürfel (' + die + ').');
      /* R1-02 (Grossrunde 7.12.): Empfänger am Tisch wählen, sein Gerät erhält den Würfel */
      if (typeof bInspAsk === 'function') bInspAsk(ch, die);
    }
  },
  {
    id: 'cutting',
    n: 'Schneidende Worte',
    cost: 'r',
    res: 'insp',
    when: (c) => c.lv('brd') >= 3 && c.subOf('brd') === 'lore',
    run: (ch, c) =>
      tRoll(
        '1W' +
          step(6, [
            [5, 8],
            [10, 10],
            [15, 12]
          ])(c.lv('brd')),
        'Schneidende Worte (abziehen)'
      )
  },
  /* Kleriker */
  {
    id: 'spark',
    n: 'Göttlicher Funke',
    cost: 'a',
    res: 'cd',
    when: (c) => c.lv('cle') >= 2,
    sub: (c) =>
      step(1, [
        [7, 2],
        [13, 3],
        [18, 4]
      ])(c.lv('cle')) +
      'W8 ' +
      sgn(c.mod.wis),
    run: (ch, c) => {
      S.spark = {
        cid: ch.id,
        fightId: S.combat?.id || '',
        turnRef: turnSt(ch),
        turnKey: turnKeyNow(ch),
        expr:
          step(1, [
            [7, 2],
            [13, 3],
            [18, 4]
          ])(c.lv('cle')) +
          'W8' +
          sgn(c.mod.wis).replace('−', '-'),
        dc: 8 + c.pb + c.mod.wis
      };
      orbPrompt(
        '<div class="pr"><b>Göttlicher Funke</b><p>Heilst du eine Kreatur oder fügst du Schaden zu (gleissend oder nekrotisch, KON-Rettungswurf halbiert)?</p><div class="chips end"><button class="btn ghost" data-act="sparkGo" data-arg="heal">Heilen</button><button class="btn" data-act="sparkGo" data-arg="dmg">Schaden</button></div></div>'
      );
    }
  },
  {
    id: 'turnu',
    n: 'Untote vertreiben',
    cost: 'a',
    res: 'cd',
    when: (c) => c.lv('cle') >= 2,
    sub: (c) => 'WEI-RW SG ' + (8 + c.pb + c.mod.wis),
    run: (ch, c) => {
      tLog(
        'Untote vertreiben',
        'Untote in 9 m: WEI-Rettungswurf SG ' + (8 + c.pb + c.mod.wis) + ' oder 1 Minute verängstigt und kampfunfähig.'
      );
      const sear = c.lv('cle') >= 5;
      if (sear) tRoll(Math.max(1, c.mod.wis) + 'W8', 'Untote versengen');
      /* NT-66: mit SL am Tisch wählt der Spieler die Untoten, die Rettungswürfe macht die SL */
      if (S.meta?.dm && !isDM() && slFoes().length)
        saveCond({
          label: 'Untote vertreiben',
          cid: ch.id,
          ab: 'WEI',
          dc: 8 + c.pb + c.mod.wis,
          conds: ['frightened', 'incapacitated'],
          ...(sear ? { dmg: S.log[0].total, dtype: 'gleissend' } : {}),
          fx: (sear ? S.log[0].total + ' gleissender Schaden · ' : '') + '1 Minute oder bis es Schaden erleidet',
          areaMax: 25
        });
    }
  },
  {
    id: 'preserve',
    n: 'Bewahrung des Lebens',
    cost: 'a',
    res: 'cd',
    when: (c) => c.lv('cle') >= 3 && c.subOf('cle') === 'life',
    sub: (c) => 5 * c.lv('cle') + ' TP verteilen',
    run: (ch, c) => {
      tLog(
        'Bewahrung des Lebens',
        'Verteile ' + 5 * c.lv('cle') + ' TP auf Kreaturen in 9 m (höchstens bis zur Hälfte ihres Maximums).'
      );
      /* NT-72: vorher nur Text, die TP liessen sich nicht verteilen */
      healPrompt(ch, 5 * c.lv('cle'), 'Bewahrung des Lebens', true, { pool: true, halfCap: true });
    }
  },
  {
    id: 'divint',
    n: 'Göttliches Eingreifen',
    cost: 'a',
    magic: true,
    res: 'di',
    when: (c) => c.lv('cle') >= 10,
    run: () =>
      tLog(
        'Göttliches Eingreifen',
        'SL: Als Teil dieser Magieaktion einen Klerikerzauber bis Grad 5 ohne Reaktionswirkzeit, ohne Zauberplatz und ohne Materialkomponenten wirken. Wirkung manuell auswerten.'
      )
  },
  /* Druide */
  {
    id: 'wshape',
    n: 'Tiergestalt',
    cost: 'f',
    when: (c) => c.lv('dru') >= 2,
    sub: (c) => 'Bonusaktion · ' + c.lv('dru') + ' temp. TP',
    run: (ch, c) => wsPrompt(ch, c)
  },
  {
    id: 'urhaut',
    n: 'Urhaut',
    cost: 'b',
    res: 'ws',
    when: (c) => c.lv('dru') >= 3 && c.subOf('dru') === 'urhaut' && !c.char.play.fx?.urhaut && !c.char.play.ws,
    sub: (c) =>
      '10 Minuten: RK mindestens ' +
      (13 + c.mod.wis) +
      ', Klauen ' +
      (c.lv('dru') >= 10 ? '2W6' : '1W8') +
      ' + WEI, +3 m',
    run: (ch, c) => {
      fxSet(ch.play, 'urhaut', true);
      tLog('Urhaut', '10 Minuten tierische Merkmale. Du kannst weiter zaubern.');
      if (c.lv('dru') >= 10)
        orbPrompt(
          '<div class="pr"><b>Zähes Fell</b><p>Gegen welche Schadensart bist du in der Urhaut resistent?</p><div class="chips">' +
            URHAUT_DT.map(
              (d) => '<button class="btn sm" data-act="urhautRes" data-arg="' + d + '">' + d + '</button>'
            ).join('') +
            '</div></div>',
          { noRoll: true }
        );
    }
  },
  {
    id: 'urhautoff',
    n: 'Urhaut beenden',
    cost: 'f',
    when: (c) => !!c.char.play.fx?.urhaut,
    run: (ch) => {
      fxSet(ch.play, 'urhaut', false);
      fxSet(ch.play, 'urbestie', false);
      tLog('Urhaut', 'beendet.');
    }
  },
  {
    id: 'urbestie',
    n: 'Urbestie',
    cost: 'f',
    active: true,
    res: 'urbestie',
    when: (c) =>
      c.lv('dru') >= 14 && c.subOf('dru') === 'urhaut' && !!c.char.play.fx?.urhaut && !c.char.play.fx?.urbestie,
    sub: '1 Minute: gross, Klauen mit 3 m Reichweite und +2W8',
    run: (ch) => {
      fxSet(ch.play, 'urbestie', true);
      tLog('Urbestie', '1 Minute lang bist du gross, deine Klauen reichen 3 m und verursachen +2W8 Schaden.');
    }
  },
  {
    id: 'wsreclaim',
    n: 'Wildes Wiederaufleben – Tiergestalt zurück',
    cost: 'f',
    active: true,
    when: (c) => wsRecoverOptions(c).length > 0,
    run: (ch, c) => wsRecoverAsk(ch, c)
  },
  {
    id: 'wsconvert',
    n: 'Wildes Wiederaufleben – Zauberplatz zurück',
    cost: 'f',
    active: true,
    when: (c) => wsConvertOK(c),
    run: (ch, c) => wsConvert(ch, c)
  },
  {
    id: 'wsoff',
    n: 'Tiergestalt beenden',
    cost: 'b',
    when: (c) => !!c.char.play.ws,
    run: (ch) => wsEnd(ch, 'Du nimmst deine normale Gestalt an.')
  },
  {
    id: 'hmmove',
    n: 'Mal des Jägers versetzen',
    cost: 'b',
    check: (ch) => markMoveCheck(ch, 'hm'),
    when: (c) => !!(c.char.play.fx || {}).hm,
    sub: 'auf das gewählte Ziel',
    run: (ch) => {
      ch.play.fx.hmTgt = S.tgt || null;
      tLog('Mal des Jägers', 'liegt jetzt auf ' + (S.tgt ? partName(S.tgt) : 'einem neuen Ziel'));
    }
  },
  {
    id: 'hexmove',
    n: 'Verhexen versetzen',
    cost: 'b',
    check: (ch) => markMoveCheck(ch, 'hex'),
    when: (c) => !!(c.char.play.fx || {}).hex,
    sub: 'auf das gewählte Ziel',
    run: (ch) => {
      ch.play.fx.hexTgt = S.tgt || null;
      tLog('Verhexen', 'liegt jetzt auf ' + (S.tgt ? partName(S.tgt) : 'einem neuen Ziel'));
    }
  },
  {
    id: 'flameatk',
    n: 'Flamme werfen',
    cost: 'a',
    magic: true,
    check: (ch) => (attackBusy(ch) ? 'Schliesse den laufenden Angriff zuerst ab.' : null),
    when: (c) => !!(c.char.play.fx || {}).flame,
    sub: 'Zauberangriff, 18 m',
    run: (ch, c) => {
      const s = getSpell('produce-flame');
      const ctx = spellCtx(c, 'produce-flame');
      tSpellAtk(ch, s, spellDice(s, 0, c, ctx.mod), ctx.atk);
    }
  },
  {
    id: 'landaid',
    n: 'Hilfe des Landes',
    cost: 'a',
    res: 'ws',
    when: (c) => c.lv('dru') >= 3 && c.subOf('dru') === 'land',
    sub: (c) =>
      step(2, [
        [10, 3],
        [14, 4]
      ])(c.lv('dru')) + 'W6',
    run: (ch, c) => {
      const n = step(2, [
        [10, 3],
        [14, 4]
      ])(c.lv('dru'));
      tRoll(n + 'W6', 'Hilfe des Landes: Heilung');
      tSave(n + 'W6', 'Hilfe des Landes', 'KON', 8 + c.pb + c.mod.wis, true, 'nekrotisch', 25);
    }
  },
  /* Kämpfer */
  {
    id: 'swind',
    n: 'Zweiter Atem',
    cost: 'b',
    res: 'sw',
    when: (c) => c.lv('fig'),
    sub: (c) => '1W10+' + c.lv('fig') + ' TP',
    run: (ch, c) => tHealSelf(ch, c, '1W10+' + c.lv('fig'), 'Zweiter Atem')
  },
  {
    id: 'surge',
    n: 'Tatendrang',
    cost: 'f',
    active: true,
    res: 'as',
    sub: 'eine zusätzliche Aktion (1× pro Zug)',
    when: (c) => c.lv('fig') >= 2 && !turnSt(c.char).aSurge,
    check: () => (offTurn() && !offTurnGate('Tatendrang') ? 'Nur im eigenen Zug.' : null),
    run: (ch) => {
      const t = turnSt(ch);
      if (!t.aSurge) t.aPre = t.a;
      t.aMax++;
      t.aSurge = (t.aSurge || 0) + 1;
      tLog('Tatendrang', 'Du erhältst eine zusätzliche Aktion, aber nicht für eine Magieaktion.');
    }
  },
  /* Mönch */
  {
    id: 'maBonus',
    n: 'Waffenloser Schlag (Kampfkunst)',
    cost: 'b',
    when: (c) => c.lv('mon'),
    run: (ch) => weaponAttack(ch, 0, { bonusPaid: true })
  },
  {
    id: 'flurry',
    n: 'Schlaghagel',
    cost: 'b',
    res: 'focus',
    sub: (c) => (c.lv('mon') >= 10 ? 3 : 2) + ' waffenlose Schläge',
    when: (c) => c.lv('mon') >= 2,
    run: (ch, c) => {
      turnSt(ch).bonusAtk = c.lv('mon') >= 10 ? 3 : 2;
      weaponAttack(ch, 0, { bonusPaid: true, flurry: true });
    }
  },
  {
    id: 'patient',
    n: 'Geduldige Verteidigung',
    cost: 'b',
    when: (c) => c.lv('mon') >= 2,
    sub: 'Rückzug · ohne Fokusverbrauch',
    run: () => tLog('Geduldige Verteidigung', 'Rückzug als Bonusaktion (ohne Fokusverbrauch).')
  },
  {
    id: 'patient_focus',
    n: 'Geduldige Verteidigung (mit Fokus)',
    cost: 'b',
    res: 'focus',
    when: (c) => c.lv('mon') >= 2,
    sub: (c) => 'Rückzug und Ausweichen' + (c.lv('mon') >= 10 ? ' · 2' + maDie(c) + ' temporäre TP' : ''),
    run: (ch, c) => {
      stdRun(ch, c, 'dodge');
      tLog('Geduldige Verteidigung', 'Rückzug bis Zugende; Gelegenheitsangriffe durch Bewegung verhindert (SL).');
      if (c.lv('mon') >= 10) tHealSelf(ch, c, '2' + maDie(c), 'Gesteigerter Fokus', true);
    }
  },
  {
    id: 'windstep_focus',
    n: 'Schritt des Windes (mit Fokus)',
    cost: 'b',
    res: 'focus',
    when: (c) => c.lv('mon') >= 2,
    sub: 'Spurt und Rückzug · doppelte Sprungweite',
    run: (ch, c) => {
      stdRun(ch, c, 'dash');
      tLog(
        'Schritt des Windes',
        'Rückzug und doppelte Sprungweite bis Zugende.' +
          (c.lv('mon') >= 10
            ? ' Eine bereitwillige Kreatur (höchstens gross) in 1,5 m kann mitbewegt werden, ohne Gelegenheitsangriffe auszulösen (SL).'
            : '')
      );
    }
  },
  {
    id: 'windstep',
    n: 'Schritt des Windes',
    cost: 'b',
    when: (c) => c.lv('mon') >= 2,
    sub: 'Spurt · ohne Fokusverbrauch',
    run: (ch, c) => {
      turnSt(ch).mvMax += c.speed;
      tLog('Schritt des Windes', 'Spurt als Bonusaktion (ohne Fokusverbrauch).');
    }
  },
  {
    id: 'deflect',
    n: 'Angriffe abwehren',
    cost: 'r',
    when: (c) => c.lv('mon') >= 3,
    sub: (c) => '1W10' + sgn(c.mod.dex + c.lv('mon')),
    run: (ch, c) =>
      hitLess(
        tRoll('1W10' + sgn(c.mod.dex + c.lv('mon')).replace('−', '-'), 'Angriffe abwehren (Schaden verringern)'),
        'Angriffe abwehren',
        c.lv('mon') >= 13 ? null : /Hieb|Stich|Wucht/i
      )
  },
  {
    id: 'slowfall',
    n: 'Langsamer Fall',
    cost: 'r',
    when: (c) => c.lv('mon') >= 4,
    sub: (c) => '−' + 5 * c.lv('mon') + ' Fallschaden',
    run: (ch, c) => tLog('Langsamer Fall', 'Fallschaden um ' + 5 * c.lv('mon') + ' verringert.')
  },
  {
    id: 'stun',
    n: 'Betäubender Schlag',
    cost: 'f',
    active: true,
    res: 'focus',
    when: (c) => c.lv('mon') >= 5 && !onceUsed(c.char, 'stun'),
    /* PO 3.12.: keine Rückfrage mehr – wer den Knopf antippt, hat getroffen (die SL hat «Treffer» gesagt) */
    sub: (c) =>
      'Nach einem Treffer mit Mönchswaffe oder waffenlosem Schlag (1× pro Zug) · KON-RW SG ' + (8 + c.pb + c.mod.wis),
    run: (ch, c) => (
      onceMark(ch, 'stun'),
      typeof saveCond === 'function'
        ? saveCond({
            label: 'Betäubender Schlag',
            ab: 'KON',
            dc: 8 + c.pb + c.mod.wis,
            conds: ['stunned'],
            dur: 'next',
            fx: 'bis zum Beginn deines nächsten Zuges',
            okFx: 'halbe Bewegungsrate, der nächste Angriff gegen es hat Vorteil'
          })
        : tLog(
            'Betäubender Schlag',
            'Ziel: KON-Rettungswurf SG ' +
              (8 + c.pb + c.mod.wis) +
              ' oder betäubt bis zum Beginn deines nächsten Zuges.'
          )
    )
  },
  {
    id: 'wholeness',
    n: 'Ganzheit des Körpers',
    cost: 'b',
    res: 'wob',
    when: (c) => c.lv('mon') >= 6 && c.subOf('mon') === 'openhand',
    sub: (c) => '1' + maDie(c) + sgn(c.mod.wis),
    run: (ch, c) =>
      tHealSelf(ch, c, '1' + maDie(c) + sgn(Math.max(1, c.mod.wis)).replace('−', '-'), 'Ganzheit des Körpers')
  },
  /* Paladin */
  {
    id: 'loh',
    n: 'Handauflegen',
    cost: 'b',
    when: (c) => c.lv('pal'),
    sub: (c) => {
      const r = c.res.find((x) => x.k === 'loh');
      return r.max - (+c.char.play.res.loh || 0) + ' TP im Pool';
    },
    run: (ch, c) => tLohPrompt(ch, c)
  },
  {
    id: 'dsense',
    n: 'Göttlicher Sinn',
    cost: 'b',
    res: 'pcd',
    when: (c) => c.lv('pal') >= 3,
    run: () => tLog('Göttlicher Sinn', '10 Minuten: Himmlische, Unholde und Untote in 18 m spüren.')
  },
  {
    id: 'sacred',
    n: 'Heilige Waffe',
    cost: 'f',
    res: 'pcd',
    when: (c) => c.lv('pal') >= 3 && c.subOf('pal') === 'devotion' && !(c.char.play.fx || {}).sacred,
    sub: (c) => '+' + Math.max(1, c.mod.cha) + ' auf Nahkampfangriffe',
    run: (ch, c) => {
      fxSet(ch.play, 'sacred', true);
      tLog(
        'Heilige Waffe',
        '10 Minuten: +' + Math.max(1, c.mod.cha) + ' auf Angriffe mit Nahkampfwaffen (wird automatisch eingerechnet).'
      );
    }
  },
  {
    id: 'abjure',
    n: 'Feinde vertreiben',
    cost: 'a',
    res: 'pcd',
    when: (c) => c.lv('pal') >= 9,
    sub: (c) => 'WEI-RW SG ' + (8 + c.pb + c.mod.cha),
    run: (ch, c) =>
      tLog(
        'Feinde vertreiben',
        'Bis zu ' +
          Math.max(1, c.mod.cha) +
          (Math.max(1, c.mod.cha) === 1 ? ' Kreatur' : ' Kreaturen') +
          ' in 18 m: WEI-Rettungswurf SG ' +
          (8 + c.pb + c.mod.cha) +
          ' oder 1 Minute verängstigt.'
      )
  },
  {
    id: 'nimbus',
    n: 'Heiliger Nimbus',
    cost: 'b',
    res: 'nimbus',
    when: (c) => c.lv('pal') >= 20 && c.subOf('pal') === 'devotion',
    run: (ch, c) =>
      tLog(
        'Heiliger Nimbus',
        '10 Minuten helles Licht; Feinde in der Aura erleiden ' +
          (c.mod.cha + c.pb) +
          ' gleissenden Schaden zu Beginn ihres Zuges.'
      )
  },
  /* Waldläufer */
  {
    id: 'tireless',
    n: 'Unermüdlich',
    cost: 'a',
    magic: true,
    res: 'tire',
    when: (c) => c.lv('ran') >= 10,
    sub: (c) => '1W8' + sgn(c.mod.wis) + ' temp. TP',
    run: (ch, c) => tHealSelf(ch, c, '1W8' + sgn(c.mod.wis).replace('−', '-'), 'Unermüdlich', true, 1)
  },
  {
    id: 'veil',
    n: 'Naturschleier',
    cost: 'b',
    res: 'veil',
    when: (c) => c.lv('ran') >= 14,
    run: () => tLog('Naturschleier', 'Unsichtbar bis zum Ende deines nächsten Zuges.')
  },
  /* Schurke */
  {
    id: 'caDash',
    n: 'Raffinierte Aktion: Spurt',
    cost: 'b',
    when: (c) => c.lv('rog') >= 2,
    run: (ch, c) => {
      turnSt(ch).mvMax += c.speed;
      tLog('Spurt', 'Zusätzliche Bewegung: ' + fmtM(c.speed));
    }
  },
  {
    id: 'caDis',
    n: 'Raffinierte Aktion: Rückzug',
    cost: 'b',
    when: (c) => c.lv('rog') >= 2,
    run: () => tLog('Rückzug', 'Deine Bewegung löst in diesem Zug keine Gelegenheitsangriffe aus.')
  },
  {
    id: 'caHide',
    n: 'Raffinierte Aktion: Verstecken',
    cost: 'b',
    when: (c) => c.lv('rog') >= 2,
    run: (ch, c) => d20(c.skills.ste.val, 'Verstecken (Heimlichkeit)', { kind: 'check:dex:ste:' + c.skills.ste.prof })
  },
  {
    id: 'aim',
    n: 'Ruhiges Zielen',
    cost: 'b',
    when: (c) => c.lv('rog') >= 3 && !aimLocked(c.char),
    check: (ch) => (turnSt(ch).mv > 0 ? 'Du hast dich in diesem Zug bereits bewegt.' : null),
    sub: 'Nur vor Bewegung · Vorteil auf den nächsten Angriff',
    run: (ch) => {
      ch.play.fx = ch.play.fx || {};
      ch.play.fx.aim = true;
      turnSt(ch).aimLocked = true;
      tLog('Ruhiges Zielen', 'Vorteil auf deinen nächsten Angriff in diesem Zug; Bewegung 0.');
    }
  },
  {
    id: 'uncanny',
    n: 'Unglaubliches Ausweichen',
    cost: 'r',
    when: (c) => c.lv('rog') >= 5,
    sub: 'Schaden halbieren',
    run: () => tLog('Unglaubliches Ausweichen', 'Der Schaden des Angriffs wird halbiert.')
  },
  {
    id: 'fasthands',
    n: 'Schnelle Finger',
    cost: 'b',
    when: (c) => c.lv('rog') >= 3 && c.subOf('rog') === 'thief',
    run: () => tLog('Schnelle Finger', 'Fingerfertigkeit, Diebeswerkzeug oder Gegenstand benutzen.')
  },
  /* Zauberer */
  {
    id: 'innate',
    n: 'Angeborene Zauberei',
    cost: 'b',
    res: 'is',
    when: (c) => c.lv('sor') && !(c.char.play.fx || {}).innate,
    sub: 'Vorteil auf Zauberangriffe, SG +1',
    run: (ch) => {
      fxSet(ch.play, 'innate', true);
      tLog(
        'Angeborene Zauberei',
        '1 Minute: Zauber-SG +1 und Vorteil auf Zauberangriffe (Vorteil wird automatisch gewürfelt).'
      );
    }
  },
  {
    id: 'wings',
    n: 'Drachenflügel',
    cost: 'b',
    res: 'wings',
    when: (c) => c.lv('sor') >= 14 && c.subOf('sor') === 'draconic',
    run: (ch) => {
      fxSet(ch.play, 'wings', true);
      tLog('Drachenflügel', '1 Stunde Flugbewegung 18 m (Position SL).');
    }
  },
  {
    id: 'wingsRestore',
    n: 'Drachenflügel wiederherstellen',
    cost: 'f',
    active: true,
    res: 'sp',
    resN: 3,
    when: (c) => c.lv('sor') >= 14 && c.subOf('sor') === 'draconic' && c.char.play.res.wings === 1,
    sub: '3 Zaubereipunkte · keine Aktion',
    run: (ch) => {
      ch.play.res.wings = 0;
      tLog('Drachenflügel', 'Nutzung wiederhergestellt.');
    }
  },
  /* Hexenmeister (Schattenklinge) */
  {
    id: 'smal',
    n: 'Schattenmal',
    cost: 'b',
    res: 'smal',
    when: (c) => c.lv('wlk') >= 3 && c.subOf('wlk') === 'shadowblade',
    run: (ch, c) =>
      tLog(
        'Schattenmal',
        '1 Minute: einmal pro Zug +1W' +
          (c.lv('wlk') >= 10 ? 8 : 6) +
          ' nekrotisch beim Treffer (im Trefferdialog wählbar), danach Teleport 3 m.'
      )
  },
  {
    id: 'smantel',
    n: 'Schattenmantel',
    cost: 'r',
    res: 'smal',
    when: (c) => c.lv('wlk') >= 6 && c.subOf('wlk') === 'shadowblade',
    run: (ch, c) => tLog('Schattenmantel', 'Schaden halbiert, Teleport bis 6 m in Schatten.')
  },
  {
    id: 'snacht',
    n: 'Klinge der Nacht',
    cost: 'f',
    res: 'snacht',
    when: (c) => c.lv('wlk') >= 14 && c.subOf('wlk') === 'shadowblade',
    run: (ch, c) => tLog('Klinge der Nacht', '1 Minute: Schattenmantel kostet keine Nutzung.')
  },
  /* Eigene Klassen */
  {
    /* NT-97 (Nutzertest 25.12.): Blutpreis stand nur im Text. Die TP bringen eine verbrauchte Blutladung zurück, damit gilt er
       für alles, was Blutladungen kostet. */
    id: 'bwprice',
    n: 'Blutpreis',
    cost: 'f',
    active: true,
    when: (c) => c.lv('bw') && (+c.char.play.res?.blood || 0) > 0,
    sub: (c) => bwPrice(c) + ' TP statt 1 Blutladung · 1× pro Zug',
    check: (ch, c) =>
      onceUsed(ch, 'bw_price') && inFight(ch)
        ? 'Nur einmal pro Zug.'
        : (ch.play.hp ?? c.hpMax) <= bwPrice(c)
          ? 'Zu wenig TP: Du kannst dadurch nicht unter 1 TP fallen.'
          : null,
    run: (ch, c) => {
      const P = ch.play,
        n = bwPrice(c);
      P.hp = (P.hp ?? c.hpMax) - n;
      P.res.blood = Math.max(0, (+P.res.blood || 0) - 1);
      P.bwPay = { r: 0, c: 0, ...P.bwPay, n: (P.bwPay?.n || 0) + 1 };
      onceMark(ch, 'bw_price');
      const rit = (c.optSets || []).find((o) => o.cls === 'bw'),
        tmp = Math.max(
          c.lv('bw') >= 6 && c.subOf('bw') === 'battle' ? (c.lv('bw') >= 10 ? n : Math.floor(n / 2)) : 0,
          (rit?.use || []).includes('gerinnung') ? c.pb + c.mod.con : 0
        );
      if (tmp > 0) P.temp = Math.max(+P.temp || 0, tmp);
      tLog('Blutpreis', n + ' TP geopfert, 1 Blutladung zurück.' + (tmp > 0 ? ' ' + tmp + ' temporäre TP.' : ''));
    }
  },
  {
    id: 'bwheal',
    n: 'Blutstillung (Verbündeter)',
    cost: 'b',
    res: 'blood',
    when: (c) => c.lv('bw'),
    sub: (c) => bwHealSub(c) + ' · ' + (c.lv('bw') >= 3 && c.subOf('bw') === 'life' ? '9 m' : 'Berührung'),
    run: (ch, c) => {
      const r = rollExpr(bwHealExpr(c));
      if (r.invalid) return;
      const cap = bwHealCap(ch, c),
        n = Math.min(cap, Math.max(0, r.total));
      pushLog({
        label: 'Blutstillung (Verbündeter)',
        total: n,
        detail:
          r.detail +
          (n < r.total ? ' · Blutpreis: höchstens ' + cap : '') +
          ' · Reichweite und Ziel durch SL bestätigen.',
        cid: ch.id
      });
      /* PO 27.12.: Gemeinsamer Puls rechnet die App, sobald das Ziel feststeht; mit Blutpreis bezahlte Heilung zählt nicht */
      const puls = c.lv('bw') >= 6 && c.subOf('bw') === 'life' && cap === Infinity ? Math.max(1, c.mod.con + c.pb) : 0;
      healPrompt(ch, n, 'Blutstillung', false, { allowSelf: false, puls });
    }
  },
  {
    id: 'bwself',
    n: 'Blutstillung (selbst)',
    cost: 'b',
    res: 'blood',
    extraRes: 'bwself',
    extraN: 1,
    when: (c) => c.lv('bw'),
    sub: (c) => bwHealSub(c) + ' · 1× pro kurzer Rast',
    run: (ch, c) => tHealSelf(ch, c, bwHealExpr(c), 'Blutstillung (selbst)', false, 0, bwHealCap(ch, c))
  },
  {
    id: 'bwfaden',
    n: 'Roter Faden',
    cost: 'b',
    res: 'blood',
    when: (c) => c.lv('bw') >= 2,
    run: (ch, c) => {
      hxMarkAsk(ch, 'bw', 'Roter Faden');
      tLog(
        'Roter Faden',
        'Kreatur in 18 m markiert: +' +
          bwThreadN(c) +
          RW_DIE(c.lv('bw')) +
          ' nekrotisch einmal pro Zug (im Trefferdialog wählbar).'
      );
    }
  },
  {
    /* NT-98: Faden und Marke dürfen nach 0 TP des Ziels kostenlos weiter – bisher kostete jedes Versetzen eine Nutzung */
    id: 'bwfadenmove',
    n: 'Roten Faden übertragen',
    cost: 'b',
    when: (c) => c.lv('bw') >= 2 && (+c.char.play.res?.blood || 0) > 0,
    sub: 'kostenlos, wenn das markierte Ziel auf 0 TP fiel',
    run: (ch) => {
      hxMarkAsk(ch, 'bw', 'Roter Faden');
      tLog('Roter Faden', 'Auf eine andere Kreatur in 18 m übertragen, keine Blutladung verbraucht.');
    }
  },
  {
    id: 'bwsense',
    n: 'Blutsinn',
    cost: 'b',
    res: 'blood',
    when: (c) => c.lv('bw') >= 7,
    run: () => tLog('Blutsinn', '1 Minute: Kreaturen mit Blut in 9 m wahrnehmen.')
  },
  {
    id: 'bwbann',
    n: 'Aderbann',
    cost: 'a',
    res: 'blood',
    when: (c) => c.lv('bw') >= 9,
    sub: (c) => 'KON-RW SG ' + (8 + c.pb + c.mod.con),
    check: hxBusy,
    run: (ch, c) => {
      const P = ch.play;
      if (P.conc) endConc(P);
      P.conc = { id: 'bwbann', name: 'Aderbann' };
      saveCond({
        label: 'Aderbann',
        spell: 'bwbann',
        ab: 'KON',
        dc: 8 + c.pb + c.mod.con,
        conds: ['restrained'],
        dur: 'min',
        fx: '1 Minute, neuer Rettungswurf am Ende jedes Zuges' + bwWeak(ch, c),
        okFx: 'nichts passiert',
        tail: 'Konzentration'
      });
    }
  },
  {
    id: 'bwspell',
    n: 'Blutbann',
    cost: 'r',
    res: 'bloodbann',
    extraRes: 'blood',
    extraN: 2,
    when: (c) => c.lv('bw') >= 15,
    sub: '2 Blutladungen · SL bestätigt Auslöser',
    check: () =>
      slAtTable() || confirm('Blutbann: Wirkt eine Kreatur in 18 m gerade einen Zauber?')
        ? null
        : 'Auslöser nicht bestätigt.',
    /* Audit 27.12.: Der Rettungswurf geht wie beim Einspruch des Bannrichters an die SL */
    run: (ch, c) => {
      const dc = 8 + c.pb + c.mod.con;
      tLog(
        'Blutbann',
        'Zaubernde Kreatur: KON-Rettungswurf SG ' +
          dc +
          ', bei Misserfolg scheitert der Zauber. Zwei Blutladungen verbraucht.'
      );
      if (onlineFight())
        saveCond({ label: 'Blutbann', ab: 'KON', dc, conds: [], fx: 'der Zauber scheitert', okFx: 'der Zauber wirkt' });
    }
  },
  {
    id: 'fkmark',
    n: 'Fluchmarke setzen',
    cost: 'b',
    res: 'mark',
    when: (c) => c.lv('fk'),
    sub: (c) => (c.lv('fk') >= 11 ? '+2' : '+1') + RW_DIE(c.lv('fk')) + ' pro Zug',
    run: (ch, c) => {
      hxMarkAsk(ch, 'fk', 'Fluchmarke');
      tLog(
        'Fluchmarke',
        'Kreatur in 18 m markiert (+' +
          (c.lv('fk') >= 11 ? 2 : 1) +
          RW_DIE(c.lv('fk')) +
          ' im Trefferdialog, kritisch ab 19 ab Stufe 3).'
      );
    }
  },
  {
    id: 'fkmove',
    n: 'Fluchmarke versetzen',
    cost: 'b',
    when: (c) => c.lv('fk') && c.lv('fk') < 20 && (+c.char.play.res?.mark || 0) > 0,
    sub: 'kostenlos, wenn das markierte Ziel auf 0 TP fiel',
    run: (ch) => {
      hxMarkAsk(ch, 'fk', 'Fluchmarke');
      tLog('Fluchmarke', 'Auf eine andere Kreatur versetzt, keine Nutzung verbraucht.');
    }
  },
  {
    id: 'fkmark20',
    n: 'Fluchmarke setzen',
    cost: 'b',
    when: (c) => c.lv('fk') >= 20,
    run: (ch) => {
      hxMarkAsk(ch, 'fk', 'Fluchmarke');
      tLog('Fluchmarke', 'Kreatur markiert.');
    }
  },
  {
    /* Audit 27.12.: «Springende Marke» stand nur im Text und kostete über «versetzen» die Bonusaktion */
    id: 'fkjump',
    n: 'Springende Marke',
    cost: 'r',
    when: (c) => c.lv('fk') >= 13,
    sub: 'Markiertes Ziel fällt auf 0 TP: neue Kreatur in 9 m, keine Nutzung',
    run: (ch) => {
      hxMarkAsk(ch, 'fk', 'Springende Marke');
      tLog('Springende Marke', 'Die Fluchmarke springt auf eine Kreatur in 9 m über.');
    }
  },
  /* Spezies */
  {
    id: 'breath',
    n: 'Odemwaffe',
    cost: 'a',
    attackReplace: true,
    res: 'breath',
    when: (c) => c.char.species === 'dragonborn',
    check: (ch, c) =>
      !dragonBreathType(ch)
        ? 'Wähle zuerst gültige Drachenahnen.'
        : turnSt(ch).atk > 0 && turnSt(ch).atk < c.attacksPer && turnSt(ch).breathSub
          ? 'Nur eine Odemwaffe pro Angriffsaktion.'
          : null,
    sub: (c) =>
      step(1, [
        [5, 2],
        [11, 3],
        [17, 4]
      ])(c.level) +
      'W10 · ' +
      (dragonBreathType(c.char) || 'Schadensart fehlt') +
      ' · ersetzt einen Angriff · GES-RW SG ' +
      (8 + c.mod.con + c.pb),
    run: (ch, c) =>
      tSave(
        step(1, [
          [5, 2],
          [11, 3],
          [17, 4]
        ])(c.level) + 'W10',
        'Odemwaffe',
        'GES',
        8 + c.mod.con + c.pb,
        true,
        dragonBreathType(ch),
        25 /* F4-2: Fläche, nicht nur das gewählte Ziel */
      )
  },
  {
    id: 'dflight',
    n: 'Drachenflug',
    cost: 'b',
    res: 'dflight',
    when: (c) => c.char.species === 'dragonborn' && c.level >= 5,
    run: () => tLog('Drachenflug', '10 Minuten Flugbewegung.')
  },
  {
    id: 'adren',
    n: 'Adrenalinschub',
    cost: 'b',
    res: 'adr',
    when: (c) => c.char.species === 'orc',
    sub: (c) => 'Spurt + ' + c.pb + ' temp. TP',
    run: (ch, c) => {
      turnSt(ch).mvMax += c.speed;
      ch.play.temp = Math.max(ch.play.temp || 0, c.pb);
      tLog('Adrenalinschub', 'Spurt und ' + c.pb + ' temporäre TP.');
    }
  },
  {
    id: 'stonec',
    n: 'Steingespür',
    cost: 'b',
    res: 'stone',
    when: (c) => c.char.species === 'dwarf',
    run: () => tLog('Steingespür', '10 Minuten Erschütterungssinn 18 m auf Stein.')
  },
  {
    id: 'large',
    n: 'Grosse Gestalt',
    cost: 'b',
    res: 'large',
    when: (c) => c.char.species === 'goliath' && c.level >= 5,
    run: () => tLog('Grosse Gestalt', '10 Minuten gross, Vorteil auf Stärkewürfe, +3 m Bewegung.')
  },
  {
    id: 'gcloud',
    n: 'Wolkenschritt',
    cost: 'b',
    res: 'giant',
    when: (c) => c.char.species === 'goliath' && c.char.speciesChoice === 'cloud',
    run: () => tLog('Wolkenschritt', 'Teleport bis 9 m.')
  },
  {
    id: 'gstone',
    n: 'Steinausdauer',
    cost: 'r',
    res: 'giant',
    when: (c) => c.char.species === 'goliath' && c.char.speciesChoice === 'stone',
    sub: (c) => '1W12' + sgn(c.mod.con),
    run: (ch, c) =>
      hitLess(tRoll('1W12' + sgn(c.mod.con).replace('−', '-'), 'Steinausdauer (Schaden verringern)'), 'Steinausdauer')
  },
  {
    id: 'gstorm',
    n: 'Sturmdonner',
    cost: 'r',
    res: 'giant',
    when: (c) => c.char.species === 'goliath' && c.char.speciesChoice === 'storm',
    run: () => tRoll('1W8', 'Sturmdonner (Schallschaden)')
  },
  {
    id: 'spores',
    n: 'Sporenwolke',
    cost: 'b',
    res: 'spores',
    when: (c) => c.char.species === 'mykori',
    check: () => (S.sa || S.dp || S.sc ? 'Schliesse zuerst den laufenden Dialog ab.' : null),
    sub: (c) => 'Bis zu zwei Ziele in 3 m: KON-RW SG ' + (8 + c.mod.con + c.pb) + ' oder vergiftet',
    /* PO 24./26.12.: Rettungswürfe von Gegnern macht die SL, auch bei Volksmerkmalen */
    run: (ch, c) =>
      saveCond({
        label: 'Sporenwolke',
        ab: 'KON',
        dc: 8 + c.mod.con + c.pb,
        conds: ['poisoned'],
        dur: 'end',
        areaMax: 2,
        fx: 'bis zum Ende des nächsten Zuges von ' + (ch.name || 'dir'),
        okFx: 'nichts passiert'
      })
  },
  {
    id: 'vstep',
    n: 'Schattenschritt',
    cost: 'b',
    res: 'vstep',
    when: (c) => c.char.species === 'vesperkin',
    run: (ch) => {
      if (!offTurn()) turnSt(ch).hxNight = true;
      tLog(
        'Schattenschritt',
        'Teleport bis 9 m von Dunkel zu Dunkel. Nachtjäger: Dein nächster Angriff in diesem Zug hat Vorteil.'
      );
    }
  },
  {
    id: 'stonef',
    n: 'Steinwerdung',
    cost: 'r',
    res: 'stoneform',
    when: (c) => c.char.species === 'steinblut',
    run: () => tLog('Steinwerdung', 'Resistenz gegen diesen Schaden (ausser psychischem): Wähle beim Eintragen «Halb».')
  },
  /* weitere ✦-Unterklassen */
  {
    id: 'xahnenschild',
    n: 'Ahnenschild',
    cost: 'f',
    when: (c) => c.lv('bar') >= 3 && c.subOf('bar') === 'ahnen',
    run: (ch, c) =>
      tLog(
        'Ahnenschild',
        'Verbündeter in 9 m: ' +
          (c.lv('bar') >= 16 ? 4 : c.lv('bar') >= 9 ? 3 : 2) +
          ' + ' +
          c.mod.con +
          ' temporäre TP.'
      )
  },
  {
    id: 'xsippe',
    n: 'Sippenruf',
    cost: 'r',
    res: 'sippe',
    when: (c) => c.lv('bar') >= 6 && c.subOf('bar') === 'ahnen',
    run: (ch, c) => tLog('Sippenruf', 'Verbündeter wiederholt den Rettungswurf mit +' + c.mod.con + '.')
  },
  {
    id: 'xfelswurf',
    n: 'Felswurf',
    cost: 'b',
    res: 'felswurf',
    when: (c) => c.lv('bar') >= 6 && c.subOf('bar') === 'koloss',
    run: (ch, c) =>
      tRoll(
        '2W8+' + (c.lv('bar') >= 16 ? 4 : c.lv('bar') >= 9 ? 3 : 2),
        'Felswurf (Wucht, STÄ-RW SG ' + (8 + c.pb + c.mod.str) + ' oder liegend)'
      )
  },
  {
    id: 'xbeben',
    n: 'Bebenstoss',
    cost: 'b',
    when: (c) => c.lv('bar') >= 10 && c.subOf('bar') === 'koloss',
    run: (ch, c) =>
      tSave('2W6', 'Bebenstoss (bei Misserfolg auch liegend)', 'GES', 8 + c.pb + c.mod.str, false, 'Wucht', 25)
  },
  {
    id: 'xmaske',
    n: 'Maskenwechsel',
    cost: 'b',
    when: (c) => c.lv('brd') >= 3 && c.subOf('brd') === 'masken',
    run: (ch, c) => tLog('Maskenwechsel', 'Heldin, Narr oder Herrscherin – 10 Minuten.')
  },
  {
    id: 'xbuehne',
    n: 'Bühnenwechsel',
    cost: 'r',
    res: 'insp',
    when: (c) => c.lv('brd') >= 6 && c.subOf('brd') === 'masken',
    run: (ch, c) => tLog('Bühnenwechsel', 'Platztausch mit einem Verbündeten in 9 m.')
  },
  {
    id: 'xfinale',
    n: 'Grosses Finale',
    cost: 'a',
    res: 'finale',
    when: (c) => c.lv('brd') >= 14 && c.subOf('brd') === 'masken',
    run: (ch, c) =>
      saveCond({
        label: 'Grosses Finale',
        ab: 'WEI',
        dc: c.spell.dc,
        conds: ['charmed', 'incapacitated'],
        fx: 'bis zum Ende deines nächsten Zuges',
        dur: 'end',
        areaMax: 25,
        tail: 'Verbündete in 9 m erhalten je einen Inspirationswürfel'
      })
  },
  {
    id: 'xcrescendo',
    resN: 3,
    n: 'Crescendo',
    cost: 'b',
    res: 'takt',
    when: (c) => c.lv('brd') >= 14 && c.subOf('brd') === 'klingentakt',
    run: (ch, c) => tLog('Crescendo', 'Angriff gegen bis zu drei Kreaturen, je +3W6 Schall bei Treffer.')
  },
  {
    id: 'xgezeiten',
    n: 'Gezeitenschub',
    cost: 'a',
    res: 'cd',
    when: (c) => c.lv('cle') >= 3 && c.subOf('cle') === 'tide',
    check: hxBusy,
    sub: (c) => 'STÄ-RW SG ' + c.spell.dc + ' · 2W8+' + c.lv('cle') + ' Wucht, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Gezeitenschub',
        expr: '2W8+' + c.lv('cle'),
        ab: 'STÄ',
        dc: c.spell.dc,
        half: true,
        type: 'Wucht',
        areaMax: 25,
        tail: 'Kreaturen deiner Wahl in 9 m; bei Misserfolg 3 m verschoben (SL).'
      })
  },
  {
    id: 'xkrone',
    n: 'Donnerkrone',
    cost: 'b',
    res: 'cd',
    when: (c) => c.lv('cle') >= 3 && c.subOf('cle') === 'sturmkrone',
    run: (ch, c) => tSave((c.lv('cle') >= 10 ? 3 : 2) + 'W6', 'Donnerkrone', 'GES', c.spell.dc, false, 'Blitz')
  },
  {
    id: 'xthron',
    n: 'Sturmthron',
    cost: 'b',
    res: 'thron',
    when: (c) => c.lv('cle') >= 17 && c.subOf('cle') === 'sturmkrone',
    run: (ch, c) => tLog('Sturmthron', '1 Minute Flug 18 m.')
  },
  {
    id: 'xglutsegen',
    n: 'Glutsegen',
    cost: 'a',
    res: 'cd',
    when: (c) => c.lv('cle') >= 3 && c.subOf('cle') === 'esse',
    run: (ch, c) => tLog('Glutsegen', 'Waffe +1W4 Feuer oder Rüstung mit Feuerresistenz – 1 Stunde.')
  },
  {
    id: 'xfunken',
    n: 'Funkenflug',
    cost: 'r',
    res: 'funken',
    when: (c) => c.lv('cle') >= 6 && c.subOf('cle') === 'esse',
    run: (ch, c) => tRoll('1W8+' + Math.max(0, c.mod.wis), 'Funkenflug (Feuer)')
  },
  {
    id: 'xschnuppe',
    n: 'Sternschnuppe',
    cost: 'r',
    res: 'schnuppe',
    when: (c) => c.lv('dru') >= 6 && c.subOf('dru') === 'sternspur',
    run: (ch, c) => tRoll('2W6', 'Sternschnuppe (gleissend, Nachteil auf den Angriff)')
  },
  {
    id: 'xriss',
    n: 'Himmelsriss',
    cost: 'a',
    res: 'riss',
    when: (c) => c.lv('dru') >= 14 && c.subOf('dru') === 'sternspur',
    run: (ch, c) => tSave('8W8', 'Himmelsriss (bei Misserfolg auch blind)', 'KON', c.spell.dc, true, 'gleissend', 25)
  },
  {
    id: 'xlageblick',
    n: 'Lageblick',
    cost: 'b',
    when: (c) => c.lv('fig') >= 7 && c.subOf('fig') === 'feldkunst',
    run: (ch, c) => tLog('Lageblick', 'RK und TP des Ziels im Vergleich zu deinen.')
  },
  {
    id: 'xgegenzug',
    n: 'Gegenzug',
    cost: 'r',
    res: 'taktik',
    when: (c) => c.lv('fig') >= 15 && c.subOf('fig') === 'feldkunst',
    run: (ch, c) => tLog('Gegenzug', 'Angriff gegen den Angreifer.')
  },
  {
    id: 'xschild',
    n: 'Schildzeichen',
    cost: 'r',
    res: 'arkan',
    when: (c) => c.lv('fig') >= 3 && c.subOf('fig') === 'arkanklinge',
    run: (ch, c) => tLog('Schildzeichen', '+4 RK gegen diesen Angriff.')
  },
  {
    id: 'xsprung',
    n: 'Sprungzeichen',
    cost: 'b',
    res: 'arkan',
    when: (c) => c.lv('fig') >= 3 && c.subOf('fig') === 'arkanklinge',
    run: (ch, c) => tLog('Sprungzeichen', 'Teleport bis 6 m.')
  },
  {
    id: 'xschneide',
    n: 'Zeichen der Schneide',
    cost: 'b',
    res: 'arkan',
    when: (c) => c.lv('fig') >= 3 && c.subOf('fig') === 'arkanklinge',
    run: (ch, c) => tLog('Zeichen der Schneide', '1 Minute: +1W6 Energie pro Treffer (im Trefferdialog wählbar).')
  },
  ...[
    ['pull', 'ziehen'],
    ['prone', 'umwerfen']
  ].map(([k, n]) => ({
    id: 'xpeitsche_' + k,
    n: 'Wasserpeitsche – ' + n,
    cost: 'f',
    active: true,
    when: (c) =>
      c.lv('mon') >= 3 && c.subOf('mon') === 'water' && (hxWhipFree(c.char, c) || hxResLeft(c.char, c, 'focus') > 0),
    check: (ch, c) => {
      const t = turnSt(ch);
      return (
        hxBusy() ||
        (offTurn() ? 'Nur in deinem Zug.' : null) ||
        (inFight(ch) && tLeft(ch, 'a') <= 0 && !(t.atk > 0 && t.atk < c.attacksPer) ? 'Kein Angriff mehr übrig.' : null)
      );
    },
    sub: (c) =>
      (hxWhipFree(c.char, c) ? 'ohne Kosten' : '1 Fokuspunkt') +
      ' · waffenloser Schlag bis 9 m, bei Treffer STÄ-RW SG ' +
      (8 + c.pb + c.mod.wis),
    run: (ch, c) => {
      if (hxWhipFree(ch, c)) onceMark(ch, 'whip');
      else ch.play.res.focus = (+ch.play.res.focus || 0) + 1;
      weaponAttack(ch, 0, { whip: k });
    }
  })),
  {
    id: 'xstrudel',
    n: 'Strudel',
    cost: 'a',
    res: 'focus',
    resN: 2,
    when: (c) => c.lv('mon') >= 11 && c.subOf('mon') === 'water',
    check: hxBusy,
    sub: (c) => '2 Fokus · STÄ-RW SG ' + (8 + c.pb + c.mod.wis) + ' · 4W10 Wucht, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Strudel',
        expr: '4W10',
        ab: 'STÄ',
        dc: 8 + c.pb + c.mod.wis,
        half: true,
        type: 'Wucht',
        areaMax: 25,
        tail: 'Kreaturen in 3 m; bei Misserfolg festgesetzt bis zum Ende deines nächsten Zuges (SL).'
      })
  },
  {
    id: 'xnwind',
    n: 'Nachtwindgestalt',
    cost: 'b',
    res: 'focus',
    when: (c) => c.lv('mon') >= 6 && c.subOf('mon') === 'nachtwind',
    run: (ch, c) => tLog('Nachtwindgestalt', 'Durch Kreaturen bewegen, keine Gelegenheitsangriffe, +3 m.')
  },
  {
    id: 'xatem',
    n: 'Ruhiger Atem',
    cost: 'b',
    res: 'focus',
    when: (c) => c.lv('mon') >= 3 && c.subOf('mon') === 'waage',
    run: (ch, c) =>
      tRoll(
        '1W' +
          (c.lv('mon') >= 17 ? 12 : c.lv('mon') >= 11 ? 10 : c.lv('mon') >= 5 ? 8 : 6) +
          '+' +
          Math.max(0, c.mod.wis),
        'Ruhiger Atem (temporäre TP)'
      )
  },
  {
    id: 'xschuld',
    n: 'Schuldspruch',
    cost: 'b',
    res: 'pcd',
    when: (c) => c.lv('pal') >= 3 && c.subOf('pal') === 'unnachgiebig',
    run: (ch, c) =>
      tLog('Schuldspruch', '1 Minute: +' + c.pb + ' Schaden einmal pro Zug gegen das Ziel (im Trefferdialog wählbar).')
  },
  {
    id: 'xjahr',
    n: 'Jahreszeiten des Hains',
    cost: 'b',
    res: 'pcd',
    when: (c) => c.lv('pal') >= 3 && c.subOf('pal') === 'hain',
    run: (ch, c) => tLog('Jahreszeiten des Hains', 'Frühling, Sommer, Herbst oder Winter – 1 Minute.')
  },
  {
    id: 'xfalle',
    n: 'Fallensteller',
    cost: 'b',
    res: 'falle',
    when: (c) => c.lv('ran') >= 3 && c.subOf('ran') === 'daemmer',
    run: (ch, c) =>
      tLog(
        'Fallensteller',
        'Falle gelegt: GES-RW SG ' +
          c.spell.dc +
          ', ' +
          (c.lv('ran') >= 11 ? 4 : 2) +
          'W6 Stich und festgesetzt bis zum Ende seines nächsten Zuges.'
      )
  },
  {
    id: 'xnebel',
    n: 'Pfad im Nebel',
    cost: 'b',
    res: 'nebelpfad',
    when: (c) => c.lv('ran') >= 15 && c.subOf('ran') === 'daemmer',
    run: (ch, c) => tLog('Pfad im Nebel', 'Teleport bis 9 m.')
  },
  {
    id: 'xchallenge',
    n: 'Herausforderung',
    cost: 'b',
    when: (c) => c.lv('rog') >= 3 && c.subOf('rog') === 'duellant',
    run: (ch, c) =>
      tLog('Herausforderung', '1 Minute: Hinterhältiger Angriff ohne Vorteil, solange du allein mit dem Ziel stehst.')
  },
  {
    id: 'xriposte',
    n: 'Riposte',
    cost: 'r',
    when: (c) => c.lv('rog') >= 9 && c.subOf('rog') === 'duellant',
    run: (ch, c) => tLog('Riposte', 'Angriff gegen den Angreifer.')
  },
  {
    id: 'xtrugbild',
    n: 'Täuschungsbild',
    cost: 'b',
    res: 'trug',
    when: (c) => c.lv('rog') >= 3 && c.subOf('rog') === 'trugbild',
    run: (ch, c) => tLog('Täuschungsbild', 'Trugbild in 9 m für 1 Minute.')
  },
  {
    id: 'xdschritt',
    n: 'Doppelgängerschritt',
    cost: 'r',
    res: 'trug',
    when: (c) => c.lv('rog') >= 9 && c.subOf('rog') === 'trugbild',
    run: (ch, c) => tLog('Doppelgängerschritt', 'Platztausch mit dem Trugbild – der Angriff verfehlt.')
  },
  {
    id: 'xchaosschild',
    resN: 2,
    n: 'Chaosschild',
    cost: 'r',
    res: 'sp',
    when: (c) => c.lv('sor') >= 14 && c.subOf('sor') === 'chaos',
    run: (ch, c) => tRoll('1W6', 'Chaosschild (4–6: verfehlt)')
  },
  {
    id: 'xwachtraum',
    resN: 2,
    n: 'Wachtraum',
    cost: 'r',
    res: 'sp',
    when: (c) => c.lv('sor') >= 6 && c.subOf('sor') === 'traum',
    run: (ch, c) => tLog('Wachtraum', 'Angreifer: WEI-RW SG ' + c.spell.dc + ' oder der Angriff verfehlt.')
  },
  {
    id: 'xgunst',
    n: 'Gunst des Hofes',
    cost: 'b',
    res: 'gunst',
    when: (c) => c.lv('wlk') >= 3 && c.subOf('wlk') === 'daemmerhof',
    run: (ch, c) => tLog('Gunst des Hofes', 'Verbündeter +1W6 auf den nächsten W20 – oder Feind Nachteil.')
  },
  {
    id: 'xabwehr',
    n: 'Höfliche Abwehr',
    cost: 'r',
    res: 'abwehr',
    when: (c) => c.lv('wlk') >= 6 && c.subOf('wlk') === 'daemmerhof',
    run: (ch, c) => tLog('Höfliche Abwehr', 'Angreifer: CHA-RW SG ' + c.spell.dc + ' oder anderes Ziel.')
  },
  /* Vollmond (PO 25.12.): Mondlicht schlägt einmal pro Zug nach, wenn ein Zauber Schaden gemacht hat */
  {
    id: 'xvollmond',
    n: 'Vollmond',
    cost: 'f',
    when: (c) => c.lv('sor') >= 3 && c.subOf('sor') === 'moon' && !offTurn() && !onceUsed(c.char, 'xvollmond'),
    sub: (c) => '+' + Math.max(1, c.mod.cha) + ' gleissend, nachdem dein Zauber Schaden gemacht hat (Phase Vollmond)',
    run: (ch, c) => {
      onceMark(ch, 'xvollmond');
      const n = Math.max(1, c.mod.cha);
      pushLog({ label: 'Vollmond', total: n, detail: n + ' gleissender Schaden', cid: ch.id });
      if (S.tgt && onlineFight()) applyPrompt(S.tgt, n, 'Vollmond', '', null, null, 'Gleissend');
      else
        dmgTgtAsk(
          'Vollmond: ' + n + ' Schaden',
          (k) => k && applyPrompt(k, n, 'Vollmond', '', null, null, 'Gleissend')
        );
    }
  },
  {
    id: 'xecho',
    n: 'Echo der Tiefe',
    cost: 'b',
    res: 'echo',
    when: (c) => c.lv('wlk') >= 3 && c.subOf('wlk') === 'tiefe',
    run: (ch, c) => tLog('Echo der Tiefe', 'WEI-RW SG ' + c.spell.dc + ' oder Nachteil auf den nächsten Angriff.')
  },
  {
    id: 'xfaden',
    n: 'Schicksalsfaden',
    cost: 'r',
    res: 'faden',
    when: (c) => c.lv('wiz') >= 3 && c.subOf('wiz') === 'schicksal',
    run: (ch, c) => tRoll(c.lv('wiz') >= 10 ? '1W10' : '1W6', 'Schicksalsfaden (± auf einen W20)')
  },
  {
    id: 'xsternschrift',
    n: 'Sternenschrift',
    cost: 'b',
    res: 'sternschrift',
    when: (c) => c.lv('rk') >= 3 && c.subOf('rk') === 'stern',
    run: (ch, c) => tLog('Sternenschrift', 'Verbündeter addiert 1 Runenwürfel zum nächsten W20.')
  },
  {
    id: 'xdornsiegel',
    n: 'Dornensiegel',
    cost: 'b',
    res: 'blood',
    when: (c) => c.lv('bw') >= 3 && c.subOf('bw') === 'dorn',
    check: hxBusy,
    sub: (c) => 'GES-RW SG ' + (8 + c.pb + c.mod.con) + ' · 2' + RW_DIE(c.lv('bw')) + ' Stich, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Dornensiegel',
        expr: '2' + RW_DIE(c.lv('bw')),
        ab: 'GES',
        dc: 8 + c.pb + c.mod.con,
        half: true,
        type: 'Stich',
        areaMax: 25,
        tail:
          'Kreis von 3 m für 1 Minute, schwieriges Gelände. Wer ihn betritt oder darin beginnt: 1' +
          RW_DIE(c.lv('bw')) +
          ' Stich.'
      })
  },
  {
    id: 'masuit',
    n: 'Schlachtanzug',
    cost: 'b',
    res: 'masuit',
    when: (c) => c.lv('ma') >= 14 && c.subOf('ma') === 'combat',
    run: (ch) => {
      fxSet(ch.play, 'maSuit', true);
      tLog('Schlachtanzug', '1 Minute: +2 RK; Resistenz gegen Wucht, Stich und Hieb (SL).');
    }
  },
  {
    id: 'xgegenfluch',
    n: 'Gegenfluch',
    cost: 'r',
    res: 'gegenfluch',
    when: (c) => c.lv('fk') >= 6 && c.subOf('fk') === 'dornen',
    run: (ch, c) => tLog('Gegenfluch', 'Verbündeter hat Vorteil auf den Rettungswurf.')
  },
  {
    id: 'xdrohne',
    n: 'Drohnenangriff',
    cost: 'b',
    when: (c) => c.lv('ma') >= 3 && c.subOf('ma') === 'schwarm',
    check: (ch, c) => hxBusy(ch) || (hxDrones(ch, c) < 1 ? 'Keine Drohne mehr einsatzbereit.' : null),
    sub: (c) =>
      Math.min(c.lv('ma') >= 10 ? 2 : 1, hxDrones(c.char, c)) +
      ' × Angriff ' +
      sgn(c.pb + c.mod.int) +
      ' · 1W6 ' +
      sgn(c.mod.int) +
      ' Stich',
    run: (ch, c) =>
      spellAttack(
        ch,
        { name: 'Drohne', id: 'ma_drone' },
        Math.min(c.lv('ma') >= 10 ? 2 : 1, hxDrones(ch, c)),
        '1W6' + sgn(c.mod.int).replace('−', '-'),
        '',
        'Stich',
        c.pb + c.mod.int,
        { kind: 'attack:int:ranged', dtype: 'Stich' }
      )
  },
  {
    id: 'xschutzschwarm',
    n: 'Schutzschwarm',
    cost: 'r',
    res: 'drohnen',
    when: (c) => c.lv('ma') >= 6 && c.subOf('ma') === 'schwarm',
    run: (ch, c) => {
      tRoll('1W10+' + Math.max(0, c.mod.int), 'Schutzschwarm (Schaden verringern)');
      hxShield(ch, 'Schutzschwarm');
    }
  }
];
/* Zähes Fell: jede Schadensart ausser psychisch und Energie */
const URHAUT_DT = [
  'Wucht',
  'Stich',
  'Hieb',
  'Feuer',
  'Kälte',
  'Blitz',
  'Säure',
  'Gift',
  'Schall',
  'Nekrotisch',
  'Gleissend'
];
XA.urhautRes = (t, a, p, ch) => {
  if (!ch?.play?.fx?.urhaut || !URHAUT_DT.includes(a)) return;
  ch.play.fx.urhaut = a;
  orbPrompt('');
  tLog('Zähes Fell', 'Resistenz gegen ' + a + ', solange die Urhaut anhält.');
  commitChar(ch);
};
/* Läuft schon eine Auswertung? Dann kommt die Fähigkeit danach */
function hxBusy() {
  return S.sa || S.dp || S.sc || S.sv ? 'Schliesse zuerst den laufenden Dialog ab.' : null;
}
function hxResLeft(ch, c, k) {
  const r = c.res.find((x) => x.k === k),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  return u === null ? 0 : r.max - u;
}
const hxDrones = (ch, c) => hxResLeft(ch, c, 'drohnen');
/* Fliessendes Wasser 17: einmal pro Zug kostet die Wasserpeitsche nichts */
const hxWhipFree = (ch, c) => c.lv('mon') >= 17 && !onceUsed(ch, 'whip');
/* [id, Name, Kosten, Kurzzeile, Erklärung (ⓘ im Aktionsmenü, Rückmeldung 1.12.)] */
const STD_ACTIONS = [
  [
    'dash',
    'Spurt',
    'a',
    'Zusätzliche Bewegung',
    'Du erhältst für diesen Zug zusätzliche Bewegung in Höhe deiner Bewegungsrate. Mit 9 m Bewegungsrate kommst du also bis 18 m weit.'
  ],
  [
    'disengage',
    'Rückzug',
    'a',
    'Keine Gelegenheitsangriffe',
    'Bis zum Ende dieses Zugs löst deine Bewegung keine Gelegenheitsangriffe aus. So kannst du dich von Gegnern direkt neben dir lösen, ohne dass sie dich beim Weggehen angreifen.'
  ],
  [
    'dodge',
    'Ausweichen',
    'a',
    'Angriffe gegen dich mit Nachteil, Vorteil auf GES-RW',
    'Bis zum Beginn deines nächsten Zugs haben Angriffe gegen dich Nachteil, wenn du den Angreifer siehst, und du hast Vorteil auf Geschicklichkeitsrettungswürfe. Die Wirkung endet vorher, wenn du kampfunfähig wirst oder deine Bewegungsrate 0 ist.'
  ],
  [
    'help',
    'Helfen',
    'a',
    'Verbündeter erhält Vorteil',
    'Du unterstützt einen Verbündeten. Bei einer Probe: Du nennst eine Fertigkeit oder ein Werkzeug, in dem du geübt bist; sein nächster Wurf damit hat Vorteil. Bei einem Angriff: Du lenkst einen Feind in 1,5 m von dir ab; der nächste Angriffswurf eines Verbündeten gegen ihn hat Vorteil. Beides gilt bis zum Beginn deines nächsten Zugs.'
  ],
  [
    'hide',
    'Verstecken',
    'a',
    'Heimlichkeit SG 15',
    'Du würfelst Geschicklichkeit (Heimlichkeit) gegen SG 15. Dafür musst du stark verdeckt oder hinter mindestens drei Viertel Deckung sein und darfst von keinem Gegner gesehen werden. Gelingt es, bist du unsichtbar, bis du lauter als flüsternd bist, angreifst, einen Zauber mit verbaler Komponente wirkst oder ein Gegner dich findet. Dein Ergebnis ist der SG, um dich zu finden.'
  ],
  [
    'influence',
    'Beeinflussen',
    'a',
    'Charisma- oder Weisheitswurf',
    'Du versuchst, eine Kreatur zu etwas zu bewegen: mit Charisma (Täuschen, Einschüchtern, Auftreten oder Überzeugen) oder mit Weisheit (Mit Tieren umgehen). Die SL entscheidet, ob die Kreatur bereit ist, zögert oder ablehnt; der SG ist meist 15 oder ihr Intelligenzwert, je nachdem, was höher ist.'
  ],
  [
    'search',
    'Suchen',
    'a',
    'Weisheitswurf (Wahrnehmung …)',
    'Du suchst etwas, das nicht offensichtlich ist, mit einem Weisheitswurf: Motiv erkennen (Absichten einer Kreatur), Heilkunde (Krankheit, Todesursache), Wahrnehmung (versteckte Kreatur oder Gegenstand) oder Überlebenskunst (Spuren, Nahrung).'
  ],
  [
    'study',
    'Studieren',
    'a',
    'Intelligenzwurf (Nachforschungen …)',
    'Du denkst nach oder untersuchst etwas genauer, mit einem Intelligenzwurf: Arkane Kunde (Magie), Geschichte (Legenden, Ereignisse), Nachforschungen (Hinweise, Mechanismen), Naturkunde (Tiere, Pflanzen, Wetter) oder Religion (Götter, Rituale).'
  ],
  [
    'utilize',
    'Gegenstand benutzen',
    'a',
    '',
    'Du benutzt einen nichtmagischen Gegenstand, der eine Aktion braucht, zum Beispiel einen Mechanismus bedienen oder ein Seil festknoten. Einen Gegenstand nebenbei handhaben, etwa eine Tür öffnen oder eine Waffe ziehen, kannst du einmal pro Zug ohne Aktion.'
  ],
  [
    'ready',
    'Vorbereiten',
    'a',
    'Auslöser festlegen, Reaktion nutzen',
    'Du legst einen Auslöser fest («Wenn der Ork durch die Tür kommt …») und was du dann tust: eine Aktion oder Bewegung bis zu deiner Bewegungsrate. Tritt der Auslöser vor deinem nächsten Zug ein, führst du das als Reaktion aus oder lässt es bleiben. Ein vorbereiteter Zauber braucht Konzentration, und der Zauberplatz ist auch verbraucht, wenn du ihn nicht auslöst.'
  ]
];
/* Optional resource attached to an actual triggering action. No separate action or resource spending on rejection. */
/* Vorab-Antworten (Ja/Nein in der App, PO 3.12.): Fragen, die erst nach dem Verbrauch der Aktion kämen, stellt turnRun
   schon davor (f.pre); run liest hier die Antwort, statt zu spät zu fragen. */
let hxPre = null;
function hxAsk(key, message) {
  return hxPre && Object.prototype.hasOwnProperty.call(hxPre, key) ? hxPre[key] : window.confirm(message);
}
function hxOptionalOK(ch, c, key) {
  const r = c.res.find((x) => x.k === key),
    u = r ? validResUsed(ch.play, key, r.max) : null;
  return !!r && u !== null && u < r.max && !canAct(ch);
}
function hxPreAsk(list) {
  const out = {};
  for (const [k, m] of list || []) out[k] = window.confirm(m);
  return out;
}
function hxOptional(ch, c, key, message) {
  if (!hxOptionalOK(ch, c, key) || !hxAsk(key, message)) return false;
  ch.play.res[key] = validResUsed(ch.play, key, c.res.find((x) => x.k === key).max) + 1;
  return true;
}
const HX_GUEST_Q = 'Gastrecht: Gültigen Empfänger zusätzlich mit 1W6 + ÜB temporären TP unterstützen?';
const HX_TRUG_Q = 'Trugwechsel: Optische Verwandlung und Rückzug ohne weitere Aktion bis Zugende nutzen?';
const HX_SPREAD_Q = 'Geteilter Schwarm: Ein zweites unterschiedliches, gültiges Ziel in Reichweite befallen?';
/* «Angeschlagen» kennt nur die SL; ab Stufe 7 nennt sie es dem Vollstrecker dank Kampfblick ohne Aktion (Rückmeldung 1.12.) */
/* PO 3.12.: Für den Vollstrecker heisst angeschlagen «in diesem Kampf schon selbst mit einem Waffenangriff getroffen» */
function hxBloodyHint(c) {
  return c && c.lv('hxexec')
    ? 'Für dich heisst das: Du hast es in diesem Kampf schon selbst mit einem Waffenangriff getroffen. Die SL bestätigt.'
    : 'Das weiss die SL – frag sie.';
}
/* Henkersschlag (Scharfrichter, PO 1.12.): vorher angesagt, wirkt beim nächsten eigenen Waffenangriff dieses Zugs; verbraucht wird erst beim Wurf */
function hxStrikeLeft(ch, c) {
  const r = c.res.find((x) => x.k === 'hxe_strike'),
    u = r ? validResUsed(ch.play, 'hxe_strike', r.max) : null;
  return r && u !== null ? r.max - u : 0;
}
function hxStrikeUse(ch, c) {
  const t = turnSt(ch);
  if (!t.hxStrikeArmed) return false;
  delete t.hxStrikeArmed;
  if (canAct(ch) || hxStrikeLeft(ch, c) <= 0) return false;
  ch.play.res.hxe_strike = (+ch.play.res.hxe_strike || 0) + 1;
  return true;
}
function stdRun(ch, c, id) {
  if (id === 'dash') {
    turnSt(ch).mvMax += c.speed;
    tLog('Spurt', 'Zusätzliche Bewegung: ' + fmtM(c.speed));
  } else if (id === 'dodge') {
    ch.play.fx = ch.play.fx || {};
    ch.play.fx.dodge = Date.now();
    tLog(
      'Ausweichen',
      'Bis zu deinem nächsten Zug: Angriffe gegen dich mit Nachteil (wenn du den Angreifer siehst), Vorteil auf GES-Rettungswürfe.'
    );
    queueMe();
  } else if (id === 'hide')
    d20(c.skills.ste.val, 'Verstecken (Heimlichkeit)', { kind: 'check:dex:ste:' + c.skills.ste.prof });
  else if (id === 'search')
    d20(c.skills.prc.val, 'Suchen (Wahrnehmung)', { kind: 'check:wis:prc:' + c.skills.prc.prof });
  else if (id === 'study')
    d20(c.skills.inv.val, 'Studieren (Nachforschungen)', { kind: 'check:int:inv:' + c.skills.inv.prof });
  else if (id === 'ready') readyAsk(ch);
  else if (id === 'help') {
    tLog('Helfen', 'SL: Verbündeten bei einer Probe oder einem Angriff unterstützen.');
    if (hxOptional(ch, c, 'hxs_guest', HX_GUEST_Q)) {
      tRoll('1W6+' + c.pb, 'Gastrecht – temporäre TP für den unterstützten Verbündeten (SL, nicht stapeln)');
    }
  } else {
    const s = STD_ACTIONS.find((x) => x[0] === id);
    tLog(s[1], s[3] || '');
  }
}
/* Vorbereiten: Auslöser in eigenen Worten; tritt er ein, kostet die vorbereitete Handlung deine Reaktion. Gilt bis zum Beginn deines nächsten Zugs. */
/* Würde «Vorbereiten» jetzt im strengen Modus scheitern? Ohne Nebenwirkung; im lockeren Modus öffnet das Fenster immer. */
function readyBlock(ch) {
  if (!rule('strict')) return null;
  const why = canAct(ch);
  if (why) return ['Vorbereiten nicht möglich', 'Vorbereiten: ' + why];
  if (offTurn())
    return [
      'Nicht dein Zug',
      'Vorbereiten: Aktion und Bonusaktion gehen nur im eigenen Zug. Jetzt höchstens eine Reaktion.'
    ];
  if (inFight(ch) && tLeft(ch, 'a') <= 0)
    return [
      COST_DE.a + ' schon verbraucht',
      'Vorbereiten ist in diesem Zug nicht mehr möglich. Neuer Zug: „Neuer Zug“ oder Zugwechsel am Tisch.'
    ];
  return null;
}
function readyAsk(ch) {
  if (!ch || cur() !== ch || S.chars[ch.id] !== ch) return false;
  const o = (S.readyCtx = resolutionRef(ch));
  orbPrompt(
    '<div class="pr resolution-card"><b>Vorbereiten</b><p>Wann handelst du, und was tust du dann? Tritt der Auslöser ein, tippst du «Auslösen»: Das kostet deine Reaktion.</p>' +
      '<label class="fld"><span>Auslöser</span><input type="text" id="readyTrig" maxlength="80" placeholder="z. B. Sobald die Tür aufgeht"></label>' +
      '<label class="fld"><span>Handlung</span><input type="text" id="readyWhat" maxlength="80" placeholder="z. B. Angriff mit dem Bogen"></label>' +
      '<p class="hint">Ein Zauber wird jetzt gewirkt (der Platz ist verbraucht) und braucht bis zum Auslösen deine Konzentration.</p>' +
      '<div class="chips end"><button class="btn ghost" data-act="readyNo">Abbrechen</button><button class="btn" data-act="readyGo">Vorbereiten</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'readyGo');
  resolutionStamp(o, 'readyNo');
  setTimeout(() => {
    const el = document.getElementById('readyTrig');
    if (el) el.focus();
  }, 50);
}
function featResKey(x) {
  return 'ft_' + (x.slot === 'asi' ? 'asi' + x.lv : x.slot) + '_' + x.id;
}
function validResUsed(P, k, max) {
  const n = Number(P.res[k] ?? 0);
  return Number.isSafeInteger(n) && n >= 0 && n <= max ? n : null;
}
function arcaneSlots(ch, c) {
  const slots = [];
  for (let g = 1; g <= 2; g++) {
    const max = c.spell.slots[g - 1] || 0,
      u = Number(ch.play.slots[g] ?? 0);
    if (Number.isInteger(u) && u > 0 && u <= max) slots.push({ id: String(g), label: 'Zauberplatz Grad ' + g });
  }
  const p = c.spell.pact,
    u = Number(ch.play.pact ?? 0);
  if (p && p.lvl >= 1 && p.lvl <= 2 && Number.isInteger(u) && u > 0 && u <= p.n)
    slots.push({ id: 'pact', label: 'Paktplatz Grad ' + p.lvl });
  return slots;
}
function arcaneAsk(ch, c, k) {
  const slots = arcaneSlots(ch, c);
  if (!slots.length) {
    bannerToast('Arkaner Speicher', 'Kein verbrauchter Zauberplatz bis Grad 2.');
    return false;
  }
  const o = (S.arcanePend = { ...resolutionRef(ch), k });
  orbPrompt(
    '<div class="pr resolution-card arcane-card"><b>Arkaner Speicher</b><p>Bonusaktion · Ein verbrauchter Platz bis Grad 2. Erst die Auswahl verbraucht die Nutzung.</p><div class="chips">' +
      slots
        .map((s) => '<button class="btn" data-act="arcaneGo" data-arg="' + s.id + '">' + esc(s.label) + '</button>')
        .join('') +
      '<button class="btn ghost" data-act="arcaneGo" data-arg="x">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'arcaneGo');
  return true;
}
/* Zauber mit Grad, für den weder Gratisnutzung noch Zauber- oder Paktplatz übrig ist (gleiche Reihenfolge wie turnRun) */
function spellNoSlot(c, s) {
  if (!s.lvl) return false;
  const fr = freeRes(c, s);
  if (fr && fr.max - (+c.char.play.res[fr.k] || 0) > 0) return false;
  const ex = !(c.spell.byId || {})[s.id] && c.extraSpells.find((e) => e.id === s.id);
  if (ex && !ex.slots) return true;
  return !slotLevels(c, s).length && !pactAvail(c, s);
}
/* Die eine Fähigkeit im eigenen Zug, die genau diese Ressource verbraucht (sonst null: dann zählt der Punkt nur) */
function pipFeat(c, k) {
  const L = FEAT_ACTIONS.filter((f) => f.res === k);
  if (L.length !== 1 || L[0].cost === 'r' || (L[0].resN || 1) > 1 || L[0].extraRes) return null;
  try {
    return L[0].when(c) ? L[0] : null;
  } catch (e) {
    return null;
  }
}
/* Kurzform an der Wortgrenze statt mitten im Wort */
function cutWord(s, n) {
  const x = String(s || '');
  return x.length <= n ? x : x.slice(0, n).replace(/\s+\S*$/, '') + ' …';
}
function featureCost(text) {
  if (/Reaktion/.test(text)) return 'r';
  if (/Bonusaktion/.test(text)) return 'b';
  if (/\b(Magieaktion|Aktion)\b/.test(text)) return 'a';
  return 'f';
}

/* Alle Optionen des Helden, nach Kosten */
function turnOpts(c) {
  const ch = c.char,
    P = ch.play;
  const out = [];
  const resLeft = (k) => {
    const r = c.res.find((x) => x.k === k);
    return r ? r.max - (+P.res[k] || 0) : null;
  };
  /* Reihenfolge wie auf dem Bogen: waffenloser Schlag zuletzt */
  const ord = typeof atkOrder === 'function' ? atkOrder(c) : c.attacks.map((_, i) => i);
  ord.forEach((i) => {
    const a = c.attacks[i];
    out.push({
      id: 'atk:' + i,
      cost: 'a',
      grp: a.magicAttack ? 'Fähigkeit' : 'Angriff',
      n: a.name,
      sub: (a.magicAttack ? 'Magieaktion · je Strahl ' : '') + sgn(a.atk) + ' · ' + a.dmg + ' ' + (a.dtype || '')
    });
  });
  if (c.lv('bw') >= 6 && c.subOf('bw') === 'battle')
    out.push({
      id: 'blood:single',
      cost: 'a',
      grp: 'Angriff',
      n: 'Blutlanze – einzelner Strahl',
      sub: 'Ersetzt einen Angriff der Angriffsaktion (1× pro Angriffsaktion)'
    });
  ord.forEach((i) => {
    const a = c.attacks[i];
    if (a.melee)
      out.push({
        id: 'oa:' + i,
        cost: 'r',
        grp: 'Gelegenheitsangriff',
        n: 'Gelegenheitsangriff: ' + a.name,
        sub: sgn(a.atk)
      });
  });
  const tL = turnSt(ch).lightIdx;
  c.attacks.forEach((a, i) => {
    /* R-02 (Grossaudit): der Zusatzangriff geht nur einmal pro Zug, ob mit Kerbe oder als Bonusaktion */
    if (a.light && a.idx !== undefined && !a.thrown && tL != null && tL !== a.idx && !onceUsed(ch, 'off')) {
      const nick = a.mastery === 'nick' && !onceUsed(ch, 'nick');
      out.push({
        id: 'off:' + i,
        cost: nick ? 'f' : 'b',
        grp: 'Angriff',
        n: 'Zweitwaffe: ' + a.name,
        sub: nick ? 'Kerbe: Teil der Angriffsaktion (1× pro Zug)' : 'nach einem Angriff mit einer leichten Waffe'
      });
    }
  });
  /* Zauber */
  const seen = new Set();
  const sp = [];
  for (const info of c.spell.classes || [])
    info.always.concat(info.cantrips, info.prepared).forEach((id) => {
      if (!seen.has(id)) {
        seen.add(id);
        sp.push(id);
      }
    });
  (c.extraSpells || []).forEach((e) => {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      sp.push(e.id);
    }
  });
  /* Lean 27.12.: nach Grad und Name; ohne freien Platz grau statt Abbruch nach dem Antippen */
  const spS = sp.map((id) => ({ id, s: getSpell(id, S.hb) })).filter((x) => x.s);
  spS.sort((a, b) => a.s.lvl - b.s.lvl || cmpDe(a.s.name, b.s.name));
  spS.forEach(({ id, s }) => {
    const k = spellCost(s);
    if (!k || id === 'divine-smite') return;
    const none = spellNoSlot(c, s);
    out.push({
      id: 'sp:' + id,
      cost: k,
      grp: 'Zauber',
      n: s.name,
      sub: (s.lvl ? 'Grad ' + s.lvl : 'Zaubertrick') + (s.conc ? ' · K' : '') + (none ? ' · kein Platz frei' : ''),
      ...(none ? { empty: true } : {})
    });
  });
  /* Merkmale */
  for (const f of FEAT_ACTIONS) {
    let ok = false;
    try {
      ok = !!f.when(c);
    } catch (e) {}
    if (!ok) continue;
    if (f.id === 'fkmark' && c.lv('fk') >= 20) continue;
    let left = null;
    if (f.res) {
      const rr = c.res.find((x) => x.k === f.res);
      if (!rr) continue;
      const ru = validResUsed(P, rr.k, rr.max);
      left = ru === null ? 0 : Math.floor((rr.max - ru) / (f.resN || 1));
    }
    if (f.extraRes) {
      const er = c.res.find((r) => r.k === f.extraRes),
        eu = er ? validResUsed(P, er.k, er.max) : null;
      const exLeft = eu === null ? 0 : Math.floor((er.max - eu) / (f.extraN || 1));
      left = left === null ? exLeft : Math.min(left, exLeft);
    }
    out.push({
      id: 'f:' + f.id,
      cost: f.cost,
      grp: f.grp || 'Fähigkeit',
      n: f.n,
      sub: typeof f.sub === 'function' ? f.sub(c) : f.sub || '',
      left,
      empty: left !== null && left <= 0
    });
  }
  /* Runen, Riten, Flüche, Module */
  (c.optSets || []).forEach((o) => {
    if (typeof OPT_RES === 'undefined' || !Object.prototype.hasOwnProperty.call(OPT_RES, o.key)) return;
    optActive(o).forEach((k) => {
      const it = o.items.find((x) => x.k === k);
      if (!it) return;
      const i = optInfo(ch, c, o, it);
      if (!i.available) return;
      out.push({
        id: 'opt:' + o.key + ':' + k,
        cost: i.act,
        grp: o.label,
        n: it.name,
        sub: i.cost ? i.cost + ' × ' + (i.r?.n || 'Nutzung') : 'SL: ' + cutWord(it.text, 85),
        left: i.left,
        empty: i.empty
      });
    });
  });
  /* Talente mit Nutzungen */
  c.feats.forEach((x) => {
    const u = x.f.uses;
    if (!u) return;
    const k = featResKey(x);
    const left = resLeft(k);
    out.push({
      id: 'ft:' + k,
      cost: featureCost(x.f.text),
      grp: 'Talent',
      n: u.name || x.f.name,
      sub: x.f.text.slice(0, 70) + '…',
      left,
      empty: left !== null && left <= 0
    });
  });
  /* Tränke */
  if (typeof itemList === 'function')
    itemList(ch).forEach((x) => {
      const d = itemDef(x);
      if (d.drink && (+x.qty || 1) > 0)
        out.push({
          id: 'it:' + x.uid,
          cost: 'b',
          grp: 'Gegenstand',
          n: d.name + ' trinken',
          sub: d.drink + ' TP · ' + (+x.qty || 1) + '×'
        });
    });
  const ushDc = ushDcOf(c);
  out.push({
    id: 'ush:grapple',
    cost: 'a',
    grp: 'Angriff',
    n: 'Packen (waffenloser Schlag)',
    sub: 'statt eines Angriffs · Ziel: STÄ- oder GES-RW gegen SG ' + ushDc
  });
  out.push({
    id: 'ush:shove',
    cost: 'a',
    grp: 'Angriff',
    n: 'Stossen (waffenloser Schlag)',
    sub: 'statt eines Angriffs · 1,5 m weg oder liegend · SG ' + ushDc
  });
  STD_ACTIONS.forEach(([id, n, k, sub]) => out.push({ id: 'std:' + id, cost: k, grp: 'Allgemein', n, sub }));
  return out.filter((o) => !o.hide);
}

function turnRun(ch, id) {
  if (!ch || S.chars[ch.id] !== ch || cur() !== ch || typeof id !== 'string') return;
  const c = derive(ch, S.hb);
  const [kind, a1, a2] = id.split(':');
  const P = ch.play;
  if (['opt', 'ft', 'ush', 'it', 'std'].includes(kind) && (outgoingResolutionOpen() || specialSpellLive())) {
    bannerToast('Offene Auswertung', 'Schliesse die vorherige Auswertung zuerst ab.');
    return;
  }
  if (kind === 'atk') return weaponAttack(ch, +a1);
  if (kind === 'blood' && a1 === 'single') return bloodLance(ch, true);
  if (kind === 'oa') return weaponAttack(ch, +a1, { how: 'reaction' });
  if (kind === 'off') return weaponAttack(ch, +a1, { how: 'bonus', off: true });
  if (kind === 'sp') {
    const s = getSpell(a1, S.hb);
    if (!s) return;
    if (!s.lvl) return castSpell(ch, s.id, 0);
    const ex = !(c.spell.byId || {})[s.id] && c.extraSpells.find((e) => e.id === s.id);
    const fr = freeRes(c, s);
    const frLeft = fr ? fr.max - (+P.res[fr.k] || 0) : 0;
    if (fr && frLeft > 0) return castSpell(ch, s.id, s.lvl, 'free', fr.k);
    /* F4-1: Volkszauber und Magie-Eingeweihter gehen nach der freien Nutzung auch mit Zauberplätzen */
    if (ex && !ex.slots) {
      pushLog({ label: s.name, total: '✗', detail: 'Keine freie Nutzung mehr' });
      return;
    }
    const lv = slotLevels(c, s);
    const pa = pactAvail(c, s);
    const ctx = spellCtx(c, s.id);
    if (pa && (ctx.cls === 'wlk' || !lv.length)) return castSpell(ch, s.id, pa, 'pact');
    if (lv.length) return castSpell(ch, s.id, lv[0]);
    pushLog({ label: s.name, total: '✗', detail: 'Kein Zauberplatz frei' });
    return;
  }
  if (kind === 'f') {
    const f = FEAT_ACTIONS.find((x) => x.id === a1);
    if (!f) return;
    if (outgoingResolutionOpen() || specialSpellLive()) {
      bannerToast('Offene Auswertung', 'Schliesse die vorherige Auswertung zuerst ab.');
      return;
    }
    if (!f.when(c)) {
      pushLog({
        label: f.n,
        total: '✗',
        detail: 'Diese Fähigkeit ist für den aktuellen Helden oder Spielzustand nicht verfügbar.'
      });
      return;
    }
    if (
      ['hx_cell', 'hx_psi_wave', 'hx_psi_dom', 'hx_use_hxb_wave', 'hx_reap', 'hx_counter'].includes(f.id) &&
      attackBusy(ch)
    ) {
      bannerToast('Offener Angriff', 'Schliesse den laufenden Angriff zuerst ab.');
      return;
    }
    if (f.id === 'hx_use_hxb_wave' && onlineFight()) return hxWaveAsk(ch, c);
    if (f.id === 'hx_blight_spread' && onlineFight()) {
      const why = hxBlightAim();
      if (why) {
        bannerToast('Übertragung', why);
        return;
      }
      if (
        canAct(ch) ||
        offTurn() ||
        (inFight(ch) && rule('strict') && tLeft(ch, 'b') <= 0) ||
        !S.tgt ||
        !hxBlightOwn(S.tgt).length ||
        attackBusy(ch) ||
        outgoingResolutionOpen()
      ) {
        bannerToast('Übertragung', 'Wähle ein eigenes lebendes Befallsziel; Bonusaktion muss verfügbar sein.');
        return;
      }
      hxBlightSpreadAsk(ch, c);
      return;
    }
    if (f.id === 'hx_cell') return hxCellAsk(ch, c);
    if (['hx_intercept', 'hx_use_hxg_save'].includes(f.id)) return hxGuardAsk(ch, c, f.id === 'hx_use_hxg_save');
    let r = null,
      used = 0;
    const need = f.resN || 1;
    if (f.res) {
      r = c.res.find((x) => x.k === f.res);
      used = r ? validResUsed(P, f.res, r.max) : null;
      if (!r || used === null || used + need > r.max) {
        pushLog({ label: f.n, total: '✗', detail: 'Keine Nutzung mehr übrig' });
        return;
      }
    }
    const er = f.extraRes ? c.res.find((x) => x.k === f.extraRes) : null,
      en = f.extraN || 1,
      eu = er ? validResUsed(P, er.k, er.max) : null;
    if (f.extraRes && (!er || eu === null || eu + en > er.max)) {
      pushLog({ label: f.n, total: '✗', detail: 'Zusätzliche Ressource nicht verfügbar.' });
      return;
    }
    const chk = f.check ? f.check(ch, c) : null;
    if (chk) {
      pushLog({ label: f.n, total: '✗', detail: chk });
      return;
    }
    const pre = typeof f.pre === 'function' ? hxPreAsk(f.pre(ch, c)) : null;
    const cost = ['maBonus', 'flurry'].includes(f.id) ? 'b' : f.id === 'loh' ? 'f' : f.cost;
    if (cost === 'f' && f.active) {
      const why = canAct(ch);
      if (why && !ruleGate(ch, f.n + ': ' + why, f.n + ' nicht möglich', true)) return;
    } /* aktive freie Fähigkeiten nicht handlungsunfähig */
    if (f.magic && cost === 'a' && turnTrack() && !tMagicOk(ch) && inFight(ch)) {
      const msg = f.n + ': Die Zusatzaktion aus Tatendrang darf keine Magieaktion sein.';
      if (rule('strict')) {
        if (!strictPass(ch, 'Keine Magieaktion', msg)) {
          bannerToast('Keine Magieaktion', msg);
          return;
        }
      } else {
        bannerToast('Keine Magieaktion', f.n + ' trotzdem ausgeführt (Regeln locker).');
        ruleNote(ch, 'Keine Magieaktion', msg, false);
      }
    }
    if (f.attackReplace) {
      if (!tCountAttack(ch, c, '', f.n)) return;
      if (f.id === 'breath') turnSt(ch).breathSub = true;
    } else if (!tSpend(ch, cost, f.n)) return;
    if (f.magic && cost === 'a') {
      turnSt(ch).atk = 0;
      tMagicUse(ch);
    }
    if (r) P.res[f.res] = used + need;
    if (er) P.res[er.k] = eu + en;
    hxPre = pre;
    try {
      f.run(ch, c);
    } finally {
      hxPre = null;
    }
    commit();
    return;
  }
  if (kind === 'opt') {
    optUse(ch, a1, a2);
    return;
  } /* optUse prüft und verbucht selbst (MA68-05/07) */
  if (kind === 'ft') {
    const k = id.slice(3),
      fx = c.feats.find((x) => x.f.uses && featResKey(x) === k),
      r = c.res.find((x) => x.k === k);
    const used = r ? validResUsed(P, k, r.max) : null;
    if (!fx || !r || used === null || used >= r.max) {
      pushLog({
        label: r ? r.n : 'Talent',
        total: '✗',
        detail: 'Talent nicht verfügbar oder keine gültige Nutzung übrig'
      });
      return;
    }
    if (fx.id === 'g-arcane') return arcaneAsk(ch, c, k);
    const cost = featureCost(fx.f.text);
    if (!tSpend(ch, cost, r.n)) return;
    P.res[k] = used + 1;
    if (fx.id === 'g-storm') stdRun(ch, c, 'dash');
    else tLog(r.n, fx.f.text + ' · SL bestätigt Auslöser und Wirkung.');
    commitChar(ch);
    return;
  }
  if (kind === 'it') {
    XA.itDrink(null, a1, '', ch);
    return;
  } /* Prüfung und Kosten ausschliesslich im gemeinsamen Trank-Handler */
  if (kind === 'ush' && ['grapple', 'shove'].includes(a1)) {
    const nm = a1 === 'grapple' ? 'Packen' : 'Stossen';
    if (!tCountAttack(ch, c, '', nm)) return;
    const dc = ushDcOf(c);
    if (typeof saveCond === 'function') {
      commit();
      return saveCond({
        label: nm + ' (waffenloser Schlag)',
        ab: 'STÄ oder GES',
        dc,
        conds: a1 === 'grapple' ? ['grappled'] : [],
        fx:
          a1 === 'grapple'
            ? 'Bewegungsrate 0 – du brauchst eine freie Hand'
            : '1,5 m weggestossen oder liegend (du wählst)',
        okFx: 'nichts passiert'
      });
    }
    tLog(
      nm + ' (waffenloser Schlag)',
      'Das Ziel (höchstens eine Grösse grösser) macht einen STÄ- oder GES-Rettungswurf (es wählt) gegen SG ' +
        dc +
        '. Misslingt er: ' +
        (a1 === 'grapple'
          ? 'gepackt (Bewegungsrate 0). Du brauchst eine freie Hand.'
          : '1,5 m weggestossen oder liegend (du wählst).') +
        ' ' +
        (typeof slTag === 'function' ? 'SL entscheidet.' : '')
    );
    commit();
    return;
  }
  /* Vorbereiten: Öffnen ist nur eine Vorschau, die Aktion kostet erst «Vorbereiten» im Fenster (GK-06) */
  if (kind === 'std' && a1 === 'ready') {
    const why = readyBlock(ch);
    if (why) {
      bannerToast(why[0], why[1]);
      return;
    }
    return readyAsk(ch);
  }
  if (kind === 'std') {
    const s = STD_ACTIONS.find((x) => x[0] === a1);
    if (!s) return;
    const pre = a1 === 'help' && hxOptionalOK(ch, c, 'hxs_guest') ? hxPreAsk([['hxs_guest', HX_GUEST_Q]]) : null;
    if (!tSpend(ch, s[2], s[1])) return;
    hxPre = pre;
    try {
      stdRun(ch, c, a1);
    } finally {
      hxPre = null;
    }
    commit();
  }
}
function tLohPrompt(ch, c, want) {
  if (!ch || S.chars[ch.id] !== ch || cur() !== ch || ch.play.dead || outgoingResolutionOpen()) return false;
  const r = c.res.find((x) => x.k === 'loh');
  if (!r) return false;
  const left = r.max - (+ch.play.res.loh || 0);
  if (left <= 0) {
    bannerToast('Handauflegen', 'Keine Punkte mehr im Pool.');
    return false;
  }
  S.lohPend = { ...resolutionRef(ch) };
  orbPrompt(
    '<div class="pr resolution-card loh-card"><b>Handauflegen</b><p>' +
      left +
      ' von ' +
      r.max +
      ' Punkten. Bonusaktion. Berührung und gültiges Ziel durch SL bestätigen.</p><label>Heilung in TP <input type="number" id="lohN" min="1" max="' +
      left +
      '" step="1" inputmode="numeric" value="' +
      Math.min(left, want || 5) +
      '"></label><div class="chips"><button class="btn" data-act="tLoh" data-arg="me">Auf mich</button><button class="btn ghost" data-act="tLoh" data-arg="ally">Anderes Heilziel wählen</button>' +
      (want ? '<button class="btn ghost" data-act="tLoh" data-arg="pool">Nur Punkte abziehen</button>' : '') +
      '<button class="btn ghost" data-act="tLoh" data-arg="x">Abbrechen</button></div><p>Für 5 Punkte kann Vergiftung beendet werden' +
      (c.lv('pal') >= 14 ? ' (ab Stufe 14 auch die Zustände der Wiederherstellenden Berührung)' : '') +
      '. Zustandsheilung und Kombination mit TP-Heilung manuell mit SL verwalten.</p></div>'
  );
  resolutionStamp(S.lohPend, 'tLoh');
  return true;
}
/* ---------- Darstellung ---------- */
function turnBlock(c) {
  if (!hlOn('zug')) return turnSlim(c);
  const ch = c.char;
  const t = turnSt(ch);
  const favs = ch.favs || [];
  const opts = turnOpts(c);
  const byId = Object.fromEntries(opts.map((o) => [o.id, o]));
  const mvMax = tMovementMax(ch, c);
  const mvLeft = Math.max(0, mvMax - (t.mv || 0));
  const atkOpen = t.atk > 0 && t.atk < c.attacksPer ? c.attacksPer - t.atk : 0;
  const pill = (k, label, left, max) =>
    '<button class="tpill' +
    (left <= 0 && !(k === 'a' && atkOpen) ? ' used' : '') +
    '" data-act="tPick" data-arg="' +
    esc(k) +
    '" aria-label="' +
    label +
    ' wählen"><i>' +
    COST_K[k] +
    '</i><span>' +
    label +
    '</span><b>' +
    /* Lean 27.12.: offene Angriffe der Angriffsaktion sind nicht «verbraucht» */
    (k === 'a' && atkOpen && left <= 0
      ? 'noch ' + atkOpen + (atkOpen > 1 ? ' Angriffe' : ' Angriff')
      : max > 1
        ? left + '/' + max
        : left > 0
          ? 'frei'
          : 'verbraucht') +
    '</b></button>';
  let h =
    '<section class="blk turnblk" data-grp="kampf"><div class="tbar">' +
    pill('a', 'Aktion', t.aMax - t.a, t.aMax) +
    pill('b', 'Bonusaktion', 1 - t.b, 1) +
    pill('r', 'Reaktion', 1 - t.r, 1) +
    '<div class="tmove"><span>Bewegung</span><button class="tm" data-act="tMove" data-arg="1.5" aria-label="1,5 m bewegen"' +
    (aimLocked(ch) ? ' disabled title="Ruhiges Zielen: Bewegung 0"' : '') +
    '>−</button><b>' +
    fmtM(mvLeft) +
    '</b><button class="tm" data-act="tMove" data-arg="-1.5" aria-label="1,5 m zurück">+</button></div>' +
    (onlineFight()
      ? ''
      : '<button class="btn sm ghost tnew" data-act="tNew" title="Zugbeginn: Aktion, Bonusaktion, Reaktion und Bewegung zurücksetzen, Dauer herunterzählen">Neuer Zug</button>') +
    (turnSince(ch).length
      ? '<button class="btn sm ghost tback" data-act="turnBack" title="Alles seit Beginn deines Zuges zurücknehmen">⟲ Zug</button>'
      : '') +
    '</div>' +
    '<div class="tctx">' +
    (onlineFight()
      ? '<span class="tinfo">⚔ ' +
        (!S.combat.turn ? 'beginnt gleich' : offTurn() ? 'nicht dein Zug' : 'dein Zug') +
        '</span>'
      : '<button class="chip' +
        (ch.play.localFight ? ' on' : '') +
        '" data-act="tFight" title="Im Kampfmodus gelten die Zugregeln (Aktionen, Bonusaktion, 1 Zauberplatz pro Zug) streng.">⚔ Kampfmodus ' +
        (ch.play.localFight ? 'an' : 'aus') +
        '</button>') +
    tgtSelect(c) +
    '</div>';
  if (hlOn('tipps')) h += turnGuide(c, t, opts, mvLeft);
  const extra = turnExtras(c, false);
  if (extra.length) h += '<div class="tnow">' + extra.join('') + '</div>';
  h += effMineHtml();
  const fv = favs.map((id) => byId[id]).filter(Boolean);
  if (fv.length)
    h +=
      '<div class="tfav">' +
      fv
        .map(
          (o) =>
            '<button class="tq' +
            (o.empty || tLeft(ch, o.cost) <= 0 ? ' dim' : '') +
            '" data-act="tUse" data-arg="' +
            esc(o.id) +
            '"><i class="k' +
            o.cost +
            '">' +
            COST_K[o.cost] +
            '</i>' +
            esc(o.n) +
            (o.left !== null && o.left !== undefined ? '<small>' + o.left + '</small>' : '') +
            '</button>'
        )
        .join('') +
      '</div>';
  else if (hlOn('tipps'))
    h +=
      '<p class="nb tfavtip">Mit ☆ im Auswahlfenster legst du Favoriten an. Sie stehen dann hier und sind mit einem Tipp gewürfelt.</p>';
  h += '</section>';
  return h;
}
/* Laufendes: Angriffsaktion, Kampfunfähigkeit, aktive Wirkungen, Zeit (slim: ohne Zählung der Angriffsaktion) */
function turnExtras(c, slim) {
  const ch = c.char;
  const t = turnSt(ch);
  /* laufende Angriffsaktion */
  const extra = [];
  if (!slim && t.atk > 0 && t.atk < c.attacksPer)
    extra.push(
      '<span class="tinfo">Angriffsaktion: noch ' +
        (c.attacksPer - t.atk) +
        ' Angriff' +
        (c.attacksPer - t.atk > 1 ? 'e' : '') +
        '</span>' +
        (typeof atkOrder === 'function' ? atkOrder(c) : c.attacks.map((_, i) => i))
          .map((i) => ({ a: c.attacks[i], i }))
          .filter((x) => !x.a.magicAttack)
          .map(
            ({ a, i }) =>
              '<button class="chip tq" data-act="tUse" data-arg="atk:' +
              i +
              '">' +
              esc(a.name) +
              ' ' +
              sgn(a.atk) +
              '</button>'
          )
          .join('')
    );
  if (
    !slim &&
    t.atk > 0 &&
    t.atk < c.attacksPer &&
    !t.breathSub &&
    ch.species === 'dragonborn' &&
    c.res.some((r) => r.k === 'breath' && (validResUsed(ch.play, 'breath', r.max) ?? r.max) < r.max)
  )
    extra.push('<button class="chip tq" data-act="tUse" data-arg="f:breath">Odemwaffe (statt Angriff)</button>');
  if (!slim && t.atk > 0 && t.atk < c.attacksPer && !t.bloodSub && c.lv('bw') >= 6 && c.subOf('bw') === 'battle')
    extra.push('<button class="chip tq" data-act="tUse" data-arg="blood:single">Blutlanze – 1 Strahl</button>');
  if (!slim && t.bonusAtk > 0)
    extra.push(
      '<span class="tinfo">Schlaghagel: noch ' +
        t.bonusAtk +
        ' Schlag</span><button class="chip tq" data-act="tUse" data-arg="bfl:0">Waffenloser Schlag</button>'
    );
  const rd = ch.play.ready;
  if (rd && rd.trig)
    extra.push(
      '<span class="tinfo">Vorbereitet: ' +
        esc(rd.trig) +
        (rd.what ? ' → ' + esc(rd.what) : '') +
        '</span><button class="chip tq" data-act="readyFire" title="Der Auslöser ist eingetreten: Handlung mit deiner Reaktion ausführen">Auslösen (R)</button><button class="chip" data-act="readyDrop" title="Vorbereitung aufgeben">×</button>'
    );
  const incap = (ch.play.cond || []).find((k) => COND[k] && COND[k].fx && COND[k].fx.incap);
  if (incap)
    extra.push(
      '<span class="tinfo warnc">' + COND[incap].name + ': keine Aktionen, Bonusaktionen oder Reaktionen.</span>'
    );
  if (hxThreadLive(ch, c))
    extra.push(
      '<span class="tinfo">Fadenträger aktiv · Position SL</span><button class="chip hx-end" data-act="tUse" data-arg="f:hx_thread_end">Auflösen</button>'
    );
  if (c.lv('hxform') && Array.isArray(ch.play.hxForms) && ch.play.hxForms.length)
    extra.push(
      '<span class="tinfo">Wandelgestalt: ' +
        esc(ch.play.hxForms.join(' · ')) +
        '</span><button class="chip hx-end" data-act="tUse" data-arg="f:hx_form_end">Beenden</button>'
    );
  const fx = ch.play.fx || {};
  const act = [];
  if (aimLocked(ch)) extra.push('<span class="tinfo warnc">Ruhiges Zielen: Bewegung 0 bis zum nächsten Zug.</span>');
  const FXN = {
    hxSwarmView: 'Schwarmblick (SL)',
    hxSwarmCloud: 'Schwarmwolke (SL)',
    maCore: 'Überladungskern',
    maShield: 'Schildgenerator +2 RK',
    maSuit: 'Schlachtanzug +2 RK · Wucht/Stich/Hieb Resistenz',
    maRocket: 'Raketenstiefel · Flug (SL)',
    reckless: 'Tollkühn',
    aim: 'Ruhiges Zielen',
    innate: 'Angeborene Zauberei',
    rksturm: 'Runensturm · Runenklinge mit drei Würfeln',
    rktitan: 'Titanenrune · einmal pro Zug +1 Runenwürfel',
    hxFace: 'Vertrautes Gesicht · Vorteil auf den nächsten Angriff',
    urhaut: 'Urhaut · Klauen und dickes Fell',
    urbestie: 'Urbestie · Klauen +2W8, Reichweite 3 m',
    wings: 'Drachenflügel · Flug 18 m (SL)',
    sacred: 'Heilige Waffe',
    bless: 'Segnen',
    hm: 'Mal des Jägers',
    hex: 'Verhexen',
    df: 'Göttliche Gunst',
    shill: 'Shillelagh',
    flame: 'Flamme in der Hand',
    vex: 'Bedrängen',
    hxEcho: 'Echogespür · Blindsicht 18 m, Vorteil auf GES-Rettungswürfe'
  };
  const dur = ch.play.fxDur || {};
  for (const k of Object.keys(fx)) {
    if (!fx[k] || k.endsWith('_L') || k.endsWith('Tgt')) continue;
    const nm =
      FXN[k] ||
      (k.startsWith('fo_')
        ? (getSpell(k.slice(3)) || {}).name
        : k.startsWith('ongoing_')
          ? (getSpell(k.slice(8)) || {}).name
          : null);
    if (nm)
      act.push([
        k,
        nm +
          (dur[k]
            ? ' (' +
              (dur[k] > 600
                ? Math.round(dur[k] / 600) + ' Std.'
                : dur[k] >= 10
                  ? Math.round(dur[k] / 10) + ' Min.'
                  : dur[k] + ' Rd.') +
              ')'
            : '')
      ]);
  }
  if (ch.play.raging)
    act.push(['rage', 'Kampfrausch' + (ch.play.rageKeep ? '' : ' – endet nach diesem Zug, wenn du nicht angreifst')]);
  if (ch.play.ws)
    act.push([
      'ws',
      'Tiergestalt' +
        (BESTIARY[ch.play.ws] ? ': ' + BESTIARY[ch.play.ws][0] : '') +
        (Number.isSafeInteger(ch.play.wsLeft) ? ' (' + Math.ceil(ch.play.wsLeft / 10) + ' Min.)' : ' (Dauer SL)')
    ]);
  if (ch.play.ws && typeof WS_STATS !== 'undefined' && WS_STATS[ch.play.ws])
    extra.push(
      '<span class="tinfo">' +
        esc(BESTIARY[ch.play.ws][0]) +
        ': ' +
        esc(BESTIARY[ch.play.ws][5]) +
        ' · ' +
        esc(WS_STATS[ch.play.ws].senses) +
        ' ' +
        slTag('Sinne und Merkmale wie Rudeltaktik wendet ihr am Tisch an – die App rechnet sie nicht automatisch') +
        '</span>'
    );
  if (t.recklessArmed)
    extra.push(
      '<button class="chip" data-act="tFxOff" data-arg="recklessArmed" title="Wahl vor dem Angriff zurücknehmen">Tollkühn gewählt ×</button>'
    );
  if (t.hxStrikeArmed)
    extra.push(
      '<button class="chip" data-act="tFxOff" data-arg="hxStrikeArmed" title="Ansage zurücknehmen, ohne Verbrauch">Henkersschlag angesagt ×</button>'
    );
  if (t.hxNight)
    extra.push(
      '<button class="chip" data-act="tFxOff" data-arg="hxNight" title="Vorteil verwerfen">Nachtjäger: nächster Angriff mit Vorteil ×</button>'
    );
  if (act.length)
    extra.push(
      '<span class="tinfo">Aktiv:</span>' +
        act
          .map(([k, n]) =>
            k === 'reckless'
              ? '<span class="tinfo warnc">Tollkühn: Angriffe gegen dich mit Vorteil (SL berücksichtigt)</span>'
              : '<button class="chip" data-act="tFxOff" data-arg="' +
                esc(k) +
                '" title="Beenden">' +
                esc(n) +
                ' ×</button>'
          )
          .join('')
    );
  if (act.length && !inFight(ch) && (Object.keys(dur).length || Number.isSafeInteger(ch.play.wsLeft)))
    extra.push(
      '<span class="tinfo">Zeit vergeht:</span>' +
        [
          [10, '+1 Min.'],
          [100, '+10 Min.'],
          [600, '+1 Std.']
        ]
          .map(([r, l]) => '<button class="chip" data-act="tTime" data-arg="' + esc(r) + '">' + l + '</button>')
          .join('')
    );
  return extra;
}
/* Zugleiste aus (Hilfe-Stufe „Erfahren“): keine Zählung, nur was gerade läuft – Wirkungen, Ziel am Tisch, Kampfmodus zum Ausschalten */
function turnSlim(c) {
  const ch = c.char;
  const extra = turnExtras(c, true);
  const online = onlineFight();
  const ctx =
    (online ? tgtSelect(c) : '') +
    (!online && ch.play.localFight
      ? '<button class="chip on" data-act="tFight" title="Kampfmodus beenden">⚔ Kampfmodus an</button>'
      : '') +
    (online || ch.play.localFight
      ? '<button class="chip" data-act="hlT" data-arg="zug" title="Aktion, Bonusaktion, Reaktion und Zauberplätze wieder mitzählen (ändert nur die Zugleiste, nicht die Hilfe-Stufe)">Zug mitzählen</button>'
      : '');
  const durs = !online && Object.keys(ch.play.fxDur || {}).length > 0;
  const eff = typeof effMineHtml === 'function' ? effMineHtml() : '';
  if (!extra.length && !ctx && !durs && !eff) return '';
  return (
    '<section class="blk turnblk slim" data-grp="kampf">' +
    (ctx || durs
      ? '<div class="tctx">' +
        ctx +
        (durs
          ? '<button class="btn sm ghost tnew" data-act="tNew" title="Neue Runde: Dauer laufender Wirkungen herunterzählen">Neuer Zug</button>'
          : '') +
        '</div>'
      : '') +
    (extra.length ? '<div class="tnow">' + extra.join('') + '</div>' : '') +
    eff +
    '</section>'
  );
}
/* Einsteiger: Was kann ich in meinem Zug noch tun? */
function turnGuide(c, t, opts, mvLeft) {
  const ch = c.char;
  if (canAct(ch)) return '';
  if (onlineFight() && offTurn())
    return '<div class="nb tguide"><p>Gerade ist jemand anderes am Zug. Du kannst höchstens <b>reagieren (R)</b>, z. B. mit einem Gelegenheitsangriff, wenn ein Gegner deine Reichweite verlässt.</p></div>';
  const aL = t.aMax - t.a,
    bL = 1 - t.b;
  const best = c.attacks.filter((a) => !/^Waffenlos/.test(a.name)).sort((x, y) => y.atk - x.atk)[0] || c.attacks[0];
  const cant = opts.find((o) => {
    if (o.cost !== 'a' || o.grp !== 'Zauber' || !/Zaubertrick/.test(o.sub || '')) return false;
    const d = typeof SPELL_DATA !== 'undefined' && SPELL_DATA[o.id.slice(3)];
    return !!(d && d.n && !d.heal);
  });
  const bOpt = opts.find((o) => o.cost === 'b' && !o.empty && o.grp !== 'Allgemein' && !/^it:/.test(o.id));
  const li = (done, k, txt) =>
    '<li' +
    (done ? ' class="done"' : '') +
    '><i class="k' +
    k +
    '">' +
    (k === 'm' ? '↔' : COST_K[k]) +
    '</i><span>' +
    txt +
    '</span></li>';
  const ex = [best ? 'Angriff mit ' + esc(best.name) : '', cant ? 'Zaubertrick ' + esc(cant.n) : '']
    .filter(Boolean)
    .join(' oder ');
  const steps = [
    li(
      mvLeft <= 0,
      'm',
      mvLeft > 0
        ? '<b>Bewegen</b> bis ' + fmtM(mvLeft) + ', gern aufgeteilt vor und nach der Aktion.'
        : '<b>Bewegung</b> aufgebraucht.'
    ),
    li(
      aL <= 0,
      'a',
      aL > 0
        ? '<b>Aktion:</b> ' +
            (ex ? 'z. B. ' + ex + '. ' : '') +
            'Tippe auf «Aktion» für alles, auch Spurt, Ausweichen oder Helfen.'
        : '<b>Aktion</b> erledigt.'
    ),
    li(
      bL <= 0,
      'b',
      bL <= 0
        ? '<b>Bonusaktion</b> erledigt.'
        : bOpt
          ? '<b>Bonusaktion:</b> z. B. ' + esc(bOpt.n) + '.'
          : '<b>Bonusaktion:</b> hast du nur, wenn dir ein Zauber, eine Fähigkeit oder ein Trank eine gibt.'
    )
  ];
  const fertig = aL <= 0 && (bL <= 0 || !bOpt);
  return (
    '<div class="nb tguide"><b>Dein Zug</b><ol>' +
    steps.join('') +
    '</ol><p>' +
    (fertig
      ? 'Fertig? ' +
        (onlineFight()
          ? 'Sag der Spielleitung «fertig», dann ist der Nächste dran.'
          : '«Neuer Zug» setzt alles für die nächste Runde zurück.')
      : 'Die <b>Reaktion (R)</b> bleibt für den Zug der anderen, z. B. für einen Gelegenheitsangriff.') +
    '</p></div>'
  );
}
/* Rückmeldung 1.12.: Erklärung je Aktion – Standardaktionen mit eigenem Text, Zauber und Merkmale mit ihrer Beschreibung */
function turnOptInfo(c, o) {
  if (o.id.startsWith('std:')) {
    const s = STD_ACTIONS.find((x) => 'std:' + x[0] === o.id);
    return (s && s[4]) || '';
  }
  if (o.id.startsWith('sp:')) {
    const s = getSpell(o.id.slice(3), S.hb);
    return s ? String(s.text || '') : '';
  }
  if (o.id.startsWith('it:') && typeof itemList === 'function') {
    const x = itemList(c.char).find((i) => i.uid === o.id.slice(3));
    return x ? String(itemDef(x).text || '') : '';
  }
  const n = String(o.n || '');
  if (/^Packen\b/.test(n))
    return 'Statt eines Angriffs versuchst du, eine Kreatur zu packen, die höchstens eine Grösse grösser ist als du und in deiner Reichweite steht. Sie macht einen Stärke- oder Geschicklichkeitsrettungswurf (ihre Wahl) gegen deinen SG. Misslingt er, ist sie gepackt: Ihre Bewegungsrate ist 0, und du kannst sie mit halber Bewegung mitziehen. Sie kann sich in ihrem Zug mit einer Aktion befreien.';
  if (/^Stossen\b/.test(n))
    return 'Statt eines Angriffs stösst du eine Kreatur, die höchstens eine Grösse grösser ist als du und in deiner Reichweite steht. Sie macht einen Stärke- oder Geschicklichkeitsrettungswurf (ihre Wahl) gegen deinen SG. Misslingt er, stösst du sie 1,5 m weg oder wirfst sie um (liegend).';
  /* Waffen- und Gelegenheitsangriffe: Waffe, Schaden, Eigenschaften, Meisterschaft (Rückmeldung 3.12.: ⓘ überall) */
  let pre = '';
  if (/^oa:/.test(o.id))
    pre =
      'Gelegenheitsangriff: Verlässt eine Kreatur, die du sehen kannst, deine Reichweite, darfst du mit deiner Reaktion einen Nahkampfangriff gegen sie machen. Wer Rückzug nutzt, löst keinen aus. ';
  if (/^(atk|oa|off):/.test(o.id)) {
    const a = c.attacks[+o.id.split(':')[1]];
    const W = a && a.idx !== undefined ? WEAPONS[(c.char.weapons || [])[a.idx]?.w] : null;
    if (W) {
      const M = W[6] && MASTERY[W[6]];
      return (
        pre +
        W[0] +
        ': ' +
        a.dmg +
        ' ' +
        (DT[W[4]] || '') +
        ' bei einem Treffer.' +
        (W[5] || [])
          .map((p) => ' ' + ((typeof PROP_DESC !== 'undefined' && PROP_DESC[p]) || PROP_DE[p] || p))
          .join('') +
        (M ? ' Meisterschaft ' + M[0] + ': ' + M[1] : '')
      );
    }
    if (a && /^Waffenlos/.test(a.name))
      return (
        pre +
        'Waffenloser Schlag: Schlag, Tritt oder Kopfstoss. Bei einem Treffer verursachst du Wuchtschaden in Höhe von 1 + deinem Stärkemodifikator; Mönche nutzen dafür ihren Kampfkunst-Würfel. Statt Schaden kannst du auch packen oder stossen.'
      );
  }
  const fs = (c.features || []).filter((x) => x.t && x.n);
  const byName = (q) =>
    q
      ? fs
          .filter((x) => q === x.n || q.startsWith(x.n + ' ') || q.startsWith(x.n + ':'))
          .sort((a, b) => b.n.length - a.n.length)[0]
      : null;
  const byText = (q) => (q && q.length >= 6 ? fs.find((x) => x.t.includes(q)) : null);
  const base = n
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s+–\s+.*$/, '')
    .trim();
  const paren = (/\(([^)]+)\)/.exec(n) || [])[1] || '';
  const head = n.split(':')[0].trim();
  /* Aktionen, deren Merkmal anders heisst */
  const alias = { 'f:xfaden': 'Fadenlesen', 'f:xdrohne': 'Drohnenschwarm', 'f:hx_thread_place': 'Fadenkunst' }[o.id];
  const f =
    (alias && fs.find((x) => x.n === alias)) ||
    byName(n) ||
    byName(base) ||
    byName(paren) ||
    /* «Wandel: Klinge» → «Wandelgestalt» */
    (head !== n && head.length >= 5 ? fs.find((x) => x.n.startsWith(head)) : null) ||
    /* z. B. «Göttlicher Funke» steht im Text von «Göttliche Macht» */
    byText(n) ||
    byText(base);
  return f ? pre + (f.n !== n && !n.startsWith(f.n) ? f.n + ': ' : '') + String(f.t) : pre;
}
/* PO 27.12. (Formwandler): Ab zwei Anpassungen stand jede Kombination als eigener Knopf da (bis zu 25). Jetzt ein Knopf mit
   Fenster zum Ankreuzen; die einzelnen Aktionen bleiben für Favoriten gültig. */
const HX_FORM_ID = /^f:hx_form_\d+e?$/;
function hxFormFold(list) {
  const l = list.filter((o) => HX_FORM_ID.test(o.id));
  if (l.length < 6) return list;
  return list
    .filter((o) => o === l[0] || !l.includes(o))
    .map((o) =>
      o === l[0]
        ? {
            ...o,
            id: 'f:hx_form_pick',
            n: 'Wandelgestalt wechseln',
            sub: 'Anpassungen ankreuzen, sie halten bis zum nächsten Wechsel'
          }
        : o
    );
}
const HX_FORM_TXT = {
  Klinge: 'einmal pro Zug mehr Schaden',
  Panzer: 'Reaktion, Schaden mindern',
  Greifer: 'Reichweite +1,5 m',
  Sehne: 'Tempo +3 m',
  Flügel: 'fliegen'
};
function hxFormPick(ch) {
  const c = derive(ch, S.hb),
    max = c.lv('hxform') >= 20 ? 3 : 2,
    on = Array.isArray(ch.play.hxForms) ? ch.play.hxForms : [];
  orbPrompt(
    '<div class="pr resolution-card sv-area"><b>Wandelgestalt</b><p>' +
      (max === 3 ? 'Bis zu drei' : 'Zwei') +
      ' Anpassungen ankreuzen.</p><div class="sv-area-list">' +
      HX_FORMS.map((n, i) =>
        n === 'Flügel' && c.lv('hxform') < 9
          ? ''
          : areaPick(
              'hxFm' + i,
              {
                name:
                  n +
                  ' · ' +
                  (n === 'Klinge' && c.lv('hxform') >= 11 ? 'zwei Treffer pro Zug mit mehr Schaden' : HX_FORM_TXT[n])
              },
              on.includes(n)
            )
      ).join('') +
      '</div><div class="chips end"><button class="btn ghost" data-act="hxFormGo" data-arg="x">Abbrechen</button><button class="btn" data-act="hxFormGo" data-arg="ok">Wandeln</button></div></div>',
    { noRoll: true }
  );
  /* Audit 27.12.: Eine weitere Wahl löst die älteste ab, statt dass man zuerst abwählen muss */
  const boxes = [...document.querySelectorAll('#prompt input[id^="hxFm"]')],
    folge = boxes.filter((x) => x.checked);
  boxes.forEach((x) =>
    x.addEventListener('change', () => {
      const i = folge.indexOf(x);
      if (i >= 0) folge.splice(i, 1);
      if (!x.checked) return;
      folge.push(x);
      if (folge.length > max) folge.shift().checked = false;
    })
  );
}
XA.hxFormGo = (t, a) => {
  const ch = cur();
  if (a !== 'ok' || !ch) return orbPrompt('');
  let mask = 0,
    n = 0;
  HX_FORMS.forEach((x, i) => {
    if ($('#hxFm' + i)?.checked) {
      mask |= 1 << i;
      n++;
    }
  });
  const f = FEAT_ACTIONS.filter((x) => x.id === 'hx_form_' + mask || x.id === 'hx_form_' + mask + 'e').find((x) =>
    x.when(derive(ch, S.hb))
  );
  if (!f) {
    bannerToast(
      'Wandelgestalt',
      n === 2 || n === 3 ? 'Diese Wahl geht gerade nicht.' : 'Kreuze genau zwei Anpassungen an.'
    );
    return;
  }
  turnRun(ch, 'f:' + f.id);
  orbPrompt('');
};
function openTurnPicker(k) {
  const ch = cur();
  if (!ch) return;
  S.turnPickK = k;
  const c = derive(ch, S.hb);
  const t = turnSt(ch);
  const favs = ch.favs || [];
  const list = hxFormFold(turnOpts(c))
    .filter((o) => o.cost === k || o.cost === 'f')
    .map((o) => (o.cost === 'f' ? Object.assign({}, o, { grp: 'Frei (kostet keine Aktion)' }) : o));
  const groups = {};
  list.forEach((o) => {
    (groups[o.grp] = groups[o.grp] || []).push(o);
  });
  /* Gedankenimpuls und Fadenschlag stehen vor den Waffen */
  (groups.Angriff || []).sort((x, y) => /^f:hx_(mind|thread)/.test(y.id) - /^f:hx_(mind|thread)/.test(x.id));
  const order = [
    'Angriff',
    'Gelegenheitsangriff',
    'Zauber',
    'Fähigkeit',
    'Runen',
    'Blutriten',
    'Flüche',
    'Gerätemodule',
    'Talent',
    'Gegenstand',
    'Allgemein',
    'Frei (kostet keine Aktion)'
  ];
  const keys = Object.keys(groups).sort((a, b) => ((order.indexOf(a) + 99) % 99) - ((order.indexOf(b) + 99) % 99));
  const left = tLeft(ch, k);
  const m = $('#modal');
  S.modal = 'turn';
  m.innerHTML =
    '<div class="dlg turndlg" role="dialog" aria-modal="true" aria-label="' +
    COST_DE[k] +
    ' wählen"><div class="dph"><h3>' +
    COST_DE[k] +
    (k === 'a' && t.aMax > 1
      ? ' (' + left + ' von ' + t.aMax + ' frei)'
      : left > 0
        ? ' – frei'
        : ' – schon verbraucht') +
    '</h3><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    (list.some((o) => /\b(RW|SG)\b/.test(String(o.sub || '')))
      ? '<p class="hint tleg">RW = Rettungswurf · SG = Schwierigkeitsgrad · ÜB = Übungsbonus · ⓘ erklärt die Aktion</p>'
      : '') +
    keys
      .map(
        (g) =>
          '<h4>' +
          esc(g) +
          '</h4><div class="tlist">' +
          groups[g]
            .map((o) => [o, turnOptInfo(c, o)])
            .map(
              ([o, info]) =>
                '<div class="trow' +
                (o.empty ? ' empty' : '') +
                '"><button class="tgo" data-act="tUse" data-arg="' +
                esc(o.id) +
                '"' +
                (o.empty ? ' disabled' : '') +
                '><i class="k' +
                o.cost +
                '">' +
                COST_K[o.cost] +
                '</i><b>' +
                esc(o.n) +
                '</b><small>' +
                esc(
                  [o.sub, o.left !== null && o.left !== undefined ? 'noch ' + o.left : ''].filter(Boolean).join(' · ')
                ) +
                '</small></button>' +
                (info
                  ? '<button class="tinf' +
                    (S.tInfo === o.id ? ' on' : '') +
                    '" data-act="tInfo" data-arg="' +
                    esc(o.id) +
                    '" aria-expanded="' +
                    (S.tInfo === o.id) +
                    '" aria-label="Erklärung: ' +
                    esc(o.n) +
                    '">ⓘ</button>'
                  : '') +
                (o.id === 'f:hx_form_pick'
                  ? ''
                  : '<button class="tstar' +
                    (favs.includes(o.id) ? ' on' : '') +
                    '" data-act="tFav" data-arg="' +
                    esc(o.id) +
                    '" aria-label="Favorit">' +
                    (favs.includes(o.id) ? '★' : '☆') +
                    '</button>') +
                '</div>' +
                (info && S.tInfo === o.id ? '<p class="tinfx">' + esc(info) + '</p>' : '')
            )
            .join('') +
          '</div>'
      )
      .join('') +
    '<div class="chips end"><button class="btn ghost" data-act="tToggle" data-arg="' +
    esc(k) +
    '">' +
    (left > 0 ? 'Als verbraucht markieren' : 'Wieder freigeben') +
    '</button><button class="btn" data-act="closeModal">Fertig</button></div></div>';
  m.hidden = false;
}
Object.assign(XA, {
  tPick: (t, a) => {
    S.tInfo = null;
    /* Generalprobe 27.12.: die Würfelmeldung lag am Handy noch 5 s über den untersten Knöpfen der Aktionsliste */
    if (typeof hideRollToast === 'function') hideRollToast($('#toast'), showToast.seq);
    openTurnPicker(a);
  },
  tInfo: (t, a) => {
    if (S.modal !== 'turn' || !S.turnPickK) return;
    S.tInfo = S.tInfo === a ? null : a;
    openTurnPicker(S.turnPickK);
    const b = [...document.querySelectorAll('#modal [data-act="tInfo"]')].find((x) => x.dataset.arg === a);
    if (b) b.focus();
  },
  tUse: (t, a, p, ch) => {
    if (S.modal === 'turn') {
      S.modal = null;
      $('#modal').hidden = true;
    }
    if (a.startsWith('bfl:')) {
      const st =
        turnSt(ch); /* bezahlter Schlaghagel: nur im eigenen Zug und nur, solange ein Schlag übrig ist (GK-05) */
      if (!(st.bonusAtk > 0) || !derive(ch, S.hb).lv('mon')) {
        bannerToast('Kein Schlag übrig', 'Schlaghagel: Alle bezahlten Schläge sind schon ausgeführt.');
        return;
      }
      {
        const why = canAct(ch);
        if (why && !ruleGate(ch, why, null, true)) return;
      }
      if (!offTurnGate('Schlaghagel')) return;
      weaponAttack(ch, 0, { bonusPaid: true, flurry: true });
      commitChar(ch);
      return;
    }
    if (a === 'f:hx_form_pick')
      return attackBusy(ch) || promptOpen()
        ? bannerToast('Erst die offene Abfrage', 'Danach kannst du dich wandeln.')
        : hxFormPick(ch);
    turnRun(ch, a);
  },
  tFav: (t, a, p, ch) => {
    ch.favs = ch.favs || [];
    const i = ch.favs.indexOf(a);
    if (i >= 0) ch.favs.splice(i, 1);
    else ch.favs.push(a);
    commit();
    const k = turnOpts(derive(ch, S.hb)).find((o) => o.id === a);
    if (S.modal === 'turn' && k) openTurnPicker(k.cost === 'f' ? 'b' : k.cost);
  },
  tToggle: (t, a, p, ch) => {
    if (!['a', 'b', 'r'].includes(a)) return;
    const st = turnSt(ch);
    if (a === 'a') st.a = st.a >= st.aMax ? 0 : st.aMax;
    else st[a] = st[a] ? 0 : 1;
    commit();
    openTurnPicker(a);
  },
  tNew: (t, a, p, ch) => {
    if (onlineFight()) {
      bannerToast('Kampf am Tisch', 'Der Zugwechsel wird von der Spielleitung gesteuert.');
      return;
    }
    turnReset(ch);
    commitChar(ch);
  },
  readyGo: (t, a, p, ch) => {
    const ctx = S.readyCtx;
    if (!ctx) return; /* schon bestätigt (Doppelklick) oder Fenster veraltet */
    if (!resolutionButtonOK(t, ctx, 'readyGo') || !resolutionLive('readyCtx', 'readyGo')) return;
    if (!ch || ch !== cur() || S.chars[ch.id] !== ch || ctx.cid !== ch.id) {
      resolutionDiscard('readyCtx', 'readyGo');
      bannerToast('Vorbereiten abgebrochen', 'Held gewechselt. Nichts wurde verbraucht.');
      return;
    }
    const tr = (($('#readyTrig') || {}).value || '').trim();
    const wh = (($('#readyWhat') || {}).value || '').trim();
    if (!tr) {
      const el = $('#readyTrig');
      if (el) {
        el.focus();
        el.setAttribute('aria-invalid', 'true');
      }
      return;
    }
    if (!tSpend(ch, 'a', 'Vorbereiten'))
      return; /* normale Zugprüfung erst jetzt; blockiert bleibt das Fenster offen, nichts verbraucht */
    S.readyCtx = null;
    ch.play.ready = { trig: tr.slice(0, 80), what: wh.slice(0, 80), t: Date.now() };
    orbPrompt('');
    tLog('Vorbereitet', 'Auslöser: ' + tr + (wh ? ' · Handlung: ' + wh : '') + ' · kostet beim Auslösen die Reaktion');
    commit();
  },
  readyNo: (t) => {
    const o = S.readyCtx;
    if (!o || !resolutionButtonOK(t, o, 'readyNo')) return;
    resolutionDiscard('readyCtx', 'readyGo');
  },
  arcaneGo: (t, a, p, ch) => {
    const o = S.arcanePend;
    if (
      !o ||
      !resolutionButtonOK(t, o, 'arcaneGo') ||
      !resolutionLive('arcanePend', 'arcaneGo') ||
      !pendingOwnerOK(o, 'Arkaner Speicher')
    )
      return false;
    if (a === 'x') {
      resolutionDiscard('arcanePend', 'arcaneGo');
      return false;
    }
    ch = S.chars[o.cid];
    const c = derive(ch, S.hb),
      r = c.res.find((x) => x.k === o.k),
      f = c.feats.find((x) => x.id === 'g-arcane' && featResKey(x) === o.k),
      u = r ? validResUsed(ch.play, o.k, r.max) : null;
    if (!f || !r || u === null || u >= r.max || !arcaneSlots(ch, c).some((s) => s.id === a)) return false;
    if (!tSpend(ch, 'b', f.f.name)) return false;
    if (a === 'pact') ch.play.pact--;
    else ch.play.slots[a]--;
    ch.play.res[o.k] = u + 1;
    resolutionDiscard('arcanePend', 'arcaneGo');
    tLog(
      f.f.name,
      'Ein verbrauchter ' + (a === 'pact' ? 'Paktplatz' : 'Zauberplatz Grad ' + a) + ' wiederhergestellt.'
    );
    commitChar(ch);
    return true;
  },
  readyFire: (t, a, p, ch) => {
    const rd = ch.play.ready;
    if (!rd) return;
    if (!tSpend(ch, 'r', 'Vorbereitete Handlung')) return;
    delete ch.play.ready;
    tLog('Vorbereitete Handlung ausgelöst', rd.trig + (rd.what ? ' → ' + rd.what : '') + ' · Reaktion verbraucht');
    commit();
  },
  readyDrop: (t, a, p, ch) => {
    if (!ch.play.ready) return;
    delete ch.play.ready;
    tLog('Vorbereitung aufgegeben', '');
    commit();
  },
  tTime: (t, a, p, ch) => {
    const n = Number(a);
    if (![10, 100, 600].includes(n) || inFight(ch)) return;
    timePass(ch, n);
    commitChar(ch);
  },
  tFight: (t, a, p, ch) => {
    ch.play.localFight = !ch.play.localFight;
    delete ch.play.hxFast;
    if (ch.play.localFight) turnReset(ch);
    commit(); /* Wandelgestalt bleibt auch ausserhalb des Kampfs aktiv (PO 27.12.: ab Stufe 1) */
  },
  tMove: (t, a, p, ch) => {
    const n = Number(a);
    if (![1.5, -1.5].includes(n)) return;
    if (n > 0 && (!offTurnGate('Bewegung') || (canAct(ch) && !ruleGate(ch, 'Bewegung: ' + canAct(ch), null, true))))
      return;
    const st = turnSt(ch),
      c = derive(ch, S.hb);
    if (n > 0 && aimLocked(ch)) {
      bannerToast('Ruhiges Zielen', 'Deine Bewegung ist bis zum nächsten eigenen Zug 0.');
      return;
    }
    st.mv = Math.max(0, Math.min(tMovementMax(ch, c), (st.mv || 0) + n));
    commitChar(ch);
  },
  tFxOff: (t, a, p, ch) => {
    const P = ch.play;
    if (a === 'reckless') return;
    if (a === 'recklessArmed' || a === 'hxStrikeArmed' || a === 'hxNight') {
      delete turnSt(ch)[a];
      return commit();
    }
    if (a === 'rage') rageEnd(P, 'freiwillig beendet');
    else if (a === 'ws') {
      if (!P.ws || !tSpend(ch, 'b', 'Tiergestalt beenden')) return;
      wsEnd(ch, 'freiwillig beendet');
    } else if (a === 'flame') {
      if (!P.fx?.flame || !tSpend(ch, 'b', 'Flamme löschen')) return;
      fxSet(P, 'flame', false);
    } else {
      if (P.conc && P.fxSrc && P.fxSrc[a] === P.conc.id) endConc(P);
      fxSet(P, a, false);
    }
    commit();
  },
  tLoh: (t, a, p, ch) => {
    const o = S.lohPend;
    if (
      !o ||
      !['me', 'ally', 'pool', 'x'].includes(a) ||
      !resolutionButtonOK(t, o, 'tLoh') ||
      !resolutionLive('lohPend', 'tLoh') ||
      !pendingOwnerOK(o, 'Handauflegen')
    )
      return;
    ch = S.chars[o.cid];
    if (a === 'x') {
      resolutionDiscard('lohPend', 'tLoh');
      return;
    }
    const c = derive(ch, S.hb),
      r = c.res.find((x) => x.k === 'loh');
    if (!r || ch.play.dead) return;
    const left = r.max - (+ch.play.res.loh || 0),
      raw = $('#lohN')?.value,
      n = Number(raw);
    if (!raw || !Number.isSafeInteger(n) || n < 1 || n > left) {
      bannerToast('Ungültige Heilung', 'Wähle eine ganze Punktzahl innerhalb des Pools.');
      return;
    }
    if (a === 'pool') {
      ch.play.res.loh = (+ch.play.res.loh || 0) + n;
      resolutionDiscard('lohPend', 'tLoh');
      pushLog({ label: 'Pool ausgegeben', total: n, detail: 'Noch ' + (left - n) + ' übrig' });
      commit();
      return;
    }
    if (
      a === 'ally' &&
      !window.confirm(n + ' Punkte und deine Bonusaktion einsetzen?\nDu musst das Ziel berühren können.')
    )
      return;
    if (!tSpend(ch, 'b', 'Handauflegen')) return;
    ch.play.res.loh = (+ch.play.res.loh || 0) + n;
    resolutionDiscard('lohPend', 'tLoh');
    if (a === 'me') {
      const old = ch.play.hp ?? c.hpMax;
      hpChange(ch, 'heal', n);
      pushLog({
        label: 'Handauflegen',
        total: ch.play.hp - old,
        detail: 'TP jetzt ' + ch.play.hp + '/' + c.hpMax + ' · Pool ' + (left - n) + '/' + r.max,
        cid: ch.id,
        share: true
      });
    } else {
      commitChar(ch);
      pushLog({
        label: 'Handauflegen',
        total: n,
        detail:
          'Heilung für anderes Ziel · Pool ' +
          (left - n) +
          '/' +
          r.max +
          ' · ' +
          (S.camp ? 'Ziel im Dialog bestätigen.' : 'SL trägt Heilung beim berührten Ziel ein.'),
        cid: ch.id,
        share: true
      });
      if (S.camp) healPrompt(ch, n, 'Handauflegen', false);
    }
  }
});

/* Gedächtnis des Fleisches: Wahl des Trefferwürfels vor Verbuchung der Bonusaktion. */
/* Bollwerk: erst bestätigte Schadensdaten, dann Reaktion und eigene TP. Fremd-TP bleiben beim SL. */
function hxGuardReady(ch, c, save) {
  const l = c.lv('hxguard'),
    r = c.res.find((x) => x.k === 'hxg_save'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  return (
    l >= 2 &&
    !canAct(ch) &&
    (!inFight(ch) || !rule('strict') || tLeft(ch, 'r') > 0) &&
    (!save || (l >= 14 && c.subOf('hxguard') === 'protector' && r && u !== null && u < r.max))
  );
}
function hxGuardToHtml() {
  const pl = S.camp && typeof players === 'function' ? players().filter(([u]) => u !== UID) : [];
  if (!pl.length) return '';
  return (
    '<label>Wen schützt du? <select id="hxGuardTo"><option value="">Andere Kreatur (SL trägt ein)</option>' +
    pl.map(([u, p]) => '<option value="u:' + esc(u) + '">' + esc(tableCharLabel(u, p)) + '</option>').join('') +
    '</select></label>'
  );
}
/* letzter Treffer dieses Mitspielers im laufenden Kampf (höchstens 5 Minuten alt); null = unbekannt */
function hxGuardHit(u) {
  const h = (S.combat?.active ? S.combat.hits || [] : []).filter((x) => x.to === u && !x.heal && !x.comp).at(-1);
  return h && Number.isSafeInteger(h.amount) && h.amount > 0 && Date.now() - h.t < 300000 ? h.amount : null;
}
function hxGuardPick(ch, name) {
  const pl = players().filter(([u, p]) => u !== UID && p.char);
  if (!pl.length) return false;
  const o = (S.hxGuardPend = { ...resolutionRef(ch), save: false, keys: pl.map(([u]) => u) });
  orbPrompt(
    '<div class="pr resolution-card hx-guard"><b>' +
      name +
      '</b><p>Wen schützt du?</p><div class="chips">' +
      pl
        .map(([u, p], i) => {
          const n = hxGuardHit(u);
          return (
            '<button class="btn sm" data-act="hxGuardGo" data-arg="p' +
            i +
            '">' +
            esc(tableCharLabel(u, p)) +
            (n ? ' · ' + n + ' Schaden' : '') +
            '</button>'
          );
        })
        .join('') +
      '<button class="btn sm ghost" data-act="hxGuardGo" data-arg="sl">Andere Kreatur (SL trägt ein)</button><button class="btn sm ghost" data-act="hxGuardGo" data-arg="x">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'hxGuardGo');
  return true;
}
function hxGuardAsk(ch, c, save) {
  if (!hxGuardReady(ch, c, save)) return false;
  if (attackBusy(ch) || promptOpen()) {
    bannerToast('Erst die offene Abfrage', 'Trage deinen eigenen Treffer ein, danach geht das Abfangen.');
    return false;
  }
  const l = c.lv('hxguard'),
    name = save ? 'Rettender Zug' : 'Abfangen',
    range = save ? '3' : l >= 18 && c.subOf('hxguard') === 'protector' ? '4,5' : l >= 13 ? '3' : '1,5';
  /* Audit 27.12.: Am Tisch genügt ein Tipp auf den Mitspieler; seinen Treffer kennt die App */
  if (!save && slAtTable() && hxGuardPick(ch, name)) return true;
  if (
    !slAtTable() &&
    !window.confirm(
      save
        ? 'Fällt ein Verbündeter höchstens 3 m von dir durch einen Angriff auf 0 TP?\nSein Spieler weiss das; sofortiger Tod zählt nicht.'
        : 'SL: Trifft ein Angriff eine andere Kreatur höchstens ' + range + ' m von dir?\nDu musst den Angreifer sehen.'
    )
  )
    return false;
  const o = (S.hxGuardPend = { ...resolutionRef(ch), save });
  const desc = save
    ? 'Der Verbündete bleibt auf 1 TP. Du erleidest 2W10 unveränderlichen Schaden.'
    : 'Gib den vollen Schaden des Angriffs an, so wie die SL ihn nennt. Eine Resistenz rechnet dein Verbündeter danach selbst ab. Die App berechnet die Reduktion und deine Schadensübernahme.';
  orbPrompt(
    '<div class="pr resolution-card hx-guard"><b>' +
      name +
      '</b><p>' +
      desc +
      '</p>' +
      (save
        ? ''
        : '<label>Schaden am Verbündeten <input id="hxGuardN" type="number" inputmode="numeric" min="1" max="1000000" step="1" placeholder="TP"></label>' +
          hxGuardToHtml()) +
      '<p>' +
      (save
        ? 'SL trägt das Ergebnis beim Verbündeten ein.'
        : 'Wählst du einen Mitspieler, verringert die App seine offene Schadensabfrage; sonst trägt die SL das Ergebnis ein.') +
      ' Deine TP werden direkt aktualisiert.</p><div class="chips"><button class="btn" data-act="hxGuardGo" data-arg="ok">Würfeln und anwenden</button><button class="btn ghost" data-act="hxGuardGo" data-arg="x">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'hxGuardGo');
  return true;
}
/* Lebensfluss: Betrag wählen, eigene TP zahlen, dann Ziel */
function bwFlowMax(ch, c) {
  return Math.min(2 * c.lv('bw'), Math.max(0, (ch.play.hp ?? c.hpMax) - 1));
}
function bwFlowAsk(ch, c) {
  const max = bwFlowMax(ch, c),
    o = (S.bwFlowPend = { ...resolutionRef(ch), late: true });
  orbPrompt(
    '<div class="pr resolution-card"><b>Lebensfluss</b><p>Wie viele TP opferst du? Höchstens ' +
      max +
      '.</p><label>TP <input id="bwFlowN" type="number" inputmode="numeric" min="1" max="' +
      max +
      '" value="' +
      max +
      '"></label><div class="chips end"><button class="btn" data-act="bwFlowGo">Weiter</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'bwFlowGo');
}
XA.bwFlowGo = (t) => {
  const o = S.bwFlowPend,
    ch = cur();
  if (
    !o ||
    !resolutionButtonOK(t, o, 'bwFlowGo') ||
    !resolutionLive('bwFlowPend', 'bwFlowGo') ||
    !pendingOwnerOK(o, 'Lebensfluss')
  )
    return false;
  const c = derive(ch, S.hb),
    n = Number($('#bwFlowN')?.value);
  if (!Number.isSafeInteger(n) || n < 1 || n > bwFlowMax(ch, c)) {
    bannerToast('Lebensfluss', 'Zwischen 1 und ' + bwFlowMax(ch, c) + ' TP.');
    return false;
  }
  S.bwFlowPend = null;
  orbPrompt('');
  ch.play.hp = (ch.play.hp ?? c.hpMax) - n;
  tLog('Lebensfluss', n + ' eigene TP geopfert.');
  commitChar(ch, false);
  healPrompt(ch, n, 'Lebensfluss', false, { allowSelf: false });
  return true;
};
/* Audit 27.12.: Blockierpuppe und Schutzimpuls schützen Mitspieler – der Wurf geht wie beim Abfangen an dessen offene
   Schadensfrage; vorher zog die App ihn beim Schützenden selbst ab */
function hxShield(ch, title, self) {
  const n = Number(S.log[0]?.total),
    pl = S.camp && typeof players === 'function' ? players().filter(([u]) => u !== UID) : [];
  if (!pl.length || !(n > 0)) return false;
  const own = self && S.hitPend && S.hitPend.cid === ch.id && !S.hitPend.heal;
  if (own) return false;
  if (outgoingResolutionOpen()) return false;
  const o = (S.hxShieldPend = { ...resolutionRef(ch), late: true, n, title, keys: pl.map(([u]) => u) });
  orbPrompt(
    '<div class="pr resolution-card"><b>' +
      esc(title) +
      ': ' +
      n +
      ' Schaden weniger</b><p>Wen schützt du?</p><div class="chips">' +
      pl
        .map(
          ([u, p], i) =>
            '<button class="btn sm" data-act="hxShieldGo" data-arg="' +
            i +
            '">' +
            esc(tableCharLabel(u, p)) +
            '</button>'
        )
        .join('') +
      '<button class="btn sm ghost" data-act="hxShieldGo" data-arg="x">Andere Kreatur (SL trägt ein)</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'hxShieldGo');
  return true;
}
XA.hxShieldGo = (t, a) => {
  const o = S.hxShieldPend;
  if (
    !o ||
    !resolutionButtonOK(t, o, 'hxShieldGo') ||
    !resolutionLive('hxShieldPend', 'hxShieldGo') ||
    !pendingOwnerOK(o, o.title)
  )
    return false;
  const u = o.keys[+a],
    to = u && S.table?.[u] ? String(S.table[u].char || '') : '';
  resolutionDiscard('hxShieldPend', 'hxShieldGo');
  if (to)
    pushLog({
      cid: o.cid,
      label: o.title,
      total: o.n,
      detail: 'Abfangen für ' + to + ' · ' + o.n + ' verhindert · ' + o.title,
      share: true,
      pub: 'all',
      to: u
    });
  return true;
};
XA.hxGuardGo = (t, a) => {
  const o = S.hxGuardPend;
  if (
    !o ||
    !(o.keys ? /^(x|sl|p\d+)$/ : /^(ok|x)$/).test(a) ||
    !resolutionButtonOK(t, o, 'hxGuardGo') ||
    !resolutionLive('hxGuardPend', 'hxGuardGo') ||
    !pendingOwnerOK(o, 'Bollwerk')
  )
    return false;
  if (a === 'x') {
    resolutionDiscard('hxGuardPend', 'hxGuardGo');
    return true;
  }
  const ch = S.chars[o.cid],
    c = derive(ch, S.hb),
    l = c.lv('hxguard'),
    save = o.save,
    name = save ? 'Rettender Zug' : 'Abfangen';
  if (!hxGuardReady(ch, c, save) || attackBusy(ch)) return false;
  const pick = o.keys ? (a === 'sl' ? '' : o.keys[+a.slice(1)]) : null,
    raw = $('#hxGuardN')?.value,
    known = pick ? hxGuardHit(pick) : null;
  let n = pick === null ? Number(raw) : known;
  if (pick === null && !save && (!raw || !Number.isSafeInteger(n) || n < 1 || n > 1000000)) {
    bannerToast('Ungültiger Schaden', 'Gib eine positive ganze Schadensmenge ein.');
    return false;
  }
  const toKey = pick ? 'u:' + pick : save || pick === '' ? '' : $('#hxGuardTo')?.value || '',
    to = toKey.startsWith('u:') && S.table && S.table[toKey.slice(2)] ? String(S.table[toKey.slice(2)].char || '') : '';
  if (!tSpend(ch, 'r', name)) return false;
  const r = rollExpr(
    save ? '2W10' : '1W' + HX_DIE(l) + '+' + (Math.max(1, c.mod.con) + c.pb) + (l >= 20 ? '+1W6' : '')
  );
  /* Treffer unbekannt: der ganze Wurf zählt */
  if (n === null) n = r.total;
  const prevented = save ? 0 : Math.min(n, r.total),
    /* PO 25.12.: Bollwerk trägt nur die Hälfte, die Lebenswacht ab 6 nichts */
    own = save ? r.total : l >= 6 && c.subOf('hxguard') === 'protector' ? 0 : Math.floor(prevented / 2);
  if (save) ch.play.res.hxg_save = (+ch.play.res.hxg_save || 0) + 1;
  resolutionDiscard('hxGuardPend', 'hxGuardGo');
  /* R3-01 (Grossrunde 7.12.): mit gewähltem Mitspieler beginnt der geteilte Eintrag mit «Abfangen für <Name> · N verhindert»;
     dessen Gerät verringert damit die offene Schadensabfrage (interceptIncoming, encounter.js) */
  const detail =
    (to ? 'Abfangen für ' + to + ' · ' + prevented + ' verhindert · ' : '') +
    r.detail +
    ' · ' +
    (save
      ? 'Verbündeter bleibt auf 1 TP'
      : prevented +
        ' Schaden verhindert' +
        (pick !== null && !known ? '' : '; Verbündeter erleidet noch ' + (n - prevented))) +
    ' · ' +
    own +
    ' unveränderlicher eigener Schaden.' +
    (to ? '' : ' SL trägt Fremd-TP ein.');
  pushLog({
    cid: ch.id,
    label: name,
    total: save ? own : prevented,
    detail,
    share: true,
    ...(to ? { pub: 'all', to: toKey.slice(2) } : {}) /* GPT-01/04 */
  });
  if (own > 0) hpChange(ch, 'dmg', own, false, save ? 'hxg_save' : 'hx_intercept');
  else commitChar(ch);
  bannerToast(
    name,
    save
      ? 'Verbündeter: 1 TP · eigener Schaden ' + own
      : 'Verhindert: ' +
          prevented +
          (pick !== null && !known ? '' : ' · Verbündeter: ' + (n - prevented) + ' Schaden') +
          ' · du: ' +
          own +
          ' Schaden'
  );
  return true;
};
function hxCellAsk(ch, c) {
  const r = c.res.find((x) => x.k === 'hxf_cell'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  const pools = hdPools(c, ch.play).filter((p) => p.used < p.n);
  if (
    !r ||
    u === null ||
    u >= r.max ||
    canAct(ch) ||
    !pools.length ||
    !offTurnGate('Gedächtnis des Fleisches') ||
    (inFight(ch) && rule('strict') && tLeft(ch, 'b') <= 0)
  ) {
    bannerToast('Gedächtnis des Fleisches', 'Keine gültige Nutzung, Bonusaktion oder Trefferwürfel verfügbar.');
    return false;
  }
  const o = (S.hxCellPend = { ...resolutionRef(ch) });
  orbPrompt(
    '<div class="pr resolution-card hx-cell"><b>Gedächtnis des Fleisches</b><p>Bonusaktion · Einen verfügbaren Trefferwürfel ausgeben. Erst die Auswahl verbraucht Ressourcen.</p><div class="chips">' +
      pools
        .map(
          (p) =>
            '<button class="btn" data-act="hxCellGo" data-arg="' +
            p.d +
            '">W' +
            p.d +
            ' · ' +
            (p.n - p.used) +
            ' verfügbar</button>'
        )
        .join('') +
      '<button class="btn ghost" data-act="hxCellGo" data-arg="x">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'hxCellGo');
  return true;
}
XA.hxCellGo = (t, a, p, ch) => {
  const o = S.hxCellPend;
  if (
    !o ||
    !resolutionButtonOK(t, o, 'hxCellGo') ||
    !resolutionLive('hxCellPend', 'hxCellGo') ||
    !pendingOwnerOK(o, 'Gedächtnis des Fleisches')
  )
    return false;
  ch = S.chars[o.cid];
  if (a === 'x') {
    resolutionDiscard('hxCellPend', 'hxCellGo');
    return true;
  }
  const c = derive(ch, S.hb),
    r = c.res.find((x) => x.k === 'hxf_cell'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null,
    d = Number(a),
    pool = hdPools(c, ch.play).find((p) => p.d === d && p.used < p.n);
  if (
    !r ||
    u === null ||
    u >= r.max ||
    !pool ||
    canAct(ch) ||
    !offTurnGate('Gedächtnis des Fleisches') ||
    (inFight(ch) && rule('strict') && tLeft(ch, 'b') <= 0)
  )
    return false;
  if (!spendHdDie(ch, d)) return false;
  tSpend(ch, 'b', 'Gedächtnis des Fleisches', true);
  ch.play.res[r.k] = u + 1;
  resolutionDiscard('hxCellPend', 'hxCellGo');
  commitChar(ch);
  return true;
};
/* Schaden zurück an den Angreifer: wer am Zug ist, sonst das gewählte Ziel, sonst fragt die App */
/* Reaktion auf einen Gegner: wer am Zug ist, sonst das gewählte Ziel */
const foeNow = () => (onlineFight() && [S.combat.turn, S.tgt].find((k) => slFoes().some((x) => x.key === k))) || '';
/* Reaktion mit Rettungswurf: geht ohne weiteres Fenster an die SL (PO 27.12.) */
function foeReact(o) {
  const to = foeNow(),
    go = (k) => hitCond({ conds: [], ...o, tgt: k || '' });
  if (to || !onlineFight() || !dmgTgtAsk(o.label + ' (' + o.ab + '-Rettungswurf SG ' + o.dc + ')', go)) go(to);
}
function hxStrikeBack(ch, expr, label, type) {
  tRoll(expr, label + ': ' + type + 'schaden');
  const n = Math.max(1, Number(S.log[0]?.total) || 0);
  if (!onlineFight()) return;
  const to = foeNow(),
    go = (k) => k && applyPrompt(k, n, label, '', null, null, type);
  if (to) go(to);
  else dmgTgtAsk(label + ': ' + n + ' Schaden', go, { rolled: true });
}
/* Vertrautes Gesicht (PO 27.12.): Die Reaktion kommt nach dem Treffer. Die App würfelt den Angriff neu; verfehlt er jetzt, ist
   der offene Treffer erledigt. Den Bonus kennt das Gerät aus dem Bestiarium, sonst gilt der alte Wurf als Massstab der SL. */
function hxFaceReroll(ch, c) {
  const h = S.hitPend,
    open = h && !h.heal && !h.comp && h.cid === ch.id,
    by = open ? String(h.by || '') : '',
    foe = open && onlineFight() ? (S.combat.npcs || []).find((n) => by.startsWith(n.name + ': ')) : null,
    at = foe && BESTIARY[foe.mid]?.[7]?.find((x) => by.slice(foe.name.length + 2).startsWith(x[0])),
    r = rollExpr('1W20'),
    n = r.total,
    sum = at ? n + (+at[1] || 0) : null,
    miss = n === 1 || (sum !== null && n !== 20 && sum < c.ac);
  if (foe) fxSet(ch.play, 'hxFace', 'n:' + foe.id);
  pushLog({
    cid: ch.id,
    label: 'Vertrautes Gesicht: neuer Angriffswurf',
    groups: r.groups,
    total: sum ?? n,
    detail:
      r.detail +
      (sum === null
        ? ' · SL zählt den Angriffsbonus dazu, das schlechtere Ergebnis gilt'
        : ' ' + sgn(+at[1] || 0) + (miss ? ' · verfehlt RK ' + c.ac : ' · trifft trotzdem RK ' + c.ac)) +
      (!miss && h?.crit && n < 20 ? ' · kein kritischer Treffer mehr, Schaden der SL erfragen' : ''),
    sides: 20,
    nat: n,
    share: true
  });
  commitChar(ch, false);
  if (!open || !miss) {
    if (open) hitPrompt(h);
    return;
  }
  S.hitPend = null;
  orbPrompt('');
  hitDone(h);
  bannerToast('Vertrautes Gesicht', 'Der Angriff geht daneben.');
  hitFlush();
}
const HX_FORMS = ['Klinge', 'Panzer', 'Greifer', 'Sehne', 'Flügel'];
function hxThreadLive(ch, c = derive(ch, S.hb)) {
  return !!(ch.play.hxThread === true && c.lv('hxthread') && !canAct(ch));
}
/* HX actions: use existing turn tracking, rolls and resource counters. Target-specific conditions remain SL-confirmed. */
/* Hinweis unter dem ersten Impuls: Zusatznutzen und Unterklasse mit den aktuellen Werten (am Tisch anwenden) */
/* Gedankenimpuls und Fadenschlag 1W10 (PO 4.12./25.12./26.12.), Fadenschlag ab Stufe 13 1W12 */
function hxPulseDie(c, cid) {
  return cid !== 'hxthread' ? '1W10' : c.lv(cid) >= 13 ? '1W12' : '1W10';
}
function hxPulseTail(c, cid) {
  const l = c.lv(cid),
    sub = l >= 3 ? c.subOf(cid) : null,
    dc = 8 + c.pb + c.mod.int,
    w = (a, b, d) => '1W' + (l >= 18 ? d : l >= (cid === 'hxmind' ? 10 : 14) ? b : a);
  if (cid === 'hxmind') {
    const push =
      'Gedankenstoss: STÄ-RW SG ' +
      dc +
      ', bei Misserfolg ' +
      (sub === 'kinetic' ? (l >= 10 ? '6' : '3') : '1,5') +
      ' m ' +
      (sub === 'kinetic' ? 'wegstossen oder zu dir ziehen' : 'wegstossen');
    const head = 'Einmal pro Magieaktion bei einem Treffer wählbar: ';
    const psi =
      l >= 2
        ? ' Psionikpunkte: Telekinetischer Stoss (1, statt Gedankenstoss, bis ' +
          (sub === 'kinetic' && l >= 10 ? '12 m, wirft um)' : '6 m)') +
          (l >= 5 ? ', Mentale Fessel (1)' : '') +
          (l >= 9 ? ', Gedankenbruch (2)' : '') +
          '; höchstens eine pro Zug.'
        : '';
    return (
      (sub === 'dominion'
        ? head +
          push +
          ' oder Ablenkung (WEI-RW SG ' +
          dc +
          ', bei Misserfolg keine Gelegenheitsangriffe und Nachteil auf den nächsten Angriff' +
          (l >= 10 ? ', nächster Angriff eines Gefährten mit Vorteil' : '') +
          ' bis zu deinem nächsten Zug' +
          (l >= 18 ? '; Ablenkung gegen zwei getroffene Ziele' : '') +
          ').'
        : sub === 'fracture'
          ? head +
            push +
            '. Stattdessen einmal pro Zug: Mentalbruch +' +
            (l >= 18 ? '2W6' : l >= 10 ? '1W8' : '1W6') +
            ' psychisch.'
          : head + push + '.') + psi
    );
  }
  const net =
    l >= 7
      ? ' Fadennetz: einmal pro Aktion bis ' +
        (sub === 'threads' && l >= 14 ? '6' : '3') +
        ' m zum Ursprung ziehen oder festhalten (STÄ-RW SG ' +
        dc +
        ').'
      : '';
  return (
    'Ursprung je Angriff: du oder dein Träger, Ziel in 9 m davon.' +
    (l >= 2 ? ' Gespannter Faden: einmal pro Aktion +1W6 Hieb vom Träger aus.' : '') +
    net +
    (sub === 'marionette'
      ? ' Marionettenhieb: einmal pro Aktion +' + w(6, 8, 10) + ' Hieb, wenn das Ziel höchstens 1,5 m vom Träger steht.'
      : sub === 'swarm'
        ? l >= 18
          ? ' Breiter Schwarm: einmal pro Aktion je 1W8 + INT-Mod Stich an bis zu zwei andere Feinde in 3 m um das Ziel.'
          : ' Schwarmstich: einmal pro Aktion ' +
            (l >= 14 ? '1W8' : '1W6') +
            ' + INT-Mod Stich an einen zweiten Feind in 1,5 m um das Ziel.'
        : '') +
    (l >= 20 ? ' Vom Träger aus: halbe Deckung ignoriert.' : '')
  );
}
(function () {
  const add = (o) => {
    const old = o.check;
    o.check = (ch, c) => (!o.when(c) ? 'Merkmal aktuell nicht verfügbar.' : old ? old(ch, c) : null);
    FEAT_ACTIONS.push(o);
  };
  const note = (id, n, cost, when, detail, res) =>
    add({
      id,
      n,
      cost,
      when,
      res,
      sub: typeof detail === 'function' ? detail : () => detail,
      run: (ch, c) => tLog(n, typeof detail === 'function' ? detail(c) : detail)
    });
  const forms = HX_FORMS;
  for (let mask = 1; mask < 32; mask++) {
    const chosen = forms.filter((f, i) => mask & (1 << i));
    if (chosen.length > 3) continue;
    for (const epic of [false, true]) {
      if (!epic && chosen.length === 3) continue;
      add({
        id: 'hx_form_' + mask + (epic ? 'e' : ''),
        active: true,
        n: 'Wandel: ' + chosen.join(' + '),
        cost: epic ? 'f' : 'b',
        when: (c) => {
          let l = c.lv('hxform');
          if (chosen.includes('Flügel') && l < 9) return false;
          return epic
            ? l >= 13 && (l >= 20 || chosen.length === 2) && !offTurn() && !onceUsed(c.char, 'hx_form')
            : l > 0 && l < 13 && chosen.length === (l >= 7 ? 2 : 1) && !onceUsed(c.char, 'hx_form');
        },
        run: (ch, c) => {
          ch.play.hxForms = chosen.slice();
          onceMark(ch, 'hx_form');
          tLog(
            'Wandelgestalt',
            chosen.join(' + ') +
              ' bleibt aktiv, bis du wechselst oder beendest, kampfunfähig wirst oder eine Rast endet.' +
              ' Greifer-Reichweite und bedingte Effekte: SL beachten.'
          );
          if (c.lv('hxform') >= 14 && c.subOf('hxform') === 'mimic' && hxOptional(ch, c, 'hxf_trug', HX_TRUG_Q))
            stdRun(ch, c, 'disengage');
        },
        pre: (ch, c) =>
          c.lv('hxform') >= 14 && c.subOf('hxform') === 'mimic' && hxOptionalOK(ch, c, 'hxf_trug')
            ? [['hxf_trug', HX_TRUG_Q]]
            : []
      });
    }
  }
  add({
    id: 'hx_cell',
    n: 'Gedächtnis des Fleisches – Trefferwürfel',
    cost: 'b',
    res: 'hxf_cell',
    when: (c) => c.lv('hxform') >= 15,
    run: () => {}
  });
  add({
    id: 'hx_form_end',
    n: 'Wandelgestalt beenden',
    cost: 'f',
    when: (c) => c.lv('hxform') > 0 && Array.isArray(c.char.play.hxForms) && c.char.play.hxForms.length > 0,
    run: (ch) => {
      delete ch.play.hxForms;
      tLog('Wandelgestalt', 'Anpassungen beendet. Falls in der Luft: SL prüft Sturz.');
    }
  });
  add({
    id: 'hx_form_panzer',
    n: 'Wandelpanzer – Schaden mindern',
    cost: 'r',
    when: (c) =>
      c.lv('hxform') > 0 && (Array.isArray(c.char.play.hxForms) ? c.char.play.hxForms : []).includes('Panzer'),
    sub: 'Wenn dich ein Angriff trifft' /* PO 3.12.: keine Rückfrage mehr */,
    run: (ch, c) =>
      hitLess(
        tRoll(
          (c.lv('hxform') >= 18 && c.subOf('hxform') === 'horror' ? '2' : '1') +
            'W' +
            HX_DIE(c.lv('hxform')) +
            (c.mod.con ? sgn(c.mod.con).replace('−', '-') : ''),
          'Wandelpanzer (Schaden verringern)'
        ),
        'Wandelpanzer'
      )
  });
  add({
    id: 'hx_bone',
    n: 'Knochenspitzen',
    cost: 'f',
    active: true,
    when: (c) =>
      c.lv('hxform') >= 6 &&
      c.subOf('hxform') === 'horror' &&
      (Array.isArray(c.char.play.hxForms) ? c.char.play.hxForms : []).includes('Panzer'),
    check: hxBusy,
    sub: (c) => 'Nach Wandelpanzer, Angreifer in 1,5 m · 1W' + HX_DIE(c.lv('hxform')) + ' ' + sgn(c.mod.con) + ' Stich',
    run: (ch, c) =>
      hxStrikeBack(ch, '1W' + HX_DIE(c.lv('hxform')) + sgn(c.mod.con).replace('−', '-'), 'Knochenspitzen', 'Stich')
  });
  for (const [id, cid, n, dmg] of [
    ['hx_mind', 'hxmind', 'Gedankenimpuls', 'Psychisch', '18 m'],
    ['hx_mind_force', 'hxmind', 'Gedankenimpuls (Energie)', 'Energie', '18 m'],
    ['hx_thread', 'hxthread', 'Fadenschlag', 'Hieb', '9 m vom Ursprung'],
    ['hx_thread_force', 'hxthread', 'Fadenschlag (Energie)', 'Energie', '9 m vom Ursprung']
  ]) {
    add({
      id,
      n,
      cost: 'a',
      magic: true,
      grp: 'Angriff',
      when: (c) => c.lv(cid) >= (id === 'hx_mind_force' ? 7 : id === 'hx_thread_force' ? 20 : 1),
      check: () => (S.sa || S.dp ? 'Schliesse zuerst den laufenden Angriffs-/Schadensdialog ab.' : null),
      sub: (c) =>
        HX_PULSE(c.lv(cid)) +
        (HX_PULSE(c.lv(cid)) === 1 ? ' Angriff · ' : ' Angriffe · ') +
        hxPulseDie(c, cid) +
        ' ' +
        sgn(c.mod.int) +
        ' · ' +
        dmg +
        ' · ' +
        (cid === 'hxmind' ? (c.lv(cid) >= 9 ? '27 m' : '18 m') : '9 m vom Ursprung'),
      run: (ch, c) => {
        turnSt(ch).atk = 0;
        if (cid === 'hxmind') onceMark(ch, id === 'hx_mind' ? 'hx_mind_p' : 'hx_mind_e');
        spellAttack(
          ch,
          { name: n, id },
          HX_PULSE(c.lv(cid)),
          hxPulseDie(c, cid) + sgn(c.mod.int).replace('−', '-'),
          cid === 'hxmind' ? '' : hxPulseTail(c, cid),
          dmg,
          c.pb + c.mod.int + (+ch.misc.atk || 0),
          { kind: 'attack:spell:ranged', dtype: dmg }
        );
      }
    });
  }
  /* Nachhall (Gedankenformer 2, PO 25.12.): Bonusaktion nach einem Gedankenimpuls im selben Zug */
  const echoNo = (ch) =>
    S.sa || S.dp
      ? 'Schliesse zuerst den laufenden Angriffs-/Schadensdialog ab.'
      : inFight(ch) && turnTrack() && !onceUsed(ch, 'hx_mind_p') && !onceUsed(ch, 'hx_mind_e')
        ? 'Zuerst Gedankenimpuls in diesem Zug.'
        : null;
  add({
    id: 'hx_echo',
    n: 'Nachhall: weiterer Impuls',
    cost: 'b',
    when: (c) => c.lv('hxmind') >= 2,
    check: echoNo,
    sub: (c) =>
      'Nach Gedankenimpuls · 1W10' +
      (c.lv('hxmind') >= 5 ? ' ' + sgn(c.mod.int) : '') +
      ' · ' +
      (c.lv('hxmind') >= 9 ? '27 m' : '18 m'),
    run: (ch, c) => {
      const dmg = onceUsed(ch, 'hx_mind_e') ? 'Energie' : 'Psychisch';
      spellAttack(
        ch,
        { name: 'Nachhall', id: 'hx_mind_echo' },
        1,
        hxPulseDie(c, 'hxmind') + (c.lv('hxmind') >= 5 ? sgn(c.mod.int).replace('−', '-') : ''),
        '',
        dmg,
        c.pb + c.mod.int + (+ch.misc.atk || 0),
        {
          kind: 'attack:spell:ranged',
          dtype: dmg
        }
      );
    }
  });
  add({
    id: 'hx_echo_move',
    n: 'Nachhall: Gefährten schieben',
    cost: 'b',
    when: (c) => c.lv('hxmind') >= 2,
    check: echoNo,
    sub: () => 'Nach Gedankenimpuls · einverstandene Kreatur in 9 m bis zu 3 m weit, ohne Gelegenheitsangriffe',
    run: () =>
      tLog(
        'Nachhall',
        'Eine einverstandene sichtbare Kreatur in 9 m bewegt sich bis zu 3 m, ohne Gelegenheitsangriffe.'
      )
  });
  /* Fadensturm (Fadenlenker 15, PO 4.12.): 1× pro kurzer Rast zwei zusätzliche Fadenschläge in derselben Magieaktion */
  for (const [id, n, dmg, lv] of [
    ['hx_thread_storm', 'Fadensturm', 'Hieb', 15],
    ['hx_thread_storm_force', 'Fadensturm (Energie)', 'Energie', 20]
  ])
    add({
      id,
      n,
      cost: 'a',
      magic: true,
      res: 'hxt_storm',
      when: (c) => c.lv('hxthread') >= lv && c.res.some((x) => x.k === 'hxt_storm'),
      check: () => (S.sa || S.dp ? 'Schliesse zuerst den laufenden Angriffs-/Schadensdialog ab.' : null),
      sub: (c) =>
        HX_PULSE(c.lv('hxthread')) +
        2 +
        ' Angriffe · ' +
        hxPulseDie(c, 'hxthread') +
        ' ' +
        sgn(c.mod.int) +
        ' · ' +
        dmg +
        ' · 9 m vom Ursprung',
      run: (ch, c) => {
        turnSt(ch).atk = 0;
        spellAttack(
          ch,
          { name: n, id },
          HX_PULSE(c.lv('hxthread')) + 2,
          hxPulseDie(c, 'hxthread') + sgn(c.mod.int).replace('−', '-'),
          hxPulseTail(c, 'hxthread'),
          dmg,
          c.pb + c.mod.int + (+ch.misc.atk || 0),
          { kind: 'attack:spell:ranged', dtype: dmg }
        );
      }
    });
  note(
    'hx_hand',
    'Telekinetische Hand',
    'a',
    (c) => c.lv('hxmind') >= 2,
    (c) =>
      'Unbeaufsichtigtes Objekt bis ' +
      (c.lv('hxmind') >= 3 && c.subOf('hxmind') === 'kinetic' ? 15 : 5) +
      ' kg in 9 m um bis zu 3 m bewegen; kein Angriff, keine getragenen Gegenstände, keine Aktivierung magischer Gegenstände.'
  );
  /* Psionikenergie (Balance C04): Kosten beim Einsatz, Wirkung und Rettungswurf am Tisch */
  const psiDc = (c) => 'SG ' + (8 + c.pb + c.mod.int);
  for (const [id, n, cost, lv, k, txt] of [
    [
      'hx_psi_barrier',
      'Mentale Barriere',
      'r',
      2,
      1,
      (c) => 'Schaden dieser Instanz um 2W6 ' + sgn(c.mod.int) + ' senken (mindestens 0; nicht bei geopferten TP).'
    ],
    [
      'hx_psi_wave',
      'Psionische Welle',
      'a',
      11,
      2,
      (c) =>
        'Feinde deiner Wahl in 6 m: STÄ-RW ' +
        psiDc(c) +
        '; Misserfolg 5W8 psychisch und 3 m weg, Erfolg halber Schaden. Kein Gedankenimpuls in dieser Aktion.'
    ],
    [
      'hx_psi_dom',
      'Mentale Dominanz',
      'a',
      17,
      3,
      (c) =>
        'Eine sichtbare Kreatur in 18 m: WEI-RW ' +
        psiDc(c) +
        '; Misserfolg gelähmt bis Ende ihres nächsten Zuges. Kein Gedankenimpuls in dieser Aktion.'
    ]
  ])
    add({
      id,
      n,
      cost,
      magic: cost === 'a',
      res: 'hxm_psi',
      resN: k,
      when: (c) => c.lv('hxmind') >= lv && ((cost === 'r' && offTurn()) || !onceUsed(c.char, 'hx_psi')),
      sub: txt /* PO 3.12.: Psionische Barriere ohne Auslöser-Rückfrage; die Bedingung steht im Regeltext */,
      run: (ch, c) => {
        if (cost !== 'r' || !offTurn()) onceMark(ch, 'hx_psi');
        if (id === 'hx_psi_barrier')
          hitLess(
            tRoll('2W6' + sgn(c.mod.int).replace('−', '-'), 'Mentale Barriere (Schaden verringern)'),
            'Mentale Barriere'
          );
        else if (id === 'hx_psi_wave')
          saveDmg({
            label: n,
            expr: '5W8',
            ab: 'STÄ',
            dc: 8 + c.pb + c.mod.int,
            half: true,
            type: 'Psychisch',
            areaMax: 25,
            tail: 'Bei Misserfolg 3 m wegstossen; Position und Ziele durch SL.'
          });
        else
          saveCond({
            label: n,
            ab: 'WEI',
            dc: 8 + c.pb + c.mod.int,
            conds: ['paralyzed'],
            dur: 'tgt',
            fx: 'bis zum Ende seines nächsten Zuges'
          });
      }
    });
  add({
    id: 'hx_thread_place',
    n: 'Fadenträger erzeugen / bewegen',
    cost: 'b',
    when: (c) => c.lv('hxthread') > 0,
    sub: (c) =>
      'SL: Träger innerhalb ' +
      (c.lv('hxthread') >= 9 ? 27 : 18) +
      ' m, Verschiebung bis ' +
      (c.lv('hxthread') >= 20 ? 12 : c.lv('hxthread') >= 9 ? 9 : 6) +
      ' m; keine eigene Kreatur.',
    check: () =>
      !slAtTable() &&
      !window.confirm(
        'SL: Ist der Zielpunkt frei, in Reichweite und siehst du ihn?\nGilt auch fürs Versetzen des Trägers.'
      )
        ? 'Position nicht bestätigt.'
        : null,
    run: (ch, c) => {
      ch.play.hxThread = true;
      onceMark(ch, 'hx_thread_put');
      tLog('Fadenkunst', 'Träger aktiv; Position durch SL markieren.');
    }
  });
  /* PO 27.12. (Fadenlenker auf Stärke A): Stolperfäden, Fangnetz und Fadenzug gehen wie Zauber an die SL */
  add({
    id: 'hx_thread_trip',
    n: 'Stolperfäden: Fadenschlag',
    cost: 'r',
    magic: true,
    when: (c) => c.lv('hxthread') >= 3 && hxThreadLive(c.char, c),
    check: hxBusy,
    sub: 'Wenn ein Gegner den Bereich von 3 m um deinen Träger verlässt',
    run: (ch, c) =>
      spellAttack(
        ch,
        { name: 'Stolperfäden', id: 'hx_thread_trip' },
        1,
        hxPulseDie(c, 'hxthread') + sgn(c.mod.int).replace('−', '-'),
        '',
        'Hieb',
        c.pb + c.mod.int + (+ch.misc.atk || 0),
        { kind: 'attack:spell:ranged', dtype: 'Hieb' }
      )
  });
  add({
    id: 'hx_thread_net',
    n: 'Fangnetz',
    cost: 'b',
    res: 'hxt_net',
    when: (c) => c.lv('hxthread') >= 9 && hxThreadLive(c.char, c),
    check: hxBusy,
    sub: 'Gegner deiner Wahl in 3 m um den Träger: STÄ-Rettungswurf oder festgesetzt',
    run: (ch, c) =>
      saveCond({
        label: 'Fangnetz',
        ab: 'STÄ',
        dc: 8 + c.pb + c.mod.int,
        conds: ['restrained'],
        dur: 'tgt',
        areaMax: 25,
        fx: 'bis zum Ende seines nächsten Zuges'
      })
  });
  add({
    id: 'hx_thread_pull',
    n: 'Fadenzug',
    cost: 'f',
    when: (c) =>
      c.lv('hxthread') >= 3 &&
      c.subOf('hxthread') === 'threads' &&
      hxThreadLive(c.char, c) &&
      (!turnTrack() || onceUsed(c.char, 'hx_thread_put')) &&
      !onceUsed(c.char, 'hx_thread_pull'),
    check: hxBusy,
    sub: 'Nach dem Setzen des Trägers · eine Kreatur in 3 m um ihn',
    run: (ch, c) => {
      onceMark(ch, 'hx_thread_pull');
      saveCond({
        label: 'Fadenzug',
        ab: 'STÄ',
        dc: 8 + c.pb + c.mod.int,
        conds: [],
        dur: 'next',
        fx:
          'bis zu ' +
          (c.lv('hxthread') >= 14 ? 6 : 3) +
          ' m verschoben, Bewegungsrate −4,5 m bis zum Beginn des nächsten Zuges von ' +
          (ch.name || 'dir')
      });
    }
  });
  add({
    id: 'hx_thread_end',
    n: 'Fadenträger auflösen',
    cost: 'f',
    when: (c) => hxThreadLive(c.char, c),
    run: (ch) => {
      delete ch.play.hxThread;
      fxSet(ch.play, 'hxSwarmView', false);
      fxSet(ch.play, 'hxSwarmCloud', false);
      tLog('Fadenkunst', 'Träger aufgelöst oder ausser Reichweite.');
    }
  });
  note(
    'hx_thread_swap',
    'Marionettentausch',
    'b',
    (c) => c.lv('hxthread') >= 6 && c.subOf('hxthread') === 'marionette' && hxThreadLive(c.char, c),
    'Du und dein Träger in 9 m tauscht den Platz (Teleportation, keine Gelegenheitsangriffe).'
  );
  add({
    id: 'hx_thread_grip',
    n: 'Fadengriff',
    cost: 'b',
    when: (c) => c.lv('hxthread') >= 2 && hxThreadLive(c.char, c),
    sub: 'Unbeaufsichtigtes Objekt bis 10 kg um 9 m bewegen, Tür oder Hebel bedienen, Diebeswerkzeug benutzen',
    run: () => tLog('Fadengriff', 'Objekt über den Träger bewegt oder bedient; kein Angriff.')
  });
  add({
    id: 'hx_swarm_cloud',
    n: 'Schwarmwolke',
    cost: 'b',
    when: (c) => c.lv('hxthread') >= 10 && c.subOf('hxthread') === 'swarm' && hxThreadLive(c.char, c),
    check: hxBusy,
    sub: (c) =>
      (c.lv('hxthread') >= 14 ? 'Bis zu zwei Gegner' : 'Ein Gegner') +
      ' in 3 m um den Träger: KON-Rettungswurf oder Nachteil auf Angriffe',
    run: (ch, c) =>
      saveCond({
        label: 'Schwarmwolke',
        ab: 'KON',
        dc: 8 + c.pb + c.mod.int,
        conds: [],
        dur: 'next',
        ...(c.lv('hxthread') >= 14 ? { areaMax: 2 } : {}),
        fx: 'Nachteil auf Angriffe bis zum Beginn des nächsten Zuges von ' + (ch.name || 'dir')
      })
  });
  add({
    id: 'hx_safe_thread',
    n: 'Sicherer Faden',
    cost: 'b',
    when: (c) =>
      c.lv('hxthread') >= 6 &&
      c.subOf('hxthread') === 'threads' &&
      hxThreadLive(c.char, c) &&
      !onceUsed(c.char, 'hx_safe_thread'),
    check: () =>
      !slAtTable() &&
      !window.confirm(
        'SL: Steht ein einverstandener Verbündeter höchstens 3 m vom Träger?\nDer Weg bis 6 m muss frei sein.'
      )
        ? 'Auslöser nicht bestätigt.'
        : null,
    run: (ch) => {
      onceMark(ch, 'hx_safe_thread');
      tLog('Sicherer Faden', 'Verbündeten bis 6 m bewegen, ohne Gelegenheitsangriffe (SL).');
    }
  });
  note(
    'hx_thread_move',
    'Fadenträger – freie Bewegung',
    'f',
    (c) =>
      c.lv('hxthread') >= 15 &&
      hxThreadLive(c.char, c) &&
      !offTurn() &&
      !canAct(c.char) &&
      !onceUsed(c.char, 'hx_thread_move'),
    'SL: einmal pro eigenem Zug bis 6 m.'
  );
  // Enforce once-per-turn on free movement.
  const mv = FEAT_ACTIONS.find((x) => x.id === 'hx_thread_move');
  const old = mv.run;
  mv.check = (ch, c) =>
    !slAtTable() && !window.confirm('SL: Bewegst du den Träger höchstens 6 m?\nInnerhalb der Reichweite deines Fadens.')
      ? 'Position nicht bestätigt.'
      : null;
  mv.run = (ch, c) => {
    onceMark(ch, 'hx_thread_move');
    old(ch, c);
  };
  /* Der Rettungswurf geht an die SL, der Effekt steht am Gegner; Wachthieb gilt gegen jedes herausgeforderte Ziel */
  const dareDc = (c) => 8 + c.pb + c.mod.con + (c.lv('hxguard') >= 6 && c.subOf('hxguard') === 'defier' ? 1 : 0);
  const dare = (ch, c, label, max) =>
    saveCond({
      label,
      ab: 'WEI',
      dc: dareDc(c),
      conds: [],
      dur: 'next',
      dare: true,
      ...(max > 1 ? { areaMax: max } : {}),
      fx: 'muss auf ' + (ch.name || 'dich') + ' losgehen und nur dort angreifen; Angriffe gegen andere mit Nachteil',
      okFx: 'nicht gebunden'
    });
  add({
    id: 'hx_challenge',
    n: 'Herausforderung',
    cost: 'b',
    when: (c) => c.lv('hxguard') > 0,
    check: hxBusy,
    sub: (c) =>
      (c.lv('hxguard') >= 11 ? 'bis zu zwei Ziele' : 'ein Ziel') +
      ' in ' +
      (c.lv('hxguard') >= 9 ? '9' : '6') +
      ' m: WEI-RW SG ' +
      dareDc(c) +
      ' oder das Ziel muss eine Runde lang dich angreifen · Wachthieb gegen das Ziel in diesem Zug',
    run: (ch, c) => dare(ch, c, 'Herausforderung', c.lv('hxguard') >= 11 ? 2 : 1)
  });
  add({
    id: 'hx_intercept',
    n: 'Abfangen',
    cost: 'r',
    when: (c) => c.lv('hxguard') >= 2,
    sub: (c) =>
      '1W' +
      HX_DIE(c.lv('hxguard')) +
      sgn(Math.max(1, c.mod.con) + c.pb) +
      '; Reichweite ' +
      (c.lv('hxguard') >= 18 && c.subOf('hxguard') === 'protector' ? '4,5' : c.lv('hxguard') >= 13 ? '3' : '1,5') +
      ' m; SL prüft Treffer',
    run: () => {}
  });
  add({
    id: 'hx_roar',
    n: 'Herausforderungsruf',
    cost: 'b',
    res: 'hxg_roar',
    when: (c) => c.lv('hxguard') >= 14 && c.subOf('hxguard') === 'defier',
    check: hxBusy,
    sub: (c) => 'Bis zu drei Ziele in 9 m, WEI-RW SG ' + dareDc(c),
    run: (ch, c) => dare(ch, c, 'Herausforderungsruf', 3)
  });
  add({
    id: 'hx_fortify',
    n: 'Feste Stellung',
    cost: 'f',
    active: true,
    res: 'hxg_bastion',
    when: (c) =>
      c.lv('hxguard') >= 3 && c.subOf('hxguard') === 'bastion' && !offTurn() && !onceUsed(c.char, 'hx_fortify'),
    sub: (c) => Math.max(1, c.lv('hxguard') + c.mod.con) + ' temporäre TP · 1× pro Zug',
    run: (ch, c) => {
      onceMark(ch, 'hx_fortify');
      tHealSelf(ch, c, String(Math.max(1, c.lv('hxguard') + c.mod.con)), 'Feste Stellung', true);
    }
  });
  add({
    id: 'hx_blight_spread',
    n: 'Befall – Übertragung',
    cost: 'b',
    when: (c) => c.lv('hxblight') >= 2,
    sub: (c) =>
      'SL: ' +
      (c.lv('hxblight') >= 20 ? 'bis zu zwei neue Ziele' : 'ein neues Ziel') +
      ' in ' +
      (c.lv('hxblight') >= 6 && c.subOf('hxblight') === 'spread' ? 6 : c.lv('hxblight') >= 9 ? 4.5 : 3) +
      ' m vom Befallsziel, maximal ' +
      step(2, [
        [5, 3],
        [11, 4],
        [17, 5]
      ])(c.lv('hxblight')) +
      ' eigene Befälle.',
    check: () =>
      !window.confirm(
        'SL: Siehst du das befallene Ziel, und gibt es neue Ziele in Reichweite?\nDas befallene Ziel lebt und ist höchstens 18 m entfernt.'
      )
        ? 'Ziel nicht bestätigt.'
        : null,
    pre: (ch, c) => (c.lv('hxblight') < 20 && hxOptionalOK(ch, c, 'hxb_spread') ? [['hxb_spread', HX_SPREAD_Q]] : []),
    run: (ch, c) => {
      const second = c.lv('hxblight') >= 20 || hxOptional(ch, c, 'hxb_spread', HX_SPREAD_Q);
      tLog(
        'Übertragung',
        'Befall auf ' +
          (second ? 'bis zu zwei unterschiedliche gültige neue Ziele' : 'ein gültiges neues Ziel') +
          ' übertragen; kein sofortiger Schaden. SL verwaltet Befall, Dauer und Limit.'
      );
    }
  });
  add({
    id: 'hx_blight_wither',
    n: 'Schüttelfrost',
    cost: 'b',
    when: (c) => c.lv('hxblight') >= 10 && c.subOf('hxblight') === 'defile',
    check: () =>
      hxBlightAim() ||
      (!slAtTable() && !window.confirm('SL: Siehst du ein von dir befallenes Ziel höchstens 18 m entfernt?')
        ? 'Ziel nicht bestätigt.'
        : null),
    run: (ch, c) =>
      saveCond({
        label: 'Schüttelfrost',
        ab: 'KON',
        dc: 8 + c.pb + c.mod.con,
        conds: [],
        dur: 'next',
        fx: 'Nachteil auf alle Angriffe bis zum Beginn des nächsten Zuges von ' + (ch.name || 'dir'),
        okFx: 'nichts passiert'
      })
  });
  add({
    id: 'hx_blight_tick',
    n: 'Befall – periodischer Schaden (SL)',
    cost: 'f',
    when: (c) => c.lv('hxblight') > 0 && hxBlightTickOK(),
    check: () =>
      !hxBlightTickOK() ||
      (!onlineFight() &&
        !window.confirm(
          'SL: Beginnt gerade der Zug eines befallenen Gegners?\nDer Befall-Schaden für diesen Zug ist noch nicht gewürfelt.'
        ))
        ? 'Auslöser nicht bestätigt.'
        : null,
    sub: 'Am gemeinsamen Tisch nur höchster aktiver Befall, einmal pro Zielzug; offline SL verwaltet Dauer und Ausnahmen.',
    run: (ch, c) => hxBlightTick(ch, c)
  });
  add({
    id: 'hx_blight_burst',
    n: 'Befall – sofortiger Schaden',
    cost: 'b',
    when: (c) => c.lv('hxblight') >= 2,
    check: () =>
      hxBlightAim() ||
      (!slAtTable() && !window.confirm('SL: Siehst du einen von dir befallenen Gegner höchstens 18 m entfernt?')
        ? 'Ziel nicht bestätigt.'
        : null),
    run: (ch, c) => hxBlightBurst(ch, c)
  });
  /* Waffenangriffe ausserhalb der Angriffsaktion: Kosten zahlt die Aktion (Bonusaktion bzw. Reaktion), der Angriff zählt nicht zur Angriffsaktion */
  /* nur echte Waffenangriffe (kein waffenloser Schlag); Nachsetzen darf auch Fernkampfwaffen nutzen */
  const hxWeapon = (c, meleeOnly) => {
    /* Audit 27.12.: zuerst die zuletzt benutzte Waffe, nicht einfach die erste auf dem Bogen */
    const last = c.attacks.findIndex((a) => a.idx !== undefined && a.idx === c.char.play.hxWpn);
    if (last >= 0 && (!meleeOnly || c.attacks[last].melee)) return last;
    let i = c.attacks.findIndex((a) => a.melee && a.idx !== undefined);
    if (i < 0 && !meleeOnly) i = c.attacks.findIndex((a) => a.idx !== undefined);
    return i;
  };
  add({
    id: 'hx_reap',
    n: 'Nachsetzen',
    cost: 'b',
    when: (c) => c.lv('hxexec') >= 3 && c.subOf('hxexec') === 'reaper' && !onceUsed(c.char, 'hx_reap'),
    sub: (c) =>
      'Nur nachdem du in diesem Zug einen Feind auf 0 TP gebracht oder kritisch getroffen hast' +
      (c.lv('hxexec') >= 6 ? '; vorher bis 3 m bewegen' : ''),
    run: (ch, c) => {
      onceMark(ch, 'hx_reap');
      tLog(
        'Nachsetzen',
        'Weiterer Waffenangriff gegen eine andere Kreatur in Reichweite. Sie gilt schon als angeschlagen, und das Urteil darf dabei nochmals wirken. Löst kein weiteres Nachsetzen aus.'
      );
      const go = () => weaponAttack(ch, hxWeapon(c, false), { bonusPaid: true, reap: true });
      const last = turnSt(ch).hxLast || S.tgt,
        now = tgtNpc(S.tgt);
      /* Audit 27.12.: Nach einem kritischen Treffer ging der Hieb auf dieselbe, noch lebende Kreatur */
      if (
        (now && !now.ally && now.hp !== 0 && S.tgt !== last) ||
        !dmgTgtAsk(
          'Nachsetzen',
          (k) => {
            if (k) S.tgt = k;
            go();
          },
          { not: last }
        )
      )
        go();
    },
    check: (ch, c) =>
      hxWeapon(c, false) < 0
        ? 'Keine Waffe ausgerüstet: Nachsetzen braucht einen Waffenangriff.'
        : !slAtTable() &&
            !window.confirm(
              'SL: Hast du in diesem Zug einen Feind mit einem Waffenangriff auf 0 TP gebracht oder kritisch getroffen?\nDer weitere Angriff geht gegen eine andere Kreatur.'
            )
          ? 'Auslöser nicht bestätigt.'
          : null
  });
  /* PO 27.12. («Vollstrecker bitte auch etwas pushen»): Bonusaktion und Reaktion rund um das Urteil */
  add({
    id: 'hx_read',
    n: 'Schwäche lesen',
    cost: 'b',
    when: (c) => c.lv('hxexec') >= 2 && !(S.tgt && hxHits(c.char, S.tgt) > 0),
    sub: 'Eine sichtbare Kreatur in 18 m gilt für dein Urteil als schon einmal getroffen',
    run: (ch) => {
      const go = (k) => {
        const foe = tgtNpc(k);
        if (foe) S.tgt = k; /* Audit 27.12.: das erfragte Ziel gilt auch für den nächsten Angriff */
        if (foe && !hxHits(ch, k)) {
          hxHitSet(ch, k, 1);
          commitChar(ch, false);
        }
        tLog(
          'Schwäche lesen',
          (foe ? foe.name : 'Das Ziel') + ' gilt für dein Urteil als schon einmal von dir getroffen.'
        );
      };
      if (tgtNpc(S.tgt) || !dmgTgtAsk('Schwäche lesen: Wen musterst du?', (k) => k && go(k))) go(S.tgt);
    }
  });
  add({
    id: 'hx_mercy',
    n: 'Keine Gnade',
    cost: 'r',
    when: (c) => c.lv('hxexec') >= 13,
    sub: 'Wenn eine von dir angeschlagene Kreatur in Reichweite einen Verbündeten angreift',
    run: (ch, c) => {
      tLog('Keine Gnade', 'Nahkampfwaffenangriff gegen die angeschlagene Kreatur.');
      weaponAttack(ch, hxWeapon(c, true), { bonusPaid: true });
    },
    check: (ch, c) =>
      hxWeapon(c, true) < 0
        ? 'Keine Nahkampfwaffe ausgerüstet: Keine Gnade braucht einen Nahkampfwaffenangriff.'
        : !slAtTable() &&
            !window.confirm(
              'SL: Hat eine von dir angeschlagene Kreatur gerade einen Verbündeten angegriffen?\nSie steht in deiner Nahkampfreichweite.'
            )
          ? 'Auslöser nicht bestätigt.'
          : null
  });
  add({
    id: 'hx_counter',
    n: 'Zorniger Gegenschlag',
    cost: 'r',
    when: (c) => c.lv('hxguard') >= 10 && c.subOf('hxguard') === 'defier',
    sub: 'Wenn eine herausgeforderte Kreatur in Reichweite dich verfehlt oder einen Verbündeten angreift',
    run: (ch, c) => {
      tLog('Zorniger Gegenschlag', 'Nahkampfwaffenangriff nach ihrem Angriff, kein automatischer Treffer.');
      weaponAttack(ch, hxWeapon(c, true), {
        bonusPaid: true,
        ...(c.lv('hxguard') >= 18 ? { adv: 'Beharrlichkeit' } : {})
      });
    },
    check: (ch, c) =>
      hxWeapon(c, true) < 0
        ? 'Keine Nahkampfwaffe ausgerüstet: Gegenschlag braucht einen Nahkampfwaffenangriff.'
        : !slAtTable() &&
            !window.confirm(
              'SL: Hat der herausgeforderte Gegner dich gerade verfehlt oder einen Verbündeten angegriffen?\nEr steht in deiner Nahkampfreichweite.'
            )
          ? 'Auslöser nicht bestätigt.'
          : null
  });
  /* Seidenstaub, Schwanzfeger (PO 24./26.12.): Der Gegner macht den Rettungswurf bei der SL */
  add({
    id: 'hx_dust',
    n: 'Seidenstaub',
    cost: 'b',
    res: 'hxs_dust',
    when: (c) => c.char.species === 'hxsilk',
    check: () => (S.sa || S.dp || S.sc ? 'Schliesse zuerst den laufenden Dialog ab.' : null),
    sub: (c) =>
      'Sichtbares Ziel in 3 m: KON-RW SG ' + (8 + c.pb + c.mod.con) + ' oder Nachteil auf seinen nächsten Angriff',
    run: (ch, c) =>
      saveCond({
        label: 'Seidenstaub',
        ab: 'KON',
        dc: 8 + c.pb + c.mod.con,
        conds: [],
        fx: 'Nachteil auf den nächsten Angriff vor dem Ende des eigenen nächsten Zuges',
        okFx: 'nichts passiert'
      })
  });
  /* Gabe «Peitschender Schwanz»: ohne Bonusaktion, dafür nur einmal in jedem eigenen Zug */
  add({
    id: 'hx_use_hxs_sweep',
    n: 'Schwanzfeger',
    cost: 'f',
    active: true,
    res: 'hxs_sweep',
    when: (c) => c.char.species === 'hxtail' && !offTurn() && !onceUsed(c.char, 'hx_sweep'),
    check: () => (S.sa || S.dp || S.sc ? 'Schliesse zuerst den laufenden Dialog ab.' : null),
    sub: (c) =>
      'Ziel in 1,5 m: GES-RW SG ' + (8 + c.pb + Math.max(c.mod.str, c.mod.dex)) + ' oder liegend · 1× pro Zug',
    run: (ch, c) => {
      onceMark(ch, 'hx_sweep');
      saveCond({
        label: 'Schwanzfeger',
        ab: 'GES',
        dc: 8 + c.pb + Math.max(c.mod.str, c.mod.dex),
        conds: ['prone'],
        okFx: 'nichts passiert',
        tail: 'höchstens eine Grössenkategorie grösser als du'
      });
    }
  });
  add({
    id: 'hx_vow',
    n: 'Schutzversprechen',
    cost: 'f',
    res: 'hxs_vow',
    when: (c) => c.char.species === 'hxfey',
    sub: 'Deinem Schützling misslingt ein Rettungswurf: +1W6 auf sein Ergebnis',
    run: (ch) => {
      const r = rollExpr('1W6');
      pushLog({
        cid: ch.id,
        label: 'Schutzversprechen',
        total: r.total,
        detail: r.detail + ' · zum misslungenen Rettungswurf deines Schützlings addieren',
        groups: r.groups,
        sides: 6,
        nat: r.total,
        share: true
      });
    }
  });
  add({
    id: 'hx_naht',
    n: 'Goldene Naht',
    cost: 'b',
    res: 'hxsp_naht',
    when: (c) => c.char.species === 'hxgolem' && c.char.speciesChoice === 'ceramic',
    run: (ch, c) => tHealSelf(ch, c, '1W6+' + c.pb, 'Goldene Naht', false)
  });
  note(
    'hx_ton',
    'Formbarer Ton',
    'b',
    (c) => c.char.species === 'hxgolem' && (!c.char.speciesChoice || c.char.speciesChoice === 'clay'),
    'Bis Zugende durch Öffnung für eine kleinere Grössenkategorie; Ausrüstung muss hindurchpassen.',
    'hxsp_ton'
  );
  note(
    'hx_arm',
    'Langer Arm',
    'b',
    (c) => c.char.species === 'hxgolem' && (!c.char.speciesChoice || c.char.speciesChoice === 'clay'),
    'Bis zum Ende deines Zuges reichen deine Nahkampfangriffe 3 m weiter.',
    'hxsp_arm'
  );
  /* Wurzelgriff und Vierarmiger Griff (PO 25.12.): Der Gegner macht den Rettungswurf bei der SL */
  add({
    id: 'hx_grip',
    n: 'Wurzelgriff',
    cost: 'b',
    res: 'hxs_grip',
    when: (c) => c.char.species === 'hxleaf',
    check: () => (S.sa || S.dp || S.sc ? 'Schliesse zuerst den laufenden Dialog ab.' : null),
    sub: (c) => 'Bis zu zwei Ziele in 6 m: STÄ-RW SG ' + (8 + c.pb + c.mod.con) + ' oder Bewegungsrate 0',
    run: (ch, c) =>
      saveCond({
        label: 'Wurzelgriff',
        ab: 'STÄ',
        dc: 8 + c.pb + c.mod.con,
        conds: [],
        areaMax: 2,
        fx: 'Bewegungsrate 0 bis zum Beginn des nächsten Zuges von ' + (ch.name || 'dir'),
        okFx: 'nichts passiert'
      })
  });
  add({
    id: 'hx_fourgrab',
    n: 'Vierarmiger Griff',
    cost: 'b',
    res: 'hxs_parry',
    when: (c) => c.char.species === 'hxferrali',
    check: () => (S.sa || S.dp || S.sc ? 'Schliesse zuerst den laufenden Dialog ab.' : null),
    sub: (c) => 'Nach einem Nahkampftreffer: STÄ- oder GES-RW SG ' + ushDcOf(c) + ' oder gepackt',
    run: (ch, c) =>
      saveCond({
        label: 'Vierarmiger Griff',
        ab: 'STÄ oder GES',
        dc: ushDcOf(c),
        conds: ['grappled'],
        grab: true,
        fx: 'Bewegungsrate 0, gehalten von den zusätzlichen Armen',
        okFx: 'nichts passiert'
      })
  });
  add({
    id: 'hx_gefu',
    n: 'Stabiles Gefüge',
    cost: 'r',
    res: 'hxsp_gefu',
    when: (c) => c.char.species === 'hxgolem' && c.char.speciesChoice === 'forged',
    run: (ch, c) => hitLess(tRoll('1W6+' + c.pb, 'Stabiles Gefüge (Schaden verringern)'), 'Stabiles Gefüge')
  });
  note(
    'hx_root',
    'Wurzelhalt',
    'r',
    (c) => c.char.species === 'hxleaf',
    'Auf festem Boden: erzwungene Bewegung vollständig verhindern oder Liegend verhindern; keine Wirkung gegen Teleportation.',
    'hxs_root'
  );
  note(
    'hx_eyes',
    'Drittes Auge',
    'b',
    (c) => c.char.species === 'hxoculi',
    '1 Minute: unsichtbare Kreaturen und Gegenstände in 9 m sehen; vollständiger Sichtschutz und normale Sichtbehinderung gelten.',
    'hxs_eye'
  );
  add({
    id: 'hx_spikes',
    n: 'Stachelwehr',
    cost: 'r',
    res: 'hxs_spike',
    when: (c) => c.char.species === 'hxbone',
    run: (ch, c) => hxStrikeBack(ch, hxSpikeDice(c) + '+' + c.pb, 'Stachelwehr', 'Stich')
  });
  note(
    'hx_invite',
    'Einladung',
    'b',
    (c) => c.char.species === 'hxfey',
    'Mit bereitwilliger sichtbarer Kreatur deiner Grösse oder kleiner in 9 m Position tauschen; beide müssen passen. Keine vollständige Deckung; Teleportation ohne Gelegenheitsangriffe.',
    'hxs_invite'
  );
  note(
    'hx_tail',
    'Dreipunktstand',
    'r',
    (c) => c.char.species === 'hxtail',
    'Auf festem Boden Liegend verhindern oder erzwungene Verschiebung um bis zu 3 m reduzieren. Keine Wirkung gegen Teleportation.',
    'hxs_tail'
  );

  // Alle übrigen begrenzten Merkmale: vorhandenen Rastzähler und Aktionsökonomie verwenden,
  // Ergebnis und zulässigen Auslöser am Tisch bestätigen. Keine automatische Fremd-TP-Veränderung.
  // Auslöser eigener Volksmerkmale vor Reaktion bzw. Ressource bestätigen.
  const raceTriggers = {
    hx_gefu: 'SL: Erleidest du gerade Schaden?\nNicht bei Schaden, den du beim Abfangen für andere übernimmst.',
    hx_root:
      'SL: Wirst du gerade weggeschoben oder umgeworfen?\nDu musst auf festem Boden stehen; gegen Teleportation wirkt es nicht.',
    hx_spikes: 'SL: Hat dich eine Kreatur höchstens 1,5 m entfernt im Nahkampf getroffen oder gepackt?',
    hx_tail:
      'SL: Wirst du gerade weggeschoben oder umgeworfen?\nDu musst auf festem Boden stehen; gegen Teleportation wirkt es nicht.',
    hx_invite:
      'SL: Ist das Ziel einverstanden, höchstens 9 m entfernt und höchstens so gross wie du?\nDu musst es sehen, und ihr müsst beide an den neuen Ort passen.'
  };
  for (const [id, msg] of Object.entries(raceTriggers)) {
    const f = FEAT_ACTIONS.find((x) => x.id === id),
      old = f.check;
    f.check = (ch, c) => old(ch, c) || (!slAtTable() && !window.confirm(msg) ? 'Auslöser nicht bestätigt.' : null);
  }
  for (const [key, title, sub, level] of [
    ['hxm_read', 'Gedankenlesen', 'dominion', 6],
    ['hxm_field', 'Kraftfeld', 'kinetic', 18]
  ]) {
    add({
      id: 'hx_use_' + key,
      n: title,
      cost: 'a',
      res: key,
      when: (c) => c.lv('hxmind') >= level && c.subOf('hxmind') === sub,
      sub: (c) =>
        key === 'hxm_read'
          ? 'WEI-RW SG ' + (8 + c.pb + c.mod.int) + ' · Konzentration bis 1 Minute'
          : '6 m um dich · Konzentration bis 1 Minute',
      check: (ch, c) => {
        if (canAct(ch) || ch.play.raging) return 'Konzentration ist aktuell nicht möglich.';
        if (
          key === 'hxm_read' &&
          !slAtTable() &&
          !window.confirm('SL: Siehst du die Kreatur, und ist sie höchstens 9 m entfernt?')
        )
          return 'Ziel nicht bestätigt.';
        if (
          ch.play.conc &&
          !window.confirm('Konzentration auf ' + ch.play.conc.name + ' beenden und ' + title + ' einsetzen?')
        )
          return 'Konzentrationswechsel abgebrochen.';
        return null;
      },
      pre: (ch, c) =>
        key === 'hxm_read' && !slAtTable()
          ? [
              [
                'hxm_read_save',
                'SL: WEI-Rettungswurf SG ' +
                  (8 + c.pb + c.mod.int) +
                  ' misslungen? OK = misslungen, Abbrechen = geschafft.'
              ]
            ]
          : [],
      run: (ch, c) => {
        const P = ch.play;
        if (P.conc) endConc(P);
        /* Audit 27.12.: Rettungswürfe von Gegnern würfelt die SL, nicht der Spieler */
        const viaSl = key === 'hxm_read' && slAtTable();
        if (
          key === 'hxm_read' &&
          !viaSl &&
          !hxAsk(
            'hxm_read_save',
            'SL: WEI-Rettungswurf SG ' + (8 + c.pb + c.mod.int) + ' misslungen? OK = misslungen, Abbrechen = geschafft.'
          )
        ) {
          tLog(title, 'Rettungswurf geschafft – kein Effekt. Nutzung verbraucht.');
          return;
        }
        P.conc = { id: key, name: title };
        P.fxDur = P.fxDur || {};
        P.fxSrc = P.fxSrc || {};
        P.fxDur[key] = 10;
        P.fxSrc[key] = key;
        hxConcTable(ch, key, title, key === 'hxm_read' ? S.tgt || '' : '');
        if (viaSl)
          saveCond({
            label: title,
            ab: 'WEI',
            dc: 8 + c.pb + c.mod.int,
            conds: [],
            fx: 'oberflächliche Gedanken offen, solange die Konzentration hält (höchstens 1 Minute)',
            okFx: 'nichts passiert, die Konzentration endet'
          });
        tLog(
          title,
          key === 'hxm_read'
            ? 'Oberflächliche Gedanken bis 1 Minute, Ziel weiss danach vom Eindringen. SL verwaltet Gedanken und Ziel.'
            : '6 m Radius: schwieriges Gelände für Feinde; bei erstmaligem Betreten im eigenen Zug keine Reaktionen bis Zugende. SL verwaltet Positionen.'
        );
      }
    });
  }
  add({
    id: 'hx_strike',
    n: 'Henkersschlag ansagen',
    cost: 'f',
    active: true,
    when: (c) =>
      c.res.some((x) => x.k === 'hxe_strike') &&
      !offTurn() &&
      !canAct(c.char) &&
      !turnSt(c.char).hxStrikeArmed &&
      hxStrikeLeft(c.char, c) > 0,
    sub: (c) =>
      'Nächster Waffenangriff mit Vorteil, kritisch ab 18 · noch ' +
      hxStrikeLeft(c.char, c) +
      '× bis zur ' +
      (c.lv('hxexec') >= 18 ? 'kurzen' : 'langen') +
      ' Rast',
    check: (ch, c) =>
      offTurn()
        ? 'Nur im eigenen Zug möglich.'
        : hxStrikeLeft(ch, c) <= 0
          ? 'Keine Nutzung mehr bis zur nächsten Rast.'
          : turnSt(ch).hxStrikeArmed
            ? 'Bereits angesagt.'
            : null,
    run: (ch) => {
      turnSt(ch).hxStrikeArmed = true;
      tLog(
        'Henkersschlag',
        'Angesagt: Dein nächster Waffenangriff in diesem Zug hat Vorteil und ist bei 18–20 kritisch. Verbraucht wird die Nutzung erst beim Angriffswurf.'
      );
    }
  });
  const remaining = {
    hxf_dread: 'b',
    hxf_face: 'r',
    hxm_step: 'b',
    hxm_guard: 'r',
    hxm_interrupt: 'r',
    hxg_hard: 'r',
    hxg_save: 'r',
    hxt_block: 'r',
    hxt_break: 'r',
    hxs_flap: 'b',
    hxb_wave: 'a',
    /* PO 4.12.: neue Volksmerkmale (Brachar, Höhlenwanderer) */
    hxs_parry: 'r',
    hxs_echo: 'b'
  };
  for (const [key, cost] of Object.entries(remaining)) {
    const title = {
      hxf_dread: 'Schreckgestalt',
      hxf_trug: 'Trugwechsel',
      hxf_face: 'Vertrautes Gesicht',
      hxm_screen: 'Gedankenschirm',
      hxm_step: 'Lufttritt',
      hxm_guard: 'Schutzimpuls',
      hxm_field: 'Kraftfeld',
      hxm_read: 'Gedankenlesen',
      hxm_interrupt: 'Unterbrechung',
      hxg_hold: 'Letzter Halt',
      hxg_hard: 'Zähigkeit',
      hxg_save: 'Rettender Zug',
      hxt_block: 'Blockierpuppe',
      hxs_fore: 'Vorausblick',
      hxs_flap: 'Flügelschlag',
      hxt_break: 'Fadenbruch',
      hxe_swing: 'Schwung',
      hxe_pressure: 'Kampfdruck',
      hxb_spread: 'Geteilter Schwarm',
      hxb_wave: 'Heimsuchung',
      hxb_heal: 'Offene Wunden',
      hxs_guest: 'Gastrecht',
      hxs_parry: 'Vierarmige Parade',
      hxs_echo: 'Echogespür'
    }[key];
    add({
      id: 'hx_use_' + key,
      n: title,
      cost,
      res: key,
      when: (c) =>
        c.res.some((x) => x.k === key) && (!['hxt_block', 'hxt_break'].includes(key) || hxThreadLive(c.char, c)),
      /* PO 3.12.: reine Auslöser-Bestätigungen entfallen; nur die Zielwahl der Heimsuchung bleibt als Frage */
      sub:
        key === 'hxs_flap'
          ? 'Bis Zugende fliegen, ohne Gelegenheitsangriffe auszulösen'
          : key === 'hxb_wave'
            ? 'Bis zu drei Feinde: KON-Rettungswurf, Schaden und Befall'
            : key === 'hxf_dread'
              ? 'Feinde in der Nähe: WEI-Rettungswurf oder verängstigt'
              : 'Nur wenn der Auslöser im Regeltext eingetreten ist (SL)',
      check: (ch, c) =>
        key === 'hxb_wave' &&
        !window.confirm(
          'SL: Siehst du alle gewählten Ziele?\nBis zu drei feindliche Kreaturen, höchstens ' +
            (c.lv('hxblight') >= 18 ? '12' : '9') +
            ' m entfernt.'
        )
          ? 'Ziel nicht bestätigt.'
          : null,
      run: (ch, c) => {
        if (key === 'hxs_echo') return hxEchoOn(ch, '');
        if (key === 'hxf_dread')
          return saveCond({
            label: title,
            ab: 'WEI',
            dc: 8 + c.pb + c.mod.con,
            conds: ['frightened'],
            dur: 'end',
            areaMax: 25,
            fx: 'bis zum Ende des nächsten Zuges von ' + (ch.name || 'dir'),
            okFx: 'nichts passiert'
          });
        /* Audit 27.12.: der Rettungswurf stand nur im Text */
        if (key === 'hxm_interrupt')
          return saveCond({
            label: title,
            ab: 'WEI',
            dc: 8 + c.pb + c.mod.int,
            conds: [],
            ...(onlineFight() && tgtNpc(S.combat.turn) ? { tgt: S.combat.turn } : {}),
            fx: 'Nachteil auf diesen Angriff',
            okFx: 'der Angriff geht normal weiter'
          });
        if (key === 'hxf_face') {
          const foe = onlineFight() && tgtNpc(S.combat.turn) ? S.combat.turn : true;
          fxSet(ch.play, 'hxFace', foe);
          return hxFaceReroll(ch, c);
        }
        const f = c.features.find((x) => x.n === title);
        const m = (a) => sgn(c.mod[a]).replace('−', '-');
        /* Fähigkeiten mit festem Würfelausdruck würfeln direkt, wie Abfangen */
        if (key === 'hxb_wave') {
          const l = c.lv('hxblight');
          return saveDmg({
            label: title,
            expr: (l >= 18 ? '3' : '2') + 'W' + HX_DIE(l),
            ab: 'KON',
            dc: 8 + c.pb + c.mod.con,
            half: true,
            type: 'Nekrotisch',
            tail:
              'Bis zu drei Ziele in ' +
              (l >= 18 ? '12' : '9') +
              ' m; bei Misserfolg Befall, SL verwaltet Dauer und Limit.'
          });
        }
        const dice = {
          hxg_hard: ['2W8' + m('con'), 'Schaden um diesen Wert verringern'],
          hxm_guard: ['2W8' + m('int'), 'Schaden um diesen Wert verringern'],
          hxt_block: ['3W6' + m('int'), 'Schaden um diesen Wert verringern']
        }[key];
        if (dice) {
          tRoll(dice[0], title + ': ' + dice[1]);
          if (key === 'hxg_hard' || !hxShield(ch, title, key === 'hxm_guard')) {
            if (key !== 'hxt_block') hitLess(true, title);
          }
          if (key === 'hxt_block') {
            delete ch.play.hxThread;
            fxSet(ch.play, 'hxSwarmView', false);
            fxSet(ch.play, 'hxSwarmCloud', false);
          }
          return;
        }
        tLog(title, (f ? f.t : 'Merkmaltext beachten.') + ' · Effekt am Tisch anwenden.');
      }
    });
  }
  /* Grossprüfung 26.12.: Fähigkeiten der eigenen Klassen, die bisher nur im Text standen */
  const subAt = (cid, sub, lv) => (c) => c.lv(cid) >= lv && c.subOf(cid) === sub;
  const sgOf = (c, name) => (c.classDC.find((x) => x[0] === name) || [0, 8 + c.pb])[1];
  const mdl = (c) => sgn(c.mod.int).replace('−', '-');
  add({
    id: 'rk_sturm',
    n: 'Runensturm',
    cost: 'b',
    res: 'rksturm',
    when: subAt('rk', 'war', 18),
    sub: '1 Minute: Runenklinge mit drei Würfeln, Treffer setzen die Bewegungsrate auf 0',
    run: (ch) => {
      fxSet(ch.play, 'rksturm', true);
      tLog('Runensturm', '1 Minute: Runenklinge +2 Runenwürfel, jeder Treffer Bewegungsrate 0 bis zum nächsten Zug.');
    }
  });
  add({
    id: 'rk_gleit',
    n: 'Gleitschrift',
    cost: 'b',
    res: 'rkgleit',
    when: subAt('rk', 'shift', 3),
    sub: (c) => 'Teleport bis ' + (c.lv('rk') >= 18 ? 12 : 6) + ' m an einen sichtbaren Ort',
    run: (ch, c) => tLog('Gleitschrift', 'Teleport bis ' + (c.lv('rk') >= 18 ? 12 : 6) + ' m an einen sichtbaren Ort.')
  });
  note(
    'rk_phase',
    'Phasenschritt',
    'r',
    subAt('rk', 'shift', 14),
    'Der Angriff gegen dich hat Nachteil, danach Teleport bis 6 m.',
    'rkphase'
  );
  note(
    'rk_boll',
    'Runenbollwerk',
    'a',
    subAt('rk', 'guard', 14),
    '1 Minute: du und Verbündete in 3 m haben Resistenz gegen allen Schaden ausser psychischem («Halb» wählen).',
    'rkboll'
  );
  note(
    'rk_kreis',
    'Schützender Sternenkreis',
    'a',
    subAt('rk', 'stern', 10),
    '3-m-Kreis für 1 Minute: Verbündete darin +2 RK und Vorteil auf Rettungswürfe gegen Zauber.',
    'sternkreis'
  );
  add({
    id: 'rk_himmel',
    n: 'Himmelsrune',
    cost: 'a',
    res: 'himmelsrune',
    when: subAt('rk', 'stern', 18),
    check: hxBusy,
    sub: (c) => 'GES-RW SG ' + sgOf(c, 'Runen-SG') + ' · 10' + RW_DIE(c.lv('rk')) + ' gleissend, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Himmelsrune',
        expr: '10' + RW_DIE(c.lv('rk')),
        ab: 'GES',
        dc: sgOf(c, 'Runen-SG'),
        half: true,
        type: 'Gleissend',
        areaMax: 25,
        tail: '9-m-Kugel in 36 m.'
      })
  });
  /* Audit 27.12.: Dornenkette stand nur im Text */
  add({
    id: 'fk_chain',
    n: 'Dornenkette',
    cost: 'f',
    when: (c) => subAt('fk', 'dornen', 10)(c) && !onceUsed(c.char, 'fk_chain'),
    check: hxBusy,
    sub: (c) =>
      'Dein markiertes Ziel ist gefallen: Kreaturen in 3 m darum erleiden 2' + RW_DIE(c.lv('fk')) + ' nekrotisch',
    run: (ch, c) => {
      onceMark(ch, 'fk_chain');
      tRoll('2' + RW_DIE(c.lv('fk')), 'Dornenkette: nekrotischer Schaden an jede Kreatur deiner Wahl in 3 m');
      const n = Number(S.log[0]?.total) || 0,
        weiter = (hit) =>
          dmgTgtAsk(
            'Dornenkette: ' + n + ' Schaden',
            (k) => k && applyPrompt(k, n, 'Dornenkette', '', () => weiter(hit.concat(k)), null, 'Nekrotisch'),
            { rolled: true, not: hit }
          );
      weiter([]);
    }
  });
  add({
    id: 'fk_step',
    n: 'Schattenschritt (Fluchklinge)',
    cost: 'b',
    res: 'fkstep',
    when: subAt('fk', 'shadow', 3),
    sub: (c) =>
      'Teleport bis 9 m' +
      (c.lv('fk') >= 10 ? ' ins Dämmerlicht oder neben eine Kreatur' : ' ins Dämmerlicht') +
      ' · nächster Angriff mit Vorteil',
    run: (ch) => {
      if (!offTurn()) turnSt(ch).hxShade = 1;
      tLog('Schattenschritt', 'Teleport bis 9 m. Der nächste Angriff in diesem Zug hat Vorteil.');
    }
  });
  note(
    'fk_invis',
    'Unsichtbarer Jäger',
    'b',
    subAt('fk', 'shadow', 14),
    'Unsichtbar bis zum Ende deines nächsten Zuges.',
    'fkinvis'
  );
  add({
    id: 'fk_urteil',
    n: 'Einspruch des Bannrichters',
    cost: 'r',
    res: 'fkurteil',
    when: subAt('fk', 'judge', 10),
    check: hxBusy,
    sub: (c) => 'Markiertes Ziel wirkt einen Zauber: CHA-RW SG ' + sgOf(c, 'Fluch-SG') + ' oder er scheitert',
    run: (ch, c) =>
      saveCond({
        label: 'Einspruch des Bannrichters',
        ab: 'CHA',
        dc: sgOf(c, 'Fluch-SG'),
        conds: [],
        fx: 'der Zauber scheitert',
        okFx: 'der Zauber wirkt'
      })
  });
  add({
    id: 'fk_last',
    n: 'Letztes Urteil',
    cost: 'a',
    res: 'fklast',
    when: subAt('fk', 'judge', 18),
    check: hxBusy,
    sub: (c) => 'CHA-RW SG ' + sgOf(c, 'Fluch-SG') + ' · 6' + RW_DIE(c.lv('fk')) + ' psychisch, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Letztes Urteil',
        expr: '6' + RW_DIE(c.lv('fk')),
        ab: 'CHA',
        dc: sgOf(c, 'Fluch-SG'),
        half: true,
        type: 'Psychisch',
        tail: 'SL: Hat das Ziel höchstens 50 TP, fällt es bei Misserfolg auf 0 TP und erleidet bei Erfolg den vollen Schaden.'
      })
  });
  note(
    'fk_brecher',
    'Fluchbrecher',
    'a',
    subAt('fk', 'dornen', 14),
    'Berührte Kreatur: Ein Fluch auf ihr endet.',
    'fluchbrecher'
  );
  note(
    'fk_krone',
    'Schwarzdorn-Krone',
    'b',
    subAt('fk', 'dornen', 18),
    '1 Minute: bis zu drei markierte Ziele, jeder ausgelöste Fluch trifft alle.',
    'dornkrone'
  );
  add({
    id: 'bw_wall',
    n: 'Dornenwall',
    cost: 'a',
    res: 'blood',
    resN: 2,
    when: subAt('bw', 'dorn', 14),
    sub: '2 Blutladungen · 9 m lange Wand in 18 m, Dreivierteldeckung',
    run: (ch, c) =>
      tLog('Dornenwall', '1 Minute, Dreivierteldeckung. Wer durchgeht: 3' + RW_DIE(c.lv('bw')) + ' Stichschaden.')
  });
  add({
    id: 'bw_garten',
    n: 'Garten der Qualen',
    cost: 'a',
    res: 'garten',
    when: subAt('bw', 'dorn', 18),
    check: hxBusy,
    sub: (c) => 'STÄ-RW SG ' + sgOf(c, 'Blut-SG') + ' · 6' + RW_DIE(c.lv('bw')) + ' Stich und festgesetzt',
    run: (ch, c) =>
      saveDmg({
        label: 'Garten der Qualen',
        expr: '6' + RW_DIE(c.lv('bw')),
        ab: 'STÄ',
        dc: sgOf(c, 'Blut-SG'),
        half: false,
        type: 'Stich',
        areaMax: 25,
        tail: 'Dornensiegel wachsen auf 6 m; bei Misserfolg festgesetzt (SL).'
      })
  });
  /* Audit 27.12.: vier Fähigkeiten des Blutwebers standen nur im Text */
  add({
    id: 'bw_flow',
    n: 'Lebensfluss',
    cost: 'b',
    when: subAt('bw', 'life', 3),
    check: (ch, c) => hxBusy(ch, c) || ((ch.play.hp ?? c.hpMax) <= 1 ? 'Du kannst keine TP mehr opfern.' : null),
    sub: (c) => 'Opfere bis ' + 2 * c.lv('bw') + ' TP, eine Kreatur in 9 m heilt gleich viel',
    run: (ch, c) => bwFlowAsk(ch, c)
  });
  add({
    id: 'bw_stab',
    n: 'Stabilisieren',
    cost: 'r',
    res: 'blood',
    when: subAt('bw', 'life', 10),
    check: hxBusy,
    sub: (c) => 'Verbündeter in 18 m fällt auf 0 TP: 1 + 1' + RW_DIE(c.lv('bw')) + ' TP',
    run: (ch, c) => {
      const r = rollExpr('1' + RW_DIE(c.lv('bw')) + '+1');
      pushLog({ label: 'Stabilisieren', groups: r.groups, total: r.total, detail: r.detail, cid: ch.id });
      healPrompt(ch, Math.max(1, r.total), 'Stabilisieren', false, { allowSelf: false });
    }
  });
  add({
    id: 'bw_pain',
    n: 'Geteiltes Leid',
    cost: 'r',
    res: 'blood',
    when: subAt('bw', 'vein', 10),
    check: (ch) => {
      const h = S.hitPend;
      return onlineFight() && (!h || h.heal || h.comp || h.cid !== ch.id || !(h.amount > 1))
        ? 'Tippe an, solange die Schadensfrage offen ist.'
        : null;
    },
    sub: 'Halber Schaden geht an die markierte Kreatur',
    run: (ch) => {
      const h = S.hitPend;
      if (!onlineFight() || !h)
        return tLog('Geteiltes Leid', 'Die Hälfte des Schadens erleidet die markierte Kreatur.');
      const n = Math.floor(h.amount / 2),
        m = ch.play.hxMk?.f === S.combat.id ? ch.play.hxMk.bw : '';
      if (S.meta?.dm && !isDM() && slFoes().some((x) => x.key === m)) applyPrompt(m, n, 'Geteiltes Leid');
      else
        pushLog({
          cid: ch.id,
          label: 'Geteiltes Leid',
          total: n,
          detail: n + ' Schaden an die markierte Kreatur (SL trägt ein)',
          share: true
        });
      hitLess(true, 'Geteiltes Leid');
    }
  });
  add({
    id: 'rk_burst',
    n: 'Elementarer Ausbruch',
    cost: 'f',
    when: (c) => subAt('rk', 'war', 10)(c) && !onceUsed(c.char, 'rk_burst'),
    check: hxBusy,
    sub: (c) =>
      'Nach kritischem Treffer: 3 m um das Ziel, GES-RW SG ' + sgOf(c, 'Runen-SG') + ' · 2' + RW_DIE(c.lv('rk')),
    run: (ch, c) => {
      onceMark(ch, 'rk_burst');
      saveDmg({
        label: 'Elementarer Ausbruch',
        expr: '2' + RW_DIE(c.lv('rk')),
        ab: 'GES',
        dc: sgOf(c, 'Runen-SG'),
        half: true,
        areaMax: 25
      });
    }
  });
  /* PO 27.12.: Jede eigene Klasse hat früh eine Reaktion mit eigenem Charakter */
  add({
    id: 'rk_flare',
    n: 'Aufflammende Rune',
    cost: 'r',
    when: (c) => c.lv('rk') >= 3 && !!c.optSets.find((o) => o.key === 'runes')?.active.length,
    sub: (c) => 'Nahkampftreffer aus 1,5 m: 1' + RW_DIE(c.lv('rk')) + ' Energieschaden zurück',
    run: (ch, c) => hxStrikeBack(ch, '1' + RW_DIE(c.lv('rk')), 'Aufflammende Rune', 'Energie')
  });
  add({
    id: 'bw_tug',
    n: 'Am Faden reissen',
    cost: 'r',
    when: (c) => c.lv('bw') >= 3,
    sub: (c) => 'Markierte Kreatur greift an: −1' + RW_DIE(c.lv('bw')) + ' auf ihren Angriffswurf',
    run: (ch, c) =>
      tRoll('1' + RW_DIE(c.lv('bw')), 'Am Faden reissen: vom Angriffswurf der markierten Kreatur abziehen')
  });
  add({
    id: 'fk_eye',
    n: 'Böser Blick',
    cost: 'r',
    res: 'fkeye',
    when: (c) => c.lv('fk') >= 3,
    sub: (c) => 'Markierte Kreatur besteht einen Rettungswurf: −1' + RW_DIE(c.lv('fk')),
    run: (ch, c) => tRoll('1' + RW_DIE(c.lv('fk')), 'Böser Blick: vom Rettungswurf der markierten Kreatur abziehen')
  });
  add({
    id: 'ma_recoil',
    n: 'Rückstossladung',
    cost: 'r',
    res: 'cells',
    when: (c) => c.lv('ma') >= 3,
    sub: (c) => '1 Zelle · Kreatur kommt auf 1,5 m heran: STÄ-RW SG ' + sgOf(c, 'Geräte-SG') + ' oder 3 m weg',
    run: (ch, c) =>
      foeReact({
        label: 'Rückstossladung',
        ab: 'STÄ',
        dc: sgOf(c, 'Geräte-SG'),
        fx: '3 m weggestossen (höchstens gross)'
      })
  });
  add({
    id: 'hx_chase',
    n: 'Kein Entkommen',
    cost: 'r',
    when: (c) => c.lv('hxexec') >= 3,
    sub: (c) => 'Von dir getroffene Kreatur entfernt sich: bis ' + fmtM(c.speed / 2) + ' hinterher',
    run: (ch, c) =>
      tLog('Kein Entkommen', 'Folgt der Kreatur bis ' + fmtM(c.speed / 2) + ', ohne Gelegenheitsangriffe auszulösen.')
  });
  add({
    id: 'hx_contact',
    n: 'Ansteckende Nähe',
    cost: 'r',
    when: (c) => c.lv('hxblight') >= 3,
    check: (ch, c) => {
      const own = onlineFight() ? hxBlightOwn() : [];
      return own.length >= hxBlightLimit(c.lv('hxblight')) && !own.some((e) => e.tgt === foeNow())
        ? 'Befall-Limit erreicht: Es sind schon so viele Ziele befallen, wie du halten kannst.'
        : null;
    },
    sub: (c) => 'Nahkampftreffer aus 1,5 m: KON-RW SG ' + sgOf(c, 'Seuchen-SG') + ' oder dein Befall',
    run: (ch, c) => {
      const l = c.lv('hxblight');
      foeReact({
        label: 'Ansteckende Nähe (Befall W' + HX_DIE(l) + (l >= 20 ? ', 3 Züge)' : ')'),
        ab: 'KON',
        dc: sgOf(c, 'Seuchen-SG'),
        fx: 'befallen von ' + (ch.name || 'dir')
      });
    }
  });
  add({
    id: 'rk_guard',
    n: 'Schildwacht',
    cost: 'r',
    when: subAt('rk', 'guard', 3),
    sub: 'Kreatur in 1,5 m greift einen anderen an: Nachteil',
    run: (ch) =>
      pushLog({ cid: ch.id, label: 'Schildwacht', total: '✦', detail: 'Der Angriff hat Nachteil.', share: true })
  });
  add({
    id: 'bw_herz',
    n: 'Herz anhalten',
    cost: 'a',
    res: 'bwherz',
    when: subAt('bw', 'vein', 18),
    check: hxBusy,
    sub: (c) => 'KON-RW SG ' + sgOf(c, 'Blut-SG') + ' · 10' + RW_DIE(c.lv('bw')) + ' nekrotisch, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Herz anhalten',
        expr: '10' + RW_DIE(c.lv('bw')),
        ab: 'KON',
        dc: sgOf(c, 'Blut-SG'),
        half: true,
        type: 'Nekrotisch',
        tail: 'Markierte Kreatur; sie zieht 1W4 vom Rettungswurf ab (Schwächender Faden).'
      })
  });
  add({
    id: 'bw_mario',
    n: 'Marionette',
    cost: 'a',
    res: 'bwmario',
    extraRes: 'blood',
    extraN: 2,
    when: subAt('bw', 'vein', 14),
    check: hxBusy,
    sub: (c) => '2 Blutladungen · KON-RW SG ' + sgOf(c, 'Blut-SG'),
    run: (ch, c) =>
      saveCond({
        label: 'Marionette',
        ab: 'KON',
        dc: sgOf(c, 'Blut-SG'),
        conds: [],
        fx: 'du bewegst das Ziel bis 4,5 m, und es greift mit seiner Reaktion ein Ziel deiner Wahl an' + bwWeak(ch, c),
        okFx: 'nichts passiert'
      })
  });
  add({
    id: 'bw_knot',
    n: 'Fluchgeflecht',
    cost: 'f',
    active: true,
    when: (c) => subAt('bw', 'vein', 6)(c) && !onceUsed(c.char, 'bw_knot'),
    sub: 'Markierte Kreatur: Nachteil auf einen Angriff oder eine Probe · 1× pro Runde',
    run: (ch) => {
      onceMark(ch, 'bw_knot');
      tLog('Fluchgeflecht', 'SL: Die markierte Kreatur hat Nachteil auf diesen Angriff oder diese Probe.');
    }
  });
  add({
    id: 'bw_netz',
    n: 'Lebensnetz',
    cost: 'a',
    res: 'bwnetz',
    when: subAt('bw', 'life', 14),
    check: hxBusy,
    sub: (c) => 'Bis zu sechs Kreaturen in 9 m: 3' + RW_DIE(c.lv('bw')) + ' ' + sgn(c.mod.con) + ' TP',
    run: (ch, c) => {
      const r = rollExpr('3' + RW_DIE(c.lv('bw')) + sgn(c.mod.con).replace('−', '-'));
      pushLog({ label: 'Lebensnetz', total: r.total, detail: r.detail + ' · je Kreatur', cid: ch.id });
      healPrompt(ch, Math.max(1, r.total), 'Lebensnetz', 6);
    }
  });
  /* Audit 27.12.: stand nur im Text, einen Knopf gab es nicht */
  add({
    id: 'bw_heart2',
    n: 'Zweiter Herzschlag',
    cost: 'f',
    active: true,
    res: 'bwherz2',
    when: subAt('bw', 'life', 18),
    check: hxBusy,
    sub: 'Verbündeter in 18 m fällt auf 0 TP: Er hat stattdessen die Hälfte seines Maximums',
    run: (ch) => healPrompt(ch, 999, 'Zweiter Herzschlag', false, { halfCap: true, allowSelf: false, toHalf: true })
  });
  add({
    id: 'ma_trap',
    n: 'Falle werfen',
    cost: 'a',
    attackReplace: true,
    res: 'cells',
    when: subAt('ma', 'field', 3),
    check: (ch) => hxBusy() || (onceUsed(ch, 'ma_trap') ? 'Höchstens eine Falle pro Zug.' : null),
    sub: (c) =>
      '1 Zelle · ersetzt einen Angriff · GES-RW SG ' +
      sgOf(c, 'Geräte-SG') +
      ' · 2W10+' +
      (c.lv('ma') + (c.lv('ma') >= 9 && !onceUsed(c.char, 'ma_press') ? Math.max(0, c.mod.int) : 0)) +
      ' Stich, festgesetzt · höchstens ' +
      c.pb +
      ' gelegt',
    run: (ch, c) => {
      onceMark(ch, 'ma_trap');
      trapGo(ch, c);
    }
  });
  /* Audit 27.12.: eine gelegte Falle liess sich nur mit einer weiteren Zelle auslösen */
  add({
    id: 'ma_trap_go',
    n: 'Gelegte Falle löst aus',
    cost: 'f',
    when: subAt('ma', 'field', 3),
    check: hxBusy,
    sub: (c) =>
      'Keine Zelle · jemand betritt sie' + (c.lv('ma') >= 6 ? '; aus der Ferne zünden kostet deine Bonusaktion' : ''),
    run: (ch, c) => trapGo(ch, c)
  });
  function trapGo(ch, c) {
    /* Überdruck wie bei den Modulen: einmal pro Zug INT-Mod */
    const press = c.lv('ma') >= 9 && c.mod.int > 0 && !onceUsed(ch, 'ma_press');
    if (press) onceMark(ch, 'ma_press');
    saveDmg({
      label: 'Falle',
      expr: '2W10+' + (c.lv('ma') + (press ? c.mod.int : 0)),
      ab: 'GES',
      dc: sgOf(c, 'Geräte-SG'),
      half: true,
      type: 'Stich',
      areaMax: c.lv('ma') >= 6 ? 9 : 1,
      tail: 'Bei Misserfolg festgesetzt bis zum Ende des nächsten Zuges des Ziels (SL).'
    });
  }
  for (const [id, dmg] of [
    ['ma_vial', 'Feuer'],
    ['ma_vial_acid', 'Säure']
  ])
    add({
      id,
      n: 'Phiole (' + dmg + ')',
      cost: 'b',
      res: 'cells',
      when: subAt('ma', 'alch', 3),
      check: hxBusy,
      sub: (c) =>
        '1 Zelle · Angriff ' + sgn(c.pb + c.mod.int) + ' · ' + (c.lv('ma') >= 10 ? 3 : 2) + 'W6 ' + sgn(c.mod.int),
      run: (ch, c) =>
        spellAttack(
          ch,
          { name: 'Phiole (' + dmg + ')', id: 'ma_vial' },
          1,
          (c.lv('ma') >= 10 ? 3 : 2) + 'W6' + mdl(c),
          c.lv('ma') >= 10
            ? 'Kreaturen in 1,5 m um das Ziel: GES-RW SG ' +
                sgOf(c, 'Geräte-SG') +
                ', bei Misserfolg halber Schaden (SL).'
            : '',
          dmg,
          c.pb + c.mod.int,
          { kind: 'attack:int:ranged', dtype: dmg }
        )
    });
  add({
    id: 'ma_vial_heal',
    n: 'Heilphiole',
    cost: 'b',
    res: 'cells',
    when: subAt('ma', 'alch', 3),
    check: hxBusy,
    sub: (c) => '1 Zelle · 1W8 ' + sgn(c.mod.int) + ' TP',
    run: (ch, c) => {
      const r = rollExpr('1W8' + mdl(c));
      pushLog({ label: 'Heilphiole', total: r.total, detail: r.detail, cid: ch.id });
      healPrompt(ch, Math.max(1, r.total), 'Heilphiole', false);
    }
  });
  add({
    id: 'ma_glue',
    n: 'Klebstoffbombe',
    cost: 'a',
    res: 'cells',
    resN: 2,
    when: subAt('ma', 'alch', 14),
    check: hxBusy,
    sub: (c) => '2 Zellen · GES-RW SG ' + sgOf(c, 'Geräte-SG') + ' oder festgesetzt',
    run: (ch, c) =>
      saveCond({
        label: 'Klebstoffbombe',
        ab: 'GES',
        dc: sgOf(c, 'Geräte-SG'),
        conds: ['restrained'],
        dur: 'min',
        areaMax: 25,
        fx: '1 Minute, neuer Rettungswurf am Ende jedes Zuges',
        okFx: 'nichts passiert'
      })
  });
  add({
    id: 'ma_werk',
    n: 'Grosses Werk',
    cost: 'a',
    res: 'mawerk',
    when: subAt('ma', 'alch', 18),
    check: hxBusy,
    sub: (c) => 'GES-RW SG ' + sgOf(c, 'Geräte-SG') + ' · 8W6 Feuer und 8W6 Säure, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Grosses Werk',
        expr: '16W6',
        ab: 'GES',
        dc: sgOf(c, 'Geräte-SG'),
        half: true,
        type: 'Feuer und Säure',
        areaMax: 25,
        tail: '6-m-Kugel in 45 m.'
      })
  });
  add({
    id: 'ma_wall',
    n: 'Barrikade',
    cost: 'a',
    res: 'cells',
    resN: 2,
    when: subAt('ma', 'field', 14),
    sub: '2 Zellen · 6 m lange Wand in 9 m, Dreivierteldeckung',
    run: () => tLog('Barrikade', '6 m lange Wand in 9 m: 1 Minute lang Dreivierteldeckung.')
  });
  add({
    id: 'ma_storm',
    n: 'Schwarmsturm',
    cost: 'a',
    res: 'schwarmsturm',
    when: subAt('ma', 'schwarm', 18),
    check: (ch, c) => hxBusy() || (hxDrones(ch, c) < 1 ? 'Keine Drohne mehr einsatzbereit.' : null),
    sub: (c) => 'GES-RW SG ' + sgOf(c, 'Geräte-SG') + ' · ' + Math.min(10, 2 * hxDrones(c.char, c)) + 'W6 Stich, halb',
    run: (ch, c) =>
      saveDmg({
        label: 'Schwarmsturm',
        expr: Math.min(10, 2 * hxDrones(ch, c)) + 'W6',
        ab: 'GES',
        dc: sgOf(c, 'Geräte-SG'),
        half: true,
        type: 'Stich',
        areaMax: 25,
        tail: '6-m-Kugel in 36 m.'
      })
  });
  add({
    id: 'ma_drone_fix',
    n: 'Drohne wiederherstellen',
    cost: 'f',
    active: true,
    res: 'cells',
    when: (c) => subAt('ma', 'schwarm', 14)(c) && (+c.char.play.res?.drohnen || 0) > 0,
    sub: '1 Zelle: eine zerstörte Drohne sofort wieder da',
    run: (ch) => {
      ch.play.res.drohnen = Math.max(0, (+ch.play.res.drohnen || 0) - 1);
      tLog('Wartungsprotokoll', 'Eine Drohne ist wieder einsatzbereit.');
    }
  });
})();
