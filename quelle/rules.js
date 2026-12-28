/* ==== Regelkern: Regeloptionen, Durchsetzung, Einmal-pro-Zug, Ziele, Zugbeginn, Validierung, Migration ==== */
/* Regelgrundlage: D&D 2024 / SRD 5.2. Abweichungen sind als Regeloption (Hausregel) schaltbar. */
const RULE_OPTS = {
  strict: {
    n: 'Regeln streng durchsetzen',
    t: 'Im Kampf hält die App ungültige Aktionen an: zweite Bonusaktion, verbrauchte Reaktion, zweiter Zauberplatz im selben Zug, Handeln trotz Kampfunfähigkeit, Zauber in Rüstung ohne Übung. Mit «Trotzdem (SL erlaubt)» geht es weiter; die Spielleitung sieht die Ausnahme. Aus: Die App warnt nur, die Spielleitung entscheidet.',
    d: false /* PO 7.12.: Standard «nur warnen» (vorher an) */
  },
  lvlcap: {
    n: 'Stufe 20 als Obergrenze',
    t: 'Die Gesamtstufe aller Klassen ist höchstens 20 (SRD). Aus: epische Stufen über 20 (Hausregel).',
    d: true
  },
  abilcap: {
    n: 'Attributsobergrenze 20',
    t: 'Attribute aus Hintergrund, Talenten und Erhöhungen steigen höchstens auf 20 (Ausnahmen laut Regeln, z. B. Epische Gaben bis 30).',
    d: true
  },
  restcombat: {
    n: 'Keine Rast während eines Kampfes',
    t: 'Kurze und lange Rast sind gesperrt, solange ein Kampf läuft (am Tisch oder im lokalen Kampfmodus).',
    d: true
  },
  restzero: {
    n: 'Lange Rast nur mit mindestens 1 TP',
    t: 'Wer bei 0 TP ist, erhält keine Vorteile einer langen Rast, bis er stabilisiert und geheilt wurde.',
    d: true
  },
  bgfeat: {
    n: 'Herkunftstalent gehört zum Hintergrund',
    t: 'Jeder Hintergrund bringt sein festes Herkunftstalent mit (D&D 2024). Aus: Talent bei jedem Hintergrund frei wählbar (Hausregel). Ein frei gewähltes Talent gibt es auch mit «Eigener Hintergrund».',
    d: true
  },
  homeview: {
    n: 'Erweiterte Auswahl: eigene Klassen und Völker',
    t: 'Zeigt beim Erschaffen, beim Multiclassing und in der Suche auch die Fablecrown-eigenen Klassen und Völker (Hausregeln wie Runenmeister, Blutweber, Formwandler oder Golem). Aus: nur die Klassen und Völker aus dem SRD. Bestehende Helden mit eigener Klasse oder eigenem Volk bleiben unverändert spielbar.',
    d: false
  },
  hdrest: {
    n: 'Trefferwürfel nur in einer kurzen Rast',
    t: 'Trefferwürfel gibst du im Dialog der kurzen Rast aus. Aus: auch direkt auf dem Bogen (Hausregel).',
    d: true
  }
};
function rule(k) {
  if (!S.rules) {
    try {
      S.rules = JSON.parse(localStorage.getItem('hb_rules') || '{}') || {};
    } catch (e) {
      S.rules = {};
    }
  }
  const v = S.rules[k];
  return v === undefined ? !!(RULE_OPTS[k] || {}).d : !!v;
}
/* Standard: nur SRD-Klassen und -Völker; eigene (home) nur mit «Erweiterte Auswahl» oder wenn der Held sie schon hat */
const homeOk = (x, keep) => !x || !x.home || !!keep || rule('homeview');
XA.ruleT = (t, a) => {
  rule(a);
  S.rules[a] = !rule(a);
  try {
    localStorage.setItem('hb_rules', JSON.stringify(S.rules));
  } catch (e) {}
  render();
};
function rulesBlock() {
  return (
    '<section class="panel rulesp"><h2>Regeloptionen</h2><p class="hint">Standard ist D&D 2024 (SRD 5.2.1). Abweichungen schaltest du hier als Hausregel. Die Einstellung gilt auf diesem Gerät.</p><div class="rulelist">' +
    Object.entries(RULE_OPTS)
      .map(
        ([k, o]) =>
          '<label class="rulerow"><input type="checkbox" data-act="ruleT" data-arg="' +
          esc(k) +
          '"' +
          (rule(k) ? ' checked' : '') +
          '><span><b>' +
          esc(o.n) +
          (rule(k) === o.d ? '' : ' <em>Hausregel</em>') +
          '</b><small>' +
          esc(o.t) +
          '</small></span></label>'
      )
      .join('') +
    '</div></section>'
  );
}

/* Kennzeichnung: Diese Entscheidung trifft die Spielleitung (nicht die App) */
function slTag(t) {
  if (typeof hlOn === 'function' && !hlOn('erkl')) return '';
  return (
    '<span class="slb" title="' +
    (t || 'Entscheidet die Spielleitung – die App rechnet nur') +
    '">SL entscheidet</span>'
  );
}
/* ---------- Kampfstatus ---------- */
const onlineFight = () => !!(S.camp && S.combat && S.combat.active);
function inFight(ch) {
  return onlineFight() || !!(ch && ch.play && ch.play.localFight);
}
function offTurn() {
  if (!onlineFight() || !S.combat.turn) return false;
  return S.combat.turn !== 'p:' + UID;
}
function turnKeyNow(ch) {
  return onlineFight() ? (S.combat.round || 1) + ':' + (S.combat.turn || '-') : 'own';
}
const INCAP = ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'];
function canAct(ch) {
  const P = ch.play;
  if (P.dead) return 'Dein Held ist gefallen.';
  if (P.hp != null && +P.hp <= 0) return 'Bei 0 TP bist du bewusstlos und kannst nicht handeln.';
  const bad = (P.cond || []).filter((k) => INCAP.includes(k));
  if (bad.length)
    return (COND[bad[0]] || {}).name + ': Du kannst keine Aktionen, Bonusaktionen oder Reaktionen ausführen.';
  return null;
}
/* PO 7.12.: Sperre mit Ausweg. Im strengen Modus fragt die App während eines Klicks «Trotzdem (SL erlaubt)?» (Dialog aus ux.js,
   derselbe Klick läuft mit der Antwort erneut). Ja: Die Handlung läuft, und die Spielleitung erhält einen Hinweis.
   Ausserhalb eines Klicks oder wenn sich schon etwas verändert hat, bleibt es bei der Sperre. Rückgabe true = trotzdem ausführen. */
const SL_OK = 'Trotzdem (SL erlaubt)';
function strictPass(ch, title, msg) {
  if (typeof YN === 'undefined' || typeof YnAsk === 'undefined' || typeof ynSig !== 'function') return false;
  const x = YN.ctx;
  /* Einmal «Trotzdem» gilt für den ganzen Klick (z. B. Aktion und Zauberplatz zugleich) */
  if (x && x.slPass) {
    ruleNote(ch, title, msg, true);
    return true;
  }
  const q = 'SL:' + title + '\n' + msg + '\nOK = ' + SL_OK + ', Abbrechen = Nicht ausführen';
  const i = YN.ans.findIndex((y) => y.m === q);
  if (i >= 0) {
    const a = !!YN.ans.splice(i, 1)[0].a;
    if (a) {
      if (x) x.slPass = true;
      ruleNote(ch, title, msg, true);
    }
    return a;
  }
  if (x && !x.asked && !document.getElementById('ynDlg')?.childElementCount && ynSig() === x.sig) {
    x.asked = q;
    throw new YnAsk(q);
  }
  return false;
}
/* Hinweis an die Spielleitung, wenn im Kampf eine Zugregel nicht eingehalten wird (Ausnahme oder lockerer Modus):
   verdeckter Eintrag im Verlauf, am Tisch sieht ihn nur die SL (wie ein verdeckter Wurf). */
/* Erst nach dem Klick schreiben: Eine spätere Rückfrage im selben Klick soll den App-Zustand noch unverändert sehen (ux.js);
   wiederholt sich der Klick mit der Antwort, entsteht derselbe Hinweis nur einmal. */
const RULE_NOTE = { k: '', t: 0 };
function ruleNote(ch, title, msg, sl) {
  if (!ch || !inFight(ch) || typeof pushLog !== 'function') return;
  const k = ch.id + '|' + !!sl + '|' + title + '|' + msg;
  setTimeout(() => {
    if (RULE_NOTE.k === k && Date.now() - RULE_NOTE.t < 2000) return;
    RULE_NOTE.k = k;
    RULE_NOTE.t = Date.now();
    /* F7 (Probelauf 7.12.): Der Grund gehört in die Zeile, die die SL kurz sieht, nicht nur ins Detail */
    const what = String(title).replace(/ nicht möglich$/, ''),
      why = String(msg)
        .replace(/\s*\(D&D 2024\)/g, '')
        .split(/\.\s+/)
        .map((x) => x.replace(/\.$/, '').trim())
        .filter((x) => x && !/^(Zaubertricks und Gratiswirkungen|Ein neuer Zug beginnt|Jetzt höchstens)/.test(x))
        .slice(0, 2)
        .join('; ')
        .slice(0, 140);
    pushLog({
      label: '⚠ ' + (sl ? 'SL-Ausnahme' : 'Regel locker') + ': ' + what + (why && why !== what ? ' – ' + why : ''),
      detail: msg,
      total: '⚠',
      share: true,
      secret: true,
      quiet: true,
      pub: 'sl' /* GPT-09: erreicht die SL auch ohne Würfelfreigabe */,
      cid: ch.id
    });
  }, 0);
}
/* Prüft eine Regel; im strengen Modus und im Kampf hält sie an (mit Ausweg «Trotzdem»), sonst warnt sie. Rückgabe: true = erlaubt. */
function ruleGate(ch, msg, title, always) {
  if (!msg) return true;
  if (rule('strict') && (always || inFight(ch))) {
    if (strictPass(ch, title || 'Nicht möglich', msg)) return true;
    bannerToast(title || 'Nicht möglich', msg);
    return false;
  }
  bannerToast('Achtung', msg + (inFight(ch) ? ' (Regeln locker – trotzdem ausgeführt)' : ''));
  ruleNote(ch, title || 'Regel', msg, false);
  return true;
}

/* ---------- Einmal pro Zug ---------- */
function onceMap(ch) {
  const t = turnSt(ch);
  const id = turnKeyNow(ch);
  if (t.onceId !== id || !t.once) {
    t.onceId = id;
    t.once = {};
  }
  return t.once;
}
/* Zugleiste aus (Hilfe-Stufe): Die App zählt und prüft den Zug nicht – Aktionen, „1× pro Zug“ und „1 Zauberplatz pro Zug“ verantwortet der Spieler. */
const turnTrack = () => typeof hlOn !== 'function' || hlOn('zug');
const onceUsed = (ch, k) => {
  if (!turnTrack()) return false;
  const mark = onceMap(ch)[k];
  if (k === 'hxb_death' && typeof S !== 'undefined' && S.combat?.active && typeof UID !== 'undefined' && UID) {
    if ((S.combat.hpTransferTurns || []).includes(UID + ':' + turnKeyNow(ch))) return true;
    if (mark && typeof mark === 'object' && mark.fight === S.combat.id) return false; // projected transfer was invalidated
  }
  return !!mark;
};
const onceMark = (ch, k) => {
  onceMap(ch)[k] = 1;
};
/* Zusatzschaden, der mehrfach pro Zug erlaubt ist (alle anderen: 1× pro Zug) */
const XD_MULTI = new Set([
  'arkan',
  'sommer',
  'glut',
  'gfire',
  'gfrost',
  'lifedr',
  'takt',
  'taktik',
  'bwkrieg',
  'urbestie'
]);

/* ---------- Ziel im Kampf ---------- */
function tgtEntry() {
  if (!onlineFight() || !S.tgt) return null;
  return order().find((x) => x.key === S.tgt) || null;
}
const TGT_ADV = ['blinded', 'paralyzed', 'petrified', 'restrained', 'stunned', 'unconscious'];
function tgtMods(k) {
  const t = tgtEntry();
  const adv = [],
    dis = [];
  if (k.type !== 'attack') return { adv, dis, t };
  const ranged = k.skill !== 'melee';
  const near = S.atkDist === 'near',
    far = S.atkDist === 'far';
  if (ranged && (S.adjFoe || near)) dis.push('Fernkampf mit Gegner in 1,5 m');
  if (!t) return { adv, dis, t };
  const cs = t.cond || [];
  const targetFx = effList().filter((e) => e.tgt === t.key);
  const outlined = targetFx.some((e) => e.spell === 'faerie-fire');
  if (outlined) adv.push('Feenfeuer (SL prüft Sicht)');
  if (targetFx.some((e) => e.spell === 'irresistible-dance')) adv.push('Unwiderstehlicher Tanz');
  cs.forEach((x) => {
    if (TGT_ADV.includes(x)) adv.push('Ziel ' + (COND[x] || {}).name);
    if (x === 'invisible' && !outlined) dis.push('Ziel unsichtbar');
    if (x === 'prone') {
      if (near) adv.push('Ziel liegt (in 1,5 m)');
      else if (far || ranged) dis.push('Ziel liegt (weiter als 1,5 m)');
    }
  });
  /* Eiserner Griff (Brachar): nur gegen das Ziel, das die eigenen zusätzlichen Arme halten */
  const grab = (cur() || {}).play?.hxGrab;
  if (grab && grab.k === t.key && grab.f === S.combat?.id && cs.includes('grappled')) adv.push('Eiserner Griff');
  const fx = (cur() || {}).play?.fx || {};
  if (fx.vex && fx.vex === t.key) adv.push('Bedrängen');
  if (targetFx.some((e) => /^Angeschlagen\b/.test(String(e.name || '')))) adv.push('Angeschlagen');
  return { adv, dis, t };
}
/* Abstand nur abfragen, wenn er die Regel verändert (liegend, gelähmt, bewusstlos); pro Ziel und Zug gemerkt */
const DIST_COND = ['prone', 'paralyzed', 'unconscious'];
function needDist(ch) {
  const t = tgtEntry();
  if (!t || !(t.cond || []).some((x) => DIST_COND.includes(x))) return null;
  const key = turnKeyNow(ch) + '|' + t.key;
  return S.distMemo &&
    S.distMemo.key === key &&
    S.distMemo.cid === ch.id &&
    S.distMemo.turnRef === turnSt(ch) &&
    S.distMemo.camp === S.camp &&
    S.distMemo.fightId === S.combat?.id
    ? S.distMemo.v
    : 'ask';
}
function distPrompt(i, o) {
  const t = tgtEntry();
  S.distPend = { ...resolutionRef(cur()), tgt: S.tgt, i, o };
  orbPrompt(
    '<div class="pr resolution-card"><b>Abstand zu ' +
      esc(t.name) +
      '</b><p>' +
      esc(
        (t.cond || [])
          .filter((x) => DIST_COND.includes(x))
          .map((x) => COND[x].name)
          .join(', ')
      ) +
      ((t.cond || []).some((x) => x === 'paralyzed' || x === 'unconscious')
        ? ': Vorteil, Nachteil und automatische kritische Treffer hängen vom Abstand ab. '
        : ': Vorteil und Nachteil hängen vom Abstand ab. ') +
      slTag('Abstand bestätigen Spieler/Spielleitung – ohne Karte misst die App nicht') +
      '</p><div class="chips end"><button class="btn ghost" data-act="atkDist" data-arg="far">Weiter als 1,5 m</button><button class="btn" data-act="atkDist" data-arg="near">Innerhalb 1,5 m</button></div></div>'
  );
  resolutionStamp(S.distPend, 'atkDist');
}
XA.atkDist = (t, a, p, ch) => {
  const pd = S.distPend;
  if (
    !pd ||
    !['near', 'far'].includes(a) ||
    !resolutionButtonOK(t, pd, 'atkDist') ||
    !resolutionLive('distPend', 'atkDist') ||
    !pendingOwnerOK(pd, 'Angriff')
  )
    return;
  resolutionDiscard('distPend', 'atkDist');
  if (pd.tgt !== S.tgt) {
    bannerToast('Ziel gewechselt', 'Beginne den Angriff mit dem neuen Ziel erneut.');
    return;
  }
  const tg = tgtEntry();
  if (tg)
    S.distMemo = {
      key: turnKeyNow(ch) + '|' + tg.key,
      cid: ch.id,
      turnRef: turnSt(ch),
      camp: S.camp,
      fightId: S.combat?.id,
      v: a
    };
  weaponAttack(ch, pd.i, Object.assign({}, pd.o, { dist: a }));
};
XA.adjFoe = () => {
  S.adjFoe = !S.adjFoe;
  render();
};
/* Zielgebundene Effekte (Mal des Jägers, Verhexen): ohne festes Ziel frei bestätigbar, mit festem Ziel nur gegen genau dieses */
function markOk(P, k, tgt) {
  const mark = P.fx && P.fx[k + 'Tgt'];
  if (!mark) return true;
  if (!tgt || tgt !== mark) return false;
  return !onlineFight() || order().some((x) => x.key === mark);
}
function markMoveCheck(ch, k) {
  const P = ch.play;
  const old = P.fx && P.fx[k + 'Tgt'];
  if (onlineFight() && !S.tgt) return 'Wähle zuerst oben in der Zugleiste das neue Ziel.';
  if (old && S.tgt === old) return 'Das ist schon das markierte Ziel.';
  if (old && onlineFight()) {
    const o = order().find((x) => x.key === old);
    if (o && o.hpMax && +o.hp > 0)
      return 'Versetzen geht erst, wenn das bisherige Ziel auf 0 TP gefallen ist (' + partName(old) + ' steht noch).';
  }
  return null;
}
function tgtAutoCrit(a) {
  const t = tgtEntry();
  return !!(t && a && S.atkDist === 'near' && (t.cond || []).some((x) => x === 'paralyzed' || x === 'unconscious'));
}
function tgtSelect(c) {
  if (!onlineFight()) return '';
  /* Nutzertest 15.12.: besiegte Gegner (0 TP) sind kein Ziel mehr, ein gewähltes fällt weg */
  const o = order().filter((x) => x.key !== 'p:' + UID && !(x.npc && x.hpMax && +x.hp <= 0));
  if (!o.length) return '';
  if (S.tgt && !o.some((x) => x.key === S.tgt)) S.tgt = '';
  return (
    '<label class="tgtsel">Ziel <select id="tgtSel" aria-label="Ziel wählen"><option value="">— kein bestimmtes —</option>' +
    tgtGroups(
      o,
      (x) =>
        '<option value="' +
        x.key +
        '"' +
        (S.tgt === x.key ? ' selected' : '') +
        '>' +
        esc(x.name) +
        ((x.cond || []).length
          ? ' · ' +
            x.cond
              .map((k) => (COND[k] || {}).name)
              .filter(Boolean)
              .join(', ')
          : '') +
        '</option>'
    ) +
    '</select></label>' +
    /* Lean 27.12.: der Schalter wirkt nur auf Fernangriffe, also steht er nur da, wenn es welche gibt */
    (S.adjFoe || rangedAny(c)
      ? '<button class="chip' +
        (S.adjFoe ? ' on' : '') +
        '" data-act="adjFoe" title="Fernkampfangriffe haben Nachteil, wenn ein Gegner in 1,5 m steht">Gegner neben mir</button>'
      : '')
  );
}
function rangedAny(c) {
  if (!c) return false; /* Zielwahl ohne Bogen */
  if ((c.attacks || []).some((a) => !a.melee || a.thrown)) return true;
  return !!(c.spell && c.spell.has) || (c.extraSpells || []).length > 0;
}
/* PO 9.12. (Grosstest R1-11): Gegner zuerst, Verbündete und Mitspieler darunter – kein Fehlgriff auf einen Freund */
function tgtGroups(o, opt) {
  const foe = o.filter((x) => x.npc && !x.ally),
    friend = o.filter((x) => !(x.npc && !x.ally));
  return (
    (foe.length ? '<optgroup label="Gegner">' + foe.map(opt).join('') + '</optgroup>' : '') +
    (friend.length ? '<optgroup label="Verbündete">' + friend.map(opt).join('') + '</optgroup>' : '')
  );
}
document.addEventListener('change', (ev) => {
  if (ev.target && ev.target.id === 'tgtSel') {
    S.tgt = ev.target.value;
  }
});

/* ---------- Effekte mit Dauer auf dem eigenen Helden (P.fx) ---------- */
const FX_SPELL = {
  bless: 'bless',
  'hunters-mark': 'hm',
  hex: 'hex',
  'divine-favor': 'df',
  shillelagh: 'shill',
  shield: 'shield',
  'conjure-minor-elementals': 'cme',
  'crusaders-mantle': 'cmantle',
  'elemental-weapon': 'ewpn'
};
/* Zauber, die Treffer verstärken (Schaden bei jedem passenden Treffer, solange sie wirken) */
const RIDERS = {
  cmantle: { s: 4, n: () => 1, tag: 'Mantel des Kreuzritters (gleissend)', ty: 'Gleissend' },
  ewpn: { s: 4, n: (L) => (L >= 7 ? 3 : L >= 5 ? 2 : 1), tag: 'Elementarwaffe' },
  cme: {
    s: 8,
    n: (L) => 2 + Math.max(0, L - 4),
    tag: 'Niedere Elementare',
    ty: 'Elementar (Art nach Wahl)',
    ask: 'Ziel in deiner 4,5-m-Emanation'
  }
};
const FX_DUR = {
  hxSwarmView: 1,
  hxSwarmCloud: 1,
  hxEcho: 10,
  maCore: 10,
  maShield: 1,
  maSuit: 10,
  maRocket: 10,
  bless: 10,
  hm: 600,
  hex: 600,
  df: 10,
  shill: 10,
  sacred: 100,
  innate: 10,
  rksturm: 10,
  rktitan: 10,
  urhaut: 100,
  urbestie: 10,
  hxFace: 2,
  wings: 600,
  flame: 100,
  vex: 2,
  shield: 1,
  cme: 100,
  cmantle: 10,
  ewpn: 600,
  sof: 100,
  haste: 10
};
function fxSet(P, k, on, src) {
  P.fx = P.fx || {};
  P.fxDur = P.fxDur || {};
  P.fxSrc = P.fxSrc || {};
  if (!on) {
    delete P.fx[k];
    delete P.fxDur[k];
    delete P.fxSrc[k];
    return;
  }
  P.fx[k] = on === true ? true : on;
  if (FX_DUR[k]) P.fxDur[k] = FX_DUR[k];
  if (src) P.fxSrc[k] = src;
  else delete P.fxSrc[k];
}

/* ---------- Zugbeginn: Dauer herunterzählen, Kampfrausch, automatische Merkmale ---------- */
function concTime(P, rounds) {
  if (!P.conc || !Number.isSafeInteger(P.conc.left) || P.conc.left <= 0 || !Number.isSafeInteger(rounds) || rounds <= 0)
    return '';
  P.conc.left = Math.max(0, P.conc.left - rounds);
  if (P.conc.left) return '';
  const name = P.conc.name;
  endConc(P);
  return name;
}
function startOfTurn(ch) {
  const P = ch.play;
  if (inFight(ch)) wsTick(ch, 1);
  const c = derive(ch, S.hb);
  const log = [];
  if (P.hxCore) hxCoreUp(ch, c);
  if (P.fxDur)
    for (const k of Object.keys(P.fxDur)) {
      P.fxDur[k]--;
      if (P.fxDur[k] <= 0) {
        const nm =
          {
            bless: 'Segnen',
            hm: 'Mal des Jägers',
            hex: 'Verhexen',
            df: 'Göttliche Gunst',
            shill: 'Shillelagh',
            sacred: 'Heilige Waffe',
            innate: 'Angeborene Zauberei',
            rksturm: 'Runensturm',
            rktitan: 'Titanenrune',
            urhaut: 'Urhaut',
            urbestie: 'Urbestie',
            hxFace: 'Vertrautes Gesicht',
            wings: 'Drachenflügel',
            flame: 'Flamme erzeugen',
            hxm_read: 'Gedankenlesen',
            hxm_field: 'Kraftfeld',
            vex: 'Bedrängen',
            shield: 'Schild (+5 RK)',
            cme: 'Niedere Elementare',
            cmantle: 'Kreuzfahrermantel',
            ewpn: 'Elementarwaffe',
            hxEcho: 'Echogespür'
          }[k] || k;
        if (P.conc && P.fxSrc && P.fxSrc[k] === P.conc.id) endConc(P);
        fxSet(P, k, false);
        log.push(nm + ' endet (Dauer abgelaufen)');
      }
    }
  const concEnded = concTime(P, 1);
  if (concEnded) log.push(concEnded + ' endet (Dauer abgelaufen)');
  if (P.raging && inFight(ch)) {
    P.rageLeft = (P.rageLeft ?? 100) - 1;
    if (!P.rageKeep || P.rageLeft <= 0) {
      rageEnd(
        P,
        P.rageLeft <= 0
          ? '10 Minuten vorbei'
          : 'im letzten Zug weder angegriffen, einen Rettungswurf erzwungen noch verlängert'
      );
    } else if (c.lv('bar') >= 15) {
      /* Anhaltender Kampfrausch: endet nur durch Bewusstlosigkeit oder freiwillig */
    }
    P.rageKeep = c.lv('bar') >= 15;
  }
  if (P.hp == null) P.hp = c.hpMax;
  if (inFight(ch) && P.hp > 0) {
    if (c.lv('fig') >= 10 && c.subOf('fig') === 'champion' && !P.insp) {
      P.insp = true;
      log.push('Heldenhafter Krieger: Heldeninspiration erhalten');
    }
    if (c.lv('fig') >= 18 && c.subOf('fig') === 'champion' && P.hp <= Math.floor(c.hpMax / 2)) {
      const h = Math.max(0, 5 + c.mod.con);
      const old = P.hp;
      P.hp = Math.min(c.hpMax, P.hp + h);
      log.push('Überlebender: +' + (P.hp - old) + ' TP (angeschlagen)');
    }
  }
  if (log.length) pushLog({ label: 'Zugbeginn', total: '✦', detail: log.join(' · '), share: true });
  if (inFight(ch) && P.hp <= 0 && !P.dead && !P.stable) {
    const turn = turnSt(ch),
      key = turnKeyNow(ch);
    setTimeout(() => {
      if (cur() !== ch || turn !== turnSt(ch) || key !== turnKeyNow(ch) || P.dead || P.stable || P.hp > 0) return;
      orbPrompt(
        '<div class="pr"><b>Todesrettungswurf</b><p>' +
          esc(ch.name) +
          ' hat 0 TP. Zu Beginn deines Zuges würfelst du einen Todesrettungswurf: 10+ Erfolg, 1 zählt doppelt als Fehlschlag, 20 bringt dich mit 1 TP zurück.</p><div class="chips end"><button class="btn" data-act="deathRoll" data-arg="' +
          esc(ch.id) +
          '">Todesrettungswurf würfeln</button></div></div>'
      );
    }, 400);
  }
}
/* Zeit ausserhalb des Kampfes fortschreiben (1 Runde = 6 Sekunden) */
function timePass(ch, rounds) {
  const P = ch.play;
  const ended = [];
  if (wsTick(ch, rounds)) ended.push('Tiergestalt');
  for (const k of Object.keys(P.fxDur || {})) {
    P.fxDur[k] -= rounds;
    if (P.fxDur[k] <= 0) {
      if (P.conc && P.fxSrc && P.fxSrc[k] === P.conc.id) endConc(P);
      ended.push(k);
      fxSet(P, k, false);
    }
  }
  const concEnded = concTime(P, rounds);
  if (concEnded) ended.push(concEnded);
  if (P.raging) {
    rageEnd(P, 'ausserhalb des Kampfes abgeklungen');
  }
  pushLog({
    label: 'Zeit vergeht',
    total: '⌛',
    detail:
      (rounds >= 600 ? rounds / 600 + ' Stunde(n)' : rounds / 10 + ' Minute(n)') +
      (ended.length ? ' · beendet: ' + ended.length + ' Wirkung(en)' : '')
  });
}
function rageEnd(P, why) {
  if (!P.raging) return;
  P.raging = false;
  P.rageKeep = false;
  P.rageLeft = null;
  pushLog({ label: 'Kampfrausch endet', total: '✗', detail: why || '', share: true });
}

/* ---------- Zauber zentral prüfen (vor jedem Verbrauch) ---------- */
/* Drei Stufen: block = immer verboten · fatal = Regelverstoss, blockiert im strengen Modus immer (auch ausserhalb des Kampfes)
   · turn = Zugregeln, blockieren im strengen Modus nur im Kampf. Erst nach bestandener Prüfung wird etwas verbraucht. */
function spellBookOf(ch, c) {
  const out = new Set(ch.book || []);
  (ch.multi || []).forEach((m) => (m.book || []).forEach((x) => out.add(x)));
  return out;
}
function spellAccess(ch, c, s, mode) {
  if (c.spell.byId && c.spell.byId[s.id]) return true;
  if (c.extraSpells.some((e) => e.id === s.id)) return true;
  if (mode === 'ritual' && c.lv('wiz') && s.ritual && spellBookOf(ch, c).has(s.id)) return true;
  return false;
}
function spellCheck(ch, c, s, lvl, mode) {
  const P = ch.play;
  const fatal = [],
    turn = [];
  if (!s) return { block: 'Unbekannter Zauber.' };
  if (P.dead) return { block: 'Dein Held ist gefallen.' };
  if (P.raging) return { block: 'Im Kampfrausch kannst du keine Zauber wirken.' };
  if (P.ws && c.lv('dru') < 18)
    return { block: 'In Tiergestalt kannst du keine Zauber wirken (erst mit Bestienzaubern ab Druidenstufe 18).' };
  if (P.ws && (s.matCost || s.matUsed))
    return { block: 'Bestienzauber: Materialkomponenten mit Preis oder Verbrauch sind in Tiergestalt nicht zulässig.' };
  mode = mode || 'slot';
  if (!['slot', 'pact', 'free', 'ritual', 'cantrip'].includes(mode))
    return { block: 'Unbekannte Art des Zauberwirkens.' };
  if (!Number.isInteger(lvl) || lvl < 0 || lvl > 9) return { block: 'Ungültiger Zaubergrad.' };
  if (!s.lvl && (lvl !== 0 || !['slot', 'cantrip'].includes(mode)))
    return { block: 'Zaubertricks werden ohne Zauberplatz gewirkt.' };
  if (s.lvl && mode === 'cantrip') return { block: 'Dieser Zauber ist kein Zaubertrick.' };
  if (mode === 'ritual' && !s.ritual) return { block: s.name + ' ist kein Ritual.' };
  if (['ritual', 'free'].includes(mode) && lvl !== s.lvl)
    return { block: 'Ohne Zauberplatz ist hier nur der Grundgrad möglich.' };
  if (mode === 'pact' && (!c.spell.pact || lvl !== c.spell.pact.lvl))
    return { block: 'Kein Paktplatz dieses Grades verfügbar.' };
  if (s.lvl > 0 && lvl < s.lvl)
    return { block: 'Grad ' + lvl + ' ist zu niedrig für ' + s.name + ' (Grad ' + s.lvl + ').' };
  const cost = spellCost(s);
  const why = canAct(ch);
  if (why) fatal.push(why);
  if (c.armorNonProf) fatal.push('Rüstung ohne Übung: Du kannst keine Zauber wirken.');
  if (!spellAccess(ch, c, s, mode))
    fatal.push(
      mode === 'ritual'
        ? s.name + ' steht weder in deinem Zauberbuch noch ist er vorbereitet.'
        : s.name + ' ist weder vorbereitet noch bekannt.'
    );
  const slot = s.lvl > 0 && (mode === 'pact' || !mode || mode === 'slot');
  /* Fremder Zug am Tisch: Aktions- und Bonusaktionszauber (auch Zaubertricks) nur im eigenen Zug, unabhängig von der Zugleiste (GK-04) */
  if ((cost === 'a' || cost === 'b') && mode !== 'ritual' && offTurn())
    turn.push(
      'Nicht dein Zug: ' +
        (cost === 'a' ? 'Aktion' : 'Bonusaktion') +
        ' geht nur im eigenen Zug. Jetzt höchstens eine Reaktion.'
    );
  if (inFight(ch)) {
    const t = turnSt(ch);
    if (turnTrack() && cost && mode !== 'ritual' && tLeft(ch, cost) <= 0)
      turn.push(COST_DE[cost] + ' schon verbraucht.');
    else if (turnTrack() && cost === 'a' && mode !== 'ritual' && typeof tMagicOk === 'function' && !tMagicOk(ch))
      turn.push('Die Zusatzaktion aus Tatendrang darf keine Magieaktion sein (Zauber wirken).');
    if (turnTrack() && slot && !offTurn() && t.slotSpell)
      turn.push(
        'Pro Zug darfst du nur einen Zauberplatz verbrauchen (D&D 2024). Zaubertricks und Gratiswirkungen gehen weiterhin.'
      );
    if (mode === 'ritual')
      turn.push(
        'Ein Ritual dauert 10 Minuten länger. Die App bildet mehrzügiges Zauberwirken nicht ab; buche es nach Abschluss ausserhalb des Kampfmodus.'
      );
    if (mode !== 'ritual' && !cost && /(?:Minuten?|Stunden?|Tage?)\b/i.test(String(s.time || '')))
      turn.push(
        s.name +
          ' benötigt ' +
          s.time +
          '. Die App bildet mehrzügiges Zauberwirken nicht ab; schliesse es mit der Spielleitung ab und buche den Zauber danach ausserhalb des Kampfmodus.'
      );
  }
  return { fatal, turn, warn: fatal.concat(turn) };
}
function spellGate(ch, c, s, lvl, mode) {
  const r = spellCheck(ch, c, s, lvl, mode);
  if (r.block) {
    pushLog({ label: s ? s.name : 'Zauber', total: '✗', detail: r.block });
    return false;
  }
  /* Streng: Regelverstösse immer, Zugregeln nur im Kampf – eine gemeinsame Frage «Trotzdem (SL erlaubt)?» */
  const stop = rule('strict') ? r.fatal.concat(inFight(ch) ? r.turn : []) : [];
  if (stop.length) {
    if (strictPass(ch, s.name + ' nicht möglich', stop.join(' '))) return true;
    pushLog({ label: s.name, total: '✗', detail: stop.join(' ') });
    bannerToast(s.name + ' nicht möglich', stop.join(' '));
    return false;
  }
  if (r.warn.length) {
    bannerToast('Achtung (Regeln locker)', r.warn.join(' '));
    if (r.turn.length) ruleNote(ch, s.name, r.turn.join(' '), false);
  }
  return true;
}

/* ---------- Charakterdaten: Prüfung beim Import und Migration ---------- */
const SCHEMA = 2;
/* Hausregel aus einer Sicherung prüfen; leerer Text = in Ordnung */
function validHb(h) {
  if (!h || typeof h !== 'object' || Array.isArray(h)) return 'leerer oder ungültiger Eintrag';
  if (typeof h.id !== 'string' || !/^[A-Za-z0-9_-]{1,60}$/.test(h.id) || nvProto(h.id))
    return 'Kennung fehlt oder ist ungültig';
  {
    const sh = jsonShapeErrors(h, 'Hausregel', 20000);
    if (sh.length) return sh[0];
  }
  if (typeof HB_KIND === 'object' && !nvOwn(HB_KIND, h.kind)) return 'unbekannte Art';
  if (typeof h.name !== 'string' || !h.name.trim() || h.name.length > 200) return 'Name fehlt';
  if (h.text != null && typeof h.text !== 'string') return 'Text ist ungültig';
  if (h.lvl != null && h.lvl !== '' && !(Number.isInteger(+h.lvl) && +h.lvl >= 0 && +h.lvl <= 9))
    return 'Grad ist ungültig';
  for (const f of ['classes', 'plus']) if (h[f] != null && !Array.isArray(h[f])) return 'Feld „' + f + '“ ist ungültig';
  return '';
}
/* Aufbau eines Helden tief prüfen (GK-03): Schlüssel, Grösse, Typen aller bekannten Felder. Meldung mit Feldpfad.
   Unbekannte Felder bleiben erlaubt (ältere/neuere Versionen), solange sie keine gefährlichen Schlüssel enthalten.
   Zahlen aus Auswahllisten speichert die App als Text («15»), darum gilt dort auch ein Zahlentext. */
const CV_MAX_NODES = 300000,
  CV_MAX_DEPTH = 32;
/* Gefährliche Schlüssel, Nicht-JSON-Werte, Tiefe und Grösse; gemeinsam für Helden, Hausregeln und Zusatzdaten */
function jsonShapeErrors(o, root, maxNodes) {
  const E = [];
  const bad = (p, m) => {
    if (E.length < 30) E.push(p + ': ' + m);
  };
  const lim = maxNodes || CV_MAX_NODES;
  let nodes = 0;
  const walk = (v, p, d) => {
    if (E.length >= 30 || nodes > lim) return;
    if (++nodes > lim) return bad(root, 'zu gross (mehr als ' + lim + ' Werte)');
    if (v === null || typeof v !== 'object') {
      if (typeof v === 'number' && !Number.isFinite(v)) bad(p, 'Zahl ungültig');
      else if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') bad(p, 'unzulässiger Wert');
      return;
    }
    if (d > CV_MAX_DEPTH) return bad(p, 'zu tief verschachtelt');
    if (!Array.isArray(v) && !nvPlain(v)) return bad(p, 'kein einfaches Objekt');
    for (const k of Object.keys(v)) {
      if (NV_BAD.has(k)) bad(p + '.' + k, 'unzulässiger Schlüssel');
      else walk(v[k], Array.isArray(v) ? p + '[' + k + ']' : p + '.' + k, d + 1);
    }
  };
  walk(o, root, 0);
  return E;
}
function charShapeErrors(o) {
  const E = jsonShapeErrors(o, 'Held');
  if (E.length) return E;
  const bad = (p, m) => {
    if (E.length < 30) E.push(p + ': ' + m);
  };
  const rec = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const isNumS = (v) => isNum(v) || (typeof v === 'string' && /^\s*[-+]?\d+(\.\d+)?\s*$/.test(v));
  const usedCount = (v) => isNumS(v) && Number.isSafeInteger(Number(v)) && Number(v) >= 0;
  const has = (x, k) => x[k] !== undefined;
  const R = (x, k, p) => {
    if (has(x, k) && !rec(x[k])) bad(p + k, 'erwartet ein Objekt');
    return has(x, k) && rec(x[k]);
  };
  const RN = (x, k, p) => {
    if (has(x, k) && x[k] !== null && !rec(x[k])) bad(p + k, 'erwartet ein Objekt oder leer');
  };
  const L = (x, k, p) => {
    if (has(x, k) && !Array.isArray(x[k])) bad(p + k, 'erwartet eine Liste');
    return has(x, k) && Array.isArray(x[k]);
  };
  const N = (x, k, p, nul) => {
    if (has(x, k) && !(isNumS(x[k]) || (nul && x[k] === null)))
      bad(p + k, 'erwartet eine Zahl' + (nul ? ' oder leer' : ''));
  };
  const Str = (x, k, p) => {
    if (has(x, k) && typeof x[k] !== 'string') bad(p + k, 'erwartet Text');
  };
  const B = (x, k, p) => {
    if (has(x, k) && typeof x[k] !== 'boolean' && x[k] !== 0 && x[k] !== 1) bad(p + k, 'erwartet Ja/Nein');
  };
  const recOf = (x, k, p, test, what) => {
    if (R(x, k, p)) for (const [kk, v] of Object.entries(x[k])) if (!test(v)) bad(p + k + '.' + kk, 'erwartet ' + what);
  };
  const listOf = (x, k, p, test, what) => {
    if (L(x, k, p))
      x[k].forEach((v, i) => {
        if (!test(v)) bad(p + k + '[' + i + ']', 'erwartet ' + what);
      });
  };
  const prim = (v) => v === null || ['number', 'string', 'boolean'].includes(typeof v);
  for (const k of [
    'player',
    'order',
    'land',
    'speciesChoice',
    'speciesSkill',
    'speciesSpellAbility',
    'bg',
    'bgMode',
    'method',
    'humanFeat',
    'armor',
    'hpMode',
    'inventory',
    'notes',
    'appearance',
    'alignment',
    'languages',
    'portrait',
    'portraitImg',
    'dice',
    'sub'
  ])
    Str(o, k, '');
  for (const k of ['armorBonus', 'shieldBonus', 'gold', 'xp', 'updated', 'diceAt', 'v']) N(o, k, '');
  for (const k of ['shield', 'mageArmor']) B(o, k, '');
  if (R(o, 'bgCustom', '')) {
    const b = o.bgCustom;
    Str(b, 'name', 'bgCustom.');
    Str(b, 'feat', 'bgCustom.');
    listOf(b, 'abil', 'bgCustom.', (v) => typeof v === 'string', 'Text');
    listOf(b, 'skills', 'bgCustom.', (v) => typeof v === 'string', 'Text');
  }
  /* PO 8.12.: Geschichte (geschichte.js) – nur Text und Textlisten */
  if (R(o, 'story', '')) {
    const s = o.story;
    Str(s, 'text', 'story.');
    Str(s, 'link', 'story.');
    for (const k of ['hooks', 'look'])
      if (R(s, k, 'story.')) for (const f of Object.keys(s[k])) Str(s[k], f, 'story.' + k + '.');
    for (const k of ['traits', 'flaws']) listOf(s, k, 'story.', (v) => typeof v === 'string', 'Text');
  }
  listOf(o, 'rolled', '', isNum, 'eine Zahl');
  recOf(o, 'startKit', '', (v) => typeof v === 'string', 'Text');
  recOf(o, 'coins', '', isNumS, 'eine Zahl');
  recOf(o, 'bgPlus', '', isNumS, 'eine Zahl');
  recOf(o, 'misc', '', isNumS, 'eine Zahl');
  recOf(o, 'hpRolls', '', isNumS, 'eine Zahl');
  recOf(o, 'asi', '', rec, 'ein Objekt');
  recOf(o, 'mi', '', rec, 'ein Objekt');
  recOf(o, 'featOpt', '', rec, 'ein Objekt');
  recOf(o, 'arcanum', '', prim, 'einen einfachen Wert');
  if (rec(o.asi))
    for (const [lv, a] of Object.entries(o.asi)) {
      if (rec(a)) {
        Str(a, 'feat', 'asi.' + lv + '.');
        recOf(a, 'plus', 'asi.' + lv + '.', isNumS, 'eine Zahl');
      }
    }
  for (const k of [
    'classSkills',
    'extraSkills',
    'expertise',
    'freeSkills',
    'freeExp',
    'styles',
    'invocations',
    'cantrips',
    'spells',
    'book',
    'homebrew'
  ])
    listOf(o, k, '', (v) => typeof v === 'string', 'Text');
  listOf(o, 'bonusSpells', '', (v) => typeof v === 'string' || rec(v), 'Text oder Objekt');
  for (const k of ['weapons', 'items', 'inv', 'comps', 'multi']) listOf(o, k, '', rec, 'ein Objekt');
  (Array.isArray(o.weapons) ? o.weapons : []).forEach((w, i) => {
    if (rec(w)) {
      Str(w, 'w', 'weapons[' + i + '].');
      N(w, 'bonus', 'weapons[' + i + '].');
    }
  });
  (Array.isArray(o.items) ? o.items : []).forEach((x, i) => {
    if (rec(x)) {
      const q = 'items[' + i + '].';
      N(x, 'qty', q);
      Str(x, 'id', q);
      Str(x, 'name', q);
      Str(x, 'uid', q);
      B(x, 'att', q);
      B(x, 'eq', q);
      for (const f of ['chgMax', 'chgU', 'growthStage']) N(x, f, q);
      if (x.growthStage != null && ![1, 2, 3, 4].includes(+x.growthStage))
        bad(q + 'growthStage', 'Entwicklungsstufe 1–4 erwartet');
    }
  });
  (Array.isArray(o.inv) ? o.inv : []).forEach((x, i) => {
    if (rec(x)) {
      N(x, 'qty', 'inv[' + i + '].');
      N(x, 'kg', 'inv[' + i + '].');
    }
  });
  (Array.isArray(o.comps) ? o.comps : []).forEach((x, i) => {
    if (rec(x)) {
      for (const k of ['hp', 'hpMax', 'ac', 'lvl']) N(x, k, 'comps[' + i + '].', true);
    }
  });
  (Array.isArray(o.multi) ? o.multi : []).forEach((m, i) => {
    if (rec(m)) {
      listOf(m, 'cantrips', 'multi[' + i + '].', (v) => typeof v === 'string', 'Text');
      listOf(m, 'spells', 'multi[' + i + '].', (v) => typeof v === 'string', 'Text');
      R(m, 'arcanum', 'multi[' + i + '].');
    }
  });
  if (R(o, 'play', '')) {
    const P = o.play,
      q = 'play.';
    N(P, 'hp', q, true);
    for (const k of ['hp', 'temp'])
      if (
        P[k] !== undefined &&
        !(k === 'hp' && P[k] === null) &&
        (!isNumS(P[k]) || !Number.isSafeInteger(Number(P[k])) || Number(P[k]) < 0)
      )
        bad(q + k, 'erwartet nichtnegative ganze TP');
    N(P, 'rageLeft', q, true);
    for (const k of ['temp', 'hdUsed', 'pact', 'exh', 'deadAt', 'relRage']) N(P, k, q);
    for (const k of ['insp', 'raging', 'rageKeep', 'dead', 'deathFinal', 'stable', 'localFight', 'condDown'])
      B(P, k, q);
    for (const k of ['hdUsed', 'pact', 'exh'])
      if (has(P, k) && !usedCount(P[k])) bad(q + k, 'erwartet eine nichtnegative ganze Zahl');
    listOf(P, 'ds', q, (v) => usedCount(v) && Number(v) <= 3, 'eine ganze Zahl von 0 bis 3');
    if (Array.isArray(P.ds) && P.ds.length !== 2) bad(q + 'ds', 'erwartet zwei Todesrettungswurfzähler');
    listOf(P, 'cond', q, (v) => typeof v === 'string', 'Text');
    for (const k of ['condManual', 'effCond', 'effOwn'])
      listOf(P, k, q, (v) => typeof v === 'string' && ownKey(COND, v), 'gültiger Zustand');
    listOf(P, 'gifts', q, (v) => typeof v === 'string', 'Text');
    listOf(P, 'giveIn', q, (v) => typeof v === 'string', 'Text');
    listOf(P, 'giveOut', q, rec, 'ein Objekt');
    recOf(P, 'slots', q, usedCount, 'eine nichtnegative ganze Zahl');
    recOf(P, 'res', q, usedCount, 'eine nichtnegative ganze Zahl');
    recOf(P, 'camps', q, isNumS, 'eine Zahl');
    if (rec(P.hdBy))
      for (const [k, v] of Object.entries(P.hdBy))
        if (!usedCount(v)) bad(q + 'hdBy.' + k, 'erwartet eine nichtnegative ganze Zahl');
    for (const k of ['fx', 'fxSrc', 'fxDur', 'turn']) R(P, k, q);
    for (const k of ['hdBy', 'conc', 'ready']) RN(P, k, q);
  }
  return E;
}
function validateChar(o) {
  const e = [];
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['Kein Heldenobjekt.'];
  {
    const sh = charShapeErrors(o);
    if (sh.length) return sh;
  }
  if (typeof o.name !== 'string') e.push('Name fehlt oder ist kein Text.');
  if (!nvOwn(CLASSES, o.cls)) e.push('Unbekannte Klasse „' + String(o.cls).slice(0, 40) + '“.');
  const L = +o.level;
  if (!Number.isInteger(L) || L < 1 || L > 30) e.push('Stufe ungültig (' + o.level + ').');
  if (o.base !== undefined) {
    if (typeof o.base !== 'object' || !o.base) e.push('Attributswerte fehlen.');
    else
      for (const k of AB) {
        const v = +o.base[k];
        if (o.base[k] !== undefined && (!Number.isFinite(v) || v < 1 || v > 30))
          e.push('Attribut ' + AB_K[k] + ' ungültig (' + o.base[k] + ').');
      }
  }
  if (o.building !== undefined && typeof o.building !== 'boolean') e.push('„building“ muss ja/nein sein.');
  if (o.species !== undefined && o.species !== '' /* PO 20.12.: noch nicht gewählt */ && !nvOwn(SPECIES, o.species))
    e.push('Unbekannte Spezies „' + String(o.species).slice(0, 40) + '“.');
  for (const k of [
    'multi',
    'weapons',
    'spells',
    'book',
    'cantrips',
    'classSkills',
    'extraSkills',
    'expertise',
    'freeSkills',
    'freeExp',
    'bonusSpells',
    'invocations',
    'styles',
    'items',
    'homebrew',
    'comps'
  ])
    if (o[k] !== undefined && !Array.isArray(o[k])) e.push('„' + k + '“ muss eine Liste sein.');
  (Array.isArray(o.multi) ? o.multi : []).forEach((m, i) => {
    if (!m || !nvOwn(CLASSES, m.cls)) e.push('Multiclass ' + (i + 1) + ': unbekannte Klasse.');
    else if (!Number.isInteger(+m.level) || +m.level < 1 || +m.level > 30)
      e.push('Multiclass ' + (i + 1) + ': Stufe ungültig.');
  });
  (Array.isArray(o.weapons) ? o.weapons : []).forEach((w, i) => {
    if (!w || !nvOwn(WEAPONS, w.w)) e.push('Waffe ' + (i + 1) + ': unbekannt (' + String(w && w.w).slice(0, 40) + ').');
  });
  if (o.play !== undefined && (typeof o.play !== 'object' || !o.play)) e.push('Spielstand („play“) ist ungültig.');
  if (
    o.play?.hxFast !== undefined &&
    (!o.play.hxFast ||
      typeof o.play.hxFast.id !== 'string' ||
      o.play.hxFast.id.length > 100 ||
      typeof o.play.hxFast.ready !== 'boolean')
  )
    e.push('Schneller Befall (play.hxFast) ist ungültig.');
  if (
    o.play &&
    typeof o.play === 'object' &&
    o.play.hxForms !== undefined &&
    (!Array.isArray(o.play.hxForms) ||
      o.play.hxForms.some((f) => !['Klinge', 'Panzer', 'Greifer', 'Sehne', 'Flügel'].includes(f)))
  )
    e.push('Wandelgestalt („play.hxForms“) ist ungültig.');
  {
    const seen = new Set([o.cls]);
    (Array.isArray(o.multi) ? o.multi : []).forEach((m, i) => {
      if (m && CLASSES[m.cls]) {
        if (seen.has(m.cls)) e.push('Multiclass ' + (i + 1) + ': ' + CLASSES[m.cls].name + ' kommt doppelt vor.');
        seen.add(m.cls);
      }
    });
  }
  return e;
}
/* Bereinigt Verweise, die es nicht (mehr) gibt, statt den Helden abzulehnen */
function cleanRefs(c, hb) {
  const notes = [];
  const sp = (id) =>
    getSpell(
      id,
      hb || S.hb
    ); /* beim Import mit den mitgelieferten Hausregeln geprüft, noch bevor sie gespeichert sind */
  for (const k of ['spells', 'cantrips', 'book']) {
    const before = (c[k] || []).length;
    c[k] = (c[k] || []).filter((id) => sp(id));
    if (c[k].length < before) notes.push(before - c[k].length + ' unbekannte Zauber entfernt');
  }
  {
    const old = c.weapons || [],
      map = new Map();
    c.weapons = old.filter((w, i) => {
      if (!w || !nvOwn(WEAPONS, w.w)) return false;
      map.set(i, map.size);
      return true;
    });
    if (c.weapons.length < old.length) {
      remapWeaponItems(c, map);
      notes.push(old.length - c.weapons.length + ' unbekannte Waffen entfernt');
    }
  }
  {
    const n0 = (c.multi || []).length;
    c.multi = (c.multi || []).filter((m) => m && nvOwn(CLASSES, m.cls) && m.cls !== c.cls);
    if (c.multi.length < n0) notes.push(n0 - c.multi.length + ' ungültige Multiclass-Einträge entfernt');
  }
  return notes;
}
function migrateChar(c) {
  const v = +c.v || 1;
  if (v < 2) {
    /* v1 → v2: Früher galt bei fehlender Wahl automatisch die SRD-Unterklasse. Jetzt wird sie ausdrücklich gespeichert. */
    const fix = (m, cls, lvl) => {
      const C = CLASSES[cls];
      if (C && C.subs && C.subDefault && lvl >= 3 && !C.subs.some((s) => s.id === m.sub)) m.sub = C.subs[0].id;
    };
    fix(c, c.cls, +c.level || 1);
    (c.multi || []).forEach((m) => fix(m, m.cls, +m.level || 0));
    if (c.play && c.play.hdUsed && !c.play.hdBy) c.play.hdBy = null;
  }
  c.v = SCHEMA;
  return c;
}
function backupOnce(raw) {
  try {
    if (!localStorage.getItem('heldenbuch_backup_v1') && raw) localStorage.setItem('heldenbuch_backup_v1', raw);
  } catch (e) {}
}

/* ---------- Vertrauensgrenze: Dokumente anderer Geräte am Tisch prüfen ----------
   Wer den Raumcode kennt, kann beliebige Daten senden; die Verschlüsselung schützt nur vor Aussenstehenden.
   Vor der Übernahme prüft ein Schema Typen, Aufzählungen, Kennungen, Verweise, Listen- und Textlängen.
   Freitext über der Grenze wird gekürzt; jeder andere Verstoss verwirft das ganze Dokument (fail closed).
   Unbekannte einfache Felder (Ja/Nein, Zahl, kurzer Text) mit sicherem Namen bleiben erhalten, damit neuere
   App-Versionen am selben Tisch nichts verlieren; unbekannte Objekte und Listen werden nicht übernommen. */
const NV_BAD = new Set(['__proto__', 'constructor', 'prototype']);
const NV_FIELD = /^[A-Za-z][A-Za-z0-9_]{0,40}$/;
const NV_ID = /^[A-Za-z0-9_-]{1,40}$/;
const NV_UID = /^[A-Za-z0-9_.:@-]{1,80}$/;
const NV_REF = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,80}$/; /* Monster, Zauber, Gegenstände */
const NV_PART = /^[pn]:[A-Za-z0-9_.:@-]{1,80}$/; /* Teilnehmer im Kampf: p:<Gerät> oder n:<Gegner> */
const NV_AB = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
class NvErr extends Error {}
const nvFail = (p, why) => {
  throw new NvErr((p || 'Dokument') + ': ' + why);
};
const nvOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
/* Namen, die jedes Objekt erbt (constructor, toString …): als Kennung oder Tabellenschlüssel gefährlich */
const nvProto = (k) => NV_BAD.has(k) || k in Object.prototype;
const nvPlain = (v) =>
  v !== null &&
  typeof v === 'object' &&
  !Array.isArray(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v));
const NV = {
  str: (max, re) => (v, p) => {
    if (typeof v !== 'string') nvFail(p, 'Text erwartet');
    if (v.length > max || (re && !re.test(v))) nvFail(p, 'ungültiger Wert');
    return v;
  },
  key: (max, re) => (v, p) => {
    const k = NV.str(max, re)(v, p);
    if (nvProto(k)) nvFail(p, 'gefährlicher Wert');
    return k;
  },
  text: (max) => (v, p) => {
    if (typeof v !== 'string') nvFail(p, 'Text erwartet');
    return v.length > max ? v.slice(0, max) : v;
  },
  num: (lo, hi, int) => (v, p) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v)))
      nvFail(p, 'Zahl ungültig');
    return v;
  },
  bool: (v, p) => {
    if (typeof v !== 'boolean') nvFail(p, 'Ja/Nein erwartet');
    return v;
  },
  en: (list) => (v, p) => {
    if (!list.includes(v)) nvFail(p, 'unbekannter Wert');
    return v;
  },
  nul: (s) => (v, p) => (v === null ? null : s(v, p)),
  arr: (s, max, idk) => (v, p) => {
    if (!Array.isArray(v)) nvFail(p, 'Liste erwartet');
    if (v.length > max) nvFail(p, 'zu viele Einträge (' + v.length + ' > ' + max + ')');
    const out = [],
      ids = new Set();
    for (let i = 0; i < v.length; i++) {
      const x = s(v[i], p + '[' + i + ']');
      if (idk) {
        if (ids.has(x[idk])) nvFail(p + '[' + i + ']', 'doppelte Kennung');
        ids.add(x[idk]);
      }
      out.push(x);
    }
    return out;
  },
  /* fields: erlaubte Felder; req: Pflichtfelder; keep: unbekannte einfache Felder behalten */
  obj: (fields, req, keep) => (v, p) => {
    if (!nvPlain(v)) nvFail(p, 'Objekt erwartet');
    const out = {};
    for (const k of Object.keys(v)) {
      if (NV_BAD.has(k)) nvFail(p + '.' + k, 'gefährlicher Schlüssel');
      const x = v[k];
      if (x === undefined) continue;
      if (nvOwn(fields, k)) {
        const y = fields[k](x, p + '.' + k);
        if (y !== undefined) out[k] = y;
        continue;
      }
      if (
        keep &&
        NV_FIELD.test(k) &&
        (x === null ||
          typeof x === 'boolean' ||
          (typeof x === 'number' && Number.isFinite(x)) ||
          (typeof x === 'string' && x.length <= 200))
      )
        out[k] = x;
    }
    for (const k of req || []) if (out[k] === undefined) nvFail(p + '.' + k, 'fehlt');
    return out;
  },
  rec: (keyRe, s, max) => (v, p) => {
    if (!nvPlain(v)) nvFail(p, 'Objekt erwartet');
    const ks = Object.keys(v);
    if (ks.length > max) nvFail(p, 'zu viele Einträge');
    const out = {};
    for (const k of ks) {
      if (nvProto(k) || !keyRe.test(k)) nvFail(p + '[' + k.slice(0, 40) + ']', 'ungültiger Schlüssel');
      if (v[k] !== undefined) out[k] = s(v[k], p + '[' + k + ']');
    }
    return out;
  }
};
const NV_T = NV.num(0, 1e14); /* Zeitstempel (ms) */
const NV_N = (lo, hi, int) => NV.nul(NV.num(lo, hi, int));
const NV_I = NV.key(40, NV_ID),
  NV_U = NV.key(80, NV_UID),
  NV_R = NV.key(81, NV_REF);
/* Zustände: nur bekannte (eigene) Einträge aus COND; Unbekanntes fällt weg, Gefährliches wird abgewiesen */
const nvConds = (v, p) =>
  NV.arr(NV.str(40, NV_FIELD), 40)(v, p).filter((k) => typeof COND !== 'undefined' && nvOwn(COND, k) && !nvProto(k));
const nvCond1 = (v, p) => {
  const k = NV.str(40, /^[A-Za-z0-9_]*$/)(v, p);
  return k && typeof COND !== 'undefined' && nvOwn(COND, k) ? k : '';
};
const nvPart = NV.str(90, /^([pn]:[A-Za-z0-9_.:@-]{1,80})?$/); /* leer = ohne Ziel/Verursacher */
const nvRider = NV.obj(
  {
    kind: NV.en(['grab', 'save']),
    ab: NV.en(['STÄ', 'GES', 'KON', 'INT', 'WEI', 'CHA']),
    dc: NV.num(0, 100),
    conds: nvConds,
    txt: NV.text(1000),
    fx: NV.text(500),
    charge: NV.bool
  },
  ['kind'],
  false
);
const nvNpc = NV.obj(
  {
    id: NV_I,
    name: NV.text(200),
    mid: NV.nul(NV_R),
    v: NV_N(-1000, 1000),
    dex: NV_N(-100, 100),
    hp: NV_N(0, 1e6),
    hpMax: NV_N(0, 1e6),
    ac: NV_N(0, 100),
    grp: NV.nul(NV_I),
    cond: nvConds,
    reserve: NV.nul(NV.bool),
    ally: NV.nul(NV.bool),
    note: NV.text(4000),
    atkN: NV_N(0, 1000, true),
    laU: NV_N(0, 100, true),
    lrU: NV_N(0, 100, true),
    rech: NV.rec(
      /^[^\u0000-\u001f]{1,120}$/,
      NV.obj({ used: NV.bool, roll: NV_N(0, 20, true), back: NV.nul(NV_T) }, [], false),
      40
    )
  },
  ['id', 'name'],
  true
);
const nvEffect = NV.obj(
  {
    id: NV_I,
    name: NV.text(200),
    cond: nvCond1,
    conds: nvConds,
    src: nvPart,
    tgt: nvPart,
    left: NV_N(0, 100000, true),
    at: NV.en(['start', 'end']),
    conc: NV.bool,
    spell: NV.nul(NV_R),
    hxPaidTurn: NV.text(100),
    hxSkip: NV.bool,
    hxSkipTurn: NV.text(100),
    save: NV.nul(NV.obj({ ab: NV.en(NV_AB), dc: NV.num(0, 100), when: NV.en(['start', 'end']) }, ['ab', 'dc'], false)),
    t: NV_T
  },
  ['id'],
  true
);
const nvRem = NV.obj(
  { id: NV_I, eff: NV_I, tgt: nvPart, ab: NV.en(NV_AB), dc: NV.num(0, 100), name: NV.text(200) },
  ['id', 'ab', 'dc'],
  true
);
const nvHit = NV.obj(
  {
    to: NV_U,
    by: NV.text(300),
    amount: NV.num(0, 1e6),
    dtype: NV.text(100),
    crit: NV.bool,
    atk: NV_N(-1000, 1000),
    nat: NV_N(0, 100, true),
    rider: NV.nul(nvRider),
    t: NV_T
  },
  ['to', 'by', 'amount', 't'],
  true
);
const nvReq = NV.obj(
  {
    id: NV_I,
    by: NV.text(300),
    ab: NV.en(NV_AB),
    dc: NV.num(0, 100),
    amount: NV.num(0, 1e6),
    dtype: NV.text(100),
    half: NV.bool,
    to: NV.arr(NV_U, 100),
    t: NV_T,
    fx: NV.text(500),
    conds: nvConds
  },
  ['id', 'ab', 'dc', 'to', 't'],
  true
);
const nvSaveRes = NV.obj(
  { id: NV_I, uid: NV_U, total: NV.num(-1000, 1000), ok: NV.bool, t: NV_T },
  ['id', 'uid', 't'],
  true
);
const nvLog = NV.obj({ t: NV_T, x: NV.text(1000) }, ['t', 'x'], false);
/* QA-01: unveränderliche TP-Transaktionen pro Kampf, statt Differenzen aus Snapshots.
   Reihenfolge: Lamport-Zähler, dann zufällige ID (kein Gerätezeit-Abgleich nötig).
   Die erste Operation enthält den unveränderten Altstand als Migrationsbasis.
   Grenzwerte werden nach jeder Operation angewandt, nicht vor dem Zusammenführen. */
// Grenzen gelten je Transportsegment, nicht für die Vereinigung bestätigter Ereignisse.
const HP_TX_LIMIT = 2048,
  HP_TX_BYTES = 500000,
  HP_INLINE_BYTES = 1200000,
  HP_WIRE_BYTES = 2100000;
const hpBytes = (v) => {
  const raw = JSON.stringify(v);
  return typeof TextEncoder === 'function'
    ? new TextEncoder().encode(raw).length
    : unescape(encodeURIComponent(raw)).length;
};
const hpTxId = NV.key(40, /^[a-f0-9]{32}$/);
const hpTxChange = NV.obj(
  {
    target: NV_I,
    hp: NV.nul(NV.num(0, 1e6, true)),
    max: NV.nul(NV.num(1, 1e6, true)),
    kind: NV.en(['delta', 'set', 'full', 'heal', 'healFull']),
    value: NV.num(-1e6, 1e6, true),
    newMax: NV.nul(NV.num(1, 1e6, true))
  },
  ['target', 'hp', 'max', 'kind', 'value'],
  false
);
// MAX-02: Befall wird aus unveränderlichen Ereignissen projiziert, nicht aus der letzten Anzeige.
const hpTrackedEffect = (e) =>
  /^hxblight-w(4|6|8|10)$/.test(e?.spell || '') || String(e?.spell || '').startsWith('hxb-');
const hpCanonicalEffect = (e) => Object.fromEntries(Object.entries(e).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
function hpEffectValue(v, p) {
  const e = nvEffect(v, p);
  if (!hpTrackedEffect(e) || !e.tgt?.startsWith('n:')) nvFail(p, 'kein NSC-Befall');
  return hpCanonicalEffect(e);
}
// Structural NPC events carry only the edited fields, plus the creation record.
// HP changes remain in the existing HP transaction stream.
function hpNpcValue(v, p) {
  const n = nvNpc(v, p);
  if (n.hp != null && n.hpMax != null && n.hp > n.hpMax) nvFail(p, 'TP über Maximum');
  return Object.fromEntries(Object.entries(n).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
const hpNpcPatch = NV.obj({ id: NV_I, before: hpNpcValue, after: hpNpcValue }, ['id', 'after'], false);
function hpNpcDiff(before, after) {
  const prior = new Map((before || []).map((n) => [n.id, n]));
  return (after || []).flatMap((n) => {
    const b = prior.get(n.id),
      a = hpNpcValue(n, 'Gegner');
    if (!b) return [{ id: n.id, after: a }];
    const old = hpNpcValue(b, 'Gegner'); // existing HP values are not structural changes
    for (const k of ['hp', 'hpMax']) {
      if (old[k] === undefined) delete a[k];
      else a[k] = old[k];
    }
    return J(old) === J(a) ? [] : [{ id: n.id, before: old, after: a }];
  });
}
function hpNpcProjection(npcs, ops) {
  const m = new Map((npcs || []).map((n) => [n.id, n]));
  const retired = new Set(ops.flatMap((x) => x.retiredTargets || []));
  for (const op of ops)
    for (const p of op.npcPatch || []) {
      if (retired.has(p.id)) continue;
      const n = m.get(p.id);
      if (!p.before) {
        m.set(p.id, { ...p.after });
        continue;
      }
      const prior = n || p.before,
        next = mergeFields(p.before, p.after, prior);
      // Recharge entries are independent abilities, but each entry (used/roll/back) is one value.
      // Preserve concurrent edits to other abilities; an explicit removal only removes known keys.
      if (J(p.before.rech) !== J(p.after.rech)) {
        const rech = mergeFields(p.before.rech || {}, p.after.rech || {}, prior.rech || {});
        if (Object.keys(rech).length || p.after.rech !== undefined) next.rech = rech;
        else delete next.rech;
      }
      m.set(p.id, next);
    }
  // stable ordering across delivery permutations (initiative has its own sort)
  const known = [...m.values()].filter((n) => !retired.has(n.id));
  return ops.some((o) => o.npcPatch?.length) ? known.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) : known;
}
const hpEffectPatch = NV.obj(
  { id: NV_I, kind: NV.en(['add', 'update', 'remove']), effect: NV.nul(hpEffectValue), before: hpEffectValue },
  ['id', 'kind', 'effect'],
  false
);
function hpEffectDiff(before, after) {
  const a = new Map((before || []).filter(hpTrackedEffect).map((e) => [e.id, hpCanonicalEffect(e)]));
  const b = new Map((after || []).filter(hpTrackedEffect).map((e) => [e.id, hpCanonicalEffect(e)]));
  const out = [];
  for (const [id, e] of b)
    if (JSON.stringify(a.get(id)) !== JSON.stringify(e))
      out.push({ id, kind: a.has(id) ? 'update' : 'add', effect: e, ...(a.has(id) ? { before: a.get(id) } : {}) });
  for (const id of a.keys()) if (!b.has(id)) out.push({ id, kind: 'remove', effect: null });
  return out;
}
const hpTurnContextSchema = NV.obj(
  { round: NV.num(1, 100000, true), turn: NV.str(90, NV_PART), decider: NV_U },
  ['round', 'turn', 'decider'],
  false
);
const hpOrderChoiceSchema = NV.obj(
  { by: NV_U, context: hpTurnContextSchema, ids: NV.arr(hpTxId, 100) },
  ['by', 'context', 'ids'],
  false
);
function hpTxValidate(v, p = 'TP-Transaktion') {
  const x = NV.obj(
    {
      id: hpTxId,
      clock: NV.num(1, 1e9, true),
      changes: NV.arr(hpTxChange, 300, 'target'),
      effectSeed: NV.arr(hpEffectValue, 300, 'id'),
      effectPatch: NV.arr(hpEffectPatch, 600, 'id'),
      effectCause: NV.obj(
        { op: hpTxId, target: NV_I, mark: NV_I, actor: NV_U, turn: NV.str(100) },
        ['op', 'target', 'mark'],
        false
      ),
      effectTurn: NV.obj(
        {
          old: NV.nul(nvPart),
          next: NV.str(90, NV_PART),
          fromRound: NV.num(0, 100000, true),
          round: NV.num(0, 100000, true)
        },
        ['old', 'next', 'fromRound', 'round'],
        false
      ),
      effectTargets: NV.arr(NV_I, 300),
      retiredTargets: NV.arr(NV_I, 300),
      npcPatch: NV.arr(hpNpcPatch, 300, 'id'),
      turnContext: hpTurnContextSchema,
      orderChoice: hpOrderChoiceSchema
    },
    ['id', 'clock', 'changes'],
    false
  )(v, p);
  if (
    !x.changes.length &&
    !x.effectPatch?.length &&
    !x.effectTurn &&
    !x.effectTargets?.length &&
    !x.retiredTargets?.length &&
    !x.orderChoice &&
    !x.npcPatch?.length
  )
    nvFail(p, 'leere Buchung');
  if (
    x.orderChoice &&
    (x.changes.length ||
      x.effectPatch?.length ||
      x.effectSeed ||
      x.effectCause ||
      x.effectTurn ||
      x.effectTargets?.length ||
      x.retiredTargets?.length ||
      x.npcPatch?.length ||
      x.turnContext ||
      x.orderChoice.ids.length < 2 ||
      new Set(x.orderChoice.ids).size !== x.orderChoice.ids.length ||
      x.orderChoice.ids.includes(x.id) ||
      x.orderChoice.by !== x.orderChoice.context.decider)
  )
    nvFail(p, 'ungültige Reihenfolgeentscheidung');
  if (x.turnContext && x.turnContext.turn.startsWith('p:') && x.turnContext.decider !== x.turnContext.turn.slice(2))
    nvFail(p, 'ungültige Person am Zug');
  if (x.effectSeed && !x.effectPatch) nvFail(p, 'Befall-Basis ohne Ereignisformat');
  if (
    x.effectCause &&
    (!x.effectPatch?.length ||
      x.changes.length ||
      x.effectTurn ||
      x.effectTargets?.length ||
      x.retiredTargets?.length ||
      x.npcPatch?.length ||
      !!x.effectCause.actor !== !!x.effectCause.turn)
  )
    nvFail(p, 'ungültiger Weitergabe-Kontext');
  if ((x.effectTurn || x.effectTargets || x.retiredTargets) && !x.effectPatch)
    nvFail(p, 'Effektereignis ohne Formatkennung');
  if (x.effectTargets && new Set(x.effectTargets).size !== x.effectTargets.length) nvFail(p, 'doppeltes Effektziel');
  if (x.retiredTargets && new Set(x.retiredTargets).size !== x.retiredTargets.length)
    nvFail(p, 'doppelte entfernte Gegner-ID');
  for (const e of x.effectPatch || [])
    if (
      (e.kind === 'remove' ? e.effect !== null : !e.effect || e.effect.id !== e.id) ||
      (e.before && (e.kind !== 'update' || e.before.id !== e.id))
    )
      nvFail(p, 'ungültige Effektänderung');
  for (const n of x.npcPatch || [])
    if (
      n.after.id !== n.id ||
      (n.before && (n.before.id !== n.id || n.before.hp !== n.after.hp || n.before.hpMax !== n.after.hpMax)) ||
      x.retiredTargets?.includes(n.id)
    )
      nvFail(p, 'ungültige Gegneränderung');
  const result = {
    id: x.id,
    clock: x.clock,
    ...(x.npcPatch?.length ? { npcPatch: x.npcPatch.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) } : {}),
    ...(x.turnContext ? { turnContext: x.turnContext } : {}),
    ...(x.orderChoice ? { orderChoice: x.orderChoice } : {}),
    ...(x.effectTurn ? { effectTurn: x.effectTurn } : {}),
    ...(x.effectTargets ? { effectTargets: x.effectTargets.slice().sort() } : {}),
    ...(x.retiredTargets ? { retiredTargets: x.retiredTargets.slice().sort() } : {}),
    ...(x.effectCause ? { effectCause: x.effectCause } : {}),
    ...(x.effectSeed ? { effectSeed: x.effectSeed.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) } : {}),
    ...(x.effectPatch ? { effectPatch: x.effectPatch.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) } : {}),
    changes: x.changes
      .map((y) => {
        if (
          (y.hp === null && y.kind !== 'set') ||
          (y.max !== null && y.hp !== null && y.hp > y.max) ||
          (y.kind === 'set' && (y.newMax == null || y.value < 0 || y.value > y.newMax)) ||
          (y.kind === 'full' && (y.max === null || ![1, 2].includes(y.value))) ||
          (y.kind === 'heal' && y.value < 0) ||
          (y.kind === 'healFull' && (y.max === null || y.value !== 2)) ||
          (['heal', 'healFull'].includes(y.kind) && !x.effectPatch) ||
          (y.kind !== 'set' && y.newMax !== undefined)
        )
          nvFail(p, 'ungültige TP-Buchung');
        return {
          target: y.target,
          hp: y.hp,
          max: y.max,
          kind: y.kind,
          value: y.value,
          ...(y.kind === 'set' ? { newMax: y.newMax } : {})
        };
      })
      .sort((a, b) => (a.target < b.target ? -1 : a.target > b.target ? 1 : 0))
  };
  if (hpBytes(result) + 2 > HP_TX_BYTES) nvFail(p, 'einzelnes Ereignis zu gross');
  return result;
}
const hpTxOrder = (a, b) => a.clock - b.clock || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
function hpTxUnion(...lists) {
  const m = new Map();
  for (const list of lists)
    for (const x of list || []) {
      const old = m.get(x.id);
      if (old && JSON.stringify(old) !== JSON.stringify(x)) throw new NvErr('Widersprüchliche TP-Transaktions-ID');
      if (!old) m.set(x.id, x);
    }
  return [...m.values()].sort(hpTxOrder);
}
// Transport order is not game simultaneity. Only an explicit choice by the
// documented person on turn may reorder same-clock, same-turn concurrent events.
// Causal events, turn transitions and dependent death transfers are not movable.
function hpOrderEligible(op) {
  return (
    !!op.turnContext &&
    !op.orderChoice &&
    !op.effectTurn &&
    !op.effectCause &&
    !op.retiredTargets?.length &&
    !op.effectTargets?.length &&
    !op.npcPatch?.length &&
    (op.changes.length || op.effectPatch?.length)
  );
}
function hpOrderContext(c) {
  const turn = c?.turn;
  if (!c?.hpLifecycle || !turn || !Number.isInteger(c.round) || c.round < 1) return null;
  const decider = turn.startsWith('p:') ? turn.slice(2) : turn.startsWith('n:') ? c.hpLifecycle.leader : null;
  return decider ? { round: c.round, turn, decider } : null;
}
const hpSameContext = (a, b) => !!a && !!b && a.round === b.round && a.turn === b.turn && a.decider === b.decider;
function hpOrderSelection(ops, choice, choiceClock = Infinity) {
  const byId = new Map(ops.map((x) => [x.id, x])),
    selected = choice.ids.map((id) => byId.get(id));
  if (
    selected.length < 2 ||
    new Set(choice.ids).size !== choice.ids.length ||
    !selected.every(
      (x) =>
        x &&
        hpOrderEligible(x) &&
        x.clock === selected[0].clock &&
        x.clock < choiceClock &&
        hpSameContext(x.turnContext, choice.context)
    ) ||
    choice.by !== choice.context.decider
  )
    return null;
  // Concurrent events may be reordered only when their shared starting values agree.
  const bases = new Map();
  let seed;
  for (const op of selected) {
    if (op.effectSeed) {
      const next = JSON.stringify(op.effectSeed);
      if (seed !== undefined && seed !== next) return null;
      seed = next;
    }
    for (const x of op.changes) {
      const base = JSON.stringify([x.hp, x.max]);
      if (bases.has(x.target) && bases.get(x.target) !== base) return null;
      bases.set(x.target, base);
    }
  }
  return selected;
}
function hpExecutionOrder(ops) {
  const ordered = ops.filter((x) => !x.orderChoice).slice();
  for (const event of ops.filter((x) => x.orderChoice)) {
    const selected = hpOrderSelection(ops, event.orderChoice, event.clock);
    if (!selected) continue;
    const ids = new Set(event.orderChoice.ids),
      positions = [];
    for (let i = 0; i < ordered.length; i++) if (ids.has(ordered[i].id)) positions.push(i);
    positions.forEach((pos, i) => (ordered[pos] = selected[i]));
  }
  return ordered;
}
function hpOrderGroups(c) {
  const ctx = hpOrderContext(c);
  if (!ctx) return [];
  const ops = c.hpOps || [],
    groups = new Map();
  for (const op of hpExecutionOrder(ops))
    if (hpOrderEligible(op) && hpSameContext(op.turnContext, ctx)) {
      if (!groups.has(op.clock)) groups.set(op.clock, []);
      groups.get(op.clock).push(op);
    }
  return [...groups.values()].filter(
    (g) =>
      g.length > 1 && g.length <= 100 && hpOrderSelection(g, { by: ctx.decider, context: ctx, ids: g.map((x) => x.id) })
  );
}
function hpOrderMake(c, ids, by, id) {
  const context = hpOrderContext(c);
  if (!context || context.decider !== by) throw new NvErr('Nur die Person am Zug entscheidet');
  const ops = c.hpOps || [],
    choice = { by, context, ids };
  const clock = ops.reduce((m, x) => Math.max(m, x.clock), 0) + 1;
  if (
    !hpOrderSelection(ops, choice, clock) ||
    !hpOrderGroups(c).some((g) => g.length === ids.length && g.every((x) => ids.includes(x.id)))
  )
    throw new NvErr('Keine gemeinsam auflösbaren Ereignisse');
  return hpTxValidate({ id, clock, changes: [], orderChoice: choice });
}
function hpTxList(v, p) {
  const out = NV.arr(hpTxValidate, HP_TX_LIMIT, 'id')(v, p);
  if (hpBytes(out) > HP_TX_BYTES) nvFail(p, 'TP-Segment zu gross');
  return hpTxUnion(out);
}
function hpTxSegments(ops) {
  const out = [];
  let seg = [],
    bytes = 2;
  for (const op of ops) {
    const n = hpBytes(op);
    if (n + 2 > HP_TX_BYTES) throw new NvErr('TP-Ereignis zu gross');
    if (seg.length && (seg.length === HP_TX_LIMIT || bytes + n + 1 > HP_TX_BYTES)) {
      out.push(seg);
      seg = [];
      bytes = 2;
    }
    bytes += n + (seg.length ? 1 : 0);
    seg.push(op);
  }
  if (seg.length) out.push(seg);
  return out;
}
function hpTxSegmentList(v, p) {
  const segs = NV.arr(hpTxList, 128)(v, p),
    flat = segs.flat();
  if (new Set(flat.map((x) => x.id)).size !== flat.length) nvFail(p, 'doppelte TP-ID über Segmentgrenzen');
  return segs;
}
const hpManifestList = (v, p) => {
  const a = NV.arr(NV.arr(hpTxId, HP_TX_LIMIT), 128)(v, p),
    flat = a.flat();
  if (!flat.length || new Set(flat).size !== flat.length) nvFail(p, 'leere oder doppelte Journalreferenz');
  return a;
};
// Kleine Snapshots enthalten alle Ereignisse. Grosse Snapshots referenzieren unveränderliche,
// separat veröffentlichte Ereignisse. Vollständigkeit wird vor Übernahme geprüft.
class HpCapacityErr extends NvErr {}
class HpEffectCapacityErr extends NvErr {}
function hpAssertEffectCapacity(c) {
  if (c?.active && ((c.effects?.length || 0) > 300 || (c.rem?.length || 0) > 300))
    throw new HpEffectCapacityErr('Kampf: Effekt- oder Erinnerungslimit überschritten');
}
function hpAssertCapacity(npcs) {
  if (Array.isArray(npcs) && npcs.length > 300)
    throw new HpCapacityErr('Kampf: Gegnerlimit überschritten; konkurrierende Buchungen müssen abgeglichen werden');
}
function hpWire(c, individual = true) {
  if (c.active) {
    hpAssertCapacity(c.npcs);
    hpAssertEffectCapacity(c);
  }
  const { hpOps, hpDeathKeys, hpTransferTurns, hpInvalidTransfers, hpLegacyAbsent, hpSegments, hpManifest, ...out } = c;
  if (c.active && hpOps?.length) {
    const segs = hpTxSegments(hpOps);
    if (segs.length === 1) out.hpOps = segs[0];
    else out.hpSegments = segs;
    if (individual && hpBytes(out) > HP_INLINE_BYTES) {
      delete out.hpOps;
      delete out.hpSegments;
      out.hpManifest = [];
      for (let i = 0; i < hpOps.length; i += HP_TX_LIMIT)
        out.hpManifest.push(hpOps.slice(i, i + HP_TX_LIMIT).map((x) => x.id));
    }
  }
  if ((out.hpSegments?.length || 0) > 128 || (out.hpManifest?.length || 0) > 128 || hpBytes(out) > HP_WIRE_BYTES)
    throw new NvErr('Kampfstand überschreitet Transportgrenze; Buchungen bleiben erhalten');
  return out;
}
// Gleiche Dauer-/Aussetzerregel für Anzeige und Replay, auch wenn ein Effekt
// beim ursprünglichen Zugwechsel wegen einer verspäteten Buchung unsichtbar war.
function hpEffectAdvance(e, oldKey, newKey, round) {
  const x = { ...e },
    owner = x.tick === 'tgt' ? x.tgt : x.src || x.tgt;
  if (x.left != null && owner && ((x.at === 'end' && owner === oldKey) || (x.at !== 'end' && owner === newKey)))
    x.left--;
  if (x.left != null && x.left <= 0) return null;
  if (/^hxblight-w(4|6|8|10)$/.test(x.spell || '') && x.tgt === newKey && x.hxSkip) {
    delete x.hxSkip;
    x.hxSkipTurn = round + ':' + newKey;
  }
  return hpCanonicalEffect(x);
}
function hpTxProject(c, ...lists) {
  if (!c?.active) return c;
  const ops = hpTxUnion(c.hpOps, ...lists);
  if (!ops.length) {
    hpAssertCapacity(c.npcs);
    hpAssertEffectCapacity(c);
    return c;
  }
  const execution = hpExecutionOrder(ops);
  let structure = hpNpcProjection(c.npcs, ops);
  hpAssertCapacity(structure);
  // Legacy effectTargets also describe reserve changes; only an actually
  // observed absence establishes that the old identity is no longer present.
  // Keep that evidence locally, not in the wire protocol. Modern retirements
  // are already handled by hpNpcProjection and must never be resurrected.
  const legacyAbsent = nvPlain(c.hpLegacyAbsent) ? { ...c.hpLegacyAbsent } : {},
    used = new Set(structure.map((n) => n.id));
  const structuralIds = new Set(ops.flatMap((o) => (o.npcPatch || []).map((p) => p.id)));
  const retiredIds = new Set(ops.flatMap((o) => o.retiredTargets || []));
  for (const op of ops)
    for (const id of op.effectTargets || []) {
      if (!used.has(id) && !structuralIds.has(id) && !retiredIds.has(id)) legacyAbsent[id] = op.id;
    }
  for (const op of ops) for (const x of op.changes) used.add(x.target);
  for (const id of [...structuralIds, ...retiredIds, ...Object.keys(legacyAbsent)]) used.add(id);
  const renamed = new Map();
  structure = structure.map((n) => {
    if (!nvOwn(legacyAbsent, n.id) || structuralIds.has(n.id) || retiredIds.has(n.id)) return n;
    let id = 'n' + legacyAbsent[n.id],
      i = 0;
    while (used.has(id)) id = 'n' + legacyAbsent[n.id] + ++i;
    used.add(id);
    renamed.set(n.id, id);
    return { ...n, id };
  });
  // R108-05: snapshot references (turn, effect target/source, reminder) follow the
  // renamed identity; the journal itself stays untouched.
  if (renamed.size) {
    const ref = (x) =>
      typeof x === 'string' && x.startsWith('n:') && renamed.has(x.slice(2)) ? 'n:' + renamed.get(x.slice(2)) : x;
    const fix = (o, keys) => {
      if (!nvPlain(o)) return o;
      let r = o;
      for (const k of keys)
        if (nvOwn(o, k) && ref(o[k]) !== o[k]) {
          if (r === o) r = { ...o };
          r[k] = ref(o[k]);
        }
      return r;
    };
    c = {
      ...c,
      turn: ref(c.turn),
      ...(Array.isArray(c.effects) ? { effects: c.effects.map((e) => fix(e, ['tgt', 'src'])) } : {}),
      ...(Array.isArray(c.rem) ? { rem: c.rem.map((r) => fix(r, ['tgt'])) } : {})
    };
  }
  const state = new Map(),
    tracked = new Map(),
    deaths = new Map(),
    transferTurns = new Set(),
    turnEvents = new Set(),
    invalidTransfers = [],
    npcMap = new Map(structure.map((n) => [n.id, n]));
  let seeded = false;
  for (const op of ops)
    for (const x of op.changes) if (!state.has(x.target)) state.set(x.target, { hp: x.hp, max: x.max });
  // Die heutige Gegnerliste darf einen nachweisbaren früheren Tod nicht
  // rückwirkend aufheben. Entfernen/Reserve/Verbündeter ist ein eigenes Ereignis.
  const historicalTargets = new Set(ops.flatMap((op) => [...(op.effectTargets || []), ...(op.retiredTargets || [])]));
  const retired = new Set(),
    allRetired = new Set(ops.flatMap((op) => op.retiredTargets || []));
  const currentAlive = (key) => {
    const id = key?.slice(2),
      q = state.get(id),
      n = npcMap.get(id);
    return !!n && !retired.has(id) && !n.reserve && !n.ally && (q ? q.hp : n.hp) > 0;
  };
  const alive = (key) => {
    const id = key?.slice(2),
      q = state.get(id),
      n = npcMap.get(id);
    return !retired.has(id) && (currentAlive(key) || (historicalTargets.has(id) && (q ? q.hp : (n?.hp ?? 1)) > 0));
  };
  const prune = (final = false) => {
    for (const [id, e] of tracked) if (!(final ? currentAlive(e.tgt) : alive(e.tgt))) tracked.delete(id);
  };
  for (const op of execution) {
    // Die erste geordnete Basis gewinnt; parallele erste Ereignisse tragen ihre eigene Kopie.
    // Altjournal ohne Effekthistorie wird nicht rückwirkend mit heutigen Effekten vermischt.
    if (!seeded && op.effectSeed) {
      for (const e of op.effectSeed) tracked.set(e.id, e);
      seeded = true;
      prune();
    }
    for (const x of op.changes) {
      if (retired.has(x.target)) continue;
      let q = state.get(x.target);
      if (!q) {
        q = { hp: x.hp, max: x.max };
        state.set(x.target, q);
      }
      const prior = q.hp;
      if (x.kind === 'set') {
        q.max = x.newMax;
        q.hp = x.value;
      } else if (q.hp !== null) {
        const half =
          seeded &&
          [...tracked.values()].some((e) => e.tgt === 'n:' + x.target && e.spell === 'hxb-heal' && e.left > 0);
        const n =
          x.kind === 'full'
            ? q.max === null
              ? 0
              : Math.floor(((q.max - q.hp) * x.value) / 2)
            : x.kind === 'healFull'
              ? Math.floor((q.max ?? q.hp) - q.hp) * (half ? 0.5 : 1)
              : x.kind === 'heal'
                ? Math.floor(x.value * (half ? 0.5 : 1))
                : x.value;
        q.hp = Math.max(0, Math.min(q.max ?? 1e6, q.hp + Math.floor(n)));
      }
      if (prior > 0 && q.hp === 0)
        for (const e of tracked.values())
          if (e.tgt === 'n:' + x.target && /^hxblight-w(4|6|8|10)$/.test(e.spell) && e.left > 0)
            deaths.set(op.id + ':' + x.target + ':' + e.id, e.src || '');
    }
    if (seeded) {
      prune();
      const cause = op.effectCause,
        turn = cause?.actor ? cause.actor + ':' + cause.turn : null;
      if (cause) {
        const deathKey = cause.op + ':' + cause.target + ':' + cause.mark;
        if (
          !deaths.has(deathKey) ||
          (cause.actor && deaths.get(deathKey) !== 'p:' + cause.actor) ||
          (turn && transferTurns.has(turn))
        ) {
          invalidTransfers.push(op.id);
          continue;
        }
        if (turn) transferTurns.add(turn);
      }
      if (op.effectTurn) {
        const t = op.effectTurn,
          k = JSON.stringify([t.fromRound, t.old, t.round, t.next]);
        if (!turnEvents.has(k)) {
          turnEvents.add(k);
          for (const [id, e] of tracked) {
            const next = hpEffectAdvance(e, t.old, t.next, t.round);
            if (next) tracked.set(id, next);
            else tracked.delete(id);
          }
        }
      }
      if (op.effectTargets?.length || op.retiredTargets?.length) {
        const targets = new Set([...(op.effectTargets || []), ...(op.retiredTargets || [])].map((x) => 'n:' + x));
        for (const [id, e] of tracked) if (targets.has(e.tgt)) tracked.delete(id);
      }
      for (const p of op.effectPatch || []) {
        if (p.kind === 'remove') tracked.delete(p.id);
        else if (alive(p.effect.tgt) && (p.kind === 'add' || tracked.has(p.id))) {
          const prior = tracked.get(p.id);
          tracked.set(
            p.id,
            p.kind === 'update' && p.before && prior
              ? hpCanonicalEffect(mergeFields(p.before, p.effect, prior))
              : p.effect
          );
        }
      }
    }
    for (const id of op.retiredTargets || []) retired.add(id);
  }
  const npcs = structure
    .filter((n) => !allRetired.has(n.id))
    .map((n) => {
      const q = state.get(n.id);
      return q && q.hp !== null ? { ...n, hp: q.hp, ...(q.max !== null ? { hpMax: q.max } : {}) } : n;
    });
  const out = {
    ...c,
    /* mit Lebenszyklus immer Protokoll 7 (6 seit PO 30.11. abgeschafft); ohne (Testfassung ohne Tisch-Transaktionen) 5 */
    hpProtocol: c.hpLifecycle ? 7 : 5,
    hpOps: ops,
    npcs
  };
  if (Object.keys(legacyAbsent).length) out.hpLegacyAbsent = legacyAbsent;
  if (seeded) {
    prune(true);
    out.hpDeathKeys = [...deaths.keys()];
    out.hpTransferTurns = [...transferTurns];
    out.hpInvalidTransfers = invalidTransfers;
    out.effects = (c.effects || [])
      .filter((e) => !hpTrackedEffect(e))
      .concat([...tracked.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
  } else if (c.effects && typeof hxBlightPrune === 'function') out.effects = hxBlightPrune(c, npcs);
  hpAssertEffectCapacity(out);
  return out;
}
function hpTxMake(
  c,
  changes,
  id,
  effectPatch = [],
  effectCause = null,
  effectTurn = null,
  effectTargets = null,
  retiredTargets = null,
  npcPatch = null
) {
  const clock = (c.hpOps || []).reduce((m, x) => Math.max(m, x.clock), 0) + 1;
  const specs = changes.map((x) => {
    const n = (c.npcs || []).find((y) => y.id === x.target);
    if (!n) throw new NvErr('TP-Ziel fehlt');
    return {
      ...x,
      value: x.kind === 'delta' && Number.isSafeInteger(x.value) ? Math.max(-1e6, Math.min(1e6, x.value)) : x.value,
      hp: Number.isSafeInteger(n.hp) && n.hp >= 0 ? n.hp : null,
      max: Number.isSafeInteger(n.hpMax) && n.hpMax > 0 ? n.hpMax : null
    };
  });
  const hasSeed = (c.hpOps || []).some((x) => x.effectSeed);
  const turnContext = hpOrderContext(c);
  return hpTxValidate({
    id,
    clock,
    changes: specs,
    effectPatch,
    ...(turnContext ? { turnContext } : {}),
    ...(effectCause ? { effectCause } : {}),
    ...(effectTurn ? { effectTurn } : {}),
    ...(effectTargets?.length ? { effectTargets } : {}),
    ...(retiredTargets?.length ? { retiredTargets } : {}),
    ...(npcPatch?.length ? { npcPatch } : {}),
    ...(!hasSeed ? { effectSeed: (c.effects || []).filter(hpTrackedEffect) } : {})
  });
}
// Version 6: separate, monotone lifecycle authority from mutable combat revision.
const hpLifecycleSchema = NV.obj(
  {
    seq: NV.num(1, 1e9, true),
    token: hpTxId,
    leader: NV_U,
    fight: (v, p) => (v === '' ? '' : NV_I(v, p)),
    active: NV.bool,
    closed: NV_I
  },
  ['seq', 'token', 'leader', 'fight', 'active'],
  false
);
const hpLifeCompare = (a, b) => a.seq - b.seq || (a.token < b.token ? -1 : a.token > b.token ? 1 : 0);
const hpLifeMatches = (life, c) =>
  life.active === c.active &&
  life.fight === (c.id || '') &&
  (life.closed || '') === (c.hpClosed || '') &&
  (life.active ? !!life.fight : life.fight === '') &&
  (!life.closed || life.closed !== life.fight);
const nvCombat = NV.obj(
  {
    id: (v, p) => (v === '' ? '' : NV_I(v, p)),
    active: NV.bool,
    round: NV.num(0, 100000, true),
    turn: NV.nul(NV.str(90, NV_PART)),
    turnAt: NV.nul(NV.obj({ v: NV_N(-1000, 1000), dex: NV_N(-100, 100), name: NV.text(200) }, [], false)),
    rev: NV.num(0, 1e9, true),
    w: NV.nul(NV_U),
    t: NV_T,
    npcs: NV.arr(nvNpc, 300, 'id'),
    effects: NV.arr(nvEffect, 300, 'id'),
    rem: NV.arr(nvRem, 300, 'id'),
    hits: NV.arr(nvHit, 60),
    reqs: NV.arr(nvReq, 60, 'id'),
    saveRes: NV.arr(nvSaveRes, 100),
    log: NV.arr(nvLog, 100),
    hpProtocol: NV.en([1, 2, 3, 4, 5, 6, 7]),
    hpLifecycle: hpLifecycleSchema,
    hpOps: hpTxList,
    hpSegments: hpTxSegmentList,
    hpManifest: hpManifestList,
    hpClosed: NV_I,
    surp: NV.arr(NV_U, 100),
    inv: NV.nul(NV.arr(NV_U, 100))
  },
  [],
  true
);
/* Mitgeschickter Gegenstand aus einer Abenteuerdatei (advItemDef); Unbrauchbares entfällt, ohne die Nachricht zu verwerfen */
const nvItemDef = (v) => (typeof advItemRead === 'function' && advItemRead(v)) || undefined;
const nvMeta = NV.obj(
  {
    dm: NV.nul(NV_U),
    dmName: NV.text(60),
    dmPlays: NV.bool,
    mercy: NV.rec(
      NV_UID,
      NV.obj({ d: NV.en(['mercy', 'death']), deadAt: NV_T, t: NV_T, applied: NV.nul(NV_T) }, ['d', 'deadAt'], false),
      200
    ),
    rules: NV.nul(NV.rec(NV_FIELD, NV.bool, 60)),
    rulesAt: NV_T,
    rest: NV.nul(NV.obj({ id: NV_I, kind: NV.en(['short', 'long']), t: NV_T }, ['id', 'kind'], false)),
    handouts: NV.arr(NV.obj({ id: NV_I, title: NV.text(300), text: NV.text(20000), t: NV_T }, ['id'], false), 60, 'id'),
    gifts: NV.arr(
      NV.obj(
        {
          id: NV_I,
          to: NV_U,
          from: NV.nul(NV_U),
          xp: NV.num(-1e7, 1e7),
          gm: NV.num(-1e9, 1e9),
          item: (v, p) => (v === '' ? '' : NV_R(v, p)),
          def: nvItemDef,
          text: NV.text(500),
          insp: NV.bool,
          t: NV_T
        },
        ['id', 'to'],
        false
      ),
      100,
      'id'
    ),
    kb: NV.arr(
      NV.obj(
        { id: NV_I, typ: NV.en(['p', 'o', 'a']), n: NV.text(200), d: NV.text(400), st: NV.text(40) },
        ['id', 'typ'],
        false
      ),
      200,
      'id'
    ),
    theme: (v, p) => {
      const k = NV.str(40, /^[a-z][a-z0-9_-]{0,39}$/)(v, p);
      return typeof THEMES !== 'undefined' && !nvOwn(THEMES, k) ? undefined : k;
    },
    /* unbekannte Stimmung: Feld entfällt */ ansSeen: NV.arr(NV_I, 500),
    chk: NV.arr(
      NV.obj(
        { id: NV_I, sk: NV.str(4, /^[a-z]{3}$/), to: NV.arr(NV_U, 20), dc: NV.num(1, 40), t: NV_T },
        ['id', 'sk', 'to', 't'],
        false
      ),
      10
    )
  },
  [],
  true
);
/* Ergebnis: { ok: true, doc } gültig · { ok: true, doc: null, gone: true } gelöscht/nicht vorhanden · { ok: false, err } ungültig.
   Seiteneffektfrei: das Eingangsobjekt bleibt unverändert, das Ergebnis ist eine neue Kopie. */
function nvCheck(schema, exists, data, name) {
  if (!exists) return { ok: true, doc: null, gone: true };
  try {
    return { ok: true, doc: schema(data, name) };
  } catch (e) {
    if (e instanceof NvErr || e instanceof RangeError) return { ok: false, err: String(e.message || e).slice(0, 200) };
    throw e;
  }
}
const validateCombatDoc = (exists, data) => {
  const r = nvCheck(nvCombat, exists, data, 'Kampf');
  if (!r.ok || !r.doc) return r;
  const d = r.doc;
  delete d.hpLegacyAbsent;
  // Ein aktiver Snapshot ist ein vollständiger Kampfstand, kein Feld-Patch.
  if (d.active === true && (!d.id || !Array.isArray(d.npcs) || !Number.isInteger(d.round) || d.round < 1))
    return { ok: false, err: 'Kampf: Pflichtfelder für aktiven Kampf fehlen' };
  if ((d.hpLifecycle && !hpLifeMatches(d.hpLifecycle, d)) || ([6, 7].includes(d.hpProtocol) && !d.hpLifecycle))
    return { ok: false, err: 'Kampf: ungültige Lebenszykluskennung' };
  if (d.active !== true && d.active !== false && (d.rev !== undefined || d.hpProtocol !== undefined))
    return { ok: false, err: 'Kampf: Aktivstatus fehlt' };
  if (d.npcs?.some((n) => n.hp != null && n.hpMax != null && n.hp > n.hpMax))
    return { ok: false, err: 'Kampf: aktuelle TP über Maximum' };
  if ((d.hpSegments && (d.hpOps || d.hpManifest)) || (d.hpManifest && d.hpOps))
    return { ok: false, err: 'Kampf: widersprüchliche Journalformate' };
  if (d.hpSegments) {
    d.hpOps = hpTxUnion(...d.hpSegments);
    delete d.hpSegments;
  }
  const retired = new Set((d.hpOps || []).flatMap((op) => op.retiredTargets || []));
  if (d.active && d.npcs?.some((n) => retired.has(n.id)))
    return { ok: false, err: 'Kampf: entfernte Gegner-ID erneut verwendet' };
  return r;
};
const validateMetaDoc = (exists, data) => nvCheck(nvMeta, exists, data, 'Runde');
/* Meldung ohne Inhalt des Dokuments, höchstens alle 30 Sekunden je Art */
const nvWarned = {};
function nvWarn(kind) {
  const now = Date.now();
  if (now - (nvWarned[kind] || 0) < 30000) return;
  nvWarned[kind] = now;
  if (typeof bannerToast === 'function')
    bannerToast(
      'Ungültige Daten ignoriert',
      'Ein Gerät am Tisch hat einen unlesbaren ' + kind + ' gesendet. Es gilt weiter der letzte gültige Stand.'
    );
}

/* ---------- Gemeinsamer Kampf: Dreiwege-Zusammenführung bei gleichzeitigen Änderungen ---------- */
const J = (x) => JSON.stringify(x);
/* Feldweise Zusammenführung einer Entität: geänderte Felder beider Seiten bleiben erhalten; Listen aus Text (z. B. Zustände) werden als Menge zusammengeführt */
function mergeFields(base, ours, theirs) {
  const out = Object.assign({}, theirs);
  for (const k of new Set(Object.keys(ours).concat(Object.keys(base || {})))) {
    const b = (base || {})[k],
      o = ours[k],
      t = theirs[k];
    if (J(o) === J(b)) continue;
    if (
      Array.isArray(o) &&
      Array.isArray(t) &&
      Array.isArray(b || []) &&
      o.concat(t).every((x) => typeof x === 'string')
    ) {
      const bs = new Set(b || []);
      const add = o.filter((x) => !bs.has(x));
      const del = new Set((b || []).filter((x) => !o.includes(x)));
      out[k] = [...new Set(t.concat(add))].filter((x) => !del.has(x));
      continue;
    }
    if (o === undefined) delete out[k];
    else out[k] = o;
  }
  return out;
}
function mergeById(base, ours, theirs) {
  const b = new Map((base || []).map((x) => [x.id, x])),
    o = new Map((ours || []).map((x) => [x.id, x]));
  const out = new Map((theirs || []).map((x) => [x.id, x]));
  for (const [id, x] of o) {
    const bx = b.get(id);
    const tx = out.get(id);
    if (!bx) {
      if (!tx) out.set(id, x);
      else out.set(id, mergeFields({}, x, tx));
      continue;
    }
    if (J(bx) === J(x)) continue;
    if (!tx) continue; /* von der anderen Seite gelöscht – Löschung bleibt */
    out.set(id, mergeFields(bx, x, tx));
  }
  for (const id of b.keys()) if (!o.has(id)) out.delete(id);
  return [...out.values()];
}
function mergeCombat(base, ours, theirs) {
  if (!theirs || !base) return ours;
  /* Die andere Seite hat inzwischen einen neuen Kampf begonnen oder ihn beendet: unsere Änderung gehörte zum alten Kampf und entfällt */
  if (ours.id !== theirs.id || theirs.active === false) return theirs;
  // Eine Basis aus einem früheren Kampf ist niemals eine gemeinsame Historie.
  if (base.id !== ours.id || base.active === false) return hpTxProject(theirs, ours.hpOps);
  const m = Object.assign({}, theirs);
  for (const k of Object.keys(ours)) {
    if (
      [
        'hpOps',
        'hpProtocol',
        'hpLifecycle',
        'hpClosed',
        'hpDeathKeys',
        'hpTransferTurns',
        'hpInvalidTransfers',
        'hpLegacyAbsent',
        'hpSegments',
        'hpManifest'
      ].includes(k)
    )
      continue;
    if (k === 'rev' || k === 'w' || k === 't') continue; /* Verwaltungsfelder setzt saveCombat neu */
    if (['npcs', 'effects', 'rem'].includes(k)) m[k] = mergeById(base[k], ours[k], theirs[k]);
    else if (['hits', 'reqs', 'saveRes'].includes(k)) {
      const seen = new Set();
      m[k] = (theirs[k] || [])
        .concat(ours[k] || [])
        .filter((x) => {
          const key = (x.id || '') + '|' + (x.uid || x.to || '') + '|' + x.t;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort((a, b) => a.t - b.t)
        .slice(-30);
    } else if (k === 'log') {
      const seen = new Set();
      m.log = (theirs.log || [])
        .concat(ours.log || [])
        .filter((x) => {
          const key = x.t + x.x;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort((a, b) => a.t - b.t)
        .slice(-25);
    } else if (JSON.stringify(base[k]) !== JSON.stringify(ours[k])) m[k] = ours[k];
  }
  const merged = hpTxProject(m, base.hpOps, ours.hpOps, theirs.hpOps);
  // A concurrent reminder creation must not outlive a known removed or
  // retargeted effect. Keep unrelated and unlinked historical reminders.
  if (merged.rem?.length) {
    const known = new Set([base, ours, theirs].flatMap((c) => (c.effects || []).map((e) => e.id)));
    const live = new Map((merged.effects || []).map((e) => [e.id, e]));
    merged.rem = merged.rem.filter((r) => {
      if (!known.has(r.eff)) return true;
      const e = live.get(r.eff);
      return !!e && (!r.tgt || e.tgt === r.tgt);
    });
  }
  return merged;
}

/* ---------- Kampfrausch (ein gemeinsamer Weg für Knopf und Zugleiste) ---------- */
function rageStart(ch, c) {
  const P = ch.play;
  P.raging = true;
  P.rageKeep = true;
  P.rageLeft = 100;
  let n =
    'Resistenz gegen Wucht-, Stich- und Hiebschaden · +' +
    c.rageDmg +
    ' Schaden mit Stärke · Vorteil auf STÄ-Würfe · keine Zauber';
  if (P.conc) {
    n += ' · Konzentration auf ' + P.conc.name + ' endet';
    endConc(P);
  }
  pushLog({
    label: 'Kampfrausch!',
    total: '⚔',
    detail:
      n +
      ' · hält bis zum Ende deines nächsten Zuges, verlängert sich durch Angriffe, erzwungene Rettungswürfe oder eine Bonusaktion',
    share: true
  });
}

/* ---------- Tiergestalt (Druide, SRD 5.2.1) ---------- */
const WS_FORMS = [
  ['wolf', 2],
  ['boar', 2],
  ['giant-rat', 2],
  ['black-bear', 4],
  ['crocodile', 4],
  ['brown-bear', 8],
  ['dire-wolf', 8],
  ['giant-spider', 8],
  ['lion', 8],
  ['giant-eagle', 8]
];
/* Werte der Tierformen aus dem SRD 5.2.1 (R-15, Grossaudit; vorher 2014er-Stand). In Tiergestalt gelten STÄ/GES/KON der Form.
   prof: Fertigkeiten der Form (1 = Übung, 2 = Expertise) mit WEI der Form – der höhere Wert von dir und der Form zählt.
   Rettungswürfe der Form stehen in MOB_SAVES. Der Riesenadler ist im SRD kein Tier; er bleibt auf Entscheid des PO (24.12.). */
const WS_STATS = {
  wolf: { str: 14, dex: 15, con: 12, wis: 12, prof: { prc: 2, ste: 1 }, senses: 'Dunkelsicht 18 m, Rudeltaktik' },
  boar: {
    str: 13,
    dex: 11,
    con: 14,
    wis: 9,
    prof: {},
    senses: 'Blutige Wut (Vorteil auf Angriffe, solange du höchstens die Hälfte deiner TP hast)'
  },
  'giant-rat': {
    str: 7,
    dex: 16,
    con: 11,
    wis: 10,
    prof: { prc: 1 },
    senses: 'Dunkelsicht 18 m, Rudeltaktik, Klettern 9 m'
  },
  'black-bear': {
    str: 15,
    dex: 12,
    con: 14,
    wis: 12,
    prof: { prc: 2 },
    senses: 'Dunkelsicht 18 m, Klettern und Schwimmen 9 m'
  },
  crocodile: { str: 15, dex: 10, con: 13, wis: 10, prof: { ste: 1 }, senses: 'Atem anhalten 1 Stunde, Schwimmen 9 m' },
  'brown-bear': { str: 17, dex: 12, con: 15, wis: 13, prof: { prc: 1 }, senses: 'Dunkelsicht 18 m, Klettern 9 m' },
  'dire-wolf': {
    str: 17,
    dex: 15,
    con: 15,
    wis: 12,
    prof: { prc: 2, ste: 1 },
    senses: 'Dunkelsicht 18 m, Rudeltaktik'
  },
  'giant-spider': {
    str: 14,
    dex: 16,
    con: 12,
    wis: 11,
    prof: { prc: 2, ste: 2 },
    senses: 'Dunkelsicht 18 m, Spinnenklettern, Netzläufer'
  },
  lion: {
    str: 17,
    dex: 15,
    con: 11,
    wis: 12,
    prof: { prc: 1, ste: 1 },
    senses: 'Dunkelsicht 18 m, Rudeltaktik, Weitsprung bis 7,5 m mit 3 m Anlauf'
  },
  'giant-eagle': { str: 16, dex: 17, con: 13, wis: 14, prof: { prc: 2 }, senses: 'Fliegen 24 m' }
};
const crNum = (cr) => {
  const s = String(cr);
  return s.includes('/') ? +s.split('/')[0] / +s.split('/')[1] : +s;
};
function wsAllowed(c) {
  const L = c.lv('dru');
  const maxCr = L >= 8 ? 1 : L >= 4 ? 0.5 : 0.25;
  return WS_FORMS.filter(
    ([id, minL]) =>
      BESTIARY[id] && L >= minL && crNum(BESTIARY[id][1]) <= maxCr && (L >= 8 || !/Fliegen/.test(BESTIARY[id][5]))
  );
}
function wsDuration(c) {
  return Math.floor(c.lv('dru') / 2) * 600;
}
function wsTick(ch, rounds) {
  const P = ch.play;
  if (!P.ws || !Number.isSafeInteger(P.wsLeft) || P.wsLeft < 0 || !Number.isSafeInteger(rounds) || rounds < 0)
    return false;
  P.wsLeft = Math.max(0, P.wsLeft - rounds);
  if (P.wsLeft === 0) {
    wsEnd(ch, 'Dauer abgelaufen');
    return true;
  }
  return false;
}
function wsPrompt(ch, c) {
  if (
    !ch ||
    cur() !== ch ||
    S.chars[ch.id] !== ch ||
    c.lv('dru') < 2 ||
    outgoingResolutionOpen() ||
    specialSpellLive() ||
    attackBusy(ch)
  )
    return false;
  const r = c.res.find((x) => x.k === 'ws'),
    used = r ? validResUsed(ch.play, 'ws', r.max) : null;
  if (used === null || used >= r.max) {
    bannerToast('Tiergestalt', 'Keine gültige Nutzung verfügbar.');
    return false;
  }
  if ((canAct(ch) && !ruleGate(ch, canAct(ch), null, true)) || !offTurnGate('Tiergestalt')) return false;
  const o = (S.wsPend = { ...resolutionRef(ch) });
  const list = wsAllowed(c);
  orbPrompt(
    '<div class="pr resolution-card ws-card"><b>Tiergestalt wählen</b><p>Bonusaktion · ' +
      (r.max - used) +
      ' Nutzungen verfügbar · bis HG ' +
      (c.lv('dru') >= 8 ? '1' : c.lv('dru') >= 4 ? '1/2' : '1/4') +
      (c.lv('dru') >= 8 ? '' : ', ohne Flugbewegung') +
      '. ' +
      c.lv('dru') +
      ' temporäre TP, ' +
      Math.floor(c.lv('dru') / 2) +
      ' Std. Wähle nur eine bekannte Form; SL bestätigt bei Bedarf.</p><div class="chips">' +
      list
        .map(([id]) => {
          const M = BESTIARY[id];
          return (
            '<button class="btn sm" data-act="wsGo" data-arg="' +
            esc(id) +
            '">' +
            esc(M[0]) +
            ' <small>HG ' +
            M[1] +
            ' · RK ' +
            M[2] +
            ' · ' +
            esc(M[5]) +
            '</small></button>'
          );
        })
        .join('') +
      '<button class="btn sm ghost" data-act="wsGo" data-arg="custom">Andere Form (nur temporäre TP, SL)</button><button class="btn sm ghost" data-act="wsGo" data-arg="x">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'wsGo');
  return true;
}
XA.wsGo = (t, a, p, ch) => {
  const o = S.wsPend;
  if (!o || !resolutionButtonOK(t, o, 'wsGo') || !resolutionLive('wsPend', 'wsGo') || !pendingOwnerOK(o, 'Tiergestalt'))
    return false;
  if (a === 'x') {
    resolutionDiscard('wsPend', 'wsGo');
    return false;
  }
  ch = S.chars[o.cid];
  const c = derive(ch, S.hb),
    P = ch.play,
    r = c.res.find((x) => x.k === 'ws'),
    used = r ? validResUsed(P, 'ws', r.max) : null;
  if (c.lv('dru') < 2 || used === null || used >= r.max || P.dead) return false;
  if (a !== 'custom' && !wsAllowed(c).some(([id]) => id === a)) {
    bannerToast('Tiergestalt', 'Diese Form ist auf deiner Stufe nicht erlaubt.');
    return false;
  }
  if (!tSpend(ch, 'b', 'Tiergestalt')) return false;
  /* PO 3.12.: statt Rückfrage ein Hinweis – die SL prüft eigene Formen ohnehin am Tisch */
  if (a === 'custom')
    bannerToast(
      'Eigene Tierform',
      'Die SL prüft, ob die Form auf deiner Stufe erlaubt ist. Werte der Form von Hand anwenden.'
    );
  resolutionDiscard('wsPend', 'wsGo');
  P.res.ws = used + 1;
  P.ws = a;
  P.wsLeft = wsDuration(c);
  P.temp = Math.max(P.temp || 0, c.lv('dru'));
  pushLog({
    cid: ch.id,
    label: 'Tiergestalt',
    total: '✦',
    detail:
      (BESTIARY[a] ? BESTIARY[a][0] : 'eigene Form') +
      ' · ' +
      c.lv('dru') +
      ' temporäre TP · Dauer ' +
      Math.floor(c.lv('dru') / 2) +
      ' Std.',
    share: true
  });
  commitChar(ch);
  return true;
};
function wsRecoverOptions(c) {
  const P = c.char.play,
    r = c.res.find((x) => x.k === 'ws');
  if (c.lv('dru') < 5 || !r || validResUsed(P, 'ws', r.max) !== r.max || onceUsed(c.char, 'wsrecover')) return [];
  const out = [];
  for (let g = 1; g <= 9; g++) {
    const max = c.spell.slots[g - 1] || 0,
      u = Number(P.slots[g] ?? 0);
    if (Number.isSafeInteger(u) && u >= 0 && u < max) out.push({ id: String(g), n: 'Zauberplatz Grad ' + g });
  }
  const pa = c.spell.pact,
    pu = Number(P.pact ?? 0);
  if (pa && Number.isSafeInteger(pu) && pu >= 0 && pu < pa.n) out.push({ id: 'pact', n: 'Paktplatz Grad ' + pa.lvl });
  return out;
}
function wsRecoverAsk(ch, c) {
  if (!offTurnGate('Wildes Wiederaufleben') || outgoingResolutionOpen() || attackBusy(ch)) return false;
  const list = wsRecoverOptions(c);
  if (!list.length) return false;
  const o = (S.wsRecoverPend = { ...resolutionRef(ch) });
  orbPrompt(
    '<div class="pr resolution-card ws-card"><b>Wildes Wiederaufleben</b><p>Eine freie Tiergestalt zurückerhalten. Wähle einen verfügbaren Zauberplatz, der dafür verbraucht wird. Keine Zauberwirkung.</p><div class="chips">' +
      list
        .map((x) => '<button class="btn" data-act="wsRecoverGo" data-arg="' + x.id + '">' + esc(x.n) + '</button>')
        .join('') +
      '<button class="btn ghost" data-act="wsRecoverGo" data-arg="x">Abbrechen</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'wsRecoverGo');
  return true;
}
XA.wsRecoverGo = (t, a, p, ch) => {
  const o = S.wsRecoverPend;
  if (
    !o ||
    !resolutionButtonOK(t, o, 'wsRecoverGo') ||
    !resolutionLive('wsRecoverPend', 'wsRecoverGo') ||
    !pendingOwnerOK(o, 'Wildes Wiederaufleben')
  )
    return false;
  if (a === 'x') {
    resolutionDiscard('wsRecoverPend', 'wsRecoverGo');
    return false;
  }
  ch = S.chars[o.cid];
  const c = derive(ch, S.hb),
    P = ch.play;
  if (
    P.dead ||
    (canAct(ch) && !ruleGate(ch, canAct(ch), null, true)) ||
    !offTurnGate('Wildes Wiederaufleben') ||
    !wsRecoverOptions(c).some((x) => x.id === a)
  )
    return false;
  if (a === 'pact') P.pact = Number(P.pact ?? 0) + 1;
  else P.slots[a] = Number(P.slots[a] ?? 0) + 1;
  P.res.ws--;
  onceMark(ch, 'wsrecover');
  resolutionDiscard('wsRecoverPend', 'wsRecoverGo');
  pushLog({
    cid: ch.id,
    label: 'Wildes Wiederaufleben',
    total: '✦',
    detail:
      '1 Tiergestalt wiederhergestellt; ' + (a === 'pact' ? 'Paktplatz' : 'Zauberplatz Grad ' + a) + ' verbraucht.'
  });
  commitChar(ch);
  return true;
};
function wsConvertOK(c) {
  const P = c.char.play,
    r = c.res.find((x) => x.k === 'ws'),
    wr = c.res.find((x) => x.k === 'wr'),
    u = r ? validResUsed(P, 'ws', r.max) : null,
    w = wr ? validResUsed(P, 'wr', wr.max) : null,
    s = Number(P.slots[1] ?? 0);
  return (
    c.lv('dru') >= 5 &&
    u !== null &&
    u < r.max &&
    w === 0 &&
    Number.isSafeInteger(s) &&
    s > 0 &&
    s <= (c.spell.slots[0] || 0)
  );
}
function wsConvert(ch, c) {
  if (!wsConvertOK(c) || !offTurnGate('Wildes Wiederaufleben') || attackBusy(ch)) return false;
  if (!window.confirm('Eine Tiergestalt verbrauchen, um einen verbrauchten Grad-1-Zauberplatz wiederherzustellen?'))
    return false;
  const P = ch.play;
  P.res.ws = Number(P.res.ws ?? 0) + 1;
  P.res.wr = 1;
  P.slots[1]--;
  pushLog({
    cid: ch.id,
    label: 'Wildes Wiederaufleben',
    total: '✦',
    detail: 'Grad-1-Zauberplatz wiederhergestellt; 1 Tiergestalt verbraucht (1/LR).'
  });
  commitChar(ch);
  return true;
}
function wsEnd(ch, why) {
  const P = ch.play;
  if (!P.ws) return false;
  P.ws = null;
  delete P.wsLeft;
  pushLog({ cid: ch.id, label: 'Tiergestalt endet', total: '✦', detail: why || '', share: true });
  return true;
}

/* ---------- Zauberangriff ohne Zauberplatz (z. B. geworfene Flamme) ---------- */
function tSpellAtk(ch, s, expr, atk) {
  spellAttack(ch, s, 1, String(expr || '1W8').replace('−', '-'), '', '', atk, { kind: 'attack:spell:ranged' });
}

/* ---------- Kurze Rast mit Trefferwürfeln (getrennt nach Würfelart) ---------- */
function hdPools(c, P) {
  const count = (v) => (Number.isSafeInteger(Number(v)) ? Math.max(0, Number(v)) : 0);
  const by = P.hdBy || {};
  const total = count(P.hdUsed);
  let assigned = Object.values(by).reduce((a, b) => a + count(b), 0);
  const pools = c.hdPool.map((x) => ({ d: x.d, n: x.n, used: Math.min(x.n, count(by[x.d])) }));
  /* ältere Spielstände kennen nur die Summe: Rest auf die Pools verteilen */
  let rest = Math.max(0, total - assigned);
  for (const p of pools) {
    const add = Math.min(rest, p.n - p.used);
    p.used += add;
    rest -= add;
  }
  return pools;
}
function hdSync(c, P, pools) {
  P.hdBy = {};
  pools.forEach((p) => {
    P.hdBy[p.d] = (P.hdBy[p.d] || 0) + p.used;
  });
  P.hdUsed = pools.reduce((a, p) => a + p.used, 0);
}
function spendHdDie(ch, d) {
  if (!ch || S.chars[ch.id] !== ch || ch.play.dead) return false;
  const c = derive(ch, S.hb);
  const P = ch.play;
  const pools = hdPools(c, P);
  const p = pools.find((x) => x.d === +d && x.used < x.n);
  if (!p) return false;
  if (P.hp == null) P.hp = c.hpMax;
  if (P.hp <= 0) {
    pushLog({
      label: 'Trefferwürfel',
      total: '✗',
      detail: 'Bei 0 TP kannst du keine Trefferwürfel ausgeben – erst stabilisieren und heilen.'
    });
    return false;
  }
  const r = rollExpr('1W' + p.d);
  if (r.invalid) return false;
  const g = Math.max(0, r.total + c.mod.con);
  p.used++;
  hdSync(c, P, pools);
  const old = P.hp;
  P.hp = Math.min(c.hpMax, P.hp + g);
  pushLog({
    cid: ch.id,
    label: 'Trefferwürfel W' + p.d,
    total: P.hp - old,
    detail: r.detail + ' ' + sgn(c.mod.con) + ' KON · TP ' + P.hp + '/' + c.hpMax,
    sides: p.d,
    nat: r.total
  });
  return true;
}
/* Arkane Erholung (Magier) und Natürliche Erholung (Druide, Zirkel des Landes), SRD 5.2.1: nach einer kurzen Rast verbrauchte
   Zauberplätze zurück, zusammen höchstens die halbe Klassenstufe (aufgerundet), keiner ab Grad 6; einmal je langer Rast. */
const SLOT_REST = { ar: 'wiz', nr: 'dru' };
function srSlotRes(c) {
  const P = c.char.play;
  const used = (g) => {
    const n = Number((P.slots || {})[g] ?? 0);
    return Number.isSafeInteger(n) ? Math.max(0, Math.min(n, c.spell.slots[g - 1] || 0)) : 0;
  };
  const grades = [1, 2, 3, 4, 5].map((g) => ({ g, used: used(g) })).filter((x) => x.used > 0);
  if (!grades.length) return [];
  return c.res
    .filter((r) => Object.prototype.hasOwnProperty.call(SLOT_REST, r.k) && validResUsed(P, r.k, r.max) === 0)
    .map((r) => ({ k: r.k, n: r.n, max: Math.ceil(c.lv(SLOT_REST[r.k]) / 2), grades }))
    .filter((r) => r.max > 0 && grades.some((x) => x.g <= r.max));
}
/* Gewählte Plätze (S.sr.slot: «ar:1» → Anzahl) auf das Erlaubte begrenzt */
function srSlotPick(list, slot) {
  const left = {};
  return list.map((r) => {
    let sum = 0;
    const pick = {};
    for (const x of r.grades) {
      left[x.g] = left[x.g] ?? x.used;
      const v = Number((slot || {})[r.k + ':' + x.g]);
      const n = Math.min(Number.isSafeInteger(v) ? Math.max(0, v) : 0, left[x.g], Math.floor((r.max - sum) / x.g));
      pick[x.g] = n;
      left[x.g] -= n;
      sum += n * x.g;
    }
    return { ...r, pick, sum, left: { ...left } };
  });
}
function srSlotHtml(c) {
  return srSlotPick(srSlotRes(c), S.sr.slot)
    .map(
      (r) =>
        '<h3>' +
        esc(r.n.replace(/ \(.*/, '')) +
        '</h3><p class="hint">Einmal je langer Rast: Hol Zauberplätze zurück, zusammen höchstens Grad ' +
        r.max +
        '. Gewählt: ' +
        r.sum +
        ' von ' +
        r.max +
        '.</p>' +
        r.grades
          .filter((x) => x.g <= r.max)
          .map(
            (x) =>
              '<div class="srrow"><span>Zauberplatz Grad ' +
              x.g +
              ' <small>' +
              x.used +
              ' verbraucht</small></span><div class="stepper"><button data-act="srSlot" data-arg="' +
              r.k +
              ':' +
              x.g +
              '" data-d="-1" aria-label="weniger Grad ' +
              x.g +
              '"' +
              (r.pick[x.g] <= 0 ? ' disabled' : '') +
              '>−</button><b>' +
              r.pick[x.g] +
              '</b><button data-act="srSlot" data-arg="' +
              r.k +
              ':' +
              x.g +
              '" data-d="1" aria-label="mehr Grad ' +
              x.g +
              '"' +
              (r.left[x.g] <= 0 || r.sum + x.g > r.max ? ' disabled' : '') +
              '>+</button></div></div>'
          )
          .join('')
    )
    .join('');
}
/* Kurze Rast als Transaktion: Würfel wählen → „Rast abschliessen“ würfelt und verbucht alles auf einmal. Abbrechen ändert nichts. */
let srSeq = 0;
function srMatches(t, ch) {
  const r = S.sr;
  return !!(
    r &&
    S.modal === 'srest' &&
    ch &&
    S.chars[ch.id] === ch &&
    cur() === ch &&
    r.id === ch.id &&
    r.owner === ch &&
    r.room === S.camp &&
    (!t?.dataset?.srToken || t.dataset.srToken === r.token)
  );
}
function shortRestOpen(ch, keep = false) {
  if (!restGate(ch, 'short') || cur() !== ch) return false;
  const c = derive(ch, S.hb);
  const P = ch.play;
  const pools = hdPools(c, P);
  if (!keep || !srMatches(null, ch))
    S.sr = { id: ch.id, owner: ch, room: S.camp, token: String(++srSeq), want: {}, slot: {} };
  const w = S.sr.want;
  const avg = pools.reduce((a, p) => a + (w[p.d] || 0) * Math.max(0, p.d / 2 + 0.5 + c.mod.con), 0);
  const hpNow = P.hp == null ? c.hpMax : P.hp;
  const m = $('#modal');
  S.modal = 'srest';
  m.innerHTML =
    '<div class="dlg" role="dialog" aria-modal="true" aria-label="Kurze Rast"><div class="dph"><b>Kurze Rast (1 Stunde)</b><button class="x" data-act="srCancel" aria-label="Abbrechen">×</button></div><p>TP ' +
    hpNow +
    ' / ' +
    c.hpMax +
    '. Wähle deine Trefferwürfel; jeder heilt sein Ergebnis ' +
    sgn(c.mod.con) +
    ' (KON).</p>' +
    pools
      .map((p) => {
        const n = w[p.d] || 0;
        const left = p.n - p.used;
        return (
          '<div class="srrow"><span>W' +
          p.d +
          ' <small>' +
          left +
          ' von ' +
          p.n +
          ' übrig</small></span><div class="stepper"><button data-act="srHd" data-arg="' +
          esc(p.d) +
          '" data-d="-1" aria-label="weniger"' +
          (n <= 0 ? ' disabled' : '') +
          '>−</button><b>' +
          n +
          '</b><button data-act="srHd" data-arg="' +
          esc(p.d) +
          '" data-d="1" aria-label="mehr"' +
          (n >= left ? ' disabled' : '') +
          '>+</button></div></div>'
        );
      })
      .join('') +
    srSlotHtml(c) +
    '<p class="hint">' +
    /* Nutzertest 15.12.: bei vollen TP keine Heilung versprechen */
    (hpNow >= c.hpMax
      ? '<b class="badc">Du hast volle TP – Trefferwürfel heilen jetzt nichts und wären verschwendet.</b>'
      : avg
        ? 'Erwartete Heilung ≈ ' + Math.min(Math.round(avg), Math.max(0, c.hpMax - hpNow)) + ' TP.'
        : 'Ohne Trefferwürfel erhältst du nur die Kurzrast-Ressourcen zurück.') +
    ' Gewürfelt und verbucht wird erst beim Abschliessen.</p>' +
    '<div class="chips end"><button class="btn ghost" data-act="srCancel">Rast abbrechen</button><button class="btn" data-act="srDone">Rast abschliessen</button></div></div>';
  m.querySelectorAll('[data-act^=sr]').forEach((b) => (b.dataset.srToken = S.sr.token));
  m.hidden = false;
  return true;
}
XA.srHd = (t, a, p, ch) => {
  if (!srMatches(t, ch) || !restGate(ch, 'short')) return;
  const d = Number(t?.dataset?.d);
  if (![1, -1].includes(d)) return;
  const c = derive(ch, S.hb);
  const pool = hdPools(c, ch.play).find((x) => x.d === +a);
  if (!pool) return;
  const w = S.sr.want;
  w[a] = Math.max(0, Math.min(pool.n - pool.used, (w[a] || 0) + d));
  shortRestOpen(ch, true);
};
XA.srSlot = (t, a, p, ch) => {
  if (!srMatches(t, ch) || !restGate(ch, 'short')) return;
  const d = Number(t?.dataset?.d);
  if (![1, -1].includes(d)) return;
  const list = srSlotRes(derive(ch, S.hb));
  const slot = {};
  srSlotPick(list, S.sr.slot).forEach((r) => Object.entries(r.pick).forEach(([g, n]) => (slot[r.k + ':' + g] = n)));
  if (!Object.prototype.hasOwnProperty.call(slot, a)) return;
  slot[a] = Math.max(0, slot[a] + d);
  S.sr.slot = slot;
  shortRestOpen(ch, true);
};
XA.srCancel = (t, a, p, ch) => {
  if (!srMatches(t, ch)) return;
  if (typeof srestMark === 'function') srestMark('');
  S.sr = null;
  S.modal = null;
  $('#modal').hidden = true;
};
XA.srDone = (t, a, p, ch) => {
  if (!srMatches(t, ch)) return;
  if (typeof srestMark === 'function') srestMark('');
  const want = S.sr.want,
    slot = S.sr.slot;
  S.sr = null;
  S.modal = null;
  $('#modal').hidden = true;
  if (!restGate(ch, 'short')) return;
  const c = derive(ch, S.hb);
  const P = ch.play;
  if (P.raging) rageEnd(P, 'kurze Rast (1 Stunde)'); /* Nutzertest 15.12.: Kampfrausch dauert höchstens 10 Minuten */
  /* NT-14 (Nutzertest 24.12.): Wirkungen bis 10 Minuten (Segnen, Schild …) überdauern die Stunde Rast nicht */
  for (const k of Object.keys(P.fxDur || {}))
    if ((FX_DUR[k] || P.fxDur[k]) <= 100) {
      if (P.conc && P.fxSrc && P.fxSrc[k] === P.conc.id) endConc(P);
      fxSet(P, k, false);
    }
  /* NT-34: auch Konzentration ohne eigene Wirkung auf dem Bogen (Person festhalten auf einen Gegner) */
  const cr = P.conc && getSpell(P.conc.id) && durRounds(getSpell(P.conc.id).dur);
  if (cr && cr <= 100) endConc(P);
  if (P.hp == null) P.hp = c.hpMax;
  const pools = hdPools(c, P);
  const det = [];
  let heal = 0;
  if (P.hp > 0)
    for (const pl of pools) {
      const v = Number(want[pl.d]);
      const n = Math.min(Number.isSafeInteger(v) ? Math.max(0, v) : 0, pl.n - pl.used);
      for (let i = 0; i < n; i++) {
        const r = rollExpr('1W' + pl.d);
        const g = Math.max(0, r.total + c.mod.con);
        heal += g;
        det.push('W' + pl.d + '[' + r.total + ']');
        pl.used++;
      }
    }
  const xtra = [];
  if (det.length) {
    if (ch.species === 'hxleaf') {
      const r = rollExpr('1W8');
      heal += c.pb + r.total;
      xtra.push('Lichternte +' + c.pb + ' ÜB + ' + r.detail);
    }
    if (c.lv('hxform') >= 15) {
      const k = Math.max(1, c.mod.con);
      heal += k;
      xtra.push('Gedächtnis des Fleisches +' + k);
    }
  }
  hdSync(c, P, pools);
  const old = P.hp;
  P.hp = Math.min(c.hpMax, P.hp + heal);
  if (det.length)
    pushLog({
      cid: ch.id,
      label: 'Trefferwürfel',
      total: P.hp - old,
      detail:
        det.join(' ') +
        ' ' +
        sgn(c.mod.con) +
        ' KON je Würfel' +
        (xtra.length ? ' · ' + xtra.join(' · ') : '') +
        ' · TP ' +
        P.hp +
        '/' +
        c.hpMax,
      share: true
    });
  for (const r of srSlotPick(srSlotRes(c), slot)) {
    if (!r.sum) continue;
    const back = [];
    for (const [g, n] of Object.entries(r.pick)) {
      if (!n) continue;
      P.slots[g] = Number(P.slots[g]) - n;
      back.push(n + '× Grad ' + g);
    }
    P.res[r.k] = 1;
    pushLog({
      cid: ch.id,
      label: r.n.replace(/ \(.*/, ''),
      total: '✓',
      detail: 'Zauberplätze zurück: ' + back.join(', ') + '. Wieder nach einer langen Rast.',
      share: true
    });
  }
  doRest(ch, 'short', false, true);
};
const RULE_REST = { id: '', t: 0 };
function restGate(ch, kind) {
  if (!ch || S.chars[ch.id] !== ch || ch.play.dead || !['short', 'long'].includes(kind)) return false;
  if (rule('restcombat') && inFight(ch)) {
    /* F4 (Probelauf 7.12.): auch hier ein Ausweg, falls die SL «Kampf beenden» vergessen hat */
    const msg = 'Der Kampf läuft noch. Beende ihn zuerst, oder die SL erlaubt die Rast trotzdem.';
    /* Rastdialog prüft beim Öffnen und beim Bestätigen: ein «Trotzdem» gilt 2 Minuten für diesen Helden */
    const ok = RULE_REST.id === ch.id && Date.now() - RULE_REST.t < 120000;
    if (!ok && !strictPass(ch, 'Keine Rast im Kampf', msg)) {
      bannerToast('Keine Rast im Kampf', msg);
      return false;
    }
    RULE_REST.id = ch.id;
    RULE_REST.t = Date.now();
  }
  if (kind === 'long' && rule('restzero') && ch.play.hp != null && +ch.play.hp <= 0 && !ch.play.dead) {
    bannerToast(
      'Lange Rast nicht möglich',
      'Bei 0 TP erhältst du keine Vorteile einer langen Rast. Stabilisiere und heile dich zuerst (z. B. Heilkunde-Probe, Heilzauber).'
    );
    return false;
  }
  return true;
}

/* ---------- Waffenmeisterschaften (SRD 5.2.1) ---------- */
function mastEff(ch, name, tgt) {
  if (!onlineFight() || !tgt || typeof effSave !== 'function') return false;
  const c = S.combat;
  /* R4-14: dieselbe Meisterschaft vom selben Helden auf dasselbe Ziel stapelt nicht. Sie gilt bis zum Beginn
     des eigenen nächsten Zugs, ein bestehender Eintrag endet also gleich – kein zweiter Eintrag. */
  if ((c.effects || []).some((e) => e.name === name && e.src === 'p:' + UID && e.tgt === tgt && e.left > 0))
    return true;
  effSave({
    effects: (c.effects || []).concat([
      { id: effUid(), name, src: 'p:' + UID, tgt, left: 1, at: 'start', t: Date.now() }
    ]),
    log: clog(c, ch.name + ': ' + name + ' auf ' + partName(tgt))
  });
  return true;
}
function masteryHit(ch, c, a, d) {
  const m = a.mastery;
  if (!m || !MASTERY[m] || a.ws) return {};
  const P = ch.play;
  const abm = a.tsMod ?? c.mod[a.ab] ?? 0;
  const dc = 8 + abm + c.pb;
  const tg = d.tgt;
  /* NT-66 (PO 24.12.: Rettungswürfe von Gegnern macht die SL): Umwerfen fragte noch den Spieler */
  const topN = m === 'topple' && S.meta?.dm && !isDM() && typeof tgtNpc === 'function' ? tgtNpc(tg) : null;
  if (topN && !topN.ally)
    return {
      note: 'Umwerfen: KON-Rettungswurf SG ' + dc + ' würfelt die SL',
      toSl: () => condToSl({ label: 'Umwerfen', cid: ch.id, ab: 'KON', dc, conds: ['prone'] }, [tg])
    };
  if (m === 'topple')
    return {
      note: 'Umwerfen: KON-Rettungswurf SG ' + dc + ', sonst liegt das Ziel',
      prompt: tg
        ? '<div class="pr"><b>Umwerfen (SG ' +
          dc +
          ')</b><p>Misslingt dem Ziel der KON-Rettungswurf? ' +
          slTag() +
          '</p><div class="chips end"><button class="btn ghost" data-act="mastNo">Geschafft</button><button class="btn" data-act="mastProne" data-arg="' +
          esc(tg) +
          '">Misslungen – Ziel liegt</button></div></div>'
        : ''
    };
  if (m === 'push')
    return { note: 'Stoss: Ziel (gross oder kleiner) bis 3 m wegstossen – Position und Grösse prüft die Spielleitung' };
  if (m === 'sap')
    return {
      note:
        'Schwächen: Ziel hat Nachteil auf seinen nächsten Angriff vor deinem nächsten Zug' +
        (mastEff(ch, 'Geschwächt (Nachteil auf nächsten Angriff)', tg) ? ' (als Effekt eingetragen)' : '')
    };
  if (m === 'slow')
    return {
      note:
        'Verlangsamen: Bewegung des Ziels −3 m bis zu deinem nächsten Zug' +
        (mastEff(ch, 'Verlangsamt (−3 m Bewegung)', tg) ? ' (als Effekt eingetragen)' : '')
    };
  if (m === 'vex') {
    if (tg) fxSet(P, 'vex', tg);
    return {
      note:
        'Bedrängen: Vorteil auf deinen nächsten Angriff gegen dieses Ziel' +
        (tg ? ' (wird automatisch angewendet)' : '')
    };
  }
  if (m === 'cleave' && a.melee && !d.cleave && !onceUsed(ch, 'cleave')) {
    /* Nutzertest 15.12.: das zweite Ziel ist eine andere Kreatur – am Tisch hier wählen, nicht das erste Ziel noch einmal */
    const other = onlineFight()
      ? order().filter((x) => x.npc && !x.ally && x.key !== tg && !(x.hpMax && +x.hp <= 0))
      : null;
    if (other && !other.length) return {}; /* NT-76: kein zweites Ziel, kein Fenster */
    const btn = (k, l) =>
      '<button class="btn' +
      (k ? ' ghost' : '') +
      '" data-act="cleave" data-arg="' +
      esc(d.i) +
      '"' +
      (k ? ' data-tgt="' + esc(k) + '"' : '') +
      '>' +
      esc(l) +
      '</button>';
    return {
      note: 'Durchspalten möglich',
      prompt:
        '<div class="pr"><b>Durchspalten</b><p>Greife eine zweite Kreatur in 1,5 m vom ersten Ziel an (1× pro Zug, Schaden ohne Attributsmodifikator).</p><div class="chips end"><button class="btn ghost" data-act="mastNo">Nein</button>' +
        (other ? other.map((x) => btn(x.key, x.name)).join('') : btn('', 'Zweites Ziel angreifen')) +
        '</div></div>'
    };
  }
  return {};
}
XA.mastNo = () => orbPrompt('');
XA.mastProne = (t, a) => {
  orbPrompt('');
  const c = S.combat;
  if (!c || !a.startsWith('n:')) return;
  const id = a.slice(2);
  saveCombat(
    Object.assign({}, c, {
      npcs: (c.npcs || []).map((n) =>
        n.id === id ? Object.assign({}, n, { cond: [...new Set((n.cond || []).concat(['prone']))] }) : n
      ),
      t: Date.now(),
      log: clog(c, partName(a) + ' wird umgeworfen')
    })
  );
};
XA.cleave = (t, a, p, ch) => {
  const k = t && t.dataset ? t.dataset.tgt : '';
  if (k) {
    if (!order().some((x) => x.key === k)) return;
    S.tgt = k;
  }
  orbPrompt('');
  onceMark(ch, 'cleave');
  weaponAttack(ch, +a, { cleave: true, bonusPaid: true });
};
function grazeMiss(ch) {
  const d = S.dp;
  if (!d) return;
  const c = derive(ch, S.hb);
  const a = d.a || c.attacks[d.i];
  if (!a || a.mastery !== 'graze' || a.ws) return;
  const v = Math.max(0, a.tsMod ?? c.mod[a.ab] ?? 0);
  if (v)
    pushLog({
      label: a.name + ': Streifen',
      total: v,
      detail:
        'Verfehlt, aber Meisterschaft Streifen: ' +
        v +
        ' ' +
        (a.dtype || '') +
        'schaden (gilt auch bei einer natürlichen 1)',
      share: true
    });
  return v ? { v, tgt: d.tgt || '', label: a.name + ': Streifen', dtype: a.dtype || '' } : null;
}

/* ---------- Treffsicherheit ---------- */
XA.tsGo = (t, a, p, ch) => {
  const o = S.tsPend;
  if (
    !o ||
    !resolutionButtonOK(t, o, 'tsGo') ||
    !resolutionLive('tsPend', 'tsGo') ||
    !pendingOwnerOK(o, 'Treffsicherheit')
  )
    return false;
  if (a === 'x') {
    resolutionDiscard('tsPend', 'tsGo');
    return false;
  }
  ch = S.chars[o.cid];
  const c = derive(ch, S.hb),
    i = Number(a),
    w = o.weapons.find((x) => x.i === i),
    atk = c.attacks[i];
  if (
    !w ||
    !Number.isSafeInteger(i) ||
    !atk ||
    atk.idx !== w.idx ||
    !atk.prof ||
    atk.ws ||
    ch.weapons[w.idx] !== w.ref ||
    (canAct(ch) && !ruleGate(ch, canAct(ch), null, true)) ||
    !offTurnGate('Treffsicherheit')
  )
    return false;
  resolutionDiscard('tsPend', 'tsGo');
  weaponAttack(ch, i, { bonusPaid: true, trueStrike: o });
  return true;
};

/* ---------- Heilung auf ein Ziel anwenden ---------- */
function healPrompt(ch, amount, name, multi, options = {}) {
  if (!ch || S.chars[ch.id] !== ch || !Number.isSafeInteger(amount) || amount <= 0) {
    bannerToast('Keine Heilung', 'Es wurden keine Trefferpunkte wiederhergestellt.');
    return;
  }
  if (outgoingResolutionOpen()) {
    bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
    return;
  }
  S.healPend = {
    ...resolutionRef(ch),
    late: true,
    concRef: options.concRef || null,
    amount,
    name,
    multi,
    prayer: options.prayer === true,
    allowSelf: options.allowSelf !== false,
    done: Array.isArray(options.done) ? options.done.filter((x) => typeof x === 'string').slice(0, 20) : [],
    combatId: S.combat?.active ? S.combat.id : null,
    max: options.pool ? Number.MAX_SAFE_INTEGER : typeof multi === 'number' ? multi : 6,
    pool: options.pool ? amount : null,
    full: !!options.full,
    halfCap: !!options.halfCap,
    toHalf: !!options.toHalf,
    puls: options.puls || 0,
    cures: condKeys(options.cures)
  };
  const h = S.healPend;
  const tg = onlineFight() ? order().filter((x) => x.key !== 'p:' + UID && x.npc) : [];
  const pl = S.camp ? players().filter(([u]) => u !== UID) : [];
  const dm = typeof isDM === 'function' && isDM();
  const tgBtns = (l) =>
    l
      .map(
        (x) =>
          '<button class="btn sm ghost" data-act="healGo" data-arg="' +
          esc(x.key) +
          '">' +
          esc(x.name) +
          (x.hpMax && (x.ally || dm) ? ' (' + esc(x.hp) + '/' + esc(x.hpMax) + ')' : x.ally ? '' : ' (Gegner)') +
          '</button>'
      )
      .join('');
  orbPrompt(
    '<div class="pr resolution-card"><b>' +
      esc(name) +
      ': ' +
      (h.full ? 'vollständige Heilung' : h.toHalf ? 'halbes TP-Maximum' : amount + ' TP Heilung') +
      '</b>' +
      (h.pool !== null
        ? '<p>Verbleibender Pool: <b id="healPoolLeft">' +
          h.pool +
          '</b> TP. <label>TP für nächstes Ziel <input id="healPoolAmount" type="number" min="1" max="' +
          h.pool +
          '" value="' +
          h.pool +
          '" inputmode="numeric"></label></p>'
        : '') +
      (h.prayer
        ? '<p>SL bestätigt für jedes Ziel: während der gesamten 10 Minuten in 9 m Reichweite und seit der letzten langen Rast noch nicht von diesem Gebet betroffen. Zusätzlich die Vorteile einer kurzen Rast auf dem jeweiligen Bogen verwalten.</p>'
        : '') +
      (h.cures.length
        ? '<p>Beendet: ' + esc(condNames(h.cures)) + '. Aktive fremde Effekte durch SL beenden.</p>'
        : '') +
      '<p>Auf wen' +
      (multi ? ' (mehrere möglich)' : '') +
      '? Trefferpunkte steigen höchstens bis ' +
      (h.halfCap ? 'zur Hälfte des Maximums' : 'zum Maximum') +
      '.</p><div class="chips">' +
      (S.healPend.allowSelf
        ? '<button class="btn sm" data-act="healGo" data-arg="me"' +
          (h.prayer && ch.play.res.hb_prayer_received ? ' disabled' : '') +
          '>' +
          (h.prayer && ch.play.res.hb_prayer_received ? 'Auf mich – bereits erhalten' : 'Auf mich') +
          '</button>'
        : '<p>Nur andere Kreaturen. Ohne digitales Ziel: Heilung am Tisch eintragen.</p>') +
      /* F8 (Probelauf 7.12.): Begleiter, dann Mitspieler, Gegner zuletzt; Gegner-TP sind verdecktes Wissen und nur für die SL */
      tgBtns(tg.filter((x) => x.ally)) +
      pl
        .map(
          ([u, p]) =>
            '<button class="btn sm ghost" data-act="healGo" data-arg="u:' +
            u +
            '">' +
            esc(typeof tableCharLabel === 'function' ? tableCharLabel(u, p) : p.char) +
            '</button>'
        )
        .join('') +
      (dm || !tg.some((x) => !x.ally)
        ? tgBtns(tg.filter((x) => !x.ally))
        : '<details class="healfoe"><summary class="btn sm ghost">Gegner heilen …</summary><div class="chips">' +
          tgBtns(tg.filter((x) => !x.ally)) +
          '</div></details>') +
      '<button class="btn sm ghost" data-act="healGo" data-arg="x">' +
      (multi ? 'Fertig' : 'Nur gewürfelt') +
      '</button></div></div>'
  );
  resolutionStamp(S.healPend, 'healGo');
  if (typeof openSave === 'function') openSave('heal', healSnap(S.healPend));
}
/* Wie viele TP fehlen dem Ziel bis zur Hälfte seines Maximums? null, wenn seine TP unbekannt sind */
function halfRoom(ch, a) {
  const x =
    a === 'me'
      ? { hp: ch.play.hp ?? derive(ch, S.hb).hpMax, hpMax: derive(ch, S.hb).hpMax }
      : a.startsWith('u:')
        ? S.table[a.slice(2)]
        : (S.combat?.npcs || []).find((n) => 'n:' + n.id === a);
  return x && Number.isFinite(x.hp) && x.hpMax > 0 ? Math.max(0, Math.floor(x.hpMax / 2) - x.hp) : null;
}
XA.healGo = (t, a, p, ch) => {
  const h = S.healPend;
  if (!h || !resolutionButtonOK(t, h, 'healGo') || !resolutionLive('healPend', 'healGo')) return;
  if (!Number.isSafeInteger(h.amount) || h.amount <= 0) {
    resolutionDiscard('healPend', 'healGo');
    return;
  }
  if (typeof a !== 'string') return;
  const puls = () => h.puls && ch && tHealSelf(ch, derive(ch, S.hb), String(h.puls), 'Gemeinsamer Puls', false);
  if (a === 'x') {
    S.healPend = null;
    if (h.cid) ch = S.chars[h.cid];
    puls(); /* «Nur gewürfelt»: Das Ziel steht am Tisch, geheilt ist es trotzdem */
    return orbPrompt('');
  }
  /* MA68-02: jedes Ziel höchstens einmal, höchstens so viele Ziele wie der Zauber erlaubt; Heilung gehört dem wirkenden Helden */
  if (h.done.includes(a)) return;
  if (h.cid) {
    ch = S.chars[h.cid];
    if (!ch) {
      S.healPend = null;
      orbPrompt('');
      bannerToast('Heilung abgebrochen', 'Der wirkende Held ist nicht mehr vorhanden.');
      return;
    }
  }
  if (!ch) return;
  let amount = h.amount;
  /* Zweiter Herzschlag: genau auf die Hälfte des Maximums */
  if (h.toHalf) {
    const room = halfRoom(ch, a);
    if (!room) {
      bannerToast(
        'Nicht möglich',
        room === 0 ? 'Dieses Ziel hat schon die Hälfte seiner TP.' : 'TP des Ziels unbekannt: am Tisch eintragen.'
      );
      return;
    }
    amount = room;
  }
  if (h.pool !== null) {
    const raw = $('#healPoolAmount')?.value;
    amount = Number(raw);
    if (!raw || !Number.isSafeInteger(amount) || amount <= 0 || amount > h.pool) return;
    /* NT-82: «Bewahrung des Lebens» heilt höchstens bis zur Hälfte des Maximums */
    if (h.halfCap) {
      const room = halfRoom(ch, a) ?? amount;
      if (amount > room) {
        bannerToast(
          room ? 'Höchstens ' + room + ' TP' : 'Schon bei der Hälfte',
          room
            ? 'Mehr geht nur bis zur Hälfte des Maximums. Tippe das Ziel nochmals an.'
            : 'Dieses Ziel bekommt nichts.'
        );
        if (room) $('#healPoolAmount').value = room;
        return;
      }
    }
  }
  if (a === 'me') {
    if (h.allowSelf === false) return;
    const c = derive(ch, S.hb);
    const P = ch.play;
    if (P.dead || (h.prayer && P.res.hb_prayer_received)) return;
    if (
      h.prayer &&
      !confirm(
        'SL: War dieses Ziel während der gesamten Wirkzeit in Reichweite und ist es seit seiner letzten langen Rast noch nicht von diesem Zauber betroffen?'
      )
    )
      return;
    if (P.hp == null) P.hp = c.hpMax;
    const old = P.hp;
    if (h.name === 'Beistand') amount = hpAidUp(ch, amount);
    if (h.full) amount = Math.max(0, c.hpMax - old);
    if (h.pool !== null && amount > c.hpMax - old) return;
    if (amount && !hpChange(ch, 'heal', amount)) return;
    if (h.prayer) {
      P.res.hb_prayer_received = 1;
      commitChar(ch, false);
      pushLog({
        cid: ch.id,
        label: h.name,
        total: '✓',
        detail: 'Vorteile einer kurzen Rast separat anwenden; Gebet für diesen Helden bis zur langen Rast gesperrt.'
      });
    }
    if (h.cures.length) {
      condEnsure(P);
      P.condManual = condKeys(P.condManual).filter((k) => !h.cures.includes(k));
      condRebuild(P);
      commitChar(ch);
    }
    pushLog({
      label: h.name + ' → ' + ch.name,
      total: P.hp - old,
      detail: 'TP jetzt ' + P.hp + '/' + c.hpMax,
      cid: ch.id,
      share: true
    });
  } else if (a.startsWith('n:')) {
    const c = S.combat;
    if (!c?.active || h.camp !== S.camp || h.combatId !== c.id) return;
    const id = a.slice(2);
    const n = (c.npcs || []).find((x) => x.id === id);
    if (!n) return;
    if (n) {
      const max = n.hpMax;
      if (!Number.isSafeInteger(max) || max <= 0 || !Number.isSafeInteger(n.hp) || n.hp < 0 || n.hp > max) {
        bannerToast('TP unbekannt', 'Die Spielleitung trägt die Heilung manuell ein.');
        return;
      }
      if (
        h.prayer &&
        !confirm(
          'SL: Ziel war während der gesamten Wirkzeit in Reichweite und hat seit der letzten langen Rast noch kein Gebet der Heilung erhalten?'
        )
      )
        return;
      if (h.full) amount = Math.max(0, max - n.hp);
      if (h.pool !== null && amount > max - n.hp) return;
      const nh = npcHpDelta(n, amount, 'heal').hp;
      if (
        !hpSaveCombat(
          Object.assign({}, c, {
            npcs: c.npcs.map((x) =>
              x.id === id
                ? Object.assign({}, x, {
                    hp: nh,
                    ...(h.cures.length ? { cond: condKeys(x.cond).filter((k) => !h.cures.includes(k)) } : {})
                  })
                : x
            ),
            t: Date.now(),
            log: clog(c, n.name + ' wird um ' + (nh - n.hp) + ' TP geheilt')
          }),
          [h.full ? { target: id, kind: 'healFull', value: 2 } : { target: id, kind: 'heal', value: amount }]
        )
      )
        return;
    }
  } else if (a.startsWith('u:')) {
    const pl = S.table[a.slice(2)];
    if (!S.camp || h.camp !== S.camp || !pl) return;
    if (
      h.prayer &&
      !confirm(
        'SL: Ziel war während der gesamten Wirkzeit in Reichweite und hat seit der letzten langen Rast noch kein Gebet der Heilung erhalten?'
      )
    )
      return;
    pushLog({
      label: h.name + ' → ' + (pl ? pl.char : 'Mitspieler'),
      total: h.full ? 'Alle TP' : amount,
      detail:
        'Heilung für ' +
        (pl ? pl.char : 'Mitspieler') +
        (h.cures.length ? ' · beendet ' + condNames(h.cures) : '') +
        (h.prayer ? ' · Vorteile einer kurzen Rast; bis zur langen Rast kein weiteres Gebet der Heilung' : '') +
        ' – bitte auf dem eigenen Bogen eintragen',
      cid: ch.id,
      share: true,
      pub: 'all' /* GPT-04 */,
      to: a.slice(2) /* GPT-01 */
    });
  } else return;
  if (h.pool !== null) {
    h.pool -= amount;
    const n = $('#healPoolLeft'),
      v = $('#healPoolAmount');
    if (n) n.textContent = h.pool;
    if (v) {
      v.max = h.pool;
      v.value = h.pool;
    }
  }
  if (!h.multi || h.pool === 0) {
    S.healPend = null;
    puls();
    orbPrompt('');
  } else {
    h.done.push(a);
    if (t && t.tagName === 'BUTTON') {
      t.disabled = true;
      t.textContent += ' ✓';
    }
    if (h.done.length >= h.max) {
      S.healPend = null;
      orbPrompt('');
    } else render();
  }
};

/* ---------- Andauernde Zauber mit Folgeaktion in späteren Zügen ---------- */
function heatMetalDamage(ch, expr, label) {
  const b = ch.play.conc?.heatTarget;
  const r = rollExpr(expr);
  if (r.invalid) return;
  pushLog({
    label,
    total: r.total,
    groups: r.groups,
    detail:
      r.detail +
      ' · Feuerschaden bei Kontakt mit dem erhitzten Gegenstand; SL prüft Kontakt, Fallenlassen und weitere Effekte.',
    cid: ch.id,
    share: true
  });
  if (
    b &&
    b.camp === S.camp &&
    b.fightId === (S.combat?.active ? S.combat.id : null) &&
    typeof b.tgt === 'string' &&
    b.tgt.startsWith('n:') &&
    onlineFight() &&
    damageTableTargets().some((x) => x.key === b.tgt)
  )
    applyPrompt(b.tgt, Math.max(0, r.total), label, '', null, null, 'Feuer');
}
const ONGOING_AREA = {
  moonbeam: { once: true, move: 18 },
  'spirit-guardians': { once: true, createOnly: true },
  'insect-plague': { once: true },
  cloudkill: { once: true },
  'incendiary-cloud': { once: true },
  'blade-barrier': { once: true },
  'wall-of-thorns': { once: true, followType: 'Hieb' },
  'wall-of-ice': { once: true, followAb: 'KON', followExpr: (L) => 5 + L - 6 + 'W6' },
  'wall-of-fire': { noSave: true },
  'black-tentacles': { once: true }
};
function ongoingSnapshot(ch, s, grade, ctx) {
  const q = ch.play.conc;
  if (!q || q.id !== s.id) return;
  const cfg = ONGOING_AREA[s.id];
  if (!cfg && s.id !== 'aura-of-vitality') return;
  const type =
    s.id === 'spirit-guardians'
      ? /böse/i.test(ch.alignment || '')
        ? 'Nekrotisch'
        : 'gleissend'
      : SPELL_DATA[s.id]?.type || '';
  q.ongoing = {
    id: s.id,
    grade,
    dc: ctx.dc,
    mod: ctx.mod,
    type,
    seen: [],
    key: null,
    camp: S.camp,
    fightId: S.combat?.active ? S.combat.id : null
  };
  const k = FOLLOW[s.id] ? 'fo_' + s.id : 'ongoing_' + s.id;
  FX_DUR[k] = durRounds(s.dur) || 10;
  fxSet(ch.play, k, true, s.id);
}
function ongoingValid(ch, id) {
  const q = ch?.play.conc,
    v = q?.ongoing,
    s = getSpell(id, S.hb);
  return (
    q?.id === id &&
    v?.id === id &&
    s &&
    Number.isSafeInteger(v.grade) &&
    v.grade >= s.lvl &&
    v.grade <= 9 &&
    Number.isSafeInteger(v.dc) &&
    v.dc >= 1 &&
    v.dc <= 40 &&
    Number.isSafeInteger(v.mod) &&
    Array.isArray(v.seen)
  );
}
function ongoingTurnKey(ch) {
  return onlineFight() ? S.camp + ':' + S.combat.id + ':' + turnKeyNow(ch) : null;
}
function ongoingAlready(ch, id, key) {
  if (!key || !ongoingValid(ch, id) || !ONGOING_AREA[id]?.once) return false;
  const v = ch.play.conc.ongoing,
    k = ongoingTurnKey(ch);
  return !!k && v.key === k && v.seen.includes(key);
}
function ongoingMark(ch, id, keys) {
  if (!ongoingValid(ch, id) || !ONGOING_AREA[id]?.once) return;
  const v = ch.play.conc.ongoing,
    k = ongoingTurnKey(ch);
  if (!k) return;
  if (v.key !== k) {
    v.key = k;
    v.seen = [];
  }
  v.seen = [...new Set(v.seen.concat(keys.filter(Boolean)))];
  commitChar(ch, false);
}
function ongoingCard(ch, s) {
  if (!ongoingValid(ch, s.id)) return '<p class="hint">Älterer Spielstand: Folgewirkung manuell verwalten.</p>';
  const v = ch.play.conc.ongoing,
    cfg = ONGOING_AREA[s.id];
  return (
    '<div class="specialspell elementalcard"><p>' +
    esc(s.name) +
    ' aktiv · Grad ' +
    v.grade +
    (cfg
      ? ' · SL bestätigt den Auslöser und betroffene Ziele.'
      : ' · Einmal beim Wirken und zu Beginn jedes eigenen Zugs.') +
    '</p><button class="btn sm ghost" data-act="ongoingResolve" data-arg="' +
    esc(s.id) +
    '">' +
    (cfg ? 'Ausgelöste Wirkung auswerten' : 'Heilung zu Zugbeginn auswerten') +
    '</button></div>'
  );
}
function auraPulse(ch) {
  if (
    !ongoingValid(ch, 'aura-of-vitality') ||
    offTurn() ||
    turnSt(ch).auraPulse ||
    outgoingResolutionOpen() ||
    specialSpellLive()
  )
    return false;
  const r = rollExpr('2W6');
  if (r.invalid) return false;
  turnSt(ch).auraPulse = true;
  pushLog({
    label: 'Aura der Lebenskraft',
    total: r.total,
    groups: r.groups,
    detail: r.detail + ' · eine Kreatur in 9 m; SL bestätigt Reichweite',
    cid: ch.id
  });
  commitChar(ch, false);
  return healPrompt(ch, r.total, 'Aura der Lebenskraft', false, { concRef: ch.play.conc });
}
/* PO 25.12.: Mit SL am Tisch entscheidet sie ohnehin über den Schaden – die Rückfrage nach dem Auslöser entfällt */
const slAtTable = () => !!S.meta?.dm && onlineFight();
XA.ongoingResolve = (t, id) => {
  const ch = cur(),
    cfg = ONGOING_AREA[id];
  if (!ongoingValid(ch, id) || outgoingResolutionOpen() || specialSpellLive() || promptOpen()) return;
  if (id === 'aura-of-vitality') {
    if (
      !inFight(ch) ||
      offTurn() ||
      turnSt(ch).auraPulse ||
      !confirm('SL: Beginn deines Zugs, die Heilung wurde noch nicht genutzt?')
    )
      return;
    return auraPulse(ch);
  }
  if (!cfg || (!slAtTable() && !confirm('SL: Gültiger Auslöser für die betroffenen Kreaturen?'))) return;
  const v = ch.play.conc.ongoing,
    s = getSpell(id, S.hb),
    e = SPELL_DATA[id];
  if (cfg.noSave) {
    const tgt = S.tgt || '';
    const r = rollExpr(spellDice(s, v.grade, derive(ch, S.hb), v.mod));
    if (r.invalid) return;
    pushLog({
      label: s.name + ' · Folgeschaden',
      total: r.total,
      groups: r.groups,
      detail: r.detail + ' · Feuer, kein Rettungswurf; SL bestätigt Auslöser',
      cid: ch.id
    });
    if (tgt.startsWith('n:') && onlineFight() && damageTableTargets().some((x) => x.key === tgt))
      applyPrompt(tgt, r.total, s.name, '', null, null, 'Feuer');
    else if (!tgt && r.total > 0)
      dmgTgtAsk(
        s.name + ': ' + r.total + ' Schaden',
        (k) => k && applyPrompt(k, r.total, s.name, '', null, null, 'Feuer')
      );
    return;
  }
  return saveDmg({
    label: s.name + ' · Folgewirkung',
    expr: cfg.followExpr ? cfg.followExpr(v.grade) : spellDice(s, v.grade, derive(ch, S.hb), v.mod),
    ab: cfg.followAb || AB_K[e.save],
    dc: v.dc,
    half: !!e.half,
    type: cfg.followType || v.type,
    areaMax: 40,
    concRef: ch.play.conc,
    ongoingId: id,
    failConds: SPELL_FAIL_EFFECT[id]?.conds,
    failEffect: id
  });
};
const FOLLOW = {
  'spiritual-weapon': {
    cost: 'b',
    n: 'Geistige Waffe: bewegen und angreifen',
    atk: true,
    expr: (L, m) => 1 + Math.max(0, L - 2) + 'W8' + (m ? (m > 0 ? '+' : '-') + Math.abs(m) : '')
  },
  'call-lightning': {
    cost: 'a',
    n: 'Blitz herbeirufen: neuer Blitz',
    save: 'GES',
    expr: (L) => 3 + Math.max(0, L - 3) + 'W10'
  },
  'heat-metal': {
    cost: 'b',
    n: 'Metall erhitzen: erneut Schaden',
    save: null,
    expr: (L) => 2 + Math.max(0, L - 2) + 'W8'
  },
  'flaming-sphere': { cost: 'b', n: 'Flammenkugel bewegen', save: 'GES', expr: (L) => 2 + Math.max(0, L - 2) + 'W6' },
  'witch-bolt': {
    cost: 'b',
    n: 'Hexenblitz: erneut Schaden',
    save: null,
    expr: () => '1W12'
  } /* MA68-14: nur der erste Schaden steigt mit dem Grad */,
  moonbeam: { cost: 'a', n: 'Mondstrahl: bewegen', expr: () => '' },
  sunbeam: { cost: 'a', n: 'Sonnenstrahl: neue Lichtlinie', save: 'KON', expr: () => '6W8' },
  'flame-blade': {
    cost: 'a',
    n: 'Flammenklinge: angreifen',
    atk: true,
    expr: (L, m) => 3 + L - 2 + 'W6' + (m ? sgn(m) : '')
  },
  'arcane-sword': {
    cost: 'b',
    n: 'Arkanes Schwert: bewegen und angreifen',
    atk: true,
    expr: (L, m) => '4W12' + (m ? sgn(m) : '')
  },
  'vampiric-touch': {
    cost: 'a',
    n: 'Vampirgriff: erneut angreifen',
    atk: true,
    expr: (L) => 3 + Math.max(0, L - 3) + 'W6'
  }
};
for (const [id, f] of Object.entries(FOLLOW)) {
  FX_SPELL[id] = 'fo_' + id;
  FX_DUR['fo_' + id] = [
    'witch-bolt',
    'spiritual-weapon',
    'flaming-sphere',
    'vampiric-touch',
    'heat-metal',
    'moonbeam',
    'sunbeam',
    'arcane-sword'
  ].includes(id)
    ? 10
    : 100;
  FEAT_ACTIONS.push({
    id: 'fo_' + id,
    n: f.n,
    cost: f.cost,
    magic: f.cost === 'a',
    when: (c) => !!(c.char.play.fx || {})['fo_' + id] && (!getSpell(id)?.conc || c.char.play.conc?.id === id),
    check: (ch) => {
      if (S.sa) saStale();
      if (S.sa || S.dp) return 'Laufenden Angriff zuerst abschliessen.';
      if (id === 'witch-bolt') {
        const b = ch.play.conc?.bolt;
        if (turnSt(ch).witchCast) return 'Erst in einem späteren Zug möglich.';
        if (b && (b.camp !== S.camp || b.fightId !== (S.combat?.active ? S.combat.id : null)))
          return 'Ursprünglicher Kampf oder Raum nicht mehr verfügbar. Wirkung beenden oder SL klärt manuell.';
        if (b?.tgt && onlineFight() && !order().some((x) => x.key === b.tgt))
          return 'Ursprüngliches Ziel nicht mehr verfügbar.';
        if (
          !window.confirm(
            'SL: Ist es noch dasselbe Ziel, höchstens 18 m entfernt?\nSeit dem Wirken nicht hinter vollständiger Deckung.'
          )
        )
          return 'Zielbindung nicht bestätigt.';
      }
      return null;
    },
    sub: f.save ? f.save + '-Rettungswurf' : f.atk ? 'Zauberangriff' : 'Folgewirkung',
    run: (ch, c) => {
      const s = getSpell(id);
      const snap = ch.play.conc?.follow;
      const valid =
        snap?.id === id &&
        Number.isSafeInteger(snap.grade) &&
        snap.grade >= s.lvl &&
        snap.grade <= 9 &&
        [snap.mod, snap.atk, snap.dc].every(Number.isSafeInteger);
      const L = valid ? snap.grade : +(ch.play.fx || {})['fo_' + id + '_L'] || s.lvl;
      const ctx = valid ? snap : spellCtx(c, id);
      const expr = f.expr(L, ctx.mod);
      if (id === 'heat-metal') {
        return heatMetalDamage(ch, expr, s.name);
      }
      if (id === 'moonbeam') {
        pushLog({
          label: s.name,
          total: '✦',
          detail: 'Mondstrahl bis 18 m bewegen; gültige Auslöser anschliessend in der Zauberkarte auswerten.',
          cid: ch.id,
          share: true
        });
        return;
      }
      if (id === 'flaming-sphere') {
        pushLog({
          label: s.name,
          total: '✦',
          detail:
            'Kugel bis 9 m bewegen. Beim Eintritt in ein Kreaturenfeld stoppt sie; Rettungswurf in der Zauberkarte auswerten. Sonst kein unmittelbarer Schaden.',
          cid: ch.id,
          share: true
        });
        return;
      }
      if (id === 'witch-bolt') {
        const r = rollExpr(expr);
        if (r.invalid) return;
        const tgt = ch.play.conc?.bolt?.tgt || '';
        pushLog({
          label: s.name + ': Folgeschaden',
          total: r.total,
          groups: r.groups,
          detail: r.detail + ' · Blitzschaden auf ursprüngliches Ziel',
          cid: ch.id,
          share: true
        });
        if (tgt.startsWith('n:') && onlineFight()) applyPrompt(tgt, r.total, s.name, '', null, null, 'Blitz');
        return;
      }
      if (f.atk) return spellAttack(ch, s, 1, expr, '', '', ctx.atk);
      if (f.save && typeof saveDmg === 'function')
        return saveDmg({
          label: s.name,
          expr,
          ab: f.save,
          dc: ctx.dc,
          half: true,
          type: (SPELL_DATA[id] || {}).type || '',
          areaMax: SAVE_AREA_LIMIT[id],
          concRef: ch.play.conc,
          failConds: SPELL_FAIL_EFFECT[id]?.conds,
          failEffect: id
        });
      rollDmg(expr, s.name + (f.save ? ' (' + f.save + '-RW SG ' + ctx.dc + ', halber Schaden bei Erfolg)' : ''));
    }
  });
}

/* ---------- Schaden auf ein Ziel anwenden (Spielleitung/Spieler bestätigt Resistenz usw.) ---------- */
function applyPrompt(tgt, amount, label, next, cb, split, dtype, options = {}) {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > Math.floor(Number.MAX_SAFE_INTEGER / 2)) return false;
  if (outgoingResolutionOpen()) {
    bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
    return false;
  }
  const t = order().find((x) => x.key === tgt && x.npc);
  if (!t) {
    orbPrompt(next || '');
    if (cb) cb();
    return false;
  }
  const parts = Array.isArray(split?.parts)
    ? split.parts
    : split && !split.manual
      ? [
          { type: 'Übriger Schaden', amount: split.other },
          { type: 'Nekrotisch', amount: split.tooth }
        ]
      : [];
  const validSplit =
    parts.length >= 2 &&
    parts.length <= 8 &&
    parts.every((p) => typeof p?.type === 'string' && Number.isSafeInteger(p.amount) && p.amount >= 0) &&
    parts.reduce((sum, p) => sum + p.amount, 0) === amount;
  /* PO 15.12.: Mit Spielleitung am Tisch trägt die SL den Schaden ein (Spieler sehen keine Gegner-TP, RK, Resistenzen).
     Der Spieler schickt eine Anfrage (Verlaufseintrag nur an die SL, Feld nq); die SL wählt Verfehlt/Halb/Voll/Doppelt. */
  if (S.meta?.dm && !isDM() && onlineFight() && !t.ally) {
    pushLog({
      label: String(label || 'Schaden'),
      total: amount,
      detail: amount + ' Schaden' + (dtype ? ' (' + dtype + ')' : '') + ' auf ' + t.name + ' → die SL trägt ein',
      share: true,
      pub: 'sl',
      nq: {
        id: tgt.slice(2),
        f: S.combat.id,
        a: amount,
        ty: typeof dtype === 'string' ? dtype.slice(0, 40) : '',
        ...(options && options.save ? { sv: options.save } : {}),
        /* GT-04: getrennte Schadensarten mitschicken, damit die SL Resistenzen je Art sieht (ältere Versionen ignorieren p) */
        ...(validSplit ? { p: parts.map((p) => ({ type: p.type.slice(0, 40), amount: p.amount })) } : {})
      }
    });
    if (typeof nqOutAdd === 'function') nqOutAdd(S.log[0]); /* N-02: übersteht Neuladen ohne Netz */
    if (typeof queueMe === 'function') queueMe();
    orbPrompt(next || '');
    if (cb) cb();
    return true;
  }
  const fields = parts.map((p, i) => ({
    ...p,
    id: Array.isArray(split?.parts) ? 'applyPart' + i : i === 0 ? 'applyOther' : 'applyTooth'
  }));
  S.applyPend = {
    ...resolutionRef(cur()),
    late: true,
    ...(options.weaponDamage ? { weaponDamage: true, owner: cur(), localFight: !!cur()?.play.localFight } : {}),
    tgt,
    amount,
    next,
    cb,
    split,
    validSplit,
    fields,
    dtype: typeof dtype === 'string' ? dtype : ''
  };
  const select = (id, label) =>
    '<label>' +
    esc(label) +
    '<select id="' +
    id +
    '"><option value="1">Normal</option><option value="0.5">Resistenz</option><option value="0">Immunität</option><option value="2">Verwundbarkeit</option></select></label>';
  const typed = validSplit
    ? '<div class="damage-parts">' +
      fields.map((p) => select(p.id, p.type + ' · ' + p.amount)).join('') +
      '</div><button class="btn sm" data-act="applyDmg" data-arg="typed">Teilschäden berechnen und eintragen</button>'
    : '';
  const adj =
    '<details class="damage-adjust"' +
    (split ? ' open' : '') +
    '><summary>Resistenzen / Sonderfälle</summary>' +
    (split
      ? '<p>' +
        (split.manual
          ? 'Physische Würfel: Teilbeträge separat bestimmen.'
          : Array.isArray(split.parts)
            ? 'Schadensarten separat auswerten.'
            : esc(split.other) + ' übriger Schaden · ' + esc(split.tooth) + ' nekrotischer Zusatzschaden.') +
        ' Die SL bestätigt die Schadensarten und ihre Modifikatoren.</p>'
      : '') +
    typed +
    '<div class="chips"><button class="btn sm ghost" data-act="applyDmg" data-arg="0">Immun (0)</button><button class="btn sm ghost" data-act="applyDmg" data-arg="2">Doppelt (' +
    amount * 2 +
    ')</button></div><label>Endgültiger Schaden <input id="applyAdjusted" type="number" min="0" max="' +
    amount * 2 +
    '" step="1" inputmode="numeric" value="' +
    amount +
    '"></label><button class="btn sm" data-act="applyDmg" data-arg="adjusted">Angepassten Schaden eintragen</button></details>';
  orbPrompt(
    '<div class="pr resolution-card"><b>' +
      esc(label) +
      ': ' +
      amount +
      ' Schaden' +
      (dtype ? ' (' + esc(dtype) + ')' : '') +
      ' auf ' +
      esc(t.name) +
      (t.hpMax ? ' (' + esc(t.hp) + '/' + esc(t.hpMax) + ' TP)' : '') +
      '</b><p>Eintragen? Resistenzen kennt die Spielleitung. ' +
      slTag() +
      '</p>' +
      (() => {
        /* Nutzertest 15.12.: Hinweis aus den Merkmalen des Gegners (z. B. Skelett: verwundbar gegen Wucht) */
        const nn = (S.combat?.npcs || []).find((x) => 'n:' + x.id === tgt);
        const mm = nn && typeof npcDmgMod === 'function' ? npcDmgMod(nn.mid, dtype) : null;
        return mm && mm.cl.length ? '<p class="badc">⚠ ' + esc(mm.cl.join(' · ')) + '</p>' : '';
      })() +
      '<div class="chips end"><button class="btn ghost" data-act="applyDmg" data-arg="x">Nicht</button><button class="btn ghost" data-act="applyDmg" data-arg="0.5">Halb (' +
      Math.floor(amount / 2) +
      ')</button><button class="btn" data-act="applyDmg" data-arg="1">Voll (' +
      amount +
      ')</button></div>' +
      adj +
      '</div>'
  );
  resolutionStamp(S.applyPend, 'applyDmg');
  return true;
}
XA.applyDmg = (t, a) => {
  const pd = S.applyPend;
  if (
    !pd ||
    !resolutionButtonOK(t, pd, 'applyDmg') ||
    !['x', '0', '0.5', '1', '2', 'adjusted', 'typed'].includes(String(a))
  )
    return;
  if (!resolutionLive('applyPend', 'applyDmg') || !pendingOwnerOK(pd, 'Schaden eintragen')) return;
  const adj = a === 'adjusted' ? document.getElementById('applyAdjusted') : null;
  const value = adj && adj.value !== '' ? Number(adj.value) : NaN;
  let dmg = a === 'adjusted' ? value : Math.floor(pd.amount * Number(a));
  if (a === 'typed') {
    if (!pd.validSplit) return;
    const mods = pd.fields.map((p) => document.getElementById(p.id)?.value);
    if (mods.some((m) => !['0', '0.5', '1', '2'].includes(m))) return;
    dmg = pd.fields.reduce((sum, p, i) => sum + Math.floor(p.amount * Number(mods[i])), 0);
  }
  if (a !== 'x' && (!Number.isSafeInteger(dmg) || dmg < 0 || dmg > pd.amount * 2)) return;
  const c = S.combat;
  const id = pd.tgt.slice(2);
  const n = c?.active ? (c.npcs || []).find((x) => x.id === id && !x.reserve) : null;
  if (a !== 'x' && (!n || !Number.isSafeInteger(n.hp) || n.hp < 0)) {
    bannerToast('TP nicht verfügbar', 'Schaden manuell eintragen oder Nicht wählen.');
    return;
  }
  let dead = false;
  if (a !== 'x') {
    const hp = Math.max(0, n.hp - dmg),
      npcs = c.npcs.map((x) => (x.id === id ? Object.assign({}, x, { hp }) : x));
    dead = hp === 0 && n.hp > 0;
    if (
      !hpSaveCombat(
        Object.assign({}, c, {
          npcs,
          effects: hxBlightPrune(c, npcs),
          t: Date.now(),
          log: clog(c, n.name + ' erleidet ' + dmg + ' Schaden (TP ' + hp + ')')
        }),
        [{ target: id, kind: 'delta', value: -dmg }]
      )
    )
      return;
    /* R4-09: für ↶ merken, wie viel beim Monster tatsächlich abgezogen wurde */
    if (n.hp > hp) S.npcDmgLast = { ch: S.cur, fight: c.id, id, name: n.name, back: n.hp - hp, t: Date.now() };
  }
  S.applyPend = null;
  const lateWeapon = pd.weaponDamage && (pd.turnRef !== turnSt(cur()) || pd.turnKey !== turnKeyNow(cur()));
  orbPrompt(lateWeapon && pd.next?.includes('data-act="cleave"') ? '' : pd.next || '');
  if (pd.cb && !lateWeapon) pd.cb();
  if (dead && !lateWeapon) hxBlightDeath(cur(), pd.tgt, c.effects || []);
  if (lateWeapon)
    bannerToast('Schaden eingetragen', 'Vorheriger Zug: zeitgebundene Folgefähigkeiten bitte durch die SL prüfen.');
};
/* R4-09: eingetragenen Monsterschaden zurückgeben – derselbe Buchungsweg (TP-Journal) wie der Schaden selbst */
function npcDmgRevert(x) {
  const c = S.combat;
  if (!x || !c?.active || c.id !== x.fight) return false;
  const n = (c.npcs || []).find((y) => y.id === x.id && !y.reserve);
  if (!n || !Number.isSafeInteger(n.hp) || !(x.back > 0)) return false;
  const hp = Number.isSafeInteger(n.hpMax) && n.hpMax > 0 ? Math.min(n.hpMax, n.hp + x.back) : n.hp + x.back;
  const npcs = c.npcs.map((y) => (y.id === x.id ? Object.assign({}, y, { hp }) : y));
  return hpSaveCombat(
    Object.assign({}, c, {
      npcs,
      t: Date.now(),
      log: clog(c, n.name + ': ' + x.back + ' Schaden zurückgenommen (↶, TP ' + hp + ')')
    }),
    [{ target: x.id, kind: 'delta', value: x.back }]
  );
}

function freshId() {
  let id;
  do {
    const u = new Uint32Array(2);
    try {
      crypto.getRandomValues(u);
    } catch (e) {
      u[0] = Date.now();
      u[1] = Math.floor(Math.random() * 4e9);
    }
    id = 'c' + u[0].toString(36) + u[1].toString(36);
  } while (S.chars[id]);
  return id;
}
/* ---------- Automatische Sicherung wiederherstellen (fügt Kopien hinzu, überschreibt nichts) ---------- */
function backupInfo() {
  try {
    const raw = localStorage.getItem('heldenbuch_backup_v1');
    if (!raw) return null;
    const d = JSON.parse(raw);
    return { n: Object.keys(d.chars || {}).length, raw };
  } catch (e) {
    return null;
  }
}
XA.restoreBackup = () => {
  const b = backupInfo();
  if (!b) return;
  let d = null;
  try {
    d = JSON.parse(b.raw);
  } catch (e) {}
  let n = 0;
  const skip = [];
  for (const c0 of Object.values(d && nvPlain(d.chars) ? d.chars : {})) {
    const er = validateChar(c0);
    if (er.length) {
      skip.push((c0 && typeof c0.name === 'string' ? '„' + c0.name.slice(0, 40) + '“' : 'Held') + ': ' + er[0]);
      continue;
    }
    const c = normChar(JSON.parse(JSON.stringify(c0)));
    cleanRefs(c);
    c.id = freshId();
    c.name = (c.name || 'Held') + ' (Sicherung)';
    S.chars[c.id] = c;
    persist('c', c.id);
    n++;
  }
  S.modal = null;
  $('#modal').hidden = true;
  S.view = 'heroes';
  render();
  pushLog({
    label: 'Sicherung',
    total: n,
    detail:
      n +
      ' Held(en) aus der automatischen Sicherung als Kopie hinzugefügt – bestehende Helden unverändert.' +
      (skip.length ? ' Nicht übernommen (beschädigt, bleibt in der Sicherung): ' + skip.slice(0, 3).join(' · ') : '')
  });
};

/* Zauberausbruch: Jede gewürfelte 8 lässt einen weiteren W8 explodieren (auch Folgewürfe), höchstens Zaubermodifikator zusätzliche Würfel */
function burstExplode(r, cap) {
  const g = (r.groups || []).find((x) => x.sides === 8);
  if (!g || cap <= 0) return r;
  let pending = g.rolls.filter((v) => v === 8).length;
  const extra = [];
  while (pending > 0 && extra.length < cap) {
    const v = 1 + Math.floor(rnd() * 8);
    extra.push(v);
    pending--;
    if (v === 8) pending++;
  }
  if (extra.length) {
    const add = extra.reduce((a, b) => a + b, 0);
    r.total += add;
    r.groups.push({ sides: 8, rolls: extra, sign: 1 });
    r.detail +=
      ' + Explosion ' +
      extra.length +
      'W8[' +
      extra.join(',') +
      ']' +
      (extra.length >= cap && pending > 0 ? ' (Höchstzahl ' + cap + ' erreicht)' : '');
  }
  return r;
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('#prompt [data-act="deathRoll"]');
  if (t) setTimeout(() => orbPrompt(''), 0);
});
