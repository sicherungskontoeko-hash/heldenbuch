/* ---------- Weitere magische Gegenstände aus dem SRD 5.2.1 (eigene deutsche Kurzfassung) ----------
   Felder wie in MAGIC_ITEMS: r = Seltenheit, att = Einstimmung, wpn/arm/shd/ac/save/atk/set = wird eingerechnet,
   cons = Verbrauchsgut, use = Nutzungen, curse = verflucht (☠). Alles andere entscheidet die Spielleitung am Tisch. */
(() => {
  const U = 'ungewöhnlich', S_ = 'selten', SS = 'sehr selten', L = 'legendär', V = 'variabel', A = 'Artefakt';
  const I = (name, r, att, text, more) => Object.assign({ name, r, att: !!att, text }, more || {});
  Object.assign(MAGIC_ITEMS, {
    /* Waffen */
    'ammo-1': I('Munition +1', U, 0, '+1 auf Angriff und Schaden. Nach einem Treffer ist das Geschoss nicht mehr magisch. Meist zu 10 oder 20 Stück.', { cons: true }),
    'ammo-2': I('Munition +2', S_, 0, '+2 auf Angriff und Schaden. Nach einem Treffer nicht mehr magisch.', { cons: true }),
    'ammo-3': I('Munition +3', SS, 0, '+3 auf Angriff und Schaden. Nach einem Treffer nicht mehr magisch.', { cons: true }),
    'ammo-slaying': I('Tötende Munition', SS, 0, 'Gegen einen bestimmten Kreaturentyp (SL wählt): Das Ziel legt einen KON-Rettungswurf gegen SG 17 ab. Bei Misserfolg erleidet es zusätzlich 6W10 Energieschaden, bei Erfolg die Hälfte. Danach nicht mehr magisch.', { cons: true }),
    'berserker-axe': I('Berserkeraxt', S_, 1, '+1 auf Angriffs- und Schadenswürfe mit der Axt. Während der Einstimmung steigt dein TP-Maximum um 1 je Charakterstufe. Fluch: Mit der Einstimmung geht der Fluch auf dich über. Solange du verflucht bist, willst du die Waffe nicht hergeben, hältst sie in Reichweite und hast Nachteil auf Angriffe mit anderen Waffen. Verursacht eine andere Kreatur Schaden an dir, während du die Waffe bei dir hast, lege einen WEI-Rettungswurf gegen SG 15 ab. Bei Misserfolg verfällst du in Raserei: Die dir räumlich nächstgelegene sicht- oder hörbare Kreatur gilt als Feind (bei Gleichstand zufällig wählen). In jedem Zug näherst du dich ihr so weit wie möglich und führst die Angriffsaktion gegen sie aus. Kannst du sie nicht mit der Waffe erreichen, endet dein Zug nach Ausschöpfen deiner Bewegung. Stirbt sie oder kannst du sie nicht mehr wahrnehmen, wird die nächstgelegene wahrnehmbare Kreatur dein neues Ziel. Die Raserei endet zu Beginn deines Zuges, wenn du im Umkreis von 18 m keine Kreatur siehst oder hörst. Fluch und Raserei manuell verwalten.', { wpn: 1, curse: true, hpAttuned: 1, weaponKinds:['battleaxe','greataxe','halberd'] }),
    'dagger-venom': I('Giftdolch', S_, 0, '+1 auf Angriff und Schaden. Bonusaktion: Klinge vergiften (bis zu 1 Minute oder bis zum nächsten Treffer). Beim Treffer KON SG 15, sonst 2W10 Gift und 1 Minute vergiftet. Danach erst ab dem nächsten Morgengrauen wieder.', { wpn: 1 }),
    'dancing-sword': I('Tanzendes Schwert', SS, 1, 'Bonusaktion: Das Schwert schwebt bis 9 m weit und greift selbstständig an (dein Angriffswurf). Bis zu viermal, dann kehrt es zurück.'),
    'defender': I('Verteidiger', L, 1, '+3 auf Angriff und Schaden. Beim ersten Angriff im Zug kannst du einen Teil des Bonus auf deine RK verschieben (bis zu deinem nächsten Zug).', { wpn: 3 }),
    'dragon-slayer': I('Drachentöter', S_, 0, '+1 auf Angriff und Schaden. Gegen Drachen zusätzlich 3W6 Schaden.', { wpn: 1 }),
    'dwarven-thrower': I('Zwergenwerfer', SS, 1, 'Kriegshammer +3, wurffähig (6/18 m), kehrt nach dem Wurf zurück. Fernkampftreffer: +1W8 Energie, gegen Riesen +2W8.', { wpn: 3 }),
    'frost-brand': I('Frostbrand', SS, 1, 'Treffer: zusätzlich 1W6 Kälteschaden. Resistenz gegen Feuer. Bei Frost leuchtet die Klinge. Sie kann Feuer löschen.', { extra: '1W6', extraT: 'Kälte' }),
    'giant-slayer': I('Riesentöter', S_, 0, '+1 auf Angriff und Schaden. Gegen Riesen zusätzlich 2W6 Schaden und STÄ SG 15, sonst liegend.', { wpn: 1 }),
    'hammer-thunderbolts': I('Donnerkeilhammer', L, 1, '+1 auf Angriff und Schaden, 5 Ladungen: als Wurf (6/18 m) mit Donnerschlag. Mit Gürtel und Handschuhen der Riesenstärke deutlich mächtiger.', { wpn: 1 }),
    'holy-avenger': I('Heiliger Rächer', L, 1, '+3 auf Angriff und Schaden. Gegen Unholde und Untote zusätzlich +2W10 gleissender Schaden. Du und deine Verbündeten in 3 m habt Vorteil auf Rettungswürfe gegen Zauber. Einstimmung nur für Paladine.', { wpn: 3 }),
    'javelin-lightning': I('Blitzspeer', U, 0, 'Treffer wahlweise als Blitzschaden statt Stich. Geworfen auf ein Ziel in bis zu 36 m: statt des Angriffswurfs ein 1,5 m breiter Blitz zwischen dir und dem Ziel. Das Ziel und alle anderen in der Linie (ausser dir): GES SG 13, 4W6 Blitz, halb bei Erfolg. Danach erscheint der Speer wieder in deiner Hand. Erst ab dem nächsten Morgengrauen wieder.'),
    'luck-blade': I('Glücksklinge', L, 1, '+1 auf Angriff und Schaden; +1 auf Rettungswürfe, solange du sie bei dir trägst. 1× bis zum nächsten Morgengrauen einen misslungenen W20-Test wiederholen, sofern du nicht kampfunfähig bist; das zweite Ergebnis gilt. 1W3 Wunschladungen: Eine Ladung wirkt Wunsch, höchstens eine pro Morgengrauen; ohne Ladungen verliert die Klinge diese Eigenschaft.', { wpn: 1, save: 1 }),
    'mace-disruption': I('Streitkolben der Zerstörung', S_, 1, 'Gegen Unholde und Untote +2W6 gleissend; bleiben sie bei 25 TP oder weniger, WEI SG 15 oder vernichtet. Leuchtet 6 m hell.'),
    'mace-smiting': I('Streitkolben des Schmetterns', S_, 0, '+1 auf Angriff und Schaden, gegen Konstrukte +3. Bei einer 20 zusätzliche 7 Wucht (gegen Konstrukte 14).', { wpn: 1 }),
    'mace-terror': I('Streitkolben des Schreckens', S_, 1, '3 Ladungen: Kreaturen in 9 m WEI SG 15, sonst 1 Minute verängstigt und auf der Flucht.'),
    'nine-lives': I('Neunlebenräuber', SS, 1, '+2 auf Angriff und Schaden. Bei einer 20 gegen ein Ziel unter 100 TP: KON SG 15, sonst stirbt es (1W8+1 Ladungen).', { wpn: 2 }),
    'oathbow': I('Schwurbogen', SS, 1, 'Beim Fernkampfangriff mit dem Bogen erklärst du das Ziel zum geschworenen Feind (bis es stirbt oder 7 Tage später der Morgen anbricht; nur einer zugleich, ein neuer erst nach dem nächsten Morgengrauen). Gegen ihn: Vorteil mit diesem Bogen, kein Nachteil auf grosse Distanz, halbe und Dreivierteldeckung zählen nicht, Treffer +3W6 Stich. Solange er lebt, hast du Nachteil auf Angriffe mit allen anderen Waffen.'),
    'scimitar-speed': I('Krummsäbel der Schnelligkeit', SS, 1, '+2 auf Angriff und Schaden. Ein zusätzlicher Angriff als Bonusaktion in jedem Zug.', { wpn: 2 }),
    'sun-blade': I('Sonnenklinge', S_, 1, 'Griff ohne Klinge: Als Bonusaktion erzeugst du eine Klinge aus Licht. +2 auf Angriff und Schaden; die Klinge verursacht gleissenden Schaden, gegen Untote zusätzlich +1W8.', { wpn: 2 }),
    'sword-life': I('Schwert des Lebensraubs', S_, 1, 'Bei einer 20: zusätzlich 15 nekrotischer Schaden, und du erhältst 15 temporäre TP. Gilt nicht gegen Konstrukte und Untote.'),
    'sword-sharpness': I('Schwert der Schärfe', SS, 1, 'Gegen Gegenstände maximaler Schaden. Bei einer 20: zusätzlich 14 Hieb und W20 – bei 20 wird ein Körperteil abgetrennt. Leuchtet auf Befehl.'),
    'sword-wounding': I('Schwert des Verwundens', S_, 1, 'Treffer: +2W6 nekrotischer Schaden. Misslingt dem Ziel ein KON-Rettungswurf gegen SG 15, kann es bis zum Beginn deines nächsten Zuges nicht geheilt werden.'),
    'trident-fish': I('Dreizack der Fischbeherrschung', U, 1, '3 Ladungen: Tier beherrschen (SG 15) auf ein Tier mit Schwimmbewegung.'),
    'vicious-weapon': I('Grausame Waffe', S_, 0, 'Jeder Treffer verursacht zusätzlich 2W6 Schaden der Waffenart.', { extra: '2W6', extraT: 'Waffenschaden' }),
    'vorpal-sword': I('Vorpalschwert', L, 1, '+3 auf Angriff und Schaden, ignoriert Resistenz gegen Hieb. Bei einer 20 wird dem Ziel der Kopf abgetrennt, sofern es einen hat und ihn braucht (sonst +30 Hieb).', { wpn: 3 }),
    /* Rüstungen und Schilde */
    'adamantine-armor': I('Adamantrüstung', U, 0, 'Mittlere oder schwere Rüstung: Kritische Treffer gegen dich werden zu normalen Treffern.'),
    'mithral-armor': I('Mithralrüstung', U, 0, 'Mittlere oder schwere Rüstung ohne Nachteil auf Heimlichkeit und ohne Stärkeanforderung.'),
    'armor-invulnerability': I('Rüstung der Unverwundbarkeit', L, 1, 'Plattenpanzer: Resistenz gegen Wucht-, Stich- und Hiebschaden. 1× pro Tag für 10 Minuten Immunität gegen diese Schadensarten.'),
    'armor-resistance': I('Rüstung der Resistenz', S_, 1, 'Resistenz gegen eine Schadensart (beim Fund festgelegt).'),
    'armor-vulnerability': I('Rüstung der Verwundbarkeit', S_, 1, 'Resistenz gegen Wucht-, Stich- oder Hiebschaden. Fluch: Gegen die beiden anderen Schadensarten bist du verwundbar, und du willst die Rüstung nicht ablegen.', { curse: true }),
    'demon-armor': I('Dämonenrüstung', SS, 1, '+1 RK, du sprichst Abyssisch, waffenlose Schläge 1W8 Hieb +1. Fluch: Ablegen nur mit Fluch brechen; Nachteil gegen Dämonen.', { arm: 1, curse: true }),
    'dragon-scale': I('Drachenschuppenpanzer', SS, 1, '+1 RK, Vorteil auf Rettungswürfe gegen Drachenodem und Resistenz gegen die Schadensart des Drachen. 1× pro Tag kannst du den nächsten Drachen dieser Art spüren.', { arm: 1 }),
    'dwarven-plate': I('Zwergenplatte', SS, 0, '+2 RK. Wirst du gegen deinen Willen über den Boden bewegt, kannst du die Strecke als Reaktion um bis zu 3 m verkürzen.', { arm: 2 }),
    'elven-chain': I('Elfenkette', S_, 0, '+1 RK. Du giltst im Tragen dieser Rüstung als geübt, auch ohne Übung in mittlerer oder schwerer Rüstung.', { arm: 1 }),
    'glamoured-studded': I('Verzauberte beschlagene Lederrüstung', S_, 0, '+1 RK. Als Bonusaktion lässt du die Rüstung wie gewöhnliche Kleidung oder eine andere Rüstung aussehen.', { arm: 1 }),
    'plate-ethereal': I('Ätherischer Plattenpanzer', L, 1, 'Magieaktion: Du wirst ätherisch wie mit dem Zauber Ätherisch werden, bis zu 10 Minuten, 1× pro Tag.'),
    'animated-shield': I('Belebter Schild', SS, 1, 'Bonusaktion: Der Schild schwebt 1 Minute lang und schützt dich, ohne dass du ihn hältst.'),
    'arrow-shield': I('Pfeilfangender Schild', S_, 1, '+2 RK gegen Fernkampfangriffe zusätzlich. Reaktion: Ein Fernangriff auf jemanden in 1,5 m trifft stattdessen dich.'),
    'shield-missile': I('Schild der Geschossanziehung', S_, 1, 'Resistenz gegen Fernkampfwaffen. Fluch: Fernangriffe auf Ziele in 3 m treffen stattdessen dich.', { curse: true }),
    'spellguard-shield': I('Zauberwehrschild', SS, 1, 'Vorteil auf Rettungswürfe gegen Zauber und magische Effekte; Zauberangriffe gegen dich haben Nachteil.'),
    /* Ringe */
    'ring-animal': I('Ring des Tiereinflusses', S_, 0, '3 Ladungen: Tierfreundschaft, Furcht (nur Tiere) oder Mit Tieren sprechen (SG 13).'),
    'ring-djinni': I('Ring der Dschinnbeschwörung', L, 1, 'Magieaktion: Ein Dschinn erscheint und dient dir bis zu 1 Stunde (Konzentration). Danach 24 Stunden Pause.'),
    'ring-elemental': I('Ring der Elementarbeherrschung', L, 1, 'An eine Elementarebene gebunden: Elementare dieser Ebene haben Nachteil gegen dich, dazu Zauber und Fähigkeiten je nach Element.'),
    'ring-evasion': I('Ring des Ausweichens', S_, 1, '3 Ladungen: Als Reaktion kannst du einen misslungenen GES-Rettungswurf in einen Erfolg verwandeln.'),
    'ring-free': I('Ring der Bewegungsfreiheit', S_, 1, 'Schwieriges Gelände kostet nichts extra. Magie kann dich nicht verlangsamen, lähmen oder festsetzen.'),
    'ring-invisibility': I('Ring der Unsichtbarkeit', L, 1, 'Magieaktion: Du wirst unsichtbar, bis du den Ring abziehst oder dich mit einer Bonusaktion wieder zeigst.'),
    'ring-jumping': I('Ring des Springens', U, 1, 'Du kannst Springen auf dich wirken.'),
    'ring-mind': I('Ring der Gedankenabschirmung', U, 1, 'Immun gegen Gedankenlesen sowie das Erkennen von Lügen und deiner Gesinnung. Telepathie nur mit deiner Erlaubnis.'),
    'ring-regeneration': I('Ring der Regeneration', SS, 1, 'Alle 10 Minuten erhältst du 1W6 TP zurück (ab 1 TP). Verlorene Körperteile wachsen nach.'),
    'ring-shooting': I('Ring der Sternschnuppen', SS, 1, 'Licht, Tanzende Lichter; 6 Ladungen für Feenfeuer, Kugelblitze und Sternschnuppen (je 4W4 bzw. 2W4 Feuer).'),
    'ring-spell-storing': I('Ring der Zauberspeicherung', S_, 1, 'Speichert Zauber mit insgesamt bis zu 5 Zaubergraden. Der Träger kann sie später wirken.'),
    'ring-spell-turning': I('Ring der Zauberumkehr', L, 1, 'Vorteil auf Rettungswürfe gegen Zauber. Erfolg gegen einen Zauber bis Grad 7: keine Wirkung; Einzelziel-Zauber kannst du zurückwerfen.'),
    'ring-swimming': I('Ring des Schwimmens', U, 0, 'Schwimmbewegung 12 m.'),
    'ring-telekinesis': I('Ring der Telekinese', SS, 1, 'Du kannst Telekinese wirken.'),
    'ring-ram': I('Ring des Widders', S_, 1, '3 Ladungen: Fernzauberangriff (18 m, +7), je Ladung 2W10 Energie und Wegstossen; auch zum Aufbrechen von Türen.'),
    'ring-wishes': I('Ring der drei Wünsche', L, 0, '3 Ladungen: je ein Wunsch. Danach nicht mehr magisch.'),
    'ring-warmth': I('Ring der Wärme', U, 1, 'Kälteschaden wird um 2W8 verringert. Unempfindlich gegen Kälte bis −18 °C.'),
    'ring-xray': I('Ring des Röntgenblicks', S_, 1, 'Magieaktion: 1 Minute durch feste Stoffe sehen (9 m). Bei mehrmaliger Nutzung am selben Tag: KON SG 15, sonst Erschöpfung.'),
    /* Stäbe, Zepter, Zauberstäbe */
    'rod-absorption': I('Zepter der Absorption', SS, 1, 'Reaktion: Ein Zauber, der nur dich zum Ziel hat, wird aufgesogen. Die Energie kannst du für eigene Zauberplätze nutzen (bis 50 Grade).'),
    'rod-alertness': I('Zepter der Wachsamkeit', SS, 1, 'Vorteil auf Wahrnehmung und Initiative. Zauber zur Erkennung, 1× pro Tag ein schützendes Feld (+1 RK für Verbündete).'),
    'rod-lordly': I('Zepter der Herrschermacht', L, 1, 'Streitkolben +3 mit sechs Knöpfen: Flammenklinge, Streitaxt, Speer, Kletterstange, Rammbock, Kompass. Dazu Lähmen, Verängstigen und Lebensentzug.', { wpn: 3 }),
    'rod-rulership': I('Zepter der Herrschaft', S_, 1, '1× pro Tag: Kreaturen deiner Wahl in 36 m legen einen WEI-Rettungswurf gegen SG 15 ab. Bei Misserfolg sind sie 8 Stunden bezaubert.'),
    'rod-security': I('Zepter der Sicherheit', SS, 0, 'Magieaktion: Du und bis zu 199 Gefährten gelangen in eine sichere Halbebene. Höchstdauer: 200 Tage geteilt durch die Anzahl der Anwesenden.'),
    'staff-charming': I('Stab der Bezauberung', S_, 1, '10 Ladungen: Person bezaubern, Befehl, Sprachen verstehen. Reaktion gegen Bezauberung, Zurückwerfen der Wirkung.'),
    'staff-fire': I('Stab des Feuers', SS, 1, 'Resistenz gegen Feuer. 10 Ladungen: Brennende Hände, Feuerball, Feuerwand.'),
    'staff-frost': I('Stab des Frosts', SS, 1, 'Resistenz gegen Kälte. 10 Ladungen: Nebelwolke, Eissturm, Eiswand, Kältekegel.'),
    'staff-healing': I('Stab der Heilung', S_, 1, '10 Ladungen: Wunden heilen, Massen-Wunden heilen, Schwache Genesung.'),
    'staff-power': I('Stab der Macht', SS, 1, 'Kampfstab +2; +2 auf RK, Rettungswürfe und Zauberangriffe. 20 Ladungen für mächtige Zauber. Kann vergeltend zerbrochen werden.', { wpn: 2, ac: 2, save: 2, atk: 2 }),
    'staff-striking': I('Stab des Schlagens', SS, 1, 'Kampfstab +3. 10 Ladungen: Bei einem Treffer +1W6 Energieschaden pro Ladung (bis 3).', { wpn: 3 }),
    'staff-insects': I('Stab der Insektenschwärme', S_, 1, '10 Ladungen: Insektenwolke (stark verdeckt) oder Insektenplage.'),
    'staff-magi': I('Stab der Magier', L, 1, 'Kampfstab +2, +2 auf Zauberangriffe, 50 Ladungen, Zauberabsorption, viele mächtige Zauber.', { wpn: 2, atk: 2 }),
    'staff-python': I('Stab der Python', U, 1, 'Magieaktion: Der Stab wird zur Riesenwürgeschlange, die dir gehorcht.'),
    'staff-woodlands': I('Stab der Wälder', S_, 1, 'Kampfstab +2, +2 auf Zauberangriffe. 6 Ladungen für Naturzauber; kann zum Baum werden.', { wpn: 2, atk: 2 }),
    'staff-thunder': I('Stab des Donners und Blitzes', SS, 1, 'Kampfstab +2. Je 1× pro Tag: Blitz, Donner, Blitzschlag, Donnerknall und beides zusammen.', { wpn: 2 }),
    'staff-withering': I('Stab des Verwelkens', S_, 1, '3 Ladungen: Treffer +2W10 nekrotisch und KON SG 15, sonst 1 Stunde Nachteil auf STÄ- und KON-Würfe.'),
    'wand-binding': I('Zauberstab der Fesselung', S_, 1, '7 Ladungen: Person festhalten, Monster festhalten (SG 17). Reaktion: Vorteil gegen Festsetzen und Lähmen.'),
    'wand-enemy': I('Zauberstab der Feindentdeckung', S_, 1, '7 Ladungen: Zeigt 1 Minute lang die Richtung des nächsten feindseligen Wesens innerhalb von 18 m an.'),
    'wand-fear': I('Zauberstab der Furcht', S_, 1, '7 Ladungen: Befehl (fliehen) oder Furcht (SG 15).'),
    'wand-fireballs': I('Zauberstab der Feuerbälle', S_, 1, '7 Ladungen: Feuerball (SG 15), pro zusätzlicher Ladung ein Grad höher (max. 3).'),
    'wand-lightning': I('Zauberstab der Blitze', S_, 1, '7 Ladungen: Blitzstrahl (SG 15), pro zusätzlicher Ladung ein Grad höher (max. 3).'),
    'wand-detect': I('Zauberstab der Magieentdeckung', U, 0, '3 Ladungen: Magie entdecken.'),
    'wand-missiles': I('Zauberstab der Magischen Geschosse', U, 0, '7 Ladungen: Magisches Geschoss, pro zusätzlicher Ladung ein Grad höher (max. 3).'),
    'wand-paralysis': I('Zauberstab der Lähmung', S_, 1, '7 Ladungen: Strahl (18 m), KON SG 15, sonst 1 Minute gelähmt (Wiederholung am Zugende).'),
    'wand-polymorph': I('Zauberstab der Verwandlung', SS, 1, '7 Ladungen: Verwandlung (SG 15).'),
    'wand-secrets': I('Zauberstab der Geheimnisse', U, 0, '3 Ladungen: zeigt auf Geheimtüren und Fallen in 18 m.'),
    'wand-web': I('Zauberstab der Netze', U, 1, '7 Ladungen: Netz (SG 13).'),
    'wand-wonder': I('Zauberstab der Wunder', S_, 1, '7 Ladungen: Ein zufälliger Effekt (W100) entsteht – von Schmetterlingen bis Feuerball.'),
    /* Wundersame Gegenstände */
    'amulet-proof': I('Amulett gegen Entdeckung', U, 1, 'Du kannst nicht durch Erkenntniszauber oder magische Ausspähung wahrgenommen werden.'),
    'amulet-planes': I('Amulett der Ebenen', SS, 1, 'Magieaktion und INT (Arkane Kunde) SG 15: Ebenenwechsel zu einem bekannten Ort. Misslingt es, landet ihr irgendwo.'),
    'apparatus-crab': I('Krebsapparat', L, 0, 'Ein eisernes Fass, das sich in einen steuerbaren Krebs verwandelt (für zwei Insassen, 10 Hebel).'),
    'bag-beans': I('Bohnenbeutel', S_, 0, '3W4 Bohnen: Ausgeschüttet explodieren sie (GES SG 15, 5W4 Feuer); gepflanzt geschieht etwas Zufälliges.'),
    'bag-devouring': I('Beutel des Verschlingens', SS, 0, 'Sieht aus wie ein Nimmervoller Beutel, ist aber das Maul eines Wesens: Was hineinkommt, kann verschlungen werden.', { curse: true }),
    'bag-tricks': I('Trickbeutel', U, 0, '3× pro Tag: Ein Fellknäuel wird zu einem zufälligen Tier, das dir 1 Stunde hilft.'),
    'bead-force': I('Kraftperle', S_, 0, 'Wurf (18 m): 3-m-Kugel, GES SG 15, 5W4 Energie; wer scheitert, ist 1 Minute in einer Kraftkugel gefangen.', { cons: true }),
    'belt-dwarven': I('Gürtel des Zwergenvolks', S_, 1, 'KON +2 (max. 20), Zwergisch, Vorteil gegen Gift und Resistenz gegen Gift, Dunkelsicht 18 m, Vorteil bei Zwergen.'),
    'belt-stone': I('Gürtel der Steinriesenstärke', SS, 1, 'Deine Stärke beträgt 23, sofern sie nicht schon höher ist.', { set: { str: 23 } }),
    'belt-cloud': I('Gürtel der Wolkenriesenstärke', L, 1, 'Deine Stärke beträgt 27, sofern sie nicht schon höher ist.', { set: { str: 27 } }),
    'belt-storm': I('Gürtel der Sturmriesenstärke', L, 1, 'Deine Stärke beträgt 29, sofern sie nicht schon höher ist.', { set: { str: 29 } }),
    'boots-levitation': I('Stiefel der Levitation', S_, 1, 'Du kannst Levitation auf dich wirken.'),
    'boots-winter': I('Stiefel der Winterlande', U, 1, 'Resistenz gegen Kälte. Eis und Schnee gelten für dich nicht als schwieriges Gelände.'),
    'bowl-water': I('Schale der Wasserelementare', S_, 0, '1× pro Tag: Beschwört einen Wasserelementar, der dir 1 Stunde gehorcht.'),
    'bracers-archery': I('Armschienen des Bogenschiessens', U, 1, 'Übung mit Lang- und Kurzbogen, +2 Schaden mit ihnen.'),
    'brazier-fire': I('Kohlenbecken der Feuerelementare', S_, 0, '1× pro Tag: Beschwört einen Feuerelementar, der dir 1 Stunde gehorcht.'),
    'brooch-shielding': I('Brosche der Abschirmung', U, 1, 'Resistenz gegen Energie, immun gegen Magisches Geschoss.'),
    'broom-flying': I('Fliegender Besen', U, 1, 'Flugbewegung 15 m (9 m mit über 100 kg).'),
    'candle-invocation': I('Kerze der Anrufung', SS, 1, 'Brennt 4 Stunden: Kreaturen deiner Gesinnung haben Vorteil; ein Kleriker oder Druide kann Zauber ersten Grades ohne Platz wirken.'),
    'carpet-flying': I('Fliegender Teppich', SS, 0, 'Fliegt auf Befehl, je nach Grösse mit 1–4 Personen und 9–24 m Flug.'),
    'censer-air': I('Räuchergefäss der Luftelementare', S_, 0, '1× pro Tag: Beschwört einen Luftelementar, der dir 1 Stunde gehorcht.'),
    'chime-opening': I('Glocke des Öffnens', S_, 0, '10 Anwendungen: Klopfen wirken (schliesst auf, was in 36 m verschlossen ist).'),
    'circlet-blasting': I('Diadem der Zerstörung', U, 0, '1× pro Tag: Sengender Strahl (+5 auf Treffer).', { use: { n: 1, reset: 'long', name: 'Diadem: Sengender Strahl' } }),
    'cloak-arachnida': I('Umhang der Spinne', SS, 1, 'Resistenz gegen Gift, Spinnenklettern, Netze halten dich nicht; 1× pro Tag Netz wirken.'),
    'cloak-displacement': I('Umhang der Verschiebung', S_, 1, 'Angriffe gegen dich haben Nachteil. Erleidest du Schaden, setzt diese Wirkung bis zu deinem nächsten Zug aus.'),
    'cloak-bat': I('Umhang der Fledermaus', S_, 1, 'Vorteil auf Heimlichkeit. Im Dunkeln Flugbewegung 12 m; 1× pro Tag in eine Fledermaus verwandeln.'),
    'cloak-manta': I('Umhang des Mantarochens', U, 1, 'Unter Wasser atmen, Schwimmbewegung 18 m.'),
    'crystal-ball': I('Kristallkugel', SS, 1, 'Ausspähung (SG 17) wirken.'),
    'crystal-ball-mind': I('Kristallkugel der Gedanken', L, 1, 'Ausspähung (SG 17) und dabei Gedanken lesen.'),
    'crystal-ball-telepathy': I('Kristallkugel der Telepathie', L, 1, 'Ausspähung (SG 17), Telepathie und Einflüsterung durch den Sensor.'),
    'crystal-ball-truesight': I('Kristallkugel der Wahrsicht', L, 1, 'Ausspähung (SG 17) mit Wahrsicht 36 m am Sensor.'),
    'cube-force': I('Kraftwürfel', S_, 1, '10 Ladungen: Sechs Seiten erzeugen verschiedene Kraftbarrieren um dich.'),
    'cubic-gate': I('Würfeltor', L, 0, '3 Ladungen: Seiten führen zu sechs Ebenen – Portal öffnen oder Ebenenwechsel.'),
    'decanter-water': I('Karaffe des endlosen Wassers', U, 0, 'Wasser auf Befehl: 4 Liter, Quelle oder kräftiger Strahl (STÄ SG 13 oder umgestossen).'),
    'deck-illusions': I('Kartenspiel der Illusionen', U, 0, 'Eine gezogene Karte wird zur Illusion eines Wesens, bis sie zerstört wird.'),
    'dimensional-shackles': I('Dimensionsfesseln', S_, 0, 'Gefesselte Kreaturen können weder teleportieren noch die Ebene wechseln.'),
    'dragon-orb': I('Drachenkugel', A, 1, 'Artefakt: CHA SG 15 beim Gebrauch, sonst beherrscht dich die Kugel. Sie ruft Drachen und hat viele Zauber.'),
    'dust-disappearance': I('Staub des Verschwindens', U, 0, 'Du und alles in 3 m werdet 2W4 Minuten unsichtbar.', { cons: true }),
    'dust-dryness': I('Staub der Trockenheit', U, 0, '1W6+4 Prisen: Lässt bis zu 4,5 m Wasser zu einer Perle werden; Wasserwesen nehmen 10W6 nekrotisch (KON SG 13).', { cons: true }),
    'dust-sneezing': I('Staub des Niesens und Erstickens', U, 0, 'Sieht aus wie Staub des Verschwindens: Alle in 9 m KON SG 15, sonst niesend und erstickend kampfunfähig.', { cons: true, curse: true }),
    'efficient-quiver': I('Praktischer Köcher', U, 0, 'Fasst 60 Pfeile, 18 Wurfspeere und 6 lange Gegenstände, wiegt immer 1 kg.', { kg: 1 }),
    'efreeti-bottle': I('Efriti-Flasche', SS, 0, 'Beim ersten Öffnen erscheint ein Efriti: Er greift an, dient eine Stunde oder gewährt drei Wünsche (W100).'),
    'elemental-gem': I('Elementarjuwel', U, 0, 'Zerbrochen beschwört es einen Elementar (je nach Stein), der dir 1 Stunde gehorcht.', { cons: true }),
    'eversmoking-bottle': I('Ewig rauchende Flasche', U, 0, 'Aus der geöffneten Flasche quillt dichter Rauch (18 m und wachsend, stark verdeckt).'),
    'eyes-charming': I('Linsen der Bezauberung', U, 1, '3 Ladungen: Person bezaubern (SG 13).'),
    'eyes-minute': I('Linsen der Feinsicht', U, 0, 'Vorteil auf Nachforschungen an Dingen in 30 cm.'),
    'eyes-eagle': I('Adleraugen', U, 1, 'Vorteil auf Wahrnehmung, die auf Sicht beruht. Du erkennst Details auf grosse Entfernung.'),
    'feather-token': I('Federzeichen', V, 0, 'Einmalig: Anker, Vogel, Fächer, Boot, Peitsche oder Baum (Art beim Fund festgelegt).', { cons: true }),
    'figurine': I('Figur der wundersamen Kraft', V, 0, 'Eine Statuette wird zu einem Tier (z. B. Rabe, Löwe, Eule, Pferd), das dir eine Zeit lang dient.'),
    'folding-boat': I('Faltboot', S_, 0, 'Ein Kästchen, das sich auf Befehl in ein Ruderboot oder ein Segelschiff verwandelt.'),
    'gem-brightness': I('Juwel der Helligkeit', U, 0, '50 Ladungen: Licht, blendender Strahl (KON SG 15, blind) oder grelles Aufleuchten in 9 m.'),
    'gem-seeing': I('Juwel des Sehens', S_, 1, '3 Ladungen: 10 Minuten Wahrsicht 36 m beim Durchschauen.'),
    'gloves-snaring': I('Handschuhe des Geschossfangens', U, 1, 'Reaktion: Fernkampfschaden um 1W10 + GES verringern. Sinkt er auf 0, fängst du das Geschoss.'),
    'gloves-swimming': I('Handschuhe des Schwimmens und Kletterns', U, 1, 'Deine Kletter- und Schwimmbewegung entsprechen deiner Bewegungsrate. +5 auf Athletik beim Klettern oder Schwimmen.'),
    'handy-haversack': I('Praktischer Rucksack', S_, 0, 'Seitentaschen je 100 kg, Haupttasche 250 kg; wiegt immer 2,5 kg, das Gesuchte liegt immer oben.', { kg: 2.5 }),
    'hat-disguise': I('Hut der Verkleidung', U, 1, 'Selbstverkleidung wirken.'),
    'helm-brilliance': I('Helm der Brillanz', SS, 1, 'Edelsteine für Feuerball, Lichtwand, Tageslicht und Feuerresistenz; leuchtet gegen Untote.'),
    'helm-languages': I('Helm des Sprachverständnisses', U, 0, 'Sprachen verstehen wirken.'),
    'helm-telepathy': I('Helm der Telepathie', U, 1, 'Telepathie 9 m; 1× pro Tag Gedanken wahrnehmen oder Einflüsterung (SG 13).'),
    'helm-teleport': I('Helm der Teleportation', S_, 1, '3 Ladungen: Teleportieren.'),
    'horn-blasting': I('Horn der Zerstörung', S_, 0, '9-m-Kegel, KON SG 15, 5W8 Schall und taub. Bei jeder weiteren Nutzung am Tag kann es explodieren.'),
    'horn-valhalla': I('Horn von Valhalla', V, 0, 'Beschwört Kriegergeister (Berserker), je nach Horn 2–5, für 1 Stunde.'),
    'horseshoes-zephyr': I('Hufeisen des Windes', SS, 0, 'Das Reittier schwebt knapp über dem Boden, hinterlässt keine Spuren und ermüdet nicht.'),
    'horseshoes-speed': I('Hufeisen der Schnelligkeit', S_, 0, 'Bewegungsrate des Reittiers +9 m.'),
    'instant-fortress': I('Sofortige Festung', S_, 1, 'Eine kleine Statuette wächst auf Befehl zu einem Adamantturm (6 × 6 × 9 m).'),
    'ioun': I('Ioun-Stein', V, 1, 'Ein Stein umkreist deinen Kopf. Je nach Art z. B. +1 RK (Schutz), Attributswert +2, Übungsbonus +1, Gedankenabschirmung oder Regeneration.'),
    'ioun-protection': I('Ioun-Stein des Schutzes', S_, 1, '+1 RK, solange er deinen Kopf umkreist.', { ac: 1 }),
    'iron-bands': I('Eiserne Bänder', S_, 0, 'Wurf (18 m): Bänder umschlingen eine Kreatur – festgesetzt, bis sie STÄ SG 20 schafft.'),
    'iron-flask': I('Eiserne Flasche', L, 0, 'Fängt eine Kreatur einer anderen Ebene ein (WEI SG 17); später kannst du sie freilassen, sie dient dir 1 Stunde.'),
    'lantern-revealing': I('Laterne der Enthüllung', U, 0, 'Unsichtbares wird im hellen Licht der Laterne sichtbar.'),
    'mantle-spell': I('Mantel der Zauberresistenz', S_, 1, 'Vorteil auf Rettungswürfe gegen Zauber.'),
    'manual-health': I('Handbuch der Gesundheit', SS, 0, '48 Stunden Studium: KON +2 und KON-Maximum +2. Danach 100 Jahre wirkungslos. (Wert selbst anpassen.)'),
    'manual-exercise': I('Handbuch der Leibesübungen', SS, 0, '48 Stunden Studium: STÄ +2 und STÄ-Maximum +2. (Wert selbst anpassen.)'),
    'manual-golems': I('Handbuch der Golems', SS, 0, 'Anleitung für einen Golem (Lehm, Fleisch, Eisen oder Stein), mit Zeit und Kosten.'),
    'manual-quickness': I('Handbuch der Schnelligkeit', SS, 0, '48 Stunden Studium: GES +2 und GES-Maximum +2. (Wert selbst anpassen.)'),
    'marvelous-pigments': I('Wundersame Farben', SS, 0, 'Gemaltes wird echt: bis zu 10 m³ pro Topf, nichts Wertvolles und nichts Lebendiges.'),
    'medallion-thoughts': I('Medaillon der Gedanken', U, 1, '5 Ladungen: Gedanken wahrnehmen (SG 13).'),
    'mirror-trapping': I('Spiegel der Lebensfalle', SS, 0, 'Wer sich darin sieht, CHA SG 15, sonst gefangen (bis zu 12 Zellen).'),
    'mysterious-deck': I('Geheimnisvolles Kartenspiel', L, 0, 'Wer eine Karte zieht, erlebt sofort ihre Wirkung – von Reichtum und Wünschen bis zum Verlust der Seele.'),
    'necklace-adaptation': I('Halskette der Anpassung', U, 1, 'Du atmest in jeder Umgebung; Vorteil gegen Gifte in der Luft.'),
    'necklace-fireballs': I('Halskette der Feuerbälle', S_, 0, '1W6+3 Perlen: Wurf als Feuerball (Grad 3, SG 15); mehrere Perlen gleichzeitig verstärken ihn.'),
    'necklace-prayer': I('Gebetskette', S_, 1, 'Magische Perlen für Segnen, Wunden heilen, Genesung, Fluch brechen und mehr (nur Kleriker, Druiden, Paladine).'),
    'oil-ethereal': I('Öl der Ätherform', S_, 0, '1 Stunde ätherisch wie Ätherisch werden.', { cons: true }),
    'oil-sharpness': I('Öl der Schärfe', SS, 0, 'Waffe oder 20 Geschosse erhalten für 1 Stunde einen Bonus von +3.', { cons: true }),
    'oil-slipperiness': I('Öl der Glätte', U, 0, 'Wirkt wie Bewegungsfreiheit für 8 Stunden oder wie Schmieren auf dem Boden.', { cons: true }),
    'periapt-health': I('Amulett der Lebenskraft', U, 1, '1× pro Tag: 2W4+2 TP zurück. Vorteil gegen Vergiftung.', { use: { n: 1, reset: 'long', name: 'Amulett der Lebenskraft' } }),
    'periapt-poison': I('Amulett gegen Gift', S_, 1, 'Immun gegen Giftschaden und den Zustand vergiftet.'),
    'periapt-wounds': I('Amulett des Wundverschlusses', U, 1, 'Todesrettungswürfe 9 oder weniger zählen als 10. Trefferwürfel heilen doppelt.'),
    'pipes-haunting': I('Flöte des Grauens', U, 0, '3 Ladungen: Kreaturen in 9 m WEI SG 15, sonst 1 Minute verängstigt.'),
    'pipes-sewers': I('Flöte der Kanäle', U, 1, 'Ratten greifen dich nicht an; 3 Ladungen, um Rattenschwärme zu rufen und zu lenken.'),
    'portable-hole': I('Tragbares Loch', S_, 0, 'Ein Tuch, das zu einem Loch von 1,8 m Durchmesser und 3 m Tiefe wird. Nie in einen Nimmervollen Beutel stecken!'),
    'robe-eyes': I('Robe der Augen', S_, 1, 'Vorteil auf Wahrnehmung (Sicht), Dunkelsicht 36 m. Du siehst Unsichtbares und Ätherisches.'),
    'robe-colors': I('Robe der schillernden Farben', SS, 1, '3 Ladungen: Wer dich sieht, WEI SG 15 oder betäubt; Angriffe gegen dich haben Nachteil.'),
    'robe-stars': I('Robe der Sterne', SS, 1, '+1 auf Rettungswürfe. Sechs Sterne als Magisches Geschoss (Grad 5); in die Astralebene reisen.', { save: 1 }),
    'robe-archmagi': I('Robe der Erzmagier', L, 1, 'Ohne Rüstung RK 15 + GES, Vorteil gegen Zauber, Zauber-SG und Zauberangriffe +2.', { dc: 2, atk: 2 }),
    'robe-useful': I('Robe der nützlichen Dinge', U, 0, 'Aufnäher werden zu echten Gegenständen: Dolche, Laternen, Spiegel, Leitern, Pferd und mehr.'),
    'rope-climbing': I('Kletterseil', U, 0, '18 m, trägt 1500 kg; bewegt sich auf Befehl und knotet sich selbst.'),
    'rope-entanglement': I('Seil der Verstrickung', S_, 0, 'Fesselt eine Kreatur in 6 m: GES SG 15, sonst festgesetzt.'),
    'scarab-protection': I('Skarabäus des Schutzes', L, 1, '+1 RK, Vorteil gegen Zauber, 12 Ladungen gegen Nekromantie und Untote.', { ac: 1 }),
    'slippers-spider': I('Pantoffeln des Spinnenkletterns', U, 1, 'Du läufst an Wänden und Decken, Kletterbewegung gleich deiner Bewegungsrate.'),
    'sovereign-glue': I('Souveräner Kleber', L, 0, 'Verbindet zwei Gegenstände für immer (nur Universallösung löst ihn).', { cons: true }),
    'sphere-annihilation': I('Sphäre der Vernichtung', L, 0, 'Eine schwarze Kugel, die alles vernichtet, was sie berührt. Steuern mit Arkane Kunde SG 25.'),
    'stone-earth': I('Stein der Erdelementare', S_, 0, '1× pro Tag: Beschwört einen Erdelementar, der dir 1 Stunde gehorcht.'),
    'talisman-good': I('Talisman des reinen Guten', L, 1, 'Heiliges Symbol, +2 auf Zauberangriffe; 7 Ladungen, um Böse in einen Abgrund zu stürzen. Unholde und Untote nehmen Schaden.', { atk: 2 }),
    'talisman-sphere': I('Talisman der Sphäre', L, 1, 'Vorteil beim Steuern einer Sphäre der Vernichtung.'),
    'talisman-evil': I('Talisman des absoluten Bösen', L, 1, 'Unheiliges Symbol, +2 auf Zauberangriffe; 6 Ladungen, um Gute zu vernichten.', { atk: 2 }),
    'tome-thought': I('Folio des klaren Denkens', SS, 0, '48 Stunden Studium: INT +2 und INT-Maximum +2. (Wert selbst anpassen.)'),
    'tome-leadership': I('Folio der Führung', SS, 0, '48 Stunden Studium: CHA +2 und CHA-Maximum +2. (Wert selbst anpassen.)'),
    'tome-understanding': I('Folio des Verständnisses', SS, 0, '48 Stunden Studium: WEI +2 und WEI-Maximum +2. (Wert selbst anpassen.)'),
    'universal-solvent': I('Universallösung', L, 0, 'Löst jeden Kleber, auch Souveränen Kleber.', { cons: true }),
    'well-worlds': I('Brunnen der vielen Welten', L, 0, 'Ein Tuch, das zum Portal auf eine andere Ebene wird.'),
    'wind-fan': I('Windfächer', U, 0, 'Windstoss (SG 13). Mehrfach am Tag: 20 % Chance pro Nutzung, dass er zerreisst.'),
    'winged-boots': I('Geflügelte Stiefel', U, 1, '4 Ladungen: je 1 Stunde Flugbewegung 9 m.'),
    'wings-flying': I('Flügel des Fliegens', S_, 1, 'Magieaktion: 1 Stunde Flugbewegung 18 m. Danach 1W12 Stunden Pause.'),
    /* Tränke */
    'potion-animal': I('Trank der Tierfreundschaft', U, 0, 'Tierfreundschaft (Grad 3, SG 13).', { cons: true, kg: 0.5 }),
    'potion-clairvoyance': I('Trank des Hellsehens', S_, 0, 'Hellsehen ohne Konzentration.', { cons: true, kg: 0.5 }),
    'potion-diminution': I('Trank der Schrumpfung', S_, 0, '1W4 Stunden verkleinert wie Vergrössern/Verkleinern.', { cons: true, kg: 0.5 }),
    'potion-growth': I('Trank des Wachstums', U, 0, '10 Minuten vergrössert wie Vergrössern/Verkleinern.', { cons: true, kg: 0.5 }),
    'potion-gaseous': I('Trank der Gasform', S_, 0, '1 Stunde Gasförmige Gestalt ohne Konzentration.', { cons: true, kg: 0.5 }),
    'potion-heroism': I('Trank des Heldenmuts', S_, 0, '10 temporäre TP und 1 Stunde lang die Wirkung von Segnen.', { cons: true, kg: 0.5 }),
    'potion-giant-frost': I('Trank der Frostriesenstärke', S_, 0, 'Für 1 Stunde beträgt deine Stärke 23, sofern sie niedriger ist. Wirkung manuell verwalten.', { cons: true, kg: 0.5 }),
    'potion-giant-fire': I('Trank der Feuerriesenstärke', S_, 0, 'Für 1 Stunde beträgt deine Stärke 25, sofern sie niedriger ist. Wirkung manuell verwalten.', { cons: true, kg: 0.5 }),
    'potion-giant-cloud': I('Trank der Wolkenriesenstärke', SS, 0, 'Für 1 Stunde beträgt deine Stärke 27, sofern sie niedriger ist. Wirkung manuell verwalten.', { cons: true, kg: 0.5 }),
    'potion-giant-storm': I('Trank der Sturmriesenstärke', L, 0, 'Für 1 Stunde beträgt deine Stärke 29, sofern sie niedriger ist. Wirkung manuell verwalten.', { cons: true, kg: 0.5 }),
    'potion-mind': I('Trank des Gedankenlesens', S_, 0, '10 Minuten Gedanken wahrnehmen (SG 13).', { cons: true, kg: 0.5 }),
    'potion-poison': I('Gifttrank', U, 0, 'Sieht aus wie ein Heiltrank. Getrunken: 4W6 Giftschaden; misslingt ein KON-Rettungswurf gegen SG 13, bist du 1 Stunde vergiftet.', { cons: true, kg: 0.5, curse: true }),
    'potion-speed': I('Trank der Schnelligkeit', SS, 0, '1 Minute Hast ohne Konzentration und ohne Lethargie danach.', { cons: true, kg: 0.5 }),
    'potion-water': I('Trank der Wasseratmung', U, 0, '24 Stunden unter Wasser atmen.', { cons: true, kg: 0.5 }),
    'philter-love': I('Liebestrank', U, 0, 'Die erste Kreatur, die du binnen 10 Minuten siehst, bezaubert dich für 1 Stunde.', { cons: true, kg: 0.5 })
  });
})();

/* Freigegebene Fablecrown-Eigeninhalte (kein SRD). Flavour, Regeltext und strukturierte Werte getrennt. */
Object.assign(MAGIC_ITEMS, {
  "fc-fate-needle": {
    "name": "Nadel des Schicksals",
    "r": "ungewöhnlich",
    "att": true,
    "orig": true,
    "flavour": "Eine feine Nadel mit einem Öhr, das kein gewöhnlicher Faden füllen kann.",
    "text": "Wenn du einen Angriffswurf, eine Attributsprobe oder einen Rettungswurf nicht bestehst, darfst du den W20 neu würfeln. Du musst das neue Ergebnis verwenden. Einmal pro langer Rast. Bei offenen Waffen- und Strahlenangriffen sowie gewöhnlichen, noch nicht automatisch ausgewerteten Attributs- und Rettungswürfen bietet die App die Neuwürfelung nach SL-Bestätigung an. Andere Würfe manuell verwalten.",
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-truth-coin": {
    "name": "Münze der Gegenwahrheit",
    "r": "ungewöhnlich",
    "att": false,
    "orig": true,
    "flavour": "Die beiden Seiten dieser Münze zeigen dasselbe Gesicht, doch nur eine lächelt.",
    "text": "Nachdem eine Kreatur innerhalb von 3 m eine Aussage gemacht hat, kannst du mit der Münze erkennen, ob sie wissentlich gelogen hat oder ihre Aussage für wahr hält. Sie verrät nicht, ob die Aussage objektiv wahr ist. Einmal zwischen zwei Morgengrauen. Die Spielleitung bestätigt Aussage und Morgengrauen im Inventar.",
    "charges": 1
  },
  "fc-phoenix-tear": {
    "name": "Träne des Phönix",
    "r": "selten",
    "att": true,
    "orig": true,
    "flavour": "In der bernsteinfarbenen Träne glimmt ein winziger Funke, der selbst in völliger Dunkelheit nicht erlischt. Ihre Magie kann im Augenblick des drohenden Todes ein Leben bewahren.",
    "text": "Würdest du auf 0 TP fallen, ohne sofort zu sterben, bleibst du stattdessen bei 1 TP und erhältst 2W8 TP zurück. Danach wird die Träne verbraucht. Die App löst die Träne bei einem entsprechenden TP-Verlust aus. Andere Effekte, die das Absinken auf 0 TP verhindern, werden zuerst berücksichtigt.",
    "cons": true,
    "consumeLabel": "Manuell verbrauchen (SL)"
  },
  "fc-last-silhouette": {
    "name": "Mantel der letzten Silhouette",
    "r": "selten",
    "att": true,
    "orig": true,
    "flavour": "Der Saum des Mantels scheint deiner Bewegung einen Herzschlag hinterherzuhinken.",
    "text": "Wenn dich ein Angriff trifft, kannst du als Reaktion an einen freien, sichtbaren Ort innerhalb von 3 m teleportieren. Ein Trugbild von dir fängt den Treffer ab. Du erleidest weder den Schaden noch andere Wirkungen dieses Treffers. Einmal pro langer Rast.",
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-arcane-eye": {
    "name": "Auge des Arkans",
    "r": "selten",
    "att": true,
    "orig": true,
    "flavour": "Eine geschliffene Linse, in deren Mitte sich das Licht in schmalen Ringen bricht.",
    "text": "Als Aktion untersuchst du eine sichtbare Kreatur innerhalb von 18 m und erfährst ihre Schadensresistenzen, -immunitäten und -verwundbarkeiten. Das Auge besitzt 3 Ladungen und erhält bei Morgengrauen 1W3 verbrauchte Ladungen zurück. Die App verbucht Aktion und Ladung; die Spielleitung bestätigt Ziel und Morgengrauen.",
    "charges": 3
  },
  "fc-life-bond": {
    "name": "Band der Lebensgemeinschaft",
    "r": "selten",
    "att": true,
    "orig": true,
    "flavour": "Zwei ineinander verschlungene Armreifen, die beim Trennen warm bleiben.",
    "text": "Zwei Armreifen bilden ein Paar; jede der beiden Kreaturen muss auf ihren eigenen Armreif eingestimmt sein. Erleidet die andere Kreatur innerhalb von 18 m Schaden, kannst du als Reaktion bis zur Hälfte dieses Schadens übernehmen. Der übertragene Schaden kann nicht reduziert werden. Das Paar teilt sich drei Nutzungen pro langer Rast. Die gemeinsame Anzahl wird durch die Spielleitung verwaltet."
  },
  "fc-door-nowhere": {
    "name": "Tür ins Nirgendwo",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Der zusammenfaltbare Türrahmen zeigt im Holz keine Maserung, sondern winzige Sternbilder.",
    "text": "Als Aktion stellst du den Rahmen an eine feste Wand. Er öffnet einen extradimensionalen Raum von 6 × 6 m für bis zu acht mittelgrosse Kreaturen. Die Tür kann von innen geschlossen werden und verschwindet dann von aussen; von innen lässt sie sich wieder öffnen. Nach einer Stunde werden alle Insassen hinausbefördert. Eine lange Rast in diesem Raum ist nicht möglich. Einmal pro langer Rast.",
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-fallen-god-heart": {
    "name": "Herz des gefallenen Gottes",
    "r": "legendär",
    "att": true,
    "orig": true,
    "flavour": "Ein dunkles Herz aus Stein schlägt, obwohl keine Ader daran hängt.",
    "text": "Als Bonusaktion aktivierst du das Herz für höchstens eine Minute: Resistenz gegen alle Schadensarten, Vorteil auf alle Rettungswürfe und einmal in jedem deiner Züge bei einem Treffer zusätzlich 2W8 Energieschaden. Am Ende jedes deiner Züge legst du einen KON-Rettungswurf ab (SG 10, danach bei jedem Wurf um 2 höher). Bei Misserfolg endet die Wirkung, du erleidest 4W10 nicht reduzierbaren nekrotischen Schaden und erhältst eine Stufe Erschöpfung. Du kannst die Wirkung zu Beginn deines Zuges freiwillig beenden. Einmal pro langer Rast.",
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-second-face": {
    "name": "Das zweite Gesicht",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Im polierten Metall erscheint ein Spiegelbild, das nicht ganz gleichzeitig mit dir blinzelt.",
    "text": "Als Aktion erschaffst du für zehn Minuten ein Spiegelbild von dir. Es kann sprechen, sich bewegen und Gegenstände manipulieren; du kannst durch seine Sinne sehen und hören. Es besitzt 1 TP sowie deine RK und Bewegungsrate, kann aber weder angreifen noch Zauber wirken. Wird es zerstört, erleidest du 4W6 psychischen Schaden und bist bis zum Ende deines nächsten Zuges betäubt. Einmal pro langer Rast.",
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-black-brush": {
    "name": "Schwarzer Pinsel",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Die Borsten sind immer feucht, auch wenn der Pinsel seit Jahren nicht in Farbe getaucht wurde.",
    "text": "Als Aktion malst du auf einer festen Oberfläche einen nichtmagischen, unbelebten Gegenstand (höchstens 3 m Kantenlänge). Würfle einen W20: Bei einer natürlichen 1 entsteht stattdessen ein feindlicher Schwarzer Pudding. Sonst wird der gezeichnete Gegenstand für eine Stunde real. Es kann nur ein solcher Gegenstand gleichzeitig bestehen. Lebewesen, Edelmetalle, Edelsteine und magische Gegenstände sind ausgeschlossen. Zweimal pro langer Rast.",
    "use": {
      "n": 2,
      "reset": "long"
    }
  },
  "fc-reality-scissors": {
    "name": "Schere der Wirklichkeit",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Ihre Klingen gleiten aneinander vorbei, ohne sich ganz zu berühren.",
    "text": "Als Aktion schneidest du eine 2 × 2 m grosse Öffnung durch eine nichtmagische Wand von höchstens 3 m Dicke. Würfle einen W20: Bei einer natürlichen 1 öffnet sich stattdessen ein Portal zum Fernen Reich, aus dem eine feindliche Aberration tritt. Sonst bleibt die Öffnung eine Minute bestehen; danach ist die Wand unverändert. Zweimal pro langer Rast.",
    "use": {
      "n": 2,
      "reset": "long"
    }
  },
  "fc-dead-bell": {
    "name": "Glocke der Toten",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Die Glocke klingt dumpf, als würde sie unter Erde geläutet.",
    "text": "Als Aktion läutest du die Glocke über den Überresten eines Wesens, das seit höchstens 100 Jahren tot ist. Würfle einen W20: Bei 1 erscheint ein feindlicher Todesalb statt des gewünschten Geistes. Bei 2–3 erscheint der Geist, doch du erhältst eine Stufe Erschöpfung. Bei 4–20 erscheint der Geist ohne Nebenwirkung. Für zehn Minuten kannst du ihm beliebig viele Fragen stellen. Er bewahrt Erinnerungen und Persönlichkeit, ist aber nicht zur Wahrheit verpflichtet. Einmal pro langer Rast.",
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-forgotten-candle": {
    "name": "Kerze der vergessenen Welt",
    "r": "sehr selten",
    "att": false,
    "orig": true,
    "flavour": "Das Wachs tropft lautlos und löst sich auf, ehe es den Boden erreicht.",
    "text": "Als Aktion entzündest du die Kerze für zehn Minuten. Kreaturen innerhalb von 9 m vergessen dich, sobald sie dich nicht mehr unmittelbar wahrnehmen. Spuren bleiben bestehen. Wird die Kerze gelöscht, kehren ihre Erinnerungen zurück. Würfle beim Entzünden einen W20: Bei einer natürlichen 1 vergisst du stattdessen für eine Stunde deine Identität, Verbündeten und Ziele. Nach drei Anwendungen ist die Kerze verbraucht.",
    "charges": 3,
    "finite": true
  },
  "fc-foreign-will-crown": {
    "name": "Krone des fremden Willens",
    "r": "legendär",
    "att": true,
    "orig": true,
    "flavour": "Unter dem Kronreif bewegt sich ein Schatten, der nicht zu seinem Träger gehört.",
    "text": "Als Aktion würfelst du einen W20. Bei 1–2 übernimmt die Krone eine Minute lang die Kontrolle über dich (Spielleitung entscheidet über deine Handlungen). Bei 3–5 erleidest du 4W6 psychischen Schaden, der Zauber misslingt. Bei 6–20 wirkst du Monster beherrschen (SG 17) ohne Zauberplatz und Komponenten, mit normaler Konzentration. Die Nutzung wird in jedem Fall verbraucht. Einmal pro langer Rast. Fluch: Du kannst die Einstimmung nicht freiwillig beenden. Fluch brechen löst die Bindung.",
    "curse": true,
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-hungry-tooth": {
    "name": "Der hungrige Zahn",
    "r": "variabel",
    "att": true,
    "orig": true,
    "flavour": "Die leicht gekrümmte Schneide dieses schlanken Dolchs erinnert an einen Raubtierzahn. Mit der Zeit kann in der Klinge eine dunkle Macht erwachen.",
    "text": "Magischer Dolch, der mit Zustimmung der Spielleitung erwacht: Stufe 1–4 ungewöhnlich, +1 auf Angriff und Schaden; Stufe 5–10 selten, +1 und einmal in deinem Zug bei einem Treffer zusätzlich 1W6 nekrotisch; Stufe 11–16 sehr selten, +2 und 1W8 nekrotisch; Stufe 17–20 legendär, +3 und 2W8 nekrotisch. Ab der zweiten Entwicklungsstufe kannst du einmal pro langer Rast 2W8 + Charakterstufe TP zurückerhalten, wenn du eine feindliche Kreatur mit diesem Dolch auf 0 TP bringst. Der Zusatzschaden wird beim Treffer mit dem zugewiesenen Dolch angeboten; die Heilung kann nach Bestätigung der Spielleitung direkt im Inventar ausgelöst werden.",
    "wpn": 1,
    "weaponKinds": [
      "dagger"
    ],
    "growth": true,
    "use": {
      "n": 1,
      "reset": "long"
    }
  },
  "fc-unbound-elixir": {
    "name": "Elixier der entfesselten Möglichkeiten",
    "r": "selten",
    "att": false,
    "orig": true,
    "flavour": "Im Fläschchen schwebt eine Flüssigkeit, deren Oberfläche sich nicht an die Schwerkraft hält.",
    "text": "Wähle beim Trinken eine Anpassung für zehn Minuten: durch nichtmagische Wände bis 30 cm Dicke gehen; freihändig an Wänden und Decken klettern; oder dich samt Ausrüstung durch Öffnungen ab 2,5 cm quetschen. Würfle einen W6. 1: halbe Bewegungsrate. 2: du kannst nicht sprechen. 3: deine Haut leuchtet in 3 m hellem Licht. 4: keine Reaktionen. 5: keine Nebenwirkung. 6: keine Nebenwirkung, doppelte Dauer. Die Spielleitung verwaltet die gewählte Wirkung und Nebenwirkung.",
    "cons": true,
    "consumeCost": "b",
    "sideRoll": true
  },
  "fc-hidden-intent-eye": {
    "name": "Auge der verborgenen Absichten",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Im künstlichen Auge bewegt sich ein feiner Lichtpunkt. Wer durch die Linse blickt, kann bisweilen mehr über die Absichten seines Gegenübers erfahren, als dessen Gesicht verrät.",
    "text": "Das künstliche Auge ermöglicht normales Sehen. Du hast Vorteil auf Motiv erkennen. Als Bonusaktion wählst du eine sichtbare Kreatur innerhalb von 18 m; die Spielleitung nennt ihre aktuell beabsichtigte Handlung im nächsten Zug. Die Kreatur kann ihre Absicht anschliessend ändern. Dreimal pro langer Rast. Du hast Nachteil auf Rettungswürfe gegen den Zustand blind.",
    "use": {
      "n": 3,
      "reset": "long"
    }
  },
  "fc-silence-blade": {
    "name": "Klinge des Schweigens",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Wenn das Rapier gezogen wird, verstummt für einen Augenblick das Klirren seiner Scheide.",
    "text": "Rapier +2 auf Angriff und Schaden. Bei einem Treffer kannst du das Ziel zu einem KON-Rettungswurf gegen SG 16 zwingen. Bei Misserfolg verliert es für eine Minute seine Stimme und kann keine Zauber mit verbalen Komponenten oder Fähigkeiten mit hörbaren Worten einsetzen. Am Ende jedes seiner Züge wiederholt es den Rettungswurf und beendet die Wirkung bei Erfolg. Zweimal pro langer Rast.",
    "wpn": 2,
    "weaponKinds": [
      "rapier"
    ],
    "use": {
      "n": 2,
      "reset": "long"
    }
  },
  "fc-broken-gravity-armor": {
    "name": "Rüstung der gebrochenen Schwerkraft",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Feine Gelenke verbinden die Platten dieser Brustplatte. Richtet ihr Träger die Magie neu aus, scheint selbst die Richtung, in die ihr Gewicht zieht, nicht mehr selbstverständlich.",
    "text": "Brustplatte +1 RK. Du erleidest keinen Fallschaden. Als Bonusaktion veränderst du eine Minute lang deine persönliche Schwerkraft: Du kannst freihändig an Wänden und Decken laufen. Einmal in jedem deiner Züge darfst du die Richtung ohne Aktion ändern, sofern sich innerhalb von 9 m in dieser Richtung eine feste Oberfläche befindet. Du kannst damit nicht frei fliegen. Zweimal pro langer Rast.",
    "arm": 1,
    "armorKind": "breastplate",
    "use": {
      "n": 2,
      "reset": "long"
    }
  },
  "fc-reality-needle": {
    "name": "Nähnadel der Wirklichkeit",
    "r": "sehr selten",
    "att": false,
    "orig": true,
    "flavour": "Der Faden der Nadel hält selbst an glattem Glas, als sei es Stoff.",
    "text": "Innerhalb einer Minute nähst du zwei nichtmagische Gegenstände unabhängig von ihrem Material zusammen. Die Verbindung hält eine Stunde. Sie kann vorher mit einer STÄ-Probe gegen SG 20 oder mit Magie bannen gelöst werden. Würfle einen W20: Bei einer natürlichen 1 nähst du stattdessen deine eigene Hand fest und bist bis zur Befreiung festgesetzt. Kreaturen dürfen nicht absichtlich festgenäht werden. Dreimal pro langer Rast.",
    "use": {
      "n": 3,
      "reset": "long"
    }
  },
  "fc-equivalence-scale": {
    "name": "Waage der Äquivalenz",
    "r": "Artefakt",
    "att": true,
    "orig": true,
    "flavour": "Die Waagschalen bewegen sich selbst dann, wenn kein Gewicht auf ihnen liegt. Die Magie der Waage ermöglicht einen Tausch, bei dem Lebenskraft oder andere Fähigkeiten den Preis bilden.",
    "text": "Als Aktion wählst du einen Tausch: 30 aktuelle TP gegen einen verbrauchten Zauberplatz bis Grad 5; einen freien Zauberplatz ab Grad 5 gegen 30 TP Heilung; drei unverbrauchte Trefferwürfel gegen das Entfernen einer Erschöpfungsstufe; oder eine Stufe Erschöpfung gegen eine verbrauchte Nutzung eines Klassenmerkmals. Die Kosten können nicht absorbiert oder reduziert werden und dürfen dich nicht auf 0 TP bringen. Würfle einen W20: Bei 1–2 zahlst du die Kosten ohne Gegenleistung, bei 3–20 gelingt der Tausch. Zweimal pro langer Rast. Alle Kosten, Voraussetzungen und Gegenleistungen werden von der Spielleitung bestätigt.",
    "use": {
      "n": 2,
      "reset": "long"
    }
  },
  "fc-last-promise-ring": {
    "name": "Ring des letzten Versprechens",
    "r": "sehr selten",
    "att": true,
    "orig": true,
    "flavour": "Auf der Innenseite des Goldrings erscheint mit jedem Schwur eine neue Gravur.",
    "text": "Als Aktion triffst du mit einer bereitwilligen Kreatur eine gegenseitige Vereinbarung, deren Bedingungen beide ausdrücklich akzeptieren. Bricht die andere Kreatur sie innerhalb von sieben Tagen wissentlich, spürst du ihre genaue Richtung und Entfernung auf derselben Existenzebene und kannst ihr einmalig durch Aussprechen ihres Namens 8W10 psychischen Schaden zufügen, unabhängig von der Entfernung. Fluch: Brichst du selbst die Vereinbarung wissentlich, erleidest du sofort 8W10 nicht reduzierbaren psychischen Schaden und erhältst zwei Stufen Erschöpfung. Während eines aktiven Schwurs kannst du den Ring nicht ablegen und die Einstimmung nicht freiwillig beenden. Fluch brechen löst die Bindung, nicht den erlittenen Schaden. Nur ein aktiver Schwur gleichzeitig; nach seinem Ende ist der Ring sieben Tage inaktiv.",
    "curse": true
  },
  "fc-impossible-die": {
    "name": "Würfel des Unmöglichen",
    "r": "variabel",
    "att": true,
    "orig": true,
    "flavour": "Tief im violetten Kristall schimmern die Ziffern des Würfels. Für seinen Träger liegt selbst nach einem entscheidenden Wurf manchmal noch eine andere Möglichkeit bereit.",
    "text": "Nach deinem Angriffswurf, deiner Attributsprobe oder deinem Rettungswurf, aber vor dessen Auswirkungen, darfst du das natürliche W20-Ergebnis verändern: Stufe 1–4 ±1 (1 Nutzung), 5–10 ±2 (2 Nutzungen), 11–16 ±3 (3 Nutzungen), 17–20 ±5 (3 Nutzungen). Die Seltenheit steigt entsprechend von ungewöhnlich bis legendär. Ab Stufe 17 darfst du die Wirkung als Reaktion auch auf den Wurf einer sichtbaren Kreatur innerhalb von 18 m anwenden. Das neue Ergebnis muss zwischen 1 und 20 liegen. Eine erzeugte 20 ist kein kritischer Treffer, eine natürliche 1 oder 20 kann nicht verändert werden. Alle Nutzungen kehren nach langer Rast zurück. Bei offenen Waffen- und Strahlenangriffen sowie gewöhnlichen, noch nicht automatisch ausgewerteten Attributs- und Rettungswürfen kann die Änderung direkt vorgenommen werden. Fremde Würfe und andere Sonderfälle bleiben manuell.",
    "dieGrowth": true,
    "use": {
      "n": 3,
      "reset": "long"
    }
  },
  "fc-unstable-evolution": {
    "name": "Trank der instabilen Evolution",
    "r": "sehr selten",
    "att": false,
    "orig": true,
    "flavour": "In der grünen Flüssigkeit wachsen winzige, verzweigte Strukturen und lösen sich wieder auf. Wer davon trinkt, kann seinen Körper für kurze Zeit verändern, ohne sicher zu wissen, welchen Preis die Wandlung fordert.",
    "text": "Wähle beim Trinken für eine Stunde zwei Anpassungen: Regeneration (zu Beginn jedes Zuges 1W4 TP zurück, wenn du mindestens 1 TP hast); Raubtiersinne (Blindsicht 9 m); Chitinpanzer (+2 RK); Muskulatur (Vorteil auf STÄ-Proben und -Rettungswürfe); Reflexe (+3 m Bewegung und Vorteil auf GES-Rettungswürfe); adaptive Haut (Resistenz gegen eine Schadensart deiner Wahl). Würfle einen W6: 1 zwei Stufen Erschöpfung; 2 sprachlos; 3 keine Reaktionen; 4 Verwundbarkeit gegen psychischen Schaden; 5 keine Nebenwirkung; 6 wähle eine dritte Anpassung. Erschöpfung bleibt nach Ablauf der Wirkung bestehen. Anpassungen und Nebenwirkungen manuell verwalten.",
    "cons": true,
    "consumeCost": "b",
    "sideRoll": true
  }
});
