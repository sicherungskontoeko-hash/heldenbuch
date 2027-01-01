/* ==== Heldenbuch-Erweiterung: Gegenstände, Inventar, Begleiter, Bestiarium, Spielleitung, Stufenaufstieg ==== */
const XP_LV = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000,
  265000, 305000, 355000
];
const uidX = () => Math.random().toString(36).slice(2, 9);

/* ---------- Magische Gegenstände (SRD 5.2.1, eigene deutsche Kurzfassung) ----------
   att = Einstimmung nötig · wpn/arm/shd = Bonus auf Waffe/Rüstung/Schild · set = Attribut auf Wert setzen
   ac/save/dc/atk(Zauberangriff)/init/speed wie Hausregeln · drink = Heilung beim Trinken · use = Nutzungen */
const MAGIC_ITEMS = {
  'weapon-1': {
    name: 'Waffe +1',
    r: 'ungewöhnlich',
    wpn: 1,
    text: '+1 auf Angriffs- und Schadenswürfe mit dieser Waffe.'
  },
  'weapon-2': { name: 'Waffe +2', r: 'selten', wpn: 2, text: '+2 auf Angriffs- und Schadenswürfe mit dieser Waffe.' },
  'weapon-3': {
    name: 'Waffe +3',
    r: 'sehr selten',
    wpn: 3,
    text: '+3 auf Angriffs- und Schadenswürfe mit dieser Waffe.'
  },
  'armor-1': { name: 'Rüstung +1', r: 'selten', arm: 1, text: '+1 RK, solange du die Rüstung trägst.' },
  'armor-2': { name: 'Rüstung +2', r: 'sehr selten', arm: 2, text: '+2 RK, solange du die Rüstung trägst.' },
  'armor-3': { name: 'Rüstung +3', r: 'legendär', arm: 3, text: '+3 RK, solange du die Rüstung trägst.' },
  'shield-1': { name: 'Schild +1', r: 'ungewöhnlich', shd: 1, text: '+1 RK zusätzlich zum normalen Schildbonus.' },
  'shield-2': { name: 'Schild +2', r: 'selten', shd: 2, text: '+2 RK zusätzlich zum normalen Schildbonus.' },
  'shield-3': { name: 'Schild +3', r: 'sehr selten', shd: 3, text: '+3 RK zusätzlich zum normalen Schildbonus.' },
  'ring-protection': {
    name: 'Ring des Schutzes',
    r: 'selten',
    att: true,
    ac: 1,
    save: 1,
    text: '+1 auf RK und Rettungswürfe.'
  },
  'cloak-protection': {
    name: 'Umhang des Schutzes',
    r: 'ungewöhnlich',
    att: true,
    ac: 1,
    save: 1,
    text: '+1 auf RK und Rettungswürfe.'
  },
  'bracers-defense': {
    name: 'Armschienen der Verteidigung',
    r: 'selten',
    att: true,
    acBare: 2,
    text: '+2 RK, solange du keine Rüstung trägst und keinen Schild führst.'
  },
  'stone-luck': {
    name: 'Glücksstein',
    r: 'ungewöhnlich',
    att: true,
    save: 1,
    check: 1,
    text: '+1 auf Attributsproben und Rettungswürfe, solange du den Stein bei dir trägst.'
  },
  'amulet-health': {
    name: 'Amulett der Gesundheit',
    r: 'selten',
    att: true,
    set: { con: 19 },
    text: 'Deine Konstitution beträgt 19, sofern sie nicht schon höher ist.'
  },
  'gauntlets-ogre': {
    name: 'Handschuhe der Ogerkraft',
    r: 'ungewöhnlich',
    att: true,
    set: { str: 19 },
    text: 'Deine Stärke beträgt 19, sofern sie nicht schon höher ist.'
  },
  'headband-intellect': {
    name: 'Stirnband des Intellekts',
    r: 'ungewöhnlich',
    att: true,
    set: { int: 19 },
    text: 'Deine Intelligenz beträgt 19, sofern sie nicht schon höher ist.'
  },
  'belt-hill': {
    name: 'Gürtel der Hügelriesenstärke',
    r: 'selten',
    att: true,
    set: { str: 21 },
    text: 'Deine Stärke beträgt 21, sofern sie nicht schon höher ist.'
  },
  'belt-frost': {
    name: 'Gürtel der Frostriesenstärke',
    r: 'sehr selten',
    att: true,
    set: { str: 23 },
    text: 'Deine Stärke beträgt 23, sofern sie nicht schon höher ist.'
  },
  'belt-fire': {
    name: 'Gürtel der Feuerriesenstärke',
    r: 'sehr selten',
    att: true,
    set: { str: 25 },
    text: 'Deine Stärke beträgt 25, sofern sie nicht schon höher ist.'
  },
  'rod-pact-1': {
    name: 'Stab des Paktbewahrers +1',
    r: 'ungewöhnlich',
    att: true,
    atk: 1,
    dc: 1,
    spellClass: 'wlk',
    attClass: 'wlk',
    use: { n: 1, reset: 'long', name: 'Zauberplatz zurückholen' },
    text: 'Einstimmung durch einen Hexenmeister. Solange du den Stab hältst: +1 auf Zauberangriffe und Zauber-SG deiner Hexenmeisterzauber. Als Magieaktion einen verbrauchten Paktzauberplatz zurückerhalten, 1× pro langer Rast (manuell).'
  },
  'rod-pact-2': {
    name: 'Stab des Paktbewahrers +2',
    r: 'selten',
    att: true,
    atk: 2,
    dc: 2,
    spellClass: 'wlk',
    attClass: 'wlk',
    use: { n: 1, reset: 'long', name: 'Zauberplatz zurückholen' },
    text: 'Einstimmung durch einen Hexenmeister. Solange du den Stab hältst: +2 auf Zauberangriffe und Zauber-SG deiner Hexenmeisterzauber. Als Magieaktion einen verbrauchten Paktzauberplatz zurückerhalten, 1× pro langer Rast (manuell).'
  },
  'rod-pact-3': {
    name: 'Stab des Paktbewahrers +3',
    r: 'sehr selten',
    att: true,
    atk: 3,
    dc: 3,
    spellClass: 'wlk',
    attClass: 'wlk',
    use: { n: 1, reset: 'long', name: 'Zauberplatz zurückholen' },
    text: 'Einstimmung durch einen Hexenmeister. Solange du den Stab hältst: +3 auf Zauberangriffe und Zauber-SG deiner Hexenmeisterzauber. Als Magieaktion einen verbrauchten Paktzauberplatz zurückerhalten, 1× pro langer Rast (manuell).'
  },
  'wand-war-1': {
    name: 'Zauberstab des Kriegsmagiers +1',
    r: 'ungewöhnlich',
    att: true,
    atk: 1,
    text: '+1 auf Zauberangriffe; deine Zauberangriffe ignorieren halbe Deckung.'
  },
  'wand-war-2': {
    name: 'Zauberstab des Kriegsmagiers +2',
    r: 'selten',
    att: true,
    atk: 2,
    text: '+2 auf Zauberangriffe; deine Zauberangriffe ignorieren halbe Deckung.'
  },
  'wand-war-3': {
    name: 'Zauberstab des Kriegsmagiers +3',
    r: 'sehr selten',
    att: true,
    atk: 3,
    text: '+3 auf Zauberangriffe; deine Zauberangriffe ignorieren halbe Deckung.'
  },
  'flame-tongue': {
    name: 'Flammenzunge',
    r: 'selten',
    att: true,
    extra: '2W6',
    extraT: 'Feuer',
    text: 'Bonusaktion: Die Klinge entflammt. Solange sie brennt, verursacht ein Treffer zusätzlich 2W6 Feuerschaden, und sie leuchtet hell in 12 m.'
  },
  'weapon-warning': {
    name: 'Waffe der Warnung',
    r: 'ungewöhnlich',
    att: true,
    text: 'Du und Verbündete in 9 m habt Vorteil auf Initiative; du wirst geweckt, wenn Gefahr droht.'
  },
  'boots-elven': {
    name: 'Elfenstiefel',
    r: 'ungewöhnlich',
    text: 'Deine Schritte sind lautlos: Vorteil auf Heimlichkeit, wenn du dich leise bewegst.'
  },
  'cloak-elven': {
    name: 'Elfenumhang',
    r: 'ungewöhnlich',
    att: true,
    text: 'Mit aufgesetzter Kapuze: Wahrnehmungswürfe, dich zu sehen, haben Nachteil; du hast Vorteil auf Heimlichkeit.'
  },
  'boots-speed': {
    name: 'Stiefel der Schnelligkeit',
    r: 'selten',
    att: true,
    use: { n: 1, reset: 'long', name: 'Stiefel der Schnelligkeit (10 Min.)' },
    text: 'Bonusaktion: 10 Minuten lang verdoppelt sich deine Bewegungsrate, und Gelegenheitsangriffe gegen dich haben Nachteil.'
  },
  'boots-striding': {
    name: 'Stiefel des Schreitens und Springens',
    r: 'ungewöhnlich',
    att: true,
    text: 'Bewegungsrate mindestens 9 m, unabhängig von Last oder Rüstung; Sprungweite verdreifacht.'
  },
  'ring-feather': {
    name: 'Ring des Federfalls',
    r: 'selten',
    att: true,
    text: 'Fällst du, sinkst du mit 18 m pro Runde und nimmst keinen Fallschaden.'
  },
  'ring-water': {
    name: 'Ring des Wasserwandelns',
    r: 'ungewöhnlich',
    text: 'Du kannst auf Flüssigkeiten gehen, als wären sie fester Boden.'
  },
  'ring-resist': {
    name: 'Ring der Resistenz',
    r: 'selten',
    att: true,
    text: 'Resistenz gegen eine Schadensart (beim Fund festgelegt).'
  },
  'bag-holding': {
    name: 'Nimmervoller Beutel',
    r: 'ungewöhnlich',
    kg: 2.5,
    text: 'Fasst bis zu 250 kg, wiegt immer 2,5 kg. Inhalt zählt nicht zu deiner Traglast.'
  },
  'immovable-rod': {
    name: 'Unbewegliches Zepter',
    r: 'ungewöhnlich',
    kg: 1,
    text: 'Knopfdruck: Das Zepter steht unbeweglich in der Luft und trägt bis zu 4000 kg.'
  },
  'goggles-night': {
    name: 'Nachtsichtbrille',
    r: 'ungewöhnlich',
    dvExtra: 18,
    text: 'Solange du die Brille trägst, erhältst du Dunkelsicht 18 m. Vorhandene Dunkelsicht erhöht sich um 18 m.'
  },
  'pearl-power': {
    name: 'Perle der Macht',
    r: 'ungewöhnlich',
    att: true,
    use: { n: 1, reset: 'long', name: 'Perle der Macht' },
    text: '1× pro langer Rast: Erhalte einen verbrauchten Zauberplatz bis Grad 3 zurück.'
  },
  'cape-mountebank': {
    name: 'Umhang des Gauklers',
    r: 'selten',
    use: { n: 1, reset: 'long', name: 'Umhang des Gauklers' },
    text: '1× pro langer Rast: Dimensionstür wirken.'
  },
  'potion-heal': {
    name: 'Trank der Heilung',
    r: 'gewöhnlich',
    drink: '2W4+2',
    cons: true,
    kg: 0.5,
    text: 'Bonusaktion: Du erhältst 2W4 + 2 TP zurück.'
  },
  'potion-heal-g': {
    name: 'Trank der grösseren Heilung',
    r: 'ungewöhnlich',
    drink: '4W4+4',
    cons: true,
    kg: 0.5,
    text: 'Du erhältst 4W4 + 4 TP zurück.'
  },
  'potion-heal-s': {
    name: 'Trank der überlegenen Heilung',
    r: 'selten',
    drink: '8W4+8',
    cons: true,
    kg: 0.5,
    text: 'Du erhältst 8W4 + 8 TP zurück.'
  },
  'potion-heal-x': {
    name: 'Trank der höchsten Heilung',
    r: 'sehr selten',
    drink: '10W4+20',
    cons: true,
    kg: 0.5,
    text: 'Du erhältst 10W4 + 20 TP zurück.'
  },
  'potion-invis': {
    name: 'Trank der Unsichtbarkeit',
    r: 'sehr selten',
    cons: true,
    kg: 0.5,
    text: '1 Stunde unsichtbar; endet, wenn du angreifst, Schaden verursachst oder einen Zauber wirkst.'
  },
  'potion-fly': {
    name: 'Trank des Fliegens',
    r: 'sehr selten',
    cons: true,
    kg: 0.5,
    text: '1 Stunde Flugbewegung gleich deiner Bewegungsrate.'
  },
  'potion-giant': {
    name: 'Trank der Hügelriesenstärke',
    r: 'ungewöhnlich',
    cons: true,
    kg: 0.5,
    text: 'Für 1 Stunde beträgt deine Stärke 21, sofern sie niedriger ist. Wirkung manuell verwalten.'
  },
  'potion-resist': {
    name: 'Trank der Resistenz',
    r: 'ungewöhnlich',
    cons: true,
    kg: 0.5,
    text: '1 Stunde Resistenz gegen eine Schadensart.'
  },
  'potion-climb': {
    name: 'Trank des Kletterns',
    r: 'gewöhnlich',
    cons: true,
    kg: 0.5,
    text: '1 Stunde Kletterbewegung gleich deiner Bewegungsrate, Vorteil auf Klettern.'
  },
  'spell-scroll': {
    name: 'Zauberschriftrolle',
    r: 'variabel',
    cons: true,
    text: 'Enthält einen Zauber. Wer ihn auf seiner Liste hat, kann ihn ohne Material wirken. Trag den Zauber im Namen ein.'
  }
};
/* Gegenstände aus Abenteuern (Feld adv) erscheinen in Auswahllisten nur, solange das Abenteuer aktiv ist (adventure.js) */
const itemVis = () => {
  const on = typeof advActiveIds === 'function' ? advActiveIds() : [];
  return (k) => {
    const d = ownKey(MAGIC_ITEMS, k) ? MAGIC_ITEMS[k] : null;
    return !!d && (!d.adv || on.includes(d.adv));
  };
};
const itemLbl = (d) => (d.adv || d.orig ? '✦ ' : '') + (d.curse ? '☠ ' : '') + d.name;
const ITEM_RAR = ['gewöhnlich', 'ungewöhnlich', 'selten', 'sehr selten', 'legendär', 'Artefakt', 'variabel'];
const GEAR = [
  [
    'Entdeckerpaket (Rucksack, Schlafsack, Zunderbüchse, 10 Fackeln, 10 Rationen, Seil, Wasserschlauch)',
    27.5,
    '10 GM',
    'Pakete'
  ],
  ['Dungeonpaket (Rucksack, Brecheisen, Hammer, Haken, Fackeln, Rationen, Seil)', 27.5, '12 GM', 'Pakete'],
  ['Einbrecherpaket', 21, '16 GM', 'Pakete'],
  ['Diplomatenpaket', 19.5, '39 GM', 'Pakete'],
  ['Unterhalterpaket', 29, '40 GM', 'Pakete'],
  ['Priesterpaket', 14.5, '33 GM', 'Pakete'],
  ['Gelehrtenpaket', 11, '40 GM', 'Pakete'],
  ['Seil, 15 m', 2.5, '1 GM', 'Abenteuer'],
  ['Fackel', 0.5, '1 KM', 'Abenteuer'],
  ['Rationen (1 Tag)', 1, '5 SM', 'Abenteuer'],
  ['Wasserschlauch', 2.5, '2 SM', 'Abenteuer'],
  ['Rucksack', 2.5, '2 GM', 'Abenteuer'],
  ['Schlafsack', 3.5, '1 GM', 'Abenteuer'],
  ['Decke', 1.5, '5 SM', 'Abenteuer'],
  ['Zelt (2 Personen)', 10, '2 GM', 'Abenteuer'],
  ['Zunderbüchse', 0.5, '5 SM', 'Abenteuer'],
  ['Kerze', 0, '1 KM', 'Abenteuer'],
  ['Lampe', 0.5, '5 SM', 'Abenteuer'],
  ['Laterne, abgedeckt', 1, '5 GM', 'Abenteuer'],
  ['Laterne, Blend-', 1, '10 GM', 'Abenteuer'],
  ['Öl (Flasche)', 0.5, '1 SM', 'Abenteuer'],
  ['Kletterhaken', 2, '2 GM', 'Abenteuer'],
  ['Eisenhaken (10)', 2.5, '1 GM', 'Abenteuer'],
  ['Kletterausrüstung', 6, '25 GM', 'Abenteuer'],
  ['Brecheisen', 2.5, '2 GM', 'Abenteuer'],
  ['Schaufel', 2.5, '2 GM', 'Abenteuer'],
  ['Stange, 3 m', 3.5, '5 KM', 'Abenteuer'],
  ['Leiter, 3 m', 12.5, '1 SM', 'Abenteuer'],
  ['Kette, 3 m', 5, '5 GM', 'Abenteuer'],
  ['Flaschenzug', 2.5, '1 GM', 'Abenteuer'],
  ['Krähenfüsse (Beutel)', 1, '1 GM', 'Abenteuer'],
  ['Kugellager (Beutel)', 1, '1 GM', 'Abenteuer'],
  ['Jagdfalle', 12.5, '5 GM', 'Abenteuer'],
  ['Fesseln (Handschellen)', 3, '2 GM', 'Abenteuer'],
  ['Schloss', 0.5, '10 GM', 'Abenteuer'],
  ['Spiegel', 0.25, '5 GM', 'Abenteuer'],
  ['Lupe', 0, '100 GM', 'Abenteuer'],
  ['Fernrohr', 0.5, '1000 GM', 'Abenteuer'],
  ['Signalpfeife', 0, '5 KM', 'Abenteuer'],
  ['Glocke', 0, '1 GM', 'Abenteuer'],
  ['Rammbock, tragbar', 17.5, '4 GM', 'Abenteuer'],
  ['Netz', 1.5, '1 GM', 'Abenteuer'],
  ['Beutel', 0.5, '5 SM', 'Behälter'],
  ['Sack', 0.25, '1 KM', 'Behälter'],
  ['Korb', 1, '4 SM', 'Behälter'],
  ['Eimer', 1, '5 KM', 'Behälter'],
  ['Truhe', 12.5, '5 GM', 'Behälter'],
  ['Fass', 35, '2 GM', 'Behälter'],
  ['Krug', 2, '2 KM', 'Behälter'],
  ['Flasche (Glas)', 1, '2 GM', 'Behälter'],
  ['Flakon', 0.5, '2 KM', 'Behälter'],
  ['Phiole', 0, '1 GM', 'Behälter'],
  ['Köcher', 0.5, '1 GM', 'Behälter'],
  ['Bolzenköcher', 0.5, '1 GM', 'Behälter'],
  ['Karten- oder Schriftrollenhülle', 0.5, '1 GM', 'Behälter'],
  ['Eisentopf', 5, '2 GM', 'Behälter'],
  ['Pfeile (20)', 0.5, '1 GM', 'Munition'],
  ['Bolzen (20)', 0.75, '1 GM', 'Munition'],
  ['Schleuderkugeln (20)', 0.75, '4 KM', 'Munition'],
  ['Kugeln für Feuerwaffen (10)', 1, '3 GM', 'Munition'],
  ['Blasrohrnadeln (50)', 0.5, '1 GM', 'Munition'],
  ['Heiltrank', 0.5, '50 GM', 'Heilung und Alchemie'],
  ['Heilerausrüstung (10 Anwendungen)', 1.5, '5 GM', 'Heilung und Alchemie'],
  ['Gegengift', 0, '50 GM', 'Heilung und Alchemie'],
  ['Säure (Phiole)', 0.5, '25 GM', 'Heilung und Alchemie'],
  ['Alchemistenfeuer', 0.5, '50 GM', 'Heilung und Alchemie'],
  ['Weihwasser', 0.5, '25 GM', 'Heilung und Alchemie'],
  ['Gift, einfach (Phiole)', 0, '100 GM', 'Heilung und Alchemie'],
  ['Parfüm', 0, '5 GM', 'Heilung und Alchemie'],
  ['Zauberkomponentenbeutel', 1, '25 GM', 'Magie und Glaube'],
  ['Arkaner Fokus (Kristall, Kugel, Stab)', 1, '10 GM', 'Magie und Glaube'],
  ['Druidischer Fokus (Mistelzweig, Holzstab)', 1, '1 GM', 'Magie und Glaube'],
  ['Heiliges Symbol (Amulett, Emblem, Reliquiar)', 0.5, '5 GM', 'Magie und Glaube'],
  ['Zauberbuch, leer', 1.5, '50 GM', 'Magie und Glaube'],
  ['Zauberschriftrolle (Zaubertrick)', 0, '30 GM', 'Magie und Glaube'],
  ['Zauberschriftrolle (Grad 1)', 0, '50 GM', 'Magie und Glaube'],
  ['Buch', 2.5, '25 GM', 'Schreiben und Wissen'],
  ['Tinte (Fläschchen)', 0, '10 GM', 'Schreiben und Wissen'],
  ['Schreibfeder', 0, '2 KM', 'Schreiben und Wissen'],
  ['Papier (Blatt)', 0, '2 SM', 'Schreiben und Wissen'],
  ['Pergament (Blatt)', 0, '1 SM', 'Schreiben und Wissen'],
  ['Karte', 0, '1 GM', 'Schreiben und Wissen'],
  ['Kreide', 0, '1 KM', 'Schreiben und Wissen'],
  ['Schnur', 0, '1 SM', 'Schreiben und Wissen'],
  ['Reisekleidung', 2, '2 GM', 'Kleidung'],
  ['Feine Kleidung', 3, '15 GM', 'Kleidung'],
  ['Kostüm', 2, '5 GM', 'Kleidung'],
  ['Robe', 2, '1 GM', 'Kleidung'],
  ['Diebeswerkzeug', 0.5, '25 GM', 'Werkzeuge'],
  ['Verkleidungsausrüstung', 1.5, '25 GM', 'Werkzeuge'],
  ['Fälscherausrüstung', 2.5, '15 GM', 'Werkzeuge'],
  ['Kräuterkundeausrüstung', 1.5, '5 GM', 'Werkzeuge'],
  ['Giftmischerausrüstung', 1, '50 GM', 'Werkzeuge'],
  ['Navigationswerkzeug', 1, '25 GM', 'Werkzeuge'],
  ['Alchemistenausrüstung', 4, '50 GM', 'Werkzeuge'],
  ['Brauerausrüstung', 4.5, '20 GM', 'Werkzeuge'],
  ['Kalligrafenwerkzeug', 2.5, '10 GM', 'Werkzeuge'],
  ['Zimmermannswerkzeug', 3, '8 GM', 'Werkzeuge'],
  ['Kartografenwerkzeug', 3, '15 GM', 'Werkzeuge'],
  ['Schusterwerkzeug', 2.5, '5 GM', 'Werkzeuge'],
  ['Kochutensilien', 4, '1 GM', 'Werkzeuge'],
  ['Glasbläserwerkzeug', 2.5, '30 GM', 'Werkzeuge'],
  ['Juwelierwerkzeug', 1, '25 GM', 'Werkzeuge'],
  ['Lederarbeiterwerkzeug', 2.5, '5 GM', 'Werkzeuge'],
  ['Steinmetzwerkzeug', 4, '10 GM', 'Werkzeuge'],
  ['Malerbedarf', 2.5, '10 GM', 'Werkzeuge'],
  ['Töpferwerkzeug', 1.5, '10 GM', 'Werkzeuge'],
  ['Schmiedewerkzeug', 4, '20 GM', 'Werkzeuge'],
  ['Tüftlerwerkzeug', 5, '50 GM', 'Werkzeuge'],
  ['Weberwerkzeug', 2.5, '1 GM', 'Werkzeuge'],
  ['Holzschnitzerwerkzeug', 2.5, '1 GM', 'Werkzeuge'],
  ['Würfelspiel', 0, '1 SM', 'Spiele und Instrumente'],
  ['Kartenspiel', 0, '5 SM', 'Spiele und Instrumente'],
  ['Drachenschach', 0.25, '1 GM', 'Spiele und Instrumente'],
  ['Laute', 1, '35 GM', 'Spiele und Instrumente'],
  ['Flöte', 0.5, '2 GM', 'Spiele und Instrumente'],
  ['Trommel', 1.5, '6 GM', 'Spiele und Instrumente'],
  ['Horn', 1, '3 GM', 'Spiele und Instrumente'],
  ['Leier', 1, '30 GM', 'Spiele und Instrumente'],
  ['Dudelsack', 3, '30 GM', 'Spiele und Instrumente'],
  ['Schalmei', 0.5, '2 GM', 'Spiele und Instrumente'],
  ['Panflöte', 1, '12 GM', 'Spiele und Instrumente'],
  ['Viola', 0.5, '30 GM', 'Spiele und Instrumente'],
  ['Hackbrett', 5, '25 GM', 'Spiele und Instrumente']
];

/* ---------- Gegenstände in die Berechnung einbringen ---------- */
function itemList(ch) {
  return (Array.isArray(ch.items) ? ch.items : []).filter(
    (x) => x && typeof x === 'object' && (ownKey(MAGIC_ITEMS, x.id) || x.custom)
  );
}
function itemDef(x) {
  return (
    (ownKey(MAGIC_ITEMS, x.id) ? MAGIC_ITEMS[x.id] : null) || {
      name: x.name || 'Gegenstand',
      text: x.text || '',
      att: !!x.attNeed
    }
  );
}
function itemEligible(x, ch, c) {
  const d = itemDef(x);
  if (!d.attClass) return true;
  if (!ch) return false;
  c = c || derive(ch, typeof S !== 'undefined' ? S.hb : {});
  return c.lv(d.attClass) > 0;
}
/* Keine gespeicherten Flags stillschweigend löschen. Ungültige Alt-/Importeinstimmungen
   behalten ihre Markierung zur Korrektur; nur die ersten gültigen Exemplare wirken. */
function itemAttuneKey(x) {
  return ownKey(MAGIC_ITEMS, x.id) ? x.id : null;
}
function itemAttuneState(ch, c) {
  const valid = new Set(),
    invalid = new Map(),
    seen = new Set();
  for (const x of itemList(ch)) {
    const d = itemDef(x);
    if (!d.att || !x.att) continue;
    const key = itemAttuneKey(x);
    if (!itemEligible(x, ch, c)) invalid.set(x, 'Voraussetzung nicht erfüllt');
    else if (key && seen.has(key)) invalid.set(x, 'bereits auf ein Exemplar eingestimmt');
    else if (valid.size >= c.attuneMax) invalid.set(x, 'Einstimmungslimit überschritten');
    else {
      valid.add(x);
      if (key) seen.add(key);
    }
  }
  return { valid, invalid };
}
function itemAttuned(x, ch, c) {
  const d = itemDef(x);
  if (!d.att) return true;
  if (!x.att) return false;
  c = c || derive(ch, typeof S !== 'undefined' ? S.hb : {});
  return c.attuneState.valid.has(x);
}
function itemActive(x, ch, c) {
  const d = itemDef(x);
  return (
    x.eq !== false &&
    itemAttuned(x, ch, c) &&
    !d.cons &&
    itemEligible(x, ch, c) &&
    (!d.armorKind || ch.armor === d.armorKind)
  );
}
/* Ladungen pro Gegenstand (je Exemplar getrennt): Höchstwert aus dem Text («7 Ladungen») oder selbst gesetzt. Aufladen von Hand – wie viel bei Morgengrauen zurückkommt, steht beim Gegenstand. */
function itemChgMax(x) {
  const fixed = itemDef(x).charges;
  if (fixed) return fixed;
  if (+x.chgMax > 0) return Math.min(99, +x.chgMax);
  const d = MAGIC_ITEMS[x.id];
  const m = d && !d.cons && /(?:^|[^\dW+])(\d+) Ladungen/.exec(d.text || '');
  return m ? +m[1] : 0;
}
/* Mitwachsende Gegenstände: der Dolch erwacht nur mit SL-Freigabe; der Würfel skaliert direkt. */
const itemTier = (c) => (c.level >= 17 ? 4 : c.level >= 11 ? 3 : c.level >= 5 ? 2 : 1);
const itemGrowthStage = (x, c) => Math.min(itemTier(c), [1, 2, 3, 4].includes(+x.growthStage) ? +x.growthStage : 1);
const itemRarity = (x, c) => {
  const d = itemDef(x);
  return d.growth || d.dieGrowth
    ? ['ungewöhnlich', 'selten', 'sehr selten', 'legendär'][(d.growth ? itemGrowthStage(x, c) : itemTier(c)) - 1]
    : d.r;
};
function itemUseMax(x, c) {
  const d = itemDef(x);
  if (!d.use) return 0;
  if (d.growth && itemGrowthStage(x, c) < 2) return 0;
  if (d.dieGrowth) return Math.min(3, itemTier(c));
  return d.use.n;
}
function itemUseHtml(x, c) {
  const mx = itemUseMax(x, c);
  if (!mx || !itemActive(x, c.char, c)) return '';
  const n = Math.min(mx, Math.max(0, +(c.char.play.res || {})['hb_it_' + x.uid] || 0));
  const u = esc(x.uid),
    tooth =
      x.id === 'fc-hungry-tooth' &&
      x.w !== '' &&
      x.w != null &&
      itemWeaponOK(x, c.char, +x.w) &&
      !c.char.play.dead &&
      c.char.play.hp > 0;
  return (
    '<span class="itchg">' +
    (tooth
      ? '<button class="btn sm" data-act="itToothHeal" data-arg="' +
        u +
        '"' +
        (n >= mx ? ' disabled' : '') +
        '>Gegner besiegt: heilen (SL)</button>'
      : '') +
    '<small>Manueller Nutzungszähler · lange Rast</small><span class="stepper sm"><button data-act="itManualUse" data-arg="' +
    u +
    '" data-d="1" aria-label="Nutzung verbrauchen"' +
    (n >= mx ? ' disabled' : '') +
    '>−</button><b>' +
    (mx - n) +
    ' / ' +
    mx +
    '</b><button data-act="itManualUse" data-arg="' +
    u +
    '" data-d="-1" aria-label="Nutzung korrigieren"' +
    (!n ? ' disabled' : '') +
    '>+</button></span></span>'
  );
}
function dawnItem(x) {
  return ['fc-truth-coin', 'fc-arcane-eye'].includes(x.id);
}
/* Eigene Gegenstandsaktionen: Ressourcen und Würfel sind automatisiert, Weltzustände bleiben SL-Sache. */
const FC_ITEM_ACTIONS = Object.freeze({
  'fc-arcane-eye': {
    label: 'Kreatur untersuchen (Aktion)',
    cost: 'a',
    charge: true,
    ask: 'Ist eine sichtbare Kreatur innerhalb von 18 m das Ziel?',
    result: 'SL nennt Resistenzen, Immunitäten und Verwundbarkeiten der Kreatur.'
  },
  'fc-truth-coin': {
    label: 'Aussage prüfen (SL)',
    charge: true,
    ask: 'Hat eine Kreatur innerhalb von 3 m gerade eine Aussage gemacht?',
    result: 'SL verrät, ob die Kreatur bewusst gelogen hat oder die Aussage für wahr hält.'
  },
  'fc-hidden-intent-eye': {
    label: 'Absicht erkennen (Bonusaktion)',
    cost: 'b',
    ask: 'Ist eine sichtbare Kreatur innerhalb von 18 m das Ziel?',
    result: 'SL nennt die aktuell beabsichtigte Handlung im nächsten Zug.'
  },
  'fc-door-nowhere': {
    label: 'Tür öffnen (Aktion)',
    cost: 'a',
    ask: 'Steht der Rahmen an einer festen Wand?',
    result:
      'Extradimensionaler Raum für höchstens acht mittelgrosse Kreaturen, Dauer 1 Stunde. SL verwaltet Zugang, Ablauf und Ausschluss einer langen Rast.'
  },
  'fc-second-face': {
    label: 'Spiegelbild erschaffen (Aktion)',
    cost: 'a',
    ask: 'Sind die Voraussetzungen für das Erschaffen des Spiegelbilds erfüllt?',
    result:
      'Spiegelbild für 10 Minuten, 1 TP, eigene RK und Bewegungsrate; keine Angriffe oder Zauber. SL verwaltet das Abbild und Folgen seiner Zerstörung.'
  },
  'fc-black-brush': {
    label: 'Gegenstand malen (Aktion)',
    cost: 'a',
    roll: true,
    ask: 'Nichtmagischer, unbelebter, zulässiger Gegenstand bis 3 m Kantenlänge auf fester Oberfläche; besteht noch kein anderer damit gemalter Gegenstand?',
    result: 'Gegenstand wird 1 Stunde real. SL verwaltet den Gegenstand und sein Ende.',
    bad: 'Ein feindlicher Schwarzer Pudding entsteht statt des Gegenstands. SL platziert ihn.'
  },
  'fc-reality-scissors': {
    label: 'Öffnung schneiden (Aktion)',
    cost: 'a',
    roll: true,
    ask: 'Nichtmagische Wand, höchstens 3 m dick; ist eine Öffnung von 2 × 2 m möglich?',
    result: 'Öffnung für 1 Minute. SL verwaltet Position und Ablauf.',
    bad: 'Portal zum Fernen Reich statt der Öffnung; eine feindliche Aberration tritt heraus. SL verwaltet sie.'
  },
  'fc-dead-bell': {
    label: 'Glocke läuten (Aktion)',
    cost: 'a',
    roll: true,
    ask: 'Liegen die Überreste eines Wesens vor, das seit höchstens 100 Jahren tot ist?',
    result: 'Geist erscheint für 10 Minuten. SL beantwortet Fragen gemäss Erinnerungen und Persönlichkeit des Geistes.',
    bad: 'Ein feindlicher Todesalb erscheint statt des gewünschten Geistes. SL verwaltet ihn.'
  },
  'fc-forgotten-candle': {
    label: 'Kerze entzünden (Aktion)',
    cost: 'a',
    charge: true,
    roll: true,
    ask: 'Kann die Kerze entzündet werden und brennt sie noch nicht?',
    result:
      'Kerze brennt bis zu 10 Minuten. SL verwaltet die Vergessenswirkung im Umkreis von 9 m und die Rückkehr der Erinnerungen.',
    bad: 'Du vergisst Identität, Verbündete und Ziele für 1 Stunde. SL verwaltet die Wirkung.'
  },
  'fc-broken-gravity-armor': {
    label: 'Schwerkraft ändern (Bonusaktion)',
    cost: 'b',
    ask: 'Trägst du diese Brustplatte und ist die gewählte feste Oberfläche zulässig?',
    result:
      'Persönliche Schwerkraft für 1 Minute geändert; Wände und Decken begehbar, kein freies Fliegen. SL verwaltet Oberfläche, Richtungswechsel und Ablauf.'
  }
});
function itemAction(x) {
  return Object.prototype.hasOwnProperty.call(FC_ITEM_ACTIONS, x.id) ? FC_ITEM_ACTIONS[x.id] : null;
}
function itemActionState(x, c) {
  const a = itemAction(x);
  if (!a) return null;
  const k = 'hb_it_' + x.uid,
    mx = a.charge ? itemChgMax(x) : itemUseMax(x, c),
    used = Number((a.charge ? x.chgU : c.char.play.res[k]) ?? 0);
  return { a, k, mx, used, ok: Number.isInteger(mx) && mx > 0 && Number.isInteger(used) && used >= 0 && used < mx };
}
const ITEM_UI_REFS = new WeakMap();
let itemUISeq = 0;
function itemInvokeHtml(x, c) {
  const z = itemActionState(x, c);
  if (!z || !itemActive(x, c.char, c)) return '';
  ITEM_UI_REFS.set(x, String(++itemUISeq));
  return (
    '<button class="btn sm item-invoke" data-act="itInvoke" data-arg="' +
    esc(x.uid) +
    '" data-item-owner="' +
    esc(c.char.id) +
    '" data-item-used="' +
    z.used +
    '" data-item-view="' +
    ITEM_UI_REFS.get(x) +
    '"' +
    (z.ok ? '' : ' disabled') +
    '>' +
    esc(z.a.label) +
    '</button>'
  );
}

function itemDawnHtml(x) {
  return dawnItem(x)
    ? '<button class="btn sm ghost dawn-btn" data-act="itDawn" data-arg="' +
        esc(x.uid) +
        '"' +
        (+x.chgU > 0 ? '' : ' disabled') +
        '>Morgengrauen (SL)</button>'
    : '';
}
function itemChgHtml(x) {
  const mx = itemChgMax(x);
  const u = esc(x.uid);
  if (!mx)
    return S.chgEdit === x.uid
      ? '<label class="itchg">Ladungen <input type="number" min="1" max="99" inputmode="numeric" data-xact="itChgMax" data-uid="' +
          u +
          '" aria-label="Höchstzahl Ladungen" placeholder="Anzahl"></label>'
      : '<button class="btn sm ghost" data-act="itChgOn" data-arg="' +
          u +
          '" title="Einen Zähler für die Ladungen dieses Gegenstands anlegen">Ladungen zählen</button>';
  const left = Math.max(0, mx - Math.max(0, +x.chgU || 0));
  return (
    '<span class="itchg">' +
    (itemAction(x)
      ? '<small>Ladungszähler · manuelle Korrektur</small>'
      : '<button class="btn sm" data-act="itChg" data-arg="' +
        u +
        '" data-d="1"' +
        (left ? '' : ' disabled') +
        ' title="Eine Ladung einsetzen">Ladung einsetzen</button>') +
    '<span class="stepper sm"><button data-act="itChg" data-arg="' +
    u +
    '" data-d="1" aria-label="eine Ladung weniger"' +
    (left ? '' : ' disabled') +
    '>−</button><b aria-label="Ladungen übrig">' +
    left +
    ' / ' +
    mx +
    '</b><button data-act="itChg" data-arg="' +
    u +
    '" data-d="-1" aria-label="eine Ladung zurück"' +
    (left < mx && !(itemDef(x).finite && !left) ? '' : ' disabled') +
    '>+</button></span></span>' +
    (itemDef(x).finite && !left ? '<small class="badtxt">Verbraucht – aus Inventar entfernen.</small>' : '')
  );
}
function attuneCount(ch) {
  return itemList(ch).filter((x) => itemDef(x).att && x.att).length;
}
function itemFx(ch, c) {
  c = c || derive(ch, typeof S !== 'undefined' ? S.hb : {});
  const out = [];
  for (const x of itemList(ch)) {
    const d = itemDef(x);
    const nm = d.name + (x.label ? ' (' + x.label + ')' : '');
    if (!itemActive(x, ch, c)) {
      if (d.hpAttuned && itemAttuned(x, ch, c) && itemEligible(x, ch, c))
        out.push({ id: 'it_' + x.uid, kind: 'item', name: nm, text: d.text, hpPerLevel: d.hpAttuned });
      continue;
    }
    const h = {
      id: 'it_' + x.uid,
      kind: 'item',
      name: nm,
      text: d.text,
      ac: d.ac || 0,
      save: d.save || 0,
      check: d.check || 0,
      spellClass: d.spellClass || null,
      dc: d.dc || 0,
      atk: d.atk || 0,
      init: +d.init || 0,
      speed: +d.speed || 0,
      hpPerLevel: +d.hpAttuned || 0,
      dvExtra: +d.dvExtra || 0
    };
    if (d.arm) h.arm = d.arm;
    if (d.shd) h.shd = d.shd;
    if (d.acBare && (!ch.armor || ch.armor === 'none') && !ch.shield) h.ac += d.acBare;
    if (d.use && itemUseMax(x, c)) {
      h.uses = itemUseMax(x, c);
      h.reset = d.use.reset;
      h.name = d.use.name || nm;
    }
    out.push(h);
  }
  return out;
}
function itemSet(ch, abil, breakdown, c) {
  c = c || derive(ch, typeof S !== 'undefined' ? S.hb : {});
  for (const x of itemList(ch)) {
    if (!itemActive(x, ch, c)) continue;
    const d = itemDef(x);
    if (!d.set) continue;
    for (const [k, v] of Object.entries(d.set))
      if (abil[k] < v) {
        abil[k] = v;
        breakdown[k].push(d.name + ' → ' + v);
      }
  }
}
/* Waffenlisten sind indexbasiert: beim Entfernen die Zuordnung am alten Index abbilden. */
function remapWeaponItems(ch, map) {
  for (const x of itemList(ch))
    if (x.w !== '' && x.w != null) {
      const i = Number(x.w);
      x.w = Number.isInteger(i) && map.has(i) ? map.get(i) : '';
    }
}
function removeWeapon(ch, i) {
  if (!ch || S.chars[ch.id] !== ch || !Number.isInteger(i) || i < 0 || i >= ch.weapons.length) return false;
  const map = new Map();
  for (let j = 0; j < ch.weapons.length; j++) if (j !== i) map.set(j, j < i ? j : j - 1);
  remapWeaponItems(ch, map);
  ch.weapons.splice(i, 1);
  const t = turnSt(ch);
  if (t.lightIdx != null) t.lightIdx = map.has(t.lightIdx) ? map.get(t.lightIdx) : null;
  if (S.dp?.cid === ch.id) {
    S.dp = null;
    orbPrompt('');
  }
  commitChar(ch);
  return true;
}
function itemWeaponOK(x, ch, i) {
  const d = itemDef(x),
    w = ch.weapons?.[i];
  return !!w && !!WEAPONS[w.w] && (!d.weaponKinds || d.weaponKinds.includes(w.w));
}
function phoenixRescue(ch, c) {
  const P = ch.play;
  if (P.dead || P.hp !== 0) return false;
  const x = itemList(ch).find(
    (i) => i.id === 'fc-phoenix-tear' && i.eq !== false && Number(i.qty ?? 1) > 0 && itemAttuned(i, ch, c)
  );
  if (!x) return false;
  const dice = [1 + Math.floor(rnd() * 8), 1 + Math.floor(rnd() * 8)],
    r = { total: dice[0] + dice[1], detail: '2W8 [' + dice.join(', ') + '] (automatischer Wurf)' };
  ch.items = ch.items.filter((i) => i !== x);
  P.hp = Math.min(c.hpMax, 1 + r.total);
  P.ds = [0, 0];
  wakeUp(P);
  pushLog({
    cid: ch.id,
    label: 'Träne des Phönix',
    total: P.hp,
    detail: 'Statt auf 0 TP zu fallen: 1 TP + ' + r.detail + ' Heilung. Träne verbraucht.',
    share: true
  });
  return true;
}
function hungryToothStage(ch, c, a) {
  if (a?.idx === undefined || offTurn()) return 0;
  const x = itemList(ch).find(
    (x) =>
      x.id === 'fc-hungry-tooth' &&
      x.w !== '' &&
      x.w != null &&
      +x.w === a.idx &&
      itemActive(x, ch, c) &&
      itemWeaponOK(x, ch, a.idx)
  );
  return x ? itemGrowthStage(x, c) : 0;
}
function itemWpn(ch, i, c) {
  c = c || derive(ch, typeof S !== 'undefined' ? S.hb : {});
  let b = 0;
  for (const x of itemList(ch)) {
    const d = itemDef(x);
    if (d.wpn && x.w !== '' && x.w != null && +x.w === i && itemActive(x, ch, c) && itemWeaponOK(x, ch, i))
      b = Math.max(b, d.growth ? [1, 1, 2, 3][itemGrowthStage(x, c) - 1] : d.wpn);
  }
  return b;
}
/* ---------- Startausrüstung (Rückmeldung 1.12.) ----------
   SRD 5.2.1 (Klassen und Hintergründe), Erweiterungsklassen wie HX_START. Je Klasse Pakete A, B … und zuletzt die Goldalternative.
   Waffen [id, Anzahl]; Gegenstände [Name oder Anfang eines Katalogeintrags, Anzahl, kg falls nicht im Katalog]. */
const START_KITS = {
  bar: [
    {
      w: [
        ['greataxe', 1],
        ['handaxe', 4]
      ],
      it: [['Entdeckerpaket', 1]],
      gm: 15
    },
    { gm: 75 }
  ],
  brd: [
    {
      arm: 'leather',
      w: [['dagger', 2]],
      it: [
        ['Musikinstrument deiner Wahl', 1, 1],
        ['Unterhalterpaket', 1]
      ],
      gm: 19
    },
    { gm: 90 }
  ],
  cle: [
    {
      arm: 'chainshirt',
      sh: 1,
      w: [['mace', 1]],
      it: [
        ['Heiliges Symbol', 1],
        ['Priesterpaket', 1]
      ],
      gm: 7
    },
    { gm: 110 }
  ],
  dru: [
    {
      arm: 'leather',
      sh: 1,
      w: [
        ['sickle', 1],
        ['quarterstaff', 1]
      ],
      it: [
        ['Kräuterkundeausrüstung', 1],
        ['Entdeckerpaket', 1]
      ],
      gm: 9,
      note: 'Der Kampfstab dient als Druidischer Fokus.'
    },
    { gm: 50 }
  ],
  fig: [
    {
      arm: 'chainmail',
      w: [
        ['greatsword', 1],
        ['flail', 1],
        ['javelin', 8]
      ],
      it: [['Dungeonpaket', 1]],
      gm: 4
    },
    {
      arm: 'studded',
      w: [
        ['scimitar', 1],
        ['shortsword', 1],
        ['longbow', 1]
      ],
      it: [
        ['Pfeile (20)', 1],
        ['Köcher', 1],
        ['Dungeonpaket', 1]
      ],
      gm: 11
    },
    { gm: 155 }
  ],
  mon: [
    {
      w: [
        ['spear', 1],
        ['dagger', 5]
      ],
      it: [
        ['Handwerkszeug oder Musikinstrument (wie deine Werkzeugübung)', 1, 2.5],
        ['Entdeckerpaket', 1]
      ],
      gm: 11
    },
    { gm: 50 }
  ],
  pal: [
    {
      arm: 'chainmail',
      sh: 1,
      w: [
        ['longsword', 1],
        ['javelin', 6]
      ],
      it: [
        ['Heiliges Symbol', 1],
        ['Priesterpaket', 1]
      ],
      gm: 9
    },
    { gm: 150 }
  ],
  ran: [
    {
      arm: 'studded',
      w: [
        ['scimitar', 1],
        ['shortsword', 1],
        ['longbow', 1]
      ],
      it: [
        ['Pfeile (20)', 1],
        ['Köcher', 1],
        ['Druidischer Fokus', 1],
        ['Entdeckerpaket', 1]
      ],
      gm: 7
    },
    { gm: 150 }
  ],
  rog: [
    {
      arm: 'leather',
      w: [
        ['dagger', 2],
        ['shortsword', 1],
        ['shortbow', 1]
      ],
      it: [
        ['Pfeile (20)', 1],
        ['Köcher', 1],
        ['Diebeswerkzeug', 1],
        ['Einbrecherpaket', 1]
      ],
      gm: 8
    },
    { gm: 100 }
  ],
  sor: [
    {
      w: [
        ['spear', 1],
        ['dagger', 2]
      ],
      it: [
        ['Arkaner Fokus', 1],
        ['Dungeonpaket', 1]
      ],
      gm: 28
    },
    { gm: 50 }
  ],
  wlk: [
    {
      arm: 'leather',
      w: [
        ['sickle', 1],
        ['dagger', 2]
      ],
      it: [
        ['Arkaner Fokus', 1],
        ['Buch (okkultes Wissen)', 1, 2.5],
        ['Gelehrtenpaket', 1]
      ],
      gm: 15
    },
    { gm: 100 }
  ],
  wiz: [
    {
      w: [
        ['dagger', 2],
        ['quarterstaff', 1]
      ],
      it: [
        ['Robe', 1],
        ['Zauberbuch (mit deinen Zaubern)', 1, 1.5],
        ['Gelehrtenpaket', 1]
      ],
      gm: 5,
      note: 'Der Kampfstab dient als Arkaner Fokus.'
    },
    { gm: 55 }
  ],
  hxform: [
    {
      arm: 'scale',
      sh: 1,
      w: [
        ['longsword', 1],
        ['javelin', 2]
      ],
      it: [['Entdeckerpaket', 1]]
    },
    { gm: 120 }
  ],
  hxmind: [
    {
      arm: 'leather',
      w: [
        ['dagger', 1],
        ['quarterstaff', 1]
      ],
      it: [['Gelehrtenpaket', 1]]
    },
    { gm: 75 }
  ],
  hxguard: [
    {
      arm: 'chainmail',
      sh: 1,
      w: [
        ['longsword', 1],
        ['javelin', 2]
      ],
      it: [['Entdeckerpaket', 1]]
    },
    { gm: 150 }
  ],
  hxthread: [
    {
      arm: 'leather',
      w: [
        ['dagger', 1],
        ['shortbow', 1]
      ],
      it: [
        ['Pfeile (20)', 1],
        ['Entdeckerpaket', 1]
      ]
    },
    { gm: 75 }
  ],
  hxexec: [
    {
      arm: 'scale',
      w: [
        ['longsword', 1],
        ['shortbow', 1]
      ],
      it: [
        ['Pfeile (20)', 1],
        ['Entdeckerpaket', 1]
      ]
    },
    { gm: 120 }
  ],
  hxblight: [
    {
      arm: 'scale',
      sh: 1,
      w: [
        ['longsword', 1],
        ['javelin', 2]
      ],
      it: [['Entdeckerpaket', 1]]
    },
    { gm: 120 }
  ]
};
const START_BG = {
  acolyte: {
    it: [
      ['Kalligrafenwerkzeug', 1],
      ['Buch (Gebete)', 1, 2.5],
      ['Heiliges Symbol', 1],
      ['Pergament (Blatt)', 10],
      ['Robe', 1]
    ],
    gm: 8
  },
  criminal: {
    w: [['dagger', 2]],
    it: [
      ['Diebeswerkzeug', 1],
      ['Brecheisen', 1],
      ['Beutel', 2],
      ['Reisekleidung', 1]
    ],
    gm: 16
  },
  sage: {
    w: [['quarterstaff', 1]],
    it: [
      ['Kalligrafenwerkzeug', 1],
      ['Buch (Geschichte)', 1, 2.5],
      ['Pergament (Blatt)', 8],
      ['Robe', 1]
    ],
    gm: 8
  },
  soldier: {
    w: [
      ['spear', 1],
      ['shortbow', 1]
    ],
    it: [
      ['Pfeile (20)', 1],
      ['Spielset (wie deine Werkzeugübung)', 1, 0],
      ['Heilerausrüstung', 1],
      ['Köcher', 1],
      ['Reisekleidung', 1]
    ],
    gm: 14
  }
};
const KIT_WKG = { dagger: 0.5, handaxe: 1, javelin: 1 };
function kitOptions(ch, src) {
  if (src === 'cls') return START_KITS[ch.cls] || null;
  return Object.prototype.hasOwnProperty.call(START_BG, ch.bg) ? [START_BG[ch.bg], { gm: 50 }] : [{ gm: 50 }];
}
function kitGoldOnly(k) {
  return !k.arm && !k.sh && !(k.w || []).length && !(k.it || []).length;
}
function kitText(k) {
  const p = [];
  if (k.arm && ARMOR[k.arm]) p.push(ARMOR[k.arm].name);
  if (k.sh) p.push('Schild');
  for (const [id, n] of k.w || []) if (WEAPONS[id]) p.push((n > 1 ? n + '× ' : '') + WEAPONS[id][0]);
  for (const [n, q] of k.it || []) p.push((q > 1 ? q + '× ' : '') + n);
  if (k.gm) p.push(k.gm + ' GM');
  return p.join(', ');
}
function kitInv(ch, n, q, kg) {
  ch.inv = ch.inv || [];
  const ex = ch.inv.find((x) => x.n === n);
  if (ex) ex.qty = (+ex.qty || 0) + q;
  else ch.inv.push({ n, qty: q, kg: kg || 0 });
}
function kitApply(ch, k) {
  if (k.arm && ARMOR[k.arm]) ch.armor = k.arm;
  if (k.sh) ch.shield = true;
  ch.weapons = ch.weapons || [];
  for (const [id, n] of k.w || []) {
    if (!WEAPONS[id]) continue;
    if (!ch.weapons.some((x) => x.w === id)) ch.weapons.push({ w: id, bonus: 0, mastery: false, ab: 'auto' });
    if (n > 1) kitInv(ch, WEAPONS[id][0], n, KIT_WKG[id]);
  }
  for (const [n, q, kg] of k.it || []) {
    const g = GEAR.find((x) => x[0] === n || x[0].startsWith(n + ' ') || x[0].startsWith(n + ','));
    kitInv(ch, g ? g[0] : n, q, g ? g[1] : kg);
  }
  if (k.gm) {
    const co = coinsOf(ch);
    co.gm = (+co.gm || 0) + k.gm;
  }
}
/* Übernommen wird je Quelle einmal; gemerkt als «Klasse:Index» bzw. «Hintergrund:Index», ein Wechsel gibt die Wahl wieder frei */
function kitTaken(ch, src) {
  const d = ch.startKit && typeof ch.startKit === 'object' ? ch.startKit[src] : '';
  const own = src === 'cls' ? ch.cls : ch.bg;
  return typeof d === 'string' && d.startsWith(own + ':') ? d.slice(own.length + 1) : null;
}
/* PL-03 (Audit 7.12.): Das gemerkte Paket («Klasse:Index») sagt genau, was eingetragen wurde. Beim Wechsel von Klasse oder
   Hintergrund nimmt die App das wieder heraus, damit z. B. kein Kettenhemd ohne Übung zurückbleibt. Kein neues Speicherformat. */
function kitOf(ch, src) {
  const d = ch.startKit && typeof ch.startKit === 'object' ? ch.startKit[src] : '';
  if (typeof d !== 'string' || !d.includes(':')) return null;
  const j = d.lastIndexOf(':'),
    own = d.slice(0, j),
    i = +d.slice(j + 1);
  const list =
    src === 'cls'
      ? Object.prototype.hasOwnProperty.call(START_KITS, own)
        ? START_KITS[own]
        : null
      : Object.prototype.hasOwnProperty.call(START_BG, own)
        ? [START_BG[own], { gm: 50 }]
        : [{ gm: 50 }];
  return (list && list[i]) || null;
}
/* Paket gehört zu einer anderen Klasse bzw. einem anderen Hintergrund als jetzt (Altbestand vor PL-03) */
function kitStale(ch, src) {
  const d = ch.startKit && typeof ch.startKit === 'object' ? ch.startKit[src] : '';
  return typeof d === 'string' && d.includes(':') && kitTaken(ch, src) === null;
}
function kitInvTake(ch, n, q) {
  const ex = (ch.inv || []).find((x) => x.n === n);
  if (!ex) return;
  ex.qty = (+ex.qty || 0) - q;
  if (ex.qty <= 0) ch.inv.splice(ch.inv.indexOf(ex), 1);
}
function kitUndo(ch, src) {
  const k = kitOf(ch, src);
  /* NT-01 (Nutzertest 24.12.): beim Bearbeiten merken, was vom ursprünglichen Paket noch da war und herauskam; «Änderungen
     verwerfen» gibt genau das zurück. Ausgegebenes Gold und Weggelegtes kam sonst wieder dazu. */
  const e = typeof S !== 'undefined' && S.edit && S.edit.id === ch.id ? S.edit : null;
  const orig = !!k && !!e && ch.startKit[src] === (e.snap.startKit || {})[src];
  const stock = () => JSON.parse(JSON.stringify({ inv: ch.inv || [], coins: coinsOf(ch) }));
  const had = orig ? stock() : null;
  if (k) {
    /* Was das andere Paket ebenfalls bringt, bleibt (kitApply trägt Rüstung und Waffen nur einmal ein) */
    const o = kitOf(ch, src === 'cls' ? 'bg' : 'cls') || {};
    if (k.arm && ch.armor === k.arm && o.arm !== k.arm) ch.armor = 'none';
    if (k.sh && ch.shield && !o.sh) ch.shield = false;
    for (const [id, n] of k.w || []) {
      if (!WEAPONS[id]) continue;
      const ix = (ch.weapons || []).findIndex((x) => x.w === id);
      if (ix >= 0 && !(o.w || []).some(([w]) => w === id)) ch.weapons.splice(ix, 1);
      if (n > 1) kitInvTake(ch, WEAPONS[id][0], n);
    }
    for (const [n, q] of k.it || []) {
      const g = GEAR.find((x) => x[0] === n || x[0].startsWith(n + ' ') || x[0].startsWith(n + ','));
      kitInvTake(ch, g ? g[0] : n, q);
    }
    if (k.gm) {
      const co = coinsOf(ch);
      co.gm = Math.max(0, (+co.gm || 0) - k.gm);
    }
  }
  if (orig && !(e.kit || {})[src]) (e.kit = e.kit || {})[src] = { had, left: stock() };
  if (ch.startKit && typeof ch.startKit === 'object') delete ch.startKit[src];
}
function kitBlock(ch, c) {
  const part = (src, title) => {
    const list = kitOptions(ch, src);
    if (!list)
      return (
        '<h3>' +
        esc(title) +
        '</h3><p class="empty">Für diese Klasse ist keine Startausrüstung hinterlegt. Sprich sie mit der SL ab.</p>'
      );
    const taken = kitTaken(ch, src);
    const stale = kitStale(ch, src) && kitOf(ch, src);
    return (
      '<h3>' +
      esc(title) +
      '</h3>' +
      (stale
        ? '<p class="hint warnc">Noch eingetragen aus einem früheren Paket: ' +
          esc(kitText(stale)) +
          ' <button class="btn sm ghost" data-act="kitUndo" data-arg="' +
          src +
          '">Altes Paket entfernen</button></p>'
        : '') +
      '<div class="kits">' +
      list
        .map((k, i) => {
          const on = taken === String(i);
          return (
            '<div class="kitopt' +
            (on ? ' on' : '') +
            '"><span>' +
            esc(
              kitGoldOnly(k)
                ? 'Stattdessen ' + k.gm + ' GM'
                : (list.length > 2 || src === 'cls' ? 'Paket ' + 'ABC'[i] : 'Paket') + ': ' + kitText(k)
            ) +
            (k.note ? '<small>' + esc(k.note) + '</small>' : '') +
            '</span>' +
            (taken !== null
              ? on
                ? '<b class="okc">✓ Übernommen</b>'
                : ch.building
                  ? '<button class="btn sm ghost" data-act="kitTake" data-arg="' +
                    esc(src + ':' + i) +
                    '">Stattdessen dieses</button>'
                  : ''
              : '<button class="btn sm" data-act="kitTake" data-arg="' + esc(src + ':' + i) + '">Übernehmen</button>') +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  };
  const bgName = (BACKGROUNDS[ch.bg] && BACKGROUNDS[ch.bg].name) || 'eigener';
  return (
    '<h2 id="a-start">Startausrüstung</h2><p class="hint">Wähle für Klasse und Hintergrund je ein Paket oder stattdessen Gold. Die App trägt Rüstung, Waffen, Ausrüstung und Gold unten ein; danach kannst du alles von Hand ändern.' +
    (+ch.level > 1 || (ch.multi || []).length
      ? ' Startest du auf höherer Stufe, legt die SL zusätzliches Gold oder Gegenstände fest.'
      : '') +
    '</p>' +
    part('cls', 'Klasse: ' + c.cls.name) +
    (ch.bg
      ? part('bg', 'Hintergrund: ' + bgName)
      : '<h3>Hintergrund</h3><p class="empty">Noch kein Hintergrund gewählt (Schritt Herkunft).</p>')
  );
}
function itemWeight(ch) {
  let kg = 0;
  for (const g of ch.inv || []) kg += (+g.kg || 0) * (+g.qty || 0);
  for (const x of itemList(ch)) kg += (itemDef(x).kg || 0) * (+x.qty || 1);
  const ar = ARMOR[ch.armor];
  if (ar && ar.kg) kg += ar.kg;
  if (ch.shield) kg += 3;
  return Math.round(kg * 10) / 10;
}
function coinsOf(ch) {
  if (!ch.coins) ch.coins = { pm: 0, gm: +ch.gold || 0, em: 0, sm: 0, km: 0 };
  return ch.coins;
}
const COIN = [
  ['pm', 'PM', 10],
  ['gm', 'GM', 1],
  ['em', 'EM', 0.5],
  ['sm', 'SM', 0.1],
  ['km', 'KM', 0.01]
];

/* ---------- Ausrüstungsblock (Bogen + Erschaffen) ---------- */
function gearBlock(c, inBuilder) {
  const ch = c.char;
  const co = coinsOf(ch);
  const kg = itemWeight(ch);
  const over = kg > c.carry;
  const att = attuneCount(ch);
  const am = c.attuneMax || 3;
  /* Lean 27.12.: Getragenes stand nirgends auf dem Bogen; «Ändern» führt direkt zur Rüstungswahl */
  const worn = [ARMOR[ch.armor] && ch.armor !== 'none' ? ARMOR[ch.armor].name : '', ch.shield ? 'Schild' : ''].filter(
    Boolean
  );
  let h =
    (inBuilder
      ? ''
      : '<div class="worn"><span><b>' +
        esc(worn.length ? worn.join(' · ') : 'Keine Rüstung') +
        '</b><small>RK ' +
        c.ac +
        ' = ' +
        esc(c.acParts.join(' + ')) +
        '</small></span><button class="btn sm ghost" data-act="gostep" data-arg="5">Ändern</button></div>') +
    '<div id="a-items"></div><div class="sheetfilter"' +
    (!(ch.inv || []).length && !itemList(ch).length ? ' hidden' : '') +
    '><label for="ownedGearQ">Dein Inventar durchsuchen</label><input type="search" id="ownedGearQ" placeholder="Name oder Beschriftung …" autocomplete="off"><small id="ownedGearCount" aria-live="polite"></small></div><h2>Magische Gegenstände <small>Einstimmung ' +
    att +
    ' / ' +
    am +
    '</small></h2>';
  if (c.attuneState.invalid.size)
    h +=
      '<p class="cstat bad">Ungültige Einstimmungen: ' +
      c.attuneState.invalid.size +
      '. Nur die ersten zulässigen Exemplare in der Inventarreihenfolge wirken. Korrigiere die markierten Einstimmungen.</p>';
  const its = itemList(ch);
  h += its.length
    ? '<div class="items">' +
      its
        .map((x) => {
          const d = itemDef(x);
          const active = itemActive(x, ch, c);
          const invalid = c.attuneState.invalid.get(x);
          let ctl = '';
          if (d.att)
            ctl += chip(
              x.att && !invalid,
              invalid ? 'Ungültig – lösen' : x.att ? 'Eingestimmt' : 'Einstimmen',
              'data-act="itAtt" data-arg="' +
                esc(x.uid) +
                '" title="' +
                esc(
                  invalid ||
                    (d.curse && x.att
                      ? 'Fluch zuerst brechen; Spielleitung bestätigt'
                      : 'Kurze Rast nötig; höchstens ' + am + ' Gegenstände')
                ) +
                '"'
            );
          if (d.growth)
            ctl +=
              '<select data-xact="itGrowth" data-uid="' +
              esc(x.uid) +
              '" aria-label="Entwicklungsstufe (SL-Freigabe)">' +
              Array.from(
                { length: itemTier(c) },
                (_, i) =>
                  '<option value="' +
                  (i + 1) +
                  '"' +
                  (itemGrowthStage(x, c) === i + 1 ? ' selected' : '') +
                  '>Entwicklung ' +
                  (i + 1) +
                  ' (SL)</option>'
              ).join('') +
              '</select>';
          if (d.wpn)
            ctl +=
              '<select data-xact="itW" data-uid="' +
              esc(x.uid) +
              '" aria-label="Welche Waffe"><option value="">— Waffe wählen —</option>' +
              ch.weapons
                .map((w, i) =>
                  itemWeaponOK(x, ch, i)
                    ? '<option value="' +
                      i +
                      '"' +
                      (+x.w === i && x.w !== '' && x.w != null ? ' selected' : '') +
                      '>' +
                      WEAPONS[w.w][0] +
                      '</option>'
                    : ''
                )
                .join('') +
              '</select>';
          if (d.drink)
            ctl +=
              '<button class="btn sm heal" data-act="itDrink" data-arg="' +
              esc(x.uid) +
              '">Trinken (' +
              d.drink.replace('W', 'W') +
              ')</button>' +
              /* Nutzertest 15.12.: Trank einem Mitspieler einflössen (Ziel über den Heildialog) */
              (giveTargets().length
                ? '<button class="btn sm ghost" data-act="itDrink" data-give="1" data-arg="' +
                  esc(x.uid) +
                  '">Einflössen …</button>'
                : '');
          else if (d.cons)
            ctl +=
              '<button class="btn sm ghost" data-act="itUse" data-arg="' +
              esc(x.uid) +
              '"' +
              (d.att && !itemAttuned(x, ch, c) ? ' disabled' : '') +
              '>' +
              esc(d.consumeLabel || (d.consumeCost === 'b' ? 'Trinken (Bonusaktion)' : 'Verbrauchen')) +
              '</button>';
          if (d.extra && active)
            ctl +=
              '<button class="btn sm ghost" data-act="dmg" data-expr="' +
              esc(d.extra) +
              '" data-label="' +
              esc(d.name) +
              ': ' +
              d.extraT +
              '">+' +
              d.extra +
              ' ' +
              d.extraT +
              '</button>';
          if (!d.cons && !d.drink && (MAGIC_ITEMS[x.id] || x.custom)) {
            ctl += itemInvokeHtml(x, c);
            if (!d.orig || d.charges) ctl += itemChgHtml(x);
            if (d.orig) ctl += itemUseHtml(x, c);
            ctl += itemDawnHtml(x);
          }
          if (d.cons && !d.att)
            ctl +=
              '<div class="stepper sm"><button data-act="itQty" data-arg="' +
              esc(x.uid) +
              '" data-d="-1" aria-label="weniger">−</button><b>' +
              (+x.qty || 1) +
              '</b><button data-act="itQty" data-arg="' +
              esc(x.uid) +
              '" data-d="1" aria-label="mehr">+</button></div>';
          return (
            '<div data-owned-gear="' +
            esc(d.name + ' ' + (x.label || '')) +
            '" class="itm' +
            (invalid ? ' att-invalid' : active || d.cons ? '' : ' off') +
            (d.orig ? ' fc-item' : '') +
            '"><div><b>' +
            esc(d.name) +
            (x.label ? ' <small>' + esc(x.label) + '</small>' : '') +
            '</b><small>' +
            (d.curse ? '<span class="curse">☠ verflucht</span> · ' : '') +
            esc(itemRarity(x, c) || 'eigen') +
            (d.orig ? ' · ✦ Fablecrown' : '') +
            (d.att ? ' · Einstimmung' : '') +
            (invalid ? ' · <span class="badtxt">' + esc(invalid) + '</span>' : '') +
            (d.orig
              ? '</small><p class="item-flavour">' +
                esc(d.flavour) +
                '</p><p class="item-rule">' +
                esc(d.text) +
                '</p><small><em>Automatisierte Boni und Auslöser werden im Charakterbogen berücksichtigt; sonst entscheidet die Spielleitung.</em>'
              : ' · ' + esc(d.text)) +
            (d.armorKind && ch.armor !== d.armorKind
              ? ' <em>Passende Brustplatte im Charakterbogen wählen.</em>'
              : '') +
            (d.wpn && (x.w === '' || x.w == null) ? ' <em>Wähle die Waffe, damit der Bonus wirkt.</em>' : '') +
            '</small></div><div class="chips">' +
            ctl +
            giveBtn('it', x.uid) +
            '<button class="x" data-act="itDel" data-arg="' +
            esc(x.uid) +
            '" aria-label="Entfernen">×</button></div></div>'
          );
        })
        .join('') +
      '</div>'
    : '<p class="empty">Noch keine magischen Gegenstände.</p>';
  /* Lean 27.12. (PO): zuerst der eigene Besitz, die Kataloge klappen auf Wunsch auf (im Heldenbau stehen sie offen) */
  const addBox = (k, title, html) =>
    inBuilder
      ? html
      : '<details class="dmd addgear" data-k="' +
        k +
        '"' +
        (S.dmOpen?.[k] ? ' open' : '') +
        '><summary>' +
        title +
        '</summary>' +
        html +
        '</details>';
  h += addBox(
    'addItem',
    'Magischen Gegenstand hinzufügen',
    '<div class="sheetfilter">' +
      field(
        'Magische Gegenstände im Katalog suchen',
        '<input type="search" id="itemCatalogQ" placeholder="Name oder Seltenheit …" autocomplete="off">'
      ) +
      '<small id="itemCatalogCount" aria-live="polite"></small></div><div class="row">' +
      field(
        'Beschriftung (optional, vor dem Hinzufügen)',
        '<input type="text" id="itemLabel" placeholder="z. B. Langschwert, Feuer, Feenfeuer …">'
      ) +
      field('Gegenstand hinzufügen', itemOpts()) +
      '</div><p class="hint">◈ braucht Einstimmung · ☠ verflucht (Spielwissen: Identifizieren enthüllt Flüche normalerweise nicht) · ✦ Fablecrown-Eigeninhalt oder aus einem aktiven Abenteuer</p>'
  );
  h +=
    '<h2>Münzen <small>Gesamtwert ' +
    (Math.round(COIN.reduce((s, [k, , v]) => s + (+co[k] || 0) * v, 0) * 100) / 100).toString().replace('.', ',') +
    ' GM</small></h2><div class="row coins">' +
    COIN.map(([k, l]) => field(l, num('coins.' + k, co[k] || 0, 'min="0"'))).join('') +
    '</div>' +
    (!inBuilder && giveTargets().length && COIN.some(([k]) => +co[k] >= 1)
      ? '<div class="chips">' +
        COIN.filter(([k]) => +co[k] >= 1)
          .map(
            ([k, l]) =>
              '<button class="btn sm ghost" data-act="giveOpen" data-kind="coin" data-arg="' +
              k +
              '" title="An Mitspieler übergeben">⇄ ' +
              l +
              ' übergeben</button>'
          )
          .join('') +
        '</div>'
      : '');
  h +=
    '<h2>Ausrüstung <small class="' +
    (over ? 'badtxt' : '') +
    '">' +
    String(kg).replace('.', ',') +
    ' / ' +
    String(c.carry).replace('.', ',') +
    ' kg' +
    (over ? ' – überladen' : '') +
    '</small></h2>';
  const inv = ch.inv || [];
  h += inv.length
    ? '<div class="items">' +
      inv
        .map(
          (g, i) =>
            '<div data-owned-gear="' +
            esc(g.n) +
            '" class="itm gear"><input type="text" data-bind="inv.' +
            i +
            '.n" value="' +
            esc(g.n) +
            '" aria-label="Gegenstand"><div class="chips"><div class="stepper sm"><button data-act="invQty" data-arg="' +
            esc(i) +
            '" data-d="-1" aria-label="einen verbrauchen">−</button><b>' +
            (+g.qty || 0) +
            '</b><button data-act="invQty" data-arg="' +
            esc(i) +
            '" data-d="1" aria-label="einen dazu">+</button></div><label class="kg">' +
            num('inv.' + i + '.kg', g.kg || 0, 'step="0.1" min="0" aria-label="Gewicht pro Stück in kg"') +
            '<span>kg</span></label>' +
            giveBtn('inv', i) +
            '<button class="x" data-act="invDel" data-arg="' +
            esc(i) +
            '" aria-label="Entfernen">×</button></div></div>'
        )
        .join('') +
      '</div>'
    : '<p class="empty">Noch keine Ausrüstung eingetragen. Rüstung und Schild werden automatisch mitgewogen.</p>';
  h += addBox(
    'addGearK',
    'Ausrüstung hinzufügen',
    '<div class="sheetfilter">' +
      field(
        'Ausrüstung im Katalog suchen',
        '<input type="search" id="gearCatalogQ" placeholder="Name oder Kategorie …" autocomplete="off">'
      ) +
      '<small id="gearCatalogCount" aria-live="polite"></small></div><div class="row">' +
      field('Ausrüstung hinzufügen', gearOpts()) +
      '<button class="btn ghost" data-act="invNew">Eigener Eintrag</button></div>'
  );
  h += field('Weitere Notizen zum Inventar', area('inventory', ch.inventory, 'Schätze, Briefe, Hinweise …', 3));
  return h;
}

/* Character-owned filters stay scoped to the active hero and view. */
const BUILD_SEARCH = { buildClassQ: 'setCls', buildSpeciesQ: 'setSpecies', buildBgQ: 'setBg' };
function buildFilterHtml(id, label) {
  return (
    '<div class="sheetfilter"><label for="' +
    id +
    '">' +
    esc(label) +
    '</label><input type="search" id="' +
    id +
    '" placeholder="Name oder Merkmal …" autocomplete="off"><small id="' +
    id +
    'Count" aria-live="polite"></small></div>'
  );
}
const SHEET_SEARCH_IDS = [
  'ownedGearQ',
  'itemCatalogQ',
  'gearCatalogQ',
  'itemLabel',
  'sheetSpellQ',
  ...Object.keys(BUILD_SEARCH)
];
let sheetSearchDraft = null;
const sheetSearchReset = () => {
  sheetSearchDraft = null;
};
const sheetSearchNorm = (x) =>
  String(x || '')
    .toLocaleLowerCase('de-CH')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .trim();
function sheetSearchMatcher(q) {
  const words = sheetSearchNorm(q).split(/\s+/);
  return (value) => {
    const s = sheetSearchNorm(value);
    return words.every((w) => s.includes(w));
  };
}
function sheetCatalogFilter(select, q, count) {
  if (!select) return;
  if (!select._fcCatalog && !sheetSearchNorm(q)) {
    if (count) count.textContent = select.options.length - 1 + ' Treffer';
    return;
  }
  if (!select._fcCatalog) select._fcCatalog = [...select.children].map((n) => n.cloneNode(true));
  const old = select.value,
    matches = sheetSearchMatcher(q);
  let n = 0;
  const children = [];
  for (const node of select._fcCatalog) {
    const copy = node.cloneNode(true);
    if (copy.tagName === 'OPTGROUP') {
      for (const o of [...copy.children]) if (!matches(copy.label + ' ' + o.textContent)) o.remove();
      if (copy.children.length) {
        n += copy.children.length;
        children.push(copy);
      }
    } else if (copy.value === '') {
      children.push(copy);
    } else if (matches(copy.textContent)) {
      n++;
      children.push(copy);
    }
  }
  select.replaceChildren(...children);
  if ([...select.options].some((o) => o.value === old)) select.value = old;
  else select.value = '';
  if (count) count.textContent = n + ' Treffer' + (n ? '' : ' – Suchbegriff ändern');
}
function sheetSearchPaint(id) {
  const e = document.getElementById(id);
  if (!e) return;
  const q = e.value;
  if (Object.hasOwn(BUILD_SEARCH, id)) {
    const matches = sheetSearchMatcher(q),
      rows = [...document.querySelectorAll('#view [data-act="' + BUILD_SEARCH[id] + '"]')];
    let n = 0;
    for (const r of rows) {
      r.hidden = !matches(r.textContent);
      if (!r.hidden) n++;
    }
    const c = document.getElementById(id + 'Count');
    if (c) c.textContent = n + ' von ' + rows.length + (n ? '' : ' – keine Treffer');
    /* Lean 27.12.: gesuchte eigene Klasse oder eigenes Volk steckt in der erweiterten Auswahl */
    if (c && !n && !rule('homeview') && id !== 'buildBgQ') {
      const src = id === 'buildClassQ' ? CLASSES : SPECIES;
      const hit = Object.values(src).find((x) => x.home && matches(x.name));
      if (hit)
        c.innerHTML =
          esc(hit.name) +
          ' gehört zur erweiterten Auswahl. <button type="button" class="link" data-act="homeView" data-arg="1">Anzeigen</button>';
    }
    return;
  }
  if (id === 'itemCatalogQ' || id === 'gearCatalogQ') {
    const pre = id === 'itemCatalogQ' ? 'item' : 'gear';
    sheetCatalogFilter(
      document.getElementById(pre === 'item' ? 'addItem' : 'addGear'),
      q,
      document.getElementById(pre + 'CatalogCount')
    );
    return;
  }
  if (id === 'ownedGearQ' || id === 'sheetSpellQ') {
    const owned = id === 'ownedGearQ',
      matches = sheetSearchMatcher(q),
      rows = [...document.querySelectorAll(owned ? '[data-owned-gear]' : '[data-sheet-spell]')];
    let n = 0;
    for (const r of rows) {
      const name = owned
        ? (r.querySelector('input[data-bind$=".n"]')?.value ?? r.dataset.ownedGear)
        : r.dataset.sheetSpell;
      r.hidden = !matches(name);
      if (!r.hidden) n++;
    }
    if (!owned) {
      let head = null,
        visible = false;
      for (const el of document.querySelectorAll('#spellsBlk .splist > *')) {
        if (el.tagName === 'H4') {
          if (head) head.hidden = !visible;
          head = el;
          visible = false;
        } else if (el.matches('[data-sheet-spell]') && !el.hidden) visible = true;
      }
      if (head) head.hidden = !visible;
    }
    const count = document.getElementById(owned ? 'ownedGearCount' : 'sheetSpellCount');
    if (count)
      count.textContent = String(q || '').trim() ? n + ' von ' + rows.length + (n ? '' : ' – keine Treffer') : '';
  }
}
function sheetSearchRestore() {
  const owner = cur()?.id;
  if (!owner || !['sheet', 'build'].includes(S.view)) {
    sheetSearchReset();
    return;
  }
  if (!sheetSearchDraft || sheetSearchDraft.owner !== owner || sheetSearchDraft.view !== S.view)
    sheetSearchDraft = { owner, view: S.view };
  for (const id of SHEET_SEARCH_IDS) {
    const e = document.getElementById(id);
    if (e) {
      e.value = sheetSearchDraft[id] || '';
      sheetSearchPaint(id);
    }
  }
}
document.addEventListener('input', (ev) => {
  const id = ev.target.id;
  if (
    !SHEET_SEARCH_IDS.includes(id) ||
    !sheetSearchDraft ||
    sheetSearchDraft.owner !== cur()?.id ||
    !ev.target.isConnected
  )
    return;
  sheetSearchDraft[id] = ev.target.value;
  sheetSearchPaint(id);
});
/* Print the full sheet, not only the currently selected tab. */
let sheetPrintRestore = null;
window.addEventListener('beforeprint', () => {
  if (S.view !== 'sheet' || !cur() || sheetPrintRestore) return;
  sheetPrintRestore = { mg: S.mg, draft: sheetSearchDraft };
  sheetSearchDraft = null;
  S.mg = 'alle';
  render();
});
window.addEventListener('afterprint', () => {
  if (!sheetPrintRestore) return;
  const prev = sheetPrintRestore;
  sheetPrintRestore = null;
  S.mg = prev.mg;
  sheetSearchDraft = prev.draft;
  if (S.view === 'sheet') render();
});

/* ---------- Begleiter & Reittiere ---------- */
function spellAtkFor(c) {
  const x = c.spell && c.spell.byId && (c.spell.byId['find-steed'] || c.spell.byId['find-familiar']);
  return x ? x.atk : c.spell && c.spell.has ? c.spell.atk : c.pb + Math.max(c.mod.cha, c.mod.wis, c.mod.int);
}
const STEED_KIND = {
  celestial: [
    'Himmlisch',
    'gleissend',
    'Heilende Berührung (1× pro langer Rast): Eine Kreatur in 1,5 m erhält 2W8 + Grad TP zurück.'
  ],
  fey: [
    'Feenhaft',
    'psychisch',
    'Feenschritt (1× pro langer Rast): Das Ross teleportiert sich mit Reiter bis zu 18 m.'
  ],
  fiend: [
    'Unhold',
    'nekrotisch',
    'Unheilvoller Blick (1× pro langer Rast): Eine Kreatur in 18 m macht einen WEI-Rettungswurf oder ist bis zum Ende deines nächsten Zuges verängstigt.'
  ]
};
const COMPANIONS = {
  steed: {
    name: 'Jenseitiges Ross',
    from: 'Ross finden',
    stat: (c, x) => {
      const g = Math.max(2, Math.min(9, Math.floor(Number(x.lvl) || 2)));
      const k = ownKey(STEED_KIND, x.kind) ? STEED_KIND[x.kind] : STEED_KIND.celestial;
      return {
        size: 'gross, ' + k[0],
        ac: 10 + g,
        hpMax: 5 + 10 * g,
        speed: '18 m' + (g >= 4 ? ', Fliegen 18 m' : ''),
        ab: { str: 18, dex: 12, con: 14, int: 6, wis: 12, cha: 8 },
        atks: [['Jenseitiger Schlag', spellAtkFor(c), '1W8+' + g, k[1]]],
        traits: [
          ['Lebensband', 'Erhältst du durch einen Zauber Grad 1+ TP zurück, erhält das Ross genauso viele zurück.'],
          ['Telepathie', 'Ihr versteht euch telepathisch auf 1,5 km.'],
          [k[0], k[2]]
        ]
      };
    }
  },
  'f-owl': {
    name: 'Eule',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 11,
      hpMax: 1,
      speed: '1,5 m, Fliegen 18 m',
      ab: { str: 3, dex: 13, con: 8, int: 2, wis: 12, cha: 7 },
      atks: [['Krallen', 3, '1', 'Hieb']],
      traits: [
        ['Vorbeifliegen', 'Löst keine Gelegenheitsangriffe aus, wenn es aus der Reichweite fliegt.'],
        ['Scharfe Sinne', 'Dunkelsicht 36 m, Vorteil auf Wahrnehmung über Gehör und Sicht.']
      ]
    })
  },
  'f-cat': {
    name: 'Katze',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 12,
      hpMax: 2,
      speed: '12 m, Klettern 12 m',
      ab: { str: 3, dex: 15, con: 10, int: 3, wis: 12, cha: 7 },
      atks: [['Kratzen', 4, '1', 'Hieb']],
      traits: [
        ['Sprung', 'Springt aus dem Stand bis zu 3 m weit.'],
        ['Scharfer Geruchssinn', 'Vorteil auf Wahrnehmung über Geruch.']
      ]
    })
  },
  'f-raven': {
    name: 'Rabe',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 12,
      hpMax: 2,
      speed: '3 m, Fliegen 15 m',
      ab: { str: 2, dex: 14, con: 8, int: 2, wis: 12, cha: 6 },
      atks: [['Schnabel', 4, '1', 'Stich']],
      traits: [['Nachahmen', 'Ahmt Stimmen und Geräusche nach (Motiv erkennen gegen SG 10 durchschaut es).']]
    })
  },
  'f-rat': {
    name: 'Ratte',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 10,
      hpMax: 1,
      speed: '6 m, Klettern 6 m',
      ab: { str: 2, dex: 11, con: 9, int: 2, wis: 10, cha: 4 },
      atks: [['Biss', 2, '1', 'Stich']],
      traits: [['Dunkelsicht', '9 m. Vorteil auf Wahrnehmung über Geruch.']]
    })
  },
  'f-bat': {
    name: 'Fledermaus',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 12,
      hpMax: 1,
      speed: '1,5 m, Fliegen 9 m',
      ab: { str: 2, dex: 15, con: 8, int: 2, wis: 12, cha: 4 },
      atks: [['Biss', 4, '1', 'Stich']],
      traits: [['Blindsicht', '18 m, solange sie hören kann.']]
    })
  },
  'f-spider': {
    name: 'Spinne',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 12,
      hpMax: 1,
      speed: '6 m, Klettern 6 m',
      ab: { str: 2, dex: 14, con: 8, int: 1, wis: 10, cha: 2 },
      atks: [['Biss', 4, '1+1W4', 'Stich + Gift']],
      traits: [
        ['Spinnenklettern', 'Klettert an Wänden und Decken.'],
        ['Netzsinn', 'Kennt die Position jeder Kreatur, die ihr Netz berührt.']
      ]
    })
  },
  'f-hawk': {
    name: 'Falke',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 13,
      hpMax: 1,
      speed: '3 m, Fliegen 18 m',
      ab: { str: 5, dex: 16, con: 8, int: 2, wis: 14, cha: 6 },
      atks: [['Krallen', 5, '1', 'Hieb']],
      traits: [['Scharfe Sicht', 'Vorteil auf Wahrnehmung über Sicht.']]
    })
  },
  'f-frog': {
    name: 'Frosch',
    from: 'Vertrauter',
    stat: () => ({
      size: 'winzig',
      ac: 11,
      hpMax: 1,
      speed: '6 m, Schwimmen 6 m',
      ab: { str: 1, dex: 13, con: 8, int: 1, wis: 8, cha: 3 },
      atks: [],
      traits: [
        ['Amphibisch', 'Atmet Luft und Wasser.'],
        ['Sprung', 'Springt 3 m weit, 1,5 m hoch.']
      ]
    })
  },
  'f-imp': {
    name: 'Imp',
    from: 'Paktvertrauter',
    stat: () => ({
      size: 'winzig, Unhold',
      ac: 13,
      hpMax: 21,
      speed: '6 m, Fliegen 12 m',
      ab: { str: 6, dex: 17, con: 13, int: 11, wis: 12, cha: 14 },
      atks: [['Stachel', 5, '1W6+3+2W6', 'Stich + Gift']],
      traits: [
        ['Gestaltwandel', 'Ratte, Rabe oder Spinne.'],
        ['Unsichtbarkeit', 'Magieaktion: unsichtbar, bis es angreift.'],
        ['Teufelssicht', 'Magische Dunkelheit behindert seine Dunkelsicht nicht.']
      ]
    })
  },
  'm-horse': {
    name: 'Reitpferd',
    from: 'Reittier',
    stat: () => ({
      size: 'gross',
      ac: 11,
      hpMax: 13,
      speed: '18 m',
      ab: { str: 16, dex: 13, con: 12, int: 2, wis: 11, cha: 7 },
      atks: [['Hufe', 5, '1W8+3', 'Wucht']],
      traits: []
    })
  },
  'm-warhorse': {
    name: 'Schlachtross',
    from: 'Reittier',
    stat: () => ({
      size: 'gross',
      ac: 11,
      hpMax: 19,
      speed: '18 m',
      ab: { str: 18, dex: 12, con: 13, int: 2, wis: 12, cha: 7 },
      atks: [['Hufe', 6, '2W4+4', 'Wucht']],
      traits: [
        [
          'Niedertrampeln',
          'Bewegt es sich mindestens 6 m gerade auf ein Ziel zu und trifft, macht das Ziel einen STÄ-Rettungswurf (SG 14) oder liegt.'
        ]
      ]
    })
  },
  'm-pony': {
    name: 'Pony',
    from: 'Reittier',
    stat: () => ({
      size: 'mittelgross',
      ac: 10,
      hpMax: 11,
      speed: '12 m',
      ab: { str: 15, dex: 10, con: 13, int: 2, wis: 11, cha: 6 },
      atks: [['Hufe', 4, '1W4+2', 'Wucht']],
      traits: []
    })
  },
  'm-mule': {
    name: 'Maultier',
    from: 'Reittier',
    stat: () => ({
      size: 'mittelgross',
      ac: 10,
      hpMax: 11,
      speed: '12 m',
      ab: { str: 14, dex: 10, con: 13, int: 2, wis: 10, cha: 5 },
      atks: [['Hufe', 4, '1W4+2', 'Wucht']],
      traits: [
        ['Lasttier', 'Gilt beim Tragen als gross.'],
        ['Trittsicher', 'Vorteil gegen Umwerfen.']
      ]
    })
  },
  'm-mastiff': {
    name: 'Mastiff',
    from: 'Tier',
    stat: () => ({
      size: 'mittelgross',
      ac: 12,
      hpMax: 5,
      speed: '12 m',
      ab: { str: 13, dex: 14, con: 12, int: 3, wis: 12, cha: 7 },
      atks: [['Biss', 3, '1W6+1', 'Stich']],
      traits: [['Umwerfen', 'Trifft der Biss ein höchstens grosses Ziel, liegt es.']]
    })
  },
  'w-wolf': {
    name: 'Wildgefährte: Wolf',
    from: '✦ Wildbund-Hüter',
    stat: (c) =>
      wildStat(
        c,
        'mittelgross, Tier',
        '12 m',
        { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
        'Biss',
        'Stich',
        [['Rudeltaktik', 'Vorteil auf Angriffe, wenn ein Verbündeter in 1,5 m vom Ziel steht.']]
      )
  },
  'w-hawk': {
    name: 'Wildgefährte: Falke',
    from: '✦ Wildbund-Hüter',
    stat: (c) =>
      wildStat(
        c,
        'klein, Tier',
        '3 m, Fliegen 18 m',
        { str: 6, dex: 17, con: 10, int: 3, wis: 14, cha: 6 },
        'Krallen',
        'Hieb',
        [['Vorbeifliegen', 'Löst keine Gelegenheitsangriffe aus, wenn es aus der Reichweite fliegt.']]
      )
  },
  'w-bear': {
    name: 'Wildgefährte: Bär',
    from: '✦ Wildbund-Hüter',
    stat: (c) =>
      wildStat(
        c,
        'gross, Tier',
        '12 m, Klettern 9 m',
        { str: 17, dex: 10, con: 15, int: 3, wis: 12, cha: 6 },
        'Pranke',
        'Hieb',
        [['Bärenkraft', 'Vorteil auf Stärkewürfe und STÄ-Rettungswürfe.']]
      )
  },
  custom: {
    name: 'Eigener Begleiter',
    from: 'eigen',
    stat: (c, x) => ({
      size: x.size || '',
      ac: +x.ac || 10,
      hpMax: +x.hpMax || 10,
      speed: x.speed || '9 m',
      ab: null,
      atks: x.atkN ? [[x.atkN, +x.atkB || 0, x.atkD || '1W6', x.atkT || '']] : [],
      traits: x.notes ? [['Notizen', x.notes]] : []
    })
  }
};
function wildStat(c, size, speed, ab, an, at, tr) {
  const L = Math.max(3, c.lv('ran'));
  return {
    size,
    ac: 12 + c.pb,
    hpMax: 8 + 4 * L,
    speed,
    ab,
    atks: [[an, spellAtkFor(c), '1W6+' + c.pb, at]],
    traits: tr.concat([
      [
        'Wildbund',
        'Handelt in deinem Zug; ohne Befehl weicht es aus. Ab Stufe 7 addiert es deinen ÜB auf Rettungswürfe.'
      ]
    ])
  };
}
/* PO 12.12. (SRD 5.2.1 «Find Steed»: «it shares your Initiative count»; Wildgefährte laut eigenem Text «handelt in deinem
   Zug»): diese Begleiter würfeln keine eigene Initiative, sondern kommen direkt nach dem Besitzer dran (Feld `after`).
   Vertraute (eigene Initiative laut SRD) und übrige Tiere würfeln weiter selbst. */
const compShares = (t) => t === 'steed' || /^w-/.test(String(t || ''));
function compStat(c, x) {
  const T = ownKey(COMPANIONS, x.t) ? COMPANIONS[x.t] : COMPANIONS.custom;
  const s = Object.assign({ name: x.name || T.name, type: T.name, from: T.from }, T.stat(c, x));
  if (!Number.isFinite(s.hpMax) || s.hpMax <= 0) s.hpMax = 10;
  if (!Number.isFinite(s.ac) || s.ac < 0) s.ac = 10;
  s.hpMax = Math.max(1, Math.floor(s.hpMax));
  return s;
}
/* UI-Referenz, nicht Teil des Speicherformats: nach Löschen/Sortieren/Heldenwechsel keine fremden Begleiter verändern. */
const COMP_UI_REFS = new WeakMap();
let compUISeq = 0;
function compUIRef(x) {
  if (!COMP_UI_REFS.has(x)) COMP_UI_REFS.set(x, String(++compUISeq));
  return COMP_UI_REFS.get(x);
}
function compUIAttrs(ch, x) {
  return ' data-comp-owner="' + esc(ch.id) + '" data-comp-ref="' + compUIRef(x) + '"';
}
function compTarget(t, a, ch) {
  const i = Number(a);
  if (!ch || cur() !== ch || S.chars[ch.id] !== ch || a === '' || !Number.isInteger(i) || i < 0) return null;
  const x = ch.comps?.[i];
  if (!x || typeof x !== 'object') return null;
  if (t?.dataset?.compOwner !== undefined && (t.dataset.compOwner !== ch.id || t.dataset.compRef !== compUIRef(x)))
    return null;
  return x;
}
function compLinked(ch, x) {
  return !!(
    x.compId &&
    S.combat?.active &&
    (S.combat.npcs || []).some((n) => n.compId === x.compId && n.compHero === ch.id && n.compOwner === (UID || ''))
  );
}
function compIdentity(ch, x) {
  if (
    typeof x.compId === 'string' &&
    /^[A-Za-z0-9_-]{1,40}$/.test(x.compId) &&
    !(ch.comps || []).some((y) => y !== x && y.compId === x.compId)
  )
    return x.compId;
  let id;
  do {
    id = 'c' + Date.now().toString(36) + '_' + (++compUISeq).toString(36) + '_' + uidX();
  } while ((ch.comps || []).some((y) => y.compId === id));
  x.compId = id;
  return id;
}
function compHpValue(x, s) {
  const n = Number(x.hp);
  return x.hp == null || !Number.isFinite(n) ? s.hpMax : Math.max(0, Math.min(s.hpMax, Math.floor(n)));
}
function compBlock(c) {
  const ch = c.char;
  const list = ch.comps || [];
  let h = '<section class="blk" id="compBlk" data-grp="begleiter"><h2>Begleiter und Reittiere</h2>';
  h += list.length
    ? list
        .map((x, i) => {
          const s = compStat(c, x);
          x.hp = compHpValue(x, s);
          const attrs = compUIAttrs(ch, x);
          const pct = Math.max(0, Math.min(100, (x.hp / s.hpMax) * 100));
          const pic = typeof compPic === 'function' ? compPic(x.t) : '';
          let b =
            '<div class="comp' +
            (x.hp <= 0 ? ' down' : '') +
            '"><div class="chd' +
            (pic ? ' wp' : '') +
            '">' +
            pic +
            '<div><b>' +
            esc(s.name) +
            '</b><small>' +
            esc(s.type) +
            ' · ' +
            esc(s.from) +
            (s.size ? ' · ' + esc(s.size) : '') +
            '</small></div><button class="x" data-act="compDel" data-arg="' +
            esc(i) +
            '"' +
            attrs +
            ' aria-label="Begleiter entfernen">×</button></div>';
          b +=
            '<div class="cvit"><span><small>RK</small><b>' +
            s.ac +
            '</b></span><span class="chp"><small>TP</small><b>' +
            x.hp +
            ' / ' +
            s.hpMax +
            '</b><i class="hpbar"><i style="width:' +
            pct +
            '%"></i></i></span><span><small>Bewegung</small><b>' +
            esc(s.speed) +
            '</b></span></div>';
          b +=
            '<div class="hpctl"><input type="number" id="cHp' +
            i +
            '" min="1" step="1" inputmode="numeric" placeholder="TP" aria-label="Trefferpunkte"><button class="btn sm dmg" data-act="compHp" data-arg="' +
            esc(i) +
            '"' +
            attrs +
            ' data-d="dmg">Schaden</button><button class="btn sm heal" data-act="compHp" data-arg="' +
            esc(i) +
            '"' +
            attrs +
            ' data-d="heal">Heilen</button>' +
            (S.camp && S.combat && S.combat.active
              ? '<button class="btn sm ghost" data-act="compInit" data-arg="' +
                esc(i) +
                '"' +
                attrs +
                ' data-comp-room="' +
                esc(S.camp) +
                '" data-comp-combat="' +
                esc(S.combat.id || '') +
                '"' +
                (x.hp <= 0 || compLinked(ch, x) ? ' disabled' : '') +
                '>' +
                (compLinked(ch, x) ? 'In Initiative' : 'In die Initiative') +
                '</button>'
              : '') +
            '</div>';
          if (compLinked(ch, x)) b += '<p class="hint">In der Initiative. TP und RK weiterhin hier verwalten.</p>';
          else if (S.camp && S.combat && S.combat.active && compShares(x.t))
            b += '<p class="hint">Teilt deine Initiative: kommt im Kampf direkt nach dir dran.</p>';
          if (s.ab)
            b +=
              '<div class="cab">' +
              AB.map(
                (a) =>
                  '<button data-act="xroll" data-mod="' +
                  mod(s.ab[a]) +
                  '" data-label="' +
                  esc(s.name) +
                  ': ' +
                  AB_DE[a] +
                  '"><small>' +
                  AB_K[a] +
                  '</small>' +
                  s.ab[a] +
                  ' (' +
                  sgn(mod(s.ab[a])) +
                  ')</button>'
              ).join('') +
              '</div>';
          if (s.atks.length)
            b +=
              '<div class="atks">' +
              s.atks
                .map(
                  ([n, bo, d, ty]) =>
                    '<div class="atk"><div class="an"><b>' +
                    esc(n) +
                    '</b><small>' +
                    esc(ty) +
                    '</small></div><button class="rb" data-act="xroll" data-atk="1" data-mod="' +
                    esc(bo) +
                    '" data-label="' +
                    esc(s.name) +
                    ': ' +
                    esc(n) +
                    '">' +
                    sgn(bo) +
                    '</button><button class="rb dmgb" data-act="dmg" data-expr="' +
                    esc(d) +
                    '" data-label="' +
                    esc(s.name) +
                    ': ' +
                    esc(n) +
                    ' Schaden">' +
                    esc(d) +
                    '</button></div>'
                )
                .join('') +
              '</div>';
          if (s.traits.length)
            b +=
              '<div class="feats">' +
              s.traits
                .map(([n, t]) => '<details><summary><b>' + esc(n) + '</b></summary><p>' + esc(t) + '</p></details>')
                .join('') +
              '</div>';
          if (x.t === 'steed')
            b +=
              '<div class="row">' +
              field(
                'Art',
                sel(
                  'comps.' + i + '.kind',
                  x.kind || 'celestial',
                  Object.entries(STEED_KIND).map(([k, v]) => [k, v[0]])
                )
              ) +
              field(
                'Zaubergrad',
                sel(
                  'comps.' + i + '.lvl',
                  x.lvl || 2,
                  [2, 3, 4, 5, 6, 7, 8, 9].map((g) => [g, 'Grad ' + g])
                )
              ) +
              field('Name', txt('comps.' + i + '.name', x.name || '', 'z. B. Sturmfeder')) +
              '</div>';
          else if (x.t === 'custom')
            b +=
              '<details class="cedit"><summary>Werte bearbeiten</summary><div class="row">' +
              field('Name', txt('comps.' + i + '.name', x.name || '')) +
              field('Grösse/Art', txt('comps.' + i + '.size', x.size || '', 'z. B. gross, Konstrukt')) +
              field('RK', num('comps.' + i + '.ac', x.ac || 10)) +
              field('TP-Maximum', num('comps.' + i + '.hpMax', x.hpMax || 10)) +
              field('Bewegung', txt('comps.' + i + '.speed', x.speed || '9 m')) +
              '</div><div class="row">' +
              field('Angriff', txt('comps.' + i + '.atkN', x.atkN || '', 'z. B. Ätherstoss')) +
              field('Bonus', num('comps.' + i + '.atkB', x.atkB || 0)) +
              field('Schaden', txt('comps.' + i + '.atkD', x.atkD || '', '1W8+3')) +
              field('Schadensart', txt('comps.' + i + '.atkT', x.atkT || '', 'Blitz')) +
              '</div>' +
              field('Merkmale', area('comps.' + i + '.notes', x.notes || '', 'Besondere Fähigkeiten …', 3)) +
              '</details>';
          else b += '<div class="row">' + field('Name', txt('comps.' + i + '.name', x.name || '', s.type)) + '</div>';
          return b + '</div>';
        })
        .join('')
    : '<p class="empty">Kein Begleiter. Füge dein Reittier, einen Vertrauten oder eine eigene Kreatur (z. B. eine Äthermaschine) hinzu.</p>';
  h +=
    '<div class="row">' +
    field(
      'Begleiter hinzufügen',
      '<select id="addComp"><option value="">— wählen —</option>' +
        Object.entries(COMPANIONS)
          .map(([k, T]) => '<option value="' + k + '">' + esc(T.name) + ' (' + esc(T.from) + ')</option>')
          .join('') +
        '</select>'
    ) +
    '</div>';
  return h + '</section>';
}
function rawD20(mod, label, isAtk, opt) {
  let r1 = 1 + Math.floor(rnd() * 20),
    r2 = 1 + Math.floor(rnd() * 20);
  const m = S.mode;
  /* Eigene Würfel; die Claude-Brücke würfelt selbst */
  const ev = opt && opt.app ? null : typeof echtTake === 'function' ? echtTake(20) : null;
  if (ev) {
    r1 = ev[0];
    if (ev.length > 1) r2 = ev[1];
  }
  const use = m === 'adv' ? Math.max(r1, r2) : m === 'dis' ? Math.min(r1, r2) : r1;
  pushLog({
    label,
    total: use + mod,
    detail:
      (m === 'normal' ? 'W20 ' + use : (m === 'adv' ? 'Vorteil ' : 'Nachteil ') + r1 + '/' + r2) +
      ' ' +
      sgn(mod) +
      (ev ? ' · echter Würfel' + (m !== 'normal' && ev.length < 2 ? ', zweiter W20 von der App' : '') : ''),
    crit: isAtk && use === 20,
    fumble: use === 1,
    sides: 20,
    nat: use,
    pair: m !== 'normal' ? [r1, r2] : null,
    keep: use === r1 ? 0 : 1,
    adv: m === 'adv'
  });
  return use + mod;
}

/* ---------- Bestiarium (SRD 5.2.1, Werte gerundet; eigene deutsche Fassung) ----------
   [Name, HG, RK, TP, TP-Würfel, Bewegung, Initiative, Angriffe [Name, Bonus, Schaden, Art], Merkmale] */
const BESTIARY = {
  bandit: [
    'Bandit',
    '1/8',
    12,
    11,
    '2W8+2',
    '9 m',
    1,
    [
      ['Krummsäbel', 3, '1W6+1', 'Hieb'],
      ['Leichte Armbrust', 3, '1W8+1', 'Stich']
    ],
    ''
  ],
  'bandit-captain': [
    'Banditenhauptmann',
    '2',
    15,
    52,
    '8W8+16',
    '9 m',
    3,
    [
      ['Krummsäbel', 5, '1W6+3', 'Hieb'],
      ['Pistole', 5, '1W10+3', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe (Krummsäbel oder Pistole). Parade (Reaktion): +2 RK gegen einen Nahkampfangriff.'
  ],
  cultist: [
    'Kultist',
    '1/8',
    12,
    9,
    '2W8',
    '9 m',
    1,
    [['Ritualsichel', 3, '1W4+1', 'Hieb']],
    'Vorteil auf Rettungswürfe gegen bezaubert und verängstigt.'
  ],
  'cult-fanatic': [
    'Kultfanatiker',
    '2',
    13,
    44,
    '8W8+8',
    '9 m',
    2,
    [['Paktklinge', 4, '1W8+2+2W6', 'Hieb + nekrotisch']],
    'Zauber (SG 12): Befehl, Person festhalten, Spirituelle Waffe, Heilige Flamme.'
  ],
  guard: ['Wache', '1/8', 16, 11, '2W8+2', '9 m', 1, [['Speer', 3, '1W6+1', 'Stich']], ''],
  thug: [
    'Schläger',
    '1/2',
    12,
    32,
    '5W8+10',
    '9 m',
    1,
    [
      ['Streitkolben', 4, '1W6+2', 'Wucht'],
      ['Schwere Armbrust', 3, '1W10+1', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe. Rudeltaktik.'
  ],
  veteran: [
    'Krieger-Veteran',
    '3',
    17,
    65,
    '10W8+20',
    '9 m',
    1,
    [
      ['Zweihandschwert', 5, '2W6+3', 'Hieb'],
      ['Schwere Armbrust', 3, '2W10+1', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe (Zweihandschwert oder Schwere Armbrust). Parade (Reaktion): +2 RK gegen einen Nahkampfangriff.'
  ],
  knight: [
    'Ritter',
    '3',
    18,
    52,
    '8W8+16',
    '9 m',
    0,
    [['Grossschwert', 5, '2W6+3', 'Hieb']],
    'Mehrfachangriff: zwei Angriffe. Mutig: Vorteil auf Rettungswürfe gegen den Zustand verängstigt.'
  ],
  priest: [
    'Priester',
    '2',
    13,
    38,
    '7W8+7',
    '9 m',
    0,
    [
      ['Streitkolben', 5, '1W6+3+2W4', 'Wucht + gleissend'],
      ['Strahlende Flamme', 5, '2W10', 'gleissend']
    ],
    'Mehrfachangriff: zwei Angriffe (Streitkolben oder Strahlende Flamme). Zauber (SG 13): Heilige Flamme, Spirituelle Wächter, Heilendes Wort.'
  ],
  mage: [
    'Magier',
    '6',
    15,
    81,
    '18W8',
    '9 m',
    2,
    [['Arkaner Stoss', 6, '3W8+3', 'Energie']],
    'Mehrfachangriff: drei Arkane Stösse. Zauber (SG 14): Feuerball, Kältekegel, Schild, Nebelschritt.'
  ],
  assassin: [
    'Assassine',
    '8',
    16,
    97,
    '15W8+30',
    '9 m',
    4,
    [
      ['Kurzschwert', 7, '1W6+4+6W6', 'Stich + Gift'],
      ['Leichte Armbrust', 7, '1W8+4+6W6', 'Stich + Gift']
    ],
    'Mehrfachangriff: drei Angriffe. Hinterhältig, Ausweichen.'
  ],
  goblin: [
    'Goblin-Krieger',
    '1/4',
    15,
    10,
    '3W6',
    '9 m',
    2,
    [
      ['Krummsäbel', 4, '1W6+2', 'Hieb'],
      ['Kurzbogen', 4, '1W6+2', 'Stich']
    ],
    'Flinke Flucht: Rückzug oder Verstecken als Bonusaktion.'
  ],
  'goblin-boss': [
    'Goblin-Boss',
    '1',
    17,
    21,
    '6W6',
    '9 m',
    2,
    [
      ['Krummsäbel', 4, '1W6+2', 'Hieb'],
      ['Kurzbogen', 4, '1W6+2', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe. Flinke Flucht.'
  ],
  hobgoblin: [
    'Hobgoblin-Krieger',
    '1/2',
    18,
    11,
    '2W8+2',
    '9 m',
    1,
    [
      ['Langschwert', 3, '2W10+1', 'Hieb'],
      ['Langbogen', 3, '1W8+1+3W4', 'Stich + Gift']
    ],
    'Rudeltaktik: Vorteil, wenn ein Verbündeter neben dem Ziel steht.'
  ],
  kobold: [
    'Kobold-Krieger',
    '1/8',
    14,
    7,
    '3W6-3',
    '9 m',
    2,
    [['Dolch', 4, '1W4+2', 'Stich']],
    'Rudeltaktik. Empfindlich gegen Sonnenlicht.'
  ],
  gnoll: [
    'Gnoll-Krieger',
    '1/2',
    15,
    27,
    '6W8',
    '9 m',
    1,
    [
      ['Zerfetzen', 4, '1W6+2', 'Stich'],
      ['Knochenbogen', 3, '1W10+1', 'Stich']
    ],
    'Toben: Bringt er eine Kreatur auf 0 TP, bewegt er sich bis zur Hälfte seiner Bewegungsrate und greift als Bonusaktion an.'
  ],
  skeleton: [
    'Skelett',
    '1/4',
    14,
    13,
    '2W8+4',
    '9 m',
    3,
    [
      ['Kurzschwert', 5, '1W6+3', 'Stich'],
      ['Kurzbogen', 5, '1W6+3', 'Stich']
    ],
    'Verwundbar gegen Wucht, immun gegen Gift und Erschöpfung.'
  ],
  zombie: [
    'Zombie',
    '1/4',
    8,
    15,
    '2W8+6',
    '6 m',
    -2,
    [['Schlag', 3, '1W8+1', 'Wucht']],
    'Untote Zähigkeit: Fällt auf 0 TP, KON-Rettungswurf (SG 5 + Schaden), bei Erfolg 1 TP (nicht bei gleissendem Schaden oder Krit).'
  ],
  ghoul: [
    'Ghul',
    '1',
    12,
    22,
    '5W8',
    '9 m',
    2,
    [
      ['Biss', 4, '1W6+2+1W6', 'Stich + nekrotisch'],
      ['Klaue', 4, '1W4+2', 'Hieb']
    ],
    'Mehrfachangriff: zwei Bisse. Klaue: KON SG 10 oder gelähmt (bis zum Ende seines nächsten Zuges, nicht Elfen und Untote).'
  ],
  shadow: [
    'Schatten',
    '1/2',
    12,
    27,
    '5W8+5',
    '12 m',
    2,
    [['Entziehender Hieb', 4, '1W6+2', 'nekrotisch']],
    'Getroffene verlieren 1W4 Stärke; bei Stärke 0 tot. Schwach im Sonnenlicht.'
  ],
  wight: [
    'Grabunhold',
    '3',
    14,
    82,
    '11W8+33',
    '9 m',
    2,
    [
      ['Nekrotisches Schwert', 4, '1W8+2+1W8', 'Hieb + nekrotisch'],
      ['Nekrotischer Bogen', 4, '1W8+2+1W8', 'Stich + nekrotisch']
    ],
    'Mehrfachangriff: zwei Angriffe; einer kann durch Lebensentzug ersetzt werden (KON SG 13, 1W8+2 nekrotisch, TP-Maximum sinkt). Empfindlich gegen Sonnenlicht.'
  ],
  ghost: [
    'Geist',
    '4',
    11,
    45,
    '10W8',
    '1,5 m, Fliegen 12 m',
    1,
    [['Welkende Berührung', 5, '3W10+3', 'nekrotisch']],
    'Mehrfachangriff: zwei Welkende Berührungen. Körperlos. Entsetzlicher Anblick (WEI SG 13, 2W6+3 psychisch, verängstigt). Besessenheit (CHA SG 13).'
  ],
  mummy: [
    'Mumie',
    '3',
    11,
    58,
    '9W8+18',
    '6 m',
    -1,
    [['Fäulnisfaust', 5, '1W10+3+3W6', 'Wucht + nekrotisch']],
    'Mehrfachangriff: zwei Fäulnisfäuste und Furchteinflössender Blick. Fäulnisfaust: verflucht, keine Heilung, TP-Maximum sinkt alle 24 h. Furchteinflössender Blick: WEI SG 11 oder verängstigt.'
  ],
  'vampire-spawn': [
    'Vampirbrut',
    '5',
    16,
    90,
    '12W8+36',
    '9 m',
    3,
    [['Klaue', 6, '2W4+3', 'Hieb']],
    'Mehrfachangriff: zwei Klauen und ein Biss (KON SG 14 gegen Gepackte, 1W4+3 Stich + 3W6 nekrotisch). Klaue packt (Entkommen SG 13). Spinnenklettern, Vampirschwächen.'
  ],
  wolf: [
    'Wolf',
    '1/4',
    12,
    11,
    '2W8+2',
    '12 m',
    2,
    [['Biss', 4, '1W6+2', 'Stich']],
    'Rudeltaktik. Treffer wirft höchstens mittelgrosse Ziele um.'
  ],
  'dire-wolf': [
    'Schreckenswolf',
    '1',
    14,
    22,
    '3W10+6',
    '15 m',
    2,
    [['Biss', 5, '1W10+3', 'Stich']],
    'Rudeltaktik. Treffer wirft höchstens grosse Ziele um.'
  ],
  'giant-rat': [
    'Riesenratte',
    '1/8',
    13,
    7,
    '2W6',
    '9 m',
    3,
    [['Biss', 5, '1W4+3', 'Stich']],
    'Rudeltaktik, Dunkelsicht.'
  ],
  boar: [
    'Wildschwein',
    '1/4',
    11,
    13,
    '2W8+4',
    '12 m',
    0,
    [['Hauer', 3, '1W6+1', 'Stich']],
    'Sturmangriff: +1W6 nach 6 m Anlauf, Ziel liegt (STÄ SG 11).'
  ],
  'brown-bear': [
    'Braunbär',
    '1',
    11,
    22,
    '3W10+6',
    '12 m',
    1,
    [
      ['Biss', 5, '1W8+3', 'Stich'],
      ['Klaue', 5, '1W4+3', 'Hieb']
    ],
    'Mehrfachangriff: Biss und Klaue.'
  ],
  'giant-spider': [
    'Riesenspinne',
    '1',
    14,
    26,
    '4W10+4',
    '9 m, Klettern 9 m',
    3,
    [['Biss', 5, '1W8+3+2W6', 'Stich + Gift']],
    'Netz (Aufladung 5–6): GES SG 13 oder festgesetzt. Spinnenklettern.'
  ],
  owlbear: [
    'Eulenbär',
    '3',
    13,
    59,
    '7W10+21',
    '12 m',
    1,
    [['Zerfleischen', 7, '2W8+5', 'Hieb']],
    'Mehrfachangriff: zwei Zerfleischen.'
  ],
  ogre: [
    'Oger',
    '2',
    11,
    68,
    '8W10+24',
    '12 m',
    -1,
    [
      ['Zweihandknüppel', 6, '2W8+4', 'Wucht'],
      ['Wurfspeer', 6, '2W6+4', 'Stich']
    ],
    ''
  ],
  minotaur: [
    'Minotaurus',
    '3',
    14,
    85,
    '10W10+30',
    '12 m',
    0,
    [
      ['Abyssische Glefe', 6, '1W12+4+3W6', 'Hieb + nekrotisch'],
      ['Aufspiessen', 6, '4W6+4', 'Stich']
    ],
    'Aufspiessen nach 3 m Anlauf: +3W6 Stich und liegend.'
  ],
  gargoyle: [
    'Gargyl',
    '2',
    15,
    67,
    '9W8+27',
    '9 m, Fliegen 18 m',
    0,
    [['Klaue', 4, '2W4+2', 'Hieb']],
    'Mehrfachangriff: zwei Klauen. Vorbeifliegen.'
  ],
  werewolf: [
    'Werwolf',
    '3',
    15,
    71,
    '11W8+22',
    '9 m',
    2,
    [
      ['Biss', 5, '2W8+3', 'Stich'],
      ['Kratzen', 5, '2W6+3', 'Hieb'],
      ['Langbogen', 4, '2W8+2', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe (Kratzen oder Langbogen), einer davon als Biss. Biss: KON SG 12 oder Fluch der Lykanthropie. Rudeltaktik.'
  ],
  troll: [
    'Troll',
    '5',
    15,
    94,
    '9W10+45',
    '9 m',
    1,
    [['Zerreissen', 7, '2W6+4', 'Hieb']],
    'Mehrfachangriff: drei Angriffe. Regeneration 15 (ausser Feuer oder Säure).'
  ],
  'hill-giant': [
    'Hügelriese',
    '5',
    13,
    105,
    '10W12+40',
    '12 m',
    -1,
    [
      ['Baumkeule', 8, '3W8+5', 'Wucht'],
      ['Müllwurf', 8, '2W10+5', 'Wucht']
    ],
    'Mehrfachangriff: zwei Angriffe (Baumkeule oder Müllwurf).'
  ],
  basilisk: [
    'Basilisk',
    '3',
    15,
    52,
    '8W8+16',
    '6 m',
    -1,
    [['Biss', 5, '2W6+3+2W6', 'Stich + Gift']],
    'Versteinernder Blick: KON SG 12, sonst festgesetzt, danach versteinert.'
  ],
  mimic: [
    'Mimik',
    '2',
    12,
    58,
    '9W8+18',
    '6 m',
    1,
    [
      ['Biss', 5, '1W8+3+1W8', 'Stich + Säure'],
      ['Pseudopodium', 5, '1W8+3', 'Wucht']
    ],
    'Klebrig: Pseudopodium packt (SG 13). Gestaltwandel.'
  ],
  'gelatinous-cube': [
    'Gallertwürfel',
    '2',
    6,
    63,
    '6W10+30',
    '4,5 m',
    -4,
    [['Pseudopodium', 4, '3W6', 'Säure']],
    'Verschlingen: GES SG 12, sonst 3W6 Säure und gefangen. Durchsichtig.'
  ],
  imp: [
    'Imp',
    '1',
    13,
    21,
    '6W4+6',
    '6 m, Fliegen 12 m',
    3,
    [['Stachel', 5, '1W6+3+2W6', 'Stich + Gift']],
    'Unsichtbarkeit, Gestaltwandel, Magieresistenz.'
  ],
  'hell-hound': [
    'Höllenhund',
    '3',
    15,
    58,
    '9W8+18',
    '15 m',
    1,
    [['Biss', 5, '1W8+3+2W6', 'Stich + Feuer']],
    'Feueratem (Aufladung 5–6): 4,5-m-Kegel, GES SG 12, 6W6 Feuer. Rudeltaktik.'
  ],
  'fire-elemental': [
    'Feuerelementar',
    '5',
    13,
    93,
    '11W10+33',
    '15 m',
    3,
    [['Berührung', 6, '2W6+3', 'Feuer']],
    'Mehrfachangriff: zwei Berührungen. Entzündet Getroffene (1W10 pro Zug). Feuergestalt.'
  ],
  'black-wyrmling': [
    'Schwarzer Drachennestling',
    '2',
    17,
    33,
    '6W8+6',
    '9 m, Fliegen 18 m',
    2,
    [['Zerfetzen', 4, '1W6+2+1W4', 'Hieb + Säure']],
    'Mehrfachangriff: zweimal Zerfetzen. Säureodem (Aufladung 5–6): 4,5-m-Linie, GES SG 11, 5W8 Säure (halb bei Erfolg).'
  ],
  'red-wyrmling': [
    'Roter Drachennestling',
    '4',
    17,
    75,
    '10W8+30',
    '9 m, Fliegen 18 m',
    0,
    [['Biss', 6, '1W10+4+1W6', 'Stich + Feuer']],
    'Feueratem (Aufladung 5–6): 4,5-m-Kegel, GES SG 13, 7W6 Feuer.'
  ],
  wyvern: [
    'Wyvern',
    '6',
    14,
    127,
    '15W10+45',
    '9 m, Fliegen 24 m',
    0,
    [
      ['Biss', 7, '2W6+4', 'Stich'],
      ['Stachel', 7, '2W6+4+7W6', 'Stich + Gift']
    ],
    'Mehrfachangriff: Biss und Stachel. Gift: KON SG 14, halber Giftschaden bei Erfolg.'
  ],
  commoner: ['Gemeiner Bürger', '0', 10, 4, '1W8', '9 m', 0, [['Knüppel', 2, '1W4', 'Wucht']], ''],
  noble: [
    'Adliger',
    '1/8',
    15,
    9,
    '2W8',
    '9 m',
    1,
    [['Rapier', 3, '1W8+1', 'Stich']],
    'Parade (Reaktion): +2 RK gegen einen Nahkampfangriff.'
  ],
  acolyte: [
    'Akolyth',
    '1/4',
    13,
    11,
    '2W8+2',
    '9 m',
    0,
    [
      ['Streitkolben', 4, '1W6+2+1W4', 'Wucht + gleissend'],
      ['Strahlende Flamme', 4, '2W6', 'gleissend']
    ],
    'Zauber (SG 12): Heilige Flamme, Segnen, Wunden heilen.'
  ],
  scout: [
    'Kundschafter',
    '1/2',
    13,
    16,
    '3W8+3',
    '9 m',
    2,
    [
      ['Kurzschwert', 4, '1W6+2', 'Stich'],
      ['Langbogen', 4, '1W8+2', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe. Vorteil auf Wahrnehmung mit Sicht und Gehör.'
  ],
  spy: [
    'Spion',
    '1',
    12,
    27,
    '6W8',
    '9 m',
    2,
    [
      ['Kurzschwert', 4, '1W6+2', 'Stich'],
      ['Handarmbrust', 4, '1W6+2', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe. Hinterhältiger Angriff +2W6 (1× pro Zug). Raffinierte Aktion.'
  ],
  berserker: [
    'Berserker',
    '2',
    13,
    67,
    '9W8+27',
    '9 m',
    1,
    [['Zweihandaxt', 5, '1W12+3', 'Hieb']],
    'Tollkühn: Vorteil auf Angriffe, Angriffe gegen ihn haben Vorteil.'
  ],
  druid: [
    'Druide',
    '2',
    13,
    44,
    '8W8+8',
    '9 m',
    1,
    [
      ['Rankenstab', 5, '1W8+3+1W4', 'Wucht + Gift'],
      ['Grünes Irrlicht', 5, '3W6', 'gleissend']
    ],
    'Mehrfachangriff: zwei Angriffe (Rankenstab oder Grünes Irrlicht). Zauber (SG 13): Verstricken, Donnerwoge, Mondstrahl.'
  ],
  gladiator: [
    'Gladiator',
    '5',
    16,
    112,
    '15W8+45',
    '9 m',
    2,
    [['Speer', 7, '2W6+4', 'Stich']],
    'Mehrfachangriff: drei Speerangriffe; einer kann ein Schildstoss sein (STÄ SG 15, 2W4+4 Wucht, liegend). Parade (Reaktion): +3 RK.'
  ],
  'black-bear': [
    'Schwarzbär',
    '1/2',
    11,
    19,
    '3W8+6',
    '9 m, Schwimmen 9 m, Klettern 9 m',
    1,
    [['Zerfetzen', 4, '1W6+2', 'Hieb']],
    'Mehrfachangriff: zweimal Zerfetzen.'
  ],
  crocodile: [
    'Krokodil',
    '1/2',
    12,
    13,
    '2W10+2',
    '6 m, Schwimmen 9 m',
    0,
    [['Biss', 4, '1W8+2', 'Stich']],
    'Biss packt (SG 12). Hält 15 Minuten die Luft an.'
  ],
  lion: [
    'Löwe',
    '1',
    12,
    22,
    '4W10',
    '15 m',
    2,
    [['Zerfetzen', 5, '1W8+3', 'Hieb']],
    'Mehrfachangriff: zweimal Zerfetzen; einer kann ein Brüllen sein (WEI SG 11, verängstigt). Rudeltaktik.'
  ],
  'giant-eagle': [
    'Rieseneadler',
    '1',
    13,
    26,
    '4W10+4',
    '3 m, Fliegen 24 m',
    3,
    [['Zerfetzen', 5, '1W4+3+1W6', 'Hieb + gleissend']],
    'Mehrfachangriff: zweimal Zerfetzen. Scharfe Sicht.'
  ],
  'giant-scorpion': [
    'Riesenskorpion',
    '3',
    15,
    52,
    '7W10+14',
    '12 m',
    1,
    [
      ['Klaue', 5, '1W6+3', 'Wucht'],
      ['Stachel', 5, '1W8+3+2W10', 'Stich + Gift']
    ],
    'Mehrfachangriff: zwei Klauen und ein Stachel. Klaue packt (Entkommen SG 13).'
  ],
  mammoth: [
    'Mammut',
    '6',
    13,
    126,
    '11W12+55',
    '15 m',
    -1,
    [['Aufspiessen', 10, '2W10+7', 'Stich']],
    'Mehrfachangriff: zweimal Aufspiessen; nach 6 m Anlauf liegend. Zertrampeln (Bonusaktion) gegen Liegende: GES SG 18, 4W10+7 Wucht (halb bei Erfolg).'
  ],
  'rust-monster': [
    'Rostmonster',
    '1/2',
    14,
    33,
    '6W8+6',
    '12 m',
    1,
    [['Biss', 3, '1W8+1', 'Stich']],
    'Mehrfachangriff: Biss und zweimal Fühler. Fühler: GES SG 11, sonst bekommt nichtmagische Rüstung −1 RK oder die Waffe −1 Schaden.'
  ],
  'ochre-jelly': [
    'Ockergallerte',
    '2',
    8,
    52,
    '7W10+14',
    '6 m, Klettern 6 m',
    -2,
    [['Pseudopodium', 4, '3W6+2', 'Säure']],
    'Teilt sich bei Blitz- oder Hiebschaden. Spinnenklettern.'
  ],
  ankheg: [
    'Ankheg',
    '2',
    14,
    45,
    '6W10+12',
    '9 m, Graben 3 m',
    0,
    [['Biss', 5, '2W6+3+1W6', 'Hieb + Säure']],
    'Biss packt (SG 13). Säurespray (Aufladung 6): 9-m-Linie, GES SG 13, 3W6 Säure.'
  ],
  griffon: [
    'Greif',
    '2',
    12,
    59,
    '7W10+21',
    '9 m, Fliegen 24 m',
    2,
    [['Zerfetzen', 6, '1W8+4', 'Stich']],
    'Mehrfachangriff: zweimal Zerfetzen. Zerfetzen packt (Entkommen SG 14). Scharfe Sicht.'
  ],
  hippogriff: [
    'Hippogreif',
    '1',
    11,
    26,
    '4W10+4',
    '12 m, Fliegen 18 m',
    1,
    [['Zerfetzen', 5, '1W8+3', 'Hieb']],
    'Mehrfachangriff: zweimal Zerfetzen. Vorbeifliegen.'
  ],
  centaur: [
    'Zentaur',
    '2',
    16,
    45,
    '6W10+12',
    '15 m',
    2,
    [
      ['Pike', 6, '1W10+4', 'Stich'],
      ['Langbogen', 4, '1W8+2', 'Stich']
    ],
    'Mehrfachangriff: zwei Angriffe (Pike oder Langbogen). Trampelnder Ansturm (Bonusaktion): durch Gegner hindurch, STÄ SG 14 oder liegend.'
  ],
  satyr: [
    'Satyr',
    '1/2',
    13,
    31,
    '7W8',
    '12 m',
    3,
    [['Hufe', 5, '1W4+3', 'Wucht']],
    'Magieresistenz. Spott: WEI SG 12, 1W6+2 psychisch.'
  ],
  dryad: [
    'Dryade',
    '1',
    16,
    22,
    '5W8',
    '9 m',
    1,
    [
      ['Rankenpeitsche', 6, '1W8+4', 'Hieb'],
      ['Dornenstoss', 6, '1W6+4', 'Stich']
    ],
    'Ein Angriff und Zauber Monster bezaubern. Magieresistenz. Spricht mit Tieren und Pflanzen, Baumschritt.'
  ],
  harpy: [
    'Harpyie',
    '1',
    11,
    38,
    '7W8+7',
    '6 m, Fliegen 12 m',
    1,
    [['Klaue', 3, '2W4+1', 'Hieb']],
    'Lockender Gesang: WEI SG 11 oder bezaubert und bewegt sich auf die Harpyie zu.'
  ],
  manticore: [
    'Mantikor',
    '3',
    14,
    68,
    '8W10+24',
    '9 m, Fliegen 15 m',
    3,
    [
      ['Zerfetzen', 5, '1W8+3', 'Hieb'],
      ['Schwanzstachel', 5, '1W8+3', 'Stich']
    ],
    'Mehrfachangriff: drei Angriffe (Zerfetzen oder Schwanzstachel, Reichweite 30/60 m).'
  ],
  hydra: [
    'Hydra',
    '8',
    15,
    184,
    '16W12+80',
    '12 m, Schwimmen 12 m',
    1,
    [['Biss', 8, '1W10+5', 'Stich']],
    'Mehrere Köpfe (5): ein Biss pro Kopf. Abgeschlagene Köpfe wachsen doppelt nach, ausser nach Feuerschaden. Kann die Luft anhalten.'
  ],
  chimera: [
    'Chimäre',
    '6',
    14,
    114,
    '12W10+48',
    '9 m, Fliegen 18 m',
    0,
    [
      ['Biss', 7, '2W6+4', 'Stich'],
      ['Hörner', 7, '1W12+4', 'Wucht'],
      ['Klauen', 7, '2W6+4', 'Hieb']
    ],
    'Mehrfachangriff: drei Angriffe. Feueratem (Aufladung 5–6): 4,5-m-Kegel, GES SG 15, 7W8 Feuer.'
  ],
  medusa: [
    'Medusa',
    '6',
    15,
    127,
    '17W8+51',
    '9 m',
    3,
    [
      ['Klaue', 6, '2W6+3', 'Hieb'],
      ['Schlangenhaar', 6, '1W4+3+4W6', 'Stich + Gift'],
      ['Giftstrahl', 5, '2W8+2', 'Gift']
    ],
    'Mehrfachangriff: zwei Klauen und Schlangenhaar, oder drei Giftstrahlen. Versteinernder Blick (Bonusaktion): KON SG 13, erst festgesetzt, dann versteinert.'
  ],
  ettin: [
    'Ettin',
    '4',
    12,
    85,
    '10W10+30',
    '12 m',
    -1,
    [
      ['Streitaxt', 7, '2W8+5', 'Hieb'],
      ['Morgenstern', 7, '2W8+5', 'Stich']
    ],
    'Mehrfachangriff: Axt und Morgenstern. Zwei Köpfe: Vorteil auf Wahrnehmung, schwer zu überraschen.'
  ],
  otyugh: [
    'Otyugh',
    '5',
    14,
    104,
    '11W10+44',
    '9 m',
    0,
    [
      ['Biss', 6, '2W8+3', 'Stich'],
      ['Tentakel', 6, '2W8+3', 'Stich']
    ],
    'Mehrfachangriff: Biss und zwei Tentakel. Biss vergiftet (Krankheit, KON SG 15 nach jeder Rast). Tentakel packt (Entkommen SG 13). Tentakelschlag gegen Gepackte: KON SG 14, 3W8+3 Wucht und betäubt.'
  ],
  banshee: [
    'Todesfee',
    '4',
    12,
    58,
    '13W8',
    '0 m, Fliegen 12 m',
    2,
    [['Verderbende Berührung', 4, '3W6+2', 'nekrotisch']],
    'Körperlos. Klagen (1× pro Tag): KON SG 13 oder 0 TP, bei Erfolg 3W6 psychisch.'
  ],
  specter: [
    'Gespenst',
    '1',
    12,
    22,
    '5W8',
    '9 m, Fliegen 15 m',
    2,
    [['Lebensentzug', 4, '2W6', 'nekrotisch']],
    'Körperlos, empfindlich gegen Sonnenlicht. Lebensentzug senkt das TP-Maximum um den Schaden.'
  ],
  wraith: [
    'Schreckgespenst',
    '5',
    13,
    67,
    '9W8+27',
    '1,5 m, Fliegen 18 m',
    3,
    [['Lebensentzug', 6, '4W8+3', 'nekrotisch']],
    'Körperlos. Erschafft aus Getöteten ein Gespenst.'
  ],
  'flesh-golem': [
    'Fleischgolem',
    '5',
    9,
    127,
    '15W8+60',
    '9 m',
    -1,
    [['Schlag', 7, '2W8+4', 'Wucht']],
    'Mehrfachangriff: zwei Schläge. Blitzabsorption, Magieresistenz, Abneigung gegen Feuer.'
  ],
  'green-hag': [
    'Grüne Vettel',
    '3',
    17,
    82,
    '11W8+33',
    '9 m',
    1,
    [['Klaue', 6, '1W8+4+1W6', 'Hieb + Gift']],
    'Mehrfachangriff: zwei Klauen. Amphibisch. Illusionen, Unsichtbarkeit, ahmt Stimmen nach.'
  ],
  'night-hag': [
    'Nachtvettel',
    '5',
    17,
    112,
    '15W8+45',
    '9 m',
    2,
    [['Klaue', 7, '2W8+4', 'Hieb']],
    'Magieresistenz. Gestaltwandel, Ätherisch, Albtraumheimsuchung.'
  ],
  'will-o-wisp': [
    'Irrlicht',
    '2',
    19,
    27,
    '11W4',
    '1,5 m, Fliegen 15 m',
    9,
    [['Schock', 4, '2W8', 'Blitz']],
    'Unsichtbar nach Belieben. Verzehrt Leben von Sterbenden.'
  ],
  sahuagin: [
    'Sahuagin',
    '1/2',
    12,
    22,
    '4W8+4',
    '9 m, Schwimmen 12 m',
    0,
    [['Klaue', 3, '1W6+1', 'Hieb']],
    'Mehrfachangriff: zwei Klauen. Blutrausch: Vorteil gegen Verletzte. Hai-Telepathie.'
  ],
  bugbear: [
    'Grottenschrat-Krieger',
    '1',
    14,
    33,
    '6W8+6',
    '9 m',
    2,
    [
      ['Packende Hand', 4, '2W6+2', 'Wucht'],
      ['Leichter Hammer', 4, '3W4+2', 'Wucht']
    ],
    'Hinterhältig: +2W6 gegen Überraschte. Lange Arme (Reichweite 3 m).'
  ],
  'stone-giant': [
    'Steinriese',
    '7',
    17,
    126,
    '11W12+55',
    '12 m',
    2,
    [
      ['Steinkeule', 9, '3W10+6', 'Wucht'],
      ['Felsbrocken', 9, '2W8+6', 'Wucht']
    ],
    'Mehrfachangriff: zwei Angriffe (Steinkeule oder Felsbrocken). Geschosse abwehren (Reaktion).'
  ],
  'frost-giant': [
    'Frostriese',
    '8',
    15,
    149,
    '13W12+65',
    '12 m',
    -1,
    [
      ['Frostaxt', 9, '2W12+6+2W8', 'Hieb + Kälte'],
      ['Riesenbogen', 9, '2W10+6+2W6', 'Stich + Kälte']
    ],
    'Mehrfachangriff: zwei Angriffe (Frostaxt oder Riesenbogen). Immun gegen Kälte.'
  ],
  'fire-giant': [
    'Feuerriese',
    '9',
    18,
    162,
    '13W12+78',
    '9 m',
    -1,
    [
      ['Flammenschwert', 11, '4W6+7+3W6', 'Hieb + Feuer'],
      ['Hammerwurf', 11, '3W10+7+1W8', 'Wucht + Feuer']
    ],
    'Mehrfachangriff: zwei Angriffe (Flammenschwert oder Hammerwurf). Immun gegen Feuer.'
  ],
  vampire: [
    'Vampir',
    '13',
    16,
    195,
    '23W8+92',
    '12 m, Klettern 12 m',
    4,
    [['Grabeshieb', 9, '1W8+4+2W6', 'Wucht + nekrotisch']],
    'Legendär. Mehrfachangriff: zwei Grabeshiebe und ein Biss (KON SG 17 gegen Gepackte, 1W4+4 Stich + 3W8 nekrotisch). Grabeshieb packt (Entkommen SG 14). Regeneration, Bezaubern, Nebelflucht, Vampirschwächen.'
  ],
  'adult-red': [
    'Ausgewachsener roter Drache',
    '17',
    19,
    256,
    '19W12+133',
    '12 m, Fliegen 24 m',
    0,
    [['Zerfetzen', 14, '1W10+8+2W4', 'Hieb + Feuer']],
    'Mehrfachangriff: dreimal Zerfetzen. Feueratem (Aufladung 5–6): 18-m-Kegel, GES SG 21, 17W6 Feuer (halb bei Erfolg). Legendäre Aktionen und Widerstände.'
  ],
  /* ---------- Eigene Kreaturen (✦ Heldenbuch-Erfindungen) ---------- */
  'x-schlund': [
    '✦ Gedächtnisschlund',
    '6',
    14,
    135,
    '18W10+36',
    '6 m, Graben 6 m',
    0,
    [['Biss', 7, '2W8+4', 'Stich']],
    'Ein Kopf pro verschlungenem Opfer (Start: 3 Köpfe, je ein Biss). Lied des Vergessens: Wer es hört, macht täglich einen WEI-Rettungswurf (SG 15), sonst nimmt er den Schlund nicht wahr und vergisst seine Opfer vollständig. Schriftliche Notizen wirken gegen das Vergessen.'
  ],
  'x-aschewurm': [
    '✦ Aschenwurm',
    '2',
    13,
    45,
    '6W10+12',
    '9 m, Graben 6 m',
    1,
    [['Biss', 5, '2W6+3', 'Stich']],
    'Glutbauch: Wer ihn im Nahkampf trifft, erleidet 1W6 Feuerschaden. Aschewolke (Aufladung 5–6): 3-m-Kugel, KON SG 12 oder 1 Runde blind.'
  ],
  'x-nebelspinne': [
    '✦ Nebelweberin',
    '3',
    14,
    52,
    '8W10+8',
    '9 m, Klettern 9 m',
    3,
    [['Biss', 5, '1W10+3+2W6', 'Stich + psychisch']],
    'Nebelnetz (Aufladung 5–6): 6-m-Würfel aus Nebel, darin festgesetzt bei GES SG 13 und stark verdeckt. Sieht durch Nebel.'
  ],
  'x-glockenkraehe': [
    '✦ Glockenkrähenschwarm',
    '1',
    12,
    24,
    '7W8-7',
    '3 m, Fliegen 15 m',
    2,
    [['Schnäbel', 4, '2W6', 'Stich']],
    'Schwarm. Totenläuten: Läutet, wenn in 18 m jemand stirbt – Kreaturen in 9 m: WEI SG 11 oder verängstigt.'
  ],
  'x-moosriese': [
    '✦ Moosriese',
    '5',
    15,
    110,
    '13W10+39',
    '9 m',
    -1,
    [['Wurzelfaust', 7, '2W10+4', 'Wucht']],
    'Mehrfachangriff: zwei Fäuste. Verwurzeln: Kreaturen in 3 m, STÄ SG 15 oder festgesetzt. Regeneration 10 bei Regen oder im Wald (ausser nach Feuer).'
  ],
  'x-spiegelwicht': [
    '✦ Spiegelwicht',
    '2',
    15,
    33,
    '6W8+6',
    '9 m',
    3,
    [['Splitterklinge', 5, '1W8+3', 'Hieb']],
    'Spiegelbild: Nimmt das Aussehen der letzten Kreatur an, die es angesehen hat. Splittern (Reaktion): Halbiert Schaden, danach Splitterregen 2W6 in 1,5 m.'
  ],
  'x-knochenharfner': [
    '✦ Knochenharfner',
    '4',
    13,
    75,
    '10W8+30',
    '9 m',
    2,
    [['Saitenhieb', 6, '2W8+3', 'Hieb']],
    'Untot. Klagelied (Aufladung 5–6): Kreaturen in 9 m, WEI SG 14 oder 3W8 psychisch und kampfunfähig bis zum Ende ihres nächsten Zuges.'
  ],
  'x-sumpflaterne': [
    '✦ Sumpflaterne',
    '1/2',
    15,
    18,
    '4W6+4',
    '0 m, Fliegen 9 m',
    3,
    [['Irrlichtfunken', 5, '2W6', 'Blitz']],
    'Lockruf: Eine Kreatur in 18 m, WEI SG 12 oder sie bewegt sich in ihrem Zug auf die Laterne zu.'
  ],
  'x-eisenmotte': [
    '✦ Eisenmotte',
    '1/4',
    13,
    9,
    '2W6+2',
    '3 m, Fliegen 12 m',
    2,
    [['Rostflügel', 4, '1W4+2', 'Hieb']],
    'Frisst Metall: Ein Treffer gegen nichtmagische Metallrüstung senkt deren RK dauerhaft um 1 (bis zur Reparatur).'
  ],
  'x-schattenhund': [
    '✦ Schattenhund',
    '3',
    13,
    52,
    '8W8+16',
    '15 m',
    3,
    [['Biss', 5, '2W6+3', 'Stich + nekrotisch']],
    'Rudeltaktik. Schattensprung: Teleport 9 m von Schatten zu Schatten als Bonusaktion. Im Licht: Nachteil auf Angriffe.'
  ],
  'x-kristallkrabbe': [
    '✦ Kristallkrabbe',
    '2',
    17,
    39,
    '6W8+12',
    '6 m, Schwimmen 6 m',
    0,
    [['Schere', 5, '2W6+3', 'Hieb']],
    'Schere packt (SG 13). Prisma: Wird sie von einem Zauber mit Strahl getroffen, lenkt sie ihn auf eine Kreatur in 9 m um (1× pro Runde).'
  ],
  'x-runenwaechter': [
    '✦ Runenwächter',
    '6',
    18,
    104,
    '11W10+44',
    '9 m',
    -1,
    [['Steinfaust', 8, '2W10+5', 'Wucht']],
    'Konstrukt. Mehrfachangriff: zwei Fäuste. Bannrune: Zauber Grad 3 oder niedriger, die ihn als Ziel haben, scheitern bei 1–3 auf W6. Erwacht, wenn jemand die Runen auf seiner Brust berührt.'
  ],
  'x-aderfuerst': [
    '✦ Aderfürst',
    '7',
    16,
    127,
    '15W8+60',
    '9 m, Fliegen 9 m',
    3,
    [['Blutklinge', 8, '2W8+4+2W6', 'Hieb + nekrotisch']],
    'Mehrfachangriff: zwei Blutklingen. Blutband: heilt die Hälfte des nekrotischen Schadens. Roter Nebel (Aufladung 5–6): 6-m-Kugel, KON SG 15, 6W8 nekrotisch.'
  ],
  'young-red': [
    'Junger roter Drache',
    '10',
    18,
    178,
    '17W10+85',
    '12 m, Fliegen 24 m',
    0,
    [['Zerfetzen', 10, '2W6+6+1W6', 'Hieb + Feuer']],
    'Mehrfachangriff: dreimal Zerfetzen. Feueratem (Aufladung 5–6): 9-m-Kegel, GES SG 17, 16W6 Feuer (halb bei Erfolg).'
  ]
};
function npcState(x) {
  if (!x.hpMax) return '';
  if (x.hp <= 0) return 'besiegt';
  const p = x.hp / x.hpMax;
  return p >= 1 ? 'unverletzt' : p > 0.5 ? 'leicht verletzt' : p > 0.25 ? 'schwer verletzt' : 'am Ende';
}

/* ---------- Gegenstand übergeben (PL-05/FC-04, PO 12.12.) ----------
   Ein Spieler gibt Ausrüstung oder einen magischen Gegenstand einem Mitspieler am Tisch. Die Übergabe reist im Spielerdokument
   des Gebers (Feld `give`, höchstens 10, 24 h); das Gerät des Empfängers nimmt sie genau einmal auf (gemerkt je Gerät und Held).
   Beim Geber ist der Gegenstand sofort weg; ↶ und «Zug zurückspulen» reichen danach nicht über die Übergabe zurück. */
const GIVE_MS = 24 * 3600e3,
  GIVE_SEEN = 'hb_givein';
function giveTargets() {
  return S.camp && DB ? players().filter(([u, p]) => u !== UID && p && p.char && p.char !== '?') : [];
}
function giveBtn(kind, ref) {
  return giveTargets().length
    ? '<button class="x give" data-act="giveOpen" data-kind="' +
        kind +
        '" data-arg="' +
        esc(ref) +
        '" aria-label="An Mitspieler übergeben" title="An Mitspieler übergeben">⇄</button>'
    : '';
}
/* Nutzertest 15.12.: Waffen im Gepäck (Name wie in WEAPONS) gehören auch in die Angriffsliste */
function giveWeaponId(n) {
  return Object.keys(WEAPONS).find((id) => WEAPONS[id][0] === n) || '';
}
/* Nutzertest 15.12.: Münzen übergeben (als Gepäckstück mit Feld cur; ältere Versionen sehen «Goldmünzen (GM)» im Gepäck) */
const COIN_NAME = {
  pm: 'Platinmünzen',
  gm: 'Goldmünzen',
  em: 'Elektrummünzen',
  sm: 'Silbermünzen',
  km: 'Kupfermünzen'
};
function giveItemOf(ch, kind, ref) {
  if (kind === 'coin') {
    const co = ownKey(COIN_NAME, ref) ? coinsOf(ch) : null;
    const q = co ? Math.floor(+co[ref] || 0) : 0;
    return q >= 1 ? { n: COIN_NAME[ref] + ' (' + ref.toUpperCase() + ')', qty: q, kg: 0.01, coin: ref } : null;
  }
  if (kind === 'it') return (ch.items || []).find((y) => y && y.uid === ref) || null;
  const i = Number(ref);
  const x = kind === 'inv' && ref !== '' && Number.isInteger(i) && i >= 0 ? (ch.inv || [])[i] : null;
  return x && typeof x === 'object' ? x : null;
}
/* Erhaltener Gegenstand; aus einer Abenteuerdatei mit Beschreibung (def), damit er Neuladen, Sicherung und Weitergabe übersteht */
function itemNew(id, qty) {
  const def = typeof advItemDef === 'function' && advItemDef(id);
  return { uid: uidX(), id, att: false, eq: true, qty, w: '', ...(def ? { def } : {}) };
}
function giveName(g) {
  return g.k === 'it' || g.mi
    ? ownKey(MAGIC_ITEMS, g.mi || g.id)
      ? MAGIC_ITEMS[g.mi || g.id].name
      : 'Gegenstand'
    : String(g.n || 'Gegenstand');
}
function giveOpenAct(t, a) {
  const ch = cur(),
    kind = t?.dataset?.kind;
  const x = ch && giveItemOf(ch, kind, a);
  if (!x) return;
  const ps = giveTargets();
  if (!ps.length) {
    bannerToast('Niemand am Tisch', 'Übergeben geht nur an Mitspieler, die gerade am Tisch sind.');
    return;
  }
  const name = kind === 'it' ? giveName({ mi: x.id }) : giveName(x);
  const have = Math.max(1, Math.floor(+x.qty || 1));
  S.modal = 'give';
  const m = $('#modal');
  m.innerHTML =
    '<div class="dlg" role="dialog" aria-modal="true" aria-label="Gegenstand übergeben"><h2>' +
    esc(name) +
    ' übergeben</h2>' +
    (have > 1
      ? '<label class="fld">Anzahl (von ' +
        have +
        ') <input type="number" id="giveQty" min="1" max="' +
        Math.min(have, 9999) +
        '" value="1" inputmode="numeric"></label>'
      : '') +
    '<p class="hint">An wen? Der Gegenstand verschwindet hier und erscheint beim Mitspieler. Zurückholen geht nur, indem er ihn dir wieder gibt.</p><div class="chips">' +
    ps
      .map(
        ([u, p]) =>
          '<button class="btn" data-act="giveGo" data-arg="' +
          esc(u) +
          '" data-kind="' +
          esc(kind) +
          '" data-ref="' +
          esc(a) +
          '" data-name="' +
          esc(name) +
          '">' +
          esc(typeof tableCharLabel === 'function' ? tableCharLabel(u, p) : p.char) +
          '</button>'
      )
      .join('') +
    '</div><div class="chips end"><button class="btn ghost" data-act="closeModal">Abbrechen</button></div></div>';
  m.hidden = false;
}
function giveGoAct(t, a) {
  const ch = cur(),
    kind = t?.dataset?.kind,
    ref = t?.dataset?.ref ?? '';
  const x = ch && giveItemOf(ch, kind, ref);
  const close = () => {
    S.modal = null;
    $('#modal').hidden = true;
  };
  const name = x ? (kind === 'it' ? giveName({ mi: x.id }) : giveName(x)) : '';
  if (!x || name !== t.dataset.name) {
    close();
    bannerToast('Nicht übergeben', 'Der Gegenstand hat sich inzwischen verändert. Bitte noch einmal wählen.');
    return;
  }
  const p = (S.table || {})[a];
  if (!p || a === UID || !giveTargets().some(([u]) => u === a)) {
    close();
    bannerToast('Nicht übergeben', 'Der Mitspieler ist nicht mehr am Tisch.');
    return;
  }
  const have = Math.max(1, Math.floor(+x.qty || 1));
  const want = Math.floor(+($('#giveQty') || {}).value || 1);
  /* NT-27 (Nutzertest 24.12.): 500 getippt bei 93 GM gab ohne Rückfrage alles weg */
  if (want > have) {
    bannerToast('So viel hast du nicht', 'Du hast ' + have + '. Trage eine kleinere Zahl ein.');
    return;
  }
  const n = Math.max(1, Math.min(9999, want));
  const g = { id: uidX(), to: a, k: kind === 'it' ? 'it' : 'inv', qty: n, t: Date.now() };
  if (g.k === 'it') {
    g.mi = x.id;
    const def = typeof advItemDef === 'function' && advItemDef(x.id);
    if (def) g.def = def;
  } else {
    g.n = String(x.n || 'Gegenstand').slice(0, 200);
    g.kg = Math.max(0, +x.kg || 0);
    if (x.coin) g.cur = x.coin;
  }
  if (x.coin) coinsOf(ch)[x.coin] = Math.max(0, (+coinsOf(ch)[x.coin] || 0) - n);
  else if (n >= have) {
    const L = g.k === 'it' ? ch.items : ch.inv;
    L.splice(L.indexOf(x), 1);
    /* letzte Waffe dieser Art weg: auch aus den Angriffen (sonst greift man mit einer Waffe an, die man nicht mehr hat) */
    const wid = g.k === 'inv' ? giveWeaponId(g.n) : '';
    if (wid && Array.isArray(ch.weapons)) ch.weapons = ch.weapons.filter((w) => w.w !== wid);
  } else x.qty = have - n;
  giveOutPut(g);
  close();
  const what = name + (n > 1 ? ' ×' + n : '');
  pushLog({ cid: ch.id, label: 'Übergeben an ' + p.char, total: '⇄', detail: what, share: true });
  bannerToast('Übergeben', what + ' an ' + p.char + '.');
  /* Kein ↶ über die Übergabe hinweg: sonst gäbe es den Gegenstand zweimal */
  setTimeout(() => {
    S.undo = (S.undo || []).filter((u) => u.id !== ch.id);
    S.redo = (S.redo || []).filter((u) => u.id !== ch.id);
    if (S.turnSnap) delete S.turnSnap[ch.id];
    if (typeof undoBtnsRefresh === 'function') undoBtnsRefresh();
  }, 80);
  commitChar(ch);
}
/* Offene Übergaben liegen am Gerät (je Raum), nicht am Helden: wechselt der Geber den Helden, bevor der Empfänger
   sie abgeholt hat, reisen sie weiter im Spielerdokument mit. Ohne Gerätespeicher bleiben sie bis zum Neuladen im Speicher. */
const GIVE_OUT = 'hb_giveout';
let giveOutMem = null;
function giveOutAll() {
  if (giveOutMem) return giveOutMem;
  try {
    const v = JSON.parse(localStorage.getItem(GIVE_OUT) || '[]');
    return Array.isArray(v) ? v.filter((o) => o && typeof o === 'object' && typeof o.id === 'string') : [];
  } catch (e) {
    return [];
  }
}
function giveOutPut(g) {
  const all = giveOutAll()
    .filter((o) => Date.now() - (+o.t || 0) < GIVE_MS)
    .concat([Object.assign({ camp: S.camp }, g)]);
  /* je Raum höchstens 10 (Grenze des Spielerdokuments) */
  const keep = all.filter((o, i) => all.slice(i + 1).filter((y) => y.camp === o.camp).length < 10);
  try {
    localStorage.setItem(GIVE_OUT, JSON.stringify(keep));
    giveOutMem = null;
  } catch (e) {
    giveOutMem = keep;
  }
}
/* Für das Spielerdokument: offene Übergaben dieses Raums, dazu Altbestand am Helden (1.9.91) */
function giveOutList(ch) {
  const old = ch && Array.isArray(ch.play?.giveOut) ? ch.play.giveOut : [];
  const ids = new Set();
  return giveOutAll()
    .filter((o) => o.camp === S.camp)
    .concat(old)
    .filter((o) => o && Date.now() - (+o.t || 0) < GIVE_MS && !ids.has(o.id) && ids.add(o.id))
    .slice(-10)
    .map((o) => {
      const r = {};
      for (const k of ['id', 'to', 'k', 'mi', 'def', 'n', 'qty', 'kg', 'cur', 't']) if (o[k] !== undefined) r[k] = o[k];
      return r;
    });
}
function giveSeen() {
  try {
    const v = JSON.parse(localStorage.getItem(GIVE_SEEN) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}
function giveCollect(table) {
  const ch = cur();
  if (!ch || !S.camp) return;
  const P = ch.play;
  const seen = new Set(giveSeen().concat(Array.isArray(P.giveIn) ? P.giveIn : []));
  const got = [],
    ids = [];
  for (const [u, p] of Object.entries(table || {})) {
    if (u === UID) continue;
    for (const g of p.give || []) {
      if (g.to !== UID || seen.has(g.id)) continue;
      seen.add(g.id);
      ids.push(g.id);
      if (Date.now() - g.t > GIVE_MS) continue;
      if (g.k === 'it') {
        if (typeof advItemLearn === 'function') advItemLearn(g.mi, g.def, true);
        if (!ownKey(MAGIC_ITEMS, g.mi)) continue;
        ch.items = ch.items || [];
        ch.items.push(itemNew(g.mi, g.qty));
      } else if (g.cur && ownKey(COIN_NAME, g.cur)) {
        const co = coinsOf(ch);
        co[g.cur] = (+co[g.cur] || 0) + g.qty;
        got.push(g.qty + ' ' + g.cur.toUpperCase() + ' von ' + p.char);
        continue;
      } else {
        ch.inv = ch.inv || [];
        ch.inv.push({ n: g.n || 'Gegenstand', qty: g.qty, kg: +g.kg || 0 });
        const wid = giveWeaponId(g.n);
        ch.weapons = ch.weapons || [];
        if (wid && !ch.weapons.some((w) => w.w === wid))
          ch.weapons.push({ w: wid, bonus: 0, mastery: false, ab: 'auto' });
      }
      got.push(giveName(g) + (g.qty > 1 ? ' ×' + g.qty : '') + ' von ' + p.char);
    }
  }
  if (!ids.length) return;
  P.giveIn = (Array.isArray(P.giveIn) ? P.giveIn : []).concat(ids).slice(-200);
  try {
    localStorage.setItem(GIVE_SEEN, JSON.stringify(giveSeen().concat(ids).slice(-300)));
  } catch (e) {}
  if (got.length) {
    bannerToast('Gegenstand erhalten', got.join(', '));
    pushLog({ cid: ch.id, label: 'Erhalten', total: '⇄', detail: got.join(', ') });
  }
  commitChar(ch, S.view !== 'camp');
}

/* Gemischte App-Versionen am Tisch (Vorabend 13.12.): Ältere Versionen kennen Übergaben, Begleitertreffer und die
   Rast-Übersicht nicht und verlieren sie still. Nur veröffentlichte Versionen (1.9.<Lauf>) werden verglichen; ein
   Spielerdokument ohne Version stammt von 1.9.91 oder älter. Jede Meldung einmal je Raum und Mitspieler-Version. */
const verWarned = new Set();
function verCmp(a, b) {
  const x = String(a).split('.').map(Number),
    y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++)
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}
/* <0: Mitspieler hat eine ältere, >0: eine neuere veröffentlichte Version, 0: gleich oder nicht vergleichbar */
function verDiff(u, p) {
  const mine = typeof window.HB_VER === 'string' ? window.HB_VER : '';
  if (!S.camp || !/^\d+\.\d+\.\d+$/.test(mine) || u === UID || !p) return 0;
  if (Date.now() - (+p.t || 0) > 12 * 3600e3) return 0;
  const av = typeof p.av === 'string' ? p.av : '';
  if (av && !/^\d+\.\d+\.\d+$/.test(av)) return 0; /* Testfassung ohne Laufnummer */
  return av ? Math.sign(verCmp(av, mine)) : -1;
}
function verCheck(table) {
  const mine = typeof window.HB_VER === 'string' ? window.HB_VER : '';
  const older = [];
  let newer = '';
  for (const [u, p] of Object.entries(table || {})) {
    const d = verDiff(u, p);
    const k = S.camp + '|' + u + '|' + (p && p.av);
    if (!d || verWarned.has(k)) continue;
    verWarned.add(k);
    const who = p.char && p.char !== '?' ? p.char : p.pl || 'Spielleitung';
    if (d < 0) older.push(who + (p.av ? ' (' + p.av + ')' : ''));
    else if (!newer || verCmp(p.av, newer) > 0) newer = p.av;
  }
  if (older.length)
    bannerToast(
      'Ältere App-Version am Tisch',
      older.join(', ') +
        ' – bitte die App aktualisieren (neu laden). Sonst kommen Übergaben und Treffer auf Begleiter dort nicht an.'
    );
  if (newer)
    bannerToast(
      'Neuere App-Version am Tisch',
      'Am Tisch läuft schon ' +
        newer +
        ', du hast ' +
        mine +
        '. Bitte aktualisiere deine App (neu laden), damit alles ankommt.'
    );
}

/* PL-06 (PO 12.12.): Übersicht für die SL nach einer Gruppenrast – wer sie bekommen hat, TP, Trefferwürfel, Zauberplätze */
function restOverview() {
  const R = S.meta && S.meta.rest;
  const ps = players().filter(([, p]) => p && p.char);
  if (!R || !ps.length) return '';
  const ago = Math.max(0, Math.round((Date.now() - (+R.t || 0)) / 60000));
  return (
    '<div class="restov"><small>Letzte Gruppenrast: <b>' +
    (R.kind === 'long' ? 'lang' : 'kurz') +
    '</b>, vor ' +
    (ago < 1 ? 'weniger als einer Minute' : ago === 1 ? '1 Minute' : ago + ' Minuten') +
    '</small><ul>' +
    ps
      .map(([u, p]) => {
        const rs = p.rs || {};
        const sl = (rs.s || []).reduce((a, e) => [a[0] + e[1], a[1] + e[2]], [0, 0]);
        const st = p.rest === undefined ? '?' : p.rest === R.id ? '✓' : '…';
        return (
          '<li><b>' +
          esc(p.char) +
          '</b> <span class="rst' +
          (st === '✓' ? ' ok' : '') +
          '" title="' +
          (st === '✓' ? 'Rast erhalten' : st === '…' ? 'Rast noch nicht erhalten' : 'ältere App-Version') +
          '">' +
          st +
          '</span> · TP ' +
          esc(p.hp ?? '–') +
          '/' +
          esc(p.hpMax ?? '–') +
          (rs.h ? ' · TW ' + esc(rs.h[0]) + '/' + esc(rs.h[1]) : '') +
          (sl[1] ? ' · Plätze ' + sl[0] + '/' + sl[1] : '') +
          (rs.p ? ' · Pakt ' + esc(rs.p[0]) + '/' + esc(rs.p[1]) : '') +
          '</li>'
        );
      })
      .join('') +
    '</ul></div>'
  );
}

/* ---------- Spielleitung: Gruppenrast, Handouts, Beute & EP ---------- */
function dmTools() {
  if (!S.camp) return '';
  const M = S.meta;
  const ps = Object.entries(S.table);
  let h = '';
  if (isDM()) {
    const dmo = (k, def) => ((S.dmOpen && S.dmOpen[k] != null ? S.dmOpen[k] : def) ? ' open' : '');
    h += '<section class="blk dmtools"><h2>Spielleitung</h2><div class="dmgrid">';
    h +=
      '<div class="fgrp tdm"><b>Stimmung der Runde</b><div class="chips"><span>' +
      esc((THEMES[(S.meta && S.meta.theme) || themeNow()] || { name: '–' }).name) +
      '</span><button class="btn sm ghost" data-act="themeOpen">Ändern</button></div></div>';
    h +=
      '<details class="fgrp dmd" data-k="rest"' +
      dmo('rest', false) +
      '><summary><b>Rast für die ganze Gruppe</b></summary><p class="hint">Kurze Rast: Jeder Spieler wird gefragt, ob er Trefferwürfel ausgibt. Lange Rast: alles zurück.</p><div class="chips"><button class="btn sm ghost" data-act="grpRest" data-arg="short">Kurze Rast</button><button class="btn sm ghost" data-act="grpRest" data-arg="long">Lange Rast</button></div>' +
      restOverview() +
      '</details>';
    const G = S.gPre || {};
    const gv = (k) => (G[k] != null && G[k] !== '' ? ' value="' + esc(G[k]) + '"' : '');
    h +=
      '<details class="fgrp gift dmd" data-k="gift"' +
      (S.gPre || S.loot ? ' open' : dmo('gift', false)) +
      '><summary><b>Beute und Erfahrung verteilen</b></summary>' +
      (typeof lootBox === 'function' ? lootBox() : '') +
      '<div class="row">' +
      field(
        'An',
        '<select id="gTo"><option value="all">Alle am Tisch</option>' +
          ps
            .filter(([u]) => u !== UID)
            .map(
              ([u, p]) =>
                '<option value="' + u + '"' + (G.to === u ? ' selected' : '') + '>' + esc(p.char) + '</option>'
            )
            .join('') +
          '</select>'
      ) +
      field('EP (je Held)', '<input type="number" id="gXp" min="0" placeholder="0"' + gv('xp') + '>') +
      field('Gold (je Held)', '<input type="number" id="gGm" min="0" placeholder="0"' + gv('gm') + '>') +
      '</div><div class="row">' +
      field(
        'Gegenstand',
        (() => {
          const vis = itemVis();
          return (
            '<select id="gItem"><option value="">— kein Gegenstand —</option>' +
            Object.entries(MAGIC_ITEMS)
              .filter(([k]) => vis(k) || G.item === k)
              .map(
                ([k, d]) =>
                  '<option value="' +
                  k +
                  '"' +
                  (G.item === k ? ' selected' : '') +
                  '>' +
                  esc((d.adv ? '✦ ' : '') + d.name) +
                  '</option>'
              )
              .join('') +
            '</select>'
          );
        })()
      ) +
      field(
        'Oder freier Eintrag',
        '<textarea id="gText" rows="' +
          Math.min(6, String(G.text || '').split('\n').length) +
          '" placeholder="z. B. Karte zur Schwarzen Feste (je Zeile ein Eintrag)">' +
          esc(G.text || '') +
          '</textarea>'
      ) +
      '</div><label class="chk"><input type="checkbox" id="gInsp"> Heldeninspiration</label><div class="chips"><button class="btn sm" data-act="gift">Verteilen</button></div></details>';
    h +=
      '<details class="fgrp dmd" data-k="ho"' +
      dmo('ho', false) +
      '><summary><b>Handout teilen</b></summary><div class="row">' +
      field('Titel', '<input type="text" id="hoT" placeholder="z. B. Brief des Barons">') +
      '</div>' +
      field('Text', '<textarea id="hoX" rows="3" placeholder="Was die Gruppe lesen soll …"></textarea>') +
      '<div class="chips"><button class="btn sm" data-act="hoAdd">Teilen</button></div></details>';
    h +=
      '<details class="fgrp dmd" data-k="note"' +
      dmo('note', !!dmNoteGet()) +
      '><summary><b>Deine Notizen <small>nur für dich</small></b></summary>' +
      '<textarea id="dmNote" rows="5" placeholder="Geheimnisse, Pläne, Werte …">' +
      esc(dmNoteGet()) +
      '</textarea></details>';
    h += tableRulesDM();
    h += '</div></section>';
  }
  h += tableRulesMine();
  const ho = (M.handouts || []).slice().reverse();
  if (ho.length)
    h +=
      '<section class="blk"><h2>Handouts</h2>' +
      ho
        .map(
          (x) =>
            /* NT-23: ein offenes Handout bleibt offen, wenn die Altersangabe weiterspringt */
            '<details class="ho dmd" data-k="ho_' +
            esc(x.id) +
            '"' +
            (S.dmOpen && S.dmOpen['ho_' + x.id] ? ' open' : '') +
            '><summary><b>' +
            esc(x.title || 'Handout') +
            '</b><small>' +
            ago(x.t) +
            '</small>' +
            (isDM()
              ? '<button class="x" data-act="hoDel" data-arg="' +
                esc(x.id) +
                '" aria-label="Handout löschen">×</button>'
              : '') +
            '</summary><p>' +
            esc(x.text).replace(/\n/g, '<br>') +
            '</p></details>'
        )
        .join('') +
      '</section>';
  return h;
}
/* ---------- Regeln der Runde: Die Spielleitung schlägt ihre Regeloptionen vor; jeder sieht die Abweichungen und übernimmt sie nur auf Wunsch ---------- */
const rulesNow = () => Object.fromEntries(Object.keys(RULE_OPTS).map((k) => [k, rule(k)]));
const rulesDiff = (R) => Object.keys(RULE_OPTS).filter((k) => R && typeof R[k] === 'boolean' && R[k] !== rule(k));
function tableRulesDM() {
  const R = S.meta && S.meta.rules;
  const d = R ? rulesDiff(R) : [];
  return (
    '<details class="fgrp dmd" data-k="rules"' +
    (S.dmOpen && S.dmOpen.rules ? ' open' : '') +
    '><summary><b>Regeln der Runde</b></summary><p class="hint">Schlägt allen am Tisch deine Regeloptionen vor (Mehr → Regeloptionen). Wer andere Einstellungen hat, sieht die Unterschiede und entscheidet selbst, ob er sie übernimmt.</p>' +
    (R
      ? '<p class="hint">' +
        (d.length
          ? 'Deine Einstellungen haben sich seit dem Vorschlag geändert.'
          : 'Vorgeschlagen ' + ago(S.meta.rulesAt || 0) + '.') +
        '</p>'
      : '') +
    '<div class="chips"><button class="btn sm ghost" data-act="trPropose">' +
    (R ? 'Erneut vorschlagen' : 'Meine Regeln vorschlagen') +
    '</button>' +
    (R ? '<button class="btn sm ghost" data-act="trClear">Vorschlag zurückziehen</button>' : '') +
    '</div></details>'
  );
}
function tableRulesMine() {
  const M = S.meta || {};
  const R = M.rules;
  if (!R || isDM()) return '';
  const d = rulesDiff(R);
  if (!d.length) return '';
  let seen = '';
  try {
    seen = sessionStorage.getItem('hb_tr_' + S.camp) || '';
  } catch (e) {}
  if (seen === String(M.rulesAt || '')) return '';
  const on = (v) => (v ? 'an' : 'aus');
  return (
    '<section class="blk trules"><h2>Regeln der Runde</h2><p class="hint">Die Spielleitung spielt mit anderen Regeloptionen als dein Gerät:</p><ul class="trl">' +
    d
      .map(
        (k) =>
          '<li><b>' +
          esc(RULE_OPTS[k].n) +
          '</b> <small>Spielleitung: ' +
          on(R[k]) +
          ' · du: ' +
          on(rule(k)) +
          '</small></li>'
      )
      .join('') +
    '</ul>' +
    '<div class="chips"><button class="btn sm" data-act="trTake">Übernehmen</button><button class="btn sm ghost" data-act="trKeep">Meine behalten</button></div></section>'
  );
}
function dmNoteGet() {
  try {
    return localStorage.getItem('heldenbuch_dm_' + S.camp) || '';
  } catch (e) {
    return S.dmNote || '';
  }
}
function dmNoteSet(v) {
  const camp = S.camp;
  S.dmNote = v;
  try {
    localStorage.setItem('heldenbuch_dm_' + camp, v);
  } catch (e) {}
  /* Die frühere Kopie ins Claude-Konto (data/users/…/n_<Raum>) ist entfernt (PO 30.11.): niemand las sie in der App. */
}
function applyMeta() {
  const ch = cur();
  if (!ch || !S.camp) return;
  const P = ch.play;
  const M = S.meta;
  P.camps = P.camps || {};
  P.restBy = nvPlain(P.restBy) ? P.restBy : {};
  if (!P.camps[S.camp]) {
    P.camps[S.camp] = Date.now();
    P.restSeen = M.rest ? M.rest.id : '';
    P.restBy[S.camp] = P.restSeen;
    P.gifts = (M.gifts || []).map((g) => g.id);
    P.hoSeen = (M.handouts || []).length;
    commit(false);
    return;
  }
  let changed = false;
  if (M.rules && M.rulesAt && !isDM() && S.trNote !== M.rulesAt && rulesDiff(M.rules).length) {
    S.trNote = M.rulesAt;
    bannerToast(
      'Regeln der Runde',
      'Die Spielleitung spielt mit anderen Regeloptionen. Unter «Tisch» siehst du die Unterschiede.'
    );
  }
  const restSeen = nvOwn(P.restBy, S.camp)
    ? P.restBy[S.camp]
    : P.restSeen; /* FC-15: je Raum, sonst holt ein Raumwechsel eine alte Rast nach */
  if (M.rest && M.rest.id !== restSeen && !P.dead && restWaits(M.rest)) {
    /* K-03 (Grossaudit): Kampf läuft noch – die Rast bleibt offen (SL sieht «…») und kommt mit dem Kampfende */
  } else if (M.rest && M.rest.id !== restSeen) {
    S.restWait = '';
    /* von der SL angeordnet: ein eigener Kampf ohne Tisch sperrt sie nicht */
    if (P.localFight && !onlineFight() && typeof RULE_REST === 'object')
      Object.assign(RULE_REST, { id: ch.id, t: Date.now() });
    P.restSeen = M.rest.id;
    P.restBy[S.camp] = M.rest.id;
    if (!P.dead) {
      if (M.rest.kind === 'short') {
        shortRestOpen(ch);
        /* Nutzertest 15.12.: offenes Rastfenster übersteht Neuladen (dieser Tab) */
        if (S.modal === 'srest') srestMark(M.rest.id + '|' + ch.id);
      } else {
        doRest(ch, M.rest.kind, true);
        /* NT-20: ↶ einer Handlung von vor der Rast brächte alte Zauberplätze und Konzentration zurück */
        for (const k of ['undo', 'redo']) if (S[k]) S[k] = S[k].filter((u) => u.id !== ch.id);
        if (typeof undoBtnsRefresh === 'function') undoBtnsRefresh();
      }
      /* Meldung nur, wenn kein Rast-Fenster offen ist (das Fenster sagt es schon) */
      if (S.modal !== 'srest')
        bannerToast(
          M.rest.kind === 'long' ? 'Lange Rast' : 'Kurze Rast',
          'Die Spielleitung hat für alle eine Rast eingelegt.'
        );
    }
    changed = true;
  } else if (M.rest && M.rest.kind === 'short' && !srestResumed && !S.modal && !P.dead) {
    srestResumed = true;
    if (srestMark() === M.rest.id + '|' + ch.id) shortRestOpen(ch);
  }
  P.gifts = P.gifts || [];
  for (const g of M.gifts || []) {
    if (P.gifts.includes(g.id)) continue;
    P.gifts.push(g.id);
    changed = true;
    if ((g.to !== 'all' && g.to !== UID) || g.from === UID) continue;
    if (g.t < P.camps[S.camp]) continue;
    const got = [];
    if (+g.xp) {
      const x0 = +ch.xp || 0;
      ch.xp = x0 + +g.xp;
      got.push(g.xp + ' EP');
      const up = xpCrossed(ch, x0);
      if (up) got.push('Stufe ' + up + ' erreicht – «⬆ Stufenaufstieg» im Bogen unter «Rast · ⋯»');
    }
    if (+g.gm) {
      const co = coinsOf(ch);
      co.gm = (+co.gm || 0) + +g.gm;
      got.push(g.gm + ' GM');
    }
    if (g.item && typeof advItemLearn === 'function') advItemLearn(g.item, g.def, true);
    if (g.item && ownKey(MAGIC_ITEMS, g.item)) {
      ch.items = ch.items || [];
      ch.items.push(itemNew(g.item, 1));
      got.push(MAGIC_ITEMS[g.item].name);
    }
    if (g.text) {
      ch.inv = ch.inv || [];
      /* NT-21: je Zeile ein Eintrag; «Sieg über …» ist eine Notiz zur Erfahrung, kein Gegenstand */
      const lines = String(g.text)
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
      for (const n of lines) if (!/^Sieg über /.test(n)) ch.inv.push({ n, qty: 1, kg: 0 });
      got.push(...lines);
    }
    if (g.insp === true) {
      if (!ch.play.insp) {
        ch.play.insp = true;
        got.push('Heldeninspiration');
      } else
        got.push('Heldeninspiration – du hast schon eine; du darfst sie nach den Regeln einem anderen Helden geben');
    }
    if (got.length) {
      bannerToast('Beute erhalten', got.join(', '));
      /* nur in den Verlauf: die Meldung «Beute erhalten» steht schon da */
      pushLog({ label: 'Von der Spielleitung', total: '✦', detail: got.join(', '), quiet: true });
    }
  }
  const nho = (M.handouts || []).length;
  if (nho > (P.hoSeen || 0)) {
    const last = M.handouts[nho - 1];
    if (last) bannerToast('Neues Handout', last.title || '');
    P.hoSeen = nho;
    changed = true;
  }
  if (changed) commit(S.view !== 'camp');
}

/* ---------- Rast (gemeinsam für Knopf und Spielleitung) ---------- */
/* K-03 (Grossaudit): Eine Gruppenrast im laufenden Kampf verpuffte und galt trotzdem als erhalten. Jetzt wartet sie bis zum
   Kampfende (paintTurn ruft restWaitCheck). Kurz nach dem Verbinden ist der Kampfstand noch unterwegs: so lange auch warten. */
function restWaits(rest) {
  if (!rule('restcombat')) return false;
  const fight = onlineFight(),
    early = !S.combat && typeof netSettled === 'function' && !netSettled();
  if (!fight && !early) return false;
  if (fight && S.restWait !== rest.id)
    bannerToast(
      rest.kind === 'long' ? 'Lange Rast folgt' : 'Kurze Rast folgt',
      'Der Kampf läuft noch. Sobald die SL ihn beendet, bekommst du die Rast.'
    );
  if (early) setTimeout(restWaitCheck, 5000);
  S.restWait = rest.id;
  return true;
}
function restWaitCheck() {
  if (!S.restWait || onlineFight()) return;
  S.restWait = '';
  applyMeta();
}
let srestResumed = false;
function srestMark(v) {
  const k = 'hb_open_srest_' + S.camp;
  try {
    if (v === undefined) return sessionStorage.getItem(k) || '';
    if (v) sessionStorage.setItem(k, v);
    else sessionStorage.removeItem(k);
  } catch (e) {}
  return '';
}
function doRest(ch, kind, silent, fromDialog) {
  if (!ch || S.chars[ch.id] !== ch || ch.play.dead || !['short', 'long'].includes(kind)) return false;
  const c = derive(ch, S.hb);
  const P = ch.play;
  if (!fromDialog && typeof restGate === 'function' && !restGate(ch, kind)) return;
  if (S.sr?.owner === ch) {
    S.sr = null;
    srestMark('');
    if (S.modal === 'srest') {
      S.modal = null;
      $('#modal').hidden = true;
    }
  }
  delete P.hxForms;
  /* Wandelgestalt (Erweiterung) endet mit jeder Rast */ delete P.runeUse; /* Runenaktivierungen je Rune (MA68-09) */
  const ro = c.optSets.find((o) => o.key === 'runes');
  if (ro) {
    const old = ro.active,
      plan = ro.plan;
    let chosen = old;
    if (kind === 'long') chosen = plan;
    else if (ro.lvl >= 9 && old.length === plan.length && old.filter((k) => !plan.includes(k)).length <= 1)
      chosen = plan;
    P.runeActive = chosen.slice();
    if (kind === 'long' || chosen === plan) delete P.runePlan;
  }
  for (const k of ['maCore', 'maShield', 'maSuit', 'maRocket', 'rksturm', 'rktitan', 'urhaut', 'urbestie', 'hxFace'])
    if (P.fx?.[k]) fxSet(P, k, false);
  delete P.turn; /* nach einer Rast ist auch die Reaktion wieder frei */
  if (kind === 'long') {
    if (typeof hitDiscardStale === 'function' && ch === cur()) hitDiscardStale(true); /* R1-03 */
    if (P.conc) endConc(P);
    if (P.hp === 0 || P.condDown) wakeUp(P);
    /* Nutzertest 15.12.: nach acht Stunden liegt niemand mehr am Boden */
    if (Array.isArray(P.condManual) && P.condManual.includes('prone')) {
      P.condManual = P.condManual.filter((k) => k !== 'prone');
      condRebuild(P);
    }
    delete P.hpAid; /* Beistand hält 8 Stunden */
    P.hp = c.hpMax;
    P.temp = 0;
    P.hdUsed = 0;
    P.hdBy = {};
    P.relRage = 0;
    P.stable = false;
    P.ws = null;
    delete P.wsLeft;
    P.fxDur = {};
    P.fxSrc = {};
    P.localFight = false;
    delete P.hxFast;
    delete P.hxCore;
    delete P.hxGrab;
    P.slots = {};
    P.pact = 0;
    P.res = {};
    c.res.forEach((r) => {
      if (r.build) P.res[r.k] = r.max;
    });
    /* Aufbauressourcen verfallen */ P.ds = [0, 0];
    P.exh = Math.max(0, (+P.exh || 0) - 1);
    P.raging = false;
    P.conc = null;
    P.fx = {};
    if (P.mageCast) {
      ch.mageArmor = false;
      delete P.mageCast;
    }
    if (ch.species === 'human') P.insp = true;
    (ch.comps || []).forEach((x) => {
      x.hp = compStat(c, x).hpMax;
    });
    P.hp = derive(ch, S.hb).hpMax;
    pushLog({
      cid: ch.id,
      label: 'Lange Rast',
      total: '✓',
      detail: 'TP, Trefferwürfel, Zauberplätze und Ressourcen zurückgesetzt'
    });
  } else {
    if (['hxm_read', 'hxm_field'].includes(P.conc?.id)) endConc(P);
    wsTick(ch, 600);
    if (P.fx?.wings) fxSet(P, 'wings', false);
    P.pact = 0;
    P.relRage = 0;
    c.res.forEach((r) => {
      if (r.build) P.res[r.k] = r.max;
      else if (r.reset === 'short') P.res[r.k] = 0;
      else if (r.note && P.res[r.k]) P.res[r.k] = Math.max(0, P.res[r.k] - 1);
    });
    const tired = c.lv('ran') >= 10 && (+P.exh || 0) > 0;
    if (tired) P.exh = P.exh - 1;
    pushLog({
      cid: ch.id,
      label: 'Kurze Rast',
      total: '✓',
      detail:
        'Ressourcen der kurzen Rast (und Paktplätze) sind zurück.' + (tired ? ' Unermüdlich: Erschöpfung −1.' : '')
    });
    if (typeof myzelRest === 'function') myzelRest(ch, c);
  }
  delete P.bwPay; /* Blutpreis-Zähler der Blutstillung (PO 27.12.) */
  if (ch === cur() && typeof vfxRest === 'function') vfxRest(kind);
  commitChar(ch);
  return true;
}

/* ---------- Erfahrung & Stufenaufstieg ---------- */
/* Nutzertest 15.12.: Der Hinweis stand nur unter «Werte» – beim Überschreiten der Schwelle sagt die App es direkt */
function xpCrossed(ch, before) {
  const L = derive(ch, S.hb).level;
  const nx = XP_LV[L] ?? null;
  return nx != null && before < nx && (+ch.xp || 0) >= nx ? L + 1 : 0;
}
function xpLine(c) {
  const ch = c.char;
  const xp = +ch.xp || 0;
  const L = c.level;
  const nx = XP_LV[L] ?? null;
  const ready = nx != null && xp >= nx;
  return (
    '<div class="xpline" data-grp="werte"><span>EP <b>' +
    xp.toLocaleString('de-CH') +
    '</b>' +
    (nx != null ? ' / ' + nx.toLocaleString('de-CH') + ' für Stufe ' + (L + 1) : ' · Höchststufe') +
    '</span><input type="number" id="xpAdd" min="0" placeholder="EP" aria-label="Erfahrungspunkte hinzufügen"><button class="btn sm ghost" data-act="xpAdd">Hinzufügen</button>' +
    (L < 20
      ? '<button class="btn sm' +
        (ready ? ' glowbtn' : ' ghost') +
        '" data-act="lvlUp">Stufenaufstieg' +
        (ready ? ' möglich!' : '') +
        '</button>'
      : '') +
    '</div>'
  );
}

/* ---------- Klassenoptionen einsetzen (Runen, Riten, Flüche, Module) ---------- */
const OPT_RES = { runes: 'rune', rites: 'blood', curses: null, modules: 'cells' };
function optCost(key, text) {
  if (key === 'runes') return /Aktivierung/.test(text) ? 1 : 0;
  const m = /(\d+)\s+(?:Blutladung|Blutladungen|Zelle|Zellen)/.exec(text);
  return m ? +m[1] : 0;
}
function optDice(key, text, c, lvl) {
  const die = RW_DIE(lvl);
  const out = [];
  const abK = { INT: 'int', KON: 'con', CHA: 'cha' }; /* MA68-08: auch «+ ÜB»; «sinkt um …» ist Schadensminderung */
  let t = text;
  if (key === 'runes') {
    const i = t.indexOf('Aktivierung');
    if (i < 0) return [];
    t = t.slice(i);
  }
  const modOf = (k) =>
    !k ? '' : k === 'ÜB' ? '+' + c.pb : (c.mod[abK[k.slice(0, 3)]] >= 0 ? '+' : '') + c.mod[abK[k.slice(0, 3)]];
  const kind = (i) =>
    /sinkt um\s*$/.test(t.slice(Math.max(0, i - 25), i))
      ? 'Schadensminderung'
      : /TP|heil|temporäre/.test(t.slice(i, i + 70))
        ? 'TP'
        : /Schaden|schaden/.test(t.slice(i, i + 70))
          ? 'Schaden'
          : 'Wurf';
  const re =
    /(\d+)\s+(?:Runen|Blut|Fluch)würfel(?:\s*\+\s*(INT-Mod|KON-Mod|CHA-Mod|ÜB))?|(\d+W\d+)(?:\s*\+\s*(INT-Mod|KON-Mod|CHA-Mod|ÜB))?/g;
  let m;
  while ((m = re.exec(t))) {
    if (t[m.index - 1] === '+' || /^\s*pro zusätzlich/.test(t.slice(m.index + m[0].length))) continue;
    if (/^\s*(?:von|abzieh)/.test(t.slice(m.index + m[0].length))) {
      out.push({ expr: m[1] ? m[1] + die : m[3], what: 'Abzug' });
      continue;
    }
    out.push({ expr: m[1] ? m[1] + die + modOf(m[2]) : m[3] + modOf(m[4]), what: kind(m.index) });
  }
  return out.slice(0, 2);
}
/* Meisterklinge (Fluchklinge 18): ein kritischer Treffer löst zusätzlich einen Fluch aus, auch wenn im Zug schon einer lief */
const fkCritCurse = (ch, c) =>
  c.lv('fk') >= 18 && c.subOf('fk') === 'blade' && S.dp?.cid === ch.id && !!S.dp.crit && !onceUsed(ch, 'fkcrit');
/* Aktionsliste und Ausführung teilen sich dieselbe Kostenprüfung. */
function optActive(o) {
  return ['runes', 'modules'].includes(o.key) ? o.active : o.use || o.chosen;
}
function optInfo(ch, c, o, it) {
  const key = o.key,
    k = it.k,
    P = ch.play;
  let cost = optCost(key, it.text),
    rk = OPT_RES[key],
    act = optAct(key, it.text),
    dice = optDice(key, it.text, c, o.lvl),
    special = false;
  if (key === 'modules') {
    if (k === 'kern') {
      rk = 'makern';
      cost = 1;
      act = 'b';
      special = true;
    } else if (cost) {
      if (P.fx?.maCore) cost = Math.max(0, cost - 1);
      if (o.lvl >= 18 && c.subOf('ma') === 'field' && !inFight(ch)) cost = 0;
      special = true;
    }
    if (['optik', 'schock'].includes(k)) act = 'f';
  }
  if (key === 'curses') {
    if (k === 'offenbarung') return { available: false };
    if (k === 'vergeltung') {
      rk = 'fkverg';
      cost = 1;
      act = 'r';
    } else {
      rk = null;
      cost = 0;
      act = 'f';
    }
    special = true;
  }
  if (key === 'runes' && k === 'ewig') return { available: false };
  const r = rk && c.res.find((x) => x.k === rk),
    used = r ? validResUsed(P, rk, r.max) : null;
  let left = r ? (used === null ? 0 : Math.max(0, r.max - used)) : null,
    empty = !!(rk && cost && (!r || used === null || cost > left));
  if (key === 'runes' && cost) {
    const per = runeUses(c, o, k),
      u = Number(P.runeUse?.[k] ?? 0);
    if (!Number.isInteger(u) || u < 0 || u >= per) empty = true;
  }
  if (
    key === 'curses' &&
    k !== 'vergeltung' &&
    !fkCritCurse(ch, c) &&
    (onceUsed(ch, 'fkcurse') || (onceUsed(ch, 'xd_fkmark') && !(c.lv('fk') >= 3 && c.subOf('fk') === 'judge')))
  )
    empty = true;
  return { available: !!(cost || dice.length || special), cost, rk, act, dice, r, used, left, empty };
}
function optBlock(c) {
  const sets = (c.optSets || []).filter(
    (o) => ((o.use || o.chosen).length || o.key === 'modules') && OPT_RES.hasOwnProperty(o.key)
  );
  if (!sets.length) return '';
  const P = c.char.play;
  return (
    '<section class="blk" id="optBlk" data-grp="faehig kampf"><h2>Klassenoptionen <small>antippen zum Einsetzen – verbraucht Ressourcen und würfelt</small></h2>' +
    sets
      .map((o) => {
        const rk = OPT_RES[o.key];
        const r = rk && c.res.find((x) => x.k === rk);
        const left = r ? r.max - (+P.res[rk] || 0) : null;
        const isRune = o.key === 'runes',
          swap = o.key === 'modules',
          chips = (keys, on, act) =>
            '<div class="chips optplan">' +
            keys
              .map(
                (k) =>
                  '<button class="chip' +
                  (on.includes(k) ? ' on' : '') +
                  '" aria-pressed="' +
                  on.includes(k) +
                  '" data-act="' +
                  act +
                  '" data-arg="' +
                  esc(k) +
                  '">' +
                  (on.includes(k) ? '✓ ' : '') +
                  esc(o.items.find((i) => i.k === k).name) +
                  '</button>'
              )
              .join('') +
            '</div>';
        const plan = isRune
          ? '<p class="hint">Aktiv: ' +
            o.active.length +
            ' / ' +
            o.limit +
            ' · Geplante Auswahl für die nächste Rast. ' +
            (o.lvl >= 9 ? 'Kurze Rast: höchstens eine Option tauschen.' : 'Wechsel erst bei langer Rast.') +
            '</p>' +
            chips(o.use, o.plan, 'runePlan') +
            '<p class="hint">Jetzt aktiv: ' +
            esc(o.active.map((k) => o.items.find((i) => i.k === k).name).join(', ') || 'keine') +
            '</p>'
          : swap && !inFight(c.char)
            ? '<details class="modswap dmd" data-k="modswap"' +
              ((S.dmOpen?.modswap ?? o.use.length < o.limit) ? ' open' : '') +
              '><summary>Neu bestücken (nach jeder Rast): ' +
              o.use.length +
              ' / ' +
              o.limit +
              '</summary>' +
              chips(
                o.items.filter((x) => x.min <= o.lvl).map((x) => x.k),
                o.use,
                'moduleSet'
              ) +
              '</details>'
            : '';
        return (
          '<h3>' +
          o.label +
          (r ? ' <small>' + r.n + ': ' + left + ' / ' + r.max + '</small>' : '') +
          '</h3>' +
          plan +
          '<div class="optuse">' +
          optActive(o)
            .map((k) => {
              const it = o.items.find((x) => x.k === k),
                i = optInfo(c.char, c, o, it);
              return (
                '<div class="ou"><div><b>' +
                esc(it.name) +
                '</b><small>' +
                esc(it.text) +
                '</small></div><div class="chips">' +
                (isRune && k === 'ewig'
                  ? '<span class="hint">Bei drohenden 0 TP: SL-Bestätigung im Schadensablauf</span>'
                  : i.available
                    ? '<button class="btn sm optinvoke"' +
                      (i.empty ? ' disabled' : '') +
                      ' data-act="optUse" data-set="' +
                      esc(o.key) +
                      '" data-arg="' +
                      esc(k) +
                      '">Einsetzen' +
                      (i.cost ? ' (' + i.cost + ')' : '') +
                      '</button>'
                    : '<span class="hint" style="margin:0">dauerhaft aktiv</span>') +
                '</div></div>'
              );
            })
            .join('') +
          '</div>'
        );
      })
      .join('') +
    '</section>'
  );
}
/* Aktionsart einer Option aus ihrer Aktivierungsklausel (nicht aus dem ganzen Text – MA68-10) */
function optAct(key, text) {
  if (key === 'runes') {
    const m = /Aktivierung\s*(\([^)]*\))?/.exec(text);
    return m && m[1] ? featureCost(m[1]) : 'f';
  }
  const m = /(?:^|[.:]\s*)([^.:]*\d+\s+(?:Blutladung|Blutladungen|Zelle|Zellen)[^:.]*):/.exec(text);
  if (m) return featureCost(m[1]);
  return featureCost(text.replace(/^[^:]*(?:Solange|Immer) aktiv:[^.]*\./, ''));
}
/* NT-105 (Nutzertest 25.12.): Runen und Module mit Rettungswurf oder Schaden gehen wie Zauber an die SL (vorher nur Text).
   half/type = Schaden mit Rettungswurf, conds/fx = Zustand; ohne ab = direkter Schaden am Angreifer */
const OPT_FOE = {
  donner: {
    ab: 'KON',
    type: 'Schall',
    half: true,
    areaMax: 25,
    tail: 'Bei Misserfolg wird das Ziel 3 m weggestossen.'
  },
  flamme: { ab: 'GES', type: 'Feuer', half: true, areaMax: 25 },
  tesla: { ab: 'GES', type: 'Blitz', half: true, areaMax: 25 },
  gravitation: {
    ab: 'STÄ',
    type: 'Wucht',
    half: true,
    areaMax: 25,
    tail: 'Bei Misserfolg festgesetzt bis zum Ende deines nächsten Zuges.'
  },
  bann: { ab: 'STÄ', conds: [], fx: 'Bewegungsrate 0 bis zum Ende deines nächsten Zuges', dur: 'end' },
  bindung: { ab: 'WEI', conds: ['restrained'], fx: '1 Minute, Wiederholung am Ende jedes Zuges', dur: 'min' },
  haft: { ab: 'GES', conds: ['restrained'], fx: 'bis zum Ende ihres nächsten Zuges', dur: 'tgt', areaMax: 25 },
  blend: { ab: 'KON', conds: ['blinded'], fx: 'bis zum Ende deines nächsten Zuges', dur: 'end', areaMax: 25 },
  schweigen: {
    ab: 'CHA',
    conds: [],
    fx: 'keine Zauber mit verbaler Komponente bis zum Ende seines nächsten Zuges',
    dur: 'tgt'
  },
  angst: { ab: 'WEI', conds: ['frightened'], fx: 'bis zum Ende seines nächsten Zuges', dur: 'tgt' },
  fesseln: { ab: 'STÄ', conds: ['restrained'], fx: 'bis zum Ende seines nächsten Zuges', dur: 'tgt' },
  frost: { type: 'Kälte' },
  glut: { type: 'Feuer' },
  echo: { type: 'Nekrotisch' },
  vergeltung: { type: 'Nekrotisch' }
};
/* Ein Weg für Knopf und Zugleiste (MA68-05/06/07/09): nur gewählte, freigeschaltete Optionen; erst alles prüfen,
   dann Aktion und Ressource verbuchen; jede Rune einzeln einmal pro kurzer Rast (ab Stufe 20 zweimal) */
/* Hinweis beim gewählten Gegner für alle sichtbar, ohne Rettungswurf */
function foeNote(ch, name, left = 1, key = S.tgt) {
  if (!onlineFight() || !slFoes().some((x) => x.key === key)) return false;
  const all = S.combat.effects || [],
    src = 'p:' + UID;
  return (
    effSave({
      effects: all
        .filter((e) => !(e.name === name && e.src === src && e.tgt === key))
        .concat([{ id: effUid(), name, src, tgt: key, left, at: 'start', t: Date.now() }]),
      log: clog(S.combat, ch.name + ': ' + name + ' auf ' + partName(key))
    }) !== false
  );
}
/* Wirkung eines Fluchs: ab 11 zuerst der Fluchwürfel (Doppelfluch), dann Rettungswurf an die SL oder Hinweis beim Gegner.
   Beim Bannrichter ersetzt der Fluch die Marke nicht, dort gibt es keinen Ausgleichswürfel. */
function curseGo(ch, c, o, it, k, gratis) {
  const x = OPT_FOE[k],
    die = RW_DIE(o.lvl),
    note = {
      schwaeche: 'Fluch der Schwäche: −1' + die + ' auf seine Schadenswürfe',
      stolpern: 'Fluch des Stolperns: halbe Bewegungsrate, keine Gelegenheitsangriffe',
      verwundbar: 'Fluch der Verwundbarkeit: nächster Angriff eines Verbündeten mit Vorteil'
    }[k],
    go = () => {
      if (o.lvl >= 3 && c.subOf('fk') === 'dornen')
        foeNote(ch, 'Widerhaken: kommt nicht weiter als 3 m von ' + ch.name + ' weg');
      if (x?.ab && onlineFight()) {
        const dc = (c.classDC.find((y) => y[0] === 'Fluch-SG') || [0, 8 + c.pb + c.mod.int])[1];
        saveCond({ label: it.name, cid: ch.id, dc, ...x });
      } else if (note) foeNote(ch, note);
    };
  /* Audit 27.12.: Im Trefferfenster bekam der Bannrichter den Würfel zusätzlich zur vollen Marke, ausserhalb nicht */
  if (o.lvl < 11 || gratis || c.subOf('fk') === 'judge') return go();
  rollDmg('1' + die, 'Doppelfluch: nekrotisch');
  const n = Number(S.log[0]?.total) || 0;
  if (n > 0 && onlineFight() && S.tgt && slFoes().some((y) => y.key === S.tgt))
    applyPrompt(S.tgt, n, 'Doppelfluch', '', go, null, 'Nekrotisch');
  else go();
}
/* Rune oder Modul mit Rettungswurf: Zustand oder Schaden wie bei Zaubern an die SL */
function optFoe(ch, c, o, it, k, key, dice) {
  const x = OPT_FOE[k],
    sg = { runes: 'Runen-SG', modules: 'Geräte-SG', curses: 'Fluch-SG' }[key],
    dc = (c.classDC.find((y) => y[0] === sg) || [0, 8 + c.pb + c.mod.int])[1];
  if (x.conds) return saveCond({ label: it.name, cid: ch.id, dc, ...x });
  /* Überdruck (Maschinist 9): einmal pro Zug INT zum Schaden eines Moduls */
  const press = key === 'modules' && o.lvl >= 9 && c.mod.int > 0 && !onceUsed(ch, 'ma_press');
  if (press) onceMark(ch, 'ma_press');
  saveDmg({ label: it.name, expr: dice[0].expr + (press ? '+' + c.mod.int : ''), dc, ...x });
}
/* Verfehlt: Eine Rune, die einen Treffer braucht, bleibt dir */
function optBack(ch, i, k) {
  const P = ch.play;
  if (!i.cost) return;
  P.res[i.rk] = Math.max(0, (+P.res[i.rk] || 0) - i.cost);
  P.runeUse = Object.assign({}, P.runeUse, { [k]: Math.max(0, (+P.runeUse?.[k] || 0) - 1) });
  commitChar(ch, false);
}
function optUse(ch, key, k, paid) {
  if (!ch || cur() !== ch || S.chars[ch.id] !== ch || outgoingResolutionOpen() || specialSpellLive()) return false;
  const c = derive(ch, S.hb);
  const o = (c.optSets || []).find((x) => x.key === key);
  if (!o) return false;
  const it = o.items.find((x) => x.k === k);
  if (!it) return false;
  const no = (why) => {
    pushLog({ label: it.name, total: '✗', detail: why });
    return false;
  };
  if (!(o.use || o.chosen).includes(k) || ((+it.min || 0) > o.lvl && !(o.granted || []).includes(k)))
    return no('Nicht gewählt oder noch nicht freigeschaltet.');
  if (!optActive(o).includes(k)) return no('Bekannt, aber nicht aktiv.');
  const i = optInfo(ch, c, o, it),
    P = ch.play;
  if (!i.available || i.empty) return no('Keine verfügbare Aktivierung.');
  if (i.act === 'f' && canAct(ch) && !ruleGate(ch, it.name + ': ' + canAct(ch), null, true)) return false;
  /* PO 3.12.: Auslöser-Rückfragen bei Flüchen und Modulen entfallen – wer antippt, meldet den Auslöser. «Ein Fluchmarken-Effekt
     pro Zug» zählt die App selbst, statt danach zu fragen. */
  if (!paid && !tSpend(ch, i.act, it.name)) return false;
  if (i.r && i.cost) P.res[i.rk] = i.used + i.cost;
  if (key === 'runes' && i.cost) {
    P.runeUse = Object.assign({}, P.runeUse);
    P.runeUse[k] = Number(P.runeUse[k] ?? 0) + 1;
  }
  const gratis = key === 'curses' && k !== 'vergeltung' && fkCritCurse(ch, c);
  if (gratis) onceMark(ch, 'fkcrit');
  else if (key === 'curses' && k !== 'vergeltung') {
    onceMark(ch, 'fkcurse');
    /* Bannrichter (PO 26.12.): Der Fluch ersetzt den Fluchschaden nicht */
    if (!(o.lvl >= 3 && c.subOf('fk') === 'judge')) onceMark(ch, 'xd_fkmark');
  }
  pushLog({
    label: it.name + ' eingesetzt',
    total: '✦',
    detail:
      (i.cost ? i.cost + ' Nutzung(en)/Ressourcen verbraucht · ' : '') + it.text + ' · SL bestätigt Ziel und Auslöser.',
    share: true
  });
  if (key === 'runes' && o.lvl >= 6 && c.subOf('rk') === 'war' && RUNES[k]?.[1] === 'Waffe')
    turnSt(ch).runeOver = S.tgt || '-';
  const personal = (expr, kind, label) => {
    const r = rollExpr(expr);
    if (!r.invalid) {
      const n = Math.max(0, r.total);
      if (kind === 'temp') P.temp = Math.max(+P.temp || 0, n);
      else if (n) hpChange(ch, 'heal', n);
      pushLog({
        cid: ch.id,
        label,
        total: n,
        detail: r.detail + (kind === 'temp' ? ' · temporäre TP (nicht kumulativ)' : ' · Heilung'),
        share: true
      });
    }
  };
  if (key === 'runes' && k === 'leben')
    personal('2' + RW_DIE(o.lvl) + (c.mod.int >= 0 ? '+' : '') + c.mod.int, 'heal', it.name);
  else if (key === 'rites' && k === 'ruestung')
    personal('2' + RW_DIE(o.lvl) + (c.mod.con >= 0 ? '+' : '') + c.mod.con, 'temp', it.name);
  else if (key === 'modules' && k === 'kern') fxSet(P, 'maCore', true);
  else if (key === 'modules' && k === 'schild') fxSet(P, 'maShield', true);
  else if (key === 'modules' && k === 'impuls') turnSt(ch).maImpulse = true;
  else if (key === 'modules' && k === 'optik') turnSt(ch).maOptik = true;
  else if (key === 'modules' && k === 'rakete') fxSet(P, 'maRocket', true);
  else if (key === 'runes' && k === 'titan') fxSet(P, 'rktitan', true);
  else if (key === 'modules' && k === 'daempfer') {
    const mod = c.mod.int + (o.lvl >= 10 && c.subOf('ma') === 'combat' ? o.lvl : 0);
    /* NT-107: bei offener Schadensfrage gleich abziehen (wie «Angriffe abwehren») */
    const less = rollDmg('1W10' + (mod >= 0 ? '+' : '') + mod, it.name + ': Schadensminderung (SL)');
    if (typeof hitLess === 'function') hitLess(less, it.name);
  } else if (key === 'modules' && k === 'reparatur') {
    tLog(
      it.name,
      'SL: Wähle entweder Heilung für Objekt/Konstrukt oder temporäre TP einer gerüsteten Kreatur; nur einen Betrag verwenden.'
    );
    i.dice.forEach((d) => rollDmg(d.expr, it.name + ': ' + d.what));
  } else if (key === 'modules' && k === 'schock') {
    /* NT-106: Die Zelle nimmt nur die Reaktion; der Blitzschaden steckt im waffenlosen Schlag selbst */
  } else if (key === 'curses' && k !== 'vergeltung') {
    commitChar(ch);
    const go = () => curseGo(ch, c, o, it, k, gratis);
    /* Audit 27.12. (k5, hoch): Ein Fluch gehört zum Treffer. Lag das Trefferfenster offen, überschrieb der Rettungswurf es,
       und der ganze Treffer war weg. Der Fluch wartet jetzt, bis der Schaden gewürfelt ist. */
    const d = S.dp;
    if (d && d.cid === ch.id && !d.fumble) {
      const vor = d.then;
      d.then = (tgt) => {
        if (vor) vor(tgt);
        if (tgt) S.tgt = tgt;
        go();
      };
      d.curse = (d.curse ? d.curse + ', ' : '') + it.name;
      d.xd = (d.xd || []).filter((x) => x !== 'fkmark' || gratis || (o.lvl >= 3 && c.subOf('fk') === 'judge'));
      renderDmgPrompt();
      bannerToast(it.name, 'Vorgemerkt. Würfle zuerst den Schaden, danach wirkt der Fluch.');
    } else go();
  } else if (key === 'runes' && k === 'glut' && S.dp?.cid === ch.id && !S.dp.fumble) {
    /* PO 27.12.: Glutrune als sofortiger Schaden, gleich im selben Wurf wie der Treffer */
    const d = S.dp;
    d.runeHit = { n: (d.runeHit?.n || 0) + 2, s: +RW_DIE(o.lvl).slice(1), tag: 'Glutrune (Feuer)', ty: 'Feuer' };
    d.curse = (d.curse ? d.curse + ', ' : '') + it.name;
    (d.back = d.back || []).push(() => optBack(ch, i, k));
    commitChar(ch, false);
    renderDmgPrompt();
    bannerToast(it.name, 'Vorgemerkt. Der Feuerschaden kommt zum Treffer dazu.');
  } else if (OPT_FOE[k]?.ab && onlineFight() && S.dp?.cid === ch.id && !S.dp.fumble && RUNES[k]?.[1] === 'Waffe') {
    /* Audit 27.12.: Bann-, Donner- und Bindungsrune löschten das offene Trefferfenster samt Treffer. Sie warten wie Flüche. */
    const d = S.dp,
      vor = d.then,
      i2 = i.dice.slice();
    d.then = (tgt) => {
      if (vor) vor(tgt);
      if (tgt) S.tgt = tgt;
      optFoe(ch, c, o, it, k, key, i2);
    };
    d.curse = (d.curse ? d.curse + ', ' : '') + it.name;
    /* verfehlt: die Rune brauchte einen Treffer und bleibt dir */
    (d.back = d.back || []).push(() => key === 'runes' && optBack(ch, i, k));
    commitChar(ch, false);
    renderDmgPrompt();
    bannerToast(it.name, 'Vorgemerkt. Würfle zuerst den Schaden, danach wirkt die Rune.');
  } else if (OPT_FOE[k]?.ab && onlineFight()) {
    commitChar(ch);
    optFoe(ch, c, o, it, k, key, i.dice);
  } else if (OPT_FOE[k] && i.dice.length === 1 && typeof onlineFight === 'function' && onlineFight()) {
    /* NT-100 (Nutzertest 25.12.): Der Schaden stand nur im Verlauf – jetzt geht er wie jeder andere an die SL. Angreifer ist,
       wer am Zug ist; sonst das gewählte Ziel, sonst fragt die App. */
    const r = rollExpr(i.dice[0].expr),
      n = r.invalid ? 0 : Math.max(0, r.total);
    if (n) {
      pushLog({
        label: it.name + ': Schaden',
        groups: r.groups,
        total: n,
        detail: r.detail + ' · ' + OPT_FOE[k].type,
        cid: ch.id
      });
      const npc = (x) => typeof x === 'string' && order().some((o2) => o2.key === x && o2.npc && !o2.ally),
        to = [S.combat.turn, S.tgt].find(npc),
        go = (x) => x && applyPrompt(x, n, it.name, '', null, null, OPT_FOE[k].type);
      if (to) go(to);
      else dmgTgtAsk(it.name + ': ' + n + ' Schaden', go, { rolled: true });
    }
  } else {
    let less;
    i.dice.forEach((d) => (less = rollDmg(d.expr, it.name + ': ' + d.what)));
    /* PO 27.12.: Geteilter Schutz (Wächterrunen 6) – ohne eigenen offenen Treffer geht der Abzug an einen Mitspieler */
    if (k === 'schutz' && key === 'runes' && typeof hitLess === 'function') {
      const own = S.hitPend && S.hitPend.cid === ch.id && !S.hitPend.heal;
      if (own || o.lvl < 6 || c.subOf('rk') !== 'guard' || !hxShield(ch, it.name)) hitLess(less, it.name);
    }
    /* Blutnebel braucht Konzentration */
    if (key === 'rites' && k === 'nebel') {
      if (P.conc) endConc(P);
      P.conc = { id: 'bwnebel', name: 'Blutnebel' };
    }
  }
  if (key === 'runes' && i.cost && o.lvl >= 7)
    personal('1' + RW_DIE(o.lvl) + (c.mod.int >= 0 ? '+' : '') + c.mod.int, 'temp', 'Runenwiderhall');
  commitChar(ch);
  return true;
}

/* ---------- WhatsApp-Einladung ---------- */
function inviteText() {
  return appInviteText();
}
function inviteHtml() {
  const t = encodeURIComponent(inviteText());
  return (
    '<div class="invite"><a class="btn wa" href="https://wa.me/?text=' +
    t +
    '" target="_blank" rel="noopener">Per WhatsApp einladen</a><button class="btn ghost sm" data-act="invCopy">Einladung kopieren</button></div>'
  );
}

/* ---------- Druck ---------- */
function printSheet() {
  try {
    S.view = 'sheet';
    render();
    setTimeout(() => window.print(), 200);
  } catch (e) {
    pushLog({
      label: 'Drucken',
      total: '✗',
      detail: 'Drucken ist in dieser Ansicht nicht möglich. Öffne den Bogen im Browser und drücke Strg+P.'
    });
  }
}

/* ---------- Zusatzaktionen ---------- */
const XA = {
  kitTake: (t, a, p, ch) => {
    ch = ch || cur();
    const [src, i] = String(a).split(':');
    const was = ch ? kitTaken(ch, src) : null;
    /* Nutzertest 15.12.: beim Erschaffen lässt sich ein Fehltipp umschalten (altes Paket heraus, neues hinein) */
    if (!ch || !['cls', 'bg'].includes(src) || (was !== null && (!ch.building || was === String(+i)))) return;
    const k = (kitOptions(ch, src) || [])[+i];
    if (!k) return;
    if (was !== null || kitStale(ch, src)) kitUndo(ch, src); /* PL-03: altes Paket zuerst heraus, keine Verdoppelung */
    kitApply(ch, k);
    ch.startKit = Object.assign({}, ch.startKit && typeof ch.startKit === 'object' ? ch.startKit : {}, {
      [src]: (src === 'cls' ? ch.cls : ch.bg) + ':' + i
    });
    commit();
  },
  kitUndo: (t, a, p, ch) => {
    ch = ch || cur();
    if (!ch || !['cls', 'bg'].includes(a) || !kitStale(ch, a)) return;
    kitUndo(ch, a);
    commit();
  },
  itAtt: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x || !itemDef(x).att) return;
    const c = derive(ch, S.hb),
      reject = (detail) => pushLog({ label: 'Einstimmung', total: '✗', detail });
    if (!x.att) {
      if (!itemEligible(x, ch, c)) return reject('Die benötigte Klasse fehlt.');
      const key = itemAttuneKey(x);
      if (key && itemList(ch).some((i) => i !== x && i.att && itemAttuneKey(i) === key))
        return reject('Du bist bereits auf ein Exemplar dieses Gegenstands eingestimmt.');
      if (attuneCount(ch) >= c.attuneMax) return reject('Einstimmungslimit erreicht (' + c.attuneMax + ').');
    }
    if (
      x.att &&
      itemDef(x).curse &&
      c.attuneState.valid.has(x) &&
      !window.confirm('Ist der Fluch gebrochen?\nOder hat die Spielleitung die Einstimmung ausdrücklich aufgehoben?')
    )
      return;
    x.att = !x.att;
    commitChar(ch);
  },
  itDel: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x) return;
    if (
      itemDef(x).curse &&
      x.att &&
      itemAttuned(x, ch) &&
      !window.confirm('Ist der Fluch gebrochen?\nOder erlaubt die Spielleitung, den Gegenstand abzulegen?')
    )
      return;
    ch.items = (ch.items || []).filter((i) => i.uid !== a);
    commitChar(ch);
  },
  itChgOn: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x) return;
    S.chgEdit = a;
    render();
    const el = document.querySelector('[data-xact="itChgMax"][data-uid="' + CSS.escape(a) + '"]');
    if (el) el.focus();
  },
  itToothHeal: (t, a, p, ch) => {
    if (!ch || ch !== cur() || ch.play.dead || !(ch.play.hp > 0)) return false;
    const x = itemList(ch).find((i) => i.uid === a && i.id === 'fc-hungry-tooth');
    if (!x || x.w === '' || x.w == null || !itemWeaponOK(x, ch, +x.w)) return false;
    const c = derive(ch, S.hb),
      mx = itemUseMax(x, c),
      k = 'hb_it_' + x.uid,
      used = +ch.play.res[k] || 0;
    if (!itemActive(x, ch, c) || !mx || used >= mx) return false;
    if (!window.confirm('SL: Hast du eine feindliche Kreatur mit diesem Dolch auf 0 TP gebracht?')) return false;
    const r = rollExpr('2W8+' + c.level);
    if (r.invalid) return false;
    ch.play.res[k] = used + 1;
    const old = ch.play.hp;
    hpChange(ch, 'heal', r.total);
    pushLog({
      cid: ch.id,
      label: 'Hungriger Zahn: Heilung',
      total: ch.play.hp - old,
      detail: r.detail + ' · TP ' + ch.play.hp + '/' + c.hpMax,
      share: true
    });
    return true;
  },
  itManualUse: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x || !itemDef(x).orig) return;
    const c = derive(ch, S.hb),
      mx = itemUseMax(x, c),
      d = +t.dataset.d;
    if (!itemActive(x, ch, c) || !mx || ![1, -1].includes(d)) return;
    const k = 'hb_it_' + x.uid;
    ch.play.res[k] = Math.max(0, Math.min(mx, (+ch.play.res[k] || 0) + d));
    commitChar(ch);
  },
  itInvoke: (t, a, p, ch) => {
    if (!ch || cur() !== ch || S.chars[ch.id] !== ch || ch.play.dead) return false;
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x) return false;
    const c = derive(ch, S.hb),
      z = itemActionState(x, c);
    if (!z || !z.ok || !itemActive(x, ch, c)) return false;
    if (
      t?.dataset?.itemOwner !== undefined &&
      (t.dataset.itemOwner !== ch.id ||
        Number(t.dataset.itemUsed) !== z.used ||
        t.dataset.itemView !== ITEM_UI_REFS.get(x))
    )
      return false;
    const why = canAct(ch);
    if (why && !ruleGate(ch, why, null, true)) return false;
    if (!window.confirm('SL: ' + z.a.ask)) return false;
    if (z.a.cost && !tSpend(ch, z.a.cost, itemDef(x).name)) return false;
    if (z.a.charge) x.chgU = z.used + 1;
    else ch.play.res[z.k] = z.used + 1;
    const r = z.a.roll ? rollExpr('1W20') : null;
    let detail = z.a.result;
    if (r && r.total === 1) detail = z.a.bad;
    if (r && x.id === 'fc-dead-bell' && r.total >= 2 && r.total <= 3) {
      ch.play.exh = Math.min(6, Math.max(0, Math.floor(Number(ch.play.exh) || 0)) + 1);
      if (ch.play.exh >= 6) fall(ch.play);
      detail += ' · Erschöpfung +1 (Stufe ' + ch.play.exh + ').' + (ch.play.dead ? ' Held verstorben.' : '');
    }
    commitChar(ch);
    pushLog({
      cid: ch.id,
      label: itemDef(x).name,
      total: r ? r.total : z.mx - z.used - 1 + ' / ' + z.mx,
      detail: (r ? r.detail + ' · ' : '') + detail + ' · ' + (z.mx - z.used - 1) + ' / ' + z.mx + ' übrig',
      share: true,
      groups: r?.groups,
      real: r?.real
    });
    return true;
  },
  itDawn: (t, a, p, ch) => {
    if (!ch || cur() !== ch || S.chars[ch.id] !== ch || ch.play.dead) return false;
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x || !dawnItem(x) || itemDef(x).finite) return false;
    const used = Math.min(itemChgMax(x), Math.max(0, Math.floor(+x.chgU || 0)));
    if (
      !used ||
      !window.confirm(
        'SL: Ist seit der letzten Auffrischung ein neuer Morgen angebrochen?\nDann lädt sich der Gegenstand wieder auf.'
      )
    )
      return false;
    const r = x.id === 'fc-arcane-eye' ? rollExpr('1W3') : { total: 1, detail: '1 Ladung' };
    if (r.invalid) return false;
    const n = Math.min(used, r.total);
    x.chgU = used - n;
    commitChar(ch);
    pushLog({
      cid: ch.id,
      label: itemDef(x).name + ': Morgengrauen',
      total: n,
      detail: r.detail + ' · ' + (itemChgMax(x) - x.chgU) + ' / ' + itemChgMax(x) + ' Ladungen'
    });
    return true;
  },
  itChg: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x) return;
    const mx = itemChgMax(x);
    if (!Number.isInteger(mx) || mx <= 0) return;
    const d = +t.dataset.d;
    if (d !== 1 && d !== -1) return;
    const def = itemDef(x);
    if (def.orig && d > 0 && !itemActive(x, ch)) return;
    if (def.finite && d < 0 && +x.chgU >= mx) return;
    const used = Number(x.chgU ?? 0);
    if (!Number.isInteger(used) || used < 0 || used > mx) return;
    const u = Math.max(0, Math.min(mx, used + d));
    if (u === (+x.chgU || 0)) return;
    x.chgU = u;
    commitChar(ch);
    if (d > 0)
      pushLog({
        label: itemDef(x).name + (x.label ? ' (' + x.label + ')' : '') + ': Ladung eingesetzt',
        total: mx - u + ' / ' + mx,
        detail:
          mx - u
            ? 'Noch ' + (mx - u) + (mx - u === 1 ? ' Ladung.' : ' Ladungen.')
            : 'Keine Ladung mehr. Was beim Verbrauch der letzten Ladung passiert, steht beim Gegenstand.',
        share: true
      });
  },
  itQty: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    const d = +t.dataset.d;
    if (!x || !itemDef(x).cons || ![1, -1].includes(d) || itemDef(x).att) return;
    x.qty = Math.max(0, Math.min(9999, Math.max(0, Math.floor(Number(x.qty ?? 1) || 0)) + d));
    if (!x.qty) ch.items = ch.items.filter((i) => i !== x);
    commitChar(ch);
  },
  itUse: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x) return;
    const d = itemDef(x);
    if (!d.cons || d.drink || !(Number(x.qty ?? 1) > 0) || !itemAttuned(x, ch)) return;
    if (d.consumeCost && !tSpend(ch, d.consumeCost, d.name)) return;
    pushLog({
      label: d.name,
      total: '✦',
      detail: d.orig ? 'Wirkung durch die Spielleitung bestätigen.' : d.text,
      share: true
    });
    if (d.sideRoll) rollDmg('1W6', d.name + ': Nebenwirkung');
    if (d.att) {
      ch.items = ch.items.filter((i) => i !== x);
      commitChar(ch);
    } else XA.itQty({ dataset: { d: -1 } }, a, p, ch);
  },
  /* MA68-03/04: ein Weg für alle Knöpfe – zuerst Trank und Bestand, dann Bonusaktion und Handlungsfähigkeit prüfen. */
  itDrink: (t, a, p, ch) => {
    const x = itemList(ch).find((i) => i.uid === a);
    if (!x) return;
    const d = itemDef(x);
    if (!d.drink || !(Number(x.qty ?? 1) > 0) || ch.play.dead) return;
    const give = !!(t && t.dataset && t.dataset.give === '1');
    const c = derive(ch, S.hb);
    const P = ch.play;
    /* Nutzertest 15.12.: Rückfrage vor dem Verbrauch, solange noch nichts gebucht ist */
    if (give && outgoingResolutionOpen()) {
      bannerToast('Offene Auswertung', 'Schliesse den vorherigen Dialog zuerst ab.');
      return;
    }
    if (
      !give &&
      (P.hp == null || P.hp >= c.hpMax) &&
      !confirm('Du hast volle TP. Trank trotzdem trinken?\nEr heilt nichts.')
    )
      return;
    if (typeof tSpend === 'function' && !tSpend(ch, 'b', d.name)) return;
    const r = rollExpr(d.drink);
    if (r.invalid) return;
    if (give) {
      XA.itQty({ dataset: { d: -1 } }, a, p, ch);
      healPrompt(ch, r.total, d.name, false, { allowSelf: false });
      return;
    }
    if (!hpChange(ch, 'heal', r.total)) return;
    pushLog({
      label: d.name,
      total: r.total,
      detail: r.detail + ' · TP jetzt ' + P.hp + '/' + c.hpMax,
      groups: r.groups,
      sides: 4,
      nat: r.total
    });
    XA.itQty({ dataset: { d: -1 } }, a, p, ch);
  },
  invQty: (t, a, p, ch) => {
    const i = Number(a),
      d = Number(t.dataset.d);
    if (a === '' || !Number.isInteger(i) || i < 0 || ![1, -1].includes(d)) return;
    const g = ch.inv[i];
    if (!g) return;
    g.qty = Math.max(0, Math.min(9999, Math.floor(Number(g.qty) || 0) + d));
    commitChar(ch);
  },
  invDel: (t, a, p, ch) => {
    const i = Number(a);
    if (a === '' || !Number.isInteger(i) || i < 0 || i >= ch.inv.length) return;
    ch.inv.splice(i, 1);
    commitChar(ch);
  },
  giveOpen: (t, a) => giveOpenAct(t, a) /* PL-05 */,
  giveGo: (t, a) => giveGoAct(t, a),
  invNew: (t, a, p, ch) => {
    ch.inv = ch.inv || [];
    ch.inv.push({ n: 'Neuer Gegenstand', qty: 1, kg: 0 });
    commit();
  },
  compDel: (t, a, p, ch) => {
    const x = compTarget(t, a, ch);
    if (!x) return false;
    if (compLinked(ch, x)) {
      bannerToast('Begleiter in Initiative', 'Zuerst durch die SL aus der Kampfreihenfolge entfernen.');
      return false;
    }
    ch.comps.splice(Number(a), 1);
    commitChar(ch);
    return true;
  },
  compHp: (t, a, p, ch) => {
    const x = compTarget(t, a, ch),
      mode = t?.dataset?.d,
      n = Number(($('#cHp' + a) || {}).value);
    if (!x || !['dmg', 'heal'].includes(mode) || !Number.isSafeInteger(n) || n <= 0) return false;
    const s = compStat(derive(ch, S.hb), x),
      old = compHpValue(x, s);
    x.hp = mode === 'dmg' ? Math.max(0, old - n) : Math.min(s.hpMax, old + n);
    if (old > 0 && x.hp === 0)
      pushLog({
        cid: ch.id,
        label: s.name,
        total: '0',
        detail: x.t === 'steed' ? 'Das Ross verschwindet, bis du Ross finden erneut wirkst.' : 'Bei 0 TP'
      });
    commitChar(ch);
    return true;
  },
  compInit: (t, a, p, ch) => {
    const x = compTarget(t, a, ch),
      c = S.combat;
    if (!x || !c?.active || !S.camp) return false;
    if (t?.dataset?.compRoom !== undefined && (t.dataset.compRoom !== S.camp || t.dataset.compCombat !== (c.id || '')))
      return false;
    const s = compStat(derive(ch, S.hb), x);
    if (compHpValue(x, s) <= 0 || compLinked(ch, x) || (c.npcs || []).length >= ENC_LIMIT) return false;
    if (compShares(x.t)) {
      const me = order().find((y) => y.key === 'p:' + UID);
      if (!me) {
        bannerToast('Erst deine Initiative', s.name + ' teilt deine Initiative. Würfle zuerst deine eigene.');
        return false;
      }
      const compId = compIdentity(ch, x);
      saveCombat(
        Object.assign({}, c, {
          npcs: (c.npcs || []).concat([
            {
              id: encNewId(),
              name: (s.name + ' (' + ch.name.replace(/^Beispiel:\s*/, '') + ')').slice(0, 200),
              v: me.v,
              dex: me.dex,
              ac: s.ac,
              ally: true,
              after: 'p:' + UID,
              compId,
              compHero: ch.id,
              compOwner: UID || ''
            }
          ]),
          t: Date.now()
        })
      );
      pushLog({
        cid: ch.id,
        label: s.name + ': Initiative',
        total: me.v,
        detail: 'teilt deine Initiative, direkt nach dir'
      });
      commitChar(ch);
      return true;
    }
    const compId = compIdentity(ch, x);
    const b = s.ab ? mod(s.ab.dex) : 0;
    const ev = typeof echtTake === 'function' ? echtTake(20) : null;
    const r = ev ? ev[0] : 1 + Math.floor(rnd() * 20);
    saveCombat(
      Object.assign({}, c, {
        npcs: (c.npcs || []).concat([
          {
            id: encNewId(),
            name: (s.name + ' (' + ch.name.replace(/^Beispiel:\s*/, '') + ')').slice(0, 200),
            v: r + b,
            dex: b,
            ac: s.ac,
            ally: true,
            compId,
            compHero: ch.id,
            compOwner: UID || ''
          }
        ]),
        t: Date.now()
      })
    );
    pushLog({
      cid: ch.id,
      label: s.name + ': Initiative',
      total: r + b,
      detail: 'W20 ' + r + ' ' + sgn(b) + (ev ? ' · echter Würfel' : ''),
      sides: 20,
      nat: r
    });
    commitChar(ch);
    return true;
  },
  xroll: (t) => rawD20(+t.dataset.mod, t.dataset.label, !!t.dataset.atk),
  npcHp: (t, a) => {
    if (!a || !npcCtxOK(t, a)) return false;
    const c = S.combat,
      x = c.npcs.find((y) => y.id === a),
      mode = t?.dataset?.d,
      inp = document.getElementById('nh_' + a),
      n = encInt(inp?.value, 1, 1e6);
    if (!npcKnownHp(x) || !['dmg', 'heal'].includes(mode)) return false;
    if (n === null) {
      /* F2 (Probelauf 7.12.): leeres Feld nicht still übergehen */
      bannerToast(
        'Betrag fehlt',
        'Gib zuerst ein, wie viele TP ' + (mode === 'dmg' ? 'abgezogen' : 'geheilt') + ' werden.'
      );
      if (inp && typeof inp.focus === 'function') inp.focus();
      return false;
    }
    const y = npcHpDelta(x, n, mode),
      dead = y.hp === 0 && x.hp > 0;
    const npcs = c.npcs.map((z) => (z.id === a ? y : z));
    if (
      !hpSaveCombat(
        {
          ...c,
          npcs,
          effects: hxBlightPrune(c, npcs),
          t: Date.now(),
          log: dead ? clog(c, x.name + ' ist besiegt') : c.log
        },
        [{ target: a, kind: mode === 'heal' ? 'heal' : 'delta', value: mode === 'heal' ? n : -n }]
      )
    )
      return false;
    if (dead) pushLog({ label: x.name + ' besiegt', total: '†', detail: 'Auf 0 TP', share: true });
    if (dead) hxBlightDeath(cur(), 'n:' + a, c.effects || []);
    return true;
  },
  grpRest: (t, a) => {
    const me = cur();
    /* K-03 (Grossaudit): vergessenes Kampfende – die Rast kommt dann bei allen, auch hier, mit dem Kampfende an */
    if (onlineFight() && rule('restcombat')) {
      if (
        !confirm(
          'Der Kampf läuft noch. Rast trotzdem geben?\nSie kommt bei allen erst an, wenn du den Kampf beendest. OK = Ja vormerken, Abbrechen = Nein'
        )
      )
        return;
      const id = uidX();
      if (me && dmOut(UID)) {
        me.play.restSeen = id;
        me.play.restBy = Object.assign({}, nvPlain(me.play.restBy) ? me.play.restBy : {}, { [S.camp]: id });
      }
      S.restWait = id;
      saveMeta({ rest: { id, kind: a, t: Date.now() } });
      bannerToast('Rast vorgemerkt', 'Beende den Kampf, dann erhalten alle die Rast.');
      return;
    }
    /* R1-04 (Grossrunde 7.12.): Ein Fehltipp trifft die ganze Gruppe – kurz nachfragen */
    if (
      a === 'long' &&
      !confirm(
        'Lange Rast für die ganze Gruppe?\nTP, Trefferwürfel, Zauberplätze und Ressourcen aller Helden werden zurückgesetzt. OK = Ja rasten, Abbrechen = Nein'
      )
    )
      return;
    if (me && !dmOut(UID) && typeof restGate === 'function' && !restGate(me, a)) return;
    const id = uidX();
    if (me) {
      me.play.restSeen = id;
      me.play.restBy = nvPlain(me.play.restBy) ? me.play.restBy : {};
      me.play.restBy[S.camp] = id;
    }
    saveMeta({ rest: { id, kind: a, t: Date.now() } });
    if (me && !dmOut(UID)) doRest(me, a);
    else
      bannerToast(
        a === 'long' ? 'Lange Rast für alle' : 'Kurze Rast für alle',
        a === 'long'
          ? /* Nutzertest 15.12.: nicht «alle», wenn jemand bei 0 TP liegt – die Übersicht zeigt, wer sie erhalten hat */
            'Die Helden setzen TP, Trefferwürfel und Zauber zurück – ausser wer bei 0 TP liegt. Wer die Rast erhalten hat, siehst du unter «Rast für die ganze Gruppe».'
          : 'Jeder Spieler bekommt die Frage, ob er Trefferwürfel ausgibt.'
      );
  },
  gift: () => {
    const to = $('#gTo').value;
    const g = {
      id: uidX(),
      to,
      from: UID,
      xp: +$('#gXp').value || 0,
      gm: +$('#gGm').value || 0,
      item: $('#gItem').value || '',
      text: ($('#gText').value || '').trim(),
      t: Date.now()
    };
    if (($('#gInsp') || {}).checked) g.insp = true;
    if (!g.xp && !g.gm && !g.item && !g.text && !g.insp) {
      $('#gXp').focus();
      return;
    }
    /* Nutzertest 15.12.: «Alle am Tisch» gibt jedem Helden ein eigenes Stück – ein Gegenstand würde sich vervielfachen */
    const nAll = players().filter(([u, p]) => u !== UID && p && p.char).length;
    if (
      to === 'all' &&
      nAll > 1 &&
      /* Notizen wie «Sieg über …» dürfen an alle; nachgefragt wird bei Gegenstand und Wertsachen aus der Beute */
      /* NT-83: auch wenn der Text nach einem Wechsel nicht mehr buchstabengleich ist, zählt jede enthaltene Wertsache */
      (g.item ||
        (g.text &&
          String(S.gPre?.lootText || '')
            .split(', ')
            .some((x) => x && g.text.includes(x)))) &&
      !confirm(
        'Gegenstand und Notiz an jeden Helden einzeln geben (' +
          nAll +
          '×)?\nNein: nur EP, Gold und Inspiration an alle; den Gegenstand gibst du danach einem Helden.'
      )
    ) {
      S.gKeep = {
        to: '',
        item: g.item,
        text: g.text,
        lootText: S.gPre && S.gPre.lootText
      }; /* bleibt im Formular (loot.js) */
      delete g.item;
      delete g.text;
      bannerToast('Helden wählen', 'Wähle unter «An», wer den Gegenstand bekommt, und tippe nochmals «Verteilen».');
      if (!g.xp && !g.gm && !g.insp) return;
    }
    const def = g.item && typeof advItemDef === 'function' && advItemDef(g.item);
    if (def) g.def = def;
    saveMeta({ gifts: (S.meta.gifts || []).concat([g]).slice(-30) });
    pushLog({
      label: 'Beute verteilt',
      total: '✦',
      detail:
        [
          g.xp && g.xp + ' EP',
          g.gm && g.gm + ' GM',
          g.item && MAGIC_ITEMS[g.item].name,
          (g.text || '').replace(/\n+/g, ', '),
          g.insp && 'Heldeninspiration'
        ]
          .filter(Boolean)
          .join(', ') +
        ' an ' +
        (to === 'all' ? 'alle' : (S.table[to] || {}).char)
    });
  },
  hoAdd: () => {
    const title = ($('#hoT').value || '').trim();
    const text = ($('#hoX').value || '').trim();
    if (!text) {
      $('#hoX').focus();
      return;
    }
    saveMeta({ handouts: (S.meta.handouts || []).concat([{ id: uidX(), title, text, t: Date.now() }]).slice(-20) });
  },
  hoDel: (t, a) => {
    saveMeta({ handouts: (S.meta.handouts || []).filter((x) => x.id !== a) });
  },
  invCopy: async (t) => {
    try {
      await navigator.clipboard.writeText(inviteText());
      t.textContent = 'Kopiert ✓';
    } catch (e) {
      openModal('invite', inviteText());
    }
  },
  xpAdd: (t, a, p, ch) => {
    const n = +$('#xpAdd').value || 0;
    if (!n) {
      $('#xpAdd').focus();
      return;
    }
    ch.xp = Math.max(0, (+ch.xp || 0) + n);
    commit();
  },
  lvlUp: () => {
    S.lu = null;
    lvlUpOpen();
  },
  luCls: (t, a) => {
    if (!luActive(1) || !luClasses(cur()).includes(a) || S.lu.cls === a) return;
    S.lu.cls = a;
    S.lu.roll = null;
    lvlUpOpen();
  },
  luRoll: () => {
    if (!luActive(1) || cur().hpMode !== 'roll' || S.lu.roll) return;
    const C = CLASSES[S.lu.cls];
    const r = 1 + Math.floor(rnd() * C.hd);
    S.lu.roll = r;
    pushLog({ label: 'Trefferpunkte (Stufenaufstieg)', total: r, detail: 'W' + C.hd + ' ' + r, sides: C.hd, nat: r });
    lvlUpOpen();
  },
  luGo: () => lvlUpGo(),
  luMulti: () => {
    if (!luActive(1)) return;
    S.lu = null;
    S.modal = null;
    $('#modal').hidden = true;
    S.view = 'build';
    S.step = 0;
    render();
    setTimeout(() => {
      const el = document.getElementById('a-multi');
      if (el) el.scrollIntoView({ block: 'start' });
    }, 50);
  },
  optUse: (t, a, p, ch) => optUse(ch, t.dataset.set, a),
  moduleSet: (t, a, p, ch) => {
    if (!ch || ch !== cur()) return;
    if (inFight(ch)) return bannerToast('Im Kampf nicht möglich', 'Neu bestücken kannst du nach einer Rast.');
    const o = derive(ch, S.hb).optSets.find((x) => x.key === 'modules'),
      it = o?.items.find((x) => x.k === a);
    if (!it || it.min > o.lvl) return;
    let on = o.use.slice();
    if (on.includes(a)) on = on.filter((k) => k !== a);
    else if (on.length < o.limit) on.push(a);
    else return bannerToast('Alle Plätze belegt', 'Baue zuerst ein Modul aus.');
    if (o.path === 'opts') ch.opts = on;
    else ch.multi[+o.path.split('.')[1]].opts = on;
    delete ch.play.moduleActive;
    commitChar(ch);
  },
  runePlan: (t, a, p, ch) => {
    const o = derive(ch, S.hb).optSets.find((x) => x.key === 'runes');
    if (!o || !o.use.includes(a)) return;
    let plan = o.plan.slice();
    if (plan.includes(a)) plan = plan.filter((k) => k !== a);
    else if (plan.length < o.limit) plan.push(a);
    else return bannerToast('Prägung voll', 'Wähle zuerst eine geplante Rune ab.');
    ch.play.runePlan = plan;
    commitChar(ch);
  },
  print: () => printSheet()
};
Object.assign(XA, {
  trPropose: () => {
    if (!isDM()) return;
    saveMeta({ rules: rulesNow(), rulesAt: Date.now() });
    bannerToast('Regeln vorgeschlagen', 'Alle am Tisch sehen die Unterschiede zu ihren Einstellungen.');
  },
  trClear: () => {
    if (!isDM()) return;
    saveMeta({ rules: null, rulesAt: 0 });
  },
  trTake: () => {
    const R = S.meta && S.meta.rules;
    if (!R) return;
    rule('strict');
    const d = rulesDiff(R);
    d.forEach((k) => {
      S.rules[k] = R[k];
    });
    try {
      localStorage.setItem('hb_rules', JSON.stringify(S.rules));
    } catch (e) {}
    if (d.includes('homeview') && typeof SRCH_HOME !== 'undefined') SRCH_HOME = null;
    bannerToast('Regeln übernommen', d.map((k) => RULE_OPTS[k].n).join(', '));
    render();
    paintCamp();
  },
  trKeep: () => {
    try {
      sessionStorage.setItem('hb_tr_' + S.camp, String((S.meta && S.meta.rulesAt) || ''));
    } catch (e) {}
    paintCamp();
    render();
  }
});
function xChange(t) {
  const ch = cur();
  if (t.id === 'subSpAdd' && t.value) {
    const path = (t.dataset.pre || '') + 'subSpells';
    let a = getP(ch, path);
    if (!Array.isArray(a)) {
      a = [];
      setP(ch, path, a);
    }
    if (!a.includes(t.value)) a.push(t.value);
    commit();
    return true;
  }
  if (t.id === 'addItem' && t.value) {
    if (!ch || !t.isConnected || !itemVis()(t.value)) return true;
    ch.items = ch.items || [];
    const d = Object.hasOwn(MAGIC_ITEMS, t.value) ? MAGIC_ITEMS[t.value] : null;
    if (!d) return true;
    const lab = ($('#itemLabel') || {}).value || '';
    const ex = d.cons && !d.att && ch.items.find((x) => x.id === t.value && (x.label || '') === lab.trim());
    if (ex) ex.qty = (+ex.qty || 1) + 1;
    else
      ch.items.push({
        uid: uidX(),
        id: t.value,
        att: false,
        eq: true,
        qty: 1,
        w: d.wpn && ch.weapons.length === 1 && (!d.weaponKinds || d.weaponKinds.includes(ch.weapons[0].w)) ? 0 : '',
        label: lab.trim()
      });
    if (sheetSearchDraft) sheetSearchDraft.itemLabel = '';
    commit();
    return true;
  }
  if (t.id === 'addGear' && t.value !== '') {
    if (!ch || !t.isConnected || !/^\d+$/.test(t.value) || !GEAR[+t.value]) return true;
    const g = GEAR[+t.value];
    ch.inv = ch.inv || [];
    const ex = ch.inv.find((x) => x.n === g[0]);
    if (ex) ex.qty = (+ex.qty || 0) + 1;
    else ch.inv.push({ n: g[0], qty: 1, kg: g[1] });
    commit();
    return true;
  }
  if (t.id === 'addComp' && t.value) {
    if (!ownKey(COMPANIONS, t.value)) return true;
    ch.comps = ch.comps || [];
    const x = { t: t.value, name: '', hp: null };
    if (t.value === 'steed') {
      x.kind = 'celestial';
      x.lvl = 2;
    }
    if (t.value === 'custom') {
      x.name = 'Eigener Begleiter';
      x.ac = 12;
      x.hpMax = 20;
    }
    ch.comps.push(x);
    commit();
    return true;
  }
  if (t.dataset && t.dataset.xact === 'itChgMax') {
    const x = itemList(ch).find((i) => i.uid === t.dataset.uid);
    const v = Math.round(+t.value);
    if (x && v >= 1 && !itemDef(x).charges) {
      x.chgMax = Math.min(99, v);
      x.chgU = 0;
      S.chgEdit = null;
      commit();
    }
    return true;
  }
  if (t.dataset?.xact === 'itGrowth') {
    const x = itemList(ch).find((i) => i.uid === t.dataset.uid),
      v = +t.value,
      c = derive(ch, S.hb);
    if (x && itemDef(x).growth && [1, 2, 3, 4].includes(v) && v <= itemTier(c)) {
      x.growthStage = v;
      commitChar(ch);
    }
    return true;
  }
  if (t.dataset && t.dataset.xact === 'itW') {
    const x = itemList(ch).find((i) => i.uid === t.dataset.uid);
    if (x) {
      if (t.value !== '' && !itemWeaponOK(x, ch, +t.value)) {
        bannerToast('Unpassende Waffe', 'Dieser Gegenstand kann dieser Waffe nicht zugeordnet werden.');
        render();
        return true;
      }
      x.w = t.value === '' ? '' : +t.value;
      commit();
    }
    return true;
  }
  return false;
}
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'dmNote') dmNoteSet(t.value);
  if (t.id === 'mq') {
    S.mq = t.value;
    paintBestiaryResults();
  }
});

/* ---------- Bogen-Abschnitte auf dem Handy ---------- */
const SHEET_GROUPS = [
  ['kampf', 'Kampf'],
  ['werte', 'Werte'],
  ['zauber', 'Zauber'],
  ['faehig', 'Fähigkeiten'],
  ['gear', 'Ausrüstung'],
  ['begleiter', 'Begleiter'],
  [
    'notiz',
    'Geschichte'
  ] /* PO 8.12.: Vorgeschichte, Stärken, Schwächen, Aussehen und Notizen; Kennung bleibt «notiz» */
];
function sheetNav(c) {
  const g = mgOf(c);
  const list = SHEET_GROUPS.filter(([k]) => k !== 'zauber' || c.spell.has || c.extraSpells.length);
  return (
    '<nav class="mnav" aria-label="Seiten des Bogens">' +
    list
      .map(
        ([k, l]) =>
          '<button class="' +
          (g === k ? 'on" aria-current="page' : '') +
          '" data-act="mg" data-arg="' +
          esc(k) +
          '">' +
          l +
          '</button>'
      )
      .join('') +
    '<button class="mall' +
    (g === 'alle' ? ' on" aria-current="page' : '') +
    '" data-act="mg" data-arg="alle" title="Alles auf einer Seite">Alles</button>' +
    (typeof undoBtns === 'function' ? undoBtns() : '') +
    '</nav>'
  );
}
const sheetGroupValid = (g) => g === 'alle' || SHEET_GROUPS.some(([id]) => id === g);
XA.mg = (t, a) => {
  if (!sheetGroupValid(a)) return;
  S.mg = a;
  try {
    localStorage.setItem('heldenbuch_mg', a);
  } catch (e) {}
  render();
  const n = document.querySelector('.mnav');
  if (n) {
    const top = n.getBoundingClientRect().top + window.scrollY - 70;
    if (window.scrollY > top) window.scrollTo(0, top);
    mnavReveal(n);
  }
};
/* Die Reiterleiste wird neu gezeichnet und stünde wieder am Anfang: den aktiven Reiter sichtbar halten,
   links vom am Rand klebenden Rückgängig-Knopf (sonst läge z. B. «Ausrüstung» darunter). */
function mnavReveal(n) {
  const on = n.querySelector('button.on');
  if (!on || n.scrollWidth <= n.clientWidth + 1) return;
  const u = n.querySelector('.udo'),
    nr = n.getBoundingClientRect(),
    ar = on.getBoundingClientRect();
  const right = nr.right - (u ? u.getBoundingClientRect().width : 0) - 8,
    left = nr.left + 16;
  if (ar.right > right) n.scrollLeft += ar.right - right;
  else if (ar.left < left) n.scrollLeft -= left - ar.left;
}
function mgOf(c) {
  if (S.mg === undefined) {
    try {
      S.mg = localStorage.getItem('heldenbuch_mg') || 'kampf';
    } catch (e) {
      S.mg = 'kampf';
    }
  }
  if (!sheetGroupValid(S.mg)) S.mg = 'kampf';
  return S.mg === 'zauber' && !(c.spell.has || c.extraSpells.length) ? 'kampf' : S.mg;
}

/* ---------- Untere Navigation (Handy) ---------- */
const NAV_ICON = {
  heroes: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c.6-3.6 3.4-6 7-6s6.4 2.4 7 6"/>',
  sheet: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
  build:
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/><circle cx="12" cy="12" r="2.5"/>',
  camp: '<path d="M4 20l8-15 8 15z"/><path d="M12 20v-6"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
};
function bnavHtml() {
  const main = [['heroes', 'Helden'], ['sheet', 'Bogen'], ...navBuild(), ['camp', 'Tisch']];
  const moreOn = ['spells', 'adv', 'mobs', 'hb', 'help'].includes(S.view);
  const viewBtn = (k, l) =>
    '<button class="' + (S.view === k ? 'on' : '') + '" data-act="view" data-arg="' + esc(k) + '">' + l + '</button>';
  const btn = (k, l, act, on) =>
    '<button class="' +
    (on ? 'on' : '') +
    '" data-act="' +
    esc(act) +
    '" data-arg="' +
    esc(k) +
    (k === 'more' ? '" aria-expanded="' + !!S.more : '') +
    '"><svg viewBox="0 0 24 24" aria-hidden="true">' +
    NAV_ICON[k] +
    '</svg><span>' +
    l +
    '</span>' +
    (k === 'camp' && S.combat && S.combat.active ? '<i class="dot"></i>' : '') +
    '</button>';
  return (
    '<div class="bn">' +
    main.map(([k, l]) => btn(k, l, 'view', S.view === k)).join('') +
    btn('more', 'Mehr', 'more', moreOn || S.more) +
    '</div>' +
    (S.more
      ? /* UX09-07: dieselben elf Ziele, in drei Gruppen mit Zwischentitel (keine neue Navigation) */
        '<div class="bmore">' +
        '<p class="bmgrp" aria-hidden="true">Nachschlagen</p>' +
        viewBtn('spells', 'Zauberbuch') +
        viewBtn('mobs', 'Bestiarium') +
        viewBtn('hb', 'Hausregeln') +
        '<p class="bmgrp" aria-hidden="true">Spiel und Verlauf</p>' +
        viewBtn('adv', 'Abenteuer') +
        '<button data-act="histOpen">Würfelverlauf</button><button data-act="chrOpen">📜 Chronik und Personen</button><button data-act="slOpen">✦ Claude fragen</button>' +
        '<p class="bmgrp" aria-hidden="true">Hilfe und Einstellungen</p>' +
        viewBtn('help', 'Hilfe und Anleitung') +
        '<button data-act="hlOpen">Hilfen: ' +
        hlLabel() +
        '</button><button data-act="stOpen">💬 Rückmeldung</button><button data-act="themeOpen">Stimmung: ' +
        THEMES[themeNow()].name +
        '</button></div>'
      : '')
  );
}
XA.more = () => {
  S.more = !S.more;
  navPaint($('#bnav'), bnavHtml());
};
/* UX10-01: Das Panel liegt über dem Inhalt – Escape oder ein Tipp daneben schliesst es, ohne dass der Tipp darunter etwas auslöst. */
const moreShown = () => {
  const b = document.getElementById('bnav');
  return !!(S.more && b && b.querySelector('.bmore') && getComputedStyle(b).display !== 'none');
};
const moreClose = (focus) => {
  S.more = false;
  navPaint($('#bnav'), bnavHtml());
  if (focus) $('#bnav [data-act="more"]')?.focus();
};
document.addEventListener(
  'click',
  (ev) => {
    if (!moreShown() || ev.target.closest('#bnav')) return;
    ev.preventDefault();
    ev.stopPropagation();
    moreClose(false);
  },
  true
);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && moreShown() && $('#modal').hidden) moreClose(true);
});

/* ---------- Hilfe ---------- */
function helpView() {
  const sec = (t, items) =>
    '<section class="blk"><h2>' +
    t +
    '</h2><ul class="help">' +
    items.map((x) => '<li>' + x + '</li>').join('') +
    '</ul></section>';
  return (
    '<div class="camp helpv"><div class="hero-intro banner" style="' +
    bannerStyle('magier') +
    '"><h1>So funktioniert Fablecrown</h1><p>Alles Wichtige auf einen Blick. Tippe auf hervorgehobene Werte, um zu würfeln.</p></div>' +
    '<section class="blk hlsec"><h2>Wie viel Hilfe?</h2><p class="hint">Einsteiger bekommen alles erklärt, Erfahrene sehen nur ihren Bogen. Gilt auf diesem Gerät.</p>' +
    hlPanel('help') +
    '</section>' +
    sec('Helden erschaffen', [
      'Unter <b>Helden → Neuen Helden erschaffen</b> gehst du Schritt für Schritt durch Klasse, Herkunft, Attribute, Fertigkeiten, Zauber, Ausrüstung und Geschichte. Mit «Losspielen» ist der Held fertig.',
      'Danach änderst du ihn im Bogen über <b>Rast · ⋯ → ✎ Held bearbeiten</b>. Eine neue Stufe holst du dir mit <b>Stufenaufstieg</b> (bei den EP im Bogen): Die App führt dich durch Trefferpunkte, neue Fähigkeiten und deine Wahlen.',
      'Rote Hinweise rechts (auf dem Handy oben) zeigen, was noch fehlt – antippen bringt dich direkt zum richtigen Feld.',
      'Alle Werte (RK, TP, Angriffe, Zauber-SG, Plätze) rechnet die App automatisch.',
      'Helden aus <b>D&amp;D Beyond</b>: dort den Charakter als PDF exportieren, dann unter <b>Helden → Sicherung oder Held laden</b> das PDF wählen. Die App zeigt vorher, was übernommen und angeglichen wird. Inhalte ausserhalb des SRD legt sie als Hausregel nur auf deinem Gerät an.'
    ]) +
    sec('Spielen', [
      'Auf dem <b>Bogen</b> tippst du Attribute, Fertigkeiten, Rettungswürfe oder Angriffe an – die App würfelt mit Animation und beachtet Vor-/Nachteil und Zustände.',
      'Oben im Bogen wechselst du zwischen <b>Kampf, Werte, Zauber, Fähigkeiten, Ausrüstung, Begleiter</b> und <b>Geschichte</b> (dort zuoberst deine Notizen). Darunter stehen immer TP, RK, Initiative und Bewegung – TP antippen trägt Schaden oder Heilung ein.',
      'Vertan? <b>↶</b> rechts in der Reiterleiste nimmt den letzten Schritt zurück, <b>↷</b> holt ihn wieder. <b>⟲ Zug</b> (Zugleiste oder ⋯) spult alles seit Beginn deines Zuges zurück.',
      'Jeder Wurf landet im <b>Würfelverlauf</b> (Würfelfenster antippen oder Mehr → Würfelverlauf), auch die der Kreaturen und Mitspieler.',
      'Zauber wirken zieht den Platz automatisch ab. Konzentration, Segnen, Mal des Jägers usw. werden verfolgt.',
      'Bei 0 TP würfelst du Todesrettungswürfe. Nach drei Fehlschlägen entscheidet die Spielleitung über Gnade.',
      'Der Würfelbecher (am Computer unten links, auf dem Handy oben in der Kopfleiste) würfelt beliebige Würfel (bis 30 Stück).'
    ]) +
    sec('Gemeinsam spielen', [
      'Unter <b>Tisch</b> erstellt die Spielleitung einen Raum. Den <b>Raumcode</b> schickst du per WhatsApp – Mitspieler tippen ihn ein und sind verbunden (Handy und PC gemischt).',
      'Die Spielleitung startet den Kampf, alle würfeln Initiative, und wer am Zug ist, sieht seinen Bildschirm leuchten.',
      'Gegner fügt die Spielleitung im Kampf über <b>+ Gegner</b> hinzu (Bestiarium, Zufallsbegegnung oder ohne Werte). Ist ein Gegner am Zug, zeigt ein Kasten seine Angriffe und zählt mit. Spieler sehen bei Gegnern nur den Zustand (z. B. „schwer verletzt“), nicht die genauen TP.',
      'Rast, Beute, EP und Handouts verteilt die Spielleitung für alle mit einem Tipp.',
      'Abenteuer leitet die Spielleitung unter <b>Abenteuer</b>: Vorlesetext als Handout teilen, Kampf mit einem Tipp beginnen, Beute ins Formular übernehmen. Würfeltabellen der Spielleitung bleiben geheim.',
      '<b>Was tust du?</b> Spieler sagen am Tisch oder auf dem Bogen an, was ihr Held tut – tippen oder mit dem Mikrofon der Handytastatur sprechen. Die Spielleitung sieht die Ansagen oben, hakt sie ab (✓) oder gibt sie mit «An Claude» weiter.',
      'Die <b>Chronik</b> der Spielleitung schreibt von selbst mit: Szenen, Handouts, Kämpfe, Beute, Entscheidungen, Rasten, Stufenaufstiege und erledigte Ansagen. «Was bisher geschah» macht daraus mit Claude einen Rückblick zum Vorlesen.',
      '<b>✦ Claude fragen</b> (Tisch, Abenteuer oder Mehr) fasst Szene, Gruppe, Kampf und letzte Würfe zusammen. Mit «Lage kopieren» fügst du sie in die Claude-App ein.',
      'Unter <b>📜 Chronik</b> schreibt die App mit, was am Spielabend passiert. Daneben liegen die Reiter <b>Personen</b>, <b>Orte</b> und <b>Aufträge</b>: Name, ein Satz, eine geheime Notiz und der Stand (z. B. verbündet, erledigt). Setzt die Spielleitung «Die Spieler wissen davon», sehen die Spieler den Eintrag am Tisch unter <b>Bekannt</b> – die geheime Notiz nie.',
      'In der <b>PC-App</b> kann Claude Desktop den Tisch direkt lesen und für die Spielleitung handeln: unter <b>✦ Claude fragen › Claude Desktop</b> einmal «Mit Claude Desktop verbinden», Claude Desktop neu starten, dann im Chat zum Beispiel «Wie ist die Lage?» oder «Der Goblin-Krieger 1 greift Ilva an». Claude würfelt für Gegner, trägt Personen und Aufträge ein, schreibt in die Chronik und schickt Handouts. Am Ende des Abends «Abend abschliessen» sagen: Die Zusammenfassung landet im Reiter <b>Spielstand</b>, und ein neuer Chat setzt dort an. Das läuft über dein Claude-Abo; für den Spielabend Sonnet statt Opus wählen und pro Abend einen neuen Chat beginnen spart Nutzung.'
    ]) +
    sec('Sichern', [
      'Deine Helden werden zuerst auf diesem Gerät gespeichert. Unter <b>Helden</b> sicherst du mit <b>Alles sichern</b> Helden, Hausregeln, eigene Monster und Notizen in einer Datei. Für den Gerätewechsel kannst du die Sicherungsdatei auf dem anderen Gerät laden. ',
      'Der private Vault benötigt einen eingerichteten Synchronisationsdienst; ein Tischcode allein synchronisiert deine privaten Spielstände nicht.',
      'Beim ersten Start fragt die App nach deinem Namen. So sehen die anderen am Tisch, wer welchen Helden spielt.',
      'Hast du seit der letzten Sicherung viel gespielt, fragt die App beim nächsten Start einmal, ob sie eine Sicherungsdatei anlegen soll.',
      'Fehler gefunden, etwas gewünscht oder eine Regelfrage? Tippe im Menü <b>⋯</b> oder unter <b>Mehr</b> auf <b>💬 Rückmeldung</b>. Ein Satz genügt; die App merkt sich Zeit, Ort und Absender. Am Tisch geht die Rückmeldung automatisch an die Spielleitung, die am Ende alles als einen Text kopiert und Claude schickt.'
    ]) +
    '<p class="hint">Regeln nach dem SRD 5.2.1, eigene deutsche Zusammenfassung. Mit ✦ markierte Inhalte sind eigene Erfindungen.</p><p class="hint srdattr" lang="en">' +
    srdAttrHtml() +
    '</p>' +
    (typeof window.HB_VER === 'string' ? '<p class="hint">Version ' + esc(window.HB_VER) + '</p>' : '') +
    '</div>'
  );
}

/* ---------- App-Version: Raum erstellen/beitreten, Status, Übertragung ---------- */
function isApp() {
  return typeof APP_MODE !== 'undefined' && APP_MODE === 'app';
}
const WEB_APP = 'https://sicherungskontoeko-hash.github.io/heldenbuch/';
function appLink(code) {
  if (!/^https?:/.test(location.protocol) || /^https?:\/\/localhost/.test(location.href))
    return WEB_APP + '#raum=' + encodeURIComponent(code);
  const srv = typeof hbLs !== 'undefined' ? hbLs.get('hb_server', 'hivemq') : 'hivemq';
  return (
    location.origin +
    location.pathname +
    '#raum=' +
    encodeURIComponent(code) +
    (srv !== 'hivemq' && srv !== 'custom' ? '&srv=' + srv : '')
  );
}
function appInviteText() {
  const code = S.camp || '';
  const l = appLink(code);
  return (
    'Komm an unseren Tisch in Fablecrown! ⚔\n' +
    (l ? l + '\n' : '') +
    'Raumcode: ' +
    code +
    '\nÖffne Fablecrown, tippe unten auf „Tisch“ und gib den Code ein.'
  );
}
function newRoomCode(name) {
  const base = campSlug(name || '').slice(0, 20) || 'runde';
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let r = '';
  for (let i = 0; i < 8; i++) r += abc[Math.floor(rnd() * abc.length)];
  return base + '-' + r;
}
function appCampStatus() {
  if (typeof HB_NOCRYPTO !== 'undefined' && HB_NOCRYPTO)
    return '<p class="cstat bad">Online-Tisch nicht verfügbar: Dieser Browser bietet keine sichere Verschlüsselung (WebCrypto). Öffne die App über https oder als installierte App – unverschlüsselt sendet Fablecrown nie.</p>';
  const st = HBNET.state;
  const name = (Object.entries(HB_BROKERS).find(([k]) => k === hbLs.get('hb_server', 'hivemq')) || [
    0,
    ['eigener Server']
  ])[1][0];
  if (st === 'online')
    return (
      '<p class="cstat ok">● Online' +
      (!S.share
        ? ' – du würfelst verdeckt'
        : S.secret
          ? ' – deine Würfe erscheinen nur bei der Spielleitung'
          : ' – deine Würfe werden geteilt') +
      ' <small>(' +
      esc(name) +
      ')</small></p>' +
      SECRET_NOTE()
    );
  if (st === 'verbinde') return '<p class="cstat">◌ Verbinde mit dem Tisch …</p>';
  return '<p class="cstat bad">Keine Verbindung zum Tisch. Prüfe das Internet – die App verbindet sich automatisch neu. Wenn es so bleibt, wählt alle unter „Verbindung“ einen anderen Server.</p>';
}
function serverPicker() {
  const cur = hbLs.get('hb_server', 'hivemq');
  return (
    '<details class="srv"><summary>Verbindung</summary><p class="hint">Alle am Tisch müssen denselben Server nutzen. Die Tischdaten laufen über diesen öffentlichen Server, sind aber Ende-zu-Ende verschlüsselt: Der Server sieht weder Raumcode noch Inhalte, und ohne Raumcode kann niemand mitlesen oder Daten einschleusen. Teile den Code nur mit deiner Gruppe und schreib nichts Vertrauliches in den Tisch.</p><div class="chips">' +
    Object.entries(HB_BROKERS)
      .map(([k, v]) => chip(cur === k, v[0], 'data-act="srv" data-arg="' + esc(k) + '"'))
      .join('') +
    chip(cur === 'custom', 'Eigener Server', 'data-act="srv" data-arg="custom"') +
    '</div>' +
    (cur === 'custom'
      ? '<label class="fld"><span>WebSocket-Adresse (wss://…)</span><input type="text" id="srvUrl" value="' +
        esc(hbLs.get('hb_server_url', '')) +
        '" placeholder="wss://mein-server:8084/mqtt"></label><button class="btn sm ghost" data-act="srvSave">Speichern</button>'
      : '') +
    '</details>'
  );
}
function appJoinHtml() {
  return (
    '<div class="campjoin"><div class="hero-intro banner" style="' +
    bannerStyle('waldlaeufer') +
    '"><h1>Gemeinsamer Tisch</h1><p>Handy, Tablet und PC spielen zusammen, ganz ohne Konto. Solange die Verbindung steht, teilt ihr Initiative und Gruppe. Bei Würfen entscheidet die gewählte Sichtbarkeit, wer sie sieht.</p></div>' +
    /* UX09-06: Beitreten (häufigster Fall) vor Raum erstellen */
    '<section class="panel"><h2>Als Spieler: Raum beitreten</h2><p class="hint">Den Raumcode bekommst du von deiner Spielleitung, z. B. per WhatsApp. Er ist gleichzeitig der Schlüssel für die Verschlüsselung.</p><div class="row"><label class="fld"><span>Raumcode</span><input type="text" id="campCode" placeholder="z. B. schatten-von-valdris-k7m2q" autocomplete="off" autocapitalize="none"></label></div><div class="chips"><button class="btn big" data-act="campJoin">Beitreten</button></div>' +
    serverPicker() +
    '</section>' +
    '<section class="panel"><h2>Als Spielleitung: Raum erstellen</h2><p class="hint">Gib deiner Runde einen Namen – die App hängt einen Zufallscode an. Teile den vollständigen Raumcode nur mit deiner Gruppe.</p><div class="row"><label class="fld"><span>Name der Runde</span><input type="text" id="roomName" placeholder="z. B. Schatten von Valdris" autocomplete="off"></label></div><div class="chips"><button class="btn big" data-act="roomNew">Raum erstellen</button></div></section></div>'
  );
}
function transferHtml() {
  return (
    '<section class="panel transfer"><h2>Helden zwischen Geräten übertragen</h2><p class="hint">Vom Handy auf den PC oder umgekehrt: Auf dem bisherigen Gerät „Aktiven Helden senden“ tippen, auf dem anderen Gerät den Code eingeben und „Empfangen“ tippen. Beide Geräte brauchen Internet.</p><div class="row"><button class="btn ghost" data-act="txSend">Aktiven Helden senden</button></div>' +
    (S.txCode
      ? '<p class="txcode">Code: <b>' + esc(S.txCode) + '</b> <small>– gültig, bis er empfangen wurde</small></p>'
      : '') +
    '<div class="row"><label class="fld"><span>Code empfangen</span><input type="text" id="txCode" placeholder="z. B. 4K7M2Q" autocomplete="off" autocapitalize="characters"></label><button class="btn ghost" data-act="txRecv">Empfangen</button></div>' +
    '</section>'
  );
}
XA.roomNew = () => {
  const code = newRoomCode(($('#roomName') || {}).value);
  joinCamp(code);
  /* FC-003: nur im selben, noch nicht verlassenen oder neu betretenen Raum SL werden */
  const room = S.camp,
    at = campJoinedAt;
  if (!room) return;
  setTimeout(() => {
    if (S.camp === room && campJoinedAt === at && !S.meta.dm) saveMeta({ dm: UID });
  }, 1800);
};
XA.srv = (t, a) => {
  hbLs.set('hb_server', a);
  HBNET.stop();
  if (S.camp) HBNET.start();
  render();
};
XA.srvSave = () => {
  const v = ($('#srvUrl').value || '').trim();
  if (!/^wss?:\/\//.test(v)) {
    $('#srvUrl').focus();
    return;
  }
  hbLs.set('hb_server_url', v);
  HBNET.stop();
  HBNET.start();
  render();
};
XA.txSend = (t, a, p, ch) => {
  /* Nutzertest 15.12.: ohne Helden gibt es nichts zu senden (vorher Programmfehler) */
  if (!ch || !S.chars[ch.id]) {
    bannerToast('Kein Held', 'Wähle oder erschaffe zuerst einen Helden.');
    return;
  }
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 6; i++) c += abc[Math.floor(rnd() * abc.length)];
  S.txCode = c;
  HBDB.doc('transfer/' + c).set({ heldenbuch: 1, chars: [ch], hb: Object.values(S.hb), t: Date.now() });
  hbLs.set(TX_OUT, JSON.stringify({ code: c, id: ch.id, t: Date.now(), h: txHash(ch) }));
  txOutWatch();
  /* NT-09 (Nutzertest 24.12.): die Meldung nannte den Code nicht, und er stand erst weiter unten */
  pushLog({ label: 'Code: ' + c, total: '→', detail: 'Gib ihn auf dem anderen Gerät unter «Code empfangen» ein.' });
  render();
};
XA.txRecv = () => {
  const c = ($('#txCode').value || '').trim().toUpperCase();
  if (!c) {
    $('#txCode').focus();
    return;
  }
  /* FC-005: nur ein Empfang gleichzeitig, mit Zeitlimit */
  if (txRecvStop) txRecvStop();
  const d = HBDB.doc('transfer/' + c);
  let done = false,
    off = null;
  const stop = () => {
    if (txRecvStop === stop) txRecvStop = null;
    done = true;
    clearTimeout(limit);
    const o = off;
    off = null;
    if (o) setTimeout(o, 100);
  };
  const limit = setTimeout(() => {
    if (done) return;
    stop();
    pushLog({
      label: 'Übertragung',
      total: '✗',
      detail: 'Nichts empfangen. Code prüfen, auf dem anderen Gerät erneut senden und dann nochmals „Empfangen“ tippen.'
    });
  }, TX_RECV_MS);
  txRecvStop = stop;
  off = d.onSnapshot((snap) => {
    if (done) return;
    if (!snap.exists) {
      pushLog({
        label: 'Übertragung',
        total: '…',
        detail: 'Noch nichts gefunden – ist das andere Gerät online und der Code richtig?'
      });
      return;
    }
    stop();
    let st;
    try {
      st = importJson(JSON.stringify(snap.data()));
    } catch (e) {
      pushLog({
        label: 'Übertragung',
        total: '✗',
        detail: 'Die Daten waren beschädigt' + (e && e.message ? ': ' + e.message : '.')
      });
      return;
    }
    txSettle(d, st);
  });
  if (done && off) stop();
};
let txRecvStop = null;
/* PO 12.12.: Übertragung verschiebt. Das Sendegerät merkt sich den offenen Code (hb_txOut, höchstens 7 Tage) und wartet
   auf die Bestätigung des Empfängers (transfer/<Code>/got). Dann fragt es, ob der Held hier entfernt werden soll –
   sonst gibt es ihn zweimal, und am Tisch taucht er doppelt auf. */
const TX_OUT = 'hb_txOut',
  TX_OUT_MS = 7 * 864e5;
let txOutOff = null;
/* D-01 (Grossaudit): Prüfsumme des gesendeten Stands – hat sich der Held seither geändert, warnt die Entfernen-Frage */
function txHash(ch) {
  const s = JSON.stringify(ch, (k, v) => (k === 'updated' ? undefined : v));
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return s.length + '-' + h;
}
function txOutClear() {
  try {
    localStorage.removeItem(TX_OUT);
  } catch (e) {}
}
function txOutGet() {
  try {
    const o = JSON.parse(hbLs.get(TX_OUT, 'null'));
    if (o && typeof o.code === 'string' && /^[A-Z0-9]{4,12}$/.test(o.code) && typeof o.id === 'string') return o;
  } catch (e) {}
  return null;
}
function txOutWatch() {
  const o = txOutGet();
  if (txOutOff) {
    const f = txOutOff;
    txOutOff = null;
    f();
  }
  if (!o) return;
  if (!(Date.now() - (+o.t || 0) < TX_OUT_MS) || !S.chars[o.id]) {
    txOutClear();
    return;
  }
  const r = HBDB.doc('transfer/' + o.code + '/got');
  const off = r.onSnapshot((snap) => {
    if (!snap.exists || txOutOff !== off) return;
    txOutOff = null;
    setTimeout(off, 0);
    txOutClear();
    r.delete();
    txOutDone(o);
  });
  txOutOff = off;
}
function txOutDone(o) {
  const ch = S.chars[o.id];
  if (S.txCode === o.code) S.txCode = '';
  if (!ch) return;
  const name = ch.name || 'Held';
  pushLog({ label: 'Übertragung', total: '✓', detail: name + ' ist auf dem anderen Gerät angekommen.' });
  const newer = typeof o.h === 'string' && o.h !== txHash(ch);
  ynShow(
    newer
      ? name +
          ' hat sich hier seit dem Senden verändert. Trotzdem hier entfernen?\nAuf dem anderen Gerät ist der ältere Stand. Um den neueren zu übertragen, behalte den Helden hier und sende ihn noch einmal. OK = Entfernen, Abbrechen = Behalten'
      : name +
          ' ist jetzt auf dem anderen Gerät. Hier entfernen?\nSonst gibt es ' +
          name +
          ' zweimal, und am Tisch taucht der Held doppelt auf.',
    (yes) => {
      if (!yes || !S.chars[o.id]) {
        render();
        return;
      }
      const wasCur = S.cur === o.id,
        atTable = wasCur && !!S.camp;
      if (atTable) leaveCamp();
      delete S.chars[o.id];
      persist('c', o.id);
      if (wasCur) S.cur = Object.keys(S.chars)[0] || null;
      if (!S.cur && (S.view === 'sheet' || S.view === 'build')) S.view = 'heroes';
      render();
      bannerToast(
        'Übertragen',
        name + ' ist jetzt nur noch auf dem anderen Gerät.' + (atTable ? ' Du hast den Tisch hier verlassen.' : '')
      );
    }
  );
  if (newer) document.querySelector('#ynDlg [data-yn="0"]')?.focus(); /* Vorgabe: behalten */
}
if (typeof window !== 'undefined')
  setTimeout(() => {
    try {
      txOutWatch();
    } catch (e) {}
  }, 1500);
const TX_RECV_MS = 120000;
/* FC-002: Übertragung erst löschen, wenn die lokale Speicherung bestätigt ist; sonst bleibt der Code gültig */
function txSettle(d, st, t0 = Date.now()) {
  if (st !== 'failed') {
    /* auch nach früherem Speicherfehler: auf das Ergebnis dieses Schreibvorgangs warten */
    if (atomicRequired && atomicBusy && Date.now() - t0 < 60000) {
      setTimeout(() => txSettle(d, st, t0), 200);
      return;
    }
    st = atomicBusy || S.saveErr ? 'unsaved' : 'ok';
  }
  if (st === 'ok') {
    d.delete();
    /* PO 12.12.: Empfang bestätigen, damit das Sendegerät seine Kopie entfernen kann (verschieben statt kopieren) */
    HBDB.doc(d.path + '/got').set({ t: Date.now() });
    S.txCode = '';
    return;
  }
  pushLog({
    label: 'Übertragung',
    total: '⚠',
    detail:
      'Nicht sicher gespeichert – der Code bleibt gültig. Den Helden jetzt exportieren oder Speicher freigeben und erneut empfangen.'
  });
}
function appAutoJoin() {
  const m = /raum=([^&]+)/.exec(location.hash || '');
  if (!m) return;
  /* FC-008: kaputter Link (z. B. %ZZ) ohne Fehler und ohne Ansichtswechsel verwerfen */
  let code = '';
  try {
    code = decodeURIComponent(m[1]);
  } catch (e) {}
  const sv = /srv=([a-z]+)/.exec(location.hash);
  try {
    history.replaceState(null, '', location.pathname);
  } catch (e) {}
  if (!code || !campSlug(code)) {
    setTimeout(
      () => bannerToast('Raumlink ungültig', 'Bitte den Raumcode von deiner Spielleitung von Hand eingeben.'),
      300
    );
    return;
  }
  if (sv && ownKey(HB_BROKERS, sv[1])) hbLs.set('hb_server', sv[1]);
  S.view = 'camp';
  setTimeout(() => joinCamp(code), 300);
}

/* ---------- Banner und Porträts ---------- */
const BANNER_OF = { paladin: 'helden', waldlaeufer: 'tisch', drache: 'bestiarium', magier: 'hilfe' };
function bannerStyle(k) {
  const b = BANNER[BANNER_OF[k] || k];
  return b ? '--art:url(' + imgUrl(b) + ')' : ART[k] ? '--art:url(' + imgUrl(ART[k]) + ')' : '';
}
/* Vorhandene Klassen-, Unterklassen-, Volk- und Hintergrundbilder als Porträt: Kennung «art:cls-bar», «art:sub-bar-ahnen»,
   «art:bg-sage», «art:sp-elf-m». Gespeichert und am Tisch übertragen wird nur die Kennung; ältere Versionen zeigen dafür das
   Klassen-Wappen. */
const PORTRAIT_OUT = ['sub-hxmind-dominion', 'sub-hxmind-fracture', 'sub-hxblight-decay', 'sub-hxblight-defile'];
/* Volkbilder (420 × 280) zeigen Mann und Frau zusammen: Ausschnitt je Figur [links, oben, Kantenlänge] in Bildpunkten */
const SP_FACE = {
  dragonborn: { m: [85, 0, 190], f: [235, 20, 180] },
  dwarf: { m: [50, 10, 180], f: [240, 20, 180] },
  elf: { m: [55, 0, 170], f: [215, 15, 170] },
  gnome: { m: [25, 25, 170], f: [205, 10, 185] },
  goliath: { m: [95, 0, 165], f: [230, 45, 170] },
  halfelf: { m: [60, 0, 160], f: [210, 5, 165] },
  halfling: { m: [60, 0, 170], f: [205, 10, 170] },
  halforc: { m: [190, 0, 165], f: [75, 25, 165] },
  human: { m: [55, 0, 170], f: [250, 30, 170] },
  mykori: { m: [75, 0, 190], f: [225, 45, 190] },
  orc: { m: [85, 0, 190], f: [215, 30, 185] },
  steinblut: { m: [115, 0, 180], f: [235, 35, 185] },
  tiefling: { m: [50, 0, 175], f: [205, 5, 180] },
  vesperkin: { m: [65, 0, 180], f: [195, 5, 180] },
  hxbone: { m: [225, 0, 165], f: [10, 0, 165] },
  hxferrali: { m: [235, 0, 145], f: [40, 0, 145] },
  hxfey: { m: [205, 0, 140], f: [60, 10, 140] },
  hxgolem: { m: [240, 0, 140], f: [45, 10, 140] },
  hxleaf: { m: [35, 0, 150], f: [230, 10, 155] },
  hxoculi: { m: [235, 15, 165], f: [35, 0, 170] },
  hxrift: { m: [225, 0, 130], f: [75, 5, 130] },
  hxsilk: { m: [240, 0, 140], f: [70, 0, 140] },
  hxtail: { m: [240, 0, 110], f: [50, 0, 110] }
};
/* Bild zu einer Kennung; '' = kein eingebautes Bild (auch bei fremden Daten vom Tisch) */
function portraitPic(pt, extra) {
  const m = /^art:(cls|sub|bg|sp)-([a-z]+(?:-[a-z]+)?)$/.exec(typeof pt === 'string' ? pt : '');
  if (!m) return '';
  let key = m[2],
    css = '';
  if (m[1] === 'sp') {
    const [k, sex] = key.split('-');
    const a = ownKey(SP_FACE, k) && ownKey(SP_FACE[k], sex) ? SP_FACE[k][sex] : null;
    if (!a) return '';
    key = k;
    const pc = (x) => Math.round(x * 1000) / 10 + '%';
    css = `;background-size:auto ${pc(280 / a[2])};background-position:${pc(a[0] / (420 - a[2]))} ${pc(a[1] / (280 - a[2]))}`;
  }
  if (!(m[1] === 'sub' ? SUB_PIC : HAS_PIC[m[1]] || []).includes(key)) return '';
  return (
    '<span class="sigil art pic-' +
    m[1] +
    '-' +
    key +
    '"' +
    (css ? ' style="' + css.slice(1) + '"' : '') +
    (extra || '') +
    ' aria-hidden="true"></span>'
  );
}
/* Auswahl [Kennung, Beschriftung]: zuerst passend zum Helden, danach alles nach Gruppen */
function portraitSets(ch) {
  const usable = (list) =>
    list.filter(([id]) => portraitPic('art:' + id) && !PORTRAIT_OUT.includes(id)).map(([id, n]) => ['art:' + id, n]);
  const ofSp = (k) => [
    ['sp-' + k + '-f', SPECIES[k].name + ', Frau'],
    ['sp-' + k + '-m', SPECIES[k].name + ', Mann']
  ];
  const ofCls = (k) =>
    [['cls-' + k, CLASSES[k].name]].concat((CLASSES[k].subs || []).map((s) => ['sub-' + k + '-' + s.id, s.name]));
  const clsKeys = Object.keys(CLASSES).filter((k) => homeOk(CLASSES[k], ch.cls === k));
  const spKeys = Object.keys(SPECIES).filter((k) => homeOk(SPECIES[k], ch.species === k));
  return {
    fit: usable(
      (ownKey(SPECIES, ch.species) ? ofSp(ch.species) : []).concat(
        ownKey(CLASSES, ch.cls) ? ofCls(ch.cls) : [],
        ownKey(BACKGROUNDS, ch.bg) ? [['bg-' + ch.bg, BACKGROUNDS[ch.bg].name]] : []
      )
    ),
    all: [
      ['Völker', usable(spKeys.flatMap(ofSp))],
      ['Klassen und Unterklassen', usable(clsKeys.flatMap(ofCls))],
      ['Hintergründe', usable(Object.keys(BACKGROUNDS).map((k) => ['bg-' + k, BACKGROUNDS[k].name]))]
    ]
  };
}
function portraitPicker(ch) {
  const cur = ch.portrait || '';
  const opt = (val, inner, label) =>
    '<button class="ppk' +
    (cur === val ? ' on' : '') +
    '" data-act="portrait" data-arg="' +
    esc(val) +
    '" title="' +
    esc(label) +
    '">' +
    inner +
    '<small>' +
    esc(label) +
    '</small></button>';
  const ini =
    (ch.name || '?')
      .replace(/^Beispiel:\s*/, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?';
  const pics = (list) => list.map(([id, n]) => opt(id, portraitPic(id), n)).join('');
  const sets = portraitSets(ch);
  return (
    '<div id="a-portrait">' +
    (sets.fit.length
      ? '<p class="hint">Passend zu deinem Helden:</p><div class="ppick ppfit">' +
        pics(sets.fit) +
        '</div><p class="hint">Oder etwas anderes:</p>'
      : '') +
    '<div class="ppick">' +
    opt(
      '',
      '<span class="sigil crest" style="--h:' + (HUE[ch.cls] || 'var(--gold)') + '">' + crestSvg(ch.cls) + '</span>',
      'Klassen-Wappen'
    ) +
    opt(
      'ini',
      '<span class="sigil" style="--h:' + (HUE[ch.cls] || 'var(--gold)') + '">' + esc(ini) + '</span>',
      'Initialen'
    ) +
    Object.keys(ART)
      .map((k) =>
        opt(
          'art:' + k,
          '<span class="sigil art" style="background-image:url(' + imgUrl(ART[k]) + ')"></span>',
          ART_INFO[k][0]
        )
      )
      .join('') +
    (safeImg(ch.portraitImg)
      ? opt(
          'img',
          '<span class="sigil art" style="background-image:url(' + imgUrl(safeImg(ch.portraitImg)) + ')"></span>',
          'Eigenes Bild'
        )
      : '') +
    '<label class="ppk up"><span class="sigil" style="--h:var(--faint)"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 16V5M7 10l5-5 5 5M5 19h14"/></svg></span><small>Bild hochladen</small><input type="file" id="pimgFile" accept="image/*" hidden></label></div>' +
    '<details class="dmd ppall" data-k="ppall"' +
    (S.dmOpen?.ppall ? ' open' : '') +
    '><summary>Alle Bilder (' +
    sets.all.reduce((n, g) => n + g[1].length, 0) +
    ')</summary>' +
    sets.all
      .filter((g) => g[1].length)
      .map((g) => '<h4>' + g[0] + '</h4><div class="ppick">' + pics(g[1]) + '</div>')
      .join('') +
    '</details></div>'
  );
}
const portraitUploads = new WeakMap();
XA.portrait = (t, a, p, ch) => {
  portraitUploads.delete(ch);
  ch.portrait = a;
  commitChar(ch);
};
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || t.id !== 'pimgFile' || !t.files || !t.files[0]) return;
  const ch = cur();
  if (!ch) return;
  const f = t.files[0];
  const img = new Image();
  const url = URL.createObjectURL(f);
  const request = {};
  portraitUploads.set(ch, request);
  img.onload = () => {
    const c = document.createElement('canvas');
    const s = 192;
    c.width = s;
    c.height = s;
    const x = c.getContext('2d');
    const k = Math.max(s / img.width, s / img.height);
    const w = img.width * k,
      h = img.height * k;
    x.drawImage(img, (s - w) / 2, (s - h) / 2.6, w, h);
    URL.revokeObjectURL(url);
    if (S.chars[ch.id] !== ch || portraitUploads.get(ch) !== request) return;
    ch.portraitImg = c.toDataURL('image/jpeg', 0.82);
    ch.portrait = 'img';
    portraitUploads.delete(ch);
    commitChar(ch);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    pushLog({ label: 'Bild', total: '✗', detail: 'Dieses Bild konnte nicht geladen werden.' });
  };
  img.src = url;
  t.value = '';
});

document.addEventListener('change', (ev) => {
  if (ev.target && ev.target.id === 'dmPlays' && isDM()) saveMeta({ dmPlays: ev.target.checked });
});

/* Auswahllisten für Gegenstände und Ausrüstung: der Inhalt ist fest, also nur einmal zusammenbauen (vorher bei jedem Neuzeichnen
   des Bogens: 270 Gegenstände sortieren und 400 Einträge erzeugen) */
function itemOpts() {
  const on = typeof advActiveIds === 'function' ? advActiveIds() : [];
  const key = Object.keys(MAGIC_ITEMS).length + '|' + on.join(',');
  if (itemOpts.k === key) return itemOpts.h;
  itemOpts.k = key;
  const vis = itemVis();
  const ents = Object.entries(MAGIC_ITEMS).filter(([k]) => vis(k));
  return (itemOpts.h =
    '<select id="addItem"><option value="">— Gegenstand wählen (' +
    ents.length +
    ') —</option>' +
    ITEM_RAR.filter((r) => ents.some(([, d]) => d.r === r))
      .map(
        (r) =>
          '<optgroup label="' +
          esc(r[0].toUpperCase() + r.slice(1)) +
          '">' +
          ents
            .filter(([, d]) => d.r === r)
            .sort((a2, b2) => cmpDe(a2[1].name, b2[1].name))
            .map(([k, d]) => '<option value="' + k + '">' + esc(itemLbl(d)) + (d.att ? ' ◈' : '') + '</option>')
            .join('') +
          '</optgroup>'
      )
      .join('') +
    '</select>');
}
function gearOpts() {
  if (gearOpts.k === GEAR.length) return gearOpts.h;
  gearOpts.k = GEAR.length;
  return (gearOpts.h =
    '<select id="addGear"><option value="">— Vorlage wählen —</option>' +
    [...new Set(GEAR.map((g) => g[3]))]
      .map(
        (cat) =>
          '<optgroup label="' +
          esc(cat) +
          '">' +
          GEAR.map((g, i) => [g, i])
            .filter(([g]) => g[3] === cat)
            .map(
              ([[n, k, pr], i]) =>
                '<option value="' +
                i +
                '">' +
                esc(n) +
                ' · ' +
                (pr || '') +
                (k ? ' · ' + String(k).replace('.', ',') + ' kg' : '') +
                '</option>'
            )
            .join('') +
          '</optgroup>'
      )
      .join('') +
    '</select>');
}

/* Werkzeuge der Spielleitung: auf- und zugeklappt bleibt, wie man es verlassen hat */
document.addEventListener(
  'toggle',
  (ev) => {
    const d = ev.target;
    if (d && d.classList && d.classList.contains('dmd') && d.dataset.k) {
      S.dmOpen = S.dmOpen || {};
      S.dmOpen[d.dataset.k] = d.open;
    }
  },
  true
);
