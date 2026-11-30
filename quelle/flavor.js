/* ==== Beschreibungen: Klassen, Unterklassen, Völker, Hintergründe (eigene Texte) ==== */
const CLASS_FLAVOR = {
  bar: 'Wenn der Kampf beginnt, lässt du die Kraft in dir frei. Im Rausch findest du die Ausdauer, schwere Schläge einzustecken, und die Wucht, mit der du deine Gegner angreifst. Du brauchst keine schwere Rüstung, um dich einer Gefahr zu stellen.',
  brd: 'Ein Lied, eine Geschichte oder ein gut gewähltes Wort kann in deinen Händen zu Magie werden. Du ermutigst deine Gefährten, bringst Gegner aus dem Takt und findest auch abseits des Kampfes ungewöhnliche Lösungen.',
  cle: 'Aus der Verbindung mit göttlichen Mächten schöpfst du Magie. Du kannst Verbündete heilen und schützen oder deine Überzeugungen im Kampf mit göttlicher Kraft verteidigen.',
  dru: 'Du schöpfst Magie aus der lebendigen Welt. Tiergestalten, Naturzauber und die Kräfte der Elemente geben dir vielfältige Wege, deine Umgebung zu gestalten.',
  fig: 'Disziplin, Übung und der richtige Augenblick bestimmen deinen Kampfstil. Du beherrschst zahlreiche Waffen und Rüstungen und entwickelst eigene Techniken für den Kampf.',
  mon: 'Durch die Schulung von Körper und Geist verwandelst du innere Konzentration in präzise Bewegungen. Deine Schnelligkeit und deine Kampftechniken machen dich auch ohne Rüstung gefährlich.',
  pal: 'Dein Eid gibt deinem Weg eine Richtung. Mit geschulter Klinge und göttlicher Magie stellst du dich Gefahren entgegen, stärkst deine Gefährten und kämpfst für das, woran du glaubst.',
  ran: 'Du liest eine Spur im feuchten Boden, erkennst die Zeichen einer nahen Gefahr und findest auch im Dickicht deinen Weg. Mit geschultem Blick, Waffenfertigkeit und Naturmagie bist du bereit, es mit gefährlicher Beute aufzunehmen.',
  rog: 'Du erkennst Gelegenheiten, die anderen entgehen. Präzise Angriffe, geübte Fertigkeiten und rasche Bewegungen erlauben dir, Gefahren auf eigene Weise zu überwinden.',
  sor: 'Du musst die Magie nicht erst in alten Büchern suchen: Ihre Kraft steckt bereits in dir. Du lernst, einen Zauber beim Wirken zu formen, seine Wirkung zu verändern und deiner ganz eigenen Gabe eine Richtung zu geben.',
  wlk: 'Deine Magie erwächst aus einem Pakt oder der Verbindung mit einer ausserweltlichen Macht. Paktmagie und schauerliche Anrufungen lassen dich deine Fähigkeiten auf ungewöhnliche Weise formen.',
  wiz: 'Dein Zauberbuch füllt sich auf Reisen mit Formeln, Randnotizen und neuen Entdeckungen. Was andere für ein Wunder halten, hast du oft lange studiert. Mit Vorbereitung und Wissen stellst du dich auch den ungewöhnlichsten Gefahren.',
  rk: '✦ Du ritzt Zeichen der Macht in Stein, Stahl und Haut. In deinen Runen verbinden sich Handwerk und Magie: Sie verstärken deine Angriffe, schützen Gefährten und entfalten im richtigen Augenblick ihre Kraft.',
  bw: '✦ Dein Blut ist die Quelle deiner Magie. Du formst daraus rote Lanzen und Riten, die Feinde schwächen oder Wunden schliessen. Gehen dir die Blutladungen aus, bezahlst du manche Kräfte mit eigener Lebenskraft.',
  fk: '✦ Du legst ausgewählten Gegnern eine Fluchmarke auf. Bei jedem Treffer deiner Waffe glüht das Mal auf: Du schwächst deine Beute, schneidest ihr den Fluchtweg ab oder nutzt ihre Blösse für den entscheidenden Schlag.',
  ma: '✦ Zahnräder, Mechanik und alchemistische Stoffe bilden dein Handwerkszeug. Mit selbst entwickelten Modulen und Geräten passt du deine Ausrüstung an die Herausforderungen des Augenblicks an.'
};
const SPECIES_FLAVOR = {
  dragonborn: 'Das Erbe der Drachen zeigt sich in den Schuppen und der Gestalt der Drachenblütigen. In ihrer Brust ruht ein elementarer Odem, und dieselbe Kraft, die in ihm lodert, schützt sie vor Schaden seiner Art.',
  dwarf: 'Viele zwergische Gemeinschaften pflegen seit Generationen die Kunst, Stein und Metall zu bearbeiten. Ihre Augen finden sich auch in dunklen Tiefen zurecht, und ihre natürliche Widerstandskraft hilft ihnen, selbst gefährliche Gifte zu überstehen.',
  elf: 'Elfen erleben den Wandel vieler Generationen und bewahren Erinnerungen an Zeiten, die für andere längst Geschichte sind. Ihre Herkunft prägt ihre angeborene Magie; statt zu schlafen, können sie in einer tiefen Trance zur Ruhe kommen.',
  gnome: 'In vielen Gemeinschaften der Gnome werden Geschichten, feines Handwerk und die Kunst der Illusion gepflegt. Ihre angeborenen Gaben unterscheiden sich nach Abstammung, und ihr wacher Geist widersteht so manchem Angriff auf Verstand und Willen.',
  goliath: 'In den Goliaths lebt das Erbe der Riesen weiter. Je nach Abstammung äussert sich diese Kraft auf unterschiedliche Weise. Mit wachsender Erfahrung lernen sie, für kurze Zeit eine noch gewaltigere Gestalt anzunehmen.',
  halfling: 'Halblinge finden Wege, die grösseren Wesen oft verborgen bleiben. Ihre kleine Gestalt hilft ihnen, sich im Gedränge zu bewegen. Wenn Gefahr droht, stehen ihnen eine besondere Unerschrockenheit und bisweilen ein erstaunliches Glück zur Seite.',
  human: 'Von abgelegenen Dörfern bis zu den geschäftigen Strassen grosser Städte haben Menschen ganz unterschiedliche Lebensweisen entwickelt. Ihre Vielseitigkeit zeigt sich in den Fertigkeiten und Talenten, die sie auf ihren eigenen Wegen erwerben.',
  orc: 'Orks besitzen eine bemerkenswerte Ausdauer und können auch im Dunkeln ihren Weg finden. In einem entscheidenden Moment mobilisieren sie neue Kraft, und selbst ein schwerer Treffer bedeutet für sie nicht immer das Ende des Kampfes.',
  tiefling: 'Tieflinge tragen das Erbe unholdhafter Mächte. Hörner, ein Schweif oder andere ungewöhnliche Merkmale können ihre Herkunft sichtbar machen; ihre angeborene Magie folgt ihrer Abstammung.',
  halfelf: 'Halbelfen vereinen verschiedene Abstammungen in sich. Ihre vielseitigen Fertigkeiten, Dunkelsicht und Feenahnen eröffnen unterschiedliche Lebenswege. (Ältere Spezies, SRD 5.1.)',
  halforc: 'Halborks vereinen orkische und menschliche Abstammung. Ihre Ausdauer kann ihnen helfen, einen schweren Treffer zu überstehen, und in einem entscheidenden Schlag zeigen sie die Wucht ihrer Herkunft. (Ältere Spezies, SRD 5.1.)',
  mykori: '✦ Mykori sind Pilzwesen aus den feuchten Tiefen, wo kaum ein Sonnenstrahl den Boden berührt. Ein feines Sporennetz verbindet ihre Gemeinschaften, und ihre Sporen dienen ihnen auch zur Verteidigung. Wie ein Mykori ausserhalb seines Netzwerks lebt, ist Teil seiner persönlichen Geschichte.',
  vesperkin: '✦ Wo das Licht nachlässt, fühlen sich viele Dämmerlinge besonders wohl. Ihre Gaben helfen ihnen, in der Dämmerung unbemerkt zu bleiben und zwischen Schatten zu wechseln.',
  steinblut: '✦ Die Haut der Steinblütigen erinnert an verwitterten Fels. Im Augenblick der Gefahr kann sie sich zu einer festen schützenden Schicht verhärten. Ihre Herkunft prägt ihre Gestalt, nicht den Weg, den sie im Leben wählen.'
};
const BG_FLAVOR = {
  acolyte: 'Du hast zwischen Gebeten, Festtagen und den täglichen Sorgen einer Glaubensgemeinschaft gelebt. Ihre Rituale sind dir vertraut, und du hast gelernt, Menschen in schwierigen Zeiten beizustehen.',
  criminal: 'Du kennst die Hintergassen, die ungeschriebenen Regeln der Strasse und den Wert eines diskreten Kontakts. Wo andere vor verschlossenen Türen stehen, weisst du, nach welchen Möglichkeiten du suchen musst.',
  sage: 'Zwischen staubigen Regalen und alten Handschriften hast du gelernt, die richtigen Fragen zu stellen. Ein unbekanntes Zeichen oder eine vergessene Geschichte weckt deine Neugier.',
  soldier: 'Marsch, Wache und gemeinsamer Drill haben deinen Alltag geprägt. Du kennst die Anspannung vor einer Schlacht und weisst, wie wertvoll verlässliche Gefährten sind.',
  custom: 'Stelle deinen eigenen Hintergrund mit Fertigkeiten, Werkzeugübung und Herkunftstalent zusammen.'
};
const SUB_FLAVOR = {
  bar: { berserker: 'Du lässt dich ganz von der Wut tragen. Im Rausch schlägst du zusätzlich zu und wirst fast unaufhaltsam.', glut: 'In dir glimmt ein Feuer, das im Kampfrausch hervorbricht. Wer dich trifft, verbrennt sich die Finger.' },
  brd: { lore: 'Du sammelst Wissen wie andere Münzen: mehr Fertigkeiten, mehr Zauber, und Worte, die Feinde aus dem Takt bringen.', stars: 'Deine Lieder folgen den Sternen. Dein Licht schützt Verbündete und fällt als Strahl auf deine Feinde.' },
  cle: { life: 'Deine Gottheit ist die Quelle allen Lebens. Niemand heilt so kraftvoll wie du.', tide: 'Du dienst den Gezeiten – Ebbe und Flut, Welle und Strömung gehorchen deinen Gebeten.' },
  dru: { land: 'Du bist mit einer Landschaft verbunden – Wüste, Eis, gemässigtes Land oder Tropen – und schöpfst ihre Zauber.', storm: 'Du trägst den Sturm in dir. Wind hebt dich, Blitze folgen deinen Schlägen.' },
  fig: { champion: 'Pure körperliche Perfektion: Du triffst öfter kritisch und hältst länger durch als alle anderen.', warden: 'Du bist der Schild deiner Gruppe. Wer deine Verbündeten angreift, bekommt es mit dir zu tun.' },
  mon: { openhand: 'Die klassische Kampfkunst: Deine Schläge werfen um, stossen weg und rauben Reaktionen.', water: 'Du bewegst dich wie Wasser – weich im Ausweichen, unaufhaltsam im Angriff.' },
  pal: { devotion: 'Der Eid der Ritterlichkeit: Ehre, Pflicht und Schutz der Schwachen. Deine Waffe leuchtet heilig.', dawn: 'Du trägst das erste Licht des Tages. Untote und Unholde fürchten deinen Glanz.' },
  ran: { hunter: 'Der klassische Jäger: Du spezialisierst dich darauf, grosse Ziele und ganze Rudel zu Fall zu bringen.', stormh: 'Deine Pfeile tragen Blitz und Donner – du jagst wie ein Gewitter.' },
  rog: { thief: 'Flinke Finger und noch flinkere Beine. Du kletterst, stiehlst und benutzt Gegenstände schneller als alle anderen.', poison: 'Du kennst jedes Gift und jede Dosis. Deine Klingen sind nie einfach nur scharf.' },
  sor: { draconic: 'Drachenblut fliesst in dir: harte Schuppen, elementare Wucht und am Ende sogar Flügel.', moon: 'Der Mond hat dich gezeichnet. Seine Phasen formen deine Magie.' },
  wlk: { fiend: 'Dein Pakt gilt einem Wesen der Unterwelt. Es belohnt jeden Sieg mit neuer Kraft.' },
  wiz: { evoker: 'Du formst rohe Energie: Feuer, Blitz und Kälte, präzise genug, um Verbündete zu verschonen.', chrono: 'Du verbiegst die Zeit – einen Herzschlag vor, einen zurück.' },
  rk: { guard: 'Deine Runen schützen: Schilde, Bollwerke und Zeichen, die Schaden abfangen.', war: 'Deine Runen sind für den Kampf geschrieben und lassen deine Klinge brennen.', shift: 'Deine Runen verändern: Wege, Orte und sogar deine eigene Gestalt.' },
  bw: { battle: 'Du kämpfst mit Blut auf der Klinge – nah, hart und mit Kriegswaffen.', vein: 'Du liest Adern wie Landkarten und bringst fremdes Blut zum Stocken.', life: 'Du nutzt dein Blut, um andere zu heilen – ein Opfer für deine Gefährten.' },
  fk: { blade: 'Fluch und Klinge sind eins. Deine Treffer sitzen tiefer, deine kritischen Treffer kommen früher.', judge: 'Du sprichst Urteile – Flüche, die schwächen und zum Schweigen bringen.', shadow: 'Du jagst aus dem Schatten und beendest die Jagd, wenn deine Beute schwach ist.' },
  ma: { combat: 'Deine Geräte sind für den Kampf gebaut: modifizierte Waffen und eine schützende Panzerung.', field: 'Du flickst Freunde und Material mitten im Gefecht.', alch: 'Tinkturen, Dämpfe und Mixturen – du baust mit Chemie.' }
};
for (const [k, t] of Object.entries(CLASS_FLAVOR)) if (CLASSES[k]) CLASSES[k].flavor = t;
for (const [k, t] of Object.entries(SPECIES_FLAVOR)) if (SPECIES[k]) SPECIES[k].flavor = t;
for (const [k, t] of Object.entries(BG_FLAVOR)) if (BACKGROUNDS[k]) BACKGROUNDS[k].flavor = t;
for (const [k, m] of Object.entries(SUB_FLAVOR)) { const C = CLASSES[k]; if (!C) continue; for (const [id, t] of Object.entries(m)) { (C.subs || []).forEach((s) => { if (s.id === id && !s.desc) s.desc = t; }); if (C.sub && C.sub.id === id && !C.sub.desc) C.sub.desc = t; } }
