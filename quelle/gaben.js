/* Gabe und Kehrseite der eigenen Völker (PO 26.12.): ein starker Vorteil und ein Nachteil, der aus Körper oder Wesen kommt.
   Die Kehrseite ist reiner Text ohne Würfelabzug, die SL entscheidet. Steht bewusst nicht in SPECIES (Regeldaten).
   Aufbau: [Name, Stimmungssatz, Regel]; die Regel darf von den Werten abhängen. */
const SP_GABEN = {
  hxferrali: {
    g: [
      'Eiserner Griff',
      'Zwei Arme halten fest. Die anderen beiden haben Zeit.',
      'Gegen eine Kreatur, die du mit deinen zusätzlichen Armen gepackt hältst (Vierarmiger Griff), haben deine Angriffe Vorteil.'
    ],
    k: [
      'Vier Ärmel',
      'Kein Schmied hämmert von sich aus Platz für vier Arme.',
      'Gefundene Rüstung passt dir erst, wenn jemand sie während einer langen Rast umgearbeitet hat.'
    ]
  },
  vesperkin: {
    g: [
      'Nachtjäger',
      'Eben noch ein leerer Schatten, und schon blitzt darin deine Klinge.',
      'Nach Schattenschritt hat dein nächster Angriff in diesem Zug Vorteil.'
    ],
    k: [
      'Fern vom Feuer',
      'Die Flammen locken dich nicht. Schlaf findest du erst dort, wo ihr Schein endet.',
      'Deine lange Rast zählt nur im Dunkeln. Du schläfst also abseits vom Lagerfeuer.'
    ]
  },
  hxfey: {
    g: [
      'Schutzversprechen',
      'Ein Feenwort legt sich um die Schultern wie ein unsichtbarer Mantel.',
      (c) =>
        'Nach einer langen Rast versprichst du einem Gefährten Schutz. Bis zur nächsten darf er ' +
        c.pb +
        '-mal (ÜB) 1W6 zu einem misslungenen Rettungswurf addieren. Du würfelst dafür mit «Schutzversprechen» im Aktionsmenü, es kostet keine Aktion.'
    ],
    k: [
      'Gebundenes Wort',
      'In der Anderswelt wiegen Worte schwerer als Gold. Deine tun es überall.',
      'Ein ausgesprochenes Versprechen kannst du nicht brechen, höchstens findig auslegen.'
    ]
  },
  hxgolem: {
    g: [
      'Ruhender Kern',
      'Das Licht in deiner Brust erlischt. Dann beginnt es noch einmal zu glimmen.',
      (c) =>
        'Einmal pro langer Rast bist du bei 0 TP sofort stabil und stehst zu Beginn deines nächsten Zuges mit ' +
        (c.level + c.pb) +
        ' TP (Stufe + ÜB) wieder auf.'
    ],
    k: [
      'Schwer gebaut',
      'Wo andere schleichen, antwortet der Boden auf jeden deiner Schritte.',
      'Auf Stein und Metall hört man dich kommen. Anschleichen geht dort nur im halben Tempo oder mit Stoff um die Füsse. Im Wasser sinkst du und gehst über den Grund.'
    ]
  },
  hxbone: {
    g: [
      'Splitternde Stacheln',
      'Mit den Jahren wachsen deine Stacheln, und an jedem sitzt eine neue Spitze.',
      'Stachelwehr verursacht ab Stufe 5 2W8 und ab Stufe 11 3W8 Stichschaden, weiterhin + ÜB.'
    ],
    k: [
      'Überall eingehakt',
      'Was dich schützt, hält auch alles andere fest.',
      'Aus Netzen, Spinnweben und Dornen kannst du dich nicht herauswinden. Jemand muss dich losschneiden, notfalls du selbst.'
    ]
  },
  hxleaf: {
    g: [
      'Tiefe Wurzeln',
      'Unter der Erde reichen deine Finger weiter, als man dir ansieht.',
      'Wurzelgriff packt bis zu zwei Kreaturen in 6 m.'
    ],
    k: [
      'Winterruhe',
      'Beim ersten Frost rollen sich deine Blätter ein.',
      'Bei Frost ruhen Wurzelgriff und Lichternte, bis du dich an einem Feuer aufgewärmt hast.'
    ]
  },
  hxrift: {
    g: [
      'Lauschender Fels',
      'Jeder Tropfen, jeder Atemzug kommt zu dir zurück und erzählt, wer da steht.',
      'Echogespür startet beim Initiativewurf ohne Aktion, sofern du noch eine Nutzung hast. Es reicht 18 m und gibt dir Vorteil auf GES-Rettungswürfe.'
    ],
    k: [
      'Zu viel Himmel',
      'Über dir war immer Stein. Wo der Himmel anfängt, verschwimmt deine Welt.',
      'Bei hellem Tageslicht siehst du jenseits von 18 m nur Umrisse, ausser mit Schleier oder tiefer Kapuze.'
    ]
  },
  mykori: {
    g: [
      'Nährendes Myzel',
      'Feine weisse Fäden spinnen sich über eure Wunden, während ihr rastet.',
      (c) => 'Am Ende einer kurzen Rast heilen du und deine Gefährten je 1W6 + ' + c.pb + ' (ÜB) TP.'
    ],
    k: [
      'Ausgetrocknet',
      'Trockene Luft macht dich spröde wie altes Laub.',
      'Nach einem Tag in trockener Hitze bleibt die Sporenwolke aus, bis du dich gründlich nass machst.'
    ]
  },
  hxoculi: {
    g: [
      'Wacher als wach',
      'Zwei Augen blinzeln. Das dritte hat längst gesehen, wer da kommt.',
      'Du hast Vorteil auf Initiativewürfe.'
    ],
    k: [
      'Verräterisches Glimmen',
      'Ein Licht auf deiner Stirn, und jeder Späher weiss, wo du stehst.',
      'Benutzt du dein drittes Auge, leuchtet es. Im Dunkeln sieht man dich von weitem.'
    ]
  },
  hxsilk: {
    g: [
      'Lautlose Schwingen',
      'Deine Flügel bewegen die Luft so leise wie fallender Staub.',
      'Vorteil auf Heimlichkeit im Dämmerlicht und im Dunkeln. Die SL sagt, wann es dunkel genug ist.'
    ],
    k: [
      'Nasse Flügel',
      'Nasse Seide trägt niemanden.',
      'Nach starkem Regen oder einem Sturz ins Wasser gibt es kein Gleiten, keinen Flügelschlag und keinen Seidenstaub, bis du eine kurze Rast im Trockenen gemacht hast.'
    ]
  },
  steinblut: {
    g: [
      'Durch und durch Stein',
      'Ob Klinge, Flamme oder Blitz: Alles trifft zuerst auf Fels.',
      'Steinwerdung wirkt gegen jeden Schaden ausser psychischem.'
    ],
    k: [
      'Schwer wie Fels',
      'Der Fluss trägt Holz, Laub und Boote. Dich trägt er nicht.',
      'Du kannst nicht schwimmen, du sinkst. Durchs Wasser kommst du nur über den Grund und nur, solange dein Atem reicht.'
    ]
  },
  hxtail: {
    g: [
      'Peitschender Schwanz',
      'Alle achten auf deine Klinge. Kaum jemand achtet auf den Schwanz.',
      'Schwanzfeger braucht keine Bonusaktion, geht aber nur einmal in jedem deiner Züge.'
    ],
    k: [
      'Ehrlicher Schwanz',
      'Dein Gesicht kann lügen. Dein Schwanz hat es nie gelernt.',
      'Lügst du, zuckt dein Schwanz, ausser du hältst ihn fest oder versteckst ihn.'
    ]
  }
};
/* Als Merkmale: gk 'g' = Gabe, 'k' = Kehrseite, fl = Stimmungssatz */
function spGaben(id, c) {
  const x = Object.prototype.hasOwnProperty.call(SP_GABEN, id) ? SP_GABEN[id] : null;
  return x
    ? ['g', 'k'].map((gk) => ({
        gk,
        n: x[gk][0],
        fl: x[gk][1],
        t: typeof x[gk][2] === 'function' ? x[gk][2](c) : x[gk][2]
      }))
    : [];
}
/* Kasten mit zwei Teilen: Gabe in Gold, Kehrseite in Silber */
function medalHtml(list) {
  return list.length
    ? '<div class="medal">' +
        list
          .map(
            (f) =>
              '<section class="' +
              (f.gk === 'g' ? 'gabe' : 'kehr') +
              '"><h4><small>' +
              (f.gk === 'g' ? 'Gabe' : 'Kehrseite') +
              '</small><b>' +
              esc(f.n) +
              '</b></h4><p class="fl">' +
              esc(f.fl) +
              '</p><p class="rg">' +
              esc(f.t) +
              '</p></section>'
          )
          .join('') +
        '</div>'
    : '';
}
/* Echogespür (Höhlenwanderer): 1 Minute; beim Initiativewurf startet es von selbst, wenn eine Nutzung frei ist */
function hxEchoOn(ch, how) {
  fxSet(ch.play, 'hxEcho', true);
  tLog('Echogespür', how + '1 Minute Blindsicht 18 m und Vorteil auf GES-Rettungswürfe, solange du nicht taub bist.');
}
function hxEchoInit(ch, c) {
  if (!ch || ch.species !== 'hxrift' || ch.play.fx?.hxEcho) return;
  const r = c.res.find((x) => x.k === 'hxs_echo'),
    u = r ? validResUsed(ch.play, r.k, r.max) : null;
  if (u === null || u >= r.max) return;
  ch.play.res.hxs_echo = u + 1;
  hxEchoOn(ch, 'Lauschender Fels, ohne Aktion: ');
  commitChar(ch, false);
}
/* Ruhender Kern (Golem): bei 0 TP stabil, zu Beginn des nächsten Zuges (oder gleich nach dem Kampf) wieder auf den Beinen */
function hxCoreDown(ch, c) {
  const P = ch.play,
    r = c.res.find((x) => x.k === 'hxsp_kern'),
    u = r ? validResUsed(P, r.k, r.max) : null;
  if (u === null || u >= r.max || P.dead) return;
  P.res.hxsp_kern = u + 1;
  P.stable = true;
  P.hxCore = true;
  pushLog({
    cid: ch.id,
    label: 'Ruhender Kern',
    total: '✦',
    detail: 'Stabil bei 0 TP. Zu Beginn deines nächsten Zuges stehst du mit ' + (c.level + c.pb) + ' TP wieder auf.',
    share: true
  });
  if (!inFight(ch)) hxCoreUp(ch, c);
}
function hxCoreUp(ch, c) {
  const P = ch.play;
  if (!P.hxCore) return false;
  delete P.hxCore;
  if (P.dead || P.hp > 0) return false;
  P.ds = [0, 0];
  P.hp = Math.min(c.hpMax, c.level + c.pb);
  condEnsure(P);
  P.condManual = P.condManual.filter((k) => k !== 'prone');
  wakeUp(P);
  pushLog({
    cid: ch.id,
    label: 'Ruhender Kern',
    total: P.hp,
    detail: 'Der Kern glimmt wieder: Du bist mit ' + P.hp + ' TP wieder auf den Beinen.',
    share: true
  });
  return true;
}
/* Endet der Kampf vor dem nächsten eigenen Zug, steht der Golem gleich auf (nach dem Verbinden erst, wenn der Kampfstand da ist) */
function hxCoreAfter() {
  const ch = cur();
  if (!ch?.play.hxCore || inFight(ch) || (S.camp && S.combatSeen !== S.camp)) return;
  hxCoreUp(ch, derive(ch, S.hb));
  commitChar(ch);
}
/* Nährendes Myzel (Mykori): Am Tisch heilt jedes Gerät seinen eigenen Helden, der Mykori steht in den geteilten Tischdaten */
function myzelRest(ch, c) {
  const P = ch.play;
  if (P.dead || P.hp == null || !(P.hp < c.hpMax)) return; /* null = volle TP (noch nie verletzt) */
  const my = ch.species === 'mykori' ? [{ n: '', pb: c.pb }] : [];
  if (S.camp)
    for (const [u, p] of Object.entries(S.table || {}))
      if (u !== UID && p && !p.dead && p.species === SPECIES.mykori.name)
        my.push({ n: String(p.char || ''), pb: 2 + Math.floor((Math.max(1, Math.min(20, +p.level || 1)) - 1) / 4) });
  if (!my.length) return;
  const m = my.sort((a, b) => b.pb - a.pb)[0],
    r = rollExpr('1W6+' + m.pb),
    old = +P.hp || 0;
  if (old <= 0) {
    P.ds = [0, 0];
    wakeUp(P);
  }
  P.hp = Math.min(c.hpMax, old + r.total);
  pushLog({
    cid: ch.id,
    label: 'Nährendes Myzel',
    total: P.hp - old,
    detail: r.detail + (m.n ? ' von ' + m.n : '') + ' · TP ' + P.hp + '/' + c.hpMax,
    share: true
  });
}
