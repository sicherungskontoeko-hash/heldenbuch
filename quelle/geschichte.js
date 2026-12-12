/* ==== Geschichte: Vorgeschichte, Haken für die SL, Stärken, Schwächen, Aussehen (PO 8.12.) ====
   Gespeichert im Helden unter ch.story (Text und Listen, Längen begrenzt). Am Tisch geht ein Profil mit Geschichte und
   Werten im Spielerdokument mit (Feld «prof», playerDoc prüft es); die SL sieht es beim Helden und exportiert die ganze
   Gruppe als Textdatei für Claude oder andere KI. */
const STORY_MAX = { text: 10000, line: 200, item: 120, items: 8, sheet: 6000 };
const STORY_HOOKS = [
  ['who', 'Wer aus deinem Leben lebt noch und könnte auftauchen?'],
  ['goal', 'Was willst du erreichen?'],
  ['secret', 'Welches Geheimnis oder welchen Fehler trägst du mit dir?'],
  ['debt', 'Wem schuldest du etwas, oder wer schuldet dir etwas?'],
  ['open', 'Was darf die SL offen lassen und selbst füllen?']
];
const STORY_LOOK = [
  ['age', 'Alter'],
  ['height', 'Grösse'],
  ['weight', 'Gewicht'],
  ['eyes', 'Augen'],
  ['hair', 'Haare'],
  ['skin', 'Haut'],
  ['marks', 'Besondere Merkmale']
];
const STORY_TRAITS = [
  'Bleibt ruhig, auch wenn das Gasthaus brennt',
  'Bringt sogar Stadtwachen zum Lächeln',
  'Hält jedes Versprechen, auch die dummen',
  'Vergisst kein Gesicht und keinen Namen',
  'Teilt das letzte Stück Brot',
  'Geborener Geschichtenerzähler am Lagerfeuer',
  'Steht als Erster auf, wenn jemand Hilfe braucht',
  'Ehrlich bis zur Schmerzgrenze',
  'Findet in jeder Stadt innert einer Stunde die beste Taverne',
  'Ruhige Hände, auch wenn es tickt',
  'Spricht mit Tieren, als würden sie antworten',
  'Lässt niemanden zurück',
  'Lernt schnell: Sprachen, Lieder, Tricks',
  'Unverbesserlicher Optimist',
  'Liest Leute wie offene Bücher',
  'Hat immer einen Plan B, meistens auch C',
  'Gastfreundlich wie eine Grossmutter',
  'Weicht keinen Schritt, wenn es darauf ankommt',
  'Kocht aus drei Wurzeln und einem Pilz ein Festmahl',
  'Neugierig auf alles, was glänzt, summt oder verboten ist'
];
/* PO 12.12.: Schwächen erzeugen eine Szene, die die Runde mitnimmt, kosten Zeit, Geld oder Ansehen statt den Erfolg der
   Gruppe und kommen in fast jedem Abenteuer vor. «SL:» sagt, wann sie greifen. Dritter Wert = Gruppe im Auswahlfeld. */
const STORY_FLAWS = [
  [
    'Spinnenangst',
    'Du gehst weiter, mit gezogener Waffe und einem Fluch auf den Lippen. SL: Spinnweben, Keller, Höhlen.',
    'Ängste'
  ],
  ['Höhenangst', 'Über die Brücke kommst du, aber auf allen vieren. SL: Brücken, Mauern, Türme.', 'Ängste'],
  [
    'Angst vor Untoten',
    'Beim ersten Untoten musst du dich zwingen zu bleiben. SL: Friedhof, Gruft, Nekromant.',
    'Ängste'
  ],
  [
    'Angst vor tiefem Wasser',
    'Ins Boot steigst du nur, wenn du dich festhalten kannst. SL: Fähren, Flüsse, Schiffe.',
    'Ängste'
  ],
  [
    'Angst vor Ratten',
    'Ein Quieken im Dunkeln, und du stehst auf dem nächsten Fass. SL: Keller, Kanalisation, Lagerhaus.',
    'Ängste'
  ],
  [
    'Angst vor Schlangen',
    'Ein Rascheln im Gras, und du erstarrst mitten im Satz. SL: Sumpf, Dschungel, Tempelruinen.',
    'Ängste'
  ],
  [
    'Angst vor Gewitter',
    'Bei jedem Donner zuckst du zusammen und zählst die Sekunden. SL: Reise im Freien, Sturmnacht.',
    'Ängste'
  ],
  [
    'Angst vor engen Räumen',
    'Im Stollen wird dir die Luft knapp, und du willst nur noch raus. SL: Kriechgänge, Gruften, Verliese.',
    'Ängste'
  ],
  [
    'Angst vor Menschenmengen',
    'Auf dem vollen Markt suchst du die nächste Gasse. SL: Fest, Markt, Hinrichtung.',
    'Ängste'
  ],
  [
    'Angst vor Spiegeln',
    'Du schaust nie hinein. Wer weiss, wer zurückschaut. SL: Adelshaus, Magierturm, Spiegelsaal.',
    'Ängste'
  ],
  [
    'Angst vor Krähen',
    'Drei Krähen auf dem Dach, und der Tag ist für dich verloren. SL: Galgenhügel, Schlachtfeld, Dorfrand.',
    'Ängste'
  ],
  [
    'Angst vor Hunden',
    'Ein Bellen, und du gehst lieber den Umweg. SL: Bauernhof, Wachposten, Jagdgesellschaft.',
    'Ängste'
  ],
  ['Würfel im Blut', 'Wo gespielt wird, setzt du. SL: Taverne, Wachstube, Hafen.', 'Süchte'],
  ['Ein Becher zu viel', 'Abends wirst du gesprächig, auch über Geheimes. SL: Gasthaus, Fest.', 'Süchte'],
  ['Gefahr ist dein Rausch', 'Ein Risiko mehr geht immer. SL: jede Wahl zwischen sicher und spannend.', 'Süchte'],
  ['Kaufrausch', 'Was glänzt, willst du haben. SL: Markt, Händler, Beute.', 'Süchte'],
  ['Drückt jeden Hebel', 'Ein Hebel ohne Schild muss gezogen werden. SL: Fallen, Rätsel, Mechanik.', 'Macken'],
  [
    'Probiert alles',
    'Unbekannter Trank, seltsamer Pilz? Ein Schluck kann nicht schaden. SL: Labor, Markt, Beute.',
    'Macken'
  ],
  ['Streichelt jedes Tier', 'Auch das mit den Zähnen. SL: Wachhunde, Stall, Monsterjunges.', 'Macken'],
  ['Glücksbringer', 'Ohne Talisman gehst du nicht los. SL: Lass ihn einmal verschwinden.', 'Macken'],
  ['Sammelt Trophäen', 'Von jedem Gegner ein Andenken. SL: nach dem Kampf; nicht alle finden das gut.', 'Macken'],
  [
    'Verboten heisst interessant',
    '«Nicht öffnen» liest du als Einladung. SL: Siegel, Warnschilder, Sperrgebiet.',
    'Macken'
  ],
  [
    'Abergläubisch',
    'Schwarze Katze, verschüttetes Salz: Heute lieber nicht. SL: böses Omen kurz vor dem Aufbruch.',
    'Macken'
  ],
  ['Feinschmecker', 'Lieber hungrig als schlecht gegessen. SL: Reiseproviant, Gefängniskost, Bauernhof.', 'Macken'],
  ['Jähzorn', 'Ein falsches Wort über deine Herkunft, und der Krug fliegt. SL: Beleidigung, Verhandlung.', 'Charakter'],
  [
    'Muss das letzte Wort haben',
    'Auch beim Richter. Vor allem beim Oger. SL: Verhandlung, Verhör, Drohung.',
    'Charakter'
  ],
  ['Weiches Herz', 'Eine traurige Geschichte, und die Börse ist offen. SL: Bettler, Waisen, Betrüger.', 'Charakter'],
  [
    'Kann bei Unrecht nicht wegsehen',
    'Du stehst dazwischen, bevor du nachdenkst. SL: Strassenszene, Wachen.',
    'Charakter'
  ],
  ['Braucht Applaus', 'Jeder soll von euren Taten hören. SL: Gasthaus, Fürst, Barde.', 'Charakter'],
  [
    'Schulden bei den Falschen',
    'Ein Mann mit Narbe zählt die Tage. SL: Irgendwann bringt ein Bote einen Gruss.',
    'Vergangenheit'
  ],
  ['Steckbrief', 'In einer Stadt hängt dein Gesicht an der Mauer. SL: Stadttor, Wachen.', 'Vergangenheit'],
  [
    'Ein Rivale',
    'Jemand kann alles ein bisschen besser als du. SL: taucht dort auf, wo ihr hinwollt.',
    'Vergangenheit'
  ],
  [
    'Ein unbedachter Schwur',
    'Du hast einer Fee etwas versprochen. Was genau, weisst du nicht mehr. SL: Sie meldet sich, wann es ihr passt.',
    'Vergangenheit'
  ],
  ['Albträume', 'Jede Nacht dieselbe Gestalt, einen Schritt näher. SL: Rast, Nachtwache, Traumszene.', 'Vergangenheit']
];
/* Vorlagen zum Selberausfüllen: Wahl setzt den Anfang ins Feld «oder eigene eintragen» */
const STORY_FLAW_TPL = [
  ['Angst vor …', 'Angst vor ', 'Du gehst weiter, aber es kostet dich Überwindung. SL: Lass es ab und zu auftauchen.'],
  [
    'Süchtig nach …',
    'Süchtig nach ',
    'Ist es in der Nähe, wirst du schwach. SL: Lass es auftauchen, wenn es gerade ungünstig ist.'
  ],
  [
    'Kann nicht widerstehen: …',
    'Kann nicht widerstehen: ',
    'Du weisst, dass es keine gute Idee ist. SL: Biete es an, wenn die Gruppe es eilig hat.'
  ]
];
/* Bis 1.9.89 angebotene Schwächen: bleiben für gespeicherte Helden lesbar (Erklärsatz, Export), werden aber nicht mehr
   angeboten (PO 11.12.: «spannendere»). */
const STORY_FLAWS_OLD = [
  ['Spielsüchtig', 'Wird irgendwo gespielt, setzt man mehr, als man hat.'],
  ['Lange Finger', 'Was Fremden gehört und herumliegt, wandert in die eigene Tasche.'],
  ['Gierig', 'Für genug Gold wirkt jeder Auftrag harmlos.'],
  ['Stolz', 'Bittet nie um Hilfe, lieber scheitert man allein.'],
  ['Jähzornig', 'Eine Beleidigung, und die Hand liegt schon am Griff.'],
  ['Neugierig bis zur Dummheit', 'Jede verschlossene Tür muss geöffnet werden.'],
  ['Trinkt gern', 'Mit jedem Becher wird die Zunge lockerer.'],
  ['Vertraut zu schnell', 'Eine traurige Geschichte genügt, und man glaubt alles.'],
  ['Misstraut Obrigkeiten', 'Wachen, Richter und Adlige lügen sowieso.'],
  ['Schulden', 'Bei Leuten ohne Geduld, und sie suchen noch.'],
  ['Ein dunkles Geheimnis', 'Etwas von früher darf niemals ans Licht.'],
  ['Ein alter Feind', 'Wartet irgendwo auf die Abrechnung.'],
  ['Rachsüchtig', 'Wer einem schadet, bekommt es zurück, koste es, was es wolle.'],
  ['Vorsichtig bis zur Feigheit', 'Sucht in jedem Raum zuerst den Fluchtweg.'],
  ['Leichtsinnig', 'Erst handeln, dann denken.'],
  ['Schlechter Verlierer', 'Keine Ruhe, bis die Revanche gewonnen ist.'],
  ['Lügt aus Gewohnheit', 'Auch wenn die Wahrheit einfacher wäre.'],
  ['Schwach bei hübschen Gesichtern', 'Einem charmanten Lächeln kann man nichts abschlagen.'],
  ['Starrer Ehrenkodex', 'Lieber verlieren als unehrenhaft gewinnen.'],
  ['Familie geht vor', 'Ruft die Familie, wird alles andere unwichtig.'],
  ['Platzangst', 'In engen Gängen und Höhlen bricht der Schweiss aus.'],
  ['Albträume', 'Die Vergangenheit kommt jede Nacht zurück.'],
  ['Hochmütig', 'Schaut auf Bauern, Diener und Bettler herab.'],
  ['Kann kein Versprechen brechen', 'Auch kein erpresstes.'],
  ['Abergläubisch', 'Bei einem bösen Omen geht es keinen Schritt weiter.'],
  ['Gerechtigkeitsdrang', 'Mischt sich bei jedem Unrecht ein, auch wenn es Ärger bringt.'],
  ['Weiches Herz', 'Kann an keinem Bettler vorbeigehen, auch wenn es eine Falle ist.'],
  ['Prahlt gern', 'Auch mit Dingen, die besser geheim blieben.']
];
const STORY_LISTS = {
  traits: { label: 'Stärken', list: () => STORY_TRAITS.map((x) => [x, '']) },
  flaws: { label: 'Schwächen', list: () => STORY_FLAWS }
};
const storyText = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const storyRec = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
/* Bereinigte Kopie: nur bekannte Felder, nur Text, Längen begrenzt (auch für Daten vom Tisch) */
function storyClean(s) {
  if (!storyRec(s)) return {};
  const o = {},
    txt = storyText(s.text, STORY_MAX.text),
    link = storyText(s.link, STORY_MAX.line);
  if (txt) o.text = txt;
  if (link) o.link = link;
  for (const [k, n] of [
    ['hooks', STORY_HOOKS],
    ['look', STORY_LOOK]
  ])
    if (storyRec(s[k])) {
      const r = {};
      for (const [f] of n) {
        const v = storyText(s[k][f], STORY_MAX.line);
        if (v) r[f] = v;
      }
      if (Object.keys(r).length) o[k] = r;
    }
  for (const k of Object.keys(STORY_LISTS))
    if (Array.isArray(s[k])) {
      const L = [
        ...new Set(
          s[k]
            .filter((v) => typeof v === 'string')
            .map((v) => v.trim().slice(0, STORY_MAX.item))
            .filter(Boolean)
        )
      ].slice(0, STORY_MAX.items);
      if (L.length) o[k] = L;
    }
  return o;
}
function storyOf(ch) {
  if (!ch) return {};
  if (!storyRec(ch.story)) ch.story = {};
  return ch.story;
}
const storyDesc = (k, name) =>
  (STORY_LISTS[k].list().find(([n]) => n === name) ||
    (k === 'flaws' && STORY_FLAWS_OLD.find(([n]) => n === name)) ||
    (k === 'flaws' &&
      (STORY_FLAW_TPL.find(([, p]) => String(name).startsWith(p) && String(name).length > p.length) || []).slice(1)) ||
    [])[1] || '';
/* ---------- Bogen, Reiter «Geschichte» ---------- */
function storyInput(path, val, ph, max = STORY_MAX.line) {
  return (
    '<input type="text" data-norender data-bind="' +
    esc(path) +
    '" maxlength="' +
    max +
    '" enterkeyhint="done" autocomplete="off" placeholder="' +
    esc(ph || '') +
    '" value="' +
    esc(val || '') +
    '">'
  );
}
function storyListHtml(s, k, hint) {
  const L = Array.isArray(s[k]) ? s[k] : [],
    def = STORY_LISTS[k],
    full = L.length >= STORY_MAX.items;
  const opt = (n, v = n) => '<option value="' + esc(v) + '">' + esc(n) + '</option>';
  const free = def.list().filter(([n]) => !L.includes(n));
  const groups = [...new Set(free.map((x) => x[2] || ''))];
  let opts =
    groups.length > 1 || groups[0]
      ? groups
          .map(
            (g) =>
              '<optgroup label="' +
              esc(g) +
              '">' +
              free
                .filter((x) => (x[2] || '') === g)
                .map(([n]) => opt(n))
                .join('') +
              '</optgroup>'
          )
          .join('')
      : free.map(([n]) => opt(n)).join('');
  if (k === 'flaws')
    opts +=
      '<optgroup label="Selbst ergänzen">' +
      STORY_FLAW_TPL.map(([n, p]) => opt(n, 'tpl:' + p)).join('') +
      '</optgroup>';
  return (
    '<div class="storylist" data-story="' +
    k +
    '"><h3>' +
    def.label +
    '</h3>' +
    (hint ? '<p class="hint">' + hint + '</p>' : '') +
    (L.length
      ? '<ul class="storyitems">' +
        L.map((n, i) => {
          const d = storyDesc(k, n);
          return (
            '<li><b>' +
            esc(n) +
            '</b>' +
            (d
              ? '<small>' +
                esc(d)
                  .split(' SL: ')
                  .map((x, j) => (j ? '<i class="storysl">SL: ' + x + '</i>' : x))
                  .join(' ') +
                '</small>'
              : '') +
            '<button class="x" data-act="storyDel" data-arg="' +
            k +
            ':' +
            i +
            '" aria-label="' +
            esc(n) +
            ' entfernen">×</button></li>'
          );
        }).join('') +
        '</ul>'
      : '') +
    (full
      ? '<p class="hint">Höchstens ' + STORY_MAX.items + ' Einträge.</p>'
      : '<div class="storyadd"><select data-story-add="' +
        k +
        '" aria-label="' +
        def.label +
        ' aus der Liste wählen"><option value="">Aus der Liste wählen …</option>' +
        opts +
        '</select><input id="storyOwn_' +
        k +
        '" type="text" maxlength="' +
        STORY_MAX.item +
        '" enterkeyhint="done" autocomplete="off" placeholder="oder eigene eintragen" aria-label="Eigene ' +
        def.label +
        '"><button class="btn sm ghost" data-act="storyAdd" data-arg="' +
        k +
        '">Hinzufügen</button></div>')
  );
}
const STORY_FLAW_HINT =
  'Wähle eine Schwäche, die du gern spielst. Sie soll dich in Schwierigkeiten bringen, nicht die Gruppe sprengen. Spielst du sie aus, kann dir die SL Heldeninspiration geben. Eigene Angst oder Sucht? Ganz unten in der Liste unter «Selbst ergänzen».';
/* PO 12.12.: Schritt «Geschichte» im Heldenbau – das Wichtigste für den ersten Abend; Aussehen und übrige Fragen im Bogen */
function storyBuildHtml(ch) {
  const s = ch && storyRec(ch.story) ? ch.story : {};
  const h = s.hooks || {};
  const q = (k) => (STORY_HOOKS.find(([x]) => x === k) || [])[1] || '';
  return (
    '<section class="story storybuild"><h2>Geschichte <button class="btn sm ghost" data-act="storyRoll" title="Je eine Stärke und Schwäche würfeln">🎲 Würfeln</button></h2>' +
    '<p class="hint">Alles freiwillig. Eine Stärke, eine Schwäche und ein Ziel reichen für den ersten Abend. Die Spielleitung sieht es am Tisch und kann es ins Abenteuer einbauen. Aussehen und weitere Fragen findest du später im Bogen unter <b>Geschichte</b>.</p>' +
    storyListHtml(s, 'traits') +
    storyListHtml(s, 'flaws', STORY_FLAW_HINT) +
    field(esc(q('goal')), storyInput('story.hooks.goal', h.goal, 'z. B. «Meine Lehrerin rächen»')) +
    field(esc(q('who')), storyInput('story.hooks.who', h.who, '')) +
    field(
      'Vorgeschichte <small>(ein paar Sätze reichen)</small>',
      '<textarea data-bind="story.text" data-norender rows="4" maxlength="' +
        STORY_MAX.text +
        '" placeholder="Woher kommst du, und warum ziehst du los?">' +
        esc(s.text || '') +
        '</textarea>'
    ) +
    '</section>'
  );
}
function storyBlock(ch) {
  const s = ch && storyRec(ch.story) ? ch.story : {};
  const h = s.hooks || {},
    lk = s.look || {};
  return (
    '<section class="blk story" data-grp="notiz"><h2>Geschichte <button class="btn sm ghost" data-act="storyRoll" title="Je eine Stärke und Schwäche würfeln">🎲 Würfeln</button></h2>' +
    '<p class="hint">Alles freiwillig und rein erzählerisch – die Spielleitung entscheidet, was daraus wird. Sie sieht es am Tisch und kann es ins Abenteuer einbauen. Der Tisch ist vertrauensbasiert: Mitspieler sehen es in ihrer App nicht, technisch geschützt ist es aber nicht.</p>' +
    '<h3>Für die SL: Haken</h3>' +
    STORY_HOOKS.map(([k, q]) => field(esc(q), storyInput('story.hooks.' + k, h[k], ''))).join('') +
    field(
      'Verbindung zur Gruppe <small>(freiwillig)</small>',
      storyInput('story.link', s.link, 'z. B. «Schuldet Kerr sein Leben»')
    ) +
    field(
      'Vorgeschichte',
      '<textarea data-bind="story.text" data-norender rows="10" maxlength="' +
        STORY_MAX.text +
        '" placeholder="Kurz reicht. Mehr darfst du immer.">' +
        esc(s.text || '') +
        '</textarea>'
    ) +
    storyListHtml(s, 'traits') +
    storyListHtml(s, 'flaws', STORY_FLAW_HINT) +
    '<h3>Aussehen</h3><div class="storylook">' +
    STORY_LOOK.map(([k, l]) => field(l, storyInput('story.look.' + k, lk[k], ''))).join('') +
    '</div>' +
    field('Weiteres zum Aussehen', area('appearance', ch.appearance, 'Kleidung, Auftreten, Stimme …', 3)) +
    '</section>'
  );
}
function storyAddItem(ch, k, v) {
  if (!STORY_LISTS[k] || typeof v !== 'string') return false;
  v = v.trim().slice(0, STORY_MAX.item);
  const s = storyOf(ch);
  const L = Array.isArray(s[k]) ? s[k] : [];
  if (!v || L.includes(v) || L.length >= STORY_MAX.items) return false;
  s[k] = L.concat([v]);
  return true;
}
XA.storyAdd = (t, k) => {
  const ch = cur(),
    el = document.getElementById('storyOwn_' + k);
  if (!ch || !el || !storyAddItem(ch, k, el.value)) return;
  commit(true);
};
XA.storyDel = (t, a) => {
  const ch = cur();
  const m = /^(traits|flaws):(\d+)$/.exec(String(a || ''));
  if (!ch || !m) return;
  const s = storyOf(ch);
  if (!Array.isArray(s[m[1]])) return;
  s[m[1]] = s[m[1]].filter((_, i) => i !== +m[2]);
  commit(true);
};
XA.storyRoll = () => {
  const ch = cur();
  if (!ch) return;
  const got = [];
  for (const k of Object.keys(STORY_LISTS)) {
    const s = storyOf(ch),
      have = Array.isArray(s[k]) ? s[k] : [];
    const free = STORY_LISTS[k].list().filter(([n]) => !have.includes(n));
    if (!free.length || have.length >= STORY_MAX.items) continue;
    const n = free[Math.floor(rnd() * free.length)][0];
    if (storyAddItem(ch, k, n)) got.push(n);
  }
  if (!got.length) return;
  commit(true);
  bannerToast('Gewürfelt', got.join(' · ') + ' – mit × wieder entfernen.');
};
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function')
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!t || !t.dataset || !t.dataset.storyAdd || !t.value) return;
    /* Vorlage «Angst vor …»: Anfang ins eigene Feld, dort fertig schreiben */
    if (t.value.startsWith('tpl:')) {
      const el = document.getElementById('storyOwn_' + t.dataset.storyAdd);
      if (el) {
        el.value = t.value.slice(4);
        el.focus();
      }
      t.value = '';
      return;
    }
    const ch = cur();
    if (ch && storyAddItem(ch, t.dataset.storyAdd, t.value)) commit(true);
  });

/* ---------- Profil für den Tisch: Geschichte plus Werte und Fähigkeiten (Text) ---------- */
function storySheetText(ch, c) {
  const L = [];
  const add = (f) => {
    try {
      const x = f();
      if (x) L.push(x);
    } catch (e) {}
  };
  add(() => 'Stufe ' + c.level + ' · ' + c.classLabel + (c.subName ? ' (' + c.subName + ')' : '') + ' · ' + c.sp.name);
  add(
    () =>
      'RK ' +
      c.ac +
      ' · TP ' +
      c.hpMax +
      ' · Initiative ' +
      sgn(c.init) +
      ' · Bewegung ' +
      c.speed +
      ' m · ÜB ' +
      sgn(c.pb)
  );
  add(() => 'Attribute: ' + AB.map((k) => AB_K[k] + ' ' + c.abil[k] + ' (' + sgn(c.mod[k]) + ')').join(', '));
  add(() => {
    const r = AB.filter((k) => c.saves[k].prof).map((k) => AB_K[k] + ' ' + sgn(c.saves[k].val));
    return r.length ? 'Rettungswürfe geübt: ' + r.join(', ') : '';
  });
  add(() => {
    const r = Object.keys(c.skills)
      .filter((k) => c.skills[k].prof)
      .map((k) => SKILLS[k][0] + ' ' + sgn(c.skills[k].val) + (c.skills[k].prof === 2 ? ' (Expertise)' : ''));
    return r.length ? 'Fertigkeiten: ' + r.join(', ') : '';
  });
  add(() => 'Passive Wahrnehmung ' + c.passive);
  /* Grosstest 8.12. R4-06: offene Wahlen (z. B. nach einem Stufenaufstieg) sichtbar, damit niemand vom fertigen Stand ausgeht */
  add(() => (c.warn && c.warn.length ? 'Noch offen im Bogen: ' + c.warn.slice(0, 8).join(' · ') : ''));
  add(() =>
    c.spell && c.spell.has
      ? 'Zauber: SG ' +
        c.spell.dc +
        ', Angriff ' +
        sgn(c.spell.atk) +
        (c.spell.slots && c.spell.slots.length
          ? ', Plätze ' +
            c.spell.slots
              .map((n, i) => 'Grad ' + (i + 1) + ': ' + n)
              .filter((x) => !/: 0$/.test(x))
              .join(', ')
          : '')
      : ''
  );
  add(() => {
    const r = (c.res || []).filter((x) => x && x.n).map((x) => x.n + (x.max ? ' ' + x.max + '×' : ''));
    return r.length ? 'Ressourcen: ' + r.join(', ') : '';
  });
  add(() => (ch.languages ? 'Sprachen: ' + ch.languages : ''));
  add(() => {
    const r = (c.attacks || [])
      .filter((a) => a && a.name)
      .map(
        (a) =>
          a.name +
          (Number.isFinite(a.atk) ? ' ' + sgn(a.atk) : '') +
          (a.dmg ? ', ' + a.dmg + (a.dtype ? ' ' + a.dtype : '') : '') +
          (a.mastery && typeof MASTERY !== 'undefined' && MASTERY[a.mastery]
            ? ' (Meisterschaft ' + MASTERY[a.mastery][0] + ')'
            : '')
      );
    return r.length ? 'Angriffe: ' + [...new Set(r)].join(' · ') : '';
  });
  add(() => {
    const r = (c.features || []).filter((f) => f && f.n).map((f) => f.n);
    return r.length ? 'Merkmale und Talente: ' + [...new Set(r)].join(', ') : '';
  });
  /* GPT-12 (Audit 8.12.): Zauber aus derive – gewählt, immer vorbereitet (Unterklasse) und aus Volk, Talent oder Gegenstand */
  const spn = (id) => (typeof getSpell === 'function' ? getSpell(id, S.hb) : SPELLS[id])?.name;
  const seenSp = new Set();
  const spl = (ids) => (ids || []).filter((id) => !seenSp.has(id) && seenSp.add(id) && spn(id)).map(spn);
  add(() => {
    const L2 = [];
    for (const x of (c.spell && c.spell.classes) || []) {
      const tag = c.spell.classes.length > 1 && x.name ? ' (' + x.name + ')' : '';
      const ca = spl(x.cantrips),
        al = spl(x.always),
        pr = spl(x.prepared);
      if (ca.length) L2.push('Zaubertricks' + tag + ': ' + ca.join(', '));
      if (al.length) L2.push('Immer vorbereitet' + tag + ': ' + al.join(', '));
      if (pr.length) L2.push('Vorbereitet' + tag + ': ' + pr.join(', '));
    }
    const ex = (c.extraSpells || []).filter((e) => e && !seenSp.has(e.id) && spn(e.id));
    ex.forEach((e) => seenSp.add(e.id));
    if (ex.length)
      L2.push('Weitere Zauber: ' + ex.map((e) => spn(e.id) + (e.src ? ' (' + e.src + ')' : '')).join(', '));
    return L2.join('\n');
  });
  /* Grosstest 8.12. (R1-03): Ausrüstung aus der Liste (Startpaket), Rüstung, magische Gegenstände, Geld */
  add(() => {
    const ar = typeof ARMOR !== 'undefined' && ch.armor && ch.armor !== 'none' ? ARMOR[ch.armor] : null,
      an = Array.isArray(ar) ? ar[0] : ar && ar.name;
    return an || ch.shield ? 'Rüstung: ' + [an, ch.shield ? 'Schild' : ''].filter(Boolean).join(' + ') : '';
  });
  add(() => {
    const L3 = (Array.isArray(ch.inv) ? ch.inv : [])
      .filter((x) => x && x.n)
      .map((x) => (+x.qty > 1 ? x.qty + '× ' : '') + x.n);
    if (ch.inventory) L3.push(String(ch.inventory).replace(/\s*\n\s*/g, ', '));
    return L3.length ? 'Ausrüstung: ' + L3.join(', ') : '';
  });
  add(() => {
    const L4 =
      typeof itemList === 'function'
        ? itemList(ch)
            .map((x) => (typeof itemDef === 'function' ? itemDef(x).name : ''))
            .filter(Boolean)
        : [];
    return L4.length ? 'Magische Gegenstände: ' + L4.join(', ') : '';
  });
  add(() => {
    const m = Object.entries(ch.coins || {})
      .filter(([, v]) => +v > 0)
      .map(([k, v]) => v + ' ' + k.toUpperCase());
    if (+ch.gold > 0) m.push(ch.gold + ' GM');
    return m.length ? 'Geld: ' + m.join(', ') : '';
  });
  return L.join('\n').slice(0, STORY_MAX.sheet);
}
function storyProf(ch, c) {
  const p = { s: storyClean(ch.story) };
  const app = storyText(ch.appearance, 2000);
  if (app) p.app = app;
  try {
    if (c && c.bg && c.bg.name) p.bg = storyText(c.bg.name, 80);
  } catch (e) {}
  if (typeof ch.alignment === 'string' && ch.alignment) p.al = storyText(ch.alignment, 60);
  try {
    if (c) p.sheet = storySheetText(ch, c);
  } catch (e) {}
  return p;
}
/* Eingang vom Tisch (playerDoc): nur bekannte Felder, nur Text */
function storyProfIn(x) {
  if (!storyRec(x)) return undefined;
  const p = { s: storyClean(x.s) };
  for (const [k, n] of [
    ['app', 2000],
    ['bg', 80],
    ['al', 60],
    ['sheet', STORY_MAX.sheet]
  ]) {
    const v = storyText(x[k], n);
    if (v) p[k] = v;
  }
  return p;
}
const storyHas = (p) => !!(p && (Object.keys(p.s || {}).length || p.app));

/* ---------- Spielleitung: ansehen und als Datei exportieren ---------- */
function storyHeroMd(p) {
  const pr = p.prof || {},
    s = pr.s || {};
  const L = [
    '## ' +
      p.char +
      (p.clsName ? ' – ' + [p.species, p.clsName, p.level ? 'Stufe ' + p.level : ''].filter(Boolean).join(' ') : '') +
      (p.pl ? ' (gespielt von ' + p.pl + ')' : ''),
    ''
  ];
  const meta = [pr.bg ? 'Hintergrund: ' + pr.bg : '', pr.al ? 'Gesinnung: ' + pr.al : ''].filter(Boolean);
  if (meta.length) L.push(meta.join(' · '), '');
  if (p.hpMax)
    L.push(
      'Aktuell: TP ' +
        (p.hp ?? '?') +
        '/' +
        p.hpMax +
        (p.temp ? ' (+' + p.temp + ' temporär)' : '') +
        ' · RK ' +
        (p.ac ?? '?') +
        (p.cond && p.cond.length ? ' · Zustände: ' + p.cond.join(', ') : '') +
        (p.dead ? ' · gefallen' : ''),
      ''
    );
  /* GPT-13 (Audit 8.12.): noch verfügbare Plätze und Ressourcen aus dem Tischstand (rs: verfügbar/maximal) */
  const rs = p.rs || {},
    left = [
      (rs.s || []).length
        ? 'Zauberplätze ' + rs.s.map((e) => 'Grad ' + e[0] + ': ' + e[1] + '/' + e[2]).join(', ')
        : '',
      rs.p ? 'Paktplätze (Grad ' + rs.p[2] + '): ' + rs.p[0] + '/' + rs.p[1] : '',
      (rs.r || []).map((e) => e[0] + ' ' + e[1] + '/' + e[2]).join(', ')
    ].filter(Boolean);
  if (left.length) L.push('Noch verfügbar: ' + left.join(' · '), '');
  const look = STORY_LOOK.filter(([k]) => s.look && s.look[k]).map(([k, l]) => l + ': ' + s.look[k]);
  if (look.length || pr.app) L.push('### Aussehen', ...look, ...(pr.app ? [pr.app] : []), '');
  if (s.text) L.push('### Vorgeschichte', s.text, '');
  const hooks = STORY_HOOKS.filter(([k]) => s.hooks && s.hooks[k]).map(([k, q]) => '- ' + q + ' ' + s.hooks[k]);
  if (hooks.length) L.push('### Haken für die SL', ...hooks, '');
  if (s.link) L.push('### Verbindung zur Gruppe', s.link, '');
  for (const k of Object.keys(STORY_LISTS))
    if (s[k] && s[k].length)
      L.push(
        '### ' + STORY_LISTS[k].label,
        ...s[k].map((n) => {
          const d = storyDesc(k, n);
          return '- ' + n + (d ? ': ' + d : '');
        }),
        ''
      );
  if (!storyHas(pr)) L.push('_Noch keine Geschichte eingetragen (oder ältere App-Version)._', '');
  if (pr.sheet) L.push('### Werte und Fähigkeiten', pr.sheet, '');
  return L.join('\n');
}
/* Export für die KI: ganze Gruppe oder ein Held (PO 8.12.: jederzeit ziehbar, damit die KI Story und Gegner
   an die wachsende Stärke der Helden anpassen kann; die Werte sind der aktuelle Stand vom Tisch) */
function storyGroupMd(uid) {
  const pl = typeof players === 'function' ? players().filter(([u, p]) => p && u !== UID && (!uid || u === uid)) : [];
  const d = new Date();
  const one = !!uid && pl.length === 1;
  const lv = pl.map(([, p]) => +p.level).filter((x) => x > 0);
  const head = [
    '# Fablecrown – ' +
      (one ? 'Held ' + pl[0][1].char : 'Gruppe') +
      ' am Tisch «' +
      (S.camp || '') +
      '» (Stand ' +
      d.toLocaleDateString('de-CH') +
      (lv.length
        ? ', Stufe ' + Math.min(...lv) + (Math.max(...lv) > Math.min(...lv) ? '–' + Math.max(...lv) : '')
        : '') +
      ')',
    ''
  ];
  return head.concat(pl.map(([, p]) => storyHeroMd(p))).join('\n');
}
function storyOpen(uid) {
  const p = S.table && S.table[uid];
  if (!p) return;
  const m = $('#modal');
  S.modal = 'story';
  const md = storyHeroMd(p);
  m.innerHTML =
    '<div class="dlg storydlg" role="dialog" aria-modal="true" aria-label="Geschichte"><div class="dph"><b>📜 ' +
    esc(p.char) +
    '</b><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div><pre class="storypre">' +
    esc(md) +
    '</pre><div class="chips end"><button class="btn ghost" data-act="storyExport" data-arg="' +
    esc(uid) +
    '">Diesen Helden exportieren</button><button class="btn ghost" data-act="storyExport">Ganze Gruppe exportieren</button><button class="btn" data-act="closeModal">Schliessen</button></div></div>';
  m.hidden = false;
}
XA.storyOpen = (t, a) => {
  if (typeof isDM === 'function' && isDM()) storyOpen(String(a || ''));
};
XA.storyExport = async (t, a) => {
  if (!(typeof isDM === 'function' && isDM())) return;
  const uid = a && S.table && S.table[a] ? String(a) : '';
  const txt = storyGroupMd(uid);
  const fn =
    ('Fablecrown_' + (uid ? S.table[uid].char || 'Held' : 'Gruppe_' + (S.camp || 'Tisch'))).replace(
      /[^\wäöüÄÖÜ-]/g,
      '_'
    ) + '.md';
  try {
    const d = await (window.claude && window.claude.use ? window.claude.use('downloads') : null);
    if (!d) throw new Error('none');
    await d.save({ filename: fn, data: txt });
    bannerToast(uid ? 'Held exportiert' : 'Gruppe exportiert', fn + ' – im Chat mit Claude hochladen.');
  } catch (e) {
    const ok = typeof slCopy === 'function' ? await slCopy(txt) : false;
    bannerToast(
      ok ? 'Kopiert' : 'Export nicht möglich',
      ok ? 'Der Text ist in der Zwischenablage – im Chat mit Claude einfügen.' : 'Bitte erneut versuchen.'
    );
  }
};
