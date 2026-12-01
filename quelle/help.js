/* ==== Kontexthilfe: kleine „?“-Knöpfe mit Erklärungen ==== */
const HELP = {
  zug: [
    'Zugleiste',
    [
      'Oben siehst du, was dir in diesem Zug noch bleibt: Aktion (A), Bonusaktion (B), Reaktion (R) und Bewegung.',
      'Tippe auf eine Aktionsschaltfläche, um alle passenden Möglichkeiten zu sehen – Angriffe, Zauber, Klassenmerkmale, Tränke und Standardaktionen. Mit dem Stern ★ legst du Favoriten an, die immer direkt sichtbar sind.',
      'Angriffe und Zauber zählen automatisch mit. Im Kampf (am Tisch oder mit „⚔ Kampfmodus“) gelten die Zugregeln: Ist etwas verbraucht, blockiert die App die Aktion. Ausserhalb eines Kampfes zählt sie nur mit. Unter Hausregeln → Regeloptionen kannst du „Regeln streng durchsetzen“ ausschalten, dann warnt sie nur.',
      'D&D 2024: Pro Zug darfst du nur einen Zauberplatz zum Wirken eines Zaubers verbrauchen (Zaubertricks und Gratiswirkungen zählen nicht). Fähigkeiten „1× pro Zug“ wie Hinterhältiger Angriff oder Kolossjäger lassen sich nur einmal anwählen.',
      'Im Kampf am Tisch kannst du oben ein Ziel wählen. Dann wirken seine Zustände automatisch: z. B. Vorteil auf Angriffe aus höchstens 1,5 m gegen ein liegendes Ziel; Treffer aus höchstens 1,5 m gegen ein bewusstloses Ziel sind kritisch, Mal des Jägers nur gegen das markierte Ziel.',
      '„Neuer Zug“ setzt deine Zugressourcen zurück, etwa Aktion, Bonusaktion und Bewegung. Im Kampf am Tisch passiert das automatisch, wenn du an der Reihe bist.',
      'Vorbereiten: Du legst einen Auslöser in eigenen Worten fest. Tritt er ein, tippst du „Auslösen (R)“; das kostet deine Reaktion. Die Vorbereitung verfällt zu Beginn deines nächsten Zugs.',
      'Du willst deinen Zug lieber selbst führen? Unter Mehr → Hilfen die Stufe „Erfahren“ wählen oder nur die Zugleiste ausschalten. Dann zählt und sperrt die App nichts. Umgekehrt lässt sich die Zugleiste auch bei „Erfahren“ einschalten.',
      'Mit echten Würfeln spielen: Rast · ⋯ → Würfel-Set → „Eigene Würfel“. Dann trägst du im Feld „Wurf“ ein, was dein W20 zeigt (bei Vorteil oder Nachteil beide Werte, z. B. 17 9), beim Schaden die Augensumme, und tippst den Wurf an. Die App rechnet Boni und Zustände dazu.'
    ]
  ],
  werte: [
    'Attribute und Rettungswürfe',
    [
      'Die sechs Attribute sind Stärke, Geschicklichkeit, Konstitution, Intelligenz, Weisheit und Charisma. Die grosse Zahl ist der Modifikator, der beim Würfeln zählt; die kleine ist der Attributswert.',
      'Attributswurf: Die Spielleitung verlangt z. B. einen Stärkewurf, um eine Tür aufzudrücken. Tippe auf das Attribut.',
      'Rettungswurf (RW): Du wehrst eine Gefahr ab, etwa Gift (KON), einen Feuerball (GES) oder eine Bezauberung (WEI). Bei hervorgehobenen Rettungswürfen bist du geübt und addierst deinen Übungsbonus.'
    ]
  ],
  fert: [
    'Fertigkeiten',
    [
      'Fertigkeiten sind Attributswürfe für bestimmte Aufgaben, z. B. Athletik (STÄ) zum Klettern oder Wahrnehmung (WEI), um etwas zu bemerken.',
      'Die Spielleitung sagt dir, welche Fertigkeit gefragt ist, und legt einen Schwierigkeitsgrad (SG) fest: leicht 10, mittel 15, schwer 20.',
      'Bist du geübt, kommt dein Übungsbonus dazu. Mit Expertise zählt er doppelt.'
    ]
  ],
  zustand: [
    'Zustände',
    [
      'Aktive Zustände stehen als Chips oben. Mit „+ Zustand“ setzt du einen neuen; ein Tipp auf einen Chip entfernt ihn.',
      'Die App berücksichtigt Zustände bei deinen Würfen, z. B. Nachteil bei „vergiftet“ oder automatisch misslungene STÄ- und GES-Rettungswürfe bei „gelähmt“.',
      'Erschöpfung zählt in Stufen: Jede Stufe zieht 2 von allen W20-Würfen ab und verringert die Bewegung um 1,5 m. Bei Stufe 6 stirbt der Charakter.'
    ]
  ],
  res: [
    'Ressourcen',
    [
      'Hier stehen alle Fähigkeiten mit begrenzten Nutzungen – Kampfrausch, Göttliche Macht, Talente und vieles mehr.',
      'Gefüllte Kreise sind noch verfügbar. Ein Tipp verbraucht eine Nutzung, ein weiterer gibt sie zurück.',
      '„Kurze Rast“ und „Lange Rast“ füllen genau die Ressourcen wieder auf, die laut Regeln dabei zurückkehren.'
    ]
  ],
  slots: [
    'Zauberplätze',
    [
      'Jeder Kreis ist ein Zauberplatz des angegebenen Grades. Wirkst du über die Zauberliste, wird automatisch ein passender Platz verbraucht.',
      'Paktmagie (Hexenmeister) wird getrennt angezeigt und kehrt schon nach einer kurzen Rast zurück.',
      'Höhere Plätze verstärken viele Zauber: Die App rechnet den zusätzlichen Schaden oder die zusätzlichen Ziele mit ein.'
    ]
  ],
  angriff: [
    'Angriffe',
    [
      'Ein Tipp auf den Angriffsbonus würfelt den Angriff. Danach erscheint der Trefferdialog: Dort wählst du „Treffer“ oder „Kritisch“ und kannst Zusatzschaden wie Göttliches Niederstrecken oder Hinterhältigen Angriff dazunehmen.',
      'Waffenmeisterschaften (z. B. Umstossen, Verlangsamen) stehen bei der Waffe und werden im Dialog angeboten.',
      'Mit „Rechenweg“ siehst du, woraus sich Bonus und Schaden zusammensetzen.'
    ]
  ],
  effekt: [
    'Effekte im Kampf',
    [
      'Effekte sind laufende Zauber und Zustände mit Dauer, z. B. Segnen für 10 Runden. Die App zählt ihre Runden beim Zugwechsel herunter – je nach Effekt zu Beginn oder am Ende des passenden Zuges.',
      'Effekte aus Konzentrationszaubern enden automatisch, wenn deine Konzentration endet.',
      'Erinnerungen an wiederholte Rettungswürfe erscheinen zu Beginn oder am Ende des Zuges der betroffenen Kreatur – so, wie es der Effekt verlangt.'
    ]
  ],
  kampf: [
    'Kampf und Initiative',
    [
      'Alle am Tisch sehen dieselbe Initiativeleiste. Die Spielleitung fügt Gegner mit „+ Gegner“ hinzu und klickt sich oben mit „Weiter ▸“ durch die Runde. Sie selbst kämpft nicht mit – ausser sie hakt „Ich spiele selbst mit“ an.',
      'Auf ein Monster tippen öffnet seine Karte: TP, Zustände, Angriffe und Notizen. Mehrere Monster kannst du auswählen und gemeinsam Schaden oder Rettungswürfe abhandeln.',
      'Der Begegnungsplaner berechnet die Schwierigkeit nach den SRD-5.2-Erfahrungsbudgets für deine Gruppe.',
      'Gegner mit Odem oder ähnlichen Fähigkeiten zeigen der Spielleitung einen ⚡-Knopf: Antippen setzt die Fähigkeit ein und füllt „Rettungswurf anfordern“ vor. Zu Beginn ihres Zugs würfelt die App die Aufladung (W6) automatisch.',
      'Gegnerangriff: Die App zeigt, wenn das Ziel liegt, gelähmt ist oder ausweicht (Vorteil/Nachteil, Krit aus 1,5 m), und rechnet Deckung (+2/+5) mit. Zusatzeffekte wie „KON SG 10 oder gelähmt“ gehen mit dem Treffer an den Spieler.',
      'Zauber und Fähigkeiten mit Rettungswurf (Feuerball, Person festhalten, Betäubender Schlag, Packen) fragen zuerst, wie der Rettungswurf ausging. Ist oben ein Ziel gewählt, landen Schaden und Zustand direkt beim Gegner.',
      'Legendäre Kreaturen haben goldene Punkte für legendäre Aktionen (zu Zugbeginn wieder voll) und violette für legendäre Widerstände. Antippen verbraucht einen Punkt, ein leerer Punkt stellt ihn wieder her.'
    ]
  ],
  planer: [
    'Begegnungsplaner',
    [
      'Wähle Monster und Anzahl. Die App summiert die Erfahrungspunkte und vergleicht sie mit dem Budget der Gruppe: niedrig, mittel oder hoch.',
      'Mit „Gruppeninitiative“ würfeln gleiche Monster gemeinsam – das spart Zeit bei grossen Gruppen.',
      'Begegnungen kannst du speichern und später mit einem Klick in den Kampf übernehmen.',
      '🎲 Zufallsbegegnung: Fundort und Schwierigkeit wählen, „Würfeln“ – die App stellt eine passende Gruppe zusammen (Einzelgegner, Rudel, Anführer mit Gefolge oder gemischt) und liefert einen kurzen Szenen-Aufhänger.',
      'Eigene Monster legst du im Bestiarium an („+ Eigenes Monster“ oder „Als Vorlage für eigenes“). Sie erscheinen im Planer, beim Hinzufügen und bei Zufallsbegegnungen. Mit „Teilen“ gibst du sie als Text weiter.'
    ]
  ],
  rechenweg: [
    'Rechenweg',
    [
      'Ist „Rechenweg“ eingeschaltet, steht unter jedem Wert klein, woraus er sich zusammensetzt – Attribut, Übungsbonus, Gegenstände, Talente.',
      'So siehst du sofort, warum deine RK 17 ist oder woher ein +1 auf Rettungswürfe kommt.'
    ]
  ],
  undo: [
    'Rückgängig',
    [
      'Fast jede Änderung am Bogen lässt sich zurücknehmen: TP, Ressourcen, Zauberplätze, Inventar, Münzen, Stufe.',
      'Auf dem Bogen steht nach einer Änderung „↶“ mit der Zahl der Schritte rechts in der Reiterleiste, in anderen Ansichten erscheint unten kurz „↶ Rückgängig“. Am Computer geht es auch mit Strg+Z. Bis zu 25 Schritte pro Held werden gemerkt.',
      'Folgenschwere Knöpfe wie „Lange Rast“ oder „Kampf beenden“ fragen vorher nach.'
    ]
  ],
  tisch: [
    'Am Tisch',
    [
      'Am Tisch spielt ihr gemeinsam im selben Raum: Initiative, gemeinsame Effekte und freigegebene Handouts sehen alle. Bei Würfen entscheidet die gewählte Sichtbarkeit, wer sie sieht.',
      'Die Spielleitung erstellt einen Raum und teilt den Code. Spielerinnen und Spieler treten mit diesem Code bei – ein Konto braucht es nicht.',
      'Wirst du getroffen, bietet die App passende Reaktionen an: Schild (wenn er den Angriff abwehrt), Unglaubliches Ausweichen, und sie markiert „Halb“, wenn du resistent bist (z. B. im Kampfrausch). Entrinnen rechnet sie bei GES-Rettungswürfen automatisch.',
      'Mit dem Schalter oben bestimmst du, wer deine Würfe sieht: alle, nur die Spielleitung oder niemand (verdeckt).',
      'Beute würfeln (Spielleitung): nimmt die besiegten Gegner des Kampfs – oder die des zuletzt beendeten – und würfelt Münzen, Wertsachen und mit etwas Glück einen magischen Gegenstand passend zum Herausforderungsgrad. „Hort“ gibt deutlich mehr. „Ins Formular übernehmen“ teilt EP und Gold durch die Zahl der Helden.'
    ]
  ],
  boost: [
    'Nachbessern',
    [
      'Bei offenen Attributs- und Rettungswürfen sowie Waffenangriffen kannst du passende Würfelhilfen verwenden. Automatisch ausgewertete Würfe und Initiative werden nicht nachträglich geändert. Die Spielleitung bestätigt erforderliche Fehlschläge und zusätzliche Würfel.',
      'Bekommst du von anderen einen Bonus (z. B. Segnen +1W4 oder Bardische Inspiration), wählst du den Würfel nach dem Wurf unter „Zusätzliche Würfel von Verbündeten“.'
    ]
  ],
  build: [
    'Helden erstellen',
    [
      'Gehe die Schritte oben der Reihe nach durch: Klasse, Spezies, Hintergrund, Attribute, Zauber, Abschluss. Du kannst jederzeit zurückspringen.',
      'Unterklassen werden ab Stufe 3 wählbar. Mit ✦ markierte Inhalte sind Eigenkreationen von Fablecrown. Die übrigen Inhalte beruhen auf dem SRD 5.2.1; stammt etwas aus einer anderen Quelle, steht das beim Eintrag.',
      'Fehlt noch etwas, zeigt die App einen Hinweis mit Link zur passenden Stelle.'
    ]
  ],
  auto: [
    'Was rechnet die App – was entscheidet die SL?',
    [
      'Automatisch: deine Werte, Angriffs- und Schadenswürfe, Zauberplätze, Ressourcen, Aktionsökonomie, Dauer deiner Wirkungen, deine Zustände, Konzentrationsproben bei eigenem Schaden, Rasten.',
      'Mit „SL entscheidet“ markiert: ob ein Angriff trifft (RK des Ziels), Rettungswürfe und Konzentration von Gegnern, Resistenz/Immunität/Verwundbarkeit, Abstand, Deckung, Sicht, Positionen (Stoss) und Beschwörungen.',
      'Wo der App Angaben für eine Regelentscheidung fehlen, zeigt sie den SG oder einen Hinweis an – die Entscheidung trifft dann eure Spielleitung.'
    ]
  ],
  regeln: [
    'Regeloptionen',
    [
      'Standard ist D&D 2024 nach SRD 5.2.1. Jede abweichende Einstellung ist eine Hausregel und wird so markiert.',
      'Die Optionen gelten auf diesem Gerät. Sprecht am Tisch ab, welche Hausregeln ihr nutzt.'
    ]
  ],
  sub: [
    'Unterklassen',
    [
      'Ab Stufe 3 wählst du eine Unterklasse. Sie gibt deiner Klasse eine Richtung und bringt auf bestimmten Stufen eigene Merkmale.',
      'Pro SRD-Klasse stammt eine Unterklasse aus dem SRD 5.2.1. Alle mit ✦ markierten sind Eigenkreationen von Fablecrown – mit eigenen Ideen, Namen und Regeln. Frag deine Spielleitung, ob sie am Tisch erlaubt sind.',
      'Ressourcen, Zusatzschaden und Aktionen der gewählten Unterklasse erscheinen automatisch auf dem Bogen, in der Zugleiste und im Trefferdialog.'
    ]
  ],
  attr: [
    'Attributswerte',
    [
      'Standardwerte: Verteile 15, 14, 13, 12, 10 und 8 auf die sechs Attribute. Punktekauf: 27 Punkte, jeder Wert zwischen 8 und 15. 4W6 würfeln: Die App würfelt sechsmal 4W6 und streicht jedes Mal den tiefsten Würfel; die sechs Werte verteilst du selbst. Frei eingeben: Trag eigene Werte ein, zum Beispiel mit echten Würfeln gewürfelte.',
      'Der Hintergrund gibt zusätzlich +2/+1 oder dreimal +1 auf die angegebenen Attribute.',
      'Der Modifikator (in Klammern) zählt bei Würfen: (Attributswert − 10) ÷ 2, abgerundet.'
    ]
  ]
};
function helpBtn(k) {
  if (typeof hlOn === 'function' && !hlOn('erkl')) return '';
  return (
    '<button class="hlp" data-act="help" data-arg="' +
    esc(k) +
    '" aria-label="Hilfe: ' +
    esc(HELP[k][0]) +
    '" title="Erklärung">?</button>'
  );
}
XA.help = (t, a) => {
  const h = HELP[a];
  if (!h) return;
  const m = $('#modal');
  S.modal = 'help';
  m.innerHTML =
    '<div class="dlg helpdlg" role="dialog" aria-modal="true" aria-label="' +
    esc(h[0]) +
    '"><div class="dph"><b>' +
    esc(h[0]) +
    '</b><button class="x" data-act="closeModal" aria-label="Schliessen">×</button></div>' +
    h[1].map((p) => '<p>' + esc(p) + '</p>').join('') +
    '</div>';
  m.hidden = false;
};
/* nach jedem Rendern die passenden Überschriften mit „?“ versehen */
const HELP_HEADS = [
  [/^Zustände/, 'zustand'],
  [/^Kampf/, 'kampf'],
  [/^Begegnung planen/, 'planer'],
  [/^Als Spielleitung/, 'tisch'],
  [/^Klasse wählen/, 'build'],
  [/^Unterklasse$/, 'sub'],
  [/^Attributswerte/, 'attr'],
  [/^Effekt/, 'effekt'],
  [/^Regeloptionen/, 'regeln']
];
/* Einsteiger: weitere Abschnitte des Bogens bekommen ein „?“ */
const HELP_HEADS_NEU = [
  [/^Angriffe/, 'angriff'],
  [/^Ressourcen/, 'res'],
  [/^Zauberplätze/, 'slots'],
  [/^Attribute/, 'werte'],
  [/^Fertigkeiten/, 'fert']
];
function addHelp() {
  if (typeof hlOn === 'function' && !hlOn('erkl')) return;
  const heads = typeof hlOn === 'function' && hlOn('tipps') ? HELP_HEADS.concat(HELP_HEADS_NEU) : HELP_HEADS;
  document.querySelectorAll('#view h2, #view h3, #modal h3').forEach((h) => {
    if (h.querySelector('.hlp')) return;
    const tx = h.textContent.trim();
    const m = heads.find(([re]) => re.test(tx));
    if (m) h.insertAdjacentHTML('beforeend', ' ' + helpBtn(m[1]));
  });
  const tb = document.querySelector('.turnblk .tctx');
  if (tb && !document.querySelector('.turnblk .hlp')) tb.insertAdjacentHTML('beforeend', helpBtn('zug'));
  const mx = document.querySelector('.mnav .mexp');
  if (mx && !mx.parentNode.querySelector('.hlp[data-arg=rechenweg]'))
    mx.insertAdjacentHTML('afterend', helpBtn('rechenweg'));
  const bb = document.querySelector('#boostBar .bbh');
  if (bb && !bb.querySelector('.hlp')) bb.querySelector('.x').insertAdjacentHTML('beforebegin', helpBtn('boost'));
}
