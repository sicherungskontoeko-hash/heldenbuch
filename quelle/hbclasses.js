/* ==== Heldenbuch-Erweiterung: eigene Klassen und Völker (überarbeitete, spielbare Fassung) ==== */
const RW_DIE = (l) => 'W' + step(6, [[5, 8], [11, 10], [17, 12]])(l);

/* ---------- Runen ---------- */
const RUNES = {
 schutz:['Schutzrune','Rüstung oder Schild','Solange aktiv: Vorteil auf Rettungswürfe gegen Effekte, die dich zu Boden werfen würden. Aktivierung (Reaktion, wenn du getroffen wirst): Der Schaden sinkt um 1 Runenwürfel + ÜB.',1],
 glut:['Glutrune','Waffe','Solange aktiv: Einmal pro Zug verursacht ein Treffer mit der Waffe 1W4 zusätzlichen Feuerschaden (1W6 ab Stufe 11). Aktivierung (bei einem Treffer): Das Ziel brennt – zu Beginn seiner Züge 1 Runenwürfel Feuerschaden, bis es eine Aktion zum Löschen nutzt oder 1 Minute vergeht.',1],
 bann:['Bannrune','Waffe','Solange aktiv: Deine Gelegenheitsangriffe mit der Waffe haben Vorteil. Aktivierung (bei einem Treffer): STÄ-Rettungswurf gegen deinen Runen-SG, bei Misserfolg ist die Bewegungsrate des Ziels bis zum Ende deines nächsten Zuges 0.',1],
 leit:['Leitrune','Körper','Solange aktiv: Du kannst die Aktion Helfen als Bonusaktion nutzen. Aktivierung (Reaktion): Ein Verbündeter in 9 m addiert 1 Runenwürfel zu einem Rettungswurf.',1],
 spur:['Spurenrune','Körper','Solange aktiv: Dunkelsicht 18 m (oder +9 m, wenn du schon Dunkelsicht hast). Aktivierung (Bonusaktion): 1 Minute lang Vorteil auf Wahrnehmung, und du nimmst unsichtbare Kreaturen in 3 m wahr.',1],
 sturm:['Sturmschrittrune','Stiefel','Solange aktiv: Bewegungsrate +3 m. Aktivierung (Bonusaktion): Du teleportierst dich bis zu 6 m an einen sichtbaren Ort.',1],
 donner:['Donnerrune','Waffe','Solange aktiv: Die Waffe darf Schallschaden verursachen. Aktivierung (bei einem Treffer): Das Ziel und jede Kreatur deiner Wahl in 1,5 m davon machen einen KON-Rettungswurf – 2 Runenwürfel Schallschaden, bei Erfolg die Hälfte; das Ziel wird bei Misserfolg 3 m weggestossen.',5],
 frost:['Frostrune','Rüstung','Solange aktiv: Resistenz gegen Kälteschaden. Aktivierung (Reaktion, wenn dich eine Kreatur in 1,5 m trifft): Sie erleidet 2 Runenwürfel Kälteschaden, und ihre Bewegungsrate sinkt bis zu ihrem nächsten Zug um 3 m.',5],
 waechter:['Wächterrune','Schild','Solange aktiv: Als Reaktion kannst du einem Angriff gegen eine Kreatur in 1,5 m von dir Nachteil geben. Aktivierung (Bonusaktion): Ein Verbündeter in 9 m erhält 1 Runenwürfel + INT-Mod temporäre TP.',5],
 leben:['Lebensrune','Körper','Solange aktiv: Vorteil auf Todesrettungswürfe. Aktivierung (Bonusaktion): Du heilst 2 Runenwürfel + INT-Mod TP.',5],
 spiegel:['Spiegelrune','Rüstung','Solange aktiv: +1 auf Rettungswürfe gegen Zauber. Aktivierung (Reaktion, wenn dich ein Zauberangriff treffen würde): Der Angriff hat Nachteil.',5],
 titan:['Titanenrune','Körper','Solange aktiv: Deine Traglast verdoppelt sich. Aktivierung (Bonusaktion): 1 Minute lang bist du gross, deine Nahkampfreichweite steigt um 1,5 m, du hast Vorteil auf Stärkewürfe und verursachst einmal pro Zug +1 Runenwürfel Schaden.',15],
 bindung:['Bindungsrune','Waffe','Solange aktiv: Kreaturen, die du triffst, können bis zu deinem nächsten Zug keine Reaktionen nutzen. Aktivierung (bei einem Treffer): WEI-Rettungswurf, bei Misserfolg 1 Minute festgesetzt (Wiederholung am Ende jedes Zuges).',15],
 ewig:['Ewigkeitsrune','Körper','Solange aktiv: Du alterst nicht und brauchst keinen Schlaf (eine lange Rast erfordert trotzdem 4 Stunden leichte Tätigkeit). Aktivierung (wenn du auf 0 TP fallen würdest, 1× pro langer Rast): Du hast stattdessen 1 TP und erhältst 2 Runenwürfel + INT-Mod temporäre TP.',15]
};
/* ---------- Blutriten ---------- */
const RITES = {
 ruestung:['Blutrüstung','Bonusaktion, 1 Blutladung: Du erhältst 2 Blutwürfel + KON-Mod temporäre TP.',1],
 klinge:['Blutige Waffe','Mit einfachen Waffen nutzt du KON statt STÄ oder GES für Angriff und Schaden.',1],
 echo:['Schmerzensecho','Reaktion, wenn du Schaden nimmst, 1 Blutladung: Der Angreifer erleidet 1 Blutwürfel + KON-Mod nekrotischen Schaden.',1],
 weit:['Weite Lanze','Die Reichweite deiner Blutlanze steigt auf 36 m.',1],
 ausbluten:['Ausbluten','Triffst du mit der Blutlanze, sinkt die Bewegungsrate des Ziels bis zu deinem nächsten Zug um 3 m.',1],
 vital:['Vitalsicht','Du erkennst bei jeder Kreatur in 18 m, ob sie höchstens die Hälfte ihrer TP hat.',1],
 zunge:['Rote Zunge','Übung in Einschüchtern; hast du sie schon, Expertise.',1],
 stark:['Starkes Blut','Du addierst deinen KON-Mod zum Schaden der Blutlanze.',2],
 bande:['Blutbande','Du kannst mit der Kreatur, die dein Roter Faden markiert, telepathisch sprechen (Reichweite 1,5 km).',5],
 gerinnung:['Schnelle Gerinnung','Wenn du Blutpreis zahlst, erhältst du temporäre TP in Höhe deines ÜB + KON-Mod.',5],
 ruf:['Ruf des Blutes','1 Blutladung: Du wirkst Person bezaubern ohne Zauberplatz (KON als Zauberattribut).',5],
 nebel:['Blutnebel','Aktion, 2 Blutladungen: Eine 4,5-m-Kugel aus rotem Nebel in 18 m versperrt 1 Minute lang jede Sicht (Konzentration).',9]
};
/* ---------- Flüche ---------- */
const CURSES = {
 schwaeche:['Fluch der Schwäche','Bei einem Treffer statt Fluchschaden: Das Ziel zieht bis zum Beginn deines nächsten Zuges 1 Fluchwürfel von jedem seiner Schadenswürfe ab.',2],
 stolpern:['Fluch des Stolperns','Bei einem Treffer statt Fluchschaden: Die Bewegungsrate des Ziels halbiert sich bis zum Ende seines nächsten Zuges, und es kann keine Gelegenheitsangriffe machen.',2],
 offenbarung:['Fluch der Offenbarung','Immer aktiv, solange das Ziel markiert ist: Es kann sich nicht vor dir verstecken; du kennst seine Position, auch wenn es unsichtbar ist, und hast Vorteil auf Motiv erkennen gegen es.',2],
 vergeltung:['Fluch der Vergeltung','Reaktion, wenn dich das markierte Ziel trifft (ÜB-mal pro langer Rast): Es erleidet 2 Fluchwürfel nekrotischen Schaden.',2],
 verwundbar:['Fluch der Verwundbarkeit','Bei einem Treffer statt Fluchschaden: Der nächste Angriff eines Verbündeten gegen das Ziel hat Vorteil.',2],
 schweigen:['Fluch des Schweigens','Bei einem Treffer statt Fluchschaden: CHA-Rettungswurf, bei Misserfolg kann das Ziel bis zum Ende seines nächsten Zuges keine Zauber mit verbaler Komponente wirken.',5],
 angst:['Fluch der Angst','Bei einem Treffer statt Fluchschaden: WEI-Rettungswurf, bei Misserfolg ist das Ziel bis zum Ende seines nächsten Zuges verängstigt.',5],
 fesseln:['Fluch der Fesseln','Bei einem Treffer statt Fluchschaden: STÄ-Rettungswurf, bei Misserfolg ist das Ziel bis zum Ende seines nächsten Zuges festgesetzt.',9],
 verfall:['Fluch des Verfalls','Bei einem Treffer statt Fluchschaden: Das Ziel kann bis zum Beginn deines nächsten Zuges keine TP zurückgewinnen, und sein Widerstand gegen nekrotischen Schaden ist aufgehoben.',9]
};
/* ---------- Gerätemodule ---------- */
const MODULES = {
 daempfer:['Rückstossdämpfer','Reaktion, wenn du getroffen wirst, 1 Zelle: Der Schaden sinkt um 1W10 + INT-Mod.',1],
 impuls:['Impulsantrieb','Bonusaktion, 1 Zelle: Bewegungsrate +6 m bis zum Ende des Zuges; diese Bewegung löst keine Gelegenheitsangriffe aus.',1],
 optik:['Zieloptik','Immer aktiv: Deine Fernkampfangriffe ignorieren halbe Deckung. 1 Zelle: Vorteil auf einen Fernkampfangriff (vor dem Wurf).',1],
 reparatur:['Feldreparatur','Aktion, 1 Zelle: Ein Objekt oder Konstrukt heilt 2W8 + INT-Mod TP, oder eine Kreatur in Rüstung erhält 1W8 + INT-Mod temporäre TP.',1],
 blend:['Blendkapsel','Bonusaktion, 2 Zellen: Kapsel an einen Punkt in 9 m; Kreaturen in 1,5 m Radius machen einen KON-Rettungswurf oder sind bis zum Ende deines nächsten Zuges blind.',1],
 haft:['Haftgranate','Aktion, 1 Zelle: 3-m-Würfel in 18 m wird für 1 Minute schwieriges Gelände; Kreaturen darin machen einen GES-Rettungswurf oder sind bis zum Ende ihres nächsten Zuges festgesetzt.',1],
 schock:['Schockhandschuh','Immer aktiv: Deine waffenlosen Schläge verursachen 1W8 + INT-Mod Blitzschaden. 1 Zelle bei einem Treffer: Das Ziel kann bis zu seinem nächsten Zug keine Reaktionen nutzen.',1],
 haken:['Kletterhaken','Bonusaktion, 1 Zelle: Du ziehst dich bis zu 9 m zu einem festen Punkt, ohne Gelegenheitsangriffe auszulösen.',1],
 schild:['Schildgenerator','Reaktion, wenn du angegriffen wirst, 1 Zelle: +2 RK bis zum Beginn deines nächsten Zuges, auch gegen den auslösenden Angriff.',1],
 analyse:['Analysator','Immer aktiv: Vorteil auf Nachforschungen an Fallen und Mechanismen. Bonusaktion, 1 Zelle: Du erfährst RK, Resistenzen und Immunitäten einer Kreatur in 18 m.',1],
 flamme:['Flammenwerfer','Aktion, 2 Zellen: 4,5-m-Kegel, GES-Rettungswurf gegen 4W6 Feuerschaden, bei Erfolg die Hälfte. +1W6 pro zusätzlicher Zelle.',5],
 tesla:['Teslaspule','Aktion, 2 Zellen: 9-m-Linie, GES-Rettungswurf gegen 3W8 Blitzschaden, bei Erfolg die Hälfte. +1W8 pro zusätzlicher Zelle.',5],
 rakete:['Raketenstiefel','Bonusaktion, 2 Zellen: 1 Minute lang Flugbewegung gleich deiner Bewegungsrate.',5],
 panzer:['Panzerplatten','Immer aktiv: +1 RK, solange du Rüstung trägst.',5],
 rauch:['Rauchwerfer','Aktion, 1 Zelle: 6-m-Kugel aus dichtem Rauch in 18 m, die 1 Minute lang jede Sicht versperrt.',5],
 gravitation:['Gravitationsfalle','Aktion, 3 Zellen: 6-m-Kugel in 36 m, STÄ-Rettungswurf gegen 3W10 Wuchtschaden und festgesetzt bis zum Ende deines nächsten Zuges; bei Erfolg halber Schaden.',15],
 kern:['Überladungskern','Bonusaktion, 1× pro langer Rast: 1 Minute lang kosten deine Module 1 Zelle weniger (mindestens 0).',15],
 phase:['Phasenfeld','Reaktion, wenn du Schaden nimmst, 3 Zellen: Resistenz gegen allen Schaden bis zum Ende des Zuges.',15]
};

const HB_CLASSES = {
 rk:{ name:'Runenmeister', hd:10, prim:['str','dex','int'], saves:['str','int'], skillN:2, skills:['ath','his','arc','ins','inv','prc','sur'], armor:['light','medium','heavy','shield'], weapons:'martial', home:true,
  mastery: step(2,[[4,3],[10,4]]), fightingStyle:2, asi:[4,8,12,16],
  options:{ key:'runes', label:'Runen', n: step(2,[[3,3],[5,4],[7,5],[9,6],[11,7],[13,8],[15,9],[17,10]]), list: RUNES, cost:'Runenaktivierungen' },
  table:(l)=>[['Bekannte Runen',step(2,[[3,3],[5,4],[7,5],[9,6],[11,7],[13,8],[15,9],[17,10]])(l)],['Aktive Runen',step(1,[[3,2],[9,3],[17,4]])(l)],['Runenwürfel',RW_DIE(l)],['Runenstufen',l>=15?'niedere, mittlere, hohe':l>=5?'niedere, mittlere':'niedere']],
  res:(l,c)=>[{k:'rune',n:'Runenaktivierungen (je aktive Rune)',max:step(1,[[3,2],[9,3],[17,4]])(l)*(l>=20?2:1),reset:'short'}],
  feats:[
   [1,'Runenprägung','Nach einer langen Rast prägst du so viele bekannte Runen, wie die Tabelle als aktiv angibt, auf deine Ausrüstung (siehe Ort der Rune). Jede aktive Rune wirkt dauerhaft und kann einmal pro kurzer Rast aktiviert werden. Runen-SG = 8 + ÜB + INT-Mod. Mittlere Runen ab Stufe 5, hohe ab Stufe 15.'],
   [1,'Waffenmeisterschaft','Du nutzt die Meisterschaft von so vielen Waffen, wie die Tabelle angibt.'],
   [2,'Kampfstil','Du erhältst ein Kampfstil-Talent.'],
   [2,'Runenkunde','Du kannst Magie entdecken und Identifizieren als Ritual wirken, ohne Material; Schriften und Runen verstehst du, als wären sie in einer dir bekannten Sprache.'],
   [3,'Aufflammende Rune','Reaktion, wenn dich eine Kreatur in 1,5 m mit einem Nahkampfangriff trifft und mindestens eine deiner Runen aktiv ist: Das Zeichen glüht auf und brennt sich ihr ein. Sie erleidet 1 Runenwürfel Energieschaden. Die Rune wird dabei nicht verbraucht.'],
   [3,'Runentradition','Wähle eine Unterklasse.'],
   [5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
   [7,'Runenwiderhall','Aktivierst du eine Rune, erhältst du 1 Runenwürfel + INT-Mod temporäre TP.'],
   [9,'Lebende Schrift','Bei einer kurzen Rast darfst du eine aktive Rune gegen eine andere bekannte Rune tauschen.'],
   [11,'Runenschlag','Einmal pro Zug verursacht ein Treffer mit einer Waffe, auf der eine Rune aktiv ist, zusätzlich 1 Runenwürfel Energieschaden.'],
   [13,'Gefestigte Prägung','Solange mindestens eine Rune aktiv ist, hast du Vorteil auf Rettungswürfe gegen bezaubert und verängstigt.'],
   [15,'Hohe Runen','Du darfst hohe Runen lernen und prägen.'],
   [20,'Meister der Runen','Jede aktive Rune kann zweimal pro kurzer Rast aktiviert werden.']
  ],
  subs:[
   { id:'guard', name:'Tradition der Wächterrunen', grant:{3:['schutz']}, res:(l)=> l>=14?[{k:'rkboll',n:'Runenbollwerk',max:1,reset:'long'}]:[], feats:[
    [3,'Schildwacht','Du kennst die Schutzrune zusätzlich. Als Reaktion, wenn eine Kreatur in 1,5 m einen anderen als dich angreift, gibst du dem Angriff Nachteil.'],
    [6,'Geteilter Schutz','Die Aktivierung deiner Schutzrune darf auch den Schaden eines Verbündeten in 9 m verringern.'],
    [10,'Unverrückbar','Du und deine Verbündeten in 3 m habt Vorteil auf Rettungswürfe gegen den Zustand verängstigt sowie gegen Effekte, die euch umwerfen (liegend) oder verschieben.'],
    [14,'Runenbollwerk','Aktion, 1× pro langer Rast: Du und deine Verbündeten in 3 m habt 1 Minute lang Resistenz gegen alle Schadensarten ausser psychischem Schaden.'],
    [18,'Lebendige Festung','+1 RK, solange mindestens drei Runen aktiv sind. Die Schutzrune kannst du zweimal pro kurzer Rast aktivieren.']]},
   { id:'war', name:'Tradition der Kriegsrunen', grant:{3:['glut']}, res:(l)=> l>=18?[{k:'rksturm',n:'Runensturm',max:1,reset:'long'}]:[], feats:[
    [3,'Runenklinge','Du kennst die Glutrune zusätzlich. Einmal pro Zug verursacht ein Treffer mit einer runenbeschrifteten Waffe +1 Runenwürfel Schaden (Feuer, Kälte, Blitz oder Schall nach Wahl).'],
    [6,'Überladung','Aktivierst du eine Waffenrune, hast du Vorteil auf deinen nächsten Angriff gegen dasselbe Ziel in diesem Zug.'],
    [10,'Elementarer Ausbruch','Bei einem kritischen Treffer mit einer runenbeschrifteten Waffe machen Kreaturen deiner Wahl in 3 m um das Ziel einen GES-Rettungswurf – 2 Runenwürfel Schaden, bei Erfolg die Hälfte.'],
    [14,'Zweite Ladung','Waffenrunen kannst du zweimal pro kurzer Rast aktivieren.'],
    [18,'Runensturm','Bonusaktion, 1× pro langer Rast: 1 Minute lang verursacht Runenklinge +2 Runenwürfel, und jeder Treffer setzt die Bewegungsrate des Ziels bis zu deinem nächsten Zug auf 0.']]},
   { id:'shift', name:'Tradition der Wandelrunen', grant:{3:['sturm']}, res:(l,c)=>[l>=18?{k:'rkgleit',n:'Gleitschrift',max:2*c.pb,reset:'short'}:{k:'rkgleit',n:'Gleitschrift',max:c.pb,reset:'short'}].concat(l>=14?[{k:'rkphase',n:'Phasenschritt',max:1,reset:'short'}]:[]), feats:[
    [3,'Gleitschrift','Du kennst die Sturmschrittrune zusätzlich. Bonusaktion: Teleport bis 6 m an einen sichtbaren Ort, ÜB-mal pro kurzer Rast.'],
    [6,'Versetzen','Einmal pro Zug, wenn du mit einer runenbeschrifteten Waffe triffst, verursachst du 1 Runenwürfel Energieschaden mehr und darfst das Ziel (höchstens gross) 3 m verschieben oder mit ihm die Plätze tauschen, wenn es in Reichweite ist.'],
    [10,'Weite Klinge','Deine Nahkampfreichweite mit runenbeschrifteten Waffen steigt um 1,5 m.'],
    [14,'Phasenschritt','Reaktion, wenn du angegriffen wirst, 1× pro kurzer Rast: Der Angriff hat Nachteil, danach teleportierst du dich bis zu 6 m.'],
    [18,'Wandelmeister','Gleitschrift reicht 12 m weit und kann doppelt so oft genutzt werden.']]}
  ]},
 bw:{ name:'Blutweber', hd:8, prim:['con'], saves:['con','cha'], skillN:2, skills:['arc','itm','med','ins','rel','sur'], armor:['light'], weapons:'simple', home:true,
  asi:[4,8,12,16],
  options:{ key:'rites', label:'Blutriten', n: (l)=> l<2?0:step(2,[[5,3],[9,4],[15,5]])(l), list: RITES },
  table:(l)=>[['Blutladungen',step(3,[[5,4],[11,5],[17,6]])(l)],['Blutwürfel',RW_DIE(l)],['Blutlanze',step(1,[[5,2],[11,3],[17,4]])(l)+' Strahl(en), je 1W10'],['Blutpreis',(l>=13?Math.ceil(l/2):l+2)+' TP'],['Blutriten',l<2?'—':step(2,[[5,3],[9,4],[15,5]])(l)]],
  res:(l,c)=>[{k:'blood',n:'Blutladungen',max:step(3,[[5,4],[11,5],[17,6]])(l),reset:'short'},{k:'bwself',n:'Blutstillung (selbst)',max:1,reset:'short'}].concat(l>=15?[{k:'bloodbann',n:'Blutbann',max:1,reset:'long'}]:[]),
  feats:[
   [1,'Blutmagie','Konstitution ist dein Blutattribut. Blut-SG = 8 + ÜB + KON-Mod, Blutangriff = ÜB + KON-Mod. Blutlanze: Als Magieaktion feuerst du einen Strahl auf eine Kreatur in 18 m ab. Führe einen Fernkampfangriff mit deinem Blutangriffsbonus aus. Ein Treffer verursacht 1W10 nekrotischen Schaden. Ab Blutweberstufe 5 erzeugst du zwei Strahlen, ab Stufe 11 drei und ab Stufe 17 vier. Würfle für jeden Strahl einen eigenen Angriff; die Ziele dürfen unterschiedlich sein.'],
   [1,'Blutladungen','Deine Blutladungen (Tabelle) kehren bei einer kurzen oder langen Rast zurück.'],
   [1,'Blutpreis','Einmal pro Zug darfst du statt einer Blutladung Trefferpunkte opfern (Tabelle: Stufe + 2, ab Stufe 13 nur die halbe Stufe). Temporäre TP zählen nicht, und du kannst dadurch nicht unter 1 TP fallen. Blutstillung, die du so bezahlst, heilt höchstens so viele TP, wie du geopfert hast: Aus einer Wunde fliesst nicht mehr, als in ihr war.'],
   [1,'Blutstillung','Bonusaktion, 1 Blutladung: Eine berührte Kreatur heilt 2 Blutwürfel + KON-Mod TP. Dich selbst kannst du so nur einmal pro kurzer Rast heilen.'],
   [2,'Roter Faden','Bonusaktion, 1 Blutladung: Markiere eine Kreatur in 18 m bis zu deiner nächsten Rast (keine Konzentration). Einmal pro Zug, wenn du ihr Schaden zufügst, erleidet sie +1 Blutwürfel nekrotischen Schaden. Fällt sie auf 0 TP, kannst du die Markierung als Bonusaktion kostenlos übertragen.'],
   [2,'Blutriten','Du lernst Blutriten (Anzahl siehe Tabelle). Nach einem Stufenaufstieg darfst du einen austauschen.'],
   [3,'Am Faden reissen','Reaktion, wenn die von deinem Roten Faden markierte Kreatur in 18 m einen Angriff macht: Du reisst am Faden, und ihr Hieb gerät aus der Bahn. Zieh 1 Blutwürfel von ihrem Angriffswurf ab. Du darfst das auch erst nach dem Wurf tun, aber bevor feststeht, ob sie trifft.'],
   [3,'Bluttradition','Wähle eine Unterklasse.'],
   [5,'Verdichtetes Blut','Resistenz gegen nekrotischen Schaden.'],
   [7,'Blutsinn','Bonusaktion, 1 Blutladung: 1 Minute lang nimmst du jede Kreatur mit Blut in 9 m wahr, auch unsichtbare und verborgene.'],
   [9,'Aderbann','Aktion, 1 Blutladung: Eine Kreatur in 18 m macht einen KON-Rettungswurf oder ist 1 Minute festgesetzt (Wiederholung am Ende jedes ihrer Züge; Konzentration).'],
   [13,'Unerschöpflich','Blutpreis kostet nur noch die halbe Stufe (aufgerundet).'],
   [15,'Blutbann','Reaktion, wenn eine Kreatur in 18 m einen Zauber wirkt, 2 Blutladungen, 1× pro langer Rast: KON-Rettungswurf, bei Misserfolg scheitert der Zauber.'],
   [20,'Herr des roten Fadens','Roter Faden kann zwei Kreaturen gleichzeitig markieren. Würfelst du Initiative und hast weniger als 2 Blutladungen, erhältst du 2 zurück.']
  ],
  subs:[
   { id:'battle', name:'Tradition des Schlachtbluts', res:(l)=> l>=18?[{k:'bwundying',n:'Unsterbliches Blut',max:1,reset:'long'}]:[], feats:[
    [3,'Kriegsblut','Übung mit mittelschwerer Rüstung, Schilden und Kriegswaffen; du nutzt KON für Angriff und Schaden mit Waffen. Bei einem Waffentreffer kannst du 1 Blutladung ausgeben: +2 Blutwürfel nekrotischer Schaden.'],
    [6,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an; einen der Angriffe darfst du durch einen Strahl der Blutlanze ersetzen.'],
    [6,'Blutrausch','Zahlst du Blutpreis, erhältst du temporäre TP in halber Höhe der geopferten TP (abgerundet), ab Stufe 10 in voller Höhe.'],
    [10,'Kochendes Blut','Kriegsblut verursacht 3 Blutwürfel statt 2. Dein Blut zischt auf der Klinge, bevor sie trifft.'],
    [14,'Rote Ernte','Bringst du eine Kreatur auf 0 TP, erhältst du 1 Blutladung zurück (einmal pro Zug).'],
    [18,'Unsterbliches Blut','Fällst du auf 0 TP, hast du stattdessen die Hälfte deiner maximalen TP. 1× pro langer Rast.']]},
   { id:'vein', name:'Tradition der Aderkunde', grant:{3:['ausbluten']}, res:(l)=>(l>=14?[{k:'bwmario',n:'Marionette',max:1,reset:'long'}]:[]).concat(l>=18?[{k:'bwherz',n:'Herz anhalten',max:1,reset:'long'}]:[]), feats:[
    [3,'Schwächender Faden','Die vom Roten Faden markierte Kreatur zieht 1W4 von Rettungswürfen gegen deine Blutfähigkeiten ab. Du lernst den Blutritus Ausbluten zusätzlich.'],
    [6,'Fluchgeflecht','Roter Faden und Aderbann reichen 36 m weit. Einmal pro Runde darfst du der markierten Kreatur Nachteil auf einen Angriff oder eine Probe geben (vor dem Wurf, keine Aktion).'],
    [10,'Straffer Faden','Dein Roter Faden verursacht 2 Blutwürfel statt 1. Er schneidet ein, sobald sich das Ziel rührt.'],
    [10,'Geteiltes Leid','Reaktion, wenn du Schaden nimmst, 1 Blutladung: Die Hälfte des Schadens erleidet stattdessen die markierte Kreatur.'],
    [14,'Marionette','Aktion, 2 Blutladungen, 1× pro langer Rast: Die markierte Kreatur macht einen KON-Rettungswurf; bei Misserfolg bewegst du sie bis zu 4,5 m, und sie nutzt ihre Reaktion für einen Angriff gegen ein Ziel deiner Wahl.'],
    [18,'Herz anhalten','Aktion, 1× pro langer Rast: Die markierte Kreatur macht einen KON-Rettungswurf – 10 Blutwürfel nekrotischer Schaden, bei Erfolg die Hälfte.']]},
   { id:'life', name:'Tradition des Lebenswebers', res:(l)=>(l>=14?[{k:'bwnetz',n:'Lebensnetz',max:1,reset:'long'}]:[]).concat(l>=18?[{k:'bwherz2',n:'Zweiter Herzschlag',max:1,reset:'long'}]:[]), feats:[
    [3,'Lebensfluss','Blutstillung reicht 9 m weit und heilt zusätzlich deinen KON-Mod. Bonusaktion: Du opferst bis zu deiner doppelten Stufe an TP; eine Kreatur in 9 m heilt genauso viel.'],
    [6,'Gemeinsamer Puls','Heilst du eine andere Kreatur, heilst du selbst die Hälfte der tatsächlich wiederhergestellten TP (abgerundet, einmal pro Runde). Heilung, die mit Blutpreis oder durch Opfern eigener TP (z. B. Lebensfluss) bezahlt wurde, löst Gemeinsamer Puls nicht aus. Überheilung, Selbstheilung und temporäre TP zählen nicht.'],
    [10,'Stabilisieren','Reaktion, wenn ein Verbündeter in 18 m auf 0 TP fällt, 1 Blutladung: Er hat stattdessen 1 TP + 1 Blutwürfel.'],
    [14,'Lebensnetz','Aktion, 1× pro langer Rast: Bis zu sechs Kreaturen in 9 m heilen je 3 Blutwürfel + KON-Mod.'],
    [18,'Zweiter Herzschlag','Fällt ein Verbündeter in 18 m auf 0 TP, hat er stattdessen die Hälfte seiner maximalen TP. 1× pro langer Rast.']]}
  ]},
 fk:{ name:'Fluchklinge', hd:10, prim:['str','dex','cha'], saves:['dex','cha'], skillN:2, skills:['acr','ath','dec','itm','ins','prc','arc'], armor:['light','medium','shield'], weapons:'martial', home:true,
  mastery: ()=>2, fightingStyle:2, asi:[4,8,12,16],
  options:{ key:'curses', label:'Flüche', n:(l)=> l<2?0:step(2,[[5,3],[9,4],[13,5],[17,6]])(l), list: CURSES },
  table:(l)=>[['Fluchmarke',(l>=20?'unbegrenzt':(2+Math.floor((l-1)/4))+'×')],['Fluchwürfel','1'+RW_DIE(l)],['Flüche',l<2?'—':step(2,[[5,3],[9,4],[13,5],[17,6]])(l)],['Markendauer',l>=9?'1 Stunde':'1 Minute']],
  res:(l,c)=> (l>=20?[]:[{k:'mark',n:'Fluchmarke',max:2+Math.floor((l-1)/4),reset:'short'}]).concat(l>=3?[{k:'fkeye',n:'Böser Blick',max:c.pb,reset:'long'}]:[]),
  feats:[
   [1,'Fluchmarke','Bonusaktion: Markiere eine Kreatur in 18 m (1 Minute, keine Konzentration; Nutzungen siehe Tabelle, alle zurück bei einer kurzen oder langen Rast). Einmal pro Zug, wenn du sie mit einer Waffe triffst, verursachst du entweder 1 Fluchwürfel nekrotischen oder psychischen Schaden oder löst einen deiner Flüche aus. Fällt das Ziel auf 0 TP, kannst du die Marke als Bonusaktion kostenlos versetzen. Fluch-SG = 8 + ÜB + CHA-Mod.'],
   [1,'Waffenmeisterschaft','Meisterschaft von zwei Waffen deiner Wahl.'],
   [2,'Kampfstil','Du erhältst ein Kampfstil-Talent.'],
   [2,'Flüche','Du lernst Flüche (Anzahl siehe Tabelle). Nach einem Stufenaufstieg darfst du einen austauschen.'],
   [3,'Böser Blick','Reaktion, ÜB-mal pro langer Rast, wenn die von dir markierte Kreatur in 18 m einen Rettungswurf besteht: Dein Blick trifft sie, und das Glück verlässt sie. Zieh 1 Fluchwürfel von ihrem Wurf ab; reicht er dann nicht mehr, ist er misslungen.'],
   [3,'Fluchpfad','Wähle eine Unterklasse.'],
   [3,'Verfluchte Präzision','Gegen dein markiertes Ziel erzielst du bei 19–20 einen kritischen Treffer.'],
   [5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
   [7,'Fluchgespür','Vorteil auf Rettungswürfe gegen Zauber und Fähigkeiten deines markierten Ziels.'],
   [9,'Unentrinnbar','Die Fluchmarke hält 1 Stunde und reicht 36 m weit.'],
   [11,'Doppelfluch','Deine Fluchmarke verursacht 2 Fluchwürfel statt 1. Löst du stattdessen einen Fluch aus, verursachst du zusätzlich 1 Fluchwürfel Schaden.'],
   [13,'Springende Marke','Fällt das markierte Ziel auf 0 TP, springt die Marke als Reaktion auf eine Kreatur in 9 m davon.'],
   [15,'Verfluchte Haut','Reaktion, wenn dich dein markiertes Ziel trifft: Du hast Resistenz gegen den Schaden dieses Treffers.'],
   [20,'Herr der Flüche','Die Fluchmarke kostet keine Nutzungen mehr, und du kannst zwei Kreaturen gleichzeitig markieren.']
  ],
  subs:[
   { id:'blade', name:'Pfad der Verfluchten Klinge', feats:[
    [3,'Gebundene Klinge','Nach einer langen Rast bindest du eine Waffe an dich. Mit ihr nutzt du CHA statt STÄ oder GES für Angriff und Schaden, und sie gilt als magisch.'],
    [6,'Hunger der Klinge','Triffst du dein markiertes Ziel mit der gebundenen Klinge, erhältst du CHA-Mod temporäre TP (einmal pro Zug).'],
    [10,'Gierige Klinge','Deine Reichweite mit der gebundenen Klinge steigt um 1,5 m: Sie streckt sich nach ihrer Beute.'],
    [14,'Seelendurst','Fällt dein markiertes Ziel auf 0 TP, heilst du Fluchklingen-Stufe + CHA-Mod TP.'],
    [18,'Meisterklinge','Gegen dein markiertes Ziel erzielst du bei 18–20 einen kritischen Treffer; bei einem kritischen Treffer löst du zusätzlich einen Fluch aus.']]},
   { id:'judge', name:'Pfad des Bannrichters', grant:{3:['schwaeche','schweigen']}, res:(l)=>(l>=10?[{k:'fkurteil',n:'Einspruch',max:1,reset:'short'}]:[]).concat(l>=18?[{k:'fklast',n:'Letztes Urteil',max:1,reset:'long'}]:[]), feats:[
    [3,'Richterspruch','Du lernst Fluch der Schwäche und Fluch des Schweigens zusätzlich (sie zählen nicht gegen deine Anzahl). Dein Fluch-SG steigt um 1. Löst du einen Fluch aus, verursacht deine Fluchmarke trotzdem ihren vollen Schaden.'],
    [6,'Bannkreis','Dein markiertes Ziel kann sich nicht teleportieren oder die Ebene wechseln, ausser es schafft einen CHA-Rettungswurf.'],
    [10,'Einspruch','Reaktion, wenn dein markiertes Ziel einen Zauber wirkt, 1× pro kurzer Rast: CHA-Rettungswurf, bei Misserfolg scheitert der Zauber.'],
    [14,'Bindendes Urteil','Rettungswürfe gegen deine Flüche haben Nachteil, wenn das Ziel in diesem Zug schon von dir getroffen wurde.'],
    [18,'Letztes Urteil','Aktion, 1× pro langer Rast: Dein markiertes Ziel macht einen CHA-Rettungswurf. Hat es höchstens 50 TP, fällt es bei Misserfolg auf 0 TP und erleidet bei Erfolg 6 Fluchwürfel psychischen Schaden. Hat es mehr als 50 TP, erleidet es 6 Fluchwürfel psychischen Schaden, bei Erfolg die Hälfte. Die SL wertet aus; du musst die TP nicht kennen.']]},
   { id:'shadow', name:'Pfad des Schattenjägers', res:(l,c)=>[{k:'fkstep',n:'Schattenschritt',max:c.pb,reset:'long'}].concat(l>=14?[{k:'fkinvis',n:'Unsichtbarer Jäger',max:1,reset:'short'}]:[]), feats:[
    [3,'Schattenschritt','Dunkelsicht 18 m (oder +9 m). Bonusaktion, ÜB-mal pro langer Rast: Teleport bis 9 m an einen Ort im Dämmerlicht oder Dunkel. Dein nächster Angriff in diesem Zug hat Vorteil.'],
    [6,'Fährte','Entfernt sich dein markiertes Ziel von dir, sinkt seine Bewegungsrate um 3 m. Du kannst Spurt als Bonusaktion nutzen, wenn du dich auf das markierte Ziel zubewegst.'],
    [10,'Aus dem Schatten','Schattenschritt führt dich auch bei Licht in den Schatten einer Kreatur in 9 m: Du erscheinst direkt neben ihr. Einmal in einem Zug, in dem du ihn genutzt hast, verursacht ein Waffentreffer +1 Fluchwürfel nekrotischen Schaden.'],
    [14,'Unsichtbarer Jäger','Bonusaktion, 1× pro kurzer Rast: Du bist bis zum Ende deines nächsten Zuges unsichtbar.'],
    [18,'Jagdende','Triffst du dein markiertes Ziel und hast es in diesem Kampf schon vorher selbst getroffen, verursachst du einmal pro Zug +2 Fluchwürfel Schaden. Treffer von Verbündeten zählen nicht; die SL bestätigt.']]}
  ]},
 ma:{ name:'Maschinist', hd:8, prim:['int'], saves:['con','int'], skillN:2, skills:['arc','his','inv','slt','prc','sur'], armor:['light','medium','shield'], weapons:'simple', home:true,
  extraWeapons:['hcrossbow','hvcrossbow','pistol','musket'], fightingStyle:2, asi:[4,8,12,16],
  options:{ key:'modules', label:'Gerätemodule', n: step(4,[[3,5],[5,6],[7,7],[9,8],[11,9],[13,10],[15,11],[17,12]]), list: MODULES },
  table:(l)=>[['Bekannte Module',step(4,[[3,5],[5,6],[7,7],[9,8],[11,9],[13,10],[15,11],[17,12]])(l)],['Aktive Module',step(2,[[3,3],[7,4],[11,5],[15,6]])(l)],['Energiezellen',step(2,[[3,3],[5,4],[7,5],[9,6],[11,7],[13,8],[15,9],[17,10]])(l)],['Modulstufen',l>=15?'Grund, verbessert, Meister':l>=5?'Grund, verbessert':'Grund']],
  res:(l,c)=>[{k:'cells',n:'Energiezellen',max:step(2,[[3,3],[5,4],[7,5],[9,6],[11,7],[13,8],[15,9],[17,10]])(l),reset:'short'}].concat(l>=13?[{k:'maswap',n:'Schnellwechsel',max:1,reset:'long'}]:[]).concat(l>=20?[{k:'genius',n:'Genie',max:1,reset:'long'}]:[]),
  feats:[
   [1,'Präzisionsmechanik','Du bist geübt mit Handarmbrust, schwerer Armbrust, Pistole und Muskete und nutzt INT statt GES für Angriff und Schaden mit Armbrüsten und Feuerwaffen. Die Eigenschaft Laden dieser Waffen ignorierst du. Geräte-SG = 8 + ÜB + INT-Mod.'],
   [1,'Gerätemodule','Nach einer langen Rast bringst du so viele bekannte Module an deiner Ausrüstung an, wie die Tabelle als aktiv angibt. Viele Module kosten Energiezellen; diese kehren bei einer kurzen oder langen Rast zurück. Verbesserte Module ab Stufe 5, Meistermodule ab 15.'],
   [2,'Kampfstil','Du erhältst ein Kampfstil-Talent.'],
   [2,'Tüftlerblick','Expertise mit Tüftlerwerkzeug und Diebeswerkzeug. Du kannst Identifizieren als Ritual wirken.'],
   [2,'Schnellbau','Bei einer kurzen Rast darfst du ein aktives Modul gegen ein anderes bekanntes tauschen.'],
   [3,'Rückstossladung','Reaktion, 1 Energiezelle, wenn sich dir eine Kreatur auf 1,5 m nähert: Eine Druckkapsel an deinem Gürtel geht los. Die Kreatur (höchstens gross) macht einen STÄ-Rettungswurf gegen deinen Geräte-SG oder wird 3 m weggestossen.'],
   [3,'Spezialisierung','Wähle eine Unterklasse.'],
   [5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
   [5,'Überladene Geschosse','Einmal pro Zug verursacht ein Treffer mit einer Armbrust, einer Feuerwaffe oder dem Schockhandschuh zusätzlich 1W6 Blitzschaden, ab Stufe 11 2W6 und ab Stufe 17 3W6. Spulen knistern, und es riecht nach Gewitter und heissem Metall.'],
   [7,'Reflexschutz','Vorteil auf GES-Rettungswürfe gegen Fallen, Explosionen und Flächeneffekte.'],
   [9,'Überdruck','Einmal pro Zug, wenn ein Modul Schaden verursacht, addierst du deinen INT-Mod zu einem Schadenswurf.'],
   [11,'Notreserve','Würfelst du Initiative und hast weniger als 2 Energiezellen, erhältst du 2 zurück.'],
   [13,'Schnellwechsel','Als Bonusaktion tauschst du ein aktives Modul gegen ein bekanntes, 1× pro langer Rast.'],
   [15,'Meistermodule','Du darfst Meistermodule bauen.'],
   [17,'Perfektionierte Technik','Dein Geräte-SG und deine Angriffe mit Armbrüsten und Feuerwaffen erhalten +1.'],
   [20,'Genie','Würfelst du Initiative, erhältst du alle Energiezellen zurück. 1× pro langer Rast.']
  ],
  subs:[
   { id:'combat', name:'Kampfingenieur', res:(l)=> l>=14?[{k:'masuit',n:'Schlachtanzug',max:1,reset:'long'}]:[], feats:[
    [3,'Panzerschmied','Übung mit schwerer Rüstung und Kriegswaffen. Deine Rüstung gibt dir +1 RK, solange du sie selbst gewartet hast (eine kurze Rast).'],
    [3,'Waffenmodifikation','Eine Waffe verursacht einmal pro Zug zusätzlich 1W6 Blitz-, Feuer- oder Schallschaden.'],
    [6,'Verstärkte Modifikation','Deine Waffenmodifikation verursacht 2W6, ab Stufe 14 3W6. Du verlangst der Waffe mehr ab, als sie aushalten dürfte.'],
    [10,'Reaktivpanzer','Dein Rückstossdämpfer verringert den Schaden zusätzlich um deine Maschinisten-Stufe.'],
    [14,'Schlachtanzug','Bonusaktion, 1× pro langer Rast: 1 Minute lang +2 RK und Resistenz gegen Wucht-, Stich- und Hiebschaden.'],
    [18,'Kriegsmaschine','Mit der Angriffsaktion greifst du dreimal an.']]},
   { id:'field', name:'Feldtechniker', res:(l)=> l>=10?[{k:'maimp1',n:'Federfall (gratis)',max:1,reset:'long'},{k:'maimp2',n:'Spinnenklettern (gratis)',max:1,reset:'long'},{k:'maimp3',n:'Unsichtbares sehen (gratis)',max:1,reset:'long'}]:[], feats:[
    [3,'Fallenbauer','Aktion oder anstelle eines Angriffs deiner Angriffsaktion, 1 Zelle: Du wirfst eine Falle auf einen Punkt in 9 m (1,5-m-Würfel, bis zu einer Stunde). Steht dort schon eine Kreatur, löst die Falle sofort aus, sonst, sobald jemand sie betritt. Die Kreatur macht einen GES-Rettungswurf gegen 2W10 + deine Maschinistenstufe Stichschaden und ist bis zum Ende ihres nächsten Zuges festgesetzt; bei Erfolg halber Schaden. Höchstens eine Falle pro Zug. Gelegt bleiben höchstens so viele Fallen, wie dein Übungsbonus beträgt; legst du eine weitere, zerfällt die älteste. Expertise in Nachforschungen.'],
    [6,'Fernzünder','Reichweiten deiner Fallen, Kapseln und Granaten verdoppeln sich; Fallen kannst du als Bonusaktion aus 18 m auslösen; sie erfassen dann jede Kreatur im Umkreis von 1,5 m.'],
    [10,'Improvisation','Je 1× pro langer Rast wirkst du Federfall, Spinnenklettern und Unsichtbares sehen ohne Zauberplatz (INT als Zauberattribut): Fallschirm, Haftsohlen und Geisterbrille hast du aus Resten gebaut.'],
    [14,'Barrikade','Aktion, 2 Zellen: Eine 6 m lange Wand in 9 m gibt 1 Minute lang Dreivierteldeckung.'],
    [18,'Meistertechniker','Ausserhalb des Kampfes kosten deine Module keine Energiezellen.']]},
   { id:'alch', name:'Alchemistischer Konstrukteur', res:(l)=> l>=18?[{k:'mawerk',n:'Grosses Werk',max:1,reset:'long'}]:[], feats:[
    [3,'Phiolen','Bonusaktion, 1 Zelle: Du wirfst eine Phiole (18 m, Fernkampfangriff mit INT): 2W6 + INT-Mod Feuer- oder Säureschaden – oder eine Heilphiole: Eine Kreatur heilt 1W8 + INT-Mod TP.'],
    [6,'Reagenzienkunde','Resistenz gegen Säure- und Giftschaden; Übung mit Alchemistenzubehör.'],
    [10,'Konzentrat','Deine Schadensphiolen verursachen 3W6 + INT-Mod und treffen auch Kreaturen in 1,5 m um das Ziel (GES-Rettungswurf, halber Schaden).'],
    [14,'Klebstoffbombe','Aktion, 2 Zellen: 4,5-m-Kugel in 18 m, GES-Rettungswurf oder 1 Minute festgesetzt (Wiederholung am Ende jedes Zuges).'],
    [18,'Grosses Werk','Aktion, 1× pro langer Rast: 6-m-Kugel in 45 m, GES-Rettungswurf gegen 8W6 Feuer- und 8W6 Säureschaden, bei Erfolg die Hälfte.']]}
  ]}
};
const runeUses=(c,o,k)=>o.lvl>=20||(o.lvl>=18&&c.subOf('rk')==='guard'&&k==='schutz')||(o.lvl>=14&&c.subOf('rk')==='war'&&RUNES[k]?.[1]==='Waffe')?2:1;
const OPT_EXTRA_RES = { vergeltung: (c) => ({ k: 'fkverg', n: 'Fluch der Vergeltung', max: c.pb, reset: 'long' }), ewig: () => ({ k: 'rkewig', n: 'Ewigkeitsrune (0 TP verhindern)', max: 1, reset: 'long' }), kern: () => ({ k: 'makern', n: 'Überladungskern', max: 1, reset: 'long' }) };
for (const [id, C] of Object.entries(HB_CLASSES)) {
  C.sub = { id: C.subs[0].id, name: C.subs[0].name, lv:[3,6,10,14,18] }; C.subFeats = C.subs[0].feats;
  const orig = C.res;
  C.res = (l, c) => {
    let r = orig ? orig(l, c) : [];
    const e = (c.classes || []).find((x) => x.id === id);
    if (e && l >= 3) { const sb = C.subs.find((x) => x.id === e.m.sub); if (sb && sb.res) r = r.concat(sb.res(l, c)); }
    const os=(c.optSets||[]).find(o=>o.cls===id);
    if(id==='rk'&&os){const ru=r.find(x=>x.k==='rune');if(ru)ru.max=os.active.filter(k=>k!=='ewig').reduce((n,k)=>n+runeUses(c,os,k),0);}
    for(const k of (id==='rk'?os?.active:os?.use)||[])if(OPT_EXTRA_RES[k])r.push(OPT_EXTRA_RES[k](c));
    return r;
  };
}
Object.assign(CLASSES, HB_CLASSES);

/* ---------- Völker ---------- */
Object.assign(SPECIES, {
 mykori:{ name:'Mykori', size:'Klein oder Mittelgross', speed:9, dv:18, spellAbility:true, home:true,
  traits:(c)=>[['Dunkelsicht','18 m.'],['Sporenflüstern','Du kannst einer bereitwilligen Kreatur in 9 m lautlos eine kurze Botschaft oder Stimmung übermitteln; sie kann dir auf dieselbe Weise antworten.'],['Fäulnisfest','Resistenz gegen Giftschaden und Vorteil auf Rettungswürfe gegen vergiftet und Krankheiten.'],['Sporenwolke','Bonusaktion, ÜB-mal pro langer Rast: Bis zu zwei Kreaturen deiner Wahl in 3 m machen einen KON-Rettungswurf (SG ' + (8 + c.mod.con + c.pb) + ') oder sind bis zum Ende deines nächsten Zuges vergiftet.'],['Myzelmagie','Druidenkunst; ab Stufe 3 Verstricken, ab 5 Spurloses Gehen (je 1× pro langer Rast ohne Platz).']],
  spells:(c)=>['druidcraft'].concat(c.level>=3?['entangle']:[]).concat(c.level>=5?['pass-without-trace']:[]),
  res:(c)=>[{k:'spores',n:'Sporenwolke',max:c.pb,reset:'long'}] },
 vesperkin:{ name:'Dämmerling', size:'Klein oder Mittelgross', speed:9, dv:36, skillPick:['prc','ste'], spellAbility:true, home:true,
  traits:(c)=>[['Dunkelsicht','36 m.'],['Dämmerungssinn','Übung in Wahrnehmung oder Heimlichkeit.'],['Schattenerbe','Resistenz gegen nekrotischen Schaden.'],['Schattenschritt','Bonusaktion, ÜB-mal pro langer Rast: Im Dämmerlicht oder Dunkel teleportierst du dich bis zu 9 m an einen Ort, der ebenfalls im Dämmerlicht oder Dunkel liegt.'],['Dämmerzauber','Kleine Illusion; ab Stufe 3 Selbstverkleidung, ab 5 Dunkelheit (je 1× pro langer Rast ohne Platz).']],
  spells:(c)=>['minor-illusion'].concat(c.level>=3?['disguise-self']:[]).concat(c.level>=5?['darkness']:[]),
  res:(c)=>[{k:'vstep',n:'Schattenschritt',max:c.pb,reset:'long'}] },
 steinblut:{ name:'Steinblütiger', size:'Mittelgross', speed:9, dv:0, skillPick:['inv','sur'], home:true, natAc:13,
  traits:(c)=>[['Steinhaut','Ohne Rüstung ist deine RK 13 + GES-Mod (ein Schild ist erlaubt).'],['Fester Stand','Vorteil auf Würfe gegen Umwerfen, Verschieben und Wegstossen, solange du auf festem Boden stehst.'],['Steinleser','Übung in Nachforschungen oder Überlebenskunst. Untersuchst du Fels oder Mauerwerk, darfst du der Spielleitung eine Frage zu Alter oder Stabilität stellen.'],['Steinwerdung','Reaktion, wenn du Schaden nimmst (ausser psychischem), ÜB-mal pro langer Rast: Du hast Resistenz gegen diesen Schaden.']],
  res:(c)=>[{k:'stoneform',n:'Steinwerdung',max:c.pb,reset:'long'}] }
});
Object.assign(MC_ARMOR, { rk: ['light', 'medium', 'shield'], bw: ['light'], fk: ['light', 'medium', 'shield'], ma: ['light', 'medium', 'shield'] });
Object.assign(MC_PREREQ, { rk: [['str', 'dex'], ['int']], bw: [['con']], fk: [['cha']], ma: [['int']] });
MC_MARTIAL.push('rk', 'fk');

/* Heldenbuch Erweiterung: Datenmodul, eigene Regeln. Additiv für v1.9.46.
 * Feature- und Unterklassennamen sind DE; EN-Bezeichnungen werden zusätzlich gehalten.
 * Neue Mechaniken sind explizite Tischregeln, keine versteckten Änderungen an Standardregeln. */
const HX_DIE = step(4, [[5,6],[11,8],[17,10]]);
const HX_PULSE = step(1, [[5,2],[11,3],[17,4]]);
/* Vollstrecker (PO 25.12.): Würfelzahl des Urteils nach 0, 1, 2 … eigenen früheren Waffentreffern am selben Ziel in diesem Kampf */
const HX_JUDGE_KEYS = ['hx_exec_full','hx_exec_blood','hx_exec_two','hx_exec_three','hx_exec_quarter'];
const hxJudgeSteps = l => l>=20?[1,3,4,5,6]:l>=17?[1,3,4,5]:l>=11?[1,3,4]:l>=9?[1,2,3]:[1,2];
const hxWounded = k => HX_JUDGE_KEYS.indexOf(k)>0;
const HX_SUB_LEVELS = [3,6,10,14,18];
const HX_R = (k,n,max=1,reset='long') => ({k,n,max,reset});
const HX_S = (id,name,en,desc,feats,res) => ({id,name,en,desc,feats,res});
const HX_CLASSES = {
 hxform:{name:'Formwandler',en:'Shapeweaver',hd:10,prim:['str','dex','con'],saves:['str','con'],skillN:2,skills:['ath','acr','prc','sur','med','ste'],armor:['light','medium','shield'],weapons:'martial',home:true,mastery:step(2,[[11,3]]),fightingStyle:2,asi:[4,8,12,16],hxExtra:5,hxDCn:'Wandel-SG',hxDC:'con',
 flavor:'✦ Dein Körper ist nicht auf eine einzige Gestalt festgelegt. Wenn du seine Kräfte weckst, verändern sich Haut, Sehnen und Knochen unter deinem Willen. Du wirst, was der Augenblick verlangt, und bleibst doch immer du selbst.',
 table:l=>[['Wandelwürfel','1W'+HX_DIE(l)],['Klinge',(l>=17?'3':l>=11?'2':'1')+' Wandelwürfel'],['Gleichzeitige Anpassungen',l>=20?3:l>=7?2:1],['Angriffe',l>=5?2:1]],
 feats:[
 [1,'Wandelgestalt','Bonusaktion: Wähle eine Anpassung. Dein Körper behält sie, bis du sie wechselst, ohne Aktion beendest, kampfunfähig wirst oder rastest. Keine Nutzungsgrenze. Klinge: Einmal in deinem Zug verursacht ein Nahkampfwaffen- oder waffenloser Treffer zusätzlich 1 Wandelwürfel in der normalen Schadensart. Panzer: Reaktion bei einem Treffer gegen dich; reduziere dessen Schaden um 1 Wandelwürfel + KON-Mod (mindestens 0). Greifer: Deine Nahkampfreichweite im eigenen Zug steigt um 1,5 m. Sehne: Deine Gehgeschwindigkeit steigt um 3 m. Ausrüstung bleibt nutzbar. Wandel-SG = 8 + ÜB + KON-Mod.'],
 [1,'Waffenmeisterschaft','Du nutzt die Meisterschaft von zwei Waffen deiner Wahl, ab Stufe 11 drei.'],
 [2,'Kampfstil','Du erhältst ein Kampfstil-Talent.'],
 [2,'Anpassungsfähigkeit','Dein Körper richtet sich nach der Umgebung: Deine Kletter- und Schwimmbewegungsrate entsprechen deiner Gehgeschwindigkeit. Nach einer kurzen oder langen Rast wählst du zusätzlich eine Eigenschaft, die bis zur nächsten Wahl bleibt: Kiemen (du atmest auch unter Wasser), Katzenaugen (Dunkelsicht 18 m) oder feine Nase (Vorteil auf Wahrnehmungsproben, die auf Geruch beruhen).'],
 [3,'Wandelpfad','Wähle eine Unterklasse.'],[5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
 [7,'Formfestigkeit','Vorteil auf Rettungswürfe gegen fremde Effekte, die deine Gestalt gegen deinen Willen verändern würden.'],
 [7,'Doppelwandel','Du hältst zwei verschiedene Anpassungen gleichzeitig und wählst mit derselben Bonusaktion beide.'],
 [9,'Verstärkte Sehnen','Beim Einsatz von Sehne erhöht sich deine Sprungweite um 3 m (innerhalb deiner Bewegung). Greifer erlaubt beim ersten Packen in deinem Zug, den Wandel-SG statt des normalen Packen-SG zu verwenden. Neue Anpassung Flügel: Solange sie aktiv ist, hast du eine Flugbewegungsrate gleich deiner Gehgeschwindigkeit (kein Schweben). Endet sie in der Luft, fällst du nach den normalen Regeln.'],
 [11,'Gefestigte Form','Deine Klinge ist härter geworden als Stahl: Sie verursacht 2 Wandelwürfel statt 1 und wirkt in deinem Zug bei zwei Treffern statt nur bei einem.'],
 [13,'Rasche Anpassung','Einmal in jedem deiner Züge wechselst du deine Anpassungen ohne Aktion statt als Bonusaktion. Auch beim Initiativewurf darfst du ohne Aktion eine Anpassung aktivieren (zählt zu deinen gleichzeitigen Anpassungen; kein zusätzlicher Platz).'],
 [15,'Gedächtnis des Fleisches','Wenn du bei einer kurzen Rast mindestens einen Trefferwürfel ausgibst, addiere einmal deinen KON-Mod (mindestens 1) zur Heilung. Zusätzlich einmal pro kurzer oder langer Rast: Bonusaktion, gib einen deiner verfügbaren Trefferwürfel aus und heile nach der normalen Regel (Würfel + KON-Mod). Bei mehreren Klassen wählst du einen vorhandenen Trefferwürfel.'],
 [17,'Vollendete Form','Dein Wandelwürfel ist W10, und Klinge verursacht drei Wandelwürfel.'],
 [20,'Freier Wandel','Bis zu drei verschiedene Anpassungen sind gleichzeitig aktiv. Kein vierter Platz, keine Anpassung doppelt.']],
 res:l=>l>=15?[HX_R('hxf_cell','Gedächtnis des Fleisches',1,'short')]:[],
 subs:[
 HX_S('wild','Pfad der Wildgestalt','Wildform','Du nutzt die Eigenschaften von Raubtieren, ohne deine eigene Identität aufzugeben. Mit Klauen, kräftigen Sprüngen und geschärften Sinnen verfolgst du Gegner und überwindest Hindernisse.',[
 [3,'Jagdinstinkt','Vorteil bei Überlebenskunst-Proben zur Fährtensuche. Wenn Klinge aktiv ist, darfst du einmal in deinem Zug nach einem Nahkampftreffer das Ziel (höchstens gross) zusätzlich zum Schaden zu einem STÄ-Rettungswurf gegen Wandel-SG zwingen. Misslingt er, fällt es zu Boden.'],
 [6,'Bestiensprung','Wenn Sehne aktiv ist, verdoppelst du deine normale Sprungdistanz bis zum Zugende (innerhalb der verfügbaren Bewegung). Springst du mindestens 3 m und landest neben einem Gegner, hat dein nächster Nahkampfangriff gegen ihn in diesem Zug Vorteil.'],
 [10,'Witterung','Blindsicht 9 m, solange du nicht taub und nicht bewusstlos bist.'],
 [14,'Raubtierflanke','Einmal in deinem Zug, wenn du einen liegenden Gegner mit einem Nahkampfangriff triffst und Klinge aktiv ist, verursachst du zusätzlich 2 Wandelwürfel Schaden.'],
 [18,'Ungezähmt','Jagdinstinkt reisst auch riesige Ziele um, und Raubtierflanke verursacht 3 Wandelwürfel statt 2.']]),
 HX_S('horror','Pfad der Schreckenform','Dreadform','Unter deiner Haut formt sich etwas Fremdartiges. Du lässt Glieder länger werden, formst Greifer und Knochenstacheln und nutzt diese Veränderungen, um Gegner aus unerwarteter Entfernung zu erreichen oder dich gegen ihre Angriffe zu wehren.',[
 [3,'Fremde Glieder','Deine Greifer enden in Haken und Schneiden: Ist Greifer aktiv, wirkt zugleich der Schaden von Klinge. Zudem kannst du einmal in deinem Zug bei einem Nahkampftreffer mit Greifer das Ziel (höchstens gross) 1,5 m zu dir ziehen, wenn sein STÄ-Rettungswurf gegen Wandel-SG misslingt.'],
 [6,'Knochenspitzen','Wenn Panzer aktiv ist und du dessen Reaktion nutzt, darfst du einem Angreifer innerhalb 1,5 m 1 Wandelwürfel + KON-Mod Stichschaden (mindestens 1) zufügen.'],
 [10,'Weitgreifer','Die durch Greifer gewährte Reichweite im eigenen Zug beträgt 3 m statt 1,5 m. Kein Einfluss auf Gelegenheitsangriffe oder Reichweite des Packens.'],
 [14,'Schreckgestalt','Bonusaktion, 1× pro kurzer oder langer Rast: Kreaturen deiner Wahl in 3 m, die dich sehen, machen WEI-Rettungswürfe. Bei Misserfolg sind sie bis zum Ende deines nächsten Zuges verängstigt.'],
 [18,'Abwehrstacheln','Wenn Panzer aktiv ist, reduziert er um einen zusätzlichen Wandelwürfel (insgesamt 2 Wandelwürfel + KON-Mod). KON wird nicht doppelt addiert.']],l=>l>=14?[HX_R('hxf_dread','Schreckgestalt',1,'short')]:[]),
 HX_S('mimic','Pfad der Mimik','Mimicry','Du kannst Gesicht und Körper auf ungewohnte Weise verändern. Mit fremden Zügen oder nachgiebigen Gliedern erschliesst du dir Wege, die anderen verborgen bleiben, und findest Möglichkeiten, Verfolger abzuschütteln.',[
 [3,'Fremdes Gesicht','Aktion: Ändere Gesicht, Stimme, Haut und Haare für beliebige Dauer. Grösse, Kreaturentyp und Grundanatomie bleiben gleich; Kleidung ändert sich nicht. Du kannst ein gesehenes humanoides Individuum nachahmen; Entdeckung durch Motiv erkennen gegen Täuschung. Vorteil auf solche Täuschungswürfe.'],
 [3,'Vertrautes Gesicht','Reaktion, ÜB-mal pro langer Rast, wenn dich eine Kreatur angreift, die dich sieht (vor dem Wurf): Du trägst für einen Wimpernschlag das Gesicht von jemandem, den sie kennt. Der Angriff hat Nachteil, und dein nächster Angriff bis zum Ende deines nächsten Zuges gegen diese Kreatur hat Vorteil.'],
 [6,'Fliessender Schritt','Wenn Sehne aktiv ist, kannst du bis zum Ende des Zuges durch den Raum feindlicher Kreaturen jeder Grösse gehen. Du darfst dort nicht enden, durchquerst keine Wände, schwieriges Gelände bleibt. Die durchquerten Kreaturen können gegen dich in diesem Zug keine Gelegenheitsangriffe machen.'],
 [10,'Nachgiebige Form','Solange Panzer aktiv ist, hast du ohne Reaktion Vorteil auf Rettungswürfe gegen Gepackt und Festgesetzt. Andere Proben (z. B. Entkommen) sind nicht eingeschlossen; mehrere Vorteile stapeln nicht.'],
 [10,'Tausend Gesichter','Deine Nutzungen von Vertrautes Gesicht kehren nach jeder kurzen oder langen Rast zurück.'],
 [14,'Trugwechsel','Wenn du deine Anpassungen wechselst, kannst du dich zugleich optisch verwandeln. Einmal pro kurzer Rast darfst du dabei bis zum Zugende die Aktion Rückzug ohne weitere Aktion nutzen.'],
 [18,'Unlesbare Gestalt','Du bist gegen magische Effekte geschützt, die allein dein Aussehen oder deine Gedanken offenbaren würden: Vorteil auf entsprechende Rettungswürfe. Wenn kein Rettungswurf vorgesehen ist, darfst du einen CHA-Rettungswurf gegen den Effekt-SG ablegen; bei Erfolg wird nur deine Information nicht offenbart. Nach Vertrautes Gesicht haben alle deine Angriffe gegen diese Kreatur bis zum Ende deines nächsten Zuges Vorteil, nicht nur der nächste.']],(l,c)=>(l>=3?[HX_R('hxf_face','Vertrautes Gesicht',c.pb,l>=10?'short':'long')]:[]).concat(l>=14?[HX_R('hxf_trug','Trugwechsel',1,'short')]:[]))]},
 hxmind:{name:'Gedankenformer',en:'Mindshaper',hd:8,prim:['int'],saves:['int','wis'],skillN:2,skills:['arc','his','inv','ins','prc','dec'],armor:['light'],weapons:'simple',home:true,asi:[4,8,12,16],hxDCn:'Psionik-SG',hxDC:'int',
 flavor:'✦ Die Kraft deiner Gedanken reicht weit über deinen eigenen Geist hinaus. Durch Disziplin lernst du, psionische Impulse zu formen, die fremdes Bewusstsein berühren, Gegner treffen oder deine Gefährten vor Gefahr schützen.',
 table:l=>[['Gedankenimpulse pro Magieaktion',HX_PULSE(l)],['Schaden pro Impuls','1W10 + INT-Mod'],['Reichweite',l>=9?'27 m':'18 m']],
 feats:[
 [1,'Gedankenimpuls','Magieaktion: Führe einen Fernkampf-Zauberangriff mit INT gegen eine Kreatur in 18 m aus. Treffer: 1W10 + INT-Mod psychischer Schaden. Ab Stufe 5 zwei, ab 11 drei, ab 17 vier getrennte Impulse, Ziele frei wählbar. Kein Zauber, keine Zauberplätze; magischer Effekt. Einmal pro eigener Magieaktion darfst du bei einem Treffer zusätzlich den Effekt Gedankenstoss wählen: Ziel höchstens gross, STÄ-Rettungswurf gegen Psionik-SG; bei Misserfolg 1,5 m wegstossen (normaler Schaden bleibt). Psionik-SG = 8 + ÜB + INT-Mod.'],
 [1,'Stille Sprache','Du kannst mit einer sichtbaren Kreatur in 9 m telepathisch sprechen, sofern ihr eine Sprache gemeinsam habt. Sie kann dir in dieser Reichweite telepathisch antworten.'],
 [2,'Telekinetische Hand','Aktion: Bewege ein unbeaufsichtigtes Objekt von höchstens 5 kg in 9 m Reichweite um bis zu 3 m. Kein Angriff, keine Aktivierung magischer Gegenstände, keine Manipulation getragener Gegenstände.'],
 [2,'Nachhall','Bonusaktion, wenn du in diesem Zug Gedankenimpuls gewirkt hast. Wähle: Entweder ein weiterer Gedankenimpuls in gleicher Reichweite, der keine weiteren Effekte auslöst (Schaden ohne INT-Mod, ab Stufe 5 mit INT-Mod). Oder du schiebst eine einverstandene sichtbare Kreatur in 9 m bis zu 3 m weit, ohne Gelegenheitsangriffe auszulösen.'],
 [2,'Psionikenergie','Du hast Psionikpunkte (3; ab Stufe 5: 4, 9: 5, 13: 6, 17: 7), alle zurück bei einer kurzen oder langen Rast. Höchstens eine Psionikenergie-Fähigkeit pro eigenem Zug; Reaktionen nur mit freier Reaktion. Rettungswürfe gegen Psionik-SG. Verbraucht wird beim Einsatz; ein bestandener Rettungswurf gibt nichts zurück. Telekinetischer Stoss (1): bei einem eigenen Gedankenimpuls-Treffer statt Gedankenstoss, Ziel höchstens gross, STÄ-RW, bei Misserfolg bis 6 m wegstossen (keine Hindernisse). Mentale Barriere (1, Reaktion): wenn du Schaden erleidest, reduziere ihn um 2W6 + INT-Mod (mindestens 0); nicht gegen selbst geopferte TP.'],
 [3,'Psionische Schule','Wähle eine Unterklasse.'],[5,'Zweiter Impuls','Gedankenimpuls erzeugt zwei getrennte Angriffe. Neu: Mentale Fessel (1 Psionikpunkt): bei einem Gedankenimpuls-Treffer WEI-RW, bei Misserfolg sinkt die Bewegungsrate des Ziels bis zum Beginn deines nächsten Zuges auf 0 (kein Zustand).'],
 [7,'Klarer Geist','Resistenz gegen psychischen Schaden. Bei einem Gedankenimpuls kannst du Energieschaden statt psychischem Schaden wählen.'],
 [9,'Weite Gedanken','Gedankenimpuls reicht 27 m; Stille Sprache reicht 18 m. Neu: Gedankenbruch (2 Psionikpunkte): bei einem Gedankenimpuls-Treffer WEI-RW, bei Misserfolg Nachteil auf Angriffe des Ziels bis zum Beginn deines nächsten Zuges.'],
 [11,'Dritter Impuls','Gedankenimpuls erzeugt drei getrennte Angriffe. Neu: Psionische Welle (2 Psionikpunkte, Magieaktion statt Gedankenimpuls): Feinde deiner Wahl in 6 m machen einen STÄ-RW; Misserfolg 5W8 psychischer Schaden und 3 m wegstossen, Erfolg halber Schaden ohne Bewegung.'],
 [13,'Gedankenschirm','Reaktion, 1× pro kurzer Rast: Wenn du einen INT-, WEI- oder CHA-Rettungswurf nicht bestehst, addiere 1W6. Verwende das neue Ergebnis.'],
 [15,'Gedankenfestung','Du hast Vorteil bei Rettungswürfen gegen Bezaubert und Verängstigt.'],
 [17,'Vierter Impuls','Gedankenimpuls erzeugt vier getrennte Angriffe. Neu: Mentale Dominanz (3 Psionikpunkte, Magieaktion statt Gedankenimpuls): eine sichtbare Kreatur in 18 m macht einen WEI-RW; bei Misserfolg ist sie bis zum Ende ihres nächsten Zuges gelähmt. Keine Verlängerung ohne neuen Einsatz und Rettungswurf.'],
 [20,'Meistergedanke','Einmal in deinem Zug, wenn du eine Gedankenimpuls-Magieaktion ausführst, darfst du einen verfehlten Impuls gegen dasselbe Ziel neu würfeln. Du musst das neue Ergebnis verwenden.']],
 res:l=>(l>=2?[HX_R('hxm_psi','Psionikpunkte',l>=17?7:l>=13?6:l>=9?5:l>=5?4:3,'short')]:[]).concat(l>=13?[HX_R('hxm_screen','Gedankenschirm',1,'short')]:[]),
 subs:[
 HX_S('kinetic','Schule der Fernkraft','Kinetic School','Du formst psionische Kraft zu Bewegung und Schutz. Du lernst, Gegner heranzuziehen oder fortzustossen, dich mit einem Lufttritt zu versetzen und Gefährten gegen Geschosse abzuschirmen.',[
 [3,'Zugkraft','Gedankenstoss bewegt bis 3 m statt 1,5 m und darf ein Ziel stattdessen zu dir ziehen; der Rettungswurf bleibt gleich. Telekinetische Hand trägt bis 15 kg.'],
 [6,'Lufttritt','Bonusaktion, 1× pro kurzer Rast: Bewege dich bis 4,5 m zu einem unbesetzten sichtbaren Platz am Boden. Diese Bewegung provoziert keine Gelegenheitsangriffe.'],
 [10,'Präzise Kraft','Dein Gedankenstoss und Zugkraft bewegen bei misslungenem Rettungswurf bis 6 m statt 3 m. Telekinetischer Stoss schleudert das Ziel bis 12 m weit und wirft es um (liegend).'],
 [14,'Schutzimpuls','Reaktion, 1× pro kurzer Rast: Wenn eine Kreatur in 9 m durch einen Fernkampfwaffenangriff getroffen wird, reduziere Schaden um 2W8 + INT-Mod (mindestens 0).'],
 [18,'Kraftfeld','Aktion, 1× pro langer Rast: Für 1 Minute (Konzentration) gilt der Bereich in 6 m um dich für feindliche Kreaturen als schwieriges Gelände. Betritt ein Feind ihn erstmals in seinem Zug, kann er bis Zugende keine Reaktionen nutzen.']],l=>(l>=6?[HX_R('hxm_step','Lufttritt',1,'short')]:[]).concat(l>=14?[HX_R('hxm_guard','Schutzimpuls',1,'short')]:[],l>=18?[HX_R('hxm_field','Kraftfeld')]:[])),
 HX_S('dominion','Schule der Einflüsterung','Influence School','Du berührst das Bewusstsein anderer mit psionischen Impulsen. Deine Techniken lenken Gegner ab, stören ihre Reaktionen und eröffnen dir Einblicke in ihre Gedanken. Oft merken sie nicht einmal, dass der Einfall nicht ihr eigener war.',[
 [3,'Ablenkung','Anstelle von Gedankenstoss wählst du bei einem Treffer einmal pro eigener Magieaktion: WEI-Rettungswurf, bei Misserfolg kann das Ziel bis zum Beginn deines nächsten Zuges keine Gelegenheitsangriffe machen und hat Nachteil auf seinen nächsten Angriff in dieser Zeit.'],
 [6,'Gedankenlesen','Aktion, 2× pro langer Rast: Bis zu 1 Minute (Konzentration) erkennst du die oberflächlichen Gedanken einer sichtbaren Kreatur in 9 m, wenn sie den WEI-Rettungswurf nicht besteht. Das Ziel weiss danach, dass du eingedrungen bist.'],
 [10,'Blinder Fleck','Wenn das Ziel den Rettungswurf gegen Ablenkung nicht besteht, hat ausserdem der nächste Angriff eines Gefährten gegen es Vorteil, bis zum Beginn deines nächsten Zuges.'],
 [14,'Unterbrechung','Reaktion, 1× pro kurzer Rast: Wenn eine sichtbare Kreatur in 18 m einen Angriff macht, erzwinge vor dem Wurf einen WEI-Rettungswurf. Bei Misserfolg hat dieser Angriff Nachteil.'],
 [18,'Geteiltes Flüstern','Du darfst Ablenkung in derselben Gedankenimpuls-Aktion gegen zwei verschiedene getroffene Ziele nutzen, je ein WEI-Rettungswurf.']],l=>(l>=6?[HX_R('hxm_read','Gedankenlesen',2)]:[]).concat(l>=14?[HX_R('hxm_interrupt','Unterbrechung',1,'short')]:[])),
 HX_S('fracture','Schule der Gedankenbrecher','Fracture School','Du richtest deinen Willen wie eine Klinge auf den Geist deines Gegenübers. Präzise psionische Impulse können den Verstand deiner Feinde erschüttern und die Konzentration eines Zauberwirkers im entscheidenden Moment stören.',[
 [3,'Mentalbruch','Einmal in deinem Zug addierst du bei einem Gedankenimpuls-Treffer 1W6 psychischen Schaden, statt Gedankenstoss in dieser Aktion zu nutzen.'],
 [6,'Klarer Blick','Du ignorierst halbe Deckung bei Gedankenimpulsen, nicht Dreiviertel- oder vollständige Deckung.'],
 [10,'Vertiefter Bruch','Der Zusatzschaden von Mentalbruch steigt auf 1W8.'],
 [14,'Fokussierter Schlag','Wenn du mindestens zwei Impulse auf dasselbe Ziel richtest, kannst du einmal pro kurzer Rast vor einem dieser Angriffswürfe Vorteil wählen.'],
 [18,'Erschütterung','Mentalbruch verursacht 2W6 statt 1W8. Das getroffene Ziel hat bis zum Beginn deines nächsten Zuges Nachteil auf den ersten Konzentrationsrettungswurf, der durch diesen Treffer ausgelöst wird.']],l=>l>=14?[HX_R('hxm_focus','Fokussierter Schlag',1,'short')]:[])]},
 hxguard:{name:'Bollwerk',en:'Bulwark',hd:12,prim:['str','con'],saves:['str','con'],skillN:2,skills:['ath','itm','ins','prc','med','sur'],armor:['light','medium','heavy','shield'],weapons:'martial',home:true,mastery:()=>2,fightingStyle:2,asi:[4,8,12,16],hxExtra:5,hxDCn:'Wach-SG',hxDC:'con',
 flavor:'✦ An dir kommt niemand vorbei. Du stellst dich zwischen Gefahr und Gefährten und reizt den Feind, bis er nur noch dich sieht. Dann hältst du stand und fängst ab, was den anderen galt.',
 table:l=>[['Gebundene Gegner',l>=11?2:1],['Herausforderungsreichweite',l>=9?'9 m':'6 m'],['Abfangwürfel','1W'+HX_DIE(l)]],
 feats:[
 [1,'Herausforderung','Bonusaktion: Eine Kreatur in 6 m, die dich sehen oder hören kann, macht einen WEI-Rettungswurf gegen Wach-SG (8 + ÜB + KON-Mod). Misserfolg: bis zum Beginn deines nächsten Zuges ist sie von dir herausgefordert. In ihrem Zug muss sie auf dich losgehen: Sie bewegt sich auf dich zu, bis sie dich angreifen kann, und richtet alle ihre Angriffe gegen dich. In offensichtliche Gefahr wie Feuer oder einen Abgrund läuft sie dafür nicht. Zauber und Fähigkeiten ohne Angriffswurf bleiben ihr frei. Kann sie dich nicht angreifen, darf sie ein anderes Ziel wählen. Angriffe gegen andere haben immer Nachteil, auch ausserhalb ihres Zuges. Die Herausforderung endet vorzeitig, wenn du kampfunfähig wirst. Nur eine Kreatur gleichzeitig; eine neue Herausforderung beendet die alte, auch die eines anderen Bollwerks an derselben Kreatur. Jede Runde braucht einen neuen Rettungswurf. Kein Bezaubert- oder Verängstigt-Zustand. Keine Nutzungsgrenze.'],
 [1,'Wachthieb','Einmal in deinem Zug, wenn du eine Kreatur mit einer Nahkampfwaffe triffst, die du in diesem Zug herausgefordert hast (auch wenn ihr der Rettungswurf gelungen ist): zusätzlich 1 Abfangwürfel (W4, W6 ab 5, W8 ab 11, W10 ab 17) Schaden der Waffe, ab Stufe 11 zwei Abfangwürfel. Wer an dir vorbei will, bezahlt dafür.'],
 [1,'Waffenmeisterschaft','Zwei Waffenmeisterschaften.'],
 [2,'Kampfstil','Du erhältst ein Kampfstil-Talent.'],
 [2,'Abfangen','Reaktion, wenn ein Angriff eine andere Kreatur in 1,5 m von dir trifft und du den Angreifer siehst: Reduziere den Schaden am Verbündeten um 1 Abfangwürfel (W4, W6 ab 5, W8 ab 11, W10 ab 17) + KON-Mod (mindestens 1) + ÜB. Du erleidest anschliessend die Hälfte (abgerundet) des tatsächlich verhinderten Schadens als unveränderlichen Schaden. Kein erneutes Abfangen oder Umleiten dieses Schadens.'],
 [3,'Wachtbund','Wähle eine Unterklasse.'],
 [3,'Kein Vorbeikommen','Triffst du eine Kreatur mit einem Gelegenheitsangriff, sinkt ihre Bewegungsrate bis zum Ende des laufenden Zuges auf 0. Wer an dir vorbeiwill, bleibt an dir hängen.'],[5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
 [7,'Standwacht','Vorteil auf Rettungswürfe gegen den Zustand festgesetzt und gegen Effekte, die dich umwerfen (liegend).'],
 [9,'Weckruf','Herausforderung hat Reichweite 9 m.'],
 [11,'Doppelwacht','Du darfst mit derselben Bonusaktion zwei verschiedene Kreaturen herausfordern; jede würfelt separat. Beide Bindungen enden zum Beginn deines nächsten Zuges.'],
 [13,'Wachablösung','Reaktion, wenn ein Verbündeter in 3 m von dir getroffen wird und du den Angreifer siehst: Abfangen darf nun auch auf 3 m eingesetzt werden.'],
 [15,'Letzter Halt','Wenn du durch Abfangen oder Rettender Zug auf 0 TP fallen würdest, ohne sofort zu sterben, bleibst du stattdessen auf 1 TP. 1× pro langer Rast.'],
 [17,'Unerschütterliche Wacht','Abfangwürfel W10.'],
 [20,'Unbeugsame Wacht','Einmal pro eigener Herausforderungs-Bonusaktion darfst du bei einer Kreatur, die ihren Rettungswurf besteht, einen neuen Rettungswurf verlangen. Sie verwendet das zweite Ergebnis. Abfangen reduziert beim Verbündeten zusätzlich 1W6 Schaden; die Hälfte des tatsächlich verhinderten Schadens trifft weiterhin dich.']],
 res:l=>l>=15?[HX_R('hxg_hold','Letzter Halt')]:[],
 subs:[
 HX_S('bastion','Bund der Bastion','Bastion','Du suchst festen Stand, wenn andere zurückweichen müssen. Mit widerstandsfähiger Rüstung und sorgfältig geschulter Abwehr baust du deine Verteidigung aus, bis selbst schwere Schläge sie nur mit Mühe durchdringen.',[
 [3,'Feste Stellung','Zweimal pro kurzer Rast erhältst du in deinem Zug ohne Aktion (höchstens einmal pro Zug) temporäre TP in Höhe deiner Bollwerk-Stufe + KON-Mod (mindestens 1). Du stemmst die Füsse in den Boden und weichst nicht mehr.'],
 [6,'Gehärteter Stand','Trägst du einen Schild oder Rüstung, erhältst du +1 RK (in der App eingerechnet).'],
 [10,'Innere Festung','Vorteil auf Rettungswürfe gegen Verängstigt.'],
 [14,'Zähigkeit','Reaktion, 1× pro kurzer Rast: Bei einem Treffer gegen dich reduziere dessen Schaden um 2W8 + KON-Mod (mindestens 0). Gilt nicht für Abfangschaden.'],
 [18,'Letzte Bastion','Feste Stellung kann dreimal pro kurzer Rast verwendet werden; temporäre TP stapeln nicht.']],l=>[HX_R('hxg_bastion','Feste Stellung',l>=18?3:2,'short')].concat(l>=14?[HX_R('hxg_hard','Zähigkeit',1,'short')]:[])),
 HX_S('defier','Bund des Herausforderers','Defier','Du lenkst die Aufmerksamkeit der Gegner auf dich. Mit Herausforderungen, gezielten Angriffen und Gegenschlägen erschwerst du es ihnen, deine Gefährten ungehindert anzugreifen.',[
 [3,'Drängende Wacht','Dein Wachthieb verursacht einen Abfangwürfel mehr.'],
 [6,'Beharrliche Herausforderung','Der SG deiner Herausforderung ist um 1 erhöht.'],
 [10,'Zorniger Gegenschlag','Reaktion, wenn eine von dir herausgeforderte Kreatur in deiner Nahkampfreichweite dich mit einem Angriff verfehlt oder einen Verbündeten angreift: Führe nach dem Angriff einen Nahkampfwaffenangriff gegen sie aus. Kein automatischer Treffer.'],
 [14,'Herausforderungsruf','Bonusaktion, 1× pro kurzer Rast: Fordere bis zu drei Kreaturen in 9 m gleichzeitig heraus, unabhängig von Doppelwacht. Dauer unverändert.'],
 [18,'Beharrlichkeit','Dein Zorniger Gegenschlag hat Vorteil.']],l=>l>=14?[HX_R('hxg_roar','Herausforderungsruf',1,'short')]:[]),
 HX_S('protector','Bund der Lebenswacht','Lifeward','Du bleibst in Reichweite deiner Gefährten, um sie vor schweren Treffern zu schützen. Deine Techniken helfen dir, Schaden abzufangen, die Last zu teilen und Verbündete vor dem Fall zu bewahren.',[
 [3,'Deckender Schritt','Wenn Abfangen ausgelöst wird, darfst du dich zuvor bis 1,5 m zu einem freien Ort bewegen, sofern du danach innerhalb der nötigen Reichweite des Verbündeten bist. Diese Bewegung provoziert keine Gelegenheitsangriffe.'],
 [6,'Geteilte Last','Bei Abfangen erleidest du selbst keinen Schaden mehr.'],
 [10,'Wachsamer Blick','Vorteil auf Initiative.'],
 [14,'Rettender Zug','Reaktion, 1× pro langer Rast: Wenn ein Verbündeter in 3 m durch einen Angriff auf 0 TP fallen würde, ohne sofort zu sterben, bleibt er auf 1 TP. Du erleidest 2W10 unveränderlichen Schaden. Keine Umleitung dieses Schadens.'],
 [18,'Weite Wacht','Abfangen reicht 4,5 m. Deckender Schritt kann bis 3 m bewegen, falls du in Reichweite endest.']],l=>l>=14?[HX_R('hxg_save','Rettender Zug')]:[])]},
 hxthread:{name:'Fadenlenker',en:'Threadbinder',hd:8,prim:['int'],saves:['dex','int'],skillN:2,skills:['acr','arc','inv','slt','prc','dec'],armor:['light'],weapons:'simple',home:true,asi:[4,8,12,16],hxDCn:'Faden-SG',hxDC:'int',
 flavor:'✦ Was andere für leeren Raum halten, ist für dich ein Gewebe aus Möglichkeiten. Du führst magische Fäden zum Angriff und spannst sie von einem Fadenträger aus, den du mitten unter deine Feinde setzt. Er ist kein eigenständig handelndes Wesen, nur ein Knoten in deinem Netz. Doch wo er sitzt, bewegt sich nichts, ohne dass du es spürst.',
 table:l=>[['Fadenschläge pro Magieaktion',HX_PULSE(l)],['Fadenschaden',(l>=13?'1W12':'1W10')+' + INT-Mod'],['Fadenträger-Reichweite',l>=9?'27 m':'18 m']],
 feats:[
 [1,'Fadenkunst','Bonusaktion: Erzeuge einen Fadenträger an einem sichtbaren unbesetzten Punkt in 18 m oder verschiebe deinen vorhandenen Träger um bis zu 6 m zu einem solchen Punkt. Er ist ein magisches Zeichen, keine Kreatur, kein Gegenstand, kein Hindernis; er hat keine TP, Züge, Reaktionen oder eigene Aktionen. Du kannst ihn jederzeit ohne Aktion auflösen. Er verschwindet bei Kampfunfähigkeit oder wenn er ausserhalb der Reichweite ist.'],
 [1,'Fadenschlag','Magieaktion: Wähle dich oder deinen sichtbaren Fadenträger als Ursprung. Fernkampf-Zauberangriff mit INT gegen eine Kreatur in 9 m vom Ursprung, die du sehen kannst; vollständige Deckung gegen den Ursprung verhindert den Angriff. Treffer: 1W10 + INT-Mod Hiebschaden durch Magie (ab Stufe 13 1W12). Ab Stufe 5 zwei, ab 11 drei, ab 17 vier getrennte Angriffe; wähle Ursprung je Angriff. Kein Zauber, keine Zauberplätze. Faden-SG = 8 + ÜB + INT-Mod.'],
 [2,'Fadengriff','Bonusaktion: Über deinen Fadenträger bewegst du ein unbeaufsichtigtes Objekt von höchstens 10 kg um bis zu 9 m, öffnest oder schliesst eine unverschlossene Tür oder Truhe, legst einen Hebel um oder benutzt aus der Ferne dein Diebeswerkzeug. Damit kannst du weder angreifen noch magische Gegenstände aktivieren.'],
 [2,'Gespannter Faden','Einmal pro eigener Fadenschlag-Aktion verursacht ein Treffer mit deinem Fadenträger als Ursprung zusätzlich 1W6 Hiebschaden: Von dort gespannt, schneidet der Faden tiefer.'],
 [3,'Fadenschule','Wähle die Erscheinung deines Fadenträgers: Marionette, Schwarm oder freie Fäden.'],
 [3,'Stolperfäden','Im Umkreis von 3 m um deinen Fadenträger spannen sich feine Fäden. Für Gegner ist der Bereich schwieriges Gelände, und du spürst jede Kreatur darin, auch unsichtbare. Verlässt ein Gegner den Bereich aus eigener Bewegung, schnellt der Faden nach: Reaktion, ein einzelner Fadenschlag vom Träger gegen ihn, ohne weitere Zusätze.'],[5,'Zweiter Fadenschlag','Zwei getrennte Fadenschläge pro Magieaktion.'],
 [7,'Fadennetz','Einmal pro eigener Fadenschlag-Aktion zwingst du bei einem Treffer das Ziel (höchstens gross) zu einem STÄ-Rettungswurf gegen Faden-SG. Misslingt er, wähle: Du ziehst es bis 3 m zum Ursprung, oder seine Bewegungsrate ist bis zum Beginn deines nächsten Zuges 0.'],
 [9,'Lange Fäden','Dein Fadenträger darf 27 m entfernt sein; seine Verschiebung als Bonusaktion beträgt 9 m.'],
 [9,'Fangnetz','Bonusaktion, 1× pro kurzer oder langer Rast: Du ziehst alle Fäden zugleich an. Gegner deiner Wahl in 3 m um deinen Träger machen einen STÄ-Rettungswurf gegen Faden-SG. Bei Misserfolg sind sie bis zum Ende ihres nächsten Zuges festgesetzt.'],
 [11,'Dritter Fadenschlag','Drei getrennte Fadenschläge pro Magieaktion.'],
 [13,'Reissfester Faden','Deine Fadenschläge verursachen 1W12 statt 1W10 Schaden. Du hast Vorteil auf Rettungswürfe gegen Gepackt und Festgesetzt. Keine Immunität, kein automatisches Entkommen.'],
 [15,'Kunst der freien Hand','Du kannst den Träger einmal in jedem deiner Züge ohne Aktion bis zu 6 m bewegen; zusätzlich bleibt die Bonusaktion verfügbar.'],
 [15,'Fadensturm','Einmal pro kurzer Rast führst du bei einer Fadenschlag-Magieaktion zwei zusätzliche getrennte Fadenschläge aus.'],
 [17,'Vierter Fadenschlag','Vier getrennte Fadenschläge pro Magieaktion.'],
 [20,'Meister der Fäden','Wenn du Initiative würfelst, darfst du ohne Aktion einen Fadenträger erzeugen. Bei einer Fadenschlag-Magieaktion darfst du für alle Impulse Energieschaden statt Hiebschaden wählen. Beim Verschieben des Trägers als Bonusaktion kannst du bis zu 12 m bewegen. Fadenschläge mit dem Träger als Ursprung ignorieren halbe Deckung (nicht Dreiviertel- oder vollständige Deckung).']],
 res:l=>(l>=9?[HX_R('hxt_net','Fangnetz',1,'short')]:[]).concat(l>=15?[HX_R('hxt_storm','Fadensturm',1,'short')]:[]),
 subs:[
 HX_S('marionette','Marionettenkunst','Marionette Art','Du formst deinen Fadenträger zu einer Marionette nach deinem Entwurf. Du nutzt sie als Träger deiner Angriffe und zum Schutz von Gefährten. Sie bleibt ein magisches Gebilde, keine eigenständige Kreatur.',[
 [3,'Marionettenhieb','Dein Fadenträger sieht wie eine von dir entworfene Puppe aus. Einmal pro eigener Fadenschlag-Aktion verursacht ein Treffer vom Träger zusätzlich 1W6 Hiebschaden, wenn das Ziel höchstens 1,5 m vom Träger entfernt ist.'],
 [6,'Wechselnde Gestalt','Beim Erzeugen des Trägers kannst du ihn nach Belieben als Holz-, Stoff- oder Knochenpuppe erscheinen lassen. Seine mechanischen Werte ändern sich nicht. Vorteil auf Proben zum Darbieten von Puppenspielen (Darbietung). Neu: Marionettentausch, Bonusaktion, 1× pro kurzer oder langer Rast: Tausche den Platz mit deinem Träger in 9 m (Teleportation, keine Gelegenheitsangriffe); du brauchst am Zielort Platz, deine alte Position wird der neue Trägerpunkt.'],
 [10,'Blockierpuppe','Reaktion, 1× pro kurzer Rast: Trifft ein Angriff eine andere Kreatur in 1,5 m um deinen Träger, reduziere Schaden um 3W6 + INT-Mod (mindestens 0). Der Träger verschwindet; du kannst ihn wie üblich neu erzeugen.'],
 [14,'Fadenschnitt','Marionettenhieb verursacht 1W8 statt 1W6.'],
 [18,'Meistermarionette','Blockierpuppe kann zweimal pro kurzer Rast eingesetzt werden. Marionettenhieb verursacht 1W10 statt 1W8.']],l=>(l>=6?[HX_R('hxt_swap','Marionettentausch',1,'short')]:[]).concat(l>=10?[HX_R('hxt_block','Blockierpuppe',l>=18?2:1,'short')]:[])),
 HX_S('swarm','Schwarmkunst','Swarm Art','Dein Fadenträger zerfällt in hundert kleine Geschöpfe aus rotem Faden: Falter, Spinnen, Wespen, alle von deiner Hand geknüpft. Durch sie erreichst du weitere Gegner, hemmst ihre Schritte und siehst ein Stück weiter, als deine Augen reichen. Der Schwarm bleibt ein Gebilde deiner Magie und handelt nie aus eigenem Willen.',[
 [3,'Schwarmstich','Dein Träger erscheint als Schwarm geknüpfter Falter, Spinnen oder Wespen. Einmal pro eigener Fadenschlag-Aktion darfst du bei einem Treffer vom Träger einer anderen feindlichen Kreatur in 1,5 m um das Ziel 1W6 + INT-Mod Stichschaden zufügen. Nicht kritisch, kein weiterer Auslöser.'],
 [6,'Schwarmblick','Du siehst jederzeit auch, was dein Träger innerhalb 9 m sehen könnte, und darfst mit Fadenschlägen vom Träger aus angreifen, was nur dein Schwarm sieht. Keine Sicht durch Wände.'],
 [10,'Schwarmwolke','Bonusaktion: Der Schwarm hüllt einen Gegner in 3 m um den Träger ein. Er macht einen KON-Rettungswurf gegen Faden-SG; bei Misserfolg hat er bis zum Beginn deines nächsten Zuges Nachteil auf Angriffe.'],
 [14,'Dichter Schwarm','Schwarmstich verursacht 1W8 statt 1W6, und Schwarmwolke hüllt bis zu zwei Gegner ein.'],
 [18,'Breiter Schwarm','Schwarmstich trifft bis zu zwei verschiedene andere Feinde in 3 m um das Ziel, je 1W8 + INT-Mod; einmal pro Fadenschlag-Aktion, nicht das ursprüngliche Ziel, kein weiterer Auslöser.']],l=>[]),
 HX_S('threads','Kunst der freien Fäden','Free Threads','Du lenkst frei gespannte magische Fäden. Deine Fadenkünste verlagern Gegner und Verbündete, erschweren Bewegungen und stören Angriffe.',[
 [3,'Fadenzug','Einmal pro Zug, wenn du mit Fadenkunst den Träger erzeugst oder verschiebst, darfst du eine sichtbare Kreatur in 3 m um ihn wählen. Sie macht einen STÄ-Rettungswurf gegen Faden-SG; bei Misserfolg schiebst oder ziehst du sie bis 3 m weit, und ihre Bewegungsrate sinkt bis zum Beginn deines nächsten Zuges um 4,5 m (mindestens 0). Keine Stapelung.'],
 [6,'Sicherer Faden','Bonusaktion, einmal pro eigenem Zug: Verschiebe einen bereitwilligen Verbündeten in 3 m vom Träger um bis zu 6 m. Kein Durchqueren von Hindernissen, keine Gelegenheitsangriffe durch diese Bewegung. Fadengriff für Objekte bleibt.'],
 [10,'Fadenschlinge','2× pro kurzer Rast, statt eines Fadenschlags innerhalb deiner Magieaktion (kein Angriff, kein Schaden für diesen Fadenschlag): Eine sichtbare Kreatur höchstens gross in 3 m um den Träger macht einen STÄ-Rettungswurf. Bei Misserfolg ist sie bis zum Ende ihres nächsten Zuges festgesetzt. Der Träger muss in Reichweite bleiben.'],
 [14,'Starker Faden','Fadennetz und Fadenzug bewegen ein Ziel um bis zu 6 m.'],
 [18,'Fadenbruch','Reaktion, INT-Mod-mal (mindestens 1) pro langer Rast: Wenn ein sichtbarer Gegner in 3 m vom Träger einen Angriff ausführt, darfst du vor dem Wurf Nachteil auf diesen Angriff geben.']],(l,c)=>(l>=10?[HX_R('hxt_snare','Fadenschlinge',2,'short')]:[]).concat(l>=18?[HX_R('hxt_break','Fadenbruch',Math.max(1,c.mod.int))]:[]))]},
 hxexec:{name:'Vollstrecker',en:'Executioner',hd:10,prim:['str','dex'],saves:['str','dex'],skillN:2,skills:['ath','acr','itm','prc','ins','ste'],armor:['light','medium'],weapons:'martial',home:true,mastery:step(2,[[11,3]]),fightingStyle:2,asi:[4,8,12,16],hxExtra:5,
 flavor:'✦ Du beobachtest den Atem, die Haltung und jede Bewegung deines Gegners. Sobald seine Deckung nachlässt, findest du die Lücke. Dein Urteil entfaltet seine besondere Kraft gegen Feinde, die du selbst schon gezeichnet hast: Mit jedem Treffer rückt ihr Ende näher.',
 table:l=>[['Urteilswürfel','W'+HX_DIE(l)],['Angriffe',l>=5?2:1],['Urteil am selben Ziel',hxJudgeSteps(l).map((n,i,a)=>(i===a.length-1?'ab ':'')+(i+1)+'. Treffer '+n+'W'+HX_DIE(l)).join(' · ')]],
 feats:[
 [1,'Urteil','Einmal in deinem eigenen Zug, wenn du eine feindliche, nicht bewusstlose Kreatur mit einem Waffenangriff triffst: zusätzlich 1 Urteilswürfel in der Schadensart der Waffe. Hast du sie in diesem Kampf schon vorher selbst mit einem Waffenangriff getroffen, ist sie für dich angeschlagen (Treffer von Verbündeten zählen nicht; die SL bestätigt): Würfle einen weiteren Urteilswürfel. Je öfter du dasselbe Ziel triffst, desto härter wird dein Urteil (Stufen 9, 11, 17 und 20). Bei kritischem Treffer werden auch diese Würfel verdoppelt. Keine Marke, keine Ressource; kein Zusatz bei bewusstlosen Zielen.'],
 [1,'Waffenmeisterschaft','Zwei Waffenmeisterschaften; ab Stufe 11 drei.'],[2,'Kampfstil','Du erhältst ein Kampfstil-Talent.'],
 [2,'Schwäche lesen','Bonusaktion: Mustere eine Kreatur, die du in 18 m siehst und in diesem Kampf noch nicht getroffen hast. Ein schleppender Schritt, eine zu hohe Deckung: Für dein Urteil gilt sie, als hättest du sie schon einmal selbst getroffen.'],
 [3,'Kein Entkommen','Reaktion, wenn sich eine Kreatur, die du in diesem Kampf schon selbst getroffen hast, aus deiner Nahkampfreichweite entfernt: Du folgst ihr bis zur Hälfte deiner Bewegungsrate, ohne Gelegenheitsangriffe auszulösen, und musst näher bei ihr stehen bleiben als vorher. Wen du gezeichnet hast, der geht nicht einfach.'],
 [3,'Vollstreckerpfad','Wähle eine Unterklasse.'],[5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
 [7,'Kampfblick','Du hast Vorteil auf Initiativewürfe.'],
 [9,'Entschlossenheit','Vorteil auf Rettungswürfe gegen Verängstigt.'],
 [9,'Näher am Ende','Hast du ein Ziel in diesem Kampf schon mindestens zweimal selbst mit einem Waffenangriff getroffen, verursacht dein Urteil insgesamt drei Urteilswürfel.'],
 [11,'Vertieftes Urteil','Angeschlagene Ziele erleiden durch Urteil insgesamt drei Urteilswürfel. Hast du sie in diesem Kampf schon mindestens zweimal selbst mit einem Waffenangriff getroffen, sind es vier.'],
 [13,'Sauberer Abschluss','Wenn du eine feindliche Kreatur mit einem Waffenangriff auf 0 TP bringst, kannst du dich unmittelbar bis zur Hälfte deiner Bewegungsrate bewegen, ohne Gelegenheitsangriffe auszulösen. Einmal in deinem Zug.'],
 [13,'Keine Gnade','Reaktion, wenn eine von dir angeschlagene Kreatur in deiner Nahkampfreichweite einen Verbündeten angreift: Führe einen Nahkampfwaffenangriff gegen sie aus. Der Treffer zählt für dein Urteil, das Urteil selbst wirkt nur in deinem eigenen Zug.'],
 [15,'Letzter Widerstand','Deine Urteilswürfel gegen angeschlagene Ziele behandeln eine gewürfelte 1 als 2. Zudem einmal pro kurzer oder langer Rast: Verfehlst du ein angeschlagenes Ziel mit einem Waffenangriff, trifft er doch (nicht bei einer natürlichen 1; kein kritischer Treffer).'],
 [17,'Meisterhaftes Urteil','Urteilswürfel W10. Hast du das Ziel in diesem Kampf schon mindestens dreimal selbst mit einem Waffenangriff getroffen, verursachst du fünf Urteilswürfel.'],
 [20,'Endurteil','Hast du ein Ziel in diesem Kampf vor deinem Urteil schon mindestens viermal selbst mit einem Waffenangriff getroffen, verursachst du insgesamt sechs Urteilswürfel. Kein automatisches Töten.']],
 res:l=>l>=15?[HX_R('hxe_sure','Letzter Widerstand',1,'short')]:[],
 subs:[
 HX_S('headsman','Pfad des Scharfrichters','Headsman','Du wartest auf den Moment, in dem dein Gegner seine Schwäche zeigt. Gegen bereits angeschlagene Feinde eröffnet dir dein Urteil besondere Möglichkeiten, um mit präzisen Schnitten den entscheidenden Treffer zu setzen.',[
 [3,'Henkersschlag','ÜB-mal pro langer Rast sagst du vor einem eigenen Waffenangriff den Henkersschlag an: Dieser Angriff hat Vorteil und ist bei einer natürlichen 18–20 kritisch. Nicht kumulativ mit anderen Kritschwellen (nutze die bessere).'],
 [6,'Unnachgiebig','Bei einem Treffer mit Urteil erhältst du temporäre TP in Höhe deines ÜB, falls das Ziel vor dem Treffer angeschlagen war. 1× pro Runde; sie stapeln nicht.'],
 [10,'Scharfe Kante','Einmal pro eigener Angriffsaktion darfst du bei einem verfehlten Waffenangriff gegen ein angeschlagenes Ziel den Würfel um 1 erhöhen, nachdem du das Ergebnis kennst. Keine Änderung der natürlichen Zahl oder Kritschwelle.'],
 [14,'Kritischer Abschluss','Waffenangriffe gegen angeschlagene Ziele sind bei einer natürlichen 19 oder 20 kritisch. Nicht kumulativ mit anderen Kritschwellen (nutze die bessere).'],
 [18,'Präzision der Meister','Deine Nutzungen von Henkersschlag kehren nach jeder kurzen oder langen Rast zurück.']],(l,c)=>[HX_R('hxe_strike','Henkersschlag',c.pb,l>=18?'short':'long')]),
 HX_S('reaper','Pfad des Schnitters','Reaper','Du nutzt die Lücken, die fallende Gegner hinterlassen. Deine Techniken ermöglichen Folgeangriffe und übertragen die Wucht deines Urteils auf weitere Gegner in der Nähe.',[
 [3,'Nachsetzen','Wenn du in deinem Zug eine feindliche Kreatur mit einem Waffenangriff auf 0 TP bringst oder kritisch triffst, darfst du als Bonusaktion einen weiteren Waffenangriff gegen eine andere Kreatur in Waffenreichweite ausführen. Einmal pro Zug; löst kein weiteres Nachsetzen aus. Dieses neue Ziel gilt für dein Urteil sofort als angeschlagen, und dein Urteil darf dabei in diesem Zug ein zweites Mal wirken: Wer den Gefährten fallen sah, weiss, dass er der Nächste ist.'],
 [6,'Offener Weg','Wenn du Nachsetzen nutzt, darfst du dich davor bis 3 m bewegen. Normale Gelegenheitsangriffe bleiben.'],
 [10,'Schwung','ÜB-mal pro kurzer Rast, höchstens einmal pro Zug, darfst du, wenn Urteil ein angeschlagenes Ziel trifft, einer zweiten feindlichen Kreatur innerhalb 1,5 m vom Ziel 1 Urteilswürfel Waffenschaden zufügen. Dieser Schaden ist nicht kritisch und löst keine weiteren Effekte aus.'],
 [14,'Breiter Abschluss','Schwung erreicht 3 m und verursacht zwei Urteilswürfel.'],
 [18,'Unerbittlicher Schnitter','Schwung verursacht drei Urteilswürfel.']],(l,c)=>l>=10?[HX_R('hxe_swing','Schwung',c.pb,'short')]:[]),
 HX_S('tormentor','Pfad des Bedrängers','Tormentor','Du nutzt die Schwächen angeschlagener Gegner, um ihre Handlungsmöglichkeiten einzuschränken. Deine Druckpunkte können Bewegungen, Reaktionen und Heilung erschweren, statt bloss den Schaden zu steigern.',[
 [3,'Druckpunkt','Wenn du Urteil gegen ein angeschlagenes Ziel auslöst, darfst du einen Druckpunkt treffen: Das Ziel macht einen KON-Rettungswurf (SG 8 + ÜB + STÄ- oder GES-Mod des Angriffs). Misslingt er, kann es bis zum Beginn deines nächsten Zuges keine Reaktionen nutzen.'],
 [6,'Schwere Wunde','Wenn das Ziel den Rettungswurf gegen Druckpunkt nicht besteht, hat es bis zum Beginn deines nächsten Zuges zudem Nachteil auf seinen nächsten Angriff und erhält nur die Hälfte (abgerundet) jeder Heilung.'],
 [10,'Getroffene Sehne','Du darfst bei Druckpunkt statt Reaktionsverlust die Bewegungsrate des Ziels bis zum Beginn deines nächsten Zuges um 4,5 m senken (mindestens 0).'],
 [14,'Bedrängnis','Bei einem misslungenen Rettungswurf gegen Druckpunkt gelten sowohl Reaktionsverlust als auch Bewegungssenkung, dazu alle Folgen von Schwere Wunde.'],
 [18,'Kampfdruck','Der SG deines Druckpunkts steigt um 2.']],l=>[])]},
 hxblight:{name:'Seuchenträger',en:'Blightbearer',hd:10,prim:['str','dex','con'],saves:['con','cha'],skillN:2,skills:['ath','med','nat','arc','sur','itm'],armor:['light','medium','shield'],weapons:'martial',home:true,mastery:()=>2,asi:[4,8,12,16],hxExtra:5,hxDCn:'Seuchen-SG',hxDC:'con',
 flavor:'✦ In deinem Körper lebt eine Seuche, an der du längst hättest sterben müssen. Du hast sie überlebt, gezähmt und trägst sie nun wie eine Waffe. Die ersten Seuchenträger waren Heiler, die sich ansteckten und nicht starben. Seither entscheidest du, wer krank wird.',
 table:l=>[['Seuchenwürfel','W'+HX_DIE(l)],['Befallene Ziele',step(2,[[5,3],[11,4],[17,5]])(l)],['Angriffe',l>=5?2:1]],
 feats:[
 [1,'Befall','Dein Seuchen-SG ist 8 + ÜB + KON-Mod. Einmal in deinem eigenen Zug, wenn du eine feindliche Kreatur mit einer Waffe triffst, kannst du sie bis zum Beginn deines übernächsten Zuges befallen. Zu Beginn jedes ihrer Züge erleidet sie 1 Seuchenwürfel nekrotischen Schaden. Befall ist eine magische Seuche: Sie gilt weder als gewöhnliche Krankheit noch als Gift oder Zauber; Resistenz/Immunität gegen nekrotischen Schaden gilt. Kein Befall bei 0 TP. Mehrfacher Befall durch dich erneuert nur die Dauer. Maximal zwei deiner Befälle gleichzeitig (3 ab 5, 4 ab 11, 5 ab 17); wenn überschritten, beende einen alten. Befall mehrerer Seuchenträger verursacht nur den höchsten Würfel an einem Ziel, die jeweilige Dauer bleibt separat.'],
 [1,'Waffenmeisterschaft','Zwei Waffenmeisterschaften.'],
 [2,'Übertragung','Bonusaktion: Wähle einen von dir befallenen, lebenden Gegner, den du in 18 m siehst, und einen anderen sichtbaren feindlichen Gegner in 3 m von ihm. Der zweite erhält deinen Befall für die restliche Dauer des ersten, ohne sofortigen Schaden. Alternativ: Bei einem befallenen Ziel in 18 m verursachst du sofort 1 Seuchenwürfel nekrotischen Schaden, ohne die Dauer zu verlängern. Dieses Auslösen ist kein Treffer und löst keine Befälle aus.'],
 [3,'Ansteckende Nähe','Reaktion, wenn dich eine Kreatur in 1,5 m mit einem Nahkampfangriff trifft: Dein Blut spritzt, und die Seuche greift über. Sie macht einen KON-Rettungswurf gegen deinen Seuchen-SG; bei Misserfolg trägt sie deinen Befall, als hättest du sie getroffen. Die Höchstzahl befallener Ziele gilt weiterhin.'],
 [3,'Seuchenpfad','Wähle eine Unterklasse.'],[5,'Zusätzlicher Angriff','Mit der Angriffsaktion greifst du zweimal an.'],
 [7,'Überstandenes Fieber','Vorteil bei Rettungswürfen gegen den Zustand Vergiftet. Eigener Befall kann dich nicht treffen: Dein Körper kennt Schlimmeres.'],
 [9,'Ansteckend','Übertragung darf eine deiner Befallmarkierungen umsetzen oder neu verteilen; Reichweite zum neuen Ziel steigt auf 4,5 m. Befall endet bei 0 TP.'],
 [11,'Reife Seuche','Seuchenwürfel W8. Dein Befall verursacht zu Beginn der Züge des Ziels zwei Seuchenwürfel statt einem.'],
 [13,'Dem Tod vertraut','Vorteil auf Rettungswürfe gegen Verängstigt. Du lagst schon einmal im Sterben.'],
 [15,'Schneller Befall','Wenn du Initiative würfelst und keine Kreatur von dir befallen ist, darfst du bei deinem ersten erfolgreichen Waffentreffer in diesem Kampf zusätzlich zur normalen Anwendung Übertragung ohne Aktion einsetzen (einmal pro Kampf).'],
 [17,'Pestilenz','Seuchenwürfel W10 und maximal fünf befallene Ziele.'],
 [20,'Herr der Ausbreitung','Dein Befall hält bis zum Beginn deines dritten folgenden Zuges statt des übernächsten. Übertragung darf bei ihrer Bonusaktion entweder zwei verschiedene neue Ziele befallen oder einen bereits befallenen Gegner um zwei statt einen Seuchenwürfel schädigen. Das Limit befallener Ziele bleibt fünf.']],
 subs:[
 HX_S('spread','Pfad des Schwarmträgers','Swarmbearer','Unter deiner Haut summt es. Deine Seuche hat Flügel: ein Schwarm aus Fliegen und Motten, der deinem Willen folgt. Er fällt über einen Feind her, nistet sich ein und sucht sich den nächsten, sobald der erste fällt.',[
 [3,'Der Schwarm zieht weiter','Wenn ein von dir befallener Gegner in deinem Zug auf 0 TP fällt, steigt der Schwarm aus ihm auf: Du darfst einmal in diesem Zug ohne Aktion einen sichtbaren feindlichen Gegner in 3 m von ihm befallen. Kein sofortiger Schaden, kein rekursiver Auslöser.'],
 [6,'Gelenkter Flug','Bei Übertragung kannst du statt Schaden ein Ziel in 6 m vom Quellziel befallen (weiterhin 18 m zu dir). Der Schwarm fliegt, wohin dein Finger zeigt.'],
 [10,'Geteilter Schwarm','Einmal pro kurzer Rast, wenn du Übertragung nutzt, teilt sich dein Schwarm: Du darfst ein zweites unterschiedliches Ziel in Reichweite befallen. Mit «Herr der Ausbreitung» (Stufe 20) bleibt es bei höchstens zwei neuen Zielen pro Übertragung.'],
 [14,'Heimsuchung','Aktion, 1× pro langer Rast: Dein ganzer Schwarm bricht aus dir hervor. Wähle bis zu drei sichtbare feindliche Kreaturen in 9 m um dich. Sie machen KON-Rettungswürfe gegen Seuchen-SG. Bei Misserfolg erleiden sie 2 Seuchenwürfel nekrotischen Schaden und werden befallen; bei Erfolg halber Schaden ohne Befall.'],
 [18,'Grosse Heimsuchung','Heimsuchung verursacht 3 Seuchenwürfel und reicht 12 m.']],l=>(l>=10?[HX_R('hxb_spread','Geteilter Schwarm',1,'short')]:[]).concat(l>=14?[HX_R('hxb_wave','Heimsuchung')]:[])),
 HX_S('decay','Pfad der Fäulnis','Corruptor','Deine Seuche ist die Fäulnis. Du suchst dir einen Gegner aus, lässt sie tief in ihm reifen und brichst das Geschwür auf, wenn es am meisten schmerzt.',[
 [3,'Tiefer Herd','Wenn du Übertragung für sofortigen Schaden an einem bereits befallenen Ziel nutzt, addiere deinen KON-Mod (mindestens 1) zum Schaden.'],
 [6,'Zäher Befall','Einmal pro kurzer Rast, wenn du einen Befall auf einem Ziel erneuerst, hält er bis zum Beginn deines dritten folgenden Zuges.'],
 [10,'Aufbrechendes Geschwür','Einmal in deinem Zug, wenn du ein bereits von dir befallenes Ziel mit einer Waffe triffst, darfst du den Befall aufbrechen: Das Ziel erleidet sofort zwei Seuchenwürfel nekrotischen Schaden. Derselbe Treffer befällt es neu, sofern du in diesem Zug noch keinen Befall angewendet hast.'],
 [14,'Chronisch','Zäher Befall ist zweimal pro kurzer Rast möglich.'],
 [18,'Endstadium','Aufbrechendes Geschwür verursacht drei Seuchenwürfel statt zwei.']],l=>l>=6?[HX_R('hxb_sticky','Zäher Befall',l>=14?2:1,'short')]:[]),
 HX_S('defile','Pfad des Siechtums','Defiler','Deine Seuche tötet nicht schnell, sie macht krank: Fieber, zitternde Glieder, Wunden, die sich nicht schliessen. Dein Gegner steht noch, aber er kämpft wie einer, der seit Wochen im Bett liegt.',[
 [3,'Schwache Glieder','Wenn du einen Gegner mit Befall triffst und diesen erneuerst, sinkt einmal in deinem Zug seine Bewegungsrate bis zum Beginn deines nächsten Zuges um 4,5 m (mindestens 0). Der Seuchenschaden bleibt.'],
 [6,'Fieberwahn','Bei Schwache Glieder darfst du statt Bewegungssenkung bewirken, dass das Ziel bis zum Beginn deines nächsten Zuges keine Reaktionen nutzen kann.'],
 [10,'Schüttelfrost','Wenn du Übertragung für sofortigen Schaden nutzt, darfst du stattdessen einen KON-Rettungswurf gegen Seuchen-SG verlangen. Misslingt er, hat das Ziel bis zum Beginn deines nächsten Zuges Nachteil auf alle Angriffe. Kein Schaden durch diese Bonusaktion.'],
 [14,'Offene Wunden','Zweimal pro kurzer oder langer Rast, wenn du ein befallenes Ziel triffst, heilt es bis zum Beginn deines nächsten Zuges nur halb so viele TP (abgerundet).'],
 [18,'Siechtum','Schwache Glieder und Fieberwahn gelten zugleich: Bewegungssenkung und keine Reaktionen.']],l=>l>=14?[HX_R('hxb_heal','Offene Wunden',2,'short')]:[])]}
};
// Register only new IDs, preserve existing characters and standard classes.
for (const [id,C] of Object.entries(HX_CLASSES)) {
 if(CLASSES[id]) throw Error('HX Klassen-ID belegt: '+id);
 C.sub={id:C.subs[0].id,name:C.subs[0].name,lv:HX_SUB_LEVELS}; C.subFeats=C.subs[0].feats;
 const r0=C.res; C.res=(l,c)=>{const r=r0?r0(l,c):[];const e=(c.classes||[]).find(x=>x.id===id);const sub=l>=3&&e&&C.subs.find(s=>s.id===e.m.sub);return sub&&sub.res?r.concat(sub.res(l,c)):r;};
 CLASSES[id]=C;
 MC_ARMOR[id]=C.armor.filter(x=>x!=='heavy');
 MC_PREREQ[id]=id==='hxmind'||id==='hxthread'?[['int']]:id==='hxguard'?[['str'],['con']]:id==='hxexec'?[['str','dex']]:[['str','dex'],['con']];
 if(C.weapons==='martial'&&!MC_MARTIAL.includes(id)) MC_MARTIAL.push(id);
}
const HX_GOLEM_VARIANTS={clay:'Lehmgeborene',ceramic:'Kintsari (Keramik)',forged:'Geschmiedete'};
/* Stachelwehr (Gratling) mit der Gabe «Splitternde Stacheln» */
const hxSpikeDice=c=>(c.level>=11?3:c.level>=5?2:1)+'W8';
const HX_SPECIES={
 hxferrali:{name:'Brachar',en:'Brachar',size:'Mittelgross',speed:9,dv:0,home:true,life:'ca. 130 Jahre',
 flavor:"✦ Brachar sind ein vierarmiges humanoides Volk mit zwei Schulterpaaren, kräftigem Oberkörper und kupferfarbener bis dunkelgrauer Haut. Ihre Städte sind für fein gearbeitete Brücken, Bildhauerei und Handwerksgemeinschaften bekannt. Jede Generation entwickelt eigene Bauweisen; die vier Arme legen weder Beruf noch Klasse fest.",
 traits:c=>[["Zusätzliche Hände", "Du hast zwei Hauptarme und zwei zusätzliche Arme. Die zusätzlichen Hände können je einen Gegenstand bis 10 kg halten. Einmal in deinem Zug erhältst du insgesamt eine zusätzliche gewöhnliche Objektinteraktion (z. B. Gegenstand aufnehmen, ablegen, Tür öffnen). Sie dürfen keine Waffen, Schilde, Zauberfoki oder Komponenten führen, keine Aktion Benutzen, keine magischen Gegenstände aktivieren und ausser Vierarmiger Griff und Vierarmige Parade keine zusätzlichen Angriffe, Haltegriffe, Aktionen, Bonusaktionen oder Reaktionen ermöglichen. Alle Anforderungen an freie Hände für Kampf und Zauber gelten nur für die beiden Hauptarme."], ["Vierarmiges Handwerk", "Du hast Vorteil auf Attributsproben mit Handwerkszeug, wenn du darin geübt bist und deine zusätzlichen Hände ein Werkstück oder Werkzeug tatsächlich stabilisieren können. Dies ermöglicht keine zusätzliche Aktion, keinen zusätzlichen Gegenstandsgebrauch und keine schnellere Herstellung."], ["Kraftverbund", "Setzt du sinnvoll alle vier Arme ein (SL entscheidet), hast du Vorteil auf Stärkeproben. Deine Traglast verdoppelt sich. Keine zusätzliche Angriffs- oder Packkraft, keine Grössenänderung."], ["Befreiungsgriff", "Wenn du die Aktion zum Entkommen aus dem Zustand Gepackt ausführst und mindestens eine zusätzliche Hand frei ist, hast du Vorteil auf die dafür erforderliche STÄ (Athletik)- oder GES (Akrobatik)-Probe."], ["Vierarmige Parade", "Reaktion, ÜB-mal pro langer Rast, wenn dich ein Angriff treffen würde und du nicht kampfunfähig bist: Deine zusätzlichen Arme fangen den Schlag ab, du erhältst +3 RK gegen diesen Angriff. Das kann den Treffer in einen Fehlschlag verwandeln."], ["Vierarmiger Griff", "Bonusaktion, wenn du in deinem Zug eine Kreatur (höchstens eine Grössenkategorie grösser) mit einem Nahkampfangriff getroffen hast und eine zusätzliche Hand frei ist: Sie macht einen STÄ- oder GES-Rettungswurf (sie wählt) gegen den SG deiner waffenlosen Schläge. Misslingt er, packst du sie mit den zusätzlichen Armen. Verbraucht eine Nutzung von Vierarmige Parade."]],res:c=>[HX_R('hxs_parry','Vierarmige Parade',c.pb)]},
 hxsilk:{name:'Seidling',en:'Silkfolk',size:'Klein oder Mittelgross',speed:9,dv:18,home:true,life:'ca. 110 Jahre',
 flavor:'✦ Seidlinge sind ein mottenartiges Volk aus moosigen Wäldern und alten Seidenstädten. Fühler und weiche Flügel bestimmen ihre Gestalt: Stürzen sie, breiten sie die Flügel aus und gleiten sanft zu Boden, und für wenige Augenblicke tragen die Flügel sie auch in die Luft. Webkunst und Gastfreundschaft prägen viele ihrer Gemeinschaften.',
 traits:c=>[['Dunkelsicht','18 m.'],['Gleitflügel','Wenn du mindestens 3 m fällst und nicht kampfunfähig bist, kannst du als Reaktion deinen Fallschaden um das Zehnfache deines Übungsbonus reduzieren (mindestens 0) und je 3 m tatsächlicher Fallhöhe bis zu 6 m horizontal gleiten, höchstens 18 m (freier Weg, kein Aufstieg). Keine Flugbewegungsrate.'],['Seidenstaub','Bonusaktion, ÜB-mal pro langer Rast: Eine sichtbare Kreatur in 3 m macht einen KON-Rettungswurf (SG '+(8+c.pb+c.mod.con)+'). Bei Misserfolg hat sie Nachteil auf ihren nächsten Angriff vor dem Ende ihres nächsten Zuges. Keine Wirkung durch geschlossene Augen oder vollständige Deckung.']].concat([['Flügelschlag','Bonusaktion, ÜB-mal pro langer Rast. Bis zum Ende deines Zuges hast du eine Flugbewegungsrate gleich deiner Gehgeschwindigkeit (kein Schweben, keine zusätzliche Bewegung), und deine Bewegung im Flug löst keine Gelegenheitsangriffe aus: Der Staub deiner Flügel nimmt den Gegnern die Sicht. Endest du ohne Halt in der Luft, fällst du nach den normalen Regeln; Gleitflügel nur mit freier Reaktion.']]),res:c=>[HX_R('hxs_dust','Seidenstaub',c.pb)].concat([HX_R('hxs_flap','Flügelschlag',c.pb)])},
 hxgolem:{name:'Golem',en:'Golem',size:'Klein oder Mittelgross',speed:9,dv:0,home:true,life:'unbekannt; mehrere Jahrhunderte',choice:{key:'craft',label:'Ursprüngliche Bauart',opts:HX_GOLEM_VARIANTS},
 flavor:'✦ Eine untergegangene Zivilisation erschuf Golems als Arbeiter, Diener und Soldaten. Sie entwickelten Bewusstsein und erlangten ihre Freiheit. Das Wissen, neue Golems zu beleben, ging verloren. Jeder endgültige Tod ist ein Verlust für das Volk. Geformte, gebrannte und geschmiedete Golems tragen die Erinnerung an ihre Herkunft, wählen aber ihren eigenen Weg.',
 traits:c=>{const k=c.char.speciesChoice||'clay'; const common=[['Lebende Konstruktion','Kreaturentyp Humanoid (für alle Spielregeln). Du brauchst keine Nahrung, kein Getränk und keinen Atem; Heilung und Wiederbelebung wirken normal. Du alterst nicht sichtbar, kannst aber sterben.'],['Ruhender Geist','Eine lange Rast dauert 8 Stunden. Mindestens 6 davon verbringst du regungslos und wach; du kannst deine Umgebung weiterhin normal wahrnehmen. Magie kann dich nicht einschlafen lassen.'],['Werkstoffkörper','Resistenz gegen Giftschaden und Vorteil auf Rettungswürfe gegen Vergiftet.']];const v={clay:['Formbarer Ton','Einmal pro kurzer Rast kannst du dich als Bonusaktion bis zum Ende deines Zuges durch Öffnungen bewegen, die für eine Kreatur eine Grössenkategorie kleiner ausreichen; Ausrüstung muss durchpassen. Du darfst nicht in einem zu kleinen Raum enden. Zudem hast du Vorteil auf Proben, um den Zustand Gepackt zu beenden.'],ceramic:['Goldene Naht','Bonusaktion, ÜB-mal pro langer Rast: Heile 1W6 + ÜB Trefferpunkte (auf Maximum begrenzt). Goldene Bruchlinien bleiben als Erinnerungen sichtbar.'],forged:['Stabiles Gefüge','Wenn ein Angriff gegen dich trifft, kannst du ÜB-mal pro langer Rast als Reaktion den Schaden um 1W6 + ÜB verringern. Keine feste oder integrierte Rüstung, freie Ausrüstungswahl.']}[k]||['Formbarer Ton','Einmal pro kurzer Rast kannst du dich als Bonusaktion bis zum Ende deines Zuges durch Öffnungen bewegen, die für eine Kreatur eine Grössenkategorie kleiner ausreichen; Ausrüstung muss durchpassen. Du darfst nicht in einem zu kleinen Raum enden. Zudem hast du Vorteil auf Proben, um den Zustand Gepackt zu beenden.'];return common.concat([v],k==='ceramic'||k==='forged'?[]:[['Langer Arm','Bonusaktion, ÜB-mal pro langer Rast: Du ziehst deinen Arm in die Länge wie frischen Ton auf der Drehscheibe. Bis zum Ende deines Zuges reichen deine Nahkampfangriffe 3 m weiter.']]);},
 res:c=>(c.char.speciesChoice==='ceramic'?[HX_R('hxsp_naht','Goldene Naht',c.pb)]:c.char.speciesChoice==='forged'?[HX_R('hxsp_gefu','Stabiles Gefüge',c.pb)]:[HX_R('hxsp_ton','Formbarer Ton',1,'short'),HX_R('hxsp_arm','Langer Arm',c.pb)]).concat(HX_R('hxsp_kern','Ruhender Kern',1))},
 hxrift:{name:'Höhlenwanderer',en:'Cavewalker',size:'Klein oder Mittelgross',speed:9,dv:36,home:true,life:'ca. 100 Jahre',
 flavor:'✦ Höhlenwanderer sind die Bewohner alter Höhlenstädte und gewundener unterirdischer Strassen. Blasse Haut, grosse Augen und lange Finger verraten ihre Herkunft, doch viele reisen an die Oberfläche. Ihre Gemeinschaften errichten vertikale Siedlungen und erzählen Geschichten über die erste Sonne.',
 traits:c=>[['Dunkelsicht','36 m. Keine Sonnenlichtempfindlichkeit.'],['Kluftgang','Du hast eine Kletterbewegungsrate entsprechend deiner Gehgeschwindigkeit.'],['Schmaler Körper','Beim Quetschen durch einen Raum, der für eine Grössenkategorie kleiner ausreicht, kostet dich jeder Meter Bewegung keinen zusätzlichen Meter. Die übrigen Nachteile des Quetschens bleiben; du darfst dort nicht enden.'],['Höhlenkunde','Übung in Überlebenskunst. Du hast Vorteil bei Proben zum Wiederfinden eines Wegs durch natürliche Höhlen.'],['Echogespür','Beim Initiativewurf ohne Aktion oder als Bonusaktion, ÜB-mal pro langer Rast: Du lauschst auf das Echo deiner Schritte und deines Atems. 1 Minute lang hast du Blindsicht 18 m und Vorteil auf GES-Rettungswürfe, solange du nicht taub bist.']],skills:['sur'],res:c=>[HX_R('hxs_echo','Echogespür',c.pb)]},
 hxleaf:{name:'Hainhüter',en:'Grovewarden',size:'Mittelgross',speed:9,dv:0,home:true,life:'ca. 240 Jahre',
 flavor:'✦ Hainhüter bestehen aus lebenden Pflanzenfasern, mit Haut in Grün- und Erdtönen und saisonal wechselnden Blättern. Ihre Siedlungen wachsen über Generationen aus lebenden Ästen, Wurzeln und geflochtenen Pflanzenfasern. In den Hainen verbinden sie Handwerk und die Pflege ihrer Umgebung.',
 traits:c=>[['Lebende Fasern','Du benötigst pro Tag nur halb so viel Nahrung wie ein Mensch, aber weiterhin Wasser. Resistenz gegen Giftschaden (keine Immunität gegen Vergiftet).'],['Wurzelhalt','Reaktion, 1× pro kurzer Rast: Wenn du auf einem festen Untergrund stehst und gegen deinen Willen verschoben oder umgeworfen würdest, verhindere die erzwungene Bewegung vollständig oder den Zustand Liegend (eine Wahl). Teleportation wird nicht verhindert.'],['Lichternte','Bei einer kurzen Rast, in der du mindestens einen Trefferwürfel ausgibst, heile einmal zusätzlich 1W8 + ÜB TP. Die Heilung stammt aus gespeicherter Lebenskraft und benötigt kein Sonnenlicht.'],['Wurzelgriff','Bonusaktion, ÜB-mal pro langer Rast: Wurzeln brechen aus dem Boden und schlingen sich um bis zu zwei Kreaturen in 6 m, die auf festem Boden stehen. STÄ-Rettungswurf (SG '+(8+c.pb+c.mod.con)+') oder ihre Bewegungsrate beträgt 0 bis zum Beginn deines nächsten Zuges.'],['Pflanzenkunde','Übung in Naturkunde.']],skills:['nat'],res:c=>[HX_R('hxs_root','Wurzelhalt',1,'short'),HX_R('hxs_grip','Wurzelgriff',c.pb)]},
 hxoculi:{name:'Oculi',en:'Oculi',size:'Mittelgross',speed:9,dv:0,home:true,life:'ca. 160 Jahre',
 flavor:'✦ Oculi besitzen einen etwas grösseren Kopf mit drei Augen. Richten sie den Blick konzentriert auf etwas, erkennen sie das Flimmern wirkender Magie, und für kurze Zeit öffnet ihnen das dritte Auge sogar den Blick auf Unsichtbares. Die Kunst der Beobachtung prägt ihre Handwerks- und Erzähltraditionen.',
 traits:c=>[['Wacher Blick','Übung in Wahrnehmung.'],['Arkaner Schimmer','Aktion: Du erkennst, ob ein sichtbares Objekt oder eine sichtbare Kreatur in 18 m gerade von einem magischen Effekt betroffen ist. Keine genaue Zauberidentifikation, keine Sicht durch Deckung, keine Erkennung gewöhnlicher Gedanken oder Lügen.'],['Drittes Auge','Bonusaktion, ÜB-mal pro langer Rast: 1 Minute lang kannst du unsichtbare Kreaturen und Gegenstände in 9 m sehen, solange kein vollständiger Sichtschutz dazwischenliegt. Keine Wahrsicht, keine Aufhebung gewöhnlicher Dunkelheit oder sonstiger Sichtbehinderung.'],['Vorausblick','Reaktion, ÜB-mal pro langer Rast: Nach einem eigenen misslungenen Rettungswurf oder verfehlten Angriff addiere 1W6 zum Ergebnis. Kein Neuwurf, nicht für Proben.']],skills:['prc'],res:c=>[HX_R('hxs_eye','Drittes Auge',c.pb),HX_R('hxs_fore','Vorausblick',c.pb)]},
 hxbone:{name:'Gratling',en:'Ridgeling',size:'Mittelgross',speed:9,dv:0,home:true,life:'ca. 150 Jahre',
 flavor:'✦ Gratlinge sind lebende Humanoide, deren Knochenleisten an Armen, Schultern und Stirn ein Leben lang individuelle Formen bilden. Schmuck, Kleidung und Schnitzereien greifen diese Muster auf.',
 traits:c=>[['Knochenklinge','Deine waffenlosen Schläge können 1W8 + STÄ-Mod Hieb- oder Stichschaden (deine Wahl) verursachen. Bei einer anderen Fähigkeit, die den waffenlosen Schadenswürfel verändert, wählst du einen der Würfel, nicht beide.'],['Stachelwehr','Reaktion, 2× pro kurzer oder langer Rast: Wenn eine Kreatur dich aus höchstens 1,5 m Entfernung mit einem Nahkampfangriff trifft oder erfolgreich packt, erleidet sie '+hxSpikeDice(c)+' + ÜB Stichschaden. Kein Angriffswurf, kein kritischer Treffer.'],['Knochenpflege','Übung in Heilkunde. Knochenleisten beeinträchtigen gewöhnliche Rüstung, Kleidung und Waffen nicht.']],skills:['med'],res:c=>[HX_R('hxs_spike','Stachelwehr',2,'short')]},
 hxfey:{name:'Feyri',en:'Feyri',size:'Mittelgross',speed:9,dv:0,home:true,life:'ca. 250 Jahre',
 flavor:'✦ Die Feyri sind ein flügelloses Feenvolk aus der Anderswelt. Grosse schillernde Augen, nach oben gerichtete Ohren, kleine verzweigte Hornansätze und irisierende Haut prägen ihre Erscheinung. In vielen ihrer Gemeinschaften haben Namen, Versprechen und Gastfreundschaft besonderes Gewicht.',
 traits:c=>[['Andersweltherkunft','Kreaturentyp Fey. Vorteil auf Rettungswürfe gegen Bezaubert.'],['Gastrecht','Wenn du die Aktion Helfen ausführst, um einer Kreatur bei einer Probe oder einem Angriff zu helfen, darfst du ihr zusätzlich 1W6 + ÜB temporäre TP geben. ÜB-mal pro langer Rast. Temporäre TP stapeln nicht.'],['Einladung','Bonusaktion, ÜB-mal pro langer Rast: Tausche deinen Platz mit einer bereitwilligen sichtbaren Kreatur deiner Grösse oder kleiner in 9 m. Beide Ziele müssen an die jeweils neue Position passen; keine vollständige Deckung. Es ist Teleportation, keine Bewegung, und löst keine Gelegenheitsangriffe aus.'],['Feengunst','Übung in Überzeugen oder Täuschen (Wahl beim Erschaffen).']],skillPick:['per','dec'],res:c=>[HX_R('hxs_guest','Gastrecht',c.pb),HX_R('hxs_invite','Einladung',c.pb),HX_R('hxs_vow','Schutzversprechen',c.pb)]},
 hxtail:{name:'Trilaner',en:'Trilaner',size:'Mittelgross',speed:9,dv:0,home:true,life:'ca. 120 Jahre',
 flavor:'✦ Trilaner stammen aus felsigen Hochlanden. Drei Finger pro Hand, ein kräftiger Greifschwanz und ein breites, flaches Gesicht prägen ihre Erscheinung. Geflochtene Brücken und steile Kletterpfade verbinden viele ihrer Siedlungen.',
 traits:c=>[['Greifschwanz','Der Schwanz kann einen Gegenstand bis 10 kg in deiner normalen Reichweite halten und bewegen. Einmal in deinem Zug erhältst du eine zusätzliche gewöhnliche Objektinteraktion. Er darf keine Waffen, Schilde, Zauberfoki, Komponenten, Werkzeugaktivierungen oder Tränke übernehmen und verleiht keine zusätzlichen Aktionen, Angriffe oder Haltegriffe.'],['Sicherer Kletterer','Du hast eine Kletterbewegungsrate gleich deiner Gehgeschwindigkeit. Für tatsächlich schwieriges Klettern bleibt der Vorteil auf STÄ (Athletik)-Proben; nicht jede Wand ist automatisch erklimmbar.'],['Dreipunktstand','Reaktion, 1× pro kurzer Rast: Wenn du auf festem Untergrund liegend werden würdest, kannst du dies verhindern; alternativ reduzierst du eine erzwungene Verschiebung um bis zu 3 m. Keine Wirkung gegen Teleportation.'],['Schwanzfeger','Einmal in deinem Zug, ohne Aktion, ÜB-mal pro langer Rast: Dein Schwanz fegt einer Kreatur in 1,5 m die Beine weg. Sie macht einen GES-Rettungswurf (SG '+(8+c.pb+Math.max(c.mod.str,c.mod.dex))+') und liegt bei Misserfolg. Wirkt nur gegen Kreaturen, die höchstens eine Grössenkategorie grösser sind als du.']],res:c=>[HX_R('hxs_tail','Dreipunktstand',1,'short'),HX_R('hxs_sweep','Schwanzfeger',c.pb)]}
};
for(const [id,S] of Object.entries(HX_SPECIES)){if(SPECIES[id])throw Error('HX Spezies-ID belegt: '+id);SPECIES[id]=S;}
/* End HX expansion */
/* Explicit eligibility and shared once-per-turn groups for new damage options. */
function hxExtraEligible(x,a,ch,d){
 if(!x.hxGroup)return true;
 if((d?.owner===ch&&!dpSameTurn(d,ch)?!d.ownAtAttack:offTurn()))return false;
 if(d&&d.cleave)return false;
 if(d&&d.ts&&x.hxGroup!=='hxexec')return false; /* Urteil: True Strike ist ein Waffenangriff */
 if(x.hxGroup==='hxform'||x.hxGroup==='hxflank')return a.melee&&(a.idx!==undefined||a.unarmed)&&(d?.owner===ch&&!dpSameTurn(d,ch)?d.formsAtAttack:(Array.isArray(ch.play.hxForms)?ch.play.hxForms:[])).some(f=>(x.forms||['Klinge']).includes(f));
 if(x.hxGroup==='hxexec')return a.idx!==undefined;
 if(x.hxGroup==='hxguard'||x.hxGroup==='hxwatch')return a.idx!==undefined&&a.melee;
 return false;
}
/* Nachsetzen (Schnitter): Das Urteil darf dabei ein zweites Mal wirken */
const hxExtraKey=(x,d)=>x.hxGroup==='hxexec'&&d?.reap?'hxexec_reap':x.hxGroup||x.k;
const HX_START={hxform:['Schuppenpanzer','Langschwert, Schild, 2 Wurfspiesse, Entdeckerausrüstung','120 GM'],hxmind:['Lederrüstung','Dolch, Quartierstab, Gelehrtenausrüstung','75 GM'],hxguard:['Kettenpanzer','Langschwert, Schild, 2 Wurfspiesse, Entdeckerausrüstung','150 GM'],hxthread:['Lederrüstung','Dolch, Kurzbogen, 20 Pfeile, Entdeckerausrüstung','75 GM'],hxexec:['Schuppenpanzer','Langschwert, Kurzbogen, 20 Pfeile, Entdeckerausrüstung','120 GM'],hxblight:['Schuppenpanzer','Langschwert, Schild, 2 Wurfspiesse, Entdeckerausrüstung','120 GM']};
for(const [k,v] of Object.entries(HX_START))HX_CLASSES[k].startEquipment=v;

