/* ---------- Abläufe mit Zwischenschritt (Regeln wie am Tisch) ----------
   1. Zustände durch Rettungswurf (Person festhalten, Betäubender Schlag, Packen …): erst Ausgang, dann Zustand aufs Ziel.
   2. Gegnerangriff gegen Helden: Zustand des Ziels (liegend, gelähmt, ausweichend …) → Vorteil/Nachteil, Kritisch in 1,5 m.
   3. Treffer beim Helden: Reaktionen (Schild, Unglaubliches Ausweichen), Resistenz-Hinweis, Zusatzeffekt des Angriffs (Rettungswurf oder gepackt).
   4. Rettungswurf-Anforderung: Entrinnen (Schurke/Mönch 7), Zusatzeffekt bei Misserfolg. */
const AB_KEY = { STÄ: 'str', GES: 'dex', KON: 'con', INT: 'int', WEI: 'wis', CHA: 'cha' };
const COND_WORD = [
  [/gelähmt/, 'paralyzed'],
  [/vergiftet/, 'poisoned'],
  [/liegend|liegt\b|umgeworfen/, 'prone'],
  [/festgesetzt/, 'restrained'],
  [/bewusstlos/, 'unconscious'],
  [/\bblind/, 'blinded'],
  [/verängstigt/, 'frightened'],
  [/betäubt/, 'stunned'],
  [/bezaubert/, 'charmed'],
  [/gepackt|\bpackt?\b|packen/, 'grappled'],
  [/kampfunfähig/, 'incapacitated'],
  [/\btaub\b/, 'deafened']
];
const condsIn = (t) => COND_WORD.filter(([re]) => re.test(String(t || ''))).map(([, k]) => k);
const condNames = (l) =>
  (l || [])
    .filter((k) => COND[k])
    .map((k) => COND[k].name)
    .join(', ');
const condKeyOf = (name) => Object.keys(COND).find((k) => COND[k].name === name);

/* Zauber ohne Schaden, deren Wirkung ein misslungener Rettungswurf auslöst: [Zustände, Wirkung bei Misserfolg] */
const SPELL_COND = {
  'hold-person': [['paralyzed'], 'Wiederholung am Ende jedes seiner Züge'],
  'hold-monster': [['paralyzed'], 'Wiederholung am Ende jedes seiner Züge'],
  sleep: [
    ['incapacitated'],
    'am Ende seines nächsten Zuges erneuter Rettungswurf, sonst bewusstlos; endet bei Schaden'
  ],
  'color-spray': [['blinded'], 'bis zum Ende deines nächsten Zuges'],
  'stinking-cloud': [['poisoned'], 'ohne Aktion, solange es in der Wolke ist'],
  grease: [['prone'], ''],
  'hideous-laughter': [['prone', 'incapacitated'], 'Wiederholung am Zugende und bei Schaden mit Vorteil'],
  command: [[], 'gehorcht dem Befehl im nächsten Zug'],
  'faerie-fire': [[], 'leuchtet: Angriffe gegen es haben Vorteil, nicht unsichtbar'],
  slow: [[], 'halbe Bewegung, −2 RK und GES-Rettungswürfe, keine Reaktionen'],
  bane: [[], '−1W4 auf Angriffs- und Rettungswürfe'],
  'irresistible-dance': [[], 'tanzt: Nachteil auf GES-Rettungswürfe und Angriffe, Angriffe gegen es mit Vorteil'],
  'blindness-deafness': [['blinded'], 'oder taub (du wählst)'],
  fear: [['frightened'], 'muss fliehen'],
  entangle: [['restrained'], ''],
  /* NT-59 (Nutzertest 24.12.): festgesetzt, Schaden erst zu Beginn seiner Züge – vorher nur sofort 1W6 */
  'ensnaring-strike': [
    ['restrained'],
    (L) => L + 'W6 Stichschaden zu Beginn jedes seiner Züge (grosse Ziele: Vorteil auf den Rettungswurf)'
  ],
  web: [['restrained'], ''],
  'charm-person': [['charmed'], ''],
  'charm-monster': [['charmed'], ''],
  'dominate-person': [['charmed'], 'du lenkst es'],
  'dominate-monster': [['charmed'], 'du lenkst es'],
  'dominate-beast': [['charmed'], 'du lenkst es'],
  'hypnotic-pattern': [['charmed', 'incapacitated'], 'Bewegungsrate 0, endet bei Schaden'],
  banishment: [['incapacitated'], 'verbannt'],
  'flesh-to-stone': [['restrained'], 'am Zugende erneut, nach 3 Fehlschlägen versteinert'],
  suggestion: [['charmed'], 'folgt dem Vorschlag'],
  geas: [['charmed'], ''],
  confusion: [[], 'handelt verwirrt'],
  eyebite: [[], 'eingeschlafen, verängstigt oder krank (du wählst)'],
  polymorph: [[], 'verwandelt'],
  enthrall: [[], '−10 auf Wahrnehmung, auch passiv'],
  'true-polymorph': [[], 'verwandelt']
};
const COND_MULTI_BASE = {
  'hold-person': 2,
  'hold-monster': 5,
  banishment: 4,
  bane: -3,
  slow: -6,
  fear: -40,
  'hypnotic-pattern': -40,
  entangle: -40,
  'faerie-fire': -40,
  confusion: -40,
  'color-spray': -40,
  /* f6-02: Flächen mit mehreren Zielen */
  sleep: -40,
  grease: -40,
  web: -40,
  'stinking-cloud': -40,
  /* f6-06: ein Ziel mehr je höherem Grad */
  command: 1,
  'charm-person': 1,
  'charm-monster': 4,
  'blindness-deafness': 2,
  'hideous-laughter': 1
};
function condSpellLimit(id, grade) {
  const n = COND_MULTI_BASE[id];
  return n === undefined ? 0 : id === 'bane' ? 3 + Math.max(0, grade - 1) : n < 0 ? -n : 1 + Math.max(0, grade - n);
}
function condAreaRender(o) {
  const targets = damageTableTargets();
  if (!targets.length) return false;
  o.areaKeys = targets.map((x) => x.key);
  orbPrompt(
    '<div class="pr resolution-card sv-area"><b>' +
      esc(o.label) +
      ' · ' +
      esc(o.ab) +
      '-RW SG ' +
      o.dc +
      '</b><p>SL bestätigt betroffene NSC (maximal ' +
      o.areaMax +
      '). Digitale RW für bekannte Monster; Sonderregeln und Immunitäten durch SL. Weitere Ziele manuell.</p><div class="sv-area-list">' +
      targets
        .map(
          (x, i) =>
            '<label class="sv-area-row"><span>' +
            esc(x.name) +
            '</span><select id="scArea' +
            i +
            '"><option value="">Nicht betroffen</option><option value="fail">Misslungen</option><option value="ok">Geschafft</option>' +
            npcSaveOptions(x.key, o.ab) +
            '</select></label>'
        )
        .join('') +
      '</div><div class="chips end">' +
      (targets.some((x) => npcSaveOptions(x.key, o.ab))
        ? '<button class="btn ghost" data-act="scRes" data-arg="areaRoll">Digitale RW vorab</button>'
        : '') +
      '<button class="btn" data-act="scRes" data-arg="areaGo">Auswerten</button><button class="btn ghost" data-act="scRes" data-arg="back">Zurück</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'scRes');
  return true;
}
function condAreaApply(o, targets) {
  const c = S.combat,
    root =
      o.effId &&
      (c.effects || []).find((e) => e.id === o.effId && e.src === 'p:' + UID && e.spell === o.spell && !e.tgt);
  if (o.effId && !root) {
    bannerToast('Effekt nicht mehr verfügbar', 'Bitte manuell verwalten.');
    return false;
  }
  const effects = (c.effects || []).slice();
  const cs = o.conds || [],
    what = [condNames(cs), o.fx].filter(Boolean).join(' · ');
  for (const x of targets) {
    const n = tgtNpc(x.key);
    if (!n) continue;
    pushLog({
      label: o.label,
      cid: o.cid,
      total: x.save === 'ok' ? '✓' : '✗',
      detail: n.name + ': Rettungswurf ' + (x.save === 'ok' ? 'geschafft' : 'misslungen – ' + what),
      share: true
    });
    if (x.save === 'ok') continue;
    if (root) {
      effects.push({
        ...root,
        id: effUnique(effects),
        parent: root.id,
        tgt: x.key,
        conds: cs,
        conc: false,
        note: o.fx || '',
        t: Date.now()
      });
    } else if (o.spell === 'color-spray') {
      effects.push({
        id: effUnique(effects),
        name: o.label,
        src: 'p:' + UID,
        tgt: x.key,
        left: 2,
        at: 'end',
        conds: cs,
        t: Date.now()
      });
    }
  }
  if (root || o.spell === 'color-spray') effSave({ effects });
  return true;
}
/* Ziel wird beim Auslösen festgehalten (o.tgt) – ein späterer Zielwechsel ändert nichts mehr */
const tgtNpc = (k) =>
  onlineFight() && k && k.startsWith('n:') ? ((S.combat && S.combat.npcs) || []).find((x) => 'n:' + x.id === k) : null;

/* ---- 1. Zustand durch Rettungswurf ---- */
function saveCond(o) {
  const ch = cur();
  if (!ch || !o || !Number.isSafeInteger(o.dc) || o.dc < 1 || o.dc > 100) return false;
  if (outgoingResolutionOpen()) {
    bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
    return false;
  }
  const concRef = o.spell && ch.play.conc?.id === o.spell ? ch.play.conc : null;
  const ef =
    o.spell &&
    (S.combat?.effects || [])
      .slice()
      .reverse()
      .find((e) => e.spell === o.spell && e.src === 'p:' + UID && !e.tgt);
  o = {
    ...o,
    ...resolutionRef(ch),
    late: true,
    concRef,
    effId: o.effId ?? ef?.id,
    tgt: o.tgt === undefined ? S.tgt || '' : o.tgt,
    conds: condKeys(o.conds)
  };
  /* PO 24.12.: Rettungswürfe von Gegnern würfelt die SL – auch bei Zuständen. Der Spieler wählt nur, wen es trifft. */
  const toSl = S.meta?.dm && !isDM() && onlineFight();
  if (toSl && !(o.areaMax > 1) && !o.tgt && !o.tgtAsked) {
    const asked = dmgTgtAsk(o.label + ' (' + o.ab + '-Rettungswurf SG ' + o.dc + ')', (k) => {
      o.tgtAsked = true;
      o.tgt = k;
      if (tgtNpc(k)) condToSl(o, [k]);
      else saveCond(o);
    });
    if (asked) return true;
  }
  if (o.dare && !toSl) hxDareMark(ch, o.areaMax > 1 ? '' : o.tgt);
  S.sc = o;
  const n = tgtNpc(o.tgt);
  if (toSl && (o.areaMax > 1 || (n && !n.ally)) && condSlRender(o, n)) return true;
  const what = [condNames(o.conds), o.fx].filter(Boolean).join(' · ') || 'die Wirkung tritt ein';
  orbPrompt(
    '<div class="pr svp resolution-card"><b>' +
      esc(o.label) +
      ': ' +
      esc(o.ab) +
      '-Rettungswurf SG ' +
      o.dc +
      '</b>' +
      '<p>Zuerst würfelt ' +
      (n ? esc(n.name) : 'das Ziel') +
      '. Misslungen: ' +
      esc(what) +
      '.' +
      (o.okFx ? ' Geschafft: ' + esc(o.okFx) + '.' : '') +
      ' ' +
      slTag() +
      '</p>' +
      '<div class="chips end"><button class="btn ghost" data-act="scRes" data-arg="ok">Geschafft</button><button class="btn" data-act="scRes" data-arg="fail">Misslungen' +
      (o.conds && o.conds.length ? ' – ' + esc(condNames(o.conds)) : '') +
      '</button></div>' +
      '<div class="chips end svx">' +
      (npcSaveCan(o.tgt, o.ab, 'roll')
        ? '<button class="btn sm ghost" data-act="scRes" data-arg="roll"' +
          (o.singleRolled ? ' disabled' : '') +
          '>' +
          (o.singleRolled
            ? 'Digitaler RW: ' + (o.singleRolled.save === 'ok' ? 'geschafft' : 'misslungen')
            : 'Digitalen RW würfeln') +
          '</button>'
        : '') +
      (o.areaMax && damageTableTargets().length
        ? '<button class="btn sm ghost" data-act="scRes" data-arg="area">NSC einzeln auswählen</button>'
        : '') +
      '<button class="link" data-act="scRes" data-arg="multi">Mehrere Ziele, verschieden</button><button class="link" data-act="scRes" data-arg="x">Schliessen</button></div></div>'
  );
  resolutionStamp(o, 'scRes');
  return true;
}
/* Wirkung eines Treffers: Mit SL geht der Rettungswurf ohne weiteres Fenster an sie, sonst steht er im Verlauf */
function hitCond(o, quiet) {
  const ch = cur(),
    n = tgtNpc(o.tgt);
  if (ch && n && !n.ally && slAtTable() && !isDM()) {
    condToSl({ ...o, cid: ch.id, conds: condKeys(o.conds) }, [o.tgt]);
    return true;
  }
  if (!quiet)
    pushLog({
      label: o.label,
      total: '✦',
      detail: o.ab + '-Rettungswurf SG ' + o.dc + '; bei Misserfolg: ' + o.fx + '. SL verwaltet den Zielzustand.',
      share: true
    });
  return false;
}
/* Gibt es ausser dem Ziel noch lebende Gegner? */
const slFoesMany = () => onlineFight() && slFoes().length > 1;
/* Spieler mit SL am Tisch: betroffene Gegner wählen und an die SL geben */
function condSlRender(o, n) {
  const many = o.areaMax > 1;
  const foes = many ? slFoes() : [];
  if (many && !foes.length) return false;
  const what = [condNames(o.conds), o.fx].filter(Boolean).join(' · ') || 'die Wirkung tritt ein';
  if (many) o.areaKeys = foes.map((x) => x.key);
  orbPrompt(
    '<div class="pr resolution-card' +
      (many ? ' sv-area' : ' svp') +
      '"><b>' +
      esc(o.label) +
      ': ' +
      esc(o.ab) +
      '-Rettungswurf SG ' +
      o.dc +
      '</b><p>' +
      (many
        ? 'Wen trifft es (höchstens ' + Math.min(o.areaMax, 25) + ')? Die Rettungswürfe macht die SL. '
        : 'Die SL würfelt den Rettungswurf von ' + esc(n.name) + ' und trägt ein. ') +
      'Misslungen: ' +
      esc(what) +
      '.' +
      (o.okFx ? ' Geschafft: ' + esc(o.okFx) + '.' : '') +
      '</p>' +
      (many
        ? '<div class="sv-area-list">' +
          foes.map((x, i) => areaPick('scArea' + i, x, x.key === o.tgt)).join('') +
          '</div>'
        : '') +
      '<div class="chips end"><button class="link" data-act="scRes" data-arg="x">Schliessen</button><button class="btn" data-act="scRes" data-arg="sl">An die SL</button></div></div>',
    many ? { noRoll: true } : {}
  );
  resolutionStamp(o, 'scRes');
  return true;
}
/* Wen die zusätzlichen Arme halten (Eiserner Griff); ob der Griff sitzt, zeigt der Zustand am Ziel */
function grabMark(o, k) {
  const ch = o.grab && S.chars[o.cid];
  if (ch && S.combat) ch.play.hxGrab = { f: S.combat.id, k };
}
function condToSl(o, keys) {
  for (const k of keys) {
    const n = tgtNpc(k);
    if (!n) continue;
    grabMark(o, k);
    if (o.dare && S.chars[o.cid]) hxDareMark(S.chars[o.cid], k);
    pushLog({
      label: o.label,
      cid: o.cid,
      total: '…',
      detail: n.name + ': ' + o.ab + '-Rettungswurf SG ' + o.dc + ' würfelt die SL' + (o.tail ? ' · ' + o.tail : ''),
      share: true,
      pub: 'sl',
      nq: {
        id: n.id,
        f: S.combat.id,
        /* NT-81: Schaden bei misslungenem Rettungswurf (Untote versengen) bucht die SL mit */
        a: Number.isSafeInteger(o.dmg) && o.dmg > 0 ? o.dmg : 0,
        ty: o.dmg ? String(o.dtype || '').slice(0, 40) : '',
        sv: { ab: String(o.ab).slice(0, 12), dc: o.dc, h: 0 },
        c: {
          l: o.conds || [],
          x: String(o.fx || '').slice(0, 160),
          k: String(o.okFx || '').slice(0, 160),
          e: String(o.effId || ''),
          s: String(o.spell || ''),
          d: String(o.dur || '')
        }
      }
    });
    if (typeof nqOutAdd === 'function') nqOutAdd(S.log[0]);
  }
  if (typeof queueMe === 'function') queueMe();
}
XA.scRes = (t, a) => {
  const o = S.sc;
  if (
    !o ||
    !['ok', 'fail', 'multi', 'x', 'area', 'areaGo', 'back', 'roll', 'areaRoll', 'sl'].includes(a) ||
    !resolutionButtonOK(t, o, 'scRes') ||
    !resolutionLive('sc', 'scRes') ||
    !pendingOwnerOK(o, o.label)
  )
    return;
  if (a === 'sl') {
    const live = new Set(slFoes().map((x) => x.key));
    /* NT-16: auch «Gegner ohne Werte» (keine TP hinterlegt) kann das einzelne Ziel sein, wie in dmgTgtAsk */
    if (!o.areaKeys && o.tgt)
      order()
        .filter((x) => x.key === o.tgt && x.npc && !(x.hpMax && +x.hp <= 0))
        .forEach((x) => live.add(x.key));
    const keys = o.areaKeys ? o.areaKeys.filter((k, i) => $('#scArea' + i)?.checked) : [o.tgt];
    if (!keys.length || keys.length > Math.min(o.areaMax || 1, 25) || keys.some((k) => !live.has(k))) {
      bannerToast('Ziele prüfen', 'Wähle mindestens einen und höchstens ' + Math.min(o.areaMax || 1, 25) + ' Gegner.');
      return;
    }
    S.sc = null;
    orbPrompt('');
    condToSl(o, keys);
    return;
  }
  if (a === 'area') {
    if (o.areaMax) condAreaRender(o);
    return;
  }
  if (a === 'back') {
    S.sc = null;
    orbPrompt('');
    delete o.areaKeys;
    return saveCond(o);
  }
  if (a === 'areaGo' || a === 'areaRoll') {
    const sel = (o.areaKeys || []).map((key, i) => ({ key, save: $('#scArea' + i)?.value })).filter((x) => x.save);
    if (
      !sel.length ||
      sel.length > o.areaMax ||
      sel.some(
        (x) =>
          !tgtNpc(x.key) ||
          !damageTableTargets().some((t) => t.key === x.key) ||
          (!['ok', 'fail'].includes(x.save) && !npcSaveCan(x.key, o.ab, x.save))
      )
    ) {
      bannerToast('Ziele prüfen', 'Wähle gültige Ziele (höchstens ' + o.areaMax + ').');
      return;
    }
    if (
      o.effId &&
      !(S.combat.effects || []).some((e) => e.id === o.effId && e.src === 'p:' + UID && e.spell === o.spell && !e.tgt)
    ) {
      bannerToast('Effekt nicht mehr verfügbar', 'Bitte manuell verwalten.');
      return;
    }
    if (a === 'areaRoll') return npcSavePreview(o, sel, 'scArea');
    const resolved = npcSaveResolveList(o, sel);
    if (resolved && condAreaApply(o, resolved)) {
      S.sc = null;
      orbPrompt('');
    }
    return;
  }
  if (o.areaKeys && a !== 'x') return;
  if (a === 'roll') {
    if (o.singleRolled || !npcSaveCan(o.tgt, o.ab, a)) return;
    const result = npcSaveResolveList(o, [{ key: o.tgt, save: a }]);
    if (!result) return;
    o.singleRolled = result[0];
    const v = result[0].save;
    const b = document.querySelector('#prompt [data-act="scRes"][data-arg="roll"]');
    if (b) {
      b.disabled = true;
      b.textContent = 'Digitaler RW: ' + (v === 'ok' ? 'geschafft' : 'misslungen');
    }
    return;
  }
  S.sc = null;
  orbPrompt('');
  if (a === 'x') return;
  const tail = o.tail ? ' · ' + o.tail : '';
  const n = tgtNpc(o.tgt);
  if (a === 'ok') {
    if (n) okAdvEff(o.okFx, o.tgt, 'p:' + UID);
    pushLog({
      label: o.label,
      cid: o.cid,
      total: '✓',
      detail:
        (n ? n.name + ': ' : '') +
        o.ab +
        '-Rettungswurf geschafft' +
        (o.okFx ? ' – ' + o.okFx : ' – keine Wirkung') +
        tail,
      share: true
    });
    return;
  }
  const what = [condNames(o.conds), o.fx].filter(Boolean).join(' · ');
  if (a === 'multi') {
    pushLog({
      label: o.label,
      cid: o.cid,
      total: '✦',
      detail:
        'Wer den ' + o.ab + '-Rettungswurf (SG ' + o.dc + ') nicht schafft: ' + (what || 'Wirkung tritt ein') + tail,
      share: true
    });
    return;
  }
  pushLog({
    label: o.label,
    cid: o.cid,
    total: '✗',
    detail: (n ? n.name : 'Ziel') + ': Rettungswurf misslungen' + (what ? ' – ' + what : '') + tail,
    share: true
  });
  if (!n || !S.combat) return;
  grabMark(o, o.tgt);
  condApply(o, n, 'p:' + UID, what);
};
/* Zustand am Effekt festmachen, damit er mit dem Zauber endet; ohne Dauer bleibt er, bis die Spielleitung ihn entfernt.
   src: Verursacher – die SL trägt nach ihrem Rettungswurf für den Spieler ein. */
/* next = Beginn deines nächsten Zuges, end = Ende deines nächsten Zuges, tgt = Ende des nächsten Zuges des Ziels, min = 1 Minute mit
   neuem Rettungswurf am Zugende */
const COND_DUR = {
  next: { left: 1, at: 'start' },
  end: { left: 2, at: 'end' },
  tgt: { left: 1, at: 'end', tick: 'tgt' },
  min: { left: 10, at: 'start' }
};
function condApply(o, n, src, what) {
  /* Reaktion des Seuchenträgers (PO 27.12.): misslungen = echter Befall statt eines Zustands */
  if (/^Ansteckende Nähe \(Befall W/.test(String(o.label || ''))) {
    const vor = S.combat;
    failRider(o.label, o.tgt, src);
    return S.combat !== vor || !hxBlightTarget(o.tgt); /* nicht gespeichert: die Anfrage bleibt offen */
  }
  const c = S.combat;
  const effects = (c.effects || []).slice();
  if (o.effId && !effects.some((e) => e.id === o.effId && e.src === src && !e.tgt)) {
    bannerToast('Effekt nicht mehr verfügbar', 'Zustand bei Bedarf manuell verwalten.');
    return false;
  }
  let hooked = false;
  /* von der SL eingetragen: je Ziel ein eigener Eintrag unter dem Zaubereffekt (mehrere Ziele kommen einzeln an) */
  const root = src !== 'p:' + UID && o.effId ? effects.find((e) => e.id === o.effId) : null;
  if (root) {
    effects.push({
      ...root,
      id: effUnique(effects),
      parent: root.id,
      tgt: o.tgt,
      conds: o.conds || [],
      conc: false,
      note: o.fx || '',
      t: Date.now()
    });
    hooked = true;
  }
  const cs = o.conds || [];
  if (o.effId && !root)
    for (let i = effects.length - 1; i >= 0; i--)
      if (effects[i].id === o.effId && effects[i].spell === o.spell && effects[i].src === src && !effects[i].tgt) {
        effects[i] = Object.assign({}, effects[i], { tgt: o.tgt, conds: cs, note: o.fx || '' });
        hooked = true;
        break;
      }
  if (!hooked && o.spell === 'color-spray' && cs.length) {
    effects.push({
      id: effUnique(effects),
      name: o.label,
      src: src,
      tgt: o.tgt,
      left: 2,
      at: 'end',
      conds: cs,
      t: Date.now()
    });
    hooked = true;
  }
  /* NT-110 (Nutzertest 25.12.): Zustände ohne Zauber endeten nur bei «bis zum Beginn deines nächsten Zuges» von selbst */
  const dur = nvOwn(COND_DUR, o.dur) ? COND_DUR[o.dur] : null;
  if (!hooked && dur && (cs.length || o.fx)) {
    effects.push({
      id: effUid(),
      name: o.label,
      src: src,
      tgt: o.tgt,
      ...dur,
      ...(o.dur === 'min' && AB_KEY[o.ab] ? { save: { ab: AB_KEY[o.ab], dc: o.dc, when: 'end' } } : {}),
      conds: cs,
      ...(o.fx && !cs.length ? { note: o.fx } : {}),
      /* Aderbann: endet mit der Konzentration des Blutwebers */
      ...(o.spell === 'bwbann' ? { spell: o.spell, conc: true } : {}),
      t: Date.now()
    });
    hooked = true;
  }
  saveCombat(
    Object.assign({}, c, {
      effects,
      npcs:
        hooked || !cs.length
          ? c.npcs
          : (c.npcs || []).map((x) =>
              x.id === n.id ? Object.assign({}, x, { cond: [...new Set((x.cond || []).concat(cs))] }) : x
            ),
      t: Date.now(),
      log: clog(c, n.name + ': ' + o.label + (what ? ' – ' + what : ''))
    })
  );
  return S.combat !== c; /* unverändert: nicht gespeichert (z. B. Stand nach dem Wiederverbinden noch unvollständig) */
}

/* ---- 2. Zustand des Ziels beim Gegnerangriff ---- */
function tgtState(k) {
  let conds = [],
    dodge = false,
    reck = false,
    name = '';
  if (k === 'me' || k === 'p:' + UID) {
    const ch = cur();
    if (ch) {
      conds = (ch.play.cond || []).filter((x) => COND[x]);
      dodge = !!(ch.play.fx || {}).dodge;
      reck = !!(ch.play.fx || {}).reckless;
      name = ch.name;
    }
  } else if (k && k.startsWith('p:')) {
    const p = (S.table || {})[k.slice(2)] || {};
    conds = (p.cond || []).map(condKeyOf).filter(Boolean);
    dodge = !!p.dodge;
    reck = p.reck === true;
    name = p.char || '';
  }
  const incap = conds.some((x) => ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].includes(x));
  const adv = conds
    .filter((x) => ['blinded', 'paralyzed', 'petrified', 'restrained', 'stunned', 'unconscious'].includes(x))
    .map((x) => COND[x].name);
  const dis = [];
  if (conds.includes('invisible')) dis.push('Unsichtbar');
  if (dodge && !incap) dis.push('weicht aus');
  if (reck) adv.push('greift tollkühn an'); /* NT-46 */
  return {
    name,
    adv,
    dis,
    prone: conds.includes('prone'),
    crit5: conds.some((x) => x === 'paralyzed' || x === 'unconscious')
  };
}
/* Audit 27.12.: Nachteil, den der Angreifer selbst trägt – herausgefordert und auf jemand anderen gerichtet, Schwarmwolke,
   Ablenkung, Gedankenbruch, Druckpunkt */
function npcSelfDis(o) {
  if (!o.nid || !onlineFight()) return [];
  const tgt = o.tgt === 'me' ? 'p:' + UID : o.tgt;
  return (S.combat.effects || [])
    .filter((e) => e.tgt === 'n:' + o.nid && e.left > 0)
    .flatMap((e) =>
      /^Herausforderung/.test(String(e.name || ''))
        ? e.src !== tgt
          ? ['herausgefordert von ' + partName(e.src)]
          : []
        : /Nachteil auf ((den nächsten|alle) Angriffe?|Angriffe)|nächster Angriff mit Nachteil/.test(
              String(e.note || '')
            )
          ? [e.name]
          : []
    );
}
function npcTgtNote(o, btnsOnly) {
  if (!o || !o.tgt) return '';
  const s = tgtState(o.tgt);
  s.dis.push(...npcSelfDis(o));
  const parts = [];
  const btn = [];
  if (s.adv.length) parts.push(s.adv.join(', ') + ' → Vorteil');
  if (s.dis.length) parts.push(s.dis.join(', ') + ' → Nachteil');
  if (s.prone) parts.push('liegend → aus 1,5 m Vorteil, weiter weg Nachteil');
  if (s.crit5) parts.push('Treffer aus 1,5 m sind kritisch');
  if (!parts.length) return '';
  const both = s.dis.length && s.adv.length;
  const can = !o.re && o.nat !== undefined && !o.pair && !both;
  if (can && (s.adv.length || s.prone))
    btn.push('<button class="chip" data-act="npcRe" data-arg="adv">Mit Vorteil auswerten</button>');
  if (can && (s.dis.length || s.prone))
    btn.push('<button class="chip" data-act="npcRe" data-arg="dis">Mit Nachteil auswerten</button>');
  if (btnsOnly) return btn.join('');
  return (
    '<p class="tgtnote">⚠ ' +
    esc(s.name) +
    ': ' +
    esc(parts.join(' · ')) +
    (both ? ' – Vorteil und Nachteil heben sich auf.' : '') +
    '</p>'
  );
}
XA.npcRe = (t, a) => {
  const o = S.npcA;
  if (!o || o.re) return;
  const r2 = 1 + Math.floor(rnd() * 20);
  const n1 = o.nat;
  const keep = a === 'adv' ? Math.max(n1, r2) : Math.min(n1, r2);
  o.re = a;
  o.nat = keep;
  o.total = keep + (+o.bonus || 0);
  pushLog({
    label: o.name + ' (' + (a === 'adv' ? 'Vorteil' : 'Nachteil') + ')',
    total: o.total,
    detail:
      'zweiter W20 ' +
      r2 +
      ' · ' +
      (a === 'adv' ? 'höherer' : 'niedrigerer') +
      ' zählt: ' +
      keep +
      ' ' +
      sgn(+o.bonus || 0),
    crit: keep === 20,
    fumble: keep === 1,
    sides: 20,
    nat: keep,
    pair: [n1, r2],
    keep: keep === n1 ? 0 : 1,
    adv: a === 'adv',
    share: true
  });
  setTimeout(npcPrompt, d3fx() === 'voll' ? 950 : 150);
};
XA.npcCrit5 = () => {
  const o = S.npcA;
  if (!o) return;
  o.forceCrit = !o.forceCrit;
  npcPrompt();
};
XA.npcRider = () => {
  const o = S.npcA;
  if (!o) return;
  o.riderOn = !o.riderOn;
  npcPrompt();
};

/* Zusatzeffekt eines Monsterangriffs aus dem Merkmalstext: „Klauen: KON-Rettungswurf (SG 10) oder gelähmt“, „Biss packt (SG 13)“ */
function mobRider(mid, atk) {
  const M = BESTIARY[mid];
  if (!M || !atk) return null;
  const sens = String(M[8] || '').split(/\.\s+(?=[A-ZÄÖÜ✦])/);
  const sen = sens.find((s) => s.indexOf(atk) >= 0 && /SG\s*\d+/.test(s));
  if (!sen) return null;
  const dc = +(/SG\s*(\d+)/.exec(sen) || [])[1];
  const ab = (/(STÄ|GES|KON|INT|WEI|CHA)(?:-Rettungswurf)?[^.]{0,6}SG/.exec(sen) || [])[1];
  const txt = sen.replace(/\.$/, '').trim();
  const charge = /Sturmangriff|Anlauf|nach \d/.test(sen);
  if (!ab && /packt|packen/.test(sen))
    return { kind: 'grab', dc, conds: ['grappled'].concat(/festgesetzt/.test(sen) ? ['restrained'] : []), txt, charge };
  const fx = (sen.split(/\boder\b/)[1] || '').replace(/\.$/, '').trim();
  return {
    kind: 'save',
    ab: ab || 'KON',
    dc,
    conds: condsIn((fx || sen).replace(/\([^)]*\)/g, '')),
    /* Klammern = Sonderfall, entscheidet die SL */ fx: fx || txt.replace(/^[^:]*:\s*/, ''),
    txt,
    charge
  };
}
const riderShort = (r) =>
  r.kind === 'grab'
    ? 'packt (Entkommen SG ' + r.dc + ')'
    : r.ab +
      ' SG ' +
      r.dc +
      (r.conds && r.conds.length ? ' · ' + condNames(r.conds) : r.fx ? ' · ' + r.fx.slice(0, 30) : '');

/* ---- 3. Treffer beim eigenen Helden: Reaktionen und Hinweise ---- */
function heroRes(ch, c) {
  const out = [];
  if (!ch) return out;
  const P = ch.play || {};
  if (c.lv && c.lv('bar') && P.raging && !c.heavyArmor)
    out.push(['Wucht', 'Kampfrausch'], ['Stich', 'Kampfrausch'], ['Hieb', 'Kampfrausch']);
  if (ch.species === 'dwarf') out.push(['Gift', 'Zwergische Unverwüstlichkeit']);
  if (ch.species === 'hxgolem') out.push(['Gift', 'Werkstoffkörper']);
  if (ch.species === 'mykori') out.push(['Gift', 'Fäulnisfest']);
  if (ch.species === 'hxleaf') out.push(['Gift', 'Lebende Fasern']);
  if (ch.species === 'vesperkin') out.push(['Nekrotisch', 'Schattenerbe']);
  if (c.optSets?.find((o) => o.key === 'runes')?.active.includes('frost')) out.push(['Kälte', 'Frostrune']);
  if (c.lv && c.lv('bw') >= 5) out.push(['Nekrotisch', 'Verdichtetes Blut']);
  if (c.lv && c.lv('ma') >= 6 && c.subOf('ma') === 'alch')
    out.push(['Säure', 'Reagenzienkunde'], ['Gift', 'Reagenzienkunde']);
  if (c.lv && c.lv('ma') >= 14 && c.subOf('ma') === 'combat' && P.fx?.maSuit)
    out.push(['Wucht', 'Schlachtanzug'], ['Stich', 'Schlachtanzug'], ['Hieb', 'Schlachtanzug']);
  if (c.lv && c.lv('hxmind') >= 7) out.push(['Psychisch', 'Klarer Geist']);
  if (c.lv && c.lv('dru') >= 10 && c.subOf('dru') === 'urhaut' && typeof P.fx?.urhaut === 'string')
    out.push([P.fx.urhaut, 'Zähes Fell']);
  const sp = SPECIES[ch.species];
  if (
    sp &&
    sp.choice &&
    ch.speciesChoice &&
    /\(([^)]+)\)/.test(sp.choice.opts[ch.speciesChoice] || '') &&
    ['dragonborn', 'tiefling'].includes(ch.species)
  )
    out.push([/\(([^)]+)\)/.exec(sp.choice.opts[ch.speciesChoice])[1], sp.name]);
  return out;
}
function hasEvasion(c) {
  return !!(c.lv && (c.lv('rog') >= 7 || c.lv('mon') >= 7));
}
function shieldInfo(ch, c, h) {
  if (canAct(ch)) return null; /* NT-84: bewusstlos oder kampfunfähig gibt es keine Reaktion */
  if (ch.play.raging) return null; /* im Kampfrausch wird nicht gezaubert */
  if (!h || h.atk == null || h.nat === 20 || !c.spell || !(c.spell.byId || {}).shield || (ch.play.fx || {}).shield)
    return null;
  const s = getSpell('shield', S.hb);
  if (!s) return null;
  const lv = typeof slotLevels === 'function' ? slotLevels(c, s) : [];
  const pa = typeof pactAvail === 'function' ? pactAvail(c, s) : 0;
  if (!lv.length && !pa) return null;
  if (tLeft(ch, 'r') <= 0) return null;
  return { blocks: h.atk < c.ac + 5, lvl: lv[0], pact: !lv.length && pa ? pa : 0 };
}
/* Mantel: Nur ein tatsächlich treffender Angriff; Position bestätigt die SL. */
function silhouetteItem(ch, c, h) {
  if (!h || h.atk == null || !Number.isFinite(h.atk) || canAct(ch) || tLeft(ch, 'r') <= 0) return null;
  return (
    itemList(ch).find(
      (x) =>
        x.id === 'fc-last-silhouette' &&
        itemActive(x, ch, c) &&
        (+ch.play.res['hb_it_' + x.uid] || 0) < itemUseMax(x, c)
    ) || null
  );
}
XA.hitSilhouette = (t) => {
  const h = S.hitPend;
  if (!hitButtonOK(t, h) || !pendingOwnerOK(h, 'Mantel der letzten Silhouette')) return false;
  const ch = cur(),
    c = derive(ch, S.hb),
    x = silhouetteItem(ch, c, h);
  if (
    !x ||
    !window.confirm(
      'SL: Gibt es einen freien Ort höchstens 3 m von dir, den du siehst?\nDort tauchst du auf; der Treffer geht ins Leere.'
    )
  )
    return false;
  if (!tSpend(ch, 'r', 'Mantel der letzten Silhouette')) return false;
  const k = 'hb_it_' + x.uid;
  ch.play.res[k] = (+ch.play.res[k] || 0) + 1;
  S.hitPend = null;
  orbPrompt('');
  commitChar(ch);
  pushLog({
    cid: ch.id,
    label: 'Mantel der letzten Silhouette',
    total: 'abgewehrt',
    detail:
      'Trugbild fängt Treffer ab; kein Schaden und keine Treffer-Zusatzeffekte. Teleportation durch SL bestätigt.',
    share: true
  });
  return true;
};
function hitExtras(h, ch) {
  let c;
  try {
    c = derive(ch, S.hb);
  } catch (e) {
    return { html: '', half: '', mix: '', own: null };
  }
  const out = [];
  let half = '';
  const res = heroRes(ch, c).filter(([t]) => h.dtype && String(h.dtype).toLowerCase().indexOf(t.toLowerCase()) >= 0);
  /* R-14 (Grossaudit): «Halb» nur vorschlagen, wenn jede Schadensart des Treffers resistent ist; sonst zählt nur der Teil */
  const types = String(h.dtype || '')
    .split(/\s*(?:\+|,|\/|\bund\b|\boder\b)\s*/)
    .filter(Boolean);
  const cov = types.every((ty) => res.some(([t]) => ty.toLowerCase().includes(t.toLowerCase())));
  let mix = '';
  if (res.length && cov) half = res[0][1] + ': Resistenz gegen ' + res[0][0];
  else if (res.length)
    mix = res[0][1] + ': nur der Anteil ' + res.map(([t]) => t).join(' und ') + ' zählt halb. Den Anteil nennt die SL';
  /* NT-35: Anteile stehen in der Schadensart und ergeben den ganzen Treffer – dann rechnet die App */
  let own = null;
  const pt = types.map((x) => /^(\d+) (.+)$/.exec(x)).filter(Boolean);
  if (mix && pt.length === types.length && pt.reduce((s, m) => s + +m[1], 0) === h.amount) {
    const hit = (ty) => res.some(([t]) => ty.toLowerCase().includes(t.toLowerCase()));
    own = pt.reduce((s, m) => s + (hit(m[2]) ? Math.floor(+m[1] / 2) : +m[1]), 0);
    mix = res[0][1] + ': ' + res.map(([t]) => t).join(' und ') + ' zählt halb, zusammen ' + own;
  }
  const sh = shieldInfo(ch, c, h);
  if (sh)
    out.push(
      '<button class="btn sm ghost" data-act="hitShield"' +
        (sh.blocks ? '' : ' disabled') +
        ' title="Reaktion: +5 RK bis zu deinem nächsten Zug">🛡 Schild' +
        (sh.blocks ? ' wehrt ab (RK ' + (c.ac + 5) + ')' : ' reicht nicht') +
        '</button>'
    );
  if (c.lv && c.lv('rog') >= 5 && !canAct(ch) && (typeof tLeft !== 'function' || tLeft(ch, 'r') > 0) && h.atk != null)
    /* RK-06: zuerst das Ausweichen, dann die Resistenz (21 → 10 → 5) */
    out.push(
      '<button class="btn sm ghost" data-act="hitApply" data-arg="' +
        (half ? '0.25' : '0.5') +
        '" data-uncanny="1" title="Reaktion: Schaden eines Angriffs, den du siehst, halbieren">Unglaubliches Ausweichen' +
        (half ? ' mit Resistenz' : '') +
        ' (' +
        Math.floor(h.amount / (half ? 4 : 2)) +
        ')</button>'
    );
  if (silhouetteItem(ch, c, h))
    out.push('<button class="btn sm ghost" data-act="hitSilhouette">Mantel: Treffer abwehren (SL)</button>');
  if (h.rider) out.push('<span class="hint">Danach: ' + esc(riderShort(h.rider)) + '</span>');
  return { html: out.length ? '<div class="chips hitx">' + out.join('') + '</div>' : '', half, mix, own };
}
XA.hitShield = (t) => {
  const h = S.hitPend;
  if (!hitButtonOK(t, h) || !pendingOwnerOK(h, 'Schild')) return;
  const ch = cur();
  if (!ch) return;
  const c = derive(ch, S.hb);
  const sh = shieldInfo(ch, c, h);
  if (!sh || !sh.blocks) return;
  const n0 = S.log.length;
  S.hitPend = null;
  orbPrompt('');
  castSpell(ch, 'shield', sh.pact || sh.lvl, sh.pact ? 'pact' : 'slot');
  if (S.log.length > n0 && /\+5 RK/.test(String(S.log[0].total))) {
    pushLog({
      label: 'Schild',
      total: 'abgewehrt',
      detail: h.by + ' verfehlt ' + ch.name + ' (' + h.atk + ' gegen RK ' + (c.ac + 5) + ')',
      share: true
    });
    if (h.rider) setTimeout(() => bannerToast('Kein Zusatzeffekt', 'Der Angriff hat nicht getroffen.'), 300);
  } else {
    S.hitPend = h;
    hitPrompt(h);
  }
};
/* Zusatzeffekt nach dem Eintragen: Rettungswurf würfeln bzw. „gepackt“ übernehmen */
function riderPrompt(h) {
  const r = h.rider;
  if (!h.cid) h.cid = S.cur;
  if (!r || !S.chars[h.cid]) return;
  S.riderPend = h;
  orbPrompt(
    '<div class="pr"><b>' +
      esc(h.by) +
      ' → ' +
      esc(S.chars[h.cid].name) +
      ': ' +
      (r.kind === 'grab' ? 'Du bist gepackt' : esc(r.ab) + '-Rettungswurf SG ' + esc(r.dc)) +
      '</b><p>' +
      esc(r.txt) +
      '</p><div class="chips end">' +
      (r.kind === 'grab'
        ? '<button class="btn ghost" data-act="riderGo" data-arg="no">Nicht übernehmen</button><button class="btn" data-act="riderGo" data-arg="cond">' +
          esc(condNames(r.conds)) +
          ' setzen</button>'
        : '<button class="btn" data-act="riderGo" data-arg="roll">Rettungswurf würfeln</button>') +
      '</div></div>'
  );
}
XA.riderGo = (t, a) => {
  const h = S.riderPend;
  if (!h) return;
  if (a !== 'no' && !pendingOwnerOK(h, 'Zusatzeffekt')) return;
  S.riderPend = null;
  orbPrompt('');
  const ch = S.chars[h.cid];
  if (!ch || a === 'no') return;
  const r = h.rider;
  if (a === 'cond') return condOnMe(ch, r.conds, h.by + (r.kind === 'grab' ? ' (Entkommen SG ' + r.dc + ')' : ''));
  const c = derive(ch, S.hb);
  const k = AB_KEY[r.ab] || 'con';
  const tot = d20(c.saves[k].val, h.by + ': ' + r.ab + '-Rettungswurf (SG ' + r.dc + ')', {
    kind: 'save:' + k,
    noBoost: true
  });
  if (typeof tot !== 'number') return;
  saveSecond(ch, tot, r.dc, (n) => {
    if (n >= r.dc) setTimeout(() => bannerToast('Geschafft!', 'Kein Zusatzeffekt durch ' + h.by + '.'), 600);
    else setTimeout(() => condAsk(ch, r.conds, r.fx, h.by), d3fx() === 'voll' ? 1200 : 300);
  });
};
function condAsk(ch, conds, fx, by) {
  if (!ch || S.chars[ch.id] !== ch) return;
  const cs = (conds || []).filter((k) => COND[k]);
  S.condPend = { cid: ch.id, conds: cs, by };
  orbPrompt(
    '<div class="pr"><b>Misslungen: ' +
      esc(fx || condNames(cs)) +
      '</b><p>' +
      esc(ch.name) +
      ' · ' +
      esc(by) +
      '</p><div class="chips end"><button class="btn ghost" data-act="condGo" data-arg="no">Schliessen</button>' +
      (cs.length
        ? '<button class="btn" data-act="condGo" data-arg="yes">' + esc(condNames(cs)) + ' setzen</button>'
        : '') +
      '</div></div>'
  );
}
XA.condGo = (t, a) => {
  const p = S.condPend;
  S.condPend = null;
  orbPrompt('');
  const ch = p && S.chars[p.cid];
  if (!ch || a !== 'yes') return;
  condOnMe(ch, p.conds, p.by);
};
function condOnMe(ch, conds, by) {
  const cs = condKeys(conds);
  if (!cs.length) return;
  condAddManual(ch, cs);
  commitChar(ch);
  pushLog({ cid: ch.id, label: ch.name + ': ' + condNames(cs), total: '✦', detail: 'durch ' + by, share: true });
}
