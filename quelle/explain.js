/* ==== Erklärbare Berechnungen und Nachbessern nach dem Wurf (P07) ==== */
function explainOn() {
  return typeof hlOn === 'function' ? hlOn('rw') : false;
}
const xpl = (parts) =>
  parts && parts.length
    ? '<small class="xpl">' + esc(parts.join(' + ').replace(/\+ −/g, '− ').replace(/\+ \+/g, '+ ')) + '</small>'
    : '';
XA.explain = () => {
  hlSet('rw', !hlOn('rw'));
  render();
};
function hintBlock(c) {
  return (c.hints || []).length
    ? '<div class="notice hints" data-grp="kampf werte gear"><b>Regelhinweis' +
        (c.hints.length > 1 ? 'e' : '') +
        ':</b><ul>' +
        c.hints.map((h) => '<li>' + esc(h) + '</li>').join('') +
        '</ul></div>'
    : '';
}
/* Rechenweg eines Wurfs aus der Wurfart ableiten */
function partsFor(c, kind) {
  const k = parseKind(kind);
  if (k.type === 'init') return c.initParts;
  if (k.type === 'save' && k.ab && c.saves[k.ab]) return c.saves[k.ab].parts;
  if (k.type === 'check' && k.skill && c.skills[k.skill]) return c.skills[k.skill].parts;
  if (k.type === 'check' && k.ab)
    return [AB_K[k.ab] + ' ' + sgn(c.mod[k.ab])]
      .concat(c.lv('brd') >= 2 ? ['Alleskönner ' + sgn(Math.floor(c.pb / 2))] : [])
      .concat(c.checkParts || []);
  return null;
}

/* ---------- Nachbessern: was darf ich nach dem Wurf noch tun? ---------- */
function boostOpts(c, type) {
  const ch = c.char,
    P = ch.play;
  const o = [];
  const left = (k) => {
    const r = c.res.find((x) => x.k === k),
      u = r ? validResUsed(P, k, r.max) : null;
    return u === null ? 0 : r.max - u;
  };
  if (P.insp) o.push({ k: 'insp', label: 'Heldeninspiration: neu würfeln', how: 'reroll' });
  /* R1-02: Bardische Inspiration eines Mitspielers (erhalten über den Tisch, gilt eine Stunde) */
  if (P.binsp && Date.now() <= P.binsp.until && [6, 8, 10, 12].includes(P.binsp.d))
    o.push({
      k: 'binsp',
      label: 'Bardische Inspiration (' + P.binsp.by + ') +1W' + P.binsp.d,
      how: 'add',
      expr: '1W' + P.binsp.d
    });
  const luckyK = (c.res.find((r) => /^ft_.*_o-lucky$/.test(r.k)) || {}).k;
  if (luckyK && left(luckyK) > 0)
    o.push({ k: 'lucky', label: 'Glückskind +1W4', how: 'add', expr: '1W4', res: luckyK });
  if (type === 'check' && c.lv('fig') >= 2 && left('sw') > 0)
    o.push({ k: 'tmind', label: 'Taktischer Verstand +1W10', how: 'add', expr: '1W10', res: 'sw' });
  if (
    (type === 'attack' || (type === 'save' && S.lastRoll?.cid === ch.id)) &&
    ch.species === 'hxoculi' &&
    left('hxs_fore') > 0 &&
    !canAct(ch) &&
    (!inFight(ch) || tLeft(ch, 'r') > 0)
  )
    o.push({ k: 'hxfore', label: 'Vorausblick +1W6 (Reaktion)', how: 'add', expr: '1W6', res: 'hxs_fore' });
  if (
    type === 'save' &&
    c.lv('hxmind') >= 13 &&
    ['int', 'wis', 'cha'].includes(S.lastRoll?.ab) &&
    S.lastRoll?.cid === ch.id &&
    left('hxm_screen') > 0 &&
    !canAct(ch) &&
    (!inFight(ch) || tLeft(ch, 'r') > 0)
  )
    o.push({ k: 'hxscreen', label: 'Gedankenschirm +1W6 (Reaktion)', how: 'add', expr: '1W6', res: 'hxm_screen' });
  if (type === 'save' && c.lv('fig') >= 9 && left('ind') > 0)
    o.push({ k: 'indom', label: 'Unbeugsam: neu +' + c.lv('fig'), how: 'reroll', plus: c.lv('fig'), res: 'ind' });
  if (type === 'save' && c.lv('mon') >= 14 && left('focus') > 0)
    o.push({ k: 'dsurv', label: 'Disziplinierter Überlebender: neu (1 Fokus)', how: 'reroll', res: 'focus' });
  if ((type === 'check' || type === 'save') && c.lv('wlk') >= 6 && c.subOf('wlk') === 'fiend' && left('dol') > 0)
    o.push({ k: 'dol', label: 'Glück des Dunklen +1W10', how: 'add', expr: '1W10', res: 'dol' });
  if ((type === 'check' || type === 'attack') && c.lv('brd') >= 14 && c.subOf('brd') === 'lore' && left('insp') > 0)
    o.push({
      k: 'peerless',
      label:
        'Unvergleichliches Können +1W' +
        step(6, [
          [5, 8],
          [10, 10],
          [15, 12]
        ])(c.lv('brd')),
      how: 'add',
      expr:
        '1W' +
        step(6, [
          [5, 8],
          [10, 10],
          [15, 12]
        ])(c.lv('brd')),
      res: 'insp'
    });
  if (c.lv('rog') >= 20 && left('luck') > 0)
    o.push({ k: 'stroke', label: 'Glückstreffer: zählt als 20', how: 'twenty', res: 'luck' });
  ['W4', 'W6', 'W8', 'W10', 'W12'].forEach((d) =>
    o.push({ k: 'x' + d, label: '+1' + d, how: 'add', expr: '1' + d, ext: true })
  );
  return o;
}
/* Automatisch nach einem Wurf nur, wenn „Nachbessern anbieten“ an ist und du etwas Eigenes einsetzen kannst (Einsteiger: immer). */
function boostAuto(c, type) {
  if (typeof hlOn !== 'function') return true;
  if (!hlOn('nach')) return false;
  return (
    hlOn('tipps') ||
    boostOpts(c, type).some((x) => !x.ext) ||
    !!fcAttackItem(c.char, 'fc-fate-needle', c) ||
    !!fcAttackItem(c.char, 'fc-impossible-die', c)
  );
}
/* Nachbesserungen gelten nur für den konkreten, noch offenen Wurf. Automatisch
   ausgewertete Rettungswürfe/Initiative dürfen nicht nachträglich geändert werden. */
function boostHide() {
  const el = document.getElementById('boostBar');
  clearTimeout(showBoost.tm);
  if (el) {
    el.hidden = true;
    el.classList.remove('out');
  }
}
function boostRollOK(ch, r) {
  return !!(
    ch &&
    ch === cur() &&
    S.chars[ch.id] === ch &&
    !ch.play.dead &&
    r &&
    r === S.lastRoll &&
    r.cid === ch.id &&
    r.token &&
    !r.preview &&
    !r.noBoost &&
    !r.boostClosed &&
    ['check', 'save'].includes(r.type) &&
    Date.now() <= r.boostUntil &&
    r.turnRef === turnSt(ch) &&
    r.turnKey === turnKeyNow(ch) &&
    r.combatId === (S.combat?.active ? S.combat.id : null)
  );
}
function boostOptionOK(r, x, fumble = false) {
  return !!(r && x && (x.ext || !r.boostUsed?.[x.k]) && !(fumble && x.how === 'add'));
}
function showBoost(c, roll) {
  if (!boostRollOK(c?.char, roll)) return false;
  let el = document.getElementById('boostBar');
  if (!el) {
    el = document.createElement('div');
    el.id = 'boostBar';
    document.body.appendChild(el);
    /* Das Würfelfenster ändert seine Höhe mit Würfeln, Erklärtext und Sichtbarkeit. */
    const toast = document.getElementById('toast');
    if (toast) {
      const sync = () =>
        el.style.setProperty('--boost-toast-h', Math.ceil(toast.getBoundingClientRect().height) + 'px');
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(sync).observe(toast);
      sync();
    }
  }
  const o = boostOpts(c, roll.type).filter((x) => boostOptionOK(roll, x));
  const own = o.filter((x) => !x.ext);
  const ext = o.filter((x) => x.ext);
  const key = roll.token + ':' + roll.boostRev + ':';
  const btn = (x) =>
    '<button class="chip" data-act="boost" data-arg="' + esc(key + x.k) + '">' + esc(x.label) + '</button>';
  el.innerHTML =
    '<div class="bbh"><b>' +
    esc(roll.label) +
    ': ' +
    roll.total +
    '</b><span>Wurf verbessern</span><button class="x" data-act="boostX" data-arg="' +
    roll.token +
    '" aria-label="Wurf abschliessen">×</button></div>' +
    (own.length ? '<div class="chips">' + own.map(btn).join('') + '</div>' : '') +
    fcCheckItemHtml(c.char, roll) +
    '<div class="chips bext"><span>Zusätzliche Würfel von Verbündeten (SL-Bestätigung):</span>' +
    ext.map(btn).join('') +
    '</div>';
  el.hidden = false;
  el.classList.remove('out');
  clearTimeout(showBoost.tm);
  addHelp();
  showBoost.tm = setTimeout(
    () => {
      if (S.lastRoll === roll) boostHide();
    },
    Math.max(0, Math.min(roll.boostUntil - Date.now(), own.length || fcCheckItemHtml(c.char, roll) ? 12000 : 7000))
  );
  return true;
}
function applyBoost(ch, k, where, token, rev) {
  const r = where === 'atk' ? S.dp?.attackRoll : S.lastRoll;
  if (!ch || ch !== cur() || !pendingOwnerOK(r, 'Wurf verbessern')) return false;
  if (where === 'atk') {
    if (
      !S.dp ||
      S.dp.cid !== ch.id ||
      !damagePendingOK(S.dp, ch) ||
      !dpSameTurn(S.dp, ch) ||
      !promptOpen() ||
      r.preview ||
      (token != null && String(r.token) !== String(token))
    )
      return false;
  } else if (!boostRollOK(ch, r) || String(token) !== String(r.token) || String(rev) !== String(r.boostRev))
    return false;
  const c = derive(ch, S.hb),
    x = boostOpts(c, r.type).find((y) => y.k === k),
    P = ch.play;
  if (!boostOptionOK(r, x, where === 'atk' && S.dp.fumble)) return false;
  const needsFail = ['tmind', 'peerless', 'indom', 'dsurv', 'stroke', 'hxscreen', 'hxfore', 'binsp'].includes(k),
    refund = ['tmind', 'peerless'].includes(k);
  /* knownFail: Der SG ist bekannt und verfehlt (saveSecond) */
  if (needsFail && !r.knownFail && !window.confirm('SL: Ist der Wurf misslungen?')) return false;
  if (x.ext && where !== 'atk' && !window.confirm('SL: Darf dieser zusätzliche Würfel zu diesem Wurf dazu?'))
    return false;
  const rr = x.res && c.res.find((y) => y.k === x.res),
    used = x.res ? (rr ? validResUsed(P, x.res, rr.max) : null) : 0;
  if (x.res && (!rr || used === null || used >= rr.max)) return false;
  if (k === 'hxfore' && (!['save', 'attack'].includes(r.type) || canAct(ch) || !tSpend(ch, 'r', 'Vorausblick')))
    return false;
  if (
    k === 'hxscreen' &&
    (r.type !== 'save' || !['int', 'wis', 'cha'].includes(r.ab) || !tSpend(ch, 'r', 'Gedankenschirm'))
  )
    return false;
  let total = r.total,
    detail = '';
  if (x.how === 'add') {
    const rl = rollExpr(x.expr);
    if (rl.invalid) return false;
    total = r.total + rl.total;
    r.mod += rl.total;
    detail = x.label.replace(/^\+/, '') + ' [' + rl.total + ']';
  } else if (x.how === 'twenty') {
    total = 20 + r.mod;
    r.nat = 20;
    r.actualNat = 20;
    r.artificial = false;
    detail = 'Glückstreffer: W20 zählt als 20';
  } else {
    const n = 1 + Math.floor(rnd() * 20),
      eff = Math.max(n, r.floor || 1);
    total = eff + r.mod + (x.plus || 0);
    detail =
      x.label.split(':')[0] +
      ': neu gewürfelt W20 ' +
      n +
      (eff !== n ? ' (zählt als ' + eff + ')' : '') +
      (x.plus ? ' +' + x.plus : '') +
      ' ' +
      sgn(r.mod);
    r.nat = n;
    r.actualNat = n;
    r.artificial = false;
    r.mod += x.plus || 0;
  }
  const was = r.total;
  r.total = total;
  if (x.res && !refund) P.res[x.res] = used + 1;
  if (k === 'insp') P.insp = false;
  if (k === 'binsp') delete P.binsp;
  if (!x.ext) r.boostUsed = Object.assign({}, r.boostUsed, { [k]: true });
  r.boostRev = (r.boostRev || 0) + 1;
  pushLog({
    label: r.label + ' (nachgebessert)',
    total,
    detail: was + ' → ' + total + ' · ' + detail,
    ...(where === 'atk' && r.nat >= (r.critRange || 20) ? { crit: true } : {}),
    share: true
  });
  /* Verbrauch nur bei Erfolg: Die Frage hängt am neuen Ergebnis, kommt also danach (Ja/Nein in der App, verbucht mit der Antwort) */
  if (refund && x.res)
    ynLater(
      'SL: War der verbesserte Wurf (' + total + ') erfolgreich? Nur bei Erfolg wird die Ressource verbraucht.',
      (ok) => {
        if (ok && validResUsed(P, x.res, rr.max) === used) P.res[x.res] = used + 1;
        if (!ok)
          pushLog({
            label: r.label + ' (nachgebessert)',
            total: '↺',
            detail: 'Verbesserter Wurf nicht erfolgreich · Ressource nicht verbraucht'
          });
        commit(false);
      }
    );
  if (where === 'atk' && S.dp) {
    S.dp.total = total;
    if (x.how !== 'add') {
      S.dp.nat = r.nat;
      const cr = r.critRange || 20;
      S.dp.crit0 = !r.artificial && S.dp.nat >= cr;
      S.dp.fumble = !r.artificial && S.dp.nat === 1;
      S.dp.crit = S.dp.crit0 || (!S.dp.fumble && !!S.dp.autoCrit);
    }
    renderDmgPrompt();
  } else showBoost(c, r);
  commit(false);
  return true;
}
/* Rettungswurf mit bekanntem SG (Konzentration, Anforderung der SL, wiederholter Wurf): Er war vom Nachbessern ganz
   ausgeschlossen, obwohl Vorausblick, Heldeninspiration oder Unbeugsam genau dort gelten. Jetzt fragt die App nach einem
   Fehlschlag. Ohne passende Fähigkeit läuft alles sofort weiter wie bisher; «done» kommt immer genau einmal. */
function saveSecond(ch, total, dc, done) {
  const r = S.lastRoll;
  if (typeof total !== 'number' || total >= dc || !ch || ch !== cur() || !r || r.cid !== ch.id || r.type !== 'save')
    return done(total);
  const opts = boostOpts(derive(ch, S.hb), 'save').filter((x) => !x.ext && boostOptionOK(r, x));
  if (!opts.length) return done(total);
  const o = (S.saveBoost = { ch, r, dc, done, until: Date.now() + 60000 });
  const end = (n) => {
    if (S.saveBoost !== o) return;
    S.saveBoost = null;
    clearInterval(o.tm);
    if (document.querySelector('#prompt [data-act="saveBoost"]')) orbPrompt('');
    done(n);
  };
  o.end = end;
  /* andere Abfrage dazwischen, Held gewechselt oder keine Antwort: der gewürfelte Wert gilt */
  o.show = () => {
    orbPrompt(
      '<div class="pr"><b>Misslungen: ' +
        esc(r.total) +
        ' gegen SG ' +
        esc(dc) +
        '</b><p>Willst du den Rettungswurf verbessern?</p><div class="chips">' +
        opts
          .filter((x) => boostOptionOK(r, x))
          .map(
            (x) =>
              '<button class="btn sm" data-act="saveBoost" data-arg="' + esc(x.k) + '">' + esc(x.label) + '</button>'
          )
          .join('') +
        '</div><div class="chips end"><button class="btn ghost" data-act="saveBoost" data-arg="no">Misslungen lassen</button></div></div>'
    );
    o.shown = true;
  };
  o.tm = setInterval(() => {
    if (cur() !== ch || Date.now() > o.until) return end(r.total);
    if (!o.shown) {
      if (!promptOpen()) o.show();
    } else if (!document.querySelector('#prompt [data-act="saveBoost"]')) end(r.total);
  }, 400);
  if (!promptOpen()) o.show();
}
XA.saveBoost = (t, a, p, ch) => {
  const o = S.saveBoost;
  if (!o || ch !== o.ch) return;
  if (a === 'no') return o.end(o.r.total);
  const r = o.r;
  S.lastRoll = r;
  Object.assign(r, { noBoost: false, knownFail: true, boostClosed: false, boostUntil: Date.now() + 1000 });
  Object.assign(r, { turnRef: turnSt(ch), turnKey: turnKeyNow(ch), combatId: S.combat?.active ? S.combat.id : null });
  const ok = applyBoost(ch, a, 'roll', r.token, r.boostRev);
  r.noBoost = true;
  boostHide();
  if (!ok) return;
  if (r.total >= o.dc || !boostOpts(derive(ch, S.hb), 'save').some((x) => !x.ext && boostOptionOK(r, x)))
    return o.end(r.total);
  o.show();
};
Object.assign(XA, {
  boost: (t, a, p, ch) => {
    const [token, rev, k] = String(a || '').split(':');
    return applyBoost(ch, k, 'roll', token, rev);
  },
  boostAtk: (t, a, p, ch) => {
    const [k, token] = String(a || '').split(':');
    return applyBoost(ch, k, 'atk', token);
  },
  boostX: (t, a) => {
    if (S.lastRoll && String(S.lastRoll.token) === String(a)) {
      S.lastRoll.boostClosed = true;
      boostHide();
    }
  },
  boostOpen: (t, a, p, ch) => {
    if (!boostRollOK(ch, S.lastRoll) || String(S.lastRoll.token) !== String(a)) return;
    const tt = $('#toast');
    if (tt) tt.hidden = true;
    showBoost(derive(ch, S.hb), S.lastRoll);
  }
});

/* Fablecrown-Gegenstände: ausschliesslich an noch offene, konkrete Angriffe gebunden.
   Proben, Rettungswürfe und fremde Würfe bleiben manuell, solange kein Abschlussdialog besteht. */
function fcAttackItem(ch, id, c = derive(ch, S.hb)) {
  return itemList(ch).find(
    (x) => x.id === id && itemActive(x, ch, c) && (+ch.play.res['hb_it_' + x.uid] || 0) < itemUseMax(x, c)
  );
}
function fcDieLimit(c) {
  return [1, 2, 3, 5][itemTier(c) - 1];
}
function fcAttackItemHtml(ch, r, kind) {
  if (!ch || !r || r.preview || !r.token || r.cid !== ch.id || r.type !== 'attack' || ch.play.dead) return '';
  const c = derive(ch, S.hb),
    token = kind + ':' + r.token,
    used = r.fcUsed || {};
  let h = '';
  if (!used.needle && fcAttackItem(ch, 'fc-fate-needle', c))
    h +=
      '<button class="btn sm ghost" data-act="fcAtkNeedle" data-arg="' +
      token +
      '">Nadel: Fehlschlag neu würfeln (SL)</button>';
  if (
    !used.die &&
    r.actualNat > 1 &&
    r.actualNat < 20 &&
    r.nat > 1 &&
    r.nat < 20 &&
    fcAttackItem(ch, 'fc-impossible-die', c)
  ) {
    const lim = fcDieLimit(c),
      vals = [];
    for (let n = -lim; n <= lim; n++) if (n && r.nat + n >= 1 && r.nat + n <= 20) vals.push(n);
    if (vals.length)
      h +=
        '<label>Würfel des Unmöglichen <select id="fcAtkDelta" aria-label="W20-Ergebnis verändern"><option value="0">Änderung wählen</option>' +
        vals.map((n) => '<option value="' + n + '">' + sgn(n) + ' → ' + (r.nat + n) + '</option>').join('') +
        '</select></label><button class="btn sm ghost" data-act="fcAtkDie" data-arg="' +
        token +
        '">Ändern</button>';
  }
  return h ? '<div class="chips fc-atk-boost">' + h + '</div>' : '';
}
function fcAttackItemApply(ch, token, kind, delta) {
  if (!ch || ch !== cur() || ch.play.dead || typeof token !== 'string' || !['needle', 'die'].includes(kind))
    return false;
  const [where, id] = token.split(':');
  let p, r;
  if (where === 'weapon') {
    p = S.dp;
    if (!p || p.cid !== ch.id || !damagePendingOK(p, ch) || !dpSameTurn(p, ch)) return false;
  } else if (where === 'spell') {
    p = S.sa;
    if (!p || p.phase !== 'result' || saStale()) return false;
  } else return false;
  r = p.attackRoll;
  if (
    !r ||
    !promptOpen() ||
    !Array.from(document.querySelectorAll('#prompt [data-act=fcAtkNeedle],#prompt [data-act=fcAtkDie]')).some(
      (el) => el.dataset.arg === token && el.dataset.act === (kind === 'needle' ? 'fcAtkNeedle' : 'fcAtkDie')
    ) ||
    String(r.token) !== id ||
    r.cid !== ch.id ||
    r.preview ||
    r.type !== 'attack' ||
    r.fcUsed?.[kind]
  )
    return false;
  const c = derive(ch, S.hb),
    x = fcAttackItem(ch, kind === 'needle' ? 'fc-fate-needle' : 'fc-impossible-die', c);
  if (!x) return false;
  if (!Number.isInteger(r.nat) || r.nat < 1 || r.nat > 20) return false;
  let next,
    actual,
    artificial = false;
  if (kind === 'needle') {
    if (!window.confirm('SL: Hat der Angriff verfehlt?\nDie Nadel würfelt den W20 neu; das neue Ergebnis gilt.'))
      return false;
    next = 1 + Math.floor(rnd() * 20);
    actual = next;
  } else {
    const lim = fcDieLimit(c);
    if (
      !Number.isInteger(delta) ||
      !delta ||
      Math.abs(delta) > lim ||
      r.actualNat <= 1 ||
      r.actualNat >= 20 ||
      r.nat <= 1 ||
      r.nat >= 20 ||
      r.nat + delta < 1 ||
      r.nat + delta > 20
    )
      return false;
    next = r.nat + delta;
    actual = r.actualNat;
    artificial = true;
  }
  const k = 'hb_it_' + x.uid,
    old = r.total;
  ch.play.res[k] = (+ch.play.res[k] || 0) + 1;
  r.fcUsed = Object.assign({}, r.fcUsed, { [kind]: true });
  r.total += next - r.nat;
  r.nat = next;
  r.actualNat = actual;
  r.artificial = artificial;
  /* Eine künstliche 20 ist kein kritischer Treffer; künstliche 1 ist keine natürliche 1. */
  p.total = r.total;
  p.nat = next;
  p.fumble = !artificial && next === 1;
  p.crit0 = !artificial && next >= (r.critRange || 20);
  p.crit = p.crit0 || (!p.fumble && !!p.autoCrit);
  pushLog({
    cid: ch.id,
    label: r.label + ' · ' + (kind === 'needle' ? 'Nadel des Schicksals' : 'Würfel des Unmöglichen'),
    total: r.total,
    detail:
      old +
      ' → ' +
      r.total +
      ' · W20 ' +
      next +
      (artificial ? ' (verändert, kein natürlicher Wurf)' : ' (neu gewürfelt)'),
    share: true,
    crit: p.crit,
    fumble: p.fumble
  });
  commitChar(ch, false);
  if (where === 'weapon') renderDmgPrompt();
  else renderSaResult(p);
  return true;
}
Object.assign(XA, {
  fcAtkNeedle: (t, a, p, ch) => fcAttackItemApply(ch, a, 'needle'),
  fcAtkDie: (t, a, p, ch) => fcAttackItemApply(ch, a, 'die', Number(document.getElementById('fcAtkDelta')?.value))
});

/* Eigene W20-Gegenstände bei gewöhnlichen, durch die SL ausgewerteten Proben. */
function fcCheckItemHtml(ch, r) {
  if (!boostRollOK(ch, r)) return '';
  const c = derive(ch, S.hb),
    key = r.token + ':' + r.boostRev;
  let h = '';
  if (!r.fcUsed?.needle && fcAttackItem(ch, 'fc-fate-needle', c))
    h += '<button class="chip" data-act="fcCheckNeedle" data-arg="' + key + '">Nadel: Fehlschlag neu würfeln</button>';
  if (
    !r.fcUsed?.die &&
    r.actualNat > 1 &&
    r.actualNat < 20 &&
    r.nat > 1 &&
    r.nat < 20 &&
    fcAttackItem(ch, 'fc-impossible-die', c)
  ) {
    const lim = fcDieLimit(c),
      vals = [];
    for (let n = -lim; n <= lim; n++) if (n && r.nat + n >= 1 && r.nat + n <= 20) vals.push(n);
    if (vals.length)
      h +=
        '<label>Würfel des Unmöglichen <select id="fcCheckDelta" aria-label="W20-Ergebnis verändern"><option value="0">Änderung wählen</option>' +
        vals.map((n) => '<option value="' + n + '">' + sgn(n) + ' → ' + (r.nat + n) + '</option>').join('') +
        '</select></label><button class="chip" data-act="fcCheckDie" data-arg="' +
        key +
        '">Ändern</button>';
  }
  return h ? '<div class="chips fc-atk-boost">' + h + '</div>' : '';
}
function fcCheckItemApply(ch, key, kind, delta) {
  const r = S.lastRoll;
  if (
    !boostRollOK(ch, r) ||
    key !== r.token + ':' + r.boostRev ||
    !['needle', 'die'].includes(kind) ||
    r.fcUsed?.[kind]
  )
    return false;
  const c = derive(ch, S.hb),
    x = fcAttackItem(ch, kind === 'needle' ? 'fc-fate-needle' : 'fc-impossible-die', c);
  if (!x || !Number.isInteger(r.nat) || r.nat < 1 || r.nat > 20) return false;
  let n,
    actual,
    artificial = false;
  if (kind === 'needle') {
    if (!window.confirm('SL: Ist der Wurf misslungen?\nDie Nadel würfelt den W20 neu; das neue Ergebnis gilt.'))
      return false;
    n = 1 + Math.floor(rnd() * 20);
    actual = n;
  } else {
    if (
      !Number.isInteger(delta) ||
      !delta ||
      Math.abs(delta) > fcDieLimit(c) ||
      r.actualNat <= 1 ||
      r.actualNat >= 20 ||
      r.nat <= 1 ||
      r.nat >= 20 ||
      r.nat + delta < 1 ||
      r.nat + delta > 20
    )
      return false;
    if (
      !window.confirm(
        'SL: Ist dieser Wurf noch nicht ausgewertet?\nDie Folgen des Wurfs dürfen noch nicht angewendet sein.'
      )
    )
      return false;
    n = r.nat + delta;
    actual = r.actualNat;
    artificial = true;
  }
  const old = r.total,
    k = 'hb_it_' + x.uid;
  ch.play.res[k] = (+ch.play.res[k] || 0) + 1;
  r.fcUsed = Object.assign({}, r.fcUsed, { [kind]: true });
  r.nat = n;
  r.actualNat = actual;
  r.artificial = artificial;
  r.total = Math.max(n, r.floor || 1) + r.mod;
  r.boostRev++;
  pushLog({
    cid: ch.id,
    label: r.label + ' · ' + (kind === 'needle' ? 'Nadel des Schicksals' : 'Würfel des Unmöglichen'),
    total: r.total,
    detail:
      old +
      ' → ' +
      r.total +
      ' · W20 ' +
      n +
      (artificial ? ' (verändert)' : ' (neu gewürfelt)') +
      (n < (r.floor || 1) ? ' · Verlässliches Talent' : ''),
    share: true
  });
  commitChar(ch, false);
  showBoost(derive(ch, S.hb), r);
  return true;
}
Object.assign(XA, {
  fcCheckNeedle: (t, a, p, ch) => fcCheckItemApply(ch, a, 'needle'),
  fcCheckDie: (t, a, p, ch) => fcCheckItemApply(ch, a, 'die', Number(document.getElementById('fcCheckDelta')?.value))
});
