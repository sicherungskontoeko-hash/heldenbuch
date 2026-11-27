/* ==== Beschreibungen: Klassen, Unterklassen, Völker, Hintergründe (eigene Texte) ==== */
const CLASS_FLAVOR = {
  bar: 'Im Kampfrausch bündelst du urtümliche Kraft. Du hältst körperlichen Angriffen stand, setzt entschlossene Schläge und kannst auch ohne Rüstung kämpfen.',
  brd: 'Worte, Musik und Geschichten tragen deine Magie. Mit Inspiration stärkst du Verbündete, mit Zaubern und scharfem Verstand veränderst du den Verlauf einer Begegnung.',
  cle: 'Aus der Verbindung mit göttlichen Mächten schöpfst du Magie. Du kannst Verbündete heilen und schützen oder deine Überzeugungen im Kampf mit göttlicher Kraft verteidigen.',
  dru: 'Du schöpfst Magie aus der lebendigen Welt. Tiergestalten, Naturzauber und die Kräfte der Elemente geben dir vielfältige Wege, deine Umgebung zu gestalten.',
  fig: 'Disziplin, Übung und der richtige Augenblick bestimmen deinen Kampfstil. Du beherrschst zahlreiche Waffen und Rüstungen und entwickelst eigene Techniken für den Kampf.',
  mon: 'Durch die Schulung von Körper und Geist verwandelst du innere Konzentration in präzise Bewegungen. Deine Schnelligkeit und deine Kampftechniken machen dich auch ohne Rüstung gefährlich.',
  pal: 'Ein Eid bestimmt deinen Weg. Du vereinst Waffenfertigkeit und göttliche Magie, stärkst Verbündete durch deine Nähe und lässt deine Überzeugungen im Kampf Gestalt annehmen.',
  ran: 'Du liest Spuren, kennst die Gefahren der Wildnis und verbindest Waffenfertigkeit mit Naturmagie. Ob im Nahkampf oder aus der Ferne: Du verfolgst deine Beute mit Geduld und Präzision.',
  rog: 'Du erkennst Gelegenheiten, die anderen entgehen. Präzise Angriffe, geübte Fertigkeiten und rasche Bewegungen erlauben dir, Gefahren auf eigene Weise zu überwinden.',
  sor: 'Deine Magie entspringt einer inneren oder ererbten Kraft. Mit Zaubereipunkten veränderst du die Art, wie deine Zauber wirken, und entwickelst einen persönlichen Umgang mit deiner Gabe.',
  wlk: 'Deine Magie erwächst aus einem Pakt oder der Verbindung mit einer ausserweltlichen Macht. Paktmagie und schauerliche Anrufungen lassen dich deine Fähigkeiten auf ungewöhnliche Weise formen.',
  wiz: 'Dein Zauberbuch bewahrt das Wissen, das du auf deinen Reisen und durch Studium erwirbst. Mit sorgfältig vorbereiteter Magie stellst du dich wechselnden Herausforderungen.',
  rk: '✦ Du ritzt Zeichen der Macht in Stein, Stahl und Haut. Deine Runen verbinden Handwerk und Magie: Sie stärken deine Angriffe, schützen Gefährten und entfalten im richtigen Augenblick zusätzliche Kräfte.',
  bw: '✦ Du verwandelst die Kraft deines eigenen Blutes in Magie. Mit Blutriten kannst du Gegner schwächen, Wunden versorgen und Lebenskraft gezielt einsetzen, bezahlst dafür aber mit deinen eigenen Ressourcen.',
  fk: '✦ Du bindest Flüche an deine Waffe und richtest sie gegen ausgewählte Gegner. Deine Stärke liegt darin, Beute zu markieren, ihre Schwächen auszunutzen und den entscheidenden Treffer zu setzen.',
  ma: '✦ Zahnräder, Mechanik und alchemistische Stoffe bilden dein Handwerkszeug. Mit selbst entwickelten Modulen und Geräten passt du deine Ausrüstung an die Herausforderungen des Augenblicks an.'
};
const SPECIES_FLAVOR = {
  dragonborn: 'Drachenblütige tragen das Erbe der Drachen in ihren Schuppen und ihrer Atemwaffe. Die Abstammung prägt die Schadensart ihres Atems und ihre Widerstandskraft.',
  dwarf: 'Zwerge sind eng mit vielen Traditionen des Steinhandwerks verbunden. Ihre Dunkelsicht und Widerstandskraft gegen Gift helfen ihnen, auch in den Tiefen zu bestehen.',
  elf: 'Elfen sind langlebige Humanoide, deren Abstammung unterschiedliche magische Gaben prägt. Statt gewöhnlichen Schlafs können sie in einer tiefen Trance ruhen.',
  gnome: 'Gnome sind klein und besitzen eine besondere Widerstandskraft gegen manche geistigen Einflüsse. In vielen ihrer Gemeinschaften werden Geschichten, feines Handwerk und die Kunst der Illusion gepflegt; ihre magischen Gaben unterscheiden sich nach Abstammung.',
  goliath: 'Goliaths tragen übernatürliche Gaben ihrer Riesenahnen in sich. Mit wachsender Erfahrung können sie vorübergehend eine grössere Gestalt annehmen.',
  halfling: 'Halblinge sind klein und beweglich. Ihre besonderen Gaben helfen ihnen, sich zwischen grösseren Kreaturen zu bewegen, Furcht zu widerstehen und unglückliche Würfe zu wiederholen.',
  human: 'Von den entlegensten Dörfern bis in die grossen Städte gehen Menschen ganz unterschiedliche Wege. Ihre Vielseitigkeit zeigt sich in den Fertigkeiten, Talenten und Geschichten, die sie auf ihren Reisen erwerben.',
  orc: 'Orks besitzen ausgeprägte Ausdauer, Dunkelsicht und einen übernatürlichen Adrenalinschub. Selbst eine schwere Verletzung kann ihre Entschlossenheit nicht sofort brechen.',
  tiefling: 'Tieflinge tragen das Erbe unholdhafter Mächte. Hörner, ein Schweif oder andere ungewöhnliche Merkmale können ihre Herkunft sichtbar machen; ihre angeborene Magie folgt ihrer Abstammung.',
  halfelf: 'Halbelfen vereinen verschiedene Abstammungen in sich. Ihre vielseitigen Fertigkeiten, Dunkelsicht und Feenahnen eröffnen unterschiedliche Lebenswege. (Ältere Spezies, SRD 5.1.)',
  halforc: 'Halborks tragen orkische und menschliche Abstammung in sich. Ihre unerbittliche Ausdauer hilft ihnen, einen schweren Treffer zu überstehen, und kritische Nahkampfwaffentreffer können besonders wuchtig ausfallen. (Ältere Spezies, SRD 5.1.)',
  mykori: '✦ Mykori sind Pilzwesen aus den feuchten Tiefen, wo kaum ein Sonnenstrahl den Boden berührt. Ein feines Sporennetz verbindet ihre Gemeinschaften, und ihre Sporen dienen ihnen auch zur Verteidigung. Wie ein Mykori ausserhalb seines Netzwerks lebt, ist Teil seiner persönlichen Geschichte.',
  vesperkin: '✦ Als Kinder der Dämmerung tragen die Dämmerlinge Schatten in ihrer Gestalt. Wo das Licht schwindet, helfen ihnen ihre Gaben, sich zu verbergen und zwischen Schatten zu wechseln. Ob sie in der Nacht Zuflucht suchen oder unter anderen Völkern leben, entscheiden sie selbst.',
  steinblut: '✦ In den Adern der Steinblütigen fliesst Mineral. Ihre schwere Gestalt erinnert an uralten Fels, und für kurze Zeit können sie ihre Haut verhärten. Ihre Herkunft bestimmt weder ein bestimmtes Temperament noch einen vorgegebenen Lebensweg.'
};
const BG_FLAVOR = {
  acolyte: 'Im Dienst einer Glaubensgemeinschaft hast du ihre Rituale und Gebete kennengelernt. Zwischen Alltag, Andacht und den Sorgen der Menschen hast du deinen eigenen Weg gefunden.',
  criminal: 'Du hast gelernt, zwischen offiziellen Regeln und den ungeschriebenen Gesetzen der Strasse zu leben. Ein diskretes Wort oder ein geschickter Griff kann dir Türen öffnen.',
  sage: 'Zwischen staubigen Regalen, alten Handschriften und geduldigen Lehrmeistern hast du gelernt, den richtigen Fragen nachzugehen.',
  soldier: 'Marsch, Wache und gemeinsamer Drill haben dich geprägt. Du kennst das Gewicht von Verantwortung, die Stille vor dem Aufbruch und den Wert verlässlicher Gefährten.',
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
