/* ---------- Schaden mit Rettungswurf des Ziels: erst den Ausgang klären, dann würfeln ----------
   Zauber (Feuerball, Heilige Flamme …), andauernde Zauber (Blitz herbeirufen …) und Fähigkeiten (Odemwaffe …).
   Ablauf wie beim Angriff: Die Ziele würfeln (Spielleitung), der Wirker wählt „misslungen“, „geschafft“ oder „mehrere Ziele“.
   Bei „geschafft“ halbiert sich der Schaden (abgerundet) – oder entfällt, wenn der Effekt keinen halben Schaden kennt. */
const SAVE_AREA_LIMIT = {
  moonbeam: 40,
  'spirit-guardians': 40,
  'black-tentacles': 40,
  weird: 40,
  'acid-splash': 40,
  'word-of-radiance': 40,
  'burning-hands': 40,
  thunderwave: 40,
  'arms-of-hadar': 40,
  shatter: 40,
  fireball: 40,
  'lightning-bolt': 40,
  'call-lightning': 40,
  'ice-storm': 40,
  'wind-wall': 40,
  'wall-of-fire': 40,
  'cone-of-cold': 40,
  'flame-strike': 40,
  'insect-plague': 40,
  cloudkill: 40,
  'circle-of-death': 40,
  'chain-lightning': 4,
  'fire-storm': 40,
  'freezing-sphere': 40,
  sunbeam: 40,
  sunburst: 40,
  'vitriolic-sphere': 40,
  'meteor-swarm': 40,
  'incendiary-cloud': 40,
  'blade-barrier': 40,
  'wall-of-ice': 40,
  'wall-of-thorns': 40
};
function damageTableTargets() {
  return onlineFight() ? order().filter((x) => x.npc && Number.isSafeInteger(x.hp) && x.hp > 0) : [];
}
/* V1 (PO 24.12.): betroffene Gegner ankreuzen statt je Gegner eine Liste zu öffnen */
function areaPick(id, x, on) {
  return (
    '<label class="sv-pick"><input type="checkbox" id="' +
    id +
    '"' +
    (on ? ' checked' : '') +
    '><span>' +
    esc(x.name) +
    '</span></label>'
  );
}
/* NT-71: Ziele, die der Spieler an die SL meldet – auch «Gegner ohne Werte» (die SL entscheidet dort von Hand) */
const slFoes = () => (onlineFight() ? order().filter((x) => x.npc && !x.ally && !(x.hpMax && +x.hp <= 0)) : []);
function svAreaRender(o) {
  const targets = (o.slArea ? slFoes() : damageTableTargets()).filter(
    (x) => !ongoingAlready(cur(), o.ongoingId, x.key)
  );
  if (!targets.length) {
    bannerToast('Keine neuen Ziele', 'Alle verfügbaren NSC wurden in diesem Zug bereits ausgewertet.');
    return false;
  }
  o.areaKeys = targets.map((x) => x.key);
  /* Nutzertest 15.12. (Runde 2): Flächenzauber mit SL am Tisch – Spieler wählt nur die betroffenen Gegner,
     die SL würfelt deren Rettungswürfe (je Ziel eine Anfrage mit RW/SG, wie beim Einzelziel) */
  if (o.slArea) {
    orbPrompt(
      '<div class="pr resolution-card sv-area"><b>' +
        esc(o.label) +
        ': ' +
        esc(o.ab) +
        '-Rettungswurf SG ' +
        o.dc +
        '</b><p>Wen trifft es (höchstens ' +
        Math.min(o.areaMax, 25) +
        ')? Die Rettungswürfe macht die SL.</p><div class="sv-area-list">' +
        targets.map((x, i) => areaPick('svArea' + i, x, x.key === o.tgt)).join('') +
        '</div><div class="chips end"><button class="link" data-act="svRes" data-arg="none">Ohne Schaden weiter</button><button class="btn" data-act="svRes" data-arg="areaSl">Schaden würfeln (' +
        esc(o.expr.replace(/-/g, '−')) +
        ') – an die SL</button></div></div>',
      { noRoll: true }
    );
    resolutionStamp(o, 'svRes');
    return true;
  }
  orbPrompt(
    '<div class="pr resolution-card sv-area"><b>' +
      esc(o.label) +
      ' · ' +
      esc(o.ab) +
      '-RW SG ' +
      o.dc +
      '</b><p>SL: betroffene NSC und Rettungswürfe bestätigen. Ein Schadenswurf für alle ausgewählten Ziele. Digitale RW für bekannte Monster; Sonderregeln und Zustandsimmunität durch SL. Andere Ziele manuell.</p><div class="sv-area-list">' +
      targets
        .map(
          (x, i) =>
            '<label class="sv-area-row"><span>' +
            esc(x.name) +
            '</span><select id="svArea' +
            i +
            '"><option value="">Nicht betroffen</option><option value="fail">Misslungen</option>' +
            (o.failConds?.length ? '<option value="failNoCond">Misslungen · kein Zustand (SL)</option>' : '') +
            '<option value="ok">Geschafft</option>' +
            npcSaveOptions(x.key, o.ab) +
            '</select></label>'
        )
        .join('') +
      '</div><div class="chips end"><button class="btn ghost" data-act="svRes" data-arg="back">Zurück</button>' +
      (targets.some((x) => npcSaveOptions(x.key, o.ab))
        ? '<button class="btn ghost" data-act="svRes" data-arg="areaRoll">Digitale RW vorab</button>'
        : '') +
      '<button class="btn" data-act="svRes" data-arg="areaGo">Schaden auswerten</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'svRes');
  return true;
}
function svAreaSelection(o) {
  const selected = (o.areaKeys || []).map((key, i) => ({ key, save: $('#svArea' + i)?.value })).filter((x) => x.save);
  const live = new Set(damageTableTargets().map((x) => x.key));
  if (
    !selected.length ||
    selected.length > o.areaMax ||
    selected.some(
      (x) =>
        !live.has(x.key) ||
        ongoingAlready(cur(), o.ongoingId, x.key) ||
        (!['ok', 'fail', ...(o.failConds?.length ? ['failNoCond'] : [])].includes(x.save) &&
          !npcSaveCan(x.key, o.ab, x.save))
    )
  ) {
    bannerToast('Ziele prüfen', 'Wähle gültige Ziele (höchstens ' + o.areaMax + ').');
    return null;
  }
  return selected;
}
function svAreaApply(o, targets, full, half, parts) {
  const step = (i) => {
    if (i >= targets.length || cur()?.id !== o.cid || !resolutionCurrent(o)) return;
    const x = targets[i],
      amt = x.save !== 'ok' ? full : o.half ? half : 0;
    const n = damageTableTargets().find((n) => n.key === x.key);
    if (!n || amt <= 0) return step(i + 1);
    const ps = parts
      ? parts.map((p) => ({ ...p, amount: x.save === 'ok' ? Math.floor(p.amount / 2) : p.amount }))
      : null;
    applyPrompt(
      x.key,
      amt,
      o.label,
      '',
      () => step(i + 1),
      ps ? { parts: ps } : Array.isArray(o.types) ? { manual: true } : null,
      o.type
    );
  };
  step(0);
}
function missileAsk(ch, n, label, tail) {
  const targets = damageTableTargets();
  if (!targets.length) return false;
  const o = { ...resolutionRef(ch), late: true, missiles: n, label, tail, keys: targets.map((x) => x.key) };
  S.sv = o;
  orbPrompt(
    '<div class="pr resolution-card sv-area"><b>' +
      esc(label) +
      ' · ' +
      n +
      ' Geschosse</b><p>Verteile ' +
      n +
      ' Geschosse auf Ziele, die du siehst.</p><div class="sv-area-list">' +
      targets
        .map(
          (x, i) =>
            '<div class="sv-area-row misr"><label for="missile' +
            i +
            '">' +
            esc(x.name) +
            '</label><div class="stepper"><button type="button" data-act="misStep" data-arg="' +
            i +
            ':-1" aria-label="ein Geschoss weniger auf ' +
            esc(x.name) +
            '">−</button><input type="number" min="0" max="' +
            n +
            '" step="1" value="' +
            (x.key === S.tgt ? n : 0) +
            '" inputmode="numeric" id="missile' +
            i +
            '"><button type="button" data-act="misStep" data-arg="' +
            i +
            ':1" aria-label="ein Geschoss mehr auf ' +
            esc(x.name) +
            '">+</button></div></div>'
        )
        .join('') +
      '</div><div class="chips end"><button class="btn ghost" data-act="svRes" data-arg="missileManual">Nur würfeln</button><button class="btn" data-act="svRes" data-arg="missileGo">Geschosse auswerten</button></div></div>',
    { noRoll: true }
  );
  resolutionStamp(o, 'svRes');
  return true;
}
/* −/+ statt Zahlentastatur; höchstens so viele Geschosse, wie es gibt (vom gewählten Ziel wird abgezogen) */
XA.misStep = (t, a) => {
  const o = S.sv;
  if (!o || !o.missiles || !Array.isArray(o.keys)) return;
  const [i, d] = String(a).split(':').map(Number);
  const f = o.keys.map((_, j) => document.getElementById('missile' + j));
  if (!f[i] || ![1, -1].includes(d)) return;
  const v = f.map((x) => Math.max(0, +(x ? x.value : 0) || 0));
  if (v[i] + d < 0) return;
  if (d > 0 && v.reduce((s, x) => s + x, 0) >= o.missiles) {
    const j = v.findIndex((x, k) => k !== i && x > 0);
    if (j < 0) return;
    f[j].value = v[j] - 1;
  }
  f[i].value = v[i] + d;
};
function missileRoll(n, label, tail) {
  const r = rollExpr(n + 'W4+' + n);
  pushLog({
    label: label + ' · ' + n + ' Pfeile',
    groups: r.groups,
    total: r.total,
    detail:
      r.detail +
      ' · je Pfeil 1W4+1 Energieschaden, treffen automatisch; Schild verhindert den Schaden' +
      (tail ? ' · ' + tail : ''),
    sides: 4,
    nat: r.total
  });
  return r;
}
function missileResolve(o, a) {
  if (!['missileManual', 'missileGo'].includes(a)) return;
  const selected = o.keys.map((key, i) => ({
    key,
    n: Number($('#missile' + i)?.value),
    raw: $('#missile' + i)?.value
  }));
  const total = selected.reduce((s, x) => s + x.n, 0);
  if (
    a === 'missileGo' &&
    (total > o.missiles ||
      total < 1 ||
      selected.some(
        (x) =>
          x.raw === '' ||
          !Number.isSafeInteger(x.n) ||
          x.n < 0 ||
          x.n > o.missiles ||
          (x.n && !damageTableTargets().some((t) => t.key === x.key))
      ))
  ) {
    bannerToast('Geschosse prüfen', 'Verteile höchstens ' + o.missiles + ' Geschosse auf verfügbare Ziele.');
    return;
  }
  S.sv = null;
  orbPrompt('');
  const r = missileRoll(o.missiles, o.label, o.tail);
  if (a === 'missileManual') return;
  const dice = r.groups?.[0]?.rolls;
  if (!Array.isArray(dice) || dice.length !== o.missiles) {
    bannerToast('Physische Würfel', 'Einzelgeschosse bitte manuell zuordnen.');
    return;
  }
  let offset = 0;
  const list = selected
    .filter((x) => x.n)
    .map((x) => {
      const amount = dice.slice(offset, offset + x.n).reduce((s, v) => s + v + 1, 0);
      offset += x.n;
      return { ...x, amount };
    });
  const step = (i) => {
    if (i >= list.length || cur()?.id !== o.cid || !resolutionCurrent(o)) return;
    const x = list[i];
    if (!damageTableTargets().some((t) => t.key === x.key)) return step(i + 1);
    applyPrompt(x.key, x.amount, o.label, '', () => step(i + 1), null, 'Energie');
  };
  step(0);
}
/* Zustände nach bestätigtem Misserfolg, getrennt von Schadensresistenzen. Die SL kann bei Zustandsimmunität nur Schaden wählen. */
const SPELL_FAIL_EFFECT = {
  sunbeam: { conds: ['blinded'], name: 'Sonnenstrahl: blind', left: 1, at: 'start' },
  sunburst: { conds: ['blinded'], name: 'Sonnenexplosion: blind', left: 10, at: 'start', repeat: true },
  'black-tentacles': {
    conds: ['restrained'],
    name: 'Schwarze Tentakel: festgesetzt',
    parent: true,
    note: 'STÄ (Athletik) als Aktion; bei Erfolg Effekt auf dem Ziel beenden.'
  },
  weird: {
    conds: ['frightened'],
    name: 'Grauen: verängstigt',
    parent: true,
    repeat: true,
    note: 'Am Zugende WEI-RW; bei Misserfolg 5W10 psychischer Schaden.'
  }
};
function saveFailEffect(o, key) {
  if (!o.failConds?.length || !onlineFight() || !UID || !tgtNpc(key)) return;
  const ch = cur(),
    cfg = SPELL_FAIL_EFFECT[o.failEffect || 'sunbeam'];
  if (!cfg) return;
  const c = S.combat,
    src = 'p:' + UID,
    spell = (o.failEffect || 'sunbeam') + '-' + cfg.conds[0].replace('blinded', 'blind');
  const root =
    cfg.parent && (c.effects || []).find((e) => e.id === ch.play.concEff && e.spell === o.failEffect && e.src === src);
  if (cfg.parent && !root) {
    bannerToast('Effekt fehlt', 'Zustand durch SL verwalten.');
    return;
  }
  const old = (c.effects || []).find(
    (x) => x.spell === spell && x.src === src && x.tgt === key && (!root || x.parent === root.id)
  );
  const effects = (c.effects || []).filter((x) => x.id !== old?.id);
  effects.push({
    id: old?.id || effUnique(effects),
    name: cfg.name,
    spell,
    src,
    tgt: key,
    left: root ? root.left : cfg.left,
    at: cfg.at || 'start',
    conds: condKeys(o.failConds),
    ...(root ? { parent: root.id } : {}),
    ...(cfg.repeat ? { save: { ab: AB_KEY[o.ab], dc: o.dc, when: 'end' } } : {}),
    ...(cfg.note ? { note: cfg.note } : {}),
    t: Date.now()
  });
  effSave({ effects });
}

/* B-01 (Grossaudit): Ohne gewähltes Ziel verpuffte der Schaden still – die SL erfuhr nichts davon. Im Kampf am Tisch fragt die
   App deshalb nach. cb(key) mit dem Ziel, '' für «ohne Ziel», 'multi' für mehrere Gegner (nur mit opt.multi).
   Rückgabe false: nichts zu fragen (kein Kampf, kein lebender Gegner). */
function dmgTgtAsk(title, cb, opt = {}) {
  const ch = cur();
  if (!ch || !onlineFight() || outgoingResolutionOpen()) return false;
  const foes = order().filter(
    (x) => x.npc && !x.ally && !(x.hpMax && +x.hp <= 0) && ![].concat(opt.not || []).includes(x.key)
  );
  if (!foes.length) return false;
  /* gewürfelter Schaden darf wie bei Waffen auch nach einem Zugwechsel noch zugeteilt werden (GK05-T08) */
  const o = (S.tgtAsk = {
    ...resolutionRef(ch),
    late: true,
    ...(opt.rolled ? { weaponDamage: true, owner: ch, localFight: !!ch.play.localFight } : {}),
    keys: foes.map((x) => x.key),
    multi: !!opt.multi && foes.length > 1,
    title,
    cb
  });
  orbPrompt(
    '<div class="pr resolution-card"><b>' +
      esc(title) +
      '</b><p>Welchen Gegner trifft es?</p><div class="chips">' +
      foes
        .map((x, i) => '<button class="btn sm" data-act="tgtAsk" data-arg="' + i + '">' + esc(x.name) + '</button>')
        .join('') +
      '</div><div class="chips end">' +
      (o.multi ? '<button class="btn sm ghost" data-act="tgtAsk" data-arg="multi">Mehrere Gegner</button>' : '') +
      '<button class="link" data-act="tgtAsk" data-arg="none">Anderes oder kein Ziel</button></div></div>'
  );
  resolutionStamp(o, 'tgtAsk');
  return true;
}
XA.tgtAsk = (t, a) => {
  const o = S.tgtAsk;
  if (!o || !resolutionButtonOK(t, o, 'tgtAsk') || !resolutionLive('tgtAsk', 'tgtAsk') || !pendingOwnerOK(o, o.title))
    return;
  const key = a === 'none' ? '' : a === 'multi' && o.multi ? 'multi' : o.keys[+a];
  if (key === undefined) return;
  S.tgtAsk = null;
  orbPrompt('');
  o.cb(key);
};

XA.hxSpreadGo = (t, a) => {
  const o = S.hxSpreadPend,
    ch = cur();
  if (
    !o ||
    !resolutionButtonOK(t, o, 'hxSpreadGo') ||
    !resolutionLive('hxSpreadPend', 'hxSpreadGo') ||
    !pendingOwnerOK(o, 'Übertragung')
  )
    return false;
  const done = () => {
    S.hxSpreadPend = null;
    orbPrompt('');
  };
  if (a !== 'ok') {
    done();
    return true;
  }
  const c = derive(ch, S.hb),
    max = hxBlightSpreadMax(ch, c),
    keys = o.keys.filter((k, i) => $('#hxSpr' + i)?.checked),
    move = !!$('#hxSprMove')?.checked;
  if (!keys.length || keys.length > max || (move && keys.length !== 1)) {
    bannerToast(
      'Übertragung',
      move
        ? 'Zum Versetzen genau ein Ziel ankreuzen.'
        : max > 1
          ? 'Ein oder zwei Ziele ankreuzen.'
          : 'Genau ein Ziel ankreuzen.'
    );
    return false;
  }
  const plan = hxBlightSpreadPlan(ch, c, o.source, keys, move);
  if (!plan) return false;
  if (!o.free && !tSpend(ch, 'b', 'Übertragung')) return false;
  done();
  hxBlightSpreadRun(ch, c, plan);
  commitChar(ch, false);
  if (S.dmgQ?.length) dmgReqFlush();
  return true;
};

function saveDmg(o) {
  if (
    !o ||
    typeof o.expr !== 'string' ||
    typeof o.label !== 'string' ||
    typeof o.ab !== 'string' ||
    !Number.isInteger(o.dc) ||
    o.dc < 1 ||
    o.dc > 40
  )
    return false;
  if (outgoingResolutionOpen()) {
    bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
    return false;
  }
  if (o.tgt === undefined) o.tgt = S.tgt || '';
  if (
    !o.tgt &&
    !o.tgtAsked &&
    /* NT-32 (Nutzertest 24.12.): Mondstrahl und andere Dauerzauber fragten nie nach dem Ziel, der Schaden war weg */
    /* NT-67: Dauerzauber ohne Zusatzwirkung (Geisterwächter) nehmen gleich das Fenster zum Ankreuzen */
    (o.ongoingId ? S.meta?.dm && !isDM() && !!o.failConds?.length : !o.areaMax) &&
    dmgTgtAsk(
      o.label + ' (' + o.ab + '-Rettungswurf SG ' + o.dc + ')',
      (k) => {
        o.tgtAsked = true;
        if (k === 'multi') o.areaMax = 25;
        else o.tgt = k;
        saveDmg(o);
      },
      { multi: !o.failConds?.length && !o.ongoingId }
    )
  )
    return true;
  if (ongoingAlready(cur(), o.ongoingId, o.tgt)) o.tgt = '';
  Object.assign(o, resolutionRef(cur()), { late: true });
  S.sv = o;
  const tn = typeof tgtNpc === 'function' ? tgtNpc(o.tgt) : null;
  const ok = o.half ? 'halber Schaden' : 'kein Schaden';
  /* Nutzertest 15.12. (PO: Gegner sind Sache der SL): mit SL am Tisch würfelt sie den Rettungswurf des Gegners.
     Der Spieler würfelt nur den Schaden; die Anfrage trägt RW und SG, die SL wählt Voll (misslungen) oder Halb/0 (geschafft). */
  o.slSv = !!(
    S.meta?.dm &&
    !isDM() &&
    onlineFight() &&
    tn &&
    !tn.ally &&
    !o.failConds?.length &&
    !o.areaMax &&
    !o.ongoingId
  );
  o.slArea = !!(
    !o.slSv &&
    S.meta?.dm &&
    !isDM() &&
    onlineFight() &&
    o.areaMax &&
    !o.failConds?.length &&
    slFoes().length
  );
  if (o.slArea) {
    /* NT-85: alle Ziele in diesem Zug schon ausgewertet – vorher öffnete danach das alte Fenster ohne Ziel */
    if (!svAreaRender(o)) S.sv = null;
    return true;
  }
  if (o.slSv) {
    orbPrompt(
      '<div class="pr svp resolution-card"><b>' +
        esc(o.label) +
        ': ' +
        esc(o.ab) +
        '-Rettungswurf SG ' +
        o.dc +
        '</b><p>Die SL würfelt den Rettungswurf von ' +
        esc(tn.name) +
        ' und trägt ein. Geschafft: ' +
        ok +
        '.</p><div class="chips end"><button class="link" data-act="svRes" data-arg="none">Ohne Schaden weiter</button><button class="btn" data-act="svRes" data-arg="sl">Schaden würfeln (' +
        esc(o.expr.replace(/-/g, '−')) +
        ') – an die SL</button></div></div>'
    );
    resolutionStamp(o, 'svRes');
    return true;
  }
  orbPrompt(
    '<div class="pr svp resolution-card"><b>' +
      esc(o.label) +
      ': ' +
      esc(o.ab) +
      '-Rettungswurf SG ' +
      o.dc +
      '</b>' +
      '<p>Zuerst ' +
      (tn ? 'würfelt ' + esc(tn.name) : 'würfeln die Ziele') +
      ' den Rettungswurf. Geschafft: ' +
      ok +
      '. ' +
      slTag() +
      '</p>' +
      '<div class="chips end"><button class="btn ghost" data-act="svRes" data-arg="ok">Geschafft – ' +
      ok +
      '</button><button class="btn" data-act="svRes" data-arg="fail">Misslungen – ' +
      esc(o.expr.replace(/-/g, '−')) +
      '</button></div>' +
      '<div class="chips end svx">' +
      (npcSaveCan(o.tgt, o.ab, 'roll')
        ? '<button class="btn sm ghost" data-act="svRes" data-arg="roll"' +
          (o.singleRolled ? ' disabled' : '') +
          '>' +
          (o.singleRolled
            ? 'Digitaler RW: ' + (o.singleRolled.save === 'ok' ? 'geschafft' : 'misslungen')
            : 'Digitalen RW würfeln') +
          '</button>'
        : '') +
      (o.failConds?.length
        ? '<button class="btn sm ghost" data-act="svRes" data-arg="failNoCond">Misslungen · nur Schaden (SL)</button>'
        : '') +
      (o.areaMax && damageTableTargets().length
        ? '<button class="btn sm ghost" data-act="svRes" data-arg="area">NSC einzeln auswählen</button>'
        : '') +
      '<button class="link" data-act="svRes" data-arg="multi" title="Einmal würfeln, Ergebnis für beide Fälle anzeigen">Mehrere Ziele, verschieden</button><button class="link" data-act="svRes" data-arg="none">Ohne Schaden weiter</button></div></div>'
  );
  resolutionStamp(o, 'svRes');
  return true;
}
/* Heimsuchung: ein Schadenswurf, bis zu drei individuelle SL-Rettungswürfe. */
function hxWaveAsk(ch, c) {
  const r = c.res.find((x) => x.k === 'hxb_wave'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null,
    l = c.lv('hxblight');
  if (
    !onlineFight() ||
    !r ||
    u === null ||
    u >= r.max ||
    canAct(ch) ||
    offTurn() ||
    (rule('strict') && tLeft(ch, 'a') <= 0)
  )
    return false;
  const targets = order().filter((x) => hxBlightTarget(x.key));
  if (!targets.length) return false;
  /* Audit 27.12. (k2, PO 24.12.): Mit SL am Tisch kreuzt der Spieler nur die Ziele an, die SL würfelt die Rettungswürfe.
     Der Name trägt den Befall mit, den ein Misserfolg auslöst (failRider). */
  if (S.meta?.dm && !isDM()) {
    if (outgoingResolutionOpen() || !tSpend(ch, 'a', 'Heimsuchung')) return false;
    ch.play.res[r.k] = u + 1;
    turnSt(ch).atk = 0;
    const ok = saveDmg({
      label: 'Heimsuchung (Befall W' + HX_DIE(l) + (l >= 20 ? ', 3 Züge)' : ')'),
      expr: (l >= 18 ? '3' : '2') + 'W' + HX_DIE(l),
      ab: 'KON',
      dc: 8 + c.pb + c.mod.con,
      half: true,
      type: 'Nekrotisch',
      areaMax: 3
    });
    commitChar(ch, false);
    return ok;
  }
  const o = { ...resolutionRef(ch), hxWave: true, keys: targets.map((x) => x.key) };
  S.sv = o;
  const opts =
    '<option value="">Kein Ziel</option>' +
    targets.map((x) => '<option value="' + esc(x.key) + '">' + esc(x.name) + '</option>').join('');
  orbPrompt(
    '<div class="pr resolution-card hx-wave"><b>Heimsuchung · KON-SG ' +
      (8 + c.pb + c.mod.con) +
      '</b><p>Bis zu drei verschiedene sichtbare Feinde in ' +
      (l >= 18 ? 12 : 9) +
      ' m. SL bestätigt Reichweite und Rettungswürfe. Eine Aktion und eine Anwendung.</p>' +
      [0, 1, 2]
        .map(
          (i) =>
            '<div class="hx-wave-row"><label>Ziel ' +
            (i + 1) +
            '<select id="hxWaveT' +
            i +
            '">' +
            opts +
            '</select></label><label>Rettungswurf<select id="hxWaveS' +
            i +
            '"><option value="">Auswählen</option><option value="fail">Misslungen</option><option value="ok">Geschafft</option></select></label></div>'
        )
        .join('') +
      '<div class="chips end"><button class="btn ghost" data-act="svRes" data-arg="none">Abbrechen</button><button class="btn" data-act="svRes" data-arg="wave">Heimsuchung auslösen</button></div></div>'
  );
  resolutionStamp(o, 'svRes');
  return true;
}
function hxWaveResolve(o, a) {
  const ch = cur();
  if (a === 'none') {
    S.sv = null;
    orbPrompt('');
    return true;
  }
  if (a !== 'wave' || !pendingOwnerOK(o, 'Heimsuchung')) return false;
  const c = derive(ch, S.hb),
    l = c.lv('hxblight'),
    r = c.res.find((x) => x.k === 'hxb_wave'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  if (!r || u === null || u >= r.max || canAct(ch) || offTurn() || (rule('strict') && tLeft(ch, 'a') <= 0))
    return false;
  const targets = [0, 1, 2]
    .map((i) => ({ key: $('#hxWaveT' + i)?.value, save: $('#hxWaveS' + i)?.value }))
    .filter((x) => x.key);
  if (
    !targets.length ||
    new Set(targets.map((x) => x.key)).size !== targets.length ||
    targets.some((x) => !o.keys.includes(x.key) || !hxBlightTarget(x.key) || !['ok', 'fail'].includes(x.save))
  ) {
    bannerToast('Heimsuchung', 'Wähle unterschiedliche lebende Feinde und bestätige jeden Rettungswurf.');
    return false;
  }
  if (!tSpend(ch, 'a', 'Heimsuchung')) return false;
  ch.play.res[r.k] = u + 1;
  turnSt(ch).atk = 0;
  S.sv = null;
  orbPrompt('');
  const result = rollExpr((l >= 18 ? '3' : '2') + 'W' + HX_DIE(l));
  if (result.invalid) return false;
  const full = Math.max(0, result.total),
    half = Math.floor(full / 2);
  pushLog({
    label: 'Heimsuchung',
    groups: result.groups,
    total: full,
    detail: result.detail + ' · nekrotisch, bei Erfolg ' + half + '; ein Wurf für alle Ziele',
    cid: ch.id
  });
  commitChar(ch, false);
  const stepWave = (i) => {
    if (i >= targets.length || cur() !== ch || !resolutionCurrent(o)) return;
    const x = targets[i];
    if (!hxBlightTarget(x.key)) return stepWave(i + 1);
    const next = () => {
      if (cur() !== ch || !resolutionCurrent(o)) return;
      if (x.save === 'fail' && hxBlightTarget(x.key)) hxBlightMark(ch, derive(ch, S.hb), x.key);
      stepWave(i + 1);
    };
    if ((x.save === 'fail' ? full : half) > 0)
      applyPrompt(x.key, x.save === 'fail' ? full : half, 'Heimsuchung', '', next, null, 'Nekrotisch');
    else next();
  };
  stepWave(0);
  return true;
}
XA.svRes = (t, a) => {
  if (S.sv?.missiles) {
    const o = S.sv;
    if (!resolutionButtonOK(t, o, 'svRes') || !resolutionLive('sv', 'svRes') || !pendingOwnerOK(o, o.label)) return;
    return missileResolve(o, a);
  }
  if (S.sv?.hxWave) {
    const o = S.sv;
    if (!resolutionButtonOK(t, o, 'svRes') || !resolutionLive('sv', 'svRes')) return false;
    return hxWaveResolve(o, a);
  }
  const o = S.sv;
  if (
    !o ||
    ![
      'none',
      'ok',
      'fail',
      'failNoCond',
      'multi',
      'area',
      'areaGo',
      'back',
      'roll',
      'areaRoll',
      'sl',
      'areaSl'
    ].includes(a) ||
    !resolutionButtonOK(t, o, 'svRes')
  )
    return;
  if (!resolutionLive('sv', 'svRes') || !pendingOwnerOK(o, 'Rettungswurf-Schaden')) return;
  if (o.slArea && a === 'none') delete o.areaKeys;
  if (a === 'areaSl') {
    if (!o.slArea || !o.areaKeys) return;
    const live = new Set(slFoes().map((x) => x.key));
    const keys = o.areaKeys.filter((k, i) => $('#svArea' + i)?.checked);
    /* GT-02: höchstens 25 Anfragen auf einmal (Verlauf und Spielerdokument tragen die letzten 30 Einträge) */
    const max = Math.min(o.areaMax, 25);
    if (!keys.length || keys.length > max || keys.some((k) => !live.has(k))) {
      bannerToast('Ziele prüfen', 'Wähle mindestens einen und höchstens ' + max + ' Gegner.');
      return;
    }
    S.sv = null;
    orbPrompt('');
    if (o.concRef && cur()?.play.conc !== o.concRef) return;
    ongoingMark(cur(), o.ongoingId, keys);
    const r = rollExpr(o.expr.replace(/−/g, '-'));
    if (r.invalid) {
      pushLog({ label: o.label, total: '✗', detail: r.detail });
      return;
    }
    r.total = Math.max(0, r.total);
    pushLog({
      label: o.label,
      cid: o.cid,
      groups: r.groups,
      total: r.total,
      detail:
        r.detail +
        ' · ' +
        o.ab +
        '-RW SG ' +
        o.dc +
        ': würfelt die SL (' +
        keys.length +
        (keys.length === 1 ? ' Ziel)' : ' Ziele)') +
        (o.type ? ' ' + o.type : '') +
        (o.tail ? ' · ' + o.tail : '')
    });
    if (r.total > 0)
      for (const k of keys)
        applyPrompt(k, r.total, o.label, '', null, null, o.type, {
          save: { ab: String(o.ab).slice(0, 12), dc: o.dc, h: o.half ? 1 : 0 }
        });
    return;
  }
  if (a === 'area') {
    if (o.areaMax) svAreaRender(o);
    return;
  }
  if (a === 'back') {
    S.sv = null;
    orbPrompt('');
    delete o.areaKeys;
    return saveDmg(o);
  }
  let area = null;
  if (a === 'areaGo' || a === 'areaRoll') {
    if (!o.areaMax || !o.areaKeys || (area = svAreaSelection(o)) === null) return;
    if (a === 'areaRoll') return npcSavePreview(o, area, 'svArea');
    area = npcSaveResolveList(o, area);
    if (!area) return;
    a = 'multi';
  } else if (o.areaKeys) return;
  if (a === 'roll') {
    if (o.singleRolled || !npcSaveCan(o.tgt, o.ab, a)) return;
    const result = npcSaveResolveList(o, [{ key: o.tgt, save: a }]);
    if (!result) return;
    o.singleRolled = result[0];
    const v = result[0].save;
    const b = document.querySelector('#prompt [data-act="svRes"][data-arg="roll"]');
    if (b) {
      b.disabled = true;
      b.textContent = 'Digitaler RW: ' + (v === 'ok' ? 'geschafft' : 'misslungen');
    }
    return;
  }
  if (a === 'failNoCond' && !o.failConds?.length) return;
  if (a === 'sl' && !o.slSv) return;
  const toSl = a === 'sl';
  if (toSl) a = 'fail';
  S.sv = null;
  orbPrompt('');
  if (o.concRef && cur()?.play.conc !== o.concRef) return;
  const tail = o.tail ? ' · ' + o.tail : '';
  if (a === 'ok' || a === 'fail' || a === 'failNoCond') {
    if (ongoingAlready(cur(), o.ongoingId, o.tgt)) return;
    ongoingMark(cur(), o.ongoingId, [o.tgt]);
    if (a === 'fail') saveFailEffect(o, o.tgt);
  }
  if (area) {
    ongoingMark(
      cur(),
      o.ongoingId,
      area.map((x) => x.key)
    );
    for (const x of area) if (x.save === 'fail') saveFailEffect(o, x.key);
  }
  if (a === 'failNoCond') {
    if (!o.failConds?.length) return;
    a = 'fail';
  }
  if (a === 'none') {
    pushLog({ label: o.label, total: '✦', detail: 'Schaden nicht gewürfelt' + tail, cid: o.cid, share: true });
    return;
  }
  if (a === 'ok' && !o.half) {
    pushLog({
      label: o.label,
      total: '0',
      detail: o.ab + '-Rettungswurf geschafft – kein Schaden' + tail,
      cid: o.cid,
      share: true
    });
    return;
  }
  const r = rollExpr(o.expr.replace(/−/g, '-'));
  if (r.invalid) {
    pushLog({ label: o.label, total: '✗', detail: r.detail });
    return;
  }
  r.total = Math.max(0, r.total);
  const m = /W(\d+)/.exec(o.expr);
  const g = /\[([\d,]+)\]/.exec(r.detail);
  const typed =
    Array.isArray(o.types) &&
    o.types.length === r.groups?.length &&
    r.groups.every((g) => g.sign === 1 && Array.isArray(g.rolls))
      ? o.types.map((type, i) => ({ type, amount: r.groups[i].rolls.reduce((sum, v) => sum + v, 0) }))
      : null;
  if (typed && o.flat > 0) typed[0].amount += o.flat; /* NT-77: fester Zuschlag zählt zur ersten Schadensart */
  const typedOK = typed && typed.reduce((sum, p) => sum + p.amount, 0) === r.total;
  const parts = typedOK ? typed : null;
  const half = parts ? parts.reduce((sum, p) => sum + Math.floor(p.amount / 2), 0) : Math.floor(r.total / 2);
  const ty = o.type ? ' ' + o.type : '';
  const partText = parts
    ? ' · ' +
      parts
        .map(
          (p) =>
            p.amount + ' ' + p.type + (a === 'ok' || a === 'multi' ? ' (halb ' + Math.floor(p.amount / 2) + ')' : '')
        )
        .join(' + ')
    : Array.isArray(o.types)
      ? ' · Physischer Gesamtwurf: Schadensarten und getrennte Rundung durch SL prüfen.'
      : '';
  const e = {
    label: o.label,
    cid: o.cid,
    groups: r.groups,
    total: r.total,
    sides: m ? +m[1] : 0,
    nat: g ? g[1].split(',').reduce((x, y) => x + +y, 0) : r.total
  };
  if (toSl) e.detail = r.detail + ' · ' + o.ab + '-RW SG ' + o.dc + ': würfelt die SL' + ty + tail;
  else if (a === 'fail') e.detail = r.detail + ' · Rettungswurf misslungen: voller Schaden' + ty + tail;
  else if (a === 'ok') {
    e.label += ' (halbiert)';
    e.total = half;
    e.detail = r.detail + ' = ' + r.total + ' · Rettungswurf geschafft: die Hälfte' + ty + tail;
  } else {
    e.total = r.total + ' / ' + (o.half ? half : 0);
    e.detail = r.detail + ' · misslungen: ' + r.total + ty + ' · geschafft: ' + (o.half ? half : 'kein Schaden') + tail;
  }
  e.detail += partText;
  if (parts) e.damageParts = parts.map((p) => ({ ...p, amount: a === 'ok' ? Math.floor(p.amount / 2) : p.amount }));
  pushLog(e);
  if (a === 'fail' && !toSl && !area && String(o.tgt || '').startsWith('n:')) failRider(o.label, o.tgt, 'p:' + UID);
  if (area) {
    svAreaApply(o, area, r.total, half, parts);
    return;
  }
  if (a !== 'multi' && typeof e.total === 'number' && e.total > 0 && o.tgt && o.tgt.startsWith('n:') && onlineFight())
    applyPrompt(
      o.tgt,
      e.total,
      o.label,
      '',
      null,
      parts ? { parts: e.damageParts } : Array.isArray(o.types) ? { manual: true } : null,
      o.type,
      toSl ? { save: { ab: String(o.ab).slice(0, 12), dc: o.dc, h: o.half ? 1 : 0 } } : {}
    );
};
/* Göttlicher Funke: Heilung oder Schaden wählen */
XA.sparkGo = (t, a) => {
  const o = S.spark,
    ch = cur();
  if (!o || !['heal', 'dmg'].includes(a) || !pendingOwnerOK(o, 'Göttlicher Funke')) return;
  S.spark = null;
  orbPrompt('');
  if (o.fightId !== (S.combat?.id || '') || o.turnRef !== turnSt(ch) || o.turnKey !== turnKeyNow(ch)) return;
  if (a === 'heal') {
    const r = rollExpr(o.expr);
    if (r.invalid) return;
    const amount = Math.max(0, r.total);
    pushLog({ label: 'Göttlicher Funke: Heilung', total: amount, detail: r.detail, cid: ch.id });
    return healPrompt(ch, amount, 'Göttlicher Funke', false);
  } else
    saveDmg({
      label: 'Göttlicher Funke',
      expr: o.expr,
      ab: 'KON',
      dc: o.dc,
      half: true,
      type: 'gleissend oder nekrotisch'
    });
};

/* Sonderzauber: je Ziel eine explizite Auswertung. Keine automatische SL-Entscheidung. */
const SPECIAL_RAYS = [
  ['Rot', 'Feuer'],
  ['Orange', 'Säure'],
  ['Gelb', 'Blitz'],
  ['Grün', 'Gift'],
  ['Blau', 'Kälte'],
  ['Indigo', 'Festsetzen'],
  ['Violett', 'Blindheit']
];
let specialSpellSeq = 0;
function specialSpellLive() {
  const o = S.specialSpell;
  if (!o) return false;
  const ch = S.chars[o.cid];
  if (
    !ch ||
    o.fightId !== (S.combat?.id || '') ||
    o.turnRef !== turnSt(ch) ||
    o.turnKey !== turnKeyNow(ch) ||
    !promptOpen() ||
    !document.querySelector('#prompt [data-act=specialSpell]')
  ) {
    S.specialSpell = null;
    return false;
  }
  return true;
}
function specialSpellStart(ch, id, dc, used) {
  S.specialSpell = {
    cid: ch.id,
    id,
    dc,
    fightId: S.combat?.id || '',
    turnRef: turnSt(ch),
    turnKey: turnKeyNow(ch),
    used,
    phase: 'choose',
    count: 0,
    tollN: derive(ch, S.hb).level >= 17 ? 4 : derive(ch, S.hb).level >= 11 ? 3 : derive(ch, S.hb).level >= 5 ? 2 : 1
  };
  specialSpellRender();
}
function specialSpellRender() {
  const o = S.specialSpell;
  if (!o) return;
  const token = ++specialSpellSeq;
  o.token = token;
  const btn = (a, label) =>
    '<button class="btn sm ghost" data-act="specialSpell" data-arg="' +
    token +
    ':' +
    a +
    '">' +
    esc(label) +
    '</button>';
  const name =
    o.id === 'prismatic-spray'
      ? 'Prismatischer Sprühregen'
      : o.id === 'toll-the-dead'
        ? 'Totenglocke'
        : 'Machtwort Töten';
  let body = '';
  if (o.phase === 'choose')
    body =
      o.id === 'toll-the-dead'
        ? '<p>Hat das Ziel bereits mindestens einen TP verloren?</p>' +
          btn('full', 'Volle TP · ' + o.tollN + 'W8') +
          btn('missing', 'TP fehlen · ' + o.tollN + 'W12')
        : o.id === 'prismatic-spray'
          ? '<p>Je Kreatur im Kegel separat: GES-Rettungswurf SG ' +
            o.dc +
            '. Die SL bestätigt das nächste noch nicht ausgewertete Ziel. Farben werden digital gewürfelt.</p>' +
            btn('fail', 'Rettungswurf misslungen') +
            btn('ok', 'Rettungswurf geschafft')
          : '<p>SL bestätigt sichtbares Ziel in Reichweite und dessen aktuelle TP.</p>' +
            btn('kill', 'Höchstens 100 TP') +
            btn('damage', 'Über 100 TP');
  else body = '<p>' + esc(o.result) + '</p>' + (o.id === 'prismatic-spray' ? btn('next', 'Nächstes Ziel') : '');
  orbPrompt(
    '<div class="pr specialspell"><b>' +
      name +
      '</b><div>' +
      body +
      '</div><div class="chips end">' +
      btn('close', 'Fertig') +
      '</div><small>Schaden, Resistenzen und Zustände manuell auf das bestätigte Ziel anwenden.</small></div>'
  );
}
function specialRayRoll() {
  const first = 1 + Math.floor(rnd() * 8);
  return first === 8 ? [1 + Math.floor(rnd() * 7), 1 + Math.floor(rnd() * 7)] : [first];
}
XA.specialSpell = (t, arg) => {
  const o = S.specialSpell;
  if (!o || !specialSpellLive() || !pendingOwnerOK(o, 'Zauberauswertung')) return;
  const [token, a] = String(arg).split(':');
  if (+token !== o.token) return;
  if (a === 'close') {
    S.specialSpell = null;
    orbPrompt('');
    return;
  }
  if (a === 'next' && o.phase === 'result' && o.id === 'prismatic-spray') {
    o.phase = 'choose';
    specialSpellRender();
    return;
  }
  if (o.phase !== 'choose') return;
  if (o.id === 'toll-the-dead' && ['full', 'missing'].includes(a)) {
    S.specialSpell = null;
    return saveDmg({
      label: 'Totenglocke',
      expr: o.tollN + 'W' + (a === 'full' ? 8 : 12),
      ab: 'WEI',
      dc: o.dc,
      half: false,
      type: 'nekrotisch'
    });
  }
  if (o.id === 'prismatic-spray' && ['ok', 'fail'].includes(a)) {
    const lines = [];
    const colors = specialRayRoll();
    o.count++;
    for (const i of colors) {
      const [color, type] = SPECIAL_RAYS[i - 1];
      let detail;
      if (i <= 5) {
        const r = rollExpr('12W6');
        if (r.invalid) return;
        detail =
          color +
          ': ' +
          (a === 'ok' ? Math.floor(r.total / 2) : r.total) +
          ' ' +
          type +
          'schaden (' +
          r.total +
          ' gewürfelt)';
      } else
        detail =
          color +
          ': ' +
          (a === 'ok'
            ? 'kein Effekt'
            : i === 6
              ? 'festgesetzt; KON am Zugende, drei Erfolge befreien, drei Misserfolge versteinern'
              : 'blind; WEI zu Beginn des nächsten Wirkerzugs, dann Blindheit endet, bei Misserfolg Ebenenwechsel');
      lines.push(detail);
    }
    o.result = 'Ziel ' + o.count + ' · ' + lines.join(' | ');
  } else if (o.id === 'power-word-kill' && ['kill', 'damage'].includes(a)) {
    if (a === 'kill') o.result = 'Ziel stirbt sofort (SL trägt Tod ein).';
    else {
      const r = rollExpr('12W12');
      if (r.invalid) return;
      o.result = r.total + ' psychischer Schaden (SL trägt Schaden ein).';
    }
  } else return;
  o.phase = 'result';
  pushLog({
    label: o.id === 'prismatic-spray' ? 'Prismatischer Sprühregen' : 'Machtwort Töten',
    total: '✦',
    detail: o.result,
    cid: o.cid,
    share: true
  });
  specialSpellRender();
};
const ELEMENTAL_TYPES = ['Blitz', 'Schall', 'Feuer', 'Kälte'];
function elementalCard(conc) {
  if (
    !Number.isInteger(conc.elementalGrade) ||
    conc.elementalGrade < 5 ||
    conc.elementalGrade > 9 ||
    !Number.isInteger(conc.elementalDC)
  )
    return '<p class="hint">Ältere Konzentration: Grad und SG manuell verwalten.</p>';
  return (
    '<div class="specialspell elementalcard"><p>Geist aktiv · Grad ' +
    conc.elementalGrade +
    ' · GES-SG ' +
    conc.elementalDC +
    '. Element einmal wählen, Auslöser und festgesetzte Kreatur durch SL bestätigen.</p>' +
    (ELEMENTAL_TYPES.includes(conc.elementalType)
      ? '<b>' +
        esc(conc.elementalType) +
        '</b><div class="chips"><button class="btn sm ghost" data-act="elementalResolve" data-arg="first">Erster Rettungswurf</button><button class="btn sm ghost" data-act="elementalResolve" data-arg="repeat">Folgerettungswurf</button></div>'
      : '<div class="chips">' +
        ELEMENTAL_TYPES.map(
          (type) =>
            '<button class="btn sm ghost" data-act="elementalChoose" data-arg="' + type + '">' + type + '</button>'
        ).join('') +
        '</div>') +
    '</div>'
  );
}
XA.elementalChoose = (t, type, p, ch) => {
  ch = cur();
  const c = ch?.play.conc;
  if (c?.id !== 'conjure-elemental' || c.elementalType || !ELEMENTAL_TYPES.includes(type)) return;
  c.elementalType = type;
  commitChar(ch);
};
XA.elementalResolve = (t, a) => {
  const ch = cur(),
    c = ch?.play.conc;
  if (
    c?.id !== 'conjure-elemental' ||
    !ELEMENTAL_TYPES.includes(c.elementalType) ||
    !Number.isInteger(c.elementalGrade) ||
    c.elementalGrade < 5 ||
    c.elementalGrade > 9 ||
    !Number.isInteger(c.elementalDC) ||
    c.elementalDC < 1 ||
    c.elementalDC > 40 ||
    !['first', 'repeat'].includes(a) ||
    promptOpen()
  )
    return;
  if (
    !(a === 'first' && slAtTable()) &&
    !confirm(
      a === 'first'
        ? 'SL: Gültiger Auslöser und Geist hält keine Kreatur fest?'
        : 'SL: Beginn des Zugs der festgesetzten Kreatur?'
    )
  )
    return;
  saveDmg({
    label: 'Elementar beschwören',
    expr: (a === 'first' ? 8 : 4) + c.elementalGrade - 5 + 'W8',
    ab: 'GES',
    dc: c.elementalDC,
    half: false,
    type: c.elementalType,
    tail: 'Bei Erfolg frei; bei Misserfolg festgesetzt. Zustände durch SL.',
    tgt: S.tgt || '',
    concRef: c
  });
};

/* Flammenkugel: Bewegung kostet eine Bonusaktion, ihre ausgelöste Wirkung nicht. */
function sphereCard(conc) {
  if (
    !Number.isInteger(conc.sphereGrade) ||
    conc.sphereGrade < 2 ||
    conc.sphereGrade > 9 ||
    !Number.isInteger(conc.sphereDC)
  )
    return '<p class="hint">Ältere Konzentration: Grad und SG manuell verwalten.</p>';
  return (
    '<div class="specialspell elementalcard"><p>Feuerkugel aktiv · Grad ' +
    conc.sphereGrade +
    ' · GES-SG ' +
    conc.sphereDC +
    '. SL bestätigt: Kreatur beendet ihren Zug innerhalb von 1,5 m oder Kugel erreicht ihr Feld. Keine zusätzliche Aktion für die Auswertung.</p><button class="btn sm ghost" data-act="sphereResolve">Ausgelösten Rettungswurf auswerten</button></div>'
  );
}
XA.sphereResolve = () => {
  const ch = cur(),
    c = ch?.play.conc;
  if (
    c?.id !== 'flaming-sphere' ||
    !Number.isInteger(c.sphereGrade) ||
    c.sphereGrade < 2 ||
    c.sphereGrade > 9 ||
    !Number.isInteger(c.sphereDC) ||
    c.sphereDC < 1 ||
    c.sphereDC > 40 ||
    promptOpen()
  )
    return;
  if (!slAtTable() && !confirm('SL: Gültiger Auslöser für dieses Ziel?')) return;
  saveDmg({
    label: 'Flammenkugel',
    expr: c.sphereGrade + 'W6',
    ab: 'GES',
    dc: c.sphereDC,
    half: true,
    type: 'Feuer',
    concRef: c
  });
};
